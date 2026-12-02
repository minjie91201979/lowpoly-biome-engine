import { Group, Vector3 } from 'three';
import type { WebGLRenderer } from 'three';
import { BIOMES } from '../config/biomes';
import { PHYS } from '../config/physics';
import { ISLAND_SPAWN } from '../config/island';
import {
  CANYON_VILLAGE_HUB,
  ICE_HUB,
  MOUNTAIN_HUB,
  PLAINS_HUB,
  RAINFOREST_EAST_HUB,
  VOLCANO_HUB,
} from '../config/portals';
import { WORLD_LIMIT } from '../config/world';
import { disposeObject } from '../core/dispose';
import { isBuiltinBiomeId } from '../editor/scene-document';
import { activateSceneDoc, resolveBaseBiome } from '../editor/store';
import type { CombatSystem } from '../systems/CombatSystem';
import type { EditorSystem } from '../systems/EditorSystem';
import type { BiomeId } from '../types';
import type { GameState } from '../world/GameState';
import { markBiomeVisited } from '../world/save';
import type { World } from '../world/World';
import type { BiomeScene } from './BiomeScene';
import { buildGatherNodes } from './shared/gatherNodes';
import { heightAt, initLakeFloors, surfaceHeightAt } from './terrain/height';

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
    x: RAINFOREST_EAST_HUB.x,
    z: RAINFOREST_EAST_HUB.z,
    yaw: RAINFOREST_EAST_HUB.yaw,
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

/** 按需动态加载，Vite 拆成独立 chunk；首次进入某群系才下载 */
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

export class SceneManager {
  private current: BiomeScene | null = null;
  private readonly cache = new Map<BiomeId, BiomeScene>();
  private loadSeq = 0;
  private world: World;
  private state: GameState;
  private renderer: WebGLRenderer;
  private combat: CombatSystem | null = null;
  private editor: EditorSystem | null = null;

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

  /** 内置群系快捷入口 */
  async setBiome(id: BiomeId): Promise<void> {
    return this.setScene(id);
  }

  /** 加载场景：内置 BiomeId 或 custom_*（回退到 baseBiome 构建） */
  async setScene(sceneId: string): Promise<void> {
    const seq = ++this.loadSeq;
    const baseHint = isBuiltinBiomeId(sceneId) ? sceneId : resolveBaseBiome(sceneId);
    const doc = activateSceneDoc(sceneId, baseHint);
    const base = doc.baseBiome;

    this.state.sceneId = sceneId;
    this.state.biome = base;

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
    spawn.x = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, spawn.x));
    spawn.z = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, spawn.z));
    player.position.set(
      spawn.x,
      this.world.surfaceHeightAt(spawn.x, spawn.z) + PHYS.footY,
      spawn.z,
    );
    this.world.yaw = s.yaw;
    this.world.pitch = s.pitch ?? 0;
  }
}
