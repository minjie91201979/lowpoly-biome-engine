/** 新手村南港湾：水域 + 长码头 + 靠泊大船 + 登船梯 */
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';
import { HARBOR, harborDockEndZ } from '../../config/overworld';
import type { World } from '../../world/World';

function M(c: number, opts?: { rough?: number; metal?: number; opac?: number }): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: c,
    flatShading: true,
    roughness: opts?.rough ?? 1,
    metalness: opts?.metal ?? 0,
    transparent: opts?.opac !== undefined,
    opacity: opts?.opac ?? 1,
  });
}

function box(
  g: Group,
  mat: MeshStandardMaterial,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
): Mesh {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

/** 在村组本地坐标建港湾（origin 与村一致） */
export function buildVillageHarbor(world: World, group: Group): Group {
  const root = new Group();
  root.name = 'villageHarbor';
  group.add(root);

  const wood = M(0x6b4a2e);
  const woodDark = M(0x4a321c);
  const sail = M(0xe8e4d8);
  const iron = M(0x555555, { metal: 0.35, rough: 0.55 });
  const waterMat = M(0x3a8fc4, { rough: 0.35, opac: 0.78 });

  const w = HARBOR.water;
  const water = new Mesh(new PlaneGeometry(w.halfW * 2, w.halfD * 2, 1, 1), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(w.x, HARBOR.seaY + 0.05, w.z);
  root.add(water);
  world.waterMats.push(waterMat);

  // 长栈桥：向南伸出（桩柱只略没入水面）
  const dock = new Group();
  const planks = HARBOR.dockPlanks;
  const step = HARBOR.dockPlankStep;
  const plankY = 0.72;
  const postH = 0.78;
  const postY = plankY - postH * 0.5;
  for (let i = 0; i < planks; i++) {
    box(dock, wood, 3.2, 0.22, 2.4, 0, plankY, -i * step);
    box(dock, woodDark, 0.22, postH, 0.22, -1.45, postY, -i * step);
    box(dock, woodDark, 0.22, postH, 0.22, 1.45, postY, -i * step);
  }
  box(dock, wood, 7.5, 0.28, 5.5, 0, plankY + 0.04, -(planks - 1) * step - 2);
  dock.position.set(HARBOR.dock.x, HARBOR.seaY, HARBOR.dock.z);
  dock.rotation.y = HARBOR.dock.yaw;
  root.add(dock);

  const dockTop = HARBOR.dockTop;
  const endZ = harborDockEndZ();
  // 每块板都挂平台（跳跃支撑兜底；行走主靠 harborDockWalkHeight）
  for (let i = 0; i < planks; i++) {
    const lz = HARBOR.dock.z - i * step;
    world.addPlatform(HARBOR.dock.x, lz, 2.85, dockTop);
  }
  world.addPlatform(HARBOR.dock.x, endZ, 5.2, dockTop);
  world.addPlatform(HARBOR.dock.x, HARBOR.dock.z + 1.5, 3.2, dockTop);

  // 出航大船：靠泊码头东侧
  const ship = new Group();
  const hull = new Mesh(new BoxGeometry(22, 4.2, 7.2), wood);
  hull.position.y = 1.6;
  ship.add(hull);
  const bow = new Mesh(new BoxGeometry(4.5, 3.6, 6.2), wood);
  bow.position.set(12.2, 1.5, 0);
  ship.add(bow);
  const deck = new Mesh(new BoxGeometry(20, 0.4, 6.6), woodDark);
  deck.position.set(0, 3.5, 0);
  ship.add(deck);
  const cabin = new Mesh(new BoxGeometry(5.5, 2.8, 5.2), wood);
  cabin.position.set(-5.5, 4.8, 0);
  ship.add(cabin);
  const mast = new Mesh(new CylinderGeometry(0.28, 0.34, 16, 6), woodDark);
  mast.position.set(2, 11, 0);
  ship.add(mast);
  const boom = new Mesh(new CylinderGeometry(0.14, 0.14, 10, 5), woodDark);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(2, 9.2, 0);
  ship.add(boom);
  const sailMesh = new Mesh(new BoxGeometry(0.14, 9, 6.5), sail);
  sailMesh.position.set(2, 9.5, 0);
  ship.add(sailMesh);
  box(ship, iron, 0.35, 0.9, 0.55, 11.5, 3.2, 0);

  const ladder = new Group();
  ladder.name = 'shipLadder';
  box(ladder, woodDark, 0.18, 4.2, 0.18, -1.05, 2.0, 0);
  box(ladder, woodDark, 0.18, 4.2, 0.18, 1.05, 2.0, 0);
  for (let i = 0; i < 7; i++) {
    box(ladder, wood, 2.3, 0.14, 0.55, 0, 0.35 + i * 0.55, 0.15);
  }
  ladder.position.set(1.5, 0.2, -3.55);
  ship.add(ladder);

  const gangway = new Group();
  box(gangway, wood, 1.4, 0.16, 5.2, 0, 0, 0);
  gangway.position.set(
    (HARBOR.dock.x + HARBOR.ship.x) * 0.5,
    dockTop + 0.08,
    endZ - 0.4,
  );
  gangway.rotation.z = -0.12;
  root.add(gangway);

  ship.position.set(HARBOR.ship.x, HARBOR.seaY - 0.35, HARBOR.ship.z);
  ship.rotation.y = HARBOR.ship.yaw;
  ship.name = 'harborShip';
  root.add(ship);

  world.addCollider(HARBOR.ship.x, HARBOR.ship.z, 8.5, HARBOR.deckY);
  world.addPlatform(HARBOR.ship.x, HARBOR.ship.z, 6.2, HARBOR.deckY);

  const midX = (HARBOR.dock.x + HARBOR.ship.x) * 0.5;
  world.addPlatform(midX, endZ - 0.4, 2.8, dockTop + 0.2);
  world.addPlatform(midX + 1.2, endZ - 0.2, 2.2, dockTop + 0.85);
  world.addPlatform(HARBOR.ship.x - 2.6, HARBOR.ship.z + 0.6, 2.4, HARBOR.seaY + 1.6);
  world.addPlatform(HARBOR.ship.x - 2.2, HARBOR.ship.z + 0.4, 2.4, HARBOR.seaY + 2.4);
  world.addPlatform(HARBOR.ship.x - 1.6, HARBOR.ship.z + 0.2, 2.6, HARBOR.deckY - 0.15);

  return root;
}
