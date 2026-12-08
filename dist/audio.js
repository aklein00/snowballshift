const score = 'snowbound-warcarol';
const cueVolume = {shot: .19, impact: .22, 'shield-break': .48, recruit: .40, bell: .46, 'workshop-breach': .52};
const assets = new Map();
let enabled = false;
let running = false;
let lastImpact = -Infinity;
function clip(name) {
  if (!assets.has(name)) {
    const audio = new Audio(new URL('./audio/'+name+'.mp3', import.meta.url));
    audio.preload = 'auto';
    assets.set(name,audio);
  }
  return assets.get(name);
}
function syncMusic() {
  if (!assets.has(score) && !(enabled && running)) return;
  const music=clip(score);
  music.loop=true;
  music.volume=.32;
  if (enabled && running) music.play().catch(()=>{});
  else music.pause();
}
export function soundEnabled(value) {
  enabled=value;
  if (!enabled) for(const audio of assets.values()) audio.pause();
  syncMusic();
}
export function playing(value, restart = false) {
  if (restart) {
    const music = assets.get(score);
    if (music) music.currentTime = 0;
    lastImpact = -Infinity;
  }
  running=value;
  syncMusic();
}
export function cue(name) {
  if (!enabled) return;
  if (name === 'impact') {
    const now = performance.now();
    if (now - lastImpact < 110) return;
    lastImpact = now;
  }
  const audio=clip(name);
  audio.volume=cueVolume[name] ?? .55;
  audio.currentTime=0;
  audio.play().catch(()=>{});
}
