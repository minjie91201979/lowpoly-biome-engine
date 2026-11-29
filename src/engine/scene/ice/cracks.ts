/** 冰面裂纹贴图：抖动网格折线 + fbm 冷色噪声 */
import { CanvasTexture, ClampToEdgeWrapping, type Texture } from 'three';
import { clamp, fbm, hash2 } from '../../core/math';

let cached: Texture | null = null;

export function makeIceCrackTexture(): Texture {
  if (cached) return cached;
  const size = 512;
  const N = 9;
  const cell = size / N;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const pts: Array<Array<[number, number]>> = [];
  for (let j = 0; j <= N; j++) {
    pts[j] = [];
    for (let i = 0; i <= N; i++) {
      const edge = i === 0 || i === N || j === 0 || j === N;
      pts[j]![i] = [
        i * cell + (edge ? 0 : (hash2(i + 3, j * 7) - 0.5) * cell * 0.9),
        j * cell + (edge ? 0 : (hash2(j + 11, i * 5) - 0.5) * cell * 0.9),
      ];
    }
  }

  ctx.lineCap = 'round';
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(232,250,255,0.9)';
  for (let j = 0; j <= N; j++) {
    for (let i = 0; i < N; i++) {
      if (hash2(i + 7, j * 3 + 2) > 0.16) {
        ctx.beginPath();
        ctx.moveTo(pts[j]![i]![0], pts[j]![i]![1]);
        ctx.lineTo(pts[j]![i + 1]![0], pts[j]![i + 1]![1]);
        ctx.stroke();
      }
    }
  }
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j < N; j++) {
      if (hash2(i * 5 + 11, j + 3) > 0.16) {
        ctx.beginPath();
        ctx.moveTo(pts[j]![i]![0], pts[j]![i]![1]);
        ctx.lineTo(pts[j + 1]![i]![0], pts[j + 1]![i]![1]);
        ctx.stroke();
      }
    }
  }

  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4;
      const n = fbm(x * 0.018, y * 0.018, 3);
      d[k] = clamp(d[k]! + n * 26, 0, 255);
      d[k + 1] = clamp(d[k + 1]! + n * 22, 0, 255);
      d[k + 2] = clamp(d[k + 2]! + n * 16, 0, 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping;
  cached = tex;
  return tex;
}
