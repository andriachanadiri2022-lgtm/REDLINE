// Streetside objects are built in local metres and batched by shape so nearby
// bicycles, park furniture and workshop equipment share the same GPU draws.
{
  const shapes={
    box:new T.BoxGeometry(1,1,1), drum:new T.CylinderGeometry(.5,.5,1,12),
    bowl:new T.CylinderGeometry(.5,.36,1,10), cone:new T.ConeGeometry(.5,1,10),
    petal:new T.IcosahedronGeometry(.5,0),ring:new T.TorusGeometry(.46,.04,5,22), stone:new T.IcosahedronGeometry(.5,0)
  };
  const batches=new Map(), origin=new T.Matrix4(),pose=new T.Object3D();
  const charcoal=0x303a3d,metal=0x9ba8a7,wood=0xa87951,cream=0xe5d8b7;
  function at(x,y,z,yaw=0){origin.copy(M4(x,y,z,1,1,1,yaw));}
  function part(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    let b=batches.get(shape);if(!b){b={poses:[],colors:[]};batches.set(shape,b);}
    pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);pose.scale.set(w,h,d);pose.updateMatrix();
    b.poses.push(new T.Matrix4().multiplyMatrices(origin,pose.matrix));b.colors.push(color);
  }
  function rod(color,a,b,r){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.sub(start);
    const length=delta.length();pose.quaternion.setFromUnitVectors(Y,delta.divideScalar(length));
    const rot=pose.rotation.toArray(),mid=start.addScaledVector(delta,length/2);
    part('drum',color,mid.x,mid.y,mid.z,r,length,r,rot[0],rot[1],rot[2]);
  }
  function bike(offset,color){
    const wheel=.69;
    for(const x of [-.54,.54]){
      part('ring',charcoal,x,.35,offset,wheel,wheel,.95);
      for(let k=0;k<4;k++)part('box',metal,x,.35,offset,.013,.60,.014,0,0,k*Math.PI/4);
    }
    const rear=[-.54,.35,offset],axle=[-.08,.31,offset],seat=[-.22,.74,offset],head=[.37,.77,offset];
    for(const [a,b] of [[rear,axle],[rear,seat],[axle,seat],[axle,head],[seat,head],[head,[.54,.35,offset]]])rod(color,a,b,.047);
    rod(charcoal,head,[.33,.94,offset],.035);rod(metal,[.33,.94,offset-.21],[.33,.94,offset+.21],.038);
    part('box',charcoal,-.23,.80,offset,.23,.07,.14);
  }
  function picnic(umbrella){
    for(const x of [-.72,.72]){
      for(const s of [-1,1])rod(charcoal,[x,.03,s*.7],[x,.77,-s*.18],.085);
      part('box',charcoal,x,.39,0,.1,.10,1.66);
    }
    for(let i=-1;i<=1;i++)part('box',wood,0,.81,i*.235,2.1,.095,.218);
    for(const s of [-1,1])part('box',wood,0,.49,s*.72,2.12,.09,.31);
    if(umbrella){part('drum',cream,0,1.31,0,.055,2.62,.055);part('cone',umbrella,0,2.48,0,2.95,.56,2.95);part('drum',cream,0,2.79,0,.07,.12,.07);}
  }
  const cardGroups=new Map();
  function card(text,bg,x,y,z,w,h){
    let group=cardGroups.get(text);if(!group){group={bg,poses:[]};cardGroups.set(text,group);}
    group.poses.push(new T.Matrix4().multiplyMatrices(origin,M4(x,y,z,w,h,1)));
  }
  shopLots.forEach((lots,k)=>lots.forEach(({x,z,sz},i)=>{
    at(x,.31,z,sz>0?0:Math.PI);
    if(k===2){
      // Rack and two painted frames outside the cycle shop.
      for(const dx of [-.85,.85])part('box',metal,dx,.43,11.8,.065,.86,.065);
      part('box',metal,0,.86,11.8,1.76,.065,.065);bike(11.61,0xd36843);bike(11.98,0x4e8b90);
    }else{
      const side=i%2?4.8:-4.8;
      for(const dz of [-.19,.19])part('box',wood,side,.61,11.2+dz,.82,1.18,.06,dz*.96);
      card(['BAKED TODAY','NEW BOOKS','','FRESH PRODUCE'][k],'#23473e',side,.69,11.50,.72,.65);
      for(const dx of [-7,7]){
        part('bowl',0xac6f52,dx,.32,10.18,.8,.64,.8);
        for(let j=0;j<6;j++){const a=j*2.4;part('stone',j%3?0x5d804e:0x889157,dx+.19*Math.sin(a),.82+j*.06,10.18+.17*Math.cos(a),.47,.61,.44);}
      }
    }
  }));
  tierSpecs.forEach((buildings,tier)=>{
    if(tier!==1 && tier!==2)return;
    buildings.forEach(({x,z,fx,fz,sz},i)=>{
      if(i%4!==1)return;
      const height=tiers[tier]*4;
      at(x,.3+height,z);
      for(const dx of [-1.16,1.16])for(const dz of [-1.16,1.16])
        part('box',charcoal,-3+dx,1.13,-3+dz,.16,2.25,.16);
      part('drum',wood,-3,3.72,-3,3.55,3.06,3.55);
      for(const yy of [2.38,3.12,4.02,5.1])part('drum',charcoal,-3,yy,-3,3.60,.085,3.60);
      part('cone',0x647475,-3,5.66,-3,3.88,.87,3.88);
      // Platforms face the street. The vertical ladder terminates above the sidewalk.
      at(x,.31,z+sz*(11*fz+.09),sz>0?0:Math.PI);
      for(let y=4;y<height;y+=4){
        part('box',charcoal,4,y,.62,3.3,.13,1.23);
        part('box',charcoal,4,y+.96,1.19,3.3,.065,.065);
        for(const u of [-1.58,-.8,0,.8,1.58])part('box',charcoal,4+u,y+.51,1.19,.055,1,.055);
      }
      for(const dx of [-.28,.28])part('box',metal,2.55+dx,height*.5,.38,.06,height-3,.06);
      for(let y=1.7;y<height-1.5;y+=.39)part('box',metal,2.55,y,.38,.61,.04,.045);
    });
  });
  superSpecs.forEach(({x,z},i)=>{
    at(x,.31,z,i%2?Math.PI:0);
    for(const dx of [-6,0,6]){
      part('box',0x6b777a,dx,.5,22,3.2,1,1.15);
      part('box',0x564d3c,dx,1.012,22,2.97,.04,.96);
      for(const u of [-1,0,1])part('stone',0x608055,dx+u,1.31,22,.97,.87,.86);
    }
    for(let j=0;j<2;j++){
      const xx=10+j*1.05,tint=j?0xc78d41:0x4c7887;
      part('box',charcoal,xx,.31,22,.45,.62,.44);
      part('box',tint,xx,.99,22,.82,.91,.61);part('box',cream,xx,1.10,22.313,.60,.30,.02);
      card(j?'SPORT':'CITY NEWS','#373d43',xx,1.35,22.316,.71,.13);
    }
  });
  cityParks.forEach(({x,z,court},i)=>{
    if(!court){
      const bloom=[0xe2a349,0xbd6590,0xc0a0c9,0xd16b54],random=mb(i*43+701);
      for(const dx of [-8,8])for(const dz of [-8,8]){
        at(x+dx,1.14,z+dz);
        for(let u=0;u<25;u++){
          const px=(random()-.5)*8.7,pz=(random()-.5)*4.25;
          part('stone',0x537745,px,.1,pz,.43,.31,.39);
          for(let n=0;n<3;n++)part('petal',bloom[(i+(dx>0?1:0)+(dz>0?2:0))%4],px+.11*Math.cos(n*2),.24+random()*.06,pz+.1*Math.sin(n*2),.14,.12,.14);
        }
      }
      if(i%3===1){
        at(x-17,.32,z+6);
        for(const px of [-2.3,2.3])for(const pz of [-1,1])rod(0x68878a,[px,0,pz],[px,2.96,0],.12);
        rod(0xc58646,[-2.47,2.97,0],[2.47,2.97,0],.17);
        for(const seat of [-1,1]){
          for(const dx of [-.31,.31])rod(metal,[seat+dx,2.94,0],[seat+dx,.59,.06],.026);
          part('box',charcoal,seat,.54,.06,.78,.09,.34);
        }
      }
    }
    for(const sign of [-1,1]){at(x+sign*19,.32,z-9,sign*.23);picnic(!court&&i%3!==0?(i%2?0xc07a4d:0x527f77):0);}
  });
  foundryLots.forEach(({x,z,side,index})=>{
    at(x,.31,z-side*17,side>0?0:Math.PI);
    if(index%3!==0){
    fixedBox(x,.95,z-side*17,.69,.63,1.05);
    // Forklift with counterweight, overhead guard, mast and two low steel forks.
    for(const dx of [-.61,.61])for(const dz of [-.73,.72])part('drum',charcoal,dx,.33,dz,.64,.22,.64,0,0,Math.PI/2);
    part('box',0xd99a38,0,.58,0,1.25,.59,2.06);part('bowl',0xca8531,0,1,-.71,1.21,.51,.71);
    part('box',charcoal,0,.98,0,.62,.20,.55);part('box',charcoal,0,1.21,-.26,.62,.52,.10);
    for(const dx of [-.55,.55])for(const dz of [-.47,.51])part('box',charcoal,dx,1.59,dz,.07,1.55,.07);
    part('box',0xe8b04e,0,2.37,0,1.28,.12,1.31);
    for(const dx of [-.36,.36]){part('box',charcoal,dx,1.31,1.18,.11,2.55,.14);part('box',metal,dx,.16,1.8,.14,.07,1.35);}
    }else{
      for(let stack=0;stack<2;stack++){
        const dx=stack*2.1;
        for(const p of [-.6,0,.6])part('box',wood,dx+p,.10,0,.16,.2,1.25);
        part('box',wood,dx,.22,0,1.55,.1,1.27);
        for(let level=0;level<2-stack;level++){
          part('box',0xaa845e,dx,.73+level*.92,0,1.43,.89,1.12);
          for(const strap of [-.46,.46]){part('box',charcoal,dx+strap,.73+level*.92,.566,.053,.91,.015);part('box',charcoal,dx+strap,1.184+level*.92,0,.053,.015,1.13);}
        }
        fixedBox(x+(side>0?dx:-dx),.87,z-side*17,.76,.56,.64);
      }
    }
    for(let j=0;j<3;j++){
      const xx=6+j*1.28,zz=index%2?1:-1;
      part('drum',0x744a38,xx,.60,zz,.78,.76,.78,Math.PI/2);
      for(const s of [-1,1])part('drum',wood,xx,.60,zz+s*.43,1.16,.1,1.16,Math.PI/2);
    }
  });
  // Compressors and tyre-service stands sit beside the fuel-station shops.
  serviceLots.forEach(({x,z},i)=>{
    if(i%2)return;
    at(x+16,.32,z-3.7);
    part('box',charcoal,0,.1,0,1,.20,.76);part('box',0xa74b39,0,.88,0,.74,1.45,.57);
    part('box',cream,0,1.37,.296,.60,.39,.035);
    card('AIR','#344951',0,1.39,.32,.48,.20);
    for(const dx of [-.49,.49])part('ring',charcoal,dx,.78,0,.58,.74,.72,0,Math.PI/2);
    fixedBox(x+16,1.1,z-3.7,.38,.78,.29);
  });
  cottagePropSites.forEach(({x,y,z,yaw,v},i)=>{
    at(x,y,z,yaw);
    if(v===0||v===3){
      for(let row=0;row<2;row++)for(let col=0;col<4-row;col++)part('drum',col%2?0x97754e:0x805c40,(col-1.5+row*.5)*.24,.13+row*.22,0,.24,.82,.24,Math.PI/2);
    }else{
      part('box',wood,0,.56,0,.13,1.12,.13);part('box',i%2?0x475d64:0x975b47,0,1.14,0,.39,.33,.54);
      part('box',cream,0,1.19,.277,.25,.043,.018);
    }
  });
  for(const {x,y,z,yaw} of lookoutPropSites){
    at(x,y,z,yaw);
    part('drum',charcoal,0,.07,0,.5,.14,.5);part('drum',metal,0,.8,0,.15,1.5,.15);
    for(const s of [-1,1]){part('drum',0x657b7e,s*.095,1.65,0,.19,.55,.19,Math.PI/2+.12);part('drum',charcoal,s*.095,1.62,.28,.15,.045,.15,Math.PI/2);}
  }
  if(marinaDock){
    const {x,z}=marinaDock;
    for(let i=0;i<4;i++){
      at(x-5-i*7,-.54,z);part('box',metal,0,.89,.85,.065,1.78,.065);
      part('ring',0xdd5b34,0,1.43,.91,.73,.73,1.75);
      for(let k=0;k<4;k++){const a=k*Math.PI/2+.78;part('box',cream,.335*Math.cos(a),1.43+.335*Math.sin(a),.91,.082,.09,.13,0,0,a);}
      for(const dz of [-.97,.97]){part('drum',charcoal,2.4,.13,dz,.23,.26,.23);part('box',metal,2.4,.27,dz,.49,.085,.13);}
    }
  }
  const surface=new T.MeshStandardMaterial({roughness:.72,metalness:.14});
  for(const [shape,batch] of batches){
    const mesh=inst(shapes[shape],surface,batch.poses,batch.colors,false);mesh.name='Street props '+shape;if(shape==='petal')mesh.userData.detailRange=60;
  }
  for(const [label,{bg,poses}] of cardGroups){
    const c=document.createElement('canvas');c.width=256;c.height=128;const ctx=c.getContext('2d');
    ctx.fillStyle=bg;ctx.fillRect(0,0,256,128);ctx.strokeStyle='#c5bda5';ctx.strokeRect(6,6,244,116);ctx.fillStyle='#fff4da';
    ctx.textAlign='center';ctx.font='bold 32px Georgia';ctx.fillText(label,128,75,228);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    inst(new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({map}),poses,null,false);
  }
}
