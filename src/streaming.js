// Keep stable source instance indices for damage and scenery logic. Only the
// nearby cells are submitted to the GPU; each material still uses one draw.
const sceneryStreams=[];
function prepareScenery(){
  const batches=[];
  scene.traverse(mesh=>{if(mesh.userData.sceneryBatch && mesh.count>=96)batches.push(mesh);});
  const m=new T.Matrix4(),scale=new T.Vector3();
  for(const source of batches){
    const g=source.geometry;g.computeBoundingSphere();
    const cells=new Map();
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,m);
      const x=m.elements[12],z=m.elements[14],u=Math.floor(x/96),v=Math.floor(z/96),key=u*8192+v;
      let cell=cells.get(key);
      if(!cell){cell={x:(u+.5)*96,z:(v+.5)*96,indices:[],height:0,radius:0};cells.set(key,cell);}
      scale.setFromMatrixScale(m);
      cell.radius=Math.max(cell.radius,g.boundingSphere.radius*Math.max(scale.x,scale.y,scale.z));
      cell.height=Math.max(cell.height,m.elements[13]+cell.radius);
      cell.indices.push(i);
    }
    if(cells.size<4)continue;
    const draw=new T.InstancedMesh(g,source.material,source.count);
    draw.castShadow=source.castShadow;draw.receiveShadow=source.receiveShadow;draw.renderOrder=source.renderOrder;
    draw.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(source.instanceColor)draw.instanceColor=new T.InstancedBufferAttribute(new Float32Array(source.count*3),3).setUsage(T.DynamicDrawUsage);
    draw.frustumCulled=false;
    source.layers.set(30);source.add(draw);
    sceneryStreams.push({source,draw,cells:[...cells.values()],version:-1});
  }
}
prepareScenery();
const streamEye=new T.Vector3(Infinity,0,Infinity),streamDirection=new T.Vector3(),lastDirection=new T.Vector3();
let streamQuality=-1,streamDistance=0;
function streamScenery(){
  const eye=camera.position,quality=+$('gfx').value;
  camera.getWorldDirection(streamDirection);
  const moved=streamEye.distanceToSquared(eye)>100 || streamDirection.dot(lastDirection)<.982 ||
    streamQuality!==quality || camera.far!==streamDistance;
  if(moved){streamEye.copy(eye);lastDirection.copy(streamDirection);streamQuality=quality;streamDistance=camera.far;}
  for(const batch of sceneryStreams){
    const {source,draw}=batch;
    if(!moved && batch.version===source.instanceMatrix.version)continue;
    batch.version=source.instanceMatrix.version;
    const limit=quality===0?145:quality===1?220:quality===2?330:520;
    let n=0;
    for(const cell of batch.cells){
      const dx=cell.x-eye.x,dz=cell.z-eye.z;
      const range=Math.min(camera.far,source.userData.detailRange??Infinity,limit+cell.height*5)+70+cell.radius;
      if(dx*dx+dz*dz>range*range)continue;
      // Keep a generous rear margin for the sun shadow and nearby reflections.
      if(dx*streamDirection.x+dz*streamDirection.z < -125-cell.radius)continue;
      for(const i of cell.indices){
        const a=i*16,b=n*16;
        for(let k=0;k<16;k++)draw.instanceMatrix.array[b+k]=source.instanceMatrix.array[a+k];
        if(source.instanceColor)for(let k=0;k<3;k++)draw.instanceColor.array[n*3+k]=source.instanceColor.array[i*3+k];
        n++;
      }
    }
    draw.count=n;draw.visible=n>0;
    draw.instanceMatrix.needsUpdate=true;if(draw.instanceColor)draw.instanceColor.needsUpdate=true;
  }
}
