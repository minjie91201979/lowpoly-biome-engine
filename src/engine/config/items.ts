/** 物品定义：通货 / 群系素材 / 矿 / 消耗品 */

export type ItemId =
  | 'mat_plains'
  | 'mat_mountain'
  | 'mat_canyon'
  | 'mat_rainforest'
  | 'mat_ice'
  | 'mat_volcano'
  | 'mat_island'
  | 'ore_common'
  | 'potion_hp'
  | 'potion_mp'
  // 精英/BOSS 掉落装备（唯一，拾取即装备）
  | 'gear_pl_blade'
  | 'gear_mt_axe'
  | 'gear_cy_pike'
  | 'gear_rf_fang'
  | 'gear_ic_spear'
  | 'gear_vl_blade'
  | 'gear_pl_vest'
  | 'gear_mt_coat'
  | 'gear_cy_plate'
  | 'gear_rf_cloak'
  | 'gear_ic_mail'
  | 'gear_vl_armor'
  | 'gear_crit_ring'
  | 'gear_boots'
  // 职业武器：剑 / 法杖 / 弓
  | 'gear_sword_iron'
  | 'gear_staff_oak'
  | 'gear_staff_frost'
  | 'gear_staff_ember'
  | 'gear_bow_short'
  | 'gear_bow_vine'
  | 'gear_bow_bone';

export interface ItemDef {
  id: ItemId;
  name: string;
  stack: number;
}

export const ITEMS: Record<ItemId, ItemDef> = {
  mat_plains: { id: 'mat_plains', name: '草甸纤维', stack: 99 },
  mat_mountain: { id: 'mat_mountain', name: '寒石屑', stack: 99 },
  mat_canyon: { id: 'mat_canyon', name: '红岩砂', stack: 99 },
  mat_rainforest: { id: 'mat_rainforest', name: '韧藤', stack: 99 },
  mat_ice: { id: 'mat_ice', name: '冰晶渣', stack: 99 },
  mat_volcano: { id: 'mat_volcano', name: '火山烬', stack: 99 },
  mat_island: { id: 'mat_island', name: '珊瑚碎', stack: 99 },
  ore_common: { id: 'ore_common', name: '粗铁矿', stack: 99 },
  potion_hp: { id: 'potion_hp', name: '回血药', stack: 20 },
  potion_mp: { id: 'potion_mp', name: '回蓝药', stack: 20 },
  gear_pl_blade: { id: 'gear_pl_blade', name: '草甸猎刃', stack: 1 },
  gear_mt_axe: { id: 'gear_mt_axe', name: '雪岭碎冰斧', stack: 1 },
  gear_cy_pike: { id: 'gear_cy_pike', name: '红岩沙矛', stack: 1 },
  gear_rf_fang: { id: 'gear_rf_fang', name: '雨林毒牙', stack: 1 },
  gear_ic_spear: { id: 'gear_ic_spear', name: '霜牙冰枪', stack: 1 },
  gear_vl_blade: { id: 'gear_vl_blade', name: '熔岩王刃', stack: 1 },
  gear_pl_vest: { id: 'gear_pl_vest', name: '草甸皮甲', stack: 1 },
  gear_mt_coat: { id: 'gear_mt_coat', name: '雪岭毛皮', stack: 1 },
  gear_cy_plate: { id: 'gear_cy_plate', name: '红岩鳞甲', stack: 1 },
  gear_rf_cloak: { id: 'gear_rf_cloak', name: '雨林藤甲', stack: 1 },
  gear_ic_mail: { id: 'gear_ic_mail', name: '冰壳重甲', stack: 1 },
  gear_vl_armor: { id: 'gear_vl_armor', name: '熔核战铠', stack: 1 },
  gear_crit_ring: { id: 'gear_crit_ring', name: '鹰眼指环', stack: 1 },
  gear_boots: { id: 'gear_boots', name: '轻风之靴', stack: 1 },
  gear_sword_iron: { id: 'gear_sword_iron', name: '村铁剑', stack: 1 },
  gear_staff_oak: { id: 'gear_staff_oak', name: '橡木法杖', stack: 1 },
  gear_staff_frost: { id: 'gear_staff_frost', name: '霜纹法杖', stack: 1 },
  gear_staff_ember: { id: 'gear_staff_ember', name: '熔心法杖', stack: 1 },
  gear_bow_short: { id: 'gear_bow_short', name: '猎户短弓', stack: 1 },
  gear_bow_vine: { id: 'gear_bow_vine', name: '藤筋长弓', stack: 1 },
  gear_bow_bone: { id: 'gear_bow_bone', name: '龙骨硬弓', stack: 1 },
};

/** 任意群系素材 ID 列表（强化消耗「任意 mat」时用） */
export const MAT_ITEM_IDS: readonly ItemId[] = [
  'mat_plains',
  'mat_mountain',
  'mat_canyon',
  'mat_rainforest',
  'mat_ice',
  'mat_volcano',
  'mat_island',
];

export const BIOME_MAT: Record<string, ItemId | null> = {
  plains: 'mat_plains',
  mountain: 'mat_mountain',
  canyon: 'mat_canyon',
  rainforest: 'mat_rainforest',
  ice: 'mat_ice',
  volcano: 'mat_volcano',
  village: null,
  island: 'mat_island',
};
