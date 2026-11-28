/* LINEUP WORLD TV — giriş ekranı: döndürülebilir dünya küresi */
(() => {
  const WC = window.WC;
  const intro = document.getElementById('intro');
  const $ = id => document.getElementById(id);
  if (!WC || !window.d3 || !window.topojson) { intro.hidden = true; document.body.classList.remove('intro-open'); return; }

  const { state, esc } = WC;
  const I = window.I18N, t = I.t;
  const cv = $('globe'), ctx = cv.getContext('2d'), stars = $('stars'), sctx = stars.getContext('2d');
  const tip = $('gtip'), pick = $('pick');
  cv.setAttribute('aria-label', t('introHint'));
  const PALETTE = ['#22d8c6', '#2f8bff', '#6d5dfc', '#b05cff', '#ff5fa2', '#ff7a59', '#ffb547', '#ffd84d', '#45d483', '#38c6f4', '#f06bd0', '#8be05c'];
  const colorOf = c => PALETTE[[...c].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) % PALETTE.length];
  const count = c => WC.countOf(c);
  const loaded = () => state.channels.length > 0;

  let W = 0, H = 0, dpr = 1, R = 0, zoom = 1;
  let rot = [-30, -25, 0];      // başlangıç: Avrupa, Afrika, Türkiye görünür
  let features = [], dots = [], byCode = new Map();
  let hover = null, selected = null, auto = true, anim = null, vel = [0, 0];
  const proj = d3.geoOrthographic().clipAngle(90).precision(0.4);
  const path = d3.geoPath(proj, ctx);
  const grat = d3.geoGraticule10();

  // ---------- Açılış ----------
  const skip = () => location.hash.length > 1 && !location.hash.startsWith('#intro');
  function open() {
    intro.hidden = false; document.body.classList.add('intro-open');
    auto = !selected; resize(); loop();
  }
  function close() {
    intro.hidden = true; document.body.classList.remove('intro-open');
    closePick(true); tip.hidden = true;
  }
  $('skipIntro').onclick = () => close();
  $('globeBtn').onclick = () => { open(); scrollTo(0, 0); };

  // ---------- Veri ----------
  Promise.resolve(window.WC_GLOBE).then(g => {
    if (!g) return;
    features = topojson.feature(g.topo, g.topo.objects.countries).features.filter(f => f.id);
    for (const f of features) { f.color = colorOf(f.id); f.rgb = rgb(f.color); f.center = d3.geoCentroid(f); byCode.set(f.id, f); }
    dots = g.dots;
    for (const d of dots) if (!byCode.has(d.c)) byCode.set(d.c, { id: d.c, center: [d.lon, d.lat], dot: true });
  }).catch(() => {});
  const introSub = () => { const s = $('introSub'); s.removeAttribute('data-i18n'); s.textContent = loaded() ? t('introSub', { n: state.channels.length, c: [...state.countries.values()].filter(c => c.n).length }) : t('introHint'); };
  WC.ready.then(introSub);
  I.onChange(() => { introSub(); if (!pick.hidden && selected) openPick(selected); if (!sugg.hidden) suggest(); });

  // ---------- Çizim ----------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = intro.clientWidth; H = intro.clientHeight;
    for (const c of [cv, stars]) { c.width = W * dpr; c.height = H * dpr; }
    drawStars();
  }
  function drawStars() {
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.fillStyle = '#02040a'; sctx.fillRect(0, 0, W, H);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const n = Math.round(W * H / 2600);
    for (let i = 0; i < n; i++) {
      const r = rnd() < 0.08 ? 1.3 : 0.6 + rnd() * 0.5;
      sctx.globalAlpha = 0.25 + rnd() * 0.7;
      sctx.fillStyle = rnd() < 0.15 ? '#9ff7ea' : '#ffffff';
      sctx.beginPath(); sctx.arc(rnd() * W, rnd() * H, r, 0, 7); sctx.fill();
    }
    sctx.globalAlpha = 1;
    for (const [x, y, r, c] of [[0.15, 0.85, 0.55, 'rgba(34,216,198,.10)'], [0.9, 0.12, 0.5, 'rgba(109,93,252,.13)'], [0.75, 0.9, 0.4, 'rgba(47,139,255,.08)']]) {
      const g = sctx.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * Math.max(W, H));
      g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)'); sctx.fillStyle = g; sctx.fillRect(0, 0, W, H);
    }
    twinkles = Array.from({ length: Math.round(W * H / 22000) }, () => [rnd() * W, rnd() * H, rnd() * 6.28, 0.8 + rnd() * 1.2]);
  }
  let twinkles = [];
  function layout() {
    const mobile = W < 700;
    const base = mobile ? Math.min(W * 0.46, H * 0.3) : Math.min(W * 0.26, H * 0.39);
    R = base * zoom;
    const cx = mobile ? W / 2 : W * (pick.hidden ? 0.56 : 0.47);
    const cy = mobile ? H * (pick.hidden ? 0.6 : 0.4) : H * 0.54;
    proj.scale(R).translate([cx, cy]).rotate(rot);
  }
  // ışık yönü (ekran uzayında: sol üst, izleyiciye doğru)
  const LIGHT = (() => { const v = [-0.55, 0.5, 0.67], m = Math.hypot(...v); return v.map(x => x / m); })();
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lit = (base, b) => `rgb(${base.map(v => Math.round(Math.min(255, v * b + (b > 1 ? (b - 1) * 120 : 0)))).join(',')})`;
  function shadeAt(lonlat) {
    const [lo, la] = rotator(lonlat).map(v => v * Math.PI / 180);
    const x = Math.cos(la) * Math.sin(lo), y = Math.sin(la), z = Math.cos(la) * Math.cos(lo);
    const d = Math.max(0, x * LIGHT[0] + y * LIGHT[1] + z * LIGHT[2]);
    return 0.42 + 0.72 * d;
  }
  let rotator = d3.geoRotation(rot);
  const pulses = []; let nextPulse = 0;
  const circle = d3.geoCircle().precision(4);
  const TILT = -0.32; // yörünge eğimi (radyan)

  function orbit(cx, cy, front, now) {
    const rx = R * 1.42, ry = R * 0.34;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(TILT);
    const g = ctx.createLinearGradient(-rx, 0, rx, 0);
    g.addColorStop(0, 'rgba(34,216,198,0)'); g.addColorStop(0.25, 'rgba(34,216,198,.85)'); g.addColorStop(0.75, 'rgba(47,139,255,.85)'); g.addColorStop(1, 'rgba(109,93,252,0)');
    ctx.strokeStyle = g; ctx.lineWidth = front ? 2.6 : 1.4; ctx.globalAlpha = front ? 1 : 0.6;
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); ctx.stroke();
    // uydu
    const t = (now * 0.35) % (Math.PI * 2), sx = Math.cos(t) * rx, sy = Math.sin(t) * ry;
    if ((sy > 0) === front) {
      ctx.globalAlpha = 1;
      const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, 14);
      sg.addColorStop(0, 'rgba(200,255,250,.95)'); sg.addColorStop(0.3, 'rgba(34,216,198,.5)'); sg.addColorStop(1, 'rgba(34,216,198,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 14, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, 7); ctx.fill();
      // sinyal yayları
      ctx.strokeStyle = 'rgba(126,240,226,.7)'; ctx.lineWidth = 1.4;
      for (let i = 1; i <= 2; i++) { const k = ((now * 1.2 + i * 0.5) % 1); ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(sx, sy, 5 + k * 16, -2.4, -0.7); ctx.stroke(); }
    }
    ctx.restore();
  }

  function draw() {
    layout();
    rotator = d3.geoRotation(rot);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const now = performance.now() / 1000;
    for (const [x, y, ph, r] of twinkles) { ctx.globalAlpha = 0.45 + 0.55 * Math.sin(now * 1.6 + ph); ctx.fillStyle = '#d9fffa'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    const [cx, cy] = proj.translate();
    // dış atmosfer
    const glow = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.3);
    glow.addColorStop(0, 'rgba(70,180,255,.65)'); glow.addColorStop(0.18, 'rgba(34,216,198,.28)'); glow.addColorStop(0.5, 'rgba(60,90,255,.08)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 1.3, 0, 7); ctx.fill();
    orbit(cx, cy, false, now);
    // okyanus: aydınlık taraf turkuaz-mavi, gece tarafı lacivert
    const sea = ctx.createRadialGradient(cx - R * 0.42, cy - R * 0.45, R * 0.05, cx - R * 0.1, cy - R * 0.1, R * 1.15);
    sea.addColorStop(0, '#2a7fd0'); sea.addColorStop(0.3, '#12428f'); sea.addColorStop(0.7, '#08204f'); sea.addColorStop(1, '#020818');
    ctx.fillStyle = sea; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    ctx.beginPath(); path(grat); ctx.strokeStyle = 'rgba(150,210,255,.09)'; ctx.lineWidth = 0.8; ctx.stroke();
    // kıyı parıltısı
    ctx.beginPath(); for (const f of features) path(f);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(126,240,226,.10)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = 'rgba(126,240,226,.18)'; ctx.lineWidth = 3; ctx.stroke();
    // ülkeler, ışığa göre gölgeli
    const has = loaded();
    for (const f of features) {
      const n = count(f.id);
      ctx.beginPath(); path(f);
      if (f.id === hover && f.id !== selected) ctx.fillStyle = '#fff6c8';
      else ctx.fillStyle = lit(!has || n ? f.rgb : [52, 64, 94], shadeAt(f.center));
      ctx.fill();
    }
    ctx.beginPath(); for (const f of features) path(f);
    ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 0.55; ctx.stroke();
    // canlı yayın sinyal halkaları
    if (has && now > nextPulse && !selected) {
      const vis = features.filter(f => count(f.id) && d3.geoDistance(f.center, [-rot[0], -rot[1]]) < 1.1);
      if (vis.length) pulses.push({ c: vis[(Math.random() * vis.length) | 0].center, t0: now, dur: 2.4 });
      nextPulse = now + 0.55;
    }
    if (selected && byCode.get(selected) && (!pulses.length || pulses[pulses.length - 1].sel !== selected || now - pulses[pulses.length - 1].t0 > 0.8))
      pulses.push({ c: byCode.get(selected).center, t0: now, dur: 2.2, sel: selected });
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i], k = (now - p.t0) / p.dur;
      if (k >= 1) { pulses.splice(i, 1); continue; }
      ctx.beginPath(); path(circle.center(p.c).radius(0.6 + k * (p.sel ? 9 : 6))());
      ctx.strokeStyle = p.sel ? `rgba(255,255,255,${(1 - k) * 0.9})` : `rgba(126,240,226,${(1 - k) * 0.75})`;
      ctx.lineWidth = p.sel ? 2 : 1.4; ctx.stroke();
    }
    // seçili ülke
    if (selected && byCode.get(selected) && !byCode.get(selected).dot) {
      const pulse = 0.5 + 0.5 * Math.sin(now * 3);
      ctx.save(); ctx.shadowColor = '#7ef0e2'; ctx.shadowBlur = 16 + 12 * pulse;
      ctx.beginPath(); path(byCode.get(selected)); ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#22d8c6'; ctx.stroke(); ctx.restore();
    }
    // küçük ülkeler: parlayan noktalar
    const center = [-rot[0], -rot[1]];
    for (const d of dots) {
      if ((has && !count(d.c)) || d3.geoDistance([d.lon, d.lat], center) > 1.52) continue;
      const [x, y] = proj([d.lon, d.lat]);
      const on = d.c === selected, hv = d.c === hover;
      ctx.beginPath(); ctx.arc(x, y, on || hv ? 5.5 : 3.2, 0, 7);
      ctx.fillStyle = on ? '#fff' : hv ? '#fff6c8' : lit(rgb(colorOf(d.c)), shadeAt([d.lon, d.lat])); ctx.fill();
      ctx.lineWidth = on ? 2 : 1; ctx.strokeStyle = on ? '#22d8c6' : 'rgba(255,255,255,.55)'; ctx.stroke();
    }
    // parlaklık, gece tarafı ve kenar (fresnel)
    const shine = ctx.createRadialGradient(cx - R * 0.48, cy - R * 0.52, 0, cx - R * 0.48, cy - R * 0.52, R * 0.9);
    shine.addColorStop(0, 'rgba(255,255,255,.28)'); shine.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shine; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    const night = ctx.createLinearGradient(cx - R * 0.6, cy - R * 0.6, cx + R, cy + R);
    night.addColorStop(0.5, 'rgba(2,6,24,0)'); night.addColorStop(1, 'rgba(2,6,24,.55)');
    ctx.fillStyle = night; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    const rim = ctx.createRadialGradient(cx, cy, R * 0.82, cx, cy, R);
    rim.addColorStop(0, 'rgba(120,210,255,0)'); rim.addColorStop(1, 'rgba(140,225,255,.45)');
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.strokeStyle = 'rgba(190,240,255,.75)'; ctx.lineWidth = 1.2; ctx.stroke();
    orbit(cx, cy, true, now);
  }
  let raf = 0;
  function loop() {
    cancelAnimationFrame(raf);
    const tick = t => {
      if (intro.hidden) return;
      if (anim) {
        const k = Math.min(1, (t - anim.t0) / anim.ms), e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
        rot = anim.ip(e); zoom = anim.z0 + (anim.z1 - anim.z0) * e;
        if (k >= 1) anim = null;
      } else if (!drag) {
        if (Math.abs(vel[0]) + Math.abs(vel[1]) > 0.02) { rot[0] += vel[0]; rot[1] = clampLat(rot[1] + vel[1]); vel = vel.map(v => v * 0.93); }
        else if (auto) rot[0] += 0.12;
      }
      draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }
  const clampLat = v => Math.max(-75, Math.min(75, v));

  // ---------- Ülke bulma ----------
  function at(x, y) {
    const [cx, cy] = proj.translate();
    if (Math.hypot(x - cx, y - cy) > R) return null;
    const center = [-rot[0], -rot[1]];
    for (const d of dots) {
      if ((loaded() && !count(d.c)) || d3.geoDistance([d.lon, d.lat], center) > 1.52) continue;
      const [px, py] = proj([d.lon, d.lat]);
      if (Math.hypot(px - x, py - y) < 10) return d.c;
    }
    const p = proj.invert([x, y]); if (!p) return null;
    for (const f of features) if (d3.geoContains(f, p)) return f.id;
    return null;
  }
  function flyTo(code, ms = 1000) {
    const f = byCode.get(code); if (!f) return;
    const target = [-f.center[0], -f.center[1] * 0.85, 0];
    const start = rot.slice(); start[0] = target[0] + ((start[0] - target[0] + 540) % 360) - 180; // kısa yoldan dön
    anim = { t0: performance.now(), ms, ip: e => start.map((v, i) => v + (target[i] - v) * e), z0: zoom, z1: f.dot ? Math.max(zoom, 1.6) : zoom };
  }

  // ---------- Seçim kartı ----------
  function openPick(code) {
    selected = code; auto = false; tip.hidden = true;
    const n = count(code);
    $('pFlag').innerHTML = WC.flagImg(code, 'flg-lg');
    $('pName').textContent = WC.countryLabel(code) || code;
    pick.hidden = false;
    if (!loaded()) {
      $('pCount').textContent = t('loading');
      $('pChips').innerHTML = `<p class="empty">${esc(t('wait'))}</p>`;
      $('pAll').hidden = true;
      WC.ready.then(() => { if (selected === code && !pick.hidden) openPick(code); });
      return;
    }
    const list = WC.featuredFor(code, 60).filter(c => !state.onlyWorking || WC.working(c)).slice(0, 12);
    $('pCount').textContent = n ? t('liveN', { n }) : t('noneHere');
    $('pChips').innerHTML = list.length ? list.slice(0, 12).map(c => {
      const ini = esc(c.name.slice(0, 2).toUpperCase());
      const fav = WC.isFav(c.id);
      return `<div class="pc"><button class="pcm" data-id="${esc(c.id)}"><span class="pl">${c.logo ? `<img src="${esc(c.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith('${ini}')">` : ini}</span><span class="nm">${esc(c.name)}</span><span class="play">${esc(t('watch'))}</span></button><button class="pstar${fav ? ' on' : ''}" data-fav="${esc(c.id)}" aria-pressed="${fav}" aria-label="${esc(fav ? t('inFav') : t('addFav'))}" title="${esc(fav ? t('inFav') : t('addFav'))}">${fav ? '★' : '☆'}</button></div>`;
    }).join('') : `<p class="empty">${esc(t('pickOther'))}</p>`;
    $('pAll').hidden = !n;
    $('pAll').textContent = n > 12 ? t('seeAll', { n }) : t('openList');
  }
  function closePick(keep) {
    pick.hidden = true; if (!keep) { selected = null; auto = true; }
  }
  $('pClose').onclick = () => closePick();
  $('pChips').addEventListener('click', e => {
    const s = e.target.closest('.pstar');
    if (s) { const on = WC.toggleFav(s.dataset.fav); s.classList.toggle('on', on); s.textContent = on ? '★' : '☆'; s.setAttribute('aria-pressed', on); s.title = on ? t('inFav') : t('addFav'); return; }
    const b = e.target.closest('.pcm'); if (!b) return;
    const code = selected; close();
    WC.selectCountry(code); WC.play(state.byId.get(b.dataset.id)); scrollTo(0, 0);
  });
  $('pAll').onclick = () => { const code = selected; close(); WC.selectCountry(code, true); };
  function choose(code) { openPick(code); flyTo(code); }

  // ---------- Etkileşim ----------
  const ptrs = new Map(); let drag = null, pinch = null;
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, pos(e));
    anim = null; vel = [0, 0];
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: zoom }; drag = null; return; }
    drag = { p: pos(e), last: pos(e), moved: false, t: performance.now() };
  });
  cv.addEventListener('pointermove', e => {
    const p = pos(e);
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, p);
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      zoom = Math.max(0.7, Math.min(4, pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d)); return;
    }
    if (drag) {
      const dx = p[0] - drag.last[0], dy = p[1] - drag.last[1];
      if (!drag.moved && Math.hypot(p[0] - drag.p[0], p[1] - drag.p[1]) > 5) { drag.moved = true; cv.classList.add('drag'); tip.hidden = true; auto = false; }
      if (drag.moved) {
        const k = 90 / R;
        rot[0] += dx * k; rot[1] = clampLat(rot[1] - dy * k);
        vel = [dx * k, -dy * k]; drag.last = p;
      }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const c = at(p[0], p[1]);
    const ok = c && (!loaded() || count(c));
    hover = ok ? c : null; cv.classList.toggle('hot', !!ok);
    if (ok) {
      tip.innerHTML = `${WC.flagImg(c)} ${esc(WC.countryLabel(c) || c)}<small>${loaded() ? esc(t('nCh', { n: count(c) })) : ''}</small>`;
      tip.style.left = Math.min(Math.max(p[0], 80), W - 80) + 'px'; tip.style.top = p[1] + 'px'; tip.hidden = false;
    } else tip.hidden = true;
  });
  const up = e => {
    ptrs.delete(e.pointerId);
    if (pinch) { if (ptrs.size < 2) pinch = null; return; }
    if (drag && !drag.moved) {
      const [x, y] = pos(e), c = at(x, y);
      if (c && (!loaded() || count(c))) choose(c);
      else if (!c && !pick.hidden && W >= 700) closePick();
    }
    if (drag && performance.now() - drag.t > 0 && drag.moved && Math.abs(vel[0]) + Math.abs(vel[1]) < 0.05) vel = [0, 0];
    drag = null; cv.classList.remove('drag');
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { ptrs.delete(e.pointerId); drag = null; pinch = null; cv.classList.remove('drag'); });
  cv.addEventListener('pointerleave', () => { if (!drag) { hover = null; tip.hidden = true; } });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(0.7, Math.min(4, zoom * (e.deltaY < 0 ? 1.12 : 0.89))); }, { passive: false });
  $('gIn').onclick = () => { zoom = Math.min(4, zoom * 1.3); };
  $('gOut').onclick = () => { zoom = Math.max(0.7, zoom / 1.3); };
  window.addEventListener('resize', () => { if (!intro.hidden) resize(); });
  document.addEventListener('keydown', e => {
    if (intro.hidden) return;
    if (e.key === 'Escape') { if (!pick.hidden) closePick(); else close(); }
    if (e.target.tagName === 'INPUT') return;
    const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] }[e.key];
    if (step) { e.preventDefault(); auto = false; rot[0] -= step[0]; rot[1] = clampLat(rot[1] + step[1]); }
  });

  // ---------- Ülke arama ----------
  const iq = $('iq'), sugg = $('isugg'); let sIdx = 0, sList = [];
  function suggest() {
    const q = iq.value.trim().toLocaleLowerCase(I.lang);
    if (!q) { sugg.hidden = true; return; }
    sList = [...state.countries.values()].filter(c => (!loaded() || WC.countOf(c.code)) && WC.countryMatches(c.code, q))
      .sort((a, b) => (WC.countryRank(a.code, q) - WC.countryRank(b.code, q)) || WC.countryLabel(a.code).length - WC.countryLabel(b.code).length).slice(0, 7);
    sIdx = 0;
    sugg.innerHTML = sList.length ? sList.map((c, i) => `<button data-c="${esc(c.code)}" class="${i === 0 ? 'on' : ''}"><span>${WC.flagImg(c.code)}</span>${esc(WC.countryLabel(c.code))}<small>${esc(t('nCh', { n: WC.countOf(c.code) }))}</small></button>`).join('')
      : `<button disabled>${esc(loaded() ? t('notFound') : t('loading'))}</button>`;
    sugg.hidden = false;
  }
  function pickSugg(code) { iq.value = ''; sugg.hidden = true; iq.blur(); choose(code); }
  iq.addEventListener('input', suggest);
  iq.addEventListener('keydown', e => {
    if (sugg.hidden || !sList.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sIdx = (sIdx + (e.key === 'ArrowDown' ? 1 : -1) + sList.length) % sList.length; [...sugg.children].forEach((b, i) => b.classList.toggle('on', i === sIdx)); }
    if (e.key === 'Enter') { e.preventDefault(); pickSugg(sList[sIdx].code); }
  });
  sugg.addEventListener('click', e => { const b = e.target.closest('button[data-c]'); if (b) pickSugg(b.dataset.c); });
  iq.addEventListener('blur', () => setTimeout(() => { sugg.hidden = true; }, 150));

  // ---------- Başlat ----------
  if (skip()) close(); else open();
})();
