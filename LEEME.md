# Intercambio de regalos

En línea: https://regalos-de-familia.vercel.app

- `index.html`, `estilos.css`, `app.js`: la página.
- `api/perfiles.js`: guarda y lee los regalos. Los 17 nombres están arriba, en `FAMILIA`.
- `api/almacen.js`: guarda en Supabase.
- `api/leer-precio.js` y `api/precio.js`: leen el precio en soles del link.
- `api/excel.js`: crea el Excel con los regalos de todos (botón al final de la página).

## Publicar en Vercel
1. Crea un proyecto nuevo con esta carpeta (framework: Other).
2. En Storage, crea una base **Supabase** (plan gratis) y conéctala al proyecto. La tabla `regalos` se crea sola.
3. Opcional: crea la variable `CLAVE_MAESTRA`. Con ella puedes editar cualquier perfil si alguien olvida su clave.
4. Vuelve a publicar.

La página no guarda nada si abres `index.html` directo: necesita estar publicada.

## Respaldo en Google Drive
Cada guardado se copia en la hoja "Regalos familia - respaldo" de Google Drive:
- Pestaña **Regalos**: la lista completa y al día.
- Pestaña **Historial**: cada guardado con fecha y quién lo hizo.

El programa de Google está en `respaldo-google/Codigo.gs` (sin la clave real). En Vercel usa las variables `RESPALDO_URL` y `RESPALDO_CLAVE`.
Si el respaldo falla, la web sigue guardando igual.
