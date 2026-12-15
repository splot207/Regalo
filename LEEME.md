# Intercambio de regalos

En línea: https://regalos-familia-splot.vercel.app

- `index.html`, `estilos.css`, `app.js`: la página.
- `api/perfiles.js`: guarda y lee los regalos. Los 17 nombres están arriba, en `FAMILIA`.
- `api/excel.js`: crea el Excel con los regalos de todos (botón al final de la página).

## Publicar en Vercel
1. Crea un proyecto nuevo con esta carpeta (framework: Other).
2. En Storage, crea un Blob **privado** y conéctalo al proyecto.
3. Opcional: crea la variable `CLAVE_MAESTRA`. Con ella puedes editar cualquier perfil si alguien olvida su clave.
4. Vuelve a publicar.

La página no guarda nada si abres `index.html` directo: necesita estar publicada.
