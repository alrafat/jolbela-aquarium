/* Jolbela · sound: natural water, synthesised live with the Web Audio API (no audio files).
   Most water sound is the ring of tiny bubbles: short sine "blips" that rise in pitch as they
   close. Streams, rain, pouring and touches are clouds of those blips over soft filtered noise,
   sent through a small room reverb so they sit inside the tank. */
(function () {
  'use strict';
  const J = window.J;
  const A = (J.audio = { ctx: null, on: false });
  let master, ambBus, fxBus, verb, verbIn, noiseBuf, brownBuf, pinkBuf;
  let bed, bedF, hiss, hissF, hissG, dragG, dragF, rainG, drainG, fillG, fillF;
  const acc = { trickle: 0, stone: 0, drag: 0, rain: 0, drain: 0, fill: 0, gloop: 0 };

  function noise(ctx, kind) {
    const len = ctx.sampleRate * 4, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let b0 = 0, b1 = 0, b2 = 0, last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
        else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16; }
        else d[i] = w;
      }
    }
    return buf;
  }
  function impulse(ctx, secs) {
    const len = Math.floor(ctx.sampleRate * secs), buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let lp = 0;
      for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.pow(1 - t, 3.2) * (i < 40 ? i / 40 : 1); }
    }
    return buf;
  }
  function loop(buf, rate) { const s = A.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate || 1; return s; }
  function filt(type, f, q) { const b = A.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }
  function gain(v) { const g = A.ctx.createGain(); g.gain.value = v; return g; }

  function build() {
    const ctx = A.ctx;
    master = gain(0);
    const soft = filt('lowpass', 7500, 0.5), comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
    master.connect(soft); soft.connect(comp); comp.connect(ctx.destination);
    ambBus = gain(J.settings.ambience); fxBus = gain(J.settings.effects);
    ambBus.connect(master); fxBus.connect(master);
    verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 1.8);
    verbIn = gain(0.32); const verbOut = gain(0.9);
    verbIn.connect(verb); verb.connect(verbOut); verbOut.connect(master);
    noiseBuf = noise(ctx, 'white'); brownBuf = noise(ctx, 'brown'); pinkBuf = noise(ctx, 'pink');
    // the deep, slow bed of moving water
    bed = loop(brownBuf, 0.7); bedF = filt('lowpass', 260, 0.4); const bedG = gain(0.16);
    bed.connect(bedF); bedF.connect(bedG); bedG.connect(ambBus); bed.start();
    // a faint wash of water moving past the glass
    hiss = loop(pinkBuf, 1); hissF = filt('bandpass', 900, 0.5); hissG = gain(0.025);
    hiss.connect(hissF); hissF.connect(hissG); hissG.connect(ambBus); hiss.start();
    // finger sloshing through the water
    const d = loop(pinkBuf, 0.9); dragF = filt('bandpass', 500, 0.7); dragG = gain(0);
    d.connect(dragF); dragF.connect(dragG); dragG.connect(fxBus); dragG.connect(verbIn); d.start();
    // rain wash on the surface
    const r = loop(pinkBuf, 1.2), rf = filt('highpass', 1800), rl = filt('lowpass', 6500); rainG = gain(0);
    r.connect(rf); rf.connect(rl); rl.connect(rainG); rainG.connect(ambBus); r.start();
    // siphon (low) and fresh water pouring (bright)
    const dn = loop(brownBuf, 1.3), df = filt('lowpass', 420); drainG = gain(0);
    dn.connect(df); df.connect(drainG); drainG.connect(fxBus); dn.start();
    const fl = loop(pinkBuf, 1.1); fillF = filt('bandpass', 1500, 0.45); fillG = gain(0);
    fl.connect(fillF); fillF.connect(fillG); fillG.connect(fxBus); fillG.connect(verbIn); fl.start();
  }

  A.enable = () => {
    try {
      if (!A.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        A.ctx = new AC(); build();
      }
      if (A.ctx.state === 'suspended') A.ctx.resume();
      A.on = true;
      master.gain.setTargetAtTime(J.settings.volume, A.ctx.currentTime, 0.5);
      return true;
    } catch (e) { A.on = false; return false; }
  };
  A.disable = () => {
    A.on = false;
    if (A.ctx && master) { master.gain.setTargetAtTime(0, A.ctx.currentTime, 0.15); setTimeout(() => { if (!A.on && A.ctx) A.ctx.suspend(); }, 700); }
  };
  A.setVolume = (v) => { J.settings.volume = v; if (A.on && master) master.gain.setTargetAtTime(v, A.ctx.currentTime, 0.1); };
  A.setLevels = () => { if (!A.ctx) return; const t = A.ctx.currentTime; ambBus.gain.setTargetAtTime(J.settings.ambience, t, 0.2); fxBus.gain.setTargetAtTime(J.settings.effects, t, 0.2); };
  A.pause = (p) => { if (!A.ctx) return; if (p) A.ctx.suspend(); else if (A.on) A.ctx.resume(); };

  // ---------- the bubble "blip" ----------
  let budget = 0;
  function blip(when, x, f, dur, g, rise, bus, wet) {
    if (budget <= 0) return;
    budget--;
    const ctx = A.ctx, o = ctx.createOscillator(), e = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, when);
    o.frequency.exponentialRampToValueAtTime(f * rise, when + dur);
    e.gain.setValueAtTime(0.0001, when);
    e.gain.exponentialRampToValueAtTime(g, when + 0.003);
    e.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(e);
    let out = e;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = J.clamp(x * 2 - 1, -0.85, 0.85); e.connect(p); out = p; }
    out.connect(bus || fxBus);
    if (wet !== 0) { const s = gain(wet === undefined ? 0.8 : wet); out.connect(s); s.connect(verbIn); }
    o.start(when); o.stop(when + dur + 0.03);
  }
  const rnd = J.rand;
  // a small cloud of bubbles: size (0 small, 1 large) picks the pitch
  function cloud(x, n, size, g, spread, bus) {
    const t = A.ctx.currentTime;
    for (let i = 0; i < n; i++) {
      const s = J.clamp(size + rnd(-0.25, 0.25), 0, 1);
      const f = 2600 * Math.pow(0.16, s) * rnd(0.85, 1.15);
      blip(t + Math.random() * spread, x + rnd(-0.05, 0.05), f, 0.025 + s * 0.07, g * rnd(0.5, 1), 1.18 + s * 0.25, bus);
    }
  }
  function noiseBurst(x, type, f, q, g, dur) {
    const ctx = A.ctx, t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = pinkBuf;
    const b = filt(type, f, q), e = gain(0.0001);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + 0.015); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(e);
    let out = e; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = J.clamp(x * 2 - 1, -0.85, 0.85); e.connect(p); out = p; }
    out.connect(fxBus); const w = gain(0.6); out.connect(w); w.connect(verbIn);
    s.start(t, Math.random() * 3, dur + 0.05);
  }

  // ---------- continuous layers, every frame ----------
  let dragLevel = 0;
  A.frame = (dt, st) => {
    if (!A.on || !A.ctx) return;
    budget = 14;
    const ctx = A.ctx, t = ctx.currentTime, env = J.env, set = J.settings;
    const still = J.life.finger.stillness ? 0.55 : 1, night = 0.55 + 0.45 * env.amb;
    bedF.frequency.setTargetAtTime(220 + 70 * Math.sin(t * 0.09) + 40 * Math.sin(t * 0.31), t, 0.4);
    hissG.gain.setTargetAtTime((0.018 + 0.03 * set.filter) * still * night, t, 0.5);
    dragLevel += (st.drag - dragLevel) * Math.min(1, dt * 8);
    dragG.gain.setTargetAtTime(Math.min(0.16, dragLevel * 0.00018), t, 0.06);
    dragF.frequency.setTargetAtTime(320 + Math.min(1400, dragLevel * 0.7), t, 0.08);
    rainG.gain.setTargetAtTime(0.035 * env.rain * still, t, 0.8);
    drainG.gain.setTargetAtTime(st.drain * 0.12, t, 0.1);
    fillG.gain.setTargetAtTime(st.fill * 0.09, t, 0.1);
    fillF.frequency.setTargetAtTime(1300 + 500 * Math.sin(t * 2.7), t, 0.1);
    // granular bubble streams
    const stream = (key, rate, make) => { acc[key] += rate * dt; let n = 0; while (acc[key] >= 1 && n < 6) { acc[key] -= 1; n++; make(t + Math.random() * dt); } if (acc[key] > 3) acc[key] = 0; };
    const amb = ambBus;
    // filter outlet: a quiet trickle near the upper left
    stream('trickle', (4 + set.filter * 16) * still * night, (w) => blip(w, 0.15 + Math.random() * 0.1, rnd(700, 2200), rnd(0.015, 0.04), rnd(0.004, 0.012), 1.22, amb, 0.9));
    stream('gloop', 0.25 * still * night, (w) => blip(w, Math.random(), rnd(180, 420), rnd(0.07, 0.12), rnd(0.008, 0.018), 1.35, amb));
    // air stone behind the big stone on the right
    stream('stone', set.bubbles * 7 * still * night, (w) => blip(w, 0.72 + Math.random() * 0.08, rnd(380, 1100), rnd(0.03, 0.06), rnd(0.004, 0.011), 1.28, amb, 0.7));
    // sloshing when a finger moves through the water
    stream('drag', Math.min(28, dragLevel / 40), (w) => blip(w, J.clamp((J.life.finger.sx || 0) / J.view.W, 0, 1), rnd(260, 900), rnd(0.04, 0.09), rnd(0.012, 0.03), 1.3));
    // raindrops ring as tiny bright bubbles on the surface
    stream('rain', 45 * env.rain * still, (w) => blip(w, Math.random(), rnd(2200, 5200), rnd(0.008, 0.02), rnd(0.003, 0.009), 1.12, amb, 0.5));
    stream('drain', st.drain * 10, (w) => blip(w, 0.86, rnd(110, 320), rnd(0.07, 0.14), rnd(0.02, 0.04), 1.4));
    stream('fill', st.fill * 40, (w) => blip(w, 0.12 + Math.random() * 0.05, rnd(500, 3000), rnd(0.02, 0.06), rnd(0.008, 0.022), 1.2));
  };

  // ---------- touches and events ----------
  const ready = () => A.on && A.ctx;
  A.splash = (x, k) => { if (!ready()) return; budget = Math.max(budget, 10); noiseBurst(x, 'lowpass', 900 + k * 900, 0.6, 0.05 + k * 0.08, 0.3 + k * 0.25); cloud(x, 3 + Math.round(k * 5), 0.55, 0.03 + k * 0.03, 0.14); };
  A.plip = (x) => { if (!ready()) return; budget = Math.max(budget, 6); cloud(x, 3, 0.45, 0.03, 0.08); };
  A.bubble = (x, r) => { if (!ready()) return; budget = Math.max(budget, 2); const t = A.ctx.currentTime; blip(t, x, 1700 / (1 + r * 0.6), 0.05, 0.012, 1.25, ambBus, 0.8); };
  A.pop = (x) => { if (!ready()) return; budget = Math.max(budget, 4); const t = A.ctx.currentTime; blip(t, x, rnd(1500, 2200), 0.035, 0.04, 1.35); blip(t + 0.02, x, rnd(2400, 3000), 0.02, 0.015, 1.2); };
  A.eat = (x) => { if (!ready()) return; budget = Math.max(budget, 2); blip(A.ctx.currentTime, x, rnd(1000, 1500), 0.03, 0.012, 1.3, fxBus, 0.4); };
  A.tick = (x, k) => { if (!ready()) return; budget = Math.max(budget, 2); blip(A.ctx.currentTime, x, rnd(380, 520), 0.06, 0.02 * k + 0.01, 1.2); };
  A.sand = (x) => { if (!ready()) return; noiseBurst(x, 'bandpass', 420, 0.8, 0.05, 0.45); budget = Math.max(budget, 4); cloud(x, 2, 0.8, 0.015, 0.2); };
  A.raindrop = () => {};
  A.thunder = () => {
    if (!ready()) return;
    const ctx = A.ctx, t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = brownBuf;
    const f = filt('lowpass', 120), e = gain(0.0001), lfo = ctx.createOscillator(), lg = gain(40);
    lfo.frequency.value = 0.7; lfo.connect(lg); lg.connect(f.frequency);
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.28, t + 0.8); e.gain.exponentialRampToValueAtTime(0.0001, t + 6.5);
    s.connect(f); f.connect(e); e.connect(ambBus); const w = gain(0.5); e.connect(w); w.connect(verbIn);
    s.start(t, Math.random() * 2, 7); lfo.start(t); lfo.stop(t + 7);
  };
})();
