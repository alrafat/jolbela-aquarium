/* Jolbela · sound: everything is synthesised with the Web Audio API (no audio files) */
(function () {
  'use strict';
  const J = window.J;
  const A = (J.audio = { ctx: null, on: false });
  let master, comp, noiseBuf, brownBuf, amb, ambF, ambG, hum, humG, dragG, dragF, rainG, rainF, drainG, fillG, fillF, lastOne = 0, oneCount = 0;

  function makeNoise(ctx, brown) {
    const len = ctx.sampleRate * 3, buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch); let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
      }
    }
    return buf;
  }
  function loop(buf, rate) { const s = A.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate || 1; s.loopStart = Math.random(); return s; }

  function build() {
    const ctx = A.ctx;
    master = ctx.createGain(); master.gain.value = 0;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = makeNoise(ctx, false); brownBuf = makeNoise(ctx, true);
    // underwater ambience: slow-breathing low noise
    amb = loop(brownBuf, 0.8); ambF = ctx.createBiquadFilter(); ambF.type = 'lowpass'; ambF.frequency.value = 380; ambG = ctx.createGain(); ambG.gain.value = 0.22;
    amb.connect(ambF); ambF.connect(ambG); ambG.connect(master); amb.start();
    // filter hum: two quiet sines + a breath of band noise
    humG = ctx.createGain(); humG.gain.value = 0.0; humG.connect(master);
    for (const [f, g] of [[50, 0.5], [100, 0.25], [150, 0.08]]) { const o = ctx.createOscillator(); o.frequency.value = f; const og = ctx.createGain(); og.gain.value = g; o.connect(og); og.connect(humG); o.start(); }
    hum = loop(noiseBuf, 1); const hf = ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 900; hf.Q.value = 0.6; const hg = ctx.createGain(); hg.gain.value = 0.25; hum.connect(hf); hf.connect(hg); hg.connect(humG); hum.start();
    // finger moving through water
    const d = loop(noiseBuf, 1); dragF = ctx.createBiquadFilter(); dragF.type = 'bandpass'; dragF.frequency.value = 500; dragF.Q.value = 0.8; dragG = ctx.createGain(); dragG.gain.value = 0;
    d.connect(dragF); dragF.connect(dragG); dragG.connect(master); d.start();
    // rain on the surface
    const r = loop(noiseBuf, 1); rainF = ctx.createBiquadFilter(); rainF.type = 'highpass'; rainF.frequency.value = 1400; const rl = ctx.createBiquadFilter(); rl.type = 'lowpass'; rl.frequency.value = 7000; rainG = ctx.createGain(); rainG.gain.value = 0;
    r.connect(rainF); rainF.connect(rl); rl.connect(rainG); rainG.connect(master); r.start();
    // draining (low gurgle) and refilling (bright pour)
    const dn = loop(brownBuf, 1.4); const df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 520; drainG = ctx.createGain(); drainG.gain.value = 0;
    dn.connect(df); df.connect(drainG); drainG.connect(master); dn.start();
    const fl = loop(noiseBuf, 1); fillF = ctx.createBiquadFilter(); fillF.type = 'bandpass'; fillF.frequency.value = 1300; fillF.Q.value = 0.5; fillG = ctx.createGain(); fillG.gain.value = 0;
    fl.connect(fillF); fillF.connect(fillG); fillG.connect(master); fl.start();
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
      master.gain.setTargetAtTime(J.settings.volume, A.ctx.currentTime, 0.4);
      return true;
    } catch (e) { A.on = false; return false; }
  };
  A.disable = () => {
    A.on = false;
    if (A.ctx && master) { master.gain.setTargetAtTime(0, A.ctx.currentTime, 0.15); setTimeout(() => { if (!A.on && A.ctx) A.ctx.suspend(); }, 600); }
  };
  A.setVolume = (v) => { J.settings.volume = v; if (A.on && master) master.gain.setTargetAtTime(v, A.ctx.currentTime, 0.1); };
  A.pause = (p) => { if (!A.ctx) return; if (p) A.ctx.suspend(); else if (A.on) A.ctx.resume(); };

  // continuous layers, set every frame from main.js
  let dragLevel = 0;
  A.frame = (dt, s) => {
    if (!A.on || !A.ctx) return;
    const t = A.ctx.currentTime, env = J.env, still = J.life.finger.stillness ? 0.6 : 1;
    ambG.gain.setTargetAtTime(0.2 * env.amb * still, t, 0.5);
    ambF.frequency.setTargetAtTime(320 + 120 * Math.sin(t * 0.11) + 60 * Math.sin(t * 0.37), t, 0.3);
    humG.gain.setTargetAtTime(0.012 * J.settings.filter * still * env.amb, t, 0.5);
    dragLevel += (s.drag - dragLevel) * Math.min(1, dt * 8);
    dragG.gain.setTargetAtTime(Math.min(0.32, dragLevel * 0.00035), t, 0.05);
    dragF.frequency.setTargetAtTime(380 + Math.min(1800, dragLevel * 0.9), t, 0.08);
    rainG.gain.setTargetAtTime(0.09 * env.rain * still, t, 0.6);
    drainG.gain.setTargetAtTime(s.drain * (0.16 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 2.1)), t, 0.05);
    fillG.gain.setTargetAtTime(s.fill * 0.14, t, 0.1);
    fillF.frequency.setTargetAtTime(1100 + 500 * Math.sin(t * 3.1), t, 0.1);
  };

  function limited() {
    const now = performance.now();
    if (now - lastOne > 1000) { lastOne = now; oneCount = 0; }
    return ++oneCount > 14;
  }
  function pan(node, x) { if (A.ctx.createStereoPanner) { const p = A.ctx.createStereoPanner(); p.pan.value = J.clamp(x * 2 - 1, -0.9, 0.9); node.connect(p); return p; } return node; }

  function noiseHit(x, freq, q, gain, dur, type) {
    if (!A.on || !A.ctx || limited()) return;
    const ctx = A.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); pan(g, x).connect(master);
    s.start(t, Math.random() * 2, dur + 0.05);
  }
  function chirp(x, f0, f1, gain, dur) {
    if (!A.on || !A.ctx || limited()) return;
    const ctx = A.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.8);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); pan(g, x).connect(master); o.start(t); o.stop(t + dur + 0.02);
  }

  A.splash = (x, k) => { noiseHit(x, 700 + k * 900, 0.9, 0.06 + k * 0.12, 0.25 + k * 0.3); if (k > 0.4) chirp(x, 300 + Math.random() * 200, 700, 0.03 * k, 0.09); };
  A.plip = (x) => { noiseHit(x, 2200, 1.4, 0.05, 0.12); chirp(x, 900, 1600, 0.02, 0.05); };
  A.bubble = (x, r) => chirp(x, 280 + 900 / (r + 1), 900 + 1400 / (r + 1), 0.028, 0.07);
  A.pop = (x) => { chirp(x, 1400, 2600, 0.04, 0.04); noiseHit(x, 4200, 2, 0.03, 0.05); };
  A.eat = (x) => noiseHit(x, 3000, 3, 0.04, 0.04);
  A.tick = (x, k) => noiseHit(x, 1800, 2.5, 0.04 * k + 0.02, 0.06);
  A.sand = (x) => noiseHit(x, 420, 0.7, 0.07, 0.35, 'lowpass');
  A.raindrop = (x) => { if (Math.random() < 0.5) noiseHit(x, 2500 + Math.random() * 2500, 3, 0.012, 0.05); };
  A.thunder = () => {
    if (!A.on || !A.ctx) return;
    const ctx = A.ctx, t = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = brownBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 140;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
    s.connect(f); f.connect(g); g.connect(master); s.start(t, 0, 6);
  };
})();
