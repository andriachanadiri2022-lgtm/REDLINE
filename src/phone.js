/* ================= WIRELESS PHONE CONTROLLER (v3.3) =================
 * Talks to server.js over WebSocket. Feeds the SAME `ctl` object the keyboard feeds, so the existing vehicle
 * physics, assists and camera systems are reused unchanged. Keyboard always wins on any channel it is using. */
const RC = (() => {
  /* Compact QR Code encoder (byte mode, ECC L/M, versions 1-10). Returns a boolean[][] matrix. */
function makeQR(text, ecc) {
  ecc = ecc || 'M';
  const data = Array.from(new TextEncoder().encode(text)), EL = ecc === 'L' ? 0 : 1;
  const ECPB = [[7,10,15,20,26,18,20,24,30,18],[10,16,26,18,24,16,18,22,22,26]][EL];
  const NB = [[1,1,1,1,1,2,2,2,2,4],[1,1,1,2,2,4,4,4,5,5]][EL];
  const rawModules = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = (v / 7 | 0) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
  let ver = 1, dataCw = 0;
  for (;; ver++) {
    if (ver > 10) throw new Error('QR text too long');
    dataCw = (rawModules(ver) >> 3) - ECPB[ver - 1] * NB[ver - 1];
    if (4 + 8 + data.length * 8 <= dataCw * 8 && (ver < 10 || true)) { if (data.length <= dataCw - 2 - (ver >= 10 ? 1 : 0)) break; }
  }
  // bit stream
  const bits = []; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(data.length, ver >= 10 ? 16 : 8); data.forEach(b => put(b, 8));
  put(0, Math.min(4, dataCw * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  for (let p = 0xEC; bits.length < dataCw * 8; p ^= 0xEC ^ 0x11) put(p, 8);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // Reed-Solomon
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
  const gen = d => { const r = new Array(d).fill(0); r[d - 1] = 1; let root = 1; for (let i = 0; i < d; i++) { for (let j = 0; j < d; j++) { r[j] = mul(r[j], root); if (j + 1 < d) r[j] ^= r[j + 1]; } root = mul(root, 2); } return r; };
  const rs = (blk, g) => { const r = new Array(g.length).fill(0); for (const b of blk) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => r[i] ^= mul(c, f)); } return r; };
  const nb = NB[ver - 1], ec = ECPB[ver - 1], total = rawModules(ver) >> 3, short = nb - total % nb, shortLen = (total / nb | 0) - ec, g = gen(ec);
  const blocks = []; for (let i = 0, k = 0; i < nb; i++) { const len = shortLen + (i < short ? 0 : 1), d = cw.slice(k, k + len); k += len; const e = rs(d, g); if (i < short) d.push(0); blocks.push(d.concat(e)); }
  const all = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen || j >= short) all.push(b[i]); });
  // matrix
  const N = ver * 4 + 17, M = [], F = []; for (let i = 0; i < N; i++) { M.push(new Array(N).fill(false)); F.push(new Array(N).fill(false)); }
  const setF = (x, y, d) => { if (x >= 0 && x < N && y >= 0 && y < N) { M[y][x] = d; F[y][x] = true; } };
  for (let i = 0; i < N; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
  const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); setF(cx + dx, cy + dy, d !== 2 && d !== 4); } };
  finder(3, 3); finder(N - 4, 3); finder(3, N - 4);
  if (ver > 1) { const na = (ver / 7 | 0) + 2, step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2, pos = [6]; for (let p = N - 7; pos.length < na; p -= step) pos.splice(1, 0, p);
    pos.forEach((cx, i) => pos.forEach((cy, j) => { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); })); }
  const drawFormat = mask => {
    const dat = (EL === 0 ? 1 : 0) << 3 | mask; let rem = dat; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537); const b = (dat << 10 | rem) ^ 0x5412, bit = i => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) setF(8, i, bit(i)); setF(8, 7, bit(6)); setF(8, 8, bit(7)); setF(7, 8, bit(8)); for (let i = 9; i < 15; i++) setF(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) setF(N - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) setF(8, N - 15 + i, bit(i)); setF(8, N - 8, true);
  };
  drawFormat(0);
  if (ver >= 7) { let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25); const b = ver << 12 | rem;
    for (let i = 0; i < 18; i++) { const c = ((b >>> i) & 1) !== 0, a = N - 11 + i % 3, d = i / 3 | 0; setF(a, d, c); setF(d, a, c); } }
  // place data
  let bi = 0; for (let right = N - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < N; vert++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? N - 1 - vert : vert; if (!F[y][x] && bi < all.length * 8) { M[y][x] = ((all[bi >>> 3] >>> (7 - (bi & 7))) & 1) !== 0; bi++; } } }
  const maskFn = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
  const applyMask = m => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!F[y][x] && maskFn[m](x, y)) M[y][x] = !M[y][x]; };
  const penalty = () => { let p = 0;
    const run = line => { let s = 0, c = 1; for (let i = 1; i <= N; i++) { if (i < N && line[i] === line[i - 1]) c++; else { if (c >= 5) s += c - 2; c = 1; } } return s; };
    for (let i = 0; i < N; i++) { p += run(M[i]); p += run(M.map(r => r[i])); }
    for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) if (M[y][x] === M[y][x + 1] && M[y][x] === M[y + 1][x] && M[y][x] === M[y + 1][x + 1]) p += 3;
    const pat = [1,0,1,1,1,0,1,0,0,0,0], pat2 = pat.slice().reverse(), at = (get, i, q) => q.every((v, k) => (get(i + k) ? 1 : 0) === v);
    for (let a = 0; a < N; a++) for (let i = 0; i + 11 <= N; i++) { for (const q of [pat, pat2]) { if (at(x => M[a][x], i, q)) p += 40; if (at(y => M[y][a], i, q)) p += 40; } }
    let dark = 0; M.forEach(r => r.forEach(v => dark += v ? 1 : 0)); p += (Math.ceil(Math.abs(dark * 20 - N * N * 10) / (N * N)) - 1) * 10; return p; };
  let best = 0, bp = 1e9; for (let m = 0; m < 8; m++) { applyMask(m); drawFormat(m); const p = penalty(); if (p < bp) { bp = p; best = m; } applyMask(m); }
  applyMask(best); drawFormat(best);
  return M;
}
  const R = { state: 'offline', pad: false, everLinked: false, horn: 0, gear: 'D' };
  const bases = [...new Set([location.protocol.startsWith('http') ? location.origin : null].filter(Boolean))];
  let ws = null, sess = null, backoff = 1000, timer = 0, lastIn = 0, lastTel = '', lastTelT = 0;
  const inp = { s: 0, a: 0, b: 0, h: 0, k: 0 };
  const $$ = id => document.getElementById(id), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? cl(v, lo, hi) : 0; };
  const release = () => { inp.s = inp.a = inp.b = inp.h = inp.k = 0; lastIn = 0; };
  /* ---------- UI ---------- */
  function drawQR() {
    const c = $$('rcQR'); if (!c) return; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    if (!sess || !sess.url) return;
    try { const m = makeQR(sess.url, 'M'), n = m.length, sc = Math.floor(c.width / (n + 8)), off = Math.floor((c.width - n * sc) / 2); g.fillStyle = '#000';
      m.forEach((r, y) => r.forEach((v, x) => { if (v) g.fillRect(off + x * sc, off + y * sc, sc, sc); })); } catch (e) {}
  }
  function ui() {
    const st = $$('rcStat'), badge = $$('rcBadge'); if (!st) return;
    const txt = R.state === 'phone' ? 'PHONE CONNECTED' : R.state === 'ready' ? 'WAITING FOR PHONE — SCAN THE QR CODE' : 'CONTROLLER SERVER NOT RUNNING';
    st.className = 'rcs ' + (R.state === 'phone' ? 'ok' : R.state === 'ready' ? 'warn' : ''); st.innerHTML = '<i></i>' + txt;
    $$('rcUrl').textContent = sess && sess.url ? sess.url.replace(/#.*/, '') + '   (code embedded in QR)' : 'Start the server on this laptop:  node server.js';
    $$('rcBox').style.display = sess && sess.url ? '' : 'none';
    if (badge) { badge.hidden = !R.everLinked; badge.className = R.state === 'phone' ? 'ok' : 'lost'; badge.textContent = R.state === 'phone' ? 'PHONE LINKED' : 'PHONE DISCONNECTED'; }
  }
  /* ---------- connection ---------- */
  async function discover(rotate) {
    for (const b of bases) { try { const r = await fetch(b + '/api/session' + (rotate ? '?rotate=1' : ''), { method: rotate ? 'POST' : 'GET', cache: 'no-store' }); if (r.ok) { sess = await r.json(); sess.base = b; drawQR(); return true; } } catch (e) {} }
    sess = null; drawQR(); return false;
  }
  function later() { clearTimeout(timer); timer = setTimeout(open, backoff); backoff = Math.min(backoff * 1.6, 8000); }
  async function open() {
    if (ws) return;
    if (!bases.length) { ui(); return; }
    if (!sess && !(await discover())) { R.state = 'offline'; ui(); return later(); }
    let w; try { w = new WebSocket(sess.base.replace(/^http/, 'ws') + '/ws'); } catch (e) { return later(); }
    ws = w;
    w.onopen = () => w.send(JSON.stringify({t:'hello',role:'game',k:sess.token}));
    w.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (!m || typeof m !== 'object') return;
      if (m.t === 'ready') { backoff = 1000; R.state = R.pad ? 'phone' : 'ready'; ui(); }
      else if (m.t === 'status') { const was = R.pad; R.pad = !!m.pad; if (R.pad) R.everLinked = true; if (!R.pad) release(); R.state = R.pad ? 'phone' : 'ready'; if (R.pad && !was) { lastTel = ''; } ui(); }
      else if (m.t === 'in') input(m);
      else if (m.t === 'cam') cycleCam();
      else if (m.t === 'light') LS.mode=(LS.mode+1)%4;
      else if (m.t === 'setting') applyRemoteSetting(m);
      else if (m.t === 'gone') { release(); R.pad = false; R.state = 'ready'; ui(); } };
    w.onclose = () => { if (ws === w) ws = null; release(); R.pad = false; R.state = 'offline'; sess = null; ui(); later(); };
    w.onerror = () => {};
  }
  function input(m) {                                   // validate everything - never trust the wire
    inp.s = num(m.s, -1, 1); inp.a = num(m.a, 0, 1); inp.b = num(m.b, 0, 1); inp.h = m.h ? 1 : 0; inp.k = m.k ? 1 : 0; lastIn = performance.now();
    if (typeof m.g === 'string') setGear(m.g);
  }
  function setGear(g) {                                 // like a real gearbox: no P/R/D selection at speed
    if (!/^[PRND]$/.test(g) || g === R.gear) return; const v = st.fwd * 3.6;
    if ((g === 'P' && Math.abs(v) > 8) || (g === 'R' && v > 8) || (g === 'D' && v < -8)) return; R.gear = g;
  }
  function cycleCam() {                                 // reuse the game's own C (cockpit) and B (cinematic) key handlers
    if (!inMenu) cycleView();
  }
  function applyRemoteSetting(m) {
    const fail = message => ws && ws.readyState === 1 && ws.send(JSON.stringify({ t: 'settingResult', ok: false, message }));
    const done = message => ws && ws.readyState === 1 && ws.send(JSON.stringify({ t: 'settingResult', ok: true, message }));
    if (!m || typeof m.k !== 'string') return fail('Invalid setting request.');
    const k = m.k, v = m.v, set = (id, value) => { const el = $(id); el.value = String(value); el.dispatchEvent(new Event('input', { bubbles: true })); };
    const bool = (id, value) => { if (typeof value !== 'boolean') return false; const el = $(id); el.checked = value; el.dispatchEvent(new Event('input', { bubbles: true })); return true; };
    const number = (lo, hi) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
    if (k === 'mode') {
      if (!['Beginner', 'Normal', 'Simulation'].includes(v)) return fail('Unknown driving mode.');
      set('mode', v);
    } else if (k === 'abs' || k === 'tc' || k === 'esc' || k === 'steer' || k === 'auto') {
      if (!bool(({ abs: 'aabs', tc: 'atc', esc: 'aesc', steer: 'ast', auto: 'auto' })[k], v)) return fail('Invalid on/off value.');
    } else if (k === 'paint') {
      if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v) || ![...$('pnt').options].some(o => o.value.toLowerCase() === v.toLowerCase())) return fail('Unknown paint colour.');
      set('pnt', v);
    } else if (k === 'customPaint') {
      if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) return fail('Invalid custom colour.');
      $('pntc').value = v; window.__paintCustom = true; $('pntc').dispatchEvent(new Event('input', { bubbles: true }));
    } else if (k === 'livery') {
      if (!Number.isInteger(v) || v < 0 || v > 5) return fail('Unknown livery.');
      set('liv', v);
    } else if (['weather','time','traffic'].includes(k)) {
      const id=k+'Choice'; if(![...$(id).options].some(o=>o.value===v))return fail('Unknown session condition.');
      set(id,v);
    } else if (k === 'camera') {
      if (!views.includes(v)) return fail('Unknown camera view.');
      setView(v);
    } else if (k === 'cd' || k === 'ch' || k === 'vol' || k === 'rs' || k === 'vd' || k === 'cdn') {
      const bounds = { cd: [5, 13], ch: [1.5, 5], vol: [0, 100], rs: [0.5, 2], vd: [300, 4000], cdn: [0, 1] }[k];
      if (!number(bounds[0], bounds[1])) return fail('Value is outside the allowed range.');
      set(({ cd: 'cd', ch: 'ch', vol: 'vol', rs: 'rs', vd: 'vd', cdn: 'cdn' })[k], v);
    } else if (k === 'gfx' || k === 'shd' || k === 'rfl' || k === 'ani') {
      const valid = k === 'ani' ? [1, 4, 8, 16, 32].includes(v) : Number.isInteger(v) && v >= 0 && v <= (k === 'gfx' ? 5 : 4);
      if (!valid) return fail('Unknown graphics option.');
      set(({ gfx: 'gfx', shd: 'shd', rfl: 'rfl', ani: 'ani' })[k], v);
    } else if (k === 'carStep') {
      if (v !== -1 && v !== 1) return fail('Invalid car selection.');
      if (Math.abs(st.fwd) > 2.5) return fail('Stop the car before changing vehicles.');
      setCar(CARS[(CARS.indexOf(CAR) + CARS.length + v) % CARS.length]); $('cn').textContent = CAR.n;
    } else if (k === 'track') {
      if (typeof v !== 'string' || ![...$('trk').options].some(o => o.value === v || o.textContent === v)) return fail('Unknown track.');
      if (Math.abs(st.fwd) > 2.5) return fail('Stop the car before switching tracks.');
      set('trk', v);
    } else return fail('Unknown setting.');
    done(k === 'track' ? 'Track changed; car reset at the selected location.' : 'Updated ' + k + '.');
  }
  /* ---------- merged into the game's input every frame (called from readKeys) ---------- */
  function merge() {
    ctl.ax = null; ctl.thA = null; ctl.rbk = 0; ctl.rbkA = 1; ctl.neu = 0; R.horn = 0;
    if (inMenu || !R.pad || performance.now() - lastIn > 600) return;     // stale > 600 ms => all phone inputs released
    const kbDrive = ctl.up || ctl.down || ctl.space || ctl.keyBrake;
    if (!(ctl.left || ctl.right)) ctl.ax = -inp.s;                           // phone: right = +, game: left = +
    if (inp.k) ctl.hb = 1; R.horn = inp.h;
    if (kbDrive) return;
    if (R.gear === 'P') { ctl.space = 1; return; }
    if (inp.b > 0.02) { ctl.rbk = 1; ctl.rbkA = inp.b; }
    if (inp.a > 0.02) { ctl.thA = inp.a; if (R.gear === 'R') ctl.down = 1; else { ctl.up = 1; if (R.gear === 'N') ctl.neu = 1; } }
  }
  /* ---------- telemetry to the phone (~20 Hz when changing, 4 Hz idle) ---------- */
  setInterval(() => {
    if (!ws || ws.readyState !== 1) return;
    if (!R.pad) { if(performance.now()-lastTelT>2400){ws.send('{"t":"heartbeat"}');lastTelT=performance.now();}return; }
    const rev = st.fwd < -0.5 || (ctl.down && st.fwd < 0.5), gl = R.gear === 'P' ? 'P' : rev ? 'R' : R.gear === 'N' ? 'N' : 'D' + st.g;
    const cfg = { weather:$('weatherChoice').value,time:$('timeChoice').value,traffic:$('trafficChoice').value,mode: $('mode').value, abs: $('aabs').checked, tc: $('atc').checked, esc: $('aesc').checked, steer: $('ast').checked, paint: $('pnt').value, customPaint: $('pntc').value, livery: +$('liv').value, camera: selectedView, cd: +$('cd').value, ch: +$('ch').value, vol: +$('vol').value, gfx: +$('gfx').value, auto: $('auto').checked, rs: +$('rs').value, vd: +$('vd').value, cdn: +$('cdn').value, shd: +$('shd').value, rfl: +$('rfl').value, ani: +$('ani').value, track: $('trk').value };
    const position = body.translation(), forward = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion);
    const m = JSON.stringify({ t: 'tel', v: Math.round(Math.abs(st.fwd) * 3.6), r: Math.round(st.rpm / 10) * 10, rl: Math.round(CAR.rl), gl, st: +(-st.steer).toFixed(3), sg: R.gear, cm: cfg.camera, c: String(CAR.n).slice(0, 24), x: Math.round(position.x), z: Math.round(position.z), hd: +Math.atan2(forward.x, forward.z).toFixed(3), light: LS.mode, pz: inMenu ? 1 : 0, cfg });
    const now = performance.now(); if (m === lastTel && now - lastTelT < 250) return; lastTel = m; lastTelT = now; ws.send(m);
  }, 50);
  /* ---------- UI wiring ---------- */
  document.addEventListener('click', e => { const t = e.target;
    if (t.id === 'rcNew') { discover(true).then(ui); }
    else if (t.id === 'rcRetry') { backoff = 1000; sess = null; if (ws) { try { ws.close(); } catch (x) {} } else open(); }
    else if (t.dataset && t.dataset.tab === 'phone' && R.state === 'offline') { backoff = 1000; clearTimeout(timer); open(); } });
  open(); ui();
  R.merge = merge;
  return R;
})();

frame();

