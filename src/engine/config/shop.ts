/** 杂货铺商品（待原型验证） */
import type { ItemId } from './items';

export const SHOP = {
  potionPrice: 12,
  potionHeal: 40,
  potionItem: 'potion_hp' as ItemId,
  /** 蓝瓶：回复法力 */
  manaPotionPrice: 10,
  manaPotionHeal: 50,
  manaPotionItem: 'potion_mp' as ItemId,
} as const;
