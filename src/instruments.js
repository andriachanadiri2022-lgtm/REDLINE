/* ================= UI ================= */
const segs = []; for (let i = 0; i < 28; i++) { const e = document.createElement('i'); if (i > 22) e.dataset.r = 1; $('rpm').appendChild(e); segs.push(e); }
let lastLit = -1;
let displaySpeed=0;
const speedTickGroup = $('speedTicks'), speedSvgNS = 'http://www.w3.org/2000/svg'; let speedTickUnit = '';
function buildSpeedTicks(unit) {
  speedTickGroup.replaceChildren(); speedTickUnit = unit; const max = unit === 'mph' ? 200 : 320;
  for (let i = 0; i <= 32; i++) {
    const a = (135 + i / 32 * 270) * Math.PI / 180, major = i % 4 === 0, r0 = major ? 59 : 64, r1 = 70;
    const line = document.createElementNS(speedSvgNS, 'line'); line.setAttribute('x1', 110 + Math.cos(a) * r0); line.setAttribute('y1', 88 + Math.sin(a) * r0); line.setAttribute('x2', 110 + Math.cos(a) * r1); line.setAttribute('y2', 88 + Math.sin(a) * r1); line.setAttribute('class', (major ? '' : 'minor') + (i >= 24 ? ' hot' : '')); speedTickGroup.appendChild(line);
    if (major && i % 8 === 0) { const label = document.createElementNS(speedSvgNS, 'text'), value = Math.round(i / 32 * max), lr = 49; label.setAttribute('x', 110 + Math.cos(a) * lr); label.setAttribute('y', 88 + Math.sin(a) * lr); label.textContent = value; speedTickGroup.appendChild(label); }
  }
}
buildSpeedTicks(LS.spdUnit);
function updateHUD() {
  const kmh = Math.abs(st.fwd) * 3.6; const mph = kmh * 0.621371; const show = LS.spdUnit === 'mph' ? mph : kmh; const unit = LS.spdUnit === 'mph' ? 'MPH' : 'KM/H'; displaySpeed += (show-displaySpeed)*(1-Math.exp(-dtG*12)); $('spd').textContent = Math.round(displaySpeed); $('unit').textContent = unit;
  if (speedTickUnit !== LS.spdUnit) buildSpeedTicks(LS.spdUnit);
  const speedRatio = clamp(displaySpeed / (LS.spdUnit === 'mph' ? 200 : 320), 0, 1); $('speedProgress').style.strokeDashoffset = 330 * (1 - speedRatio); $('speedNeedle').setAttribute('transform', 'rotate(' + (135 + speedRatio * 270) + ' 110 88)');
  $('driveMode').textContent = DR.active ? 'DRIFT' : st.braking ? 'BRAKING' : ctl.nos && ctl.up && st.nos > 0.01 ? 'NOS BOOST' : st.thr > 0 ? 'ON THROTTLE' : show > 1 ? 'COAST' : 'READY';
  $('conditionHud').textContent=fogBank>.45?'Fog':RAIN.on&&($('weatherChoice').value==='storm'||($('weatherChoice').value==='dynamic'&&weatherSequence[weatherFront]==='storm'))?'Thunderstorm':RAIN.k>.2?'Rain':cloudCover>.36?'Overcast':'Clear';
  $('hudFuel').textContent='FUEL '+Math.round(st.fuel*100)+'%';
  $('dashSignalL').classList.toggle('lit',LS.blinkLeft);
  $('dashSignalR').classList.toggle('lit',LS.blinkRight);
  $('dashLamp').classList.toggle('lit',!!LS.headlights);
  $('dashPark').classList.toggle('lit',!!(ctl.hb || ctl.space));
  $('hud').style.opacity = LS.hudHide ? 0 : LS.hudOp / 100;
  const g = RC.pad && !ctl.up && !ctl.down && ['P','N'].includes(RC.gear) ? RC.gear : st.fwd < -0.5 || (ctl.down && st.fwd < 0.5) ? 'R' : (kmh < 2 && !ctl.up ? 'N' : st.g); $('gear').textContent = g;
  const lit = Math.round(st.rpm / CAR.rl * 28); if (lit !== lastLit) { segs.forEach((e, i) => e.className = i < lit ? 'l' + (e.dataset.r ? ' r' : '') : ''); lastLit = lit; }
  $('rpmv').textContent = Math.round(st.rpm / 10) * 10; $('cam').textContent = selectedView; { const h = tod * 24; $('tod').textContent = String(h | 0).padStart(2, '0') + ':' + String((h % 1) * 60 | 0).padStart(2, '0'); } $('car').textContent = CAR.n; $('tyr').textContent = Math.round(100 - st.tw * 100) + '% ' + Math.round(st.tt) + 'C'; $('brk').textContent = Math.round(st.bt) + 'C'; $('fuel').textContent = Math.round(st.fuel * 100) + '%'; $('dmg').textContent = Math.round(st.dmg * 100) + '%' + (looseWheels.size?' · WHEEL LOST':''); $('nos').textContent = Math.round(st.nos * 100) + '%'; $('vig').style.opacity = Math.min(1, kmh / 220);
}

