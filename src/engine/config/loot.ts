/** 普通怪击杀掉落表（待原型验证） */
import type { BiomeId } from '../types';
import type { ItemId } from './items';
import { BIOME_MAT } from './items';

export interface LootRoll {
  goldChance: number;
  goldMin: number;
  goldMax: number;
  matChance: number;
  oreChance: number;
}

export const LOOT_BY_BIOME: Record<BiomeId, LootRoll | null> = {
  plains: { goldChance: 0.7, goldMin: 2, goldMax: 5, matChance: 0.45, oreChance: 0.08 },
  mountain: { goldChance: 0.7, goldMin: 3, goldMax: 6, matChance: 0.45, oreChance: 0.12 },
  canyon: { goldChance: 0.7, goldMin: 3, goldMax: 6, matChance: 0.45, oreChance: 0.1 },
  rainforest: { goldChance: 0.7, goldMin: 3, goldMax: 6, matChance: 0.45, oreChance: 0.1 },
  ice: { goldChance: 0.7, goldMin: 3, goldMax: 7, matChance: 0.45, oreChance: 0.12 },
  volcano: { goldChance: 0.7, goldMin: 4, goldMax: 8, matChance: 0.5, oreChance: 0.14 },
  village: null,
  island: { goldChance: 0.75, goldMin: 4, goldMax: 9, matChance: 0.5, oreChance: 0.1 },
};

export interface LootGrant {
  gold: number;
  items: Partial<Record<ItemId, number>>;
}

export function rollMonsterLoot(biome: BiomeId): LootGrant {
  const table = LOOT_BY_BIOME[biome];
  const items: Partial<Record<ItemId, number>> = {};
  let gold = 0;
  if (!table) return { gold, items };

  if (Math.random() < table.goldChance) {
    gold = Math.round(table.goldMin + Math.random() * (table.goldMax - table.goldMin));
  }
  const mat = BIOME_MAT[biome];
  if (mat && Math.random() < table.matChance) {
    items[mat] = 1;
  }
  if (Math.random() < table.oreChance) {
    items.ore_common = 1;
  }
  return { gold, items };
}
