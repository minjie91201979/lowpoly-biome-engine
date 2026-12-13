/** 靠近传送门自动切群系；无缝大陆内邻接群系靠走路 */
import {
  CANYON_ORIGIN,
  MOUNTAIN_ORIGIN,
  OVERWORLD_FOCUS_BIOMES,
  PLAINS_ORIGIN,
  RAINFOREST_ORIGIN,
  VOLCANO_ORIGIN,
  type OverworldRegionId,
} from '../config/overworld';
import { PORTAL, PORTALS, type PortalDef } from '../config/portals';
import { PHYS } from '../config/physics';
import type { GameFacade } from '../GameFacade';
import type { BiomeId } from '../types';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

const OW_FOCUS = new Set<string>(OVERWORLD_FOCUS_BIOMES);

/** 无缝大陆内禁用的步行对（双向） */
function isSeamlessWalkPair(a: string, b: string): boolean {
  if (!OW_FOCUS.has(a) || !OW_FOCUS.has(b)) return false;
  return true;
}

function portalWorldPos(p: PortalDef, overworld: boolean): { x: number; z: number } {
  if (!overworld) return { x: p.x, z: p.z };
  if (p.biome === 'plains') return { x: p.x + PLAINS_ORIGIN.x, z: p.z + PLAINS_ORIGIN.z };
  if (p.biome === 'mountain') return { x: p.x + MOUNTAIN_ORIGIN.x, z: p.z + MOUNTAIN_ORIGIN.z };
  if (p.biome === 'canyon') return { x: p.x + CANYON_ORIGIN.x, z: p.z + CANYON_ORIGIN.z };
  if (p.biome === 'rainforest') {
    return { x: p.x + RAINFOREST_ORIGIN.x, z: p.z + RAINFOREST_ORIGIN.z };
  }
  if (p.biome === 'volcano') {
    return { x: p.x + VOLCANO_ORIGIN.x, z: p.z + VOLCANO_ORIGIN.z };
  }
  return { x: p.x, z: p.z };
}

export class PortalSystem {
  readonly name = 'PortalSystem';
  private facade: GameFacade | null = null;
  private cooldown = 0;
  private armed = false;

  bindFacade(facade: GameFacade): void {
    this.facade = facade;
  }

  onBiomeReady(): void {
    this.cooldown = PORTAL.cooldown;
    this.armed = false;
  }

  update(dt: number, world: World, state: GameState): void {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (!this.facade || state.loadingBiome || state.hp <= 0) return;

    const player = world.player;
    if (!player) return;

    const px = player.position.x;
    const pz = player.position.z;
    const ow = state.mapMode === 'overworld';

    const hit = PORTALS.find((p) => {
      if (p.walkDisabled) return false;
      if (ow) {
        // 大陆邻接靠走路
        if (isSeamlessWalkPair(p.biome, p.target)) return false;
        // 村北旧门
        if (p.biome === 'village' && p.z > 120) return false;
        // 仅检测大陆上仍有效的门（出岛外：冰雪等）
        if (
          p.biome !== 'village' &&
          p.biome !== 'plains' &&
          p.biome !== 'mountain' &&
          p.biome !== 'canyon' &&
          p.biome !== 'rainforest' &&
          p.biome !== 'volcano'
        ) {
          return false;
        }
        const pos = portalWorldPos(p, true);
        return Math.hypot(px - pos.x, pz - pos.z) <= p.r;
      }
      if (p.biome !== state.biome) return false;
      return Math.hypot(px - p.x, pz - p.z) <= p.r;
    });

    if (!hit) {
      this.armed = true;
      return;
    }
    if (!this.armed || this.cooldown > 0) return;

    this.armed = false;
    this.cooldown = PORTAL.cooldown;

    // 目标仍在大陆无缝集合内：本地落到世界坐标（兜底）
    if (ow && OW_FOCUS.has(hit.target)) {
      let dx = hit.arrival.x;
      let dz = hit.arrival.z;
      if (hit.target === 'plains') {
        dx += PLAINS_ORIGIN.x;
        dz += PLAINS_ORIGIN.z;
      } else if (hit.target === 'mountain') {
        dx += MOUNTAIN_ORIGIN.x;
        dz += MOUNTAIN_ORIGIN.z;
      } else if (hit.target === 'canyon') {
        dx += CANYON_ORIGIN.x;
        dz += CANYON_ORIGIN.z;
      } else if (hit.target === 'rainforest') {
        dx += RAINFOREST_ORIGIN.x;
        dz += RAINFOREST_ORIGIN.z;
      } else if (hit.target === 'volcano') {
        dx += VOLCANO_ORIGIN.x;
        dz += VOLCANO_ORIGIN.z;
      }
      player.position.set(dx, world.surfaceHeightAt(dx, dz) + PHYS.footY, dz);
      world.yaw = hit.arrival.yaw;
      world.pitch = hit.arrival.pitch ?? 0;
      state.biome = hit.target as OverworldRegionId;
      return;
    }

    state.pendingSpawn = {
      x: hit.arrival.x,
      z: hit.arrival.z,
      yaw: hit.arrival.yaw,
      pitch: hit.arrival.pitch ?? 0,
    };
    this.facade.setBiome(hit.target as BiomeId);
  }
}
