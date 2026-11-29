import os from 'node:os';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import fs from 'node:fs';import assert from 'node:assert/strict';
const nodes=new Map();function el(){return {textContent:'',innerHTML:'',hidden:false,style:{},children:[],clientWidth:450,clientHeight:640,addEventListener(){},setAttribute(){},querySelector(){return el()},getBoundingClientRect(){return {left:0,top:0,width:450,height:640}},getContext(){return new Proxy({},{get:(_,key)=>key==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}})}}}
globalThis.document={getElementById(id){if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)},createElement:el};globalThis.window={addEventListener(){}};globalThis.devicePixelRatio=1;globalThis.localStorage={getItem(){return null},setItem(){}};globalThis.requestAnimationFrame=()=>{};globalThis.ResizeObserver=class{observe(){}};
const root=new URL('../',import.meta.url);
let s=fs.readFileSync(new URL('dist/game.js',root),'utf8').replace("'./vendor/three.module.js'",JSON.stringify(new URL('dist/vendor/three.module.js',root).href)).replace("'./audio.js'",JSON.stringify(new URL('dist/audio.js',root).href)).replace("'./lantern.js'",JSON.stringify(new URL('dist/lantern.js',root).href)).replace("new T.WebGLRenderer({canvas:$('game'),antialias:true})","({shadowMap:{},setPixelRatio(){},setClearColor(){},setSize(){},render(){}})");
// The simulation exercises moving gates without a browser or an asset server.
s=s.replace('await lanternBridge(scene,renderer)', '({crew:new T.Group(), crate:new T.Group()})');
s+=`
export function check(assert) {
  start();
  assert.equal(count,1);assert.equal(enemies.length,70);
  assert.equal(new Set(enemies.map(e=>e.tint)).size,5);
  function step(){update(1/60);particles.splice(0).forEach(p=>scene.remove(p.o))}
  team.position.x=xTarget=-4.6;
  for(let i=0;i<90;i++)step();
  assert.equal(count,2);
  team.position.x=xTarget=4.6;
  for(let i=0;i<210;i++)step();
  assert.ok(power>=2);
  pause(); assert.equal(state,'paused'); pause(); assert.equal(state,'playing');
  function run(pilot) {
    start();let peak=0;
    for(let i=0;i<5500 && state==='playing';i++){
      if(pilot) {
        const gateAhead=gates.some(g=>g.type==='crew' && g.o.position.z>5 && g.o.position.z<11);
        const threat=enemies.some(e=>e.o.position.z>3);
        if(!threat && count<14 && gateAhead && (count<4 || power>=Math.floor(count/3)))xTarget=-4.6;
        else if(!threat && count>=3 && power<8 && gates.some(g=>g.type==='crate'))xTarget=4.6;
        else xTarget=0;
      }
      step();peak=Math.max(peak,enemies.length);
    }
    return {hp,kills,bossDead,time:Math.round(elapsed),count,power,peak};
  }
  const idle=run(false),active=run(true);
  assert.equal(idle.hp,0);assert.ok(active.hp>0 && active.bossDead,JSON.stringify(active));
  start();assert.equal(kills,0);assert.equal(power,1);
  return {idle,active};
}
`;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'snowball-test-'));try{const modulePath=path.join(temp,'game.mjs');fs.writeFileSync(modulePath,s);const m=await import(pathToFileURL(modulePath));console.log(JSON.stringify(m.check(assert),null,2));}finally{fs.rmSync(temp,{recursive:true,force:true})}
