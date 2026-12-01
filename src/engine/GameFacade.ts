import { BIOMES } from './config/biomes';
import { COMBAT } from './config/combat';
import { getWeaponDef } from './config/progression';
import { questHudLine } from './config/quests';
import type { SceneManager } from './scene/SceneManager';
import { respawnAnimals } from './scene/spawn/animals';
import { respawnBirds } from './scene/spawn/birds';
import type { CombatSystem } from './systems/CombatSystem';
import type { InteractSystem } from './systems/InteractSystem';
import type { PortalSystem } from './systems/PortalSystem';
import type { BiomeId, HudListener, HudSnapshot } from './types';
import { summarizeItems } from './world/inventory';
import type { GameState } from './world/GameState';
import type { World } from './world/World';

type BiomeSetter = (id: BiomeId) => void;

/** UI ↔ Engine 唯一通道：命令写入 + HUD 只读订阅 */
export class GameFacade {
  private listeners = new Set<HudListener>();
  private setBiomeInternal: BiomeSetter | null = null;
  private combat: CombatSystem | null = null;
  private interact: InteractSystem | null = null;
  private portal: PortalSystem | null = null;
  private state: GameState;
  private world: World;

  constructor(state: GameState, world: World) {
    this.state = state;
    this.world = world;
  }

  bindSceneManager(sm: SceneManager): void {
    this.setBiomeInternal = (id) => {
      if (this.state.loadingBiome) return;
      this.state.loadingBiome = true;
      this.emitHud();
      void sm.setBiome(id).then(() => {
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

  setBiome(id: BiomeId): void {
    this.setBiomeInternal?.(id);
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
    return {
      biomeId: this.state.biome,
      biomeName: BIOMES[this.state.biome].name,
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
    };
  }
}
