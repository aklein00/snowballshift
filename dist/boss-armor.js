import * as T from './vendor/three.module.js';
import {bake} from './lantern.js';

// Sample the matching arm joints once per held drawing. The live boss still
// uses its original baked walk, claw and collapse poses on mobile.
const mounts=new WeakMap();
const cube=new T.BoxGeometry();
const crystal=new T.ConeGeometry(.5,1,5);
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp});
const plates=new Map();
function plate(side,cracked) {
  const key=side+':'+cracked;
  if(!plates.has(key)) {
    const group=new T.Group();
    function part(shape,color,x,y,z,w,h,d,roll=0) {
      const m=new T.Mesh(shape,new T.MeshBasicMaterial({color}));
      m.position.set(side*x,y,z);m.scale.set(w,h,d);m.rotation.z=side*roll;group.add(m);
    }
    const blue=cracked ? 0x157999 : 0x295680;
    part(cube,blue,.11,.01,0,.72,.46,.78,-.16);
    part(cube,0xe6b965,.14,-.18,0,.79,.09,.8,-.16);
    part(cube,0x9aefff,.09,.22,0,.77,.12,.81,-.16);
    for(let i=0;i<3;i++)part(crystal,i===1?0xd4faff:0x57c6ea,.1+i*.16,.41-i*.04,.13-i*.13,.25,.56-i*.06,.26,-.25-i*.31);
    if(cracked) {
      part(cube,0xd7ffff,.02,.11,.4,.065,.28,.04,-.48);
      part(cube,0x62ebff,.04,-.09,.4,.072,.24,.04,.7);
    }
    plates.set(key,bake(group));
    for(const m of group.children)m.material.dispose();
  }
  return plates.get(key);
}
export function fitArmor(model,asset) {
  const rig=asset.scene.clone(true);
  const mixer=new T.AnimationMixer(rig);
  const joints=['NearUpperArm','FarUpperArm'].map(name=>rig.getObjectByName(name));
  const pieces=[-1,1].map(side=>new T.Mesh(plate(side,false),paint));
  model.add(...pieces);
  let last=null,cracked=false;
  return {
    pose(){
      if(last===model.geometry)return;
      last=model.geometry;
      if(!mounts.has(last)){
        const {clip,time}=last.userData.collapseEntry;
        const action=mixer.clipAction(T.AnimationClip.findByName(asset.animations,clip));
        mixer.stopAllAction();
        action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;
        action.play();action.paused=true;action.time=time+.00001;mixer.update(0);
        rig.updateMatrixWorld(true);
        mounts.set(last,joints.map(j=>j.getWorldPosition(new T.Vector3())));
      }
      const points=mounts.get(last);
      pieces.forEach((m,i)=>m.position.copy(points[i]));
    },
    crack(){
      if(cracked)return;
      cracked=true;
      pieces.forEach((m,i)=>m.geometry=plate(i?1:-1,true));
    },
    shed(){model.remove(...pieces);}
  };
}
