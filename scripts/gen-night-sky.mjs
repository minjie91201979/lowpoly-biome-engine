/** 生成高分辨率夜空整图（细星点，避免低像素块状） */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(__dirname, '../public/sky/night.jpg');

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildRaw(w, h) {
  const data = Buffer.alloc(w * h * 3);
  const rnd = mulberry32(77);

  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    const br = 2 + 18 * t;
    const bg = 4 + 24 * t;
    const bb = 12 + 36 * t;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      const u = x / w;
      const v = y / h;
      let band = 1 - Math.abs(u * 0.85 + v * 0.35 - 0.55) / 0.22;
      band = band < 0 ? 0 : band * band;
      const a = 0.12 * band;
      data[i] = br + (90 - br) * a;
      data[i + 1] = bg + (110 - bg) * a;
      data[i + 2] = bb + (170 - bb) * a;
    }
  }

  function stamp(cx, cy, core, halo, bright) {
    const rMax = Math.ceil(halo);
    const x0 = Math.max(0, Math.floor(cx - rMax));
    const x1 = Math.min(w - 1, Math.ceil(cx + rMax));
    const y0 = Math.max(0, Math.floor(cy - rMax));
    const y1 = Math.min(h - 1, Math.ceil(cy + rMax));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.sqrt(dx * dx + dy * dy);
        let a = 0;
        if (d <= core) a = bright;
        else if (d <= halo) a = bright * (1 - (d - core) / (halo - core + 1e-6)) * 0.55;
        else continue;
        const i = (y * w + x) * 3;
        data[i] += (235 - data[i]) * a;
        data[i + 1] += (242 - data[i + 1]) * a;
        data[i + 2] += (255 - data[i + 2]) * a;
      }
    }
  }

  for (let i = 0; i < 14000; i++) {
    stamp(rnd() * w, rnd() * h, 0.2 + rnd() * 0.4, 0.75 + rnd() * 1.2, 0.28 + rnd() * 0.55);
  }
  for (let i = 0; i < 320; i++) {
    stamp(rnd() * w, rnd() * h * 0.85, 0.65 + rnd() * 0.55, 2.0 + rnd() * 2.0, 0.72 + rnd() * 0.28);
  }
  for (let i = 0; i < 55; i++) {
    const cx = 40 + rnd() * (w - 80);
    const cy = 40 + rnd() * (h * 0.7);
    stamp(cx, cy, 1.0, 4.0, 0.95);
    for (let k = -10; k <= 10; k++) {
      if (!k) continue;
      const a = 0.26 * (1 - Math.abs(k) / 10);
      for (const [sx, sy] of [
        [cx + k, cy],
        [cx, cy + k],
      ]) {
        if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
        const idx = (Math.floor(sy) * w + Math.floor(sx)) * 3;
        data[idx] += (230 - data[idx]) * a;
        data[idx + 1] += (240 - data[idx + 1]) * a;
        data[idx + 2] += (255 - data[idx + 2]) * a;
      }
    }
  }

  for (let i = 0; i < data.length; i++) {
    data[i] = Math.max(0, Math.min(255, data[i] | 0));
  }
  return data;
}

const w = 4096;
const h = 2048;
const data = buildRaw(w, h);
await sharp(data, { raw: { width: w, height: h, channels: 3 } })
  .jpeg({ quality: 93, mozjpeg: true })
  .toFile(out);

// 同步更新 stars 兜底文件
fs.copyFileSync(out, path.join(__dirname, '../public/sky/stars.jpg'));
console.log('saved', out, fs.statSync(out).size);
