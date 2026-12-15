import * as T from './vendor/three.module.js';
import {bake} from './lantern.js';

export const weapons = {
  rail: {name:'Candy Cane Rail',title:'RAIL',color:'#b22b3f',tint:0xff8888},
  coal: {name:'Coal Cannon',title:'COAL',color:'#784320',tint:0xff9b39},
  twin: {name:'Double Barrel',title:'TWIN',color:'#275689',tint:0x80f4ff},
  ice: {name:'Icebreaker',title:'ICE',color:'#086965',tint:0x59f9d5}
};

// Reuse gate geometry and sign textures across shifts.
const models = new Map();
const wood=new T.BoxGeometry(), bauble=new T.SphereGeometry(1,8,6);
const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.83});
function part(group,shape,color,x,y,z,w,h,d) {
  const m=new T.Mesh(shape,new T.MeshBasicMaterial({color}));
  m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);
  return m;
}
function bakeParts(parts) {
  const m=new T.Mesh(bake(parts),paint);
  for(const part of parts.children)part.material.dispose();
  return m;
}

function panel(title,color,width,height) {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=192;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#41231f';ctx.fillRect(0,0,512,192);
  ctx.fillStyle='#ffd589';ctx.fillRect(6,6,500,180);
  ctx.fillStyle=color;ctx.fillRect(14,14,484,164);
  ctx.font='900 128px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#fff9da';ctx.fillText(title,256,105,440);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const sign=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map,toneMapped:false}));
  sign.rotation.x=-.28;
  return sign;
}
export function choiceGate(kind) {
  if (models.has(kind)) return models.get(kind).clone();
  const {title,color}=weapons[kind];
  const root=new T.Group(),parts=new T.Group();
  for(const side of [-1,1]) {
    const x=1.45*side;
    part(parts,wood,0x623125,x,1.17,0,.19,2.34,.21);
    for(let i=0;i<5;i++)part(parts,wood,i%2 ? color : 0xffefce,x,.32+i*.4,0,.22,.38,.24);
    part(parts,wood,0xe9ae40,x,.17,0,.38,.34,.38);
    part(parts,bauble,0xffcf52,x,2.81,0,.19,.2,.19);
  }
  part(parts,wood,0xfff8eb,0,2.84,0,3.16,.15,.33);
  part(parts,wood,color,0,.06,0,2.88,.05,.4);
  const sign=panel(title,color,3.04,1.15);sign.position.set(0,2.26,.16);
  root.add(bakeParts(parts),sign);
  const light=new T.Mesh(new T.ConeGeometry(.43,.54,4),new T.MeshBasicMaterial({color:0xffac14,toneMapped:false}));
  light.position.set(0,3.35,0);light.rotation.z=Math.PI;light.name='selected';
  root.add(light);
  models.set(kind,root);return root.clone();
}

export function repairSleigh() {
  if(models.has('repair'))return models.get('repair').clone();
  const root=new T.Group(),parts=new T.Group();
  for(const side of [-1,1]) {
    const x=side*.64;
    part(parts,wood,0xf7bb4e,x,.14,0,.13,.13,2.2);
    part(parts,wood,0xf7bb4e,x,.32,1.22,.13,.13,.55).rotation.x=-.85;
    part(parts,wood,0xa72631,x,.61,0,.22,.54,1.75);
    part(parts,wood,0xffcd64,x,.91,0,.25,.09,1.77);
    part(parts,bauble,0xffdf91,x,.86,.83,.13,.13,.13);
  }
  part(parts,wood,0xb21e2f,0,.55,0,1.45,.52,1.67);
  part(parts,wood,0xac232d,0,1,-.82,1.54,1,.19);
  part(parts,wood,0x1f8a5d,0,1.08,0,1.16,.85,1.05);
  for (const [w,h] of [[.58,.16],[.16,.58]])part(parts,wood,0xfff7df,0,1.13,.54,w,h,.06);
  const sign=panel('+10','#146044',1.96,.81);sign.position.set(0,2.03,0);
  root.add(bakeParts(parts),sign);models.set('repair',root);return root.clone();
}
