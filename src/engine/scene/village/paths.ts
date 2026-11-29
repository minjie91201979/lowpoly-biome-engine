/** 新手村土路：广场裁切 + 贴地双层路带 */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  type Group,
} from 'three';
import { clamp } from '../../core/math';
import { VILLAGE_SQUARE } from '../../config/village';
import type { World } from '../../world/World';
import { makeRoadTexture } from '../plains/textures';

export function villageRoadSpans(
  x1: number,
  z1: number,
  dx: number,
  dz: number,
): Array<[number, number]> {
  const cutR = VILLAGE_SQUARE.r - 2;
  const a = dx * dx + dz * dz || 1;
  const b = 2 * (x1 * dx + z1 * dz);
  const c = x1 * x1 + z1 * z1 - cutR * cutR;
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return [[0, 1]];
  const sq = Math.sqrt(disc);
  const tA = (-b - sq) / (2 * a);
  const tB = (-b + sq) / (2 * a);
  if (tB <= 0 || tA >= 1) return [[0, 1]];
  const spans: Array<[number, number]> = [];
  if (tA > 0.001) spans.push([0, Math.min(tA, 1)]);
  if (tB < 0.999) spans.push([Math.max(tB, 0), 1]);
  return spans;
}

export function buildVillagePathSegment(
  world: World,
  group: Group,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  lift = 0,
): void {
  const tex = makeRoadTexture();
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len = Math.sqrt(dx * dx + dz * dz) || 1;
  const ang = Math.atan2(dx, dz);
  const layers = [
    { w: 10.5, col: 0x9c8058, op: 0.55, off: 0.1 },
    { w: 7.2, col: 0xc2a67a, op: 0.95, off: 0.22 },
  ];

  for (const sp of villageRoadSpans(x1, z1, dx, dz)) {
    const sx = x1 + dx * sp[0];
    const sz = z1 + dz * sp[0];
    const sdx = dx * (sp[1] - sp[0]);
    const sdz = dz * (sp[1] - sp[0]);
    const slen = Math.sqrt(sdx * sdx + sdz * sdz);
    if (slen < 0.6) continue;
    const steps = Math.max(3, Math.floor(slen / 3));

    for (const L of layers) {
      const pos: number[] = [];
      const uv: number[] = [];
      const idx: number[] = [];
      for (let r = 0; r <= steps; r++) {
        const t = r / steps;
        const px = sx + sdx * t;
        const pz = sz + sdz * t;
        const py = world.heightAt(px, pz) + L.off + lift;
        const gt = sp[0] + (sp[1] - sp[0]) * t;
        const wLocal = L.w * (0.7 + 0.3 * Math.sin(Math.min(gt, 1 - gt) * Math.PI));
        for (let s = 0; s < 2; s++) {
          const side = s ? 1 : -1;
          const nx = Math.cos(ang) * side;
          const nz = -Math.sin(ang) * side;
          pos.push(px + nx * wLocal * 0.5, py, pz + nz * wLocal * 0.5);
          uv.push(s, (sp[0] * len + slen * t) * 0.1167);
        }
        if (r < steps) {
          const a2 = r * 2;
          idx.push(a2, a2 + 1, a2 + 2, a2 + 1, a2 + 3, a2 + 2);
        }
      }
      const geo = new BufferGeometry();
      geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mesh = new Mesh(
        geo,
        new MeshStandardMaterial({
          color: L.col,
          map: tex,
          transparent: true,
          opacity: L.op,
          roughness: 1,
          side: DoubleSide,
          depthWrite: false,
        }),
      );
      group.add(mesh);
    }
  }
}

export function distAlongPaths(
  x: number,
  z: number,
  paths: ReadonlyArray<readonly [number, number, number, number]>,
): number {
  let best = 1e9;
  for (const P of paths) {
    const dx = P[2] - P[0];
    const dz = P[3] - P[1];
    const spans = villageRoadSpans(P[0], P[1], dx, dz);
    for (const sp of spans) {
      const sx = P[0] + dx * sp[0];
      const sz = P[1] + dz * sp[0];
      const vx = dx * (sp[1] - sp[0]);
      const vz = dz * (sp[1] - sp[0]);
      const len2 = vx * vx + vz * vz || 1;
      const t = clamp(((x - sx) * vx + (z - sz) * vz) / len2, 0, 1);
      const qx = sx + vx * t;
      const qz = sz + vz * t;
      const d = Math.hypot(x - qx, z - qz);
      if (d < best) best = d;
    }
  }
  return best;
}