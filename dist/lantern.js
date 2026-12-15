import * as T from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';
import { registerEnemyMotion, registerDistancePoses, poseSequence } from './enemy-motion.js';
import { collectLeg, addCrewPoses } from './crew-shuffle.js';
import { createWatchtowerSanta } from './watchtower-santa.js';
import { buildModel } from './models.js';

// Bake the concept models once so an entire character uses one draw call.
export function bake(group,onPart) {
  group.updateMatrixWorld(true);
  const position = [], normal = [], color = [];
  group.traverse(part => {
    if (!part.isMesh) return;
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    geometry.applyMatrix4(part.matrixWorld);
    onPart?.(part,geometry,position.length/3);
    position.push(...geometry.attributes.position.array);
    // Packed walk poses use normalized byte attributes. Decode those before
    // combining them with the costume's floating-point geometry.
    const {normal: normals, color: colors} = geometry.attributes;
    if (normals.normalized) {
      for (let i=0;i<normals.count;i++) normal.push(normals.getX(i),normals.getY(i),normals.getZ(i));
    } else normal.push(...normals.array);
    if (part.material.vertexColors && colors) {
      for (let i=0;i<colors.count;i++) color.push(colors.getX(i),colors.getY(i),colors.getZ(i));
    } else {
      const tint = part.material.color;
      for (let i = 0; i < geometry.attributes.position.count; i++) color.push(tint.r, tint.g, tint.b);
    }
    geometry.dispose();
  });
  const geometry = new T.BufferGeometry();
  for (const [name, values] of Object.entries({position, normal, color})) {
    geometry.setAttribute(name, new T.Float32BufferAttribute(values, 3));
  }
  return geometry;
}

function crewGeometry(group) {
  const legs=[];
  const geometry=bake(group,(part,shape,start)=>collectLeg(legs,part,shape,start));
  addCrewPoses(geometry,legs);
  return geometry;
}

const paint = new T.MeshStandardMaterial({vertexColors:true, roughness:1});
const models = new Map();
const loadedModels = new Map();
export function registerCrew(foreman,loader) {
  loadedModels.set('foreman',crewGeometry(foreman));
  loadedModels.set('loader',crewGeometry(loader));
}
export function actor(kind,tier=1) {
  const clip = poseSequence(kind);
  if (clip) return new T.Mesh(clip.poses[0].geometry,paint);
  if (loadedModels.has(kind)) return new T.Mesh(loadedModels.get(kind), paint);
  const key=kind+tier;
  if (!models.has(key)) models.set(key, (kind === 'foreman' || kind === 'loader' ? crewGeometry : bake)(buildModel(kind,tier)));
  return new T.Mesh(models.get(key), paint);
}

// The review scene uses the same lane widths as the game. Moving its origin
// puts the crew at z=10 and the front abutment just behind their formation.
const bridgeOffsetZ = 7;

function valleyBackdrop(texture) {
  texture.colorSpace = T.SRGBColorSpace;
  // Extend edge texels past the painted card for very tall phone viewports.
  const geometry = new T.PlaneGeometry(720, 440);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, .5 + (uv.getX(i) - .5) * 720 / 212,
                .5 + (uv.getY(i) - .5) * 440 / 119);
  }
  const material = new T.MeshBasicMaterial({map:texture, fog:false, toneMapped:false});
  material.color.setScalar(.79);
  const card = new T.Mesh(geometry, material);
  card.name = 'Winter valley matte';
  card.position.set(0, 2.5, -135 + bridgeOffsetZ);
  return card;
}

// The stationary game camera lets the scenery use the review scene's baked
// radiance. Projection happens on the actual 3D surfaces, so gates, actors,
// parcels and shots still depth-test against beams, railings and cliffs.
export function positionBridgeCamera(camera) {
  camera.position.set(0,12.5,28.75);
  camera.lookAt(0,2.5,-12);
}

function reviewLighting(texture) {
  const aspect = 1344 / 2304;
  const halfHorizontal = 18 / 34; // Blender's 36 mm sensor and 34 mm lens.
  const projector = new T.PerspectiveCamera(
    T.MathUtils.radToDeg(2 * Math.atan(halfHorizontal / aspect)),aspect,.1,420);
  positionBridgeCamera(projector);
  projector.position.y -= .055; // Same deck-to-game origin as the exported mesh.
  projector.updateMatrixWorld();
  const projection = new T.Matrix4().multiplyMatrices(projector.projectionMatrix,projector.matrixWorldInverse);
  texture.colorSpace = T.SRGBColorSpace;
  const material = new T.MeshBasicMaterial({map:texture, side:T.DoubleSide, fog:false, toneMapped:false});
  material.onBeforeCompile = shader => {
    shader.uniforms.reviewProjection = {value:projection};
    shader.vertexShader = 'uniform mat4 reviewProjection; varying vec4 reviewClip;\n' + shader.vertexShader
      .replace('#include <project_vertex>', `#include <project_vertex>
        reviewClip = reviewProjection * modelMatrix * vec4(transformed, 1.0);`);
    shader.fragmentShader = 'varying vec4 reviewClip;\n' + shader.fragmentShader
      .replace('#include <map_fragment>',
        'diffuseColor *= texture2D(map, 0.5 + 0.5 * reviewClip.xy / reviewClip.w);');
  };
  return material;
}

// Reuse the stationary view, including its depth so the railings still
// occlude actors. The victory camera moves, so it needs the original meshes.
function bridgeCache(scene, renderer, landscape, valley) {
  const scenery = new T.Scene();
  scenery.add(landscape, valley);
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples)
  });
  target.texture.colorSpace = T.SRGBColorSpace;
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { backgroundColor: {value: target.texture}, backgroundDepth: {value: target.depthTexture} },
    vertexShader: `
      varying vec2 screenUV;
      void main() {
        screenUV = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D backgroundColor;
      uniform sampler2D backgroundDepth;
      varying vec2 screenUV;
      void main() {
        gl_FragColor = texture2D(backgroundColor, screenUV);
        gl_FragDepth = texture2D(backgroundDepth, screenUV).r;
        #include <colorspace_fragment>
      }`
  }));
  screen.frustumCulled = false;
  screen.renderOrder = -100;
  scene.add(screen);
  const projection = new T.Matrix4();
  let valid = false;
  let unavailable = false;
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    valid = false;
    unavailable = false;
  });
  return (camera, moving) => {
    const {width, height} = renderer.domElement;
    if (!moving && !unavailable && width && height &&
        (!valid || width !== target.width || height !== target.height || !projection.equals(camera.projectionMatrix))) {
      scenery.removeFromParent();
      target.setSize(width, height);
      const gl = renderer.getContext();
      try {
        renderer.setRenderTarget(target);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
          renderer.render(scenery, camera);
          projection.copy(camera.projectionMatrix);
          valid = true;
        } else {
          unavailable = true;
        }
      } finally {
        renderer.setRenderTarget(null);
      }
    }
    screen.visible = valid && !moving && !unavailable;
    if (screen.visible) scenery.removeFromParent();
    else if (!scenery.parent) scene.add(scenery);
  };
}

export async function lanternBridge(scene, renderer, mobile) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const textures = new T.TextureLoader();
  // Keep the bridge playable on the original poses even on a slow connection.
  const distanceModels = mobile && loader.loadAsync(new URL('./art/models/mobile-enemies.glb', import.meta.url).href)
    .catch(() => null);
  const [file, valley, lighting, foreman, snowLoader, enemyMotion, tailoredSanta, weaponArt, bossCollapse] = await Promise.all([
    loader.loadAsync(new URL('./art/models/lantern-environment.glb',import.meta.url).href),
    textures.loadAsync(new URL('./art/winter-valley.webp',import.meta.url).href),
    textures.loadAsync(new URL('./art/dispatch-lighting.webp',import.meta.url).href),
    loader.loadAsync(new URL('./art/models/elf-foreman.glb',import.meta.url).href),
    loader.loadAsync(new URL('./art/models/red-elf.glb',import.meta.url).href),
    loader.loadAsync(new URL('./art/models/enemy-motion.glb',import.meta.url).href),
    loader.loadAsync(new URL('./art/models/santa-tailored.glb',import.meta.url).href),
    new T.ImageLoader().loadAsync(new URL('./art/upgrade-catalog.webp',import.meta.url).href),
    loader.loadAsync(new URL('./art/models/snowboss-collapse.glb',import.meta.url).href)
  ]);
  registerEnemyMotion(enemyMotion.scene);
  if (distanceModels) distanceModels.then(file => {
    if (file) registerDistancePoses(file.scene);
  });
  registerCrew(foreman.scene,snowLoader.scene);
  const landscape = file.scene.getObjectByName('Landscape');
  landscape.position.set(0,-.055,bridgeOffsetZ);
  file.scene.traverse(part => {
    if (part.isMesh) {
      part.receiveShadow = true;
      part.castShadow = true;
    }
  });
  const baked = reviewLighting(lighting);
  landscape.traverse(part => {
    if (!part.isMesh) return;
    part.material = baked;
    part.castShadow = false;
    part.receiveShadow = false;
  });
  const deckShadows = new T.Mesh(new T.PlaneGeometry(13.25,72),
    new T.ShadowMaterial({opacity:.29, depthWrite:false}));
  deckShadows.rotation.x = -Math.PI / 2;
  deckShadows.position.set(0,.036,-22);
  deckShadows.receiveShadow = true;
  const prepareBridge = bridgeCache(scene, renderer, landscape, valleyBackdrop(valley));
  scene.add(deckShadows);
  scene.fog = new T.Fog(0x8397b7, 40, 147);
  renderer.setClearColor(0x5d7596);
  renderer.toneMapping = T.AgXToneMapping;
  scene.add(new T.HemisphereLight(0xd8e6ff,0x798599,1.28));
  const moon = new T.DirectionalLight(0xc2d6ff,2.05);
  moon.target.position.set(0,0,-7);
  moon.position.set(-17,26,-24);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048,2048);
  Object.assign(moon.shadow.camera,{left:-24,right:24,top:30,bottom:-30,near:1,far:83});
  moon.shadow.normalBias = .029;
  moon.shadow.bias = -.00018;
  scene.add(moon,moon.target);
  const warm = new T.DirectionalLight(0xffd4a1,.78);
  warm.position.set(5,7,12);
  scene.add(warm);
  for (const [x,y,z,power,range] of [[-6.1,2.2,7,54,7],[6.1,2.2,7,54,7],
      [-10.2,3.3,-15.7,78,8],[10.2,5.4,-5.9,56,7]]) {
    const light = new T.PointLight(0xffbd78,power,range);
    light.position.set(x,y,z);
    scene.add(light);
  }
  const santa = createWatchtowerSanta(scene,tailoredSanta.scene,bake);
  return {crew:file.scene.getObjectByName('CrewPortal'),crate:file.scene.getObjectByName('SupplyPortal'),santa,weaponArt,bossCollapse,prepareBridge};
}
