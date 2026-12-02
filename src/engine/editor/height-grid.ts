/** 高度覆盖格：双线性采样与圆形笔刷 */
import type { HeightBrushMode } from './scene-document';
import type { HeightGrid } from './scene-document';

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function worldToGrid(grid: HeightGrid, x: number, z: number): { u: number; v: number } {
  const half = grid.worldSize * 0.5;
  const u = ((x + half) / grid.worldSize) * (grid.res - 1);
  const v = ((z + half) / grid.worldSize) * (grid.res - 1);
  return { u, v };
}

export function sampleHeightOffset(grid: HeightGrid, x: number, z: number): number {
  const { u, v } = worldToGrid(grid, x, z);
  if (u < 0 || v < 0 || u > grid.res - 1 || v > grid.res - 1) return 0;
  const u0 = Math.floor(u);
  const v0 = Math.floor(v);
  const u1 = Math.min(u0 + 1, grid.res - 1);
  const v1 = Math.min(v0 + 1, grid.res - 1);
  const fu = u - u0;
  const fv = v - v0;
  const i = (iu: number, iv: number) => grid.offsets[iv * grid.res + iu] ?? 0;
  const a = i(u0, v0);
  const b = i(u1, v0);
  const c = i(u0, v1);
  const d = i(u1, v1);
  return a * (1 - fu) * (1 - fv) + b * fu * (1 - fv) + c * (1 - fu) * fv + d * fu * fv;
}

/** 圆形笔刷写入 offsets；返回是否有改动 */
export function stampHeightBrush(
  grid: HeightGrid,
  x: number,
  z: number,
  radius: number,
  strength: number,
  mode: HeightBrushMode,
  flattenTarget = 0,
): boolean {
  const half = grid.worldSize * 0.5;
  const cell = grid.worldSize / (grid.res - 1);
  const { u: cu, v: cv } = worldToGrid(grid, x, z);
  const rCells = radius / cell + 1;
  const uMin = Math.max(0, Math.floor(cu - rCells));
  const uMax = Math.min(grid.res - 1, Math.ceil(cu + rCells));
  const vMin = Math.max(0, Math.floor(cv - rCells));
  const vMax = Math.min(grid.res - 1, Math.ceil(cv + rCells));
  let changed = false;

  for (let iv = vMin; iv <= vMax; iv++) {
    for (let iu = uMin; iu <= uMax; iu++) {
      const wx = -half + (iu / (grid.res - 1)) * grid.worldSize;
      const wz = -half + (iv / (grid.res - 1)) * grid.worldSize;
      const d = Math.hypot(wx - x, wz - z);
      if (d > radius) continue;
      const w = 1 - d / radius;
      const fall = w * w;
      const idx = iv * grid.res + iu;
      const cur = grid.offsets[idx] ?? 0;
      let next = cur;
      if (mode === 'raise') next = cur + strength * fall;
      else if (mode === 'lower') next = cur - strength * fall;
      else if (mode === 'flatten') next = cur + (flattenTarget - cur) * strength * fall * 0.35;
      else if (mode === 'smooth') {
        let sum = 0;
        let n = 0;
        for (let ov = -1; ov <= 1; ov++) {
          for (let ou = -1; ou <= 1; ou++) {
            const ju = iu + ou;
            const jv = iv + ov;
            if (ju < 0 || jv < 0 || ju >= grid.res || jv >= grid.res) continue;
            sum += grid.offsets[jv * grid.res + ju] ?? 0;
            n++;
          }
        }
        const avg = n > 0 ? sum / n : cur;
        next = cur + (avg - cur) * strength * fall;
      }
      next = clamp(next, -80, 80);
      if (Math.abs(next - cur) > 1e-5) {
        grid.offsets[idx] = next;
        changed = true;
      }
    }
  }
  return changed;
}

export function clearHeightGrid(grid: HeightGrid): void {
  grid.offsets.fill(0);
}
