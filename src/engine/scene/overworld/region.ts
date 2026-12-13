/** 无缝世界：统一高度场（村/平原/雪山/峡谷/雨林连续过渡） */
import {
  CANYON_ORIGIN,
  HARBOR,
  harborDockWalkHeight,
  MOUNTAIN_ORIGIN,
  OVERWORLD_SEAMS,
  OVERWORLD_STREAM,
  PLAINS_ORIGIN,
  RAINFOREST_ORIGIN,
  REGION_HALF,
  VOLCANO_ORIGIN,
  type OverworldRegionId,
} from '../../config/overworld';
import { BIOMES } from '../../config/biomes';
import {
  FARM_REGION,
  STABLE_REGION,
  VILLAGE_FLAT,
} from '../../config/village';
import { clamp, lerp, smoothstep } from '../../core/math';
import type { BiomeId } from '../../types';
import { bridgeDeckY, heightAt, type BridgeRuntime } from '../terrain/height';
import { Color } from 'three';
import { groundColor } from '../terrain/groundColor';
import { applyCoastColor, applyCoastHeight } from './coast';
import { applyCorridorHeight } from './corridor';
import { overworldRoadMask } from './roads';

export interface RegionHit {
  id: OverworldRegionId;
  lx: number;
  lz: number;
}

export function plainsWorldToLocal(wx: number, wz: number): { lx: number; lz: number } {
  return { lx: wx - PLAINS_ORIGIN.x, lz: wz - PLAINS_ORIGIN.z };
}

export function plainsLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + PLAINS_ORIGIN.x, z: lz + PLAINS_ORIGIN.z };
}

export function mountainWorldToLocal(wx: number, wz: number): { lx: number; lz: number } {
  return { lx: wx - MOUNTAIN_ORIGIN.x, lz: wz - MOUNTAIN_ORIGIN.z };
}

export function canyonWorldToLocal(wx: number, wz: number): { lx: number; lz: number } {
  return { lx: wx - CANYON_ORIGIN.x, lz: wz - CANYON_ORIGIN.z };
}

export function rainforestWorldToLocal(wx: number, wz: number): { lx: number; lz: number } {
  return { lx: wx - RAINFOREST_ORIGIN.x, lz: wz - RAINFOREST_ORIGIN.z };
}

export function mountainLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + MOUNTAIN_ORIGIN.x, z: lz + MOUNTAIN_ORIGIN.z };
}

export function canyonLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + CANYON_ORIGIN.x, z: lz + CANYON_ORIGIN.z };
}

export function rainforestLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + RAINFOREST_ORIGIN.x, z: lz + RAINFOREST_ORIGIN.z };
}

export function volcanoWorldToLocal(wx: number, wz: number): { lx: number; lz: number } {
  return { lx: wx - VOLCANO_ORIGIN.x, lz: wz - VOLCANO_ORIGIN.z };
}

export function volcanoLocalToWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + VOLCANO_ORIGIN.x, z: lz + VOLCANO_ORIGIN.z };
}

function inRect(
  x: number,
  z: number,
  cx: number,
  cz: number,
  halfW: number,
  halfD: number,
): boolean {
  return Math.abs(x - cx) <= halfW && Math.abs(z - cz) <= halfD;
}

export function isInHarbor(x: number, z: number): boolean {
  const w = HARBOR.water;
  return inRect(x, z, w.x, w.z, w.halfW + 8, w.halfD + 10);
}

function clampLocal(lx: number, lz: number): { lx: number; lz: number } {
  return {
    lx: clamp(lx, -REGION_HALF - 40, REGION_HALF + 40),
    lz: clamp(lz, -REGION_HALF - 40, REGION_HALF + 40),
  };
}

/**
 * 平原权重 0..1：沿世界 Z 平滑过渡（村→平原）。
 */
export function plainsBlendWeight(_x: number, z: number): number {
  return smoothstep(OVERWORLD_STREAM.blendZ0, OVERWORLD_STREAM.blendZ1, z);
}

const HALF = OVERWORLD_STREAM.neighborBlendHalf;

function inLocalBiome(lx: number, lz: number): boolean {
  return Math.abs(lx) <= REGION_HALF + 20 && Math.abs(lz) <= REGION_HALF + 20;
}

/** 平原→雪山：缝北侧升高到 1；深入雪山区内满权重 */
export function mountainBlendWeight(x: number, z: number): number {
  const s = OVERWORLD_SEAMS.mountain;
  const along = smoothstep(s.z - HALF, s.z + HALF, z);
  if (along <= 0.001) return 0;
  const ml = mountainWorldToLocal(x, z);
  if (along > 0.92 && inLocalBiome(ml.lx, ml.lz)) return 1;
  const lateral = 1 - smoothstep(HALF * 2.2, HALF * 4.0, Math.abs(x - s.x));
  return along * Math.max(lateral, along * 0.85);
}

/** 平原→峡谷：缝西侧升高到 1 */
export function canyonBlendWeight(x: number, z: number): number {
  const s = OVERWORLD_SEAMS.canyon;
  const along = 1 - smoothstep(s.x - HALF, s.x + HALF, x);
  if (along <= 0.001) return 0;
  const cl = canyonWorldToLocal(x, z);
  if (along > 0.92 && inLocalBiome(cl.lx, cl.lz)) return 1;
  const lateral = 1 - smoothstep(HALF * 2.2, HALF * 4.0, Math.abs(z - s.z));
  return along * Math.max(lateral, along * 0.85);
}

/** 雪山→雨林：缝东侧升高到 1 */
export function rainforestBlendWeight(x: number, z: number): number {
  const s = OVERWORLD_SEAMS.rainforest;
  const along = smoothstep(s.x - HALF, s.x + HALF, x);
  if (along <= 0.001) return 0;
  const rl = rainforestWorldToLocal(x, z);
  if (along > 0.92 && inLocalBiome(rl.lx, rl.lz)) return 1;
  const lateral = 1 - smoothstep(HALF * 2.2, HALF * 4.0, Math.abs(z - s.z));
  return along * Math.max(lateral, along * 0.85);
}

/** 峡谷→火山：缝西侧升高到 1 */
export function volcanoBlendWeight(x: number, z: number): number {
  const s = OVERWORLD_SEAMS.volcano;
  const along = 1 - smoothstep(s.x - HALF, s.x + HALF, x);
  if (along <= 0.001) return 0;
  const vl = volcanoWorldToLocal(x, z);
  if (along > 0.92 && inLocalBiome(vl.lx, vl.lz)) return 1;
  const lateral = 1 - smoothstep(HALF * 2.2, HALF * 4.0, Math.abs(z - s.z));
  return along * Math.max(lateral, along * 0.85);
}

export interface NeighborWeights {
  plainsCore: number;
  mountain: number;
  canyon: number;
  rainforest: number;
  volcano: number;
}

/** 邻接权重；plainsCore = 1 - max(neighbors) */
export function neighborWeights(x: number, z: number): NeighborWeights {
  const mountain = mountainBlendWeight(x, z);
  const canyon = canyonBlendWeight(x, z);
  const rainforest = rainforestBlendWeight(x, z);
  const volcano = volcanoBlendWeight(x, z);
  const peak = Math.max(mountain, canyon, rainforest, volcano);
  return {
    plainsCore: 1 - peak,
    mountain,
    canyon,
    rainforest,
    volcano,
  };
}

export function resolveRegion(x: number, z: number): RegionHit {
  const nw = neighborWeights(x, z);
  if (
    nw.volcano >= 0.55 &&
    nw.volcano >= nw.mountain &&
    nw.volcano >= nw.canyon &&
    nw.volcano >= nw.rainforest
  ) {
    const loc = volcanoWorldToLocal(x, z);
    return { id: 'volcano', lx: loc.lx, lz: loc.lz };
  }
  if (nw.mountain >= 0.55 && nw.mountain >= nw.canyon && nw.mountain >= nw.rainforest) {
    const loc = mountainWorldToLocal(x, z);
    return { id: 'mountain', lx: loc.lx, lz: loc.lz };
  }
  if (nw.canyon >= 0.55 && nw.canyon >= nw.rainforest) {
    const loc = canyonWorldToLocal(x, z);
    return { id: 'canyon', lx: loc.lx, lz: loc.lz };
  }
  if (nw.rainforest >= 0.55) {
    const loc = rainforestWorldToLocal(x, z);
    return { id: 'rainforest', lx: loc.lx, lz: loc.lz };
  }
  const w = plainsBlendWeight(x, z);
  const pl = plainsWorldToLocal(x, z);
  if (w >= 0.55) {
    return { id: 'plains', lx: pl.lx, lz: pl.lz };
  }
  return { id: 'village', lx: x, lz: z };
}

function harborHeight(x: number, z: number, landH: number): number {
  const w = HARBOR.water;
  const dx = Math.abs(x - w.x) / w.halfW;
  const dz = Math.abs(z - w.z) / w.halfD;
  const inside = Math.max(dx, dz);
  if (inside > 1.25) return landH;
  const shore = smoothstep(-106, -118, z);
  const sea = HARBOR.seaY;
  const bed = sea - 1.4;
  if (inside < 0.85) {
    return lerp(landH, bed, shore * (1 - inside * 0.15));
  }
  const edge = smoothstep(0.85, 1.25, inside);
  return lerp(lerp(landH, bed, shore), landH, edge);
}

function sampleBiomeHeight(biome: BiomeId, lx: number, lz: number): number {
  const c = clampLocal(lx, lz);
  return heightAt(biome, c.lx, c.lz);
}

/**
 * 海岸抬陆后，把村内设计台地拉回原标高。
 * 广场砖面 / 井 / 灯笼等道具按 VILLAGE_SQUARE.y 摆放，抬陆会把它们埋进地里。
 */
function restoreVillagePadHeight(x: number, z: number, h: number): number {
  let out = h;
  for (const VF of VILLAGE_FLAT) {
    const vd = Math.hypot(x - VF.x, z - VF.z);
    if (vd < VF.r + 14) {
      const vt = 1 - smoothstep(VF.r, VF.r + 14, vd);
      out = lerp(out, VF.y, vt);
    }
  }
  const fdx = Math.max(x - FARM_REGION.x1, FARM_REGION.x0 - x, 0);
  const fdz = Math.max(z - FARM_REGION.z1, FARM_REGION.z0 - z, 0);
  const fd = Math.max(fdx, fdz);
  if (fd < 8) out = lerp(out, FARM_REGION.y, 1 - smoothstep(0, 8, fd));
  const sdx = Math.max(x - STABLE_REGION.x1, STABLE_REGION.x0 - x, 0);
  const sdz = Math.max(z - STABLE_REGION.z1, STABLE_REGION.z0 - z, 0);
  const sd = Math.max(sdx, sdz);
  if (sd < 7) out = lerp(out, STABLE_REGION.y, 1 - smoothstep(0, 7, sd));
  return out;
}

/** 统一世界高度：村/平原/邻接按权重连续混合 */
export function heightAtOverworld(x: number, z: number): number {
  const wPlains = plainsBlendWeight(x, z);
  const hv = heightAt('village', x, z);
  const pl = plainsWorldToLocal(x, z);
  const hp = sampleBiomeHeight('plains', pl.lx, pl.lz);
  let h = lerp(hv, hp, wPlains);

  const nw = neighborWeights(x, z);
  if (nw.mountain > 0.02) {
    const ml = mountainWorldToLocal(x, z);
    h = lerp(h, sampleBiomeHeight('mountain', ml.lx, ml.lz), nw.mountain);
  }
  if (nw.canyon > 0.02) {
    const cl = canyonWorldToLocal(x, z);
    h = lerp(h, sampleBiomeHeight('canyon', cl.lx, cl.lz), nw.canyon);
  }
  if (nw.rainforest > 0.02) {
    const rl = rainforestWorldToLocal(x, z);
    h = lerp(h, sampleBiomeHeight('rainforest', rl.lx, rl.lz), nw.rainforest);
  }
  if (nw.volcano > 0.02) {
    const vl = volcanoWorldToLocal(x, z);
    h = lerp(h, sampleBiomeHeight('volcano', vl.lx, vl.lz), nw.volcano);
  }

  h = applyCorridorHeight(x, z, h);
  const road = overworldRoadMask(x, z);
  if (road > 0.05) h -= road * 0.18;
  // 先抬陆/做海岸，再挖港湾，避免净空抬升把码头填平
  h = applyCoastHeight(x, z, h);
  // 村内台地回贴设计标高（广场砖/井/灯不被抬陆埋掉）
  if (wPlains < 0.92 && !isInHarbor(x, z)) {
    h = restoreVillagePadHeight(x, z, h);
  }
  if (isInHarbor(x, z)) h = harborHeight(x, z, h);
  return h;
}

export function surfaceHeightAtOverworld(
  x: number,
  z: number,
  bridges: BridgeRuntime[],
): number {
  // 必须与分块网格同一高度源，否则角色会陷进/浮在视觉地形外
  let h = heightAtOverworld(x, z);
  // 村南栈桥：海床高度不能当站立面，行走采样单独抬到甲板
  const dockY = harborDockWalkHeight(x, z);
  if (dockY !== null) h = Math.max(h, dockY);
  // 绳桥已按世界坐标写入 world.bridges
  for (const br of bridges) {
    if (x < br.x1 - 1 || x > br.x2 + 1 || Math.abs(z - br.z) > br.width * 0.5 + 0.4) {
      continue;
    }
    const deck = bridgeDeckY(br, clamp(x, br.x1, br.x2)) + 0.2;
    let blend = 1;
    if (x < br.x1 + 3) blend = smoothstep(br.x1 - 1, br.x1 + 3, x);
    else if (x > br.x2 - 3) blend = 1 - smoothstep(br.x2 - 3, br.x2 + 1, x);
    h = lerp(h, deck, blend);
    break;
  }
  return h;
}

export function regionIdAt(x: number, z: number): OverworldRegionId {
  return resolveRegion(x, z).id;
}

/** 地表顶点色：多群系混合 + 路网 */
export function groundColorOverworld(
  x: number,
  z: number,
  hNorm: number,
  slope: number,
): Color {
  const w = plainsBlendWeight(x, z);
  const cv = groundColor('village', BIOMES.village, x, z, hNorm, slope);
  const pl = plainsWorldToLocal(x, z);
  const cp = groundColor('plains', BIOMES.plains, pl.lx, pl.lz, hNorm, slope);
  const c = cv.clone().lerp(cp, w);

  const nw = neighborWeights(x, z);
  if (nw.mountain > 0.02) {
    const ml = mountainWorldToLocal(x, z);
    const cm = groundColor('mountain', BIOMES.mountain, ml.lx, ml.lz, hNorm, slope);
    c.lerp(cm, nw.mountain);
  }
  if (nw.canyon > 0.02) {
    const cl = canyonWorldToLocal(x, z);
    const cc = groundColor('canyon', BIOMES.canyon, cl.lx, cl.lz, hNorm, slope);
    c.lerp(cc, nw.canyon);
  }
  if (nw.rainforest > 0.02) {
    const rl = rainforestWorldToLocal(x, z);
    const cr = groundColor('rainforest', BIOMES.rainforest, rl.lx, rl.lz, hNorm, slope);
    c.lerp(cr, nw.rainforest);
  }
  if (nw.volcano > 0.02) {
    const vl = volcanoWorldToLocal(x, z);
    const cvl = groundColor('volcano', BIOMES.volcano, vl.lx, vl.lz, hNorm, slope);
    c.lerp(cvl, nw.volcano);
  }

  // 邻接群系内不再烤平原路色，避免矩形色块接缝
  if (
    nw.canyon < 0.35 &&
    nw.mountain < 0.35 &&
    nw.rainforest < 0.35 &&
    nw.volcano < 0.35
  ) {
    const road = overworldRoadMask(x, z);
    if (road > 0.02) {
      c.lerp(new Color(0xc0a276), road * 0.9);
      c.lerp(new Color(0x9c8058), road * 0.45);
    }
  }
  applyCoastColor(c, x, z);
  return c;
}
