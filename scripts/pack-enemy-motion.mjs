// node scripts/pack-enemy-motion.mjs design/enemy-motion <output.glb>
// Then compress with gltfpack -cc -kn -vpf -i output.glb -o dist/art/models/enemy-motion.glb.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import * as T from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {GLTFExporter} from '../dist/vendor/GLTFExporter.js';
import {mergeGeometries,mergeVertices} from '../dist/vendor/BufferGeometryUtils.js';
import {exposures} from '../dist/enemy-motion.js';

const [source, output] = process.argv.slice(2);
const models = {
  imp:['Snow Imp walk',1.06], shield:['Ice Shield Brute walk',.78], shieldless:['Ice Shield Brute',.78],
  captainWalk:['Rime Captain walk',1.08],bossWalk:['Abominable Snowboss walk',1.1],
  captain:['Rime Captain',1.08],
  lobber:['Parcel Lobber',1.12], boss:['Abominable Snowboss',1.1],
  pincer:['Frost Pincer walk',.88], moth:['Ribbon Moth',1,'Diagonal_flight_and_bank'],
  ace:['Bellwing Ace',.96,'Airframe_roll_and_S-curve'], courier:['Twin-Tail Courier',1,'Carrier_flight']
};
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(bytes=>{this.result=bytes; this.onloadend?.();});
  }
};

const loader = new GLTFLoader();
const material = new T.MeshStandardMaterial({vertexColors:true,roughness:1});
const result = new T.Group();
const v = new T.Vector3();
const level = new T.Quaternion();
function bakePose(scene, scale) {
  const pieces = [];
  scene.updateMatrixWorld(true);
  scene.traverseVisible(part => {
    if (!part.isMesh) return;
    const sourceGeometry = part.geometry;
    const g = new T.BufferGeometry();
    const pos = sourceGeometry.attributes.position.clone();
    if (sourceGeometry.morphAttributes.position?.length) {
      for (let i=0;i<pos.count;i++) {
        part.getVertexPosition(i,v);
        pos.setXYZ(i,v.x,v.y,v.z);
      }
    }
    g.setAttribute('position',pos);
    g.setIndex(sourceGeometry.index);
    if (sourceGeometry.morphAttributes.position?.length) g.computeVertexNormals();
    else g.setAttribute('normal',sourceGeometry.attributes.normal.clone());
    g.applyMatrix4(part.matrixWorld);
    const {r,g:green,b} = part.material.color;
    const colors = new Uint8Array(3*pos.count);
    for (let i=0;i<colors.length;i+=3) {
      colors[i]=Math.round(r*255); colors[i+1]=Math.round(green*255); colors[i+2]=Math.round(b*255);
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3,true));
    pieces.push(g);
  });
  const geometry=mergeVertices(mergeGeometries(pieces),1e-5);
  geometry.scale(scale,scale,scale);
  return geometry;
}
for (const [kind,[title,scale,travelNode]] of Object.entries(models)) {
  const bytes = readFileSync(join(source,title+'.glb'));
  const {scene,animations} = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const mixer = new T.AnimationMixer(scene);
  const action = mixer.clipAction(animations[0]).setLoop(T.LoopOnce,1);
  action.clampWhenFinished=true;
  action.play();
  // Strip embedded payload props from the source poses. Gameplay spawns the real payloads.
  for (const name of ['Parcel_leaves_scoop_lip','Decoy_release_1','Decoy_release_2']) {
    const node=scene.getObjectByName(name);
    if (node) node.visible=false;
  }
  const travel = travelNode && scene.getObjectByName(travelNode);
  if (travelNode && !travel) throw Error('Missing travel pivot '+travelNode);
  const shield=scene.getObjectByName('Breakable_shield_only');
  const chips=[];
  scene.traverse(n=>{if(n.name.startsWith('Shield_debris_')) chips.push(n);});
  if (kind==='shieldless' && (!shield || chips.length!==12 || !scene.getObjectByName('Permanent_armor_and_upper_body')))
    throw Error('Brute must have separate shield, armor and 12 fragments');
  if (kind==='shield' && !shield) throw Error('Missing walking shield');
  for (const state of kind==='shield' ? ['shield','shieldlessWalk'] : [kind]) {
    for (const frame of new Set(exposures[state].map(p=>p[0]))) {
      action.paused=false;
      mixer.setTime((frame+(title.endsWith(' walk') ? .05 : 0))/24);
      if (travel) {travel.position.x=0;travel.position.z=0;}
      // The solo Moth glides sideways. Preserve its full wing and streamer
      // motion while keeping the thorax nearly level during the dodge.
      if (kind==='moth') travel.quaternion.slerp(level,.78);
      if (shield) {
        shield.visible=state==='shield';
        for(const chip of chips) chip.visible=state==='shieldless' && frame<59;
      }
      const mesh=new T.Mesh(bakePose(scene,scale),material);
      mesh.name=state+'_'+frame;
      result.add(mesh);
    }
  }
}
const packed=await new GLTFExporter().parseAsync(result,{binary:true});
writeFileSync(output,Buffer.from(packed));
