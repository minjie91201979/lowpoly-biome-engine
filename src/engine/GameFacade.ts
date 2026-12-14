import { BIOMES } from './config/biomes';
import { COMBAT } from './config/combat';
import { getWeaponDef } from './config/progression';
import { getQuestDef, questHudLine } from './config/quests';
import { expToNext } from './config/levels';
import {
  computeGearBonuses,
  summarizeBonuses,
  weaponClassOf,
} from './config/gear';
import {
  ACTION_BAR_SLOTS,
  CLASS_META,
  MAX_SKILL_LEVEL,
  SKILL_BY_ID,
  skillCooldown,
  skillIcon,
  skillManaCost,
  skillsOf,
  type SkillDef,
  type WeaponClass,
} from './config/skills';
import { SHOP } from './config/shop';
import { ITEMS, type ItemId } from './config/items';
import { summarizeGear } from './config/gear';
import { consumeItem, equipGear, unequipGear } from './world/inventory';
import type { EditorTool, HeightBrushMode } from './editor/scene-document';
import {
  createCustomScene,
  deleteCustomScene,
  exportActiveDocJson,
  importSceneDocJson,
  listCustomSceneDocs,
  resetActiveOverlays,
} from './editor/store';
import type { SceneManager } from './scene/SceneManager';
import { respawnAnimals } from './scene/spawn/animals';
import { respawnBirds } from './scene/spawn/birds';
import type { CombatSystem } from './systems/CombatSystem';
import type { EditorSystem } from './systems/EditorSystem';
import type { InteractSystem } from './systems/InteractSystem';
import type { PortalSystem } from './systems/PortalSystem';
import type { BiomeId, HudListener, HudSnapshot } from './types';
import { summarizeItems } from './world/inventory';
import type { GameState } from './world/GameState';
import type { World } from './world/World';

type SceneLoader = (id: string) => void;

/** UI ↔ Engine 唯一通道：命令写入 + HUD 只读订阅 */
export class GameFacade {
  private listeners = new Set<HudListener>();
  private loadSceneInternal: SceneLoader | null = null;
  private combat: CombatSystem | null = null;
  private interact: InteractSystem | null = null;
  private portal: PortalSystem | null = null;
  private editor: EditorSystem | null = null;
  private state: GameState;
  private world: World;

  constructor(state: GameState, world: World) {
    this.state = state;
    this.world = world;
  }

  bindSceneManager(sm: SceneManager): void {
    this.loadSceneInternal = (id) => {
      if (this.state.loadingBiome) return;
      this.state.loadingBiome = true;
      this.emitHud();
      void sm.setScene(id).then(() => {
        this.state.loadingBiome = false;
        this.portal?.onBiomeReady();
        this.emitHud();
      });
    };
  }

  bindCombat(combat: CombatSystem): void {
    this.combat = combat;
  }

  bindInteract(interact: InteractSystem): void {
    this.interact = interact;
  }

  bindPortal(portal: PortalSystem): void {
    this.portal = portal;
  }

  bindEditor(editor: EditorSystem): void {
    this.editor = editor;
  }

  setBiome(id: BiomeId): void {
    // 村/平原统一进无缝大陆（SceneManager 内处理 focus / 首次加载）
    this.loadSceneInternal?.(id);
  }

  setScene(id: string): void {
    this.loadSceneInternal?.(id);
  }

  setEditorMode(on: boolean): void {
    this.state.editorMode = on;
    if (this.editor) {
      this.editor.tool = this.state.editorTool;
      this.editor.brushRadius = this.state.editorBrushRadius;
      this.editor.brushStrength = this.state.editorBrushStrength;
      this.editor.brushMode = this.state.editorBrushMode;
    }
    this.emitHud();
  }

  setEditorTool(tool: EditorTool): void {
    this.state.editorTool = tool;
    if (this.editor) this.editor.tool = tool;
    this.emitHud();
  }

  setEditorBrush(
    partial: Partial<{
      radius: number;
      strength: number;
      mode: HeightBrushMode;
    }>,
  ): void {
    if (partial.radius !== undefined) {
      this.state.editorBrushRadius = partial.radius;
      if (this.editor) this.editor.brushRadius = partial.radius;
    }
    if (partial.strength !== undefined) {
      this.state.editorBrushStrength = partial.strength;
      if (this.editor) this.editor.brushStrength = partial.strength;
    }
    if (partial.mode !== undefined) {
      this.state.editorBrushMode = partial.mode;
      if (this.editor) this.editor.brushMode = partial.mode;
    }
    this.emitHud();
  }

  newRiverStroke(): void {
    this.editor?.newRiverStroke();
  }

  createCustomScene(name: string, baseBiome: BiomeId): void {
    const doc = createCustomScene(name, baseBiome);
    this.setScene(doc.id);
  }

  deleteCustomScene(id: string): void {
    if (!deleteCustomScene(id)) return;
    if (this.state.sceneId === id) this.setBiome('plains');
    else this.emitHud();
  }

  exportSceneDoc(): string | null {
    return exportActiveDocJson();
  }

  importSceneDoc(text: string): boolean {
    const doc = importSceneDocJson(text);
    if (!doc) return false;
    this.setScene(doc.id);
    return true;
  }

  resetSceneOverlays(): void {
    resetActiveOverlays();
    this.editor?.queueTerrainRefresh();
    this.editor?.syncTrees(this.world);
    this.emitHud();
  }

  setParam<K extends keyof GameState>(key: K, value: GameState[K]): void {
    this.state[key] = value;
    if (key === 'animalCount') respawnAnimals(this.world, this.state);
    if (key === 'birdCount') respawnBirds(this.world, this.state);
    this.emitHud();
  }

  toggleBackpack(): void {
    this.state.backpackOpen = !this.state.backpackOpen;
    this.emitHud();
  }

  equipGearById(gearId: string): void {
    if (equipGear(this.state, gearId)) this.emitHud();
  }

  unequipGearById(gearId: string): void {
    if (unequipGear(this.state, gearId)) this.emitHud();
  }

  usePotion(kind: 'hp' | 'mp' = 'hp'): void {
    const s = this.state;
    if (s.hp <= 0) return;
    if (kind === 'hp') {
      if (s.hp >= s.maxHp || (s.items.potion_hp ?? 0) <= 0) return;
      consumeItem(s, 'potion_hp', 1);
      s.hp = Math.min(s.maxHp, s.hp + SHOP.potionHeal);
    } else {
      if (s.mana >= s.maxMana || (s.items.potion_mp ?? 0) <= 0) return;
      consumeItem(s, 'potion_mp', 1);
      s.mana = Math.min(s.maxMana, s.mana + SHOP.manaPotionHeal);
    }
    this.emitHud();
  }

  toggleSkills(): void {
    this.state.skillsOpen = !this.state.skillsOpen;
    if (this.state.skillsOpen) this.state.backpackOpen = false;
    // 用 T 键打开时视为「自学」，不能学习新技能，只能升级与专配
    if (this.state.skillsOpen) this.state.masterTeaching = null;
    this.emitHud();
  }

  /** 在职业师处打开技能面板：允许学习/升级该职业技能 */
  openMasterTeaching(cls: WeaponClass): void {
    this.state.masterTeaching = cls;
    this.state.skillsOpen = true;
    this.state.backpackOpen = false;
    this.emitHud();
  }

  /** 关闭技能面板时清除授艺上下文 */
  closeSkills(): void {
    this.state.skillsOpen = false;
    this.state.masterTeaching = null;
    this.emitHud();
  }

  /**
 * 学习/升级技能。
 * 规则：
 * - 首次学习（等级 0→1）必须在对应职业师处（state.masterTeaching 匹配），且玩家等级达标。
 * - 升级（≥1→+1）同样需在职业师处，且等级达标。
 * - 消耗 1 技能点。
 */
learnSkill(skillId: string): boolean {
    const s = this.state;
    const skill = SKILL_BY_ID[skillId];
    if (!skill || s.skillPoints <= 0) return false;
    // 必须在职业师处，且教授的正是当前技能所属职业
    if (s.masterTeaching !== this.skillClassOf(skillId)) return false;
    // 等级门槛
    if (s.level < (skill.levelReq ?? 1)) return false;
    const lv = s.skillLevels[skillId] ?? 0;
    if (lv >= MAX_SKILL_LEVEL) return false;
    // 首次学习需先通过对应试炼
    if (lv === 0 && skill.trialReq && !s.completedQuests.includes(skill.trialReq)) return false;
    s.skillLevels[skillId] = lv + 1;
    s.skillPoints -= 1;
    // 首次学会时自动放入动作条第一个空槽
    if (lv === 0) {
      const bar = s.skillBarByClass[this.currentClass()];
      const slot = bar.indexOf('');
      if (slot >= 0) bar[slot] = skillId;
    }
    this.emitHud();
    return true;
  }

  /** 技能所属职业 */
  private skillClassOf(skillId: string): WeaponClass | null {
    for (const cls of ['warrior', 'mage', 'ranger'] as WeaponClass[]) {
      if (skillsOf(cls).some((x) => x.id === skillId)) return cls;
    }
    return null;
  }

  /** 将技能专配到当前职业动作条的指定槽位 */
  assignSkill(slot: number, skillId: string): void {
    const s = this.state;
    if (slot < 0 || slot >= ACTION_BAR_SLOTS) return;
    const skill = SKILL_BY_ID[skillId];
    const cls = this.currentClass();
    // 只允许专配本职业技能，且必须已学习
    if (!skill || !skillsOf(cls).some((x) => x.id === skill.id) || (s.skillLevels[skillId] ?? 0) <= 0)
      return;
    const bar = s.skillBarByClass[cls];
    const prevSlot = bar.indexOf(skillId);
    if (prevSlot >= 0 && prevSlot !== slot) bar[prevSlot] = '';
    bar[slot] = skillId;
    this.emitHud();
  }

  /** 清空动作条槽位 */
  clearSkillSlot(slot: number): void {
    const s = this.state;
    if (slot < 0 || slot >= ACTION_BAR_SLOTS) return;
    s.skillBarByClass[this.currentClass()][slot] = '';
    this.emitHud();
  }

  /** UI 点击动作条施放技能（走战斗系统同一入口） */
  castActionSlot(slot: number): void {
    this.combat?.castSlot(this.state, slot);
    this.emitHud();
  }

  private currentClass() {
    return weaponClassOf(this.state.equipped);
  }

  confirmInteract(): void {
    const c = this.state.interactConfirm;
    if (!c) return;
    this.interact?.resolveChoice(c.choices?.[0]?.id ?? 'confirm', this.world, this.state);
    this.emitHud();
  }

  chooseInteract(choiceId: string): void {
    if (!this.state.interactConfirm) return;
    this.interact?.resolveChoice(choiceId, this.world, this.state);
    this.emitHud();
  }

  cancelInteract(): void {
    if (!this.state.interactConfirm) return;
    this.state.interactConfirm = null;
    this.emitHud();
  }

  getState(): Readonly<GameState> {
    return this.state;
  }

  subscribeHud(cb: HudListener): () => void {
    this.listeners.add(cb);
    cb(this.snapshot());
    return () => {
      this.listeners.delete(cb);
    };
  }

  emitHud(): void {
    const snap = this.snapshot();
    for (const cb of this.listeners) cb(snap);
  }

  private snapshot(): HudSnapshot {
    const weapon = getWeaponDef(this.state.weaponTier);
    const cls = weaponClassOf(this.state.equipped);
    const cooldowns = this.combat?.getSkillCooldowns() ?? {};
    const bonusSpeed = computeGearBonuses(this.state.equipped).attackSpeed;
    const speedFactor = 1 + bonusSpeed + (this.combat?.buffAttackSpeed() ?? 0);
    const levelOf = (id: string): number => this.state.skillLevels[id] ?? 0;
    const toHud = (skill: SkillDef, key: string, keyLabel: string) => {
      const lv = levelOf(skill.id);
      return {
        id: skill.id,
        key,
        keyLabel,
        name: skill.name,
        desc: skill.desc,
        icon: skillIcon(skill),
        cooldown: cooldowns[skill.id] ?? 0,
        maxCooldown: skillCooldown(skill, Math.max(1, lv)) / speedFactor,
        manaCost: skillManaCost(skill, Math.max(1, lv)),
        level: lv,
        learned: lv > 0,
        levelReq: skill.levelReq ?? 1,
        trialReq:
          skill.trialReq && !this.state.completedQuests.includes(skill.trialReq)
            ? (getQuestDef(skill.trialReq)?.title ?? skill.trialReq)
            : '',
      };
    };
    const docName =
      listCustomSceneDocs().find((d) => d.id === this.state.sceneId)?.name ??
      BIOMES[this.state.biome].name;
    const isOverworld = this.state.sceneId === 'overworld';
    const isCustom = this.state.sceneId !== this.state.biome && !isOverworld;
    return {
      sceneId: this.state.sceneId,
      biomeId: this.state.biome,
      biomeName: isOverworld
        ? BIOMES[this.state.biome].name
        : isCustom
          ? docName
          : BIOMES[this.state.biome].name,
      hp: this.state.hp,
      maxHp: this.state.maxHp || COMBAT.playerHP,
      level: this.state.level,
      exp: this.state.exp,
      expToNext: expToNext(this.state.level),
      mana: this.state.mana,
      maxMana: this.state.maxMana,
      skillPoints: this.state.skillPoints,
      skillLevels: { ...this.state.skillLevels },
      skillBarConfig: [...this.state.skillBarByClass[cls]],
      skillsOpen: this.state.skillsOpen,
      masterTeaching: this.state.masterTeaching,
      kills: this.state.kills,
      gold: this.state.gold,
      monsterCount: this.world.monsterCount,
      animalCount: this.state.animalCount,
      birdCount: this.state.birdCount,
      fps: this.world.fps,
      time: this.state.time,
      camHeight: this.state.camHeight,
      light: this.state.light,
      fog: this.state.fog,
      animalSpeed: this.state.animalSpeed,
      birdSpeed: this.state.birdSpeed,
      defeated: this.state.defeated,
      loadingBiome: this.state.loadingBiome,
      spawnDebug: this.combat?.getSpawnDebug() ?? null,
      flashLevel: this.combat?.getFlash().level ?? 0,
      flashColor: this.combat?.getFlash().color ?? '#ff2020',
      interactHint: this.state.interactHint,
      interactDetail: this.state.interactDetail,
      interactConfirm: this.state.interactConfirm,
      speechSpeaker: this.state.speechSpeaker,
      speechText: this.state.speechText,
      weaponTier: this.state.weaponTier,
      weaponName: weapon.name,
      weaponClass: cls,
      className: CLASS_META[cls].name,
      basicName: CLASS_META[cls].basicName,
      skillBar: skillsOf(cls).map((s) => toHud(s, '', '')),
      actionBar: Array.from({ length: ACTION_BAR_SLOTS }, (_, i) => {
        const id = this.state.skillBarByClass[cls][i];
        const skill = id ? SKILL_BY_ID[id] : undefined;
        return skill ? toHud(skill, `Digit${i + 1}`, `${i + 1}`) : null;
      }),
      backpackOpen: this.state.backpackOpen,
      inventoryItems: (Object.entries(this.state.items) as Array<[ItemId, number]>)
        .filter(([, n]) => n > 0)
        .map(([id, n]) => ({ id, name: ITEMS[id]?.name ?? id, count: n })),
      equippedGear: [...this.state.equipped],
      gearSummary: summarizeGear(this.state.equipped),
      bonusLine: summarizeBonuses(computeGearBonuses(this.state.equipped)),
      bossHud: this.combat?.getBossHud() ?? null,
      questLine: questHudLine(this.state.quests),
      questList: this.state.quests
        .map((q) => {
          const def = getQuestDef(q.id);
          if (!def) return null;
          const n =
            def.kind === 'gather' || def.kind === 'deliver'
              ? (q.gained ?? q.progress)
              : q.progress;
          return {
            id: def.id,
            title: def.title,
            desc: def.desc,
            progress: Math.min(n, def.need),
            need: def.need,
            ready: q.status === 'ready_turnin',
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
      itemSummary: summarizeItems(this.state),
      potions: this.state.items.potion_hp ?? 0,
      manaPotions: this.state.items.potion_mp ?? 0,
      channelProgress: this.interact?.channelProgress ?? null,
      skyMode: this.state.skyMode,
      editorMode: this.state.editorMode,
      editorTool: this.state.editorTool,
      editorBrushRadius: this.state.editorBrushRadius,
      editorBrushStrength: this.state.editorBrushStrength,
      editorBrushMode: this.state.editorBrushMode,
      customScenes: listCustomSceneDocs().map((d) => ({
        id: d.id,
        name: d.name,
        baseBiome: d.baseBiome,
      })),
    };
  }
}
