import { Group, Vector3 } from 'three';
import type { WebGLRenderer } from 'three';
import { PHYS } from '../config/physics';
import { WORLD_LIMIT } from '../config/world';
import { disposeObject } from '../core/dispose';
import type { CombatSystem } from '../systems/CombatSystem';
import type { BiomeId } from '../types';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import type { BiomeScene } from './BiomeScene';
import { heightAt, initLakeFloors, surfaceHeightAt } from './terrain/height';

const SPAWN: Partial<Record<BiomeId, { x: number; z: number; yaw: number; pitch: number }>> = {
  plains: { x: 0, z: 0, yaw: 0, pitch: 0 },
  mountain: { x: 122, z: 74, yaw: -1.5, pitch: 0 },
  canyon: { x: 44, z: 0, yaw: 0, pitch: 0 },
  rainforest: { x: 50, z: -20, yaw: -0.53, pitch: 0.22 },
  ice: { x: 0, z: 0, yaw: 0, pitch: 0 },
  volcano: { x: 0, z: 58, yaw: Math.PI, pitch: 0 },
  village: { x: 0, z: 126, yaw: Math.PI, pitch: 0 },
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
};

export class SceneManager {
  private current: BiomeScene | null = null;
  private readonly cache = new Map<BiomeId, BiomeScene>();
  private loadSeq = 0;
  private world: World;
  private state: GameState;
  private renderer: WebGLRenderer;
  private combat: CombatSystem | null = null;

  constructor(world: World, state: GameState, renderer: WebGLRenderer) {
    this.world = world;
    this.state = state;
    this.renderer = renderer;
    initLakeFloors();
  }

  bindCombat(combat: CombatSystem): void {
    this.combat = combat;
  }

  async setBiome(id: BiomeId): Promise<void> {
    const seq = ++this.loadSeq;
    this.state.biome = id;

    let scene = this.cache.get(id);
    if (!scene) {
      scene = await LOADERS[id]();
      if (seq !== this.loadSeq) return;
      this.cache.set(id, scene);
    } else if (seq !== this.loadSeq) {
      return;
    }

    this.unload();

    const group = new Group();
    this.world.attachWorldGroup(group);
    this.world.resetPhysics();
    this.world.clearEntities();

    this.world.heightAt = (x, z) => heightAt(id, x, z);
    this.world.surfaceHeightAt = (x, z) =>
      surfaceHeightAt(id, x, z, this.world.bridges);

    this.current = scene;
    scene.build({
      world: this.world,
      state: this.state,
      renderer: this.renderer,
      group,
    });

    this.spawnPlayer(id);
    this.state.camHeight = this.state.defaultCam[id] || 11;
    this.combat?.reset(this.world, this.state);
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
    const s = SPAWN[id] ?? { x: 0, z: 0, yaw: 0, pitch: 0 };
    const spawn = new Vector3(s.x, 0, s.z);
    spawn.x = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, spawn.x));
    spawn.z = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, spawn.z));
    player.position.set(
      spawn.x,
      this.world.surfaceHeightAt(spawn.x, spawn.z) + PHYS.footY,
      spawn.z,
    );
    this.world.yaw = s.yaw;
    this.world.pitch = s.pitch;
  }
}
