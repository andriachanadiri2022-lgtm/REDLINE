const tick = dt => { const before=body.linvel();world.timestep = dt; trafficStep(dt); pedStep(dt); drive(dt); world.step();checkWheelImpact(before,body.linvel());if(wreckedTraffic.size)secondaryCollisions(); };
// Derive emitter positions from each fitted shell and project a paint UV for its livery.
// Detached wheels become independent Rapier bodies. One contact can release one wheel.
// World-space fragments use the same rigid-body world as the vehicle.
const debris=[],wreckedTraffic=new Set(),scrapes=[],fallingProps=[];
const impactShard=new T.TetrahedronGeometry(.75),brokenLens=new T.MeshStandardMaterial({color:0xb2d0ce,metalness:.35,roughness:.16}),trimChip=new T.MeshStandardMaterial({color:0x393b3c,roughness:.65});
const chipGeo=new T.BoxGeometry(1,1,1),chipMats=[0xa67255,0x875b49,0xb69882,0x909394,0x45484c].map(color=>new T.MeshStandardMaterial({color,roughness:.84}));
function fragment(mesh,pos,size,velocity,seconds,round=false){
 while(debris.length>=100)discardFragment(debris.shift());
 const rb=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z).setLinvel(velocity.x,velocity.y,velocity.z).setAngularDamping(.3));
 rb.setAngvel({x:3+Math.random()*5,y:Math.random()*4,z:Math.random()*4},true);
 const shape=round?RAPIER.ColliderDesc.ball(size.y*.5):RAPIER.ColliderDesc.cuboid(size.x*.49,size.y*.49,size.z*.49);
 world.createCollider(shape.setDensity(round?38:7).setRestitution(round?.43:.15),rb);scene.add(mesh);debris.push({mesh,rb,ttl:seconds});
}
function discardFragment(p){scene.remove(p.mesh);world.removeRigidBody(p.rb);if(p.mesh.userData.owned)p.mesh.geometry.dispose();}
const scoreState={xp:0,remainder:0,lastSave:0,until:0};try{scoreState.xp=Math.max(0,parseInt(localStorage.getItem('redline.driverXP'))||0);}catch{}
function saveXP(){try{localStorage.setItem('redline.driverXP',String(scoreState.xp));}catch{}}
addEventListener('pagehide',saveXP);
function awardXP(points,reason){if(inMenu||points<=0)return;scoreState.xp+=points;scoreState.until=simT+2.1;$('xpEvent').textContent=' · '+reason+' +'+points;$('xpValue').textContent=scoreState.xp;if(reason!=='Speeding'||simT-scoreState.lastSave>4){saveXP();scoreState.lastSave=simT;}}
function scratchAt(hit,dx,dz){
 const dir=new T.Vector3(dx,0,dz).normalize(),ray=new T.Raycaster(hit.clone().addScaledVector(dir,2.5),dir.clone().negate(),0,5);
 root.updateMatrixWorld(true);const target=ray.intersectObjects(bodyG.children,true).find(h=>{for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return h.object.isMesh&&!h.object.material.transparent;});if(!target)return;
 const m=target.object,p=m.worldToLocal(target.point.clone()),n=target.face.normal.clone(),a=new T.Vector3(0,1,0).cross(n);if(a.lengthSq()<.01)a.set(1,0,0);a.normalize();const b=new T.Vector3().crossVectors(n,a);
 const pts=[];for(let j=0;j<6;j++){const o=p.clone().addScaledVector(n,.005).addScaledVector(b,j*.008);pts.push(o,o.clone().addScaledVector(a,.035+Math.random()*.15).addScaledVector(b,.013));}
 const g=new T.BufferGeometry().setFromPoints(pts),mark=new T.LineSegments(g,new T.LineBasicMaterial({color:0xa2a3a3}));m.add(mark);scrapes.push(mark);if(scrapes.length>42)removeScratch(scrapes.shift());
}
function removeScratch(m){m.removeFromParent();m.geometry.dispose();m.material.dispose();}
function topple(kind,index,dx,dz){
 const points=kind==='tree'?trees:poles,[x,z]=points[index],segments=[];
 if(kind==='lamp'){points[index].dark=true;const k=v32_cityPoles.indexOf(points[index]);if(k>=0){v32_lampGlow.geometry.attributes.position.setY(k,-500);v32_lampGlow.geometry.attributes.position.needsUpdate=true;v32_lampPool.setMatrixAt(k,M4(x,-500,z));v32_lampPool.instanceMatrix.needsUpdate=true;}}
 for(const batch of propBatches[kind]){const stride=batch.stride;for(let j=0;j<stride;j++){const at=index*stride+j;if(at>=batch.mesh.count)continue;const base=new T.Matrix4();batch.mesh.getMatrixAt(at,base);segments.push({mesh:batch.mesh,at,base});}}
 fallingProps.push({x,z,axis:new T.Vector3(dz,0,-dx).normalize(),t:0,segments});
}
function crashTraffic(car,hit,velocity,shock){
 if(car.wreck)return;car.wreck=true;car.brk=true;car.v=0;wreckedTraffic.add(car);
 const g=new T.Group(),D=VEHM.veh[car.m],yaw=car.yaw+(sedanFlip(car.m)?Math.PI:0);
 g.position.set(car.x,car.y,car.z);g.rotation.y=yaw;scene.add(g);g.updateMatrixWorld(true);
 const local=g.worldToLocal(hit.clone()),sx=Math.sign(local.x)||1,sz=Math.sign(local.z)||1,wx=sx*D.w*.44,wz=sz*D.l*.30;
 for(const part of VM[car.m]){if(part.lod==='far')continue;const geo=part.m.geometry.clone(),p=geo.attributes.position,idx=geo.index,kept=[];
 if(idx){for(let i=0;i<idx.count;i+=3){const ids=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];if(shock>10&&ids.every(k=>Math.abs(p.getX(k)-wx)<.34&&Math.hypot(p.getY(k)-.35,p.getZ(k)-wz)<.49))continue;kept.push(...ids);}geo.setIndex(kept);}
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=Math.exp(-((x-local.x)**2+(z-local.z)**2)*1.4);p.setXYZ(i,x-sx*.14*d,y+.06*d,z-sz*.36*d);}
 geo.computeVertexNormals();const mat=part.m.paint?new T.MeshStandardMaterial({color:car.col,metalness:.42,roughness:.38}):part.m.material;g.add(new T.Mesh(geo,mat));}
 const rb=car.body;rb.setBodyType(RAPIER.RigidBodyType.Dynamic,true);rb.setEnabled(true);rb.setLinvel({x:velocity.x*.42,y:.65,z:velocity.z*.42},true);rb.setAngvel({x:.17,y:sx*.9,z:-sx*.3},true);rb.setAngularDamping(1.1);car.wreckMesh=g;car.wreckYaw=yaw-car.yaw;
 if(DRVM[car.m]){const dd=DRVM[car.m],dmesh=new T.Mesh(dd.geo,dd.mat);dmesh.matrixAutoUpdate=false;dmesh.matrix.copy(dd.off);g.add(dmesh);}
 if(shock>10){const tyre=new T.Mesh(new T.CylinderGeometry(.35,.35,.22,24).rotateZ(Math.PI/2),chipMats[4]);tyre.userData.owned=true;fragment(tyre,g.localToWorld(new T.Vector3(wx,.39,wz)),new T.Vector3(.25,.7,.7),new T.Vector3(velocity.x*.32,3,velocity.z*.32),16,true);}
}
let crashStamp=-99;const fallen=new Set();
const ruins=[];
function breakHouse(col,hit,before,shock){
 const state=houseIntegrity.get(col.handle);if(!state)return false;
 state.health-=Math.max(0,shock-5);if(state.health>0||state.down)return false;state.down=true;
 const at=col.translation(),box=col.halfExtents(),matrix=new T.Matrix4(),v=new T.Vector3();fallen.add(col.handle);col.setEnabled(false);
 for(const mesh of houseBatches){for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);v.setFromMatrixPosition(matrix);
 if(Math.abs(v.x-at.x)>box.x+.54||Math.abs(v.z-at.z)>box.z+1.65||v.y<.6||v.y>at.y+box.y+4)continue;
 mesh.setMatrixAt(i,M4(v.x,-1000,v.z));mesh.instanceMatrix.needsUpdate=true;}}
 const rubble=[],count=48;
 for(let i=0;i<count;i++){const x=(Math.random()-.5)*box.x*1.8,z=(Math.random()-.5)*box.z*1.8;
 const scale=new T.Vector3(.45+Math.random()*1.5,.24+Math.random()*.75,.42+Math.random()*.9);
 const m=new T.Mesh(chipGeo,chipMats[i%4]);m.scale.copy(scale);m.rotation.set(Math.random()*.45,Math.random()*3,.35*Math.random());m.position.set(at.x+x,.35+scale.y/2,at.z+z);rubble.push(m.matrix.clone());m.updateMatrix();rubble[i].copy(m.matrix);}
 const pile=inst(chipGeo,chipMats[1],rubble,null,true);ruins.push(pile);
 for(let j=0;j<9;j++){const size=new T.Vector3(1+Math.random(),.28,.62);const slab=new T.Mesh(chipGeo,chipMats[j%4]);slab.scale.copy(size);fragment(slab,new T.Vector3(at.x+(Math.random()-.5)*box.x,at.y+Math.random()*box.y,at.z+(Math.random()-.5)*box.z),size,new T.Vector3(before.x*.1,Math.random()+1,before.z*.1),8);}
 return true;
}

const masonryScars=[],wreckedWalls=new Map();
function fractureWall(col,hit,before,shock){
 const at=col.translation(),e=col.halfExtents();if(!e)return;
 const xn=Math.abs(Math.abs(hit.x-at.x)-e.x)<Math.abs(Math.abs(hit.z-at.z)-e.z),side=Math.sign(xn?hit.x-at.x:hit.z-at.z)||1;
 const n=new T.Vector3(xn?side:0,0,xn?0:side),u=new T.Vector3(n.z,0,-n.x),origin=hit.clone();if(xn)origin.x=at.x+e.x*side;else origin.z=at.z+e.z*side;origin.addScaledVector(n,.034);
 const vertices=[],colors=[];function tri(a,b,c,color){for(const local of [a,b,c]){const p=origin.clone().addScaledVector(u,local[0]).addScaledVector(n,local[2]);p.y+=local[1];vertices.push(p.x,p.y,p.z);colors.push(color.r,color.g,color.b);}}
 const r=Math.min(1.75,.24+shock*.038),dark=new T.Color(0x4b4944);for(let j=-Math.ceil(r/.135);j<=Math.ceil(r/.135);j++)for(let k=-Math.ceil(r/.27);k<=Math.ceil(r/.27);k++){const x=(k+(j%2)*.5)*.27,y=j*.135;if(Math.hypot(x,y*1.25)>r*(.74+.26*Math.random())||origin.y+y<.12)continue;
 const c=new T.Color([0x95694f,0xae795e,0x807267,0xab8874][Math.random()*4|0]);const a=[x,y,0],b=[x+.263,y,0],d=[x+.016,y+.124,.018],f=[x+.258,y+.118,.009];tri(a,b,d,c);tri(b,f,d,c);tri([x,y-.012,-.009],[x+.267,y-.012,-.009],b,dark);}
 for(let k=0;k<7;k++){const angle=2*Math.PI*k/7+.16*Math.random();let a=[Math.cos(angle)*r*.6,Math.sin(angle)*r*.5,.028];for(let j=0;j<3;j++){const b=[a[0]+Math.cos(angle)*(.15+.19*Math.random()),a[1]+Math.sin(angle)*.23+(Math.random()-.5)*.15,.028];tri(a,[a[0]+.016,a[1]+.013,.029],b,dark);if(j===1&&shock>9){const tip=[b[0]+Math.cos(angle+.8)*.29,b[1]+Math.sin(angle+.8)*.29,.03];tri(b,[b[0]+.012,b[1]+.01,.03],tip,dark);}a=b;}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();const patch=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1}));scene.add(patch);masonryScars.push(patch);
 if(masonryScars.length>48){const m=masonryScars.shift();m.removeFromParent();m.geometry.dispose();m.material.dispose();}
 const key=col.handle+':'+Math.round(hit.x/2)+':'+Math.round(hit.z/2);const first=!wreckedWalls.has(key);wreckedWalls.set(key,true);return first;
}
function secondaryCollisions(){
 // A wreck can carry its impact into the next car or a roadside fixture.
 for(const c of wreckedTraffic){const v=c.body.linvel();if(Math.hypot(v.x,v.z)<6||c.body.isSleeping())continue;const collider=c.body.collider(0),contacts=[];
 world.contactPairsWith(collider,other=>{if(other.isSensor())return;world.contactPair(collider,other,m=>{if(m.numSolverContacts()&&Math.abs(m.normal().y)<.65)contacts.push([other,m.solverContactPoint(0)]);});});
 for(const [other,h] of contacts){const tag=breakableColliders.get(other.handle),hit=new T.Vector3(h.x,h.y,h.z);
 if(tag&&tag.kind!=='wall'&&!fallen.has(other.handle)){fallen.add(other.handle);other.setEnabled(false);topple(tag.kind,tag.i,v.x,v.z);}
 const car=cars.find(o=>!o.wreck&&o.body.handle===other.parent()?.handle);if(car)crashTraffic(car,hit,v,Math.hypot(v.x,v.z));}}
}

function collisionEffects(other,hit,before,shock){
 if(simT-crashStamp<.55)return;
 const tag=breakableColliders.get(other.handle),car=cars.find(c=>c.body.handle===other.parent()?.handle);
 crashStamp=simT;
 const origin=body.translation(),rot=body.rotation(),offset=hit.clone().sub(new T.Vector3(origin.x,origin.y,origin.z));
 const mag=Math.hypot(offset.x,offset.z)||1,dx=offset.x/mag,dz=offset.z/mag;
 const local=offset.applyQuaternion(new T.Quaternion(rot.x,rot.y,rot.z,rot.w).invert());
 scratchAt(hit,dx,dz);CRASH.hit(shock,-dx,-dz);CRASH.show();sfxBump(shock);
 st.dmg=Math.min(1,st.dmg+shock/200);if(shock>7)driftCrash();
 if(shock>9&&local.z>.2){washer.crack(clamp(local.x,-1,1),shock);sfxGlass(shock);}
 if(shock>6){
   const count=Math.min(12,Math.floor(shock*.46));
   for(let i=0;i<count;i++){
     const glass=shock>11&&local.z>.2&&i%3===0;
     const size=new T.Vector3(.034+Math.random()*.085,.018+Math.random()*.026,.046+Math.random()*.10);
     const shard=new T.Mesh(impactShard,glass?brokenLens:trimChip);shard.scale.copy(size);
     const p=hit.clone();p.x-=dx*.18;p.z-=dz*.18;p.y+=.1;
     fragment(shard,p,size,new T.Vector3(before.x*.13-dx*3+(Math.random()-.5)*4,1.4+Math.random()*3,before.z*.13-dz*3+(Math.random()-.5)*4),5+Math.random()*3);
   }
 }
 impactClatter(shock,tag?.kind||(car?'metal':'barrier'));
 if(car&&!car.wreck){crashTraffic(car,hit,before,shock);awardXP(Math.round(shock*4),'Traffic wreck');}
 else if(tag&&tag.kind!=='wall'&&!fallen.has(other.handle)){fallen.add(other.handle);other.setEnabled(false);topple(tag.kind,tag.i,dx,dz);awardXP(35,'Wreck');}
 else if(tag?.kind==='wall'){
 for(let i=0;i<Math.min(22,4+shock);i++){const size=new T.Vector3(.16+Math.random()*.19,.1+Math.random()*.08,.11+Math.random()*.12),mesh=new T.Mesh(chipGeo,chipMats[i%4]);mesh.scale.copy(size);const pos=hit.clone().add(new T.Vector3(-dx*.35+(Math.random()-.5)*.6,.25+Math.random()*.7,-dz*.35+(Math.random()-.5)*.6));fragment(mesh,pos,size,new T.Vector3(-dx*(2+Math.random()*3)+Math.random()*2-1,2+Math.random()*4,-dz*(2+Math.random()*3)+Math.random()*2-1),10);}
 if(breakHouse(other,hit,before,shock))awardXP(125,'Structure wreck');else if(fractureWall(other,hit,before,shock))awardXP(Math.round(shock*2),'Masonry hit');}
}
function aftermath(dt){
 for(let i=debris.length-1;i>=0;i--){const p=debris[i];p.mesh.position.copy(p.rb.translation());p.mesh.quaternion.copy(p.rb.rotation());if((p.ttl-=dt)<0){discardFragment(p);debris.splice(i,1);}}
 for(let i=fallingProps.length-1;i>=0;i--){const p=fallingProps[i];p.t=Math.min(1,p.t+dt*.97);const a=p.t*p.t*1.51;const mat=new T.Matrix4().makeTranslation(p.x,0,p.z).multiply(new T.Matrix4().makeRotationAxis(p.axis,a)).multiply(new T.Matrix4().makeTranslation(-p.x,0,-p.z));
 for(const s of p.segments){s.mesh.setMatrixAt(s.at,new T.Matrix4().multiplyMatrices(mat,s.base));s.mesh.instanceMatrix.needsUpdate=true;}if(p.t===1)fallingProps.splice(i,1);}
 for(const car of wreckedTraffic){const p=car.body.translation();car.x=p.x;car.y=p.y;car.z=p.z;car.wreckMesh.position.copy(p);car.wreckMesh.quaternion.copy(car.body.rotation());car.wreckMesh.rotateY(car.wreckYaw);}
 if(!inMenu&&Math.abs(st.fwd)>26){scoreState.remainder+=dt*(Math.abs(st.fwd)-24)*.75;if(scoreState.remainder>=5){const points=Math.floor(scoreState.remainder);scoreState.remainder-=points;awardXP(points,'Speeding');}}
 if(simT>scoreState.until)$('xpEvent').textContent='';$('xpValue').textContent=scoreState.xp;
}

const looseWheels=new Map();
let lastRelease=-100;
function refitWheels(){lastRubber.fill(null);washer.clearCracks();while(scrapes.length)removeScratch(scrapes.pop());
  for(const [i,p] of looseWheels){scene.remove(p.mesh);world.removeRigidBody(p.rigid);wheels[i].piv.visible=true;vc.setWheelMaxSuspensionForce(i,6500);}
  looseWheels.clear();lastRelease=-100;
}
function checkWheelImpact(before,after){
  const previousSpeed=Math.hypot(before.x,before.z),shock=Math.hypot(before.x-after.x,before.z-after.z);
  if(inMenu||Math.max(previousSpeed,shock)<6||shock<3.8)return;
  const chassis=body.collider(0);let hit=null,struck=null,normalShock=0;
  world.contactPairsWith(chassis,other=>{
    if(other.isSensor())return;
    world.contactPair(chassis,other,m=>{
      if(!m.numSolverContacts()||Math.abs(m.normal().y)>.72)return;
      const n=m.normal(),strength=Math.abs((before.x-after.x)*n.x+(before.z-after.z)*n.z);
      if(strength<=normalShock)return;
      normalShock=strength;
      const p=m.solverContactPoint(0);hit=new T.Vector3(p.x,p.y,p.z);struck=other;
    });
  });
  if(!hit||normalShock<3.8)return;collisionEffects(struck,hit,before,normalShock);if(previousSpeed<15||normalShock<7.5||simT-lastRelease<.8||looseWheels.size>=4)return;
  let choice=-1,dist=Infinity;
  const at=body.translation(),rot=body.rotation(),orientation=new T.Quaternion(rot.x,rot.y,rot.z,rot.w);
  const local=hit.sub(new T.Vector3(at.x,at.y,at.z)).applyQuaternion(orientation.clone().invert());
  wheels.forEach((w,i)=>{const d=(w.piv.position.x-local.x)**2+(w.piv.position.z-local.z)**2;if(!looseWheels.has(i)&&d<dist){dist=d;choice=i;}});
  // A bumper strike only tears a wheel loose when its corner takes enough of the hit.
  if(choice<0||dist>1.15**2||normalShock<11+Math.sqrt(dist)*4)return;
  const w=wheels[choice],mesh=w.spin.clone(true),pos=w.piv.position.clone().applyQuaternion(orientation).add(new T.Vector3(at.x,at.y,at.z)),spin=orientation.clone().multiply(w.piv.quaternion).multiply(w.spin.quaternion);
  const side=choice%2?-1:1,out=new T.Vector3(side,0,0).applyQuaternion(orientation);pos.addScaledVector(out,.22);
  const desc=RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z).setRotation(spin).setLinearDamping(.14).setAngularDamping(.22);
  const rb=world.createRigidBody(desc);rb.enableCcd(true);
  const axle=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2);
  world.createCollider(RAPIER.ColliderDesc.cylinder(.125,.33).setRotation(axle).setMass(18).setFriction(.9).setRestitution(.24),rb);
  rb.setLinvel({x:after.x*.7+out.x*3,y:Math.max(1.4,after.y+1.6),z:after.z*.7+out.z*3},true);
  rb.setAngvel({x:out.x*previousSpeed/.34,y:1.4,z:out.z*previousSpeed/.34},true);
  mesh.position.copy(pos);mesh.quaternion.copy(spin);scene.add(mesh);w.piv.visible=false;looseWheels.set(choice,{mesh,rigid:rb});lastRelease=simT;st.dmg=Math.min(1,st.dmg+.18);
}
function syncLooseWheels(){
  for(const {mesh,rigid} of looseWheels.values()){mesh.position.copy(rigid.translation());const q=rigid.rotation();mesh.quaternion.set(q.x,q.y,q.z,q.w);}
}

// Each rain layer sits on the rear-facing mirror glass in vehicle coordinates.

function finishCoachwork(mesh){
 const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,idx=g.index;if(!idx||!n)return;
 const buckets=new Map(),out=new Float32Array(n.count*3),key=i=>Math.round(p.getX(i)*40000)+','+Math.round(p.getY(i)*40000)+','+Math.round(p.getZ(i)*40000);
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),f=new T.Vector3(),v=new T.Vector3(),total=new T.Vector3();
 for(let k=0;k<idx.count;k+=3){const i=idx.getX(k),j=idx.getX(k+1),h=idx.getX(k+2);a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,j).sub(a);c.fromBufferAttribute(p,h).sub(a);f.crossVectors(b,c);const area=f.length();if(area<1e-9)continue;f.multiplyScalar(1/area);
  for(const i0 of [i,j,h]){const id=key(i0);let list=buckets.get(id);if(!list)buckets.set(id,list=[]);list.push([f.x,f.y,f.z,Math.min(area,.003)]);}}
 for(let i=0;i<p.count;i++){v.fromBufferAttribute(n,i).normalize();total.set(0,0,0);
  for(const [x,y,z,w] of buckets.get(key(i))||[])if(v.x*x+v.y*y+v.z*z>.68){total.x+=x*w;total.y+=y*w;total.z+=z*w;}
  if(total.lengthSq()>1e-14)v.lerp(total.normalize(),.72).normalize();v.toArray(out,i*3);}
 g.setAttribute('normal',new T.BufferAttribute(out,3));mesh.material.side=T.FrontSide;mesh.material.polygonOffset=true;mesh.material.polygonOffsetFactor=-1;mesh.material.polygonOffsetUnits=-1;
}
// +Z points forward. The engine cover follows the crown between the rear shoulders.
// The windscreen, its seal, and the wiper film share one curved surface.
function spiderScreen(u,v,out=new T.Vector3()){
 const t=2*u-1,half=lerp(.746,.589,v);
 return out.set(t*half,lerp(.789,1.146,v)+.018*(1-t*t),lerp(1.411,.495,v)-(.143-.057*v)*t*t);
}
function finishSpiderCabin(shell){
 const leather=new T.MeshPhysicalMaterial({color:0x292c31,roughness:.73,clearcoat:.08}),suede=new T.MeshStandardMaterial({color:0x414448,roughness:.92}),rubber=new T.MeshStandardMaterial({color:0x16191c,roughness:.71}),stitch=new T.MeshStandardMaterial({color:0x9d6355,roughness:.88});
 function pipe(points,width,mat){const tube=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),36,width,10,false),mat);shell.add(tube);}
 function patch(rows,cols,fn,mat){const xyz=[],uv=[],ids=[];for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const p=fn(i/cols,j/rows);xyz.push(p.x,p.y,p.z);uv.push(i/cols,j/rows);if(i<cols&&j<rows){const k=j*(cols+1)+i;ids.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids);g.computeVertexNormals();const mesh=new T.Mesh(g,mat);shell.add(mesh);return mesh;}
  for(const side of [-1,1]){
  const neck=new T.CatmullRomCurve3([[.78,.79,.78],[.87,.835,.77],[.955,.854,.751]].map(([x,y,z])=>new T.Vector3(side*x,y,z)));shell.add(new T.Mesh(new T.TubeGeometry(neck,16,.025,10,false),rubber));
  const housing=new T.Mesh(new T.SphereGeometry(1,40,22,0,Math.PI*2,0,Math.PI/2).rotateX(Math.PI/2),mcPaint);housing.scale.set(.139,.068,.111);housing.position.set(side*.979,.862,.747);shell.add(housing);
  const mirror=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshPhysicalMaterial({color:0xbac6cd,metalness:.88,roughness:.15,side:T.DoubleSide}));mirror.scale.set(.132,.061,1);mirror.position.copy(housing.position);mirror.position.z-=.001;mirror.rotation.y=Math.PI;shell.add(mirror);
  // One continuous smoked sail panel follows the rear shoulder.
  const paneMat=new T.MeshPhysicalMaterial({color:0x26313a,roughness:.16,metalness:.28,side:T.DoubleSide,clearcoat:1,clearcoatRoughness:.095});
  patch(12,24,(u,v)=>new T.Vector3(side*lerp(.568,.48,u)+side*.014*Math.sin(Math.PI*v),lerp(.919,1.125-.164*u,v),lerp(-.29,-1.04,u)),paneMat);
 }

 const pane=new T.MeshPhysicalMaterial({color:0xb8d2d0,metalness:.02,roughness:.09,clearcoat:.35,transparent:true,opacity:.105,depthWrite:false,side:T.DoubleSide});
 patch(20,48,(u,v)=>spiderScreen(u,v),pane).renderOrder=2;
 const sequence=(fn)=>Array.from({length:21},(_,i)=>fn(i/20));
 for(const u of [0,1]){pipe(sequence(v=>spiderScreen(u,v)),.027,rubber);pipe(sequence(v=>{const p=spiderScreen(u,v);p.x+=(u?1:-1)*.020;p.y+=.007;return p;}),.026,mcPaint);}
 pipe(sequence(u=>spiderScreen(u,0)),.017,rubber);pipe(sequence(u=>spiderScreen(u,1)),.028,rubber);pipe(sequence(u=>{const p=spiderScreen(u,1);p.y+=.024;return p;}),.027,mcPaint);
 for(const x of [-.345,.345]){
 const section=new T.CatmullRomCurve3([[.10,.296,.55],[.205,.31,.48],[.216,.37,.23],[.205,.46,.12],[.183,.62,.065],[.232,.79,.005],[.182,.855,-.027],[.107,.9,-.06],[.104,.999,-.10],[.079,1.029,-.105]].map(a=>new T.Vector3(...a)));
 const face=(u,v)=>{const r=section.getPoint(v),t=u*2-1;return new T.Vector3(x+t*r.x,r.y+.022*t*t*(1-v),r.z+.021+.076*Math.pow(Math.abs(t),3)*Math.sin(Math.PI*v));};
 leather.side=suede.side=T.DoubleSide;patch(44,28,face,leather);
 patch(30,12,(u,v)=>{const p=face(.23+.54*u,.09+.71*v);p.z+=.005;p.y+=.004;return p;},suede);
 patch(42,24,(u,v)=>{const r=section.getPoint(v),a=u*Math.PI;return new T.Vector3(x+Math.cos(a)*r.x,r.y+.022*Math.cos(a)**2*(1-v),r.z+.021+.076*Math.sin(Math.PI*v)*Math.abs(Math.cos(a))**3-.098*Math.sin(a));},leather);
 for(const u of [.22,.78])pipe(sequence(v=>{const p=face(u,.085+.72*v);p.z+=.008;p.y+=.005;return p;}),.002,stitch);
 }
}

function addEngineDeck(shell){
 const edge=new T.CatmullRomCurve3([[.37,1.105,-.34],[.42,1.096,-.55],[.394,1.052,-.83],[.329,.99,-1.11],[.218,.92,-1.40],[.122,.852,-1.61]].map(v=>new T.Vector3(...v)));
 const graphite=new T.MeshStandardMaterial({color:0x22282b,metalness:.48,roughness:.37}),smoke=new T.MeshPhysicalMaterial({color:0x293b43,metalness:.38,roughness:.21,clearcoat:.78,side:T.DoubleSide});
 const point=(u,v)=>{const p=edge.getPoint(u);return new T.Vector3(v*p.x,p.y+.024*(1-v*v),p.z);};
 const pos=[],ind=[];for(let i=0;i<=32;i++)for(let j=0;j<=16;j++){const p=point(i/32,j/8-1);pos.push(p.x,p.y,p.z);if(i<32&&j<16){const n=i*17+j;ind.push(n,n+1,n+17,n+1,n+18,n+17);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ind);g.computeVertexNormals();shell.add(new T.Mesh(g,smoke));
 for(const t of [.45,.54,.63,.72,.81,.90]){const pts=[-1,-.5,0,.5,1].map(v=>{const p=point(t,v*.93);p.y+=.009;return p;});shell.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.009,6,false),graphite));}
 for(const side of [-1,1]){

 const sections=[[0.298,0.3856,0.9416,0.9591,-1.2353],[0.3,0.46,0.9393,0.9787,-1.165],[0.3109,0.5008,0.9327,0.9971,-1.0947],[0.3224,0.531,0.9301,1.0152,-1.0244],[0.3353,0.5765,0.9273,1.0291,-0.9541],[0.3405,0.6113,0.9259,1.0407,-0.8838],[0.3599,0.6368,0.926,1.0524,-0.8135],[0.3696,0.6368,0.929,1.0766,-0.7432],[0.3756,0.6027,0.9547,1.0861,-0.673],[0.3841,0.5713,0.9914,1.1001,-0.6027],[0.3963,0.5558,1.0132,1.1129,-0.5324],[0.4051,0.5451,1.0383,1.1224,-0.4621],[0.4158,0.5342,1.0556,1.1355,-0.3918],[0.4238,0.527,1.0774,1.1413,-0.3215],[0.4364,0.5205,1.0891,1.1455,-0.2512]],skin=[],triangles=[];
 const path=new T.CatmullRomCurve3(sections.map(r=>new T.Vector3(side*(r[0]+r[1])/2,(r[2]+r[3])/2,r[4])));
 const widths=new T.CatmullRomCurve3(sections.map(r=>new T.Vector3((r[1]-r[0])/2,(r[3]-r[2])/2,r[4])));
 for(let i=0;i<=48;i++){const u=i/48,center=path.getPoint(u),rad=widths.getPoint(u),cap=.20+.8*Math.min(1,i/2,(48-i)/2);
 for(let j=0;j<=20;j++){const theta=j*Math.PI/10;skin.push(center.x+rad.x*.98*cap*Math.cos(theta),center.y+rad.y*cap*Math.sin(theta),center.z);if(i<48&&j<20){const k=i*21+j;triangles.push(k,k+1,k+21,k+1,k+22,k+21);}}}
 const shellGeo=new T.BufferGeometry();shellGeo.setAttribute('position',new T.Float32BufferAttribute(skin,3));shellGeo.setIndex(triangles);shellGeo.computeVertexNormals();shell.add(new T.Mesh(shellGeo,mcPaint));

 }
}

let aeroFoil=null, foilLoad=0;
function moveAeroFoil(dt){
  if(!aeroFoil)return;
  const speed=Math.abs(st.fwd);
  const target=clamp((speed-14)/29,0,1)*(st.braking?1:.38);
  foilLoad=lerp(foilLoad,target,1-Math.exp(-dt*4));
  const {pivot,posts,raised}=aeroFoil;
  pivot.position.y=.82+raised+foilLoad*.14;
  pivot.rotation.x=-(.06*Number(raised>0)+foilLoad*.61);
  for(const post of posts){const h=pivot.position.y-.74;post.scale.y=h;post.position.y=.74+h/2;}
}
function addActiveFoil(shell){
 const rows=[[0,-2.0824000000000003,-1.8259,0.7928000000000001],[0.05835714285714285,-2.081,-1.8075,0.7925000000000001],[0.1167142857142857,-2.0788,-1.7881,0.7926000000000001],[0.17507142857142854,-2.0753,-1.7844,0.7929],[0.2334285714285714,-2.0731,-1.7786000000000002,0.7931],[0.29178571428571426,-2.0667,-1.7694,0.7952],[0.3501428571428571,-2.0589,-1.7568000000000001,0.7989],[0.4085,-2.0414,-1.7348000000000001,0.8127000000000001],[0.4668571428571428,-2.0225,-1.7257,0.8237],[0.5252142857142857,-2.0018000000000002,-1.7064000000000001,0.8420000000000001],[0.5835714285714285,-1.9675,-1.6820000000000002,0.8593000000000001],[0.6419285714285714,-1.9273,-1.6278000000000001,0.8718],[0.7002857142857142,-1.8822,-1.6065,0.8821],[0.7586428571428571,-1.8470000000000002,-1.5975000000000001,0.8813000000000001],[0.817,-1.7504000000000002,-1.6124,0.8514]],profile=[],pos=[],uv=[],idx=[],ns=56,nr=18;
 for(let i=-rows.length+1;i<rows.length;i++){const k=Math.abs(i),a=rows[k],b=rows[Math.max(0,k-1)],c=rows[Math.min(rows.length-1,k+1)];
  profile.push({x:Math.sign(i)*a[0],back:(b[1]+2*a[1]+c[1])/4,front:(b[2]+2*a[2]+c[2])/4,y:(b[3]+2*a[3]+c[3])/4+.031});}
 const edge=prop=>new T.CatmullRomCurve3(profile.map(r=>new T.Vector3(r.x,r.y,r[prop])),false,'centripetal');
 const lead=edge('front'),trail=edge('back');
 for(let i=0;i<=ns;i++){const u=i/ns,L=lead.getPoint(u),R=trail.getPoint(u),tip=Math.min(1,.23+Math.min(u,1-u)*21);
  for(let j=0;j<=nr;j++){const t=2*Math.PI*j/nr,q=(1+Math.cos(t))*.5;
   pos.push(lerp(R.x,L.x,q),lerp(R.y,L.y,q)+.006*q+.016*tip*Math.sin(t),lerp(R.z,L.z,.5+(q-.5)*tip));uv.push(u,q);
   if(i<ns&&j<nr){const k=i*(nr+1)+j;idx.push(k,k+nr+1,k+1,k+1,k+nr+1,k+nr+2);}}
 }
 for(let j=1;j<nr-1;j++){idx.push(0,j+1,j);const k=ns*(nr+1);idx.push(k,k+j,k+j+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const pivot=new T.Group(),raised=CAR.id===4?.26:0;
 pivot.position.set(0,.82+raised,-1.83);shell.add(pivot);
 const wing=new T.Mesh(g,raised?MAT.dark:mcPaint);wing.position.set(0,-.82,1.83);
 wing.scale.x=raised?1.18:1;wing.castShadow=true;pivot.add(wing);
 const posts=[-.46,.46].map(x=>{
   const post=new T.Mesh(new T.CylinderGeometry(.022,.034,1,10),MAT.dark);
   post.position.set(x,.78,-1.83);shell.add(post);return post;
 });
 if(raised)for(const side of [-1,1]){
   const fin=new T.Mesh(rbox(.022,.14,.31,.009),mcPaint);fin.position.set(side*.95,.045,.13);pivot.add(fin);
 }
 aeroFoil={pivot,posts,raised};moveAeroFoil(0);

 for(const side of [-1,1]){const path=[];for(let i=0;i<=27;i++){const t=.19+.74*i/27,u=.5+side*t*.5,L=lead.getPoint(u),R=trail.getPoint(u);
 path.push(new T.Vector3(R.x,R.y-.003,R.z-.008));}const rail=new T.CatmullRomCurve3(path);shell.add(new T.Mesh(new T.TubeGeometry(rail,32,.009,8,false),LM.brake));}

}

function fitAxles(c){
 // Body widths sampled at each wheel arch. The mounted wheel includes the tyre, rim and hub.
 const widths=({0:[.963,.951],4:[.963,.951],2:[.971,.975],3:[.934,.955],5:[.934,.955]})[c.id]||[.734,.734];
 wheels.forEach((w,i)=>{
  const group=w.mc||w.bs||w.xs||w.lm;if(!group)return;
  const sign=i%2?-1:1;let outside=0,radius=0;group.traverse(o=>{const p=o.geometry?.attributes.position;if(!p)return;
   for(let k=0;k<p.count;k++){outside=Math.max(outside,sign*p.getX(k));radius=Math.max(radius,Math.hypot(p.getY(k),p.getZ(k)));}});
  w.spin.scale.x=1;const edge=widths[i>>1]-.025;
  const x=Math.min(c.tw,edge-outside);WP[i][0]=sign*x;w.piv.position.x=sign*x;
  w.fit={edge,outside,radius:Math.min(radius,.39),x,sign};vc.setWheelChassisConnectionPointCs(i,{x:sign*x,y:WP[i][1],z:WP[i][2]});
 });
}
function tuckSteeredWheel(w){
 if(!w.fit)return;const {edge,outside,radius,x,sign}=w.fit,angle=Math.abs(w.piv.rotation.y);
 w.piv.position.x=sign*Math.min(x,edge-outside*Math.cos(angle)-radius*Math.sin(angle));
}
function detailLenses(shell,c){
 if(c.id!==0&&c.id!==2&&c.id!==4)return;
 const isBMW=c.id===2,housing=new T.MeshPhysicalMaterial({color:0x19232a,metalness:.38,roughness:.23,clearcoat:1}),rearHousing=housing.clone();rearHousing.color.setHex(0x470d14);
 const lensParts=shell.children.filter(m=>m.isMesh&&(m.material===LM.head||m.material===LM.brake));
 const ray=new T.Raycaster(),dir=new T.Vector3(),guide=new T.Vector3();
 for(const rear of [false,true]){
  const parts=lensParts.filter(m=>m.material===(rear?LM.brake:LM.head));if(!parts.length)continue;
  for(const sd of [-1,1]){
   const graph=[];for(const m of parts){const p=m.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(sd*x>.18&&(!isBMW||rear||y>.46))graph.push([Math.abs(x),y,z]);}}
   if(!graph.length)continue;
   const min=Math.min(...graph.map(p=>p[0])),max=Math.max(...graph.map(p=>p[0]));
   function surface(u,h){
    const x=min+(max-min)*u,local=graph.filter(p=>Math.abs(p[0]-x)<Math.max(.025,(max-min)*.13));
    if(!local.length)local.push(graph.reduce((a,b)=>Math.abs(a[0]-x)<Math.abs(b[0]-x)?a:b));
    const lo=Math.min(...local.map(v=>v[1])),hi=Math.max(...local.map(v=>v[1])),y=lerp(lo,hi,h);
    const pt=local.reduce((a,b)=>Math.abs(a[1]-y)+Math.abs(a[0]-x)<Math.abs(b[1]-y)+Math.abs(b[0]-x)?a:b);
    const side=rear?-1:1;guide.set(sd*x,y,side*4);shell.localToWorld(guide);dir.set(0,0,-side).transformDirection(shell.matrixWorld);ray.set(guide,dir);
    const hit=ray.intersectObjects(parts,false)[0];const result=hit?shell.worldToLocal(hit.point):new T.Vector3(sd*x,y,pt[2]);result.z+=side*.014;return result;
   }
   const pattern=rear?[[.04,.66],[.26,.69],[.58,.64],[.88,.56],[.97,.77]]:isBMW?[[.06,.71],[.18,.28],[.35,.24],[.42,.67],[.52,.65],[.6,.28],[.77,.29],[.95,.74]]:[[.04,.52],[.27,.64],[.61,.7],[.96,.60]];
   const pts=pattern.map(([u,h])=>surface(u,h));const track=new T.CatmullRomCurve3(pts,false,'centripetal');
   if(!rear||isBMW){const led=new T.Mesh(new T.TubeGeometry(track,32,rear?.013:.009,6,false),rear?LM.brake:LM.drl);shell.add(led);}
   if(!rear){for(const u of [.29,.70]){const pos=surface(u,.58);const bezel=new T.Mesh(new T.SphereGeometry(1,16,8),housing);bezel.scale.set(.037,.026,.016);bezel.position.copy(pos);shell.add(bezel);
     const eye=new T.Mesh(new T.SphereGeometry(1,16,8),LM.head);eye.scale.set(.023,.017,.009);eye.position.copy(pos);eye.position.z+=.016;shell.add(eye);}}
  }
  parts.forEach(m=>m.material=rear?rearHousing:housing);
 }
}

// Curved glass surface in body coordinates. Blades and drop removal share one sweep.
const washer=(()=>{
 const group=new T.Group();model.add(group);
 const cv=document.createElement('canvas');cv.width=600;cv.height=240;const ctx=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
 const film=new T.Mesh(new T.BufferGeometry(),mat);film.renderOrder=8;group.add(film);
 const fracture=document.createElement('canvas');fracture.width=600;fracture.height=240;
 const ink=fracture.getContext('2d');let glassHits=0;
 function clearCracks(){ink.clearRect(0,0,600,240);glassHits=0;if(pane)draw(angle(phase),angle(phase));}
 function crack(side,severity){
   if(!pane||glassHits>=4)return;glassHits++;
   const x=clamp(300+side*215+(Math.random()-.5)*56,36,564),y=110+Math.random()*70;
   const count=10+Math.floor(Math.random()*5),reach=clamp(severity*2.8,27,86),rays=[];
   ink.beginPath();
   for(let i=0;i<count;i++){
     const a=(i+Math.random()*.6)*Math.PI*2/count,extent=reach*(.55+Math.random()*.65),nodes=[];
     ink.moveTo(x,y);
     for(let j=1;j<=4;j++){
       const b=a+(Math.random()-.5)*.21,px=x+Math.cos(b)*extent*j/4,py=y+Math.sin(b)*extent*j/4;
       ink.lineTo(px,py);nodes.push([px,py]);
       if(j===3){ink.lineTo(px+Math.cos(b+.45)*extent*.23,py+Math.sin(b+.45)*extent*.23);ink.moveTo(px,py);}
     }rays.push(nodes);
   }
   for(let i=0;i<count;i++)for(let j=0;j<2;j++)if(Math.random()<.65){ink.moveTo(...rays[i][j]);ink.lineTo(...rays[(i+1)%count][j]);}
   ink.strokeStyle='rgba(31,43,48,.84)';ink.lineWidth=1.65;ink.stroke();
   ink.strokeStyle='rgba(222,235,239,.9)';ink.lineWidth=.65;ink.stroke();draw(angle(phase),angle(phase));
 }
 const rubber=new T.MeshStandardMaterial({color:0x15191a,roughness:.63}),arm=new T.MeshStandardMaterial({color:0x444b4e,metalness:.46,roughness:.38});
 const blades=[.34,.72].map(pivot=>({pivot,segments:Array.from({length:6},(_,i)=>{const m=new T.Mesh(new T.CylinderGeometry(i?.005:.006,i?.005:.006,1,6),i?rubber:arm);group.add(m);return m;})}));
 let pane,phase=0,credit=0,elapsed=0;const drops=[];
 const up=new T.Vector3(0,1,0),P=new T.Vector3(),Q=new T.Vector3(),diff=new T.Vector3();
 function point(u,v,out){if(CAR.id===0||CAR.id===4){spiderScreen(u,v,out);out.y+=.007;out.z+=.009;return out;}const [bw,tw,y0,y1,z0,z1]=pane,s=u*2-1;
   return out.set(s*lerp(bw,tw,v),lerp(y0,y1,v)+.015*(1-s*s)+.009,lerp(z0,z1,v)-.095*s*s+.010);}
 function fit(c){
   pane=({6:[.75,.59,.73,1.16,1.01,.27],0:[.75,.59,.805,1.15,1.35,.48],4:[.75,.59,.805,1.15,1.35,.48],2:[.735,.61,.82,1.11,1.01,.12],5:[.42,.35,.67,.855,1.38,.32],3:[.42,.35,.67,.855,1.38,.32],1:[.43,.33,.68,.96,1.08,.29]})[c.id];
   const pts=[],uv=[],indices=[];for(let j=0;j<=8;j++)for(let i=0;i<=24;i++){const u=i/24,v=j/8;pts.push(...point(u,v,P).toArray());uv.push(u,v);if(i<24&&j<8){const k=j*25+i;indices.push(k,k+1,k+26,k,k+26,k+25);}}
   film.geometry.dispose();film.geometry=new T.BufferGeometry();film.geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3));film.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));film.geometry.setIndex(indices);film.geometry.computeBoundingSphere();drops.length=0;phase=credit=0;clearCracks();group.visible=true;
 }
 function angle(p){return -1.49+2.28*(1-Math.cos(2*Math.PI*p))*.5;}
 function tip(pivot,a,r){return [pivot+Math.sin(a)*r/600,1-(235-Math.cos(a)*r)/240];}
 function draw(prev,a){
   ctx.clearRect(0,0,600,240);
   for(let i=drops.length-1;i>=0;i--){const d=drops[i],wiped=blades.some(b=>{const dx=d.x-b.pivot*600,dy=235-d.y,r=Math.hypot(dx,dy),t=Math.atan2(dx,dy);return r>=40&&r<=199&&t>=Math.min(a,prev)-.021&&t<=Math.max(a,prev)+.021;});
    if(d.y>242||wiped){drops.splice(i,1);continue;}ctx.fillStyle='rgba(38,60,66,.38)';ctx.beginPath();ctx.ellipse(d.x,d.y,d.r,d.r*1.5,-.16,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(237,247,250,.78)';ctx.fillRect(d.x-.6,d.y-1,1,.8);}
   if(glassHits)ctx.drawImage(fracture,0,0);film.visible=!!(drops.length||glassHits);tex.needsUpdate=true;
   for(const b of blades)b.segments.forEach((m,i)=>{const r0=i?40+(i-1)*31.8:0,r1=i?40+i*31.8:112;point(...tip(b.pivot,a,r0),P);point(...tip(b.pivot,a,r1),Q);
    P.y+=.005;Q.y+=.005;diff.subVectors(Q,P);m.scale.y=diff.length();m.position.copy(P).lerp(Q,.5);m.quaternion.setFromUnitVectors(up,diff.normalize());});
 }
 function step(dt,k,speed){elapsed+=dt;if(elapsed<1/30)return;dt=Math.min(.12,elapsed);elapsed=0;if(!pane||(!k&&!phase&&!drops.length))return;
   const old=angle(phase);if(k>.06||phase>0){phase+=dt*(k>.6||speed>23?1.36:.74);if(phase>=1)phase=k>.06?phase%1:0;}
   credit+=dt*k*(52+Math.min(48,speed));while(credit>=1){credit--;if(drops.length<190)drops.push({x:Math.random()*600,y:Math.random()*239,r:.7+Math.random()*1.3});}
   for(const d of drops)d.y+=dt*(4+d.r*4+speed*.10);draw(old,angle(phase));
 }
 return {fit,step,crack,clearCracks};
})();

const selectOriginal=setCar;
const audiMaterials=upgrade.audi.map(upgradeMaterial);
setCar=function(c){
  selectOriginal(c);
  if(c.id!==6)return;
  bodyG.children.forEach(o=>o.visible=false);
  const group=new T.Group();
  bodyG.add(group);
  upgrade.audi.forEach((part,i)=>{
    const mesh=new T.Mesh(upgradeGeometry(part),audiMaterials[i]);
    mesh.castShadow=part.cat!=='glass';group.add(mesh);
  });
};
const selectFittedCar=setCar;
setCar=function(c){
  aeroFoil=null;foilLoad=0;wheels.forEach(w=>w.fit=null);refitWheels();selectFittedCar(c);
  const shell=LMH?.g || bodyG.children[bodyG.children.length-1];
  if(!shell)return;
  root.updateMatrixWorld(true);
  const lampBounds=[new T.Box3(),new T.Box3()],p=new T.Vector3();
  let largest=null, largestCount=0;
  shell.traverse(mesh=>{
    const geom=mesh.geometry;if(!geom)return;
    const pos=geom.attributes.position,mat=mesh.material;
    if([paint,mcPaint,bmPaint,lxPaint].includes(mat)){
      if(mat===mcPaint || mat===bmPaint)finishCoachwork(mesh);
      const uv=new Float32Array(pos.count*2);
      for(let i=0;i<pos.count;i++){uv[i*2]=.5+pos.getX(i)/(c.tw*2.6);uv[i*2+1]=.5+pos.getZ(i)/(c.hl*2.15);}
      geom.setAttribute('uv',new T.BufferAttribute(uv,2));mat.map=lvt;mat.needsUpdate=true;
      if(pos.count>largestCount){largestCount=pos.count;largest=mesh;}
    }
    if(mat===LM.head)for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i);root.worldToLocal(mesh.localToWorld(p));
      if(p.z>c.wf*.52&&Math.abs(p.x)>c.tw*.32)lampBounds[p.x<0?0:1].expandByPoint(p);
    }
  });
  fitAxles(c);detailLenses(shell,c);if(c.id===0||c.id===4){addActiveFoil(shell);addEngineDeck(shell);finishSpiderCabin(shell);}washer.fit(c);fitMarkerLamps(shell,c);
  if(largest){for(const attr of ['position','normal'])largest.geometry.setAttribute(attr,largest.geometry.attributes[attr].clone());CRASH.bind(largest);}
  lampBounds.forEach((bounds,i)=>{if(bounds.isEmpty())return;bounds.getCenter(p);p.z=bounds.max.z+.025;heads[i].position.copy(p);heads[i].userData.base=p.toArray();});
};


