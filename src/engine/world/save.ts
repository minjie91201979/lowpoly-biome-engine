/** localStorage 存档读写 */
import {
  SAVE_KEY,
  SAVE_SPAWN,
  SAVE_VERSION,
  type SaveData,
} from '../config/save';
import { GEAR_BY_ID, STARTER_WEAPON_ITEMS } from '../config/gear';
import {
  CLASS_META,
  defaultSkillBar,
  MAX_SKILL_LEVEL,
  SKILL_BY_ID,
  type WeaponClass,
} from '../config/skills';
import { MAX_LEVEL, baseMaxHpForLevel, baseMaxManaForLevel, clampLevelSafe } from '../config/levels';
import { QUEST_DEFS, type QuestRuntime } from '../config/quests';
import type { WeaponTier } from '../config/progression';
import type { BiomeId } from '../types';
import { sanitizeEquipped } from './inventory';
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
    equipped: [...state.equipped],
    weaponTier: state.weaponTier as WeaponTier,
    quests: state.quests.map((q) => ({ ...q })),
    completedQuests: [...state.completedQuests],
    level: state.level,
    exp: state.exp,
    visitedBiomes: [...state.visitedBiomes],
    skillPoints: state.skillPoints,
    skillPointProgress: state.skillPointProgress,
    skillLevels: { ...state.skillLevels },
    skillBarByClass: {
      warrior: [...state.skillBarByClass.warrior],
      mage: [...state.skillBarByClass.mage],
      ranger: [...state.skillBarByClass.ranger],
    },
  };
}

/** 清洗技能等级：只保留有效 id，等级 0–5 */
function sanitizeSkillLevels(raw: Record<string, number> | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, lv] of Object.entries(raw ?? {})) {
    if (!SKILL_BY_ID[id] || !Number.isFinite(lv)) continue;
    out[id] = Math.max(0, Math.min(MAX_SKILL_LEVEL, Math.floor(lv)));
  }
  // 旧档迁移：v1–v4 会自动获得战士首技能；v5 起初始无技能
  if (Object.keys(out).length === 0) out.sk_warrior_cleave = 1;
  return out;
}

/** 清洗动作条：每职业 4 格，过滤无效/未学技能 */
function sanitizeSkillBars(
  raw: Record<string, string[]> | undefined,
  levels: Record<string, number>,
): Record<WeaponClass, string[]> {
  const classes: WeaponClass[] = ['warrior', 'mage', 'ranger'];
  const out = {} as Record<WeaponClass, string[]>;
  for (const cls of classes) {
    const configured = raw?.[cls] ?? [];
    const slots = Array.from({ length: 4 }, (_, i) => configured[i] ?? '');
    const valid = slots.filter((id) => !!SKILL_BY_ID[id] && (levels[id] ?? 0) > 0);
    out[cls] = [...valid, ...Array(Math.max(0, 4 - valid.length)).fill('')].slice(0, 4);
    if (out[cls].every((id) => !id)) out[cls] = defaultSkillBar(cls).filter((id) => !id || (levels[id] ?? 0) > 0);
    while (out[cls].length < 4) out[cls].push('');
  }
  return out;
}

/** 清洗任务列表：过滤未知 id */
function sanitizeQuests(raw: QuestRuntime[] | undefined): QuestRuntime[] {
  if (!Array.isArray(raw)) return [];
  const out: QuestRuntime[] = [];
  for (const q of raw) {
    if (!q || typeof q.id !== 'string') continue;
    if (!QUEST_DEFS[q.id]) continue;
    out.push({
      id: q.id,
      progress: Math.max(0, Math.floor(q.progress ?? 0)),
      gained: q.gained,
      status: q.status === 'ready_turnin' ? 'ready_turnin' : q.status === 'done' ? 'done' : 'active',
    });
  }
  return out;
}

export function applySave(state: GameState, data: SaveData): void {
  state.gold = data.gold;
  state.items = { ...data.items };
  // v4 迁移：补齐三职业起始武器，清洗旧档装备槽
  for (const id of STARTER_WEAPON_ITEMS) {
    if ((state.items[id] ?? 0) <= 0) state.items[id] = 1;
  }
  state.equipped = sanitizeEquipped(data.equipped);
  if (!state.equipped.some((id) => GEAR_BY_ID[id]?.slot === 'weapon')) {
    state.equipped.unshift('g_sword_iron');
  }
  state.weaponTier = data.weaponTier;

  // v6 迁移：多任务并行 + 等级经验
  state.level = clampLevelSafe(data.level ?? 1);
  state.exp = Math.max(0, Math.floor(data.exp ?? 0));
  state.quests = sanitizeQuests(data.quests);
  state.completedQuests = Array.isArray(data.completedQuests)
    ? data.completedQuests.filter((id) => !!QUEST_DEFS[id])
    : [];
  // v5→v6：旧档单任务迁入进行中列表
  if (!data.quests) {
    const legacy = (data as unknown as { quest?: unknown }).quest;
    migrateLegacyQuest(state, legacy);
  }

  state.hp = data.hp;
  state.maxHp = data.maxHp;
  state.hp = Math.min(state.hp, state.maxHp);
  state.pendingSpawn = { ...data.spawn };
  state.biome = 'village';
  state.sceneId = 'village';
  state.hasSave = true;
  state.visitedBiomes =
    data.visitedBiomes && data.visitedBiomes.length > 0
      ? [...data.visitedBiomes]
      : ['village'];

  // v5 迁移：技能点/等级/动作条 + 法力按当前职业重算并回满
  state.skillLevels = sanitizeSkillLevels(data.skillLevels);
  state.skillBarByClass = sanitizeSkillBars(data.skillBarByClass, state.skillLevels);
  state.skillPoints = Math.max(0, Math.floor(data.skillPoints ?? 3));
  state.skillPointProgress = Math.max(0, Math.floor(data.skillPointProgress ?? 0));
  const cls = state.equipped
    .map((id) => GEAR_BY_ID[id])
    .find((g) => g?.weaponClass)?.weaponClass ?? 'warrior';
  state.maxMana = baseMaxManaForLevel(state.level) + CLASS_META[cls].manaBonus;
  state.mana = state.maxMana;
  state.maxHp = Math.max(state.maxHp, baseMaxHpForLevel(state.level));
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
    if (!data || data.version < 1 || data.version > SAVE_VERSION) return null;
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

/** 旧档（v5）任务模型迁移：单任务链 → 多任务列表 */
export function migrateLegacyQuest(state: GameState, legacyQuest: unknown): void {
  if (!legacyQuest || typeof legacyQuest !== 'object') return;
  const q = legacyQuest as { id?: string; progress?: number; gained?: number; status?: string };
  if (!q.id || !QUEST_DEFS[q.id]) return;
  if (state.quests.some((x) => x.id === q.id)) return;
  state.quests.push({
    id: q.id,
    progress: Math.max(0, Math.floor(q.progress ?? 0)),
    gained: q.gained,
    status: q.status === 'ready_turnin' ? 'ready_turnin' : 'active',
  });
}

/** 供外部计算最高等级 */
export { MAX_LEVEL };
