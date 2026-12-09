import * as T from './vendor/three.module.js';

const home = new T.Vector3(8.70,7.06,-6.57);
const exposure = .125;
const hold = {good:1.25, alarm:1.5, cast:1.25, win:Infinity, lose:Infinity};
const priority = {pace:0, good:1, alarm:2, cast:3, win:4, lose:4};

function cutTailoredRig(source, bake) {
  const root = new T.Group();
  root.name = 'Santa on the watchtower balcony';
  const cloth = new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
  const batches = new Map();
  function joint(name, parent, x, y, z, parentHeight=0) {
    const pivot = new T.Group();
    pivot.name = name;
    pivot.position.set(x,y-parentHeight,z);
    parent.add(pivot);
    batches.set(pivot,{parts:new T.Group(),x,y,z});
    return pivot;
  }
  const body = joint('Coat',root,0,.57,0);
  const head = joint('Head and beard',body,0,2.28,0,.57);
  const arms = [-1,1].map(side=>joint('Sleeve '+side,body,side*.30,2.14,0,.57));
  const legs = [-1,1].map(side=>joint('Boot '+side,root,side*.15,.54,0));
  source.updateMatrixWorld(true);
  for (const piece of [...source.children]) {
    let pivot = body;
    const second = piece.name.endsWith('001') ? 1 : 0;
    if (/sleeve|epaulette|mitten|Turned_ivory_cuff/i.test(piece.name)) pivot=arms[second];
    else if (/trouser|boot|Heavy_toe/i.test(piece.name)) pivot=legs[second];
    else if (/beard|moustache|Ocean|Folded_cap/i.test(piece.name)) pivot=head;
    batches.get(pivot).parts.attach(piece);
  }
  for (const [pivot,{parts,x,y,z}] of batches) {
    const geometry = bake(parts).translate(-x,-y,-z);
    const mesh = new T.Mesh(geometry,cloth);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    pivot.add(mesh);
  }
  const mitten = new T.Object3D();
  mitten.position.set(-.018,-.80,.055);
  arms[0].add(mitten);
  return {root,body,head,arms,legs,mitten};
}

// Draw a stepped string of four-point stars between the casting hand and the bell.
function bellSpell(scene) {
  const outline = new T.Shape();
  outline.moveTo(0,1); outline.lineTo(.20,.22); outline.lineTo(.79,0);
  outline.lineTo(.20,-.22); outline.lineTo(0,-1); outline.lineTo(-.20,-.22);
  outline.lineTo(-.79,0); outline.lineTo(-.20,.22); outline.closePath();
  const stars = new T.InstancedMesh(new T.ShapeGeometry(outline),
    new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false,depthWrite:false}),13);
  stars.name='Bell Burst starlight';
  stars.frustumCulled=false;
  stars.visible=false;
  const trail=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,5),
    new T.MeshBasicMaterial({color:0xffcd69,toneMapped:false,depthWrite:false}),12);
  trail.frustumCulled=false;
  trail.visible=false;
  scene.add(stars,trail);
  const previous=new T.Vector3(),delta=new T.Vector3(),up=new T.Vector3(0,1,0);
  const link=new T.Object3D();
  const stamp = new T.Object3D(), from = new T.Vector3(), to = new T.Vector3();
  const gold=new T.Color(0xffc344),white=new T.Color(0xfff6ca);
  let last=-1;
  function draw(t) {
    const frame=Math.floor(t/.075);
    if (frame===last) return;
    last=frame;
    if(frame>=10){stars.visible=false;trail.visible=false;return;}
    const front=Math.min(1,(frame+1)/3), tail=Math.max(0,(frame-3)/6);
    let count=0,links=0;
    for(let i=0;i<=12;i++){
      const u=i/12;
      if(u<tail || u>front)continue;
      stamp.position.lerpVectors(from,to,u);
      stamp.position.y+=2.7*4*u*(1-u);
      const end=i===0 || i===12;
      const size=end ? (i===12 ? .84 : .56) : .22+.08*((i+frame)%3);
      stamp.scale.setScalar(size);
      stamp.rotation.set(-.20,0,((frame+i)%3-1)*.20);
      stamp.updateMatrix();
      stars.setMatrixAt(count,stamp.matrix);
      stars.setColorAt(count,(i+frame)%3===0 ? white : gold);
      if(count>0){
        delta.subVectors(stamp.position,previous);
        const length=delta.length();
        link.position.copy(previous).lerp(stamp.position,.5);
        link.quaternion.setFromUnitVectors(up,delta.normalize());
        const width=.027+.024*(1-u);
        link.scale.set(width,length*.85,width);
        link.updateMatrix();trail.setMatrixAt(links++,link.matrix);
      }
      previous.copy(stamp.position);
      count++;
    }
    trail.count=links;trail.instanceMatrix.needsUpdate=true;trail.visible=links>0;
    stars.count=count;
    stars.instanceMatrix.needsUpdate=true;
    if(stars.instanceColor)stars.instanceColor.needsUpdate=true;
    stars.visible=count>0;
  }
  return {
    begin(mitten,target){mitten.getWorldPosition(from);to.copy(target);last=-1;draw(0);},
    draw,
    clear(){stars.visible=false;trail.visible=false;last=-1;}
  };
}

export function createWatchtowerSanta(scene,source,bake) {
  const {root,body,head,arms,legs,mitten}=cutTailoredRig(source,bake);
  scene.add(root);
  root.scale.set(.82,.69,.73);
  const spell=bellSpell(scene);
  const target=new T.Vector3();
  let mood,age,walkTime,lastPose,castYaw;

  function pose() {
    const step=Math.floor((mood==='pace'?walkTime:age)/exposure);
    if(step===lastPose)return;
    lastPose=step;
    const beat=step%4;
    body.rotation.set(0,0,0);
    head.rotation.set(0,0,0);
    legs.forEach(leg=>leg.rotation.set(0,0,0));
    arms.forEach(arm=>arm.rotation.set(0,0,0));
    root.position.y=home.y;
    if(mood==='pace'){
      const stride=step%48, forward=stride<24;
      const along=forward?stride:47-stride;
      const travel=along/23-.5;
      root.position.x=home.x+travel;
      root.position.z=home.z+travel;
      const direction=forward?1:-1;
      const contact=[1,0,-1,0][beat];
      root.rotation.y=direction*(along===0||along===23?.20:.79)-.16;
      legs[0].rotation.x=contact*.37;
      legs[1].rotation.x=-contact*.37;
      body.rotation.z=contact*.035;
      head.rotation.set(.18,-direction*.38,contact*.045);
      // On each turn he looks down the bridge and draws a mitten toward his beard.
      const looking=along<4 || along>19;
      head.rotation.x=looking?.31:.17;
      arms[0].rotation.set(looking?-2.63:-.64,0,looking?.33:.17);
      arms[1].rotation.set(-.16+contact*.32,0,.08);
      return;
    }
    root.rotation.y=mood==='cast'?castYaw:-.42;
    if(mood==='good'){
      const lift=step<2?.70:step<7?2.08:1.28;
      body.rotation.z=.045;
      head.rotation.x=step<2?.14:step<5?-.12:.07;
      arms[0].rotation.set(-.62,0,-lift);
      arms[1].rotation.set(-.37,0,.12);
    }else if(mood==='alarm'){
      body.rotation.x=.10;
      head.rotation.set(.20,step<5?-.32:.18,-.09);
      arms[0].rotation.set(-1.54,0,.22);
      arms[1].rotation.set(-.68,0,-.10);
    }else if(mood==='win'){
      const up=[1.92,2.32,2.50,2.16][Math.floor(step/2)%4];
      arms[0].rotation.set(.50,0,-up);
      arms[1].rotation.set(.60,0,up);
      head.rotation.x=-.17;
      root.position.y+=up>2.35?.15:0;
      body.rotation.z=beat<2?.05:-.05;
    }else if(mood==='lose'){
      const slump=step<2?.13:step<5?.27:.44;
      body.rotation.x=slump;
      body.rotation.z=-.10;
      head.rotation.set(slump*.85,-.12,.17);
      arms[0].rotation.set(-.17,0,-.08);
      arms[1].rotation.set(step<2?-.55:-2.64,0,step<2?.12:-.32);
    }else if(mood==='cast'){
      const release=step<6;
      body.rotation.set(release?-.11:.08,release?-.12:.05,.07);
      head.rotation.x=release?-.15:.12;
      arms[0].rotation.set(release?-1.82:-1.06,0,release?-.36:-.20);
      arms[1].rotation.set(step<2?-1.0:step<6?-1.46:-.50,0,.48);
    }
  }

  function reset(){
    mood='pace';age=0;walkTime=1.5;lastPose=-1;
    root.position.copy(home); spell.clear(); pose();
  }
  function react(next){
    if(priority[mood]===4 || (next===mood && age<hold[mood]) || priority[next]<priority[mood])return;
    if(mood==='cast')spell.clear();
    mood=next;age=0;lastPose=-1;pose();
  }
  reset();
  return {
    reset,react,
    cast(x,z){
      if(priority[mood]===4)return;
      target.set(x,.55,z);
      castYaw=Math.atan2(x-root.position.x,z-root.position.z);
      mood='cast';age=0;lastPose=-1;pose();
      spell.begin(mitten,target);
    },
    update(dt){
      age+=dt;
      if(mood==='cast')spell.draw(age);
      if(mood!=='pace' && age>=hold[mood]){mood='pace';age=0;lastPose=-1;}
      if(mood==='pace')walkTime+=dt;
      pose();
    }
  };
}
