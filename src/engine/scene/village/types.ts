/** 新手村运行时实体（挂 World） */
import type { Group, Material, Mesh, MeshStandardMaterial, Object3D } from 'three';
import type { FarmCrop } from '../../config/village';

export interface VillageFxState {
  fire: Mesh | null;
  bell: Group | null;
  bellSwing: number;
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

export interface VillagerRuntime {
  mesh: Group;
  isChief: boolean;
  isKeeper?: boolean;
  target: { x: number; z: number };
  speed: number;
  wait: number;
  phase: number;
  walk: number;
  moving: number;
  stuck?: number;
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