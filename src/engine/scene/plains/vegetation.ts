import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  InstancedMesh,
  MeshStandardMaterial,
  type BufferGeometry,
  type Group,
} from 'three';
import { BIOMES } from '../../config/biomes';
import { clamp, hash2, rand } from '../../core/math';
import type { World } from '../../world/World';
import { isInLake, isOnRoad, sampleXZ } from './query';

function canopyGeometry(kind: string): BufferGeometry {
  switch (kind) {
    case 'round':
      return new DodecahedronGeometry(2.6, 0);
    case 'pine':
      return new ConeGeometry(2.2, 5.5, 6);
    default:
      return new DodecahedronGeometry(2.6, 0);
  }
}

function makeGrassBlade(bendX: number, bendZ: number): BufferGeometry {
  const h = 1.3;
  const geo = new ConeGeometry(0.19, h, 3, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = clamp((pos.getY(i) + h * 0.5) / h, 0, 1);
    const curve = t * t;
    pos.setX(i, pos.getX(i) + bendX * curve);
    pos.setZ(i, pos.getZ(i) + bendZ * curve);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** plains 植被：树 + 成簇草 + 岩石 */
export function buildPlainsVegetation(world: World, group: Group): void {
  const b = BIOMES.plains;
  const n = b.treeCount;
  const trunkH = 4.4;
  const trunkGeo = new CylinderGeometry(0.32, 0.48, trunkH, 5);
  const trunkMat = new MeshStandardMaterial({ color: b.trunk, flatShading: true, roughness: 1 });
  const canopyGeo = canopyGeometry(b.tree);
  const canopyMat = new MeshStandardMaterial({
    color: b.treeColor,
    flatShading: true,
    roughness: 1,
  });
  const branchGeo = new CylinderGeometry(0.1, 0.16, 1, 4);
  const trunks = new InstancedMesh(trunkGeo, trunkMat, n);
  const canopies = new InstancedMesh(canopyGeo, canopyMat, n);
  const branches = new InstancedMesh(branchGeo, trunkMat, n * 3);

  const treeSpots: Array<[number, number]> = [];
  let bi = 0;
  for (let k = 0; k < n; k++) {
    let x: number;
    let z: number;
    if (Math.random() < 0.42 && treeSpots.length) {
      const anchor = treeSpots[Math.floor(Math.random() * treeSpots.length)]!;
      const a = rand(0, 6.28);
      const r = rand(2.4, 5.5);
      x = anchor[0] + Math.cos(a) * r;
      z = anchor[1] + Math.sin(a) * r;
      if (isOnRoad(x, z, 3) || isInLake(world, x, z, 3)) {
        [x, z] = sampleXZ(world, 3.5);
      }
    } else {
      [x, z] = sampleXZ(world, 3.5);
    }
    treeSpots.push([x, z]);
    const y = world.heightAt(x, z);
    const s = Math.pow(rand(0.35, 1), 0.85) * 1.8;
    world.addCollider(x, z, 0.46 * s + 0.16, y + trunkH * s);
    const crown = rand(1.15, 1.7);
    const spin = rand(0, 6.28);

    world.dummy.position.set(x, y + trunkH * s * 0.5, z);
    world.dummy.rotation.set(0, spin, 0);
    world.dummy.scale.set(s, s, s);
    world.dummy.updateMatrix();
    trunks.setMatrixAt(k, world.dummy.matrix);

    world.dummy.position.set(x, y + trunkH * s + 1.4 * s * crown, z);
    world.dummy.rotation.set(0, spin, 0);
    world.dummy.scale.set(s * crown, s * crown, s * crown);
    world.dummy.updateMatrix();
    canopies.setMatrixAt(k, world.dummy.matrix);
    world.addPlatform(x, z, Math.max(0.9, 2.4 * s * crown * 0.65), y + trunkH * s + 1.4 * s * crown + 2.6 * s * crown * 0.75);

    for (let j = 0; j < 3; j++) {
      const ba = spin + (j * Math.PI * 2) / 3 + rand(-0.3, 0.3);
      const bl = rand(0.9, 1.6) * s;
      const by = y + trunkH * s * rand(0.55, 0.85);
      world.dummy.position.set(x + Math.cos(ba) * bl * 0.3, by, z + Math.sin(ba) * bl * 0.3);
      world.dummy.rotation.set(Math.sin(ba) * 0.6, ba, -Math.cos(ba) * 0.6);
      world.dummy.scale.set(s, bl, s);
      world.dummy.updateMatrix();
      branches.setMatrixAt(bi++, world.dummy.matrix);
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  branches.count = bi;
  branches.instanceMatrix.needsUpdate = true;
  group.add(trunks, canopies, branches);

  // 草丛成簇
  const gc = b.grassCount;
  const bends: Array<[number, number]> = [
    [0.3, 0.06],
    [-0.2, 0.26],
    [0.08, -0.29],
  ];
  const per = Math.ceil(gc / bends.length);
  const grassMeshes = bends.map(
    ([bx, bz]) =>
      new InstancedMesh(
        makeGrassBlade(bx, bz),
        new MeshStandardMaterial({
          color: b.grassColor,
          flatShading: true,
          roughness: 1,
          side: DoubleSide,
        }),
        per,
      ),
  );
  const counts = [0, 0, 0];
  const tmp = new Color();
  const patchCount = Math.ceil(gc / 11);
  for (let pc = 0; pc < patchCount; pc++) {
    const pcx = rand(-183, 183);
    const pcz = rand(-183, 183);
    const pn = Math.floor(rand(6, 15));
    for (let pj = 0; pj < pn; pj++) {
      const total = counts[0]! + counts[1]! + counts[2]!;
      if (total >= gc) break;
      const gi2 = total % 3;
      const a = rand(0, 6.28);
      const rr = rand(0, 3.6);
      let gx = pcx + Math.cos(a) * rr;
      let gz = pcz + Math.sin(a) * rr;
      if (isOnRoad(gx, gz, 1) || isInLake(world, gx, gz, 1)) {
        [gx, gz] = sampleXZ(world, 1.5);
      }
      const gy = world.heightAt(gx, gz);
      const gh2 = rand(0.38, 1.5);
      world.dummy.position.set(gx, gy + 0.55 * gh2, gz);
      world.dummy.rotation.set(rand(-0.16, 0.16), rand(0, 6.28), rand(-0.16, 0.16));
      world.dummy.scale.set(rand(0.7, 1.3), gh2, rand(0.7, 1.3));
      world.dummy.updateMatrix();
      grassMeshes[gi2]!.setMatrixAt(counts[gi2]!, world.dummy.matrix);
      world.addPlatform(gx, gz, 0.3, gy + 1.2 * gh2);
      const gshade = 0.7 + hash2(Math.floor(gx * 3), Math.floor(gz * 3)) * 0.48;
      const warm = gh2 > 1.1 ? 0.07 : 0;
      grassMeshes[gi2]!.setColorAt(
        counts[gi2]!,
        tmp.setRGB(clamp(gshade * 0.88 + warm, 0, 1.2), clamp(gshade, 0, 1.2), gshade * 0.68),
      );
      counts[gi2]!++;
    }
  }
  for (let gi = 0; gi < grassMeshes.length; gi++) {
    grassMeshes[gi]!.count = counts[gi]!;
    grassMeshes[gi]!.instanceMatrix.needsUpdate = true;
    if (grassMeshes[gi]!.instanceColor) grassMeshes[gi]!.instanceColor!.needsUpdate = true;
    group.add(grassMeshes[gi]!);
  }

  // 岩石
  const rc = b.rockCount;
  const rocks = new InstancedMesh(
    new DodecahedronGeometry(1.5, 0),
    new MeshStandardMaterial({ color: b.rockColor, flatShading: true, roughness: 1 }),
    rc,
  );
  for (let k = 0; k < rc; k++) {
    const [x, z] = sampleXZ(world, 1.5);
    const s = rand(0.6, 2.1);
    const ry = world.heightAt(x, z);
    world.addCollider(x, z, 1.25 * s, ry + 1.55 * s);
    world.addPlatform(x, z, 1.1 * s, ry + 1.5 * s);
    world.dummy.position.set(x, ry + 0.4 * s, z);
    world.dummy.rotation.set(rand(0, 1), rand(0, 6.28), rand(0, 1));
    world.dummy.scale.set(s, s * 0.75, s);
    world.dummy.updateMatrix();
    rocks.setMatrixAt(k, world.dummy.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  group.add(rocks);
}
