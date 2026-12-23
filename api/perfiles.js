import { waitUntil } from '@vercel/functions';
import { leerPrecio, numero } from './leer-precio.js';
import { leerTodo, leerUno, cuantos, guardarUno, borrarUno } from './almacen.js';
import { createHash } from 'node:crypto';

const FAMILIA = ['Vero', 'Daniella', 'Alexandra', 'Alexandre', 'Adrianito', 'Emiliano', 'Hilda', 'Chana', 'Jhamira',
  'Naty', 'Manuel', 'Axel', 'Melanie', 'Paty', 'Julio', 'Daniel', 'Aldair'];

const aId = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cifrar = (id, clave) => createHash('sha256').update(`${id}:${clave}`).digest('hex');
const texto = (v, max) => String(v ?? '').trim().slice(0, max);

export async function leer() {
  return { datos: await leerTodo() };
}

// Acepta el texto completo que copian las tiendas y se queda con el link.
function limpiarLink(v) {
  const t = texto(v, 8000);
  const m = t.match(/https?:\/\/\S+/i) || t.match(/(?:www\.)?[\w-]+(?:\.[\w-]+)+\S*/i);
  if (!m) return '';
  try {
    const u = new URL(/^https?:/i.test(m[0]) ? m[0] : `https://${m[0]}`);
    return u.href;
  } catch { return ''; }
}

export function panel(datos) {
  const ids = [...new Set([...FAMILIA.map(aId), ...Object.keys(datos)])];
  const nombres = Object.fromEntries(FAMILIA.map((n) => [aId(n), n]));
  return ids.map((id) => ({
    id,
    nombre: nombres[id] || datos[id].nombre,
    opciones: datos[id]?.opciones || [],
    protegido: Boolean(datos[id]?.clave),
  }));
}

// Copia todo en la hoja de Google Drive de Splot. Si falla, el guardado sigue igual.
async function respaldar(personas, quien) {
  const url = process.env.RESPALDO_URL;
  if (!url) return;
  const filas = [['Nombre', 'Regalo 1', 'Precio 1', 'Link 1', 'Regalo 2', 'Precio 2', 'Link 2', 'Regalo 3', 'Precio 3', 'Link 3']];
  for (const p of personas) filas.push([p.nombre, ...[0, 1, 2].flatMap((i) => [p.opciones[i]?.regalo || '', p.opciones[i]?.precio ?? '', p.opciones[i]?.link || ''])]);
  const yo = personas.find((p) => p.nombre === quien);
  const resumen = yo?.opciones.length ? yo.opciones.map((o) => [o.regalo, o.precio && `S/ ${o.precio}`, o.link].filter(Boolean).join(' · ')).join(' | ') : 'Borró su lista';
  try {
    const r = await fetch(url, {
      method: 'POST', redirect: 'follow', signal: AbortSignal.timeout(45000),
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({
        clave: process.env.RESPALDO_CLAVE, quien, resumen, filas, hora: Date.now(),
        fecha: new Date().toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'medium' }),
      }),
    });
    const t = (await r.text()).trim();
    if (t !== 'ok' && t !== 'viejo') console.error('Respaldo no aceptado:', t.slice(0, 80));
  } catch (e) {
    console.error('Respaldo no llegó:', e.message);
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') return res.status(200).json({ personas: panel((await leer()).datos) });
    if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

    const b = req.body || {};
    const nombre = texto(b.nombre, 30);
    const id = aId(nombre);
    const clave = texto(b.clave, 40);
    if (!id) return res.status(400).json({ error: 'Falta el nombre.' });

    const opciones = [];
    for (const o of Array.isArray(b.opciones) ? b.opciones.slice(0, 3) : []) {
      let regalo = texto(o?.regalo, 8000);
      const crudo = texto(o?.link, 8000);
      let link = limpiarLink(crudo);
      // Basta con el link o con el texto. Nada de lo escrito bloquea el guardado.
      if (crudo && !link) regalo = [regalo, crudo].filter(Boolean).join('\n');
      const enTexto = regalo.match(/https?:\/\/\S+/i)?.[0];
      if (!link && enTexto && (link = limpiarLink(enTexto))) regalo = regalo.replace(enTexto, '').trim();
      regalo = texto(regalo, 300);
      if (!regalo && !link) continue;
      // El precio lo pone la persona; si lo deja vacío se intenta leer de la tienda.
      const precio = numero(o?.precio) ?? (link ? await leerPrecio(link) : null);
      opciones.push({ regalo, link, precio });
    }

    const actual = await leerUno(id);
    const enLista = FAMILIA.some((n) => aId(n) === id);
    const maestra = process.env.CLAVE_MAESTRA;
    if (!actual && !enLista && (await cuantos()) >= 60) return res.status(400).json({ error: 'Ya no caben más personas.' });
    if (b.nuevo && (actual || enLista)) return res.status(409).json({ error: 'Ese nombre ya está en el panel. Búscalo y tócalo.' });
    const esMaestra = Boolean(maestra) && clave === maestra;
    if (actual?.clave && !esMaestra && actual.clave !== cifrar(id, clave)) {
      return res.status(403).json({ error: 'La clave no coincide. Si la olvidaste, avisa por el grupo.' });
    }
    if (!opciones.length && !actual) return res.status(400).json({ error: 'Pon al menos un regalo: el link o el texto.' });
    const nueva = actual?.clave || (clave && !esMaestra ? cifrar(id, clave) : null);
    // Guardar todo vacío borra la lista de esa persona.
    if (opciones.length) await guardarUno(id, { nombre, opciones, clave: nueva });
    else await borrarUno(id);
    const personas = panel(await leerTodo());
    // El respaldo sigue en segundo plano: la persona no tiene que esperarlo.
    waitUntil(respaldar(personas, nombre));
    return res.status(200).json({ personas });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'No se pudo conectar. Intenta de nuevo en un momento.' });
  }
}
