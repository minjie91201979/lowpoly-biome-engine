/** 引擎入口：组装 Systems / 主循环 / Facade；React 只调用 start/stop */
import { effectiveMaxHp } from './config/gear';
import { SAVE_SPAWN } from './config/save';
import { STORY } from './config/story-lines';
import { PHYS } from './config/physics';
import { GameFacade } from './GameFacade';
import { Input } from './input/Input';
import { Time } from './loop/Time';
import { buildPlayer, disposePlayer } from './presentation/PlayerView';
import { RendererHost } from './presentation/RendererHost';
import { SceneManager } from './scene/SceneManager';
import { AnimalSystem } from './systems/AnimalSystem';
import { AtmosphereSystem } from './systems/AtmosphereSystem';
import { BiomeFxSystem } from './systems/BiomeFxSystem';
import { BirdSystem } from './systems/BirdSystem';
import { CameraSystem } from './systems/CameraSystem';
import { CombatSystem } from './systems/CombatSystem';
import { EditorSystem } from './systems/EditorSystem';
import { InteractSystem } from './systems/InteractSystem';
import { IslandSystem } from './systems/IslandSystem';
import { PlainsFxSystem } from './systems/PlainsFxSystem';
import { PlayerSystem } from './systems/PlayerSystem';
import { BoatTravelSystem } from './systems/BoatTravelSystem';
import { PortalSystem } from './systems/PortalSystem';
import { StreamingSystem } from './systems/StreamingSystem';
import { VillageSystem } from './systems/VillageSystem';
import { createGameState } from './world/GameState';
import { tryLoadIntoState } from './world/save';
import { World } from './world/World';

export class Game {
  readonly state = createGameState();
  readonly world = new World();
  readonly facade = new GameFacade(this.state, this.world);

  private readonly time = new Time();
  private readonly input = new Input();
  private rendererHost: RendererHost | null = null;
  private sceneManager: SceneManager | null = null;

  private readonly playerSys = new PlayerSystem();
  private readonly cameraSys = new CameraSystem();
  private readonly atmosphereSys = new AtmosphereSystem();
  private readonly plainsFxSys = new PlainsFxSystem();
  private readonly biomeFxSys = new BiomeFxSystem();
  private readonly animalSys = new AnimalSystem();
  private readonly birdSys = new BirdSystem();
  private readonly combatSys = new CombatSystem();
  private readonly editorSys = new EditorSystem();
  private readonly villageSys = new VillageSystem();
  private readonly islandSys = new IslandSystem();
  private readonly interactSys = new InteractSystem();
  private readonly portalSys = new PortalSystem();
  private readonly streamingSys = new StreamingSystem();
  private readonly boatSys = new BoatTravelSystem();

  private raf = 0;
  private running = false;
  private fpsClock = 0;
  private fpsFrames = 0;
  private hudClock = 0;

  private onResize = (): void => {
    this.rendererHost?.resize(this.world);
  };

  start(canvas: HTMLCanvasElement): void {
    if (this.running) this.stop();
    this.running = true;

    this.rendererHost = new RendererHost(canvas);
    this.atmosphereSys.initLights(this.world);
    buildPlayer(this.world);

    tryLoadIntoState(this.state);
    // 装备影响生命上限：读档后按已装备重算（不低于存档值）
    this.state.maxHp = Math.max(this.state.maxHp, effectiveMaxHp(this.state.equipped));
    if (this.state.hp > this.state.maxHp) this.state.hp = this.state.maxHp;

    this.sceneManager = new SceneManager(this.world, this.state, this.rendererHost.renderer);
    this.sceneManager.bindCombat(this.combatSys);
    this.sceneManager.bindEditor(this.editorSys);
    this.sceneManager.bindStreaming(this.streamingSys);
    this.facade.bindSceneManager(this.sceneManager);
    this.facade.bindCombat(this.combatSys);
    this.facade.bindEditor(this.editorSys);
    this.interactSys.bindCombat(this.combatSys);
    this.combatSys.bindLootToast((state, text) => this.interactSys.showToast(state, null, text));
    this.combatSys.bindRevive((world, state) => {
      const toast = state.hasSave ? STORY.reviveToast : STORY.reviveNoSave;
      state.pendingSpawn = { ...SAVE_SPAWN };
      state.hp = state.maxHp;
      state.defeated = false;
      world.jump.vy = 0;
      world.jump.count = 0;
      world.jump.airborne = false;
      world.jump.support = null;

      if (state.biome === 'village' && !state.loadingBiome) {
        const player = world.player;
        if (player) {
          const s = SAVE_SPAWN;
          player.position.set(
            s.x,
            world.surfaceHeightAt(s.x, s.z) + PHYS.footY,
            s.z,
          );
          world.yaw = s.yaw;
          world.pitch = s.pitch;
        }
        state.pendingSpawn = null;
        this.combatSys.finishRevive(state);
        this.interactSys.showToast(state, null, toast);
        return;
      }

      state.pendingReviveBuff = true;
      this.interactSys.showToast(state, null, toast);
      this.facade.setBiome('village');
    });
    this.facade.bindInteract(this.interactSys);
    this.portalSys.bindFacade(this.facade);
    this.facade.bindPortal(this.portalSys);
    this.boatSys.bindFacade(this.facade);
    this.boatSys.bindInteract(this.interactSys);

    this.input.bind(canvas);
    addEventListener('resize', this.onResize);
    this.rendererHost.resize(this.world);
    this.time.reset();

    this.state.loadingBiome = true;
    this.facade.emitHud();
    void this.sceneManager.setScene(this.state.sceneId).then(() => {
      if (!this.running) return;
      this.state.loadingBiome = false;
      this.portalSys.onBiomeReady();
      this.atmosphereSys.update(0, this.world, this.state);
      this.facade.emitHud();
    });

    const loop = (now: number): void => {
      if (!this.running) return;
      const dt = this.time.tick(now);
      const time = this.time.elapsed;

      this.input.blockCameraDrag = this.state.editorMode;
      this.editorSys.tool = this.state.editorTool;
      this.editorSys.brushRadius = this.state.editorBrushRadius;
      this.editorSys.brushStrength = this.state.editorBrushStrength;
      this.editorSys.brushMode = this.state.editorBrushMode;

      this.playerSys.update(dt, this.world, this.state, this.input);
      this.combatSys.update(dt, this.world, this.state, time, this.input.keys);
      this.animalSys.update(dt, this.world, this.state, time);
      this.birdSys.update(dt, this.world, this.state, time);
      this.plainsFxSys.update(dt, this.world, this.state, time);
      this.interactSys.update(dt, this.world, this.state, this.input);
      this.boatSys.update(dt, this.world, this.state, this.input);
      this.portalSys.update(dt, this.world, this.state);
      this.streamingSys.update(dt, this.world, this.state);
      this.villageSys.update(dt, this.world, this.state, time);
      this.islandSys.update(dt, this.world, this.state, time);
      this.biomeFxSys.update(dt, this.world, this.state, time);
      this.editorSys.update(dt, this.world, this.state, this.input);
      this.atmosphereSys.update(dt, this.world, this.state);
      this.cameraSys.update(dt, this.world, this.state, this.input);
      this.rendererHost!.render(this.world, this.state.biome);

      this.fpsFrames++;
      this.fpsClock += dt;
      if (this.fpsClock > 0.6) {
        this.world.fps = Math.round(this.fpsFrames / this.fpsClock);
        this.fpsFrames = 0;
        this.fpsClock = 0;
      }

      this.hudClock += dt;
      if (this.hudClock > 0.1 || this.interactSys.consumeDirty() || this.combatSys.consumeDirty()) {
        this.hudClock = 0;
        this.facade.emitHud();
      }

      this.input.endFrame();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    removeEventListener('resize', this.onResize);
    this.input.unbind();
    this.atmosphereSys.dispose(this.world);
    this.rendererHost?.dispose(this.world);
    this.rendererHost = null;
    this.sceneManager = null;
    disposePlayer(this.world);
  }
}
