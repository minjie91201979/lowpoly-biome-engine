/** 海岛 FX：整岸连续浪花推进、海洋生物环游、篝火与旗帜轻动 */
import { ISLAND_SEA_Y } from '../config/island';
import { writeFoamBandPositions } from '../scene/island/ocean';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

/** 细浪线短程推进周期（秒） */
const WAVE_CYCLE = 3.2;

export class IslandSystem {
  readonly name = 'IslandSystem';

  update(dt: number, world: World, state: GameState, time: number): void {
    if (state.biome !== 'island') return;
    const fx = world.islandFx;

    for (const w of fx.waves) {
      // 始终留在水侧（dist≥0.25），避免埋进沙嘴造成「缺一块」
      const t = ((time + w.phase) % WAVE_CYCLE) / WAVE_CYCLE;
      const dist = Math.max(0.25, w.travel * (0.78 - t * 0.72));
      writeFoamBandPositions(w, dist);

      const mat = w.mesh.material as { opacity: number };
      const envelope = Math.sin(t * Math.PI);
      mat.opacity = 0.22 + envelope * 0.7;
      w.mesh.visible = envelope > 0.06;
    }

    for (const m of fx.marine) {
      m.angle += m.speed * dt;
      m.bob += dt * 2.2;
      const x = m.cx + Math.cos(m.angle) * m.radius;
      const z = m.cz + Math.sin(m.angle) * m.radius;
      const y = ISLAND_SEA_Y - m.depth + Math.sin(m.bob) * (m.kind === 'fish' ? 0.35 : 0.18);
      m.mesh.position.set(x, y, z);
      m.mesh.rotation.y = -m.angle + Math.PI / 2;
      if (m.kind === 'turtle') m.mesh.rotation.x = Math.sin(m.bob) * 0.12;
    }

    if (fx.campfire) {
      const s = 0.9 + 0.2 * Math.sin(time * 8.5);
      fx.campfire.scale.set(1 + 0.1 * Math.sin(time * 6), s, 1 + 0.1 * Math.cos(time * 7));
    }
    if (fx.flag) {
      fx.flag.rotation.y = Math.sin(time * 1.6) * 0.12;
    }
  }
}
