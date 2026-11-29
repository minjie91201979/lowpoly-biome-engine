import {
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  SphereGeometry,
  type Group,
} from 'three';
import { pick, rand } from '../../core/math';
import type { World } from '../../world/World';
import { isInLake, isOnRoad } from './query';

export function buildFlowers(world: World, group: Group): void {
  const centers: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 22; i++) {
    let x = 0;
    let z = 0;
    let tries = 0;
    do {
      x = rand(-180, 180);
      z = rand(-180, 180);
      tries++;
    } while ((isOnRoad(x, z, 4) || isInLake(world, x, z, 4)) && tries < 12);
    if (!isOnRoad(x, z, 4) && !isInLake(world, x, z, 4)) centers.push({ x, z });
  }

  const flowers: Array<{ x: number; z: number; s: number }> = [];
  for (const c of centers) {
    const n = Math.floor(rand(7, 14));
    for (let j = 0; j < n; j++) {
      const a = rand(0, 6.28);
      const r = rand(0, 4.5);
      flowers.push({
        x: c.x + Math.cos(a) * r,
        z: c.z + Math.sin(a) * r,
        s: rand(0.7, 1.3),
      });
    }
  }

  const stems = new InstancedMesh(
    new CylinderGeometry(0.04, 0.05, 0.7, 4),
    new MeshStandardMaterial({ color: 0x3f9a48, flatShading: true, roughness: 1 }),
    flowers.length,
  );
  const petals = new InstancedMesh(
    new DodecahedronGeometry(0.32, 0),
    new MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1 }),
    flowers.length,
  );
  const cores = new InstancedMesh(
    new SphereGeometry(0.12, 5, 4),
    new MeshStandardMaterial({ color: 0xffd23f, flatShading: true, roughness: 1 }),
    flowers.length,
  );
  const colors = [0xff7ba8, 0xffffff, 0xffd45e, 0xb98cff, 0xff8f5e];
  const tmp = new Color();

  for (let k = 0; k < flowers.length; k++) {
    const f = flowers[k]!;
    const y = world.heightAt(f.x, f.z);
    const s = f.s;
    world.addPlatform(f.x, f.z, 0.32 * s + 0.35, y + 0.96 * s);

    world.dummy.position.set(f.x, y + 0.35 * s, f.z);
    world.dummy.rotation.set(0, rand(0, 6.28), 0);
    world.dummy.scale.set(s, s, s);
    world.dummy.updateMatrix();
    stems.setMatrixAt(k, world.dummy.matrix);

    world.dummy.position.set(f.x, y + 0.78 * s, f.z);
    world.dummy.rotation.set(rand(-0.3, 0.3), rand(0, 6.28), 0);
    world.dummy.scale.set(s, s * 0.55, s);
    world.dummy.updateMatrix();
    petals.setMatrixAt(k, world.dummy.matrix);
    petals.setColorAt(k, tmp.setHex(pick(colors)));

    world.dummy.position.set(f.x, y + 0.86 * s, f.z);
    world.dummy.rotation.set(0, 0, 0);
    world.dummy.scale.set(s, s, s);
    world.dummy.updateMatrix();
    cores.setMatrixAt(k, world.dummy.matrix);
  }

  stems.instanceMatrix.needsUpdate = true;
  petals.instanceMatrix.needsUpdate = true;
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
  cores.instanceMatrix.needsUpdate = true;
  group.add(stems, petals, cores);
}
