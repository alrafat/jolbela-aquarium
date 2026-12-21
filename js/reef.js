/* Decorative sea fans and soft polyps for the planted display.
   Generate the same branching skeletons for canvas and WebGL. */
(function () {
  'use strict';
  const J = window.J, reef = J.reef = {};
  const colors = {
    rose: [[95,23,71], [250,60,88], [255,176,129]],
    violet: [[49,31,107], [155,79,242], [246,191,255]],
    gold: [[143,46,17], [247,125,25], [255,230,123]],
    mint: [[8,57,91], [25,190,165], [167,255,212]],
  };

  function fan(o, random) {
    const [root, middle, tip] = colors[o.color];
    function grow(x, y, z, angle, length, radius, order) {
      const twist = (random() - .5) * .74;
      for (let i = 0; i < 5; i++) {
        angle += (random() - .5) * .36 - angle * .07;
        const dx = Math.sin(angle) * length / 5, dy = Math.cos(angle) * length / 5;
        const dz = twist * length / 5;
        const r = radius * (1 - .09 * i);
        const tint = J.mix3(root, middle, J.sstep(0, .65, y + order * .09));
        o.stems.push({x,y,z,dx,dy,dz,r,tint});
        x += dx; y += dy; z += dz;
        if (order < 3 && (i === 2 || i === 4)) {
          const side = (i === 2 ? -1 : 1) * (order % 2 ? 1 : -1);
          grow(x,y,z,angle + side * (.5 + .39 * random()),length * (.52 + random() * .35),Math.max(.013, r * .88),order + 1);
        }
      }
      o.stems.push({x,y,z,dx:0,dy:.018,dz:0,r:radius*.94,tint:tip});
    }
    for (let j = -2; j <= 2; j++)
      grow(0,0,0,j*.55,.34 + random()*.17,.037,0);
  }

  // A radial surface shared by the 3D sand bed and the canvas fallback.
  // Each ring runs around all five arms, or across the ribs of a scallop.
  function treasure(o) {
    const pos = [], colors = [], indices = [], columns = 120;
    for (let row = 0; row <= 16; row++) {
      const r = row/16;
      for (let i=0; i<=columns; i++) {
        const t = i/columns, rib = Math.cos(t*24*Math.PI);
        const a = o.star ? t*2*Math.PI : (t-.5)*2.1;
        const arm = Math.pow((1+Math.cos(a*5))*.5,3);
        const d = r*(o.star ? .37 + .63*arm : 1.32+.036*rib);
        const x = Math.sin(a)*d, z = Math.cos(a)*d - (o.star ? 0 : .61);
        const h = o.star ? .32*Math.sqrt(1-r*r)*(1-arm*r*.54) :
          .18 + .27*Math.sin(r*2.95) + .056*rib*r + .06*r;
        let tint;
        if (o.star) {
          tint = J.mix3([255,106,21],[196,25,19],r*.79 + (1-arm)*.2);
          if (row%3 === 1 && (i%24 === 0 || (i%24 === 3 || i%24 === 21) && row < 11))
            tint = [255,234,132];
        } else tint = J.mix3([212,87,58],[255,232,175],.48+.27*rib+.19*Math.sin(15*r));
        const angle = o.angle + (o.star ? .1*r*r : 0);
        const X = o.x+o.h*(x*Math.cos(angle)-z*Math.sin(angle));
        const Z = o.Z+o.h*(x*Math.sin(angle)+z*Math.cos(angle));
        pos.push(X,-J.floorY(X,Z)+o.h*h+.9*J.view.u,-Z);
        colors.push(...tint.map(v=>v/255));
        if (row && i) {
          const n = row*(columns+1)+i, p = n-columns-1;
          indices.push(p-1,p,n,n,n-1,p-1);
        }
      }
    }
    return {pos,colors,indices};
  }

  reef.build = () => {
    const V = J.view, random = J.seeded(6703);
    reef.beds = [];
    reef.treasures = [
      V.W < V.H ? [.485,.59,32,.28,true] : [.45,.42,33,.28,true], [.548,.53,19,-.57,false],
      [.524,.27,15,.88,false], [.655,.31,21,.94,true], [.36,.31,13,.51,false],
    ].map(([sx,depth,r,angle,star]) => {
      const Z = V.D*depth, x = J.ux(V.W*sx,Z), y = J.floorY(x,Z);
      const h = Math.min(r*V.u, r*V.W/525);
      const o = {kind:'treasure', x,y,Z,h,angle,star};
      o.surface = treasure(o);
      return o;
    });
    // Reef crest along the two banks, below the main swimming channel.
    for (const [fx,depth,size,color,soft] of [
      [.087,.34,135,'rose'], [.91,.28,149,'violet'],
      [.265,.2,70,'gold'], [.736,.19,73,'rose'],
      [.157,.13,50,'violet',true], [.84,.11,55,'mint',true],
      [.32,.10,30,'mint',true], [.94,.08,43,'gold',true],
      [.04,.09,36,'mint',true],
    ]) {
      const Z = V.D * depth, x = J.ux(V.W * fx, Z);
      const scale = V.mobile ? V.u * .87 : Math.min(V.W / 770, V.H / 525, V.u * 1.12);
      const h = size * scale;
      const o = {kind:'reef', x, y:J.floorY(x,Z), Z, h, color, soft, stems:[], phase:random()*6.28, pull:0};
      if (soft) {
        const [base, body, tip] = colors[color];
        for (let i = 0; i < 46; i++) {
          const a = i*2.4, d = Math.sqrt(i/46);
          const x = Math.cos(a)*d, z = Math.sin(a)*d, height = (1-d*.45)*(.72+random()*.4);
          const tint = J.mix3(base,body,random()*.55+.37);
          o.stems.push({x:x*.36,y:0,z:z*.36,dx:x*.41,dy:height,dz:z*.43,r:.066,tint,tip,phase:random()*6.28});
        }
      } else fan(o,random);
      reef.beds.push(o);
    }
  };

  reef.update = (dt,t) => {
    for (const o of reef.beds) {
      o.pull *= Math.exp(-dt*2.4);
      const wave = J.reducedMotion ? 0 : Math.sin(t*1.7+o.phase);
      o.sway = wave * (o.soft ? .16 : .03) + o.pull*.48;
      if (!o.soft) continue;
      for (const l of o.stems) {
        l.xTip = l.dx + o.sway*l.dy + .13*Math.sin(t*2.1 + l.phase);
        l.yTip = l.dy * (1 - .45*Math.abs(o.pull));
      }
    }
  };
  reef.brush = (x,y,dx) => {
    for (const o of reef.beds) {
      const d = o.h * J.pz(o.Z), px = J.sx(o.x,o.Z), py = J.sy(o.y,o.Z);
      if (Math.abs(x-px) > d*.7 || y < py-d || y > py+5) continue;
      o.pull = J.clamp(o.pull + (dx ? dx*.025 : (x < px ? .75 : -.75)), -1, 1);
    }
  };

  reef.drawTreasure = (g,o) => {
    const {pos,colors,indices} = o.surface;
    // Cache the projected relief once per layout.
    if (!o.image) {
      const size = Math.ceil(o.h*3);
      o.image = J.makeCanvas(size*2,size*2);
      const ctx = o.image.getContext('2d');
      ctx.scale(2,2);
      ctx.translate(size/2-J.sx(o.x,o.Z),size/2-J.sy(o.y,o.Z));
      for (let i=0;i<indices.length;i+=3) {
        const n = indices[i]*3;
        ctx.fillStyle = ctx.strokeStyle = J.rgba(colors.slice(n,n+3).map(c=>c*255));
        ctx.beginPath();
        for (let j=0;j<3;j++) {
          const k=indices[i+j]*3;
          ctx.lineTo(J.sx(pos[k],-pos[k+2]),J.sy(-pos[k+1],-pos[k+2]));
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    const w = o.image.width/2;
    g.drawImage(o.image,J.sx(o.x,o.Z)-w/2,J.sy(o.y,o.Z)-w/2,w,w);
  };

  reef.draw = (g,o) => {
    const s = o.h * J.pz(o.Z);
    g.save();
    g.translate(J.sx(o.x,o.Z),J.sy(o.y,o.Z)); g.scale(s,-s);
    if (!o.soft) g.transform(1,0,o.sway,1,0,0);
    g.lineCap = 'round';
    for (const l of o.stems) {
      const x = l.x + (o.soft ? l.xTip : l.dx), y = l.y + (o.soft ? l.yTip : l.dy);
      g.beginPath(); g.moveTo(l.x,l.y); g.lineTo(x,y);
      g.strokeStyle = J.rgba(l.tint); g.lineWidth = l.r*2; g.stroke();
      if (o.soft) {
        g.fillStyle = J.rgba(l.tip);
        g.beginPath(); g.arc(x,y,l.r*1.16,0,Math.PI*2); g.fill();
      }
    }
    g.restore();
  };

  // Round segments share geometry and material. Move whole fans at the root,
  // and animate the individual tentacles of the low colonies.
  reef.build3D = (T, scene) => {
    for (const o of reef.treasures) {
      const {pos,colors,indices} = o.surface;
      const geo = new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.setIndex(indices); geo.computeVertexNormals();
      scene.add(new T.Mesh(geo,new T.MeshPhongMaterial({
        vertexColors:true, side:T.DoubleSide, shininess:o.star ? 7 : 38, emissive:0x280d04
      })));
    }
    const shape = new T.SphereGeometry(1, 8, 6);
    const material = new T.MeshPhongMaterial({shininess:24, specular:0x283d44, emissive:0x150810});
    const pose = new T.Object3D(), up = new T.Vector3(0,1,0), direction = new T.Vector3();
    const batches = reef.beds.map(o => {
      const mesh = new T.InstancedMesh(shape,material,o.stems.length*(o.soft ? 2 : 1));
      mesh.position.set(o.x,-o.y,-o.Z); mesh.scale.setScalar(o.h);
      mesh.frustumCulled = false;
      let i = 0;
      for (const l of o.stems) {
        const setColor = c => mesh.setColorAt(i++,new T.Color().setRGB(c[0]/255,c[1]/255,c[2]/255));
        setColor(l.tint);
        if (o.soft) setColor(l.tip);
      }
      scene.add(mesh);
      return {mesh,o};
    });
    let first = true;
    return () => {
      for (const {mesh,o} of batches) {
        if (!o.soft) {
          mesh.rotation.z = -o.sway;
          if (!first) continue;
        }
        let i = 0;
        for (const l of o.stems) {
          const dx = o.soft ? l.xTip : l.dx, dy = o.soft ? l.yTip : l.dy;
          direction.set(dx,dy,l.dz);
          pose.position.set(l.x+dx*.5,l.y+dy*.5,l.z+l.dz*.5);
          pose.scale.set(l.r, direction.length()*.58+l.r, l.r);
          pose.quaternion.setFromUnitVectors(up,direction.normalize());
          pose.updateMatrix(); mesh.setMatrixAt(i++,pose.matrix);
          if (o.soft) {
            pose.position.set(l.x+dx,l.y+dy,l.z+l.dz);
            pose.scale.setScalar(l.r*1.14);
            pose.updateMatrix(); mesh.setMatrixAt(i++,pose.matrix);
          }
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      first = false;
    };
  };
})();
