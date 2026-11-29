import { CanvasTexture, RepeatWrapping, type WebGLRenderer } from 'three';
import type { BiomeId } from '../../types';
import { clamp, fbm, hash2, valueNoise } from '../../core/math';

export function makeDetailTexture(biome: BiomeId, renderer: WebGLRenderer): CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      let v: number;
      let tint = 0;
      if (biome === 'plains') {
        v = valueNoise(x * 0.42, y * 0.09) * 0.5 + fbm(x * 0.07, y * 0.05, 3) * 0.5;
        v = 0.84 + v * 0.3;
        tint = 0.012;
      } else if (biome === 'village') {
        v = valueNoise(x * 0.36, y * 0.1) * 0.45 + fbm(x * 0.06, y * 0.05, 3) * 0.55;
        v = 0.85 + v * 0.28;
      } else {
        v = fbm(x * 0.12, y * 0.1, 4);
        v = 0.78 + v * 0.3;
        tint = 0.01;
      }
      const fine = (hash2(x, y) - 0.5) * 0.07;
      const base = clamp(v + fine, 0.68, 1.08) * 255;
      d[i] = clamp(base + tint * 255, 0, 255);
      d[i + 1] = base;
      d[i + 2] = clamp(base - tint * 255, 0, 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(9.7, 9.7);
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}
