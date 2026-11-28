import { makeBoard, deal, isFree, availableMoves, shuffleRemaining, solve, matchKey, hashStr, rng } from './engine.js';
import { LAYOUTS, LADDER, positionsOf, levelInfo, findLayout } from './layouts.js';
import { installFaces, PICTURE_SETS } from './tiles.js';
import { THEMES, applyTheme } from './themes.js';
import { load, save, remove, idbGet } from './store.js';
import { album, postcardSVG } from './album.js';
import { sfx, setSound, buzz } from './audio.js';

export const VERSION = '1.0';

// Everything the studio can tune. "Copy settings for Claude" in the studio exports this,
// so good values can be baked in here as the new defaults.
export const DEFAULT_TUNING = {
  tileScale: 1,      // 1 = as big as fits
  maxTile: 92,       // px, largest tile width (tablets)
  ratio: 1.36,       // tile height / width
  depth: 0.13,       // how far each layer lifts, × tile width
  thick: 0.12,       // tile thickness, × tile width
  radius: 0.12,      // corner rounding
  shadow: 0.35,      // drop shadow strength
  dim: 0.32,         // how dark blocked tiles get
  anim: 1,           // animation speed multiplier (higher = slower)
  sparks: 10,        // sparkles per match
  boardPad: 6,       // px around the board
};

export const DEFAULT_SETTINGS = { theme: 'jade', tileSet: 'classic', corners: true, dim: true, sound: true, volume: 0.6, haptics: true };

export const DEFAULT_CUSTOM = {
  title: 'Tea Garden', subtitle: 'Mahjong', greeting: 'Welcome back!',
  winMessages: ['Well done!', 'Beautiful!', 'Wonderful!', 'You did it!'],
  albumTitle: 'Memory Lane', albumEvery: 2, albumStart: 0, postcards: true,
  themes: [], layouts: [], pictureSets: [],
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

export const S = {
  settings: { ...DEFAULT_SETTINGS, ...load('settings', {}) },
  tuning: { ...DEFAULT_TUNING, ...load('tuning', {}) },
  custom: { ...DEFAULT_CUSTOM, ...load('custom', {}) },
  progress: { level: 1, stars: {}, best: {}, wins: 0, daily: { done: {}, streak: 0, last: '' }, ...load('progress', {}) },
  game: null,
  screen: 'home',
  prevScreen: 'home',
  debugFree: false,
};

export function saveAll() {
  // only slider values that differ from the defaults are kept, so new defaults still reach this phone
  const diff = {}; for (const k in S.tuning) if (S.tuning[k] !== DEFAULT_TUNING[k]) diff[k] = S.tuning[k];
  save('settings', S.settings); save('tuning', diff); save('custom', S.custom); save('progress', S.progress);
}

// ---------- Look ----------
export function allThemes() { return THEMES.concat(S.custom.themes || []); }
export function allLayouts() { return LAYOUTS.concat(S.custom.layouts || []); }

let bgPhotoUrl = null;
export async function applyLook() {
  const t = allThemes().find(x => x.id === S.settings.theme) || THEMES[0];
  bgPhotoUrl = t.bgPhoto ? await idbGet('bg:' + t.id) : null;
  applyTheme(t, bgPhotoUrl);
  const custom = (S.custom.pictureSets || []).find(p => p.id === S.settings.tileSet);
  installFaces(custom ? 'custom' : S.settings.tileSet, S.settings.corners, custom ? custom.pics : null);
  const st = document.documentElement.style;
  st.setProperty('--anim', S.tuning.anim);
  st.setProperty('--dim', S.tuning.dim);
  st.setProperty('--radius', S.tuning.radius);
  st.setProperty('--shadow', S.tuning.shadow);
  st.setProperty('--bgDim', t.bgPhoto ? (t.bgDim ?? 0.25) : 0);
  document.body.classList.toggle('dimOn', !!S.settings.dim);
  setSound(S.settings.sound, S.settings.volume);
  if (S.game) layoutBoard();
}

// ---------- Screens ----------
export function go(name) {
  if (name !== 'settings') S.prevScreen = name;
  S.screen = name;
  $$('.screen').forEach(s => s.classList.toggle('active', s.id === name));
  if (name === 'home') renderHome();
  if (name === 'levels') renderLevels();
  if (name === 'free') renderFree();
  if (name === 'album') renderAlbum();
  if (name === 'settings') renderSettings();
  if (name === 'game') requestAnimationFrame(layoutBoard);
}

function toast(msg, ms = 2200) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
export { toast };

export function modal(html, onReady) {
  $('#sheet').innerHTML = html;
  $('#modal').classList.remove('hidden');
  onReady && onReady($('#sheet'));
}
export function closeModal() { $('#modal').classList.add('hidden'); }

// In-page yes/no (the browser's confirm() is blocked in some places, like embedded previews).
export function ask(question, yes = 'Yes', no = 'Cancel') {
  return new Promise(res => modal(`<p style="font-size:18px">${esc(question)}</p><div class="btns"><button class="primary" id="aYes">${esc(yes)}</button><button id="aNo">${esc(no)}</button></div>`, (s) => {
    s.querySelector('#aYes').onclick = () => { closeModal(); res(true); };
    s.querySelector('#aNo').onclick = () => { closeModal(); res(false); };
  }));
}

// ---------- Home ----------
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }

function renderHome() {
  $('#greeting').textContent = S.custom.greeting || '';
  $('#homeTitle').textContent = S.custom.title || '';
  $('#homeSub').textContent = S.custom.subtitle || '';
  const saved = load('game', null);
  $('#btnContinue').classList.toggle('hidden', !saved);
  if (saved) $('#btnContinue').textContent = 'Continue ' + saved.title;
  $('#btnPlay').textContent = 'Play Level ' + S.progress.level;
  $('#btnPlay').classList.toggle('primary', !saved);
  const done = S.progress.daily.done[today()];
  $('#dailyNote').textContent = done ? '✓ Done today' : (S.progress.daily.streak > 1 ? `${S.progress.daily.streak} days in a row` : 'New today');
  const unlocked = unlockedCount();
  $('#albumName').textContent = S.custom.albumTitle || 'Memory Lane';
  $('#albumNote').textContent = unlocked ? `${unlocked} saved` : '';
  showInstallTip();
}

function showInstallTip() {
  const tip = $('#installTip');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const inFrame = window.self !== window.top;
  if (standalone || inFrame || load('tipDismissed', false) || !(ios || /Android/.test(navigator.userAgent))) { tip.classList.add('hidden'); return; }
  tip.innerHTML = ios
    ? `<div>📲 <b>Add to Home Screen:</b> tap Share <b>⬆︎</b>, then <b>Add to Home Screen</b>. Do it before you play so your progress lives in the icon.</div><button id="tipOk">Got it</button>`
    : `<div>📲 <b>Add to Home Screen:</b> tap the <b>⋮</b> menu, then <b>Add to Home screen</b>.</div><button id="tipOk">Got it</button>`;
  tip.classList.remove('hidden');
  $('#tipOk').onclick = () => { save('tipDismissed', true); tip.classList.add('hidden'); };
}

// ---------- Levels ----------
function renderLevels() {
  const grid = $('#levelGrid');
  const max = Math.max(S.progress.level + 8, 26);
  let html = '';
  for (let n = 1; n <= max; n++) {
    const locked = n > S.progress.level;
    const st = S.progress.stars[n] || 0;
    const info = levelInfo(n);
    html += `<button class="lvl ${locked ? 'locked' : ''} ${n === S.progress.level ? 'current' : ''}" data-n="${n}" ${locked ? 'disabled' : ''}>${locked ? '🔒' : n}<small>${'★'.repeat(st)}</small><span class="ln">${locked ? '' : info.layout.name}</span></button>`;
  }
  grid.innerHTML = html;
  grid.onclick = (e) => { const b = e.target.closest('.lvl'); if (b && !b.disabled) startLevel(+b.dataset.n); };
  const cur = grid.querySelector('.current'); cur && cur.scrollIntoView({ block: 'center' });
}

// ---------- Free play ----------
let freeDiff = 0;
function renderFree() {
  $$('#freeDiff button').forEach(b => { b.classList.toggle('on', +b.dataset.d === freeDiff); b.onclick = () => { freeDiff = +b.dataset.d; renderFree(); }; });
  const list = $('#freeList');
  list.innerHTML = '';
  for (const lay of allLayouts()) {
    const pos = positionsOf(lay);
    const b = document.createElement('button');
    b.className = 'layout-card';
    b.appendChild(previewCanvas(pos));
    b.insertAdjacentHTML('beforeend', `<span>${lay.name}</span><small>${pos.length} tiles${lay.wide ? ' · best sideways' : ''}</small>`);
    b.onclick = () => startGame({ mode: 'free', layoutId: lay.id, title: lay.name, seed: (Math.random() * 1e9) | 0, difficulty: freeDiff });
    list.appendChild(b);
  }
}

export function previewCanvas(pos, w = 140, h = 110) {
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * dpr; c.height = h * dpr;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  if (!pos.length) return c;
  const minX = Math.min(...pos.map(p => p.x)), maxX = Math.max(...pos.map(p => p.x)) + 2;
  const minY = Math.min(...pos.map(p => p.y)), maxY = Math.max(...pos.map(p => p.y)) + 2;
  const s = Math.min((w - 8) / (maxX - minX), (h - 8) / ((maxY - minY) * 1.3));
  const ox = (w - (maxX - minX) * s) / 2, oy = (h - (maxY - minY) * s * 1.3) / 2;
  [...pos].sort((a, b) => a.z - b.z).forEach(p => {
    const x = ox + (p.x - minX) * s - p.z * 2, y = oy + (p.y - minY) * s * 1.3 - p.z * 2;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 1.5, y + 1.5, s * 2 - 1, s * 2.6 - 1);
    g.fillStyle = `hsl(45, 60%, ${92 - p.z * 7}%)`; g.fillRect(x, y, s * 2 - 1, s * 2.6 - 1);
  });
  return c;
}

// ---------- Album ----------
export function unlockedCount() {
  const n = (S.custom.albumStart || 0) + Math.floor((S.progress.wins || 0) / Math.max(1, S.custom.albumEvery || 2));
  return S.custom.postcards === false ? Math.min(n, album.items().length) : n;
}
export function albumCards(total) { return album.cards(total, S.custom.postcards !== false); }

// How a card's picture sits in its frame: fill the frame (cropped) or show the whole photo.
export function picStyle(card) {
  if (card.kind !== 'photo') return '';
  return `background-size:${card.fit === 'contain' ? 'contain' : 'cover'};background-position:${card.pos || '50% 50%'};background-color:#f1ece0`;
}

async function cardImage(card) {
  if (card.kind === 'photo') return await album.photo(card.id);
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(postcardSVG(card.i));
}

async function renderAlbum() {
  const title = S.custom.albumTitle || 'Memory Lane';
  $('#albumTitle').textContent = title;
  const n = unlockedCount();
  const every = Math.max(1, S.custom.albumEvery || 2);
  const cards = albumCards(Math.max(24, n + 6));
  const more = n < cards.length;
  $('#albumIntro').textContent = !cards.length ? 'Your album is waiting for its first photos.'
    : n ? `You've saved ${n} ${n === 1 ? 'memory' : 'memories'}.${more ? ` Every ${every} puzzles you solve adds another.` : ''}` : `Solve ${every} puzzles to add your first memory.`;
  const grid = $('#albumGrid');
  grid.innerHTML = '';
  for (let k = 0; k < cards.length; k++) {
    const el = document.createElement('button');
    if (k < n) {
      el.className = 'card';
      el.innerHTML = `<div class="pic" style="${picStyle(cards[k])}"></div>${esc(cards[k].caption) || '&nbsp;'}`;
      cardImage(cards[k]).then(u => { if (u) el.querySelector('.pic').style.backgroundImage = `url("${u}")`; });
      el.onclick = () => showMemory(cards[k]);
    } else {
      el.className = 'card locked';
      const need = (k + 1 - (S.custom.albumStart || 0)) * every - (S.progress.wins || 0);
      el.innerHTML = `<div class="pic">${k === n ? '🎁' : '🔒'}</div>${k === n ? `${need} more ${need === 1 ? 'puzzle' : 'puzzles'}` : '&nbsp;'}`;
    }
    grid.appendChild(el);
  }
}

export function esc(s) { return String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

export async function showMemory(card, isNew) {
  const url = await cardImage(card);
  modal(`${isNew ? '<p style="margin:0;font-weight:700;color:#b07a00">A new memory!</p>' : ''}<div class="memory" style="${picStyle(card)};background-image:url('${url}')"></div>${card.caption ? `<h2>${esc(card.caption)}</h2>` : ''}${card.note ? `<p class="mnote">${esc(card.note)}</p>` : ''}<div class="btns"><button class="primary" id="mOk">Lovely</button></div>`,
    (s) => { s.querySelector('#mOk').onclick = closeModal; });
}

// ---------- Settings ----------
function renderSettings() {
  const tl = $('#themeList'); tl.innerHTML = '';
  for (const t of allThemes()) {
    const b = document.createElement('button');
    b.className = 'swatch' + (t.id === S.settings.theme ? ' on' : '');
    b.innerHTML = `<div class="sw" style="background:linear-gradient(${t.bgTop},${t.bgBottom})"><i style="background:${t.tileFace}"></i><i style="background:${t.tileFace}"></i><i style="background:${t.accent}"></i></div><span style="color:${t.text}">${esc(t.name)}</span>`;
    b.onclick = () => { S.settings.theme = t.id; saveAll(); applyLook(); renderSettings(); };
    tl.appendChild(b);
  }
  const ts = $('#tileSetList'); ts.innerHTML = '';
  const sets = [{ id: 'classic', name: 'Classic' }].concat(Object.entries(PICTURE_SETS).map(([id, v]) => ({ id, name: v.name })), (S.custom.pictureSets || []));
  for (const set of sets) {
    const b = document.createElement('button');
    b.className = 'tileset' + (set.id === S.settings.tileSet ? ' on' : '');
    b.innerHTML = `<div class="row3"><i></i><i></i><i></i></div>${esc(set.name)}`;
    ts.appendChild(b);
    b.onclick = () => { S.settings.tileSet = set.id; saveAll(); applyLook().then(renderSettings); };
    // small preview of three faces from that set
    previewFaces(set.id).then(urls => b.querySelectorAll('i').forEach((i, k) => i.style.backgroundImage = `url("${urls[k]}")`));
  }
  $('#setCorners').checked = S.settings.corners;
  $('#setDim').checked = S.settings.dim;
  $('#setSound').checked = S.settings.sound;
  $('#setVolume').value = S.settings.volume;
  $('#setHaptics').checked = S.settings.haptics;
  $('#version').textContent = 'Version ' + VERSION;
}

async function previewFaces(setId) {
  const { classicSVG, PICTURE_SETS: P, faceIndex } = await import('./tiles.js');
  const faces = ['d5', 'c3', 'rR'];
  const custom = (S.custom.pictureSets || []).find(p => p.id === setId);
  const pics = custom ? custom.pics : P[setId]?.pics;
  if (!pics) return faces.map(f => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(classicSVG(f, S.settings.corners)));
  return faces.map(f => {
    const c = document.createElement('canvas'); c.width = 60; c.height = 80;
    const g = c.getContext('2d'); g.font = "44px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(pics[faceIndex(f)], 30, 43); return c.toDataURL();
  });
}

function bindSettings() {
  $('#setCorners').onchange = (e) => { S.settings.corners = e.target.checked; saveAll(); applyLook().then(renderSettings); };
  $('#setDim').onchange = (e) => { S.settings.dim = e.target.checked; saveAll(); applyLook(); };
  $('#setSound').onchange = (e) => { S.settings.sound = e.target.checked; saveAll(); applyLook(); sfx.tap(); };
  $('#setVolume').oninput = (e) => { S.settings.volume = +e.target.value; saveAll(); applyLook(); };
  $('#setVolume').onchange = () => sfx.match();
  $('#setHaptics').onchange = (e) => { S.settings.haptics = e.target.checked; saveAll(); if (e.target.checked) buzz(20); };
  $('#settingsBack').onclick = () => go(S.prevScreen || 'home');
}

// ---------- Game ----------
export function startLevel(n) {
  const info = levelInfo(n);
  startGame({ mode: 'level', level: n, layoutId: info.layout.id, title: 'Level ' + n, seed: info.seed, difficulty: info.difficulty });
}

function startDaily() {
  const d = today();
  const h = hashStr('daily' + d);
  const id = LADDER[h % LADDER.length];
  startGame({ mode: 'daily', date: d, layoutId: id, title: 'Daily Puzzle', seed: h, difficulty: 1 });
}

export function startGame(opts, positions) {
  const layout = findLayout(opts.layoutId, S.custom.layouts);
  const pos = positions || positionsOf(layout);
  const board = makeBoard(pos);
  let seed = opts.seed, d = null;
  for (let k = 0; k < 20 && !d; k++) d = deal(board, seed + k * 101, opts.difficulty);
  if (!d) { toast('That board shape can’t be dealt. Try another.'); return; }
  S.game = {
    ...opts, layoutName: layout.name, positions: pos, board,
    faces: d.faces, solution: d.solution,
    alive: new Uint8Array(board.n).fill(1),
    history: [], sel: null, time: 0, hints: 0, shuffles: 0, over: false,
  };
  buildBoard();
  saveGame();
  go('game');
}

function resumeGame() {
  const g = load('game', null);
  if (!g) return startLevel(S.progress.level);
  const board = makeBoard(g.positions);
  S.game = { ...g, board, alive: Uint8Array.from(g.alive), sel: null, over: false };
  buildBoard();
  go('game');
}

function saveGame() {
  const g = S.game; if (!g || g.over) return;
  const { board, sel, ...rest } = g;
  save('game', { ...rest, alive: Array.from(g.alive) });
}

let tileEls = [];
function buildBoard() {
  const b = $('#board');
  b.innerHTML = '';
  tileEls = S.game.board.tiles.map((t, i) => {
    const el = document.createElement('div');
    el.className = 'tile';
    el.dataset.i = i;
    el.innerHTML = `<div class="face f-${S.game.faces[i]}"></div>`;
    if (!S.game.alive[i]) el.classList.add('removed');
    b.appendChild(el);
    return el;
  });
  layoutBoard();
  refresh();
}

export function layoutBoard() {
  const g = S.game; if (!g || !tileEls.length) return;
  const T = S.tuning;
  const wrap = $('#boardWrap');
  const pad = T.boardPad;
  const aw = wrap.clientWidth - pad * 2, ah = wrap.clientHeight - pad * 2;
  if (aw <= 0 || ah <= 0) return;
  const ts = g.board.tiles;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxZ = 0;
  for (const t of ts) { minX = Math.min(minX, t.x); maxX = Math.max(maxX, t.x); minY = Math.min(minY, t.y); maxY = Math.max(maxY, t.y); maxZ = Math.max(maxZ, t.z); }
  const cols = (maxX - minX + 2) / 2, rows = (maxY - minY + 2) / 2;
  const extra = maxZ * T.depth + T.thick;
  let W = Math.min(aw / (cols + extra), ah / (rows * T.ratio + extra));
  W = Math.min(W * T.tileScale, T.maxTile);
  const H = W * T.ratio, dz = W * T.depth, th = W * T.thick;
  const bw = cols * W + maxZ * dz + th, bh = rows * H + maxZ * dz + th;
  const b = $('#board');
  b.style.left = (pad + (aw - bw) / 2) + 'px';
  b.style.top = (pad + (ah - bh) / 2) + 'px';
  b.style.setProperty('--tw', (W - 1) + 'px');
  b.style.setProperty('--th', (H - 1) + 'px');
  b.style.setProperty('--thick', th + 'px');
  ts.forEach((t, i) => {
    const el = tileEls[i];
    el.style.left = ((t.x - minX) / 2 * W + (maxZ - t.z) * dz) + 'px';
    el.style.top = ((t.y - minY) / 2 * H + (maxZ - t.z) * dz) + 'px';
    el.style.zIndex = t.z * 2000 + (t.y - minY) * 40 + (t.x - minX);
  });
}

function refresh() {
  const g = S.game;
  for (let i = 0; i < g.board.n; i++) {
    const el = tileEls[i];
    if (!g.alive[i]) continue;
    const free = isFree(g.board, i, g.alive);
    el.classList.toggle('blocked', !free);
    el.classList.toggle('sel', g.sel === i);
    el.classList.toggle('debug-free', S.debugFree && free);
    el.classList.toggle('debug-blocked', S.debugFree && !free);
  }
  updateInfo();
  $('#btnUndo').disabled = !g.history.length;
}

function movesLeft() { return availableMoves(S.game.board, S.game.alive, S.game.faces).length; }

function fmtTime(s) { const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; }

function updateInfo() {
  const g = S.game; if (!g) return;
  const left = g.alive.reduce((a, b) => a + b, 0);
  $('#gameName').textContent = g.title;
  const m = movesLeft();
  $('#gameInfo').textContent = `${fmtTime(g.time)} · ${left} tiles · ${m} ${m === 1 ? 'match' : 'matches'}`;
}

let blockedTips = 0;
function onTap(i) {
  const g = S.game; if (!g || g.over || !g.alive[i]) return;
  if (!isFree(g.board, i, g.alive)) {
    tileEls[i].classList.remove('shake'); void tileEls[i].offsetWidth; tileEls[i].classList.add('shake');
    sfx.nope();
    if (blockedTips++ < 2) toast('That tile is stuck — it needs an open left or right side.');
    return;
  }
  if (S.settings.haptics) buzz(8);
  if (g.sel === null) { g.sel = i; sfx.tap(); }
  else if (g.sel === i) { g.sel = null; sfx.tap(); }
  else if (matchKey(g.faces[g.sel]) === matchKey(g.faces[i])) { const a = g.sel; g.sel = null; removePair(a, i); return; }
  else { g.sel = i; sfx.tap(); }
  refresh();
}

export function removePair(a, b, quiet) {
  const g = S.game;
  g.alive[a] = 0; g.alive[b] = 0;
  g.history.push([a, b]);
  for (const i of [a, b]) {
    const el = tileEls[i];
    el.classList.remove('sel', 'hint');
    el.classList.add('gone');
    if (!quiet) sparks(el);
    setTimeout(() => { if (!g.alive[i]) el.classList.add('removed'); }, 300 * S.tuning.anim);
  }
  if (!quiet) { sfx.match(); if (S.settings.haptics) buzz(18); }
  refresh();
  saveGame();
  afterMove();
}

function afterMove() {
  const g = S.game;
  const left = g.alive.reduce((x, y) => x + y, 0);
  if (left === 0) return setTimeout(win, 350 * S.tuning.anim);
  if (movesLeft() === 0) setTimeout(noMoves, 450 * S.tuning.anim);
}

function sparks(el) {
  const r = el.getBoundingClientRect();
  const fx = $('#fx');
  for (let k = 0; k < S.tuning.sparks; k++) {
    const s = document.createElement('div');
    s.className = 'spark';
    const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 40;
    s.style.left = (r.left + r.width / 2 - 5) + 'px'; s.style.top = (r.top + r.height / 2 - 5) + 'px';
    s.style.setProperty('--sx', Math.cos(a) * d + 'px'); s.style.setProperty('--sy', Math.sin(a) * d + 'px');
    if (k % 3 === 0) s.style.background = '#fff';
    fx.appendChild(s);
    setTimeout(() => s.remove(), 700 * S.tuning.anim);
  }
}

function undo() {
  const g = S.game; if (!g || !g.history.length || g.over) return;
  const [a, b] = g.history.pop();
  for (const i of [a, b]) { g.alive[i] = 1; tileEls[i].classList.remove('removed', 'gone'); }
  g.sel = null; sfx.tap();
  refresh(); saveGame();
}

export function hint() {
  const g = S.game; if (!g || g.over) return;
  const moves = availableMoves(g.board, g.alive, g.faces);
  if (!moves.length) return noMoves();
  const path = solve(g.board, g.alive, g.faces, 4000);
  const m = (path && path[0]) || moves[0];
  g.hints++;
  g.sel = null;
  tileEls.forEach(el => el.classList.remove('hint'));
  for (const i of m) { void tileEls[i].offsetWidth; tileEls[i].classList.add('hint'); }
  setTimeout(() => m.forEach(i => tileEls[i].classList.remove('hint')), 2600 * S.tuning.anim);
  sfx.hint(); refresh(); saveGame();
}

export function doShuffle(count = true) {
  const g = S.game; if (!g || g.over) return;
  const res = shuffleRemaining(g.board, g.alive, g.faces, (Math.random() * 1e9) | 0);
  if (count) g.shuffles++;
  g.sel = null;
  const live = tileEls.filter((el, i) => g.alive[i]);
  live.forEach(el => { el.style.opacity = '0'; el.style.transform = 'scale(.85) rotate(4deg)'; });
  sfx.shuffle();
  setTimeout(() => {
    g.faces = res.faces;
    tileEls.forEach((el, i) => { el.firstChild.className = 'face f-' + g.faces[i]; });
    live.forEach(el => { el.style.opacity = ''; el.style.transform = ''; });
    refresh(); saveGame();
    if (!res.solvable) toast('These last tiles are stacked so they can’t all be matched.');
    else afterMove();
  }, 250 * S.tuning.anim);
}

function noMoves() {
  const g = S.game; if (!g || g.over || movesLeft() > 0) return;
  modal(`<h2>No more matches</h2><p>No pairs are free right now. Mix up the tiles and keep going — it’s free.</p><div class="btns"><button class="primary" id="mShuf">🔀 Shuffle tiles</button><button id="mUndo">↶ Undo last match</button></div>`, (s) => {
    s.querySelector('#mShuf').onclick = () => { closeModal(); doShuffle(); };
    s.querySelector('#mUndo').onclick = () => { closeModal(); undo(); };
  });
}

function starsFor(g) { const h = g.hints + g.shuffles; return h === 0 ? 3 : h <= 2 ? 2 : 1; }

export function win() {
  const g = S.game; if (!g || g.over) return;
  g.over = true;
  remove('game');
  const P = S.progress;
  const before = unlockedCount();
  P.wins = (P.wins || 0) + 1;
  const stars = starsFor(g);
  const msgs = (S.custom.winMessages || []).filter(Boolean);
  let title = msgs.length ? msgs[Math.floor(Math.random() * msgs.length)] : 'Well done!';
  let note = '';
  if (g.mode === 'level') {
    P.stars[g.level] = Math.max(P.stars[g.level] || 0, stars);
    const prevBest = P.best[g.level];
    if (!prevBest || g.time < prevBest) { P.best[g.level] = g.time; if (prevBest) note = 'New best time!'; }
    P.level = Math.max(P.level, g.level + 1);
  } else if (g.mode === 'daily') {
    if (!P.daily.done[g.date]) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      const yd = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
      P.daily.streak = P.daily.done[yd] ? (P.daily.streak || 0) + 1 : 1;
      P.daily.done[g.date] = true;
    }
    title = 'Daily puzzle solved! ' + title;
    note = P.daily.streak > 1 ? `${P.daily.streak} days in a row ☀️` : 'Come back tomorrow for a new one.';
  }
  saveAll();
  sfx.win(); confetti();
  const after = unlockedCount();
  const newCard = after > before ? albumCards(after + 1)[after - 1] : null;
  const starHtml = [1, 2, 3].map(k => `<span class="${k <= stars ? '' : 'off'}">★</span>`).join('');
  const nextBtn = g.mode === 'level' ? `<button class="${newCard ? '' : 'primary'}" id="mNext">Next: Level ${g.level + 1}</button>` : `<button class="${newCard ? '' : 'primary'}" id="mAgain">Play another</button>`;
  setTimeout(() => {
    modal(`<h2>${title}</h2><div class="stars">${starHtml}</div><p>Time ${fmtTime(g.time)}${note ? '<br>' + note : ''}</p>${newCard ? '<p id="memNote" style="font-weight:700;color:#b07a00">🎁 You unlocked a new memory!</p>' : ''}<div class="btns">${newCard ? '<button class="primary" id="mMem">Open it</button>' : ''}${nextBtn}<button id="mHome">Home</button></div>`, (s) => {
      const mem = s.querySelector('#mMem');
      if (mem) { mem.onclick = () => { sfx.unlock(); showMemoryThen(newCard, g); }; }
      const nx = s.querySelector('#mNext'); if (nx) nx.onclick = () => { closeModal(); startLevel(g.level + 1); };
      const ag = s.querySelector('#mAgain'); if (ag) ag.onclick = () => { closeModal(); g.mode === 'daily' ? startLevel(S.progress.level) : startGame({ ...g, seed: (Math.random() * 1e9) | 0 }, g.positions); };
      s.querySelector('#mHome').onclick = () => { closeModal(); go('home'); };
    });
  }, 500 * S.tuning.anim);
}

async function showMemoryThen(card, g) {
  await showMemory(card, true);
  const ok = $('#mOk');
  ok.textContent = g.mode === 'level' ? `Next: Level ${g.level + 1}` : 'Home';
  ok.onclick = () => { closeModal(); g.mode === 'level' ? startLevel(g.level + 1) : go('home'); };
}

function confetti() {
  const fx = $('#fx');
  const colors = ['#e9b949', '#e2554f', '#4fb0e2', '#5cc46a', '#c77ad8', '#fff'];
  for (let k = 0; k < 70; k++) {
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[k % colors.length];
    c.style.animationDuration = (1.8 + Math.random() * 1.6) * S.tuning.anim + 's';
    c.style.animationDelay = Math.random() * 0.4 + 's';
    fx.appendChild(c);
    setTimeout(() => c.remove(), 4000 * S.tuning.anim);
  }
}

function howToPlay() {
  modal(`<h2>How to play</h2><div class="demo"><i class="f-d3"></i><i class="f-d3"></i></div><ol class="how">
    <li><b>Tap two matching tiles</b> to clear them.</li>
    <li>A tile can be picked only if <b>nothing is on top of it</b> and its <b>left or right side is open</b>. Stuck tiles look shaded.</li>
    <li>Any two <b>flower</b> tiles match each other, and any two <b>season</b> tiles match each other.</li>
    <li>Clear every tile to win. Every puzzle can be solved.</li>
    <li>Stuck? <b>Hint</b> shows a good pair, <b>Shuffle</b> mixes the tiles, <b>Undo</b> takes back a match. They’re free and unlimited.</li></ol>
    <div class="btns"><button class="primary" id="mOk">Let’s play</button></div>`, (s) => s.querySelector('#mOk').onclick = closeModal);
}

function gameMenu() {
  const g = S.game;
  modal(`<h2>${esc(g.title)}</h2><p>${esc(g.layoutName)}</p><div class="btns"><button class="primary" id="mResume">Keep playing</button><button id="mRestart">Start this board over</button><button id="mNew">New deal</button><button id="mHow">How to play</button><button id="mHome">Home</button></div>`, (s) => {
    s.querySelector('#mResume').onclick = closeModal;
    s.querySelector('#mRestart').onclick = () => { closeModal(); startGame({ ...g }, g.positions); };
    s.querySelector('#mNew').onclick = () => { closeModal(); startGame({ ...g, seed: (Math.random() * 1e9) | 0 }, g.positions); };
    s.querySelector('#mHow').onclick = howToPlay;
    s.querySelector('#mHome').onclick = () => { closeModal(); go('home'); };
  });
}

// ---------- Timer ----------
setInterval(() => {
  const g = S.game;
  if (!g || g.over || S.screen !== 'game' || document.hidden || !$('#modal').classList.contains('hidden')) return;
  g.time++;
  updateInfo();
  if (g.time % 5 === 0) saveGame();
}, 1000);

// ---------- Wiring ----------
function bind() {
  $('#btnContinue').onclick = resumeGame;
  $('#btnPlay').onclick = () => startLevel(S.progress.level);
  $('#btnDaily').onclick = startDaily;
  $('#btnLevels').onclick = () => go('levels');
  $('#btnFree').onclick = () => go('free');
  $('#btnAlbum').onclick = () => go('album');
  $('#btnSettings').onclick = () => go('settings');
  $('#btnHow').onclick = howToPlay;
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $('#btnMenu').onclick = gameMenu;
  $('#btnPause').onclick = () => go('settings');
  $('#btnUndo').onclick = undo;
  $('#btnHint').onclick = hint;
  $('#btnShuffle').onclick = () => doShuffle();
  $('#board').addEventListener('click', (e) => { const t = e.target.closest('.tile'); if (t) onTap(+t.dataset.i); });
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !S.game?.over) closeModal(); });
  window.addEventListener('resize', () => layoutBoard());
  bindSettings();

  // Secret door to the developer studio: tap the version line (Settings) or the logo 7 times quickly.
  const secret = (el) => {
    let taps = [];
    el.addEventListener('click', () => {
      const now = Date.now();
      taps = taps.filter(t => now - t < 2500); taps.push(now);
      if (taps.length >= 7) { taps = []; openStudio(); }
    });
  };
  secret($('#version')); secret($('#logo'));
  if (/[?&]studio\b/.test(location.search)) setTimeout(openStudio, 300);
}

// A small 🛠 button for the studio, only on phones where the developer turned it on.
export function updateStudioDoor() {
  let b = $('#studioDoor');
  if (!load('studioDoor', false)) { b && b.remove(); return; }
  if (!b) {
    b = document.createElement('button'); b.id = 'studioDoor'; b.textContent = '🛠'; b.setAttribute('aria-label', 'Developer studio');
    b.onclick = openStudio; document.body.appendChild(b);
  }
}

async function openStudio() {
  const m = await import('./studio.js');
  m.openStudio(api);
}

// What the studio is allowed to reach into.
export const api = {
  S, saveAll, applyLook, go, toast, modal, closeModal, ask, startGame, startLevel, layoutBoard, refresh: () => S.game && refresh(),
  removePair, hint, doShuffle, win, buildBoard, showMemory, allThemes, allLayouts, previewCanvas, unlockedCount, albumCards, picStyle, esc,
  updateStudioDoor, renderCurrent: () => go(S.screen), load, save,
  DEFAULT_TUNING, DEFAULT_SETTINGS, DEFAULT_CUSTOM, VERSION,
  get tileEls() { return tileEls; },
  engine: { makeBoard, deal, isFree, availableMoves, shuffleRemaining, solve, matchKey, rng },
  layouts: { LAYOUTS, positionsOf, levelInfo },
};

async function boot() {
  await applyLook();
  bind();
  updateStudioDoor();
  go('home');
  if (!load('seenHowTo', false)) { save('seenHowTo', true); setTimeout(howToPlay, 400); }
  if ('serviceWorker' in navigator && window.self === window.top && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
}
boot();
