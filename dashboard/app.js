import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { MACHINES, placeMachine, moveMachine } from './layout.js';

const el = id => document.getElementById(id);
const config = window.SUPABASE_CONFIG || {};
let db, userId = null, sessionGeneration = 0;
let factories = [], current = null, layout = [], selected = null, tool = null;
let dirty = false, busy = false, moving = false;

function status(message, error = false) {
  el('status').textContent = message;
  el('status').classList.toggle('error', error);
}
function run(action) {
  return async event => {
    try { await action(event); }
    catch (error) { status(error.message || 'Something went wrong. Please try again.', true); }
  };
}
function markDirty() {
  dirty = true;
  el('save-state').textContent = 'Unsaved changes';
  el('save').disabled = busy;
}
function setBusy(value) {
  busy = value;
  el('new-factory').disabled = value;
  el('first-factory').disabled = value;
  el('editor').inert = value;
  el('factory-list').inert = value;
  el('logout').disabled = value;
  el('save').disabled = value || !dirty;
}
function canLeave() {
  return !dirty || confirm('Discard your unsaved layout changes?');
}

function renderFactoryList() {
  el('factory-list').replaceChildren(...factories.map(factory => {
    const button = document.createElement('button');
    button.className = 'factory-card' + (factory.id === current?.id ? ' active' : '');
    button.setAttribute('aria-pressed', String(factory.id === current?.id));
    button.append(document.createTextNode(factory.name));
    const count = document.createElement('span');
    count.textContent = `${factory.layout.length} machines · ${factory.grid_width} × ${factory.grid_height}`;
    button.append(count);
    button.onclick = () => {
      if (busy || factory.id === current?.id || !canLeave()) return;
      openFactory(factory);
    };
    return button;
  }));
  el('empty').hidden = factories.length > 0;
}
function openFactory(factory) {
  current = factory;
  layout = structuredClone(factory.layout);
  selected = null; moving = false; tool = null; dirty = false;
  el('factory-name').value = factory.name;
  el('save-state').textContent = 'All changes saved';
  el('save').disabled = true;
  el('editor').hidden = false;
  renderFactoryList(); renderTools(); renderFloor(); renderInspector();
  status('Pick a machine, then click an empty tile to place it.');
}
async function loadFactories(generation) {
  const { data, error } = await db.from('user_factories').select('*').order('created_at');
  if (error) throw error;
  if (generation !== sessionGeneration) return;
  factories = data;
  renderFactoryList();
  if (factories.length) openFactory(factories[0]);
  else { el('editor').hidden = true; status('Create a factory to start building.'); }
}
async function createFactory() {
  if (busy || !canLeave()) return;
  setBusy(true);
  try {
    const { data, error } = await db.from('user_factories')
      .insert({ name: 'Untitled factory', layout: [] }).select().single();
    if (error) throw error;
    factories.push(data);
    openFactory(data);
    el('factory-name').focus();
    el('factory-name').select();
  } finally { setBusy(false); }
}
async function saveFactory() {
  if (!current || busy) return;
  const name = el('factory-name').value.trim();
  if (!name) throw new Error('Give your factory a name before saving.');
  if (layout.some(machine => !machine.label.trim())) throw new Error('Every machine needs a name.');
  setBusy(true);
  try {
    const { data, error } = await db.from('user_factories')
      .update({ name, layout }).eq('id', current.id).eq('updated_at', current.updated_at)
      .select().maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('This factory changed in another tab. Refresh to load the latest version; your changes have not been overwritten.');
    current = data;
    factories = factories.map(factory => factory.id === data.id ? data : factory);
    dirty = false;
    el('factory-name').value = name;
    el('save-state').textContent = 'All changes saved';
    renderFactoryList();
    status('Factory saved to your account.');
  } finally { setBusy(false); }
}
async function deleteFactory() {
  if (!current || busy || !confirm(`Delete "${current.name}" and its entire layout? This cannot be undone.`)) return;
  setBusy(true);
  try {
    const { data, error } = await db.from('user_factories').delete()
      .eq('id', current.id).eq('updated_at', current.updated_at).select('id');
    if (error) throw error;
    if (!data.length) throw new Error('This factory changed in another tab. Refresh before deleting it.');
    factories = factories.filter(factory => factory.id !== current.id);
    current = null; layout = []; dirty = false; selected = null;
    renderFactoryList();
    if (factories.length) openFactory(factories[0]);
    else el('editor').hidden = true;
    status('Factory deleted.');
  } finally { setBusy(false); }
}

function glyph(type) {
  const span = document.createElement('span');
  span.className = `glyph ${type}`;
  span.textContent = MACHINES[type].icon;
  span.setAttribute('aria-hidden', 'true');
  return span;
}
function renderTools() {
  el('machine-palette').replaceChildren(...Object.entries(MACHINES).map(([type, machine]) => {
    const button = document.createElement('button');
    button.className = 'tool' + (tool === type ? ' selected' : '');
    button.title = machine.description;
    button.setAttribute('aria-pressed', String(tool === type));
    button.append(glyph(type), document.createTextNode(machine.name));
    button.onclick = () => {
      tool = type; moving = false; selected = null;
      renderTools(); renderFloor(); renderInspector();
    };
    return button;
  }));
  el('select-tool').classList.toggle('selected', !tool);
  el('select-tool').setAttribute('aria-pressed', String(!tool));
  el('tool-hint').textContent = moving ? 'Click an empty tile to move the selected machine.'
    : tool ? `Click an empty tile to place a ${MACHINES[tool].name.toLowerCase()}.`
    : 'Click to select · Drag to move · R to rotate · Delete to remove';
}
function renderFloor() {
  if (!current) return;
  el('floor').style.gridTemplateColumns = `repeat(${current.grid_width}, minmax(0, 1fr))`;
  el('floor-size').textContent = `${current.grid_width} × ${current.grid_height} TILES`;
  el('machine-count').textContent = `${layout.length} machine${layout.length === 1 ? '' : 's'}`;
  const cells = [];
  for (let y = 0; y < current.grid_height; y++) {
    for (let x = 0; x < current.grid_width; x++) {
      const machine = layout.find(m => m.x === x && m.y === y);
      const cell = document.createElement('button');
      cell.className = 'cell' + (machine ? ' occupied' : '') + (machine?.id === selected ? ' selected' : '');
      cell.dataset.x = x; cell.dataset.y = y;
      cell.setAttribute('aria-label', machine ? `${machine.label}, column ${x + 1}, row ${y + 1}` : `Empty tile, column ${x + 1}, row ${y + 1}`);
      if (machine) {
        cell.dataset.machineId = machine.id;
        cell.draggable = true;
        const icon = glyph(machine.type);
        icon.style.transform = `rotate(${machine.rotation}deg)`;
        const name = document.createElement('span');
        name.className = 'machine-name'; name.textContent = machine.label;
        const arrow = document.createElement('span');
        arrow.className = 'direction'; arrow.textContent = '→';
        arrow.style.transform = `rotate(${machine.rotation}deg)`;
        cell.append(icon, name, arrow);
        cell.ondragstart = event => {
          event.dataTransfer.setData('text/plain', machine.id);
          event.dataTransfer.effectAllowed = 'move';
        };
      }
      cell.onclick = run(() => clickCell(x, y));
      cell.ondragover = event => { event.preventDefault(); event.dataTransfer.dropEffect = 'move'; };
      cell.ondrop = run(event => {
        event.preventDefault();
        const id = event.dataTransfer.getData('text/plain');
        layout = moveMachine(layout, id, x, y, current.grid_width, current.grid_height);
        selected = id; tool = null; moving = false;
        changed();
      });
      cells.push(cell);
    }
  }
  el('floor').replaceChildren(...cells);
}
function clickCell(x, y) {
  if (busy) return;
  const machine = layout.find(m => m.x === x && m.y === y);
  if (moving && selected) {
    layout = moveMachine(layout, selected, x, y, current.grid_width, current.grid_height);
    moving = false; changed(); return;
  }
  if (machine) {
    selected = machine.id; tool = null;
    renderTools(); renderFloor(); renderInspector(); return;
  }
  if (tool) {
    const id = crypto.randomUUID();
    layout = placeMachine(layout, tool, x, y, current.grid_width, current.grid_height, id);
    selected = id; changed();
  } else {
    selected = null; renderFloor(); renderInspector();
  }
}
function renderInspector() {
  const machine = layout.find(m => m.id === selected);
  el('nothing-selected').hidden = !!machine;
  el('machine-details').hidden = !machine;
  if (!machine) return;
  el('selected-icon').replaceChildren(glyph(machine.type));
  el('selected-type').textContent = MACHINES[machine.type].name;
  el('machine-label').value = machine.label;
  el('machine-position').textContent = `Column ${machine.x + 1} · Row ${machine.y + 1} · ${machine.rotation}°`;
}
function changed() {
  markDirty(); renderTools(); renderFloor(); renderInspector();
}
function rotate() {
  if (!selected || busy) return;
  layout = layout.map(m => m.id === selected ? { ...m, rotation: (m.rotation + 90) % 360 } : m);
  changed();
}
function remove() {
  if (!selected || busy) return;
  layout = layout.filter(m => m.id !== selected);
  selected = null; moving = false; changed();
}

el('new-factory').onclick = run(createFactory);
el('first-factory').onclick = run(createFactory);
el('save').onclick = run(saveFactory);
el('delete-factory').onclick = run(deleteFactory);
el('factory-name').oninput = markDirty;
el('machine-label').oninput = () => {
  layout = layout.map(m => m.id === selected ? { ...m, label: el('machine-label').value } : m);
  markDirty(); renderFloor();
};
el('rotate').onclick = rotate;
el('remove').onclick = remove;
el('move').onclick = () => { moving = true; tool = null; renderTools(); };
el('select-tool').onclick = () => { tool = null; moving = false; renderTools(); };
window.addEventListener('beforeunload', event => {
  if (dirty) { event.preventDefault(); event.returnValue = ''; }
});
window.addEventListener('keydown', event => {
  if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'SUMMARY'].includes(event.target.tagName) || !current) return;
  if (event.key.toLowerCase() === 'r') rotate();
  if (event.key === 'Delete') { event.preventDefault(); remove(); }
  if (event.key === 'Escape') { tool = null; selected = null; moving = false; renderTools(); renderFloor(); renderInspector(); }
});

async function showSession(session) {
  const nextUser = session?.user.id || null;
  if (nextUser === userId && nextUser) return;
  userId = nextUser;
  const generation = ++sessionGeneration;
  factories = []; current = null; layout = []; selected = null; dirty = false;
  el('workspace').hidden = !session;
  el('welcome').hidden = !!session;
  el('logout').hidden = !session;
  el('editor').hidden = true;
  el('account').textContent = session?.user.user_metadata?.user_name || session?.user.email || '';
  if (!session) { status('Sign in to build your own factory.'); return; }
  status('Loading your factories…');
  await loadFactories(generation);
}
el('login-form').onsubmit = run(async event => {
  event.preventDefault();
  const { error } = await db.auth.signInWithPassword({ email: el('email').value, password: el('password').value });
  if (error) throw error;
  el('password').value = '';
});
el('github').onclick = run(async () => {
  el('github').disabled = true;
  try {
    const { error } = await db.auth.signInWithOAuth({
      provider: 'github', options: { redirectTo: location.origin + '/' },
    });
    if (error) throw error;
  } finally { el('github').disabled = false; }
});
el('logout').onclick = run(async () => {
  if (!canLeave()) return;
  const { error } = await db.auth.signOut();
  if (error) throw error;
});
run(async () => {
  if (!config.url || !config.key) throw new Error('Supabase configuration is missing. Configure the deployment environment and rebuild.');
  if (!config.key.startsWith('sb_publishable_')) throw new Error('A Supabase publishable key is required.');
  db = createClient(config.url, config.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
  });
  db.auth.onAuthStateChange((_event, session) => { setTimeout(run(() => showSession(session)), 0); });
  const { error } = await db.auth.getSession();
  if (error) throw error;
  el('github').disabled = false; el('login').disabled = false;
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const oauthError = params.get('error_description') || hash.get('error_description');
  if (oauthError) {
    setTimeout(() => status('GitHub sign-in failed: ' + oauthError, true), 0);
    history.replaceState(null, '', location.pathname);
  }
})();
