// Board shapes. Each layer is rows of text: X = a tile, . = empty.
// One character is one tile; dx/dy shift a layer by half tiles (1 = half a tile).
// Sized for a phone held upright: at most 8 tiles across.

const L = (rows, dx = 0, dy = 0) => ({ rows, dx, dy });

export const LAYOUTS = [
  {
    id: 'garden', name: 'Little Garden', layers: [
      L(['XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX']),
      L(['XXXX', 'XXXX', 'XXXX'], 2, 2),
    ],
  },
  {
    id: 'stones', name: 'Stepping Stones', layers: [
      L(['XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX']),
      L(['XXXX', 'XXXX', 'XXXX', 'XXXX'], 2, 2),
      L(['XX', 'XX'], 4, 4),
    ],
  },
  {
    id: 'star', name: 'Evening Star', layers: [
      L(['...XX...', '...XX...', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '.XXXXXX.', 'XX....XX']),
      L(['XXXXXX', '.XXXX.', '..XX..'], 2, 4),
      L(['XX'], 6, 6),
    ],
  },
  {
    id: 'butterfly', name: 'Butterfly', layers: [
      L(['XX....XX', 'XXX..XXX', 'XXXXXXXX', 'XXXXXXXX', 'XXX..XXX', 'XX....XX']),
      L(['XX....XX', '.X.XX.X.', '.X.XX.X.', 'XX....XX'], 0, 2),
      L(['XX', 'XX'], 6, 4),
    ],
  },
  {
    id: 'teacup', name: 'Teacup', layers: [
      L(['XXXXXXX.', 'XXXXXXXX', 'XXXXXX.X', '.XXXXXXX', '.XXXXX..', '..XXX...', 'XXXXXXX.']),
      L(['........', '.XXXXX..', '.XXXXX..', '..XXX...', '..XXX...']),
    ],
  },
  {
    id: 'heart', name: 'Sweetheart', layers: [
      L(['.XX..XX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..', '...XX...']),
      L(['.XX..XX.', '.XXXXXX.', '..XXXX..', '...XX...'], 0, 2),
      L(['..XXXX..', '...XX...'], 0, 4),
    ],
  },
  {
    id: 'flower', name: 'Peony', layers: [
      L(['..XXXX..', '.XXXXXX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.', '..XXXX..']),
      L(['..XXXX..', '.XXXXXX.', '.XXXXXX.', '.XXXXXX.', '..XXXX..'], 0, 2),
      L(['XX', 'XX'], 6, 4),
    ],
  },
  {
    id: 'fortress', name: 'Castle', layers: [
      L(['XXXXXXXX', 'XXXXXXXX', 'XX....XX', 'XX.XX.XX', 'XX.XX.XX', 'XX....XX', 'XXXXXXXX', 'XXXXXXXX']),
      L(['XX....XX', 'XX....XX', '........', '........', '........', '........', 'XX....XX', 'XX....XX']),
      L(['X.....X', '.......', '.......', '.......', '.......', '.......', 'X.....X'], 1, 1),
    ],
  },
  {
    id: 'turtlejr', name: 'Little Turtle', layers: [
      L(['.XXXXXX.', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', '.XXXXXX.']),
      L(['XXXX', 'XXXX', 'XXXX', 'XXXX', 'XXXX'], 2, 2),
      L(['XX', 'XX', 'XX'], 4, 4),
      L(['XX'], 4, 6),
    ],
  },
  {
    id: 'bridges', name: 'Bridges', layers: [
      L(['XXXXXXXX', '........', 'XXXXXXXX', '........', 'XXXXXXXX', '........', 'XXXXXXXX']),
      L(['XXXXXX', '......', 'XXXXXX', '......', 'XXXXXX', '......', 'XXXXXX'], 2, 0),
      L(['XXXX', '....', 'XXXX', '....', 'XXXX', '....', 'XXXX'], 4, 0),
    ],
  },
  {
    id: 'towers', name: 'Twin Towers', layers: [
      L(['XXX..XXX', 'XXX..XXX', 'XXX..XXX', 'XXXXXXXX', 'XXXXXXXX', 'XXX..XXX', 'XXX..XXX', 'XXX..XXX']),
      L(['XXX..XXX', 'XXX..XXX', 'XXX..XXX', 'XXX..XXX', 'XXX..XXX', 'XXX..XXX'], 0, 2),
      L(['.X....X.', '.X....X.', '.X....X.', '.X....X.'], 0, 4),
    ],
  },
  {
    id: 'pyramid', name: 'Pyramid', layers: [
      L(['XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX']),
      L(['XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX'], 2, 2),
      L(['XXXX', 'XXXX', 'XXXX', 'XXXX'], 4, 4),
      L(['XX', 'XX'], 6, 6),
    ],
  },
  {
    id: 'grand', name: 'Grand Pyramid', layers: [
      L(['XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX', 'XXXXXXXX']),
      L(['XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX', 'XXXXXX'], 2, 2),
      L(['XXXX', 'XXXX', 'XXXX', 'XXXX', 'XXXX'], 4, 4),
      L(['XX', 'XX', 'XX'], 6, 6),
      L(['XX'], 6, 8),
    ],
  },
  {
    id: 'turtle', name: 'Classic Turtle (144)', wide: true, layers: [
      L(['.XXXXXXXXXXXX..', '...XXXXXXXX....', '..XXXXXXXXXX...', '.XXXXXXXXXXXX..', '.XXXXXXXXXXXX..', '..XXXXXXXXXX...', '...XXXXXXXX....', '.XXXXXXXXXXXX..']),
      L(['', '....XXXXXX', '....XXXXXX', '....XXXXXX', '....XXXXXX', '....XXXXXX', '....XXXXXX']),
      L(['', '', '.....XXXX', '.....XXXX', '.....XXXX', '.....XXXX']),
      L(['', '', '', '......XX', '......XX']),
    ],
    extra: [[0, 7, 0], [26, 7, 0], [28, 7, 0], [13, 7, 4]],
  },
];

export function positionsOf(layout) {
  const pos = [];
  layout.layers.forEach((layer, z) => {
    layer.rows.forEach((row, r) => {
      for (let c = 0; c < row.length; c++) if (row[c] === 'X') pos.push({ x: c * 2 + (layer.dx || 0), y: r * 2 + (layer.dy || 0), z });
    });
  });
  for (const [x, y, z] of layout.extra || []) pos.push({ x, y, z });
  // a board needs an even number of tiles; drop the highest, last tile if odd
  if (pos.length % 2) {
    let k = 0;
    pos.forEach((p, i) => { if (p.z >= pos[k].z) k = i; });
    pos.splice(k, 1);
  }
  return pos;
}

// Level ladder: easy versions of each shape first, then trickier deals of the same shapes.
export const LADDER = ['garden', 'stones', 'star', 'butterfly', 'teacup', 'heart', 'flower', 'fortress', 'turtlejr', 'bridges', 'towers', 'pyramid', 'grand'];

export function levelInfo(n, customs = []) {
  const all = LADDER;
  const idx = (n - 1) % all.length;
  const round = Math.floor((n - 1) / all.length);
  const layout = LAYOUTS.find(l => l.id === all[idx]);
  return { n, layout, difficulty: Math.min(2, round), seed: 1000 + n * 7919 };
}

export function findLayout(id, customs = []) {
  return LAYOUTS.find(l => l.id === id) || customs.find(l => l.id === id) || LAYOUTS[0];
}
