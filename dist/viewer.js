import * as T from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';

const models = {
  foreman: ['Elf Foreman', 'Ground crew · snowball launcher', 'elf-foreman.glb'],
  loader: ['Snow Loader', 'Ground crew · timber snow pack', 'red-elf.glb'],
  santa: ['Santa Claus', 'Watchtower commander · tailored crimson coat', 'santa-tailored.glb'],
  imp: ['Snow Imp', 'Wiry limbs and squared antlers'],
  shield: ['Ice Shield Brute', 'Armored advance · brass-framed shield'],
  unshielded: ['Exposed Ice Core', 'Shield gone · body armor intact'],
  captain: ['Rime Captain', 'Six legs · crescent claws'],
  lobber: ['Parcel Lobber', 'Tracked vehicle · brass scoop'],
  boss: ['Abominable Snowboss', 'Final wave · ivory cuffs and hooked hands'],
  pincer: ['Frost Pincer', 'Bridge patrol · stepped ice jaws'],
  moth: ['Ribbon Moth', 'Air patrol · gold-edged ribbons'],
  ace: ['Bellwing Ace', 'Strafing biplane · flared brass bell'],
  courier: ['Twin-Tail Courier', 'Heavy bomber · twin booms'],
  golden: ['Golden Imp', 'Gilded antlers and a trailing red scarf'],
  mimic: ['Gift Mimic', 'Hinged lid, brass corners and icicle teeth'],
  engineer: ['Ice Engineer', 'Frosted helmet, amber goggles and a tool pack'],
  beast: ['Avalanche Beast', 'Snow-covered plates and brass-bound horns'],
  bridge: ['Dispatch bridge', 'Original environment blockout', 'bridge.glb'],
  tower: ['Santa’s watchtower', 'Original environment blockout', 'tower.glb'],
  workshop: ['Workshop gate', 'Original environment blockout', 'workshop.glb'],
};

const $ = id => document.getElementById(id);
const canvas = $('modelCanvas');
const list = $('assetList');
const status = $('exportStatus');
const turn = $('turn');
const front = $('front');
const download = $('export');
const modelRoot = 'art/models/';
const rosterFile = 'enemy-roster.glb';
const scenes = new Map();
const loader = new GLTFLoader();

const scene = new T.Scene();
const camera = new T.PerspectiveCamera(35, 1, .1, 150);
const pivot = new T.Group();
const ground = new T.Mesh(
  new T.PlaneGeometry(200, 200),
  new T.MeshStandardMaterial({ color: 0x263c3d, roughness: 1 }),
);
scene.add(pivot, ground, new T.HemisphereLight(0xf4ffff, 0x263c35, 2.1));
ground.rotation.x = -Math.PI / 2;
for (const [color, intensity, x, y, z] of [[0xffe4bb, 2.8, -4, 9, 7], [0xa4dcff, 1.5, 5, 3, -5]]) {
  const light = new T.DirectionalLight(color, intensity);
  light.position.set(x, y, z);
  scene.add(light);
}

const query = new URLSearchParams(location.search).get('model');
let selected = Object.hasOwn(models, query) ? query : 'foreman';
let spin = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let model, renderer, distance, fitDistance, radius, activePointer;
let lastX = 0;
let selection = 0;
let lastFrame = 0;
let frameId = 0;

function positionCamera() {
  camera.position.set(0, distance * .16, distance);
  camera.lookAt(0, 0, 0);
}

function resize() {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  if (!model) return;
  const verticalHalfAngle = T.MathUtils.degToRad(camera.fov / 2);
  const halfAngle = Math.atan(Math.tan(verticalHalfAngle) * Math.min(1, camera.aspect));
  const zoom = fitDistance ? distance / fitDistance : 1;
  fitDistance = Math.max(1, radius / Math.sin(halfAngle) * 1.1);
  distance = fitDistance * zoom;
  camera.far = Math.max(150, fitDistance * 5);
  camera.updateProjectionMatrix();
  positionCamera();
}

async function loadScene(key) {
  if (!scenes.has(key)) {
    scenes.set(key, loader.loadAsync(modelRoot + key).catch(error => {
      scenes.delete(key);
      throw error;
    }));
  }
  return (await scenes.get(key)).scene;
}

// These four models are built from the same poses as the playable elites.
// Preview the Mimic with its lid open so the teeth and claws are visible.
const eliteFrame = {golden: 2, mimic: 3, engineer: 2, beast: 2};
async function getModel(id, file) {
  if (Object.hasOwn(eliteFrame, id)) {
    const { actor } = await import('./lantern.js');
    if (id === 'golden') {
      const { poseSequence, registerEnemyMotion } = await import('./enemy-motion.js');
      if (!poseSequence('imp')) {
        const { MeshoptDecoder } = await import('./vendor/meshopt_decoder.module.js');
        loader.setMeshoptDecoder(MeshoptDecoder);
        registerEnemyMotion(await loadScene('enemy-motion.glb'));
      }
    }
    const elite = actor(id, eliteFrame[id]);
    elite.name = id;
    return elite;
  }
  const source = await loadScene(file ?? rosterFile);
  const object = file ? source : source.getObjectByName(id);
  if (!object) throw new Error('Missing model in the enemy roster');
  return object.clone();
}

function updateRotationLabel() {
  turn.textContent = spin ? 'Pause rotation' : 'Rotate model';
}

async function select(id) {
  const request = ++selection;
  const [name, description, file] = models[id];
  selected = id;
  model = null;
  pivot.clear();
  $('modelName').textContent = name;
  $('modelDescription').textContent = description;
  status.textContent = 'Loading model…';
  turn.disabled = front.disabled = true;
  download.disabled = !file;
  for (const button of list.children) {
    const active = button.dataset.id === id;
    button.setAttribute('aria-pressed', String(active));
    if (active && list.scrollWidth > list.clientWidth) {
      const left = button.getBoundingClientRect().left - list.getBoundingClientRect().left;
      if (left < 0 || left + button.offsetWidth > list.clientWidth) {
        list.scrollLeft += left - (list.clientWidth - button.offsetWidth) / 2;
      }
    }
  }

  try {
    const object = await getModel(id, file);
    if (request !== selection) return;
    const box = new T.Box3().setFromObject(object);
    const center = box.getCenter(new T.Vector3());
    radius = box.getBoundingSphere(new T.Sphere()).radius;
    ground.position.y = box.min.y - center.y - .015;
    object.position.sub(center);
    pivot.rotation.y = -.45;
    pivot.add(object);
    model = object;
    fitDistance = 0;
    if (renderer) resize();
    if (renderer) turn.disabled = front.disabled = false;
    download.disabled = false;
    status.textContent = renderer ? '' : '3D preview is unavailable. You can still download the model.';
  } catch {
    if (request === selection) status.textContent = 'Could not load this model. Select it to try again.';
  }
}

for (const [id, [name]] of Object.entries(models)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.id = id;
  button.textContent = name;
  button.setAttribute('aria-pressed', String(id === selected));
  button.addEventListener('click', () => select(id));
  list.appendChild(button);
}
turn.disabled = front.disabled = download.disabled = true;
updateRotationLabel();
turn.addEventListener('click', () => {
  spin = !spin;
  updateRotationLabel();
});
front.addEventListener('click', () => {
  spin = false;
  pivot.rotation.y = 0;
  updateRotationLabel();
});

function rotate(angle) {
  spin = false;
  pivot.rotation.y += angle;
  updateRotationLabel();
}

canvas.addEventListener('pointerdown', event => {
  if (!model || activePointer !== undefined) return;
  activePointer = event.pointerId;
  lastX = event.clientX;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (event.pointerId !== activePointer) return;
  const offset = event.clientX - lastX;
  if (offset) rotate(offset * .012);
  lastX = event.clientX;
});
canvas.addEventListener('lostpointercapture', () => { activePointer = undefined; });
canvas.addEventListener('keydown', event => {
  if (!model || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  rotate(event.key === 'ArrowLeft' ? -.15 : .15);
});
canvas.addEventListener('wheel', event => {
  if (!model || document.activeElement !== canvas) return;
  event.preventDefault();
  distance = T.MathUtils.clamp(distance * (event.deltaY > 0 ? 1.08 : .92), fitDistance * .48, fitDistance * 3.5);
  positionCamera();
}, { passive: false });

function save(url, filename) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
}

download.addEventListener('click', async () => {
  const id = selected;
  const file = models[id][2];
  if (file) {
    save(modelRoot + file, file);
    return;
  }
  if (!model) return;
  const request = selection;
  download.disabled = true;
  status.textContent = 'Preparing model…';
  try {
    const { GLTFExporter } = await import('./vendor/GLTFExporter.js');
    const object = await getModel(id);
    const data = await new GLTFExporter().parseAsync(object, { binary: true });
    const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }));
    save(url, 'snowy-shift-' + id + '.glb');
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    if (selection === request) status.textContent = 'Model downloaded.';
  } catch {
    if (selection === request) status.textContent = 'Could not export this model. Try downloading it again.';
  } finally {
    if (selection === request) download.disabled = false;
  }
});

function frame(now) {
  if (spin && model && activePointer === undefined && lastFrame) {
    pivot.rotation.y += Math.min(.05, (now - lastFrame) / 1000) * .28;
  }
  lastFrame = now;
  renderer.render(scene, camera);
  frameId = requestAnimationFrame(frame);
}

let initialized = false;
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) {
    cancelAnimationFrame(frameId);
    frameId = lastFrame = 0;
    return;
  }
  if (!initialized) {
    initialized = true;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setClearColor(0x263c3d);
      new ResizeObserver(resize).observe(canvas);
    } catch {
      $('viewerHelp').hidden = true;
    }
    select(selected);
  }
  if (renderer && !frameId) frameId = requestAnimationFrame(frame);
}).observe(canvas);
