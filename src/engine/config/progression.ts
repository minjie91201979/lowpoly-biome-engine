/** 武器强化档位：主伤通道（待原型验证） */
import type { ItemId } from './items';

export type WeaponTier = 0 | 1 | 2 | 3;

export interface WeaponTierDef {
  tier: WeaponTier;
  name: string;
  damage: [number, number];
  critChance: number;
  /** 升到本档需要的消耗；tier0 无消耗 */
  cost?: {
    gold: number;
    ore: number;
    /** 任意素材总数 */
    anyMat: number;
    /** 至少几种不同 mat（0 表示不限制种类） */
    distinctMats: number;
  };
}

export const WEAPON_TIERS: readonly WeaponTierDef[] = [
  { tier: 0, name: '村铁粗锻', damage: [20, 30], critChance: 0.15 },
  {
    tier: 1,
    name: '淬边',
    damage: [26, 38],
    critChance: 0.18,
    cost: { gold: 40, ore: 5, anyMat: 8, distinctMats: 0 },
  },
  {
    tier: 2,
    name: '精炼',
    damage: [34, 48],
    critChance: 0.22,
    cost: { gold: 90, ore: 12, anyMat: 12, distinctMats: 2 },
  },
  {
    tier: 3,
    name: '乡兵利刃',
    damage: [42, 58],
    critChance: 0.26,
    cost: { gold: 160, ore: 20, anyMat: 24, distinctMats: 2 },
  },
] as const;

export const CRIT_MULT = 1.8;

export function getWeaponDef(tier: number): WeaponTierDef {
  const t = Math.max(0, Math.min(3, Math.floor(tier))) as WeaponTier;
  return WEAPON_TIERS[t]!;
}

export function nextWeaponTier(tier: number): WeaponTierDef | null {
  if (tier >= 3) return null;
  return WEAPON_TIERS[tier + 1] ?? null;
}

/** 强化时从背包扣任意素材：优先从数量多的 mat 扣 */
export type MatConsumePlan = Partial<Record<ItemId, number>>;
