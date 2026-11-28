// Memory Lane: a keepsake album that fills in as levels are cleared.
// Photos added in the studio come first; built-in postcards fill the rest.
import { load, save, idbGet, idbSet, idbDel } from './store.js';

const POSTCARDS = [
  ['Morning tea', '🫖', '#f7d9a8', '#f2b77e', 'sun'],
  ['First blooms', '🌷', '#cfe8c4', '#9cc995', 'sun'],
  ['A quiet lake', '🦢', '#bfe0f0', '#7fb6d6', 'sun'],
  ['Sunday drive', '🚗', '#f3e3b5', '#d7b979', 'sun'],
  ['Cookies cooling', '🍪', '#f6d6c2', '#e3a98a', 'sun'],
  ['Butterfly visit', '🦋', '#e4d7f3', '#b8a1db', 'sun'],
  ['Beach day', '🏖️', '#c3e6f2', '#f0d9a3', 'sun'],
  ['Garden harvest', '🍅', '#d8ecc7', '#a8cf89', 'sun'],
  ['Rainy window', '🌧️', '#cfd8e3', '#9fb0c4', 'cloud'],
  ['Fresh lemonade', '🍋', '#fbf0b2', '#f3d670', 'sun'],
  ['Evening walk', '🌅', '#f7c6a3', '#d98b78', 'sun'],
  ['Birdsong', '🐦', '#d9ecf5', '#a5cde3', 'sun'],
  ['Apple picking', '🍎', '#f4d0c4', '#d99a7f', 'sun'],
  ['Cozy blanket', '🧶', '#efd8e6', '#cfa3bf', 'moon'],
  ['First snow', '⛄', '#e4eef7', '#b9cde0', 'moon'],
  ['Holiday lights', '🎄', '#d3e5d3', '#8db58f', 'moon'],
  ['Pie in the oven', '🥧', '#f5dfc0', '#ddb07c', 'sun'],
  ['Picnic', '🧺', '#dcefc8', '#b2d58e', 'sun'],
  ['Stargazing', '🌙', '#5b6a9a', '#2f3866', 'moon'],
  ['Sunflowers', '🌻', '#fbe6a6', '#e9c35c', 'sun'],
  ['Hot cocoa', '☕', '#e9d3c3', '#c49a7c', 'moon'],
  ['Seashells', '🐚', '#f7e1d3', '#e7b9a0', 'sun'],
  ['Autumn leaves', '🍁', '#f4cfa2', '#d98c4f', 'sun'],
  ['Home sweet home', '🏡', '#e2ecd0', '#b6cf96', 'sun'],
];

export function postcardSVG(i) {
  const [title, pic, top, bottom, sky] = POSTCARDS[i % POSTCARDS.length];
  const orb = sky === 'moon' ? `<circle cx="78" cy="22" r="9" fill="#fff9e0"/><circle cx="82" cy="19" r="8" fill="${top}"/>`
    : sky === 'cloud' ? `<g fill="#fff" opacity=".9"><circle cx="70" cy="22" r="8"/><circle cx="80" cy="20" r="10"/><circle cx="90" cy="24" r="7"/></g>`
    : `<circle cx="80" cy="22" r="10" fill="#fff4c2" opacity=".95"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 75"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>` +
    `<rect width="100" height="75" fill="url(#g)"/>${orb}` +
    `<path d="M0 58 Q25 46 50 56 T100 52 V75 H0Z" fill="#fff" opacity=".35"/><path d="M0 64 Q30 56 60 64 T100 62 V75 H0Z" fill="#fff" opacity=".35"/>` +
    `<text x="50" y="50" font-size="30" text-anchor="middle">${pic}</text></svg>`;
}

export function postcardTitle(i) { return POSTCARDS[i % POSTCARDS.length][0]; }

// Photo items: { id, caption, note, fit: 'cover'|'contain', pos: '50% 50%' }
export const album = {
  items() { return load('album', []); },
  setItems(list) { save('album', list); },
  get(id) { return this.items().find(x => x.id === id); },
  update(id, patch) { const l = this.items(); const it = l.find(x => x.id === id); if (it) Object.assign(it, patch); this.setItems(l); },
  async add(dataUrl, caption) {
    const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    if (!await idbSet('photo:' + id, dataUrl)) throw new Error('Photo storage is not available here');
    const list = this.items(); list.push({ id, caption: caption || '', note: '', fit: 'cover', pos: '50% 50%' }); this.setItems(list);
    return id;
  },
  async replace(id, dataUrl) { await idbSet('photo:' + id, dataUrl); },
  async remove(id) { await idbDel('photo:' + id); this.setItems(this.items().filter(x => x.id !== id)); },
  move(id, to) {
    const l = this.items(); const k = l.findIndex(x => x.id === id); if (k < 0) return;
    const [it] = l.splice(k, 1); l.splice(Math.max(0, Math.min(l.length, to)), 0, it); this.setItems(l);
  },
  photo(id) { return idbGet('photo:' + id); },
  // full list of cards: photos first, then (optionally) built-in postcards
  cards(total = 30, withPostcards = true) {
    const photos = this.items().map(p => ({ kind: 'photo', id: p.id, caption: p.caption, note: p.note, fit: p.fit, pos: p.pos }));
    if (!withPostcards) return photos;
    const out = photos.slice();
    let i = 0;
    while (out.length < Math.max(total, photos.length + 6)) { out.push({ kind: 'postcard', i, caption: postcardTitle(i) }); i++; }
    return out;
  },
};

// Turn a stored photo a quarter turn clockwise.
export function rotateDataUrl(url) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.height; c.height = img.width;
      const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(img, 0, 0);
      res(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = rej; img.src = url;
  });
}
