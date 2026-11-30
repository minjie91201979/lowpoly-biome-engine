import { DEFAULT_CAM } from '../config/biomes';
import type { BiomeId, InteractConfirm } from '../types';

export interface GameState {
  biome: BiomeId;
  time: number;
  light: number;
  fog: number;
  animalCount: number;
  animalSpeed: number;
  birdCount: number;
  birdSpeed: number;
  camHeight: number;
  defaultCam: Record<BiomeId, number>;
  hp: number;
  maxHp: number;
  kills: number;
  gold: number;
  defeated: boolean;
  /** 群系 chunk 动态加载 / 构建中 */
  loadingBiome: boolean;
  interactHint: string | null;
  interactDetail: string | null;
  interactConfirm: InteractConfirm | null;
  speechSpeaker: string | null;
  speechText: string | null;
  /** 传送到达后的出生点，用完即清空 */
  pendingSpawn: { x: number; z: number; yaw: number; pitch: number } | null;
}

export function createGameState(): GameState {
  return {
    biome: 'plains',
    time: 12,
    light: 1,
    fog: 0.006,
    animalCount: 14,
    animalSpeed: 1,
    birdCount: 12,
    birdSpeed: 1,
    camHeight: 11,
    defaultCam: { ...DEFAULT_CAM },
    hp: 100,
    maxHp: 100,
    kills: 0,
    gold: 0,
    defeated: false,
    loadingBiome: true,
    interactHint: null,
    interactDetail: null,
    interactConfirm: null,
    speechSpeaker: null,
    speechText: null,
    pendingSpawn: null,
  };
}
