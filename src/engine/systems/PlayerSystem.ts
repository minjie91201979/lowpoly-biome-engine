import { JUMP, PHYS } from '../config/physics';
import { clamp, lerp } from '../core/math';
import type { Input } from '../input/Input';
import { spawnFootprint } from '../scene/ice/footprints';
import { isOnIce } from '../scene/terrain/height';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import { moveWithCollision, platformContains, supportHeightAt } from './Physics';

export class PlayerSystem {
  readonly name = 'PlayerSystem';
  private prevKeys: Record<string, boolean> = {};
  private footStepIndex = 0;

  update(dt: number, world: World, state: GameState, input: Input): void {
    const player = world.player;
    if (!player) return;
    if (state.hp <= 0) {
      this.prevKeys = { ...input.keys };
      return;
    }

    if (input.consumeJustPressed('Space', this.prevKeys)) {
      this.startJump(world);
    }

    world.yaw += input.yawDelta;
    world.pitch = clamp(world.pitch + input.pitchDelta, -0.75, 1.1);

    const turn =
      (input.keys.KeyA || input.keys.ArrowLeft ? 1 : 0) -
      (input.keys.KeyD || input.keys.ArrowRight ? 1 : 0);
    const forward =
      (input.keys.KeyW || input.keys.ArrowUp ? 1 : 0) -
      (input.keys.KeyS || input.keys.ArrowDown ? 1 : 0);
    const strafe = (input.keys.KeyE ? 1 : 0) - (input.keys.KeyQ ? 1 : 0);
    world.yaw += turn * dt * 2.0;

    const sprint = !!(input.keys.ShiftLeft || input.keys.ShiftRight);
    const speed = sprint ? 22 : 11;
    let inputX = Math.sin(world.yaw) * forward + Math.cos(world.yaw) * strafe;
    let inputZ = Math.cos(world.yaw) * forward - Math.sin(world.yaw) * strafe;
    const il = Math.sqrt(inputX * inputX + inputZ * inputZ);
    if (il > 1) {
      inputX /= il;
      inputZ /= il;
    }

    const onIce = state.biome === 'ice' && isOnIce(player.position.x, player.position.z, 0.6);
    if (onIce) {
      const accel = sprint ? 42 : 30;
      world.playerVel.x += inputX * accel * dt;
      world.playerVel.y += inputZ * accel * dt;
      world.playerVel.multiplyScalar(Math.exp(-0.45 * dt));
      const vmax = sprint ? 30 : 22;
      if (world.playerVel.length() > vmax) world.playerVel.setLength(vmax);
    } else {
      world.playerVel.multiplyScalar(Math.exp(-14 * dt));
      if (world.playerVel.length() < 0.2) world.playerVel.set(0, 0);
    }

    const dx = (onIce ? world.playerVel.x : inputX * speed + world.playerVel.x) * dt;
    const dz = (onIce ? world.playerVel.y : inputZ * speed + world.playerVel.y) * dt;
    moveWithCollision(world, player.position, dx, dz, PHYS.playerR, player, {
      icePass: state.biome === 'ice',
    });
    player.rotation.y = world.yaw;

    const moving = onIce
      ? clamp(world.playerVel.length() / 7, 0, 1) * 1.2
      : Math.abs(forward) + Math.abs(strafe) * 0.5;
    if (moving > 0) {
      const prevStep = Math.floor(world.walkPhase / Math.PI);
      world.walkPhase += dt * moving * 9;
      if (
        state.biome === 'ice' &&
        !onIce &&
        Math.floor(world.walkPhase / Math.PI) !== prevStep
      ) {
        this.footStepIndex++;
        spawnFootprint(
          world,
          player.position.x,
          player.position.z,
          this.footStepIndex % 2 === 0 ? 1 : -1,
        );
      }
    }

    for (let i = 0; i < world.playerLegs.length; i++) {
      const leg = world.playerLegs[i]!;
      const targetLeg = Math.sin(world.walkPhase + i * Math.PI) * (moving > 0 ? 0.55 : 0);
      leg.rotation.x = lerp(leg.rotation.x, targetLeg, clamp(dt * 10, 0, 1));
      const kp = leg.userData.knee as { rotation: { x: number } } | undefined;
      if (kp) {
        const targetBend = Math.max(0, leg.rotation.x) * 0.75;
        kp.rotation.x = lerp(kp.rotation.x, targetBend, clamp(dt * 12, 0, 1));
      }
    }

    const px = player.position.x;
    const pz = player.position.z;
    const ground = world.surfaceHeightAt(px, pz);
    const bob = moving > 0 ? Math.abs(Math.sin(world.walkPhase)) * 0.09 : 0;

    if (world.jump.airborne) {
      const prevY = player.position.y;
      world.jump.vy -= JUMP.gravity * dt;
      const nextY = prevY + world.jump.vy * dt;
      const sup = supportHeightAt(world, px, pz, nextY, prevY);
      if (world.jump.vy <= 0 && nextY <= sup.y + 0.14) {
        player.position.y = sup.y + 0.14;
        world.jump.vy = 0;
        world.jump.count = 0;
        world.jump.airborne = false;
        world.jump.support = sup.platform;
      } else {
        player.position.y = nextY;
        world.jump.support = null;
      }
    } else {
      if (world.jump.support && !platformContains(world.jump.support, px, pz)) {
        world.jump.support = null;
        if (player.position.y > ground + 0.5) {
          world.jump.airborne = true;
          world.jump.vy = 0;
          world.jump.count = 1;
        }
      }
      if (world.jump.airborne) {
        world.jump.vy -= JUMP.gravity * dt;
        player.position.y += world.jump.vy * dt;
      } else {
        const baseY = world.jump.support ? world.jump.support.top : ground;
        const footY = baseY + bob + 0.14;
        player.position.y = lerp(player.position.y, footY, clamp(dt * 18, 0, 1));
        world.jump.count = 0;
      }
    }

    this.prevKeys = { ...input.keys };
  }

  private startJump(world: World): void {
    if (world.jump.count >= JUMP.maxCount) return;
    world.jump.vy = world.jump.count === 0 ? JUMP.impulse : JUMP.doubleImpulse;
    world.jump.count += 1;
    world.jump.airborne = true;
    world.jump.support = null;
  }
}
