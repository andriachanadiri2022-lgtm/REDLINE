const mapImage=new Image(); mapImage.src='assets/island.webp'; await mapImage.decode();
const LAND={cv:mapImage,S:768,EXT:3000};
function connectRoadEnds() {   // ROAD HEALING: a highway / mountain road end with no road within reach gets a smooth connector to the nearest road ahead of it (max 90 m, max 40 links)
  const cell = 64, H = new Map(), key = (x, z) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
  ROAD_NETWORK.forEach(r => { const n = Math.max(2, Math.ceil(r.length / 12)); for (let i = 0; i <= n; i++) { const p = sampleRoad(r, r.length * i / n), k = key(p.x, p.z); if (!H.has(k)) H.set(k, []); H.get(k).push({ x: p.x, y: p.y, z: p.z, r }); } });
  const near = (x, z, self, R) => { let best = null, bd = R * R; for (let cx = Math.floor((x - R) / cell); cx <= Math.floor((x + R) / cell); cx++) for (let cz = Math.floor((z - R) / cell); cz <= Math.floor((z + R) / cell); cz++) for (const q of H.get(cx * 4096 + cz) || []) { if (q.r === self) continue; const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; best = q; } } return best; };
  let made = 0;
  for (const r of ROAD_NETWORK.slice()) {
    if (r.closed || !/^(hwy|mtn)/.test(r.id)) continue;
    for (const end of [0, 1]) {
      if (made >= 40) break;
      const a = sampleRoad(r, end ? r.length : 0), b = sampleRoad(r, end ? r.length - 8 : 8), ux = a.x - b.x, uz = a.z - b.z, ul = Math.hypot(ux, uz) || 1;
      if (near(a.x, a.z, r, r.width * 0.6 + 8)) continue;
      const q = near(a.x, a.z, r, 90); if (!q) continue;
      const dx = q.x - a.x, dz = q.z - a.z, dl = Math.hypot(dx, dz); if (dl < 1 || (dx * ux + dz * uz) / (dl * ul) < 0.1) continue;
      const k = Math.min(30, dl * 0.45);
      addRoad('link-' + r.id + '-' + end, [[a.x, a.y, a.z], [a.x + ux / ul * k, a.y + (q.y - a.y) * 0.3, a.z + uz / ul * k], [q.x, q.y, q.z]], r.width, { samples: Math.max(8, Math.ceil(dl / 6)), lanes: [-r.width * 0.22, r.width * 0.22] }); made++;
    }
  }
  console.info('[roads] linked ' + made + ' dead ends');
}
const POI = [['FOUNDRY ROW',-440,256,'F','#a8704d'],['AIRPORT', 260, 1215, '\u2708', '#6ec6ff'], ['STADIUM', 990, 40, '\u25CE', '#ffb347'], ['CIRCUIT', VX, VZ, '\u2691', '#ffffff'], ['HARBOR', -915, 300, '\u2693', '#5fd0c8'], ['DOWNTOWN', 0, 0, '\u2605', '#ffd24a'],
  ['N. PEAK', ...[-285, -1349], '\u25B2', '#c9d1d9'], ['E. PEAKS', ...[1254, -1254], '\u25B2', '#c9d1d9'], ['W. PEAK', ...[-1254, -1292], '\u25B2', '#c9d1d9'], ['SW PEAK', ...[-2394, 1178], '\u25B2', '#c9d1d9'], ['GREAT LAKE', ...[-817, -456], '\u2248', '#8fdcff'], ['LITTLE LAKE', ...[-1520, -741], '\u2248', '#8fdcff']];
function badge(ctx, x, y, gl, col, r) { ctx.fillStyle = 'rgba(8,12,20,.85)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = col; ctx.stroke(); ctx.fillStyle = col; ctx.font = 'bold ' + Math.round(r * 1.15) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(gl, x, y + 0.5); ctx.textBaseline = 'alphabetic'; }
function mapLabel(ctx, s, x, y) { ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(5,8,13,.9)'; ctx.strokeText(s, x, y); ctx.fillStyle = '#eef2f8'; ctx.fillText(s, x, y); }
function mapDecor(ctx, w, h) {   // legend + compass for the full map
  const L = [['HIGHWAY', '#f0a34a'], ['MOUNTAIN ROAD', '#c9a06c'], ['BOULEVARD', '#d9b45a'], ['HILL ROAD', '#8fb0d6'], ['CITY STREET', '#5a6b82'], ['AIRPORT', '#9ad0e8'], ['ELEVATION CONTOUR', '#d9e6e8']], x0 = 36, y0 = h - 36 - L.length * 15;
  ctx.fillStyle = 'rgba(8,12,20,.8)'; ctx.fillRect(x0 - 8, y0 - 12, 130, L.length * 15 + 14); ctx.font = '9px sans-serif'; ctx.textAlign = 'left';
  L.forEach(([n, c], i) => { ctx.fillStyle = c; ctx.fillRect(x0, y0 + i * 15 - 3, 16, 4); ctx.fillStyle = '#cfd8e6'; ctx.fillText(n, x0 + 24, y0 + i * 15 + 1); });
  ctx.fillStyle = '#eef2f8'; ctx.beginPath(); ctx.moveTo(w - 54, 38); ctx.lineTo(w - 48, 56); ctx.lineTo(w - 54, 52); ctx.lineTo(w - 60, 56); ctx.fill(); ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('N', w - 54, 72);
}
function drawProjectedMapLayer(ctx, image, extent, proj, size = image.width) { const O = proj(-extent, -extent), X = proj(extent, -extent), Z = proj(-extent, extent); ctx.save(); ctx.setTransform((X[0] - O[0]) / size, (X[1] - O[1]) / size, (Z[0] - O[0]) / size, (Z[1] - O[1]) / size, O[0], O[1]); ctx.drawImage(image, 0, 0); ctx.restore(); }
function drawLand(ctx, proj) { drawProjectedMapLayer(ctx, LAND.cv, LAND.EXT, proj, LAND.S); }
function drawTopo(ctx, proj) { if (MM.topo) drawProjectedMapLayer(ctx, MM.topo, LAND.EXT, proj); }
function drawContours(ctx, proj) {
  const rows = TERRAIN_ROWS, stride = 2, step = TERRAIN_STEP, half = TERRAIN_HALF, px = [0, 0, 0, 0], pz = [0, 0, 0, 0];
  ctx.beginPath(); ctx.strokeStyle = 'rgba(224,235,236,.3)'; ctx.lineWidth = 1.5;
  for (let c = 0; c < rows - 1; c += stride) for (let r = 0; r < rows - 1; r += stride) {
    const c1 = Math.min(rows - 1, c + stride), r1 = Math.min(rows - 1, r + stride), i0 = c * rows + r, i1 = c1 * rows + r, i2 = c1 * rows + r1, i3 = c * rows + r1;
    const h0 = terrainHeights[i0], h1 = terrainHeights[i1], h2 = terrainHeights[i2], h3 = terrainHeights[i3], low = Math.min(h0, h1, h2, h3), high = Math.max(h0, h1, h2, h3);
    if (high < 16) continue;
    const x0 = -half + c * step, x1 = -half + c1 * step, z0 = -half + r * step, z1 = -half + r1 * step;
    for (let level = Math.max(16, Math.ceil(low / 16) * 16); level <= high; level += 16) {
      let n = 0, f;
      if ((h0 < level) !== (h1 < level)) { f = (level - h0) / (h1 - h0); px[n] = x0 + (x1 - x0) * f; pz[n++] = z0; }
      if ((h1 < level) !== (h2 < level)) { f = (level - h1) / (h2 - h1); px[n] = x1; pz[n++] = z0 + (z1 - z0) * f; }
      if ((h2 < level) !== (h3 < level)) { f = (level - h2) / (h3 - h2); px[n] = x1 + (x0 - x1) * f; pz[n++] = z1; }
      if ((h3 < level) !== (h0 < level)) { f = (level - h3) / (h0 - h3); px[n] = x0; pz[n++] = z1 + (z0 - z1) * f; }
      for (let i = 1; i < n; i += 2) { const a = proj(px[i - 1], pz[i - 1]), b = proj(px[i], pz[i]); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    }
  }
  ctx.stroke();
}
function drawRoadData(ctx, project, scale, casing) {
  for (const road of ROAD_NETWORK) {
    ctx.strokeStyle = road.id === 'circuit-loop' ? '#e6e9ed' : road.id === 'city-boulevard' ? '#d9b45a' : road.id.startsWith('hwy-') ? '#f0a34a' : road.id.startsWith('mtn-') ? '#c9a06c' : road.id.startsWith('apt-') ? '#9ad0e8' : road.id.startsWith('hill-') || road.id.startsWith('turn-') ? '#8fb0d6' : '#5a6b82';
    ctx.lineWidth = Math.max(0.7, road.width * scale); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
    road.centers.forEach((p, i) => { const [x, y] = project(p.x, p.z); const q = i && road.centers[i - 1]; (i && !zoneHit(p.x, p.z, 4) && !zoneHit(q.x, q.z, 4)) ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    if (casing) { const col = ctx.strokeStyle; ctx.strokeStyle = '#05080d'; ctx.lineWidth += 2.2; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth -= 2.2; }
    ctx.stroke();
  }
}
function drawMap() {
  const fullOpen=$('fullMap').classList.contains('on'),pauseOpen=$('menu').classList.contains('on')&&!$('mapTab').hidden;
  NEWMM(); if ((!fullOpen&&!pauseOpen) || mmT++ % 4) return; const t = body.translation(), fw = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion), Yw = Math.atan2(fw.x, fw.z), sy = Math.sin(Yw), cy = Math.cos(Yw), vv = Math.hypot(body.linvel().x, body.linvel().z), s = 0.36 - Math.min(0.17, vv * 0.0045), g = mmc;
  const mp = (x, z) => { const dx = x - t.x, dz = z - t.z; return [85 + (-dx * cy + dz * sy) * s, 85 - (dx * sy + dz * cy) * s]; };
  g.fillStyle = '#0d2236'; g.fillRect(0, 0, 170, 170); drawLand(g, mp); drawTopo(g, mp); drawDistricts(g, mp); drawRoadData(g, mp, s, true);
  g.fillStyle = '#ffb347'; cars.forEach(c => { if(c.parked||c.wreck)return; const [x, z] = mp(c.x, c.z); g.fillRect(x - 1.5, z - 1.5, 3, 3); });
  g.fillStyle = '#ff3b47'; g.beginPath(); g.moveTo(85, 76); g.lineTo(91, 92); g.lineTo(85, 88); g.lineTo(79, 92); g.fill();
  POI.forEach(([n, x, z, gl, col]) => { const [qx, qy] = mp(x, z); if (Math.hypot(qx - 85, qy - 85) < 74) badge(g, qx, qy, gl, col, 7); });
  g.fillStyle = '#eef2f8'; g.font = 'bold 10px sans-serif'; g.textAlign = 'center'; g.fillText('N', 85 - sy * 76, 89 + cy * 76);
  if (fullOpen||pauseOpen) {
    const w = worldMapCanvas.width, h = worldMapCanvas.height, margin = 48;
    const spanX = Math.max(1, roadBounds.maxX - roadBounds.minX), spanZ = Math.max(1, roadBounds.maxZ - roadBounds.minZ);
    const factor = Math.min((w - margin * 2) / spanX, (h - margin * 2) / spanZ);
    const centerX = (roadBounds.minX + roadBounds.maxX) / 2, centerZ = (roadBounds.minZ + roadBounds.maxZ) / 2;
    const full = (x, z) => [w / 2 + (x - centerX) * factor, h / 2 + (z - centerZ) * factor];
    const drawFull=(ctx,canvas)=>{
      ctx.fillStyle = '#0d2236'; ctx.fillRect(0, 0, canvas.width, canvas.height); drawLand(ctx, full); drawTopo(ctx, full); drawDistricts(ctx, full); drawRoadData(ctx, full, factor); POI.forEach(([n, x, z, gl, col]) => { const [qx, qy] = full(x, z); badge(ctx, qx, qy, gl, col, 9); mapLabel(ctx, n, qx, qy + 21); });
      ctx.fillStyle = '#ffb347'; cars.forEach(c => { if(c.parked||c.wreck)return; const [x, y] = full(c.x, c.z); ctx.fillRect(x - 2, y - 2, 4, 4); });
      if(activeEvent){const p=activeEvent.point,[x,y]=full(p.x,p.z);badge(ctx,x,y,'G','#ed553d',10);}
      const player = body.translation(), [px, py] = full(player.x, player.z);
      const fwd = new T.Vector3(0, 0, 1).applyQuaternion(root.quaternion); ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(fwd.z, fwd.x)); ctx.fillStyle = '#ff3b47'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-7, 6); ctx.lineTo(-3, 0); ctx.lineTo(-7, -6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = 1; ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48); mapDecor(ctx, canvas.width, canvas.height);
    };
    if(fullOpen)drawFull(worldMapCtx,worldMapCanvas);
    if(pauseOpen)drawFull(pauseMapCtx,pauseMapCanvas);
  }
}
