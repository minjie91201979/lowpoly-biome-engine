/** plains 空间查询：路 / 湖避让 */
import { PLAINS_ORIGIN } from '../../config/overworld';
import { LAKE_SPECS } from '../../config/world';
import { rand } from '../../core/math';
import type { World } from '../../world/World';

export function roadX(z: number): number {
  return Math.sin(z * 0.006) * 18;
}

export function isOnRoad(x: number, z: number, pad = 0): boolean {
  return Math.abs(x - roadX(z)) < 4.5 + pad;
}

export function isInLake(world: World, x: number, z: number, pad = 0): boolean {
  // 湖规格存平原局部坐标；无缝模式下把世界坐标转回局部再测
  let qx = x;
  let qz = z;
  if (world.overworldActive) {
    qx -= PLAINS_ORIGIN.x;
    qz -= PLAINS_ORIGIN.z;
  }
  const list = world.lakes.length ? world.lakes : LAKE_SPECS;
  for (const L of list) {
    const dx = qx - L.x;
    const dz = qz - L.z;
    if (Math.sqrt(dx * dx + dz * dz) < L.r + pad) return true;
  }
  return false;
}

export function sampleXZ(world: World, pad: number): [number, number] {
  let x = rand(-185, 185);
  let z = rand(-185, 185);
  let tries = 0;
  while ((isOnRoad(x, z, pad + 2) || isInLake(world, x, z, pad + 2)) && tries < 12) {
    x = rand(-185, 185);
    z = rand(-185, 185);
    tries++;
  }
  if (isOnRoad(x, z, pad + 2) || isInLake(world, x, z, pad + 2)) return [900, 900];
  return [x, z];
}
