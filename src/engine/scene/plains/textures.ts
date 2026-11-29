import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping } from 'three';
import { clamp, fbm, smoothstep } from '../../core/math';

export function makeSoftDiscTexture(isLava = false, edgeStart = 0.68): CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const nx = (x / (size - 1) - 0.5) * 2;
      const ny = (y / (size - 1) - 0.5) * 2;
      const r = Math.sqrt(nx * nx + ny * ny);
      const wobble = (fbm(x * 0.035, y * 0.035, 3) - 0.5) * 0.2;
      const a = 1 - smoothstep(edgeStart + wobble, 0.99 + wobble, r);
      const n = fbm(x * 0.045 + 3, y * 0.045 - 2, 4);
      d[i] = clamp(isLava ? 150 + n * 60 : 62 + n * 22, 0, 255);
      d[i + 1] = clamp(isLava ? 10 + n * 50 : 168 + n * 38, 0, 255);
      d[i + 2] = clamp(isLava ? 0 + n * 12 : 202 + n * 32, 0, 255);
      d[i + 3] = clamp(a * 255, 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return new CanvasTexture(canvas);
}

export function makeRoadTexture(): CanvasTexture {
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
      const n = fbm(x * 0.12, y * 0.06, 3);
      const v = 0.82 + n * 0.3;
      d[i] = clamp(255 * v, 0, 255);
      d[i + 1] = clamp(248 * v, 0, 255);
      d[i + 2] = clamp(232 * v, 0, 255);
      d[i + 3] = clamp(edge * 255, 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = RepeatWrapping;
  tex.repeat.set(1, 10);
  return tex;
}
