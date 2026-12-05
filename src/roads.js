await stage(50, 'Building circuit, grandstands & crowds');
/* ================= RACING VENUE ================= */
const TEAM = [0xff3b47, 0x2f7bff, 0xffc21a, 0x22b573, 0xe9e9ef, 0xff7a1a], PL = [];
const rbox = (w, h, d, r = 0.03) => { const s = new T.Shape(), x = w / 2 - r, y = h / 2 - r; s.moveTo(-x, -h / 2); s.lineTo(x, -h / 2); s.absarc(x, -y, r, -Math.PI / 2, 0); s.lineTo(w / 2, y); s.absarc(x, y, r, 0, Math.PI / 2); s.lineTo(-x, h / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -y); s.absarc(-x, -y, r, Math.PI, 1.5 * Math.PI); return new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r * 0.4, bevelThickness: r * 0.4, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -d / 2); };
const solid = (g, mat, x, y, z) => { const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
const flat = (w, d, mat, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; };
const polyM = o => new T.MeshStandardMaterial({ roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, ...o });
const wbasic = o => new T.MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, ...o });
function addRoad(id, points, width, options = {}) {
  const control = points.map(p => new T.Vector3(p[0], p[1], p[2]));
  const closed = Boolean(options.closed);
  const curve = control.length === 2 && !closed ? new T.LineCurve3(control[0], control[1]) : new T.CatmullRomCurve3(control, closed, 'centripetal');
  const length = curve.getLength(), sampleCount = options.samples || Math.max(2, Math.ceil(length / 16));
  const centers = [], sides = [], banks = [];
  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount, center = curve.getPointAt(t);
    if (options.conform) center.y = terrainHeight(center.x, center.z) + (options.raise || 0.14);
    if (options.heightAt) center.y = options.heightAt(t, center, center.y);
    const tangent = curve.getTangentAt(t).normalize(), horizontal = new T.Vector3(tangent.z, 0, -tangent.x).normalize();
    const bank = typeof options.bank === 'function' ? options.bank(t) : (options.bank || 0);
    if (options.conform && bank) center.y += Math.abs(Math.sin(bank)) * width / 2;
    centers.push(center); sides.push(horizontal); banks.push(bank);
  }
  const upAxis = new T.Vector3(0, 1, 0), positions = [], uvs = [], indices = [];
  const cuts = options.cut, cutAt = cuts && (i => { const dm = (i + 0.5) / sampleCount * length; for (let k = 0; k < cuts.length; k++) if (dm > cuts[k][0] && dm < cuts[k][1]) return true; return false; });
  for (let i = 0; i <= sampleCount; i++) {
    const before = centers[Math.max(0, i - 1)], after = centers[Math.min(sampleCount, i + 1)];
    const tangent = after.clone().sub(before).normalize(), side = sides[i], up = new T.Vector3().crossVectors(tangent, side).normalize();
    const angle = banks[i], bankedSide = side.clone().multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
    for (const edge of [-1, 1]) {
      const p = centers[i].clone().addScaledVector(bankedSide, edge * width / 2);
      positions.push(p.x, p.y, p.z); uvs.push(i / sampleCount * length / 46, (edge + 1) / 2);
    }
    if (i < sampleCount && !(cutAt && cutAt(i))) { const n = i * 2; indices.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const finish = id === 'circuit-loop' ? 'circuit'
    : (id === 'city-boulevard' || id === 'city-crescent') ? 'avenue'
    : id.startsWith('city-') ? 'city' : id.startsWith('hwy-') ? 'highway' : 'country';
  const surface = options.material && options.material !== roadSurfaceMat ? options.material : surfaceMaterials[finish];
  surface.map = roadFinishes[finish];
  const mesh = new T.Mesh(geometry, surface);
  // Sub-centimetre separation keeps the crossing's asphalt stable under either camera angle.
  if(id.startsWith('city-north-'))mesh.position.y=.006;
  mesh.receiveShadow = true; mesh.castShadow = false; scene.add(mesh);
  // The tyre rays hit the same continuous, banked triangles that are drawn.
  // This also preserves intersection cut-outs and the exact height of bridge decks.
  world.createCollider(RAPIER.ColliderDesc.trimesh(geometry.attributes.position.array,
    Uint32Array.from(indices)).setFriction(.95));
  const colliderSegments = options.collisionSegments || sampleCount;
  const segs = [];
  if (cutAt) { let s0 = -1; for (let i = 0; i < sampleCount; i++) { const k = cutAt(i); if (!k && s0 < 0) s0 = i; if (s0 >= 0 && (k || i === sampleCount - 1)) { segs.push([s0, k ? i : sampleCount]); s0 = -1; } } }
  else for (let i = 0; i < colliderSegments; i++) segs.push([Math.floor(i / colliderSegments * sampleCount), Math.min(sampleCount, Math.ceil((i + 1) / colliderSegments * sampleCount))]);
  if(options.guardrails) for (const [a, b] of segs) {
    const delta = centers[b].clone().sub(centers[a]), horizontalLength = Math.hypot(delta.x, delta.z), segmentLength = delta.length();
    const yaw = Math.atan2(delta.x, delta.z), pitch = -Math.atan2(delta.y, horizontalLength), bank = (banks[a] + banks[b]) / 2;
    const rotation = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, bank, 'YXZ')), center = centers[a].clone().add(centers[b]).multiplyScalar(0.5);
    center.y -= 0.04;
    if (options.guardrails) for (const side of [-1, 1]) {
      const lateral = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(side * (width / 2 - 0.15));
      const railCenter = center.clone().add(lateral); railCenter.y += 0.55;
      const rail = solid(rbox(0.2, 0.85, segmentLength + 0.12, 0.05), options.railMaterial || new T.MeshStandardMaterial({ color: 0xabb3bb, metalness: 0.65, roughness: 0.36 }), railCenter.x, railCenter.y, railCenter.z);
      rail.quaternion.copy(rotation);
      world.createCollider(RAPIER.ColliderDesc.cuboid(0.1, 0.42, segmentLength / 2 + 0.06)
        .setTranslation(railCenter.x, railCenter.y, railCenter.z)
        .setRotation({ x: rotation.x, y: rotation.y, z: rotation.z, w: rotation.w }).setFriction(0.7));
    }
  }
  const road = { id, curve, length, width, closed, centers, sides, banks, lanes: options.lanes || [-width * 0.22, width * 0.22], mesh };
  ROAD_NETWORK.push(road); roadById.set(id, road); return road;
}
function sampleRoad(road, distance, laneOffset = 0) {
  if (road.closed) distance = ((distance % road.length) + road.length) % road.length;
  else distance = clamp(distance, 0, road.length);
  const f = distance / road.length * (road.centers.length - 1), i = Math.min(road.centers.length - 2, Math.floor(f)), t = f - i;
  const a=road.centers[i], b=road.centers[i+1], dx=b.x-a.x, dy=b.y-a.y, dz=b.z-a.z;
  const left=road.sides[i],right=road.sides[i+1];
  const bank=lerp(road.banks[i],road.banks[i+1],t);
  const sx=lerp(left.x,right.x,t)*Math.cos(bank), sy=Math.sin(bank), sz=lerp(left.z,right.z,t)*Math.cos(bank);
  const offset=laneOffset/(Math.hypot(sx,sy,sz)||1);
  return {x:a.x+dx*t+sx*offset,y:a.y+dy*t+sy*offset,z:a.z+dz*t+sz*offset,yaw:Math.atan2(dx,dz),grade:dy/Math.max(.01,Math.hypot(dx,dz))};
}
// Index continuous segments so road shoulders, grades and bridges can be queried
// accurately between samples. Height separates overlapping decks.
const roadCells = new Map();
let indexedRoads = 0;
function nearestRoad(x, z, y) {
  const cell = 64;
  while (indexedRoads < ROAD_NETWORK.length) {
    const road = ROAD_NETWORK[indexedRoads++];
    for (let i = 1; i < road.centers.length; i++) {
      const a = road.centers[i-1], b = road.centers[i], pad = road.width / 2 + 8;
      const entry = {road, i, a, b};
      for (let u=Math.floor((Math.min(a.x,b.x)-pad)/cell); u<=Math.floor((Math.max(a.x,b.x)+pad)/cell); u++)
        for (let v=Math.floor((Math.min(a.z,b.z)-pad)/cell); v<=Math.floor((Math.max(a.z,b.z)+pad)/cell); v++) {
          const key = u*8192+v;
          if (!roadCells.has(key)) roadCells.set(key, []);
          roadCells.get(key).push(entry);
        }
    }
  }
  let nearest=null, best=Infinity;
  const entries=roadCells.get(Math.floor(x/cell)*8192+Math.floor(z/cell)) || [];
  for (const {road,i,a,b} of entries) {
    const dx=b.x-a.x, dz=b.z-a.z, len2=dx*dx+dz*dz || 1;
    const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/len2,0,1);
    const distance2=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
    if(distance2>(road.width/2+8)**2) continue;
    const height=lerp(a.y,b.y,t);
    const cost=distance2+(Number.isFinite(y)?(height-y)**2:0);
    if(cost>=best)continue;
    best=cost;
    nearest={road,index:i-1,distance:Math.sqrt(distance2),height,grade:(b.y-a.y)/Math.sqrt(len2),yaw:Math.atan2(dx,dz)};
  }
  return nearest;
}
const offsetMat = f => { const m = roadSurfaceMat.clone(); m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = f; return m; };
const mkWhite = new T.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 }), mkYellow = new T.MeshStandardMaterial({ color: 0xe8b92e, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7 });
/* lane markings for any road in the network: double-yellow centre, dashed lane dividers, edge lines with a shoulder (follows pitch + banking) */
function markRoad(road, skip = () => false) {
  const c = road.centers, n = c.length, hw = road.width / 2, W = [], Yl = [], q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3();
  for (let i = 0; i < n - 1; i++) {
    const a = c[i], b = c[i + 1], dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, hl = Math.hypot(dx, dz), L = Math.hypot(hl, dy) || 1, yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, hl), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2 + 0.04, mz = (a.z + b.z) / 2, sd = road.sides[i], bk = road.banks[i] || 0, cb = Math.cos(bk), sb = Math.sin(bk);
    if (skip(mx, mz)) continue;
    const put = (arr, o, len) => arr.push(new T.Matrix4().compose(p.set(mx + sd.x * o * cb, my + o * sb, mz + sd.z * o * cb), q.setFromEuler(e.set(pitch, yaw, bk, 'YXZ')), s.set(1, 1, len)));
    for (const o of [-0.22, 0.22]) put(Yl, o, L + 0.1);
    if (i % 2 === 0) for (const k of [-0.5, 0.5]) put(W, hw * k, L * 0.6);
    for (const sg of [-1, 1]) put(W, sg * (hw - 1.7), L + 0.1);
  }
  const g = new T.PlaneGeometry(0.2, 1).rotateX(-Math.PI / 2);
  [[W, mkWhite], [Yl, mkYellow]].forEach(([a, m]) => { if (a.length) { const im = inst(g, m, a, null, false); im.frustumCulled = false; im.castShadow = false; } });
}
const cityRoadsX = [], cityRoadsZ = [];
const cityRingLimit = coordinate => {
  const cornerOffset = Math.max(0, Math.abs(coordinate) - 650);
  return 650 + Math.sqrt(Math.max(0, 150 * 150 - cornerOffset * cornerOffset));
};
const cityGridHeight = (axis, limit) => (t, point, terrainY) => {
  const edgeDistance = axis === 0
    ? Math.min(point.z + limit, limit - point.z)
    : Math.min(point.x + limit, limit - point.x);
  const connectorDistance = Math.min(
    Math.max(0, cbDist(point.x, point.z) - CB_W / 2),
    Math.max(0, civicDistance(point.x, point.z) - 8.5),
    Math.max(0, edgeDistance)
  );
  return lerp(0.17, terrainY, smoothStep(0, 48, connectorDistance));
};
for (let i = 0; i < RL.length; i++) {
  const limitX = cityRingLimit(RL[i]), limitZ = cityRingLimit(RL[i]);
  cityRoadsX.push(addRoad('city-east-' + i, [[RL[i], 0, -limitX], [RL[i], 0, limitX]], 20, { conform: true, heightAt: cityGridHeight(0, limitX), lanes: [-4.5, 4.5], ...cityCut(0, RL[i]) }));
  cityRoadsZ.push(addRoad('city-north-' + i, [[-limitZ, 0, RL[i]], [limitZ, 0, RL[i]]], 20, { conform: true, heightAt: cityGridHeight(1, limitZ), lanes: [-4.5, 4.5], ...cityCut(1, RL[i]) }));
}
const cityBoulevard = addRoad('city-boulevard', CB_PTS.map(p => [p.x, 0.17, p.z]), CB_W, { closed: true, samples: 520, collisionSegments: 520, lanes: [-CB_W / 4, CB_W / 4], material: offsetMat(-3) });
const civicRoad=addRoad('city-crescent',civicPath,17,{closed:true,samples:210,collisionSegments:130,material:offsetMat(-5)});
markRoad(civicRoad,(x,z)=>inGridStrip(x,z,12));
{
  const benches=[],feet=[],pots=[],shrubs=[],chairs=[],tables=[],shades=[],shaftColors=[],shafts=[],bands=[],awnings=[];
  const bronze=new T.MeshStandardMaterial({color:0x96704b,metalness:.5,roughness:.42});
  const paving=new T.MeshStandardMaterial({color:0xb8ad98,roughness:.83});
  const sidewalk=(x,z,r)=>{const pad=new T.Mesh(new T.CylinderGeometry(r,r,.23,40),paving);pad.position.set(x,.16,z);pad.receiveShadow=true;scene.add(pad);world.createCollider(RAPIER.ColliderDesc.cylinder(.12,r).setTranslation(x,.16,z));};
  civicLots.forEach(([cx,cz],i)=>{
    for(const ox of [-15,15])for(const oz of [-15,15]){
      const x=cx+ox,z=cz+oz,d=civicDistance(x,z);
      if(d<20||inGridStrip(x,z,17)||cbDist(x,z)<23)continue;
      const r=Math.min(11,d-10);sidewalk(x,z,r);
      const phase=i+(ox>0?1:0)+(oz>0?2:0);
      if(phase%4===0){
        const h=42+((phase*37)%95),rx=6.4,rz=8.1;
        shafts.push(M4(x,h/2+.29,z,rx,h,rz,phase*.37));shaftColors.push(new T.Color().setHSL(.52+(phase%5)*.014,.19,.48));
        for(let y=4;y<h;y+=8)bands.push(M4(x,y+.29,z,rx+.16,.17,rz+.16,phase*.37));
        bands.push(M4(x,h+.32,z,rx+.22,.5,rz+.22,phase*.37));world.createCollider(RAPIER.ColliderDesc.cylinder(h/2,6.8).setTranslation(x,h/2+.29,z));
        awnings.push(M4(x,.29+3.7,z,rx+1,.24,rz+1,phase*.37));
      }else{
        cafePlazas.push({x,z,r});
        for(const sign of [-1,1]){const bx=x+sign*(r-2),bz=z+sign*1.5;
          benches.push(M4(bx,.79,bz,.72,.13,2.5));benches.push(M4(bx+sign*.29,1.08,bz,.12,.56,2.5));
          for(const q of [-.87,.87])feet.push(M4(bx,.52,bz+q,.48,.46,.11));
          pots.push(M4(x+sign*2.8,.61,z+3.2,1.05,.68,1.05));shrubs.push(M4(x+sign*2.8,1.28,z+3.2,1.05,.82,1.04));}
        tables.push(M4(x,1.04,z,1.4,.13,1.4));feet.push(M4(x,.67,z,.15,.78,.15));feet.push(M4(x,1.86,z,.07,3.14,.07));
        shades.push(M4(x,3.31,z,2.25,.62,2.25,phase*.3));
        for(let j=0;j<3;j++){const a=j*2.094;chairs.push(M4(x+1.22*Math.cos(a),.56,z+1.22*Math.sin(a),.5,.54,.55,a));}
      }
    }
  });
  const oval=new T.CylinderGeometry(1,1,1,24);const wall=oval.clone();
  for(let i=0;i<wall.attributes.uv.count;i++){const uv=wall.attributes.uv;uv.setXY(i,uv.getX(i)*7,uv.getY(i)*12);}
  const box=new T.BoxGeometry(1,1,1),wood=new T.MeshStandardMaterial({color:0xa6774d,roughness:.73}),metal=new T.MeshStandardMaterial({color:0x344142,metalness:.58}),plant=new T.MeshStandardMaterial({color:0x507348});
  for(const [geo,mat,arr,col] of [[wall,winMat2,shafts,shaftColors],[oval,bronze,bands],[oval,bronze,awnings],[box,wood,benches],[box,metal,feet],[oval,paving,pots],[new T.IcosahedronGeometry(1,1),plant,shrubs],[oval,wood,tables],[box,metal,chairs],[new T.ConeGeometry(1,1,8),new T.MeshStandardMaterial({color:0xb64e37}),shades]])if(arr.length)inst(geo,mat,arr,col||null);
}

markRoad(cityBoulevard, (x, z) => inGridStrip(x, z, 11.5));   // markings pause at every junction with the street grid
flat(220, 220, polyM({ color: 0x3a3c40 }), VX, 0.03, VZ); flat(220, 50, polyM({ color: 0x3f7a3a, roughness: 1 }), VX, 0.04, VZ - 85);
[-8, 8].forEach(z => flat(190, 0.3, wbasic({ color: 0xf0f0f0 }), VX, 0.05, VZ + z));
{
  const half = TRACK_WIDTH / 2, trackPoints = [];
  for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; trackPoints.push([VX + Math.cos(a) * TRACK_RX, 0, VZ + Math.sin(a) * TRACK_RZ]); }
  const circuit = addRoad('circuit-loop', trackPoints, TRACK_WIDTH, { closed: true, conform: true, lanes: [-5, 5], samples: 240, collisionSegments: 240, bank: t => 0.08 + 0.06 * Math.sin(t * Math.PI * 4) ** 2 });
  // Lay kerbs, white lines and gravel against the same banked cross-sections as the tyres.
  const kerbs=[[],[]], lines=[], barriers=[], gravel=[], gravelUV=[], gravelIdx=[];
  const steps=circuit.centers.length-1, pitch=circuit.length/steps;
  for(let i=0;i<steps;i++){
    const d=(i+.5)*pitch, bank=(circuit.banks[i]+circuit.banks[i+1])*.5;
    for(const side of [-1,1]){
      for(const [batch,offset,w,h] of [[kerbs[i%2],half-.54,1.02,.09],[lines,half-1.15,.15,.016]]){
        const p=sampleRoad(circuit,d,side*offset);
        batch.push(new T.Matrix4().compose(new T.Vector3(p.x,p.y+h*.5+.012,p.z),
          new T.Quaternion().setFromEuler(new T.Euler(0,p.yaw,bank,'YXZ')),new T.Vector3(w,h,pitch+.035)));
      }
    }
    const p=sampleRoad(circuit,d,half+7);
    barriers.push(M4(p.x,.63,p.z,.38,1.22,pitch+.08,p.yaw));
    for(const station of [i,i+1]){
      for(const off of [half,half+7]){
        const q=sampleRoad(circuit,station*pitch,off);
        gravel.push(q.x,off===half?q.y-.02:.04,q.z);gravelUV.push(q.x/3,q.z/3);
      }
    }
    const k=i*4;gravelIdx.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  const slab=new T.BoxGeometry(1,1,1);
  for(const [batch,color] of [[kerbs[0],0xc14c3b],[kerbs[1],0xddd7c8],[lines,0xeae6db],[barriers,0x9a9891]])
    inst(slab,new T.MeshStandardMaterial({color,roughness:.84}),batch,null,false);
  for(const matrix of barriers){
    const p=new T.Vector3(),q=new T.Quaternion(),dims=new T.Vector3();matrix.decompose(p,q,dims);
    world.createCollider(RAPIER.ColliderDesc.cuboid(dims.x/2,dims.y/2,dims.z/2).setTranslation(p.x,p.y,p.z).setRotation(q).setFriction(.62));
  }
  world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(gravel),new Uint32Array(gravelIdx)).setFriction(.78));
  const runoff=new T.BufferGeometry();
  runoff.setAttribute('position',new T.Float32BufferAttribute(gravel,3));runoff.setAttribute('uv',new T.Float32BufferAttribute(gravelUV,2));
  runoff.setIndex(gravelIdx);runoff.computeVertexNormals();const trap=new T.Mesh(runoff,ballastMaterial);trap.receiveShadow=true;scene.add(trap);
  const checker=cvTex(g=>{for(let y=0;y<2;y++)for(let x=0;x<32;x++){g.fillStyle=(x+y)%2?'#dedace':'#282929';g.fillRect(x*8,y*128,8,128);}},1);
  const finish=sampleRoad(circuit,circuit.length*.5);
  const stripe=flat(TRACK_WIDTH,1.45,wbasic({map:checker}),finish.x,finish.y+.028,finish.z);
  stripe.rotation.set(0,finish.yaw,circuit.banks[Math.floor(steps/2)],'YXZ');
  const gantryMat = new T.MeshStandardMaterial({ color: 0x242a34, metalness: 0.65, roughness: 0.35 }), gantry = new T.Group();
  for (const x of [-1, 1]) { const leg = new T.Mesh(new T.BoxGeometry(0.65, 7, 0.65), gantryMat); leg.position.set(x * 13, 3.5, 0); gantry.add(leg); }
  const beam = new T.Mesh(new T.BoxGeometry(27, 0.75, 0.75), gantryMat); beam.position.y = 7; gantry.add(beam);
  const board = new T.Mesh(rbox(10, 1.5, 0.25, 0.12), new T.MeshStandardMaterial({ color: 0x111722, emissive: 0x25354b, emissiveIntensity: 0.8 })); board.position.set(0, 6, 0.55); gantry.add(board);
  gantry.position.set(VX - TRACK_RX, 0, VZ); scene.add(gantry);
}
const portHoists=[];
let airportRadar;
function stepLandmarks(t){
  airportRadar.rotation.y=t*.82;
  for(const [i,hoist] of portHoists.entries()){
    const angle=t*.11+i*2.7;
    hoist.position.x=-1037+11*Math.sin(angle);
    const cableLength=4+12*Math.pow(Math.sin(angle),6);
    hoist.userData.cable.scale.y=cableLength;
    hoist.userData.cable.position.y=-cableLength/2;
    hoist.userData.cargo.position.y=-cableLength-1.35;
  }
}
const airportWindsocks = [], channelBuoys = [];
{ /* ================= ISLAND LANDMARKS: stadium, airport, harbour/industrial ================= */
  const mk = (c, r = 0.85, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), asp = mk(0x2a2b2e, 0.95), conc = mk(0x8d9094, 0.9), whiteL = wbasic({ color: 0xf2f2f2 });
  const qb = (x, y, z, hx, hy, hz, yaw = 0) => world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setFriction(0.6));
  const bx = (x, y, z, w, h, d, mat, col = true) => { const m = solid(new T.BoxGeometry(w, h, d), mat, x, y, z); if (col) fixedBox(x, y, z, w / 2, h / 2, d / 2); return m; };
  // ---- stadium (east of the city) ----
  { const sx = 990, sz = 40, wall = mk(0xdfe3e8, 0.55, 0.15), seat = new T.MeshStandardMaterial({ color: 0x2f5fb0, roughness: 0.8, side: T.DoubleSide });
    solid(new T.CylinderGeometry(66, 66, 20, 56, 1, true), new T.MeshStandardMaterial({ color: 0xdfe3e8, roughness: 0.55, side: T.DoubleSide }), sx, 10, sz);
    solid(new T.CylinderGeometry(64, 36, 17, 56, 1, true), seat, sx, 9, sz);
    solid(new T.TorusGeometry(63, 2.2, 8, 56).rotateX(Math.PI / 2), wall, sx, 20.5, sz);
    const pitch = new T.Mesh(new T.CircleGeometry(35, 40).rotateX(-Math.PI / 2), mk(0x2f8a3a, 1)); pitch.position.set(sx, 0.07, sz); pitch.receiveShadow = true; scene.add(pitch);
    for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2, r = 65; qb(sx + Math.cos(a) * r, 10, sz + Math.sin(a) * r, 7.4, 10, 1.2, -a + Math.PI / 2); }
    for (const a of [0.8, 2.4, 3.9, 5.5]) { const x = sx + Math.cos(a) * 72, z = sz + Math.sin(a) * 72; solid(new T.CylinderGeometry(0.6, 0.9, 44, 8), conc, x, 22, z); qb(x, 22, z, 0.9, 22, 0.9); solid(new T.BoxGeometry(8, 3, 1), new T.MeshBasicMaterial({ color: 0xfff6d8 }), x, 45, z).lookAt(sx, 45, sz); }
    flat(300, 120, asp, sx, 0.05, sz + 130); }
  // ---- airport (south of the city): two runways, terminal, tower, hangars, parked jets ----
  { const dash = []; for (const [rz, x0, x1] of [[1100, -110, 650], [1330, -60, 600]]) { flat(x1 - x0, 40, asp, (x0 + x1) / 2, 0.05, rz); for (let x = x0 + 40; x < x1 - 40; x += 36) dash.push(M4(x, 0.08, rz, 1, 1, 1)); for (let k = -3; k <= 3; k++) for (const e of [x0 + 12, x1 - 12]) dash.push(M4(e, 0.08, rz + k * 4.5, 1, 1, 1, Math.PI / 2)); }
    inst(new T.PlaneGeometry(20, 1.2).rotateX(-Math.PI / 2), whiteL, dash.map((m, i) => m), null, false).castShadow = false;
    flat(40, 240, asp, -60, 0.05, 1215); flat(340, 120, mk(0x4b4d52, 0.95), 290, 0.05, 1215);
    const tg = new T.BoxGeometry(220, 16, 44), tu = tg.attributes.uv; for (let k = 0; k < tu.count; k++) tu.setXY(k, tu.getX(k) * 220 / 8, tu.getY(k) * 16 / 8);
    solid(tg, winMat2, 260, 8, 1185); fixedBox(260, 8, 1185, 110, 8, 22); bx(260, 17, 1185, 232, 2, 54, mk(0xcfd3d8, 0.5, 0.2), false);
    for (const x of [-95, -30, 35, 100]) bx(260 + x, 9, 1220, 4, 18, 4, conc);
    solid(new T.CylinderGeometry(4.5, 5.5, 46, 16), winMat2, 100, 23, 1175); world.createCollider(RAPIER.ColliderDesc.cylinder(23, 5.5).setTranslation(100, 23, 1175)); solid(new T.CylinderGeometry(9, 6, 7, 16), mk(0x0b1218, 0.1, 0.8), 100, 49, 1175);
    for (const x of [360, 430, 500]) { bx(x, 8, 1275, 56, 16, 48, mk(0x9aa1ab, 0.7, 0.3)); }
    airportRadar=new T.Group();airportRadar.position.set(100,54.5,1175);scene.add(airportRadar);
    const antenna=new T.Mesh(new T.BoxGeometry(8,1.15,.48),mk(0x45616b,.64,.28));
    airportRadar.add(antenna);bx(100,53.4,1175,.7,2.1,.7,conc,false);
    const jet = (x, z, yaw, col) => { const g = new T.Group(), body = mk(0xf2f4f7, 0.4, 0.2); const f = new T.Mesh(new T.CylinderGeometry(2.4, 2.4, 36, 14).rotateZ(Math.PI / 2), body); f.position.y = 3.6; g.add(f);
      const n = new T.Mesh(new T.SphereGeometry(2.4, 12, 8), body); n.position.set(18, 3.6, 0); g.add(n); const w = new T.Mesh(new T.BoxGeometry(9, 0.5, 38), mk(col, 0.5, 0.3)); w.position.set(1, 3, 0); w.rotation.y = 0; g.add(w);
      const t = new T.Mesh(new T.BoxGeometry(6, 8, 0.6), mk(col, 0.5)); t.position.set(-16, 8, 0); g.add(t); const tw = new T.Mesh(new T.BoxGeometry(4, 0.4, 14), mk(col, 0.5)); tw.position.set(-16, 4.2, 0); g.add(tw);
      g.position.set(x, 0, z); g.rotation.y = yaw; g.traverse(o => { o.castShadow = true; }); scene.add(g); qb(x, 3.5, z, 19, 3.2, 3, -yaw); qb(x, 3, z, 4, 0.4, 18, -yaw); };
    jet(190, 1250, Math.PI / 2, 0xd62839); jet(255, 1250, Math.PI / 2, 0x1d63d6); jet(320, 1252, Math.PI / 2, 0x22b573); jet(455, 1215, 0, 0xffc21a);
    const sockStripes = cvTex(g => {
      for (let k = 0; k < 5; k++) { g.fillStyle = k % 2 ? '#f3e8ce' : '#e86934'; g.fillRect(0, Math.floor(k * 256 / 5), 256, 52); }
    }, 1);
    const cloth = new T.CylinderGeometry(.20, .67, 4.6, 12, 5, true).translate(0, 2.3, 0).rotateZ(-Math.PI / 2);
    const points = cloth.attributes.position;
    for (let i = 0; i < points.count; i++) points.setY(i, points.getY(i) - .055 * points.getX(i) ** 2);
    cloth.computeVertexNormals();
    const canvas = new T.MeshStandardMaterial({ map: sockStripes, roughness: 1, side: T.DoubleSide });
    for (const [x, z] of [[-18, 1135], [561, 1294]]) {
      const mast = solid(new T.CylinderGeometry(.10, .15, 6, 8), conc, x, 3, z);
      qb(x, 3, z, .15, 3, .15);
      const sock = new T.Mesh(cloth, canvas); sock.position.y = 3; mast.add(sock); airportWindsocks.push(sock);
    }
    const fixtures = [];
    for (const [rz, x0, x1] of [[1100, -110, 650], [1330, -60, 600]]) for (const side of [-1, 1])
      for (let x = x0 + 22; x < x1 - 20; x += 32) fixtures.push(M4(x, .25, rz + side * 20.8));
    inst(new T.CylinderGeometry(.20, .30, .35, 7), mk(0x5b6362), fixtures, null, false);
    inst(new T.SphereGeometry(.17, 7, 4).translate(0, .2, 0), new T.MeshStandardMaterial({ color: 0xfff4ca, emissive: 0xffdda3, emissiveIntensity: .85 }), fixtures, null, false);
  }
  // ---- harbour & industrial yard (west coast) ----
  { const px = -915, pz = 300; flat(210, 250, mk(0x7b7e82, 0.95), px, 0.06, pz);
        const cm = [], cc = [], cols = [0xc0392b, 0x2471a3, 0xd4ac0d, 0x1e8449, 0xe9e9ee, 0xe67e22]; for (const z of [195, 225, 365, 395]) for (let k = 0; k < 6; k++) for (let h = 0; h < 2; h++) { cm.push(M4(px - 30 + k * 12.4, 1.3 + h * 2.7, z, 1, 1, 1)); cc.push(cols[(k * 3 + h + z) % 6 | 0]); }
    const steelSkin=cvTex(g=>{
      g.fillStyle='#e4e2d7';g.fillRect(0,0,256,256);
      for(let x=0;x<256;x+=9){g.fillStyle='#a5aaa4';g.fillRect(x,6,2,244);g.fillStyle='#f1f0e7';g.fillRect(x+2,6,1,244);}
      g.fillStyle='#92918d';g.fillRect(0,0,256,6);g.fillRect(0,250,256,6);
    });
    const freightMat=new T.MeshStandardMaterial({map:steelSkin,roughness:.72,metalness:.18});
    inst(new T.BoxGeometry(12, 2.6, 2.5), freightMat, cm, cc); for (const z of [195, 225, 365, 395]) fixedBox(px + 7, 2.6, z, 38, 2.7, 1.3);
    const cargoMat=freightMat.clone();cargoMat.color.setHex(0x617e81);
    for(const z of [240,360]){
      const hoist=new T.Group();hoist.position.set(-1037,26.2,z);scene.add(hoist);
      const cable=new T.Group(),wire=new T.BoxGeometry(.055,1,.055),rig=mk(0x435057,.7,.3);
      for(const x of [-1,1])for(const dz of [-3.5,3.5]){
        const line=new T.Mesh(wire,rig);line.position.set(x,0,dz);cable.add(line);
      }
      const trolley=new T.Mesh(new T.BoxGeometry(2.5,.6,8),rig);
      const cargo=new T.Mesh(new T.BoxGeometry(2.5,2.7,9),cargoMat);cargo.castShadow=true;
      hoist.add(trolley,cable,cargo);hoist.userData={cable,cargo};portHoists.push(hoist);
    }
    for (const z of [240, 360]) { const gx = px - 100; for (const dz of [-6, 6]) for (const dx of [-3, 12]) bx(gx + dx, 14, z + dz, 1.2, 28, 1.2, mk(0xd35400, 0.6)); bx(gx + 4.5, 28.5, z, 30, 1.6, 15, mk(0xd35400, 0.6), false); bx(gx - 22, 27, z, 36, 1.2, 1.4, mk(0xd35400, 0.6), false); }
    bx(px + 30, 6, pz + 100, 60, 12, 26, mk(0x8a8f96, 0.8)); bx(px + 40, 5.5, pz - 108, 50, 11, 22, mk(0x6f8aa5, 0.8));
    for (let k = 0; k < 3; k++) { const x = px + 70 + k * 22, z = pz + 20; solid(new T.CylinderGeometry(8, 8, 16, 20), mk(0xd9d9d9, 0.5, 0.3), x, 8, z); world.createCollider(RAPIER.ColliderDesc.cylinder(8, 8).setTranslation(x, 8, z)); }
    solid(new T.CylinderGeometry(2, 3, 52, 12), mk(0xb7410e, 0.9), px + 90, 26, pz - 60); world.createCollider(RAPIER.ColliderDesc.cylinder(26, 3).setTranslation(px + 90, 26, pz - 60));
    for (const z of [245, 355]) { bx(px - 128, 0.45, z, 14, 0.9, 80, conc, true); } }
}
{
  const sh = new T.Shape(); sh.moveTo(0, 0); for (let r = 0; r < 8; r++) { sh.lineTo(r * 3, (r + 1) * 1.2); sh.lineTo((r + 1) * 3, (r + 1) * 1.2); } sh.lineTo(24, 0);
  solid(new T.ExtrudeGeometry(sh, { depth: 160, bevelEnabled: false }).translate(0, 0, -80).rotateY(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x9a9da3, roughness: 0.8 }), VX, 0, VZ - 14); fixedBox(VX, 4.8, VZ - 26, 80, 4.8, 12);
  const w2 = new T.MeshStandardMaterial({ color: 0xeceef2, roughness: 0.5, metalness: 0.2 }), steel = new T.MeshStandardMaterial({ color: 0x8a9099, metalness: 0.8, roughness: 0.35 });
  solid(rbox(170, 0.7, 34, 0.3), w2, VX, 15, VZ - 28).rotation.x = -0.1; for (let k = -3; k <= 3; k++) solid(new T.CylinderGeometry(0.5, 0.6, 15, 16), w2, VX + k * 26, 7.5, VZ - 42);
  fixedBox(VX, 0.5, VZ - 10, 95, 0.5, 0.35); fixedBox(VX, 0.5, VZ + 9, 95, 0.5, 0.35);
  const bm = [], bc = [], ps = [], ads = [], ac = []; for (const z of [-10, 9]) for (let x = -90, i = 0; x <= 90; x += 3.1, i++) { bm.push(M4(VX + x, 0.5, VZ + z)); bc.push(i % 2 ? 0xcc2a2a : 0xf2f2f2); }
  for (let x = -90; x <= 90; x += 6) ps.push(M4(VX + x, 2.3, VZ - 10.3)); for (let x = -88; x <= 88; x += 6.4) { ads.push(M4(VX + x, 1.75, VZ - 9.7)); ac.push(new T.Color().setHSL(rnd(), 0.8, 0.5)); }
  inst(rbox(3, 1, 0.7, 0.25), new T.MeshStandardMaterial({ roughness: 0.7 }), bm, bc); inst(new T.CylinderGeometry(0.06, 0.06, 3.6, 8), steel, ps, null); inst(rbox(6, 1.3, 0.12, 0.05), new T.MeshStandardMaterial({ roughness: 0.4 }), ads, ac);
  const fx = cvTex(g => { g.strokeStyle = '#d5d9df'; g.lineWidth = 3; for (let i = 0; i < 256; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); } }, 1); fx.repeat.set(60, 1);
  const fence = new T.Mesh(new T.PlaneGeometry(190, 3), new T.MeshBasicMaterial({ map: fx, transparent: true, alphaTest: 0.3, side: T.DoubleSide })); fence.position.set(VX, 2.6, VZ - 10.3); scene.add(fence);
  const wall = new T.MeshStandardMaterial({ color: 0xdadde2, roughness: 0.6 }), dk = new T.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.5 });
  solid(rbox(150, 7, 10, 0.5), wall, VX, 3.5, VZ + 19.5); solid(rbox(156, 0.5, 15, 0.2), w2, VX, 7.4, VZ + 17); fixedBox(VX, 3.5, VZ + 19.5, 75, 3.5, 5);
  const ub = new T.BoxGeometry(110, 6, 10), uvv = ub.attributes.uv; for (let k = 0; k < uvv.count; k++) uvv.setXY(k, uvv.getX(k) * 110 / 8, uvv.getY(k) * 6 / 8); solid(ub, winMat2, VX, 10.8, VZ + 19.5); fixedBox(VX, 10.8, VZ + 19.5, 55, 3, 5);
  const gd = [], lt = [], lc = []; for (let i = 0; i < 12; i++) { gd.push(M4(VX - 66 + i * 12, 2.6, VZ + 14.25)); lt.push(M4(VX - 66 + i * 12, 5.6, VZ + 14.1)); lc.push(TEAM[i % TEAM.length]); }
  inst(rbox(8, 5, 0.3, 0.1), dk, gd, null); inst(rbox(8.6, 0.8, 0.6, 0.15), new T.MeshStandardMaterial({ roughness: 0.4 }), lt, lc);
  const tg = new T.CylinderGeometry(4.5, 5.5, 34, 28), tu = tg.attributes.uv; for (let k = 0; k < tu.count; k++) tu.setXY(k, tu.getX(k) * 10, tu.getY(k) * 4); solid(tg, winMat2, VX, 17, VZ + 34); world.createCollider(RAPIER.ColliderDesc.cylinder(17, 5.5).setTranslation(VX, 17, VZ + 34));
  const dkg = new T.MeshPhysicalMaterial({ color: 0x0a1118, metalness: 0.8, roughness: 0.08 }); solid(new T.CylinderGeometry(8, 6, 5, 28), dkg, VX, 36.5, VZ + 34); solid(new T.CylinderGeometry(9, 9, 0.6, 28), w2, VX, 39.3, VZ + 34); solid(new T.CylinderGeometry(0.15, 0.3, 12, 8), w2, VX, 45, VZ + 34);
  for (let k = 0; k < 4; k++) { const x = VX - 75 + k * 50, bg = new T.BoxGeometry(36, 8, 16), bu = bg.attributes.uv; for (let q2 = 0; q2 < bu.count; q2++) bu.setXY(q2, bu.getX(q2) * 36 / 8, bu.getY(q2)); solid(bg, winMat, x, 4, VZ + 62); solid(rbox(38, 1, 18, 0.45), new T.MeshStandardMaterial({ color: new T.Color().setHSL(0.55 + k * 0.1, 0.12, 0.8), roughness: 0.5 }), x, 8.4, VZ + 62); solid(rbox(4, 1.5, 3, 0.3), wall, x + 8, 9.7, VZ + 62); fixedBox(x, 4.4, VZ + 62, 19, 4.4, 9); }
  solid(rbox(5, 1.2, 46, 0.3), wall, VX - 95, 7.6, VZ + 2); solid(new T.TorusGeometry(23, 0.5, 10, 40, Math.PI).rotateY(Math.PI / 2), w2, VX - 95, 7.2, VZ + 2); for (const z of [-21, 25]) { solid(rbox(3, 8, 3, 0.4), wall, VX - 95, 4, VZ + z); fixedBox(VX - 95, 4, VZ + z, 1.5, 4, 1.5); }
  const mast = [], hd = []; for (const x of [-60, -20, 20, 60]) { mast.push(M4(VX + x, 14, VZ + 44)); hd.push(M4(VX + x, 28.6, VZ + 44)); world.createCollider(RAPIER.ColliderDesc.cylinder(14, 0.4).setTranslation(VX + x, 14, VZ + 44)); }
  inst(new T.CylinderGeometry(0.25, 0.4, 28, 10), steel, mast, null); inst(rbox(4, 1.2, 0.8, 0.2), lampMat, hd, null, false);
  inst(rbox(2.2, 2.4, 2.2, 0.35), new T.MeshStandardMaterial({ color: 0xff7a1a, roughness: 0.5 }), [-60, -20, 20, 60].map(x => M4(VX + x, 1.2, VZ - 12.5)), null);
  const hc = () => new T.Color().setHSL(rnd(), 0.55, 0.5);
  for (let r = 0; r < 8; r++) for (let x = -78; x <= 78; x += 2.2) if (rnd() < 0.9) PL.push({ x: VX + x + rnd(), y: (r + 1) * 1.2, z: VZ - 14 - r * 3 - 1.5, yaw: 0, col: hc(), a: rnd() < 0.3 ? 'cheer' : rnd() < 0.12 ? 'wave' : 'stand', k: rnd() });
  for (let i = 0; i < 12; i++) for (const o of [-1.8, 0, 1.8]) PL.push({ x: VX - 66 + i * 12 + o, y: 0, z: VZ + 11.5, yaw: Math.PI, col: new T.Color(TEAM[i % TEAM.length]), a: 'work' });
  for (let i = 0; i < 12; i++) PL.push({ x: VX - 66 + i * 12, y: 0, z: VZ + 16.5, yaw: Math.PI, col: new T.Color(0x444a55), a: 'stand' });
  for (const x of [-60, -20, 20, 60]) PL.push({ x: VX + x + 2, y: 0, z: VZ - 12.5, yaw: 0, col: new T.Color(0xff7a1a), a: 'wave' });
  for (let i = 0; i < 6; i++) PL.push({ x: VX - 25 + i * 3, y: 0, z: VZ + 10.5, yaw: Math.PI, col: new T.Color(0xf2f2f2), a: 'stand' });
  for (let i = 0; i < 24; i++) PL.push({ x: VX - 60 + (i % 8) * 17, y: 0, z: VZ + 44 + ((i / 8) | 0) * 6, yaw: 0, r: 12, col: hc(), a: 'walk' });
}
let crowdD = 1;
function crowd(list) {
  const n = list.length, mk = (g, c, cnt, cols) => { const im = inst(g, new T.MeshStandardMaterial(c), [...Array(cnt)].map(() => new T.Matrix4()), cols, false); im.frustumCulled = false; return im; };
  const torso = mk(new T.CapsuleGeometry(0.2, 0.42, 4, 10), { roughness: 0.8 }, n, list.map(p => p.col)), head = mk(new T.SphereGeometry(0.13, 12, 10), { color: 0xd9a98a, roughness: 0.7 }, n), legs = mk(new T.CapsuleGeometry(0.075, 0.68, 3, 8).translate(0, -0.425, 0), { color: 0x23262e, roughness: 0.9 }, n * 2), arms = mk(new T.CapsuleGeometry(0.055, 0.45, 3, 8).translate(0, -0.3, 0), { color: 0x3a3f4a, roughness: 0.8 }, n * 2);
  const ph = list.map(() => rnd() * 6), qq = new T.Quaternion(), ee = new T.Euler(), vv = new T.Vector3(), mm = new T.Matrix4(), s1 = new T.Vector3(1, 1, 1);
  const put = (im, i, x, y, z, rx, yaw) => { ee.set(rx, yaw, 0, 'YXZ'); qq.setFromEuler(ee); im.setMatrixAt(i, mm.compose(vv.set(x, y, z), qq, s1)); };
  const members=[torso,head,legs,arms];
  return time => {
    const visible=(camera.position.x-VX)**2+(camera.position.z-VZ)**2<340**2;
    for(const mesh of members)mesh.visible=visible;
    if(!visible)return;
    list.forEach((p, i) => {
      const w = Math.sin(time * 3 + ph[i]); let x = p.x, bob = 0, a0 = 0.05, a1 = 0.05, lg = 0, yaw = p.yaw;
      if (p.a === 'cheer') { bob = Math.abs(w) * 0.08; a0 = -2.6 + w * 0.4; a1 = -2.6 - w * 0.4; } else if (p.a === 'wave') a1 = -2.8 + Math.sin(time * 7 + ph[i]) * 0.5; else if (p.a === 'work') { a0 = -1.2 + w * 0.5; a1 = -1.2 - w * 0.5; bob = Math.abs(w) * 0.03; } else if (p.a === 'walk') { const u = time * 0.25 + ph[i]; x += Math.sin(u) * p.r; yaw = Math.cos(u) > 0 ? Math.PI / 2 : -Math.PI / 2; lg = Math.sin(time * 5.5 + ph[i]) * 0.6; a0 = lg * 0.5; a1 = -lg * 0.5; bob = Math.abs(lg) * 0.03; } else bob = Math.abs(w) * 0.01;
      const c = Math.cos(yaw), s = Math.sin(yaw), y = (p.k > crowdD ? -80 : p.y) + bob;
      put(torso, i, x, y + 1.1, p.z, 0, yaw); put(head, i, x, y + 1.62, p.z, 0, yaw);
      for (let l = 0; l < 2; l++) { const o = l ? 0.1 : -0.1, ao = l ? 0.27 : -0.27; put(legs, i * 2 + l, x + c * o, y + 0.8, p.z - s * o, l ? lg : -lg, yaw); put(arms, i * 2 + l, x + c * ao, y + 1.38, p.z - s * ao, l ? a1 : a0, yaw); }
    });
    [torso, head, legs, arms].forEach(m => m.instanceMatrix.needsUpdate = true);
  };
}
const venueDraw = crowd(PL);
const farMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.4, emissive: 0xffd9a0, emissiveIntensity: 0, emissiveMap: cvTex(g => { g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 6) for (let x = 0; x < 256; x += 8) if (Math.random() < 0.45) { g.fillStyle = '#fff'; g.fillRect(x, y, 5, 3); } }, 1) });
{
  // (removed: random giant box/sphere/cone 'backdrop' props - the real terrain ring and horizon silhouettes replace them)
  const ts = []; for (const x of [-92, 92]) for (const z of [-9.2, 8.2]) { for (let k = 0; k < 3; k++) ts.push(M4(VX + x, 0.11 + k * 0.22, VZ + z)); fixedBox(VX + x, 0.3, VZ + z, 0.4, 0.3, 0.4); }
  inst(new T.TorusGeometry(0.27, 0.11, 8, 16).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }), ts, null);
}
