/** 海水平面、入海河面、整岸连续拍岸浪、沙滩卵石 */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  type Group,
} from 'three';
import {
  ISLAND_COLORS,
  ISLAND_MAIN_SHAPE,
  ISLAND_SEA_Y,
  ISLAND_SATS,
  mainIslandSdf,
  satIslandSdf,
  type IslandSpec,
} from '../../config/island';
import { rand } from '../../core/math';
import type { World } from '../../world/World';
import { islandArchipelagoHeight } from '../terrain/height';
import type { WaveFoamRuntime } from './types';

interface ShoreSample {
  x: number;
  z: number;
  nx: number;
  nz: number;
}

/** SDF 梯度 → 指向大海的单位法线 */
function seaNormalAt(
  x: number,
  z: number,
  sdfAt: (x: number, z: number) => number,
): { nx: number; nz: number } {
  const e = 1.6;
  let nx = sdfAt(x + e, z) - sdfAt(x - e, z);
  let nz = sdfAt(x, z + e) - sdfAt(x, z - e);
  const len = Math.hypot(nx, nz) || 1;
  return { nx: nx / len, nz: nz / len };
}

function scatterPebbles(group: Group): void {
  const mats = [
    new MeshStandardMaterial({ color: ISLAND_COLORS.pebble, flatShading: true, roughness: 1 }),
    new MeshStandardMaterial({ color: ISLAND_COLORS.pebbleDark, flatShading: true, roughness: 1 }),
  ];
  const s = ISLAND_MAIN_SHAPE;
  for (let i = 0; i < 100; i++) {
    const x = s.cx + (Math.random() - 0.5) * s.rx * 2.1;
    const z = s.cz + (Math.random() - 0.5) * s.rz * 2.1;
    const sdf = mainIslandSdf(x, z);
    if (sdf > 0.04 || sdf < -0.14) continue;
    const h = islandArchipelagoHeight(x, z);
    if (h < 0.35 || h > 2.8) continue;
    const sz = 0.18 + Math.random() * 0.45;
    const pebble = new Mesh(new BoxGeometry(sz, sz * 0.55, sz * 0.85), mats[i % 2]!);
    pebble.position.set(x, h + sz * 0.2, z);
    pebble.rotation.set(rand(-0.4, 0.4), rand(0, Math.PI * 2), rand(-0.3, 0.3));
    group.add(pebble);
  }
}

export function buildIslandOcean(world: World, group: Group): void {
  const deep = new Mesh(
    new CircleGeometry(260, 64),
    new MeshStandardMaterial({
      color: ISLAND_COLORS.deep,
      transparent: true,
      opacity: 0.72,
      roughness: 0.35,
      metalness: 0.05,
      flatShading: true,
      side: DoubleSide,
    }),
  );
  deep.rotation.x = -Math.PI / 2;
  deep.position.y = ISLAND_SEA_Y - 0.15;
  deep.receiveShadow = true;
  group.add(deep);

  const shallow = new Mesh(
    new CircleGeometry(160, 48),
    new MeshStandardMaterial({
      color: ISLAND_COLORS.shallow,
      transparent: true,
      opacity: 0.32,
      roughness: 0.22,
      metalness: 0.02,
      flatShading: true,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  shallow.rotation.x = -Math.PI / 2;
  shallow.position.y = ISLAND_SEA_Y + 0.02;
  shallow.renderOrder = 2;
  group.add(shallow);

  // 近岸更透，突出海底珊瑚
  const near = new Mesh(
    new CircleGeometry(118, 40),
    new MeshStandardMaterial({
      color: 0x5ed4e0,
      transparent: true,
      opacity: 0.18,
      roughness: 0.18,
      flatShading: true,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  near.rotation.x = -Math.PI / 2;
  near.position.y = ISLAND_SEA_Y + 0.05;
  near.renderOrder = 2;
  group.add(near);

  world.islandFx.water = shallow;

  // 河道只靠高度场下挖到海面以下，海面从槽中透出，不另铺河面网格
  scatterPebbles(group);
  world.islandFx.waves = buildCoastFoamBands(group);
}

/**
 * 沿法线把点吸到 SDF≈0 的真实岸线（世界坐标米制搜索）。
 * 解决极角弦切沙嘴、与沙滩轮廓错位的问题。
 */
function snapToShore(
  x0: number,
  z0: number,
  sdfAt: (x: number, z: number) => number,
): ShoreSample {
  let x = x0;
  let z = z0;
  let nx = 0;
  let nz = 1;
  for (let iter = 0; iter < 3; iter++) {
    const n = seaNormalAt(x, z, sdfAt);
    nx = n.nx;
    nz = n.nz;
    let lo = -28;
    let hi = 28;
    for (let k = 0; k < 16; k++) {
      const mid = (lo + hi) * 0.5;
      if (sdfAt(x + nx * mid, z + nz * mid) < 0) lo = mid;
      else hi = mid;
    }
    x = x + nx * hi;
    z = z + nz * hi;
  }
  const n = seaNormalAt(x, z, sdfAt);
  return { x, z, nx: n.nx, nz: n.nz };
}

/**
 * 两点之间沿岸线切向走到目标，绕过沙嘴尖角（禁止陆地弦切）。
 */
function bridgeAlongShore(
  a: ShoreSample,
  b: ShoreSample,
  sdfAt: (x: number, z: number) => number,
  step: number,
): ShoreSample[] {
  const mids: ShoreSample[] = [];
  let cur = a;
  for (let guard = 0; guard < 80; guard++) {
    const toBx = b.x - cur.x;
    const toBz = b.z - cur.z;
    const dist = Math.hypot(toBx, toBz);
    if (dist <= step * 1.2) break;

    const tx = -cur.nz;
    const tz = cur.nx;
    const sign = tx * toBx + tz * toBz >= 0 ? 1 : -1;
    let next = snapToShore(cur.x + tx * sign * step, cur.z + tz * sign * step, sdfAt);
    let newDist = Math.hypot(b.x - next.x, b.z - next.z);
    if (newDist > dist * 1.02) {
      next = snapToShore(cur.x - tx * sign * step, cur.z - tz * sign * step, sdfAt);
      newDist = Math.hypot(b.x - next.x, b.z - next.z);
    }
    if (Math.hypot(next.x - cur.x, next.z - cur.z) < step * 0.12) break;
    cur = next;
    mids.push(cur);
  }
  return mids;
}

/**
 * 补缺口：弦若穿陆地或弯折太大，改为沿岸行走插点。
 */
function fillShoreGaps(
  shore: ShoreSample[],
  maxGap: number,
  sdfAt: (x: number, z: number) => number,
): ShoreSample[] {
  if (shore.length < 2) return shore;
  const out: ShoreSample[] = [];
  for (let i = 0; i < shore.length; i++) {
    const a = shore[i]!;
    const b = shore[(i + 1) % shore.length]!;
    out.push(a);
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const dist = Math.hypot(dx, dz);
    const midSdf = sdfAt(a.x + dx * 0.5, a.z + dz * 0.5);
    const nDot = a.nx * b.nx + a.nz * b.nz;
    const needBridge = dist > maxGap || midSdf < -0.015 || nDot < 0.72;
    if (!needBridge) continue;
    if (midSdf < -0.015 || nDot < 0.72 || dist > maxGap * 1.8) {
      out.push(...bridgeAlongShore(a, b, sdfAt, Math.min(1.0, maxGap * 0.55)));
    } else {
      const n = Math.ceil(dist / maxGap);
      for (let k = 1; k < n; k++) {
        const t = k / n;
        out.push(snapToShore(a.x + dx * t, a.z + dz * t, sdfAt));
      }
    }
  }
  return out;
}

/**
 * 沿 SDF 零线切向行走；尖角处缩短步长，再 fill 补弯。
 */
function sampleMainShoreByWalk(): ShoreSample[] {
  const s = ISLAND_MAIN_SHAPE;
  let seed = snapToShore(s.cx - 10, s.cz - s.rz * 0.55, mainIslandSdf);
  const out: ShoreSample[] = [];
  let step = 0.9;
  const maxSteps = 720;
  const startX = seed.x;
  const startZ = seed.z;
  let prevNx = seed.nx;
  let prevNz = seed.nz;

  for (let i = 0; i < maxSteps; i++) {
    out.push(seed);
    const curv = prevNx * seed.nx + prevNz * seed.nz;
    step = curv < 0.82 ? 0.45 : curv < 0.93 ? 0.65 : 0.9;
    prevNx = seed.nx;
    prevNz = seed.nz;

    const tx = -seed.nz;
    const tz = seed.nx;
    let next = snapToShore(seed.x + tx * step, seed.z + tz * step, mainIslandSdf);
    const jump = Math.hypot(next.x - seed.x, next.z - seed.z);
    if (jump > step * 1.8) {
      next = snapToShore(seed.x + tx * (step * 0.35), seed.z + tz * (step * 0.35), mainIslandSdf);
    }
    seed = next;

    if (i > 100) {
      const dx = seed.x - startX;
      const dz = seed.z - startZ;
      if (dx * dx + dz * dz < 0.9 * 0.9) break;
    }
  }

  return fillShoreGaps(out, 1.6, mainIslandSdf);
}

function sampleSatShore(sat: IslandSpec, count: number): ShoreSample[] {
  const out: ShoreSample[] = [];
  const sdfAt = (px: number, pz: number) => satIslandSdf(sat, px, pz);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const rx = (sat.rx ?? sat.r) * 1.05;
    const rz = (sat.rz ?? sat.r) * 1.05;
    out.push(snapToShore(sat.x + Math.cos(a) * rx, sat.z + Math.sin(a) * rz, sdfAt));
  }
  return fillShoreGaps(out, 1.5, sdfAt);
}

/**
 * 用闭合岸线生成一条连续浪花带（外缘/内缘各一圈顶点）。
 * 动画只改顶点沿法线的偏移，整圈一起往沙滩推。
 */
function createCoastFoamBand(
  group: Group,
  shore: ShoreSample[],
  phase: number,
  travel: number,
  halfWidth: number,
  baseY: number,
): WaveFoamRuntime {
  const count = shore.length;
  const shoreX = new Float32Array(count);
  const shoreZ = new Float32Array(count);
  const nx = new Float32Array(count);
  const nz = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const p = shore[i]!;
    shoreX[i] = p.x;
    shoreZ[i] = p.z;
    nx[i] = p.nx;
    nz[i] = p.nz;
  }

  const pos = new Float32Array(count * 2 * 3);
  const indices: number[] = [];
  // 全段连接：缺口已在 fillShoreGaps 用插点补上
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const a = i * 2;
    const b = i * 2 + 1;
    const c = j * 2;
    const d = j * 2 + 1;
    indices.push(a, b, c, b, d, c);
  }

  const geo = new BufferGeometry();
  const positions = new BufferAttribute(pos, 3);
  geo.setAttribute('position', positions);
  geo.setIndex(indices);

  const mat = new MeshStandardMaterial({
    color: ISLAND_COLORS.foam,
    transparent: true,
    opacity: 0.55,
    roughness: 1,
    flatShading: true,
    depthWrite: false,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new Mesh(geo, mat);
  mesh.renderOrder = 3;
  mesh.frustumCulled = false;
  group.add(mesh);

  const wave: WaveFoamRuntime = {
    mesh,
    shoreX,
    shoreZ,
    nx,
    nz,
    count,
    phase,
    travel,
    halfWidth,
    baseY,
    positions,
  };
  // 初始摆在外海一侧
  writeFoamBandPositions(wave, travel * 0.85);
  return wave;
}

/** 按距岸偏移写整圈浪带顶点（dist>0 偏外海） */
export function writeFoamBandPositions(wave: WaveFoamRuntime, dist: number): void {
  const { count, shoreX, shoreZ, nx, nz, halfWidth, baseY, positions } = wave;
  const arr = positions.array as Float32Array;
  const hw = halfWidth;
  for (let i = 0; i < count; i++) {
    const ox = shoreX[i]! + nx[i]! * (dist + hw);
    const oz = shoreZ[i]! + nz[i]! * (dist + hw);
    const ix = shoreX[i]! + nx[i]! * (dist - hw);
    const iz = shoreZ[i]! + nz[i]! * (dist - hw);
    const o = i * 6;
    arr[o] = ox;
    arr[o + 1] = baseY;
    arr[o + 2] = oz;
    arr[o + 3] = ix;
    arr[o + 4] = baseY;
    arr[o + 5] = iz;
  }
  positions.needsUpdate = true;
}

/** 主岛 + 副岛：细白浪线贴岸，多层短程错峰推进 */
function buildCoastFoamBands(group: Group): WaveFoamRuntime[] {
  const waves: WaveFoamRuntime[] = [];
  const mainShore = sampleMainShoreByWalk();
  // 细线 + 短行程，贴近效果图岸缘白边
  for (let L = 0; L < 3; L++) {
    waves.push(
      createCoastFoamBand(
        group,
        mainShore,
        L * 1.15,
        4.2,
        0.28 + L * 0.04,
        ISLAND_SEA_Y + 0.09 + L * 0.01,
      ),
    );
  }

  for (const sat of ISLAND_SATS) {
    const shore = sampleSatShore(sat, 36);
    for (let L = 0; L < 2; L++) {
      waves.push(
        createCoastFoamBand(
          group,
          shore,
          L * 1.2 + 0.35,
          2.6,
          0.22,
          ISLAND_SEA_Y + 0.09 + L * 0.01,
        ),
      );
    }
  }
  return waves;
}
