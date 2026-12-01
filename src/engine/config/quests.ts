/** P0 主线任务定义 */
import type { BiomeId } from '../types';
import type { ItemId } from './items';

export type QuestKind = 'hunt' | 'ore';

export type QuestStatus = 'active' | 'ready_turnin' | 'done';

export interface QuestDef {
  id: string;
  title: string;
  kind: QuestKind;
  biome?: BiomeId;
  need: number;
  /** 交付对象：chief | smith */
  turnIn: 'chief' | 'smith';
  rewardGold: number;
  rewardItems?: Partial<Record<ItemId, number>>;
  /** 完成后解锁的下一任务 id */
  nextId: string | null;
}

export interface QuestRuntime {
  id: string;
  progress: number;
  status: QuestStatus;
  /** ore 任务：累计获得量（含掉落/挖矿） */
  gained?: number;
}

export const QUEST_DEFS: Record<string, QuestDef> = {
  q_hunt_plains_1: {
    id: 'q_hunt_plains_1',
    title: '平原清兽',
    kind: 'hunt',
    biome: 'plains',
    need: 5,
    turnIn: 'chief',
    rewardGold: 25,
    rewardItems: { mat_plains: 2 },
    nextId: 'q_ore_intro',
  },
  q_ore_intro: {
    id: 'q_ore_intro',
    title: '给铁柱送粗铁',
    kind: 'ore',
    need: 4,
    turnIn: 'smith',
    rewardGold: 15,
    nextId: 'q_hunt_mountain_1',
  },
  q_hunt_mountain_1: {
    id: 'q_hunt_mountain_1',
    title: '雪山清兽',
    kind: 'hunt',
    biome: 'mountain',
    need: 6,
    turnIn: 'chief',
    rewardGold: 40,
    rewardItems: { mat_mountain: 3 },
    nextId: null,
  },
  /** 主线完成后的重复讨伐（奖励约 ×0.6，待验证） */
  q_hunt_plains_r: {
    id: 'q_hunt_plains_r',
    title: '平原再清',
    kind: 'hunt',
    biome: 'plains',
    need: 5,
    turnIn: 'chief',
    rewardGold: 15,
    rewardItems: { mat_plains: 1 },
    nextId: null,
  },
  q_hunt_mountain_r: {
    id: 'q_hunt_mountain_r',
    title: '雪山再清',
    kind: 'hunt',
    biome: 'mountain',
    need: 6,
    turnIn: 'chief',
    rewardGold: 24,
    rewardItems: { mat_mountain: 2 },
    nextId: null,
  },
};

export const FIRST_QUEST_ID = 'q_hunt_plains_1';

export function getQuestDef(id: string): QuestDef | undefined {
  return QUEST_DEFS[id];
}

export function questHudLine(q: QuestRuntime | null): string | null {
  if (!q || q.status === 'done') return null;
  const def = QUEST_DEFS[q.id];
  if (!def) return null;
  const n = def.kind === 'ore' ? (q.gained ?? q.progress) : q.progress;
  if (q.status === 'ready_turnin') {
    return def.turnIn === 'smith' ? `${def.title} 可交付 · 找铁柱` : `${def.title} 可交付 · 找林正和`;
  }
  return `${def.title} ${Math.min(n, def.need)}/${def.need}`;
}
