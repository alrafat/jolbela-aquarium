/* AquaZen · 3D scene with Three.js: modelled fish, stones, driftwood, plants and a water pass on top.
   World units are CSS pixels. Simulation coords (x right, y down, Z into the tank) map to
   Three.js as (x, -y, -Z); the camera reproduces J.sx / J.sy exactly, so touch tests stay true. */
(function () {
  'use strict';
  const J = window.J;
  const S3 = (J.s3d = { ok: false });
  let T, renderer, scene, cam, rt, compScene, compCam, compMat, glowScene, fieldTex, glassTex, fieldBytes;
  let built = null; // per-build objects
  const U = {
    uTime: { value: 0 }, uStars: { value: 0 }, uCaus: { value: 0.8 }, uCausCol: { value: null }, uCausScale: { value: 270 }, uSurfW: { value: 0 },
    uSunDir: { value: null }, uSunCol: { value: null }, uAmb: { value: null }, uFogCol: { value: null }, uFogNear: { value: 0 }, uFogFar: { value: 1 }, uFogMax: { value: 0.6 },
  };

  S3.available = () => {
    if (!window.THREE) return false;
    const q = new URLSearchParams(location.search);
    return !q.has('canvas') && !q.has('flat');
  };

  // ---------- small helpers ----------
  const hash3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  function noise3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const l = (a, b, t) => a + (b - a) * t;
    const h = (i, j, k) => hash3(xi + i, yi + j, zi + k);
    return l(l(l(h(0, 0, 0), h(1, 0, 0), u), l(h(0, 1, 0), h(1, 1, 0), u), v), l(l(h(0, 0, 1), h(1, 0, 1), u), l(h(0, 1, 1), h(1, 1, 1), u), v), w);
  }
  const fbm = (x, y, z) => noise3(x, y, z) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.15;
  const col = (c) => new T.Color(c[0] / 255, c[1] / 255, c[2] / 255);
  const W3 = (x, y, Z) => new T.Vector3(x, -y, -Z);

  // merge simple geometries (position, normal, color) after transforming them
  function merge(parts) {
    let nv = 0, ni = 0;
    for (const p of parts) { nv += p.g.attributes.position.count; ni += p.g.index ? p.g.index.count : p.g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), clr = new Float32Array(nv * 3), idx = new Uint32Array(ni);
    let ov = 0, oi = 0;
    const v = new T.Vector3(), n = new T.Vector3(), nm = new T.Matrix3();
    for (const p of parts) {
      const g = p.g, P = g.attributes.position, N = g.attributes.normal, m = p.m;
      nm.getNormalMatrix(m);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m); n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        pos.set([v.x, v.y, v.z], (ov + i) * 3); nor.set([n.x, n.y, n.z], (ov + i) * 3);
        const c = typeof p.c === 'function' ? p.c(v, n, i) : p.c;
        clr.set(c, (ov + i) * 3);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + ov;
      else for (let i = 0; i < P.count; i++) idx[oi + i] = i + ov;
      ov += P.count; oi += g.index ? g.index.count : P.count;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(clr, 3));
    out.setIndex(new T.BufferAttribute(idx, 1));
    return out;
  }
  // weld duplicate vertices so normals come out smooth
  function weld(g) {
    const P = g.attributes.position, map = new Map(), verts = [], index = [];
    for (let i = 0; i < P.count; i++) {
      const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4);
      let id = map.get(k);
      if (id === undefined) { id = verts.length / 3; map.set(k, id); verts.push(P.getX(i), P.getY(i), P.getZ(i)); }
      index.push(id);
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    out.setIndex(index);
    return out;
  }

  // ---------- shader snippets ----------
  const CAUSTIC_FN = `
float causticF(vec2 uv, float time){
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float t = time * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}`;
  const UNI = `uniform float uTime, uStars, uCaus, uCausScale, uSurfW, uFogNear, uFogFar, uFogMax; uniform vec3 uCausCol, uSunDir, uSunCol, uAmb, uFogCol;`;
  const causTerm = (wp, up) => `causticF(vec2(${wp}.x, ${wp}.z) / uCausScale, uTime * 0.32 + 23.0) * uCaus * smoothstep(-0.25, 0.9, ${up}) * step(${wp}.y, uSurfW)`;

  // inject world-space caustics (and optional fish swimming) into a built-in material
  function patch(mat, opts) {
    opts = opts || {};
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      let vs = sh.vertexShader, fs = sh.fragmentShader;
      vs = vs.replace('#include <common>', '#include <common>\n' + UNI + '\nvarying vec3 vCW; varying float vCUp;\n' + (opts.fish ? 'attribute vec4 aWave; attribute vec3 aTint; attribute float aFin; attribute float aFw; varying vec3 vTint; varying float vFin;' : ''));
      if (opts.fish) {
        vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    float tt = clamp(position.x + 0.5, 0.0, 1.0);
    float env = 0.12 + 0.88 * (1.0 - tt) * (1.0 - tt);
    float lat = aWave.y * env * sin(aWave.x - (1.0 - tt) * 3.6) + aWave.z * (0.5 - position.x) * (0.5 - position.x) * 0.9;
    if (aFin > 0.5 && aFin < 1.5) { float tail = max(-0.5 - position.x, 0.0); lat += tail * aWave.y * 2.4 * sin(aWave.x - 3.6 - tail * 2.5); }
    if (aFin > 0.5 && aFin < 2.5) {
      float flutter = sin(uTime * 4.1 + aWave.x * 0.3 + position.y * 16.0 + position.x * 7.0);
      transformed.z += aFw * aFw * flutter * 0.055;
    }
    if (aFin > 2.5 && aFin < 4.5) { lat += aFw * (0.42 + 0.58 * sin(uTime * 5.0 + aWave.x * 0.37 + aFin)) * 0.075 * (aFin > 3.5 ? -1.0 : 1.0); }
    if (aFin > 4.5) { lat += aFw * sin(uTime * 1.6 + aWave.x * 0.1 + position.x * 6.0) * 0.25; transformed.y += aFw * sin(uTime * 1.3 + aWave.x * 0.1) * 0.06; }
    // Open the lower jaw while eating; leave the upper lip and eye fixed.
    if (aFin == 0.0 && position.y < 0.0)
      transformed.y -= 0.035 * smoothstep(0.39, 0.5, position.x) * sin(aWave.w * 8.976);
    transformed.z += lat;
    vTint = aFin > 0.5 ? aTint : mix(vec3(1.0), aTint, 0.3);
    vFin = aFin;
  }`);
      }
      vs = vs.replace('#include <fog_vertex>', `{
    vec4 cw = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
    cw = instanceMatrix * cw;
    #endif
    cw = modelMatrix * cw; vCW = cw.xyz;
    vec3 cn = objectNormal;
    #ifdef USE_INSTANCING
    cn = mat3(instanceMatrix) * cn;
    #endif
    vCUp = normalize(mat3(modelMatrix) * cn).y;
  }
  #include <fog_vertex>`);
      fs = fs.replace('#include <common>', '#include <common>\n' + UNI + '\nvarying vec3 vCW; varying float vCUp;\n' + CAUSTIC_FN + (opts.fish ? '\nvarying vec3 vTint; varying float vFin;' : ''));
      if (opts.fish) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vTint; if (vFin < -0.5) diffuseColor.rgb = vec3(0.008, 0.013, 0.022);');
      fs = fs.replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * uCausCol * ${causTerm('vCW', 'vCUp')} * 0.85;\n` + (opts.fish ? 'float rimF = pow(1.0 - abs(dot(normal, geometryViewDir)), 3.0); outgoingLight += vec3(0.035, 0.09, 0.1) * rimF * step(vFin, 0.5); outgoingLight = outgoingLight / (0.86 + 0.33 * outgoingLight); outgoingLight += uStars * (diffuseColor.rgb * 1.05 + vec3(0.07,0.32,0.47) * rimF);\n' : '') + '#include <opaque_fragment>');
      if (opts.iris) {
        sh.uniforms.uIris = { value: new T.Vector3(...opts.iris).multiplyScalar(1 / 255) };
        fs = 'uniform vec3 uIris;\n' + fs.replace('#include <opaque_fragment>', `
          if (vFin < -0.5) {
            vec2 eye = vMapUv - 0.5;
            float r = length(eye);
            vec3 iris = mix(uIris, vec3(1.0,0.91,0.65), 0.35 + eye.y);
            outgoingLight = mix(vec3(0.009,0.024,0.042), iris, smoothstep(0.25,0.31,r) * (1.0-smoothstep(0.41,0.49,r)));
            outgoingLight += vec3(0.96) * (1.0-smoothstep(0.055,0.13,length(eye-vec2(-0.10,0.14))));
          }
          #include <opaque_fragment>`);
      }
      sh.vertexShader = vs; sh.fragmentShader = fs;
    };
    mat.customProgramCacheKey = () => (opts.fish ? 'jolfish' : 'jolcaus') + (mat.vertexColors ? 'vc' : '') + (mat.map ? 'm' : '');
    return mat;
  }

  // ---------- plant shaders (instanced, swaying, lit by the same sun) ----------
  const PLANT_FRAG = `
${UNI}
${CAUSTIC_FN}
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec3 vCol; varying float vS; varying float vKind;
void main(){
  vec3 N = normalize(vN);
  float d = abs(dot(N, normalize(uSunDir)));
  float mid = 1.0 - smoothstep(0.0, 0.07, abs(vUv.x - 0.5));
  float vein = smoothstep(0.82, 1.0, fract(vUv.y * 9.0 - abs(vUv.x - 0.5) * 2.6)) * (1.0 - mid) * step(0.5, vKind);
  float edge = smoothstep(0.38, 0.5, abs(vUv.x - 0.5));
  float fleck = sin(vUv.y*65.0 + 2.0*sin(vUv.x*29.0)) * sin(vUv.x*45.0 + vUv.y*17.0);
  vec3 base = vCol * (1.0 + mid * 0.35 - vein * 0.22 + edge * 0.16 + fleck * 0.09);
  base += vec3(0.10,0.14,0.03) * edge * vS;
  vec3 c = base * (uAmb + uSunCol * (0.35 + 0.65 * d)) + base * 0.18 * smoothstep(0.2, 1.0, vS);
  c += base * uCausCol * causticF(vec2(vW.x, vW.z) / uCausScale, uTime * 0.32 + 23.0) * uCaus * 0.9 * step(vW.y, uSurfW);
  c *= mix(vec3(0.20,0.36,0.39),vec3(1.08,1.0,0.82),smoothstep(0.0,1.0,vS));
  float f = clamp((cameraPosition.z - vW.z - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0) * uFogMax;
  gl_FragColor = vec4(mix(c, uFogCol, f), 1.0);
}`;
  const BLADE_VERT = `
${UNI}
attribute vec4 aP; attribute vec4 aD; attribute vec4 aB; attribute vec3 aC;
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec3 vCol; varying float vS; varying float vKind;
void main(){
  float s = position.y;
  float A = (aB.y * 0.4 + aB.z * 0.6 + aB.x * 1.3) * 1.1 + sin(uTime * aB.w + aD.w + s * 2.2) * 0.08 * (0.4 + s);
  vec2 c = abs(A) < 0.001 ? vec2(0.0, s) : vec2((1.0 - cos(A * s)) / A, sin(A * s) / A);
  vec3 p = aP.xyz + vec3(c.x, c.y, 0.0) * aD.x;
  float tw = aD.z + s * 2.6 + uTime * 0.25 * aB.w;
  vec3 wdir = vec3(cos(tw), 0.0, sin(tw));
  float w = aD.y * (1.0 - s * s * s);
  p += wdir * position.x * w;
  float lim = uSurfW - 2.0;
  if (p.y > lim) { p.x += (p.y - lim) * sign(A + 0.0001); p.y = lim; }
  vec3 Tg = normalize(vec3(sin(A * s), cos(A * s), 0.0));
  vN = normalize(cross(Tg, wdir));
  vW = p; vUv = vec2(position.x + 0.5, s); vCol = aC; vS = s; vKind = 0.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
  const LEAF_VERT = `
${UNI}
attribute vec3 aP; attribute vec3 aDir; attribute vec4 aD; attribute vec4 aS; attribute float aB; attribute vec3 aC; attribute vec3 aC2;
varying vec3 vW; varying vec3 vN; varying vec2 vUv; varying vec3 vCol; varying float vS; varying float vKind;
void main(){
  float s = position.y;
  vec3 base = aP;
  if (aS.w > 0.5) {
    float ss = aS.y;
    float A = aS.z * 0.44 + aB * 1.43 + sin(uTime * 0.5 + (aS.w - 1.0) + ss * 2.2) * 0.08 * (0.4 + ss);
    vec2 c = abs(A) < 0.001 ? vec2(0.0, ss) : vec2((1.0 - cos(A * ss)) / A, sin(A * ss) / A);
    base += vec3(c.x, c.y, 0.0) * aS.x;
  }
  float ripple = sin(uTime * 1.23 + aD.z - s * 2.3) * 0.085;
  float bend = (aB * 0.92 + ripple) * aD.w * s;
  vec3 dir = normalize(vec3(mat2(cos(bend), -sin(bend), sin(bend), cos(bend)) * aDir.xy, aDir.z));
  vec3 sd = cross(dir, vec3(0.0, 0.0, 1.0));
  sd = length(sd) < 0.15 ? vec3(1.0, 0.0, 0.0) : normalize(sd);
  vec3 nr = normalize(cross(sd, dir));
  float sway = sin(uTime * 0.7 + aD.z + s * 1.5) * 0.035 * s;
  vec3 p = base + dir * (s * aD.x) + sd * (position.x * aD.y) + nr * (position.z * aD.y + sway * aD.x);
  p.y -= s * s * aD.x * 0.1 * aD.w;
  float lim = uSurfW - 2.0;
  p += nr * position.x * aD.y * sin(aD.z + s * 5.0 + uTime) * 0.32;
  p.y = min(p.y, lim);
  vN = normalize(nr + sd * position.x * 1.35 + dir * bend * 0.5); vW = p; vUv = vec2(position.x + 0.5, s);
  vCol = mix(aC, aC2, smoothstep(0.0, 1.0, aS.w > 0.5 ? aS.y : s * 0.6));
  vS = s; vKind = 1.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
  const POINT_VERT = `
attribute float aSize; attribute float aAlpha; attribute vec3 aColor;
uniform float uPx; uniform float uCam;
varying float vA; varying vec3 vC;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPx * (uCam / max(1.0, -mv.z));
  vA = aAlpha; vC = aColor;
  gl_Position = projectionMatrix * mv;
}`;
  const POINT_FRAG = {
    soft: `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(vC, vA * (1.0 - d * d)); }`,
    bubble: `varying float vA; varying vec3 vC; void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard;
      float rim = smoothstep(0.62, 0.92, d) * (1.0 - smoothstep(0.92, 1.0, d)); float hl = smoothstep(0.22, 0.0, length(gl_PointCoord - vec2(0.34, 0.3)));
      gl_FragColor = vec4(vec3(0.88, 0.97, 1.0) + hl * 0.2, vA * (0.05 + rim * 0.65 + hl * 0.85)); }`,
    glow: `varying float vA; varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float k = exp(-d * d * 4.0) + exp(-d * d * 40.0) * 0.8; gl_FragColor = vec4(vC * k * vA, 1.0); }`,
  };

  // ---------- textures painted on canvases ----------
  function canvasTex(w, h, paint, repeat) {
    const c = J.makeCanvas(w, h), g = c.getContext('2d'); paint(g, w, h);
    const t = new T.CanvasTexture(c);
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; }
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    return t;
  }
  function sandTex() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#e9dfbd'; g.fillRect(0, 0, w, h);
      const img = g.getImageData(0, 0, w, h), d = img.data, R = J.seeded(5);
      for (let i = 0; i < w * h; i++) {
        const k = 0.82 + R() * 0.34 + (R() < 0.04 ? -0.22 : 0), o = i * 4;
        d[o] = 233 * k; d[o + 1] = 219 * k; d[o + 2] = 177 * k;
      }
      g.putImageData(img, 0, 0);
      for (let i = 0; i < 260; i++) {
        const x = R() * w, y = R() * h, r = 0.8 + R() * R() * 3.5, c = [[150, 130, 100], [110, 100, 92], [205, 190, 160], [140, 96, 70], [90, 88, 86]][(R() * 5) | 0];
        g.fillStyle = J.rgba(c, 0.85); g.beginPath(); g.ellipse(x, y, r, r * 0.75, R() * 3, 0, 6.283); g.fill();
      }
    }, true);
  }
  function substrateTex() {
    return canvasTex(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b49a72'); gr.addColorStop(0.5, '#8a7050'); gr.addColorStop(1, '#4c3b29');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      const R = J.seeded(8);
      for (let i = 0; i < 9000; i++) { const k = 0.55 + R() * 0.75; g.fillStyle = J.rgba([190 * k, 160 * k, 118 * k], 0.7); const s = 0.7 + R() * 2.4; g.fillRect(R() * w, R() * h, s, s * 0.8); }
      for (let i = 0; i < 160; i++) { const rx = 2 + R() * 6; g.fillStyle = J.rgba([[150, 120, 90], [100, 92, 84], [184, 164, 134], [70, 64, 60]][(R() * 4) | 0], 0.95); g.beginPath(); g.ellipse(R() * w, R() * h, rx, rx * 0.7, R() * 3, 0, 6.283); g.fill(); }
      g.fillStyle = 'rgba(255,245,220,0.25)'; g.fillRect(0, 0, w, 2);
    }, true);
  }
  function barkTex() {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#6b4b34'; g.fillRect(0, 0, w, h);
      const R = J.seeded(3);
      for (let i = 0; i < 140; i++) {
        const x = R() * w, c = R() < 0.5 ? [30, 20, 14] : [120, 92, 66];
        g.strokeStyle = J.rgba(c, 0.25 + R() * 0.35); g.lineWidth = 0.6 + R() * 2.2;
        g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * 0.05 + i) * 3, y); g.stroke();
      }
      for (let i = 0; i < 10; i++) { const x = R() * w, y = R() * h; g.fillStyle = 'rgba(20,14,10,0.6)'; g.beginPath(); g.ellipse(x, y, 4 + R() * 6, 2 + R() * 3, 0, 0, 6.283); g.fill(); }
    }, true);
  }
  function wallTex(V) {
    return canvasTex(512, 512, (g, w, h) => {
      const wall = g.createRadialGradient(w * 0.46, -h * 0.19, 0, w * 0.46, 0, h * 1.02);
      wall.addColorStop(0, '#51e0eb'); wall.addColorStop(0.36, '#076995');
      wall.addColorStop(0.72, '#052e59'); wall.addColorStop(1, '#04182d');
      g.fillStyle = wall; g.fillRect(0, 0, w, h);
      const R = J.seeded(17);
      // Out-of-focus beds of ribbon plants beyond the last rocks.
      g.save(); g.filter = 'blur(3px)';
      for (let layer = 0; layer < 3; layer++) {
        g.fillStyle = ['#08425550', '#052f4066', '#021d2e77'][layer];
        g.beginPath();
        for (let i = 0; i < 240; i++) {
          const x = R() * w, edge = Math.abs(x / w - 0.5) * 2;
          const top = h * (1 - (0.28 + edge * edge * 0.7) * (0.4 + R() * 0.68) * (1 - layer * 0.14));
          const dx = (R() - 0.5) * 90;
          g.moveTo(x, h);
          g.quadraticCurveTo(x - dx, top + 70, x + dx, top);
          g.quadraticCurveTo(x - dx + 15, top + 70, x + 12, h);
        }
        g.fill();
      }
      g.restore();
      // fade the very top so the waterline blends into the surface's underside
      g.globalCompositeOperation = 'destination-out';
      const f = g.createLinearGradient(0, 0, 0, h * 0.06); f.addColorStop(0, 'rgba(0,0,0,0.85)'); f.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = f; g.fillRect(0, 0, w, h * 0.06);
    });
  }

  // fish skin: u runs tail→head, v runs around (0 top, .5 belly, 1 top). d is height on the side (+1 back, -1 belly)
  function fishTex(sp, S, emissive) {
    return canvasTex(512, 256, (g, w, h) => {
      const C = S.cols, sideY = (d, side) => (side ? 0.75 + d * 0.25 : 0.25 - d * 0.25) * h;
      const poly = (pts, fill) => { for (const side of [0, 1]) { g.fillStyle = fill; g.beginPath(); pts.forEach(([t, d], i) => (i ? g.lineTo(t * w, sideY(d, side)) : g.moveTo(t * w, sideY(d, side)))); g.closePath(); g.fill(); } };
      const band = (t0, t1, d0, d1, fill) => poly([[t0, d0], [t1, d0], [t1, d1], [t0, d1]], fill);
      if (emissive) { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); }
      else {
        const gr = g.createLinearGradient(0, 0, 0, h);
        gr.addColorStop(0, J.rgba(C.d)); gr.addColorStop(0.2, J.rgba(C.f)); gr.addColorStop(0.5, J.rgba(C.b)); gr.addColorStop(0.8, J.rgba(C.f)); gr.addColorStop(1, J.rgba(C.d));
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }
      const R = J.seeded(sp.length * 13);
      if (sp === 'neon') {
        if (!emissive) band(0.02, 0.55, -0.99, -0.03, 'rgba(235,16,37,1)');
        const gr = g.createLinearGradient(0.12 * w, 0, 0.9 * w, 0); gr.addColorStop(0, 'rgba(40,160,255,0.2)'); gr.addColorStop(0.3, emissive ? 'rgb(60,170,255)' : 'rgb(4,140,255)'); gr.addColorStop(1, emissive ? 'rgb(30,110,220)' : 'rgb(4,128,255)');
        poly([[0.09, -0.04], [0.88, 0.02], [0.9, 0.36], [0.09, 0.32]], gr);
      } else if (sp === 'whale') {
        if (!emissive) {
          band(0,1,-1,-.39,'#ddf4f2');
          band(.946,1,-.12,-.062,'#0b1933');
          for (let i=0; i<5; i++) {
            const x = .692 + i*.027;
            poly([[x,.35],[x+.008,.31],[x-.005,-.25],[x+.004,-.43],[x-.014,-.28]],'#10253e');
          }
        }
        for (let k=0;k<8;k++) {
          const x = .065 + .087*k;
          band(x,x+.006,-.34,.99,emissive ? '#173453' : '#87c4ca91');
        }
        for (const side of [0,1]) for (let j=0;j<8;j++) {
          for (let x=.023; x<.99; x+=.034) {
            if (x>.68 && x<.821 && j<4) continue;
            const d = -.274 + .173*j + .07*R();
            g.fillStyle = emissive ? '#43cfed' : '#dbfffa';
            g.beginPath();
            g.ellipse((x+R()*.013)*w,sideY(d,side),2.7+R()*2.7,2.5+R()*2,0,0,6.283); g.fill();
          }
        }
        return;
      } else if (emissive) {
        return;
      } else if (sp === 'angel') {
        // Irregular ink patches and a tangerine crown on a pearl base.
        poly([[.14,1],[.83,1],[1,.17],[.75,.04],[.64,.41],[.42,.2]], '#ff6715');
        for (const [x,y,r] of [[.16,.4,.095],[.23,-.33,.12],[.38,-.62,.08],[.52,.37,.095],[.56,.65,.07],[.61,-.15,.045],[.8,-.38,.038]]) {
          for (const side of [0,1]) {
            g.fillStyle = '#151929'; g.beginPath();
            g.ellipse(x*w, sideY(y,side), r*w*.8, r*w*.51, side ? -.45 : .45, 0, 6.283); g.fill();
          }
        }
      } else if (sp === 'discus') {
        for (const side of [0,1]) {
          for (let n = -6; n <= 6; n++) {
            g.strokeStyle = n % 2 ? '#ef4e32' : '#bb2953';
            g.lineWidth = 4 + R()*3; g.lineCap = 'round'; g.beginPath();
            for (let k = 0; k <= 90; k++) {
              const u = k/100, v = n*.133 + .05*Math.sin(22*u+n*.56) + .032*Math.sin(53*u+n);
              if (k === 0 || R() < .036) g.moveTo(u*w,sideY(v,side));
              else g.lineTo(u*w,sideY(v,side));
            }
            g.stroke();
          }
        }
        band(.84,.89,-.65,.8,'#12344fa6');
      } else if (sp === 'loach') {
        for (const [x, width, lean] of [[.16,.18,.11],[.48,.19,.04],[.76,.15,.105]]) {
          poly([[x-lean,1],[x+width,1],[x+width+lean,-1],[x+lean,-1]], '#15172b');
        }
      } else if (sp === 'betta') {
        for (const side of [0,1]) {
          for (let i = 0; i < 200; i++) {
            const u = R()*.79, v = R()*1.5-.53;
            g.fillStyle = i%5 ? '#4bffefd4' : '#d8fbff';
            g.beginPath(); g.ellipse(u*w,sideY(v,side), 3+R()*6, 2+R()*2, 0, 0, 6.283); g.fill();
          }
        }
      } else if (sp === 'ember') {
        band(0.0, 1.0, -0.2, 0.5, 'rgba(255,120,60,0.35)');
      } else if (sp === 'rummy') {
        const gr = g.createLinearGradient(0.72 * w, 0, 0.98 * w, 0); gr.addColorStop(0, 'rgba(220,30,40,0)'); gr.addColorStop(0.35, 'rgba(225,32,42,0.95)'); gr.addColorStop(1, 'rgba(200,24,34,1)');
        g.fillStyle = gr; g.fillRect(0.72 * w, 0, 0.28 * w, h);
      } else if (sp === 'harlequin') {
        poly([[0.62, 0.6], [0.62, -0.62], [0.13, -0.05], [0.13, 0.2]], 'rgba(22,16,26,0.95)');
        band(0.62, 0.95, -0.3, 0.4, 'rgba(255,170,140,0.25)');
      } else if (sp === 'guppy') {
        for (let i = 0; i < 9; i++) { const t = 0.08 + R() * 0.45, d = (R() - 0.5) * 1.4; for (const side of [0, 1]) { g.fillStyle = ['rgba(255,140,40,0.8)', 'rgba(60,200,255,0.7)', 'rgba(20,20,20,0.75)', 'rgba(255,255,255,0.6)'][i % 4]; g.beginPath(); g.ellipse(t * w, sideY(d, side), 8 + R() * 10, 6 + R() * 6, 0, 0, 6.283); g.fill(); } }
      } else if (sp === 'rainbow') {
        const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(246,160,40,0.95)'); gr.addColorStop(0.4, 'rgba(244,190,80,0.9)'); gr.addColorStop(0.55, 'rgba(90,100,200,0.6)'); gr.addColorStop(1, 'rgba(70,84,190,0.85)');
        band(0, 1, -0.75, 0.9, gr);
        for (let i = 0; i < 4; i++) band(0.46 + i * 0.035, 0.475 + i * 0.035, -0.4, 0.55, 'rgba(30,30,50,0.45)');
      } else if (sp === 'gourami') {
        band(0.62, 0.92, -1, -0.25, 'rgba(214,112,28,0.55)');
        band(0.1, 0.9, 0.7, 1, 'rgba(255,224,120,0.4)');
        for (const side of [0, 1]) { g.fillStyle = 'rgba(255,246,214,0.95)'; g.beginPath(); g.ellipse(0.76 * w, sideY(0.38, side), 9, 6, 0.3, 0, 6.283); g.fill(); }
      } else if (sp === 'cory') {
        for (let i = 0; i < 120; i++) { const t = 0.08 + R() * 0.78, d = (R() - 0.35) * 1.5; for (const side of [0, 1]) { g.fillStyle = 'rgba(56,50,40,0.7)'; g.beginPath(); g.arc(t * w, sideY(d, side), 2 + R() * 3, 0, 6.283); g.fill(); } }
        band(0.84, 0.9, -0.2, 0.9, 'rgba(50,44,36,0.7)');
      }
      if (emissive) return;
      // Overlapping scales with a brighter upper edge and a curved gill cover.
      for (let row = 0; row < 18; row++) {
        for (let x = 28 + (row % 2) * 9; x < w * 0.72; x += 18) {
          g.beginPath(); g.ellipse(x, row * 14, 10, 8, 0, 1.65, 4.64);
          g.strokeStyle = 'rgba(37,23,26,.18)'; g.lineWidth = 1.7; g.stroke();
          g.fillStyle = 'rgba(255,255,224,' + R() * 0.22 + ')'; g.fill();
        }
      }
      for (const side of [0, 1]) {
        g.beginPath(); g.moveTo(w * 0.81, sideY(0.56, side));
        g.quadraticCurveTo(w * 0.65, sideY(-0.22, side), w * 0.82, sideY(-0.65, side));
        g.strokeStyle = 'rgba(55,24,18,.45)'; g.lineWidth = 5; g.stroke();
        g.beginPath(); g.moveTo(w, sideY(0, side)); g.lineTo(w * 0.943, sideY(-0.15, side));
        g.strokeStyle = 'rgba(42,14,16,.85)'; g.lineWidth = 6; g.stroke();
      }
    });
  }

  // ---------- fish model ----------
  const prof = (arr, t) => { const f = J.clamp(t, 0, 1) * 10, i = Math.min(9, Math.floor(f)), k = f - i; return arr[i] * (1 - k) + arr[i + 1] * k; };
  function fishModel(sp, S) {
    const thick = (t) => sp === 'whale' ? prof([.028,.035,.047,.069,.092,.116,.135,.144,.148,.143,.107],t) : S.thick * (0.28 + 0.72 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.7));
    const N = 30, M = 20, pos = [], uv = [], idx = [], fin = [], fw = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = t - 0.5, ht = prof(S.top, t), hb = prof(S.bot, t), tk = thick(t);
      for (let j = 0; j <= M; j++) {
        const a = (j / M) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        pos.push(x, c >= 0 ? c * ht : c * hb, s * tk); uv.push(t, j / M); fin.push(0); fw.push(0);
      }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const cap = (ring, x, flip) => { const c = pos.length / 3; pos.push(x, 0, 0); uv.push(flip ? 1 : 0, 0.5); fin.push(0); fw.push(0); for (let j = 0; j < M; j++) { const a = ring * (M + 1) + j; flip ? idx.push(c, a, a + 1) : idx.push(c, a + 1, a); } };
    cap(0, -0.505, false); cap(N, 0.5 + prof(S.top, 1) * 0.6, true);
    // eyes
    const radius = S.eye * 0.83;
    const eye = new T.SphereGeometry(radius, 16, 10); eye.scale(1, 1, 0.46);
    for (const side of [-1, 1]) {
      const t = sp === 'whale' ? .937 : .87, base = pos.length / 3, P = eye.attributes.position;
      for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + t - 0.5, P.getY(i) + prof(S.top, t) * 0.22, P.getZ(i) + side * thick(t) * 0.98); uv.push(0.5 + side * P.getX(i) / (2 * radius), 0.5 + P.getY(i) / (2 * radius)); fin.push(-1); fw.push(0); }
      for (let i = 0; i < eye.index.count; i++) idx.push(eye.index.getX(i) + base);
    }
    const body = new T.BufferGeometry();
    body.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); body.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    body.setAttribute('aFin', new T.Float32BufferAttribute(fin, 1)); body.setAttribute('aFw', new T.Float32BufferAttribute(fw, 1));
    body.setIndex(idx); body.computeVertexNormals();

    // fins: strips between a base line on the body and an outer edge
    const fp = [], fc = [], ff = [], fW = [], fi = [];
    const fc0 = S.cols.fin.map((v) => v / 255);
    const strip = (base, outer, type, colour, rows) => {
      rows = rows || 3; const K = base.length, start = fp.length / 3;
      for (let r = 0; r <= rows; r++) for (let k = 0; k < K; k++) {
        const q = r / rows, b = base[k], o = outer[k], p = [b[0] + (o[0] - b[0]) * q, b[1] + (o[1] - b[1]) * q, b[2] + (o[2] - b[2]) * q];
        fp.push(p[0], p[1], p[2]); const c = colour(q, k / (K - 1), p); const ray = (k % 2 ? 0.86 : 1.06) * (q === 1 ? 1.15 : 1);
        fc.push(c[0] * ray, c[1] * ray, c[2] * ray, Math.min(1, c[3] * ray + 0.13)); ff.push(type); fW.push(q);
      }
      for (let r = 0; r < rows; r++) for (let k = 0; k < K - 1; k++) { const a = start + r * K + k, b = a + K; fi.push(a, b, a + 1, b, b + 1, a + 1); }
    };
    const plain = (al) => (q, v) => [fc0[0], fc0[1], fc0[2], al * (1 - q * 0.45)];
    // Folded silk fins, with a cobalt root, magenta membrane and pale rim.
    const sharkFin = (q,v) => {
      const spot = q > .12 && Math.cos(v*57) + Math.sin(q*24) > 1.57;
      return spot ? [.66,.94,.98,1] : [.064,.18+.12*q,.32+.11*q,1];
    };
    const silk = (q, v) => {
      const fold = .5 + .5 * Math.cos(v * 64 + q * 3);
      if (q > .96) return [.47, .93, 1, .8];
      return [.12 + .86*q, .05 + .36*fold*(1-q), .98 - .62*q + .27*fold, .7 + fold*.22];
    };
    // caudal
    {
      const K = 33, base = [], outer = [], L = S.tail, spread = S.spread || S.tail * (sp === 'guppy' ? 0.85 : 0.55), fork = S.fork * 4.6;
      for (let k = 0; k < K; k++) {
        const v = k / (K - 1), yv = 1 - 2 * v;
        base.push([-0.49, yv * prof(S.top, 0.02) * 0.9, 0]);
        const depth = fork > 0.01 ? L * (1 - fork * (1 - Math.abs(yv))) : L * (0.57 + 0.43 * Math.sqrt(Math.max(0, 1 - yv * yv)));
        if (sp === 'betta') {
          const angle = yv * 1.48, flute = Math.cos(v * 64);
          outer.push([-.48 - L * Math.cos(angle) * (1 + .055 * flute), spread * Math.sin(angle), .054 * flute]);
        } else if (sp === 'whale') {
          const reach = .34 + .66*Math.pow(Math.abs(yv),1.75);
          outer.push([-.5 - L*reach*(yv < 0 ? .8 : 1), yv*spread*(yv < 0 ? .76 : 1), 0]);
        } else outer.push([-0.5 - depth, yv * spread, 0.005 * Math.sin(v * 32)]);
      }
      let colour = sp === 'whale' ? sharkFin : plain(sp === 'neon' || sp === 'rummy' || sp === 'cory' ? 0.42 : 0.62);
      if (sp === 'rummy') colour = (q, v) => { const a = Math.abs(1 - 2 * v); const blk = (a < 0.18 && q > 0.15) || (a > 0.55 && a < 0.8 && q > 0.35); return blk ? [0.05, 0.05, 0.06, 0.85] : [0.95, 0.95, 0.95, 0.55 * (1 - q * 0.3)]; };
      if (sp === 'guppy') colour = (q, v) => {
        const spots = q > 0.24 && q < 0.95 && Math.sin(v * 48 + q * 9) > 0.5;
        return spots ? [0.09, 0.12, 0.22, 0.85] : [1, 1, 1, 0.86 - q * 0.18];
      };
      if (sp === 'rainbow') colour = (q) => [0.98, 0.72, 0.25, 0.65 - q * 0.2];
      if (sp === 'betta') colour = silk;
      strip(base, outer, 1, colour, sp === 'betta' ? 12 : sp === 'guppy' ? 5 : 3);
    }
    // dorsal and anal
    const ridge = (t0, t1, hgt, sign, type, colour) => {
      const K = S.spread ? 29 : 7, base = [], outer = [];
      for (let k = 0; k < K; k++) {
        const v = k / (K - 1), t = t0 + (t1 - t0) * v, y = (sign > 0 ? prof(S.top, t) : -prof(S.bot, t)) * 0.92;
        base.push([t - 0.5, y, 0]);
        const hh = hgt * (v < 0.25 ? 0.4 + (v / 0.25) * 0.6 : 1 - (v - 0.25) * 0.55);
        if (sp === 'whale') {
          const rise = Math.pow(Math.sin(Math.PI*v),1.24);
          outer.push([t-.5-hgt*rise*.85, y+sign*hgt*rise,0]);
        } else if (sp === 'angel') {
          const sail = Math.pow(Math.sin(Math.PI * Math.pow(v, .67)), 1.8);
          outer.push([t - .5 - .32*sail, y + sign*hgt*sail, .025*sail]);
        } else if (sp === 'betta') {
          outer.push([t - .5 - .33*v, y + sign*hgt*Math.pow(v,.46)*(1+.13*Math.cos(v*32)), .04*Math.sin(v*32)]);
        } else if (sp === 'discus') {
          outer.push([t - .5 - .08*v, y + sign*hgt*Math.sin(v*2.82), 0]);
        } else outer.push([t - 0.5 - hgt * 0.45 * v, y + sign * hh, 0]);
      }
      strip(base, outer, type, colour, S.spread ? 7 : 2);
    };
    let dCol = sp === 'whale' ? sharkFin : plain(0.5);
    if (sp === 'betta') dCol = silk;
    if (sp === 'angel') dCol = q => [1, .72 + q*.26, .37 + q*.58, .8 - .35*q];
    if (sp === 'discus') dCol = q => q > .82 ? [.04,.86,.95,.93] : [.98,.19,.09,.74];
    if (sp === 'gourami') dCol = (q) => [J.lerp(0.9, 1, q), J.lerp(0.58, 0.85, q), J.lerp(0.25, 0.45, q), 0.42 - q * 0.12];
    if (sp === 'guppy') dCol = (q) => [1, 1, 1, 0.75 - q * 0.2];
    if (sp === 'rainbow') dCol = (q) => [J.lerp(0.4, 0.95, q), J.lerp(0.45, 0.6, q), J.lerp(0.8, 0.25, q), 0.62];
    if (sp === 'harlequin' || sp === 'ember') dCol = (q) => [0.95, 0.42, 0.3, 0.55 - q * 0.2];
    ridge(S.dorsal[0], S.dorsal[1], S.dorsal[2], 1, 2, dCol);
    ridge(S.anal[0], S.anal[1], S.anal[2], -1, 2, sp === 'neon' ? plain(0.35) : dCol);
    if (sp === 'neon' || sp === 'ember' || sp === 'rummy' || sp === 'cory') ridge(0.2, 0.14, 0.035, 1, 2, plain(0.4));
    if (sp === 'whale') ridge(.256,.14,.064,1,2,sharkFin);
    // pectorals
    for (const side of [-1, 1]) {
      if (sp === 'whale') {
        strip([[.21,-.012,.13*side],[.15,-.04,.135*side],[.063,-.048,.115*side]],
          [[.14,-.046,.227*side],[-.093,-.13,.324*side],[.04,-.061,.15*side]],side>0?3:4,sharkFin,6);
        continue;
      }
      const t = 0.74, x = t - 0.5, y = -prof(S.bot, t) * 0.35, z = side * S.thick * 0.85, L = 0.11 * (sp === 'cory' ? 1.6 : 1);
      const base = [[x + 0.02, y + 0.01, z], [x, y, z], [x - 0.02, y - 0.01, z]];
      const outer = [[x - L * 0.6, y - 0.01, z + side * L * 0.55], [x - L, y - 0.03, z + side * L * 0.7], [x - L * 0.75, y - 0.05, z + side * L * 0.45]];
      strip(base, outer, side > 0 ? 3 : 4, plain(0.45), 2);
    }
    // Trailing ventral filaments
    if (sp === 'angel' || sp === 'betta') {
      for (const side of [-1,1]) {
        const y = -prof(S.bot, .73)*.93, z = side*.03, tip = sp === 'angel' ? -.86 : -.43;
        strip([[.24,y,z],[.20,y,z]], [[-.10,tip,z*3],[-.11,tip,z*3]], 5, plain(.88), 12);
      }
    } else if (sp === 'gourami') {
      for (const side of [-1, 1]) {
        const t = 0.74, x = t - 0.5, y = -prof(S.bot, t) * 0.95, z = side * 0.02;
        const base = [[x, y, z], [x - 0.012, y, z]], outer = [[x - 0.62, y - 0.28, z * 3], [x - 0.63, y - 0.285, z * 3]];
        strip(base, outer, 5, (q) => [1, 0.8, 0.45, 0.85], 8);
      }
    } else {
      for (const side of [-1, 1]) {
        const t = 0.58, x = t - 0.5, y = -prof(S.bot, t) * 0.9, z = side * S.thick * 0.4;
        strip([[x + 0.015, y, z], [x - 0.015, y, z]], [[x - 0.07, y - 0.06, z * 1.6], [x - 0.09, y - 0.05, z * 1.6]], 2, plain(0.4), 2);
      }
    }
    if (sp === 'cory' || sp === 'loach') for (const side of [-1, 1]) strip([[0.49, -0.04, side * 0.02], [0.48, -0.045, side * 0.02]], [[0.53, -0.1, side * 0.05], [0.525, -0.105, side * 0.05]], 2, () => [0.85, 0.8, 0.7, 0.9], 1);
    const fins = new T.BufferGeometry();
    fins.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fins.setAttribute('color', new T.Float32BufferAttribute(fc, 4));
    fins.setAttribute('aFin', new T.Float32BufferAttribute(ff, 1)); fins.setAttribute('aFw', new T.Float32BufferAttribute(fW, 1));
    fins.setIndex(fi); fins.computeVertexNormals();
    return { body, fins };
  }

  // ---------- critters ----------
  function shrimpGeo() {
    const parts = [], sph = new T.SphereGeometry(1, 12, 9), box = new T.BoxGeometry(1, 1, 1);
    const M = (x, y, z, sx, sy, sz, rz) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, 0, rz || 0)), new T.Vector3(sx, sy, sz));
    const red = [0.82, 0.12, 0.14], dark = [0.55, 0.06, 0.09], pale = [0.95, 0.45, 0.42];
    parts.push({ g: sph, m: M(0.24, 0.33, 0, 0.26, 0.16, 0.14, -0.08), c: red });
    parts.push({ g: sph, m: M(0.16, 0.44, 0, 0.16, 0.05, 0.08, -0.1), c: dark });
    for (let i = 0; i < 6; i++) { const f = i / 5; parts.push({ g: sph, m: M(0.02 - f * 0.46, 0.35 - f * f * 0.18, 0, 0.1 - f * 0.03, 0.12 - f * 0.05, 0.1 - f * 0.035, 0.3 + f * 0.6), c: i % 2 ? red : J.mix3(red, dark, 0.3) }); }
    parts.push({ g: sph, m: M(-0.56, 0.13, 0, 0.09, 0.07, 0.07, 0.9), c: pale });
    for (let i = 0; i < 5; i++) parts.push({ g: box, m: M(-0.03 + i * 0.09, 0.1, 0.05, 0.012, 0.2, 0.012, 0.25), c: pale }), parts.push({ g: box, m: M(-0.03 + i * 0.09, 0.1, -0.05, 0.012, 0.2, 0.012, 0.25), c: pale });
    parts.push({ g: box, m: M(0.82, 0.58, 0.03, 0.8, 0.012, 0.012, 0.45), c: red });
    parts.push({ g: box, m: M(0.82, 0.5, -0.03, 0.75, 0.012, 0.012, 0.1), c: red });
    parts.push({ g: box, m: M(0.56, 0.42, 0, 0.18, 0.02, 0.02, 0.2), c: red });
    for (const z of [-0.06, 0.06]) parts.push({ g: sph, m: M(0.44, 0.39, z, 0.035, 0.035, 0.035), c: [0.02, 0.02, 0.02] });
    return merge(parts);
  }
  function snailGeos() {
    const sph = new T.SphereGeometry(1, 20, 14), box = new T.BoxGeometry(1, 1, 1);
    const M = (x, y, z, sx, sy, sz, rz) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, 0, rz || 0)), new T.Vector3(sx, sy, sz));
    const shell = merge([{ g: sph, m: M(-0.05, 0.32, 0, 0.42, 0.32, 0.34, -0.05), c: (v) => { const a = Math.atan2(v.z, v.y - 0.32) * 3 + v.x * 22; const s = Math.sin(a) > 0.35 ? 0.15 : 1; return [0.78 * s, 0.62 * s, 0.22 * s]; } }]);
    const foot = merge([{ g: sph, m: M(0.06, 0.05, 0, 0.56, 0.08, 0.22), c: [0.66, 0.65, 0.6] }, { g: box, m: M(0.6, 0.18, 0.06, 0.02, 0.26, 0.02, -0.6), c: [0.6, 0.58, 0.54] }, { g: box, m: M(0.6, 0.18, -0.06, 0.02, 0.26, 0.02, -0.6), c: [0.6, 0.58, 0.54] }]);
    return { shell, foot };
  }

  // ---------- driftwood: tapered tubes along each branch ----------
  function woodGeo(chains) {
    const pos = [], nor = [], uvs = [], clr = [], idx = [], RAD = 12;
    const up = new T.Vector3(0, 1, 0);
    for (const chain of chains) {
      if (!chain.length) continue;
      const pts = [W3(chain[0].x0, chain[0].y0, chain[0].z0)], rad = [chain[0].r0];
      for (const s of chain) { pts.push(W3(s.x1, s.y1, s.z1)); rad.push(s.r1); }
      const curve = new T.CatmullRomCurve3(pts, false, 'centripetal');
      const n = Math.max(4, chain.length * 4), frames = curve.computeFrenetFrames(n, false);
      const start = pos.length / 3, mossy = chain.some((s) => s.moss);
      let len = 0, prev = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = curve.getPointAt(t), fi = t * (rad.length - 1), r = J.lerp(rad[Math.floor(fi)], rad[Math.min(rad.length - 1, Math.floor(fi) + 1)], fi - Math.floor(fi)) * (1 + 0.08 * Math.sin(i * 1.7));
        if (prev) len += p.distanceTo(prev); prev = p;
        const N = frames.normals[i], B = frames.binormals[i];
        for (let j = 0; j <= RAD; j++) {
          const a = (j / RAD) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          const nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s;
          const bump = 1 + 0.1 * Math.sin(a * 3 + i) * Math.sin(i * 0.9);
          pos.push(p.x + nx * r * bump, p.y + ny * r * bump, p.z + nz * r * bump); nor.push(nx, ny, nz); uvs.push(j / RAD * 2, len / 70);
          const m = mossy && ny > 0.45 && fbm(p.x * 0.05, p.y * 0.05, p.z * 0.05) > 0.45 ? 1 : 0;
          const k = 0.95 + 0.4 * fbm(p.x * 0.02, p.y * 0.02 + j, p.z * 0.02);
          clr.push(m ? 0.42 * k : k, m ? 0.62 * k : k, m ? 0.3 * k : k);
        }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < RAD; j++) { const a = start + i * (RAD + 1) + j, b = a + RAD + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      // round caps
      for (const [p, r] of [[pts[0], rad[0]], [pts[pts.length - 1], rad[rad.length - 1]]]) {
        const sph = new T.SphereGeometry(r * 0.94, 10, 8), P = sph.attributes.position, b0 = pos.length / 3;
        for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + p.x, P.getY(i) + p.y, P.getZ(i) + p.z); const l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)) || 1; nor.push(P.getX(i) / l, P.getY(i) / l, P.getZ(i) / l); uvs.push(0, 0); clr.push(0.42, 0.39, 0.36); }
        for (let i = 0; i < sph.index.count; i++) idx.push(sph.index.getX(i) + b0);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setAttribute('color', new T.Float32BufferAttribute(clr, 3)); g.setIndex(idx);
    return g;
  }

  function rockGeo(rock) {
    const base = weld(new T.IcosahedronGeometry(1, 4)), P = base.attributes.position, s = rock.seed;
    const clr = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      let x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      const d = 1 + 0.26 * (fbm(x * 1.4 + s, y * 1.4, z * 1.4) - 0.5) * 2 + 0.07 * (noise3(x * 6 + s, y * 6, z * 6) - 0.5);
      x *= d * 1.3; y *= d * 0.95; z *= d * 1.1;
      if (y < -0.5) y = -0.5 + (y + 0.5) * 0.15;
      // cut a few flat faces for a split-stone look
      for (let k = 0; k < 5; k++) {
        const a = s * 1.7 + k * 2.4, b = 0.5 + Math.sin(s + k * 1.3) * 0.7;
        const nx = Math.cos(a) * Math.cos(b), ny = Math.abs(Math.sin(b)) * 0.8 + 0.2, nz = Math.sin(a) * Math.cos(b), nl = Math.hypot(nx, ny, nz);
        const dd = (x * nx + y * ny + z * nz) / nl, off = 0.62 + 0.18 * Math.sin(s * 3 + k);
        if (dd > off) { const e = (dd - off) * 0.88; x -= (nx / nl) * e; y -= (ny / nl) * e; z -= (nz / nl) * e; }
      }
      P.setXYZ(i, x, y, z);
      const k = 0.62 + 0.55 * fbm(x * 2 + s, y * 3, z * 2), vein = Math.abs(Math.sin(x * 4 + y * 9 + s)) < 0.06 ? 1.5 : 1;
      const moss = rock.mossy && y > 0.25 && fbm(x * 3, y * 3 + s, z * 3) > 0.5;
      const top = J.clamp((y + 0.5) / 1.2, 0, 1);
      const g = (0.24 + top * 0.24) * k * vein;
      clr.set(moss ? [0.15 * k, 0.3 * k, 0.11 * k] : [g, g * 1.02, g * 1.05], i * 3);
    }
    base.setAttribute('color', new T.BufferAttribute(clr, 3));
    base.computeVertexNormals();
    return base;
  }

  // ---------- build the scene ----------
  S3.init = (canvas) => {
    try {
      T = window.THREE;
      T.ColorManagement.enabled = false;
      renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance', stencil: false });
      if ('useLegacyLights' in renderer) renderer.useLegacyLights = true;
      renderer.outputColorSpace = T.LinearSRGBColorSpace;
      renderer.setClearColor(0x000000, 0);
      U.uCausCol.value = new T.Vector3(1, 1, 1); U.uSunDir.value = new T.Vector3(-0.25, 1, 0.3).normalize(); U.uSunCol.value = new T.Vector3(0.85, 0.84, 0.76);
      U.uAmb.value = new T.Vector3(0.34, 0.42, 0.4); U.uFogCol.value = new T.Vector3(0.018, 0.16, 0.28);
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); S3.lost = true; });
      S3.ok = true;
      return true;
    } catch (e) {
      console.warn('AquaZen: Three.js could not start', e);
      S3.ok = false; return false;
    }
  };

  function disposeAll() {
    if (!scene) return;
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } }
    });
  }

  // change only the render resolution (used when frames run slow), keeping the fish where they are
  S3.setScale = (rs) => {
    if (!renderer || !built) return;
    const V = J.view;
    renderer.setPixelRatio(rs); renderer.setSize(V.W, V.H, false);
    if (rt) rt.setSize(Math.round(V.W * rs), Math.round(V.H * rs));
    for (const m of built.pointMats) m.uniforms.uPx.value = rs;
  };
  S3.build = () => {
    disposeAll();
    const V = J.view, Wd = J.world, L = J.life, u = V.u, D = V.D, W = V.W, H = V.H;
    const rs = J.rs;
    renderer.setPixelRatio(rs); renderer.setSize(W, H, false);
    if (rt) rt.dispose();
    rt = new T.WebGLRenderTarget(Math.round(W * rs), Math.round(H * rs), { samples: renderer.capabilities.isWebGL2 && J.settings.quality !== 'balanced' ? 4 : 0 });
    scene = new T.Scene();
    built = { fish: {}, fishList: [], pointMats: [] };
    // camera reproducing the simulation's projection
    const fullH = 2 * Math.max(V.cy, H - V.cy);
    cam = new T.PerspectiveCamera((2 * Math.atan(fullH / 2 / V.camDist) * 180) / Math.PI, W / fullH, 2, V.camDist + D * 3 + 4000);
    cam.position.set(V.cx, -V.cy, V.camDist);
    cam.setViewOffset(W, fullH, 0, fullH / 2 - V.cy, W, H);
    cam.updateProjectionMatrix();
    U.uCausScale.value = 270 * u;

    // light
    const hemi = new T.HemisphereLight(0xbfe6dc, 0x5a4a34, 0.5);
    const sun = new T.DirectionalLight(0xfff0d6, 1.0); sun.position.set(V.cx - W * 0.4, 2000, 700); sun.target.position.set(V.cx, -V.H * 0.7, -D * 0.5);
    const fill = new T.DirectionalLight(0x9fd0cc, 0.22); fill.position.set(V.cx, -V.cy, V.camDist * 2);
    scene.add(hemi, sun, sun.target, fill);
    built.hemi = hemi; built.sun = sun;

    const lam = (o) => patch(new T.MeshLambertMaterial(o));
    const xl = J.ux(-40, D * 1.05), xr = J.ux(W + 40, D * 1.05);

    // back wall
    {
      const top = V.surf0, bot = J.floorY(V.cx, D) + 40;
      const g = new T.PlaneGeometry(1, 1); g.translate(0.5, 0.5, 0);
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: wallTex(V), transparent: true, depthWrite: false, fog: false }));
      m.position.set(xl, -bot, -D - 4); m.scale.set(xr - xl, bot - top, 1); m.renderOrder = -10;
      scene.add(m); built.wall = { m, bot, top };
    }
    // sand
    {
      const nx = 150, nz = 100, pos = [], uvs = [], idx = [], sandLight = [];
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        const Z = -8 + (j / nz) * (D + 14), x = J.lerp(xl, xr, i / nx), y = J.floorY(x, Z);
        const wave = J.sandWave(x, Z);
        const relief = (Math.sin(wave) + .26*Math.sin(wave*2)) * u * 1.18;
        // Bake contact shadows into the sand mesh once at build time.
        let shade = 1 - .115*Math.cos(wave) - .055*Math.cos(wave*2);
        for (const rock of Wd.rocks) {
          const d = Math.hypot((x - rock.x) * 0.78, Z - rock.Z) / rock.r;
          shade *= 0.18 + 0.82 * J.sstep(0.6, 1.85, d);
        }
        const edge = Math.abs(J.sx(x, Z) / W - 0.5) * 2;
        shade *= (1 - 0.65 * J.sstep(0.25, 1.05, edge)) * (1 - 0.34 * Z / D);
        sandLight.push(shade*(1.1-.45*Z/D), shade*1.19, shade*(1.28+.48*Z/D));
        pos.push(x, -y+relief, -Z); uvs.push(x / (220 * u), Z / (220 * u));
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
      g.setAttribute('color', new T.Float32BufferAttribute(sandLight, 3));
      scene.add(new T.Mesh(g, lam({ map: sandTex(), vertexColors: true })));
      // substrate seen through the front glass
      const sp = [], su = [], si = [], n = 60;
      for (let i = 0; i <= n; i++) { const x = J.lerp(-60, W + 60, i / n), y = J.floorY(x, 0); sp.push(x, -y, 1, x, -(H + 80), 1); su.push(x / 256, 0, x / 256, (H + 80 - y) / 256); }
      for (let i = 0; i < n; i++) { const a = i * 2; si.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
      const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new T.Float32BufferAttribute(su, 2)); sg.setIndex(si);
      scene.add(new T.Mesh(sg, new T.MeshBasicMaterial({ map: substrateTex(), fog: false })));
    }
    // pebbles, carpet, fallen leaves, moss
    {
      const R = J.seeded(77), q = J.qualityMul();
      const peb = new T.InstancedMesh(weld(new T.IcosahedronGeometry(1, 1)), lam({}), Math.round(320 * q));
      peb.geometry.computeVertexNormals();
      const o = new T.Object3D(), c = new T.Color();
      for (let i = 0; i < peb.count; i++) {
        const Z = D * Math.pow(R(), 1.3), x = J.lerp(J.ux(0, Z), J.ux(W, Z), R()), r = (1.4 + R() * R() * 6) * u;
        o.position.set(x, -J.floorY(x, Z) + r * 0.2, -Z); o.rotation.set(R(), R() * 6, R()); o.scale.set(r * (1 + R() * 0.4), r * (0.5 + R() * 0.25), r); o.updateMatrix(); peb.setMatrixAt(i, o.matrix);
        const base = [[0.66, 0.58, 0.45], [0.45, 0.42, 0.4], [0.74, 0.64, 0.5], [0.55, 0.38, 0.28], [0.34, 0.34, 0.34], [0.82, 0.76, 0.64]][(R() * 6) | 0];
        peb.setColorAt(i, c.setRGB(base[0], base[1], base[2]));
      }
      scene.add(peb);
      const carpetN = Math.round(1400 * q);
      const carp = new T.InstancedMesh(new T.CircleGeometry(1, 7), lam({ side: T.DoubleSide }), carpetN);
      let ci = 0;
      for (let p = 0; p < 5 && ci < carpetN; p++) {
        const cZ = D * (0.06 + R() * 0.32), cx = J.ux(W * (p % 2 ? 0.62 + R() * 0.33 : 0.04 + R() * 0.32), cZ);
        for (let i = 0; i < carpetN / 5 && ci < carpetN; i++, ci++) {
          const Z = cZ + (R() - 0.5) * D * 0.16 * Math.sqrt(R()), x = cx + (R() - 0.5) * W * 0.2 * Math.sqrt(R()), r = (1.5 + R() * 1.3) * u;
          o.position.set(x, -J.floorY(x, Z) + 1 + R() * 4 * u, -Z); o.rotation.set(-Math.PI / 2 + (R() - 0.5) * 0.9, 0, R() * 6); o.scale.set(r, r * 0.8, 1); o.updateMatrix(); carp.setMatrixAt(ci, o.matrix);
          carp.setColorAt(ci, c.setRGB(0.17 + R() * 0.12, 0.34 + R() * 0.16, 0.11 + R() * 0.07));
        }
      }
      carp.count = ci; scene.add(carp);
      const leafG = new T.CircleGeometry(1, 12); leafG.scale(1, 0.38, 1);
      const fallen = new T.InstancedMesh(leafG, lam({ side: T.DoubleSide }), 6);
      for (let i = 0; i < 6; i++) {
        const Z = D * (0.1 + R() * 0.6), x = J.lerp(J.ux(0, Z), J.ux(W, Z), 0.1 + R() * 0.8), r = (14 + R() * 10) * u;
        o.position.set(x, -J.floorY(x, Z) + 1.2, -Z); o.rotation.set(-Math.PI / 2, 0, R() * 6); o.scale.set(r, r, 1); o.updateMatrix(); fallen.setMatrixAt(i, o.matrix);
        fallen.setColorAt(i, c.setRGB(0.45 + R() * 0.15, 0.27, 0.13));
      }
      scene.add(fallen);
      // moss on wood and stones
      const mossPts = [];
      for (const s of Wd.segs) if (s.moss && s.r0 > 3 * u) for (let k = 0; k < 16; k++) { const t = R(); mossPts.push([J.lerp(s.x0, s.x1, t) + (R() - 0.5) * 4, J.lerp(s.y0, s.y1, t) - J.lerp(s.r0, s.r1, t) * (0.7 + R() * 0.3), J.lerp(s.z0, s.z1, t) + (R() - 0.5) * s.r0]); }
      for (const r of Wd.rocks) if (r.mossy) for (let k = 0; k < 110; k++) { const a = R() * 6.28, rr = Math.sqrt(R()) * r.r * 0.9; mossPts.push([r.x + Math.cos(a) * rr * 1.1, r.y - r.r * 0.5 - (1 - (rr / r.r) ** 2) * r.r * 0.05, r.Z + Math.sin(a) * rr * 0.8]); }
      const moss = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), lam({ flatShading: true }), Math.max(1, mossPts.length));
      mossPts.forEach((p, i) => { const r = (1.0 + R() * 1.6) * u; o.position.set(p[0], -p[1], -p[2]); o.rotation.set(R() * 3, R() * 3, R() * 3); o.scale.set(r, r * 0.6, r); o.updateMatrix(); moss.setMatrixAt(i, o.matrix); moss.setColorAt(i, c.setRGB(0.14 + R() * 0.1, 0.27 + R() * 0.14, 0.09 + R() * 0.06)); });
      scene.add(moss);
    }
    // driftwood
    scene.add(new T.Mesh(woodGeo(Wd.chains || []), lam({ map: barkTex(), vertexColors: true })));
    // stones
    for (const r of Wd.rocks) {
      const m = new T.Mesh(rockGeo(r), lam({ vertexColors: true }));
      m.position.set(r.x, -(r.y + r.r * 0.05), -r.Z); m.scale.setScalar(r.r); m.rotation.y = r.seed % 6;
      scene.add(m);
    }

    // ---------- plants ----------
    const plantMat = (vert) => new T.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: PLANT_FRAG, side: T.DoubleSide });
    const blades = (segs) => { const g = new T.PlaneGeometry(1, 1, 1, segs); g.translate(0, 0.5, 0); return g; };
    const mkBlades = (list, segs) => {
      const n = list.length, ig = new T.InstancedBufferGeometry(); const g = blades(segs);
      ig.index = g.index; ig.attributes.position = g.attributes.position; ig.attributes.uv = g.attributes.uv;
      const aP = new Float32Array(n * 4), aD = new Float32Array(n * 4), aB = new Float32Array(n * 4), aC = new Float32Array(n * 3);
      list.forEach((b, i) => { aP.set([b.x, b.y, b.z, 0], i * 4); aD.set([b.len, b.w, b.tw, b.ph], i * 4); aB.set([0, b.lean, b.curl, b.sp], i * 4); aC.set(b.col, i * 3); });
      ig.setAttribute('aP', new T.InstancedBufferAttribute(aP, 4)); ig.setAttribute('aD', new T.InstancedBufferAttribute(aD, 4));
      ig.setAttribute('aB', new T.InstancedBufferAttribute(aB, 4)); ig.setAttribute('aC', new T.InstancedBufferAttribute(aC, 3));
      ig.instanceCount = n;
      const m = new T.Mesh(ig, plantMat(BLADE_VERT)); m.frustumCulled = false; scene.add(m);
      return ig.attributes.aB;
    };
    // vallisneria
    built.vallisB = mkBlades(Wd.vallis.map((b) => {
      const g = 0.75 + Math.random() * 0.35;
      return { x: b.x, y: -b.y, z: -b.Z, len: b.len, w: b.w * 2.3, tw: b.twist, ph: b.ph, lean: b.lean, curl: b.curl, sp: b.sp, col: [0.06 * g, 0.32 * g, 0.22 * g] };
    }), 12);
    // hairgrass
    const grass = [], grassOwner = [];
    Wd.tufts.forEach((tf, ti) => { for (const bl of tf.blades) for (let k = 0; k < 2; k++) { grass.push({ x: tf.x + bl.dx + (Math.random() - 0.5) * 6, y: -tf.y, z: -(tf.Z + (Math.random() - 0.5) * 10), len: bl.len * (0.8 + Math.random() * 0.5), w: 1.4 * u, tw: Math.random() * 6, ph: bl.ph, lean: bl.lean, curl: 0, sp: 0.6, col: [0.34 + Math.random() * 0.1, 0.62 + Math.random() * 0.12, 0.22] }); grassOwner.push(ti); } });
    built.grassB = mkBlades(grass, 4); built.grassOwner = grassOwner;
    // stem plant stalks
    const stalks = [], stalkOwner = [];
    (Wd.stems || []).forEach((c, ci) => c.stems.forEach((s) => { stalks.push({ x: s.x, y: -s.y, z: -s.Z, len: s.h, w: 1.6 * u, tw: 0, ph: s.ph, lean: s.lean, curl: 0, sp: 0.5, col: c.type === 'red' ? [0.45, 0.22, 0.16] : c.type === 'pink' ? [0.42, 0.3, 0.24] : [0.3, 0.45, 0.2] }); stalkOwner.push(ci); }));
    built.stalkB = stalks.length ? mkBlades(stalks, 8) : null; built.stalkOwner = stalkOwner;

    // leaves (java fern, anubias, stem plant leaves)
    const leafGeo = (wfn, fold) => {
      const g = new T.PlaneGeometry(1, 1, fold === 0.1 ? 2 : 4, fold === 0.1 ? 6 : 12); g.translate(0, 0.5, 0);
      const P = g.attributes.position;
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), s = P.getY(i); P.setXYZ(i, x * wfn(s), s, (1 - Math.abs(x) * 2) * fold * Math.sin(Math.PI * s)); }
      return g;
    };
    const SHAPES = {
      anubias: leafGeo((s) => (s < 0.24 ? 0.07 : Math.pow(Math.sin(Math.PI * Math.min(1, (s - 0.2) / 0.82)), 0.75)), 0.12),
      fern: leafGeo((s) => Math.pow(Math.sin(Math.PI * s), 0.78) * (0.9 + 0.1 * Math.cos(s * 32)) * (1 - s * 0.24), 0.18),
      stem: leafGeo((s) => Math.pow(Math.sin(Math.PI * s), 0.9), 0.1),
    };
    built.leaves = { anubias: [], fern: [] };
    const leafSets = { anubias: [], fern: [], stem: [] }, leafOwner = { anubias: [], fern: [], stem: [] };
    Wd.clumps.forEach((c, ci) => c.leaves.forEach((l) => {
      const az = (Math.random() - 0.5) * 1.6, h = Math.cos(l.ang), v = -Math.sin(l.ang);
      const dir = [h * Math.cos(az), v, h * Math.sin(az) * 0.9 + (Math.random() - 0.5) * 0.3];
      const k = l.shade * (0.84 + 0.24 * Math.sin(l.ph));
      const base = c.type === 'anubias' ? [0.06 * k, 0.42 * k, 0.26 * k] : [0.24 * k, 0.54 * k, 0.12 * k];
      leafSets[c.type].push({ p: [c.x, -c.y, -c.Z], dir, len: l.len * (c.type === 'fern' ? 1.15 : 1.05), wid: l.wid * 1.05, ph: l.ph, flex: l.flex, stem: [0, 0, 0, 0], c1: base, c2: J.mix3(base, [0.59, 0.81, 0.18], 0.68) });
      leafOwner[c.type].push(ci);
      built.leaves[c.type].push(l);
    }));
    (Wd.stems || []).forEach((c, ci) => c.stems.forEach((s) => {
      const nodes = Math.round(s.h / (7 * u));
      for (let k = 1; k < nodes; k++) for (const side of [-1, 1]) {
        const sl = k / nodes, az = k * 2.4 + side * Math.PI / 2;
        const tip = c.type === 'red' ? [0.78, 0.18, 0.14] : c.type === 'pink' ? [0.86, 0.42, 0.46] : [0.36, 0.66, 0.24];
        const low = c.type === 'green' ? [0.22, 0.42, 0.16] : [0.3, 0.42, 0.2];
        leafSets.stem.push({ p: [s.x, -s.y, -s.Z], dir: [Math.cos(az) * 0.9, 0.35 + sl * 0.3, Math.sin(az) * 0.9], len: (c.type === 'green' ? 15 : 18) * u * (1.1 - sl * 0.4), wid: (c.type === 'green' ? 10 : 8) * u, ph: s.ph + k, flex: 0.2, stem: [s.h, sl, s.lean, 1 + s.ph], c1: low, c2: tip });
        leafOwner.stem.push(ci);
      }
    }));
    built.leafB = {}; built.leafOwner = leafOwner;
    for (const type in leafSets) {
      const list = leafSets[type]; if (!list.length) continue;
      const n = list.length, ig = new T.InstancedBufferGeometry(), g = SHAPES[type];
      ig.index = g.index; ig.attributes.position = g.attributes.position; ig.attributes.uv = g.attributes.uv;
      const A = (k) => new Float32Array(n * k);
      const aP = A(3), aDir = A(3), aD = A(4), aS = A(4), aB = A(1), aC = A(3), aC2 = A(3);
      list.forEach((l, i) => { aP.set(l.p, i * 3); aDir.set(l.dir, i * 3); aD.set([l.len, l.wid, l.ph, l.flex], i * 4); aS.set(l.stem, i * 4); aC.set(l.c1, i * 3); aC2.set(l.c2, i * 3); });
      for (const [k, a, s] of [['aP', aP, 3], ['aDir', aDir, 3], ['aD', aD, 4], ['aS', aS, 4], ['aB', aB, 1], ['aC', aC, 3], ['aC2', aC2, 3]]) ig.setAttribute(k, new T.InstancedBufferAttribute(a, s));
      ig.instanceCount = n;
      const m = new T.Mesh(ig, plantMat(LEAF_VERT)); m.frustumCulled = false; scene.add(m);
      built.leafB[type] = ig.attributes.aB;
    }

    // floating plants and their roots
    {
      const g = new T.CircleGeometry(1, 18); g.rotateX(-Math.PI / 2);
      const fl = new T.InstancedMesh(g, lam({ side: T.DoubleSide, color: 0x6f9e48, emissive: 0x24401a }), Wd.floaters.length);
      scene.add(fl); built.floaters = fl;
      const nRoots = Wd.floaters.reduce((s, f) => s + f.roots, 0);
      const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(new Float32Array(nRoots * 6 * 3 * 2), 3));
      const roots = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xcfc0a0, transparent: true, opacity: 0.5 }));
      roots.frustumCulled = false; scene.add(roots); built.roots = roots;
    }

    // ---------- fish ----------
    for (const sp of L.ORDER) {
      const S = L.SP[sp], model = fishModel(sp, S), n = L.limit;
      const aWave = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), aTint = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      const tints = sp === 'guppy' ? [[1, 0.45, 0.18], [0.35, 0.6, 1], [1, 0.25, 0.32], [1, 0.86, 0.25], [0.65, 0.35, 1]] : null;
      for (const g of [model.body, model.fins]) { g.setAttribute('aWave', aWave); g.setAttribute('aTint', aTint); }
      const luminous = sp === 'neon' || sp === 'whale';
      const bodyMat = patch(new T.MeshPhongMaterial({ map: fishTex(sp, S, false), emissiveMap: luminous ? fishTex(sp, S, true) : null, emissive: luminous ? 0xffffff : 0x000000, emissiveIntensity: luminous ? 0.55 : 0, shininess: 52, specular: sp === 'whale' ? 0x263748 : 0x64696f }), { fish: true, iris: S.cols.iris });
      const finMat = patch(new T.MeshPhongMaterial({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false, shininess: 30, specular: 0x333333 }), { fish: true });
      const body = new T.InstancedMesh(model.body, bodyMat, n), fins = new T.InstancedMesh(model.fins, finMat, n);
      body.frustumCulled = fins.frustumCulled = false; fins.renderOrder = 2;
      scene.add(body, fins);
      built.fish[sp] = { body, fins, aWave, aTint, tints };
    }
    // blob shadows under fish
    {
      const c = J.makeCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const pg = new T.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2);
      const sh = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.5, fog: false }), L.limit);
      sh.frustumCulled = false; sh.renderOrder = 1; scene.add(sh); built.shadows = sh;
    }
    built.updateHabitat = J.habitat.build3D(T, scene);
    // shrimp and snails
    {
      const sm = new T.InstancedMesh(shrimpGeo(), patch(new T.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x553333, transparent: true, opacity: 0.94 })), L.shrimp.length);
      sm.frustumCulled = false; scene.add(sm); built.shrimp = sm;
      const sg = snailGeos();
      const shell = new T.InstancedMesh(sg.shell, patch(new T.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: 0x666655 })), L.snails.length);
      const foot = new T.InstancedMesh(sg.foot, lam({ vertexColors: true }), L.snails.length);
      shell.frustumCulled = foot.frustumCulled = false; scene.add(shell, foot); built.shell = shell; built.foot = foot;
    }
    // points: particles, sediment, food, bubbles
    const mkPoints = (max, kind, blending) => {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(max * 3), 3));
      g.setAttribute('aSize', new T.BufferAttribute(new Float32Array(max), 1));
      g.setAttribute('aAlpha', new T.BufferAttribute(new Float32Array(max), 1));
      g.setAttribute('aColor', new T.BufferAttribute(new Float32Array(max * 3), 3));
      const m = new T.ShaderMaterial({ uniforms: { uPx: { value: rs }, uCam: { value: V.camDist } }, vertexShader: POINT_VERT, fragmentShader: POINT_FRAG[kind], transparent: true, depthWrite: false, blending: blending || T.NormalBlending });
      const p = new T.Points(g, m); p.frustumCulled = false; p.max = max;
      built.pointMats.push(m);
      return p;
    };
    built.parts = mkPoints(400, 'soft'); built.sed = mkPoints(260, 'soft'); built.food = mkPoints(90, 'soft'); built.bubbles = mkPoints(200, 'bubble');
    built.bubbles.renderOrder = 5;
    scene.add(built.parts, built.sed, built.food, built.bubbles);
    glowScene = new T.Scene();
    built.glow = mkPoints(80, 'glow', T.AdditiveBlending); built.glow.material.depthTest = false; glowScene.add(built.glow);

    // fog: distance haze in the water
    scene.fog = new T.Fog(0x1f5256, V.camDist, V.camDist + D * 2);
    buildComposite();
  };

  // ---------- the water pass: refraction, surface mirror, rays, mood light, glass ----------
  function buildComposite() {
    const V = J.view, F = J.field;
    fieldBytes = new Uint8Array(F.w * F.h * 4);
    fieldTex = new T.DataTexture(fieldBytes, F.w, F.h, T.RGBAFormat, T.UnsignedByteType);
    fieldTex.magFilter = fieldTex.minFilter = T.LinearFilter; fieldTex.needsUpdate = true;
    glassTex = new T.CanvasTexture(J.glassCanvas());
    compMat = new T.ShaderMaterial({
      uniforms: {
        uScene: { value: rt.texture }, uField: { value: fieldTex }, uGlass: { value: glassTex },
        uRes: { value: new T.Vector2(V.W, V.H) }, uTexel: { value: new T.Vector2(1 / F.w, 1 / F.h) }, uZoomC: { value: new T.Vector2(0.5, 0.5) },
        uTime: { value: 0 }, uSurfF: { value: 0 }, uSurfB: { value: 0 }, uRefr: { value: 0.05 }, uZoom: { value: 1 }, uFloorF: { value: 1 },
        uTint: { value: new T.Vector3(1, 1, 1) }, uFog: { value: new T.Vector3() }, uRayCol: { value: new T.Vector3() }, uSpecCol: { value: new T.Vector3() }, uAir: { value: new T.Vector3() },
        uExpo: { value: 1 }, uFogAmt: { value: 0 }, uRay: { value: 0 }, uSpec: { value: 1 }, uClar: { value: 1 }, uGlassA: { value: 0 }, uFlash: { value: 0 }, uBlack: { value: 0 },
        uBreath: { value: new T.Vector4() },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
varying vec2 vUv;
uniform sampler2D uScene, uField, uGlass;
uniform vec2 uRes, uTexel, uZoomC;
uniform float uTime, uSurfF, uSurfB, uRefr, uZoom, uFloorF;
uniform vec3 uTint, uFog, uRayCol, uSpecCol, uAir;
uniform float uExpo, uFogAmt, uRay, uSpec, uClar, uGlassA, uFlash, uBlack;
uniform vec4 uBreath;
float H(vec2 p){ return texture2D(uField, p).r - 0.5; }
vec4 S(vec2 p){ return texture2D(uScene, vec2(p.x, 1.0 - p.y)); }
float rays(vec2 uv){
  float x = ((uv.x - 0.34) * uRes.x / uRes.y - uv.y * 0.26) / (1.0 + uv.y * 0.68);
  x += 0.016 * sin(12.0*x + 0.33*uTime);
  float r = pow(0.5 + 0.5 * sin(x * 6.0 + uTime * 0.18 + sin(x * 1.7 - uTime * 0.11) * 1.8), 5.0);
  r += 0.7 * pow(0.5 + 0.5 * sin(x * 11.0 - uTime * 0.13 + 1.3), 9.0);
  r += 0.5 * pow(0.5 + 0.5 * sin(x * 3.1 + uTime * 0.07 + 2.0), 3.0);
  float fall = 1.0 - smoothstep(uSurfB, 1.05, uv.y);
  float lace = 0.5+0.5*sin(74.0*x+3.4*sin(39.0*x+uTime*0.32)+uTime*0.15);
  return r * fall * fall * (0.64 + 0.25 * lace + 0.08 * sin(183.0*x-uTime*0.5));
}
void main(){
  vec2 sp = vec2(vUv.x, 1.0 - vUv.y);
  vec2 uv = uZoomC + (sp - uZoomC) / uZoom;
  vec2 e = uTexel;
  vec2 g = vec2(H(uv + vec2(e.x, 0.0)) - H(uv - vec2(e.x, 0.0)), H(uv + vec2(0.0, e.y)) - H(uv - vec2(0.0, e.y)));
  float px = 1.0 / uRes.y;
  float wave = (sin(uv.x * uRes.x * 0.045 + uTime * 1.4) * 1.1 + sin(uv.x * uRes.x * 0.017 - uTime * 0.9) * 1.5) * px + H(vec2(uv.x, uSurfF + 2.0 * e.y)) * 0.05;
  float sf = uSurfF + wave;
  float air = 1.0 - smoothstep(sf - px, sf + px, uv.y);
  vec4 sc = S(clamp(uv + g * uRefr * (1.0 - air), 0.0, 1.0));
  vec3 col = sc.a > 0.001 ? sc.rgb / max(sc.a, 0.001) : vec3(0.0);
  col = min(col, vec3(1.0));
  if (sc.a < 0.999 && air < 1.0) {
    float dy = max(uSurfB - uv.y, 0.0);
    vec2 muv = vec2(uv.x + g.x * uRefr * 3.0 + sin(uv.y * 300.0 + uTime) * 0.002, uSurfB + dy * 1.7 + 0.012 + g.y * uRefr * 4.0);
    vec4 mr = S(clamp(muv, 0.0, 1.0)); vec3 mir = mr.rgb / max(mr.a, 0.01);
    vec3 wall = vec3(0.0);
    for (int i = 0; i < 6; i++) { float fi = float(i); vec4 wl = S(vec2(uv.x + (fi - 2.5) * 0.035, uSurfB + 0.03 + mod(fi, 2.0) * 0.05)); wall += wl.rgb / max(wl.a, 0.01); }
    wall = mix(wall / 6.0, uFog * 1.2, 0.35);
    float bright = smoothstep(uSurfB, sf, uv.y) * step(uv.y, uSurfB);
    vec3 mc = mix(wall * 1.08, mir * vec3(0.8, 0.9, 0.92), 0.42 + 0.2 * bright) + vec3(0.06, 0.12, 0.12) * bright;
    mc += uSpecCol * smoothstep(0.0, 0.06, abs(g.x) + abs(g.y)) * 0.25;
    mc += vec3(0.85, 0.95, 0.95) * pow(bright, 10.0) * 0.35;
    col = mix(mc, col, sc.a);
  }
  if (air > 0.0) {
    float yy = uv.y / max(sf, 0.001);
    vec3 ac = uAir * vec3(0.06,0.22,0.28) * (0.65 + 0.35 * yy);
    col = mix(ac, col, sc.a);
  }
  float water = 1.0 - air;
  float depth = clamp((uv.y - uSurfB) / max(1.0 - uSurfB, 0.01), 0.0, 1.0);
  col = mix(col, uFog, (uFogAmt * (0.55 + 0.6 * depth) + (1.0 - uClar) * 0.16) * water);
  float onFloor = 1.0 - smoothstep(uFloorF - 0.004, uFloorF + 0.012, uv.y);
  // Scattered light under the rippling ceiling.
  float beam = rays(uv);
  float ripples = sin(uv.x*41.0 + sin(uv.y*198.0+uTime)*2.0 + uTime*.58)
                + sin(uv.y*250.0 + sin(uv.x*25.0-uTime*.57)*4.0);
  float crest = pow(max(0.0,1.0-abs(ripples)*.84),5.0);
  float surface = (1.0-smoothstep(sf,uSurfB+.045,uv.y))*water;
  col += vec3(.24,.75,.88)*crest*surface*uSpec*.42;
  col += mix(uRayCol,vec3(.4,.88,1.0),.30) * beam * uRay * .34 * water * onFloor;
  float sl = clamp(-(g.x * 0.7 + g.y) * 6.0, -0.4, 0.6);
  col *= 1.0 + sl * 0.5 * water;
  vec3 n = normalize(vec3(-g * 26.0, 1.0));
  col += uSpecCol * pow(max(dot(n, normalize(vec3(0.3, -0.5, 1.0))), 0.0), 90.0) * uSpec * 0.9 * water;
  col *= mix(vec3(1.0), vec3(1.0, 0.8, 0.52), uBlack * water);
  col = col * mix(vec3(1.0), uTint, mix(1.0, 0.6, air)) * uExpo;
  if (uBreath.w > 0.0) {
    vec2 d = (sp - uBreath.xy) * uRes; float r = length(d);
    float ring = exp(-pow((r - uBreath.z) / (uBreath.z * 0.35 + 8.0), 2.0)); float core = exp(-r * r / (uBreath.z * uBreath.z * 0.9));
    col += vec3(1.0, 0.96, 0.85) * (core * 0.16 + ring * 0.08) * uBreath.w;
  }
  col += vec3(0.7, 0.76, 0.9) * uFlash * (0.35 - depth * 0.15);
  col += vec3(smoothstep(0.0, 1.0, 1.0 - abs(sp.x - sp.y * 0.6 - 0.15) * 3.0) * 0.022);
  vec4 gl = texture2D(uGlass, vec2(sp.x, 1.0 - sp.y));
  col = mix(col, gl.rgb, gl.a * uGlassA);
  vec2 v = (sp - 0.5) * vec2(1.0, 1.15);
  col *= 1.0 - dot(v, v) * 0.94;
  col *= 1.0 - smoothstep(0.78, 1.06, sp.y) * 0.6;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`,
      depthTest: false, depthWrite: false,
    });
    compScene = new T.Scene();
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), compMat); q.frustumCulled = false; compScene.add(q);
    compCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  S3.debug = () => ({ scene, built });
  // ---------- per frame ----------
  let dummy = null, lastGlassVer = -1;
  S3.render = (o) => {
    if (!scene) return;
    if (!dummy) dummy = new T.Object3D();
    const V = J.view, L = J.life, Wd = J.world, env = J.env, t = o.t, u = V.u, set = J.settings;
    U.uTime.value = t;
    const surfW = -J.surfY(); U.uSurfW.value = surfW;
    U.uStars.value = J.starlight.active ? 1 : 0;
    U.uCaus.value = env.caus * o.caus * 0.9; U.uCausCol.value.set(env.causCol[0], env.causCol[1], env.causCol[2]);
    // haze grows with depth and murk; blackwater turns it tea-coloured
    const clar = set.clarity, black = set.blackwater || 0;
    const fogC = J.mix3([0.018, 0.16, 0.28], [0.24, 0.17, 0.07], black);
    scene.fog.color.setRGB(fogC[0], fogC[1], fogC[2]); U.uFogCol.value.set(fogC[0], fogC[1], fogC[2]);
    scene.fog.near = V.camDist + 20; scene.fog.far = V.camDist + V.D * (1.55 + clar * 0.9);
    U.uFogNear.value = scene.fog.near; U.uFogFar.value = scene.fog.far; U.uFogMax.value = 1;
    built.sun.intensity = 0.6 + env.caus * 0.5; built.hemi.intensity = 0.38 + env.expo * 0.12;
    // Shift the eye and the projection together. The front glass stays fixed
    // while the deeper rockwork moves against the foreground leaves.
    if (cam.position.x !== V.cx + V.eye) {
      cam.position.x = V.cx + V.eye;
      cam.view.offsetX = -V.eye;
      cam.updateProjectionMatrix();
    }
    // water level
    const wl = built.wall, wallTop = J.surfY();
    wl.m.scale.y = Math.max(1, wl.bot - wallTop); wl.m.position.y = -wl.bot;

    // fish
    for (const sp in built.fish) {
      const B = built.fish[sp], aw = B.aWave.array;
      const list = L.groups[sp];
      B.body.count = B.fins.count = list.length;
      B.body.visible = B.fins.visible = list.length > 0;
      if (!B.body.visible) continue;
      if (B.list !== list) {
        list.forEach((f, i) => {
          const tint = B.tints ? B.tints[f.variant] : [1 + f.hue * 0.04, 1, 1 - f.hue * 0.04];
          B.aTint.setXYZ(i, ...tint);
        });
        B.aTint.needsUpdate = true;
        B.list = list;
      }
      list.forEach((f, i) => {
        dummy.position.set(f.x, -f.y, -f.Z);
        dummy.rotation.set(-f.bend * 0.5, f.yaw, f.pitch, 'YZX');
        dummy.scale.setScalar(f.len);
        dummy.updateMatrix();
        B.body.setMatrixAt(i, dummy.matrix); B.fins.setMatrixAt(i, dummy.matrix);
        aw[i * 4] = f.ph % (Math.PI * 200); aw[i * 4 + 1] = f.amp; aw[i * 4 + 2] = f.bend; aw[i * 4 + 3] = f.gape;
      });
      B.body.instanceMatrix.needsUpdate = B.fins.instanceMatrix.needsUpdate = true; B.aWave.needsUpdate = true;
    }
    // shadows
    {
      const sh = built.shadows, k = env.shadow;
      L.fish.forEach((f, i) => {
        const fy = J.floorY(f.x, f.Z), h = Math.max(0, fy - f.y), a = J.clamp(1 - h / (V.H * 0.5), 0, 1);
        dummy.position.set(f.x + (k * 0.6 + 0.08) * h * 0.4, -fy + 1.5, -f.Z); dummy.rotation.set(0, f.yaw, 0);
        const r = f.len * (0.9 + h / 300) * a; dummy.scale.set(r * (1 + k * 0.6), 1, r * 0.35); dummy.updateMatrix(); sh.setMatrixAt(i, dummy.matrix);
      });
      sh.count = L.fish.length;
      sh.instanceMatrix.needsUpdate = true;
    }
    built.updateHabitat();
    // shrimp & snails
    L.shrimp.forEach((s, i) => {
      const hop = s.flick > 0 ? Math.sin((s.flick / 0.38) * Math.PI) * 10 * u : 0;
      dummy.position.set(s.x, -s.y + hop, -s.Z); dummy.rotation.set(0, s.dir > 0 ? 0 : Math.PI, s.flick > 0 ? 0.4 : 0);
      dummy.scale.setScalar(s.hidden ? 0.0001 : s.len * 1.1); dummy.updateMatrix(); built.shrimp.setMatrixAt(i, dummy.matrix);
    });
    built.shrimp.instanceMatrix.needsUpdate = true;
    L.snails.forEach((s, i) => {
      dummy.position.set(s.x, -s.y, -s.Z); dummy.rotation.set(0, s.dir > 0 ? 0 : Math.PI, 0); dummy.scale.setScalar(s.size); dummy.updateMatrix();
      built.shell.setMatrixAt(i, dummy.matrix);
      dummy.scale.setScalar(s.retract > 0 ? 0.0001 : s.size); dummy.updateMatrix(); built.foot.setMatrixAt(i, dummy.matrix);
    });
    built.shell.instanceMatrix.needsUpdate = built.foot.instanceMatrix.needsUpdate = true;
    // plants follow the simulated sway
    { const a = built.vallisB.array; Wd.vallis.forEach((b, i) => { a[i * 4] = b.b; }); built.vallisB.needsUpdate = true; }
    { const a = built.grassB.array, own = built.grassOwner; for (let i = 0; i < own.length; i++) a[i * 4] = Wd.tufts[own[i]].b * 0.8; built.grassB.needsUpdate = true; }
    if (built.stalkB) { const a = built.stalkB.array, own = built.stalkOwner; for (let i = 0; i < own.length; i++) a[i * 4] = Wd.stems[own[i]].b; built.stalkB.needsUpdate = true; }
    for (const type in built.leafB) {
      const a = built.leafB[type].array, own = built.leafOwner[type], src = type === 'stem' ? Wd.stems : Wd.clumps;
      const leaves = built.leaves[type];
      for (let i = 0; i < own.length; i++) a[i] = src[own[i]].b + (leaves ? leaves[i].b : 0);
      built.leafB[type].needsUpdate = true;
    }
    // floaters + roots
    {
      const rp = built.roots.geometry.attributes.position.array; let k = 0;
      Wd.floaters.forEach((fl, i) => {
        const y = surfW - 1.5;
        dummy.position.set(fl.x, y, -fl.Z); dummy.rotation.set(0, fl.rot, 0); dummy.scale.set(fl.r, 1, fl.r * 0.92); dummy.updateMatrix(); built.floaters.setMatrixAt(i, dummy.matrix);
        for (let r = 0; r < fl.roots; r++) {
          const ox = (r / Math.max(1, fl.roots - 1) - 0.5) * fl.r * 0.8, oz = Math.sin(r * 2.3) * fl.r * 0.3, Lr = fl.rl * (0.6 + ((r * 37) % 10) / 20);
          let px = fl.x + ox, py = y - 1, pz = -fl.Z + oz;
          for (let s = 1; s <= 6; s++) {
            const q = s / 6, sw = Math.sin(t * 0.8 + fl.ph + r + q * 2) * 4 * q - fl.vx * 0.15 * q;
            const nx = fl.x + ox + sw, ny = y - 1 - Lr * q, nz = pz;
            rp[k++] = px; rp[k++] = py; rp[k++] = pz; rp[k++] = nx; rp[k++] = ny; rp[k++] = nz;
            px = nx; py = ny;
          }
        }
      });
      built.floaters.instanceMatrix.needsUpdate = true; built.roots.geometry.attributes.position.needsUpdate = true;
      built.roots.geometry.setDrawRange(0, k / 3);
    }
    // points
    const fillPts = (P, items, fn) => {
      const pa = P.geometry.attributes.position.array, sa = P.geometry.attributes.aSize.array, aa = P.geometry.attributes.aAlpha.array, ca = P.geometry.attributes.aColor.array;
      let n = 0;
      for (const it of items) { if (n >= P.max) break; if (fn(it, n, pa, sa, aa, ca) !== false) n++; }
      for (const k of ['position', 'aSize', 'aAlpha', 'aColor']) P.geometry.attributes[k].needsUpdate = true;
      P.geometry.setDrawRange(0, n);
    };
    const stillK = L.finger.stillness ? 1.4 : 1;
    fillPts(built.parts, L.parts, (p, n, pa, sa, aa, ca) => { pa.set([p.x, -p.y, -p.Z], n * 3); sa[n] = p.s * (p.glow ? 4.3 : 2.6); aa[n] = p.a * (.92 + .46 * Math.sin(p.tw)) * stillK; ca.set(p.glow ? [.43,1,1] : [.93,.92,.84], n * 3); });
    fillPts(built.sed, L.sed, (p, n, pa, sa, aa, ca) => { pa.set([p.x, -p.y, -p.Z], n * 3); sa[n] = p.s * 2.6; aa[n] = Math.min(1, p.life) * 0.8; ca.set(p.c < 0.5 ? [0.77, 0.67, 0.52] : [0.59, 0.5, 0.38], n * 3); });
    fillPts(built.food, L.food, (f, n, pa, sa, aa, ca) => {
      pa.set([f.x, -f.y, -f.Z], n * 3); sa[n] = f.s * (f.type === 'pellets' ? 3.2 : 2.8); aa[n] = 1;
      ca.set(f.type === 'pellets' ? [0.45, 0.3, 0.16] : f.type === 'worms' ? [0.72, 0.08, 0.1] : [[0.78, 0.4, 0.16], [0.6, 0.56, 0.24], [0.72, 0.24, 0.16]][f.c], n * 3);
    });
    fillPts(built.bubbles, L.bubbles, (b, n, pa, sa, aa, ca) => { pa.set([b.x, -b.y, -b.Z], n * 3); sa[n] = b.r * 2 * (1 + Math.sin(b.ph * 1.3) * 0.08); aa[n] = 1; });
    const fire = env.fire;
    if (fire > 0.02) {
      fillPts(built.glow, L.flies.concat(L.parts.filter((p) => p.glow)), (f, n, pa, sa, aa, ca) => {
        if (f.reset) return false;
        pa.set([f.x, -f.y, -f.Z], n * 3);
        if (f.kind === 'part') { sa[n] = 7 * u; aa[n] = fire * 0.35 * (0.6 + 0.4 * Math.sin(f.tw * 1.7)); ca.set([0.7, 1, 0.75], n * 3); }
        else { const pulse = Math.pow(0.5 + 0.5 * Math.sin(f.ph * 2.3), 3); sa[n] = (10 + 8 * pulse) * u; aa[n] = fire * (0.25 + 0.75 * pulse) * Math.min(1, f.life); ca.set([1, 0.95, 0.6], n * 3); }
      });
    }

    // render the tank into the target
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true);
    renderer.render(scene, cam);
    // water pass
    const F = J.field, enc = F.encode();
    for (let i = 0, n = enc.length; i < n; i++) fieldBytes[i * 4] = enc[i];
    fieldTex.needsUpdate = true;
    if (o.glassVer !== lastGlassVer) { lastGlassVer = o.glassVer; glassTex.image = o.glass; glassTex.needsUpdate = true; }
    const cu = compMat.uniforms;
    cu.uTime.value = t; cu.uSurfF.value = J.surfScreen(0) / V.H; cu.uSurfB.value = J.surfScreen(V.D) / V.H;
    cu.uRefr.value = J.reducedMotion ? 0.03 : 0.055; cu.uZoom.value = o.zoom; cu.uZoomC.value.set(o.zx / V.W, o.zy / V.H);
    cu.uFloorF.value = J.sy(J.floorY(V.cx, 0), 0) / V.H;
    cu.uTint.value.fromArray(env.tint); cu.uFog.value.fromArray(env.fog); cu.uRayCol.value.fromArray(env.rayCol); cu.uSpecCol.value.fromArray(env.specCol); cu.uAir.value.fromArray(env.air);
    cu.uExpo.value = env.expo * o.still * (set.brightness || 1); cu.uFogAmt.value = env.fogAmt; cu.uRay.value = env.ray * o.rayK; cu.uSpec.value = env.spec * o.specK;
    cu.uClar.value = clar; cu.uGlassA.value = o.glassA; cu.uFlash.value = o.flash; cu.uBlack.value = black;
    cu.uBreath.value.set(o.breath[0] / V.W, o.breath[1] / V.H, o.breath[2], o.breath[3]);
    renderer.setRenderTarget(null);
    renderer.render(compScene, compCam);
    if (fire > 0.02) { renderer.autoClear = false; renderer.render(glowScene, cam); renderer.autoClear = true; }
  };
})();
