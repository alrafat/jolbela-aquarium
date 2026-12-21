/* AquaZen · world: the aquascape (sand, stones, driftwood, plants) — built once per size, drawn every frame */
(function () {
  'use strict';
  const J = window.J;
  const Wd = (J.world = {});

  J.makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  // sprite = small offscreen canvas holding a static object, drawn in screen coords
  function sprite(x, y, w, h, Z, draw) {
    const rs = J.rs, c = J.makeCanvas(w * rs, h * rs), g = c.getContext('2d');
    g.setTransform(rs, 0, 0, rs, -x * rs, -y * rs);
    draw(g);
    return { kind: 'sprite', c, x, y, w, h, Z };
  }

  // ---------- leaf shapes (unit space: base at 0,0, tip at 1,0) ----------
  const LEAF = {};
  function leafPaths() {
    const an = new Path2D();
    an.moveTo(0, -0.03); an.lineTo(0.3, -0.03);
    an.bezierCurveTo(0.36, -0.55, 0.86, -0.5, 1, 0);
    an.bezierCurveTo(0.86, 0.5, 0.36, 0.55, 0.3, 0.03); an.lineTo(0, 0.03); an.closePath();
    const jf = new Path2D();
    jf.moveTo(0, 0);
    jf.bezierCurveTo(0.18, -0.42, 0.55, -0.38, 0.78, -0.18);
    jf.quadraticCurveTo(0.9, -0.08, 1, 0);
    jf.quadraticCurveTo(0.9, 0.08, 0.78, 0.18);
    jf.bezierCurveTo(0.55, 0.38, 0.18, 0.42, 0, 0); jf.closePath();
    LEAF.anubias = an; LEAF.fern = jf;
  }
  leafPaths();

  Wd.build = () => {
    const V = J.view, W = V.W, H = V.H, D = V.D, u = V.u, rs = J.rs;
    const R = J.seeded(4242 + (V.mobile ? 7 : 0));
    const big = Math.sqrt(W * H);
    Wd.sprites = []; Wd.obstacles = []; Wd.perches = []; Wd.vallis = []; Wd.clumps = []; Wd.tufts = []; Wd.floaters = []; Wd.segs = []; Wd.rocks = [];

    // ---------- driftwood ----------
    const segs = Wd.segs;
    const topLimit = V.surf0 + H * 0.12;
    Wd.chains = [];
    function grow(x, y, z, ang, len, r, depth) {
      if (segs.length > (depth >= 2 ? 999 : 190)) return;
      const chain = []; Wd.chains.push(chain);
      let px = x, py = y, pz = z, a = ang; const n = 6;
      for (let s = 0; s < n; s++) {
        a += (R() - 0.5) * 0.5;
        const l = (len / n) * (0.8 + R() * 0.4);
        let nx = px + Math.cos(a) * l, ny = py + Math.sin(a) * l;
        if (ny < topLimit) { ny = topLimit + R() * 10; a = a * 0.6; }
        const nz = J.clamp(pz + (R() - 0.5) * l * 0.4, 0.3 * D, 0.62 * D);
        const r0 = r * (1 - (s / n) * 0.55), r1 = r * (1 - ((s + 1) / n) * 0.55);
        const sg = { x0: px, y0: py, z0: pz, x1: nx, y1: ny, z1: nz, r0, r1, moss: R() < 0.45 };
        segs.push(sg); chain.push(sg);
        if (depth > 0 && s >= 1 && R() < 0.36) grow(nx, ny, nz, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.55), len * (0.3 + R() * 0.25), r1 * 0.62, depth - 1);
        else if (depth >= 0 && s >= 2 && R() < 0.2) grow(nx, ny, nz, a + (R() < 0.5 ? -1 : 1) * (0.7 + R() * 0.5), len * 0.12, r1 * 0.45, -1);
        px = nx; py = ny; pz = nz;
      }
      if (depth > 0) {
        grow(px, py, pz, a - 0.5, len * 0.4, r * 0.42, depth - 1);
        grow(px, py, pz, a + 0.55, len * 0.34, r * 0.36, depth - 1);
      }
    }
    const bx = W * (V.mobile ? 0.26 : 0.19), bz = D * 0.47, by = J.floorY(bx, bz) - 8 * u;
    const trunkLen = Math.min(H * 0.5, (V.floor - V.surf0) * 0.62);
    const tr = (V.mobile ? 17 : 25) * u;
    grow(bx, by, bz, -1.0, trunkLen, tr, 2);
    grow(bx, by, bz, -2.2, trunkLen * 0.55, tr * 0.7, 1);
    grow(bx + 4, by + 3, bz - D * 0.04, Math.PI - 0.1, W * (V.mobile ? 0.3 : 0.22), tr * 0.75, 1);
    grow(bx, by + 2, bz + D * 0.03, -0.1, W * 0.18, tr * 0.6, 0);
    // Use the same driftwood silhouette in both phone orientations.
    if (V.mobile) {
      const ratio = (W / H) * 0.52;
      for (const s of segs) {
        s.x0 = bx + (s.x0 - bx) * ratio;
        s.x1 = bx + (s.x1 - bx) * ratio;
      }
    }
    Wd.woodBase = { x: bx, y: by, Z: bz };

    // collision + perches + the moss spots where shrimp hide
    for (const s of segs) {
      if (s.r0 < 3 * u) continue;
      for (let k = 0; k <= 1; k++) {
        const t = k;
        Wd.obstacles.push({ x: J.lerp(s.x0, s.x1, t), y: J.lerp(s.y0, s.y1, t), Z: J.lerp(s.z0, s.z1, t), r: J.lerp(s.r0, s.r1, t) + 4 * u });
      }
      const ang = Math.atan2(s.y1 - s.y0, s.x1 - s.x0);
      if (Math.abs(Math.sin(ang)) < 0.75) Wd.perches.push({ x0: s.x0, y0: s.y0 - s.r0 * 0.9, x1: s.x1, y1: s.y1 - s.r1 * 0.9, Z: (s.z0 + s.z1) / 2, kind: 'wood', seg: s });
    }

    // ---------- stones ----------
    const rockDefs = V.mobile
      ? [[0.74, 0.58, 0.075, 1], [0.86, 0.4, 0.05, 1], [0.6, 0.3, 0.033, 0], [0.16, 0.28, 0.048, 1], [0.44, 0.18, 0.026, 0], [0.1, 0.62, 0.06, 1], [0.9, 0.72, 0.045, 0]]
      : [[0.79, 0.56, 0.125, 1], [0.88, 0.4, 0.09, 1], [0.68, 0.3, 0.052, 0], [0.17, 0.3, 0.08, 1], [0.32, 0.2, 0.038, 0], [0.08, 0.64, 0.13, 1], [0.96, 0.61, 0.12, 0]];
    for (const [fx, fz, fr, mossy] of rockDefs) {
      const Z = fz * D, x = J.ux(fx * W, Z), r = fr * big;
      const cy = J.floorY(x, Z) - r * 0.5;
      const rock = { x, y: cy, Z, r, mossy: !!mossy, seed: R() * 1000 };
      Wd.rocks.push(rock);
      Wd.obstacles.push({ x, y: cy, Z, r: r * 1.05 + 4 * u });
      Wd.perches.push({ x0: x - r * 0.55, y0: cy - r * 0.68, x1: x + r * 0.55, y1: cy - r * 0.62, Z, kind: 'rock', sz: Z - 2 });
    }

    // ---------- plants ----------
    const q = J.qualityMul() * ({ sparse: 0.7, natural: 1, lush: 1.4 }[J.settings.plants] || 1);
    // vallisneria along the back, thicker in the corners to keep the middle open
    const nV = Math.round((V.mobile ? 46 : 64) * q);
    for (let i = 0; i < nV; i++) {
      const Z = D * (0.78 + R() * 0.2);
      const xl = J.ux(0, Z), xr = J.ux(W, Z);
      const side = R();
      let f = side < 0.42 ? R() * R() * 0.38 : side < 0.86 ? 1 - R() * R() * 0.38 : 0.3 + R() * 0.4;
      const x = J.lerp(xl, xr, f);
      const y = J.floorY(x, Z);
      const len = (V.floor - V.surf0) * (side < 0.86 ? 0.38 + R() * 0.54 : 0.16 + R() * 0.22);
      const g = 0.75 + R() * 0.35;
      const col = J.fogged([68 * g + R() * 20, 118 * g + R() * 25, 46 * g], Z);
      Wd.vallis.push({ kind: 'vallis', x, y, Z, sx: J.sx(x, Z), sy: J.sy(y, Z), p: J.pz(Z), len, w: (6 + R() * 4) * u, lean: (0.5 - f) * 0.8 + (R() - 0.5) * 1.3, curl: (R() - 0.5) * 0.5, ph: R() * 6.28, sp: 0.5 + R() * 0.5, twist: R() * 6.28, col: J.rgba(col), colD: J.rgba(J.shade(col, 0.72)), b: 0, bv: 0, stiff: 2.2 + R() });
    }

    // fern clump at the driftwood foot (companion's favourite hiding place)
    const fern = makeClump('fern', bx + 22 * u, J.floorY(bx + 22 * u, bz - D * 0.07), bz - D * 0.07, 12, [55, 105] , [11, 15], -Math.PI / 2, 1.0, [52, 96, 44], R);
    Wd.favPlant = fern;
    // fern growing on a high branch
    const midY = V.floor - (V.floor - V.surf0) * 0.45;
    const hi = segs.filter((s) => s.r1 > 4 * u).reduce((m, s) => (Math.abs(s.y1 - midY) < Math.abs(m.y1 - midY) ? s : m), segs[0]);
    const hiFern = makeClump('fern', hi.x1, hi.y1, (hi.z0 + hi.z1) / 2 - 6, 7, [36, 64], [8, 11], -Math.PI / 2 + 0.3, 0.9, [60, 108, 46], R);
    // anubias on the front-left stone and on the lying root
    const rk = Wd.rocks[3];
    makeClump('anubias', rk.x, rk.y - rk.r * 0.6, rk.Z - 4, 8, [30, 44], [19, 25], -Math.PI / 2, 1.15, [34, 78, 38], R);
    const lyingSeg = segs.find((s) => s.x1 < s.x0 - 10) || segs[0];
    const lyingAnub = makeClump('anubias', J.lerp(lyingSeg.x0, lyingSeg.x1, 0.6), J.lerp(lyingSeg.y0, lyingSeg.y1, 0.6) - lyingSeg.r0, lyingSeg.z0 - 8, 6, [26, 38], [16, 22], -Math.PI / 2 - 0.2, 1.0, [38, 84, 40], R);
    // anubias tucked by the big stone on the right
    const rb = Wd.rocks[0];
    makeClump('anubias', rb.x - rb.r * 0.8, J.floorY(rb.x - rb.r * 0.8, rb.Z - rb.r * 0.6), rb.Z - rb.r * 0.6, 7, [28, 40], [17, 23], -Math.PI / 2 + 0.2, 1.1, [36, 80, 40], R);

    // Stagger rosettes down each bank, leaving a sandy opening in the middle.
    const banks = J.seeded(729);
    for (const side of [0, 1]) {
      for (let i = 0; i < Math.round((V.mobile ? 11 : 21) * q); i++) {
        const depth = banks(), Z = D * (0.08 + depth * 0.68);
        const extent = (0.14 + depth * 0.26) * banks();
        const x = J.ux((side ? 1 - extent : extent) * W, Z);
        const size = (0.35 + depth) * (0.7 + banks() * 0.65);
        const fern = i % 3 !== 0;
        makeClump(fern ? 'fern' : 'anubias', x, J.floorY(x, Z), Z, 10,
          [66 * size, 144 * size], fern ? [13, 24] : [24, 39],
          -Math.PI / 2 + (side ? -0.16 : 0.16), 1.28, [46, 112, 58], banks);
      }
    }

    // dwarf hairgrass in the foreground
    const nT = Math.round((V.mobile ? 16 : 22) * q);
    for (let i = 0; i < nT; i++) {
      const Z = D * (0.03 + R() * 0.28), x = J.ux(W * (0.03 + R() * 0.94), Z), y = J.floorY(x, Z);
      const blades = [];
      const nb = 9 + ((R() * 8) | 0);
      for (let k = 0; k < nb; k++) blades.push({ dx: (R() - 0.5) * 12 * u, len: (14 + R() * 18) * u, lean: (R() - 0.5) * 0.7, ph: R() * 6 });
      const g = 0.85 + R() * 0.3;
      Wd.tufts.push({ kind: 'tuft', x, y, Z, sx: J.sx(x, Z), sy: J.sy(y, Z), p: J.pz(Z), blades, b: 0, bv: 0, col: J.rgba(J.fogged([80 * g, 140 * g, 52 * g], Z)), col2: J.rgba(J.fogged([120 * g, 170 * g, 70 * g], Z)) });
    }

    // stem plants (3D view): red ludwigia, pink rotala and green bacopa clusters for colour
    Wd.stems = [];
    const stemDefs = V.mobile ? [[0.07, 0.7, 'red'], [0.93, 0.66, 'pink'], [0.6, 0.74, 'green'], [0.2, 0.62, 'pink']] : [[0.05, 0.72, 'red'], [0.27, 0.8, 'green'], [0.9, 0.7, 'pink'], [0.66, 0.78, 'red'], [0.84, 0.86, 'pink']];
    for (const [fx, fz, type] of stemDefs) {
      const Z0 = fz * V.D, x0 = J.ux(W * fx, Z0), stems = [];
      const n = Math.round(8 * q);
      for (let i = 0; i < n; i++) {
        const Z = Z0 + (R() - 0.5) * V.D * 0.1, x = x0 + (R() - 0.5) * 46 * u;
        stems.push({ x, Z, y: J.floorY(x, Z), h: (V.floor - V.surf0) * (type === 'green' ? 0.25 + R() * 0.2 : 0.32 + R() * 0.28), ph: R() * 6.28, lean: (R() - 0.5) * 0.25 });
      }
      Wd.stems.push({ kind: 'stems', type, x: x0, Z: Z0, sx: J.sx(x0, Z0), sy: J.sy(J.floorY(x0, Z0), Z0), b: 0, bv: 0, stems });
    }

    // Low broad-leaf rosettes around the front glass and epiphytes on the wood.
    for (const side of [0, 1]) {
      for (let i = 0; i < 7 * q; i++) {
        const Z = D * (0.012 + banks() * 0.13);
        const edge = banks() * 0.28;
        const x = J.ux(W * (side ? 1 - edge : edge), Z);
        makeClump('anubias', x, J.floorY(x, Z), Z, 9, [19, 58], [9, 21],
          -1.57, 1.46, [36, 105, 63], banks);
      }
    }
    for (const sg of segs.filter(s => s.moss && s.r0 > 4 * u).slice(0, 12)) {
      makeClump('fern', sg.x1, sg.y1 - sg.r1 * 0.5, sg.z1 - sg.r1, 8,
        [16, 43], [5, 10], -1.57, 1.5, [89, 141, 47], banks);
    }

    // floating frogbit leaves with dangling roots
    const nF = V.mobile ? 7 : 9;
    for (let i = 0; i < nF; i++) {
      const Z = D * (0.15 + R() * 0.75);
      const fx = i < nF * 0.6 ? R() * 0.55 : 0.55 + R() * 0.42;
      Wd.floaters.push({ kind: 'floater', x: J.ux(W * fx, Z), Z, r: (9 + R() * 8) * u, rot: R() * 6.28, vx: 0, roots: 3 + ((R() * 4) | 0), ph: R() * 6.28, rl: (18 + R() * 30) * u, small: R() < 0.35 });
    }

    // ---------- static sprites ----------
    if (!J.three3d) {
      buildWood(segs);
      for (const p of Wd.perches) if (p.seg) p.sz = p.seg.sprZ - 1;
      hiFern.sz = hi.sprZ - 1.5; lyingAnub.sz = lyingSeg.sprZ - 1.5;
      for (const r of Wd.rocks) Wd.sprites.push(rockSprite(r));
      buildBackground(R);
    }

    // favourite resting spot: just under the longest low branch
    const rest = segs.filter((s) => s.y0 > V.floor - H * 0.45).sort((a, b) => b.r0 - a.r0)[0] || segs[0];
    Wd.favWood = { x: (rest.x0 + rest.x1) / 2, y: (rest.y0 + rest.y1) / 2 + rest.r0 + 16 * u, Z: (rest.z0 + rest.z1) / 2 - 20 };
  };

  function makeClump(type, x, y, Z, n, lenR, widR, dir, spread, base, R) {
    const u = J.view.u, leaves = [];
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const ang = dir + (t - 0.5) * 2 * spread * (0.8 + R() * 0.4) + (R() - 0.5) * 0.2;
      leaves.push({ ang, b: 0, bv: 0, len: J.lerp(lenR[0], lenR[1], R()) * u * (1 - Math.abs(t - 0.5) * 0.5), wid: J.lerp(widR[0], widR[1], R()) * u, ph: R() * 6.28, flex: 0.5 + R() * 0.6, shade: 0.8 + R() * 0.35 });
    }
    leaves.sort((a, b) => Math.abs(b.ang + Math.PI / 2) - Math.abs(a.ang + Math.PI / 2));
    const p = J.pz(Z);
    const c = { kind: 'clump', type, x, y, Z, sx: J.sx(x, Z), sy: J.sy(y, Z), p, leaves, reach: (lenR[1] * 1.15 + 46) * u, b: 0, bv: 0, base, grads: null };
    Wd.clumps.push(c);
    return c;
  }

  function clumpGrads(g, c) {
    c.grads = c.leaves.map((l) => {
      const col = J.fogged(J.shade(c.base, l.shade), c.Z);
      const gr = g.createLinearGradient(0, -0.5, 0, 0.5);
      if (c.type === 'anubias') {
        gr.addColorStop(0, J.rgba(J.mix3(col, [190, 220, 170], 0.32)));
        gr.addColorStop(0.42, J.rgba(col));
        gr.addColorStop(1, J.rgba(J.shade(col, 0.55)));
      } else {
        gr.addColorStop(0, J.rgba(J.mix3(col, [150, 190, 110], 0.25)));
        gr.addColorStop(0.5, J.rgba(col));
        gr.addColorStop(1, J.rgba(J.shade(col, 0.6)));
      }
      return gr;
    });
    c.rib = J.rgba(J.fogged(c.type === 'anubias' ? [120, 160, 100] : [40, 70, 32], c.Z), 0.55);
  }

  // ---------- driftwood drawing ----------
  function buildWood(segs) {
    const V = J.view;
    const groups = [segs.filter((s) => (s.z0 + s.z1) / 2 >= V.D * 0.47), segs.filter((s) => (s.z0 + s.z1) / 2 < V.D * 0.47)];
    for (const group of groups) {
      if (!group.length) continue;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, zs = 0;
      for (const s of group) {
        for (const [x, y, z, r] of [[s.x0, s.y0, s.z0, s.r0], [s.x1, s.y1, s.z1, s.r1]]) {
          const sx = J.sx(x, z), sy = J.sy(y, z), pr = r * J.pz(z) + 30;
          x0 = Math.min(x0, sx - pr); y0 = Math.min(y0, sy - pr); x1 = Math.max(x1, sx + pr); y1 = Math.max(y1, sy + pr);
        }
        zs += (s.z0 + s.z1) / 2;
      }
      const Z = zs / group.length;
      const sorted = group.slice().sort((a, b) => b.z0 + b.z1 - a.z0 - a.z1);
      for (const s of group) s.sprZ = Z;
      Wd.sprites.push(sprite(x0, y0, x1 - x0, y1 - y0, Z, (g) => { for (const s of sorted) drawSegShadow(g, s); for (const s of sorted) drawSeg(g, s); }));
    }
  }
  function drawSegShadow(g, s) {
    const V = J.view;
    for (const [x, y, z, r] of [[s.x0, s.y0, s.z0, s.r0], [s.x1, s.y1, s.z1, s.r1]]) {
      const fy = J.floorY(x, z);
      if (fy - y < r * 2.5) {
        const sx = J.sx(x, z), sy = J.sy(fy, z), p = J.pz(z);
        const gr = g.createRadialGradient(sx, sy, 0, sx, sy, r * 2.4 * p);
        gr.addColorStop(0, 'rgba(10,12,8,0.38)'); gr.addColorStop(1, 'rgba(10,12,8,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(sx, sy, r * 2.4 * p, r * 0.9 * p, 0, 0, 6.283); g.fill();
      }
    }
  }
  function drawSeg(g, s) {
    const p0 = J.pz(s.z0), p1 = J.pz(s.z1);
    const ax = J.sx(s.x0, s.z0), ay = J.sy(s.y0, s.z0), bx = J.sx(s.x1, s.z1), by = J.sy(s.y1, s.z1);
    const r0 = s.r0 * p0, r1 = s.r1 * p1;
    let dx = bx - ax, dy = by - ay; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    let nx = -dy, ny = dx; if (ny > 0) { nx = -nx; ny = -ny; } // n points up (lit side)
    const Z = (s.z0 + s.z1) / 2, hz = J.haze(Z);
    const wood = J.mix3([64, 44, 30], J.FOG, hz), light = J.mix3([128, 98, 70], J.FOG, hz), dark = J.mix3([22, 16, 12], J.FOG, hz);
    const mx = (ax + bx) / 2, my = (ay + by) / 2, mr = (r0 + r1) / 2;
    const gr = g.createLinearGradient(mx + nx * mr, my + ny * mr, mx - nx * mr, my - ny * mr);
    gr.addColorStop(0, J.rgba(light)); gr.addColorStop(0.3, J.rgba(wood)); gr.addColorStop(1, J.rgba(dark));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(ax + nx * r0, ay + ny * r0); g.lineTo(bx + nx * r1, by + ny * r1);
    g.lineTo(bx - nx * r1, by - ny * r1); g.lineTo(ax - nx * r0, ay - ny * r0); g.closePath(); g.fill();
    g.beginPath(); g.arc(ax, ay, r0, 0, 6.283); g.fill();
    g.beginPath(); g.arc(bx, by, r1, 0, 6.283); g.fill();
    // grain
    const R = J.seeded((s.x0 * 13 + s.y0 * 7) | 0);
    g.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      const o = (R() - 0.5) * 1.6, w = (R() - 0.5) * 0.4;
      g.strokeStyle = J.rgba(k % 2 ? dark : light, 0.28 + R() * 0.2);
      g.lineWidth = 0.6 + R() * 0.8;
      g.beginPath();
      g.moveTo(ax + nx * r0 * o, ay + ny * r0 * o);
      g.quadraticCurveTo(mx + nx * mr * (o + w), my + ny * mr * (o + w), bx + nx * r1 * o, by + ny * r1 * o);
      g.stroke();
    }
    // wet highlight
    g.strokeStyle = J.rgba(J.mix3(light, [230, 220, 200], 0.4), 0.35); g.lineWidth = Math.max(0.8, mr * 0.18);
    g.beginPath(); g.moveTo(ax + nx * r0 * 0.7, ay + ny * r0 * 0.7); g.lineTo(bx + nx * r1 * 0.7, by + ny * r1 * 0.7); g.stroke();
    // knots
    if (R() < 0.35) { const t = 0.3 + R() * 0.4; g.fillStyle = J.rgba(dark, 0.6); g.beginPath(); g.ellipse(J.lerp(ax, bx, t), J.lerp(ay, by, t), mr * 0.35, mr * 0.22, Math.atan2(dy, dx), 0, 6.283); g.fill(); }
    // moss
    if (s.moss) {
      const n = Math.ceil(L / 2.2);
      for (let i = 0; i < n; i++) {
        const t = R(), rr = J.lerp(r0, r1, t);
        const ox = J.lerp(ax, bx, t) + nx * rr * (0.45 + R() * 0.6), oy = J.lerp(ay, by, t) + ny * rr * (0.45 + R() * 0.6);
        const gc = J.mix3([58 + R() * 40, 102 + R() * 40, 36 + R() * 20], J.FOG, hz);
        g.fillStyle = J.rgba(gc, 0.85); g.beginPath(); g.arc(ox, oy, (0.9 + R() * 1.8) * J.view.u * (p0 + p1) / 2, 0, 6.283); g.fill();
      }
    }
  }

  // ---------- stones ----------
  function rockSprite(r) {
    const p = J.pz(r.Z), sx = J.sx(r.x, r.Z), sy = J.sy(r.y, r.Z), rp = r.r * p;
    const pad = rp * 1.9;
    return sprite(sx - pad, sy - pad, pad * 2, pad * 2, r.Z, (g) => {
      const R = J.seeded(r.seed | 0), hz = J.haze(r.Z);
      const baseY = J.sy(J.floorY(r.x, r.Z), r.Z);
      // contact shadow
      const sh = g.createRadialGradient(sx, baseY, 0, sx, baseY, rp * 1.6);
      sh.addColorStop(0, 'rgba(8,10,8,0.45)'); sh.addColorStop(1, 'rgba(8,10,8,0)');
      g.fillStyle = sh; g.beginPath(); g.ellipse(sx, baseY, rp * 1.6, rp * 0.5, 0, 0, 6.283); g.fill();
      // outline
      const pts = [], n = 22, tilt = (R() - 0.5) * 0.5;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283;
        const k = 1 + 0.16 * Math.sin(a * 3 + r.seed) + 0.08 * Math.sin(a * 7 + r.seed * 2) + (R() - 0.5) * 0.08;
        let x = sx + Math.cos(a) * rp * 1.28 * k, y = sy + Math.sin(a + tilt * Math.cos(a)) * rp * 0.95 * k;
        if (y > baseY + rp * 0.08) y = baseY + rp * 0.08 + (y - baseY) * 0.1;
        pts.push(x, y);
      }
      const path = new Path2D();
      path.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) {
        const px = pts[i - 2], py = pts[i - 1], x = pts[i], y = pts[i + 1];
        path.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      }
      path.closePath();
      const top = J.mix3([128, 130, 126], J.FOG, hz), mid = J.mix3([76, 78, 80], J.FOG, hz), bot = J.mix3([30, 32, 34], J.FOG, hz);
      const gr = g.createLinearGradient(sx - rp * 0.4, sy - rp, sx + rp * 0.3, sy + rp);
      gr.addColorStop(0, J.rgba(top)); gr.addColorStop(0.45, J.rgba(mid)); gr.addColorStop(1, J.rgba(bot));
      g.fillStyle = gr; g.fill(path);
      g.save(); g.clip(path);
      // facets
      for (let i = 0; i < 7; i++) {
        const a = R() * 6.283, l = rp * (0.6 + R() * 0.8);
        const x0 = sx + Math.cos(a) * rp * 1.2, y0 = sy + Math.sin(a) * rp * 0.9;
        g.fillStyle = J.rgba(R() < 0.5 ? top : bot, 0.18 + R() * 0.15);
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a + 2.6) * l, y0 + Math.sin(a + 2.6) * l); g.lineTo(x0 + Math.cos(a + 3.5) * l, y0 + Math.sin(a + 3.5) * l); g.fill();
      }
      // pale veins (seiryu-like)
      g.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        g.strokeStyle = J.rgba(J.mix3([210, 212, 205], J.FOG, hz), 0.22 + R() * 0.18); g.lineWidth = 0.5 + R();
        g.beginPath(); let x = sx + (R() - 0.5) * rp * 2, y = sy - rp + R() * rp * 1.6; g.moveTo(x, y);
        for (let k = 0; k < 5; k++) { x += (R() - 0.3) * rp * 0.5; y += (R() - 0.5) * rp * 0.35; g.lineTo(x, y); }
        g.stroke();
      }
      // speckle
      for (let i = 0; i < rp * 3; i++) { g.fillStyle = J.rgba(R() < 0.5 ? top : bot, 0.25); g.fillRect(sx + (R() - 0.5) * rp * 2.6, sy + (R() - 0.5) * rp * 2, 1, 1); }
      // contact darkening at the base
      const bd = g.createLinearGradient(0, baseY - rp * 0.5, 0, baseY + rp * 0.1);
      bd.addColorStop(0, 'rgba(0,0,0,0)'); bd.addColorStop(1, 'rgba(5,8,6,0.55)');
      g.fillStyle = bd; g.fillRect(sx - pad, baseY - rp * 0.5, pad * 2, rp * 0.7);
      g.restore();
      // moss cap
      if (r.mossy) {
        for (let i = 0; i < rp * 5; i++) {
          const a = -Math.PI / 2 + (R() - 0.5) * 2.2, k = 0.8 + R() * 0.25;
          const x = sx + Math.cos(a) * rp * 1.2 * k, y = sy + Math.sin(a) * rp * 0.9 * k + R() * rp * 0.2;
          g.fillStyle = J.rgba(J.mix3([62 + R() * 45, 104 + R() * 45, 38 + R() * 15], J.FOG, hz), 0.9);
          g.beginPath(); g.arc(x, y, (1 + R() * 1.9) * J.view.u * p, 0, 6.283); g.fill();
        }
      }
    });
  }

  J.sandWave = (x,Z) => {
    const u = J.view.u;
    return (.167*Z + .036*x) / u + 1.48*Math.sin((x*.032 + Z*.017)/u) + .65*Math.sin((x*.051-Z*.019)/u);
  };

  // ---------- background: back wall, distant plants, sand plane, substrate seen through the glass ----------
  function buildBackground(R) {
    const V = J.view, W = V.W, H = V.H, D = V.D, u = V.u, rs = J.rs;
    const bg = (Wd.bg = J.makeCanvas(W * rs, H * rs)), g = bg.getContext('2d');
    g.setTransform(rs, 0, 0, rs, 0, 0);
    const wall = g.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#21949f'); wall.addColorStop(0.35, '#105775'); wall.addColorStop(0.75, '#07364d'); wall.addColorStop(1, '#031e2b');
    g.fillStyle = wall; g.fillRect(0, 0, W, H);
    // soft light falloff from the top
    const lg = g.createRadialGradient(W * 0.45, -H * 0.1, 0, W * 0.45, -H * 0.1, H * 0.9);
    lg.addColorStop(0, 'rgba(190,230,210,0.22)'); lg.addColorStop(1, 'rgba(190,230,210,0)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);

    const backFloor = (sx) => J.sy(J.floorY(J.ux(sx, D), D), D);
    // distant stem plants, drawn small then scaled up so they come out soft (one cheap blur)
    const fpC = J.makeCanvas(W / 4, H / 4), fg = g, gq = fpC.getContext('2d');
    gq.setTransform(fpC.width / W, 0, 0, fpC.height / H, 0, 0);
    { const g = gq;
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < (V.mobile ? 26 : 40); i++) {
        const sx = R() * W, base = backFloor(sx) + 4, h = H * (0.1 + R() * (layer ? 0.22 : 0.32));
        const c = layer ? [52, 98, 66] : [44, 86, 70];
        g.strokeStyle = J.rgba(J.mix3(c, [34, 92, 92], 0.35 + R() * 0.2), 0.55); g.lineWidth = (2 + R() * 2) * u;
        g.beginPath(); g.moveTo(sx, base); const bend = (R() - 0.5) * 30;
        g.quadraticCurveTo(sx + bend * 0.3, base - h * 0.5, sx + bend, base - h); g.stroke();
        g.fillStyle = J.rgba(J.mix3(c, [34, 92, 92], 0.3), 0.5);
        for (let k = 0; k < 10; k++) { const t = k / 10; g.beginPath(); g.ellipse(sx + bend * t * t + (R() - 0.5) * 8, base - h * t, (5 + R() * 6) * u, (2 + R() * 2) * u, (R() - 0.5), 0, 6.283); g.fill(); }
      }
    }
    }
    fg.imageSmoothingEnabled = true; try { fg.imageSmoothingQuality = 'high'; } catch (e) {}
    fg.drawImage(fpC, 0, 0, W, H);

    // sand plane
    const N = 48, top = [], bottom = [];
    for (let i = 0; i <= N; i++) { const sx = (i / N) * W; top.push(sx, backFloor(sx)); bottom.push(sx, J.sy(J.floorY(J.ux(sx, 0), 0), 0)); }
    const sandPath = new Path2D();
    sandPath.moveTo(top[0], top[1]);
    for (let i = 2; i < top.length; i += 2) sandPath.lineTo(top[i], top[i + 1]);
    for (let i = bottom.length - 2; i >= 0; i -= 2) sandPath.lineTo(bottom[i], bottom[i + 1]);
    sandPath.closePath();
    let minTop = H; for (let i = 1; i < top.length; i += 2) minTop = Math.min(minTop, top[i]);
    const sg = g.createLinearGradient(0, minTop, 0, V.floor);
    sg.addColorStop(0, '#67a9b1'); sg.addColorStop(0.5, '#c8d6c2'); sg.addColorStop(1, '#f5dfb0');
    g.fillStyle = sg; g.fill(sandPath);
    g.save(); g.clip(sandPath);
    const pZ = () => D * Math.pow(R(), 1.4);
    // grains: one noise image instead of thousands of tiny draws
    g.drawImage(grainImage(W, H, 0.5, [235, 218, 174], 0.6, 1.3, 0.4), 0, 0, W, H);
    for (let Z=0; Z<D; Z+=19*u) {
      g.beginPath();
      for (let sx=0; sx<=W+4; sx+=4) {
        const x = J.ux(sx,Z);
        g.lineTo(sx,J.sy(J.floorY(x,Z)+4*u*Math.sin(J.sandWave(x,Z)),Z));
      }
      g.strokeStyle = 'rgba(34,110,129,.13)';
      g.lineWidth = 6*u*J.pz(Z); g.stroke();
    }
    // carpet patches (tiny round leaves)
    for (let pch = 0; pch < 4; pch++) {
      const cZ = D * (0.08 + R() * 0.3), cxs = W * (pch < 2 ? 0.05 + R() * 0.3 : 0.62 + R() * 0.33);
      const n = 70 + ((R() * 60) | 0);
      for (let i = 0; i < n; i++) {
        const Z = cZ + (R() - 0.5) * D * 0.12, sx = cxs + (R() - 0.5) * W * 0.16, x = J.ux(sx, Z), y = J.floorY(x, Z) - R() * 3, p = J.pz(Z);
        const c = J.mix3([70 + R() * 50, 130 + R() * 40, 50 + R() * 20], J.FOG, J.haze(Z));
        g.fillStyle = J.rgba(c, 0.95); g.beginPath(); g.ellipse(sx, J.sy(y, Z), (1.8 + R() * 1.5) * p * u, (1.2 + R()) * p * u, R() * 3, 0, 6.283); g.fill();
      }
    }
    // pebbles
    for (let i = 0; i < 170; i++) {
      const Z = pZ(), sx = R() * W, x = J.ux(sx, Z), y = J.floorY(x, Z), p = J.pz(Z), sy = J.sy(y, Z);
      const rx = (1.6 + R() * R() * 6) * p * u, ry = rx * (0.5 + R() * 0.25);
      const base = [[150, 130, 100], [110, 100, 92], [176, 150, 112], [140, 96, 70], [90, 88, 86], [196, 180, 150]][(R() * 6) | 0];
      const c = J.mix3(base, J.FOG, J.haze(Z));
      g.fillStyle = 'rgba(30,24,16,0.3)'; g.beginPath(); g.ellipse(sx + rx * 0.2, sy + ry * 0.5, rx * 1.05, ry * 0.8, 0, 0, 6.283); g.fill();
      const pg = g.createLinearGradient(sx, sy - ry, sx, sy + ry);
      pg.addColorStop(0, J.rgba(J.mix3(c, [255, 250, 235], 0.35))); pg.addColorStop(1, J.rgba(J.shade(c, 0.7)));
      g.fillStyle = pg; g.beginPath(); g.ellipse(sx, sy, rx, ry, (R() - 0.5) * 0.6, 0, 6.283); g.fill();
    }
    // fallen almond leaves
    for (let i = 0; i < 4; i++) {
      const Z = D * (0.12 + R() * 0.6), sx = W * (0.08 + R() * 0.84), x = J.ux(sx, Z), sy = J.sy(J.floorY(x, Z), Z), p = J.pz(Z);
      const l = (16 + R() * 12) * p * u, a = (R() - 0.5) * 1.2;
      const c = J.mix3([118 + R() * 30, 72, 38], J.FOG, J.haze(Z));
      g.save(); g.translate(sx, sy); g.rotate(a); g.scale(1, 0.42);
      g.fillStyle = J.rgba(c, 0.92); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.55, l, 0); g.quadraticCurveTo(0, l * 0.55, -l, 0); g.fill();
      g.strokeStyle = J.rgba(J.shade(c, 0.6), 0.8); g.lineWidth = 1; g.beginPath(); g.moveTo(-l * 1.2, 0); g.lineTo(l, 0); g.stroke();
      g.restore();
    }
    // tiny shells
    for (let i = 0; i < 4; i++) {
      const Z = D * (0.05 + R() * 0.35), sx = W * (0.1 + R() * 0.8), x = J.ux(sx, Z), sy = J.sy(J.floorY(x, Z), Z) - 1, p = J.pz(Z), s = (2.5 + R() * 2) * p * u;
      g.fillStyle = 'rgba(236,226,206,0.95)'; g.beginPath(); g.ellipse(sx, sy, s * 1.2, s * 0.8, 0.3, 0, 6.283); g.fill();
      g.strokeStyle = 'rgba(150,120,95,0.8)'; g.lineWidth = 0.6;
      g.beginPath(); for (let k = 0; k < 18; k++) { const a = k * 0.55, rr = s * (1 - k / 20); g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr * 0.65); } g.stroke();
    }
    // darker band where sand meets the back
    const bd = g.createLinearGradient(0, minTop, 0, minTop + H * 0.05);
    bd.addColorStop(0, 'rgba(20,50,48,0.55)'); bd.addColorStop(1, 'rgba(20,50,48,0)');
    g.fillStyle = bd; g.fillRect(0, minTop - 4, W, H * 0.06);
    g.restore();

    // substrate cross-section visible through the front glass
    const fy = bottom[1];
    const sub = new Path2D();
    sub.moveTo(0, H); for (let i = 0; i < bottom.length; i += 2) sub.lineTo(bottom[i], bottom[i + 1]); sub.lineTo(W, H); sub.closePath();
    const subG = g.createLinearGradient(0, fy, 0, H);
    subG.addColorStop(0, '#b79c74'); subG.addColorStop(0.4, '#8f7553'); subG.addColorStop(1, '#5a4631');
    g.fillStyle = subG; g.fill(sub);
    g.save(); g.clip(sub);
    g.drawImage(grainImage(W, H, 0.7, [190, 160, 118], 0.55, 1.3, 0.7), 0, 0, W, H);
    for (let i = 0; i < W / 9; i++) {
      const sx = R() * W, sy = fy + 4 + R() * (H - fy), rx = (2 + R() * 4) * u;
      g.fillStyle = J.rgba([[150, 120, 90], [100, 92, 84], [180, 160, 130]][(R() * 3) | 0], 0.9);
      g.beginPath(); g.ellipse(sx, sy, rx, rx * 0.7, R() * 3, 0, 6.283); g.fill();
    }
    g.fillStyle = 'rgba(255,245,220,0.22)'; g.fillRect(0, fy - 0.5, W, 1.2);
    const ed = g.createLinearGradient(0, H - 10 * u, 0, H); ed.addColorStop(0, 'rgba(0,0,0,0)'); ed.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = ed; g.fillRect(0, H - 10 * u, W, 10 * u);
    g.restore();
    Wd.sandTop = top; Wd.sandBottom = bottom;
  }

  function grainImage(W, H, density, base, kLo, kHi, alpha) {
    const w = Math.ceil(W), h = Math.ceil(H), c = J.makeCanvas(w, h), g = c.getContext('2d');
    const img = g.createImageData(w, h), d = img.data, R = J.seeded(99);
    for (let i = 0; i < w * h; i++) {
      if (R() > density) continue;
      const k = kLo + R() * (kHi - kLo), o = i * 4;
      d[o] = base[0] * k; d[o + 1] = base[1] * k; d[o + 2] = base[2] * k; d[o + 3] = 255 * alpha * R();
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  // ---------- per-frame plant motion ----------
  const leafAngle = (c, l, t) => l.ang + (c.b + l.b) * l.flex * 0.7 + Math.sin(t * 0.94 + l.ph) * 0.068;
  Wd.update = (dt, t) => {
    const flow = J.flow;
    const spring = (o, force, k, d) => { o.bv += (force - o.b * k - o.bv * d) * dt; o.b += o.bv * dt; if (o.b > 1.4) o.b = 1.4; if (o.b < -1.4) o.b = -1.4; };
    for (const b of Wd.vallis) {
      const f = flow.sample(b.sx, b.sy - b.len * b.p * 0.5);
      spring(b, f.x * 0.012 + J.noise(t * 0.3 + b.ph) * 0.18, b.stiff, 1.6);
    }
    for (const c of Wd.clumps) {
      const f = flow.sample(c.sx, c.sy - 20);
      const wave = Math.sin(t * 1.23 - c.sx * 0.013 + c.Z * 0.01);
      spring(c, f.x * 0.016 + wave * (J.reducedMotion ? 0.09 : 0.54), 6, 3);
      for (const l of c.leaves) spring(l, 0, 14 + 6 * l.flex, 3.2);
    }
    for (const c of Wd.stems || []) {
      const f = flow.sample(c.sx, c.sy - 60);
      spring(c, f.x * 0.012 + J.noise(t * 0.22 + c.sx) * 0.08, 4, 2.2);
    }
    for (const tf of Wd.tufts) {
      const f = flow.sample(tf.sx, tf.sy - 10);
      spring(tf, f.x * 0.02 + J.noise(t * 0.4 + tf.sx * 0.1) * 0.08, 7, 3);
    }
    const V = J.view;
    for (const fl of Wd.floaters) {
      const sx = J.sx(fl.x, fl.Z), f = flow.sample(sx, J.surfScreen(fl.Z) + 4);
      fl.vx += (f.x * 0.5 - fl.vx) * Math.min(1, dt * 0.8);
      fl.x += fl.vx * dt * 0.6;
      fl.rot += fl.vx * dt * 0.004;
      const xl = J.ux(10, fl.Z), xr = J.ux(V.W - 10, fl.Z);
      if (fl.x < xl) { fl.x = xl; fl.vx = Math.abs(fl.vx) * 0.5; }
      if (fl.x > xr) { fl.x = xr; fl.vx = -Math.abs(fl.vx) * 0.5; }
    }
  };

  // Brush the swept area of each leaf, including tips far from the root.
  Wd.brush = (x, y, dx, dy, tap) => {
    const u = J.view.u;
    let hit = null;
    const bend = (part, plant, px, py, reach) => {
      const d = Math.hypot(px - x, py - y);
      if (d >= reach) return;
      const direction = px < x ? -1 : 1;
      const force = tap ? direction * 2.7 : J.clamp((dx + direction * Math.abs(dy) * 0.45) / (16 * u), -1.6, 1.6);
      part.bv = J.clamp(part.bv + force * (1 - d / reach), -4, 4);
      if (!hit || plant.Z < hit.Z) hit = plant;
    };
    for (const c of Wd.clumps) {
      const root = J.sx(c.x, c.Z);
      if (Math.abs(x - root) > c.reach || Math.abs(y - c.sy) > c.reach) continue;
      for (const l of c.leaves) {
        const a = leafAngle(c, l, J.time), cx = Math.cos(a), cy = Math.sin(a);
        const p = J.clamp((x - root) * cx + (y - c.sy) * cy, 0, l.len * c.p * 1.12);
        bend(l, c, root + cx * p, c.sy + cy * p, 20 * u + l.wid * c.p * 0.6);
      }
    }
    for (const b of Wd.vallis) {
      const len = b.len * b.p, k = J.clamp((b.sy - y) / len, 0, 1);
      const lean = 1.1 * (0.4 * b.lean + 0.6 * b.curl + 1.3 * b.b);
      bend(b, b, J.sx(b.x, b.Z) + len * k * k * lean * 0.5, b.sy - len * k, 23 * u);
    }
    for (const c of Wd.stems) {
      const h = Math.max(...c.stems.map(s => s.h)) * J.pz(c.Z);
      const t = J.clamp(c.sy - y, 0, h);
      bend(c, c, J.sx(c.x, c.Z) + 0.7 * c.b * t * t / h, c.sy - t, 32 * u);
    }
    for (const tf of Wd.tufts) bend(tf, tf, tf.sx, tf.sy - 12 * u, 23 * u);
    for (const fl of Wd.floaters) {
      const sx = J.sx(fl.x, fl.Z);
      if (Math.hypot(x - sx, y - J.surfScreen(fl.Z)) < fl.r + 18 * u) {
        fl.vx = J.clamp(fl.vx + (tap ? (sx < x ? -38 : 38) : dx), -70, 70);
        hit = fl;
      }
    }
    return hit;
  };


  // ---------- drawing (called from the sorted draw list) ----------
  const tmp = new Float32Array(64);
  Wd.drawVallis = (g, b, t) => {
    const n = 9, segL = (b.len * b.p) / n, w0 = b.w * b.p * 0.5;
    const surf = J.surfScreen(b.Z) + 2;
    let x = b.sx, y = b.sy, a = -Math.PI / 2 + b.lean * 0.5;
    const flat = b.lean >= 0 ? -0.04 : -Math.PI + 0.04;
    let k = 0, flatOn = false;
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const tw = 0.35 + 0.65 * Math.abs(Math.cos(b.twist + f * 2.6 + t * 0.4 * b.sp));
      tmp[k++] = x; tmp[k++] = y; tmp[k++] = a; tmp[k++] = w0 * (1 - f * 0.5) * tw;
      if (i === n) break;
      if (!flatOn) a += ((b.curl * 0.6 + b.b * 1.3 + b.lean * 0.4) * (0.3 + f * 1.4) + Math.sin(t * b.sp + b.ph + f * 2.2) * 0.06 * (0.5 + f)) / n * 2.2;
      x += Math.cos(a) * segL; y += Math.sin(a) * segL;
      if (y < surf) { y = surf; if (!flatOn) { flatOn = true; a = flat; } }
    }
    g.beginPath();
    for (let j = 0; j < k; j += 4) { const ang = tmp[j + 2], w = tmp[j + 3]; const px = tmp[j] - Math.sin(ang) * w, py = tmp[j + 1] + Math.cos(ang) * w; j ? g.lineTo(px, py) : g.moveTo(px, py); }
    for (let j = k - 4; j >= 0; j -= 4) { const ang = tmp[j + 2], w = tmp[j + 3]; g.lineTo(tmp[j] + Math.sin(ang) * w, tmp[j + 1] - Math.cos(ang) * w); }
    g.closePath();
    g.fillStyle = b.col; g.fill();
    g.strokeStyle = b.colD; g.lineWidth = 0.6; g.stroke();
  };

  Wd.drawClump = (g, c, t) => {
    if (!c.grads) clumpGrads(g, c);
    const rs = J.rs, path = LEAF[c.type];
    for (let i = 0; i < c.leaves.length; i++) {
      const l = c.leaves[i];
      const ang = leafAngle(c, l, t);
      const L = l.len * c.p, Wl = l.wid * c.p, cs = Math.cos(ang), sn = Math.sin(ang);
      g.setTransform(rs * cs * L, rs * sn * L, -rs * sn * Wl, rs * cs * Wl, rs * c.sx, rs * c.sy);
      g.fillStyle = c.grads[i]; g.fill(path);
    }
    g.setTransform(rs, 0, 0, rs, 0, 0);
    g.strokeStyle = c.rib; g.lineWidth = 0.8 * c.p;
    g.beginPath();
    for (const l of c.leaves) {
      const ang = leafAngle(c, l, t), L = l.len * c.p * 0.95;
      g.moveTo(c.sx + Math.cos(ang) * L * 0.25, c.sy + Math.sin(ang) * L * 0.25); g.lineTo(c.sx + Math.cos(ang) * L, c.sy + Math.sin(ang) * L);
    }
    g.stroke();
  };

  Wd.drawTuft = (g, tf, t) => {
    g.lineCap = 'round';
    for (let pass = 0; pass < 2; pass++) {
      g.strokeStyle = pass ? tf.col2 : tf.col; g.lineWidth = (pass ? 0.8 : 1.3) * tf.p;
      g.beginPath();
      for (let i = pass; i < tf.blades.length; i += 2) {
        const bl = tf.blades[i], bx = tf.sx + bl.dx * tf.p, L = bl.len * tf.p;
        const lean = bl.lean + tf.b * 0.9 + Math.sin(t * 1.1 + bl.ph) * 0.05;
        g.moveTo(bx, tf.sy);
        g.quadraticCurveTo(bx + lean * L * 0.2, tf.sy - L * 0.6, bx + lean * L, tf.sy - L * Math.cos(lean * 0.6));
      }
      g.stroke();
    }
  };

  Wd.drawFloater = (g, fl, t) => {
    const p = J.pz(fl.Z), sx = J.sx(fl.x, fl.Z), sy = J.surfScreen(fl.Z) + 1.5, r = fl.r * p;
    // roots
    g.strokeStyle = 'rgba(205,190,160,0.45)'; g.lineWidth = 0.7 * p;
    g.beginPath();
    for (let i = 0; i < fl.roots; i++) {
      const ox = (i / Math.max(1, fl.roots - 1) - 0.5) * r * 0.8, L = fl.rl * p * (0.6 + ((i * 37) % 10) / 20);
      const sw = Math.sin(t * 0.8 + fl.ph + i) * 4 * p - fl.vx * 0.15;
      g.moveTo(sx + ox, sy + 1); g.quadraticCurveTo(sx + ox + sw * 0.5, sy + L * 0.5, sx + ox + sw, sy + L);
    }
    g.stroke();
    // leaf seen from below: a dark disc with light leaking at the rim
    g.fillStyle = fl.small ? 'rgba(52,74,34,0.92)' : 'rgba(40,62,30,0.94)';
    g.beginPath(); g.ellipse(sx, sy, r, r * 0.24, fl.rot * 0.05, 0, 6.283); g.fill();
    g.strokeStyle = 'rgba(170,210,120,0.5)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(sx, sy, r, r * 0.24, fl.rot * 0.05, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  };

  Wd.drawSprite = (g, s) => g.drawImage(s.c, s.x, s.y, s.w, s.h);

  // ---------- hit tests ----------
  Wd.woodAt = (sx, sy) => {
    let best = null, bd = 1e9;
    for (const s of Wd.segs) {
      const ax = J.sx(s.x0, s.z0), ay = J.sy(s.y0, s.z0), bx = J.sx(s.x1, s.z1), by = J.sy(s.y1, s.z1);
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
      const tt = J.clamp(((sx - ax) * dx + (sy - ay) * dy) / L2, 0, 1);
      const d = Math.hypot(ax + dx * tt - sx, ay + dy * tt - sy) - J.lerp(s.r0, s.r1, tt) * J.pz(s.z0) - 6;
      if (d < 0 && d < bd) { bd = d; best = s; }
    }
    return best;
  };
  Wd.rockAt = (sx, sy) => {
    for (const r of Wd.rocks) { const p = J.pz(r.Z), d = Math.hypot((J.sx(r.x, r.Z) - sx) / 1.25, J.sy(r.y, r.Z) - sy); if (d < r.r * p) return r; }
    return null;
  };
  // returns depth Z if the point lies on the sand (or the substrate below), else -1
  Wd.sandZ = (sx, sy) => {
    const frontY = J.sy(J.floorY(J.ux(sx, 0), 0), 0), backY = J.sy(J.floorY(J.ux(sx, J.view.D), J.view.D), J.view.D);
    if (sy < backY) return -1;
    if (sy >= frontY) return 0;
    let lo = 0, hi = J.view.D;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2, y = J.sy(J.floorY(J.ux(sx, m), m), m); if (y > sy) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };
})();
