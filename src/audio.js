/* ================= AUDIO (synthesized: V8 engine, turbo, pops, wind, tires, ambience, horn) ================= */
let A = null;
let UI_AUDIO = null, UI_AUDIO_UNLOCKED = false, UI_HOVER_TIME = 0;
function unlockUIAudio() {
  UI_AUDIO_UNLOCKED = true;
  if (!UI_AUDIO) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    UI_AUDIO = new AudioContext();
  }
  if (UI_AUDIO.state === 'suspended') UI_AUDIO.resume();
}
function uiSound(click) {
  if (!UI_AUDIO_UNLOCKED) return;
  unlockUIAudio();
  const ctx = UI_AUDIO; if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = click ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(click ? 520 : 760, now);
  osc.frequency.exponentialRampToValueAtTime(click ? 310 : 620, now + (click ? 0.075 : 0.045));
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(click ? 0.045 : 0.018, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + (click ? 0.095 : 0.055));
  osc.connect(gain); gain.connect(ctx.destination); osc.start(now); osc.stop(now + (click ? 0.1 : 0.06));
}
const uiControl = element => element.closest('button:not([disabled]),select,a,[role="button"]');
addEventListener('pointerdown', unlockUIAudio, { once: true });
addEventListener('keydown', unlockUIAudio, { once: true });
document.addEventListener('pointerover', event => {
  const control = uiControl(event.target);
  if (!control || control.contains(event.relatedTarget) || performance.now() - UI_HOVER_TIME < 65) return;
  UI_HOVER_TIME = performance.now(); uiSound(false);
});
document.addEventListener('pointerdown', event => { if (uiControl(event.target)) uiSound(true); });
document.addEventListener('click', event => { if (event.isTrusted && event.detail === 0 && uiControl(event.target)) uiSound(true); });
// One oscillator period spans two crank revolutions. Each pulse belongs to a cylinder.
const engineVoices=[
  {pulses:[1,.84,.96,.76,1,.88,.94,.8],pipe:1.17,boost:1},
  {pulses:[1,.74,.92,.87,1,.79,.95,.83],pipe:1.4,boost:0},
  {pulses:[1,.89,.94,1,.86,.91],pipe:1.04,boost:.85},
  {pulses:[1,.66,.91,.73,.96,.83,.72,.89],pipe:.76,boost:1.15},
  {pulses:[1,.87,.93,.82,1,.9,.94,.85,.98,.9,.95,.84],pipe:1.26,boost:.35},
  {pulses:[1,.77,.92,.86,.96,.74,.97,.83],pipe:1.12,boost:.75},
  {pulses:[1,.83,.95,.87,.98,.92,.85,1,.89,.95],pipe:1.34,boost:0}
];
function combustionWave(ctx,profile,intake){
  const re=new Float32Array(129),im=new Float32Array(129),p=profile.pulses;
  for(let harmonic=1;harmonic<re.length;harmonic++){
    const order=harmonic/p.length;
    const envelope=Math.exp(-order/(intake?2.7:5.8))/(1+.23*order);
    for(let i=0;i<p.length;i++){
      const phase=2*Math.PI*harmonic*(i+(intake?.02:.055)*(i%2))/p.length;
      re[harmonic]+=p[i]*envelope*Math.cos(phase);im[harmonic]-=p[i]*envelope*Math.sin(phase);
    }
  }
  return ctx.createPeriodicWave(re,im);
}
function impactClatter(shock,material){
  if(!A)return;const x=A.ctx,t=x.currentTime,power=clamp(shock/24,.15,1);
  const metal=material==='lamp'||material==='metal'||material==='barrier';
  for(let i=0;i<3;i++){
    const start=t+.02+i*.059+Math.random()*.024,end=start+.08+power*.10;
    const s=x.createBufferSource(),f=x.createBiquadFilter(),g=x.createGain();
    s.buffer=A.nb;f.type='bandpass';f.Q.value=metal?3.5:1.2;
    f.frequency.setValueAtTime((metal?1800:material==='tree'?430:960)/(1+i*.22),start);
    f.frequency.exponentialRampToValueAtTime(metal?480:210,end);
    g.gain.setValueAtTime(.001,start);g.gain.linearRampToValueAtTime(power*.65/(i+1),start+.004);
    g.gain.exponentialRampToValueAtTime(.001,end);s.connect(f);f.connect(g);g.connect(A.out);s.start(start,Math.random());s.stop(end);
  }
}
function sfxStart() {
  const x = new (window.AudioContext || window.webkitAudioContext)(), c = A = { ctx: x };
  c.out = x.createGain(); c.out.gain.value = 0.7; const comp = x.createDynamicsCompressor(); comp.threshold.value = -17; comp.knee.value = 14; comp.ratio.value = 3.5; comp.attack.value = 0.004; comp.release.value = 0.22; c.out.connect(comp); comp.connect(x.destination);
  const nb = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; c.nb = nb;
  const noise = (type, f, q) => { const s = x.createBufferSource(); s.buffer = nb; s.loop = true; const fl = x.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || 1; const g = x.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(c.out); s.start(); return { fl, g }; };
  const ws = x.createWaveShaper(), cv = new Float32Array(256); for (let i = 0; i < 256; i++) cv[i] = Math.tanh((i / 128 - 1) * 2.5); ws.curve = cv;
  c.lp = x.createBiquadFilter(); c.lp.type = 'lowpass'; c.lp.Q.value = 2; c.mod = x.createGain(); c.eg = x.createGain(); c.eg.gain.value = 0;
  ws.connect(c.lp); c.lp.connect(c.mod); c.mod.connect(c.eg); c.eg.connect(c.out);
  c.ex = x.createOscillator(); c.ex.type = 'triangle'; c.exf = x.createBiquadFilter(); c.exf.type = 'lowpass'; c.exf.Q.value = 2.4; c.exg = x.createGain(); c.exg.gain.value = 0; c.ex.connect(c.exf); c.exf.connect(c.exg); c.exg.connect(c.out); c.ex.start();
  c.combustion=x.createOscillator();c.combustion.connect(ws);c.combustion.start();
  c.intake=x.createOscillator();c.intakeFilter=x.createBiquadFilter();c.intakeFilter.type='bandpass';c.intakeFilter.Q.value=.92;
  c.intakeGain=x.createGain();c.intakeGain.gain.value=0;
  c.intake.connect(c.intakeFilter);c.intakeFilter.connect(c.intakeGain);c.intakeGain.connect(c.out);c.intake.start();
  c.waveCache=new Map();c.t0=x.currentTime;
  c.turbo = x.createOscillator(); c.tg = x.createGain(); c.tg.gain.value = 0; c.turbo.connect(c.tg); c.tg.connect(c.out); c.turbo.start();
  c.wind = noise('lowpass', 600); c.road = noise('lowpass', 220); c.skid = noise('bandpass', 2200, 7); c.amb = noise('lowpass', 160); c.amb.g.gain.value = 0.05;
  c.trf = x.createOscillator(); c.trf.type = 'sawtooth'; const tl = x.createBiquadFilter(); tl.frequency.value = 260; c.trg = x.createGain(); c.trg.gain.value = 0; c.trf.connect(tl); tl.connect(c.trg); c.trg.connect(c.out); c.trf.start();
  c.hn = [440, 554].map(f => { const o = x.createOscillator(); o.type = 'square'; o.frequency.value = f; const g = x.createGain(); g.gain.value = 0; o.connect(g); g.connect(c.out); o.start(); return g; });
}
function sfxExtra(slip) {
  const c = A; if (!c) return; const x = c.ctx, t = x.currentTime, mk = (type, f, q) => { const s = x.createBufferSource(); s.buffer = c.nb; s.loop = true; const fl = x.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = x.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(c.out); s.start(); return { fl, g }; };
  if (!c.gw) { c.gw = x.createOscillator(); c.gw.type = 'sawtooth'; c.gwf = x.createBiquadFilter(); c.gwf.type = 'bandpass'; c.gwf.Q.value = 8; c.gwg = x.createGain(); c.gwg.gain.value = 0; c.gw.connect(c.gwf); c.gwf.connect(c.gwg); c.gwg.connect(c.out); c.gw.start(); c.ik = mk('bandpass', 800, 2); c.sq = mk('bandpass', 5200, 12); c.lastO = ''; }
  const sn = CAR.snd, spd = Math.abs(st.fwd), thr = Math.abs(st.thr), gr = GEAR[st.g];
  c.gw.frequency.setTargetAtTime(60 + spd * sn.gw * gr, t, 0.05); c.gwf.frequency.setTargetAtTime(200 + spd * sn.gw * gr * 2, t, 0.05); c.gwg.gain.setTargetAtTime(Math.min(1, spd / 50) * sn.gwv * (camMode ? 1.6 : 0.7), t, 0.1);
  c.ik.fl.frequency.setTargetAtTime(600 + st.rpm * 0.4, t, 0.05); c.ik.g.gain.setTargetAtTime(thr * (st.rpm / CAR.rl) * 0.18 * (camMode ? 1.3 : 0.8), t, 0.05);
  c.sq.g.gain.setTargetAtTime(st.braking && spd > 8 ? Math.min(0.1, spd * 0.003) : 0, t, 0.1);
  const key = CAR.id + (camMode ? 'in' : 'out'); if (c.lastO !== key) { c.lastO = key; if(!c.waveCache.has(CAR.id))c.waveCache.set(CAR.id,[false,true].map(intake=>combustionWave(x,engineVoices[CAR.id],intake)));
    const [exhaust,intake]=c.waveCache.get(CAR.id);c.combustion.setPeriodicWave(exhaust);c.intake.setPeriodicWave(intake); c.lp.Q.value = sn.q; c.out.gain.setTargetAtTime(+$('vol').value / 100 * (camMode ? 0.9 : 1), t, 0.1); }

}
function sfxPop(v) { const c = A, x = c.ctx, s = x.createBufferSource(), g = x.createGain(), f = x.createBiquadFilter(); s.buffer = c.nb; f.type = 'bandpass'; f.frequency.value = 180 + Math.random() * 300; f.Q.value = 1.5; g.gain.setValueAtTime(v, x.currentTime); g.gain.exponentialRampToValueAtTime(0.001, x.currentTime + 0.09); s.connect(f); f.connect(g); g.connect(c.out); s.start(x.currentTime, Math.random()); s.stop(x.currentTime + 0.1); }
function sfxBump(v) { if (!A) return; sfxPop(clamp(v / 12, 0.2, 1.2)); const x = A.ctx, o = x.createOscillator(), g = x.createGain(); o.frequency.setValueAtTime(110, x.currentTime); o.frequency.exponentialRampToValueAtTime(40, x.currentTime + 0.25); g.gain.setValueAtTime(clamp(v / 15, 0.2, 0.8), x.currentTime); g.gain.exponentialRampToValueAtTime(0.001, x.currentTime + 0.3); o.connect(g); g.connect(A.out); o.start(); o.stop(x.currentTime + 0.3); }
function sfxUpdate(slip) {
  const c = A; if (!c) return; const t = c.ctx.currentTime, thr = Math.abs(st.thr), spd = Math.abs(st.fwd), voice=engineVoices[CAR.id];
  const elapsed=t-c.t0;
  const rpm=elapsed<.40?210+65*Math.sin(elapsed*42):elapsed<1?lerp(Math.max(st.rpm,1700),st.rpm,(elapsed-.40)/.60):st.rpm;
  const cycle=Math.max(1,rpm/120),rev=clamp(rpm/CAR.rl,0,1.1),base=cycle*voice.pulses.length;
  c.combustion.frequency.setTargetAtTime(cycle,t,.027);c.intake.frequency.setTargetAtTime(cycle,t,.032);
  c.intakeFilter.frequency.setTargetAtTime((310+rev*680+thr*730)*voice.pipe,t,.08);
  c.intakeGain.gain.setTargetAtTime((.016+thr*.14)*(.32+rev)*(camMode?.62:1),t,.055);
  c.ex.frequency.setTargetAtTime(base * 0.5, t, 0.04); c.exf.frequency.setTargetAtTime((125 + st.rpm * 0.07 + thr * 260) * CAR.snd.br, t, 0.06); c.exg.gain.setTargetAtTime((0.025 + thr * 0.032 + st.rpm / CAR.rl * 0.018) * (camMode ? 0.72 : 1), t, 0.08);
  c.lp.frequency.setTargetAtTime((280 + rpm * .18 + thr * 1600) * (camMode ? .60 : 1.12) * voice.pipe, t, 0.06);
  if (st.g !== c.lg) { c.dip = t + 0.14; c.lg = st.g; if (thr>.2&&rev>.45) sfxPop(.20+rev*.13); }
  if(c.lt>.58&&thr<.42&&rev>.48){
    if(voice.boost){const s=c.ctx.createBufferSource(),f=c.ctx.createBiquadFilter(),g=c.ctx.createGain();s.buffer=c.nb;f.type='bandpass';f.Q.value=.9;
      f.frequency.setValueAtTime(4100,t);f.frequency.exponentialRampToValueAtTime(740,t+.22);
      g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(voice.boost*rev*.32,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.24);
      s.connect(f);f.connect(g);g.connect(c.out);s.start(t,.45);s.stop(t+.25);}
    else if(rev>.69)sfxPop(.18);
  }c.lt=thr;
  c.eg.gain.setTargetAtTime(t < (c.dip || 0) ? 0.04 : 0.13 + thr * 0.22 + rev * 0.04, t, 0.03);
  c.turbo.frequency.setTargetAtTime(2000 + st.rpm * 0.5, t, 0.1); c.tg.gain.setTargetAtTime(thr * Math.pow(st.rpm / CAR.rl, 2) * 0.009 * voice.boost, t, 0.15);
  c.wind.g.gain.setTargetAtTime(Math.pow(Math.min(1, spd / 70), 2) * (camMode?.12:.35), t, 0.1); c.wind.fl.frequency.setTargetAtTime(400 + spd * 14, t, 0.1);
  const rolling=vc.wheelIsInContact(0)||vc.wheelIsInContact(2);
  c.road.fl.frequency.setTargetAtTime(190+spd*(surfaceWater>0.15?24:9),t,.12);
  c.road.g.gain.setTargetAtTime(rolling?Math.min(1,spd/36)*(.28+.15*surfaceWater)*(camMode?.72:1):0,t,.09);
  c.skid.g.gain.setTargetAtTime(slip * 0.45 + (st.braking && rolling ? clamp(spd/26,0,1)*(.025+.07*(1-st.bf)) : 0), t, 0.04); c.skid.fl.frequency.setTargetAtTime(1700 + slip * 700 + Math.random() * 80, t, 0.04);
  const near = clamp(1 - nearTraffic / 45, 0, 1); c.trf.frequency.setTargetAtTime(48 + nearSpeed * 1.2, t, 0.1); c.trg.gain.setTargetAtTime(near * near * 0.08, t, 0.1);
  c.hn.forEach(g => g.gain.setTargetAtTime((keys.KeyH || RC.horn) ? 0.08 : 0, t, 0.01));
}


