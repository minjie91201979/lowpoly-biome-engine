import {
  BufferAttribute,
  BufferGeometry,
  DodecahedronGeometry,
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type Group,
} from 'three';
import { RF_FALL_Z, RF_RIVER_HALF } from '../../config/geo';
import { PORTALS } from '../../config/portals';
import { lerp, rand, smoothstep } from '../../core/math';
import type { BiomeScene, BuildContext } from '../BiomeScene';
import { buildPortalMarkers } from '../shared/portalMarker';
import { makeFallTexture, makeRiverTexture } from '../shared/textures';
import { respawnAnimals } from '../spawn/animals';
import { respawnBirds } from '../spawn/birds';
import { rfRiverX, rfWaterY } from '../terrain/height';
import { buildTerrainMesh } from '../terrain/buildTerrain';
import { buildBiomeVegetation } from '../vegetation/buildVegetation';

function buildRainforestRiver(world: BuildContext['world'], group: Group): void {
  const tex = makeRiverTexture();
  tex.repeat.set(1, 10);
  world.flowTexs.push(tex);

  const zStart = -200;
  const zEnd = 200;
  const step = 2;
  const rows = Math.floor((zEnd - zStart) / step) + 1;

  function ribbon(
    widthFrac: number,
    color: number,
    opacity: number,
    yOff: number,
  ): void {
    const N = 8;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const valid: boolean[] = [];

    for (let r = 0; r < rows; r++) {
      const z = zStart + r * step;
      valid.push(!(z > RF_FALL_Z - 2.4 && z < RF_FALL_Z + 2.4));
      const cx = rfRiverX(z);
      const wy = rfWaterY(z);
      const half = RF_RIVER_HALF * widthFrac;
      for (let s = 0; s <= N; s++) {
        const off = (s / N) * 2 - 1;
        const ax = cx + off * half;
        const edge = Math.abs(off);
        let y: number;
        if (widthFrac >= 0.99) {
          const terrain = world.heightAt(ax, z);
          y = wy + yOff - smoothstep(0.82, 1, edge) * (wy + yOff - terrain + 0.45);
        } else {
          y = wy + yOff - smoothstep(0.8, 1, edge) * 0.42;
        }
        positions.push(ax, y, z);
        uvs.push(s / N, r / (rows - 1));
      }
    }
    for (let r2 = 0; r2 < rows - 1; r2++) {
      if (!valid[r2] || !valid[r2 + 1]) continue;
      for (let s = 0; s < N; s++) {
        const a = r2 * (N + 1) + s;
        const b = (r2 + 1) * (N + 1) + s;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    group.add(
      new Mesh(
        geo,
        new MeshStandardMaterial({
          color,
          map: tex,
          transparent: true,
          opacity,
          roughness: 0.22,
          metalness: 0.06,
          side: DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }

  ribbon(1.0, 0x1f7e93, 0.55, -0.18);
  ribbon(0.62, 0x38b6cf, 0.85, 0.02);
  ribbon(0.22, 0xa8ecf0, 0.5, 0.12);

  const topY = rfWaterY(RF_FALL_Z + 3);
  const botY = rfWaterY(RF_FALL_Z - 4) - 0.4;
  const fcx = rfRiverX(RF_FALL_Z);
  const fallW = RF_RIVER_HALF * 2;
  const fallTex = makeFallTexture();
  world.flowTexs.push(fallTex);
  const fall = new Mesh(
    new PlaneGeometry(fallW, topY - botY, 8, 12),
    new MeshStandardMaterial({
      color: 0xd8f4ff,
      map: fallTex,
      transparent: true,
      opacity: 0.88,
      roughness: 0.18,
      metalness: 0.05,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  fall.position.set(fcx, (topY + botY) * 0.5, RF_FALL_Z + 1.2);
  fall.rotation.x = -0.12;
  group.add(fall);

  // 湿岩壁衬托水幕
  const rockMat = new MeshStandardMaterial({
    color: 0x46583d,
    flatShading: true,
    roughness: 1,
  });
  const cliffRocks = new InstancedMesh(new DodecahedronGeometry(1, 0), rockMat, 26);
  for (let cr = 0; cr < 26; cr++) {
    const cCol = Math.floor(cr / 13);
    const cRow = cr % 13;
    const rx =
      fcx + (cCol ? 1 : -1) * (fallW * 0.5 + rand(0.5, 3)) + rand(-2, 2);
    const ry = lerp(botY, topY, cRow / 12) + rand(-1, 1);
    const rz = RF_FALL_Z + 3 + rand(-1.5, 2.5);
    world.dummy.position.set(rx, ry, rz);
    world.dummy.rotation.set(rand(0, 1), rand(0, 6.28), rand(0, 1));
    const cs = rand(2.2, 4.2);
    world.dummy.scale.set(cs, cs * 1.3, cs);
    world.dummy.updateMatrix();
    cliffRocks.setMatrixAt(cr, world.dummy.matrix);
  }
  cliffRocks.instanceMatrix.needsUpdate = true;
  group.add(cliffRocks);

  // 潭面水花
  const foamMat = new MeshStandardMaterial({
    color: 0xf2fbff,
    flatShading: true,
    roughness: 0.7,
    transparent: true,
    opacity: 0.9,
  });
  const foam = new InstancedMesh(new DodecahedronGeometry(0.75, 0), foamMat, 90);
  for (let i = 0; i < 90; i++) {
    const a = rand(0, 6.28);
    const rr = rand(0, fallW * 0.42);
    const fx = fcx + Math.cos(a) * rr;
    const fz = RF_FALL_Z - rand(0.5, 9);
    world.dummy.position.set(fx, rfWaterY(fz) + rand(0.05, 0.5), fz);
    world.dummy.rotation.set(rand(0, 0.6), rand(0, 6.28), rand(0, 0.6));
    const fs = rand(0.35, 1.1);
    world.dummy.scale.set(fs, fs * 0.3, fs);
    world.dummy.updateMatrix();
    foam.setMatrixAt(i, world.dummy.matrix);
  }
  foam.instanceMatrix.needsUpdate = true;
  group.add(foam);

  // 瀑布雾气薄片
  const mistMat = new MeshBasicMaterial({
    color: 0xe8f8ff,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: DoubleSide,
  });
  const mist = new InstancedMesh(new PlaneGeometry(1, 1), mistMat, 16);
  for (let m = 0; m < 16; m++) {
    world.dummy.position.set(
      fcx + rand(-fallW * 0.5, fallW * 0.5),
      botY + rand(0.5, 8),
      RF_FALL_Z - rand(-2, 14),
    );
    world.dummy.rotation.set(0, rand(0, 6.28), 0);
    const ms = rand(6, 16);
    world.dummy.scale.set(ms, ms * rand(0.5, 0.9), 1);
    world.dummy.updateMatrix();
    mist.setMatrixAt(m, world.dummy.matrix);
  }
  mist.instanceMatrix.needsUpdate = true;
  group.add(mist);
}

export const rainforestScene: BiomeScene = {
  id: 'rainforest',
  build(ctx: BuildContext) {
    const { world, state, group, renderer } = ctx;
    world.clearEntities();
    buildTerrainMesh('rainforest', group, renderer);
    buildRainforestRiver(world, group);
    buildBiomeVegetation('rainforest', world, group);
    buildPortalMarkers(
      world,
      group,
      PORTALS.filter((p) => p.biome === 'rainforest'),
    );
    respawnAnimals(world, state);
    respawnBirds(world, state);
  },
  dispose() {},
};
