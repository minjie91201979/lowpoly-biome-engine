/**
 * 大陆外圈海洋：软海岸高度/沙滩色 + 内陆河道出海口掏槽。
 * 陆地 AABB 见 LAND_BOUNDS；可玩范围含 OCEAN.rim 海域。
 */
import { Color } from 'three';
import {
  CANYON_ORIGIN,
  LAND_BOUNDS,
  OCEAN,
  RAINFOREST_ORIGIN,
} from '../../config/overworld';
import { clamp, lerp, smoothstep } from '../../core/math';
import { rfRiverX } from '../terrain/height';

/** 到陆地 AABB 边缘的有符号距离：>0 内陆，<0 海外 */
export function signedDistToLand(x: number, z: number): number {
  const b = LAND_BOUNDS;
  if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
    return Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z);
  }
  const dx = x < b.minX ? b.minX - x : x > b.maxX ? x - b.maxX : 0;
  const dz = z < b.minZ ? b.minZ - z : z > b.maxZ ? z - b.maxZ : 0;
  return -Math.hypot(dx, dz);
}

/** 0 内陆核心 → 1 深海 */
export function oceanWeight(x: number, z: number): number {
  const d = signedDistToLand(x, z);
  if (d < 0) return 1;
  return 1 - smoothstep(0, OCEAN.shelf, d);
}

function canyonCxLocal(lz: number): number {
  return Math.sin(lz * 0.009) * 34;
}

/** 采样河道中心线到点的距离（含向南出海延长段） */
function distToCanyonRiver(x: number, z: number): number {
  let best = 1e9;
  const z0 = CANYON_ORIGIN.z - 200;
  const z1 = CANYON_ORIGIN.z + 200;
  const step = 10;
  for (let wz = z0; wz <= z1; wz += step) {
    const lz = wz - CANYON_ORIGIN.z;
    const wx = canyonCxLocal(lz) + CANYON_ORIGIN.x;
    const d = Math.hypot(x - wx, z - wz);
    if (d < best) best = d;
  }
  // 南向出海：从峡谷河南端沿 x 缓漂到南岸
  const mouthX = canyonCxLocal(-200) + CANYON_ORIGIN.x;
  const mouthZ0 = z0;
  const mouthZ1 = LAND_BOUNDS.minZ - OCEAN.rim * 0.35;
  for (let wz = mouthZ1; wz <= mouthZ0; wz += step) {
    const t = clamp((wz - mouthZ1) / (mouthZ0 - mouthZ1 + 1e-6), 0, 1);
    const wx = lerp(mouthX + 18, mouthX, t);
    const d = Math.hypot(x - wx, z - wz);
    if (d < best) best = d;
  }
  return best;
}

function distToRainforestRiver(x: number, z: number): number {
  let best = 1e9;
  const z0 = RAINFOREST_ORIGIN.z - 200;
  const z1 = RAINFOREST_ORIGIN.z + 200;
  const step = 10;
  for (let wz = z0; wz <= z1; wz += step) {
    const lz = wz - RAINFOREST_ORIGIN.z;
    const wx = rfRiverX(lz) + RAINFOREST_ORIGIN.x;
    const d = Math.hypot(x - wx, z - wz);
    if (d < best) best = d;
  }
  // 东向 + 南向出海口
  const tipLz = -200;
  const tipX = rfRiverX(tipLz) + RAINFOREST_ORIGIN.x;
  const tipZ = z0;
  const eastX = LAND_BOUNDS.maxX + OCEAN.rim * 0.3;
  for (let wx = tipX; wx <= eastX; wx += step) {
    const t = clamp((wx - tipX) / (eastX - tipX + 1e-6), 0, 1);
    const wz = lerp(tipZ, LAND_BOUNDS.minZ + 20, t * 0.45);
    const d = Math.hypot(x - wx, z - wz);
    if (d < best) best = d;
  }
  const southZ = LAND_BOUNDS.minZ - OCEAN.rim * 0.3;
  for (let wz = southZ; wz <= tipZ; wz += step) {
    const t = clamp((wz - southZ) / (tipZ - southZ + 1e-6), 0, 1);
    const wx = lerp(tipX + 40, tipX, t);
    const d = Math.hypot(x - wx, z - wz);
    if (d < best) best = d;
  }
  return best;
}

/**
 * 河道掏槽深度（米）。近海口加宽加深，与海岸软坡衔接。
 */
export function riverOutflowCarve(x: number, z: number): number {
  const ow = oceanWeight(x, z);
  const dCanyon = distToCanyonRiver(x, z);
  const dRf = distToRainforestRiver(x, z);
  const dist = Math.min(dCanyon, dRf);
  const half = lerp(11, 22, ow);
  if (dist >= half + 16) return 0;
  const bed = 1 - smoothstep(half * 0.35, half, dist);
  const bank = 1 - smoothstep(half, half + 16, dist);
  const depth = lerp(2.4, 5.2, ow);
  return depth * Math.max(bed, bank * 0.55);
}

/** 把陆地高度压到海岸/海床；内陆抬升避免贴海起伏被淹 */
export function applyCoastHeight(x: number, z: number, landH: number): number {
  const ow = oceanWeight(x, z);
  const sea = OCEAN.seaY;
  const bed = OCEAN.bedY;

  // 内陆：整体抬升 + 保证最低净空（港湾区由 harborHeight 单独处理，调用方在其后再调本函数时可跳过）
  let h = landH + OCEAN.landLift * (1 - smoothstep(0.08, 0.75, ow));
  const carve = riverOutflowCarve(x, z);
  if (carve > 0) h -= carve;

  // 峡谷谷底 / 出海河道等深槽不得被「最低净空」填成平地（否则河面成贴地表青条）
  const preserveChannel = carve > 0.75 || h < sea - 1.2;

  if (ow < 0.08) {
    if (preserveChannel) return h;
    return Math.max(h, sea + OCEAN.landMinAbove);
  }

  // 沙滩：略高于海平面；深海：沉到海床
  const target = lerp(sea + 0.55, bed, smoothstep(0.18, 0.95, ow));
  const blend = smoothstep(0.1, 0.78, ow);
  h = lerp(h, Math.min(h, target), blend);
  if (ow > 0.6) {
    h = lerp(h, bed, smoothstep(0.6, 1, ow));
  }
  // 近岸过渡带仍不低于浅滩（河道口除外）
  if (ow < 0.45 && !preserveChannel) {
    h = Math.max(h, sea + lerp(OCEAN.landMinAbove, 0.35, ow / 0.45));
  }
  return h;
}

const SAND = new Color(0xd2c095);
const WET = new Color(0xb89a6a);
const SEA_TINT = new Color(0x6a9aaa);

/** 沙滩 / 近海顶点色混合量 0..1 */
export function coastSandMix(x: number, z: number): number {
  const ow = oceanWeight(x, z);
  if (ow < 0.05) return 0;
  return smoothstep(0.05, 0.55, ow);
}

export function applyCoastColor(c: Color, x: number, z: number): void {
  const mix = coastSandMix(x, z);
  if (mix < 0.01) return;
  const ow = oceanWeight(x, z);
  c.lerp(SAND, mix * 0.85);
  c.lerp(WET, mix * smoothstep(0.25, 0.7, ow) * 0.55);
  if (ow > 0.65) c.lerp(SEA_TINT, smoothstep(0.65, 1, ow) * 0.4);
}
