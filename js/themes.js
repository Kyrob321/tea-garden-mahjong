// Color themes. Each one sets CSS variables; the studio can make more.

export const THEMES = [
  { id: 'jade', name: 'Jade Classic', bgTop: '#1f5d4c', bgBottom: '#0d3329', panel: '#123f33', text: '#f4f1e6', accent: '#e9b949', tileFace: '#fbf6e9', tileFace2: '#efe5cc', tileEdge: '#c9b07a', tileBack: '#2b7a62', pattern: 'lattice' },
  { id: 'teagarden', name: 'Tea Garden', bgTop: '#a9c4a0', bgBottom: '#6e9370', panel: '#56795a', text: '#fbfaf3', accent: '#f2a65a', tileFace: '#fffdf6', tileFace2: '#f3ecd9', tileEdge: '#d2bf91', tileBack: '#7d5c44', pattern: 'leaves' },
  { id: 'ocean', name: 'Seaside', bgTop: '#4aa3c7', bgBottom: '#1b5d86', panel: '#1e5577', text: '#f2fbff', accent: '#ffd36e', tileFace: '#fffdf8', tileFace2: '#efe9dc', tileEdge: '#c8b893', tileBack: '#2f86a8', pattern: 'waves' },
  { id: 'blossom', name: 'Cherry Blossom', bgTop: '#f3c6cf', bgBottom: '#c9879a', panel: '#a86479', text: '#fffafb', accent: '#7b3f61', tileFace: '#fffefb', tileFace2: '#f6ece6', tileEdge: '#dcc0b0', tileBack: '#c06b86', pattern: 'petals' },
  { id: 'sunset', name: 'Autumn Sunset', bgTop: '#e58a4e', bgBottom: '#8c3b2f', panel: '#7a3a2c', text: '#fff7ee', accent: '#ffe08a', tileFace: '#fffaf0', tileFace2: '#f3e4c8', tileEdge: '#d0a873', tileBack: '#a4512c', pattern: 'leaves' },
  { id: 'night', name: 'Quiet Night', bgTop: '#2a3152', bgBottom: '#10142a', panel: '#1c2240', text: '#eef0ff', accent: '#9ec5ff', tileFace: '#f7f4ec', tileFace2: '#e3ddce', tileEdge: '#a99c80', tileBack: '#3b4778', pattern: 'stars' },
];

const PATTERNS = {
  lattice: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'><path d='M0 24h48M24 0v48' stroke='${c}' stroke-width='1' opacity='.045'/><circle cx='24' cy='24' r='5' fill='none' stroke='${c}' opacity='.05'/></svg>`,
  leaves: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80'><path d='M20 30c8-14 22-14 26-10-4 4-12 18-26 10z' fill='${c}' opacity='.06'/><path d='M56 66c6-10 16-10 19-7-3 3-9 13-19 7z' fill='${c}' opacity='.05'/></svg>`,
  waves: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='30'><path d='M0 15q10-10 20 0t20 0 20 0 20 0' fill='none' stroke='${c}' stroke-width='2' opacity='.06'/></svg>`,
  petals: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='90' height='90'><ellipse cx='20' cy='24' rx='7' ry='4' transform='rotate(30 20 24)' fill='${c}' opacity='.18'/><ellipse cx='66' cy='60' rx='6' ry='3.5' transform='rotate(-20 66 60)' fill='${c}' opacity='.14'/></svg>`,
  stars: (c) => `<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><circle cx='14' cy='20' r='1.3' fill='${c}' opacity='.5'/><circle cx='70' cy='42' r='1' fill='${c}' opacity='.4'/><circle cx='40' cy='80' r='1.6' fill='${c}' opacity='.35'/><circle cx='88' cy='88' r='.9' fill='${c}' opacity='.5'/></svg>`,
  none: () => '',
};

export function applyTheme(t, bgPhoto) {
  const s = document.documentElement.style;
  for (const k of ['bgTop', 'bgBottom', 'panel', 'text', 'accent', 'tileFace', 'tileFace2', 'tileEdge', 'tileBack'])
    s.setProperty('--' + k, t[k]);
  const p = (PATTERNS[t.pattern] || PATTERNS.none)('#ffffff');
  s.setProperty('--pattern', p ? `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(p)}")` : 'none');
  s.setProperty('--bgPhoto', bgPhoto ? `url("${bgPhoto}")` : 'none');
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.setAttribute('content', t.bgTop);
}
