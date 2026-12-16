import { get, put } from '@vercel/blob';
import { createHash } from 'node:crypto';

const ARCHIVO = 'datos.json';
const FAMILIA = ['Vero', 'Daniella', 'Alexandra', 'Alexandre', 'Adrianito', 'Emiliano', 'Hilda', 'Chana', 'Jhamira',
  'Naty', 'Manuel', 'Axel', 'Melanie', 'Paty', 'Julio', 'Daniel', 'Aldair'];

const aId = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const cifrar = (id, clave) => createHash('sha256').update(`${id}:${clave}`).digest('hex');
const texto = (v, max) => String(v ?? '').trim().slice(0, max);

export async function leer() {
  const r = await get(ARCHIVO, { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } });
  if (!r) return { datos: {}, etag: null };
  // Si el archivo llega comprimido, su versión trae el prefijo W/ y put() no la reconoce.
  return { datos: await new Response(r.stream).json(), etag: r.blob.etag.replace(/^W\//, '') };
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
      if (regalo || link) opciones.push({ regalo, link });
    }

    // Si dos personas guardan a la vez, se vuelve a leer y se reintenta para no pisar a nadie.
    for (let intento = 0; intento < 6; intento++) {
      const { datos, etag } = await leer();
      const actual = Object.hasOwn(datos, id) ? datos[id] : null;
      const maestra = process.env.CLAVE_MAESTRA;
      if (!actual && !FAMILIA.some((n) => aId(n) === id) && Object.keys(datos).length >= 60) {
        return res.status(400).json({ error: 'Ya no caben más personas.' });
      }
      if (b.nuevo && (actual || FAMILIA.some((n) => aId(n) === id))) {
        return res.status(409).json({ error: 'Ese nombre ya está en el panel. Búscalo y tócalo.' });
      }
      const esMaestra = Boolean(maestra) && clave === maestra;
      if (actual?.clave && !esMaestra && actual.clave !== cifrar(id, clave)) {
        return res.status(403).json({ error: 'La clave no coincide. Si la olvidaste, avisa por el grupo.' });
      }
      if (!opciones.length && !actual) return res.status(400).json({ error: 'Pon al menos un regalo: el link o el texto.' });
      const nueva = actual?.clave || (clave && !esMaestra ? cifrar(id, clave) : null);
      // Guardar todo vacío borra la lista de esa persona.
      if (opciones.length) datos[id] = { nombre, opciones, clave: nueva };
      else delete datos[id];
      try {
        await put(ARCHIVO, JSON.stringify(datos), {
          access: 'private', contentType: 'application/json', addRandomSuffix: false,
          ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
        });
        return res.status(200).json({ personas: panel(datos) });
      } catch (e) {
        if (intento === 5) throw e;
        await new Promise((s) => setTimeout(s, 120 + Math.random() * 300));
      }
    }
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'No se pudo conectar. Intenta de nuevo en un momento.' });
  }
}
