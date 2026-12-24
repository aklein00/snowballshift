const score = 'snowbound-warcarol';
const cueVolume = {
  'banner-frost': .43, 'ribbon-flutter': .20, 'parcel-launch': .32, 'bomb-release': .22,
  'payload-thump': .26, 'ace-shot': .17, shot: .25, impact: .16, 'impact-alt': .16, recruit: .43,
  'shield-break': .33, 'burst-bell': .46, 'boulder-bell': .40, 'overdrive-bell': .38, 'workshop-breach': .39,
  'elf-loss-1': .38, 'elf-loss-3': .38, 'elf-loss-4': .38,
  breach: .28, 'upgrade-chime': .38, 'banner-thaw': .22, 'captain-down': .33, loss: .42,
  'imp-down': 0, 'brute-down': .26, 'pincer-down': .21, 'moth-down': .21,
  'ace-down': .321, 'courier-down': .345, 'lobber-down': .345, 'boss-down': .36,
  'ui-confirm': .23, 'ui-select': .17, 'ui-soft': .15, 'ui-open': .17,
};
const minInterval = {
  'brute-down': 8000, 'pincer-down': 280,
  'ribbon-flutter': 1000, 'parcel-launch': 280, 'bomb-release': 380,
  'payload-thump': 150, 'elf-loss': 300, impact: 110, 'shield-break': 160, 'workshop-breach': 340, breach: 240,
};
const lastPlayed = new Map();
const weaponShots = ['shot', 'shot-fast', 'shot-fastest', 'shot-splash', 'shot-wide'];
let shotVoice = 0;
let alternateImpact = false;
const assets = new Map();
export let soundOn = true;
export let musicOn = false;
let musicRate = 1;
function clip(name, voice = 0) {
  const key = voice ? name + voice : name;
  if (!assets.has(key)) {
    const audio = new Audio(new URL('./audio/'+name+'.mp3', import.meta.url));
    audio.preload = 'auto';
    assets.set(key,audio);
  }
  return assets.get(key);
}
// Rapid, overlapping volleys share one decoded sample per weapon sound.
// Music and occasional cues continue to reuse their cached media elements.
let shotContext;
const shotBuffers=new Map(), shotChannels=[];
function enableShotAudio() {
  if (!soundOn || !window.AudioContext) return;
  try {
    shotContext??=new window.AudioContext();
    if (shotContext.state!=='running') shotContext.resume().catch(()=>{});
  } catch { /* The media-element voices handle unavailable Web Audio. */ }
}
function stopBufferedShots() {
  for(const channel of shotChannels) channel?.source?.stop();
}
function bufferedShot(name,voice,volume) {
  if (shotContext?.state!=='running') return false;
  if (!shotBuffers.has(name)) {
    shotBuffers.set(name,null);
    fetch(new URL('./audio/'+name+'.mp3',import.meta.url))
      .then(response=>{if(!response.ok)throw Error('Shot audio unavailable');return response.arrayBuffer();})
      .then(bytes=>shotContext.decodeAudioData(bytes))
      .then(buffer=>shotBuffers.set(name,buffer)).catch(()=>{});
  }
  const buffer=shotBuffers.get(name);
  if (!buffer) return false;
  let channel=shotChannels[voice];
  if (!channel) {
    channel=shotChannels[voice]={gain:shotContext.createGain(),source:null};
    channel.gain.connect(shotContext.destination);
  }
  channel.source?.stop();
  const source=shotContext.createBufferSource();
  source.buffer=buffer;
  channel.source=source;
  channel.gain.gain.value=volume;
  source.connect(channel.gain);
  source.onended=()=>{
    source.disconnect();
    if(channel.source===source)channel.source=null;
  };
  source.start();
  return true;
}
let shiftPlaying = false;
let resultSound = null;
let soundButton, musicButton;
let blocked = false;
let shiftStarted = false;

function updateButtons() {
  soundButton.textContent = soundOn ? 'SFX ON' : 'SFX OFF';
  soundButton.setAttribute('aria-pressed',String(soundOn));
  musicButton.textContent = blocked ? 'Music PLAY' : musicOn ? 'Music ON' : 'Music OFF';
  musicButton.setAttribute('aria-pressed',String(musicOn && !blocked));
}

function syncMusic() {
  if (!shiftPlaying || !musicOn || document.hidden) {
    assets.get(score)?.pause();
    return;
  }
  const track = clip(score);
  if (!track.paused) return;
  track.loop = true;
  track.playbackRate = musicRate;
  track.volume = .258064;
  track.play().then(() => {
    if (shiftPlaying && musicOn) { blocked = false; updateButtons(); }
  }).catch(error => {
    if (error.name === 'NotAllowedError' && shiftPlaying && musicOn) {
      blocked = true;
      updateButtons();
    }
  });
}

// Before the first shift the menu only edits a preference. This includes
// clicks, keyboard interaction and returning from the browser's page cache.
export function openMenuAudio(button, music) {
  soundButton = button;
  musicButton = music;
  try {
    soundOn = sessionStorage.getItem('snowy-sound') !== 'off';
    musicOn = sessionStorage.getItem('snowy-music') === 'on';
  } catch {}
  updateButtons();
  music.onclick = () => {
    musicOn = blocked || !musicOn;
    blocked = false;
    try { sessionStorage.setItem('snowy-music', musicOn ? 'on' : 'off'); } catch {}
    if (!musicOn) assets.get('holiday-spark')?.pause();
    updateButtons();
    syncMusic();
  };
  button.onclick = () => {
    soundEnabled(!soundOn);
    if (soundOn) cue('ui-select');
  };
  function suspend() {
    stopBufferedShots();
    for (const audio of assets.values()) audio.pause();
    resultSound = null;
  }
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', syncMusic);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend(); else syncMusic();
  });
}

export function soundEnabled(value) {
  soundOn = value;
  try { sessionStorage.setItem('snowy-sound', value ? 'on' : 'off'); } catch {}
  if (soundOn && shiftPlaying) enableShotAudio();
  if (!soundOn) {
    stopBufferedShots();
    for (const [name,audio] of assets) {
      if (name !== score && name !== 'holiday-spark') audio.pause();
    }
  }
  updateButtons();
}

export function bossMusic(phase) {
  musicRate=phase===3 ? 1.12 : phase===2 ? 1.06 : 1;
  const track=assets.get(score);
  if(track)track.playbackRate=musicRate;
}

export function playing(value, restart = false) {
  resultSound?.pause();
  resultSound = null;
  if (value) {
    shiftStarted = true;
    enableShotAudio();
  }
  if (restart) {
    if(musicOn) clip('holiday-spark');
    const track = assets.get(score);
    if (track) track.currentTime = 0;
    lastPlayed.clear();
  }
  shiftPlaying = value;
  syncMusic();
}

export function finishAudio(win, cueIn=0) {
  shiftPlaying = false;
  syncMusic();
  if (!shiftStarted || document.hidden || !(win ? musicOn : soundOn)) return;
  const sting = clip(win ? 'holiday-spark' : 'loss');
  resultSound = sting;
  sting.currentTime = cueIn;
  sting.volume = win ? .46 : cueVolume.loss;
  sting.play().catch(() => {});
  return sting;
}
export function cue(name) {
  if (!shiftStarted || !soundOn || cueVolume[name] === 0) return;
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
  if (!shiftPlaying || !soundOn) return;
  const name = weaponShots[Math.min(upgrades, weaponShots.length - 1)];
  const voice=shotVoice;
  shotVoice = (shotVoice + 1) % 3;
  const volume=rapid ? .21 : cueVolume.shot;
  if (!bufferedShot(name,voice,volume)) playClip(clip(name,voice),volume);
}

function playClip(audio, volume) {
  audio.volume = volume;
  audio.currentTime = 0;
  audio.play().catch(()=>{});
}
