/**
 * 任务系统定义。
 *
 * 设计要点：
 * - 任务由「发布者 giver」发布，由「交付者 turnIn」结算，两者可以不同人。
 * - 任务可并行进行（state.quests 是列表），不再是单任务链。
 * - 每个任务有接入等级门槛（levelReq），与职业技能学习门槛联动。
 * - NPC 头顶标记由 questMarkerForNpc 推导：可接 → 黄色「!」，可交付 → 绿色「?」。
 */
import type { BiomeId } from '../types';
import type { ItemId } from './items';

/** 任务类型 */
export type QuestKind =
  | 'hunt' // 讨伐指定群系的普通怪
  | 'boss' // 讨伐指定群系的 BOSS
  | 'gather' // 采集指定物品
  | 'deliver'; // 交付指定物品（需先持有）

/** NPC 身份：用于把任务挂到具体 NPC 身上 */
export type NpcRole =
  | 'chief' // 村长 林正和
  | 'smith' // 铁匠 铁柱
  | 'shop' // 杂货 福贵
  | 'keeper' // 马倌 马伯
  | 'master_warrior' // 战士师傅
  | 'master_mage' // 法师师傅
  | 'master_ranger'; // 游侠师傅

/** 任务运行时状态 */
export type QuestStatus = 'active' | 'ready_turnin' | 'done';

export interface QuestDef {
  id: string;
  title: string;
  /** 任务描述，显示在对话与任务栏 */
  desc: string;
  kind: QuestKind;
  /** 发布者 NPC */
  giver: NpcRole;
  /** 交付者 NPC */
  turnIn: NpcRole;
  /** hunt/boss：目标群系 */
  biome?: BiomeId;
  /** gather/deliver：目标物品 */
  item?: ItemId;
  /** 需要的数量 */
  need: number;
  /** 接取所需等级 */
  levelReq: number;
  rewardGold: number;
  /** 奖励经验 */
  rewardExp: number;
  /** 奖励物品 */
  rewardItems?: Partial<Record<ItemId, number>>;
  /** 奖励技能点 */
  rewardSkillPoints?: number;
  /** 是否可重复接取（日常） */
  repeatable?: boolean;
  /** 前置任务：必须先完成 */
  requires?: string;
}

export interface QuestRuntime {
  id: string;
  /** hunt/boss/gather：完成计数 */
  progress: number;
  /** gather/deliver：累计获得量 */
  gained?: number;
  status: QuestStatus;
}

/** NPC 头顶标记类型 */
export type QuestMarker = 'offer' | 'turnin' | null;

export const QUEST_DEFS: Record<string, QuestDef> = {
  // ——— 主线：村长 ———
  q_hunt_plains_1: {
    id: 'q_hunt_plains_1',
    title: '清剿草原野兽',
    desc: '村外的草狼惊了牲口。去平原上打 5 只，回来向林正和报信。',
    kind: 'hunt',
    giver: 'chief',
    turnIn: 'chief',
    biome: 'plains',
    need: 5,
    levelReq: 1,
    rewardGold: 30,
    rewardExp: 20,
    rewardItems: { mat_plains: 2 },
  },
  q_gather_wheat_1: {
    id: 'q_gather_wheat_1',
    title: '补齐口粮',
    desc: '村里的存粮不够过冬。采 4 份草甸纤维交给林正和。',
    kind: 'gather',
    giver: 'chief',
    turnIn: 'chief',
    item: 'mat_plains',
    need: 4,
    levelReq: 1,
    rewardGold: 24,
    rewardExp: 16,
    rewardItems: { potion_hp: 2 },
  },
  q_hunt_mountain_1: {
    id: 'q_hunt_mountain_1',
    title: '雪线上的麻烦',
    desc: '北边雪山的冰爪兽逼近村子。猎 6 只回来，村长有话说。',
    kind: 'hunt',
    giver: 'chief',
    turnIn: 'chief',
    biome: 'mountain',
    need: 6,
    levelReq: 3,
    rewardGold: 55,
    rewardExp: 45,
    rewardItems: { mat_mountain: 3 },
  },
  q_boss_plains_1: {
    id: 'q_boss_plains_1',
    title: '原野巨角兽',
    desc: '平原深处那头巨角兽毁了半片麦田。击倒它，带它的角回来。',
    kind: 'boss',
    giver: 'chief',
    turnIn: 'chief',
    biome: 'plains',
    need: 1,
    levelReq: 5,
    rewardGold: 120,
    rewardExp: 120,
    rewardItems: { mat_plains: 4 },
    rewardSkillPoints: 1,
    requires: 'q_hunt_mountain_1',
  },

  // ——— 铁匠 ———
  q_ore_intro: {
    id: 'q_ore_intro',
    title: '铁匠的炉子',
    desc: '铁柱的炉子熄了火。挖 4 块粗铁矿送去，帮他把炉子重新烧起来。',
    kind: 'gather',
    giver: 'smith',
    turnIn: 'smith',
    item: 'ore_common',
    need: 4,
    levelReq: 1,
    rewardGold: 20,
    rewardExp: 18,
    rewardItems: { potion_hp: 1 },
  },
  q_ore_heavy: {
    id: 'q_ore_heavy',
    title: '一炉好钢',
    desc: '铁柱要开一炉好钢，需要 8 块粗铁矿。这次他给的价钱更高。',
    kind: 'gather',
    giver: 'smith',
    turnIn: 'smith',
    item: 'ore_common',
    need: 8,
    levelReq: 4,
    rewardGold: 60,
    rewardExp: 50,
    rewardItems: { ore_common: 2 },
    rewardSkillPoints: 1,
  },

  // ——— 杂货 ———
  q_gather_herb_1: {
    id: 'q_gather_herb_1',
    title: '进药的材料',
    desc: '福贵的药柜空了。带 3 份草甸纤维回来，他给你配一包回血药。',
    kind: 'gather',
    giver: 'shop',
    turnIn: 'shop',
    item: 'mat_plains',
    need: 3,
    levelReq: 1,
    rewardGold: 18,
    rewardExp: 14,
    rewardItems: { potion_hp: 2, potion_mp: 1 },
  },

  // ——— 马倌 ———
  q_gather_hay_1: {
    id: 'q_gather_hay_1',
    title: '马匹的口粮',
    desc: '马伯的草料不够过冬。采 5 份草甸纤维回来。',
    kind: 'gather',
    giver: 'keeper',
    turnIn: 'keeper',
    item: 'mat_plains',
    need: 5,
    levelReq: 2,
    rewardGold: 32,
    rewardExp: 26,
    rewardItems: { potion_hp: 1 },
  },

  // ——— 职业师试炼 ———
  q_trial_warrior_1: {
    id: 'q_trial_warrior_1',
    title: '战士试炼·草原悍匪',
    desc: '铁牛要看你的手艺。猎 6 只平原野兽，他才会教你真正的招式。',
    kind: 'hunt',
    giver: 'master_warrior',
    turnIn: 'master_warrior',
    biome: 'plains',
    need: 6,
    levelReq: 2,
    rewardGold: 40,
    rewardExp: 40,
    rewardSkillPoints: 1,
  },
  q_trial_mage_1: {
    id: 'q_trial_mage_1',
    title: '法师试炼·霜纹雪怪',
    desc: '白芷要你独自面对雪山。猎 4 只雪山野兽，证明你够格学法术。',
    kind: 'hunt',
    giver: 'master_mage',
    turnIn: 'master_mage',
    biome: 'mountain',
    need: 4,
    levelReq: 2,
    rewardGold: 40,
    rewardExp: 40,
    rewardSkillPoints: 1,
  },
  q_trial_ranger_1: {
    id: 'q_trial_ranger_1',
    title: '游侠试炼·峡谷沙蜥',
    desc: '青翎要看看你的箭准不准。猎 5 只峡谷蜥蜴，她才肯传你弓法。',
    kind: 'hunt',
    giver: 'master_ranger',
    turnIn: 'master_ranger',
    biome: 'canyon',
    need: 5,
    levelReq: 2,
    rewardGold: 40,
    rewardExp: 40,
    rewardSkillPoints: 1,
  },

  // ——— 日常：可重复 ———
  q_daily_hunt_plains: {
    id: 'q_daily_hunt_plains',
    title: '日常·草原巡猎',
    desc: '林正和随时都在清点野兽。今天也猎 5 只草原野兽吧。',
    kind: 'hunt',
    giver: 'chief',
    turnIn: 'chief',
    biome: 'plains',
    need: 5,
    levelReq: 1,
    rewardGold: 22,
    rewardExp: 18,
    repeatable: true,
  },
  q_daily_gather_plains: {
    id: 'q_daily_gather_plains',
    title: '日常·割草备料',
    desc: '福贵等着收草甸纤维。采 4 份来换药。',
    kind: 'gather',
    giver: 'shop',
    turnIn: 'shop',
    item: 'mat_plains',
    need: 4,
    levelReq: 1,
    rewardGold: 20,
    rewardExp: 16,
    rewardItems: { potion_hp: 1 },
    repeatable: true,
  },
};

/** 首个可接任务 */
export const FIRST_QUEST_ID = 'q_hunt_plains_1';

/** 玩家等级 1 起，村庄教学任务 */
export const QUEST_LIST_ORDER: readonly string[] = Object.keys(QUEST_DEFS);

export function getQuestDef(id: string): QuestDef | undefined {
  return QUEST_DEFS[id];
}

export function questsOfRole(role: NpcRole): readonly QuestDef[] {
  return Object.values(QUEST_DEFS).filter((q) => q.giver === role);
}

/** 任务在 HUD 的一行展示 */
export function questHudLine(quests: readonly QuestRuntime[] | null): string | null {
  if (!quests || quests.length === 0) return null;
  const parts: string[] = [];
  for (const q of quests) {
    const def = QUEST_DEFS[q.id];
    if (!def) continue;
    const n = def.kind === 'gather' || def.kind === 'deliver' ? (q.gained ?? q.progress) : q.progress;
    const cnt = `${Math.min(n, def.need)}/${def.need}`;
    parts.push(
      q.status === 'ready_turnin'
        ? `${def.title}（可交付 · ${def.turnIn}）`
        : `${def.title} ${cnt}`,
    );
  }
  return parts.length ? parts.join(' ｜ ') : null;
}
