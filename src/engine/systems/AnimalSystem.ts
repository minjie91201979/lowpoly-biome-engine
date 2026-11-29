import { PHYS } from '../config/physics';
import { clamp, rand } from '../core/math';
import { newFlockTarget } from '../scene/spawn/animals';
import { isOnIce } from '../scene/terrain/height';
import type { AnimalEntity } from '../world/entities';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import { moveWithCollision } from './Physics';

function newTarget(a: AnimalEntity): void {
  a.target.set(rand(-155, 155), 0, rand(-155, 155));
  a.wait = rand(0, 2.2);
}

function movePenguinStep(
  world: World,
  state: GameState,
  a: AnimalEntity,
  ux: number,
  uz: number,
  dist: number,
  dt: number,
): void {
  const p = a.mesh.position;
  let step = Math.min(a.speed * state.animalSpeed * dt, dist);
  let sx = ux * step;
  let sz = uz * step;
  if (isOnIce(p.x, p.z, 0.3)) {
    a.slipX = (a.slipX || 0) * Math.exp(-1.2 * dt) + sx * 0.3;
    a.slipZ = (a.slipZ || 0) * Math.exp(-1.2 * dt) + sz * 0.3;
    sx += a.slipX;
    sz += a.slipZ;
  } else {
    a.slipX = 0;
    a.slipZ = 0;
  }
  const bx = p.x;
  const bz = p.z;
  moveWithCollision(world, p, sx, sz, PHYS.animalR, a.mesh, { icePass: true });
  const moved = Math.abs(p.x - bx) + Math.abs(p.z - bz);
  a.moving = moved > step * 0.2 ? 1 : 0;
  if (a.moving) {
    const want = Math.atan2(ux, uz);
    let diff = want - a.mesh.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    a.mesh.rotation.y += clamp(diff, -dt * 4.5, dt * 4.5);
  }
  if (moved < step * 0.15) {
    a.stuck = (a.stuck || 0) + dt;
    if (a.stuck > 0.8) {
      if (a.isLeader) newFlockTarget(a);
      a.stuck = 0;
    }
  } else a.stuck = 0;
}

function updatePenguin(world: World, state: GameState, a: AnimalEntity, dt: number, time: number): void {
  const p = a.mesh.position;
  if (a.isLeader) {
    if (a.wait! > 0) {
      a.wait! -= dt;
      a.moving = 0;
      return;
    }
    const ldx = a.target.x - p.x;
    const ldz = a.target.z - p.z;
    const ld = Math.sqrt(ldx * ldx + ldz * ldz);
    if (ld < 3) newFlockTarget(a);
    else movePenguinStep(world, state, a, ldx / ld, ldz / ld, ld, dt);
    return;
  }

  const leader = world.flockLeader;
  if (!leader || leader === a) return;
  const lp = leader.mesh.position;
  const ly = leader.mesh.rotation.y;
  const slotX = a.slotX ?? 0;
  const slotZ = a.slotZ ?? -3;
  const sx = slotX * Math.cos(ly) + slotZ * Math.sin(ly);
  const sz = -slotX * Math.sin(ly) + slotZ * Math.cos(ly);
  let tx = lp.x + sx + Math.sin(time * 0.45 + a.phase) * 0.9;
  let tz = lp.z + sz + Math.cos(time * 0.37 + a.phase) * 0.9;

  for (const o of world.animals) {
    if (o === a || !o.flock) continue;
    const ox = p.x - o.mesh.position.x;
    const oz = p.z - o.mesh.position.z;
    const d2 = ox * ox + oz * oz;
    if (d2 > 0.01 && d2 < 11.56) {
      const d = Math.sqrt(d2);
      const w = ((3.4 - d) * 1.6) / d;
      tx += ox * w;
      tz += oz * w;
    }
  }

  const dx = tx - p.x;
  const dz = tz - p.z;
  const dist = Math.sqrt(dx * dx + dz * dz);
  if (dist > 0.7) movePenguinStep(world, state, a, dx / dist, dz / dist, dist, dt);
  else a.moving = 0;

  for (const q of world.animals) {
    if (q === a || !q.flock) continue;
    const qx = p.x - q.mesh.position.x;
    const qz = p.z - q.mesh.position.z;
    const qd2 = qx * qx + qz * qz;
    if (qd2 > 0.01 && qd2 < 6.76) {
      const qd = Math.sqrt(qd2);
      const k = ((2.6 - qd) * 0.3) / qd;
      p.x += qx * k;
      p.z += qz * k;
    }
  }
}

function animatePenguin(world: World, state: GameState, a: AnimalEntity, dt: number): void {
  const p = a.mesh.position;
  const moving = a.moving ? 1 : 0;
  a.walk = (a.walk || 0) + dt * (moving ? 5.0 + a.speed * 0.5 : 0.9) * (a.pace || 1) * state.animalSpeed;
  const sw = Math.sin(a.walk);
  a.mesh.rotation.z = sw * (a.wobble || 0.15) * (moving ? 1 : 0.3);
  a.mesh.rotation.x = Math.sin(a.walk * 2) * 0.03 * moving;
  p.y = world.surfaceHeightAt(p.x, p.z) + Math.abs(sw) * 0.07 * moving;

  const legs = a.mesh.userData.legs as Array<{ rotation: { x: number }; position: { y: number } }>;
  for (let j = 0; j < legs.length; j++) {
    const ph = sw * (j === 0 ? 1 : -1);
    legs[j]!.rotation.x = ph * 0.45 * moving;
    legs[j]!.position.y = 0.2 + Math.max(0, ph) * 0.1 * moving;
  }
  const wings = a.mesh.userData.penguinWings as
    | Array<{ pivot: { rotation: { z: number; x: number } }; side: number }>
    | undefined;
  if (wings) {
    for (const wg of wings) {
      wg.pivot.rotation.z = wg.side * (0.18 + 0.24 * moving + sw * 0.16 * moving);
      wg.pivot.rotation.x = Math.sin(a.walk + wg.side) * 0.12 * moving;
    }
  }
}

export class AnimalSystem {
  readonly name = 'AnimalSystem';

  update(dt: number, world: World, state: GameState, time: number): void {
    for (const a of world.animals) {
      const p = a.mesh.position;
      if (a.flock) {
        updatePenguin(world, state, a, dt, time);
        animatePenguin(world, state, a, dt);
        continue;
      }

      if (a.wait > 0) {
        a.wait -= dt;
      } else {
        const dx = a.target.x - p.x;
        const dz = a.target.z - p.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 2.5) newTarget(a);
        else {
          let step = Math.min(a.speed * state.animalSpeed * dt, dist);
          let sx = (dx / dist) * step;
          let sz = (dz / dist) * step;
          if (state.biome === 'ice' && isOnIce(p.x, p.z, 0.3)) {
            a.slipX = (a.slipX || 0) * Math.exp(-1.2 * dt) + sx * 0.3;
            a.slipZ = (a.slipZ || 0) * Math.exp(-1.2 * dt) + sz * 0.3;
            sx += a.slipX;
            sz += a.slipZ;
          } else {
            a.slipX = 0;
            a.slipZ = 0;
          }
          const bxp = p.x;
          const bzp = p.z;
          moveWithCollision(world, p, sx, sz, PHYS.animalR, a.mesh, {
            icePass: state.biome === 'ice',
          });
          if (Math.abs(p.x - bxp) + Math.abs(p.z - bzp) < step * 0.15) {
            a.stuck = (a.stuck || 0) + dt;
            if (a.stuck > 0.8) {
              newTarget(a);
              a.stuck = 0;
            }
          } else a.stuck = 0;
          a.mesh.rotation.y = Math.atan2(dx, dz);
        }
      }
      p.y = world.surfaceHeightAt(p.x, p.z);
      const legs = a.mesh.userData.legs as Array<{ rotation: { x: number } }> | undefined;
      if (!legs) continue;
      for (let j = 0; j < legs.length; j++) {
        legs[j]!.rotation.x =
          Math.sin(time * 7 * state.animalSpeed + a.phase + j * Math.PI) * 0.35;
      }
    }
  }
}
