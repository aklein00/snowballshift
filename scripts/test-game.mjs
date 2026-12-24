import os from 'node:os';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import fs from 'node:fs';import assert from 'node:assert/strict';
const nodes=new Map();function el(){return {textContent:'',innerHTML:'',hidden:false,style:{},focus(){},click(){this.onclick?.()},children:[],appendChild(child){this.children.push(child);child.parent=this},remove(){if(this.parent)this.parent.children=this.parent.children.filter(child=>child!==this)},replaceChildren(){this.children=[]},clientWidth:450,clientHeight:640,addEventListener(){},setAttribute(){},querySelector(){return el()},getBoundingClientRect(){return {left:0,top:0,width:450,height:640}},getContext(){return new Proxy({},{get:(_,key)=>key==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}})}}}
globalThis.document={addEventListener(){},getElementById(id){if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)},createElement:el};globalThis.window={matchMedia:()=>({matches:false}),listeners:new Map(),addEventListener(name,fn){this.listeners.set(name,fn)}};globalThis.devicePixelRatio=1;globalThis.localStorage={getItem(){return null},setItem(){}};globalThis.requestAnimationFrame=()=>{};globalThis.ResizeObserver=class{observe(){}};
const voices=[];
globalThis.Audio=class {
  constructor(url){this.url=url;this.paused=true;voices.push(this)}
  play(){this.plays=(this.plays??0)+1;this.paused=false;return Promise.resolve()}
  pause(){this.paused=true}
};
import {AnimationMixer,AnimationClip,LoopOnce,Box3} from '../dist/vendor/three.module.js';
import {GLTFLoader} from '../dist/vendor/GLTFLoader.js';
import {createWatchtowerSanta} from '../dist/watchtower-santa.js';
import {actor,registerCrew,bake} from '../dist/lantern.js';
import {MeshoptDecoder} from '../dist/vendor/meshopt_decoder.module.js';
import {exposures,heldPose,registerEnemyMotion,registerDistancePoses,enemyPose,poseSequence} from '../dist/enemy-motion.js';
const crewScenes=await Promise.all(['elf-foreman','red-elf'].map(async name=>{
  const data=fs.readFileSync(new URL('../dist/art/models/'+name+'.glb',import.meta.url));
  return (await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene;
}));
registerCrew(...crewScenes);
for (const kind of ['foreman','loader']) {
  const geometry=actor(kind).geometry;
  const pos=geometry.attributes.position;
  const poses=geometry.morphAttributes.position.slice(1);
  assert.equal(poses.length,8);
  const soles=[-1,1].map(sign=>{
    for (let i=0;i<pos.count;i++) if (pos.getY(i)<.02 && sign*pos.getX(i)>0) return i;
    throw Error('Missing boot on '+kind);
  });
  for (const pose of poses) {
    assert.ok(soles.some(i=>Math.abs(pose.getY(i))<1e-6));
    for(let i=0;i<pos.count;i++) if (pos.getY(i)>1.32)
      assert.ok(pose.getX(i)===0 && pose.getY(i)===0 && pose.getZ(i)===0);
  }
  assert.ok(poses[1].getY(soles[0])>.12 && poses[1].getX(soles[0])<0);
  assert.ok(poses[6].getY(soles[1])>.12 && poses[6].getX(soles[1])>0);
}
const packed=fs.readFileSync(new URL('../dist/art/models/enemy-motion.glb',import.meta.url));
const guide=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
  packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength),'');
registerEnemyMotion(guide.scene);
for (const [kind,sequence] of Object.entries(exposures)) {
  const first=heldPose(kind,0);
  const boundary=poseSequence(kind).poses[0].end;
  assert.equal(first,heldPose(kind,boundary-.0001));
  assert.notEqual(first,heldPose(kind,boundary+.0001));
  assert.equal(poseSequence(kind).poses.length,sequence.length);
  for (const [frame] of sequence) {
    const mesh=guide.scene.getObjectByName(kind+'_'+frame);
    assert.ok(mesh.geometry.boundingBox.max.y>.2 && mesh.geometry.index.count>1000);
    assert.deepEqual(mesh.matrixWorld.elements,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
  }
}
const deathFile=fs.readFileSync(new URL('../dist/art/models/snowboss-collapse.glb',import.meta.url));
globalThis.testDeath=await new GLTFLoader().parseAsync(deathFile.buffer.slice(deathFile.byteOffset,deathFile.byteOffset+deathFile.byteLength),'');
for(const kind of ['bossWalk','boss']){
  const rig=testDeath.scene.clone(),mixer=new AnimationMixer(rig);
  const entry=mixer.clipAction(AnimationClip.findByName(testDeath.animations,kind)).setLoop(LoopOnce,1);
  entry.clampWhenFinished=true;entry.play();
  for(const [frame] of exposures[kind]){
    entry.paused=false;mixer.setTime(frame/24+.00001);rig.updateMatrixWorld(true);
    const assembled=new Box3().setFromObject(rig,true);
    const original=new Box3().setFromObject(guide.scene.getObjectByName(kind+'_'+frame),true);
    assert.ok(assembled.min.distanceTo(original.min)<.005 && assembled.max.distanceTo(original.max)<.005);
  }
}
const santaFile=fs.readFileSync(new URL('../dist/art/models/santa-tailored.glb',import.meta.url));
const santaSource=(await new GLTFLoader().parseAsync(santaFile.buffer.slice(santaFile.byteOffset,santaFile.byteOffset+santaFile.byteLength),'')).scene;
globalThis.testSanta=scene=>createWatchtowerSanta(scene,santaSource,bake);
const root=new URL('../',import.meta.url);
let s=fs.readFileSync(new URL('dist/game.js',root),'utf8').replace("'./scene-batches.js'",JSON.stringify(new URL('dist/scene-batches.js',root).href)).replace("'./ice-effects.js'",JSON.stringify(new URL('dist/ice-effects.js',root).href)).replace("'./vendor/three.module.js'",JSON.stringify(new URL('dist/vendor/three.module.js',root).href)).replace("'./crew-shuffle.js'",JSON.stringify(new URL('dist/crew-shuffle.js',root).href)).replace("'./enemy-motion.js'",JSON.stringify(new URL('dist/enemy-motion.js',root).href)).replace("'./run-report.js'",JSON.stringify(new URL('dist/run-report.js',root).href)).replace("'./audio.js'",JSON.stringify(new URL('dist/audio.js',root).href)).replace("'./lantern.js'",JSON.stringify(new URL('dist/lantern.js',root).href)).replace("new T.WebGLRenderer({canvas:$('game'),antialias:true,stencil:true})","({shadowMap:{},info:{reset(){},render:{calls:44,triangles:67321}},getPixelRatio(){return 1},setPixelRatio(){},setClearColor(){},setSize(){},render(){}})");
// The simulation exercises moving gates without a browser or an asset server.
s=s.replace('await lanternBridge(scene,renderer,mobile)', '({crew:new T.Group(), crate:new T.Group(),bossCollapse:testDeath, prepareBridge(){}, santa:testSanta(scene),weaponArt:{width:960,height:1040}})');
s=s.replace("'./victory-finale.js'",JSON.stringify(new URL('dist/victory-finale.js',root).href));
s=s.replace("'./boss-armor.js'",JSON.stringify(new URL('dist/boss-armor.js',root).href));
s+=`
export function check(assert, voices) {
  $('game').width=450;$('game').height=640;
  const beforeWarm=currentReport();
  const initTime=last;
  const renderTitle=renderer.render;
  let titleDraws=0;
  renderer.render=()=>titleDraws++;
  for(let i=0;i<=60;i++) frame(initTime+i*1000/60);
  renderer.render=renderTitle;
  portals.santa.reset();
  assert.ok(titleDraws>=20 && titleDraws<=25);
  assert.equal(titlePass,3);
  assert.equal(team.children.length,1);
  assert.equal(count,1);
  assert.equal(state,'ready');
  assert.equal(currentReport(),beforeWarm);
  assert.equal(voices.length,0);
  assert.equal(bullets.length+particles.length,0);
  assert.ok(scene.children.filter(o=>o.isInstancedMesh && o.geometry===box).every(b=>!b.visible));
  const scales=[];
  const sample=adaptiveResolution(1.25, scale=>scales.push(scale));
  const feed=(frames,ms)=>{for(let i=0;i<frames;i++) sample(ms);};
  feed(40,25);
  sample(); // Pausing discards a partial slowdown.
  feed(40,25);
  assert.deepEqual(scales,[]);
  feed(40,25);
  feed(315,16);
  assert.deepEqual(scales,[1]);
  feed(63,16);
  assert.deepEqual(scales,[1,1.25]);

  const santa=scene.getObjectByName('Santa on the watchtower balcony');
  const stars=scene.getObjectByName('Bell Burst starlight');
  const sleeve=santa.getObjectByName('Sleeve -1');
  const x=santa.position.x;
  portals.santa.update(.04);
  assert.equal(santa.position.x,x);
  portals.santa.update(.10);
  assert.notEqual(santa.position.x,x);
  portals.santa.update(1.3);
  const right=santa.position.x;
  portals.santa.update(1.25);
  assert.ok(santa.position.x<right);
  portals.santa.react('good');
  portals.santa.update(.37);
  assert.ok(sleeve.rotation.z<-1.8);
  portals.santa.react('alarm');
  assert.ok(sleeve.rotation.x<-1.5);
  const card=gates.find(g=>g.type==='crate').sign;
  for (let tier=2;tier<=8;tier++){
    paintWeapon(card,60,tier);
    assert.equal(card.userData.weaponLevel,tier);
    assert.equal(card.material.map.image.height,512);
    const version=card.material.map.version;
    for(const hp of [1212,999,252,100,99,10,9,1]){
      paintWeapon(card,hp,tier);
      assert.equal(card.material.map.version,version);
      assert.equal(card.geometry.drawRange.count,6*(3+String(hp).length));
      assert.ok(card.geometry.attributes.uv.array.every(u=>u>=0 && u<=1));
    }
  }
  const voice=name=>voices.find(v=>v.url.pathname.endsWith('/'+name+'.mp3'));
  assert.equal(voices.length,0);
  assert.equal($('music').textContent,'Music OFF');
  $('music').onclick();$('music').onclick();
  $('sound').onclick();$('sound').onclick();
  cue('ui-open');cue('ui-select');
  window.listeners.get('pageshow')();
  assert.equal(voices.length,0,'menus must stay silent until a shift starts');
  $('start').onclick();
  assert.equal(voice('ui-confirm').plays,1);
  pause();pause();
  finish(true);
  assert.equal(voice('holiday-spark'),undefined);
  assert.equal(voice('snowbound-warcarol'),undefined);
  start();
  $('music').onclick();
  const music=voice('snowbound-warcarol');
  assert.equal(music.paused,false);
  pause(); assert.equal(music.paused,true);
  pause(); assert.equal(music.paused,false);
  for (const [kind,type] of Object.entries(types)) {
    const unit=enemy(0,-12,kind), index=enemies.indexOf(unit);
    if (kind==='shield') {
      for (let i=0;i<3;i++) damageMonster(index);
      assert.ok(voice('shield-break'));
    }
    if (unit.hp>1) damageMonster(index);
    assert.equal(voice(type.defeatCue),undefined,kind+' played its defeat sound early');
    damageMonster(index,unit.hp);
    if (kind==='imp') assert.equal(voice(type.defeatCue),undefined);
    else assert.equal(voice(type.defeatCue).plays,1,kind);
  }
  for (let i=0;i<5;i++) damageMonster(enemies.findIndex(e=>e.kind==='imp'));
  assert.equal(voice('imp-down'),undefined);
  for (const [kind,name] of Object.entries(pickupSounds)) {
    collectDrop(kind); assert.equal(voice(name).paused,false);
  }
  collectDrop('freeze'); assert.equal(voice('banner-frost').paused,false);
  finish(true);
  const song=voice('holiday-spark'), hub=scene.getObjectByName('Brass center front');
  assert.equal(song.currentTime,bellLeadIn);
  song.readyState=4;song.currentTime=bellLeadIn+2.96;
  advanceVictory(.01);assert.equal(hub.visible,false);
  song.currentTime=bellLeadIn+3.00;advanceVictory(.01);assert.equal(hub.visible,true);
  song.readyState=0;
  assert.equal(voice('holiday-spark').paused,false); assert.equal(music.paused,true);
  assert.ok(voices.filter(v=>v.loop).every(v=>v.paused));
  start(); finish(true); start(); assert.equal(voice('holiday-spark').paused,true);
  finish(false); assert.equal(voice('loss').paused,false); start(); assert.equal(voice('loss').paused,true);
  $('sound').onclick();
  assert.equal(music.paused,false);
  $('music').onclick();
  assert.ok(voices.every(audio=>audio.paused));
  $('sound').onclick();
  assert.equal(music.paused,true);
  $('sound').onclick();
  assert.equal($('sound').textContent,'SFX OFF');
  start();
  assert.equal(count,1);assert.equal(enemies.length,70);
  assert.equal(new Set(enemies.map(e=>e.tint)).size,5);
  function withRoll(roll,simulate) {
    const random=Math.random;
    try {Math.random=()=>roll;return simulate();} finally {Math.random=random;}
  }
  function step(){update(1/60);particles.splice(0).forEach(p=>scene.remove(p.o))}
  assert.equal(gates.find(g => g.type === 'crate').hp, 60);
  recruit();
  enemy(2,4);
  shoot();
  const openingVolley = [...bullets];
  const muzzleXs = team.children.map(elf => team.position.x + elf.position.x - .2);
  xTarget = 4.6;
  for (let i = 0; i < 5; i++) step();
  assert.deepEqual(openingVolley.map(b => b.o.position.x), muzzleXs);
  assert.ok(openingVolley.every(b => b.o.position.z < 9));
  start();
  team.position.x=xTarget=-4.6;
  for(let i=0;i<90;i++)step();
  assert.equal(count,2);
  team.position.x=xTarget=4.6;
  for(let i=0;i<210;i++)step();
  assert.equal(upgrades,0);
  const openingCrate = gates.find(g => g.type === 'crate');
  assert.ok(openingCrate.hp > 0 && openingCrate.hp < 60);
  pause(); assert.equal(state,'paused'); pause(); assert.equal(state,'playing');
  // Clip the outside files of a two-row formation, then let the crate pass.
  start();
  for (let i = 1; i < 10; i++) recruit();
  team.position.x = xTarget = 2.5;
  const crate = gates.find(g => g.type === 'crate');
  crate.o.position.z = 9.35;
  step();
  assert.deepEqual(team.children.map(m => m.userData.slot), [0,1,3,5,6,7,8,9]);
  for (let i = 0; i < 90; i++) step();
  assert.deepEqual(team.children.map(m => m.userData.slot), [0,1,3,5,6,8]);
  assert.equal(upgrades,0);
  assert.equal(hp,100);
  recruit();
  assert.equal(team.children.at(-1).userData.slot,2);

  start();
  team.position.x = xTarget = 4.6;
  gates.find(g => g.type === 'crate').o.position.z = 9.35;
  step();
  assert.equal(count,0);
  assert.equal(state,'ended');
  assert.equal(hp,100);

  // Pausing must not put an artificial stall in the next five-second window.
  start();
  const t=Math.ceil(last);
  frame(t);frame(t+16);frame(t+76);
  pause();
  const draw=renderer.render;
  let pausedDraws=0;
  renderer.render=()=>pausedDraws++;
  frame(t+800);
  assert.equal(pausedDraws,0);
  resize();frame(t+820);frame(t+840);
  assert.equal(pausedDraws,1);
  renderer.render=draw;
  pause();frame(t+900);frame(t+916);
  assert.equal(report.frames,3);
  assert.equal(report.slowFrames,1);
  assert.equal(report.frameMillis,92);
  assert.match(currentReport(),/avg FPS/);
  assert.equal(report.perf.total,3);
  assert.equal(report.perf.firstSecondMax,60);
  assert.equal(report.perf.worst[0].gap,60);
  assert.equal(report.perf.worst[0].calls,44);
  assert.match(currentReport(),/450x640 buffer/);
  assert.match(currentReport(),/gap p50\\/p95\\/p99 16\\/60\\/60 ms/);
  assert.doesNotMatch(currentReport(),/NaN|undefined|Infinity/);
  // A stall belongs to the previous frame. Slow events survive bucket resets.
  const diag=new RunReport();
  const perf=diag.perf;
  Object.assign(perf,{device:'test',ready:500,firstSubmit:30});
  Object.assign(perf.previous,{time:0,logic:2,sync:3,submit:4,scale:1.25,
    calls:42,triangles:85000,crew:5,enemies:125,shots:9,fx:21,crate:true});
  diag.frame(112);
  perf.previous.crate=false;
  for (let i=0;i<99;i++)diag.frame(i<4 ? 40 : 16);
  assert.deepEqual(perf.columns(100),['16/112','2.0/3.0/4.0','42/85','125/9/21',1.25]);
  assert.equal(perf.worst[0].crate,true);
  assert.equal(perf.over33,5);
  assert.equal(perf.over100,1);
  assert.equal(perf.slowCrates,1);
  diag.sample(5,.016,false,5,2,100);
  assert.equal(perf.maxGap,0);
  assert.equal(perf.total,100);
  perf.pointer(-12);perf.pointer(25);
  diag.frame(215);
  assert.equal(perf.inputCount,1);
  assert.equal(perf.worst.length,5);
  assert.equal(perf.worst[0].gap,215);
  assert.equal(perf.firstSecondMax,112);
  assert.match(diag.format(5.2,'playing',5,2,100),/25\\/25 ms/);
  start();
  assert.equal(report.perf.total,0);
  assert.equal(report.perf.inputCount,0);

  // The low-water mark belongs to the splash unlock across all its offers.
  start();
  const splashLine=()=>currentReport().split('\\n').find(line=>line.startsWith('Splash upgrade crate,'));
  const offer=()=>{gate(4.6,-12,'crate');return gates.at(-1);};
  const lowerTo=(crate,hp)=>{while(crate.hp>hp)hitCrate(crate);};
  lowerTo(gates.find(g=>g.type==='crate'),0);
  lowerTo(offer(),0);
  assert.ok(splashLine().endsWith('none appeared'));
  const firstSplash=offer();
  assert.ok(splashLine().endsWith('252 / 252 HP'));
  lowerTo(firstSplash,37);
  firstSplash.o.position.z=15;step();
  assert.ok(!gates.includes(firstSplash));
  const secondSplash=offer();
  lowerTo(secondSplash,38);
  pause();assert.ok(splashLine().endsWith('37 / 252 HP'));pause();
  elapsed=5;report.sample(elapsed,1/60,false,count,upgrades,hp);
  lowerTo(secondSplash,9);
  assert.ok(splashLine().endsWith('9 / 252 HP'));
  lowerTo(secondSplash,0);
  lowerTo(offer(),1); // Wider splash is separate from the splash unlock.
  assert.ok(splashLine().endsWith('0 / 252 HP (cleared)'));
  bullets.length=0;enemy(0,9.5);shot=10;step();
  assert.equal(state,'ended');assert.ok(savedReport.includes(splashLine()));
  start();assert.ok(splashLine().endsWith('none appeared'));

  // A finishing shot on the contact frame saves the last elf.
  start();
  team.position.x = xTarget = 4.6;
  const nearlyCleared = gates.find(g => g.type === 'crate');
  nearlyCleared.o.position.z = 9.35;
  nearlyCleared.hp = 1;
  step();
  assert.equal(upgrades,1);
  assert.equal(count,1);
  assert.equal(state,'playing');

  start();
  enemy(0,9.5);
  shot = 1;
  step();
  assert.equal(count,0);
  assert.equal(state,'ended');
  assert.equal(hp,100);

  // Overlapping bodies get one crew casualty per 250 ms, including the trigger frame.
  start();
  for (let i=1;i<10;i++) recruit();
  spawn=10; shot=10;
  enemy(0,9.7,'captain');
  enemy(0,9.7,'boss');
  elapsed=22;
  // An imp at each occupied column makes this independent of boss steering.
  for (const column of columns) enemy(column*.67,9.85);
  step();
  assert.equal(count,9);
  assert.equal(protectedUntil,elapsed+.25);
  const peakGlow=crewPaint.emissiveIntensity;
  assert.ok(peakGlow>1);
  assert.ok(team.children.every(elf=>elf.material===crewPaint));
  assert.equal(actor('santa').material.emissive.getHex(),0);
  for (let i=0;i<14;i++) step();
  assert.ok(crewPaint.emissiveIntensity>0 && crewPaint.emissiveIntensity<peakGlow);
  assert.equal(count,9);
  update(.017);
  assert.equal(count,8);
  start();
  assert.equal(protectedUntil,0);
  assert.equal(crewPaint.emissiveIntensity,0);
  recruit();
  enemy(0,9.85);
  shot=10;step();
  assert.ok(crewPaint.emissiveIntensity>0);
  for(let i=0;i<16;i++) step();
  assert.equal(crewPaint.emissiveIntensity,0);
  start();
  recruit();
  const member=team.children[1];
  poseCrew(.016,0);
  elapsed=.14; poseCrew(.016,10);
  assert.ok(member.position.y>.25);
  shoot(); elapsed+=.035; poseCrew(.016,12);
  assert.notEqual(member.morphTargetInfluences[0],team.children[0].morphTargetInfluences[0]);
  const incoming=enemy(0,9.05); incoming.speed=4.4;
  poseCrew(.016,0);
  assert.ok(team.children[0].rotation.x<0);
  assert.equal(count,2);
  hitCrew(team.position,.01,.01,'test',false,1);
  assert.ok(particles.some(p=>p.o.isSprite && p.life<=.15));
  start();

  // Keyboard and drag use actual bridge displacement. A direction change
  // reverses each elf's current phase, and a held key at the rail is idle.
  while(count<25) recruit();
  keys.d=true;step();step();
  const feet=elf=>elf.morphTargetInfluences.slice(1);
  assert.ok(new Set(team.children.map(elf=>feet(elf).findIndex(w=>w>0))).size>=6);
  const front=team.children[0],phase=front.userData.shufflePhase;
  keys.d=false;keys.a=true;step();
  assert.ok(front.userData.shufflePhase<phase);
  keys.a=false;keys.d=true;team.position.x=xTarget=5.5;
  for(let i=0;i<12;i++) step();
  assert.ok(team.children.every(elf=>feet(elf).every(w=>w===0)));
  keys.d=false;xTarget=-2;step();
  assert.ok(team.children.every(elf=>elf.userData.shuffleDir===-1));
  upgradeCrew();
  assert.ok(team.children.every(elf=>feet(elf).length===8));
  start();

  // Inspect the actual submissions while the source layers are masked.
  // Even a differently crouched elf stays batched with its own pose.
  start();for(let i=0;i<5;i++) recruit();
  for(const member of team.children) member.morphTargetInfluences.fill(0);
  team.children[0].morphTargetInfluences[0]=.6;
  const signs=gates.filter(g=>g.type==='crew').map(g=>g.sign);
  assert.ok(signs.every(sign=>sign.material===signs[0].material));
  const originalRender=renderer.render;
  const verifyBatches=()=>{
    const batches=scene.children.filter(o=>o.isInstancedMesh && o.visible);
    const shared=batches.find(b=>b.material===signs[0].material);
    assert.equal(shared.count,signs.length);
    assert.equal(shared.renderOrder,2);
    assert.equal(shared.material.stencilFunc,T.NotEqualStencilFunc);
    assert.ok(signs.every(sign=>sign.layers.mask===0));
    const crewBatches=batches.filter(b=>b.material===crewPaint);
    assert.equal(crewBatches.length,2);
    for(const batch of crewBatches){
      const members=team.children.filter(o=>o.geometry===batch.geometry);
      assert.equal(batch.count,members.length);
      assert.ok(batch.castShadow);
      for(const [i,member] of members.entries()){
        assert.equal(member.layers.mask,0);
        const sample=member.clone();
        sample.morphTargetInfluences.fill(-1);
        batch.getMorphAt(i,sample);
        assert.deepEqual(sample.morphTargetInfluences,member.morphTargetInfluences.map(Math.fround));
      }
    }
  };
  renderer.render=verifyBatches;
  renderScene();
  assert.ok(signs.every(sign=>sign.layers.mask===1));
  assert.ok(team.children.every(o=>o.layers.mask===1));
  team.children[2].morphTargetInfluences[1]=.45;
  freezeGates();renderScene();
  renderer.render=originalRender;
  start();

  // Fire into a cluster after each earned upgrade, with two monsters in one file.
  start();
  for (let tier = 0; tier <= 4; tier++) {
    if (tier) {
      gate(4.6, -12, 'crate');
      const target = gates.at(-1);
      while (target.hp > 0) hitCrate(target);
    }
    enemy(-.2, 8);
    const lead = enemies.at(-1);
    enemy(.5, 8);
    const neighbor = enemies.at(-1);
    enemy(-.2, 7.5);
    const trailing = enemies.at(-1);
    const widerOnly=enemy(-1.17,8);
    shoot();
    const round = bullets.at(-1);
    assert.equal(round.speed, [12,24,38,38,38][tier]);
    indexTargets(.04);
    assert.ok(advanceBullet(round, .04));
    assert.ok(!enemies.includes(lead));
    assert.equal(enemies.includes(neighbor), tier < 3);
    assert.equal(enemies.includes(trailing), tier < 3);
    assert.equal(enemies.includes(widerOnly),tier<4);
    for (const survivor of [neighbor, trailing, widerOnly]) {
      if (enemies.includes(survivor)) popEnemy(enemies.indexOf(survivor));
    }
  }

  // Crates apply on the final hit. There is no second choice to collect.
  start();while(gates.length)clearGate(0);
  for(let tier=1;tier<=7;tier++){
    const crate=offer();
    lowerTo(crate,0);
    assert.equal(upgrades,tier);
    assert.equal(gates.length,0);
    shoot();assert.equal(bullets.length,1);
    const round=bullets.pop();
    assert.equal(round.radius,tier<3 ? 0 : .92+.1*(tier-3));
    if(tier>=4)assert.ok(report.events.at(-1).includes('Wider splash'));
  }

  // Both fast shots cross a band boundary before the next index rebuild.
  // The second must pass through the first casualty to reach the next imp.
  start();
  enemies.length=0;
  upgrades=2;
  const nearer=enemy(-.2,5.9), farther=enemy(-.2,5.7);
  shoot();shoot();
  for (const round of bullets) round.o.position.z=8.1;
  indexTargets(.04);
  assert.ok(advanceBullet(bullets[0],.04));
  assert.deepEqual(enemies,[farther]);
  assert.ok(nearer.hp<=0);
  assert.ok(advanceBullet(bullets[1],.04));
  assert.equal(enemies.length,0);

  start();
  // Armor groups hits by the originating volley, even when different tiers
  // arrive out of order. Splash and direct hits on one enemy share that rule.
  const aceTarget=enemy(0,3,'ace');
  const courierTarget=enemy(.4,3,'courier');
  const firstVolley={}, nextVolley={};
  hitMonster(enemies.indexOf(aceTarget),1.1,firstVolley);
  hitMonster(enemies.indexOf(courierTarget),0,firstVolley);
  assert.equal(aceTarget.hp,types.ace.hp-1);
  assert.equal(courierTarget.hp,types.courier.hp-1.5);
  hitMonster(enemies.indexOf(courierTarget),0,nextVolley);
  hitMonster(enemies.indexOf(courierTarget),0,firstVolley);
  assert.equal(courierTarget.hp,types.courier.hp-3);
  damageMonster(enemies.indexOf(courierTarget),8);
  assert.equal(courierTarget.hp,types.courier.hp-11);
  elapsed=4;
  damageMonster(enemies.indexOf(aceTarget),50);
  assert.match(currentReport(),/Bellwing Ace 4.0s .1 defeated, 0 breached/);
  start();
  syncCrowd();
  const batches=[...crowd.values()].filter(batch=>batch.count);
  assert.ok(batches.length>=3 && batches.length<=8);
  assert.equal(batches.reduce((sum,batch)=>sum+batch.count,0),70);
  const shield = enemy(0,0,'shield');
  const armorMesh = shield.o.children[0];
  const intact=poseSequence('shield').poses.map(p=>p.geometry);
  for (const damage of [1,10]) {
    damageMonster(enemies.indexOf(shield),damage);
    assert.ok(intact.includes(enemyPose(shield,elapsed+20)));
    assert.ok(intact.includes(armorMesh.geometry));
  }
  damageMonster(enemies.indexOf(shield));
  assert.equal(shield.shieldHits,3);
  assert.equal(shield.hp,types.shield.hp-3);
  const recovery=poseSequence('shieldless').poses;
  assert.equal(armorMesh.geometry,recovery[0].geometry);
  assert.ok(poseSequence('shieldlessWalk').poses.some(p=>p.geometry===enemyPose(shield,elapsed+20)));
  assert.ok(recovery.at(-1).geometry.index.count>intact[0].index.count*.32);
  damageMonster(enemies.indexOf(shield),shield.hp);
  assert.ok(!enemies.includes(shield));

  const protectedBrute=enemy(0,-7,'shield');
  const neighbor=enemy(.6,-7,'courier');
  const bruteIndex=enemies.indexOf(protectedBrute), neighborIndex=enemies.indexOf(neighbor);
  const firstBruteVolley={}, secondBruteVolley={},thirdBruteVolley={};
  hitMonster(bruteIndex,1.1,firstBruteVolley);
  for(let i=0;i<12;i++) hitMonster(neighborIndex,1.1,firstBruteVolley);
  assert.equal(protectedBrute.shieldHits,1);
  assert.equal(protectedBrute.o.children[0].material,shieldPaint[1]);
  damageMonster(bruteIndex,1,secondBruteVolley);
  damageMonster(bruteIndex,1,firstBruteVolley); // A trailing shot from an older volley.
  assert.equal(protectedBrute.shieldHits,2);
  assert.equal(protectedBrute.o.children[0].material,shieldPaint[2]);
  damageMonster(bruteIndex,1,thirdBruteVolley);
  damageMonster(bruteIndex,2,thirdBruteVolley); // Exposed body takes full damage.
  assert.equal(protectedBrute.hp,types.shield.hp-5);

  for (const side of [-1,1]) {
    start();while(count<5) recruit();
    const boss=enemy(side*3.3,-4,'boss'), index=enemies.indexOf(boss);
    damageMonster(index,types.boss.hp/2);
    damageMonster(index,1);
    assert.equal(boss.hp,types.boss.hp/2-1);
    assert.equal(report.events.filter(line=>line.includes('ice sweep')).length,1);
    assert.equal(boss.sweep.side,side);
    team.position.x=side*3.9;
    const tick=()=>{elapsed+=1/60;moveMelee(boss,1/60);};
    while (!fissure.mesh.visible && elapsed<3) tick();
    assert.ok(fissure.mesh.visible);
    const fist=new T.Vector3(boss.stroke.x,0,boss.stroke.z).applyQuaternion(boss.o.quaternion).add(boss.o.position);
    assert.ok(Math.abs(fist.x-boss.sweep.lane)<.02);
    while (elapsed-boss.sweep.impactAt<bossSweepTiming.warning-.04) tick();
    assert.equal(count,5); // Standing on the warning is safe.
    team.position.x=side<0 ? 0 : -5;
    let peakRidge=0;
    while (boss.sweep && elapsed<6) {
      tick();
      for(const batch of fissure.mesh.children) {
        assert.ok(batch.count<=batch.instanceMatrix.count);
        assert.ok(batch.count<=batch.instanceColor.count);
      }
      peakRidge=Math.max(peakRidge,fissure.mesh.children[0].count);
    }
    assert.equal(peakRidge,50);
    assert.ok(!boss.sweep && !fissure.mesh.visible);
    assert.equal(count,side<0 ? 4 : 5);
    assert.equal(report.losses['Snowboss ice sweep']||0,side<0 ? 1 : 0);
    damageMonster(index,1);assert.ok(!boss.sweep);
  }
  start();
  for(const dodge of [false,true]){
    start();enemies.length=0;while(count<12)recruit();
    const chief=enemy(0,5,'boss');
    const max=types.boss.hp;
    damageMonster(0,.35*max-1);assert.equal(chief.phase,1);
    damageMonster(0,1);assert.equal(chief.phase,2);
    assert.ok(chief.sweep && chief.armor);
    damageMonster(0,.30*max);assert.equal(chief.phase,3);
    assert.equal(chief.armor,null);assert.equal(enemies.length,13);
    assert.ok(enemies.slice(1).every(e=>e.kind==='imp'));
    team.position.x=-chief.sweep.side*5;
    while(!chief.charge && elapsed<6){elapsed+=1/60;moveMelee(chief,1/60);}
    assert.ok(chief.charge && !fissure.mesh.visible);
    const marker=chief.charge.marker;
    if(dodge)team.position.x*=-1;
    for(let i=0;i<90;i++){elapsed+=1/60;moveMelee(chief,1/60);}
    assert.equal(count,dodge ? 12 : 10);assert.ok(!marker.parent);
    assert.ok(!chief.charge && !chief.chargePending);
    assert.equal(report.events.filter(e=>e.includes('Snowboss charged')).length,1);
    assert.equal(music.playbackRate,1.12);
  }
  start();assert.equal(music.playbackRate,1);
  const interrupted=enemy(-2,-10,'boss');
  damageMonster(enemies.indexOf(interrupted),types.boss.hp/2);
  for(let i=0;i<100;i++){elapsed+=1/60;moveMelee(interrupted,1/60);}
  assert.ok(fissure.mesh.visible);
  const gameplayProjection=camera.projectionMatrix.clone();
  damageMonster(enemies.indexOf(interrupted),interrupted.hp);
  assert.ok(bossDead && !fissure.mesh.visible);
  assert.equal(state,'celebrating');assert.ok($('overlay').hidden);
  const stoppedAt=elapsed, intAtWin=hp, crewAtWin=count, scoreAtWin=kills;
  const cameraAtHit=camera.position.clone(),orientation=interrupted.o.quaternion.clone();
  const pelvis=interrupted.o.getObjectByName('Pelvis'),chest=interrupted.o.getObjectByName('Chest');
  const shin=interrupted.o.getObjectByName('FarShin'),thigh=interrupted.o.getObjectByName('FarThigh');
  const tall=pelvis.position.y;
  advanceVictory(.30);
  assert.ok(camera.projectionMatrix.equals(gameplayProjection),'Keep the gameplay framing as the Snowboss falls');
  assert.ok(pelvis.position.y<tall-.4 && shin.quaternion.angleTo(thigh.quaternion)>.55);
  const hold=chest.quaternion.clone(),opacity=chest.material.opacity;
  advanceVictory(.04);assert.ok(chest.quaternion.equals(hold));assert.equal(chest.material.opacity,opacity);
  advanceVictory(.21);
  const palm=interrupted.o.getObjectByName('NearHand'),elbow=interrupted.o.getObjectByName('NearForearm');
  const palmAtContact=palm.position.clone(),elbowAtContact=elbow.quaternion.clone(),atBrace=chest.position.y;
  advanceVictory(.22);assert.ok(chest.material.opacity<.55 && chest.material.opacity>0);
  assert.ok(palm.position.distanceTo(palmAtContact)<.06 && elbow.quaternion.angleTo(elbowAtContact)>.1);
  assert.ok(chest.position.y<atBrace-.12);
  assert.ok(interrupted.o.quaternion.equals(orientation) && camera.position.equals(cameraAtHit));
  advanceVictory(.20);assert.ok(camera.position.distanceTo(cameraAtHit)>0);
  assert.ok(camera.projectionMatrix.equals(gameplayProjection),'Impact shake must preserve the gameplay framing');
  advanceVictory(.25);assert.ok(!interrupted.o.visible && camera.position.equals(cameraAtHit));
  update(.04);assert.deepEqual([elapsed,hp,count,kills],[stoppedAt,intAtWin,crewAtWin,scoreAtWin]);
  start();
  const bellBoss=enemy(0,2,'boss');bellBoss.hp=5;
  collectDrop('bell');assert.ok(bossDead && state==='celebrating');

  start();
  const marching=enemy(3,-16,'shield');
  const before=marching.walkTime;
  advanceGame(.04);
  assert.ok(marching.walkTime>before);
  for(let hit=0;hit<3;hit++) damageMonster(enemies.indexOf(marching));
  const breakZ=marching.o.position.z;
  for(let i=0;i<12;i++) advanceGame(.04);
  assert.equal(marching.o.position.z,breakZ);
  for(let i=0;i<32;i++) advanceGame(.04);
  assert.ok(marching.o.position.z>breakZ);
  assert.ok(poseSequence('shieldlessWalk').poses.some(p=>p.geometry===marching.o.children[0].geometry));
  start();
  const closeBoss=enemy(0,9,'boss');
  advanceGame(.016);
  assert.equal(count,1);
  assert.ok(!closeBoss.swing);
  assert.ok(poseSequence('bossWalk').poses.some(p=>p.geometry===closeBoss.o.children[0].geometry));

  // Exercise both chiefs from their real entry positions to the front rank.
  // Walking, contact and recovery have separate clocks; dodging commits no hit.
  for (const kind of ['captain','boss']) {
    for (const edge of [-4.6,4.6]) {
      start();team.position.x=xTarget=edge;
      for(let i=0;i<4;i++) recruit();
    const chief=enemy(0,kind==='boss' ? -22 : -26,kind);
      const stepChief=()=>{elapsed+=1/60;moveMelee(chief,1/60);};
      const walk=poseSequence(kind+'Walk').poses;
      assert.ok(walk.some(p=>p.geometry===enemyPose(chief,elapsed)));
      while (!chief.swing && elapsed<20) stepChief();
      assert.ok(chief.swing && chief.planted && chief.o.position.z<team.position.z);
      const planted=chief.o.position.clone();
      while (!chief.swing.resolved && elapsed<20) {
        assert.equal(count,5);
        stepChief();
        assert.ok(chief.o.position.equals(planted));
      }
      assert.equal(count,4);
      const first=chief.swing;
      while (chief.swing===first) {stepChief();assert.equal(count,4);}
      for(let i=0;i<400 && !chief.swing;i++) stepChief();
      assert.ok(chief.swing);
      if (kind==='captain') assert.ok(first.stroke.x*chief.swing.stroke.x<0);
      team.position.x=-edge;stepChief();
      assert.equal(chief.swing,null);
      assert.equal(count,4);
      assert.ok(!chief.planted && walk.some(p=>p.geometry===enemyPose(chief,elapsed)));
    }
  }
  start();
  const vehicle = enemy(-3,-10,'lobber');
  vehicle.cooldown=.23;
  assert.notEqual(enemyPose(vehicle,elapsed),poseSequence('lobber').poses[0].geometry);
  launchParcel(vehicle);
  assert.equal(enemyPose(vehicle,elapsed),poseSequence('lobber').poses[4].geometry);
  updateParcels(.9);
  assert.ok(parcels[0].o.position.y > 5);
  team.position.x = 4;
  updateParcels(.91);
  assert.equal(parcels.length,0);
  assert.equal(count,1);
  launchParcel(vehicle);
  updateParcels(1.81);
  assert.equal(count,0);
  assert.equal(report.losses['Parcel blast'],1);
  start();
  assert.equal(parcels.length,0);
  assert.equal(report.lobs,0);

  // Nameplates never enter the scene, including on both bosses.
  for (const kind of ['captain','boss']) {
    const unit = enemy(0,-20,kind);
    assert.equal(unit.o.children.length,1);
    assert.equal(unit.sign,undefined);
  }

  start();
  const near = enemy(0,7);
  const second = enemy(0,4);
  const outside = enemy(4,7);
  const armored = enemy(0,5,'captain');
  spawnDrop('boulder',0,9.7);
  for (let i=0;i<30;i++) updateDrops(1/60);
  assert.ok(!enemies.includes(near) && !enemies.includes(second));
  assert.ok(enemies.includes(outside));
  assert.equal(armored.hp,types.captain.hp-5);
  assert.equal(report.boulderDefeats,2);
  assert.equal(upgrades,0);

  start();
  const inRange = enemy(2,1);
  const beyond = enemy(2,-4);
  launchParcel(enemy(3,0,'lobber'));
  spawnDrop('bell',0,9.7);
  updateDrops(.01);
  assert.ok(!enemies.includes(inRange) && enemies.includes(beyond));
  assert.ok(stars.visible);
  const casting=sleeve.rotation.x;
  portals.santa.react('good');
  assert.equal(sleeve.rotation.x,casting);
  portals.santa.update(.25);
  assert.equal(stars.count,13);
  portals.santa.update(.58);
  assert.equal(stars.visible,false);
  assert.equal(parcels.length,0);
  spawnDrop('overdrive',0,9.7);
  updateDrops(.01);
  step();
  assert.equal(rapidUntil,3);
  assert.ok(Math.abs(shot - (1/9 - 1/60)) < 1e-9);
  elapsed=rapidUntil;
  shot=0;
  step();
  assert.ok(Math.abs(shot - (1/6 - 1/60)) < 1e-9);
  assert.equal(upgrades,0);

  // Count distinct volleys for the same four seconds on slow and fast devices.
  for (const fps of [25, 30, 45, 48, 50, 60, 120]) {
    for (const rapid of [false, true]) {
      start();
      if (rapid) collectDrop('overdrive');
      let volleys = 0;
      for (let i = 0; i < fps * 4; i++) {
        const previous = lastVolley;
        update(1/fps);
        if (lastVolley !== previous) volleys++;
      }
      // A pickup covers the first three seconds. The fourth uses normal fire.
      assert.equal(volleys, rapid ? 3*9+6 : 4*6);
      assert.ok(Math.abs(report.overdriveSeconds-(rapid ? 3 : 0))<1e-8);
    }
  }

  start();
  team.position.x=xTarget=-4.6;
  const banner=gates.find(g=>g.type==='crew');
  banner.o.position.z=9.6;
  spawnDrop('freeze',-4.6,9.7);
  step();
  assert.equal(count,1);
  assert.equal(banner.ice.visible,true);
  assert.equal(banner.o.position.z,9.6);
  gate(-4.6,-30,'crew');
  assert.ok(gates.at(-1).ice.visible);
  elapsed=frozenUntil;
  step();
  assert.ok(!gates.includes(banner));
  assert.equal(count,2);
  assert.ok(gates.filter(g=>g.type==='crew').every(g=>!g.ice.visible));
  assert.match(currentReport(),/Recruit banners thawed/);

  start();
  for (let i=1;i<9;i++) recruit();
  const flanker=enemy(-4.25,-5);
  throwIce(flanker);
  for (let i=0;i<65;i++) updateFlankShots(1/60);
  assert.equal(count,8);
  assert.equal(report.losses['Flank shard'],1);
  assert.equal(flankShots.length,0);
  start();
  assert.ok(!rapidUntil && !frozenUntil && !nextDrop);
  assert.ok(!drops.length && !boulders.length && !pulses.length);

  // Flanker intervals follow each timing window and the current crew size.
  assert.deepEqual([9,10,11,12,14,15,25].map(n=>flankInterval(30,n)),[7,4.25,4.25,3,3,2,2]);
  assert.deepEqual([24.99,25,64.99,65].map(t=>flankInterval(t,12)),[7,3,3,6]);
  assert.deepEqual([14.99,15,49.99,50,65].map(t=>flankInterval(t,15)),[7,2,2,3,6]);
  for (const t of [65,79.99,80,99.99]) {
    assert.deepEqual([17,18,25].map(n=>flankInterval(t,n)),[t<80 ? 6 : 5,3,3]);
  }
  assert.equal(flankInterval(100,18),5);
  // Cross both sides of the threshold halfway through a reinforcement cycle.
  start();elapsed=30;spawn=shot=gateTimer=20;flankTimer=0;
  while(gates.length)clearGate(0);
  while(count<15)recruit();
  const flankers=()=>enemies.filter(e=>e.canThrow!==undefined).length;
  step();assert.equal(flankers(),2);
  for(let i=0;i<60;i++)step();
  hitCrew(team.position,.01,.01,'test',false,1);
  assert.equal(count,14);
  protectedUntil=elapsed+10; // Keep stray hits from changing the controlled crew sizes.
  for(let i=0;i<80;i++)step();
  assert.equal(flankers(),2);
  for(let i=0;i<12;i++)step();
  assert.equal(flankers(),4);
  recruit();assert.equal(count,15);
  for(let i=0;i<110;i++)step();
  assert.equal(flankers(),4);
  for(let i=0;i<12;i++)step();
  assert.equal(flankers(),6);
  // One cycle straddles the wave change at 80. Dropping an elf and
  // recruiting it back both change the pace of the cycle already underway.
  start();elapsed=78;flankTimer=0;
  while(count<18)recruit();
  while(gates.length)clearGate(0);
  enemies.length=0;spawn=shot=gateTimer=30;nextPatrol=8;nextDrop=dropSchedule.length;
  nextShields=nextLobber=120;captainSpawned=true;
  protectedUntil=elapsed+20;
  const pairTimes=[];
  const tickFlankers=(frames)=>{
    for(let i=0;i<frames;i++){
      step();
      if(enemies.some(e=>e.canThrow && e.enteredAt===elapsed)){
        assert.equal(enemies.filter(e=>e.canThrow && e.enteredAt===elapsed).length,2);
        pairTimes.push(elapsed);
      }
    }
  };
  tickFlankers(181);
  assert.equal(pairTimes.length,2);
  assert.ok(Math.abs(pairTimes[1]-pairTimes[0]-3)<.02);
  tickFlankers(90);protectedUntil=0;
  hitCrew(team.position,.01,.01,'test',false,1);assert.equal(count,17);
  protectedUntil=elapsed+20;
  tickFlankers(119);assert.equal(pairTimes.length,2);
  tickFlankers(33);assert.equal(pairTimes.length,3);
  assert.ok(Math.abs(pairTimes[2]-pairTimes[1]-4)<.04);
  tickFlankers(120);recruit();assert.equal(count,18);
  tickFlankers(110);assert.equal(pairTimes.length,4);
  assert.ok(Math.abs(pairTimes[3]-pairTimes[2]-3.8)<.05);
  start();elapsed=22;spawn=shot=10;step();
  const captain=enemies.find(e=>e.kind==='captain');
  assert.equal(enemies.filter(e=>e.kind==='shield').length,2); // Only the scheduled pair.
  assert.equal(captain.hp,136);
  assert.ok(captain.bar && captain.fill);
  assert.ok(!enemies.find(e=>e.kind==='imp').bar);
  const host=healthLayer.children.length;
  damageMonster(enemies.indexOf(captain),34);
  assert.equal(captain.fill.style.transform,'scaleX(0.75)');
  damageMonster(enemies.indexOf(captain),102);
  assert.equal(healthLayer.children.length,host-1);
  const brute=enemies.find(e=>e.kind==='shield');
  const impHeight=actor('imp').geometry.boundingBox.max.y*1.21;
  assert.ok(brute.o.children[0].geometry.boundingBox.max.y*brute.o.scale.y>impHeight*1.5);
  const breacher=enemy(4,15,'lobber');
  step();assert.ok(!healthLayer.children.includes(breacher.bar));
  start();assert.equal(healthLayer.children.length,0);
  // Use the scheduled 80-second pair. Keep bullets and the rest of the wave
  // away so both crews face the same two enemies.
  for (const scenario of ['small','paired','crew shrinks','Ace defeated','Lobber defeated']) {
    start();elapsed=79.99;nextPatrol=6;nextLobber=80;nextShields=84;captainSpawned=true;
    while (count<(scenario==='small' ? 14 : 15)) recruit();
    while(gates.length)clearGate(0);
    spawn=shot=gateTimer=10;team.position.x=xTarget=-.5;
    step();
    const flyer=enemies.find(e=>e.kind==='ace'),vehicle=enemies.find(e=>e.kind==='lobber');
    assert.equal(enemies.filter(e=>e.kind!=='imp').length,2);
    assert.equal(Boolean(flyer.crossing),scenario!=='small');
    if(scenario==='crew shrinks')hitCrew(team.position,.01,.01,'test',false,1);
    if(scenario==='Ace defeated')popEnemy(enemies.indexOf(flyer));
    if(scenario==='Lobber defeated')popEnemy(enemies.indexOf(vehicle));
    for(let i=0;i<48;i++)step();
    const attacks=report.events.filter(e=>e.includes('Ace strafes'));
    if(scenario==='paired') {
      assert.equal(attacks.length,1);assert.equal(parcels.length,1);
      assert.equal(parcels[0].radius,.81);assert.equal(parcels[0].duration,1.8);
      const target=parcels[0].target.clone(),aim=flyer.aim.clone();
      assert.ok(aceRounds.length>0 && aceRounds[0].velocity.x>0);
      assert.ok(aim.x<target.x && flyer.o.position.x>flyer.crossing.startX);
      xTarget=4;
      for(let i=0;i<30;i++)step();
      assert.ok(target.equals(parcels[0].target) && aim.equals(flyer.aim));
      assert.equal(aceRounds.length,5);
    } else {
      assert.equal(attacks.length,0);assert.equal(parcels.length,0);
      if(scenario!=='Lobber defeated'){
        for(let i=0;i<45;i++)step();
        assert.equal(parcels.length,1); // Ordinary first launch at 1.5 seconds.
      }
    }
  }
  // Follow both scheduled paths all the way to the elves. The crew moves
  // into the gap after entry, so a homing cutter would fail this check.
  for(const [patrol,crewX,expectedSide] of [[0,0,1],[4,0,-1],[4,5.5,-1],[8,-5.5,1]]) {
    withRoll(.5,start);while(count<25)recruit();
    encounters.slots.length=0; // Isolate the two Pincers in this lane test.
    while(gates.length)clearGate(0);
    enemies.length=0;
    spawn=shot=gateTimer=flankTimer=30;
    nextShields=nextLobber=120;captainSpawned=bossSpawned=true;nextDrop=dropSchedule.length;
    elapsed=27+36*(patrol/4)-.005;nextPatrol=patrol;
    team.position.x=xTarget=crewX;step();
    const pair=enemies.filter(e=>e.kind==='pincer');
    assert.equal(pair.length,2);
    const [runner,cutter]=pair;
    const lane=runner.o.position.x;
    const direction=Math.sign(crewX-cutter.entryX);
    assert.equal(Math.sign(lane),expectedSide);
    assert.ok(runner.o.position.z>cutter.o.position.z);
    xTarget=(lane+crewX)/2;
    let previous=cutter.o.position.x;
    for(let frame=0;frame<480 && cutter.o.position.z<team.position.z;frame++){
      step();
      assert.equal(runner.o.position.x,lane);
      assert.ok((cutter.o.position.x-previous)*direction>=0);
      previous=cutter.o.position.x;
    }
    assert.ok(cutter.o.position.z>=team.position.z);
    assert.ok(Math.abs(cutter.o.position.x-crewX)<.001 && Math.abs(crewX-lane)>=4.9);
    assert.equal(count,25);
  }
  start();elapsed=35;nextPatrol=1;fieldPatrol();
  const moths=enemies.filter(e=>e.kind==='moth');
  moths.forEach(e=>movePatrol(e,2));
  assert.equal(moths.length,1);
  assert.ok(moths.every(e=>Math.abs(e.o.position.x)<Math.abs(e.entryX)));
  elapsed=44;fieldPatrol();
  const ace=enemies.find(e=>e.kind==='ace');
  movePatrol(ace,.5);assert.ok(ace.o.position.x>1.9);
  movePatrol(ace,.8);assert.ok(ace.o.position.x>3.8 && !ace.diveTarget);
  elapsed=54;fieldPatrol();
  // Both passes fly solo, even with a full crew. The nose dips at the
  // actual release, and only the marked, full-size bomb can land.
  for(const time of [54,90]){
    if(time===90){
      start();elapsed=90;nextPatrol=7;
      while(count<25)recruit();
      fieldPatrol();
    }
    const courier=enemies.find(e=>e.kind==='courier');
    const before=enemies.length;
    for(const z of [-22,-12,-4,.9]){
      courier.o.position.z=z;movePatrol(courier,1.25);
      assert.equal(parcels.length,0);assert.equal(enemies.length,before);
    }
    courier.o.position.z=1;movePatrol(courier,1);
    assert.equal(enemyPose(courier,elapsed),poseSequence('courier').poses[6].geometry);
    assert.ok(courier.o.position.x*courier.side>0);
    courier.o.position.z=8;movePatrol(courier,.2);
    assert.equal(courier.hp,52);
    assert.equal(enemies.length,before);
    assert.equal(parcels.length,1);
    assert.equal(parcels[0].hazard,'Courier bomb');
    assert.equal(parcels[0].radius,.9);
    assert.equal(parcels[0].duration,1.1);
  }

  // A tracer is consumed by its first contact. Damage belongs to that elf.
  start();recruit();
  function tracer(x) {
    const o=new T.Object3D();o.position.set(x,1,9);
    aceRounds.push({o,velocity:new T.Vector3(0,0,24)});
    updateAceRounds(.06);
    assert.equal(aceRounds.length,0);
  }
  tracer(0);tracer(-.67);tracer(0);assert.equal(count,2);
  protectedUntil=elapsed+.25;tracer(0);protectedUntil=0;
  tracer(0);assert.equal(count,1);
  assert.equal(team.children[0].userData.gunHits,1);
  assert.equal(report.losses['Ace gun'],1);
  recruit();assert.equal(team.children[1].userData.gunHits,undefined);

  withRoll(.5,start);elapsed=35;nextPatrol=1;fieldPatrol();
  const moth=enemies.find(e=>e.kind==='moth');
  // A still-active moth never gets a second one on the next patrol.
  elapsed=71;nextPatrol=5;fieldPatrol();
  assert.equal(enemies.filter(e=>e.kind==='moth').length,1);
  assert.equal(nextPatrol,6);
  const incomingShot=new T.Object3D();
  incomingShot.position.copy(moth.o.position);incomingShot.position.z+=8;
  bullets.push({o:incomingShot,speed:24});
  for(let frame=0;frame<18;frame++) {
    const oldX=moth.o.position.x;
    movePatrol(moth,1/60);
    incomingShot.position.z-=24/60;
    assert.ok(Math.abs(moth.o.rotation.z)<=.14);
    assert.ok(Math.abs(moth.o.position.x-oldX)<=3.6/60+.00001);
  }
  assert.ok(Math.abs(moth.o.position.x-incomingShot.position.x)>.8);
  bullets.length=0;
  for(let frame=0;frame<180;frame++) {
    movePatrol(moth,1/60);
    assert.ok(Math.abs(moth.o.rotation.z)<=.14);
  }
  moth.o.position.z=-12;step();assert.equal(moth.speed,7);
  assert.equal(moth.hp,20);
  for(let i=0;i<19;i++) hitMonster(enemies.indexOf(moth),0,{});
  assert.equal(moth.hp,1);
  moth.o.position.set(3,1.45,-3);shot=10;step();
  assert.equal(moth.speed,13.5);
  assert.equal(moth.o.position.x,3);
  assert.ok(moth.o.position.y<1.45);
  moth.o.position.z=9.8;step();
  assert.equal(count,1);
  moth.o.position.z=14;advanceGame(.016);
  assert.equal(hp,85);assert.equal(report.breaches,1);

  // Mirrored bursts should send the Ace into opposite banks. A shot
  // behind the aircraft cannot influence the chosen route.
  start();
  const startPoint=new T.Vector3(0,2,-12), bankLanding=new T.Vector3(0,1,10);
  const bankShot={o:new T.Object3D(),speed:24};
  bullets.push(bankShot);
  for(const side of [-1,1]){
    bankShot.o.position.set(side*2,0,10);
    assert.ok(chooseAceBank(startPoint,bankLanding,22/aceDiveSeconds)*side<0);
  }
  bankShot.o.position.set(2,0,-14);
  assert.ok(chooseAceBank(startPoint,bankLanding,22/aceDiveSeconds)>0);

  // Fly the real patrol from its entry position with the two timing extremes.
  for(const [roll,delay,response] of [[0,1.4,'hold'],[.999,2.7986,'dodge'],[.5,2.1,'intercept']]) {
    start();while(count<7)recruit();
    while(gates.length)clearGate(0);
    enemies.length=0;
    elapsed=44;nextPatrol=2;nextShields=nextLobber=120;captainSpawned=true;
    spawn=shot=gateTimer=flankTimer=20;
    withRoll(roll,fieldPatrol);
    const diver=enemies.find(e=>e.kind==='ace');
    assert.ok(Math.abs(diver.diveAfter-delay)<.0001);
    for(let i=0;i<72;i++) step();
    assert.equal(aceRounds.length,6);
    assert.ok(aceRounds.every(r=>Math.abs(r.velocity.length()-29)<.0001));
    while(!diver.diveTarget && elapsed<48) step();
    const committed=elapsed, target=diver.diveTarget.clone();
    assert.ok(Math.abs(committed-44-delay)<.018 && diver.o.position.z<0);
    assert.ok(target.z>=team.position.z);
    assert.ok(report.events.filter(line=>line.includes('committed to a dive')).length===1);
    const marker=diver.diveRing;
    assert.equal(marker.parent,scene);
    const mark=marker.position.clone();
    let maxBank=0;
    if(response==='dodge') xTarget=5;
    if(response==='intercept') hitMonster(enemies.indexOf(diver),0,{});
    while(enemies.includes(diver) && elapsed<50) {
      if(response==='intercept') hitMonster(enemies.indexOf(diver),0,{});
      step();
      assert.ok(diver.diveTarget.equals(target));
      assert.ok(marker.position.equals(mark));
      const t=Math.min(1,(elapsed-committed)/aceDiveSeconds);
      const direct=T.MathUtils.lerp(diver.diveStart.x,target.x,t);
      maxBank=Math.max(maxBank,Math.abs(diver.o.position.x-direct));
    }
    assert.ok(!enemies.includes(diver));
    const crashed=report.events.some(e=>e.includes('Ace crashed'));
    assert.equal(crashed,response!=='intercept');
    assert.ok(!marker.parent);
    if(crashed) {
      assert.ok(Math.abs(elapsed-committed-1.1)<.018);
      assert.ok(maxBank>.7);
      assert.ok(Math.abs(diver.o.position.x-target.x)<.001);
      assert.ok(report.events.at(-1).includes(response==='hold' ? 'crew lost ×' : 'no crew lost'));
    } else assert.ok(report.events.some(e=>e.includes('before impact')));
    assert.equal((report.losses['Ace crash']||0)>=2,response==='hold');
    assert.equal(hp,100);
  }

  // A single break can detonate a damaged carrier and its own airborne
  // parcel. The second carrier's parcel still threatens the crew.
  start();
  enemies.length=0;
  const source=enemy(0,0,'shield');
  const carrier=enemy(1,0,'lobber');
  const distant=enemy(-5,-10,'lobber');
  launchParcel(carrier);launchParcel(distant);
  parcels[0].o.position.set(2,2,8);
  const onRoad=enemy(4,0), underParcel=enemy(2,8);
  damageMonster(enemies.indexOf(carrier),carrier.hp-2);
  for(let i=0;i<3;i++)damageMonster(enemies.indexOf(source));
  updateChains(.01);
  assert.ok(!enemies.includes(source)); // The carrier blast reaches the exposed Brute.
  assert.ok(!enemies.includes(onRoad) && !enemies.includes(underParcel));
  assert.equal(report.chains.get('Ice Shield Brute'),1);
  assert.equal(report.chains.get('Parcel Lobber'),3);
  assert.equal(parcels.length,1);assert.equal(parcels[0].owner,distant);
  assert.equal(count,1);

  const shotDown=enemy(0,8,'ace');
  const underneath=enemy(0,9);
  damageMonster(enemies.indexOf(shotDown),shotDown.hp);
  updateChains(.18);assert.ok(enemies.includes(underneath));
  updateChains(.18);assert.ok(!enemies.includes(underneath));
  assert.equal(report.chains.get('Bellwing Ace'),1);
  assert.equal(count,1);
  const lastBoss=enemy(1,0,'boss');
  lastBoss.hp=2;
  queueBlast(source,source.o.position,2.35,2,0x70dcff);
  updateChains(.01);
  assert.equal(state,'celebrating');
  assert.equal(report.chains.get('Ice Shield Brute'),2);
  start();assert.equal(report.chains.size,0);
  assert.equal(fallingAces.length,0);assert.equal(blasts.length,0);

  for(const kind of ['golden','mimic','engineer','beast']){
    const unit=enemy(0,-16,kind);
    assert.equal(new Set(unit.poses).size,kind==='golden'?8:4);
    for(const [i,pose] of unit.poses.entries()){
      assert.equal(pose,actor(kind,i+1).geometry);
      assert.ok(pose.attributes.color.count===pose.attributes.position.count);
      pose.computeBoundingBox();
      assert.ok(pose.boundingBox.max.y*unit.o.scale.y>impHeight);
    }
  }
  start();
  const gold=enemy(4,-17,'golden');
  damageMonster(enemies.indexOf(gold),gold.hp);
  assert.equal(count,4);assert.equal(report.recruits,3);
  while(count<8)recruit();
  const recoveryImp=enemy(0,-5,'golden');
  damageMonster(enemies.indexOf(recoveryImp),recoveryImp.hp);
  assert.equal(count,11);assert.equal(report.recruits,6);
  start();while(count<9)recruit();
  const regular=enemy(0,-5,'golden');
  damageMonster(enemies.indexOf(regular),regular.hp);
  assert.equal(count,10);assert.equal(report.recruits,1);
  while(count<24)recruit();
  const extra=enemy(0,-5,'golden');
  damageMonster(enemies.indexOf(extra),extra.hp);
  assert.equal(count,25);assert.equal(report.recruits,2);
  assert.equal(report.goldenRecruits,2);
  const gift=enemy(-3,-27,'mimic');
  assert.ok(gift.bar.hidden);
  elapsed=1.3;moveElite(gift,.016);assert.ok(!gift.bar.hidden);
  damageMonster(enemies.indexOf(gift),gift.hp);
  assert.equal(rapidUntil,elapsed+2);
  collectDrop('overdrive');
  const expiry=elapsed+3;
  assert.equal(rapidUntil,expiry);
  elapsed+=.5;
  const overlap=enemy(-3,-18,'mimic');
  damageMonster(enemies.indexOf(overlap),overlap.hp);
  assert.equal(rapidUntil,expiry); // A shorter boost cannot extend or cut short a longer one.
  assert.ok(currentReport().includes('Golden Imp recruits ×2'));

  start();enemies.length=0;
  assert.ok(currentReport().includes('Golden Imp recruits ×0 / Overdrive 0.0s / Direct boulder defeats ×0'));
  const fixer=enemy(2,-12,'engineer'),guard=enemy(1,-12,'shield');
  damageMonster(enemies.indexOf(guard));elapsed=.4;moveElite(fixer,.01);
  assert.equal(guard.shieldHits,0);assert.equal(guard.hp,types.shield.hp);
  const chilled=enemy(2,-10),beyondIce=enemy(2,-2);
  damageMonster(enemies.indexOf(fixer),fixer.hp);
  step();assert.equal(chilled.o.position.z,-10);assert.ok(beyondIce.o.position.z>-2);
  elapsed+=2.3;step();assert.ok(chilled.o.position.z>-10);
  const ram=enemy(3,-19,'beast');
  elapsed+=1.5;moveElite(ram,.1);
  assert.ok(ram.charging);assert.equal(ram.o.position.x,3);
  damageMonster(enemies.indexOf(ram),ram.hp);
  assert.equal(drops.at(-1).kind,'boulder');

  withRoll(.1,start);elapsed=63;nextPatrol=4;fieldPatrol();
  assert.equal(enemies.at(-1).kind,'moth');
  for(const crew of [4,18]) {
    start();while(count<crew)recruit();
    encounters.slots=[{time:57,kind:'beast',side:1}];
    elapsed=57;eliteEncounter();
    assert.equal(enemies.at(-1).kind,crew===4?'golden':'beast');
  }

  start();const bomber=enemy(0,3,'courier');dropFlybyBomb(bomber);
  const landing=parcels[0].target.clone();team.position.x=4;
  updateParcels(.85);
  assert.ok(parcels[0].target.equals(landing));
  assert.ok(particles.some(p=>p.o.isSprite));
  updateParcels(.45);assert.equal(count,1);
  dropFlybyBomb(bomber);updateParcels(1.3);
  assert.equal(report.losses['Courier bomb'],1);
  start();
  function run(upgradeTarget) {
    start();let peak=0;
    for(let i=0;i<SHIFT_SECONDS*60+2 && state==='playing';i++){
      if(upgradeTarget) {
        const gateAhead=gates.some(g=>g.type==='crew' && !g.ice.visible && g.o.position.z>5 && g.o.position.z<11);
        const front=enemies.reduce((first,e)=>!first || e.o.position.z>first.o.position.z ? e : first,null);
        const threat=front && front.o.position.z>3;
        if(!threat && count<18 && gateAhead && (count<6 || upgrades+1>=Math.floor(count/4)))xTarget=-4.6;
        else if(!threat && count>=3 && upgrades<upgradeTarget && gates.some(g=>g.type==='crate'))xTarget=4.6;
        else xTarget=front ? front.o.position.x+.2 : 0;
        const crate = gates.find(g => g.type === 'crate');
        if (crate && crate.o.position.z > 6 && crate.hp > 2 * count) {
          xTarget = Math.min(xTarget, 1.3);
        }
      }
      const priorHP=hp;
      step();
      assert.ok(hp<=priorHP, 'workshop damage must persist');
      if (elapsed <= 10) assert.ok(enemies.every(e => e.kind === 'imp'));
      peak=Math.max(peak,enemies.length);
    }
    const bossEncounter=report.encounters.get('Snowboss');
    const bossSeconds=bossEncounter ? Number(bossEncounter.seconds.toFixed(1)) : null;
    return {hp,kills,bossDead,bossSeconds,time:Math.round(elapsed),count,upgrades,peak};
  }
  // One press on either result screen resets the shift through the play button.
  for(const won of [false,true]){
    start();elapsed=25;finish(won);
    if(won){assert.equal(state,'celebrating');assert.ok($('overlay').hidden);advanceVictory(resultsTime+.01);}
    portals.santa.update(.75);
    const approval=won?sleeve.rotation.z<-1.8:santa.getObjectByName('Coat').rotation.x>.4;
    assert.ok(approval);
    portals.santa.react('good');
    assert.equal(stars.visible,false);
    const enter=(repeat,target)=>window.listeners.get('keydown')({key:'Enter',repeat,target,preventDefault(){}});
    enter(true,$('start'));assert.equal(state,'ended');
    enter(false,{closest:()=>true});assert.equal(state,'ended');
    enter(false,won ? $('start') : document);assert.equal(state,'playing');
    assert.equal(elapsed,0);assert.equal(count,1);
    elapsed=2;enter(true,document);assert.equal(elapsed,2);
    enter(false,document);assert.equal(elapsed,2);
  }
  // Exercise both strategies. Chasing all seven crates can cost the crew,
  // while turning back to defend after the first wider blast can win.
  const idle=run(0),collector=withRoll(.5,()=>run(7));
  assert.ok(collector.upgrades>=4 && collector.time>=100);
  assert.ok(collector.bossDead || collector.count===0 || collector.hp===0 || collector.time===120);
  const active=withRoll(.5,()=>run(4));
  assert.equal(idle.hp,0);assert.ok(active.hp>0 && active.bossDead,JSON.stringify(active));
  assert.ok(active.time<120 && active.time>=100);
  assert.ok(savedReport.includes('win at '+elapsed.toFixed(1)+'s'));
  assert.match(savedReport,/22.0s Rime Captain enters/);
  assert.match(savedReport,/32.0s Parcel Lobber enters/);
  assert.match(savedReport,/100.0s Snowboss enters/);
  for(const [i,name] of ['Frost Pincer','Ribbon Moth','Bellwing Ace','Twin-Tail Courier'].entries())
    assert.ok(report.events.includes([27,35,44,54][i]+'.0s '+name+' patrol enters'));
  assert.equal(report.rows.length,Math.floor((elapsed+.00001)/5));
  assert.equal(currentReport(),savedReport);
  start();assert.equal(kills,0);assert.equal(upgrades,0);
  assert.equal(report.rows.length,0);
  return {idle,collector,active};
}
`;
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'snowball-test-'));try{const modulePath=path.join(temp,'game.mjs');fs.writeFileSync(modulePath,s);const m=await import(pathToFileURL(modulePath));console.log(JSON.stringify(m.check(assert,voices),null,2));}finally{fs.rmSync(temp,{recursive:true,force:true})}

// Each mobile mesh must follow its original animation frame across both
// distance boundaries, including the shield fragments and exposed armor.
const mobileBytes=fs.readFileSync(new URL('../dist/art/models/mobile-enemies.glb',import.meta.url));
const mobileGuide=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
  mobileBytes.buffer.slice(mobileBytes.byteOffset,mobileBytes.byteOffset+mobileBytes.byteLength),'');
registerDistancePoses(mobileGuide.scene);
for (const kind of ['imp','shield','shieldless','shieldlessWalk']) {
  const unit={kind:kind==='imp'?'imp':'shield',o:{position:{}},enteredAt:0,brokenAt:0,
    shieldHits:kind.startsWith('shieldless')?3:0};
  let time=0;
  for (const [frame,hold] of exposures[kind]) {
    unit.walkTime=time+hold/48;
    const age=kind==='shieldlessWalk'?3:unit.walkTime;
    for (const [z,suffix] of [[-22,'_lod2'],[-7,'_lod1'],[4,'']]) {
      unit.o.position.z=z;
      const scene=suffix?mobileGuide.scene:guide.scene;
      const name=kind+'_'+frame+suffix;
      assert.ok(enemyPose(unit,age)===scene.getObjectByName(name).geometry,name);
    }
    time+=hold/24;
  }
}
