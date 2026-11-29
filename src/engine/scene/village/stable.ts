/** 马棚：棚屋木构架 + 绿瓦顶 + 围场栅栏门 + 料槽 + 马匹巡游（对齐 legacy） */
import { BoxGeometry, Group, Mesh, type Object3D } from 'three';
import {
  STABLE_BARN,
  STABLE_PADDOCK,
  STABLE_REGION,
} from '../../config/village';
import { clamp, lerp, rand } from '../../core/math';
import type { World } from '../../world/World';
import { addRoofStand } from './buildings';
import type { HorseRuntime } from './types';
import {
  VBBox,
  VBCone,
  VBCyl,
  VBGable,
  VBIco,
  VBInst,
  VBM,
  type VbInstanceRow,
} from './prims';

const HORSE_COLORS = [
  { name: 'chestnut', body: 0x9c5a30, mane: 0x4a2c18, sock: 0xe8dcc0 },
  { name: 'cream', body: 0xe2d8bf, mane: 0xb8a888, sock: 0xf2ecdc },
  { name: 'dappled', body: 0x8a8a84, mane: 0x3a3632, sock: 0xd8d4c8 },
  { name: 'bay', body: 0x4a3a2c, mane: 0x241c14, sock: 0xc0b49a },
] as const;

export function makeHorse(C: (typeof HORSE_COLORS)[number]): Group {
  const g = new Group();
  const bodyM = VBM(C.body);
  const maneM = VBM(C.mane);
  const sockM = VBM(C.sock);
  const darkM = VBM(0x2c2118);
  const hoofM = VBM(0x3a3028);

  VBBox(g, bodyM, 1.45, 1.5, 2.9, 0, 2.05, 0);
  VBBox(g, bodyM, 1.3, 0.55, 1.1, 0, 2.5, -0.95);

  const legs: Group[] = [];
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const hip = new Group();
      hip.position.set(sx * 0.52, 1.55, sz * 1.05);
      VBBox(hip, bodyM, 0.36, 1.05, 0.38, 0, -0.52, 0);
      VBBox(hip, sockM, 0.38, 0.3, 0.4, 0, -1.18, 0);
      VBBox(hip, hoofM, 0.4, 0.18, 0.44, 0, -1.42, 0.02);
      g.add(hip);
      legs.push(hip);
    }
  }

  const neck = VBBox(g, bodyM, 0.85, 1.55, 0.95, 0, 2.9, 1.02);
  neck.rotation.x = -0.38;

  const head = new Group();
  head.position.set(0, 3.55, 1.45);
  VBBox(head, bodyM, 0.72, 0.85, 1.0, 0, 0, 0);
  VBBox(head, bodyM, 0.6, 0.5, 0.75, 0, -0.28, 0.6);
  VBBox(head, darkM, 0.09, 0.09, 0.05, -0.28, 0.12, 0.52);
  VBBox(head, darkM, 0.09, 0.09, 0.05, 0.28, 0.12, 0.52);
  VBCone(head, bodyM, 0.16, 0.4, 4, -0.24, 0.55, -0.2);
  VBCone(head, bodyM, 0.16, 0.4, 4, 0.24, 0.55, -0.2);
  for (let mi = 0; mi < 5; mi++) {
    VBCone(head, maneM, 0.2, 0.5, 4, 0, 0.28 + mi * 0.16, -0.42 - mi * 0.15, 0, -0.35);
  }
  g.add(head);

  const tail = new Group();
  tail.position.set(0, 2.5, -1.5);
  VBCone(tail, maneM, 0.3, 1.25, 5, 0, -0.55, -0.2, 0, 0.35);
  g.add(tail);

  if (C.name === 'dappled') {
    for (let di = 0; di < 5; di++) {
      VBBox(
        g,
        VBM(0xd0ccc0),
        1.48,
        rand(0.3, 0.6),
        rand(0.4, 0.8),
        0,
        rand(1.8, 2.7),
        rand(-1.2, 1.2),
      );
    }
  }

  g.userData.legs = legs;
  g.userData.head = head;
  g.userData.tail = tail;
  g.scale.setScalar(1.05);
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return g;
}

function newHorseTarget(h: HorseRuntime): void {
  const P = STABLE_PADDOCK;
  h.target.x = rand(P.x0 + 2.5, P.x1 - 2.5);
  h.target.z = rand(P.z0 + 2.5, P.z1 - 2.5);
}

export function buildStable(world: World, group: Group, dummy: Object3D): void {
  world.horses = [];
  const Y = STABLE_REGION.y;
  const cx = (STABLE_REGION.x0 + STABLE_REGION.x1) / 2;
  const cz = (STABLE_REGION.z0 + STABLE_REGION.z1) / 2;

  const woodM = VBM(0x8a6038);
  const darkWoodM = VBM(0x5e4026);
  const plankM = VBM(0xa87c4c);
  const stoneM = VBM(0x9a9a92);
  const hayM = VBM(0xd9b552);
  const hayDarkM = VBM(0xb8933c);
  const metalM = VBM(0x8a8a8e);
  const dirtM = VBM(0xb08a58);
  const dirtDarkM = VBM(0x96703f);

  // 夯实泥地（棚屋 + 围场一整块）
  const ground = new Group();
  ground.position.set(cx, Y, cz);
  VBBox(ground, VBM(0x8f7a52), 27, 0.36, 27, 0, 0.16, 0);
  VBBox(ground, dirtM, 26, 0.16, 26, 0, 0.38, 0);
  for (let si = 0; si < 18; si++) {
    VBBox(
      ground,
      dirtDarkM,
      rand(0.8, 2.2),
      0.03,
      rand(0.8, 1.8),
      rand(-12, 12),
      0.48,
      rand(-12, 12),
      rand(0, 3),
    );
  }
  group.add(ground);

  // 棚屋：局部 group 旋转 90°，屋脊沿世界 X，正面朝南敞开
  const barn = new Group();
  barn.position.set(STABLE_BARN.x, Y + 0.45, STABLE_BARN.z);
  barn.rotation.y = Math.PI / 2;
  const BW = 10;
  const BD = 24;
  const BH = STABLE_BARN.h;

  VBBox(barn, stoneM, BW + 1.4, 0.5, BD + 1.4, 0, 0.25, 0);
  for (let bs = -1; bs <= 1; bs += 2) {
    for (let bi = -2; bi <= 2; bi++) {
      VBBox(
        barn,
        woodM,
        0.55,
        BH,
        0.55,
        bs * (BW / 2 - 0.5),
        0.5 + BH / 2,
        (bi * (BD / 2 - 0.8)) / 2,
      );
    }
  }
  // 后墙（局部 +x → 世界北侧）+ 两端半高护板
  VBBox(barn, plankM, 0.28, 2.6, BD - 1.2, BW / 2 - 0.25, 0.5 + 1.3, 0);
  for (let bz2 = -1; bz2 <= 1; bz2 += 2) {
    VBBox(barn, plankM, BW - 1.2, 1.9, 0.28, 0, 0.5 + 0.95, bz2 * (BD / 2 - 0.35));
  }
  // 斜撑
  for (let bk = -2; bk <= 2; bk++) {
    const bzz = (bk * (BD / 2 - 0.8)) / 2;
    VBBox(barn, woodM, 0.28, 2.0, 0.28, BW / 2 - 1.1, 0.5 + BH - 0.95, bzz, 0, 0.7);
    VBBox(barn, woodM, 0.28, 2.0, 0.28, -BW / 2 + 1.1, 0.5 + BH - 0.95, bzz, 0, -0.7);
  }
  // 干草架
  VBBox(barn, darkWoodM, 1.6, 0.22, 11, -BW / 2 + 1.7, 0.5 + 1.35, -5.0);
  VBBox(barn, darkWoodM, 1.6, 0.22, 11, -BW / 2 + 1.7, 0.5 + 2.85, -5.0);
  for (let hy = 0; hy < 2; hy++) {
    for (let hz = 0; hz < 4; hz++) {
      VBBox(
        barn,
        (hy + hz) % 2 ? hayM : hayDarkM,
        1.3,
        0.9,
        2.4,
        -BW / 2 + 1.7,
        0.5 + 1.85 + hy * 1.5,
        -9.2 + hz * 2.8,
        rand(-0.07, 0.07),
      );
    }
  }
  // 水桶 + 铁箍
  VBCyl(barn, woodM, 0.82, 0.82, 1.45, 10, 2.6, 0.5 + 0.72, 4.0);
  VBCyl(barn, metalM, 0.86, 0.86, 0.13, 10, 2.6, 0.5 + 0.3, 4.0);
  VBCyl(barn, metalM, 0.86, 0.86, 0.13, 10, 2.6, 0.5 + 1.15, 4.0);
  // 绿瓦双坡屋顶
  VBGable(
    barn,
    {
      w: BW,
      d: BD,
      rise: 2.9,
      y0: 0.5 + BH,
      ov: 1.1,
      mat: VBM(0x5f9228),
      tileMats: [VBM(0x7ab537), VBM(0x8cc444), VBM(0x68a02c), VBM(0x9ad255)],
      trim: darkWoodM,
      gableMat: plankM,
      rows: 5,
      cols: 11,
    },
    dummy,
  );
  group.add(barn);

  // 木栅围场：四边立柱 + 两道横杆，南侧留门洞
  const P = STABLE_PADDOCK;
  const postList: VbInstanceRow[] = [];
  const railList: VbInstanceRow[] = [];
  const addFenceEdge = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    gapCenter?: number,
    gapHalf?: number,
  ): void => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const n = Math.max(2, Math.round(len / 2.6));
    const alongX = Math.abs(dx) > Math.abs(dz);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = x1 + dx * t;
      const z = z1 + dz * t;
      if (
        gapCenter !== undefined &&
        gapHalf !== undefined &&
        Math.abs((alongX ? x : z) - gapCenter) < gapHalf
      ) {
        continue;
      }
      postList.push([x, Y + 0.45 + 0.95, z, 0, 0, 0, 1, 1, 1]);
    }
    const ang = -Math.atan2(dz, dx);
    for (let j = 0; j < n; j++) {
      const t0 = j / n;
      const t1 = (j + 1) / n;
      const mx = x1 + (dx * (t0 + t1)) / 2;
      const mz = z1 + (dz * (t0 + t1)) / 2;
      if (
        gapCenter !== undefined &&
        gapHalf !== undefined &&
        Math.abs((alongX ? mx : mz) - gapCenter) < gapHalf
      ) {
        continue;
      }
      for (let r = 0; r < 2; r++) {
        railList.push([
          mx,
          Y + 0.45 + 0.62 + r * 0.66,
          mz,
          0,
          ang,
          0,
          (len / n) * 1.02,
          1,
          1,
        ]);
      }
    }
  };
  const midX = (P.x0 + P.x1) / 2;
  addFenceEdge(P.x0, P.z0, P.x1, P.z0);
  addFenceEdge(P.x0, P.z1, P.x1, P.z1, midX, 3.2);
  addFenceEdge(P.x0, P.z0, P.x0, P.z1);
  addFenceEdge(P.x1, P.z0, P.x1, P.z1);

  const fenceG = new Group();
  VBInst(fenceG, new BoxGeometry(0.34, 1.9, 0.34), woodM, postList, dummy);
  VBInst(fenceG, new BoxGeometry(1, 0.2, 0.18), darkWoodM, railList, dummy);
  group.add(fenceG);

  // 门口粗门柱 + 半开木门
  const gate = new Group();
  gate.position.set(midX, Y + 0.45, P.z1);
  VBBox(gate, darkWoodM, 0.55, 2.3, 0.55, -3.3, 1.15, 0);
  VBBox(gate, darkWoodM, 0.55, 2.3, 0.55, 3.3, 1.15, 0);
  VBBox(gate, woodM, 2.6, 1.25, 0.16, -1.8, 0.75, 0, 0.55);
  for (let gl = 0; gl < 3; gl++) {
    VBBox(gate, darkWoodM, 0.12, 1.1, 0.2, -2.8 + gl * 0.9, 0.75, 0.12, 0.55);
  }
  group.add(gate);

  // 长条木料槽 + 槽内干草
  const trough = new Group();
  trough.position.set(midX, Y + 0.45, P.z0 + 1.6);
  VBBox(trough, woodM, 13, 0.85, 1.5, 0, 0.5, 0);
  VBBox(trough, VBM(0x5e4026), 12.2, 0.1, 1.05, 0, 0.96, 0);
  for (let tg = -1; tg <= 1; tg += 2) {
    VBBox(trough, darkWoodM, 0.5, 1.0, 1.7, tg * 6.1, 0.5, 0);
  }
  for (let th2 = 0; th2 < 6; th2++) {
    VBIco(trough, hayM, 0.26, -5.2 + th2 * 2.1, 1.05, rand(-0.25, 0.25));
  }
  group.add(trough);

  // 棚屋本体挡住玩家（与 legacy 一致用 z=18）
  world.addCollider(STABLE_BARN.x, STABLE_BARN.z, 9.5, Y + 4.5);
  addRoofStand(world, STABLE_BARN.x, STABLE_BARN.z, Y + 0.45, 24, 10, STABLE_BARN.h, 2.9, 0.5);

  // 四匹不同毛色的马
  for (let hi = 0; hi < HORSE_COLORS.length; hi++) {
    const col = HORSE_COLORS[hi]!;
    const mesh = makeHorse(col);
    mesh.position.set(
      rand(P.x0 + 3, P.x1 - 3),
      Y + 0.46,
      rand(P.z0 + 3, P.z1 - 3),
    );
    mesh.rotation.y = rand(0, 6.28);
    group.add(mesh);
    const hv: HorseRuntime = {
      mesh,
      target: { x: 0, z: 0 },
      speed: rand(1.1, 1.9),
      wait: rand(0, 2),
      phase: rand(0, 6.28),
      walk: rand(0, 6.28),
      moving: 0,
      graze: 0,
    };
    newHorseTarget(hv);
    world.horses.push(hv);
  }
}

export function updateHorses(dt: number, time: number, world: World): void {
  const Y = STABLE_REGION.y + 0.46;
  for (const h of world.horses) {
    const p = h.mesh.position;
    const U = h.mesh.userData;
    if (h.wait > 0) {
      h.wait -= dt;
      h.moving = 0;
    } else {
      const dx = h.target.x - p.x;
      const dz = h.target.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        h.wait = rand(2.5, 6);
        h.graze = Math.random() < 0.62 ? 1 : 0;
        newHorseTarget(h);
      } else {
        const step = Math.min(h.speed * dt, dist);
        p.x += (dx / dist) * step;
        p.z += (dz / dist) * step;
        h.mesh.rotation.y = Math.atan2(dx, dz);
        h.moving = 1;
        h.graze = 0;
      }
    }
    p.y = Y;
    h.walk += dt * (h.moving ? 5.5 : 0.8);
    const sw = Math.sin(h.walk + h.phase);
    const legs = U.legs as Group[];
    for (let j = 0; j < legs.length; j++) {
      legs[j]!.rotation.x = sw * (j < 2 ? 1 : -1) * 0.42 * h.moving;
    }
    const head = U.head as Group;
    head.rotation.x = lerp(head.rotation.x, h.graze ? 0.85 : 0, clamp(dt * 3, 0, 1));
    const tail = U.tail as Group;
    tail.rotation.z = Math.sin(time * 2.2 + h.phase) * 0.28;
    tail.rotation.x = Math.sin(time * 1.3 + h.phase) * 0.12;
  }
}
