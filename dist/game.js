import * as T from './vendor/three.module.js';
import { actor, lanternBridge } from './lantern.js';
const $=id=>document.getElementById(id),stage=$('stage');
const renderer=new T.WebGLRenderer({canvas:$('game'),antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setClearColor(0xbad3cc);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(39,1,.1,180);
camera.position.set(0,15.8,26);
camera.lookAt(0,1,-11);
lanternBridge(scene,renderer);
const mats={};function mat(c){return mats[c]??=new T.MeshStandardMaterial({color:c,roughness:.8})}const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,10,8),cone=new T.ConeGeometry(1,1,8);
function mesh(g,c,x,y,z,sx=1,sy=sx,sz=sx,parent=scene){const o=new T.Mesh(g,mat(c));o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function label(text,color='#1e5746',w=3.7,h=1.45){const c=document.createElement('canvas');c.width=512;c.height=192;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,512,192);ctx.strokeStyle='#ffffff80';ctx.lineWidth=8;ctx.strokeRect(8,8,496,176);ctx.fillStyle='white';ctx.font='bold 100px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,104);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));o.rotation.x=-.18;return o}
function disposeLabel(o){o.material.map.dispose();o.material.dispose();o.geometry.dispose()}
const team = new T.Group();
scene.add(team);
team.position.set(0,0,10);
function elf(parent,x,z) {
  const model = actor(parent.children.length % 3 === 1 ? 'loader' : 'foreman');
  model.rotation.y = Math.PI;
  model.scale.setScalar(.83);
  model.position.set(x,0,z);
  model.castShadow = true;
  parent.add(model);
  return model;
}
let state='ready',count=5,power=1,hp=100,kills=0,elapsed=0,xTarget=0,shot=0,spawn=0,gateTimer=0,bossSpawned=false,bossDead=false,toastT=0,best=0,sound=false,audioCtx;
try{best=Number(localStorage.getItem('snowball-best'))||0}catch{}$('best').textContent=best||'—';
const enemies=[],gates=[],bullets=[],particles=[];const keys={};
function squad(){while(team.children.length)team.remove(team.children[0]);for(let i=0;i<count;i++)elf(team,((i%5)-Math.min(count-1,4)/2)*.67,Math.floor(i/5)*.7);$('squad').textContent=count}
squad();function toast(t){$('toast').textContent=t;toastT=2}function beep(freq=440,d=.05){if(!sound)return;try{audioCtx??=new AudioContext();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.connect(g);g.connect(audioCtx.destination);o.frequency.value=freq;g.gain.setValueAtTime(.025,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+d);o.start();o.stop(audioCtx.currentTime+d)}catch{}}
function burst(x,z,c,n=8){for(let i=0;i<n;i++){let p=mesh(box,c,x,1,z,.16);particles.push({o:p,vx:(Math.random()-.5)*7,vy:Math.random()*5+2,vz:(Math.random()-.5)*7,life:.65})}}
const snowTints = [0xffffff,0xf3f9ff,0xf3fff8,0xf9f4ff,0xfffbf2];
const crowd = new T.InstancedMesh(actor('imp').geometry,
  new T.MeshStandardMaterial({vertexColors:true,roughness:1}), 1024);
crowd.count = 0;
crowd.frustumCulled = false;
crowd.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(crowd);
const tint = new T.Color();
let snowSerial = 0;
function syncCrowd() {
  let index = 0;
  for (const enemy of enemies) {
    if (enemy.boss) continue;
    enemy.o.updateMatrix();
    crowd.setMatrixAt(index, enemy.o.matrix);
    crowd.setColorAt(index++, tint.setHex(enemy.tint));
  }
  crowd.count = index;
  crowd.instanceMatrix.needsUpdate = true;
  if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
}
function enemy(x,z,boss=false) {
  const o = new T.Group();
  o.position.set(x,0,z);
  o.scale.setScalar(boss ? 1.3 : 1.21);
  const e = {o,boss,s:boss?2.3:.72,hp:boss?540:3+Math.floor(elapsed/30),
    phase:snowSerial*1.73,tint:snowTints[snowSerial++ % snowTints.length]};
  if (boss) {
    o.add(actor('boss'));scene.add(o);
    e.sign=label('SNOWBOSS','#913c35',4,1);e.sign.position.y=5.6;o.add(e.sign);
  }
  enemies.push(e);
}
function gate(x,z,type) {
  const group=new T.Group();
  group.position.set(x,0,z);scene.add(group);
  const crew=type==='crew';
  const hp=crew?0:8+power*3;
  const color=crew?0x3e9c6b:0xe0a848;
  for(const side of [-1.45,1.45]) mesh(box,color,side,1.05,0,.18,2.1,.35,group);
  if(!crew) {
    mesh(box,0xa33235,0,.52,0,1.6,.95,.9,group);
    mesh(box,0xf5c160,0,.53,.01,.22,.98,.94,group);
    mesh(box,0xf5c160,0,.58,.46,1.62,.15,.035,group);
  }
  const sign=label(crew?'+3':String(hp),crew?'#25684c':'#946120',3.08,1.55);
  sign.position.y=1.95;group.add(sign);
  const caption=label(crew?'ELVES':'HIT IT',crew?'#204b3c':'#674524',3.08,.63);
  caption.position.y=.83;group.add(caption);
  gates.push({o:group,type:crew?'crew':'crate',hp,sign,caption});
}
function clearGate(i){const g=gates[i];disposeLabel(g.sign);disposeLabel(g.caption);scene.remove(g.o);gates.splice(i,1)}
function hud(){$('health').textContent=hp+'%';$('threat').textContent=enemies.length;$('power').textContent=power;$('kills').textContent=kills;$('time').textContent=Math.max(0,Math.ceil(90-elapsed))+'s';$('progress').style.width=Math.min(100,elapsed/90*100)+'%';$('wave').textContent=elapsed<30?'01 / 03 · LANTERN SHIFT':elapsed<60?'02 / 03 · FLURRY FURY':'03 / 03 · THE BIG FREEZE'}
function finish(win){state='ended';const score=kills*10+count*5+power*20+(win?500:0);if(score>best){best=score;try{localStorage.setItem('snowball-best',best)}catch{}}$('best').textContent=best;$('overlay').hidden=false;$('overlay').querySelector('.badge').textContent=win?'WORKSHOP SAVED':'SHIFT CUT SHORT';$('overlay').querySelector('h2').innerHTML=win?'Sleigh shift.<br>Well played.':'Snowed<br>under.';$('overlay').querySelector('p').innerHTML=`${kills} monsters melted · ${score} points<br>${win?'Christmas is back in business.':'Try growing your crew early, then boosting snow splash.'}`;$('start').innerHTML='Another shift <span>↻</span>';beep(win?880:120,.3)}
function start(){for(const arr of [enemies,bullets,particles]){for(const e of arr){if(e.sign)disposeLabel(e.sign);scene.remove(e.o)}arr.length=0}while(gates.length)clearGate(0);state='playing';snowSerial=0;count=5;power=1;hp=100;kills=0;elapsed=0;spawn=0;shot=0;gateTimer=0;bossSpawned=false;bossDead=false;team.position.x=0;xTarget=0;squad();hud();$('overlay').hidden=true;$('pause').textContent='Ⅱ';for(let z=5;z>=-35;z-=10) gate(-4.6,z,'crew');gate(4.6,-6,'crate');formation(12,6,-12);spawn=5;gateTimer=2;toast('Left: recruit  ·  Middle: defend  ·  Right: shoot presents')}
function pause(){if(state==='playing'){state='paused';$('pause').textContent='▶';toast('Shift paused')}else if(state==='paused'){state='playing';$('pause').textContent='Ⅱ';toast('Back to work!')}}
$('start').onclick=start;$('pause').onclick=pause;$('sound').onclick=()=>{sound=!sound;$('sound').textContent=sound?'♪ ON':'♪ OFF';$('sound').setAttribute('aria-label',sound?'Disable sound':'Enable sound');beep()};
window.addEventListener('keydown',e=>{if($('doc').open)return;if(['ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();keys[e.key.toLowerCase()]=true;if(e.repeat)return;if(e.key.toLowerCase()==='p'||e.key===' ')pause();});window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);window.addEventListener('blur',()=>{Object.keys(keys).forEach(k=>keys[k]=false);if(state==='playing')pause()});
const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3();let dragging=false;function move(e){const r=stage.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1),camera);if(ray.ray.intersectPlane(plane,hit))xTarget=T.MathUtils.clamp(hit.x,-5.5,5.5)}$('game').addEventListener('pointerdown',e=>{dragging=true;$('game').setPointerCapture(e.pointerId);move(e)});$('game').addEventListener('pointermove',e=>{if(dragging)move(e)});$('game').addEventListener('pointerup',()=>dragging=false);$('game').addEventListener('pointercancel',()=>dragging=false);
function shoot() {
  const defending = Math.abs(team.position.x)<2.65;
  let front;
  if (defending) {
    for (const e of enemies) {
      if (!front || e.o.position.z>front.o.position.z) front=e;
    }
  }
  for (const [i,elf] of team.children.entries()) {
    const bx=team.position.x+elf.position.x-.2;
    const bz=team.position.z+elf.position.z-.7;
    const size=.17+power*.028;
    const o=mesh(sphere,0xe2fbff,bx,1.1,bz,size,size,size*1.65);
    o.castShadow=false;
    const aim=front?front.o.position.x+(i%5-2)*.36:bx;
    const vx=front?T.MathUtils.clamp((aim-bx)*38/Math.max(7,bz-front.o.position.z),-11,11):0;
    bullets.push({o,vx,damage:power+1,radius:.9+power*.12});
  }
  beep(200+power*35,.025);
}
function formation(rows,cols,z){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)enemy((c-(cols-1)/2)*.72+(r%2)*.18,z-r*1.35)}
function popEnemy(i){const e=enemies[i];burst(e.o.position.x,e.o.position.z,0xd8faff,e.boss?25:3);if(e.boss){bossDead=true;disposeLabel(e.sign);toast('Snowboss shattered!')}scene.remove(e.o);enemies.splice(i,1);kills+=e.boss?20:1}
function update(dt){elapsed+=dt;if(keys.a||keys.arrowleft)xTarget-=dt*15;if(keys.d||keys.arrowright)xTarget+=dt*15;xTarget=T.MathUtils.clamp(xTarget,-5.5,5.5);team.position.x=T.MathUtils.damp(team.position.x,xTarget,14,dt);team.children.forEach((o,i)=>o.position.y=Math.sin(elapsed*10+i)*.035);shot-=dt;if(shot<=0){shoot();shot=Math.max(.22,.38-power*.018)}
spawn-=dt;
if(elapsed<76 && spawn<=0) {
  const wave=Math.floor(elapsed/30);
  formation(7+wave*3,6+wave,-32);
  spawn=[3.4,2.9,2.3][wave];
}
gateTimer-=dt;
if(gateTimer<=0 && elapsed<80) {
  if(count<25) gate(-4.6,-36,'crew');
  if(power<8 && !gates.some(g=>g.type==='crate')) gate(4.6,-21,'crate');
  gateTimer=2.4;
}
if(!bossSpawned&&elapsed>=70){bossSpawned=true;enemy(0,-42,true);toast('The Abominable Snowboss!')}
for(let i=gates.length-1;i>=0;i--) {
  const g=gates[i];
  g.o.position.z+=dt*(g.type==='crew'?4.2:2.1);
  const collected=g.type==='crew' && g.o.position.z>=9 && g.o.position.z<=11.5
    && Math.abs(g.o.position.x-team.position.x)<1.65;
  if(collected) {
    const gain=Math.min(3,25-count);count+=gain;squad();
    toast(gain?'+'+gain+' elves':'Full crew');burst(g.o.position.x,10,0x88efae,12);beep(740,.12);
  }
  if(collected || g.o.position.z>13) clearGate(i);
}
for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.o.position.z-=dt*38;b.o.position.x+=dt*b.vx;let used=false;for(let j=enemies.length-1;j>=0;j--){const e=enemies[j];if(Math.abs(b.o.position.x-e.o.position.x)<.6*e.s+.18&&Math.abs(b.o.position.z-e.o.position.z)<.8*e.s+.4){used=true;const ex=e.o.position.x,ez=e.o.position.z;for(let k=enemies.length-1;k>=0;k--){const victim=enemies[k];if(Math.hypot(victim.o.position.x-ex,victim.o.position.z-ez)<=b.radius+(victim.boss?1:0)){victim.hp-=b.damage;if(victim.hp<=0)popEnemy(k)}}break}}

if(!used) for(const [idx,g] of gates.entries()) {
  if(g.type!=='crate' || Math.abs(b.o.position.x-g.o.position.x)>1.65 || Math.abs(b.o.position.z-g.o.position.z)>1) continue;
  used=true;
  g.hp-=b.damage;
  if(g.hp<=0) {
    power=Math.min(8,power+1);burst(g.o.position.x,g.o.position.z,0xffc567,16);
    toast('Snow blasters level '+power+' · bigger splash!');beep(960,.14);clearGate(idx);
  } else {
    const old=g.sign;g.o.remove(old);disposeLabel(old);
    g.sign=label(String(g.hp),'#a46d25',3.08,1.55);g.sign.position.y=1.95;g.o.add(g.sign);
  }
  break;
}
if(used||b.o.position.z< -20-power*.8){scene.remove(b.o);bullets.splice(i,1)}}
for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];e.o.position.z+=dt*(e.boss?2.3:3.8+elapsed*.012);e.o.position.y=Math.abs(Math.sin(elapsed*4+e.phase))*.12;if(e.boss)e.o.position.x=Math.sin(elapsed*.7)*3.3;if(e.o.position.z>11){burst(e.o.position.x,11,0xc95340);if(e.sign)disposeLabel(e.sign);scene.remove(e.o);enemies.splice(i,1);hp=Math.max(0,hp-(e.boss?35:3));toast('Workshop breached! −'+(e.boss?35:3)+' integrity');beep(100,.2);if(hp===0){hud();finish(false);return}}}hud();if(elapsed>=90)finish(bossDead&&hp>0)}
let last=performance.now();function frame(now){requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.04);last=now;if(state==='playing')update(dt);if(state!=='paused'){for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;p.vy-=dt*12;p.o.position.x+=p.vx*dt;p.o.position.y+=p.vy*dt;p.o.position.z+=p.vz*dt;if(p.life<=0){scene.remove(p.o);particles.splice(i,1)}}if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').textContent=''}}syncCrowd();renderer.render(scene,camera)}requestAnimationFrame(frame);
function resize(){renderer.setSize(stage.clientWidth,stage.clientHeight,false);camera.aspect=stage.clientWidth/stage.clientHeight;camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(Math.tan(T.MathUtils.degToRad(39)/2),.39/camera.aspect)));camera.updateProjectionMatrix()}new ResizeObserver(resize).observe(stage);resize();
// A static tableau before the shift begins.
formation(14,8,-6);gate(-4.6,-3,'crew');gate(4.6,-3,'crate');
let resumeDoc=false;async function openDoc(){resumeDoc=state==='playing';if(resumeDoc)pause();$('doc').showModal();if(!$('docContent').innerHTML){try{$('docContent').innerHTML=await (await fetch('design.html')).text()}catch{$('docContent').textContent='Read the downloadable design document below.'}}}$('design').onclick=openDoc;$('doc').querySelector('.close').onclick=()=>$('doc').close();$('doc').addEventListener('close',()=>{if(resumeDoc&&state==='paused')pause()});
