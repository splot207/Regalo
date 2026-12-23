import { leerPrecio } from './leer-precio.js';

export default async function handler(req, res) {
  const precio = await leerPrecio(String(req.query?.url || ''));
  res.setHeader('Cache-Control', 'public, s-maxage=3600');
  return res.status(200).json({ precio });
}
