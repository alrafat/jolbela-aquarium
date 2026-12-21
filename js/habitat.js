/* Life on the sand and in the water column. Both views use the same poses. */
(function () {
  'use strict';
  const J = window.J, H = J.habitat = {};
  const segments = 16;

  H.build = () => {
    const { D, W, u, mobile } = J.view;
    const rand = J.seeded(183);
    const Z = 0.45 * D, x = J.ux(W * (mobile ? 0.52 : 0.59), Z);
    H.outlet = { kind: 'outlet', Z: D * 0.59, x: J.ux(46 * u, D * 0.59), y: 0, burst: 0, next: 0 };
    H.stone = { kind: 'stone', x, Z, y: J.floorY(x, Z) - 5 * u, burst: 0, next: 0 };
    H.worms = [];
    for (const [fx, depth] of [[0.38, 0.36], [0.51, 0.23], [0.64, 0.29]]) {
      for (let i = 0; i < (mobile ? 3 : 5); i++) {
        const Z = (depth + rand() * 0.046) * D;
        const x = J.ux(W * fx + (rand() - 0.5) * 32 * u, Z);
        H.worms.push({ kind: 'worm', x, Z, y: J.floorY(x, Z), phase: rand() * 6.28,
          length: (12 + rand() * 17) * u, extension: 1, hide: 0,
          joints: Array.from({ length: segments }, () => ({})) });
      }
    }
    H.fleas = Array.from({length: mobile ? 9 : 16}, () => {
      const Z = D * (0.11 + rand() * 0.42), x = J.ux(W * (0.08 + rand() * 0.84), Z);
      return { kind: 'flea', x, Z, y: J.lerp(J.surfY(), J.floorY(x, Z), 0.3 + rand() * 0.58),
        vx: 0, vy: 0, next: rand(), phase: rand() * 6.28 };
    });
    J.reef.build();
    H.objects = [...J.reef.treasures, ...J.reef.beds, H.outlet, H.stone, ...H.worms, ...H.fleas];
    H.update(0, J.time);
  };

  function near(o, x, y) {
    return Math.hypot(J.sx(o.x, o.Z) - x, J.sy(o.y, o.Z) - y);
  }
  H.touch = (x, y, tap) => {
    const u = J.view.u;
    let hit;
    for (const w of H.worms) {
      if (near(w, x, y) > 36 * u) continue;
      w.hide = J.rand(1, 2.6);
      hit = 'worm';
    }
    for (const f of H.fleas) {
      const d = near(f, x, y);
      if (d > 62 * u) continue;
      f.vx = (J.sx(f.x, f.Z) < x ? -1 : 1) * 110 * u;
      f.vy = -130 * u; f.next = 0.7;
      if (d < 13) hit = 'flea';
    }
    if (tap && near(H.outlet, x, y) < 28 * u) {
      H.outlet.burst = 1.5; H.outlet.next = 0;
      return 'outlet';
    }
    if (tap && near(H.stone, x, y) < 27 * u) {
      H.stone.burst = 2; H.stone.next = 0;
      return 'stone';
    }
    return hit;
  };

  H.update = (dt, t) => {
    J.reef.update(dt,t);
    const { W, u } = J.view, stone = H.stone;
    // The return nozzle floats just below the waterline as the tank drains.
    const outlet = H.outlet;
    outlet.y = J.surfY() + 48 * u;
    outlet.burst -= dt; outlet.next -= dt;
    const jet = outlet.burst > 0 ? 2.5 : J.settings.filter;
    if (jet > 0 && outlet.next <= 0) {
      outlet.next = 0.16 / jet;
      const sx = J.sx(outlet.x, outlet.Z), sy = J.sy(outlet.y, outlet.Z);
      J.flow.add(sx + 19 * u, sy, 48 * jet, -6, 44 * u);
      J.life.addBubble(outlet.x + 4 * u, outlet.y + J.rand(-4, 4) * u,
        outlet.Z, J.rand(0.9, 2.1) * u, -8);
    }
    stone.burst -= dt; stone.next -= dt;
    const rate = stone.burst > 0 ? 3 : J.settings.bubbles;
    if (rate > 0 && stone.next <= 0) {
      stone.next = J.rand(0.045, 0.14) / rate;
      J.life.addBubble(stone.x + J.rand(-13, 13) * u, stone.y - 5 * u,
        stone.Z + J.rand(-5, 5) * u, J.rand(1, 3.4) * u, -J.rand(16, 36));
    }
    for (const w of H.worms) {
      w.hide -= dt;
      w.extension = J.lerp(w.extension, w.hide > 0 ? 0 : 1, Math.min(1, dt * (w.hide > 0 ? 21 : 1.7)));
      // Anchor the head in the substrate. A wave travels up the exposed tail.
      let x = w.x, y = w.y + 1.5 * u;
      for (let i = 0; i < segments; i++) {
        const k = i / segments, j = w.joints[i];
        const a = 0.95 * Math.sin(t * 3.7 + w.phase - k * 4.6) + Math.sin(t + w.phase) * k * 0.58;
        x += Math.sin(a) * w.length / segments;
        y -= Math.cos(a) * w.length / segments;
        j.x = x; j.y = y + (1 - w.extension) * w.length;
        j.Z = w.Z + 3 * k * u * Math.sin(w.phase + k * 3 - t * 2.1);
        j.r = (1.42 - 0.72 * k) * u;
      }
    }
    for (const f of H.fleas) {
      f.next -= dt;
      if (f.next <= 0) {
        f.next = J.rand(0.38, 1.28);
        f.vx = J.rand(-30, 30) * u;
        f.vy = -J.rand(26, 64) * u;
      }
      f.vx *= Math.exp(-dt * 4);
      f.vy = J.lerp(f.vy, 11 * u, 1 - Math.exp(-dt * 5));
      f.x = J.clamp(f.x + f.vx * dt, J.ux(12, f.Z), J.ux(W - 12, f.Z));
      f.y = J.clamp(f.y + f.vy * dt, J.surfY() + 15, J.floorY(f.x, f.Z) - 12);
      f.stroke = 0.66 + 0.38 * Math.sin(f.phase + t * 9);
    }
  };

  H.draw = (g, o) => {
    const x = J.sx(o.x, o.Z), y = J.sy(o.y, o.Z), s = J.view.u * J.pz(o.Z);
    g.save();
    if (o.kind === 'worm') {
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y);
      for (const j of o.joints) if (j.y < o.y) g.lineTo(J.sx(j.x, j.Z), J.sy(j.y, j.Z));
      g.lineWidth = 2.8 * s; g.strokeStyle = '#873b36'; g.stroke();
      g.lineWidth = 1.2 * s; g.strokeStyle = '#ffa881'; g.stroke();
    } else {
      g.translate(x, y); g.scale(s, s);
      if (o.kind === 'outlet') {
        g.fillStyle = '#19323b'; g.fillRect(-80, -7, 80, 14);
        g.fillStyle = '#47656a'; g.fillRect(-80, -6, 78, 3);
        g.fillStyle = '#78959b'; g.fillRect(-10, -8, 3, 16);
        g.fillStyle = '#071d23'; g.beginPath(); g.ellipse(0, 0, 3, 7, 0, 0, 6.29); g.fill();
      } else if (o.kind === 'stone') {
        g.strokeStyle = '#446068'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(44, 4, 100, -22); g.stroke();
        g.fillStyle = '#182f34'; g.beginPath(); g.ellipse(0, 1, 21, 10, 0, 0, 6.29); g.fill();
        g.fillStyle = '#6fa5a2'; g.beginPath(); g.ellipse(0, -4, 17, 6, 0, 0, 6.29); g.fill();
      } else {
        g.fillStyle = '#ffdca2bc'; g.beginPath(); g.ellipse(0, 0, 2.7, 4, 0, 0, 6.29); g.fill();
        g.fillStyle = '#492e25'; g.fillRect(-1, -3, 2, 2);
        g.strokeStyle = '#ffe9b8bd';
        g.beginPath(); g.moveTo(-5, -6 * o.stroke); g.lineTo(0, -2); g.lineTo(5, -6 * o.stroke); g.stroke();
      }
    }
    g.restore();
  };

  H.build3D = (T, scene) => {
    const updateReef = J.reef.build3D(T, scene);
    const {u} = J.view, a = H.stone;
    const nozzle = new T.Group();
    nozzle.scale.setScalar(u);
    scene.add(nozzle);
    function tube(r, length, x, color) {
      const part = new T.Mesh(new T.CylinderGeometry(r, r, length, 24), new T.MeshPhongMaterial({color}));
      part.rotation.z = Math.PI / 2;
      part.position.x = x;
      nozzle.add(part);
    }
    tube(7, 100, -51, 0x405962);
    tube(8, 4, -10, 0x76979b);
    tube(7.6, 2, -1, 0x779697);
    tube(6.2, 1, 0, 0x13252c);
    const stone = new T.Group();
    stone.position.set(a.x, -a.y, -a.Z); stone.scale.setScalar(u);
    scene.add(stone);
    function disc(r, h, y, color) {
      const part = new T.Mesh(new T.CylinderGeometry(r, r, h, 36), new T.MeshPhongMaterial({color}));
      part.position.y = y; stone.add(part);
    }
    disc(21, 8, 0, 0x415d62); disc(19, 2, 4, 0xa2d2cd); disc(17, 1, 5, 0x79b9bd);
    const hose = new T.CatmullRomCurve3([[13,0,0],[44,0,-6],[79,-2,-34],[120,-6,-55]]
      .map(p => new T.Vector3(...p)));
    stone.add(new T.Mesh(new T.TubeGeometry(hose, 24, 2.1, 8, false),
      new T.MeshPhongMaterial({color:0x8eb8bf, transparent:true, opacity:0.72})));

    // One instanced mesh for all the joints and one for the translucent shells.
    const sphere = new T.SphereGeometry(1, 9, 6), pose = new T.Object3D();
    function batch(n, opacity) {
      const mesh = new T.InstancedMesh(sphere, new T.MeshPhongMaterial({
        shininess: 45, transparent: opacity < 1, opacity, depthWrite: opacity === 1,
      }), n);
      mesh.frustumCulled = false; scene.add(mesh);
      return mesh;
    }
    const parts = batch(H.worms.length * segments + H.fleas.length * 3, 1);
    const shells = batch(H.fleas.length, 0.65);
    const color = new T.Color();
    function place(mesh, index, x, y, z, rx, ry, angle, tint) {
      pose.position.set(x, -y, -z); pose.rotation.z = angle;
      pose.scale.set(rx, ry, rx); pose.updateMatrix();
      mesh.setMatrixAt(index, pose.matrix);
      mesh.setColorAt(index, color.setRGB(...tint));
    }
    return () => {
      updateReef();
      nozzle.position.set(H.outlet.x, -H.outlet.y, -H.outlet.Z);
      let n = 0;
      for (const w of H.worms) {
        for (const j of w.joints) {
          if (j.y > w.y) continue;
          place(parts, n++, j.x, j.y, j.Z, j.r, j.r * 1.32, 0, [0.94,0.31,0.19]);
        }
      }
      H.fleas.forEach((f, i) => {
        place(shells, i, f.x, f.y, f.Z, 2.8*u, 4*u, 0.25, [1,0.8,0.48]);
        place(parts, n++, f.x, f.y-2*u, f.Z-2*u, u, u, 0, [0.07,0.04,0.03]);
        for (const side of [-1,1]) {
          place(parts, n++, f.x+side*2.2*u, f.y-3*u, f.Z, 0.44*u, 3.2*u,
            -side*f.stroke, [1,0.85,0.57]);
        }
      });
      parts.count = n;
      for (const mesh of [parts, shells]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    };
  };
})();
