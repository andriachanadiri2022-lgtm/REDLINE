// Signal faces and traffic decisions share the same intersection clock.
const junctions = new Map(), signalHeads = [], poleTransforms = [], caseTransforms = [], lensTransforms = [];
const signalColors = [new T.Color(0xff352b), new T.Color(0xffb62c), new T.Color(0x36e4a0)];
const unlitLens = new T.Color(0x292e32);
for (let i=2; i<RL.length-2; i++) for (let j=2; j<RL.length-2; j++) {
  const x=RL[i], z=RL[j];
  if ((i+j)%2 || cbDist(x,z)<38 || civicDistance(x,z)<32 || zoneHit(x,z,22)) continue;
  const phase=(i*3+j*5)%28;
  junctions.set(i*64+j,phase);
  for (const ax of [0,1]) for (const d of [-1,1]) {
    const yaw=ax ? -d*Math.PI/2 : d>0 ? Math.PI : 0;
    const px=x+(ax?-17:-10.75)*d, pz=z+(ax?10.75:-17)*d;
    const fx=Math.sin(yaw), fz=Math.cos(yaw);
    poleTransforms.push(M4(px,2.25,pz));
    caseTransforms.push(M4(px,4.62,pz,1,1,1,yaw));
    for(let color=0;color<3;color++) lensTransforms.push(M4(px+.17*fx,4.98-color*.36,pz+.17*fz,1,1,1,yaw));
    signalHeads.push({ax,phase,last:-1});
    world.createCollider(RAPIER.ColliderDesc.cylinder(2.22,.11).setTranslation(px,2.22,pz));
  }
}
const poleMetal=new T.MeshStandardMaterial({color:0x596168,metalness:.65,roughness:.48});
inst(new T.CylinderGeometry(.085,.12,4.5,8),poleMetal,poleTransforms,null);
inst(rbox(.51,1.23,.33,.09),new T.MeshStandardMaterial({color:0x252e33,roughness:.66}),caseTransforms,null);
const signalLenses=inst(new T.CircleGeometry(.144,16),new T.MeshBasicMaterial({color:0xffffff}),lensTransforms,null,false);
function junctionAspect(phase,ax,time) {
  const t=(time+phase+(ax?14:0))%28;
  return t<10 ? 2 : t<12.5 ? 1 : 0;
}
function drawSignals(time) {
  let dirty=false;
  signalHeads.forEach((head,i)=>{
    const aspect=junctionAspect(head.phase,head.ax,time);
    if(head.last===aspect)return;
    head.last=aspect;dirty=true;
    for(let c=0;c<3;c++)signalLenses.setColorAt(i*3+c,c===aspect?signalColors[c]:unlitLens);
  });
  if(dirty)signalLenses.instanceColor.needsUpdate=true;
}
function signalClearance(car,time) {
  if(car.tn)return Infinity;
  // Bumper stop position precedes the stop stripe. Once committed, clear the junction.
  const nose=19+2.1*car.sl;
  const fi=(car.s+car.d*(nose-.15)-RL[0])/P;
  const cross=car.d>0?Math.ceil(fi):Math.floor(fi);
  const phase=junctions.get(car.ax?cross*64+car.li:car.li*64+cross);
  if(phase===undefined)return Infinity;
  const gap=(RL[cross]-car.s)*car.d-nose;
  if(gap>55)return Infinity;
  const aspect=junctionAspect(phase,car.ax,time);
  if(aspect===2 || (aspect===1 && gap<car.v*.65+car.v*car.v/10))return Infinity;
  return Math.max(0,gap);
}
drawSignals(0);
