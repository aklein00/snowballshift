const score = 'snowbound-warcarol';
const cueVolume = {
  shot: .25, impact: .16, 'impact-alt': .16, recruit: .43,
  'shield-break': .33, bell: .43, 'workshop-breach': .39,
  breach: .28, unlock: .37, victory: .48, loss: .42,
  'ui-confirm': .23, 'ui-select': .17, 'ui-soft': .15, 'ui-open': .17,
};
const minInterval = {impact: 110, 'shield-break': 160, 'workshop-breach': 340, breach: 240};
const lastPlayed = new Map();
let shotVoice = 0;
let alternateImpact = false;
const assets = new Map();
let enabled = false;
let running = false;
function clip(name, voice = 0) {
  const key = voice ? name + voice : name;
  if (!assets.has(key)) {
    const audio = new Audio(new URL('./audio/'+name+'.mp3', import.meta.url));
    audio.preload = 'auto';
    assets.set(key,audio);
  }
  return assets.get(key);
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
  if (enabled) {
    for (const name of Object.keys(cueVolume)) clip(name);
    clip('shot', 1);
    clip('shot', 2);
  } else {
    for (const audio of assets.values()) audio.pause();
  }
  syncMusic();
}
export function playing(value, restart = false) {
  if (restart) {
    const music = assets.get(score);
    if (music) music.currentTime = 0;
    lastPlayed.clear();
  }
  running=value;
  syncMusic();
}
export function cue(name) {
  if (!enabled) return;
  const interval = minInterval[name];
  if (interval) {
    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -Infinity) < interval) return;
    lastPlayed.set(name, now);
  }
  if (name === 'impact') {
    if (alternateImpact) name = 'impact-alt';
    alternateImpact = !alternateImpact;
  }
  const audio = clip(name, name === 'shot' ? shotVoice : 0);
  if (name === 'shot') shotVoice = (shotVoice + 1) % 3;
  audio.volume = cueVolume[name] ?? .35;
  audio.currentTime = 0;
  audio.play().catch(()=>{});
}
