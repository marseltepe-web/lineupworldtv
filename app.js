/* LINEUP WORLD TV — Global TV Streaming (lineupworldtv.com)
   Kanal verisi: iptv-org (catalog.js, tools/build_catalog.py ile üretilir; yoksa canlı API) */
(() => {
  const C = window.LWTV_CONFIG || window.WORLDCAST_CONFIG || {};
  const I = window.I18N;
  const t = I.t;
  const PAGE = 60;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('wc_' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('wc_' + k, JSON.stringify(v)); } catch {} }
  };
  const SECURE = location.protocol === 'https:';
  const FEATURED_IDS = ['TRT1.tr', 'TRTHaber.tr', 'TRTWorld.tr', 'CCTV1.cn', 'CCTV13.cn', 'CGTN.cn', 'CGTNDocumentary.cn', 'France24English.fr', 'France24.fr', 'DWEnglish.de', 'DW.de',
    'AlJazeeraEnglish.qa', 'AlJazeera.qa', 'Euronews.fr', 'EuronewsEnglish.fr', 'NHKWorldJapan.jp', 'ABCNewsLive.us', 'CBSNews.us', 'NBCNewsNOW.us', 'SkyNews.uk', 'BBCNews.uk', 'TV5MondeInfo.fr',
    'RTVEInternacional.es', '24Horas.es', 'TVPublica.ar', 'RTPInternacional.pt', 'RecordNews.br', 'TVCultura.br', 'Rossiya24.ru', 'PerviyKanal.ru', 'RTNews.ru', 'ArirangTV.kr', 'KBSWorld.kr'];

  // ---------- Durum ----------
  const state = {
    channels: [], byId: new Map(), countries: new Map(), cats: [], langNames: {},
    country: 'ALL', cat: 'all', lang: 'all', view: 'all', q: '',
    list: [], shown: 0, current: null, attempts: [], attempt: 0,
    fav: new Set(store.get('fav', [])), recent: store.get('recent', []),
    failed: store.get('failed', {}), reported: new Set(store.get('reported', []))
  };
  const recentlyFailed = id => state.failed[id] && Date.now() - state.failed[id] < 3 * 864e5;

  const el = {
    grid: $('#grid'), more: $('#more'), count: $('#count'), countries: $('#countries'), cats: $('#cats'),
    video: $('#video'), screen: $('#screen'), overlay: $('#overlay'), overlayText: $('#overlayText'),
    nowName: $('#nowName'), nowSub: $('#nowSub'), nowLogo: $('#nowLogo'), live: $('#liveTag'), epg: $('#epg'),
    sources: $('#sources'), quality: $('#quality'), audioSel: $('#audioSel'), subsSel: $('#subsSel'),
    favBtn: $('#favBtn'), side: $('#side'), toolbar: $('#toolbar'), details: $('#details'), note: $('#note'),
    osd: $('#osd'), featured: $('#featured'), frow: $('#frow'), langFilter: $('#langFilter'), favs: $('#favs'), favrow: $('#favrow')
  };

  // ---------- Yardımcılar ----------
  // yaygın ülke adları: tarayıcının resmi adlarına ek olarak (ör. İngiltere → Birleşik Krallık)
  const ALIASES = {
    US: ['อเมริกา', 'abd', 'amerika', 'america', 'usa', 'u.s.a', 'united states', 'eeuu', 'ee.uu', 'estados unidos', 'eua', 'états-unis', 'etats-unis', '美国', 'сша', 'америка'],
    GB: ['อังกฤษ', 'ingiltere', 'i̇ngiltere', 'england', 'uk', 'britain', 'great britain', 'büyük britanya', 'inglaterra', 'reino unido', 'angleterre', 'royaume-uni', '英国', '英格兰', 'великобритания', 'англия'],
    NL: ['hollanda', 'holland', 'holanda', 'hollande', '荷兰', 'голландия'],
    KR: ['kore', 'korea', 'south korea', 'corea', 'corée', 'coreia', '韩国', 'корея'],
    KP: ['kuzey kore', 'north korea'],
    RU: ['rusya', 'russia', 'rusia', 'russie', 'rússia', '俄罗斯', 'россия'],
    CN: ['çin', 'china', 'chine', '中国', 'китай'],
    AE: ['dubai', 'emirates', 'bae', 'uae'],
    CZ: ['çek cumhuriyeti', 'czech republic', 'czech'],
    CI: ['fildişi sahili', 'ivory coast', 'costa de marfil'],
    VA: ['vatican'], TW: ['taiwan', 'tayvan', '台湾']
  };
  const countryMatches = (code, q) => {
    if (!code || !q) return false;
    const co = state.countries.get(code);
    return countryLabel(code).toLocaleLowerCase(I.lang).includes(q) || (co?.name || '').toLowerCase().includes(q) || code.toLowerCase() === q ||
      (ALIASES[code] || []).some(x => x.startsWith(q) || (q.length > 3 && x.includes(q)));
  };
  // arama sıralaması: tam eşleşen kısaltma/ad en üstte, sonra adı aranan harflerle başlayanlar
  const countryRank = (code, q) => {
    const l = countryLabel(code).toLocaleLowerCase(I.lang);
    if (l === q || code.toLowerCase() === q || (ALIASES[code] || []).includes(q)) return 0;
    if (l.startsWith(q) || (ALIASES[code] || []).some(x => x.startsWith(q))) return 1;
    return 2;
  };
  const countryLabel = code => code ? I.region(code, state.countries.get(code)?.name) : '';
  // bayrak resimleri (flags/xx.png): emoji bayraklar Windows'ta görünmüyor
  const flagImg = (code, cls = 'flg') => code && code !== 'ALL' ? `<img class="${cls}" src="flags/${esc(code.toLowerCase())}.png" alt="" width="20" height="15" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span class="flg-w">🌍</span>';
  const flag = code => code;
  const catLabel = id => I.cat(id, state.cats.find(c => c.id === id)?.name);
  const langLabel = code => I.language(code, state.langNames[code]);
  const proxied = s => C.proxy ? C.proxy.replace(/\/$/, '') + '/?url=' + encodeURIComponent(s.url) + (s.ref ? '&ref=' + encodeURIComponent(s.ref) : '') + (s.ua ? '&ua=' + encodeURIComponent(s.ua) : '') : null;
  // Yayın bitleri: 1 bölge kısıtlı, 2 7/24 değil, 4 gece kontrolünde yanıt vermedi, 8 tarayıcıdan doğrudan açılamıyor (CORS / http parça)
  const browserOK = s => s.url.startsWith('https') && !(s.lb & 8);
  const needsProxy = ch => SECURE && !C.proxy && !ch.streams.some(s => browserOK(s) && !(s.lb & 4)) && !ch.streams.every(s => s.lb & 4);
  const isDead = ch => ch.streams.every(s => s.lb & 4);
  const playable = ch => !needsProxy(ch) && !recentlyFailed(ch.id) && !isDead(ch);
  const working = ch => ch.own || playable(ch);
  state.onlyWorking = store.get('onlyWorking', true);
  // YouTube canlı yayınları (custom-channels.js ile eklenen kanallar için)
  const ytChannel = u => /youtube\.com\/channel\/(UC[\w-]{22})/.exec(u)?.[1];
  const ytVideo = u => /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u)?.[1];
  const isYT = u => !!(ytChannel(u) || ytVideo(u));
  const ytEmbed = u => { const c = ytChannel(u); if (c) return `https://www.youtube.com/embed/live_stream?channel=${c}&autoplay=1&rel=0&modestbranding=1&playsinline=1`; const v = ytVideo(u); return v ? `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&rel=0&modestbranding=1&playsinline=1` : null; };
  const srcLabel = (s, i) => `${t('source', { n: i + 1 })}${isYT(s.url) ? ' · YouTube' : (s.q ? ' · ' + s.q + 'p' : '') + (s.url.startsWith('https') ? '' : ' · http')}`;
  const qBadge = q => q >= 2160 ? '4K' : q >= 1080 ? 'FHD' : q >= 720 ? 'HD' : '';
  const initials = name => { const w = name.replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean); const r = w.length > 1 ? w.slice(0, 2).map(x => [...x][0]).join('') : [...(w[0] || 'TV')].slice(0, 3).join(''); return esc(r.toUpperCase()); };

  function score(ch) {
    let s = 0;
    const i = FEATURED_IDS.indexOf(ch.id); if (i >= 0) s += 40 - i * 0.5;
    if (ch.logo) s += 3;
    if (!needsProxy(ch)) s += 4;
    if (!ch.geo) s += 2;
    if (!ch.n247) s += 1;
    if (ch.cats.includes('news') || ch.cats.includes('general')) s += 1.5;
    if (ch.maxq >= 720) s += 1;
    if (state.fav.has(ch.id)) s += 2;
    if (recentlyFailed(ch.id)) s -= 30;
    if (ch.id.startsWith('x:')) s -= 2;
    if (ch.custom) s += 3;
    return s;
  }
  function featuredFor(code, n = 12) {
    const base = (code === 'ALL' ? state.channels : state.channels.filter(c => c.country === code)).filter(c => !c.own);
    return base.map(c => [score(c), c]).sort((a, b) => b[0] - a[0]).slice(0, n).map(x => x[1]);
  }

  // ---------- Veri ----------
  // 1) catalog.js (site klasöründen; dosyaya çift tıklayarak açınca da çalışır)  2) olmazsa iptv-org'dan canlı
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  async function getCatalog() {
    if (!window.WC_CATALOG) { try { await loadScript('catalog.js'); } catch {} }
    if (window.WC_CATALOG && window.WC_CATALOG.ch?.length) return window.WC_CATALOG;
    return await liveCatalog();
  }
  async function liveCatalog() {
    const API = 'https://iptv-org.github.io/api/';
    const get = n => fetch(API + n + '.json').then(r => { if (!r.ok) throw new Error(n); return r.json(); });
    const [channels, streams, logos, countries, categories, blocklist] = await Promise.all(['channels', 'streams', 'logos', 'countries', 'categories', 'blocklist'].map(get));
    const blocked = new Set(blocklist.map(b => b.channel)), sMap = new Map(), lMap = new Map();
    const LB = { 'Geo-blocked': 1, 'Not 24/7': 2 }, qn = s => parseInt(s) || 0;
    for (const s of streams) if (s.channel && s.url) (sMap.get(s.channel) || sMap.set(s.channel, []).get(s.channel)).push(s);
    for (const l of logos) { if (!l.channel || !l.url) continue; const p = lMap.get(l.channel); if (!p || (!l.feed && p.feed)) lMap.set(l.channel, l); }
    const ch = [], cc = {};
    for (const c of channels) {
      const st = sMap.get(c.id); if (!st || c.is_nsfw || c.closed || blocked.has(c.id)) continue;
      st.sort((a, b) => (b.url.startsWith('https') - a.url.startsWith('https')) || qn(b.quality) - qn(a.quality));
      ch.push([c.id, c.name, c.country, c.categories || [], lMap.get(c.id)?.url || '', [], c.website || '', st.map(s => [s.url, qn(s.quality), (s.labels || []).reduce((b, l) => b | (LB[l] || 0), 0), s.referrer || '', s.user_agent || '']), c.alt_names || []]);
      cc[c.country] = 1;
    }
    ch.sort((a, b) => a[1].localeCompare(b[1]));
    return { countries: countries.filter(c => cc[c.code]).map(c => [c.code, c.name, c.flag]), cats: categories.map(c => [c.id, c.name]), langs: {}, ch };
  }
  const normCC = c => (c === 'UK' ? 'GB' : c);
  async function load() {
    const cat = await getCatalog();
    state.langNames = cat.langs || {};
    for (const [code0, name] of cat.countries) { const code = normCC(code0); if (!state.countries.has(code)) state.countries.set(code, { code, name, n: 0 }); }
    const catCount = {};
    const hidden = new Set((C.hide || []).map(String));
    for (const [id, name, country0, cats, logo, langs, website, st, alt] of cat.ch) {
      if (hidden.has(id)) continue;
      const country = normCC(country0);
      const streams = st.map(([url, q, lb, ref, ua]) => ({ url, q, lb, ref, ua }));
      const ch = {
        id, name, country, cats: cats.length ? cats : ['general'], logo, langs: langs || [], website, streams,
        geo: streams.every(s => s.lb & 1), n247: streams.every(s => s.lb & 2), maxq: Math.max(0, ...streams.map(s => s.q)),
        key: (name + ' ' + (alt || []).join(' ')).toLowerCase()
      };
      state.channels.push(ch); state.byId.set(id, ch);
      const co = state.countries.get(country); if (co) co.n++;
      for (const k of ch.cats) catCount[k] = (catCount[k] || 0) + 1;
    }
    const catNames = new Map(cat.cats);
    for (const x of window.WC_CUSTOM || []) {
      if (!x || !x.id || !x.name || !x.country || !x.streams?.length) continue;
      const streams = x.streams.map(u => ({ url: String(u), q: 0, lb: 0, ref: '', ua: '' }));
      const ex = state.byId.get(x.id);
      if (ex) { const have = new Set(ex.streams.map(s => s.url)); ex.streams.unshift(...streams.filter(s => !have.has(s.url))); ex.custom = true; continue; }
      const code = normCC(String(x.country).toUpperCase());
      if (!state.countries.has(code)) state.countries.set(code, { code, name: code, n: 0 });
      const cats = x.cats?.length ? x.cats : ['general'];
      const ch = { id: x.id, name: x.name, country: code, cats, logo: x.logo || '', langs: x.langs || [], website: x.website || '', streams, geo: false, n247: false, maxq: 0, key: x.name.toLowerCase(), custom: true };
      state.channels.push(ch); state.byId.set(ch.id, ch); state.countries.get(code).n++;
      for (const k of cats) { catCount[k] = (catCount[k] || 0) + 1; if (!catNames.has(k)) catNames.set(k, k); }
    }
    state.channels.sort((a, b) => a.name.localeCompare(b.name));
    state.cats = [...catNames].map(([id, name]) => ({ id, name, n: catCount[id] || 0 })).filter(c => c.n).sort((a, b) => b.n - a.n);
    window.WC_CATALOG = null; // belleği boşalt
  }

  // ---------- Dil seçici ----------
  function fillLangSelects() {
    document.querySelectorAll('.langsel').forEach(s => {
      s.innerHTML = Object.entries(I.LANGS).map(([k, v]) => `<option value="${k}"${k === I.lang ? ' selected' : ''}>${v}</option>`).join('');
      s.onchange = () => I.set(s.value);
    });
  }

  // ---------- Ülkeler, kategoriler, diller ----------
  // Kenar çubuğu: 'countries' (ülke listesi) ya da 'channels' (seçili ülkenin kanalları)
  const side = { mode: 'countries', code: null, list: [], shown: 0 };
  const SIDE_PAGE = 120;
  function renderCountries(filter = $('#cq').value) { renderSide(filter); }
  function renderSide(filter = $('#cq').value) {
    const cq = $('#cq'), title = $('#sideTitle'), gb = $('#sideGlobe');
    if (side.mode === 'channels' && side.code && state.countries.get(side.code)) {
      gb.hidden = false;
      title.innerHTML = `${flagImg(side.code)} <span>${esc(countryLabel(side.code))}</span>`;
      cq.placeholder = t('chSearch'); cq.setAttribute('aria-label', t('chSearch'));
      renderSideChannels(filter);
    } else {
      side.mode = 'countries'; gb.hidden = true;
      title.textContent = t('countries');
      cq.placeholder = t('countrySearch'); cq.setAttribute('aria-label', t('countrySearch'));
      renderCountryList(filter);
    }
  }
  function showSideChannels(code) {
    if (!code || !state.countries.get(code)) return;
    if (side.mode === 'channels' && side.code === code) { markSideCurrent(); return; }
    side.mode = 'channels'; side.code = code; $('#cq').value = ''; renderSide(''); el.countries.scrollTop = 0; markSideCurrent();
  }
  function renderSideChannels(filter) {
    const f = filter.trim().toLocaleLowerCase(I.lang);
    const rank = c => (recentlyFailed(c.id) || isDead(c) ? 2 : 0) + (needsProxy(c) ? 1 : 0);
    side.list = state.channels.filter(c => c.country === side.code && (!f || c.key.includes(f)) && (!state.onlyWorking || working(c)))
      .map((c, i) => [rank(c), i, c]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map(x => x[2]);
    side.shown = 0;
    // Başka bir ülke adı yazılırsa o ülkeleri de göster (ör. Çin kanalı açıkken "Almanya")
    const cm = f ? [...state.countries.values()].filter(co => co.n && co.code !== side.code && countryMatches(co.code, f))
      .sort((x, y) => countryRank(x.code, f) - countryRank(y.code, f)).slice(0, 8) : [];
    el.countries.innerHTML = cm.map(co => `<button data-c="${esc(co.code)}"><span class="fl">${flagImg(co.code)}</span><span class="nm">${esc(countryLabel(co.code))}</span><span class="n">${state.onlyWorking ? (co.w ?? co.n) : co.n}</span></button>`).join('')
      + (side.list.length || !cm.length ? `<p class="side-count">${esc(t('nCh', { n: side.list.length }))}</p>` : '');
    appendSide();
  }
  function sideRow(c) {
    const fav = state.fav.has(c.id), ini = initials(c.name), q = qBadge(c.maxq);
    return `<div class="srow${state.current?.id === c.id ? ' on' : ''}${recentlyFailed(c.id) || needsProxy(c) ? ' dim' : ''}" data-id="${esc(c.id)}">
      <button class="sch" title="${esc(c.name)}"><span class="sl">${c.logo ? `<img loading="lazy" src="${esc(c.logo)}" alt="" referrerpolicy="no-referrer" data-ph="${ini}">` : ini}</span><span class="nm">${esc(c.name)}</span>${q ? `<i class="b q">${q}</i>` : ''}</button>
      <button class="sfav${fav ? ' on' : ''}" data-fav="${esc(c.id)}" aria-pressed="${fav}" aria-label="${esc(fav ? t('inFav') : t('addFav'))}" title="${esc(fav ? t('inFav') : t('addFav'))}">${fav ? '★' : '☆'}</button></div>`;
  }
  function appendSide() {
    const next = side.list.slice(side.shown, side.shown + SIDE_PAGE);
    el.countries.insertAdjacentHTML('beforeend', next.map(sideRow).join(''));
    side.shown += next.length;
  }
  // yalnızca kenar çubuğunun içini kaydır (sayfayı değil)
  function scrollSideTo(node, center) {
    if (!node) return;
    const box = el.countries, top = node.offsetTop, h = node.offsetHeight;
    if (center) box.scrollTop = top - box.clientHeight / 2 + h / 2;
    else if (top < box.scrollTop) box.scrollTop = top - 8;
    else if (top + h > box.scrollTop + box.clientHeight) box.scrollTop = top + h - box.clientHeight + 8;
  }
  function markSideCurrent() {
    if (side.mode !== 'channels') return;
    el.countries.querySelectorAll('.srow.on').forEach(r => r.classList.remove('on'));
    const id = state.current?.id; if (!id) return;
    let row = el.countries.querySelector(`.srow[data-id="${CSS.escape(id)}"]`);
    while (!row && side.shown < side.list.length && side.list.some(c => c.id === id)) { appendSide(); row = el.countries.querySelector(`.srow[data-id="${CSS.escape(id)}"]`); }
    if (row) { row.classList.add('on'); scrollSideTo(row); }
  }
  el.countries.addEventListener('scroll', () => { if (side.mode === 'channels' && el.countries.scrollTop + el.countries.clientHeight > el.countries.scrollHeight - 300 && side.shown < side.list.length) appendSide(); });
  el.countries.addEventListener('error', e => { const img = e.target; if (img.tagName === 'IMG') img.replaceWith(img.dataset.ph || 'TV'); }, true);
  $('#sideGlobe').onclick = () => {
    side.mode = 'countries'; $('#cq').value = ''; renderSide('');
    scrollSideTo(el.countries.querySelector('button.on'), true);
  };
  function countWorking() { for (const co of state.countries.values()) co.w = 0; for (const c of state.channels) if (working(c)) { const co = state.countries.get(c.country); if (co) co.w++; } }
  function renderCountryList(filter) {
    if (state.onlyWorking) countWorking();
    const f = filter.trim().toLocaleLowerCase(I.lang);
    const list = [...state.countries.values()].filter(c => c.n && (!state.onlyWorking || c.w) && (!f || countryMatches(c.code, f)))
      .sort((a, b) => (f ? countryRank(a.code, f) - countryRank(b.code, f) : 0) || countryLabel(a.code).localeCompare(countryLabel(b.code), I.lang));
    const all = `<button data-c="ALL" class="${state.country === 'ALL' ? 'on' : ''}"><span class="fl">🌍</span><span class="nm">${esc(t('world'))}</span><span class="n">${state.channels.length.toLocaleString(I.lang)}</span></button>`;
    el.countries.innerHTML = (f ? '' : all) + list.map(c =>
      `<button data-c="${esc(c.code)}" class="${state.country === c.code ? 'on' : ''}"><span class="fl">${flagImg(c.code)}</span><span class="nm">${esc(countryLabel(c.code))}</span><span class="n">${state.onlyWorking ? (c.w ?? c.n) : c.n}</span></button>`).join('');
  }
  const baseList = () => state.channels.filter(c => state.country === 'ALL' || c.country === state.country);
  function renderCats() {
    const base = baseList();
    const counts = {}; for (const c of base) for (const k of c.cats) counts[k] = (counts[k] || 0) + 1;
    const cats = state.cats.filter(c => counts[c.id]);
    if (state.cat !== 'all' && !counts[state.cat]) state.cat = 'all';
    el.cats.innerHTML = `<button data-k="all" class="${state.cat === 'all' ? 'on' : ''}">${esc(t('allCats'))}</button>` +
      cats.map(c => `<button data-k="${esc(c.id)}" class="${state.cat === c.id ? 'on' : ''}">${esc(catLabel(c.id))} · ${counts[c.id]}</button>`).join('');
    const lc = {}; for (const c of base) for (const l of c.langs) lc[l] = (lc[l] || 0) + 1;
    const langs = Object.entries(lc).sort((a, b) => b[1] - a[1]);
    if (state.lang !== 'all' && !lc[state.lang]) state.lang = 'all';
    el.langFilter.innerHTML = `<option value="all">${esc(t('allLangs'))}</option>` + langs.map(([l, n]) => `<option value="${esc(l)}"${l === state.lang ? ' selected' : ''}>${esc(langLabel(l))} · ${n}</option>`).join('');
    el.langFilter.hidden = langs.length < 2;
  }

  // ---------- Kanal ızgarası ----------
  function computeList() {
    let list;
    if (state.view === 'fav') list = state.channels.filter(c => state.fav.has(c.id));
    else if (state.view === 'recent') list = state.recent.map(id => state.byId.get(id)).filter(Boolean);
    else list = state.q.trim() ? state.channels : baseList(); // arama tüm dünyada yapılır
    if (state.cat !== 'all') list = list.filter(c => c.cats.includes(state.cat));
    if (state.lang !== 'all') list = list.filter(c => c.langs.includes(state.lang));
    const q = state.q.trim().toLocaleLowerCase(I.lang);
    if (q) list = list.filter(c => c.key.includes(q) || countryMatches(c.country, q) || c.cats.some(k => catLabel(k).toLocaleLowerCase(I.lang).includes(q)));
    state.hidden = 0;
    if (state.onlyWorking && state.view === 'all') { const n = list.length; list = list.filter(working); state.hidden = n - list.length; }
    if (state.view === 'all') { // çalışanlar önce
      const rank = c => (recentlyFailed(c.id) || isDead(c) ? 2 : 0) + (needsProxy(c) ? 1 : 0);
      list = list.map((c, i) => [rank(c), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
    }
    state.list = list;
  }
  function badges(c) {
    const b = [];
    const q = qBadge(c.maxq); if (q) b.push(`<i class="b q">${q}</i>`);
    if (isDead(c)) b.push(`<i class="b bad">${esc(t('offline'))}</i>`);
    else if (recentlyFailed(c.id)) b.push(`<i class="b bad">${esc(t('bad'))}</i>`);
    else if (needsProxy(c)) b.push(`<i class="b warn">${esc(t('http'))}</i>`);
    if (c.geo) b.push(`<i class="b">${esc(t('geo'))}</i>`);
    if (c.n247) b.push(`<i class="b">${esc(t('n247'))}</i>`);
    if (c.streams.some(s => isYT(s.url))) b.push('<i class="b yt">YouTube</i>');
    if (c.own) b.push(`<i class="b own">${esc(t('ownBadge'))}</i>`);
    return b.join('');
  }
  function card(c, num) {
    const ini = initials(c.name);
    const fav = state.fav.has(c.id);
    return `<div class="card${state.current?.id === c.id ? ' playing' : ''}${recentlyFailed(c.id) || needsProxy(c) ? ' dim' : ''}" data-id="${esc(c.id)}">
      <button class="card-main" aria-label="${esc(c.name)}">
      <div class="logo">${c.logo ? `<img loading="lazy" src="${esc(c.logo)}" alt="" referrerpolicy="no-referrer" data-ph="${ini}">` : `<span class="ph">${ini}</span>`}${num ? `<span class="num">${num}</span>` : ''}</div>
      <b>${esc(c.name)}</b>
      <small>${flagImg(c.country)} ${esc(countryLabel(c.country))}</small>
      <span class="badges">${badges(c)}</span></button>
      <div class="card-foot"><button class="favb${fav ? ' on' : ''}" data-fav="${esc(c.id)}" aria-pressed="${fav}">${esc(fav ? t('inFav') : t('addFav'))}</button></div>${c.own ? `<button class="delb" data-del="${esc(c.id)}" aria-label="${esc(t('remove'))}" title="${esc(t('remove'))}">×</button>` : ''}</div>`;
  }
  function renderGrid(reset = true) {
    if (reset) { computeList(); state.shown = 0; el.grid.innerHTML = ''; renderFeatured(); }
    const next = state.list.slice(state.shown, state.shown + PAGE);
    el.grid.insertAdjacentHTML('beforeend', next.map((c, i) => card(c, state.shown + i + 1)).join(''));
    state.shown += next.length;
    const w = state.view === 'fav' ? t('wFav') : state.view === 'recent' ? t('wRecent') : (state.country === 'ALL' || state.q.trim()) ? t('wWorld') : t('wIn', { c: countryLabel(state.country) });
    el.count.textContent = t('cnt', { n: state.list.length, w }) + (state.hidden ? ' · ' + t('hiddenN', { n: state.hidden }) : '');
    if (!state.list.length) el.grid.innerHTML = `<p class="empty">${esc(state.view === 'fav' ? t('emptyFav') : state.view === 'recent' ? t('emptyRecent') : t('emptySearch'))}</p>`;
  }
  function renderFavRow() {
    const show = state.view === 'all' && !state.q;
    el.favs.hidden = !show; if (!show) return;
    const list = [...state.fav].map(id => state.byId.get(id)).filter(Boolean);
    el.favrow.innerHTML = list.map(c => card(c)).join('') +
      `<button class="addown" id="addOwnBtn"><span>＋</span>${esc(t('addOwn'))}</button>`;
    $('#favHint').textContent = list.length ? t('nCh', { n: list.length }) : t('favHint');
  }
  function renderFeatured() {
    renderFavRow();
    const show = state.view === 'all' && !state.q && state.cat === 'all' && state.lang === 'all';
    el.featured.hidden = !show; if (!show) return;
    const list = featuredFor(state.country, 14).filter(working);
    el.featured.hidden = list.length < 3;
    el.frow.innerHTML = list.map(c => card(c)).join('');
  }
  for (const box of [el.grid, el.frow, el.favrow]) box.addEventListener('error', e => {
    const img = e.target; if (img.tagName !== 'IMG') return;
    img.outerHTML = `<span class="ph">${img.dataset.ph || 'TV'}</span>`;
  }, true);
  new IntersectionObserver(es => { if (es[0].isIntersecting && state.shown < state.list.length) renderGrid(false); }, { rootMargin: '600px' }).observe(el.more);

  // ---------- Oynatıcı ----------
  let hls = null, watchdog = 0;
  const useNative = () => /Apple/.test(navigator.vendor) && el.video.canPlayType('application/vnd.apple.mpegurl');
  function overlay(text, loading) {
    el.overlay.classList.remove('hide');
    el.overlay.classList.toggle('loading', !!loading);
    el.overlayText.textContent = text;
  }
  function buildAttempts(ch, only) {
    const out = [];
    const order = ch.streams.map((s, i) => [s, i]).sort((x, y) => ((x[0].lb & 4) - (y[0].lb & 4)) || ((x[0].lb & 8) - (y[0].lb & 8)));
    order.forEach(([s, i]) => {
      if (only != null && i !== only) return;
      if (isYT(s.url)) { out.push({ i, url: s.url, yt: true }); return; }
      const https = s.url.startsWith('https');
      if ((https && !(s.lb & 8)) || !SECURE) out.push({ i, url: s.url });
      else if (https && !C.proxy) out.push({ i, url: s.url });
      if (!https && SECURE) {
        if (C.proxy) out.push({ i, url: proxied(s) });
        else out.push({ i, url: s.url.replace(/^http:/, 'https:'), upgraded: true });
      }
      if (https && C.proxy) out.push({ i, url: proxied(s), viaProxy: true });
    });
    return out;
  }
  function play(c, only) {
    if (!c) return;
    if (rec) stopRec();
    state.current = c; state.attempts = buildAttempts(c, only); state.attempt = 0;
    document.querySelectorAll('.card.playing').forEach(x => x.classList.remove('playing'));
    document.querySelectorAll(`.card[data-id="${CSS.escape(c.id)}"]`).forEach(x => x.classList.add('playing'));
    el.nowName.textContent = c.name;
    el.nowName.removeAttribute('data-i18n'); el.nowSub.removeAttribute('data-i18n');
    renderNowSub();
    el.nowLogo.hidden = !c.logo; if (c.logo) el.nowLogo.src = c.logo;
    el.live.hidden = true; el.favBtn.hidden = false; updateFav();
    el.toolbar.hidden = false;
    el.sources.innerHTML = c.streams.map((s, i) => `<option value="${i}">${esc(srcLabel(s, i))}</option>`).join('');
    el.sources.hidden = c.streams.length < 2;
    el.sources.value = only ?? 0;
    for (const s of [el.quality, el.audioSel, el.subsSel]) s.hidden = true;
    updateReport(); if (!el.details.hidden) renderDetails();
    state.recent = [c.id, ...state.recent.filter(id => id !== c.id)].slice(0, 40); store.set('recent', state.recent);
    if (location.hash !== '#' + encodeURIComponent(c.id)) history.replaceState(null, '', '#' + encodeURIComponent(c.id));
    document.title = c.name + ' — LINEUP WORLD TV';
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({ title: c.name, artist: 'LINEUP WORLD TV · ' + countryLabel(c.country), artwork: c.logo ? [{ src: c.logo }] : [] });
        navigator.mediaSession.setActionHandler('nexttrack', () => step(1));
        navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
      } catch {}
    }
    showOSD(c); miniDismissed = false; note(''); renderEPG();
    if (c.country) showSideChannels(c.country);
    if (!state.attempts.length) return fail(t('insecure'));
    loadAttempt();
  }
  function renderNowSub() {
    const c = state.current; if (!c) return;
    el.nowSub.innerHTML = `${flagImg(c.country)} ${esc(countryLabel(c.country))} · ${esc(c.cats.map(catLabel).join(', '))}${c.langs.length ? ' · ' + esc(c.langs.slice(0, 3).map(langLabel).join(', ')) : ''}`;
  }
  function destroyHls() { if (hls) { hls.destroy(); hls = null; } }
  let ytFrame = null;
  function removeYT() { if (ytFrame) { ytFrame.remove(); ytFrame = null; } document.body.classList.remove('ytmode'); }
  function loadYT(a) {
    const v = el.video; v.pause(); v.removeAttribute('src'); v.load();
    document.body.classList.add('ytmode');
    ytFrame = document.createElement('iframe');
    ytFrame.className = 'yt';
    ytFrame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    ytFrame.allowFullscreen = true;
    ytFrame.referrerPolicy = 'strict-origin-when-cross-origin';
    ytFrame.title = state.current?.name || 'YouTube';
    ytFrame.addEventListener('load', () => { el.overlay.classList.add('hide'); el.live.hidden = false; });
    ytFrame.src = ytEmbed(a.url);
    el.screen.insertBefore(ytFrame, el.overlay);
    if (location.protocol === 'file:') note(t('ytFile'));
  }
  function loadAttempt() {
    const a = state.attempts[state.attempt], v = el.video;
    destroyHls(); removeYT(); clearTimeout(watchdog);
    overlay(t('connecting'), true);
    el.sources.value = a.i;
    if (a.yt) return loadYT(a);
    v.removeAttribute('src'); v.load();
    const isHls = !/\.(mp4|webm|mkv)(\?|$)/i.test(a.url);
    watchdog = setTimeout(() => fail(), 25000);
    if (isHls && !useNative() && window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true, manifestLoadingMaxRetry: 1, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 2 });
      hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) { if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !d.recovered) { d.recovered = true; hls.recoverMediaError(); } else fail(); } });
      hls.on(Hls.Events.MANIFEST_PARSED, () => { fillQuality(); start(); });
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, fillAudio);
      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, fillSubs);
      hls.loadSource(a.url); hls.attachMedia(v);
    } else { v.src = a.url; start(); }
  }
  function start() {
    const v = el.video;
    v.play().catch(err => {
      if (err && err.name === 'NotAllowedError') { clearTimeout(watchdog); overlay(t('tap')); el.overlay.onclick = () => { el.overlay.onclick = null; watchdog = setTimeout(() => fail(), 25000); v.play().catch(() => {}); }; }
    });
  }
  function fail(msg) {
    const c = state.current; if (!c) return;
    clearTimeout(watchdog);
    if (state.attempt + 1 < state.attempts.length) {
      state.attempt++;
      overlay((msg || t('failed')) + ' ' + t('next'), true);
      setTimeout(loadAttempt, 600);
    } else {
      destroyHls();
      overlay(needsProxy(c) ? t('insecure') + ' ' + t('unavailable') : t('unavailable'));
      el.live.hidden = true;
      state.failed[c.id] = Date.now(); store.set('failed', state.failed);
    }
  }
  el.video.addEventListener('playing', () => {
    clearTimeout(watchdog);
    el.overlay.classList.add('hide'); el.live.hidden = false;
    const c = state.current;
    if (c && state.failed[c.id]) { delete state.failed[c.id]; store.set('failed', state.failed); }
  });
  el.video.addEventListener('error', () => { if (!hls && state.current && el.video.getAttribute('src')) fail(); });
  el.sources.addEventListener('change', () => play(state.current, +el.sources.value));
  el.nowLogo.addEventListener('error', () => { el.nowLogo.hidden = true; });

  // kalite, ses, altyazı
  function fillQuality() {
    if (!hls || hls.levels.length < 2) { el.quality.hidden = true; return; }
    const lv = hls.levels.map((l, i) => [i, l.height || Math.round(l.bitrate / 1000)]).sort((a, b) => b[1] - a[1]);
    el.quality.innerHTML = `<option value="-1">${esc(t('quality'))}: ${esc(t('auto'))}</option>` + lv.map(([i, h]) => `<option value="${i}">${h}${hls.levels[i].height ? 'p' : ' kbps'}</option>`).join('');
    el.quality.value = '-1'; el.quality.hidden = false;
  }
  el.quality.onchange = () => { if (hls) hls.currentLevel = +el.quality.value; };
  function fillAudio() {
    if (!hls || hls.audioTracks.length < 2) { el.audioSel.hidden = true; return; }
    el.audioSel.innerHTML = hls.audioTracks.map((a, i) => `<option value="${i}">${esc(t('audio'))}: ${esc(a.name || (a.lang ? langLabel(a.lang) : '#' + (i + 1)))}</option>`).join('');
    el.audioSel.value = hls.audioTrack; el.audioSel.hidden = false;
  }
  el.audioSel.onchange = () => { if (hls) hls.audioTrack = +el.audioSel.value; };
  function fillSubs() {
    if (!hls || !hls.subtitleTracks.length) { el.subsSel.hidden = true; return; }
    el.subsSel.innerHTML = `<option value="-1">${esc(t('subs'))}: ${esc(t('off'))}</option>` + hls.subtitleTracks.map((s, i) => `<option value="${i}">${esc(s.name || (s.lang ? langLabel(s.lang) : '#' + (i + 1)))}</option>`).join('');
    el.subsSel.value = hls.subtitleTrack; el.subsSel.hidden = false;
  }
  el.subsSel.onchange = () => { if (hls) { hls.subtitleTrack = +el.subsSel.value; hls.subtitleDisplay = +el.subsSel.value >= 0; } };

  // kanal değiştirme ve ekran bilgisi (OSD)
  function step(d) {
    const list = state.list.length ? state.list : state.channels;
    const i = state.current ? list.findIndex(c => c.id === state.current.id) : -1;
    const n = list[(i + d + list.length) % list.length];
    if (n) play(n);
  }
  $('#prevBtn').onclick = () => step(-1);
  $('#nextBtn').onclick = () => step(1);
  let osdTimer = 0;
  function showOSD(c, num) {
    const list = state.list.length ? state.list : state.channels;
    const n = num ?? (list.findIndex(x => x.id === c?.id) + 1);
    el.osd.innerHTML = `<b>${n > 0 ? n : ''}</b>${c ? `${c.logo ? `<img src="${esc(c.logo)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span>${esc(c.name)}<small>${flagImg(c.country)} ${esc(countryLabel(c.country))}</small></span>` : ''}`;
    el.osd.hidden = false; clearTimeout(osdTimer); osdTimer = setTimeout(() => { el.osd.hidden = true; }, 2600);
  }
  let numBuf = '', numTimer = 0;
  function typeNumber(d) {
    numBuf = (numBuf + d).slice(-4);
    const list = state.list.length ? state.list : state.channels;
    showOSD(list[+numBuf - 1], +numBuf);
    clearTimeout(numTimer);
    numTimer = setTimeout(() => { const c = list[+numBuf - 1]; numBuf = ''; if (c) play(c); }, 1300);
  }

  // favori
  function updateFav() { if (!state.current) return; const on = state.fav.has(state.current.id); el.favBtn.textContent = on ? t('faved') : t('fav'); el.favBtn.classList.toggle('on', on); }
  const favListeners = [];
  function toggleFav(id, force) {
    const on = force ?? !state.fav.has(id);
    if (on) state.fav = new Set([id, ...state.fav]); else state.fav.delete(id);
    store.set('fav', [...state.fav]);
    document.querySelectorAll(`.favb[data-fav="${CSS.escape(id)}"]`).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = on ? t('inFav') : t('addFav'); });
    document.querySelectorAll(`.sfav[data-fav="${CSS.escape(id)}"]`).forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.textContent = on ? '★' : '☆'; b.title = on ? t('inFav') : t('addFav'); });
    updateFav(); renderFavRow();
    if (state.view === 'fav') renderGrid();
    favListeners.forEach(f => f(id, on));
    return on;
  }
  el.favBtn.onclick = () => state.current && toggleFav(state.current.id);

  // sinema modu, resim içinde resim, tam ekran, mini oynatıcı
  const toggleCinema = on => {
    const v = document.body.classList.toggle('cinema', on);
    $('#cinemaBtn').classList.toggle('on', v);
    if (v) $('#stage').scrollIntoView({ block: 'start' });
  };
  $('#cinemaBtn').onclick = () => toggleCinema();
  if (document.pictureInPictureEnabled) {
    $('#pipBtn').hidden = false;
    $('#pipBtn').onclick = async () => {
      try { if (document.pictureInPictureElement) await document.exitPictureInPicture(); else await el.video.requestPictureInPicture(); } catch {}
    };
  }
  const fullscreen = () => {
    if (document.fullscreenElement) return document.exitFullscreen();
    if (el.screen.requestFullscreen) el.screen.requestFullscreen().catch(() => {});
    else if (el.video.webkitEnterFullscreen) el.video.webkitEnterFullscreen();
  };
  let miniDismissed = false;
  new IntersectionObserver(([e]) => {
    const want = !e.isIntersecting && (!el.video.paused || !!ytFrame) && !miniDismissed && !document.pictureInPictureElement && !document.body.classList.contains('cinema') && document.body.classList.contains('intro-open') === false;
    el.screen.classList.toggle('mini', want);
  }, { threshold: 0.15 }).observe($('.screen-holder'));
  $('#miniClose').onclick = e => { e.stopPropagation(); miniDismissed = true; el.screen.classList.remove('mini'); el.video.pause(); if (ytFrame) { removeYT(); overlay(t('pick')); el.live.hidden = true; } };
  el.screen.addEventListener('click', e => { if (el.screen.classList.contains('mini') && e.target !== $('#miniClose')) { el.screen.classList.remove('mini'); $('#stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });

  // televizyona yansıtma: AirPlay (Safari) ve Chromecast (Chrome)
  const castBtn = $('#castBtn');
  if (window.WebKitPlaybackTargetAvailabilityEvent) {
    el.video.addEventListener('webkitplaybacktargetavailabilitychanged', e => { castBtn.hidden = e.availability !== 'available'; });
    castBtn.onclick = () => el.video.webkitShowPlaybackTargetPicker();
  } else if (window.chrome && !/Android.*wv/.test(navigator.userAgent)) {
    window.__onGCastApiAvailable = ok => {
      if (!ok) return;
      try {
        const ctx = cast.framework.CastContext.getInstance();
        ctx.setOptions({ receiverApplicationId: chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID, autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
        castBtn.hidden = false;
        castBtn.onclick = async () => {
          const c = state.current, a = state.attempts[state.attempt]; if (!c || !a || a.yt) return;
          try {
            await ctx.requestSession();
            const mi = new chrome.cast.media.MediaInfo(a.url, 'application/x-mpegURL');
            mi.streamType = chrome.cast.media.StreamType.LIVE;
            mi.metadata = new chrome.cast.media.GenericMediaMetadata(); mi.metadata.title = c.name;
            if (c.logo) mi.metadata.images = [new chrome.cast.Image(c.logo)];
            await ctx.getCurrentSession().loadMedia(new chrome.cast.media.LoadRequest(mi));
            el.video.pause();
          } catch {}
        };
      } catch {}
    };
    const s = document.createElement('script'); s.async = true;
    s.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
    document.head.appendChild(s);
  }

  // kayıt
  let rec = null, recChunks = [], recStart = 0, recTimer = 0;
  function note(text) { el.note.textContent = text; el.note.hidden = !text; }
  function startRec() {
    const v = el.video;
    const cap = v.captureStream ? v.captureStream.bind(v) : v.mozCaptureStream ? v.mozCaptureStream.bind(v) : null;
    if (!cap || !window.MediaRecorder || v.paused) { note(t('recNo')); return; }
    const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    const mime = types.find(m => MediaRecorder.isTypeSupported(m)) || '';
    try { rec = new MediaRecorder(cap(), mime ? { mimeType: mime } : {}); rec.start(1000); } catch { rec = null; note(t('recNo')); return; }
    recChunks = []; rec.ondataavailable = e => { if (e.data.size) recChunks.push(e.data); };
    rec.onerror = () => { stopRec(); note(t('recNo')); };
    rec.onstop = saveRec; recStart = Date.now();
    rec.chName = state.current?.name || 'LineupWorldTV';
    $('#recDot').hidden = false; $('#recBtn').classList.add('on'); $('#recLbl').textContent = t('stopRec');
    recTimer = setInterval(() => { const s = Math.floor((Date.now() - recStart) / 1000); $('#recTime').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 500);
    note(t('recNote'));
  }
  function stopRec() { if (rec && rec.state !== 'inactive') rec.stop(); clearInterval(recTimer); $('#recDot').hidden = true; $('#recBtn').classList.remove('on'); $('#recLbl').textContent = t('record'); }
  function saveRec() {
    const r = rec; rec = null; if (!recChunks.length) return;
    const type = r.mimeType || 'video/webm', ext = type.includes('mp4') ? 'mp4' : 'webm';
    const d = new Date(), stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
    const name = `LineupWorldTV_${r.chName.replace(/[^\p{L}\p{N}]+/gu, '_')}_${stamp}.${ext}`;
    const url = URL.createObjectURL(new Blob(recChunks, { type }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    note(t('recSaved', { f: name }));
  }
  $('#recBtn').onclick = () => rec ? stopRec() : startRec();

  // kanal bilgisi
  function renderDetails() {
    const c = state.current; if (!c) return;
    const row = (k, v) => v ? `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>` : '';
    el.details.innerHTML = `<dl>
      ${row(t('country'), `${flagImg(c.country)} ${esc(countryLabel(c.country))}`)}
      ${row(t('lang'), esc(c.langs.map(langLabel).join(', ')))}
      ${row(t('cats'), esc(c.cats.map(catLabel).join(', ')))}
      ${row(t('website'), c.website && /^https?:\/\//.test(c.website) ? `<a href="${esc(c.website)}" target="_blank" rel="noopener">${esc(c.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : '')}
      ${row(t('sources'), c.streams.map((s, i) => `<button class="srcb${state.attempts[state.attempt]?.i === i ? ' on' : ''}" data-i="${i}">${esc(srcLabel(s, i))}${s.lb & 1 ? ' · ' + esc(t('geo')) : ''}${s.lb & 2 ? ' · ' + esc(t('n247')) : ''}</button>`).join(''))}
    </dl><p class="cid">ID: ${esc(c.id)}</p>`;
  }
  $('#infoBtn').onclick = () => {
    const open = el.details.hidden; el.details.hidden = !open; $('#infoBtn').setAttribute('aria-expanded', open); $('#infoBtn').classList.toggle('on', open);
    if (open) renderDetails();
  };
  el.details.addEventListener('click', e => { const b = e.target.closest('.srcb'); if (b) play(state.current, +b.dataset.i); });

  // çalışmıyor bildirimi
  function updateReport() { const on = state.current && state.reported.has(state.current.id); $('#reportLbl').textContent = on ? t('reported') : t('report'); $('#reportBtn').classList.toggle('on', !!on); }
  $('#reportBtn').onclick = () => {
    const c = state.current; if (!c || state.reported.has(c.id)) return;
    state.reported.add(c.id); store.set('reported', [...state.reported]);
    state.failed[c.id] = Date.now(); store.set('failed', state.failed);
    if (C.reportUrl) {
      try { fetch(C.reportUrl, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: c.id, name: c.name, country: c.country, url: state.attempts[state.attempt]?.url || '', lang: I.lang, ua: navigator.userAgent, time: new Date().toISOString() }) }); } catch {}
    } else if (C.reportEmail) {
      const subj = `${t('reportMail')}: ${c.name} (${c.id})`;
      const body = `${t('reportMail')}\n\nChannel: ${c.name}\nID: ${c.id}\nCountry: ${c.country || '-'}\nStream: ${state.attempts[state.attempt]?.url || '-'}\nPage: ${location.href}\nBrowser: ${navigator.userAgent}\nTime: ${new Date().toISOString()}\n`;
      try { location.href = `mailto:${C.reportEmail}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`; } catch {}
    }
    updateReport();
  };

  // yayın akışı (XMLTV, config.epg)
  let epg = null, epgLoading = null;
  const xmltvTime = s => { const m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?\s*([+-]\d{4})?/.exec(s); if (!m) return 0; const tz = m[7] ? (m[7][0] === '-' ? -1 : 1) * (+m[7].slice(1, 3) * 60 + +m[7].slice(3)) : 0; return Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) - tz * 60000; };
  const decodeXml = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
  async function loadEPG() {
    if (!C.epg) return null;
    const get = async u => { const r = await fetch(u); if (!r.ok) throw 0; if (/\.gz(\?|$)/.test(C.epg) && 'DecompressionStream' in window) return await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text(); return await r.text(); };
    let xml; try { xml = await get(C.epg); } catch { if (C.proxy) try { xml = await get(proxied({ url: C.epg })); } catch {} }
    if (!xml) return null;
    const now = Date.now(), map = new Map();
    const re = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/g; let m;
    while ((m = re.exec(xml))) {
      const at = m[1], start = xmltvTime(/start="([^"]+)"/.exec(at)?.[1] || ''), stop = xmltvTime(/stop="([^"]+)"/.exec(at)?.[1] || '');
      if (stop < now || start > now + 12 * 36e5) continue;
      const ch = (/channel="([^"]+)"/.exec(at)?.[1] || '').split('@')[0];
      const title = decodeXml(/<title[^>]*>([\s\S]*?)<\/title>/.exec(m[2])?.[1] || '').trim();
      if (!ch || !title) continue;
      (map.get(ch) || map.set(ch, []).get(ch)).push({ start, stop, title });
    }
    for (const l of map.values()) l.sort((a, b) => a.start - b.start);
    return map;
  }
  async function renderEPG() {
    el.epg.hidden = true;
    if (!C.epg || !state.current) return;
    epgLoading = epgLoading || loadEPG().then(m => (epg = m));
    await epgLoading;
    const c = state.current; if (!epg || !c) return;
    const list = epg.get(c.id) || [], now = Date.now();
    const cur = list.find(p => p.start <= now && p.stop > now), nxt = list.find(p => p.start > now);
    if (!cur && !nxt) return;
    const hm = ms => new Date(ms).toLocaleTimeString(I.lang, { hour: '2-digit', minute: '2-digit' });
    el.epg.innerHTML = (cur ? `<b>${esc(t('epgNow'))}:</b> ${esc(cur.title)} <span>${hm(cur.start)}–${hm(cur.stop)}</span>` : '') + (nxt ? ` · <b>${esc(t('epgNext'))}:</b> ${esc(nxt.title)} <span>${hm(nxt.start)}</span>` : '');
    el.epg.hidden = false;
  }

  // önizleme (fare kartın üzerinde beklerken)
  let pv = null, pvTimer = 0;
  function stopPreview() { clearTimeout(pvTimer); if (pv) { pv.h?.destroy(); pv.v.remove(); pv = null; } }
  function startPreview(cardEl) {
    const c = state.byId.get(cardEl.dataset.id); if (!c || !playable(c) || !window.Hls || !Hls.isSupported() || c.id === state.current?.id) return;
    const a = buildAttempts(c).find(x => !x.yt); if (!a) return;
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.className = 'pv';
    cardEl.querySelector('.logo').appendChild(v);
    const h = new Hls({ startLevel: 0, capLevelToPlayerSize: true, maxBufferLength: 6, manifestLoadingMaxRetry: 0 });
    h.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) stopPreview(); });
    h.on(Hls.Events.MANIFEST_PARSED, () => v.play().catch(() => {}));
    v.addEventListener('playing', () => v.classList.add('on'));
    h.loadSource(a.url); h.attachMedia(v);
    pv = { v, h, card: cardEl };
  }
  document.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse') return;
    const cardEl = e.target.closest('.card'); if (!cardEl || pv?.card === cardEl) return;
    stopPreview(); pvTimer = setTimeout(() => startPreview(cardEl), 800);
  });
  document.addEventListener('pointerout', e => { const cardEl = e.target.closest('.card'); if (cardEl && !cardEl.contains(e.relatedTarget)) stopPreview(); });

  // ---------- Olaylar ----------
  const onCard = e => {
    const fb = e.target.closest('.favb'); if (fb) { toggleFav(fb.dataset.fav); return; }
    const db = e.target.closest('.delb'); if (db) { deleteOwn(db.dataset.del); return; }
    if (e.target.closest('#addOwnBtn')) { openOwn(); return; }
    const m = e.target.closest('.card-main'); if (!m) return;
    stopPreview(); play(state.byId.get(m.closest('.card').dataset.id)); $('#stage').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  for (const box of [el.grid, el.frow, el.favrow]) box.addEventListener('click', onCard);

  new MutationObserver(() => document.body.classList.toggle('drawer', el.side.classList.contains('open'))).observe(el.side, { attributes: true, attributeFilter: ['class'] });

  // ---------- Kendi kanalını ekle ----------
  const ownDlg = $('#ownDlg');
  function addOwnChannel(o) {
    const code = o.country && state.countries.has(o.country) ? o.country : '';
    const ch = { id: o.id, name: o.name, country: code, cats: ['general'], logo: '', langs: [], website: '', streams: [{ url: o.url, q: 0, lb: 0, ref: '', ua: '' }], geo: false, n247: false, maxq: 0, key: o.name.toLowerCase(), custom: true, own: true };
    state.channels.unshift(ch); state.byId.set(ch.id, ch);
    if (code) state.countries.get(code).n++;
    return ch;
  }
  function openOwn() {
    $('#ownName').value = ''; $('#ownUrl').value = ''; $('#ownErr').hidden = true;
    const opts = [...state.countries.values()].filter(c => c.n).sort((a, b) => countryLabel(a.code).localeCompare(countryLabel(b.code), I.lang));
    $('#ownCountry').innerHTML = `<option value="">${esc(t('ownNone'))}</option>` + opts.map(c => `<option value="${esc(c.code)}"${c.code === state.country ? ' selected' : ''}>${esc(countryLabel(c.code))}</option>`).join('');
    ownDlg.hidden = false; $('#ownName').focus();
  }
  const closeOwn = () => { ownDlg.hidden = true; };
  $('#ownCancel').onclick = closeOwn;
  ownDlg.addEventListener('click', e => { if (e.target === ownDlg) closeOwn(); });
  $('#ownForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#ownName').value.trim(), url = $('#ownUrl').value.trim();
    if (!name || !/^https?:\/\/\S+$/i.test(url)) { $('#ownErr').hidden = false; return; }
    const o = { id: 'my:' + Date.now().toString(36), name: name.slice(0, 80), url, country: $('#ownCountry').value };
    const mine = store.get('mych', []); mine.unshift(o); store.set('mych', mine);
    const ch = addOwnChannel(o);
    toggleFav(ch.id, true); closeOwn();
    renderCountries(); renderGrid();
    play(ch); $('#stage').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  function deleteOwn(id) {
    const ch = state.byId.get(id); if (!ch?.own) return;
    store.set('mych', store.get('mych', []).filter(o => o.id !== id));
    state.channels = state.channels.filter(c => c.id !== id); state.byId.delete(id);
    if (ch.country && state.countries.get(ch.country)) state.countries.get(ch.country).n--;
    toggleFav(id, false); renderCountries(); renderGrid();
  }
  function selectCountry(code, fromMap, fromSide) {
    state.country = code; state.view = 'all'; store.set('country', code);
    if (code === 'ALL') side.mode = 'countries';
    else if (fromSide || fromMap || side.mode === 'channels') { side.mode = 'channels'; side.code = code; $('#cq').value = ''; }
    setTab('all'); renderSide(); renderCats(); renderGrid(); mapHighlight();
    if (side.mode === 'channels') { el.countries.scrollTop = 0; markSideCurrent(); }
    if (!fromMap && world && code !== 'ALL') spinTo(code);
    if (!fromSide) el.side.classList.remove('open');
    if (fromMap) $('#tabs').scrollIntoView({ behavior: 'smooth', block: 'start' });
    else scrollSideTo(el.countries.querySelector(':scope > button.on'));
  }
  el.countries.addEventListener('click', e => {
    const fb = e.target.closest('.sfav'); if (fb) { toggleFav(fb.dataset.fav); return; }
    const ch = e.target.closest('.sch'); if (ch) { play(state.byId.get(ch.closest('.srow').dataset.id)); el.side.classList.remove('open'); return; }
    const b = e.target.closest('button[data-c]'); if (b) selectCountry(b.dataset.c, false, true);
  });
  el.cats.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; state.cat = b.dataset.k; renderCats(); renderGrid(); });
  el.langFilter.onchange = () => { state.lang = el.langFilter.value; renderGrid(); };
  function setTab(v) { document.querySelectorAll('#tabs [data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === v)); }
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'countryToggle') { el.side.classList.toggle('open'); return; }
    if (!b.dataset.view) return;
    state.view = b.dataset.view; setTab(state.view); renderGrid();
  });
  const owEl = $('#onlyWorking');
  owEl.checked = state.onlyWorking;
  owEl.onchange = () => { state.onlyWorking = owEl.checked; store.set('onlyWorking', state.onlyWorking); renderSide(); renderGrid(); };
  $('#randomBtn').onclick = () => {
    const pool = (state.list.length ? state.list : state.channels).filter(playable);
    const c = pool[(Math.random() * pool.length) | 0]; if (c) { play(c); $('#stage').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  };
  // Üst arama: tüm dünyada arar, filtreleri sıfırlar ve sonuçları ekrana getirir
  function showResults() {
    const top = el.count.getBoundingClientRect().top, hh = ($('.top')?.offsetHeight || 70) + 8;
    if (top < hh || top > innerHeight * 0.6) scrollTo({ top: scrollY + top - hh - 8, behavior: 'smooth' });
  }
  let qt; $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => {
    const v = e.target.value, was = state.q.trim();
    state.q = v;
    if (v.trim() && !was) { if (state.view !== 'all') { state.view = 'all'; setTab('all'); } state.cat = 'all'; state.lang = 'all'; renderCats(); }
    renderGrid(); if (v.trim()) showResults();
  }, 220); });
  $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(qt); state.q = e.target.value; renderGrid(); if (state.q.trim()) showResults(); } });
  $('#cq').addEventListener('input', e => renderCountries(e.target.value));
  document.addEventListener('keydown', e => {
    if (e.target.matches('input,select,textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.body.classList.contains('intro-open')) return;
    const k = e.key;
    if (k === 'Escape' && document.body.classList.contains('cinema')) return toggleCinema(false);
    if (k === '/') { e.preventDefault(); $('#q').focus(); return; }
    if (/^[0-9]$/.test(k)) { typeNumber(k); return; }
    if (!state.current) return;
    if (k === 'ArrowUp' || k === 'PageUp' || k === 'ArrowRight') { e.preventDefault(); step(k === 'ArrowUp' || k === 'PageUp' ? -1 : 1); }
    else if (k === 'ArrowDown' || k === 'PageDown' || k === 'ArrowLeft') { e.preventDefault(); step(k === 'ArrowLeft' ? -1 : 1); }
    else if (k === 'f' || k === 'F') fullscreen();
    else if (k === 't' || k === 'T') toggleCinema();
    else if (k === 'm' || k === 'M') el.video.muted = !el.video.muted;
    else if (k === 'k' || k === 'K') el.video.paused ? el.video.play() : el.video.pause();
  });

  // ---------- Düz dünya haritası (sürükleyerek döner) ----------
  const svg = $('#map'), tip = $('#tip'), wrap = $('#mapWrap');
  const RAMP = ['#1d4e89', '#2a6fd6', '#3da5ff', '#6fd3ff', '#b8f0ff'];
  const STEPS = [1, 10, 40, 100, 250];
  const shade = n => { let i = 0; while (i < STEPS.length - 1 && n >= STEPS[i + 1]) i++; return RAMP[i]; };
  let world = null, vb = null, full = null, lam = -10, mproj = null, mpath = null, mfeats = [], mdots = [], mdotsEls = [], mfeatEls = [];
  const count = c => state.countries.get(c)?.n || 0;

  async function initMap() {
    if (!window.d3 || !window.topojson) { $('#mapcard').hidden = true; return; }
    world = window.WC_GLOBE; if (!world) { $('#mapcard').hidden = true; return; }
    full = { x: 0, y: 0, w: 1000, h: 487 }; vb = { ...full };
    mproj = d3.geoEqualEarth().fitExtent([[4, 4], [996, 483]], { type: 'Sphere' });
    mpath = d3.geoPath(mproj).digits(1);
    mfeats = topojson.feature(world.topo, world.topo.objects.countries).features.filter(f => f.id && f.id !== 'AQ');
    mdots = world.dots.filter(d => count(d.c));
    let html = `<path class="sea"/><path class="grat"/>`;
    html += mfeats.map(f => { const n = count(f.id); return `<path class="c${n ? '' : ' none'}" data-c="${esc(f.id)}"${n ? ` fill="${shade(n)}" tabindex="0" role="button"` : ''}/>`; }).join('');
    html += mdots.map(d => `<circle class="dot" data-c="${esc(d.c)}" r="2.6" fill="${shade(count(d.c))}" tabindex="0" role="button"/>`).join('');
    svg.innerHTML = html;
    mfeatEls = [...svg.querySelectorAll('path.c')]; mdotsEls = [...svg.querySelectorAll('circle.dot')];
    labelMap(); renderMap(); setVB(); mapHighlight();
    if (store.get('mapClosed', false)) toggleMap();
  }
  function labelMap() {
    svg.setAttribute('aria-label', t('mapTitle'));
    svg.querySelectorAll('[role=button]').forEach(x => x.setAttribute('aria-label', `${countryLabel(x.dataset.c)}, ${t('nCh', { n: count(x.dataset.c) })}`));
    $('#legend').innerHTML = esc(t('legend')) + ' ' + RAMP.map((c, i) => `<i style="background:${c}"></i>${STEPS[i]}${i === RAMP.length - 1 ? '+' : ''}`).join(' ');
  }
  function renderMap() {
    mproj.rotate([lam, 0]);
    svg.querySelector('.sea').setAttribute('d', mpath({ type: 'Sphere' }));
    svg.querySelector('.grat').setAttribute('d', mpath(d3.geoGraticule10()));
    mfeats.forEach((f, i) => mfeatEls[i].setAttribute('d', mpath(f) || ''));
    mdots.forEach((d, i) => { const p = mproj([d.lon, d.lat]); mdotsEls[i].setAttribute('cx', p[0].toFixed(1)); mdotsEls[i].setAttribute('cy', p[1].toFixed(1)); });
  }
  let mapRaf = 0;
  const queueRender = () => { if (!mapRaf) mapRaf = requestAnimationFrame(() => { mapRaf = 0; renderMap(); }); };
  function spinTo(code) {
    const f = mfeats.find(x => x.id === code), d = mdots.find(x => x.c === code);
    const lon = f ? d3.geoCentroid(f)[0] : d ? d.lon : null; if (lon == null) return;
    const from = lam, to = from + ((((-lon) - from) % 360 + 540) % 360 - 180), t0 = performance.now();
    const stp = tm => { const k = Math.min(1, (tm - t0) / 700), e = 1 - (1 - k) ** 3; lam = from + (to - from) * e; renderMap(); if (k < 1) requestAnimationFrame(stp); };
    requestAnimationFrame(stp);
  }
  function setVB() {
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    const k = full.w / vb.w;
    svg.style.touchAction = k > 1.01 ? 'none' : 'pan-y';
    svg.querySelector('.grat')?.style.setProperty('stroke-width', (0.5 / k) + 'px');
    mdotsEls.forEach(d => d.setAttribute('r', Math.max(2.6 / Math.sqrt(k), 0.9)));
    mfeatEls.forEach(p => p.style.strokeWidth = (0.4 / k) + 'px');
  }
  function clampVB() {
    vb.w = Math.min(full.w, Math.max(full.w / 12, vb.w)); vb.h = vb.w * full.h / full.w;
    vb.x = Math.min(full.w - vb.w, Math.max(0, vb.x)); vb.y = Math.min(full.h - vb.h, Math.max(0, vb.y));
  }
  function zoom(f, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) {
    const nw = vb.w / f; vb.x = cx - (cx - vb.x) * nw / vb.w; vb.y = cy - (cy - vb.y) * nw / vb.w; vb.w = nw; clampVB(); setVB();
  }
  function toSvg(e) { const r = svg.getBoundingClientRect(); return [vb.x + (e.clientX - r.left) / r.width * vb.w, vb.y + (e.clientY - r.top) / r.height * vb.h]; }
  function mapHighlight() {
    if (!world) return;
    svg.querySelectorAll('.on').forEach(x => x.classList.remove('on'));
    if (state.country === 'ALL') { $('#mapHint').textContent = t('mapHint'); return; }
    svg.querySelectorAll(`[data-c="${CSS.escape(state.country)}"]`).forEach(x => { x.classList.add('on'); x.parentNode.appendChild(x); });
    $('#mapHint').innerHTML = esc(t('mapSel', { f: '\u0001', c: countryLabel(state.country), n: count(state.country) })).replace('\u0001', flagImg(state.country));
  }
  function showTip(tg, e) {
    const c = tg.dataset.c, n = count(c), r = wrap.getBoundingClientRect();
    tip.innerHTML = `${flagImg(c)} ${esc(countryLabel(c))}<small>${esc(n ? t('nCh', { n }) : t('noCh'))}</small>`;
    tip.style.left = Math.min(Math.max(e.clientX - r.left, 70), r.width - 70) + 'px';
    tip.style.top = (e.clientY - r.top) + 'px'; tip.hidden = false;
  }
  let drag = null;
  svg.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, lx: e.clientX, vy: vb.y, moved: false }; });
  svg.addEventListener('pointermove', e => {
    const tg = e.target.closest('[data-c]');
    if (tg && e.pointerType === 'mouse' && !drag?.moved) showTip(tg, e); else if (!drag?.moved) tip.hidden = true;
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    const zoomed = full.w / vb.w > 1.01;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 6) return;
      if (!zoomed && e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
    }
    drag.moved = true; svg.classList.add('drag'); tip.hidden = true;
    if (!svg.hasPointerCapture(e.pointerId)) svg.setPointerCapture(e.pointerId);
    const r = svg.getBoundingClientRect();
    lam += (e.clientX - drag.lx) / r.width * vb.w * 0.37; drag.lx = e.clientX; queueRender();
    if (zoomed) { vb.y = drag.vy - dy / r.height * vb.h; clampVB(); setVB(); }
  });
  svg.addEventListener('pointerup', e => {
    if (drag && !drag.moved) { const tg = e.target.closest('[data-c]'); if (tg && !tg.classList.contains('none')) selectCountry(tg.dataset.c, true); }
    drag = null; svg.classList.remove('drag');
  });
  svg.addEventListener('pointercancel', () => { drag = null; svg.classList.remove('drag'); });
  svg.addEventListener('pointerleave', () => { tip.hidden = true; });
  // Harita fare tekerleği / çift tıklama ile büyümez; yalnızca + ve − düğmeleri büyütür.
  svg.addEventListener('keydown', e => { const tg = e.target.closest('[data-c]'); if (tg && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); selectCountry(tg.dataset.c, true); } });
  svg.addEventListener('focusin', e => { const tg = e.target.closest('[data-c]'); if (tg) { const b = tg.getBoundingClientRect(); showTip(tg, { clientX: b.left + b.width / 2, clientY: b.top }); } });
  svg.addEventListener('focusout', () => { tip.hidden = true; });
  $('#zoomIn').onclick = () => zoom(1.6);
  $('#zoomOut').onclick = () => zoom(1 / 1.6);
  $('#zoomReset').onclick = () => { vb = { ...full }; lam = -10; renderMap(); setVB(); selectCountry('ALL'); };
  function toggleMap() {
    const closed = wrap.classList.toggle('closed');
    $('#mapToggle').textContent = closed ? t('show') : t('hide');
    $('#mapToggle').dataset.i18n = closed ? 'show' : 'hide';
    $('#mapToggle').setAttribute('aria-expanded', !closed);
    ['zoomIn', 'zoomOut'].forEach(id => $('#' + id).hidden = closed);
    store.set('mapClosed', closed);
  }
  $('#mapToggle').onclick = toggleMap;

  // ---------- Uygulama kurulumu (PWA) ----------
  let deferred;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; });
  $('#installBtn').onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $('#installBtn').hidden = true; };
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // eski bir sürüm önbellekten açıldıysa, yeni sürüm devreye girince sayfayı bir kez yenile
    const hadController = !!navigator.serviceWorker.controller; let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
  }

  // ---------- Dil değişince her şeyi yeniden yaz ----------
  function stats() { return t('stats', { n: state.channels.length, c: [...state.countries.values()].filter(c => c.n).length }); }
  I.onChange(() => {
    fillLangSelects();
    if (!state.channels.length) return;
    renderCountries(); renderCats(); renderGrid();
    if (state.current) { renderNowSub(); updateFav(); updateReport(); if (!el.details.hidden) renderDetails(); el.sources.innerHTML = state.current.streams.map((s, i) => `<option value="${i}">${esc(srcLabel(s, i))}</option>`).join(''); el.sources.value = state.attempts[state.attempt]?.i ?? 0; fillQuality(); fillAudio(); fillSubs(); renderEPG(); }
    else el.nowSub.textContent = stats();
    if (rec) $('#recLbl').textContent = t('stopRec');
    if (world) { labelMap(); mapHighlight(); }
    $('#mapToggle').textContent = wrap.classList.contains('closed') ? t('show') : t('hide');
  });

  // ---------- Başlat ----------
  I.apply(); fillLangSelects(); $('#cq').placeholder = t('countrySearch');
  const ready = load().then(() => {
    for (const o of store.get('mych', [])) if (o && o.id && o.name && o.url && !state.byId.has(o.id)) addOwnChannel(o);
    const saved = store.get('country', null);
    const region = (navigator.languages || [navigator.language]).map(l => (String(l).split('-')[1] || '').toUpperCase()).find(r => state.countries.get(r)?.n);
    const byLang = { tr: 'TR', zh: 'CN', ru: 'RU', es: 'ES', fr: 'FR', pt: 'PT', de: 'DE', ja: 'JP', hi: 'IN', ar: 'SA', bn: 'BD', id: 'ID', vi: 'VN', ur: 'PK', th: 'TH' }[I.lang];
    state.country = saved || region || (state.countries.get(byLang)?.n ? byLang : 'ALL');
    countWorking(); renderCountries(); renderCats(); renderGrid(); initMap();
    el.nowSub.removeAttribute('data-i18n'); el.nowSub.textContent = stats();
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && state.byId.has(id)) play(state.byId.get(id));
  }).catch(err => {
    console.error(err);
    el.nowSub.removeAttribute('data-i18n'); el.nowSub.textContent = t('catalogFail');
    overlay(t('catalogFail'));
  });
  window.WC = { state, working, countOf: code => { const co = state.countries.get(code); return co ? (state.onlyWorking ? (co.w ?? co.n) : co.n) : 0; }, countryMatches, countryRank, selectCountry, play, countryLabel, flag, flagImg, esc, ready, t, featuredFor, playable, needsProxy, toggleFav, isFav: id => state.fav.has(id), onFav: f => favListeners.push(f) };
})();
