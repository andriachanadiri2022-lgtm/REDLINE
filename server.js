#!/usr/bin/env node
/* REDLINE wireless controller server - zero dependencies (Node 16+).
 * Serves the game + phone controller page and relays inputs/telemetry over WebSockets.
 * Usage: node server.js [--port 8787] [--game REDLINE_vs__3_3.html] */
'use strict';
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d; };
const PORT = +arg('port', process.env.PORT || 8787);
const DIR = __dirname, TOKEN_FILE = process.env.REDLINE_TOKEN_FILE || path.join(DIR, '.redline-token');
const MAX_MSG = 1536, MAX_RATE = 150;            // bytes per message / messages per second per controller
const PING_MS = 2000, DEAD_MS = 7000;

/* ---------- session token (persisted so phones can reconnect after a server restart) ---------- */
const newToken = () => crypto.randomBytes(12).toString('hex');
let TOKEN = (() => { try { const t = fs.readFileSync(TOKEN_FILE, 'utf8').trim(); if (/^[0-9a-f]{24}$/.test(t)) return t; } catch (e) {} const t = newToken(); try { fs.writeFileSync(TOKEN_FILE, t, { mode: 0o600 }); } catch (e) {} return t; })();
const tokenOk = k => typeof k === 'string' && /^[0-9a-f]{24}$/.test(k) && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(TOKEN));

/* ---------- LAN address detection ---------- */
function lanIPs() {
  const out = [];
  let interfaces; try { interfaces=os.networkInterfaces(); } catch { return []; }
  for (const [name, list] of Object.entries(interfaces))
    for (const a of list || []) if ((a.family === 'IPv4' || a.family === 4) && !a.internal) {
      const virt = /^(docker|br-|veth|vmnet|vbox|utun|awdl|llw|bridge|tailscale|zt)/i.test(name) || /^169\.254\./.test(a.address);
      const priv = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address);
      out.push({ ip: a.address, name, score: (priv ? 2 : 0) + (virt ? -3 : 0) + (/^(en|wl|eth|wi)/i.test(name) ? 1 : 0) });
    }
  return out.sort((a, b) => b.score - a.score);
}

/* ---------- HTTP ---------- */
const isLoop = a => a === '127.0.0.1' || a === '::1' || a === '::ffff:127.0.0.1';
function originAllowed(req) {                    // blocks other websites from talking to the local server
  const host = (req.headers.host || '').toLowerCase();
  const allowed = new Set(['localhost','127.0.0.1','[::1]',...lanIPs().map(i=>i.ip)]);
  if (!allowed.has(host.replace(/:\d+$/, ''))) return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try { const u = new URL(origin); return u.protocol === 'http:' && u.host.toLowerCase() === host; } catch { return false; }
}
function findGame() {
  const forced = arg('game', ''); if (forced && fs.existsSync(path.resolve(forced))) return path.resolve(forced);
  const c = fs.readdirSync(DIR).filter(f => /^REDLINE.*\.html$/i.test(f)).map(f => ({ f, t: fs.statSync(path.join(DIR, f)).mtimeMs })).sort((a, b) => b.t - a.t);
  return c.length ? path.join(DIR, c[0].f) : null;
}
function sendFile(res, file, type) {
  fs.stat(file, (e, s) => { if (e) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': s.size, 'Cache-Control': 'no-store' }); fs.createReadStream(file).pipe(res); });
}
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  if (p === '/api/session') {                    // loopback only: hands the pairing token to the game running on this laptop
    if (!isLoop(req.socket.remoteAddress) || !originAllowed(req)) { res.writeHead(403); return res.end('forbidden'); }
    if (req.method === 'POST' && u.searchParams.get('rotate') === '1') { TOKEN = newToken(); try { fs.writeFileSync(TOKEN_FILE, TOKEN, { mode: 0o600 }); } catch (e) {} kickPads('code changed'); }
    const ips = lanIPs();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Vary': 'Origin', 'Cache-Control': 'no-store' });
    return res.end(JSON.stringify({ token: TOKEN, port: PORT, ips: ips.map(i => i.ip), url: ips.length ? `http://${ips[0].ip}:${PORT}/c#${TOKEN}` : null }));
  }
  if (p === '/game.js' || /^\/(assets|vendor)\/[a-zA-Z0-9_-]+(?:\.min)?\.(js|css|webp|png|jpeg|svg|glb)$/.test(p)) {
    const types = { '.js':'application/javascript', '.css':'text/css', '.webp':'image/webp', '.png':'image/png', '.jpeg':'image/jpeg', '.svg':'image/svg+xml', '.glb':'model/gltf-binary' };
    return sendFile(res,path.join(DIR,p.slice(1)),types[path.extname(p)]);
  }
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': req.headers.origin || '*', 'Access-Control-Allow-Methods': 'GET,POST' }); return res.end(); }
  if (p === '/c' || p === '/controller' || p === '/controller.html') return sendFile(res, path.join(DIR, 'controller.html'), 'text/html; charset=utf-8');
  if (p === '/' || p === '/game') { const g = findGame(); return g ? sendFile(res, g, 'text/html; charset=utf-8') : (res.writeHead(404), res.end('Put the REDLINE .html next to server.js')); }
  if (p === '/manifest.json') { res.writeHead(200, { 'Content-Type': 'application/manifest+json' }); return res.end(JSON.stringify({ name: 'REDLINE Controller', short_name: 'REDLINE', display: 'fullscreen', orientation: 'landscape', background_color: '#07080a', theme_color: '#07080a', start_url: '/c' })); }
  res.writeHead(404); res.end('Not found');
});

/* ---------- minimal RFC 6455 WebSocket ---------- */
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function frame(op, payload) {
  const b = Buffer.isBuffer(payload) ? payload : Buffer.from(payload); const n = b.length;
  const h = n < 126 ? Buffer.from([0x80 | op, n]) : Buffer.from([0x80 | op, 126, n >> 8, n & 255]);
  return Buffer.concat([h, b]);
}
class WS {
  constructor(sock) { this.s = sock; this.buf = Buffer.alloc(0); this.alive = true; this.onmsg = null; this.onclose = null; this.last = Date.now();
    sock.setNoDelay(true); sock.setTimeout(0);
    sock.on('data', d => this.data(d)); sock.on('close', () => this.end()); sock.on('error', () => this.end()); }
  send(str) { if (this.alive && this.s.writable) this.s.write(frame(1, str)); }
  close(code = 1000) { if (!this.alive) return; try { this.s.write(frame(8, Buffer.from([code >> 8, code & 255]))); this.s.end(); } catch (e) {} this.end(); }
  end() { if (!this.alive) return; this.alive = false; try { this.s.destroy(); } catch (e) {} this.onclose && this.onclose(); }
  data(d) {
    this.buf = Buffer.concat([this.buf, d]); if (this.buf.length > 8192) return this.close(1009);
    for (;;) {
      const b = this.buf; if (b.length < 2) return;
      const op = b[0] & 15, masked = !!(b[1] & 128); let len = b[1] & 127, o = 2;
      if (!masked) return this.close(1002);       // clients must mask
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); o = 4; } else if (len === 127) return this.close(1009);
      if (len > 2048) return this.close(1009);
      if (b.length < o + 4 + len) return;
      const mask = b.subarray(o, o + 4), pl = Buffer.alloc(len); for (let i = 0; i < len; i++) pl[i] = b[o + 4 + i] ^ mask[i & 3];
      this.buf = b.subarray(o + 4 + len); this.last = Date.now();
      if (op === 8) return this.close();
      if (op === 9) this.s.write(frame(10, pl));
      else if (op === 1) this.onmsg && this.onmsg(pl.toString('utf8'));
    }
  }
}

/* ---------- pairing / relay ---------- */
let game = null, pad = null;
const jstr = o => JSON.stringify(o);
const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0; };
function status() { const m = jstr({ t: 'status', game: !!game, pad: !!pad }); game && game.send(m); pad && pad.send(m); }
function kickPads(why) { if (pad) { pad.send(jstr({ t: 'kick', why })); pad.close(4001); } }
const GEARS = { P: 1, R: 1, N: 1, D: 1 };
const SETTING_ENUMS = {
  weather: ['dynamic','clear','cloudy','rain','storm','fog'], time: ['cycle','.27','.53','.73','.92'], traffic: ['0','.35','.7','1'],
  mode: ['Beginner', 'Normal', 'Simulation'],
  camera: ['CHASE', 'CLOSE', 'COCKPIT', 'HOOD', 'CINEMATIC'],
  track: ['City','Foundry Row','Mill Road','Forest Trail', 'Crescent Quarter', 'Circuit', 'Airport', 'Stadium', 'Harbor', 'Coast Road', 'North Peak', 'West Peak', 'South-West Peak', 'East Peak']
};
const SETTING_RANGES = {
  livery: [0, 3, 1], cd: [5, 13], ch: [1.5, 5], vol: [0, 100],
  gfx: [0, 6, 1], rs: [0.5, 2], vd: [300, 4000], cdn: [0, 1],
  shd: [0, 4, 1], rfl: [0, 4, 1], ani: [1, 32, 1]
};
const SETTING_BOOLEANS = new Set(['abs', 'tc', 'esc', 'steer', 'auto']);
function settingValue(key, value) {
  if (Object.prototype.hasOwnProperty.call(SETTING_ENUMS,key)) return typeof value === 'string' && SETTING_ENUMS[key].includes(value) ? value : null;
  if (SETTING_BOOLEANS.has(key)) return typeof value === 'boolean' ? value : null;
  if (key === 'paint' || key === 'customPaint') return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : null;
  if (key === 'carStep') return value === -1 || value === 1 ? value : null;
  const range = Object.prototype.hasOwnProperty.call(SETTING_RANGES,key) && SETTING_RANGES[key];
  if (!range || typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (range[2] && (!Number.isInteger(value) || (key === 'ani' && ![1, 4, 8, 16, 32].includes(value)))) return null;
  return Math.min(range[1], Math.max(range[0], value));
}

server.on('upgrade', (req, sock) => {
  if (req.headers.upgrade !== 'websocket' || !req.headers['sec-websocket-key'] || new URL(req.url, 'http://x').pathname !== '/ws' || !originAllowed(req)) { sock.destroy(); return; }
  const accept = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + GUID).digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const ws = new WS(sock), loop = isLoop(req.socket.remoteAddress); let role = null, cnt = 0, win = Date.now();
  const authTimer = setTimeout(() => !role && ws.close(4003), 3000);
  ws.onclose = () => { clearTimeout(authTimer);
    if (role === 'game' && game === ws) { game = null; pad && pad.send(jstr({ t: 'status', game: false, pad: true })); }
    if (role === 'pad' && pad === ws) { pad = null; game && game.send(jstr({ t: 'gone' })); status(); } };
  ws.onmsg = txt => {
    if (Buffer.byteLength(txt) > (role === 'game' ? MAX_MSG : 512)) return ws.close(1009);
    const now = Date.now(); if (now - win > 1000) { win = now; cnt = 0; } if (++cnt > MAX_RATE) return ws.close(4008);
    let m; try { m = JSON.parse(txt); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    if (!role) {                                  // first message must be a valid hello
      if (m.t !== 'hello') return ws.close(4003);
      if (m.role === 'game' && loop && tokenOk(m.k)) { role = 'game'; if (game) game.close(4002); game = ws; }
      else if (m.role === 'pad' && tokenOk(m.k)) { role = 'pad'; if (pad) { pad.send(jstr({ t: 'kick', why: 'another phone connected' })); pad.close(4002); } pad = ws; }
      else return ws.close(4003);
      clearTimeout(authTimer); ws.send(jstr({ t: 'ready', role, v: 1 })); return status();
    }
    if (role === 'pad') {                         // phone -> game (sanitised & re-serialised, never forwarded raw)
      if (m.t === 'in') { game && game.send(jstr({ t: 'in', s: +num(m.s, -1, 1).toFixed(3), a: +num(m.a, 0, 1).toFixed(3), b: +num(m.b, 0, 1).toFixed(3), h: m.h ? 1 : 0, k: m.k ? 1 : 0, g: Object.prototype.hasOwnProperty.call(GEARS,m.g) ? m.g : 'N', q: m.q | 0 })); }
      else if (m.t === 'light') game && game.send('{"t":"light"}');
      else if (m.t === 'cam') game && game.send('{"t":"cam"}');
      else if (m.t === 'setting') {
        const value = settingValue(m.k, m.v);
        if (value === null) ws.send(jstr({ t: 'settingResult', ok: false, message: 'That setting value is not allowed.' }));
        else if (game) game.send(jstr({ t: 'setting', k: m.k, v: value }));
        else ws.send(jstr({ t: 'settingResult', ok: false, message: 'The game is not connected.' }));
      }
      else if (m.t === 'p') ws.send(jstr({ t: 'q', c: num(m.c, 0, 1e13) }));
    } else if (role === 'game') {                 // game -> phone telemetry
      if (m.t === 'tel' && pad) pad.send(txt.length <= MAX_MSG ? txt : '{}');
      else if (m.t === 'settingResult' && pad && typeof m.ok === 'boolean' && typeof m.message === 'string') pad.send(jstr({ t: 'settingResult', ok: m.ok, message: m.message.slice(0, 100) }));
    }
  };
});
setInterval(() => { for (const w of [pad, game]) if (w) { if (Date.now() - w.last > DEAD_MS) w.close(4009); else if (w === pad) w.s.write(frame(9, Buffer.alloc(0))); } }, PING_MS);

server.listen(PORT, '0.0.0.0', () => {
  const ips = lanIPs();
  console.log('\n  REDLINE wireless controller server\n  ----------------------------------');
  console.log(`  Game (this laptop):  http://localhost:${PORT}/`);
  ips.forEach(i => console.log(`  Phone controller:    http://${i.ip}:${PORT}/c   (${i.name})`));
  console.log('  Open the game, press Esc -> PHONE tab, and scan the QR code with the iPhone camera.\n  Pairing code is stored in .redline-token (delete it or use NEW CODE in-game to revoke phones).\n');
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Try: node server.js --port 8788` : e); process.exit(1); });
