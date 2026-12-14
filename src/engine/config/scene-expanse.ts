/** 场景面积：村庄保持原尺寸，野外群系按倍率放大（单场景模式） */
import type { BiomeId } from '../types';
import { WORLD_LIMIT, WORLD_SIZE } from './world';

/**
 * 边长倍率。面积约为倍率的平方：1.4 → 约 2 倍面积。
 * village/island 保持 1：村庄是枢纽，海岛是独立关卡，避免落点/海岸错位。
 */
export const SCENE_EXPANSE: Record<BiomeId, number> = {
  village: 1,
  plains: 1.4,
  mountain: 1.45,
  canyon: 1.45,
  rainforest: 1.5,
  ice: 1.4,
  volcano: 1.5,
  island: 1,
} as const;

export function expanseOf(biome: BiomeId): number {
  return SCENE_EXPANSE[biome] ?? 1;
}

/** 单场景地形边长（overworld 走分块系统，不使用此值） */
export function sceneWorldSize(biome: BiomeId): number {
  return Math.round(WORLD_SIZE * expanseOf(biome));
}

/** 单场景可行走边界 */
export function sceneWorldLimit(biome: BiomeId): number {
  return Math.round(WORLD_LIMIT * expanseOf(biome));
}

/** 无缝大陆视野预算：适度放大，保持分块/接缝不变 */
export const OVERWORLD_VIEW = {
  viewRadius: 280,
  unloadRadius: 360,
} as const;
