import writeExcelFile from 'write-excel-file/node';
import { leer, panel } from './perfiles.js';

const titulo = (value) => ({ value, type: String, fontWeight: 'bold', textColor: '#ffffff', backgroundColor: '#c9222f' });
const celda = (value, extra) => (value ? { value, type: String, wrap: true, alignVertical: 'top', ...extra } : null);

// Arma el Excel en el momento, siempre con los regalos más recientes.
export default async function handler(req, res) {
  try {
    const personas = panel((await leer()).datos);
    const filas = [
      ['Nombre', 'Regalo 1', 'Precio 1', 'Link 1', 'Regalo 2', 'Precio 2', 'Link 2', 'Regalo 3', 'Precio 3', 'Link 3'].map(titulo),
      ...personas.map((p) => [
        celda(p.nombre, { fontWeight: 'bold' }),
        ...[0, 1, 2].flatMap((i) => [celda(p.opciones[i]?.regalo), p.opciones[i]?.precio ? { value: p.opciones[i].precio, type: Number, format: '"S/" 0.00' } : null, celda(p.opciones[i]?.link)]),
      ]),
    ];
    const archivo = await writeExcelFile(filas, {
      sheet: 'Regalos', stickyRowsCount: 1, stickyColumnsCount: 1,
      columns: [{ width: 16 }, ...[0, 1, 2].flatMap(() => [{ width: 32 }, { width: 11 }, { width: 40 }])],
    }).toBuffer();
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="regalos-familia.xlsx"');
    return res.status(200).send(archivo);
  } catch (e) {
    console.error(e);
    return res.status(500).send('No se pudo crear el Excel. Intenta de nuevo en un momento.');
  }
}
