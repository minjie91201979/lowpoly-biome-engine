/** 引擎公共类型：群系 ID、碰撞体、HUD 快照 */

import type { EditorTool, HeightBrushMode } from './editor/scene-document';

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

export interface HudSnapshot {
  sceneId: string;
  biomeId: BiomeId;
  biomeName: string;
  hp: number;
  maxHp: number;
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
  flashLevel: number;
  flashColor: string;
  interactHint: string | null;
  interactDetail: string | null;
  interactConfirm: InteractConfirm | null;
  speechSpeaker: string | null;
  speechText: string | null;
  weaponTier: number;
  weaponName: string;
  questLine: string | null;
  itemSummary: string;
  potions: number;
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
