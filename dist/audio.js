// The score and event cues can be replaced independently with mastered tracks.
const assets = new Map();
let enabled = false;
let running = false;
function clip(name) {
  if (!assets.has(name)) {
    const audio = new Audio(new URL('./audio/'+name+'.mp3', import.meta.url));
    audio.preload = 'auto';
    assets.set(name,audio);
  }
  return assets.get(name);
}
function syncMusic() {
  if (!enabled && !assets.size) return;
  const music=clip('lantern-round');
  music.loop=true;
  music.volume=.4;
  if (enabled && running) music.play().catch(()=>{});
  else music.pause();
}
export function soundEnabled(value) {
  enabled=value;
  if (!enabled) for(const audio of assets.values()) audio.pause();
  syncMusic();
}
export function playing(value) {
  running=value;
  syncMusic();
}
export function cue(name) {
  if (!enabled) return;
  const audio=clip(name);
  audio.volume=name==='shot'?.18:.55;
  audio.currentTime=0;
  audio.play().catch(()=>{});
}
