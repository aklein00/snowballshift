import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
export async function openModel(stage,entry) {
  const result = await new GLTFLoader().loadAsync('media/'+entry.key+'.glb');
  const world = new T.Scene();
  world.background = new T.Color(0x294041);
  world.add(result.scene);
  const eye = new T.Vector3(...entry.direction);
  const aim = new T.Vector3(...entry.target);
  const sphere = new T.Sphere();
  new T.Box3().setFromObject(result.scene).getBoundingSphere(sphere);
  const distance = Math.max(0.5,sphere.radius)*6;
  const camera = new T.OrthographicCamera(-1,1,1,-1,0.001, distance*4);
  world.add(new T.HemisphereLight(0xfff3dc,0x95adbf,1.85));
  const key = new T.DirectionalLight(0xffeed8,3);
  key.position.set(-3,6,5); world.add(key);
  const rim = new T.DirectionalLight(0xc5e2ff,1.15);
  rim.position.set(4,3,-4);world.add(rim);
  const renderer = new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label',entry.title+' 3D view. Use the arrow keys to rotate.');
  let yaw=Math.atan2(eye.x,eye.z), pitch=Math.asin(eye.y), drag;
  function draw(){
    const w=stage.clientWidth,h=stage.clientHeight;
    if (!w || !h) return;
    const half=entry.viewHeight/2, aspect=w/h;
    camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;
    camera.updateProjectionMatrix();
    const dir = new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    camera.position.copy(aim).addScaledVector(dir,distance);camera.lookAt(aim);
    renderer.setSize(w,h,false);renderer.render(world,camera);
  }
  function turn(a,b){ yaw+=a; pitch=T.MathUtils.clamp(pitch+b,-1.48,1.48);draw(); }
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{
    if(!drag)return;
    turn((drag[0]-e.clientX)*0.009,(e.clientY-drag[1])*0.009);
    drag=[e.clientX,e.clientY];
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=()=>{drag=null};
  canvas.onkeydown=e=>{
    const movement={ArrowLeft:[-0.12,0],ArrowRight:[0.12,0],ArrowUp:[0,0.12],ArrowDown:[0,-0.12]}[e.key];
    if(movement){e.preventDefault();turn(...movement)}
  };
  const observer=new ResizeObserver(draw);
  return {canvas,show(){observer.observe(stage);draw()},dispose(){
    observer.disconnect();
    result.scene.traverse(part=>{
      if(!part.isMesh)return;
      part.geometry.dispose();
      for(const mat of Array.isArray(part.material)?part.material:[part.material])mat.dispose();
    });
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  }};
}
