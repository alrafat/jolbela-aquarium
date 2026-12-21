/* AquaZen · life: fish, shrimp, snails, bubbles, drifting particles, sediment, food, fireflies */
(function () {
  'use strict';
  const J = window.J;
  const L = (J.life = { fish: [], shrimp: [], snails: [], bubbles: [], parts: [], sed: [], food: [], flies: [], puffs: [], schools: {} });
  const TILT = 0.24; // the eye looks very slightly down into the tank
  let nextId = 1;

  // ---------- species ----------
  const SP = {
    neon: {
      len: 23, thick: 0.09, spd: [34, 56], max: 165, depth: [0.28, 0.6], school: 1.0, soc: 1.0,
      top: [0.035, 0.05, 0.07, 0.09, 0.105, 0.115, 0.12, 0.118, 0.105, 0.08, 0.03],
      bot: [0.035, 0.05, 0.075, 0.1, 0.12, 0.13, 0.13, 0.12, 0.1, 0.075, 0.03],
      dorsal: [0.62, 0.48, 0.1], anal: [0.42, 0.2, 0.07], tail: 0.24, fork: 0.11, eye: 0.052,
      cols: { d: [74, 84, 66], f: [158, 176, 178], b: [214, 220, 214], fin: [210, 225, 230], iris: [60, 150, 190] },
      cur: [0.15, 0.4], sens: [0.6, 0.95],
    },
    harlequin: {
      len: 29, thick: 0.1, spd: [30, 50], max: 150, depth: [0.18, 0.5], school: 0.7, soc: 0.75,
      top: [0.04, 0.06, 0.09, 0.13, 0.16, 0.175, 0.18, 0.17, 0.145, 0.1, 0.035],
      bot: [0.04, 0.06, 0.09, 0.12, 0.15, 0.17, 0.175, 0.16, 0.13, 0.09, 0.035],
      dorsal: [0.6, 0.46, 0.12], anal: [0.42, 0.24, 0.08], tail: 0.26, fork: 0.12, eye: 0.05,
      cols: { d: [138, 96, 74], f: [228, 156, 122], b: [238, 210, 194], fin: [236, 150, 120], iris: [190, 70, 50] },
      cur: [0.25, 0.5], sens: [0.5, 0.85],
    },
    gourami: {
      len: 44, thick: 0.075, spd: [18, 32], max: 120, depth: [0.15, 0.7], school: 0, soc: 0,
      top: [0.05, 0.08, 0.13, 0.18, 0.22, 0.24, 0.245, 0.23, 0.19, 0.13, 0.05],
      bot: [0.05, 0.08, 0.14, 0.2, 0.24, 0.26, 0.25, 0.22, 0.17, 0.11, 0.045],
      dorsal: [0.66, 0.16, 0.12], anal: [0.62, 0.1, 0.14], tail: 0.27, fork: 0.02, eye: 0.056,
      cols: { d: [178, 112, 36], f: [242, 178, 62], b: [252, 218, 142], fin: [236, 170, 80], iris: [200, 120, 40] },
      cur: [0.85, 0.9], sens: [0.3, 0.4],
    },
    cory: {
      len: 29, thick: 0.16, spd: [14, 26], max: 110, depth: [0.9, 1.0], school: 0.4, soc: 0.5, bottom: true,
      top: [0.04, 0.06, 0.1, 0.15, 0.2, 0.24, 0.26, 0.25, 0.21, 0.15, 0.06],
      bot: [0.035, 0.05, 0.07, 0.09, 0.1, 0.11, 0.11, 0.105, 0.1, 0.08, 0.05],
      dorsal: [0.66, 0.54, 0.16], anal: [0.36, 0.24, 0.06], tail: 0.24, fork: 0.09, eye: 0.048,
      cols: { d: [112, 104, 86], f: [176, 166, 146], b: [228, 222, 206], fin: [200, 194, 176], iris: [120, 110, 80] },
      cur: [0.25, 0.45], sens: [0.45, 0.75],
    },
  };
  Object.assign(SP, {
    ember: {
      len: 17, thick: 0.1, spd: [30, 52], max: 150, depth: [0.3, 0.66], school: 0.9, soc: 0.9,
      top: [0.04, 0.055, 0.08, 0.105, 0.125, 0.135, 0.14, 0.135, 0.115, 0.085, 0.035],
      bot: [0.04, 0.055, 0.085, 0.115, 0.135, 0.145, 0.145, 0.135, 0.11, 0.08, 0.035],
      dorsal: [0.62, 0.48, 0.11], anal: [0.42, 0.2, 0.08], tail: 0.25, fork: 0.11, eye: 0.06,
      cols: { d: [188, 86, 48], f: [242, 112, 58], b: [252, 172, 120], fin: [250, 118, 66], iris: [230, 90, 40] },
      cur: [0.2, 0.45], sens: [0.55, 0.9],
    },
    rummy: {
      len: 25, thick: 0.09, spd: [38, 60], max: 170, depth: [0.36, 0.64], school: 1.0, soc: 1.3,
      top: [0.035, 0.05, 0.07, 0.09, 0.105, 0.115, 0.12, 0.118, 0.105, 0.08, 0.03],
      bot: [0.035, 0.05, 0.075, 0.1, 0.115, 0.125, 0.125, 0.115, 0.1, 0.075, 0.03],
      dorsal: [0.62, 0.48, 0.1], anal: [0.42, 0.2, 0.07], tail: 0.25, fork: 0.12, eye: 0.05,
      cols: { d: [150, 160, 150], f: [206, 214, 208], b: [236, 238, 232], fin: [236, 236, 236], iris: [210, 40, 40] },
      cur: [0.15, 0.35], sens: [0.6, 0.95],
    },
    guppy: {
      len: 21, thick: 0.1, spd: [22, 40], max: 130, depth: [0.1, 0.45], school: 0.15, soc: 0.3,
      top: [0.05, 0.06, 0.08, 0.1, 0.12, 0.13, 0.135, 0.13, 0.115, 0.09, 0.04],
      bot: [0.05, 0.06, 0.08, 0.1, 0.12, 0.14, 0.15, 0.14, 0.12, 0.09, 0.04],
      dorsal: [0.5, 0.3, 0.16], anal: [0.42, 0.28, 0.07], tail: 0.55, fork: 0.0, eye: 0.06,
      cols: { d: [118, 128, 138], f: [178, 188, 198], b: [226, 226, 220], fin: [240, 120, 60], iris: [60, 60, 60] },
      cur: [0.5, 0.8], sens: [0.4, 0.7],
    },
    rainbow: {
      len: 46, thick: 0.07, spd: [30, 50], max: 160, depth: [0.18, 0.55], school: 0.6, soc: 0.6,
      top: [0.05, 0.07, 0.11, 0.16, 0.21, 0.24, 0.245, 0.22, 0.17, 0.11, 0.04],
      bot: [0.05, 0.07, 0.1, 0.14, 0.18, 0.2, 0.2, 0.18, 0.14, 0.09, 0.035],
      dorsal: [0.56, 0.28, 0.13], anal: [0.56, 0.14, 0.11], tail: 0.24, fork: 0.07, eye: 0.06,
      cols: { d: [64, 76, 150], f: [116, 128, 204], b: [244, 190, 88], fin: [244, 170, 60], iris: [224, 224, 224] },
      cur: [0.4, 0.65], sens: [0.4, 0.7],
    },
  });
  // Shape profiles run from the caudal peduncle to the mouth.
  Object.assign(SP, {
    betta: {
      len: 37, thick: 0.105, spd: [16, 30], max: 102, depth: [0.13, 0.48], school: 0, soc: 0,
      top: [.055,.079,.11,.14,.16,.17,.162,.14,.124,.09,.03],
      bot: [.05,.075,.104,.13,.16,.18,.19,.18,.145,.095,.03],
      dorsal: [.56,.06,.24], anal: [.71,.04,.29], tail: .68, spread: .58, fork: 0, eye: .058,
      cols: { d: [26,20,100], f: [25,126,241], b: [213,38,112], fin: [218,30,122], iris: [100,252,235] },
      cur: [.62,.91], sens: [.29,.46],
    },
    angel: {
      len: 43, thick: .09, spd: [17,32], max: 112, depth: [.25,.59], school: .15, soc: .25,
      top: [.05,.09,.18,.29,.36,.39,.36,.29,.19,.11,.04],
      bot: [.05,.09,.18,.27,.34,.37,.33,.27,.19,.1,.03],
      dorsal: [.55,.1,.4], anal: [.55,.09,.36], tail: .31, spread: .22, fork: .04, eye: .064,
      cols: { d: [236,106,12], f: [255,234,181], b: [234,243,255], fin: [251,186,85], iris: [255,133,18] },
      cur: [.47,.68], sens: [.35,.62],
    },
    discus: {
      len: 42, thick: .115, spd: [15,28], max: 92, depth: [.29,.66], school: .39, soc: .48,
      top: [.065,.186,.294,.357,.392,.406,.39,.342,.264,.151,.05],
      bot: [.065,.185,.287,.36,.389,.391,.365,.321,.26,.16,.046],
      dorsal: [.76,.05,.086], anal: [.69,.05,.085], tail: .20, spread: .143, fork: 0, eye: .067,
      cols: { d: [20,61,153], f: [14,213,220], b: [38,108,173], fin: [255,93,57], iris: [252,80,31] },
      cur: [.36,.58], sens: [.51,.68],
    },
    whale: {
      len: 118, thick: .146, spd: [28,42], max: 89, depth: [.29,.59], school: 0, soc: .24,
      top: [.032,.044,.057,.08,.105,.124,.135,.13,.112,.088,.032],
      bot: [.031,.042,.051,.064,.086,.096,.104,.098,.086,.066,.026],
      dorsal: [.54,.35,.145], anal: [.26,.15,.055], tail: .235, fork: .15, spread: .24, eye: .023,
      cols: { d:[16,44,83], f:[37,107,143], b:[228,244,233], fin:[26,70,110], iris:[166,228,238] },
      cur: [.54,.84], sens: [.08,.22],
    },
    loach: {
      len: 34, thick: .125, spd: [26,43], max: 146, depth: [.62,.86], school: .64, soc: .72,
      top: [.06,.073,.102,.145,.18,.2,.215,.19,.145,.075,.014],
      bot: [.048,.065,.076,.09,.105,.11,.116,.113,.099,.08,.04],
      dorsal: [.59,.37,.14], anal: [.37,.21,.073], tail: .27, fork: .12, eye: .052,
      cols: { d: [239,87,20], f: [255,158,12], b: [255,218,95], fin: [255,65,24], iris: [251,182,42] },
      cur: [.48,.73], sens: [.33,.72],
    },
  });

  L.SP = SP;
  L.ORDER = ['whale', 'betta', 'angel', 'discus', 'loach', 'neon', 'ember', 'rummy', 'harlequin', 'guppy', 'rainbow', 'gourami', 'cory'];

  L.names = {
    whale: 'Whale shark',
    betta: 'Halfmoon betta', angel: 'Koi angelfish', discus: 'Turquoise discus', loach: 'Clown loach',
    neon: 'Neon tetra', ember: 'Ember tetra', rummy: 'Rummy-nose tetra',
    harlequin: 'Harlequin rasbora', guppy: 'Fancy guppy', rainbow: 'Boesemani rainbowfish',
    gourami: 'Honey gourami', cory: 'Corydoras',
  };
  L.limit = 90;
  L.facts = {
    whale: ['Rhincodon typus', 'Warm oceans worldwide', 'Typically 5–10 m', 'Open ocean', 'The largest fish on Earth filters plankton from the water. Each whale shark has a unique constellation of spots.'],
    betta: ['Betta splendens', 'Mainland Southeast Asia', '6–7 cm', 'Upper water', 'The halfmoon is a domestic variety with a broad fan tail. Bettas can breathe air and are territorial.'],
    angel: ['Pterophyllum scalare', 'Amazon basin', '12–15 cm', 'Midwater', 'A koi-patterned variety of freshwater angelfish. The long pelvic fins sense nearby surfaces.'],
    discus: ['Symphysodon spp.', 'Amazon basin', '15–20 cm', 'Midwater', 'The turquoise variety has intricate wavy markings. Young discus feed on mucus produced by their parents.'],
    loach: ['Chromobotia macracanthus', 'Sumatra and Borneo', '20–30 cm', 'Lower water', 'A sociable forager that uses barbels to find food among stones. Clown loaches sometimes rest on their sides.'],
    neon: ['Paracheirodon innesi', 'Amazon basin', '3–4 cm', 'Midwater', 'Follows the school. Its blue stripe reflects light from microscopic plates.'],
    ember: ['Hyphessobrycon amandae', 'Araguaia basin, Brazil', '2 cm', 'Midwater', 'Shelters in fine leaves and picks tiny prey from the water.'],
    rummy: ['Petitella bleheri', 'Amazon and Orinoco basins', '4–5 cm', 'Midwater', 'An active swimmer that turns in close formation with its school.'],
    harlequin: ['Trigonostigma heteromorpha', 'Southeast Asia', '4–5 cm', 'Midwater', 'In the wild, pairs lay eggs beneath broad leaves.'],
    guppy: ['Poecilia reticulata', 'Northeastern South America', '3–6 cm', 'Upper water', 'Picks food from the surface. Females give birth to live young.'],
    rainbow: ['Melanotaenia boesemani', 'Ayamaru lakes, New Guinea', '8–12 cm', 'Open water', 'Cruises in groups. Mature males develop vivid blue and orange flanks.'],
    gourami: ['Trichogaster chuna', 'India and Bangladesh', '5–6 cm', 'Upper water', 'Explores with threadlike pelvic fins and can breathe air at the surface.'],
    cory: ['Corydoradinae', 'South America', 'Varies by species', 'Substrate', 'Searches soft sand with sensitive barbels and occasionally gulps air.'],
  };
  L.label = f => f.record.name || L.names[f.sp] + ' · ' + f.record.number;

  // Keep the other schools in reserve so a selection never resets the tank.
  L.selectSpecies = (selection) => {
    const enabled = L.ORDER.filter(sp => Array.isArray(selection) && selection.includes(sp));
    J.settings.species = enabled.length ? enabled : L.ORDER.slice();
    L.fish = L.stock.filter(f => J.settings.species.includes(f.sp));
    L.groups = Object.fromEntries(L.ORDER.map(sp => [sp, L.fish.filter(f => f.sp === sp)]));
    L.companion = L.groups.gourami[0];
    for (const f of L.groups.gourami) f.companion = f === L.companion;
    if (!L.fish.includes(L.touched)) L.touched = null;
  };

  L.touchFish = (f, x, y) => {
    L.touched = f;
    f.visit = 7;
    f.visitSide = Math.cos(f.yaw) >= 0 ? -1 : 1;
    f.touchX = x; f.touchY = y;
    f.pend = f.flee = f.rest = 0;
    f.gape = 0.35;
    L.bubblesAtScreen(x, y, 3, f.Z);
    if (f.companion) J.settings.trust = Math.min(1, J.settings.trust + 0.02);
  };

  // Sample several positions in each species' preferred water layer. Leave
  // space for silhouettes at the front glass, even between different schools.
  function spawn(S, Z, len) {
    const V = J.view;
    let best, score = -1;
    for (let trial = 0; trial < 20; trial++) {
      const sx = V.W * (S === SP.whale ? J.rand(.36,.64) : J.rand(0.09, 0.91));
      const x = J.ux(sx, Z), yf = J.rand(S.depth[0], S.depth[1]);
      const floor = J.floorY(x, Z);
      const y = S.bottom ? floor - len * S.bot[6] : J.lerp(J.surfY(), floor, yf);
      const sy = J.sy(y, Z);
      let space = 2;
      for (const other of L.fish) {
        const pt = toScreen(other);
        const span = len * J.pz(Z) + other.len * J.pz(other.Z);
        space = Math.min(space, Math.hypot(sx - pt.x, 2.4 * (sy - pt.y)) / span);
      }
      if (S === SP.gourami) space *= 1 - Math.abs(sx / V.W - 0.5);
      if (space > score) { best = { x, y, yf }; score = space; }
      if (score > 0.88) break;
    }
    return best;
  }

  // ---------- population ----------
  function presetCounts() {
    const V = J.view;
    const area = J.clamp((V.W * V.H) / (390 * 844), 0.6, 1.6);
    const pop = { calm: 0.65, lively: 1, busy: 1.4 }[J.settings.population] || 1;
    const k = area * pop * (V.mobile ? 0.44 : 0.57);
    return { whale: 1, betta: 1, angel: 1, discus: 1, loach: V.mobile ? 2 : 3, neon: Math.round(10 * k), ember: Math.round(9 * k), rummy: Math.round(8 * k), harlequin: Math.round(6 * k), guppy: Math.round(5 * k), rainbow: Math.max(2, Math.round(3 * k)), gourami: 1, cory: Math.round(6 * Math.min(k, 1.4)) };
  }

  function bodyLength(sp, baseLen) {
    const size = baseLen * J.settings.fishSize;
    return sp === 'whale' ? Math.min(size, J.view.W * .54, J.view.H * .82) : size;
  }

  function createFish(record) {
    const { sp, number } = record, S = SP[sp], V = J.view, u = V.u, D = V.D;
    const Z = D * (sp === 'gourami' || S.spread ? J.rand(0.11, 0.24) : J.rand(0.12, 0.88 - 0.56 * J.settings.proximity));
    const baseLen = S.len * u * V.fishK * J.rand(0.9, 1.1);
    const len = bodyLength(sp, baseLen);
    const { x, y, yf } = spawn(S, Z, len);
    const f = {
      kind: 'fish', id: nextId++, sp, S, x, y, Z,
      record, vx: 0, vy: 0, vz: J.rand(-5, 5), yaw: Math.random() < 0.5 ? 0 : Math.PI, pitch: 0, bend: 0,
      ph: Math.random() * 6.28, amp: 0.06, baseLen, len,
      cur: J.rand(S.cur[0], S.cur[1]), sens: J.rand(S.sens[0], S.sens[1]), soc: S.soc * J.rand(0.8, 1.1),
      spd: J.rand(S.spd[0], S.spd[1]) * u, restK: J.rand(0.2, 1), yf,
      flee: 0, fdx: 0, fdy: 0, fdz: 0, fturn: 0, pend: 0, pendX: 0, pendY: 0, pendS: 0,
      wx: x, wy: y, wz: Z, wt: 0, rest: 0, full: J.rand(0, 0.3), gape: 0, att: false, orb: Math.random() * 6.28,
      state: 'wander', stateT: J.rand(4, 10), nameT: 0, fin: Math.random() * 6.28, forage: 0, air: J.rand(60, 200), hue: J.rand(-1, 1),
    };
    f.vx = Math.cos(f.yaw) * f.spd;
    if (sp === 'cory') {
      f.spots = [];
      for (let k = 0; k < 16; k++) f.spots.push([J.rand(0.15, 0.75), J.rand(-0.5, 0.7), J.rand(0.012, 0.025)]);
    }
    if (sp === 'guppy') f.variant = (number - 1) % 5;
    return f;
  }

  // Persist identities, not transient positions, so rotating a phone or
  // rebuilding the plants never renames a fish or resurrects a removed one.
  L.saveStock = () => {
    J.settings.roster = L.stock.map(f => f.record);
    J.save();
  };
  function newFish(sp, manual) {
    const number = 1 + L.stock.reduce((n, f) => f.sp === sp ? Math.max(n, f.record.number) : n, 0);
    const f = createFish({ sp, number, name: '', manual });
    L.stock.push(f);
    return f;
  }
  L.addFish = sp => {
    if (L.stock.length >= L.limit || !L.ORDER.includes(sp)) return;
    J.settings.population = 'custom';
    const f = newFish(sp, true);
    L.selectSpecies([...J.settings.species, sp]);
    L.saveStock();
    return f;
  };
  L.removeFish = f => {
    const i = L.stock.indexOf(f);
    if (i < 0) return;
    J.settings.population = 'custom';
    L.stock.splice(i, 1);
    L.selectSpecies(J.settings.species);
    L.saveStock();
  };
  // Total changes affect visible fish only. Preserve the mix by thinning
  // the largest schools first, protecting individual additions and names.
  L.setCount = (sp, count) => {
    const pool = sp ? L.stock.filter(f => f.sp === sp) : L.fish;
    const delta = count - pool.length;
    if (!Number.isInteger(count) || count < 0 || L.stock.length + delta > L.limit || !delta) return false;
    const types = sp ? [sp] : J.settings.species;
    const sizes = Object.fromEntries(types.map(k => [k, pool.filter(f => f.sp === k).length]));
    if (delta < 0) {
      const rank = f => f.record.name ? 2 : f.record.manual ? 1 : 0;
      const rest = pool.slice().reverse(), removed = new Set();
      for (let i = 0; i < -delta; i++) {
        const f = rest.reduce((a,b) => rank(b) < rank(a) ||
          (rank(a) === rank(b) && sizes[b.sp] > sizes[a.sp]) ? b : a);
        rest.splice(rest.indexOf(f),1);
        sizes[f.sp]--;
        removed.add(f);
      }
      const names = [...removed].map(f => f.record.name).filter(Boolean);
      if (names.length && !confirm('Remove ' + removed.size + ' fish, including ' + names.join(', ') + '?')) return false;
      L.stock = L.stock.filter(f => !removed.has(f));
    } else {
      const weights = presetCounts();
      const occupied = types.filter(k => sizes[k]);
      const mix = occupied.length ? occupied : types;
      for (let i = 0; i < delta; i++) {
        const k = mix.reduce((a,b) => sizes[b]/weights[b] < sizes[a]/weights[a] ? b : a);
        newFish(k, !!sp);
        sizes[k]++;
      }
    }
    J.settings.population = 'custom';
    L.selectSpecies(sp && delta > 0 ? [...J.settings.species, sp] : J.settings.species);
    L.saveStock();
    return true;
  };
  L.applyPreset = () => {
    const counts = presetCounts();
    // Presets only replace unnamed, automatically stocked fish.
    L.stock = L.stock.filter(f => f.record.manual || f.record.name);
    for (const sp of L.ORDER) {
      const n = L.stock.filter(f => f.sp === sp).length;
      for (let i = n; i < counts[sp] && L.stock.length < L.limit; i++) newFish(sp, false);
    }
    L.selectSpecies(J.settings.species);
    L.saveStock();
  };

  // Keep the same fish, names, tail phases and projected positions on resize.
  function reframe(old) {
    const V = J.view, scale = V.u * V.fishK / (old.u * old.fishK);
    for (const f of L.stock) {
      f.x *= V.W / old.W; f.y *= V.H / old.H; f.Z *= V.D / old.D;
      f.baseLen *= scale; f.len *= scale; f.spd *= V.u / old.u;
      f.wt = 0;
      if (f === L.touched) {
        f.touchX *= V.W / old.W; f.touchY *= V.H / old.H;
      }
    }
  }

  L.populate = previous => {
    const V = J.view, D = V.D, u = V.u;
    L.fish = []; L.shrimp.length = 0; L.snails.length = 0; L.parts.length = 0; L.flies.length = 0;
    const roster = J.settings.roster;
    if (L.stock && previous) {
      reframe(previous);
      L.fish = L.stock;
    } else if (roster) {
      for (const record of roster) L.fish.push(createFish(record));
    } else {
      const counts = presetCounts();
      // Upgrade the old all-species default, leaving custom tanks unchanged.
      const enabled = J.settings.species;
      if (Array.isArray(enabled) && [8, 12].includes(enabled.length) && L.ORDER.slice(-enabled.length).every(sp => enabled.includes(sp)))
        J.settings.species = L.ORDER.slice();
      for (const sp of L.ORDER) {
        for (let i = 1; i <= counts[sp]; i++) {
          const name = sp === 'gourami' ? J.settings.name : '';
          L.fish.push(createFish({ sp, number: i, name }));
        }
      }
    }
    L.stock = L.fish;
    L.selectSpecies(J.settings.species);
    const q = J.qualityMul();
    // shrimp: some walk on the sand, some on the wood, two hide in the moss
    const perches = J.world.perches;
    for (let i = 0; i < 6; i++) {
      const s = { kind: 'shrimp', id: nextId++, dir: Math.random() < 0.5 ? -1 : 1, state: 'walk', timer: J.rand(2, 6), len: J.rand(11, 14) * u * V.fishK, ph: Math.random() * 6, flick: 0, hidden: i >= 4, spd: J.rand(5, 11) * u, eat: 0 };
      if (i % 2 === 0 && perches.length) { s.perch = perches[(Math.random() * perches.length) | 0]; s.t = Math.random(); }
      else { s.perch = null; s.Z = D * J.rand(0.08, 0.6); s.x = J.ux(V.W * J.rand(0.1, 0.9), s.Z); }
      placeOnSurface(s);
      L.shrimp.push(s);
    }
    for (let i = 0; i < 2; i++) {
      const sn = { kind: 'snail', id: nextId++, dir: i ? -1 : 1, spd: J.rand(1.6, 2.8) * u, retract: 0, ph: Math.random() * 6, size: J.rand(14, 17) * u * V.fishK, perch: null, t: 0, stripe: Math.random() * 10 };
      if (i === 0) { const r = J.world.rocks[0]; sn.perch = perches.find((p) => p.kind === 'rock' && Math.abs(p.x0 - (r.x - r.r * 0.55)) < 1) || null; sn.t = 0.3; }
      if (!sn.perch) { sn.Z = D * J.rand(0.1, 0.4); sn.x = J.ux(V.W * J.rand(0.55, 0.85), sn.Z); }
      placeOnSurface(sn);
      L.snails.push(sn);
    }
    // suspended particles
    const nP = Math.round(150 * q * (J.reducedMotion ? 0.6 : 1));
    for (let i = 0; i < nP; i++) L.parts.push(newPart({}));
    for (let i = 0; i < 15; i++) L.flies.push({ x: 0, y: 0, Z: 0, ph: Math.random() * 6.28, sp: J.rand(0.3, 0.8), reset: true });
    L.schools = {};
  };

  function placeOnSurface(s) {
    if (s.perch) {
      const p = s.perch; s.t = J.clamp(s.t, 0, 1);
      s.x = J.lerp(p.x0, p.x1, s.t); s.y = J.lerp(p.y0, p.y1, s.t); s.Z = p.Z - 2; s.sz = p.sz;
    } else {
      s.y = J.floorY(s.x, s.Z); s.sz = undefined;
    }
  }

  function newPart(p) {
    const V = J.view, D = V.D;
    p.kind = 'part'; p.Z = D * Math.random(); p.x = J.ux(Math.random() * V.W, p.Z);
    const sy = J.surfY(); p.y = sy + (J.floorY(p.x, p.Z) - sy) * Math.random();
    p.vx = 0; p.vy = 0; p.s = J.rand(0.5, 1.6) * V.u; p.a = J.rand(0.18, 0.5); p.tw = Math.random() * 6.28; p.glow = Math.random() < 0.12;
    return p;
  }

  // ---------- helpers ----------
  const scr = { x: 0, y: 0 };
  function toScreen(o) { scr.x = J.sx(o.x, o.Z); scr.y = J.sy(o.y, o.Z); return scr; }
  L.toScreen = (o) => { const s = toScreen(o); return { x: s.x, y: s.y }; };
  const haptic = (ms) => { if (J.settings.haptics) try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  // ---------- finger (shared touch state, written by input.js) ----------
  L.finger = { down: false, sx: 0, sy: 0, speed: 0, still: 0, attractT: 0, stillness: false };

  L.startle = (f, sx, sy, strength, spread) => {
    const s = toScreen(f);
    let dx = s.x - sx, dy = s.y - sy; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const rot = (Math.random() < 0.5 ? -1 : 1) * J.rand(0.25, 0.8), c = Math.cos(rot), sn = Math.sin(rot);
    f.fdx = dx * c - dy * sn; f.fdy = dx * sn + dy * c; f.fdz = J.rand(-0.1, 0.8);
    f.fturn = -rot * 0.9;
    let k = (0.55 + strength * 0.9) * Math.sqrt(f.sens);
    if (f.companion) k *= 1 - J.settings.trust * 0.55;
    f.flee = Math.max(f.flee, k); f.att = false; f.rest = 0; f.state = 'wander';
    if (f.companion) J.settings.trust = Math.max(0.05, J.settings.trust - 0.015 * strength);
    if (spread) {
      for (const o of L.fish) {
        if (o === f) continue;
        const so = toScreen(o), dd = Math.hypot(so.x - sx, so.y - sy);
        if (dd < 170 * J.view.u && o.flee < 0.2) { o.pend = 0.07 + dd / 900 + Math.random() * 0.18; o.pendX = sx; o.pendY = sy; o.pendS = strength * 0.45; }
      }
    }
  };

  // fish whose body is under a screen point (front-most first)
  L.fishAt = (sx, sy) => {
    let best = null, bz = 1e9;
    for (const f of L.fish) {
      const p = J.pz(f.Z), s = toScreen(f), len = f.len * p;
      // Project the longitudinal axis with the same perspective as the model.
      const cp = Math.cos(f.pitch), dz = cp * Math.sin(f.yaw);
      const fx = Math.cos(f.yaw) * cp - (J.three3d ? (s.x - J.view.cx - J.view.eye) * dz / J.view.camDist : 0);
      const fy = -Math.sin(f.pitch) - (J.three3d ? (s.y - J.view.cy) / J.view.camDist : TILT) * dz;
      const fl = Math.hypot(fx, fy) || 1;
      const ax = fx / fl, ay = fy / fl, dx = sx - s.x, dy = sy - s.y;
      const along = dx * ax + dy * ay, across = -dx * ay + dy * ax;
      const rx = Math.max(len * (along < 0 ? 0.5 + f.S.tail : 0.52) * fl, len * 0.12) + 10;
      const ry = len * (along < -len * 0.45 ? (f.S.spread || (f.sp === 'guppy' ? 0.46 : 0.16)) : f.S.top[6]) + 10;
      const body = (along / rx) ** 2 + (across / ry) ** 2 < 1;
      const sails = f.sp === 'angel' && Math.abs(along + len*.21*fl) < len*.2 && Math.abs(across) < len*.71;
      if ((body || sails) && f.Z < bz) { bz = f.Z; best = f; }
    }
    return best;
  };
  L.bubbleAt = (sx, sy) => {
    for (const b of L.bubbles) { const s = toScreen(b); if (Math.hypot(s.x - sx, s.y - sy) < b.r * J.pz(b.Z) + 10) return b; }
    return null;
  };
  L.critterAt = (sx, sy) => {
    for (const sn of L.snails) { const s = toScreen(sn); if (Math.hypot(s.x - sx, s.y - sn.size * 0.3 - sy) < sn.size * J.pz(sn.Z) * 0.7 + 8) return sn; }
    for (const sh of L.shrimp) { if (sh.hidden) continue; const s = toScreen(sh); if (Math.hypot(s.x - sx, s.y - sh.len * 0.3 - sy) < sh.len * J.pz(sh.Z) * 0.7 + 8) return sh; }
    return null;
  };

  // ---------- bubbles ----------
  L.addBubble = (x, y, Z, r, vy) => {
    if (L.bubbles.length > 160) return;
    L.bubbles.push({ kind: 'bubble', x, y, Z, r, vy: vy || 0, ph: Math.random() * 6.28, wob: J.rand(0.6, 1.6), drift: J.rand(-7, 7) });
  };
  L.bubblesAtScreen = (sx, sy, n, Z) => {
    Z = Z === undefined ? J.view.D * J.rand(0.05, 0.2) : Z;
    for (let i = 0; i < n; i++) L.addBubble(J.ux(sx + J.rand(-8, 8), Z), J.uy(sy + J.rand(-6, 6), Z), Z + J.rand(-5, 5), J.rand(1.2, 3.4) * J.view.u, -J.rand(10, 40));
  };
  L.popBubble = (b) => {
    const i = L.bubbles.indexOf(b); if (i >= 0) L.bubbles.splice(i, 1);
    const s = toScreen(b);
    J.field.disturb(s.x, s.y, 10 + b.r * 3, -6);
    J.audio.pop(s.x / J.view.W);
    haptic(6);
  };

  // ---------- particles / sediment / food ----------
  L.kick = (sx, sy, radius, strength) => {
    for (const p of L.parts) {
      const s = toScreen(p), dx = s.x - sx, dy = s.y - sy, d = Math.hypot(dx, dy);
      if (d < radius && d > 0.1) { const k = (1 - d / radius) * strength * (1 - (p.Z / J.view.D) * 0.6); p.vx += (dx / d) * k; p.vy += (dy / d) * k; }
    }
    for (const p of L.sed) {
      const s = toScreen(p), dx = s.x - sx, dy = s.y - sy, d = Math.hypot(dx, dy);
      if (d < radius && d > 0.1) { const k = (1 - d / radius) * strength * 0.6; p.vx += (dx / d) * k; p.vy += (dy / d) * k - k * 0.3; }
    }
  };
  L.sediment = (sx, sy, Z, amount) => {
    const x = J.ux(sx, Z), y = J.floorY(x, Z), n = Math.round(14 * amount);
    for (let i = 0; i < n; i++) {
      if (L.sed.length > 220) break;
      L.sed.push({ x: x + J.rand(-4, 4), y: y - 1, Z: Z + J.rand(-6, 6), vx: J.rand(-40, 40) * amount, vy: -J.rand(20, 70) * amount, life: J.rand(2.5, 5), s: J.rand(0.7, 1.7) * J.view.u, c: Math.random() });
    }
    L.puffs.push({ x, y: y - 4, Z, r: 6 * J.view.u, a: 0.32 * Math.min(1, amount), grow: 18 * amount });
  };
  L.dropFood = (sx) => {
    const type = J.settings.food || 'flakes';
    const n = type === 'worms' ? 3 + ((Math.random() * 3) | 0) : 4 + ((Math.random() * 4) | 0);
    for (let i = 0; i < n; i++) {
      if (L.food.length > 70) break;
      const Z = J.view.D * J.rand(0.08, 0.45), x = J.ux(sx + J.rand(-14, 14), Z);
      L.food.push({
        kind: 'food', type, x, y: J.surfY() + 1, Z, vx: J.rand(-6, 6), vy: 0, rot: Math.random() * 6, c: (Math.random() * 3) | 0, floor: 0,
        float: type === 'flakes' ? J.rand(1.8, 3.6) : type === 'worms' ? J.rand(0.2, 0.6) : 0,
        sink: (type === 'pellets' ? 34 : type === 'worms' ? 20 : 12) * J.view.u * J.rand(0.85, 1.15),
        s: (type === 'pellets' ? J.rand(2.4, 3) : type === 'worms' ? J.rand(2.2, 3) : J.rand(1.6, 2.8)) * J.view.u,
      });
    }
    J.field.disturb(sx, J.surfScreen(J.view.D * 0.2), 12, -10);
    J.audio.plip(sx / J.view.W);
  };

  // ---------- update ----------
  const fing = { x: 0, y: 0, Z: 0 };
  L.update = (dt, t) => {
    const V = J.view, D = V.D, env = J.env, fg = L.finger;
    const act = env.act * (fg.stillness ? 0.62 : 1) * (J.reducedMotion ? 0.75 : 1);
    const surf = J.surfY();
    if (L.touched) {
      L.touched.visit -= dt;
      if (L.touched.visit <= 0) L.touched = null;
    }
    // finger in world space, just behind the glass
    fing.Z = D * 0.1; fing.x = J.ux(fg.sx, fing.Z); fing.y = J.clamp(J.uy(fg.sy, fing.Z), surf + 18, J.floorY(fing.x, fing.Z) - 12);
    if (fg.down && fg.still > 2.0) {
      fg.attractT -= dt;
      if (fg.attractT <= 0) { recruit(); fg.attractT = 3.5; }
      if (L.companion && L.companion.att) J.settings.trust = Math.min(1, J.settings.trust + dt * 0.006);
    } else if (!fg.down || fg.speed > 420) { for (const f of L.fish) f.att = false; fg.attractT = 0; }

    // Stagger short solo trips. Replace just one explorer at a time so
    // schoolmates never all change direction on the same frame.
    for (const sp of J.settings.species) {
      const group = L.groups[sp];
      if (!SP[sp].school || !group.length) continue;
      const slots = group.length > 1 ? Math.max(1, Math.round(group.length*.35)) : 0;
      const offset = Math.floor((t+group[0].id*2.37)*slots/15);
      group.forEach((f,i) => {
        const solo = (i+offset)%group.length < slots;
        if (solo !== f.solo) {
          f.solo = solo;
          f.wt = 0;
          f.rest = 0;
        }
        f.independence = J.lerp(f.independence || 0, solo ? 1 : 0, 1-Math.exp(-dt*1.6));
      });
    }

    // school targets drift through the open middle
    for (const sp of J.settings.species) {
      if (!SP[sp].school) continue;
      let s = L.schools[sp];
      if (!s || (s.t -= dt) <= 0) {
        const S = SP[sp], Z = D * J.rand(0.15, 0.75), x = J.ux(V.W * J.rand(0.15, 0.85), Z);
        const yf = J.rand(S.depth[0], S.depth[1]);
        s = L.schools[sp] = { x, Z, yf, t: J.rand(6, 14) };
      }
    }

    if (J.starlight.active) J.starlight.swim(dt, t);
    else for (const f of L.fish) updateFish(f, dt, t, act, surf);
    updateCritters(dt, t);
    J.habitat.update(dt, t);
    updateBubbles(dt, t, surf);
    updateParticles(dt, t, surf);
    updateFood(dt, surf);
  };

  function recruit() {
    const fg = L.finger, trust = J.settings.trust;
    let n = 0; for (const f of L.fish) if (f.att) n++;
    if (n >= 5) return;
    const want = n === 0 ? 2 : 1;
    const cands = L.fish
      .filter((f) => !f.att && f.flee <= 0 && !f.S.bottom)
      .map((f) => { const s = toScreen(f); return { f, score: f.cur + (f.companion ? 0.25 + trust * 0.6 : 0) + Math.random() * 0.35 - Math.hypot(s.x - fg.sx, s.y - fg.sy) / 1500 }; })
      .sort((a, b) => b.score - a.score);
    for (let i = 0; i < want && i < cands.length; i++) if (cands[i].score > 0.45) cands[i].f.att = true;
  }

  function updateFish(f, dt, t, act, surf) {
    const V = J.view, D = V.D, S = f.S, fg = L.finger, u = V.u;
    let ax = 0, ay = 0, az = 0;
    const floorY = J.floorY(f.x, f.Z);
    const span = floorY - surf;
    let Ts = f.spd * act * (0.85 + 0.3 * J.noise(t * 0.2 + f.id * 3.1));
    f.len = J.lerp(f.len, bodyLength(f.sp, f.baseLen), Math.min(1, dt * 9));
    f.stateT -= dt; f.wt -= dt;
    if (f.pend > 0 && (f.pend -= dt) <= 0) L.startle(f, f.pendX, f.pendY, f.pendS, false);

    // wander target
    if (f.wt <= 0 || Math.hypot(f.wx - f.x, f.wy - f.y) < 20) {
      const sch = S.school > 0 ? L.schools[f.sp] : null;
      if (f.solo && sch) {
        const center = J.sx(sch.x, sch.Z) / V.W;
        const side = center < .35 ? 1 : center > .65 ? -1 : Math.random() < .5 ? -1 : 1;
        f.wz = D * J.rand(.09,.72);
        f.wx = J.ux(V.W * (.5 + side*J.rand(.22,.39)), f.wz);
        const layer = J.clamp(J.rand(S.depth[0]-.14,S.depth[1]+.15),.1,.89);
        f.wy = J.lerp(surf,J.floorY(f.wx,f.wz),layer);
      } else if (sch && Math.random() < S.school) {
        f.wz = J.clamp(sch.Z + J.rand(-0.12, 0.12) * D, 0.08 * D, 0.92 * D);
        f.wx = sch.x + J.rand(-60, 60) * u;
        f.wy = surf + (J.floorY(f.wx, f.wz) - surf) * J.clamp(sch.yf + J.rand(-0.08, 0.08), S.depth[0], S.depth[1]);
      } else {
        f.wz = J.clamp(f.Z + J.rand(-0.3, 0.3) * D, 0.08 * D, 0.92 * D);
        f.wx = J.ux(V.W * J.rand(0.08, 0.92), f.wz);
        f.wy = surf + (J.floorY(f.wx, f.wz) - surf) * J.rand(S.depth[0], S.depth[1]);
      }
      f.wt = J.rand(3, 9);
      if (f.rest <= 0 && Math.random() < 0.18 * f.restK) f.rest = J.rand(2, 6);
    }
    if (f.rest > 0) { f.rest -= dt; Ts *= 0.18; }

    // companion moods: visit the glass, hide in the fern, rest by the wood, chase a bubble
    if (f.companion) companion(f, dt);
    if (S.bottom) corydoras(f, dt, t, floorY);

    let tx = f.wx, ty = f.wy, tz = f.wz, seekK = 1.0;
    let faceFinger = false;

    const near = J.settings.proximity;
    tz = J.lerp(tz, D * 0.1, near * 0.95);
    // food
    if (L.food.length && f.full < 0.85 && f.flee <= 0) {
      let best = null, bd = 260 * u;
      for (const fd of L.food) {
        if (S.bottom && fd.y < surf + span * 0.7) continue;
        if (!S.bottom && fd.floor > 0 && Math.random() < 0.5) continue;
        const d = Math.hypot(fd.x - f.x, fd.y - f.y, (fd.Z - f.Z) * 0.8);
        if (d < bd) { bd = d; best = fd; }
      }
      if (best) {
        tx = best.x; ty = best.y; tz = best.Z; seekK = 2.2; Ts = Math.max(Ts, f.spd * 1.9); f.rest = 0;
        const hx = f.x + Math.cos(f.yaw) * f.len * 0.45, hz = f.Z + Math.sin(f.yaw) * f.len * 0.45;
        if (Math.hypot(best.x - hx, best.y - f.y, best.Z - hz) < f.len * 0.42 + 4) {
          L.food.splice(L.food.indexOf(best), 1);
          f.full = Math.min(1.2, f.full + 0.22); f.gape = 0.35;
          J.audio.eat(toScreen(f).x / V.W);
        }
      }
    }

    // finger: hover near a still finger, follow a slow one, keep clear of a fast one
    if (fg.down && f.flee <= 0) {
      const s = toScreen(f), d = Math.hypot(s.x - fg.sx, s.y - fg.sy);
      if (fg.speed > 520 && d < 90 * u + fg.speed * 0.09) {
        L.startle(f, fg.sx, fg.sy, J.clamp(fg.speed / 1400, 0.3, 1), false);
      } else if (f.att) {
        f.orb += dt * (0.35 + f.cur * 0.4) * (f.id % 2 ? 1 : -1);
        const rr = (f.companion ? 26 : 34) * u * (1 + 0.25 * Math.sin(t * 0.7 + f.id));
        const orbit = Math.sin(t * 0.13 + f.id) > 0.55; // now and then, a slow lap around the fingertip
        tx = fing.x + Math.cos(f.orb) * rr * (orbit ? 1.4 : 1); ty = fing.y + Math.sin(f.orb * (orbit ? 1 : 0.4)) * rr * 0.6; tz = fing.Z + (orbit ? Math.sin(f.orb) * 24 : 6);
        const far = Math.hypot(tx - f.x, ty - f.y);
        seekK = 1.6; Ts = far > 70 * u ? f.spd * (1.1 + f.cur * 0.5) : f.spd * (orbit ? 0.7 : 0.35); faceFinger = !orbit && far < 90 * u; f.rest = 0;
        if (f.companion && d < 70) f.nameT = Math.max(f.nameT, 1.2);
      } else if (fg.speed > 20 && fg.speed < 380) {
        const bold = f.cur * (f.companion ? 1 + J.settings.trust : 1);
        if (bold > 0.5 && d < 280 * u) { tx = fing.x; ty = fing.y; tz = fing.Z + 20; seekK = 1.3; Ts = f.spd * 1.25; }
        else if (bold < 0.35 && d < 95 * u) { const k = (1 - d / (95 * u)) * 160; ax += ((s.x - fg.sx) / (d || 1)) * k; ay += ((s.y - fg.sy) / (d || 1)) * k; }
      }
    }

    // A gentle tap brings this fish forward. Follow a slow finger at nose distance.
    if (L.touched === f) {
      if (f.flee > 0) L.touched = null;
      else {
        if (fg.down && fg.speed < 420) {
          f.touchX = fg.sx; f.touchY = fg.sy; f.visit = 7;
        }
        tz = D * 0.07;
        const offset = f.touchX < V.W * 0.2 ? 1 : f.touchX > V.W * 0.8 ? -1 : f.visitSide;
        tx = J.ux(f.touchX, tz) + offset * f.len * 0.52;
        ty = S.bottom ? floorY - f.len * 0.13 : J.uy(f.touchY, tz);
        seekK = 4;
        Ts = Math.min(f.spd * 2.5, Math.hypot(tx - f.x, ty - f.y, tz - f.Z) * 2);
        faceFinger = fg.down && Ts < f.spd;
        f.rest = 0;
      }
    }

    // seek target
    {
      let dx = tx - f.x, dy = ty - f.y, dz = tz - f.Z; const d = Math.hypot(dx, dy, dz) || 1;
      const sp = Math.min(Ts, d * 1.5);
      ax += ((dx / d) * sp - f.vx) * 0.9 * seekK; ay += ((dy / d) * sp - f.vy) * 0.9 * seekK; az += ((dz / d) * sp * 0.7 - f.vz) * 0.9 * seekK;
    }
    // Short-range avoidance across species. Use an ellipsoid so schools
    // can pass above and below one another without intersecting.
    for (const o of L.fish) {
      if (o === f) continue;
      const r = (f.len + o.len) * 0.62;
      const dx = f.x - o.x, dy = (f.y - o.y) * 2.2, dz = (f.Z - o.Z) * 2.8;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r * r || d2 < 0.001) continue;
      const d = Math.sqrt(d2), force = 180 * (1 - d / r) / d;
      ax += dx * force; ay += dy * force; az += dz * force;
    }
    // schooling
    if (S.soc > 0 && f !== L.touched) {
      let cx = 0, cy = 0, cz = 0, avx = 0, avy = 0, avz = 0, n = 0, sx = 0, sy = 0, sz = 0;
      const R = f.len * 4.5, sep = f.len * 1.15;
      for (const o of L.fish) {
        if (o === f || o.sp !== f.sp || o.solo) continue;
        const dx = o.x - f.x, dy = o.y - f.y, dz = o.Z - f.Z, d = Math.hypot(dx, dy, dz);
        if (d < R) {
          n++; cx += o.x; cy += o.y; cz += o.Z; avx += o.vx; avy += o.vy; avz += o.vz;
          if (d < sep && d > 0.01) { const k = (sep - d) / sep; sx -= (dx / d) * k; sy -= (dy / d) * k; sz -= (dz / d) * k; }
        }
      }
      if (n) {
        const k = f.soc * (f.att ? 0.2 : 1) * (1 - (f.independence || 0));
        ax += (cx / n - f.x) * 0.5 * k + (avx / n - f.vx) * 0.7 * k + sx * 150;
        ay += (cy / n - f.y) * 0.5 * k + (avy / n - f.vy) * 0.7 * k + sy * 150;
        az += (cz / n - f.Z) * 0.3 * k + (avz / n - f.vz) * 0.5 * k + sz * 150;
      }
    }
    // obstacles (stones, driftwood)
    for (const o of J.world.obstacles) {
      const dx = f.x - o.x, dy = f.y - o.y, dz = f.Z - o.Z, m = o.r + f.len * 0.55;
      if (Math.abs(dx) > m || Math.abs(dy) > m || Math.abs(dz) > m) continue;
      const d = Math.hypot(dx, dy, dz) || 1;
      if (d < m) { const k = ((m - d) / m) * 420; ax += (dx / d) * k; ay += (dy / d) * k; az += (dz / d) * k; }
    }
    // Keep a channel near the glass without snapping fish out of their schools.
    if (near && !L.food.length && f.flee <= 0)
      az -= Math.max(0, f.Z - D * (0.94 - 0.76 * near)) * 2.5;
    // walls, surface, floor
    const xl = J.ux(26, f.Z), xr = J.ux(V.W - 26, f.Z), m = 50;
    if (f.x < xl + m) ax += (xl + m - f.x) * 3;
    if (f.x > xr - m) ax -= (f.x - (xr - m)) * 3;
    const top = surf + 16 * u, bot = floorY - (S.bottom ? 6 : 16) * u;
    if (f.y < top + 30) ay += (top + 30 - f.y) * 3;
    if (f.y > bot - 20 && !S.bottom) ay -= (f.y - (bot - 20)) * 3;
    if (f.Z < 0.07 * D) az += (0.07 * D - f.Z) * 3;
    if (f.Z > 0.93 * D) az -= (f.Z - 0.93 * D) * 3;
    // currents
    const s0 = toScreen(f), fl = J.flow.sample(s0.x, s0.y), front = 1 - (f.Z / D) * 0.6;
    ax += fl.x * 1.6 * front; ay += fl.y * 1.6 * front;
    // flight
    let maxSp = f.S.max * u;
    if (f.flee > 0) {
      f.flee -= dt;
      const c = Math.cos(f.fturn * dt), sn = Math.sin(f.fturn * dt), nx = f.fdx * c - f.fdy * sn, ny = f.fdx * sn + f.fdy * c;
      f.fdx = nx; f.fdy = ny;
      const k = Math.min(1, f.flee * 1.5);
      ax += (f.fdx * maxSp - f.vx) * 4 * k; ay += (f.fdy * maxSp * 0.8 - f.vy) * 4 * k; az += (f.fdz * maxSp * 0.5 - f.vz) * 3 * k;
      Ts = maxSp * k + Ts * (1 - k);
      if (f.flee <= 0) f.flee = 0;
    }

    // integrate
    f.vx += ax * dt; f.vy += ay * dt; f.vz += az * dt;
    f.vz *= 1 - dt * 0.6;
    const sp = Math.hypot(f.vx, f.vy, f.vz);
    if (sp > 0.001) {
      let ns = sp + (Ts - sp) * Math.min(1, dt * 1.4);
      ns = Math.min(ns, maxSp);
      const k = ns / sp; f.vx *= k; f.vy *= k; f.vz *= k;
    }
    f.x += f.vx * dt; f.y += f.vy * dt; f.Z += f.vz * dt;
    // never leave the water, the glass or the visible tank
    f.Z = J.clamp(f.Z, 0.05 * D, 0.95 * D);
    const pad = Math.min(V.W * 0.32, f.len * J.pz(f.Z) * 0.54);
    const xl2 = J.ux(pad, f.Z), xr2 = J.ux(V.W - pad, f.Z);
    if (f.x < xl2) { f.x = xl2; f.vx = Math.abs(f.vx) * 0.3; }
    if (f.x > xr2) { f.x = xr2; f.vx = -Math.abs(f.vx) * 0.3; }
    const clearance = Math.max(S.spread || 0, S.top[5] + S.dorsal[2] * 0.8);
    const fy2 = J.floorY(f.x, f.Z) - Math.max(4 * u, f.len * (S.spread ? clearance : S.bot[6]));
    const ty2 = Math.min(fy2, surf + Math.max(10 * u, f.len * clearance));
    if (f.y > fy2) { f.y = fy2; if (f.vy > 0) f.vy *= -0.2; }
    if (f.y < ty2) { f.y = ty2; if (f.vy < 0) f.vy *= -0.2; }

    // orientation follows motion, smoothly
    const hs = Math.hypot(f.vx, f.vz);
    let tYaw = f.yaw;
    if (faceFinger) tYaw = Math.atan2((fing.Z - f.Z) * 0.6, fing.x - f.x);
    else if (hs > 4) tYaw = Math.atan2(f.vz * 0.75, f.vx);
    const dyaw = J.wrapAngle(tYaw - f.yaw), maxTurn = (2.4 + (f.flee > 0 ? 7 : 0)) * dt;
    const step = J.clamp(dyaw * Math.min(1, dt * 4), -maxTurn, maxTurn);
    f.yaw = J.wrapAngle(f.yaw + step);
    f.bend += (J.clamp((step / Math.max(dt, 0.001)) * 0.09, -0.5, 0.5) - f.bend) * Math.min(1, dt * 6);
    let tPitch = J.clamp(Math.atan2(-f.vy, hs + 6), -0.55, 0.55);
    if (S.bottom && f.forage > 0) tPitch = -0.45;
    f.pitch += (tPitch - f.pitch) * Math.min(1, dt * 3);
    const spN = Math.hypot(f.vx, f.vy, f.vz);
    f.ph += dt * ((f.sp === 'whale' ? 2.1 : 4.5) + (spN / f.len) * 2.4 + (f.flee > 0 ? 9 : 0) + (f.forage > 0 ? 8 : 0));
    f.fin += dt * (3 + (f.rest > 0 || f.att ? 4 : 0));
    f.amp += (0.045 + Math.min(0.11, (spN / f.len) * 0.028) + (f.flee > 0 ? 0.06 : 0) - f.amp) * Math.min(1, dt * 4);
    f.gape = Math.max(0, f.gape - dt);
    f.full = Math.max(0, f.full - dt * 0.012);
    if (f.nameT > 0) f.nameT -= dt;
    if (f.flee > 0.3 && Math.random() < dt * 6) J.world.brush(s0.x, s0.y, f.vx * dt, f.vy * dt, false);
  }

  function companion(f, dt) {
    const W = J.world, V = J.view, D = V.D, u = V.u;
    if (f.att || f.flee > 0) return;
    if (f.stateT <= 0) {
      const trust = J.settings.trust, r = Math.random();
      f.state = r < 0.18 + trust * 0.2 ? 'glass' : r < 0.45 ? 'hide' : r < 0.62 ? 'rest' : r < 0.75 ? 'bubble' : 'wander';
      f.stateT = J.rand(6, 14);
    }
    const surf = J.surfY();
    if (f.state === 'glass') {
      f.wz = D * 0.07; f.wx = J.ux(V.W * (0.35 + 0.3 * Math.sin(f.id + J.time * 0.05)), f.wz); f.wy = surf + (J.floorY(f.wx, f.wz) - surf) * 0.45; f.wt = 1;
      if (Math.abs(f.Z - f.wz) < 30) { f.rest = Math.max(f.rest, 0.3); if (Math.random() < dt * 0.5) f.nameT = 1.5; }
    } else if (f.state === 'hide' && W.favPlant) {
      const c = W.favPlant; f.wx = c.x + 8 * u; f.wy = c.y - 34 * u; f.wz = c.Z + 30; f.wt = 1;
      if (Math.hypot(f.x - f.wx, f.y - f.wy) < 40) f.rest = Math.max(f.rest, 0.4);
    } else if (f.state === 'rest' && W.favWood) {
      f.wx = W.favWood.x; f.wy = Math.max(surf + 30, W.favWood.y); f.wz = W.favWood.Z; f.wt = 1;
      if (Math.hypot(f.x - f.wx, f.y - f.wy) < 40) f.rest = Math.max(f.rest, 0.4);
    } else if (f.state === 'bubble') {
      let best = null, bd = 300 * u;
      for (const b of L.bubbles) { const d = Math.hypot(b.x - f.x, b.y - f.y, b.Z - f.Z); if (d < bd) { bd = d; best = b; } }
      if (best) { f.wx = best.x - Math.cos(f.yaw) * 12; f.wy = best.y + 8; f.wz = best.Z; f.wt = 0.5; } else f.state = 'wander';
    }
  }

  function corydoras(f, dt, t, floorY) {
    const u = J.view.u;
    f.air -= dt;
    if (f.air <= 0 && f.forage <= 0 && f.flee <= 0) {
      // a quick dash to the surface for a gulp of air, then back down
      if (!f.airUp) { f.airUp = true; f.wx = f.x + J.rand(-30, 30); f.wy = J.surfY() + 12; f.wz = f.Z; f.wt = 6; }
      if (f.y < J.surfY() + 24) { f.airUp = false; f.air = J.rand(90, 240); f.wy = floorY - 4; f.wt = 4; J.field.disturb(toScreen(f).x, J.surfScreen(f.Z) + 2, 9, -8); }
      return;
    }
    if (!f.airUp) {
      f.wy = J.floorY(f.wx, f.wz) - 4 * u;
      if (f.forage > 0) {
        f.forage -= dt; f.vx *= 1 - dt * 3; f.vz *= 1 - dt * 3;
        if (Math.random() < dt * 2.2) { const s = toScreen(f); L.sediment(s.x + Math.cos(f.yaw) * f.len * 0.4 * J.pz(f.Z), s.y + 2, f.Z, 0.25); }
      } else if (f.y > floorY - 14 * u && Math.random() < dt * 0.12) f.forage = J.rand(1.5, 4);
    }
  }

  function updateCritters(dt, t) {
    const V = J.view, u = V.u;
    for (const s of L.shrimp) {
      if (s.hidden) continue;
      s.ph += dt; s.timer -= dt;
      if (s.flick > 0) {
        const k = dt / 0.38;
        s.flick -= dt;
        moveAlong(s, -s.dir * 70 * u * k * 0.38 / 0.38 * 1);
        if (s.flick <= 0) s.flick = 0;
        continue;
      }
      // currents can spook a shrimp
      const sc = toScreen(s), fl = J.flow.sample(sc.x, sc.y);
      if (fl.x * fl.x + fl.y * fl.y > 110 * 110 && Math.random() < dt * 3) { flickShrimp(s); continue; }
      // food on the floor nearby
      let target = null;
      for (const fd of L.food) if (fd.floor > 0 && Math.abs(fd.x - s.x) < 80 * u && Math.abs(fd.Z - s.Z) < 40) { target = fd; break; }
      if (target) {
        s.dir = target.x > s.x ? 1 : -1; s.state = 'walk';
        if (Math.abs(target.x - s.x) < 5) { L.food.splice(L.food.indexOf(target), 1); s.state = 'pick'; s.timer = 3; }
      }
      if (s.timer <= 0) {
        const r = Math.random();
        s.state = r < 0.45 ? 'pick' : r < 0.6 ? 'rest' : 'walk';
        if (Math.random() < 0.35) s.dir *= -1;
        s.timer = J.rand(2, 7);
      }
      if (s.state === 'walk') moveAlong(s, s.dir * s.spd * dt);
    }
    for (const sn of L.snails) {
      sn.ph += dt;
      if (sn.retract > 0) { sn.retract -= dt; continue; }
      moveAlong(sn, sn.dir * sn.spd * dt);
      if (Math.random() < dt * 0.01) sn.dir *= -1;
    }
  }
  function moveAlong(s, dx) {
    const V = J.view;
    if (s.perch) {
      const p = s.perch, len = Math.hypot(p.x1 - p.x0, p.y1 - p.y0) || 1;
      s.t += dx / len;
      if (s.t < 0.02 || s.t > 0.98) { s.t = J.clamp(s.t, 0.02, 0.98); s.dir *= -1; }
    } else {
      s.x += dx;
      const xl = J.ux(14, s.Z), xr = J.ux(V.W - 14, s.Z);
      if (s.x < xl || s.x > xr) { s.x = J.clamp(s.x, xl, xr); s.dir *= -1; }
    }
    placeOnSurface(s);
  }
  function flickShrimp(s) { s.flick = 0.38; s.state = 'rest'; s.timer = J.rand(1.5, 3); }
  L.touchCritter = (c) => {
    const s = toScreen(c);
    if (c.kind === 'snail') { c.retract = J.rand(4, 7); J.audio.tick(s.x / J.view.W, 0.4); }
    else { flickShrimp(c); J.audio.tick(s.x / J.view.W, 0.6); }
    haptic(8);
  };
  // touching moss or wood can wake a hidden shrimp
  L.revealShrimp = (seg) => {
    const h = L.shrimp.find((s) => s.hidden);
    if (!h || Math.random() < 0.35) return false;
    const p = J.world.perches.find((q) => q.kind === 'wood' && Math.abs(q.x0 - seg.x0) < 1) || J.world.perches[0];
    if (!p) return false;
    h.hidden = false; h.perch = p; h.t = 0.5; h.dir = Math.random() < 0.5 ? -1 : 1; h.state = 'walk'; h.timer = 4;
    placeOnSurface(h);
    return true;
  };

  function updateBubbles(dt, t, surf) {
    const V = J.view, u = V.u, set = J.settings;
    if (Math.random() < dt * set.bubbles * 0.5 && J.world.clumps.length) {
      const c = J.world.clumps[(Math.random() * J.world.clumps.length) | 0], l = c.leaves[(Math.random() * c.leaves.length) | 0];
      L.addBubble(c.x + Math.cos(l.ang) * l.len * 0.7, c.y + Math.sin(l.ang) * l.len * 0.7, c.Z - 2, J.rand(0.9, 1.6) * u, 0);
    }
    for (let i = L.bubbles.length - 1; i >= 0; i--) {
      const b = L.bubbles[i];
      const term = -(26 + b.r * 9) * u;
      b.vy += (term - b.vy) * Math.min(1, dt * 2.5);
      b.ph += dt * 7 * b.wob;
      const s = toScreen(b), fl = J.flow.sample(s.x, s.y);
      b.x += (Math.sin(b.ph) * 12 * b.wob + (b.drift || 0) + fl.x * 0.8) * dt; b.y += (b.vy + fl.y * 0.5) * dt;
      b.r += dt * 0.06;
      if (b.y <= surf + b.r) {
        L.bubbles.splice(i, 1);
        if (Math.random() < 0.6) J.field.disturb(s.x, J.surfScreen(b.Z) + 1, 6 + b.r * 2, -2.5 - b.r);
        if (Math.random() < 0.25) J.audio.bubble(s.x / V.W, b.r);
      }
    }
  }

  function updateParticles(dt, t, surf) {
    const V = J.view, D = V.D;
    const glow = J.env.glowParticles;
    for (const p of L.parts) {
      const s = toScreen(p), fl = J.flow.sample(s.x, s.y), front = 1 - (p.Z / D) * 0.6;
      p.vx += ((fl.x * front - p.vx) * 0.8 + J.rand(-6, 6)) * dt; p.vy += ((fl.y * front - p.vy) * 0.8 + J.rand(-6, 6)) * dt;
      p.x += p.vx * dt; p.y += (p.vy + 1.5) * dt; p.tw += dt * (1 + glow);
      if (p.y < surf + 2 || p.y > J.floorY(p.x, p.Z) || p.x < J.ux(-10, p.Z) || p.x > J.ux(V.W + 10, p.Z)) newPart(p);
    }
    for (let i = L.sed.length - 1; i >= 0; i--) {
      const p = L.sed[i];
      p.vy += 45 * dt; p.vx *= 1 - dt * 2.5; p.vy *= 1 - dt * 2.2;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const fy = J.floorY(p.x, p.Z);
      if (p.y > fy) { p.y = fy; p.vx = 0; p.vy = 0; p.life -= dt * 2; }
      p.life -= dt;
      if (p.life <= 0) L.sed.splice(i, 1);
    }
    for (let i = L.puffs.length - 1; i >= 0; i--) {
      const p = L.puffs[i]; p.r += p.grow * dt; p.grow *= 1 - dt * 1.2; p.a -= dt * 0.11; p.y += 2 * dt;
      if (p.a <= 0) L.puffs.splice(i, 1);
    }
    if (J.env.fire > 0.02) {
      for (const f of L.flies) {
        if (f.reset) { f.Z = D * J.rand(0.1, 0.9); f.x = J.ux(V.W * Math.random(), f.Z); f.y = surf + (J.floorY(f.x, f.Z) - surf) * J.rand(0.05, 0.9); f.reset = false; f.life = J.rand(10, 30); }
        f.ph += dt * f.sp;
        const s = toScreen(f), fl = J.flow.sample(s.x, s.y);
        f.x += (Math.sin(f.ph * 0.7) * 6 + fl.x * 0.5) * dt; f.y += (Math.cos(f.ph * 0.5) * 4 + fl.y * 0.5) * dt;
        f.life -= dt; if (f.life <= 0 || f.y < surf + 4) f.reset = true;
      }
    }
  }

  function updateFood(dt, surf) {
    for (let i = L.food.length - 1; i >= 0; i--) {
      const f = L.food[i];
      const s = toScreen(f), fl = J.flow.sample(s.x, s.y);
      if (f.float > 0) { f.float -= dt; f.y = J.surfY() + 1; f.x += (fl.x * 0.6 + f.vx) * dt; }
      else if (f.floor === 0) {
        f.vy += ((f.sink || 12 * J.view.u) - f.vy) * dt * 1.5; f.rot += dt * (f.type === 'worms' ? 6 : 1.5);
        f.x += (fl.x * 0.5 + Math.sin(f.rot * 2) * 4) * dt; f.y += (f.vy + fl.y * 0.3) * dt;
        const fy = J.floorY(f.x, f.Z) - 1;
        if (f.y >= fy) { f.y = fy; f.floor = 0.001; }
      } else { f.floor += dt; if (f.floor > 70) { L.food.splice(i, 1); continue; } }
      if (f.y < J.surfY()) f.y = J.surfY() + 1;
    }
  }

  // ---------- drawing ----------
  const X = new Float32Array(11), Y = new Float32Array(11), NX = new Float32Array(11), NY = new Float32Array(11), WW = new Float32Array(11), CX = new Float32Array(11), CY = new Float32Array(11);
  const fogc = (c, hz) => J.rgba(J.mix3(c, J.FOG, hz));
  const fogca = (c, hz, a) => J.rgba(J.mix3(c, J.FOG, hz), a);

  L.drawShadows = (g) => {
    const sh = J.env.shadow;
    for (const f of L.fish) {
      const fy = J.floorY(f.x, f.Z), h = fy - f.y;
      if (h > J.view.H * 0.45) continue;
      const p = J.pz(f.Z), off = (sh * 0.6 + 0.08) * h * 0.4;
      const sx = J.sx(f.x + off, f.Z), sy = J.sy(fy, f.Z), a = 0.16 * (1 - h / (J.view.H * 0.45)), r = f.len * p * (0.5 + h / 400);
      g.fillStyle = 'rgba(10,20,14,' + a.toFixed(3) + ')';
      g.beginPath(); g.ellipse(sx, sy, r * (1 + sh * 0.6), r * 0.18, 0, 0, 6.283); g.fill();
    }
  };

  L.drawFish = (g, f, t) => {
    const S = f.S, p = J.pz(f.Z), s = f.len * p, hz = J.haze(f.Z);
    const ox = J.sx(f.x, f.Z), oy = J.sy(f.y, f.Z);
    const cy = Math.cos(f.yaw), sy = Math.sin(f.yaw), cp = Math.cos(f.pitch), spi = Math.sin(f.pitch);
    const fx = cp * cy, fy = -spi - TILT * cp * sy;            // forward
    const sx_ = -sy, sy_ = -TILT * cy;                          // side
    const ux = spi * cy, uy = -cp;                               // up
    const n = 11;
    for (let i = 0; i < n; i++) {
      const tt = i / (n - 1), uu = tt - 0.5;
      const env = 0.12 + 0.88 * Math.pow(1 - tt, 2);
      const lat = f.amp * env * Math.sin(f.ph - (1 - tt) * 3.6) + f.bend * (0.5 - tt) * (0.5 - tt) * 0.9;
      X[i] = ox + (fx * uu + sx_ * lat) * s;
      Y[i] = oy + (fy * uu + sy_ * lat) * s;
    }
    const thick = S.thick * s;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      let tx = X[b] - X[a], ty = Y[b] - Y[a], tl = Math.hypot(tx, ty);
      let nx, ny;
      if (tl < s * 0.04) { nx = ux; ny = uy; }
      else { nx = -ty / tl; ny = tx / tl; if (nx * ux + ny * uy < 0) { nx = -nx; ny = -ny; } }
      NX[i] = nx; NY[i] = ny;
      const ht = S.top[i] * s, hb = S.bot[i] * s, h = (ht + hb) / 2;
      const A = (ux * nx + uy * ny) * h, B = (sx_ * nx + sy_ * ny) * thick;
      WW[i] = Math.sqrt(A * A + B * B);
      CX[i] = X[i] + ux * (ht - hb) / 2; CY[i] = Y[i] + uy * (ht - hb) / 2;
    }
    const at = (i, v) => [CX[i] + NX[i] * WW[i] * v, CY[i] + NY[i] * WW[i] * v];
    const C = S.cols;
    const guppy = f.sp === 'guppy';
    const fan = guppy ? [[255,133,54],[67,159,255],[255,67,88],[254,209,54],[174,105,251]][f.variant] : C.fin;
    const finC = fogca(fan, hz, guppy ? 0.82 : 0.57);

    // --- caudal fin ---
    {
      const flap = f.amp * 2.4 * Math.sin(f.ph - 3.9), cf = Math.cos(flap), sf = Math.sin(flap);
      const bx = (-fx * cf + sx_ * sf) * S.tail * s, by = (-fy * cf + sy_ * sf) * S.tail * s;
      const spread = (S.spread || S.tail * (guppy ? 0.82 : 0.55)) * s, tX = X[0], tY = Y[0];
      g.fillStyle = finC;
      g.beginPath();
      if (f.sp === 'betta') {
        const silk = g.createLinearGradient(tX,tY,tX+bx,tY+by);
        silk.addColorStop(0,'#218afa'); silk.addColorStop(.8,'#ef2780'); silk.addColorStop(1,'#ffbadf');
        g.fillStyle = silk;
        g.moveTo(tX,tY);
        for (let i = -23; i <= 23; i++) {
          const a = i * 1.47 / 23, r = 1 + .048*Math.cos(i * 2 + t);
          g.lineTo(tX + bx*Math.cos(a)*r + ux*spread*Math.sin(a), tY + by*Math.cos(a)*r + uy*spread*Math.sin(a));
        }
      } else {
        g.moveTo(tX + ux * s * 0.03, tY + uy * s * 0.03);
        g.quadraticCurveTo(tX + bx * 0.6 + ux * spread * 0.5, tY + by * 0.6 + uy * spread * 0.5, tX + bx + ux * spread, tY + by + uy * spread);
        g.lineTo(tX + bx * (1 - S.fork * 4) , tY + by * (1 - S.fork * 4));
        g.lineTo(tX + bx - ux * spread, tY + by - uy * spread);
        g.quadraticCurveTo(tX + bx * 0.6 - ux * spread * 0.5, tY + by * 0.6 - uy * spread * 0.5, tX - ux * s * 0.03, tY - uy * s * 0.03);
      }
      g.closePath(); g.fill();
      g.strokeStyle = fogca(fan, hz, 0.56); g.lineWidth = 0.65; g.stroke();
      g.save(); g.clip();
      for (let ray = -5; ray <= 5; ray++) {
        const dy = spread * ray / 5;
        const stripe = f.sp === 'rummy' && ray % 3 === 0;
        g.strokeStyle = stripe ? '#242332' : 'rgba(255,248,211,.4)';
        g.lineWidth = stripe ? s * 0.04 : s * 0.009;
        g.beginPath(); g.moveTo(tX, tY); g.lineTo(tX + bx + ux * dy, tY + by + uy * dy); g.stroke();
      }
      g.restore();

    }
    // --- dorsal + anal fins ---
    const fin = (i0, i1, height, sign, sway) => {
      const a = at(i0, sign), b = at(i1, sign), m = (i0 + i1) / 2 | 0;
      const h = height * s * (0.85 + 0.15 * Math.sin(f.fin + sway));
      const sweep = f.sp === 'angel' ? .23*s : f.sp === 'betta' ? .32*s : 0;
      const tipx = -fx*sweep + (a[0] * 0.3 + b[0] * 0.7) + NX[m] * h * sign, tipy = -fy*sweep + (a[1] * 0.3 + b[1] * 0.7) + NY[m] * h * sign;
      g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(tipx * 0.6 + a[0] * 0.4, tipy * 0.6 + a[1] * 0.4, tipx, tipy); g.lineTo(b[0], b[1]); g.closePath(); g.fill();
    };
    g.fillStyle = finC;
    const di = (v) => Math.round(v * 10);
    fin(di(S.dorsal[0]), di(S.dorsal[1]), S.dorsal[2], 1, 0);
    fin(di(S.anal[0]), di(S.anal[1]), S.anal[2], -1, 1.3);
    if (f.sp === 'neon' || f.sp === 'cory') fin(2, 1, 0.04, 1, 2); // adipose

    // --- body ---
    const body = new Path2D();
    let pt = at(0, 1); body.moveTo(pt[0], pt[1]);
    for (let i = 1; i < n; i++) { pt = at(i, 1); body.lineTo(pt[0], pt[1]); }
    const nose = [X[n - 1] + fx * s * 0.035, Y[n - 1] + fy * s * 0.035];
    body.quadraticCurveTo(nose[0] + NX[n - 1] * WW[n - 1] * 0.5, nose[1] + NY[n - 1] * WW[n - 1] * 0.5, nose[0], nose[1]);
    pt = at(n - 1, -1); body.quadraticCurveTo(nose[0] - NX[n - 1] * WW[n - 1] * 0.5, nose[1] - NY[n - 1] * WW[n - 1] * 0.5, pt[0], pt[1]);
    for (let i = n - 2; i >= 0; i--) { pt = at(i, -1); body.lineTo(pt[0], pt[1]); }
    body.closePath();
    const m = 6, top = at(m, 1), bot = at(m, -1);
    const gr = g.createLinearGradient(top[0], top[1], bot[0], bot[1]);
    gr.addColorStop(0, fogc(C.d, hz)); gr.addColorStop(0.42, fogc(C.f, hz)); gr.addColorStop(1, fogc(C.b, hz));
    g.fillStyle = gr; g.fill(body);
    // head-on view: show the body's width
    const fl = Math.hypot(fx, fy);
    if (fl < 0.45) {
      g.globalAlpha = 1 - fl / 0.45;
      g.beginPath(); g.ellipse(CX[m], CY[m], Math.max(thick * Math.abs(sy), thick * 0.6), WW[m], Math.atan2(uy, ux) + Math.PI / 2, 0, 6.283); g.fill();
      g.globalAlpha = 1;
    }

    // --- markings (clipped to the body) ---
    g.save(); g.clip(body);
    const line = (i0, i1, v, w, col) => {
      g.strokeStyle = col; g.lineWidth = Math.max(0.6, w * s); g.beginPath();
      for (let i = i0; i <= i1; i++) { const q = at(i, v); i === i0 ? g.moveTo(q[0], q[1]) : g.lineTo(q[0], q[1]); }
      g.stroke();
    };
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (f.sp === 'whale') {
      line(1,10,-.76,.064,'#ddf6f3');
      for (let i=1; i<=9; i++) {
        for (let j=0; j<6; j++) {
          const v = j*.24-.32, a = at(i,v), b = at(i+1,v);
          for (const t of [.07,.53]) {
            if (i === 7 && j < 4) continue;
            g.fillStyle = '#c3fff7'; g.beginPath();
            g.arc(J.lerp(a[0],b[0],t),J.lerp(a[1],b[1],t),s*.009,0,6.283); g.fill();
          }
        }
      }
      g.strokeStyle = '#102947'; g.lineWidth = s*.009;
      for (let i=0;i<5;i++) {
        const x = i*.19, a = at(7,.48), b = at(8,.48), c = at(7,-.56), d = at(8,-.56);
        g.beginPath(); g.moveTo(J.lerp(a[0],b[0],x),J.lerp(a[1],b[1],x));
        g.lineTo(J.lerp(c[0],d[0],x),J.lerp(c[1],d[1],x)); g.stroke();
      }
    } else if (f.sp === 'loach') {
      g.strokeStyle = '#191931'; g.lineWidth = s*.16;
      for (const i of [2,5,8]) {
        g.beginPath(); g.moveTo(...at(i,1.6)); g.lineTo(...at(i+1,-1.5)); g.stroke();
      }
    } else if (f.sp === 'angel') {
      line(3,9,.72,.27,'#ff771a');
      g.fillStyle = '#15223a';
      for (const [i,v,r] of [[2,.45,.09],[3,-.43,.11],[5,.55,.09],[6,.16,.044],[8,-.3,.044]]) {
        const pt = at(i,v);
        g.beginPath(); g.arc(...pt,s*r,0,6.283); g.fill();
      }
    } else if (f.sp === 'discus') {
      g.strokeStyle = '#d73155'; g.lineWidth = s*.026;
      for (let j = -5; j <= 5; j++) {
        g.beginPath();
        for (let i = 0; i < 10; i++) g.lineTo(...at(i,j*.16 + .092*Math.sin(j+i*2.4)));
        g.stroke();
      }
    } else if (f.sp === 'betta') {
      line(1,8,.14,.10,'#26dacd');
      line(0,7,-.64,.12,'#fa2586');
    } else if (f.sp === 'neon') {
      line(0, 5, -0.55, 0.17, fogca([214, 36, 48], hz, 0.95));
      const glint = 0.75 + 0.25 * Math.sin(t * 1.7 + f.id + f.yaw * 2);
      line(2, 9, 0.22, 0.11, fogca([40, 150, 255], hz, 0.45 * glint));
      line(2, 9, 0.22, 0.055, fogca([120, 230, 255], hz, 0.95 * glint));
    } else if (f.sp === 'rummy') {
      line(8, 10, 0, 0.28, fogca([228, 35, 49], hz, 0.94));
    } else if (f.sp === 'rainbow') {
      line(0, 4, 0, 0.52, fogca([250, 167, 43], hz, 0.96));
      line(5, 10, 0, 0.48, fogca([72, 104, 220], hz, 0.65));
    } else if (guppy) {
      line(0, 4, 0, 0.18, fogca(fan, hz, 0.8));
    } else if (f.sp === 'harlequin') {
      g.fillStyle = fogca([24, 18, 28], hz, 0.92);
      const a = at(6, 0.62), b = at(6, -0.62), c = at(1, -0.05), d = at(1, 0.22);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.closePath(); g.fill();
      line(6, 9, 0.1, 0.06, fogca([255, 190, 150], hz, 0.3));
    } else if (f.sp === 'gourami') {
      line(1, 9, 0.62, 0.05, fogca([255, 220, 120], hz, 0.35));
      const th = at(8, -0.55); g.fillStyle = fogca([200, 110, 30], hz, 0.35); g.beginPath(); g.ellipse(th[0], th[1], s * 0.1, s * 0.05, Math.atan2(fy, fx), 0, 6.283); g.fill();
      // the companion's own mark: a small pale crescent behind the eye
      const mk = at(7, 0.35); g.fillStyle = fogca([255, 244, 214], hz, 0.85);
      g.beginPath(); g.ellipse(mk[0], mk[1], s * 0.035, s * 0.022, Math.atan2(fy, fx), 0, 6.283); g.fill();
    } else if (f.sp === 'cory') {
      g.fillStyle = fogca([60, 54, 44], hz, 0.75);
      for (const sp of f.spots) { const q = at(Math.round(sp[0] * 10), sp[1]); g.beginPath(); g.arc(q[0], q[1], sp[2] * s, 0, 6.283); g.fill(); }
      line(8, 9, 0.2, 0.08, fogca([50, 45, 38], hz, 0.6));
    }
    // scale sheen that catches the light as the fish turns
    const sheen = (0.12 + 0.12 * Math.sin(t * 1.3 + f.yaw * 3 + f.id)) * (J.env.spec || 1);
    line(2, 8, 0.38, 0.06, J.rgba(J.mix3([255, 255, 255], J.env.specCol.map((v) => v * 255), 0.4), sheen));
    g.restore();

    // gill
    const gl = at(8, 0.55), gb = at(8, -0.55), gm = at(7, 0);
    g.strokeStyle = fogca(J.shade(C.f, 0.6), hz, 0.32 + 0.12 * Math.sin(t * 5 + f.id));
    g.lineWidth = Math.max(0.5, s * 0.012);
    g.beginPath(); g.moveTo(gl[0], gl[1]); g.quadraticCurveTo(gm[0], gm[1], gb[0], gb[1]); g.stroke();

    // pectoral fin, fluttering
    {
      const q = at(7, -0.2), flap = 0.6 + 0.4 * Math.sin(f.fin * 2.2);
      g.fillStyle = finC;
      g.beginPath(); g.ellipse(q[0] - fx * s * 0.05, q[1] - fy * s * 0.05, s * 0.09 * flap + 0.5, s * 0.03 + 0.4, Math.atan2(fy, fx) + 0.5, 0, 6.283); g.fill();
    }
    // gourami's long feeler fins
    if (f.sp === 'gourami') {
      const q = at(8, -0.9), w = Math.sin(t * 1.4 + f.id) * 0.15;
      g.strokeStyle = fogca([240, 190, 110], hz, 0.6); g.lineWidth = Math.max(0.6, s * 0.012);
      g.beginPath(); g.moveTo(q[0], q[1]);
      g.quadraticCurveTo(q[0] - fx * s * 0.35 + uy * s * 0.0, q[1] - fy * s * 0.35 - uy * s * 0.15, q[0] - fx * s * (0.7 + w) - ux * s * 0.1, q[1] - fy * s * (0.7 + w) - uy * s * (0.08 + w));
      g.stroke();
    }
    if (f.sp === 'angel' || f.sp === 'betta') {
      g.strokeStyle = fogca(C.fin,hz,.96); g.lineWidth = s*.019;
      for (const offset of [-.04,.04]) {
        const q = at(7,-.9), l = f.sp === 'angel' ? .55 : .3;
        g.beginPath(); g.moveTo(...q);
        g.quadraticCurveTo(q[0],q[1]+s*l*.75,q[0]-fx*s*(.35+offset),q[1]+s*(l+offset));
        g.stroke();
      }
    }
    // cory barbels
    if (f.sp === 'cory' || f.sp === 'loach') {
      const q = at(10, -0.6);
      g.strokeStyle = fogca([200, 190, 170], hz, 0.7); g.lineWidth = 0.6;
      g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + fx * s * 0.05 - ux * s * 0.07, q[1] + fy * s * 0.05 - uy * s * 0.07);
      g.moveTo(q[0], q[1]); g.lineTo(q[0] - ux * s * 0.08, q[1] - uy * s * 0.08); g.stroke();
    }
    // eye
    if (fl > 0.2) {
      const e = at(9, 0.22), r = S.eye * s;
      g.fillStyle = fogc(C.iris, hz); g.beginPath(); g.arc(e[0], e[1], r, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(6,8,10,0.95)'; g.beginPath(); g.arc(e[0] + fx * r * 0.15, e[1] + fy * r * 0.15, r * 0.68, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(e[0] - r * 0.25, e[1] - r * 0.3, Math.max(0.5, r * 0.24), 0, 6.283); g.fill();
    } else {
      // seen head-on: both eyes
      for (const sgn of [-1, 1]) {
        const e = [CX[9] + sx_ * thick * 0.9 * sgn, CY[9] - WW[9] * 0.2], r = S.eye * s * 0.9;
        g.fillStyle = 'rgba(6,8,10,0.9)'; g.beginPath(); g.arc(e[0], e[1], r, 0, 6.283); g.fill();
      }
    }
    // mouth
    if (f.gape > 0) { g.fillStyle = 'rgba(20,10,10,0.8)'; g.beginPath(); g.arc(nose[0], nose[1], s * 0.022 * Math.sin((f.gape / 0.35) * Math.PI) + 0.4, 0, 6.283); g.fill(); }

  };

  L.drawShrimp = (g, s, t) => {
    if (s.hidden) return;
    const p = J.pz(s.Z), sc = toScreen(s), k = s.len * p, rs = J.rs, hz = J.haze(s.Z);
    const curl = s.flick > 0 ? Math.sin((s.flick / 0.38) * Math.PI) : 0;
    const hop = curl * 10 * J.view.u;
    // contact shadow
    g.fillStyle = 'rgba(10,14,10,0.25)'; g.beginPath(); g.ellipse(sc.x, sc.y, k * 0.55, k * 0.1, 0, 0, 6.283); g.fill();
    g.setTransform(rs * k * s.dir, 0, 0, rs * k, rs * sc.x, rs * (sc.y - hop));
    const lw = 1 / k;
    const body = fogca([206, 34, 42], hz, 0.9), dark = fogca([140, 18, 26], hz, 0.95), light = fogca([255, 140, 130], hz, 0.5);
    // legs
    g.strokeStyle = body; g.lineWidth = lw * 0.8; g.beginPath();
    for (let i = 0; i < 5; i++) { const lx = -0.05 + i * 0.09, w = Math.sin(s.ph * 9 + i) * (s.state === 'walk' ? 0.04 : 0.01); g.moveTo(lx, -0.18); g.lineTo(lx + 0.03 + w, -0.02 + curl * 0.1); }
    g.stroke();
    // abdomen segments
    g.fillStyle = body;
    for (let i = 0; i < 6; i++) {
      const a = 0.1 + i * 0.16 + curl * 0.35 * i / 5;
      const x = 0.02 - Math.sin(a) * 0.12 - i * 0.075, y = -0.34 + i * 0.03 + Math.pow(i / 5, 2) * 0.12 + curl * i * 0.04;
      g.beginPath(); g.ellipse(x, y, 0.09 - i * 0.008, 0.12 - i * 0.012, 0.3 + i * 0.12, 0, 6.283); g.fill();
    }
    // tail fan
    g.beginPath(); g.moveTo(-0.42, -0.2 + curl * 0.2); g.lineTo(-0.58, -0.28 + curl * 0.25); g.lineTo(-0.56, -0.08 + curl * 0.2); g.closePath(); g.fill();
    // carapace
    g.beginPath(); g.ellipse(0.24, -0.33, 0.25, 0.16, -0.08, 0, 6.283); g.fill();
    g.fillStyle = dark; g.beginPath(); g.ellipse(0.12, -0.44, 0.18, 0.05, -0.1, 0, 6.283); g.fill();
    g.fillStyle = light; g.beginPath(); g.ellipse(0.26, -0.4, 0.12, 0.035, -0.1, 0, 6.283); g.fill();
    // eye + rostrum + antennae
    g.fillStyle = 'rgba(10,6,6,0.95)'; g.beginPath(); g.arc(0.43, -0.38, 0.035, 0, 6.283); g.fill();
    g.strokeStyle = body; g.lineWidth = lw * 0.9;
    g.beginPath(); g.moveTo(0.46, -0.4); g.lineTo(0.62, -0.45);
    const aw = Math.sin(t * 2.1 + s.id) * 0.12;
    g.moveTo(0.47, -0.4); g.quadraticCurveTo(0.8, -0.75 + aw, 1.25, -0.6 + aw);
    g.moveTo(0.47, -0.38); g.quadraticCurveTo(0.85, -0.5 - aw, 1.2, -0.2 - aw);
    g.stroke();
    if (s.state === 'pick') {
      const c = Math.sin(s.ph * 14) * 0.03;
      g.lineWidth = lw * 1.1; g.beginPath(); g.moveTo(0.38, -0.22); g.lineTo(0.5, -0.06 + c); g.moveTo(0.34, -0.22); g.lineTo(0.47, -0.04 - c); g.stroke();
    }
    g.setTransform(rs, 0, 0, rs, 0, 0);
  };

  L.drawSnail = (g, sn, t) => {
    const p = J.pz(sn.Z), sc = toScreen(sn), k = sn.size * p, rs = J.rs, hz = J.haze(sn.Z);
    g.fillStyle = 'rgba(10,14,10,0.3)'; g.beginPath(); g.ellipse(sc.x, sc.y, k * 0.6, k * 0.1, 0, 0, 6.283); g.fill();
    g.setTransform(rs * k * sn.dir, 0, 0, rs * k, rs * sc.x, rs * sc.y);
    const out = sn.retract > 0 ? 0 : 1;
    if (out) {
      g.fillStyle = fogca([170, 168, 155], hz, 0.95);
      g.beginPath(); g.ellipse(0.06, -0.05, 0.56, 0.07, 0, 0, 6.283); g.fill();
      g.strokeStyle = fogca([150, 148, 136], hz, 0.95); g.lineWidth = 0.035;
      const w = Math.sin(t * 1.3 + sn.ph) * 0.04;
      g.beginPath(); g.moveTo(0.5, -0.08); g.quadraticCurveTo(0.62, -0.2, 0.72 + w, -0.32); g.moveTo(0.45, -0.08); g.quadraticCurveTo(0.52, -0.22, 0.58 - w, -0.34); g.stroke();
    }
    const sh = new Path2D(); sh.ellipse(-0.05, -0.3 + (out ? 0 : 0.06), 0.42, 0.3, -0.05, 0, 6.283);
    const gr = g.createLinearGradient(0, -0.6, 0, 0);
    gr.addColorStop(0, fogc([196, 160, 60], hz)); gr.addColorStop(1, fogc([96, 74, 24], hz));
    g.fillStyle = gr; g.fill(sh);
    g.save(); g.clip(sh);
    g.strokeStyle = fogca([30, 24, 10], hz, 0.85); g.lineWidth = 0.07;
    for (let i = 0; i < 6; i++) { const x = -0.45 + i * 0.16 + Math.sin(sn.stripe + i) * 0.03; g.beginPath(); g.moveTo(x, -0.62); g.quadraticCurveTo(x + 0.18, -0.3, x - 0.02, 0.05); g.stroke(); }
    g.fillStyle = 'rgba(255,255,240,0.25)'; g.beginPath(); g.ellipse(-0.12, -0.45, 0.16, 0.06, -0.3, 0, 6.283); g.fill();
    g.restore();
    g.setTransform(rs, 0, 0, rs, 0, 0);
  };

  let bubbleSprite = null;
  function makeBubbleSprite() {
    const c = J.makeCanvas(64, 64), g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    gr.addColorStop(0, 'rgba(220,245,255,0.05)'); gr.addColorStop(0.7, 'rgba(220,245,255,0.12)'); gr.addColorStop(0.92, 'rgba(240,252,255,0.75)'); gr.addColorStop(1, 'rgba(240,252,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(32, 32, 30, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.ellipse(23, 21, 6, 4, -0.6, 0, 6.283); g.fill();
    bubbleSprite = c;
  }
  L.drawBubble = (g, b) => {
    if (!bubbleSprite) makeBubbleSprite();
    const s = toScreen(b), r = b.r * J.pz(b.Z) * (1 + Math.sin(b.ph * 1.3) * 0.08);
    g.globalAlpha = 1 - J.haze(b.Z) * 0.8;
    g.drawImage(bubbleSprite, s.x - r, s.y - r * 1.04, r * 2, r * 2.08);
    g.globalAlpha = 1;
  };
  L.drawPart = (g, p) => {
    const s = toScreen(p), sz = p.s * J.pz(p.Z);
    const tw = 0.7 + 0.3 * Math.sin(p.tw), a = p.a * tw * (1 - J.haze(p.Z) * 0.7) * (L.finger.stillness ? 1.4 : 1);
    g.fillStyle = 'rgba(236,232,210,' + a.toFixed(3) + ')';
    g.fillRect(s.x, s.y, sz, sz);
  };
  L.drawFood = (g, f) => {
    const s = toScreen(f), r = f.s * J.pz(f.Z), cols = ['rgba(196,98,40,0.95)', 'rgba(150,140,60,0.95)', 'rgba(180,60,40,0.95)'];
    g.fillStyle = cols[f.c];
    g.beginPath(); g.moveTo(s.x + Math.cos(f.rot) * r, s.y + Math.sin(f.rot) * r * 0.6);
    g.lineTo(s.x + Math.cos(f.rot + 2.3) * r * 0.8, s.y + Math.sin(f.rot + 2.3) * r * 0.6);
    g.lineTo(s.x + Math.cos(f.rot + 4.1) * r, s.y + Math.sin(f.rot + 4.1) * r * 0.6); g.closePath(); g.fill();
  };
  L.drawSediment = (g) => {
    for (const p of L.puffs) {
      const s = toScreen(p), r = p.r * J.pz(p.Z);
      const gr = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      gr.addColorStop(0, 'rgba(170,148,110,' + Math.max(0, p.a).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(170,148,110,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(s.x, s.y, r, 0, 6.283); g.fill();
    }
    for (const p of L.sed) {
      const s = toScreen(p), a = Math.min(1, p.life) * 0.8;
      g.fillStyle = p.c < 0.5 ? 'rgba(196,172,132,' + a.toFixed(3) + ')' : 'rgba(150,128,96,' + a.toFixed(3) + ')';
      g.fillRect(s.x, s.y, p.s, p.s);
    }
  };

  // glow layer (fireflies + glowing motes), drawn additively after the mood lighting
  let glowSprite = null;
  L.drawGlow = (g, W, H, t) => {
    const k = J.env.fire;
    if (k < 0.02) return false;
    if (!glowSprite) {
      glowSprite = J.makeCanvas(64, 64); const c = glowSprite.getContext('2d');
      const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,252,210,1)'); gr.addColorStop(0.15, 'rgba(225,250,160,0.7)'); gr.addColorStop(0.45, 'rgba(170,240,150,0.12)'); gr.addColorStop(1, 'rgba(120,255,160,0)');
      c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    }
    g.globalCompositeOperation = 'lighter';
    for (const f of L.flies) {
      if (f.reset) continue;
      const s = toScreen(f), p = J.pz(f.Z), pulse = Math.pow(0.5 + 0.5 * Math.sin(f.ph * 2.3), 3);
      const r = (3.2 + 3.2 * pulse) * p * J.view.u;
      g.globalAlpha = k * (0.2 + 0.8 * pulse) * Math.min(1, f.life) * 0.85;
      g.drawImage(glowSprite, s.x - r, s.y - r, r * 2, r * 2);
    }
    g.globalAlpha = k * 0.45;
    for (const p of L.parts) {
      if (!p.glow) continue;
      const s = toScreen(p), r = 1.8 * J.pz(p.Z) * J.view.u * (0.6 + 0.4 * Math.sin(p.tw * 1.7));
      g.drawImage(glowSprite, s.x - r, s.y - r, r * 2, r * 2);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    return true;
  };
})();
