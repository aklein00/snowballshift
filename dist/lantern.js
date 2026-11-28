import * as T from './vendor/three.module.js';
import { buildModel } from './models.js';

// Bake the concept models once so an entire character uses one draw call.
export function bake(group) {
  group.updateMatrixWorld(true);
  const position = [], normal = [], color = [];
  group.traverse(part => {
    if (!part.isMesh) return;
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    geometry.applyMatrix4(part.matrixWorld);
    position.push(...geometry.attributes.position.array);
    normal.push(...geometry.attributes.normal.array);
    const tint = part.material.color;
    for (let i = 0; i < geometry.attributes.position.count; i++) color.push(tint.r, tint.g, tint.b);
    geometry.dispose();
  });
  const geometry = new T.BufferGeometry();
  for (const [name, values] of Object.entries({position, normal, color})) {
    geometry.setAttribute(name, new T.Float32BufferAttribute(values, 3));
  }
  return geometry;
}

const paint = new T.MeshStandardMaterial({vertexColors:true, roughness:1});
const models = new Map();
export function actor(kind,tier=1) {
  const key=kind+tier;
  if (!models.has(key)) models.set(key, bake(buildModel(kind,tier)));
  return new T.Mesh(models.get(key), paint);
}

export function lanternBridge(scene, renderer) {
  renderer.setClearColor(0x182e51);
  scene.fog = new T.FogExp2(0x44587a, .010);
  scene.add(new T.HemisphereLight(0xbdd9ff, 0x6b6685, 1.35));
  const moon = new T.DirectionalLight(0x9abfff, 2.15);
  moon.position.set(-16, 24, -14);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, {left:-18, right:18, top:26, bottom:-26});
  moon.shadow.normalBias = .045;
  scene.add(moon);
  const scenery = new T.Group();
  const box = new T.BoxGeometry();
  const colors = new Map();
  function block(x,y,z,w,h,d,tint) {
    if (!colors.has(tint)) colors.set(tint,new T.MeshStandardMaterial({color:tint}));
    const part = new T.Mesh(box,colors.get(tint));
    part.position.set(x,y,z); part.scale.set(w,h,d); scenery.add(part);
    return part;
  }
  function place(kind,x,y,z,scale,rotation=0) {
    const model = buildModel(kind);
    model.position.set(x,y,z); model.scale.multiplyScalar(scale); model.rotation.y = rotation;
    scenery.add(model);
  }
  const deck = [0xbac7d7,0xc8d1df,0xb5c5d9,0xc1cdda];
  block(0,-1.1,-22,15,2,94,0x65524d);
  for(let row=0;row<47;row++) {
    const z=22-row*2;
    for(let col=0;col<7;col++) block((col-3)*2.04,-.08,z,2.035,.2,1.985,deck[(row*3+col*7)%4]);
  }
  for(let z=-60;z<=20;z+=4) {
    for(const lane of [-4.7,4.7]) for(const side of [-1,1]) {
      const mark=block(lane+side*.27,.101,z,.17,.025,.88,lane<0?0x8eaf96:0xc6ae83);
      mark.rotation.y=side*.7;
    }
  }
  const lanterns=[];
  for(const side of [-1,1]) {
    block(side*4.7,.05,-22,3.3,.08,90,side<0?0x477659:0x997f58);
    block(side*7.25,.42,-22,.6,.85,91,0x61525b);
    block(side*7.25,.89,-22,.72,.14,91,0xdae4ef);
    for(let z=-64;z<=22;z+=7) {
      const x=side*7.24;
      block(x,.69,z,1.03,1.4,1.02,0x8d95a7);
      block(x,1.42,z,1.18,.19,1.17,0xe3ebf6);
      block(x,1.6,z,.56,.19,.57,0x43372f);
      block(x,2.35,z,.69,.17,.7,0x463a32);
      lanterns.push([x,1.98,z]);
      const drift=2+Math.abs(Math.sin(z*4+side))*6;
      const cliff=x+side*drift;
      block(cliff,-4,z,4.8,7,5.4,0x697998);
      block(cliff,-.42,z,4.9,.35,5.5,0xdce7f5);
      for(let tier=0;tier<3;tier++) {
        const width=2.25-tier*.56;
        block(cliff,tier*.75+.45,z,width,.87,width,0x315854);
        block(cliff,tier*.75+.94,z,width,.17,width,0xc3d4e2);
      }
    }
  }
  for(let i=-7;i<=7;i++){
    const h=5+3*Math.cos(i*.8);
    block(i*5,h/2-5,-76,7,h,9,0x70809c);
    for(let tier=0;tier<4;tier++) block(i*5,h-4+tier*1.15,-76,7.4-tier*1.55,1.2,9.2-tier*1.5,tier>1?0xc8dbec:0x7d8cad);
  }
  place('tower',9.9,0,-18,1.92,-.37); place('santa',8.3,7.68,-16.2,.92);
  place('workshop',-10,0,-39,1.85,.28);
  const terrain=new T.Mesh(bake(scenery),paint);
  terrain.receiveShadow=true; terrain.castShadow=true; scene.add(terrain);
  const windowLight=new T.MeshBasicMaterial({color:0xffbd62});
  for(const [x,y,z,w,h] of [[-12.1,3.52,-36.1,1.1,1.2],[-7.7,3.52,-37.6,1.1,1.2]]) {
    const pane=new T.Mesh(box,windowLight);
    pane.position.set(x,y,z);pane.scale.set(w,h,.1);scene.add(pane);
  }
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'), glow=ctx.createRadialGradient(32,32,0,32,32,32);
  glow.addColorStop(0,'rgba(255,204,104,.76)');glow.addColorStop(.25,'rgba(255,169,60,.34)');glow.addColorStop(1,'rgba(249,145,39,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas);
  const glass=new T.MeshBasicMaterial({color:0xffdc8a});
  const halo=new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const pool=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const poolShape=new T.PlaneGeometry(6,7);
  for(const [x,y,z] of lanterns) {
    const bulb=new T.Mesh(box,glass);bulb.position.set(x,y,z);bulb.scale.set(.4,.6,.4);scene.add(bulb);
    const flare=new T.Sprite(halo);flare.position.copy(bulb.position);flare.scale.setScalar(2.8);scene.add(flare);
    const light=new T.Mesh(poolShape,pool);light.rotation.x=-Math.PI/2;light.position.set(x*.84,.14,z);scene.add(light);
  }
  for(const x of [-6,6]) {
    const light=new T.PointLight(0xffb45f,80,13,2);light.position.set(x,3.6,9);scene.add(light);
  }
}
