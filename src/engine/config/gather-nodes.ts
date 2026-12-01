/** 野外采集 / 挖矿节点（平原+雪山精配；其余群系占位） */
import type { BiomeId } from '../types';
import type { ItemId } from './items';

export type GatherKind = 'forage' | 'mine';

export interface GatherNodeDef {
  biome: BiomeId;
  kind: GatherKind;
  x: number;
  z: number;
  /** 可交互次数 */
  uses: number;
  item: ItemId;
  amountMin: number;
  amountMax: number;
}

/** 读条与距离 */
export const GATHER = {
  forageRange: 2.6,
  mineRange: 2.8,
  forageChannel: 1.2,
  mineChannel: 1.8,
} as const;

/**
 * 坐标相对各群系枢纽偏移（待实机微调）。
 * P0 精配 plains/mountain；其余 2 采 + 2 矿占位。
 */
export const GATHER_NODES: readonly GatherNodeDef[] = [
  // plains
  { biome: 'plains', kind: 'forage', x: 28, z: -70, uses: 3, item: 'mat_plains', amountMin: 1, amountMax: 2 },
  { biome: 'plains', kind: 'forage', x: -36, z: -55, uses: 3, item: 'mat_plains', amountMin: 1, amountMax: 2 },
  { biome: 'plains', kind: 'forage', x: 48, z: -30, uses: 3, item: 'mat_plains', amountMin: 1, amountMax: 2 },
  { biome: 'plains', kind: 'mine', x: -55, z: -40, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  { biome: 'plains', kind: 'mine', x: 62, z: -48, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  // mountain
  { biome: 'mountain', kind: 'forage', x: 100, z: 50, uses: 3, item: 'mat_mountain', amountMin: 1, amountMax: 2 },
  { biome: 'mountain', kind: 'forage', x: 140, z: 90, uses: 3, item: 'mat_mountain', amountMin: 1, amountMax: 2 },
  { biome: 'mountain', kind: 'forage', x: 90, z: 110, uses: 3, item: 'mat_mountain', amountMin: 1, amountMax: 2 },
  { biome: 'mountain', kind: 'mine', x: 110, z: 40, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  { biome: 'mountain', kind: 'mine', x: 150, z: 70, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  { biome: 'mountain', kind: 'mine', x: 85, z: 95, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  // canyon（占位，靠村/平原入口）
  { biome: 'canyon', kind: 'forage', x: 20, z: -20, uses: 3, item: 'mat_canyon', amountMin: 1, amountMax: 2 },
  { biome: 'canyon', kind: 'forage', x: -30, z: 10, uses: 3, item: 'mat_canyon', amountMin: 1, amountMax: 2 },
  { biome: 'canyon', kind: 'mine', x: 40, z: 25, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  { biome: 'canyon', kind: 'mine', x: -45, z: -15, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  // rainforest
  { biome: 'rainforest', kind: 'forage', x: 150, z: -10, uses: 3, item: 'mat_rainforest', amountMin: 1, amountMax: 2 },
  { biome: 'rainforest', kind: 'forage', x: 130, z: 30, uses: 3, item: 'mat_rainforest', amountMin: 1, amountMax: 2 },
  { biome: 'rainforest', kind: 'mine', x: 160, z: 20, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  { biome: 'rainforest', kind: 'mine', x: 120, z: -40, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  // ice（岸缘，避开冰心）
  { biome: 'ice', kind: 'forage', x: 18, z: -20, uses: 3, item: 'mat_ice', amountMin: 1, amountMax: 2 },
  { biome: 'ice', kind: 'forage', x: -22, z: -10, uses: 3, item: 'mat_ice', amountMin: 1, amountMax: 2 },
  { biome: 'ice', kind: 'mine', x: 30, z: 5, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  { biome: 'ice', kind: 'mine', x: -28, z: 12, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  // volcano
  { biome: 'volcano', kind: 'forage', x: 25, z: -30, uses: 3, item: 'mat_volcano', amountMin: 1, amountMax: 2 },
  { biome: 'volcano', kind: 'forage', x: -35, z: 20, uses: 3, item: 'mat_volcano', amountMin: 1, amountMax: 2 },
  { biome: 'volcano', kind: 'mine', x: 45, z: 15, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  { biome: 'volcano', kind: 'mine', x: -40, z: -25, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  // island（主岛沙滩 / 礁岩）
  { biome: 'island', kind: 'forage', x: -25, z: -55, uses: 3, item: 'mat_island', amountMin: 1, amountMax: 2 },
  { biome: 'island', kind: 'forage', x: 20, z: -60, uses: 3, item: 'mat_island', amountMin: 1, amountMax: 2 },
  { biome: 'island', kind: 'mine', x: -55, z: -40, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
  { biome: 'island', kind: 'mine', x: 40, z: -50, uses: 2, item: 'ore_common', amountMin: 1, amountMax: 2 },
];

export function nodesForBiome(biome: BiomeId): GatherNodeDef[] {
  return GATHER_NODES.filter((n) => n.biome === biome);
}
