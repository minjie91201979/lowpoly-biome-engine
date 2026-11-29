/** 引擎公共类型：群系 ID、碰撞体、HUD 快照 */

export type BiomeId =
  | 'plains'
  | 'mountain'
  | 'canyon'
  | 'rainforest'
  | 'ice'
  | 'volcano'
  | 'village';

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

export interface HudSnapshot {
  biomeId: BiomeId;
  biomeName: string;
  hp: number;
  maxHp: number;
  kills: number;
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
  interactConfirm: { id: string; title: string; body: string } | null;
  speechSpeaker: string | null;
  speechText: string | null;
}

export type HudListener = (snap: HudSnapshot) => void;
