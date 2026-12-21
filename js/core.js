/* AquaZen · core: namespace, helpers, settings, moods, projection */
(function () {
  'use strict';
  const J = (window.J = {});

  // ---------- small helpers ----------
  J.rand = (a, b) => a + Math.random() * (b - a);
  J.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  J.lerp = (a, b, t) => a + (b - a) * t;
  J.sstep = (a, b, x) => { const t = J.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  J.seeded = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const P = new Float32Array(1024);
  { const r = J.seeded(11); for (let i = 0; i < 1024; i++) P[i] = r() * 2 - 1; }
  J.noise = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return P[i & 1023] * (1 - u) + P[(i + 1) & 1023] * u; };
  J.wrapAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  J.rgba = (c, a) => 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : a) + ')';
  J.mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  J.shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

  J.reducedMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  J.coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);

  // ---------- settings (persisted when storage exists) ----------
  const KEY = 'aquazen.v1';
  const defaults = {
    mood: 'afternoon', autoMood: false, soundOn: false, volume: 0.6, haptics: true,
    quality: J.coarse ? 'balanced' : 'high', name: '', trust: 0.2,
    clarity: 0.75, filter: 0.4, bubbles: 0.5,
    fishSize: 1.7, proximity: 0.55, species: null,
    population: 'lively', plants: 'natural', food: 'flakes', blackwater: 0, brightness: 1, drift: false, ambience: 0.8, effects: 0.8,
  };
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('jolbela.v1') || '{}') || {}; } catch (e) { saved = {}; }
  try { const hot = window.claude && window.claude.hot && window.claude.hot.data; if (hot && hot.settings) saved = Object.assign(saved, hot.settings); } catch (e) {}
  J.settings = Object.assign({}, defaults, saved);
  J.save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(J.settings)); } catch (e) {}
  };
  try { window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => ({ settings: J.settings })); } catch (e) {}

  // ---------- moods ----------
  // tint/exposure act on the lit scene; fog = water colour; caus/ray = light from above;
  // spec = sparkle of moving water; act = fish activity; amb = ambience loudness.
  J.MOODS = {
    morning:   { tint: [1.03, 1.0, 0.9],  expo: 1.0,  fog: [0.62, 0.72, 0.64], fogAmt: 0.16, caus: 0.55, causCol: [1.0, 0.9, 0.68], ray: 0.6,  rayCol: [1.0, 0.88, 0.62], spec: 0.8, specCol: [1.0, 0.95, 0.85], air: [0.55, 0.55, 0.5],  act: 0.9,  amb: 1.0, shadow: 0.25, rain: 0, fire: 0, thunder: 0, glowParticles: 0 },
    afternoon: { tint: [1.0, 1.02, 1.0],  expo: 1.08, fog: [0.04, 0.32, 0.41], fogAmt: 0.05, caus: 0.8,  causCol: [0.95, 1.0, 0.94], ray: 0.64, rayCol: [0.9, 1.0, 0.95], spec: 0.85, specCol: [1.0, 1.0, 1.0], air: [0.6, 0.62, 0.6],  act: 1.0,  amb: 1.0, shadow: 0.1, rain: 0, fire: 0, thunder: 0, glowParticles: 0 },
    golden:    { tint: [1.14, 0.94, 0.7], expo: 1.0,  fog: [0.48, 0.32, 0.16], fogAmt: 0.12, caus: 0.7,  causCol: [1.0, 0.74, 0.38], ray: 0.72, rayCol: [1.0, 0.68, 0.32], spec: 0.9, specCol: [1.0, 0.8, 0.5],  air: [0.6, 0.45, 0.3], act: 0.88, amb: 0.95, shadow: 0.85, rain: 0, fire: 0, thunder: 0, glowParticles: 0 },
    monsoon:   { tint: [0.8, 0.88, 0.97], expo: 0.86, fog: [0.3, 0.38, 0.45], fogAmt: 0.17, caus: 0.22, causCol: [0.8, 0.9, 1.0],  ray: 0.07, rayCol: [0.8, 0.88, 1.0],  spec: 1.0, specCol: [0.85, 0.92, 1.0], air: [0.34, 0.38, 0.42], act: 0.82, amb: 0.9, shadow: 0.0, rain: 1, fire: 0, thunder: 1, glowParticles: 0 },
    midnight:  { tint: [0.42, 0.56, 0.92], expo: 0.86, fog: [0.03, 0.07, 0.17], fogAmt: 0.24, caus: 0.16, causCol: [0.6, 0.75, 1.0],  ray: 0.14, rayCol: [0.55, 0.7, 1.0],  spec: 1.1, specCol: [0.8, 0.88, 1.0], air: [0.1, 0.13, 0.22], act: 0.55, amb: 0.6, shadow: 0.0, rain: 0, fire: 0, thunder: 0, glowParticles: 0 },
    firefly:   { tint: [0.4, 0.56, 0.62], expo: 0.78,  fog: [0.02, 0.08, 0.09], fogAmt: 0.24, caus: 0.08, causCol: [0.7, 1.0, 0.8],  ray: 0.0,  rayCol: [0.7, 1.0, 0.8],   spec: 0.7, specCol: [0.85, 1.0, 0.85], air: [0.06, 0.1, 0.1], act: 0.6,  amb: 0.7, shadow: 0.0, rain: 0, fire: 1, thunder: 0, glowParticles: 1 },
  };
  J.MOOD_ORDER = ['morning', 'afternoon', 'golden', 'monsoon', 'midnight', 'firefly'];
  J.MOOD_NAMES = { morning: 'Morning mist', afternoon: 'Quiet afternoon', golden: 'Golden hour', monsoon: 'Monsoon', midnight: 'Midnight blue', firefly: 'Firefly night' };

  // live environment, eased toward the chosen mood over ~7 s
  const clone = (m) => JSON.parse(JSON.stringify(m));
  J.env = clone(J.MOODS[J.settings.mood] || J.MOODS.afternoon);
  J.envFrom = clone(J.env);
  J.envTo = J.MOODS[J.settings.mood] || J.MOODS.afternoon;
  J.envT = 1;
  J.setMood = (name, instant) => {
    if (!J.MOODS[name]) return;
    J.settings.mood = name; J.save();
    J.envFrom = clone(J.env); J.envTo = J.MOODS[name]; J.envT = instant ? 1 : 0;
    if (instant) J.env = clone(J.envTo);
  };
  J.updateEnv = (dt) => {
    if (J.envT >= 1) return;
    J.envT = Math.min(1, J.envT + dt / 7);
    const t = J.sstep(0, 1, J.envT), a = J.envFrom, b = J.envTo, e = J.env;
    for (const k in b) {
      if (Array.isArray(b[k])) for (let i = 0; i < 3; i++) e[k][i] = a[k][i] + (b[k][i] - a[k][i]) * t;
      else e[k] = a[k] + (b[k] - a[k]) * t;
    }
  };
  J.moodForClock = () => {
    const h = new Date().getHours();
    if (h >= 5 && h < 9) return 'morning';
    if (h >= 9 && h < 16) return 'afternoon';
    if (h >= 16 && h < 19) return 'golden';
    if (h >= 19 && h < 23) return 'firefly';
    return 'midnight';
  };

  // ---------- view / projection ----------
  // World: x right, y down (CSS px), Z depth in px (0 = front glass, D = back glass).
  const V = (J.view = { W: 1, H: 1, cx: 0, cy: 0, D: 1, k: 0.4, surf0: 0, floor: 0, slope: 0, u: 1, level: 1, mobile: false });
  J.layout = (W, H) => {
    V.eye = 0;
    V.W = W; V.H = H; V.mobile = J.coarse || Math.min(W, H) <= 560;
    V.cx = W * 0.5; V.cy = H * (V.mobile ? 0.4 : 0.42);
    V.k = V.mobile ? 0.36 : 0.42;
    V.D = Math.min(W, H) * 0.9;
    V.camDist = (V.D * (1 - V.k)) / V.k;
    V.surf0 = H * 0.012; V.floor = H * 0.975; V.slope = H * 0.05;
    V.u = J.clamp(Math.sqrt(W * H) / 600, 0.72, 1.7);
    V.fishK = V.mobile ? 1.15 : 1.0;
  };
  // true perspective: the eye sits camDist in front of the glass (matches the Three.js camera)
  J.pz = (Z) => V.camDist / (V.camDist + Z);
  J.sx = (x, Z) => V.cx + V.eye + (x - V.cx - V.eye) * J.pz(Z);
  J.sy = (y, Z) => V.cy + (y - V.cy) * J.pz(Z);
  J.ux = (sx, Z) => V.cx + V.eye + (sx - V.cx - V.eye) / J.pz(Z);
  J.uy = (sy, Z) => V.cy + (sy - V.cy) / J.pz(Z);
  J.floorY = (x, Z) => V.floor - (Z / V.D) * V.slope + Math.sin(x * 0.011 + Z * 0.02) * 3 + Math.sin(x * 0.031 - 1) * 1.5;
  J.surfY = () => V.floor - (V.floor - V.surf0) * V.level;
  J.surfScreen = (Z) => J.sy(J.surfY(), Z);
  // fog factor by depth (more haze far back, more when the water is less clear)
  J.haze = (Z) => J.clamp(0.04 + 0.5 * Math.pow(Z / V.D, 1.25) * (1.25 - J.settings.clarity * 0.5), 0, 0.85);
  J.FOG = [30, 82, 86];
  J.fogged = (c, Z) => J.mix3(c, J.FOG, J.haze(Z));
})();
