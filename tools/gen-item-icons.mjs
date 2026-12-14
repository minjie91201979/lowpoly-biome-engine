/**
 * 生成背包物品图标（lowpoly 风格 SVG）。
 * 用法：node tools/gen-item-icons.mjs
 * 输出：public/icons/*.svg
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

const poly = (pts, fill, extra = '') =>
  `<polygon points="${pts}" fill="${fill}" ${extra}/>`;
const path = (d, fill, extra = '') =>
  `<path d="${d}" fill="${fill}" ${extra}/>`;
const circle = (cx, cy, r, fill, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const line = (x1, y1, x2, y2, stroke, w = 2, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;

const ICONS = {
  leaf: () =>
    poly('32,8 20,26 30,32 16,44 32,56 48,44 34,32 44,26', '#63b45a') +
    poly('32,8 20,26 30,32 32,56 48,44 34,32 44,26', '#7fd06e') +
    line('32', '54', '32', '30', '#2f6b32', 2),

  shard: () =>
    poly('32,7 47,25 40,52 24,52 17,25', '#8fa8bd') +
    poly('32,7 17,25 24,52 32,52', '#b9cbd9') +
    poly('32,7 47,25 32,30', '#dceaf4'),

  sand: () =>
    poly('9,49 25,25 38,41 55,16 58,49', '#c9753f') +
    poly('9,49 25,25 32,49', '#e0a463') +
    circle('43', '19', '3', '#f2c078'),

  vine: () =>
    path('M16 54 Q26 40 18 28 Q30 22 32 10', 'none', 'stroke="#4f9a43" stroke-width="4" fill="none" stroke-linecap="round"') +
    poly('18,30 5,22 14,14 26,25', '#67b957') +
    poly('28,22 27,7 39,10 38,23', '#7ed06b') +
    poly('20,46 8,40 16,32 27,41', '#5cab50'),

  ice: () =>
    poly('32,6 45,22 39,45 32,57 25,45 19,22', '#8fd8f5') +
    poly('32,6 19,22 25,45 32,57', '#c9efff') +
    poly('32,6 45,22 32,30', '#ecfaff') +
    line('32', '30', '32', '55', '#5aa8cf', 1.5),

  ember: () =>
    poly('32,7 43,24 40,35 50,30 47,48 32,57 17,48 14,30 24,35 22,24', '#e8572e') +
    poly('32,17 39,33 32,53 25,33', '#ffb04a') +
    poly('32,28 35,39 32,49 29,39', '#ffe08a'),

  shell: () =>
    path('M10 44 A22 22 0 0 1 54 44 Z', '#e8b6a8') +
    path('M14 44 A18 18 0 0 1 50 44 Z', '#f5d2bf') +
    line('32', '44', '32', '24', '#c47f74', 1.5) +
    line('32', '44', '20', '28', '#c47f74', 1.5) +
    line('32', '44', '44', '28', '#c47f74', 1.5),

  ore: () =>
    poly('10,44 18,20 38,14 54,30 48,50 22,52', '#7d6b58') +
    poly('18,20 38,14 32,38 10,44', '#9c8670') +
    poly('32,38 54,30 48,50 22,52', '#635443') +
    poly('26,27 36,23 33,33 24,35', '#cfd8dc'),

  potion: () =>
    rect('27', '8', '10', '9', '#a9c3d6', 'rx="2"') +
    path('M26 17 H38 V23 Q48 29 48 41 Q48 53 32 53 Q16 53 16 41 Q16 29 26 23 Z', '#bcd9e8', 'stroke="#7fa7bd" stroke-width="1.5"') +
    path('M18 38 Q25 34 32 38 Q39 42 46 38 V44 Q46 52 32 52 Q18 52 18 44 Z', '#e5484d') +
    circle('28', '44', '3', '#ff8f91'),

  sword: () =>
    poly('40,7 50,9 30,38 22,42 26,34', '#d8e4ec') +
    poly('40,7 44,26 26,34 22,42', '#9db5c6') +
    poly('18,30 30,26 35,33 22,38', '#d8a34a') +
    line('22', '38', '12', '52', '#6f4a2c', 5) +
    circle('11', '53', '3', '#d8a34a'),

  axe: () =>
    line('18', '52', '39', '17', '#7a5330', 5) +
    poly('34,9 50,15 51,30 38,34 30,22', '#b8c9d4') +
    poly('34,9 30,22 38,34 32,26', '#8fa7b8') +
    poly('50,15 51,30 38,34 43,22', '#e2edf3'),

  spear: () =>
    line('17', '54', '42', '17', '#7a5330', 4) +
    poly('37,6 49,12 42,26 32,20', '#c3d5e0') +
    poly('37,6 32,20 42,26', '#93adbe') +
    poly('43,8 49,12 42,26', '#ecf5fa') +
    poly('20,46 27,39 31,45 24,52', '#d8a34a'),

  fang: () =>
    path('M22 10 Q40 14 42 32 Q43 46 28 55 Q38 38 30 26 Z', '#cfe0d2') +
    path('M22 10 Q30 26 28 55 Q38 38 30 26 Z', '#9bbca1') +
    line('20', '14', '34', '10', '#7a5330', 4),

  staff: () =>
    line('20', '56', '38', '20', '#7a5330', 5) +
    circle('41', '16', '9', '#7a6cd8') +
    circle('41', '16', '5', '#c8bcff') +
    circle('39', '14', '2', '#ffffff') +
    path('M32 22 L45 27 L38 33 Z', '#a89ae8'),

  bow: () =>
    path('M22 8 Q55 32 22 56', 'none', 'stroke="#a5753d" stroke-width="5" fill="none"') +
    line('22', '8', '22', '56', '#e6e0c6', 1.5) +
    line('14', '32', '50', '32', '#cbb98a', 2) +
    poly('50,32 41,27 41,37', '#dbe6ee'),

  armor: () =>
    path('M18 14 L28 9 H36 L46 14 L50 24 L43 29 L44 54 H20 L21 29 L14 24 Z', '#8fa4b8') +
    path('M18 14 L28 9 H32 V54 H20 L21 29 L14 24 Z', '#b8cad8') +
    path('M32 14 L26 20 V32 L32 38 L38 32 V20 Z', '#e0c66a') +
    line('21', '44', '43', '44', '#64798d', 1.5),

  ring: () =>
    circle('32', '38', '14', 'none', 'stroke="#e6b84f" stroke-width="6"') +
    circle('32', '38', '14', 'none', 'stroke="#ffe0a0" stroke-width="2"') +
    poly('32,8 41,17 32,28 23,17', '#7fd3ff') +
    poly('32,8 23,17 32,28', '#bceaff'),

  boots: () =>
    path('M13 12 H25 V37 Q25 42 31 43 L38 45 V54 H11 V43 Q11 36 13 30 Z', '#8a6748') +
    path('M36 12 H48 V30 Q50 36 50 43 H36 V45 L31 43 Q25 42 25 37 V12 Z', '#a17d58') +
    rect('11', '50', '27', '5', '#5f4630', 'rx="2"'),

  unknown: () =>
    circle('32', '32', '20', '#596f88') +
    path('M25 24 Q32 16 39 24 Q34 29 32 33 V38', 'none', 'stroke="#e6f0fa" stroke-width="4" fill="none"') +
    circle('32', '46', '3', '#e6f0fa'),
};

for (const [name, draw] of Object.entries(ICONS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="1" y="1" width="62" height="62" rx="12" fill="#0d1a30" fill-opacity=".82"/>
  <polygon points="1,13 13,1 63,1 51,1" fill="#ffffff" fill-opacity=".04"/>
  ${draw()}
</svg>
`;
  writeFileSync(resolve(outDir, `${name}.svg`), svg, 'utf8');
}
console.log(`generated ${Object.keys(ICONS).length} icons -> ${outDir}`);
