/** 新手村空间查询：路网 / 台地 / 农田 / 马棚 */
import {
  FARM_PLOTS,
  FARM_REGION,
  STABLE_REGION,
  VILLAGE_CHURCH_WOODS,
  VILLAGE_FLAT,
  VILLAGE_GRAVEYARD,
  VILLAGE_PATHS,
  VILLAGE_SQUARE,
} from '../../config/village';
import { clamp } from '../../core/math';

export function villagePathDist(x: number, z: number): number {
  let best = 1e9;
  for (const P of VILLAGE_PATHS) {
    const dx = P[2] - P[0];
    const dz = P[3] - P[1];
    const len2 = dx * dx + dz * dz || 1;
    const t = clamp(((x - P[0]) * dx + (z - P[1]) * dz) / len2, 0, 1);
    const px = P[0] + dx * t;
    const pz = P[1] + dz * t;
    const d = Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz));
    if (d < best) best = d;
  }
  return best;
}

export function villageBuildingDist(x: number, z: number): number {
  let best = 1e9;
  for (const V of VILLAGE_FLAT) {
    const d = Math.sqrt((x - V.x) * (x - V.x) + (z - V.z) * (z - V.z));
    if (d < best) best = d;
  }
  return best;
}

export function isOnVillagePath(x: number, z: number, pad = 0): boolean {
  return (
    villagePathDist(x, z) < 6.9 + pad ||
    Math.sqrt(x * x + z * z) < VILLAGE_SQUARE.r - 4 + pad
  );
}

export function inFarmRegion(x: number, z: number, pad = 0): boolean {
  const p = 4 + pad;
  return (
    x > FARM_REGION.x0 - p &&
    x < FARM_REGION.x1 + p &&
    z > FARM_REGION.z0 - p &&
    z < FARM_REGION.z1 + p
  );
}

export function inFarmPlot(x: number, z: number, pad: number): boolean {
  for (const F of FARM_PLOTS) {
    if (x > F.x0 - pad && x < F.x1 + pad && z > F.z0 - pad && z < F.z1 + pad) return true;
  }
  return false;
}

export function inStableRegion(x: number, z: number, pad = 0): boolean {
  const p = 2.5 + pad;
  return (
    x > STABLE_REGION.x0 - p &&
    x < STABLE_REGION.x1 + p &&
    z > STABLE_REGION.z0 - p &&
    z < STABLE_REGION.z1 + p
  );
}

export function inGraveyardRegion(x: number, z: number, pad = 0): boolean {
  const dx = x - VILLAGE_GRAVEYARD.x;
  const dz = z - VILLAGE_GRAVEYARD.z;
  return dx * dx + dz * dz < (VILLAGE_GRAVEYARD.r + pad) ** 2;
}

export function inChurchWoods(x: number, z: number, pad = 0): boolean {
  const dx = x - VILLAGE_CHURCH_WOODS.x;
  const dz = z - VILLAGE_CHURCH_WOODS.z;
  return dx * dx + dz * dz < (VILLAGE_CHURCH_WOODS.r + pad) ** 2;
}