// Mahjong Solitaire rules: free tiles, solvable deals, shuffles, hints, solver.
// Grid: every tile covers 2x2 grid units at layer z, so half-tile offsets are allowed.

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h;
}

export function shuffleArr(arr, r) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ---- Faces ----
export const SUITS = ['d', 'b', 'c']; // dots, bamboo, characters
export const KINDS = [];
for (const s of SUITS) for (let n = 1; n <= 9; n++) KINDS.push(s + n);
KINDS.push('wE', 'wS', 'wW', 'wN', 'rR', 'rG', 'rW'); // winds, dragons (r = red/green/white)
export const FLOWERS = ['f1', 'f2', 'f3', 'f4'];
export const SEASONS = ['s1', 's2', 's3', 's4'];

export function matchKey(face) {
  if (face[0] === 'f') return 'F';
  if (face[0] === 's') return 'S';
  return face;
}

// Returns count/2 matching pairs. A full set is 72 pairs (144 tiles): every kind twice.
// Difficulty decides how many kinds repeat: relaxed boards use mostly different kinds,
// tricky boards use all four tiles of fewer kinds, so choosing the right copy matters.
export function pairPool(count, r, difficulty = 0) {
  const np = count / 2;
  const groups = [];
  for (const k of KINDS) groups.push([[k, k], [k, k]]);
  const f = shuffleArr(FLOWERS.slice(), r), s = shuffleArr(SEASONS.slice(), r);
  groups.push([[f[0], f[1]], [f[2], f[3]]]);
  groups.push([[s[0], s[1]], [s[2], s[3]]]);
  shuffleArr(groups, r);
  const frac = 1 - 0.25 * Math.max(0, Math.min(2, difficulty));   // 0 = most variety, 2 = most repeats; fractions allowed
  const kinds = Math.max(Math.ceil(np / 2), Math.min(np, groups.length, Math.ceil(np * frac)));
  let pool = groups.slice(0, kinds).map(g => g[0]).concat(groups.slice(0, Math.max(0, np - kinds)).map(g => g[1]));
  while (pool.length < np) pool = pool.concat(groups.flat()); // boards bigger than 144
  return shuffleArr(pool.slice(0, np), r);
}

// ---- Board geometry ----
export function makeBoard(positions) {
  const n = positions.length;
  const tiles = positions.map((p, i) => ({ id: i, x: p.x, y: p.y, z: p.z, above: [], left: [], right: [] }));
  for (const a of tiles) {
    for (const b of tiles) {
      if (a === b) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      if (b.z > a.z && Math.abs(dx) < 2 && Math.abs(dy) < 2) a.above.push(b.id);
      if (b.z === a.z && Math.abs(dy) < 2) {
        if (dx === -2) a.left.push(b.id);
        if (dx === 2) a.right.push(b.id);
      }
    }
  }
  return { n, tiles };
}

export function isFree(board, i, alive) {
  const t = board.tiles[i];
  for (const j of t.above) if (alive[j]) return false;
  let l = false, rr = false;
  for (const j of t.left) if (alive[j]) { l = true; break; }
  if (!l) return true;
  for (const j of t.right) if (alive[j]) { rr = true; break; }
  return !rr;
}

export function freeList(board, alive) {
  const out = [];
  for (let i = 0; i < board.n; i++) if (alive[i] && isFree(board, i, alive)) out.push(i);
  return out;
}

export function availableMoves(board, alive, faces) {
  const free = freeList(board, alive);
  const byKey = new Map();
  for (const i of free) {
    const k = matchKey(faces[i]);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push(i);
  }
  const moves = [];
  for (const list of byKey.values())
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++) moves.push([list[a], list[b]]);
  return moves;
}

// Remove pairs of free tiles in a random order until the board is empty;
// giving each removed pair matching faces makes that exact order a solution.
function removalOrder(board, aliveStart, r) {
  for (let attempt = 0; attempt < 400; attempt++) {
    const alive = Uint8Array.from(aliveStart);
    let left = alive.reduce((a, b) => a + b, 0);
    const order = [];
    let ok = true;
    while (left > 0) {
      const free = freeList(board, alive);
      if (free.length < 2) { ok = false; break; }
      // favour tall stacks and tiles that block many others: they're the bottlenecks
      const w = free.map(i => 1 + board.tiles[i].z * 2 + board.tiles[i].left.length * 0.2);
      const a = pickWeighted(free, w, r);
      const rest = free.filter(i => i !== a);
      const b = pickWeighted(rest, rest.map(i => 1 + board.tiles[i].z * 2), r);
      alive[a] = 0; alive[b] = 0; left -= 2;
      order.push([a, b]);
    }
    if (ok) return order;
  }
  return null;
}

function pickWeighted(list, w, r) {
  let sum = 0; for (const x of w) sum += x;
  let t = r() * sum;
  for (let i = 0; i < list.length; i++) { t -= w[i]; if (t <= 0) return list[i]; }
  return list[list.length - 1];
}

// Deal faces onto a board so that it can always be solved.
export function deal(board, seed, difficulty = 0) {
  const r = rng(seed);
  const alive = new Uint8Array(board.n).fill(1);
  const order = removalOrder(board, alive, r);
  if (!order) return null;
  const pairs = pairPool(board.n, r, difficulty);
  const faces = new Array(board.n);
  order.forEach(([a, b], k) => { faces[a] = pairs[k][0]; faces[b] = pairs[k][1]; });
  return { faces, solution: order }; // removing in this order always works
}

function toPairs(list, r) {
  const byKey = new Map();
  for (const f of list) { const k = matchKey(f); if (!byKey.has(k)) byKey.set(k, []); byKey.get(k).push(f); }
  const pairs = [];
  for (const arr of byKey.values()) {
    for (let i = 0; i + 1 < arr.length; i += 2) pairs.push([arr[i], arr[i + 1]]);
  }
  return shuffleArr(pairs, r);
}

// Re-deal the faces still on the board into a solvable arrangement.
export function shuffleRemaining(board, alive, faces, seed) {
  const r = rng(seed);
  const remaining = [];
  for (let i = 0; i < board.n; i++) if (alive[i]) remaining.push(faces[i]);
  const order = removalOrder(board, alive, r);
  const out = faces.slice();
  if (!order) {
    // no solvable layout exists for what's left (e.g. two tiles stacked) — plain shuffle
    const ids = []; for (let i = 0; i < board.n; i++) if (alive[i]) ids.push(i);
    const f = shuffleArr(remaining, r);
    ids.forEach((id, k) => { out[id] = f[k]; });
    return { faces: out, solvable: false };
  }
  const pairs = toPairs(remaining, r);
  order.forEach(([a, b], k) => { out[a] = pairs[k][0]; out[b] = pairs[k][1]; });
  return { faces: out, solvable: true };
}

// Depth-first solver with memo; returns a list of moves or null. Bounded by a node budget.
export function solve(board, aliveIn, faces, budget = 20000) {
  const alive = Uint8Array.from(aliveIn);
  const seen = new Set();
  let nodes = 0;
  const path = [];
  const key = () => { let s = ''; for (let i = 0; i < alive.length; i += 16) { let v = 0; for (let j = 0; j < 16 && i + j < alive.length; j++) v |= alive[i + j] << j; s += String.fromCharCode(v + 1); } return s; };
  let count = alive.reduce((a, b) => a + b, 0);
  function dfs() {
    if (count === 0) return true;
    if (++nodes > budget) return false;
    const k = key();
    if (seen.has(k)) return false;
    seen.add(k);
    const moves = availableMoves(board, alive, faces);
    // when all free tiles of a kind can be cleared together, that move is always safe
    moves.sort((m1, m2) => board.tiles[m2[0]].z + board.tiles[m2[1]].z - board.tiles[m1[0]].z - board.tiles[m1[1]].z);
    for (const [a, b] of moves) {
      alive[a] = 0; alive[b] = 0; count -= 2; path.push([a, b]);
      if (dfs()) return true;
      alive[a] = 1; alive[b] = 1; count += 2; path.pop();
      if (nodes > budget) return false;
    }
    return false;
  }
  const ok = dfs();
  return ok ? path.slice() : (nodes > budget ? undefined : null); // undefined = gave up
}
