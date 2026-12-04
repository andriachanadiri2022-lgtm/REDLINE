/* ================= CAMERA ================= */
const camPos = new T.Vector3(), camLook = new T.Vector3();
const cdum = new T.PerspectiveCamera(), qA = new T.Quaternion(), qB = new T.Quaternion(), qYp = new T.Quaternion().setFromAxisAngle(Y, Math.PI), qS = new T.Quaternion(), eyeP = new T.Vector3(), goalP = new T.Vector3(), tgtP = new T.Vector3();
let camYaw = 0, camT = 0, accS = 0, lastF = 0, camOK = false;
function uprightCar() { const t = body.translation(), f = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion), y = Math.atan2(f.x, f.z); body.setTranslation({ x: t.x, y: t.y + 1.2, z: t.z }, true); body.setRotation({ x: 0, y: Math.sin(y / 2), z: 0, w: Math.cos(y / 2) }, true); body.setLinvel({ x: 0, y: 0, z: 0 }, true); body.setAngvel({ x: 0, y: 0, z: 0 }, true); }
/* ===== CAMERA EXTRAS: cinematic cam (B), suspension response + subtle road vibration ===== */
const CINE = { on: false, t: 0, k: -1, fov: 45, p: new T.Vector3(), l: new T.Vector3() }, SHOTS = [[3.4, 0.75, 7, 38], [7, 1.3, 0.5, 46], [-1.5, 3.8, -9, 54], [2, 0.5, -4.5, 42]];   // [side, height, forward, fov] in the car's yaw frame
const CINE_BARS = ['top', 'bottom'].map(p => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;left:0;right:0;' + p + ':0;height:0;background:#000;z-index:3;pointer-events:none;transition:height .6s'; document.body.appendChild(d); return d; });
const views = ['CHASE','CLOSE','COCKPIT','HOOD','CINEMATIC'];
let selectedView = 'CHASE', cameraResponse = 1;
function setView(view) {
  if (!views.includes(view)) return;
  selectedView = view;
  camOK = false;
  camMode = Number(view === 'COCKPIT');
  CINE.on = view === 'CINEMATIC';
  CINE.k = -1;
  CINE_BARS.forEach(b => b.style.height = CINE.on ? '5vh' : '0');
  $('viewChoice').value = view;
}
function cycleView() { setView(views[(views.indexOf(selectedView)+1)%views.length]); }
$('viewChoice').oninput = e => setView(e.target.value);
$('camResponse').oninput = e => cameraResponse = Number(e.target.value);
addEventListener('keydown', e => { if (!inMenu && !e.repeat && e.code === 'KeyB') setView(CINE.on?'CHASE':'CINEMATIC'); });
const sightOrigin=new T.Vector3(), sightDir=new T.Vector3();
const sightRay=new RAPIER.Ray(sightOrigin,sightDir);
function clipCamera(eye,t) {
  sightOrigin.set(t.x,t.y+.65,t.z);
  sightDir.copy(eye).sub(sightOrigin);
  const length=sightDir.length();
  if(length<.01)return;
  sightDir.divideScalar(length);
  sightRay.origin=sightOrigin; sightRay.dir=sightDir;
  const hit=world.castRay(sightRay,length,true,RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,undefined,undefined,body);
  if(hit)eye.copy(sightOrigin).addScaledVector(sightDir,Math.max(.2,hit.toi-.32));
}
function cineCam(dt, t, hy, spd) {
  CINE.t += dt; const k = Math.floor(CINE.t / 5.5), shot = SHOTS[k % SHOTS.length], sn = Math.sin(hy), cs = Math.cos(hy);
  goalP.set(t.x + sn * shot[2] + cs * shot[0], 0, t.z + cs * shot[2] - sn * shot[0]); goalP.y = Math.max(t.y + shot[1], terrainSurf(goalP.x, goalP.z) + 0.45);
  if (CINE.k < 0) { CINE.p.copy(camera.position); CINE.l.set(t.x, t.y + 0.55, t.z); } CINE.k=k;   // hard cut between shots, smooth follow within a shot
  CINE.p.lerp(goalP, 1 - Math.exp(-dt * 2.4)); tgtP.set(t.x + sn * (1 + spd * 0.04), t.y + 0.55, t.z + cs * (1 + spd * 0.04)); CINE.l.lerp(tgtP, 1 - Math.exp(-dt * 6));
  CINE.fov += (shot[3] + Math.min(spd, 50) * 0.12 - CINE.fov) * 0.05; camera.position.copy(CINE.p); clipCamera(camera.position,t); camera.lookAt(CINE.l); camera.fov = CINE.fov; camera.updateProjectionMatrix();
}
let susA = 0.45;
function camFeel(dt, spd) {   // average suspension travel (low-passed) lifts/drops the camera over bumps; very light high-frequency road buzz in the cockpit
  let a = 0; for (let i = 0; i < 4; i++) { const l = vc.wheelSuspensionLength(i); a += typeof l === 'number' && isFinite(l) ? l : 0.45; } a /= 4; susA += (a - susA) * Math.min(1, dt * 1.5);
  const k = CINE.on && !camMode ? 0.3 : 0.45 + 0.55 * camT, tm = performance.now() / 1000, vb = Math.min(spd, 50) / 50;
  camera.position.y += clamp(a - susA, -0.08, 0.08) * 0.45 * k + (Math.sin(tm * 52) * 0.6 + Math.sin(tm * 33.7) * 0.4) * 0.0014 * vb * camT;
}
/* ===== SOUND EXTRAS: Doppler-shifted engine + road noise for the 4 nearest traffic cars (distance gain, stereo pan), glass breaking on hard hits ===== */
let TV = null; const SOUND_C = 343;
function trafficAudio(dt) {
  if (!A) return; const x = A.ctx;
  if (!TV) TV = [0, 1, 2, 3].map(() => {
    const o1 = x.createOscillator(), o2 = x.createOscillator(), lp = x.createBiquadFilter(), g = x.createGain(), pan = x.createStereoPanner(), ns = x.createBufferSource(), nf = x.createBiquadFilter(), ng = x.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; lp.type = 'lowpass'; lp.frequency.value = 520; g.gain.value = 0; ns.buffer = A.nb; ns.loop = true; nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 0.8; ng.gain.value = 0;
    o1.connect(lp); o2.connect(lp); lp.connect(g); ns.connect(nf); nf.connect(ng); ng.connect(g); g.connect(pan); pan.connect(A.out); o1.start(); o2.start(); ns.start(); return { o1, o2, lp, g, pan, nf, ng };
  });
  const now = x.currentTime, p = body.translation(), lv = body.linvel(), R = 90 * 90, near = [];
  const cr = v3.set(1, 0, 0).applyQuaternion(camera.quaternion);
  for (const c of cars) { if(c.parked||c.wreck)continue; const vx = (c.x - (c._px ?? c.x)) / Math.max(dt, 1e-3), vz = (c.z - (c._pz ?? c.z)) / Math.max(dt, 1e-3); c._px = c.x; c._pz = c.z; const d2 = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d2 < R) near.push({ c, d2, vx, vz }); }
  near.sort((a, b) => a.d2 - b.d2);
  TV.forEach((v, i) => {
    const n = near[i]; if (!n || inMenu) { v.g.gain.setTargetAtTime(0, now, 0.08); return; }
    const d = Math.sqrt(n.d2) + 0.5, ux = (n.c.x - p.x) / d, uz = (n.c.z - p.z) / d, spd = Math.min(Math.hypot(n.vx, n.vz), 45), away = (n.vx - lv.x) * ux + (n.vz - lv.z) * uz;   // away > 0: moving apart
    const dop = SOUND_C / clamp(SOUND_C + away, 120, 600), f0 = 38 + spd * 2.4 + i * 1.7, vol = (0.045 + spd / 45 * 0.07) / (1 + d / 9) ** 1.25 * (1 - smoothStep(55, 90, d));
    v.o1.frequency.setTargetAtTime(f0 * dop, now, 0.04); v.o2.frequency.setTargetAtTime(f0 * 0.5 * dop, now, 0.04); v.lp.frequency.setTargetAtTime((380 + spd * 28) * dop, now, 0.05); v.nf.frequency.setTargetAtTime((600 + spd * 40) * dop, now, 0.05);
    v.ng.gain.setTargetAtTime(clamp(spd / 30, 0, 1) * 0.5, now, 0.1); v.g.gain.setTargetAtTime(vol, now, 0.06); v.pan.pan.setTargetAtTime(clamp((n.c.x - p.x) * cr.x / d + (n.c.z - p.z) * cr.z / d, -1, 1) * 0.9, now, 0.05);
  });
}
function sfxGlass(v) {
  if (!A) return; const x = A.ctx, t0 = x.currentTime, n = 6 + Math.round(clamp(v - 8, 0, 12));
  for (let i = 0; i < n; i++) { const s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(), t = t0 + i * 0.03 + Math.random() * 0.35; s.buffer = A.nb; f.type = 'bandpass'; f.frequency.value = 3200 + Math.random() * 4500; f.Q.value = 6 + Math.random() * 8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16 * clamp(v / 14, 0.4, 1.1), t + 0.003); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.05 + Math.random() * 0.1); s.connect(f); f.connect(g); g.connect(A.out); s.start(t, Math.random() * 1.5, 0.2); }
}
function updateCam(dt) {
  root.updateMatrixWorld(true); const t = body.translation(), spd = Math.abs(st.fwd), fw = v3.set(0, 0, 1).applyQuaternion(root.quaternion), hy = Math.atan2(fw.x, fw.z); sky.position.copy(camera.position); horizonRing.position.set(camera.position.x, 0, camera.position.z);
  if (inMenu) { if (INSP.on) { inspUpdateCam(); camOK = false; return; } if (!drag) orbit += dt * 0.15; camera.position.set(t.x + Math.sin(orbit) * 7, t.y + 1.3, t.z + Math.cos(orbit) * 7); camera.updateMatrixWorld(); camera.lookAt(t.x, t.y + 0.1, t.z); camera.fov = 40; camera.updateProjectionMatrix(); camOK = false; return; }
  if (!camOK) { camYaw = hy; camPos.set(t.x - Math.sin(hy) * camDist, t.y + camH, t.z - Math.cos(hy) * camDist); camLook.set(t.x, t.y, t.z); camOK = true; lastF = st.fwd; }
  if (selectedView === 'CHASE') {
    camYaw = hy;
    goalP.set(t.x - Math.sin(hy) * camDist, Math.max(t.y + camH, 1.4), t.z - Math.cos(hy) * camDist);
    camPos.lerp(goalP, 1 - Math.exp(-dt * 12 * cameraResponse));
    tgtP.set(t.x + Math.sin(hy) * 2.5, t.y + 0.5, t.z + Math.cos(hy) * 2.5);
    cdum.position.copy(camPos); clipCamera(cdum.position, t); cdum.lookAt(tgtP);
    camera.position.copy(cdum.position); camera.quaternion.copy(cdum.quaternion);
    camera.fov = lerp(camera.fov, 65, 1 - Math.exp(-dt * 5)); camera.updateProjectionMatrix();
    return;
  }
  const slipHeading=(st.hb||DR.active)?clamp(Math.atan2(st.lat,Math.max(4,st.fwd)),-.72,.72)*.66:0;let dy = hy+slipHeading - camYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); camYaw += dy * (1 - Math.exp(-dt * 3.5 * cameraResponse));
  accS += (clamp((st.fwd - lastF) / dt, -12, 12) - accS) * Math.min(1, dt * 2.5); lastF = st.fwd;
  const close = selectedView === 'CLOSE';
  const dist = (close ? camDist*.63 : camDist) + spd * 0.025 + clamp(accS * 0.06, -0.7, 1), h = camH * (close ? .76 : 1) + spd * 0.003;
  goalP.set(t.x - Math.sin(camYaw) * dist, Math.max(t.y + h, 1.4), t.z - Math.cos(camYaw) * dist); camPos.lerp(goalP, 1 - Math.exp(-dt * 6 * cameraResponse));
  const hx = camPos.x - t.x, hz = camPos.z - t.z, hd = Math.hypot(hx, hz) || 1; if (hd < 4) { camPos.x = t.x + hx / hd * 4; camPos.z = t.z + hz / hd * 4; }
  tgtP.set(t.x + Math.sin(camYaw) * (2.5 + spd * 0.02), t.y + 0.5, t.z + Math.cos(camYaw) * (2.5 + spd * 0.02)); camLook.lerp(tgtP, 1 - Math.exp(-dt * 9));
  cdum.position.copy(camPos); clipCamera(cdum.position,t); cdum.updateMatrixWorld(); cdum.lookAt(camLook); qA.copy(cdum.quaternion);
  if(selectedView==='HOOD') eyeP.set(0,CAR.eg-.58,CAR.hl*.53);
  else eyeP.set(CAR.ex, CAR.eg - 0.89, CAR.ez); root.localToWorld(eyeP); qB.copy(root.quaternion).multiply(qYp).multiply(qS.setFromAxisAngle(Y, -st.steer * 0.08));
  camT += ((camMode || Number(selectedView==='HOOD')) - camT) * (1 - Math.exp(-dt * 6)); const s = camT * camT * (3 - 2 * camT);
  camera.position.lerpVectors(cdum.position, eyeP, s); camera.quaternion.slerpQuaternions(qA, qB, s); camera.fov = lerp(camera.fov, lerp(60, 78, s) + Math.min(spd, 60) * 0.15, 0.08); camera.updateProjectionMatrix();
  if (CINE.on && !camMode) cineCam(dt, t, hy, spd); camFeel(dt, spd);
}
