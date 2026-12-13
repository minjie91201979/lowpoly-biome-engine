/**
 * 教堂背面墓地：墓碑 + 坟头，南侧再铺一片树林。
 * 墓碑朝向教堂（+Z），与教堂台地同高。
 */
import { BoxGeometry, CylinderGeometry, Group, SphereGeometry, type Object3D } from 'three';
import { VILLAGE_CHURCH_WOODS, VILLAGE_GRAVEYARD } from '../../config/village';
import { rand } from '../../core/math';
import type { World } from '../../world/World';
import { VBBox, VBCone, VBCyl, VBInst, VBInstM, VBM, type VbInstanceRow } from './prims';

function plantTree(
  group: Group,
  world: World,
  x: number,
  z: number,
  scale: number,
  leafHex: number,
): void {
  const y = world.heightAt(x, z);
  const trunk = VBM(0x5a3e24);
  const leaf = VBM(leafHex);
  VBCyl(group, trunk, 0.32 * scale, 0.48 * scale, 4.6 * scale, 5, x, y + 2.3 * scale, z);
  VBCone(group, leaf, 1.85 * scale, 3.8 * scale, 6, x, y + 5.0 * scale, z);
  VBCone(group, VBM(0x245a2c), 1.35 * scale, 2.6 * scale, 6, x, y + 6.6 * scale, z);
  world.addCollider(x, z, 0.55 * scale, y + 4.6 * scale);
  world.addPlatform(x, z, 1.4 * scale, y + 6.8 * scale);
}

export function buildChurchGraveyard(world: World, group: Group, dummy: Object3D): void {
  const y0 = VILLAGE_GRAVEYARD.y;
  const g = new Group();
  g.position.set(VILLAGE_GRAVEYARD.x, 0, VILLAGE_GRAVEYARD.z);
  group.add(g);

  const stone = VBM(0x9a958c);
  const stoneD = VBM(0x7a756c);
  const stoneL = VBM(0xb8b3aa);
  const dirt = VBM(0x6a5438);
  const dirtD = VBM(0x53432c);
  const iron = VBM(0x3a3e44, { metalness: 0.35, roughness: 0.55 });
  const moss = VBM(0x4a6a38);

  // 墓地土坪
  VBBox(g, VBM(0x5e7048), 32, 0.1, 28, 0, y0 + 0.04, 0);

  // 围栏：铁柱 + 横杆
  const posts: VbInstanceRow[] = [];
  const rails: VbInstanceRow[] = [];
  const hw = 15.5;
  const hd = 13.2;
  const corners: Array<[number, number]> = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
    [-hw, -hd],
  ];
  for (let e = 0; e < 4; e++) {
    const a = corners[e]!;
    const b = corners[e + 1]!;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const n = Math.max(2, Math.round(len / 2.6));
    // 北侧留墓园入口
    const northGate = e === 2;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const px = a[0] + dx * t;
      const pz = a[1] + dz * t;
      if (northGate && Math.abs(px) < 2.4) continue;
      posts.push([px, y0 + 0.85, pz, 0, 0, 0, 1, 1, 1]);
      if (i < n) {
        const mx = a[0] + dx * (t + 0.5 / n);
        const mz = a[1] + dz * (t + 0.5 / n);
        if (northGate && Math.abs(mx) < 2.6) continue;
        const ang = Math.atan2(-dz, dx);
        rails.push([mx, y0 + 0.55, mz, 0, ang, 0, len / n / 2.4, 1, 1]);
        rails.push([mx, y0 + 1.05, mz, 0, ang, 0, len / n / 2.4, 1, 1]);
      }
    }
  }
  VBInst(g, new CylinderGeometry(0.07, 0.08, 1.7, 5), iron, posts, dummy);
  VBInst(g, new BoxGeometry(2.4, 0.07, 0.07), iron, rails, dummy);

  // 北门矮石柱
  for (const sx of [-2.5, 2.5] as const) {
    VBBox(g, stoneD, 0.45, 1.5, 0.45, sx, y0 + 0.75, hd);
    VBBox(g, stoneL, 0.55, 0.16, 0.55, sx, y0 + 1.55, hd);
  }

  const mounds: VbInstanceRow[][] = [[], []];
  const slabs: VbInstanceRow[][] = [[], []];
  const caps: VbInstanceRow[] = [];
  const crosses: VbInstanceRow[] = [];

  const cols = 6;
  const rows = 4;
  world.graves = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = (c - (cols - 1) / 2) * 4.6 + rand(-0.35, 0.35);
      const z = -8.4 + r * 5.1 + rand(-0.28, 0.28);
      const lean = rand(-0.12, 0.12);
      const yaw = rand(-0.08, 0.08);
      const mh = rand(0.85, 1.15);
      const kind = (r * 3 + c) % 5;

      mounds[(r + c) % 2]!.push([
        x,
        y0 + 0.22 * mh,
        z - 0.55,
        0,
        yaw,
        0,
        1.15 * mh,
        0.42 * mh,
        0.95 * mh,
      ]);

      if (kind === 3) {
        crosses.push([x, y0 + 0.95, z + 0.55, 0, yaw, lean, 1, 1, 1]);
      } else {
        const h = kind === 0 ? 1.25 : kind === 1 ? 1.05 : 0.92;
        const w = kind === 2 ? 0.82 : 0.52;
        slabs[(r + c) % 2]!.push([x, y0 + h / 2 + 0.08, z + 0.62, 0, yaw, lean, w, h, 0.16]);
        if (kind !== 2) {
          caps.push([x, y0 + h + 0.18, z + 0.62, Math.PI / 2, yaw, lean, 1, 1, 1]);
        }
      }

      const wx = VILLAGE_GRAVEYARD.x + x;
      const wz = VILLAGE_GRAVEYARD.z + z;
      world.addCollider(wx, wz + 0.5, 0.55, y0 + 1.1);

      const root = new Group();
      root.position.set(x, y0, z);
      g.add(root);
      world.graves.push({
        x: wx,
        z: wz,
        y: y0,
        offered: false,
        looted: false,
        root,
      });
    }
  }

  VBInstM(g, new SphereGeometry(1, 6, 4), [dirt, dirtD], mounds, dummy);
  VBInstM(g, new BoxGeometry(1, 1, 1), [stone, stoneD], slabs, dummy);
  VBInst(g, new CylinderGeometry(0.28, 0.28, 0.22, 7), stoneL, caps, dummy);

  if (crosses.length) {
    const crossG = new Group();
    g.add(crossG);
    const crossRows: VbInstanceRow[] = [];
    const barRows: VbInstanceRow[] = [];
    for (const c of crosses) {
      crossRows.push([c[0], c[1] + 0.15, c[2], c[3], c[4], c[5], 0.14, 1.35, 0.12]);
      barRows.push([c[0], c[1] + 0.35, c[2], c[3], c[4], c[5], 0.72, 0.14, 0.12]);
    }
    VBInst(crossG, new BoxGeometry(1, 1, 1), stone, crossRows, dummy);
    VBInst(crossG, new BoxGeometry(1, 1, 1), stoneD, barRows, dummy);
  }

  // 角落苔藓灌木
  for (const b of [
    [-13.5, -11],
    [13.2, -10.5],
    [-12.8, 10.5],
    [13.6, 9.8],
  ] as const) {
    VBCone(g, moss, 0.85, 1.1, 6, b[0], y0 + 0.55, b[1]);
  }

  buildChurchWoods(world, group);
}

function buildChurchWoods(world: World, group: Group): void {
  const woods = new Group();
  group.add(woods);
  const cx = VILLAGE_CHURCH_WOODS.x;
  const cz = VILLAGE_CHURCH_WOODS.z;
  const leafCols = [0x2f7a38, 0x3a8c42, 0x276832, 0x458a3c];

  /** 村南码头通道两侧少种树 */
  const blocksDock = (x: number, z: number): boolean =>
    Math.abs(x) < 16 && z < -94;

  for (let i = 0; i < 22; i++) {
    const a = rand(0, Math.PI * 2);
    const r = Math.sqrt(Math.random()) * (VILLAGE_CHURCH_WOODS.r - 1.2);
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r * 0.85 - 1.5;
    if (z > -88 || blocksDock(x, z)) continue;
    plantTree(woods, world, x, z, rand(0.85, 1.55), leafCols[i % leafCols.length]!);
  }

  // 岸边只留两侧远一点的点缀，去掉正对码头口的几棵
  for (const extra of [
    [-18, -90],
    [17, -91],
    [-22, -98],
    [21, -97],
  ] as const) {
    if (blocksDock(extra[0], extra[1])) continue;
    plantTree(woods, world, extra[0], extra[1], rand(1.05, 1.65), 0x2d6e34);
  }
}
