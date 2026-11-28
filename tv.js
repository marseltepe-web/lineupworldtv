/* LINEUP WORLD TV — televizyon arayüzü (tv.html): kumanda yön tuşları, OK, Geri, CH+/CH- */
(() => {
  const C = window.LWTV_CONFIG || {};
  const I = window.I18N, t = I.t;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('wc_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('wc_' + k, JSON.stringify(v)); } catch {} } };
  const SECURE = location.protocol === 'https:';
  const FEATURED = ['TRT1.tr', 'TRTHaber.tr', 'TRTWorld.tr', 'CCTV1.cn', 'CGTN.cn', 'France24English.fr', 'France24.fr', 'DWEnglish.de', 'DW.de', 'AlJazeeraEnglish.qa', 'AlJazeera.qa', 'Euronews.fr', 'NHKWorldJapan.jp', 'ABCNewsLive.us', 'CBSNews.us', 'NBCNewsNOW.us', 'SkyNews.uk', 'BBCNews.uk', 'KozaTV.tr'];

  // ekrana sığdır (1920x1080 tasarım)
  const fit = () => { const s = Math.min(innerWidth / 1920, innerHeight / 1080); document.body.style.transform = `scale(${s})`; document.body.style.transformOrigin = '0 0'; };
  addEventListener('resize', fit); fit();

  const S = { ch: [], byId: new Map(), countries: new Map(), catNames: new Map(), fav: new Set(store.get('fav', [])), failed: store.get('failed', {}), country: null, list: [], idx: 0, mode: 'home', sound: true };
  const normCC = c => (c === 'UK' ? 'GB' : c);
  const recentlyFailed = id => S.failed[id] && Date.now() - S.failed[id] < 3 * 864e5;
  const ytChannel = u => /youtube\.com\/channel\/(UC[\w-]{22})/.exec(u)?.[1];
  const ytVideo = u => /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u)?.[1];
  const isYT = u => !!(ytChannel(u) || ytVideo(u));
  const ytEmbed = u => { const c = ytChannel(u); if (c) return `https://www.youtube.com/embed/live_stream?channel=${c}&autoplay=1&rel=0&modestbranding=1`; const v = ytVideo(u); return v ? `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&rel=0&modestbranding=1` : null; };
  const browserOK = s => s.url.startsWith('https') && !(s.lb & 8);
  const needsProxy = c => SECURE && !C.proxy && !c.streams.some(s => (browserOK(s) || isYT(s.url)) && !(s.lb & 4)) && !c.streams.every(s => s.lb & 4);
  const working = c => c.own || (!needsProxy(c) && !c.streams.every(s => s.lb & 4) && !recentlyFailed(c.id));
  const countryLabel = code => code ? I.region(code, S.countries.get(code)?.name) : '';
  const catLabel = id => I.cat(id, S.catNames.get(id) || id);
  const flag = code => code ? `<img src="flags/${esc(code.toLowerCase())}.png" alt="" onerror="this.style.visibility='hidden'">` : '';
  const initials = name => { const w = String(name).replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(Boolean); return esc((w.length > 1 ? w.slice(0, 2).map(x => [...x][0]).join('') : [...(w[0] || 'TV')].slice(0, 3).join('')).toUpperCase()); };
  const logoHTML = (c, cls) => c.logo ? `<div class="${cls}"><img class="lg" src="${esc(c.logo)}" alt="" referrerpolicy="no-referrer" onerror="const p=this.parentNode;p.classList.add('ini');p.insertAdjacentHTML('afterbegin','${initials(c.name)}');this.remove()">` : `<div class="${cls} ini">${initials(c.name)}`;
  const score = c => { let s = 0; const i = FEATURED.indexOf(c.id); if (i >= 0) s += 40 - i * .5; if (c.logo) s += 3; if (!c.geo) s += 2; if (c.maxq >= 720) s += 1; if (c.cats.includes('news') || c.cats.includes('general')) s += 1.5; if (S.fav.has(c.id)) s += 2; if (c.custom) s += 3; if (c.id.startsWith('x:')) s -= 2; return s; };

  // ---------- veri ----------
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  async function load() {
    if (!window.WC_CATALOG) await loadScript('catalog.js');
    const cat = window.WC_CATALOG;
    for (const [code, name] of cat.countries) S.countries.set(normCC(code), { code: normCC(code), name, w: 0 });
    S.catNames = new Map(cat.cats);
    const hidden = new Set((C.hide || []).map(String));
    for (const [id, name, cc, cats, logo, , , st] of cat.ch) {
      if (hidden.has(id)) continue;
      const streams = st.map(([url, q, lb, ref, ua]) => ({ url, q, lb, ref, ua }));
      const c = { id, name, country: normCC(cc), cats: cats.length ? cats : ['general'], logo, streams, geo: streams.every(s => s.lb & 1), maxq: Math.max(0, ...streams.map(s => s.q)) };
      S.ch.push(c); S.byId.set(id, c);
    }
    for (const x of window.WC_CUSTOM || []) {
      if (!x?.id || !x.name || !x.country || !x.streams?.length) continue;
      const streams = x.streams.map(u => ({ url: String(u), q: 0, lb: 0 }));
      const ex = S.byId.get(x.id);
      if (ex) { const have = new Set(ex.streams.map(s => s.url)); ex.streams.unshift(...streams.filter(s => !have.has(s.url))); ex.custom = true; continue; }
      const code = normCC(String(x.country).toUpperCase());
      if (!S.countries.has(code)) S.countries.set(code, { code, name: code, w: 0 });
      const c = { id: x.id, name: x.name, country: code, cats: x.cats?.length ? x.cats : ['general'], logo: x.logo || '', streams, maxq: 0, custom: true };
      S.ch.push(c); S.byId.set(c.id, c);
    }
    for (const c of S.ch) if (working(c)) { const co = S.countries.get(c.country); if (co) co.w++; }
    window.WC_CATALOG = null;
  }
  const listFor = (code, cat) => S.ch.filter(c => c.country === code && working(c) && (!cat || c.cats.includes(cat))).sort((a, b) => score(b) - score(a));

  // ---------- odak motoru ----------
  // grid: satırlar dizisi; her satır odaklanabilir öğeler. pos = [satır, sütun]
  let grid = [], pos = [0, 0], focusEl = null;
  function setFocus(r, c, scroll = true) {
    if (!grid.length) return;
    r = Math.max(0, Math.min(grid.length - 1, r)); c = Math.max(0, Math.min(grid[r].length - 1, c));
    pos = [r, c]; focusEl?.classList.remove('f'); focusEl = grid[r][c]; focusEl?.classList.add('f');
    if (scroll) scrollTo(r, c);
  }
  function scrollTo(r, c) {
    if (S.mode === 'home') {
      const rowEl = focusEl.closest('.row');
      if (rowEl) {
        const tr = rowEl.querySelector('.track'), shift = Math.max(0, c - 2) * 326;
        tr.style.transform = `translateX(${I.RTL.includes(I.lang) ? shift : -shift}px)`;
        const rows = [...document.querySelectorAll('#rowsIn .row')], ri = rows.indexOf(rowEl);
        $('#rowsIn').style.transform = `translateY(${-Math.max(0, ri - 1) * 300}px)`;
      } else $('#rowsIn').style.transform = 'translateY(0)';
    } else if (S.mode === 'ovl') {
      $('#ovG').style.transform = `translateY(${-Math.max(0, r - 3) * 92}px)`;
    } else if (S.mode === 'plist') {
      $('#plB').style.transform = `translateY(${-Math.max(0, r - 6) * 72}px)`;
    }
  }

  // ---------- ana ekran ----------
  function renderHome() {
    S.mode = 'home';
    const code = S.country;
    $('#tCountry').innerHTML = `${flag(code)}<span>${esc(countryLabel(code))}</span>`;
    $('#tLang').textContent = '🌐 ' + I.LANGS[I.lang];
    const all = listFor(code);
    const counts = {}; for (const c of all) for (const k of c.cats) counts[k] = (counts[k] || 0) + 1;
    const cats = Object.entries(counts).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k);
    const favs = [...S.fav].map(id => S.byId.get(id)).filter(Boolean);
    const rows = [[t('featured'), all.slice(0, 24), null]];
    if (favs.length) rows.push([t('favs'), favs, 'fav']);
    for (const k of cats) rows.push([catLabel(k), listFor(code, k).slice(0, 24), k]);
    $('#rows').innerHTML = `<div id="rowsIn">${rows.map(([title, list], ri) => `<section class="row"><h2>${esc(title)}</h2><div class="track">${list.map((c, ci) =>
      `<button class="tile fz" data-r="${ri}" data-i="${ci}">${logoHTML(c, 'box')}${c.country ? `<img class="fl" src="flags/${esc(c.country.toLowerCase())}.png" alt="">` : ''}</div><b>${esc(c.name)}</b><small>${esc(catLabel(c.cats[0]))}</small></button>`).join('') || `<p style="padding:0 0 20px;color:#8f9cbc">${esc(t('noneHere'))}</p>`}</div></section>`).join('')}</div>`;
    S.rows = rows;
    grid = [[...document.querySelectorAll('.th .fz')], ...[...document.querySelectorAll('#rowsIn .row')].map(r => [...r.querySelectorAll('.tile')]).filter(r => r.length)];
    setFocus(grid.length > 1 ? 1 : 0, 0);
  }
  function homeOK() {
    if (focusEl.id === 'tCountry') return openCountries();
    if (focusEl.id === 'tLang') return openLangs();
    if (focusEl.id === 'tFavs') { const favs = [...S.fav].map(id => S.byId.get(id)).filter(Boolean); if (favs.length) startPlayer(favs, 0, t('favs')); return; }
    const r = +focusEl.dataset.r, i = +focusEl.dataset.i, [title, list] = S.rows[r];
    startPlayer(r === 0 ? list.concat(listFor(S.country).slice(24)) : list, i, title);
  }

  // ---------- katman ----------
  function openGrid(title, items, onPick, cols = 5) {
    S.mode = 'ovl'; S.ovlPick = onPick; $('#ovl').hidden = false; $('#ovT').textContent = title;
    $('#ovG').style.gridTemplateColumns = `repeat(${cols},1fr)`;
    $('#ovG').innerHTML = items.map(([html], k) => `<button class="oi fz" data-k="${k}">${html}</button>`).join('');
    const els = [...$('#ovG').children]; grid = []; for (let k = 0; k < els.length; k += cols) grid.push(els.slice(k, k + cols));
    S.ovlItems = items; setFocus(0, 0);
  }
  function closeOvl() { $('#ovl').hidden = true; renderHome(); }
  function openCountries() {
    const cos = [...S.countries.values()].filter(co => co.w > 0).sort((a, b) => b.w - a.w);
    openGrid(t('pickCountry'), cos.map(co => [`${flag(co.code)}<span>${esc(countryLabel(co.code))}</span><small>${co.w}</small>`, co.code]), code => { S.country = code; store.set('country', code); closeOvl(); });
  }
  function openLangs() {
    openGrid(t('language'), Object.entries(I.LANGS).map(([k, n]) => [`<span>${esc(n)}</span>`, k]), l => { I.set(l); closeOvl(); }, 4);
  }

  // ---------- oynatıcı ----------
  const v = $('#tv');
  let hls = null, wd = null, token = 0, attempts = [], att = 0, yt = null, skips = 0, osdT = null;
  const useNative = () => v.canPlayType('application/vnd.apple.mpegurl') && !(window.Hls && Hls.isSupported());
  const proxied = s => C.proxy ? C.proxy.replace(/\/$/, '') + '/?url=' + encodeURIComponent(s.url) : null;
  function buildAttempts(c) {
    const out = [];
    c.streams.map(s => s).sort((x, y) => ((x.lb & 4) - (y.lb & 4)) || ((x.lb & 8) - (y.lb & 8))).forEach(s => {
      if (isYT(s.url)) { out.push({ url: s.url, yt: true }); return; }
      const https = s.url.startsWith('https');
      if (https || !SECURE) out.push({ url: s.url });
      else out.push({ url: C.proxy ? proxied(s) : s.url.replace(/^http:/, 'https:') });
    });
    return out;
  }
  function stopV() { clearTimeout(wd); if (hls) { hls.destroy(); hls = null; } if (yt) { yt.remove(); yt = null; } v.pause(); v.removeAttribute('src'); try { v.load(); } catch {} }
  function startPlayer(list, idx, title) {
    S.list = list; S.idx = idx; S.ltitle = title; S.mode = 'play';
    $('#home').hidden = true; $('#player').hidden = false; $('#plist').classList.remove('on');
    playIdx();
  }
  function stat(txt, show = true) { $('#tstat').classList.toggle('hide', !show); $('#tsTxt').textContent = txt; }
  function playIdx() {
    const c = S.list[S.idx], my = ++token; stopV();
    $('#tsLogo').outerHTML = logoHTML(c, 'tlogo').replace('class="tlogo', 'id="tsLogo" class="tlogo') + '</div>';
    stat(t('connecting'));
    showOSD();
    attempts = buildAttempts(c); att = 0;
    if (!attempts.length) return failAll(my);
    setTimeout(() => loadAttempt(my), 250);
  }
  function loadAttempt(my) {
    if (my !== token) return;
    const a = attempts[att]; stopV(); stat(t('connecting'));
    if (a.yt) { yt = document.createElement('iframe'); yt.className = 'yt'; yt.allow = 'autoplay; encrypted-media; fullscreen'; yt.src = ytEmbed(a.url); yt.onload = () => { if (my === token) stat('', false); }; $('#player').insertBefore(yt, $('#tstat')); return; }
    wd = setTimeout(() => fail(my), 20000);
    const isHls = !/\.(mp4|webm|mkv)(\?|$)/i.test(a.url);
    if (isHls && !useNative() && window.Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, manifestLoadingMaxRetry: 1, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 2 });
      hls.on(Hls.Events.ERROR, (_, d) => { if (my === token && d.fatal) { if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !d.rec) { d.rec = 1; hls.recoverMediaError(); } else fail(my); } });
      hls.on(Hls.Events.MANIFEST_PARSED, () => start(my));
      hls.loadSource(a.url); hls.attachMedia(v);
    } else { v.src = a.url; start(my); }
  }
  function start(my) {
    if (my !== token) return;
    v.muted = !S.sound;
    v.play().catch(e => { if (my === token && e?.name === 'NotAllowedError' && !v.muted) { S.sound = false; v.muted = true; v.play().catch(() => {}); $('#tsound').hidden = false; } });
  }
  function fail(my) { if (my !== token) return; clearTimeout(wd); if (att + 1 < attempts.length) { att++; setTimeout(() => loadAttempt(my), 400); } else failAll(my); }
  function failAll(my) {
    const c = S.list[S.idx]; stopV(); S.failed[c.id] = Date.now(); store.set('failed', S.failed);
    if (skips < 6 && S.idx < S.list.length - 1) { skips++; stat(t('skipping')); setTimeout(() => { if (my === token) { S.idx++; playIdx(); } }, 1500); }
    else stat(t('unavailable'));
  }
  v.addEventListener('playing', () => { clearTimeout(wd); skips = 0; stat('', false); const c = S.list[S.idx]; if (S.failed[c.id]) { delete S.failed[c.id]; store.set('failed', S.failed); } });
  v.addEventListener('error', () => { if (!hls && v.getAttribute('src')) fail(token); });
  function showOSD() {
    const c = S.list[S.idx];
    $('#oLogo').outerHTML = logoHTML(c, 'tlogo').replace('class="tlogo', 'id="oLogo" class="tlogo') + '</div>';
    $('#oName').textContent = c.name;
    $('#oSub').innerHTML = `${flag(c.country)}${esc(countryLabel(c.country))} · ${esc(c.cats.slice(0, 2).map(catLabel).join(', '))}${S.fav.has(c.id) ? ' · ❤' : ''}`;
    $('#oNum').textContent = S.idx + 1;
    $('#osd').classList.remove('hide'); clearTimeout(osdT); osdT = setTimeout(() => $('#osd').classList.add('hide'), 5000);
  }
  function zap(d) { const n = S.idx + d; if (n < 0 || n >= S.list.length) return; skips = 0; S.idx = n; playIdx(); }
  function openPList() {
    S.mode = 'plist'; $('#plist').classList.add('on'); $('#plT').textContent = S.ltitle;
    const max = Math.min(S.list.length, 300);
    $('#plB').innerHTML = S.list.slice(0, max).map((c, k) => `<div class="pli fz${k === S.idx ? ' on' : ''}" data-k="${k}"><span class="n">${k + 1}</span>${esc(c.name)}</div>`).join('');
    grid = [...$('#plB').children].map(e => [e]); setFocus(Math.min(S.idx, max - 1), 0);
  }
  function backHome() { token++; stopV(); $('#player').hidden = true; $('#home').hidden = false; renderHome(); }

  // ---------- tuşlar ----------
  const KEY = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 8: 'back', 27: 'back', 461: 'back', 10009: 'back', 166: 'back', 33: 'chup', 34: 'chdown', 427: 'chup', 428: 'chdown', 70: 'fav', 403: 'fav' };
  document.addEventListener('keydown', e => {
    const k = KEY[e.keyCode] || ({ ArrowLeft: 'left', ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', Enter: 'ok', Escape: 'back', Backspace: 'back', GoBack: 'back', BrowserBack: 'back', ChannelUp: 'chup', ChannelDown: 'chdown', ColorF0Red: 'fav' })[e.key];
    if (!k) return; e.preventDefault();
    const [r, c] = pos, rtl = I.RTL.includes(I.lang), L = rtl ? 'right' : 'left', R = rtl ? 'left' : 'right';
    if (S.mode === 'home' || S.mode === 'ovl') {
      if (k === 'up') setFocus(r - 1, S.mode === 'home' && r - 1 === 0 ? Math.min(c, 3) : c);
      else if (k === 'down') setFocus(r + 1, c);
      else if (k === L) setFocus(r, c - 1);
      else if (k === R) setFocus(r, c + 1);
      else if (k === 'ok') { if (S.mode === 'home') homeOK(); else S.ovlPick(S.ovlItems[+focusEl.dataset.k][1]); }
      else if (k === 'back' && S.mode === 'ovl') closeOvl();
    } else if (S.mode === 'play') {
      if (!S.sound && k === 'ok') { S.sound = true; v.muted = false; v.play().catch(() => {}); $('#tsound').hidden = true; return; }
      if (k === 'up' || k === 'chup') zap(-1);
      else if (k === 'down' || k === 'chdown') zap(1);
      else if (k === 'ok' || k === R || k === L) openPList();
      else if (k === 'fav') { const ch = S.list[S.idx]; if (S.fav.has(ch.id)) S.fav.delete(ch.id); else S.fav.add(ch.id); store.set('fav', [...S.fav]); showOSD(); }
      else if (k === 'back') backHome();
    } else if (S.mode === 'plist') {
      if (k === 'up') setFocus(r - 1, 0); else if (k === 'down') setFocus(r + 1, 0);
      else if (k === 'ok') { S.idx = +focusEl.dataset.k; $('#plist').classList.remove('on'); S.mode = 'play'; skips = 0; playIdx(); }
      else if (k === 'back' || k === L || k === R) { $('#plist').classList.remove('on'); S.mode = 'play'; showOSD(); }
    }
  });
  // fare/dokunma da çalışsın
  document.addEventListener('click', e => {
    const el = e.target.closest('.fz'); if (!el) { if (S.mode === 'play') showOSD(); return; }
    for (let r = 0; r < grid.length; r++) { const c = grid[r].indexOf(el); if (c >= 0) { setFocus(r, c); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); return; } }
  });

  const tick = () => { $('#clock').textContent = new Date().toLocaleTimeString(I.lang, { hour: '2-digit', minute: '2-digit' }); };
  setInterval(tick, 15000);
  I.onChange(() => { I.apply(); tick(); });

  // ---------- başlat ----------
  I.apply(); tick();
  load().then(() => {
    const saved = store.get('country', null);
    const region = (navigator.languages || [navigator.language]).map(l => normCC((String(l).split('-')[1] || '').toUpperCase())).find(r => S.countries.get(r)?.w);
    const byLang = { tr: 'TR', zh: 'CN', ru: 'RU', es: 'ES', fr: 'FR', pt: 'PT', de: 'DE', ja: 'JP', hi: 'IN', ar: 'SA', bn: 'BD', id: 'ID', vi: 'VN', ur: 'PK', th: 'TH', en: 'US' }[I.lang];
    S.country = [saved, region, byLang, 'US'].find(x => x && S.countries.get(x)?.w);
    renderHome();
  }).catch(e => { console.error(e); $('#rows').innerHTML = `<p style="padding:80px">${esc(t('catalogFail'))}</p>`; });
  window.LWTV = { S, zap, backHome };
})();
