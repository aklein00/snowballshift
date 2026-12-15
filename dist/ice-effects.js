import * as T from './vendor/three.module.js';

// Project the fracture onto the front of the ice slab in the packed walk poses.
// All Brutes at the same damage stage share one material and one draw per model.
export function crackedShieldPaint(paint, stage) {
  const material=paint.clone();
  material.customProgramCacheKey=()=>'brute-crack-'+stage;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 shieldPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nshieldPoint=position;');
    shader.fragmentShader=`varying vec3 shieldPoint;
      float seam(vec2 p,vec2 a,vec2 b) {
        vec2 edge=b-a;
        return length(p-a-edge*clamp(dot(p-a,edge)/dot(edge,edge),0.,1.));
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=shieldPoint.xy;
      if (p.x>.39 && p.y>.1 && p.y<1.36 && shieldPoint.z>.18) {
        vec2 joint=vec2(.64,.81), bend=vec2(.57,1.04);
        float d=min(seam(p,joint,bend),seam(p,bend,vec2(.75,1.32)));
        d=min(d,seam(p,joint,vec2(.43,.92)));
        ${stage===2 ? `vec2 split=vec2(.77,.57);
          d=min(d,seam(p,joint,split));
          d=min(d,seam(p,split,vec2(.59,.19)));
          d=min(d,seam(p,split,vec2(.89,.64)));` : ''}
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.97,1.),1.-smoothstep(.032,.049,d));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.055,.10),1.-smoothstep(.011,.029,d));
      }`);
  };
  return material;
}

// A short front of broken ice runs down the bridge. Each crystal is a fixed
// size, so a distant hit crosses more snow without stretching the silhouette.
export function iceFissure() {
  const mesh=new T.Group();
  mesh.name='Snowboss ice sweep';
  mesh.visible=false;
  const crystal=new T.ConeGeometry(.5,1,5,1);
  crystal.translate(0,.5,0);
  // Ten three-piece columns at the front plus two five-pair trails.
  const ridge=new T.InstancedMesh(crystal,new T.MeshStandardMaterial({
    flatShading:true,roughness:.78,emissive:0x0c2033
  }),50);
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.5),
    new T.MeshBasicMaterial({toneMapped:false}),56);
  const glowTexture=document.createElement('canvas');
  glowTexture.width=glowTexture.height=32;
  const context=glowTexture.getContext('2d');
  const halo=context.createRadialGradient(16,16,0,16,16,16);
  halo.addColorStop(0,'rgba(149,244,255,.68)');
  halo.addColorStop(.38,'rgba(74,200,255,.31)');
  halo.addColorStop(1,'rgba(36,146,255,0)');
  context.fillStyle=halo;
  context.fillRect(0,0,32,32);
  const light=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(glowTexture),transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,toneMapped:false
  }),6);
  const batches=[ridge,sparks,light];
  for(const batch of batches) {
    batch.frustumCulled=false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.add(batch);
  }
  const transform=new T.Object3D();
  const tint=new T.Color();
  function place(batch,color,x,y,z,w,h,d,tilt,turn) {
    transform.position.set(x,y,z);
    transform.rotation.set(.12,turn,tilt,'ZXY');
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    batch.setMatrixAt(batch.count,transform.matrix);
    batch.setColorAt(batch.count++,tint.setHex(color));
  }

  function draw(handX,handZ,edgeX,age,warning) {
    for(const batch of batches)batch.count=0;
    const tick=Math.floor(age*16);
    const active=age>warning;
    const end=13.6;
    const reach=Math.min(1,tick/6);
    const head=T.MathUtils.lerp(handZ,end,reach);
    const x=active ? edgeX : handX;
    // The initial traveling burst settles into the marked lane. As it sweeps,
    // keep the ridge on the same lateral coordinate as the collision check.
    const count=Math.round(9*reach);
    for(let i=0;i<=count;i++) {
      const z=head-i*.62;
      const side=i%2 ? -1 : 1;
      const pulse=(i+tick)%5;
      const height=active ? .50+.12*pulse : .23+.055*pulse;
      const width=active ? .51 : .34;
      const offset=side*(.047+.056*(i%3));
      if(i%2===0) {
        const radius=active ? 1.65+.11*pulse : 1.04;
        place(light,0xffffff,x,.31,z+.23,radius,radius,1,0,0);
      }
      place(ridge,0x31668d,x,.046,z,width*1.81,.146,.874,side*.1,i);
      place(ridge,0x80bcdf,x+offset,.056,z,width,height,.59,side*.29,i);
      place(ridge,0xd3f4ff,x-offset,.09,z+.156,width*.65,height*.73,.38,-side*.53,i);
      // Short, bright fractures flash between the darker bases.
      place(sparks,0xaff7ff,x,.26,z+.107,.201,.241,.78,side*.31,i%2 ? .32 : -.32);
      if(pulse<3) {
        const lift=(3-pulse)*.154;
        place(sparks,0xe6fcff,x+offset*2,.18+height+lift,z,.119,.271,.116,side*.42,i);
      }
      if(active && i%2===0) {
        place(sparks,0x87dfff,x-offset*2,.47,z,.112,.645,.117,-side*.65,i);
      }
    }
    // Two short ridges linger in the wake of the smash. Their positions
    // and lifetime match the two contact zones on the bridge.
    for (const lane of iceWake(handX,edgeX)) {
      for(let i=0;i<5;i++) {
        const z=9.6+i*.8;
        place(ridge,0x366789,lane,.04,z,.88,.26,1.04,0,i);
        place(ridge,0xbcefff,lane,.08,z,.57,.54+.12*(i%3),.66,i%2?.31:-.31,i);
      }
    }
    // A stepped spray marks the fist contact and travels with the leading edge.
    for(let i=0;i<16;i++) {
      const flight=((tick+i*3)%8)/8;
      const side=i%2 ? -1 : 1;
      const spread=(.18+.57*flight)*side;
      const z=head-(i%5)*.62*reach;
      const size=(.19+.055*(i%3))*(1-flight);
      place(sparks,i%3 ? 0xc4efff : 0xffffff,x+spread,.19+3.65*flight*(1-flight),z,
        size,size*1.34,size,i+flight,i);
    }
    if (age<.36) {
      const flash=2.67-.38*tick;
      place(light,0xffffff,handX,.36,handZ,flash,flash,1,0,0);
    }
    for(const batch of batches) {
      batch.instanceMatrix.needsUpdate=true;
      batch.instanceColor.needsUpdate=true;
    }
    mesh.visible=true;
  }
  return {mesh,draw};
}

export function iceWake(lane,edge) {
  const distance=Math.abs(lane-edge);
  if(distance<.65)return [];
  return distance<3.3 ? [lane] : [lane,lane*.32];
}
