/**
 * 装备系统：BOSS / 精英掉落的永久被动加成装备。
 * 每件唯一；品质决定排名与 UI 颜色，词条为附加属性，写入存档。
 * 数值为初始设计值（待设计验证），走加法叠加，避免乘算失控。
 */
import {
  RARITIES,
  formatAffix,
  type AffixId,
  type RarityId,
} from './affixes';
import { COMBAT } from './combat';
import type { ItemId } from './items';
import type { WeaponClass } from './skills';

export type GearSlot = 'weapon' | 'armor' | 'trinket';
export type GearStat = AffixId;

export interface GearDef {
  id: string;
  name: string;
  slot: GearSlot;
  /** 对应背包物品 id（掉落物） */
  item: ItemId;
  /** 主属性（保留字段，战斗结算统一走 bonuses） */
  stat: GearStat;
  value: number;
  desc: string;
  /** 品质 */
  rarity: RarityId;
  /** 附加词条 */
  affixes?: Partial<Record<AffixId, number>>;
  /** 仅武器：决定可用技能组；缺省视为战士 */
  weaponClass?: WeaponClass;
}

export const GEAR: readonly GearDef[] = [
  // —— 武器：剑 / 斧 / 矛 ——
  { id: 'g_sword_iron', name: '村铁剑', slot: 'weapon', item: 'gear_sword_iron', stat: 'damageAdd', value: 2, desc: '攻击 +2 · 战士', rarity: 'common', weaponClass: 'warrior' },
  { id: 'g_pl_blade', name: '草甸猎刃', slot: 'weapon', item: 'gear_pl_blade', stat: 'damageAdd', value: 6, desc: '攻击 +6 · 战士', rarity: 'common', affixes: { critAdd: 0.02 }, weaponClass: 'warrior' },
  { id: 'g_mt_axe', name: '雪岭碎冰斧', slot: 'weapon', item: 'gear_mt_axe', stat: 'damageAdd', value: 9, desc: '攻击 +9 · 战士', rarity: 'fine', affixes: { attackSpeed: 0.04 }, weaponClass: 'warrior' },
  { id: 'g_cy_pike', name: '红岩沙矛', slot: 'weapon', item: 'gear_cy_pike', stat: 'damageAdd', value: 12, desc: '攻击 +12 · 战士', rarity: 'fine', affixes: { lifesteal: 0.03 }, weaponClass: 'warrior' },
  { id: 'g_rf_fang', name: '雨林毒牙', slot: 'weapon', item: 'gear_rf_fang', stat: 'damageAdd', value: 15, desc: '攻击 +15 · 战士', rarity: 'rare', affixes: { lifesteal: 0.05, attackSpeed: 0.05 }, weaponClass: 'warrior' },
  { id: 'g_ic_spear', name: '霜牙冰枪', slot: 'weapon', item: 'gear_ic_spear', stat: 'damageAdd', value: 18, desc: '攻击 +18 · 战士', rarity: 'epic', affixes: { damagePct: 0.06 }, weaponClass: 'warrior' },
  { id: 'g_vl_blade', name: '熔岩王刃', slot: 'weapon', item: 'gear_vl_blade', stat: 'damageAdd', value: 22, desc: '攻击 +22 · 战士', rarity: 'legendary', affixes: { damagePct: 0.12, lifesteal: 0.06 }, weaponClass: 'warrior' },
  // —— 武器：法杖 ——
  { id: 'g_staff_oak', name: '橡木法杖', slot: 'weapon', item: 'gear_staff_oak', stat: 'damageAdd', value: 4, desc: '攻击 +4 · 法师', rarity: 'common', weaponClass: 'mage' },
  { id: 'g_staff_frost', name: '霜纹法杖', slot: 'weapon', item: 'gear_staff_frost', stat: 'damageAdd', value: 16, desc: '攻击 +16 · 法师', rarity: 'epic', affixes: { damagePct: 0.08, critAdd: 0.03 }, weaponClass: 'mage' },
  { id: 'g_staff_ember', name: '熔心法杖', slot: 'weapon', item: 'gear_staff_ember', stat: 'damageAdd', value: 24, desc: '攻击 +24 · 法师', rarity: 'legendary', affixes: { damagePct: 0.15, critAdd: 0.05 }, weaponClass: 'mage' },
  // —— 武器：弓 ——
  { id: 'g_bow_short', name: '猎户短弓', slot: 'weapon', item: 'gear_bow_short', stat: 'damageAdd', value: 4, desc: '攻击 +4 · 游侠', rarity: 'common', weaponClass: 'ranger' },
  { id: 'g_bow_vine', name: '藤筋长弓', slot: 'weapon', item: 'gear_bow_vine', stat: 'damageAdd', value: 16, desc: '攻击 +16 · 游侠', rarity: 'epic', affixes: { attackSpeed: 0.1, critAdd: 0.04 }, weaponClass: 'ranger' },
  { id: 'g_bow_bone', name: '龙骨硬弓', slot: 'weapon', item: 'gear_bow_bone', stat: 'damageAdd', value: 24, desc: '攻击 +24 · 游侠', rarity: 'legendary', affixes: { damagePct: 0.12, attackSpeed: 0.12 }, weaponClass: 'ranger' },
  // —— 护甲 ——
  { id: 'g_pl_vest', name: '草甸皮甲', slot: 'armor', item: 'gear_pl_vest', stat: 'maxHpAdd', value: 20, desc: '生命上限 +20', rarity: 'common' },
  { id: 'g_mt_coat', name: '雪岭毛皮', slot: 'armor', item: 'gear_mt_coat', stat: 'maxHpAdd', value: 30, desc: '生命上限 +30', rarity: 'common', affixes: { armorAdd: 2 } },
  { id: 'g_cy_plate', name: '红岩鳞甲', slot: 'armor', item: 'gear_cy_plate', stat: 'maxHpAdd', value: 40, desc: '生命上限 +40', rarity: 'fine', affixes: { armorAdd: 4 } },
  { id: 'g_rf_cloak', name: '雨林藤甲', slot: 'armor', item: 'gear_rf_cloak', stat: 'maxHpAdd', value: 50, desc: '生命上限 +50', rarity: 'rare', affixes: { speedAdd: 0.04 } },
  { id: 'g_ic_mail', name: '冰壳重甲', slot: 'armor', item: 'gear_ic_mail', stat: 'maxHpAdd', value: 60, desc: '生命上限 +60', rarity: 'epic', affixes: { armorAdd: 8 } },
  { id: 'g_vl_armor', name: '熔核战铠', slot: 'armor', item: 'gear_vl_armor', stat: 'maxHpAdd', value: 75, desc: '生命上限 +75', rarity: 'legendary', affixes: { armorAdd: 12, lifesteal: 0.04 } },
  // —— 饰品 ——
  { id: 'g_crit_ring', name: '鹰眼指环', slot: 'trinket', item: 'gear_crit_ring', stat: 'critAdd', value: 0.06, desc: '暴击率 +6%', rarity: 'fine', affixes: { attackSpeed: 0.03 } },
  { id: 'g_boots', name: '轻风之靴', slot: 'trinket', item: 'gear_boots', stat: 'speedAdd', value: 0.1, desc: '移动速度 +10%', rarity: 'fine', affixes: { armorAdd: 1 } },
] as const;

export const GEAR_BY_ITEM: Record<string, GearDef> = Object.fromEntries(
  GEAR.map((g) => [g.item, g]),
);

export const GEAR_BY_ID: Record<string, GearDef> = Object.fromEntries(
  GEAR.map((g) => [g.id, g]),
);

/** 开局赠送的三种职业武器：在背包中切换即刻换职业/技能组 */
export const STARTER_WEAPON_ITEMS: readonly ItemId[] = [
  'gear_sword_iron',
  'gear_staff_oak',
  'gear_bow_short',
];

/** 当前装备中的武器（同槽只应有一件） */
export function equippedWeapon(equipped: readonly string[]): GearDef | undefined {
  for (const id of equipped) {
    const g = GEAR_BY_ID[id];
    if (g?.slot === 'weapon') return g;
  }
  return undefined;
}

/** 当前职业：无武器时默认战士（村铁粗锻） */
export function weaponClassOf(equipped: readonly string[]): WeaponClass {
  return equippedWeapon(equipped)?.weaponClass ?? 'warrior';
}

export interface GearBonuses {
  damageAdd: number;
  damagePct: number;
  maxHpAdd: number;
  critAdd: number;
  speedAdd: number;
  lifesteal: number;
  attackSpeed: number;
  armorAdd: number;
}

export function emptyBonuses(): GearBonuses {
  return {
    damageAdd: 0,
    damagePct: 0,
    maxHpAdd: 0,
    critAdd: 0,
    speedAdd: 0,
    lifesteal: 0,
    attackSpeed: 0,
    armorAdd: 0,
  };
}

function applyStat(out: GearBonuses, id: AffixId, value: number): void {
  switch (id) {
    case 'damageAdd': out.damageAdd += value; break;
    case 'damagePct': out.damagePct += value; break;
    case 'maxHpAdd': out.maxHpAdd += value; break;
    case 'critAdd': out.critAdd += value; break;
    case 'speedAdd': out.speedAdd += value; break;
    case 'lifesteal': out.lifesteal += value; break;
    case 'attackSpeed': out.attackSpeed += value;
      break;
    case 'armorAdd': out.armorAdd += value; break;
  }
}

function accumulate(out: GearBonuses, g: GearDef): void {
  applyStat(out, g.stat, g.value);
  if (!g.affixes) return;
  for (const [id, v] of Object.entries(g.affixes)) {
    if (v) applyStat(out, id as AffixId, v);
  }
}

/** 同槽位取品质/数值最高的一件；饰品叠加全部词条 */
export function computeGearBonuses(equipped: readonly string[]): GearBonuses {
  const out = emptyBonuses();
  const bestBySlot = new Map<GearSlot, GearDef>();
  for (const id of equipped) {
    const g = GEAR_BY_ID[id];
    if (!g) continue;
    if (g.slot === 'trinket') {
      accumulate(out, g);
      continue;
    }
    const cur = bestBySlot.get(g.slot);
    const rank = (x: GearDef) => RARITIES[x.rarity].order * 1000 + x.value;
    if (!cur || rank(g) > rank(cur)) bestBySlot.set(g.slot, g);
  }
  for (const g of bestBySlot.values()) accumulate(out, g);
  return out;
}

/** 应用装备后的有效生命上限 */
export function effectiveMaxHp(equipped: readonly string[]): number {
  return COMBAT.playerHP + computeGearBonuses(equipped).maxHpAdd;
}

/** 单件装备的全部属性行（主属性 + 词条） */
export function gearAffixLines(g: GearDef): string[] {
  const lines = [formatAffix(g.stat, g.value)];
  for (const [id, v] of Object.entries(g.affixes ?? {})) {
    if (v) lines.push(formatAffix(id as AffixId, v));
  }
  return lines;
}

/** 装备品质口碑：用于拾取 toast 与背包详情 */
export function gearRarityName(g: GearDef): string {
  return RARITIES[g.rarity].name;
}

/** 已装备列表的简短展示串 */
export function summarizeGear(equipped: readonly string[]): string {
  if (equipped.length === 0) return '无装备';
  return equipped
    .map((id) => GEAR_BY_ID[id])
    .filter((g): g is GearDef => !!g)
    .map((g) => `${g.name}(${gearRarityName(g)}·${g.desc})`)
    .join(' · ');
}

/** 汇总属性展示串 */
export function summarizeBonuses(b: GearBonuses): string {
  const parts: string[] = [];
  if (b.damageAdd) parts.push(`攻击+${b.damageAdd}`);
  if (b.damagePct) parts.push(`增幅+${Math.round(b.damagePct * 100)}%`);
  if (b.maxHpAdd) parts.push(`生命+${b.maxHpAdd}`);
  if (b.critAdd) parts.push(`暴击+${Math.round(b.critAdd * 100)}%`);
  if (b.speedAdd) parts.push(`移速+${Math.round(b.speedAdd * 100)}%`);
  if (b.lifesteal) parts.push(`吸血+${Math.round(b.lifesteal * 100)}%`);
  if (b.attackSpeed) parts.push(`攻速+${Math.round(b.attackSpeed * 100)}%`);
  if (b.armorAdd) parts.push(`护甲+${b.armorAdd}`);
  return parts.length ? parts.join(' · ') : '无加成';
}

/** 每个群系 BOSS 掉落对应档位的武器 + 护甲 + 通用饰品池 */
export const BOSS_GEAR: Record<string, string[]> = {
  plains: ['g_pl_blade', 'g_pl_vest', 'g_crit_ring', 'g_staff_oak', 'g_bow_short'],
  mountain: ['g_mt_axe', 'g_mt_coat', 'g_crit_ring', 'g_staff_frost'],
  canyon: ['g_cy_pike', 'g_cy_plate', 'g_boots', 'g_bow_vine'],
  rainforest: ['g_rf_fang', 'g_rf_cloak', 'g_crit_ring', 'g_bow_vine'],
  ice: ['g_ic_spear', 'g_ic_mail', 'g_boots', 'g_staff_frost'],
  volcano: ['g_vl_blade', 'g_vl_armor', 'g_crit_ring', 'g_staff_ember', 'g_bow_bone'],
};

/** 精英掉落池：对应群系武器低一档 + 饰品 + 基础跨职业武器 */
export const ELITE_GEAR: Record<string, string[]> = {
  plains: ['g_pl_blade', 'g_pl_vest', 'g_staff_oak', 'g_bow_short'],
  mountain: ['g_mt_axe', 'g_mt_coat', 'g_staff_oak'],
  canyon: ['g_cy_pike', 'g_cy_plate', 'g_bow_short'],
  rainforest: ['g_rf_fang', 'g_rf_cloak', 'g_bow_short'],
  ice: ['g_ic_spear', 'g_ic_mail', 'g_staff_oak'],
  volcano: ['g_vl_blade', 'g_vl_armor', 'g_staff_oak', 'g_bow_short'],
};
