/** 引擎公共类型：群系 ID、碰撞体、HUD 快照 */

import type { EditorTool, HeightBrushMode } from './editor/scene-document';
import type { ItemId } from './config/items';
import type { WeaponClass } from './config/skills';

export type BiomeId =
  | 'plains'
  | 'mountain'
  | 'canyon'
  | 'rainforest'
  | 'ice'
  | 'volcano'
  | 'village'
  | 'island';

export type AnimalKind = 'quadruped' | 'lizard' | 'monkey' | 'penguin';

export interface BiomeConfig {
  name: string;
  groundLow: number;
  groundHigh: number;
  fogTint: number;
  amp: number;
  freq: number;
  tree: string;
  treeColor: number;
  trunk: number;
  treeCount: number;
  rockColor: number;
  rockCount: number;
  grassColor: number;
  grassCount: number;
  animals: Array<{ kind: AnimalKind; color: number }>;
  birds: number[];
  water: number | null;
}

export interface Collider {
  x: number;
  z: number;
  r: number;
  top: number;
}

export interface Platform {
  x: number;
  z: number;
  r: number;
  top: number;
}

export interface SkyKey {
  t: number;
  c: number;
}

export interface InteractChoice {
  id: string;
  label: string;
}

export interface InteractConfirm {
  id: string;
  title: string;
  body: string;
  /** 多选项时显示选择按钮；缺省则沿用确认/取消 */
  choices?: readonly InteractChoice[];
  /** 墓地交互目标下标 */
  graveIndex?: number;
  confirmLabel?: string;
}

/** 技能栏单项（冷却随 HUD 刷新） */
export interface HudSkill {
  id: string;
  /** 触发键码（动作条为 Digit1–Digit4） */
  key: string;
  keyLabel: string;
  name: string;
  desc: string;
  icon: string;
  cooldown: number;
  maxCooldown: number;
  manaCost: number;
  level: number;
  learned: boolean;
  /** 学习所需玩家等级 */
  levelReq: number;
  /** 首次学习所需试炼任务标题（已完成则为空串） */
  trialReq: string;
}

export interface HudInventoryItem {
  id: ItemId;
  name: string;
  count: number;
}

export interface HudSnapshot {
  sceneId: string;
  biomeId: BiomeId;
  biomeName: string;
  hp: number;
  maxHp: number;
  /** 玩家等级 */
  level: number;
  /** 当前等级经验余量 */
  exp: number;
  /** 升下一级所需经验 */
  expToNext: number;
  mana: number;
  maxMana: number;
  skillPoints: number;
  skillLevels: Record<string, number>;
  /** 当前职业的 4 格动作条配置 */
  skillBarConfig: string[];
  /** 技能面板开合 */
  skillsOpen: boolean;
  /** 正在哪位职业师处授艺（非空时可学习新技能） */
  masterTeaching: WeaponClass | null;
  kills: number;
  gold: number;
  monsterCount: number;
  animalCount: number;
  birdCount: number;
  fps: number;
  time: number;
  camHeight: number;
  light: number;
  fog: number;
  animalSpeed: number;
  birdSpeed: number;
  defeated: boolean;
  loadingBiome: boolean;
  /** 最近一次刷怪诊断（排障用，村庄为 null） */
  spawnDebug: string | null;
  flashLevel: number;
  flashColor: string;
  interactHint: string | null;
  interactDetail: string | null;
  interactConfirm: InteractConfirm | null;
  speechSpeaker: string | null;
  speechText: string | null;
  weaponTier: number;
  weaponName: string;
  /** 当前武器职业及技能 */
  weaponClass: WeaponClass;
  className: string;
  basicName: string;
  /** 当前职业完整技能列表（技能面板用） */
  skillBar: HudSkill[];
  /** 动作条 4 格（含空槽，id 为空表示未配置） */
  actionBar: (HudSkill | null)[];
  /** 背包面板开合 */
  backpackOpen: boolean;
  inventoryItems: HudInventoryItem[];
  equippedGear: string[];
  /** 已装备名称（含加成简述），用于 HUD 展示 */
  gearSummary: string;
  /** 汇总属性（词条）展示串 */
  bonusLine: string;
  /** 当前活跃 BOSS 血条（靠近领地时显示） */
  bossHud: { name: string; hp: number; maxHp: number } | null;
  questLine: string | null;
  /** 进行中的任务列表（HUD 展示用） */
  questList: { id: string; title: string; desc: string; progress: number; need: number; ready: boolean }[];
  itemSummary: string;
  potions: number;
  /** v5：蓝瓶数量 */
  manaPotions: number;
  channelProgress: number | null;
  skyMode: 'textured' | 'procedural';
  editorMode: boolean;
  editorTool: EditorTool;
  editorBrushRadius: number;
  editorBrushStrength: number;
  editorBrushMode: HeightBrushMode;
  customScenes: Array<{ id: string; name: string; baseBiome: BiomeId }>;
}

export type HudListener = (snap: HudSnapshot) => void;
