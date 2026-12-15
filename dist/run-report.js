// Five-second buckets use simulation time, so pauses do not dilute the pressure metrics.
export class RunReport {
  constructor() {
    this.rows = [];
    this.events = [];
    this.encounters = new Map();
    this.chains = new Map();
    this.goldenRecruits = 0;
    this.overdriveSeconds = 0;
    this.boulderDefeats = 0;
    this.splashCrate=null;
    this.from = 0;
    this.resetWindow();
  }
  resetWindow() {
    this.down = 0;
    this.recruits = 0;
    this.breaches = 0;
    this.lobs = 0;
    this.losses = {};
    this.near = 0;
    this.frames = 0;
    this.frameMillis = 0;
    this.slowFrames = 0;
  }
  frame(milliseconds) {
    this.frames++;
    this.frameMillis += milliseconds;
    if (milliseconds > 50) this.slowFrames++;
  }
  event(time, message) {
    this.events.push(time.toFixed(1) + 's ' + message);
  }
  loss(source, count) {
    this.losses[source] = (this.losses[source] || 0) + count;
  }
  chain(source, count) {
    this.chains.set(source,(this.chains.get(source) || 0) + count);
  }
  observeSplashCrate(hp) {
    // The first observation is the full HP of the first tier-three crate.
    if (!this.splashCrate) this.splashCrate={full:hp,lowest:hp};
    else this.splashCrate.lowest=Math.min(this.splashCrate.lowest,hp);
  }
  encounter(name, lifetime, breached) {
    let totals=this.encounters.get(name);
    if (!totals) {
      totals={defeated:0,breached:0,seconds:0};
      this.encounters.set(name,totals);
    }
    if (breached) totals.breached++;
    else totals.defeated++;
    totals.seconds+=lifetime;
  }
  row(time, crew, upgrades, integrity) {
    const losses = Object.entries(this.losses).map(([name,n]) => name + ' ×' + n).join(', ');
    return [this.from.toFixed(1) + '–' + time.toFixed(1), crew, upgrades, integrity, this.recruits, this.down,
      this.near.toFixed(1), this.breaches, this.lobs, losses || '—',
      this.frameMillis ? Math.round(1000*this.frames/this.frameMillis) : '—', this.slowFrames].join(' | ');
  }
  sample(time, dt, near, crew, upgrades, integrity) {
    if (near) this.near += dt;
    if (time + .00001 < (this.rows.length + 1) * 5) return;
    this.rows.push(this.row(time, crew, upgrades, integrity));
    this.from = time;
    this.resetWindow();
  }
  format(time, outcome, crew, upgrades, integrity) {
    const rows = [...this.rows];
    if (!rows.length || time > this.from + .00001) rows.push(this.row(time, crew, upgrades, integrity));
    const lifetimes=Array.from(this.encounters,([name,t])=>{
      const mean=t.seconds/(t.defeated+t.breached);
      return name+' '+mean.toFixed(1)+'s ('+t.defeated+' defeated, '+t.breached+' breached)';
    });
    const crate=this.splashCrate;
    const splash=crate ? crate.lowest+' / '+crate.full+' HP'+(crate.lowest===0 ? ' (cleared)' : '') : 'none appeared';
    return ['Snowy Shift v0.33 | ' + outcome + ' at ' + time.toFixed(1) + 's',
      'seconds | crew | upgrades | workshop % | elves recruited | enemies defeated | seconds enemy within 6 of front line | breaches | parcels fired | crew lost by cause | avg FPS | frames over 50 ms',
      ...rows, 'Splash upgrade crate, lowest remaining HP: '+splash,
      'Power-ups: Golden Imp recruits ×'+this.goldenRecruits+' / Overdrive '+this.overdriveSeconds.toFixed(1)+'s / Direct boulder defeats ×'+this.boulderDefeats,
      'Special enemies, average time from entry to defeat or breach: '+(lifetimes.join(' / ') || 'none'),
      'Chain defeats: ' + (Array.from(this.chains,([name,n])=>name+' ×'+n).join(' / ') || 'none'),
      'Events: ' + (this.events.join(' / ') || 'none')].join('\n');
  }
}
