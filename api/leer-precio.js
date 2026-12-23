// Intenta leer el precio en soles de la página de un producto.
const NAVEGADOR = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

const numero = (v) => {
  if (v == null) return null;
  let t = String(v).replace(/[^\d.,]/g, '');
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/,/g, '');
  const n = Number(t);
  return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null;
};

function desdeJsonLd(html) {
  const precios = [];
  const buscar = (o) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(buscar);
    const moneda = o.priceCurrency || o.currency;
    const p = numero(o.price ?? o.lowPrice);
    if (p && (!moneda || /PEN|S\//i.test(moneda))) precios.push(p);
    Object.values(o).forEach(buscar);
  };
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { buscar(JSON.parse(m[1].trim())); } catch { /* JSON mal formado */ }
  }
  return precios[0] || null;
}

function desdeMeta(html) {
  const meta = (nombre) => html.match(new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${nombre}["'][^>]*content=["']([^"']+)`, 'i'))?.[1]
    || html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${nombre}["']`, 'i'))?.[1];
  const moneda = meta('product:price:currency') || meta('og:price:currency') || meta('priceCurrency');
  if (moneda && !/PEN/i.test(moneda)) return null;
  return numero(meta('product:price:amount') || meta('og:price:amount') || meta('price'));
}

function desdeTexto(html) {
  const m = html.match(/"price"\s*:\s*"?(\d+(?:\.\d+)?)"?\s*,\s*"(?:currency_id|priceCurrency|currency)"\s*:\s*"PEN"/i)
    || html.match(/"(?:currency_id|priceCurrency)"\s*:\s*"PEN"[^{}]{0,120}"price"\s*:\s*"?(\d+(?:\.\d+)?)/i)
    || html.match(/S\/\s?(\d{1,4}(?:[.,]\d{2})?)/);
  return numero(m?.[1]);
}

export async function leerPrecio(link) {
  if (!/^https?:\/\//i.test(link || '')) return null;
  try {
    const r = await fetch(link, {
      redirect: 'follow', signal: AbortSignal.timeout(7000),
      headers: { 'user-agent': NAVEGADOR, 'accept-language': 'es-PE,es;q=0.9', accept: 'text/html' },
    });
    if (!r.ok) return null;
    const html = (await r.text()).slice(0, 2_000_000);
    return desdeJsonLd(html) ?? desdeMeta(html) ?? desdeTexto(html);
  } catch {
    return null;
  }
}

export { numero };
