const score = 'snowbound-warcarol';
const cueVolume = {
  'banner-frost': .43, 'ribbon-flutter': .20, 'parcel-launch': .32, 'bomb-release': .22,
  'payload-thump': .26, 'ace-shot': .17, shot: .25, impact: .16, 'impact-alt': .16, recruit: .43,
  'shield-break': .33, bell: .43, 'workshop-breach': .39,
  'elf-loss-1': .38, 'elf-loss-3': .38, 'elf-loss-4': .38,
  breach: .28, unlock: .37, victory: .48, loss: .42,
  'ui-confirm': .23, 'ui-select': .17, 'ui-soft': .15, 'ui-open': .17,
};
const minInterval = {
  'ribbon-flutter': 1000, 'parcel-launch': 280, 'bomb-release': 380,
  'payload-thump': 150, 'elf-loss': 300, impact: 110, 'shield-break': 160, 'workshop-breach': 340, breach: 240,
};
const lastPlayed = new Map();
const weaponShots = ['shot', 'shot-fast', 'shot-fastest', 'shot-splash', 'shot-wide'];
let shotVoice = 0;
let alternateImpact = false;
const assets = new Map();
export let soundOn = true;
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
  if (!assets.has(score) && !(soundOn && running)) return;
  const music=clip(score);
  music.loop=true;
  music.volume=.32;
  if (soundOn && running) music.play().catch(()=>{});
  else music.pause();
}
export function soundEnabled(value) {
  soundOn=value;
  if (!soundOn) {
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
  if (!soundOn) return;
  const interval = minInterval[name];
  if (interval) {
    const now = performance.now();
    if (now - (lastPlayed.get(name) ?? -Infinity) < interval) return;
    lastPlayed.set(name, now);
  }
  if (name === 'elf-loss') {
    const roll = Math.random();
    name = roll < .90 ? 'elf-loss-1' : roll < .95 ? 'elf-loss-3' : 'elf-loss-4';
  }
  if (name === 'impact') {
    if (alternateImpact) name = 'impact-alt';
    alternateImpact = !alternateImpact;
  }
  playClip(clip(name), cueVolume[name] ?? .35);
}

export function fireWeapon(upgrades, rapid) {
  if (!soundOn) return;
  const name = weaponShots[Math.min(upgrades, weaponShots.length - 1)];
  const audio = clip(name, shotVoice);
  shotVoice = (shotVoice + 1) % 3;
  playClip(audio, rapid ? .21 : cueVolume.shot);
}

function playClip(audio, volume) {
  audio.volume = volume;
  audio.currentTime = 0;
  audio.play().catch(()=>{});
}
