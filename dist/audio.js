const score = 'snowbound-warcarol';
const cueVolume = {
  'banner-frost': .43, 'ribbon-flutter': .20, 'parcel-launch': .32, 'bomb-release': .22,
  'payload-thump': .26, 'ace-shot': .17, shot: .25, impact: .16, 'impact-alt': .16, recruit: .43,
  'shield-break': .33, 'burst-bell': .46, 'boulder-bell': .40, 'overdrive-bell': .38, 'workshop-breach': .39,
  'elf-loss-1': .38, 'elf-loss-3': .38, 'elf-loss-4': .38,
  breach: .28, 'upgrade-chime': .38, 'banner-thaw': .22, 'captain-down': .33, loss: .42,
  'imp-down': 0, 'brute-down': .26, 'pincer-down': .21, 'moth-down': .21,
  'ace-down': .321, 'courier-down': .345, 'decoy-down': .190, 'lobber-down': .345, 'boss-down': .36,
  'ui-confirm': .23, 'ui-select': .17, 'ui-soft': .15, 'ui-open': .17,
};
const minInterval = {
  'brute-down': 8000, 'pincer-down': 280, 'decoy-down': 200,
  'ribbon-flutter': 1000, 'parcel-launch': 280, 'bomb-release': 380,
  'payload-thump': 150, 'elf-loss': 300, impact: 110, 'shield-break': 160, 'workshop-breach': 340, breach: 240,
};
const lastPlayed = new Map();
const weaponShots = ['shot', 'shot-fast', 'shot-fastest', 'shot-splash', 'shot-wide'];
let shotVoice = 0;
let alternateImpact = false;
const assets = new Map();
export let soundOn = true;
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
let soundButton;
let blocked = false;
let openingPlayed = false;
let openingPending = false;

function updateButton() {
  if (!soundButton) return;
  soundButton.textContent = blocked && soundOn ? '♪ PLAY' : soundOn ? '♪ ON' : '♪ OFF';
  soundButton.setAttribute('aria-label', soundOn && !blocked ? 'Disable sound' : 'Enable sound');
}

function syncMusic() {
  if (!shiftPlaying || !soundOn || document.hidden) {
    assets.get(score)?.pause();
    return;
  }
  const track = clip(score);
  if (!track.paused) return;
  track.loop = true;
  track.volume = .258064;
  track.play().then(() => {
    if (shiftPlaying && soundOn) { blocked = false; updateButton(); }
  }).catch(error => {
    if (error.name === 'NotAllowedError' && shiftPlaying && soundOn) {
      blocked = true;
      updateButton();
    }
  });
}

function welcome() {
  if (openingPlayed || openingPending || !soundOn || document.hidden) return;
  const bell = clip('opening-handbell');
  bell.volume = .32;
  openingPending = true;
  bell.play().then(() => {
    openingPlayed = true;
    blocked = false;
    updateButton();
    try { sessionStorage.setItem('snowy-welcomed', '1'); } catch {}
  }).catch(error => {
    if (error.name === 'NotAllowedError' && soundOn && !document.hidden) {
      blocked = true;
      updateButton();
    }
  }).finally(() => { openingPending = false; });
}

export function openMenuAudio(button) {
  soundButton = button;
  try {
    soundOn = sessionStorage.getItem('snowy-sound') !== 'off';
    openingPlayed = sessionStorage.getItem('snowy-welcomed') === '1';
  } catch {}
  updateButton();
  const activate = () => { welcome(); syncMusic(); };
  button.onclick = () => {
    const enable = blocked || !soundOn;
    soundEnabled(enable);
    if (enable) { welcome(); cue('ui-select'); }
  };
  const gesture = event => {
    if (event.target === button || event.target?.closest?.('a[href]:not([href^="#"])')) return;
    if (blocked || !openingPlayed) activate();
  };
  window.addEventListener('click', gesture);
  window.addEventListener('keydown', gesture);
  function suspend() {
    stopBufferedShots();
    for (const audio of assets.values()) audio.pause();
    resultSound = null;
  }
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', activate);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspend(); else activate();
  });
  activate();
}

export function soundEnabled(value) {
  soundOn = value;
  blocked = false;
  try { sessionStorage.setItem('snowy-sound', value ? 'on' : 'off'); } catch {}
  if (soundOn && shiftPlaying) enableShotAudio();
  if (!soundOn) {
    stopBufferedShots();
    for (const audio of assets.values()) audio.pause();
    resultSound = null;
  }
  updateButton();
  syncMusic();
}

export function bossMusic(phase) {
  const track=assets.get(score);
  if(track)track.playbackRate=phase===3 ? 1.12 : phase===2 ? 1.06 : 1;
}

export function playing(value, restart = false) {
  resultSound?.pause();
  resultSound = null;
  if (value) enableShotAudio();
  if (restart) {
    if(soundOn) clip('holiday-spark');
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
  if (!soundOn || document.hidden) return;
  const sting = clip(win ? 'holiday-spark' : 'loss');
  resultSound = sting;
  sting.currentTime = cueIn;
  sting.volume = win ? .46 : cueVolume.loss;
  sting.play().catch(() => {});
  return sting;
}
export function cue(name) {
  if (!soundOn || cueVolume[name] === 0) return;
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
