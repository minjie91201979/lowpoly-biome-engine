import { BIOMES } from './config/biomes';
import { COMBAT } from './config/combat';
import { getWeaponDef } from './config/progression';
import { questHudLine } from './config/quests';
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
      flashLevel: this.combat?.getFlash().level ?? 0,
      flashColor: this.combat?.getFlash().color ?? '#ff2020',
      interactHint: this.state.interactHint,
      interactDetail: this.state.interactDetail,
      interactConfirm: this.state.interactConfirm,
      speechSpeaker: this.state.speechSpeaker,
      speechText: this.state.speechText,
      weaponTier: this.state.weaponTier,
      weaponName: weapon.name,
      questLine: questHudLine(this.state.quest),
      itemSummary: summarizeItems(this.state),
      potions: this.state.items.potion_hp ?? 0,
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
