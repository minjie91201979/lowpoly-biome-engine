/** 存档 schema 与常量 */
import type { BiomeId } from '../types';
import type { QuestRuntime } from './quests';
import type { ItemId } from './items';
import type { WeaponTier } from './progression';

export const SAVE_KEY = 'lpbe_save_v1';
/** v2：增加 visitedBiomes；读档时兼容 v1 */
export const SAVE_VERSION = 2;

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
  weaponTier: WeaponTier;
  quest: QuestRuntime | null;
  /** 主线已完成到的下一可接任务；null 表示可接首任；'__done__' 表示主线结束 */
  questCursor: string | null;
  /** 已到访群系（首达提示） */
  visitedBiomes: BiomeId[];
}

export const FIRST_QUEST_CURSOR = 'q_hunt_plains_1';
export const QUEST_DONE_CURSOR = '__done__';
