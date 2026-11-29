import {
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  type Group as ThreeGroup,
} from 'three';
import { LAKE_SPECS } from '../../config/world';
import { fbm, pick, rand, smoothstep } from '../../core/math';
import { ensureEnvCube } from '../../presentation/EnvCube';
import type { WaterSurface } from '../../world/entities';
import type { World } from '../../world/World';
import { lakeFloor } from '../terrain/height';
import { makeSoftDiscTexture } from './textures';

function makeLakeSurfaceGeometry(
  L: { x: number; z: number },
  radius: number,
  baseY: number,
): BufferGeometry {
  const rings = 6;
  const segs = 28;
  const pos = [L.x, baseY, L.z];
  const uv = [0.5, 0.5];
  const idx: number[] = [];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const wob =
        1 +
        (fbm(Math.cos(a) * 2 + L.x * 0.05, Math.sin(a) * 2 + L.z * 0.05, 3) - 0.5) * 0.5 +
        Math.sin(a * 3 + L.x * 0.1) * 0.07;
      const rr = radius * t * wob;
      const lift = smoothstep(0.88, 1, t) * 0.3;
      pos.push(L.x + Math.cos(a) * rr, baseY + lift, L.z + Math.sin(a) * rr);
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

function makeFish(color: number): Group {
  const g = new Group();
  const mat = new MeshStandardMaterial({ color, flatShading: true, roughness: 0.8 });
  const body = new Mesh(new IcosahedronGeometry(0.45, 0), mat);
  body.scale.set(0.55, 0.55, 1.5);
  g.add(body);
  const tailPivot = new Group();
  tailPivot.position.z = -0.6;
  const tail = new Mesh(new ConeGeometry(0.3, 0.7, 3), mat);
  tail.rotation.x = Math.PI / 2;
  tail.position.z = -0.3;
  tailPivot.add(tail);
  g.add(tailPivot);
  g.userData.tail = tailPivot;
  return g;
}

export function buildPlainsLakes(world: World, group: ThreeGroup): void {
  ensureEnvCube(world);
  const waterTex = makeSoftDiscTexture(false, 0.92);
  const waterMat = new MeshStandardMaterial({
    color: 0xffffff,
    map: waterTex,
    envMap: world.envCubeRT?.texture ?? null,
    metalness: 0.34,
    roughness: 0.13,
    transparent: true,
    opacity: 0.88,
    side: DoubleSide,
    depthWrite: false,
  });
  world.waterMats.push(waterMat);
  const weedGeo = new ConeGeometry(0.18, 1.6, 4);
  const weedMat = new MeshStandardMaterial({ color: 0x3c9455, flatShading: true, roughness: 1 });
  const allWeeds: Array<{ x: number; z: number; y: number }> = [];

  for (const src of LAKE_SPECS) {
    const L = { x: src.x, z: src.z, r: src.r, floor: lakeFloor(src) };
    world.lakes.push(L);

    const surf = new Mesh(
      makeLakeSurfaceGeometry(L, L.r * 0.9, L.floor + 1.5),
      waterMat,
    );
    surf.userData.baseY = L.floor + 1.5;
    surf.userData.phase = rand(0, 6.28);
    group.add(surf);
    world.waterSurfaces.push(surf as unknown as WaterSurface);

    for (let k = 0; k < 14; k++) {
      const a = rand(0, 6.28);
      const rr = rand(0.25, 0.85) * L.r;
      allWeeds.push({
        x: L.x + Math.cos(a) * rr,
        z: L.z + Math.sin(a) * rr,
        y: L.floor + 0.5,
      });
    }

    const fc = Math.floor(rand(4, 7));
    for (let f = 0; f < fc; f++) {
      const mesh = makeFish(pick([0xe8913c, 0xd9d2b0, 0x6fb8c8]));
      group.add(mesh);
      world.fishes.push({
        mesh,
        cx: L.x,
        cz: L.z,
        radius: rand(2, L.r * 0.65),
        angle: rand(0, 6.28),
        speed: rand(0.5, 1.1),
        y: L.floor + 0.6,
        phase: rand(0, 6.28),
      });
    }
  }

  const weeds = new InstancedMesh(weedGeo, weedMat, allWeeds.length);
  for (let i = 0; i < allWeeds.length; i++) {
    const w = allWeeds[i]!;
    world.dummy.position.set(w.x, w.y, w.z);
    world.dummy.rotation.set(rand(-0.3, 0.3), rand(0, 6.28), rand(-0.3, 0.3));
    const s = rand(0.7, 1.5);
    world.dummy.scale.set(s, s, s);
    world.dummy.updateMatrix();
    weeds.setMatrixAt(i, world.dummy.matrix);
  }
  weeds.instanceMatrix.needsUpdate = true;
  group.add(weeds);
}
