/**
 * 品质与词条系统。
 * 品质决定 UI 边框/光晕颜色和装备排名；词条为装备的附加属性。
 * 数值均为初始设计值（待原型验证）。
 */
import type { ItemId } from './items';

export type RarityId = 'common' | 'fine' | 'rare' | 'epic' | 'legendary';

export interface RarityDef {
  id: RarityId;
  name: string;
  /** 主色（边框/文字） */
  color: string;
  /** 光晕色 */
  glow: string;
  /** 排序权重，越大越高 */
  order: number;
  /** 词条数值倍率参考，用于掉落描述 */
  multiplier: number;
}

export const RARITIES: Record<RarityId, RarityDef> = {
  common: { id: 'common', name: '普通', color: '#aab6c4', glow: 'rgba(170,182,196,.25)', order: 0, multiplier: 1 },
  fine: { id: 'fine', name: '精品', color: '#5fd47a', glow: 'rgba(95,212,122,.28)', order: 1, multiplier: 1.15 },
  rare: { id: 'rare', name: '稀有', color: '#5aa9ff', glow: 'rgba(90,169,255,.32)', order: 2, multiplier: 1.35 },
  epic: { id: 'epic', name: '史诗', color: '#b678f0', glow: 'rgba(182,120,240,.34)', order: 3, multiplier: 1.6 },
  legendary: { id: 'legendary', name: '传奇', color: '#ffb03a', glow: 'rgba(255,176,58,.4)', order: 4, multiplier: 2 },
};

export const RARITY_ORDER: readonly RarityId[] = ['common', 'fine', 'rare', 'epic', 'legendary'];

export type AffixId =
  | 'damageAdd'
  | 'damagePct'
  | 'maxHpAdd'
  | 'critAdd'
  | 'speedAdd'
  | 'lifesteal'
  | 'attackSpeed'
  | 'armorAdd';

export const AFFIX_NAMES: Record<AffixId, string> = {
  damageAdd: '攻击',
  damagePct: '攻击增幅',
  maxHpAdd: '生命上限',
  critAdd: '暴击率',
  speedAdd: '移动速度',
  lifesteal: '吸血',
  attackSpeed: '攻击速度',
  armorAdd: '护甲',
};

const PERCENT_AFFIX: ReadonlySet<AffixId> = new Set<AffixId>([
  'damagePct',
  'critAdd',
  'speedAdd',
  'lifesteal',
  'attackSpeed',
]);

/** 词条展示文本，如「暴击率 +6%」「攻击 +12」 */
export function formatAffix(id: AffixId, value: number): string {
  const sign = value >= 0 ? '+' : '-';
  if (PERCENT_AFFIX.has(id)) {
    return `${AFFIX_NAMES[id]} ${sign}${Math.abs(Math.round(value * 1000) / 10)}%`;
  }
  return `${AFFIX_NAMES[id]} ${sign}${Math.abs(Math.round(value * 10) / 10)}`;
}

/** 非装备物品的品质（材料统一普通，药水精品） */
export const ITEM_RARITY: Partial<Record<ItemId, RarityId>> = {
  potion_hp: 'fine',
  potion_mp: 'fine',
  ore_common: 'common',
};

export function rarityOfItem(id: ItemId, gearRarity?: RarityId): RarityId {
  return gearRarity ?? ITEM_RARITY[id] ?? 'common';
}
