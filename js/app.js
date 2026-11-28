import { makeBoard, deal, isFree, availableMoves, shuffleRemaining, solve, matchKey, hashStr, rng } from './engine.js';
import { LAYOUTS, LADDER, positionsOf, levelInfo, findLayout } from './layouts.js';
import { installFaces, PICTURE_SETS } from './tiles.js';
import { THEMES, applyTheme } from './themes.js';
import { load, save, remove, idbGet } from './store.js';
import { album, postcardSVG } from './album.js';
import { PHASES, PER_PHASE, TWISTS, phaseOf, firstLevelOf, levelSpec, genLayout, weekKey, nextMonday } from './phases.js';
import { sfx, setSound, buzz } from './audio.js';

export const VERSION = '1.5';

// Everything the studio can tune. "Copy settings for Claude" in the studio exports this,
// so good values can be baked in here as the new defaults.
export const DEFAULT_TUNING = {
  tileScale: 1,      // 1 = as big as fits
  maxTile: 92,       // px, largest tile width (tablets)
  ratio: 1.36,       // tile height / width
  depth: 0.17,       // how far each layer lifts, × tile width
  thick: 0.17,       // tile thickness, × tile width
  radius: 0.12,      // corner rounding
  shadow: 0.42,      // drop shadow strength
  dim: 0.32,         // how dark blocked tiles get
  anim: 1,           // animation speed multiplier (higher = slower)
  sparks: 10,        // sparkles per match
  boardPad: 6,       // px around the board
};

export const DEFAULT_SETTINGS = { theme: 'jade', tileSet: 'classic', corners: true, dim: false, sound: true, volume: 0.6, haptics: true };

export const DEFAULT_CUSTOM = {
  title: 'Tea Garden', subtitle: 'Mahjong', greeting: 'Welcome back!',
  winMessages: ['Well done!', 'Beautiful!', 'Wonderful!', 'You did it!'],
  albumTitle: 'Memory Lane', albumEvery: 2, albumStart: 0, postcards: true,
  trayOn: true, traySize: 4, trayAsk: false,
  photoEvery: 3, weeklyLimit: true, phaseThemes: true,
  themes: [], layouts: [], pictureSets: [],
};

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// v1.2: blocked tiles are no longer shaded by default (the 3D look shows which tiles are free)
// v1.3: the level ladder became 5 weekly phases. Photos she already unlocked stay unlocked.
function migrateProgress(P) {
  if (!(P.v >= 3)) {
    const custom = { ...DEFAULT_CUSTOM, ...load('custom', {}) };
    P.photoBonus = Math.floor((P.wins || 0) / Math.max(1, custom.albumEvery || 2));
    P.oldLevel = P.level; P.lvl = 1; P.stars = {}; P.best = {};
    P.phaseStarted = {}; P.weekly = {}; P.played = {}; P.v = 3;
    const g = load('game', null); if (g && g.mode === 'level') remove('game');
    save('progress', P);
  }
  P.phaseStarted ||= {}; P.weekly ||= {}; P.played ||= {};
  return P;
}

function migrateSettings(st) {
  if (!(st.v >= 2)) { st.dim = false; st.v = 2; save('settings', st); }
  return st;
}

export const S = {
  settings: migrateSettings({ ...DEFAULT_SETTINGS, ...load('settings', {}) }),
  tuning: { ...DEFAULT_TUNING, ...load('tuning', {}) },
  custom: { ...DEFAULT_CUSTOM, ...load('custom', {}) },
  progress: migrateProgress({ level: 1, stars: {}, best: {}, wins: 0, daily: { done: {}, streak: 0, last: '' }, ...load('progress', {}) }),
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
function lookThemeId() {
  const g = S.game;
  if (S.custom.phaseThemes !== false && g && g.theme && (S.screen === 'game')) return g.theme;
  return S.settings.theme;
}
let appliedTheme = null;
export async function applyLook() {
  appliedTheme = lookThemeId();
  const t = allThemes().find(x => x.id === appliedTheme) || THEMES[0];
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
  if (lookThemeId() !== appliedTheme) applyLook();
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
  const cur = phaseOf(S.progress.lvl), ph = PHASES[cur.phase], open = phaseOpen(cur.P);
  $('#btnPlay').innerHTML = open.ok
    ? `<span>${ph.icon} Level ${cur.k} <small>of ${PER_PHASE}</small></span><em>Phase ${cur.phase + 1} · ${esc(ph.name)}</em>`
    : `<span>${ph.icon} ${esc(ph.name)}</span><em>Opens ${open.when}</em>`;
  $('#btnPlay').classList.toggle('primary', !saved && open.ok);
  $('#btnPlay').classList.toggle('waiting', !open.ok);
  const wk = S.progress.weekly[weekKey()];
  $('#weeklyNote').textContent = wk ? '✓ Done this week' : 'New this week 🎁';
  renderWeekStrip();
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

// ---------- Week strip on the home screen: the days she played this week ----------
function dayKey(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function renderWeekStrip() {
  const el = $('#weekStrip'); if (!el) return;
  const now = new Date(), mon = new Date(now); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  let html = '';
  for (let k = 0; k < 7; k++) {
    const d = new Date(mon); d.setDate(mon.getDate() + k);
    const key = dayKey(d), played = S.progress.played[key], isToday = key === today();
    html += `<span class="day ${played ? 'on' : ''} ${isToday ? 'today' : ''}"><b>${'MTWTFSS'[k]}</b><i>${played ? '✓' : d.getDate()}</i></span>`;
  }
  el.innerHTML = html;
}

// ---------- Phases (weekly) ----------
// A new phase can be started at most once per calendar week (Monday to Sunday), after the one before is finished.
function phaseOpen(P) {
  const lvl = S.progress.lvl;
  if (lvl < firstLevelOf(P)) return { ok: false, when: `after Phase ${(P - 1) % PHASES.length + 1}`, done: false };
  if (P === 0 || S.custom.weeklyLimit === false) return { ok: true };
  const started = S.progress.phaseStarted[P - 1];
  const startedThis = S.progress.phaseStarted[P];
  if (startedThis !== undefined || started === undefined || weekKey() > started) return { ok: true };
  const m = nextMonday();
  const days = Math.round((m - new Date().setHours(0, 0, 0, 0)) / 86400000);
  return { ok: false, when: days <= 1 ? 'tomorrow' : 'Monday', date: m };
}

let levelsView = null;   // which phase the Levels screen shows
function renderLevels() {
  const cur = phaseOf(S.progress.lvl);
  const P = levelsView ?? cur.P;
  const info = phaseOf(firstLevelOf(P)), ph = PHASES[info.phase];
  const open = phaseOpen(P);
  // phase tabs: every phase so far, plus the next one (locked)
  let tabs = '';
  for (let q = 0; q <= cur.P + 1; q++) {
    const pi = phaseOf(firstLevelOf(q));
    tabs += `<button class="ph-tab ${q === P ? 'on' : ''}" data-p="${q}">${PHASES[pi.phase].icon}<small>${q + 1}</small></button>`;
  }
  const theme = allThemes().find(t => t.id === ph.theme) || THEMES[0];
  const done = Math.max(0, Math.min(PER_PHASE, S.progress.lvl - firstLevelOf(P)));
  let html = `<div class="ph-tabs">${tabs}</div>
    <div class="ph-head" style="background:linear-gradient(160deg, ${theme.bgTop}, ${theme.bgBottom});color:${theme.text}">
      <div class="ph-icon">${ph.icon}</div><div><b>Phase ${info.phase + 1}${info.cycle ? ` · round ${info.cycle + 1}` : ''}: ${esc(ph.name)}</b><small>${ph.tag} · ${done} of ${PER_PHASE} done</small></div></div>`;
  if (!open.ok) html += `<p class="ph-lock">🔒 This phase opens ${open.when}. ${open.date ? 'One new phase each week.' : ''}<br>The Daily Puzzle, Weekly Special and Free Play are always open.</p>`;
  html += `<div class="level-grid">`;
  for (let k = 1; k <= PER_PHASE; k++) {
    const n = firstLevelOf(P) + k - 1;
    const locked = !open.ok || n > S.progress.lvl;
    const st = S.progress.stars[n] || 0;
    const spec = k % 5 === 0 ? levelSpec(n) : null;
    const mark = spec?.twist ? TWISTS[spec.twist].icon : k === PER_PHASE ? '🏆' : k % (S.custom.photoEvery || 3) === 0 ? '🎁' : '';
    html += `<button class="lvl ${locked ? 'locked' : ''} ${n === S.progress.lvl ? 'current' : ''}" data-n="${n}" ${locked ? 'disabled' : ''}>${locked ? '🔒' : k}<small>${'★'.repeat(st)}</small><span class="ln">${mark}</span></button>`;
  }
  html += `</div><p class="ph-key">🎁 new photo &nbsp; ✨ special rounds: ${Object.values(TWISTS).map(t => t.icon).join(' ')} &nbsp; 🏆 finale</p>`;
  const grid = $('#levelGrid');
  grid.innerHTML = html;
  grid.onclick = (e) => {
    const t = e.target.closest('.ph-tab'); if (t) { levelsView = +t.dataset.p; renderLevels(); return; }
    const b = e.target.closest('.lvl'); if (b && !b.disabled) startLevel(+b.dataset.n);
  };
  const c = grid.querySelector('.current'); c && c.scrollIntoView({ block: 'center' });
}

// ---------- Free play ----------
let freeDiff = 0;
function renderFree() {
  $$('#freeDiff button').forEach(b => { b.classList.toggle('on', +b.dataset.d === freeDiff); b.onclick = () => { freeDiff = +b.dataset.d; renderFree(); }; });
  const list = $('#freeList');
  list.innerHTML = '';
  const surprise = document.createElement('button');
  surprise.className = 'layout-card surprise';
  surprise.innerHTML = `<div class="big-emoji">🎲</div><span>Surprise board</span><small>A brand-new shape every time</small>`;
  surprise.onclick = () => {
    const seed = (Math.random() * 1e9) | 0, size = [50, 76, 104][freeDiff];
    startGame({ mode: 'free', layout: genLayout(seed, size, 2 + freeDiff), title: 'Surprise board', seed, difficulty: 2 - freeDiff });
  };
  list.appendChild(surprise);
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
  const P = S.progress;
  const n = (S.custom.albumStart || 0) + (P.photoBonus || 0) + Math.floor((P.lvl - 1) / Math.max(1, S.custom.photoEvery || 3)) + Object.keys(P.weekly || {}).length;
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
  n = Math.min(n, S.progress.lvl);
  const spec = levelSpec(n), open = phaseOpen(spec.P);
  if (!open.ok) return waitingForPhase(spec, open);
  if (S.progress.phaseStarted[spec.P] === undefined) { S.progress.phaseStarted[spec.P] = weekKey(); saveAll(); }
  const ph = PHASES[spec.phase];
  const go2 = () => startGame({ mode: 'level', v: 3, level: n, layout: spec.layout, layoutId: spec.layout.id, title: `${ph.icon} Level ${spec.k}`, seed: spec.seed, difficulty: spec.difficulty, twist: spec.twist, theme: ph.theme });
  if (spec.k === 1 && !S.progress.phaseIntro?.[spec.P]) {
    (S.progress.phaseIntro ||= {})[spec.P] = true; saveAll();
    return modal(`<div class="ph-big">${ph.icon}</div><h2>Phase ${spec.phase + 1}: ${esc(ph.name)}</h2><p>${ph.tag}. ${PER_PHASE} new boards to finish this week, with a new photo every ${S.custom.photoEvery || 3} levels and a few special rounds along the way.</p><div class="btns"><button class="primary" id="mGo">Let’s go</button></div>`, s => s.querySelector('#mGo').onclick = () => { closeModal(); go2(); });
  }
  if (spec.twist) {
    const t = TWISTS[spec.twist];
    return modal(`<div class="ph-big">${t.icon}</div><h2>Special round: ${t.name}</h2><p>${t.desc}</p><div class="btns"><button class="primary" id="mGo">Start</button></div>`, s => s.querySelector('#mGo').onclick = () => { closeModal(); go2(); });
  }
  go2();
}

function waitingForPhase(spec, open) {
  const ph = PHASES[spec.phase];
  modal(`<div class="ph-big">${ph.icon}</div><h2>${esc(ph.name)} opens ${open.when}</h2><p>You finished this week’s phase — wonderful! A new phase opens each week.</p><p>Until then, the Daily Puzzle, the Weekly Special and Free Play are always open.</p><div class="btns"><button class="primary" id="mDaily">☀️ Daily Puzzle</button><button id="mFree">🀄 Free Play</button><button id="mClose">OK</button></div>`, s => {
    s.querySelector('#mDaily').onclick = () => { closeModal(); startDaily(); };
    s.querySelector('#mFree').onclick = () => { closeModal(); go('free'); };
    s.querySelector('#mClose').onclick = closeModal;
  });
}

function startDaily() {
  const d = today();
  const h = hashStr('daily' + d);
  startGame({ mode: 'daily', date: d, layout: genLayout(h, 64 + (h % 3) * 8, 3), title: 'Daily Puzzle', seed: h, difficulty: 1 });
}

function startWeekly() {
  const w = weekKey(), h = hashStr('weekly' + w);
  const lay = genLayout(h, 112, 4); lay.name = 'Weekly Special · ' + lay.name;
  startGame({ mode: 'weekly', week: w, layout: lay, title: '⭐ Weekly Special', seed: h, difficulty: 1, twist: S.progress.weekly[w] ? null : 'roomy' });
}

export function startGame(opts, positions) {
  const { layout: given, ...rest } = opts; opts = rest;
  const layout = given || findLayout(opts.layoutId, S.custom.layouts) || { name: opts.layoutName || opts.title, layers: [] };
  const pos = positions || positionsOf(layout);
  const board = makeBoard(pos);
  let seed = opts.seed, d = null;
  for (let k = 0; k < 20 && !d; k++) d = deal(board, seed + k * 101, opts.difficulty);
  if (!d) { toast('That board shape can’t be dealt. Try another.'); return; }
  closeModal();
  S.game = {
    ...opts, layoutName: layout.name, positions: pos, board,
    faces: d.faces, solution: d.solution,
    alive: new Uint8Array(board.n).fill(1), tray: [],
    history: [], sel: null, time: 0, hints: 0, shuffles: 0, over: false, lost: false,
  };
  buildBoard();
  saveGame();
  go('game');
}

function resumeGame() {
  const g = load('game', null);
  if (!g) return startLevel(S.progress.lvl);
  const board = makeBoard(g.positions);
  // older saves stored matches as [a, b]
  const history = (g.history || []).map(h => Array.isArray(h) ? { k: 'match', a: h[0], b: h[1], ta: -1, tb: -1 } : h);
  S.game = { ...g, board, history, tray: g.tray || [], alive: Uint8Array.from(g.alive), sel: null, over: false, lost: false };
  buildBoard();
  go('game');
  if (trayOn() && S.game.tray.length >= traySize()) setTimeout(lose, 300);
}

function saveGame() {
  const g = S.game; if (!g || g.over) return;
  const { board, sel, ...rest } = g;
  save('game', { ...rest, alive: Array.from(g.alive) });
}

// ---------- Holding tray ----------
// A row of spaces above the board. Put a free tile there to get at the tiles under it;
// held tiles match with free board tiles. If every space fills up without a match, the game is lost.
export const trayOn = () => S.custom.trayOn !== false;
export const traySize = () => {
  const t = S.game?.twist && TWISTS[S.game.twist];
  return t?.traySize || Math.max(2, Math.min(8, S.custom.traySize || 4));
};
const trayWarn = () => !!S.custom.trayAsk;
const inTray = (i) => S.game.tray.includes(i);

function renderTray() {
  const g = S.game, el = $('#tray');
  el.classList.toggle('hidden', !trayOn());
  if (!trayOn()) return;
  const n = traySize();
  let html = '';
  for (let k = 0; k < n; k++) {
    const id = g.tray[k];
    const last = k === n - 1;
    if (id !== undefined) html += `<div class="slot full ${last ? 'danger' : ''}" data-k="${k}"><div class="ttile ${g.sel === id ? 'sel' : ''}" data-i="${id}"><div class="face f-${g.faces[id]}"></div></div></div>`;
    else html += `<div class="slot ${last ? 'danger' : ''}" data-k="${k}"><span>${last ? 'Last<br>space' : ''}</span></div>`;
  }
  el.innerHTML = html;
}

function onTrayTap(e) {
  const g = S.game; if (!g || g.over) return;
  if (!e.target.closest('.slot')) return;
  sfx.nope();
  toast('Tap a free tile on the board — it goes up here. Tap its match to clear them both.', 3000);
}

async function hold(i, confirmed) {
  const g = S.game;
  if (!g || g.over || !g.alive[i] || !isFree(g.board, i, g.alive)) return;
  const n = traySize();
  if (g.tray.length >= n) return;
  // its partner is already waiting in the tray: clear them both
  const partner = g.tray.find(id => matchKey(g.faces[id]) === matchKey(g.faces[i]));
  if (partner !== undefined) {
    g.sel = null; g.over = true;  // ignore taps during the short flight
    flyToTray(i, g.tray.indexOf(partner));
    tileEls[i].style.visibility = 'hidden';
    setTimeout(() => { g.over = false; tileEls[i].style.visibility = ''; removePair(i, partner); coach('match', 'A match! Keep going until every tile is gone.'); }, 260 * S.tuning.anim);
    return;
  }
  if (g.tray.length === n - 1 && trayWarn() && !confirmed) {
    const ok = await ask('This is the last space in the tray. If it fills up with no match, the game is over. Hold this tile anyway?', 'Hold it', 'Not yet');
    if (ok) hold(i, true);
    return;
  }
  g.sel = null;
  g.alive[i] = 0;
  g.tray.push(i);
  g.history.push({ k: 'hold', id: i });
  flyToTray(i, g.tray.length - 1);
  tileEls[i].classList.add('removed');
  coach('hold', 'It went up to the tray! Now tap the tile with the same picture.');
  sfx.tap(); if (S.settings.haptics) buzz(10);
  refresh(); saveGame();
  if (g.tray.length >= n) return setTimeout(lose, 350 * S.tuning.anim);
  if (g.tray.length === n - 1) toast('One space left — the next tile must match one up top!', 2600);
  afterMove();
}

// A copy of the tile glides from the board into its tray space.
function flyToTray(i, k) {
  const from = tileEls[i].getBoundingClientRect();
  const slot = $(`#tray .slot[data-k="${k}"]`);
  if (!slot || !from.width) return;
  const to = slot.getBoundingClientRect();
  const f = document.createElement('div');
  f.className = 'flyer';
  f.innerHTML = `<div class="face f-${S.game.faces[i]}"></div>`;
  Object.assign(f.style, { left: from.left + 'px', top: from.top + 'px', width: from.width + 'px', height: from.height + 'px' });
  $('#fx').appendChild(f);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    Object.assign(f.style, { left: to.left + 'px', top: to.top + 'px', width: to.width + 'px', height: to.height + 'px' });
  }));
  setTimeout(() => f.remove(), 320 * S.tuning.anim);
}

function lose() {
  const g = S.game; if (!g || g.over) return;
  g.over = true; g.lost = true;
  sfx.nope(); if (S.settings.haptics) buzz(40);
  modal(`<h2>The tray is full</h2><p>All ${traySize()} spaces filled up without a match, so this game is over.</p><div class="btns"><button class="primary" id="mUndo">↶ Undo and keep playing</button><button id="mRetry">Try this board again</button><button id="mHome">Home</button></div>`, (s) => {
    s.querySelector('#mUndo').onclick = () => { closeModal(); g.over = false; g.lost = false; undo(); };
    s.querySelector('#mRetry').onclick = () => { closeModal(); startGame({ ...g, over: false, lost: false }, g.positions); };
    s.querySelector('#mHome').onclick = () => { closeModal(); remove('game'); go('home'); };
  });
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
  document.body.classList.toggle('tw-hidden', S.game.twist === 'hidden');
  $('#btnHint').disabled = S.game.twist === 'nohints';
  renderTray();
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
    el.style.setProperty('--z', t.z);
    el.style.zIndex = t.z * 2000 + (t.y - minY) * 40 + (t.x - minX);
  });
  // tray spaces match the board's tiles, within reason
  const tray = $('#tray');
  tray.style.setProperty('--sw', Math.max(38, Math.min(64, W)) + 'px');
  tray.style.setProperty('--ratio', T.ratio);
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
  renderTray();
  updateInfo();
  $('#btnUndo').disabled = !g.history.length;
}

// Every pair that could be cleared right now: free board tiles and tiles in the tray.
function allMoves() {
  const g = S.game;
  const pickable = freeIds().concat(g.tray);
  const byKey = new Map();
  for (const i of pickable) { const k = matchKey(g.faces[i]); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(i); }
  const out = [];
  for (const l of byKey.values()) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) out.push([l[a], l[b]]);
  return out;
}
function freeIds() { const g = S.game, out = []; for (let i = 0; i < g.board.n; i++) if (g.alive[i] && isFree(g.board, i, g.alive)) out.push(i); return out; }
function movesLeft() { return allMoves().length; }
const tilesLeft = () => S.game.alive.reduce((a, b) => a + b, 0) + S.game.tray.length;

function clockLimit(g) { return g.twist === 'clock' ? Math.round(g.positions.length * 5 + 60) : 0; }
function fmtTime(s) { const m = Math.floor(s / 60); return `${m}:${String(s % 60).padStart(2, '0')}`; }

function updateInfo() {
  const g = S.game; if (!g) return;
  $('#gameName').textContent = g.title;
  const m = movesLeft();
  const lim = clockLimit(g);
  const time = lim ? (g.time <= lim ? `⏱ ${fmtTime(lim - g.time)} left` : '⏱ time’s up — keep going!') : fmtTime(g.time);
  $('#gameInfo').textContent = `${time} · ${tilesLeft()} tiles · ${m} ${m === 1 ? 'match' : 'matches'}`;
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
  if (trayOn()) return hold(i);
  pick(i);
}

// Choose a tile (on the board or in the tray); a second matching tile clears the pair.
function pick(i) {
  const g = S.game;
  if (S.settings.haptics) buzz(8);
  if (g.sel === null) { g.sel = i; sfx.tap(); }
  else if (g.sel === i) { g.sel = null; sfx.tap(); }
  else if (matchKey(g.faces[g.sel]) === matchKey(g.faces[i])) { const a = g.sel; g.sel = null; removePair(a, i); return; }
  else { g.sel = i; sfx.tap(); }
  refresh();
}

export function removePair(a, b, quiet) {
  const g = S.game;
  const ta = g.tray.indexOf(a), tb = g.tray.indexOf(b);
  g.history.push({ k: 'match', a, b, ta, tb });
  for (const i of [a, b]) {
    if (g.tray.includes(i)) { g.tray.splice(g.tray.indexOf(i), 1); continue; }
    g.alive[i] = 0;
    const el = tileEls[i];
    el.classList.remove('sel', 'hint');
    el.classList.add('gone');
    if (!quiet) sparks(el);
    setTimeout(() => { if (!g.alive[i]) el.classList.add('removed'); }, 300 * S.tuning.anim);
  }
  if (!quiet) {
    for (const k of [ta, tb]) { const sl = $(`#tray .slot[data-k="${k}"]`); if (k >= 0 && sl) sparks(sl); }
    sfx.match(); if (S.settings.haptics) buzz(18);
  }
  refresh();
  saveGame();
  afterMove();
}

let stuckTipFor = -1;
function afterMove() {
  const g = S.game;
  if (tilesLeft() === 0) return setTimeout(win, 350 * S.tuning.anim);
  if (movesLeft() > 0) return;
  // no pairs showing: with room in the tray, holding a tile is the way forward
  if (trayOn() && g.tray.length < traySize() - 1) {
    if (stuckTipFor !== g.history.length) { stuckTipFor = g.history.length; setTimeout(() => toast('No pairs showing — send a tile up to dig deeper, or tap Hint.', 3200), 450 * S.tuning.anim); }
    return;
  }
  setTimeout(noMoves, 450 * S.tuning.anim);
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
  const h = g.history.pop();
  const back = (i) => { g.alive[i] = 1; tileEls[i].classList.remove('removed', 'gone'); };
  if (h.k === 'hold') { g.tray.splice(g.tray.indexOf(h.id), 1); back(h.id); }
  else {
    // put tray tiles back in their old spaces (lower space first), board tiles back on the board
    [[h.a, h.ta], [h.b, h.tb]].sort((x, y) => x[1] - y[1]).forEach(([i, k]) => { if (k >= 0) g.tray.splice(k, 0, i); else back(i); });
  }
  g.sel = null; sfx.tap();
  refresh(); saveGame();
}

// Which free tile is worth holding: one whose removal uncovers a tile that can then be matched.
function holdCandidate() {
  const g = S.game;
  const free = freeIds();
  const keysNow = new Set(free.concat(g.tray).map(i => matchKey(g.faces[i])));
  let fallback = null;
  for (const t of free) {
    g.alive[t] = 0;
    const opened = freeIds().filter(u => !free.includes(u));
    g.alive[t] = 1;
    if (opened.some(u => keysNow.has(matchKey(g.faces[u])))) return t;
    if (opened.length && fallback === null) fallback = t;
  }
  return fallback ?? free[0] ?? null;
}

function flash(ids) {
  tileEls.forEach(el => el.classList.remove('hint'));
  $$('#tray .ttile').forEach(el => el.classList.remove('hint'));
  const els = ids.map(i => inTray(i) ? $(`#tray .ttile[data-i="${i}"]`) : tileEls[i]).filter(Boolean);
  for (const el of els) { void el.offsetWidth; el.classList.add('hint'); }
  setTimeout(() => els.forEach(el => el.classList.remove('hint')), 2600 * S.tuning.anim);
}

export function hint() {
  const g = S.game; if (!g || g.over) return;
  if (g.twist === 'nohints') { toast('No hints this round — you’ve got this!'); return; }
  const moves = allMoves();
  g.sel = null;
  if (moves.length) {
    let m = moves.find(([a, b]) => inTray(a) || inTray(b));          // free a tray space first
    if (!m && !g.tray.length) { const path = solve(g.board, g.alive, g.faces, 4000); m = path && path[0]; }
    m = m || moves[0];
    g.hints++;
    refresh(); flash(m); sfx.hint(); saveGame();
    return;
  }
  if (trayOn() && g.tray.length < traySize() - 1) {
    const t = holdCandidate();
    if (t !== null) {
      g.hints++; refresh(); flash([t]); sfx.hint(); saveGame();
      toast('Try sending this tile up to the tray to uncover what’s under it.', 3200);
      return;
    }
  }
  noMoves();
}

export function doShuffle(count = true) {
  const g = S.game; if (!g || g.over) return;
  let res;
  if (!g.tray.length) res = shuffleRemaining(g.board, g.alive, g.faces, (Math.random() * 1e9) | 0);
  else {
    // tiles are waiting in the tray, so their partners stay unpaired on the board: mix until a pair shows
    const ids = []; for (let i = 0; i < g.board.n; i++) if (g.alive[i]) ids.push(i);
    let faces = g.faces;
    for (let t = 0; t < 60; t++) {
      const f = ids.map(i => g.faces[i]);
      for (let k = f.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [f[k], f[j]] = [f[j], f[k]]; }
      faces = g.faces.slice(); ids.forEach((id, k) => faces[id] = f[k]);
      const saved = g.faces; g.faces = faces; const ok = allMoves().length > 0; g.faces = saved;
      if (ok) break;
    }
    res = { faces, solvable: true };
  }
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
  modal(`<h2>No more matches</h2><p>No pairs are free right now. Mix up the tiles and keep going — it’s free.</p><div class="btns"><button class="primary" id="mShuf">🔀 Shuffle tiles</button><button id="mUndo">↶ Undo last move</button></div>`, (s) => {
    s.querySelector('#mShuf').onclick = () => { closeModal(); doShuffle(); };
    s.querySelector('#mUndo').onclick = () => { closeModal(); undo(); };
  });
}

function starsFor(g) { const h = g.hints + g.shuffles; const s = h === 0 ? 3 : h <= 2 ? 2 : 1; return clockLimit(g) && g.time > clockLimit(g) ? Math.min(s, 2) : s; }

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
  P.played[today()] = true;
  let phaseDone = false;
  if (g.mode === 'level' && g.v === 3) {
    P.stars[g.level] = Math.max(P.stars[g.level] || 0, stars);
    const prevBest = P.best[g.level];
    if (!prevBest || g.time < prevBest) { P.best[g.level] = g.time; if (prevBest) note = 'New best time!'; }
    P.lvl = Math.max(P.lvl, g.level + 1);
    const k = phaseOf(g.level).k;
    if (k === PER_PHASE) { phaseDone = true; title = `Phase complete! ${PHASES[phaseOf(g.level).phase].icon}`; note = 'You finished every board in this phase. The next one opens next week.'; }
    else note = note || `${PER_PHASE - k} to go in this phase`;
  } else if (g.mode === 'weekly') {
    if (!P.weekly[g.week]) { P.weekly[g.week] = true; note = 'Weekly Special done — a bonus photo is yours!'; }
    title = 'Weekly Special solved! ' + title;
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
  const nextOk = g.mode === 'level' && !phaseDone && g.v === 3;
  const nextBtn = nextOk ? `<button class="${newCard ? '' : 'primary'}" id="mNext">Next: Level ${phaseOf(g.level + 1).k}</button>` : g.mode === 'free' ? `<button class="${newCard ? '' : 'primary'}" id="mAgain">Play another</button>` : '';
  setTimeout(() => {
    modal(`<h2>${title}</h2><div class="stars">${starHtml}</div><p>Time ${fmtTime(g.time)}${note ? '<br>' + note : ''}</p>${newCard ? '<p id="memNote" style="font-weight:700;color:#b07a00">🎁 You unlocked a new memory!</p>' : ''}<div class="btns">${newCard ? '<button class="primary" id="mMem">Open it</button>' : ''}${nextBtn}<button id="mHome">Home</button></div>`, (s) => {
      const mem = s.querySelector('#mMem');
      if (mem) { mem.onclick = () => { sfx.unlock(); showMemoryThen(newCard, g); }; }
      const nx = s.querySelector('#mNext'); if (nx) nx.onclick = () => { closeModal(); startLevel(g.level + 1); };
      const ag = s.querySelector('#mAgain'); if (ag) ag.onclick = () => { closeModal(); startGame({ ...g, seed: (Math.random() * 1e9) | 0 }, g.positions); };
      s.querySelector('#mHome').onclick = () => { closeModal(); go('home'); };
    });
  }, 500 * S.tuning.anim);
}

async function showMemoryThen(card, g) {
  await showMemory(card, true);
  const ok = $('#mOk');
  const next = g.mode === 'level' && g.v === 3 && phaseOf(g.level).k !== PER_PHASE;
  ok.textContent = next ? `Next: Level ${phaseOf(g.level + 1).k}` : 'Home';
  ok.onclick = () => { closeModal(); next ? startLevel(g.level + 1) : go('home'); };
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

// ---------- How it works: a short picture guide, one idea per page ----------
const tileI = (f, cls = '') => `<i class="gt ${cls} f-${f}"></i>`;
function guidePages() {
  const n = Math.max(2, Math.min(8, S.custom.traySize || 4));
  const slots = (filled) => `<div class="g-tray">${Array.from({ length: n }, (_, k) => k < filled.length ? tileI(filled[k]) : `<i class="gs ${k === n - 1 ? 'last' : ''}"></i>`).join('')}</div>`;
  const album = esc(S.custom.albumTitle || 'Memory Lane');
  return [
    { pic: `${slots([])}<div class="g-arrow">⬆️</div>${tileI('d3', 'glow')}`, title: 'Tap a tile',
      text: 'Tap any tile you can reach. It jumps up into the tray at the top of the screen.' },
    { pic: `${slots(['d3'])}<div class="g-arrow">⬆️</div>${tileI('d3', 'glow')}`, title: 'Tap its twin',
      text: 'Find a tile with the <b>same picture</b> and tap it. The two tiles disappear!' },
    { pic: `<div class="g-stack">${tileI('b5')}${tileI('c2', 'top')}${tileI('wE')}</div>`, title: 'Which tiles can I tap?',
      text: 'A tile can be tapped if <b>nothing is on top of it</b> and its <b>left or right side is open</b>. Tiles sitting higher look raised up.' },
    { pic: `${slots(['d3', 'b5', 'c2', 'rR'].slice(0, n))}<div class="g-x">${n} different tiles = game over</div>`, title: 'Watch the tray',
      text: `The tray holds <b>${n} tiles</b>. If it fills up and nothing matches, the game is over. So <b>look for pairs first</b>. Made a mistake? <b>Undo ↶</b> takes back your last tap.` },
    { pic: `<div class="g-emoji">${PHASES.map(p => p.icon).join(' ')}</div>`, title: 'Phases',
      text: `The levels come in <b>5 phases</b> of ${PER_PHASE} levels. Each phase has its own colors and is a little harder than the last. <b>A new phase opens each week</b>, on Monday.` },
    { pic: `<div class="g-emoji">🎁 📷</div>`, title: 'Family photos',
      text: `Every ${S.custom.photoEvery || 3} levels you unlock a new photo in <b>${album}</b>. The <b>Weekly Special ⭐</b> gives a bonus photo too.` },
    { pic: `<div class="g-emoji">☀️ ⭐ 🀄</div>`, title: 'Something every day',
      text: '<b>Daily Puzzle:</b> a new board every day.<br><b>Weekly Special:</b> one big board each week.<br><b>Free Play:</b> play any time you like.<br><br><b>Hint 💡, Shuffle 🔀 and Undo ↶</b> are free — use them as much as you want!' },
  ];
}

function howToPlay(page = 0) {
  const pages = guidePages();
  const p = pages[page], last = page === pages.length - 1;
  const dots = pages.map((_, k) => `<span class="${k === page ? 'on' : ''}"></span>`).join('');
  modal(`<div class="guide"><div class="g-pic">${p.pic}</div><h2>${p.title}</h2><p>${p.text}</p><div class="g-dots">${dots}</div>
    <div class="g-nav">${page ? '<button id="gBack">‹ Back</button>' : '<span></span>'}<button class="primary" id="gNext">${last ? 'Let’s play!' : 'Next ›'}</button></div>
    ${last ? '' : '<button class="link g-skip" id="gSkip">Skip</button>'}</div>`, (s) => {
    s.querySelector('#gNext').onclick = () => last ? closeModal() : howToPlay(page + 1);
    const b = s.querySelector('#gBack'); if (b) b.onclick = () => howToPlay(page - 1);
    const k = s.querySelector('#gSkip'); if (k) k.onclick = closeModal;
  });
}

// A QR code for the live game, so another phone can scan it and get the game too.
export const SITE_URL = 'https://kyrob321.github.io/tea-garden-mahjong/';
function shareGame() {
  modal(`<div class="share"><h2>Put the game on another phone</h2>
    <img class="qr" src="icons/qr.svg" alt="QR code for the game" width="220" height="220">
    <ol><li>On the other phone, open the <b>Camera</b> and point it at this square.</li>
    <li>Tap the link that pops up.</li>
    <li>In Safari tap <b>Share</b> → <b>Add to Home Screen</b>.</li></ol>
    <p class="small">Or type: <b>${SITE_URL.replace('https://', '')}</b></p>
    <p class="small">Levels and photos stay on each phone, so the new one starts fresh.</p>
    <div class="btns"><button class="primary" id="shDone">Done</button></div></div>`, (s) => {
    s.querySelector('#shDone').onclick = closeModal;
  });
}

// First-game coaching: a few one-time nudges the first time something happens.
function coach(key, msg, ms = 3200) {
  const seen = load('coach', {});
  if (seen[key]) return;
  seen[key] = true; save('coach', seen);
  setTimeout(() => toast(msg, ms), 350 * S.tuning.anim);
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
  $('#btnPlay').onclick = () => { levelsView = null; startLevel(S.progress.lvl); };
  $('#btnDaily').onclick = startDaily;
  $('#btnWeekly').onclick = startWeekly;
  $('#btnLevels').onclick = () => { levelsView = null; go('levels'); };
  $('#btnFree').onclick = () => go('free');
  $('#btnAlbum').onclick = () => go('album');
  $('#btnSettings').onclick = () => go('settings');
  $('#btnHow').onclick = () => howToPlay(0);
  $('#btnShare').onclick = shareGame;
  $('#btnShare2').onclick = shareGame;
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $('#btnMenu').onclick = gameMenu;
  $('#btnPause').onclick = () => go('settings');
  $('#btnUndo').onclick = undo;
  $('#btnHint').onclick = hint;
  $('#btnShuffle').onclick = () => doShuffle();
  $('#board').addEventListener('click', (e) => { const t = e.target.closest('.tile'); if (t) onTap(+t.dataset.i); });
  $('#tray').addEventListener('click', onTrayTap);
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
  removePair, hint, doShuffle, win, buildBoard, renderTray: () => S.game && refresh(), trayOn, traySize, showMemory, howToPlay, allThemes, allLayouts, previewCanvas, unlockedCount, albumCards, picStyle, esc,
  updateStudioDoor, renderCurrent: () => go(S.screen), load, save,
  DEFAULT_TUNING, DEFAULT_SETTINGS, DEFAULT_CUSTOM, VERSION,
  get tileEls() { return tileEls; },
  engine: { makeBoard, deal, isFree, availableMoves, shuffleRemaining, solve, matchKey, rng },
  layouts: { LAYOUTS, positionsOf, levelInfo },
  phases: { PHASES, PER_PHASE, TWISTS, phaseOf, firstLevelOf, levelSpec, genLayout, weekKey }, phaseOpen, startWeekly, startDaily,
};

async function boot() {
  await applyLook();
  bind();
  updateStudioDoor();
  go('home');
  if (load('guideSeen', 0) < 3) { save('guideSeen', 3); setTimeout(() => howToPlay(0), 400); }
  if ('serviceWorker' in navigator && window.self === window.top && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
}
boot();
