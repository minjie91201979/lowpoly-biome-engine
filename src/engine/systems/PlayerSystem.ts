import { computeGearBonuses } from '../config/gear';
import { JUMP, PHYS } from '../config/physics';
import { clamp, lerp } from '../core/math';
import { PLAYER_HIPS_Y } from '../presentation/PlayerView';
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
  private idleT = 0;

  update(dt: number, world: World, state: GameState, input: Input): void {
    const player = world.player;
    if (!player) return;
    if (state.hp <= 0 || state.cutsceneLock || state.backpackOpen || state.skillsOpen) {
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
    const speedMul = 1 + computeGearBonuses(state.equipped).speedAdd;
    const speed = (sprint ? 22 : 11) * speedMul;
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

    this.idleT += dt;
    const moving = onIce
      ? clamp(world.playerVel.length() / 7, 0, 1) * 1.2
      : Math.abs(forward) + Math.abs(strafe) * 0.5;
    this.applyPose(dt, world, moving, world.jump.airborne);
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

    const px = player.position.x;
    const pz = player.position.z;
    const ground = world.surfaceHeightAt(px, pz);
    const bob = moving > 0 ? Math.abs(Math.sin(world.walkPhase)) * 0.09 : 0;

    if (world.jump.airborne) {
      const prevY = player.position.y;
      world.jump.vy -= JUMP.gravity * dt;
      const nextY = prevY + world.jump.vy * dt;
      const sup = supportHeightAt(world, px, pz, nextY, prevY);
      if (world.jump.vy <= 0 && nextY <= sup.y + PHYS.footY) {
        player.position.y = sup.y + PHYS.footY;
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
        const footY = baseY + bob + PHYS.footY;
        player.position.y = lerp(player.position.y, footY, clamp(dt * 18, 0, 1));
        world.jump.count = 0;
      }
    }

    this.prevKeys = { ...input.keys };
  }

  private applyPose(dt: number, world: World, moving: number, airborne: boolean): void {
    const rig = world.playerRig;
    if (!rig) return;
    const k = clamp(dt * 10, 0, 1);
    const breath = Math.sin(this.idleT * 1.7) * 0.03;
    const walk = world.walkPhase;
    const amp = moving > 0 && !airborne ? Math.min(1, moving) : 0;

    rig.hips.position.y = lerp(
      rig.hips.position.y,
      PLAYER_HIPS_Y + (amp > 0 ? Math.abs(Math.sin(walk)) * 0.05 : breath),
      k,
    );
    rig.spine.rotation.x = lerp(rig.spine.rotation.x, breath * 0.8 + (airborne ? -0.12 : 0), k);
    rig.chest.rotation.y = lerp(rig.chest.rotation.y, Math.sin(walk) * amp * 0.08, k);
    rig.head.rotation.x = lerp(rig.head.rotation.x, -breath * 0.4, k);

    const thighSwing = Math.sin(walk) * amp * 0.7;
    const lThigh = airborne ? 0.55 : thighSwing;
    const rThigh = airborne ? 0.55 : -thighSwing;
    rig.thighL.rotation.x = lerp(rig.thighL.rotation.x, lThigh, k);
    rig.thighR.rotation.x = lerp(rig.thighR.rotation.x, rThigh, k);
    rig.shinL.rotation.x = lerp(
      rig.shinL.rotation.x,
      airborne ? 0.85 : Math.max(0.08, -Math.sin(walk) * amp) * 0.95,
      k,
    );
    rig.shinR.rotation.x = lerp(
      rig.shinR.rotation.x,
      airborne ? 0.85 : Math.max(0.08, Math.sin(walk) * amp) * 0.95,
      k,
    );

    if (world.playerAttacking) return;

    const armSwing = Math.sin(walk) * amp * 0.7;
    rig.upperArmL.rotation.x = lerp(rig.upperArmL.rotation.x, airborne ? -0.55 : -armSwing, k);
    rig.upperArmR.rotation.x = lerp(rig.upperArmR.rotation.x, airborne ? -0.55 : armSwing, k);
    rig.upperArmL.rotation.z = lerp(rig.upperArmL.rotation.z, airborne ? 0.45 : 0.22, k);
    rig.upperArmR.rotation.z = lerp(rig.upperArmR.rotation.z, airborne ? -0.45 : -0.22, k);
    rig.forearmL.rotation.x = lerp(rig.forearmL.rotation.x, airborne ? -0.35 : -0.12 - Math.max(0, armSwing) * 0.25, k);
    rig.forearmR.rotation.x = lerp(rig.forearmR.rotation.x, airborne ? -0.35 : -0.12 - Math.max(0, -armSwing) * 0.25, k);
  }

  private startJump(world: World): void {
    if (world.jump.count >= JUMP.maxCount) return;
    world.jump.vy = world.jump.count === 0 ? JUMP.impulse : JUMP.doubleImpulse;
    world.jump.count += 1;
    world.jump.airborne = true;
    world.jump.support = null;
  }
}
