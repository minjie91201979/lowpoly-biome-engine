/** 掉落表：按敌人等级（普通/精英/BOSS）分级，待原型验证 */
import type { BiomeId } from '../types';
import type { ItemId } from './items';
import { BIOME_MAT } from './items';
import type { LootTier } from './enemies';

export interface LootRoll {
  goldChance: number;
  goldMin: number;
  goldMax: number;
  matChance: number;
  oreChance: number;
  potionChance: number;
}

/** 普通怪基础表 */
const BASE_LOOT: Record<BiomeId, LootRoll> = {
  plains: { goldChance: 0.7, goldMin: 2, goldMax: 5, matChance: 0.45, oreChance: 0.08, potionChance: 0.03 },
  mountain: { goldChance: 0.7, goldMin: 3, goldMax: 6, matChance: 0.45, oreChance: 0.12, potionChance: 0.03 },
  canyon: { goldChance: 0.7, goldMin: 3, goldMax: 6, matChance: 0.45, oreChance: 0.1, potionChance: 0.03 },
  rainforest: { goldChance: 0.7, goldMin: 3, goldMax: 6, matChance: 0.45, oreChance: 0.1, potionChance: 0.04 },
  ice: { goldChance: 0.7, goldMin: 3, goldMax: 7, matChance: 0.45, oreChance: 0.12, potionChance: 0.03 },
  volcano: { goldChance: 0.7, goldMin: 4, goldMax: 8, matChance: 0.5, oreChance: 0.14, potionChance: 0.04 },
  village: { goldChance: 0, goldMin: 0, goldMax: 0, matChance: 0, oreChance: 0, potionChance: 0 },
  island: { goldChance: 0.75, goldMin: 4, goldMax: 9, matChance: 0.5, oreChance: 0.1, potionChance: 0.03 },
};

/** 等级倍率：精英约 4× 金币、必掉素材；BOSS 约 10× 金币 */
const TIER_MUL: Record<LootTier, { gold: number; guaranteedMat: number; ore: number; potion: number }> = {
  normal: { gold: 1, guaranteedMat: 0, ore: 1, potion: 1 },
  elite: { gold: 4, guaranteedMat: 2, ore: 3, potion: 2 },
  boss: { gold: 10, guaranteedMat: 4, ore: 6, potion: 3 },
};

export interface LootGrant {
  gold: number;
  items: Partial<Record<ItemId, number>>;
}

function randInt(a: number, b: number): number {
  return a + Math.floor(Math.random() * Math.max(1, b - a + 1));
}

export function rollMonsterLoot(biome: BiomeId, tier: LootTier = 'normal'): LootGrant {
  const base = BASE_LOOT[biome];
  const mul = TIER_MUL[tier];
  const items: Partial<Record<ItemId, number>> = {};
  let gold = 0;
  if (!base) return { gold, items };

  if (Math.random() < base.goldChance) {
    gold = randInt(base.goldMin, base.goldMax) * mul.gold;
  }
  const mat = BIOME_MAT[biome];
  if (mat) {
    let n = 0;
    if (mul.guaranteedMat > 0) n = mul.guaranteedMat;
    else if (Math.random() < base.matChance) n = 1;
    if (n > 0) items[mat] = (items[mat] ?? 0) + n;
  }
  for (let i = 0; i < mul.ore; i++) {
    if (Math.random() < base.oreChance) items.ore_common = (items.ore_common ?? 0) + 1;
  }
  for (let i = 0; i < mul.potion; i++) {
    if (Math.random() < base.potionChance) items.potion_hp = (items.potion_hp ?? 0) + 1;
  }
  // 蓝瓶：普通怪低概率、精英/BOSS 高概率
  if (Math.random() < 0.12 + mul.potion * 0.12) {
    items.potion_mp = (items.potion_mp ?? 0) + 1;
  }
  return { gold, items };
}
