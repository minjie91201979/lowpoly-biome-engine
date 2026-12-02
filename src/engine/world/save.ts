/** localStorage 存档读写 */
import {
  FIRST_QUEST_CURSOR,
  SAVE_KEY,
  SAVE_SPAWN,
  SAVE_VERSION,
  type SaveData,
} from '../config/save';
import type { WeaponTier } from '../config/progression';
import type { BiomeId } from '../types';
import type { GameState } from './GameState';

export function serializeSave(state: GameState): SaveData {
  return {
    version: SAVE_VERSION,
    biome: 'village',
    spawn: { ...SAVE_SPAWN },
    hp: state.hp,
    maxHp: state.maxHp,
    gold: state.gold,
    items: { ...state.items },
    weaponTier: state.weaponTier as WeaponTier,
    quest: state.quest ? { ...state.quest } : null,
    questCursor: state.questCursor,
    visitedBiomes: [...state.visitedBiomes],
  };
}

export function applySave(state: GameState, data: SaveData): void {
  state.gold = data.gold;
  state.items = { ...data.items };
  state.weaponTier = data.weaponTier;
  state.quest = data.quest ? { ...data.quest } : null;
  state.questCursor = data.questCursor ?? FIRST_QUEST_CURSOR;
  state.hp = data.hp;
  state.maxHp = data.maxHp;
  state.pendingSpawn = { ...data.spawn };
  state.biome = 'village';
  state.sceneId = 'village';
  state.hasSave = true;
  state.visitedBiomes =
    data.visitedBiomes && data.visitedBiomes.length > 0
      ? [...data.visitedBiomes]
      : ['village'];
}

export function writeSave(state: GameState): boolean {
  try {
    const data = serializeSave(state);
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    state.hasSave = true;
    return true;
  } catch {
    return false;
  }
}

export function readSave(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData & { version: number };
    if (!data || (data.version !== 1 && data.version !== SAVE_VERSION)) return null;
    if (!data.visitedBiomes) data.visitedBiomes = ['village'];
    return data as SaveData;
  } catch {
    return null;
  }
}

export function tryLoadIntoState(state: GameState): boolean {
  const data = readSave();
  if (!data) return false;
  applySave(state, data);
  return true;
}

/** @returns 是否首次到达（需 toast） */
export function markBiomeVisited(state: GameState, biome: BiomeId): boolean {
  if (state.visitedBiomes.includes(biome)) return false;
  state.visitedBiomes.push(biome);
  return true;
}
