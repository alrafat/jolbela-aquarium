/* AquaZen · render: WebGL water pass (refraction, caustics, light, mirror surface) with a Canvas 2D fallback */
(function () {
  'use strict';
  const J = window.J;
  const R = (J.render = { mode: 'none' });

  const VS = 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = vec2(p.x*0.5+0.5, 0.5-p.y*0.5); gl_Position = vec4(p,0.0,1.0); }';
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform sampler2D uScene, uField, uGlass, uGlow;
uniform vec2 uRes, uTexel, uZoomC;
uniform float uTime, uSurfF, uSurfB, uRefr, uZoom, uCausScale, uFloorF;
uniform vec3 uTint, uFog, uCausCol, uRayCol, uSpecCol, uAir;
uniform float uExpo, uFogAmt, uCaus, uRay, uSpec, uClar, uGlassA, uGlowA, uFlash;
uniform vec4 uBreath;
float H(vec2 p){ return texture2D(uField, p).r - 0.5; }
float caustic(vec2 uv, float time){
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float t = time * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return pow(abs(c), 8.0);
}
float rays(vec2 uv){
  float x = uv.x * uRes.x / uRes.y - uv.y * 0.38;
  float r = pow(0.5 + 0.5 * sin(x * 6.0 + uTime * 0.18 + sin(x * 1.7 - uTime * 0.11) * 1.8), 5.0);
  r += 0.7 * pow(0.5 + 0.5 * sin(x * 11.0 - uTime * 0.13 + 1.3), 9.0);
  r += 0.5 * pow(0.5 + 0.5 * sin(x * 3.1 + uTime * 0.07 + 2.0), 3.0);
  float fall = 1.0 - smoothstep(uSurfB, 1.05, uv.y);
  return r * fall * fall;
}
void main(){
  vec2 uv = uZoomC + (vUv - uZoomC) / uZoom;
  vec2 e = uTexel;
  vec2 g = vec2(H(uv + vec2(e.x, 0.0)) - H(uv - vec2(e.x, 0.0)), H(uv + vec2(0.0, e.y)) - H(uv - vec2(0.0, e.y)));
  float px = 1.0 / uRes.y;
  float wave = (sin(uv.x * uRes.x * 0.045 + uTime * 1.4) * 1.1 + sin(uv.x * uRes.x * 0.017 - uTime * 0.9) * 1.5) * px + H(vec2(uv.x, uSurfF + 2.0 * e.y)) * 0.05;
  float sf = uSurfF + wave;
  float air = 1.0 - smoothstep(sf - px, sf + px, uv.y);
  vec2 off = g * uRefr * (1.0 - air);
  vec4 sc = texture2D(uScene, clamp(uv + off, 0.0, 1.0));
  vec3 col = sc.rgb;
  if (sc.a < 0.999 && air < 1.0) {
    float dy = max(uSurfB - uv.y, 0.0);
    vec2 muv = vec2(uv.x + g.x * uRefr * 3.0 + sin(uv.y * 300.0 + uTime) * 0.002, uSurfB + dy * 1.7 + 0.012 + g.y * uRefr * 4.0);
    vec3 mir = texture2D(uScene, clamp(muv, 0.0, 1.0)).rgb;
    vec3 wall = texture2D(uScene, vec2(uv.x, uSurfB + 0.03)).rgb;
    float bright = smoothstep(uSurfB, sf, uv.y) * step(uv.y, uSurfB);
    vec3 mc = mix(wall * 1.08, mir * vec3(0.8, 0.9, 0.92), 0.42 + 0.2 * bright) + vec3(0.06, 0.12, 0.12) * bright;
    mc += uSpecCol * smoothstep(0.0, 0.06, abs(g.x) + abs(g.y)) * 0.25;
    mc += vec3(0.85, 0.95, 0.95) * pow(bright, 10.0) * 0.35;
    col = mix(mc, col, sc.a);
  }
  if (air > 0.0) {
    float yy = uv.y / max(sf, 0.001);
    vec3 ac = uAir * (0.65 + 0.5 * (1.0 - yy));
    ac += vec3(1.0, 0.97, 0.9) * smoothstep(0.035, 0.0, uv.y) * 0.25;
    col = mix(ac, col, sc.a);
  }
  float water = 1.0 - air;
  float depth = clamp((uv.y - uSurfB) / max(1.0 - uSurfB, 0.01), 0.0, 1.0);
  float mist = (uFogAmt * (0.55 + 0.6 * depth) + (1.0 - uClar) * 0.16) * water;
  col = mix(col, uFog, mist);
  vec2 cuv = uv * uRes / uCausScale + g * 4.0;
  float c = caustic(cuv, uTime * 0.32 + 23.0);
  float lum = dot(col, vec3(0.3, 0.5, 0.2));
  float onFloor = 1.0 - smoothstep(uFloorF - 0.004, uFloorF + 0.012, uv.y);
  float cm = mix(0.35, 0.9, smoothstep(0.35, 0.95, uv.y)) * water * (0.4 + lum) * onFloor;
  col += col * c * uCaus * uCausCol * cm * 1.25;
  col += uRayCol * rays(uv) * uRay * 0.16 * water * onFloor;
  float sl = clamp(-(g.x * 0.7 + g.y) * 6.0, -0.4, 0.6);
  col *= 1.0 + sl * 0.5 * water;
  vec3 n = normalize(vec3(-g * 26.0, 1.0));
  float sp = pow(max(dot(n, normalize(vec3(0.3, -0.5, 1.0))), 0.0), 90.0);
  col += uSpecCol * sp * uSpec * 0.9 * water;
  col = col * mix(vec3(1.0), uTint, mix(1.0, 0.6, air)) * uExpo;
  if (uBreath.w > 0.0) {
    vec2 d = (vUv - uBreath.xy) * uRes;
    float r = length(d);
    float ring = exp(-pow((r - uBreath.z) / (uBreath.z * 0.35 + 8.0), 2.0));
    float core = exp(-r * r / (uBreath.z * uBreath.z * 0.9));
    col += vec3(1.0, 0.96, 0.85) * (core * 0.16 + ring * 0.08) * uBreath.w;
  }
  if (uGlowA > 0.0) col += texture2D(uGlow, uv).rgb * uGlowA;
  col += vec3(0.7, 0.76, 0.9) * uFlash * (0.35 - depth * 0.15);
  float sheen = smoothstep(0.0, 1.0, 1.0 - abs(vUv.x - vUv.y * 0.6 - 0.15) * 3.0) * 0.022;
  col += vec3(sheen);
  vec4 gl = texture2D(uGlass, vUv);
  col = mix(col, gl.rgb, gl.a * uGlassA);
  vec2 v = (vUv - 0.5) * vec2(1.0, 1.15);
  col *= 1.0 - dot(v, v) * 0.42;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

  let gl, prog, U = {}, tex = {}, fieldW = 0, fieldH = 0, glassVer = -1;

  function compile(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function mkTex() {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  R.init = (canvas) => {
    R.canvas = canvas;
    if (new URLSearchParams(location.search).has('canvas')) return initFallback(canvas);
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'default' });
      if (!gl) throw new Error('no webgl');
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.bindAttribLocation(prog, 0, 'p');
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(prog, i); U[info.name] = gl.getUniformLocation(prog, info.name); }
      tex.scene = mkTex(); tex.field = mkTex(); tex.glass = mkTex(); tex.glow = mkTex();
      for (const [k, unit] of [['scene', 0], ['field', 1], ['glass', 2], ['glow', 3]]) {
        gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[k]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      }
      gl.uniform1i(U.uScene, 0); gl.uniform1i(U.uField, 1); gl.uniform1i(U.uGlass, 2); gl.uniform1i(U.uGlow, 3);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); R.lost = true; }, false);
      R.mode = 'webgl';
      return true;
    } catch (e) {
      console.warn('AquaZen: WebGL unavailable, using Canvas 2D', e);
      return initFallback(canvas);
    }
  };

  function initFallback(canvas) {
    // a canvas cannot switch context type: swap in a fresh element
    const c2 = document.createElement('canvas'); c2.id = canvas.id; c2.className = canvas.className;
    canvas.replaceWith(c2); R.canvas = c2;
    R.g2 = c2.getContext('2d');
    R.mode = '2d';
    return true;
  }

  R.resize = (w, h) => { R.canvas.width = w; R.canvas.height = h; if (gl) gl.viewport(0, 0, w, h); };

  R.draw = (o) => {
    if (R.mode === 'webgl' && !R.lost) return drawGL(o);
    if (R.lost && R.mode === 'webgl') { const old = R.canvas; initFallback(old); R.resize(o.cw, o.ch); J.bindCanvas && J.bindCanvas(R.canvas); }
    draw2D(o);
  };

  function drawGL(o) {
    const V = J.view, env = J.env;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.scene);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o.scene);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.field);
    const F = J.field;
    if (F.w !== fieldW || F.h !== fieldH) { fieldW = F.w; fieldH = F.h; gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, F.w, F.h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, F.encode()); }
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, F.w, F.h, gl.LUMINANCE, gl.UNSIGNED_BYTE, F.encode());
    if (o.glassVer !== glassVer) { glassVer = o.glassVer; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.glass); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o.glass); }
    if (o.glowOn) { gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.glow); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o.glow); }
    gl.uniform2f(U.uRes, V.W, V.H);
    gl.uniform2f(U.uTexel, 1 / F.w, 1 / F.h);
    gl.uniform1f(U.uTime, o.t);
    gl.uniform1f(U.uSurfF, J.surfScreen(0) / V.H);
    gl.uniform1f(U.uSurfB, J.surfScreen(V.D) / V.H);
    gl.uniform1f(U.uRefr, J.reducedMotion ? 0.03 : 0.055);
    gl.uniform1f(U.uZoom, o.zoom); gl.uniform2f(U.uZoomC, o.zx / V.W, o.zy / V.H);
    gl.uniform1f(U.uCausScale, 270 * V.u);
    gl.uniform1f(U.uFloorF, J.sy(J.floorY(V.cx, 0), 0) / V.H);
    gl.uniform3fv(U.uTint, env.tint); gl.uniform3fv(U.uFog, env.fog); gl.uniform3fv(U.uCausCol, env.causCol); gl.uniform3fv(U.uRayCol, env.rayCol); gl.uniform3fv(U.uSpecCol, env.specCol); gl.uniform3fv(U.uAir, env.air);
    gl.uniform1f(U.uExpo, env.expo * o.still); gl.uniform1f(U.uFogAmt, env.fogAmt); gl.uniform1f(U.uCaus, env.caus * o.caus); gl.uniform1f(U.uRay, env.ray * o.rayK);
    gl.uniform1f(U.uSpec, env.spec * o.specK); gl.uniform1f(U.uClar, o.clarity); gl.uniform1f(U.uGlassA, o.glassA); gl.uniform1f(U.uGlowA, o.glowOn ? 1 : 0); gl.uniform1f(U.uFlash, o.flash);
    gl.uniform4f(U.uBreath, o.breath[0] / V.W, o.breath[1] / V.H, o.breath[2], o.breath[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- Canvas 2D fallback ----------
  let shadeC = null, shadeG = null, shadeImg = null;
  function draw2D(o) {
    const g = R.g2, V = J.view, W = V.W, H = V.H, cw = R.canvas.width, ch = R.canvas.height, s = cw / W, env = J.env;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const sf = J.surfScreen(0), sb = J.surfScreen(V.D);
    // air and the underside of the surface (behind the scene's transparent top)
    const air = env.air.map((v) => Math.min(255, v * 255));
    g.fillStyle = J.rgba(air); g.fillRect(0, 0, cw, sf * s);
    const bg = g.createLinearGradient(0, sf * s, 0, sb * s);
    bg.addColorStop(0, '#62cbca'); bg.addColorStop(1, '#17768a');
    g.fillStyle = bg; g.fillRect(0, sf * s, cw, (sb - sf) * s + 2);
    // the scene, zoomed
    const z = o.zoom, sx0 = (o.zx - o.zx / z) * J.rs, sy0 = (o.zy - o.zy / z) * J.rs;
    g.drawImage(o.scene, sx0, sy0, o.scene.width / z, o.scene.height / z, 0, 0, cw, ch);
    // ripple light from the height field
    const F = J.field;
    if (!shadeC || shadeC.width !== F.w || shadeC.height !== F.h) { shadeC = J.makeCanvas(F.w, F.h); shadeG = shadeC.getContext('2d'); shadeImg = shadeG.createImageData(F.w, F.h); }
    const a = F.a, d = shadeImg.data, w = F.w;
    for (let y = 1; y < F.h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x, sl = (a[i + 1] - a[i - 1]) * 0.7 + (a[i + w] - a[i - w]);
      const v = J.clamp(-sl * 4, -80, 80), k = i * 4;
      if (v > 0) { d[k] = 255; d[k + 1] = 255; d[k + 2] = 245; d[k + 3] = v; } else { d[k] = 0; d[k + 1] = 20; d[k + 2] = 30; d[k + 3] = -v * 0.8; }
    }
    shadeG.putImageData(shadeImg, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(shadeC, (o.zx - o.zx / z) / F.cell, (o.zy - o.zy / z) / F.cell, F.w / z, F.h / z, 0, 0, cw, ch);
    // god rays
    if (env.ray > 0.02) {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = (((i * 0.23 + Math.sin(o.t * 0.05 + i) * 0.04) % 1) * W + W * 0.1) * s;
        const gr = g.createLinearGradient(0, sb * s, 0, H * 0.85 * s);
        gr.addColorStop(0, J.rgba(env.rayCol.map((v) => v * 255), 0.07 * env.ray * (0.6 + 0.4 * Math.sin(o.t * 0.3 + i * 2)))); gr.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, sb * s); g.lineTo(x + 40 * s, sb * s); g.lineTo(x - 80 * s, H * 0.85 * s); g.lineTo(x - 200 * s, H * 0.85 * s); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    }
    const shade = g.createRadialGradient(cw * 0.5, ch * 0.38, 0, cw * 0.5, ch * 0.38, Math.hypot(cw, ch) * 0.59);
    shade.addColorStop(0.34, 'rgba(0,17,26,0)'); shade.addColorStop(1, 'rgba(0,17,26,.65)');
    g.fillStyle = shade; g.fillRect(0, 0, cw, ch);
    // mood light
    g.globalCompositeOperation = 'multiply';
    const tint = env.tint.map((v) => Math.min(255, v * env.expo * o.still * 235));
    g.fillStyle = J.rgba(tint); g.fillRect(0, 0, cw, ch);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = J.rgba(env.fog.map((v) => v * 255), env.fogAmt * 0.8 + (1 - o.clarity) * 0.12); g.fillRect(0, sf * s, cw, ch);
    if (o.glowOn) { g.globalCompositeOperation = 'lighter'; g.drawImage(o.glow, 0, 0, cw, ch); g.globalCompositeOperation = 'source-over'; }
    if (o.breath[3] > 0) {
      const r = o.breath[2] * s * 1.6, gr = g.createRadialGradient(o.breath[0] * s, o.breath[1] * s, 0, o.breath[0] * s, o.breath[1] * s, r);
      gr.addColorStop(0, 'rgba(255,245,220,' + (0.18 * o.breath[3]).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,245,220,0)');
      g.fillStyle = gr; g.fillRect(0, 0, cw, ch);
    }
    if (o.flash > 0) { g.fillStyle = 'rgba(200,210,235,' + (o.flash * 0.3).toFixed(3) + ')'; g.fillRect(0, 0, cw, ch); }
    if (o.glassA > 0) { g.globalAlpha = o.glassA; g.drawImage(o.glass, 0, 0, cw, ch); g.globalAlpha = 1; }
    const vg = g.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.3)');
    g.fillStyle = vg; g.fillRect(0, 0, cw, ch);
  }
})();
