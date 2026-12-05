/* ================= SHOWROOM: every number is computed from the same model drive() uses ================= */
const CATS = { 0: 'Hypercar', 1: 'Classic muscle car', 2: 'Racing car', 3: 'Classic car', 4: 'Track spider', 5: 'Endurance prototype', 6: 'Road coupe' }, statCache = {};
function carStats(c) {
  if (statCache[c.id]) return statCache[c.id];
  const cv = r => 1 - Math.pow((r - c.rl * 0.65) / (c.rl * 0.65), 2) * 0.55; let pkW = 0, pkRpm = 0, pkT = 0, pkTr = 0;
  for (let r = 3000; r <= c.rl; r += 50) { const tq = TQ * c.k * cv(r), w = tq * r * Math.PI / 30; if (w > pkW) { pkW = w; pkRpm = r; } if (tq > pkT) { pkT = tq; pkTr = r; } }
  const dt = 0.005; let v = 0, g = 1, t = 0, t100 = 0, t200 = 0;
  for (let i = 0; i < 30000; i++) {
    let wr = v / R_W * 9.549 * GEAR[g] * FINAL; if (wr > c.rl * 0.88 && g < 6) g++; wr = v / R_W * 9.549 * GEAR[g] * FINAL;
    const F = (wr > c.rl - 100 ? 0 : TQ * cv(Math.max(wr, 3000)) * GEAR[g] * FINAL / R_W) * c.k * 0.95, a = (F - 0.86 * c.cd * v * v) / c.m - 0.03 * v;
    v += a * dt; t += dt; if (!t100 && v >= 27.78) t100 = t; if (!t200 && v >= 55.56) t200 = t; if (a < 0.01 && v > 10) break;
  }
  let bv = 27.78, bd = 0; while (bv > 0.1) { const a = 10.5 * c.br + 0.86 * c.cd * bv * bv / c.m + 0.03 * bv; bv -= a * dt; bd += bv * dt; }
  return statCache[c.id] = { hp: pkW / 745.7, pkRpm, pkT, pkTr, t100, t200, top: v * 3.6, brk: bd, dfKg: 0.8 * c.df * 55.56 * 55.56 / 9.81 };
}
function statsHTML(c) {
  const s = carStats(c), r = (a, b) => '<tr><td>' + a + '</td><td>' + b + '</td></tr>';
  return '<h3>' + c.n + '</h3><div class="cat">' + (CATS[c.id] || 'Car').toUpperCase() + '</div><table>' +
    r('Power', Math.round(s.hp) + ' hp @ ' + s.pkRpm + ' rpm') + r('Peak torque', Math.round(s.pkT) + ' N·m @ ' + s.pkTr + ' rpm') + r('Top speed', Math.round(s.top) + ' km/h') +
    r('0–100 km/h', s.t100.toFixed(1) + ' s') + r('0–200 km/h', s.t200 ? s.t200.toFixed(1) + ' s' : 'not reached') + r('100–0 km/h', s.brk.toFixed(0) + ' m') + r('Weight', c.m + ' kg') + r('Power / weight', Math.round(s.hp / c.m * 1000) + ' hp/t') +
    r('Drivetrain', c.awd ? 'AWD' : 'RWD (rear-driven)') + r('Engine', 'Redline ' + c.rl + ' rpm · idle ' + c.idle + (c.snd && c.snd.t > 0 ? '<br>Turbo whistle (audio only, no extra boost model)' : '<br>Naturally aspirated sound')) +
    r('Transmission', '6-speed automatic<br>ratios ' + GEAR[1] + ' – ' + GEAR[6] + ', final ' + FINAL) + r('Aero', 'Cd factor ' + c.cd + ' · downforce ' + Math.round(s.dfKg) + ' kg @ 200 km/h') +
    r('Grip (rear / front)', c.grip + ' / ' + (c.grip + 1.5)) + r('Steering / suspension', c.st + ' / stiffness ' + c.sp + ', damping ' + c.dm) + '</table>' +
    '<div class="nt">Computed by running this car through the same drivetrain, gearing, drag and braking numbers the physics uses (full tank, engine-limited, no tyre-slip model). Handling modes (Beginner / Normal / Simulation) change grip and stability assists, not these figures.</div>' +
    '<button id="shwPrev">&#9664; Prev</button><button id="shwNext">Next &#9654;</button><button id="shwExit">Exit</button>';
}
function showroom(on) { if(on && touring){leaveTour();openMenu();} INSP.on = on; $('insp').classList.toggle('on', on); if (on) { inspView('3/4'); window.__inspRefresh && window.__inspRefresh(); } else LS.f = {}; }
$('shwBtn').onclick = () => showroom(!INSP.on);
{ const shw = document.createElement('div'); shw.id = 'shw'; document.body.appendChild(shw); let key = -1;
  shw.addEventListener('click', e => { const id = e.target.id; if (id === 'shwNext') { nextCar(); $('cn').textContent = CAR.n; } else if (id === 'shwPrev') { setCar(CARS[(CARS.indexOf(CAR) + CARS.length - 1) % CARS.length]); $('cn').textContent = CAR.n; } else if (id === 'shwExit') showroom(false); window.__inspRefresh && window.__inspRefresh(); });
  setInterval(() => { const on = INSP.on && inMenu; shw.classList.toggle('on', on); $('menu').classList.toggle('shw', on); if (on && key !== CAR.id) { key = CAR.id; shw.innerHTML = statsHTML(CAR); } }, 200); }
await stage(95, 'Preparing race');
$('showPerf').onchange=()=> $('perf').classList.toggle('debug',$('showPerf').checked);
const QP = [{ rs: 0.7, sh: 0, vd: 600, cd: 0.25, rf: 0, an: 1 }, { rs: 1, sh: 1, vd: 900, cd: 0.5, rf: 0, an: 4 }, { rs: 1, sh: 2, vd: 1300, cd: 0.8, rf: 1, an: 8 }, { rs: 1, sh: 3, vd: 2400, cd: 1, rf: 3, an: 16 }, { rs: 2, sh: 4, vd: 4000, cd: 1, rf: 4, an: 32 }];
QP[6]={rs:1.25,sh:3,vd:3000,cd:.9,rf:3,an:16};
function applyQ(g) { const q = QP[g]; if(g===4||g===6){DRS.k=1;DRS.up=0;$('auto').checked=false;} if (!q) { applyCustom(); return; } $('rfl').value = q.rf; $('ani').value = q.an; $('rs').value = q.rs; $('vd').value = q.vd; $('cdn').value = q.cd; $('shd').value = q.sh; applyCustom(); }
function updateSettingReadouts() { $('rsOut').textContent = (+$('rs').value).toFixed(2) + '×'; $('vdOut').textContent = $('vd').value + ' m'; $('cdnOut').textContent = Math.round(+$('cdn').value * 100) + '%'; $('volOut').textContent = $('vol').value + '%'; $('cdOut').textContent = $('cd').value + ' m'; $('chOut').textContent = $('ch').value + ' m'; }
const DRS = { k: 1, min: 0.55, up: 0, cpu: false };
function drsStep(fps, gpu) { DRS.cpu = !gpu; if (inMenu || !$('auto').checked) return; let k = DRS.k;
  if (fps < 42 && (gpu || fps < 26)) { k = Math.max(DRS.min, k - (fps < 30 ? 0.15 : 0.08)); DRS.up = 0; }
  else if ((fps > 57 || !gpu) && k < 1 && ++DRS.up >= 6) { k = Math.min(1, k + 0.05); DRS.up = 0; }
  if (Math.abs(k - DRS.k) > 1e-3) { DRS.k = k; renderer.setPixelRatio(Math.min(Math.min(devicePixelRatio, 2) * +$('rs').value, 2.75) * k); resize(); } }
function applyCustom() { summerFoliage.visible=+$("gfx").value>=3;heads[0].castShadow=false; sun.shadow.bias=-0.0003; sun.shadow.normalBias=0.05; heads[0].shadow.mapSize.set(512,512);heads[0].shadow.bias=-0.0004;heads[0].shadow.normalBias=.025; updateSettingReadouts(); const rs = +$('rs').value, vd = +$('vd').value, sh = +$('shd').value; crowdD = +$('cdn').value; renderer.setPixelRatio(Math.min(Math.min(devicePixelRatio, 2) * rs, 2.75) * DRS.k); resize(); sun.castShadow = sh > 0; if (sh) { const s = Math.min(renderer.capabilities.maxTextureSize,[0,1024,2048,4096,8192][sh]); if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); if (sun.shadow.map) sun.shadow.map.dispose(); sun.shadow.map = null; } } RAIN.far = vd; scene.fog.far = vd; scene.fog.near = vd * 0.4; camera.far = vd * 1.1; sky.scale.setScalar(Math.min(1.6, camera.far * 0.9 / 900)); camera.updateProjectionMatrix(); applyGfxExtra(); }
let pf = 0, pn = 0, lowT = 0;
function perfTick(dt) { pf += dt; pn++; if (pf > 0.5) { const fps = pn / pf; drsStep(fps, (PROF.phys + PROF.upd + PROF.rend + PROF.refl) / pn < 0.7 * 1000 * pf / pn); $('perf').textContent = Math.round(fps) + ' FPS | ' + (1000 * pf / pn).toFixed(1) + ' ms | res ' + Math.round(DRS.k * 100) + '% | ' + PROF.calls + ' calls | ' + (PROF.tris / 1000 | 0) + 'k tris | cpu ms: phys ' + (PROF.phys / pn).toFixed(1) + ' update ' + (PROF.upd / pn).toFixed(1) + ' draw ' + (PROF.rend / pn).toFixed(1) + ' reflect ' + (PROF.refl / pn).toFixed(1) + ((PROF.phys + PROF.upd + PROF.rend + PROF.refl) / pn < 0.7 * 1000 * pf / pn ? ' -> GPU-bound' : ' -> CPU-bound'); PROF.phys = PROF.upd = PROF.rend = PROF.refl = 0; lowT = fps < 38 && !inMenu ? lowT + 0.5 : 0; if (lowT >= 3 && $('auto').checked && (DRS.k <= DRS.min + 0.01 || DRS.cpu)) { lowT = 0; const g = +$('gfx').value; if (g > 0 && g < 5) { $('gfx').value = g - 1; applyQ(g - 1); } } pf = pn = 0; } }
function paintHex() { const c = $('pntc'); return window.__paintCustom && c ? c.value : $('pnt').value; }
$('pnt').addEventListener('input', () => { window.__paintCustom = false; $('pntc').value = $('pnt').value; });
$('pntc').addEventListener('input', () => { window.__paintCustom = true; });
const upd = () => { paint.color.set(paintHex()); K = MODES[$('mode').value]; AS.abs = $('aabs').checked; AS.tc = $('atc').checked; AS.esc = $('aesc').checked; AS.steer = $('ast').checked; camDist = +$('cd').value; camH = +$('ch').value; if (A) A.out.gain.value = $('vol').value / 100; };
$('mapClose').onclick = () => $('fullMap').classList.remove('on');
for(const id of ['pnt','pntc','mode','aabs','atc','aesc','ast','cd','ch','vol'])
  $(id).addEventListener('input',()=>{upd();updateSettingReadouts();});
$('liv').addEventListener('input',()=>livery(+$('liv').value));
$('rimStyle').addEventListener('change',()=>buildRims(CAR));
for(const id of ['rs','vd','cdn','shd','rfl','ani']) $(id).addEventListener('input',()=>{$('gfx').value='5';applyCustom();});
$('gfx').addEventListener('input',()=>applyQ(+$('gfx').value));
$('trk').addEventListener('input', () => { const v = $('trk').value, HS = { 'Forest Trail':['forest-trail',.34], 'Mill Road':['country-mill',.44],'Foundry Row':['city-east-4',.66], 'Crescent Quarter': ['city-crescent',.62], Airport: ['hwy-airport', 0.5], Stadium: ['hwy-stadium', 0.5], Harbor: ['hwy-harbor', 0.6], 'Coast Road': ['hwy-sw', 0.3], 'North Peak': ['mtn-north', 0.45], 'West Peak': ['mtn-west', 0.45], 'South-West Peak': ['mtn-sw', 0.45], 'East Peak': ['mtn-ne', 0.45] }[v]; if (HS) { const r = roadById.get(HS[0]), sp = sampleRoad(r, r.length * HS[1], -Math.min(4,r.width*.23)); Object.assign(SPAWN, { x: sp.x, y: sp.y + 1.3, z: sp.z, yaw: sp.yaw }); } else Object.assign(SPAWN, v === 'Circuit' ? { x: VX - TRACK_RX, y: sampleRoad(roadById.get('circuit-loop'),roadById.get('circuit-loop').length*.5).y+1.3, z: VZ, yaw: 0 } : { x: 35, y: 1.3, z: -80, yaw: 0 }); resetCar(); });
$('cp').onclick = () => { setCar(CARS[(CARS.indexOf(CAR) + CARS.length - 1) % CARS.length]); $('cn').textContent = CAR.n; }; $('cnx').onclick = () => { nextCar(); $('cn').textContent = CAR.n; }; $('cn').textContent = CAR.n;
let touring=true,tourSeconds=0,tourStamp=0,lastTourTheme=-1;
const initialTourTheme={coast:0,rain:1,midnight:2,desert:0,forest:0}[$('load').dataset.film]||0;
const tourClimate=[
  {label:'Sunset',time:.73,rain:false},{label:'Rain',time:.29,rain:true},{label:'Midnight',time:.015,rain:false}
];
const drivingClimate={time:tod,hold:todHold,on:RAIN.on,k:RAIN.k,water:surfaceWater};

const tourShots=[['mtn-north',.36,'North Peak',-5,2.1,7],['city-crescent',.55,'Crescent Quarter',4,1.3,-6],['hwy-sw',.32,'Coast Road',-9,4,4],['mtn-west',.51,'West Peak',4.6,1.05,5.8]];
function titleShot(){
 const now=performance.now()/1000;tourSeconds+=tourStamp?Math.min(.3,now-tourStamp):0;tourStamp=now;
 const duration=8.5,shot=tourShots[Math.floor(tourSeconds/duration)%tourShots.length],time=tourSeconds%duration,road=roadById.get(shot[0])||civicRoad;
 const climateIndex=(initialTourTheme+Math.floor(tourSeconds/duration))%tourClimate.length;
 const climate=tourClimate[climateIndex];
 if(lastTourTheme!==climateIndex){lastTourTheme=climateIndex;todHold=true;tod=climate.time;RAIN.on=climate.rain;RAIN.k=climate.rain?.85:0;surfaceWater=climate.rain?.75:0;}
 const distance=road.length*shot[1]+time*18,p=sampleRoad(road,distance,-3),ahead=sampleRoad(road,distance+1,-3);
 const yaw=Math.atan2(ahead.x-p.x,ahead.z-p.z);root.position.set(p.x,p.y+.89,p.z);root.rotation.set(0,yaw,0);root.rotateX(-Math.atan(ahead.grade));root.rotateZ(.015*Math.sin(time*.8));root.updateMatrixWorld(true);
 for(const w of wheels){w.spin.rotation.x=distance/R_W;w.piv.position.y=-.55;}
 const eye=new T.Vector3(shot[3]+.8*Math.sin(time*.32),shot[4]+time*.055,shot[5]-.16*time).applyQuaternion(root.quaternion).add(root.position);
 eye.y=Math.max(eye.y,terrainHeight(eye.x,eye.z)+.55);camera.position.copy(eye);sky.position.copy(eye);horizonRing.position.set(eye.x,0,eye.z);camera.lookAt(root.position.clone().add(new T.Vector3(0,-.07,0)));camera.fov=43;camera.updateProjectionMatrix();
 $('tourPlace').textContent=shot[2]+' · '+climate.label;$('tourFade').style.opacity=String(1-Math.min(1,time/.85,(duration-time)/.85));
 sun.target.position.copy(root.position);sun.position.copy(root.position).addScaledVector(LD,150);
}
function leaveTour(){if(!touring)return;touring=false;tod=drivingClimate.time;todHold=drivingClimate.hold;RAIN.on=drivingClimate.on;RAIN.k=drivingClimate.k;surfaceWater=drivingClimate.water;document.body.classList.remove('touring','title-settings-open');$('menu').classList.remove('title-settings');$('tourFade').style.opacity='0';root.position.copy(body.translation());root.quaternion.copy(body.rotation());applyTimeChoice();camera.fov=65;camera.updateProjectionMatrix();camOK=false;clock.getDelta();}
$('tourStart').onclick=()=>{leaveTour();play();};
$('tourSetup').onclick=()=>{document.body.classList.add('title-settings-open');$('menu').classList.add('on','title-settings');$('sessionTitle').textContent='GAME SETTINGS';$('go').textContent='START DRIVING';document.querySelector('[data-tab="settings"]').click();};
for(const [id,tab] of [['tourGarage','garage'],['tourPhone','phone']]){
  $(id).onclick=()=>{$('tourSetup').click();document.querySelector('[data-tab="'+tab+'"]').click();};
}
$('titleBack').onclick=()=>{document.body.classList.remove('title-settings-open');$('menu').classList.remove('on','title-settings');$('sessionTitle').textContent='MOTORSPORT GARAGE';$('go').textContent='START DRIVING';document.querySelector('[data-tab="garage"]').click();};

let sessionPaused=false;
function openMenu() { bindingAction=null; if(touring){$('tourSetup').click();return;} sessionPaused=true; $('sessionTitle').textContent="SESSION PAUSED"; $('go').textContent="RESUME DRIVE"; inMenu = true; $('menu').classList.add('on'); $('hud').classList.remove('on'); document.querySelector('[data-tab="map"]').click(); }
function play() { bindingAction=null;leaveTour();$('menu').classList.remove('shw');sessionPaused=false; INSP.on = false; LS.f = {}; document.getElementById('insp').classList.remove('on'); if (!A) sfxStart(); if(A.ctx.state==='suspended')A.ctx.resume(); upd(); inMenu = false; $('menu').classList.remove('on'); $('hud').classList.add('on'); clock.getDelta(); }
$('go').onclick = play; const cnv = $('c'); cnv.addEventListener('pointerdown', () => drag = 1); addEventListener('pointerup', () => drag = 0); addEventListener('pointermove', e => { if (drag && inMenu) orbit -= e.movementX * 0.01; });
await stage(100, 'Ready'); window.__loaded = 1;document.body.classList.add('touring'); $('load').classList.add('done'); $('menu').classList.add('on'); applyQ(+$('gfx').value); upd();

addEventListener('keydown', e => { if(e.code==='Enter'&&inMenu&&!e.target.closest?.('button,select,input'))$('go').click(); });
addEventListener('keydown', e => { if (e.repeat || inMenu) return;

  if (e.code === 'KeyJ') { for (const c of cars) { c.d = -c.d; c.tn = null; if(c.express)positionExpress(c);else if(!c.crescent&&!c.zr)lane(c); } }   // J: turn every AI car around 180 degrees
});
