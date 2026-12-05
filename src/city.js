await stage(30, 'Building city & textures');
/* ================= CITY GENERATION ================= */
const P = 80, B = 56, N = 19, CENTER = Math.floor(N / 2), RL = [...Array(N + 1)].map((_, k) => (k - N / 2) * P), HALF = N * P / 2 + 40;
/* ---- CITY BOULEVARD: wide curved ring road (sweeping corners + S-wobble). Data first so blocks/props keep clear of it ---- */
const CB_W = 22, CB_E = 400, CB_R = 130, CB_PTS = [];
{ const S = CB_E - CB_R, Ls = 2 * S, La = Math.PI * CB_R / 2, L = 4 * (Ls + La), n = Math.round(L / 12);
  for (let k = 0; k < n; k++) { let s = k / n * L; const q = Math.floor(s / (Ls + La)); s -= q * (Ls + La);
    let x, z, nx, nz; if (s < Ls) { x = CB_E; z = -S + s; nx = 1; nz = 0; } else { const a = (s - Ls) / CB_R; x = S + CB_R * Math.cos(a); z = S + CB_R * Math.sin(a); nx = Math.cos(a); nz = Math.sin(a); }
    const w = 14 * Math.sin(k / n * Math.PI * 8 + 0.4), th = q * Math.PI / 2, c = Math.cos(th), sn = Math.sin(th); x += nx * w; z += nz * w;
    CB_PTS.push({ x: x * c - z * sn, z: x * sn + z * c }); } }
const cbDist = (x, z) => { let d = 1e9; for (let i = 0; i < CB_PTS.length; i++) { const p = CB_PTS[i], q = CB_PTS[(i + 1) % CB_PTS.length], vx = q.x - p.x, vz = q.z - p.z, u = clamp(((x - p.x) * vx + (z - p.z) * vz) / (vx * vx + vz * vz || 1), 0, 1); d = Math.min(d, Math.hypot(x - p.x - vx * u, z - p.z - vz * u)); } return d; };
const cbHit = (cx, cz) => { for (const a of [-28, -14, 0, 14, 28]) for (const b of [-28, -14, 0, 14, 28]) if (cbDist(cx + a, cz + b) < CB_W / 2 + 6) return true; return false; };
const inGridStrip = (x, z, m = 13) => Math.abs(x) < 830 && Math.abs(z) < 830 && RL.some(q => Math.abs(x - q) < m || Math.abs(z - q) < m);
const VX = 1536, VZ = -944, TRACK_RX = 155, TRACK_RZ = 122, TRACK_WIDTH = 24;
const M4 = (x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(Y, ry), new T.Vector3(sx, sy, sz));
function inst(geo, mat, mats, cols, shadow = true) {
  const im = new T.InstancedMesh(geo, mat, mats.length);
  mats.forEach((m, i) => im.setMatrixAt(i, m)); if (cols) cols.forEach((c, i) => im.setColorAt(i, new T.Color(c)));
  im.userData.sceneryBatch = true;
  im.castShadow = shadow; im.receiveShadow = true; scene.add(im);if(collectHouses)houseBatches.push(im);if(captureProps){const count=captureProps==='tree'?trees.length:poles.length;const stride=mats.length/count;if(Number.isInteger(stride)&&stride>0)propBatches[captureProps].push({mesh:im,stride});} return im;
}
function cvTex(draw, rep) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; draw(cv.getContext('2d'));
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) t.repeat.set(rep, rep); return t;
}
const winDraw = emit => g => {
 const random=mb(701);g.fillStyle=emit?'#000':'#b4a594';g.fillRect(0,0,256,256);
 if(!emit){
   const stone=mb(3825);
   for(let y=0;y<256;y+=8)for(let x=(y%16?-13:0);x<256;x+=26){
     const v=Math.floor(134+stone()*38);g.fillStyle='rgb('+v+','+(v-19)+','+(v-30)+')';g.fillRect(x,y,25,7);
   }
   for(const y of [2,130]){g.fillStyle='#777167';g.fillRect(0,y,256,4);g.fillStyle='#c6bcaa';g.fillRect(0,y,256,1);}
 }
 for(let floor=0;floor<2;floor++)for(let bay=0;bay<4;bay++){
  const x=bay*64+8,y=floor*128+16,lit=random()<.36,blind=Math.floor(random()*38),warm=random()>.35;
  const grad=g.createLinearGradient(x,y,x+56,y+91);
  grad.addColorStop(0,emit?(lit?(warm?'#c1a376':'#8faaa9'):'#010203'):'#526978');
  grad.addColorStop(1,emit?(lit?(warm?'#554232':'#475456'):'#010203'):'#192c39');
  if(!emit){g.fillStyle='#62594f';g.fillRect(x-3,y-3,54,91);g.fillStyle='#cbc2b2';g.fillRect(x-4,y-5,56,3);}
  g.fillStyle=grad;g.fillRect(x,y,48,85);g.fillStyle=emit?(lit?'#655542':'#030405'):'#798079';g.fillRect(x,y,48,blind);
  if(!emit){g.fillStyle='rgba(32,45,47,.22)';for(let b=3;b<blind;b+=4)g.fillRect(x,y+b,48,1);}
  g.fillStyle=emit?'#070c10':'#293b47';g.fillRect(x+23,y,2,85);g.fillRect(x,y+55,48,2);
  if(!emit){g.fillStyle='#434e53';g.fillRect(x-4,y+88,56,4);g.fillStyle='#beb6a6';g.fillRect(x-4,y+85,56,3);}
 }
};
const winMat = new T.MeshStandardMaterial({ map: cvTex(winDraw(false)), emissiveMap: cvTex(winDraw(true)), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.55, metalness: 0.15 });
const occupiedFacades = [];
function facadeMaterial(draw) {
  const atlas = night => {
    const canvas = document.createElement('canvas'); canvas.width=512; canvas.height=256;
    draw(canvas.getContext('2d'), night);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace; map.wrapS = map.wrapT = T.RepeatWrapping; map.anisotropy = 4;
    return map;
  };
  const material = new T.MeshStandardMaterial({map: atlas(false), emissiveMap: atlas(true), emissive: 0xffffff, emissiveIntensity: 0, roughness: .84});
  occupiedFacades.push(material);
  return material;
}
function drawCladding(g, brick, width, height) {
  g.fillStyle = brick ? '#a29287' : '#c2c3b9'; g.fillRect(0, 0, width, height);
  const row = brick ? 7 : 10, random = mb(386);
  for (let y = 0; y < height; y += row) {
    const step = brick ? 18 : width;
    for (let x = brick && (y / row) % 2 ? -9 : 0; x < width; x += step) {
      const shade = Math.floor((brick ? 158 : 209) + random() * 17);
      g.fillStyle = brick ? 'rgb('+shade+','+(shade-25)+','+(shade-37)+')' : 'rgb('+shade+','+shade+','+(shade-4)+')';
      g.fillRect(x, y, step - (brick ? 1 : 0), row - 1);
    }
  }
}
function sash(g, x, y, w, h, night, lit) {
  const grad = g.createLinearGradient(x,y,x+w*.3,y+h);
  grad.addColorStop(0,night?(lit?'#f5d19b':'#010203'):'#83a0a7');
  grad.addColorStop(1,night?(lit?'#a9784b':'#010203'):'#344852');
  g.fillStyle=night?'#060606':'#ddd3bd';g.fillRect(x-3,y-3,w+6,h+7);
  g.fillStyle=grad;g.fillRect(x,y,w,h);
  g.fillStyle=night?'#171512':'#535d5c';g.fillRect(x+w*.48,y,2,h);g.fillRect(x,y+h*.46,w,2);
  g.fillStyle=night?'#0a0908':'#beb8a8';g.fillRect(x-5,y+h+3,w+10,3);
}
const cottageFacades=[false,true].map(brick=>facadeMaterial((g,night)=>{
  if(night){g.fillStyle='#030303';g.fillRect(0,0,512,256);}else drawCladding(g,brick,512,256);
  for(let floor=0;floor<2;floor++)for(let bay=0;bay<3;bay++){
    const x=49+bay*166,y=24+floor*118;
    sash(g,x,y,69,66,night,(bay+floor+(brick?1:0))%3===1);
    if(!night&&!brick){g.fillStyle='#53615d';g.fillRect(x-20,y,13,67);g.fillRect(x+77,y,13,67);}
  }
  if(!night){g.fillStyle='#76736b';g.fillRect(0,242,512,14);}
}));
const winMat2 = winMat.clone(); winMat2.metalness = 0.75; winMat2.roughness = 0.12;
let beacon, wheelFer;
// One curtain-wall atlas covers eight office floors. Matching emission windows stay aligned.
function curtainWall(nightMap){return cvTex(g=>{
  g.fillStyle=nightMap?'#090b10':'#7291a0';g.fillRect(0,0,256,256);
  for(let row=0;row<8;row++)for(let col=0;col<12;col++){
    const x=col*256/12,y=row*32,h=(Math.sin((row+2)*42.73+(col+1)*7.33)*43758)%1;
    const suite=Math.sin(row*7.3+Math.floor(col/3)*11.8),lit=suite>.43&&h>-.55,shade=35+Math.round((h+1)*5+row*.72);
    g.fillStyle=nightMap?(lit?'#d0a684':h<-.88?'#788b95':'#030608'):'hsl('+ (201+Math.round(5*h)) +' 18% '+shade+'%)';
    g.fillRect(x+1,y+1,19.6,24);g.fillStyle=nightMap?'#040509':'#566973';g.fillRect(x,y+26,22,5);
    if(!nightMap){g.fillStyle='#a7b5b6';g.fillRect(x,y,1.1,31);g.fillRect(x,y+24,22,1);}
  }
},1);}
const curtainDay=curtainWall(false),curtainNight=curtainWall(true);
winMat2.map=curtainDay;winMat2.emissiveMap=curtainNight;winMat2.metalness=.46;winMat2.roughness=.26;
const crownTrim=new T.MeshStandardMaterial({color:0xc3a577,metalness:.48,roughness:.36,emissive:0xffbf73,emissiveIntensity:.18});
function glassBox(w,h,d){
  const g=new T.BoxGeometry(w,h,d),uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++){const face=Math.floor(i/4);uv.setXY(i,uv.getX(i)*(face<2?d:w)/18,uv.getY(i)*h/27);}
  return g;
}
function landmark(x,z){
  const glass=winMat2.clone();glass.color.setHex(0x617882);glass.userData.tower=true;
  const brass=[],fins=[],sections=[[0,14,48,44],[14,82,36,32],[82,151,31,28],[151,216,26,24],[216,284,21,20],[284,297,19,18]];
  for(const [base,top,w,d] of sections){
    const h=top-base,m=new T.Mesh(glassBox(w,h,d),glass);m.position.set(x,base+h/2+.3,z);m.castShadow=m.receiveShadow=true;scene.add(m);
    fixedBox(x,base+h/2+.3,z,w/2,h/2,d/2);
    for(let y=top;y>base+1;y-=17)brass.push(M4(x,y+.3,z,w+.43,.38,d+.43));
    for(const sx of [-1,1])for(const sz of [-1,1])fins.push(M4(x+sx*(w/2-.16),base+h/2+.3,z+sz*(d/2-.16),.48,h,.48));
  }
  const box=new T.BoxGeometry(1,1,1);inst(box,crownTrim,brass,null,false);inst(box,new T.MeshStandardMaterial({color:0x657780,metalness:.42}),fins,null,false);
  inst(new T.CylinderGeometry(.1,.32,8,8),crownTrim,[-4,4].map(dx=>M4(x+dx,301,z)),null,false);
  beacon=new T.Mesh(new T.SphereGeometry(.48,8,6),new T.MeshBasicMaterial({color:0xff4830}));beacon.position.set(x+4,305,z);scene.add(beacon);
  landmark.facade=glass;
}

function ferris(x, z) {
  const g = new T.Group(), w = new T.Group(); g.position.set(x, 24.3, z); g.add(w); scene.add(g); const mat = new T.MeshStandardMaterial({ color: 0xe8e8ee, metalness: 0.6, roughness: 0.4 });
  w.add(new T.Mesh(new T.TorusGeometry(20, 0.5, 8, 48), mat));
  for (let k = 0; k < 6; k++) { const sp = new T.Mesh(new T.BoxGeometry(0.2, 40, 0.2), mat); sp.rotation.z = k * Math.PI / 6; w.add(sp); }
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, gd = new T.Mesh(new T.BoxGeometry(2.4, 2, 2.4), new T.MeshStandardMaterial({ color: new T.Color().setHSL(k / 12, 0.7, 0.5) })); gd.position.set(Math.cos(a) * 20, Math.sin(a) * 20, 0); gd.castShadow = true; w.add(gd); }
  for (const sx of [-1, 1]) for (const sz of [-3, 3]) { const leg = new T.Mesh(new T.BoxGeometry(1, 26.8, 1), mat); leg.position.set(sx * 6, -12, sz); leg.rotation.z = sx * 0.4636; leg.castShadow = true; g.add(leg); fixedBox(x + sx * 12, 1.5, z + sz, 1.5, 1.5, 1.5); }
  wheelFer = w;
}
const ROAD_NETWORK = [], roadById = new Map();
const asphalt = cvTex(g => { g.fillStyle = '#2d2e31'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 6000; i++) { const v = 30 + Math.random() * 40 | 0; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } }, 270);
// One texture spans the road from shoulder to shoulder. Its long axis follows the driving line.
function pavementTexture(kind, seed) {
  const size = 512, cv = document.createElement('canvas'), random = mb(seed);
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), pixels = ctx.createImageData(size, size);
  const rural = kind === 'country', track = kind === 'circuit', freeway = kind === 'highway';
  const lanes = (kind === 'avenue' || freeway) ? [.15, .38, .62, .85] : [.26, .74];
  for (let y = 0; y < size; y++) {
    const v = (y + .5) / size, edge = Math.pow(Math.abs(2 * v - 1), 9);
    let rubber = 0;
    for (const lane of lanes) for (const side of [-1, 1]) {
      const distance = (v - lane - side * .042) / (track ? .029 : .018);
      rubber += Math.exp(-distance * distance);
    }
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const mottling = 2.3 * Math.cos(x * Math.PI / 128 + Math.sin(y * .024)) + 1.6 * Math.sin(x * Math.PI / 64 - y * .035);
      const stone=random(), joint=Math.exp(-Math.abs(v-.50)*500);
      const tone = (rural ? 89 : track ? 63 : freeway ? 84 : 76) + mottling + (stone-.5)*(rural?33:19)
        + (stone>.965?16:0) - rubber*(track?23:13) - joint*(freeway?13:5);
      pixels.data[i] = tone + edge * 8;
      pixels.data[i+1] = tone + edge * 7;
      pixels.data[i+2] = tone + edge * 5;
      pixels.data[i+3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if (kind==='city' || rural) {
    const x=109+random()*90,y=rural?23:298,w=44+random()*60,h=28+random()*45;
    ctx.beginPath();ctx.moveTo(x,y+2);ctx.lineTo(x+w,y);ctx.lineTo(x+w+2,y+h);ctx.lineTo(x+2,y+h+1);ctx.closePath();
    ctx.fillStyle='rgba(23,25,27,.20)';ctx.fill();ctx.strokeStyle='rgba(30,29,26,.37)';ctx.lineWidth=1.4;ctx.stroke();
  }
  if (track) {
    for(let i=0;i<185;i++){
      const y=(random()<.5? .25 : .75)*size+(random()-.5)*54;
      ctx.fillStyle='rgba(24,24,24,.13)';ctx.fillRect(random()*size,y,3+random()*43,.6+random());
    }
  }
  if (!track) {
    for (let i = 0; i < (rural ? 6 : 3); i++) {
      let x = 70 + random() * 290, y = 40 + random() * 340;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += 3 + random() * 10; y += (random() - .45) * 21; ctx.lineTo(x, y); }
      ctx.strokeStyle = 'rgba(32,31,31,.54)'; ctx.lineWidth = .85; ctx.stroke();
    }
  }
  const tex = new T.CanvasTexture(cv);
  tex.wrapS = T.RepeatWrapping; tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
const roadFinishes = {
  city: pavementTexture('city', 805), avenue: pavementTexture('avenue', 807),
  country: pavementTexture('country', 809), highway: pavementTexture('highway', 813), circuit: pavementTexture('circuit', 811)
};
const roadSurfaceMat = new T.MeshStandardMaterial({ color: 0xffffff, map: roadFinishes.city, roughness: 0.76, metalness: 0.045, side: T.DoubleSide });
const surfaceMaterials = { city: roadSurfaceMat };
for (const kind of ['avenue', 'country', 'highway', 'circuit']) {
  surfaceMaterials[kind] = roadSurfaceMat.clone(); surfaceMaterials[kind].map = roadFinishes[kind];
}
const ballastMaterial=new T.MeshStandardMaterial({roughness:.98,side:T.DoubleSide,map:cvTex(g=>{
  const r=mb(723);g.fillStyle='#918675';g.fillRect(0,0,256,256);
  for(let i=0;i<12000;i++){
    const x=r()*256,y=r()*256,w=1+r()*3,l=Math.floor(40+r()*30);
    g.fillStyle='hsl(33,10%,'+(l-15)+'%)';g.fillRect(x,y+1,w,2);
    g.fillStyle='hsl(34,13%,'+l+'%)';g.fillRect(x,y,w,1.3);
  }
},1)});
const smoothStep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
//@@TERRAIN_BEGIN
const PX = (a, b) => [(a - 640) * 3.2, (b - 500) * 3.2];
/* ===== WORLD FROM THE REFERENCE ISLAND MAP: two 192x128 grids sampled from the map image (1 cell = 8 map px = 30.4 m, 3.8 m per map px, Downtown Vista at 0,0).
   SD = signed distance to the shore in metres (+inland, 8 m/step), MT = mountain mass (0.8 m/step). Lakes, bays, harbour inlets and islands all come from the map. ===== */
const MAPG = { w: 192, h: 128, k: 3.8, cx: 800, cy: 450, c: 8 }, b64u8 = s => { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u; };
const MAP_SD = b64u8(RedlineAssets.shoreGrid), MAP_MT = b64u8(RedlineAssets.mountainGrid);
const ISL = [[593,-692,744],[1778,372,672],[-958,372,552],[319,-205,544],[-76,1041,512],[-1900,707,512],[167,-996,504],[-1566,494,496],[2113,707,488],[1353,585,480],[1049,-965,464],[654,798,440],[-410,646,424],[1322,-1148,408],[1018,707,400],[350,889,400],[1566,-53,392],[1049,-418,384],[-1900,1072,384],[-1049,-1056,352],[2265,312,336],[441,160,336],[471,-1208,320],[-137,-1178,320],[-2265,616,320],[76,-509,312],[1170,-661,304],[-1110,8,304],[1292,251,296],[-1231,646,296],[-714,676,288],[-1718,1345,288],[502,524,280],[-1930,-722,280],[46,68,272],[-228,-965,272],[-562,372,272],[-380,1254,264],[-806,-1117,264],[-1322,220,264],[1839,-114,256],[1322,-205,256],[-2174,1041,256],[2143,68,248],[714,-175,248],[-1474,-388,248],[1778,859,240],[-897,-23,240],[-1839,-904,240],[1626,-1208,232],[-1292,-996,232],[-2508,616,232],[1778,-296,224],[1596,828,224],[714,-1208,224],[-46,-327,224],[-441,950,224],[-654,129,224],[2478,737,216],[-1231,-1239,216]];   // [x, z, radius] disc centres inside the land (used by the road planner to pull points inland)
function mapAt(a, x, z) {
  const u = (x / MAPG.k + MAPG.cx) / MAPG.c - 0.5, v = (z / MAPG.k + MAPG.cy) / MAPG.c - 0.5; if (u < -1 || v < -1 || u > MAPG.w || v > MAPG.h) return 0;
  const i = clamp(Math.floor(u), 0, MAPG.w - 2), j = clamp(Math.floor(v), 0, MAPG.h - 2), fu = clamp(u - i, 0, 1), fv = clamp(v - j, 0, 1), o = j * MAPG.w + i;
  return a[o] * (1 - fu) * (1 - fv) + a[o + 1] * fu * (1 - fv) + a[o + MAPG.w] * (1 - fu) * fv + a[o + MAPG.w + 1] * fu * fv;
}
const PADS = [[260, 1215, 500, 200, 0, 150], [990, 40, 170, 170, 0, 90], [-915, 300, 105, 125, 0, 50]];
const hash2 = (ix, iz) => { let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz), a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function ridged(x, z, oct) { let amp = 1, sum = 0, norm = 0, f = 1 / 650; for (let i = 0; i < oct; i++) { const n = 1 - Math.abs(vnoise(x * f + i * 17.3, z * f + i * 9.1) * 2 - 1); sum += amp * n * n; norm += amp; amp *= 0.5; f *= 2.07; } return sum / norm; }
function fbm(x, z, oct) { let amp = 1, sum = 0, norm = 0, f = 1; for (let i = 0; i < oct; i++) { sum += amp * vnoise(x * f + i * 5.7, z * f + i * 3.1); norm += amp; amp *= 0.5; f *= 2.03; } return sum / norm; }
function islandM(x, z) { return Math.max((mapAt(MAP_SD, x, z) - 128) * 8 + 130 + (fbm(x * 0.0042 + 3, z * 0.0042 + 9, 4) - 0.5) * 100, 240 * (1 - smoothStep(760, 960, Math.max(Math.abs(x), Math.abs(z))))); }   // the city grid always stands on dry land; the map's ponds and the lake edge fade out around it
const inPad = (x, z, k = 1) => PADS.some(([cx, cz, rx, rz]) => Math.abs(x - cx) < rx * k && Math.abs(z - cz) < rz * k) || Math.hypot(x - VX, z - VZ) < 330 * k;
let ROAD_CARVE = null;
function terrainHeight(x, z) {
  const m = islandM(x, z); if (m < -260) return -16;
  let h = Math.max(2.5, 4 + (fbm(x * 0.0019 + 7, z * 0.0019 + 3, 4) - 0.5) * 34);
  const massif = mapAt(MAP_MT, x, z);
  h += massif * 0.8 * (0.8 + 0.4 * ridged(x, z, 3));
  if (massif > 8) h += smoothStep(12, 72, massif) * (ridged(x + 170, z - 95, 4) - 0.36) * 24;
  h *= smoothStep(830, 1060, Math.max(Math.abs(x), Math.abs(z)));
  h = lerp(-16, h, smoothStep(0, 170, m));
  for (const [cx, cz, rx, rz, y, bl] of PADS) { const d = Math.max(Math.abs(x - cx) - rx, Math.abs(z - cz) - rz); h = lerp(y, h, smoothStep(0, bl, d)); }
  h = lerp(0, h, smoothStep(290, 470, Math.hypot(x - VX, z - VZ)));
  // Dredged harbour entrance and berthing basin beside the western cargo quay.
  const basin = smoothStep(1025,1065,-x)*(1-smoothStep(72,125,Math.abs(z-288)));
  h=lerp(h,Math.min(h,-5.5),basin);
  return ROAD_CARVE ? ROAD_CARVE(x, z, h) : h;
}
//@@TERRAIN_END
const TERRAIN_SIZE = 6000, TERRAIN_ROWS = 401, TERRAIN_STEP = TERRAIN_SIZE / (TERRAIN_ROWS - 1), TERRAIN_HALF = TERRAIN_SIZE / 2;
const terrainHeights = new Float32Array(TERRAIN_ROWS * TERRAIN_ROWS), terrainPositions = [], terrainColors = [], terrainIndices = [];
const meadow = new T.Color(0x456b39), rock = new T.Color(0x756b5a), snow = new T.Color(0xb9c0c4);
for (let row = 0; row < TERRAIN_ROWS; row++) for (let col = 0; col < TERRAIN_ROWS; col++) {
  const x = -TERRAIN_HALF + col * TERRAIN_STEP, z = -TERRAIN_HALF + row * TERRAIN_STEP, y = terrainHeight(x, z);
  terrainHeights[col * TERRAIN_ROWS + row] = y;
  terrainPositions.push(x, y, z);
  const color = meadow.clone().lerp(rock, smoothStep(24, 76, y)).lerp(snow, smoothStep(95, 140, y) * 0.7);
  terrainColors.push(color.r, color.g, color.b);
}
function terrainSurf(x, z) {
  const fx = (x + TERRAIN_HALF) / TERRAIN_STEP, fz = (z + TERRAIN_HALF) / TERRAIN_STEP, col = clamp(Math.floor(fx), 0, TERRAIN_ROWS - 2), row = clamp(Math.floor(fz), 0, TERRAIN_ROWS - 2), u = clamp(fx - col, 0, 1), v = clamp(fz - row, 0, 1);
  const H = (c, r) => terrainHeights[c * TERRAIN_ROWS + r], ha = H(col, row), hb = H(col + 1, row), hc = H(col, row + 1), hd = H(col + 1, row + 1);
  const t1 = u + v <= 1 ? ha + u * (hb - ha) + v * (hc - ha) : hd + (1 - u) * (hc - hd) + (1 - v) * (hb - hd), t2 = u >= v ? ha + u * (hb - ha) + v * (hd - hb) : ha + v * (hc - ha) + u * (hd - hc);
  return Math.max(t1, t2);
}
function terrainMesh(x, z) {   // height of the triangle actually drawn
  const fx = (x + TERRAIN_HALF) / TERRAIN_STEP, fz = (z + TERRAIN_HALF) / TERRAIN_STEP, col = clamp(Math.floor(fx), 0, TERRAIN_ROWS - 2), row = clamp(Math.floor(fz), 0, TERRAIN_ROWS - 2), u = clamp(fx - col, 0, 1), v = clamp(fz - row, 0, 1);
  const H = (c, r) => terrainHeights[c * TERRAIN_ROWS + r], ha = H(col, row), hb = H(col + 1, row), hc = H(col, row + 1), hd = H(col + 1, row + 1);
  return u + v <= 1 ? ha + u * (hb - ha) + v * (hc - ha) : hd + (1 - u) * (hc - hd) + (1 - v) * (hb - hd);
}
for (let row = 0; row < TERRAIN_ROWS - 1; row++) for (let col = 0; col < TERRAIN_ROWS - 1; col++) {
  const a = row * TERRAIN_ROWS + col, b = a + 1, c = a + TERRAIN_ROWS, d = c + 1;
  terrainIndices.push(a, c, b, b, c, d);
}
const terrainGeo = new T.BufferGeometry();
terrainGeo.setAttribute('position', new T.Float32BufferAttribute(terrainPositions, 3));
terrainGeo.setAttribute('color', new T.Float32BufferAttribute(terrainColors, 3));
terrainGeo.setIndex(terrainIndices); terrainGeo.computeVertexNormals();
{ // natural colouring: meadow / dry grass / forest floor / bare rock on steep slopes / snow caps; plus a tiling grass-detail texture
  const nrm = terrainGeo.attributes.normal, pos = terrainGeo.attributes.position, col = terrainGeo.attributes.color, uv = new Float32Array(pos.count * 2), c = new T.Color();
  const meadowC = new T.Color(0x86905b), dryC = new T.Color(0xb7a372), forestC = new T.Color(0x435446), rockA = new T.Color(0xafaaa0), rockB = new T.Color(0x60646a), snowC = new T.Color(0xe0e5df), sandC = new T.Color(0xcab995), wetSand = new T.Color(0x8c8975), shallows = new T.Color(0x476f70);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), slope = 1 - nrm.getY(i), n1 = vnoise(x * 0.012, z * 0.012), n2 = vnoise(x * 0.05 + 9, z * 0.05 + 3);
    c.copy(meadowC).lerp(dryC, smoothStep(0.45, 0.8, n1) * 0.75).lerp(forestC, smoothStep(0.5, 0.85, vnoise(x * 0.006 + 40, z * 0.006)) * smoothStep(4, 20, y) * 0.85);
    c.lerp(rockA, smoothStep(0.2, 0.4, slope + (n2 - 0.5) * 0.14)).lerp(rockB, smoothStep(0.45, 0.7, slope)).lerp(rockA, smoothStep(75, 115, y) * 0.65);
    c.lerp(rockB, smoothStep(55, 110, y) * smoothStep(0.52, 0.78, n2) * 0.42);
    c.lerp(snowC, smoothStep(112, 150, y + (n2 - 0.5) * 18) * (1 - smoothStep(0.35, 0.7, slope) * 0.75));
    const beach = 1 - smoothStep(.1, 4.5 + 2 * n1, y);
    c.lerp(sandC, beach).lerp(wetSand, 1 - smoothStep(-1.35, -.2, y)).lerp(shallows, 1 - smoothStep(-8, -1.6, y));
    col.setXYZ(i, c.r * 1.18, c.g * 1.18, c.b * 1.18); uv[i * 2] = x / 15; uv[i * 2 + 1] = z / 15;
  }
  col.needsUpdate = true; terrainGeo.setAttribute('uv', new T.BufferAttribute(uv, 2));
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = 150 + Math.random() * 95 | 0; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  const grassPaint = ['rgba(91,124,62,.17)', 'rgba(137,145,78,.15)', 'rgba(67,103,54,.14)', 'rgba(173,155,94,.12)'];
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, dx = (Math.random() - 0.5) * 5, h = 2 + Math.random() * 7;
    g.strokeStyle = grassPaint[Math.random() * grassPaint.length | 0]; g.lineWidth = .5 + Math.random() * .8;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx * .5, y - h * .55, x + dx, y - h); g.stroke();
  }
  const gt = new T.CanvasTexture(cv); gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.colorSpace = T.SRGBColorSpace; gt.anisotropy = 8; window.__terrainTex = gt;
}
const terrainMat = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: window.__terrainTex, roughness: 1, side: T.DoubleSide });
// Terrain relief reads in metres, so exposed rock has a different grain from sand or turf.
terrainMat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 groundPoint; varying float cliffWeight;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ngroundPoint=position;cliffWeight=smoothstep(.11,.42,1.-normal.y);');
  shader.fragmentShader='varying vec3 groundPoint; varying float cliffWeight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 land=groundPoint.xz;
    float fold=sin(dot(land,vec2(.042,.018))+.75*sin(land.y*.07));
    float stratum=sin(groundPoint.y*1.85+dot(land,vec2(.09,-.07))+1.8*fold);
    float fleck=texture2D(map,land*.39+groundPoint.y*.091).r;
    float seam=smoothstep(.51,.96,stratum);
    float coast=1.-smoothstep(.0,5.5,groundPoint.y);
    float ripple=sin(land.x*3.1+land.y*1.9+sin(land.y*.22)*1.1);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76+.18*fleck+.025*ripple),coast*.75);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92+.34*fleck-.23*seam),cliffWeight);
    diffuseColor.rgb*=.95+.08*fold;`);
};
const terrain = new T.Group(); scene.add(terrain);   // 8x8 chunks share one vertex buffer; each is frustum-culled on its own (was one 320k-triangle mesh drawn every frame)
{ const NC = 8, Q = (TERRAIN_ROWS - 1) / NC, attrs = terrainGeo.attributes, W = Q * TERRAIN_STEP;
  for (let cz = 0; cz < NC; cz++) for (let cx = 0; cx < NC; cx++) {
    const idx = new Uint32Array(Q * Q * 6); let k = 0, y0 = 1e9, y1 = -1e9;
    for (let r = cz * Q; r <= (cz + 1) * Q; r++) for (let c = cx * Q; c <= (cx + 1) * Q; c++) { const h = terrainHeights[c * TERRAIN_ROWS + r]; if (h < y0) y0 = h; if (h > y1) y1 = h; }
    for (let r = cz * Q; r < (cz + 1) * Q; r++) for (let c = cx * Q; c < (cx + 1) * Q; c++) { const a = r * TERRAIN_ROWS + c, e = a + TERRAIN_ROWS; idx[k++] = a; idx[k++] = e; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = e; idx[k++] = e + 1; }
    const g = new T.BufferGeometry(); for (const n in attrs) g.setAttribute(n, attrs[n]); g.setIndex(new T.BufferAttribute(idx, 1));
    g.boundingSphere = new T.Sphere(new T.Vector3(-TERRAIN_HALF + cx * W + W / 2, (y0 + y1) / 2, -TERRAIN_HALF + cz * W + W / 2), Math.hypot(W * Math.SQRT1_2, (y1 - y0) / 2) + 1);
    const m = new T.Mesh(g, terrainMat); m.receiveShadow = true; terrain.add(m);
  }
  terrainGeo.setIndex(null); terrainIndices.length = 0; }

const horizonMat = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide, depthWrite: false });
const horizonRing = (() => {
  const P = [], C = [], I = [], SEG = 180, layers = [[1330, 0.70, 0], [1390, 0.82, 1], [1450, 0.94, 2]];
  layers.forEach(([R, shade, L], li) => {
    for (let i = 0; i <= SEG; i++) {
      const a = i / SEG * Math.PI * 2, hh = 38 + ridged(Math.cos(a) * 900 + L * 777, Math.sin(a) * 900 + L * 311, 4) * 150 * (0.8 + 0.1 * L);
      P.push(Math.cos(a) * R, hh, Math.sin(a) * R, Math.cos(a) * R, -40, Math.sin(a) * R); C.push(shade, shade, shade, 1, 1, 1);
      if (i < SEG) { const k = (li * (SEG + 1) + i) * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new T.Mesh(g, horizonMat); m.frustumCulled = false; m.renderOrder = -1; m.onBeforeRender = () => horizonMat.color.copy(scene.fog.color); scene.add(m); return m;
})();
let terrainCollider = world.createCollider(RAPIER.ColliderDesc.heightfield(TERRAIN_ROWS - 1, TERRAIN_ROWS - 1, terrainHeights, { x: TERRAIN_SIZE, y: 1, z: TERRAIN_SIZE }).setFriction(0.9));
const sea = new T.Mesh(new T.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), new T.MeshPhysicalMaterial({ color: 0x0a5a78, metalness: 0.35, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 }));
sea.position.set(0, -1.5, 0); sea.receiveShadow = true; scene.add(sea); horizonRing.visible = false;

/* 3D downtown district models removed - the original generated grid city (blocks, roads, markings, traffic lanes) is back. */
const DISTRICTS = [];
const ZONES = DISTRICTS.map(d => d.zr);
const zoneHit = (x, z, m = 0) => { for (let i = 0; i < ZONES.length; i++) { const q = ZONES[i]; if (x > q.x0 - m && x < q.x1 + m && z > q.z0 - m && z < q.z1 + m) return true; } return false; };
const zoneBlock = (cx, cz) => { for (const q of ZONES) { const wx = Math.min(cx + B / 2, q.x1) - Math.max(cx - B / 2, q.x0), wz = Math.min(cz + B / 2, q.z1) - Math.max(cz - B / 2, q.z0); if (wx > 0 && wz > 0 && wx * wz > 0.2 * B * B) return true; } return false; };
const cityCut = (ax, pos) => {   // distance ranges (m along a straight grid road) that lie inside a district: the old road mesh + collider slabs are left out there
  const cut = []; for (const q of ZONES) { if (ax === 0 ? (pos > q.x0 - 10 && pos < q.x1 + 10) : (pos > q.z0 - 10 && pos < q.z1 + 10)) cut.push(ax === 0 ? [q.z0 - 3 + HALF, q.z1 + 3 + HALF] : [q.x0 - 3 + HALF, q.x1 + 3 + HALF]); }
  return cut.length ? { cut, samples: 200 } : { samples: 32, collisionSegments: 2 };
};
function drawDistricts(ctx, project) {   // district street plan on the minimap / full map: street-coloured rectangle + dark building footprints
  ctx.fillStyle='#4b705b';ctx.beginPath();
  for(const {x,z} of cityParks){
    for(const [i,[dx,dz]] of [[-28,-28],[28,-28],[28,28],[-28,28]].entries()){
      const [u,v]=project(x+dx,z+dz);if(i)ctx.lineTo(u,v);else ctx.moveTo(u,v);
    }
    ctx.closePath();
  }
  ctx.fill();
  for (const d of DISTRICTS) { if (d.failed) continue; const q = d.zr; ctx.fillStyle = '#566379'; ctx.beginPath();
    [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]].forEach(([x, z], i) => { const [a, b] = project(x, z); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); }); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#243044'; ctx.beginPath(); const W = d.wb;
    for (let i = 0; i < W.length; i += 4) { const A = project(W[i], W[i + 2]), Bq = project(W[i + 1], W[i + 2]), C = project(W[i + 1], W[i + 3]), D = project(W[i], W[i + 3]); ctx.moveTo(A[0], A[1]); ctx.lineTo(Bq[0], Bq[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(D[0], D[1]); ctx.closePath(); }
    ctx.fill(); }
}

// A kidney-shaped central avenue joins the existing intersections at street level.
const civicPath=Array.from({length:96},(_,i)=>{
  const a=i*Math.PI/48;
  return [176*Math.cos(a)+39*Math.sin(2*a)-14,.21,110*Math.sin(a)+.35*176*Math.cos(a)+18*Math.cos(2*a)];
});
function civicDistance(x,z){
  let nearest=Infinity;
  for(let i=0;i<civicPath.length;i++){
    const a=civicPath[i],b=civicPath[(i+1)%civicPath.length],dx=b[0]-a[0],dz=b[2]-a[2];
    const t=clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz),0,1);
    nearest=Math.min(nearest,Math.hypot(x-a[0]-t*dx,z-a[2]-t*dz));
  }
  return nearest;
}
const civicLots=[], cafePlazas=[], cityParks=[];

// Block-scale residential districts. All dimensions are metres, with street-facing facades.
const streetscape={walls:[[],[]],colors:[[],[]],roofs:[],roofColors:[],stone:[],wood:[],garden:[],paths:[],metal:[],windows:[],windowsLit:[],doors:[],trim:[],signs:[]};
function residentialBlock(cx,cz,kind,i,j){
 const g=streetscape,seed=mb(1807+i*71+j),palettes=[[0xb98265,0xaa6653,0xc49677],[0xa9b5a0,0xccbda4,0xbdc3b7],[0xd4c1ac,0xb69e88,0x9eaba7]];
 const row=kind===0,court=kind===2,n=row?4:court?2:3,spacing=row?10.1:court?19:13.4;
 for(const side of [-1,1]){
 const angle=side===1?0:Math.PI,z0=cz+side*(court?14:16);
 for(let k=0;k<n;k++){
  const x0=cx+(k-(n-1)/2)*spacing,w=row?9.65:court?15.7:9.2,depth=court?12.2:9.8,floors=court?3:row?2:1+(k+i+j)%2,h=floors*3+.6;
  const put=(list,x,y,z,a,b,c)=>list.push(M4(x0+side*x,y,z0+side*z,a,b,c,angle));
  const cladding=row||court?1:0;
  put(g.walls[cladding],0,.32+h/2,0,w,h,depth);g.colors[cladding].push(palettes[kind][(k+j)%3]);const homeCol=fixedBox(x0,.32+h/2,z0,w/2,h/2,depth/2);if(!court)houseIntegrity.set(homeCol.handle,{health:29});
  if(court){put(g.trim,0,h+.48,0,w+.45,.33,depth+.45);put(g.metal,0,h+.92,-1,w*.36,.84,3);}
  else {put(g.roofs,0,h+.32,0,w+.7,row?2:2.7,depth+.8);g.roofColors.push(row?0x59534e:[0x505960,0x855848,0x626a60][(i+k)%3]);put(g.stone,w*.29,h+1.52,-1,.83,2.15,1);}
  const face=depth/2,doorX=row?-w*.28:0;
  put(g.doors,doorX,1.59,face+.05,1.28,2.46,.12);put(g.trim,doorX,2.98,face+.75,2.18,.21,1.62);put(g.paths,doorX,.385,face+1.02,2.03,.13,2.1);
  const walk=28-Math.abs(z0-cz)-face-2;put(g.paths,doorX,.34,face+2+walk/2,1.22,.045,walk);
  for(let fl=0;fl<floors;fl++)for(const x of [-w*.29,0,w*.29]){
   if(!fl&&Math.abs(x-doorX)<1)continue;const y=2.04+3*fl;
   put(g.trim,x,y,face+.045,1.98,1.76,.12);put(seed()<.26?g.windowsLit:g.windows,x,y,face+.124,1.75,1.54,.085);put(g.trim,x,y,face+.18,.075,1.56,.07);
   if(fl>0&&(court||seed()<.62)){put(g.stone,x,y-.93,face+.62,2.35,.16,1.08);put(g.metal,x,y-.48,face+1.12,2.35,.62,.08);for(const railX of [-.9,0,.9])put(g.metal,x+railX,y-.47,face+.83,.07,.58,.07);}
   else if(!court&&fl===0&&seed()<.42){put(g.wood,x,y-1.08,face+.52,2.25,.16,.82);put(g.garden,x,y-.91,face+.52,1.95,.18,.5);}
  }
  if(!court){put(g.garden,w*.29,.86,face+1.03,2.6,1,1.16);put(g.wood,w*.5+.3,.81,face+2,.15,.94,3.6);}
 }
 }
 // A pedestrian garden runs through the middle of each block.
 g.paths.push(M4(cx,.343,cz,54,.06,2.2));
 for(const dx of [-18,0,18]){trees.push([cx+dx,cz+4.5]);g.garden.push(M4(cx+dx,.75,cz-4.2,5.2,.86,1.9));}
 if((i+j)%3===0)g.signs.push([cx+22,cz+25,kind]);
}

let neighborhoodGlass;
const tiers = [2, 3, 6, 10, 16, 26], tierSpecs = tiers.map(() => []);
const bases = [], baseCols = [], trees = [], poles = [], marketStalls = [], superSpecs = [], houseSpecs = [], SUPER_H = [140, 210, 290];
const shopTypes = [
  {name:'HARBOR BAKERY', fascia:'#325957', trim:0x53776c, h:7.6},
  {name:'PARKSIDE BOOKS', fascia:'#66483c', trim:0xab7859, h:8.4},
  {name:'NORTHLINE CYCLE WORKS', fascia:'#394954', trim:0x799094, h:6.5},
  {name:'CORNER PROVISIONS', fascia:'#635347', trim:0xb59259, h:7.1}
];
const serviceLots=[];
const foundryLots=[];
const shopLots = shopTypes.map(() => []);
for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
  const cx = (i - CENTER) * P, cz = (j - CENTER) * P, d = Math.hypot(i - CENTER, j - CENTER) * 0.55, market = i === CENTER + 2 && j === CENTER - 2, park = !market && rnd() < 0.16 && d > 1.2; if (i < 3 && j < 3) continue; if (cbHit(cx, cz) || zoneBlock(cx, cz)) continue; /* block carved for the curved boulevard / replaced by a downtown district */
  if(civicDistance(cx,cz)<49 && !(i===CENTER && j===CENTER) && !market){civicLots.push([cx,cz]);continue;}
  bases.push(M4(cx, 0.15, cz)); baseCols.push(market ? 0xa9997b : park ? 0x4c7a3f : 0x8c8c88); fixedBox(cx, 0.15, cz, B / 2, 0.15, B / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) poles.push([cx + sx * 27, cz + sz * 27, sx, sz]);
  if (i === CENTER && j === CENTER) { landmark(cx, cz); continue; }
  if (i === CENTER + 6 && j === CENTER) { ferris(cx, cz); continue; }
  if (market) { for (const ox of [-18, 0, 18]) for (const oz of [-14, 14]) marketStalls.push({ x: cx + ox, z: cz + oz, col: [0xd84343, 0x3577bd, 0xe7b744, 0x3f9267][marketStalls.length % 4] }); continue; }
  if(i>=2 && i<=5 && j>=11 && j<=15){
    foundryLots.push({x:cx,z:cz,side:(i+j)%2?1:-1,index:i+j});baseCols[baseCols.length-1]=0x827e74;continue;
  }
  if(!park && !market && i>3 && i<15 && j>3 && j<15 && Math.abs(cx)+Math.abs(cz)>200 && (i+j)%4===0 && serviceLots.length<5 && serviceLots.every(p=>Math.hypot(cx-p.x,cz-p.z)>220)){
    serviceLots.push({x:cx,z:cz});baseCols[baseCols.length-1]=0x777c79;continue;
  }
  const district=i>=CENTER-5&&i<=CENTER-2&&j>=CENTER-1&&j<=CENTER+1?0:i>=CENTER+2&&i<=CENTER+5&&j>=CENTER&&j<=CENTER+3?1:i>=CENTER-1&&i<=CENTER+2&&j>=CENTER+3&&j<=CENTER+5?2:-1;
  if(district>=0&&!park){baseCols[baseCols.length-1]=district===1?0x819072:0x999889;residentialBlock(cx,cz,district,i,j);continue;}
  if (park) {
    cityParks.push({x:cx,z:cz,court:(i+2*j)%3===0});
    baseCols[baseCols.length-1]=0x758361;
    for(let k=0;k<9;k++){
      const x=(k%3-1)*13+(rnd()-.5)*3, z=18+rnd()*1.5;
      trees.push(k<6?[cx+x,cz+(k<3?-z:z)]:[cx+z,cz+x]);
    }
    continue;
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) trees.push([cx + sx * 26, cz + sz * 14]);
  if (d < 2.3 && rnd() < 0.7) {   // downtown core: one stepped supertall instead of four mid-rises
    const v = Math.floor(rnd() * 3); superSpecs.push({ x: cx, z: cz, v, fx: 0.92 + rnd() * 0.08, fz: 0.92 + rnd() * 0.08, col: new T.Color().setHSL(0.52 + rnd() * 0.1, 0.2 + rnd() * 0.1, 0.55 + rnd() * 0.22) });
    fixedBox(cx, 0.3 + 13, cz, 17, 13, 17); fixedBox(cx, 0.3 + SUPER_H[v] / 2, cz, 12, SUPER_H[v] / 2, 12); continue;
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const t = clamp(Math.round(5 - d * 1.1 + (rnd() - .5) * 3), 0, 5), fx = 0.78 + rnd() * 0.22, fz = 0.78 + rnd() * 0.22, H = tiers[t] * 4;
    const col = new T.Color().setHSL(0.08 + rnd() * 0.1, 0.12 + rnd() * 0.12, 0.62 + rnd() * 0.3);
    if (t < 2 && (i+j)%3!==1 && sx===(j%2?1:-1) && sz===(i%2?1:-1)) {
      const type=(i*3+j)%4, x=cx+sx*13, z=cz+sz*13, h=shopTypes[type].h;
      shopLots[type].push({x,z,sz});
      houseIntegrity.set(fixedBox(x,.3+h/2,z,9.6,h/2,8.8).handle,{health:44});
      continue;
    }
    if (t < 2) { for (const a of [-1, 1]) for (const b of [-1, 1]) { const hx = cx + sx * 13 + a * 5.5, hz = cz + sz * 13 + b * 5.5; houseSpecs.push({ x: hx, z: hz, r: ((rnd() * 4) | 0) * Math.PI / 2, col: new T.Color().setHSL(.07 + rnd()*.09, 0.10 + rnd() * 0.14, 0.75 + rnd() * 0.18), roof: new T.Color([0x8a4f3e, 0x555e64, 0x70665d, 0x68554e][(rnd() * 4) | 0]), ch: rnd() < 0.7 }); houseIntegrity.set(fixedBox(hx,.3+3.2,hz,4.6,3.2,4.6).handle,{health:29}); } continue; }
    tierSpecs[t].push({ x: cx + sx * 13, z: cz + sz * 13, fx, fz, col, sx, sz });
    fixedBox(cx + sx * 13, 0.3 + H / 2, cz + sz * 13, 11 * fx, H / 2, 11 * fz);
  }
}

// Turn the reserved service lots into small neighborhood fuel stops.
if (serviceLots.length) {
  const canopy = [], columns = [], pumps = [], pumpScreens = [], islands = [], signs = [];
  const box = new T.BoxGeometry(1, 1, 1);
  const canopyMat = new T.MeshStandardMaterial({ color: 0xd8d4c8, roughness: 0.72, metalness: 0.12 });
  const columnMat = new T.MeshStandardMaterial({ color: 0x5e6462, roughness: 0.62, metalness: 0.38 });
  const pumpMat = new T.MeshStandardMaterial({ color: 0xe7e2d5, roughness: 0.55, metalness: 0.16 });
  const screenMat = new T.MeshStandardMaterial({ color: 0x202c30, emissive: 0x16333a, emissiveIntensity: 0.32 });
  const islandMat = new T.MeshStandardMaterial({ color: 0xaaa79c, roughness: 0.9 });
  serviceLots.forEach(({ x, z }, i) => {
    canopy.push(M4(x, 5.35, z, 28, 0.62, 18));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) columns.push(M4(x + sx * 12.5, 2.75, z + sz * 7.5, 0.42, 5.2, 0.42));
    for (const sx of [-1, 1]) {
      const px = x + sx * 5.2;
      islands.push(M4(px, 0.39, z, 3.8, 0.32, 2.2));
      pumps.push(M4(px, 1.57, z, 1.12, 2.05, 0.86));
      pumpScreens.push(M4(px, 2.03, z + 0.45, 0.72, 0.38, 0.08));
      for (const dz of [-1.25, 1.25]) columns.push(M4(px, 0.88, z + dz, 0.17, 1.08, 0.17));
    }
    signs.push({ x: x + (i % 2 ? -17 : 17), z: z - 7, side: i % 2 ? -1 : 1 });
  });
  inst(box, canopyMat, canopy, null, false);
  inst(box, columnMat, columns, null, false);
  inst(box, islandMat, islands, null, false);
  inst(box, pumpMat, pumps, null, false);
  inst(box, screenMat, pumpScreens, null, false);
  const signPost = [], signBoards = [];
  signs.forEach(({ x, z, side }) => {
    signPost.push(M4(x, 2.1, z, 0.22, 4.1, 0.22));
    signBoards.push(M4(x, 4.25, z, 2.4, 1.1, 0.22, side > 0 ? 0 : Math.PI));
  });
  inst(box, columnMat, signPost, null, false);
  inst(box, new T.MeshStandardMaterial({ color: 0x31534a, emissive: 0x102019 }), signBoards, null, false);
}

// Add bins and utility cabinets along a rotating selection of block-side sidewalks.
{
  const bins = [], cabinets = [];
  const box = new T.BoxGeometry(1, 1, 1);
  for (const base of bases) {
    const cx = base.elements[12], cz = base.elements[14];
    const i = Math.round(cx / P) + CENTER, j = Math.round(cz / P) + CENTER;
    if ((i * 7 + j * 3) % 4 !== 0) continue;
    const side = (i + j) % 2 ? 1 : -1;
    const z = cz + ((i + j) % 3 - 1) * 7;
    bins.push(M4(cx + side * 32, 0.78, z, 0.86, 1.25, 0.76));
    bins.push(M4(cx + side * 32, 0.76, z + 1.15, 0.82, 1.2, 0.72));
    if ((i + j) % 3 === 0) cabinets.push(M4(cx - side * 32, 0.95, cz - 6, 1.45, 1.6, 0.9));
  }
  if (bins.length) inst(box, new T.MeshStandardMaterial({ color: 0x3d6660, roughness: 0.7 }), bins, null, false);
  if (cabinets.length) inst(box, new T.MeshStandardMaterial({ color: 0x666d6b, roughness: 0.78, metalness: 0.18 }), cabinets, null, false);
}

// Clip paving to the crescent and the intersecting streets so the full residual lot is usable.
{
 const xyz=[],idx=[],uv=[],flowerbeds=[];
 const clearance=(x,z)=>Math.min(civicDistance(x,z)-9.35,cbDist(x,z)-12, ...RL.map(q=>Math.min(Math.abs(x-q),Math.abs(z-q))-10.8));
 function clipped(tri){
   const out=[];for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3];if(a[2]>=0)out.push(a);if((a[2]>=0)!==(b[2]>=0)){const t=a[2]/(a[2]-b[2]);out.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t),0]);}}
   if(out.length<3)return;const n=xyz.length/3;for(const p of out){xyz.push(p[0],.105,p[1]);uv.push(p[0]/6,p[1]/6);}
   for(let i=1;i<out.length-1;i++)idx.push(n,n+i+1,n+i);
 }
 for(const [cx,cz] of civicLots){
   const rows=[];for(let iz=0;iz<=14;iz++){const row=[];for(let ix=0;ix<=14;ix++){const x=cx-28+ix*4,z=cz-28+iz*4;row.push([x,z,clearance(x,z)]);}rows.push(row);}
   for(let z=0;z<14;z++)for(let x=0;x<14;x++){const a=rows[z][x],b=rows[z][x+1],c=rows[z+1][x],d=rows[z+1][x+1];clipped([a,b,d]);clipped([a,d,c]);}
   for(const [ox,oz] of [[0,-21],[0,21],[-21,0],[21,0],[0,0]]){
     const x=cx+ox,z=cz+oz;if(clearance(x,z)<3.6)continue;
     flowerbeds.push(M4(x,.26,z,2.3,.27,1.65));trees.push([x,z]);
   }
 }
 const tile=cvTex(g=>{g.fillStyle='#aba89b';g.fillRect(0,0,256,256);for(let y=0;y<8;y++)for(let x=-1;x<8;x++){const v=155+((x*37+y*9+64)%22);g.fillStyle='rgb('+v+','+(v-2)+','+(v-9)+')';g.fillRect(x*42+(y%2)*21,y*32,41,31);}},1);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();const groundCover=new T.Mesh(geo,new T.MeshStandardMaterial({map:tile,roughness:.88}));groundCover.receiveShadow=true;scene.add(groundCover);
 inst(new T.CylinderGeometry(1,1,1,24),new T.MeshStandardMaterial({color:0x65794b}),flowerbeds,null,false);
}

for(let i=0;i<civicPath.length;i+=3){
 const [x,,z]=civicPath[i],b=civicPath[(i+1)%civicPath.length],l=Math.hypot(b[0]-x,b[2]-z);
 const side=i%2?1:-1,nx=side*(b[2]-z)/l,nz=-side*(b[0]-x)/l,px=x+nx*11.5,pz=z+nz*11.5;
 if(!inGridStrip(px,pz,11)&&cbDist(px,pz)>CB_W/2+1)poles.push([px,pz,-nx,-nz]);
}
DISTRICTS.forEach(d => d.poles.forEach(p => poles.push(p)));
for (let i = 0; i < CB_PTS.length; i += 3) { const a = CB_PTS[(i + CB_PTS.length - 1) % CB_PTS.length], b = CB_PTS[i], c = CB_PTS[(i + 1) % CB_PTS.length], l = Math.hypot(c.x - a.x, c.z - a.z) || 1, sx = (c.z - a.z) / l, sz = -(c.x - a.x) / l;
  for (const sg of [-1, 1]) { const x = b.x + sx * sg * (CB_W / 2 + 8), z = b.z + sz * sg * (CB_W / 2 + 8); if (!inGridStrip(x, z, 16) && cbDist(x, z) > CB_W / 2 + 6) trees.push([x, z]); } }
const entMat = new T.MeshStandardMaterial({ color: 0x536c70, metalness:.28, roughness:.23, emissive: 0xc7a486, emissiveIntensity: 0 }), roofMat = new T.MeshStandardMaterial({ color: 0x331111, emissive: 0xff3a2a, emissiveIntensity: 0 });
tierSpecs.forEach((s, t) => {
  if (!s.length) return; const H = tiers[t] * 4, g = new T.BoxGeometry(22, H, 22), uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 22 / (t>=4?18:8), uv.getY(k) * H / (t>=4?27:8));
  inst(g, t >= 4 ? winMat2 : winMat, s.map(b => M4(b.x, 0.3 + H / 2, b.z, b.fx, 1, b.fz)), s.map(b => b.col));
  if (t >= 3) inst(new T.SphereGeometry(0.5, 8, 6), roofMat, s.map(b => M4(b.x, 0.3 + H + 0.9, b.z)), null, false);
  if (t >= 3) { const hh = H * 0.28, g2 = glassBox(22,hh,22); inst(g2, winMat2, s.map(b => M4(b.x, 0.3 + H + hh / 2, b.z, b.fx * 0.68, 1, b.fz * 0.68)), s.map(b => b.col)); if (t === 5) inst(new T.CylinderGeometry(0.3, 0.8, 40, 8), new T.MeshStandardMaterial({ color: 0xcccccc, metalness: 1, roughness: 0.3 }), s.map(b => M4(b.x, 0.3 + H + hh + 20, b.z)), null); }
  const trim=[], entrances=[], glass=[], roofUnits = [];
  const rooftop=.3+H*(t>=3?1.28:1);
  s.forEach(b => {
    if (rnd() < 0.58) {
      const x=b.x+(rnd()-.5)*7, width=2.4+rnd()*1.4, height=1.1+rnd()*1.5;
      roofUnits.push(M4(x,rooftop+height/2,b.z+3,width,height,2+rnd()*1.5));
    }
    const hx=11*b.fx,hz=11*b.fz,face=b.z+b.sz*hz;
    entrances.push(M4(b.x,4.05,face+b.sz*.82,hx*1.6,.27,1.75));
    glass.push(M4(b.x,2.12,face+b.sz*.04,hx*1.55,3.45,.1));
    for(let bay=-2;bay<=2;bay++)trim.push(M4(b.x+bay*hx*.39,2.12,face+b.sz*.12,.17,3.48,.2));
    if(t<4) {
      for(let y=7.9;y<H;y+=8) trim.push(M4(b.x,.3+y,b.z,hx*2+.34,.26,hz*2+.34));
    } else {
      for(const side of [-1,1])trim.push(M4(b.x+side*(hx-.45),.3+H/2,b.z,.42,H,hz*2+.33));
    }
    trim.push(M4(b.x,rooftop+.14,b.z,hx*(t>=3?1.38:2.02),.28,hz*(t>=3?1.38:2.02)));
  });
  const unit=new T.BoxGeometry(1,1,1);
  inst(unit,new T.MeshStandardMaterial({color:t<4?0xc4b6a4:0x83979a,roughness:.67}),trim,null,false);
  inst(unit,new T.MeshStandardMaterial({color:0x546363,metalness:.32,roughness:.45}),entrances,null);
  inst(unit,entMat,glass,null,false);
  if (roofUnits.length) inst(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0x555a60, roughness: 0.75, metalness: 0.2 }), roofUnits, null, false);
  if (t < 2) inst(new T.BoxGeometry(22.4,.55,22.4), new T.MeshStandardMaterial({ color: 0x505b63, roughness: 0.85 }), s.map(b => M4(b.x, 0.3 + H + .25, b.z, b.fx, 1, b.fz)), null); else inst(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: 0x555a60, roughness: 0.8 }), s.flatMap(b => [M4(b.x + 4, 0.3 + H + 0.8, b.z - 3, 4 * b.fx, 1.6, 3), M4(b.x - 5, 0.3 + H + 0.5, b.z + 4, 2.4, 1, 2.4)]), null);
});
/* ===== v3.4: detached houses (hip roofs, chimneys, porches) + street furniture (hydrants, bins) ===== */
{
 collectHouses=true;const g=streetscape,cube=new T.BoxGeometry(1,1,1),surface=(color,roughness=.85)=>new T.MeshStandardMaterial({color,roughness});
 const outline=new T.Shape();outline.moveTo(-.5,0);outline.lineTo(.5,0);outline.lineTo(0,1);outline.closePath();
 const roof=new T.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false});roof.translate(0,0,-.5);
 g.walls.forEach((walls,k)=>{
   const cladding=cvTex(ctx=>drawCladding(ctx,k===1,256,256),2);
   inst(cube,new T.MeshStandardMaterial({map:cladding,roughness:.92}),walls,g.colors[k]);
 });
 inst(roof,surface(0xffffff),g.roofs,g.roofColors);
 neighborhoodGlass=new T.MeshStandardMaterial({color:0x3a4e59,roughness:.26,metalness:.28,emissive:0xffcf91,emissiveIntensity:0});inst(cube,neighborhoodGlass,g.windowsLit,null,false);
 for(const [list,col] of [[g.stone,0xaca299],[g.wood,0x877460],[g.garden,0x597358],[g.paths,0xc1bbae],[g.metal,0x4f5a5b],[g.windows,0x314752],[g.doors,0x42534e],[g.trim,0xe2d9c9]])inst(cube,surface(col),list,null);
 const names=['BRICK ROW','MAPLE GARDENS','PARK COURT'];for(let k=0;k<3;k++){
 const cv=document.createElement('canvas');cv.width=512;cv.height=96;const ctx=cv.getContext('2d');ctx.fillStyle='#254a48';ctx.fillRect(0,0,512,96);ctx.strokeStyle='#adc3ab';ctx.lineWidth=4;ctx.strokeRect(5,5,502,86);ctx.fillStyle='#fff4da';ctx.textAlign='center';ctx.font='bold 48px Arial';ctx.fillText(names[k],256,65);const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
 const signs=g.signs.filter(p=>p[2]===k);
 inst(new T.BoxGeometry(.12,2.4,.12),surface(0x515a58),signs.map(([x,z])=>M4(x,1.5,z)),null,false);
 inst(new T.PlaneGeometry(3.1,.58),new T.MeshStandardMaterial({map,side:T.DoubleSide}),signs.map(([x,z])=>M4(x,2.75,z)),null,false);
 }
}

if (houseSpecs.length) {
  const box = new T.BoxGeometry(1,1,1);
  const finish = new T.MeshStandardMaterial({color:0xe6dfd0,roughness:.85});
  const hipRoof = new T.ConeGeometry(6.92,3.4,4).rotateY(Math.PI/4);
  const triangle = new T.Shape(); triangle.moveTo(-4.9,0);triangle.lineTo(4.9,0);triangle.lineTo(0,3);triangle.closePath();
  const gableRoof = new T.ExtrudeGeometry(triangle,{depth:9.8,bevelEnabled:false}).translate(0,0,-4.9);
  const roofMaterial = new T.MeshStandardMaterial({color:0xffffff,roughness:.92});
  cottageFacades.forEach((wall,k)=>{
    const houses=houseSpecs.filter(h=>(Math.abs(Math.round(h.x/15)+Math.floor(h.z/39))%2)===k);
    if (!houses.length) return;
    inst(box,wall,houses.map(h=>M4(h.x,3.5,h.z,9.2,6.4,9.2,h.r)),houses.map(h=>h.col));
    inst(k?hipRoof:gableRoof,roofMaterial,houses.map(h=>M4(h.x,k?8.4:6.7,h.z,1,1,1,h.r)),houses.map(h=>h.roof));
  });
  inst(box,finish,houseSpecs.map(h=>M4(h.x,6.66,h.z,9.72,.22,9.72,h.r)),null,false);
  const atDoor = (h,y,z,w,height,d) => M4(h.x+Math.sin(h.r)*z,y,h.z+Math.cos(h.r)*z,w,height,d,h.r);
  inst(box,new T.MeshStandardMaterial({color:0x465654,roughness:.78}),houseSpecs.map(h=>atDoor(h,1.55,4.64,1.4,2.5,.13)),null,false);
  inst(new T.BoxGeometry(0.9, 2.6, 0.9), new T.MeshStandardMaterial({ color: 0x8a5a48, roughness: 0.9 }), houseSpecs.filter(h => h.ch).map(h => M4(h.x + 1.8, 0.3 + 7.6, h.z + 1.2)), null, false);
  inst(new T.BoxGeometry(2.6, 0.25, 1.6), new T.MeshStandardMaterial({ color: 0xb9b5aa, roughness: 0.9 }), houseSpecs.map(h => M4(h.x + Math.sin(h.r) * 5.4, 0.43, h.z + Math.cos(h.r) * 5.4, 1, 1, 1, h.r)), null, false);
}
shopTypes.forEach((type,k)=>{
  const lots=shopLots[k]; if(!lots.length)return;
  const front = facadeMaterial((g,night)=>{
    if(night){g.fillStyle='#020304';g.fillRect(0,0,512,256);}else drawCladding(g,true,512,256);
    for(let bay=0;bay<5;bay++)sash(g,29+bay*101,21,51,48,night,(bay+k)%3===0);
    g.fillStyle=night?'#171511':type.fascia;g.fillRect(0,95,512,42);
    g.fillStyle=night?'#bcab8b':'#f2e7d2';g.font='bold 23px Georgia';g.textAlign='center';g.fillText(type.name,256,124);
    for(const [x,w] of [[14,164],[193,65],[274,224]]) {
      const glass=g.createLinearGradient(x,143,x+w,235);
      glass.addColorStop(0,night?'#847153':'#384d54');glass.addColorStop(1,night?'#b18c5d':'#8c9b94');
      g.fillStyle=glass;g.fillRect(x,145,w,88);
      g.fillStyle=night?'#292526':'#535c5a';g.fillRect(x,162,w,3);
      g.fillRect(x+w*.54,145,3,88);
      if(w>100){
        const random=mb(29+k*31+x);
        for(let j=0;j<14;j++){
          const bx=x+5+random()*(w-18),height=8+random()*17;
          g.fillStyle=night?'#3b3430':['#8a7157','#656c5f','#705d55'][j%3];
          g.fillRect(bx,229-height,5+random()*9,height);
        }
      }
    }
  });
  const box=new T.BoxGeometry(1,1,1), h=type.h;
  const transforms=(y,z,w,height,depth,x=0)=>lots.map(b=>M4(b.x+b.sz*x,y,b.z+b.sz*z,w,height,depth,b.sz>0?0:Math.PI));
  inst(box,cottageFacades[1],transforms(.3+h/2,0,19.2,h,17.6),null);
  inst(new T.PlaneGeometry(1,1),front,transforms(.3+h/2,8.812,19.2,h,1),null,false);
  const metal=new T.MeshStandardMaterial({color:type.trim,roughness:.66,metalness:.15});
  inst(box,metal,transforms(.3+h*.465,9.22,19.48,.18,.95),null);
  inst(box,metal,transforms(.43+h,0,19.65,.32,18.1),null);
  inst(box,new T.MeshStandardMaterial({color:0x737b79,roughness:.9}),transforms(h+1.05,-2.8,4.1,1.2,2.6,3.3),null);
});
collectHouses=false;
// Recreation grounds occupy the open blocks inside the original sidewalk loops.
{
  const paving=[], timber=[], steel=[], beds=[], bedsColor=[], courts=[], rims=[];
  for(const {x,z,court} of cityParks){
    for(const sign of [-1,1]){
      paving.push(M4(x,.32,z+sign*24,50,.04,2.2),M4(x+sign*24,.32,z,2.2,.04,46));
      for(const dx of [-8,8]){
        const bx=x+dx,bz=z+sign*21.5;
        timber.push(M4(bx,.83,bz,2.2,.11,.53),M4(bx,1.18,bz+sign*.24,2.2,.48,.09));
        for(const leg of [-.76,.76])steel.push(M4(bx+leg,.55,bz,.11,.48,.45));
        fixedBox(bx,.68,bz,1.1,.36,.29);
      }
    }
    if(court){
      courts.push(M4(x,.35,z));
      for(const sign of [-1,1]){
        steel.push(M4(x,.32+1.74,z+sign*14.9,.14,3.48,.14),M4(x,3.71,z+sign*14.2,.12,.13,1.4));
        beds.push(M4(x,3.88,z+sign*13.5,1.8,1.05,.09));bedsColor.push(0xe6e4d4);
        rims.push(M4(x,3.39,z+sign*13.16));
        fixedBox(x,2.06,z+sign*14.9,.09,1.74,.09);
      }
    }else{
      paving.push(M4(x,.33,z,48,.05,2.3),M4(x,.33,z,2.3,.05,48));
      for(const dx of [-8,8])for(const dz of [-8,8]){
        const bx=x+dx,bz=z+dz;
        timber.push(M4(bx,.54,bz,10,.43,5.4));
        beds.push(M4(bx,.77,bz,9.72,.07,5.12));bedsColor.push(0x584b38);
        for(let row=0;row<5;row++){
          beds.push(M4(bx,.95,bz+(row-2)*.87,9.1,.39,.53));
          bedsColor.push([0x889451,0x667e49,0x846950][(row+(dx>0?1:0))%3]);
        }
        fixedBox(bx,.53,bz,5,.21,2.7);
      }
    }
  }
  const box=new T.BoxGeometry(1,1,1), finish=color=>new T.MeshStandardMaterial({color,roughness:.85});
  inst(box,finish(0xbbae95),paving,null,false);inst(box,finish(0x977754),timber,null);
  inst(box,finish(0x475458),steel,null);inst(box,finish(0xffffff),beds,bedsColor);
  const courtMap=cvTex(g=>{
    g.fillStyle='#6a807b';g.fillRect(0,0,256,256);g.fillStyle='#996950';g.fillRect(18,12,220,232);
    g.lineWidth=1.5;g.strokeStyle='#e5dbbd';g.strokeRect(18,12,220,232);
    g.beginPath();g.moveTo(18,128);g.lineTo(238,128);g.stroke();
    g.beginPath();g.ellipse(128,128,23,14,0,0,Math.PI*2);g.stroke();
    for(const end of [12,244]){
      const dir=end<128?1:-1,y=end+dir*45;
      g.strokeRect(97,end,62,dir*45);g.beginPath();g.ellipse(128,y,24,15,0,0,Math.PI*2);g.stroke();
      g.beginPath();g.ellipse(128,end,81,59,0,dir>0?0:Math.PI,dir>0?Math.PI:2*Math.PI);g.stroke();
    }
  });
  inst(new T.PlaneGeometry(18,30).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:courtMap,roughness:.94}),courts,null,false);
  inst(new T.TorusGeometry(.24,.033,5,15).rotateX(Math.PI/2),finish(0xb64b2e),rims,null,false);
}
{
  const cityP = poles.filter(p => Math.abs(p[0]) < 780 && Math.abs(p[1]) < 780);
  inst(new T.CylinderGeometry(0.16, 0.2, 0.75, 10), new T.MeshStandardMaterial({ color: 0xc8261f, roughness: 0.5, metalness: 0.3 }), cityP.map(([x, z, sx, sz]) => M4(x - sx * 1.6, 0.68, z - sz * 0.4)), null, false);
  inst(new T.CylinderGeometry(0.34, 0.3, 0.95, 12), new T.MeshStandardMaterial({ color: 0x2f4b3c, roughness: 0.7, metalness: 0.3 }), cityP.map(([x, z, sx, sz]) => M4(x - sx * 0.4, 0.78, z - sz * 1.7)), null, false);
}
{ /* downtown supertalls: 3 height classes x (podium, shaft, crown, spire, beacon), instanced per part; UVs scaled so windows keep their real size */
  function towerShaft(v,h){ const r=[8,14,5][v]; const g=new T.CylinderGeometry(v===2?13:15.6,16.4,h,r,1,false,Math.PI/r); const uv=g.attributes.uv; for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*5,uv.getY(i)*h/27); return g; }
  const box = (w, h) => { const g = new T.BoxGeometry(w, h, w), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * w / 8, u.getY(k) * h / 8); return g; };
  const spireMat = new T.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.8, roughness: 0.3 }), beaconMat = new T.MeshBasicMaterial({ color: 0xff2a20 }), podCol = new T.Color(0xa7a49c);
  SUPER_H.forEach((Ht, v) => {
    const s = superSpecs.filter(b => b.v === v); if (!s.length) return; const sh = Ht - 48, cols = s.map(b => b.col);
    inst(new T.BoxGeometry(1,0.32,1), spireMat, s.flatMap(b=>Array.from({length:6},(_,i)=>M4(b.x,3.8+i*4.2,b.z,34.9*b.fx,1,34.9*b.fz))),null,false);
    inst(box(34, 26), winMat, s.map(b => M4(b.x, 0.3 + 13, b.z, b.fx, 1, b.fz)), s.map(() => podCol));
    inst(towerShaft(v,sh), winMat2, s.map(b => M4(b.x, 0.3 + 26 + sh / 2, b.z, b.fx, 1, b.fz)), cols);
    inst(new T.CylinderGeometry(6,12,22,v===1?12:5,1,false,.33), crownTrim, s.map(b => M4(b.x, 0.3 + 26 + sh + 11, b.z, b.fx, 1, b.fz)), cols);
    inst(new T.BoxGeometry(0.32, 12, 0.32), spireMat, s.map(b => M4(b.x, 0.3 + Ht + 6, b.z)), null, false);
    inst(new T.SphereGeometry(1.2, 8, 6), beaconMat, s.map(b => M4(b.x, 0.3 + Ht + 12.4, b.z)), null, false);
  });
}
inst(new T.BoxGeometry(B, 0.3, B), new T.MeshStandardMaterial({ roughness: 0.95 }), bases, baseCols);
if (marketStalls.length) {
  const counterMat = new T.MeshStandardMaterial({ color: 0x68472f, roughness: 0.8 });
  const canopyMap = cvTex(g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); for (let x = 0; x < 256; x += 32) { g.fillStyle = x % 64 ? 'rgba(255,255,255,.28)' : 'rgba(20,24,28,.2)'; g.fillRect(x, 0, 16, 256); } }, 1);
  const canopyMat = new T.MeshStandardMaterial({ map: canopyMap, roughness: 0.7, side: T.DoubleSide });
  const counters = marketStalls.map(s => M4(s.x, 0.78, s.z));
  const awnings = marketStalls.map(s => M4(s.x, 2.45, s.z, 1, 1, 1, -0.08));
  const stallColors = marketStalls.map(s => s.col), posts = [];
  marketStalls.forEach(s => { fixedBox(s.x, 0.78, s.z, 3.5, 0.575, 2); for (const ox of [-3.35, 3.35]) for (const oz of [-2, 2]) posts.push(M4(s.x + ox, 1.55, s.z + oz)); });
  inst(new T.BoxGeometry(7, 1.15, 4), counterMat, counters, null);
  const trays=[],produce=[],produceColors=[],fruitRandom=mb(8851);
  for(const stall of marketStalls)for(let tray=0;tray<4;tray++){
    const x=stall.x+(tray-1.5)*1.5,z=stall.z+.55;
    trays.push(M4(x,1.43,z,1.36,.17,1.48));
    for(let j=0;j<4;j++)for(let k=0;k<4;k++){
      const size=.12+fruitRandom()*.05;
      produce.push(M4(x+(j-1.5)*.29,1.53+size*.42,z+(k-1.5)*.32,size,size*.85,size));
      produceColors.push([0xb64932,0x9aab54,0xe6a140,0x748c45][tray]);
    }
  }
  inst(new T.BoxGeometry(1,1,1),counterMat,trays,null,false);
  inst(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.76}),produce,produceColors,false);
  inst(new T.BoxGeometry(7.7, 0.22, 4.8), canopyMat, awnings, stallColors);
  inst(new T.BoxGeometry(0.12, 2.3, 0.12), new T.MeshStandardMaterial({ color: 0x3e444c, metalness: 0.6, roughness: 0.4 }), posts, null);
  const marketSign = cvTex(g => { g.fillStyle = '#26323a'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#f6e5ad'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('CITY MARKET', 128, 45); }, 1);
  const signMat = new T.MeshBasicMaterial({ map: marketSign, side: T.DoubleSide });
  const sign = new T.Mesh(new T.PlaneGeometry(22, 4), signMat); sign.position.set((CENTER + 2 - CENTER) * P, 3.3, (CENTER - 2 - CENTER) * P - 28); scene.add(sign);
  const marketLampMat = new T.MeshStandardMaterial({ color: 0xffe6aa, emissive: 0xffb84f, emissiveIntensity: 0.6 });
  inst(new T.SphereGeometry(0.2, 10, 8), marketLampMat, marketStalls.map(s => M4(s.x, 2.85, s.z)), null, false);
}

// trees
captureProps='tree';trees.forEach(([x,z],i)=>breakableColliders.set(fixedBox(x,2,z,.35,2,.35).handle,{kind:'tree',i}));
inst(new T.CylinderGeometry(0.2, 0.3, 4, 8), new T.MeshStandardMaterial({ color: 0x5b4130, roughness: 1 }), trees.map(([x, z]) => M4(x, 2.3, z)), null);
// Small overlapping sprays leave gaps between the branches and break up the crown silhouette.
const canopyLeaves=cvTex(g=>{
  const r=mb(1940);
  for(let cluster=0;cluster<190;cluster++){
    const x=r()*256,y=r()*256,a=r()*Math.PI*2,l=23+r()*18;
    for(let leaf=0;leaf<17;leaf++){
      const t=r(),w=1.1+r()*2.2,px=x+Math.cos(a)*t*15+(r()-.5)*13,py=y+Math.sin(a)*t*15+(r()-.5)*12;
      g.fillStyle='hsl('+(78+19*r())+',24%,'+(l+7*t)+'%)';
      // Wrap each spray so the foliage tile has no bare seams.
      const u=(px+256)%256,v=(py+256)%256;
      g.beginPath();g.ellipse(u,v,w,w*.52,a+(r()-.5)*1.8,0,Math.PI*2);g.fill();
    }
  }
},2);
// Secondary branch structure and clustered crowns, batched across the city.
{
  const limbs=[], leaves=[], colors=[], up=new T.Vector3(0,1,0);
  trees.forEach(([x,z],index)=>{
    const narrow=index%3===1, radius=narrow?1.12:2.1, height=narrow?1.7:1;
    for(let j=0;j<5;j++){
      const a=index*2.4+j*2.39996, dx=Math.cos(a)*radius, dz=Math.sin(a)*radius;
      const base=new T.Vector3(x,2.65+j*0.25,z), end=new T.Vector3(x+dx,4.45+j*0.39*height,z+dz);
      const delta=end.clone().sub(base);
      limbs.push(new T.Matrix4().compose(base.clone().lerp(end,0.5),new T.Quaternion().setFromUnitVectors(up,delta.clone().normalize()),new T.Vector3(1,delta.length(),1)));
      leaves.push(M4(end.x,end.y+0.5,end.z,1.1+radius*0.17,height,1.1,a));
      colors.push(new T.Color([0xa3ad8a,0xbfc19b,0xb0b395,0x949e85,0xcfc3a0][index%5]).multiplyScalar(.82+j*.07));
    }
  });
  inst(new T.CylinderGeometry(0.065,0.16,1,6),new T.MeshStandardMaterial({color:0x675242,roughness:1}),limbs,null);
  const crown=new T.IcosahedronGeometry(1.55,1), pos=crown.attributes.position;
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),k=1+0.20*Math.sin(x*12+y*7)*Math.cos(z*15);pos.setXYZ(i,x*k,y*k,z*k);}
  crown.computeVertexNormals();inst(crown,new T.MeshStandardMaterial({map:canopyLeaves,alphaTest:.32,side:T.DoubleSide,roughness:.97}),leaves,colors);
}

// Instanced foliage cards extend the solid crown with individual leaf clusters.
const summerFoliage=(()=>{
 const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d'),r=mb(4409);
 for(let branch=0;branch<23;branch++){const a=r()*6.283,tx=128+Math.cos(a)*(40+70*r()),ty=125+Math.sin(a)*(35+76*r());
 g.strokeStyle='#526143';g.lineWidth=1.7;g.beginPath();g.moveTo(128,150);g.quadraticCurveTo(tx,147,tx,ty);g.stroke();
 for(let k=0;k<42;k++){const f=r(),x=lerp(128,tx,f)+(r()-.5)*36,y=lerp(147,ty,f)+(r()-.5)*35;
 const l=24+r()*23+(1-y/256)*9;g.fillStyle='hsl('+(83+17*r())+',38%,'+l+'%)';g.beginPath();g.ellipse(x,y,2+r()*3,1.25+r()*2,a+r(),0,6.283);g.fill();}}
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;const cards=[],tints=[];
 trees.forEach(([x,z],i)=>{for(let j=0;j<10;j++){const a=j*2.399+i*.71,radius=.55+1.38*r(),y=4.88+1.85*r();cards.push(M4(x+radius*Math.cos(a),y,z+radius*Math.sin(a),3.2+r(),3+r(),1,a+.4));tints.push(new T.Color().setHSL(.24+r()*.03,.18,.68+r()*.11));}});
 const mesh=inst(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({map:tex,alphaTest:.44,roughness:.92,side:T.DoubleSide}),cards,tints,false);mesh.receiveShadow=true;return mesh;
})();

captureProps=null;
const armMat = new T.MeshStandardMaterial({ color: 0x2c3036, metalness: 0.7, roughness: 0.4 });
function lampArms(pm, lm) { const a = [], p = new T.Vector3(), l = new T.Vector3(), d = new T.Vector3(), q = new T.Quaternion(), z = new T.Vector3(0, 0, 1);
  for (let i = 0; i < pm.length && i < lm.length; i++) { p.setFromMatrixPosition(pm[i]); l.setFromMatrixPosition(lm[i]); p.y += 4.5; d.subVectors(l, p); const len = d.length(); if (len < 0.2) continue;
    q.setFromUnitVectors(z, d.clone().normalize()); a.push(new T.Matrix4().compose(p.clone().add(l).multiplyScalar(0.5), q.clone(), new T.Vector3(1, 1, len))); }
  if (a.length) inst(new T.BoxGeometry(0.14, 0.14, 1), armMat, a, null, false); }
// street lights (+ night light pools)
captureProps='lamp';poles.forEach(([x,z],i)=>breakableColliders.set(world.createCollider(RAPIER.ColliderDesc.cylinder(4.5,.2).setTranslation(x,4.5,z)).handle,{kind:'lamp',i}));
inst(new T.CylinderGeometry(0.075, 0.15, 9, 12), new T.MeshStandardMaterial({ color: 0x2c3036, metalness: 0.7, roughness: 0.4 }), poles.map(([x, z]) => M4(x, 4.5, z)), null);
const lampMat = new T.MeshStandardMaterial({ color: 0xf3ead2, emissive: 0xffc980, emissiveIntensity: 0.1 });
const lampHousingMat = new T.MeshStandardMaterial({ color: 0x23272d, metalness: 0.65, roughness: 0.4 });
let _lampHG = null, _lampLG = null;
function lampHeads(mats) {   // v3.4 downtown lantern: tapered cap + glowing lens disc, used on every street, highway and mountain road
  if (!_lampHG) { const cap = new T.CylinderGeometry(0.2, 0.5, 0.2, 14).translate(0, 0.06, 0), fin = new T.SphereGeometry(0.13, 10, 6).translate(0, 0.2, 0), ring = new T.CylinderGeometry(0.52, 0.52, 0.045, 14).translate(0, -0.05, 0);
    const merge = gs => { const P = [], N = [], I = []; let o = 0; for (const g of gs) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); } for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o); o += p.count; } const m = new T.BufferGeometry(); m.setAttribute('position', new T.Float32BufferAttribute(P, 3)); m.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); m.setIndex(I); return m; };
    _lampHG = merge([cap, fin, ring]); _lampLG = new T.CylinderGeometry(0.4, 0.4, 0.05, 16).translate(0, -0.1, 0); }
  inst(_lampHG, lampHousingMat, mats, null, false); inst(_lampLG, lampMat, mats, null, false); }
lampHeads(poles.map(([x, z, sx, sz]) => M4(x + sx * 0.9, 9.1, z + sz * 0.9)));
lampArms(poles.map(([x, z]) => M4(x, 4.5, z)), poles.map(([x, z, sx, sz]) => M4(x + sx * 0.9, 9.1, z + sz * 0.9)));
captureProps=null;
const poolMat = new T.MeshBasicMaterial({ map: cvTex(g => { const f=g.createRadialGradient(128,128,2,128,128,126); f.addColorStop(0,"#ffefd6"); f.addColorStop(0.45,"#817262"); f.addColorStop(1,"#000"); g.fillStyle=f; g.fillRect(0,0,256,256); },1), color: 0xffc89c, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
inst(new T.CircleGeometry(10, 20).rotateX(-Math.PI / 2), poolMat, poles.map(([x, z, sx, sz]) => M4(x + sx * 4, 0.06, z + sz * 4)), null, false).receiveShadow = false;

// road markings
const dashes = [];
for (const r of RL) for (let t = -HALF + 10; t < HALF - 10; t += 9) {
  if (RL.some(q => Math.abs(t - q) < 17)) continue;
  if (civicDistance(r,t)>10 && cbDist(r, t) > CB_W / 2 + 1.5 && !zoneHit(r, t, 6)) dashes.push(M4(r, 0.18, t)); if (civicDistance(t,r)>10 && cbDist(t, r) > CB_W / 2 + 1.5 && !zoneHit(t, r, 6)) dashes.push(M4(t, 0.18, r, 1, 1, 1, Math.PI / 2));
}
const wornPaint = cvTex(g => {
  const random = mb(931); g.fillStyle = '#e8e5d8'; g.fillRect(0,0,256,256);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = i % 4 ? '#cbc9c0' : '#787974';
    g.fillRect(random()*256,random()*256,1+random()*3,1+random()*5);
  }
}, 1);
const dashMat = new T.MeshStandardMaterial({ color: 0xe8b654, map: wornPaint, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const streetWhite = dashMat.clone(); streetWhite.color.set(0xf2f0e9);
inst(new T.PlaneGeometry(.22, 4).rotateX(-Math.PI / 2), dashMat, dashes, null, false);
const zebra = [], stopBars = [];
for (const a of RL) for (const b of RL) {
  if (cbDist(a,b) < CB_W / 2 + 24 || civicDistance(a,b) < 34 || zoneHit(a,b,22)) continue;
  for (const s of [-1,1]) {
    for (let k = -8.8; k <= 8.81; k += 1.6) {
      zebra.push(M4(a+k,.18,b+s*16), M4(a+s*16,.18,b+k,1,1,1,Math.PI/2));
    }
    stopBars.push(M4(a+s*5,.18,b+s*19), M4(a+s*19,.18,b-s*5,1,1,1,Math.PI/2));
  }
}
inst(new T.PlaneGeometry(.73, 3.3).rotateX(-Math.PI / 2), streetWhite, zebra, null, false);
inst(new T.PlaneGeometry(8.5, .38).rotateX(-Math.PI / 2), streetWhite, stopBars, null, false);

// Cast iron covers sit flush with the road, inside occasional street bays.
{
  const cover=cvTex(g=>{
    g.fillStyle='#595650';g.fillRect(0,0,256,256);
    for(const [r,color,w] of [[122,'#302f2c',8],[115,'#858078',3],[107,'#383835',3],[69,'#77736a',3]]){
      g.beginPath();g.arc(128,128,r,0,Math.PI*2);g.strokeStyle=color;g.lineWidth=w;g.stroke();
    }
    for(let y=28;y<232;y+=15)for(let x=24+(y%2)*6;x<232;x+=17){
      if(Math.hypot(x-128,y-128)>100)continue;
      g.fillStyle='#969086';g.fillRect(x,y,7,2);g.fillStyle='#353431';g.fillRect(x,y+2,7,2);
    }
  },1);
  const covers=[];
  RL.forEach((x,i)=>RL.forEach((z,j)=>{
    if((i*7+j*3)%5!==0 || civicDistance(x+3,z+25)<11 || cbDist(x+3,z+25)<14)return;
    covers.push(M4(x+3,.158,z+25));
  }));
  inst(new T.CircleGeometry(.39,28).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:cover,metalness:.44,roughness:.62}),covers,null,false);
}
// Street aprons meet the block slab at the back and drop to pavement at each crossing.
{
  const walk = [], drains = [], pos = [], uv = [], idx = [];
  for (const [x, lip] of [[-28,.17],[-26,.17],[-22.2,.17],[-20.5,.30],[20.5,.30],[22.2,.17],[26,.17],[28,.17]]) {
    const n = pos.length / 3;
    for (const [z,y] of [[28,.30],[29.73,lip],[29.96,lip-.018],[29.98,.09]]) {
      pos.push(x,y,z); uv.push((x+28)/3,(z-28)/3);
    }
    if (n) for (let i = n-4; i < n-1; i++) idx.push(i,i+1,i+4,i+4,i+1,i+5);
  }
  const apron = new T.BufferGeometry();
  apron.setAttribute('position',new T.Float32BufferAttribute(pos,3)); apron.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  apron.setIndex(idx); apron.computeVertexNormals();
  const concrete = cvTex(g => {
    const r=mb(937); g.fillStyle='#aba79c'; g.fillRect(0,0,256,256);
    for(let i=0;i<8500;i++){g.fillStyle=r()<.5?'#a09d93':'#b5b1a5';g.fillRect(r()*256,r()*256,2,2);}
    g.fillStyle='#726e66';g.fillRect(0,0,2,256);g.fillStyle='#c1bcaf';g.fillRect(2,0,1,256);
  },1);
  const iron = cvTex(g => {
    g.fillStyle='#6a6860';g.fillRect(0,0,256,256);g.fillStyle='#494842';g.fillRect(5,5,246,246);
    g.fillStyle='#242623';for(let y=20;y<238;y+=26)for(let x=16;x<210;x+=79)g.fillRect(x,y,65,12);
    g.fillStyle='#969182';for(const x of [10,240])for(const y of [10,240])g.fillRect(x,y,5,5);
  },1);
  for (const base of bases) {
    const cx=base.elements[12],cz=base.elements[14];
    for(let j=0;j<4;j++){
      const yaw=j*Math.PI/2,dx=Math.sin(yaw),dz=Math.cos(yaw);
      walk.push(M4(cx,0,cz,1,1,1,yaw));
      drains.push(M4(cx+dx*30.55+dz*17,.176,cz+dz*30.55-dx*17,1,1,1,yaw));
    }
  }
  inst(apron,new T.MeshStandardMaterial({map:concrete,roughness:.94}),walk,null,false);
  inst(new T.PlaneGeometry(1.16,.56).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:iron,metalness:.44,roughness:.72}),drains,null,false);
}

// Freight crates are stacked on the two loading aprons at the south edge of town.
const crates=[],crateM=new T.Matrix4();
for(const cx of [-200,440])for(const side of [-1,1])for(let row=0;row<3;row++)for(let level=0;level<(row===1?2:1);level++){
  const x=cx+side*6.8,z=825+row*1.05,y=terrainMesh(x,z)+.63+level*.82;
  const box=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(x,y,z));
  world.createCollider(RAPIER.ColliderDesc.cuboid(.48,.4,.45).setMass(25).setFriction(.68).setRestitution(.12),box);crates.push(box);
}
const packingWood=cvTex(g=>{
  const random=mb(521);g.fillStyle='#aa8660';g.fillRect(0,0,256,256);
  for(let y=0;y<256;y+=32){g.fillStyle='#705b43';g.fillRect(0,y,256,2);}
  for(let i=0;i<700;i++){g.fillStyle=random()<.5?'rgba(77,55,35,.26)':'rgba(223,197,151,.35)';g.fillRect(random()*256,random()*256,3+random()*67,1);}
  for(const x of [6,232]){g.fillStyle='#96734f';g.fillRect(x,0,18,256);g.fillStyle='#4c4a40';for(let y=9;y<256;y+=32)g.fillRect(x+8,y,3,3);}
  g.fillStyle='#d7ccac';g.fillRect(32,116,71,47);g.fillStyle='#4a463b';
  for(let x=39;x<94;x+=4)g.fillRect(x,124,1+random()*2,20);g.fillRect(39,150,33,2);
},1);
const crateMesh=inst(new T.BoxGeometry(.96,.8,.9),new T.MeshStandardMaterial({map:packingWood,roughness:.91}),crates.map(()=>new T.Matrix4()),null);
crateMesh.frustumCulled = false;

