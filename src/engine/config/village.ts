/** 新手村分区布局（从旧 Demo 迁出） */

export interface VillagePad {
  x: number;
  z: number;
  r: number;
  y: number;
}

export interface FarmBounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface FarmRect extends FarmBounds {
  y: number;
}

export type FarmCrop = 'wheat' | 'pumpkin' | 'tomato' | 'corn';

export interface FarmPlotSpec extends FarmBounds {
  crop: FarmCrop;
  cycle: number;
}

export interface StableBarnSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** 中央广场（大树 + 大钟）台地 */
export const VILLAGE_SQUARE: VillagePad = { x: 0, z: 0, r: 26, y: 1.2 };

/** 各建筑 / 功能区圆形台地 */
export const VILLAGE_FLAT: readonly VillagePad[] = [
  { x: 0, z: 0, r: 27, y: 1.2 },
  { x: -78, z: -84, r: 17, y: 2.0 },
  { x: 82, z: -86, r: 17, y: 2.4 },
  { x: -86, z: -6, r: 15, y: 1.5 },
  { x: 96, z: 8, r: 15, y: 1.4 },
  { x: -80, z: 92, r: 16, y: 1.8 },
  { x: 0, z: 104, r: 16, y: 1.6 },
  { x: 92, z: 96, r: 24, y: 2.2 },
] as const;

/** 折线段路网 [x1, z1, x2, z2]，广场为枢纽 */
export const VILLAGE_PATHS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-78, -84, 0, 0],
  [82, -86, 0, 0],
  [-86, -6, 0, 0],
  [96, 8, 0, 0],
  [-80, 92, 0, 0],
  [0, 104, 0, 0],
  [0, 104, 92, 96],
  [-80, 92, 0, 104],
  [-78, -84, -86, -6],
  [82, -86, 96, 8],
  [0, 126, 0, 104],
] as const;

export const FARM_REGION: FarmRect = { x0: 22, x1: 78, z0: 24, z1: 70, y: 1.8 };

export const FARM_PLOTS: readonly FarmPlotSpec[] = [
  { x0: 22, x1: 47, z0: 24, z1: 44, crop: 'wheat', cycle: 18 },
  { x0: 53, x1: 78, z0: 24, z1: 44, crop: 'pumpkin', cycle: 26 },
  { x0: 22, x1: 47, z0: 50, z1: 70, crop: 'tomato', cycle: 22 },
  { x0: 53, x1: 78, z0: 50, z1: 70, crop: 'corn', cycle: 30 },
] as const;

export const STABLE_REGION: FarmRect = { x0: -110, x1: -82, z0: 14, z1: 42, y: 1.6 };

export const STABLE_BARN: StableBarnSpec = { x: -96, z: 20, w: 24, d: 10, h: 4.4 };

export const STABLE_PADDOCK: FarmBounds = {
  x0: -107,
  x1: -85,
  z0: 26,
  z1: 40,
};