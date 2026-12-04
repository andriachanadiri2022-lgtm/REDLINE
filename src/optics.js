// Mount marker and reversing lenses against the visible body shell. Imported
// cars use different lamp meshes but share the same electrical controls.
function fitMarkerLamps(shell,car) {
  shell.updateWorldMatrix(true,true);
  const panels=[];
  shell.traverseVisible(o=>{if(o.isMesh && o.geometry.attributes.position && !o.material.transparent)panels.push(o);});
  const ray=new T.Raycaster(), direction=new T.Vector3(), normal=new T.Vector3();
  function lens(across,height,end,material,width) {
    const start=shell.localToWorld(new T.Vector3(across,height,4*end));
    direction.set(0,0,-end).transformDirection(shell.matrixWorld);
    ray.set(start,direction);
    const hit=ray.intersectObjects(panels,false)[0];if(!hit)return;
    const point=shell.worldToLocal(hit.point);
    normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
    const rotation=shell.getWorldQuaternion(new T.Quaternion()).invert();
    normal.applyQuaternion(rotation);
    if(normal.z*end<0)normal.negate();
    const lamp=new T.Mesh(new T.CapsuleGeometry(.014,width,3,8).rotateZ(Math.PI/2),material);
    lamp.position.copy(point).addScaledVector(normal,.012);
    lamp.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);
    shell.add(lamp);
  }
  const low=car.id===3||car.id===5||car.id===1;
  for(const [i,side] of [1,-1].entries()){
    lens(side*car.tw*.84,low?.48:.59,1,LM.indF[i],.095);
    lens(side*car.tw*.86,low?.53:.66,-1,LM.indR[i],.105);
    lens(side*car.tw*.48,low?.46:.52,-1,LM.rev,.065);
  }
}

