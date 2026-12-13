/** 大陆缝走廊：清碰撞、压平高度，避免「看不见的墙」 */
import {
  CANYON_ORIGIN,
  MOUNTAIN_ORIGIN,
  OVERWORLD_SEAMS,
  PLAINS_ORIGIN,
  RAINFOREST_ORIGIN,
} from '../../config/overworld';
import { PLAINS_HUB } from '../../config/portals';
import { clamp, lerp, smoothstep } from '../../core/math';
import type { World } from '../../world/World';
import { roadX } from '../plains/query';

/** 走廊半宽（米） */
export const CORRIDOR_HALF_W = 16;

function plainsLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + PLAINS_ORIGIN.x, z: lz + PLAINS_ORIGIN.z };
}

/** 是否在北向通行走廊内（村→平原） */
export function isInNorthCorridor(x: number, z: number): boolean {
  if (z < 112 || z > 280) return false;
  if (z <= 165 && Math.abs(x) <= CORRIDOR_HALF_W) return true;
  const lz = z - PLAINS_ORIGIN.z;
  const cx = roadX(lz) + PLAINS_ORIGIN.x;
  return Math.abs(x - cx) <= CORRIDOR_HALF_W + 4;
}

/** 平原→雪山缝（沿 +Z） */
export function isInMountainSeamCorridor(x: number, z: number): boolean {
  const s = OVERWORLD_SEAMS.mountain;
  if (Math.abs(x - s.x) > CORRIDOR_HALF_W + 8) return false;
  return z > s.z - 40 && z < s.z + 70;
}

/** 平原→峡谷缝（沿 -X）；只压入口短段，勿抹掉河谷 */
export function isInCanyonSeamCorridor(x: number, z: number): boolean {
  const s = OVERWORLD_SEAMS.canyon;
  if (Math.abs(z - s.z) > CORRIDOR_HALF_W + 6) return false;
  return x < s.x + 28 && x > s.x - 32;
}

/** 雪山→雨林缝（沿 +X） */
export function isInRainforestSeamCorridor(x: number, z: number): boolean {
  const s = OVERWORLD_SEAMS.rainforest;
  if (Math.abs(z - s.z) > CORRIDOR_HALF_W + 8) return false;
  return x > s.x - 40 && x < s.x + 70;
}

/** 峡谷→火山缝（沿 -X） */
export function isInVolcanoSeamCorridor(x: number, z: number): boolean {
  const s = OVERWORLD_SEAMS.volcano;
  if (Math.abs(z - s.z) > CORRIDOR_HALF_W + 8) return false;
  return x < s.x + 32 && x > s.x - 40;
}

export function isInAnySeamCorridor(x: number, z: number): boolean {
  return (
    isInNorthCorridor(x, z) ||
    isInMountainSeamCorridor(x, z) ||
    isInCanyonSeamCorridor(x, z) ||
    isInRainforestSeamCorridor(x, z) ||
    isInVolcanoSeamCorridor(x, z)
  );
}

/** 村北走廊目标高度 */
export function corridorTargetHeight(z: number): number {
  const hub = plainsLocalToWorld(PLAINS_HUB.x, PLAINS_HUB.z);
  const t = smoothstep(118, 165, z);
  return lerp(1.55, 2.15, t) + smoothstep(165, hub.z + 55, z) * 0.55;
}

function applyAxisCorridor(
  h: number,
  along: number,
  lateralDist: number,
  axis0: number,
  axis1: number,
  h0: number,
  h1: number,
): number {
  const t = smoothstep(axis0, axis1, along);
  const target = lerp(h0, h1, t);
  const lateral = 1 - smoothstep(5, CORRIDOR_HALF_W + 4, lateralDist);
  return lerp(h, target, 0.7 + 0.28 * lateral);
}

/** 把各缝走廊内高度贴到缓坡 */
export function applyCorridorHeight(x: number, z: number, h: number): number {
  let out = h;

  if (isInNorthCorridor(x, z)) {
    const target = corridorTargetHeight(z);
    const lz = z - PLAINS_ORIGIN.z;
    const cx = z <= 165 ? 0 : roadX(lz) + PLAINS_ORIGIN.x;
    const lateral = 1 - smoothstep(5, CORRIDOR_HALF_W, Math.abs(x - cx));
    out = lerp(out, target, 0.72 + 0.26 * lateral);
  }

  if (isInMountainSeamCorridor(x, z)) {
    const s = OVERWORLD_SEAMS.mountain;
    // 缝南侧约平原高度，北侧抬到雪山入口附近
    out = applyAxisCorridor(out, z, Math.abs(x - s.x), s.z - 35, s.z + 55, 2.2, 6.5);
  }

  if (isInCanyonSeamCorridor(x, z)) {
    const s = OVERWORLD_SEAMS.canyon;
    const cl = canyonLocal(x, z);
    const gorgeD = Math.abs(cl.lx - Math.sin(cl.lz * 0.009) * 34);
    // 入口缓坡接到东缘台地；河谷中心保留掏槽
    if (gorgeD > 28) {
      out = applyAxisCorridor(out, -x, Math.abs(z - s.z), -s.x - 20, -s.x + 28, 2.2, 4.5);
    }
  }

  if (isInRainforestSeamCorridor(x, z)) {
    const s = OVERWORLD_SEAMS.rainforest;
    out = applyAxisCorridor(out, x, Math.abs(z - s.z), s.x - 35, s.x + 55, 4.5, 3.0);
  }

  if (isInVolcanoSeamCorridor(x, z)) {
    const s = OVERWORLD_SEAMS.volcano;
    // 沿 -X 进入火山：轴参数用 -x，使西侧抬到火山入口高度
    out = applyAxisCorridor(out, -x, Math.abs(z - s.z), -s.x - 28, -s.x + 36, 4.0, 6.0);
  }

  return out;
}

/** 清除所有缝走廊内碰撞/平台 */
export function clearNorthCorridorBlockers(world: World): void {
  world.colliders = world.colliders.filter((c) => !isInAnySeamCorridor(c.x, c.z));
  world.platforms = world.platforms.filter((p) => !isInAnySeamCorridor(p.x, p.z));
}

/** @deprecated 兼容旧名 */
export const clearSeamCorridorBlockers = clearNorthCorridorBlockers;

export function corridorClampX(x: number, z: number): number {
  if (!isInNorthCorridor(x, z)) return x;
  const lz = z - PLAINS_ORIGIN.z;
  const cx = z <= 155 ? 0 : roadX(lz) + PLAINS_ORIGIN.x;
  return clamp(x, cx - CORRIDOR_HALF_W, cx + CORRIDOR_HALF_W);
}

/** 邻接群系局部坐标（供调试/装饰） */
export function mountainLocal(wx: number, wz: number): { lx: number; lz: number } {
  return { lx: wx - MOUNTAIN_ORIGIN.x, lz: wz - MOUNTAIN_ORIGIN.z };
}
export function canyonLocal(wx: number, wz: number): { lx: number; lz: number } {
  return { lx: wx - CANYON_ORIGIN.x, lz: wz - CANYON_ORIGIN.z };
}
export function rainforestLocal(wx: number, wz: number): { lx: number; lz: number } {
  return { lx: wx - RAINFOREST_ORIGIN.x, lz: wz - RAINFOREST_ORIGIN.z };
}
