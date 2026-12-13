import type { Object3D } from 'three';
import { smoothstep } from '../core/math';
import { heightAt } from '../scene/terrain/height';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class PlainsFxSystem {
  readonly name = 'PlainsFxSystem';

  update(dt: number, world: World, state: GameState, time: number): void {
    if (state.biome !== 'plains' && !(state.mapMode === 'overworld' && world.plainsLod === 'full')) {
      return;
    }
    world.frameCount++;

    for (const m of world.waterSurfaces) {
      const pos = m.geometry.attributes.position;
      const uv = m.geometry.attributes.uv;
      const base = m.userData.baseY;
      const ph = m.userData.phase;
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v);
        const z = pos.getZ(v);
        const t =
          Math.sqrt(Math.pow(uv.getX(v) - 0.5, 2) + Math.pow(uv.getY(v) - 0.5, 2)) * 2;
        const lift = smoothstep(0.88, 1, t) * 0.3;
        const wave =
          Math.sin(x * 0.35 + time * 1.6 + ph) * 0.07 +
          Math.sin(z * 0.42 - time * 1.1 + ph) * 0.055;
        pos.setY(v, base + lift + wave);
      }
      pos.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }

    for (const f of world.fishes) {
      f.angle += dt * f.speed * 0.5;
      const p = f.mesh.position;
      p.x = f.cx + Math.cos(f.angle) * f.radius;
      p.z = f.cz + Math.sin(f.angle) * f.radius;
      p.y = f.y + Math.sin(time * 1.5 + f.phase) * 0.08;
      f.mesh.rotation.y = -f.angle + Math.PI / 2;
      const tail = f.mesh.userData.tail as Object3D | undefined;
      if (tail) tail.rotation.y = Math.sin(time * 8 + f.phase) * 0.5;
    }

    for (const b of world.butterflies) {
      b.angle += dt * b.speed * 0.8;
      const q = b.mesh.position;
      q.x = b.cx + Math.cos(b.angle) * b.radius;
      q.z = b.cz + Math.sin(b.angle) * b.radius;
      // 蝴蝶挂在平原局部组下，高度用平原局部采样
      const hy =
        state.mapMode === 'overworld' ? heightAt('plains', q.x, q.z) : world.heightAt(q.x, q.z);
      q.y = hy + b.height + Math.sin(time * 2 + b.phase) * 0.5;
      b.mesh.rotation.y = -b.angle + Math.PI / 2;
      const flap = Math.sin(time * 18 + b.phase) * 0.9;
      for (const w of b.wings) w.pivot.rotation.z = w.side * flap;
    }
  }
}
