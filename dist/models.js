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
// Four held poses per elite, baked once by actor() like the other characters.
function eliteModel(kind, frame) {
  const group = new T.Group();
  const stride = [0,1,0,-1][frame-1];
  const gold = 0xffbb20, light = 0xffed85, navy = 0x163352, teal = 0x13cfce;
  const sides = [-1,1];
  if (kind === 'mimic') {
    const gap = [0,.22,.54,.37][frame-1];
    block(group,'Velvet box',0xcb173a,0,.48,0,1.35,.86,1.13);
    block(group,'Ribbon',gold,0,.48,0,.26,.88,1.15);
    if (gap) {
      block(group,'Mouth',0x401431,0,.91+gap/2,0,1.28,gap,1.08);
      for (let i=-2;i<=2;i++) {
        const y = .91 + (i%2 ? gap-.08 : .08);
        block(group,'Fang',C.cream,i*.22,y,.56,.14,.14,.09,Math.PI/4);
      }
    }
    block(group,'Lid',0xed3456,0,1.09+gap,0,1.48,.36,1.24);
    block(group,'Lid ribbon',gold,0,1.09+gap,0,.27,.38,1.26);
    for (const side of sides) {
      block(group,'Bow',gold,side*.24,1.4+gap,0,.53,.22,.27,side*.38);
      if (!gap) continue;
      block(group,'Eye',light,side*.36,1.1+gap,.63,.25,.1,.06,side*.26);
      limb(group,'Claw',navy,[side*.59,.61,0],[side*.97,.36+gap,.41],.18);
      block(group,'Talon',C.snow,side*.98,.28+gap,.49,.12,.27,.13);
    }
  } else if (kind === 'beast') {
    block(group,'Woolly back',0x7288b4,0,1.08,-.32,1.95,1.42,2.1);
    block(group,'Snow cap',C.snow,0,1.8,-.32,2,.36,2.12);
    block(group,'Ram mask',navy,0,1.19,.84,1.44,1.15,.62);
    block(group,'Broad muzzle',C.ice,0,.89,1.19,1.08,.53,.42);
    for (const side of sides) {
      for (const end of sides) {
        const lift = Math.max(0,side*end*stride)*.22;
        block(group,'Hoof',navy,.68*side,.36+lift,.74*end+stride*side*.26-.22,.51,.72,.6);
      }
      limb(group,'Swept horn',C.gold,[side*.58,1.61,.82],[side*1.28,1.96,.52],.32);
      limb(group,'Horn tip',C.cream,[side*1.26,1.95,.52],[side*1.44,2.41,.75],.22);
      block(group,'Brow',C.snow,side*.4,1.56,1.15,.78,.24,.23,side*.27);
      block(group,'Eye',0xff5b1c,side*.42,1.34,1.17,.27,.14,.09);
      block(group,'Nostril',navy,side*.27,.93,1.41,.16,.13,.08);
      limb(group,'Tusk',C.cream,[side*.58,.63,1.12],[side*.78,1.08,1.54],.17);
    }
  } else {
    const engineer = kind === 'engineer';
    const coat = engineer ? teal : gold;
    block(group,'Coat',coat,0,1,0,.77,.82,.58);
    block(group,'Belt',navy,0,.8,0,.82,.14,.63);
    block(group,'Buckled belt',light,0,.8,.33,.2,.17,.05);
    block(group,'Face',navy,0,1.62,0,.82,.56,.7);
    block(group,'Scarf',engineer ? C.snow : C.red,0,1.34,0,.98,.18,.8);
    block(group,'Headpiece',coat,0,1.98,0,.98,.28,.83);
    for (const side of sides) {
      const swing = stride*side;
      block(group,'Lens',engineer ? teal : light,side*.2,1.66,.36,.19,.15,.07);
      limb(group,'Leg',navy,[side*.2,.7,0],[side*.29,.17,swing*.34],.22);
      block(group,'Boot',coat,side*.29,.14+Math.max(0,swing)*.1,swing*.34+.08,.34,.26,.45);
      limb(group,'Sleeve',coat,[side*.39,1.24,0],[side*.64,.94,-swing*.28],.24);
      block(group,'Glove',navy,side*.64,.94,-swing*.28,.25,.27,.29);
      if (engineer) {
        block(group,'Frost tank',C.ice,side*.45,1.21,-.46,.35,1.17,.42);
        block(group,'Valve',gold,side*.45,1.86,-.46,.23,.15,.26);
      } else {
        limb(group,'Antler',light,[side*.34,2,0],[side*.68,2.39,0],.15);
        block(group,'Antler prong',gold,side*.69,2.48,0,.15,.36,.16);
        block(group,'Pointed ear',gold,side*.54,1.77,0,.45,.18,.22,side*.47);
      }
    }
    if (engineer) {
      block(group,'Helmet brim',gold,0,1.87,.12,1.13,.11,1);
      block(group,'Headlamp',C.snow,0,2.04,.44,.24,.23,.1);
      limb(group,'Wrench',navy,[.61,.74,0],[.96,1.68,.2],.15);
      for (const side of sides) block(group,'Wrench jaw',C.ice,.97+.15*side,1.76,.21,.16,.4,.22,side*-.4);
    } else block(group,'Crown',light,0,2.19,0,.32,.32,.3,Math.PI/4);
  }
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
