import {createVictoryFinale,bellLeadIn,resultsTime} from './victory-finale.js';
import * as T from './vendor/three.module.js';
import {fitArmor} from './boss-armor.js';
import {soundOn,musicOn,bossMusic,cue,fireWeapon,playing,openMenuAudio,finishAudio} from './audio.js';
import { sceneBatches } from './scene-batches.js';
import { RunReport } from './run-report.js';
import { actor, lanternBridge, positionBridgeCamera } from './lantern.js';
import { crackedShieldPaint, iceFissure, iceWake } from './ice-effects.js';
import { shuffleFeet } from './crew-shuffle.js';
import { bossSweepTiming, enemyPose, meleeStroke, poseSequence } from './enemy-motion.js';
const $=id=>document.getElementById(id),stage=$('stage');
openMenuAudio($('sound'),$('music'));
const renderer=new T.WebGLRenderer({canvas:$('game'),antialias:true,stencil:true});
// The HUD is HTML; only the 3D canvas uses the lower touch-device scale.
const mobile = window.matchMedia('(pointer: coarse)').matches;
const maxScale = Math.min(devicePixelRatio, mobile ? 1.25 : 2);
renderer.setPixelRatio(maxScale);
// Count the shadow and color passes together. Three normally resets between them.
renderer.info.autoReset=false;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor(0xbad3cc);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(39,1,.1,420);
positionBridgeCamera(camera);
const victory=createVictoryFinale(scene,camera);
const startButton = $('start');
const startCaption = startButton.innerHTML;
startButton.disabled = true;
startButton.textContent = 'Opening the bridge…';
let portals;
try {
  portals = await lanternBridge(scene,renderer,mobile);
} catch (error) {
  startButton.disabled = false;
  startButton.textContent = 'Retry loading the bridge';
  startButton.onclick = () => window.location.reload();
  throw error;
}
startButton.innerHTML = startCaption;
startButton.disabled = false;
const mats={};function mat(c){return mats[c]??=new T.MeshStandardMaterial({color:c,roughness:.8})}const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,10,8),cone=new T.ConeGeometry(1,1,8);
function mesh(g,c,x,y,z,sx=1,sy=sx,sz=sx,parent=scene){const o=new T.Mesh(g,mat(c));o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function label(text,color='#1e5746',w=3.7,h=1.45){const c=document.createElement('canvas');c.width=512;c.height=192;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,512,192);ctx.strokeStyle='#ffffff80';ctx.lineWidth=8;ctx.strokeRect(8,8,496,176);ctx.fillStyle='white';ctx.font='bold 142px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,104);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));o.rotation.x=-.18;return o}
function disposeLabel(o){o.material.map.dispose();o.material.dispose();o.geometry.dispose()}
const team = new T.Group();
scene.add(team);
team.position.set(0,0,10);
const WAVE_SECONDS = 40;
const SHIFT_SECONDS = 3 * WAVE_SECONDS;
const CONTACT_GRACE = .25;
const FLINCH_LEAD = .075;
let protectedUntil = 0;
let measureNextFrame = false;
let pointerTime=null, resized=false;
const readyMs=Math.round(performance.now());
document.addEventListener('visibilitychange',()=>{
  measureNextFrame=false;
  pointerTime=null;
});
let lastVolley = -1;
let crewPaint;
function showContactGrace() {
  const remaining = Math.max(0, protectedUntil - elapsed) / CONTACT_GRACE;
  crewPaint.emissiveIntensity = remaining > 0 ? .3 + 1.8 * remaining : 0;
}
function elf(slot) {
  const kind = slot % 3 === 1 ? 'loader' : 'foreman';
  const model = actor(kind,Math.min(upgrades + 1,3));
  if (!crewPaint) {
    crewPaint = model.material.clone();
    crewPaint.emissive.setHex(0xbceaff);
    crewPaint.emissiveIntensity = 0;
  }
  model.material = crewPaint;
  model.rotation.y = Math.PI;
  model.scale.setScalar(.83);
  model.position.set(columns[slot % 5] * .67, 0, Math.floor(slot / 5) * .7);
  model.userData.slot = slot;
  model.userData.spawned = elapsed;
  model.userData.shuffleOffset=(slot*.381966)%1;
  model.userData.shuffleRate=.96+.02*((slot*3)%5);
  model.userData.flinch = 0;
  // The foreman's square muzzle is higher than the loader's barrel.
  model.userData.shotHeight = kind === 'foreman' ? 1.44 : 1.12;
  model.castShadow = true;
  team.add(model);
}
let state='ready',count=1,upgrades=0,hp=100,kills=0,elapsed=0,xTarget=0,shot=0,spawn=0,gateTimer=0,bossSpawned=false,bossDead=false,best=0;
try{best=Number(localStorage.getItem('snowball-best'))||0}catch{}$('best').textContent=best||'—';
const enemies=[],gates=[],bullets=[],particles=[];const keys={};
let report = new RunReport();
let outcome = '';
let savedReport = '';
try { savedReport = localStorage.getItem('snowy-shift-last-run') || ''; } catch {}
$('copyRun').disabled = !savedReport;
function currentReport() {
  return state === 'ready' ? savedReport : report.format(elapsed, outcome || state, count, upgrades, hp);
}
$('copyRun').onclick = async () => {
  cue('ui-select');
  if (state === 'playing') pause();
  const value = currentReport();
  try {
    await navigator.clipboard.writeText(value);
    $('copyStatus').textContent = 'Run report copied.';
  } catch {
    const field = $('reportText');
    field.value = value; field.hidden = false; field.focus(); field.select();
    $('copyStatus').textContent = 'Report selected for copying.';
  }
};
const columns = [0, -1, 1, -2, 2];
function recruit() {
  if (team.children.length >= 25) return;
  const occupied = new Set(team.children.map(member => member.userData.slot));
  let slot = 0;
  while (occupied.has(slot)) slot++;
  elf(slot);
  count = team.children.length;
  $('squad').textContent = count;
}
function upgradeCrew() {
  for (const member of team.children) {
    const kind = member.userData.slot % 3 === 1 ? 'loader' : 'foreman';
    member.geometry = actor(kind,Math.min(upgrades+1,3)).geometry;
  }
}
function hitCrew(position, halfWidth, halfDepth, hazard, round=false, limit=Infinity) {
  if (elapsed < protectedUntil) return 0;
  let lost = 0;
  for (let i = team.children.length - 1; i >= 0; i--) {
    const member = team.children[i];
    const x = team.position.x + member.position.x;
    const z = team.position.z + member.position.z;
    if (Math.abs(position.x - x) > halfWidth + .24 ||
        Math.abs(position.z - z) > halfDepth + .24) continue;
    if (round && Math.hypot(position.x-x,position.z-z) > halfWidth+.24) continue;
    elfPop(x,member.position.y+.85,z);
    team.remove(member);
    lost++;
    if (lost===limit) break;
  }
  if (lost) recordCrewLoss(hazard,lost);
  return lost;
}
function recordCrewLoss(hazard,lost) {
  portals.santa.react('alarm');
  report.loss(hazard,lost);
  count=team.children.length;
  $('squad').textContent=count;
  toast(hazard+' hit · −'+lost+' crew');
  cue('elf-loss');
}
recruit();
function toast(text) {
  const message=document.createElement('span');
  message.textContent=text;
  message.addEventListener('animationend',()=>message.remove(),{once:true});
  $('toast').replaceChildren(message);
}
function burst(x,z,color,n=8,y=1) {
  for (let i=0;i<n;i++) {
    const o=new T.Object3D();
    o.position.set(x,y,z);
    o.scale.setScalar(.16);
    particles.push({o,color,vx:(Math.random()-.5)*7,vy:Math.random()*5+2,vz:(Math.random()-.5)*7,life:.65});
  }
}
const sparkMaterial = new T.MeshBasicMaterial({color:0xffe9a8, toneMapped:false});
const flashTexture = document.createElement('canvas');
flashTexture.width = flashTexture.height = 32;
const flashContext = flashTexture.getContext('2d');
const glow = flashContext.createRadialGradient(16,16,0,16,16,16);
glow.addColorStop(0,'rgba(255,252,227,.9)');
glow.addColorStop(.25,'rgba(255,206,126,.55)');
glow.addColorStop(1,'rgba(255,195,108,0)');
flashContext.fillStyle = glow;
flashContext.fillRect(0,0,32,32);
const flashMaterial = new T.SpriteMaterial({
  map:new T.CanvasTexture(flashTexture), blending:T.AdditiveBlending, depthWrite:false, toneMapped:false
});
const renderScene=sceneBatches(scene,camera,renderer,flashMaterial);
function glowPuff(x,y,z,size,life) {
  const flash = new T.Sprite(flashMaterial);
  flash.position.set(x,y,z);
  flash.scale.setScalar(size);
  scene.add(flash);
  particles.push({o:flash,vx:0,vy:0,vz:0,life,shrink:size/life});
}
function elfPop(x,y,z) {
  glowPuff(x,y,z,1.35,.14);
  for (let i=0;i<5;i++) {
    const angle=i*Math.PI*2/5 + Math.random()*.4;
    const o=new T.Mesh(box,sparkMaterial);
    o.position.set(x,y,z); o.scale.setScalar(.09); scene.add(o);
    particles.push({o,vx:2.1*Math.cos(angle),vy:1.5+Math.random()*1.8,
      vz:2.1*Math.sin(angle),life:.28,shrink:.09/.28});
  }
}
const snowTints = [0xffffff,0xf3f9ff,0xf3fff8,0xf9f4ff,0xfffbf2];
// One instanced draw per occupied silhouette, shared by every imp in that pose.
const crowd = new Map();
const impPaint = actor('imp').material;
function crowdBatch(geometry) {
  if (crowd.has(geometry)) return crowd.get(geometry);
  const batch = new T.InstancedMesh(geometry,impPaint,1024);
  batch.count=0;
  batch.frustumCulled=false;
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(batch);
  crowd.set(geometry, batch);
  return batch;
}
const tint = new T.Color();
let snowSerial = 0;
let flankTimer = 6;
let nextShields = 12, nextLobber = 32, captainSpawned = false;
const patrolEntryZ=-26;
const mothDiveZ=-3;
const aceDiveSeconds=1.1;
const aceCrashRadius=1.05;
const guidePatrols = [
  {kind:'pincer', time:27}, {kind:'moth', time:35},
  {kind:'ace', time:44}, {kind:'courier', time:54}
];
let nextPatrol=0;
const parcels = [];
const markerGeometry = new T.RingGeometry(.88, 1.05, 32);
const markerMaterial = new T.MeshBasicMaterial({color:0xff572e,side:T.DoubleSide});
const types = {
  imp:     {stride:3.1,name:'Snow imp', defeatCue:'imp-down', hp:1, size:.72, breach:5},
  shield:  {stride:3.5,name:'Ice Shield Brute', defeatCue:'brute-down', hp:8, size:1.7, breach:5},
  captain: {melee:true,stride:2.55,name:'Rime Captain', defeatCue:'captain-down', volleyArmor:true, hp:136, size:2.25, breach:18},
  lobber:  {name:'Parcel Lobber', defeatCue:'lobber-down', hp:22, size:2.2, breach:10},
  pincer:  {stride:3.0,name:'Frost Pincer', defeatCue:'pincer-down', volleyArmor:true, hp:16, size:1.3, breach:5},
  moth:    {name:'Ribbon Moth', defeatCue:'moth-down', flying:true, volleyArmor:true, hp:20, size:1, breach:15},
  ace:     {name:'Bellwing Ace', defeatCue:'ace-down', flying:true, volleyArmor:true, hp:28, size:1.4, breach:5},
  courier: {name:'Twin-Tail Courier', defeatCue:'courier-down', flying:true, volleyArmor:true, hp:52, size:1.45, breach:5},
  golden:  {elite:true,name:'Golden Imp', defeatCue:'recruit', hp:6, size:1.1, breach:5},
  mimic:   {elite:true,name:'Gift Mimic', defeatCue:'overdrive-bell', hp:12, size:1.4, breach:8},
  engineer:{elite:true,name:'Ice Engineer', defeatCue:'banner-frost', hp:14, size:1.35, breach:5},
  beast:   {elite:true,name:'Avalanche Beast', defeatCue:'boulder-bell', hp:26, size:1.9, breach:12},
  boss:    {melee:true,stride:3.5,name:'Snowboss', defeatCue:'boss-down', hp:450, size:2.3, breach:45}
};
function syncCrowd() {
  for (const batch of crowd.values()) batch.count=0;
  for (const e of enemies) {
    if (e.kind !== 'imp' || !e.o.visible) continue;
    const batch=crowdBatch(enemyPose(e,elapsed));
    e.o.updateMatrix();
    batch.setMatrixAt(batch.count,e.o.matrix);
    batch.setColorAt(batch.count++,tint.setHex(e.frozenUntil>elapsed ? 0x41dbff : e.tint));
  }
  for (const batch of crowd.values()) {
    batch.visible=batch.count>0;
    if (!batch.visible) continue;
    // Upload just the occupied part of each pose and detail level.
    for (const attribute of [batch.instanceMatrix, batch.instanceColor]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, batch.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}
// Large enemies mark just their visible pixels. The later gate pass leaves
// those pixels clear, including where a portal frame crosses the silhouette.
const enemyPaint=actor('imp').material.clone();
Object.assign(enemyPaint,{stencilWrite:true,stencilRef:1,stencilZPass:T.ReplaceStencilOp});
const frostPaint=enemyPaint.clone();
frostPaint.color.setHex(0x50dcff);
frostPaint.emissive.setHex(0x065889);
const shieldPaint=[enemyPaint,crackedShieldPaint(enemyPaint,1),crackedShieldPaint(enemyPaint,2)];
const fissure=iceFissure();
scene.add(fissure.mesh);
function enemyModel(kind) {
  const model=actor(kind);
  model.material=enemyPaint;
  model.renderOrder=1;
  return model;
}
const healthLayer=$('enemyHealth');
const healthBounds=new T.Box3(), healthAnchor=new T.Vector3();
let viewWidth=0,viewHeight=0;
function positionHealthBars() {
  const pixelsPerUnit=camera.projectionMatrix.elements[5]*viewHeight*.5;
  for (const e of enemies) {
    if (!e.bar) continue;
    const model=e.o.children[0];
    // Keep the bar on the body while claws, wings or shield fragments move.
    healthBounds.copy(e.restBounds).applyMatrix4(model.matrixWorld);
    healthAnchor.set((healthBounds.min.x+healthBounds.max.x)*.5,healthBounds.max.y,healthBounds.min.z);
    healthAnchor.applyMatrix4(camera.matrixWorldInverse);
    const width=T.MathUtils.clamp((healthBounds.max.x-healthBounds.min.x)*pixelsPerUnit/-healthAnchor.z,16,56);
    healthAnchor.applyMatrix4(camera.projectionMatrix);
    const x=(healthAnchor.x+1)*viewWidth*.5-width*.5;
    const y=(1-healthAnchor.y)*viewHeight*.5-7;
    e.bar.style.width=Math.round(width)+'px';
    e.bar.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)';
  }
}
function enemy(x,z,kind='imp') {
  const type = types[kind];
  const o = new T.Group();
  o.position.set(x,0,z);
  o.scale.setScalar(kind==='lobber' ? 2 : kind==='shield' ? 1.95 : kind==='boss' ? 1.3 : 1.21);
  const serial=snowSerial;
  const e = {o,kind,s:type.size,hp:type.hp,enteredAt:elapsed,
    poseOffset:kind==='pincer' ? (serial%2)*.13 : ((serial*5)%13)/24,
    poseRate:1+((serial%5)-2)*.012,releasedAt:-Infinity,
    tint:snowTints[snowSerial++ % snowTints.length]};
  if (type.stride) e.walkTime=e.poseOffset;
  if (type.melee) {e.stroke=meleeStroke(kind);e.nextSwingAt=0;}
  if (kind !== 'imp') {
    if (type.flying) e.steering=new T.Euler();
    if (kind==='shield') {e.shieldHits=0;e.shieldVolleys=new WeakSet();}
    if (type.volleyArmor) e.hitVolleys=new WeakSet();
    const model=enemyModel(kind);
    if (!model.geometry.boundingBox) model.geometry.computeBoundingBox();
    e.restBounds=model.geometry.boundingBox;
    o.add(model); scene.add(o);
    e.bar=document.createElement('div');
    e.bar.className='enemy-health';
    e.fill=document.createElement('i');
    e.bar.appendChild(e.fill);
    healthLayer.appendChild(e.bar);
    if(kind==='boss'){
      e.phase=1;
      e.armor=fitArmor(model,portals.bossCollapse);
      e.armor.pose();
      e.bar.className+=' snowboss-health';
    }
    if (kind==='ace') {
      e.gunTimer=.5;e.burstLeft=0;
      e.diveAfter=1.4+Math.random()*1.4;
    }
    if (kind==='moth') {e.evadeAfter=0;e.dodgeX=x;}
    if (kind === 'lobber') e.cooldown = 1.5;
    if (type.elite) prepareElite(e);
    else model.geometry=enemyPose(e,elapsed);
  }
  enemies.push(e);
  return e;
}
// Approach the nearest elf in the first occupied row. A moving formation
// can evade a wind-up by clearing the committed point of impact.
function frontElf(pos) {
  let target=null;
  for (const elf of team.children) {
    if (!target || elf.position.z<target.position.z ||
        (elf.position.z===target.position.z &&
         Math.abs(team.position.x+elf.position.x-pos.x)<Math.abs(team.position.x+target.position.x-pos.x))) target=elf;
  }
  return target;
}
function meleeInReach(point,radius) {
  return team.children.some(elf=>Math.hypot(team.position.x+elf.position.x-point.x,
    team.position.z+elf.position.z-point.z)<=radius+.24);
}
function turnTo(o,angle,dt) {
  const delta=Math.atan2(Math.sin(angle-o.rotation.y),Math.cos(angle-o.rotation.y));
  o.rotation.y+=T.MathUtils.clamp(delta,-3.6*dt,3.6*dt);
  return Math.abs(delta)<=3.6*dt+.005;
}
const frostBoss=enemyPaint.clone(),enragedBoss=enemyPaint.clone();
frostBoss.emissive.setHex(0x0e485f);
enragedBoss.emissive.setHex(0x7b2211);
function shiftBoss(e) {
  const ratio=e.hp/types.boss.hp;
  const pos=e.o.position;
  if(e.phase===1 && ratio<=.65){
    e.phase=2;e.armor.crack();
    e.o.children[0].material=frostBoss;
    e.fill.style.background='#61e4ff';
    bossMusic(2);cue('shield-break');burst(pos.x,pos.z,0x8dfcff,10,3.8);
    beginBossSweep(e);
  }
  if(e.phase===2 && ratio<=.35){
    e.phase=3;
    e.armor.shed();e.armor=null;
    e.o.children[0].material=enragedBoss;
    e.fill.style.background='#ff743d';
    bossMusic(3);cue('shield-break');
    for(const side of [-1,1]){
      burst(pos.x+side,pos.z,0x86e9ff,10,3.8);
      formation(2,3,Math.min(0,pos.z-3),side*3.8);
    }
    e.swing=null;e.planted=false;
    e.chargePending=true;
    report.event(elapsed,'Snowboss shed armor and summoned 12 imps');
  }
}
function chargeBoss(e,dt) {
  const pos=e.o.position;
  if(e.chargePending){
    e.chargePending=false;
    const lane=team.position.x;
    const marker=new T.Mesh(markerGeometry,markerMaterial);
    marker.rotation.x=-Math.PI/2;marker.position.set(lane,.19,10.5);
    marker.scale.setScalar(1.3);scene.add(marker);
    e.charge={lane,marker,age:0,x:pos.x,z:pos.z,launch:Math.min(pos.z,3.5)};
    report.event(elapsed,'Snowboss marked a charge lane');
  }
  const c=e.charge;
  c.age+=dt;
  turnTo(e.o,0,dt*2);
  const t=Math.min(1,c.age/.9);
  pos.x=T.MathUtils.lerp(c.x,c.lane,t);
  pos.z=T.MathUtils.lerp(c.z,c.launch,t);
  c.marker.scale.setScalar(1.3+.09*Math.sin(c.age*15));
  if(t<1)return;
  const progress=Math.min(1,(c.age-.9)/.55);
  pos.z=T.MathUtils.lerp(c.launch,10.5,progress);
  if(progress<1)return;
  scene.remove(c.marker);e.charge=null;
  cue('payload-thump');burst(c.lane,10.5,0xf9a047,12);
  if(hitCrew({x:c.lane,z:10.5},1.05,1.05,'Snowboss charge',true,2))protectedUntil=elapsed+CONTACT_GRACE;
  report.event(elapsed,'Snowboss charged');
}
function beginBossSweep(e) {
  const pos=e.o.position;
  const side=pos.x+e.stroke.x<0 ? -1 : 1;
  const lane=side*3.9;
  e.swing=null;
  e.planted=false;
  const yaw=side>0 ? .8 : 0;
  const handX=Math.cos(yaw)*e.stroke.x+Math.sin(yaw)*e.stroke.z;
  const handZ=Math.cos(yaw)*e.stroke.z-Math.sin(yaw)*e.stroke.x;
  e.sweep={side,lane,yaw,bodyX:lane-handX,handZ,startedAt:elapsed,impactAt:null,hit:false};
  report.event(elapsed,'Snowboss winds up its ice sweep');
}
function moveBossSweep(e,dt) {
  const sweep=e.sweep,pos=e.o.position;
  const {windupScale,warning,travel,recovery}=bossSweepTiming;
  if (sweep.impactAt===null) {
    const dx=sweep.bodyX-pos.x;
    pos.x+=T.MathUtils.clamp(dx,-4.5*dt,4.5*dt);
    const facing=turnTo(e.o,sweep.yaw,dt);
    if (!facing || Math.abs(sweep.bodyX-pos.x)>.01 || elapsed-sweep.startedAt<e.stroke.impact*windupScale) return;
    sweep.impactAt=elapsed;
    cue('payload-thump');
  }
  const sinceImpact=elapsed-sweep.impactAt;
  const t=T.MathUtils.clamp((sinceImpact-warning)/travel,0,1);
  const edgeX=T.MathUtils.lerp(sweep.lane,-sweep.side*1.4,t);
  if (sinceImpact<=warning+travel) {
    fissure.draw(sweep.lane,pos.z+sweep.handZ,edgeX,sinceImpact,warning);
    if (t>0 && !sweep.hit && [edgeX,...iceWake(sweep.lane,edgeX)].some(x=>
      hitCrew({x,z:team.position.z+1.4},.46,2,'Snowboss ice sweep',false,1))) {
      sweep.hit=true;
      protectedUntil=elapsed+CONTACT_GRACE;
    }
    return;
  }
  fissure.mesh.visible=false;
  if (sinceImpact>warning+travel+recovery) {e.sweep=null;e.nextSwingAt=elapsed+.22;}
}
function moveMelee(e,dt) {
  if (e.sweep) {moveBossSweep(e,dt);return;}
  if (e.chargePending || e.charge) {chargeBoss(e,dt);return;}
  const pos=e.o.position, radius=e.kind==='boss' ? .64 : .56;
  const swing=e.swing;
  if (swing) {
    const age=elapsed-swing.started;
    if (!swing.resolved && !meleeInReach(swing.point,radius)) {
      e.swing=null;
      e.nextSwingAt=elapsed+.12;
    } else {
      if (!swing.resolved && age>=swing.stroke.impact) {
        swing.resolved=true;
        if (hitCrew(swing.point,radius,radius,types[e.kind].name,true,1))
          protectedUntil=elapsed+CONTACT_GRACE;
      }
      if (age<swing.stroke.duration) return;
      e.swing=null;
      e.alternate=!e.alternate;
      e.stroke=meleeStroke(e.kind,e.alternate);
      e.nextSwingAt=elapsed+.22;
    }
  }
  const target=frontElf(pos);
  if (!target) return;
  const targetX=team.position.x+target.position.x, targetZ=team.position.z+target.position.z;
  const stroke=e.stroke, reach=Math.hypot(stroke.x,stroke.z);
  // Leave a little lateral room for the Snowboss's long left arm.
  const handX=e.kind==='boss' ? -.55 : 0;
  const handZ=Math.sqrt(reach*reach-handX*handX);
  const stopZ=targetZ-handZ, speed=e.kind==='boss' ? (e.phase===1 ? 10 : 4.5) : 2.8;
  const attackYaw=Math.atan2(handX,handZ)-Math.atan2(stroke.x,stroke.z);
  e.planted=false;
  if (pos.z<stopZ-6) {
    const boss=e.kind==='boss';
    const lane=(boss ? 3.3 : 3)*Math.sin((elapsed-e.enteredAt)*(boss ? .7 : .85));
    const sideStep=T.MathUtils.clamp(lane-pos.x,-speed*dt,speed*dt);
    pos.x+=sideStep;pos.z+=speed*dt;
    turnTo(e.o,.58*Math.atan2(sideStep,speed*dt),dt);
    return;
  }
  const dx=targetX-handX-pos.x, dz=stopZ-pos.z;
  const distance=Math.hypot(dx,dz);
  if (distance>.015) {
    const fraction=Math.min(1,speed*dt/distance);
    pos.x+=dx*fraction;pos.z+=dz*fraction;
    const heading=distance<1.6 ? attackYaw : Math.atan2(dx,dz);
    turnTo(e.o,heading,dt);
    if (fraction<1) return;
  }
  e.planted=true;
  if (!turnTo(e.o,attackYaw,dt) || elapsed<e.nextSwingAt) return;
  // Freeze the strike in world space. There is no homing once the feet plant.
  const point=new T.Vector3(stroke.x,0,stroke.z).applyQuaternion(e.o.quaternion).add(pos);
  if (meleeInReach(point,radius)){
    if(e.kind==='boss' && !e.swung){e.swung=true;report.event(elapsed,'Snowboss claw strike');}
    e.swing={stroke,point,started:elapsed,resolved:false};
  }
}
// Vary the second patrol without disturbing the introductory encounters
// or the coordinated 80-second pass. Roll once per shift, never per frame.
let encounters;
function rollEncounters() {
  const first = Math.random() < .5 ? 'golden' : 'mimic';
  const second = first === 'golden' ? 'mimic' : 'golden';
  const slots = [
    [16,first], [36,'engineer'], [42,second], [57,'beast'],
    [68,Math.random()<.5 ? 'engineer' : 'golden'],
    [87,Math.random()<.5 ? 'beast' : 'mimic']
  ];
  return {
    lastElite: null, lastEntry: -Infinity,
    swap: Math.random()<.5,
    finalAce: Math.random()<.5,
    slots: slots.map(([time,kind]) => ({
      time: time + Math.random()*1.6, kind, side: Math.random()<.5 ? -1 : 1
    }))
  };
}
function eliteEncounter() {
  const slot=encounters.slots[0];
  if (!slot || elapsed<slot.time) return;
  encounters.slots.shift();
  if (elapsed>slot.time+1 || enemies.some(e=>types[e.kind].elite)) return;
  // An elite can join a patrol, but avoid stacking heavy threats on a
  // depleted crew. Small crews get a chance to chase reinforcements.
  const pressure = enemies.filter(e=>e.kind!=='imp' && e.kind!=='shield').length;
  const budget = count<7 || hp<=25 ? 0 : count<15 ? 2 : 3;
  if (pressure>=3) return;
  const cost = slot.kind==='beast' ? 2 : 1;
  let kind=slot.kind;
  const recent=elapsed-encounters.lastEntry<18 ? encounters.lastElite : null;
  if (pressure+cost>budget || kind===recent) {
    if (recent!=='golden') kind='golden';
    else if (pressure<budget) kind='mimic';
    else return;
  }
  encounters.lastElite=kind;
  encounters.lastEntry=elapsed;
  const x = slot.side * (kind==='engineer' ? 2.8 : kind==='golden' ? 4.6 : 3.4);
  // Start the gift beyond the crew's maximum range so its jaws open
  // before the first snowball can reach it.
  const z=kind==='mimic' ? -27 : kind==='golden' ? -24 : -19;
  enemy(x,z,kind);
  report.event(elapsed,types[kind].name+' enters '+(x<0?'left':'right'));
}

const elitePoses = new Map();
function prepareElite(e) {
  if (!elitePoses.has(e.kind)) {
    const frames=e.kind==='golden' ? poseSequence('imp').poses.length : 4;
    elitePoses.set(e.kind,Array.from({length:frames},(_,i)=>actor(e.kind,i+1).geometry));
  }
  // Lift the silhouettes above the imp ranks without widening hit boxes.
  e.o.scale.setScalar(e.kind==='beast' ? 1.4 : 1.58);
  e.poses=elitePoses.get(e.kind);
  e.entryX=e.o.position.x;
  e.bar.hidden=e.kind==='mimic';
  if (e.kind==='engineer') {
    e.nextRepair=elapsed+.35;
    e.repairs=0;
  }
}
function repairShield(engineer) {
  const pos=engineer.o.position;
  const ally=enemies.find(e=>e.kind==='shield' && e.shieldHits>0 && e.shieldHits<3 &&
    e.o.position.distanceToSquared(pos)<=36);
  if (!ally) return;
  ally.shieldHits--;
  ally.hp++;
  ally.fill.style.transform='scaleX('+ally.hp/types.shield.hp+')';
  ally.o.children[0].material=shieldPaint[ally.shieldHits];
  engineer.repairs++;
  engineer.nextRepair=elapsed+1.15;
  const target=ally.o.position;
  for (let i=1;i<=5;i++) {
    const t=i/5;
    glowPuff(T.MathUtils.lerp(pos.x,target.x,t),1.6,T.MathUtils.lerp(pos.z,target.z,t),.72,.08+t*.14);
  }
  report.event(elapsed,'Ice Engineer repaired a shield');
}
function moveElite(e,dt) {
  const pos=e.o.position, model=e.o.children[0];
  const age=elapsed-e.enteredAt;
  let speed=4.7;
  let pose=Math.floor(age*8)%e.poses.length;
  if (e.kind==='golden') {
    speed=6.3;
    pos.x=e.entryX*Math.cos(Math.min(1,age/4.6)*Math.PI);
    e.o.rotation.y=-Math.sign(e.entryX)*.52*Math.sin(age*.68);
  } else if (e.kind==='mimic') {
    if (age<1.25) {
      pose=0;
      speed=3.5;
    } else {
      if (e.bar.hidden) {
        e.bar.hidden=false;
        if (!e.poses[2].boundingBox) e.poses[2].computeBoundingBox();
        e.restBounds=e.poses[2].boundingBox;
        e.lane=team.position.x;
        burst(pos.x,pos.z,0xffbd3e,6);
      }
      pose=1+Math.floor(age*9)%3;
      pos.x=T.MathUtils.damp(pos.x,e.lane,1.7,dt);
      speed=7.5;
    }
  } else if (e.kind==='engineer') {
    speed=5;
    if (e.repairs<2 && elapsed>=e.nextRepair) {
      e.nextRepair=elapsed+.15;
      repairShield(e);
    }
  } else {
    // A visible crouch precedes a straight, committed charge.
    speed=age<1.4 ? 1.4 : 11.5;
    model.scale.y=age<1.4 ? 1-.22*Math.sin(Math.PI*age/1.4) : 1;
    if (age>=1.4 && !e.charging) {
      e.charging=true;
      burst(pos.x,pos.z,0xbde9ff,9);
      report.event(elapsed,'Avalanche Beast charged');
    }
  }
  pos.z+=speed*dt;
  model.geometry=e.poses[pose];
  model.position.y=e.bar.hidden ? 0 : .1*Math.abs(Math.sin(age*12));
  return speed;
}
function eliteReward(e) {
  const pos=e.o.position;
  let reward;
  if (e.kind==='golden') {
    const gained=Math.min(count<=8 ? 3 : 1,25-count);
    for (let i=0;i<gained;i++) recruit();
    report.recruits+=gained;
    report.goldenRecruits+=gained;
    reward=gained ? '+'+gained+' crew' : 'Full crew';
  } else if (e.kind==='mimic') {
    grantOverdrive(2);
    reward='Overdrive';
  } else if (e.kind==='engineer') {
    for (const other of enemies) {
      if (!['imp','shield','pincer','lobber'].includes(other.kind)) continue;
      if (other.o.position.distanceToSquared(pos)>36) continue;
      other.frozenUntil=elapsed+2.25;
      if (other.kind!=='imp') other.o.children[0].material=frostPaint;
    }
    burst(pos.x,pos.z,0x55eaff,15);
    reward='Ice burst';
  } else {
    spawnDrop('boulder',pos.x,Math.min(7,pos.z));
    reward='Boulder dropped';
  }
  glowPuff(pos.x,1,pos.z,3,.24);
  report.event(elapsed,types[e.kind].name+' defeated · '+reward);
  toast(reward);
}

function fieldPatrol() {
  const cycle=Math.floor(nextPatrol/guidePatrols.length);
  const {time}=guidePatrols[nextPatrol%guidePatrols.length];
  if (elapsed<time+cycle*36 || elapsed>=SHIFT_SECONDS-12) return;
  let slot=nextPatrol%guidePatrols.length;
  if (cycle===1 && slot<2 && encounters.swap) slot=1-slot;
  if (cycle===2 && slot===1 && encounters.finalAce && count>=15 && hp>25) slot=2;
  const kind=guidePatrols[slot].kind;
  nextPatrol++;
  const side=cycle%2 ? -1 : 1;
  if (kind==='moth' && enemies.some(e=>e.kind==='moth')) return;
  if (kind==='pincer') {
    // Split from the side opposite the crew. The leading Pincer stays on
    // the rail while its partner cuts toward where the elves stood on entry.
    const entrySide=team.position.x===0 ? side : -Math.sign(team.position.x);
    enemy(entrySide*4.9,patrolEntryZ+2.4,kind);
    const cutter=enemy(entrySide*2.8,patrolEntryZ,kind);
    Object.assign(cutter,{age:0,entryX:cutter.o.position.x,targetX:team.position.x});
  } else {
    const x=kind==='courier' ? -4*side : kind==='ace' ? 0 : side*1.8;
    const unit=enemy(x,patrolEntryZ,kind);
    Object.assign(unit,{age:0,entryX:x,side});
  }
  report.event(elapsed,types[kind].name+' patrol enters');
}
function movePatrol(e, dt) {
  const pos=e.o.position;
  e.age+=dt;
  if (e.kind==='pincer') {
    const progress=T.MathUtils.clamp((pos.z-patrolEntryZ)/(team.position.z-patrolEntryZ),0,1);
    pos.x=T.MathUtils.lerp(e.entryX,e.targetX,progress);
  } else if (e.kind==='moth') {
    if (e.age >= 1 && e.age - dt < 1) cue('ribbon-flutter');
    moveMoth(e,dt);
  } else if (e.kind==='ace') {
    moveAce(e,dt);
  } else if (e.kind==='courier') {
    pos.x=e.side*Math.min(4,-4+e.age*1.2);
    pos.y=2.1;
    e.steering.y=e.side*.23;
  }
  if (e.steering) {
    // Hold the visible bank while the flight path and steering keep advancing.
    const tick=flightPoseTime(e);
    if (tick!==e.bankTick) {
      e.bankTick=tick;
      e.o.rotation.copy(e.steering);
    }
  }
  if (e.kind==='courier' && !e.bombDropped && pos.z>=1) {
    dropFlybyBomb(e);
    e.bombDropped=true;
    e.releasedAt=elapsed;
    report.event(elapsed,'Courier released its bomb');
  }
}
function flightPoseTime(e) {
  return Math.floor((e.age+e.poseOffset)*8)/8;
}
function moveMoth(e,dt) {
  const p=e.o.position;
  const oldX=p.x;
  if (p.z>=mothDiveZ) {
    // Commit to the lane it evaded into instead of turning back across the firing line.
    p.y=Math.max(.1,1.45*(14-p.z)/(14-mothDiveZ));
    e.steering.x=T.MathUtils.damp(e.steering.x,.48,4,dt);
  } else {
    const diagonal=e.entryX-e.side*Math.min(4.8,Math.max(0,e.age-1)*1.35);
    if (e.age>=e.evadeAfter) {
      let soonest=.58, threat=null;
      for (const b of bullets) {
        const pos=b.o.position;
        const arrival=(pos.z-p.z)/(b.speed+(e.speed??5));
        if (arrival>0 && arrival<soonest && Math.abs(pos.x-p.x)<.8) {
          soonest=arrival;
          threat=pos;
        }
      }
      if (threat) {
        const dx=p.x-threat.x;
        let side=Math.abs(dx)<.12 ? e.side : Math.sign(dx);
        if (Math.abs(threat.x+2*side)>5.2) side*=-1;
        e.dodgeX=threat.x+2*side;
        e.evadeAfter=e.age+.65;
        cue('ribbon-flutter');
      }
    }
    const target=e.age<e.evadeAfter ? e.dodgeX : diagonal;
    const shift=T.MathUtils.damp(p.x,target,4,dt)-p.x;
    p.x+=T.MathUtils.clamp(shift,-3.6*dt,3.6*dt);
    p.y=1.45+.09*Math.sin(3*flightPoseTime(e));
  }
  const bank=T.MathUtils.clamp(-(p.x-oldX)/Math.max(dt,.001)*.04,-.14,.14);
  e.steering.z=T.MathUtils.damp(e.steering.z,bank,5,dt);
}
const aceRounds=[];
const tracerMaterial=new T.MeshBasicMaterial({color:0xffc764,toneMapped:false});
function aimAtCrew(blastRadius=0) {
  // Pick an occupied spot near the center of the surviving formation.
  const center=new T.Vector3();
  for (const elf of team.children) center.add(elf.position);
  center.divideScalar(count);
  let nearest=null,bestCount=-1,bestDistance=Infinity;
  for (const elf of team.children) {
    let nearby=0;
    if (blastRadius) {
      for (const other of team.children) {
        if (Math.hypot(elf.position.x-other.position.x,elf.position.z-other.position.z)<=blastRadius+.24) nearby++;
      }
    }
    const distance=elf.position.distanceToSquared(center);
    if (nearby>bestCount || (nearby===bestCount && distance<bestDistance)) {
      nearest=elf;bestCount=nearby;bestDistance=distance;
    }
  }
  return new T.Vector3(team.position.x+nearest.position.x,1,team.position.z+nearest.position.z);
}
// Score the two banks once at commitment. Project each straight shot to
// where it will cross the dive, and stay on the bridge even at the rails.
function chooseAceBank(start,target,speed) {
  const middle=(start.x+target.x)*.5;
  const left=Math.max(-1.55,(-5.5-middle)*.5);
  const right=Math.min(1.55,(5.5-middle)*.5);
  let leftRisk=0,rightRisk=0;
  for (const b of bullets) {
    const shot=b.o.position;
    const t=(shot.z-start.z)/((speed+b.speed)*aceDiveSeconds);
    if (t<=0 || t>=1) continue;
    const dx=shot.x-T.MathUtils.lerp(start.x,target.x,t);
    const arc=4*t*(1-t);
    leftRisk+=Math.max(0,1.25-Math.abs(dx-left*arc));
    rightRisk+=Math.max(0,1.25-Math.abs(dx-right*arc));
  }
  if (leftRisk===rightRisk) return start.x<target.x ? left : right;
  return leftRisk<rightRisk ? left : right;
}
function moveAce(e,dt) {
  const pos=e.o.position;
  if (!e.diveTarget && !e.crossing && e.age>=e.diveAfter) {
    e.diveTarget=aimAtCrew(aceCrashRadius);
    e.diveStart=pos.clone();
    e.diveSpeed=(e.diveTarget.z-pos.z)/aceDiveSeconds;
    e.bank=chooseAceBank(e.diveStart,e.diveTarget,e.diveSpeed);
    e.diveRing=new T.Mesh(markerGeometry,markerMaterial);
    e.diveRing.rotation.x=-Math.PI/2;
    e.diveRing.position.set(e.diveTarget.x,.2,e.diveTarget.z);
    scene.add(e.diveRing);
    report.event(elapsed,'Bellwing Ace committed to a dive');
  }
  if (e.diveTarget) {
    const distance=Math.max(.01,e.diveTarget.z-e.diveStart.z);
    const t=T.MathUtils.clamp((pos.z-e.diveStart.z)/distance,0,1);
    // The arc vanishes at both ends. Never retarget a moving crew.
    pos.x=T.MathUtils.lerp(e.diveStart.x,e.diveTarget.x,t)+4*t*(1-t)*e.bank;
    pos.y=e.diveStart.y*(1-t*t);
    const tangent=e.diveTarget.x-e.diveStart.x+4*(1-2*t)*e.bank;
    e.steering.set(.18+.32*t,Math.atan2(tangent,distance),.24*e.bank*Math.sin(Math.PI*t));
    return;
  }
  const usualX=e.side*3.9*Math.sin(1.05*e.age);
  const previousX=pos.x;
  if (e.crossing) {
    const pass=e.crossing;
    if (pass.started===null && (count<15 || !enemies.includes(pass.lobber))) e.crossing=null;
    if (e.crossing && pass.started!==null) {
      const t=Math.min(1,(elapsed-pass.started)/1.25);
      pos.x=T.MathUtils.lerp(pass.startX,pass.endX,t);
      if (t>=1) e.crossing=null;
    }
  }
  if (!e.crossing) pos.x=e.crossEntry ? T.MathUtils.damp(pos.x,usualX,4,dt) : usualX;
  pos.y=2.25+.18*Math.cos(2.1*flightPoseTime(e));
  e.steering.z=e.crossEntry ? T.MathUtils.clamp((previousX-pos.x)/Math.max(dt,.001)*.10,-.48,.48)
    : -e.side*.48*Math.cos(1.05*e.age);
  if (e.crossing && e.crossing.started===null) return;
  e.gunTimer-=dt;
  if (e.gunTimer>0) return;
  if (!e.burstLeft) {e.burstLeft=6;e.aim=aimAtCrew();}
  const o=new T.Mesh(box,tracerMaterial);
  o.position.copy(pos);o.position.y+=.55;o.position.z+=.6;
  const velocity=e.aim.clone().sub(o.position).normalize().multiplyScalar(29);
  o.scale.set(.09,.09,.55);
  o.lookAt(e.aim);scene.add(o);
  aceRounds.push({o,velocity});
  cue('ace-shot');
  e.burstLeft--;
  e.gunTimer=e.burstLeft ? .11 : .8;
}
function updateAceRounds(dt) {
  for (let i=aceRounds.length-1;i>=0;i--) {
    const {o,velocity}=aceRounds[i],p=o.position;
    const oldX=p.x,oldZ=p.z;
    p.addScaledVector(velocity,dt);
    let target,first=Infinity;
    if (p.z>=team.position.z-.32) {
      for (const elf of team.children) {
        const z=team.position.z+elf.position.z;
        if (oldZ>z+.32 || p.z<z-.32 || z>=first) continue;
        const t=T.MathUtils.clamp((z-oldZ)/(p.z-oldZ || 1),0,1);
        if (Math.abs(T.MathUtils.lerp(oldX,p.x,t)-team.position.x-elf.position.x)>.29) continue;
        target=elf;first=z;
      }
    }
    if (target && elapsed>=protectedUntil) {
      const x=team.position.x+target.position.x;
      target.userData.gunHits=(target.userData.gunHits||0)+1;
      if (target.userData.gunHits===3) {
        elfPop(x,.85,first);team.remove(target);recordCrewLoss('Ace gun',1);
      } else glowPuff(x,.85,first,.7,.1);
    }
    if (target || p.z>15) {scene.remove(o);aceRounds.splice(i,1);}
  }
}
function flankInterval(time,crew) {
  if (time>=15 && time<50 && crew>=15) return 2;
  if (time>=25 && time<65 && crew>=10) return crew>=12 ? 3 : 4.25;
  if (time>=65 && time<100 && crew>=18) return 3;
  return 7-Math.floor(time/WAVE_SECONDS);
}
function launchParcel(vehicle) {
  vehicle.releasedAt=elapsed;
  const aim = team.children[Math.floor(team.children.length / 2)].position;
  const target = new T.Vector3(team.position.x + aim.x, .2, team.position.z + aim.z);
  const ace=vehicle.crossAce;
  if (ace) {
    vehicle.crossAce=null;
    if (count>=15 && enemies.includes(ace) && ace.crossing) {
      const pass=ace.crossing;
      pass.started=elapsed;
      pass.startX=ace.o.position.x;
      pass.endX=pass.startX*.25;
      // The parcel marks the formation. The tracers cut off a neighboring
      // route, leaving the other side open even when the crew hugs a rail.
      const towardRail=Math.sign(pass.startX);
      ace.aim=target.clone();
      ace.aim.x=T.MathUtils.clamp(target.x+towardRail*1.25,-6.8,6.8);
      ace.aim.y=1;
      ace.burstLeft=5;ace.gunTimer=0;
      report.event(elapsed,'Lobber marks the crew as the Ace strafes');
    }
  }
  const origin=vehicle.o.localToWorld(new T.Vector3(.18,2.04,-.55));
  const parcel=mesh(box,0xf78335,origin.x,origin.y,origin.z,.57);
  mesh(box,0xffdfa2,0,0,0,.25,1.03,1.03,parcel);
  trackPayload(parcel,origin,target,'Parcel blast',1.8,.81,5,vehicle);
  cue('parcel-launch');
  report.lobs++;
}
function trackPayload(o,origin,target,hazard,duration,radius,arc,owner) {
  const marker=new T.Mesh(markerGeometry,markerMaterial);
  marker.rotation.x=-Math.PI/2;
  marker.scale.setScalar((radius+.24)/1.05);
  marker.position.copy(target);scene.add(marker);
  parcels.push({o,marker,origin,target,hazard,duration,radius,arc,owner,age:0,trail:0});
}
function dropFlybyBomb(e) {
  const origin=e.o.position.clone();origin.y+=.65;
  const radius=.9;
  const target=aimAtCrew(radius);
  target.y=.2;
  const bomb=mesh(sphere,0x4c5860,origin.x,origin.y,origin.z,.38,.48,.38);
  mesh(box,0xe4ab53,0,.8,0,.6,.3,1.65,bomb);
  trackPayload(bomb,origin,target,'Courier bomb',1.1,radius,.35);
  cue('bomb-release');
}
function removeParcel(index) {
  const p = parcels[index];
  scene.remove(p.o,p.marker);
  parcels.splice(index,1);
}
function updateParcels(dt) {
  for (let i = parcels.length - 1; i >= 0; i--) {
    const p = parcels[i];
    p.age += dt;
    const t = Math.min(1,p.age / p.duration);
    p.o.position.lerpVectors(p.origin,p.target,t);
    p.o.position.y += 4*p.arc*t*(1-t);
    p.o.rotation.x = t*6;
    if (t < 1) {
      p.trail-=dt;
      if(t>.45 && p.trail<=0) {
        glowPuff(p.o.position.x,p.o.position.y,p.o.position.z,.78,.22);
        p.trail=.065;
      }
      continue;
    }
    glowPuff(p.target.x,.5,p.target.z,2.8*p.radius,.22);
    cue('payload-thump');
    burst(p.target.x,p.target.z,0xf98c44,12);
    hitCrew(p.target,p.radius,p.radius,p.hazard,true);
    removeParcel(i);
  }
}
// One illustrated panel, two blank margins and up to four numerals.
function weaponSign() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  const geometry=new T.BufferGeometry();
  const vertices=7*4,indices=[];
  for(let i=0;i<vertices;i+=4)indices.push(i,i+1,i+2,i+2,i+1,i+3);
  geometry.setIndex(indices);
  for(const [key,size] of [['position',3],['uv',2]]) {
    const buffer=new T.BufferAttribute(new Float32Array(vertices*size),size);
    geometry.setAttribute(key,buffer.setUsage(T.DynamicDrawUsage));
  }
  return new T.Mesh(geometry,new T.MeshBasicMaterial({map,side:T.DoubleSide}));
}

// Draw the digits once. A hit changes only UVs and vertex positions.
function paintWeapon(card,hp,level) {
  const tex=card.material.map, canvas=tex.image;
  const w=canvas.width,footer=270,h=374,cellH=h-footer;
  // Two rows of five digits, leaving a solid strip on the right for margins.
  const strideX=96,strideY=112,top=282;
  const digitX=d=>strideX*(d%5+.5);
  const digitY=d=>top+strideY*Math.floor(d/5);
  if (card.userData.weaponLevel!==level) {
    // The upper panel comes from the two-column weapon catalog.
    const ctx=canvas.getContext('2d');
    const atlas=portals.weaponArt, sw=atlas.width/2, sh=atlas.height/4;
    const cell=level-1;
    ctx.fillStyle='#f6e7c6';ctx.fillRect(0,0,w,footer);
    ctx.drawImage(atlas,(cell%2)*sw,Math.floor(cell/2)*sh,sw,sh,16,5,w-32,260);
    ctx.strokeStyle='#b98545';ctx.lineWidth=7;ctx.strokeRect(3.5,3.5,w-7,footer-3.5);
    ctx.fillStyle='#203d3b';ctx.fillRect(0,footer,w,canvas.height-footer);
    ctx.fillStyle='#fff1ce';ctx.font='bold 92px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<10;i++)ctx.fillText(String(i),digitX(i),digitY(i)+cellH/2+4);
    card.userData.digitWidth=Math.ceil(ctx.measureText('0')?.width || 52);
    card.userData.weaponLevel=level;
    tex.needsUpdate=true;
  }
  const {position,uv}=card.geometry.attributes;
  let n=0;
  function rect(x,y,width,height,u,v,sourceWidth){
    const x0=(x/w-.5)*2.42,x1=x0+width*2.42/w;
    const y0=(.5-y/h)*1.77,y1=y0-height*1.77/h;
    position.setXYZ(n,x0,y0,0);position.setXYZ(n+1,x0,y1,0);
    position.setXYZ(n+2,x1,y0,0);position.setXYZ(n+3,x1,y1,0);
    const u0=u/w,u1=(u+sourceWidth)/w,v0=1-v/w,v1=1-(v+height)/w;
    uv.setXY(n,u0,v0);uv.setXY(n+1,u0,v1);
    uv.setXY(n+2,u1,v0);uv.setXY(n+3,u1,v1);
    n+=4;
  }
  const digits=String(Math.max(0,hp)),width=card.userData.digitWidth;
  const margin=(w-digits.length*width)/2;
  rect(0,0,w,footer,0,0,w);
  rect(0,footer,margin,cellH,487,390,16);
  for(let i=0;i<digits.length;i++){
    const d=Number(digits[i]);
    rect(margin+i*width,footer,width,cellH,digitX(d)-width/2,digitY(d),width);
  }
  rect(w-margin,footer,margin,cellH,487,390,16);
  card.geometry.setDrawRange(0,n/4*6);
  position.needsUpdate=uv.needsUpdate=true;
}
const drops = [], boulders = [], flankShots = [], pulses = [];
const dropSchedule = [
  ['boulder',0], ['overdrive',2.5], ['freeze',-2.8], ['bell',-1.5],
  ['boulder',1.2], ['freeze',2.8], ['overdrive',-.8], ['bell',2], ['boulder',-.6],
  ['freeze',-2.1], ['overdrive',1.8], ['bell',-.8], ['boulder',.5]
];
const dropNames = {boulder:'Boulder', overdrive:'Overdrive', bell:'Bell burst', freeze:'Recruit freeze'};
const rockShape = new T.DodecahedronGeometry(1);
const crystalShape = new T.OctahedronGeometry(1);
const ringShape = new T.TorusGeometry(.74,.08,6,24);
let nextDrop = 0, frozenUntil = 0, rapidUntil = 0;
function grantOverdrive(seconds) {
  // Refresh from pickup time, without banking extra seconds from overlapping boosts.
  rapidUntil=Math.max(rapidUntil,elapsed+seconds);
}
function spawnDrop(kind,x,z) {
  const o = new T.Group();
  o.position.set(x,.85,z); scene.add(o);
  if (kind === 'freeze') {
    for (const angle of [-.7,0,.7]) {
      const shard = mesh(crystalShape,0x5cbdff,Math.sin(angle)*.36,0,0,.33,1,.36,o);
      shard.rotation.z = -angle;
    }
  } else {
    const rim = mesh(ringShape,0xffca59,0,0,0,1,1,1,o);
    rim.material = pickupGold;
    if (kind === 'boulder') mesh(rockShape,0x77738a,0,0,0,.55,.55,.55,o);
    if (kind === 'bell') {
      mesh(cone,0xff9e32,0,.08,0,.52,.84,.52,o);
      mesh(sphere,0x763621,0,-.36,0,.17,.17,.17,o);
    }
    if (kind === 'overdrive') {
      for (const y of [-.19,.2]) for (const side of [-1,1]) {
        mesh(box,0xaaff86,side*.16,y,0,.15,.49,.18,o).rotation.z=side*.68;
      }
    }
  }
  drops.push({o,kind});
}
const pickupGold = new T.MeshBasicMaterial({color:0xffce58});
function freezeGates() {
  frozenUntil = elapsed + 5;
  for (const g of gates) if (g.type === 'crew') setGateIce(g,true);
}
function setGateIce(g, frozen) {
  g.ice.visible = frozen;
  g.sign.material=frozen ? frozenSignPaint : recruitSign.material;
}
const pickupSounds = {boulder:'boulder-bell', overdrive:'overdrive-bell', bell:'burst-bell'};
function collectDrop(kind) {
  const {x,z} = team.position;
  report.event(elapsed,dropNames[kind]);
  if (kind === 'freeze') {portals.santa.react('alarm'); freezeGates(); cue('banner-frost'); return;}
  cue(pickupSounds[kind]);
  if(kind==='bell') portals.santa.cast(x,z);
  else portals.santa.react('good');
  if (kind === 'overdrive') {grantOverdrive(3); return;}
  if (kind === 'boulder') {
    const o = mesh(rockShape,0x797487,x,.95,z-1,1.12);
    mesh(box,0xd7eafa,0,.78,0,.96,.25,.82,o);
    boulders.push({o,hit:new Set()});
    return;
  }
  const pulse = mesh(markerGeometry,0xffc75b,x,.21,z);
  pulse.rotation.x=-Math.PI/2;
  pulses.push({o:pulse,age:0,radius:12});
  for (let i=enemies.length-1;i>=0;i--) {
    const pos=enemies[i].o.position;
    if (Math.hypot(pos.x-x,pos.z-z)<=12) damageMonster(i,10);
  }
  for (let i=parcels.length-1;i>=0;i--) {
    if (Math.hypot(parcels[i].o.position.x-x,parcels[i].o.position.z-z)<=12) removeParcel(i);
  }
}
function updateDrops(dt) {
  if (nextDrop < dropSchedule.length && elapsed >= 11 + nextDrop * 8) {
    const [kind,x] = dropSchedule[nextDrop];
    spawnDrop(kind,x,-13);
    nextDrop++;
  }
  for (let i=drops.length-1;i>=0;i--) {
    const d=drops[i], pos=d.o.position;
    pos.z+=dt*5;
    d.o.rotation.y=.42*Math.sin(elapsed*4);
    pos.y=1+.16*Math.sin(elapsed*6);
    const caught = pos.z > 9 && team.children.some(elf =>
      Math.abs(pos.x-team.position.x-elf.position.x)<.8 &&
      Math.abs(pos.z-team.position.z-elf.position.z)<.78);
    if (caught) collectDrop(d.kind);
    if(state!=='playing')return;
    if (caught || pos.z>14) {scene.remove(d.o); drops.splice(i,1);}
  }
  for (let i=boulders.length-1;i>=0;i--) {
    const b=boulders[i], pos=b.o.position;
    pos.z-=dt*17; b.o.rotation.x-=dt*10;
    for (let j=enemies.length-1;j>=0;j--) {
      const e=enemies[j];
      if (b.hit.has(e) || Math.abs(e.o.position.x-pos.x)>1.1+e.s*.55 ||
          Math.abs(e.o.position.z-pos.z)>1.1+e.s*.6) continue;
      b.hit.add(e); damageMonster(j,5);
      if (e.hp<=0) report.boulderDefeats++;
      if(state!=='playing')return;
    }
    if (pos.z< -43) {scene.remove(b.o); boulders.splice(i,1);}
  }
  for (let i=pulses.length-1;i>=0;i--) {
    const pulse=pulses[i];
    pulse.age+=dt; pulse.o.scale.setScalar(Math.min(pulse.radius,pulse.age*32));
    if (pulse.age>.4) {scene.remove(pulse.o); pulses.splice(i,1);}
  }
}
function throwIce(flanker) {
  const origin=flanker.o.position;
  const side=Math.sign(origin.x);
  const edge=team.children.reduce((a,b) => side*b.position.x > side*a.position.x ? b : a);
  const target=new T.Vector3(team.position.x+edge.position.x,1,team.position.z+edge.position.z);
  const o=mesh(crystalShape,0x5ac5fb,origin.x,1,origin.z,.22,.26,.65);
  const velocity=target.clone().sub(o.position).normalize().multiplyScalar(18);
  o.rotation.y=Math.atan2(velocity.x,velocity.z);
  flankShots.push({o,velocity});
}
function updateFlankShots(dt) {
  for (let i=flankShots.length-1;i>=0;i--) {
    const shard=flankShots[i],pos=shard.o.position;
    pos.addScaledVector(shard.velocity,dt);
    const before=count;
    if (pos.z>9) hitCrew(pos,.16,.27,'Flank shard',false,1);
    if (count<before || pos.z>14) {scene.remove(shard.o); flankShots.splice(i,1);}
  }
}
const recruitSign=label('+1','#25684c',2.27,.65);
const frozenSignPaint=maskGateMaterial(recruitSign.material.clone());
frozenSignPaint.color.setHex(0x94cafa);
const gateMaterials=new WeakMap();
function maskGateMaterial(material) {
  Object.assign(material,{stencilWrite:true,stencilWriteMask:0,stencilFunc:T.NotEqualStencilFunc,stencilRef:1});
  return material;
}
function prepareGate(g) {
  g.o.traverse(part=>{
    if (!part.isMesh) return;
    part.renderOrder=2;
    if (part===g.sign) {
      maskGateMaterial(part.material); // Each countdown has a private texture.
    } else {
      const source=part.material;
      if (!gateMaterials.has(source)) gateMaterials.set(source,maskGateMaterial(source.clone()));
      part.material=gateMaterials.get(source);
    }
  });
}
function gate(x,z,type) {
  const group=new T.Group();
  group.position.set(x,0,z);scene.add(group);
  const crew=type==='crew';
  const tier=crew ? 0 : upgrades+1;
  const hp=crew ? 0 : 36+24*tier**2;
  group.add(portals[type].clone());
  if(!crew) {
    mesh(box,0xa33235,0,.52,0,1.6,.95,.9,group);
    mesh(box,0xf5c160,0,.53,.01,.22,.98,.94,group);
    mesh(box,0xf5c160,0,.58,.46,1.62,.15,.035,group);
  }
  const sign=crew ? recruitSign.clone() : weaponSign();
  sign.rotation.x=0;
  sign.position.set(0,crew?2.92:2.11,.39);group.add(sign);
  if(!crew)paintWeapon(sign,hp,tier+1);
  const g = {o:group,type,tier,hp,sign};
  if (tier===3) report.observeSplashCrate(hp);
  if (crew) {
    const ice = new T.Group(); group.add(ice);
    for (const side of [-1,1]) {
      mesh(box,0x88cbf7,side*1.17,1.50,0,.29,2.9,.44,ice);
      mesh(box,0xd3f5ff,side*.5,1.48,.1,.15,1.55,.16,ice).rotation.z=side*.61;
    }
    g.ice=ice; setGateIce(g,elapsed<frozenUntil);
  }
  prepareGate(g);
  gates.push(g);
}
function clearGate(i){const g=gates[i];if(g.type==='crate')disposeLabel(g.sign);scene.remove(g.o);gates.splice(i,1)}
function hud(){$('health').textContent=hp+'%';$('threat').textContent=enemies.length;$('kills').textContent=kills;$('time').textContent=Math.max(0,Math.ceil(SHIFT_SECONDS-elapsed))+'s';$('progress').style.width=Math.min(100,elapsed/SHIFT_SECONDS*100)+'%';$('wave').textContent=elapsed<WAVE_SECONDS?'01 / 03 · LANTERN SHIFT':elapsed<2*WAVE_SECONDS?'02 / 03 · FLURRY FURY':'03 / 03 · THE BIG FREEZE'}
function revealResult(){
  state='ended';
  $('overlay').hidden=false;
  $('start').focus({preventScroll:true});
}
function finish(win,defeatedBoss){
  if(state!=='playing')return;
  clearChains();clearAttackEffects();
  state=win?'celebrating':'ended';
  fissure.mesh.visible=false;protectedUntil=0;showContactGrace();
  outcome=win?'win':!count?'loss (crew)':!hp?'loss (workshop)':'loss (boss survived)';
  const score=kills*10+count*5+(upgrades+1)*20+(win?500:0);
  if(score>best){best=score;try{localStorage.setItem('snowball-best',best)}catch{}}
  $('best').textContent=best;
  const overlay=$('overlay');
  overlay.querySelector('.badge').textContent=win?'WORKSHOP SAVED':'SHIFT CUT SHORT';
  overlay.querySelector('h2').innerHTML=win?'Sleigh shift.<br>Well played.':'Snowed<br>under.';
  overlay.querySelector('p').innerHTML=`${kills} monsters melted · ${score} points<br>${win?'Christmas is back in business.':count===0?'Your last elf fell.':hp===0?'The workshop was overrun.':'The Snowboss survived.'}`;
  $('start').innerHTML='Another shift <span>↻</span>';
  overlay.querySelector('small').textContent='Press Enter to play again';
  portals.santa.react(win?'win':'lose');
  const track=finishAudio(win,win?bellLeadIn:0);
  if(win){
    stage.className='victory';
    for(const e of enemies)e.o.visible=false;
    for(const g of gates)g.o.visible=false;
    for(const items of [drops,boulders,flankShots,aceRounds,pulses])
      for(const item of items)item.o.visible=false;
    while(parcels.length)removeParcel(parcels.length-1);
    for(const elf of team.children){elf.morphTargetInfluences.fill(0);elf.rotation.x=elf.rotation.z=0;}
    victory.begin(defeatedBoss,team.position,track,portals.bossCollapse);
  }else revealResult();
  hud();
}
function advanceVictory(dt){
  const age=victory.update(dt,()=>cue('payload-thump'));
  if(state==='celebrating' && age>=resultsTime)revealResult();
}
function clearAttackEffects(){
  bossMusic(1);
  for(const e of enemies){
    if(e.charge)scene.remove(e.charge.marker);
    if(e.diveRing)scene.remove(e.diveRing);
  }
}
function start(){
  const started=performance.now();
  clearAttackEffects();
  clearChains();
  encounters=rollEncounters();
  stage.className='';victory.reset();fissure.mesh.visible=false;portals.santa.reset();measureNextFrame=false;report=new RunReport();outcome='';$('copyRun').disabled=false;$('copyStatus').textContent='';$('reportText').hidden=true;
  // Use just the browser family and major version. Never copy raw UA or touch positions.
  const ua=window.navigator?.userAgent || '';
  const browser=ua.match(/(?:CriOS|Chrome|FxiOS|Firefox|EdgiOS|Version)\/\d+/)?.[0] || 'browser unknown';
  const ios=ua.match(/OS (\d+)[_.]/)?.[1];
  const canvas=$('game');
  const perf=report.perf;
  perf.started=started;
  perf.ready=readyMs;
  perf.device=[ios?'iOS '+ios:'',browser,mobile?'touch':'desktop',
    viewWidth+'x'+viewHeight+' CSS',canvas.width+'x'+canvas.height+' buffer',
    'DPR '+devicePixelRatio,'warm '+Math.max(0,titlePass-1)+'/2',soundOn?'SFX on':'SFX off',musicOn?'music on':'music off'].filter(Boolean).join(' ');
  pointerTime=null;
  resized=false;
while(parcels.length)removeParcel(parcels.length-1);nextShields=12;nextLobber=32;captainSpawned=false;nextPatrol=0;
healthLayer.replaceChildren();
frozenUntil=0;rapidUntil=0;nextDrop=0;protectedUntil=0;showContactGrace();lastVolley=-1;
for(const arr of [enemies,bullets,particles,drops,boulders,flankShots,aceRounds,pulses]){for(const e of arr){scene.remove(e.o)}arr.length=0}while(gates.length)clearGate(0);state='playing';playing(true,true);snowSerial=0;flankTimer=6;count=1;upgrades=0;hp=100;kills=0;elapsed=0;spawn=0;shot=0;gateTimer=0;bossSpawned=false;bossDead=false;team.position.x=0;xTarget=0;team.clear();recruit();hud();$('overlay').hidden=true;$('pause').textContent='Ⅱ';for(let z=6;z>=-35;z-=4.4) gate(-4.6,z,'crew');gate(4.6,-9,'crate');formation(14,5,-13);spawn=.4;gateTimer=1.05;$('toast').textContent='';}
function pause(){pointerTime=null;measureNextFrame=false;if(state==='playing'){state='paused';playing(false);$('pause').textContent='▶';toast('Shift paused')}else if(state==='paused'){state='playing';playing(true);$('pause').textContent='Ⅱ';toast('Shift resumed')}}
$('start').onclick=()=>{start();cue('ui-confirm')};$('pause').onclick=()=>{if(state==='playing'||state==='paused')cue('ui-soft');pause()};
window.addEventListener('keydown',e=>{
  if($('doc').open)return;
  if(e.key==='Enter' && state==='ended'){
    if(e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)return;
    if(e.target!==$('start') && e.target?.closest?.('button, a, input, textarea, select, [contenteditable]'))return;
    e.preventDefault();
    if(!e.repeat)$('start').click();
    return;
  }
  if(['ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();
  keys[e.key.toLowerCase()]=true;
  if(e.repeat)return;
  if(e.key.toLowerCase()==='p'||e.key===' ')pause();
});
window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);window.addEventListener('blur',()=>{Object.keys(keys).forEach(k=>keys[k]=false);if(state==='playing')pause()});
const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3();let dragging=false;function move(e){
  if(state==='playing' && pointerTime===null) pointerTime=e.timeStamp;
  const r=stage.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1),camera);if(ray.ray.intersectPlane(plane,hit))xTarget=T.MathUtils.clamp(hit.x,-5.5,5.5)}$('game').addEventListener('pointerdown',e=>{dragging=true;$('game').setPointerCapture(e.pointerId);move(e)});$('game').addEventListener('pointermove',e=>{if(dragging)move(e)});$('game').addEventListener('pointerup',()=>dragging=false);$('game').addEventListener('pointercancel',()=>dragging=false);
// Keep collisions and motion per object, but submit identical boxes together.
function boxBatch(material, debris=false) {
  let batch;
  return items => {
    if (!batch || items.length > batch.instanceMatrix.count) {
      const capacity = Math.max(128, T.MathUtils.ceilPowerOfTwo(items.length));
      if (batch) { batch.removeFromParent(); batch.dispose(); }
      batch = new T.InstancedMesh(box,material,capacity);
      batch.frustumCulled = false;
      batch.castShadow = batch.receiveShadow = debris;
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      scene.add(batch);
    }
    let n=0;
    for (const item of items) {
      // Elf-loss glows and sparks use their own materials and shrink over time.
      if (debris && item.color === undefined) continue;
      item.o.updateMatrix();
      batch.setMatrixAt(n,item.o.matrix);
      if (debris) batch.setColorAt(n,tint.setHex(item.color));
      n++;
    }
    batch.count = n;
    batch.visible = n>0;
    batch.instanceMatrix.needsUpdate = true;
    if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
  };
}
const syncPellets=boxBatch(new T.MeshBasicMaterial({color:0xffffff}));
const syncDebris=boxBatch(mat(0xffffff),true);
const spareRounds=[];
function shoot() {
  lastVolley = elapsed;
  const volley={};
  const speed = upgrades === 0 ? 12 : upgrades === 1 ? 24 : 38;
  for (const elf of team.children) {
    const bx=team.position.x+elf.position.x-.2;
    const bz=team.position.z+elf.position.z-.7;
    const round=spareRounds.pop() || {o:new T.Object3D()};
    const o=round.o;
    o.position.set(bx,elf.position.y+elf.userData.shotHeight-.18*elf.morphTargetInfluences[0],bz);
    o.scale.set(.057,.057,.26);
    round.speed=speed;round.volley=volley;
    round.radius=upgrades < 3 ? 0 : .92 + .1 * (upgrades - 3);
    bullets.push(round);
  }
  fireWeapon(upgrades, elapsed < rapidUntil);
}
function formation(rows,cols,z,center=0){
  for(let r=0;r<rows;r++) for(let c=0;c<cols;c++)
    enemy(center+(c-(cols-1)/2)*.72+(r%2)*.18,z-r*1.35);
}
// Resolve secondary hits after the shot, bell and boulder loops finish.
// A chain can destroy another carrier without invalidating a live iterator.
const blasts=[], fallingAces=[];
function queueBlast(source, pos, radius, damage, color) {
  blasts.push({source,x:pos.x,z:pos.z,radius,damage,color});
}
function wreck(e) {
  const pos=e.o.position;
  if (e.kind==='lobber') {
    queueBlast(e,pos,3.6,6,0xff8735);
    for (let i=parcels.length-1;i>=0;i--) {
      const parcel=parcels[i];
      if (parcel.owner!==e) continue;
      queueBlast(e,parcel.o.position,2.6,4,0xffbd4a);
      removeParcel(i);
    }
  } else if (e.kind==='ace') {
    // Keep the shot-down airframe visible until it hits the road.
    fallingAces.push({unit:e,age:0,height:pos.y,z:pos.z});
  }
}
function updateChains(dt) {
  for (let i=fallingAces.length-1;i>=0;i--) {
    const crash=fallingAces[i], o=crash.unit.o;
    crash.age+=dt;
    const t=Math.min(1,crash.age/.36);
    o.position.y=crash.height*(1-t*t);
    o.position.z=crash.z+1.08*t;
    o.rotation.z+=dt*8;
    o.rotation.x+=dt*2;
    if (t<1) continue;
    scene.remove(o);
    fallingAces.splice(i,1);
    queueBlast(crash.unit,o.position,3.4,8,0xff5338);
  }
  for (const blast of blasts) {
    const {source,x,z,radius,damage,color}=blast;
    const shards=source.kind==='shield';
    if (!shards) cue('payload-thump');
    glowPuff(x,.85,z,radius*1.35,.21);
    burst(x,z,color,shards?7:12);
    const ring=mesh(markerGeometry,color,x,.21,z);
    ring.rotation.x=-Math.PI/2;
    pulses.push({o:ring,age:0,radius});
    let defeated=0;
    for (let i=enemies.length-1;i>=0;i--) {
      const target=enemies[i];
      if (target===source || types[target.kind].flying) continue;
      const pos=target.o.position;
      if ((pos.x-x)**2+(pos.z-z)**2>radius*radius) continue;
      damageMonster(i,damage);
      if (target.hp<=0) defeated++;
      if (state!=='playing') break;
    }
    if (defeated) report.chain(types[source.kind].name,defeated);
  }
  blasts.length=0;
}
function clearChains() {
  for (const crash of fallingAces) scene.remove(crash.unit.o);
  fallingAces.length=0;
  blasts.length=0;
}

function popEnemy(i) {
  const e = enemies[i];
  if (e.kind!=='imp') report.encounter(types[e.kind].name,elapsed-e.enteredAt,false);
  e.bar?.remove();
  const finalBoss = e.kind === 'boss';
  if(!finalBoss)burst(e.o.position.x,e.o.position.z,0xd8faff,3);
  if (finalBoss) {
    bossDead=true;fissure.mesh.visible=false;
    e.armor?.shed();
    if(e.charge)scene.remove(e.charge.marker);
  }
  cue(types[e.kind].defeatCue);
  if (e.kind==='ace') {
    if (e.diveRing) scene.remove(e.diveRing);
    const remaining=e.diveTarget ? (e.diveTarget.z-e.o.position.z)/e.diveSpeed : null;
    report.event(elapsed,'Bellwing Ace shot down '+(remaining===null ? 'before dive' : remaining.toFixed(2)+'s before impact'));
  }
  if (e.kind === 'captain') portals.santa.react('good');
  if (e.kind === 'captain' || finalBoss) report.event(elapsed, types[e.kind].name+' defeated');
  if(!finalBoss && e.kind!=='ace')scene.remove(e.o);
  enemies.splice(i,1);
  if (types[e.kind].elite) eliteReward(e);
  else if (e.kind==='ace' || e.kind==='lobber') wreck(e);
  kills += finalBoss ? 20 : 1;
  report.down++;
  if(finalBoss)finish(true,e.o);
}
function damageMonster(index, damage=1, volley) {
  if(state!=='playing')return;
  const monster = enemies[index];
  if(volley && monster.kind==='boss'){
    // Concentrated volleys face diminishing returns against plate armor.
    const allowance=2.5;
    const prior=volley.bossDamage || 0;
    volley.bossDamage=prior+damage;
    const normal=Math.min(damage,Math.max(0,allowance-prior));
    damage=normal+(damage-normal)*(monster.phase===3 ? .75 : .4);
  }
  if (volley && monster.hitVolleys) {
    if (monster.hitVolleys.has(volley)) damage *= .5;
    else monster.hitVolleys.add(volley);
  }
  if (monster.kind==='shield' && monster.shieldHits<3) {
    if (volley) {
      if (monster.shieldVolleys.has(volley)) return;
      monster.shieldVolleys.add(volley);
    }
    damage=1;
    monster.shieldHits++;
    monster.o.children[0].material=monster.frozenUntil>elapsed ? frostPaint : shieldPaint[monster.shieldHits] || enemyPaint;
    if (monster.shieldHits===3) {
      monster.brokenAt=elapsed;
      monster.o.children[0].geometry=enemyPose(monster,elapsed);
      cue('shield-break');
      queueBlast(monster,monster.o.position,2.35,2,0x70dcff);
    }
  }
  monster.hp -= damage;
  if (monster.fill) monster.fill.style.transform='scaleX('+Math.max(0,monster.hp/types[monster.kind].hp)+')';
  if (monster.hp <= 0) popEnemy(index);
  else if (monster.kind==='boss') shiftBoss(monster);
}
// Shots travel straight down the bridge. Index each enemy in the bands
// from which a shot could reach it this frame, in original tie-break order.
const enemyBands = new Map();
const emptyBand = [];
function bandAt(z) {
  return Math.floor(z / 2);
}
function indexTargets(dt) {
  for (const band of enemyBands.values()) band.length = 0;
  let travel = 0, splash = 0;
  for (const bullet of bullets) {
    travel = Math.max(travel, bullet.speed * dt);
    splash = Math.max(splash, bullet.radius);
  }
  for (const enemy of enemies) {
    const z = enemy.o.position.z;
    const depth = .8 * enemy.s + .4;
    const low = bandAt(z - Math.max(depth, splash));
    const high = bandAt(z + Math.max(depth + travel, splash));
    for (let key = low; key <= high; key++) {
      let band = enemyBands.get(key);
      if (!band) {
        band = [];
        enemyBands.set(key, band);
      }
      band.push(enemy);
    }
  }
}
function hitMonster(index, radius, volley, nearby = enemies) {
  const target = enemies[index];
  const {x, z} = target.o.position;
  damageMonster(index,1,volley);
  if (!radius) return;
  for (let j = nearby.length - 1; j >= 0; j--) {
    const other = nearby[j];
    if (other !== target && other.hp > 0 && Math.hypot(other.o.position.x - x, other.o.position.z - z) <= radius) {
      damageMonster(enemies.indexOf(other),1,volley);
    }
  }
}
function hitCrate(crate) {
  crate.hp--;
  if (crate.tier===3) report.observeSplashCrate(crate.hp);
  if (crate.hp > 0) {
    crate.counterDirty = true;
    return;
  }
  upgrades++;
  portals.santa.react('good');
  upgradeCrew();
  burst(crate.o.position.x, crate.o.position.z, 0xffc567, 16);
  const reward = upgrades <= 2 ? 'Faster shots' : upgrades === 3 ? 'Splash rounds' : 'Wider splash';
  report.event(elapsed, 'upgrade '+upgrades+' ('+reward+')');
  toast(reward);
  cue('upgrade-chime');
  clearGate(gates.indexOf(crate));
}
function advanceBullet(bullet, dt) {
  const pos = bullet.o.position;
  const fromZ = pos.z;
  pos.z -= dt * bullet.speed;
  // Use the first surface crossed, including both ends of the frame's travel.
  let firstZ = -Infinity;
  let target = null;
  const nearby = enemyBands.get(bandAt(fromZ)) ?? emptyBand;
  for (const enemy of nearby) {
    // A previous shot may already have removed this enemy from the scene.
    if (enemy.hp <= 0) continue;
    const {o, s} = enemy;
    const depth = .8 * s + .4;
    if (Math.abs(pos.x - o.position.x) >= .6 * s + .18 || fromZ < o.position.z - depth) continue;
    const contact = Math.min(fromZ, o.position.z + depth);
    if (contact >= pos.z && contact > firstZ) {
      firstZ = contact;
      target = enemy;
    }
  }
  for (const crate of gates) {
    if (crate.type !== 'crate') continue;
    const {x,z} = crate.o.position;
    const contact = Math.min(fromZ, z + 1);
    if (Math.abs(pos.x - x) <= 1.65 && fromZ >= z - 1 && contact >= pos.z && contact > firstZ) {
      hitCrate(crate);
      return true;
    }
  }
  if (target) {
    cue('impact');
    const splashTargets = bullet.radius ? enemyBands.get(bandAt(target.o.position.z)) : undefined;
    hitMonster(enemies.indexOf(target), bullet.radius, bullet.volley, splashTargets);
    return true;
  }
  return pos.z < -21;
}
function update(dt) {
  if(state!=='playing')return;
  dt = Math.min(dt,SHIFT_SECONDS-elapsed);
  if (rapidUntil>elapsed) report.overdriveSeconds+=Math.min(dt,rapidUntil-elapsed);
  advanceGame(dt);
  report.sample(elapsed,dt,enemies.some(e => e.o.position.z >= team.position.z - 6),count,upgrades,hp);
  if (state === 'ended' || state === 'celebrating') {
    savedReport = currentReport();
    try { localStorage.setItem('snowy-shift-last-run',savedReport); } catch {}
  }
}
function anticipate(pos, vx, vz, width, depth, crewVx) {
  if (pos.z < 6 || pos.z > 14) return;
  for (const elf of team.children) {
    const dx = team.position.x + elf.position.x - pos.x;
    const dz = team.position.z + elf.position.z - pos.z;
    const rx = dx + (crewVx-vx)*FLINCH_LEAD;
    const rz = dz - vz*FLINCH_LEAD;
    if (Math.abs(rx)>width+.24 || Math.abs(rz)>depth+.24) continue;
    const motion = elf.userData;
    motion.flinch = 1;
    motion.awayX = T.MathUtils.clamp(dx,-1,1);
    motion.awayZ = dz >= 0 ? 1 : -1;
  }
}
function poseCrew(dt, crewVx) {
  showContactGrace();
  if (elapsed >= protectedUntil) {
    for (const e of enemies) {
      if (types[e.kind].melee) {
        if (e.charge && e.charge.age>=1.45-FLINCH_LEAD)
          anticipate({x:e.charge.lane,z:10.5},0,0,1.05,1.05,crewVx);
        if (e.swing && !e.swing.resolved && e.swing.started+e.swing.stroke.impact-elapsed<FLINCH_LEAD)
          anticipate(e.swing.point,0,0,.62,.62,crewVx);
        continue;
      }
      if (types[e.kind].flying && !e.diveTarget) continue;
      anticipate(e.o.position,e.vx||0,e.speed||0,e.s*.6,e.s*.7,crewVx);
    }
    for (const g of gates) if (g.type==='crate') anticipate(g.o.position,0,3.6,1.54,.45,crewVx);
    for (const p of flankShots) anticipate(p.o.position,p.velocity.x,p.velocity.z,.16,.27,crewVx);
    for (const p of parcels) if (p.age>=p.duration-FLINCH_LEAD) anticipate(p.target,0,0,p.radius,p.radius,crewVx);
  }
  for (const elf of team.children) {
    const m=elf.userData;
    const age=elapsed-m.spawned;
    shuffleFeet(elf,dt,crewVx);
    const moving=Math.abs(crewVx)/15;
    const hop=T.MathUtils.clamp(age/.28,0,1);
    const settle=Math.max(0,1-Math.abs(age-.29)/.09);
    elf.position.y=.29*4*hop*(1-hop);
    const recoil=Math.max(0,1-Math.abs(elapsed-lastVolley-.025-.007*(m.slot%4))/.065);
    const depth=[.85,.2,.6,.35][m.slot%4];
    elf.morphTargetInfluences[0]=Math.min(1,settle*.55 + depth*(.46*recoil + moving*.23));
    elf.rotation.order='YXZ';
    elf.rotation.x=-.2*m.flinch*(m.awayZ||0);
    elf.rotation.z=.19*m.flinch*(m.awayX||0);
    m.flinch=Math.max(0,m.flinch-dt/.065);
  }
}
function advanceGame(dt) {
  elapsed+=dt;
  if(keys.a||keys.arrowleft)xTarget-=dt*15;
  if(keys.d||keys.arrowright)xTarget+=dt*15;
  xTarget=T.MathUtils.clamp(xTarget,-5.5,5.5);
  const shift=T.MathUtils.clamp(xTarget-team.position.x,-15*dt,15*dt);
  team.position.x+=shift;
  const crewVx=dt>0 ? shift/dt : 0;
  // Preserve the old 60 Hz cadence. Carry fractional time across frames
  // so lower refresh rates cannot discard part of each firing interval.
  shot -= dt;
  if (shot < -1e-9) {
    shoot();
    shot += elapsed < rapidUntil ? 1/9 : 1/6;
  }
spawn-=dt;
if(elapsed<SHIFT_SECONDS-6 && spawn<=0) {
  const wave=Math.floor(elapsed/WAVE_SECONDS);
  // Middle-wave ranks sweep between adjacent files so camping the center
  // leaves a flank exposed. Shots keep their original straight trajectory.
  const center=elapsed>=25 && elapsed<65 ? 1.05*Math.sin((elapsed-25)*.95) : 0;
  formation(1,5+wave,-32,center);
  spawn+=[.32,.22,.17][wave];
}
// Advance the existing clock proportionally so crossing a crew threshold
// changes the cadence immediately without spawning a second pair at once.
const wave=Math.floor(elapsed/WAVE_SECONDS);
const baseInterval=7-wave;
const interval=flankInterval(elapsed,count);
// The fast late patrol spans the wave change at 80s. Carry its fraction
// of a cycle into the new wave's clock so the next pair stays on time.
if (elapsed>=65 && interval<baseInterval && Math.floor((elapsed-dt)/WAVE_SECONDS)<wave)
  flankTimer*=baseInterval/(baseInterval+1);
flankTimer -= dt*baseInterval/interval;
if (elapsed < SHIFT_SECONDS-6 && flankTimer <= 0) {
  // Side-lane pairs arrive wide enough to threaten a crew camping either reward.
  for (const side of [-1, 1]) {
    const flanker = enemy(side * 4.25, -28);
    flanker.canThrow = elapsed > 10;
    enemy(side * 3.45, -29.4);
  }
  flankTimer += baseInterval;
}
gateTimer-=dt;
if(gateTimer<=0 && elapsed<SHIFT_SECONDS-10) {
  if(count<25 && elapsed>=frozenUntil) gate(-4.6,-36,'crew');
  if(upgrades<7 && !gates.some(g=>g.type==='crate')) gate(4.6,-21,'crate');
  gateTimer=1.05;
}
if (elapsed >= nextShields && elapsed < SHIFT_SECONDS-8) {
  if (nextShields === 12) report.event(elapsed,'shield pairs enter');
  enemy(-1.9,-22,'shield'); enemy(1.9,-22,'shield');
  nextShields += 8;
}
if (!captainSpawned && elapsed >= 22) {
  captainSpawned=true;
  enemy(0,-26,'captain');
  report.event(elapsed,'Rime Captain enters');
}
fieldPatrol();
if (elapsed >= nextLobber && elapsed < SHIFT_SECONDS-12) {
  const lobber=enemy(nextLobber % 32 === 0 ? -3.6 : 3.6,-19,'lobber');
  if (nextLobber===80 && count>=15) {
    const ace=enemies.find(e=>e.kind==='ace' && e.enteredAt===elapsed);
    if (ace) {
      ace.crossEntry=true;
      ace.o.position.x=team.position.x<0 ? -4.6 : 4.6;
      ace.crossing={lobber,started:null};
      lobber.crossAce=ace;
      lobber.cooldown=poseSequence('lobber').poses[3].end;
    }
  }
  report.event(elapsed,'Parcel Lobber enters'); nextLobber += 16;
}
if (!bossSpawned && elapsed >= SHIFT_SECONDS-20) {
  bossSpawned=true; enemy(0,-22,'boss');
  report.event(elapsed,'Snowboss enters');
}
eliteEncounter();
if (frozenUntil && elapsed >= frozenUntil) {
  frozenUntil=0;
  for (const g of gates) if (g.type==='crew') setGateIce(g,false);
  cue('banner-thaw');
  report.event(elapsed,'Recruit banners thawed');
}
updateDrops(dt);
if(state!=='playing')return;
for(let i=gates.length-1;i>=0;i--) {
  const g=gates[i];
  if (g.type==='crew' && g.ice.visible) continue;
  g.o.position.z+=dt*(g.type==='crew'?4.2:3.6);
  const collected=g.type==='crew' && g.o.position.z>=9 && g.o.position.z<=11.5
    && Math.abs(g.o.position.x-team.position.x)<1.65;
  if(collected) {
    if (count < 25) {report.recruits++;cue('recruit');portals.santa.react('good');}
    recruit();
    if(count===2)toast('Crew doubled');burst(g.o.position.x,10,0x88efae,12);
  }
  if(collected || g.o.position.z>14) clearGate(i);
}
if (bullets.length) indexTargets(dt);
for (let i = bullets.length - 1; i >= 0; i--) {
  if (advanceBullet(bullets[i], dt)) {
    spareRounds.push(bullets[i]);
    bullets.splice(i, 1);
  }
  if(state!=='playing')return;
}
updateChains(dt);
if (state!=='playing') return;
// Resolve projectile hits first so a last-moment clear can save the crew.
for (const g of gates) {
  if (g.type !== 'crate') continue;
  if (g.counterDirty) {
    paintWeapon(g.sign, g.hp, g.tier + 1);
    report.perf.previous.crate=true;
    g.counterDirty = false;
  }
  if (g.o.position.z > 9) hitCrew(g.o.position, 1.54, .45, 'Weapon crate');
}
if (!count) { hud(); finish(false); return; }
updateFlankShots(dt);
updateAceRounds(dt);
updateParcels(dt);
if (!count) { hud(); finish(false); return; }
for (let i = enemies.length - 1; i >= 0; i--) {
  const e = enemies[i];
  if (e.frozenUntil>elapsed) continue;
  if (e.frozenUntil) {
    e.frozenUntil=0;
    if (e.kind!=='imp') e.o.children[0].material=shieldPaint[e.shieldHits] || enemyPaint;
  }
  if (e.canThrow && e.o.position.z >= -25) {
    e.canThrow = false;
    if (count >= 5) throwIce(e);
  }
  let speed = 4.4 + elapsed * .016;
  if (e.kind==='shield' && e.shieldHits===3 && elapsed-e.brokenAt<poseSequence('shieldless').duration) speed=0;
  if (e.kind === 'lobber') {
    speed = 2;
    if (e.crossAce && (count<15 || !enemies.includes(e.crossAce))) {
      e.crossAce.crossing=null;
      e.crossAce=null;
      e.cooldown=1.5-(elapsed-dt-e.enteredAt);
    }
    e.cooldown -= dt;
    if (e.cooldown <= 0) {launchParcel(e); e.cooldown = 3.8;}
  }
  if (e.kind==='moth') speed=e.o.position.z>=mothDiveZ ? 13.5 : 7;
  if (e.diveTarget) speed=e.diveSpeed;
  const oldX=e.o.position.x,oldZ=e.o.position.z;
  if (types[e.kind].elite) {
    speed=moveElite(e,dt);
  } else if (types[e.kind].melee) {
    moveMelee(e,dt);
    speed=dt>0 ? (e.o.position.z-oldZ)/dt : 0;
  } else {
    e.o.position.z+=dt*speed;
    e.speed=speed;
    if (e.age!==undefined) movePatrol(e,dt);
  }
  e.speed=speed;
  e.vx=dt>0 ? (e.o.position.x-oldX)/dt : 0;
  if (e.walkTime!==undefined) {
    const travel=Math.hypot(e.o.position.x-oldX,e.o.position.z-oldZ);
    e.walkTime+=travel*e.poseRate/types[e.kind].stride;
  }
  if (e.kind==='pincer') e.o.rotation.y=Math.atan2(e.vx,speed);
  if (e.kind!=='imp' && !types[e.kind].elite) e.o.children[0].geometry=enemyPose(e,elapsed);
  e.armor?.pose();
  if (e.diveTarget && e.o.position.z>=e.diveTarget.z) {
    const {x,z}=e.diveTarget;
    scene.remove(e.diveRing);
    const lost=hitCrew(e.diveTarget,aceCrashRadius,aceCrashRadius,'Ace crash',true);
    burst(x,z,0xf9a142,14);glowPuff(x,.65,z,3.1,.24);cue(types[e.kind].defeatCue);
    report.event(elapsed,'Bellwing Ace crashed · '+(lost ? 'crew lost ×'+lost : 'no crew lost'));
    e.bar.remove();scene.remove(e.o);enemies.splice(i,1);
    if (!count) {hud();finish(false);return;}
    continue;
  }
  if (e.kind==='courier' && e.o.position.z>14) {
    report.event(elapsed,'Courier completed its flyby');
    e.bar?.remove();scene.remove(e.o);enemies.splice(i,1);continue;
  }
  if (e.o.position.z > 8 && !types[e.kind].flying && !types[e.kind].melee && elapsed >= protectedUntil) {
    const lost = hitCrew(e.o.position,e.s*.6,e.s*.7,types[e.kind].name,false,e.kind==='beast' ? 3 : 1);
    if (lost) protectedUntil = elapsed + CONTACT_GRACE;
  }
  if (!count) { hud(); finish(false); return; }
  if (e.o.position.z > 14) {
    e.bar?.remove();
    const damage = types[e.kind].breach;
    report.breaches++;
    if (e.kind!=='imp') report.encounter(types[e.kind].name,elapsed-e.enteredAt,true);
    if (e.kind === 'captain' || e.kind === 'boss') report.event(elapsed,types[e.kind].name+' breached');
    if (e.kind==='moth') {glowPuff(e.o.position.x,.7,13,3,.22);cue('payload-thump');}
    burst(e.o.position.x, 13, 0xc95340);
    scene.remove(e.o);
    enemies.splice(i, 1);
    hp = Math.max(0, hp - damage);
    toast('Workshop breached! −' + damage + ' integrity');
    cue('workshop-breach');
    if(damage>0) portals.santa.react('alarm');
    if (!hp) { hud(); finish(false); return; }
  }
}
poseCrew(dt,crewVx);
hud();if(elapsed>=SHIFT_SECONDS)finish(false)}
let last=performance.now();
// Ignore isolated stalls and require a longer recovery than slowdown.
// After an unsuccessful return to full scale, wait longer before retrying.
function adaptiveResolution(ceiling, apply) {
  let scale = ceiling;
  let duration = 0, frames = 0, consecutive = 0;
  let recoveryWindows = 6;
  return function sample(milliseconds) {
    if (!milliseconds) {
      duration = frames = consecutive = 0;
      return;
    }
    duration += Math.min(milliseconds, 60);
    frames++;
    if (duration < 1000) return;
    const average = duration / frames;
    duration = frames = 0;
    const full = scale === ceiling;
    const change = full ? average > 22 : average < 18.5;
    consecutive = change ? consecutive + 1 : 0;
    if (consecutive < (full ? 2 : recoveryWindows)) return;
    scale = full ? 1 : ceiling;
    if (!full) recoveryWindows = Math.min(30, recoveryWindows * 2);
    consecutive = 0;
    apply(scale);
  };
}
const sampleResolution = mobile && maxScale > 1 ? adaptiveResolution(maxScale, scale => {
  resized=true;
  renderer.setPixelRatio(scale);
  report.event(elapsed, 'Mobile resolution ' + scale + '×');
}) : null;

// Use the real color and shadow shaders during two title draws. Samples
// sit beyond both cameras and never enter the gameplay or audio systems.
let titlePass=0;
function warmOpening(pass) {
  const samples=new T.Group();
  samples.position.x=1000;
  if (pass===1) {
    const o=new T.Object3D();
    o.position.x=1000;
    syncPellets([{o}]);
    syncDebris([{o,color:0xffffff}]);
    samples.add(gates.find(g=>g.type==='crew').o.clone());
  } else {
    const foreman=team.children[0].clone();
    const loader=actor('loader');
    loader.material=crewPaint;
    loader.castShadow=true;
    samples.add(foreman,loader,loader.clone());
  }
  scene.add(samples);
  try { renderScene(); }
  finally {
    scene.remove(samples);
    if (pass===1) {syncPellets([]);syncDebris([]);}
  }
}

let needsDraw=true, titleTime=0;
$('game').addEventListener('webglcontextrestored',()=>{needsDraw=true;titlePass=0;});
function frame(now) {
  requestAnimationFrame(frame);
  const milliseconds=now-last;
  let dt=Math.min(milliseconds/1000,.04);
  last=now;
  if (state==='paused' && !needsDraw) return;
  if (state==='ready') {
    // Keep Santa moving in real time while limiting idle GPU work to 24 Hz.
    titleTime+=milliseconds;
    if (!needsDraw && titleTime<1000/24) return;
    dt=Math.min(titleTime/1000,.1);
    titleTime=0;
  }
  needsDraw=false;
  const track=state==='playing' && !document.hidden;
  const begin=track ? performance.now() : 0;
  const sample=report.perf.previous;
  if (state==='playing') {
    if (track && measureNextFrame && milliseconds>0) {
      report.frame(milliseconds);
      sampleResolution?.(milliseconds);
    } else {
      sampleResolution?.();
      if (mobile && elapsed === 0) report.event(0, 'Mobile resolution ' + renderer.getPixelRatio() + '×');
    }
    measureNextFrame=track;
    sample.crate=false;
    update(dt);
  }
  if (state!=='paused') {
    portals.santa.update(dt);
    for (let i=particles.length-1;i>=0;i--) {
      const p=particles[i];
      p.life-=dt;
      if(p.shrink) p.o.scale.setScalar(Math.max(0,p.life*p.shrink));
      p.vy-=dt*12;
      p.o.position.x+=p.vx*dt;
      p.o.position.y+=p.vy*dt;
      p.o.position.z+=p.vz*dt;
      if(p.life<=0) {p.o.removeFromParent();particles.splice(i,1);}
    }
  }
  if(outcome==='win' && !document.hidden)advanceVictory(Math.min(milliseconds/1000,.15));
  const updated=track ? performance.now() : 0;
  syncCrowd();
  syncPellets(outcome==='win'?[]:bullets);
  syncDebris(particles);
  const synced=track ? performance.now() : 0;
  renderer.info.reset();
  portals.prepareBridge(camera, outcome === 'win');
  if (state==='ready' && titlePass<3) {
    // Paint the first visible frame before spending time on the next shift.
    if (titlePass===0) renderScene();
    else warmOpening(titlePass);
    titlePass++;
  } else renderScene();
  positionHealthBars();
  // Reuse one snapshot. No GPU readbacks, browser tracing or per-frame logging.
  if(track && state==='playing'){
    const end=performance.now(),perf=report.perf;
    if(perf.firstSubmit===undefined)perf.firstSubmit=Math.round(end-perf.started);
    sample.logic=updated-begin;
    sample.sync=synced-updated;
    sample.submit=end-synced;
    sample.time=elapsed;
    sample.calls=renderer.info.render.calls;
    sample.triangles=renderer.info.render.triangles;
    sample.scale=renderer.getPixelRatio();
    sample.crew=count;
    sample.enemies=enemies.length;
    sample.shots=bullets.length;
    sample.fx=particles.length;
    sample.volley=lastVolley===elapsed;
    sample.pointer=pointerTime!==null;
    sample.resize=resized;
    sample.sound=soundOn;
    sample.music=musicOn;
    if(sample.pointer)perf.pointer(end-pointerTime);
    pointerTime=null;
    resized=false;
  }
}
requestAnimationFrame(frame);
function resize() {
  resized=true;
  needsDraw=true;
  sampleResolution?.();
  viewWidth=stage.clientWidth;viewHeight=stage.clientHeight;
  renderer.setSize(viewWidth,viewHeight,false);
  camera.aspect = stage.clientWidth / stage.clientHeight;
  const halfHeight = Math.min(.72, Math.max(Math.tan(T.MathUtils.degToRad(39) / 2), .45 / camera.aspect));
  camera.fov = T.MathUtils.radToDeg(2 * Math.atan(halfHeight));
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);
resize();
// A static tableau before the shift begins.
formation(14,8,-6);gate(-4.6,-3,'crew');gate(4.6,-3,'crate');
let resumeDoc=false;async function openDoc(){cue('ui-open');resumeDoc=state==='playing';if(resumeDoc)pause();$('doc').showModal();if(!$('docContent').innerHTML){try{$('docContent').innerHTML=await (await fetch('design.html')).text()}catch{$('docContent').textContent='Read the downloadable design document below.'}}}$('design').onclick=openDoc;$('doc').querySelector('.close').onclick=()=>$('doc').close();$('doc').addEventListener('close',()=>{cue('ui-soft');if(resumeDoc&&state==='paused')pause()});
