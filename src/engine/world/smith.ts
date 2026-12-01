/** 铁匠强化：扣资源升档 */
import { getWeaponDef, nextWeaponTier } from '../config/progression';
import { applyMatPlan, planConsumeAnyMats } from './inventory';
import { consumeItem } from './inventory';
import type { GameState } from './GameState';

export function canUpgradeWeapon(state: GameState): { ok: true } | { ok: false; reason: string } {
  const next = nextWeaponTier(state.weaponTier);
  if (!next?.cost) return { ok: false, reason: 'max' };
  const c = next.cost;
  if (state.gold < c.gold) return { ok: false, reason: 'gold' };
  if ((state.items.ore_common ?? 0) < c.ore) return { ok: false, reason: 'ore' };
  const plan = planConsumeAnyMats(state, c.anyMat, c.distinctMats);
  if (!plan) return { ok: false, reason: 'mat' };
  return { ok: true };
}

export function upgradeWeapon(state: GameState): boolean {
  const next = nextWeaponTier(state.weaponTier);
  if (!next?.cost) return false;
  const c = next.cost;
  const plan = planConsumeAnyMats(state, c.anyMat, c.distinctMats);
  if (!plan) return false;
  if (state.gold < c.gold) return false;
  if ((state.items.ore_common ?? 0) < c.ore) return false;

  state.gold -= c.gold;
  consumeItem(state, 'ore_common', c.ore);
  applyMatPlan(state, plan);
  state.weaponTier = next.tier;
  return true;
}

export function upgradePreviewBody(state: GameState): string {
  const next = nextWeaponTier(state.weaponTier);
  if (!next?.cost) return '这刃已经到头了。';
  const c = next.cost;
  const cur = getWeaponDef(state.weaponTier);
  return `下一档「${next.name}」：伤 ${next.damage[0]}-${next.damage[1]}（现 ${cur.damage[0]}-${cur.damage[1]}）。要 ${c.gold} 金、粗铁 ${c.ore}、野地料子 ${c.anyMat}${c.distinctMats > 0 ? `（至少 ${c.distinctMats} 种）` : ''}。打不打？`;
}
