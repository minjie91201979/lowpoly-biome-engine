import type { Object3D, Vector3 } from 'three';
import { PHYS } from '../config/physics';
import { clamp } from '../core/math';
import { isOnIce } from '../scene/terrain/height';
import type { Platform } from '../types';
import type { World } from '../world/World';

export interface MoveOpts {
  /** 冰雪群系：湖缘放宽坡度限制，便于上下冰面 */
  icePass?: boolean;
}

export function platformContains(p: Platform, x: number, z: number): boolean {
  const r = p.r + PHYS.playerR * 0.45;
  const dx = x - p.x;
  const dz = z - p.z;
  return dx * dx + dz * dz <= r * r;
}

export function supportHeightAt(
  world: World,
  x: number,
  z: number,
  footY: number,
  prevY?: number,
): { y: number; platform: Platform | null } {
  let best = world.surfaceHeightAt(x, z);
  let bestP: Platform | null = null;
  const ceiling = (prevY === undefined ? footY : prevY) + 0.45;
  for (const p of world.platforms) {
    if (p.top > ceiling || p.top <= best) continue;
    if (!platformContains(p, x, z)) continue;
    best = p.top;
    bestP = p;
  }
  return { y: best, platform: bestP };
}

export function pushOutStatic(world: World, pos: Vector3, radius: number, self?: Object3D): void {
  const player = world.player;
  for (let it = 0; it < PHYS.pushIters; it++) {
    let moved = false;
    for (const c of world.colliders) {
      if (self === player && player && player.position.y >= c.top - 0.4) continue;
      let dx = pos.x - c.x;
      let dz = pos.z - c.z;
      const min = radius + c.r;
      let d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      let d = Math.sqrt(d2);
      if (d < 1e-4) {
        dx = 1;
        dz = 0;
        d = 1;
      }
      const k = (min - d) / d;
      pos.x += dx * k;
      pos.z += dz * k;
      moved = true;
    }
    if (!moved) break;
  }
  pos.x = clamp(pos.x, world.bounds.minX, world.bounds.maxX);
  pos.z = clamp(pos.z, world.bounds.minZ, world.bounds.maxZ);
}

export function moveWithCollision(
  world: World,
  pos: Vector3,
  dx: number,
  dz: number,
  radius: number,
  self?: Object3D,
  opts?: MoveOpts,
): void {
  const ox = pos.x;
  const oz = pos.z;
  const h0 = world.surfaceHeightAt(ox, oz);
  let nx = clamp(ox + dx, world.bounds.minX, world.bounds.maxX);
  let nz = clamp(oz + dz, world.bounds.minZ, world.bounds.maxZ);
  const dist = Math.sqrt(dx * dx + dz * dz);

  const onPlatform = self === world.player && world.jump.support !== null;
  const airPass =
    onPlatform ||
    (self === world.player && world.jump.airborne && world.player!.position.y > h0 + 0.35);
  const refH = airPass
    ? Math.max(
        h0,
        world.player!.position.y - 0.6,
        onPlatform && world.jump.support ? world.jump.support.top : -Infinity,
      )
    : h0;
  const icePass =
    !!opts?.icePass && (isOnIce(ox, oz, 3) || isOnIce(nx, nz, 3));
  let slopeLimit: number = icePass ? PHYS.maxSlope * 5 : PHYS.maxSlope;
  // 无缝大陆过渡带放宽爬坡，避免高度混合处被顶回
  if (world.overworldActive) slopeLimit = Math.max(slopeLimit, PHYS.maxSlope * 3.5);
  if (airPass) slopeLimit = 1e6;

  if (dist > 1e-5 && Math.abs(world.surfaceHeightAt(nx, nz) - refH) / dist > slopeLimit) {
    const tx = clamp(ox + dx, world.bounds.minX, world.bounds.maxX);
    if (Math.abs(world.surfaceHeightAt(tx, oz) - refH) <= slopeLimit * Math.abs(dx)) nx = tx;
    else nx = ox;
    const hx = world.surfaceHeightAt(nx, oz);
    const tz = clamp(oz + dz, world.bounds.minZ, world.bounds.maxZ);
    if (Math.abs(world.surfaceHeightAt(nx, tz) - hx) <= slopeLimit * Math.abs(dz)) nz = tz;
    else nz = oz;
  }
  pos.x = nx;
  pos.z = nz;
  pushOutStatic(world, pos, radius, self);
  if (
    !airPass &&
    Math.abs(world.surfaceHeightAt(pos.x, pos.z) - refH) / Math.max(dist, 0.35) > slopeLimit
  ) {
    pos.x = ox;
    pos.z = oz;
  }
}
