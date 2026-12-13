/** 通用植被：树 / 草 / 石（plains 仍走专用模块） */
import {
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  type BufferGeometry,
  type Group,
} from 'three';
import { BIOMES } from '../../config/biomes';
import { MT_ROAD } from '../../config/geo';
import { rand } from '../../core/math';
import type { BiomeId } from '../../types';
import type { World } from '../../world/World';
import {
  isInIslandOcean,
  isInLavaChannel,
  isOnIce,
  mountainRoadInfo,
  rfInRiver,
} from '../terrain/height';
import {
  inFarmRegion,
  inStableRegion,
  isOnVillagePath,
  villageBuildingDist,
} from '../village/query';
import { buildJungleFlora, buildJungleTrees, buildRainforestVines } from './jungle';

function canopyGeometry(kind: string): BufferGeometry {
  switch (kind) {
    case 'pine':
    case 'snowpine':
      return new ConeGeometry(2.2, 5.5, 6);
    case 'jungle':
      return new DodecahedronGeometry(3.6, 0);
    case 'cactus':
      return new CylinderGeometry(0.55, 0.72, 4.4, 6);
    case 'burnt':
      return new ConeGeometry(1.4, 3.8, 5);
    case 'palm':
      return new ConeGeometry(2.8, 1.2, 5);
    default:
      return new DodecahedronGeometry(2.6, 0);
  }
}

function blocked(biome: BiomeId, world: World, x: number, z: number, pad: number): boolean {
  if (biome === 'mountain') {
    return Math.abs(mountainRoadInfo(x, z).offset) < MT_ROAD.width * 0.5 + 2 + pad;
  }
  if (biome === 'volcano') {
    return isInLavaChannel(x, z, pad + 2) || Math.sqrt(x * x + (z - 58) * (z - 58)) < 24 + pad;
  }
  if (biome === 'rainforest') return rfInRiver(x, z, pad + 2);
  if (biome === 'ice') return isOnIce(x, z, pad + 3);
  if (biome === 'canyon') {
    return world.bridges.some(
      (br) =>
        x > br.x1 - pad &&
        x < br.x2 + pad &&
        Math.abs(z - br.z) < br.width * 0.5 + pad,
    );
  }
  if (biome === 'village') {
    if (
      isOnVillagePath(x, z, pad) ||
      villageBuildingDist(x, z) < 10 + pad ||
      inFarmRegion(x, z, pad) ||
      inStableRegion(x, z, pad)
    ) {
      return true;
    }
    // 无缝北向走廊不种树，避免堵路
    if (world.overworldActive && z > 112 && Math.abs(x) < 18) return true;
    return false;
  }
  if (biome === 'island') return isInIslandOcean(x, z, pad);
  return false;
}

function sampleXZ(biome: BiomeId, world: World, pad: number): [number, number] {
  let x = rand(-185, 185);
  let z = rand(-185, 185);
  let tries = 0;
  while (blocked(biome, world, x, z, pad) && tries < 12) {
    x = rand(-185, 185);
    z = rand(-185, 185);
    tries++;
  }
  if (blocked(biome, world, x, z, pad)) return [900, 900];
  if (biome === 'mountain' && world.heightAt(x, z) > 36) return [900, 900];
  return [x, z];
}

export function buildBiomeVegetation(biome: BiomeId, world: World, group: Group): void {
  if (biome === 'plains') return;
  const b = BIOMES[biome];

  if (biome === 'rainforest') {
    buildJungleTrees(world, group);
    buildRainforestVines(world, group);
    buildJungleFlora(world, group);
  } else {
    const n = b.treeCount;
    const trunkH = biome === 'volcano' ? 3 : 4.4;
    const isSnowy = biome === 'ice' || biome === 'mountain';
    const LAYERS = biome === 'mountain' ? 4 : 5;

    const trunkGeo = new CylinderGeometry(0.32, 0.48, trunkH, 5);
    const trunkMat = new MeshStandardMaterial({ color: b.trunk, flatShading: true, roughness: 1 });
    const canopyGeo = isSnowy ? new ConeGeometry(1, 1, 6) : canopyGeometry(b.tree);
    const canopyMat = new MeshStandardMaterial({
      color: b.treeColor,
      flatShading: true,
      roughness: 1,
    });
    const trunks = new InstancedMesh(trunkGeo, trunkMat, n);
    const canopies = new InstancedMesh(canopyGeo, canopyMat, isSnowy ? n * LAYERS : n);
    const branchGeo = new CylinderGeometry(0.1, 0.16, 1, 4);
    const branches = new InstancedMesh(branchGeo, trunkMat, n * 3);
    const snowMat = new MeshStandardMaterial({ color: 0xeaf6ff, flatShading: true, roughness: 0.95 });
    const snowLayers = isSnowy
      ? new InstancedMesh(new ConeGeometry(1, 1, 6), snowMat, n * LAYERS)
      : null;

    let ci = 0;
    let bi = 0;
    for (let k = 0; k < n; k++) {
      let [x, z] = sampleXZ(biome, world, 3.5);
      if (biome === 'mountain' && Math.hypot(x - 122, z - 74) < 38) {
        x = 900;
        z = 900;
      }
      const y = world.heightAt(x, z);
      const s = Math.pow(rand(0.35, 1), 0.85) * (biome === 'mountain' ? 1.15 : 1.8);
      world.addCollider(x, z, 0.46 * s + 0.16, y + trunkH * s);
      const crown = biome === 'mountain' ? rand(0.72, 1.05) : rand(1.15, 1.7);
      const spin = rand(0, 6.28);

      world.dummy.position.set(x, y + trunkH * s * 0.5, z);
      world.dummy.rotation.set(0, spin, 0);
      world.dummy.scale.set(s, s, s);
      world.dummy.updateMatrix();
      trunks.setMatrixAt(k, world.dummy.matrix);

      if (isSnowy && snowLayers) {
        const baseY = y + trunkH * s * 0.5;
        for (let ly = 0; ly < LAYERS; ly++) {
          const lt = ly / (LAYERS - 1);
          const lr =
            (biome === 'mountain' ? 1.7 - 1.2 * lt : 2.5 - 1.75 * lt) *
            s *
            crown *
            rand(0.92, 1.08);
          const lh = (biome === 'mountain' ? 1.35 - 0.3 * lt : 1.5 - 0.45 * lt) * s * crown;
          const lyy =
            baseY +
            (biome === 'mountain' ? 0.2 + ly * 1.15 : 0.25 + ly * 1.15) * s * crown +
            rand(-0.12, 0.12) * s * crown;
          const lrot = spin + ly * 0.42 + rand(-0.25, 0.25);
          const loff = rand(-0.18, 0.18) * s * crown;
          const lx = x + Math.cos(lrot) * loff;
          const lz = z + Math.sin(lrot) * loff;
          world.dummy.position.set(lx, lyy, lz);
          world.dummy.rotation.set(0, lrot, 0);
          world.dummy.scale.set(lr, lh, lr);
          world.dummy.updateMatrix();
          canopies.setMatrixAt(ci, world.dummy.matrix);
          world.addPlatform(lx, lz, Math.max(0.5, lr * 0.45), lyy + lh * 0.35);
          const snowFrac = biome === 'mountain' ? 0.3 : 0.42;
          world.dummy.position.set(lx, lyy + lh * (1 - snowFrac) * 0.5, lz);
          world.dummy.scale.set(lr * snowFrac * 1.06, lh * snowFrac, lr * snowFrac * 1.06);
          world.dummy.updateMatrix();
          snowLayers.setMatrixAt(ci, world.dummy.matrix);
          ci++;
        }
      } else {
        const pineScaleY = b.tree === 'pine' ? 1.15 : 1;
        world.dummy.position.set(x, y + trunkH * s + 1.4 * s * crown, z);
        world.dummy.rotation.set(0, spin, 0);
        world.dummy.scale.set(s * crown, s * pineScaleY * crown, s * crown);
        world.dummy.updateMatrix();
        canopies.setMatrixAt(k, world.dummy.matrix);
        const crownHalf =
          b.tree === 'pine'
            ? 2.75 * 1.15 * s * crown
            : b.tree === 'round'
              ? 2.6 * s * crown
              : b.tree === 'burnt'
                ? 1.9 * s * crown
                : 2.2 * s * crown;
        const crownR2 = (b.tree === 'pine' ? 2.0 : 2.4) * s * crown * 0.65;
        world.addPlatform(
          x,
          z,
          Math.max(0.9, crownR2),
          y + trunkH * s + 1.4 * s * crown + crownHalf * 0.75,
        );
      }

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
    if (isSnowy) canopies.count = ci;
    canopies.instanceMatrix.needsUpdate = true;
    branches.count = bi;
    branches.instanceMatrix.needsUpdate = true;
    group.add(trunks, canopies, branches);
    if (snowLayers) {
      snowLayers.instanceMatrix.needsUpdate = true;
      group.add(snowLayers);
    }
  }

  // 草
  const gc = b.grassCount;
  const gGeo =
    biome === 'rainforest'
      ? new ConeGeometry(0.85, 2.9, 4)
      : new ConeGeometry(0.42, 1.5, 3);
  const grass = new InstancedMesh(
    gGeo,
    new MeshStandardMaterial({
      color: biome === 'rainforest' ? 0x59b83f : b.grassColor,
      flatShading: true,
      roughness: 1,
    }),
    gc,
  );
  for (let k = 0; k < gc; k++) {
    const [x, z] = sampleXZ(biome, world, 1.5);
    const s = rand(0.6, biome === 'rainforest' ? 2.1 : 1.5);
    const gy = world.heightAt(x, z);
    if (biome === 'rainforest') {
      world.dummy.position.set(x, gy + 1.3, z);
      world.dummy.rotation.set(rand(-0.1, 0.1), rand(0, 6.28), rand(-0.1, 0.1));
      world.dummy.scale.set(s, s, s);
      world.dummy.updateMatrix();
      grass.setMatrixAt(k, world.dummy.matrix);
      world.addPlatform(x, z, 0.45 * s + 0.25, gy + 1.3 + 1.4 * s);
    } else {
      world.dummy.position.set(x, gy + 0.7, z);
      world.dummy.rotation.set(0, rand(0, 6.28), 0);
      world.dummy.scale.set(s, s, s);
      world.dummy.updateMatrix();
      grass.setMatrixAt(k, world.dummy.matrix);
      world.addPlatform(x, z, 0.3 * s + 0.2, gy + 0.7 + 0.72 * s);
    }
  }
  grass.instanceMatrix.needsUpdate = true;
  group.add(grass);

  // 石
  const rc = b.rockCount;
  const rocks = new InstancedMesh(
    new DodecahedronGeometry(1.5, 0),
    new MeshStandardMaterial({ color: b.rockColor, flatShading: true, roughness: 1 }),
    rc,
  );
  for (let k = 0; k < rc; k++) {
    let [x, z] = sampleXZ(biome, world, 1.5);
    if (biome === 'mountain' && Math.hypot(x - 122, z - 74) < 42) {
      x = 900;
      z = 900;
    }
    const s = rand(0.6, 2.1) * (biome === 'mountain' ? 1.35 : 1);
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
