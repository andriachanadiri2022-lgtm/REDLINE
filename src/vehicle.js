/* ================= VEHICLE (Rapier raycast vehicle) ================= */
const SPAWN = { x: 35, y: 1.3, z: -80 }, R_W = 0.34, FINAL = 3.7, TQ = 400, GEAR = [0, 3.6, 2.5, 1.85, 1.4, 1.1, 0.88];
const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(SPAWN.x, SPAWN.y, SPAWN.z).setLinearDamping(0.03).setAngularDamping(1.7).setCanSleep(false));
world.createCollider(RAPIER.ColliderDesc.cuboid(0.9, 0.32, 2.1).setMass(1400).setFriction(0.25).setRestitution(0.05), body);
const vc = world.createVehicleController(body);
try { body.setAdditionalMassProperties(250, { x: 0, y: -0.4, z: 0 }, { x: 120, y: 160, z: 120 }, { x: 0, y: 0, z: 0, w: 1 }, true); } catch (e) { }
const WP = [[0.82, -0.1, 1.3], [-0.82, -0.1, 1.3], [0.82, -0.1, -1.3], [-0.82, -0.1, -1.3]];
WP.forEach((p, i) => {
  vc.addWheel({ x: p[0], y: p[1], z: p[2] }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, 0.45, R_W);
  vc.setWheelSuspensionStiffness(i, 30); vc.setWheelSuspensionCompression(i, 2.4); vc.setWheelSuspensionRelaxation(i, 3.0);
  vc.setWheelMaxSuspensionTravel(i, 0.3); vc.setWheelMaxSuspensionForce(i, 6500); vc.setWheelFrictionSlip(i, 12); vc.setWheelSideFrictionStiffness(i, 1);
});
// visuals
const root = new T.Group(); scene.add(root);
const paint = new T.MeshPhysicalMaterial({ color: 0xc4141c, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
const glass = new T.MeshPhysicalMaterial({ color: 0x0a1118, metalness: 0.9, roughness: 0.05 });
const dark = new T.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7 });
const headMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 0.4 });
const tailMat = new T.MeshStandardMaterial({ color: 0x550000, emissive: 0xff0000, emissiveIntensity: 0.4 });
/* ===== CAR GEOMETRY (pure math, no THREE: testable in Node) ===== */
const CG = (() => {
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  // dense Catmull-Rom resample of rows (any column count), n+1 samples
  function dense(K, n) {
    const out = [], nc = K[0].length;
    for (let s = 0; s <= n; s++) {
      const u = s / n * (K.length - 1), i = Math.min(K.length - 2, u | 0), t = u - i, p = j => K[cl(j, 0, K.length - 1)];
      const row = []; for (let c = 0; c < nc; c++) row.push(cr(p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c], t)); out.push(row);
    } return out;
  }
  // linear interpolate dense rows by z (column 0, ascending)
  function at(D, z) {
    if (z <= D[0][0]) return D[0]; if (z >= D[D.length - 1][0]) return D[D.length - 1];
    let lo = 0, hi = D.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m][0] <= z) lo = m; else hi = m; }
    const t = (z - D[lo][0]) / ((D[hi][0] - D[lo][0]) || 1); return D[lo].map((v, i) => v + (D[hi][i] - v) * t);
  }
  // hull row = [z, halfW, h, y0, pw]; superellipse (|x|/w)^pw + (|y-c|/(h/2))^pw = 1
  const inside = (p, x, y) => { const w = p[1], h = p[2]; if (w <= 0.001 || h <= 0.001) return false; const ax = Math.abs(x) / w; if (ax > 1) return false; const e = Math.pow(1 - Math.pow(ax, p[4]), 1 / p[4]); return Math.abs(y - (p[3] + h / 2)) <= h / 2 * e; };
  const topY = (D, z, x) => { const p = at(D, z), ax = Math.min(1, Math.abs(x) / p[1]); return p[3] + p[2] / 2 * (1 + Math.pow(1 - Math.pow(ax, p[4]), 1 / p[4])); };
  const frontZ = (D, x, y) => { for (let i = D.length - 1; i >= 0; i--) if (inside(D[i], x, y)) return D[i][0]; return null; };
  const rearZ = (D, x, y) => { for (let i = 0; i < D.length; i++) if (inside(D[i], x, y)) return D[i][0]; return null; };
  // outward surface normal of the nose/tail at (x,y): sgn=+1 front, -1 rear
  function endNormal(D, x, y, sgn) {
    const f = sgn > 0 ? frontZ : rearZ, d = 0.07, z0 = f(D, x, y); if (z0 === null) return [0, 0, sgn];
    const zx1 = f(D, x + d, y), zx0 = f(D, x - d, y), zy1 = f(D, x, y + d), zy0 = f(D, x, y - d);
    const fx = (zx1 === null || zx0 === null) ? 0 : (zx1 - zx0) / (2 * d), fy = (zy1 === null || zy0 === null) ? 0 : (zy1 - zy0) / (2 * d);
    const n = [sgn * -fx, sgn * -fy, sgn], L = Math.hypot(n[0], n[1], n[2]); return [n[0] / L, n[1] / L, n[2] / L];
  }
  return { dense, at, inside, topY, frontZ, rearZ, endNormal, cl };
})();

/* Arch geometry shared by every car: wheel centre height + opening radius */
const ARCH = { cy: 0.34, cut: 0.43, flare: 0.47 };

/* One entry per CARS[] id. K = hull rows [z, halfW, height, y0, pw].
   cab = canopy rows [z, halfW, yTop|null, pw]  (first/last row = base of windscreen / rear glass).
   head/tail = lamp apertures on the nose/tail (x is the +x side, mirrored). */
const CAR_SPEC = [
  { // 0 VANTA H1 hypercar
    cat: 'hyper',
    K: [[-2.35, .12, .10, .30, 2.2], [-2.1, .66, .36, .22, 2.5], [-1.7, .92, .58, .12, 2.6], [-1.3, 1.00, .70, .12, 2.6], [-.8, .94, .70, .12, 2.6], [-.2, .87, .66, .12, 2.6], [.4, .86, .62, .12, 2.6], [.9, .91, .60, .12, 2.6], [1.3, .96, .60, .12, 2.6], [1.8, .80, .42, .12, 2.6], [2.1, .56, .24, .12, 2.5], [2.35, .14, .08, .14, 2.2]],
    cab: [[1.05, .68, null, 2.4], [.2, .70, 1.08, 2.4], [-.5, .72, 1.08, 2.4], [-1.2, .66, null, 2.4]], roof: [.2, -.5],
    head: { x: .60, y: .30, rx: .21, ry: .055 }, tail: { x: .55, y: .44, rx: .27, ry: .05 },
    splitter: { w: 1.80, zc: 2.14 }, wing: 'swan', exhaust: [[.28, .30], [-.28, .30]], mirror: .5
  },
  { // 1 classic muscle-car wheel and interior fallback; the GLB provides the exterior
    cat: 'road',
    K: [[-2.4, .10, .08, .20, 2.2], [-2.1, .60, .30, .16, 2.5], [-1.7, .86, .46, .12, 2.6], [-1.25, .96, .54, .12, 2.6], [-.8, .80, .50, .12, 2.6], [-.1, .76, .44, .12, 2.6], [.6, .78, .42, .12, 2.6], [1.0, .90, .50, .12, 2.6], [1.25, .96, .54, .12, 2.6], [1.75, .88, .38, .12, 2.6], [2.1, .68, .22, .12, 2.5], [2.4, .12, .06, .12, 2.2]],
    cab: [[.95, .56, null, 2.5], [.35, .60, 1.02, 2.5], [-.35, .62, 1.04, 2.5], [-.9, .54, null, 2.5]], roof: [.35, -.35],
    head: { x: .62, y: .28, rx: .19, ry: .06 }, tail: { x: .30, y: .34, rx: .15, ry: .06 },
    splitter: { w: 1.80, zc: 2.19 }, wing: 'lmp', exhaust: [[.18, .26]], mirror: .5
  },
  { // 2 BMW M4 GT3
    cat: 'gt3',
    K: [[-2.2, .20, .16, .28, 2.3], [-2.0, .80, .42, .22, 2.8], [-1.6, .95, .66, .12, 2.9], [-1.3, .99, .72, .12, 2.9], [-.6, .95, .74, .12, 2.9], [.4, .95, .72, .12, 2.9], [1.0, .97, .72, .12, 2.9], [1.3, .99, .70, .12, 2.9], [1.8, .93, .54, .12, 2.8], [2.1, .80, .34, .12, 2.6], [2.2, .30, .18, .14, 2.3]],
    cab: [[1.0, .80, null, 3], [.5, .82, 1.22, 3], [-.6, .84, 1.22, 3], [-1.15, .80, null, 3]], roof: [.5, -.6],
    head: { x: .66, y: .40, rx: .20, ry: .08 }, tail: { x: .62, y: .50, rx: .20, ry: .07 },
    splitter: { w: 1.92, zc: 2.0 }, wing: 'gt3', exhaust: [[.62, .26]], mirror: .5
  },
  { // 3 HERITAGE C9 Group C
    cat: 'groupc',
    K: [[-2.4, .10, .12, .22, 2.2], [-2.1, .70, .34, .18, 2.5], [-1.7, .94, .56, .12, 2.6], [-1.35, 1.04, .62, .12, 2.6], [-.8, .90, .52, .12, 2.6], [-.2, .80, .44, .12, 2.6], [.6, .82, .42, .12, 2.6], [1.1, .96, .52, .12, 2.6], [1.35, 1.04, .58, .12, 2.6], [1.8, .90, .40, .12, 2.6], [2.15, .70, .22, .12, 2.5], [2.4, .12, .07, .12, 2.2]],
    cab: [[.95, .56, null, 2.4], [.4, .62, 1.00, 2.4], [-.4, .64, 1.00, 2.4], [-1.0, .56, null, 2.4]], roof: [.4, -.4],
    head: { x: .66, y: .30, rx: .20, ry: .06 }, tail: { x: .55, y: .42, rx: .40, ry: .05 },
    splitter: { w: 1.90, zc: 2.2 }, wing: 'groupc', exhaust: [[.3, .28], [-.3, .28]], mirror: .5
  },
  { // 4 APEX X road car
    cat: 'road',
    K: [[-2.35, .15, .12, .30, 2.3], [-2.1, .74, .38, .24, 2.6], [-1.7, .94, .56, .12, 2.7], [-1.4, 1.04, .68, .12, 2.7], [-.6, .92, .64, .12, 2.7], [.2, .89, .58, .12, 2.7], [.9, .92, .58, .12, 2.7], [1.3, 1.00, .62, .12, 2.7], [1.8, .84, .42, .12, 2.6], [2.1, .62, .26, .14, 2.5], [2.35, .15, .10, .16, 2.3]],
    cab: [[1.2, .70, null, 2.4], [.55, .74, 1.10, 2.4], [-.3, .76, 1.10, 2.4], [-1.15, .70, null, 2.4]], roof: [.55, -.3],
    head: { x: .62, y: .34, rx: .22, ry: .07 }, tail: { x: .60, y: .44, rx: .24, ry: .08 },
    splitter: { w: 1.74, zc: 2.14 }, wing: 'duck', exhaust: [[.32, .30], [-.32, .30]], mirror: .5
  }
];

/* canopy helpers: rows -> dense; point on canopy at z, theta (0 = +x base ... PI = -x base) */
function canopyDense(spec, D) {
  const rows = spec.cab.map(r => [r[0], r[1], r[2] === null ? CG.topY(D, r[0], 0) + 0.03 : r[2], r[3]]).sort((a, b) => a[0] - b[0]);
  return CG.dense(rows, 60);
}
function canopyPt(C, D, z, th) {
  const p = CG.at(C, z), w = p[1], pw = p[3], c = Math.cos(th), s = Math.sin(th);
  const yBase = CG.topY(D, z, w) - 0.05, yTop = Math.max(p[2], yBase + 0.02);
  return [Math.sign(c) * Math.pow(Math.abs(c), 2 / pw) * w, yBase + (yTop - yBase) * Math.pow(Math.abs(s), 2 / pw), z];
}

/* Aero + body add-ons as plain data. Every part carries the anchors that prove it is attached.
   box: {k:'box', c:[x,y,z], s:[w,h,d], rx, mat}   strut: {k:'strut', a, b, t, mat}
   chk: [{name, p:[x,y,z], hull:true}] = embedded hull anchor ; [{name, p, box:index}] = point inside a box */
function aeroParts(id, D) {
  const S = CAR_SPEC[id], P = [], deck = (z, x) => CG.topY(D, z, x), L = D[0][0];
  const nz = D[D.length - 1][0], tz = D[0][0];
  // --- front splitter (lies under the nose, overlapping the hull floor) + endplates
  const sp = S.splitter;
  P.push({ k: 'box', name: 'splitter', c: [0, .115, sp.zc], s: [sp.w, .05, .56], rx: 0, mat: 'carbon', crumple: 1, chk: [{ name: 'splitter overlaps hull floor', p: [0, .13, sp.zc - .24], hull: true }] });
  for (const sd of [-1, 1]) P.push({ k: 'box', name: 'splitter endplate', c: [sd * sp.w / 2, .15, sp.zc], s: [.025, .12, .52], rx: 0, mat: 'carbon', crumple: 1 });
  // --- diffuser + fins, overlapping the rear floor
  P.push({ k: 'box', name: 'diffuser', c: [0, .2, tz + .42], s: [1.25, .035, .6], rx: -.3, mat: 'carbon', chk: [{ name: 'diffuser overlaps hull floor', p: [0, .16, tz + .62], hull: true }] });
  for (const x of [-.42, -.14, .14, .42]) P.push({ k: 'box', name: 'diffuser fin', c: [x, .2, tz + .44], s: [.02, .15, .58], rx: -.3, mat: 'carbon' });
  // --- rear wing: main plane + supports that start INSIDE the rear bodywork
  const wing = (zw, yw, span, chord, rxA) => { const i = P.length; P.push({ k: 'box', name: 'rear wing', c: [0, yw, zw], s: [span, .03, chord], rx: rxA, mat: 'carbon', wing: 1 }); return i; };
  const sup = (name, x, zA, zB, yB, wi, t = .045) => { // from embedded hull point up to wing underside
    const a = [x, deck(zA, x) - .03, zA], b = [x, yB, zB];
    P.push({ k: 'strut', name, a, b, t, mat: 'carbon', chk: [{ name: name + ' foot in hull', p: a, hull: true }, { name: name + ' head in wing', p: [b[0], b[1] + .01, b[2]], box: wi }] });
  };
  const ep = (x, yw, zw, h, d) => P.push({ k: 'box', name: 'wing endplate', c: [x, yw + .02, zw], s: [.028, h, d], rx: 0, mat: 'carbon' });
  if (S.wing === 'swan') { const zw = tz + .3, yw = 1.02, w = wing(zw, yw, 1.62, .34, .1); for (const x of [-.4, .4]) sup('swan-neck', x, zw + .5, zw, yw - .03, w); ep(-.82, yw, zw, .28, .42); ep(.82, yw, zw, .28, .42); }
  if (S.wing === 'lmp') {
    const zw = tz + .22, yw = 1.0, w = wing(zw, yw, 1.7, .4, .1); sup('wing pylon', 0, zw + .55, zw, yw - .03, w, .06);
    for (const x of [-.78, .78]) sup('fender strut', x, zw + .62, zw, yw - .03, w); ep(-.86, yw, zw, .3, .46); ep(.86, yw, zw, .3, .46);
    P.push({ k: 'box', name: 'shark fin', c: [0, deck(-1.5, 0) + .2, -1.5], s: [.03, .42, 1.15], rx: 0, mat: 'paint', chk: [{ name: 'shark fin foot in hull', p: [0, deck(-1.5, 0) - .01, -1.5], hull: true }] });
  }
  if (S.wing === 'gt3') { const zw = tz + .2, yw = 1.17, w = wing(zw, yw, 1.92, .38, .08); for (const x of [-.52, .52]) sup('wing upright', x, zw + .1, zw, yw - .03, w, .05); ep(-.96, yw, zw, .3, .44); ep(.96, yw, zw, .3, .44); }
  if (S.wing === 'groupc') { const zw = tz + .12, yw = 1.2, w = wing(zw, yw, 1.9, .42, .1); for (const x of [-.78, .78]) sup('wing strut', x, zw + .58, zw, yw - .03, w, .055); sup('centre pylon', 0, zw + .55, zw, yw - .03, w, .05); ep(-.95, yw, zw, .34, .5); ep(.95, yw, zw, .34, .5); }
  if (S.wing === 'duck') { const zw = tz + .32; P.push({ k: 'box', name: 'ducktail', c: [0, deck(zw, 0) + .01, zw], s: [.98, .05, .3], rx: .12, mat: 'paint', chk: [{ name: 'ducktail sits on deck', p: [0, deck(zw, 0) - .01, zw], hull: true }] }); for (const x of [-.5, .5]) P.push({ k: 'box', name: 'ducktail fence', c: [x, deck(zw, x) + .035, zw], s: [.025, .08, .3], rx: .12, mat: 'paint' }); }
  // --- exhaust tips: start inside the tail, poke out of it
  S.exhaust.forEach(([x, y]) => { const rz = CG.rearZ(D, x, y); if (rz === null) return; const z0 = rz + .3, z1 = rz - .045; P.push({ k: 'pipe', name: 'exhaust', c: [x, y, (z0 + z1) / 2], len: z0 - z1, r: .06, mat: 'metal', chk: [{ name: 'exhaust root in hull', p: [x, y, z0 - .05], hull: true }] }); });
  return P;
}

/* ===== CAR BUILDER (THREE) — every part is placed from CAR_SPEC / CG surface maths ===== */
const carbon = new T.MeshPhysicalMaterial({ map: cvTex(g => { g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { g.fillStyle = (x + y) % 2 ? '#1d1d21' : '#08080a'; g.fillRect(x * 8, y * 8, 8, 8); g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x * 8, y * 8 + (x % 2) * 4, 8, 2); } }, 4), roughness: 0.3, metalness: 0.3, clearcoat: 1 });
const glassMat = new T.MeshPhysicalMaterial({ color: 0x0a1118, metalness: 0.6, roughness: 0.05, transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false }); paint.side = T.DoubleSide;
const MAT = {
  carbon, paint, dark, metal: new T.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.9, roughness: 0.3 }),
  chrome: new T.MeshStandardMaterial({ color: 0xe6e9ee, metalness: 1, roughness: 0.08, side: T.DoubleSide }),
  liner: new T.MeshStandardMaterial({ color: 0x08090b, roughness: 0.95, side: T.DoubleSide }),
  cage: new T.MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.8, roughness: 0.35 }),
  seat: new T.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.95 }), leather: new T.MeshStandardMaterial({ color: 0x2a2522, roughness: 0.6 }),
  belt: new T.MeshStandardMaterial({ color: 0xb01218, roughness: 0.8 }), beltK: new T.MeshStandardMaterial({ color: 0x151515, roughness: 0.8 }),
  lensClear: new T.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.02, metalness: 0, depthWrite: false }),
  lensRed: new T.MeshPhysicalMaterial({ color: 0x9a0a0a, transparent: true, opacity: 0.5, roughness: 0.05, metalness: 0, depthWrite: false }),
  mirrorGlass: new T.MeshStandardMaterial({ color: 0xaab4c0, metalness: 1, roughness: 0.04 })
};
const _V = new T.Vector3(), _X = new T.Vector3(), _Y = new T.Vector3(), _Z = new T.Vector3(), _M = new T.Matrix4();
const model = new T.Group(); model.position.y = -0.89; root.add(model);
const bodyG = new T.Group(); model.add(bodyG);
const lvc = document.createElement('canvas'); lvc.width = lvc.height = 256; const lvt = new T.CanvasTexture(lvc); lvt.colorSpace = T.SRGBColorSpace; lvt.wrapS = T.RepeatWrapping; paint.map = lvt; paint.needsUpdate = true;
function livery(k) { const g = lvc.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#16181c'; if (k === 1) g.fillRect(112, 0, 32, 256); if (k === 2) { g.fillRect(106, 0, 14, 256); g.fillRect(136, 0, 14, 256); } if (k === 3) { g.beginPath(); g.arc(128, 128, 38, 0, 6.3); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(String((typeof CAR !== 'undefined' ? CAR.id : 0) * 11 + 7), 128, 144); } if (k === 4) { g.fillRect(102, 0, 11, 256); g.fillRect(143, 0, 11, 256); g.fillStyle = '#c4141c'; g.fillRect(96, 0, 4, 256); g.fillRect(156, 0, 4, 256); } if (k === 5) { g.fillRect(14, 0, 24, 256); g.fillRect(218, 0, 24, 256); } lvt.needsUpdate = true; }
let damageMarks = [], frontCrumple = null, CARCHK = [], LM = null, SHIFT = [];

/* ===== CRASH SYSTEM: impact-localized hull deformation (cumulative), sparks/debris pool, damaged wheels (toe-in, camber, grip loss) ===== */
const CRASH = (() => {
  const N = 160, P = new Float32Array(N * 3), V = new Float32Array(N * 3), C = new Float32Array(N * 3), L = new Float32Array(N);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
  const pts = new T.Points(g, new T.PointsMaterial({ size: 0.1, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  pts.frustumCulled = false; pts.visible = false; scene.add(pts);
  let H = null, orig = null, off = null, hx = 1, hy = 0.5, hz = 2, head = 0, hits = 0, alive = 0;
  const tyre = [0, 0, 0, 0], v = new T.Vector3(), q = new T.Quaternion();
  const hash = i => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  function refresh() { const pa = H.geometry.attributes.position, a = pa.array; for (let i = 0; i < a.length; i++) a[i] = orig[i] + off[i]; pa.needsUpdate = true; H.geometry.computeBoundingSphere(); }
  function bind(mesh) {
    H = mesh; orig = H.geometry.attributes.position.array.slice(); off = new Float32Array(orig.length); tyre.fill(0); hits = 0;
    let x1 = 0, z1 = 0, y0 = 1e9, y1 = -1e9; for (let i = 0; i < orig.length; i += 3) { x1 = Math.max(x1, Math.abs(orig[i])); z1 = Math.max(z1, Math.abs(orig[i + 2])); y0 = Math.min(y0, orig[i + 1]); y1 = Math.max(y1, orig[i + 1]); }
    hx = x1; hz = z1; hy = (y0 + y1) / 2;
  }
  function hit(dv, dx, dz) {
    if (!H) return;
    v.set(dx, 0, dz).applyQuaternion(q.copy(root.quaternion).invert()); const m = Math.hypot(v.x, v.z); if (m < 1e-3) return;
    const cx = -v.x / m, cz = -v.z / m, s = Math.max(Math.abs(cx) / hx, Math.abs(cz) / hz), px = cx / s, pz = cz / s;   // contact point on the hull outline (side the car moved into)
    const depth = Math.min(0.3, dv * 0.011), R2 = (0.75 + Math.min(dv, 25) * 0.035) ** 2; hits++;
    for (let i = 0, n = orig.length / 3; i < n; i++) {
      const x = orig[3 * i], y = orig[3 * i + 1], z = orig[3 * i + 2], dy = (y - hy) / 0.55, w = Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / R2 - dy * dy); if (w < 0.02) continue;
      const k = depth * w * (.95 + .05*Math.cos(x*5+z*3)); off[3 * i] -= cx * k; off[3 * i + 2] -= cz * k; off[3 * i + 1] -= k * 0.2;
      const o = Math.hypot(off[3 * i], off[3 * i + 2]); if (o > 0.5) { off[3 * i] *= 0.5 / o; off[3 * i + 2] *= 0.5 / o; }
    }
    refresh();
    if (dv > 8 && Math.abs(cx) > 0.3) { const i = (cz >= 0 ? 0 : 2) + (cx >= 0 ? 0 : 1); tyre[i] = Math.min(1, tyre[i] + (dv - 6) / 30); }   // corner hits knock the nearest wheel out of line
    v.set(px, hy - 0.1, pz); root.localToWorld(v); const wx = v.x, wy = v.y, wz = v.z; v.set(cx, 0, cz).applyQuaternion(root.quaternion);
    for (let n = Math.min(48, Math.round(dv * 2.2)); n-- > 0;) {
      const k = head++ % N, dust = Math.random() < 0.3, sp = 2 + Math.random() * 6;
      P[3 * k] = wx; P[3 * k + 1] = wy; P[3 * k + 2] = wz; V[3 * k] = v.x * sp + (Math.random() - 0.5) * 4; V[3 * k + 1] = Math.random() * 4; V[3 * k + 2] = v.z * sp + (Math.random() - 0.5) * 4;
      L[k] = dust ? 0.9 + Math.random() * 0.6 : 0.35 + Math.random() * 0.45; C[3 * k] = dust ? 0.55 : 1; C[3 * k + 1] = dust ? 0.55 : 0.62; C[3 * k + 2] = dust ? 0.5 : 0.2;
    }
  }
  function step(dt) {
    if (!alive && !pts.visible) return; alive = 0; const f = Math.max(0, 1 - 2.2 * dt);
    for (let k = 0; k < N; k++) {
      if (L[k] <= 0) { C[3 * k] = C[3 * k + 1] = C[3 * k + 2] = 0; continue; } L[k] -= dt; alive++;
      V[3 * k + 1] -= 9 * dt; P[3 * k] += V[3 * k] * dt; P[3 * k + 1] += V[3 * k + 1] * dt; P[3 * k + 2] += V[3 * k + 2] * dt; C[3 * k] *= f; C[3 * k + 1] *= f; C[3 * k + 2] *= f;
    }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; pts.visible = alive > 0 || hits > 0 && alive > 0;
  }
  function repair() { if (H && hits) { off.fill(0); refresh(); } tyre.fill(0); hits = 0; }
  const sgn = i => (i & 1 ? 1 : -1);
  return { bind, hit, step, repair, toe: i => i < 2 ? tyre[i] * 0.1 * sgn(i) : 0, grip: i => i < 2 ? 1 - 0.35 * tyre[i] : 1, tilt: i => tyre[i] * 0.22 * sgn(i), show() { pts.visible = true; } };
})();

/* ---- generic mesh helpers (all return the mesh, parented immediately) ---- */
const put = (par, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, cast = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = cast; par.add(m); return m; };
const rbx = (par, w, h, d, r, mat, x, y, z, rx = 0, ry = 0, rz = 0) => put(par, rbox(w, h, d, Math.max(0.004, Math.min(r, w / 2 - 0.002, h / 2 - 0.002))), mat, x, y, z, rx, ry, rz);
function strut(par, a, b, t, mat) { const A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]), L = A.distanceTo(B); const m = new T.Mesh(new T.CylinderGeometry(t / 2, t / 2, L, 10), mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(_Y.set(0, 1, 0), _V.copy(B).sub(A).normalize()); m.castShadow = true; par.add(m); return m; }
const arcTube = (par, pts, r, mat) => { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2]))), 40, r, 8, false), mat); m.castShadow = true; par.add(m); return m; };
const ellipseTube = (rx, ry, r, mat) => { const pts = []; for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; pts.push(new T.Vector3(Math.cos(a) * rx, Math.sin(a) * ry, 0)); } const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 48, r, 8, true), mat); return m; };

/* ---- hull: loft of CAR_SPEC.K with cut-outs for arches, cabin and lamp apertures ---- */
function hullGeo(D, ring, cuts) {
  const pos = [], uv = [], idx = [], nz = D.length;
  for (let s = 0; s < nz; s++) { const p = D[s]; for (let r = 0; r < ring; r++) { const a = r / ring * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a); uv.push(r / ring, s / nz); pos.push(Math.sign(c) * Math.pow(Math.abs(c), 2 / p[4]) * p[1], p[3] + p[2] / 2 * (1 + Math.sign(sn) * Math.pow(Math.abs(sn), 2 / p[4])), p[0]); } }
  for (let s = 0; s < nz - 1; s++) for (let r = 0; r < ring; r++) {
    const a = s * ring + r, b = s * ring + (r + 1) % ring, c = a + ring, d = b + ring;
    const cx = (pos[3 * a] + pos[3 * b] + pos[3 * c] + pos[3 * d]) / 4, cy = (pos[3 * a + 1] + pos[3 * b + 1] + pos[3 * c + 1] + pos[3 * d + 1]) / 4, cz = (pos[3 * a + 2] + pos[3 * b + 2] + pos[3 * c + 2] + pos[3 * d + 2]) / 4;
    if (cuts.some(f => f(cx, cy, cz, D[s][3] + D[s][2] / 2))) continue; idx.push(a, c, b, b, c, d);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/* canopy: half-superellipse sections. wantRoof selects painted roof quads, otherwise glass */
function canopyGeo(C, D, roofZ, band, wantRoof, drop = 0) {
  const R = 40, pos = [], idx = [];
  for (let s = 0; s < C.length; s++) for (let r = 0; r <= R; r++) { const p = canopyPt(C, D, C[s][0], Math.PI * r / R); pos.push(p[0], p[1] - drop, p[2]); }
  for (let s = 0; s < C.length - 1; s++) for (let r = 0; r < R; r++) {
    const zm = (C[s][0] + C[s + 1][0]) / 2, thm = Math.PI * (r + 0.5) / R, isRoof = zm < roofZ[0] && zm > roofZ[1] && Math.abs(thm - Math.PI / 2) < band;
    if (isRoof !== wantRoof) continue; const a = s * (R + 1) + r, b = a + 1, c = a + R + 1, d = c + 1; idx.push(a, b, c, b, d, c);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ---- lamps ---- */
function mkLM() {
  const em=(color,intensity)=>{
    const m=new T.MeshPhysicalMaterial({color:0x394048,metalness:.55,roughness:.19,clearcoat:1,emissive:color,emissiveIntensity:intensity});
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 opticP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nopticP=position;');
      shader.fragmentShader='varying vec3 opticP;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat flute=.65+.35*cos(opticP.y*340.);totalEmissiveRadiance*=flute*(.4+.6*pow(abs(dot(normalize(vViewPosition),normal)),2.));');
    };return m;
  };
  return { head: em(0xdfeaff, 0.1), hi: em(0xcfe0ff, 0), drl: em(0xe8f4ff, 0.1), brake: em(0xff1008, 0.1), rev: em(0xffffff, 0), indF: [em(0xffa000, 0.05), em(0xffa000, 0.05)], indR: [em(0xffa000, 0.05), em(0xffa000, 0.05)], heads: [], rev1: null, tailPL: null };
}
function lampBasis(n, side) { _Y.set(0, 1, 0).addScaledVector(_Z.set(n[0], n[1], n[2]), -n[1]).normalize(); _Z.set(n[0], n[1], n[2]); _X.crossVectors(_Y, _Z); _M.makeBasis(_X.clone(), _Y.clone(), _Z.clone()); const q = new T.Quaternion().setFromRotationMatrix(_M); return { q, out: Math.sign(_X.x * side) || 1 }; }
function buildLamp(G, kind, L, D, side) {
  const sgn = kind === 'head' ? 1 : -1, x = L.x, y = L.y, z = (kind === 'head' ? CG.frontZ(D, x, y) : CG.rearZ(D, x, y));
  const n = CG.endNormal(D, x, y, sgn); n[0] *= side; const U = new T.Group(); U.position.set(side * x, y, z); const B = lampBasis(n, side); U.quaternion.copy(B.q); G.add(U);
  const rx = L.rx, ry = L.ry, o = B.out;
  put(U, ellipseGeo(rx * 1.02, ry * 1.02), kind === 'head' ? MAT.lensClear : MAT.lensRed, 0, 0, 0.012, 0, 0, 0, false);
  const bz = ellipseTube(rx * 1.06, ry * 1.12, 0.014, MAT.chrome); bz.position.z = 0.004; U.add(bz);
  put(U, new T.CylinderGeometry(1, 0.88, 0.16, 24, 1, true).rotateX(Math.PI / 2).scale(rx, ry, 1), MAT.liner, 0, 0, -0.075, 0, 0, 0, false);
  if (kind === 'head') {
    put(U, new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(rx * 0.86, ry * 0.86, 0.09), MAT.chrome, 0, 0, -0.1, 0, 0, 0, false);
    put(U, new T.SphereGeometry(1, 16, 10).scale(ry * 0.52, ry * 0.52, 0.045), LM.head, -o * rx * 0.34, 0, -0.045, 0, 0, 0, false);
    put(U, new T.SphereGeometry(1, 16, 10).scale(ry * 0.4, ry * 0.4, 0.04), LM.hi, o * rx * 0.34, 0, -0.045, 0, 0, 0, false);
    put(U, new T.BoxGeometry(rx * 1.5, ry * 0.15, 0.012), LM.drl, 0, ry * 0.66, -0.012, 0, 0, 0, false);
    put(U, new T.BoxGeometry(rx * 1.1, ry * 0.13, 0.012), LM.indF[side > 0 ? 0 : 1], -o * rx * 0.05, -ry * 0.66, -0.012, 0, 0, 0, false);
    const p = U.position; return [p.x, p.y, p.z, n];
  }
  for (let i = 0; i < 5; i++) put(U, new T.BoxGeometry(rx * 0.3, ry * 0.9, 0.012), LM.brake, o * (-rx * 0.46 + i * rx * 0.2), 0, -0.03, 0, 0, 0, false);
  put(U, new T.BoxGeometry(rx * 0.3, ry * 0.9, 0.012), LM.indR[side > 0 ? 0 : 1], o * rx * 0.8, 0, -0.03, 0, 0, 0, false);
  put(U, new T.BoxGeometry(rx * 0.28, ry * 0.9, 0.012), LM.rev, -o * rx * 0.8, 0, -0.03, 0, 0, 0, false);
  const p = U.position; return [p.x, p.y, p.z, n];
}
function ellipseGeo(rx, ry) { return new T.CircleGeometry(1, 32).scale(rx, ry, 1); }

/* ---- steering wheel (rotates about its own axis) ---- */
const wheelRig = new T.Group(); model.add(wheelRig); const sw = new T.Group(); wheelRig.add(sw);
function buildWheelRig(c, S) {
  while (sw.children.length) dropVehicleGeometry(sw.children[0]); while (wheelRig.children.length > 1) dropVehicleGeometry(wheelRig.children[1]); SHIFT = [];
  const kind = { hyper: 'yoke', lmp: 'rect', gt3: 'flat', groupc: 'round', road: 'round' }[S.cat];
  const btn = (x, y, col) => put(sw, new T.CylinderGeometry(0.014, 0.014, 0.012, 10).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.4, roughness: 0.4 }), x, y, 0.03, 0, 0, 0, false);
  if (kind === 'round') { put(sw, new T.TorusGeometry(0.18, 0.02, 10, 36), MAT.leather, 0, 0, 0, 0, 0, 0, false); for (const a of [0, 2.1, 4.2]) put(sw, new T.BoxGeometry(0.17, 0.03, 0.02), MAT.cage, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0, 0, 0, a, false); put(sw, new T.CylinderGeometry(0.05, 0.05, 0.045, 16).rotateX(Math.PI / 2), MAT.dark, 0, 0, 0, 0, 0, 0, false); }
  if (kind === 'flat') { put(sw, new T.TorusGeometry(0.16, 0.02, 10, 36, Math.PI * 1.7), MAT.seat, 0, 0, 0, 0, 0, -1.1, false); rbx(sw, 0.2, 0.034, 0.034, 0.01, MAT.seat, 0, -0.152, 0); rbx(sw, 0.34, 0.05, 0.03, 0.015, MAT.carbon, 0, 0, 0); rbx(sw, 0.13, 0.11, 0.05, 0.02, MAT.dark, 0, 0, 0.012); }
  if (kind === 'rect') { rbx(sw, 0.36, 0.034, 0.034, 0.012, MAT.seat, 0, 0.12, 0); rbx(sw, 0.3, 0.034, 0.034, 0.012, MAT.seat, 0, -0.12, 0); for (const s of [-1, 1]) rbx(sw, 0.05, 0.27, 0.045, 0.02, MAT.seat, s * 0.19, 0, 0); rbx(sw, 0.28, 0.2, 0.04, 0.02, MAT.carbon, 0, 0, 0); }
  if (kind === 'yoke') { for (const s of [-1, 1]) rbx(sw, 0.075, 0.24, 0.06, 0.03, MAT.seat, s * 0.2, 0, 0); rbx(sw, 0.34, 0.03, 0.03, 0.012, MAT.carbon, 0, 0.11, 0); rbx(sw, 0.34, 0.03, 0.03, 0.012, MAT.carbon, 0, -0.11, 0); rbx(sw, 0.24, 0.17, 0.04, 0.02, MAT.carbon, 0, 0, 0); }
  [[-0.05, 0.03, 0xff3030], [0.05, 0.03, 0x30ff60], [-0.05, -0.03, 0x3080ff], [0.05, -0.03, 0xffd020]].forEach(([x, y, col]) => btn(x, y, col));
  put(sw, new T.CylinderGeometry(0.02, 0.02, 0.016, 12).rotateX(Math.PI / 2), MAT.metal, 0, 0, 0.035, 0, 0, 0, false);
  if (S.cat !== 'road') for (let i = 0; i < 9; i++) { const m = new T.MeshStandardMaterial({ color: 0x111111, emissive: i < 3 ? 0x00ff55 : i < 6 ? 0xffcc00 : 0xff2020, emissiveIntensity: 0 }); const a = Math.PI * (0.62 + i * 0.095); put(sw, new T.SphereGeometry(0.011, 8, 6), m, Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.03, 0, 0, 0, false); SHIFT.push(m); }
  for (const s of [-1, 1]) rbx(wheelRig, 0.03, 0.12, 0.012, 0.005, MAT.metal, s * 0.13, 0.02, -0.05); // shift paddles (do not rotate with the wheel)
  strut(wheelRig, [0, 0, -0.02], [0, -0.16, -0.32], 0.05, MAT.dark); // steering column to the dash
}

/* ---- live digital dash ---- */
const DASH = { cv: document.createElement('canvas'), last: 0 }; DASH.cv.width = 512; DASH.cv.height = 192; DASH.g = DASH.cv.getContext('2d'); DASH.tex = new T.CanvasTexture(DASH.cv); DASH.tex.colorSpace = T.SRGBColorSpace; DASH.mat = new T.MeshBasicMaterial({ map: DASH.tex, toneMapped: false });
const NAV = document.createElement('canvas'); NAV.width = 256; NAV.height = 128; { const g = NAV.getContext('2d'); g.fillStyle = '#0b1522'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#2b4a6b'; g.lineWidth = 6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 50 - 20, 0); g.lineTo(i * 50 + 40, 128); g.stroke(); } g.strokeStyle = '#ffb020'; g.lineWidth = 5; g.beginPath(); g.moveTo(128, 120); g.lineTo(128, 70); g.lineTo(190, 30); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(128, 70); g.lineTo(120, 88); g.lineTo(136, 88); g.fill(); }
const NAVMAT = new T.MeshBasicMaterial({ map: new T.CanvasTexture(NAV), toneMapped: false });
const ACC = { hyper: '#18d0ff', lmp: '#ff8a1c', gt3: '#35e07a', groupc: '#ffc21c', road: '#ff3b47' };
function drawDash() {
  const g = DASH.g, W = 512, H = 192, acc = ACC[CAR_SPEC[CAR.id].cat], rp = clamp(st.rpm / CAR.rl, 0, 1), kmh = Math.round(Math.abs(st.fwd) * 3.6), rev = st.fwd < -0.5 || (ctl.down && st.fwd < 0.5), gear = rev ? 'R' : (kmh < 2 && !ctl.up ? 'N' : st.g), blink = Math.sin(performance.now() / 1000 * 9.4) > 0;
  g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
  if (CAR_SPEC[CAR.id].cat === 'road') { // two analogue dials
    const dial = (cx, f, max, label, val) => { g.lineWidth = 12; g.strokeStyle = '#1b222b'; g.beginPath(); g.arc(cx, 105, 66, Math.PI * 0.8, Math.PI * 2.2); g.stroke(); g.strokeStyle = f > 0.85 && label === 'RPM' ? '#ff2a2a' : acc; g.beginPath(); g.arc(cx, 105, 66, Math.PI * 0.8, Math.PI * (0.8 + 1.4 * f)); g.stroke(); g.fillStyle = '#e9eef7'; g.font = 'bold 44px sans-serif'; g.textAlign = 'center'; g.fillText(val, cx, 118); g.fillStyle = '#7f8ca0'; g.font = '14px sans-serif'; g.fillText(label, cx, 142); };
    dial(110, rp, 1, 'RPM', Math.round(st.rpm / 100) / 10 + ''); dial(402, clamp(kmh / 320, 0, 1), 1, 'KM/H', kmh + ''); g.fillStyle = acc; g.font = 'bold 74px sans-serif'; g.textAlign = 'center'; g.fillText(gear, 256, 100);
  } else {
    const n = 32; for (let i = 0; i < n; i++) { const on = i / n < rp, col = i < 20 ? '#2dd36b' : i < 27 ? '#ffd23a' : '#ff2a2a'; g.fillStyle = on ? (rp > 0.94 && blink ? '#fff' : col) : '#161c24'; g.fillRect(16 + i * 15, 14, 12, 26); }
    g.fillStyle = '#e9eef7'; g.textAlign = 'right'; g.font = 'bold 84px sans-serif'; g.fillText(kmh, 250, 118); g.fillStyle = '#7f8ca0'; g.font = '16px sans-serif'; g.fillText('KM/H', 250, 142);
    g.textAlign = 'center'; g.fillStyle = acc; g.font = 'bold 110px sans-serif'; g.fillText(gear, 340, 130); g.textAlign = 'left'; g.fillStyle = '#7f8ca0'; g.font = '15px sans-serif'; g.fillText('RPM ' + Math.round(st.rpm / 10) * 10, 410, 70);
    g.fillText('TYRE ' + Math.round(st.tt) + 'C', 410, 94); g.fillText('BRAKE ' + Math.round(st.bt) + 'C', 410, 116); g.fillText('FUEL ' + Math.round(st.fuel * 100) + '%', 410, 138);
  }
  g.fillStyle = '#1b222b'; g.fillRect(16, 166, 130, 8); g.fillStyle = st.fuel < 0.15 && blink ? '#ff2a2a' : acc; g.fillRect(16, 166, 130 * st.fuel, 8);
  const lamp = (x, txt, on, col) => { g.fillStyle = on ? col : '#1a2029'; g.font = 'bold 13px sans-serif'; g.textAlign = 'left'; g.fillText(txt, x, 184); };
  lamp(170, 'ABS', AS.abs, '#ffb020'); lamp(206, 'TC', AS.tc, '#ffb020'); lamp(232, 'ESC', AS.esc, '#ffb020'); lamp(270, 'FUEL', st.fuel < 0.15, '#ff3030'); lamp(312, 'DMG', st.dmg > 0.25, '#ff3030'); lamp(352, 'NOS', st.nos < 0.99 && ctl.nos, '#30a0ff'); lamp(392, 'BRK', st.braking, '#ff3030');
  const lt = LS.mode === 2 ? '#30a0ff' : '#2dd36b'; lamp(430, 'LIGHT', LS.mode !== 3 && (LS.mode > 0 || autoHeadlights()), lt);
  const bl = LS.hazard || true; g.fillStyle = (LS.hazard || LS.left) && blink ? '#2dd36b' : '#1a2029'; g.beginPath(); g.moveTo(14, 56); g.lineTo(30, 46); g.lineTo(30, 66); g.fill(); g.fillStyle = (LS.hazard || LS.right) && blink ? '#2dd36b' : '#1a2029'; g.beginPath(); g.moveTo(498, 56); g.lineTo(482, 46); g.lineTo(482, 66); g.fill();
  DASH.tex.needsUpdate = true;
}

/* ---- the car itself ---- */
function buildCar(c) {
  damageMarks = []; frontCrumple = null; CARCHK = []; LM = mkLM(); const S = CAR_SPEC[c.id], D = CG.dense(S.K, 1200), Dm = CG.dense(S.K, 170), C = canopyDense(S, D), B = bodyG, cat = S.cat;
  const zf = S.cab[0][0], zr = S.cab[S.cab.length - 1][0], cw = z => CG.at(C, z)[1];
  /* hull with arches, cabin opening and lamp apertures cut out */
  const cuts = [];
  for (const zc of [c.wf, -c.wr]) cuts.push((x, y, z) => Math.abs(x) > c.tw - 0.3 && Math.hypot(y - ARCH.cy, z - zc) < ARCH.cut);
  cuts.push((x, y, z, cy0) => z > zr && z < zf && y > cy0 && Math.abs(x) < cw(z) - 0.04);
  const hd = S.head, tl = S.tail; cuts.push((x, y, z) => z > 1.2 && ((Math.abs(x) - hd.x) / hd.rx) ** 2 + ((y - hd.y) / hd.ry) ** 2 < 1); cuts.push((x, y, z) => z < -1.2 && ((Math.abs(x) - tl.x) / tl.rx) ** 2 + ((y - tl.y) / tl.ry) ** 2 < 1);
  const hull = new T.Mesh(hullGeo(Dm, 72, cuts), paint); hull.castShadow = hull.receiveShadow = true; B.add(hull); CRASH.bind(hull);
  /* canopy: glass + painted roof + dark headliner + pillars */
  put(B, canopyGeo(C, D, S.roof, 0.55, false), glassMat, 0, 0, 0, 0, 0, 0, false);
  put(B, canopyGeo(C, D, S.roof, 0.55, true), paint, 0, 0, 0); put(B, canopyGeo(C, D, S.roof, 0.55, true, 0.016), MAT.dark, 0, 0, 0, 0, 0, 0, false);
  for (const sd of [-1, 1]) {
    const th0 = sd > 0 ? 0.1 : Math.PI - 0.1, th1 = sd > 0 ? Math.PI / 2 - 0.55 : Math.PI / 2 + 0.55;
    strut(B, canopyPt(C, D, zf - 0.03, th0), canopyPt(C, D, S.roof[0], th1), 0.055, MAT.paint); strut(B, canopyPt(C, D, S.roof[1], th1), canopyPt(C, D, zr + 0.03, th0), 0.07, MAT.paint);
  }
  /* wheel arches: painted flare + dark inner shell + lip rings + back wall */
  for (const sd of [-1, 1]) for (const zc of [c.wf, -c.wr]) {
    const x0 = c.tw - 0.3, x1 = Math.max(c.tw + 0.2, CG.at(D, zc)[1] + 0.03), xc = sd * (x0 + x1) / 2, wd = x1 - x0, R = ARCH.flare;
    put(B, new T.CylinderGeometry(R, R, wd, 32, 1, true, -0.25, Math.PI + 0.5).rotateZ(Math.PI / 2), paint, xc, ARCH.cy, zc);
    put(B, new T.CylinderGeometry(R - 0.012, R - 0.012, wd, 32, 1, true, -0.25, Math.PI + 0.5).rotateZ(Math.PI / 2), MAT.liner, xc, ARCH.cy, zc, 0, 0, 0, false);
    const ring = x => { const pts = []; for (let i = 0; i <= 24; i++) { const a = -0.25 + (Math.PI + 0.5) * i / 24; pts.push([sd * x, ARCH.cy + Math.sin(a) * R, zc + Math.cos(a) * R]); } arcTube(B, pts, 0.016, MAT.carbon); };
    ring(x1); ring(x0);
    put(B, new T.CircleGeometry(R, 28).rotateY(sd * Math.PI / 2), MAT.liner, sd * (x0 + 0.01), ARCH.cy, zc, 0, 0, 0, false);
  }
  /* lamps (state-driven materials in LM) */
  LM.heads = []; const hp = [], tp = []; for (const sd of [-1, 1]) { hp.push(buildLamp(B, 'head', hd, D, sd)); tp.push(buildLamp(B, 'tail', tl, D, sd)); }
  LM.headPos = hp; LM.tailPos = tp;
  /* aero + exhaust from verified data */
  const AP = aeroParts(c.id, D); frontCrumple = new T.Group(); const zp = S.splitter.zc - 0.45; frontCrumple.position.z = zp; frontCrumple.userData.z0 = zp; B.add(frontCrumple);
  const mats = { carbon, paint, metal: MAT.metal };
  AP.forEach(p => {
    let m; const par = p.crumple ? frontCrumple : B, oz = p.crumple ? -zp : 0;
    if (p.k === 'box') m = rbx(par, p.s[0], p.s[1], p.s[2], 0.012, mats[p.mat], p.c[0], p.c[1], p.c[2] + oz, p.rx);
    else if (p.k === 'strut') m = strut(par, p.a, p.b, p.t, mats[p.mat]);
    else { m = put(B, new T.CylinderGeometry(p.r, p.r * 0.9, p.len, 14, 1, true).rotateX(Math.PI / 2), MAT.metal, p.c[0], p.c[1], p.c[2]); put(B, new T.CircleGeometry(p.r * 0.85, 14).rotateY(Math.PI), MAT.liner, p.c[0], p.c[1], p.c[2] + p.len / 2 - 0.05, 0, 0, 0, false); }
    (p.chk || []).forEach(k => { let ok; if (k.hull) ok = CG.inside(CG.at(D, k.p[2]), k.p[0], k.p[1]); else { const b = AP[k.box]; ok = Math.abs(k.p[0] - b.c[0]) <= b.s[0] / 2 + 0.02 && Math.abs(k.p[1] - b.c[1]) <= 0.06 && Math.abs(k.p[2] - b.c[2]) <= b.s[2] / 2 + 0.02; } CARCHK.push({ name: k.name, ok }); });
  });
  /* mirrors: stalk starts inside the canopy base, housing hangs off the end */
  const zm = zf - 0.3; for (const sd of [-1, 1]) { const th = sd > 0 ? 0 : Math.PI, A = canopyPt(C, D, zm, th), H = [A[0] + sd * 0.17, A[1] + 0.07, zm + 0.04]; strut(B, A, H, 0.03, MAT.dark); rbx(B, 0.12, 0.075, 0.18, 0.03, paint, H[0] + sd * 0.02, H[1], H[2]); put(B, new T.PlaneGeometry(0.1, 0.06).rotateY(Math.PI), MAT.mirrorGlass, H[0] + sd * 0.02, H[1], H[2] - 0.092, 0, 0, 0, false); CARCHK.push({ name: 'mirror stalk root in canopy', ok: CG.inside(CG.at(D, zm), A[0], A[1]) }); }
  /* ---------- interior, built around the driver's eye point ---------- */
  const E = [c.ex, c.eg, c.ez], zFront = zf - 0.1, zRear = c.ez + 0.5, floorY = 0.17, topA = c.eg - 0.2, hullTopF = CG.topY(D, zf, 0), topB = hullTopF + 0.05;
  rbx(B, 2 * Math.min(...C.map(r => r[1])) - 0.18, 0.02, zf - zr - 0.1, 0.008, MAT.dark, 0, floorY, (zf + zr) / 2);
  for (const sd of [-1, 1]) rbx(B, 0.03, 0.34, zf - zr - 0.2, 0.01, MAT.dark, sd * (Math.min(...C.map(r => r[1])) - 0.1), 0.34, (zf + zr) / 2);
  { // dash wedge with an open footwell under it
    const sh = new T.Shape(); [[zRear, topA - 0.14], [zRear, topA], [zFront, topB], [zFront, floorY], [zFront - 0.2, floorY], [zFront - 0.2, topA - 0.14]].forEach(([u, v], i) => i ? sh.lineTo(u, v) : sh.moveTo(u, v));
    const dw = 2 * cw(zRear) - 0.12, g = new T.ExtrudeGeometry(sh, { depth: dw, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); g.translate(0, 0, -dw / 2).rotateY(-Math.PI / 2);
    put(B, g, cat === 'road' ? MAT.leather : MAT.carbon, 0, 0, 0, 0, 0, 0, false);
    const topAt = z => topA + (topB - topA) * (z - zRear) / (zFront - zRear), ch = cat === 'road' ? 0.15 : 0.113, cl = put(B, new T.PlaneGeometry(cat === 'road' ? 0.4 : 0.3, ch), DASH.mat, c.ex, topAt(zRear + 0.2) + ch / 2 * 0.94 + 0.004, zRear + 0.2, 0.35, Math.PI, 0, false);
    if (cat === 'road' || cat === 'hyper') put(B, new T.PlaneGeometry(0.26, 0.13), NAVMAT, 0, topAt(zRear + 0.36) + 0.065 * 0.95 + 0.004, zRear + 0.36, 0.3, Math.PI, 0, false);
    if (cat === 'road' || cat === 'hyper') for (const vx of [-0.5, 0, 0.5]) { const vy = topA - 0.07; put(B, new T.TorusGeometry(0.035, 0.008, 8, 16), MAT.chrome, vx, vy, zRear - 0.018, 0, 0, 0, false); for (let k = 0; k < 3; k++) put(B, new T.BoxGeometry(0.06, 0.006, 0.006), MAT.dark, vx, vy - 0.014 + k * 0.014, zRear - 0.016, 0, 0, 0, false); }
  }
  for (const [px, py, pz, h, w] of [[0.1, 0.3, 0, 0.1, 0.07], [0, 0.3, 0, 0.1, 0.07], [-0.1, 0.3, 0, 0.1, 0.07]]) { if (px > 0.05 && cat === 'road') continue; rbx(B, w, h, 0.015, 0.005, MAT.metal, c.ex + px, py, zFront - 0.26 + pz, -0.5); } // pedals
  const sy = c.eg - 0.67, seat = x => { const sm = cat === 'road' ? MAT.leather : MAT.seat; rbx(B, 0.46, 0.09, 0.5, 0.03, sm, x, sy, c.ez - 0.28); rbx(B, 0.46, 0.6, 0.12, 0.05, sm, x, sy + 0.3, c.ez - 0.5, -0.18); for (const sd of [-1, 1]) rbx(B, 0.07, 0.4, 0.14, 0.03, MAT.seat, x + sd * 0.24, sy + 0.28, c.ez - 0.46, -0.18); rbx(B, 0.26, 0.2, 0.08, 0.04, MAT.seat, x, c.eg + 0.02, c.ez - 0.42, -0.12); };
  seat(c.ex); if ((cat === 'road' || cat === 'hyper') && c.ex !== 0) { seat(-c.ex); rbx(B, 0.2, 0.28, zf - zr - 0.9, 0.04, MAT.dark, 0, 0.32, (zf + zr) / 2 + 0.05); }
  const racing = cat !== 'road'; for (const sd of [-1, 1]) { strut(B, [c.ex + sd * 0.14, c.eg - 0.06, c.ez - 0.5], [c.ex + sd * 0.1, sy + 0.2, c.ez - 0.1], 0.045, racing ? MAT.belt : MAT.beltK); if (!racing) break; }
  rbx(B, 0.4, 0.04, 0.05, 0.015, racing ? MAT.belt : MAT.beltK, c.ex, sy + 0.2, c.ez - 0.1);
  const rvz = S.roof[0] + 0.12, ry = CG.at(C, rvz)[2] - 0.1; strut(B, [0, ry + 0.1, rvz + 0.05], [0, ry + 0.02, rvz], 0.02, MAT.dark); rbx(B, 0.24, 0.07, 0.04, 0.02, MAT.dark, 0, ry, rvz - 0.02); put(B, new T.PlaneGeometry(0.21, 0.05).rotateY(Math.PI), MAT.mirrorGlass, 0, ry, rvz - 0.045, 0, 0, 0, false); // rear-view mirror
  if (cat === 'gt3' || cat === 'lmp' || cat === 'groupc') { // roll cage
    const wC = Math.min(...C.map(r => r[1])) - 0.14, yR = r => CG.at(C, r)[2] - 0.06, zb = c.ez - 0.66;
    for (const sd of [-1, 1]) { strut(B, [sd * wC, floorY + 0.02, zb], [sd * wC * 0.92, yR(zb), zb], 0.04, MAT.cage); strut(B, [sd * wC, 0.5, zf - 0.3], [sd * wC * 0.9, yR(S.roof[0] - 0.05), S.roof[0] - 0.05], 0.04, MAT.cage); strut(B, [sd * wC * 0.92, yR(zb), zb], [sd * wC * 0.9, yR(S.roof[0] - 0.05), S.roof[0] - 0.05], 0.04, MAT.cage); strut(B, [sd * wC, 0.62, zf - 0.3], [sd * wC, 0.62, zb], 0.035, MAT.cage); }
    strut(B, [-wC * 0.92, yR(zb), zb], [wC * 0.92, yR(zb), zb], 0.04, MAT.cage); strut(B, [-wC, 0.62, zb], [wC * 0.92, yR(zb), zb], 0.03, MAT.cage);
  }
  buildWheelRig(c, S); wheelRig.position.set(c.ex, c.eg - 0.3, c.ez + 0.52); wheelRig.rotation.set(cat === 'road' ? 0.3 : 0.15, 0, 0);
  /* damage decals + lights */
  const addMark = (geo, x, y, z, rot, th) => { const m = new T.MeshBasicMaterial({ color: 0x22252a, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }); put(B, geo, m, x, y, z, rot[0], rot[1], rot[2], false); damageMarks.push({ material: m, threshold: th }); };
  const zb2 = Math.min(zf + 0.5, 1.55); addMark(new T.PlaneGeometry(0.62, 0.16).rotateX(-Math.PI / 2), 0, CG.topY(D, zb2, 0) + 0.004, zb2, [0, 0, 0], 0.03);
  for (const sd of [-1, 1]) addMark(new T.PlaneGeometry(0.72, 0.13), sd * (CG.at(D, 0.15)[1] + 0.004), CG.at(D, 0.15)[3] + CG.at(D, 0.15)[2] / 2, 0.15, [0, sd * Math.PI / 2, 0], sd > 0 ? 0.12 : 0.24);
}
function placeLights(c) {
  const [hl, hr] = LM.headPos, tl = LM.tailPos[0], tr = LM.tailPos[1]; const off = -0.89;
  heads.forEach((l, i) => { const p = i ? hr : hl; l.position.set(p[0], p[1] + off, p[2] + 0.08); l.userData.base = [p[0], p[1] + off, p[2]]; });
  revSpot.position.set(0, tl[1] + off, tl[2] - 0.1); tailPL.position.set(0, tl[1] + off + 0.05, tl[2] - 0.5);
}
function dropVehicleGeometry(group) {
  if(!group)return;
  group.removeFromParent();
  group.traverse(part=>part.geometry?.dispose());
}
function setCar(c) {
  CAR = c; while (bodyG.children.length) { const o = bodyG.children[0]; bodyG.remove(o); o.traverse(n => { if (n.geometry) n.geometry.dispose(); }); }
  buildCar(c); buildRims(c); placeLights(c); paint.color.set(paintHex()); livery(+$('liv').value);
  try { const col = body.collider(0); col.setMass(c.m - 250); col.setHalfExtents({ x: 0.9, y: 0.32, z: c.hl }); body.setAdditionalMassProperties(250, { x: 0, y: c.cg, z: 0 }, { x: 120, y: 160, z: 120 }, { x: 0, y: 0, z: 0, w: 1 }, true); } catch (e) { }
  WP.forEach((p, i) => { p[0] = (i % 2 ? -1 : 1) * c.tw; p[2] = i < 2 ? c.wf : -c.wr; const w = wheels[i]; w.piv.position.x = p[0]; w.piv.position.z = p[2]; w.spin.scale.x = c.ww; try { vc.setWheelChassisConnectionPointCs(i, { x: p[0], y: p[1], z: p[2] }); } catch (e) { } vc.setWheelSuspensionStiffness(i, c.sp); vc.setWheelSuspensionCompression(i, 2.4 * c.dm); vc.setWheelSuspensionRelaxation(i, 3 * c.dm); vc.setWheelMaxSuspensionForce(i, 6500); });
}

/* ===== LE MANS HYPERCAR (imported OBJ -> creased-normal buffers, wheels split per corner, embedded) ===== */
await stage(66, 'Building vehicle models');
const LMD = RedlineAssets.LMD; let LMH = null;
const lmB = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const lmGeo = (p, n) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(lmB(p)), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(lmB(n)), 3, true)); return g; };
const lmMat = { carbon: new T.MeshStandardMaterial({ color: 0x14171a, metalness: 0.4, roughness: 0.35 }), rubber: new T.MeshStandardMaterial({ color: 0x101012, roughness: 0.85 }), rim: new T.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.95, roughness: 0.22 }), metal: new T.MeshStandardMaterial({ color: 0x555b62, metalness: 0.9, roughness: 0.35 }), glass: new T.MeshPhysicalMaterial({ color: 0x0a1a24, metalness: 0.9, roughness: 0.05, transparent: true, opacity: 0.55 }) };
const setCarOrig = setCar;
setCar = function (c) {   // CARS[0] gets the imported model: body in chase view, original interior/body kept for cockpit view; the 4 wheels live in the existing wheel groups so steering, suspension and spin drive them
  const lm = c.id === 1; if (lm) Object.assign(c, LMD.spec);
  wheels.forEach(w => { w.spin.children.forEach(o => o.visible = true); w.piv.children.forEach(o => o.visible = true); if (w.lm) { dropVehicleGeometry(w.lm); w.lm = null; } });
  LMH = null; setCarOrig(c); if (!lm) return;
  const proc = bodyG.children.slice(), g = new T.Group(), mat = k => k === 'body' ? paint : k === 'light' ? LM.head : k === 'red' ? LM.brake : lmMat[k], mk = (k, p, n) => { const m = new T.Mesh(lmGeo(p, n), mat(k)); m.castShadow = true; return m; };
  g.position.y = LMD.ride; LMD.body.forEach(([k, p, n]) => g.add(mk(k, p, n))); bodyG.add(g);
  wheels.forEach((w, i) => { const wg = new T.Group(); LMD.wheels[i].forEach(([k, p, n]) => wg.add(mk(k, p, n))); w.spin.add(wg); w.lm = wg; });
  LMH = { g, proc }; try { RF.key = ''; } catch (e) { }
};
function lmhTick() { if (!LMH) return; const ck = !!camMode; LMH.g.visible = !ck; LMH.proc.forEach(o => o.visible = ck); wheels.forEach(w => { w.spin.children.forEach(o => o.visible = o === w.lm ? !ck : ck); w.piv.children.forEach(o => { if (o !== w.spin) o.visible = ck; }); }); }
const BMD={"parts":[[10,"brake",-1,"",158,618,0,1896,2844],[11,"head",-1,"",172,576,4080,6144,7176],[8,"brake",-1,"",38,102,8328,8784,9012],[7,"brake",-1,"",260,1230,9216,12336,13896],[13,"head",-1,"",1130,2802,16356,29916,36696],[14,"glass",-1,"",766,2388,42300,51492,56088],[12,"head",-1,"",454,1170,60864,66312,69036],[31,"glass",-1,"",186,510,71376,73608,74724],[29,"",-1,"",168,504,75744,77760,78768],[27,"",-1,"",152,498,79776,81600,82512],[28,"",-1,"",3201,14781,83508,121920,141128],[41,"",-1,"",4616,19800,170692,226084,253780],[39,"",-1,"",5896,14874,293380,364132,399508],[38,"",-1,"",4140,12423,429256,478936,503776],[47,"",-1,"",72,180,528624,529488,529920],[48,"glass",-1,"",358,1206,530280,534576,536724],[45,"",-1,"",2004,5172,539136,563184,575208],[44,"",-1,"",1957,10182,585552,609036,620780],[42,"",-1,"",408,1032,641144,646040,648488],[43,"",-1,"",2221,9465,650552,677204,690532],[1,"",-1,"",443,1398,709464,714780,717440],[2,"",-1,"",1760,5052,720236,741356,751916],[3,"",-1,"",1596,4608,762020,781172,790748],[4,"",0,"spin",3038,13662,799964,836420,854648],[4,"",1,"spin",3038,13662,881972,918428,936656],[4,"",2,"spin",3038,13662,963980,1000436,1018664],[4,"",3,"spin",3038,13662,1045988,1082444,1100672],[9,"",0,"spin",672,3120,1127996,1136060,1140092],[9,"",1,"spin",672,3120,1146332,1154396,1158428],[9,"",2,"spin",672,3120,1164668,1172732,1176764],[9,"",3,"spin",672,3120,1183004,1191068,1195100],[15,"",-1,"",184,564,1201340,1203548,1204652],[16,"",-1,"",472,1398,1205780,1211444,1214276],[19,"",0,"spin",182,360,1217072,1219256,1220348],[19,"",1,"spin",182,360,1221068,1223252,1224344],[19,"",2,"spin",182,360,1225064,1227248,1228340],[19,"",3,"spin",182,360,1229060,1231244,1232336],[18,"",0,"piv",776,2295,1233056,1242368,1247024],[18,"",1,"piv",776,2295,1251616,1260928,1265584],[18,"",2,"piv",1014,2598,1270176,1282344,1288428],[18,"",3,"piv",1014,2598,1293624,1305792,1311876],[20,"",0,"piv",88,249,1317072,1318128,1318656],[20,"",1,"piv",88,249,1319156,1320212,1320740],[20,"",2,"piv",106,327,1321240,1322512,1323148],[20,"",3,"piv",106,327,1323804,1325076,1325712],[22,"",-1,"",96,276,1326368,1327520,1328096],[23,"",-1,"",2221,10428,1328648,1355300,1368628],[24,"",-1,"",2386,7662,1389484,1418116,1432432],[26,"",-1,"",13566,45603,1447756,1610548,1691944],[25,"paint",-1,"",14068,47619,1783152,1951968,2036376],[33,"",-1,"",33785,97293,2131616,2537036,2739748],[36,"",-1,"",20302,52398,2934336,3177960,3299772],[40,"",-1,"",4308,10812,3404568,3456264,3482112]],"mats":{"10":[0.321,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"11":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"8":[0.398,0.398,0.398,1.0,0.0,0.6,0,0,0,1],"7":[0.741,0.0,0.0,0.846,0.0,0.6,0,0,0,1],"13":[0.342,0.342,0.342,1.0,0.0,0.6,0,0,0,1],"14":[1.0,1.0,1.0,0.0,0.0,0.6,0,0,0,1],"12":[1.0,0.708,0.123,1.0,0.0,0.6,0,0,0,1],"31":[1.0,1.0,1.0,0.675,0.0,0.6,0,0,0,1],"29":[0.5,0.5,0.5,1,0.0,0.6,0,0,0,1],"27":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"28":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"41":[0.5,0.5,0.5,1,0.0,0.6,0,0,0,1],"39":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"38":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"47":[0.248,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"48":[1.0,1.0,1.0,0.791,0.0,0.6,0,0,0,1],"45":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"44":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"42":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"43":[0.5,0.5,0.5,1,0.0,0.6,0,0,0,1],"1":[0.0,0.0,0.0,0.0,0.0,0.6,0,0,0,1],"2":[0.029,0.029,0.029,1.0,0.0,0.6,0,0,0,1],"3":[0.0,0.0,0.0,0.0,0.0,0.6,0,0,0,1],"4":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"9":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"15":[1.0,1.0,1.0,0.45,0.0,0.6,0,0,0,1],"16":[1.0,1.0,1.0,0.297,0.0,0.6,0,0,0,1],"19":[0.011,0.011,0.011,1.0,0.0,0.6,0,0,0,1],"18":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"20":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"22":[0.5,0.5,0.5,1,0.0,0.6,0,0,0,1],"23":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"24":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"26":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"25":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"33":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"36":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1],"40":[0.0,0.0,0.0,1.0,0.0,0.6,0,0,0,1]},"spec":{"tw":0.829,"wf":1.564,"wr":1.198,"ww":1,"hl":2.2,"ex":0.296,"eg":1.033,"ez":-0.383}};
const BMW64 = RedlineAssets.BMW64;
/* ===== BMW M4 GT3 (imported GLB, full source detail): body + its own cockpit in the car group, tyre/rim/disc per corner in the existing wheel groups (steer, spin, suspension), calipers in the steering pivot. Physics untouched; only wheel/eye geometry comes from the model. ===== */
const bmBuf = (() => { const s = atob(BMW64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; })();
const bmPaint = new T.MeshPhysicalMaterial({ color: 0xc4141c, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
const bmGlass = new T.MeshPhysicalMaterial({ color: 0x0a1118, metalness: 0.6, roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false, side: T.DoubleSide });
const bmMats = {}; for (const k in BMD.mats) { const m = BMD.mats[k]; bmMats[k] = new T.MeshStandardMaterial({ color: new T.Color(m[0], m[1], m[2]).convertSRGBToLinear(), metalness: m[4], roughness: m[5], emissive: new T.Color(m[6], m[7], m[8]), opacity:m[3],transparent:m[3]<.999,depthWrite:m[3]>=.999,side: m[9] ? T.DoubleSide : T.FrontSide }); }
bmMats[15].opacity=.12;bmMats[15].color.setHex(0x96aab5);bmMats[15].roughness=.16;bmMats[15].metalness=.12;
const bmMat = p => p[1] === 'paint' ? bmPaint : p[1] === 'glass' ? bmGlass : p[1] === 'head' ? LM.head : p[1] === 'brake' ? LM.brake : bmMats[p[0]];
const bmGeo = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(bmBuf, p[6], p[4] * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int16Array(bmBuf, p[7], p[4] * 3), 3, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(bmBuf, p[8], p[5]), 1)); g.computeBoundingSphere(); return g; };
const setCarPrev = setCar;
setCar = function (c) {
  const bm = c.id === 2; if (bm) Object.assign(c, BMD.spec);
  wheels.forEach(w => { for (const k of ['bs', 'bp']) if (w[k]) { dropVehicleGeometry(w[k]); w[k] = null; } });
  setCarPrev(c); if (!bm) return;
  wheelRig.visible=false;bodyG.children.forEach(o => o.visible = false);   // procedural body/interior off: the model brings its own, cockpit included
  const g = new T.Group(); bodyG.add(g);
  wheels.forEach(w => { w.spin.children.forEach(o => o.visible = false); w.piv.children.forEach(o => { if (o !== w.spin) o.visible = false; }); w.bs = new T.Group(); w.spin.add(w.bs); w.bp = new T.Group(); w.piv.add(w.bp); });
  BMD.parts.forEach(p => { const m = new T.Mesh(bmGeo(p), bmMat(p)); m.castShadow = true; (p[2] < 0 ? g : p[3] === 'spin' ? wheels[p[2]].bs : wheels[p[2]].bp).add(m); });
};
function bmTick() { bmPaint.color.copy(paint.color); }
const LXD = RedlineAssets.LXD;
const LX64 = RedlineAssets.LX64;
/* ===== LE MANS HYPERCAR (imported GLB, reduced detail): exterior + its own cockpit with a steering wheel that turns; tyre/rim/disc live in the existing wheel groups so steering, suspension and spin drive them. Physics = the hypercar's. ===== */
const lxBuf = (() => { const s = atob(LX64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; })();
const lxPaint = new T.MeshPhysicalMaterial({ color: 0xc4141c, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, side: T.DoubleSide });
const lxMats = LXD.mats.map(m => new T.MeshStandardMaterial({ color: new T.Color(m[0], m[1], m[2]), metalness: m[3], roughness: m[4], side: m[5] ? T.DoubleSide : T.FrontSide }));
const lxMat = p => p[1] === 'paint' ? lxPaint : p[1] === 'glass' ? bmGlass : p[1] === 'head' ? LM.head : p[1] === 'brake' ? LM.brake : lxMats[p[0]];
const lxGeo = p => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(lxBuf, p[6], p[4] * 3), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int16Array(lxBuf, p[7], p[4] * 3), 3, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(lxBuf, p[8], p[5]), 1)); g.computeBoundingSphere(); return g; };
let LXC = null; const setCarBm = setCar;
setCar = function (c) {
  const lx = c.id === 5 || c.id === 3; if (lx) Object.assign(c, LXD.spec,{tw:LXD.spec.tw-.035}); LXC = null; wheelRig.visible = true;
  wheels.forEach(w => { if (w.xs) { dropVehicleGeometry(w.xs); w.xs = null; } });
  setCarBm(c); if (!lx) return;
  bodyG.children.forEach(o => o.visible = false);
  const g = new T.Group(), swg = new T.Group(); swg.position.set(LXD.spec.swc[0], LXD.spec.swc[1], LXD.spec.swc[2]); g.add(swg); bodyG.add(g);
  wheels.forEach(w => { w.spin.children.forEach(o => o.visible = false); w.piv.children.forEach(o => { if (o !== w.spin) o.visible = false; }); w.xs = new T.Group(); w.spin.add(w.xs); });
  LXD.parts.forEach(p => { const m = new T.Mesh(lxGeo(p), lxMat(p)); m.castShadow = !!p[9]; (p[3] === 'sw' ? swg : p[2] < 0 ? g : wheels[p[2]].xs).add(m); });
  LXC = { g, sw: swg }; try { RF.key = ''; } catch (e) { } wheelRig.visible = false;   // the model's own steering wheel replaces the procedural one
};
function lxTick() { if (!LXC) return; LXC.sw.rotation.z = sw.rotation.z; lxPaint.color.copy(paint.color); }

/* ===== McLAREN 720S SPIDER (replaces VANTA H1). Model: "McLaren 720s Spider" by Mpgs Studios, CC-BY-4.0 (sketchfab.com/3d-models/mclaren-720s-spider-e820cf40821940bcafebf24bec693d16), reduced to ~170k tris. Exterior + full interior with a steering wheel that turns; tyre/rim/disc ride in the existing wheel groups so steering, suspension and spin drive them. Physics = the original CARS[0]. ===== */
const MC64 = RedlineAssets.MC64;
const MCD={"parts":[[0,"",-1,"",757,2361,0,4544,6816,0],[1,"",-1,"",305,1425,11540,13372,14288,0],[2,"head",-1,"",480,2865,17140,20020,21460,0],[3,"paint",-1,"",29984,149670,27192,207096,297048,1],[4,"",-1,"",3604,7503,649740,671364,682176,0],[5,"",-1,"",7414,5796,719964,764448,786692,0],[6,"",-1,"",5569,29739,875792,909208,925916,0],[7,"glass",-1,"",36,171,985396,985612,985720,0],[8,"glass",-1,"",816,4983,986064,990960,993408,0],[9,"glass",-1,"",554,3432,1003376,1006700,1008364,0],[10,"glass",-1,"",253,993,1015228,1016748,1017508,0],[11,"",-1,"",6979,33708,1019496,1061372,1082312,1],[12,"",-1,"",4512,24147,1157068,1184140,1197676,1],[13,"",-1,"",653,4815,1252968,1256888,1258848,1],[14,"",-1,"",114,333,1268480,1269164,1269508,0],[15,"glass",-1,"",1221,3909,1270176,1277504,1281168,0],[16,"glass",-1,"",457,0,1295648,1298392,1299764,0],[17,"",-1,"",1212,0,1306712,1313984,1317620,0],[18,"",-1,"",302,1077,1333064,1334876,1335784,0],[19,"",-1,"",1019,5580,1337940,1344056,1347116,0],[20,"paint",-1,"",547,2970,1358276,1361560,1363204,1],[21,"brake",-1,"",941,5649,1369144,1374792,1377616,0],[22,"",-1,"",1852,8001,1388916,1400028,1405584,0],[23,"",-1,"",111,492,1426400,1427068,1427404,0],[24,"",-1,"",254,1092,1428388,1429912,1430676,0],[25,"glass",-1,"",522,2913,1432860,1435992,1437560,0],[26,"paint",-1,"",770,0,1443388,1448008,1450320,1],[27,"",0,"spin",893,3648,1461600,1466960,1469640,0],[12,"",0,"spin",2455,15477,1476936,1491668,1499036,0],[28,"",0,"spin",628,6843,1529992,1533760,1535644,0],[27,"",1,"spin",926,3921,1549332,1554888,1557668,0],[12,"",1,"spin",2358,14790,1565512,1579660,1586736,0],[28,"",1,"spin",619,6579,1616316,1620032,1621892,0],[27,"",2,"spin",1238,4029,1635052,1642480,1646196,0],[12,"",2,"spin",1146,7272,1654256,1661132,1664572,0],[28,"",2,"spin",791,6810,1679116,1683864,1686240,0],[27,"",3,"spin",956,3693,1699860,1705596,1708464,0],[12,"",3,"spin",1237,7599,1715852,1723276,1726988,0],[28,"",3,"spin",785,6948,1742188,1746900,1749256,0],[6,"",-1,"sw",2287,13842,1763152,1776876,1783740,0],[3,"paint",-1,"",6979,3669,1019496,1061372,1149728,1]],"mats":[[0.62,0.63,0.65,0.9,0.35,1,0,0,0],[0.2,0.2,0.22,0.9,0.4,1,0,0,0],[1,1,1,0,0.3,1,0,0,0],[0.77,0.08,0.1,0.6,0.25,1,0,0,0],[0.78,0.8,0.82,1,0.12,1,0,0,0],[0.42,0.015,0.02,0,0.55,1,0,0,0],[0.025,0.025,0.028,0.1,0.55,1,0,0,0],[0,0,0,0,0.1,1,0,0,0],[0,0,0,0,0.1,1,0,0,0],[0,0,0,0,0.1,1,0,0,0],[0,0,0,0,0.1,1,0,0,0],[0.012,0.012,0.014,0.35,0.38,1,0,0,0],[0.012,0.012,0.014,0.35,0.38,1,0,0,0],[0.012,0.012,0.014,0.35,0.38,1,0,0,0],[0.04,0.04,0.045,0,0.95,1,0,0,0],[0,0,0,0,0.1,1,0,0,0],[0,0,0,0,0.1,1,0,0,0],[0.03,0.03,0.035,0,0.6,1,0,0,0],[0.05,0.05,0.055,0.2,0.6,1,0,0,0],[0.05,0.05,0.055,0,0.95,1,0,0,0],[0.77,0.08,0.1,0.6,0.25,1,0,0,0],[1,0,0,0,0.3,1,0,0,0],[0.015,0.015,0.015,0,0.9,1,0,0,0],[0.02,0.05,0.08,0.1,0.3,1,0.05,0.28,0.5],[0.9,0.85,0.7,0,0.5,1,0.55,0.42,0.22],[0,0,0,0,0.1,1,0,0,0],[0.77,0.08,0.1,0.6,0.25,1,0,0,0],[0.3,0.3,0.32,0.85,0.42,1,0,0,0],[0.018,0.018,0.02,0,0.88,1,0,0,0]],"spec":{"tw":0.8076,"wf":1.3472,"wr":1.3472,"ww":1,"hl":2.25,"ex":0.345,"eg":0.95,"ez":0.14,"swc":[0.3449,0.7214,0.6784],"swa":[0,-0.3139,0.9494]}};

const mcBuf = (() => { const s = atob(MC64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u.buffer; })();
const mcPaint = new T.MeshPhysicalMaterial({color:0xc4141c,metalness:.34,roughness:.32,clearcoat:.86,clearcoatRoughness:.19,side:T.FrontSide});
const mcMats = MCD.mats.map(m => new T.MeshStandardMaterial({ color: new T.Color(m[0], m[1], m[2]), metalness: m[3], roughness: m[4], side: m[5] ? T.DoubleSide : T.FrontSide, emissive: new T.Color(m[6], m[7], m[8]) }));
const mcGlazing=bmGlass.clone();mcGlazing.side=T.FrontSide;mcGlazing.opacity=.24;mcGlazing.metalness=.12;mcGlazing.roughness=.16;mcGlazing.color.setHex(0x809198);
mcMats[4].metalness=.66;mcMats[4].roughness=.34;mcMats[11].roughness=.49;mcMats[12].roughness=.46;
const mcMat = p => p[1] === 'paint' ? mcPaint : p[1] === 'glass' ? mcGlazing : p[1] === 'head' ? LM.head : p[1] === 'brake' ? LM.brake : mcMats[p[0]];
const mcGeo = p => { const n3 = p[4] * 3, q = new Int16Array(mcBuf, p[6], n3), f = new Float32Array(n3); for (let i = 0; i < n3; i++) f[i] = q[i] * 1e-4; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(f, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(mcBuf, p[7], n3), 3, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(mcBuf, p[8], p[5]), 1)); g.computeBoundingSphere(); return g; };
let MCC = null; const setCarLx = setCar, MC_AX = new T.Vector3(MCD.spec.swa[0], MCD.spec.swa[1], MCD.spec.swa[2]);
setCar = function (c) {
  const mc = c.id === 0 || c.id === 4; if (mc) Object.assign(c, MCD.spec); MCC = null;
  wheels.forEach(w => { if (w.mc) { dropVehicleGeometry(w.mc); w.mc = null; } });
  setCarLx(c); if (!mc) return;
  LMH = null; bodyG.children.forEach(o => o.visible = false);   // procedural + old Le Mans body off: the model brings its own, interior included
  const g = new T.Group(), swg = new T.Group(); swg.position.set(MCD.spec.swc[0], MCD.spec.swc[1], MCD.spec.swc[2]); g.add(swg); bodyG.add(g);
  wheels.forEach(w => { w.spin.children.forEach(o => o.visible = false); w.piv.children.forEach(o => { if (o !== w.spin) o.visible = false; }); w.mc = new T.Group(); w.spin.add(w.mc); });
  MCD.parts.forEach(p => { const m = new T.Mesh(p[0]===23?instrumentGlass(mcGeo(p)):mcGeo(p),p[0]===23?DASH.mat:mcMat(p)); m.castShadow = !!p[9]; (p[3] === 'sw' ? swg : p[2] < 0 ? g : wheels[p[2]].mc).add(m); });
  MCC = { g, sw: swg }; try { RF.key = ''; } catch (e) { } wheelRig.visible = false;
};
function instrumentGlass(geometry){
 const pos=geometry.attributes.position,uv=new Float32Array(pos.count*2),bounds=[new T.Box3(),new T.Box3()],p=new T.Vector3();
 for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i);bounds[Number(p.x>.12)].expandByPoint(p);}
 for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i);const b=bounds[Number(p.x>.12)];uv[2*i]=(b.max.x-p.x)/Math.max(.001,b.max.x-b.min.x);uv[2*i+1]=(p.y-b.min.y)/Math.max(.001,b.max.y-b.min.y);}
 geometry.setAttribute('uv',new T.BufferAttribute(uv,2));return geometry;
}
function mcTick() { if (!MCC) return; MCC.sw.quaternion.setFromAxisAngle(MC_AX, sw.rotation.z); mcPaint.color.copy(paint.color); }

async function loadMustangModel() {
  const response = await fetch('assets/ford_mustang_1965.glb');
  if (!response.ok) throw new Error('Mustang model request failed: ' + response.status);
  const bytes = await response.arrayBuffer(), view = new DataView(bytes);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) throw new Error('Mustang asset is not a valid glTF 2.0 binary');
  let offset = 12, gltf = null, binary = null;
  while (offset + 8 <= bytes.byteLength) {
    const length = view.getUint32(offset, true), type = view.getUint32(offset + 4, true); offset += 8;
    if (offset + length > bytes.byteLength) throw new Error('Mustang asset contains a truncated chunk');
    if (type === 0x4e4f534a) gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, offset, length)).replace(/\0+$/,'').trim());
    if (type === 0x004e4942) binary = bytes.slice(offset, offset + length);
    offset += length;
  }
  if (!gltf || !binary) throw new Error('Mustang asset is missing its JSON or geometry data');
  const component = { 5120: [1, 'getInt8', Int8Array], 5121: [1, 'getUint8', Uint8Array], 5122: [2, 'getInt16', Int16Array], 5123: [2, 'getUint16', Uint16Array], 5125: [4, 'getUint32', Uint32Array], 5126: [4, 'getFloat32', Float32Array] };
  const accessorData = index => {
    const accessor = gltf.accessors[index], viewDef = gltf.bufferViews[accessor.bufferView], format = component[accessor.componentType];
    if (!format) throw new Error('Unsupported Mustang accessor component type: ' + accessor.componentType);
    const countByType = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
    const itemSize = countByType[accessor.type];
    if (!itemSize) throw new Error('Unsupported Mustang accessor type: ' + accessor.type);
    const stride = viewDef.byteStride || itemSize * format[0], start = (viewDef.byteOffset || 0) + (accessor.byteOffset || 0);
    const dataView = new DataView(binary), values = new format[2](accessor.count * itemSize);
    for (let i = 0; i < accessor.count; i++) for (let j = 0; j < itemSize; j++) {
      let value = dataView[format[1]](start + i * stride + j * format[0], true);
      values[i * itemSize + j] = value;
    }
    return { values, itemSize, normalized: !!accessor.normalized && accessor.componentType !== 5126 };
  };
  const imageBase = await Promise.all((gltf.images || []).map(image => new Promise((resolve, reject) => {
    let url = image.uri, revoke = false;
    if (image.bufferView !== undefined) {
      const def = gltf.bufferViews[image.bufferView], blob = new Blob([binary.slice(def.byteOffset || 0, (def.byteOffset || 0) + def.byteLength)], { type: image.mimeType || 'image/png' });
      url = URL.createObjectURL(blob); revoke = true;
    }
    new T.TextureLoader().load(url, texture => { if (revoke) URL.revokeObjectURL(url); resolve(texture); }, undefined, () => { if (revoke) URL.revokeObjectURL(url); reject(new Error('Could not decode Mustang texture: ' + (image.name || 'embedded image'))); });
  })));
  imageBase.forEach(texture => { texture.flipY = false; });
  const samplerValue = (value, fallback) => ({ 33071: T.ClampToEdgeWrapping, 33648: T.MirroredRepeatWrapping, 10497: T.RepeatWrapping })[value] || fallback;
  const textures = (gltf.textures || []).map(def => {
    const texture = imageBase[def.source].clone(), sampler = gltf.samplers?.[def.sampler] || {};
    texture.wrapS = samplerValue(sampler.wrapS, T.RepeatWrapping); texture.wrapT = samplerValue(sampler.wrapT, T.RepeatWrapping);
    if (sampler.magFilter === 9728) texture.magFilter = T.NearestFilter;
    if (sampler.magFilter === 9729) texture.magFilter = T.LinearFilter;
    if ([9728, 9729, 9984, 9985, 9986, 9987].includes(sampler.minFilter)) texture.minFilter = ({ 9728: T.NearestFilter, 9729: T.LinearFilter, 9984: T.NearestMipmapNearestFilter, 9985: T.LinearMipmapNearestFilter, 9986: T.NearestMipmapLinearFilter, 9987: T.LinearMipmapLinearFilter })[sampler.minFilter];
    texture.needsUpdate = true; return texture;
  });
  const textureFor = (info, color) => {
    if (!info) return null;
    const texture = textures[info.index].clone(); texture.colorSpace = color ? T.SRGBColorSpace : T.NoColorSpace;
    const transform = info.extensions?.KHR_texture_transform;
    if (transform) { if (transform.offset) texture.offset.fromArray(transform.offset); if (transform.scale) texture.repeat.fromArray(transform.scale); if (transform.rotation) texture.rotation = transform.rotation; }
    texture.needsUpdate = true; return texture;
  };
  const roles = [], materials = (gltf.materials || []).map((def, index) => {
    const name = (def.name || '').toLowerCase(), pbr = def.pbrMetallicRoughness || {};
    const role = /head_lig|head.?light|front.?light/.test(name) ? 'head' : /tail_lig|back_main_light|tail.?light|back.*light/.test(name) ? 'tail' : null;
    if (role) roles[index] = role;
    if (/^color_04(?:\.001)?$/.test(name)) { roles[index] = 'paint'; return paint; }
    const rgba = pbr.baseColorFactor || [1, 1, 1, 1], emissive = def.emissiveFactor || [0, 0, 0], extensions = def.extensions || {};
    const mat = new T.MeshPhysicalMaterial({
      name: def.name || '', color: new T.Color().setRGB(rgba[0], rgba[1], rgba[2], T.LinearSRGBColorSpace),
      map: textureFor(pbr.baseColorTexture, true), metalness: pbr.metallicFactor === undefined ? 1 : pbr.metallicFactor,
      roughness: pbr.roughnessFactor === undefined ? 1 : pbr.roughnessFactor, normalMap: textureFor(def.normalTexture, false),
      emissive: new T.Color().setRGB(emissive[0], emissive[1], emissive[2], T.LinearSRGBColorSpace),
      emissiveMap: textureFor(def.emissiveTexture, true), emissiveIntensity: extensions.KHR_materials_emissive_strength?.emissiveStrength || 1,
      aoMap: textureFor(def.occlusionTexture, false),
      opacity: rgba[3], transparent: def.alphaMode === 'BLEND' || rgba[3] < 1, alphaTest: def.alphaMode === 'MASK' ? (def.alphaCutoff === undefined ? 0.5 : def.alphaCutoff) : 0,
      side: def.doubleSided ? T.DoubleSide : T.FrontSide, transmission: extensions.KHR_materials_transmission?.transmissionFactor || 0,
      clearcoat: extensions.KHR_materials_clearcoat?.clearcoatFactor || 0
    });
    if (role === 'head') { mat.emissive.set(0xfff2d0); mat.emissiveIntensity = 0.04; }
    if (role === 'tail') { mat.emissive.set(0xff180a); mat.emissiveIntensity = 0.04; }
    return mat;
  });
  const template = new T.Group(), nodeDefs = gltf.nodes || [], meshDefs = gltf.meshes || [];
  function addNode(index, parent) {
    const def = nodeDefs[index], group = new T.Group(); group.name = def.name || '';
    if (def.matrix) { group.matrix.fromArray(def.matrix); group.matrixAutoUpdate = false; }
    else { if (def.translation) group.position.fromArray(def.translation); if (def.rotation) group.quaternion.fromArray(def.rotation); if (def.scale) group.scale.fromArray(def.scale); }
    parent.add(group);
    if (def.mesh !== undefined) for (const primitive of meshDefs[def.mesh].primitives) {
      if ((primitive.mode === undefined ? 4 : primitive.mode) !== 4) throw new Error('Unsupported Mustang primitive mode: ' + primitive.mode);
      const geometry = new T.BufferGeometry();
      for (const [semantic, attribute] of Object.entries(primitive.attributes)) {
        const data = accessorData(attribute), name = { POSITION: 'position', NORMAL: 'normal', TANGENT: 'tangent', TEXCOORD_0: 'uv', TEXCOORD_1: 'uv1', COLOR_0: 'color' }[semantic];
        if (name) geometry.setAttribute(name, new T.BufferAttribute(data.values, data.itemSize, data.normalized));
      }
      if (primitive.indices !== undefined) { const data = accessorData(primitive.indices); geometry.setIndex(new T.BufferAttribute(data.values, 1, data.normalized)); }
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      geometry.computeBoundingSphere();
      const material = materials[primitive.material] || new T.MeshStandardMaterial({ color: 0x777777 });
      const mesh = new T.Mesh(geometry, material); mesh.name = meshDefs[def.mesh].name || ''; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
    }
    for (const child of def.children || []) addNode(child, group);
  }
  const sceneDef = gltf.scenes[gltf.scene || 0];
  for (const node of sceneDef.nodes) addNode(node, template);
  template.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(template), size = bounds.getSize(new T.Vector3());
  if (!Number.isFinite(size.z) || size.z <= 0) throw new Error('Mustang model has invalid dimensions');
  const scale = 4.45 / size.z;
  template.scale.setScalar(scale);
  template.position.set(-(bounds.min.x + bounds.max.x) * scale / 2, 0.1 - bounds.min.y * scale, -(bounds.min.z + bounds.max.z) * scale / 2);
  template.traverse(object => { if (/(tire|wheel|rim|ring sport|disk brake|disk breake)/i.test(object.name)) object.visible = false; });
  template.updateMatrixWorld(true);
  return { template, roles, materials, bounds };
}
await stage(67, 'Loading 1965 Mustang');
const MUSTANG = await loadMustangModel();
let MUSTANG_GROUP = null;
const setCarBeforeMustang = setCar;
setCar = function (car) {
  setCarBeforeMustang(car);
  MUSTANG_GROUP = null;
  if (car.id !== 1) return;
  Object.assign(car, MUSTANG_CAR);
  const collider = body.collider(0);
  collider.setMass(car.m - 250); collider.setHalfExtents({ x: 0.9, y: 0.32, z: car.hl });
  body.setAdditionalMassProperties(250, { x: 0, y: car.cg, z: 0 }, { x: 120, y: 160, z: 120 }, { x: 0, y: 0, z: 0, w: 1 }, true);
  WP.forEach((point, index) => {
    point[0] = (index % 2 ? -1 : 1) * car.tw; point[2] = index < 2 ? car.wf : -car.wr;
    const wheel = wheels[index]; wheel.piv.position.x = point[0]; wheel.piv.position.z = point[2]; wheel.spin.scale.x = car.ww;
    vc.setWheelChassisConnectionPointCs(index, { x: point[0], y: point[1], z: point[2] });
    vc.setWheelSuspensionStiffness(index, car.sp); vc.setWheelSuspensionCompression(index, 2.4 * car.dm); vc.setWheelSuspensionRelaxation(index, 3 * car.dm); vc.setWheelMaxSuspensionForce(index, 6500);
  });
  wheelRig.position.set(car.ex, car.eg - 0.3, car.ez + 0.52); wheelRig.rotation.set(0.3, 0, 0);
  LMH = null; wheelRig.visible = true;
  wheels.forEach(wheel => {
    if (wheel.lm) { dropVehicleGeometry(wheel.lm); wheel.lm = null; }
    wheel.spin.children.forEach(object => { object.visible = true; });
    wheel.piv.children.forEach(object => { if (object !== wheel.spin) object.visible = true; });
  });
  bodyG.children.forEach(object => { object.visible = false; });
  const group = MUSTANG.template.clone(true);
  group.traverse(object => { if (object.isMesh) object.geometry = object.geometry.clone(); });
  bodyG.add(group); MUSTANG_GROUP = group; root.updateMatrixWorld(true);
  LM.mustangHead = []; LM.mustangTail = [];
  const lampBoxes = { head: [], tail: [] }, inverseBody = bodyG.matrixWorld.clone().invert();
  group.traverse(object => {
    if (!object.isMesh) return;
    const list = (Array.isArray(object.material) ? object.material : [object.material]).filter(material => material && MUSTANG.roles[material.userData.gltfMaterialIndex]);
    for (const material of list) {
      const role = MUSTANG.roles[material.userData.gltfMaterialIndex];
      if (role === 'head') LM.mustangHead.push(material);
      if (role === 'tail') LM.mustangTail.push(material);
      if (role === 'head' || role === 'tail') lampBoxes[role].push(new T.Box3().setFromObject(object).applyMatrix4(inverseBody));
    }
  });
  const anchors = (boxes, front) => {
    const union = new T.Box3(); boxes.forEach(box => union.union(box));
    const x = Math.max(0.35, Math.max(Math.abs(union.min.x), Math.abs(union.max.x)) * 0.72), y = (union.min.y + union.max.y) / 2;
    const z = front ? union.max.z : union.min.z;
    return [[-x, y, z], [x, y, z]];
  };
  if (lampBoxes.head.length) LM.headPos = anchors(lampBoxes.head, true);
  if (lampBoxes.tail.length) LM.tailPos = anchors(lampBoxes.tail, false);
  placeLights(car); paint.color.set(paintHex()); livery(+$('liv').value);
};
MUSTANG.materials.forEach((material, index) => { material.userData.gltfMaterialIndex = index; });

/* ---- wheels: tyre + brake disc + caliper + per-car rim design ---- */
const treadTex = (() => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#2a2a2a'; for (let i = 0; i < 54; i++) { const x = i * 512 / 54; g.beginPath(); g.moveTo(x, 42); g.lineTo(x + 6, 86); g.lineTo(x + 10, 86); g.lineTo(x + 4, 42); g.fill(); }
  g.fillRect(0, 62, 512, 4); g.fillRect(0, 44, 512, 2); g.fillRect(0, 82, 512, 2); g.fillStyle = '#c8c8c8'; g.fillRect(0, 14, 512, 2); g.fillRect(0, 112, 512, 2);
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; })();
const wheels = WP.map((p, i) => {
  const piv = new T.Group(), spin = new T.Group(), rimG = new T.Group(); piv.add(spin); spin.add(rimG); piv.position.set(p[0], p[1] - 0.45, p[2]); root.add(piv);
  const tire = new T.Mesh(new T.LatheGeometry([[0.2, -0.12], [0.25, -0.14], [0.31, -0.13], [0.34, -0.09], [0.345, -0.03], [0.345, 0.03], [0.34, 0.09], [0.31, 0.13], [0.25, 0.14], [0.2, 0.12]].map(([r, y]) => new T.Vector2(r, y)), 40).rotateZ(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x111111, roughness: 0.85, bumpMap: treadTex, bumpScale: 2, side: T.DoubleSide })); tire.castShadow = true; spin.add(tire);
  const brakeDiscMat = new T.MeshStandardMaterial({ color: 0x555b62, metalness: 0.86, roughness: 0.32, emissive: 0x000000 });
  const s = p[0] > 0 ? 1 : -1; spin.add(new T.Mesh(new T.CylinderGeometry(0.2, 0.2, 0.03, 40).rotateZ(Math.PI / 2), brakeDiscMat)); spin.children[spin.children.length - 1].position.x = s * 0.03;
  const cal = new T.Mesh(new T.BoxGeometry(0.05, 0.12, 0.17), new T.MeshStandardMaterial({ color: 0xc41a1a, roughness: 0.4 })); cal.position.set(s * 0.06, 0.12, 0.1); piv.add(cal);
  return { piv, spin, rimG, rot: 0, brakeDiscMat, s };
});
function buildRims(c) {
  const wheelStyles = { hyper: [10, 0x23262b, 'thin'], lmp: [0, 0x1b1d21, 'cover'], gt3: [10, 0x9aa0a8, 'twin'], groupc: [6, 0xd2a52a, 'wide'], road: [5, 0xc9ced6, 'five'] };
  let st0 = wheelStyles[CAR_SPEC[c.id].cat];
  const selectedStyle = $('rimStyle')?.value || 'auto';
  if (selectedStyle === 'classic') st0 = [5, 0xc9ced6, 'five'];
  else if (selectedStyle === 'split') st0 = [10, 0xb9c0c9, 'twin'];
  else if (selectedStyle === 'disc') st0 = [0, 0x24282e, 'cover'];
  wheels.forEach(w => {
    while (w.rimG.children.length) dropVehicleGeometry(w.rimG.children[0]); const s = w.s, rm = new T.MeshStandardMaterial({ color: st0[1], metalness: 0.95, roughness: 0.28 });
    w.rimG.add(new T.Mesh(new T.CylinderGeometry(0.235, 0.235, 0.22, 36, 1, true).rotateZ(Math.PI / 2), rm)); // barrel
    if (st0[2] === 'cover') { const d = new T.Mesh(new T.CylinderGeometry(0.235, 0.235, 0.012, 36).rotateZ(Math.PI / 2), rm); d.position.x = s * 0.115; w.rimG.add(d); for (let k = 0; k < 6; k++) { const sl = new T.Mesh(new T.BoxGeometry(0.014, 0.05, 0.03), MAT.liner); sl.position.set(s * 0.122, Math.cos(k * 1.047) * 0.17, Math.sin(k * 1.047) * 0.17); sl.rotation.x = -k * 1.047; w.rimG.add(sl); } }
    else { const n = st0[0]; for (let k = 0; k < n; k++) { const g = new T.Group(); g.rotation.x = k * Math.PI * 2 / n; const sp = new T.Mesh(new T.BoxGeometry(0.028, 0.2, st0[2] === 'wide' ? 0.07 : 0.032), rm); sp.position.set(s * 0.1, 0.13, 0); g.add(sp); w.rimG.add(g); } const hub = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.05, 16).rotateZ(Math.PI / 2), rm); hub.position.x = s * 0.11; w.rimG.add(hub); }
    if (CAR_SPEC[c.id].cat === 'hyper' || CAR_SPEC[c.id].cat === 'lmp' || CAR_SPEC[c.id].cat === 'groupc') { const nut = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 0.03, 6).rotateZ(Math.PI / 2), new T.MeshStandardMaterial({ color: 0xd8b03a, metalness: 1, roughness: 0.2 })); nut.position.x = s * 0.14; w.rimG.add(nut); }
  });
}

/* ---- lights + state ---- */
const heads = [-1, 1].map(s => { const l = new T.SpotLight(0xfff0d8, 0, 80, 0.5, 0.5, 2); root.add(l, l.target); return l; });
const revSpot = new T.SpotLight(0xffffff, 0, 20, 0.9, 0.7, 2), tailPL = new T.PointLight(0xff1810, 0, 20, 2); root.add(revSpot, revSpot.target, tailPL); revSpot.target.position.set(0, -0.89, -8);
const BEAMS = [-1, 1].map(() => { const h = 20, r = 4, geo = new T.ConeGeometry(r, h, 28, 1, true).rotateX(-Math.PI / 2).translate(0, 0, h / 2); const m = new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { uI: { value: 0 } }, vertexShader: 'varying vec3 vN;varying vec3 vV;varying float vT;void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=-mv.xyz;vT=position.z/20.;gl_Position=projectionMatrix*mv;}', fragmentShader: 'uniform float uI;varying vec3 vN;varying vec3 vV;varying float vT;void main(){float e=pow(abs(dot(normalize(vN),normalize(vV))),1.6);float a=uI*e*pow(clamp(1.-vT,0.,1.),1.5)*smoothstep(0.,.06,vT);gl_FragColor=vec4(vec3(1.,.95,.82)*a,a);}' })); m.frustumCulled = false; m.renderOrder = 5; root.add(m); return m; });
const NEON = new T.Mesh(new T.CylinderGeometry(1.5, 1.5, 0.02, 32).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x00f2ff, emissive: 0x00f2ff, emissiveIntensity: 2, transparent: true, opacity: 0.35 })); NEON.position.y = -0.88; NEON.visible = false; root.add(NEON);
const DASHG = new T.Mesh(new T.PlaneGeometry(1.6, 0.5), new T.MeshStandardMaterial({ color: 0x00ff88, emissive: 0x00ff88, emissiveIntensity: 3, transparent: true, opacity: 0.5, side: T.DoubleSide })); DASHG.position.set(0, 0.05, 1.1); DASHG.rotation.x = -0.4; DASHG.visible = false; root.add(DASHG);
const LS = { mode: 0, left: false, right: false, hazard: false, bl: 0, armL: false, armR: false, f: {}, shiftRate: 0, hlCol: '#ffffff', tlCol: '#ff1810', neCol: '#00f2ff', dgCol: '#00ff88', neon: 0, dashGlow: 0, neonI: 1, hudHide: 0, mapShow: 1, spdUnit: 'kmh', hudOp: 100 };
/* settings wiring: lights & display */
const stW = (id, prop, out) => { const el = $(id), o = $(out); if (el) { el.addEventListener('input', () => { LS[prop] = el.value; if (o) o.textContent = el.value; }); if (o) o.textContent = el.value; } };
stW('hlCol', 'hlCol', 'hlOut'); stW('tlCol', 'tlCol', 'tlOut'); stW('neCol', 'neCol', 'neOut'); stW('dgCol', 'dgCol', 'dgOut'); stW('neonI', 'neonI', 'neonIOut'); stW('hudOp', 'hudOp', 'hudOpOut'); stW('spdUnit', 'spdUnit');
[['neon','neon'],['dashGlow','dashGlow'],['hudHide','hudHide'],['mapShow','mapShow']].forEach(([id, prop]) => { const el = $(id); if (el) { el.addEventListener('change', () => { LS[prop] = el.checked ? 1 : 0; }); } });
addEventListener('keydown', e => { if (inMenu || e.repeat) return; if (e.code === 'KeyL') LS.mode = (LS.mode + 1) % 4; if (e.code === 'KeyQ') { LS.left = !LS.left; LS.right = false; } if (e.code === 'KeyE') { LS.right = !LS.right; LS.left = false; } if (e.code === 'KeyZ') LS.hazard = !LS.hazard; });
function updateLights(dt) {
  const f = LS.f, forced = INSP.on && inMenu, t = performance.now() / 1000, blink = Math.sin(t * Math.PI * 3) > 0, spd = Math.abs(st.fwd);
  const mode = forced && f.mode !== undefined ? f.mode : LS.mode, low = mode === 1 || mode === 2 || (mode === 0 && autoHeadlights()), hi = mode === 2;
  const rev = forced ? !!f.rev : (st.fwd < -0.5 || (ctl.down && st.fwd < 0.5)), brk = forced ? !!f.brake : (!inMenu && st.braking);
  LS.bl += ((brk ? (ctl.space && !forced ? 1 : 0.75 + 0.25 * clamp(spd / 25, 0, 1)) : 0) - LS.bl) * Math.min(1, dt * (brk ? 30 : 12));
  const left = forced ? (f.left || f.hazard) : (LS.left || LS.hazard), right = forced ? (f.right || f.hazard) : (LS.right || LS.hazard);
  if (!LS.hazard) { if (LS.left && st.steer > 0.45) LS.armL = true; if (LS.armL && st.steer < 0.12) { LS.left = false; LS.armL = false; } if (LS.right && st.steer < -0.45) LS.armR = true; if (LS.armR && st.steer > -0.12) { LS.right = false; LS.armR = false; } }
  LS.blinkLeft=!!(left && blink); LS.blinkRight=!!(right && blink); LS.headlights=low;
  const on = blink ? 4 : 0.04, dim = mode !== 3 ? 1 : 0;
  const headIntensity = low ? (hi ? 4 : 3) : 0.08, brakeIntensity = lerp(low || mode === 1 ? 0.45 : 0.1, 6, LS.bl);
  LM.head.emissiveIntensity = headIntensity; LM.hi.emissiveIntensity = hi ? 5 : 0.05; LM.drl.emissiveIntensity = dim * (low ? 0.6 : 1.6) + 0.05;
  LM.brake.emissiveIntensity = brakeIntensity; LM.rev.emissiveIntensity = rev ? 4.5 : 0;
  LM.indF[0].emissiveIntensity = LM.indR[0].emissiveIntensity = left ? on : 0.04; LM.indF[1].emissiveIntensity = LM.indR[1].emissiveIntensity = right ? on : 0.04;
  const hc = new T.Color(LS.hlCol), tc = new T.Color(LS.tlCol);
  heads.forEach((l, i) => { const b = l.userData.base || [0, 0, 2]; l.color.copy(hc); l.intensity = !low ? 0 : hi ? 2800 : 1250; l.angle = hi ? 0.3 : 0.5; l.distance = 20; l.target.position.set(b[0] * 1.2, b[1] - (hi ? 0.05 : 0.45), b[2] + (hi ? 19 : 17)); const bm = BEAMS[i]; bm.position.set(b[0], b[1], b[2] + 0.1); bm.lookAt(root.localToWorld(_V.set(b[0] * 1.2, b[1] - (hi ? 0.2 : 0.7), b[2] + 20))); bm.scale.setScalar(hi ? 0.62 : 1); bm.material.uniforms.uI.value = low ? clamp(night * 0.9 + RAIN.k * 0.38 + (forced ? 0.5 : 0), 0, 1) * (hi ? 0.34 : 0.2) : 0; });
  (LM.mustangHead || []).forEach(material => { material.emissive.copy(hc); material.emissiveIntensity = headIntensity; });
  (LM.mustangTail || []).forEach(material => { material.emissive.copy(tc); material.emissiveIntensity = brakeIntensity; });
  revSpot.intensity = rev ? 90 : 0; tailPL.color.copy(tc); tailPL.intensity = LS.bl * 40 + (low ? 4 : 0.4);
  NEON.visible = !!LS.neon; DASHG.visible = !!LS.dashGlow; if (LS.neon) { NEON.material.color.copy(new T.Color(LS.neCol)); NEON.material.emissive.copy(new T.Color(LS.neCol)); NEON.material.emissiveIntensity = LS.neonI; NEON.material.opacity = clamp(0.15 + LS.neonI * 0.25, 0, 1); } if (LS.dashGlow) { DASHG.material.color.copy(new T.Color(LS.dgCol)); DASHG.material.emissive.copy(new T.Color(LS.dgCol)); }
  if (typeof $ === 'function' && $('lgt')) { $('lgt').textContent = ['AUTO', 'LOW', 'HIGH', 'OFF'][LS.mode]; $('ind').textContent = LS.hazard ? '⚠ HAZ' : LS.left ? '◀' : LS.right ? '▶' : ''; }
}
function carFrame(dt) { sw.rotation.z = -st.steer * 2.2; moveAeroFoil(dt); lmhTick(); bmTick(); lxTick(); mcTick();
  root.updateMatrixWorld(); updateLights(dt); DASH.last += dt; if (DASH.last > 0.066) { DASH.last = 0; drawDash(); }
  const rp = clamp(st.rpm / CAR.rl, 0, 1); SHIFT.forEach((m, i) => { m.emissiveIntensity = rp > 0.72 + i * 0.028 ? 3 : 0; });
}

/* ---- showroom inspection (I in menu): fixed views + forced lamp states + attachment self-check ---- */
const INSP = { on: false, yaw: 0.7, pitch: 0.18, dist: 7, tx: 0, ty: 0.5, tz: 0, fov: 40, eye: false };
const IVIEWS = { Front: [0, 0.08, 6.5], Rear: [Math.PI, 0.08, 6.5], Left: [Math.PI / 2, 0.04, 6.5], Right: [-Math.PI / 2, 0.04, 6.5], Top: [0, 1.5, 8.5], '3/4': [0.7, 0.18, 7], Wing: [Math.PI + 0.55, 0.28, 3.4], Splitter: [0.5, 0.1, 3.4], Wheel: [Math.PI / 2 - 0.35, 0.05, 2.4] };
function inspUpdateCam() {
  root.updateMatrixWorld(true); const cp = Math.cos(INSP.pitch);
  if (INSP.eye) { camera.position.copy(root.localToWorld(_V.set(CAR.ex, CAR.eg - 0.89, CAR.ez))); camera.quaternion.copy(root.quaternion).multiply(new T.Quaternion().setFromAxisAngle(_Y.set(0, 1, 0), Math.PI + INSP.yaw * 0)); camera.fov = 75; camera.updateProjectionMatrix(); return; }
  const tgt = root.localToWorld(new T.Vector3(INSP.tx, INSP.ty - 0.4, INSP.tz)), off = _V.set(Math.sin(INSP.yaw) * cp, Math.sin(INSP.pitch), Math.cos(INSP.yaw) * cp).multiplyScalar(INSP.dist);
  camera.position.copy(root.localToWorld(new T.Vector3(INSP.tx, INSP.ty - 0.4, INSP.tz).add(off))); camera.lookAt(tgt); camera.fov = INSP.fov; camera.updateProjectionMatrix();
}
function inspView(name) {
  INSP.eye = false; INSP.tx = 0; INSP.ty = 0.5 + 0.4; INSP.tz = 0; INSP.fov = 40; const v = IVIEWS[name]; INSP.yaw = v[0]; INSP.pitch = v[1]; INSP.dist = v[2];
  const sp = CAR_SPEC[CAR.id]; if (name === 'Wing') { INSP.ty = 1.4; INSP.tz = -2.1; } if (name === 'Splitter') { INSP.ty = 0.5; INSP.tz = 2.0; } if (name === 'Wheel') { INSP.tx = CAR.tw; INSP.ty = 0.74; INSP.tz = CAR.wf; }
}
{
  const css = document.createElement('style'); css.textContent = '#insp{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:8;display:none;max-width:96vw;background:rgba(8,12,20,.82);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:10px 12px;font-size:12px;color:#dfe6f2}#insp.on{display:block}#insp button{pointer-events:auto;cursor:pointer;margin:2px;padding:5px 9px;border-radius:8px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:#fff;font-size:12px}#insp button.a{background:#ff3b47;border-color:#ff3b47}#insp .r{margin-top:6px;color:#9aa6b8;max-height:88px;overflow:auto;line-height:1.5}#insp .f{color:#ff7a7a}#insp .o{color:#6be28f}'; document.head.appendChild(css);
  const p = document.createElement('div'); p.id = 'insp'; document.body.appendChild(p);
  const mk = (txt, fn, id) => { const b = document.createElement('button'); b.textContent = txt; if (id) b.dataset.k = id; b.onclick = fn; return b; };
  const row = document.createElement('div'); p.appendChild(row); const res = document.createElement('div'); res.className = 'r'; p.appendChild(res);
  const refresh = () => { const bad = CARCHK.filter(k => !k.ok); res.innerHTML = '<b>' + CAR.n + '</b> · attachment self-check: <span class="' + (bad.length ? 'f' : 'o') + '">' + (CARCHK.length - bad.length) + '/' + CARCHK.length + ' OK</span>' + bad.map(k => '<br><span class="f">✗ ' + k.name + '</span>').join('') + '<br>Drag = orbit · wheel = zoom · V/◀▶ = switch car · I = close'; };
  Object.keys(IVIEWS).forEach(n => row.appendChild(mk(n, () => { inspView(n); }))); row.appendChild(mk('Cockpit', () => { INSP.eye = true; }));
  [['Brake', 'brake'], ['Reverse', 'rev'], ['Left', 'left'], ['Right', 'right'], ['Hazard', 'hazard']].forEach(([n, k]) => row.appendChild(mk(n, e => { LS.f[k] = !LS.f[k]; e.target.classList.toggle('a', !!LS.f[k]); })));
  [['Lights auto', undefined], ['Low', 1], ['High', 2]].forEach(([n, m]) => row.appendChild(mk(n, () => { LS.f.mode = m; })));
  row.appendChild(mk('Night', () => { tod = 0.0; })); row.appendChild(mk('Day', () => { tod = 0.45; }));
  window.__inspRefresh = refresh;
  addEventListener('keydown', e => { if (e.code === 'KeyI' && inMenu && !e.repeat) { INSP.on = !INSP.on; p.classList.toggle('on', INSP.on); if (INSP.on) { inspView('3/4'); refresh(); } else LS.f = {}; } });
  addEventListener('pointermove', e => { if (drag && inMenu && INSP.on) { INSP.yaw -= e.movementX * 0.008; INSP.pitch = clamp(INSP.pitch + e.movementY * 0.006, -0.2, 1.5); } });
  addEventListener('wheel', e => { if (INSP.on && inMenu) INSP.dist = clamp(INSP.dist * (1 + Math.sign(e.deltaY) * 0.08), 1.5, 14); }, { passive: true });
}

