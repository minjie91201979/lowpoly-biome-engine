/** 跨群系特效：河面/熔岩贴图滚动 + 火山喷发/火柱 + 雪地脚印 + 传送阵 */
import type { MeshBasicMaterial } from 'three';
import { lerp } from '../core/math';
import { updateFootprints } from '../scene/ice/footprints';
import { updatePortalFx } from '../scene/shared/portalMarker';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class BiomeFxSystem {
  readonly name = 'BiomeFxSystem';

  update(dt: number, world: World, state: GameState, time = 0): void {
    updatePortalFx(dt, time, world);

    if (state.biome === 'volcano') {
      for (let i = 0; i < world.flowTexs.length; i++) {
        world.flowTexs[i]!.offset.y -= dt * (0.11 + i * 0.013);
      }
    } else {
      for (const tex of world.flowTexs) {
        tex.offset.y -= dt * 0.32;
      }
    }

    updateFootprints(dt, world);

    const fx = world.volcanoFx;
    if (state.biome !== 'volcano' || !fx?.ready || !fx.big || !fx.small) return;

    for (const q of fx.particles) {
      const ph = (time / q.dur + q.offset) % 1;
      const x = Math.cos(q.ang) * q.spread * ph;
      const z = Math.sin(q.ang) * q.spread * ph;
      const y = lerp(fx.craterY + 2, world.heightAt(x, z), ph) + q.rise * 4 * ph * (1 - ph);
      world.dummy.position.set(x, y, z);
      world.dummy.rotation.set(ph * q.spin, ph * q.spin * 0.7, ph * q.spin * 0.4);
      const sc = q.size * (1 - 0.35 * ph);
      world.dummy.scale.set(sc, sc, sc);
      world.dummy.updateMatrix();
      if (q.kind === 'big') fx.big.setMatrixAt(q.idx, world.dummy.matrix);
      else fx.small.setMatrixAt(q.idx, world.dummy.matrix);
    }
    fx.big.instanceMatrix.needsUpdate = true;
    fx.small.instanceMatrix.needsUpdate = true;

    for (const f of fx.flames) {
      const pulse =
        0.85 + 0.22 * Math.sin(time * 3.2 + f.phase) + 0.1 * Math.sin(time * 7.1 + f.phase);
      f.mesh.scale.set(
        1 + 0.12 * Math.sin(time * 2.3 + f.phase),
        pulse,
        1 + 0.12 * Math.cos(time * 2.6 + f.phase),
      );
      const mat = f.mesh.material as MeshBasicMaterial;
      mat.opacity = f.base * (0.75 + 0.35 * Math.sin(time * 4 + f.phase));
    }
    if (fx.light) {
      fx.light.intensity =
        1.7 + 0.7 * Math.sin(time * 9) + 0.4 * Math.sin(time * 17 + 1.3);
    }
  }
}
