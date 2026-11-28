#!/usr/bin/env python3
"""WORLDCAST kanal kataloğunu üretir (catalog.js).

Girdi: iptv-org API dosyalarının bulunduğu klasör (channels, streams, feeds, logos,
countries, categories, blocklist, languages .json) ve build_extra.py çıktısı extra.json.
Kullanım:  python3 tools/build_catalog.py api/ extra.json catalog.js
"""
import json, os, re, sys, unicodedata, datetime

api, extra_path, out = sys.argv[1], sys.argv[2], sys.argv[3]
J = lambda n: json.load(open(os.path.join(api, n + '.json'), encoding='utf-8'))
channels, streams, feeds, logos = J('channels'), J('streams'), J('feeds'), J('logos')
countries, categories, blocklist, languages = J('countries'), J('categories'), J('blocklist'), J('languages')
extra = json.load(open(extra_path, encoding='utf-8')) if os.path.exists(extra_path) else []

blocked = {b['channel'] for b in blocklist}
lang_name = {l['code']: l['name'] for l in languages}
LBITS = {'Geo-blocked': 1, 'Not 24/7': 2}

def lbits(labels):
    b = 0
    for l in labels or []:
        b |= LBITS.get(l, 0)
    return b

# kanal dilleri: ana yayın akışının (is_main) dilleri
ch_langs = {}
for f in feeds:
    if f.get('is_main') or f['channel'] not in ch_langs:
        if f.get('languages'):
            ch_langs[f['channel']] = f['languages']

# logo: akış bağımsız, kullanımda, png/svg, makul genişlik
def logo_rank(l):
    return (l.get('feed') is None, bool(l.get('in_use', True)), (l.get('format') or '').upper() in ('PNG', 'SVG'), -abs((l.get('width') or 300) - 300))
best_logo = {}
for l in logos:
    c = l.get('channel')
    if not c or not l.get('url'):
        continue
    if c not in best_logo or logo_rank(l) > logo_rank(best_logo[c]):
        best_logo[c] = l

def q(s):
    m = re.match(r'(\d+)', s or '')
    return int(m.group(1)) if m else 0

by_ch = {}
for s in streams:
    if s.get('channel') and s.get('url'):
        by_ch.setdefault(s['channel'], []).append(s)

out_ch, used_langs, used_cats, ccount = [], set(), set(), {}
for c in channels:
    if c.get('is_nsfw') or c.get('closed') or c['id'] in blocked or c['id'] not in by_ch:
        continue
    seen, st = set(), []
    for s in sorted(by_ch[c['id']], key=lambda s: (not s['url'].startswith('https'), -q(s.get('quality')))):
        if s['url'] in seen:
            continue
        seen.add(s['url'])
        st.append([s['url'], q(s.get('quality')), lbits(s.get('labels')), s.get('referrer') or '', s.get('user_agent') or ''])
    cats = c.get('categories') or ['general']
    langs = ch_langs.get(c['id'], [])
    used_langs.update(langs); used_cats.update(cats)
    ccount[c['country']] = ccount.get(c['country'], 0) + 1
    out_ch.append([c['id'], c['name'], c['country'], cats, (best_logo.get(c['id']) or {}).get('url', ''), langs, c.get('website') or '', st, c.get('alt_names') or []])

# kimliksiz yayınlar: aynı ülke + aynı ad tek kanalda toplanır
def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^A-Za-z0-9]+', '', s)[:40] or 'tv'
groups = {}
for x in extra:
    key = (x['c'], x['n'].lower())
    g = groups.setdefault(key, {'c': x['c'], 'n': x['n'], 'st': []})
    g['st'].append([x['u'], q(x.get('q')), lbits(x.get('l')), '', ''])
known = {(c[2], c[1].lower()) for c in out_ch}
for (cc, low), g in groups.items():
    if (cc, low) in known:
        # aynı adlı tanımlı kanal varsa kaynak olarak ekle
        for c in out_ch:
            if c[2] == cc and c[1].lower() == low:
                urls = {s[0] for s in c[7]}
                c[7].extend(s for s in g['st'] if s[0] not in urls)
                break
        continue
    g['st'].sort(key=lambda s: (not s[0].startswith('https'), -s[1]))
    ccount[cc] = ccount.get(cc, 0) + 1
    used_cats.add('general')
    out_ch.append(['x:' + cc + ':' + slug(g['n']), g['n'], cc, ['general'], '', [], '', g['st'], []])

# aile dostu: yetişkin / riskli adlı kanallar hiç alınmaz
RISKY = re.compile(r'(xxx|porn|erotic|erotik|adult|sexy|\bsex\b|playboy|hustler|brazzers|penthouse|dorcel|redlight|nsfw|18\+|\+18|desire|naughty|fetish|nude|striptease|kamasutra)', re.I)
out_ch = [c for c in out_ch if not RISKY.search(c[1] + ' ' + c[0])]
# telif riski: şifreli (paralı) spor kanalları alınmaz; ücretsiz/yasal olanlar kalır
PAID = re.compile(r'(bein ?sports?|\bs sport|sky ?sports?|\bdazn|\bespn|eurosport|tnt sports|canal\+ ?sport|golf \+|movistar|premier sports|arena ?sport|setanta|digi ?sport|polsat sport|\bmatch!|sport ?tv ?\d|sport ?tv\+|fox sports|supersport|max ?sport \d|prima (sport )?ppv|\b5 ?(max|sport)\b|win\+ ?futbol|tigo sports|viju\+ ?sport|l1 ?max|bicolor\+|sport extra|nova ?sport|diema sport|ssc sport|ad sports premium|alkass|tivibu spor|exxen ?spor|\btod\b|lig ?tv|smart ?spor|osn sports|bt sport|sportklub|sport klub|cosmote sport|nova sports|showtime sports)', re.I)
FREE = re.compile(r'(xtra|pluto|ringside|ocho|sky sport news\b(?!.*uk)|women)', re.I)
def paid(name, cid=''):
    if FREE.search(name) and not (cid.endswith('.uk') and 'news' in name.lower()): return False
    return bool(PAID.search(name)) or cid == '5Plus.il'
out_ch = [c for c in out_ch if not paid(c[1], c[0])]
out_ch.sort(key=lambda c: c[1].lower())
cat = {
    'v': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d'),
    'countries': [[c['code'], c['name'], c.get('flag', '')] for c in countries if ccount.get(c['code'])],
    'cats': [[c['id'], c['name']] for c in categories if c['id'] in used_cats],
    'langs': {l: lang_name.get(l, l) for l in sorted(used_langs)},
    'ch': out_ch,
}
data = json.dumps(cat, ensure_ascii=False, separators=(',', ':'))
# .js çıktısı: sayfa dosyadan (file://) açıldığında da yüklenebilsin
with open(out, 'w', encoding='utf-8') as f:
    f.write('window.WC_CATALOG=' + data + ';\n' if out.endswith('.js') else data)
print(len(out_ch), 'kanal,', len(cat['countries']), 'ülke,', os.path.getsize(out) // 1024, 'KB')
