/** 大陆统一分块：世界坐标地形（同一高度场）+ 按区域挂装饰 */
import {
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
} from 'three';
import { BIOMES } from '../../config/biomes';
import {
  OW_CHUNK,
  PLAINS_ORIGIN,
  type OverworldRegionId,
} from '../../config/overworld';
import { LAKE_SPECS } from '../../config/world';
import { disposeObject } from '../../core/dispose';
import { clamp, hash2, lerp } from '../../core/math';
import type { Collider, Platform } from '../../types';
import type { World } from '../../world/World';
import { isInLake, roadX } from '../plains/query';
import {
  groundColorOverworld,
  heightAtOverworld,
  isInHarbor,
  plainsBlendWeight,
  plainsWorldToLocal,
  regionIdAt,
} from './region';
import { oceanWeight } from './coast';
import { isInAnySeamCorridor } from './corridor';
import { overworldRoadMask } from './roads';

export type ChunkKey = string;

export interface PlainsChunkEntry {
  key: ChunkKey;
  ix: number;
  iz: number;
  group: Group;
  colliders: Collider[];
  platforms: Platform[];
}

export function chunkKey(ix: number, iz: number): ChunkKey {
  return `${ix},${iz}`;
}

export function worldToChunkIndices(wx: number, wz: number): { ix: number; iz: number } {
  const ix = Math.floor((wx - OW_CHUNK.originX) / OW_CHUNK.size);
  const iz = Math.floor((wz - OW_CHUNK.originZ) / OW_CHUNK.size);
  return {
    ix: clamp(ix, 0, OW_CHUNK.nX - 1),
    iz: clamp(iz, 0, OW_CHUNK.nZ - 1),
  };
}

export function chunkCenterWorld(ix: number, iz: number): { x: number; z: number } {
  return {
    x: OW_CHUNK.originX + (ix + 0.5) * OW_CHUNK.size,
    z: OW_CHUNK.originZ + (iz + 0.5) * OW_CHUNK.size,
  };
}

/** @deprecated 兼容旧名 */
export const chunkCenterLocal = chunkCenterWorld;

export function chunkBoundsWorld(ix: number, iz: number): {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
} {
  const x0 = OW_CHUNK.originX + ix * OW_CHUNK.size;
  const z0 = OW_CHUNK.originZ + iz * OW_CHUNK.size;
  return { x0, x1: x0 + OW_CHUNK.size, z0, z1: z0 + OW_CHUNK.size };
}

export function wantedChunks(wx: number, wz: number, radius: number): Set<ChunkKey> {
  const want = new Set<ChunkKey>();
  const i0 = worldToChunkIndices(wx, wz);
  const span = Math.ceil(radius / OW_CHUNK.size) + 1;
  for (let dz = -span; dz <= span; dz++) {
    for (let dx = -span; dx <= span; dx++) {
      const ix = i0.ix + dx;
      const iz = i0.iz + dz;
      if (ix < 0 || iz < 0 || ix >= OW_CHUNK.nX || iz >= OW_CHUNK.nZ) continue;
      const c = chunkCenterWorld(ix, iz);
      if (Math.hypot(c.x - wx, c.z - wz) <= radius) want.add(chunkKey(ix, iz));
    }
  }
  return want;
}

function buildChunkTerrain(ix: number, iz: number, group: Group): void {
  const s = OW_CHUNK.size;
  // 邻接混合带高差大，细分避免稀疏三角面「穿地/立墙」
  const seg = 28;
  const geo = new PlaneGeometry(s, s, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const center = chunkCenterWorld(ix, iz);

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + center.x;
    const wz = pos.getZ(i) + center.z;
    const y = heightAtOverworld(wx, wz);
    pos.setY(i, y);
  }
  pos.needsUpdate = true;

  const cols = seg + 1;
  const gy = (cx: number, cz: number) => pos.getY(cz * cols + cx);
  // 全局高度归一：避免每块自算 min/max 造成方块色差接缝
  const H_LO = -12;
  const H_HI = 42;
  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + center.x;
    const wz = pos.getZ(i) + center.z;
    const yy = pos.getY(i);
    const cx = i % cols;
    const cz = (i / cols) | 0;
    const dx = (gy(Math.min(cx + 1, seg), cz) - gy(Math.max(cx - 1, 0), cz)) * 0.5;
    const dz = (gy(cx, Math.min(cz + 1, seg)) - gy(cx, Math.max(cz - 1, 0))) * 0.5;
    const slope = Math.min(1, Math.sqrt(dx * dx + dz * dz) / 4.5);
    const hNorm = clamp((yy - H_LO) / (H_HI - H_LO), 0, 1);
    const c = groundColorOverworld(wx, wz, hNorm, slope);
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geo.computeVertexNormals();

  const mesh = new Mesh(
    geo,
    new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }),
  );
  mesh.position.set(center.x, 0, center.z);
  mesh.receiveShadow = true;
  mesh.name = `owTerrain_${ix}_${iz}`;
  group.add(mesh);
}

function buildChunkRoadRibbon(ix: number, iz: number, group: Group): void {
  /**
   * 路主体已烤进地形顶点色/高度；这里只加一层贴地细路带增强辨识。
   * 顶点全部采样 heightAtOverworld，保证贴在同一片地形上。
   */
  const { z0, z1, x0, x1 } = chunkBoundsWorld(ix, iz);
  const center = chunkCenterWorld(ix, iz);
  // 邻接群系不铺平原路带，避免峡谷里出现方块状异色带
  if (plainsBlendWeight(center.x, center.z) < 0.25) return;
  const rid = regionIdAt(center.x, center.z);
  if (rid === 'canyon' || rid === 'mountain' || rid === 'rainforest' || rid === 'volcano') {
    return;
  }

  const step = 4;
  const halfW = 4.6;
  const pos: number[] = [];
  const idx: number[] = [];
  let prev = false;
  for (let wz = z0; wz <= z1 + 0.01; wz += step) {
    const lz = wz - PLAINS_ORIGIN.z;
    const wx = roadX(lz) + PLAINS_ORIGIN.x;
    if (wx < x0 - 10 || wx > x1 + 10) {
      prev = false;
      continue;
    }
    const yL = heightAtOverworld(wx - halfW, wz) + 0.06;
    const yR = heightAtOverworld(wx + halfW, wz) + 0.06;
    const base = pos.length / 3;
    pos.push(wx - halfW, yL, wz, wx + halfW, yR, wz);
    if (prev && base >= 2) {
      const a = base - 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    prev = true;
  }
  if (idx.length < 3) return;
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  group.add(
    new Mesh(
      geo,
      new MeshStandardMaterial({
        color: 0xb89a6b,
        flatShading: true,
        roughness: 1,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    ),
  );
}

function decorBiomeFor(region: OverworldRegionId): keyof typeof BIOMES {
  if (region === 'village') return 'village';
  return region;
}

function buildChunkDecor(
  ix: number,
  iz: number,
  group: Group,
  world: World,
  colliders: Collider[],
  platforms: Platform[],
): void {
  const center = chunkCenterWorld(ix, iz);
  const region = regionIdAt(center.x, center.z);
  const wPlains = plainsBlendWeight(center.x, center.z);
  const { x0, x1, z0, z1 } = chunkBoundsWorld(ix, iz);
  const b = BIOMES[decorBiomeFor(region)];
  const seed = ix * 73856093 ^ iz * 19349663;

  const grassN =
    region === 'village' || wPlains < 0.35
      ? 16
      : region === 'rainforest'
        ? 36
        : region === 'volcano'
          ? 10
          : 26;
  const grassGeo = new ConeGeometry(0.19, 1.2, 3, 3);
  const grassMat = new MeshStandardMaterial({
    color: b.grassColor,
    flatShading: true,
    roughness: 1,
  });
  const grass = new InstancedMesh(grassGeo, grassMat, grassN);
  for (let k = 0; k < grassN; k++) {
    const u = hash2(ix + k * 3, iz + 90);
    const v = hash2(iz + k * 5, ix + 70);
    const x = lerp(x0 + 1, x1 - 1, u);
    const z = lerp(z0 + 1, z1 - 1, v);
    const pl = plainsWorldToLocal(x, z);
    const onRoad =
      overworldRoadMask(x, z) > 0.35 ||
      isInAnySeamCorridor(x, z) ||
      oceanWeight(x, z) > 0.4 ||
      isInHarbor(x, z) ||
      (wPlains > 0.3 && region === 'plains' && isInLake(world, pl.lx, pl.lz, 2));
    if (onRoad) {
      world.dummy.scale.set(0, 0, 0);
    } else {
      const y = heightAtOverworld(x, z);
      const s = 0.55 + hash2(k, ix) * 0.85;
      world.dummy.position.set(x, y + 0.55 * s, z);
      world.dummy.rotation.set(0, hash2(k, iz) * 6.28, 0);
      world.dummy.scale.set(s, s, s);
    }
    world.dummy.updateMatrix();
    grass.setMatrixAt(k, world.dummy.matrix);
  }
  grass.instanceMatrix.needsUpdate = true;
  group.add(grass);

  if (region === 'village' || wPlains < 0.35 || oceanWeight(center.x, center.z) > 0.45) {
    return;
  }

  const treeBase =
    region === 'rainforest'
      ? 5
      : region === 'mountain'
        ? 2
        : region === 'canyon' || region === 'volcano'
          ? 2
          : 3;
  const treeN = treeBase + (Math.abs(seed) % 3);
  const trunkH =
    region === 'rainforest' ? 5.2 : region === 'mountain' ? 5.0 : region === 'volcano' ? 3.6 : 4.4;
  const trunkGeo = new CylinderGeometry(0.32, 0.48, trunkH, 5);
  const canopyGeo =
    region === 'mountain'
      ? new ConeGeometry(2.2, 5.5, 6)
      : region === 'canyon' || region === 'volcano'
        ? new CylinderGeometry(0.55, 0.72, 4.4, 6)
        : new DodecahedronGeometry(region === 'rainforest' ? 3.2 : 2.6, 0);
  const trunkMat = new MeshStandardMaterial({ color: b.trunk, flatShading: true, roughness: 1 });
  const canopyMat = new MeshStandardMaterial({ color: b.treeColor, flatShading: true, roughness: 1 });
  const trunks = new InstancedMesh(trunkGeo, trunkMat, treeN);
  const canopies = new InstancedMesh(canopyGeo, canopyMat, treeN);
  let placed = 0;
  for (let k = 0; k < treeN * 6 && placed < treeN; k++) {
    const u = hash2(ix * 17 + k, iz * 31 + k);
    const v = hash2(iz * 41 + k, ix * 13 + k);
    const x = lerp(x0 + 4, x1 - 4, u);
    const z = lerp(z0 + 4, z1 - 4, v);
    const pl = plainsWorldToLocal(x, z);
    if (
      isInAnySeamCorridor(x, z) ||
      overworldRoadMask(x, z) > 0.4 ||
      oceanWeight(x, z) > 0.35 ||
      (region === 'plains' && isInLake(world, pl.lx, pl.lz, 3.5))
    ) {
      continue;
    }
    const y = heightAtOverworld(x, z);
    const s = 0.65 + hash2(k, seed) * 1.05;
    const spin = hash2(seed, k) * 6.28;
    world.dummy.position.set(x, y + trunkH * s * 0.5, z);
    world.dummy.rotation.set(0, spin, 0);
    world.dummy.scale.set(s, s, s);
    world.dummy.updateMatrix();
    trunks.setMatrixAt(placed, world.dummy.matrix);
    const canopyLift =
      region === 'canyon' || region === 'volcano' ? trunkH * s * 0.55 : trunkH * s + 1.4 * s;
    const canopyScale =
      region === 'canyon' || region === 'volcano'
        ? s
        : s * (region === 'rainforest' ? 1.45 : 1.3);
    world.dummy.position.set(x, y + canopyLift, z);
    world.dummy.scale.set(canopyScale, canopyScale, canopyScale);
    world.dummy.updateMatrix();
    canopies.setMatrixAt(placed, world.dummy.matrix);
    const col: Collider = { x, z, r: 0.46 * s + 0.16, top: y + trunkH * s };
    colliders.push(col);
    world.colliders.push(col);
    const plat: Platform = {
      x,
      z,
      r: Math.max(0.9, 2.4 * s * 0.65),
      top: y + trunkH * s + 2.6 * s,
    };
    platforms.push(plat);
    world.platforms.push(plat);
    placed++;
  }
  trunks.count = placed;
  canopies.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  group.add(trunks, canopies);

  if (region === 'mountain' || region === 'canyon' || region === 'volcano') {
    const rockN = region === 'canyon' ? 5 : region === 'volcano' ? 6 : 3;
    const rockGeo = new DodecahedronGeometry(1.1, 0);
    const rockMat = new MeshStandardMaterial({
      color: b.rockColor,
      flatShading: true,
      roughness: 1,
    });
    const rocks = new InstancedMesh(rockGeo, rockMat, rockN);
    let ri = 0;
    for (let k = 0; k < rockN * 4 && ri < rockN; k++) {
      const x = lerp(x0 + 3, x1 - 3, hash2(ix + k, iz + 9));
      const z = lerp(z0 + 3, z1 - 3, hash2(iz + k, ix + 11));
      if (isInAnySeamCorridor(x, z) || overworldRoadMask(x, z) > 0.35) continue;
      const y = heightAtOverworld(x, z);
      const s = 0.7 + hash2(k, seed) * 1.4;
      world.dummy.position.set(x, y + 0.55 * s, z);
      world.dummy.rotation.set(hash2(k, 1), hash2(k, 2) * 6.28, hash2(k, 3));
      world.dummy.scale.set(s, s * 0.7, s);
      world.dummy.updateMatrix();
      rocks.setMatrixAt(ri, world.dummy.matrix);
      const col: Collider = { x, z, r: 0.7 * s, top: y + 1.2 * s };
      colliders.push(col);
      world.colliders.push(col);
      ri++;
    }
    rocks.count = ri;
    rocks.instanceMatrix.needsUpdate = true;
    group.add(rocks);
  }

  for (const L of LAKE_SPECS) {
    const wx = L.x + PLAINS_ORIGIN.x;
    const wz = L.z + PLAINS_ORIGIN.z;
    if (wx < x0 || wx >= x1 || wz < z0 || wz >= z1) continue;
    if (plainsBlendWeight(wx, wz) < 0.45) continue;
    if (regionIdAt(wx, wz) !== 'plains') continue;
    const water = new Mesh(
      new SphereGeometry(L.r * 0.92, 16, 10),
      new MeshStandardMaterial({
        color: 0x59b7d8,
        flatShading: true,
        transparent: true,
        opacity: 0.72,
        roughness: 0.25,
      }),
    );
    water.scale.set(1, 0.08, 1);
    const wy = heightAtOverworld(wx, wz) - 0.5;
    water.position.set(wx, wy, wz);
    group.add(water);
    if (!world.lakes.some((q) => Math.hypot(q.x - L.x, q.z - L.z) < 1)) {
      world.lakes.push({ x: L.x, z: L.z, r: L.r, floor: wy - 1.2 });
    }
  }
}

export function buildPlainsChunk(
  ix: number,
  iz: number,
  parent: Group,
  world: World,
): PlainsChunkEntry {
  const key = chunkKey(ix, iz);
  const group = new Group();
  group.name = `owChunk_${key}`;
  const colliders: Collider[] = [];
  const platforms: Platform[] = [];
  buildChunkTerrain(ix, iz, group);
  buildChunkRoadRibbon(ix, iz, group);
  buildChunkDecor(ix, iz, group, world, colliders, platforms);
  parent.add(group);
  return { key, ix, iz, group, colliders, platforms };
}

export function disposePlainsChunk(entry: PlainsChunkEntry, world: World): void {
  if (entry.colliders.length) {
    const drop = new Set(entry.colliders);
    world.colliders = world.colliders.filter((c) => !drop.has(c));
  }
  if (entry.platforms.length) {
    const drop = new Set(entry.platforms);
    world.platforms = world.platforms.filter((p) => !drop.has(p));
  }
  entry.group.parent?.remove(entry.group);
  disposeObject(entry.group);
}
