/* Jolbela · input: touch, mouse and stylus on the water — ripples, currents, fish, plants, sand, glass, pinch zoom */
(function () {
  'use strict';
  const J = window.J;
  const I = (J.input = {});
  const ptrs = new Map();
  let primary = null, pinch = null, lastMoveT = 0;

  const toScene = (cx, cy) => { const z = J.zoom; return { x: z.x + (cx - z.x) / z.z, y: z.y + (cy - z.y) / z.z }; };
  const haptic = (ms) => { if (J.settings.haptics) try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  let look = 0;
  I.init = (stage) => {
    const track = e => { look = J.clamp(e.clientX / J.view.W * 2 - 1, -1, 1); };
    stage.addEventListener('pointermove', track);
    stage.addEventListener('pointerdown', track);
    stage.addEventListener('pointerleave', () => { look = 0; });
    stage.addEventListener('pointerdown', down, { passive: false });
    stage.addEventListener('pointermove', move, { passive: false });
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('lostpointercapture', up);
    stage.addEventListener('contextmenu', (e) => e.preventDefault());
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const z = J.zoom, nz = J.clamp(z.z * Math.exp(-e.deltaY * 0.0015), 1, 2.5);
      if (nz <= 1.02) { z.z = 1; z.x = J.view.W / 2; z.y = J.view.H / 2; return; }
      if (z.z <= 1.001) { z.x = e.clientX; z.y = e.clientY; }
      z.z = nz;
    }, { passive: false });
    // stop the page itself from scrolling or zooming
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('touchmove', (e) => { if (e.target.closest && e.target.closest('#stage')) e.preventDefault(); }, { passive: false });
  };

  function down(e) {
    e.preventDefault();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {}
    if (J.settings.soundOn && !J.audio.on) { J.audio.enable(); J.ui && J.ui.refresh(); }
    const s = toScene(e.clientX, e.clientY), now = performance.now();
    const p = { id: e.pointerId, x: s.x, y: s.y, cx: e.clientX, cy: e.clientY, t: now, speed: 0, ax: s.x, ay: s.y, pinch: false };
    ptrs.set(e.pointerId, p);
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d0: Math.hypot(a.cx - b.cx, a.cy - b.cy) || 1, z0: J.zoom.z, mx: (a.cx + b.cx) / 2, my: (a.cy + b.cy) / 2, active: false };
    }
    J.ui && J.ui.touchedWater();
    if (J.mode.glass) { J.glassWipe(e.clientX, e.clientY, e.clientX, e.clientY, 18 * J.view.u); return; }
    if (J.mode.feed) { J.life.dropFood(s.x); J.ui && J.ui.feedUsed(); if (!primary) setPrimary(p); return; }
    if (ptrs.size === 1) I.tap(s.x, s.y);
    if (!primary) setPrimary(p);
  }
  function setPrimary(p) {
    primary = p.id;
    const f = J.life.finger; f.down = true; f.sx = p.x; f.sy = p.y; f.speed = 0; f.still = 0; f.attractT = 0;
  }

  function move(e) {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    e.preventDefault();
    const now = performance.now(), dt = Math.max(0.004, (now - p.t) / 1000);
    const s = toScene(e.clientX, e.clientY);
    const dx = s.x - p.x, dy = s.y - p.y;
    const inst = Math.min(3000, Math.hypot(dx, dy) / dt * J.zoom.z);
    p.speed += (inst - p.speed) * 0.4;
    // two fingers: pinch to look closer
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const ax = a === p ? e.clientX : a.cx, ay = a === p ? e.clientY : a.cy, bx = b === p ? e.clientX : b.cx, by = b === p ? e.clientY : b.cy;
      const d = Math.hypot(ax - bx, ay - by);
      if (!pinch.active && Math.abs(d / pinch.d0 - 1) > 0.12) { pinch.active = true; if (J.zoom.z <= 1.001) { J.zoom.x = pinch.mx; J.zoom.y = pinch.my; } }
      if (pinch.active) {
        J.zoom.z = J.clamp(pinch.z0 * (d / pinch.d0), 1, 2.5);
        p.cx = e.clientX; p.cy = e.clientY; p.x = s.x; p.y = s.y; p.t = now;
        return;
      }
    }
    p.cx = e.clientX; p.cy = e.clientY;
    if (J.mode.glass) { const z = J.zoom; J.glassWipe(z.x + (p.x - z.x) * z.z, z.y + (p.y - z.y) * z.z, e.clientX, e.clientY, 18 * J.view.u); p.x = s.x; p.y = s.y; p.t = now; return; }
    if (!J.mode.feed) I.drag(p.x, p.y, s.x, s.y, p.speed, dt);
    p.x = s.x; p.y = s.y; p.t = now;
    if (p.id === primary) {
      const f = J.life.finger; f.sx = s.x; f.sy = s.y; f.speed = p.speed; lastMoveT = now;
      if (Math.hypot(s.x - p.ax, s.y - p.ay) > 7) { p.ax = s.x; p.ay = s.y; f.still = 0; }
    }
  }

  function up(e) {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) {
      if (pinch && pinch.active && J.zoom.z < 1.08) { J.zoom.z = 1; J.zoom.x = J.view.W / 2; J.zoom.y = J.view.H / 2; }
      pinch = null;
    }
    if (e.pointerId === primary) {
      primary = null;
      const f = J.life.finger;
      const next = [...ptrs.values()][0];
      if (next) setPrimary(next); else { f.down = false; f.speed = 0; f.still = 0; }
    }
  }

  // called every frame: track how long the finger has rested
  I.frame = (dt) => {
    if (J.three3d && !J.reducedMotion) {
      const V = J.view;
      const drift = J.settings.drift ? 0.44 * Math.sin(J.time * 0.23) : 0;
      const target = (drift + (J.mode.still ? 0 : look)) * Math.min(34, V.W * 0.055);
      V.eye = J.lerp(V.eye, target, 1 - Math.exp(-dt * 3.4));
    }
    const f = J.life.finger;
    if (!f.down) return;
    if (performance.now() - lastMoveT > 60) f.speed *= Math.exp(-dt * 10);
    if (f.speed < 25) f.still += dt;
  };

  // ---------- what a touch does ----------
  I.tap = (x, y) => {
    const L = J.life, Wd = J.world, V = J.view, u = V.u;
    J.reef.brush(x, y, 0);
    const habitat = J.habitat.touch(x, y, true);
    const b = L.bubbleAt(x, y);
    if (b && !habitat) { L.popBubble(b); return 'bubble'; }
    J.field.disturb(x, y, 15 * u, -24);
    L.kick(x, y, 80 * u, 70);
    const plant = Wd.brush(x, y, 0, 0, true);
    J.audio.splash(x / V.W, 0.45);
    const f = L.fishAt(x, y);
    if (habitat && !f) {
      if (habitat === 'worm') L.sediment(x, y, J.view.D * 0.2, 0.3);
      haptic(8);
      return habitat;
    }
    if (f) {
      L.touchFish(f, x, y);
      haptic(12);
      return 'fish';
    }
    L.bubblesAtScreen(x, y, 1 + ((Math.random() * 3) | 0));
    // fish close by react, each to its own temperament
    for (const o of L.fish) {
      const s = L.toScreen(o), d = Math.hypot(s.x - x, s.y - y);
      if (d < 85 * u * o.sens && o.flee <= 0 && !o.att) L.startle(o, x, y, 0.3, false);
    }
    const c = L.critterAt(x, y);
    if (c) { L.touchCritter(c); return 'critter'; }
    const wood = Wd.woodAt(x, y);
    if (wood) {
      const z = (wood.z0 + wood.z1) / 2 - 8;
      L.bubblesAtScreen(x, y, 3 + ((Math.random() * 4) | 0), z);
      L.kick(x, y, 60 * u, 90);
      if (wood.moss || Math.random() < 0.35) L.revealShrimp(wood);
      return 'wood';
    }
    const rock = Wd.rockAt(x, y);
    if (rock) { L.bubblesAtScreen(x, y, 2, rock.Z - rock.r); return 'rock'; }
    if (plant) { L.bubblesAtScreen(x, y, 2 + ((Math.random() * 2) | 0), plant.Z - 4); return 'plant'; }
    const sz = Wd.sandZ(x, y);
    if (sz >= 0) { L.sediment(x, Math.min(y, J.sy(J.floorY(J.ux(x, sz), sz), sz)), sz, 1); J.audio.sand(x / V.W); return 'sand'; }
    return 'water';
  };

  I.drag = (x0, y0, x1, y1, speed, dt) => {
    const u = J.view.u, F = J.field;
    const k = J.clamp(speed / 900, 0.04, 1.3);
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / (F.cell * 1.3)));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      F.disturb(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (9 + 12 * k) * u, -(3 + 14 * k) / Math.sqrt(n));
    }
    const vx = (x1 - x0) / dt, vy = (y1 - y0) / dt, m = Math.hypot(vx, vy) || 1, cap = Math.min(m, 900) / m;
    J.flow.add(x1, y1, vx * cap * 0.55, vy * cap * 0.55, (45 + 55 * k) * u);
    const plant = J.world.brush(x1, y1, x1 - x0, y1 - y0, false);
    if (plant && Math.random() < dt * 9) J.life.bubblesAtScreen(x1, y1, 1, plant.Z - 3);
    J.reef.brush(x1, y1, x1 - x0);
    J.habitat.touch(x1, y1, false);
    J.drag = Math.max(J.drag, speed);
    if (speed > 650 && Math.random() < k * 0.6) J.life.bubblesAtScreen(x1, y1, 1 + ((k * 3) | 0));
  };
})();
