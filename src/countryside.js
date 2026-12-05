const cottagePropSites=[], lookoutPropSites=[];
await stage(60, 'Loading 3D models');
//@@HLPURE_BEGIN
const HL = { cx: -1120, cz: -1075, R: 40 };
function hlB(x, z) { const h = hlG(x, z); return h < -0.5 ? 8 : h; }   // bridge deck level over water (lakes, bays, harbour inlets)
function hlG(x, z) { return Math.max(terrainHeight(x, z), typeof terrainSurf === 'function' ? terrainSurf(x, z) : 0); }
function hlMix(a, b, ta, tb, t) { const u = (t - ta) / (tb - ta), v = 1 - u; return { x: a.x * v + b.x * u, z: a.z * v + b.z * u }; }
function hlResample(pts, spacing) {
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const total = cum[cum.length - 1], count = Math.max(2, Math.round(total / spacing)), out = []; let j = 0;
  for (let k = 0; k <= count; k++) { const s = total * k / count; while (j < cum.length - 2 && cum[j + 1] < s) j++; const seg = cum[j + 1] - cum[j] || 1, u = (s - cum[j]) / seg; out.push({ x: pts[j].x + (pts[j + 1].x - pts[j].x) * u, z: pts[j].z + (pts[j + 1].z - pts[j].z) * u }); }
  return out;
}
function hlCatmull(ctrl, spacing) {
  const P = ctrl.map(p => ({ x: p[0], z: p[1] })), n = P.length, dense = [];
  const ext = [{ x: 2 * P[0].x - P[1].x, z: 2 * P[0].z - P[1].z }, ...P, { x: 2 * P[n - 1].x - P[n - 2].x, z: 2 * P[n - 1].z - P[n - 2].z }];
  const dd = (a, b) => Math.sqrt(Math.hypot(b.x - a.x, b.z - a.z)) || 1e-6;
  for (let i = 1; i < ext.length - 2; i++) {
    const p0 = ext[i - 1], p1 = ext[i], p2 = ext[i + 1], p3 = ext[i + 2], t0 = 0, t1 = dd(p0, p1), t2 = t1 + dd(p1, p2), t3 = t2 + dd(p2, p3), steps = Math.max(6, Math.ceil(Math.hypot(p2.x - p1.x, p2.z - p1.z) / 2));
    for (let k = 0; k < steps; k++) {
      const t = t1 + (t2 - t1) * k / steps, A1 = hlMix(p0, p1, t0, t1, t), A2 = hlMix(p1, p2, t1, t2, t), A3 = hlMix(p2, p3, t2, t3, t), B1 = hlMix(A1, A2, t0, t2, t), B2 = hlMix(A2, A3, t1, t3, t);
      dense.push(hlMix(B1, B2, t1, t2, t));
    }
  }
  dense.push(P[n - 1]); return hlResample(dense, spacing);
}
function hlTangents(pts) { return pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { tx: (b.x - a.x) / l, tz: (b.z - a.z) / l }; }); }
function hlProfile(pts, width, o = {}) {
  const n = pts.length, tg = hlTangents(pts), S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const step = S[n - 1] / (n - 1), hw = width / 2;
  const tgt = pts.map((p, i) => { const sx = tg[i].tz, sz = -tg[i].tx; let m = hlB(p.x, p.z); for (const off of [-(hw + 1.5), -(hw + 0.5), hw + 0.5, hw + 1.5]) m = Math.max(m, hlB(p.x + sx * off, p.z + sz * off)); return m + 0.55; });
  if (o.flat) { const y = Math.max(...tgt) + 0.2; return { y: tgt.map(() => y), tgt, S }; }
  const g = o.grade || 0.09, y = tgt.slice();
  for (let i = 1; i < n; i++) y[i] = Math.max(y[i], y[i - 1] - g * step);
  for (let i = n - 2; i >= 0; i--) y[i] = Math.max(y[i], y[i + 1] - g * step);
  for (let pass = 0; pass < 8; pass++) { const c = y.slice(); for (let i = 0; i < n; i++) { let a = 0, w = 0; for (let k = -5; k <= 5; k++) { const j = i + k; if (j < 0 || j >= n) continue; const wt = 6 - Math.abs(k); a += c[j] * wt; w += wt; } y[i] = Math.max(a / w, tgt[i]); } }
  if (o.startY != null) for (let i = 0; i < n; i++) { const u = smoothStep(0, o.blend || 120, S[i]); y[i] = o.startY * (1 - u) + y[i] * u; }
  if (o.endY != null) for (let i = 0; i < n; i++) { const u = smoothStep(0, o.blend || 120, S[n - 1] - S[i]); y[i] = o.endY * (1 - u) + y[i] * u; }
  for (let i = 4; i < n - 4; i++) if (y[i] < tgt[i] - 0.3) y[i] = tgt[i] - 0.3;
  return { y, tgt, S };
}
function hlPlan() {
  const R = {}, near = (r, x, z) => { let b = 0, bd = 1e18; r.pts.forEach((p, i) => { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
  const make = (id, width, pts, prof, extra = {}) => (R[id] = { id, width, pts, y: prof.y, S: prof.S, tgt: prof.tgt, ...extra });
  const inland = ([x, z], need = 175) => { for (let it = 0; it < 60 && islandM(x, z) < need; it++) { let b = null, bm = -1e9; for (const [cx, cz, r] of ISL) { const m = r - Math.hypot(x - cx, z - cz); if (m > bm) { bm = m; b = [cx, cz]; } } const dx = b[0] - x, dz = b[1] - z, l = Math.hypot(dx, dz) || 1; x += dx / l * 18; z += dz / l * 18; } return [x, z]; };
  const join = (parent, x, z) => { const i = near(R[parent], x, z), p = R[parent].pts[i]; return { x: p.x, z: p.z, y: R[parent].y[i] + 0.02 }; };
  const ring = (id, cx, cz, rad, w) => { const pts = []; for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; pts.push({ x: cx + Math.cos(a) * rad, z: cz + Math.sin(a) * rad }); } return make(id, w, pts, hlProfile(pts, w, { flat: true }), { closed: true }); };
  const road = (id, w, ctrl, o = {}) => {
    ctrl = ctrl.map(p => (o.raw ? p : inland(p, o.need))); let a, b;
    if (o.from) { a = join(o.from, ctrl[0][0], ctrl[0][1]); ctrl[0] = [a.x, a.z]; }
    if (o.to) { b = join(o.to, ctrl[ctrl.length - 1][0], ctrl[ctrl.length - 1][1]); ctrl[ctrl.length - 1] = [b.x, b.z]; }
    const pts = hlCatmull(ctrl, 6), y1 = b ? b.y : o.endY;
    return make(id, w, pts, hlProfile(pts, w, { startY: a ? a.y : o.startY, endY: y1, grade: o.grade || 0.1, blend: 110 }), { houses: !!o.houses, lamps: o.lamps !== false, rails: true });
  };
  const spiral = (id, w, parent, c, near0, R1, turns, dir, wob) => {
    const j = join(parent, near0[0], near0[1]), a0 = Math.atan2(j.z - c[1], j.x - c[0]), R0 = Math.hypot(j.x - c[0], j.z - c[1]), N = Math.round(turns * 26), ctrl = [];
    for (let k = 0; k <= N; k++) { const t = k / N, a = a0 + dir * t * turns * Math.PI * 2, r = lerp(R0, R1, t) + wob * Math.sin(t * turns * Math.PI * 2 * 2.5) * Math.sin(Math.PI * t); ctrl.push([c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]); }
    return road(id, w, ctrl, { from: parent, raw: true, lamps: false, grade: 0.2 });
  };
  // ---- city orbital: the ring that ties the street grid to every region ----
  { const H = 800, CR = 150, E = H - CR, SL = 2 * E, AL = Math.PI * CR / 2, L = 4 * (SL + AL), n = Math.round(L / 6), pts = [];
    for (let k = 0; k < n; k++) { let s = k / n * L; const q = Math.floor(s / (SL + AL)); s -= q * (SL + AL); let x, z; const th = q * Math.PI / 2;
      if (s < SL) { x = -E + s; z = -H; } else { const a = (s - SL) / CR - Math.PI / 2; x = E + Math.cos(a) * CR; z = -E + Math.sin(a) * CR + 0; if (false) z = 0; }
      const c = Math.cos(th), sn = Math.sin(th); pts.push({ x: x * c - z * sn, z: x * sn + z * c }); }
    const pr = hlProfile(pts, 26, { flat: true }); make('hwy-orbital', 26, pts, { y: pts.map(() => 0.17), S: pr.S, tgt: pts.map(() => 0.17) }, { closed: true, lamps: true, rails: false }); }
  const P = (...a) => a.map(([x, y]) => PX(x, y));
  road('hwy-north', 24, P([587, 250], [584, 215], [596, 178], [610, 155]), { from: 'hwy-orbital', startY: 0.19 });
  spiral('mtn-north', 14, 'hwy-north', PX(610, 70), PX(610, 155), 110, 2.2, 1, 30);
  ring('hill-ring', HL.cx, HL.cz, HL.R, 24);
  road('hwy-nw', 24, [[-700, -800], [-820, -860], [-930, -930], [-1000, -1000], [-1070, -1050], [HL.cx + 20, HL.cz + 30]], { from: 'hwy-orbital', to: 'hill-ring', raw: true });
  road('hwy-west', 24, P([390, 560], [330, 566], [255, 560], [205, 535], [185, 488], [160, 455], [135, 415], [150, 385], [210, 380], [290, 378], [390, 385]), { from: 'hwy-orbital', to: 'hwy-orbital', houses: true });
  spiral('mtn-west', 14, 'hwy-west', PX(300, 472), PX(250, 560), 105, 2.0, -1, 28);
  road('hwy-harbor', 20, [[-800, 330], [-860, 320], [-920, 300], [-965, 295]], { from: 'hwy-orbital', raw: true });
  road('hwy-south', 24, [[-300, 800], [-260, 950], [-260, 1120], [-250, 1250], [-200, 1400], [-20, 1500], [100, 1580], [135, 1700], [90, 1800], [64, 1850]], { from: 'hwy-orbital', houses: true, need: 200 });
  ring('hwy-tip', 64, 1900, 40, 24);
  { const s = R['hwy-south'], e = s.pts[s.pts.length - 1]; }
  road('hwy-airport', 24, [[60, 800], [60, 900], [60, 1000], [90, 1090], [150, 1150]], { from: 'hwy-orbital', raw: true });
  { const cx = 260, cz = 1215, hx = 430, hz = 165, rc = 60, pts = []; for (const [ox, oz, a0] of [[hx - rc, -hz + rc, -90], [hx - rc, hz - rc, 0], [-hx + rc, hz - rc, 90], [-hx + rc, -hz + rc, 180]]) for (let k = 0; k <= 10; k++) { const a = (a0 + k * 9) * Math.PI / 180; pts.push({ x: cx + ox + Math.cos(a) * rc, z: cz + oz + Math.sin(a) * rc }); }
    const rs = hlResample(pts.concat([pts[0]]), 6); rs.pop(); { const pr = hlProfile(rs, 24, { flat: true }); make('apt-ring', 24, rs, { y: rs.map(() => 0.17), S: pr.S, tgt: rs.map(() => 0.17) }, { closed: true }); } }
  R['hwy-airport'] && road('hwy-airport', 24, [[60, 800], [60, 900], [60, 1000], [90, 1060], [150, 1090]], { from: 'hwy-orbital', to: 'apt-ring', raw: true });
  road('hwy-apt-link', 24, [[-250, 1200], [-200, 1205], [-170, 1215]], { from: 'hwy-south', to: 'apt-ring', raw: true });
  road('hwy-sw', 24, P([402, 668], [335, 690], [270, 692], [215, 715], [175, 770], [185, 838], [240, 878], [330, 890], [410, 905], [490, 920], [560, 930]), { from: 'hwy-orbital', to: 'hwy-south', houses: true });
  spiral('mtn-sw', 14, 'hwy-sw', PX(290, 765), PX(215, 715), 105, 2.0, 1, 28);
  road('hwy-east-loop', 24, P([890, 460], [1000, 447], [1100, 450], [1170, 480], [1205, 540], [1195, 620], [1150, 690], [1060, 740], [960, 765], [880, 790]), { from: 'hwy-orbital', to: 'hwy-orbital', houses: true });
  spiral('mtn-ne', 14, 'hwy-east-loop', PX(1070, 345), PX(1040, 448), 115, 2.2, -1, 30);
  road('hwy-se', 24, P([1060, 740], [1095, 795], [1125, 850], [1115, 905], [1070, 945], [1000, 958], [930, 930], [885, 880], [905, 800]), { from: 'hwy-east-loop', to: 'hwy-east-loop', houses: true });
  road('hwy-stadium', 22, [[800, 40], [880, 40], [930, 40]], { from: 'hwy-orbital', raw: true });
  ring('hwy-circuit-ring', VX, VZ, 1, 24);   // replaced below by an ellipse
  { const pts = []; for (let k = 0; k < 72; k++) { const a = k / 72 * Math.PI * 2; pts.push({ x: VX + Math.cos(a) * 330, z: VZ + Math.sin(a) * 262 }); } make('hwy-circuit-ring', 24, pts, hlProfile(pts, 24, {}), { closed: true }); }
  road('hwy-ne', 24, [[560, -800], [704, -813], [928, -832], [1120, -858], [1240, -900]], { from: 'hwy-orbital', to: 'hwy-circuit-ring', raw: true });
  road('hwy-circuit', 22, [[VX + 330, VZ], [VX + 270, VZ], [VX + 210, VZ], [VX + TRACK_RX + 14, VZ]], { from: 'hwy-circuit-ring', endY: 0.2, raw: true });
  // A two-lane farm road through the southern foothills rejoins the main highway.
  road('country-mill',10, [[-260,940],[-385,1010],[-436,1120],[-385,1230],[-268,1300],[-216,1365]],
    {from:'hwy-south',to:'hwy-south',houses:true,lamps:false,grade:.085});
  road('forest-trail',6.8,[[-385,1010],[-510,1070],[-570,1190],[-515,1250],[-385,1230]],{from:'country-mill',to:'country-mill',lamps:false,grade:.10});
  return R;
}
function hlLots(roads, rng, extra = []) {
  const all = []; roads.forEach((r, ri) => r.pts.forEach(p => all.push({ x: p.x, z: p.z, hw: r.width / 2 }))); for (const q of extra) all.push(q);
  const out = [], dims = [[12, 9], [11, 10], [14, 10], [9, 8]];
  for (let ri = 0; ri < roads.length; ri++) {
    const r = roads[ri]; if (!r.houses) continue; const tg = hlTangents(r.pts); let acc = 18 + rng() * 10;
    for (let i = 1; i < r.pts.length - 1; i++) {
      acc -= r.S[i] - r.S[i - 1]; if (acc > 0) continue; acc = 27 + rng() * 14;
      if (r.S[i] < 40 || r.S[r.S.length - 1] - r.S[i] < 40) continue;
      for (const side of [-1, 1]) {
        if (rng() < 0.12) continue;
        const sx = tg[i].tz * side, sz = -tg[i].tx * side, v = Math.floor(rng() * 4), [w, d] = dims[v], fs = 0.9 + rng() * 0.2;
        const off = r.width / 2 + 13 + d * fs / 2 + rng() * 4, x = r.pts[i].x + sx * off, z = r.pts[i].z + sz * off, yaw = Math.atan2(-sx, -sz);
        const hw = w * fs / 2 + 0.8, hd = d * fs / 2 + 0.8, c = Math.cos(yaw), s = Math.sin(yaw); let ok = true, gmin = 1e9, gmax = -1e9;
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]]) {
          const lx = a * hw, lz = b * hd, px = x + lx * c + lz * s, pz = z - lx * s + lz * c, g = hlG(px, pz); gmin = Math.min(gmin, g); gmax = Math.max(gmax, g);
          for (const q of all) if ((q.x - px) ** 2 + (q.z - pz) ** 2 < (q.hw + 11) ** 2) { ok = false; break; } if (!ok) break;
        }
        if (!ok || gmax - gmin > 4.5 || Math.abs(gmax - r.y[i]) > 7 || r.y[i] - gmin > 5) continue;
        let close = false; for (const o of out) if ((o.x - x) ** 2 + (o.z - z) ** 2 < 441) { close = true; break; } if (close) continue;
        out.push({ x, z, yaw, v, fs, base: gmax + 0.12, gmin, w, d, ri });
      }
    }
  }
  return out;
}
//@@HLPURE_END

function hlSkirt(road, width) {
  const c = road.centers, n = c.length, hw = width / 2, pos = [], idx = [], drop = [];
  for (const sgn of [-1, 1]) { const base = pos.length / 3;
    for (let i = 0; i < n; i++) { const sd = road.sides[i], ex = c[i].x + sd.x * sgn * hw, ez = c[i].z + sd.z * sgn * hw; let L = 0.6;
      for (let k = 0; k < 4; k++) L = clamp(Math.max(0.6, c[i].y - hlG(ex + sd.x * sgn * L, ez + sd.z * sgn * L)) * 1.5, 0.6, 45);
      const br = terrainSurf(c[i].x, c[i].z) < -0.5 && c[i].y - terrainSurf(c[i].x, c[i].z) > 9; if (br) L = 0.01; const ox = ex + sd.x * sgn * L, oz = ez + sd.z * sgn * L; pos.push(ex, c[i].y - 0.03, ez, ox, br ? c[i].y - 0.04 : Math.min(c[i].y - 0.05, hlG(ox, oz) - 0.35), oz);
      drop[i * 2 + (sgn > 0 ? 1 : 0)] = c[i].y - hlG(ex + sd.x * sgn * 3, ez + sd.z * sgn * 3); }
    for (let i = 0; i < n - 1; i++) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const uv=[];for(let i=0;i<pos.length;i+=3)uv.push(pos[i]/3,(pos[i+2]+pos[i+1]*.65)/3);
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const m = new T.Mesh(g, ballastMaterial); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return drop;
}
function hlTunnelSpots(road) {
  const c = road.centers, n = c.length, sc = [];
  for (let k = Math.round(0.12 * n); k < Math.round(0.92 * n); k++) { const sd = road.sides[k]; let r = 0; for (const o of [-34, -18, 18, 34]) r += hlG(c[k].x + sd.x * o, c[k].z + sd.z * o) - c[k].y; sc.push([r / 4, k / (n - 1)]); }
  sc.sort((a, b) => b[0] - a[0]); const out = [sc[0][1]]; for (const [, t] of sc) if (Math.abs(t - out[0]) > 0.25) { out.push(t); break; } return out;
}

/* ================= HILL DISTRICTS (south / west / north): curved climbing roads, roundabout, houses, nature ================= */
{
  const plan = hlPlan(), infos = Object.values(plan), hq = new T.Quaternion(), he = new T.Euler(), hp = new T.Vector3(), hs = new T.Vector3(), hr = mb(2024);
  const MQ = (x, y, z, yaw, pitch, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(hp.set(x, y, z), hq.setFromEuler(he.set(pitch, yaw, 0, 'YXZ')), hs.set(sx, sy, sz));
  const rotBox = (x, y, z, hx, hy, hz, yaw, pitch = 0) => { hq.setFromEuler(he.set(pitch, yaw, 0, 'YXZ')); world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation({ x: hq.x, y: hq.y, z: hq.z, w: hq.w }).setFriction(0.8)); };
  const whiteM = new T.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const yellowM = new T.MeshStandardMaterial({ color: 0xe8b92e, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const walkM = new T.MeshStandardMaterial({ color: 0x9a9a96, roughness: 0.95 }), railM = new T.MeshStandardMaterial({ color: 0xb4bcc4, metalness: 0.7, roughness: 0.35 });
  const A = { rail: [], post: [], white: [], yellow: [], walk: [], pole: [], lamp: [] }, junctions = [];
  for (const r of infos) if (!r.closed) { const a = r.pts[0], b = r.pts[r.pts.length - 1]; junctions.push({ x: a.x, z: a.z, r: r.width / 2 + 9 }, { x: b.x, z: b.z, r: r.width / 2 + 9 }); }
  junctions.push({ x: HL.cx - HL.R, z: HL.cz, r: 22 }, { x: HL.cx, z: HL.cz - HL.R, r: 22 }, { x: HL.cx, z: HL.cz + HL.R, r: 22 });
  const nearJ = (x, z) => junctions.some(j => Math.hypot(j.x - x, j.z - z) < j.r);
  const mjunc = junctions.map(j => ({ x: j.x, z: j.z, r: j.r + 38 })), nearMJ = (x, z) => mjunc.some(j => Math.hypot(j.x - x, j.z - z) < j.r);
  const polyOff = { 'hill-ring': -1, 'hill-ridge': -1, 'hill-west': -1, 'hill-north': -1 };
  for (const info of infos) {
    const pts3 = info.pts.map((p, i) => [p.x, info.y[i], p.z]), len = info.S[info.S.length - 1];
    const mat = info.id === 'hill-parkway' ? roadSurfaceMat : roadSurfaceMat.clone(); if (mat !== roadSurfaceMat) { mat.polygonOffset = true; mat.polygonOffsetFactor = polyOff[info.id] || -(2 + infos.indexOf(info) % 6); mat.polygonOffsetUnits = polyOff[info.id] || -(2 + infos.indexOf(info) % 6); }
    const road = addRoad(info.id, pts3, info.width, { closed: !!info.closed, samples: Math.max(8, Math.ceil(len / 6)), lanes: [-info.width * 0.22, info.width * 0.22], material: mat });
    const c = road.centers, n = c.length, hw = info.width / 2, eo = info.width >= 20 ? 1.7 : 0.8; road._drop = hlSkirt(road, info.width);
    for (let i = 0; i < n - 1; i++) {
      const a = c[i], b = c[i + 1], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, hl = Math.hypot(dx, dz), L = Math.hypot(hl, dy) || 1, yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, hl), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mz = (a.z + b.z) / 2, sd = road.sides[i], nm = nearMJ(mx, mz);
      if (nm) { } else if (info.closed) { if (i % 2 === 0) A.white.push(MQ(mx, my + 0.05, mz, yaw, pitch, 1, 1, L * 0.6)); } else if (info.width >= 14) { for (const o of [-0.22, 0.22]) A.yellow.push(MQ(mx + sd.x * o, my + 0.05, mz + sd.z * o, yaw, pitch, 1, 1, L + 0.1)); if (info.width >= 20 && i % 2 === 0) for (const k of [-0.5, 0.5]) A.white.push(MQ(mx + sd.x * hw * k, my + 0.05, mz + sd.z * hw * k, yaw, pitch, 1, 1, L * 0.6)); } else if (i % 2 === 0) A.white.push(MQ(mx, my + 0.05, mz, yaw, pitch, 1, 1, L * 0.7));
      for (const sgn of [-1, 1]) {
        if (!nm) A.white.push(MQ(mx + sd.x * sgn * (hw - eo), my + 0.05, mz + sd.z * sgn * (hw - eo), yaw, pitch, 1, 1, L + 0.1));
        if (info.width <= 11 && !info.closed && !nearJ(mx, mz)) { A.walk.push(MQ(mx + sd.x * sgn * (hw + 0.95), my + 0.08, mz + sd.z * sgn * (hw + 0.95), yaw, pitch, 1, 1, L + 0.05)); if (i % 2 === 0 && i + 2 < n) rotBox(mx + sd.x * sgn * (hw + 0.95), my + 0.08, mz + sd.z * sgn * (hw + 0.95), 0.9, 0.09, L + 0.05, yaw, pitch); }
        if (info.rails !== false && road._drop[i * 2 + (sgn > 0 ? 1 : 0)] > 1.2 && !nearJ(mx, mz)) {
          const rx = mx + sd.x * sgn * (hw + 0.1), rz = mz + sd.z * sgn * (hw + 0.1); A.rail.push(MQ(rx, my + 0.62, rz, yaw, pitch, 1, 1, L + 0.08)); if (i % 2 === 0) A.post.push(MQ(rx, my + 0.4, rz, yaw, 0));
          rotBox(rx, my + 0.5, rz, 0.08, 0.42, L / 2 + 0.04, yaw, pitch);
        }
      }
      if (info.lamps !== false && i % 4 === 1 && !nearJ(mx, mz)) { const sgn = (i / 4 | 0) % 2 ? 1 : -1, px = mx + sd.x * sgn * (hw + 2.3), pz = mz + sd.z * sgn * (hw + 2.3); A.pole.push(M4(px, my + 4.5, pz)); A.lamp.push(M4(px - sd.x * sgn * 0.9, my + 9.1, pz - sd.z * sgn * 0.9)); poles.push([px, pz, -sd.x * sgn, -sd.z * sgn, my]); world.createCollider(RAPIER.ColliderDesc.cylinder(4.5, 0.2).setTranslation(px, my + 4.5, pz)); }
    }
  }
  // Paired reflector posts pick out the edge of the mountain passes at night.
  const markers=[],reflectors=[];
  for(const road of ROAD_NETWORK.filter(r=>r.id.startsWith('mtn-'))){
    for(let d=19;d<road.length-12;d+=32)for(const side of [-1,1]){
      const p=sampleRoad(road,d,side*(road.width*.5+.68));if(nearJ(p.x,p.z))continue;
      markers.push(M4(p.x,p.y+.46,p.z,.115,.92,.13,p.yaw));
      reflectors.push(M4(p.x,p.y+.78,p.z,.12,.145,.135,p.yaw));
    }
  }
  const bollard=new T.BoxGeometry(1,1,1);
  if(markers.length){inst(bollard,new T.MeshStandardMaterial({color:0xd4cfc1,roughness:.8}),markers,null,false);
    inst(bollard,new T.MeshStandardMaterial({color:0xe4a458,emissive:0x6f3c15,emissiveIntensity:.36}),reflectors,null,false);}
  const lineG = new T.PlaneGeometry(0.2, 1).rotateX(-Math.PI / 2);
  [[lineG, whiteM, A.white], [lineG, yellowM, A.yellow], [new T.BoxGeometry(1.8, 0.16, 1), walkM, A.walk], [new T.BoxGeometry(0.15, 0.6, 1), railM, A.rail], [new T.BoxGeometry(0.14, 0.9, 0.14), railM, A.post]].forEach(([g, m, a]) => { if (a.length) { const im = inst(g, m, a, null, false); im.receiveShadow = true; im.frustumCulled = false; } });
  if (A.pole.length) { inst(new T.CylinderGeometry(0.075, 0.15, 9, 12), new T.MeshStandardMaterial({ color: 0x2c3036, metalness: 0.7, roughness: 0.4 }), A.pole, null, false); lampHeads(A.lamp); lampArms(A.pole, A.lamp); }

  // roundabout island + hilltop monument
  { const ring = plan['hill-ring'], y = ring.y[0], ri = HL.R - 12.4;
    const isl = new T.Mesh(new T.CylinderGeometry(ri, ri + 0.5, 0.5, 40), new T.MeshStandardMaterial({ color: 0x4f7a3f, roughness: 1 })); isl.position.set(HL.cx, y + 0.1, HL.cz); isl.receiveShadow = true; scene.add(isl);
    world.createCollider(RAPIER.ColliderDesc.cylinder(0.35, ri + 0.2).setTranslation(HL.cx, y + 0.1, HL.cz));
    const kerb = new T.Mesh(new T.TorusGeometry(ri + 0.3, 0.22, 6, 48).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.8 })); kerb.position.set(HL.cx, y + 0.3, HL.cz); scene.add(kerb);
    const mon = new T.Mesh(new T.CylinderGeometry(0.9, 1.6, 6, 10), new T.MeshStandardMaterial({ color: 0xb9b5aa, roughness: 0.7 })); mon.position.set(HL.cx, y + 3.3, HL.cz); mon.castShadow = true; scene.add(mon); world.createCollider(RAPIER.ColliderDesc.cylinder(3, 1.4).setTranslation(HL.cx, y + 3.3, HL.cz));
    const cap = new T.Mesh(new T.SphereGeometry(1.1, 12, 10), new T.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.9, roughness: 0.25 })); cap.position.set(HL.cx, y + 6.9, HL.cz); scene.add(cap); }

  // ---------- dead-end turnaround plazas: no road just stops (same road structure => mesh, collision, maps) ----------
  for (const id of ['mtn-north', 'mtn-west', 'mtn-sw', 'mtn-ne', 'hwy-harbor', 'hwy-stadium']) {
    const rd = roadById.get(id), c = rd.centers, e = c[c.length - 1], p0 = c[c.length - 4], l = Math.hypot(e.x - p0.x, e.z - p0.z) || 1, ux = (e.x - p0.x) / l, uz = (e.z - p0.z) / l, PR = Math.max(16, rd.width), cx = e.x + ux * (PR - 5), cz = e.z + uz * (PR - 5), pts = [];
    let ys = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, px = cx + Math.cos(a) * PR / 2, pz = cz + Math.sin(a) * PR / 2; ys.push(Math.max(e.y, hlG(px, pz) + 0.5, hlG(cx, cz) + 0.5, hlG(cx + Math.cos(a) * PR, cz + Math.sin(a) * PR) + 0.5)); }
    for (let pass = 0; pass < 4; pass++) ys = ys.map((v, k) => Math.max(v * 0.5 + (ys[(k + 15) % 16] + ys[(k + 1) % 16]) * 0.25, v - 0.15));
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; pts.push([cx + Math.cos(a) * PR / 2, ys[k], cz + Math.sin(a) * PR / 2]); }
    const pad = addRoad('turn-' + id, pts, PR, { closed: true, samples: 48, collisionSegments: 24, material: offsetMat(-3) }); hlSkirt(pad, PR);
  }
  /* ===== v3.4 ROAD CUTTINGS: hills are cut back to the road bed (flat shoulder, then a slope), so a road can no longer disappear under the mountain ===== */
  { const CELL = 128, FLAT = 17, SLOPE = 0.62, DEPTH = 0.55, grid = new Map();
    for (const r of ROAD_NETWORK) { if (!/^(hill-|hwy-|mtn-|apt-|turn-)/.test(r.id)) continue; const c = r.centers, hw = r.width / 2;
      for (let i = 0; i < c.length; i += (i + 2 < c.length ? 2 : 1)) { const k = Math.floor(c[i].x / CELL) + ',' + Math.floor(c[i].z / CELL); let L = grid.get(k); if (!L) grid.set(k, L = []); L.push({ x: c[i].x, z: c[i].z, y: c[i].y - DEPTH, r0: hw + FLAT }); } }
    ROAD_CARVE = (x, z, h) => { const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL); let lim = h;
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { const L = grid.get((ci + di) + ',' + (cj + dj)); if (!L) continue;
        for (let k = 0; k < L.length; k++) { const p = L[k], dx = p.x - x, dz = p.z - z, d2 = dx * dx + dz * dz; if (p.y >= lim && d2 > p.r0 * p.r0) continue;
          const d = Math.sqrt(d2), a = d <= p.r0 ? p.y : p.y + (d - p.r0) * SLOPE; if (a < lim) lim = a; } }
      return lim; };
    const pos = terrainGeo.attributes.position, nrm = terrainGeo.attributes.normal, R = TERRAIN_ROWS, dirty = new Uint8Array(R * R);
    for (let row = 0; row < R; row++) for (let col = 0; col < R; col++) { const x = -TERRAIN_HALF + col * TERRAIN_STEP, z = -TERRAIN_HALF + row * TERRAIN_STEP, hi = col * R + row, y0 = terrainHeights[hi], y1 = ROAD_CARVE(x, z, y0);
      if (y1 < y0 - 1e-3) { terrainHeights[hi] = y1; pos.setY(row * R + col, y1); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const cc = col + a, rr = row + b; if (cc >= 0 && rr >= 0 && cc < R && rr < R) dirty[rr * R + cc] = 1; } } }
    for (let row = 0; row < R; row++) for (let col = 0; col < R; col++) { if (!dirty[row * R + col]) continue; const H = (c, r) => terrainHeights[Math.min(R - 1, Math.max(0, c)) * R + Math.min(R - 1, Math.max(0, r))];
      const nx = -(H(col + 1, row) - H(col - 1, row)) / (2 * TERRAIN_STEP), nz = -(H(col, row + 1) - H(col, row - 1)) / (2 * TERRAIN_STEP), l = Math.hypot(nx, 1, nz); nrm.setXYZ(row * R + col, nx / l, 1 / l, nz / l); }
    pos.needsUpdate = true; nrm.needsUpdate = true;
    try { world.removeCollider(terrainCollider, true); terrainCollider = world.createCollider(RAPIER.ColliderDesc.heightfield(R - 1, R - 1, terrainHeights, { x: TERRAIN_SIZE, y: 1, z: TERRAIN_SIZE }).setFriction(0.9)); } catch (e) { console.warn('terrain collider rebuild failed', e); } }
  // houses: 4 designs, placed by the lot planner (never on/near a road, flat enough, no overlaps)
  const lots = hlLots(infos, hr, ROAD_NETWORK.flatMap(r => r.centers.map(p => ({ x: p.x, z: p.z, hw: r.width / 2 })))), V = [[], [], [], []]; lots.forEach(l => V[l.v].push(l));
  const uvScale = (g, w, h) => { const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 6, uv.getY(k) * h / 6); return g; };
  const gable = (w, d, h, o = 0.5) => { const sh = new T.Shape(); sh.moveTo(-d / 2 - o, 0); sh.lineTo(d / 2 + o, 0); sh.lineTo(0, h); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: w + 2 * o, bevelEnabled: false }); g.translate(0, 0, -(w + 2 * o) / 2); g.rotateY(Math.PI / 2); return g; };
  const hip = (w, d, h, o = 0.5) => { const g = new T.ConeGeometry(1, h, 4, 1).rotateY(Math.PI / 4); g.scale((w + 2 * o) / 1.4142, 1, (d + 2 * o) / 1.4142); g.translate(0, h / 2, 0); return g; };
  const roofClay = new T.MeshStandardMaterial({ color: 0x9a4a32, roughness: 0.85 }), roofSlate = new T.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.8 }), doorM = new T.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.7 }), concM = new T.MeshStandardMaterial({ color: 0x8d8d89, roughness: 0.95 }), brickM = new T.MeshStandardMaterial({ color: 0x7b4636, roughness: 0.9 }), garageM = new T.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.6 });
  const LM = (l, lx, ly, lz, sx = 1, sy = 1, sz = 1) => { const c = Math.cos(l.yaw), s = Math.sin(l.yaw); return MQ(l.x + lx * c + lz * s, l.base + ly, l.z - lx * s + lz * c, l.yaw, 0, sx, sy, sz); };
  const spec = [{ w: 12, d: 9, h: 6.4, rh: 3.2, mat: cottageFacades[0] }, { w: 11, d: 10, h: 6.8, rh: 3.4, mat: cottageFacades[1] }, { w: 14, d: 10, h: 7.2, rh: 0, mat: winMat2 }, { w: 9, d: 8, h: 4.8, rh: 2.6, mat: cottageFacades[0] }];
  const pal = [[0.1, 0.25, 0.82], [0.03, 0.45, 0.46], [0.58, 0.05, 0.86], [0.08, 0.4, 0.62]];
  const found = [], doors = [], garage = [], chim = [], slabs = [], upper = [], balc = [], railings=[], solar=[];
  const houseCollider = (l, sp, f) => { hq.setFromEuler(he.set(0, l.yaw, 0, 'YXZ')); const hh = (sp.h * f + (l.base - l.gmin)) / 2; world.createCollider(RAPIER.ColliderDesc.cuboid(sp.w * f / 2, hh, sp.d * f / 2).setTranslation(l.x, l.gmin + hh, l.z).setRotation({ x: hq.x, y: hq.y, z: hq.z, w: hq.w }).setFriction(0.6)); };
  V.forEach((list, v) => {
    if (!list.length) return; const sp = spec[v];
    const walls=v===2?glassBox(sp.w,sp.h,sp.d):new T.BoxGeometry(sp.w,sp.h,sp.d);
    inst(walls, sp.mat, list.map(l => LM(l, 0, sp.h * l.fs / 2, 0, l.fs, l.fs, l.fs)), list.map(() => new T.Color().setHSL(pal[v][0] + (hr() - 0.5) * 0.04, pal[v][1], pal[v][2] + (hr() - 0.5) * 0.1)));
    if (v === 0 || v === 3) inst(gable(sp.w, sp.d, sp.rh), roofSlate, list.map(l => LM(l, 0, sp.h * l.fs, 0, l.fs, l.fs, l.fs)), null);
    if (v === 1) inst(hip(sp.w, sp.d, sp.rh), roofClay, list.map(l => LM(l, 0, sp.h * l.fs, 0, l.fs, l.fs, l.fs)), null);
    list.forEach(l => {
      const f = l.fs, fh = Math.max(0.3, l.base - l.gmin + 0.4); found.push(LM(l, 0, -fh / 2 + 0.05, 0, sp.w * f + 0.5, fh, sp.d * f + 0.5));
      doors.push(LM(l, v === 3 ? 0 : sp.w * f * 0.18, 1.05, sp.d * f / 2 + 0.05, f, f, f));
      if (v === 0) garage.push(LM(l, -sp.w * f * 0.3, 1.15, sp.d * f / 2 + 0.04, f, f, f));
      if (v === 1 || v === 0) chim.push(LM(l, sp.w * f * 0.25, (sp.h + sp.rh * 0.55) * f, -sp.d * f * 0.1, f, f, f));
      if (v === 2) { slabs.push(LM(l, 0, sp.h * f + 0.17, 0, f, f, f)); upper.push(LM(l, -sp.w * f * 0.12, sp.h * f + 1.85, -sp.d * f * 0.05, f, f, f)); balc.push(LM(l, 0, sp.h * f * 0.52, sp.d * f / 2 + 0.8, f, f, f)); }
      if((v===0||v===3)&&Math.abs(Math.floor(l.x+l.z))%3===0) {
        const pitch=Math.atan2(sp.rh,sp.d/2+.5), offset=(sp.d/2+.5)*f*.48;
        solar.push(MQ(l.x+Math.sin(l.yaw)*offset,l.base+(sp.h+sp.rh*.52)*f+.075,l.z+Math.cos(l.yaw)*offset,l.yaw,pitch,sp.w*.53*f,.08,sp.d*.26*f));
      }
      if(v===2) {
        const z=sp.d*f/2+1.52*f, y=sp.h*f*.52;
        railings.push(LM(l,0,y+.9*f,z,sp.w*.5*f,.09*f,.09*f));
        for(let i=-2;i<=2;i++)railings.push(LM(l,i*sp.w*.12*f,y+.45*f,z,.08*f,.9*f,.08*f));
      }
      // Keep a clear entrance, with small yard objects tucked beside the front wall.
      const side=(v%2?1:-1)*sp.w*f*.35,front=sp.d*f/2+.68;
      const spot=LM(l,side,0,front).elements;
      cottagePropSites.push({x:spot[12],y:Math.max(l.base,terrainMesh(spot[12],spot[14])),z:spot[14],yaw:l.yaw,v});
      houseCollider(l, sp, f);
    });
  });
  inst(new T.BoxGeometry(1, 1, 1), concM, found, null); inst(new T.BoxGeometry(1.1, 2.1, 0.12), doorM, doors, null, false);
  if (garage.length) inst(new T.BoxGeometry(3.4, 2.3, 0.1), garageM, garage, null, false);
  if (chim.length) inst(new T.BoxGeometry(1.1, 3, 1.1), brickM, chim, null);
  if (railings.length) inst(new T.BoxGeometry(1,1,1),railM,railings,null,false);
  if (solar.length) {
    const cells=cvTex(g=>{
      g.fillStyle='#6b7d89';g.fillRect(0,0,256,256);
      for(let row=0;row<6;row++)for(let col=0;col<14;col++){
        g.fillStyle=(row+col)%3?'#293d50':'#30485a';g.fillRect(3+col*18,3+row*42,17,40);
      }
    });
    inst(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({map:cells,metalness:.35,roughness:.27}),solar,null,false);
  }
  if (slabs.length) { inst(new T.BoxGeometry(spec[2].w + 1.4, 0.35, spec[2].d + 1.4), concM, slabs, null); inst(uvScale(new T.BoxGeometry(spec[2].w * 0.62, 3.4, spec[2].d * 0.75), 8, 3.4), winMat2, upper, null); inst(new T.BoxGeometry(spec[2].w * 0.5, 0.18, 1.6), concM, balc, null); }

  // ---------- natural terrain cover: forests, bushes, grass tufts, boulders (everything keeps clear of roads, fill slopes, houses) ----------
  connectRoadEnds();
  const allRoads = ROAD_NETWORK, cell = 40, grid = new Map(), cellKey = (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell);
  for (const r of allRoads) { const cs = r.centers || []; for (let i=1;i<cs.length;i++) {
    const a=cs[i-1],b=cs[i],steps=Math.max(1,Math.ceil(a.distanceTo(b)/8));
    for(let j=0;j<steps;j++){const f=j/steps,x=lerp(a.x,b.x,f),z=lerp(a.z,b.z,f),key=cellKey(x,z);
      if(!grid.has(key))grid.set(key,[]);grid.get(key).push({x,z,y:lerp(a.y,b.y,f),hw:r.width/2});}
  } }
  const roadInfo = (x, z, g) => { let near = 1e9, bad = false; const cx = Math.floor(x / cell), cz = Math.floor(z / cell); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const l = grid.get((cx + a) + ',' + (cz + b)); if (!l) continue; for (const q of l) { const d = Math.hypot(q.x - x, q.z - z); near = Math.min(near, d - q.hw); if (d < q.hw + 10 + 1.7 * Math.max(0, q.y - g)) bad = true; } } return { near, bad }; };
  const overlooks = [], overlookWood = [], overlookStone = [], overlookMetal = [];
  for (const id of ['mtn-north','mtn-west','mtn-sw','mtn-ne']) {
    const road = roadById.get(id), pad = roadById.get('turn-' + id);
    const end = road.centers.at(-1), prev = road.centers.at(-4), yaw = Math.atan2(end.x-prev.x,end.z-prev.z);
    const center = pad.centers.reduce((v,p) => v.add(p),new T.Vector3()).divideScalar(pad.centers.length);
    // The turnout is already paved. Put the lookout beyond its far edge on a supported deck.
    for (const turn of [0,.55,-.55,1.05,-1.05]) {
      const angle = yaw+turn;
      const x = center.x+Math.sin(angle)*23, z = center.z+Math.cos(angle)*23, y = terrainMesh(x,z);
      if (roadInfo(x,z,y).near < 4 || lots.some(l => Math.hypot(l.x-x,l.z-z)<15)) continue;
      const local = (u,v) => [x+Math.cos(angle)*u+Math.sin(angle)*v,z-Math.sin(angle)*u+Math.cos(angle)*v];
      const feet = [[-3,-2],[3,-2],[-3,2],[3,2]].map(([u,v]) => local(u,v));
      const bases = feet.map(([px,pz]) => terrainMesh(px,pz));
      const floor = Math.max(...bases,center.y-.12)+.30;
      if (floor-Math.min(...bases)>12 || floor-center.y>2.8) continue;
      overlooks.push({x,z});const [ox,oz]=local(2.65,1.35);lookoutPropSites.push({x:ox,y:floor,z:oz,yaw:angle});
      function part(list,u,h,v,w,d,l) {
        const [px,pz] = local(u,v);
        list.push(M4(px,floor+h,pz,w,d,l,angle));
      }
      for (let i=0;i<feet.length;i++) {
        const [px,pz] = feet[i], depth = floor-bases[i]+.25;
        overlookStone.push(M4(px,floor-depth/2,pz,.48,depth,.48,angle));
        if (depth > 1) rotBox(px,floor-depth/2,pz,.24,depth/2,.24,angle);
      }
      for (let i=0;i<18;i++) part(overlookWood,0,-.09,(i-8.5)*.25,6.65,.18,.239);
      rotBox(x,floor-.12,z,3.32,.12,2.25,angle);
      const [entryX,entryZ] = local(0,-7.4);
      const entryDistance = p => (p.x-entryX)**2+(p.z-entryZ)**2;
      const entry = pad.centers.reduce((best,p) => entryDistance(p)<entryDistance(best) ? p : best);
      const rise = floor-entry.y-.02, run = 7.4-2.25, pitch = -Math.atan2(rise,run);
      const [mx,mz] = local(0,-(7.4+2.25)/2), midY = floor-rise/2-.07;
      overlookWood.push(MQ(mx,midY,mz,angle,pitch,2.05,.14,Math.hypot(run,rise)));
      rotBox(mx,midY,mz,1.025,.07,Math.hypot(run,rise)/2,angle,pitch);
      for (const u of [-3.15,0,3.15]) part(overlookMetal,u,.54,2.10,.09,1.08,.09);
      part(overlookWood,0,1.07,2.10,6.5,.12,.15);
      part(overlookMetal,0,.49,2.10,6.5,.055,.055);
      const [rx,rz] = local(0,2.10); rotBox(rx,floor+.55,rz,3.25,.55,.08,angle);
      for (const u of [-1.55,1.55]) {
        for (const dx of [-.59,.59]) part(overlookMetal,u+dx,.23,.25,.09,.46,.42);
        part(overlookWood,u,.49,.25,1.75,.10,.45);
        const [bx,bz] = local(u,.25); rotBox(bx,floor+.25,bz,.875,.25,.23,angle);
      }
      break;
    }
  }
  if (overlooks.length) {
    const cube = new T.BoxGeometry(1,1,1);
    inst(cube,new T.MeshStandardMaterial({color:0x92785c,roughness:.94}),overlookWood,null);
    inst(cube,new T.MeshStandardMaterial({color:0x928e81,roughness:1}),overlookStone,null);
    inst(cube,new T.MeshStandardMaterial({color:0x555e59,roughness:.6,metalness:.4}),overlookMetal,null);
  }
  const houseNear = (x, z) => { for (const p of overlooks) if (Math.hypot(x-p.x,z-p.z)<7) return true; for (const l of lots) if ((l.x - x) ** 2 + (l.z - z) ** 2 < 144) return true; return false; };
  const SEA = (x, z) => terrainHeight(x, z) < 1.4 || inPad(x, z, 1.15);
  function windGrass(mat) {
    mat.onBeforeCompile = shader => {
      shader.uniforms.uGrassTime = grassWind;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uGrassTime;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float grassPhase = dot(instanceMatrix[3].xz, vec2(0.021, 0.017));
          float grassHeight = clamp(position.y / 1.15, 0.0, 1.0);
          float grassGust = sin(uGrassTime * 1.35 + grassPhase + position.x * 2.7 + position.z * 2.1);
          transformed.x += grassGust * grassHeight * 0.16;
          transformed.z += cos(uGrassTime * 1.05 + grassPhase * 0.8) * grassHeight * 0.11;`);
    };
    mat.customProgramCacheKey = () => 'redline-wind-grass-v1';
    return mat;
  }
  const pines = [], broad = [], bushes = [], tufts = [], rocks = []; let tries = 0;
  while ((pines.length + broad.length < 9800) && tries++ < 135000) {
    const x = (hr() - 0.5) * 4600, z = (hr() - 0.5) * 4600, box = Math.max(Math.abs(x), Math.abs(z)); if (SEA(x, z) || Math.hypot(x - VX, z - VZ) < 430 || inGridStrip(x, z, 13) || cbDist(x, z) < CB_W / 2 + 9) continue;
    const g = terrainHeight(x, z); if (g < 1.5 || g > 108) continue;
    const e = 6, sl = Math.max(Math.abs(terrainHeight(x + e, z) - g), Math.abs(terrainHeight(x, z + e) - g)) / e; if (sl > 0.65) continue;
    const forest = vnoise(x * 0.004 + 11, z * 0.004 - 7), pForest = smoothStep(0.42, 0.62, forest); if (hr() > 0.12 + pForest * 0.88) continue;
    const ri = roadInfo(x, z, g); if (ri.bad || houseNear(x, z)) continue;
    (g > 32 || forest > 0.55 ? (hr() < 0.78 ? pines : broad) : (hr() < 0.35 ? pines : broad)).push({ x, z, g, s: 0.75 + hr() * 0.8, r: hr() * 6.28, col: ri.near < 70 });
  }
  tries = 0; while (bushes.length < 3400 && tries++ < 48000) { const x = (hr() - 0.5) * 4600, z = (hr() - 0.5) * 4600; if (SEA(x, z) || Math.hypot(x - VX, z - VZ) < 430 || inGridStrip(x, z, 11) || cbDist(x, z) < CB_W / 2 + 7) continue; const g = terrainHeight(x, z); if (g < 1 || g > 70 || roadInfo(x, z, g).bad) continue; bushes.push({ x, z, g, s: 0.7 + hr() * 0.9 }); }
  tries = 0;
  while (tufts.length < 22000 && tries++ < 190000) {
    const x = (hr() - 0.5) * 4600, z = (hr() - 0.5) * 4600;
    if (SEA(x, z) || Math.hypot(x - VX, z - VZ) < 430 || civicDistance(x, z) < 380 || inGridStrip(x, z, 12) || cbDist(x, z) < CB_W / 2 + 18) continue;
    const g = terrainHeight(x, z);
    if (g > 78) continue;
    const e = 8, sl = Math.max(Math.abs(terrainHeight(x + e, z) - g), Math.abs(terrainHeight(x, z + e) - g)) / e;
    if (sl > 0.78) continue;
    const meadow = vnoise(x * 0.0017 + 37, z * 0.0017 - 19), cover = vnoise(x * 0.006 + 8, z * 0.006 + 31);
    if (meadow < 0.34 || cover < 0.4) continue;
    const ri = roadInfo(x, z, g);
    if (ri.bad || ri.near < 24 || houseNear(x, z)) continue;
    tufts.push({ x, z, g, s: 0.8 + hr() * 0.65, r: hr() * 6.28, tint: new T.Color().setHSL(0.25 + hr() * 0.07, 0.24 + hr() * 0.16, 0.82 + hr() * 0.14) });
  }
  tries = 0; while (rocks.length < 340 && tries++ < 40000) { const x = (hr() - 0.5) * 4600, z = (hr() - 0.5) * 4600; if (SEA(x, z) || Math.hypot(x - VX, z - VZ) < 430 || inGridStrip(x, z, 16) || cbDist(x, z) < CB_W / 2 + 10) continue; const g = terrainHeight(x, z); if (g < 12) continue; const e = 6, sl = Math.max(Math.abs(terrainHeight(x + e, z) - g), Math.abs(terrainHeight(x, z + e) - g)) / e; if (sl < 0.3 || roadInfo(x, z, g).bad) continue; rocks.push({ x, z, g, s: 1 + hr() * 3.2, r: hr() * 6.28 }); }
  [...pines, ...broad].forEach(t => { if (t.col) world.createCollider(RAPIER.ColliderDesc.cylinder(2.5, 0.35).setTranslation(t.x, t.g + 2.5, t.z)); });
  rocks.forEach(r => { if (roadInfo(r.x, r.z, r.g).near < 60) world.createCollider(RAPIER.ColliderDesc.ball(r.s * 0.85).setTranslation(r.x, r.g + r.s * 0.2, r.z)); });
  const leafTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const v = 120 + Math.random() * 135 | 0; g.fillStyle = `rgba(${v},${v},${v},.75)`; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 6, 1.2 + Math.random() * 3, Math.random() * 3.14, 0, 6.3); g.fill(); }
    for (let i = 0; i < 380; i++) { g.strokeStyle = 'rgba(30,30,30,.22)'; g.lineWidth = 1; const x = Math.random() * 256, y = Math.random() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 16, y + (Math.random() - .5) * 16); g.stroke(); }
    const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; })();
  // A single crown per conifer, with overlapping branch skirts and shaded undersides.
  function spruceCrown() {
    const pts = [], colors = [], indices = [], sides = 7;
    for (const [tier, [y, radius]] of [[2.1, 2.6], [4.0, 2.1], [5.9, 1.57], [7.55, 1.02]].entries()) {
      const start = pts.length / 3;
      for (let i = 0; i < sides; i++) {
        const a = i * Math.PI * 2 / sides + tier * .49, tip = radius * (.83 + .19 * hash2(i, tier));
        pts.push(Math.cos(a) * tip, y + .5 * hash2(tier + 8, i), Math.sin(a) * tip);
        colors.push(.78, .84, .77);
      }
      pts.push(0, y + 3.05 - tier * .13, 0, 0, y + .49, 0);
      colors.push(1, 1, .93, .38, .48, .4);
      for (let i = 0; i < sides; i++) {
        const a = start + i, b = start + (i + 1) % sides;
        indices.push(b, a, start + sides, a, b, start + sides + 1);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    return geometry;
  }
  const blooms=[], bloomColors=[];
  for(let i=0;i<bushes.length;i+=4){
    const b=bushes[i];for(let j=0;j<9;j++){
      const a=j*2.4+i*.71,r=.8+.24*j,x=b.x+r*Math.cos(a),z=b.z+r*Math.sin(a),y=terrainMesh(x,z);
      if(roadInfo(x,z,y).bad)continue;
      blooms.push(M4(x,y+.21,z,.12,.09,.12,a));bloomColors.push([0xf4d56b,0xbbb2f3,0xe6e2c6][i%3]);
    }
  }
  if(blooms.length)inst(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.87}),blooms,bloomColors,false);
  const gcol = () => new T.Color().setHSL(.31 + hr() * .055, .24 + hr() * .12, .12 + hr() * .09);
  if (pines.length) {
    inst(new T.CylinderGeometry(.22, .34, 3.5, 6), new T.MeshStandardMaterial({ color: 0x594939, roughness: 1 }), pines.map(t => M4(t.x, t.g + 1.75 * t.s, t.z, t.s, t.s, t.s)), null);
    inst(spruceCrown(), windGrass(new T.MeshStandardMaterial({ roughness: .96, flatShading: true, vertexColors: true })), pines.map(t => M4(t.x, t.g, t.z, t.s, t.s, t.s, t.r)), pines.map(gcol));
  }
  if (broad.length) {
    inst(new T.CylinderGeometry(.22, .32, 4, 6), new T.MeshStandardMaterial({ color: 0x5b493e, roughness: 1 }), broad.map(t => M4(t.x, t.g + 2 * t.s, t.z, t.s, t.s, t.s)), null);
    const crown = new T.IcosahedronGeometry(2.6, 1), vertices = crown.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), y = vertices.getY(i), z = vertices.getZ(i);
      const bulge = .84 + .30 * vnoise(x * .8 + y, z * 1.1 - y);
      vertices.setXYZ(i, x * bulge + .22 * y, y * bulge, z * bulge);
    }
    crown.computeVertexNormals();
    inst(crown, windGrass(new T.MeshStandardMaterial({ roughness: .94, map: leafTex })), broad.map(t => M4(t.x, t.g + 5.1 * t.s, t.z, t.s * 1.14, t.s * (.92 + (t.r % 1) * .3), t.s, t.r)), broad.map(t => new T.Color().setHSL(.205 + .1 * vnoise(t.x / 240, t.z / 240), .32, .19 + hr() * .11)));
  }
  if (bushes.length) inst(new T.IcosahedronGeometry(0.9, 0), new T.MeshStandardMaterial({ roughness: 1, flatShading: true, map: leafTex }), bushes.map(b => M4(b.x, b.g + 0.35 * b.s, b.z, b.s * 1.3, b.s * 0.8, b.s * 1.3)), bushes.map(() => new T.Color().setHSL(0.24 + hr() * 0.08, 0.4, 0.2 + hr() * 0.1)));
  if (rocks.length) inst(new T.DodecahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: 0x77716a, roughness: 1, flatShading: true }), rocks.map(r => M4(r.x, r.g + r.s * 0.2, r.z, r.s, r.s * 0.75, r.s * 1.1, r.r)), null);
  if (tufts.length) {
    const positions = [], colors = [], indices = [], bladesPerTuft = 8, segments = 2;
    for (let blade = 0; blade < bladesPerTuft; blade++) {
      const angle = blade * Math.PI * 2 / bladesPerTuft + hr() * 0.35, height = 0.48 + hr() * 0.52;
      const lean = 0.08 + hr() * 0.16, width = 0.055 + hr() * 0.035, start = positions.length / 3, hueShift = hr() * 0.08;
      for (let segment = 0; segment <= segments; segment++) {
        const t = segment / segments, bend = t * t, cx = Math.sin(angle) * lean * bend, cz = Math.cos(angle) * lean * bend;
        const w = width * (1 - t) + 0.003, tx = Math.cos(angle) * w, tz = -Math.sin(angle) * w;
        positions.push(cx - tx, height * t, cz - tz, cx + tx, height * t, cz + tz);
        const shade = 0.42 + t * 0.58, green = 0.25 + t * 0.37 + hueShift;
        colors.push(0.09 * shade, green, 0.028 * shade, 0.09 * shade, green, 0.028 * shade);
      }
      for (let segment = 0; segment < segments; segment++) {
        const a = start + segment * 2, b = a + 2;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const blades = new T.BufferGeometry();
    blades.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    blades.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    blades.setIndex(indices); blades.computeVertexNormals();
    const grassMat = windGrass(new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 1 }));
    inst(blades, grassMat, tufts.map(t => M4(t.x, t.g - 0.035, t.z, t.s, t.s, t.s, t.r)), tufts.map(t => t.tint), false);
  }

  // Shingle banks, marram tussocks and offshore markers follow the rendered waterline.
  {
    const random = mb(31908), grass = [], shingle = [], stoneTints = [];
    const buoyProfile = [[0,-.4],[.82,-.38],[1.05,.25],[.82,.79],[.28,1.02],[.16,2.3],[.4,2.36],[.4,2.55],[.1,2.86],[0,2.86]];
    const buoyGeo = new T.LatheGeometry(buoyProfile.map(([r,h]) => new T.Vector2(r,h)), 10);
    const buoyPaint = [0xb94c3b,0x437b65].map(color => new T.MeshStandardMaterial({ color, roughness: .56, metalness: .2 }));
    const coastCells = 120;
    for (let n = 0; n < coastCells * coastCells; n++) {
      const cell = n * 127 % (coastCells * coastCells);
      const x = -TERRAIN_HALF + (cell % coastCells + random()) * 50;
      const z = -TERRAIN_HALF + (Math.floor(cell / coastCells) + random()) * 50;
      if (Math.max(Math.abs(x), Math.abs(z)) < 900 || inPad(x, z, 1.2)) continue;
      const y = terrainMesh(x, z);
      if (y < -6 && y > -10 && channelBuoys.length < 16) {
        if (Math.max(terrainMesh(x+90,z), terrainMesh(x-90,z), terrainMesh(x,z+90), terrainMesh(x,z-90)) < -.5 || roadInfo(x,z,y).bad) continue;
        if (channelBuoys.some(b => Math.hypot(x-b.position.x,z-b.position.z) < 350)) continue;
        const buoy = new T.Mesh(buoyGeo, buoyPaint[channelBuoys.length % 2]);
        buoy.position.set(x,sea.position.y,z); scene.add(buoy); channelBuoys.push(buoy);
      }
      const shoreRoad = roadInfo(x,z,y);
      if (y < -1.3 || y > 2.6 || shoreRoad.bad || shoreRoad.near < 24 || houseNear(x,z)) continue;
      if (Math.min(terrainMesh(x+45,z), terrainMesh(x-45,z), terrainMesh(x,z+45), terrainMesh(x,z-45)) > -2) continue;
      for (let j=0; j<8; j++) {
        const gx = x + (random()-.5)*19, gz = z + (random()-.5)*12, gy = terrainMesh(gx,gz), s = .6+random()*.95;
        const road = roadInfo(gx,gz,gy);
        if (gy < -1.4 || gy > 3 || road.bad || road.near < 24) continue;
        if (gy > -.25) {
          if (grass.length < 900) grass.push(M4(gx,gy-.04,gz,s,s,s,random()*6.28));
        } else if (shingle.length < 500) {
          shingle.push(M4(gx,gy+.02,gz,s*.72,s*.26,s,random()*6.28));
          stoneTints.push([0x88817a,0x757e7c,0xb1a393,0x8c9185][random()*4|0]);
        }
      }
    }
    if (grass.length) {
      const blades = [], shade = [];
      for (let i=0; i<20; i++) {
        const angle = i*2.4, spread = .25+random()*.54, h = .4+random()*.6;
        const dx = Math.sin(angle), dz = Math.cos(angle), bx = dx * spread * .42, bz = dz * spread * .42;
        blades.push(bx-dz*.065,0,bz+dx*.065,bx+dz*.065,0,bz-dx*.065,dx*spread,h,dz*spread);
        shade.push(.22,.24,.10, .29,.30,.13, .70,.60,.32);
      }
      const clump = new T.BufferGeometry();
      clump.setAttribute('position',new T.Float32BufferAttribute(blades,3)); clump.setAttribute('color',new T.Float32BufferAttribute(shade,3)); clump.computeVertexNormals();
      inst(clump,windGrass(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1})),grass,null,false);
    }
    if (shingle.length) inst(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.9}),shingle,stoneTints,false);
  }

  // ---------- drive-in buildings just south of the city: open doors, solid walls, real interiors you can drive into ----------
  const mkMat = (c, r = 0.85, m = 0) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), lightM = new T.MeshBasicMaterial({ color: 0xfff1cf });
  const label = (txt, w, h, bg, fg) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.fillStyle = fg; g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 70); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t })); };
  const lamps = [], cols = [];
  function hall(cx, doorZ, w, d, h, doorW, doorH, kind, wallColor, name) {
    const cz = doorZ + d / 2, t = 0.6, m = mkMat(wallColor, 0.9), y0 = 0.2;
    const box = (x, y, z, sx, sy, sz, mat) => { const b = solid(new T.BoxGeometry(sx, sy, sz), mat || m, x, y, z); fixedBox(x, y, z, sx / 2, sy / 2, sz / 2); return b; };
    box(cx, 0.09, cz, w + 2, 0.2, d + 2, mkMat(0x6f7073, 0.95)); // floor slab
    box(cx, y0 + h / 2, cz + d / 2 - t / 2, w, h, t); box(cx - w / 2 + t / 2, y0 + h / 2, cz, t, h, d); box(cx + w / 2 - t / 2, y0 + h / 2, cz, t, h, d);
    const side = (w - doorW) / 2, glass = kind === 'showroom' ? new T.MeshStandardMaterial({ color: 0x9fd0e8, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.35 }) : m;
    box(cx - doorW / 2 - side / 2, y0 + h / 2, doorZ + t / 2, side, h, t, glass); box(cx + doorW / 2 + side / 2, y0 + h / 2, doorZ + t / 2, side, h, t, glass);
    box(cx, y0 + doorH + (h - doorH) / 2, doorZ + t / 2, doorW, h - doorH, t); box(cx, y0 + h + 0.3, cz, w + 1.2, 0.6, d + 1.2, mkMat(0x555a60, 0.8, 0.3));
    const sign = label(name, Math.min(doorW, 18), 3.2, '#101418', '#ffd02b'); sign.position.set(cx, y0 + doorH + 1.5, doorZ - 0.05); sign.rotation.y = Math.PI; scene.add(sign);
    // apron from the city road end (z = 800) to the door
    const ap = doorZ - 800 + 1; box(cx, 0.09, 800 + ap / 2 - 1, doorW + 10, 0.2, ap, mkMat(0x4a4b4e, 0.95));
    for (let x = -w / 2 + 6; x < w / 2 - 3; x += 9) for (let z = 6; z < d - 3; z += 10) lamps.push(M4(cx + x, y0 + h - 0.3, doorZ + z, 1, 1, 1));
    if (kind === 'garage') { for (let x = -w / 2 + 8; x < w / 2 - 4; x += 12) for (let z = 8; z < d - 6; z += 12) { cols.push(M4(cx + x, y0 + h / 2, doorZ + z)); world.createCollider(RAPIER.ColliderDesc.cylinder(h / 2, 0.5).setTranslation(cx + x, y0 + h / 2, doorZ + z)); } }
    if (kind === 'warehouse') { for (const sx of [-1, 1]) for (let z = 8; z < d - 6; z += 8) box(cx + sx * (w / 2 - 3), y0 + 1.6, doorZ + z, 2.2, 3.2, 5, mkMat(0xb7793b, 0.8)); }
    if (kind === 'showroom') { for (const sx of [-1, 0, 1]) { const pd = solid(new T.CylinderGeometry(4.2, 4.2, 0.5, 24), mkMat(0xdfe3e8, 0.3, 0.2), cx + sx * 12, y0 + 0.25, doorZ + d * 0.55); world.createCollider(RAPIER.ColliderDesc.cylinder(0.25, 4.2).setTranslation(cx + sx * 12, y0 + 0.25, doorZ + d * 0.55)); } }
  }
  hall(-200, 835, 44, 34, 11, 16, 6.5, 'warehouse', 0x8a8f96, 'CITY LOGISTICS');
  hall(200, 835, 48, 34, 9, 20, 5.5, 'showroom', 0xc7ccd2, 'CITY MOTORS SHOWROOM');
  hall(-440, 835, 60, 44, 6.2, 18, 4.6, 'garage', 0x7a7d83, 'PARKING HALL');
  hall(440, 835, 52, 36, 12, 22, 7.5, 'warehouse', 0x6f8aa5, 'RACE WORKSHOP');
  if (lamps.length) inst(new T.BoxGeometry(5, 0.18, 0.7), lightM, lamps, null, false);
  if (cols.length) inst(new T.CylinderGeometry(0.5, 0.5, 6.2, 12), mkMat(0xa8aaad, 0.8), cols, null);
  // ---------- road signs (curve warnings, speed limits) + boulevard / mountain streetlights ----------
  { const warn = [], spd = [], pole = [], lp = [], lh = [], qa = new T.Quaternion(), qb = new T.Quaternion(), vz = new T.Vector3(0, 0, 1), vy = new T.Vector3(0, 1, 0), vs = new T.Vector3(1, 1, 1);
    const plate = (arr, x, y, z, yaw, rz) => arr.push(new T.Matrix4().compose(new T.Vector3(x, y, z), qa.setFromAxisAngle(vy, yaw).multiply(qb.setFromAxisAngle(vz, rz)), vs));
    const onOther = (self, x, z) => { for (const r2 of ROAD_NETWORK) if (r2 !== self) for (const p of r2.centers) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (r2.width / 2 + 3) ** 2) return true; return false; };
    const spot = (rd, i, hw, pref) => { const b = rd.centers[i], sd = rd.sides[i]; for (const sg of [pref, -pref]) { const x = b.x + sd.x * sg * (hw + 2.4), z = b.z + sd.z * sg * (hw + 2.4), g = hlG(x, z); if (b.y - g < 1.2 && !nearJ(x, z) && !inGridStrip(x, z) && !onOther(rd, x, z)) return { x, z, g, sg, sd }; } return null; };
    for (const rd of ROAD_NETWORK) { if (!/^(hill-|hwy-|mtn-|apt-|city-boulevard)/.test(rd.id)) continue; const c = rd.centers, n = c.length, hw = rd.width / 2, lit = rd.id === 'city-boulevard' || /^(hwy-|mtn-|apt-)/.test(rd.id);
      for (let i = 6; i < n - 6; i += 12) { const a = c[i - 5], b = c[i], d = c[i + 5], dh = Math.atan2(Math.sin(Math.atan2(d.x - b.x, d.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z)), Math.cos(Math.atan2(d.x - b.x, d.z - b.z) - Math.atan2(b.x - a.x, b.z - a.z))), warnSign = Math.abs(dh) > 0.3;
        if (!warnSign && i % 36 !== 6) continue; const s = spot(rd, i, hw, (i / 12 | 0) % 2 ? 1 : -1); if (!s) continue; const top = b.y + 2.8, len = top - s.g + 0.2, yaw = Math.atan2(d.x - a.x, d.z - a.z);
        pole.push(M4(s.x, (top + s.g - 0.2) / 2, s.z, 1, len, 1)); world.createCollider(RAPIER.ColliderDesc.cylinder(len / 2, 0.12).setTranslation(s.x, (top + s.g - 0.2) / 2, s.z));
        if (warnSign) plate(warn, s.x, top - 0.1, s.z, yaw, Math.PI / 4); else plate(spd, s.x, top - 0.3, s.z, yaw, 0); }
      if (lit) for (let i = 4; i < n - 4; i += rd.id === 'city-boulevard' ? 6 : 4) { const s = spot(rd, i, hw, (i / (rd.id === 'city-boulevard' ? 6 : 4) | 0) % 2 ? 1 : -1); if (!s) continue; const b = c[i];
        lp.push(M4(s.x, (b.y + s.g) / 2 + 4.5, s.z, 1, (b.y - s.g + 9) / 9, 1)); lh.push(M4(s.x - s.sd.x * s.sg * 0.9, b.y + 9.1, s.z - s.sd.z * s.sg * 0.9)); poles.push([s.x, s.z, -s.sd.x * s.sg, -s.sd.z * s.sg, b.y]);
        world.createCollider(RAPIER.ColliderDesc.cylinder(4.5, 0.2).setTranslation(s.x, b.y + 4.5, s.z)); } }
    const steel = new T.MeshStandardMaterial({ color: 0x2c3036, metalness: 0.7, roughness: 0.4 });
    if (pole.length) inst(new T.CylinderGeometry(0.06, 0.06, 1, 6), steel, pole, null, false);
    if (warn.length) inst(new T.BoxGeometry(1.05, 1.05, 0.06), new T.MeshStandardMaterial({ color: 0xffc800, roughness: 0.5, emissive: 0x332800 }), warn, null, false);
    if (spd.length) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#d02020'; g.lineWidth = 7; g.beginPath(); g.arc(32, 32, 26, 0, 6.3); g.stroke(); g.fillStyle = '#111'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('60', 32, 34); const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; inst(new T.PlaneGeometry(0.95, 0.95), new T.MeshBasicMaterial({ map: tx, side: T.DoubleSide }), spd, null, false); }
    if (lp.length) { inst(new T.CylinderGeometry(0.075, 0.15, 9, 12), steel, lp, null, false); lampHeads(lh); lampArms(lp, lh); } }
  window.__HILL = { roads: infos.length, houses: lots.length, trees: pines.length + broad.length, bushes: bushes.length, tufts: tufts.length, rocks: rocks.length };
}

/* ===== VIADUCTS + HIGHWAY GANTRIES: built from the real road network, so they follow every highway / mountain road automatically ===== */
try {
  const conc = new T.MeshStandardMaterial({ color: 0xb4b1a9, roughness: 0.92 }), steel = new T.MeshStandardMaterial({ color: 0x8f979f, metalness: 0.6, roughness: 0.45 });
  const eq = new T.Euler(), qq = new T.Quaternion(), pp = new T.Vector3(), ss = new T.Vector3(), mk = (x, y, z, sx, sy, sz, yaw, pitch = 0) => new T.Matrix4().compose(pp.set(x, y, z), qq.setFromEuler(eq.set(pitch, yaw, 0, 'YXZ')), ss.set(sx, sy, sz));
  const girders = [], cols = [], caps = []; let nPier = 0;   // wherever a road runs >3.5 m above the ground (water, valleys, sea): girder under the deck + a pier every ~48 m
  for (const rd of ROAD_NETWORK) {
    if (rd.id.startsWith('city-') || rd.id === 'circuit-loop') continue; const c = rd.centers, W = rd.width;
    for (let k = 0; k < c.length - 1; k++) {
      const a = c[k], b = c[k + 1]; if (a.y - terrainSurf(a.x, a.z) < 3.5 || b.y - terrainSurf(b.x, b.z) < 3.5) continue;
      const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, hl = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, hl);
      girders.push(mk((a.x + b.x) / 2, (a.y + b.y) / 2 - 0.5, (a.z + b.z) / 2, W + 1.2, 0.8, Math.hypot(hl, dy) + 0.3, yaw, pitch));
      if (k % 3 === 0 && nPier < 300) { nPier++; const y0 = terrainSurf(a.x, a.z), top = a.y - 0.95, h = top - y0; cols.push(mk(a.x, y0 + h / 2, a.z, 1.1, h, 1.1, yaw)); caps.push(mk(a.x, top - 0.55, a.z, W * 0.72, 1.1, 1.8, yaw)); fixedBox(a.x, y0 + h / 2, a.z, 1.1, h / 2, 1.1); }
    }
  }
  if (girders.length) { inst(new T.BoxGeometry(1, 1, 1), conc, girders, null); inst(new T.CylinderGeometry(1, 1.12, 1, 10), conc, cols, null); inst(new T.BoxGeometry(1, 1, 1), conc, caps, null); }
  const LAB = ['DOWNTOWN', 'AIRPORT', 'HARBOR', 'STADIUM', 'CIRCUIT', 'MOUNTAINS'], posts = [], beams = [], signM = LAB.map(() => []);
  const signMats = LAB.map(n => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#0d6b3a'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#fff'; g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 256, 50); g.font = 'bold 34px sans-serif'; g.fillText('\u2191  ' + (2 + (n.length * 7) % 11) + ' KM', 256, 98);
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; return new T.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.6 }); });
  let gi = 0;   // overhead sign gantries on the highways (max 12), skipped inside cuttings and tunnels
  for (const rd of ROAD_NETWORK) {
    if (!rd.id.startsWith('hwy-') || rd.length < 300) continue; const c = rd.centers, W = rd.width, n = c.length, step = Math.max(8, Math.round(600 / (rd.length / (n - 1))));
    for (let k = Math.round(n * 0.12); k < n * 0.88 && gi < 12; k += step) {
      const a = c[Math.max(0, k - 1)], b = c[Math.min(n - 1, k + 1)], m = c[k], yaw = Math.atan2(b.x - a.x, b.z - a.z), tx = Math.sin(yaw), tz = Math.cos(yaw), sx = tz, sz = -tx, off = W / 2 + 1.7;
      if (terrainSurf(m.x + sx * (off + 2), m.z + sz * (off + 2)) > m.y + 2.5 || terrainSurf(m.x - sx * (off + 2), m.z - sz * (off + 2)) > m.y + 2.5) continue;
      for (const sd of [-1, 1]) { const px = m.x + sx * off * sd, pz = m.z + sz * off * sd, y0 = Math.min(m.y - 1, terrainSurf(px, pz)), h = m.y + 7.2 - y0; posts.push(mk(px, y0 + h / 2, pz, 0.5, h, 0.5, yaw)); fixedBox(px, y0 + h / 2, pz, 0.3, h / 2, 0.3); }
      beams.push(mk(m.x, m.y + 6.9, m.z, W + 4.2, 0.6, 0.5, yaw));
      for (const f of [-1, 1]) signM[gi % LAB.length].push(mk(m.x + tx * 0.3 * f, m.y + 5.2, m.z + tz * 0.3 * f, 1, 1, 1, yaw + (f > 0 ? 0 : Math.PI)));   // one panel per travel direction
      gi++;
    }
  }
  if (posts.length) { inst(new T.BoxGeometry(1, 1, 1), steel, posts, null); inst(new T.BoxGeometry(1, 1, 1), steel, beams, null); const pg = new T.PlaneGeometry(11, 2.75); signM.forEach((ms, i) => ms.length && inst(pg, signMats[i], ms, null, false)); }
} catch (e) { console.warn('viaduct/gantry setup skipped', e); }

