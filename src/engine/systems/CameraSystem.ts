import { Vector3 } from 'three';
import { PHYS } from '../config/physics';
import { clamp, lerp, smoothstep } from '../core/math';
import type { Input } from '../input/Input';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class CameraSystem {
  readonly name = 'CameraSystem';
  private readonly desired = new Vector3();

  update(dt: number, world: World, state: GameState, input: Input): void {
    if (input.wheelDelta) {
      state.camHeight = clamp(state.camHeight + input.wheelDelta, 6, 70);
    }

    const player = world.player;
    if (!player) return;

    const camDist = 20 + (state.camHeight - 11) * 0.9;
    const hDist = camDist * Math.cos(world.pitch);
    const camY = Math.max(
      player.position.y + 2,
      player.position.y + state.camHeight + camDist * Math.sin(world.pitch),
    );
    this.desired.set(
      player.position.x - Math.sin(world.yaw) * hDist,
      camY,
      player.position.z - Math.cos(world.yaw) * hDist,
    );
    world.camera.position.lerp(this.desired, clamp(dt * 5.5, 0, 1));

    let minCamY = -1e9;
    for (let cs = 1; cs <= 6; cs++) {
      const ct = cs / 6;
      const sx = lerp(player.position.x, world.camera.position.x, ct);
      const sz = lerp(player.position.z, world.camera.position.z, ct);
      minCamY = Math.max(minCamY, world.surfaceHeightAt(sx, sz) + PHYS.camClearance * ct);
    }
    if (world.camera.position.y < minCamY) world.camera.position.y = minCamY;

    this.applyLookAt(world, state);
  }

  private applyLookAt(world: World, state: GameState): void {
    const player = world.player!;
    const yaw = world.yaw;
    const px = player.position.x;
    const py = player.position.y;
    const pz = player.position.z;

    if (state.biome === 'mountain') {
      world.camera.lookAt(
        px + Math.sin(yaw) * 7,
        py + 4.2,
        pz + Math.cos(yaw) * 7,
      );
      return;
    }

    if (state.biome === 'rainforest') {
      world.camera.lookAt(
        px + Math.sin(yaw) * 9,
        py + 2.4,
        pz + Math.cos(yaw) * 9,
      );
      return;
    }

    if (state.biome === 'volcano') {
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const tx = px + fx * 9;
      const tz = pz + fz * 9;
      const ty = py + 4.2;
      const vx = -px;
      const vz = -pz;
      const vd = Math.sqrt(vx * vx + vz * vz) || 1;
      const facing = Math.max(0, (fx * vx + fz * vz) / vd);
      const w = facing * (1 - smoothstep(45, 115, vd));
      world.camera.lookAt(lerp(tx, 0, w), lerp(ty, 5, w), lerp(tz, 26, w));
      return;
    }

    world.camera.lookAt(px, py + 2.2, pz);
  }
}
