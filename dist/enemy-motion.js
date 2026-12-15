// Each pair is an approved Blender frame and its exposure in 24ths of a second.
// The renderer selects a complete silhouette and holds it until the next exposure.
const walk = [1,4,7,10,13,16,19,22].map(frame=>[frame,3]);
export const exposures = {
  imp: walk,
  shield: walk,
  shieldlessWalk:walk, bossWalk:walk, captainWalk:walk,
  shieldless: [[21,3],[25,3],[29,4],[34,4],[40,4],[47,4],[53,5],[59,5]],
  captain: [[1,4],[8,4],[13,4],[17,5],[21,3],[24,4],[29,4],[34,5],[40,4],[45,4],[48,5],[53,3],[57,4],[61,4],[65,4],[70,4]],
  lobber: [[1,4],[8,4],[12,4],[15,4],[17,3],[21,4],[24,3],[28,4],[34,4],[38,5]],
  boss: [[1,5],[8,4],[13,4],[18,4],[22,6],[26,3],[28,3],[32,5],[35,4],[41,5],[47,4],[53,4],[60,4],[65,6]],
  pincer: walk,
  moth: [[1,4],[7,3],[10,3],[13,4],[16,3],[18,3],[23,4],[27,4],[31,3],[35,4],[40,4],[45,4]],
  ace: [[1,3],[6,3],[9,4],[13,3],[16,4],[20,3],[22,3],[25,4],[29,4],[34,3],[38,4],[42,3],[46,4],[51,3],[55,4],[60,3],[64,3]],
  courier: [[1,4],[5,3],[9,4],[13,3],[17,3],[20,3],[23,3],[26,3],[28,4],[32,3],[36,4],[40,3],[45,3],[48,3],[51,3],[53,4],[58,3],[62,4],[65,3],[70,4],[75,3],[78,4]]
};

const clips = new Map();
const distancePoses = new WeakMap();
export function registerDistancePoses(scene) {
  for (const kind of ['imp', 'shield', 'shieldless', 'shieldlessWalk']) {
    const poses = clips.get(kind).poses;
    for (const [i, [frame]] of exposures[kind].entries()) {
      const name = kind + '_' + frame;
      const middle = scene.getObjectByName(name + '_lod1')?.geometry;
      const far = scene.getObjectByName(name + '_lod2')?.geometry;
      if (middle && far) distancePoses.set(poses[i].geometry, {middle, far});
    }
  }
}

export function registerEnemyMotion(scene) {
  for (const [kind, sequence] of Object.entries(exposures)) {
    let end = 0;
    const poses = sequence.map(([frame, hold]) => {
      const mesh = scene.getObjectByName(kind+'_'+frame);
      if (!mesh?.geometry.hasAttribute('color')) throw Error('Missing enemy pose '+kind+' '+frame);
      if(kind==='boss' || kind==='bossWalk')mesh.geometry.userData.collapseEntry={clip:kind,time:frame/24};
      end += hold;
      return {geometry:mesh.geometry, end:end/24};
    });
    clips.set(kind, {poses, duration:end/24});
  }
}
export function poseSequence(kind) {
  return clips.get(kind);
}
export function heldPose(kind, seconds, loop=true) {
  const {poses, duration} = clips.get(kind);
  const time = Math.max(0,seconds);
  const t = loop ? time % duration : time;
  return (poses.find(pose => t < pose.end) ?? poses[poses.length-1]).geometry;
}

// The contact positions are the tips of the striking claws in the packed
// attack poses, in bridge units at the playable model scales.
export function meleeStroke(kind, alternate=false) {
  const clip=clips.get(kind);
  const second=kind==='captain' && alternate;
  const start=second ? clip.poses[6].end : 0;
  const impactIndex=kind==='boss' ? 7 : second ? 12 : 5;
  const end=kind==='captain' && !second ? clip.poses[7].end : clip.duration;
  return {start, impact:clip.poses[impactIndex-1].end-start, duration:end-start,
    x:kind==='boss' ? -1.78 : second ? -.63 : .69,
    z:kind==='boss' ? 1.12 : 2.04};
}

export const bossSweepTiming={windupScale:.68,warning:.7,travel:1.1,recovery:.32};

// Keep attack contacts on the simulation clock. Only freely cycling motion
// takes the spawn offset, so an individual never releases a payload early.
export function enemyPose(e, elapsed) {
  const pose = animatedPose(e, elapsed);
  const levels = distancePoses.get(pose);
  if (!levels) return pose;
  // Bridge space is fixed. Larger Brutes regain detail earlier than imps.
  const z = e.o.position.z;
  const brute = e.kind === 'shield';
  if (z < (brute ? -15 : -10)) return levels.far;
  if (z < (brute ? -4 : 1)) return levels.middle;
  return pose;
}

function animatedPose(e, elapsed) {
  const age = elapsed-e.enteredAt;
  const clock = age*e.poseRate+e.poseOffset;
  if (e.sweep) {
    // Hold the impact silhouette while the fissure travels across the deck.
    const {windupScale,warning,travel}=bossSweepTiming;
    const time=e.sweep.impactAt===null ? Math.min((elapsed-e.sweep.startedAt)/windupScale,e.stroke.impact-.001)
      : e.stroke.impact+Math.max(0,elapsed-e.sweep.impactAt-warning-travel);
    return heldPose('boss',time,false);
  }
  if (e.swing) return heldPose(e.kind,e.swing.stroke.start+elapsed-e.swing.started,false);
  if (e.planted) return heldPose(e.kind,0,false);
  if (e.kind==='shield' && e.shieldHits===3) {
    const time=elapsed-e.brokenAt;
    if (time<clips.get('shieldless').duration) return heldPose('shieldless',time,false);
    return heldPose('shieldlessWalk',e.walkTime);
  }
  if (e.kind==='boss' || e.kind==='captain') return heldPose(e.kind+'Walk',e.walkTime);
  if (e.walkTime!==undefined) return heldPose(e.kind,e.walkTime);
  if (e.kind === 'lobber') {
    const release = clips.get('lobber').poses[3].end;
    const recovery = elapsed-e.releasedAt;
    return heldPose('lobber', recovery < clips.get('lobber').duration-release
      ? release+recovery : Math.max(0,release-e.cooldown), false);
  }
  if (e.kind === 'courier' && e.age !== undefined) {
    const poses = clips.get('courier').poses;
    // Reserve the two distinct pitch accents for the actual decoy crossings.
    const next = e.decoys === 0 ? 6 : 13;
    const tillDrop = ((e.decoys === 0 ? -12 : -4)-e.o.position.z)/(e.speed||5);
    if (e.decoys < 2 && tillDrop >= 0 && tillDrop < .36)
      return heldPose('courier',poses[next-1].end-tillDrop,false);
    const sinceDrop = elapsed-e.releasedAt;
    if (sinceDrop < .44)
      return heldPose('courier',poses[e.decoys===1 ? 5 : 12].end+sinceDrop,false);
    // Travel poses keep both propellers turning between and after the drops.
    const first = e.decoys===0 ? 0 : e.decoys===1 ? 8 : 15;
    const start = first ? poses[first-1].end : 0;
    return heldPose('courier',start+clock%(poses[first+3].end-start),false);
  }
  return heldPose(e.kind==='decoy' ? 'courier' : e.kind,clock);
}
