/** 大陆统一路网：村径 + 平原土路 + 北向连接段（世界坐标） */
import { PLAINS_ORIGIN } from '../../config/overworld';
import { PLAINS_HUB } from '../../config/portals';
import { clamp, smoothstep } from '../../core/math';
import { roadX } from '../plains/query';
import { villagePathDist } from '../village/query';
import { plainsBlendWeight, plainsLocalToWorld } from './region';

/** 村北口 → 平原路南端的连接折线（世界坐标） */
export function overworldConnectorPath(): readonly [number, number, number, number] {
  // 接到平原土路更深处，避免只连到缝边就断
  const lz = PLAINS_HUB.z + 35;
  const hub = plainsLocalToWorld(roadX(lz), lz);
  return [0, 122, hub.x, hub.z];
}

function distToSegment(
  x: number,
  z: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): number {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const len2 = dx * dx + dz * dz || 1;
  const t = clamp(((x - x1) * dx + (z - z1) * dz) / len2, 0, 1);
  return Math.hypot(x - (x1 + dx * t), z - (z1 + dz * t));
}

/** 距最近道路中心线的距离（世界坐标） */
export function overworldRoadDist(x: number, z: number): number {
  let best = villagePathDist(x, z);

  // 东出村延长线
  best = Math.min(best, distToSegment(x, z, 96, 8, 178, 8));

  // 北向连接平原
  const C = overworldConnectorPath();
  best = Math.min(best, distToSegment(x, z, C[0], C[1], C[2], C[3]));

  // 平原土路（局部 → 世界）
  const lx = x - PLAINS_ORIGIN.x;
  const lz = z - PLAINS_ORIGIN.z;
  const pr = Math.abs(lx - roadX(lz));
  // 仅在平原权重区计入
  const w = plainsBlendWeight(x, z);
  if (w > 0.05) best = Math.min(best, pr + (1 - w) * 4);

  // 港湾栈桥方向（广场南 → 码头）
  best = Math.min(best, distToSegment(x, z, 0, -98, 0, -112));

  return best;
}

/** 0..1 路面遮罩，用于地形着色与轻微下挖 */
export function overworldRoadMask(x: number, z: number): number {
  const d = overworldRoadDist(x, z);
  return 1 - smoothstep(3.4, 6.8, d);
}
