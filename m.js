/* LINEUP WORLD TV — telefon uygulaması (app.html)
   Yukarı/aşağı kaydırarak kanal değiştirme, keşfet, favoriler, arama. Veriler ana siteyle ortak (catalog.js, localStorage wc_*). */
(() => {
  const C = window.LWTV_CONFIG || {};
  const I = window.I18N, t = I.t;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('wc_' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('wc_' + k, JSON.stringify(v)); } catch {} }
  };
  const SECURE = location.protocol === 'https:';
  const FEATURED = ['TRT1.tr', 'TRTHaber.tr', 'TRTWorld.tr', 'CCTV1.cn', 'CGTN.cn', 'France24English.fr', 'France24.fr', 'DWEnglish.de', 'DW.de', 'AlJazeeraEnglish.qa', 'AlJazeera.qa',
    'Euronews.fr', 'NHKWorldJapan.jp', 'ABCNewsLive.us', 'CBSNews.us', 'NBCNewsNOW.us', 'SkyNews.uk', 'BBCNews.uk', 'RTVEInternacional.es', 'RTPInternacional.pt', 'Rossiya24.ru', 'ArirangTV.kr', 'KBSWorld.kr', 'KozaTV.tr'];
  const CAT_COL = { news: '#e0473c', sports: '#16a34a', movies: '#7c3aed', music: '#db2777', kids: '#f59e0b', entertainment: '#2563eb', documentary: '#0d9488', series: '#9333ea', religious: '#a16207', general: '#334155', education: '#0891b2', business: '#15803d', culture: '#be123c', comedy: '#ea580c', lifestyle: '#c026d3', cooking: '#b45309', travel: '#0284c7', animation: '#f43f5e', classic: '#78716c', family: '#65a30d', legislative: '#475569', outdoor: '#4d7c0f', science: '#4f46e5', weather: '#0ea5e9', auto: '#52525b', shop: '#e11d48', relax: '#14b8a6', public: '#1d4ed8' };

  // ---------- durum ----------
  const S = {
    ch: [], byId: new Map(), countries: new Map(), catNames: new Map(),
    fav: new Set(store.get('fav', [])), recent: store.get('recent', []), failed: store.get('failed', {}),
    onlyWorking: store.get('onlyWorking', true), country: null, cat: 'all',
    src: 'country', list: [], idx: 0, view: 'feed', sound: false
  };
  const recentlyFailed = id => S.failed[id] && Date.now() - S.failed[id] < 3 * 864e5;
  const browserOK = s => s.url.startsWith('https') && !(s.lb & 8);
  const isDead = c => c.streams.every(s => s.lb & 4);
  const ytChannel = u => /youtube\.com\/channel\/(UC[\w-]{22})/.exec(u)?.[1];
  const ytVideo = u => /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u)?.[1];
  const isYT = u => !!(ytChannel(u) || ytVideo(u));
  const ytEmbed = u => { const c = ytChannel(u); if (c) return `https://www.youtube.com/embed/live_stream?channel=${c}&autoplay=1&mute=1&rel=0&modestbranding=1&playsinline=1`; const v = ytVideo(u); return v ? `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&mute=1&rel=0&modestbranding=1&playsinline=1` : null; };
  const needsProxy = c => SECURE && !C.proxy && !c.streams.some(s => (browserOK(s) || isYT(s.url)) && !(s.lb & 4)) && !c.streams.every(s => s.lb & 4);
  const working = c => c.own || (!needsProxy(c) && !isDead(c) && !recentlyFailed(c.id));
  const countryLabel = code => code ? I.region(code, S.countries.get(code)?.name) : '';
  const catLabel = id => I.cat(id, S.catNames.get(id) || id);
  const flag = code => code && code !== 'ALL' ? `<img src="flags/${esc(code.toLowerCase())}.png" alt="" onerror="this.style.visibility='hidden'">` : '<span>🌍</span>';
  const initials = name => { const w = String(name).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean); const r = w.length > 1 ? w.slice(0, 2).map(x => [...x][0]).join('') : [...(w[0] || 'TV')].slice(0, 3).join(''); return esc(r.toUpperCase()); };
  const logoBox = (c, cls) => c.logo ? `<div class="${cls}"><img src="${esc(c.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('ini');this.parentNode.innerHTML='${initials(c.name)}'"></div>` : `<div class="${cls} ini">${initials(c.name)}</div>`;
  const vib = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch {} };
  const toast = msg => { const e = $('#toast'); e.textContent = msg; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2200); };
  const normCC = c => (c === 'UK' ? 'GB' : c);

  function score(c) {
    let s = 0; const i = FEATURED.indexOf(c.id); if (i >= 0) s += 40 - i * .5;
    if (c.logo) s += 3; if (!c.geo) s += 2; if (!c.n247) s += 1; if (c.maxq >= 720) s += 1;
    if (c.cats.includes('news') || c.cats.includes('general')) s += 1.5;
    if (S.fav.has(c.id)) s += 2; if (c.custom) s += 3; if (c.id.startsWith('x:')) s -= 2;
    if (recentlyFailed(c.id)) s -= 30;
    return s;
  }

  // ---------- veri ----------
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  async function load() {
    if (!window.WC_CATALOG) await loadScript('catalog.js');
    const cat = window.WC_CATALOG;
    for (const [code, name] of cat.countries) S.countries.set(normCC(code), { code: normCC(code), name, n: 0, w: 0 });
    S.catNames = new Map(cat.cats);
    const hidden = new Set((C.hide || []).map(String));
    for (const [id, name, cc, cats, logo, langs, website, st] of cat.ch) {
      if (hidden.has(id)) continue;
      const streams = st.map(([url, q, lb, ref, ua]) => ({ url, q, lb, ref, ua }));
      const c = { id, name, country: normCC(cc), cats: cats.length ? cats : ['general'], logo, streams, geo: streams.every(s => s.lb & 1), n247: streams.every(s => s.lb & 2), maxq: Math.max(0, ...streams.map(s => s.q)), key: name.toLowerCase() };
      S.ch.push(c); S.byId.set(id, c);
    }
    for (const x of window.WC_CUSTOM || []) {
      if (!x?.id || !x.name || !x.country || !x.streams?.length) continue;
      const streams = x.streams.map(u => ({ url: String(u), q: 0, lb: 0, ref: '', ua: '' }));
      const ex = S.byId.get(x.id);
      if (ex) { const have = new Set(ex.streams.map(s => s.url)); ex.streams.unshift(...streams.filter(s => !have.has(s.url))); ex.custom = true; continue; }
      const code = normCC(String(x.country).toUpperCase());
      if (!S.countries.has(code)) S.countries.set(code, { code, name: code, n: 0, w: 0 });
      const c = { id: x.id, name: x.name, country: code, cats: x.cats?.length ? x.cats : ['general'], logo: x.logo || '', streams, maxq: 0, key: x.name.toLowerCase(), custom: true };
      S.ch.push(c); S.byId.set(c.id, c);
    }
    for (const o of store.get('mych', [])) {
      if (!o?.id || !o.url || S.byId.has(o.id)) continue;
      const c = { id: o.id, name: o.name, country: S.countries.has(o.country) ? o.country : '', cats: ['general'], logo: '', streams: [{ url: o.url, q: 0, lb: 0, ref: '', ua: '' }], maxq: 0, key: o.name.toLowerCase(), custom: true, own: true };
      S.ch.unshift(c); S.byId.set(c.id, c);
    }
    countAll();
    window.WC_CATALOG = null;
  }
  function countAll() {
    for (const co of S.countries.values()) { co.n = 0; co.w = 0; }
    for (const c of S.ch) { const co = S.countries.get(c.country); if (co) { co.n++; if (working(c)) co.w++; } }
  }
  const cnt = code => { const co = S.countries.get(code); return co ? (S.onlyWorking ? co.w : co.n) : 0; };
  const pool = list => S.onlyWorking ? list.filter(working) : list;
  function countryList(code, cat = 'all') {
    let l = S.ch.filter(c => c.country === code && (cat === 'all' || c.cats.includes(cat)));
    l = pool(l);
    return l.map(c => [score(c) - (working(c) ? 0 : 20), c]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // ---------- oynatıcı ----------
  const v = $('#v');
  let hls = null, wd = null, token = 0, attempts = [], att = 0, yt = null, skips = 0, wake = null;
  const useNative = () => /Apple/.test(navigator.vendor) && v.canPlayType('application/vnd.apple.mpegurl');
  const proxied = s => C.proxy ? C.proxy.replace(/\/$/, '') + '/?url=' + encodeURIComponent(s.url) + (s.ref ? '&ref=' + encodeURIComponent(s.ref) : '') + (s.ua ? '&ua=' + encodeURIComponent(s.ua) : '') : null;
  function buildAttempts(c) {
    const out = [];
    c.streams.map((s, i) => [s, i]).sort((x, y) => ((x[0].lb & 4) - (y[0].lb & 4)) || ((x[0].lb & 8) - (y[0].lb & 8))).forEach(([s]) => {
      if (isYT(s.url)) { out.push({ url: s.url, yt: true }); return; }
      const https = s.url.startsWith('https');
      if (https) out.push({ url: s.url });
      else if (!SECURE) out.push({ url: s.url });
      else if (C.proxy) out.push({ url: proxied(s) });
      else out.push({ url: s.url.replace(/^http:/, 'https:') });
      if (https && C.proxy && (s.lb & 8)) out.push({ url: proxied(s) });
    });
    return out;
  }
  function stop() {
    clearTimeout(wd); if (hls) { hls.destroy(); hls = null; }
    if (yt) { yt.remove(); yt = null; }
    v.classList.remove('on'); v.pause(); v.removeAttribute('src'); try { v.load(); } catch {}
  }
  function status(html) { const st = cur()?.querySelector('.st'); if (st) st.innerHTML = html; }
  function play(c) {
    const my = ++token; stop();
    cur()?.classList.remove('playing');
    attempts = buildAttempts(c); att = 0;
    S.recent = [c.id, ...S.recent.filter(id => id !== c.id)].slice(0, 40); store.set('recent', S.recent);
    history.replaceState(null, '', '#' + encodeURIComponent(c.id));
    document.title = c.name + ' — LINEUP WORLD TV';
    if ('mediaSession' in navigator) try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: c.name, artist: 'LINEUP WORLD TV · ' + countryLabel(c.country), artwork: c.logo ? [{ src: c.logo }] : [{ src: 'icon-512.png', sizes: '512x512' }] });
      navigator.mediaSession.setActionHandler('nexttrack', () => go(1));
      navigator.mediaSession.setActionHandler('previoustrack', () => go(-1));
    } catch {}
    updateFav();
    if (!attempts.length) return failAll(my);
    loadAttempt(my);
  }
  function loadAttempt(my) {
    if (my !== token) return;
    const a = attempts[att], c = S.list[S.idx];
    stop(); status(`<span class="spin"></span>${esc(t('connecting'))}`);
    if (a.yt) {
      yt = document.createElement('iframe'); yt.className = 'yt';
      yt.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; yt.allowFullscreen = true;
      yt.referrerPolicy = 'strict-origin-when-cross-origin'; yt.src = ytEmbed(a.url);
      yt.onload = () => { if (my === token) { cur()?.classList.add('playing'); skips = 0; } };
      cur().insertBefore(yt, cur().querySelector('.mid'));
      return;
    }
    wd = setTimeout(() => fail(my), 20000);
    const isHls = !/\.(mp4|webm|mkv)(\?|$)/i.test(a.url);
    if (isHls && !useNative() && window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true, manifestLoadingMaxRetry: 1, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 2, capLevelToPlayerSize: true });
      hls.on(Hls.Events.ERROR, (_, d) => { if (my !== token) return; if (d.fatal) { if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !d.rec) { d.rec = 1; hls.recoverMediaError(); } else fail(my); } });
      hls.on(Hls.Events.MANIFEST_PARSED, () => start(my));
      hls.loadSource(a.url); hls.attachMedia(v);
    } else { v.src = a.url; start(my); }
  }
  function start(my) {
    if (my !== token) return;
    v.muted = !S.sound;
    v.play().catch(err => {
      if (my !== token) return;
      if (err && err.name === 'NotAllowedError') {
        if (!v.muted) { S.sound = false; v.muted = true; v.play().catch(() => {}); showSound(true); }
        else { clearTimeout(wd); status(esc(t('tap'))); }
      }
    });
    if (v.muted) showSound(true);
  }
  function fail(my) {
    if (my !== token) return;
    clearTimeout(wd);
    if (att + 1 < attempts.length) { att++; setTimeout(() => loadAttempt(my), 400); }
    else failAll(my);
  }
  function failAll(my) {
    const c = S.list[S.idx]; stop();
    if (c) { S.failed[c.id] = Date.now(); store.set('failed', S.failed); }
    if (skips < 6 && S.idx < S.list.length - 1) {
      skips++; status(`<span class="spin"></span>${esc(t('skipping'))}`);
      setTimeout(() => { if (my === token && S.view === 'feed') go(1, true); }, 1600);
    } else status(esc(t('unavailable')));
  }
  v.addEventListener('playing', () => {
    clearTimeout(wd); skips = 0; v.classList.add('on'); cur()?.classList.add('playing');
    const c = S.list[S.idx]; if (c && S.failed[c.id]) { delete S.failed[c.id]; store.set('failed', S.failed); }
    lockWake();
  });
  v.addEventListener('error', () => { if (!hls && v.getAttribute('src')) fail(token); });
  async function lockWake() { try { if ('wakeLock' in navigator && !wake) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch {} }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.view === 'feed' && !v.paused) lockWake(); });

  // ses
  function showSound(on) { $('#soundB').hidden = !on || S.sound; }
  function enableSound() {
    S.sound = true; v.muted = false; v.play().catch(() => {}); showSound(false);
    if (yt) { const u = yt.src.replace('mute=1', 'mute=0'); if (u !== yt.src) yt.src = u; }
  }
  $('#soundB').onclick = e => { e.stopPropagation(); enableSound(); };

  // ---------- sayfalayıcı (kaydırma) ----------
  const pager = $('#pager');
  const P = [0, 1, 2].map(() => { const d = document.createElement('div'); d.className = 'pn'; pager.appendChild(d); return d; });
  let order = [0, 1, 2]; // [önceki, şimdiki, sonraki] panel indeksleri
  const cur = () => P[order[1]];
  function fillPanel(p, c, k) {
    p.classList.remove('playing');
    if (!c) { p.innerHTML = ''; p.dataset.id = ''; return; }
    if (p.dataset.id === c.id) return;
    p.dataset.id = c.id;
    const hue = [...c.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360;
    p.innerHTML = `${c.logo ? `<div class="bg" style="background-image:url('${esc(c.logo)}')"></div>` : `<div class="bg grad" style="--c1:hsl(${hue} 60% 30%)"></div>`}
      <div class="mid">${logoBox(c, 'logo')}<div class="st"></div></div>
      <div class="info"><span class="live">${esc(t('live'))}</span><h3>${esc(c.name)}</h3>
      <div class="sub">${c.country ? flag(c.country) + esc(countryLabel(c.country)) + ' · ' : ''}${esc(c.cats.slice(0, 2).map(catLabel).join(', '))}</div>
      <div class="pos">${k + 1} / ${S.list.length}</div></div>`;
  }
  function layout(dy = 0, anim = false) {
    const h = pager.clientHeight;
    order.forEach((pi, k) => {
      const p = P[pi]; p.style.transition = anim ? 'transform .3s cubic-bezier(.2,.8,.2,1)' : 'none';
      p.style.transform = `translate3d(0,${(k - 1) * h + dy}px,0)`;
    });
  }
  function render() {
    fillPanel(P[order[0]], S.list[S.idx - 1], S.idx - 1);
    fillPanel(P[order[1]], S.list[S.idx], S.idx);
    fillPanel(P[order[2]], S.list[S.idx + 1], S.idx + 1);
    const p = cur(); p.dataset.id = ''; fillPanel(p, S.list[S.idx], S.idx); // şimdiki paneli taze çiz
    p.insertBefore(v, p.querySelector('.mid'));
    layout();
  }
  let loadT = null;
  function openAt(i, now) {
    if (!S.list.length) { emptyFeed(); return; }
    S.idx = Math.max(0, Math.min(S.list.length - 1, i));
    stop(); render(); updateChip();
    clearTimeout(loadT);
    const c = S.list[S.idx];
    loadT = setTimeout(() => play(c), now ? 0 : 220);
  }
  function emptyFeed() {
    stop(); P.forEach(p => { p.innerHTML = ''; p.dataset.id = ''; });
    cur().innerHTML = `<div class="bg grad"></div><div class="mid"><div class="logo ini">TV</div><div class="st">${esc(S.src === 'fav' ? t('emptyFav') : t('noneHere'))}</div></div>`;
    layout(); updateChip();
  }
  function go(d, auto) {
    const n = S.idx + d;
    if (n < 0 || n >= S.list.length) { layout(0, true); return; }
    if (!auto) skips = 0;
    vib(8);
    const h = pager.clientHeight;
    order.forEach((pi, k) => { const p = P[pi]; p.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)'; p.style.transform = `translate3d(0,${(k - 1 - d) * h}px,0)`; });
    stop(); cur().classList.remove('playing');
    setTimeout(() => {
      order = d > 0 ? [order[1], order[2], order[0]] : [order[2], order[0], order[1]];
      S.idx = n; render(); updateChip(); hideHint();
      clearTimeout(loadT); const c = S.list[S.idx]; loadT = setTimeout(() => play(c), 120);
    }, 300);
  }
  // dokunma
  let y0 = 0, x0 = 0, t0 = 0, dy = 0, drag = false, lastTap = 0, tapT = null;
  pager.addEventListener('touchstart', e => { if (e.touches.length > 1) return; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = Date.now(); dy = 0; drag = true; }, { passive: true });
  pager.addEventListener('touchmove', e => {
    if (!drag) return; dy = e.touches[0].clientY - y0;
    if (Math.abs(dy) < Math.abs(e.touches[0].clientX - x0)) return;
    const edge = (dy > 0 && S.idx === 0) || (dy < 0 && S.idx >= S.list.length - 1);
    layout(edge ? dy * .25 : dy);
  }, { passive: true });
  pager.addEventListener('touchend', () => {
    if (!drag) return; drag = false;
    const dt = Date.now() - t0, h = pager.clientHeight;
    if (Math.abs(dy) > h * .16 || (Math.abs(dy) > 40 && dt < 260)) go(dy < 0 ? 1 : -1);
    else { layout(0, true); if (Math.abs(dy) < 8) tap(); }
  });
  pager.addEventListener('click', e => { if (!('ontouchstart' in window)) tap(e); });
  function tap() {
    const now = Date.now();
    if (now - lastTap < 300) { clearTimeout(tapT); lastTap = 0; dblTap(); return; }
    lastTap = now;
    tapT = setTimeout(() => {
      if (!S.sound && S.list.length) { enableSound(); return; }
      if (v.paused && v.getAttribute('src')) { v.play().catch(() => {}); return; }
      $('#feed').classList.toggle('idle');
    }, 280);
  }
  function dblTap() {
    const c = S.list[S.idx]; if (!c) return;
    if (!S.fav.has(c.id)) toggleFav(c.id);
    const h = $('#heart'); h.classList.remove('go'); void h.offsetWidth; h.classList.add('go'); vib(15);
  }
  let wheelLock = 0;
  pager.addEventListener('wheel', e => { if (Date.now() < wheelLock || Math.abs(e.deltaY) < 30) return; wheelLock = Date.now() + 600; go(e.deltaY > 0 ? 1 : -1); }, { passive: true });
  document.addEventListener('keydown', e => {
    if (S.view !== 'feed' || $('#sheet').classList.contains('on') || /INPUT|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
    if (e.key === 'm' || e.key === 'M') { if (v.muted) enableSound(); else { S.sound = false; v.muted = true; showSound(true); } }
  });
  window.addEventListener('resize', () => { layout(); checkLand(); });

  // ipucu
  function hideHint() { if (!$('#hint').hidden) { $('#hint').hidden = true; store.set('swiped', 1); } }

  // ---------- akış kaynağı ----------
  function setCountry(code, cat = 'all') {
    S.country = code; S.cat = cat; S.src = 'country'; store.set('country', code);
    S.list = countryList(code, cat); renderCats(); openAt(0);
  }
  function setList(src, list, id) {
    S.src = src; S.cat = 'all'; S.list = list; renderCats();
    openAt(Math.max(0, list.findIndex(c => c.id === id)), true);
  }
  function updateChip() {
    if (S.src === 'fav') { $('#cFlag').innerHTML = '❤️'; $('#cName').textContent = t('favs'); }
    else if (S.src === 'search') { $('#cFlag').innerHTML = '🔎'; $('#cName').textContent = '“' + S.q + '”'; }
    else { $('#cFlag').innerHTML = flag(S.country); $('#cName').textContent = countryLabel(S.country); }
  }
  function renderCats() {
    const box = $('#cats');
    if (S.src !== 'country') { box.innerHTML = ''; return; }
    const counts = {}; for (const c of pool(S.ch.filter(c => c.country === S.country))) for (const k of c.cats) counts[k] = (counts[k] || 0) + 1;
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 10);
    box.innerHTML = `<button data-c="all" class="${S.cat === 'all' ? 'on' : ''}">${esc(t('allCats'))}</button>` + top.map(([k]) => `<button data-c="${esc(k)}" class="${S.cat === k ? 'on' : ''}">${esc(catLabel(k))}</button>`).join('');
  }
  $('#cats').onclick = e => { const b = e.target.closest('button'); if (!b) return; setCountry(S.country, b.dataset.c); };

  // ---------- favori, paylaş, tam ekran ----------
  function toggleFav(id) {
    if (S.fav.has(id)) S.fav.delete(id); else S.fav.add(id);
    store.set('fav', [...S.fav]); updateFav();
    if (S.view === 'favs') renderFavs();
  }
  function updateFav() { const c = S.list[S.idx]; $('#favB').classList.toggle('on', !!c && S.fav.has(c.id)); }
  $('#favB').onclick = () => { const c = S.list[S.idx]; if (c) { toggleFav(c.id); vib(10); } };
  $('#shareB').onclick = async () => {
    const c = S.list[S.idx]; if (!c) return;
    const url = 'https://lineupworldtv.com/app.html#' + encodeURIComponent(c.id);
    try { if (navigator.share) { await navigator.share({ title: c.name + ' — LINEUP WORLD TV', text: c.name + ' · LINEUP WORLD TV', url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast(t('copied')); } catch { toast(url); }
  };
  $('#fsB').onclick = async () => {
    const f = $('#feed');
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); return; }
      if (f.requestFullscreen) await f.requestFullscreen({ navigationUI: 'hide' });
      else if (v.webkitEnterFullscreen) { v.webkitEnterFullscreen(); return; }
      try { await screen.orientation.lock('landscape'); } catch {}
    } catch { if (v.webkitEnterFullscreen) v.webkitEnterFullscreen(); }
  };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) try { screen.orientation.unlock(); } catch {} checkLand(); });
  function checkLand() { document.body.classList.toggle('land', S.view === 'feed' && innerWidth > innerHeight && innerHeight < 560); }

  // ---------- alt sayfa ----------
  function sheet(title, html, onClick) {
    $('#shT').textContent = title; $('#shB').innerHTML = html; $('#shB').scrollTop = 0;
    $('#shB').onclick = onClick || null;
    $('#sheet').classList.add('on'); $('#scrim').classList.add('on');
  }
  function closeSheet() { $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on'); }
  $('#scrim').onclick = closeSheet; $('#shX').onclick = closeSheet;
  // aşağı çekerek kapat
  (() => { let sy = 0; const g = $('#sheet'); g.addEventListener('touchstart', e => { sy = $('#shB').scrollTop > 0 ? null : e.touches[0].clientY; }, { passive: true });
    g.addEventListener('touchend', e => { if (sy != null && e.changedTouches[0].clientY - sy > 90) closeSheet(); }, { passive: true }); })();

  const chRow = (c, k, curId) => `<button class="row${c.id === curId ? ' cur' : ''}" data-id="${esc(c.id)}" data-k="${k}">${logoBox(c, 'lg')}<span class="tx"><b>${esc(c.name)}</b><small>${c.country ? flag(c.country) + esc(countryLabel(c.country)) + ' · ' : ''}${esc(catLabel(c.cats[0]))}</small></span></button>`;
  const coRow = co => `<button class="row" data-cc="${esc(co.code)}"><img class="fl" src="flags/${esc(co.code.toLowerCase())}.png" alt="" onerror="this.style.visibility='hidden'"><span class="tx"><b>${esc(countryLabel(co.code))}</b></span><span class="n">${esc(t('nCh', { n: cnt(co.code) }))}</span></button>`;

  $('#listB').onclick = () => {
    const curId = S.list[S.idx]?.id;
    const max = Math.min(S.list.length, 400);
    sheet(S.src === 'country' ? countryLabel(S.country) : $('#cName').textContent, S.list.slice(0, max).map((c, k) => chRow(c, k, curId)).join(''), e => {
      const b = e.target.closest('.row'); if (!b) return; closeSheet(); openAt(+b.dataset.k, true);
    });
    setTimeout(() => $('#shB .cur')?.scrollIntoView({ block: 'center' }), 50);
  };
  function countryPicker() {
    const all = [...S.countries.values()].filter(co => cnt(co.code) > 0);
    const draw = q => {
      const ql = q.trim().toLocaleLowerCase(I.lang);
      const l = all.filter(co => !ql || countryLabel(co.code).toLocaleLowerCase(I.lang).includes(ql) || co.name.toLowerCase().includes(ql) || co.code.toLowerCase() === ql)
        .sort((a, b) => ql ? countryLabel(a.code).localeCompare(countryLabel(b.code), I.lang) : cnt(b.code) - cnt(a.code));
      $('#cpl').innerHTML = l.map(coRow).join('') || `<p class="empty">${esc(t('notFound'))}</p>`;
    };
    sheet(t('pickCountry'), `<div class="sbar"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="cpq" type="search" placeholder="${esc(t('countrySearch'))}"></div><div id="cpl"></div>`, e => {
      const b = e.target.closest('[data-cc]'); if (!b) return; closeSheet(); show('feed'); setCountry(b.dataset.cc);
    });
    draw(''); $('#cpq').oninput = e => draw(e.target.value);
  }
  $('#cBtn').onclick = countryPicker; $('#cBig').onclick = countryPicker; $('#allC').onclick = countryPicker;

  $('#setB').onclick = () => {
    const opts = Object.entries(I.LANGS).map(([k, n]) => `<option value="${k}"${k === I.lang ? ' selected' : ''}>${esc(n)}</option>`).join('');
    sheet(t('settings'), `<label class="opt"><span>${esc(t('language'))}</span><select id="lsel">${opts}</select></label>
      <button class="opt" id="owT"><span>${esc(t('onlyWorking'))}</span><span class="sw${S.onlyWorking ? ' on' : ''}"></span></button>
      <button class="opt" id="fullS"><span>${esc(t('fullSite'))}</span><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button>
      <a class="opt" href="about.html" style="color:inherit;text-decoration:none"><span>${esc(t('aboutLink'))}</span><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></a>
      <p class="foot">LINEUP WORLD TV · lineupworldtv.com</p>`);
    $('#lsel').onchange = e => I.set(e.target.value);
    $('#owT').onclick = () => { S.onlyWorking = !S.onlyWorking; store.set('onlyWorking', S.onlyWorking); $('#owT .sw').classList.toggle('on', S.onlyWorking); countAll(); renderExplore(); if (S.src === 'country') { S.list = countryList(S.country, S.cat); renderCats(); } };
    $('#fullS').onclick = () => { store.set('full', 1); location.href = './?full=1' + location.hash; };
  };

  // ---------- görünümler ----------
  function show(view) {
    S.view = view;
    document.querySelectorAll('.view').forEach(x => x.classList.toggle('on', x.id === view));
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.v === view));
    document.body.classList.toggle('feedv', view === 'feed');
    if (view !== 'feed') { clearTimeout(loadT); stop(); cur()?.classList.remove('playing'); try { wake?.release(); } catch {} }
    else if (S.list.length) { clearTimeout(loadT); loadT = setTimeout(() => play(S.list[S.idx]), 50); }
    if (view === 'explore') renderExplore();
    if (view === 'favs') renderFavs();
    if (view === 'search') setTimeout(() => $('#q').focus(), 50);
    checkLand();
  }
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };

  const tile = c => `<button class="tile" data-id="${esc(c.id)}">${c.logo ? `<div class="tl"><img src="${esc(c.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="const p=this.parentNode;p.classList.add('ini');p.insertAdjacentHTML('afterbegin','${initials(c.name)}');this.remove()">${c.country ? `<img class="fl" src="flags/${esc(c.country.toLowerCase())}.png" alt="">` : ''}</div>` : `<div class="tl ini">${initials(c.name)}</div>`}<b>${esc(c.name)}</b><small>${esc(catLabel(c.cats[0]))}</small></button>`;
  function renderExplore() {
    if (!S.country) return;
    $('#cBig').innerHTML = `${flag(S.country)}<span>${esc(countryLabel(S.country))}<small>${esc(t('liveN', { n: cnt(S.country) }))}</small></span><svg viewBox="0 0 24 24"><path d="M7 10l5 5 5-5"/></svg>`;
    const feat = countryList(S.country).slice(0, 14);
    $('#feat').innerHTML = feat.map(tile).join('') || `<p class="empty">${esc(t('noneHere'))}</p>`;
    $('#feat').onclick = e => { const b = e.target.closest('.tile'); if (b) { show('feed'); setList('country', countryList(S.country), b.dataset.id); S.src = 'country'; renderCats(); updateChip(); } };
    const rec = S.recent.map(id => S.byId.get(id)).filter(Boolean).slice(0, 14);
    $('#rec').innerHTML = rec.map(tile).join('') || `<p class="empty">${esc(t('emptyRecent'))}</p>`;
    $('#rec').onclick = e => { const b = e.target.closest('.tile'); if (b) { show('feed'); setList('recent', rec, b.dataset.id); } };
    const counts = {}; for (const c of pool(S.ch.filter(c => c.country === S.country))) for (const k of c.cats) counts[k] = (counts[k] || 0) + 1;
    $('#catgrid').innerHTML = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `<button data-c="${esc(k)}" style="--cg:linear-gradient(135deg,${CAT_COL[k] || '#334155'},${CAT_COL[k] || '#334155'}99)"><span>${esc(catLabel(k))}</span><small>${esc(t('nCh', { n }))}</small></button>`).join('');
    $('#catgrid').onclick = e => { const b = e.target.closest('button'); if (b) { show('feed'); setCountry(S.country, b.dataset.c); } };
    const top = [...S.countries.values()].filter(co => cnt(co.code) > 0).sort((a, b) => cnt(b.code) - cnt(a.code)).slice(0, 10);
    $('#ctop').innerHTML = top.map(coRow).join('');
    $('#ctop').onclick = e => { const b = e.target.closest('[data-cc]'); if (b) { show('feed'); setCountry(b.dataset.cc); } };
  }
  function renderFavs() {
    const l = [...S.fav].map(id => S.byId.get(id)).filter(Boolean);
    $('#favList').innerHTML = l.length ? l.map((c, k) => chRow(c, k).replace('</button>', `<span class="hb" data-un="${esc(c.id)}"><svg viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3.1 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.7 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z"/></svg></span></button>`)).join('')
      : `<p class="empty">${esc(t('emptyFav'))}</p>`;
    $('#favList').onclick = e => {
      const un = e.target.closest('[data-un]'); if (un) { e.stopPropagation(); toggleFav(un.dataset.un); return; }
      const b = e.target.closest('.row'); if (b) { show('feed'); setList('fav', l, b.dataset.id); }
    };
  }
  // arama
  let qT = null;
  $('#q').oninput = () => { clearTimeout(qT); qT = setTimeout(runSearch, 150); };
  function runSearch() {
    const q = $('#q').value.trim(), ql = q.toLocaleLowerCase(I.lang), box = $('#sres');
    if (!ql) { box.innerHTML = ''; return; }
    const cos = [...S.countries.values()].filter(co => cnt(co.code) && (countryLabel(co.code).toLocaleLowerCase(I.lang).includes(ql) || co.name.toLowerCase().includes(ql))).slice(0, 5);
    const chs = pool(S.ch.filter(c => c.key.includes(ql))).sort((a, b) => (b.key.startsWith(ql) - a.key.startsWith(ql)) || score(b) - score(a)).slice(0, 120);
    S.q = q; S.sres = chs;
    box.innerHTML = (cos.length ? `<div class="slab">${esc(t('countries'))}</div>` + cos.map(coRow).join('') : '') +
      (chs.length ? `<div class="slab">${esc(t('all'))}</div>` + chs.map((c, k) => chRow(c, k)).join('') : '') ||
      `<p class="empty">${esc(t('emptySearch'))}</p>`;
  }
  $('#sres').onclick = e => {
    const co = e.target.closest('[data-cc]'); if (co) { show('feed'); setCountry(co.dataset.cc); return; }
    const b = e.target.closest('.row'); if (b) { $('#q').blur(); show('feed'); setList('search', S.sres, b.dataset.id); }
  };

  // ---------- dil ----------
  function applyLang() {
    I.apply();
    $('#q').placeholder = t('search');
    if (S.country) { updateChip(); renderCats(); if (S.view === 'explore') renderExplore(); if (S.view === 'favs') renderFavs(); P.forEach(p => { p.dataset.id = ''; }); if (S.list.length) { fillPanel(P[order[0]], S.list[S.idx - 1], S.idx - 1); fillPanel(P[order[2]], S.list[S.idx + 1], S.idx + 1); const c = cur(); const was = c.classList.contains('playing'); fillPanel(c, S.list[S.idx], S.idx); c.insertBefore(v, c.querySelector('.mid')); if (was) c.classList.add('playing'); } }
  }
  I.onChange(applyLang);

  // ---------- başlat ----------
  applyLang();
  load().then(() => {
    const saved = store.get('country', null);
    const region = (navigator.languages || [navigator.language]).map(l => normCC((String(l).split('-')[1] || '').toUpperCase())).find(r => cnt(r));
    const byLang = { tr: 'TR', zh: 'CN', ru: 'RU', es: 'ES', fr: 'FR', pt: 'PT', de: 'DE', ja: 'JP', hi: 'IN', ar: 'SA', bn: 'BD', id: 'ID', vi: 'VN', ur: 'PK', th: 'TH', en: 'US' }[I.lang];
    let code = [saved, region, byLang, 'US'].find(x => x && cnt(x)) || [...S.countries.values()].sort((a, b) => cnt(b.code) - cnt(a.code))[0].code;
    S.country = code;
    const id = decodeURIComponent(location.hash.slice(1)), deep = id && S.byId.get(id);
    if (deep) { S.country = deep.country || code; const l = countryList(S.country); if (!l.includes(deep)) l.unshift(deep); setList('country', l, deep.id); S.src = 'country'; renderCats(); updateChip(); }
    else setCountry(code);
    if (!store.get('swiped', 0)) { $('#hint').hidden = false; setTimeout(hideHint, 9000); }
    document.body.classList.add('feedv');
    $('#splash').classList.add('out'); setTimeout(() => $('#splash').remove(), 600);
  }).catch(err => {
    console.error(err);
    $('#splash').innerHTML = `<img src="logo-mark.png" alt=""><p style="max-width:280px;text-align:center">${esc(t('catalogFail'))}</p>`;
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.LWM = { S, go, show, setCountry };
})();
