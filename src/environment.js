/* ================= ENVIRONMENT (day / night) ================= */
const C = (h) => new T.Color(h), dayC = { top: C(0x3f86d6), hor: C(0xcfe3f5), fog: C(0xbfd6ea), sun: C(0xfff1dc) }, nightC = { top: C(0x040817), hor: C(0x1a2744), fog: C(0x0b1428), sun: C(0x7f9cff) };
{ const b = $('tdBtn'); b.addEventListener('click', () => { $('timeChoice').value=night>.5?'.53':'.92';applyTimeChoice(); b.blur(); }); setInterval(() => { b.innerHTML = night > 0.5 ? '&#9728; DAY' : '&#9790; NIGHT'; }, 300); }
function updateEnv() {
  if (!todHold) tod = (tod + dtG / 480) % 1; const ang = (tod - 0.25) * Math.PI * 2; SUNDIR.set(Math.cos(ang) * 0.8, Math.sin(ang), 0.45).normalize();
  const el = SUNDIR.y, k = 1 - T.MathUtils.smoothstep(el, -0.1, 0.2), dusk = Math.exp(-Math.pow(el * 5, 2)); night = k; LD.copy(el > 0.02 ? SUNDIR : MOON);
  skyMat.uniforms.uTop.value.copy(dayC.top).lerp(nightC.top, k); skyMat.uniforms.uHor.value.copy(dayC.hor).lerp(nightC.hor, k).lerp(DUSK, dusk * 0.7); skyMat.uniforms.uDay.value = 1 - k;
  scene.fog.color.copy(dayC.fog).lerp(nightC.fog, k).lerp(DUSK, dusk * 0.5); sun.color.copy(dayC.sun).lerp(nightC.sun, k).lerp(DUSK, dusk * 0.6); sun.intensity = el > 0.02 ? 0.35 + 2.65 * T.MathUtils.smoothstep(el, 0.02, 0.45) : 0.35; hemi.intensity = lerp(0.9, 0.3, k); lampLights(); if (beacon) beacon.visible = performance.now() % 1000 < 500;
  foundryGlow.emissiveIntensity=k*.76;
  for(const material of occupiedFacades)material.emissiveIntensity=k*.68;
  neighborhoodGlass.emissiveIntensity=k*.65;if(landmark.facade)landmark.facade.emissiveIntensity=k*.82;crownTrim.emissiveIntensity=.12+k*.84;winMat.emissiveIntensity = winMat2.emissiveIntensity = k * .63; farMat.emissiveIntensity = k * .32; lampMat.emissiveIntensity = lerp(0.1, 4, k); entMat.emissiveIntensity = k * .57; roofMat.emissiveIntensity = k * 4; poolMat.opacity = 0;
  renderer.toneMappingExposure = lerp(0.95, 1.25, k);
  v32_lampGlow.material.opacity=k*.73;v32_poolMat.opacity=k*.23;if(!RAIN.wet)roadSurfaceMat.roughness=lerp(.62,.38,k);
  if (Math.abs(k - envNight) > 0.12) { envNight = k; envRT && envRT.dispose(); envRT = pmrem.fromScene(envScene); scene.environment = envRT.texture; }
}

/* ===== WEATHER + WATER: rain toggle (T) with streaks, darker sky/fog, wet roads and rain audio; animated water normals; drifting clouds ===== */
const seaN = (() => {   // tileable wave normal map, scrolled every frame
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), im = g.createImageData(S, S), H = new Float32Array(S * S), TP = Math.PI * 2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let h = 0; for (const [fx, fy, a, ph] of [[2, 1, 1, 0], [3, 5, 0.6, 1.7], [7, 4, 0.35, 3.1], [11, 9, 0.2, 0.6], [5, 13, 0.18, 2.2]]) h += a * Math.sin(TP * (fx * x + fy * y) / S + ph); H[y * S + x] = h; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = H[y * S + (x + 1) % S] - H[y * S + (x + S - 1) % S], dy = H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x], l = Math.hypot(dx * 0.9, dy * 0.9, 1), i = (y * S + x) * 4;
    im.data[i] = (-dx * 0.9 / l * 0.5 + 0.5) * 255; im.data[i + 1] = (-dy * 0.9 / l * 0.5 + 0.5) * 255; im.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(380, 380); t.anisotropy = 4; return t;
})();
// Sample the island's actual seabed for a shelf of pale water and breaking wavelets.
const shelfHeights=new Uint8Array(TERRAIN_ROWS*TERRAIN_ROWS);
for(let z=0;z<TERRAIN_ROWS;z++)for(let x=0;x<TERRAIN_ROWS;x++)
  shelfHeights[z*TERRAIN_ROWS+x]=Math.round(255*clamp((terrainHeights[x*TERRAIN_ROWS+z]+17)/18,0,1));
const shelfMap=new T.DataTexture(shelfHeights,TERRAIN_ROWS,TERRAIN_ROWS,T.RedFormat);
shelfMap.minFilter=shelfMap.magFilter=T.LinearFilter;shelfMap.needsUpdate=true;
const tideClock={value:0};
sea.material.onBeforeCompile=shader=>{
  shader.uniforms.shelfMap={value:shelfMap};shader.uniforms.tideTime=tideClock;
  shader.vertexShader='varying vec2 coastXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoastXZ=position.xz;');
  shader.fragmentShader='varying vec2 coastXZ; uniform sampler2D shelfMap; uniform float tideTime;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float seabed=texture2D(shelfMap,(coastXZ/6000.+.5)*(400./401.)+.5/401.).r*18.-17.;
    float depth=max(0.,-1.5-seabed), shelf=exp(-depth*.32);
    float wave=sin(depth*5.2-tideTime*1.5+sin(dot(coastXZ,vec2(.24,.31))));
    float foam=smoothstep(.54,.96,wave)*exp(-depth*1.85);
    diffuseColor.rgb=mix(vec3(.012,.068,.109),vec3(.092,.29,.27),shelf);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.73,.68),foam*.74);`);
};
sea.material.normalMap = seaN; sea.material.normalScale.set(0.55, 0.55); sea.material.needsUpdate = true;
const RAIN = { on: false, k: 0, n: 1400, far: 950, wet: false, rb: roadSurfaceMat.roughness, rc: roadSurfaceMat.color.clone() }, RD = new Float32Array(RAIN.n * 3), RP = new Float32Array(RAIN.n * 6);
for (let i = 0; i < RAIN.n; i++) { RD[3 * i] = (Math.random() - 0.5) * 44; RD[3 * i + 1] = Math.random() * 30; RD[3 * i + 2] = (Math.random() - 0.5) * 44; }
const rainGeo = new T.BufferGeometry(); rainGeo.setAttribute('position', new T.BufferAttribute(RP, 3)); rainGeo.setDrawRange(0, 0);
const rainMesh = new T.LineSegments(rainGeo, new T.LineBasicMaterial({ color: 0xb8cadb, transparent: true, opacity: 0.4, depthWrite: false, fog: false })); rainMesh.frustumCulled = false; rainMesh.visible = false; scene.add(rainMesh);
const RAIN_GRAY = new T.Color(); let rainAu = null;
let stormCountdown=7,lightning=0,fogBank=0,thunderDelay=-1;
let cloudCover=0,weatherAge=0,weatherFront=0;
const weatherSequence=['clear','cloudy','rain','storm','cloudy','fog'];
function applyTimeChoice(){
  if(touring)return;
  const value=$('timeChoice').value;
  todHold=value!=='cycle'; if(todHold)tod=Number(value);
}
$('timeChoice').oninput=applyTimeChoice;
function weatherTarget(dt){
  if(touring)return RAIN.on?'rain':'clear';
  let mode=$('weatherChoice').value;
  if(mode==='dynamic'){
    if(!inMenu)weatherAge+=dt;
    if(weatherAge>=85){weatherAge-=85;weatherFront=(weatherFront+1)%weatherSequence.length;}
    mode=weatherSequence[weatherFront];
  }
  RAIN.on=mode==='rain'||mode==='storm';
  return mode;
}
addEventListener('keydown', e => {
  if (!inMenu && !e.repeat && e.code==='KeyT') $('weatherChoice').value=RAIN.on?'clear':'rain';
});
function weatherStep(dt) {
  islandLife(dt);stepLandmarks(performance.now()*.001);
  const tt = performance.now() / 1000; tideClock.value=tt; skyMat.uniforms.uT.value = tt; seaN.offset.set(tt * 0.004, tt * 0.0025);
  for (let i = 0; i < airportWindsocks.length; i++) {
    const sock = airportWindsocks[i];
    sock.rotation.y = -.55 + .18 * Math.sin(tt * .43 + i);
    sock.rotation.z = -.11 + RAIN.k * .23 + .045 * Math.sin(tt * 3.5 + i);
  }
  for (let i = 0; i < channelBuoys.length; i++) {
    const buoy = channelBuoys[i];
    if (Math.abs(camera.position.x - buoy.position.x) + Math.abs(camera.position.z - buoy.position.z) > 1150) continue;
    const swell = Math.sin(tt * 1.15 + i * 2);
    buoy.position.y = sea.position.y + (.11 + RAIN.k * .11) * swell;
    buoy.rotation.z = .07 * Math.sin(tt * .84 + i); buoy.rotation.x = .05 * swell;
  }
  const weather=weatherTarget(dt);
  fogBank+=((weather==='fog'?1:0)-fogBank)*(1-Math.exp(-dt*.7));
  if(weather==='storm'){stormCountdown-=dt;if(stormCountdown<=0){lightning=1;stormCountdown=9+Math.random()*17;thunderDelay=.8+Math.random()*2;}}
  lightning*=Math.exp(-dt*8);
  if(thunderDelay>=0 && (thunderDelay-=dt)<0 && A && !inMenu){
    const ctx=A.ctx,noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),t=ctx.currentTime;
    noise.buffer=A.nb;noise.loop=true;filter.type='lowpass';filter.frequency.value=140;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.7,t+.18);gain.gain.exponentialRampToValueAtTime(.001,t+3);
    noise.connect(filter);filter.connect(gain);gain.connect(A.out);noise.start();noise.stop(t+3.1);
  }
  const targetCover=RAIN.on?1:weather==='cloudy'?.8:0;
  cloudCover+=(targetCover-cloudCover)*(1-Math.exp(-dt*.36));
  skyMat.uniforms.uCover.value=cloudCover;
  RAIN.k += ((RAIN.on ? 1 : 0) - RAIN.k) * Math.min(1, dt * 0.6); if (RAIN.k < 0.005 && !RAIN.on) RAIN.k = 0; const k = RAIN.k; surfaceWater += (k - surfaceWater) * (1 - Math.exp(-dt * (k > surfaceWater ? 0.7 : 0.09)));
  if (A && !rainAu) { const x = A.ctx, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(), s2 = x.createBufferSource(), f2 = x.createBiquadFilter(), g2 = x.createGain();
    s.buffer = s2.buffer = A.nb; s.loop = s2.loop = true; f.type = 'bandpass'; f.frequency.value = 2800; f.Q.value = 0.45; f2.type = 'lowpass'; f2.frequency.value = 380; g.gain.value = g2.gain.value = 0;
    s.connect(f); f.connect(g); g.connect(A.out); s2.connect(f2); f2.connect(g2); g2.connect(A.out); s.start(); s2.start(0, 0.7); rainAu = { g, g2 }; }
  if (rainAu) { const now = A.ctx.currentTime, m = inMenu ? 0 : k; rainAu.g.gain.setTargetAtTime(m * 0.18 + (inMenu ? 0 : Math.min(Math.abs(st.fwd) / 40, 1) * surfaceWater * 0.28), now, 0.3); rainAu.g2.gain.setTargetAtTime(m * 0.35, now, 0.3); }
  RAIN.far=camera.far/1.1;
  scene.fog.far=RAIN.far*(1-.24*cloudCover-.28*k)*(1-.80*fogBank);
  scene.fog.near=scene.fog.far*(.40-.19*k);
  sun.intensity*=1-.66*cloudCover;
  hemi.intensity*=1-.11*cloudCover;
  RAIN_GRAY.set(0x919ba5).multiplyScalar(1-.84*night);
  scene.fog.color.lerp(RAIN_GRAY,.68*cloudCover);
  skyMat.uniforms.uTop.value.lerp(RAIN_GRAY,.78*cloudCover);
  skyMat.uniforms.uHor.value.lerp(RAIN_GRAY,.82*cloudCover);
  hemi.intensity+=lightning*2.7;sun.intensity+=lightning*4;skyMat.uniforms.uHor.value.addScalar(lightning*.7);scene.fog.color.addScalar(lightning*.42);
  RAIN.wet=k>0;
  if(!RAIN.wet){rainMesh.visible=false;roadSurfaceMat.color.copy(RAIN.rc);roadSurfaceMat.envMapIntensity=1;return;}
  roadSurfaceMat.roughness = lerp(RAIN.rb, 0.28, k); roadSurfaceMat.envMapIntensity = 1 + 1.2 * k; roadSurfaceMat.color.copy(RAIN.rc).multiplyScalar(1 - 0.3 * k);
  const cn = Math.floor(RAIN.n * k), cp = camera.position, lv = body.linvel(); rainMesh.visible = cn > 0; rainMesh.material.opacity = 0.45 * k; rainMesh.material.color.set(0xb8cadb).multiplyScalar(1 - 0.7 * night);
  for (let i = 0; i < cn; i++) {
    let y = RD[3 * i + 1] - (24 + (i % 7)) * dt; if (y < 0) y += 30; RD[3 * i + 1] = y; const x = cp.x + RD[3 * i], wy = cp.y - 10 + y, z = cp.z + RD[3 * i + 2];
    RP[6 * i] = x; RP[6 * i + 1] = wy; RP[6 * i + 2] = z; RP[6 * i + 3] = x - lv.x * 0.025 + 0.15; RP[6 * i + 4] = wy + 0.9; RP[6 * i + 5] = z - lv.z * 0.025;   // streaks lean back with the car's speed
  }
  rainGeo.attributes.position.needsUpdate = true; rainGeo.setDrawRange(0, cn * 2);
}
// Use the same dusk threshold for traffic lenses, projected beams and auto low beams.
function autoHeadlights(){return night+RAIN.k*0.4>0.35;}
const TRAFFIC_BEAM_RANGE=20;
const trafficSpots=Array.from({length:3},()=>{
  const light=new T.SpotLight(0xf3f6ff,0,TRAFFIC_BEAM_RANGE,0.39,0.72,2);scene.add(light,light.target);return light;
});
const beamTexture=cvTex(g=>{
  for(let y=0;y<256;y++){
    const t=y/255,width=7+95*t;const band=g.createLinearGradient(128-width,0,128+width,0);
    const a=0.58*(1-t)**1.65*Math.min(1,t*22);
    band.addColorStop(0,'transparent');band.addColorStop(.5,'rgba(218,231,255,'+a+')');band.addColorStop(1,'transparent');
    g.fillStyle=band;g.fillRect(0,y,256,1);
  }
},1);
for(const [key,model] of Object.entries(VEHM.veh)){
  model.emitters=['hdL','hdR'].map(role=>{
    if(upgrade.cars[key]){
      const lamp=VM[key]?.find(p=>p.r===role);
      if(!lamp)return new T.Vector3((role==='hdL'?1:-1)*model.w*.35,model.h*.42,model.l*.44);
      lamp.m.geometry.computeBoundingBox();return lamp.m.geometry.boundingBox.getCenter(new T.Vector3());
    }
    const part=model.parts.find(p=>p.r===(sedanFlip(key)?reverseOptics[role]:role)),pos=new Float32Array(VEHB.buffer,VEHB.byteOffset+part.p,part.n*3),center=new T.Vector3();
    for(let i=0;i<pos.length;i+=3){center.x+=pos[i];center.y+=pos[i+1];center.z+=pos[i+2];}
    center.multiplyScalar(1/part.n);if(sedanFlip(key)){center.x*=-1;center.z*=-1;}return center;
  });
}
const fleetBeams=new T.InstancedMesh(new T.PlaneGeometry(8,TRAFFIC_BEAM_RANGE).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:beamTexture,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}),cars.length*2);
fleetBeams.frustumCulled=false;fleetBeams.count=0;scene.add(fleetBeams);
const busStopLamps=new T.InstancedMesh(new T.SphereGeometry(1,12,6),new T.MeshBasicMaterial(),Math.max(1,2*(vCnt.citybus||0)));
busStopLamps.frustumCulled=false;scene.add(busStopLamps);
const spray=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:cvTex(g=>{const f=g.createRadialGradient(128,132,0,128,132,122);f.addColorStop(0,'rgba(195,210,218,.28)');f.addColorStop(1,'transparent');g.fillStyle=f;g.fillRect(0,0,256,256);},1),transparent:true,depthWrite:false}),2*(cars.length+1));
spray.frustumCulled=false;scene.add(spray);
const fxDummy=new T.Object3D(),busColor=new T.Color();
function fleetWeather(){
  const on=autoHeadlights(),near=[];let beams=0,buses=0,mist=0;
  function plume(x,y,z,yaw,width,length,v){
    if(surfaceWater<0.04||v<3)return;
    const s=Math.sin(yaw),c=Math.cos(yaw),size=Math.min(3.6,v*.105)*surfaceWater;
    for(const sign of [-1,1]){
      fxDummy.position.set(x-s*(length*.43+size*.38)+c*sign*width*.38,y+.23+size*.15,z-c*(length*.43+size*.38)-s*sign*width*.38);
      fxDummy.quaternion.copy(camera.quaternion);fxDummy.scale.set(.45+size, .22+size*.62,1);fxDummy.updateMatrix();spray.setMatrixAt(mist++,fxDummy.matrix);
    }
  }
  for(const car of cars){
    if(car.parked||car.wreck)continue;
    const dist=(car.x-camera.position.x)**2+(car.z-camera.position.z)**2;
    if(dist>Math.min(camera.far,240+crowdD*160)**2)continue;
    const model=VEHM.veh[car.m],c=Math.cos(car.yaw),s=Math.sin(car.yaw);
    if(on){
      if(dist<90**2)near.push([dist,car]);
      for(const lamp of model.emitters){
        const forward=lamp.z+TRAFFIC_BEAM_RANGE*.5, across=lamp.x;
        fxDummy.position.set(car.x+s*forward+c*across,car.y+.065,car.z+c*forward-s*across);
        fxDummy.rotation.set(0,car.yaw,0);fxDummy.scale.set(1,1,1);fxDummy.updateMatrix();fleetBeams.setMatrixAt(beams++,fxDummy.matrix);
      }
    }
    if(car.m==='citybus'){
      for(const side of [-1,1]){
        const w=side*model.w*.41;fxDummy.position.set(car.x-s*(model.l*.5+.016)+c*w,car.y+model.h*.33,car.z-c*(model.l*.5+.016)-s*w);
        fxDummy.scale.set(.113,.19,.045);fxDummy.rotation.set(0,car.yaw,0);fxDummy.updateMatrix();
        busStopLamps.setMatrixAt(buses,fxDummy.matrix);busColor.setRGB(car.brk||car.stun>0?4:on?1.05:.19,.008,.003);busStopLamps.setColorAt(buses++,busColor);
      }
    }
    if(dist<65**2)plume(car.x,car.y,car.z,car.yaw,model.w,model.l,car.v);
  }
  const p=root.position, front=new T.Vector3(0,0,1).applyQuaternion(root.quaternion);
  plume(p.x,p.y-.8,p.z,Math.atan2(front.x,front.z),CAR.tw*2,CAR.hl*2,Math.abs(st.fwd));
  for(const [mesh,count] of [[spray,mist],[fleetBeams,beams],[busStopLamps,buses]]){mesh.count=count;mesh.visible=count>0;mesh.instanceMatrix.needsUpdate=true;}
  if(busStopLamps.instanceColor)busStopLamps.instanceColor.needsUpdate=true;
  near.sort((a,b)=>a[0]-b[0]);trafficSpots.forEach((l,i)=>{
    const car=near[i]?.[1];l.intensity=car?180*(1-Math.min(1,near[i][0]/8100)):0;if(!car)return;
    const d=VEHM.veh[car.m],s=Math.sin(car.yaw),c=Math.cos(car.yaw),f=(d.emitters[0].z+d.emitters[1].z)*.5;
    l.position.set(car.x+s*f,car.y+(d.emitters[0].y+d.emitters[1].y)*.5,car.z+c*f);l.target.position.set(car.x+s*(f+TRAFFIC_BEAM_RANGE),car.y+.05,car.z+c*(f+TRAFFIC_BEAM_RANGE));
  });
}
const runLap={angle:null,progress:0,time:0,lap:1,best:Infinity,last:0};
function clearLap(){Object.assign(runLap,{angle:null,progress:0,time:0,lap:1,best:Infinity,last:0});}
$('trk').addEventListener('input',clearLap);
function telemetry(dt){
  $('coolant').textContent=Math.round(engineTemp)+'°C';
  const p=root.position,x=(p.x-VX)/TRACK_RX,z=(p.z-VZ)/TRACK_RZ, r=Math.hypot(x,z);
  const active=$('trk').value==='Circuit';
  if(!active){$('sessionMode').textContent='FREE DRIVE';$('lapTime').textContent='';return;}
  const lap=runLap, ang=Math.atan2(z,-x);
  if(Math.abs(r-1)>.11){lap.angle=null;lap.progress=0;lap.time=0;}
  else if(!inMenu){
    if(lap.angle===null){if(Math.abs(ang)<.1){lap.angle=ang;lap.progress=ang;lap.time=0;}}
    else {const d=Math.atan2(Math.sin(ang-lap.angle),Math.cos(ang-lap.angle));lap.angle=ang;
      if(Math.abs(d)>.25){lap.angle=null;lap.progress=0;lap.time=0;}
      else {lap.time+=dt;lap.progress+=d;if(lap.progress>=Math.PI*2){lap.progress-=Math.PI*2;lap.last=lap.time;lap.best=Math.min(lap.best,lap.time);lap.time=0;lap.lap++;}}
    }
  }
  $('sessionMode').textContent='SOLO  P1/1   LAP '+lap.lap;
  const stamp=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0');
  $('lapTime').textContent=(lap.angle===null?'START LINE':stamp(lap.time))+(isFinite(lap.best)?'  PB '+stamp(lap.best):'');
}
document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{
  const tb=b.dataset.tab;$('mapTab').hidden=tb!=='map';$('garageTab').hidden=tb!=='garage';$('settingsTab').hidden=tb!=='settings';$('phoneTab').hidden=tb!=='phone';
  document.querySelectorAll('.tabs button').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));
});
// Track all paved surfaces, including elevated roads that clone the base asphalt.
const pavement=new Set([roadSurfaceMat]);
const pavedMaps = new Set([asphalt, ...Object.values(roadFinishes)]);
scene.traverse(o=>{const m=o.material;if(m?.isMeshStandardMaterial&&pavedMaps.has(m.map))pavement.add(m);});
const aggregateTex=(()=>{const cv=document.createElement('canvas');cv.width=cv.height=512;const g=cv.getContext('2d'),px=g.createImageData(512,512),r=mb(903);for(let i=0;i<px.data.length;i+=4){const k=r(),v=Math.round(108+49*r()+(k>.94?53:k<.08?-38:0));px.data[i]=px.data[i+1]=px.data[i+2]=v;px.data[i+3]=255;}g.putImageData(px,0,0);const t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(16,renderer.capabilities.getMaxAnisotropy());return t;})();
const waterUniform={value:0},glassWater={value:0},glassClock={value:0};
for(const mat of pavement){
  mat.onBeforeCompile=shader=>{
    shader.uniforms.surfaceFilm=waterUniform;shader.uniforms.roadGrain={value:aggregateTex};
    shader.vertexShader='varying vec2 pavementXZ;\n'+shader.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\npavementXZ=(modelMatrix*vec4(transformed,1.)).xz;');
    shader.fragmentShader='uniform sampler2D roadGrain; uniform float surfaceFilm; varying vec2 pavementXZ;\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat patchiness=sin(pavementXZ.x*.43+sin(pavementXZ.y*.27))*cos(pavementXZ.y*.61)+.34*sin(dot(pavementXZ,vec2(.87,.59)));float film=surfaceFilm*smoothstep(-.73,.55,patchiness); roughnessFactor=mix(roughnessFactor,.105,film);float grain=texture2D(roadGrain,pavementXZ*.61).r;roughnessFactor=clamp(roughnessFactor+(grain-.52)*.32, .075,1.);diffuseColor.rgb*=(1.-film*.28)*(.73+grain*.51);');
  };mat.needsUpdate=true;
}
for(const mat of [bmGlass,glassMat,vGlass]){
  mat.onBeforeCompile=shader=>{
    shader.uniforms.glassWater=glassWater;shader.uniforms.glassTime=glassClock;
    shader.vertexShader='varying vec3 paneLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaneLocal=position;');
    shader.fragmentShader='uniform float glassWater,glassTime;varying vec3 paneLocal;\n'+shader.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nvec2 rainUV=vec2(paneLocal.x+.71*paneLocal.z,paneLocal.y)*vec2(74.,68.);rainUV.y+=glassTime*.48;vec2 cell=floor(rainUV);float seed=fract(sin(dot(cell,vec2(31.7,82.3)))*4375.11); vec2 bead=fract(rainUV)-vec2(.24+seed*.49,.51);float rim=(1.-smoothstep(.06,.215,length(bead*vec2(1.,.79))))*step(.58,seed)*glassWater;normal=normalize(normal+vec3(bead*.85,0.)*rim);');
  };mat.needsUpdate=true;
}


// A world-space irradiance atlas lights the road for every fixture at once.
const streetNight={value:0},atlasSize=1024,lampExtent=1800;
const luxCanvas=document.createElement('canvas');luxCanvas.width=luxCanvas.height=atlasSize;
const lux=luxCanvas.getContext('2d');lux.fillStyle='black';lux.fillRect(0,0,atlasSize,atlasSize);lux.globalCompositeOperation='lighter';
for(const [x,z,dx,dz] of poles){const u=((x+dx*4)/lampExtent+.5)*atlasSize,v=(.5-(z+dz*4)/lampExtent)*atlasSize,r=21*atlasSize/lampExtent;
 const g=lux.createRadialGradient(u,v,0,u,v,r);g.addColorStop(0,'#dddddd');g.addColorStop(.43,'#707070');g.addColorStop(1,'#000');lux.fillStyle=g;lux.fillRect(u-r,v-r,2*r,2*r);}
const lampAtlas=new T.CanvasTexture(luxCanvas);
for(const mat of new Set([...pavement,winMat,winMat2])){
 const original=mat.onBeforeCompile.bind(mat),key=mat.customProgramCacheKey();mat.customProgramCacheKey=()=>key+'street-atlas';
 mat.onBeforeCompile=sh=>{original(sh);sh.uniforms.streetField={value:lampAtlas};sh.uniforms.streetNight=streetNight;
 sh.vertexShader='varying vec3 streetPos;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvec4 streetVertex=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nstreetVertex=instanceMatrix*streetVertex;\n#endif\nstreetPos=(modelMatrix*streetVertex).xyz;');
 sh.fragmentShader='varying vec3 streetPos;uniform sampler2D streetField;uniform float streetNight;\n'+sh.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nvec2 roadUV=streetPos.xz/1800.+.5;float lamp=texture2D(streetField,roadUV).r*streetNight*(1.-smoothstep(5.,20.,streetPos.y))*float(all(lessThan(abs(roadUV-.5),vec2(.5))));reflectedLight.indirectDiffuse+=vec3(.85,.65,.42)*lamp*(diffuseColor.rgb+.048);');
 };mat.needsUpdate=true;
}
let garageKey=-1;
function updateGarageStats(){if(inMenu&&garageKey!==CAR.id){garageKey=CAR.id;$('garagePower').textContent=Math.round(carStats(CAR).hp)+' hp';$('garageDrive').textContent=CAR.awd?'AWD':'RWD';$('garageRPM').textContent=CAR.rl+' rpm';}}
function roadEffects(dt){updateGarageStats();streetNight.value=night;waterUniform.value=surfaceWater;glassWater.value=RAIN.k;glassClock.value+=dt;fleetWeather();washer.step(dt,RAIN.k,Math.abs(st.fwd));telemetry(dt);}


