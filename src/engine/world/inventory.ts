/** 背包加减：账户层唯一写入口之一 */
import { ITEMS, MAT_ITEM_IDS, type ItemId } from '../config/items';
import { GEAR_BY_ID, GEAR_BY_ITEM, effectiveMaxHp } from '../config/gear';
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

/**
 * 穿戴装备：武器/护甲同槽替换，饰品可并存。
 * 生命上限即时重算；提升时等量回血，降低时截断当前生命。
 */
export function equipGear(state: GameState, gearId: string): boolean {
  const gear = GEAR_BY_ID[gearId];
  if (!gear || (state.items[gear.item] ?? 0) <= 0) return false;
  const before = effectiveMaxHp(state.equipped);
  state.equipped = state.equipped.filter((id) => {
    const g = GEAR_BY_ID[id];
    if (!g || g.id === gearId) return false;
    return !(gear.slot !== 'trinket' && g.slot === gear.slot);
  });
  if (!state.equipped.includes(gearId)) state.equipped.push(gearId);
  applyMaxHpChange(state, before);
  return true;
}

/** 卸下装备（物品保留在背包） */
export function unequipGear(state: GameState, gearId: string): boolean {
  if (!state.equipped.includes(gearId)) return false;
  const before = effectiveMaxHp(state.equipped);
  state.equipped = state.equipped.filter((id) => id !== gearId);
  applyMaxHpChange(state, before);
  return true;
}

function applyMaxHpChange(state: GameState, before: number): void {
  const after = effectiveMaxHp(state.equipped);
  state.maxHp = after;
  if (after > before && state.hp > 0) state.hp = Math.min(after, state.hp + (after - before));
  else state.hp = Math.min(state.hp, after);
}

/** 读档时清洗装备列表：去掉无效 id，同槽只留一件 */
export function sanitizeEquipped(ids: readonly string[] | undefined): string[] {
  const out: string[] = [];
  const slots = new Set<string>();
  for (const id of ids ?? []) {
    const g = GEAR_BY_ID[id];
    if (!g) continue;
    if (g.slot === 'trinket') {
      if (!out.includes(id)) out.push(id);
      continue;
    }
    if (slots.has(g.slot)) continue;
    slots.add(g.slot);
    out.push(id);
  }
  return out;
}

/** 拾取装备：入背包并自动穿戴；返回装备名（首次）或 null */
export function pickupGear(state: GameState, item: ItemId): string | null {
  const gear = GEAR_BY_ITEM[item];
  if (!gear) return null;
  if (state.equipped.includes(gear.id)) return null;
  addItem(state, item, 1);
  // 武器不自动换装：避免捡到掉落物就被迫换职业，交给背包决定
  const hasWeapon = state.equipped.some((id) => GEAR_BY_ID[id]?.slot === 'weapon');
  if (gear.slot !== 'weapon' || !hasWeapon) equipGear(state, gear.id);
  return gear.name;
}

export function summarizeItems(state: GameState): string {
  const parts: string[] = [];
  const order: ItemId[] = [
    'ore_common',
    'mat_plains',
    'mat_mountain',
    'potion_hp',
    'potion_mp',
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
