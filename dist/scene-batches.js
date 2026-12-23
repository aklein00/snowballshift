import * as T from './vendor/three.module.js';

// Keep gameplay's individual transforms and hitboxes. Only combine compatible
// draws, after animation and before the color and shadow passes.
export function sceneBatches(scene,camera,renderer,glowMaterial) {
  const byGeometry=new WeakMap(), allocated=new Map(), active=[], hidden=[];
  const glowQuad=new T.PlaneGeometry(1,1);
  const glowPaint=new T.MeshBasicMaterial({map:glowMaterial.map,transparent:true,
    blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
  const position=new T.Vector3(),scale=new T.Vector3(),rotation=new T.Quaternion();
  const facing=new T.Quaternion(),billboard=new T.Matrix4();
  let frame=0;

  function collect(o) {
    const glow=o.isSprite && o.material===glowMaterial;
    if ((!glow && !o.isMesh) || o.isInstancedMesh || o.isSkinnedMesh || o.layers.mask!==1) return;
    const geometry=glow ? glowQuad : o.geometry, material=glow ? glowPaint : o.material;
    // Ordered translucent surfaces keep their normal per-object depth sort.
    const transparent=Array.isArray(material) ? material.some(m=>m.transparent) : material.transparent;
    if ((!glow && transparent) || o.matrixWorld.determinant()<=0) return;
    let materials=byGeometry.get(geometry);
    if (!materials) byGeometry.set(geometry,materials=new WeakMap());
    let groups=materials.get(material);
    if (!groups) materials.set(material,groups=new Map());
    const key=o.renderOrder*4+Number(o.castShadow)*2+Number(o.receiveShadow);
    let group=groups.get(key);
    if (!group) {
      group={geometry,material,items:[]};
      groups.set(key,group);
    }
    if (!group.items.length) active.push(group);
    group.items.push(o);
  }

  function submit(group) {
    const items=group.items,first=items[0];
    if (items.length<2) return;
    let batch=allocated.get(group);
    if (!batch || batch.instanceMatrix.count<items.length) {
      if (batch) {batch.removeFromParent();batch.dispose();}
      const capacity=T.MathUtils.ceilPowerOfTwo(items.length);
      batch=new T.InstancedMesh(group.geometry,group.material,capacity);
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
      batch.frustumCulled=false;
      batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
      batch.renderOrder=first.renderOrder;
      allocated.set(group,batch);
      scene.add(batch);
    }
    // A row per instance keeps the shuffle, crouch and flinch independent
    // in both passes, even when the active count shrinks and grows again.
    const morph=first.morphTargetInfluences?.length;
    for(let i=0;i<items.length;i++){
      const o=items[i];
      if(morph)batch.setMorphAt(i,o);
      if (o.isSprite) {
        o.matrixWorld.decompose(position,rotation,scale);
        batch.setMatrixAt(i,billboard.compose(position,facing,scale));
      } else batch.setMatrixAt(i,o.matrixWorld);
      // Layers suppress the source draw without suppressing its children.
      o.layers.mask=0;hidden.push(o);
    }
    if(morph)batch.morphTexture.needsUpdate=true;
    group.used=frame;
    batch.count=items.length;batch.visible=true;
    batch.instanceMatrix.needsUpdate=true;
  }

  return function render() {
    frame++;
    scene.updateMatrixWorld();
    camera.getWorldQuaternion(facing);
    scene.traverseVisible(collect);
    try {
      for(const group of active) submit(group);
      scene.matrixWorldAutoUpdate=false;
      renderer.render(scene,camera);
    } finally {
      scene.matrixWorldAutoUpdate=true;
      for(const o of hidden) o.layers.mask=1;
      hidden.length=0;
      for(const group of active) group.items.length=0;
      active.length=0;
      for(const [group,batch] of allocated) {
        batch.visible=false;
        if (frame-group.used>120) {batch.removeFromParent();batch.dispose();allocated.delete(group);}
      }
    }
  };
}
