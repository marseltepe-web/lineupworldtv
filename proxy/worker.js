/**
 * LINEUP WORLD TV yayın aktarıcısı (Cloudflare Worker, ücretsiz planda çalışır)
 *
 * Ne işe yarar: Yalnızca güvensiz (http://) adresi olan ya da tarayıcıdan erişime (CORS) kapalı
 * yayınları HTTPS üzerinden aktarır. HLS çalma listelerindeki tüm adresleri de aktarıcıya yönlendirir.
 *
 * Kurulum: dash.cloudflare.com › Workers & Pages › Create › Worker › bu dosyayı yapıştır › Deploy.
 * Worker › Settings › Domains & Routes › Add › Custom domain: proxy.lineupworldtv.com
 * Sonra config.js içindeki proxy alanına 'https://proxy.lineupworldtv.com' yaz.
 * ALLOWED_ORIGINS yalnızca lineupworldtv.com'a izin verir; böylece aktarıcıyı başkaları kullanamaz.
 */
const ALLOWED_ORIGINS = ['https://lineupworldtv.com', 'https://www.lineupworldtv.com', 'http://localhost:8000']; // herkese açmak için: ['*']

export default {
  async fetch(req) {
    const origin = req.headers.get('Origin') || '';
    const allow = ALLOWED_ORIGINS.includes('*') ? '*' : (ALLOWED_ORIGINS.includes(origin) ? origin : '');
    const cors = { 'Access-Control-Allow-Origin': allow || 'null', 'Access-Control-Allow-Headers': '*', 'Access-Control-Expose-Headers': '*' };
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (!allow) return new Response('Forbidden', { status: 403 });

    const u = new URL(req.url);
    const target = u.searchParams.get('url');
    if (!target || !/^https?:\/\//i.test(target)) return new Response('LINEUP WORLD TV proxy: ?url= gerekli', { status: 400, headers: cors });
    const ref = u.searchParams.get('ref') || '', ua = u.searchParams.get('ua') || '';

    const headers = new Headers();
    if (ref) headers.set('Referer', ref);
    headers.set('User-Agent', ua || 'Mozilla/5.0 (LINEUP WORLD TV)');
    const range = req.headers.get('Range'); if (range) headers.set('Range', range);

    let r;
    try { r = await fetch(target, { headers, redirect: 'follow', cf: { cacheTtl: 2 } }); }
    catch (e) { return new Response('Upstream error', { status: 502, headers: cors }); }

    const type = r.headers.get('content-type') || '';
    const isList = /mpegurl/i.test(type) || /\.m3u8?(\?|$)/i.test(new URL(r.url).pathname);
    const outH = new Headers(cors);
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control']) { const v = r.headers.get(h); if (v) outH.set(h, v); }

    if (!isList) return new Response(r.body, { status: r.status, headers: outH });

    // Çalma listesindeki adresleri aktarıcıya yönlendir
    const base = r.url;
    const self = u.origin + u.pathname;
    const wrap = s => { const abs = new URL(s, base).href; return self + '?url=' + encodeURIComponent(abs) + (ref ? '&ref=' + encodeURIComponent(ref) : '') + (ua ? '&ua=' + encodeURIComponent(ua) : ''); };
    const text = (await r.text()).split('\n').map(line => {
      const t = line.trim();
      if (!t) return line;
      if (t.startsWith('#')) return line.replace(/URI="([^"]+)"/g, (_, p) => `URI="${wrap(p)}"`);
      return wrap(t);
    }).join('\n');
    outH.delete('content-length');
    outH.set('content-type', 'application/vnd.apple.mpegurl');
    return new Response(text, { status: r.status, headers: outH });
  }
};
