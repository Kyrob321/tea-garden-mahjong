// Phases: 5 themed phases of 21 levels, each a little harder. Phase 5 is Hard mode.
// After phase 5 they start again at phase 1 with brand-new boards (the "cycle" changes every seed).
// Boards are generated, so the levels never run out and never repeat.
import { rng, hashStr } from './engine.js';
import { LAYOUTS, LADDER, positionsOf } from './layouts.js';

export const PER_PHASE = 21;
export const PHASES = [
  { name: 'Spring Garden', theme: 'blossom', icon: '🌸', tag: 'Easiest' },
  { name: 'Seaside', theme: 'ocean', icon: '🌊', tag: 'Easy' },
  { name: 'Tea Garden', theme: 'teagarden', icon: '🍵', tag: 'Medium' },
  { name: 'Autumn Sunset', theme: 'sunset', icon: '🍂', tag: 'Tricky' },
  { name: 'Quiet Night', theme: 'night', icon: '🌙', tag: 'Hard mode' },
];

// Special rounds every 5th level (5, 10, 15, 20). Gentle ones early, tougher ones later.
export const TWISTS = {
  roomy: { name: 'Roomy tray', icon: '🧺', desc: 'The tray has 5 spaces this round.', traySize: 5 },
  hidden: { name: 'Hidden tiles', icon: '🙈', desc: 'Tiles you can’t pick yet are face-down. Uncover them to see what they are.' },
  clock: { name: 'Beat the clock', icon: '⏱️', desc: 'Finish before the clock runs out for all 3 stars. No rush — you can’t lose to the clock.' },
  nohints: { name: 'No hints', icon: '🧠', desc: 'Hint is off this round. You’ve got this!' },
  small: { name: 'Small tray', icon: '🥢', desc: 'The tray has only 3 spaces this round. Look for pairs first!', traySize: 3 },
};
const TWIST_PLAN = [
  ['roomy', 'hidden', 'clock', 'roomy'],
  ['hidden', 'clock', 'roomy', 'nohints'],
  ['clock', 'hidden', 'nohints', 'small'],
  ['hidden', 'small', 'clock', 'nohints'],
  ['small', 'hidden', 'nohints', 'small'],
];

// n = level number counted from 1 across all phases and cycles.
export function phaseOf(n) {
  const P = Math.floor((n - 1) / PER_PHASE);   // global phase number 0, 1, 2 …
  return { P, phase: P % PHASES.length, cycle: Math.floor(P / PHASES.length), k: (n - 1) % PER_PHASE + 1 };
}
export const firstLevelOf = (P) => P * PER_PHASE + 1;

export function levelSpec(n) {
  const { P, phase, cycle, k } = phaseOf(n);
  const t = (phase * PER_PHASE + (k - 1)) / (PHASES.length * PER_PHASE - 1);   // 0 → 1 over the five phases
  const finale = k === PER_PHASE;
  const twist = k % 5 === 0 ? TWIST_PLAN[phase][k / 5 - 1] : null;
  const seed = hashStr(`level-${cycle}-${phase}-${k}`);
  let tiles = Math.round(36 + t * 84) + (finale ? 16 : 0);
  if (twist === 'hidden' || twist === 'small') tiles = Math.round(tiles * 0.85);   // twists are already harder
  const layers = 2 + Math.floor(t * 3.2) + (finale ? 1 : 0);
  // fewer different pictures = more pairs to find = easier
  const variety = 2 - 2 * t;
  let layout = null;
  if (k === 1) {   // each phase opens on one of the hand-made boards, close to the right size
    const fits = LADDER.map(id => LAYOUTS.find(l => l.id === id)).map(l => ({ l, n: positionsOf(l).length }));
    fits.sort((a, b) => Math.abs(a.n - tiles) - Math.abs(b.n - tiles));
    layout = fits[cycle % 3]?.l || fits[0].l;
  }
  if (!layout) layout = genLayout(seed, tiles, layers);
  return { n, P, phase, cycle, k, finale, twist, seed, difficulty: variety, layout, theme: PHASES[phase].theme };
}

// ---------- Board generator ----------
// Builds a mirror-symmetric board at most 8 tiles wide (fits an upright phone), stacking layers
// only on top of tiles below, then trims or grows it to about the wanted number of tiles.
const NAMES_A = ['Moonlit', 'Golden', 'Quiet', 'Hidden', 'Misty', 'Sunny', 'Jade', 'Silver', 'Rosy', 'Gentle', 'Lantern', 'Willow', 'Amber', 'Peony', 'Lotus', 'Maple', 'Pearl', 'Ivory', 'Cozy', 'Bamboo'];
const NAMES_B = ['Garden', 'Bridge', 'Pagoda', 'Terrace', 'Pond', 'Courtyard', 'Path', 'Steps', 'Window', 'Teahouse', 'Meadow', 'Orchard', 'Fan', 'Kite', 'Lantern', 'Gate', 'Island', 'Valley', 'Nest', 'Quilt'];

export function genLayout(seed, target, maxLayers) {
  const r = rng(seed);
  let best = null;
  for (let attempt = 0; attempt < 40; attempt++) {
    const W = target >= 50 ? 8 : 6;
    const H = Math.max(5, Math.min(8, Math.round(4 + target / 22 + r() * 1.5)));
    const half = W / 2;
    const fill = 0.55 + r() * 0.35;
    // base layer: random rectangles and diamonds on the left half, mirrored
    let g = grid(H, half);
    let filled = 0, guard = 0;
    while (filled < fill * H * half && guard++ < 60) {
      const kind = r();
      const cr = Math.floor(r() * H), cc = Math.floor(r() * half);
      const h = 1 + Math.floor(r() * Math.ceil(H / 2)), w = 1 + Math.floor(r() * half);
      for (let y = 0; y < H; y++) for (let x = 0; x < half; x++) {
        const inside = kind < 0.6 ? (y >= cr && y < cr + h && x >= cc && x < cc + w)
          : (Math.abs(y - cr) + Math.abs(x - cc) <= Math.max(h, w) / 1.4);
        if (inside && !g[y][x]) { g[y][x] = true; filled++; }
      }
    }
    // always touch the middle so the two halves join up
    for (let y = 0; y < H; y++) if (g[y].some(Boolean)) g[y][half - 1] = g[y][half - 1] || r() < 0.7;
    g = dropLoners(g);
    const layers = [mirror(g)];
    let total = count(layers[0]);
    // upper layers: shrink the layer below, keeping only well-supported tiles
    while (layers.length < maxLayers && total < target) {
      const below = layers[layers.length - 1];
      const up = grid(H, W);
      for (let y = 0; y < H; y++) for (let x = 0; x < half; x++) {
        const xs = [x, W - 1 - x];
        const supported = below[y][x] && (y > 0 && below[y - 1][x]) + (y < H - 1 && below[y + 1][x]) + (x > 0 && below[y][x - 1]) + (below[y][x + 1]) >= 3;
        if (supported && r() < 0.8) for (const xx of xs) up[y][xx] = true;
      }
      const n = count(up);
      if (n < 2) break;
      layers.push(up); total += n;
    }
    // too many tiles: peel the top layer down in mirrored pairs, outside edges first
    let top = layers.length - 1;
    while (total > target + 2 && top >= 1) {
      const L = layers[top];
      const cells = []; for (let y = 0; y < H; y++) for (let x = 0; x < half; x++) if (L[y][x]) cells.push([y, x]);
      if (!cells.length) { layers.pop(); top--; continue; }
      const [y, x] = cells[Math.floor(r() * cells.length)];
      L[y][x] = false; L[y][W - 1 - x] = false; total -= 2;
      // nothing may float: clear anything above that lost support
      for (let z = top + 1; z < layers.length; z++) if (layers[z][y][x]) { layers[z][y][x] = layers[z][y][W - 1 - x] = false; total -= 2; }
    }
    while (layers.length > 1 && !count(layers[layers.length - 1])) layers.pop();
    const score = Math.abs(total - target) + (total % 2) * 50;
    if (!best || score < best.score) best = { score, layers, total };
    if (score <= 4) break;
  }
  const name = NAMES_A[seed % NAMES_A.length] + ' ' + NAMES_B[Math.floor(seed / 97) % NAMES_B.length];
  return {
    id: 'gen-' + seed, name, generated: true,
    layers: best.layers.map(L => ({ rows: L.map(row => row.map(v => v ? 'X' : '.').join('')), dx: 0, dy: 0 })),
  };
}

const grid = (h, w) => Array.from({ length: h }, () => Array(w).fill(false));
const count = (g) => g.reduce((a, row) => a + row.filter(Boolean).length, 0);
function mirror(g) { return g.map(row => row.concat(row.slice().reverse())); }
function dropLoners(g) {
  const H = g.length, W = g[0].length;
  return g.map((row, y) => row.map((v, x) => v && ((y > 0 && g[y - 1][x]) || (y < H - 1 && g[y + 1][x]) || (x > 0 && row[x - 1]) || (x < W - 1 && row[x + 1]) || x === W - 1)));
}

// ---------- Calendar weeks (Monday to Sunday, phone's local time) ----------
export function weekKey(d = new Date()) {
  const days = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
  return Math.floor((days + 3) / 7);   // 1 Jan 1970 was a Thursday
}
export function nextMonday(d = new Date()) {
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() + ((8 - x.getDay()) % 7 || 7));
  return x;
}
