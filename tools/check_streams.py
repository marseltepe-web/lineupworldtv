#!/usr/bin/env python3
"""LINEUP WORLD TV — gece yayın kontrolü.

catalog.js içindeki her yayın adresini dener ve sonucu yayının bit alanına yazar:
  4 = yanıt vermedi / yayın listesi değil (ölü)
  8 = tarayıcıdan doğrudan açılamaz (CORS izni yok ya da https listede http parça var; aktarıcıyla açılabilir)
YouTube adresleri denenmez. Kullanım:  python3 tools/check_streams.py catalog.js [eşzamanlı=64] [zaman_aşımı=10]
"""
import json, re, ssl, sys, time, concurrent.futures as cf
from urllib.request import Request, urlopen
from urllib.parse import urljoin

path = sys.argv[1]
WORKERS = int(sys.argv[2]) if len(sys.argv) > 2 else 64
TIMEOUT = float(sys.argv[3]) if len(sys.argv) > 3 else 10
ORIGIN = 'https://lineupworldtv.com'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
YT = re.compile(r'youtube\.com|youtu\.be')
ctx = ssl.create_default_context()

raw = open(path, encoding='utf-8').read()
is_js = path.endswith('.js')
cat = json.loads(raw[raw.index('=') + 1:raw.rstrip().rindex(';')] if is_js else raw)

def fetch(url, ref, ua):
    h = {'User-Agent': ua or UA, 'Origin': ORIGIN, 'Accept': '*/*'}
    if ref: h['Referer'] = ref
    r = urlopen(Request(url, headers=h), timeout=TIMEOUT, context=ctx)
    return r, r.read(65536)

def check(url, ref, ua):
    """(ölü_mü, tarayıcıya_kapalı_mı) döndürür."""
    if YT.search(url):
        return False, False
    try:
        r, body = fetch(url, ref, ua)
        ctype = (r.headers.get('Content-Type') or '').lower()
        acao = r.headers.get('Access-Control-Allow-Origin') or ''
        text = body[:65536].decode('utf-8', 'ignore')
        if r.status != 200 or not ('#EXTM3U' in text[:2048] or 'mpegurl' in ctype or ctype.startswith('video/')):
            return True, False
        closed = acao not in ('*', ORIGIN)
        lines = [l.strip() for l in text.splitlines() if l.strip() and not l.startswith('#')]
        # https liste içinde http alt liste/parça: tarayıcı engeller
        final = r.geturl()
        if final.startswith('https') and any(urljoin(final, l).startswith('http:') for l in lines[:20]):
            closed = True
        # ana liste ise ilk alt listeyi de dene (bazı sunucular ana listeyi verip alt listede düşer)
        if '#EXT-X-STREAM-INF' in text and lines:
            try:
                r2, b2 = fetch(urljoin(final, lines[0]), ref, ua)
                if r2.status != 200 or '#EXTM3U' not in b2[:2048].decode('utf-8', 'ignore'):
                    return True, False
                if (r2.headers.get('Access-Control-Allow-Origin') or '') not in ('*', ORIGIN):
                    closed = True
            except Exception:
                return True, False
        return False, closed
    except Exception:
        return True, False

jobs = [(ci, si, s) for ci, c in enumerate(cat['ch']) for si, s in enumerate(c[7])]
t0 = time.time(); dead = closed = 0
with cf.ThreadPoolExecutor(WORKERS) as ex:
    futs = {ex.submit(check, s[0], s[3], s[4]): (ci, si) for ci, si, s in jobs}
    for n, f in enumerate(cf.as_completed(futs), 1):
        ci, si = futs[f]
        d, c = f.result()
        s = cat['ch'][ci][7][si]
        s[2] = (s[2] & ~12) | (4 if d else 0) | (8 if c else 0)
        dead += d; closed += c
        if n % 1000 == 0:
            print(f'{n}/{len(jobs)} denendi ({time.time() - t0:.0f} sn)', flush=True)

cat['checked'] = time.strftime('%Y-%m-%d', time.gmtime())
data = json.dumps(cat, ensure_ascii=False, separators=(',', ':'))
open(path, 'w', encoding='utf-8').write('window.WC_CATALOG=' + data + ';\n' if is_js else data)
print(f'{len(jobs)} yayın: {dead} yanıt vermedi, {closed} tarayıcıya kapalı ({time.time() - t0:.0f} sn)')
