// Sawtooth workshops with north-light glazing and street-facing loading aprons.
const foundryGlow=new T.MeshStandardMaterial({color:0x849da6,metalness:.48,roughness:.27,emissive:0xffcb87,emissiveIntensity:0});
{
  const steel=[],glass=[],masonry=[],doors=[],curbs=[],paintLines=[],guards=[],roof=[],wallColor=[];
  const corrugation=cvTex(ctx=>{
    ctx.fillStyle='#b8b9b2';ctx.fillRect(0,0,256,256);
    for(let x=0;x<256;x+=12){ctx.fillStyle='#8f9595';ctx.fillRect(x,0,3,256);ctx.fillStyle='#d0d2cb';ctx.fillRect(x+3,0,2,256);}
  },1);
  const cube=new T.BoxGeometry(1,1,1);
  for(const {x,z,side,index} of foundryLots){
    const rz=z+side*5,yaw=side>0?0:Math.PI;
    const box=(list,dx,y,dz,w,h,d)=>list.push(M4(x+side*dx,y,rz+side*dz,w,h,d,yaw));
    box(masonry,0,4.45,0,45,8.3,25);wallColor.push([0xa88b78,0x93a19f,0xab9f86][index%3]);
    fixedBox(x,4.45,rz,22.5,4.15,12.5);
    for(let b=0;b<5;b++){
      const dx=(b-2)*9;
      box(roof,dx,8.61,0,9,1.9,25);
      box(glass,dx+4.46,9.46,0,.09,1.55,24.7);
      box(steel,dx+4.48,10.5,0,.19,.16,25.2);
      for(const q of [-9,-3,3,9])box(steel,dx+4.52,9.5,q,.11,1.9,.11);
      box(doors,dx,2.89,-12.53,5.8,4.98,.13);
      box(steel,dx,5.55,-13.17,6.4,.23,1.6);
      box(glass,dx,6.8,-12.59,7.3,1.22,.12);
      for(const post of [-3.3,3.3])box(guards,dx+post,.86,-13.45,.18,1.08,.18);
      box(curbs,dx,.45,-16,6.5,.26,4.4);fixedBox(x+side*dx,.45,rz-side*16,3.25,.13,2.2);
      for(const q of [-3.75,3.75])box(paintLines,dx+q,.326,-20,.14,.022,5.8);
    }
    box(steel,0,8.67,-12.6,45.5,.27,.46);
  }
  const saw=new T.Shape();saw.moveTo(-.5,0);saw.lineTo(.5,1);saw.lineTo(.5,0);saw.closePath();
  const roofSection=new T.ExtrudeGeometry(saw,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  const sheet=new T.MeshStandardMaterial({color:0x708084,map:corrugation,roughness:.61,metalness:.43});
  inst(cube,new T.MeshStandardMaterial({map:corrugation,roughness:.8}),masonry,wallColor);
  inst(roofSection,sheet,roof,null);inst(cube,sheet,steel,null);
  inst(cube,foundryGlow,glass,null,false);
  inst(cube,new T.MeshStandardMaterial({color:0x586467,roughness:.7,map:corrugation}),doors,null);
  inst(cube,new T.MeshStandardMaterial({color:0xa5a29a,roughness:.92}),curbs,null);
  inst(cube,new T.MeshStandardMaterial({color:0xf0b65a}),guards,null);
  inst(cube,streetWhite,paintLines,null,false);
}
