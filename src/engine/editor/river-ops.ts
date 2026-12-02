/** 编辑器河道：折线距离与挖槽量 */
import type { EditorRiver, RiverPoint } from './scene-document';

function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const apx = px - ax;
  const apz = pz - az;
  const ab2 = abx * abx + abz * abz || 1e-6;
  let t = (apx * abx + apz * abz) / ab2;
  t = Math.max(0, Math.min(1, t));
  const qx = ax + abx * t;
  const qz = az + abz * t;
  return Math.hypot(px - qx, pz - qz);
}

/** 到所有河道折线的最小水平距离与对应河 */
export function closestRiverDist(
  rivers: EditorRiver[],
  x: number,
  z: number,
): { dist: number; river: EditorRiver | null } {
  let best = Infinity;
  let hit: EditorRiver | null = null;
  for (const river of rivers) {
    const pts = river.points;
    if (pts.length < 2) continue;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const d = distToSegment(x, z, a.x, a.z, b.x, b.z);
      if (d < best) {
        best = d;
        hit = river;
      }
    }
  }
  return { dist: best, river: hit };
}

/** U 型挖槽深度（从地表往下扣），中心满深、岸坡收 */
export function riverCarveAmount(rivers: EditorRiver[], x: number, z: number): number {
  const { dist, river } = closestRiverDist(rivers, x, z);
  if (!river || dist >= river.bedHalf) return 0;
  const waterHalf = river.bedHalf * 0.55;
  const t = 1 - Math.min(1, Math.max(0, (dist - waterHalf * 0.7) / (river.bedHalf - waterHalf * 0.7 + 1e-6)));
  const center = 1 - Math.min(1, dist / (waterHalf + 1e-6));
  const cutW = Math.max(center, t * 0.7);
  return river.depth * cutW;
}

export function appendRiverPoint(river: EditorRiver, p: RiverPoint): void {
  river.points.push({ x: p.x, z: p.z });
}

export function findNearestControlPoint(
  rivers: EditorRiver[],
  x: number,
  z: number,
  maxDist: number,
): { river: EditorRiver; index: number } | null {
  let bestRiver: EditorRiver | null = null;
  let bestIndex = -1;
  let bestD = maxDist;
  for (const river of rivers) {
    for (let index = 0; index < river.points.length; index++) {
      const p = river.points[index]!;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > bestD) continue;
      bestD = d;
      bestRiver = river;
      bestIndex = index;
    }
  }
  return bestRiver && bestIndex >= 0 ? { river: bestRiver, index: bestIndex } : null;
}
