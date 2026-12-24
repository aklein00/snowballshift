// A frame interval ends at the next animation callback. Pair it with the
// preceding frame's work, never with work that happened after the stall.
const bins=()=>new Uint32Array(1002);
function record(hist,ms) {
  hist[Math.min(Math.round(ms),hist.length-1)]++;
}
function percentile(hist,n,fraction) {
  let target=Math.ceil(n*fraction);
  for(let i=0;i<hist.length-1;i++) if((target-=hist[i])<=0) return i;
  return '>1000';
}
const ms=n=>n.toFixed(1);

class PerformanceReport {
  constructor() {
    this.gaps=bins();
    this.windowGaps=bins();
    this.input=bins();
    this.inputCount=this.inputMax=0;
    this.total=this.activeMs=this.over33=this.over50=this.over100=0;
    this.firstSecondMax=this.crates=this.slowCrates=0;
    this.worst=[];
    this.previous={};
    this.reset();
  }
  reset() {
    this.windowGaps.fill(0);
    this.maxGap=this.logic=this.sync=this.submit=this.calls=this.triangles=0;
    this.enemies=this.shots=this.fx=0;
  }
  pointer(ms) {
    // Some browsers supply epoch-based event timestamps.
    if (!(ms>=0 && ms<60000)) return;
    this.inputCount++;
    record(this.input,ms);
    this.inputMax=Math.max(this.inputMax,ms);
  }
  add(gap) {
    const f=this.previous;
    record(this.gaps,gap);
    record(this.windowGaps,gap);
    this.total++;
    this.activeMs+=gap;
    if(gap>1000/30)this.over33++;
    if(gap>50)this.over50++;
    if(gap>100)this.over100++;
    if(f.crate){this.crates++;if(gap>50)this.slowCrates++;}
    if(this.activeMs-gap<1000)this.firstSecondMax=Math.max(this.firstSecondMax,gap);
    this.maxGap=Math.max(this.maxGap,gap);
    this.logic+=f.logic;
    this.sync+=f.sync;
    this.submit+=f.submit;
    this.calls+=f.calls;
    this.triangles+=f.triangles;
    this.enemies=Math.max(this.enemies,f.enemies);
    this.shots=Math.max(this.shots,f.shots);
    this.fx=Math.max(this.fx,f.fx);
    // Only retain the five biggest gaps, even in a very slow shift.
    if(this.worst.length<5 || gap>this.worst[4].gap) {
      this.worst.push({...f,gap});
      this.worst.sort((a,b)=>b.gap-a.gap);
      this.worst.length=Math.min(5,this.worst.length);
    }
  }
  columns(n) {
    if(!n)return ['—','—','—','—','—'];
    return [percentile(this.windowGaps,n,.95)+'/'+Math.round(this.maxGap),
      [this.logic,this.sync,this.submit].map(t=>ms(t/n)).join('/'),
      Math.round(this.calls/n)+'/'+Math.round(this.triangles/n/1000),
      [this.enemies,this.shots,this.fx].join('/'),this.previous.scale];
  }
  lines() {
    if(!this.total)return [];
    const pct=p=>percentile(this.gaps,this.total,p);
    const lines=[
      'Performance | '+this.device+' | page to ready '+this.ready+' ms | Start to first submit '+this.firstSubmit+' ms',
      'Active '+(this.activeMs/1000).toFixed(2)+'s, '+this.total+' intervals | gap p50/p95/p99 '+[pct(.5),pct(.95),pct(.99)].join('/')+' ms | first second max '+Math.round(this.firstSecondMax)+' ms',
      'Gaps >33.3/50/100 ms '+[this.over33,this.over50,this.over100].join('/')+' | crate redraws followed by >50 ms '+this.slowCrates+'/'+this.crates,
      'Pointer event to render submission p95/max '+(this.inputCount ? percentile(this.input,this.inputCount,.95)+'/'+Math.round(this.inputMax)+' ms ('+this.inputCount+' frames)' : 'no samples'),
      'Largest gaps | game s | gap ms | previous logic/sync/submit ms (CPU) | draws/kTris | crew/enemies/shots/fx | scale | activity'
    ];
    for(const f of this.worst){
      const flags=[f.volley&&'volley',f.crate&&'crate',f.pointer&&'pointer',f.resize&&'resize',f.sound&&'SFX on',f.music&&'music on'].filter(Boolean);
      lines.push(['gap',f.time.toFixed(2),ms(f.gap),[f.logic,f.sync,f.submit].map(ms).join('/'),
        f.calls+'/'+Math.round(f.triangles/1000),[f.crew,f.enemies,f.shots,f.fx].join('/'),f.scale,flags.join(', ')||'—'].join(' | '));
    }
    return lines;
  }
}

// Five-second buckets use simulation time, so pauses do not dilute the pressure metrics.
export class RunReport {
  constructor() {
    this.perf=new PerformanceReport();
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
    this.perf.reset();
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
    this.perf.add(milliseconds);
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
      this.frameMillis ? Math.round(1000*this.frames/this.frameMillis) : '—', this.slowFrames, ...this.perf.columns(this.frames)].join(' | ');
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
    return ['Snowy Shift v0.38 | ' + outcome + ' at ' + time.toFixed(1) + 's',
      'seconds | crew | upgrades | workshop % | elves recruited | enemies defeated | seconds enemy within 6 of front line | breaches | parcels fired | crew lost by cause | avg FPS | frames over 50 ms | gap p95/max ms | avg logic/sync/submit ms (CPU) | avg draws/kTris | peak enemies/shots/fx | end scale',
      ...rows, ...this.perf.lines(), 'Splash upgrade crate, lowest remaining HP: '+splash,
      'Power-ups: Golden Imp recruits ×'+this.goldenRecruits+' / Overdrive '+this.overdriveSeconds.toFixed(1)+'s / Direct boulder defeats ×'+this.boulderDefeats,
      'Special enemies, average time from entry to defeat or breach: '+(lifetimes.join(' / ') || 'none'),
      'Chain defeats: ' + (Array.from(this.chains,([name,n])=>name+' ×'+n).join(' / ') || 'none'),
      'Events: ' + (this.events.join(' / ') || 'none')].join('\n');
  }
}
