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
  | 'potion_hp';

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
