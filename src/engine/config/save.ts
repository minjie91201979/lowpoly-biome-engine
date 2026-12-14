/** 存档 schema 与常量 */
import type { BiomeId } from '../types';
import type { QuestRuntime } from './quests';
import type { ItemId } from './items';
import type { WeaponTier } from './progression';

export const SAVE_KEY = 'lpbe_save_v1';
/** v6：多任务并行 + 等级经验；读档时兼容 v1–v5 */
export const SAVE_VERSION = 6;

/** 水井旁存档/复活点 */
export const SAVE_SPAWN = {
  x: 12,
  z: 16,
  yaw: Math.PI,
  pitch: 0,
} as const;

export interface SaveData {
  version: number;
  biome: BiomeId;
  spawn: { x: number; z: number; yaw: number; pitch: number };
  hp: number;
  maxHp: number;
  gold: number;
  items: Partial<Record<ItemId, number>>;
  /** v3：已装备的装备 id */
  equipped?: string[];
  weaponTier: WeaponTier;
  /** v6：进行中的任务（多条并行） */
  quests?: QuestRuntime[];
  /** v6：已完成任务 id */
  completedQuests?: string[];
  /** v6：玩家等级 */
  level?: number;
  /** v6：当前等级经验余量 */
  exp?: number;
  /** 已到访群系（首达提示） */
  visitedBiomes: BiomeId[];
  /** v5：技能点/等级/动作条（可选以兼容旧档） */
  skillPoints?: number;
  skillPointProgress?: number;
  skillLevels?: Record<string, number>;
  skillBarByClass?: Record<string, string[]>;
}

export const FIRST_QUEST_CURSOR = 'q_hunt_plains_1';
export const QUEST_DONE_CURSOR = '__done__';
