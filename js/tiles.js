// Tile faces. Classic faces are drawn as SVG; picture sets (emoji) are drawn on a canvas.
// Every face becomes a CSS class .f-<id> with a background image.

const B = '#1f5fa8', G = '#1d8048', R = '#c62f28', INK = '#17233f';
const CJK = "'PingFang SC','Hiragino Sans GB','Heiti SC','Noto Sans CJK SC','Microsoft YaHei',sans-serif";
const NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

function dot(x, y, r, c) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.7}" fill="#fff"/>` +
    `<circle cx="${x}" cy="${y}" r="${r * 0.48}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.17}" fill="#fff"/>`;
}

const DOTS = {
  1: [[30, 41, 19, R]],
  2: [[30, 22, 11, G], [30, 60, 11, B]],
  3: [[15, 18, 9.5, B], [30, 41, 9.5, R], [45, 64, 9.5, G]],
  4: [[18, 23, 10, B], [42, 23, 10, G], [18, 59, 10, G], [42, 59, 10, B]],
  5: [[16, 19, 9, B], [44, 19, 9, G], [30, 41, 9, R], [16, 63, 9, G], [44, 63, 9, B]],
  6: [[18, 16, 8.5, G], [42, 16, 8.5, G], [18, 41, 8.5, R], [42, 41, 8.5, R], [18, 65, 8.5, R], [42, 65, 8.5, R]],
  7: [[12, 13, 7, G], [30, 21, 7, G], [48, 29, 7, G], [18, 49, 7.5, R], [42, 49, 7.5, R], [18, 68, 7.5, R], [42, 68, 7.5, R]],
  8: [[18, 13, 8, B], [42, 13, 8, B], [18, 32, 8, B], [42, 32, 8, B], [18, 51, 8, B], [42, 51, 8, B], [18, 70, 8, B], [42, 70, 8, B]],
  9: [[13, 17, 7.8, B], [30, 17, 7.8, B], [47, 17, 7.8, B], [13, 41, 7.8, R], [30, 41, 7.8, R], [47, 41, 7.8, R], [13, 65, 7.8, G], [30, 65, 7.8, G], [47, 65, 7.8, G]],
};

function stick(x, y, h, c) {
  const w = 7;
  return `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="3.5" fill="${c}"/>` +
    `<rect x="${x - w / 2 - 0.6}" y="${y + h / 2 - 1.3}" width="${w + 1.2}" height="2.6" rx="1.3" fill="${c}" opacity=".9"/>` +
    `<line x1="${x}" y1="${y + 2.5}" x2="${x}" y2="${y + h - 2.5}" stroke="#fff" stroke-width="1.2" opacity=".55"/>`;
}

function bamboo(n) {
  const rows2 = [[8, 30], [44, 30]], rows3 = [[5, 21], [30, 21], [55, 21]];
  const place = (cols, [y, h], color) => cols.map((x, i) => stick(x, y, h, Array.isArray(color) ? color[i] : color)).join('');
  switch (n) {
    case 2: return place([30], rows2[0], G) + place([30], rows2[1], B);
    case 3: return place([30], rows2[0], G) + place([20, 40], rows2[1], [B, B]);
    case 4: return place([19, 41], rows2[0], [G, B]) + place([19, 41], rows2[1], [B, G]);
    case 5: return place([15, 45], rows2[0], G) + place([30], [26, 30], R) + place([15, 45], rows2[1], B);
    case 6: return place([14, 30, 46], rows2[0], G) + place([14, 30, 46], rows2[1], B);
    case 7: return place([30], rows3[0], R) + place([14, 30, 46], rows3[1], G) + place([14, 30, 46], rows3[2], G);
    case 8: return place([12, 24, 36, 48], rows2[0], G) + place([12, 24, 36, 48], rows2[1], B);
    case 9: return [0, 1, 2].map(r => place([14, 30, 46], rows3[r], [G, R, B])).join('');
  }
  return '';
}

function bird() {
  return `<path d="M14 58 C10 40 20 24 34 22 C46 21 52 30 50 40 C48 52 36 60 24 62 Z" fill="${G}"/>` +
    `<path d="M14 58 C6 64 6 74 16 76 C14 70 18 66 24 62 Z" fill="${R}"/>` +
    `<path d="M20 62 C16 70 22 78 30 76 C26 72 26 66 28 61 Z" fill="${B}"/>` +
    `<circle cx="42" cy="18" r="8" fill="${G}"/><circle cx="44" cy="16" r="2.4" fill="#fff"/><circle cx="44.5" cy="16" r="1.2" fill="${INK}"/>` +
    `<path d="M49 18 L57 20 L49 22 Z" fill="#e08a1e"/>` +
    `<path d="M24 38 C30 34 38 36 40 44" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>`;
}

function text(t, x, y, size, color, weight = 700) {
  return `<text x="${x}" y="${y}" font-family="${CJK}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="middle">${t}</text>`;
}

function blossom(cx, cy, r, petal, center) {
  let s = '';
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
    s += `<circle cx="${cx + Math.cos(a) * r}" cy="${cy + Math.sin(a) * r}" r="${r * 0.8}" fill="${petal}"/>`;
  }
  return s + `<circle cx="${cx}" cy="${cy}" r="${r * 0.55}" fill="${center}"/>`;
}

const FLOWER = { f1: ['梅', '#d2436b'], f2: ['蘭', '#7b4bb3'], f3: ['菊', '#d8901a'], f4: ['竹', G] };
const SEASON = { s1: ['春', '#3d9b52'], s2: ['夏', '#d23a2c'], s3: ['秋', '#c77a16'], s4: ['冬', '#2f6db4'] };

// Small corner hints (1–9, E S W N) for anyone who doesn't read the characters.
function corner(face) {
  const k = face[0], v = face.slice(1);
  let t = '', c = INK;
  if ('dbc'.includes(k)) { t = v; c = k === 'd' ? B : k === 'b' ? G : R; }
  else if (k === 'w') t = v;
  if (!t) return '';
  return `<text x="5" y="12" font-family="-apple-system,Helvetica,Arial,sans-serif" font-size="12" font-weight="800" fill="${c}">${t}</text>`;
}

export function classicSVG(face, withCorner) {
  const k = face[0], v = face.slice(1);
  let body = '';
  if (k === 'd') body = DOTS[v].map(([x, y, r, c]) => dot(x, y, r, c)).join('') + (v === '1' ? `<circle cx="30" cy="41" r="23" fill="none" stroke="${G}" stroke-width="2.5" stroke-dasharray="4 3"/>` : '');
  else if (k === 'b') body = v === '1' ? bird() : bamboo(+v);
  else if (k === 'c') body = text(NUMS[v], 30, 36, 28, INK) + text('萬', 30, 72, 31, R);
  else if (k === 'w') body = text({ E: '東', S: '南', W: '西', N: '北' }[v], 30, 56, 44, INK);
  else if (k === 'r') {
    if (v === 'R') body = text('中', 30, 57, 48, R);
    else if (v === 'G') body = text('發', 30, 57, 46, G);
    else body = `<rect x="11" y="12" width="38" height="58" rx="4" fill="none" stroke="${B}" stroke-width="4"/><rect x="18" y="19" width="24" height="44" rx="2" fill="none" stroke="${B}" stroke-width="2"/>`;
  } else if (k === 'f') {
    const [ch, col] = FLOWER[face];
    body = blossom(30, 52, 10, col, '#f4c542') + text(ch, 30, 26, 20, col) + `<path d="M30 64 Q28 72 22 76" stroke="${G}" stroke-width="2.5" fill="none"/>`;
  } else if (k === 's') {
    const [ch, col] = SEASON[face];
    let rays = '';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; rays += `<line x1="${30 + Math.cos(a) * 14}" y1="${54 + Math.sin(a) * 14}" x2="${30 + Math.cos(a) * 20}" y2="${54 + Math.sin(a) * 20}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`; }
    body = rays + `<circle cx="30" cy="54" r="10" fill="${col}"/>` + text(ch, 30, 27, 20, col);
  }
    // with the corner number on, shrink the picture a little so they don't overlap
  const hasCorner = withCorner && corner(face);
  const g = hasCorner ? `<g transform="translate(9 9) scale(.85)">${body}</g>` : body;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 82">${hasCorner ? corner(face) : ''}${g}</svg>`;
}

// ---- Picture sets: one emoji per kind; all flowers share one picture, all seasons another ----
export const PICTURE_SETS = {
  garden: {
    name: 'Garden',
    pics: ['🌷', '🌻', '🌹', '🌼', '🌸', '🪻', '🌺', '💐', '🍀', '🐝', '🦋', '🐞', '🐛', '🐌', '🐦', '🦜', '🕊️', '🐿️', '🍓', '🍒', '🍋', '🍑', '🍐', '🍎', '🥕', '🍅', '🥒', '🌽', '🍄', '🌵', '🌳', '🪴', '☀️', '🌈', '🏡', '🧺'],
  },
  seaside: {
    name: 'Seaside',
    pics: ['🐚', '🦀', '🐠', '🐟', '🐡', '🐬', '🐳', '🦭', '🐙', '🦑', '🦐', '🦞', '🐢', '🦩', '🪼', '🐋', '⛵', '🚤', '⚓', '🏖️', '🏝️', '🌊', '🌅', '🪸', '🦈', '🐧', '🧜‍♀️', '🗺️', '🧭', '⛱️', '🩱', '🍦', '🍹', '🪁', '☀️', '🌙'],
  },
  treats: {
    name: 'Sweet Treats',
    pics: ['🧁', '🍰', '🎂', '🍩', '🍪', '🍫', '🍬', '🍭', '🍮', '🥧', '🍦', '🍨', '🥐', '🥞', '🧇', '🍯', '🍓', '🍒', '🍑', '🍉', '🍇', '🍏', '🍋', '🫐', '☕', '🫖', '🍵', '🥛', '🧃', '🍿', '🥨', '🍡', '🍧', '🍘', '🎁', '🎀'],
  },
};

export function faceIndex(face) {
  if (face[0] === 'f') return 34;
  if (face[0] === 's') return 35;
  const order = ['d', 'b', 'c'];
  if (order.includes(face[0])) return order.indexOf(face[0]) * 9 + (+face.slice(1) - 1);
  return 27 + ['wE', 'wS', 'wW', 'wN', 'rR', 'rG', 'rW'].indexOf(face);
}

function emojiPNG(ch) {
  const c = document.createElement('canvas');
  c.width = 120; c.height = 164;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = "96px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
  g.fillText(ch, 60, 90);
  return c.toDataURL('image/png');
}

const ALL_FACES = (() => {
  const f = [];
  for (const s of ['d', 'b', 'c']) for (let n = 1; n <= 9; n++) f.push(s + n);
  f.push('wE', 'wS', 'wW', 'wN', 'rR', 'rG', 'rW', 'f1', 'f2', 'f3', 'f4', 's1', 's2', 's3', 's4');
  return f;
})();

let styleEl = null;
const cache = {};
export function installFaces(setId, withCorner, customPics) {
  const key = setId + (withCorner ? '+c' : '') + (customPics ? customPics.join('') : '');
  if (!cache[key]) {
    let css = '';
    const pics = setId === 'custom' ? customPics : PICTURE_SETS[setId]?.pics;
    const made = {};
    for (const face of ALL_FACES) {
      let url;
      if (pics) {
        const ch = pics[faceIndex(face)] || '❓';
        url = made[ch] || (made[ch] = emojiPNG(ch));
      } else {
        url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(classicSVG(face, withCorner));
      }
      css += `.f-${face}{background-image:url("${url}")}\n`;
    }
    cache[key] = css;
  }
  if (!styleEl) { styleEl = document.createElement('style'); document.head.appendChild(styleEl); }
  styleEl.textContent = cache[key];
}

export { ALL_FACES };
