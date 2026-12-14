/** 无缝流式：同一片世界地形分块，按视野加载/卸载 */
import type { WebGLRenderer } from 'three';
import { OVERWORLD_STREAM } from '../config/overworld';
import { OVERWORLD_VIEW } from '../config/scene-expanse';
import {
  buildPlainsChunk,
  chunkCenterWorld,
  chunkKey,
  disposePlainsChunk,
  wantedChunks,
  type PlainsChunkEntry,
} from '../scene/overworld/plainsChunk';
import {
  createPlainsRoot,
  ensureCanyonProps,
  ensureMountainProps,
  ensureOceanProps,
  ensurePlainsBackdrop,
  ensurePlainsPortals,
  ensureRainforestProps,
  ensureVolcanoProps,
  type PlainsStreamHandle,
} from '../scene/overworld/plainsStream';
import { clearNorthCorridorBlockers } from '../scene/overworld/corridor';
import { regionIdAt } from '../scene/overworld/region';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class StreamingSystem {
  readonly name = 'StreamingSystem';
  private land: PlainsStreamHandle | null = null;
  private cache = new Map<string, PlainsChunkEntry>();
  private forceLoad = false;

  bindRenderer(_renderer: WebGLRenderer): void {
    // 渲染器由外部持有；分块构建不直接依赖 renderer
  }

  /** 挂接统一大陆地形根（覆盖村+平原） */
  attachPlains(world: World): void {
    if (!world.worldGroup) return;
    this.clearCache(world);
    this.land = createPlainsRoot(world.worldGroup);
    world.plainsLod = 'shell';
    this.forceLoad = true;
  }

  reset(): void {
    this.land = null;
    this.cache.clear();
    this.forceLoad = false;
  }

  requestPlainsFull(): void {
    this.forceLoad = true;
  }

  private clearCache(world: World): void {
    for (const e of this.cache.values()) disposePlainsChunk(e, world);
    this.cache.clear();
  }

  update(_dt: number, world: World, state: GameState): void {
    if (state.mapMode !== 'overworld' || !this.land || !world.player) return;

    const px = world.player.position.x;
    const pz = world.player.position.z;
    const region = regionIdAt(px, pz);
    if (
      region !== state.biome &&
      (region === 'village' ||
        region === 'plains' ||
        region === 'mountain' ||
        region === 'canyon' ||
        region === 'rainforest' ||
        region === 'volcano')
    ) {
      state.biome = region;
    }

    const viewR = this.forceLoad
      ? OVERWORLD_VIEW.viewRadius * 1.2
      : OVERWORLD_VIEW.viewRadius;
    const unloadR = OVERWORLD_VIEW.unloadRadius;
    const want = wantedChunks(px, pz, viewR);

    for (const [k, entry] of [...this.cache.entries()]) {
      if (want.has(k)) continue;
      const c = chunkCenterWorld(entry.ix, entry.iz);
      if (Math.hypot(c.x - px, c.z - pz) > unloadR) {
        disposePlainsChunk(entry, world);
        this.cache.delete(k);
      }
    }

    const deadline = performance.now() + OVERWORLD_STREAM.frameMs;
    let built = 0;
    const maxN = this.forceLoad
      ? OVERWORLD_STREAM.maxChunksPerFrame + 3
      : OVERWORLD_STREAM.maxChunksPerFrame;

    const queue = [...want].filter((k) => !this.cache.has(k));
    queue.sort((a, b) => {
      const [ax, az] = a.split(',').map(Number) as [number, number];
      const [bx, bz] = b.split(',').map(Number) as [number, number];
      const ac = chunkCenterWorld(ax, az);
      const bc = chunkCenterWorld(bx, bz);
      return Math.hypot(ac.x - px, ac.z - pz) - Math.hypot(bc.x - px, bc.z - pz);
    });

    for (const k of queue) {
      if (built >= maxN || performance.now() >= deadline) break;
      const [ix, iz] = k.split(',').map(Number) as [number, number];
      const entry = buildPlainsChunk(ix, iz, this.land.chunks, world);
      this.cache.set(chunkKey(ix, iz), entry);
      built++;
      // 新块可能在走廊里种了碰撞体，清掉
      clearNorthCorridorBlockers(world);
    }

    if (this.cache.size > 0) {
      ensureOceanProps(this.land, world);
      ensurePlainsBackdrop(this.land);
      ensurePlainsPortals(this.land, world);
      ensureCanyonProps(this.land, world);
      ensureMountainProps(this.land, world);
      ensureRainforestProps(this.land, world);
      ensureVolcanoProps(this.land, world);
      world.plainsLod = 'full';
      if (queue.length === 0) this.forceLoad = false;
    } else {
      world.plainsLod = 'shell';
    }
  }

  get activeChunkCount(): number {
    return this.cache.size;
  }
}
