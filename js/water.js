/* AquaZen · water: a height-field ripple simulation and a coarse current (flow) field */
(function () {
  'use strict';
  const J = window.J;

  // ---------- height field (screen space, drives refraction + sparkle) ----------
  const F = (J.field = { w: 0, h: 0, cell: 6, a: null, b: null, bytes: null, acc: 0, damp: 0.985, dirty: true });

  F.resize = (W, H) => {
    F.cell = Math.max(4, Math.sqrt((W * H) / 16000));
    F.w = Math.max(16, Math.round(W / F.cell));
    F.h = Math.max(16, Math.round(H / F.cell));
    F.a = new Float32Array(F.w * F.h);
    F.b = new Float32Array(F.w * F.h);
    F.bytes = new Uint8Array(F.w * F.h);
  };

  // add a smooth bump (negative = pushed down) at screen point
  F.disturb = (sx, sy, radius, amount) => {
    const w = F.w, h = F.h, c = F.cell;
    const gx = sx / c, gy = sy / c, r = Math.max(1, radius / c);
    const x0 = Math.max(1, Math.floor(gx - r)), x1 = Math.min(w - 2, Math.ceil(gx + r));
    const y0 = Math.max(1, Math.floor(gy - r)), y1 = Math.min(h - 2, Math.ceil(gy + r));
    const a = F.a, r2 = r * r;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - gx, dy = y - gy, d2 = dx * dx + dy * dy;
        if (d2 < r2) { const k = Math.cos((Math.sqrt(d2) / r) * Math.PI * 0.5); a[y * w + x] += amount * k * k; }
      }
    }
  };

  F.step = () => {
    const w = F.w, h = F.h, a = F.a, b = F.b, damp = F.damp;
    for (let y = 1; y < h - 1; y++) {
      let i = y * w + 1;
      for (let x = 1; x < w - 1; x++, i++) {
        const v = (a[i - 1] + a[i + 1] + a[i - w] + a[i + w]) * 0.5 - b[i];
        b[i] = v * damp;
      }
    }
    F.a = b; F.b = a;
  };

  F.update = (dt) => {
    F.acc += dt;
    let n = 0;
    while (F.acc > 1 / 60 && n < 3) { F.step(); F.acc -= 1 / 60; n++; }
    if (F.acc > 0.1) F.acc = 0;
    F.dirty = n > 0;
  };

  F.encode = () => {
    const a = F.a, o = F.bytes, n = a.length;
    for (let i = 0; i < n; i++) {
      let v = 128 + a[i] * 2.2;
      o[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    return o;
  };

  F.sample = (sx, sy) => {
    const x = J.clamp(Math.round(sx / F.cell), 0, F.w - 1), y = J.clamp(Math.round(sy / F.cell), 0, F.h - 1);
    return F.a[y * F.w + x];
  };
  F.energyNear = (sx, sy) => {
    const x = J.clamp(Math.round(sx / F.cell), 1, F.w - 2), y = J.clamp(Math.round(sy / F.cell), 1, F.h - 2), w = F.w, a = F.a, i = y * w + x;
    return Math.abs(a[i + 1] - a[i - 1]) + Math.abs(a[i + w] - a[i - w]);
  };

  // ---------- flow field (local currents from touch, filter, water change) ----------
  const W2 = (J.flow = { w: 0, h: 0, cell: 34, vx: null, vy: null, tx: null, ty: null });
  W2.resize = (W, H) => {
    W2.cell = Math.max(26, Math.min(W, H) / 13);
    W2.w = Math.ceil(W / W2.cell) + 1; W2.h = Math.ceil(H / W2.cell) + 1;
    const n = W2.w * W2.h;
    W2.vx = new Float32Array(n); W2.vy = new Float32Array(n);
    W2.tx = new Float32Array(n); W2.ty = new Float32Array(n);
  };
  W2.add = (sx, sy, fx, fy, radius) => {
    const c = W2.cell, r = radius / c, gx = sx / c, gy = sy / c;
    const x0 = Math.max(0, Math.floor(gx - r)), x1 = Math.min(W2.w - 1, Math.ceil(gx + r));
    const y0 = Math.max(0, Math.floor(gy - r)), y1 = Math.min(W2.h - 1, Math.ceil(gy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x - gx, dy = y - gy, d2 = (dx * dx + dy * dy) / (r * r);
      if (d2 < 1) {
        const k = (1 - d2) * (1 - d2), i = y * W2.w + x;
        let nx = W2.vx[i] + fx * k, ny = W2.vy[i] + fy * k; const m = Math.hypot(nx, ny);
        if (m > 420) { nx *= 420 / m; ny *= 420 / m; }
        W2.vx[i] = nx; W2.vy[i] = ny;
      }
    }
  };
  W2.update = (dt) => {
    const w = W2.w, h = W2.h, vx = W2.vx, vy = W2.vy, tx = W2.tx, ty = W2.ty;
    const decay = Math.exp(-dt * 0.9), mixK = Math.min(1, dt * 3.5);
    // diffuse + decay (lets circular strokes leave a lingering swirl)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const l = x > 0 ? i - 1 : i, r = x < w - 1 ? i + 1 : i, u = y > 0 ? i - w : i, d = y < h - 1 ? i + w : i;
      tx[i] = (vx[i] + (vx[l] + vx[r] + vx[u] + vx[d] - 4 * vx[i]) * 0.25 * mixK) * decay;
      ty[i] = (vy[i] + (vy[l] + vy[r] + vy[u] + vy[d] - 4 * vy[i]) * 0.25 * mixK) * decay;
    }
    W2.vx = tx; W2.vy = ty; W2.tx = vx; W2.ty = vy;
  };
  const out = { x: 0, y: 0 };
  // sample local current + gentle background circulation from the filter
  W2.sample = (sx, sy) => {
    const c = W2.cell, gx = J.clamp(sx / c, 0, W2.w - 1.001), gy = J.clamp(sy / c, 0, W2.h - 1.001);
    const x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, w = W2.w, i = y0 * w + x0;
    const vx = W2.vx, vy = W2.vy;
    out.x = (vx[i] * (1 - fx) + vx[i + 1] * fx) * (1 - fy) + (vx[i + w] * (1 - fx) + vx[i + w + 1] * fx) * fy;
    out.y = (vy[i] * (1 - fx) + vy[i + 1] * fx) * (1 - fy) + (vy[i + w] * (1 - fx) + vy[i + w + 1] * fx) * fy;
    // filter: outlet at the upper left pushes water right along the top, it returns lower down
    const V = J.view, f = J.settings.filter, ny = sy / V.H, t = J.time || 0;
    const band = Math.cos(J.clamp((ny - 0.08) / 0.85, 0, 1) * Math.PI); // +1 at top, -1 at bottom
    out.x += f * 26 * band * (0.75 + 0.25 * Math.sin(t * 0.37 + sy * 0.01));
    out.y += f * 6 * Math.sin(t * 0.23 + sx * 0.008);
    // water change currents
    const wc = J.waterChange;
    if (wc && wc.drainK > 0.01) {
      const dx = wc.drainX - sx, dy = wc.drainY - sy, d = Math.sqrt(dx * dx + dy * dy) + 40;
      const k = (wc.drainK * 9000) / (d * d) * 60;
      out.x += (dx / d) * Math.min(k, 90); out.y += (dy / d) * Math.min(k, 90);
    }
    if (wc && wc.fillK > 0.01) {
      const dx = sx - wc.fillX, dy = sy - wc.fillY, d = Math.sqrt(dx * dx + dy * dy) + 60;
      const k = Math.min(140, (wc.fillK * 30000) / d);
      out.x += (dx / d) * k * 0.8 + wc.fillK * 20; out.y += (dy / d) * k;
    }
    return out;
  };
})();
