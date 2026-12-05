// Commercial forecourts occupy reserved city blocks. All distances are metres.
const servicePumps=[], plazaJets=[], adPanels=[];
const enamel=new T.MeshStandardMaterial({color:0xcfd2c8,roughness:.47,metalness:.34});
const basalt=new T.MeshStandardMaterial({color:0x293238,roughness:.69});
const canopyTrim=new T.MeshStandardMaterial({color:0xec6745,emissive:0xe04b25,emissiveIntensity:.55});
const cubeForm=new T.BoxGeometry(1,1,1);
function siteBox(x,y,z,w,h,d,mat,collide=false){
 const m=new T.Mesh(cubeForm,mat);m.position.set(x,y,z);m.scale.set(w,h,d);m.receiveShadow=m.castShadow=true;scene.add(m);
 if(collide)fixedBox(x,y,z,w/2,h/2,d/2);return m;
}
function siteSign(label,bg){
 const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d');
 g.fillStyle=bg;g.fillRect(0,0,512,96);g.fillStyle='#fff';g.font='bold 46px Arial';g.textAlign='center';g.fillText(label,256,63);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.MeshBasicMaterial({map:t});
}
const fuelSign=siteSign('NORTHLINE  FUEL','#983e2d'),dealerSign=siteSign('MOTOR  GALLERY','#314752');
const storefrontGlass=new T.MeshPhysicalMaterial({color:0xa3c3c7,metalness:.24,roughness:.12,transparent:true,opacity:.37,depthWrite:false});
const meetPaint=new T.MeshStandardMaterial({color:0xd9d2a6,roughness:.91});
function displayVehicle(key,x,z,yaw){
 const group=new T.Group();
 for(const part of VM[key])if(part.lod!=='far')group.add(new T.Mesh(part.m.geometry,part.m.material));
 group.position.set(x,.36,z);group.rotation.y=yaw;scene.add(group);
 fixedBox(x,1.03,z,1.2,.7,2.5);
}
for(const [i,{x,z}] of serviceLots.entries()){
 const fuel=i%2===0;
 siteBox(x,2.9,z-12,40,5.2,14,basalt,true);
 siteBox(x,3,z-4.91,39,4.4,.09,storefrontGlass);
 for(let u=-18;u<=18;u+=6)siteBox(x+u,2.9,z-4.78,.13,4.9,.23,enamel);
 siteBox(x,5.68,z-4.86,30,1.15,.13,fuel?fuelSign:dealerSign);
 siteBox(x,5.95,z+10,34,.58,15,enamel);siteBox(x,5.92,z+17.57,34,.36,.12,canopyTrim);
 for(const u of [-11,11]){
   siteBox(x+u,3,z+9,.45,5.5,.55,basalt,true);
   if(fuel){siteBox(x+u,.49,z+10,2.5,.35,5,enamel);siteBox(x+u,1.58,z+11.4,1.45,2,.79,enamel,true);siteBox(x+u,1.99,z+11.82,1.16,.61,.065,basalt);servicePumps.push([x+u,z+11.4]);}
   else displayVehicle(familyCars[(i+(u>0?1:0))%familyCars.length],x+u,z+12,.42);
 }
 MM_PLACES.push({n:fuel?'FUEL STATION':i===1?'GALLERY CAR MEET':'MOTOR GALLERY',x,z:z+18,gl:fuel?'F':'G',col:'#df7957'});
 if(i===1){
   for(let bay=0;bay<5;bay++){
     siteBox(x-13+bay*5,.327,z+22,.12,.015,5.4,meetPaint);
     if(bay<3)displayVehicle(familyCars[(i+bay+2)%familyCars.length],x-10.5+bay*5,z+22,0);
   }
   for(let j=0;j<5;j++){
     const visitor=peds[peds.length-1-j];visitor.plaza={r:6};visitor.cx=x-4;visitor.cz=z+17;visitor.t=j*4.3;visitor.floor=.32;
   }
 }
 POI.push([fuel?'FUEL STATION':i===1?'GALLERY CAR MEET':'MOTOR GALLERY',x,z+18,fuel?'F':'G','#df7957']);
}
const adCanvas=document.createElement('canvas');adCanvas.width=768;adCanvas.height=192;
const adContext=adCanvas.getContext('2d'),adTexture=new T.CanvasTexture(adCanvas);adTexture.colorSpace=T.SRGBColorSpace;
const adMaterial=new T.MeshBasicMaterial({map:adTexture});
for(const tower of superSpecs.slice(0,10)){
 const {x,z}=tower;siteBox(x,16,z+17.4,26,6.8,.6,basalt);const screen=new T.Mesh(new T.PlaneGeometry(25.5,6.35),adMaterial);screen.position.set(x,16,z+17.73);scene.add(screen);adPanels.push(screen);
}
const signLight=new T.PointLight(0xff7556,0,34,2);scene.add(signLight);
const fountainSite=cityParks.find(p=>!p.court);
if(fountainSite){
 const {x,z}=fountainSite;
 const basin=solid(new T.CylinderGeometry(3.1,2.93,.55,40),enamel,x,.57,z);world.createCollider(RAPIER.ColliderDesc.cylinder(.28,3.1).setTranslation(x,.57,z));
 solid(new T.CylinderGeometry(2.85,2.85,.03,40),sea.material,x,.86,z);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,points=[];for(let j=0;j<=16;j++){const t=j/16,r=2.3*(1-t);points.push(new T.Vector3(r*Math.cos(a),4*t*(1-t)*1.8,r*Math.sin(a)));}const jet=solid(new T.TubeGeometry(new T.CatmullRomCurve3(points),18,.033,5,false),new T.MeshPhysicalMaterial({color:0xbcdcdf,roughness:.12,transparent:true,opacity:.68}),x,.9,z);plazaJets.push(jet);}
}
const birdGeometry=new T.BufferGeometry();birdGeometry.setAttribute('position',new T.Float32BufferAttribute([0,0,.28,-1,.12,-.14,-.3,0,-.2,0,0,.28,.3,0,-.2,1,.12,-.14],3));
const birds=new T.InstancedMesh(birdGeometry,new T.MeshBasicMaterial({color:0x6c726d,side:T.DoubleSide}),48);birds.frustumCulled=false;scene.add(birds);
const flockPose=new T.Object3D();let lifeClock=0,lastAd=-1;
function islandLife(dt){
 lifeClock+=dt;const t=lifeClock;
 const p=body.translation();
 if(!inMenu&&Math.abs(st.fwd)<.5&&servicePumps.some(([x,z])=>(p.x-x)**2+(p.z-z)**2<25))st.fuel=Math.min(1,st.fuel+dt*.09);
 mooredBoats.forEach((boat,i)=>{boat.position.y=-1.18+.1*Math.sin(t*1.3+i);boat.rotation.z=.044*Math.sin(t*.9+i);});
 const frame=Math.floor(t*8);
 if(frame!==lastAd){
   let closest=null,range=120*120;
   for(const screen of adPanels){const d=screen.position.distanceToSquared(camera.position);if(d<range){closest=screen;range=d;}}
   signLight.intensity=closest?night*115:0;
   if(closest){signLight.position.copy(closest.position);signLight.position.z+=2;signLight.color.setHex([0x73c5d8,0xff825d,0x789aff][Math.floor(t/7)%3]);}
 }
 if(lastAd!==frame && adPanels.some(m=>m.position.distanceToSquared(camera.position)<500**2)){
   lastAd=frame;const titles=['NORTH PEAK','CRESCENT GT','NORTHLINE'],index=Math.floor(t/7)%3,g=adContext;
   g.fillStyle=['#163640','#8b3429','#172b52'][index];g.fillRect(0,0,768,192);
   g.fillStyle='#ffffff21';for(let k=-2;k<8;k++){const x=k*140+(t*42)%140;g.beginPath();g.moveTo(x,0);g.lineTo(x+64,0);g.lineTo(x-32,192);g.lineTo(x-96,192);g.fill();}
   g.fillStyle='#fff2db';g.font='italic bold 78px Arial';g.fillText(titles[index],30,128);adTexture.needsUpdate=true;
 }
 for(let i=0;i<birds.count;i++){const a=t*.15+i*.39,group=i>>3,center=serviceLots[group%Math.max(1,serviceLots.length)]||{x:0,z:0};
   flockPose.position.set(center.x+Math.cos(a)*56,22+group*3+Math.sin(a*2),center.z+Math.sin(a)*40);flockPose.rotation.set(0,-a,Math.sin(a)*.18);flockPose.scale.set(1,1,1);flockPose.updateMatrix();birds.setMatrixAt(i,flockPose.matrix);}
 birds.instanceMatrix.needsUpdate=true;const wing=birdGeometry.attributes.position;wing.setY(1,.36*Math.sin(t*6));wing.setY(5,wing.getY(1));wing.needsUpdate=true;
 plazaJets.forEach((jet,i)=>jet.scale.y=.91+.15*Math.sin(t*2+i*.8));
}
// Floating berths follow the surveyed western shoreline.
const mooredBoats=[];
let marinaDock=null;
for(let z=274;z<410&&!marinaDock;z+=8){
 for(let x=-1020;x>-2940;x-=6){
   if(terrainMesh(x,z)>-.7 || terrainMesh(x+18,z)<-.7 || terrainMesh(x-36,z)>-2)continue;
   marinaDock={x,z};break;
 }
}
if(marinaDock){
 const {x,z}=marinaDock, timber=new T.MeshStandardMaterial({color:0x9f8161,roughness:.86});
 siteBox(x-10,-.8,z,52,.52,2.8,timber,true);
 for(let i=0;i<4;i++){
   const bx=x-5-i*7,sign=i%2?-1:1,bz=z+sign*6.6;
   siteBox(bx,-.8,bz,1.2,.44,11,timber,true);
   for(const end of [-1,1])siteBox(bx,.0,bz+end*4.8,.26,1.9,.26,basalt,true);
   const shape=new T.Shape();shape.moveTo(-1,-2.9);shape.quadraticCurveTo(-1.55,.9,0,3.7);shape.quadraticCurveTo(1.55,.9,1,-2.9);shape.closePath();
   const hull=new T.ExtrudeGeometry(shape,{depth:.55,bevelEnabled:true,bevelSize:.12,bevelThickness:.13,bevelSegments:2}).rotateX(Math.PI/2);
   const boat=new T.Group();boat.add(new T.Mesh(hull,enamel));const cabin=new T.Mesh(rbox(1.43,.87,2.15,.16),storefrontGlass);cabin.position.y=.45;boat.add(cabin);
   const roof=new T.Mesh(rbox(1.65,.12,2.36,.05),basalt);roof.position.y=.94;boat.add(roof);boat.position.set(bx+2.4,-1.18,bz);scene.add(boat);mooredBoats.push(boat);
 }
 POI.push(['WEST MARINA',x,z,'M','#7ac4c5']);MM_PLACES.push({n:'WEST MARINA',x,z,gl:'M',col:'#7ac4c5'});
}
