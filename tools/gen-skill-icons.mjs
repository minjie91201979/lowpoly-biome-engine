/**
 * 生成技能与蓝瓶图标（lowpoly 风格 SVG，64×64）。
 * 用法：node tools/gen-skill-icons.mjs
 * 输出：public/icons/skill-*.svg、public/icons/potion-mp.svg
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/icons');
mkdirSync(outDir, { recursive: true });

const poly = (pts, fill, extra = '') =>
  `<polygon points="${pts}" fill="${fill}" ${extra}/>`;
const circle = (cx, cy, r, fill, extra = '') =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const rect = (x, y, w, h, fill, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const path = (d, fill = 'none', extra = '') =>
  `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (x1, y1, x2, y2, stroke, w = 2, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
const GLOW = 'stroke-linejoin="round"';

const ICONS = {
  // —— 战士 ——
  cleave: () =>
    path('M8 44 Q32 6 56 44', 'none', `stroke="#ffb15c" stroke-width="5" fill="none" ${GLOW}`) +
    path('M14 48 Q32 18 50 48', 'none', 'stroke="#ffe0a8" stroke-width="2.5" fill="none"') +
    poly('28,48 36,48 34,56 30,56', '#8a5a2b') +
    poly('6,46 14,40 16,50', '#ffd491') +
    poly('58,46 50,40 48,50', '#ffd491'),

  charge: () =>
    poly('18,50 46,18 50,14 44,24 16,56', '#9a6a34') +
    poly('20,48 46,20 48,18 46,24 18,52', '#e0b070') +
    poly('44,10 58,8 52,20', '#ffd07a') +
    line('8', '56', '22', '42', '#ff9d4a', 3) +
    line('5', '46', '16', '35', '#ff9d4a', 2) +
    line('12', '60', '24', '48', '#ff9d4a', 2),

  shockwave: () =>
    path('M6 46 Q32 30 58 46', 'none', 'stroke="#d9a066" stroke-width="4" fill="none"') +
    path('M12 54 Q32 40 52 54', 'none', 'stroke="#f0c18a" stroke-width="3" fill="none"') +
    path('M18 60 Q32 50 46 60', 'none', 'stroke="#ffd9a8" stroke-width="2" fill="none"') +
    poly('26,10 38,10 36,30 28,30', '#8a5a2b') +
    poly('22,8 42,8 38,14 26,14', '#e0b070'),

  warcry: () =>
    poly('32,8 42,24 36,34 28,34 22,24', '#ff7a3c') +
    poly('32,14 38,26 32,32 26,26', '#ffd089') +
    path('M10 40 Q6 52 18 56', 'none', 'stroke="#ffb15c" stroke-width="3" fill="none"') +
    path('M54 40 Q58 52 46 56', 'none', 'stroke="#ffb15c" stroke-width="3" fill="none"') +
    line('30', '34', '30', '58', '#ffe0a8', 2) +
    line('34', '34', '34', '58', '#ffe0a8', 2),

  execute: () =>
    poly('30,6 38,20 34,40 30,44 26,40 22,20', '#e8eef5') +
    poly('30,6 26,20 30,44 34,40 38,20', '#ffffff') +
    rect('20', '42', '20', '5', '#8a5a2b') +
    rect('28', '47', '4', '12', '#5c3a1e') +
    path('M12 52 L22 44 L18 58 Z', '#ff4d4d') +
    path('M52 52 L42 44 L46 58 Z', '#ff4d4d'),

  // —— 法师 ——
  fireball: () =>
    poly('32,6 44,24 40,36 50,30 46,50 32,58 18,50 14,30 24,36 20,24', '#e8572e') +
    poly('32,16 40,32 32,54 24,32', '#ffb04a') +
    poly('32,28 36,40 32,50 28,40', '#ffe08a') +
    circle('32', '26', '4', '#fff3c4'),

  nova: () =>
    poly('32,6 40,22 32,32 24,22', '#c9efff') +
    poly('58,32 42,40 32,32 42,24', '#9fdcf7') +
    poly('32,58 24,42 32,32 40,42', '#c9efff') +
    poly('6,32 22,24 32,32 22,40', '#9fdcf7') +
    circle('32', '32', '7', '#ffffff'),

  missiles: () =>
    poly('8,20 22,16 18,24', '#c8a6ff') +
    poly('8,32 22,30 18,36', '#d9c2ff') +
    poly('8,44 22,44 18,50', '#c8a6ff') +
    poly('24,20 38,16 34,24', '#d9c2ff') +
    poly('24,32 38,30 34,36', '#c8a6ff') +
    poly('24,44 38,44 34,50', '#d9c2ff') +
    poly('42,18 58,12 50,26', '#b69cff') +
    poly('42,32 60,32 50,38', '#c8a6ff') +
    poly('42,46 58,52 50,40', '#b69cff'),

  blink: () =>
    poly('32,6 50,30 38,30 46,56 26,34 38,34', '#c4a6ff') +
    poly('32,6 26,34 38,34 32,14', '#e2d4ff') +
    circle('52', '12', '3', '#ffffff') +
    circle('12', '50', '2.5', '#e2d4ff') +
    circle('56', '50', '2', '#e2d4ff'),

  meteor: () =>
    path('M52 6 L34 30 L44 34 L28 54', 'none', 'stroke="#ffb04a" stroke-width="7" stroke-linecap="round"') +
    poly('32,42 46,48 40,60 24,60 18,48', '#e8572e') +
    poly('32,46 42,50 36,58 28,58 22,50', '#ffb04a') +
    poly('32,50 37,54 32,58 27,54', '#ffe08a') +
    circle('52', '8', '4', '#fff3c4'),

  // —— 游侠 ——
  pierce: () =>
    line('6', '54', '56', '10', '#c8a86a', 3) +
    poly('56,10 44,14 50,22', '#e8d69a') +
    line('12', '48', '4', '40', '#d8f5a0', 2) +
    line('24', '36', '16', '28', '#d8f5a0', 2) +
    line('36', '24', '28', '16', '#d8f5a0', 2) +
    poly('8,58 16,50 20,58', '#8a5a2b'),

  poison: () =>
    line('8', '54', '46', '16', '#8a5a2b', 3) +
    poly('46,16 38,16 44,24', '#e8d69a') +
    poly('48,12 58,18 52,30 40,26 38,18', '#9ade6a') +
    circle('48', '21', '3', '#d8ff9a') +
    circle('28', '40', '2', '#9ade6a') +
    circle('20', '48', '1.5', '#9ade6a'),

  multishot: () =>
    line('12', '32', '54', '10', '#c8a86a', 2.5) +
    line('12', '32', '56', '22', '#c8a86a', 2.5) +
    line('12', '32', '58', '32', '#c8a86a', 2.5) +
    line('12', '32', '56', '42', '#c8a86a', 2.5) +
    line('12', '32', '54', '54', '#c8a86a', 2.5) +
    poly('6,26 16,32 6,38', '#a6e39a') +
    circle('56', '10', '2', '#e8ffd0') +
    circle('58', '32', '2', '#e8ffd0') +
    circle('54', '54', '2', '#e8ffd0'),

  trap: () =>
    path('M10 50 L18 18 L26 50 L34 18 L42 50 L50 18 L58 50', 'none', 'stroke="#8fc95a" stroke-width="3" fill="none"') +
    circle('18', '18', '3', '#d8ff9a') +
    circle('34', '18', '3', '#d8ff9a') +
    circle('50', '18', '3', '#d8ff9a') +
    path('M6 56 Q32 46 58 56', 'none', 'stroke="#5f9a3c" stroke-width="3" fill="none"'),

  dash: () =>
    poly('10,52 30,20 24,20 40,8 34,28 28,28 46,56 26,38 32,38', '#a6e39a') +
    poly('16,56 28,40 32,40 24,58', '#e0ffd0') +
    line('48', '12', '58', '6', '#d8ff9a', 2) +
    line('50', '22', '60', '18', '#d8ff9a', 2),

  'potion-mp': () =>
    rect('26', '8', '12', '8', '#8a94a6') +
    path('M24 16 Q32 20 40 16 L44 34 Q48 52 32 58 Q16 52 20 34 Z', '#3a5a9a') +
    path('M22 34 Q32 38 42 34 L44 40 Q40 56 32 58 Q24 56 20 40 Z', '#5a8fe0') +
    poly('28,30 36,30 34,38 30,38', '#bfe0ff') +
    circle('32', '24', '2.5', '#ffffff'),
};

function svg(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${body}</svg>\n`;
}

let count = 0;
for (const [name, draw] of Object.entries(ICONS)) {
  const file = name === 'potion-mp' ? 'potion-mp.svg' : `skill-${name}.svg`;
  writeFileSync(resolve(outDir, file), svg(draw()), 'utf8');
  count++;
}
console.log(`生成 ${count} 个图标 -> ${outDir}`);
