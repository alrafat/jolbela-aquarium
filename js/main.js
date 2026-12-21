/* AquaZen · main: sizing, the frame loop, water changes, weather, glass, stillness */
(function () {
  'use strict';
  const J = window.J;
  J.time = 0;
  J.qualityMul = () => ({ balanced: 0.75, high: 1, ultra: 1.25 }[J.settings.quality] || 1) * (J.reducedMotion ? 0.8 : 1);
  const QCAP = { balanced: 1.25, high: 1.75, ultra: 2.25 };
  let scene, sg, glass, glassG, glassVer = 1, glow, glowG, adapt = 1, adaptions = 0;
  J.zoom = { z: 1, x: 0, y: 0 };
  J.mode = { feed: false, glass: false, still: false };
  J.drag = 0;
  const wc = (J.waterChange = { target: 1, drainK: 0, fillK: 0, drainX: 0, drainY: 0, fillX: 0, fillY: 0, auto: null, hold: false, fresh: 0 });
  const fx = { flash: 0, thunderT: 30, glassA: 0, glassTarget: 0, glassFade: 0, breath: [0, 0, 0, 0], breathT: 0, still: 1 };

  // ---------- sizing ----------
  function size() {
    const st = document.getElementById('stage');
    return [Math.max(200, st.clientWidth || innerWidth), Math.max(200, st.clientHeight || innerHeight)];
  }
  function rebuild() {
    const [W, H] = size();
    const previous = { ...J.view };
    const keepLevel = J.view.level || 1;
    J.layout(W, H); J.view.level = keepLevel;
    const dpr = window.devicePixelRatio || 1;
    J.rs = Math.max(0.5, Math.min(dpr, QCAP[J.settings.quality] || 1.5) * adapt);
    scene = J.makeCanvas(W * J.rs, H * J.rs); sg = scene.getContext('2d');
    J.field.resize(W, H); J.flow.resize(W, H);
    J.world.build();
    J.life.populate(previous);
    J.habitat.build();
    glass = J.makeCanvas(Math.ceil(W / 3), Math.ceil(H / 3)); glassG = glass.getContext('2d'); glassVer++;
    glow = J.makeCanvas(Math.ceil(W / 2), Math.ceil(H / 2)); glowG = glow.getContext('2d');
    if (J.three3d) J.s3d.build(); else J.render.resize(Math.round(W * J.rs), Math.round(H * J.rs));
    wc.drainX = W * 0.86; wc.fillX = W * 0.13;
    J.zoom.z = 1; J.zoom.x = W / 2; J.zoom.y = H / 2;
    if (J.sizeKey) J.ui.rebuilt();
    J.sizeKey = W + 'x' + H;
  }
  J.rebuild = rebuild;
  J.glassCanvas = () => glass;

  // ---------- glass film (condensation + a faint algae bloom you can wipe) ----------
  J.glassFog = () => {
    const g = glassG, w = glass.width, h = glass.height, R = J.seeded((Math.random() * 1e6) | 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(210,226,216,0.10)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = R() * w, y = R() * h, r = 8 + R() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r);
      const alg = R() < 0.55;
      gr.addColorStop(0, alg ? 'rgba(118,148,84,0.16)' : 'rgba(232,242,236,0.13)'); gr.addColorStop(1, 'rgba(200,220,200,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < (w * h) / 140; i++) {
      const x = R() * w, y = R() * h, r = 0.3 + R() * R() * 1.3;
      g.fillStyle = 'rgba(255,255,255,' + (0.1 + R() * 0.22).toFixed(2) + ')'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
    }
    glassVer++;
    fx.glassTarget = 1; fx.glassFade = 0;
  };
  // a soft cloth: stamp feathered circles along the stroke
  let brush = null;
  J.glassWipe = (x0, y0, x1, y1, r) => {
    const g = glassG, k = glass.width / J.view.W, rr = r * k;
    if (!brush || brush.width !== Math.ceil(rr * 2)) {
      brush = J.makeCanvas(rr * 2, rr * 2); const b = brush.getContext('2d');
      const gr = b.createRadialGradient(rr, rr, 0, rr, rr, rr);
      gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      b.fillStyle = gr; b.fillRect(0, 0, rr * 2, rr * 2);
    }
    g.globalCompositeOperation = 'destination-out';
    const d = Math.hypot(x1 - x0, y1 - y0) * k, n = Math.max(1, Math.ceil(d / (rr * 0.35)));
    for (let i = 0; i <= n; i++) { const t = i / n; g.drawImage(brush, (x0 + (x1 - x0) * t) * k - rr, (y0 + (y1 - y0) * t) * k - rr); }
    g.globalCompositeOperation = 'source-over';
    glassVer++;
  };
  J.glassMode = (on) => {
    if (on) { if (fx.glassA < 0.2) J.glassFog(); fx.glassTarget = 1; }
    else fx.glassTarget = 0;
  };

  // ---------- water change ----------
  J.startWaterChange = (pct) => { wc.auto = { pct, phase: 'drain', wait: 0 }; wc.target = Math.max(0.55, 1 - pct); };
  J.setWaterTarget = (v) => { wc.auto = null; wc.target = J.clamp(v, 0.55, 1); };
  function updateWater(dt, t) {
    const V = J.view, prev = V.level;
    if (wc.auto) {
      const a = wc.auto;
      if (a.phase === 'drain') { wc.target = 1 - a.pct; if (V.level <= wc.target + 0.002) { a.phase = 'wait'; a.wait = 1.2; } }
      else if (a.phase === 'wait') { a.wait -= dt; if (a.wait <= 0) { a.phase = 'fill'; wc.target = 1; } }
      else if (a.phase === 'fill' && V.level >= 0.999) { wc.auto = null; }
    }
    if (wc.hold) wc.target = Math.min(1, V.level + 0.08);
    const d = wc.target - V.level;
    if (d < -0.001) V.level = Math.max(wc.target, V.level - dt * 0.045);
    else if (d > 0.001) V.level = Math.min(wc.target, V.level + dt * 0.05);
    const draining = V.level < prev - 1e-5, filling = V.level > prev + 1e-5;
    wc.drainK += ((draining ? 1 : 0) - wc.drainK) * Math.min(1, dt * 2);
    wc.fillK += ((filling ? 1 : 0) - wc.fillK) * Math.min(1, dt * 2);
    wc.drainY = J.sy(J.floorY(J.ux(wc.drainX, V.D * 0.08), V.D * 0.08) - 30, V.D * 0.08);
    wc.fillY = J.surfScreen(V.D * 0.15);
    if (filling) {
      const ex = V.level - prev;
      J.settings.clarity = Math.min(1, J.settings.clarity + ex * 1.2);
      wc.fresh = Math.min(1, wc.fresh + ex * 4);
      for (let i = 0; i < 3; i++) J.field.disturb(wc.fillX + J.rand(-14, 14), wc.fillY + J.rand(0, 10), 10, -J.rand(8, 22));
      if (Math.random() < dt * 30) J.life.bubblesAtScreen(wc.fillX + J.rand(-10, 10), wc.fillY + J.rand(5, 50), 2, V.D * J.rand(0.1, 0.25));
    }
    if (draining && Math.random() < dt * 4) J.field.disturb(wc.drainX, J.surfScreen(V.D * 0.08) + 2, 8, -4);
    wc.fresh = Math.max(0, wc.fresh - dt / 40);
    J.ui && J.ui.waterLevel && J.ui.waterLevel(V.level);
  }
  function drawWaterTools(g, t) {
    const V = J.view, u = V.u;
    if (wc.drainK > 0.01) {
      // siphon hose hanging over the rim
      g.globalAlpha = Math.min(1, wc.drainK * 1.5);
      const x = wc.drainX, top = -10, bot = wc.drainY;
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(70,95,90,0.55)'; g.lineWidth = 10 * u;
      g.beginPath(); g.moveTo(x + 30 * u, top); g.quadraticCurveTo(x - 6 * u, top + 20, x, top + 60 * u); g.lineTo(x + 3 * u, bot); g.stroke();
      g.strokeStyle = 'rgba(220,240,235,0.35)'; g.lineWidth = 2 * u;
      g.beginPath(); g.moveTo(x + 26 * u, top); g.quadraticCurveTo(x - 9 * u, top + 20, x - 3 * u, top + 60 * u); g.lineTo(x, bot); g.stroke();
      g.fillStyle = 'rgba(40,60,55,0.7)'; g.beginPath(); g.ellipse(x + 3 * u, bot, 6 * u, 2.5 * u, 0, 0, 6.283); g.fill();
      g.globalAlpha = 1;
    }
    if (wc.fillK > 0.01) {
      // fresh water pouring in at the upper left
      const x = wc.fillX, sy = J.surfScreen(0) + 1;
      g.globalAlpha = Math.min(1, wc.fillK * 1.4);
      for (let i = 0; i < 7; i++) {
        const ox = Math.sin(t * 9 + i * 1.7) * 3 * u + (i - 3) * 2 * u;
        g.strokeStyle = 'rgba(235,248,255,' + (0.18 + 0.15 * Math.sin(t * 13 + i)).toFixed(3) + ')'; g.lineWidth = (1.5 + (i % 3)) * u;
        g.beginPath(); g.moveTo(x + ox, 0); g.lineTo(x + ox * 1.6, sy); g.stroke();
      }
      const wy = J.surfScreen(V.D * 0.15);
      for (let i = 0; i < 5; i++) {
        const r = (20 + i * 9 + Math.sin(t * 4 + i) * 6) * u, cy = wy + i * 14 * u;
        const gr = g.createRadialGradient(x, cy, 0, x, cy, r);
        gr.addColorStop(0, 'rgba(235,248,250,' + (0.22 - i * 0.035).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(235,248,250,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x, cy, r, 0, 6.283); g.fill();
      }
      g.globalAlpha = 1;
    }
  }

  // ---------- weather ----------
  function updateWeather(dt, t) {
    const env = J.env, V = J.view;
    if (env.rain > 0.02) {
      const n = dt * 45 * env.rain * (V.W / 400);
      for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) {
        const Z = V.D * Math.random(), sx = Math.random() * V.W;
        J.field.disturb(sx, J.surfScreen(Z) + 1 + Math.random() * 3, 5 + Math.random() * 4, -J.rand(4, 9));
        if (Math.random() < 0.15) J.audio.raindrop(sx / V.W);
      }
    }
    if (env.thunder > 0.5 && !J.reducedMotion) {
      fx.thunderT -= dt;
      if (fx.thunderT <= 0) {
        fx.thunderT = J.rand(28, 70); fx.flash = 1; fx.flash2 = 0.25;
        setTimeout(() => J.audio.thunder(), J.rand(900, 2600));
      }
    }
    if (fx.flash > 0) { fx.flash = Math.max(0, fx.flash - dt * 2.2); if (fx.flash < 0.55 && fx.flash2 > 0) { fx.flash = 0.75; fx.flash2 = 0; } }
  }

  // ---------- stillness ----------
  function updateBreath(dt, t) {
    const fg = J.life.finger;
    const on = J.mode.still && fg.down && fg.still > 1.0;
    fx.breath[3] += ((on ? 1 : 0) - fx.breath[3]) * Math.min(1, dt * (on ? 0.8 : 1.5));
    if (on) {
      fx.breathT += dt;
      const ph = fx.breathT % 10, e = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
      const k = ph < 4 ? e(ph / 4) : 1 - e((ph - 4) / 6);
      const r0 = 26 * J.view.u, r1 = 70 * J.view.u;
      const r = r0 + (r1 - r0) * k, dr = r - fx.breath[2];
      fx.breath[0] = fg.sx; fx.breath[1] = fg.sy; fx.breath[2] = r;
      J.field.disturb(fg.sx, fg.sy, r * 0.9, dr * 1.6);
    } else { fx.breathT = 0; if (fx.breath[2] === 0) fx.breath[2] = 30; }
    fx.still += ((J.mode.still ? 0.82 : 1) - fx.still) * Math.min(1, dt * 0.4);
    fg.stillness = J.mode.still;
  }

  // ---------- scene drawing ----------
  const list = [];
  const key = (o) => (o.sz !== undefined ? o.sz : o.Z);
  function drawScene(t) {
    const g = sg, V = J.view, rs = J.rs, Wd = J.world, L = J.life;
    g.setTransform(rs, 0, 0, rs, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.drawImage(Wd.bg, 0, 0, V.W, V.H);
    // open the top of the scene: above the back waterline the shader paints the surface's underside and the air
    const sb = J.surfScreen(V.D), fade = 22 * V.u;
    g.clearRect(0, 0, V.W, sb);
    g.globalCompositeOperation = 'destination-out';
    const cg = g.createLinearGradient(0, sb, 0, sb + fade);
    cg.addColorStop(0, 'rgba(0,0,0,0.85)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cg; g.fillRect(0, sb, V.W, fade);
    g.globalCompositeOperation = 'source-over';
    L.drawShadows(g);
    list.length = 0;
    for (const a of [Wd.sprites, Wd.vallis, Wd.clumps, Wd.tufts, Wd.floaters, J.habitat.objects, L.fish, L.shrimp, L.snails, L.bubbles, L.food, L.parts]) for (const o of a) list.push(o);
    list.sort((a, b) => key(b) - key(a));
    for (const o of list) {
      switch (o.kind) {
        case 'sprite': Wd.drawSprite(g, o); break;
        case 'vallis': Wd.drawVallis(g, o, t); break;
        case 'clump': Wd.drawClump(g, o, t); break;
        case 'tuft': Wd.drawTuft(g, o, t); break;
        case 'floater': Wd.drawFloater(g, o, t); break;
        case 'treasure': J.reef.drawTreasure(g, o); break;
        case 'reef': J.reef.draw(g, o); break;
        case 'worm': case 'outlet': case 'stone': case 'flea': J.habitat.draw(g, o); break;
        case 'fish': L.drawFish(g, o, t); break;
        case 'shrimp': L.drawShrimp(g, o, t); break;
        case 'snail': L.drawSnail(g, o, t); break;
        case 'bubble': L.drawBubble(g, o); break;
        case 'food': L.drawFood(g, o); break;
        case 'part': L.drawPart(g, o); break;
      }
    }
    L.drawSediment(g);
    drawWaterTools(g, t);
  }

  // Project the labels through the same camera and pinch zoom as the tank.
  // Only the Details button catches input, so a name never blocks stroking.
  const labels = document.getElementById('fishLabels');
  const details = document.getElementById('nameTag');
  const tags = new Map();
  const measure = document.createElement('canvas').getContext('2d');
  measure.font = '650 12px system-ui';
  function nameTag() {
    const L = J.life, V = J.view, z = J.zoom;
    details.hidden = !L.touched || J.mode.still || J.mode.feed || J.mode.glass;
    for (const [f, el] of tags) {
      if ((!f.record.name && f !== L.touched) || !L.groups[f.sp].includes(f)) {
        el.remove(); tags.delete(f);
      }
    }
    if (J.mode.still) return;
    for (const f of L.fish) {
      const selected = f === L.touched;
      if (!selected && !f.record.name) continue;
      let el = tags.get(f);
      if (!el) {
        el = document.createElement('span');
        tags.set(f, el); labels.append(el);
      }
      const text = L.label(f);
      if (el.textContent !== text) {
        el.textContent = text;
        el.margin = measure.measureText(text).width / 2 + 5;
      }
      const pt = L.toScreen(f);
      const x = z.x + (pt.x - z.x) * z.z, y = z.y + (pt.y - z.y) * z.z;
      const height = f.len * J.pz(f.Z) * z.z * f.S.top[6];
      const offscreen = x < 0 || x > V.W || y < 0 || y > V.H;
      el.hidden = offscreen;
      const margin = Math.min(V.W/2, el.margin);
      const labelX = J.clamp(x, margin, V.W - margin);
      const labelY = Math.max(12, y - height * 0.68);
      el.style.transform = 'translate3d(' + labelX + 'px,' + labelY + 'px,0) translate(-50%,-50%)';
      if (selected) {
        details.hidden ||= offscreen;
        const above = y - height - 33;
        const top = above < 70 ? y + height + 31 : above;
        details.style.transform = 'translate3d(' + J.clamp(x, 51, V.W - 51) + 'px,' +
          Math.min(top, V.H - 102) + 'px,0) translate(-50%,-50%)';
      }
    }
  }

  // ---------- loop ----------
  let last = 0, running = false, ema = 16, evalT = 0, autoT = 0, saveT = 0;
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (!last) last = now;
    const rawMs = now - last; last = now;
    const dt = Math.min(0.05, rawMs / 1000);
    J.time += dt; const t = J.time;
    J.updateEnv(dt);
    updateBreath(dt, t);
    updateWater(dt, t);
    updateWeather(dt, t);
    J.input && J.input.frame(dt);
    const p0 = performance.now();
    J.field.update(dt);
    J.flow.update(dt);
    J.world.update(dt, t);
    J.life.update(dt, t);
    const p1 = performance.now();
    const o = {
      scene, cw: Math.round(J.view.W * J.rs), ch: Math.round(J.view.H * J.rs), t, zoom: J.zoom.z, zx: J.zoom.x, zy: J.zoom.y,
      glass, glassVer, glassA: 0, glow, glowOn: false, flash: fx.flash, breath: fx.breath, still: fx.still * (1 + wc.fresh * 0.06) * (J.three3d ? 1 : J.settings.brightness || 1),
      caus: J.mode.still ? 0.9 : 1, rayK: J.mode.still ? 0.8 : 1, specK: J.mode.still ? 1.3 : 1, clarity: J.settings.clarity,
    };
    fx.glassA += (fx.glassTarget - fx.glassA) * Math.min(1, dt * (fx.glassTarget > fx.glassA ? 1.6 : 0.05));
    o.glassA = fx.glassA;
    nameTag();
    let p2;
    if (J.three3d) {
      p2 = performance.now();
      J.s3d.render(o);
    } else {
      drawScene(t);
      p2 = performance.now();
      if (J.env.fire > 0.02) {
        glowG.setTransform(glow.width / J.view.W, 0, 0, glow.height / J.view.H, 0, 0);
        glowG.clearRect(0, 0, J.view.W, J.view.H);
        o.glowOn = J.life.drawGlow(glowG, J.view.W, J.view.H, t);
      }
      J.render.draw(o);
    }
    if (J.starlight.active) J.starlight.draw(t);
    const p3 = performance.now();
    const pr = (J.prof = J.prof || { upd: 0, draw: 0, gpu: 0 });
    pr.upd += (p1 - p0 - pr.upd) * 0.1; pr.draw += (p2 - p1 - pr.draw) * 0.1; pr.gpu += (p3 - p2 - pr.gpu) * 0.1;
    J.audio.frame(dt, { drag: J.drag, drain: wc.drainK, fill: wc.fillK });
    J.drag *= Math.exp(-dt * 10);

    // keep it smooth: lower the resolution if frames get slow
    ema += (rawMs - ema) * 0.05; evalT += dt;
    if (evalT > 4) {
      evalT = 0;
      if (ema > 27 && adaptions < 3 && J.rs > 0.6) {
        adapt *= 0.8; adaptions++;
        if (J.three3d && J.s3d.setScale) { const dpr = window.devicePixelRatio || 1; J.rs = Math.max(0.5, Math.min(dpr, QCAP[J.settings.quality] || 1.5) * adapt); J.s3d.setScale(J.rs); }
        else rebuild();
      }
    }
    autoT -= dt;
    if (autoT <= 0) { autoT = 30; if (J.settings.autoMood) { const m = J.moodForClock(); if (m !== J.settings.mood) J.setMood(m); } }
    saveT -= dt; if (saveT <= 0) { saveT = 20; J.save(); }
    window.__aquazenFrames = (window.__aquazenFrames || 0) + 1;
  }

  // advance the simulation without drawing (used by automated checks)
  J.simulate = (secs, dt) => {
    dt = dt || 1 / 30;
    for (let k = 0; k < secs / dt; k++) {
      J.time += dt; const t = J.time;
      J.updateEnv(dt); updateBreath(dt, t); updateWater(dt, t); updateWeather(dt, t);
      J.input && J.input.frame(dt); J.field.update(dt); J.flow.update(dt); J.world.update(dt, t); J.life.update(dt, t);
    }
  };
  J.start = () => { if (running) return; running = true; last = 0; requestAnimationFrame(frame); };
  J.stop = () => { running = false; };
  J.fx = fx;

  function boot() {
    const cv = document.getElementById('view');
    J.three3d = J.s3d.available() && J.s3d.init(cv);
    if (!J.three3d) J.render.init(cv);
    rebuild();
    if (J.settings.autoMood) J.setMood(J.moodForClock(), true);
    J.input.init(document.getElementById('stage'));
    J.ui.init();
    J.start();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { J.stop(); J.audio.pause(true); J.save(); } else { J.audio.pause(false); J.start(); }
    });
    let rt = 0;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { const [W, H] = size(); if (W + 'x' + H !== J.sizeKey && (Math.abs(W - J.view.W) > 2 || Math.abs(H - J.view.H) > 80)) rebuild(); }, 250); };
    addEventListener('resize', onResize);
    addEventListener('orientationchange', onResize);
    addEventListener('pagehide', J.save);
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();
})();
