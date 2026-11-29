import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping } from 'three';
import { clamp, fbm, smoothstep } from '../../core/math';

export function makeRiverTexture(): CanvasTexture {
  const w = 64;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const edge = 1 - smoothstep(0.3, 0.5, Math.abs(x / (w - 1) - 0.5));
      const ripple = fbm(x * 0.08, y * 0.045, 3);
      const v = 0.75 + ripple * 0.35;
      d[i] = clamp(220 * v, 0, 255);
      d[i + 1] = clamp(245 * v, 0, 255);
      d[i + 2] = clamp(255 * v, 0, 255);
      d[i + 3] = clamp(edge * 255, 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(1, 7);
  return tex;
}

/** 雨林瀑布水幕：纵向拉长的水流条纹 */
export function makeFallTexture(): CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const streak = fbm(x * 0.09, y * 0.012, 3);
      const v = 0.62 + streak * 0.62;
      d[i] = clamp(198 * v, 0, 255);
      d[i + 1] = clamp(232 * v, 0, 255);
      d[i + 2] = clamp(255 * v, 0, 255);
      d[i + 3] = clamp((0.35 + streak * 0.65) * 255, 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(1, 2.2);
  return tex;
}

export function makeLavaFlowTexture(): CanvasTexture {
  const w = 128;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const u = (x / (w - 1)) * 2 - 1;
      const edge = 1 - Math.pow(Math.abs(u), 2.4);
      const n = fbm(x * 0.055, y * 0.018, 4);
      const streak = 0.55 + 0.45 * Math.sin(y * 0.05 + n * 5);
      const heat = clamp(edge * (0.45 + 0.55 * n) * streak, 0, 1);
      d[i] = clamp(175 + heat * 80, 0, 255);
      d[i + 1] = clamp(30 + heat * 165, 0, 255);
      d[i + 2] = clamp(8 + heat * 70, 0, 255);
      d[i + 3] = clamp((0.34 + 0.66 * edge) * 255 * (0.62 + 0.38 * streak), 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new CanvasTexture(canvas);
  t.wrapS = ClampToEdgeWrapping;
  t.wrapT = RepeatWrapping;
  return t;
}
