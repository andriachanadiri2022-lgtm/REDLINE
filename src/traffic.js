/* ================= TRAFFIC + PEDESTRIANS ================= */
let nearTraffic = 99, nearSpeed = 0, simT = 0;
const v32_glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.45)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;})();
const v32_glowPts=(pos,size,col)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));const p=new T.Points(g,new T.PointsMaterial({map:v32_glowTex,size,sizeAttenuation:true,color:col,transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending,fog:false}));p.frustumCulled=false;scene.add(p);return p;};
const v32_cityPoles=poles.slice();
const v32_poolMat=new T.MeshBasicMaterial({map:v32_glowTex,color:0xffb866,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6});
const v32_lampPool=inst(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),v32_poolMat,v32_cityPoles.map(([x,z,sx,sz,y0])=>M4(x+sx*2.5,(y0||0)+0.12,z+sz*2.5,y0==null?34:24,1,y0==null?34:24)),null,false);v32_lampPool.frustumCulled=false;
const v32_lampGlow=v32_glowPts(v32_cityPoles.flatMap(([x,z,sx,sz,y0])=>[x+sx*0.9,(y0||0)+9.1,z+sz*0.9]),9,0xffc27a);
const SK = 700, skid = inst(new T.PlaneGeometry(0.28, 0.9).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), [...Array(SK)].map(() => M4(0, -50, 0)), null, false); skid.frustumCulled = false; let skI = 0;
const lastRubber=[null,null],rubberUp=new T.Vector3(),rubberAlong=new T.Vector3(),rubberAcross=new T.Vector3();
function skidMark(slip,l){
  if(inMenu||slip<.25||Math.hypot(l.x,l.z)<(st.burn?0:3)){lastRubber.fill(null);return;}
  for(let axle=0;axle<2;axle++){
    const wheel=axle+2;
    if(looseWheels.has(wheel)||!vc.wheelIsInContact(wheel)){lastRubber[axle]=null;continue;}
    const contact=vc.wheelContactPoint(wheel),normal=vc.wheelContactNormal(wheel);
    if(!contact||!normal){lastRubber[axle]=null;continue;}
    rubberUp.copy(normal).normalize();
    const point=new T.Vector3().copy(contact).addScaledVector(rubberUp,.014),prev=lastRubber[axle];
    if(prev){
      rubberAlong.subVectors(point,prev);const length=rubberAlong.length();
      if(length<.18)continue;
      if(length<8){
        rubberAlong.addScaledVector(rubberUp,-rubberAlong.dot(rubberUp)).normalize();
        rubberAcross.crossVectors(rubberUp,rubberAlong).normalize();
        const mark=new T.Matrix4().makeBasis(rubberAcross,rubberUp,rubberAlong).scale(new T.Vector3(1,1,(length+.025)/.9));
        mark.setPosition(prev.clone().lerp(point,.5));skid.setMatrixAt(skI++%SK,mark);skid.instanceMatrix.needsUpdate=true;
      }
    }
    lastRubber[axle]=point;
  }
}
/* ================= DRIFT SYSTEM: scoring, zones, tyre smoke ================= */
const smkTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(235,235,235,.9)'); gr.addColorStop(1, 'rgba(235,235,235,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
const SMK = 160, smk = [...Array(SMK)].map(() => { const s = new T.Sprite(new T.SpriteMaterial({ map: smkTex, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); return { s, life: 0, v: new T.Vector3(), i: 1 }; }); let smkI = 0, smkT = 0;
let exhaustClock=0;
const exhaustPos=new T.Vector3();
function smokeEmit(pos, k, scale=1) { const p = smk[smkI++ % SMK]; p.life = 1; p.i = k; p.size=scale; p.s.position.copy(pos); p.s.position.y += 0.2; p.v.set((Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 0.6, (Math.random() - 0.5) * 0.9); p.s.scale.setScalar(0.8*scale); p.s.visible = true; }
function smokeStep(dt) { for (const p of smk) if (p.life > 0) { p.life -= dt * 0.75; p.s.position.addScaledVector(p.v, dt); p.s.scale.setScalar((0.8 + (1 - p.life) * 3.4)*p.size); p.s.material.opacity = Math.max(0, p.life) * 0.42 * p.i; if (p.life <= 0) p.s.visible = false; } }
let dLast = {};
function dSet(id, v, cls) { const key = id + (cls || ''); if (dLast[id] !== v + '|' + (cls || '')) { dLast[id] = v + '|' + (cls || ''); const e = $(id); e.textContent = v; if (cls !== undefined) e.className = cls; } }
function driftBank(ok) { if (ok && DR.chain >= 20) { const pts = Math.round(DR.chain); awardXP(Math.max(2,Math.round(pts*.18)),'Drift');DR.total += pts; DR.best = Math.max(DR.best, pts); DR.msg = '+' + pts; DR.msgBad = false; DR.msgT = 1.6; } else if (!ok && DR.chain > 0) { DR.msg = 'LOST'; DR.msgBad = true; DR.msgT = 1.2; } DR.active = false; DR.chain = 0; DR.t = 0; DR.mult = 1; }
function driftCrash() { if (DR.active || DR.chain > 0) driftBank(false); }
function driftStep(dt) {
  const spd = Math.abs(st.fwd), raw = st.fwd > 2 ? Math.atan2(Math.abs(st.lat), st.fwd) * 57.2958 : 0;
  DR.angle = lerp(DR.angle, raw, Math.min(1, dt * 10)); const tr = body.translation(); DR.zone = null; for (const z of DZONES) if (Math.hypot(tr.x - z.x, tr.z - z.z) < z.r) DR.zone = z;
  const sliding = !inMenu && st.fwd > DRIFT.minSpeed && DR.angle > DRIFT.minAngle && Math.abs(st.lat) > 1.8;
  if (sliding) {
    DR.off = 0; if (!DR.active) { DR.active = true; DR.chain = 0; DR.t = 0; }
    DR.t += dt; DR.mult = Math.min(6, 1 + DR.t * 0.4) * (DR.zone ? 2 : 1);
    DR.chain += st.fwd * 3.6 * Math.min(DR.angle, 75) / 45 * dt * 0.8 * DR.mult * (0.75 + 0.25 * clamp(st.thr, 0, 1));
    if (DR.angle > 82) driftBank(false);
  } else if (DR.active) { DR.off += dt; if (DR.off > DRIFT.holdOff) driftBank(true); }
  if (DR.msgT > 0) DR.msgT -= dt;
  exhaustClock+=dt;
  if(exhaustClock>.14 && spd<9 && st.fuel>0 && (engineTemp<80 || RAIN.k>.2)){
    exhaustClock=0;const spec=CAR_SPEC[CAR.id],tip=spec.exhaust?.[0]||[.35,.32];
    exhaustPos.set(tip[0],tip[1],spec.K[0][0]-.12);bodyG.localToWorld(exhaustPos);
    smokeEmit(exhaustPos,.19,.27);
  }
  // tyre smoke from the rear wheels while the tyres are really sliding
  let burn = clamp((Math.abs(st.lat) - 3) / 8, 0, 1) * (spd > 4 ? 1 : 0); if (st.hb) burn = Math.max(burn, 0.8); if (st.burn) burn = 1; smokeStep(dt); smkT += dt;
  if (surfaceWater < 0.45 && burn > 0.35 && smkT > (st.burn ? 0.022 : 0.045)) { smkT = 0; for (const i of [2, 3]) { wheels[i].piv.getWorldPosition(pv); smokeEmit(pv, burn); } }
  const show = DR.active || DR.msgT > 0 || DR.zone; $('drift').classList.toggle('on', !!show);
  if (show) {
    dSet('dZone', DR.zone ? 'DRIFT ZONE x2 · ' + DR.zone.name : ''); dSet('dScore', DR.active ? String(Math.round(DR.chain)) : DR.msgT > 0 ? DR.msg : '0', DR.active ? '' : DR.msgT > 0 ? (DR.msgBad ? 'bad' : 'ban') : '');
    dSet('dMul', 'x' + (DR.active ? DR.mult.toFixed(1) : '1.0')); dSet('dAng', 'ANGLE ' + Math.round(DR.angle) + '°'); dSet('dTot', 'TOTAL ' + DR.total + ' · BEST ' + DR.best);
    const angleQuality = clamp(1 - Math.abs(DR.angle - 36) / 48, 0, 1), skill = Math.round((angleQuality * 0.7 + clamp(spd / 20, 0, 1) * 0.3) * 100);
    const quality = !DR.active ? (DR.msgT > 0 ? (DR.msgBad ? 'COMBO LOST' : 'BANKED') : 'DRIFT ZONE') : DR.angle > 75 ? 'RISKY' : DR.angle < 18 ? 'LIGHT' : skill >= 75 ? 'CLEAN' : 'CONTROLLED';
    dSet('dQuality', quality + (DR.active ? ' · ' + skill + '%' : ''), DR.active && quality === 'CLEAN' ? 'clean' : DR.active && quality === 'RISKY' ? 'risky' : '');
    $('dMeterFill').style.width = (DR.active ? skill : 0) + '%';
  }
}
const cars = [], carCols = [0xe9e9ec, 0xe9e9ec, 0xd9d9d9, 0xc3c7cc, 0xc3c7cc, 0x1b1b1f, 0x1b1b1f, 0x3a3d42, 0x777b80, 0x8c1c1c, 0x6b1f2a, 0x1f4f8f, 0x2b5d9e, 0x1d3b5a, 0xd96a1e, 0x2d6a3d, 0x1f5f5a, 0xc9b99a, 0x5b3a29];
const tm = new T.Matrix4(), pq = new T.Quaternion(), pv = new T.Vector3(), one = new T.Vector3(1, 1, 1), pe = new T.Euler();
   // v3.4: -1 = other side of the road than v3.3; press H in game to switch
function laneAt(ax, li, d, s) { return sampleRoad(ax === 0 ? cityRoadsX[li] : cityRoadsZ[li], s + HALF, -5 * d); }   // right-hand traffic on every road: the lane is always on the car's right (side vectors of the two road axes point opposite ways, so the offset is -5*d for both)
function lane(c) { const p = laneAt(c.ax, c.li, c.d, c.s); c.lx = p.x; c.ly = p.y + 0.05; c.lz = p.z; }
const TURN_E = 13;
const bez = (P, t) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, k = 3 * u * t * t, e = t * t * t; return [a * P[0].x + b * P[1].x + k * P[2].x + e * P[3].x, a * P[0].z + b * P[1].z + k * P[2].z + e * P[3].z]; };
const bezD = (P, t) => { const u = 1 - t, a = 3 * u * u, b = 6 * u * t, k = 3 * t * t; return [a * (P[1].x - P[0].x) + b * (P[2].x - P[1].x) + k * (P[3].x - P[2].x), a * (P[1].z - P[0].z) + b * (P[2].z - P[1].z) + k * (P[3].z - P[2].z)]; };
function startTurn(c, ax2, li2, d2, s2, uturn) {   // curved path from the car's lane into the new lane: right turn = tight, left turn = wide, U-turn = half circle
  const p0 = laneAt(c.ax, c.li, c.d, c.s), p3 = laneAt(ax2, li2, d2, s2), h0x = c.ax ? c.d : 0, h0z = c.ax ? 0 : c.d, h3x = ax2 ? d2 : 0, h3z = ax2 ? 0 : d2;
  const P0 = { x: p0.x, z: p0.z }, P3 = { x: p3.x, z: p3.z }; let P1, P2;
  if (uturn) { P1 = { x: P0.x + h0x * 6.7, z: P0.z + h0z * 6.7 }; P2 = { x: P3.x + h0x * 6.7, z: P3.z + h0z * 6.7 }; }
  else { const C = c.ax === 0 ? { x: P0.x, z: P3.z } : { x: P3.x, z: P0.z }; P1 = { x: P0.x + (C.x - P0.x) * 2 / 3, z: P0.z + (C.z - P0.z) * 2 / 3 }; P2 = { x: P3.x + (C.x - P3.x) * 2 / 3, z: P3.z + (C.z - P3.z) * 2 / 3 }; }
  c.tn = { P: [P0, P1, P2, P3], t: 0, y0: p0.y + 0.05, y1: p3.y + 0.05, ax: ax2, li: li2, d: d2, s: s2, vt: uturn ? 4.5 : (h0x * h3z - h0z * h3x > 0 ? 6.5 : 8) }; c.sg = uturn ? -1 : (h0x * h3z - h0z * h3x > 0 ? 1 : -1);
}
for (let i = 0; i < 420; i++) {
  const type = i >= 110 ? 'car' : i % 23 === 0 ? 'bus' : i % 19 === 0 ? 'trailer' : i % 13 === 0 ? 'truck' : 'car';
  const c = { ax: i & 1, li: 3 + ((rnd() * (RL.length - 5)) | 0), d: rnd() < .5 ? 1 : -1, s: (rnd() - .5) * HALF * 1.6, v: 0, vmax: type === 'bus' || type === 'trailer' ? 8 + rnd() * 3 : 11 + rnd() * 6, yaw: 0, col: carCols[(rnd() * carCols.length) | 0], type };
  if (c.ax === 0 && c.li === 10 && Math.abs(c.s + 80) < 60) c.s += 200;
  const kr = rnd(); c.sw = kr < 0.12 ? 1.2 : kr < 0.35 ? 1.05 : 1; c.sh = kr < 0.12 ? 1.9 : kr < 0.35 ? 1.2 : 1; c.sl = kr < 0.12 ? 2.1 : kr < 0.35 ? 1.1 : 1; if (kr < 0.12) c.vmax = 9 + rnd() * 3; if (type === 'car' && kr >= 0.35) { c.sw *= 0.97 + rnd() * 0.06; c.sh *= 0.95 + rnd() * 0.1; c.sl *= 0.96 + rnd() * 0.08; }
  if (type === 'bus') { c.sw = 1.18; c.sh = 1.65; c.sl = 1.62; }
  if (type === 'truck') { c.sw = 1.15; c.sh = 1.45; c.sl = 1.55; }
  if (type === 'trailer') { c.sw = 1.1; c.sh = 1.45; c.sl = 2.3; }
  c.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.9 * c.sw, 0.7 * c.sh, 2.1 * c.sl).setTranslation(0, 0.7 * c.sh, 0), c.body); lane(c); c.x = c.lx; c.y = c.ly; c.z = c.lz; c.yaw = c.ax ? c.d * Math.PI / 2 : (c.d > 0 ? 0 : Math.PI); cars.push(c);
  if (i>=154 && i<210) {
    c.express=roadById.get('hwy-orbital');
    c.d=i%2?1:-1;
    c.s=c.express.length*(Math.floor((i-154)/2)+.22*(i%2))/28;
    c.laneIndex=0; c.offset=8.5; c.vmax=17+(i%7)*2.2;
    positionExpress(c); continue;
  }
  if(i>=134&&i<154){c.crescent=true;c.s=civicRoad.length*(i-134)/20;const p=sampleRoad(civicRoad,c.s,-3.8*c.d);Object.assign(c,{x:p.x,y:p.y+.05,z:p.z,yaw:p.yaw+(c.d<0?Math.PI:0)});continue;}
  if (zoneHit(c.x, c.z, 14)) respawnCar(c, { x: 1e9, z: 1e9 });
}
/* district traffic: cars follow the real through-streets of each district (own lanes, car-following, bounce at the district edge) */
DISTRICTS.forEach(d => { if (d.failed) return; const q = d.zr;
  const lines = [...d.zs.map(([c0]) => [0, c0, q.z0 + 14, q.z1 - 14]), ...d.xs.map(([c0]) => [1, c0, q.x0 + 14, q.x1 - 14])];
  for (const [ax, c0, a0, a1] of lines) for (const dir of [1, -1]) for (let k = 0; k < d.per; k++) {
    const type = rnd() < 0.07 ? 'bus' : rnd() < 0.12 ? 'truck' : 'car';
    const c = { zr: { c0, a0, a1 }, ax, li: -1, d: dir, s: a0 + (a1 - a0) * ((k + 0.15 + rnd() * 0.7) / d.per), v: 0, vmax: type === 'bus' ? 8 + rnd() * 3 : 10 + rnd() * 5, yaw: 0, col: carCols[(rnd() * carCols.length) | 0], type, stk: 0 };
    const place = () => { c.x = ax === 0 ? c0 - 4.5 * dir : c.s; c.z = ax === 0 ? c.s : c0 + 4.5 * dir; };
    place(); if (Math.hypot(c.x - 40, c.z + 80) < 50) { c.s = clamp(c.s + 70, a0, a1); place(); }
    const kr = rnd(); c.sw = kr < 0.12 ? 1.2 : kr < 0.35 ? 1.05 : 1; c.sh = kr < 0.12 ? 1.9 : kr < 0.35 ? 1.2 : 1; c.sl = kr < 0.12 ? 2.1 : kr < 0.35 ? 1.1 : 1;
    if (type === 'car' && kr >= 0.35) { c.sw *= 0.97 + rnd() * 0.06; c.sh *= 0.95 + rnd() * 0.1; c.sl *= 0.96 + rnd() * 0.08; }
    if (type === 'bus') { c.sw = 1.18; c.sh = 1.65; c.sl = 1.62; } if (type === 'truck') { c.sw = 1.15; c.sh = 1.45; c.sl = 1.55; }
    c.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.9 * c.sw, 0.7 * c.sh, 2.1 * c.sl).setTranslation(0, 0.7 * c.sh, 0), c.body);
    c.y = 0.05; c.yaw = ax ? dir * Math.PI / 2 : (dir > 0 ? 0 : Math.PI); cars.push(c);
  }
});
// Start kinematic bodies at their lane positions so the first physics step
// never sweeps a collider from the world origin to its spawn.
for(const c of cars){
  c.body.setTranslation({x:c.x,y:c.y,z:c.z},true);
  c.body.setRotation({x:0,y:Math.sin(c.yaw/2),z:0,w:Math.cos(c.yaw/2)},true);
  c.body.setEnabled(false);c.on=false;
}
const expressFleet=cars.filter(c=>c.express);
function positionExpress(c) {
  const p=sampleRoad(c.express,c.s,-c.d*c.offset);
  c.x=p.x;c.y=p.y+.05;c.z=p.z;c.yaw=p.yaw+(c.d<0?Math.PI:0);
}
function expressStep(c,dt,player) {
  const length=c.express.length, front=[Infinity,Infinity], back=[Infinity,Infinity];
  for(const other of expressFleet) {
    if(other===c || other.parked || other.d!==c.d || other.wreck)continue;
    const gap=((other.s-c.s)*c.d+length*1.5)%length-length*.5;
    for(let lane=0;lane<2;lane++) {
      if(other.laneIndex!==lane && Math.abs(other.offset-(lane?3:8.5))>3.2)continue;
      const clearance=Math.abs(gap)-2.1*(other.sl+c.sl);
      if(gap>=0)front[lane]=Math.min(front[lane],clearance);
      else back[lane]=Math.min(back[lane],clearance);
    }
  }
  const p=sampleRoad(c.express,c.s),sn=Math.sin(c.yaw),cs=Math.cos(c.yaw);
  const dx=player.x-p.x,dz=player.z-p.z,along=sn*dx+cs*dz,across=-(cs*dx-sn*dz);
  if(Math.abs(player.y-c.y)<4 && Math.abs(along)<85)for(let lane=0;lane<2;lane++){
    if(Math.abs(across-(lane?3:8.5))>3)continue;
    if(along>=0)front[lane]=Math.min(front[lane],along-c.sl*2.1-CAR.hl);
    else back[lane]=Math.min(back[lane],-along-c.sl*2.1-CAR.hl);
  }
  c.cooldown=Math.max(0,(c.cooldown||0)-dt);
  const next=1-c.laneIndex;
  if(!c.cooldown && !c.changing && back[next]>10+c.v*.8 && front[next]>15+c.v &&
     (c.laneIndex===0 ? front[0]<12+c.v*1.4 && front[1]>front[0]+10 : front[0]>30+c.v*1.7)) {
    c.laneIndex=next;c.sg=next?-1:1;c.cooldown=6;c.changing=true;
  }
  const offset=c.laneIndex?3:8.5;
  const gap=c.changing?Math.min(...front):front[c.laneIndex];
  c.offset+=clamp(offset-c.offset,-dt*1.8,dt*1.8);
  if(Math.abs(c.offset-offset)<.02)c.changing=false;
  const desired=Math.min(c.vmax,Math.max(0,(gap-2)/1.3));
  c.brk=desired<c.v-.35;c.v+=clamp(desired-c.v,-dt*6,dt*2.4);
  c.s=(c.s+c.d*Math.min(c.v*dt,Math.max(0,gap-1))+length)%length;
  positionExpress(c);
  if(c.on!==false) {
    c.body.setNextKinematicTranslation({x:c.x,y:c.y,z:c.z});
    c.body.setNextKinematicRotation({x:0,y:Math.sin(c.yaw/2),z:0,w:Math.cos(c.yaw/2)});
  }
}
function setTrafficDensity(value) {
  cars.forEach((c,i)=>{
    if(c.wreck)return;
    c.parked=((i*73)%431)/431>=value;
    if(c.parked){c.body.setEnabled(false);c.on=false;c.v=0;}
  });
}
$('trafficChoice').oninput=e=>setTrafficDensity(Number(e.target.value));
setTrafficDensity(Number($('trafficChoice').value));
const LB = new Map(), EMPTY = [];   // cars bucketed per lane each step: gap search only looks at the cars actually in the same lane
function respawnCar(c, pt) {   // stuck car: relocate out of the player's sight; new lanes cluster around downtown so the centre stays busier than the outskirts
  for (let n = 0; n < 40; n++) {
    c.ax = rnd() < 0.5 ? 0 : 1; c.li = 3 + clamp(Math.floor(7 + (rnd() + rnd() + rnd() - 1.5) * 4.6), 0, 14); c.d = rnd() < 0.5 ? 1 : -1; c.s = (rnd() - 0.5) * HALF * 1.6; lane(c);
    if (Math.hypot(c.lx - pt.x, c.lz - pt.z) > 90 && !zoneHit(c.lx, c.lz, 14)) break;
  }
  c.v = 0; c.stk = 0; c.stun = 0; c.tn = null; c.x = c.lx; c.y = c.ly; c.z = c.lz; c.yaw = c.ax ? c.d * Math.PI / 2 : (c.d > 0 ? 0 : Math.PI);
}
const trafficCells=new Map();
function nearbyCars(car,visit){
  const cx=Math.floor(car.x/32),cz=Math.floor(car.z/32);
  for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++){
    const bucket=trafficCells.get(x*8192+z);
    if(bucket)for(const other of bucket)if(other!==car)visit(other);
  }
}
function zoneCarStep(c, dt, pt, PS) {   // district car: one straight street, right-hand lane, follows the car ahead, bounces at the district edge
  const z = c.zr, vert = c.ax === 0, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw); let gap = 99;
  nearbyCars(c,o=>{const dx=o.x-c.x,dz=o.z-c.z,f=dx*sy+dz*cy,r=dx*cy-dz*sy;if(f>0&&f<16&&Math.abs(r)<2.6&&f<gap)gap=f;});
  const px = pt.x - c.x, pz = pt.z - c.z, pf = px * sy + pz * cy, pr = px * cy - pz * sy; if (pf > 0 && pf < 16 && Math.abs(pr) < 3) gap = Math.min(gap, pf);
  if (px * px + pz * pz < 17.6 && PS > 4 && !(c.stun > 0)) { c.stun = 4 + Math.random() * 2; c.v *= 0.2; } else if (c.stun > 0) c.stun -= dt;
  let tv = c.stun > 0 || gap < 14 ? 0 : Math.min(c.vmax, gap * 1.2);
  c.stk = c.v < 0.35 && !(c.stun > 0) ? (c.stk || 0) + dt : 0; if (c.stk > 7) { c.ig = 2.5; c.stk = 0; } if (c.ig > 0) { c.ig -= dt; tv = Math.max(tv, 4); }   // deadlock breaker (two cars waiting for each other at a crossing)
  c.v = lerp(c.v, tv, Math.min(1, dt * (tv < c.v ? 3 : 0.8))); c.brk = tv < c.v - 0.25 || c.v < 0.45;
  c.s += c.d * c.v * dt; if (c.s > z.a1) { c.s = z.a1; c.d = -1; } else if (c.s < z.a0) { c.s = z.a0; c.d = 1; }
  const tx = vert ? z.c0 - 4.5 * c.d : c.s, tz = vert ? c.s : z.c0 + 4.5 * c.d, kk = Math.min(1, dt * 4);
  c.x = lerp(c.x, tx, kk); c.z = lerp(c.z, tz, kk); c.y = 0.05;
  let dy = (vert ? (c.d > 0 ? 0 : Math.PI) : c.d * Math.PI / 2) - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 5);
  if (c.on !== false) { c.body.setNextKinematicTranslation({ x: c.x, y: c.y, z: c.z }); c.body.setNextKinematicRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) }); }
  const dd = Math.hypot(px, pz); if (dd < nearTraffic) { nearTraffic = dd; nearSpeed = c.v; }
}
function trafficStep(dt) {
  for(const bucket of trafficCells.values())bucket.length=0;
  for(const car of cars){
    if(car.parked||car.wreck)continue;
    const key=Math.floor(car.x/32)*8192+Math.floor(car.z/32);
    if(!trafficCells.has(key))trafficCells.set(key,[]);
    trafficCells.get(key).push(car);
  }
  const pt = body.translation(), plv = body.linvel(), PS = Math.hypot(plv.x, plv.z); nearTraffic = 99; for (const a of LB.values()) a.length = 0; for (const c of cars) { if(c.crescent||c.wreck||c.parked||c.express||c.zr)continue; const k = c.ax * 64 + c.li * 2 + (c.d > 0 ? 1 : 0); let a = LB.get(k); if (!a) LB.set(k, a = []); a.push(c); } simT += dt;
  for (const c of cars) {
    if(c.parked||c.wreck)continue;
    if(c.express){expressStep(c,dt,pt);continue;}
    if(c.crescent){
      let target=c.vmax;const sn=Math.sin(c.yaw),cs=Math.cos(c.yaw);
      const consider=(x,z)=>{const dx=x-c.x,dz=z-c.z,f=dx*sn+dz*cs;
        if(f>0&&f<23&&Math.abs(dx*cs-dz*sn)<2.8)target=Math.min(target,Math.max(0,(f-8)*.8));};
      consider(pt.x,pt.z);nearbyCars(c,o=>consider(o.x,o.z));
      c.brk=target<c.v-.25||target<.5;c.v=lerp(c.v,target,Math.min(1,dt*(c.brk?3:.75)));
      c.s=(c.s+c.d*c.v*dt+civicRoad.length)%civicRoad.length;
      const p=sampleRoad(civicRoad,c.s,-3.8*c.d);c.x=p.x;c.z=p.z;c.y=p.y+.05;c.yaw=p.yaw+(c.d<0?Math.PI:0);
      if(c.on!==false){c.body.setNextKinematicTranslation({x:c.x,y:c.y,z:c.z});c.body.setNextKinematicRotation({x:0,y:Math.sin(c.yaw/2),z:0,w:Math.cos(c.yaw/2)});}
      continue;
    }
    if (c.zr) { zoneCarStep(c, dt, pt, PS); continue; }
    let gap = 99; for (const o of LB.get(c.ax * 64 + c.li * 2 + (c.d > 0 ? 1 : 0)) || EMPTY) if (o !== c && o.ax === c.ax && o.li === c.li && o.d === c.d) { const g = (o.s - c.s) * c.d; if (g > 0 && g < gap) gap = g; }
    if (c.tn) gap = 99;
    const dx = pt.x - c.x, dz = pt.z - c.z, f = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), r = dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw);
    if (f > 0 && f < 16 && Math.abs(r) < 3) gap = Math.min(gap, f);
    if (dx * dx + dz * dz < 17.6 && PS > 4 && !(c.stun > 0)) { c.stun = 4 + Math.random() * 2; c.v *= 0.2; } else if (c.stun > 0) c.stun -= dt;   // hit by the player: brake hard and sit stunned for a few seconds
    
    const stop=signalClearance(c,simT);
    const following=Math.max(0,(gap-2.1*c.sl-4)/1.25);
    const tv=c.stun>0?0:Math.min(c.vmax,following,Math.sqrt(6*stop),c.tn?c.tn.vt:16);

    c.v = lerp(c.v, tv, Math.min(1, dt * (tv < c.v ? 3 : 0.8))); c.brk = tv < c.v - 0.25 || c.v < 0.45;
    c.stk = c.v < 0.35 && !(c.stun > 0) ? (c.stk || 0) + dt : 0;   // stopped without a red light or a crash: gridlock timer
    if (c.tn) {
      const n = c.tn, w0 = bezD(n.P, n.t); n.t = Math.min(1, n.t + c.v * dt / Math.max(1, Math.hypot(w0[0], w0[1])));
      const q = bez(n.P, n.t), w = bezD(n.P, n.t); c.x = q[0]; c.z = q[1]; c.y = lerp(n.y0, n.y1, n.t); if (w[0] || w[1]) c.yaw = Math.atan2(w[0], w[1]);
      if (n.t >= 1) { c.ax = n.ax; c.li = n.li; c.d = n.d; c.s = n.s; c.tn = null; lane(c); }
    } else {
      const prev = c.s, pax = c.ax, pli = c.li; c.s += c.d * Math.min(c.v * dt,stop,Math.max(0,gap-2.1*c.sl-3));
      for (const k of RL) { const ke = k - c.d * TURN_E; if ((prev - ke) * (c.s - ke) <= 0 && prev !== c.s && (k > -450 && k < HALF - 60) && Math.random() < 0.4) { const d2 = Math.random() < .5 ? 1 : -1, s2 = RL[c.li] + d2 * TURN_E, ki = RL.indexOf(k); if (!(LB.get((c.ax ^ 1) * 64 + ki * 2 + (d2 > 0 ? 1 : 0)) || EMPTY).some(o => o !== c && Math.abs(o.s - s2) < 28)) startTurn(c, c.ax ^ 1, ki, d2, s2, false); break; } }
      if (!c.tn && ((c.ax === 1 && RL[c.li] >= -400 && RL[c.li] < 800 && c.s > 760 && c.d > 0) || (Math.abs(c.s) > HALF - 30 && Math.sign(c.s) === c.d))) startTurn(c, c.ax, c.li, -c.d, c.s, true);   // end of the road: half-circle U-turn into the other lane
      if (stop===Infinity && c.stk > 25 && Math.hypot(pt.x - c.x, pt.z - c.z) > 70) respawnCar(c, pt);
      lane(c); if (ZONES.length && zoneHit(c.lx, c.lz, 14)) { if (c.ax === pax && c.li === pli) { c.s = prev; c.d = -c.d; } else respawnCar(c, pt); lane(c); }
      const kk = Math.min(1, dt * 4); c.x = lerp(c.x, c.lx, kk); c.y = lerp(c.y, c.ly, kk); c.z = lerp(c.z, c.lz, kk);
      let dy = (c.ax ? c.d * Math.PI / 2 : (c.d > 0 ? 0 : Math.PI)) - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * 5);
    }
    if (c.on !== false) { c.body.setNextKinematicTranslation({ x: c.x, y: c.y, z: c.z }); c.body.setNextKinematicRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) }); }
    const dd = Math.hypot(pt.x - c.x, pt.z - c.z); if (dd < nearTraffic) { nearTraffic = dd; nearSpeed = c.v; }
  }
}
