import {
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  IcosahedronGeometry,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  TetrahedronGeometry,
  Vector3,
  type Group,
} from 'three';
import { VL_END_Z, VL_START_Z } from '../../config/geo';
import { PORTALS } from '../../config/portals';
import { fbm, lerp, rand } from '../../core/math';
import type { BiomeScene, BuildContext } from '../BiomeScene';
import { makeSoftDiscTexture } from '../plains/textures';
import { buildPortalMarkers } from '../shared/portalMarker';
import { makeLavaFlowTexture } from '../shared/textures';
import { respawnAnimals } from '../spawn/animals';
import { respawnBirds } from '../spawn/birds';
import {
  volcanoCraterLavaY,
  volcanoLavaHalf,
  volcanoLavaX,
  volcanoLavaY,
} from '../terrain/height';
import { buildTerrainMesh } from '../terrain/buildTerrain';
import { buildBiomeVegetation } from '../vegetation/buildVegetation';

function makeCraterLavaGeometry(radius: number): BufferGeometry {
  const rings = 12;
  const segs = 64;
  const pos = [0, volcanoCraterLavaY(0, 0), 0];
  const uv = [0.5, 0.5];
  const idx: number[] = [];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const wob = 1 + (fbm(Math.cos(a) * 2.4 + 11, Math.sin(a) * 2.4 - 7, 3) - 0.5) * 0.1;
      const rr = radius * t * wob;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      pos.push(x, volcanoCraterLavaY(x, z), z);
      uv.push(0.5 + Math.cos(a) * t * 0.5, 0.5 + Math.sin(a) * t * 0.5);
    }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + ((s + 1) % segs));
  for (let r = 0; r < rings - 1; r++) {
    const a0 = 1 + r * segs;
    const b0 = 1 + (r + 1) * segs;
    for (let s = 0; s < segs; s++) {
      const n = (s + 1) % segs;
      idx.push(a0 + s, b0 + s, a0 + n, a0 + n, b0 + s, b0 + n);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildVolcanoLava(world: BuildContext['world'], group: Group): void {
  const lavaTex = makeSoftDiscTexture(true, 0.84);
  const crater = new Mesh(
    makeCraterLavaGeometry(38),
    new MeshBasicMaterial({
      map: lavaTex,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  crater.renderOrder = 1;
  group.add(crater);
  const glow = new PointLight(0xff6a20, 2.5, 150);
  glow.position.set(0, 6, 0);
  group.add(glow);

  const startZ = VL_START_Z - 2;
  const endZ = VL_END_Z;
  const segs = 112;
  const cross = 9;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let s = 0; s <= segs; s++) {
    const z = lerp(startZ, endZ, s / segs);
    const cx = volcanoLavaX(z);
    const half = volcanoLavaHalf(z);
    const y = volcanoLavaY(z);
    for (let j = 0; j < cross; j++) {
      const u = (j / (cross - 1)) * 2 - 1;
      const py = y - 0.35 * Math.pow(Math.abs(u), 4) + 0.1 * Math.sin(z * 0.18 + u * 3.2);
      pos.push(cx + u * half, py, z);
      uv.push(j / (cross - 1), (z - startZ) / 26);
    }
  }
  for (let s2 = 0; s2 < segs; s2++) {
    for (let j2 = 0; j2 < cross - 1; j2++) {
      const a0 = s2 * cross + j2;
      const b0 = (s2 + 1) * cross + j2;
      idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
  }
  const flowGeo = new BufferGeometry();
  flowGeo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  flowGeo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  flowGeo.setIndex(idx);
  flowGeo.computeVertexNormals();
  const flowTex = makeLavaFlowTexture();
  flowTex.offset.y = 0.35;
  world.flowTexs.push(flowTex);
  const flow = new Mesh(
    flowGeo,
    new MeshBasicMaterial({
      map: flowTex,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  flow.renderOrder = 2;
  group.add(flow);

  // 岸线炽热描边：贴着河道两侧，强化熔岩边界
  const glowMat = new LineBasicMaterial({
    color: 0xff5a1e,
    transparent: true,
    opacity: 0.55,
  });
  for (let side = -1; side <= 1; side += 2) {
    const edgePts: Vector3[] = [];
    for (let e = 0; e <= segs; e++) {
      const ez = lerp(startZ, endZ, e / segs);
      edgePts.push(
        new Vector3(
          volcanoLavaX(ez) + side * volcanoLavaHalf(ez),
          volcanoLavaY(ez) - 0.18,
          ez,
        ),
      );
    }
    const edgeGeo = new BufferGeometry().setFromPoints(edgePts);
    group.add(new Line(edgeGeo, glowMat));
  }

  const craterY = world.heightAt(0, 0);
  const bigCount = 36;
  const smallCount = 120;
  const big = new InstancedMesh(
    new IcosahedronGeometry(1.2, 0),
    new MeshBasicMaterial({ color: 0xff9a30, transparent: true, opacity: 0.96 }),
    bigCount,
  );
  const small = new InstancedMesh(
    new TetrahedronGeometry(0.42, 0),
    new MeshBasicMaterial({ color: 0xffd05a, transparent: true, opacity: 0.95 }),
    smallCount,
  );
  big.frustumCulled = false;
  small.frustumCulled = false;
  group.add(big, small);

  const particles: NonNullable<typeof world.volcanoFx>['particles'] = [];
  for (let i = 0; i < bigCount; i++) {
    particles.push({
      idx: i,
      kind: 'big',
      ang: rand(0, 6.28),
      spread: rand(6, 46),
      rise: rand(38, 78),
      dur: rand(1.8, 3.2),
      offset: rand(0, 12),
      spin: rand(2, 7),
      size: rand(0.65, 1.5),
    });
  }
  for (let i = 0; i < smallCount; i++) {
    particles.push({
      idx: i,
      kind: 'small',
      ang: rand(0, 6.28),
      spread: rand(12, 82),
      rise: rand(26, 68),
      dur: rand(1.0, 2.2),
      offset: rand(0, 8),
      spin: rand(3, 10),
      size: rand(0.5, 1.1),
    });
  }

  const flameGeo = new ConeGeometry(5.5, 50, 6, 1, true);
  const flames: Array<{ mesh: Mesh; phase: number; base: number }> = [];
  for (let i = 0; i < 2; i++) {
    const mat = new MeshBasicMaterial({
      color: i === 0 ? 0xff4a0c : 0xff8a1e,
      transparent: true,
      opacity: i === 0 ? 0.42 : 0.28,
      depthWrite: false,
      side: DoubleSide,
    });
    const flame = new Mesh(flameGeo, mat);
    flame.position.set(rand(-3, 3), craterY + 26 + i * 3, rand(-3, 3));
    flame.rotation.z = rand(-0.1, 0.1);
    flame.renderOrder = 3;
    group.add(flame);
    flames.push({ mesh: flame, phase: rand(0, 6.28), base: mat.opacity });
  }
  const flash = new PointLight(0xffb347, 2.0, 200);
  flash.position.set(0, 28, 0);
  group.add(flash);

  world.volcanoFx = {
    particles,
    ready: true,
    big,
    small,
    flames,
    light: flash,
    craterY,
  };
}

export const volcanoScene: BiomeScene = {
  id: 'volcano',
  build(ctx: BuildContext) {
    const { world, state, group, renderer } = ctx;
    world.clearEntities();
    buildTerrainMesh('volcano', group, renderer);
    buildVolcanoLava(world, group);
    buildBiomeVegetation('volcano', world, group);
    buildPortalMarkers(
      world,
      group,
      PORTALS.filter((p) => p.biome === 'volcano'),
    );
    respawnAnimals(world, state);
    respawnBirds(world, state);
  },
  dispose() {},
};
