# Seguimiento a la Patria Milagro

Bitácora ciudadana de las cinco misiones del Decreto 1373 de 2026. Un robot busca noticias cada 30 minutos, Claude las clasifica y las relevantes se publican solas. No hay que aprobar nada ni llegan correos.

## Cómo funciona

1. **Cada 30 minutos** el robot `Buscar noticias` revisa Google Noticias con búsquedas fijas.
2. Descarta lo que ya revisó y manda lo nuevo a Claude, que decide si es relevante, a qué misión pertenece y redacta un resumen neutral.
3. Lo relevante (confianza alta o media) se agrega a `datos/datos.json`, sin repetidos: si otro medio ya publicó la misma noticia en los últimos 4 días, no se vuelve a poner.
4. **Indicadores:** solo se actualizan cuando al menos 2 medios distintos, con confianza alta, traen la misma cifra para el mismo periodo.
5. La página lee los datos directo de GitHub, así que se ve lo nuevo apenas el robot lo guarda. Los commits del robot llevan `[skip netlify]` para no gastar créditos de Netlify.

**Quitar o corregir un registro:** edite `datos/datos.json` en GitHub y borre o cambie ese bloque.

## Instalación (una sola vez)

1. **Cree el repositorio** en GitHub, público, por ejemplo `patria-milagro`. Suba todos los archivos de esta carpeta, incluidas las carpetas ocultas `.github` y el archivo `.nojekyll`.
   Si arrastra archivos en la web de GitHub, las carpetas que empiezan con punto a veces no se suben: use GitHub Desktop o `git push`.
2. **Agregue la clave de Claude:** Settings → Secrets and variables → Actions → New repository secret. Nombre `ANTHROPIC_API_KEY`, valor: su clave de la API (console.anthropic.com).
3. **Permisos del robot:** Settings → Actions → General → Workflow permissions → marque *Read and write permissions* y guarde.
4. **Active la página:** Settings → Pages → Source: *Deploy from a branch*, rama `main`, carpeta `/ (root)`. La dirección queda como `https://haroldco45.github.io/patria-milagro/`.
5. **Pruebe el robot:** pestaña Actions → *Buscar noticias* → *Run workflow*. Al terminar, revise la pestaña Issues.

## Ajustes opcionales

- **Modelo:** por defecto usa `claude-sonnet-5`. Para cambiarlo, cree una variable (no secreto) `CLAUDE_MODEL` en Settings → Secrets and variables → Actions → Variables.
- **Búsquedas:** edite la lista `BUSQUEDAS` en `scripts/buscar.mjs`.
- **Frecuencia:** edite el `cron` en `.github/workflows/buscar-noticias.yml`.
- **Valoración de cada misión y nuevos indicadores:** edite `datos/datos.json` directamente en GitHub.
- **Firma:** el texto del pie de página está al final de `index.html`.

## Costos

GitHub Actions y GitHub Pages son gratuitos para repositorios públicos. La API de Claude cobra por uso; las instrucciones fijas usan prompt caching, así que en cada lote después del primero se cobran a una fracción del precio normal. En la pestaña Actions, cada ejecución muestra en el registro cuántos tokens se leyeron de caché.
