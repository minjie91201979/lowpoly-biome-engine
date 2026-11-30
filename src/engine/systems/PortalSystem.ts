/** 靠近传送门自动切群系 */
import { PORTAL, PORTALS } from '../config/portals';
import type { GameFacade } from '../GameFacade';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class PortalSystem {
  readonly name = 'PortalSystem';
  private facade: GameFacade | null = null;
  private cooldown = 0;
  private armed = false;

  bindFacade(facade: GameFacade): void {
    this.facade = facade;
  }

  /** 群系加载完成后短暂冷却，并重置进入判定 */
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
    const hit = PORTALS.find((p) => {
      if (p.biome !== state.biome) return false;
      return Math.hypot(px - p.x, pz - p.z) <= p.r;
    });

    // 必须先走出门外再走进，避免落地立刻回传
    if (!hit) {
      this.armed = true;
      return;
    }
    if (!this.armed || this.cooldown > 0) return;

    this.armed = false;
    this.cooldown = PORTAL.cooldown;
    state.pendingSpawn = {
      x: hit.arrival.x,
      z: hit.arrival.z,
      yaw: hit.arrival.yaw,
      pitch: hit.arrival.pitch ?? 0,
    };
    this.facade.setBiome(hit.target);
  }
}
