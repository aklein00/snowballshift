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

// A single ribbon lies on the deck from the planted fist through the back
// row. Its dark edges keep the bright moving center legible on the snow.
export function iceFissure() {
  const bends=[0,.28,-.40,.18,-.32,.28,-.25,.12,0,0];
  const forks=[{row:2,side:-1},{row:3,side:1},{row:5,side:-1}];
  const rowCount=bends.length+forks.length*3;
  const positions=new T.Float32BufferAttribute(new Float32Array(rowCount*9),3);
  positions.setUsage(T.DynamicDrawUsage);
  const colors=[],indices=[];
  for (let row=0;row<rowCount;row++) {
    colors.push(.015,.14,.21,.70,1,1,.018,.10,.17);
    if (row===0 || (row>=bends.length && (row-bends.length)%3===0)) continue;
    const i=row*3;
    indices.push(i-3,i,i-2,i-2,i,i+1,i-2,i+1,i-1,i-1,i+1,i+2);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',positions);
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  mesh.visible=false;
  mesh.frustumCulled=false;
  function stripRow(row,x,z,width) {
    positions.setXYZ(row*3,x-width,.19,z);
    positions.setXYZ(row*3+1,x+width*.28,.19,z);
    positions.setXYZ(row*3+2,x+width,.19,z);
  }
  function draw(handX,handZ,edgeX,reach,active) {
    const width=active ? .46 : .18;
    for (let row=0;row<bends.length;row++) {
      const along=reach*row/(bends.length-1);
      const z=T.MathUtils.lerp(handZ,13.9,along);
      const fan=z>=9 ? 1 : Math.min((z-handZ)/Math.max(.01,(9-handZ)*.7),1);
      const x=T.MathUtils.lerp(handX,edgeX,fan)+(z<9 ? bends[row]*fan : 0);
      const taper=row===bends.length-1 ? .04 : row%2 ? .67 : 1;
      stripRow(row,x,z,width*taper);
    }
    forks.forEach(({row,side},branch)=>{
      const root=row*3+1;
      const x=positions.getX(root), z=positions.getZ(root);
      // Only the main fissure reaches the elves. Short hairline splits
      // spread across the ice between the hand and the front rank.
      const length=Math.min(reach*1.45,Math.max(0,8.8-z));
      const first=bends.length+branch*3;
      stripRow(first,x,z,.16*length);
      stripRow(first+1,x+side*.75*length,z+.35*length,.08*length);
      stripRow(first+2,x+side*1.08*length,z+length,0);
    });
    positions.needsUpdate=true;
    mesh.visible=true;
  }
  return {mesh,draw};
}
