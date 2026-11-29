export const WORLD_SIZE = 420;
export const WORLD_LIMIT = 190;

/** 平原湖泊规格（floor 由 initLakeFloors 按地形预计算） */
export interface LakeSpec {
  x: number;
  z: number;
  r: number;
  floor?: number;
}

export const LAKE_SPECS: LakeSpec[] = [
  { x: 62, z: -78, r: 22 },
  { x: -58, z: 28, r: 19 },
  { x: 74, z: 96, r: 17 },
  { x: -72, z: -128, r: 21 },
  { x: 96, z: 8, r: 15 },
  { x: -95, z: 130, r: 16 },
];
