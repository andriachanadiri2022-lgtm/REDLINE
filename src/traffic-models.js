await stage(72, 'Loading vehicle data');
const VEHM = RedlineAssets.VEHM;
const VEHB=b64u8(RedlineAssets.trafficMesh);
/* ===== GLB TRAFFIC (v2.7): civil-service vehicle pack. Ordinary cars = the taxi body repainted in random colours; police, ambulance, fire truck, buses and service trucks keep their own paint ===== */
await stage(76, 'Decoding vehicle textures');
const vDecode = ([o, n, mt]) => {
  const blob = new Blob([VEHB.subarray(o, o + n)], { type: mt });
  const viaBmp = () => typeof createImageBitmap === 'function' ? createImageBitmap(blob, { premultiplyAlpha: 'none' }) : Promise.reject(new Error('no createImageBitmap'));
  const viaImg = () => new Promise((res, rej) => { const im = new Image(); const url = URL.createObjectURL(blob); im.onload = () => { URL.revokeObjectURL(url); res(im); }; im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image decode failed')); }; im.src = url; });
  const fallback = () => { $('msg').textContent = 'Vehicle texture failed to decode - using fallback'; const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#b8bcc4'; g.fillRect(0, 0, 4, 4); return c; };
  const timeout = new Promise(res => setTimeout(() => res(null), 10000));
  return Promise.race([viaBmp().catch(viaImg), timeout]).then(x => x || fallback(), fallback);
};
const trafficTextures = new Map();
const trafficFallback = document.createElement('canvas');
trafficFallback.width = trafficFallback.height = 2;
const fallbackContext = trafficFallback.getContext('2d');
fallbackContext.fillStyle = '#c3c5c9'; fallbackContext.fillRect(0, 0, 2, 2);
function vTex(i) {
  if (trafficTextures.has(i)) return trafficTextures.get(i);
  const t = new T.Texture(trafficFallback);
  t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4; t.needsUpdate = true; t.userData.pendingImage = i;
  trafficTextures.set(i, t); return t;
}
function requestTrafficTexture(texture) {
  const index = texture?.userData.pendingImage;
  if (index === undefined) return;
  delete texture.userData.pendingImage;
  vDecode(VEHM.images[index]).then(image => { texture.image = image; texture.needsUpdate = true; });
}
const vOpt = vTex(VEHM.opt), vGlass = new T.MeshStandardMaterial({ color: 0x0c1722, metalness: 0.7, roughness: 0.1, transparent: true, opacity: 0.8, depthWrite: false });
const vLamp = new T.MeshBasicMaterial({ map: vOpt }), vStatic = new T.MeshStandardMaterial({ map: vOpt, roughness: 0.25, metalness: 0.1 });
const vGeo = p => { const g = new T.BufferGeometry(), f = (o, C, n, nm) => new T.BufferAttribute(new C(VEHB.buffer, VEHB.byteOffset + o, p.n * n), n, nm);
  g.setAttribute('position', f(p.p, Float32Array, 3)); g.setAttribute('normal', f(p.nr, Int8Array, 3, true)); g.setAttribute('uv', f(p.uv, Float32Array, 2));
  g.setIndex(new T.BufferAttribute(new Uint16Array(VEHB.buffer, VEHB.byteOffset + p.ix, p.ni), 1)); return g; };
const vPaintMat = tex => { const m = new T.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.45 });   // only the orange paint pixels take the per-car colour; trim, tyres, chrome stay as they are
  m.onBeforeCompile = s => { s.vertexShader = 'attribute vec3 aPaint;\nvarying vec3 vPaint;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = aPaint;');
    s.fragmentShader = 'varying vec3 vPaint;\n' + s.fragmentShader.replace('#include <color_fragment>', 'float mx = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), mn = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));\nfloat pm = smoothstep(0.5, 0.75, (mx - mn) / max(mx, 0.001)) * step(diffuseColor.b, diffuseColor.g) * step(diffuseColor.g, diffuseColor.r);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vPaint * (mx / 0.85), pm);'); };
  return m; };
const vPal = [0xf2f2f2, 0xf2f2f2, 0xc3c7cc, 0xc3c7cc, 0x777b80, 0x1b1b1f, 0x1b1b1f, 0xc8202a, 0x7d1424, 0x1f5fbf, 0x14315e, 0x3aa0d8, 0x2d7a3d, 0x1f6f6a, 0xe07a1a, 0xf2c230, 0xd8c9a6, 0x6b4a33, 0x6a3a8c];
const vHash = (i, k) => ((Math.imul(i + 1, 2654435761) ^ Math.imul(k + 7, 40503)) >>> 0) / 4294967296;
const familyCars=Object.keys(upgrade.cars);
Object.assign(VEHM.veh,upgrade.cars);
function vPick(c,i){
  if(c.type==='bus')return i%3?'citybus':'school_bus';
  if(c.type!=='car' && !(i>=110&&i<154))return ['garbage_truck','postvan','towtruck','rdservtruck'][i%4];
  const draw=vHash(i,1);
  if(draw<.025)return 'taxi';
  if(draw<.066)return 'police_sedan';
  if(draw<.08)return 'ambulance';
  if(draw<.087)return 'fire_truck';
  return familyCars[(Math.imul(i+37,1597334677)>>>0)%familyCars.length];
}
const sedanFlip=k=>k==='taxi'||k==='police_sedan';
const reverseOptics={hdL:'tailR',hdR:'tailL',tailL:'hdR',tailR:'hdL',indL:'indR',indR:'indL'};
const sedanLamp=vLamp.clone();sedanLamp.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat opticLum=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b);diffuseColor.rgb=vec3(opticLum);');
};const VM = {}, vCnt = {};
cars.forEach((c, i) => { c.m = vPick(c, i); vCnt[c.m] = (vCnt[c.m] || 0) + 1; const D = VEHM.veh[c.m]; c.sw = D.w / 1.8; c.sh = D.h / 1.4; c.sl = D.l / 4.2;
  try { world.removeCollider(c.body.collider(0), false); world.createCollider(RAPIER.ColliderDesc.cuboid(D.w / 2, D.h / 2, D.l / 2).setTranslation(0, D.h / 2, 0), c.body); } catch (e) { }
  if (c.m === 'taxi') { c.col = 0xf2c230; c.yel = c.col === 0xf2c230; const k = new T.Color(c.col); c.pr = k.r; c.pg = k.g; c.pb = k.b; } });
for (const k in vCnt) { const D = VEHM.veh[k], N = vCnt[k]; VM[k] = [];
  for (const p of D.parts) {
    if(upgrade.cars[k]){
      const mesh=new T.InstancedMesh(upgradeGeometry(p),upgradeMaterial(p),N);
      mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.castShadow=p.cat!=='glass';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      if(/^(hd|tail)[LR]$/.test(p.cat)){
        mesh.material=new T.MeshBasicMaterial({map:mesh.material.map,side:T.DoubleSide});
        mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(N*3),3);
        mesh.instanceColor.setUsage(T.DynamicDrawUsage);scene.add(mesh);
        VM[k].push({r:p.cat,m:mesh,i:0});continue;
      }
      const distant=new T.InstancedMesh(trafficLOD(mesh.geometry),mesh.material,N);
      distant.frustumCulled=false;distant.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(mesh,distant);VM[k].push({r:'passenger',m:mesh,lod:'near',i:0},{r:'passenger',m:distant,lod:'far',i:0});continue;
    }
    const r = p.r, g = vGeo(p); let mat;
    if (r === 'body') mat = k === 'taxi' ? vPaintMat(vTex(p.t)) : new T.MeshStandardMaterial({ map: vTex(p.t), roughness: 0.5, metalness: 0.25 });
    else if (r === 'glass') mat = vGlass; else if (r === 'static') mat = vStatic;
    else if (r === 'decal') mat = new T.MeshStandardMaterial({ map: vTex(p.t), alphaTest: 0.35, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }); else mat = sedanFlip(k)&&/^(hd|tail)/.test(r)?sedanLamp:vLamp;
    const m = new T.InstancedMesh(g, mat, N); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = r === 'body'; m.receiveShadow = r === 'body';
    if (r === 'body' && k === 'taxi') { m.paint = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); m.paint.setUsage(T.DynamicDrawUsage); g.setAttribute('aPaint', m.paint); }
    if (mat === vLamp || mat===sedanLamp) { m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(N * 3), 3); m.instanceColor.setUsage(T.DynamicDrawUsage); }
    scene.add(m); VM[k].push({ r:sedanFlip(k)?reverseOptics[r]||r:r, m, i: 0 }); } }
// Far traffic retains its silhouette and UV seams with fewer body triangles.
function trafficLOD(src){
  const p=src.attributes.position,n=src.attributes.normal,uv=src.attributes.uv,idx=src.index.array;
  const ids=new Map(),remap=new Uint32Array(p.count),xyz=[],norm=[],tex=[],tri=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=uv.getX(i),v=uv.getY(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
    const key=[x,y,z].map(f=>Math.round(f*5)).concat(Math.round(nx*2),Math.round(ny*2),Math.round(nz*2),Math.round(u*20),Math.round(v*20)).join(',');
    let j=ids.get(key);if(j===undefined){j=xyz.length/3;ids.set(key,j);xyz.push(x,y,z);norm.push(nx,ny,nz);tex.push(u,v);}remap[i]=j;
  }
  for(let i=0;i<idx.length;i+=3){const a=remap[idx[i]],b=remap[idx[i+1]],c=remap[idx[i+2]];if(a!==b&&b!==c&&a!==c)tri.push(a,b,c);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setIndex(tri);return g;
}
for(const parts of Object.values(VM)){
  const bodyPart=parts.find(p=>p.r==='body');if(!bodyPart)continue;
  const old=bodyPart.m,g=trafficLOD(old.geometry),m=new T.InstancedMesh(g,old.material,old.count);
  if(old.paint){m.paint=new T.InstancedBufferAttribute(new Float32Array(old.count*3),3);g.setAttribute('aPaint',m.paint);}
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.receiveShadow=true;scene.add(m);
  bodyPart.lod='near';parts.push({r:'body',lod:'far',m,i:0});
}

/* v3.4 racers in every traffic car: one instanced driver (helmet, suit, arms on the wheel) per vehicle type, seated where the cab is */
const DRVM = {}, drvM = new T.Matrix4();
{ const mergeColored = parts => { const P = [], N = [], C = [], I = []; let o = 0;
    for (const [geo, col, mat] of parts) { const gg = geo.clone().applyMatrix4(mat), p = gg.attributes.position, n = gg.attributes.normal, cc = new T.Color(col);
      for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); C.push(cc.r, cc.g, cc.b); }
      for (let i = 0; i < gg.index.count; i++) I.push(gg.index.getX(i) + o); o += p.count; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; };
  const MT = (x, y, z, rx = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, 0, 0)), new T.Vector3(1, 1, 1));
  const POS = { taxi: [-0.4, 1.0, -0.25, 0xffc400], police_sedan: [-0.42, 1.05, -0.2, 0x1d4fd6], ambulance: [0.5, 1.5, 1.55, 0xf2f2f2], citybus: [0.62, 1.75, 4.0, 0xd8202a], school_bus: [0.7, 1.85, 3.7, 0xffc400], fire_truck: [0.6, 2.0, 2.9, 0xd8202a], garbage_truck: [0.55, 1.85, 3.2, 0x22b573], towtruck: [0.5, 1.85, 2.7, 0xff7a1a], postvan: [0.45, 1.6, 1.15, 0x1f5fbf], rdservtruck: [0.45, 1.85, 0.9, 0xffc400] };
  const dMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  for (const k in vCnt) { const P = POS[k]; if (!P) continue;
    const geo = mergeColored([[new T.SphereGeometry(0.135, 12, 8), P[3], MT(0, 0, 0)], [new T.BoxGeometry(0.2, 0.05, 0.06), 0x0a0d12, MT(0, 0, 0.105)], [new T.BoxGeometry(0.38, 0.46, 0.22), 0x1a1d24, MT(0, -0.37, -0.07)], [new T.BoxGeometry(0.07, 0.07, 0.44), 0x1a1d24, MT(-0.2, -0.33, 0.12, 0.35)], [new T.BoxGeometry(0.07, 0.07, 0.44), 0x1a1d24, MT(0.2, -0.33, 0.12, 0.35)], [new T.BoxGeometry(0.09, 0.09, 0.09), 0x0e0f12, MT(-0.16, -0.46, 0.34)], [new T.BoxGeometry(0.09, 0.09, 0.09), 0x0e0f12, MT(0.16, -0.46, 0.34)]]);
    const off = new T.Matrix4().makeTranslation(P[0], P[1], P[2]); if (sedanFlip(k)) off.multiply(new T.Matrix4().makeRotationY(Math.PI));
    const m = new T.InstancedMesh(geo, dMat, vCnt[k]); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; scene.add(m); DRVM[k] = { m, off, geo, mat: dMat, i: 0 }; } }

const vCol = (m, n, r, g = r, b = r) => { const a = m.instanceColor.array; a[n * 3] = r; a[n * 3 + 1] = g; a[n * 3 + 2] = b; };
function behindTower(cameraPos, car, dx, dz, dist2) {
  if (dist2 < 10000) return false;
  for (const tower of superSpecs) {
    const t = ((tower.x-cameraPos.x)*dx + (tower.z-cameraPos.z)*dz)/dist2;
    if (t <= 0 || t >= .96) continue;
    const y = cameraPos.y + (car.y+2-cameraPos.y)*t;
    if (cameraPos.y >= .4 && car.y >= -.1 && y < 21 && Math.abs(cameraPos.x+t*dx-tower.x)<10*tower.fx && Math.abs(cameraPos.z+t*dz-tower.z)<10*tower.fz) return true;
  }
  return false;
}
function carDraw() {   // draws only cars within 240 m; every light is driven by what the AI is doing (headlights at night/rain, brake lights, turn signals, hazards when hit, flashing bars on emergency vehicles)
  const trafficRange=Math.min(camera.far,240+crowdD*160);
  const direction=camera.getWorldDirection(new T.Vector3());
  const cp = camera.position, blink = (simT * 3.2) % 2 < 1, hOn = autoHeadlights(), dayB = 0.6 - night * 0.3;
  for (const k in VM) for (const q of VM[k]) q.i = 0;
  for (const k in DRVM) DRVM[k].i = 0;
  for (const c of cars) {
    if(c.parked||c.wreck)continue;const dx = c.x - cp.x, dz = c.z - cp.z; if (dx * dx + dz * dz > trafficRange*trafficRange || dx*direction.x+dz*direction.z < -32 || behindTower(cp,c,dx,dz,dx*dx+dz*dz)) continue;
    pq.setFromAxisAngle(Y,c.yaw+(sedanFlip(c.m)?Math.PI:0)); tm.compose(pv.set(c.x, c.y, c.z), pq, one);   // car, taxi and cop models face backwards: spin 180 deg (visual only)
    const sg = c.stun > 0 ? 2 : c.tn || c.changing ? c.sg : 0, brk = c.brk || c.stun > 0;
    { const dm = DRVM[c.m]; if (dm && dx * dx + dz * dz <= 8100) dm.m.setMatrixAt(dm.i++, drvM.multiplyMatrices(tm, dm.off)); }
    for (const q of VM[c.m]) { const r = q.r; if(q.lod && ((dx*dx+dz*dz>8100)!==(q.lod==='far')))continue; if (r === 'decal' && c.m === 'taxi' && !c.yel) continue;
      const n = q.i++, m = q.m; m.setMatrixAt(n, tm);
      if (r === 'body') { if (m.paint) m.paint.setXYZ(n, c.pr, c.pg, c.pb); }
      else if (r === 'hdL' || r === 'hdR') { const s = r === 'hdL' ? (sg === -1 || sg === 2) : (sg === 1 || sg === 2); if (s && blink) vCol(m, n, 3, 1.4, 0.2); else vCol(m, n, hOn ? 2.2 : dayB); }   // headlamp lens turns amber while that side signals
      else if (r === 'tailL' || r === 'tailR') { const s = r === 'tailL' ? (sg === -1 || sg === 2) : (sg === 1 || sg === 2); if (s && blink) vCol(m, n, 3, 1.1, 0.08); else if (brk) vCol(m, n, 3, 0.1, 0.1); else if (hOn) vCol(m, n, 1.1, 0.15, 0.15); else vCol(m, n, dayB, dayB * 0.5, dayB * 0.5); }   // amber rear lens: red when braking, amber when signalling
      else if (r === 'tail') vCol(m, n, brk ? 4 : hOn ? 1.2 : 0.24, 0.03, 0.015);
      else if (r === 'indL') vCol(m, n, (sg === -1 || sg === 2) && blink ? 3 : dayB);
      else if (r === 'indR') vCol(m, n, (sg === 1 || sg === 2) && blink ? 3 : dayB);
      else if (r === 'emR') vCol(m, n, ((simT * 6 + n) % 2 < 1) ? 3 : 0.25);
      else if (r === 'emB') vCol(m, n, ((simT * 6 + n) % 2 < 1) ? 0.25 : 3); }
  }
  for (const k in DRVM) { const d = DRVM[k]; d.m.count = d.i; d.m.visible = d.i > 0; d.m.instanceMatrix.needsUpdate = true; }
  for (const k in VM) for (const q of VM[k]) { const m = q.m; m.count = q.i; if (q.i) requestTrafficTexture(m.material.map); m.visible = q.i > 0; m.instanceMatrix.needsUpdate = true; if (m.paint) m.paint.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
const peds = [];
for (let i = 0; i < 1440; i++) {
  const p = { cx: (((rnd() * N) | 0) - CENTER) * P, cz: (((rnd() * N) | 0) - CENTER) * P, t: rnd() * 200, dir: rnd() < .5 ? 1 : -1, v: 1.1 + rnd() * 0.7, ph: rnd() * 6, col: new T.Color().setHSL(rnd(), 0.5, 0.45), h: 0.92 + rnd() * 0.16, skin: new T.Color([0xf1c9a5, 0xe0b08a, 0xc68642, 0x8d5524, 0x5c3a21][(rnd() * 5) | 0]), pant: new T.Color([0x23262e, 0x2f3e5c, 0x4a4f58, 0x6b5a45, 0x1d2a44][(rnd() * 5) | 0]), pz: 0, mv: 1, x: 0, z: 0, yaw: 0, init: false };
  const block=bases[(rnd()*bases.length)|0].elements;
  p.cx=block[12];p.cz=block[14];p.floor=.30;
  p.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); world.createCollider(RAPIER.ColliderDesc.cylinder(0.9, 0.25).setTranslation(0, 0.9, 0).setSensor(true), p.body); p.body.setEnabled(false); p.on=false; peds.push(p);
}
cafePlazas.forEach((plaza,j)=>{for(let k=0;k<3&&j*3+k<peds.length;k++){const p=peds[j*3+k];p.plaza=plaza;p.floor=.275;p.t=k*12+j;p.cx=plaza.x;p.cz=plaza.z;}});
// Use a portion of the existing crowd for the quays, terminal, stadium forecourt and market aisles.
const promenades=[
  {x:-1043,z:245,w:5,d:49,y:.9,n:7},
  {x:260,z:1213,w:132,d:5,y:.05,n:18},
  {x:990,z:146,w:88,d:12,y:.05,n:22},
  {x:2*P,z:-2*P,w:43,d:17,y:.3,n:12}
];
let walkerIndex=peds.length;
for(const route of promenades)for(let i=0;i<route.n;i++){
  const p=peds[--walkerIndex];
  p.cx=route.x;p.cz=route.z;p.floor=route.y;p.route=route;
  p.t=(i+.37)*2*(route.w+route.d)/route.n;
}
function pedStep(dt) {
  const pt = body.translation(), pl = body.linvel(), ps = Math.hypot(pl.x, pl.z);
  for (const p of peds) {
    const cx = pt.x - p.x, cz = pt.z - p.z, wary = cx * cx + cz * cz < 100 && ps > 4;   // a moving car within 10 m: stop and watch it go by
    if (p.pz > 0) p.pz -= dt; else if (Math.random() < dt * 0.03) p.pz = 2 + Math.random() * 5;   // occasional idle pauses
    p.mv += ((p.pz > 0 || wary ? 0 : 1) - p.mv) * Math.min(1, dt * 5);
    p.t += p.dir * p.v * p.mv * dt;
    let x,z;
    if(p.plaza){
      const radius=p.plaza.r*.61;x=Math.cos(p.t/radius)*radius;z=Math.sin(p.t/radius)*radius;
    }else{
      const w=p.route?.w??50,d=p.route?.d??50,length=2*(w+d);
      const u=((p.t%length)+length)%length;
      if(u<w){x=u-w/2;z=-d/2;}
      else if(u<w+d){x=w/2;z=u-w-d/2;}
      else if(u<2*w+d){x=w/2-(u-w-d);z=d/2;}
      else{x=-w/2;z=d/2-(u-2*w-d);}
    }
    const nx=p.cx+x,nz=p.cz+z,mx=nx-p.x,mz=nz-p.z;
    if (p.init && mx*mx+mz*mz>1e-8) {
      p.yaw=Math.atan2(mx,mz);
      p.ph=(p.ph+Math.hypot(mx,mz)*Math.PI/(.66*p.h))%(2*Math.PI);
    }
    if (wary) { let dy = Math.atan2(cx, cz) - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 6); }
    p.init = true; p.x = nx; p.z = nz; if (p.on !== false) p.body.setNextKinematicTranslation({ x: nx, y: p.floor, z: nz });
  }
}
const crowdBatches = upgrade.people.map((part, type) => {
  const g = upgradeGeometry(part);
  const vertices = g.attributes.position;
  // The FBX contains posed meshes. Bring each sole to its own contact plane
  // and move each ankle under its hip before applying the new walk cycle.
  for (const sign of [-1, 1]) {
    let floor = Infinity, sumZ = 0, count = 0;
    for (let j=0;j<vertices.count;j++) {
      if (vertices.getX(j)*sign < 0) continue;
      floor = Math.min(floor,vertices.getY(j));
    }
    for (let j=0;j<vertices.count;j++) {
      if (vertices.getX(j)*sign >= 0 && vertices.getY(j)<floor+.14) { sumZ+=vertices.getZ(j); count++; }
    }
    for (let j=0;j<vertices.count;j++) {
      if(vertices.getX(j)*sign<0) continue;
      const weight=1-T.MathUtils.smoothstep(vertices.getY(j),.13,.84);
      vertices.setXYZ(j,vertices.getX(j),vertices.getY(j)-floor*weight,vertices.getZ(j)-weight*sumZ/Math.max(1,count));
    }
  }
  g.computeVertexNormals();
  const count=Math.ceil(peds.length/upgrade.people.length);
  const gait=new T.InstancedBufferAttribute(new Float32Array(count*4),4);
  gait.setUsage(T.DynamicDrawUsage);g.setAttribute('aGait',gait);
  const mat=new T.MeshStandardMaterial({roughness:.84,side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 aGait; varying vec3 clothPoint; varying vec2 outfit;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      clothPoint=position;outfit=aGait.zw;
      float side=smoothstep(-.025,.025,position.x)*2.-1.;
      float angle=aGait.x+(side<0.?3.14159265:0.);
      float leg=1.-smoothstep(.13,.91,position.y);
      float arm=smoothstep(.14,.27,abs(position.x))*smoothstep(.68,.91,position.y)*(1.-smoothstep(1.12,1.49,position.y));
      float lift=pow(max(0.,cos(angle)),1.5)*.16;
      transformed.z+=aGait.y*sin(angle)*(.33*leg-.23*arm);
      transformed.y+=aGait.y*(lift*leg+.018*(1.-leg)*(1.-cos(2.*angle)));
    `);
    shader.fragmentShader='varying vec3 clothPoint; varying vec2 outfit;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float y=clothPoint.y;
      vec3 shirt=diffuseColor.rgb;
      vec3 skin=mix(vec3(.18,.073,.038),vec3(.82,.53,.34),outfit.x);
      float stripe=sin(y*91.+outfit.y*7.);
      float weave=sin(clothPoint.x*132.)*sin(y*168.)/(1.+fwidth(y)*180.);
      shirt*=1.+.07*weave+(outfit.y>.55?.21:0.)*smoothstep(.15,.85,stripe)/(1.+fwidth(y)*105.);
      vec3 denim=mix(vec3(.026,.044,.073),vec3(.13,.105,.083),outfit.y)*(1.+.09*weave);
      vec3 pigment=mix(denim,shirt,smoothstep(.82,.87,y));
      pigment=mix(pigment,skin,max(smoothstep(1.42,1.49,y),step(.23,abs(clothPoint.x))*(1.-smoothstep(.91,1.01,y))*step(.68,y)));
      pigment=mix(pigment,vec3(.034,.022,.016),smoothstep(1.62,1.68,y));
      diffuseColor.rgb=mix(vec3(.025,.025,.028),pigment,smoothstep(.075,.12,y));
    `);
  };
  const mesh=new T.InstancedMesh(g,mat,count);mesh.count=0;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.receiveShadow=true;scene.add(mesh);
  // Allocate the instance colours before Three compiles this material.
  mesh.setColorAt(0,new T.Color(1,1,1));
  return {mesh,gait};
});
const pedestrianScale=new T.Vector3();
function pedDraw(){
  crowdBatches.forEach(b=>b.mesh.count=0);
  const range=Math.min(camera.far,185);
  for(let i=0;i<peds.length;i++){
    const p=peds[i],dx=p.x-camera.position.x,dz=p.z-camera.position.z;
    if(!p.init||dx*dx+dz*dz>range*range)continue;
    const {mesh,gait}=crowdBatches[i%crowdBatches.length],slot=mesh.count++;
    pq.setFromAxisAngle(Y,p.yaw);pedestrianScale.setScalar(p.h);
    mesh.setMatrixAt(slot,tm.compose(pv.set(p.x,p.floor,p.z),pq,pedestrianScale));
    mesh.setColorAt(slot,p.col);
    gait.setXYZW(slot,p.ph,p.mv,(i*47%101)/100,(i*71%103)/102);
  }
  for(const {mesh,gait} of crowdBatches){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;gait.needsUpdate=true;}
}

const mmc = $('mm').getContext('2d'), worldMapCanvas = $('worldMap'), worldMapCtx = worldMapCanvas.getContext('2d'), pauseMapCanvas = $('pauseMap'), pauseMapCtx = pauseMapCanvas.getContext('2d'); let mmT = 0;
const roadBounds = ROAD_NETWORK.reduce((bounds, road) => {
  for (const p of road.centers) {
    bounds.minX = Math.min(bounds.minX, p.x); bounds.maxX = Math.max(bounds.maxX, p.x);
    bounds.minZ = Math.min(bounds.minZ, p.z); bounds.maxZ = Math.max(bounds.maxZ, p.z);
  }
  return bounds;
}, { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });
