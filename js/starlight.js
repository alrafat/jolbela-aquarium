/* AquaZen · Starlight. Resample a drawn curve by distance so fish swim
   evenly along it, regardless of how quickly the finger moved. */
(function () {
  'use strict';
  const J = window.J, stars = J.starlight = {active:false};
  const canvas = document.getElementById('stars'), ctx = canvas.getContext('2d');
  const hint = document.getElementById('starHint'), button = document.querySelector('[data-a=stars]');
  const N = 384, tau = Math.PI*2;
  let shape = 0, sketch = [], stroke = [], pointer, phase = 0;
  let track = [], length = 0, layout = '', gradient, timer;

  function point(e) {
    const {W,H} = J.view;
    return [J.clamp(e.clientX/W,.05,.95), J.clamp(e.clientY/H,.04,.95)];
  }
  function rebuild() {
    const {W,H,D,level} = J.view;
    const ratio = Math.min(1.5,devicePixelRatio || 1);
    if (canvas.width !== Math.round(W*ratio) || canvas.height !== Math.round(H*ratio)) {
      canvas.width = Math.round(W*ratio); canvas.height = Math.round(H*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
    }
    const top = Math.max(H>550 ? 100 : 62,J.surfScreen(D*.22)+24);
    const bottom = Math.max(top+24,H*.875);
    layout = [W,H,level].join('/');
    const radius = Math.min((bottom-top)*.53,W*.41);
    const cx = W*.5, cy = .5*(top+bottom);
    let points;
    if (sketch.length) {
      points = sketch.map(([x,y]) => [x*W,J.clamp(y*H,top,bottom)]);
      const a = points[0], b = points.at(-1);
      // On open lines the school swims back along the stroke.
      if (Math.hypot(a[0]-b[0],a[1]-b[1]) > radius*.29)
        points.push(...points.slice(1,-1).reverse());
    } else {
      points = Array.from({length:N}, (_,i) => {
        const a = i*tau/N;
        if (shape === 0) return [cx+radius*Math.sin(a)**3,
          cy-radius*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)+2.5)/16];
        if (shape === 1) return [cx+Math.min(W*.42,radius*1.72)*Math.sin(a),cy+radius*.64*Math.sin(a*2)];
        const r = radius*(.77+.2*Math.sin(a*5));
        return [cx+Math.cos(a)*r,cy+Math.sin(a)*r];
      });
    }
    points.push(points[0]);
    const distance = [0];
    for (let i=1;i<points.length;i++)
      distance.push(distance[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    length = distance.at(-1);
    if (length < 70) { sketch = []; rebuild(); return; }
    let k = 1;
    track = Array.from({length:N},(_,i) => {
      const d = i*length/N;
      while (distance[k] < d) k++;
      const u = (d-distance[k-1])/(distance[k]-distance[k-1] || 1);
      return points[k].map((v,j)=>J.lerp(points[k-1][j],v,u));
    });
    gradient = ctx.createLinearGradient(cx-radius,cy-radius,cx+radius,cy+radius);
    gradient.addColorStop(0,'#84ffed'); gradient.addColorStop(.42,'#43ceff');
    gradient.addColorStop(.68,'#b09aff'); gradient.addColorStop(1,'#ff91d0');
  }
  function sample(progress) {
    const n = (progress%1)*N, i = Math.floor(n), a = track[i], b = track[(i+1)%N];
    return [J.lerp(a[0],b[0],n-i),J.lerp(a[1],b[1],n-i)];
  }
  stars.set = on => {
    if (stars.active === on) return;
    stars.active = on;
    button.setAttribute('aria-pressed',on);
    document.body.classList.toggle('starlight',on);
    canvas.hidden = !on;
    hint.hidden = !on;
    clearTimeout(timer);
    pointer = null; stroke = [];
    if (on) {
      J.zoom.z = 1;
      J.life.touched = null;
      shape = phase = 0; sketch = [];
      rebuild();
      timer = setTimeout(()=>hint.hidden=true,6500);
    } else {
      for (const f of J.life.fish) f.wt = 0;
      ctx.clearRect(0,0,J.view.W,J.view.H);
    }
  };
  canvas.onpointerdown = e => {
    if (pointer != null) return;
    canvas.setPointerCapture(e.pointerId);
    pointer = e.pointerId; stroke = [point(e)]; hint.hidden = true;
    J.audio.plip(stroke[0][0]);
  };
  canvas.onpointermove = e => {
    if (pointer !== e.pointerId || stroke.length >= 1500) return;
    const p = point(e), last = stroke.at(-1);
    if (Math.hypot(p[0]-last[0],p[1]-last[1]) > .004) stroke.push(p);
  };
  canvas.onpointerup = e => {
    if (pointer !== e.pointerId) return;
    canvas.onpointermove(e);
    const [x,y] = stroke[0], {W,H} = J.view;
    if (stroke.some(p=>Math.hypot((p[0]-x)*W,(p[1]-y)*H)>22)) sketch = stroke;
    else { sketch = []; shape = (shape+1)%3; }
    pointer = null; stroke = [];
    rebuild();
    J.audio.plip(e.clientX/W);
  };
  canvas.onlostpointercapture = e => {
    if (pointer === e.pointerId) { pointer = null; stroke = []; }
  };

  stars.swim = (dt,t) => {
    const {W,H,D,level} = J.view, fish = J.life.fish;
    if (layout !== [W,H,level].join('/')) rebuild();
    const speed = (J.reducedMotion ? 20 : 52)*J.view.u;
    phase = (phase + dt*Math.min(.14,speed/length))%1;
    const gap = length/Math.max(1,fish.length), blend = 1-Math.exp(-dt*3.4);
    fish.forEach((f,i) => {
      const p = phase + i/fish.length, [x,y] = sample(p);
      const [tx,ty] = sample(p+.007);
      const depth = D*(.078+.034*Math.sin(i*2.4+t*.6));
      const dx = x-J.sx(f.x,f.Z), dy = y-J.sy(f.y,f.Z);
      const yaw = dx<0 ? Math.PI : 0;
      f.yaw += J.wrapAngle(yaw-f.yaw)*blend;
      f.pitch = J.lerp(f.pitch, Math.atan2(-dy,Math.abs(dx)+.5), blend);
      f.Z = J.lerp(f.Z,depth,blend);
      f.x = J.lerp(f.x,J.ux(x,f.Z),blend);
      f.y = J.lerp(f.y,J.uy(y,f.Z),blend);
      const size = Math.min(f.baseLen*J.settings.fishSize,Math.max(9,gap*.93),W*.17,H*.2);
      f.len = J.lerp(f.len,size,blend);
      const mag = Math.hypot(tx-x,ty-y) || 1;
      f.vx = speed*(tx-x)/mag; f.vy = speed*(ty-y)/mag; f.vz = 0;
      f.ph += dt*5; f.fin += dt*3; f.bend *= 1-blend; f.amp = .083;
    });
  };

  stars.draw = t => {
    const g = ctx, {W,H} = J.view;
    g.clearRect(0,0,W,H);
    g.save();
    g.fillStyle = 'rgba(5,10,54,.14)'; g.fillRect(0,0,W,H);
    g.globalCompositeOperation = 'lighter';
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = g.fillStyle = gradient;
    g.beginPath();
    if (stroke.length) for (const [x,y] of stroke) g.lineTo(x*W,y*H);
    else { for (const [x,y] of track) g.lineTo(x,y); g.closePath(); }
    for (const [w,alpha] of [[31,.036],[13,.074],[5,.14],[1.5,.63]]) {
      g.globalAlpha = alpha; g.lineWidth = w; g.stroke();
    }
    for (let i=0;i<205;i++) {
      const a = i*2.4 + t*(J.reducedMotion ? .25 : 1), r = .5+.5*Math.sin(a*1.53);
      const [px,py] = sample(i/205+phase*(.3+(i%3)*.11));
      const d = 5 + (i%9)*3*r;
      const x = px+d*Math.cos(a), y = py+d*Math.sin(a);
      g.globalAlpha = .25+.62*r;
      g.beginPath(); g.arc(x,y,.6+r*1.25,0,tau); g.fill();
      if (i%7 === 0) {
        g.globalAlpha *= .64;
        g.fillRect(x-.55,y-r*7,1.1,r*14); g.fillRect(x-r*5,y-.55,r*10,1.1);
      }
    }
    g.restore();
  };
})();
