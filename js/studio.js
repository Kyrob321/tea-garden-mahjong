// Developer Studio — hidden, for the developer. Everything here works from a phone.
// Open it: Settings → tap "Version" 7 times fast, or tap the home-screen logo 7 times,
// or add ?studio to the address, or turn on the 🛠 button (Share tab) on your own phone.
import { idbSet, idbGet, idbDel, shrinkImage } from './store.js';
import { album, rotateDataUrl } from './album.js';
import { THEMES } from './themes.js';
import { PICTURE_SETS } from './tiles.js';

let A, root, tab = 'tune', size = 'half';
let editingPhoto = null;   // id of the photo open in the photo editor

const TUNE = [
  ['tileScale', 'Tile size', 0.6, 1, 0.01],
  ['maxTile', 'Largest tile (px)', 40, 140, 1],
  ['ratio', 'Tile height ÷ width', 1.1, 1.6, 0.01],
  ['depth', 'Layer lift', 0, 0.25, 0.005],
  ['thick', 'Tile thickness', 0, 0.25, 0.005],
  ['radius', 'Corner rounding', 0, 0.3, 0.005],
  ['shadow', 'Shadow strength', 0, 0.8, 0.01],
  ['dim', 'Shade on stuck tiles', 0, 0.7, 0.01],
  ['anim', 'Animation slowness', 0.3, 3, 0.05],
  ['sparks', 'Sparkles per match', 0, 30, 1],
  ['boardPad', 'Board margin (px)', 0, 40, 1],
];

const CSS = `
#studio{position:fixed;left:0;right:0;bottom:0;height:48vh;z-index:80;background:#15171c;color:#e8e8ea;font:15px/1.4 -apple-system,system-ui,sans-serif;border-radius:16px 16px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.5);display:flex;flex-direction:column;padding-bottom:env(safe-area-inset-bottom,0px)}
#studio.full{height:calc(100vh - env(safe-area-inset-top,0px) - 12px);height:calc(100dvh - env(safe-area-inset-top,0px) - 12px)}
#studio.mini{height:calc(54px + env(safe-area-inset-bottom,0px))}
#studio.mini .st-tabs,#studio.mini .st-body{display:none}
#studio .st-head{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid #2a2d35;flex:none}
#studio .st-head b{font-size:13px;letter-spacing:1px;color:#ffcf5a;margin-right:auto}
#studio .st-tabs{display:flex;gap:4px;overflow-x:auto;padding:6px 8px;border-bottom:1px solid #2a2d35;flex:none;-webkit-overflow-scrolling:touch}
#studio button{background:#2a2e38;border:0;color:#e8e8ea;border-radius:10px;padding:10px 12px;font:inherit;white-space:nowrap;min-height:40px;cursor:pointer}
#studio button.on{background:#ffcf5a;color:#111}
#studio button.warn{background:#5b2626}
#studio button.big{width:100%;min-height:52px;font-size:17px;font-weight:600}
#studio button:disabled{opacity:.45}
#studio .st-body{flex:1;overflow-y:auto;padding:10px 12px 40px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
#studio .st-row{display:grid;grid-template-columns:1fr 1.3fr 46px;align-items:center;gap:8px;margin:8px 0}
#studio .st-row output{text-align:right;font-variant-numeric:tabular-nums;color:#9fd0ff}
#studio input[type=range]{width:100%;accent-color:#ffcf5a;height:28px}
#studio input[type=text],#studio input[type=number],#studio textarea,#studio select{width:100%;background:#0e1014;color:#eee;border:1px solid #333;border-radius:10px;padding:10px;font:16px/1.35 -apple-system,system-ui,sans-serif}
#studio textarea{resize:vertical}
#studio label.f{display:block;margin:10px 0;color:#aab0bd;font-size:13px}
#studio label.f input,#studio label.f textarea,#studio label.f select{margin-top:4px}
#studio label.chk{display:flex;align-items:center;gap:10px;margin:10px 0;font-size:15px}
#studio label.chk input{width:24px;height:24px;accent-color:#ffcf5a;flex:none}
#studio .grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#studio .grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}
#studio h4{margin:18px 0 6px;color:#9aa0ad;font-size:12px;text-transform:uppercase;letter-spacing:1px}
#studio .note{color:#9aa0ad;font-size:13px;margin:4px 0}
#studio .ok{color:#7dff9a}#studio .bad{color:#ff8a8a}
#studio .colors{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
#studio .colors label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#aaa}
#studio input[type=color]{width:100%;height:40px;border:0;background:none;padding:0}
#studio .lay-grid{display:grid;gap:2px;margin:8px 0;touch-action:none}
#studio .lay-grid i{display:block;aspect-ratio:.75;background:#262a33;border-radius:3px}
#studio .lay-grid i.on{background:#f3e7c9}
#studio .lay-grid i.below{background:#4a4f5c}
#studio .ph-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#studio .ph{background:#1d2027;border-radius:10px;padding:4px;text-align:left;font-size:12px;color:#ccc;position:relative}
#studio .ph .th{aspect-ratio:4/3;border-radius:7px;background:#333 center/cover no-repeat;margin-bottom:4px}
#studio .ph .num{position:absolute;top:8px;left:8px;background:rgba(0,0,0,.65);color:#fff;border-radius:8px;padding:0 6px;font-size:12px}
#studio .ph .cap{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:16px}
#studio .frame{width:100%;aspect-ratio:4/3;border-radius:10px;background:#f1ece0 center/cover no-repeat;touch-action:none;cursor:grab;box-shadow:0 0 0 2px #ffcf5a inset}
#studio .emo{display:grid;grid-template-columns:repeat(6,1fr);gap:4px}
#studio .emo input{text-align:center;font-size:22px;padding:6px 2px}
#studio .pill{display:inline-block;background:#2a2e38;border-radius:20px;padding:2px 10px;font-size:12px;margin:2px 4px 2px 0}
body.studioOpen #studioDoor{display:none}
`;

const h = (html) => { const d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
const esc = (s) => A.esc(s);

// ---------- Where are we running? ----------
let devPromise = null;
function devServer() {
  if (!devPromise) devPromise = fetch('/api/ping', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => !!(j && j.dev)).catch(() => false);
  return devPromise;
}
const inEmbed = () => window.self !== window.top;

export function openStudio(api) {
  A = api;
  if (!root) {
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    root = document.createElement('div');
    root.id = 'studio';
    document.body.appendChild(root);
    window.addEventListener('resize', dock);
  }
  root.classList.remove('hidden');
  if (size === 'mini') size = 'half';
  render();
}

// Lift the game above the panel so changes are visible while you make them.
function dock() {
  const hidden = root.classList.contains('hidden');
  document.getElementById('app').style.bottom = hidden ? '0px' : root.offsetHeight + 'px';
  document.body.classList.toggle('studioOpen', !hidden);
  requestAnimationFrame(() => A.layoutBoard());
}

function setSize(s) { size = s; root.classList.toggle('mini', s === 'mini'); root.classList.toggle('full', s === 'full'); dock(); }
export function shrinkStudio() { if (root && !root.classList.contains('hidden')) setSize('mini'); }

function render() {
  const tabs = [['tune', '🎚 Tune'], ['words', '✏️ Words'], ['album', '📖 Album'], ['theme', '🎨 Theme'], ['tiles', '🀄 Tiles'], ['layout', '🧱 Layouts'], ['test', '🧪 Test'], ['share', '📤 Share']];
  root.innerHTML = `<div class="st-head"><b>STUDIO</b>
      <button id="stMini" title="Shrink">▁</button><button id="stHalf" title="Half">▭</button><button id="stFull" title="Full">▢</button><button id="stClose" title="Close">✕</button></div>
    <div class="st-tabs">${tabs.map(([id, n]) => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="st-body" id="stBody"></div>`;
  root.querySelector('#stClose').onclick = () => { root.classList.add('hidden'); dock(); };
  root.querySelector('#stMini').onclick = () => setSize('mini');
  root.querySelector('#stHalf').onclick = () => setSize('half');
  root.querySelector('#stFull').onclick = () => setSize('full');
  root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; if (tab !== 'album') editingPhoto = null; if (size === 'mini') size = 'half'; render(); });
  const body = root.querySelector('#stBody');
  ({ tune, words, album: albumTab, theme, tiles, layout, test, share })[tab](body);
  root.querySelector('.st-tabs .on')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  setSize(size);
}

// ---------- Tune ----------
function tune(body) {
  const T = A.S.tuning;
  body.appendChild(h(`<p class="note">Drag to change the game live — start a game first to see the board. Changes save on this phone. 📤 Share → “Send to Claude” to make them the defaults.</p>`));
  for (const [k, label, min, max, step] of TUNE) {
    const row = h(`<div class="st-row"><span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${T[k]}"><output>${T[k]}</output></div>`);
    const inp = row.querySelector('input'), out = row.querySelector('output');
    inp.oninput = () => { T[k] = +inp.value; out.textContent = inp.value; A.applyLook(); A.saveAll(); };
    body.appendChild(row);
  }
  // Tray rules
  const C = A.S.custom;
  body.appendChild(h(`<h4>Holding tray</h4><p class="note">Tapped tiles go up to these spaces; tapping a tile's match clears both. If every space fills with no match, the game is lost.</p>`));
  const tr = h(`<div class="grid2"></div>`);
  const tog = (label, get, set) => { const b = h(`<button class="${get() ? 'on' : ''}">${get() ? '✓ ' : ''}${label}</button>`); b.onclick = () => { set(!get()); A.saveAll(); A.renderTray(); render(); }; tr.appendChild(b); };
  tog('Tray on', () => C.trayOn !== false, v => C.trayOn = v);
  tog('Ask before last space', () => !!C.trayAsk, v => C.trayAsk = v);
  body.appendChild(tr);
  const sz = h(`<div class="st-row"><span>Tray spaces</span><input type="range" min="2" max="7" step="1" value="${A.traySize()}"><output>${A.traySize()}</output></div>`);
  const si = sz.querySelector('input');
  si.oninput = () => { C.traySize = +si.value; sz.querySelector('output').textContent = si.value; A.saveAll(); A.renderTray(); A.layoutBoard(); };
  body.appendChild(sz);
  const row = h(`<div class="grid2" style="margin-top:10px"><button>▶ Open a test board</button><button>Reset sliders</button></div>`);
  row.children[0].onclick = () => { if (!A.S.game || A.S.screen !== 'game') A.startLevel(A.S.progress.lvl); else A.go('game'); };
  row.children[1].onclick = () => { Object.assign(T, A.DEFAULT_TUNING); A.saveAll(); A.applyLook(); render(); };
  body.appendChild(row);
}

// ---------- Words ----------
function words(body) {
  const C = A.S.custom;
  body.appendChild(h(`<p class="note">Everything Mom reads on the main screens. Changes show right away.</p>`));
  const field = (label, key, ph, multi) => {
    const el = h(`<label class="f">${label}${multi ? `<textarea rows="4" placeholder="${esc(ph)}"></textarea>` : `<input type="text" placeholder="${esc(ph)}">`}</label>`);
    const inp = el.querySelector('input,textarea');
    inp.value = multi ? (C[key] || []).join('\n') : (C[key] ?? '');
    inp.oninput = () => { C[key] = multi ? inp.value.split('\n').map(x => x.trim()).filter(Boolean) : inp.value; A.saveAll(); A.renderCurrent(); };
    body.appendChild(el);
  };
  field('Game name (big title on the home screen)', 'title', 'Tea Garden');
  field('Small line under the name', 'subtitle', 'Mahjong');
  field('Greeting', 'greeting', 'Good morning, Mom!');
  field('Win messages — one per line, one is picked at random', 'winMessages', 'Well done!\nBeautiful!', true);
  field('Album name', 'albumTitle', 'Memory Lane');
  const pv = h(`<div class="grid2"><button>👀 Home screen</button><button>👀 Album</button></div>`);
  pv.children[0].onclick = () => { A.go('home'); };
  pv.children[1].onclick = () => { A.go('album'); };
  body.appendChild(pv);
}

// ---------- Album ----------
async function albumTab(body) {
  if (editingPhoto && album.get(editingPhoto)) return photoEditor(body, editingPhoto);
  editingPhoto = null;
  const S = A.S, C = S.custom;
  const list = album.items();
  const unlocked = A.unlockedCount();

  body.appendChild(h(`<p class="note">Family photos for ${esc(C.albumTitle || 'Memory Lane')}. They stay on <b>this</b> phone only (not on the website). Photos come first; tap one to frame it, caption it or add a note.</p>`));
  const status = h(`<p class="note" id="stStore">Checking photo storage…</p>`);
  body.appendChild(status);
  storageStatus(status);

  const add = h(`<div class="grid2" style="margin-top:8px"></div>`);
  const pick = h(`<button class="on big">＋ Add photos</button>`);
  const fileIn = h(`<input type="file" accept="image/*" multiple style="display:none">`);
  pick.onclick = () => fileIn.click();
  fileIn.onchange = () => addPhotos([...fileIn.files], status);
  const cam = h(`<button class="big">📷 Take one</button>`);
  const camIn = h(`<input type="file" accept="image/*" capture="environment" style="display:none">`);
  cam.onclick = () => camIn.click();
  camIn.onchange = () => addPhotos([...camIn.files], status);
  add.append(pick, cam, fileIn, camIn);
  body.appendChild(add);

  body.appendChild(h(`<h4>${list.length} photo${list.length === 1 ? '' : 's'} · Mom has unlocked ${unlocked}</h4>`));
  if (!list.length) body.appendChild(h(`<p class="note">No photos yet. Until you add some, the album uses ${C.postcards === false ? 'nothing (postcards are off below)' : 'the built-in postcards'}.</p>`));
  const grid = h(`<div class="ph-grid"></div>`);
  list.forEach((it, k) => {
    const card = h(`<button class="ph"><span class="num">${k + 1}${k < unlocked ? '' : ' 🔒'}</span><div class="th" style="${A.picStyle({ kind: 'photo', ...it })}"></div><span class="cap">${esc(it.caption) || '<i style="opacity:.5">no caption</i>'}</span></button>`);
    album.photo(it.id).then(u => { if (u) card.querySelector('.th').style.backgroundImage = `url("${u}")`; });
    card.onclick = () => { editingPhoto = it.id; render(); };
    grid.appendChild(card);
  });
  body.appendChild(grid);

  body.appendChild(h(`<h4>How the album fills in</h4>`));
  const every = h(`<label class="f">A new photo every … phase levels (3 = 7 photos per phase)<input type="number" inputmode="numeric" min="1" max="21" value="${C.photoEvery || 3}"></label>`);
  every.querySelector('input').oninput = (e) => { C.photoEvery = Math.max(1, +e.target.value || 3); A.saveAll(); };
  const start = h(`<label class="f">Memories already open on day one<input type="number" inputmode="numeric" min="0" max="500" value="${C.albumStart || 0}"></label>`);
  start.querySelector('input').oninput = (e) => { C.albumStart = Math.max(0, +e.target.value || 0); A.saveAll(); };
  const pc = h(`<label class="chk"><input type="checkbox" ${C.postcards !== false ? 'checked' : ''}> After the photos, keep going with built-in postcards</label>`);
  pc.querySelector('input').onchange = (e) => { C.postcards = e.target.checked; A.saveAll(); render(); };
  body.append(every, start, pc);
  const ph = A.phases.phaseOf(S.progress.lvl);
  body.appendChild(h(`<p class="note">Each Weekly Special she solves also opens one photo. Mom is on Phase ${ph.phase + 1}, level ${ph.k}${ph.cycle ? ` (round ${ph.cycle + 1})` : ''}, and has solved ${Object.keys(S.progress.weekly || {}).length} Weekly Specials.</p>`));
  const see = h(`<button class="big" style="margin-top:6px">👀 Open the album as Mom sees it</button>`);
  see.onclick = () => { A.go('album'); setSize('mini'); };
  body.appendChild(see);
}

async function storageStatus(el) {
  try {
    const ok = await idbSet('probe', 1);
    if (!ok) throw new Error('no idb');
    await idbDel('probe');
    let txt = '✅ Photos can be saved here.';
    if (navigator.storage?.estimate) {
      const { usage, quota } = await navigator.storage.estimate();
      txt += ` Using ${(usage / 1048576).toFixed(1)} MB${quota ? ` of ${Math.round(quota / 1048576)} MB` : ''}.`;
    }
    if (navigator.storage?.persisted) txt += (await navigator.storage.persisted()) ? ' Protected from clean-up.' : '';
    if (inEmbed()) txt += ' ⚠️ You’re inside the Claude preview — photos saved here stay in this preview only. Use the Wi-Fi link to set up Mom’s real copy.';
    el.innerHTML = txt;
  } catch { el.innerHTML = '<span class="bad">⚠️ This browser won’t store photos here (private browsing?). Open the game normally to add photos.</span>'; }
}

async function addPhotos(files, status) {
  if (!files.length) return;
  try { navigator.storage?.persist && await navigator.storage.persist(); } catch { }
  let done = 0, failed = 0;
  for (const f of files) {
    status.textContent = `Adding photo ${done + failed + 1} of ${files.length}…`;
    try { await album.add(await shrinkImage(f), ''); done++; } catch { failed++; }
  }
  A.toast(`Added ${done} photo${done === 1 ? '' : 's'}${failed ? ` · ${failed} couldn’t be read` : ''}`);
  render();
}

async function photoEditor(body, id) {
  const it = album.get(id), list = album.items(), k = list.findIndex(x => x.id === id);
  const url = await album.photo(id);
  const unlocked = A.unlockedCount();
  const every = Math.max(1, A.S.custom.photoEvery || 3);
  const already = (A.S.custom.albumStart || 0) + (A.S.progress.photoBonus || 0) + Object.keys(A.S.progress.weekly || {}).length;
  const needLevel = (k + 1 - already) * every;
  body.appendChild(h(`<button>‹ All photos</button>`)).onclick = () => { editingPhoto = null; render(); };
  body.appendChild(h(`<h4>Photo ${k + 1} of ${list.length} · ${k < unlocked ? 'Mom can see it now' : `opens after ${needLevel} phase levels (she has done ${A.S.progress.lvl - 1})`}</h4>`));

  const frame = h(`<div class="frame"></div>`);
  const paint = () => { const cur = album.get(id); frame.style.cssText = A.picStyle({ kind: 'photo', ...cur }) + `;background-image:url("${url}")`; };
  paint();
  body.appendChild(frame);
  body.appendChild(h(`<p class="note">${it.fit === 'contain' ? 'Showing the whole photo.' : 'Drag the photo to choose what shows in the frame.'}</p>`));
  // drag to choose the visible part
  let drag = null;
  frame.onpointerdown = (e) => {
    const cur = album.get(id); if (cur.fit === 'contain') return;
    const [px, py] = (cur.pos || '50% 50%').split(' ').map(parseFloat);
    drag = { x: e.clientX, y: e.clientY, px, py }; frame.setPointerCapture(e.pointerId);
  };
  frame.onpointermove = (e) => {
    if (!drag) return;
    const r = frame.getBoundingClientRect();
    const nx = Math.max(0, Math.min(100, drag.px - (e.clientX - drag.x) / r.width * 150));
    const ny = Math.max(0, Math.min(100, drag.py - (e.clientY - drag.y) / r.height * 150));
    frame.style.backgroundPosition = `${nx.toFixed(1)}% ${ny.toFixed(1)}%`;
    drag.nx = nx; drag.ny = ny;
  };
  frame.onpointerup = () => { if (drag && drag.nx != null) album.update(id, { pos: `${drag.nx.toFixed(1)}% ${drag.ny.toFixed(1)}%` }); drag = null; };

  const tools = h(`<div class="grid3" style="margin-top:8px"><button class="${it.fit !== 'contain' ? 'on' : ''}">Fill frame</button><button class="${it.fit === 'contain' ? 'on' : ''}">Whole photo</button><button>↻ Rotate</button></div>`);
  tools.children[0].onclick = () => { album.update(id, { fit: 'cover' }); render(); };
  tools.children[1].onclick = () => { album.update(id, { fit: 'contain' }); render(); };
  tools.children[2].onclick = async () => { tools.children[2].disabled = true; await album.replace(id, await rotateDataUrl(url)); album.update(id, { pos: '50% 50%' }); render(); };
  body.appendChild(tools);

  const cap = h(`<label class="f">Caption (big, under the photo)<input type="text" placeholder="e.g. Lake Tahoe, 1998" maxlength="80"></label>`);
  cap.querySelector('input').value = it.caption || '';
  cap.querySelector('input').oninput = (e) => album.update(id, { caption: e.target.value });
  const note = h(`<label class="f">Note (optional — a memory or a message from the family)<textarea rows="3" maxlength="600" placeholder="Remember when…"></textarea></label>`);
  note.querySelector('textarea').value = it.note || '';
  note.querySelector('textarea').oninput = (e) => album.update(id, { note: e.target.value });
  body.append(cap, note);

  body.appendChild(h(`<h4>Order</h4>`));
  const order = h(`<div class="grid3"><button ${k === 0 ? 'disabled' : ''}>⇤ First</button><button ${k === 0 ? 'disabled' : ''}>◀ Earlier</button><button ${k === list.length - 1 ? 'disabled' : ''}>Later ▶</button></div>`);
  order.children[0].onclick = () => { album.move(id, 0); render(); };
  order.children[1].onclick = () => { album.move(id, k - 1); render(); };
  order.children[2].onclick = () => { album.move(id, k + 1); render(); };
  body.appendChild(order);

  body.appendChild(h(`<h4>More</h4>`));
  const more = h(`<div class="grid2"><button>👀 Show as Mom sees it</button><button>Replace photo</button></div>`);
  const rep = h(`<input type="file" accept="image/*" style="display:none">`);
  more.children[0].onclick = () => { const cur = album.get(id); A.showMemory({ kind: 'photo', ...cur }, true); };
  more.children[1].onclick = () => rep.click();
  rep.onchange = async () => { if (rep.files[0]) { await album.replace(id, await shrinkImage(rep.files[0])); album.update(id, { pos: '50% 50%' }); render(); } };
  body.append(more, rep);
  const del = h(`<button class="warn big" style="margin-top:12px">Delete this photo</button>`);
  del.onclick = async () => { if (await A.ask('Delete this photo from the album? This can’t be undone.', 'Delete')) { await album.remove(id); editingPhoto = null; render(); } };
  body.appendChild(del);
}

// ---------- Theme ----------
function theme(body) {
  const S = A.S;
  const cur = A.allThemes().find(t => t.id === S.settings.theme) || THEMES[0];
  const editing = { bgDim: 0.25, ...cur };
  body.appendChild(h(`<p class="note">Starting from <b>${esc(cur.name)}</b> (pick a different start in Mom’s Settings → Colors). Change colors live, then save as a theme Mom can choose.</p>`));
  const keys = [['bgTop', 'Background top'], ['bgBottom', 'Background bottom'], ['accent', 'Buttons'], ['text', 'Text'], ['tileFace', 'Tile face'], ['tileFace2', 'Tile shade'], ['tileEdge', 'Tile edge'], ['tileBack', 'Tile back'], ['panel', 'Panel']];
  const grid = h(`<div class="colors">${keys.map(([k, n]) => `<label>${n}<input type="color" data-k="${k}" value="${editing[k]}"></label>`).join('')}</div>`);
  grid.querySelectorAll('input').forEach(inp => inp.oninput = () => {
    editing[inp.dataset.k] = inp.value;
    for (const [k] of keys) document.documentElement.style.setProperty('--' + k, editing[k]);
  });
  body.appendChild(grid);
  const pat = h(`<label class="f">Background pattern<select>${['none', 'lattice', 'leaves', 'waves', 'petals', 'stars'].map(p => `<option ${editing.pattern === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>`);
  pat.querySelector('select').onchange = (e) => { editing.pattern = e.target.value; };
  body.appendChild(pat);

  body.appendChild(h(`<h4>Background photo (optional)</h4><p class="note">Her garden, her house, a favorite beach… stays on this phone only.</p>`));
  let photo = null, removePhoto = false;
  const pb = h(`<div class="grid2"><button>🖼 Choose photo</button><button ${editing.bgPhoto ? '' : 'disabled'}>Remove photo</button></div>`);
  const file = h(`<input type="file" accept="image/*" style="display:none">`);
  pb.children[0].onclick = () => file.click();
  pb.children[1].onclick = () => { removePhoto = true; photo = null; document.documentElement.style.setProperty('--bgPhoto', 'none'); document.documentElement.style.setProperty('--bgDim', 0); };
  file.onchange = async () => {
    if (!file.files[0]) return;
    photo = await shrinkImage(file.files[0], 1600, 0.8); removePhoto = false;
    document.documentElement.style.setProperty('--bgPhoto', `url("${photo}")`);
    document.documentElement.style.setProperty('--bgDim', editing.bgDim);
  };
  body.append(pb, file);
  const dim = h(`<div class="st-row"><span>Darken photo (so text is readable)</span><input type="range" min="0" max="0.75" step="0.01" value="${editing.bgDim}"><output>${editing.bgDim}</output></div>`);
  dim.querySelector('input').oninput = (e) => { editing.bgDim = +e.target.value; dim.querySelector('output').textContent = e.target.value; document.documentElement.style.setProperty('--bgDim', editing.bgDim); };
  body.appendChild(dim);

  body.appendChild(h(`<h4>Save</h4>`));
  const name = h(`<input type="text" placeholder="Theme name, e.g. Mom’s Garden">`);
  name.value = cur.id.startsWith('c-') ? cur.name : '';
  body.appendChild(name);
  const row = h(`<div class="grid2" style="margin-top:8px"><button class="on">Save &amp; use theme</button><button>Discard changes</button></div>`);
  row.children[0].onclick = async () => {
    const id = cur.id.startsWith('c-') ? cur.id : 'c-' + Date.now().toString(36);
    const t = { ...editing, id, name: name.value.trim() || 'My theme' };
    if (removePhoto) { delete t.bgPhoto; await idbDel('bg:' + id); }
    else if (photo) { await idbSet('bg:' + id, photo); t.bgPhoto = true; }
    else if (cur.bgPhoto && cur.id !== id) { const old = await idbGet('bg:' + cur.id); if (old) await idbSet('bg:' + id, old); }
    S.custom.themes = (S.custom.themes || []).filter(x => x.id !== id).concat([t]);
    S.settings.theme = id; A.saveAll(); await A.applyLook(); A.toast('Theme saved: ' + t.name); render();
  };
  row.children[1].onclick = () => { A.applyLook(); render(); };
  body.appendChild(row);
  if (cur.id.startsWith('c-')) {
    const del = h(`<button class="warn" style="margin-top:8px;width:100%">Delete “${esc(cur.name)}”</button>`);
    del.onclick = async () => {
      if (!await A.ask(`Delete the theme “${cur.name}”?`, 'Delete')) return;
      S.custom.themes = S.custom.themes.filter(x => x.id !== cur.id); await idbDel('bg:' + cur.id);
      S.settings.theme = 'jade'; A.saveAll(); A.applyLook(); render();
    };
    body.appendChild(del);
  }
  body.appendChild(h(`<h4>Start from another theme</h4>`));
  const pickT = h(`<select>${A.allThemes().map(t => `<option value="${t.id}" ${t.id === cur.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`);
  pickT.onchange = () => { S.settings.theme = pickT.value; A.saveAll(); A.applyLook().then(render); };
  body.appendChild(pickT);
}

// ---------- Tile pictures ----------
const SLOT_NAMES = [];
for (const s of ['Dot', 'Bamboo', 'Character']) for (let n = 1; n <= 9; n++) SLOT_NAMES.push(`${s} ${n}`);
SLOT_NAMES.push('East', 'South', 'West', 'North', 'Red', 'Green', 'White', 'Flowers', 'Seasons');

function tiles(body) {
  const S = A.S;
  const sets = S.custom.pictureSets || [];
  const cur = sets.find(s => s.id === S.settings.tileSet);
  const baseName = cur ? cur.name : (PICTURE_SETS[S.settings.tileSet]?.name || 'Garden');
  const base = cur ? cur.pics.slice() : (PICTURE_SETS[S.settings.tileSet]?.pics || PICTURE_SETS.garden.pics).slice();
  body.appendChild(h(`<p class="note">Make a picture tile set around her hobbies: 36 pictures (tap a box, then the emoji key on the keyboard). Each picture is on 4 tiles. Starting from: <b>${esc(baseName)}</b>.</p>`));
  const grid = h(`<div class="emo">${base.map((p, i) => `<input type="text" value="${esc(p)}" title="${SLOT_NAMES[i]}" aria-label="${SLOT_NAMES[i]}">`).join('')}</div>`);
  grid.querySelectorAll('input').forEach(inp => inp.addEventListener('focus', () => inp.select()));
  body.appendChild(grid);
  const name = h(`<input type="text" style="margin-top:10px" placeholder="Set name, e.g. Mom’s Kitchen">`);
  name.value = cur ? cur.name : '';
  body.appendChild(name);
  const read = () => [...grid.querySelectorAll('input')].map(i => [...i.value.trim()].length ? i.value.trim() : '❓');
  const row = h(`<div class="grid2" style="margin-top:8px"><button class="on">Save &amp; use set</button><button>Check for repeats</button></div>`);
  row.children[0].onclick = async () => {
    const pics = read();
    const dup = pics.filter((p, i) => pics.indexOf(p) !== i);
    if (dup.length && !await A.ask(`These are used twice, which makes matching confusing: ${[...new Set(dup)].join(' ')}. Save anyway?`, 'Save anyway')) return;
    const id = cur ? cur.id : 'p-' + Date.now().toString(36);
    S.custom.pictureSets = sets.filter(s => s.id !== id).concat([{ id, name: name.value.trim() || 'My pictures', pics }]);
    S.settings.tileSet = id; A.saveAll(); await A.applyLook(); A.toast('Tile set saved — it’s in Mom’s Settings'); render();
  };
  row.children[1].onclick = () => {
    const pics = read(); const dup = pics.filter((p, i) => pics.indexOf(p) !== i);
    A.toast(dup.length ? 'Used twice: ' + [...new Set(dup)].join(' ') : 'All 36 are different ✓', 3000);
  };
  body.appendChild(row);
  if (cur) {
    const del = h(`<button class="warn" style="margin-top:8px;width:100%">Delete “${esc(cur.name)}”</button>`);
    del.onclick = async () => { if (!await A.ask(`Delete the tile set “${cur.name}”?`, 'Delete')) return; S.custom.pictureSets = sets.filter(s => s.id !== cur.id); S.settings.tileSet = 'classic'; A.saveAll(); await A.applyLook(); render(); };
    body.appendChild(del);
  }
  body.appendChild(h(`<h4>Start from another set</h4>`));
  const all = [{ id: 'garden', name: 'Garden' }, { id: 'seaside', name: 'Seaside' }, { id: 'treats', name: 'Sweet Treats' }].concat(sets);
  const sel = h(`<select><option value="">— pick —</option>${all.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select>`);
  sel.onchange = async () => { if (!sel.value) return; S.settings.tileSet = sel.value; A.saveAll(); await A.applyLook(); render(); };
  body.appendChild(sel);
}

// ---------- Layout editor ----------
let ed = null;
function layout(body) {
  const S = A.S;
  if (!ed) ed = { name: '', layers: [blankLayer()], z: 0, editId: null };
  const COLS = 8, ROWS = 10;
  const count = ed.layers.reduce((a, L) => a + L.cells.flat().filter(Boolean).length, 0);
  body.appendChild(h(`<p class="note">Tap or drag across squares to place tiles. Layer 1 is the bottom; lighter grey shows the layer below. Needs an even number of tiles (now <b class="${count % 2 ? 'bad' : 'ok'}">${count}</b>).</p>`));
  const tabs = h(`<div style="display:flex;gap:4px;flex-wrap:wrap">${ed.layers.map((L, i) => `<button data-z="${i}" class="${i === ed.z ? 'on' : ''}">Layer ${i + 1}</button>`).join('')}<button id="addL">+ Layer</button></div>`);
  tabs.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { ed.z = +b.dataset.z; render(); });
  tabs.querySelector('#addL').onclick = () => { if (ed.layers.length < 6) { ed.layers.push(blankLayer()); ed.z = ed.layers.length - 1; render(); } };
  body.appendChild(tabs);
  const L = ed.layers[ed.z];
  const shift = h(`<div class="grid2"><label class="chk"><input type="checkbox" ${L.dx ? 'checked' : ''}> Shift right ½</label><label class="chk"><input type="checkbox" ${L.dy ? 'checked' : ''}> Shift down ½</label></div>`);
  const [cx, cy] = shift.querySelectorAll('input');
  cx.onchange = () => { L.dx = cx.checked ? 1 : 0; render(); };
  cy.onchange = () => { L.dy = cy.checked ? 1 : 0; render(); };
  body.appendChild(shift);
  const below = ed.z > 0 ? ed.layers[ed.z - 1] : null;
  const grid = h(`<div class="lay-grid" style="grid-template-columns:repeat(${COLS},1fr);max-width:260px"></div>`);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const i = document.createElement('i');
    if (L.cells[r][c]) i.className = 'on'; else if (below && below.cells[r][c]) i.className = 'below';
    i.dataset.r = r; i.dataset.c = c;
    grid.appendChild(i);
  }
  let paint = null;
  const hit = (e) => { const t = document.elementFromPoint(e.clientX, e.clientY); return t && t.parentNode === grid ? t : null; };
  const apply = (t) => { L.cells[t.dataset.r][t.dataset.c] = paint; t.className = paint ? 'on' : (below && below.cells[t.dataset.r][t.dataset.c] ? 'below' : ''); };
  grid.onpointerdown = (e) => { const t = hit(e); if (!t) return; paint = !L.cells[t.dataset.r][t.dataset.c]; apply(t); grid.setPointerCapture(e.pointerId); };
  grid.onpointermove = (e) => { if (paint === null) return; const t = hit(e); if (t) apply(t); };
  grid.onpointerup = () => { paint = null; render(); };
  body.appendChild(grid);
  const preview = A.previewCanvas(A.layouts.positionsOf(toLayout()), 200, 150);
  preview.style.cssText = 'background:#0e1014;border-radius:8px;margin:6px 0;max-width:100%';
  body.appendChild(preview);
  const name = h(`<input type="text" placeholder="Layout name">`);
  name.value = ed.name;
  name.oninput = () => ed.name = name.value;
  body.appendChild(name);
  const row = h(`<div class="grid2" style="margin-top:8px"><button class="on">▶ Test play</button><button>Save layout</button><button>Clear this layer</button><button class="warn">Delete this layer</button></div>`);
  row.children[0].onclick = () => {
    const pos = A.layouts.positionsOf(toLayout());
    if (pos.length < 4) return A.toast('Add more tiles first');
    setSize('mini');
    A.startGame({ mode: 'free', layoutId: 'studio-test', title: ed.name || 'Test layout', seed: Date.now() | 0, difficulty: 0 }, pos);
  };
  row.children[1].onclick = () => {
    const lay = toLayout(); if (A.layouts.positionsOf(lay).length < 4) return A.toast('Add more tiles first');
    lay.id = ed.editId || 'u-' + Date.now().toString(36); lay.name = ed.name.trim() || 'My layout';
    S.custom.layouts = (S.custom.layouts || []).filter(x => x.id !== lay.id).concat([lay]);
    ed.editId = lay.id; A.saveAll(); A.toast('Saved — it’s in Free Play now');
  };
  row.children[2].onclick = () => { L.cells = blankLayer().cells; render(); };
  row.children[3].onclick = () => { if (ed.layers.length > 1) { ed.layers.splice(ed.z, 1); ed.z = Math.max(0, ed.z - 1); render(); } };
  body.appendChild(row);
  body.appendChild(h(`<h4>Open a layout to edit</h4>`));
  const sel = h(`<select><option value="">— pick —</option>${A.allLayouts().filter(l => !l.wide).map(l => `<option value="${l.id}">${esc(l.name)}${l.id.startsWith('u-') ? ' (yours)' : ''}</option>`).join('')}</select>`);
  sel.onchange = () => { const l = A.allLayouts().find(x => x.id === sel.value); if (l) { ed = fromLayout(l); render(); } };
  body.appendChild(sel);
  const nb = h(`<button style="margin-top:8px;width:100%">New blank layout</button>`);
  nb.onclick = () => { ed = null; render(); };
  body.appendChild(nb);
  if (ed.editId && ed.editId.startsWith('u-')) {
    const del = h(`<button class="warn" style="margin-top:8px;width:100%">Delete this saved layout</button>`);
    del.onclick = async () => { if (!await A.ask('Delete this layout from Free Play?', 'Delete')) return; S.custom.layouts = S.custom.layouts.filter(x => x.id !== ed.editId); A.saveAll(); ed = null; render(); };
    body.appendChild(del);
  }
}

function blankLayer() { return { dx: 0, dy: 0, cells: Array.from({ length: 10 }, () => Array(8).fill(false)) }; }
function toLayout() {
  return { layers: ed.layers.map(L => ({ dx: L.dx, dy: L.dy, rows: L.cells.map(r => r.map(c => c ? 'X' : '.').join('')) })) };
}
function fromLayout(l) {
  const e = { name: l.id.startsWith('u-') ? l.name : l.name + ' (copy)', z: 0, editId: l.id.startsWith('u-') ? l.id : null, layers: [] };
  for (const layer of l.layers) {
    const B = blankLayer(); B.dx = (layer.dx || 0) % 2; B.dy = (layer.dy || 0) % 2;
    const ox = Math.floor((layer.dx || 0) / 2), oy = Math.floor((layer.dy || 0) / 2);
    layer.rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === 'X' && r + oy < 10 && c + ox < 8) B.cells[r + oy][c + ox] = true; });
    e.layers.push(B);
  }
  return e;
}

// ---------- Test ----------
function test(body) {
  const S = A.S;
  const btn = (label, fn, cls = '') => { const b = h(`<button class="${cls}">${label}</button>`); b.onclick = fn; return b; };
  const needGame = (fn) => () => { if (!S.game || S.game.over || S.screen !== 'game') { A.toast('Start a game first (Tune → Open a test board)'); return; } fn(); };
  const wrap = h(`<div class="grid2"></div>`);
  wrap.append(
    btn('Almost win (leave 4)', needGame(() => autoPlay(4))),
    btn('Win now', needGame(() => autoPlay(0))),
    btn('Play one good move', needGame(() => autoPlay(-1))),
    btn('Auto-solve (watch)', needGame(watchSolve)),
    btn('Force a dead end', needGame(forceDeadEnd)),
    btn('Fill tray (test losing)', needGame(fillTray)),
    btn('Hint', needGame(A.hint)),
    btn('Shuffle (not counted)', needGame(() => A.doShuffle(false))),
    btn('Can this be solved?', needGame(checkSolvable)),
    btn(S.debugFree ? 'Hide free/stuck outlines' : 'Show free/stuck outlines', () => { S.debugFree = !S.debugFree; A.refresh(); render(); }),
    btn('Show how-to card', () => document.querySelector('#btnHow').click()),
  );
  body.appendChild(wrap);
  // ---- Phases ----
  const PH = A.phases, C = S.custom;
  const cur = PH.phaseOf(S.progress.lvl), open = A.phaseOpen(cur.P);
  body.appendChild(h(`<h4>Phases (one new phase a week)</h4><p class="note">Mom is on <b>Phase ${cur.phase + 1} (${PH.PHASES[cur.phase].name}), level ${cur.k} of ${PH.PER_PHASE}</b>${cur.cycle ? `, round ${cur.cycle + 1}` : ''}. ${open.ok ? 'It’s open.' : `It opens ${open.when}.`}</p>`));
  const pt = h(`<div class="grid2"></div>`);
  const tog = (label, get, set) => { const b = h(`<button class="${get() ? 'on' : ''}">${get() ? '✓ ' : ''}${label}</button>`); b.onclick = () => { set(!get()); A.saveAll(); render(); }; pt.appendChild(b); };
  tog('Weekly limit', () => C.weeklyLimit !== false, v => C.weeklyLimit = v);
  tog('Phase colors in game', () => C.phaseThemes !== false, v => C.phaseThemes = v);
  pt.appendChild(btn('Open next phase now', () => {
    const P = cur.P + (open.ok ? 1 : 0);
    if (S.progress.lvl < PH.firstLevelOf(P)) S.progress.lvl = PH.firstLevelOf(P);
    S.progress.phaseStarted[P - 1] = -1; A.saveAll(); A.toast(`Phase ${PH.phaseOf(PH.firstLevelOf(P)).phase + 1} is open`); render();
  }));
  pt.appendChild(btn('⭐ Weekly Special', () => { setSize('mini'); A.startWeekly(); }));
  body.appendChild(pt);
  const prog = h(`<div class="grid2"><label class="f">Phase (1–5)<input type="number" inputmode="numeric" min="1" max="5" value="${cur.phase + 1}"></label><label class="f">Level in phase (1–21)<input type="number" inputmode="numeric" min="1" max="21" value="${cur.k}"></label></div>`);
  const [pIn, kIn] = prog.querySelectorAll('input');
  const lvFrom = () => PH.firstLevelOf(cur.cycle * PH.PHASES.length + Math.max(1, Math.min(5, +pIn.value || 1)) - 1) + Math.max(1, Math.min(21, +kIn.value || 1)) - 1;
  const lv = { get value() { return lvFrom(); } };
  pIn.onchange = kIn.onchange = () => { S.progress.lvl = lvFrom(); A.saveAll(); };
  body.appendChild(prog);
  const jump = h(`<div class="grid2"><button>▶ Play that level</button><button>👀 Levels screen</button></div>`);
  jump.children[0].onclick = () => { S.progress.lvl = Math.max(S.progress.lvl, lv.value); A.saveAll(); setSize('mini'); A.startLevel(lv.value); };
  jump.children[1].onclick = () => A.go('levels');
  body.appendChild(jump);
  body.appendChild(h(`<h4>Stress test the dealer</h4><p class="note">Deals 200 boards of every shape and proves each one can be solved.</p>`));
  const out = h(`<pre class="note" style="white-space:pre-wrap"></pre>`);
  body.appendChild(btn('Run deal test', () => { out.textContent = 'Running…'; setTimeout(() => dealTest(out), 30); }));
  body.appendChild(out);
  body.appendChild(h(`<h4>Danger zone</h4>`));
  body.appendChild(btn('Reset ALL progress', async () => {
    if (!await A.ask('Erase phase progress, stars, photos unlocked, wins and daily streak on this phone?', 'Erase')) return;
    Object.keys(S.progress).forEach(k => delete S.progress[k]);
    Object.assign(S.progress, { v: 3, lvl: 1, photoBonus: 0, stars: {}, best: {}, wins: 0, daily: { done: {}, streak: 0, last: '' }, phaseStarted: {}, weekly: {}, played: {} }); A.saveAll(); A.toast('Progress reset'); render();
  }, 'warn'));
}

function autoPlay(leave) {
  const g = A.S.game, E = A.engine;
  if (g.tray.length) { A.toast('Empty the tray first (match or undo the held tiles)'); return; }
  const path = E.solve(g.board, g.alive, g.faces, 50000) || [];
  if (!path.length) { A.toast('Solver could not find a path — try Shuffle'); return; }
  const left = g.alive.reduce((a, b) => a + b, 0);
  const steps = leave < 0 ? 1 : Math.max(0, (left - leave) / 2);
  if (leave === 0) setSize('mini');
  for (let k = 0; k < steps && k < path.length; k++) A.removePair(path[k][0], path[k][1], true);
}

function watchSolve() {
  const g = A.S.game, E = A.engine;
  if (g.tray.length) { A.toast('Empty the tray first (match or undo the held tiles)'); return; }
  const path = E.solve(g.board, g.alive, g.faces, 50000);
  if (!path) { A.toast('No solution from here'); return; }
  setSize('mini');
  let k = 0;
  const step = () => { if (k >= path.length || A.S.game !== g || g.over) return; A.removePair(path[k][0], path[k][1]); k++; setTimeout(step, 260); };
  step();
}

function forceDeadEnd() {
  const g = A.S.game, E = A.engine;
  const ids = []; for (let i = 0; i < g.board.n; i++) if (g.alive[i]) ids.push(i);
  const r = E.rng(Date.now());
  for (let tries = 0; tries < 400; tries++) {
    const f = ids.map(i => g.faces[i]);
    for (let i = f.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [f[i], f[j]] = [f[j], f[i]]; }
    const faces = g.faces.slice(); ids.forEach((id, k) => faces[id] = f[k]);
    if (!E.availableMoves(g.board, g.alive, faces).length) {
      g.faces = faces; A.tileEls.forEach((el, i) => el.firstChild.className = 'face f-' + faces[i]);
      A.refresh(); setSize('mini'); A.toast('Dead end made — Hint should point at a tile to hold');
      setTimeout(() => A.hint(), 600);
      return;
    }
  }
  A.toast('Couldn’t make a dead end with these tiles — use “Almost win” first');
}

// Hold free tiles that don't match each other until the last space is all that's left.
function fillTray() {
  const g = A.S.game, E = A.engine, n = A.traySize();
  const held = new Set(g.tray.map(i => E.matchKey(g.faces[i])));
  for (let i = 0; i < g.board.n && g.tray.length < n - 1; i++) {
    if (!g.alive[i] || !E.isFree(g.board, i, g.alive) || held.has(E.matchKey(g.faces[i]))) continue;
    held.add(E.matchKey(g.faces[i])); g.alive[i] = 0; g.tray.push(i); g.history.push({ k: 'hold', id: i });
    A.tileEls[i].classList.add('removed');
  }
  A.refresh(); setSize('mini');
  A.toast(`Tray has ${g.tray.length} of ${n}. Tap one more non-matching tile to see the losing card.`, 3500);
}

function checkSolvable() {
  const g = A.S.game, E = A.engine;
  const t0 = performance.now();
  const p = E.solve(g.board, g.alive, g.faces, 200000);
  const ms = Math.round(performance.now() - t0);
  A.toast(p ? `Solvable ✓ (${p.length} moves, ${ms} ms)` : p === null ? 'Not solvable from here ✗' : `Gave up after ${ms} ms (too big to check)`, 3500);
}

function dealTest(out) {
  const E = A.engine, Ls = A.allLayouts();
  const lines = [];
  for (const L of Ls) {
    const pos = A.layouts.positionsOf(L), b = E.makeBoard(pos);
    let fails = 0, unsolved = 0;
    const t0 = performance.now();
    for (let s = 0; s < 200; s++) {
      const d = E.deal(b, s * 7 + 1, s % 3);
      if (!d) { fails++; continue; }
      const alive = new Uint8Array(b.n).fill(1);
      for (const [a, c] of d.solution) {
        if (!E.isFree(b, a, alive) || !E.isFree(b, c, alive) || E.matchKey(d.faces[a]) !== E.matchKey(d.faces[c])) { unsolved++; break; }
        alive[a] = 0; alive[c] = 0;
      }
    }
    lines.push(`${fails + unsolved ? '✗' : '✓'} ${L.name}: ${pos.length} tiles, ${fails} failed, ${unsolved} bad, ${Math.round(performance.now() - t0)} ms`);
  }
  out.textContent = lines.join('\n');
}

// ---------- Share & backup ----------
async function share(body) {
  const S = A.S;
  const dev = await devServer();
  if (tab !== 'share') return; // user switched tabs while we were checking

  body.appendChild(h(`<h4>Send your tweaks to Claude</h4><p class="note">Sends sliders, words, themes, tile sets and layouts (no photos). Claude makes them the built-in defaults.</p>`));
  const forClaude = () => {
    const changed = {}; for (const k in S.tuning) if (S.tuning[k] !== A.DEFAULT_TUNING[k]) changed[k] = S.tuning[k];
    return JSON.stringify({ kind: 'mahjong-settings', version: A.VERSION, sent: new Date().toISOString(), tuning: changed, settings: S.settings, custom: S.custom }, null, 1);
  };
  const sc = h(`<div class="grid2"><button class="on" ${dev ? '' : 'disabled'}>📨 Send to my Mac</button><button>📋 Copy instead</button></div>`);
  sc.children[0].onclick = async () => {
    const ok = await post('claude-settings', forClaude());
    A.toast(ok ? 'Sent ✓ — tell Claude “check the studio inbox”' : 'Couldn’t reach the Mac', 3500);
  };
  sc.children[1].onclick = () => copyText(forClaude());
  body.appendChild(sc);
  if (!dev) body.appendChild(h(`<p class="note">“Send to my Mac” works when the game is opened from your Mac over Wi-Fi. Otherwise Copy, then paste it to Claude.</p>`));

  body.appendChild(h(`<h4>Studio pack — move everything to Mom’s phone</h4><p class="note">One file with photos, captions, notes, themes, tile sets, layouts, words and sliders.</p>`));
  const incl = h(`<label class="chk"><input type="checkbox"> Also include game progress (levels, stars, wins)</label>`);
  body.appendChild(incl);
  const ex = h(`<div class="grid2"><button class="on">📤 Save / send pack</button><button ${dev ? '' : 'disabled'}>📨 Put pack on my Mac</button></div>`);
  ex.children[0].onclick = async () => { const json = await makePack(incl.querySelector('input').checked); await offerFile(json); };
  ex.children[1].onclick = async () => {
    const ok = await post('studio-pack', await makePack(incl.querySelector('input').checked));
    A.toast(ok ? 'Pack saved on the Mac ✓' : 'Couldn’t reach the Mac', 3000);
  };
  body.appendChild(ex);
  const imp = h(`<div class="grid2" style="margin-top:8px"><button>📥 Open a pack file</button><button ${dev ? '' : 'disabled'}>📥 Load pack from my Mac</button></div>`);
  const file = h(`<input type="file" accept=".json,application/json,text/plain" style="display:none">`);
  imp.children[0].onclick = () => file.click();
  file.onchange = async () => { if (file.files[0]) importPack(await file.files[0].text()); };
  imp.children[1].onclick = async () => {
    try { const r = await fetch('/api/inbox/studio-pack.json', { cache: 'no-store' }); if (!r.ok) throw 0; importPack(await r.text()); }
    catch { A.toast('No pack on the Mac yet — “Put pack on my Mac” first'); }
  };
  body.append(imp, file);
  body.appendChild(h(`<p class="note">iPhone tip: Safari and the home-screen icon keep <b>separate</b> saves. Set up Mom’s photos <b>inside the home-screen icon</b>, or move them in with a pack.</p>`));

  body.appendChild(h(`<h4>This phone</h4>`));
  const door = h(`<label class="chk"><input type="checkbox" ${A.load('studioDoor', false) ? 'checked' : ''}> Show a 🛠 studio button on this phone (turn off before handing it to Mom)</label>`);
  door.querySelector('input').onchange = (e) => { A.save('studioDoor', e.target.checked); A.updateStudioDoor(); };
  body.appendChild(door);
  body.appendChild(h(`<p class="note">Running from: ${dev ? '🖥 your Mac (Wi-Fi test copy)' : inEmbed() ? 'the Claude preview (saving files and sharing are blocked here)' : esc(location.host || 'this file')}. Version ${A.VERSION}.</p>`));
  body.appendChild(h(`<p class="note">Studio doors: Settings → tap “Version” 7 times fast · tap the home logo 7 times · add ?studio to the address.</p>`));

  body.appendChild(h(`<h4>Factory reset the look</h4>`));
  const fr = h(`<button class="warn" style="width:100%">Reset sliders, colors and tile style</button>`);
  fr.onclick = async () => {
    if (!await A.ask('Put sliders, colors and tile style back to how they shipped? Progress, photos, words and saved themes stay.', 'Reset')) return;
    Object.assign(S.tuning, A.DEFAULT_TUNING); Object.assign(S.settings, A.DEFAULT_SETTINGS); A.saveAll(); A.applyLook(); render();
  };
  body.appendChild(fr);
}

async function post(name, json) {
  try { const r = await fetch(`/api/inbox/${name}.json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: json }); return r.ok; }
  catch { return false; }
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); A.toast('Copied — paste it to Claude'); return; } catch { }
  const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
  let ok = false; try { ok = document.execCommand('copy'); } catch { }
  ta.remove();
  if (ok) A.toast('Copied — paste it to Claude');
  else A.modal(`<h2>Copy this</h2><p>Press and hold → Select All → Copy.</p><textarea style="width:100%;height:40vh;font-size:12px">${esc(text)}</textarea><div class="btns"><button class="primary" id="mOk">Done</button></div>`, s => s.querySelector('#mOk').onclick = A.closeModal);
}

async function makePack(withProgress) {
  const S = A.S;
  const photos = [];
  for (const it of album.items()) photos.push({ ...it, data: await album.photo(it.id) });
  const bgs = {};
  for (const t of S.custom.themes || []) if (t.bgPhoto) bgs[t.id] = await idbGet('bg:' + t.id);
  const pack = { kind: 'mahjong-studio-pack', v: 2, made: new Date().toISOString(), tuning: S.tuning, custom: S.custom, settings: { theme: S.settings.theme, tileSet: S.settings.tileSet }, photos, bgs };
  if (withProgress) pack.progress = S.progress;
  return JSON.stringify(pack);
}

async function offerFile(json) {
  const name = `mahjong-pack-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([json], { type: 'application/json' });
  const file = new File([blob], name, { type: 'application/json' });
  if (window.isSecureContext && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Mahjong studio pack' }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  if (inEmbed()) { A.toast('Saving files is blocked in the Claude preview — use the Wi-Fi link', 3500); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  A.toast(`Saved ${name} (${(json.length / 1048576).toFixed(1)} MB) — find it in Files`, 3500);
}

async function importPack(text) {
  let pack;
  try { pack = JSON.parse(text); if (pack.kind !== 'mahjong-studio-pack') throw 0; }
  catch { A.toast('That file isn’t a studio pack'); return; }
  const photos = pack.photos || [];
  const sum = [`${photos.length} photo${photos.length === 1 ? '' : 's'}`, `${(pack.custom?.themes || []).length} theme(s)`, `${(pack.custom?.pictureSets || []).length} tile set(s)`, `${(pack.custom?.layouts || []).length} layout(s)`];
  const go = await A.ask(`Bring in this pack? It has ${sum.join(', ')}, plus words and sliders. Photos and themes already here are kept.${pack.progress ? ' It also has game progress — that’s asked next.' : ''}`, 'Import');
  if (!go) return;
  const S = A.S;
  Object.assign(S.tuning, pack.tuning || {});
  const c = pack.custom || {};
  const mergeById = (mine = [], theirs = []) => mine.filter(x => !theirs.some(y => y.id === x.id)).concat(theirs);
  Object.assign(S.custom, c, {
    themes: mergeById(S.custom.themes, c.themes), layouts: mergeById(S.custom.layouts, c.layouts), pictureSets: mergeById(S.custom.pictureSets, c.pictureSets),
  });
  Object.assign(S.settings, pack.settings || {});
  for (const [id, data] of Object.entries(pack.bgs || {})) if (data) await idbSet('bg:' + id, data);
  const list = album.items();
  let added = 0;
  for (const p of photos) {
    const { data, ...meta } = p;
    if (!data) continue;
    await idbSet('photo:' + p.id, data);
    const k = list.findIndex(x => x.id === p.id);
    if (k >= 0) list[k] = { ...list[k], ...meta }; else { list.push(meta); added++; }
  }
  album.setItems(list);
  if (pack.progress && await A.ask('Also replace the game progress on this phone (levels, stars, puzzles solved) with the one in the pack?', 'Replace progress', 'Keep this phone’s')) S.progress = pack.progress;
  A.saveAll(); await A.applyLook(); A.renderCurrent(); render();
  A.toast(`Imported ✓ ${added} new photo${added === 1 ? '' : 's'}`, 3000);
}
