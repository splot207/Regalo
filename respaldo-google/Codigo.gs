// Recibe los regalos de regalos-de-familia.vercel.app y los copia en la hoja de respaldo.
const HOJA_ID = '121CRKvsDfR7HGi9K36g0uTG5VjDM4AHWQkBAcHSsf_g';
const CLAVE = 'PON_AQUI_LA_CLAVE_DE_RESPALDO_CLAVE';

function doPost(e) {
  const datos = JSON.parse(e.postData.contents);
  if (datos.clave !== CLAVE) return ContentService.createTextOutput('no');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return ContentService.createTextOutput('ocupado');
  try {
    const libro = SpreadsheetApp.openById(HOJA_ID);
    // Pestaña "Historial": cada guardado, con fecha de Lima, por si algo se borra.
    const historial = libro.getSheetByName('Historial') || libro.insertSheet('Historial');
    if (historial.getLastRow() === 0) historial.appendRow(['Fecha', 'Quién guardó', 'Regalos (texto)']);
    historial.appendRow([datos.fecha || new Date(), datos.quien, datos.resumen]);
    // Pestaña "Regalos": la lista completa. Solo se reemplaza con una copia más nueva.
    const props = PropertiesService.getScriptProperties();
    if (Number(props.getProperty('ultima') || 0) > datos.hora) return ContentService.createTextOutput('viejo');
    props.setProperty('ultima', String(datos.hora));
    const hoja = libro.getSheets()[0];
    hoja.setName('Regalos');
    hoja.clearContents();
    hoja.getRange(1, 1, datos.filas.length, datos.filas[0].length).setValues(datos.filas);
    hoja.getRange(1, 1, 1, datos.filas[0].length).setFontWeight('bold');
    hoja.setFrozenRows(1);
    return ContentService.createTextOutput('ok');
  } finally {
    lock.releaseLock();
  }
}
