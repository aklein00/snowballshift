import * as T from './vendor/three.module.js';

// An open-and-close shuffle, viewed from behind the crew. Each pair is the
// outward reach and lift of a boot, in model units. Read backwards to go left.
// One sole stays on the bridge through every transfer of weight.
const steps = [
  [[-.040,0],[-.015,0]],
  [[ .035,.145],[.020,0]],
  [[ .150,.110],[.075,0]],
  [[ .185,0],[.135,0]],
  [[ .120,0],[.185,0]],
  [[ .060,0],[.150,.110]],
  [[ .010,0],[.035,.145]],
  [[-.025,0],[-.040,0]]
];
const wrap = n => T.MathUtils.euclideanModulo(n,steps.length);

// Both Ocean assets group the sole, stripes and trouser hem under the leg.
// Record spans before batching so the pack, tools and coat never become part
// of a knee. The procedural crew uses named individual blocks.
export function collectLeg(parts, mesh, geometry, start) {
  const procedural = {'Trouser upper':'thigh','Lower leg':'shin','Striped sock':'shin','Boot':'boot'};
  let segment = procedural[mesh.name];
  if (!segment && !/boot and leg [LR]$/.test(mesh.parent?.userData.name || '')) return;
  geometry.computeBoundingBox();
  const bounds = geometry.boundingBox;
  const center = bounds.getCenter(new T.Vector3());
  segment ??= center.y>.69 ? 'thigh' : center.y>.255 ? 'shin' : 'boot';
  parts.push({side:center.x<0 ? 0 : 1, segment, bounds, start, count:geometry.attributes.position.count});
}

function linkMatrix(a,b,from,to) {
  const rest=b.clone().sub(a), goal=to.clone().sub(from);
  const ratio=goal.length()/rest.length();
  const rotation=new T.Quaternion().setFromUnitVectors(rest.normalize(),goal.normalize());
  // The straight standing leg needs a tiny extension to reach sideways while
  // its sole stays flat. Scale only along the length of this link.
  const {x,y,z}=rest, k=ratio-1;
  const stretch=new T.Matrix4().set(1+k*x*x,k*x*y,k*x*z,0, k*x*y,1+k*y*y,k*y*z,0,
    k*x*z,k*y*z,1+k*z*z,0, 0,0,0,1);
  return new T.Matrix4().makeTranslation(...from.toArray())
    .multiply(new T.Matrix4().makeRotationFromQuaternion(rotation)).multiply(stretch)
    .multiply(new T.Matrix4().makeTranslation(-a.x,-a.y,-a.z));
}
function legPose(hip,knee,ankle,side,[out,lift],hipShift) {
  const pelvis=hip.clone().add(hipShift);
  const foot=ankle.clone().add(new T.Vector3(side*out,lift,.15*lift));
  const axis=foot.clone().sub(pelvis);
  const d=axis.length(); axis.normalize();
  const a=hip.distanceTo(knee), b=knee.distanceTo(ankle);
  const reach=Math.min(d,a+b);
  const along=(a*a-b*b+reach*reach)/(2*reach);
  const pole=new T.Vector3(side*.30,0,1);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const joint=pelvis.clone().addScaledVector(axis,along*d/reach)
    .addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)));
  return {thigh:linkMatrix(hip,knee,pelvis,joint),shin:linkMatrix(knee,ankle,joint,foot),
    boot:new T.Matrix4().makeTranslation(foot.x-ankle.x,lift,foot.z-ankle.z)};
}

function crouchAt(y,target) {
  const hips=T.MathUtils.smoothstep(y,.14,1.2);
  const knee=T.MathUtils.smoothstep(y,.12,.58)*(1-T.MathUtils.smoothstep(y,.58,1.18));
  return target.set(0,-.26*hips,.19*knee-.13*hips+.08*T.MathUtils.smoothstep(y,1.2,2.1));
}

export function addCrewPoses(geometry,parts) {
  const {position,normal}=geometry.attributes;
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[];
  geometry.morphAttributes.normal=[];
  const rigs=[0,1].map(side=>{
    const spans=parts.filter(p=>p.side===side);
    const thigh=new T.Box3(), shin=new T.Box3();
    for (const p of spans) {
      if (p.segment==='thigh') thigh.union(p.bounds);
      if (p.segment==='shin') shin.union(p.bounds);
    }
    const hip=thigh.getCenter(new T.Vector3()); hip.y=thigh.max.y;
    const ankle=shin.getCenter(new T.Vector3()); ankle.y=shin.min.y;
    const knee=hip.clone().lerp(ankle,.5); knee.y=(thigh.min.y+shin.max.y)*.5;
    return {spans,hip,knee,ankle};
  });
  const point=new T.Vector3(),dir=new T.Vector3();
  // Slot zero carries the recruit / recoil crouch. Give all pieces of each
  // shin the same rigid transform so the sock stripes stay on its surface.
  for (const step of [null,...steps]) {
    const dp=new Float32Array(position.count*3),dn=new Float32Array(normal.count*3);
    if (!step) {
      for (let v=0;v<position.count;v++) crouchAt(position.getY(v),point).toArray(dp,v*3);
    }
    for (const [i,{spans,hip,knee,ankle}] of rigs.entries()) {
      const hipShift=step ? new T.Vector3() : crouchAt(hip.y,new T.Vector3());
      const matrices=legPose(hip,knee,ankle,i===0 ? -1 : 1,step ? step[i] : [0,0],hipShift);
      for (const {segment,start,count} of spans) {
        const matrix=matrices[segment];
        const normalMatrix=new T.Matrix3().getNormalMatrix(matrix);
        for (let v=start;v<start+count;v++) {
          point.fromBufferAttribute(position,v).applyMatrix4(matrix);
          dir.fromBufferAttribute(normal,v).applyNormalMatrix(normalMatrix);
          dp[v*3]=point.x-position.getX(v); dp[v*3+1]=point.y-position.getY(v); dp[v*3+2]=point.z-position.getZ(v);
          dn[v*3]=dir.x-normal.getX(v); dn[v*3+1]=dir.y-normal.getY(v); dn[v*3+2]=dir.z-normal.getZ(v);
        }
      }
    }
    geometry.morphAttributes.position.push(new T.BufferAttribute(dp,3));
    geometry.morphAttributes.normal.push(new T.BufferAttribute(dn,3));
  }
}

export function shuffleFeet(elf,dt,velocity) {
  const m=elf.userData, weights=elf.morphTargetInfluences;
  weights.fill(0,1);
  if (Math.abs(velocity)>.001) {
    // The first boot reaches in the requested direction. Once moving, reversing
    // the same clock lets the supporting boot carry the change of direction.
    const sign=Math.sign(velocity);
    if (!m.shuffleDir) m.shufflePhase=sign>0 ? 1+m.shuffleOffset*steps.length : 6-m.shuffleOffset*steps.length;
    const cadence=Math.min(12.5,3+.7*Math.abs(velocity));
    m.shufflePhase=wrap(m.shufflePhase+sign*dt*cadence*m.shuffleRate);
    m.shuffleDir=sign;
    m.shuffleRest=0;
    m.shuffleWeight=Math.min(1,.25+.35*Math.floor(Math.abs(velocity)/2.5));
    weights[1+Math.floor(m.shufflePhase)]=m.shuffleWeight;
    return;
  }
  if (!m.shuffleDir) return;
  m.shuffleRest+=dt;
  if (m.shuffleRest<.04/m.shuffleRate) {
    weights[1+Math.floor(m.shufflePhase)]=m.shuffleWeight;
  } else if (m.shuffleRest<.14/m.shuffleRate) {
    let plant=Math.floor(m.shufflePhase);
    while (steps[plant].some(([,lift])=>lift>0)) plant=wrap(plant+m.shuffleDir);
    weights[1+plant]=m.shuffleWeight*.55;
  } else m.shuffleDir=0;
}
