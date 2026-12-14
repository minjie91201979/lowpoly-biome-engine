/** 任务运行时：多任务并行、接取条件、进度推进、交付结算 */
import {
  QUEST_DEFS,
  getQuestDef,
  type NpcRole,
  type QuestDef,
  type QuestMarker,
  type QuestRuntime,
} from '../config/quests';
import { QUEST_EXP_PER_UNIT } from '../config/levels';
import { gainExp } from '../config/levels';
import type { BiomeId } from '../types';
import { addItems } from './inventory';
import type { GameState } from './GameState';
import type { ItemId } from '../config/items';

/** 找出某个 NPC 当前「可接」的任务（头顶显示黄色 !） */
export function offerQuestsFor(state: GameState, role: NpcRole): QuestDef[] {
  const out: QuestDef[] = [];
  for (const def of Object.values(QUEST_DEFS)) {
    if (def.giver !== role) continue;
    if (state.level < def.levelReq) continue;
    if (!def.repeatable && state.completedQuests.includes(def.id)) continue;
    if (state.quests.some((q) => q.id === def.id)) continue;
    if (def.requires && !state.completedQuests.includes(def.requires)) continue;
    out.push(def);
  }
  return out;
}

/** 找出某个 NPC 当前「可交付」的任务（头顶显示绿色 ?） */
export function turnInQuestsFor(state: GameState, role: NpcRole): QuestDef[] {
  const out: QuestDef[] = [];
  for (const q of state.quests) {
    if (q.status !== 'ready_turnin') continue;
    const def = getQuestDef(q.id);
    if (!def || def.turnIn !== role) continue;
    out.push(def);
  }
  return out;
}

/**
 * 推导 NPC 头顶标记：可交付优先（?），其次可接（!）。
 * @param state 当前状态
 * @param role NPC 身份
 */
export function questMarkerForNpc(state: GameState, role: NpcRole): QuestMarker {
  if (turnInQuestsFor(state, role).length > 0) return 'turnin';
  if (offerQuestsFor(state, role).length > 0) return 'offer';
  return null;
}

/** 检查某任务当前是否可接（等级 + 前置 + 未重复） */
export function canAcceptQuest(state: GameState, def: QuestDef): boolean {
  if (state.level < def.levelReq) return false;
  if (state.quests.some((q) => q.id === def.id)) return false;
  if (!def.repeatable && state.completedQuests.includes(def.id)) return false;
  if (def.requires && !state.completedQuests.includes(def.requires)) return false;
  return true;
}

/** 接取任务 */
export function acceptQuest(state: GameState, id: string): boolean {
  const def = getQuestDef(id);
  if (!def || !canAcceptQuest(state, def)) return false;
  const runtime: QuestRuntime = { id, progress: 0, status: 'active' };
  if (def.kind === 'gather' || def.kind === 'deliver') {
    runtime.gained = 0;
    // 已有物品计入累计，接取即不亏
    if (def.item) {
      const owned = state.items[def.item] ?? 0;
      if (owned > 0) {
        runtime.gained = owned;
        runtime.progress = owned;
      }
    }
  }
  state.quests.push(runtime);
  syncQuestReady(state);
  return true;
}

/** 进度达到阈值时置为可交付 */
export function syncQuestReady(state: GameState): void {
  for (const q of state.quests) {
    if (q.status !== 'active') continue;
    const def = getQuestDef(q.id);
    if (!def) continue;
    const n = def.kind === 'gather' || def.kind === 'deliver' ? (q.gained ?? 0) : q.progress;
    if (n >= def.need) q.status = 'ready_turnin';
  }
}

/** 击杀推进所有匹配的讨伐任务 */
export function noteHuntKill(state: GameState, biome: BiomeId): void {
  for (const q of state.quests) {
    if (q.status !== 'active') continue;
    const def = getQuestDef(q.id);
    if (!def) continue;
    if (def.kind !== 'hunt' && def.kind !== 'boss') continue;
    if (def.biome && def.biome !== biome) continue;
    // BOSS 任务只认 BOSS 击杀，普通任务只认普通怪
    if (def.kind === 'boss' && biome !== def.biome) continue;
    q.progress = Math.min(def.need, q.progress + 1);
  }
  syncQuestReady(state);
}

/** BOSS 击杀：额外推进 boss 类任务 */
export function noteBossKill(state: GameState, biome: BiomeId): void {
  for (const q of state.quests) {
    if (q.status !== 'active') continue;
    const def = getQuestDef(q.id);
    if (!def || def.kind !== 'boss') continue;
    if (def.biome && def.biome !== biome) continue;
    q.progress = Math.min(def.need, q.progress + 1);
  }
  syncQuestReady(state);
}

/** 获得物品：推进 gather/deliver 任务 */
export function noteItemGained(state: GameState, id: ItemId, amount: number): void {
  if (amount <= 0) return;
  for (const q of state.quests) {
    if (q.status !== 'active') continue;
    const def = getQuestDef(q.id);
    if (!def) continue;
    if (def.kind !== 'gather' && def.kind !== 'deliver') continue;
    if (def.item !== id) continue;
    q.gained = (q.gained ?? 0) + amount;
    q.progress = q.gained;
  }
  syncQuestReady(state);
}

/**
 * 交付任务：扣物品、发奖励、记完成。
 * @returns 是否成功（失败时 message 说明原因）
 */
export function turnInQuest(
  state: GameState,
  id: string,
): { ok: boolean; message?: string; quest?: QuestDef } {
  const q = state.quests.find((x) => x.id === id);
  if (!q || q.status !== 'ready_turnin') return { ok: false, message: '还没做完' };
  const def = getQuestDef(id);
  if (!def) return { ok: false, message: '任务不存在' };

  // deliver/gather 需要扣除对应物品
  if (def.kind === 'deliver' || def.kind === 'gather') {
    if (def.item) {
      const have = state.items[def.item] ?? 0;
      if (have < def.need) return { ok: false, message: '材料不够' };
      const left = have - def.need;
      if (left <= 0) delete state.items[def.item];
      else state.items[def.item] = left;
    }
  }

  state.gold += def.rewardGold;
  if (def.rewardItems) addItems(state, def.rewardItems);
  if (def.rewardSkillPoints) state.skillPoints += def.rewardSkillPoints;

  // 奖励经验
  const expGain = def.rewardExp || def.need * QUEST_EXP_PER_UNIT;
  const res = gainExp(state.level, state.exp, expGain);
  state.level = res.level;
  state.exp = res.exp;

  q.status = 'done';
  state.quests = state.quests.filter((x) => x.id !== id);
  if (!state.completedQuests.includes(id)) state.completedQuests.push(id);
  return { ok: true, quest: def };
}
