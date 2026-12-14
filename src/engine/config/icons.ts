/** 物品图标映射：图标文件位于 public/icons/，同类武器共用 icon，靠名称/品质区分 */
import type { ItemId } from './items';

export const ITEM_ICON: Record<ItemId, string> = {
  mat_plains: 'leaf',
  mat_mountain: 'shard',
  mat_canyon: 'sand',
  mat_rainforest: 'vine',
  mat_ice: 'ice',
  mat_volcano: 'ember',
  mat_island: 'shell',
  ore_common: 'ore',
  potion_hp: 'potion',
  potion_mp: 'potion-mp',

  gear_sword_iron: 'sword',
  gear_pl_blade: 'sword',
  gear_mt_axe: 'axe',
  gear_cy_pike: 'spear',
  gear_rf_fang: 'fang',
  gear_ic_spear: 'spear',
  gear_vl_blade: 'sword',

  gear_staff_oak: 'staff',
  gear_staff_frost: 'staff',
  gear_staff_ember: 'staff',

  gear_bow_short: 'bow',
  gear_bow_vine: 'bow',
  gear_bow_bone: 'bow',

  gear_pl_vest: 'armor',
  gear_mt_coat: 'armor',
  gear_cy_plate: 'armor',
  gear_rf_cloak: 'armor',
  gear_ic_mail: 'armor',
  gear_vl_armor: 'armor',

  gear_crit_ring: 'ring',
  gear_boots: 'boots',
};

export function iconForItem(id: ItemId): string {
  return `/icons/${ITEM_ICON[id] ?? 'unknown'}.svg`;
}
