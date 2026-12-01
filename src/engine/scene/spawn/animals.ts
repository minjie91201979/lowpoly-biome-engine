import { Vector3 } from 'three';
import { BIOMES } from '../../config/biomes';
import { PHYS } from '../../config/physics';
import { clamp, rand } from '../../core/math';
import { makeAnimal } from '../../presentation/AnimalView';
import { pushOutStatic } from '../../systems/Physics';
import type { AnimalEntity } from '../../world/entities';
import type { GameState } from '../../world/GameState';
import type { World } from '../../world/World';
import { isInLake } from '../plains/query';
import { isInIslandOcean, isInLavaChannel } from '../terrain/height';
import {
  inFarmRegion,
  inStableRegion,
  isOnVillagePath,
  villageBuildingDist,
} from '../village/query';

export function newFlockTarget(a: AnimalEntity): void {
  const hx = a.homeX ?? 0;
  const hz = a.homeZ ?? 50;
  const ang = rand(0, 6.28);
  const r = rand(16, 44);
  a.target.set(
    clamp(hx + Math.cos(ang) * r, -115, 115),
    0,
    clamp(hz + Math.sin(ang) * r, -115, 115),
  );
  a.wait = rand(0.4, 1.4);
}

export function respawnAnimals(world: World, state: GameState): void {
  const group = world.worldGroup;
  if (!group) return;

  for (const a of world.animals) group.remove(a.mesh);
  world.animals = [];
  world.flockLeader = null;

  const b = BIOMES[state.biome];
  let penguinTotal = 0;
  if (state.biome === 'ice') {
    for (let i = 0; i < state.animalCount; i++) {
      if (b.animals[i % b.animals.length]!.kind === 'penguin') penguinTotal++;
    }
  }
  const fcx = rand(-10, 10);
  const fcz = rand(40, 62);
  let pi = 0;

  for (let i = 0; i < state.animalCount; i++) {
    const spec = b.animals[i % b.animals.length]!;
    const isPenguin = state.biome === 'ice' && spec.kind === 'penguin';
    const mesh = makeAnimal(spec.kind, spec.color);
    const spot = new Vector3(rand(-150, 150), 0, rand(-150, 150));

    if (isPenguin) {
      const ang = pi * 2.39996;
      const rad = Math.sqrt(pi / Math.max(1, penguinTotal - 1)) * 17;
      spot.set(fcx + Math.cos(ang) * rad, 0, fcz + Math.sin(ang) * rad);
    }

    for (let t = 0; t < 8; t++) {
      const bad =
        (state.biome === 'plains' && isInLake(world, spot.x, spot.z, 2)) ||
        (state.biome === 'volcano' && isInLavaChannel(spot.x, spot.z, 2)) ||
        (state.biome === 'island' && isInIslandOcean(spot.x, spot.z, 1)) ||
        (state.biome === 'village' &&
          (isOnVillagePath(spot.x, spot.z, 2) ||
            villageBuildingDist(spot.x, spot.z) < 12 ||
            inFarmRegion(spot.x, spot.z, 2) ||
            inStableRegion(spot.x, spot.z, 2)));
      if (!bad) break;
      spot.set(rand(-150, 150), 0, rand(-150, 150));
    }

    pushOutStatic(world, spot, PHYS.animalR);
    mesh.position.set(spot.x, world.surfaceHeightAt(spot.x, spot.z), spot.z);
    group.add(mesh);

    const a: AnimalEntity = {
      mesh,
      kind: spec.kind,
      target: new Vector3(rand(-155, 155), 0, rand(-155, 155)),
      speed: isPenguin ? rand(2.0, 3.4) : rand(2.2, 4.4),
      wait: isPenguin ? 0 : rand(0, 2.2),
      phase: rand(0, 6.28),
    };

    if (isPenguin) {
      a.flock = true;
      a.penguinIndex = pi;
      a.homeX = fcx;
      a.homeZ = fcz;
      a.wobble = rand(0.11, 0.2);
      a.pace = rand(0.85, 1.2);
      a.walk = rand(0, 6.28);
      a.moving = 0;
      a.slotX = ((pi - 1) % 5 - 2) * 2.9 + rand(-0.5, 0.5);
      a.slotZ = -(3.2 + Math.floor(Math.max(0, pi - 1) / 5) * 2.8) + rand(-0.6, 0.6);
      if (pi === 0) {
        a.isLeader = true;
        a.speed = rand(1.8, 2.5);
        world.flockLeader = a;
        newFlockTarget(a);
      }
      pi++;
    }

    world.animals.push(a);
  }
}
