/** 各群系几何常量（从旧 Demo 迁出） */

export const MT_PEAKS = [
  { x: -78, z: 92, h: 66, r: 104 },
  { x: -158, z: 26, h: 46, r: 74 },
  { x: -8, z: 168, h: 42, r: 66 },
  { x: 126, z: 74, h: 24, r: 62 },
] as const;

export const MT_ROAD = {
  cx: -78,
  cz: 92,
  r0: 132,
  r1: 15,
  turns: 2.15,
  phi0: -0.15,
  squash: 0.84,
  width: 8,
} as const;

export const MT_ROAD_TOTAL = MT_ROAD.turns * Math.PI * 2;

export const RF_FALL_Z = 26;
export const RF_FALL_H = 12;
export const RF_RIVER_HALF = 15;
export const RF_BED_DEPTH = 7;

export const VL_START_Z = 34;
export const VL_END_Z = 190;
export const VL_BED_DEPTH = 8;
export const VL_LAVA_DEPTH = 4.2;

export const ICE_SURFACE_Y = 0.6;
export const ICE_FLOOR_Y = -1.0;
export const ICE_LAKE_SPECS = [
  { x: 0, z: 96, r: 46 },
  { x: -112, z: -38, r: 23 },
  { x: 108, z: -92, r: 19 },
  { x: -78, z: 152, r: 15 },
] as const;

export const BRIDGE_DEFS = [
  { z: -55, half: 36, sag: 3.2, width: 5.2 },
  { z: 65, half: 36, sag: 3.0, width: 5.2 },
] as const;
