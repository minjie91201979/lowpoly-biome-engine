/** 纯数学工具：无 Three / DOM 依赖（colorAt 除外） */
import { Color } from 'three';
import type { SkyKey } from '../types';

export function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(a: number, b: number, t: number): number {
  const x = clamp((t - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
}

export function rand(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

/** 确定性噪声：地形配色与细节纹理共用，保证连续无接缝 */
export function hash2(x: number, y: number): number {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

export function fbm(x: number, y: number, oct: number): number {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    v += valueNoise(x * f, y * f) * amp;
    norm += amp;
    f *= 2;
    amp *= 0.5;
  }
  return v / norm;
}

export function colorAt(keys: readonly SkyKey[], t: number): Color {
  let a = keys[0]!;
  let b = keys[keys.length - 1]!;
  for (let i = 0; i < keys.length - 1; i++) {
    if (t >= keys[i]!.t && t <= keys[i + 1]!.t) {
      a = keys[i]!;
      b = keys[i + 1]!;
      break;
    }
  }
  const f = b.t === a.t ? 0 : clamp((t - a.t) / (b.t - a.t), 0, 1);
  return new Color(a.c).lerp(new Color(b.c), f);
}
