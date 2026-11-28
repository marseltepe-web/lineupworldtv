#!/usr/bin/env python3
"""iptv-org/iptv deposundaki ülke dosyalarından, kanal kimliği (tvg-id) olmayan yayınları toplar
ve extra.json üretir. Kullanım:
  git clone --depth 1 --filter=blob:none --sparse https://github.com/iptv-org/iptv.git
  (cd iptv && git sparse-checkout set streams)
  python3 tools/build_extra.py iptv/streams extra.json
"""
import json, os, re, sys, unicodedata
src, out = sys.argv[1], sys.argv[2]
FIX = {'uk': 'GB', 'int': None}
ADULT = re.compile(r'(xxx|adult|porn|erotic|erotik|sexy|\bsex\b|18\+|playboy|hustler|desire|naughty|nude|fetish)', re.I)
def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode()
    return re.sub(r'[^A-Za-z0-9]+', '', s)[:40] or 'tv'
items, seen = [], set()
for fn in sorted(os.listdir(src)):
    if not fn.endswith('.m3u'): continue
    pre = re.split(r'[_.]', fn)[0].lower()
    cc = FIX.get(pre, pre.upper() if len(pre) == 2 else None)
    if not cc: continue
    lines = open(os.path.join(src, fn), encoding='utf-8').read().splitlines()
    for i, l in enumerate(lines):
        if not l.startswith('#EXTINF'): continue
        m = re.search(r'tvg-id="([^"]*)"', l)
        if m and m.group(1): continue
        title = l.split(',', 1)[1].strip() if ',' in l else ''
        url = next((x.strip() for x in lines[i + 1:i + 4] if x.strip() and not x.startswith('#')), '')
        if not url or not title or ADULT.search(title) or url in seen: continue
        seen.add(url)
        labels = re.findall(r'\[([^\]]+)\]', title)
        q = re.search(r'\((\d{3,4}p)\)', title)
        name = re.sub(r'\s*[\[(][^\])]*[\])]', '', title).strip() or title
        items.append({'c': cc, 'n': name, 'u': url, 'q': q.group(1) if q else None, 'l': labels})
json.dump(items, open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(items), 'yayın,', os.path.getsize(out), 'bayt')
