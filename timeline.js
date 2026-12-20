/* Piano Timeline (homepage first screen): every project as a key on a 2015–2026 axis; keys open into cards under the
   pointer, a card opens the detail sheet. Data comes from the build (#tl-data, scripts/build.mjs timelineData). */
(() => {
  'use strict';
  const DATA_EL = document.getElementById('tl-data');
  if (!DATA_EL) return;
  const DATA = JSON.parse(DATA_EL.textContent);
  const P = DATA.projects, BANDS = DATA.bands, UI = DATA.ui || {}, ICONS = DATA.iconBase || 'assets/timeline/';
  const pr = new Intl.PluralRules(document.documentElement.lang || 'en');
  const inYear = (n, y) => `${n} ${(UI.projects || {})[pr.select(n)] || (UI.projects || {}).other || 'projects'} ${UI.in || 'in'} ${y}`;
  const isExternal = u => /^https?:/i.test(u) && !u.startsWith(location.origin);
  const TONE = { blue: '#6aa7ff', magenta: '#fe3cc6', violet: '#8759f2', lime: '#d9ff29', cream: '#f1e4c8' };
  const ACID = '#d9ff29';
  const tone = t => TONE[t] || TONE.blue;
  const YEARS = Array.from({ length: 12 }, (_, i) => 2015 + i);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A phone in landscape still uses the swipeable timeline.
  const mobileMQ = matchMedia('(max-width: 819px), (hover: none) and (pointer: coarse)');
  const $ = id => document.getElementById('tl-' + id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hex = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16));
  const mixHex = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, k) => Math.round(v + (B[k] - v) * t)).join(',')})`; };
  const easeOut = t => 1 - Math.pow(1 - t, 3);

  // Critically damped spring, exact step: starts gently, settles without overshoot.
  // All keys share one stiffness, so the sum of their widths keeps matching the axis length.
  function spring(A, V, i, target, omega, dt, eps) {
    const d = A[i] - target, e = Math.exp(-omega * dt), c = (V[i] + omega * d) * dt;
    A[i] = target + (d + c) * e;
    V[i] = (V[i] - omega * c) * e;
    return Math.abs(A[i] - target) > eps || Math.abs(V[i]) > eps * 4;
  }

  function glyphHTML(p) {
    const longest = Math.max(3, ...String(p.glyph).split(/[\s/]+/).map(w => w.length));
    return `<span class="face-glyph" style="--gk:${(0.8 / longest).toFixed(4)}">${esc(p.glyph).split(/\s*\/\s*/).map(s => `<span>${s}</span>`).join('')}</span>`;
  }
  const artHTML = p => p.banner
    ? `<img class="face-img${p.bannerFit === 'portrait' ? ' portrait' : ''}" src="${esc(p.banner)}" alt="" decoding="async">`
    : glyphHTML(p);
  const textHTML = p => `<span class="face-eyebrow">${esc(p.eyebrow)}</span><span class="face-title">${esc(p.title)}</span>`;
  const faceHTML = (p, withText) => {
    const kind = p.bannerFit === 'landscape' ? ' landscape' : p.banner ? ' has-img' : '';
    return `<span class="face${kind}">${artHTML(p)}<span class="face-shade"></span>${withText ? textHTML(p) : ''}</span>`;
  };
  const spineText = p => String(p.glyph || p.catLabel).replace(/\s*\/\s*/g, ' / ').trim();
  // Year labels are monospace digits: one measured advance (letter-spacing included) gives the width of '2024' and '’24'.
  const yearAdvance = el => { const t = el.textContent; el.textContent = '0000'; const a = el.offsetWidth / 4; el.textContent = t; return a; };
  // The year thresholds stay as designed; a label that would run into an earlier one gives way, and the focused year never does.
  function fitYears(list, adv, off) {
    const taken = [], box = (it, sc) => [it.x0 + off, it.x0 + off + it.label.length * adv * sc + 2];
    const hit = ([l, r]) => taken.some(([L, R]) => l < R && L < r);
    for (const it of list) if (it.label && it.focus) taken.push(box(it, it.sc));
    for (const it of list) { if (!it.label || it.focus) continue; const b = box(it, 1); if (hit(b)) it.label = ''; else taken.push(b); }
    return list;
  }

  // Career periods (content/career.json) sit under the axis, one lane per row; a period opens the same sheet as a project.
  const LANES = DATA.lanes || 1;
  function bandButton(bd, label) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'band' + (bd.ongoing ? ' ongoing' : '');
    b.style.setProperty('--tone', tone(bd.tone));
    b.style.setProperty('--lane', bd.lane || 0);
    if (bd.lang) b.lang = bd.lang;
    b.textContent = label;
    b.title = bd.band;
    b.addEventListener('click', () => Sheet.openBand(bd, b));
    return b;
  }

  function buildItems() {
    const out = [];
    for (const y of YEARS) {
      const ps = P.map((p, i) => [p, i]).filter(([p]) => p.yearAnchor === y);
      if (!ps.length) out.push({ kind: 'gap', year: y });
      else for (const [p, i] of ps) out.push({ kind: 'key', year: y, p, pi: i });
    }
    return out;
  }
  function yearRanges(items) {
    const r = {};
    items.forEach((it, i) => { if (!r[it.year]) r[it.year] = [i, i]; else r[it.year][1] = i; });
    return r;
  }

  // Dock-style lens: keys near px widen and grow; each side of the focus gives up half of the extra width,
  // so the focused key stays under the pointer and the axis length never changes.
  function lensTargets(items, W, px, active, Q, T) {
    const n = items.length;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const it = items[i];
      let g = 0;
      if (active && it.kind === 'key') { const d = (it.c0 - px) / Q.sigma; g = Math.exp(-0.5 * d * d); if (g < 0.003) g = 0; }
      const t = T[i];
      t.g = g;
      t.w = it.w0 * (it.kind === 'key' ? 1 + Q.K * g : 1);
      sum += t.w;
    }
    const E = sum - W;
    if (E > 0.01) {
      let capL = 0, capR = 0;
      for (let i = 0; i < n; i++) {
        const min = items[i].kind === 'gap' ? Q.minGap : Q.minKey;
        const cap = Math.max(0, T[i].w - min) * (1 - T[i].g);
        T[i].cap = cap;
        if (items[i].c0 < px) capL += cap; else capR += cap;
      }
      let CL = E / 2, CR = E / 2;
      if (CL > capL) { CR += CL - capL; CL = capL; }
      if (CR > capR) { CL = Math.min(capL, CL + CR - capR); CR = capR; }
      let s2 = 0;
      for (let i = 0; i < n; i++) {
        const t = T[i];
        if (t.cap) t.w -= items[i].c0 < px ? (capL ? CL * t.cap / capL : 0) : (capR ? CR * t.cap / capR : 0);
        s2 += t.w;
      }
      const f = W / s2;
      for (let i = 0; i < n; i++) T[i].w *= f;
    }
    for (let i = 0; i < n; i++) {
      const it = items[i], t = T[i];
      t.h = it.kind === 'key' ? Q.h0 * (active ? 1 - Q.shrink * (1 - t.g) : 1) + (Q.hMax - Q.h0) * t.g : 0;
      t.ry = active ? (it.c0 < px ? 1 : -1) * Q.fan * (1 - t.g) : Q.rest;
      t.z = Q.lift * t.g;
    }
    return T;
  }

  function drawTicks(ctx, W, H, X, Wd, ranges, lensX, active, reveal, big, under) {
    ctx.clearRect(0, 0, W, H);
    if (under) under(ctx);
    ctx.fillStyle = '#2a2732';
    ctx.fillRect(0, 0, reveal, 1);
    if (active && lensX > -1) {
      const g = ctx.createLinearGradient(lensX - 160, 0, lensX + 160, 0);
      g.addColorStop(0, 'rgba(217,255,41,0)'); g.addColorStop(.5, 'rgba(217,255,41,.85)'); g.addColorStop(1, 'rgba(217,255,41,0)');
      ctx.fillStyle = g; ctx.fillRect(lensX - 160, 0, 320, 1);
    }
    const reach = big ? 80 : 30;
    for (const y of YEARS) {
      const [a, b] = ranges[y];
      const x0 = X[a], span = X[b] + Wd[b] - x0;
      for (let m = 0; m < 12; m++) {
        const x = x0 + span * m / 12;
        if (x > reveal) return;
        let h = m === 0 ? (big ? 17 : 12) : m % 3 === 0 ? (big ? 8 : 6) : (big ? 5 : 3);
        const near = active ? Math.exp(-0.5 * Math.pow((x - lensX) / reach, 2)) : 0;
        h *= 1 + near * 1.5;
        ctx.fillStyle = near < .01 ? (m === 0 ? '#5d5a68' : '#33303b') : m === 0 ? mixHex('#5d5a68', ACID, near) : mixHex('#33303b', ACID, near * .85);
        ctx.fillRect(Math.round(x), 1, 1, h);
      }
    }
    if (reveal >= W - 1) { ctx.fillStyle = ACID; ctx.beginPath(); ctx.arc(W - 3, 1.5, 3, 0, Math.PI * 2); ctx.fill(); }
  }

  /* ---------------- Desktop: the piano ---------------- */
  function createDesktop() {
    const stage = $('stage'), keysEl = $('keys'), amb = $('ambient');
    const canvas = $('ticks'), ctx = canvas.getContext('2d');
    const yearsEl = $('years'), bandsEl = $('bands'), hud = $('hud'), hudYear = $('hudYear'), hudMeta = $('hudMeta');
    const items = buildItems(), n = items.length, ranges = yearRanges(items);
    const X = new Float64Array(n), Wd = new Float64Array(n), VW = new Float64Array(n), Hd = new Float64Array(n), VH = new Float64Array(n);
    const G = new Float64Array(n), VG = new Float64Array(n), RY = new Float64Array(n), VRY = new Float64Array(n);
    const F = new Float64Array(2), VF = new Float64Array(2); // [0] lens position, [1] tilt of the focused card
    const T = items.map(() => ({ g: 0, w: 0, h: 0, ry: 0, z: 0, cap: 0 }));
    const last = items.map(() => ({ x: -1e9, w: -1e9, h: -1e9, g: -1, ry: -1e9, rx: -1e9, side: 9, sw: -1, cls: -1, zi: '' }));
    const st = { active: false, hover: false, ptrX: 0, pageY: 0, W: 0, left: 0, bottomPage: 0, running: false, lastT: 0, t0: 0,
      intro: reduce ? 1 : 0, Q: null, inited: false, hudI: -1, hudOn: null, hudRight: null, sheenI: -1, amb: '', ambO: '', faceW: 232, ys: {}, bs: [] };
    const yearCount = {}, keyIndexOfProject = {};
    const sheen = document.createElement('span');
    sheen.className = 'sheen';
    // The ambient light is a tiny canvas stretched by CSS: changing its tint redraws 160×160 pixels instead of a 900×620 gradient.
    const actx = amb.getContext('2d');
    const AC0 = hex('#8759f2'), AC = Float64Array.from(AC0), acLast = [-1, -1, -1];
    function drawAmbient() {
      const r = Math.round(AC[0]), g = Math.round(AC[1]), b = Math.round(AC[2]);
      if (r === acLast[0] && g === acLast[1] && b === acLast[2]) return;
      acLast[0] = r; acLast[1] = g; acLast[2] = b;
      actx.clearRect(0, 0, 160, 160);
      const gr = actx.createRadialGradient(80, 80, 0, 80, 80, 80);
      gr.addColorStop(0, `rgba(${r},${g},${b},0.24)`);
      gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      actx.fillStyle = gr;
      actx.fillRect(0, 0, 160, 160);
    }
    // The floor light under every key, drawn into the axis canvas from one small sprite per tone.
    const floorSprites = {};
    function floorSprite(rgb) {
      const k = rgb.join(',');
      if (floorSprites[k]) return floorSprites[k];
      const c = document.createElement('canvas'); c.width = 128; c.height = 44;
      const x = c.getContext('2d');
      x.setTransform(128 / 88, 0, 0, 1, 0, 0);          // circle → ellipse 64 × 44 centred on the top edge
      const gr = x.createRadialGradient(44, 0, 0, 44, 0, 44);
      gr.addColorStop(0, `rgba(${k},0.55)`); gr.addColorStop(0.72, `rgba(${k},0)`); gr.addColorStop(1, `rgba(${k},0)`);
      x.fillStyle = gr; x.fillRect(0, 0, 88, 44);
      return (floorSprites[k] = c);
    }
    function drawFloors(c) {
      const fade = easeOut(st.intro);
      for (let i = 0; i < n; i++) {
        const it = items[i];
        if (it.kind !== 'key') continue;
        const w = Wd[i], g = clamp(G[i], 0, 1);
        c.globalAlpha = (0.08 + 0.92 * g) * fade;
        c.drawImage(floorSprite(it.rgb), X[i] + w / 2 - 0.9 * w, 0, 1.8 * w, 44);
      }
      c.globalAlpha = 1;
    }

    items.forEach((it, i) => {
      if (it.kind === 'gap') return;
      const p = it.p;
      yearCount[it.year] = (yearCount[it.year] || 0) + 1;
      keyIndexOfProject[it.pi] = i;
      it.rgb = hex(tone(p.tone));
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'key';
      b.style.setProperty('--tone', tone(p.tone));
      b.style.setProperty('--delay', (reduce ? 0 : 160 + i * 11) + 'ms');
      b.setAttribute('aria-label', `${p.title}, ${p.yearLabel}. ${p.eyebrow}. ${UI.open || 'Open details'}`);
      b.innerHTML = `<span class="kbody"><span class="side"></span><span class="glow"></span><span class="win">${faceHTML(p, false)}` +
        `<span class="ftext">${textHTML(p)}</span><span class="veil"></span><span class="tline"></span><span class="spine">${esc(spineText(p))}</span>` +
        `<img class="kicon" src="${ICONS}i-${esc(p.category)}.webp" alt="" decoding="async"></span></span>`;
      Object.assign(it, { el: b, body: b.querySelector('.kbody'), win: b.querySelector('.win'), side: b.querySelector('.side'),
        veil: b.querySelector('.veil'), tline: b.querySelector('.tline'), spine: b.querySelector('.spine'),
        eb: b.querySelector('.ftext .face-eyebrow'), ti: b.querySelector('.ftext .face-title'),
        glow: b.querySelector('.glow'), icon: b.querySelector('.kicon') });
      b.addEventListener('click', () => Sheet.open(it.pi, it.win));
      b.addEventListener('focus', () => { st.active = true; if (!st.hover) st.ptrX = it.c0; kick(); });
      b.addEventListener('keydown', e => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const keys = items.filter(k => k.kind === 'key');
        const at = keys.indexOf(it);
        const next = e.key === 'Home' ? 0 : e.key === 'End' ? keys.length - 1 : clamp(at + (e.key === 'ArrowRight' ? 1 : -1), 0, keys.length - 1);
        keys[next].el.focus();
      });
      keysEl.appendChild(b);
    });
    keysEl.addEventListener('focusout', e => { if (!keysEl.contains(e.relatedTarget) && !st.hover) { st.active = false; kick(); } });

    const yearEls = {};
    for (const y of YEARS) { const s = document.createElement('span'); s.className = 'yr'; s.textContent = y; yearsEl.appendChild(s); yearEls[y] = s; }
    bandsEl.style.setProperty('--lanes', LANES);
    const bandEls = BANDS.map(bd => {
      const b = bandButton(bd, bd.band);
      bandsEl.appendChild(b);
      // Only a period flagged in content/career.json (the college years) also gets the floating icon in the empty years.
      let pm = null;
      if (bd.period) {
        pm = document.createElement('button');
        pm.type = 'button'; pm.className = 'period';
        if (bd.lang) pm.lang = bd.lang;
        pm.setAttribute('aria-label', `${bd.title}, ${bd.yearLabel}. ${UI.open || 'Open details'}`);
        pm.innerHTML = `<img class="period-icon" src="${ICONS}i-${esc(bd.category)}.webp" alt="" decoding="async"><span class="period-label"><b>${esc(bd.yearLabel)}</b>${esc(bd.short)}</span>`;
        pm.addEventListener('click', () => Sheet.openBand(bd, pm.querySelector('.period-icon')));
        keysEl.appendChild(pm);
      }
      return { bd, el: b, pm, x: -1e9, w: -1e9, px: -1e9, s: -1e9, fullW: 0, shortW: 0, label: null };
    });

    const visible = () => !mobileMQ.matches;
    function measure() {
      if (!visible()) return;
      const big = innerWidth >= 1280 && innerHeight >= 860;  // short laptop screens get the compact keys, so the axis stays on the first screen
      const faceW = big ? 232 : 204, faceH = big ? 372 : 304, h0 = big ? 276 : 236, gapW0 = big ? 46 : 36;
      st.faceW = faceW;
      document.documentElement.style.setProperty('--face-w', faceW + 'px');
      document.documentElement.style.setProperty('--face-h', faceH + 'px');
      const r = keysEl.getBoundingClientRect();
      st.W = r.width; st.left = r.left; st.bottomPage = r.bottom + window.scrollY;
      const nGaps = items.filter(i => i.kind === 'gap').length;
      const keyW0 = (st.W - nGaps * gapW0) / (n - nGaps);
      let x = 0;
      for (const it of items) { it.w0 = it.kind === 'gap' ? gapW0 : keyW0; it.c0 = x + it.w0 / 2; x += it.w0; }
      st.Q = { h0, hMax: faceH, K: Math.max(1, faceW / keyW0 - 1), sigma: keyW0 * 1.35, minKey: 3, minGap: 18, shrink: .1,
        fan: reduce ? 0 : 32, rest: reduce ? 0 : -22, lift: 0 };
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(st.W * dpr); canvas.height = Math.round(38 * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!st.inited) {
        lensTargets(items, st.W, 0, false, st.Q, T);
        let xx = 0;
        for (let i = 0; i < n; i++) { Wd[i] = T[i].w; Hd[i] = T[i].h; RY[i] = T[i].ry; X[i] = xx; xx += Wd[i]; }
        st.inited = true;
      }
      // Full label of each period when it fits its span, the short one otherwise (widths change with the font and the screen).
      for (const B of bandEls) {
        const el = B.el, w = el.style.width;
        el.style.width = 'auto';
        el.textContent = B.bd.band; B.fullW = el.offsetWidth;
        el.textContent = B.bd.bandShort || B.bd.short; B.shortW = el.offsetWidth;
        el.style.width = w; el.textContent = B.label || B.bd.band;
      }
      st.yrAdv = yearAdvance(yearEls[YEARS[0]]);
      // a spine label shows only in a key wide enough for its glyph box (1.34 em of the 12 px mono; under 1 px may overhang each side)
      const sp = items.find(it => it.spine);
      st.spineMin = sp ? parseFloat(getComputedStyle(sp.spine).fontSize) * 1.34 - 1.6 : 0;
      kick();
    }

    function frame(now) {
      if (!visible()) { st.running = false; return; }
      const dt = st.lastT ? Math.min(0.05, (now - st.lastT) / 1000) : 1 / 60;
      st.lastT = now;
      if (!st.t0) st.t0 = now;
      st.intro = reduce ? 1 : clamp((now - st.t0) / 1150, 0, 1);
      let moving = st.intro < 1;
      if (reduce) { F[0] = st.ptrX; VF[0] = 0; } else if (spring(F, VF, 0, st.ptrX, 12, dt, 0.05)) moving = true;
      lensTargets(items, st.W, F[0], st.active, st.Q, T);
      let x = 0, fi = -1, fg = 0;
      for (let i = 0; i < n; i++) {
        const t = T[i];
        if (reduce) { Wd[i] = t.w; Hd[i] = t.h; G[i] = t.g; RY[i] = t.ry; }
        else {
          if (spring(Wd, VW, i, t.w, 9, dt, 0.03)) moving = true;
          if (spring(Hd, VH, i, t.h, 9, dt, 0.03)) moving = true;
          if (spring(G, VG, i, t.g, 9, dt, 0.0015)) moving = true;
          if (spring(RY, VRY, i, t.ry, 6.5, dt, 0.02)) moving = true;
        }
        X[i] = x; x += Wd[i];
        if (items[i].kind === 'key' && G[i] > fg) { fg = G[i]; fi = i; }
      }
      let rxT = 0;
      if (fi >= 0 && st.hover) rxT = (0.5 - clamp((st.pageY - (st.bottomPage - Hd[fi])) / Hd[fi], 0, 1)) * 12;
      if (reduce) F[1] = 0; else if (spring(F, VF, 1, rxT, 9, dt, 0.02)) moving = true;
      // the ambient light drifts to the focused card's tone instead of switching
      const trgb = fi >= 0 ? items[fi].rgb : AC0, ka = reduce ? 1 : 1 - Math.exp(-dt * 6);
      for (let c = 0; c < 3; c++) { AC[c] += (trgb[c] - AC[c]) * ka; if (Math.abs(trgb[c] - AC[c]) > 0.5) moving = true; }
      render(fi, clamp(fg, 0, 1));
      if (moving) requestAnimationFrame(frame); else { st.running = false; st.lastT = 0; }
    }
    function kick() { if (!st.running && visible() && st.Q) { st.running = true; st.lastT = 0; requestAnimationFrame(frame); } }

    function render(fi, fg) {
      const fw = st.faceW, fh = st.Q.hMax;
      const swing = reduce ? 0 : clamp(VF[0] * 0.012, -12, 12);
      for (let i = 0; i < n; i++) {
        const it = items[i];
        if (it.kind === 'gap') continue;
        const L = last[i], el = it.el;
        const x = X[i], w = Wd[i], h = Hd[i], g = clamp(G[i], 0, 1);
        // a tenth of a pixel is below what the screen can show; skipping smaller steps ends the springs' tails early
        let sized = false;
        if (Math.abs(x - L.x) > 0.1) { el.style.left = x.toFixed(2) + 'px'; L.x = x; }
        if (Math.abs(w - L.w) > 0.1) { el.style.width = w.toFixed(2) + 'px'; L.w = w; sized = true; }
        if (Math.abs(h - L.h) > 0.1) { el.style.height = h.toFixed(2) + 'px'; L.h = h; sized = true; }
        const sv = w >= st.spineMin;
        if (sv !== L.sv) { it.spine.style.visibility = sv ? '' : 'hidden'; L.sv = sv; }
        const cls = (g > 0.02 ? 1 : 0) | (g > 0.3 ? 2 : 0);
        const lit = cls & 1;
        let fresh = false;
        if (cls !== L.cls) {
          if ((cls & 1) !== (L.cls & 1)) fresh = true;
          el.classList.toggle('near', !!lit); el.classList.toggle('wide', !!(cls & 2));
          L.cls = cls;
        }
        const zi = lit ? String(20 + Math.round(g * 60)) : '10';
        if (zi !== L.zi) { el.style.zIndex = zi; L.zi = zi; }
        if (Math.abs(g - L.g) > 0.0015 || fresh || (sized && (cls & 2))) {
          // the approved curves: the veil lifts, the label fades out early, eyebrow and title fade in late
          it.veil.style.opacity = (0.5 - 0.5 * g).toFixed(3);
          it.tline.style.opacity = (0.3 + 0.7 * g).toFixed(3);
          it.spine.style.opacity = clamp(1 - g * 2.4, 0, 1).toFixed(3);
          if (cls & 2) {
            // A neighbouring key can still be narrower than the title block.
            const room = clamp((w - 160) / 28, 0, 1);
            it.eb.style.opacity = clamp((g - 0.6) * 3.4, 0, room).toFixed(3);
            it.ti.style.opacity = clamp((g - 0.68) * 4, 0, room).toFixed(3);
          }
          if (lit) {
            it.glow.style.opacity = Math.pow(g, 1.3).toFixed(3);
            it.icon.style.opacity = clamp((g - 0.3) * 2.4, 0, 1).toFixed(3);
            it.icon.style.transform = `scale(${(0.25 + 0.75 * g).toFixed(3)})`;
          }
          L.g = g;
        }
        if (sized) it.tline.style.transform = `scaleX(${(w / fw).toFixed(4)})`;
        if (lit && (sized || fresh)) it.glow.style.transform = `scale(${(w / fw).toFixed(4)},${(h / fh).toFixed(4)})`;
        let ry = RY[i], rx = 0;
        if (i === fi) { ry += swing * g; rx = F[1] * g; }
        if (Math.abs(ry - L.ry) > 0.02 || Math.abs(rx - L.rx) > 0.02) {
          it.body.style.transform = `rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`;
          // The side panel is 16px deep. On the turned, flattened body that is 16·tan(angle), which lands at 16·sin(angle) on screen;
          // it shows on the side that turns towards the viewer.
          const side = ry > 0.05 ? 1 : ry < -0.05 ? -1 : 0;
          const sw = side ? 16 * Math.tan(Math.min(Math.abs(ry), 75) * Math.PI / 180) : 0;
          if (side !== L.side) { it.side.classList.toggle('l', side > 0); L.side = side; }
          if (Math.abs(sw - L.sw) > 0.1) { it.side.style.width = sw.toFixed(2) + 'px'; L.sw = sw; }
          L.ry = ry; L.rx = rx;
        }
      }

      // one shared highlight follows the pointer over the focused card
      if (fi >= 0 && fg > 0.3 && st.hover) {
        if (st.sheenI !== fi) { items[fi].win.appendChild(sheen); st.sheenI = fi; }
        const mx = st.ptrX - X[fi], my = st.pageY - (st.bottomPage - Hd[fi]);
        sheen.style.transform = `translate3d(${(mx - 160).toFixed(1)}px,${(my - 160).toFixed(1)}px,0)`;
        sheen.style.opacity = (0.9 * fg).toFixed(3);
      } else if (st.sheenI !== -1) { sheen.style.opacity = '0'; st.sheenI = -1; }

      const lensX = fi >= 0 ? X[fi] + Wd[fi] / 2 : -999;
      drawTicks(ctx, st.W, 38, X, Wd, ranges, lensX, st.active && fg > .2, easeOut(st.intro) * st.W, true, drawFloors);

      const fy = fi >= 0 && fg > .2 ? items[fi].year : null;
      const yl = fitYears(YEARS.map(y => {
        const [a, b] = ranges[y];
        const x0 = X[a], span = X[b] + Wd[b] - x0, gy = fy === y ? fg : 0;
        return { y, x0, gy, sc: 1 + gy * .85, focus: gy > .3, label: span >= 40 || gy > .3 ? String(y) : span >= 22 ? '’' + String(y).slice(2) : '' };
      }), st.yrAdv || 7.7, 2);
      for (const { y, x0, gy, sc, label } of yl) {
        const el = yearEls[y], s = st.ys[y] || (st.ys[y] = { label: null, x: -1e9, sc: -1e9, f: null, o: null });
        if (s.label !== label) { el.textContent = label; s.label = label; }
        if (Math.abs(x0 - s.x) > 0.05 || Math.abs(sc - s.sc) > 0.002) { el.style.transform = `translate3d(${(x0 + 2).toFixed(1)}px,0,0) scale(${sc.toFixed(3)})`; s.x = x0; s.sc = sc; }
        const f = gy > .3;
        if (f !== s.f) { el.classList.toggle('focus', f); s.f = f; }
        const o = st.intro < 1 ? clamp((easeOut(st.intro) * st.W - x0) / 60, 0, 1).toFixed(2) : '';
        if (o !== s.o) { el.style.opacity = o; s.o = o; }
      }

      for (const B of bandEls) {
        const { bd, el, pm } = B;
        const x0 = X[ranges[bd.from][0]], x1 = X[ranges[bd.to][1]] + Wd[ranges[bd.to][1]];
        if (Math.abs(x0 - B.x) > 0.05) { el.style.transform = `translate3d(${x0.toFixed(1)}px,0,0)`; B.x = x0; }
        if (Math.abs(x1 - x0 - B.w) > 0.05) { el.style.width = (x1 - x0).toFixed(1) + 'px'; B.w = x1 - x0; }
        const bw = x1 - x0, label = bw >= B.fullW ? bd.band : bw >= B.shortW ? (bd.bandShort || bd.short) : (bd.bandMob || bd.bandShort || bd.short);
        if (label !== B.label) { el.textContent = label; B.label = label; }
        if (!pm) continue;
        let ge = ranges[bd.from][0];
        while (ge + 1 < n && items[ge + 1].kind === 'gap' && items[ge + 1].year < bd.to) ge++;
        const gx0 = X[ranges[bd.from][0]], gx1 = X[ge] + Wd[ge];
        const s = clamp((gx1 - gx0) / 184, .55, 1), pxm = (gx0 + gx1) / 2 - 84;
        if (Math.abs(pxm - B.px) > 0.05 || Math.abs(s - B.s) > 0.002) { pm.style.transform = `translate3d(${pxm.toFixed(1)}px,0,0) scale(${s.toFixed(3)})`; B.px = pxm; B.s = s; }
      }

      const hudOn = fi >= 0 && fg > .45;
      if (hudOn && st.hudI !== fi) {
        st.hudI = fi;
        const it = items[fi], p = it.p, cnt = yearCount[it.year];
        hudYear.textContent = it.year;
        hudMeta.innerHTML = `<b style="color:${tone(p.tone)};font-weight:500">${esc(p.catLabel)}</b> · ${inYear(cnt, it.year)} · ${it.pi + 1} / ${P.length}`;
      }
      if (hudOn !== st.hudOn) { hud.classList.toggle('on', hudOn); st.hudOn = hudOn; }
      const right = hudOn && lensX < st.W * .5;
      if (hudOn && right !== st.hudRight) { hud.classList.toggle('right', right); st.hudRight = right; }

      const ax = fi >= 0 ? lensX : st.W * .62;
      const ambT = `translate3d(${(ax - 450).toFixed(0)}px,-60px,0)`;
      if (ambT !== st.amb) { amb.style.transform = ambT; st.amb = ambT; }
      drawAmbient();
      const ambO = (.32 + fg * .68).toFixed(2);
      if (ambO !== st.ambO) { amb.style.opacity = ambO; st.ambO = ambO; }
    }

    stage.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      st.ptrX = clamp(e.clientX - st.left, 0, st.W);
      st.pageY = e.pageY;
      if (!st.hover) { st.hover = true; if (!st.active) { F[0] = st.ptrX; VF[0] = 0; } }
      st.active = true;
      kick();
    });
    stage.addEventListener('pointerleave', () => {
      st.hover = false;
      if (!keysEl.contains(document.activeElement)) st.active = false;
      kick();
    });

    return {
      measure, kick,
      winFor: i => (items[keyIndexOfProject[i]] || {}).win,
      focusProject: i => { const it = items[keyIndexOfProject[i]]; if (it) it.el.focus({ preventScroll: true }); },
      preview: i => { const it = items[keyIndexOfProject[i]]; if (it && !st.hover) { st.active = true; st.ptrX = it.c0; kick(); } },
    };
  }

  /* ---------------- Mobile: cards + a strip of keys to scrub ---------------- */
  function createMobile() {
    const wrap = $('mstage'), scroller = $('mcards'), strip = $('mstrip');
    const canvas = $('mticks'), ctx = canvas.getContext('2d');
    const yearsEl = $('myears'), bandsEl = $('mbands'), yearEl = $('myear'), metaEl = $('mmeta');
    const items = buildItems(), n = items.length, ranges = yearRanges(items);
    const X = new Float64Array(n), Wm = new Float64Array(n), VW = new Float64Array(n), Hm = new Float64Array(n), VH = new Float64Array(n);
    const F = new Float64Array(1), VF = new Float64Array(1);
    const T = items.map(() => ({ g: 0, w: 0, h: 0, ry: 0, z: 0, cap: 0 }));
    const last = items.map(() => ({ x: -1e9, w: -1e9, h: -1e9, on: null }));
    const st = { activeIdx: -1, px: 0, scrub: false, W: 0, Q: null, running: false, lastT: 0, inited: false, sched: false, ys: {} };
    const keyIndexOfProject = {}, yearCount = {};
    items.forEach((it, i) => { if (it.kind === 'key') { keyIndexOfProject[it.pi] = i; yearCount[it.year] = (yearCount[it.year] || 0) + 1; } });

    // Keep the native snap targets and accessible names. Only nearby cards need
    // decoded images and composited effects, particularly on high-DPR iPhones.
    const mounted = new Set();
    const cards = P.map((p, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'm-card';
      b.style.setProperty('--tone', tone(p.tone));
      b.setAttribute('aria-label', `${p.title}, ${p.yearLabel}. ${p.eyebrow}. ${UI.open || 'Open details'}`);
      b.dir = document.documentElement.dir || 'ltr';
      b.addEventListener('click', () => { if (i !== st.activeIdx) { goTo(i); return; } Sheet.open(i, b.querySelector('.win')); });
      scroller.appendChild(b);
      return b;
    });
    function mountAround(index) {
      for (const i of mounted) {
        if (Math.abs(i - index) <= 2) continue;
        cards[i].replaceChildren();
        mounted.delete(i);
      }
      for (let i = Math.max(0, index - 2); i <= Math.min(cards.length - 1, index + 2); i++) {
        if (mounted.has(i)) continue;
        const p = P[i];
        cards[i].innerHTML = `<span class="m-body"><span class="win">${faceHTML(p, true)}` +
          `<img class="m-icon" src="${ICONS}i-${esc(p.category)}.webp" alt="" decoding="async"></span></span>`;
        mounted.add(i);
      }
    }
    items.forEach(it => {
      if (it.kind !== 'key') return;
      const k = document.createElement('span');
      k.className = 'mk'; k.style.setProperty('--tone', tone(it.p.tone));
      strip.appendChild(k); it.el = k;
    });
    const yearEls = {};
    for (const y of YEARS) { const s = document.createElement('span'); s.className = 'yr'; yearsEl.appendChild(s); yearEls[y] = s; }
    bandsEl.style.setProperty('--lanes', LANES);
    const bandEls = BANDS.map(bd => {
      const b = bandButton(bd, bd.bandMob || bd.bandShort || bd.short);
      bandsEl.appendChild(b);
      return { bd, el: b, x: -1e9, w: -1e9 };
    });

    const visible = () => mobileMQ.matches;
    function measure() {
      if (!visible()) return;
      const width = strip.getBoundingClientRect().width;
      if (!width) return;
      const resize = st.W !== width || st.viewportWidth !== scroller.clientWidth;
      st.W = width;
      st.viewportWidth = scroller.clientWidth;
      st.stride = cards[1].offsetLeft - cards[0].offsetLeft;
      st.origin = cards[0].offsetLeft + (cards[0].offsetWidth - scroller.clientWidth) / 2;
      const gapW0 = 12, nGaps = items.filter(i => i.kind === 'gap').length;
      const keyW0 = (st.W - nGaps * gapW0) / (n - nGaps);
      let x = 0;
      for (const it of items) { it.w0 = it.kind === 'gap' ? gapW0 : keyW0; it.c0 = x + it.w0 / 2; x += it.w0; }
      st.Q = { h0: 24, hMax: 62, K: Math.max(1, 26 / keyW0 - 1), sigma: keyW0 * 1.7, minKey: 1.5, minGap: 6, shrink: .15, fan: 0, rest: 0, lift: 0 };
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(st.W * dpr); canvas.height = Math.round(26 * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
      st.yrAdv = yearAdvance(yearEls[YEARS[0]]);
      // a period narrower than its shortest label shows only its colour (the button title still names it)
      for (const B of bandEls) {
        const el = B.el, w = el.style.width, t = el.textContent;
        el.style.width = 'auto'; el.textContent = B.bd.bandMob || B.bd.bandShort || B.bd.short; B.mobW = el.offsetWidth;
        el.style.width = w; el.textContent = t;
      }
      if (!st.inited) {
        st.inited = true;
        const lastIdx = P.length - 1;
        st.px = items[keyIndexOfProject[lastIdx]].c0; F[0] = st.px;
        lensTargets(items, st.W, st.px, true, st.Q, T);
        let xx = 0;
        for (let i = 0; i < n; i++) { Wm[i] = T[i].w; Hm[i] = T[i].h; X[i] = xx; xx += Wm[i]; }
        goTo(lastIdx, true);
      } else if (st.activeIdx >= 0) {
        st.px = items[keyIndexOfProject[st.activeIdx]].c0;
        if (resize) goTo(st.activeIdx, true);
      }
      kick();
    }

    function setActive(i) {
      if (i === st.activeIdx) return;
      mountAround(i);
      st.activeIdx = i;
      const p = P[i];
      if (yearEl.textContent !== String(p.yearAnchor)) {
        yearEl.textContent = p.yearAnchor;
        yearEl.classList.remove('flip'); void yearEl.offsetWidth; yearEl.classList.add('flip');
      }
      metaEl.innerHTML = `<b style="color:${tone(p.tone)}">${esc(p.catLabel)}</b> · ${i + 1} / ${P.length} · ${inYear(yearCount[p.yearAnchor], p.yearAnchor)}`;
      if (!st.scrub) st.px = items[keyIndexOfProject[i]].c0;
      kick();
    }
    function goTo(i, instant) {
      const target = clamp(i, 0, cards.length - 1);
      scroller.scrollTo({ left: st.origin + target * st.stride, behavior: instant || reduce ? 'auto' : 'smooth' });
      if (instant || reduce) onScroll();
    }
    function onScroll() {
      // Ignore browser snap adjustments until the new card sizes are measured.
      if (!visible() || !st.stride || st.viewportWidth !== scroller.clientWidth) return;
      const pos = (scroller.scrollLeft - st.origin) / st.stride;
      setActive(clamp(Math.round(pos), 0, cards.length - 1));
      if (!reduce) for (const i of mounted) {
        const scale = 1 - .08 * Math.min(1, Math.abs(i - pos));
        cards[i].firstElementChild.style.transform = `scale(${scale.toFixed(3)})`;
      }
    }
    scroller.addEventListener('scroll', () => {
      if (st.sched) return;
      st.sched = true;
      requestAnimationFrame(() => { st.sched = false; onScroll(); });
    }, { passive: true });

    function scrubAt(clientX) {
      const r = strip.getBoundingClientRect();
      const x = clamp(clientX - r.left, 0, r.width);
      st.px = x;
      let best = -1, bd = Infinity;
      for (const it of items) { if (it.kind !== 'key') continue; const d = Math.abs(it.c0 - x); if (d < bd) { bd = d; best = it.pi; } }
      if (best >= 0 && best !== st.activeIdx) { goTo(best, true); setActive(best); }
      kick();
    }
    strip.addEventListener('pointerdown', e => { st.scrub = true; strip.setPointerCapture(e.pointerId); scrubAt(e.clientX); });
    strip.addEventListener('pointermove', e => { if (st.scrub) scrubAt(e.clientX); });
    const endScrub = () => { if (!st.scrub) return; st.scrub = false; if (st.activeIdx >= 0) st.px = items[keyIndexOfProject[st.activeIdx]].c0; kick(); };
    strip.addEventListener('pointerup', endScrub);
    strip.addEventListener('pointercancel', endScrub);
    $('mprev').addEventListener('click', () => goTo(st.activeIdx - 1));
    $('mnext').addEventListener('click', () => goTo(st.activeIdx + 1));
    wrap.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(st.activeIdx - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(st.activeIdx + 1); }
    });

    function frame(now) {
      if (!visible()) { st.running = false; return; }
      const dt = st.lastT ? Math.min(0.05, (now - st.lastT) / 1000) : 1 / 60;
      st.lastT = now;
      let moving = false;
      if (reduce) F[0] = st.px; else if (spring(F, VF, 0, st.px, st.scrub ? 26 : 13, dt, 0.03)) moving = true;
      lensTargets(items, st.W, F[0], true, st.Q, T);
      let x = 0;
      for (let i = 0; i < n; i++) {
        const t = T[i];
        if (reduce) { Wm[i] = t.w; Hm[i] = t.h; }
        else {
          if (spring(Wm, VW, i, t.w, 11, dt, 0.02)) moving = true;
          if (spring(Hm, VH, i, t.h, 11, dt, 0.02)) moving = true;
        }
        X[i] = x; x += Wm[i];
        const it = items[i];
        if (it.kind !== 'key') continue;
        const L = last[i];
        if (Math.abs(X[i] - L.x) > 0.03) { it.el.style.transform = `translate(${(X[i] + .5).toFixed(2)}px,0)`; L.x = X[i]; }
        if (Math.abs(Wm[i] - L.w) > 0.03) { it.el.style.width = Math.max(1, Wm[i] - 1).toFixed(2) + 'px'; L.w = Wm[i]; }
        if (Math.abs(Hm[i] - L.h) > 0.03) { it.el.style.height = Hm[i].toFixed(2) + 'px'; L.h = Hm[i]; }
        const on = it.pi === st.activeIdx;
        if (on !== L.on) { it.el.classList.toggle('on', on); L.on = on; }
      }
      const ai = keyIndexOfProject[st.activeIdx];
      const lensX = ai != null ? X[ai] + Wm[ai] / 2 : -999;
      if (ctx) drawTicks(ctx, st.W, 26, X, Wm, ranges, lensX, true, st.W, false);
      const fy = st.activeIdx >= 0 ? P[st.activeIdx].yearAnchor : null;
      const yl = fitYears(YEARS.map(y => {
        const [a0, b0] = ranges[y];
        const x0 = X[a0], span = X[b0] + Wm[b0] - x0;
        return { y, x0, sc: 1, focus: y === fy, label: y === fy || span >= 34 ? String(y) : span >= 15 ? '’' + String(y).slice(2) : '' };
      }), st.yrAdv || 7.2, 1);
      for (const { y, x0, label } of yl) {
        const el = yearEls[y], s = st.ys[y] || (st.ys[y] = { label: null, x: -1e9, f: null });
        if (s.label !== label) { el.textContent = label; s.label = label; }
        if (Math.abs(x0 - s.x) > 0.05) { el.style.transform = `translate(${(x0 + 1).toFixed(1)}px,0)`; s.x = x0; }
        const f = y === fy;
        if (f !== s.f) { el.classList.toggle('focus', f); s.f = f; }
      }
      for (const B of bandEls) {
        const x0 = X[ranges[B.bd.from][0]], x1 = X[ranges[B.bd.to][1]] + Wm[ranges[B.bd.to][1]];
        if (Math.abs(x0 - B.x) > 0.05) { B.el.style.transform = `translate(${x0.toFixed(1)}px,0)`; B.x = x0; }
        if (Math.abs(x1 - x0 - B.w) > 0.05) { B.el.style.width = (x1 - x0).toFixed(1) + 'px'; B.w = x1 - x0; }
        const label = x1 - x0 >= B.mobW ? (B.bd.bandMob || B.bd.bandShort || B.bd.short) : '';
        if (label !== B.label) { B.el.textContent = label; B.label = label; }
      }
      if (moving) requestAnimationFrame(frame); else { st.running = false; st.lastT = 0; }
    }
    function kick() { if (!st.running && visible() && st.Q) { st.running = true; st.lastT = 0; requestAnimationFrame(frame); } }

    return {
      measure, kick,
      goTo: (i, instant) => goTo(i, instant),
      focusCard: i => cards[i]?.focus({ preventScroll: true }),
    };
  }

  /* ---------------- Detail sheet ---------------- */
  const Sheet = (() => {
    const root = $('sheet');
    const panel = root.querySelector('.panel');
    const media = $('shMedia'), stageEl = $('shStage');
    const win = $('shWin'), icon = $('shIcon'), body = $('shBody');
    const scroll = $('shScroll'), primary = $('shCase');
    let idx = -1, band = null, opener = null;
    // A career period lists what was done there, so its list gets its own heading ("What I did") instead of "Approach".
    const approachHead = $('shApproachSec').querySelector('h3'), approachLabel = approachHead.textContent;
    const sheetLang = root.getAttribute('lang');

    function fill(item, isBand) {
      approachHead.textContent = isBand && UI.did ? UI.did : approachLabel;
      if (item.lang) root.setAttribute('lang', item.lang); else if (sheetLang) root.setAttribute('lang', sheetLang); else root.removeAttribute('lang');
      panel.style.setProperty('--tone', tone(item.tone));
      win.style.setProperty('--tone', tone(item.tone));
      const landscape = item.bannerFit === 'landscape';
      stageEl.classList.toggle('landscape', landscape);
      win.innerHTML = faceHTML(item, false) + '<span class="sh-sheen"></span>';
      icon.hidden = landscape;
      icon.src = `${ICONS}i-${item.category}.webp`;
      $('shEyebrow').textContent = item.eyebrow;
      $('shTitle').textContent = item.title;
      $('shMeta').textContent = [item.yearLabel, item.stage, item.catLabel].filter(Boolean).join(' · ');
      $('shSummary').textContent = item.summary || '';
      const sec = (id, val) => { $(id + 'Sec').hidden = !val || (Array.isArray(val) && !val.length); };
      $('shChallenge').textContent = item.challenge || ''; sec('shChallenge', item.challenge);
      $('shApproach').innerHTML = (item.approach || []).map(a => `<li>${esc(a)}</li>`).join(''); sec('shApproach', item.approach);
      $('shOutcome').textContent = item.outcome || ''; sec('shOutcome', item.outcome);
      $('shStack').innerHTML = (item.stack || []).map(s => `<span>${esc(s)}</span>`).join('');
      const [main, ...links] = item.links || [];
      primary.hidden = !main;
      if (main) {
        primary.href = main.url;
        primary.textContent = main.label + ' →';
      }
      $('shLinks').innerHTML = links.map(l => `<a href="${esc(l.url)}"${isExternal(l.url) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${esc(l.label)} ${isExternal(l.url) ? '↗' : '→'}</a>`).join('');
      $('shNote').hidden = !item.note; $('shNote').textContent = item.note || '';
      $('shNav').hidden = !!isBand;
      $('shCount').textContent = isBand ? '' : `${idx + 1} / ${P.length}`;
      scroll.scrollTop = 0;
    }
    function flip(fromEl, reverse, done) {
      if (!fromEl || reduce || mobileMQ.matches || !panel.animate) { if (done) done(); return; }
      const r0 = fromEl.getBoundingClientRect(), r1 = panel.getBoundingClientRect();
      if (!r0.width || !r1.width) { if (done) done(); return; }
      const from = { transform: `translate(${r0.left - r1.left}px, ${r0.top - r1.top}px) scale(${r0.width / r1.width}, ${r0.height / r1.height})`, opacity: .5 };
      const to = { transform: 'none', opacity: 1 };
      panel.style.transformOrigin = '0 0';
      const anim = panel.animate(reverse ? [to, from] : [from, to], { duration: reverse ? 180 : 300, easing: 'cubic-bezier(.22,.9,.24,1)' });
      root.querySelector('.scrim').animate(reverse ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      anim.onfinish = () => { if (done) done(); };
    }
    function show(fromEl) {
      opener = document.activeElement;
      root.hidden = false;
      document.documentElement.classList.add('sheet-open');
      scroll.scrollTop = 0;
      flip(fromEl, false);
      scroll.focus({ preventScroll: true });
    }
    function open(i, fromEl) { idx = i; band = null; fill(P[i], false); show(fromEl); }
    function openBand(bd, fromEl) { band = bd; fill(bd, true); show(fromEl); }
    function close() {
      if (root.hidden) return;
      const target = band || mobileMQ.matches ? null : D.winFor(idx);
      const finish = () => {
        root.hidden = true;
        document.documentElement.classList.remove('sheet-open');
        root.querySelector('.scrim').getAnimations().forEach(a => a.cancel());
        if (!band && !mobileMQ.matches) D.focusProject(idx);
        else if (!band) { M.goTo(idx, true); M.focusCard(idx); }
        else if (opener && opener.focus) opener.focus({ preventScroll: true });
      };
      flip(target, true, finish);
    }
    function step(d) {
      if (band) return;
      idx = (idx + d + P.length) % P.length;
      if (!reduce && !mobileMQ.matches && panel.animate) {
        [win, body].forEach(el => el.animate([{ opacity: .15, transform: `translateX(${d * 20}px)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,.9,.24,1)' }));
      }
      fill(P[idx], false);
      if (mobileMQ.matches) M.goTo(idx, true); else D.preview(idx);
    }
    root.addEventListener('click', e => { if (e.target.closest('[data-close]')) close(); });
    $('shPrev').addEventListener('click', () => step(-1));
    $('shNext').addEventListener('click', () => step(1));
    root.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      else if (e.key === 'Tab') {
        const f = [...panel.querySelectorAll('button:not([hidden]), a[href], [tabindex="0"]')].filter(el => el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    // the highlight is its own layer moved by transform, so the card under it is never repainted
    media.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' || reduce) return;
      const r = media.getBoundingClientRect(), ww = win.offsetWidth, wh = win.offsetHeight;
      const u = (e.clientX - r.left) / r.width, v = (e.clientY - r.top) / r.height;
      stageEl.style.setProperty('--ry', ((u - .5) * 16).toFixed(2) + 'deg');
      stageEl.style.setProperty('--rx', ((.5 - v) * 12).toFixed(2) + 'deg');
      const sh = win.querySelector('.sh-sheen');
      if (sh) sh.style.transform = `translate(${((u - .5) * ww).toFixed(1)}px,${((v - .2) * wh).toFixed(1)}px)`;
    });
    media.addEventListener('pointerleave', () => {
      ['--rx', '--ry'].forEach(k => stageEl.style.removeProperty(k));
      const sh = win.querySelector('.sh-sheen');
      if (sh) sh.style.transform = '';
    });
    return { open, openBand, close };
  })();

  // Don't build the hidden desktop keyboard (including every cover) on phones.
  let D, M;
  function measureAll() {
    if (mobileMQ.matches) (M ??= createMobile()).measure();
    else (D ??= createDesktop()).measure();
  }
  let rz = 0;
  let lastWidth = innerWidth;
  addEventListener('resize', () => {
    // The address bar slides up and down while scrolling in iOS webviews.
    if (mobileMQ.matches && innerWidth === lastWidth) return;
    lastWidth = innerWidth;
    cancelAnimationFrame(rz); rz = requestAnimationFrame(measureAll);
  });
  mobileMQ.addEventListener?.('change', measureAll);
  measureAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);
})();
