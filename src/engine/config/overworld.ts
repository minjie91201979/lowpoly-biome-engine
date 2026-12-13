/** 无缝大陆：同一片世界地形 + 视野分块流式 */

import {
  CANYON_PLAINS_HUB,
  MOUNTAIN_EAST_HUB,
  MOUNTAIN_HUB,
  PLAINS_HUB,
  PLAINS_NORTH_HUB,
  PLAINS_WEST_HUB,
  RAINFOREST_WEST_HUB,
  VOLCANO_HUB,
} from './portals';
import { WORLD_SIZE } from './world';

/** 流式 / 可视预算（围绕玩家，世界坐标分块） */
export const OVERWORLD_STREAM = {
  chunkSize: 70,
  viewR: 240,
  unloadR: 320,
  frameMs: 8,
  maxChunksPerFrame: 3,
  blendZ0: 95,
  blendZ1: 195,
  neighborBlendHalf: 75,
} as const;

export const PLAINS_ORIGIN = {
  x: -PLAINS_HUB.x,
  z: 140 - PLAINS_HUB.z,
} as const;

function plainsWorldOf(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + PLAINS_ORIGIN.x, z: lz + PLAINS_ORIGIN.z };
}

const _mtSeam = plainsWorldOf(PLAINS_NORTH_HUB.x, PLAINS_NORTH_HUB.z);
export const MOUNTAIN_ORIGIN = {
  x: _mtSeam.x - MOUNTAIN_HUB.x,
  z: _mtSeam.z - MOUNTAIN_HUB.z,
} as const;

function mountainWorldOf(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + MOUNTAIN_ORIGIN.x, z: lz + MOUNTAIN_ORIGIN.z };
}

const _cySeam = plainsWorldOf(PLAINS_WEST_HUB.x, PLAINS_WEST_HUB.z);
const CANYON_EAST_RIM = { x: 175, z: 0 } as const;
export const CANYON_ORIGIN = {
  x: _cySeam.x - CANYON_EAST_RIM.x,
  z: _cySeam.z - CANYON_EAST_RIM.z,
} as const;
export const CANYON_ENTRY_LOCAL = {
  x: CANYON_EAST_RIM.x - 14,
  z: CANYON_EAST_RIM.z,
  yaw: Math.PI / 2,
} as const;

function canyonWorldOf(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + CANYON_ORIGIN.x, z: lz + CANYON_ORIGIN.z };
}

/** 雨林：雪山东缘与雨林西门重合，向东延伸（不再挂平原东岸） */
const _rfSeam = mountainWorldOf(MOUNTAIN_EAST_HUB.x, MOUNTAIN_EAST_HUB.z);
export const RAINFOREST_ORIGIN = {
  x: _rfSeam.x - RAINFOREST_WEST_HUB.x,
  z: _rfSeam.z - RAINFOREST_WEST_HUB.z,
} as const;

/** 火山：峡谷西缘与火山东门重合，向西延伸（不再挂雨林北） */
const _vlSeam = canyonWorldOf(CANYON_PLAINS_HUB.x, CANYON_PLAINS_HUB.z);
export const VOLCANO_ORIGIN = {
  x: _vlSeam.x - VOLCANO_HUB.x,
  z: _vlSeam.z - VOLCANO_HUB.z,
} as const;
export const VOLCANO_ENTRY_LOCAL = {
  x: VOLCANO_HUB.x,
  z: VOLCANO_HUB.z,
  yaw: VOLCANO_HUB.yaw,
} as const;

export const OVERWORLD_SEAMS = {
  mountain: { x: _mtSeam.x, z: _mtSeam.z },
  canyon: { x: _cySeam.x, z: _cySeam.z },
  rainforest: { x: _rfSeam.x, z: _rfSeam.z },
  volcano: { x: _vlSeam.x, z: _vlSeam.z },
} as const;

export const REGION_HALF = WORLD_SIZE * 0.5;
const PAD = 50;

/** 大陆陆地 AABB（不含外圈海域） */
export const LAND_BOUNDS = {
  minX: Math.min(
    -220,
    MOUNTAIN_ORIGIN.x - REGION_HALF - PAD,
    CANYON_ORIGIN.x - REGION_HALF - PAD,
    RAINFOREST_ORIGIN.x - REGION_HALF - PAD,
    VOLCANO_ORIGIN.x - REGION_HALF - PAD,
  ),
  maxX: Math.max(
    220,
    MOUNTAIN_ORIGIN.x + REGION_HALF + PAD,
    CANYON_ORIGIN.x + REGION_HALF + PAD,
    RAINFOREST_ORIGIN.x + REGION_HALF + PAD,
    VOLCANO_ORIGIN.x + REGION_HALF + PAD,
  ),
  minZ: Math.min(
    -210,
    MOUNTAIN_ORIGIN.z - REGION_HALF - PAD,
    CANYON_ORIGIN.z - REGION_HALF - PAD,
    RAINFOREST_ORIGIN.z - REGION_HALF - PAD,
    VOLCANO_ORIGIN.z - REGION_HALF - PAD,
  ),
  maxZ: Math.max(
    460,
    MOUNTAIN_ORIGIN.z + REGION_HALF + PAD,
    CANYON_ORIGIN.z + REGION_HALF + PAD,
    RAINFOREST_ORIGIN.z + REGION_HALF + PAD,
    VOLCANO_ORIGIN.z + REGION_HALF + PAD,
  ),
} as const;

/** 外圈海洋：陆地边缘外延 + 软海岸带 */
export const OCEAN = {
  seaY: 0.12,
  bedY: -3.2,
  /** 陆地 AABB 外扩，形成可走/可视海域 */
  rim: 120,
  /** 岸上软坡宽度（距陆地边缘向内；勿过大以免淹内陆） */
  shelf: 56,
  /** 沙滩着色带 */
  beach: 28,
  /** 内陆地势相对海面的最小净空（抬高原本贴海的起伏） */
  landMinAbove: 2.35,
  /** 内陆整体抬升，海岸带平滑衰减 */
  landLift: 2.1,
} as const;

export const OVERWORLD_BOUNDS = {
  minX: LAND_BOUNDS.minX - OCEAN.rim,
  maxX: LAND_BOUNDS.maxX + OCEAN.rim,
  minZ: LAND_BOUNDS.minZ - OCEAN.rim,
  maxZ: LAND_BOUNDS.maxZ + OCEAN.rim,
} as const;

export const OW_CHUNK = {
  size: OVERWORLD_STREAM.chunkSize,
  originX: OVERWORLD_BOUNDS.minX,
  originZ: OVERWORLD_BOUNDS.minZ,
  nX: Math.ceil((OVERWORLD_BOUNDS.maxX - OVERWORLD_BOUNDS.minX) / OVERWORLD_STREAM.chunkSize),
  nZ: Math.ceil((OVERWORLD_BOUNDS.maxZ - OVERWORLD_BOUNDS.minZ) / OVERWORLD_STREAM.chunkSize),
} as const;

export const HARBOR = {
  seaY: OCEAN.seaY,
  water: { x: 0, z: -152, halfW: 62, halfD: 52 },
  dock: { x: 0, z: -112, yaw: 0 },
  /** 栈桥板条数（与 buildHarbor 一致） */
  dockPlanks: 14,
  dockPlankStep: 2.35,
  /** 泊在码头尽头东侧，船身沿南北（yaw=+90°） */
  ship: { x: 7.2, z: -146, yaw: Math.PI / 2 },
  /** 栈桥行走面 / 船甲板 */
  dockTop: OCEAN.seaY + 0.84,
  deckY: OCEAN.seaY + 3.45,
  boardR: 11,
} as const;

/** 码头尽头世界 Z */
export function harborDockEndZ(): number {
  return HARBOR.dock.z - (HARBOR.dockPlanks - 1) * HARBOR.dockPlankStep - 2;
}

/** 站在栈桥上时的行走高度；不在码头返回 null */
export function harborDockWalkHeight(x: number, z: number): number | null {
  const z0 = HARBOR.dock.z + 3.2;
  const z1 = harborDockEndZ() - 3.2;
  if (z > z0 || z < z1) return null;
  const nearBerth = z < harborDockEndZ() + 5.5;
  const halfW = nearBerth ? 4.4 : 1.95;
  if (Math.abs(x - HARBOR.dock.x) > halfW) return null;
  return HARBOR.dockTop;
}

export type OverworldRegionId =
  | 'village'
  | 'plains'
  | 'mountain'
  | 'canyon'
  | 'rainforest'
  | 'volcano';

export const OVERWORLD_FOCUS_BIOMES: readonly OverworldRegionId[] = [
  'village',
  'plains',
  'mountain',
  'canyon',
  'rainforest',
  'volcano',
] as const;

export const OVERWORLD_START_SCENE = 'overworld';

/** @deprecated 兼容旧名 */
export const PLAINS_CHUNK_N = OW_CHUNK.nX;
