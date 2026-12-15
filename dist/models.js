import { poseSequence } from './enemy-motion.js';
import * as T from './vendor/three.module.js';
const geo=new T.BoxGeometry(1,1,1),materials=new Map();
const C={green:0x23533d,red:0xb83e32,cream:0xf5e4c1,skin:0xccaa80,ice:0x8ec9dc,snow:0xe7f4f0,dark:0x193137,wood:0x674335,gold:0xd7aa55};
function block(g,n,c,x,y,z,w,h,d,rz=0){let material=materials.get(c);if(!material){material=new T.MeshStandardMaterial({color:c,roughness:.92});materials.set(c,material)}const m=new T.Mesh(geo,material);m.name=n;m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.z=rz;m.castShadow=true;m.receiveShadow=true;g.add(m);return m}
function limb(g,n,c,a,b,width=.1,depth=width){const mid=new T.Vector3(...a).add(new T.Vector3(...b)).multiplyScalar(.5);const delta=new T.Vector3(...b).sub(new T.Vector3(...a));const m=block(g,n,c,mid.x,mid.y,mid.z,width,delta.length(),depth);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return m}
function snowGun(g, tier=1) {
  const metal=0x3d5558, brass=0xe6b86e, walnut=0x965841;
  block(g,'Polished stock',walnut,.35,1.28,-.02,.18,.20,.47);
  block(g,'Butt plate',C.dark,.35,1.27,-.26,.20,.22,.055);
  block(g,'Painted receiver',tier<3?C.green:C.ice,.35,1.32,.34,.23,.23,.43);
  block(g,'Brass stripe',brass,.35,1.39,.35,.245,.045,.44);
  block(g,'Fore-end',walnut,.35,1.28,.66,.16,.13,.32);
  block(g,'Barrel',metal,.35,1.39,.86,.12,.12,.65);
  block(g,'Muzzle band',brass,.35,1.39,1.16,.16,.16,.09);
  block(g,'Grip',walnut,.35,1.16,.24,.115,.20,.13);
  if(tier>=2) block(g,'Frost cartridge',C.ice,.35,1.13,.42,.17,.21,.19);
  if(tier>=3) block(g,'Upper barrel',metal,.35,1.51,.86,.11,.095,.62);
}
function human(kind,tier=1){const g=new T.Group();g.name=kind;const santa=kind==='santa',loader=kind==='loader';const coat=santa||loader?C.red:C.green;const torsoW=santa?.53:.36;block(g,'Torso',coat,0,1.52,0,torsoW,.7,.26);block(g,'Blank cuboid face',C.skin,0,2.1,0,.29,.34,.25);block(g,'Neck',C.skin,0,1.88,0,.11,.13,.1);block(g,'Belt',C.dark,0,1.22,.01,torsoW+.02,.09,.29);block(g,'Buckle',C.gold,0,1.22,.17,.11,.1,.03);
for(const side of [-1,1]){const x=side*.13;limb(g,'Trouser upper',C.green,[x,1.17,0],[x,.68,.02],.12,.13);limb(g,'Lower leg',C.green,[x,.68,.02],[x,.13,.04],.1,.11);block(g,'Boot',C.dark,x,.06,.1,.16,.12,.32);if(!santa)for(let j=0;j<3;j++)block(g,'Striped sock',j%2?C.red:C.cream,x,.2+j*.09,.04,.105,.085,.115);limb(g,'Upper sleeve',coat,[side*(torsoW/2+.05),1.81,0],[side*.35,1.45,.04],.12,.14);limb(g,'Forearm',coat,[side*.35,1.45,.04],[side*.28,1.27,.34],.1,.12);block(g,'Mitten',C.cream,side*.28,1.25,.35,.13,.12,.14)}
block(g,'Hat brim',C.cream,0,2.29,0,.37,.09,.31);block(g,'Hat crown',coat,-.03,2.43,0,.26,.22,.25,.18);block(g,'Bent hat tip',coat,-.16,2.5,0,.13,.2,.18,.65);block(g,'Hat bell',C.gold,-.23,2.46,0,.09,.09,.09);
if(santa){
  // Lift one mitten above the rail. Keep the sleeve and forearm on the same pivot.
  const shoulder=new T.Group();
  shoulder.position.set(-.31,1.81,0);
  g.add(shoulder);
  for(const part of [...g.children]) {
    if(part.position.x<0 && ['Upper sleeve','Forearm','Mitten'].includes(part.name)) {
      shoulder.attach(part);
    }
  }
  shoulder.rotation.z=-2.35;
  block(g,'Fur collar',C.cream,0,1.83,.04,.53,.13,.33);
  block(g,'Hat pompom',C.snow,-.27,2.43,0,.16,.16,.16);
  block(g,'Long coat',C.red,0,1.02,0,.52,.5,.3);block(g,'Coat hem',C.cream,0,.78,.01,.55,.09,.32);block(g,'Block beard',C.cream,0,1.94,.2,.3,.22,.12);block(g,'Beard tip',C.cream,0,1.79,.2,.16,.16,.11);for(let y=1.4;y<1.8;y+=.16)block(g,'Coat buttons',C.gold,0,y,.15,.045,.045,.03)}else{snowGun(g,tier);if(loader){block(g,'Scarf',C.red,0,1.86,.01,.44,.12,.34);block(g,'Scarf tail',C.red,-.11,1.58,.18,.13,.43,.05);block(g,'Snow pack',C.wood,0,1.48,-.3,.48,.61,.31);for(let j=0;j<4;j++)block(g,'Pack snow',C.snow,(j%2-.5)*.19,1.84+Math.floor(j/2)*.1,-.3,.18,.18,.18)}}return g}
function creature(kind){const g=new T.Group();g.name=kind;const boss=kind==='boss',imp=kind==='imp';const s=boss?1.8:imp?.65:1;block(g,'Ice core',C.ice,0,1.35,0,.42,.62,.3);block(g,'Snow mantle',C.snow,0,1.62,0,.63,.28,.38);block(g,'Blank ice head',C.snow,0,1.99,0,.31,.32,.29);block(g,'Dark face slit',C.dark,0,1.99,.153,.18,.045,.015);for(const k of [-1,1]){limb(g,'Long ice thigh',C.ice,[k*.15,1.08,0],[k*.22,.65,0],.13);limb(g,'Ice shin',C.ice,[k*.22,.65,0],[k*.27,.12,.16],.1);block(g,'Ice foot',C.snow,k*.27,.07,.2,.23,.14,.34);limb(g,'Upper arm',C.snow,[k*.38,1.67,0],[k*.51,1.2,.07],.17);limb(g,'Long forearm',C.ice,[k*.51,1.2,.07],[k*.62,.83,.25],.12);for(let j=0;j<3;j++)limb(g,'Ice claw',C.ice,[k*.62+(j-1)*.08,.83,.25],[k*.65+(j-1)*.1,.63,.35],.045);limb(g,'Antler',C.ice,[k*.13,2.13,0],[k*.25,2.5,0],.075);if(boss){limb(g,'Antler branch',C.ice,[k*.23,2.4,0],[k*.45,2.55,0],.07);limb(g,'Antler prong',C.ice,[k*.45,2.55,0],[k*.45,2.75,0],.06)}}if(kind==='shield'){block(g,'Ice shield',C.ice,-.53,1.16,.48,.55,.97,.14);block(g,'Shield cross',C.snow,-.53,1.16,.56,.33,.08,.02);block(g,'Shield stem',C.snow,-.53,1.16,.56,.08,.35,.02)}g.scale.setScalar(s);return g}
function parcelLobber() {
  const g = new T.Group();
  for (const side of [-1, 1]) {
    block(g,'Track',C.dark,side*.84,.34,0,.48,.62,2.55);
    for (let z=-1; z<=1; z+=.5) block(g,'Tread',C.wood,side*.85,.19,z,.52,.24,.17);
    block(g,'Snow fender',C.snow,side*.84,.72,0,.55,.15,2.6);
  }
  block(g,'Hull',C.green,0,.85,0,1.65,.6,2.14);
  block(g,'Cab',C.red,0,1.43,-.68,1.18,.76,.88);
  block(g,'Windscreen',C.ice,0,1.5,-.22,.92,.38,.06);
  block(g,'Cab roof',C.snow,0,1.88,-.68,1.31,.17,1.01);
  const chute=block(g,'Parcel chute',C.gold,0,1.56,.48,.86,.66,1.55);
  chute.rotation.x=-.62;
  block(g,'Wrapped load',0xef8035,0,2.01,.98,.58,.58,.58);
  block(g,'Ribbon',C.cream,0,2.02,.98,.15,.60,.60);
  return g;
}
function rimeCaptain() {
  const g = new T.Group();
  block(g,'Carapace',C.ice,0,1.32,0,1.86,.92,1.1);
  block(g,'Snow cap',C.snow,0,1.84,0,1.65,.26,1.06);
  block(g,'Scarf',C.red,0,1.18,.61,1.82,.29,.22);
  block(g,'Face slit',C.dark,0,1.55,.57,.94,.12,.08);
  block(g,'Crown',C.gold,0,2.06,0,.92,.24,.62);
  for (const x of [-.38,0,.38]) block(g,'Crown point',C.gold,x,2.28,0,.16,.33,.5);
  for (const side of [-1,1]) {
    for (const z of [-.4,.4]) limb(g,'Walking leg',C.ice,[side*.65,1.05,z],[side*1.17,.14,z+.16],.22);
    limb(g,'Pincer arm',C.ice,[side*.84,1.4,0],[side*1.55,1.62,.21],.33);
    block(g,'Claw',C.snow,side*1.63,1.82,.33,.68,.42,.52);
    for (const dx of [-.23,.23]) block(g,'Pincer tooth',C.ice,side*1.63+dx,2.12,.4,.18,.42,.45);
  }
  return g;
}
function tree(g,x,z,s=1){block(g,'Pine trunk',C.wood,x,.4*s,z,.22*s,.8*s,.22*s);for(let j=0;j<4;j++){const w=(1.5-j*.3)*s;block(g,'Pine tier',C.green,x,(.7+j*.37)*s,z,w,.4*s,w);block(g,'Snow cap',C.snow,x,(.92+j*.37)*s,z,w,.09*s,w)}}
function roof(g,x,y,z,w,d){for(let k of [-1,1]){block(g,'Sloped roof',C.red,x+k*w/4,y,z,w*.57,.18,d,k*-.4);block(g,'Roof snow',C.snow,x+k*w/4,y+.12,z,w*.57,.1,d,k*-.4)}}
function watchtower(g) {
  const timber=0x794e34, trim=0x523324, amber=0xffc268;
  for(const x of [-1,1]) for(const z of [-1,1]) {
    block(g,'Stone footing',0x868796,x,.18,z,.58,.42,.57);
    block(g,'Tower post',timber,x,2,z,.24,3.8,.24);
  }
  for(const z of [-1,1]) {
    for(const side of [-1,1]) {
      limb(g,'Cross brace',timber,[side,.36,z],[-side,2.13,z],.15);
      limb(g,'Upper brace',timber,[side,2.23,z],[-side,3.76,z],.15);
      limb(g,'Side brace',trim,[side,.36,z],[side,2.13,-z],.14);
    }
    block(g,'Tie beam',trim,0,2.15,z,2.28,.22,.26);
  }
  block(g,'Lookout deck',timber,0,3.85,0,3.5,.28,3.15);
  block(g,'Cabin',trim,.03,4.61,-.39,2.25,1.38,1.83);
  for(const x of [-.72,0,.72]) {
    block(g,'Lit window',amber,x,4.72,.54,.56,.71,.06);
    block(g,'Window bar',timber,x,4.72,.59,.045,.74,.055);
    block(g,'Window rail',timber,x,4.72,.59,.62,.05,.055);
  }
  for(const x of [-1.14,1.14]) for(const z of [-.84,-.05]) block(g,'Lit side window',amber,x,4.72,z,.05,.72,.54);
  roof(g,.03,5.54,-.39,2.96,2.52);
  for(const x of [-1.55,-.78,0,.78,1.55]) block(g,'Balcony post',trim,x,4.18,1.4,.11,.7,.11);
  block(g,'Balcony rail',timber,0,4.48,1.4,3.34,.12,.13);
  block(g,'Snow ledge',C.snow,0,4.57,1.4,3.38,.065,.15);
  block(g,'Winter standard',C.red,-.58,2.99,1.13,.91,1.4,.07);
  for(const angle of [0,Math.PI/3,-Math.PI/3]) block(g,'Stitched star',C.cream,-.58,3.03,1.18,.055,.66,.035,angle);
  for(let i=0;i<6;i++) block(g,'Stair tread',i%2?timber:trim,-.61,.07+i*.12,2.64-i*.28,.82,.14,.31);
  for(let i=0;i<9;i++) {
    const y=3.73-i*.22,x=1.45+i*.16,z=.27+i*.18;
    block(g,'Parcel slide',C.red,x,y,z,.95,.16,.38);
    for(const k of [-1,1]) block(g,'Chute rim',C.cream,x+k*.46,y+.09,z,.07,.13,.39);
  }
  for(const [x,z,h] of [[1.95,2.08,.5],[2.55,2.25,.74],[2.27,2.77,.39]]) {
    block(g,'Parcel',C.red,x,h/2,z,.49,h,.48);block(g,'Ribbon',C.gold,x,h/2,z,.08,h+.02,.5);
  }
  block(g,'Flagstaff',trim,0,6.04,-.34,.07,1.25,.07);
  block(g,'Pennant',C.red,.27,6.47,-.34,.54,.26,.06);
}
function world(kind){const g=new T.Group();g.name=kind;block(g,'Snow island',C.snow,0,-.2,0,7,.4,kind==='bridge'?12:7);if(kind==='bridge'){block(g,'Bridge foundation',C.wood,0,.03,0,4.7,.3,11);block(g,'Packed snow track',C.snow,0,.22,0,4.6,.08,11);for(let x of [-2.2,2.2]){block(g,'Timber rail',C.wood,x,.65,0,.14,.15,11);for(let z=-5;z<=5;z+=1.5){block(g,'Post',C.wood,x,.5,z,.2,1,.2);block(g,'Lantern',C.gold,x,1.1,z,.24,.25,.24)}}for(let k of [-1,1]){const x=k*1.6;for(let off of [-.45,.45])block(g,'Gate upright',k<0?C.green:C.gold,x+off,1.1,-1,.12,1.9,.15);block(g,'Gate header',k<0?C.green:C.gold,x,1.95,-1,1.1,.35,.15)}for(let i=0;i<16;i++){const c=creature('imp');c.scale.multiplyScalar(.45);c.position.set((i%4-1.5)*.5,.24,-2-Math.floor(i/4)*.7);g.add(c)}tree(g,-3,3,.65);tree(g,3,-3,.75)}else if(kind==='tower'){watchtower(g);}else{block(g,'Workshop',C.wood,0,1.6,0,4,3.2,2.5);block(g,'Green door',C.green,0,1.05,1.27,1.6,2.1,.09);for(let x of [-1.4,1.4]){block(g,'Window',C.gold,x,1.9,1.28,.7,.8,.07);block(g,'Cream lintel',C.cream,x,2.36,1.3,.85,.12,.15)}roof(g,0,3.45,0,4.8,3.4);block(g,'Chimney',C.wood,1.2,3.8,-.3,.5,1.5,.6);tree(g,-2.8,1,.9);tree(g,2.9,-1,1.2)}return g}
export const assets=[['foreman','Elf foreman','Ground crew · snowball launcher'],['loader','Snow loader','Ground crew · supply backpack'],['santa','Santa commander','Tower support · planned co-op'],['imp','Snow imp','Center-column swarm'],['shield','Ice shield brute','Armored advance · seven shield hits'],['boss','Abominable Snowboss','Final wave silhouette'],['bridge','Dispatch bridge','Center horde · side upgrade lanes'],['tower','Santa’s tower','Gift chute · support platform'],['workshop','Workshop gate','The place you’re protecting']];
// The elite wardrobe uses the same ice, snow, brass and scarf colors as the
// packed Brute, Captain and Lobber. Each held pose is baked into one mesh.
const ice = {
  night:0x162a32, deep:0x385871, blue:0x6895b2, sky:0x88aec2, light:0xa3ccde,
  snow:0xfff8f1, drift:0xe1e8f6, brass:0xbd8745, gold:0xeac06a, glint:0xffdb88,
  bronze:0x855c38, ruby:0xb52a3d, red:0xc93d4b, wine:0x7c1c32, amber:0xffb62a
};
const sides = [-1,1];

// Two rectangular courses give a tapered solid with a pitched top. Keep the
// faces flat so the edges catch a single band of light as the character turns.
function slab(group,name,color,x,y,z,w,h,d,top=1,pitch=0,lean=0) {
  const part=block(group,name,color,x,y,z,w,h,d);
  const shape=geo.clone();
  const pos=shape.attributes.position;
  for(let i=0;i<pos.count;i++){
    if(pos.getY(i)<0) continue;
    pos.setXYZ(i,pos.getX(i)*top,.5+pos.getX(i)*pitch,pos.getZ(i)*top+lean);
  }
  shape.computeVertexNormals();
  part.geometry=shape;
  return part;
}

// Interlocking ice plates share a broad base and an off-center ridge.
function plate(group,name,color,x,y,z,w,h,d,peak=.55) {
  const mesh=block(group,name,color,x,y,z,w,h,d);
  const corners=[[-.5,0,-.31],[-.31,0,-.5],[.31,0,-.5],[.5,0,-.31],
    [.5,0,.31],[.31,0,.5],[-.31,0,.5],[-.5,0,.31]];
  const faces=[];
  const top=([u,,v])=>[u*.87,peak,v*.87];
  for(const [i,a] of corners.entries()){
    const b=corners[(i+1)%corners.length];
    faces.push(...a,...top(b),...b,...a,...top(a),...top(b));
    faces.push(...top(a),.08,1,-.095,...top(b),...a,...b,0,0,0);
  }
  mesh.geometry=new T.BufferGeometry();
  mesh.geometry.setAttribute('position',new T.Float32BufferAttribute(faces,3));
  mesh.geometry.computeVertexNormals();
  return mesh;
}

function badge(group,x,y,z,size,color=ice.gold) {
  const jewel=block(group,'Raised diamond',color,x,y,z,size,size,size);
  jewel.geometry=new T.OctahedronGeometry(1);
  jewel.scale.set(size*.78,size,size*.44);
}

// Reuse the Snow Imp's actual walk, including the head lead, split toes,
// square antlers and three hooked fingers. Only the elite copy gets gilded.
function goldenImp(group,frame) {
  const base=poseSequence('imp').poses[frame-1].geometry;
  const body=base.clone();
  const {position,color}=body.attributes;
  const face=new T.Box3();
  const gilding=new Map([
    [0x829eb0,ice.brass],[0x4d6370,ice.bronze],[0x587080,0x9c652f],
    [0x86b6c8,ice.glint],[0x91b7ca,ice.gold],[0xacc1d0,0xf0c67a],
    [0x819ca8,ice.brass],[0xb9b5b2,ice.bronze],[0xe4d6c4,0xffdf93]
  ]);
  const point=new T.Vector3(),tint=new T.Color();
  for(let i=0;i<position.count;i++){
    const swatch=tint.fromBufferAttribute(color,i).getHex();
    if(swatch===0xe4d6c4)face.expandByPoint(point.fromBufferAttribute(position,i));
    if(!gilding.has(swatch))continue;
    tint.setHex(gilding.get(swatch));
    color.setXYZ(i,tint.r,tint.g,tint.b);
  }
  group.add(new T.Mesh(body,new T.MeshStandardMaterial({vertexColors:true})));
  const {x,y,z}=face.getCenter(point);
  const collar=y-.136;
  block(group,'Folded scarf',ice.wine,x,collar-.036,z-.076,.403,.095,.36);
  block(group,'Scarf roll',ice.red,x,collar+.015,z-.062,.39,.077,.37,-.055);
  block(group,'Knot',ice.ruby,x-.144,collar-.036,z+.111,.124,.125,.087,.12);
  const swing=Math.sin((frame-1)*Math.PI/4)*.055;
  limb(group,'Trailing scarf',ice.ruby,[x-.15,collar-.046,z+.098],[x-.234+swing,collar-.292,z+.063],.108,.057);
  block(group,'Woven stripe',ice.glint,x-.234+swing,collar-.283,z+.068,.109,.034,.064);
  for (const dx of [-.034,0,.034])block(group,'Fringe',ice.wine,x-.234+swing+dx,collar-.326,z+.068,.024,.068,.046);
  block(group,'Circlet',ice.brass,x,y+.11,z-.035,.287,.051,.215);
  badge(group,x,y+.13,z+.085,.058,ice.glint);
  group.scale.setScalar(1.63);
}

function giftMimic(group,frame) {
  const opening=[0,.16,.48,.285][frame-1];
  const lid=new T.Group();
  lid.position.set(0,.914,-.57);
  lid.rotation.x=-opening;
  group.add(lid);
  block(group,'Parcel base',ice.wine,0,.47,0,1.41,.85,1.18);
  block(group,'Wrapped sides',ice.ruby,0,.47,0,1.422,.73,1.19);
  block(group,'Front ribbon',ice.gold,0,.477,0,.205,.85,1.212);
  block(group,'Side ribbon',ice.brass,0,.47,0,1.447,.843,.205);
  block(group,'Lower lip',ice.wine,0,.885,0,1.44,.095,1.206);
  block(lid,'Lid shadow',ice.wine,0,.054,.57,1.555,.103,1.313);
  block(lid,'Velvet lid',ice.red,0,.219,.57,1.55,.271,1.31);
  block(lid,'Ribbon across lid',ice.gold,0,.191,.57,.221,.36,1.333);
  block(lid,'Ribbon over ends',ice.brass,0,.189,.57,1.571,.356,.214);
  for(const side of sides){
    // Leave the loop centers open against the snow.
    const foot=[side*.066,.407,.57],corner=[side*.43,.424,.57],tip=[side*.375,.685,.57];
    limb(lid,'Ribbon fold',ice.brass,foot,corner,.072,.176);
    limb(lid,'Ribbon return',ice.gold,corner,tip,.078,.178);
    limb(lid,'Ribbon loop',ice.glint,tip,foot,.079,.17);
    slab(lid,'Frosted lid corner',ice.drift,side*.59,.36,.95,.372,.064,.522,.81,side*.65);
    block(lid,'Hanging snow',ice.drift,side*.655,.328,1.227,.172,.113,.06);
    block(group,'Wrapped seam',ice.wine,side*.656,.456,.598,.073,.767,.021);
    block(group,'Gold edging',ice.brass,side*.098,.46,.61,.024,.81,.024);
    block(group,'Corner guard',ice.brass,side*.647,.116,.561,.169,.143,.116);
    badge(group,side*.647,.121,.631,.047,ice.glint);
    if(!opening)continue;
    block(lid,'Eye socket',ice.night,side*.397,.19,1.236,.44,.188,.048,side*.16);
    block(lid,'Amber eye',ice.amber,side*.388,.18,1.266,.264,.092,.031,side*.16);
    const elbow=[side*.995,.51+opening*.44,.06];
    const palm=[side*1.06,.39+opening*.52,.45];
    limb(group,'Arm',ice.deep,[side*.645,.644,0],elbow,.182);
    limb(group,'Ice gauntlet',ice.blue,elbow,palm,.196);
    block(group,'Claw joint',ice.sky,...palm,.235,.157,.235);
    for(const dx of [-.059,.066]){
      const knuckle=[palm[0]+dx,palm[1]-.034,.528];
      const bend=[palm[0]+dx+side*.034,palm[1]-.111,.686];
      limb(group,'Crook',ice.light,knuckle,bend,.079);
      limb(group,'Hook',ice.drift,bend,[palm[0]+dx,palm[1]-.266,.687],.058);
    }
  }
  block(lid,'Bow knot',ice.gold,0,.449,.57,.219,.17,.253);
  badge(group,0,.469,.635,.112,ice.brass);
  badge(group,0,.472,.667,.066,ice.glint);
  if(!opening)return;
  slab(group,'Jaw shadow',0x301d31,0,.88+opening*.52,-.015,1.359,opening*1.16,1.07,.965,0,-.065);
  for(let i=-2;i<=2;i++){
    const tooth=slab(lid,'Upper icicle',ice.snow,i*.265,-.061,1.147,.157,Math.abs(i)===2?.244:.175,.138,.09);
    tooth.rotation.z=Math.PI;
  }
  for(let i=-1.5;i<=1.5;i++)slab(group,'Lower icicle',ice.drift,i*.265,.962,.569,.14,.152,.122,.116);
}

function iceEngineer(group,stride) {
  const enamel=0x237279,shade=0x154450,bright=0x42979a;
  slab(group,'Fitted parka',enamel,0,1.007,0,.832,.735,.6,.844);
  slab(group,'Flared hem',shade,0,.671,0,.944,.267,.691,.847);
  block(group,'Snow trim',ice.drift,0,.555,0,.963,.093,.71);
  block(group,'Leather belt',ice.night,0,.805,0,.888,.147,.675);
  block(group,'Buckle',ice.gold,0,.808,.356,.25,.202,.062);
  block(group,'Buckle inset',ice.bronze,0,.808,.391,.137,.099,.022);
  block(group,'Visor',ice.night,0,1.598,.031,.781,.517,.682);
  block(group,'Gorget',ice.deep,0,1.335,.031,.925,.181,.753);
  block(group,'Wool collar',ice.drift,0,1.369,.037,.93,.147,.774);
  slab(group,'Enamel helmet',enamel,0,1.954,.016,1.003,.332,.824,.755);
  block(group,'Helmet trim',ice.brass,0,1.841,.045,1.053,.127,.91);
  block(group,'Overhanging brim',shade,0,1.791,.079,1.158,.085,1.047);
  plate(group,'Snow crown',ice.drift,-.024,2.072,-.018,.919,.216,.769,.343);
  plate(group,'Snow ridge',ice.snow,-.174,2.142,.066,.476,.169,.485,.192);
  block(group,'Lamp casing',ice.bronze,0,1.956,.47,.318,.299,.207);
  block(group,'Lamp rim',ice.gold,0,1.96,.574,.279,.246,.055);
  block(group,'Lamp lens',ice.snow,0,1.963,.607,.173,.159,.021);
  for(const side of sides){
    const swing=side*stride;
    const lift=Math.max(0,swing)*.135;
    const ankle=[side*.245,.182+lift,swing*.249];
    limb(group,'Trouser leg',ice.deep,[side*.186,.65,0],ankle,.245);
    block(group,'Boot cuff',ice.brass,ankle[0],ankle[1]+.086,ankle[2],.327,.09,.344);
    block(group,'Boot',shade,ankle[0],.145+lift,ankle[2]+.068,.373,.232,.483);
    block(group,'Sole',ice.night,ankle[0],.051+lift,ankle[2]+.075,.39,.102,.513);
    block(group,'Pack strap',ice.bronze,side*.226,1.104,.302,.098,.417,.079,-side*.155);
    block(group,'Strap keeper',ice.gold,side*.22,1.061,.348,.127,.074,.031);
    block(group,'Frost tank',ice.sky,side*.483,1.346,-.437,.365,1.167,.415);
    for(const h of [.882,1.792])block(group,'Tank hoop',shade,side*.483,h,-.437,.411,.147,.45);
    block(group,'Valve neck',ice.brass,side*.483,1.98,-.437,.185,.178,.215);
    block(group,'Valve key',ice.gold,side*.483,2.078,-.437,.308,.063,.127);
    block(group,'Goggle rim',ice.brass,side*.205,1.603,.381,.303,.23,.093);
    block(group,'Helmet rivet',ice.gold,side*.388,1.843,.509,.062,.061,.056);
    block(group,'Ear guard',shade,side*.407,1.608,.007,.107,.279,.348);
    block(group,'Hinge',ice.brass,side*.467,1.611,.01,.052,.132,.138);
    block(group,'Goggle glass',shade,side*.205,1.603,.435,.241,.18,.036);
    block(group,'Amber slit',ice.amber,side*.205,1.599,.459,.174,.111,.027);
    const hand=[side*.662,.879+(side>0?.103:0),.212-swing*.209];
    limb(group,'Sleeve',enamel,[side*.39,1.238,0],hand,.276);
    slab(group,'Shoulder',bright,side*.479,1.197,0,.322,.249,.495,.92,-side*.279);
    slab(group,'Frosted shoulder',ice.drift,side*.509,1.315,0,.329,.096,.503,.82,-side*.643);
    block(group,'Belt pouch',ice.bronze,side*.394,.759,.236,.174,.243,.249);
    block(group,'Wool cuff',ice.drift,hand[0],hand[1]+.128,hand[2]*.71,.317,.139,.311);
    block(group,'Glove',ice.night,...hand,.285,.252,.323);
    if(side<0)continue;
    const tool=new T.Group();group.add(tool);
    tool.position.set(hand[0],hand[1],hand[2]+.06);
    tool.rotation.z=-.347-.084*stride;
    block(tool,'Spanner handle',ice.deep,0,.22,0,.14,1.085,.152);
    block(tool,'Brass grip',ice.gold,0,.231,0,.172,.147,.183);
    block(tool,'Spanner head',ice.blue,0,.785,0,.491,.237,.207);
    for(const prong of sides)block(tool,'Open jaw',ice.light,prong*.192,.962,0,.132,.282,.208,-prong*.15);
  }
}

function avalancheBeast(group,stride) {
  slab(group,'Heavy haunches',ice.deep,0,1.041,-.384,1.812,1.236,2.012,1.1);
  slab(group,'Ice mantle',ice.blue,0,1.514,-.37,2.046,.532,2.137,.914);
  plate(group,'Sloping back',ice.drift,0,1.716,-.511,2.08,.453,1.964,.37);
  plate(group,'Crusted drift',ice.snow,-.16,1.904,-.279,1.18,.342,1.225,.28);
  plate(group,'Rear drift',ice.snow,.23,1.873,-.941,1.32,.256,.991,.33);
  block(group,'Recessed mask',ice.night,0,1.208,.865,1.494,.902,.661);
  slab(group,'Heavy jaw',ice.deep,0,.734,1.159,1.068,.446,.721,1.106);
  slab(group,'Muzzle',ice.sky,0,.961,1.311,1.063,.409,.575,.882);
  block(group,'Nose',ice.deep,0,1.026,1.597,.836,.225,.129);
  slab(group,'Forehead plate',ice.blue,0,1.673,.868,1.642,.42,.908,.869);
  plate(group,'Snowy brow',ice.drift,0,1.846,.872,1.661,.368,1.072,.29);
  plate(group,'Central crest',ice.snow,0,2.011,.883,.867,.286,.782,.28);
  badge(group,0,1.655,1.371,.176);
  for(const side of sides){
    for(const end of sides){
      const step=side*end*stride;
      const lift=Math.max(0,step)*.19;
      const z=.719*end-.271+side*stride*.251;
      const x=.677*side;
      limb(group,'Bent leg',ice.blue,[x,1.034,.741*end-.271],[x,.306+lift,z],.409,.449);
      slab(group,'Hoof',ice.night,x,.177+lift,z,.551,.354,.695,.813);
      block(group,'Fetlock ring',ice.brass,x,.383+lift,z,.499,.112,.581);
      slab(group,'Ice greave',ice.sky,x,.568+lift,z,.521,.283,.594,.823,side*.37);
      block(group,'Cleft hoof',ice.deep,x,.139+lift,z+.329,.046,.27,.057);
    }
    slab(group,'Shoulder plate',ice.sky,side*.928,1.275,.231,.552,.714,.947,.877,-side*.36);
    block(group,'Chest strap',ice.bronze,side*.899,1.362,.721,.371,.781,.125,-side*.177);
    badge(group,side*.894,1.327,.805,.114);
    plate(group,'Shoulder drift',ice.drift,side*.948,1.516,.219,.745,.393,1.036,.36);
    plate(group,'Haunch',ice.blue,side*.768,.664,-.969,.746,1.144,1.02,.713);
    plate(group,'Rump drift',ice.drift,side*.827,1.55,-.949,.707,.37,1.041,.52);
    block(group,'Harness',ice.bronze,side*1.015,1.297,-.358,.071,.914,.198);
    block(group,'Harness keeper',ice.gold,side*1.065,1.339,-.359,.063,.214,.272);
    badge(group,side*.846,1.799,1.003,.087);
    block(group,'Nostril',ice.night,side*.232,1.03,1.668,.151,.115,.031);
    block(group,'Eye',ice.amber,side*.461,1.322,1.209,.241,.132,.067);
    slab(group,'Overhanging brow',ice.drift,side*.432,1.541,1.279,.797,.201,.248,1.08,side*.412).rotation.z=side*.21;
    slab(group,'Cheek',ice.blue,side*.662,1.028,1.082,.324,.522,.442,1.193,side*.366);
    const tooth=slab(group,'Tusk',ice.snow,side*.713,.887,1.469,.224,.57,.231,.187,0,.69);
    tooth.rotation.z=-side*.31;
    // Squared crook, raised brass ferrule and a clear gap inside the horn.
    const horn=new T.Group();group.add(horn);
    horn.position.set(side*.717,1.717,.847);
    limb(horn,'Horn root',ice.bronze,[0,0,0],[side*.39,.231,-.098],.371);
    limb(horn,'Horn band',ice.gold,[side*.19,.109,-.045],[side*.321,.191,-.082],.421);
    limb(horn,'Ivory sweep',ice.glint,[side*.31,.194,-.081],[side*.745,.38,-.138],.31);
    limb(horn,'Horn turn',ice.drift,[side*.717,.277,-.138],[side*.746,.714,.026],.267);
    limb(horn,'Horn tip',ice.snow,[side*.812,.659,.013],[side*.506,.861,.163],.176);
  }
}

function eliteModel(kind,frame){
  const group=new T.Group();
  const stride=[0,1,0,-1][frame-1];
  if(kind==='golden')goldenImp(group,frame);
  if(kind==='mimic')giftMimic(group,frame);
  if(kind==='engineer')iceEngineer(group,stride);
  if(kind==='beast')avalancheBeast(group,stride);
  return group;
}

export function buildModel(id,tier=1){
  if (['golden','mimic','engineer','beast'].includes(id)) return eliteModel(id,tier);
  if(id==='lobber')return parcelLobber();
  if(id==='captain')return rimeCaptain();
  if(['foreman','loader','santa'].includes(id))return human(id,tier);
  if(['imp','shield','unshielded','boss'].includes(id))return creature(id);
  return world(id);
}
