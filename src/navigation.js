/* ===== v3.8: AUDI WHEELS + ROUND NAVIGATION MINIMAP + WORLD LOCATION NAMES ===== */
(() => { // Audi R8 (car 6): proper tyre + rim (barrel, polished lip, twin spokes, hub, lugs)
  const tire0 = wheels.map(w => w.spin.children[0].geometry);
  const tireAudi = new T.LatheGeometry([[.215, -.1], [.235, -.145], [.3, -.152], [.338, -.125], [.352, -.05], [.352, .05], [.338, .125], [.3, .152], [.235, .145], [.215, .1]].map(([r, y]) => new T.Vector2(r, y)), 48).rotateZ(Math.PI / 2);
  const old = buildRims;
  buildRims = function (c) {
    old(c);
    wheels.forEach((w, i) => {
      const tire = w.spin.children[0]; tire.geometry = c.id === 6 ? tireAudi : tire0[i];
      if (c.id !== 6 || $('rimStyle').value !== 'auto') return;
      while (w.rimG.children.length) dropVehicleGeometry(w.rimG.children[0]);
      const s = w.s, dark = new T.MeshStandardMaterial({ color: 0x23262b, metalness: .9, roughness: .34 }), silver = new T.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: .16 });
      const add = (geo, mat, x, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); w.rimG.add(m); return m; };
      add(new T.CylinderGeometry(.238, .238, .26, 40, 1, true).rotateZ(Math.PI / 2), silver, 0);                 // barrel
      add(new T.CylinderGeometry(.246, .246, .022, 40).rotateZ(Math.PI / 2).translate(0, 0, 0), silver, s * .125); // polished outer lip
      add(new T.CylinderGeometry(.228, .228, .012, 40).rotateZ(Math.PI / 2), dark, s * .075);                      // solid face plate (no see-through)
      for (let k = 0; k < 5; k++) for (const sd of [-1, 1]) {                                                       // 5 x twin spokes
        const g = new T.Group(); g.rotation.x = k * Math.PI * 2 / 5 + sd * .13;
        const sp = add(new T.BoxGeometry(.03, .19, .036), dark, s * .098, .135, 0); w.rimG.remove(sp); sp.rotation.z = 0; g.add(sp); w.rimG.add(g);
      }
      add(new T.CylinderGeometry(.062, .062, .05, 24).rotateZ(Math.PI / 2), silver, s * .105);                     // hub
      add(new T.CylinderGeometry(.03, .03, .056, 20).rotateZ(Math.PI / 2), dark, s * .108);                        // centre cap
      for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5; add(new T.CylinderGeometry(.009, .009, .06, 8).rotateZ(Math.PI / 2), silver, s * .11, Math.cos(a) * .042, Math.sin(a) * .042); }
    });
  };
  buildRims(CAR); // re-run for the current car
})();

/* ---------- named locations (shared by minimap + in-world labels) ---------- */
const MM_PLACES = (() => {
  const L = POI.map(p => ({ n: p[0], x: p[1], z: p[2], gl: p[3], col: p[4] }));
  [['CRESCENT QUARTER', 'city-crescent', .62], ['COAST ROAD', 'hwy-sw', .3]].forEach(([n, id, f]) => { const r = roadById.get(id); if (r) { const p = sampleRoad(r, r.length * f, 0); L.push({ n, x: p.x, z: p.z, gl: '\u25CF', col: '#ffffff' }); } });
  DZONES.forEach(z => L.push({ n: z.name, x: z.x, z: z.z, gl: '\u25CF', col: '#ffffff' }));
  return L;
})();

/* ---------- road graph + routing (roads only) ---------- */
const MMG = { nodes: null };
function mmGraph() {
  if (MMG.nodes) return MMG;
  const nodes = [], adj = [], cell = 24, H = new Map(), key = (x, z) => Math.floor(x / cell) * 8192 + Math.floor(z / cell), link = (a, b, w) => { const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) + w; adj[a].push([b, d]); adj[b].push([a, d]); };
  for (const r of ROAD_NETWORK) {
    const c = r.centers; let last = -1, first = -1, acc = 1e9, prev = null;
    for (let i = 0; i < c.length; i++) {
      const p = c[i]; if (prev) acc += Math.hypot(p.x - prev.x, p.z - prev.z); prev = p;
      if (i !== c.length - 1 && acc < 16) continue; acc = 0;
      const id = nodes.length; nodes.push({ x: p.x, z: p.z, r: r.id }); adj.push([]); if (last >= 0) link(last, id, 0); else first = id; last = id;
      const k = key(p.x, p.z); if (!H.has(k)) H.set(k, []); H.get(k).push(id);
    }
    if (r.closed && first >= 0 && last > first) link(last, first, 0);
  }
  for (let i = 0; i < nodes.length; i++) { const n = nodes[i], cx = Math.floor(n.x / cell), cz = Math.floor(n.z / cell);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) for (const j of H.get(a * 8192 + b) || []) if (j > i && nodes[j].r !== n.r && Math.hypot(nodes[j].x - n.x, nodes[j].z - n.z) < 22) link(i, j, 3); }
  Object.assign(MMG, { nodes, adj, H, cell, key }); return MMG;
}
function mmNear(x, z, cells) { const G = mmGraph(), cx = Math.floor(x / G.cell), cz = Math.floor(z / G.cell); let best = -1, bd = 1e18;
  for (let a = cx - cells; a <= cx + cells; a++) for (let b = cz - cells; b <= cz + cells; b++) for (const j of G.H.get(a * 8192 + b) || []) { const d = (G.nodes[j].x - x) ** 2 + (G.nodes[j].z - z) ** 2; if (d < bd) { bd = d; best = j; } } return best; }
function mmRoute(sx, sz, gx, gz) {
  const G = mmGraph(), s = mmNear(sx, sz, 5), e = mmNear(gx, gz, 9); if (s < 0 || e < 0) return null;
  const N = G.nodes, dist = new Float32Array(N.length).fill(1e12), prev = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length), heap = [], hp = (f, id) => { heap.push([f, id]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, hpop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const h = i => Math.hypot(N[i].x - N[e].x, N[i].z - N[e].z); dist[s] = 0; hp(h(s), s);
  while (heap.length) { const [, u] = hpop(); if (done[u]) continue; done[u] = 1; if (u === e) break; for (const [v, w] of G.adj[u]) { const nd = dist[u] + w; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; hp(nd + h(v), v); } } }
  if (prev[e] < 0 && s !== e) return null; const pts = []; for (let u = e; u >= 0; u = prev[u]) pts.push({ x: N[u].x, z: N[u].z }); pts.reverse();
  return [{ x: sx, z: sz }, ...pts, { x: gx, z: gz }];
}

/* ---------- minimap widget ---------- */
const MM = { open: true, min: false, follow: true, zoom: 0.3, cx: 0, cz: 0, marks: [], route: null, routeT: 0, atlas: null, size: innerWidth < 650 ? 150 : 236, ui: false, T: null, big: false, sv: null, fail: false };
const MM_E = LAND.EXT, MM_A = 4096;
function mmBake() {
  if (MM.atlas || MM.fail || !mapImage.complete || !mapImage.naturalWidth) return;
  let AS = MM_A, cv, g; for (; AS >= 1024; AS >>= 1) { cv = document.createElement('canvas'); cv.width = cv.height = AS; g = cv.getContext('2d'); if (g) break; } if (!g) { MM.fail = true; return; } const k = AS / (2 * MM_E), pr = (x, z) => [(x + MM_E) * k, (z + MM_E) * k];
  g.fillStyle = '#0d2236'; g.fillRect(0, 0, MM_A, MM_A); drawLand(g, pr);
  const topo = MM.topo = document.createElement('canvas'); topo.width = topo.height = 2048; drawContours(topo.getContext('2d'), (x, z) => [(x + MM_E) * topo.width / (2 * MM_E), (z + MM_E) * topo.height / (2 * MM_E)]); drawTopo(g, pr);
  drawDistricts(g, pr); drawRoadData(g, pr, k * 1.4, true); MM.atlas = cv; MM.k = k;
}
function mmUI() {
  MM.ui = true; const st = document.createElement('style');
  st.textContent = `#map{display:none!important}#mmw{position:absolute;pointer-events:auto;user-select:none;touch-action:none;font:700 11px system-ui,sans-serif;color:#fff}
#mmbar{display:flex;justify-content:space-between;align-items:center;margin:0 18px 5px;padding:3px 8px;border-radius:14px;background:rgba(10,14,22,.78);backdrop-filter:blur(6px);letter-spacing:.14em}
#mmbar button,#mmtools button,#mmDot{cursor:pointer;border:0;color:#fff;background:rgba(255,255,255,.14);border-radius:50%;width:22px;height:22px;font:700 13px/22px system-ui;padding:0;margin-left:4px}
#mmbar button:hover,#mmtools button:hover,#mmDot:hover{background:rgba(255,255,255,.3)}
#mmring{position:relative;border-radius:50%;overflow:hidden;transform:translateZ(0);border:4px solid rgba(255,255,255,.92);box-shadow:0 6px 26px #000a,0 0 0 2px rgba(20,30,50,.6) inset;background:#0b1b2c}
#mmc{display:block;cursor:grab;touch-action:none;border-radius:50%}#mmc.pan{cursor:grabbing}
#mmtools{display:flex;justify-content:center;align-items:center;gap:2px;margin-top:6px}#mmtools button{width:26px;height:26px;font-size:15px;line-height:26px}
#mmInfo{text-align:center;margin-top:5px;text-shadow:0 1px 4px #000,0 0 8px #000;letter-spacing:.08em;font-size:12px}
#mmInfo{max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:10px}
#mmDot{position:fixed;left:20px;bottom:20px;width:56px;height:56px;border:3px solid #fff;background:rgba(10,14,22,.85);border-radius:50%;box-shadow:0 4px 16px #000a;cursor:pointer;pointer-events:auto;overflow:hidden;z-index:11}#mmMini{display:block;width:56px;height:56px}
#wl{position:fixed;inset:0;pointer-events:none;z-index:4;overflow:hidden}#wl div{position:absolute;white-space:nowrap;color:#fff;font:800 15px/1 system-ui,'Segoe UI',sans-serif;letter-spacing:.1em;text-transform:uppercase;text-shadow:0 0 3px #000,0 1px 4px #000,0 0 12px #000c;transform:translate(-50%,-100%);display:none}
#wl div::after{content:'';display:block;width:2px;height:14px;background:#fff;margin:3px auto 0;box-shadow:0 0 4px #000}`;
  document.head.appendChild(st);
  const w = document.createElement('div'); w.id = 'mmw'; const S = MM.size;
  w.innerHTML = `<div id="mmbar" style="width:${S - 36}px"><span id="mmgrip">\u283F MAP</span><span><button id="mmMin" tabindex="-1" title="Minimize">\u2013</button><button id="mmX" tabindex="-1" title="Close (K)">\u00D7</button></span></div><div id="mmring" style="width:${S}px;height:${S}px"><canvas id="mmc"></canvas></div><div id="mmtools"><button id="mmP" tabindex="-1" title="Zoom in">+</button><button id="mmM" tabindex="-1" title="Zoom out">\u2212</button><button id="mmW" tabindex="-1" title="Whole map (O)">\u25A3</button><button id="mmC" tabindex="-1" title="Follow car">\u25CE</button><button id="mmK" tabindex="-1" title="Clear marks">\u2715</button></div><div id="mmInfo"></div><button id="mmDot" tabindex="-1" title="Open map"><canvas id="mmMini" width="56" height="56"></canvas></button>`;
  $('hud').appendChild(w); MM.w = w; w.style.left = '20px'; w.style.bottom = '20px'; w.style.top = 'auto';
  const cv = MM.cv = $('mmc'), dpr = Math.min(2, devicePixelRatio || 1); cv.width = cv.height = S * dpr; cv.style.width = cv.style.height = S + 'px'; MM.g = cv.getContext('2d'); MM.dpr = dpr; MM.mini = $('mmMini').getContext('2d');
  const bt = (id, f) => { $(id).addEventListener('click', e => { e.stopPropagation(); f(); e.target.blur(); }); };
  bt('mmMin', () => { MM.min = true; MM.open = false; }); bt('mmDot', () => { if (MM.open) { MM.min = true; MM.open = false; } else { MM.min = false; MM.open = true; mmWhole(); } }); bt('mmX', () => { MM.open = false; });
  bt('mmP', () => { MM.zoom = Math.min(.9, MM.zoom * 1.3); }); bt('mmM', () => { MM.zoom = Math.max(mmZlo(), MM.zoom / 1.3); }); bt('mmW', () => mmWhole());
  bt('mmC', () => { if (MM.big) mmWhole(false); MM.follow = true; }); bt('mmK', () => { MM.marks = []; MM.route = null; });
  w.addEventListener('pointerdown', e => e.stopPropagation());
  let pd = null; cv.addEventListener('pointerdown', e => { pd = { x: e.clientX, y: e.clientY, mv: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!pd) return; const dx = e.clientX - pd.x, dy = e.clientY - pd.y;
    if (!pd.mv && Math.hypot(dx, dy) > 5) { pd.mv = true; if (MM.follow) { MM.follow = false; MM.cx = MM.T.Cx; MM.cz = MM.T.Cz; } cv.classList.add('pan'); }
    if (pd.mv) { MM.cx -= dx / MM.T.s; MM.cz -= dy / MM.T.s; pd.x = e.clientX; pd.y = e.clientY; } });
  cv.addEventListener('pointerup', e => { cv.classList.remove('pan'); if (pd && !pd.mv) { const r = cv.getBoundingClientRect(), X = e.clientX - r.left, Y = e.clientY - r.top, p = mmWorld(X, Y);
      const hit = MM.marks.findIndex(m => { const q = mmProj(m.x, m.z); return Math.hypot(q[0] - X, q[1] - Y) < 12; });
      if (hit >= 0) MM.marks.splice(hit, 1); else MM.marks.push({ x: p[0], z: p[1] }); MM.routeT = 0; if (!MM.marks.length) MM.route = null; } pd = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); MM.zoom = Math.max(mmZlo(), Math.min(.9, MM.zoom * Math.exp(-e.deltaY * .0012))); }, { passive: false });
  addEventListener('keydown', e => { if (e.code === 'KeyO' && !e.repeat && !inMenu) { MM.open = true; MM.min = false; mmWhole(); } if (e.code === 'KeyK' && !e.repeat && !inMenu) { if (MM.min) MM.min = false; else MM.open = !MM.open; } });
  const h = $('help'); if (h) h.insertAdjacentHTML('beforeend', '<br><kbd>K</kbd> minimap &nbsp; <kbd>O</kbd> whole map &nbsp; tap map = mark + route, drag = pan, wheel = zoom');
  const wl = document.createElement('div'); wl.id = 'wl'; document.body.appendChild(wl); MM.wl = MM_PLACES.map(p => { const d = document.createElement('div'); d.textContent = p.n; wl.appendChild(d); return d; });
}
const mmProj = (x, z) => { const t = MM.T, dx = x - t.Cx, dz = z - t.Cz; return [t.c0 + (-t.cy * dx + t.sy * dz) * t.s, t.c0 + (-t.sy * dx - t.cy * dz) * t.s]; };
const mmWorld = (X, Y) => { const t = MM.T, u = (X - t.c0) / t.s, v = (Y - t.c0) / t.s; return [t.Cx - t.cy * u - t.sy * v, t.Cz + t.sy * u - t.cy * v]; };

/* v3.9: whole-map view helpers */
function mmBounds() {
  if (MM.B) return MM.B; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const f = (x, z) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; };
  for (const r of ROAD_NETWORK) for (const p of r.centers) f(p.x, p.z); MM_PLACES.forEach(p => f(p.x, p.z));
  if (x0 > x1) { x0 = z0 = -MM_E; x1 = z1 = MM_E; }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; let r = 0; const g = (x, z) => { const d = Math.hypot(x - cx, z - cz); if (d > r) r = d; };
  for (const q of ROAD_NETWORK) for (const p of q.centers) g(p.x, p.z); MM_PLACES.forEach(p => g(p.x, p.z));
  return MM.B = { cx, cz, r: r * 1.1 + 90 };
}
const mmZmin = () => (MM.size / 2 - 6) / mmBounds().r, mmZlo = () => Math.min(.07, mmZmin());
function mmResize(S) { MM.size = S; const cv = MM.cv; cv.width = cv.height = S * MM.dpr; cv.style.width = cv.style.height = S + 'px'; $('mmring').style.width = $('mmring').style.height = S + 'px'; $('mmbar').style.width = (S - 36) + 'px'; MM.rk = null; }
function mmWhole(on) {
  if (on === undefined) on = !MM.big; if (on === MM.big || !MM.ui) return; const w = MM.w;
  if (on) { MM.sv = { size: MM.size, zoom: MM.zoom, follow: MM.follow, l: w.offsetLeft, t: w.offsetTop };
    const S = Math.round(Math.max(MM.size, Math.min(560, innerHeight - 170, innerWidth - 40))); MM.big = true; mmResize(S);
    const B = mmBounds(); MM.follow = false; MM.cx = B.cx; MM.cz = B.cz; MM.zoom = mmZmin(); w.style.right = 'auto'; w.style.bottom = 'auto'; w.style.left = Math.max(8, innerWidth - S - 24) + 'px'; w.style.top = '10px'; }
  else { const v = MM.sv; MM.big = false; mmResize(v.size); MM.zoom = v.zoom; MM.follow = v.follow; w.style.left = innerWidth < 650 ? 'auto' : v.l + 'px'; w.style.right = innerWidth < 650 ? '10px' : 'auto'; w.style.top = innerWidth < 650 ? '82px' : v.t + 'px'; w.style.bottom = 'auto'; }
}
function NEWMM() { try { NEWMM_(); } catch (e) { if (!MM.err) { MM.err = 1; console.warn('minimap', e); } } }
function NEWMM_() {
  if (!MM.ui) mmUI();
  const show = !inMenu && !LS.hudHide, w = MM.w;
  if (!MM.big) { const mobile = innerWidth < 650; w.style.left = mobile ? 'auto' : '20px'; w.style.right = mobile ? '10px' : 'auto'; w.style.top = mobile ? '82px' : 'auto'; w.style.bottom = mobile ? 'auto' : '20px'; }
  w.style.display = show && LS.mapShow ? 'block' : 'none';
  const lab = show; MM.wl.forEach(d => { if (!lab) d.style.display = 'none'; });
  if (!show) return;
  const t = body.translation(), vv = Math.hypot(body.linvel().x, body.linvel().z), fw = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
  /* in-world white bold location names */
  { const v = new T.Vector3(), W = innerWidth, Hh = innerHeight; MM_PLACES.forEach((p, i) => { const d = MM.wl[i], dist = Math.hypot(p.x - t.x, p.z - t.z);
      v.set(p.x, Math.max(terrainHeight(p.x, p.z), t.y - 6) + 26, p.z).project(camera);
      if (dist > 600 || dist < 25 || v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) { d.style.display = 'none'; return; }
      d.style.display = 'block'; d.style.left = ((v.x + 1) / 2 * W) + 'px'; d.style.top = ((1 - v.y) / 2 * Hh) + 'px'; d.style.fontSize = Math.max(11, Math.min(19, 21 - dist / 170)) + 'px'; d.style.opacity = Math.max(.55, Math.min(1, 1.5 - dist / 2200)); }); }
  /* small follow-compass button fixed bottom-left; tap opens the full minimap */
  { const mg = MM.mini, m = 56, c = m / 2; mg.clearRect(0, 0, m, m); mg.fillStyle = '#0b1b2c'; mg.beginPath(); mg.arc(c, c, c - 2, 0, 6.2832); mg.fill(); mg.strokeStyle = '#ffffff22'; mg.lineWidth = 2; mg.stroke(); const fa = Math.atan2(fw.x, fw.z); mg.save(); mg.translate(c, c); mg.rotate(fa); mg.fillStyle = '#ff3b47'; mg.beginPath(); mg.moveTo(0, -9); mg.lineTo(6, 6); mg.lineTo(2, 2); mg.lineTo(-6, 6); mg.closePath(); mg.fill(); mg.strokeStyle = '#fff'; mg.lineWidth = 1.6; mg.stroke(); mg.restore(); mg.fillStyle = '#fff'; mg.beginPath(); mg.arc(c, c, 4, 0, 6.2832); mg.fill(); }
  if (!LS.mapShow)return;
  if(!MM.open){$('mmDot').style.display='block';for(const id of ['mmbar','mmring','mmtools','mmInfo'])$(id).style.display='none';return;}
  const dot = $('mmDot'), full = !MM.min; $('mmbar').style.display = $('mmring').style.display = $('mmtools').style.display = $('mmInfo').style.display = full ? '' : 'none'; dot.style.display = full ? 'none' : 'block'; if (!full) return;
  mmBake(); const S = MM.size, g = MM.g, Yw = Math.atan2(fw.x, fw.z), hd = MM.follow ? Yw : Math.PI, sy = Math.sin(hd), cy = Math.cos(hd), s = MM.zoom * (MM.follow ? 1 - Math.min(.3, vv * .005) : 1);
  const Cx = MM.follow ? t.x : MM.cx, Cz = MM.follow ? t.z : MM.cz; MM.T = { Cx, Cz, s, sy, cy, c0: S / 2 };
  /* routing */
  if (MM.marks.length) { const dest = MM.marks[MM.marks.length - 1], now = performance.now();
    if (Math.hypot(dest.x - t.x, dest.z - t.z) < 22) { MM.marks.pop(); MM.route = null; MM.routeT = 0; }
    else if (now - MM.routeT > 1800) { MM.routeT = now; let off = true; if (MM.route) for (let i = 0; i < MM.route.length; i += 2) if (Math.hypot(MM.route[i].x - t.x, MM.route[i].z - t.z) < 35) { off = false; break; }
      if (off || MM.routeDest !== dest) { MM.route = mmRoute(t.x, t.z, dest.x, dest.z); MM.routeDest = dest; } else if (MM.route) { let bi = 0, bd = 1e18; MM.route.forEach((p, i) => { const d = (p.x - t.x) ** 2 + (p.z - t.z) ** 2; if (d < bd) { bd = d; bi = i; } }); MM.route = [{ x: t.x, z: t.z }, ...MM.route.slice(bi + 1)]; } } }
  g.setTransform(MM.dpr, 0, 0, MM.dpr, 0, 0); g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 6.2832); g.clip(); g.fillStyle = '#0b1b2c'; g.fillRect(0, 0, S, S);
  if (MM.atlas) { g.save(); g.transform(-cy * s, -sy * s, sy * s, -cy * s, S / 2 + (cy * Cx - sy * Cz) * s, S / 2 + (sy * Cx + cy * Cz) * s); g.translate(-MM_E, -MM_E); g.scale(1 / MM.k, 1 / MM.k); g.drawImage(MM.atlas, 0, 0); g.restore(); }
  if (s < .12) { const key = [S, MM.dpr, Cx | 0, Cz | 0, s.toFixed(4), hd.toFixed(2)].join(); if (MM.rk !== key) { MM.rk = key; const rc = MM.rc || (MM.rc = document.createElement('canvas')); rc.width = rc.height = S * MM.dpr; const rg = rc.getContext('2d'); rg.setTransform(MM.dpr, 0, 0, MM.dpr, 0, 0); drawRoadData(rg, mmProj, .16, false); } g.drawImage(MM.rc, 0, 0, S, S); }
  g.fillStyle = '#ffb347'; if (s > .15) cars.forEach(c => { if(c.parked||c.wreck)return; const [x, y] = mmProj(c.x, c.z); if (x > -4 && y > -4 && x < S + 4 && y < S + 4) g.fillRect(x - 1.5, y - 1.5, 3, 3); });
  /* route: white casing + blue line + direction chevrons, drawn along the roads */
  let remain = 0;
  if (MM.route && MM.route.length > 1) { const P = MM.route.map(p => mmProj(p.x, p.z)); g.lineCap = g.lineJoin = 'round';
    for (const [lw, col] of [[8, '#fff'], [5, '#2f7bff']]) { g.lineWidth = lw; g.strokeStyle = col; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
    let acc = 0; g.fillStyle = '#fff'; for (let i = 1; i < P.length; i++) { const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], L = Math.hypot(dx, dy); remain += Math.hypot(MM.route[i].x - MM.route[i - 1].x, MM.route[i].z - MM.route[i - 1].z); acc += L; if (acc > 30 && L > 3) { acc = 0; const a = Math.atan2(dy, dx), mx = (P[i][0] + P[i - 1][0]) / 2, my = (P[i][1] + P[i - 1][1]) / 2; g.save(); g.translate(mx, my); g.rotate(a); g.beginPath(); g.moveTo(3.5, 0); g.lineTo(-2.5, -3); g.lineTo(-1, 0); g.lineTo(-2.5, 3); g.fill(); g.restore(); } } }
  /* named places: badge + white bold name */
  const R = S / 2; g.textAlign = 'center'; MM_PLACES.forEach(p => { const [x, y] = mmProj(p.x, p.z); if (Math.hypot(x - R, y - R) > R - 8) return; badge(g, x, y, p.gl, p.col, 7); if (s < .1 && !MM.big) return; g.font = '800 ' + (s < .1 ? 10 : 11) + 'px system-ui,sans-serif'; g.lineWidth = 3.5; g.strokeStyle = 'rgba(5,8,13,.95)'; g.strokeText(p.n, x, y + 19); g.fillStyle = '#fff'; g.fillText(p.n, x, y + 19); });
  /* marks (pinned at the edge when off-screen) */
  MM.marks.forEach((m, i) => { let [x, y] = mmProj(m.x, m.z); const dx = x - R, dy = y - R, d = Math.hypot(dx, dy), out = d > R - 14; if (out) { x = R + dx / d * (R - 14); y = R + dy / d * (R - 14); }
    g.fillStyle = i === MM.marks.length - 1 ? '#ff3b47' : '#ffb347'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, 6.283); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = '800 9px system-ui'; g.fillText(String(i + 1), x, y + 3.2); });
  if(activeEvent){const gate=activeEvent.point,[x,y]=mmProj(gate.x,gate.z);badge(g,x,y,'G','#ee5f44',9);}
  /* player: heading cone + arrow, so the direction is always clear */
  const [px, py] = mmProj(t.x, t.z), fa = Math.atan2(-sy * fw.x - cy * fw.z, -cy * fw.x + sy * fw.z);
  g.save(); g.translate(px, py); g.rotate(fa); const cr = s < .1 ? 24 : 56, cone = g.createRadialGradient(0, 0, 2, 0, 0, cr); cone.addColorStop(0, 'rgba(70,150,255,.55)'); cone.addColorStop(1, 'rgba(70,150,255,0)'); g.fillStyle = cone; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, cr, -.6, .6); g.fill();
  g.fillStyle = '#ff3b47'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(11, 0); g.lineTo(-7, 7); g.lineTo(-3, 0); g.lineTo(-7, -7); g.closePath(); g.fill(); g.stroke(); g.restore();
  g.fillStyle = 'rgba(10,14,22,.85)'; g.beginPath(); g.arc(R - sy * (R - 13), R + cy * (R - 13), 8, 0, 6.283); g.fill(); g.fillStyle = '#fff'; g.font = '800 10px system-ui'; g.fillText('N', R - sy * (R - 13), R + cy * (R - 13) + 3.5);
  const scaleTarget = 48 / Math.max(s, 0.0001), scaleBase = Math.pow(10, Math.floor(Math.log10(scaleTarget))), scaleStep = [1, 2, 5, 10].find(v => v * scaleBase >= scaleTarget) || 10, scaleMeters = Math.round(scaleStep * scaleBase), scalePixels = scaleMeters * s;
  g.fillStyle = 'rgba(7,12,18,.78)'; g.fillRect(8, S - 34, scalePixels + 20, 25); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(16, S - 15); g.lineTo(16 + scalePixels, S - 15); g.moveTo(16, S - 19); g.lineTo(16, S - 12); g.moveTo(16 + scalePixels, S - 19); g.lineTo(16 + scalePixels, S - 12); g.stroke(); g.fillStyle = '#fff'; g.font = '800 8px monospace'; g.textAlign = 'left'; g.fillText(scaleMeters >= 1000 ? (scaleMeters / 1000) + ' km' : scaleMeters + ' m', 16, S - 22); g.restore();
  /* info line */
  let near = null, nd = 700; MM_PLACES.forEach(p => { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < nd) { nd = d; near = p.n; } });
  const onRoad = nearestRoad(t.x, t.z), roadName = onRoad && onRoad.distance < onRoad.road.width * 2.5 ? (onRoad.road.name || onRoad.road.id.replace(/^(hwy|mtn|city|hill|turn|apt)-/, '').replace(/-/g, ' ')).toUpperCase() : '';
  const nearby = [near ? 'NEAR ' + near : MM.follow ? 'TAP MAP TO ADD A MARK' : 'FREE VIEW \u00B7 \u25CE RECENTER', roadName].filter(Boolean).join(' \u00B7 ');
  $('mmInfo').textContent = MM.route ? 'ROUTE ' + (remain > 950 ? (remain / 1000).toFixed(1) + ' km' : Math.round(remain / 10) * 10 + ' m') : MM.big ? 'WHOLE MAP \u00B7 TAP TO MARK \u00B7 \u25CE BACK' : nearby;
}

/* v3.4 racer in the player's car (any model; hidden only in cockpit view) */
let DRIVER_G = null;
const drvMats = {
  suit: new T.MeshStandardMaterial({ color: 0x20252c, roughness: 0.82 }),
  pants: new T.MeshStandardMaterial({ color: 0x171b21, roughness: 0.88 }),
  accent: new T.MeshStandardMaterial({ color: 0xe52e28, roughness: 0.58 }),
  glove: new T.MeshStandardMaterial({ color: 0x101216, roughness: 0.8 }),
  skin: new T.MeshStandardMaterial({ color: 0xb77e5e, roughness: 0.84 }),
  belt: new T.MeshStandardMaterial({ color: 0xc3c6c2, roughness: 0.7 }),
  buckle: new T.MeshStandardMaterial({ color: 0x858d91, metalness: 0.7, roughness: 0.32 }),
  helmet: new T.MeshPhysicalMaterial({ color: 0xf4f5f7, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08 }),
  visor: new T.MeshStandardMaterial({ color: 0x06090d, metalness: 0.72, roughness: 0.14 })
};
function rebuildDriver(c) {
  if (DRIVER_G) { DRIVER_G.removeFromParent(); DRIVER_G.traverse(o => { if (o.geometry) o.geometry.dispose(); }); DRIVER_G = null; }
  if (c.ex == null || c.eg == null || c.ez == null) return;
  const g = new T.Group(), X = c.ex, EG = c.eg, EZ = c.ez, M = drvMats, sy = EG - 0.67;
  const add = (geo, mat, x, y, z, rx = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = true; g.add(m); return m; };
  const limb = (a, b, r, mat) => {
    const A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]), d = A.distanceTo(B);
    const m = add(new T.CapsuleGeometry(r, Math.max(0.01, d - 2 * r), 4, 8), mat, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.sub(A).normalize());
    return m;
  };
  const headY = EG - 0.02, headZ = EZ - 0.13;
  add(new T.CapsuleGeometry(0.064, 0.11, 4, 10), M.skin, X, headY - 0.09, headZ + 0.075).scale.set(0.92, 0.92, 0.72);
  add(new T.BoxGeometry(0.025, 0.035, 0.035), M.skin, X, headY - 0.105, headZ + 0.132);
  add(new T.BoxGeometry(0.04, 0.008, 0.008), M.glove, X, headY - 0.15, headZ + 0.13);
  const shell = add(new T.SphereGeometry(0.154, 24, 16, Math.PI / 2 + 0.68, Math.PI * 2 - 1.36, 0, Math.PI * 0.68), M.helmet, X, headY, headZ);
  shell.scale.set(1, 1.06, 1.1);
  add(new T.SphereGeometry(0.156, 20, 12, Math.PI / 2 - 0.08, 0.16, 0, Math.PI * 0.45), M.accent, X, headY, headZ).scale.set(1, 1.06, 1.1);
  add(new T.SphereGeometry(0.15, 20, 10, Math.PI / 2 - 0.9, 1.8, Math.PI / 2 - 0.28, 0.38), M.visor, X, headY + 0.005, headZ + 0.015).scale.set(1, 1.02, 1.12);
  for (const sd of [-1, 1]) {
    add(new T.BoxGeometry(0.035, 0.09, 0.11), M.suit, X + sd * 0.145, headY - 0.02, headZ - 0.015);
  }
  add(new T.CapsuleGeometry(0.065, 0.11, 4, 8), M.suit, X, EG - 0.19, EZ - 0.22);
  const torso = add(new T.CapsuleGeometry(0.17, 0.3, 5, 12), M.suit, X, EG - 0.43, EZ - 0.27, -0.12);
  torso.scale.set(1.12, 0.96, 0.8);
  for (const sd of [-1, 1]) {
    add(new T.CapsuleGeometry(0.065, 0.15, 4, 8), M.suit, X + sd * 0.14, EG - 0.27, EZ - 0.27).rotation.z = Math.PI / 2;
    add(new T.BoxGeometry(0.035, 0.26, 0.018), M.accent, X + sd * 0.105, EG - 0.43, EZ - 0.125, -0.12);
  }
  strut(g, [X - 0.13, EG - 0.25, EZ - 0.105], [X + 0.01, EG - 0.51, EZ - 0.105], 0.026, M.belt);
  strut(g, [X + 0.13, EG - 0.25, EZ - 0.105], [X - 0.01, EG - 0.51, EZ - 0.105], 0.026, M.belt);
  add(new T.BoxGeometry(0.07, 0.065, 0.025), M.buckle, X, EG - 0.5, EZ - 0.085);
  for (const sd of [-1, 1]) {
    const shoulder = [X + sd * 0.18, EG - 0.27, EZ - 0.26];
    const elbow = [X + sd * 0.25, EG - 0.43, EZ + 0.02];
    const wrist = [X + sd * 0.16, EG - 0.31, EZ + 0.54];
    limb(shoulder, elbow, 0.062, M.suit);
    limb(elbow, wrist, 0.048, M.suit);
    limb(wrist, [X + sd * 0.16, EG - 0.3, EZ + 0.82], 0.035, M.glove);
    add(new T.BoxGeometry(0.105, 0.075, 0.14), M.glove, X + sd * 0.16, EG - 0.3, EZ + 0.88);
    const hip = [X + sd * 0.09, sy + 0.09, EZ - 0.27];
    const knee = [X + sd * 0.12, sy + 0.03, EZ + 0.24];
    const ankle = [X + sd * 0.09, 0.32, EZ + 0.72];
    limb(hip, knee, 0.085, M.pants);
    limb(knee, ankle, 0.06, M.pants);
    add(new T.BoxGeometry(0.13, 0.09, 0.25), M.glove, X + sd * 0.09, 0.27, EZ + 0.84);
  }
  g.visible = !camMode; bodyG.add(g); DRIVER_G = g;
}
const setCarDriver = setCar;
setCar = function (c) { setCarDriver(c); try { rebuildDriver(c); } catch (e) { console.warn('driver', e); } };
setCar(CARS[0]); await stage(80, 'Preparing the garage'); resetCar(); trafficStep(0); pedStep(0);

