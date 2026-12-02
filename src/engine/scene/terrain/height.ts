/** 全群系地形高度采样 */
import { BIOMES } from '../../config/biomes';
import {
  ICE_FLOOR_Y,
  ICE_LAKE_SPECS,
  ICE_SURFACE_Y,
  MT_PEAKS,
  MT_ROAD,
  MT_ROAD_TOTAL,
  RF_BED_DEPTH,
  RF_FALL_H,
  RF_FALL_Z,
  RF_RIVER_HALF,
  VL_BED_DEPTH,
  VL_END_Z,
  VL_LAVA_DEPTH,
  VL_START_Z,
} from '../../config/geo';
import {
  ISLAND_MAIN_SHAPE,
  ISLAND_OCEAN_FLOOR,
  ISLAND_REEFS,
  ISLAND_RIVER,
  ISLAND_SATS,
  ISLAND_SEA_Y,
  ISLAND_SHELF,
  islandRiverAlongWeight,
  islandRiverBedY,
  islandRiverClosest,
  mainIslandSdf,
  satIslandSdf,
  type IslandSpec,
} from '../../config/island';
import {
  FARM_REGION,
  STABLE_REGION,
  VILLAGE_FLAT,
} from '../../config/village';
import { LAKE_SPECS, type LakeSpec } from '../../config/world';
import { sampleHeightOffset } from '../../editor/height-grid';
import { riverCarveAmount } from '../../editor/river-ops';
import { getActiveSceneDoc } from '../../editor/store';
import { clamp, fbm, lerp, smoothstep } from '../../core/math';
import type { BiomeId } from '../../types';

export function lakeBase(L: LakeSpec): number {
  return Math.sin(L.x * 0.021 + L.z * 0.013) * 1.8;
}

export function lakeFloor(L: LakeSpec): number {
  return L.floor !== undefined ? L.floor : lakeBase(L) - 2.8;
}

export function initLakeFloors(): void {
  const b = BIOMES.plains;
  for (const L of LAKE_SPECS) {
    const h =
      Math.sin(L.x * b.freq) * Math.cos(L.z * b.freq * 0.9) * b.amp +
      Math.sin(L.x * b.freq * 2.3 + L.z * b.freq * 1.7) * b.amp * 0.36 +
      Math.cos(L.z * b.freq * 1.6 - L.x * b.freq * 0.6) * b.amp * 0.26;
    L.floor = h - 3.6;
  }
}

export function baseTerrainHeight(biome: BiomeId, x: number, z: number): number {
  const b = BIOMES[biome];
  return (
    Math.sin(x * b.freq) * Math.cos(z * b.freq * 0.9) * b.amp +
    Math.sin(x * b.freq * 2.3 + z * b.freq * 1.7) * b.amp * 0.36 +
    Math.cos(z * b.freq * 1.6 - x * b.freq * 0.6) * b.amp * 0.26
  );
}

function peakCone(
  pk: { x: number; z: number; h: number; r: number },
  x: number,
  z: number,
  detail: boolean,
): number {
  const dx = x - pk.x;
  const dz = z - pk.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (d >= pk.r) return 0;
  const t = 1 - d / pk.r;
  let cone = Math.pow(t, 0.58) * 0.66 + Math.pow(t, 3.2) * 0.34;
  if (detail) {
    const cliff = fbm(x * 0.034 + 13.7, z * 0.034 - 5.2, 4);
    const strata = Math.sin(d * 0.42 + Math.atan2(dz, dx) * 3) * 0.5 + 0.5;
    cone *= 0.76 + cliff * 0.5 + (strata - 0.5) * 0.12;
  }
  return pk.h * cone;
}

export function mountainRoadAt(t: number): { x: number; z: number; phi: number; r: number } {
  t = clamp(t, 0, 1);
  const phi = MT_ROAD.phi0 + t * MT_ROAD_TOTAL;
  const r = lerp(MT_ROAD.r0, MT_ROAD.r1, Math.pow(t, 0.9));
  return {
    x: MT_ROAD.cx + Math.cos(phi) * r,
    z: MT_ROAD.cz + Math.sin(phi) * r * MT_ROAD.squash,
    phi,
    r,
  };
}

export function mountainRoadInfo(x: number, z: number): { t: number; offset: number } {
  const dx = x - MT_ROAD.cx;
  const dz = (z - MT_ROAD.cz) / MT_ROAD.squash;
  const d = Math.sqrt(dx * dx + dz * dz);
  const theta = Math.atan2(dz, dx);
  let bestT = 0;
  let bestOff = Infinity;
  const maxK = Math.ceil(MT_ROAD.turns) + 1;
  for (let k = -1; k <= maxK; k++) {
    const rel = theta + Math.PI * 2 * k - MT_ROAD.phi0;
    if (rel < -1e-6 || rel > MT_ROAD_TOTAL + 1e-6) continue;
    const t = clamp(rel / MT_ROAD_TOTAL, 0, 1);
    const r = lerp(MT_ROAD.r0, MT_ROAD.r1, Math.pow(t, 0.9));
    const off = d - r;
    if (Math.abs(off) < Math.abs(bestOff)) {
      bestT = t;
      bestOff = off;
    }
  }
  return { t: bestT, offset: bestOff };
}

let mtRoadYTable: [number, number] | null = null;

function mountainRoadYRaw(t: number): number {
  const p = mountainRoadAt(t);
  let y = baseTerrainHeight('mountain', p.x, p.z) * 0.55 + 2.2;
  for (const pk of MT_PEAKS) y += peakCone(pk, p.x, p.z, false);
  return y;
}

export function mountainRoadY(t: number): number {
  if (!mtRoadYTable) mtRoadYTable = [mountainRoadYRaw(0), mountainRoadYRaw(1)];
  t = clamp(t, 0, 1);
  const e = t * t * (3 - 2 * t);
  return lerp(mtRoadYTable[0], mtRoadYTable[1], e);
}

function mountainHeight(x: number, z: number): number {
  let h = baseTerrainHeight('mountain', x, z) * 0.55 + 2.2;
  for (const pk of MT_PEAKS) h += peakCone(pk, x, z, true);
  const info = mountainRoadInfo(x, z);
  const off = Math.abs(info.offset);
  const half = MT_ROAD.width * 0.5;
  if (off < half + 16) {
    const ry = mountainRoadY(info.t);
    const target = ry - 0.3;
    const blend = 1 - smoothstep(half + 4.5, half + (info.offset > 0 ? 16 : 12), off);
    h = lerp(h, target, blend);
  }
  return h;
}

export function rfRiverX(z: number): number {
  return Math.sin(z * 0.012) * 18 + Math.sin(z * 0.03 + 1.1) * 6 + 12;
}
export function rfTerrace(z: number): number {
  return smoothstep(RF_FALL_Z - 2.5, RF_FALL_Z + 2.5, z) * RF_FALL_H;
}
export function rfBedY(z: number): number {
  return rfTerrace(z) - RF_BED_DEPTH;
}
export function rfWaterY(z: number): number {
  return rfBedY(z) + 2.1;
}
export function rfInRiver(x: number, z: number, pad = 0): boolean {
  return Math.abs(x - rfRiverX(z)) < RF_RIVER_HALF + pad;
}

export function volcanoLavaX(z: number): number {
  const t = Math.max(0, z - VL_START_Z);
  return 4 + t * 0.18 + Math.sin(t * 0.028) * 6 + Math.sin(t * 0.009 + 0.4) * 4;
}
export function volcanoLavaHalf(z: number): number {
  const t = Math.max(0, z - VL_START_Z);
  return 6.5 + t * 0.045 + Math.sin(t * 0.04 + 0.8) * 1.4;
}
export function volcanoBaseHeight(x: number, z: number): number {
  let h = baseTerrainHeight('volcano', x, z);
  const r = Math.sqrt(x * x + z * z);
  h += Math.max(0, 16 - r * 0.1);
  if (r < 40) h -= (40 - r) * 0.85;
  return h;
}
export function volcanoLavaY(z: number): number {
  const ramp = 1 - smoothstep(VL_START_Z, VL_START_Z + 22, z);
  return (
    volcanoBaseHeight(volcanoLavaX(z), z) -
    VL_BED_DEPTH +
    VL_LAVA_DEPTH +
    ramp * (VL_BED_DEPTH - VL_LAVA_DEPTH + 0.4)
  );
}
export function volcanoCraterLavaY(x: number, z: number): number {
  let y = volcanoBaseHeight(x, z) + 0.6;
  const cx = volcanoLavaX(z);
  const d = Math.abs(x - cx);
  const outlet =
    smoothstep(VL_START_Z - 14, VL_START_Z + 6, z) *
    (1 - smoothstep(volcanoLavaHalf(z) + 8, volcanoLavaHalf(z) + 26, d));
  y = lerp(y, volcanoLavaY(clamp(z, VL_START_Z - 4, VL_END_Z)), outlet);
  y += 0.12 * Math.sin(x * 0.22 + z * 0.17) + 0.08 * Math.sin(x * 0.5 - z * 0.31);
  return y;
}
export function isInLavaChannel(x: number, z: number, pad = 0): boolean {
  if (z < VL_START_Z - 4 || z > VL_END_Z + 4) return false;
  return Math.abs(x - volcanoLavaX(z)) < volcanoLavaHalf(z) + 10 + pad;
}

export function isOnIce(x: number, z: number, pad = 0): boolean {
  for (const L of ICE_LAKE_SPECS) {
    const dx = x - L.x;
    const dz = z - L.z;
    if (Math.sqrt(dx * dx + dz * dz) < L.r * 0.98 + pad) return true;
  }
  return false;
}

export function heightAt(biome: BiomeId, x: number, z: number): number {
  let h =
    biome === 'mountain' ? mountainHeight(x, z) : baseTerrainHeight(biome, x, z);

  if (biome === 'plains') {
    for (const L of LAKE_SPECS) {
      const dd = Math.sqrt((x - L.x) * (x - L.x) + (z - L.z) * (z - L.z));
      if (dd < L.r + 0.75) {
        const wall = smoothstep(L.r - 0.75, L.r + 0.75, dd);
        h = lerp(lakeFloor(L), h, wall);
      }
    }
    if (z > 140) {
      const ridge = smoothstep(140, 205, z);
      const peaks =
        0.5 +
        0.5 *
          (Math.sin(x * 0.016 + 1.3) * 0.5 +
            Math.sin(x * 0.041 - 0.7) * 0.3 +
            Math.sin(x * 0.009 + 2.1) * 0.2);
      h += ridge * (15 + 15 * peaks);
    }
  } else if (biome === 'rainforest') {
    const rcx = rfRiverX(z);
    const rdist = Math.abs(x - rcx);
    const bedY = rfBedY(z);
    const waterY = rfWaterY(z);
    const bedHalf = RF_RIVER_HALF - 5;
    let bankTop = h + rfTerrace(z) * 0.65;
    bankTop = Math.max(bankTop, waterY + 1.8);
    if (rdist <= bedHalf) h = bedY;
    else if (rdist < RF_RIVER_HALF) {
      h = lerp(bedY, waterY, smoothstep(bedHalf, RF_RIVER_HALF, rdist));
    } else {
      h = lerp(waterY, bankTop, smoothstep(RF_RIVER_HALF, RF_RIVER_HALF + 24, rdist));
    }
    if (z < RF_FALL_Z && z > RF_FALL_Z - 26) {
      const pool =
        (1 - smoothstep(RF_FALL_Z - 26, RF_FALL_Z, z)) *
        smoothstep(RF_FALL_Z - 34, RF_FALL_Z - 26, z);
      h -= pool * 2.5 * (1 - smoothstep(bedHalf, RF_RIVER_HALF, rdist));
    }
  } else if (biome === 'canyon') {
    const d = Math.abs(x - Math.sin(z * 0.009) * 34);
    const rim = smoothstep(13, 31, d);
    h -= 40 * (1 - rim);
    h += Math.sin(z * 0.055 + d * 0.1) * 2.6 * Math.sin(rim * Math.PI);
  } else if (biome === 'volcano') {
    h = volcanoBaseHeight(x, z);
    if (z > VL_START_Z) {
      const cx = volcanoLavaX(z);
      const d = Math.abs(x - cx);
      const half = volcanoLavaHalf(z);
      const bedHalf = Math.max(2.5, half - 3);
      const lavaY = volcanoLavaY(z);
      const bedY = lavaY - VL_LAVA_DEPTH;
      const bankTop = Math.max(h + 2.2, lavaY + 5.5);
      if (d <= bedHalf) h = bedY;
      else if (d < half) {
        const wallT = smoothstep(bedHalf, half, d);
        h = lerp(bedY, lavaY, wallT);
        h += Math.sin(d * 1.6 + z * 0.12) * 0.25 * Math.sin(wallT * Math.PI);
      } else if (d < half + 14) {
        const bankT = smoothstep(half, half + 14, d);
        h = lerp(lavaY, bankTop, bankT);
        h += Math.sin(d * 0.85 + z * 0.09) * 0.5 * Math.sin(bankT * Math.PI);
      }
    }
  } else if (biome === 'ice') {
    for (const IL of ICE_LAKE_SPECS) {
      const ix = x - IL.x;
      const iz = z - IL.z;
      const idd = Math.sqrt(ix * ix + iz * iz);
      if (idd < IL.r + 20) {
        const skirt = 1 - smoothstep(IL.r + 3, IL.r + 20, idd);
        h = Math.max(h, lerp(h, ICE_SURFACE_Y + 1.3, skirt));
      }
      if (idd < IL.r + 2.6) {
        const wall = smoothstep(IL.r - 0.4, IL.r + 2.6, idd);
        h = lerp(ICE_FLOOR_Y, h, wall);
        h += Math.sin(idd * 0.8 + Math.atan2(iz, ix) * 5) * 0.55 * Math.sin(wall * Math.PI);
      }
    }
  } else if (biome === 'village') {
    for (const VF of VILLAGE_FLAT) {
      const vd = Math.sqrt((x - VF.x) ** 2 + (z - VF.z) ** 2);
      if (vd < VF.r + 14) {
        const vt = 1 - smoothstep(VF.r, VF.r + 14, vd);
        h = lerp(h, VF.y, vt);
      }
    }
    const fdx = Math.max(x - FARM_REGION.x1, FARM_REGION.x0 - x, 0);
    const fdz = Math.max(z - FARM_REGION.z1, FARM_REGION.z0 - z, 0);
    const fd = Math.max(fdx, fdz);
    if (fd < 8) h = lerp(h, FARM_REGION.y, 1 - smoothstep(0, 8, fd));
    const sdx = Math.max(x - STABLE_REGION.x1, STABLE_REGION.x0 - x, 0);
    const sdz = Math.max(z - STABLE_REGION.z1, STABLE_REGION.z0 - z, 0);
    const sd = Math.max(sdx, sdz);
    if (sd < 7) h = lerp(h, STABLE_REGION.y, 1 - smoothstep(0, 7, sd));
    const vedge = Math.sqrt(x * x + z * z);
    if (vedge > 128) {
      h += smoothstep(128, 190, vedge) * 9 * (0.7 + 0.6 * fbm(x * 0.02, z * 0.02, 3));
    }
  } else if (biome === 'island') {
    h = islandArchipelagoHeight(x, z);
  }

  // 场景编辑覆盖层：加性高度格 + 河道挖槽
  const doc = getActiveSceneDoc();
  if (doc) {
    h += sampleHeightOffset(doc.heightGrid, x, z);
    h -= riverCarveAmount(doc.rivers, x, z);
  }

  return h;
}

/** 群岛大陆架底板：副岛与主岛水下相连 */
function islandShelfHeight(x: number, z: number): number {
  const sh = ISLAND_SHELF;
  const ex = (x - sh.cx) / sh.rx;
  const ez = (z - sh.cz) / sh.rz;
  const e = Math.sqrt(ex * ex + ez * ez);
  if (e > sh.rimEnd) return ISLAND_OCEAN_FLOOR;
  const rim = smoothstep(sh.rimStart, sh.rimEnd, e);
  let h = lerp(sh.y, ISLAND_OCEAN_FLOOR, rim);
  h += (fbm(x * 0.012 + 3.1, z * 0.011 - 1.7, 3) - 0.5) * 0.55 * (1 - rim);
  return h;
}

/**
 * SDF → 高度：水线缓坡入海（非断崖）→ 浅架 → 内陆高原 / 岩峰。
 * sdf>0 在岛外：长距离缓降至大陆架，不再一步掉到深海。
 */
function heightFromSdf(
  sdf: number,
  x: number,
  z: number,
  peakX: number,
  peakZ: number,
  peakR: number,
  peakH: number,
  plateau: number,
  withRiver: boolean,
): number {
  const waterlineY = ISLAND_SEA_Y + 0.2;
  const shelfY = ISLAND_SHELF.y;

  // —— 岛外：宽缓坡沙滩 / 浅滩 ——
  if (sdf > 0) {
    // sdf≈0.55 约数十米外才落到架顶，避免垂直断崖
    const t = clamp(sdf / 0.58, 0, 1);
    const ease = t * t * (3 - 2 * t); // smoothstep
    const soft = Math.pow(ease, 0.75);
    let h = lerp(waterlineY, shelfY, soft);
    // 近岸更平一点的湿沙浅坡
    const near = 1 - smoothstep(0, 0.18, sdf);
    h += near * 0.35;
    h += (fbm(x * 0.04, z * 0.04, 2) - 0.5) * 0.35 * (1 - soft);
    return h;
  }

  // —— 岛内：水线上缓升沙滩 → 高原 ——
  const inland = clamp(-sdf, 0, 1);
  // 近岸宽带沙滩（sdf 越接近 0 越高）
  const beach = smoothstep(-0.3, -0.02, sdf);
  let h = waterlineY + 0.5 + inland * (plateau + 2.2);
  h = lerp(h, waterlineY + 1.05, beach * 0.8);
  h += (fbm(x * 0.028, z * 0.028, 4) - 0.5) * 4.0 * inland;
  h += (fbm(x * 0.07 + 9, z * 0.065 - 3, 2) - 0.5) * 2.0 * inland;

  const pd = Math.sqrt((x - peakX) ** 2 + (z - peakZ) ** 2);
  if (pd < peakR) {
    const pt = 1 - pd / peakR;
    const jag = 0.82 + 0.18 * Math.sin(x * 0.32) * Math.cos(z * 0.26);
    h += peakH * Math.pow(pt, 1.15) * jag;
  }

  if (withRiver) {
    const hit = islandRiverClosest(x, z);
    if (hit.dist < ISLAND_RIVER.bedHalf) {
      const along = islandRiverAlongWeight(hit);
      // U 型剖面：槽心挖到海面以下，让大海平面从河道透出
      const center = 1 - smoothstep(0, ISLAND_RIVER.waterHalf * 0.9, hit.dist);
      const bank = 1 - smoothstep(ISLAND_RIVER.waterHalf * 0.7, ISLAND_RIVER.bedHalf, hit.dist);
      const cutW = Math.max(center, bank * 0.7);
      const bed = islandRiverBedY(hit.t);
      if (along > 0 && h > bed) {
        h = lerp(h, bed, cutW * along);
      }
    }
  }
  return h;
}

function islandSatHeight(spec: IslandSpec, x: number, z: number): number {
  const sdf = satIslandSdf(spec, x, z);
  return heightFromSdf(
    sdf,
    x,
    z,
    spec.peakX ?? spec.x,
    spec.peakZ ?? spec.z,
    (spec.rx ?? spec.r) * 0.45,
    spec.peak,
    4.5,
    false,
  );
}

export function islandArchipelagoHeight(x: number, z: number): number {
  // 先铺大陆架，再叠主/副岛缓坡与礁石
  let h = islandShelfHeight(x, z);
  const s = ISLAND_MAIN_SHAPE;
  h = Math.max(
    h,
    heightFromSdf(mainIslandSdf(x, z), x, z, s.peakX, s.peakZ, s.peakR, s.peakH, s.plateau, true),
  );
  for (const sat of ISLAND_SATS) h = Math.max(h, islandSatHeight(sat, x, z));
  for (const r of ISLAND_REEFS) {
    const d = Math.sqrt((x - r.x) ** 2 + (z - r.z) ** 2);
    if (d < r.r * 2.8) {
      const t = 1 - clamp(d / (r.r * 2.8), 0, 1);
      // 礁石也坐在浅架上缓起，避免从深海拔地
      h = Math.max(h, lerp(ISLAND_SHELF.y, ISLAND_SEA_Y - 0.4 + r.h, Math.pow(t, 1.15)));
    }
  }
  return h;
}

export function isInIslandOcean(x: number, z: number, pad = 0): boolean {
  return islandArchipelagoHeight(x, z) < 0.8 + pad;
}

export interface BridgeRuntime {
  z: number;
  width: number;
  sag: number;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
}

export function bridgeDeckY(br: BridgeRuntime, x: number): number {
  const t = clamp((x - br.x1) / (br.x2 - br.x1), 0, 1);
  const base = lerp(br.y1, br.y2, t);
  return base - Math.sin(t * Math.PI) * br.sag;
}

export function surfaceHeightAt(
  biome: BiomeId,
  x: number,
  z: number,
  bridges: BridgeRuntime[] = [],
): number {
  if (biome === 'ice' && isOnIce(x, z, 0.6)) return ICE_SURFACE_Y;
  const ground = heightAt(biome, x, z);
  if (biome !== 'canyon' || !bridges.length) return ground;
  for (const br of bridges) {
    if (x < br.x1 - 1 || x > br.x2 + 1 || Math.abs(z - br.z) > br.width * 0.5 + 0.4) continue;
    const deck = bridgeDeckY(br, clamp(x, br.x1, br.x2)) + 0.2;
    let blend = 1;
    if (x < br.x1 + 3) blend = smoothstep(br.x1 - 1, br.x1 + 3, x);
    else if (x > br.x2 - 3) blend = 1 - smoothstep(br.x2 - 3, br.x2 + 1, x);
    return lerp(ground, deck, blend);
  }
  return ground;
}
