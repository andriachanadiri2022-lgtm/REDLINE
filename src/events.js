const events = {
  speed:{name:'Orbital speed trap',road:'hwy-orbital',location:'City',start:.025,gates:[.079],brief:'Build speed on the north straight. Your speed at the timing line is your score.',xp:70},
  time:{name:'North Peak hill climb',road:'mtn-north',location:'North Peak',start:.16,gates:[.22,.29,.36,.43],brief:'Follow the pass through four timing gates. The clock starts when you move.',xp:140},
  gates:{name:'Crescent checkpoint run',road:'city-crescent',location:'Crescent Quarter',start:.07,gates:[.19,.31,.43,.55,.67,.79,.91],brief:'Catch all seven gates in order before the 90-second clock runs out.',limit:90,xp:100}
};
let activeEvent=null, eventMessageTime=0;
const eventGate=new T.Group(), gateCanvas=document.createElement('canvas');
gateCanvas.width=512;gateCanvas.height=96;
const gateTexture=new T.CanvasTexture(gateCanvas);gateTexture.colorSpace=T.SRGBColorSpace;
const gateSign=new T.Mesh(new T.PlaneGeometry(5.3,.99),new T.MeshBasicMaterial({map:gateTexture,side:T.DoubleSide}));
gateSign.rotation.y=Math.PI;gateSign.position.y=5.6;eventGate.add(gateSign);
const gatePostMat=new T.MeshStandardMaterial({color:0xd64532,metalness:.55,roughness:.45});
const gatePoles=[-1,1].map(()=>new T.Mesh(new T.CylinderGeometry(.075,.14,5.7,10),gatePostMat));
const gateBeam=new T.Mesh(new T.BoxGeometry(1,.14,.13),gatePostMat);
const gateStripe=new T.Mesh(new T.PlaneGeometry(1,.38).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xffbe88,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5}));
eventGate.add(...gatePoles,gateBeam,gateStripe);scene.add(eventGate);eventGate.visible=false;
function bestScore(id) {
  try { const v=Number(localStorage.getItem('redline.best.'+id));return Number.isFinite(v)&&v>0?v:0; } catch {return 0;}
}
function eventScore(id,v) {
  if(id==='speed')return LS.spdUnit==='mph'?Math.round(v*.621371)+' mph':Math.round(v)+' km/h';
  return v.toFixed(2)+' s';
}
function describeEvent(){
  const id=$('eventChoice').value, cfg=events[id], best=bestScore(id);
  $('eventBrief').textContent=cfg?cfg.brief+(best?'  Best '+eventScore(id,best):''):'Explore the island at your own pace.';
  $('eventStart').textContent=cfg?'Start event':'Free drive';
}
function stopEvent(){
  activeEvent=null;eventMessageTime=0;eventGate.visible=false;$('eventHud').hidden=true;
}
function positionGate(run){
  const {cfg,road,index}=run, point=sampleRoad(road,road.length*cfg.gates[index]);
  run.point=point;
  eventGate.position.set(point.x,point.y+.07,point.z);eventGate.rotation.y=point.yaw;
  const half=road.width*.5+.25;
  gatePoles.forEach((mesh,i)=>mesh.position.set(i?half:-half,2.85,0));
  gateBeam.position.y=5.67;gateBeam.scale.x=2*half;
  gateStripe.scale.x=road.width;eventGate.visible=true;
  const ctx=gateCanvas.getContext('2d');ctx.fillStyle='#192026';ctx.fillRect(0,0,512,96);
  ctx.fillStyle='#ff5b43';ctx.fillRect(0,0,12,96);
  ctx.textAlign='center';ctx.font='bold 42px Arial';ctx.fillStyle='#fff';
  ctx.fillText(index===cfg.gates.length-1?'FINISH':'GATE  '+String(index+1).padStart(2,'0'),256,63);
  gateTexture.needsUpdate=true;
}
function launchEvent(){
  const id=$('eventChoice').value,cfg=events[id];
  stopEvent();if(!cfg){play();return;}
  const road=roadById.get(cfg.road),p=sampleRoad(road,cfg.start*road.length,-road.width*.23);
  $('trk').value=cfg.location;
  Object.assign(SPAWN,{x:p.x,y:p.y+1.1,z:p.z,yaw:p.yaw});resetCar();
  activeEvent={id,cfg,road,index:0,time:0,started:false,previous:{...p}};
  positionGate(activeEvent);$('eventHud').hidden=false;$('eventName').textContent=cfg.name;
  $('eventProgress').textContent='Ready · accelerate to start';play();
}
function finishEvent(run,success){
  const score=run.id==='speed'?Math.abs(st.fwd)*3.6:run.time,best=bestScore(run.id);
  const improved=success && (!best||(run.id==='speed'?score>best:score<best));
  if(improved)try{localStorage.setItem('redline.best.'+run.id,String(score));}catch{}
  if(success)awardXP(run.cfg.xp,run.cfg.name);
  $('eventProgress').textContent=success?eventScore(run.id,score)+(improved?' · Personal best':' · Finished'):'Time expired';
  activeEvent=null;eventGate.visible=false;eventMessageTime=8;describeEvent();
}
function stepEvent(dt){
  if(dt<=0)return;
  const run=activeEvent;
  if(!run){if(eventMessageTime>0 && (eventMessageTime-=dt)<=0)$('eventHud').hidden=true;return;}
  const pos=body.translation();
  if(!run.started){if(Math.abs(st.fwd)<.8)return;run.started=true;}
  run.time+=dt;
  if(run.cfg.limit && run.time>run.cfg.limit){finishEvent(run,false);return;}
  const {point,previous}=run,sin=Math.sin(point.yaw),cos=Math.cos(point.yaw);
  const along=p=>(p.x-point.x)*sin+(p.z-point.z)*cos;
  const before=along(previous),now=along(pos);
  if(before<=0 && now>=0 && now>before){
    const t=-before/(now-before);
    const across=(lerp(previous.x,pos.x,t)-point.x)*cos-(lerp(previous.z,pos.z,t)-point.z)*sin;
    if(Math.abs(across)<run.road.width*.5+.25 && Math.abs(lerp(previous.y,pos.y,t)-point.y)<3.5){
      if(++run.index===run.cfg.gates.length){finishEvent(run,true);return;}
      positionGate(run);
    }
  }
  Object.assign(previous,pos);
  const distance=Math.round(Math.hypot(pos.x-run.point.x,pos.z-run.point.z));
  const clock=run.cfg.limit?Math.ceil(run.cfg.limit-run.time)+' s left':run.time.toFixed(1)+' s';
  $('eventProgress').textContent='Gate '+(run.index+1)+' / '+run.cfg.gates.length+'   ·   '+distance+' m   ·   '+clock;
}
$('eventStart').onclick=launchEvent;$('eventChoice').oninput=describeEvent;describeEvent();
