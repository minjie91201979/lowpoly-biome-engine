/** 背包加减：账户层唯一写入口之一 */
import { ITEMS, MAT_ITEM_IDS, type ItemId } from '../config/items';
import type { MatConsumePlan } from '../config/progression';
import type { GameState } from './GameState';

export function itemCount(state: GameState, id: ItemId): number {
  return state.items[id] ?? 0;
}

export function addItem(state: GameState, id: ItemId, amount: number): number {
  if (amount <= 0) return itemCount(state, id);
  const def = ITEMS[id];
  const cur = state.items[id] ?? 0;
  const next = Math.min(def.stack, cur + amount);
  state.items[id] = next;
  return next;
}

export function addItems(state: GameState, items: Partial<Record<ItemId, number>>): void {
  for (const [k, v] of Object.entries(items)) {
    if (v && v > 0) addItem(state, k as ItemId, v);
  }
}

export function consumeItem(state: GameState, id: ItemId, amount: number): boolean {
  if (amount <= 0) return true;
  const cur = state.items[id] ?? 0;
  if (cur < amount) return false;
  const next = cur - amount;
  if (next <= 0) delete state.items[id];
  else state.items[id] = next;
  return true;
}

export function totalMatCount(state: GameState): number {
  let n = 0;
  for (const id of MAT_ITEM_IDS) n += state.items[id] ?? 0;
  return n;
}

export function distinctMatCount(state: GameState): number {
  let n = 0;
  for (const id of MAT_ITEM_IDS) {
    if ((state.items[id] ?? 0) > 0) n++;
  }
  return n;
}

/** 从数量多的素材开始扣 anyMat 份；种类不足时返回 null */
export function planConsumeAnyMats(
  state: GameState,
  anyMat: number,
  distinctMats: number,
): MatConsumePlan | null {
  if (distinctMats > 0 && distinctMatCount(state) < distinctMats) return null;
  if (totalMatCount(state) < anyMat) return null;

  const sorted = [...MAT_ITEM_IDS]
    .map((id) => ({ id, n: state.items[id] ?? 0 }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);

  const plan: MatConsumePlan = {};
  let left = anyMat;
  for (const row of sorted) {
    if (left <= 0) break;
    const take = Math.min(row.n, left);
    plan[row.id] = take;
    left -= take;
  }
  if (left > 0) return null;
  return plan;
}

export function applyMatPlan(state: GameState, plan: MatConsumePlan): void {
  for (const [k, v] of Object.entries(plan)) {
    if (v && v > 0) consumeItem(state, k as ItemId, v);
  }
}

export function summarizeItems(state: GameState): string {
  const parts: string[] = [];
  const order: ItemId[] = [
    'ore_common',
    'mat_plains',
    'mat_mountain',
    'potion_hp',
    'mat_canyon',
    'mat_rainforest',
    'mat_ice',
    'mat_volcano',
    'mat_island',
  ];
  for (const id of order) {
    const n = state.items[id] ?? 0;
    if (n > 0) parts.push(`${ITEMS[id].name}${n}`);
  }
  return parts.length > 0 ? parts.join(' · ') : '无材料';
}
