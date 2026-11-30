// Publicación automática en la bitácora (sin aprobación manual).
// La usa scripts/buscar.mjs cada vez que corre el robot.
//  - Evita repetidos: misma URL o titular casi igual (±4 días) que algo ya publicado.
//  - Indicadores: solo se actualizan cuando al menos 2 noticias de confianza alta
//    traen la MISMA cifra para el MISMO periodo (así un dato mal leído no cambia nada).

const STOP = new Set("de la el los las del en y a que por para con un una su sus se al es lo como mas o sobre tras ante segun dice afirma colombia gobierno".split(" "));
export const normalizar = (s = "") => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
const fichas = (t) => new Set(normalizar(t).split(" ").filter(w => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)).map(w => w.slice(0, 5)));
function parecido(a, b) {
  if (!a.size || !b.size) return 0;
  let comunes = 0;
  for (const w of a) if (b.has(w)) comunes++;
  return comunes / (a.size + b.size - comunes);
}
const cifras = (t) => new Set((String(t).match(/\d+(?:[.,]\d+)*/g) || []).map(x => x.replace(/[.,]/g, "")).filter(x => x !== "2026" && x !== "2027"));
const compartenCifra = (a, b) => { for (const x of a) if (b.has(x)) return true; return false; };
const dias = (f1, f2) => Math.abs((new Date(f1 + "T12:00:00-05:00") - new Date(f2 + "T12:00:00-05:00")) / 864e5);

export const ahoraBogota = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}-05:00`;
};
export const hoyBogota = () => ahoraBogota().slice(0, 10);

const TIPOS = new Set(["norma", "anuncio", "dato", "analisis", "resultado"]);
const ESTADOS = new Set(["anunciado", "en_ejecucion", "cumplido", "retrasado", "sin_informacion"]);

export function limpiarRegistro(r) {
  const mision = Number(r.mision);
  const url = String(r.url || "");
  return {
    mision: Number.isInteger(mision) && mision >= 0 && mision <= 5 ? mision : 0,
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(String(r.fecha || "")) ? r.fecha : hoyBogota(),
    titulo: String(r.titulo || "").trim().slice(0, 140),
    resumen: String(r.resumen || "").slice(0, 800),
    tipo: TIPOS.has(r.tipo) ? r.tipo : "anuncio",
    estado: ESTADOS.has(r.estado) ? r.estado : "sin_informacion",
    fuente: String(r.fuente || "").slice(0, 120),
    url: /^https?:\/\//i.test(url) ? url : ""
  };
}

/** Agrega los registros nuevos a datos.hitos. Devuelve los que sí se publicaron. */
export function publicar(datos, candidatos, prefijo = "auto") {
  const ya = datos.hitos.map(h => ({ f: h.fecha, t: fichas(h.titulo), c: cifras(h.titulo), url: h.url }));
  const urls = new Set(datos.hitos.map(h => h.url).filter(Boolean));
  // Primero los de confianza alta y con resumen más completo: así esa versión gana sobre los repetidos.
  const orden = [...candidatos].sort((a, b) => (a.confianza === "alta" ? 0 : 1) - (b.confianza === "alta" ? 0 : 1) || (b.resumen || "").length - (a.resumen || "").length);
  const publicados = [];
  let n = datos.hitos.length;
  for (const c of orden) {
    const r = limpiarRegistro(c);
    if (!r.titulo || (r.url && urls.has(r.url))) continue;
    const t = fichas(r.titulo), cf = cifras(r.titulo);
    // Repetido: titular muy parecido, o parecido a medias y con la misma cifra (p. ej. "US$43.205 millones").
    if (ya.some(h => dias(h.f, r.fecha) <= 4 && (parecido(h.t, t) >= 0.5 || (parecido(h.t, t) >= 0.25 && compartenCifra(h.c, cf))))) continue;
    const id = `${prefijo}-${r.fecha.replace(/-/g, "")}-${(++n).toString(36)}`;
    datos.hitos.push({ id, ...r, creadoEn: ahoraBogota() });
    ya.push({ f: r.fecha, t, c: cf, url: r.url });
    if (r.url) urls.add(r.url);
    publicados.push({ id, ...r });
  }
  datos.hitos.sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (publicados.length) datos.actualizado = hoyBogota();
  return publicados;
}

/** propuestas: [{id, valor, periodo, fecha, confianza, fuente, url}] acumuladas entre corridas. */
export function aplicarIndicadores(datos, propuestas) {
  const grupos = new Map();
  for (const p of propuestas) {
    if (p.confianza !== "alta" || !Number.isFinite(Number(p.valor))) continue;
    const k = `${p.id}|${normalizar(p.periodo)}|${Number(p.valor)}`;
    const g = grupos.get(k) || [];
    if (!g.some(x => x.fuente === p.fuente)) g.push(p);
    grupos.set(k, g);
  }
  const cambios = [];
  const porIndicador = new Map();
  for (const g of grupos.values()) {
    if (g.length < 2) continue;
    const ult = g.reduce((a, b) => (a.fecha >= b.fecha ? a : b));
    const prev = porIndicador.get(ult.id);
    if (!prev || ult.fecha > prev.fecha) porIndicador.set(ult.id, ult);
  }
  for (const p of porIndicador.values()) {
    const ind = datos.indicadores.find(i => i.id === p.id);
    if (!ind) continue;
    if (ind.actual === Number(p.valor) && ind.actualFecha === p.periodo) continue;
    if (ind.actualizadoEn && ind.actualizadoEn.slice(0, 10) > p.fecha) continue; // no retroceder a un dato más viejo
    Object.assign(ind, { actual: Number(p.valor), actualFecha: p.periodo, fuente: p.fuente || ind.fuente, url: p.url || ind.url, actualizadoEn: ahoraBogota() });
    cambios.push(`${p.id} = ${p.valor} (${p.periodo})`);
  }
  if (cambios.length) datos.actualizado = hoyBogota();
  return cambios;
}
