/**
 * 玩家低模：按效果图重建尖兜帽冒险者。
 * 骨骼用 THREE.Bone 层级，网格刚性绑到关节。
 * 比例对齐现有碰撞半径，脚底 y=0。
 */
import {
  AdditiveBlending,
  Bone,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  Skeleton,
  SphereGeometry,
} from 'three';
import { COMBAT } from '../config/combat';
import { disposeObject } from '../core/dispose';
import type { World } from '../world/World';

/** 髋骨高度：靴底落在局部 y=0 */
export const PLAYER_HIPS_Y = 1.18;

export const PLAYER_SWORD_REST = {
  pos: { x: 0.1, y: -0.22, z: 0.08 },
  rot: { x: 0.35, y: 0.15, z: -0.55 },
} as const;

function mat(c: number, roughness = 0.88): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: c, flatShading: true, roughness });
}

function addBone(name: string, parent: Group | Bone, x: number, y: number, z: number): Bone {
  const b = new Bone();
  b.name = name;
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}

function mesh(
  parent: Bone | Group,
  geo: ConstructorParameters<typeof Mesh>[0],
  material: MeshStandardMaterial,
  x = 0,
  y = 0,
  z = 0,
): Mesh {
  const m = new Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export function disposePlayer(world: World): void {
  if (world.player) {
    world.scene.remove(world.player);
    disposeObject(world.player);
  }
  world.player = null;
  world.playerRig = null;
  world.playerLegs = [];
  world.playerSword = null;
  world.slashArc = null;
}

/** 构建玩家低模；挂到 scene，句柄写入 world */
export function buildPlayer(world: World): void {
  disposePlayer(world);
  const C = {
    tunic: mat(0x2fad96),
    cloak: mat(0x26897c),
    hood: mat(0x33b09a),
    cowl: mat(0x1f7468),
    skin: mat(0xe2b48c),
    pants: mat(0x6a4a32),
    knee: mat(0xc9a56a),
    boot: mat(0x3a2618),
    cuff: mat(0x4d3424),
    belt: mat(0x4a3020),
    buckle: mat(0xc5c0b0, 0.45),
    pack: mat(0x7b4e2c),
    packDark: mat(0x5a341c),
    strap: mat(0x4a2e1a),
    blade: mat(0xc9d5de, 0.35),
    grip: mat(0x3d2a1c),
  };

  const player = new Group();
  player.name = 'player';

  const hips = addBone('hips', player, 0, PLAYER_HIPS_Y, 0);
  const spine = addBone('spine', hips, 0, 0.1, 0);
  const chest = addBone('chest', spine, 0, 0.38, 0);
  const neck = addBone('neck', chest, 0, 0.42, 0.04);
  const head = addBone('head', neck, 0, 0.22, 0.02);

  const thighL = addBone('thighL', hips, -0.22, -0.02, 0);
  const thighR = addBone('thighR', hips, 0.22, -0.02, 0);
  const shinL = addBone('shinL', thighL, 0, -0.52, 0);
  const shinR = addBone('shinR', thighR, 0, -0.52, 0);
  const footL = addBone('footL', shinL, 0, -0.48, 0.06);
  const footR = addBone('footR', shinR, 0, -0.48, 0.06);

  const upperArmL = addBone('upperArmL', chest, -0.42, 0.28, 0);
  const upperArmR = addBone('upperArmR', chest, 0.42, 0.28, 0);
  const forearmL = addBone('forearmL', upperArmL, -0.08, -0.48, 0);
  const forearmR = addBone('forearmR', upperArmR, 0.08, -0.48, 0);
  const handL = addBone('handL', forearmL, 0, -0.38, 0.04);
  const handR = addBone('handR', forearmR, 0, -0.38, 0.04);

  upperArmL.rotation.z = 0.22;
  upperArmR.rotation.z = -0.22;
  forearmL.rotation.x = -0.12;
  forearmR.rotation.x = -0.12;

  // —— 躯干 / 斗篷 ——
  mesh(chest, new CylinderGeometry(0.36, 0.5, 0.92, 7), C.tunic, 0, -0.02, 0.02);
  const skirt = mesh(hips, new ConeGeometry(0.58, 0.62, 7), C.tunic, 0, -0.18, 0.04);
  skirt.rotation.x = Math.PI;
  mesh(chest, new ConeGeometry(0.72, 0.7, 7, 1, true), C.cowl, 0, 0.18, 0.02);
  const cloak = mesh(chest, new ConeGeometry(0.78, 1.15, 6, 1, true), C.cloak, 0, -0.22, -0.12);
  cloak.rotation.x = 0.18;

  mesh(hips, new CylinderGeometry(0.5, 0.5, 0.1, 8), C.belt, 0, 0.06, 0.03);
  mesh(hips, new BoxGeometry(0.16, 0.14, 0.06), C.buckle, 0, 0.06, 0.48);

  // —— 头 / 尖兜帽：整锥封闭后脑与帽顶，只在前方开口露出脸 ——
  const face = mesh(head, new IcosahedronGeometry(0.26, 0), C.skin, 0, -0.04, 0.28);
  face.renderOrder = 0;
  const hoodOpen = 1.55;
  const hood = mesh(
    head,
    new ConeGeometry(0.58, 1.12, 8, 1, false, hoodOpen * 0.5, Math.PI * 2 - hoodOpen),
    C.hood,
    0,
    0.28,
    -0.14,
  );
  hood.rotation.x = -0.36;
  hood.scale.set(1.1, 1, 1.28);
  hood.renderOrder = 1;
  C.hood.polygonOffset = true;
  C.hood.polygonOffsetFactor = -2;

  // —— 背包 ——
  mesh(chest, new BoxGeometry(0.72, 0.78, 0.4), C.pack, 0, -0.02, -0.52);
  mesh(chest, new BoxGeometry(0.76, 0.22, 0.44), C.packDark, 0, 0.32, -0.54);
  mesh(chest, new BoxGeometry(0.2, 0.08, 0.08), C.buckle, 0, 0.22, -0.74);
  mesh(chest, new BoxGeometry(0.12, 0.95, 0.08), C.strap, -0.22, 0.12, -0.18).rotation.x = 0.35;
  mesh(chest, new BoxGeometry(0.12, 0.95, 0.08), C.strap, 0.22, 0.12, -0.18).rotation.x = 0.35;

  // —— 腿 ——
  for (const [thigh, shin, foot, side] of [
    [thighL, shinL, footL, -1],
    [thighR, shinR, footR, 1],
  ] as const) {
    mesh(thigh, new BoxGeometry(0.32, 0.52, 0.34), C.pants, 0, -0.26, 0);
    const knee = mesh(thigh, new IcosahedronGeometry(0.16, 0), C.knee, 0, -0.5, 0.05);
    knee.scale.set(1.05, 0.72, 1.1);
    mesh(shin, new BoxGeometry(0.28, 0.46, 0.3), C.pants, 0, -0.22, 0);
    mesh(foot, new CylinderGeometry(0.2, 0.2, 0.16, 6), C.cuff, 0, 0.08, -0.02);
    mesh(foot, new BoxGeometry(0.34, 0.2, 0.52), C.boot, 0, -0.06, 0.1);
    mesh(foot, new BoxGeometry(0.3, 0.12, 0.16), C.boot, side * 0.02, -0.04, 0.32);
  }

  // —— 臂 ——
  mesh(upperArmL, new BoxGeometry(0.26, 0.5, 0.28), C.tunic, -0.02, -0.22, 0);
  mesh(upperArmR, new BoxGeometry(0.26, 0.5, 0.28), C.tunic, 0.02, -0.22, 0);
  mesh(forearmL, new BoxGeometry(0.22, 0.4, 0.24), C.tunic, 0, -0.16, 0);
  mesh(forearmR, new BoxGeometry(0.22, 0.4, 0.24), C.tunic, 0, -0.16, 0);
  mesh(handL, new BoxGeometry(0.18, 0.16, 0.22), C.skin, 0, -0.04, 0.04);
  mesh(handR, new BoxGeometry(0.18, 0.16, 0.22), C.skin, 0, -0.04, 0.04);

  const sword = new Group();
  sword.position.set(PLAYER_SWORD_REST.pos.x, PLAYER_SWORD_REST.pos.y, PLAYER_SWORD_REST.pos.z);
  sword.rotation.set(PLAYER_SWORD_REST.rot.x, PLAYER_SWORD_REST.rot.y, PLAYER_SWORD_REST.rot.z);
  handR.add(sword);
  mesh(sword, new BoxGeometry(0.08, 1.18, 0.16), C.blade, 0, 0.62, 0);
  mesh(sword, new BoxGeometry(0.28, 0.08, 0.2), C.buckle, 0, 0.04, 0);
  mesh(sword, new CylinderGeometry(0.045, 0.05, 0.28, 6), C.grip, 0, -0.12, 0);
  mesh(sword, new SphereGeometry(0.07, 5, 4), C.buckle, 0, -0.28, 0);

  const arcGeo = new RingGeometry(
    2.4,
    COMBAT.attackRange,
    24,
    1,
    -Math.PI * 0.5 - COMBAT.attackHalfAngle,
    COMBAT.attackHalfAngle * 2,
  );
  arcGeo.rotateX(-Math.PI / 2);
  const slashArc = new Mesh(
    arcGeo,
    new MeshBasicMaterial({
      color: 0xbdf2ff,
      transparent: true,
      opacity: 0,
      side: DoubleSide,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  slashArc.position.y = 1.5;
  slashArc.visible = false;
  player.add(slashArc);

  const bones = [
    hips,
    spine,
    chest,
    neck,
    head,
    thighL,
    thighR,
    shinL,
    shinR,
    footL,
    footR,
    upperArmL,
    upperArmR,
    forearmL,
    forearmR,
    handL,
    handR,
  ];
  player.userData.skeleton = new Skeleton(bones);

  world.player = player;
  world.playerRig = {
    hips,
    spine,
    chest,
    head,
    thighL,
    thighR,
    shinL,
    shinR,
    upperArmL,
    upperArmR,
    forearmL,
    forearmR,
    handR,
  };
  world.playerLegs = [thighL, thighR];
  world.playerSword = sword;
  world.slashArc = slashArc;
  world.scene.add(player);
}
