import { leer, panel } from './perfiles.js';

// Copia en texto (CSV) para el respaldo automático. La última línea trae los totales para verificarla.
const celda = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/\s*\n\s*/g, ' ')}"`;

export default async function handler(req, res) {
  try {
    const personas = panel((await leer()).datos);
    const filas = [['Nombre', 'Regalo 1', 'Precio 1', 'Link 1', 'Regalo 2', 'Precio 2', 'Link 2', 'Regalo 3', 'Precio 3', 'Link 3']];
    for (const p of personas) filas.push([p.nombre, ...[0, 1, 2].flatMap((i) => [p.opciones[i]?.regalo, p.opciones[i]?.precio, p.opciones[i]?.link])]);
    const regalos = personas.reduce((s, p) => s + p.opciones.length, 0);
    filas.push(['TOTAL', `${personas.filter((p) => p.opciones.length).length} personas con regalos`, `${regalos} regalos`]);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    return res.status(200).send(filas.map((f) => f.map(celda).join(',')).join('\n'));
  } catch (e) {
    console.error(e);
    return res.status(500).send('No se pudo leer');
  }
}
