/* ================= VEHICLE DYNAMICS ================= */
const CARS = [
 { id: 0, n: 'McLAREN 720S Spider', m: 1050, grip: 14, k: 1.3, awd: 1, cd: 0.75, df: 1.3, br: 1.15, sp: 38, dm: 1.3, cg: -0.45, rl: 8200, idle: 1100, st: 0.95, tw: 0.82, wf: 1.3, wr: 1.3, hl: 2.3, ww: 1.1, ex: 0.3, eg: 0.97, ez: -0.15, snd: { f: 3, t: 2, br: 1.1, q: 2, o: ['sawtooth', 'square', 'sawtooth', 'triangle'], m: [1, 0.5, 2.01, 4], gw: 1.4, gwv: 0.03 } },
 { id: 1, n: '1965 FORD MUSTANG', m: 1380, grip: 9.2, k: 0.96, awd: 0, cd: 1.08, df: 0.08, br: 0.82, sp: 24, dm: 0.82, cg: -0.25, rl: 6500, idle: 850, st: 0.83, tw: 0.82, wf: 1.32, wr: 1.36, hl: 2.25, ww: 1.0, ex: 0.3, eg: 1.05, ez: 0, snd: { f: 3.4, t: 0, br: 0.92, q: 2.1, o: ['sawtooth', 'sawtooth', 'square', 'triangle'], m: [1, 0.8, 1.8, 2.8], gw: 1.05, gwv: 0.02 } },
 { id: 2, n: 'BMW M4 GT3', m: 1300, grip: 13, k: 0.75, awd: 0, cd: 1.0, df: 0.5, br: 1.0, sp: 30, dm: 1.0, cg: -0.3, rl: 9200, idle: 1000, st: 1.05, tw: 0.82, wf: 1.3, wr: 1.3, hl: 2.2, ww: 0.95, ex: 0.38, eg: 1.12, ez: -0.1, snd: { f: 3, t: 0, br: 1.0, q: 2.5, o: ['sawtooth', 'sawtooth', 'sawtooth', 'square'], m: [1, 1.5, 2, 3], gw: 1, gwv: 0.02 } },
 { id: 3, n: 'HERITAGE C9 Group C', m: 900, grip: 11, k: 1.2, awd: 0, cd: 0.8, df: 1.1, br: 0.85, sp: 28, dm: 0.9, cg: -0.4, rl: 7600, idle: 1000, st: 0.9, tw: 0.84, wf: 1.35, wr: 1.35, hl: 2.4, ww: 1.15, ex: 0, eg: 0.9, ez: -0.2, snd: { f: 4, t: 2.2, br: 0.8, q: 1.5, o: ['square', 'sawtooth', 'square', 'triangle'], m: [1, 0.5, 1.5, 4], gw: 1.2, gwv: 0.04 } },
 { id: 4, n: 'APEX X · Spider', m: 1150, grip: 12.5, k: 1.5, awd: 0, cd: 0.8, df: 1.0, br: 1.1, sp: 34, dm: 1.2, cg: -0.4, rl: 8800, idle: 1100, st: 1, tw: 0.84, wf: 1.3, wr: 1.4, hl: 2.3, ww: 1.1, ex: 0.3, eg: 0.9, ez: 0.35, snd: { f: 6, t: 0.8, br: 1.2, q: 2, o: ['sawtooth', 'sawtooth', 'triangle', 'sawtooth'], m: [1, 0.5, 2.02, 3], gw: 1.3, gwv: 0.03 } }
]; const MUSTANG_CAR = Object.freeze({ ...CARS[1] }); CAR_SPEC[5] = CAR_SPEC[0]; CARS.push(Object.assign({}, CARS[0], { id: 5, n: 'LE MANS HYPERCAR', m:1040,k:1.24,grip:15.1,df:1.72,cd:.83,br:1.21,sp:42,dm:1.45,rl:8900 })); const upgrade = RedlineAssets.upgrade;
const upgradeTextures=new Map();
function upgradeGeometry(part) {
  const g=new T.BufferGeometry();
  const coords=new Int16Array(lmB(part.p));
  g.setAttribute('position',new T.BufferAttribute(Float32Array.from(coords,n=>n/5000),3));
  g.setIndex(new T.BufferAttribute(new Uint32Array(lmB(part.i)),1));
  if(part.u)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(lmB(part.u)),2));
  g.computeVertexNormals();return g;
}
function upgradeMaterial(part) {
  if(part.cat==='glass')return new T.MeshPhysicalMaterial({color:0x75858c,transparent:true,opacity:.46,metalness:.16,roughness:.16,depthWrite:false,side:T.DoubleSide});
  if(part.cat==='paint')return paint;
  if(part.tex&&!upgradeTextures.has(part.tex)){
    const texture=new T.TextureLoader().load('data:image/jpeg;base64,'+upgrade.images[part.tex]);
    texture.flipY=false;texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
    upgradeTextures.set(part.tex,texture);
  }
  return new T.MeshStandardMaterial({color:new T.Color(...part.color),map:upgradeTextures.get(part.tex)||null,roughness:.51,metalness:.2,side:T.DoubleSide});
}

CAR_SPEC[6]=CAR_SPEC[4];
CARS.splice(2,0,{...CARS[4],id:6,n:'2023 Audi R8 Coupe V10 GT RWD',m:1570,awd:0,rl:8700,tw:.79,wf:1.2,wr:1.4,hl:2.21,snd:{...CARS[4].snd,f:5}});
let CAR = CARS[0], dtG = 0.016;
const MODES = { Beginner: { sr: 2.0, sa: 0.5, sd: 0.09, gm: 1.25, esc: 1100 }, Normal: { sr: 2.8, sa: 0.55, sd: 0.07, gm: 1.1, esc: 700 }, Simulation: { sr: 4, sa: 0.6, sd: 0.05, gm: 1, esc: 300 } }, AS = { abs: 1, tc: 1, esc: 1, steer: 1 }; let K = MODES.Beginner;
function nextCar() { setCar(CARS[(CARS.indexOf(CAR) + 1) % CARS.length]); }
function wearStep(dt, thr, brake, spd) {
  st.tt = clamp(st.tt + ((Math.abs(st.lat) * spd * 0.008 + spd * 0.03 + 1) - (st.tt - 35) * 0.05) * dt * 4, 30, 140);
  st.tw = Math.min(1, st.tw + (Math.abs(st.lat) * spd * 0.00002 + (st.tt > 105 ? 0.0004 : 0.00004 * spd / 30)) * dt);
  st.bt = clamp(st.bt + (brake * spd * 3.5 - (st.bt - 60) * (0.05 + spd * 0.004)) * dt, 40, 1100); st.bf = 1 - clamp((st.bt - 650) / 800, 0, 0.5);
  st.fuel = Math.max(0, st.fuel - Math.abs(thr) * 0.0025 * dt * (1 + spd / 80));
  st.gf = (1 - surfaceWater * (0.18 + 0.14 * clamp(spd / 48, 0, 1))) * (1 - st.tw * 0.3) * (0.82 + 0.18 * clamp((st.tt - 30) / 60, 0, 1)) * (st.tt > 110 ? 1 - (st.tt - 110) * 0.008 : 1);
}
const MOON = new T.Vector3(0.5, 0.55, -0.4).normalize(), LD = new T.Vector3(), DUSK = new T.Color(0xff8a4a);
const pl = [...Array(10)].map(() => { const l = new T.PointLight(0xffc980, 0, 32, 2); scene.add(l); return l; });
let lampPoll=0;
function lampLights() { if((lampPoll++%12)!==0){pl.forEach(l=>l.intensity=night*300);return;} const t = body.translation(), best = []; for (const p of poles) { if(p.dark)continue;const d = (p[0] - t.x) ** 2 + (p[1] - t.z) ** 2; if (best.length < 10 || d < best[best.length - 1][0]) { best.push([d, p]); best.sort((a, b) => a[0] - b[0]); if (best.length > 10) best.pop(); } } best.forEach(([, p], i) => { pl[i].position.set(p[0] + p[2] * 0.9, (p[4] || 0) + 8.8, p[1] + p[3] * 0.9); pl[i].intensity = night * 300; }); }
const st = { gf: 1, bf: 1, tw: 0, tt: 40, bt: 80, fuel: 1, dmg: 0, nos: 1, g: 1, rpm: 1000, steer: 0, rearSlip: 12, fwd: 0, lat: 0, braking: false, thr: 0 }; let ES = 1, SS = 1;
/* ================= DRIFT STATE ================= */
const DRIFT = { hbGrip: 0.21, minAngle: 10, minSpeed: 7, holdOff: 0.7 };
const DR = { active: false, angle: 0, chain: 0, mult: 1, t: 0, total: 0, best: 0, zone: null, off: 0, msg: '', msgT: 0, msgBad: false };
const DZONES = [{ name: 'CITY CROSSING', x: 40, z: -40, r: 30 }, { name: 'CIRCUIT EAST TURN', x: VX + TRACK_RX, z: VZ, r: 34 }];
const q = new T.Quaternion(), v3 = new T.Vector3(), brakeForward = new T.Vector3();
function localVel() { const t = body.rotation(), l = body.linvel(); q.set(t.x, t.y, t.z, t.w).invert(); return v3.set(l.x, l.y, l.z).applyQuaternion(q); }
const curve = r => 1 - Math.pow((r - CAR.rl * 0.65) / (CAR.rl * 0.65), 2) * 0.55;
let surfaceWater = 0, engineTemp = 68;
function resetCar() {
  refitWheels();
  if(window.__loaded){clearLap(); stopEvent(); camOK=false;}
  body.setTranslation(SPAWN, true); body.setRotation({ x: 0, y: Math.sin((SPAWN.yaw || 0) / 2), z: 0, w: Math.cos((SPAWN.yaw || 0) / 2) }, true); body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  Object.assign(st,{loadShift:0,fwd:0,lat:0,thr:0,hb:0,braking:false,rearSlip:CAR.grip}); st.g = 1; st.steer = 0; foilLoad=0; st.rpm = 1000; st.tw = 0; st.dmg = 0; CRASH.repair(); st.fuel = 1; st.tt = 40; st.bt = 80; DR.active = false; DR.chain = 0;
}
function drive(dt) {
  const lv = localVel(), fwd = lv.z, spd = Math.abs(fwd); const accel=clamp((fwd-st.fwd)/Math.max(dt,.001),-14,12);
  st.loadShift=lerp(st.loadShift || 0,accel*.045/(CAR.wf+CAR.wr),1-Math.exp(-dt*7));
  st.fwd = fwd; st.lat = lv.x; const hb = ctl.hb && spd > 2 ? 1 : 0; st.hb = hb;
  const burnout = !!(ctl.up && (ctl.space || ctl.hb) && spd < 8 && fwd > -1 && st.fuel > 0); st.burn = burnout;   // W + Space at low speed = burnout: front brakes hold, rear tyres spin
  const position=body.translation(), nearRoad=nearestRoad(position.x,position.z,position.y-.89);
  const onRoad=nearRoad && nearRoad.distance<nearRoad.road.width/2 && Math.abs(nearRoad.height-position.y)<2.7;
  const grade=onRoad?nearRoad.grade:0;
  st.slope=grade;
  const bst = ctl.nos && st.nos > 0.01 && ctl.up; st.nos = clamp(st.nos + (bst ? -0.25 : 0.05) * dt, 0, 1);
  let thr = 0, brake = 0;
  if (ctl.space || ctl.keyBrake) brake = 1;
  else if (ctl.down) { if (fwd > 0.65) brake = 1; else thr = -1; }
  else if (ctl.up) { if (fwd < -0.65) brake = 1; else thr = 1; }
  if (ctl.rbk) brake = 1;
  if (burnout) { thr = 1; brake = 1; }
  engineTemp += (80 + 20 * Math.abs(thr) + 8 * st.rpm / CAR.rl - Math.min(spd, 60) * 0.1 - engineTemp) * dt * 0.035;
  st.braking = brake > 0; st.thr = thr*(ctl.thA ?? 1);
  let wheelRpm = spd / R_W * 9.549 * GEAR[st.g] * FINAL, F = 0;
  if (thr > 0) {
    if (wheelRpm > CAR.rl * 0.88 && st.g < 6) st.g++; else if (wheelRpm < CAR.rl * 0.36 && st.g > 1) st.g--;
    wheelRpm = spd / R_W * 9.549 * GEAR[st.g] * FINAL;
    F = wheelRpm > CAR.rl - 100 ? 0 : TQ * curve(Math.max(wheelRpm, 3000)) * GEAR[st.g] * FINAL / R_W;
  } else if (thr < 0) F = -0.6 * TQ * 0.9 * 3 * FINAL / R_W * Math.max(0, 1 - spd / 12);
  else { if (wheelRpm < CAR.rl * 0.36 && st.g > 1) st.g--; }
  if(st.fuel<=0) F=0; if (ctl.thA != null) F *= ctl.thA; if (ctl.neu) F = 0;   // phone: analog pedal, N = revs only
  if (AS.tc && !hb && !DR.active && spd > 3 && Math.abs(st.lat) > 2) F *= clamp(1 - (Math.abs(st.lat) - 2) * 0.15, 0.4, 1);
  const rpmT = Math.max(CAR.idle, wheelRpm, thr && spd < 4 ? 1000 + 4500 * Math.abs(thr) : 0, burnout ? CAR.rl * (0.9 + 0.04 * Math.sin(performance.now() / 55)) : 0);
  st.rpm = lerp(st.rpm, Math.min(rpmT, CAR.rl), Math.min(1, dt * 10));
  // steering (speed sensitive)
  const tgt = ctl.ax != null ? ctl.ax : (ctl.left ? 1 : 0) - (ctl.right ? 1 : 0), sr = (tgt ? K.sr * (ctl.ax != null ? 2.5 : 1) : K.sr * 1.8) * dt; st.steer += clamp(tgt - st.steer, -sr, sr);
  const ang = st.steer * K.sa * CAR.st / (1 + spd * K.sd) * SS * (AS.steer ? 1 / (1 + Math.abs(st.lat) * 0.1) : 1);
  const csAssist = !hb && AS.steer && fwd > 5 && !st.burn ? clamp(Math.atan2(st.lat, fwd) * 0.7, -0.35, 0.35) * clamp((spd - 5) / 10, 0, 1) : 0;   // automatic counter-steer toward the direction of travel
  wearStep(dt, st.thr, brake*(ctl.rbk ? ctl.rbkA : 1), spd);
  if(!onRoad && Math.abs(position.x)>800) st.gf*=.77;
  const slipAngle = Math.atan2(Math.abs(st.lat), Math.max(4, Math.abs(st.fwd)));
  const slide = clamp((slipAngle - .08) / .38, 0, 1) * clamp((spd - 4) / 6, 0, 1);
  const powerSlip = Math.max(0, thr) * clamp((spd - 4) / 12, 0, 1) * (CAR.awd ? .65 : 1) * (AS.tc ? .5 : 1);
  const rt = CAR.grip * K.gm * st.gf * (1 - slide * .17 - powerSlip * (.12 * Math.abs(st.steer) + .12 * slide));
  const targetGrip = st.burn ? rt * .12 : hb ? rt * DRIFT.hbGrip : rt;
  const gripRate = hb || st.burn ? 14 : 8 - 4 * slide;
  st.rearSlip = lerp(st.rearSlip, targetGrip, 1 - Math.exp(-dt * gripRate));
  for (let i = 0; i < 4; i++) {
    const rear = i > 1;
    vc.setWheelEngineForce(i, F * (CAR.awd ? 0.25 : rear ? 0.5 : 0) * ES * CAR.k * (bst ? 1.6 : 1) * (1 - st.dmg * 0.35) * (1 - st.fuel * 0.05));
    vc.setWheelSuspensionStiffness(i, CAR.sp * (1 + clamp(Math.abs(grade) * 0.35, 0, 0.18)));
    vc.setWheelBrake(i, 0);
    vc.setWheelSteering(i, rear ? 0 : ang + csAssist + CRASH.toe(i)); if (!rear) vc.setWheelFrictionSlip(i, (CAR.grip + 1.5) * K.gm * st.gf * (1-st.loadShift) * CRASH.grip(i));
    if (rear) { vc.setWheelFrictionSlip(i, st.rearSlip*(1+st.loadShift)*CRASH.grip(i)); vc.setWheelSideFrictionStiffness(i, hb || st.burn ? 0.45 : 1 - .2 * slide); }
  }
  body.resetForces(true); body.resetTorques(true);
  for(const i of looseWheels.keys()){vc.setWheelEngineForce(i,0);vc.setWheelFrictionSlip(i,0);vc.setWheelMaxSuspensionForce(i,0);}
  vc.updateVehicle(dt);
  if (brake && (vc.wheelIsInContact(0)||vc.wheelIsInContact(1)||vc.wheelIsInContact(2)||vc.wheelIsInContact(3))) {
    const velocity = body.linvel(), rotation = body.rotation(), forward = brakeForward.set(0, 0, 1).applyQuaternion(q.set(rotation.x, rotation.y, rotation.z, rotation.w));
    const longitudinal = velocity.x * forward.x + velocity.z * forward.z;
    const pedal=ctl.rbk && !ctl.space?ctl.rbkA:1;
    const lockup=!AS.abs && pedal>.85 && spd>4 && (surfaceWater>.3||Math.abs(st.steer)>.3);
    const available=10.5*CAR.br*st.bf*(1-.32*surfaceWater)*(lockup?.73:1);
    const decel=Math.min(Math.abs(longitudinal),available*pedal*dt)*Math.sign(longitudinal);
    body.setLinvel({ x: velocity.x - forward.x * decel, y: velocity.y, z: velocity.z - forward.z * decel }, true);
  }
  if(hb&&spd>6&&Math.abs(st.steer)>.06){const grip=clamp((spd-5)/10,0,1);body.applyTorqueImpulse({x:0,y:st.steer*grip*dt*2850,z:0},true);}
  if (hb) { const vv = body.linvel(), kk = Math.max(0, 1 - 0.25 * dt); body.setLinvel({ x: vv.x * kk, y: vv.y, z: vv.z * kk }, true); }
  // aero drag + downforce
  const l = body.linvel(), s = Math.hypot(l.x, l.y, l.z);
  if (spd > 6) body.addTorque({ x: 0, y: (AS.esc ? K.esc : 120) * (hb ? 0.12 : DR.active ? 0.5 : 1) * st.lat * Math.min(1, spd / 25) * Math.sign(fwd), z: 0 }, true);
  body.addForce({ x: -(0.86 * CAR.cd + .12 * foilLoad) * l.x * s, y: -(0.8 * CAR.df + .22*foilLoad) * spd * spd, z: -(0.86 * CAR.cd + .12*foilLoad) * l.z * s }, true);
}
