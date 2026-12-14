import { DEFAULT_CAM } from '../config/biomes';
import { SKY_FX, type SkyDecorMode } from '../config/sky';
import type { QuestRuntime } from '../config/quests';
import type { ItemId } from '../config/items';
import type { EditorTool, HeightBrushMode } from '../editor/scene-document';
import { CLASS_META, defaultSkillBar, type WeaponClass } from '../config/skills';
import type { BiomeId, InteractConfirm } from '../types';

export interface GameState {
  /** 当前场景 id（内置 BiomeId 或 custom_*） */
  sceneId: string;
  /** 程序化基底群系（custom 场景指向模板） */
  biome: BiomeId;
  /** 场景绘制编辑模式 */
  editorMode: boolean;
  editorTool: EditorTool;
  editorBrushRadius: number;
  editorBrushStrength: number;
  editorBrushMode: HeightBrushMode;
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
  /** 玩家等级（1 起） */
  level: number;
  /** 当前等级的经验余量 */
  exp: number;
  /** 法力值（技能消耗） */
  mana: number;
  maxMana: number;
  /** 可用技能点（击杀累积） */
  skillPoints: number;
  /** 每击杀数进度，满 SKILL_POINT_PER_KILLS 给 1 点 */
  skillPointProgress: number;
  /** 各技能等级：0=未学习，1–5 */
  skillLevels: Record<string, number>;
  /** 每个职业独立的 4 格动作条配置（技能 id，空串=空槽） */
  skillBarByClass: Record<WeaponClass, string[]>;
  /** 技能面板开合（不写存档） */
  skillsOpen: boolean;
  /** 正在哪位职业师处授艺（非空时才能学习新技能）；不写存档 */
  masterTeaching: WeaponClass | null;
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

  /** 账户层：背包 */
  items: Partial<Record<ItemId, number>>;
  /** 已装备的装备 id 列表（唯一，来自 GEAR） */
  equipped: string[];
  /** 武器强化档位 0–3 */
  weaponTier: number;
  /** 背包面板是否展开（不写存档） */
  backpackOpen: boolean;
  /** 当前任务（可并行，多条） */
  quests: QuestRuntime[];
  /** 已完成的任务 id */
  completedQuests: string[];
  /** 是否已有存档（用于复活文案） */
  hasSave: boolean;
  /** 受击打断采集读条 */
  interruptChannel: boolean;
  /** 死亡回村切图后补短暂无敌 */
  pendingReviveBuff: boolean;
  /** 已到访群系（首达 toast） */
  visitedBiomes: BiomeId[];
  /** 首达提示，由 InteractSystem 消费 */
  pendingVisitToast: string | null;
  /** 天空装饰：贴图 / 程序化（旧） */
  skyMode: SkyDecorMode;
  /** single=传统单群系；overworld=村+平原无缝 */
  mapMode: 'single' | 'overworld';
  /** 过场锁（开船驶离/靠岸期间禁止操作） */
  cutsceneLock: boolean;
}

export function createGameState(): GameState {
  return {
    sceneId: 'overworld',
    biome: 'village',
    mapMode: 'overworld',
    editorMode: false,
    editorTool: 'height',
    editorBrushRadius: 12,
    editorBrushStrength: 0.55,
    editorBrushMode: 'raise',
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
    level: 1,
    exp: 0,
    mana: 80,
    maxMana: 80 + CLASS_META.warrior.manaBonus,
    skillPoints: 0,
    skillPointProgress: 0,
    skillLevels: {},
    skillBarByClass: {
      warrior: defaultSkillBar('warrior'),
      mage: defaultSkillBar('mage'),
      ranger: defaultSkillBar('ranger'),
    },
    skillsOpen: false,
    masterTeaching: null,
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
    items: { gear_sword_iron: 1, gear_staff_oak: 1, gear_bow_short: 1 },
    equipped: ['g_sword_iron'],
    backpackOpen: false,
    weaponTier: 0,
    quests: [],
    completedQuests: [],
    hasSave: false,
    interruptChannel: false,
    pendingReviveBuff: false,
    visitedBiomes: ['village'],
    pendingVisitToast: null,
    skyMode: SKY_FX.defaultMode,
    cutsceneLock: false,
  };
}
