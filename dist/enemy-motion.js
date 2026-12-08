// Each pair is an approved Blender frame and its exposure in 24ths of a second.
// The renderer selects a complete silhouette and holds it until the next exposure.
export const exposures = {
  imp: [[1,4],[5,4],[10,3],[16,4],[22,4],[26,3],[29,4],[36,4]],
  shield: [[1,5],[6,4],[10,4],[17,5],[10,4],[6,4]],
  shieldless: [[21,3],[25,3],[29,4],[34,4],[40,4],[47,4],[53,5],[59,5]],
  captain: [[1,4],[8,4],[13,4],[17,5],[21,3],[24,4],[29,4],[34,5],[40,4],[45,4],[48,5],[53,3],[57,4],[61,4],[65,4],[70,4]],
  lobber: [[1,4],[8,4],[12,4],[15,4],[17,3],[21,4],[24,3],[28,4],[34,4],[38,5]],
  boss: [[1,5],[8,4],[13,4],[18,4],[22,6],[26,3],[28,3],[32,5],[35,4],[41,5],[47,4],[53,4],[60,4],[65,6]],
  pincer: [[1,4],[7,4],[12,4],[17,3],[22,4],[28,4],[34,5],[39,4],[42,4],[46,3]],
  moth: [[1,4],[7,3],[10,3],[13,4],[16,3],[18,3],[23,4],[27,4],[31,3],[35,4],[40,4],[45,4]],
  ace: [[1,3],[6,3],[9,4],[13,3],[16,4],[20,3],[22,3],[25,4],[29,4],[34,3],[38,4],[42,3],[46,4],[51,3],[55,4],[60,3],[64,3]],
  courier: [[1,4],[5,3],[9,4],[13,3],[17,3],[20,3],[23,3],[26,3],[28,4],[32,3],[36,4],[40,3],[45,3],[48,3],[51,3],[53,4],[58,3],[62,4],[65,3],[70,4],[75,3],[78,4]]
};

const clips = new Map();
export function registerEnemyMotion(scene) {
  for (const [kind, sequence] of Object.entries(exposures)) {
    let end = 0;
    const poses = sequence.map(([frame, hold]) => {
      const mesh = scene.getObjectByName(kind+'_'+frame);
      if (!mesh?.geometry.hasAttribute('color')) throw Error('Missing enemy pose '+kind+' '+frame);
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

// Keep attack contacts on the simulation clock. Only freely cycling motion
// takes the spawn offset, so an individual never releases a payload early.
export function enemyPose(e, elapsed) {
  const age = elapsed-e.enteredAt;
  const clock = age*e.poseRate+e.poseOffset;
  if (e.kind === 'shield' && e.shieldHits === 3)
    return heldPose('shieldless',elapsed-e.brokenAt,false);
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
