import { Group, Vector3 } from 'three';
import type { WebGLRenderer } from 'three';
import { BIOMES } from '../config/biomes';
import { PHYS } from '../config/physics';
import { ISLAND_SPAWN } from '../config/island';
import {
  CANYON_ENTRY_LOCAL,
  OVERWORLD_BOUNDS,
  OVERWORLD_FOCUS_BIOMES,
  OVERWORLD_START_SCENE,
  PLAINS_ORIGIN,
  VOLCANO_ENTRY_LOCAL,
  type OverworldRegionId,
} from '../config/overworld';
import {
  CANYON_VILLAGE_HUB,
  ICE_HUB,
  MOUNTAIN_HUB,
  PLAINS_HUB,
  PORTALS,
  RAINFOREST_WEST_HUB,
  VOLCANO_HUB,
} from '../config/portals';
import { sceneWorldLimit } from '../config/scene-expanse';
import { disposeObject } from '../core/dispose';
import { isBuiltinBiomeId } from '../editor/scene-document';
import { activateSceneDoc, resolveBaseBiome } from '../editor/store';
import type { CombatSystem } from '../systems/CombatSystem';
import type { EditorSystem } from '../systems/EditorSystem';
import type { StreamingSystem } from '../systems/StreamingSystem';
import type { BiomeId } from '../types';
import type { GameState } from '../world/GameState';
import { markBiomeVisited } from '../world/save';
import type { World } from '../world/World';
import type { BiomeScene } from './BiomeScene';
import { buildVillageHarbor } from './overworld/buildHarbor';
import { clearNorthCorridorBlockers } from './overworld/corridor';
import {
  canyonLocalToWorld,
  heightAtOverworld,
  mountainLocalToWorld,
  plainsLocalToWorld,
  rainforestLocalToWorld,
  surfaceHeightAtOverworld,
  volcanoLocalToWorld,
} from './overworld/region';
import { buildGatherNodes } from './shared/gatherNodes';
import { buildPortalMarkers } from './shared/portalMarker';
import { respawnAnimals } from './spawn/animals';
import { respawnBirds } from './spawn/birds';
import { heightAt, initLakeFloors, surfaceHeightAt } from './terrain/height';
import { buildBiomeVegetation } from './vegetation/buildVegetation';
import { buildVillage } from './village/buildVillage';

const SPAWN: Partial<Record<BiomeId, { x: number; z: number; yaw: number; pitch: number }>> = {
  plains: { x: PLAINS_HUB.x, z: PLAINS_HUB.z, yaw: PLAINS_HUB.yaw, pitch: 0 },
  mountain: { x: MOUNTAIN_HUB.x, z: MOUNTAIN_HUB.z, yaw: MOUNTAIN_HUB.yaw, pitch: 0 },
  canyon: {
    x: CANYON_VILLAGE_HUB.x,
    z: CANYON_VILLAGE_HUB.z,
    yaw: CANYON_VILLAGE_HUB.yaw,
    pitch: 0,
  },
  rainforest: {
    x: RAINFOREST_WEST_HUB.x,
    z: RAINFOREST_WEST_HUB.z,
    yaw: RAINFOREST_WEST_HUB.yaw,
    pitch: 0.22,
  },
  ice: { x: ICE_HUB.x, z: ICE_HUB.z, yaw: ICE_HUB.yaw, pitch: 0 },
  volcano: {
    x: VOLCANO_HUB.x,
    z: VOLCANO_HUB.z,
    yaw: VOLCANO_HUB.yaw,
    pitch: 0,
  },
  village: { x: 0, z: 126, yaw: Math.PI, pitch: 0 },
  island: {
    x: ISLAND_SPAWN.x,
    z: ISLAND_SPAWN.z,
    yaw: ISLAND_SPAWN.yaw,
    pitch: ISLAND_SPAWN.pitch,
  },
};

const LOADERS: Record<BiomeId, () => Promise<BiomeScene>> = {
  plains: async () => (await import('./biomes/plains')).plainsScene,
  mountain: async () => (await import('./biomes/mountain')).mountainScene,
  canyon: async () => (await import('./biomes/canyon')).canyonScene,
  rainforest: async () => (await import('./biomes/rainforest')).rainforestScene,
  ice: async () => (await import('./biomes/ice')).iceScene,
  volcano: async () => (await import('./biomes/volcano')).volcanoScene,
  village: async () => (await import('./biomes/village')).villageScene,
  island: async () => (await import('./biomes/island')).islandScene,
};

const OVERWORLD_FOCUS = new Set<string>(OVERWORLD_FOCUS_BIOMES);

function isOverworldFocus(id: string): id is OverworldRegionId {
  return OVERWORLD_FOCUS.has(id);
}

export class SceneManager {
  private current: BiomeScene | null = null;
  private readonly cache = new Map<BiomeId, BiomeScene>();
  private loadSeq = 0;
  private world: World;
  private state: GameState;
  private renderer: WebGLRenderer;
  private combat: CombatSystem | null = null;
  private editor: EditorSystem | null = null;
  private streaming: StreamingSystem | null = null;

  constructor(world: World, state: GameState, renderer: WebGLRenderer) {
    this.world = world;
    this.state = state;
    this.renderer = renderer;
    initLakeFloors();
  }

  bindCombat(combat: CombatSystem): void {
    this.combat = combat;
  }

  bindEditor(editor: EditorSystem): void {
    this.editor = editor;
  }

  bindStreaming(streaming: StreamingSystem): void {
    this.streaming = streaming;
    streaming.bindRenderer(this.renderer);
  }

  async setBiome(id: BiomeId): Promise<void> {
    return this.setScene(id);
  }

  /** 已在 overworld 时，传送到对应群系落点并请求流式升格 */
  focusOverworldBiome(id: OverworldRegionId): void {
    if (this.state.mapMode !== 'overworld') return;
    const player = this.world.player;
    if (!player) return;
    const spot = this.overworldFocusSpot(id);
    player.position.set(
      spot.x,
      this.world.surfaceHeightAt(spot.x, spot.z) + PHYS.footY,
      spot.z,
    );
    this.world.yaw = spot.yaw;
    this.world.pitch = spot.pitch;
    this.state.biome = id;
    this.state.camHeight = this.state.defaultCam[id] || 11;
    this.streaming?.requestPlainsFull();
  }

  private overworldFocusSpot(id: OverworldRegionId): {
    x: number;
    z: number;
    yaw: number;
    pitch: number;
  } {
    if (id === 'plains') {
      const w = plainsLocalToWorld(PLAINS_HUB.x, PLAINS_HUB.z);
      return { x: w.x, z: w.z, yaw: PLAINS_HUB.yaw, pitch: 0 };
    }
    if (id === 'mountain') {
      const w = mountainLocalToWorld(MOUNTAIN_HUB.x, MOUNTAIN_HUB.z);
      return { x: w.x, z: w.z, yaw: MOUNTAIN_HUB.yaw, pitch: 0 };
    }
    if (id === 'canyon') {
      const w = canyonLocalToWorld(CANYON_ENTRY_LOCAL.x, CANYON_ENTRY_LOCAL.z);
      return { x: w.x, z: w.z, yaw: CANYON_ENTRY_LOCAL.yaw, pitch: 0 };
    }
    if (id === 'rainforest') {
      const w = rainforestLocalToWorld(RAINFOREST_WEST_HUB.x, RAINFOREST_WEST_HUB.z);
      return { x: w.x, z: w.z, yaw: RAINFOREST_WEST_HUB.yaw, pitch: 0.22 };
    }
    if (id === 'volcano') {
      const w = volcanoLocalToWorld(VOLCANO_ENTRY_LOCAL.x, VOLCANO_ENTRY_LOCAL.z);
      return { x: w.x, z: w.z, yaw: VOLCANO_ENTRY_LOCAL.yaw, pitch: 0 };
    }
    return { x: 0, z: 126, yaw: Math.PI, pitch: 0 };
  }

  /** pendingSpawn 为群系局部坐标时，转成世界坐标 */
  private pendingToWorld(
    focus: OverworldRegionId,
    pending: { x: number; z: number; yaw: number; pitch?: number },
  ): { x: number; z: number; yaw: number; pitch: number } {
    if (focus === 'plains') {
      return {
        x: pending.x + PLAINS_ORIGIN.x,
        z: pending.z + PLAINS_ORIGIN.z,
        yaw: pending.yaw,
        pitch: pending.pitch ?? 0,
      };
    }
    if (focus === 'mountain') {
      const w = mountainLocalToWorld(pending.x, pending.z);
      return { x: w.x, z: w.z, yaw: pending.yaw, pitch: pending.pitch ?? 0 };
    }
    if (focus === 'canyon') {
      const w = canyonLocalToWorld(pending.x, pending.z);
      return { x: w.x, z: w.z, yaw: pending.yaw, pitch: pending.pitch ?? 0 };
    }
    if (focus === 'rainforest') {
      const w = rainforestLocalToWorld(pending.x, pending.z);
      return { x: w.x, z: w.z, yaw: pending.yaw, pitch: pending.pitch ?? 0 };
    }
    if (focus === 'volcano') {
      const w = volcanoLocalToWorld(pending.x, pending.z);
      return { x: w.x, z: w.z, yaw: pending.yaw, pitch: pending.pitch ?? 0 };
    }
    return { x: pending.x, z: pending.z, yaw: pending.yaw, pitch: pending.pitch ?? 0 };
  }

  async setScene(sceneId: string): Promise<void> {
    const seq = ++this.loadSeq;

    // 面板点大陆群系 → 无缝大陆
    if (sceneId === OVERWORLD_START_SCENE || isOverworldFocus(sceneId)) {
      const focus: OverworldRegionId =
        sceneId === OVERWORLD_START_SCENE ? 'village' : sceneId;
      if (this.state.mapMode === 'overworld' && this.world.overworldActive) {
        if (sceneId !== OVERWORLD_START_SCENE) {
          this.focusOverworldBiome(focus);
        }
        return;
      }
      await this.loadOverworld(seq, focus);
      return;
    }

    const baseHint = isBuiltinBiomeId(sceneId) ? sceneId : resolveBaseBiome(sceneId);
    const doc = activateSceneDoc(sceneId, baseHint);
    const base = doc.baseBiome;

    this.state.sceneId = sceneId;
    this.state.biome = base;
    this.state.mapMode = 'single';
    this.world.overworldActive = false;
    this.world.plainsLod = 'unloaded';
    const limit = sceneWorldLimit(base);
    this.world.bounds = {
      minX: -limit,
      maxX: limit,
      minZ: -limit,
      maxZ: limit,
    };
    this.streaming?.reset();

    let scene = this.cache.get(base);
    if (!scene) {
      scene = await LOADERS[base]();
      if (seq !== this.loadSeq) return;
      this.cache.set(base, scene);
    } else if (seq !== this.loadSeq) {
      return;
    }

    this.unload();

    const group = new Group();
    this.world.attachWorldGroup(group);
    this.world.resetPhysics();
    this.world.clearEntities();

    this.world.heightAt = (x, z) => heightAt(base, x, z);
    this.world.surfaceHeightAt = (x, z) =>
      surfaceHeightAt(base, x, z, this.world.bridges);

    this.current = scene;
    await Promise.resolve(
      scene.build({
        world: this.world,
        state: this.state,
        renderer: this.renderer,
        group,
      }),
    );
    if (seq !== this.loadSeq) return;

    buildGatherNodes(this.world, base, group);
    this.spawnPlayer(base);
    this.state.camHeight = this.state.defaultCam[base] || 11;
    this.combat?.reset(this.world, this.state);
    if (isBuiltinBiomeId(sceneId) && markBiomeVisited(this.state, sceneId)) {
      this.state.pendingVisitToast = `到了${BIOMES[sceneId].name}`;
    }

    this.editor?.onSceneReady(this.world, this.state);
  }

  private async loadOverworld(seq: number, focus: OverworldRegionId): Promise<void> {
    activateSceneDoc(OVERWORLD_START_SCENE, 'village');
    this.state.sceneId = OVERWORLD_START_SCENE;
    this.state.biome = focus;
    this.state.mapMode = 'overworld';

    this.unload();
    this.streaming?.reset();

    const group = new Group();
    this.world.attachWorldGroup(group);
    this.world.resetPhysics();
    this.world.clearEntities();

    this.world.overworldActive = true;
    this.world.plainsLod = 'unloaded';
    this.world.bounds = { ...OVERWORLD_BOUNDS };
    this.world.heightAt = (x, z) => heightAtOverworld(x, z);
    this.world.surfaceHeightAt = (x, z) =>
      surfaceHeightAtOverworld(x, z, this.world.bridges);

    this.current = null;

    const villageGroup = new Group();
    villageGroup.name = 'villageRegion';
    group.add(villageGroup);

    this.streaming?.attachPlains(this.world);
    if (seq !== this.loadSeq) return;

    buildBiomeVegetation('village', this.world, villageGroup);
    buildVillage(this.world, villageGroup, this.world.dummy);
    buildVillageHarbor(this.world, villageGroup);
    buildPortalMarkers(
      this.world,
      villageGroup,
      PORTALS.filter(
        (p) =>
          p.biome === 'village' &&
          p.target !== 'island' &&
          !(p.z > 120 && (p.target === 'plains' || p.target === 'canyon')),
      ),
    );
    buildGatherNodes(this.world, 'village', villageGroup);
    clearNorthCorridorBlockers(this.world);

    const prevBiome = this.state.biome;
    this.state.biome = 'village';
    respawnAnimals(this.world, this.state);
    respawnBirds(this.world, this.state);
    this.state.biome = prevBiome;

    const pending = this.state.pendingSpawn;
    if (pending && focus !== 'village') {
      this.state.pendingSpawn = this.pendingToWorld(focus, pending);
    } else if (!pending && focus !== 'village') {
      const spot = this.overworldFocusSpot(focus);
      this.state.pendingSpawn = spot;
    }
    if (focus !== 'village') {
      this.streaming?.requestPlainsFull();
    }

    this.spawnPlayerWorld();
    this.state.camHeight = this.state.defaultCam[focus] || 11;
    this.combat?.reset(this.world, this.state);
    const visitId = focus === 'village' ? 'village' : focus;
    if (markBiomeVisited(this.state, visitId)) {
      this.state.pendingVisitToast = `到了${BIOMES[visitId].name}`;
    }
    this.editor?.onSceneReady(this.world, this.state);
  }

  private unload(): void {
    this.current?.dispose();
    this.current = null;
    if (this.world.worldGroup) {
      disposeObject(this.world.worldGroup);
      this.world.clearWorldGroup();
    }
  }

  private spawnPlayer(id: BiomeId): void {
    const player = this.world.player;
    if (!player) return;
    const pending = this.state.pendingSpawn;
    this.state.pendingSpawn = null;
    const s = pending ?? SPAWN[id] ?? { x: 0, z: 0, yaw: 0, pitch: 0 };
    const spawn = new Vector3(s.x, 0, s.z);
    spawn.x = Math.max(this.world.bounds.minX, Math.min(this.world.bounds.maxX, spawn.x));
    spawn.z = Math.max(this.world.bounds.minZ, Math.min(this.world.bounds.maxZ, spawn.z));
    player.position.set(
      spawn.x,
      this.world.surfaceHeightAt(spawn.x, spawn.z) + PHYS.footY,
      spawn.z,
    );
    this.world.yaw = s.yaw;
    this.world.pitch = s.pitch ?? 0;
  }

  private spawnPlayerWorld(): void {
    const player = this.world.player;
    if (!player) return;
    const pending = this.state.pendingSpawn;
    this.state.pendingSpawn = null;
    const s = pending ?? SPAWN.village ?? { x: 0, z: 126, yaw: Math.PI, pitch: 0 };
    const x = Math.max(this.world.bounds.minX, Math.min(this.world.bounds.maxX, s.x));
    const z = Math.max(this.world.bounds.minZ, Math.min(this.world.bounds.maxZ, s.z));
    player.position.set(x, this.world.surfaceHeightAt(x, z) + PHYS.footY, z);
    this.world.yaw = s.yaw;
    this.world.pitch = s.pitch ?? 0;
  }
}
