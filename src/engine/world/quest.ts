/** 任务进度：账户层；击杀/获物由外部调用 */
import {
  FIRST_QUEST_ID,
  getQuestDef,
  type QuestRuntime,
} from '../config/quests';
import { QUEST_DONE_CURSOR } from '../config/save';
import type { BiomeId } from '../types';
import { addItems } from './inventory';
import type { GameState } from './GameState';
import type { ItemId } from '../config/items';

export function syncQuestReady(state: GameState): void {
  const q = state.quest;
  if (!q || q.status !== 'active') return;
  const def = getQuestDef(q.id);
  if (!def) return;
  const n = def.kind === 'ore' ? (q.gained ?? 0) : q.progress;
  if (n >= def.need) q.status = 'ready_turnin';
}

export function noteHuntKill(state: GameState, biome: BiomeId): void {
  const q = state.quest;
  if (!q || q.status !== 'active') return;
  const def = getQuestDef(q.id);
  if (!def || def.kind !== 'hunt') return;
  if (def.biome && def.biome !== biome) return;
  q.progress = Math.min(def.need, q.progress + 1);
  syncQuestReady(state);
}

export function noteItemGained(state: GameState, id: ItemId, amount: number): void {
  if (amount <= 0) return;
  const q = state.quest;
  if (!q || q.status !== 'active') return;
  const def = getQuestDef(q.id);
  if (!def || def.kind !== 'ore') return;
  if (id !== 'ore_common') return;
  q.gained = (q.gained ?? 0) + amount;
  q.progress = q.gained;
  syncQuestReady(state);
}

export function canOfferQuest(state: GameState): string | null {
  if (state.quest && state.quest.status !== 'done') return null;
  if (state.questCursor === QUEST_DONE_CURSOR) return null;
  return state.questCursor ?? FIRST_QUEST_ID;
}

export function acceptQuest(state: GameState, id: string): boolean {
  if (state.quest && state.quest.status !== 'done') return false;
  const def = getQuestDef(id);
  if (!def) return false;
  const runtime: QuestRuntime = {
    id,
    progress: 0,
    status: 'active',
  };
  if (def.kind === 'ore') {
    runtime.gained = 0;
    // 已有粗铁也计入累计：从当前持有开始算「获得」不便，按文档累计；接取时把已有量算入更友好
    const owned = state.items.ore_common ?? 0;
    if (owned > 0) {
      runtime.gained = owned;
      runtime.progress = owned;
    }
  }
  state.quest = runtime;
  syncQuestReady(state);
  return true;
}

export function turnInQuest(state: GameState): { ok: boolean; nextId: string | null; message?: string } {
  const q = state.quest;
  if (!q || q.status !== 'ready_turnin') return { ok: false, nextId: null };
  const def = getQuestDef(q.id);
  if (!def) return { ok: false, nextId: null };

  if (def.kind === 'ore') {
    const need = def.need;
    const have = state.items.ore_common ?? 0;
    if (have < need) return { ok: false, nextId: null, message: '粗铁不够' };
    state.items.ore_common = have - need;
    if (state.items.ore_common <= 0) delete state.items.ore_common;
  }

  state.gold += def.rewardGold;
  if (def.rewardItems) addItems(state, def.rewardItems);

  q.status = 'done';
  const nextId = def.nextId;
  state.questCursor = nextId ?? QUEST_DONE_CURSOR;
  state.quest = null;
  return { ok: true, nextId };
}
