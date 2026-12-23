// Temporal: muestra qué recibe el servidor de una tienda.
export default async function handler(req, res) {
  try {
    const r = await fetch(String(req.query.url), { redirect: 'follow', signal: AbortSignal.timeout(8000),
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'accept-language': 'es-PE,es;q=0.9', accept: 'text/html' } });
    const h = await r.text();
    const i = h.search(/"price"|itemprop="price"|ld\+json|product:price/);
    return res.status(200).json({ status: r.status, final: r.url, largo: h.length, titulo: h.match(/<title>([^<]*)/)?.[1], cerca: i >= 0 ? h.slice(Math.max(0, i - 100), i + 300) : null });
  } catch (e) { return res.status(200).json({ error: String(e) }); }
}
