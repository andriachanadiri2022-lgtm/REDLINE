/* ================= MAIN LOOP ================= */
let gateN = 0;
function physGate() {
  const t = body.translation(); if ((t.x - SCOL.lx) ** 2 + (t.z - SCOL.lz) ** 2 < 900) return; SCOL.lx = t.x; SCOL.lz = t.z;
  const R = 380, c = SCOL.cell, next = new Set();
  for (let i = Math.floor((t.x - R) / c); i <= Math.floor((t.x + R) / c); i++) for (let j = Math.floor((t.z - R) / c); j <= Math.floor((t.z + R) / c); j++) { const k = i * 8192 + j; if (SCOL.map.has(k)) next.add(k); }
  for (const k of SCOL.on) if (!next.has(k)) for (const col of SCOL.map.get(k)) col.setEnabled(false);
  for (const k of next) if (!SCOL.on.has(k)) for (const col of SCOL.map.get(k)) if(!fallen.has(col.handle))col.setEnabled(true);
  SCOL.on = next;
}
function kinGate() {   // far traffic cars (190 m) and pedestrians (80 m) leave the physics world; they keep moving as AI and re-enter at their current position
  const t = body.translation(), C2 = 190 * 190, P2 = 80 * 80;
  for (const c of cars) { if(c.parked||c.wreck)continue;const d = (c.x - t.x) ** 2 + (c.z - t.z) ** 2, on = c.on !== false;
    if (on && d > C2 * 1.4) { c.body.setEnabled(false); c.on = false; } else if (!on && d < C2) { c.body.setTranslation({ x: c.x, y: c.y, z: c.z }, true); c.body.setRotation({ x: 0, y: Math.sin(c.yaw / 2), z: 0, w: Math.cos(c.yaw / 2) }, true); c.body.setEnabled(true); c.on = true; } }
  for (const p of peds) { if (!p.init) continue; const d = (p.x - t.x) ** 2 + (p.z - t.z) ** 2, on = p.on !== false;
    if (on && d > P2 * 1.4) { p.body.setEnabled(false); p.on = false; } else if (!on && d < P2) { p.body.setTranslation({ x: p.x, y: p.floor, z: p.z }, true); p.body.setEnabled(true); p.on = true; } }
}
const grassWind = { value: 0 };
const PROF = { phys: 0, upd: 0, rend: 0, refl: 0, calls: 0, tris: 0 };
const clock = new T.Clock(); let nextTourFrame=0;
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const ONE_V3 = new T.Vector3(1, 1, 1);
function frame() {
  requestAnimationFrame(frame);
  if(touring){
    const now=performance.now();
    if(now<nextTourFrame)return;
    nextTourFrame=now+1000/30-1;
  }
  const elapsed=clock.getDelta();
  if(document.hidden || elapsed<=0)return;
  const dt=Math.min(elapsed,.10); grassWind.value += dt; readKeys(); if (inMenu) Object.assign(ctl, { up: 0, down: 0, left: 0, right: 0, space: 1, nos: 0, hb: 0 }); dtG = dt; perfTick(Math.min(elapsed,.5)); if (wheelFer) wheelFer.rotation.z += dt * 0.12;
  if(touring){
    titleShot();updateEnv();weatherStep(dt);carFrame(dt);updateGarageStats();carDraw();pedDraw();venueDraw(performance.now()/1000);
    streetNight.value=night;waterUniform.value=surfaceWater;glassWater.value=RAIN.k;fleetWeather();
    drawDrivingScene();return;
  }
  physGate(); if (!(gateN++ & 7)) kinGate();
  const n = Math.ceil(dt * 60), h = dt / n, _p0 = performance.now();
  for (let i = 0; i < n && !sessionPaused && !touring; i++) tick(h); PROF.phys += performance.now() - _p0;
  const l = body.linvel();
  const t = body.translation(), r = body.rotation(); root.position.set(t.x, t.y, t.z); root.quaternion.set(r.x, r.y, r.z, r.w);
  if (t.y < -5 || (v3.set(0, 1, 0).applyQuaternion(root.quaternion).y < -0.2 && Math.abs(st.fwd) < 1)) (t.y < -5 ? resetCar() : uprightCar());
  wheels.forEach((w, i) => {
    const len = vc.wheelSuspensionLength(i); w.piv.position.y = -.55 + clamp(.45-(Number.isFinite(len)?len:.45),-.065,.075);
    w.rot += ((st.hb&&i>1&&!st.burn?st.fwd*.18:st.fwd) + (st.burn && i > 1 ? 36 : 0)) * dt / R_W; w.spin.rotation.x = w.rot; w.piv.rotation.y = i < 2 ? (vc.wheelSteering(i) || 0) * SS : 0; w.piv.rotation.z = CRASH.tilt(i);tuckSteeredWheel(w);
  });
  carFrame(dt);
  const brakeGlow = clamp((st.bt - 430) / 520, 0, 1);
  wheels.forEach(w => { w.brakeDiscMat.emissive.setRGB(1, 0.12 + brakeGlow * 0.2, 0.01); w.brakeDiscMat.emissiveIntensity = brakeGlow * 1.8; });
  CRASH.step(dt);syncLooseWheels();if(!inMenu)aftermath(dt);if(DRIVER_G)DRIVER_G.visible=!camMode;
  damageMarks.forEach(mark => { mark.material.opacity = clamp((st.dmg - mark.threshold) * 2.5, 0, 0.78); });
  if (frontCrumple) { const deformation = clamp(st.dmg * 0.72, 0, 0.58); frontCrumple.scale.z = 1 - deformation; frontCrumple.position.z = frontCrumple.userData.z0; frontCrumple.rotation.x = deformation * 0.12; }
  crates.forEach((b, i) => { const p = b.translation(), o = b.rotation(); crateMesh.setMatrixAt(i, crateM.compose(v3.set(p.x, p.y, p.z), q.set(o.x, o.y, o.z, o.w), ONE_V3)); });
  crateMesh.instanceMatrix.needsUpdate = true;
  const shadowTexel = 120 / Math.max(1, sun.shadow.mapSize.x), shadowX = Math.round(t.x / shadowTexel) * shadowTexel, shadowZ = Math.round(t.z / shadowTexel) * shadowTexel;
  sun.target.position.set(shadowX, t.y, shadowZ); sun.position.set(shadowX, t.y, shadowZ).addScaledVector(LD, 150);
  const _u0 = performance.now(); pedDraw(performance.now() / 1000); venueDraw(performance.now() / 1000); carDraw(); driftStep(dt); drawMap(); updateEnv(); weatherStep(dt); if(touring)titleShot();else updateCam(dt); roadEffects(dt); stepEvent(sessionPaused?0:dt); drawSignals(simT); updateHUD(); PROF.upd += performance.now() - _u0;
  const slip = st.burn ? 1 : st.hb ? 0.75 : st.braking ? 0 : clamp((Math.abs(st.lat) - 3) / 8, 0, 1) * (Math.abs(st.fwd) > 4 ? 1 : 0); sfxExtra(slip); sfxUpdate(slip); trafficAudio(dt); skidMark(slip, l);
  const _r0 = performance.now(); drawDrivingScene(); const _r1 = performance.now(); PROF.calls = renderer.info.render.calls; PROF.tris = renderer.info.render.triangles; reflectStep(); PROF.rend += _r1 - _r0; PROF.refl += performance.now() - _r1;
}
/* ================= LIVE CAR REFLECTIONS (cube camera, one face per update) + TEXTURE FILTERING ================= */
const RF = { lvl: 0, res: 0, rt: null, cam: null, face: 0, tick: 0, key: '', far: 0 }, RFRES = [0, 128, 256, 512, 1024], RFSTEP = [0, 3, 3, 2, 2];
function reflectBind() {
  const tex = RF.rt ? RF.rt.texture : null;
  root.traverse(o => { if (!o.isMesh) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (m && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) && m.envMap !== tex) { m.envMap = tex; m.envMapIntensity = tex ? 1.25 : 1; m.needsUpdate = true; } });
  RF.key = CAR.id + ':' + RF.res;
}
function reflectStep() {
  if (!RF.rt) return; if (RF.key !== CAR.id + ':' + RF.res) reflectBind();
  if (++RF.tick % RFSTEP[RF.lvl]) return;
  const t = root.position; RF.cam.position.set(t.x, t.y + 1.2, t.z); RF.cam.updateMatrixWorld(true);
  const vis = root.visible, au = renderer.shadowMap.autoUpdate; root.visible = false; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(RF.rt, RF.face); renderer.render(scene, RF.cam.children[RF.face]); renderer.setRenderTarget(null);
  root.visible = vis; renderer.shadowMap.autoUpdate = au;
  if (++RF.face > 5) { RF.face = 0; RF.rt.texture.needsPMREMUpdate = true; }
}
const ANI = { v: 0 };
function applyAniso(n) {
  n = Math.min(n, renderer.capabilities.getMaxAnisotropy()); if (ANI.v === n) return; ANI.v = n;
  scene.traverse(o => { if (!o.isMesh || !o.material) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'bumpMap']) { const t = m[k]; if (t && t.anisotropy !== n) { t.anisotropy = n; t.needsUpdate = true; } } });
}
function applyGfxExtra() {
  const lvl = +$('rfl').value, far = Math.round(camera.far);
  if (RFRES[lvl] !== RF.res || (RF.rt && far !== RF.far)) {
    if (RF.rt) { RF.rt.dispose(); RF.rt = null; RF.cam = null; }
    RF.lvl = lvl; RF.res = RFRES[lvl]; RF.far = far;
    if (RF.res) { RF.rt = new T.WebGLCubeRenderTarget(RF.res, { type: T.HalfFloatType, generateMipmaps: false }); RF.cam = new T.CubeCamera(0.4, Math.min(far, 1800), RF.rt); }
    reflectBind();
  }
  applyAniso(+$('ani').value);
}
