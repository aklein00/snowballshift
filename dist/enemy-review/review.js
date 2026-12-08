import roster from './roster.js';

const byId = id => document.getElementById(id);
const choose = byId('choose'), rotate = byId('rotate'), reset = byId('reset');
const stage = byId('model-stage'), still = byId('render'), status = byId('status');
let current, request = 0, viewer;
for (const group of ['Existing enemies','Field-guide additions']) {
  const section = document.createElement('optgroup');
  section.label = group;
  for (const item of roster.filter(item => item.group === group)) section.append(new Option(item.title,item.key));
  choose.append(section);
}
function select(key) {
  current = roster.find(item => item.key === key) || roster[0];
  choose.value = current.key;
  ++request;
  viewer?.dispose();
  viewer = null;
  rotate.disabled = false;
  rotate.hidden = false;
  reset.hidden = true;
  still.hidden = false;
  status.textContent = '';
  byId('name').textContent = current.title;
  byId('note').textContent = current.note;
  byId('study-label').textContent = current.key === 'core' ? 'Armored concept' : 'Original concept';
  byId('concept').src = 'media/'+current.key+'-concept.webp';
  byId('concept').alt = current.title+' original study';
  still.src = 'media/'+current.key+'-model.webp';
  still.alt = current.title+' revised model at the illustrated angle';
  byId('download').href = 'media/'+current.key+'.glb';
  byId('download').download = current.title+'.glb';
}
choose.addEventListener('change',() => { history.replaceState(null,'','#'+choose.value); select(choose.value); });
window.addEventListener('hashchange',() => select(location.hash.slice(1)));
reset.addEventListener('click',() => select(current.key));
rotate.addEventListener('click', async () => {
  const nonce = ++request;
  const entry = current;
  rotate.disabled = true;
  status.textContent = 'Loading the 3D model…';
  try {
    const { openModel } = await import('./rotate.js');
    if (nonce !== request) return;
    const next = await openModel(stage,entry);
    if (nonce !== request) { next.dispose(); return; }
    viewer = next;
    still.hidden = rotate.hidden = true;
    reset.hidden = false;
    stage.append(next.canvas);
    next.show();
    next.canvas.focus();
    status.textContent = 'Drag or use the arrow keys to turn the model.';
  } catch {
    if (nonce !== request) return;
    rotate.disabled = false;
    status.textContent = 'The interactive view could not open. The matched render and model download are available.';
  }
});
select(location.hash.slice(1));
