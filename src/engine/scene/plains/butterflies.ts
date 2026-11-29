import {
  BoxGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  type Group as ThreeGroup,
} from 'three';
import { pick, rand } from '../../core/math';
import type { World } from '../../world/World';
import { isInLake, isOnRoad } from './query';

function makeButterfly(): Group {
  const g = new Group();
  const body = new Mesh(
    new IcosahedronGeometry(0.14, 0),
    new MeshStandardMaterial({ color: 0x4a3a32, flatShading: true, roughness: 1 }),
  );
  body.scale.set(0.6, 0.6, 1.6);
  g.add(body);
  const wingMat = new MeshStandardMaterial({
    color: pick([0xffb3d1, 0xffe08a, 0xc7a6ff, 0xffffff]),
    flatShading: true,
    roughness: 1,
    side: DoubleSide,
  });
  const wings: Array<{ pivot: Group; side: number }> = [];
  for (let s = -1; s <= 1; s += 2) {
    const pivot = new Group();
    pivot.position.x = s * 0.1;
    const wing = new Mesh(new BoxGeometry(0.65, 0.05, 0.48), wingMat);
    wing.position.x = s * 0.34;
    pivot.add(wing);
    g.add(pivot);
    wings.push({ pivot, side: s });
  }
  g.userData.wings = wings;
  return g;
}

export function buildButterflies(world: World, group: ThreeGroup): void {
  for (let i = 0; i < 18; i++) {
    let x = 0;
    let z = 0;
    let tries = 0;
    do {
      x = rand(-170, 170);
      z = rand(-170, 170);
      tries++;
    } while ((isOnRoad(x, z, 2) || isInLake(world, x, z, 2)) && tries < 10);

    const mesh = makeButterfly();
    group.add(mesh);
    world.butterflies.push({
      mesh,
      cx: x,
      cz: z,
      radius: rand(4, 14),
      angle: rand(0, 6.28),
      speed: rand(0.6, 1.4),
      height: rand(1.4, 3.4),
      phase: rand(0, 6.28),
      wings: mesh.userData.wings as Array<{ pivot: Group; side: number }>,
    });
  }
}
