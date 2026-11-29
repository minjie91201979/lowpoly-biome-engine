/** 新手村地标建筑（完整对齐 legacy biome-explorer） */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  PointLight,
  type Object3D,
} from 'three';
import { rand } from '../../core/math';
import type { World } from '../../world/World';
import {
  VBBox,
  VBBrickBox,
  VBCone,
  VBCyl,
  VBGable,
  VBIco,
  VBInst,
  VBInstM,
  VBM,
  VBRedLantern,
  VBTorus,
  type VbInstanceRow,
} from './prims';

export interface VillageHouseOpts {
  style?: 'chief' | 'villager';
  wall: number;
  roof?: number;
  w?: number;
  d?: number;
  h?: number;
  roofH?: number;
  trim?: number;
  chimney?: boolean;
  bigDoor?: boolean;
}

export function makeVillageHouse(opt: VillageHouseOpts, dummy: Object3D): Group {
  const g = new Group();
  const chief = opt.style === 'chief';
  const w = opt.w ?? 10;
  const d = opt.d ?? 8;
  const h = opt.h ?? 4.2;
  const wallMat = VBM(opt.wall);
  const woodMat = VBM(opt.trim ?? 0x7a5a38);
  const darkWood = VBM(chief ? 0x6b4526 : 0x5c4229);
  const stoneMat = VBM(0xa89f90);
  const stoneDark = VBM(0x8e8577);
  const glass = VBM(0xffeeb8, { emissive: 0xffd070, emissiveIntensity: 0.28, roughness: 0.55 });

  // 石砌台基 + 错缝石块
  VBBox(g, stoneMat, w + 1.7, 0.9, d + 1.7, 0, 0.45, 0);
  const sb: VbInstanceRow[][] = [[], []];
  const stoneCols = Math.floor(w / 1.05);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < stoneCols; i++) {
      const px = -w / 2 + (i + 0.5 + (row % 2 ? 0.5 : 0)) * (w / stoneCols);
      if (px > w / 2) continue;
      sb[(i + row) % 2]!.push([
        px,
        0.22 + row * 0.44,
        d / 2 + 0.88,
        0,
        0,
        0,
        (w / stoneCols) * 0.9,
        0.4,
        0.16,
      ]);
    }
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [stoneMat, stoneDark], sb, dummy);

  // 墙体
  VBBox(g, wallMat, w, h, d, 0, 0.9 + h / 2, 0);
  if (chief) {
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        VBBox(g, woodMat, 0.5, h, 0.5, (sx * w) / 2, 0.9 + h / 2, (sz * d) / 2);
      }
    }
    for (let lvl = 0; lvl < 2; lvl++) {
      const ly = 0.9 + (lvl ? h - 0.25 : 0.25);
      VBBox(g, woodMat, w + 0.15, 0.38, 0.3, 0, ly, d / 2 + 0.1);
      VBBox(g, woodMat, w + 0.15, 0.38, 0.3, 0, ly, -d / 2 - 0.1);
      VBBox(g, woodMat, 0.3, 0.38, d + 0.15, w / 2 + 0.1, ly, 0);
      VBBox(g, woodMat, 0.3, 0.38, d + 0.15, -w / 2 - 0.1, ly, 0);
    }
    // 正面斜撑
    VBBox(g, woodMat, 0.26, 1.9, 0.26, -w * 0.3, 0.9 + h - 1.1, d / 2 + 0.14, 0, 0.55);
    VBBox(g, woodMat, 0.26, 1.9, 0.26, w * 0.3, 0.9 + h - 1.1, d / 2 + 0.14, 0, -0.55);
  } else {
    const planks: VbInstanceRow[][] = [[], []];
    const pn = Math.floor(w / 0.62);
    for (let pi = 0; pi < pn; pi++) {
      const qx = -w / 2 + (pi + 0.5) * (w / pn);
      planks[pi % 2]!.push([qx, 0.9 + h / 2, d / 2 + 0.04, 0, 0, 0, 0.08, h, 0.1]);
      planks[pi % 2]!.push([qx, 0.9 + h / 2, -d / 2 - 0.04, 0, 0, 0, 0.08, h, 0.1]);
    }
    VBInstM(g, new BoxGeometry(1, 1, 1), [VBM(0xb9a988), VBM(0xc9b998)], planks, dummy);
    for (let cx = -1; cx <= 1; cx += 2) {
      for (let cz = -1; cz <= 1; cz += 2) {
        VBBox(g, woodMat, 0.42, h + 0.2, 0.42, (cx * w) / 2, 0.9 + h / 2, (cz * d) / 2);
      }
    }
  }

  // 屋顶：村长家橙红瓦，村民家亮绿茅草
  const rise = opt.roofH ?? 3.2;
  const yEave = 0.9 + h;
  const tileMats = chief
    ? [VBM(0xc9622e), VBM(0xd6743a), VBM(0xb65326), VBM(0xdd8550)]
    : [VBM(0x7ab537), VBM(0x8cc444), VBM(0x68a02c), VBM(0x9ad255)];
  VBGable(
    g,
    {
      w,
      d,
      rise,
      y0: yEave,
      ov: chief ? 0.9 : 0.75,
      mat: chief ? VBM(0x9c4a24) : VBM(0x5f9228),
      tileMats,
      trim: chief ? VBM(0x6b3f22) : woodMat,
      gableMat: chief ? wallMat : VBM(0xb08a56),
      rows: chief ? 5 : 6,
      cols: chief ? 8 : 7,
    },
    dummy,
  );

  // 门（带拱形门楣）
  const doorH = chief ? 3.1 : 2.3;
  const doorW = chief ? 1.9 : 1.4;
  const doorZ = d / 2 + 0.14;
  VBBox(g, darkWood, doorW + 0.42, doorH + 0.42, 0.24, 0, 0.9 + doorH / 2, doorZ);
  VBBox(g, VBM(0x8a5f36), doorW, doorH, 0.26, 0, 0.9 + doorH / 2, doorZ + 0.06);
  VBTorus(g, woodMat, doorW / 2, 0.15, 0, 0.9 + doorH, doorZ + 0.12, Math.PI);
  VBIco(
    g,
    VBM(0xd8b24a, { metalness: 0.5, roughness: 0.4 }),
    0.1,
    doorW * 0.32,
    0.9 + doorH * 0.48,
    doorZ + 0.24,
  );
  for (let dl = -1; dl <= 1; dl += 2) {
    VBBox(g, darkWood, 0.07, doorH * 0.86, 0.05, dl * doorW * 0.24, 0.9 + doorH / 2, doorZ + 0.21);
  }
  // 门前石阶
  VBBox(g, stoneMat, doorW + 1.3, 0.28, 1.2, 0, 0.62, d / 2 + 1.0);
  VBBox(g, stoneDark, doorW + 1.8, 0.24, 0.9, 0, 0.32, d / 2 + 1.75);

  // 窗
  const winY = 0.9 + h * 0.6;
  const wx = chief ? [-w * 0.29, w * 0.29] : [-w * 0.28];
  for (const x of wx) {
    VBBox(g, woodMat, 1.75, 1.65, 0.24, x, winY, d / 2 + 0.12);
    VBBox(g, glass, 1.42, 1.32, 0.14, x, winY, d / 2 + 0.24);
    VBBox(g, woodMat, 0.11, 1.35, 0.08, x, winY, d / 2 + 0.32);
    VBBox(g, woodMat, 1.45, 0.11, 0.08, x, winY, d / 2 + 0.32);
    VBBox(g, woodMat, 1.95, 0.22, 0.34, x, winY - 0.9, d / 2 + 0.16);
  }

  if (chief) {
    // 侧面圆窗
    for (let cz2 = -1; cz2 <= 1; cz2 += 2) {
      const side = new Mesh(new CylinderGeometry(0.62, 0.62, 0.16, 10), glass);
      side.rotation.z = Math.PI / 2;
      side.position.set(w / 2 + 0.14, winY, cz2 * d * 0.2);
      side.castShadow = true;
      g.add(side);
      VBTorus(g, woodMat, 0.68, 0.12, w / 2 + 0.2, winY, cz2 * d * 0.2, Math.PI * 2, 0, Math.PI / 2, 0);
    }
    // 门廊：双柱 + 斜小顶 + 壁灯
    for (let ps = -1; ps <= 1; ps += 2) {
      VBBox(g, woodMat, 0.42, 3.5, 0.42, ps * 2.0, 2.65, d / 2 + 2.1);
    }
    VBBox(g, woodMat, 4.8, 0.28, 2.6, 0, 4.35, d / 2 + 1.7, 0, -0.18);
    VBBox(g, darkWood, 0.3, 0.45, 0.3, 1.55, 2.9, d / 2 + 0.32);
    VBBox(
      g,
      VBM(0xffd98a, { emissive: 0xffb347, emissiveIntensity: 1.1 }),
      0.34,
      0.46,
      0.34,
      1.55,
      3.3,
      d / 2 + 0.36,
    );
    VBCone(g, darkWood, 0.32, 0.3, 4, 1.55, 3.62, d / 2 + 0.36, Math.PI / 4);
    // 石砌烟囱
    VBCyl(g, stoneMat, 0.62, 0.72, 2.9, 6, w * 0.29, yEave + rise * 0.62, -d * 0.22);
    VBBox(g, stoneDark, 1.55, 0.28, 1.55, w * 0.29, yEave + rise * 0.62 + 1.55, -d * 0.22);
    // 灌木 + 短栅栏
    for (const b of [
      [-1, 1],
      [1, 1],
      [-1, -1],
    ] as const) {
      VBIco(g, VBM(0x5fa63a), 0.9, b[0] * (w / 2 + 0.9), 0.95, b[1] * (d / 2 + 1.0));
    }
    for (let fpi = 0; fpi < 3; fpi++) {
      VBBox(g, woodMat, 0.22, 1.5, 0.22, w / 2 + 1.6, 0.75, -1.5 + fpi * 1.7);
    }
    VBBox(g, woodMat, 0.16, 0.16, 3.6, w / 2 + 1.6, 1.1, 0.2);
  } else {
    // 柴火堆
    for (let lg = 0; lg < 6; lg++) {
      const lx = -w / 2 - 0.75 + (lg % 3) * 0.62;
      const ly = 0.55 + Math.floor(lg / 3) * 0.55;
      const log = new Mesh(new CylinderGeometry(0.28, 0.28, 1.5, 6), VBM(0x8a6236));
      log.rotation.x = Math.PI / 2;
      log.position.set(lx, ly, -d * 0.22);
      log.castShadow = true;
      g.add(log);
      VBCyl(g, VBM(0xc9a870), 0.27, 0.27, 0.05, 6, lx, ly, -d * 0.22 - 0.76, Math.PI / 2);
    }
    VBIco(g, VBM(0x5fa63a), 0.75, w / 2 + 0.8, 0.85, d * 0.3);
  }

  g.userData.resident = true;
  g.userData.isChief = chief;
  g.userData.doorZ = doorZ;
  g.userData.doorW = doorW;
  g.userData.doorH = doorH;
  g.userData.roof = { w, d, wallH: h, rise, base: 0.9 };

  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** 屋顶可站立平台：高度取屋檐到脊的中段 */
export function addRoofStand(
  world: World,
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  wallH: number,
  rise: number,
  base = 0.9,
): void {
  const top = y + base + wallH + Math.max(0.4, rise * 0.42);
  const r = Math.max(1.8, Math.min(w, d) * 0.5);
  world.addPlatform(x, z, r, top);
}

export function addMeshRoofStand(world: World, mesh: Group): void {
  const roof = mesh.userData.roof as
    | { w: number; d: number; wallH: number; rise: number; base?: number }
    | undefined;
  if (!roof) return;
  addRoofStand(
    world,
    mesh.position.x,
    mesh.position.z,
    mesh.position.y,
    roof.w,
    roof.d,
    roof.wallH,
    roof.rise,
    roof.base ?? 0.9,
  );
}

/** 中式祠堂：灰白石台基 + 红柱白墙 + 双层深灰瓦飞檐 + 红灯笼 + 香炉 */
export function makeAncestralHall(dummy: Object3D): Group {
  const g = new Group();
  const stone = VBM(0xb8b2a4);
  const stoneD = VBM(0x9a9486);
  const red = VBM(0xc23b2c);
  const redD = VBM(0x93291f);
  const white = VBM(0xe6e4dc);
  const tile = VBM(0x3a4452);
  const tileD = VBM(0x2c3440);
  const tileL = VBM(0x4a5666);
  const gold = VBM(0xd8b24a, { metalness: 0.35, roughness: 0.6 });

  // 台基 + 三级台阶 + 石栏
  VBBox(g, stone, 15, 1.1, 11, 0, 0.55, 0);
  for (let st = 0; st < 3; st++) {
    VBBox(g, st % 2 ? stoneD : stone, 6.4 + st * 0.7, 0.3, 1.0, 0, 0.15 + st * 0.32, 5.9 + st * 0.9);
  }
  for (let ss = -1; ss <= 1; ss += 2) {
    VBBox(g, stoneD, 0.7, 0.9, 0.7, ss * 3.9, 1.55, 5.1);
    VBBox(g, stoneD, 0.7, 0.9, 0.7, ss * 3.9, 1.55, -5.1);
  }

  // 白墙 + 深色大门 + 门框
  VBBox(g, white, 12.4, 4.3, 8.4, 0, 3.25, -0.3);
  VBBox(g, redD, 3.2, 3.6, 0.3, 0, 2.9, 3.95);
  VBBox(g, VBM(0x40241a), 2.7, 3.35, 0.16, 0, 2.85, 4.12);
  VBBox(g, gold, 3.7, 0.42, 0.34, 0, 4.7, 4.14);
  VBBox(g, red, 4.4, 0.28, 0.4, 0, 5.05, 4.14);
  VBBox(g, gold, 0.16, 0.5, 0.18, 0, 3.0, 4.24);
  for (let sw = -1; sw <= 1; sw += 2) {
    VBBox(g, red, 0.3, 0.32, 8.8, sw * 6.2, 1.35, -0.3);
    VBBox(g, red, 0.3, 0.32, 8.8, sw * 6.2, 5.25, -0.3);
  }

  // 前廊四根红柱 + 石柱础 + 斗拱
  for (let c = 0; c < 4; c++) {
    const px = -5.2 + c * 3.47;
    VBCyl(g, stoneD, 0.52, 0.58, 0.4, 8, px, 1.32, 4.9);
    VBCyl(g, red, 0.38, 0.42, 4.3, 8, px, 3.65, 4.9);
    VBBox(g, redD, 1.25, 0.3, 1.25, px, 5.9, 4.9);
    VBBox(g, gold, 0.85, 0.16, 0.85, px, 6.08, 4.9);
    VBBox(g, redD, 0.9, 0.22, 0.24, px, 5.4, 4.35, 0, 0.5);
  }
  VBBox(g, red, 13.6, 0.62, 0.7, 0, 6.25, 4.9);
  const hang: VbInstanceRow[] = [];
  for (let hi = 0; hi < 12; hi++) {
    hang.push([-6.0 + hi * 1.1, 5.82, 4.62, 0, 0, 0, 0.16, 0.55, 0.16]);
  }
  VBInst(g, new BoxGeometry(1, 1, 1), redD, hang, dummy);

  // 双层四坡飞檐屋顶
  const hipTier = (rB: number, rT: number, hh: number, y0: number, mat: ReturnType<typeof VBM>): void => {
    const fr = new Mesh(new CylinderGeometry(rT, rB, hh, 4), mat);
    fr.rotation.y = Math.PI / 4;
    fr.position.y = y0 + hh / 2;
    fr.castShadow = true;
    fr.receiveShadow = true;
    g.add(fr);
    for (let cr2 = 1; cr2 <= 3; cr2++) {
      const t2 = cr2 / 4;
      const rr2 = rB + (rT - rB) * t2;
      const side2 = rr2 * Math.SQRT2;
      const yy2 = y0 + hh * t2 + 0.03;
      const rm = cr2 % 2 ? tileD : tileL;
      for (let e2 = 0; e2 < 4; e2++) {
        const ea2 = (e2 * Math.PI) / 2;
        VBBox(g, rm, side2, 0.12, 0.2, Math.sin(ea2) * (side2 / 2), yy2, Math.cos(ea2) * (side2 / 2), ea2);
      }
    }
    const sideB = rB * Math.SQRT2 + 0.5;
    for (let e = 0; e < 4; e++) {
      const ea = (e * Math.PI) / 2;
      VBBox(
        g,
        tileD,
        sideB,
        0.38,
        0.55,
        Math.sin(ea) * (sideB / 2 + 0.2),
        y0,
        Math.cos(ea) * (sideB / 2 + 0.2),
        ea,
      );
    }
    for (let q = 0; q < 4; q++) {
      const qa = Math.PI / 4 + (q * Math.PI) / 2;
      const tip = new Mesh(new ConeGeometry(0.38, 1.5, 4), mat);
      tip.position.set(Math.cos(qa) * (rB * 0.98), y0 + 0.65, Math.sin(qa) * (rB * 0.98));
      tip.rotation.z = -Math.cos(qa) * 0.62;
      tip.rotation.x = Math.sin(qa) * 0.62;
      tip.castShadow = true;
      g.add(tip);
    }
  };
  hipTier(8.9, 5.4, 2.1, 6.45, tile);
  VBBox(g, red, 10.6, 0.95, 10.6, 0, 8.95, 0);
  VBBox(g, gold, 11.0, 0.18, 11.0, 0, 9.45, 0);
  hipTier(6.0, 1.2, 2.3, 9.5, tile);
  // 正脊与鸱吻
  VBBox(g, tileD, 5.6, 0.34, 0.5, 0, 11.95, 0);
  for (let rs = -1; rs <= 1; rs += 2) {
    VBCone(g, tileL, 0.42, 1.5, 4, rs * 2.7, 12.6, 0);
    VBIco(g, gold, 0.3, rs * 2.7, 13.4, 0);
  }

  VBRedLantern(g, -3.9, 5.1, 5.35, 1.15);
  VBRedLantern(g, 3.9, 5.1, 5.35, 1.15);

  // 香炉（鼎）：三足 + 双耳 + 三炷香
  VBCyl(g, VBM(0x5e5648, { metalness: 0.25, roughness: 0.8 }), 0.78, 0.9, 0.95, 8, 0, 1.75, 7.5);
  for (let ft = 0; ft < 3; ft++) {
    const fa = (ft * Math.PI * 2) / 3;
    VBBox(g, VBM(0x4e463a), 0.22, 0.55, 0.22, Math.cos(fa) * 0.55, 1.1, 7.5 + Math.sin(fa) * 0.55);
  }
  for (let hd = -1; hd <= 1; hd += 2) {
    VBTorus(g, VBM(0x5e5648), 0.28, 0.09, hd * 0.85, 2.2, 7.5, Math.PI, 0, Math.PI / 2, 0);
  }
  for (let ic = 0; ic < 3; ic++) {
    VBCyl(g, VBM(0x8a3a22), 0.045, 0.045, 1.1, 4, -0.35 + ic * 0.35, 2.75, 7.5);
    VBIco(
      g,
      VBM(0xff8a3c, { emissive: 0xff5a10, emissiveIntensity: 1.2 }),
      0.09,
      -0.35 + ic * 0.35,
      3.32,
      7.5,
    );
  }

  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** 铁匠铺：敞开木棚 + 砖烟囱 + 石砌拱炉（火光）+ 铁砧 + 煤堆 + 挂工具 */
export function makeBlacksmith(dummy: Object3D): Group {
  const g = new Group();
  const wallDark = VBM(0x4e3a26);
  const plank = VBM(0x6a4c2e);
  const plank2 = VBM(0x574026);
  const wood = VBM(0x8a6238);
  const brick = VBM(0xa94e32);
  const brick2 = VBM(0x8e3f28);
  const stone = VBM(0xa09a8e);
  const stone2 = VBM(0x827c70);
  const iron = VBM(0x3e444c, { metalness: 0.55, roughness: 0.55 });

  // 后墙 / 侧墙 + 木板竖纹
  VBBox(g, wallDark, 11.5, 5.0, 0.6, 0, 3.4, -3.5);
  for (let s = -1; s <= 1; s += 2) {
    VBBox(g, wallDark, 0.6, 5.0, 6.6, s * 5.5, 3.4, -0.2);
  }
  const pw: VbInstanceRow[][] = [[], []];
  for (let i = 0; i < 17; i++) {
    const bx = -5.4 + i * 0.67;
    pw[i % 2]!.push([bx, 3.4, -3.16, 0, 0, 0, 0.1, 4.9, 0.12]);
  }
  for (let j = 0; j < 10; j++) {
    const bz = -3.3 + j * 0.68;
    pw[j % 2]!.push([5.16, 3.4, bz, 0, Math.PI / 2, 0, 0.1, 4.9, 0.12]);
    pw[j % 2]!.push([-5.16, 3.4, bz, 0, Math.PI / 2, 0, 0.1, 4.9, 0.12]);
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [plank, plank2], pw, dummy);

  VBGable(
    g,
    {
      w: 12.2,
      d: 8.2,
      rise: 2.3,
      y0: 5.8,
      ov: 0.7,
      mat: plank2,
      tileMats: [plank, plank2, VBM(0x775738)],
      trim: wood,
      gableMat: wallDark,
      rows: 4,
      cols: 9,
    },
    dummy,
  );

  // 砖砌烟囱
  VBBox(g, brick, 1.7, 3.4, 1.7, 0, 7.6, -2.0);
  const bk: VbInstanceRow[][] = [[], []];
  for (let cr = 0; cr < 7; cr++) {
    for (let k = 0; k < 3; k++) {
      const ox = -0.55 + (k + 0.5 + (cr % 2 ? 0.5 : 0)) * 0.55;
      if (ox > 0.85) continue;
      bk[(cr + k) % 2]!.push([ox, 6.1 + cr * 0.47, -1.15, 0, 0, 0, 0.5, 0.4, 0.12]);
    }
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [brick, brick2], bk, dummy);
  VBBox(g, stone2, 2.1, 0.3, 2.1, 0, 9.4, -2.0);

  // 石砌锻造炉
  VBBox(g, stone, 3.8, 2.2, 2.8, -2.9, 1.1, -1.4);
  const fk: VbInstanceRow[][] = [[], []];
  for (let fc = 0; fc < 3; fc++) {
    for (let fq = 0; fq < 4; fq++) {
      fk[(fc + fq) % 2]!.push([
        -4.6 + (fq + 0.5 + (fc % 2 ? 0.5 : 0)) * 0.95,
        0.5 + fc * 0.7,
        0.05,
        0,
        0,
        0,
        0.88,
        0.62,
        0.14,
      ]);
    }
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [stone, stone2], fk, dummy);
  VBBox(g, VBM(0x241a12), 2.1, 1.5, 0.2, -2.9, 1.75, 0.06);
  const arch = new Mesh(
    new CylinderGeometry(1.05, 1.05, 0.22, 12, 1, false, 0, Math.PI),
    VBM(0x241a12),
  );
  arch.rotation.x = Math.PI / 2;
  arch.position.set(-2.9, 2.5, 0.06);
  arch.castShadow = true;
  g.add(arch);
  VBTorus(g, stone2, 1.12, 0.18, -2.9, 2.45, 0.1, Math.PI);
  const fire = new Mesh(
    new IcosahedronGeometry(0.8, 0),
    VBM(0xffb038, { emissive: 0xff5a10, emissiveIntensity: 1.9 }),
  );
  fire.position.set(-2.9, 2.15, 0.24);
  g.add(fire);
  const fire2 = new Mesh(
    new ConeGeometry(0.48, 1.5, 5),
    VBM(0xffd45a, { emissive: 0xff8a1e, emissiveIntensity: 2.0 }),
  );
  fire2.position.set(-2.9, 2.85, 0.24);
  g.add(fire2);
  const fireLight = new PointLight(0xff7a20, 1.7, 28);
  fireLight.position.set(-2.9, 3.4, 0.3);
  g.add(fireLight);
  g.userData.fire = fire2;

  // 炭堆
  const coal: VbInstanceRow[][] = [[], []];
  for (let cc = 0; cc < 14; cc++) {
    const cx2 = -3.8 + (cc % 5) * 0.45;
    const cz2 = 0.05 + Math.floor(cc / 5) * 0.3;
    coal[cc % 2]!.push([cx2, 1.0 + (cc % 3) * 0.12, cz2, 0, cc * 0.7, 0, 0.28, 0.24, 0.28]);
  }
  VBInstM(g, new IcosahedronGeometry(1, 0), [VBM(0x2c241d), VBM(0x3a2f26)], coal, dummy);

  // 铁砧
  VBCyl(g, VBM(0x7a5732), 0.78, 0.9, 1.2, 8, 1.6, 0.6, 1.5);
  VBBox(g, iron, 2.0, 0.55, 0.78, 1.6, 1.5, 1.5);
  VBBox(g, iron, 1.1, 0.5, 0.62, 1.6, 1.0, 1.5);
  VBCone(g, iron, 0.36, 1.0, 5, 2.85, 1.5, 1.5, 0, Math.PI / 2);

  // 墙上挂工具
  VBBox(g, wood, 4.6, 0.18, 0.18, 2.6, 4.1, -3.1);
  VBBox(g, iron, 0.14, 1.2, 0.14, 1.4, 3.5, -3.05);
  VBBox(g, iron, 0.7, 0.34, 0.3, 1.4, 4.1, -3.05);
  VBBox(g, iron, 0.12, 1.25, 0.12, 2.3, 3.45, -3.05, 0, 0.12);
  VBBox(g, iron, 0.12, 1.25, 0.12, 2.65, 3.45, -3.05, 0, -0.12);
  VBTorus(g, iron, 0.34, 0.09, 3.5, 3.5, -3.05);
  VBBox(g, iron, 0.12, 1.4, 0.12, 4.3, 3.4, -3.05);
  VBBox(g, wood, 0.14, 3.0, 0.14, 4.6, 1.9, -2.4, 0, 0.34);
  VBBox(g, iron, 0.65, 0.75, 0.12, 5.1, 0.55, -2.4, 0, 0.34);

  // 地面煤堆
  const pile: VbInstanceRow[][] = [[], []];
  for (let pc = 0; pc < 18; pc++) {
    const pa = pc * 2.4;
    const pr = Math.sqrt(pc / 18) * 1.5;
    pile[pc % 2]!.push([
      3.2 + Math.cos(pa) * pr,
      0.25 + (pc % 4) * 0.16,
      2.2 + Math.sin(pa) * pr,
      0,
      pa,
      0,
      0.42,
      0.38,
      0.42,
    ]);
  }
  VBInstM(g, new IcosahedronGeometry(1, 0), [VBM(0x241e18), VBM(0x302820)], pile, dummy);

  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** 杂货铺：红白条纹篷 + 货架瓶罐 + 果箱 + 木桶麻袋陶罐 + 悬挂招牌 */
export function makeGeneralStore(dummy: Object3D): Group {
  const g = new Group();
  const wood = VBM(0x8a6238);
  const woodD = VBM(0x604526);
  const woodL = VBM(0xa47c48);
  const red = VBM(0xd65a3c);
  const cream = VBM(0xf3e6ca);
  const crate = VBM(0x9a7040);
  const crateD = VBM(0x7d5730);

  // 后侧货架柜体
  VBBox(g, woodD, 9.4, 5.0, 1.4, 0, 2.5, -3.1);
  for (let sh = 0; sh < 3; sh++) {
    VBBox(g, wood, 9.0, 0.22, 1.5, 0, 1.3 + sh * 1.45, -2.9);
  }
  const bottles: VbInstanceRow[][] = [[], [], [], []];
  const bottleColors = [VBM(0x3f8f52), VBM(0x9a5a2c), VBM(0xd8b53c), VBM(0x6b4a8c)];
  for (let lv = 0; lv < 3; lv++) {
    for (let bi = 0; bi < 6; bi++) {
      const bx = -3.7 + bi * 1.48;
      bottles[(lv * 6 + bi) % 4]!.push([bx, 1.3 + lv * 1.45 + 0.52, -2.85, 0, 0, 0, 0.36, 0.85, 0.36]);
    }
  }
  VBInstM(g, new CylinderGeometry(1, 1, 1, 6), bottleColors, bottles, dummy);
  const caps: VbInstanceRow[] = [];
  for (let lv2 = 0; lv2 < 3; lv2++) {
    for (let bi2 = 0; bi2 < 6; bi2++) {
      caps.push([-3.7 + bi2 * 1.48, 1.3 + lv2 * 1.45 + 0.98, -2.85, 0, 0, 0, 0.2, 0.16, 0.2]);
    }
  }
  VBInst(g, new CylinderGeometry(1, 1, 1, 6), VBM(0x5c4630), caps, dummy);

  for (let sp = -1; sp <= 1; sp += 2) {
    VBBox(g, woodD, 0.5, 5.6, 0.5, sp * 4.7, 2.8, -2.4);
    VBBox(g, woodD, 0.5, 5.2, 0.5, sp * 4.7, 2.6, 3.6);
  }

  // 红白条纹遮阳篷
  for (let aw = 0; aw < 8; aw++) {
    const ax = -4.2 + aw * 1.2;
    VBBox(g, aw % 2 ? cream : red, 1.2, 0.16, 6.0, ax, 5.35, 0.6, 0, -0.13);
    VBBox(g, aw % 2 ? cream : red, 1.2, 0.55, 0.16, ax, 5.05, 3.55, 0, -0.13);
  }
  VBBox(g, woodD, 10.0, 0.28, 0.3, 0, 5.62, -2.35);
  // 悬挂木招牌
  VBBox(g, woodD, 0.16, 0.16, 1.5, -4.3, 4.5, 2.9);
  VBBox(g, woodL, 1.9, 1.1, 0.16, -4.3, 3.85, 3.6);
  VBBox(g, woodD, 2.1, 0.12, 0.22, -4.3, 4.45, 3.6);

  // 柜台
  VBBox(g, wood, 9.2, 1.2, 1.8, 0, 0.85, 2.5);
  VBBox(g, woodL, 9.5, 0.2, 2.0, 0, 1.52, 2.5);
  const cp: VbInstanceRow[][] = [[], []];
  for (let ci = 0; ci < 12; ci++) {
    cp[ci % 2]!.push([-4.3 + ci * 0.78, 0.85, 3.42, 0, 0, 0, 0.1, 1.2, 0.1]);
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [woodD, wood], cp, dummy);

  const fruitCrate = (
    cx: number,
    cz: number,
    col1: ReturnType<typeof VBM>,
    col2: ReturnType<typeof VBM>,
  ): void => {
    VBBox(g, crateD, 2.2, 0.16, 1.7, cx, 1.72, cz);
    for (let fs = -1; fs <= 1; fs += 2) {
      VBBox(g, crate, 2.2, 0.55, 0.14, cx, 1.98, cz + fs * 0.8);
      VBBox(g, crate, 0.14, 0.55, 1.7, cx + fs * 1.03, 1.98, cz);
    }
    const fruit: VbInstanceRow[][] = [[], []];
    for (let f = 0; f < 9; f++) {
      const fx = cx - 0.8 + (f % 3) * 0.8;
      const fz = cz - 0.5 + Math.floor(f / 3) * 0.5;
      fruit[f % 2]!.push([fx, 1.9 + (f % 2) * 0.12, fz, 0, f, 0, 0.36, 0.34, 0.36]);
    }
    VBInstM(g, new IcosahedronGeometry(1, 0), [col1, col2], fruit, dummy);
  };
  fruitCrate(-3.1, 2.45, VBM(0xd8402c), VBM(0xb8301f));
  fruitCrate(-0.6, 2.45, VBM(0xe03c2c), VBM(0xc22c20));
  fruitCrate(1.9, 2.45, VBM(0xf0d23c), VBM(0xd8b424));
  fruitCrate(-4.0, 1.1, VBM(0xd8402c), VBM(0xb8301f));
  fruitCrate(3.6, 1.1, VBM(0xa8c63c), VBM(0x8aa82c));

  const barrel = (bx: number, bz: number): void => {
    VBCyl(g, wood, 0.72, 0.72, 1.35, 10, bx, 0.68, bz);
    VBTorus(g, VBM(0x4a4e56, { metalness: 0.4 }), 0.73, 0.08, bx, 0.35, bz, Math.PI * 2, Math.PI / 2, 0, 0);
    VBTorus(g, VBM(0x4a4e56, { metalness: 0.4 }), 0.73, 0.08, bx, 1.02, bz, Math.PI * 2, Math.PI / 2, 0, 0);
    VBCyl(g, VBM(0x5c4226), 0.66, 0.66, 0.1, 10, bx, 1.38, bz);
  };
  barrel(4.6, 2.0);
  barrel(-2.5, 4.4);
  VBIco(g, VBM(0xc9b184), 0.85, 0.4, 0.7, 4.5);
  VBCone(g, VBM(0xb9a172), 0.4, 0.6, 6, 0.4, 1.35, 4.5);
  VBCyl(g, VBM(0xd8d2c0), 0.42, 0.32, 0.9, 8, 1.8, 0.45, 4.4);
  VBIco(g, VBM(0xd8d2c0), 0.32, 1.8, 0.95, 4.4);
  VBTorus(g, VBM(0x4a7fa8), 0.5, 0.12, 0.5, 2.05, 2.3, Math.PI * 2);

  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** 钟楼：石砖方塔 + 罗马刻度钟面 + 开放钟室铜钟 + 蓝金字塔尖顶 + 拱门 */
export function makeBellTower(dummy: Object3D): Group {
  const g = new Group();
  const s1 = VBM(0xc9bfa8);
  const s2 = VBM(0xb3a890);
  const s3 = VBM(0xd6cdb6);
  const trim = VBM(0xe0d6bc);
  const dark = VBM(0x4a4238);
  const blue = VBM(0x3b4e8c);
  const blue2 = VBM(0x2f4079);
  const gold = VBM(0xd8b24a, { metalness: 0.5, roughness: 0.45 });
  const bronze = VBM(0xc9963c, { metalness: 0.55, roughness: 0.4 });

  VBBox(g, s2, 6.2, 0.7, 6.2, 0, 0.35, 0);
  VBBox(g, s1, 5.4, 0.35, 1.4, 0, 0.17, 3.6);
  VBBox(g, s1, 4.6, 5.4, 4.6, 0, 3.4, 0);
  VBBrickBox(g, 2.3, 0.75, 5.3, [s1, s2, s3], 0.62, dummy);
  VBBox(g, trim, 5.2, 0.42, 5.2, 0, 6.15, 0);
  VBBox(g, s1, 4.2, 4.3, 4.2, 0, 8.5, 0);
  VBBrickBox(g, 2.1, 6.35, 4.2, [s1, s2, s3], 0.62, dummy);
  VBBox(g, trim, 4.9, 0.42, 4.9, 0, 10.65, 0);

  // 钟室层
  VBBox(g, s1, 4.5, 0.4, 4.5, 0, 10.9, 0);
  for (let cx = -1; cx <= 1; cx += 2) {
    for (let cz = -1; cz <= 1; cz += 2) {
      VBBox(g, s1, 1.0, 3.1, 1.0, cx * 1.75, 12.65, cz * 1.75);
      VBBox(g, trim, 1.15, 0.28, 1.15, cx * 1.75, 14.3, cz * 1.75);
    }
  }
  VBBox(g, trim, 5.0, 0.45, 5.0, 0, 14.35, 0);

  const archWindow = (x: number, y: number, z: number, w: number, h: number, ry: number): void => {
    VBBox(g, dark, w, h, 0.12, x, y, z, ry);
    const a = new Mesh(new CylinderGeometry(w / 2, w / 2, 0.14, 10, 1, false, 0, Math.PI), dark);
    a.rotation.x = Math.PI / 2;
    if (ry) a.rotation.y = ry;
    a.position.set(x, y + h / 2, z);
    g.add(a);
  };
  archWindow(0, 12.4, 2.28, 1.9, 1.7, 0);
  archWindow(0, 12.4, -2.28, 1.9, 1.7, 0);
  archWindow(2.28, 12.4, 0, 1.9, 1.7, Math.PI / 2);
  archWindow(-2.28, 12.4, 0, 1.9, 1.7, Math.PI / 2);
  archWindow(-1.1, 3.0, 2.34, 0.55, 1.35, 0);
  archWindow(1.1, 3.0, 2.34, 0.55, 1.35, 0);
  archWindow(2.34, 8.6, 0.9, 0.5, 1.2, Math.PI / 2);

  VBBox(g, VBM(0x6b4a2e), 1.5, 2.5, 0.2, 0, 2.0, 2.34);
  VBTorus(g, trim, 0.75, 0.15, 0, 3.25, 2.36, Math.PI);

  // 圆钟面
  const face = new Mesh(new CylinderGeometry(1.55, 1.55, 0.14, 24), VBM(0xf6efd8));
  face.rotation.x = Math.PI / 2;
  face.position.set(0, 8.6, 2.2);
  face.castShadow = true;
  g.add(face);
  VBTorus(g, gold, 1.58, 0.16, 0, 8.6, 2.3);
  for (let tk = 0; tk < 12; tk++) {
    const ta = (tk * Math.PI) / 6;
    VBBox(g, dark, 0.1, 0.32, 0.06, Math.sin(ta) * 1.28, 8.6 + Math.cos(ta) * 1.28, 2.32, 0, -ta);
  }
  VBBox(g, dark, 0.12, 0.9, 0.07, 0.0, 9.0, 2.34, 0, -0.35);
  VBBox(g, dark, 0.12, 1.15, 0.07, 0.36, 8.35, 2.34, 0, 1.25);
  VBIco(g, gold, 0.13, 0, 8.6, 2.4);
  const face2 = face.clone();
  face2.position.z = -2.2;
  g.add(face2);
  VBTorus(g, gold, 1.58, 0.16, 0, 8.6, -2.3);

  // 铜钟摆
  const bellPivot = new Group();
  bellPivot.position.set(0, 14.0, 0);
  VBCyl(bellPivot, bronze, 0.62, 1.0, 1.6, 12, 0, -1.0, 0);
  VBIco(bellPivot, bronze, 0.42, 0, -0.15, 0);
  VBCyl(bellPivot, gold, 0.24, 0.24, 0.24, 8, 0, 0.1, 0);
  VBIco(bellPivot, VBM(0x5e4520), 0.22, 0, -1.95, 0);
  g.add(bellPivot);
  g.userData.bell = bellPivot;

  // 蓝色金字塔尖顶
  VBCone(g, blue, 3.5, 4.4, 4, 0, 16.75, 0, Math.PI / 4);
  const tileRows: VbInstanceRow[][] = [[], []];
  for (let rr = 0; rr < 4; rr++) {
    const rt = 3.4 * (1 - (rr + 0.5) / 4.6);
    tileRows[rr % 2]!.push([0, 14.6 + rr * 1.05, 0, 0, Math.PI / 4, 0, rt * 2.1, 0.12, rt * 2.1]);
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [blue, blue2], tileRows, dummy);
  VBIco(g, gold, 0.34, 0, 19.1, 0);
  VBCone(g, gold, 0.28, 1.0, 5, 0, 19.7, 0);

  for (let tr = -1; tr <= 1; tr += 2) {
    VBCyl(g, VBM(0x6b4a2e), 0.18, 0.22, 0.9, 5, tr * 3.6, 0.45, 2.2);
    VBCone(g, VBM(0x4f9636), 1.2, 2.8, 6, tr * 3.6, 2.2, 2.2);
    VBCone(g, VBM(0x5da83e), 0.9, 2.2, 6, tr * 3.6, 3.4, 2.2);
  }

  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** 出村石拱门：双塔 + 楔形石拱券 + 半开木门 + 火把 + 木牌 */
export function makeVillageGate(dummy: Object3D): Group {
  const g = new Group();
  const stone = VBM(0xc9b48a);
  const stone2 = VBM(0xb09a72);
  const stone3 = VBM(0xdcc9a2);
  const stoneD = VBM(0x9c8866);
  const wood = VBM(0x6b4426);
  const woodL = VBM(0x8a5c34);
  const iron = VBM(0x40454c, { metalness: 0.5, roughness: 0.6 });

  for (let s = -1; s <= 1; s += 2) {
    VBBox(g, stone, 2.9, 8.0, 2.9, s * 4.3, 4.0, 0);
    const bk: VbInstanceRow[][] = [[], [], []];
    for (let cr = 0; cr < 13; cr++) {
      for (let k = 0; k < 4; k++) {
        const ox = -1.1 + (k + 0.5 + (cr % 2 ? 0.5 : 0)) * 0.72;
        if (ox > 1.45) continue;
        const yy = 0.3 + cr * 0.6;
        bk[(cr + k) % 3]!.push([s * 4.3 + ox, yy, 1.47, 0, 0, 0, 0.66, 0.52, 0.14]);
        bk[(cr + k + 1) % 3]!.push([s * 4.3 + ox, yy, -1.47, 0, 0, 0, 0.66, 0.52, 0.14]);
      }
    }
    VBInstM(g, new BoxGeometry(1, 1, 1), [stone, stone2, stone3], bk, dummy);
    VBBox(g, stoneD, 3.4, 0.35, 3.4, s * 4.3, 4.1, 0);
    VBBox(g, stone3, 3.5, 0.4, 3.5, s * 4.3, 8.1, 0);
    VBBox(g, VBM(0x4a4030), 0.28, 0.9, 0.14, s * 4.3, 6.0, 1.52);
    VBBox(g, VBM(0x4a4030), 0.28, 0.6, 0.14, s * 4.3 + 0.7, 2.4, 1.52);
    VBCone(g, stone3, 2.0, 2.2, 4, s * 4.3, 9.4, 0, Math.PI / 4);
    VBIco(g, stoneD, 0.25, s * 4.3, 10.6, 0);
  }

  const archMats = [stone, stone2, stone3, stoneD];
  const buckets: VbInstanceRow[][] = archMats.map(() => []);
  const N = 11;
  const R = 4.35;
  const cy = 4.6;
  for (let i = 0; i < N; i++) {
    const a = (Math.PI * (i + 0.5)) / N;
    buckets[i % 4]!.push([
      Math.cos(a) * R,
      cy + Math.sin(a) * R,
      0,
      0,
      0,
      a - Math.PI / 2,
      0.85,
      1.15,
      2.6,
    ]);
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), archMats, buckets, dummy);
  for (let ws = -1; ws <= 1; ws += 2) {
    VBBox(g, stone, 1.6, 4.6, 2.7, ws * 4.3, 2.3, 0);
  }
  VBBox(g, stone3, 10.6, 0.4, 2.9, 0, 8.95, 0);
  VBBox(g, wood, 0.16, 1.1, 0.16, 0, 8.2, 1.35);
  VBBox(g, woodL, 3.2, 1.25, 0.22, 0, 7.5, 1.42);
  VBBox(g, wood, 3.5, 0.18, 0.3, 0, 8.18, 1.42);

  for (let ds = -1; ds <= 1; ds += 2) {
    const door = new Group();
    VBBox(door, wood, 2.3, 5.2, 0.28, 0, 0, 0);
    for (let pl = 0; pl < 4; pl++) {
      VBBox(door, woodL, 0.08, 5.0, 0.06, -0.85 + pl * 0.57, 0, 0.17);
    }
    VBBox(door, iron, 2.4, 0.16, 0.34, 0, 1.5, 0.02);
    VBBox(door, iron, 2.4, 0.16, 0.34, 0, -1.5, 0.02);
    VBIco(door, iron, 0.14, 0.75, 0, 0.22);
    door.position.set(ds * 2.0, 2.9, 0.2);
    door.rotation.y = ds * 0.62;
    g.add(door);
  }

  const flameMat = VBM(0xffd45a, { emissive: 0xff7a18, emissiveIntensity: 1.7 });
  for (let fs = -1; fs <= 1; fs += 2) {
    VBBox(g, iron, 0.24, 0.9, 0.24, fs * 2.85, 4.3, 1.6);
    VBCone(g, VBM(0x4a3a28), 0.34, 0.6, 6, fs * 2.85, 4.75, 1.6);
    VBCone(g, flameMat, 0.3, 1.0, 5, fs * 2.85, 5.3, 1.6);
    VBCone(
      g,
      VBM(0xffec9a, { emissive: 0xffb43c, emissiveIntensity: 1.8 }),
      0.16,
      0.6,
      5,
      fs * 2.85,
      5.45,
      1.6,
    );
  }
  VBIco(g, stone2, 0.85, -3.4, 0.5, 2.6);
  VBIco(g, stone3, 0.6, 3.1, 0.4, 2.7);
  VBIco(g, stone2, 0.45, 4.6, 0.3, -2.3);

  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

/** 石灯笼：双层柱础 + 镂空灯室 + 飞檐顶 + 宝顶 */
export function makeStoneLantern(): Group {
  const g = new Group();
  const stone = VBM(0xa89f90);
  const stoneD = VBM(0x8b8272);
  const lamp = VBM(0xffd98a, { emissive: 0xffb347, emissiveIntensity: 1.0 });
  VBBox(g, stoneD, 1.2, 0.28, 1.2, 0, 0.14, 0);
  VBCyl(g, stone, 0.28, 0.38, 1.7, 6, 0, 1.05, 0);
  VBBox(g, stoneD, 0.95, 0.2, 0.95, 0, 1.95, 0);
  VBBox(g, lamp, 0.66, 0.7, 0.66, 0, 2.42, 0);
  for (let c = 0; c < 4; c++) {
    const a = (c * Math.PI) / 2;
    VBBox(g, stoneD, 0.14, 0.78, 0.14, Math.cos(a) * 0.38, 2.42, Math.sin(a) * 0.38);
  }
  VBBox(g, stoneD, 1.35, 0.2, 1.35, 0, 2.86, 0);
  VBCone(g, stone, 1.0, 0.65, 4, 0, 3.28, 0, Math.PI / 4);
  for (let q = 0; q < 4; q++) {
    const qa = Math.PI / 4 + (q * Math.PI) / 2;
    VBCone(g, stoneD, 0.16, 0.42, 4, Math.cos(qa) * 0.78, 3.42, Math.sin(qa) * 0.78);
  }
  VBIco(g, stoneD, 0.24, 0, 3.7, 0);
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return g;
}

/** 水井：错缝石块井圈 + 水面 + A 字木架 + 红瓦双坡顶 + 辘轳吊桶 */
export function makeWell(dummy: Object3D): Group {
  const g = new Group();
  const s1 = VBM(0xb0aa9c);
  const s2 = VBM(0x928c7e);
  const s3 = VBM(0xc3bcae);
  const wood = VBM(0x785232);
  const woodD = VBM(0x593c24);
  const tile = [VBM(0xc9622e), VBM(0xd6743a), VBM(0xb65326)];
  const moss = VBM(0x6fa03c);

  const buckets: VbInstanceRow[][] = [[], [], []];
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 10; i++) {
      const a = ((i + 0.5 + (layer ? 0.5 : 0)) * Math.PI * 2) / 10;
      buckets[(i + layer) % 3]!.push([
        Math.cos(a) * 1.55,
        0.35 + layer * 0.62,
        Math.sin(a) * 1.55,
        0,
        -a,
        0,
        0.72,
        0.58,
        0.92,
      ]);
    }
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [s1, s2, s3], buckets, dummy);
  VBCyl(g, VBM(0x3d4a52), 1.22, 1.22, 0.8, 10, 0, 0.4, 0);
  VBCyl(g, VBM(0x3c7fa8, { metalness: 0.2, roughness: 0.4 }), 1.2, 1.2, 0.08, 10, 0, 0.82, 0);
  VBIco(g, moss, 0.26, -1.4, 1.28, 0.6);
  VBIco(g, moss, 0.2, 1.2, 0.18, 1.35);
  VBIco(g, moss, 0.24, 0.3, 0.16, -1.55);

  for (let sp = -1; sp <= 1; sp += 2) {
    VBBox(g, wood, 0.36, 3.6, 0.36, sp * 1.5, 2.4, 0);
    VBBox(g, woodD, 0.24, 1.8, 0.24, sp * 1.5, 3.6, -0.9, 0, 0.55 * sp);
  }
  VBBox(g, woodD, 3.6, 0.3, 0.3, 0, 4.15, 0);
  VBGable(
    g,
    {
      w: 4.0,
      d: 3.2,
      rise: 1.1,
      y0: 4.3,
      ov: 0.45,
      mat: VBM(0x8f4422),
      tileMats: tile,
      trim: woodD,
      gableMat: woodD,
      rows: 3,
      cols: 6,
    },
    dummy,
  );

  VBCyl(g, wood, 0.2, 0.2, 3.0, 8, 0, 3.35, 0, 0, Math.PI / 2);
  for (let rp = 0; rp < 4; rp++) {
    VBTorus(g, VBM(0xc9b184), 0.27, 0.06, -0.3 + rp * 0.2, 3.35, 0, Math.PI * 2, Math.PI / 2, 0, 0);
  }
  VBBox(g, woodD, 0.14, 0.9, 0.14, 1.7, 3.1, 0);
  VBBox(g, woodD, 0.14, 0.14, 0.6, 1.7, 2.65, 0.3);
  VBCyl(g, VBM(0xc9b184), 0.045, 0.045, 1.45, 5, 0, 2.6, 0);
  VBCyl(g, wood, 0.48, 0.42, 0.85, 10, 0, 1.65, 0);
  VBTorus(g, VBM(0x50565c, { metalness: 0.4 }), 0.48, 0.055, 0, 1.9, 0, Math.PI * 2, Math.PI / 2, 0, 0);
  VBTorus(g, VBM(0x50565c, { metalness: 0.4 }), 0.44, 0.055, 0, 1.4, 0, Math.PI * 2, Math.PI / 2, 0, 0);
  VBTorus(g, VBM(0x50565c, { metalness: 0.4 }), 0.42, 0.05, 0, 2.12, 0, Math.PI * 0.8);

  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return g;
}

/** 广场大树：板根 + 分叉枝干 + 多层双色树冠 + 果实 */
export function decorateBigTree(
  g: Group,
  crownSpec: Array<{ y: number; r: number }>,
  dummy: Object3D,
): void {
  const bark = VBM(0x6b4e2e);
  const barkD = VBM(0x543c22);
  const leaf2 = VBM(0x59b24f);
  const leaf3 = VBM(0x34853c);

  for (let rt = 0; rt < 5; rt++) {
    const ra = (rt * Math.PI * 2) / 5;
    VBCone(g, barkD, 0.55, 2.2, 5, Math.cos(ra) * 1.5, 1.0, Math.sin(ra) * 1.5);
  }
  for (let br = 0; br < 4; br++) {
    const ba = (br * Math.PI) / 2 + 0.4;
    const branch = new Mesh(new CylinderGeometry(0.22, 0.55, 4.6, 5), bark);
    branch.position.set(Math.cos(ba) * 1.6, 8.3, Math.sin(ba) * 1.6);
    branch.rotation.z = -Math.cos(ba) * 0.55;
    branch.rotation.x = Math.sin(ba) * 0.55;
    branch.castShadow = true;
    g.add(branch);
  }
  crownSpec.forEach((cs, i) => {
    for (let k = 0; k < 4; k++) {
      const ka = (k * Math.PI) / 2 + i * 0.7;
      const r = cs.r * 0.42;
      const m = new Mesh(new DodecahedronGeometry(r, 0), k % 2 ? leaf2 : leaf3);
      m.position.set(
        Math.cos(ka) * cs.r * 0.75,
        cs.y + (k % 2 ? 0.7 : -0.5),
        Math.sin(ka) * cs.r * 0.75,
      );
      m.rotation.set(rand(0, 0.6), rand(0, 6.28), rand(0, 0.6));
      m.castShadow = true;
      g.add(m);
    }
  });
  const fruit: VbInstanceRow[] = [];
  for (let f = 0; f < 26; f++) {
    const fa = rand(0, 6.28);
    const fr = rand(3.2, 5.4);
    fruit.push([Math.cos(fa) * fr, rand(9.0, 13.5), Math.sin(fa) * fr, 0, 0, 0, 0.24, 0.24, 0.24]);
  }
  VBInst(g, new IcosahedronGeometry(1, 0), VBM(0xd8543c), fruit, dummy);
}

/** 广场石板铺地：同心环错缝石板 */
export function buildVillagePlaza(group: Group, y: number, dummy: Object3D): void {
  const mats = [VBM(0xb4a586), VBM(0x9f9174), VBM(0xc2b495), VBM(0x93876c)];
  const buckets: VbInstanceRow[][] = mats.map(() => []);
  const R = 16.5;
  for (let ring = 0; ring < 7; ring++) {
    const rr = 2.2 + ring * 2.35;
    const n = Math.max(8, Math.floor(rr * 3.0));
    for (let i = 0; i < n; i++) {
      const a = ((i + (ring % 2 ? 0.5 : 0)) * Math.PI * 2) / n;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      if (Math.sqrt(x * x + z * z) > R) continue;
      buckets[(i + ring) % mats.length]!.push([
        x,
        y + 0.06,
        z,
        0,
        -a,
        0,
        (2.35 / n) * rr * 1.7,
        0.12,
        2.1,
      ]);
    }
  }
  VBInstM(group, new BoxGeometry(1, 1, 1), mats, buckets, dummy);
  VBCyl(group, mats[2]!, 2.6, 2.6, 0.14, 12, -6, y + 0.1, -4);
}

/** 低模教堂：米白墙、灰石转角、蓝瓦双坡、玫瑰窗、双钟楼、屋脊金十字 */
export function makeVillageChurch(dummy: Object3D): Group {
  const g = new Group();
  const cream = VBM(0xe8e2d2);
  const creamD = VBM(0xd4cebe);
  const stone = VBM(0xa8a39a);
  const stoneD = VBM(0x8e897f);
  const stoneL = VBM(0xc0bbb2);
  const blue = VBM(0x3a5fa0);
  const blueD = VBM(0x2b4a82);
  const blueL = VBM(0x4d74b8);
  const wood = VBM(0x6b4428);
  const woodD = VBM(0x4a2e18);
  const glass = VBM(0x3a2a38, { roughness: 0.35, metalness: 0.15 });
  const gold = VBM(0xd4b43a, { metalness: 0.45, roughness: 0.45 });
  const bronze = VBM(0xb8883a, { metalness: 0.4, roughness: 0.55 });

  const naveW = 14.2;
  const naveD = 20.4;
  const wallH = 6.6;
  const baseH = 1.05;
  const roofY0 = baseH + wallH;
  const rise = 7.2;

  VBBox(g, stone, naveW + 2.4, baseH, naveD + 2.2, 0, baseH / 2, 0);
  const quoin: VbInstanceRow[][] = [[], []];
  for (const sx of [-1, 1] as const) {
    for (const sz of [-1, 1] as const) {
      const px = sx * (naveW / 2 + 0.15);
      const pz = sz * (naveD / 2 + 0.12);
      VBBox(g, stoneD, 1.15, wallH, 1.15, px, baseH + wallH / 2, pz);
      for (let q = 0; q < 8; q++) {
        quoin[q % 2]!.push([
          px,
          baseH + 0.4 + q * 0.8,
          pz + sz * 0.62,
          0,
          0,
          0,
          1.05,
          0.7,
          0.18,
        ]);
      }
    }
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [stone, stoneL], quoin, dummy);

  VBBox(g, cream, naveW, wallH, naveD, 0, baseH + wallH / 2, 0);
  VBBox(g, creamD, naveW - 0.4, 0.22, naveD + 0.12, 0, baseH + wallH - 0.2, 0);

  VBGable(
    g,
    {
      w: naveW + 0.6,
      d: naveD + 0.4,
      rise,
      y0: roofY0,
      ov: 0.9,
      mat: blue,
      tileMats: [blue, blueD, blueL],
      trim: stoneD,
      gableMat: cream,
      rows: 7,
      cols: 11,
    },
    dummy,
  );

  const ridgeY = roofY0 + rise + 0.55;
  VBBox(g, gold, 0.28, 2.4, 0.28, 0, ridgeY + 1.35, 0);
  VBBox(g, gold, 1.55, 0.28, 0.28, 0, ridgeY + 2.05, 0);

  const facadeZ = naveD / 2 + 0.08;
  VBBox(g, stone, 3.6, 0.32, 1.4, 0, 0.16, facadeZ + 1.55);
  VBBox(g, stoneL, 3.1, 0.32, 1.2, 0, 0.42, facadeZ + 1.15);
  VBBox(g, stone, 2.6, 0.32, 1.0, 0, 0.68, facadeZ + 0.78);

  VBBox(g, woodD, 2.5, 3.7, 0.22, 0, baseH + 1.95, facadeZ + 0.18);
  VBBox(g, wood, 0.12, 3.5, 0.08, 0, baseH + 1.95, facadeZ + 0.32);
  VBBox(g, wood, 2.3, 0.1, 0.08, 0, baseH + 3.5, facadeZ + 0.32);
  VBBox(g, gold, 0.14, 0.14, 0.1, 0.55, baseH + 2.15, facadeZ + 0.38);
  VBTorus(g, stone, 1.35, 0.22, 0, baseH + 3.85, facadeZ + 0.12, Math.PI, Math.PI / 2, 0, 0);

  VBCyl(g, glass, 1.05, 1.05, 0.18, 12, 0, baseH + 5.55, facadeZ + 0.16, Math.PI / 2);
  VBTorus(g, stone, 1.12, 0.14, 0, baseH + 5.55, facadeZ + 0.2, Math.PI * 2, Math.PI / 2, 0, 0);
  for (let sp = 0; sp < 6; sp++) {
    const a = (sp * Math.PI) / 6;
    VBBox(g, stoneD, 2.0, 0.08, 0.08, 0, baseH + 5.55, facadeZ + 0.22, 0, a);
  }
  VBBox(g, stone, 0.32, 1.55, 0.16, 0, baseH + 7.15, facadeZ + 0.14);
  VBBox(g, stone, 1.05, 0.28, 0.16, 0, baseH + 7.55, facadeZ + 0.14);

  const sideWin = (x: number, z: number): void => {
    const ox = Math.sign(x) * 0.12;
    VBBox(g, stone, 0.18, 2.2, 1.15, x, baseH + 3.4, z);
    VBBox(g, glass, 0.1, 1.7, 0.78, x + ox, baseH + 3.4, z);
    VBTorus(g, stone, 0.42, 0.1, x + ox, baseH + 4.45, z, Math.PI, Math.PI / 2, 0, 0);
  };
  for (const sz of [-4.5, 0.5, 5.5] as const) {
    sideWin(naveW / 2 + 0.12, sz);
    sideWin(-naveW / 2 - 0.12, sz);
  }

  const turret = (sx: number): void => {
    const tg = new Group();
    tg.position.set(sx * (naveW / 2 + 0.15), 0, naveD / 2 - 0.4);
    g.add(tg);
    VBBox(tg, stone, 3.05, 9.2, 3.05, 0, 4.7, 0);
    VBBrickBox(tg, 1.52, 0.9, 8.4, [stone, stoneD, stoneL], 0.7, dummy);
    VBBox(tg, creamD, 1.7, 2.1, 0.16, 0, 8.35, 1.58);
    VBCyl(tg, bronze, 0.32, 0.48, 0.7, 8, 0, 8.05, 0);
    VBIco(tg, bronze, 0.22, 0, 8.48, 0);
    VBBox(tg, stoneL, 3.35, 0.28, 3.35, 0, 9.45, 0);
    VBCone(tg, blue, 2.15, 2.6, 4, 0, 10.85, 0, Math.PI / 4);
    VBBox(tg, blueD, 0.12, 0.12, 2.4, 0, 10.2, 0, Math.PI / 4);
    VBBox(tg, blueD, 2.4, 0.12, 0.12, 0, 10.2, 0, Math.PI / 4);
  };
  turret(-1);
  turret(1);

  const yardZ = facadeZ + 7.2;
  VBBox(g, stoneL, 16.5, 0.12, 13.5, 0, 0.06, yardZ);
  const flag: VbInstanceRow[][] = [[], []];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 8; c++) {
      flag[(r + c) % 2]!.push([
        -7.2 + c * 2.05,
        0.13,
        facadeZ + 1.8 + r * 2.15,
        0,
        0,
        0,
        1.85,
        0.08,
        1.95,
      ]);
    }
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), [stone, stoneL], flag, dummy);

  const water = VBM(0x3d8ec9, { roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.82 });
  const seat = VBM(0x8a6238);
  const seatD = VBM(0x6b4a28);

  VBCyl(g, stone, 2.55, 2.7, 0.7, 12, 0, 0.45, yardZ);
  VBCyl(g, stoneD, 2.35, 2.35, 0.22, 12, 0, 0.78, yardZ);
  VBCyl(g, water, 2.05, 2.05, 0.16, 12, 0, 0.72, yardZ);
  VBCyl(g, stoneL, 0.42, 0.55, 1.15, 8, 0, 1.15, yardZ);
  VBCyl(g, stone, 1.05, 1.15, 0.28, 10, 0, 1.78, yardZ);
  VBCyl(g, water, 0.82, 0.82, 0.1, 10, 0, 1.88, yardZ);
  VBCyl(g, water, 0.07, 0.11, 1.55, 6, 0, 2.7, yardZ);
  for (let d = 0; d < 7; d++) {
    const da = (d * Math.PI * 2) / 7;
    VBIco(g, water, 0.11 + (d % 3) * 0.03, Math.cos(da) * 0.28, 2.15 + (d % 4) * 0.28, yardZ + Math.sin(da) * 0.28);
  }
  g.userData.fountainZ = yardZ;
  g.userData.fountainR = 2.6;

  const bench = (x: number, z: number, ry: number): void => {
    const bg = new Group();
    bg.position.set(x, 0, z);
    bg.rotation.y = ry;
    g.add(bg);
    VBBox(bg, seat, 2.55, 0.14, 0.72, 0, 0.48, 0);
    VBBox(bg, seatD, 2.55, 0.72, 0.12, 0, 0.92, -0.34);
    for (const lx of [-1.05, 1.05] as const) {
      for (const lz of [-0.26, 0.26] as const) {
        VBBox(bg, seatD, 0.14, 0.42, 0.14, lx, 0.21, lz);
      }
    }
    VBBox(bg, seat, 2.55, 0.1, 0.12, 0, 1.3, -0.34);
  };
  for (const z of [facadeZ + 3.8, facadeZ + 6.4, facadeZ + 9.0, facadeZ + 11.6] as const) {
    bench(-6.35, z, Math.PI / 2);
    bench(6.35, z, -Math.PI / 2);
  }

  for (const t of [
    [-8.2, facadeZ + 2.2, 1.05],
    [8.2, facadeZ + 2.2, 0.92],
  ] as const) {
    VBCyl(g, VBM(0x6b4e2e), 0.28 * t[2], 0.4 * t[2], 2.4 * t[2], 5, t[0], 1.2 * t[2], t[1]);
    VBCone(g, VBM(0x4fa046), 1.7 * t[2], 3.4 * t[2], 6, t[0], 2.8 * t[2], t[1]);
    VBCone(g, VBM(0x63b85a), 1.25 * t[2], 2.4 * t[2], 6, t[0], 4.2 * t[2], t[1]);
  }

  g.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}
