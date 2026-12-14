/** 新手村运行时实体（挂 World） */
import type { Group, Material, Mesh, MeshStandardMaterial, Object3D, Sprite } from 'three';
import type { FarmCrop } from '../../config/village';
import type { QuestMarker } from '../../config/quests';
import type { WeaponClass } from '../../config/skills';

export type VillageAssemblyPhase = 'idle' | 'gather' | 'speech' | 'dismiss';

export interface VillageAssemblyState {
  phase: VillageAssemblyPhase;
  timer: number;
  line: number;
  cooldown: number;
}

export interface VillageFxState {
  fire: Mesh | null;
  bell: Group | null;
  bellSwing: number;
  /** 敲钟余势时长，>0 时大幅摆动 */
  bellRing: number;
  smoke: SmokeStackRuntime[];
}

export interface SmokePuff {
  m: Mesh;
  off: number;
}

export interface SmokeStackRuntime {
  puffs: SmokePuff[];
  x: number;
  y: number;
  z: number;
  period: number;
  rise: number;
}

export interface FarmPlantRuntime {
  g: Group;
  kind: FarmCrop;
  head?: Mesh;
  fruit?: Mesh;
  fruits?: Mesh[];
  cob?: Mesh;
  jit: number;
}

export interface FarmPlotRuntime {
  mesh: Group;
  cx: number;
  cz: number;
  w: number;
  d: number;
  crop: FarmCrop;
  cycle: number;
  timer: number;
  plants: FarmPlantRuntime[];
  npc: Group | null;
  phase: number;
  stalkMat: MeshStandardMaterial;
  headMat: MeshStandardMaterial;
  leafMat: MeshStandardMaterial;
  fruitMat: MeshStandardMaterial;
  bushMat: MeshStandardMaterial;
  tomatoFruitMat: MeshStandardMaterial;
  cobMat: MeshStandardMaterial;
}

export interface FarmFxRuntime {
  mesh: Group;
  life: number;
  max: number;
}

export interface HorseRuntime {
  mesh: Group;
  target: { x: number; z: number };
  speed: number;
  wait: number;
  phase: number;
  walk: number;
  moving: number;
  graze: number;
}

export interface GraveRuntime {
  /** 世界坐标 */
  x: number;
  z: number;
  y: number;
  offered: boolean;
  looted: boolean;
  /** 坟头局部组，用于挂献花 / 盗洞 */
  root: Group;
}

export interface VillagerRuntime {
  mesh: Group;
  name: string;
  nameLabel: Sprite;
  labelBaseY: number;
  isChief: boolean;
  isKeeper?: boolean;
  isSmith?: boolean;
  isShop?: boolean;
  /** 职业师身份（对应任务系统 NpcRole） */
  masterRole?: 'master_warrior' | 'master_mage' | 'master_ranger';
  /** 职业师所授职业 */
  masterClass?: WeaponClass;
  /** 头顶任务标记：可接（!） / 可交付（?） */
  questMarker?: Sprite;
  /** 标记当前形态，避免每帧换贴图 */
  questMarkerState?: QuestMarker;
  homeX?: number;
  homeZ?: number;
  target: { x: number; z: number };
  speed: number;
  wait: number;
  phase: number;
  walk: number;
  moving: number;
  stuck?: number;
  assembleX?: number;
  assembleZ?: number;
  lines: readonly string[];
  /** >0 时停下面对玩家说话 */
  talkHold: number;
}

export type VillagerLegs = Object3D[];
export type VillagerArms = Object3D[];

export interface VillagerStyle {
  skin: number;
  cloth: number;
  pants: number;
  hair: number;
  hat: string;
  tool?: string;
  apron?: number;
  dress?: number;
  bulky?: number;
  small?: number;
  hunch?: number;
  pack?: number;
  belt?: number;
}

export const C_WHEAT_GREEN = { r: 0.333, g: 0.651, b: 0.224 } as const;
export const C_WHEAT_GOLD = { r: 0.851, g: 0.710, b: 0.322 } as const;
export const C_PUMP_GREEN = { r: 0.478, g: 0.627, b: 0.235 } as const;
export const C_PUMP_ORANGE = { r: 0.878, g: 0.471, b: 0.094 } as const;

export function lerpColorChannel(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function applyColorLerp(mat: Material, from: typeof C_WHEAT_GREEN, to: typeof C_WHEAT_GOLD, t: number): void {
  const m = mat as MeshStandardMaterial;
  m.color.setRGB(
    lerpColorChannel(from.r, to.r, t),
    lerpColorChannel(from.g, to.g, t),
    lerpColorChannel(from.b, to.b, t),
  );
}