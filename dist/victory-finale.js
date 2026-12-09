import * as T from './vendor/three.module.js';

// Seconds relative to the lethal hit. The first guitar attack is at 4.20 in holiday-spark.
export const bellLeadIn = 1.20;
export const impactTime = 23/24;
export const guitarHit = 3.0;
export const resultsTime = 3.65;
const tau = Math.PI*2;
const clamp = T.MathUtils.clamp;
const mix = T.MathUtils.lerp;
const unit = (t,a,b)=>clamp((t-a)/(b-a),0,1);
const smooth = u=>u*u*(3-2*u);
const seed = n=>T.MathUtils.euclideanModulo(Math.sin(n*78.23+2.48)*17321.1,1);

function prism(points,depth) {
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:1});
}

function carveSnowflake(){
  const group=new T.Group(), rotor=new T.Group();
  group.name='Workshop victory snowflake';
  group.add(rotor);
  const lacquer=(color)=>new T.MeshStandardMaterial({color,roughness:.78,metalness:.06,fog:false,flatShading:true});
  const ice= lacquer(0x8ad1e8), edge=lacquer(0x367193),snow=lacquer(0xfff8e5);
  const gold=lacquer(0xe2a649),brass=lacquer(0x965c29);
  for(const m of [ice,snow])m.emissive.setHex(0xa2e7ff);
  gold.emissive.setHex(0xffcb56);
  // Square-ended forks, flat extrusion, an inset snow cap and a solid brass hub.
  const half=[[.08,.12],[.08,.33],[.26,.48],[.26,.56],[.19,.56],[.08,.47],
    [.08,.65],[.22,.77],[.22,.85],[.15,.85],[.075,.79],[.075,.97],[.035,1.03]];
  const profile=half.concat([...half].reverse().map(([x,y])=>[-x,y]));
  const branch=prism(profile,.20).translate(0,0,-.10);
  const cap=prism(profile.map(([x,y])=>[x*.68,y*.955]),.034);
  const spine=new T.BoxGeometry(.070,.59,.043);
  const lightIce=lacquer(0xb2e6f3);
  const pegShape=new T.BoxGeometry(.074,.074,.032);
  const arms=[];rotor.name='Carved snowflake';
  for(let i=0;i<6;i++){
    const spoke=new T.Group();spoke.rotation.z=i*Math.PI/3;
    const beam=new T.Mesh(branch,[ice,edge]);beam.name='Ice branch '+(i+1);
    const face=new T.Mesh(cap,snow);face.position.z=.10;
    const back=face.clone();back.position.z=-.127;
    const ridge=new T.Mesh(spine,lightIce);ridge.position.set(0,.53,.152);
    const peg=new T.Mesh(pegShape,brass);peg.position.set(0,.28,.183);
    beam.add(face,back,ridge,peg);spoke.add(beam);rotor.add(spoke);arms.push(beam);
  }
  function hex(radius,z,depth,materials){
    const points=Array.from({length:6},(_,i)=>[radius*Math.sin(i*Math.PI/3),radius*Math.cos(i*Math.PI/3)]);
    const m=new T.Mesh(prism(points,depth),materials);m.position.z=z;rotor.add(m);return m;
  }
  hex(.24,-.145,.29,[ice,edge]);
  const heart=hex(.169,.151,.058,[gold,brass]);
  const back=hex(.169,-.209,.058,[gold,brass]);
  heart.name='Brass center front';back.name='Brass center back';
  const gemGeometry=new T.OctahedronGeometry(.123);
  const facets=[];
  for(let i=0;i<gemGeometry.attributes.position.count;i+=3){
    const color=new T.Color([0xffe8a8,0xf6ad40,0xd78c32,0xffcd65][(i/3)%4]);
    for(let j=0;j<3;j++)facets.push(color.r,color.g,color.b);
  }
  gemGeometry.setAttribute('color',new T.Float32BufferAttribute(facets,3));
  const gemPaint=new T.MeshBasicMaterial({vertexColors:true,fog:false,toneMapped:false});
  const boss=new T.Mesh(gemGeometry,gemPaint);
  boss.scale.z=.65;boss.position.z=.21;rotor.add(boss);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const c=canvas.getContext('2d'),grad=c.createRadialGradient(48,48,0,48,48,48);
  grad.addColorStop(0,'rgba(255,242,172,1)');grad.addColorStop(.18,'rgba(230,252,255,.86)');
  grad.addColorStop(.42,'rgba(110,212,255,.32)');grad.addColorStop(1,'rgba(47,150,230,0)');
  c.fillStyle=grad;c.fillRect(0,0,96,96);
  const halo=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false}));
  halo.position.z=-.34;group.add(halo);
  const hot=halo.clone();hot.material=halo.material.clone();hot.material.color.setHex(0xffcd72);
  hot.position.z=.30;rotor.add(hot);
  const star=[[0,.30],[.042,.055],[.215,0],[.042,-.046],[0,-.29],[-.04,-.048],[-.21,0],[-.04,.049]];
  const glint=new T.Mesh(prism(star,.016),new T.MeshBasicMaterial({color:0xfff4cd,fog:false,toneMapped:false}));
  glint.position.z=.315;rotor.add(glint);
  function pose(t){
    group.visible=t>=1.45;
    if(!group.visible)return;
    const held=Math.floor((t+.00001)*12)/12;
    const locked=t+1e-6>=guitarHit;
    const progress=smooth(unit(held,1.45,guitarHit));
    rotor.rotation.order='YXZ';
    rotor.rotation.y=locked?Math.max(0,held-guitarHit-.38)*.86:mix(-Math.PI*1.85,-.16,progress);
    rotor.rotation.x=locked?-.11:-.19+.08*progress;
    rotor.rotation.z=locked?.045*Math.sin((held-guitarHit)*1.5):mix(-.48,0,progress);
    for(let i=0;i<6;i++){
      const pair=i%3;
      const start=[1.45,1.82,2.43][pair],end=[2.15,2.52,guitarHit][pair];
      const u=locked?1:unit(held,start,end);
      arms[i].visible=u>0;
      arms[i].position.y=(1-smooth(u))*.60+(pair===2 && !locked?.22:0);
    }
    const since=Math.max(0,t-guitarHit),flash=locked?Math.exp(-since*3.6):0;
    const settle=locked?.17+.04*Math.cos(held*3):0;
    ice.emissiveIntensity=settle+flash*1.3;snow.emissiveIntensity=settle*.6+flash*.8;
    gold.emissiveIntensity=settle+flash*2.1;
    heart.visible=back.visible=boss.visible=hot.visible=glint.visible=locked;
    glint.scale.setScalar(.28+flash*1.30);
    hot.scale.setScalar(.48+flash*.78);hot.material.opacity=.19+flash*.79;
    halo.material.opacity=locked?.25+.72*flash:.11*progress;
    halo.scale.setScalar(2.65+.74*flash);
    rotor.scale.setScalar(1+flash*.085);
  }
  return {group,pose};
}

// Each held drawing is an articulated pose of the original fifteen rigid segments.
// The first exposures blend from the actual walk, swipe or sweep that took the hit.
function fallingBoss(root,asset) {
  const original=root.children[0], rig=asset.scene.clone(true);
  const paint=original.material.clone();
  // Reveal the snow behind small, object-space ice chips. Solid fragments keep
  // their depth, even where a hand crosses the rib cage.
  paint.transparent=false;paint.depthWrite=true;paint.stencilWrite=false;
  paint.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 iceLocal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\niceLocal=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 iceLocal;')
      .replace('#include <alphatest_fragment>',`#include <alphatest_fragment>
        vec3 cell=floor(iceLocal*7.0);
        vec3 p=fract(cell*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yzx+19.19);
        float rank=fract((p.x+p.y)*p.z);
        if(rank>opacity)discard;`);
  };
  rig.traverse(o=>{if(o.isMesh){o.material=paint;o.castShadow=false;}});
  root.add(rig);
  const mixer=new T.AnimationMixer(rig);
  const action=name=>{
    const a=mixer.clipAction(T.AnimationClip.findByName(asset.animations,name));
    a.setLoop(T.LoopOnce,1);a.clampWhenFinished=true;a.play();a.paused=true;return a;
  };
  const {clip,time}=original.geometry.userData.collapseEntry;
  const entry=action(clip),death=action('Collapse');
  entry.time=Math.min(time+.00001,entry.getClip().duration);
  const shoulder=rig.getObjectByName('FarUpperArm'),palm=rig.getObjectByName('NearHand');
  const pelvis=rig.getObjectByName('Pelvis');
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'),shade=ctx.createRadialGradient(32,32,0,32,32,32);
  shade.addColorStop(0,'rgba(33,50,68,1)');shade.addColorStop(.42,'rgba(43,61,78,.67)');shade.addColorStop(1,'rgba(43,61,78,0)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,64,64);
  const shadowMap=new T.CanvasTexture(canvas);shadowMap.colorSpace=T.SRGBColorSpace;
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
  shadow.rotation.x=-Math.PI/2;root.add(shadow);
  const at=new T.Vector3();
  const contact=new T.Vector3(),brace=new T.Vector3();
  const keys=[[0,1],[2,.98],[4,.94],[7,.92],[10,.87],[13,.80],[16,.64],[18,.48],[20,.34],[23,.12],[25,0]];
  let last=-1;
  return {
    contact,brace,
    draw(t){
      const frame=Math.floor(t*24+.00001);
      let i=keys.length-1;while(i>0 && frame<keys[i][0])i--;
      if(i===last)return;
      last=i;
      const [key,opacity]=keys[i];
      original.visible=key===0;rig.visible=key>0 && opacity>0;root.visible=opacity>0;
      const blend=key===0?0:key===2?.42:key===4?.80:1;
      entry.setEffectiveWeight(1-blend);death.setEffectiveWeight(blend);
      death.time=Math.min(key/24+.00001,death.getClip().duration);mixer.update(0);
      paint.opacity=opacity;paint.emissive.setHex(0x69bedf);paint.emissiveIntensity=key<=2?.28:.06;
      shoulder.getWorldPosition(contact);palm.getWorldPosition(brace);
      pelvis.getWorldPosition(at).lerp(contact,.36);root.worldToLocal(at);
      shadow.position.set(at.x,.055,at.z);
      shadow.scale.set(1.7+1.5*i/10,1.26+.72*i/10,1);
      shadow.material.opacity=(.23+.33*i/10)*Math.sqrt(opacity);
    },
    clear(){
      mixer.stopAllAction();mixer.uncacheRoot(rig);root.removeFromParent();
      paint.dispose();shadow.material.dispose();shadow.geometry.dispose();shadowMap.dispose();
    }
  };
}

function snowBatch(geometry,material,count,parent){
  const mesh=new T.InstancedMesh(geometry,material,count);
  mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  parent.add(mesh);
  const stamp=new T.Object3D(),tint=new T.Color();
  let n=0;
  return {
    begin(){n=0;},
    add(x,y,z,sx,sy,sz,roll,color){
      if(n>=count)return;
      stamp.position.set(x,y,z);stamp.scale.set(sx,sy,sz);stamp.rotation.set(.20,roll*.47,roll);
      stamp.updateMatrix();mesh.setMatrixAt(n,stamp.matrix);mesh.setColorAt(n,tint.setHex(color));n++;
    },
    end(){mesh.count=n;mesh.visible=n>0;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  };
}

export function createVictoryFinale(scene,camera){
  const root=new T.Group();root.name='Snowboss victory';scene.add(root);root.visible=false;
  const crest=carveSnowflake();root.add(crest.group);
  const powder=new T.MeshStandardMaterial({roughness:1,flatShading:true});
  const chips=snowBatch(new T.DodecahedronGeometry(1,0),powder,520,root);
  const shards=snowBatch(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({toneMapped:false}),350,root);
  const homeCam=camera.position.clone(),origin=new T.Vector3(),crew=new T.Vector3(),p=new T.Vector3();
  const viewOrigin=new T.Vector3(),target=new T.Vector3(),focus=new T.Vector3();
  const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  let fall=null,audio=null,age=0,stalled=0,lastAudio=0,impacted=false;
  const white=0xf3fbff,blue=0x98c8e4,sun=0xffdf92;
  function screenPoint(x,y,depth,out){
    const half=Math.tan(T.MathUtils.degToRad(camera.fov*.5))*depth;
    return out.set(x*half*camera.aspect,y*half,-depth).applyQuaternion(camera.quaternion).add(camera.position);
  }
  function draw(t){
    const phase=Math.floor((t+.00001)*16)/16;
    const bump=t-impactTime;
    const shake=reducedMotion||bump<0||bump>=.22?0:(1-bump/.22);
    camera.position.copy(homeCam);
    camera.position.x+=.115*shake*Math.cos(bump*88);camera.position.y+=.075*shake*Math.sin(bump*97);
    camera.updateMatrixWorld();
    // Optical reframing keeps the painted scenery registered to the bridge.
    const push=fall&&!reducedMotion?smooth(unit(t,0,.28))*(1-smooth(unit(t,impactTime+.12,1.55))):0;
    camera.zoom=1+.43*push;camera.updateProjectionMatrix();
    if(push){
      focus.copy(origin);focus.y+=1.5;focus.project(camera);
      camera.projectionMatrix.elements[8]+=focus.x*push*.71;
      camera.projectionMatrix.elements[9]+=focus.y*push*.48;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    fall?.draw(t);
    const pull=smooth(unit(t,3.12,3.63));
    screenPoint(0,mix(.42,.65,pull),5.6,crest.group.position);
    crest.group.quaternion.copy(camera.quaternion);
    const halfView=Math.tan(T.MathUtils.degToRad(camera.fov*.5))*5.6;
    crest.group.scale.setScalar(halfView*Math.min(.235,camera.aspect*.43)*mix(1,.67,pull));
    crest.pose(t);
    chips.begin();shards.begin();

    // Dark ice jumps from the shoulders, then white blocks fan out low on impact.
    if(fall && t<impactTime+.72){
      for(let i=0;i<86;i++){
        const land=i>=31,start=(land?impactTime:0)+seed(i+32)*.075;
        const u=(phase-start)/(land?.66:.64);if(u<0||u>=1)continue;
        const angle=seed(i+8)*tau,r=(land?.45:.7)+u*(land?3.4:1.8)*(1+seed(i+80));
        const y=land?.13+Math.sin(Math.PI*u)*(.25+seed(i)*.70):1.2+seed(i+4)*1.2+1.65*u-3*u*u;
        const s=(land?.095:.13)*(1+seed(i+2))*(1-u*.8);
        (land?chips:shards).add((land?fall.contact.x:origin.x)+Math.cos(angle)*r,Math.max(.13,y),(land?fall.contact.z:origin.z)+Math.sin(angle)*r*.64,s*.94,s*(land?.64:1.57),s,u*4+i,land?(i%3?white:blue):(i%2?0x59adcf:0xb4e6f5));
      }
    }
    if(fall && t>=impactTime && t<impactTime+.53){
      const u=unit(t,impactTime,impactTime+.53);
      for(let i=0;i<49;i++){
        const angle=tau*i/49,r=(.55+u*(2.2+seed(i)*1.55));
        const s=(.10+.14*seed(i+5))*(1-u);
        const x=fall.contact.x+Math.cos(angle)*r;
        chips.add(x,.08+Math.sin(u*Math.PI)*.30,fall.contact.z+Math.sin(angle)*r*.65,s*1.6,s*.62,s,angle,i%4===0?blue:white);
      }
    }
    if(fall && t>=13/24 && t<19/24){
      const u=unit(t,13/24,19/24);
      for(let i=0;i<13;i++){
        const angle=tau*i/13,r=.17+u*(.45+seed(i)*.46),s=.10*(1-u);
        chips.add(fall.brace.x+Math.cos(angle)*r,.12+.21*Math.sin(Math.PI*u),fall.brace.z+Math.sin(angle)*r,s,s*.63,s,angle,white);
      }
    }
    if(t>1.05 && t<2.75){
      for(const side of [-1,1])for(let i=0;i<100;i++){
        const u=(phase-1.07-(side>0?.10:0))/.96-i/160;
        if(u<0||u>1)continue;
        const x=u<.26?mix(crew.x,side*6.65,smooth(u/.26)):side*6.65;
        const z=mix(crew.z,-24,u*u);
        const h=.33+Math.min(1,u/.26)*.87+.55*Math.sin(u*15)**2;
        const s=(.09+.17*seed(i+7))*(1-u*.36);
        chips.add(x+(seed(i+3)-.5)*.68,h+seed(i+15)*.65,z+(seed(i+1)-.5)*1.45,s,s*.74,s*1.15,i, i%5===0?blue:white);
        if(i%8===0)shards.add(x,h+.45,z,s*.78,s*2,s*.78,0,sun);
      }
    }
    // Paired wakes lift from the lanterns into the same screen position as the trophy.
    if(t>1.44 && t<3.24){
      screenPoint(0,.42,34,target);
      for(const side of [-1,1])for(let i=0;i<91;i++){
        const u=(phase-1.44-(side>0?.09:0))/1.12-i/175;
        if(u<0||u>1)continue;
        const f=smooth(u),arc=Math.sin(Math.PI*u);
        p.set(mix(side*6.65,target.x,f)+side*4.9*arc,
          mix(1.6,target.y,f)+arc*2.4,mix(-24,target.z,f));
        const s=.085+.14*seed(i+15);
        shards.add(p.x+(seed(i)-.5)*.80,p.y+(seed(i+3)-.5)*.8,p.z+(seed(i+14)-.5)*1.4,s,s*1.44,s,i, i%4?white:blue);
      }
    }
    if(t>=guitarHit){
      const u=unit(t,guitarHit,guitarHit+.66);
      if(u<1)for(let i=0;i<30;i++){
        const a=i*tau/30+seed(i)*.10,r=(.32+u*(.13+.13*seed(i)))*mix(1,.68,pull);
        screenPoint(Math.cos(a)*r/camera.aspect,.42+Math.sin(a)*r,5.5,p);
        const s=(1-u)*.025;
        shards.add(p.x,p.y,p.z,s,s*1.7,s,i+u,i%5?white:sun);
      }
    }
    if(t>1.75){
      const density=unit(t,1.75,3.15);
      for(let i=0;i<104;i++){
        if(seed(i+22)>density)continue;
        const depth=4+seed(i+10)*19;
        const y=1.08-2.18*T.MathUtils.euclideanModulo(seed(i+21)+phase*(.036+.039*seed(i+40)),1);
        const x=(seed(i+30)*2-1)*1.10+.035*Math.sin(i+phase);
        if(t>3.05 && Math.abs(x)<.62 && y>-.62 && y<.29)continue;
        screenPoint(x,y,depth,viewOrigin);
        const s=depth*(.0011+.0018*seed(i+5));
        shards.add(viewOrigin.x,viewOrigin.y,viewOrigin.z,s,s*1.28,s*.7,phase*.45+i, i%5===0?blue:white);
      }
    }
    chips.end();shards.end();
  }
  function reset(){
    root.visible=false;fall?.clear();fall=null;audio=null;
    age=stalled=lastAudio=0;impacted=false;
    camera.position.copy(homeCam);camera.zoom=1;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  return {
    reset,
    begin(boss,position,track,asset){
      reset();root.visible=true;crew.copy(position);audio=track;
      if(boss){origin.copy(boss.position);fall=fallingBoss(boss,asset);}
      draw(0);
    },
    update(dt,onImpact){
      if(!root.visible)return 0;
      const played=audio?Math.max(0,audio.currentTime-bellLeadIn):0;
      const running=audio && !audio.ended && !audio.paused && audio.readyState>=2;
      stalled=running && played===lastAudio ? stalled+dt : 0; lastAudio=played;
      age=running && stalled<.22?Math.max(age,played):age+dt;
      if(age>=impactTime && !impacted){impacted=true;onImpact?.();}
      draw(age);
      return age;
    }
  };
}
