// Bake rigid joint animation against the same walking and striking studies used in the game.
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {GLTFExporter} from '../dist/vendor/GLTFExporter.js';
import {mergeGeometries,mergeVertices} from '../dist/vendor/BufferGeometryUtils.js';
import {exposures} from '../dist/enemy-motion.js';

globalThis.FileReader=class {
  readAsArrayBuffer(blob){blob.arrayBuffer().then(data=>{this.result=data;this.onloadend();});}
};
const load=async name=>{
  const b=readFileSync(new URL('../design/enemy-motion/Abominable Snowboss'+name+'.glb',import.meta.url));
  return new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
};
const walk=await load(' walk'),strike=await load('');
const rig=new T.Group();rig.name='Snowboss collapse';
const vector=(x,y,z)=>new T.Vector3(x,y,z);
const rotation=(pitch,yaw,roll)=>new T.Quaternion().setFromEuler(new T.Euler(...[pitch,yaw,roll].map(n=>n*Math.PI/180),'YXZ'));
const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
const bones={},owners=new Map();
walk.scene.updateMatrixWorld(true);
function meshMatching(group,pattern){
  let match;
  group.traverse(n=>{if(!match&&n.isMesh&&pattern.test(n.name))match=n;});
  if(!match)throw Error('Missing '+pattern);return match;
}
function bone(name,pivot,pattern){
  const g=walk.scene.getObjectByName(pivot);
  if(!g)throw Error('Missing pivot '+pivot);
  const rep=meshMatching(walk.scene,pattern);
  const bind=g.getWorldPosition(new T.Vector3());
  const b={name,bind,owner:g,rep,pattern,pieces:[],inverse:rep.matrixWorld.clone().invert()};
  bones[name]=b;owners.set(g,b);
}
bone('Chest','Chest_and_wraparound_mantle',/^Dark_rib_cage/);
bone('Head','Antlers_and_head',/^Blank_cuboid_face/);
bone('Pelvis','Body_carriage',/^Glacial_pelvis/);
for(const side of ['Near','Far']){
  for(const [name,pivot,part] of [['Thigh','hip_walk','femur'],['Shin','knee_walk','shank'],['Foot','ankle_walk','foot_bed'],
      ['UpperArm','shoulder_pivot001','upper_arm'],['Forearm','elbow_pivot001','forearm'],['Hand','wrist_pivot001','palm']])
    bone(side+name,side+'_'+pivot,new RegExp('^'+side+'_·_'+part));
}
for(const name of ['Chest','Pelvis'])bones[name].bind.copy(bones.NearThigh.bind).lerp(bones.FarThigh.bind,.5);
walk.scene.traverse(part=>{
  if(!part.isMesh)return;
  let owner=part;
  while(owner&&!owners.has(owner))owner=owner.parent;
  if(!owner)throw Error('Unassigned '+part.name);
  const b=part===bones.Pelvis.rep?bones.Pelvis:owners.get(owner);
  const g=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
  for(const a of Object.keys(g.attributes))if(a!=='normal'&&a!=='position')g.deleteAttribute(a);
  g.applyMatrix4(part.matrixWorld);g.translate(-b.bind.x,-b.bind.y,-b.bind.z);
  const color=new Uint8Array(g.attributes.position.count*3);
  const tint=part.material.color.toArray().map(v=>Math.round(v*255));
  for(let i=0;i<color.length;i+=3)color.set(tint,i);
  g.setAttribute('color',new T.BufferAttribute(color,3,true));b.pieces.push(g);
});
for(const b of Object.values(bones)){
  b.node=new T.Mesh(mergeVertices(mergeGeometries(b.pieces),1e-5),material);
  b.node.name=b.name;b.node.position.copy(b.bind);rig.add(b.node);
}
function makeClip(name,times,frames){
  const tracks=[];
  for(const b of Object.values(bones)){
    for(const [prop,Track] of [['position',T.VectorKeyframeTrack],['quaternion',T.QuaternionKeyframeTrack]]){
      const values=frames.flatMap(f=>f[b.name][prop].toArray());
      tracks.push(new Track(b.name+'.'+prop,times,values,T.InterpolateDiscrete));
    }
  }
  return new T.AnimationClip(name,-1,tracks);
}
const clips=[];
for(const [name,source] of [['bossWalk',walk],['boss',strike]]){
  const mixer=new T.AnimationMixer(source.scene);
  const action=mixer.clipAction(source.animations[0]).setLoop(T.LoopOnce,1);
  action.clampWhenFinished=true;action.play();
  const keys=exposures[name].map(([frame])=>frame);
  const frames=keys.map(frame=>{
    action.paused=false;mixer.setTime((frame+(name==='bossWalk'?.05:0))/24);source.scene.updateMatrixWorld(true);
    const state={};
    for(const b of Object.values(bones)){
      const matrix=meshMatching(source.scene,b.pattern).matrixWorld.clone().multiply(b.inverse);
      state[b.name]={position:b.bind.clone().applyMatrix4(matrix),quaternion:new T.Quaternion().setFromRotationMatrix(matrix.extractRotation(matrix))};
    }
    return state;
  });
  clips.push(makeClip(name,keys.map(n=>n/24),frames));
}
function lowest(b,q){
  const a=b.node.geometry.attributes.position,v=new T.Vector3();
  let min=Infinity;for(let i=0;i<a.count;i++)min=Math.min(min,v.fromBufferAttribute(a,i).applyQuaternion(q).y);return min;
}
const relative=(point,origin,q,at)=>point.clone().sub(origin).applyQuaternion(q).add(at);
function solveChain(start,goal,pole,first,second){
  const dir=goal.clone().sub(start),d=T.MathUtils.clamp(dir.length(),Math.abs(first-second)+.0001,first+second-.0001);
  dir.normalize();
  const along=(first*first-second*second+d*d)/(2*d);
  const lateral=pole.clone().sub(start);lateral.addScaledVector(dir,-lateral.dot(dir)).normalize();
  return [start.clone().addScaledVector(dir,along).addScaledVector(lateral,Math.sqrt(Math.max(0,first*first-along*along))),
          start.clone().addScaledVector(dir,d)];
}
function aim(from,to){return new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());}
// Two contacts overlap: the far knee buckles first, then the near hand catches
// the chest. The elbow folds AFTER the palm plants. The head trails the mantle.
// frame, hips x/y/z, torso pitch/yaw/roll, head pitch/yaw/roll,
// near wrist x/y/z/pitch, far wrist x/y/z/pitch, leg tuck, rear-foot tuck.
const keys=[
 [0, [.07,2.26,-.20], [0,0,0], [0,0,0], [-.97,1.36,-.81,0], [1.02,1.28,.69,0],0,0],
 [2, [.13,2.18,-.24], [-10,8,-8], [-16,15,-8], [-1.09,1.67,-.40,-12],[1.05,1.46,.67,-9],0,0],
 [4, [.08,1.92,-.24], [9,5,-4], [-8,13,-11], [-1.27,1.39,.14,-28],[1.09,1.50,.59,-18],.07,.06],
 [7, [-.07,1.42,-.21],[25,-5,10], [4,6,-4], [-1.31,.88,.79,-48],[1.16,1.32,.71,-27],.40,.49],
 [10,[-.24,1.02,-.11],[40,-12,22],[17,3,4], [-1.24,.43,1.14,-69],[1.13,.93,.95,-43],.78,.88],
 [13,[-.35,.77,.02], [53,-15,32],[30,0,10], [-1.22,.24,1.32,-81],[.98,.60,1.15,-58],.96,1],
 [16,[-.40,.65,.13], [62,-18,43],[44,-5,15],[-1.22,.24,1.32,-81],[.76,.37,1.37,-71],1,1],
 [18,[-.46,.56,.24], [72,-22,55],[54,-8,23],[-1.22,.24,1.32,-81],[.67,.27,1.46,-78],1,1],
 [20,[-.49,.46,.33], [83,-23,64],[67,-13,34],[-1.22,.24,1.32,-81],[.67,.27,1.46,-78],1,1],
 [23,[-.54,.32,.44], [97,-21,73],[83,-18,49],[-1.28,.23,1.38,-82],[.61,.23,1.49,-81],1,1],
 [25,[-.54,.32,.44], [97,-21,73],[89,-19,54],[-1.29,.23,1.40,-82],[.60,.23,1.5,-81],1,1]
];
const location=(p,q)=>({position:p,quaternion:q});
function collapseFrame([frame,hip,ribAngles,headAngles,nearHand,farHand,nearTuck,farTuck]){
  const hips=vector(...hip),base=bones.Pelvis.bind;
  const rib=rotation(...ribAngles),head=rotation(...headAngles);
  const pelvis=rotation(ribAngles[0]*.43,ribAngles[1]*.5,ribAngles[2]*.38);
  let skull=relative(bones.Head.bind,base,rib,hips);
  // Resolve the broad mantle and antlers against the deck before solving the
  // planted limbs, so a grounding correction cannot lift a bracing hand.
  const floor=Math.min(hips.y+lowest(bones.Chest,rib),skull.y+lowest(bones.Head,head),hips.y+lowest(bones.Pelvis,pelvis));
  const clearance=frame===20?.15:.025;
  if(floor<clearance)hips.y+=clearance-floor;
  const farAnchor=vector(.36,.18,.62);
  if(frame>=10){
    // Once the first knee bears weight, the hips travel around its planted hinge.
    const h=relative(bones.FarThigh.bind,base,pelvis,hips);
    const length=bones.FarThigh.bind.distanceTo(bones.FarShin.bind);
    const radius=Math.sqrt(Math.max(0,length*length-(h.y-farAnchor.y)**2));
    const radial=vector(h.x-farAnchor.x,0,h.z-farAnchor.z).normalize().multiplyScalar(radius);
    const w=frame===10?.55:1;
    hips.x+=(farAnchor.x+radial.x-h.x)*w;hips.z+=(farAnchor.z+radial.z-h.z)*w;
  }
  skull=relative(bones.Head.bind,base,rib,hips);
  const state={Pelvis:location(hips,pelvis),Chest:location(hips,rib),Head:location(skull,head)};
  for(const [side,tuck,hand,sign] of [['Near',nearTuck,nearHand,-1],['Far',farTuck,farHand,1]]){
    const [thigh,shin,foot,upper,fore,palm]=['Thigh','Shin','Foot','UpperArm','Forearm','Hand'].map(p=>bones[side+p]);
    const hipAt=relative(thigh.bind,base,pelvis,hips),ankle=foot.bind.clone();
    const l1=thigh.bind.distanceTo(shin.bind),l2=shin.bind.distanceTo(foot.bind);
    const footQ=rotation(tuck*37,tuck*sign*18,tuck*sign*9);
    ankle.y=Math.max(ankle.y,-lowest(foot,footQ)+.012);
    const kneeY=Math.max(side==='Near'?.22:.18,hipAt.y-l1+.015);
    const reach=Math.sqrt(Math.max(0,l1*l1-(hipAt.y-kneeY)**2));
    const kneeDir=vector(sign*.47,0,.88).normalize();
    const plantedKnee=hipAt.clone().addScaledVector(kneeDir,reach);plantedKnee.y=kneeY;
    if(side==='Far' && frame>=13)plantedKnee.copy(farAnchor);
    const trail=vector(sign*.48,0,-.88).normalize().multiplyScalar(Math.sqrt(Math.max(0,l2*l2-(ankle.y-kneeY)**2)));
    const tuckedHeel=plantedKnee.clone().add(trail);tuckedHeel.y=ankle.y;
    ankle.lerp(tuckedHeel,tuck);
    // An ankle cannot move through the deck when the unequal-length links fold.
    const minSpan=Math.abs(l2-l1)+.015,dy=ankle.y-hipAt.y;
    const minRadius=Math.sqrt(Math.max(0,minSpan*minSpan-dy*dy));
    const hDir=vector(ankle.x-hipAt.x,0,ankle.z-hipAt.z);
    if(hDir.length()<minRadius){
      hDir.normalize().multiplyScalar(minRadius);ankle.x=hipAt.x+hDir.x;ankle.z=hipAt.z+hDir.z;
    }
    const kneePole=hipAt.clone().add(vector(sign*.47,-.16,1.8));
    kneePole.lerp(plantedKnee,tuck);
    const [kneeAt,ankleAt]=solveChain(hipAt,ankle,kneePole,l1,l2);
    state[thigh.name]=location(hipAt,aim(shin.bind.clone().sub(thigh.bind),kneeAt.clone().sub(hipAt)));
    state[shin.name]=location(kneeAt,aim(foot.bind.clone().sub(shin.bind),ankleAt.clone().sub(kneeAt)));
    state[foot.name]=location(ankleAt,footQ);
    const shoulder=relative(upper.bind,base,rib,hips);
    const wrist=vector(...hand.slice(0,3)),handQ=rotation(hand[3],sign*tuck*8,sign*tuck*10);
    wrist.y=Math.max(wrist.y,.012-lowest(palm,handQ));
    const elbowPole=shoulder.clone().add(vector(sign*2,frame<13?-.53:-.82,-.93));
    const [elbow,handAt]=solveChain(shoulder,wrist,elbowPole,upper.bind.distanceTo(fore.bind),fore.bind.distanceTo(palm.bind));
    state[upper.name]=location(shoulder,aim(fore.bind.clone().sub(upper.bind),elbow.clone().sub(shoulder)));
    state[fore.name]=location(elbow,aim(palm.bind.clone().sub(fore.bind),handAt.clone().sub(elbow)));
    state[palm.name]=location(handAt,handQ);
  }
  return state;
}
clips.push(makeClip('Collapse',keys.map(k=>k[0]/24),keys.map(collapseFrame)));
rig.scale.setScalar(1.1); // Same author-to-game scale as pack-enemy-motion.mjs.
const bytes=await new GLTFExporter().parseAsync(rig,{binary:true,animations:clips});
writeFileSync(new URL('../dist/art/models/snowboss-collapse.glb',import.meta.url),Buffer.from(bytes));
