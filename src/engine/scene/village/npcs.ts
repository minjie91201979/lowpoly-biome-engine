/** 村民 NPC：游走 + 摆臂摆腿；靠近时头顶浮动名牌；有任务时头顶显示感叹号 */
import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { INTERACT, SHOP_NAME, SHOP_SPAWN, SMITH_NAME, SMITH_SPAWN } from '../../config/interact';
import { linesForNpc } from '../../config/npc-dialogue';
import { CLASS_MASTERS, type ClassMasterDef } from '../../config/class-masters';
import type { NpcRole } from '../../config/quests';
import {
  CHIEF_NAME,
  KEEPER_NAME,
  NPC_NAME_SHOW_DIST,
  RESIDENT_NAMES,
  STABLE_PADDOCK,
  STABLE_REGION,
} from '../../config/village';
import { rand } from '../../core/math';
import { moveWithCollision } from '../../systems/Physics';
import { questMarkerForNpc } from '../../world/quest';
import type { World } from '../../world/World';
import type { GameState } from '../../world/GameState';
import type { VillagerRuntime, VillagerStyle } from './types';
import { inFarmPlot, inStableRegion, villageBuildingDist } from './query';
import { VBBox, VBCone, VBCyl, VBIco, VBM } from './prims';

const VILLAGER_STYLES: VillagerStyle[] = [
  { skin: 0xe8b98a, cloth: 0x4a6fa5, pants: 0x5a4632, hair: 0xe8e4dc, hat: 'straw', tool: 'hoe' },
  { skin: 0xf0c090, cloth: 0xc95f7c, pants: 0x6b5340, hair: 0x5a3a22, hat: 'scarf', apron: 0xe8dcc0, tool: 'basket' },
  { skin: 0xd9a06e, cloth: 0x8a4a2e, pants: 0x3a3230, hair: 0x2c2118, hat: 'none', apron: 0x6e4a2e, bulky: 1, tool: 'hammer' },
  { skin: 0xe8b98a, cloth: 0x8f6db8, pants: 0x4a4038, hair: 0x3a2c1e, hat: 'cap', tool: 'abacus' },
  { skin: 0xf5cba0, cloth: 0x9fd6a8, pants: 0x7bb984, hair: 0x4a3020, hat: 'braids', dress: 1, tool: 'flowers' },
  { skin: 0xf0c090, cloth: 0x5fa05a, pants: 0x4a6fa5, hair: 0x2c2118, hat: 'none', tool: 'sword' },
  { skin: 0xe0b080, cloth: 0x7a5a9e, pants: 0x5a4638, hair: 0xd8d4cc, hat: 'bun', tool: 'cane', hunch: 1 },
  { skin: 0xf0c090, cloth: 0x7ec8e0, pants: 0x4a6a5a, hair: 0x3a2c1e, hat: 'bamboo', pack: 1 },
  { skin: 0xd9a06e, cloth: 0xb07a3e, pants: 0x4a4038, hair: 0x2c2118, hat: 'bandana', tool: 'saw', belt: 1 },
  { skin: 0xf5cba0, cloth: 0xe88a3c, pants: 0xd97a30, hair: 0x5a3a22, hat: 'pigtails', dress: 1, small: 1, tool: 'pumpkin' },
];

function attachHat(g: Group, S: VillagerStyle, hairM: ReturnType<typeof VBM>): void {
  if (S.hat === 'straw') {
    VBCyl(g, VBM(0xd9b45a), 0.78, 0.78, 0.08, 8, 0, 2.92, 0);
    VBCone(g, VBM(0xc9a24a), 0.45, 0.3, 7, 0, 3.08, 0);
  } else if (S.hat === 'scarf') {
    VBBox(g, VBM(0xd95f6a), 0.8, 0.3, 0.74, 0, 2.8, 0);
  } else if (S.hat === 'cap') {
    VBBox(g, VBM(0x4a4038), 0.76, 0.24, 0.7, 0, 2.82, 0);
  } else if (S.hat === 'braids') {
    VBCone(g, hairM, 0.16, 0.7, 5, -0.42, 2.3, 0.1, 0, 0.35);
    VBCone(g, hairM, 0.16, 0.7, 5, 0.42, 2.3, 0.1, 0, -0.35);
  } else if (S.hat === 'bun') {
    VBIco(g, hairM, 0.2, 0, 2.95, -0.2);
  } else if (S.hat === 'bamboo') {
    VBCone(g, VBM(0xc9a86a), 0.85, 0.34, 8, 0, 2.94, 0);
  } else if (S.hat === 'bandana') {
    VBBox(g, VBM(0xb5453a), 0.78, 0.22, 0.72, 0, 2.82, 0);
  } else if (S.hat === 'pigtails') {
    VBCone(g, hairM, 0.13, 0.5, 5, -0.44, 2.35, 0.12, 0, 0.3);
    VBCone(g, hairM, 0.13, 0.5, 5, 0.44, 2.35, 0.12, 0, -0.3);
  }
}

function attachTool(arms: Group[], tool: string, woodM: ReturnType<typeof VBM>): void {
  if (tool === 'hoe') {
    VBCyl(arms[1]!, woodM, 0.05, 0.05, 1.5, 5, 0.05, -0.85, 0.3, Math.PI / 2.6);
  } else if (tool === 'hammer') {
    VBBox(arms[1]!, VBM(0x9aa2a8), 0.36, 0.2, 0.22, 0, -0.85, 0.5);
  } else if (tool === 'flowers') {
    const fcols = [0xff77a8, 0xf6d25b, 0xffffff];
    for (let fk = 0; fk < 3; fk++) {
      VBIco(arms[0]!, VBM(fcols[fk]!), 0.12, (fk - 1) * 0.14, -0.88 + (fk % 2) * 0.08, 0.16);
    }
  } else if (tool === 'basket') {
    VBBox(arms[0]!, VBM(0xa8804e), 0.5, 0.3, 0.4, 0, -0.92, 0.25);
  }
}

export function makeVillager(styleIdx: number, toolOverride?: string): Group {
  const si = styleIdx % VILLAGER_STYLES.length;
  const S = VILLAGER_STYLES[si]!;
  const g = new Group();
  const skinM = VBM(S.skin);
  const clothM = VBM(S.cloth);
  const pantsM = VBM(S.pants);
  const hairM = VBM(S.hair);
  const woodM = VBM(0x8a6a42);
  const legs: Group[] = [];
  for (const s of [-1, 1]) {
    const hip = new Group();
    hip.position.set(s * 0.2, 0.95, 0);
    VBBox(hip, pantsM, 0.3, 0.95, 0.32, 0, -0.48, 0);
    g.add(hip);
    legs.push(hip);
  }
  if (S.dress) VBCone(g, clothM, 0.75, 1.3, 6, 0, 1.5, 0);
  else VBBox(g, clothM, 0.95, 1.05, 0.58, 0, 1.5, 0);
  if (S.apron) VBBox(g, VBM(S.apron), 0.68, 0.72, 0.12, 0, 1.32, 0.33);
  const arms: Group[] = [];
  for (const a2 of [-1, 1]) {
    const sh = new Group();
    sh.position.set(a2 * 0.62, 1.9, 0);
    VBBox(sh, clothM, 0.22, 0.8, 0.26, 0, -0.35, 0);
    VBBox(sh, skinM, 0.21, 0.18, 0.25, 0, -0.78, 0);
    g.add(sh);
    arms.push(sh);
  }
  VBBox(g, skinM, 0.72, 0.7, 0.66, 0, 2.42, 0);
  VBBox(g, hairM, 0.78, 0.26, 0.72, 0, 2.76, 0);
  attachHat(g, S, hairM);
  if (S.hunch) g.rotation.x = 0.08;
  const tool = toolOverride ?? S.tool ?? 'none';
  if (tool !== 'none') attachTool(arms, tool, woodM);
  g.scale.setScalar(S.small ? 0.8 : S.bulky ? 1.2 : 1.05);
  g.userData.legs = legs;
  g.userData.arms = arms;
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return g;
}

export function makeChief(): Group {
  const g = new Group();
  const robeM = VBM(0x2e5e4e);
  const skinM = VBM(0xe0b080);
  const beardM = VBM(0xe8e4dc);
  const jadeM = VBM(0x8fd0a0);
  const woodM = VBM(0x6e4a2e);
  const legs: Group[] = [];
  for (const s of [-1, 1]) {
    const hip = new Group();
    hip.position.set(s * 0.2, 1.05, 0);
    VBBox(hip, robeM, 0.32, 1.05, 0.34, 0, -0.52, 0);
    g.add(hip);
    legs.push(hip);
  }
  VBCone(g, robeM, 0.9, 1.6, 6, 0, 1.85, 0);
  VBBox(g, robeM, 1.05, 0.9, 0.62, 0, 2.6, 0);
  const arms: Group[] = [];
  for (const a2 of [-1, 1]) {
    const sh = new Group();
    sh.position.set(a2 * 0.66, 2.9, 0);
    VBBox(sh, robeM, 0.3, 0.85, 0.4, 0, -0.4, 0);
    VBBox(sh, skinM, 0.22, 0.2, 0.26, 0, -0.85, 0.06);
    g.add(sh);
    arms.push(sh);
  }
  VBBox(g, skinM, 0.78, 0.72, 0.7, 0, 3.55, 0);
  VBBox(g, beardM, 0.44, 0.8, 0.16, 0, 3.1, 0.4);
  VBBox(g, jadeM, 0.5, 0.26, 0.5, 0, 4.14, 0);
  VBCyl(arms[1]!, woodM, 0.055, 0.055, 2.2, 5, 0.05, -1.0, 0.18);
  g.scale.setScalar(0.9);
  g.userData.legs = legs;
  g.userData.arms = arms;
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return g;
}

export function makeHorseKeeper(): Group {
  const g = makeVillager(2, 'basket');
  g.scale.setScalar(1.08);
  VBCyl(g, VBM(0xd9b45a), 1.02, 1.02, 0.1, 10, 0, 2.99, 0);
  return g;
}

/**
 * 头顶任务标记：黄色大「!」（可接任务）/ 绿色大「?」（可交付）。
 * 用 Canvas 画出带描边的粗体符号，Sprite 始终朝向相机。
 */
function makeQuestMarkerTexture(kind: 'offer' | 'turnin'): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('quest marker canvas');
  ctx.clearRect(0, 0, 256, 256);

  // 底板：发光圆角方块
  const bg = kind === 'offer' ? '#ffd23f' : '#7dff9a';
  const edge = kind === 'offer' ? '#7a4a00' : '#0d5c2a';
  ctx.fillStyle = bg;
  ctx.strokeStyle = edge;
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.roundRect(26, 18, 204, 204, 34);
  ctx.fill();
  ctx.stroke();

  // 符号
  ctx.fillStyle = edge;
  ctx.font = 'bold 168px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(kind === 'offer' ? '!' : '?', 128, 132);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const MARKER_TEX: Record<'offer' | 'turnin', CanvasTexture> = {
  offer: makeQuestMarkerTexture('offer'),
  turnin: makeQuestMarkerTexture('turnin'),
};

/** 头顶任务标记 Sprite（大号，带上下浮动） */
function makeQuestMarker(): Sprite {
  const mat = new SpriteMaterial({
    map: MARKER_TEX.offer,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new Sprite(mat);
  sprite.scale.set(1.5, 1.5, 1);
  sprite.visible = false;
  sprite.renderOrder = 22;
  return sprite;
}

/** 职业师模型：按职业配色与手持道具区分 */
export function makeClassMaster(def: ClassMasterDef): Group {
  const g = new Group();
  const robeM = VBM(def.robe);
  const trimM = VBM(def.trim);
  const skinM = VBM(0xe0b080);
  const woodM = VBM(0x6e4a2e);
  const metalM = VBM(0xc9d2da);

  const legs: Group[] = [];
  for (const s of [-1, 1]) {
    const hip = new Group();
    hip.position.set(s * 0.22, 1.0, 0);
    VBBox(hip, robeM, 0.34, 1.0, 0.36, 0, -0.5, 0);
    g.add(hip);
    legs.push(hip);
  }
  // 长袍
  VBCone(g, robeM, 1.0, 1.75, 7, 0, 1.9, 0);
  VBBox(g, robeM, 1.05, 0.85, 0.66, 0, 2.65, 0);
  // 腰带 + 肩饰
  VBBox(g, trimM, 1.1, 0.22, 0.7, 0, 1.75, 0);
  VBBox(g, trimM, 1.18, 0.16, 0.74, 0, 2.98, 0);

  const arms: Group[] = [];
  for (const a2 of [-1, 1]) {
    const sh = new Group();
    sh.position.set(a2 * 0.66, 2.78, 0);
    VBBox(sh, robeM, 0.28, 0.82, 0.32, 0, -0.38, 0);
    VBBox(sh, skinM, 0.24, 0.2, 0.26, 0, -0.82, 0.02);
    g.add(sh);
    arms.push(sh);
  }
  VBBox(g, skinM, 0.78, 0.72, 0.7, 0, 3.4, 0);
  VBBox(g, VBM(0x3a2a1e), 0.82, 0.24, 0.74, 0, 3.76, 0);

  // 手持道具
  if (def.prop === 'sword') {
    VBBox(arms[1]!, metalM, 0.14, 1.9, 0.06, 0, -1.5, 0.1);
    VBBox(arms[1]!, trimM, 0.42, 0.12, 0.12, 0, -0.95, 0.1);
  } else if (def.prop === 'staff') {
    VBCyl(arms[1]!, woodM, 0.07, 0.07, 3.0, 6, 0, -1.7, 0.12);
    VBIco(arms[1]!, VBM(def.trim), 0.24, 0, -3.35, 0.12);
  } else {
    // 弓：竖向弧形近似
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const ang = (t - 0.5) * 1.5;
      VBBox(
        arms[1]!,
        woodM,
        0.09,
        0.42,
        0.09,
        Math.sin(ang) * 0.34,
        -1.35 + t * 1.4,
        0.12,
        0,
        ang * 0.3,
      );
    }
  }

  g.scale.setScalar(1.05);
  g.userData.legs = legs;
  g.userData.arms = arms;
  g.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  return g;
}

function residentNameAt(index: number): string {
  const n = RESIDENT_NAMES.length;
  const base = RESIDENT_NAMES[index % n]!;
  const gen = Math.floor(index / n);
  return gen === 0 ? base : `${base}${gen + 1}`;
}

function makeNameplate(name: string): Group {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('nameplate canvas');
  ctx.fillStyle = '#c9a66a';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#5a3a1c';
  ctx.lineWidth = 16;
  ctx.strokeRect(8, 8, 496, 176);
  ctx.fillStyle = '#2a1810';
  ctx.font = 'bold 108px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 256, 102);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;

  const g = new Group();
  VBBox(g, VBM(0x8a6238), 2.35, 1.05, 0.1, 0, 0, 0);
  VBBox(g, VBM(0x5a3a1c), 2.45, 1.15, 0.06, 0, 0, -0.04);
  const face = new Mesh(
    new PlaneGeometry(2.15, 0.88),
    new MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  face.position.set(0, 0, 0.07);
  g.add(face);
  return g;
}

/** 头顶浮动名牌：白底黑字 + 下箭头，Sprite 始终朝向相机 */
function makeOverheadNameLabel(name: string): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('overhead name canvas');
  ctx.clearRect(0, 0, 384, 160);

  const boxW = 300;
  const boxH = 78;
  const boxX = (384 - boxW) / 2;
  const boxY = 18;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#111111';
  ctx.font = 'bold 52px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 192, boxY + boxH / 2 + 2);

  // 下箭头指向 NPC
  ctx.beginPath();
  ctx.moveTo(192, 118);
  ctx.lineTo(168, 100);
  ctx.lineTo(216, 100);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 4;
  ctx.stroke();

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sprite = new Sprite(mat);
  sprite.scale.set(2.6, 1.08, 1);
  sprite.visible = false;
  sprite.renderOrder = 20;
  return sprite;
}

function hangNameplate(house: Group, name: string): void {
  const doorZ = Number(house.userData.doorZ ?? 4);
  const doorH = Number(house.userData.doorH ?? 2.3);
  const plate = makeNameplate(name);
  plate.position.set(0, 0.9 + doorH + 0.62, doorZ + 0.18);
  house.add(plate);
}

function spawnAtDoor(world: World, house: Group, mesh: Group): void {
  const doorZ = Number(house.userData.doorZ ?? 4) + 2.2;
  const off = new Vector3(0, 0, doorZ).applyEuler(house.rotation);
  const x = house.position.x + off.x;
  const z = house.position.z + off.z;
  mesh.position.set(x, world.surfaceHeightAt(x, z), z);
  mesh.rotation.y = house.rotation.y;
}

export function newVillagerTarget(a: VillagerRuntime): void {
  for (let t = 0; t < 16; t++) {
    if (a.isKeeper) {
      a.target.x = rand(STABLE_PADDOCK.x0 + 2, STABLE_PADDOCK.x1 - 2);
      a.target.z = rand(STABLE_PADDOCK.z0 + 1.5, STABLE_PADDOCK.z1 - 1.5);
      return;
    }
    if (a.isSmith || a.isShop) {
      const hx = a.homeX ?? 0;
      const hz = a.homeZ ?? 0;
      a.target.x = hx + rand(-2.5, 2.5);
      a.target.z = hz + rand(-2.5, 2.5);
      return;
    }
    if (a.homeX !== undefined && a.homeZ !== undefined && Math.random() < 0.65) {
      a.target.x = a.homeX + rand(-16, 16);
      a.target.z = a.homeZ + rand(-16, 16);
    } else if (a.isChief) {
      const u = rand(0, 1);
      a.target.x = -78 * u + rand(-12, 12);
      a.target.z = -84 * u + rand(-12, 12);
    } else {
      a.target.x = rand(-96, 104);
      a.target.z = rand(-92, 122);
    }
    if (inFarmPlot(a.target.x, a.target.z, 1.2)) continue;
    if (inStableRegion(a.target.x, a.target.z, 2)) continue;
    if (villageBuildingDist(a.target.x, a.target.z) < 12) continue;
    if (a.target.x < -104 || a.target.x > 112 || a.target.z < -100 || a.target.z > 128) continue;
    return;
  }
  a.target.x = a.homeX ?? rand(-14, 14);
  a.target.z = a.homeZ ?? rand(-14, 14);
}

function pushVillager(
  world: World,
  group: Group,
  mesh: Group,
  name: string,
  opts: {
    isChief: boolean;
    isKeeper?: boolean;
    isSmith?: boolean;
    isShop?: boolean;
    masterRole?: VillagerRuntime['masterRole'];
    masterClass?: VillagerRuntime['masterClass'];
    homeX?: number;
    homeZ?: number;
    speed: number;
    wait: number;
    /** 固定站立（职业师不游走） */
    stationary?: boolean;
    /** 自定义台词 */
    lines?: readonly string[];
  },
): void {
  const labelBaseY = opts.isChief
    ? 4.6
    : opts.masterRole
      ? 4.5
      : opts.isKeeper || opts.isSmith || opts.isShop
        ? 3.6
        : 3.4;
  const nameLabel = makeOverheadNameLabel(name);
  nameLabel.position.set(0, labelBaseY, 0);
  mesh.add(nameLabel);

  // 任务标记：黄色「!」表示可接任务，绿色「?」表示可交付
  const questMarker = makeQuestMarker();
  questMarker.position.set(0, labelBaseY + 1.55, 0);
  mesh.add(questMarker);

  group.add(mesh);
  const v: VillagerRuntime = {
    mesh,
    name,
    nameLabel,
    labelBaseY,
    isChief: opts.isChief,
    isKeeper: opts.isKeeper,
    isSmith: opts.isSmith,
    isShop: opts.isShop,
    masterRole: opts.masterRole,
    masterClass: opts.masterClass,
    questMarker,
    questMarkerState: null,
    homeX: opts.homeX,
    homeZ: opts.homeZ,
    target: { x: mesh.position.x, z: mesh.position.z },
    speed: opts.speed,
    wait: opts.wait,
    phase: rand(0, 6.28),
    walk: rand(0, 6.28),
    moving: 0,
    lines: opts.lines ?? linesForNpc(name),
    talkHold: 0,
  };
  if (opts.stationary) {
    v.wait = Infinity;
  } else {
    newVillagerTarget(v);
  }
  world.villagers.push(v);
}

export function buildVillageNPCs(world: World, group: Group, houses: Group[]): void {
  world.villagers = [];
  let residentIdx = 0;
  for (const house of houses) {
    const isChief = !!house.userData.isChief;
    const name = isChief ? CHIEF_NAME : residentNameAt(residentIdx++);
    hangNameplate(house, name);
    const mesh = isChief ? makeChief() : makeVillager(residentIdx + (isChief ? 0 : 2));
    spawnAtDoor(world, house, mesh);
    pushVillager(world, group, mesh, name, {
      isChief,
      homeX: house.position.x,
      homeZ: house.position.z,
      speed: isChief ? 1.3 : rand(1.6, 2.5),
      wait: rand(0, 2),
    });
  }

  const keeper = makeHorseKeeper();
  keeper.position.set(
    (STABLE_PADDOCK.x0 + STABLE_PADDOCK.x1) / 2,
    STABLE_REGION.y + 0.46,
    (STABLE_PADDOCK.z0 + STABLE_PADDOCK.z1) / 2,
  );
  pushVillager(world, group, keeper, KEEPER_NAME, {
    isChief: false,
    isKeeper: true,
    speed: 1.5,
    wait: 1,
  });

  const smith = makeVillager(3);
  const smithY = world.surfaceHeightAt(SMITH_SPAWN.x, SMITH_SPAWN.z);
  smith.position.set(SMITH_SPAWN.x, smithY + 0.46, SMITH_SPAWN.z);
  pushVillager(world, group, smith, SMITH_NAME, {
    isChief: false,
    isSmith: true,
    homeX: SMITH_SPAWN.x,
    homeZ: SMITH_SPAWN.z,
    speed: 0.9,
    wait: 2,
  });

  const shopkeep = makeVillager(4);
  const shopY = world.surfaceHeightAt(SHOP_SPAWN.x, SHOP_SPAWN.z);
  shopkeep.position.set(SHOP_SPAWN.x, shopY + 0.46, SHOP_SPAWN.z);
  pushVillager(world, group, shopkeep, SHOP_NAME, {
    isChief: false,
    isShop: true,
    homeX: SHOP_SPAWN.x,
    homeZ: SHOP_SPAWN.z,
    speed: 0.9,
    wait: 2,
  });

  // —— 职业师：村广场东侧演武台，固定站立 ——
  for (const def of CLASS_MASTERS) {
    const m = makeClassMaster(def);
    const y = world.surfaceHeightAt(def.x, def.z);
    m.position.set(def.x, y + 0.46, def.z);
    m.rotation.y = def.yaw;
    pushVillager(world, group, m, def.name, {
      isChief: false,
      masterRole: def.role,
      masterClass: def.cls,
      homeX: def.x,
      homeZ: def.z,
      speed: 0,
      wait: 0,
      stationary: true,
      lines: def.lines,
    });
  }
}

function stepToward(
  world: World,
  v: VillagerRuntime,
  tx: number,
  tz: number,
  dt: number,
  speedMul: number,
  arrive: number,
): void {
  const p = v.mesh.position;
  const dx = tx - p.x;
  const dz = tz - p.z;
  const dist = Math.hypot(dx, dz);
  if (dist < arrive) {
    v.moving = 0;
    return;
  }
  const step = Math.min(v.speed * speedMul * dt, dist);
  const bx = p.x;
  const bz = p.z;
  moveWithCollision(world, p, (dx / dist) * step, (dz / dist) * step, 0.55, v.mesh);
  if (Math.abs(p.x - bx) + Math.abs(p.z - bz) < step * 0.15) {
    v.stuck = (v.stuck ?? 0) + dt;
    if (v.stuck > 0.8) {
      v.stuck = 0;
      p.x += (Math.random() - 0.5) * 0.6;
      p.z += (Math.random() - 0.5) * 0.6;
    }
  } else v.stuck = 0;
  v.mesh.rotation.y = Math.atan2(dx, dz);
  v.moving = 1;
}

export function updateVillagers(dt: number, time: number, world: World, state: GameState): void {
  const player = world.player;
  const px = player?.position.x ?? 0;
  const pz = player?.position.z ?? 0;
  const showDist2 = NPC_NAME_SHOW_DIST * NPC_NAME_SHOW_DIST;
  const phase = world.villageAssembly.phase;
  // 任务状态指纹：变化时才重算头顶标记
  const fp = questStateFingerprint(state);
  let chiefX = 0;
  let chiefZ = 0;
  if (phase === 'speech') {
    for (const c of world.villagers) {
      if (c.isChief) {
        chiefX = c.mesh.position.x;
        chiefZ = c.mesh.position.z;
        break;
      }
    }
  }

  for (const v of world.villagers) {
    const p = v.mesh.position;
    if (v.talkHold > 0) v.talkHold = Math.max(0, v.talkHold - dt);
    if (v.masterRole) {
      // 职业师固定站立，只在玩家靠近时转身
      v.moving = 0;
      if (player && v.talkHold > 0) {
        v.mesh.rotation.y = Math.atan2(px - p.x, pz - p.z);
      }
    } else if ((v.isSmith || v.isShop) && (phase === 'gather' || phase === 'speech' || phase === 'dismiss')) {
      v.talkHold = 0;
      v.moving = 0;
    } else if (phase === 'speech') {
      v.talkHold = 0;
      v.moving = 0;
      if (v.isChief) v.mesh.rotation.y = 0;
      else v.mesh.rotation.y = Math.atan2(chiefX - p.x, chiefZ - p.z);
    } else if (v.talkHold > 0 && player) {
      v.moving = 0;
      v.mesh.rotation.y = Math.atan2(px - p.x, pz - p.z);
    } else if (phase === 'gather' && v.assembleX !== undefined && v.assembleZ !== undefined) {
      stepToward(world, v, v.assembleX, v.assembleZ, dt, INTERACT.gatherSpeedMul, 1.1);
    } else if (v.wait > 0) {
      v.wait -= dt;
      v.moving = 0;
    } else {
      const dx = v.target.x - p.x;
      const dz = v.target.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.2) {
        v.wait = rand(1.5, 4.5);
        newVillagerTarget(v);
      } else {
        stepToward(world, v, v.target.x, v.target.z, dt, 1, 2.2);
      }
    }
    p.y = v.isKeeper ? STABLE_REGION.y + 0.46 : world.surfaceHeightAt(p.x, p.z);
    v.walk += dt * (v.moving ? 6.2 : 0.9);
    const sw = Math.sin(v.walk + v.phase);
    const legs = v.mesh.userData.legs as Group[];
    const arms = v.mesh.userData.arms as Group[] | undefined;
    for (let j = 0; j < legs.length; j++) {
      legs[j]!.rotation.x = sw * (j === 0 ? 1 : -1) * 0.5 * v.moving;
    }
    if (arms) {
      if (phase === 'speech' && v.isChief) {
        arms[0]!.rotation.x = 0.12;
        arms[1]!.rotation.x = -1.2 + Math.sin(time * 2.4) * 0.14;
      } else {
        for (let k2 = 0; k2 < arms.length; k2++) {
          const idleAmp = v.isKeeper ? 0.2 : 0.04;
          arms[k2]!.rotation.x =
            -sw * (k2 === 0 ? 1 : -1) * 0.4 * v.moving +
            (v.moving ? 0 : Math.sin(time * (v.isKeeper ? 2.6 : 1.6) + v.phase + k2) * idleAmp);
        }
      }
    }
    v.mesh.rotation.z = sw * 0.04 * v.moving;

    const near =
      !!player && (p.x - px) * (p.x - px) + (p.z - pz) * (p.z - pz) <= showDist2;
    v.nameLabel.visible = near;
    if (near) {
      // 名牌挂在 mesh 下，抵消 body 的轻微侧倾；上下浮动
      v.nameLabel.position.y = v.labelBaseY + Math.sin(time * 2.4 + v.phase) * 0.14;
      v.nameLabel.rotation.set(0, 0, 0);
    }

    // —— 头顶任务标记 ——
    if (v.questMarker) {
      const role = roleOfVillager(v);
      const marker = role ? markerForRole(state, fp, role) : null;
      if (marker !== v.questMarkerState) {
        v.questMarkerState = marker;
        if (marker) {
          const mat = v.questMarker.material as SpriteMaterial;
          mat.map = MARKER_TEX[marker as 'offer' | 'turnin'];
          mat.needsUpdate = true;
        }
        v.questMarker.visible = marker !== null;
      }
      if (v.questMarker.visible) {
        // 上下浮动 + 轻微放大脉动，远处也清晰可见
        const bob = Math.sin(time * 3.2 + v.phase) * 0.16;
        const pulse = 1.5 * (1 + Math.sin(time * 4.0 + v.phase) * 0.08);
        v.questMarker.position.y = v.labelBaseY + 1.55 + bob;
        v.questMarker.scale.set(pulse, pulse, 1);
      }
    }
  }
}

/** 取出 NPC 的任务角色标识 */
function roleOfVillager(v: VillagerRuntime): NpcRole | null {
  if (v.isChief) return 'chief';
  if (v.isSmith) return 'smith';
  if (v.isShop) return 'shop';
  if (v.isKeeper) return 'keeper';
  if (v.masterRole) return v.masterRole;
  return null;
}

/** 任务状态指纹：仅在任务/等级变化时重算头顶标记 */
function questStateFingerprint(state: GameState): string {
  const parts: string[] = [String(state.level)];
  for (const q of state.quests) parts.push(`${q.id}:${q.status}`);
  parts.push(state.completedQuests.join(','));
  return parts.join('|');
}

/** 全局标记缓存：指纹 → 各 NPC 角色的标记 */
const MARKER_CACHE = new Map<string, Map<NpcRole, 'offer' | 'turnin' | null>>();

function markerForRole(state: GameState, fp: string, role: NpcRole): 'offer' | 'turnin' | null {
  let byRole = MARKER_CACHE.get(fp);
  if (!byRole) {
    byRole = new Map();
    MARKER_CACHE.set(fp, byRole);
    // 只保留最新一份，避免无限增长
    if (MARKER_CACHE.size > 4) {
      const first = MARKER_CACHE.keys().next().value;
      if (first) MARKER_CACHE.delete(first);
    }
  }
  let m = byRole.get(role);
  if (m === undefined) {
    m = questMarkerForNpc(state, role);
    byRole.set(role, m);
  }
  return m;
}