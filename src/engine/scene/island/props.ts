/** 沉船、码头、营地、宝箱、旗帜 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import { BOAT_VOYAGE } from '../../config/boat-voyage';
import {
  ISLAND_CAMP,
  ISLAND_CHEST,
  ISLAND_COLORS,
  ISLAND_DOCK,
  ISLAND_FLAG,
  ISLAND_SEA_Y,
  ISLAND_SHIP,
} from '../../config/island';
import type { World } from '../../world/World';

function M(c: number, opts?: { rough?: number; metal?: number }): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: c,
    flatShading: true,
    roughness: opts?.rough ?? 1,
    metalness: opts?.metal ?? 0,
  });
}

function box(g: Group, mat: MeshStandardMaterial, w: number, h: number, d: number, x: number, y: number, z: number): Mesh {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  g.add(m);
  return m;
}

export function buildIslandProps(world: World, group: Group, _dummy: Object3D): void {
  const wood = M(0x6b4a2e);
  const woodDark = M(0x4a321c);
  const canvas = M(0xd8c8a0);
  const sail = M(0xe8e4d8);
  const iron = M(0x555555, { metal: 0.4, rough: 0.55 });
  const gold = M(0xe8c44a, { metal: 0.55, rough: 0.4 });

  // —— 废弃海盗船 ——
  const ship = new Group();
  const hull = new Mesh(new BoxGeometry(14, 3.2, 5.2), wood);
  hull.position.y = 1.4;
  hull.rotation.z = 0.18;
  hull.rotation.y = 0.1;
  ship.add(hull);
  const deck = new Mesh(new BoxGeometry(12.5, 0.35, 4.6), woodDark);
  deck.position.set(0, 2.9, 0);
  deck.rotation.z = 0.18;
  ship.add(deck);
  const mast = new Mesh(new CylinderGeometry(0.22, 0.28, 11, 6), woodDark);
  mast.position.set(-1.5, 7.2, 0);
  mast.rotation.z = 0.35;
  ship.add(mast);
  const boom = new Mesh(new CylinderGeometry(0.12, 0.12, 7, 5), woodDark);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(0.8, 5.5, 0);
  ship.add(boom);
  const sailMesh = new Mesh(new BoxGeometry(0.12, 6.5, 4.2), sail);
  sailMesh.position.set(-0.2, 6.2, 0);
  sailMesh.rotation.z = 0.2;
  ship.add(sailMesh);
  const tear = new Mesh(new BoxGeometry(0.14, 2.2, 1.4), M(0xc8c0b0));
  tear.position.set(0.5, 4.2, 1.1);
  ship.add(tear);
  ship.position.set(ISLAND_SHIP.x, world.surfaceHeightAt(ISLAND_SHIP.x, ISLAND_SHIP.z) - 0.4, ISLAND_SHIP.z);
  ship.rotation.y = ISLAND_SHIP.yaw;
  group.add(ship);
  world.addCollider(ISLAND_SHIP.x, ISLAND_SHIP.z, 7.5, world.surfaceHeightAt(ISLAND_SHIP.x, ISLAND_SHIP.z) + 1);

  // —— 木栈桥 ——
  const dock = new Group();
  for (let i = 0; i < 6; i++) {
    box(dock, wood, 1.6, 0.22, 3.2, 0, 0.4, -i * 2.6);
    box(dock, woodDark, 0.22, 1.6, 0.22, -0.7, -0.2, -i * 2.6);
    box(dock, woodDark, 0.22, 1.6, 0.22, 0.7, -0.2, -i * 2.6);
  }
  dock.position.set(ISLAND_DOCK.x, world.surfaceHeightAt(ISLAND_DOCK.x, ISLAND_DOCK.z), ISLAND_DOCK.z);
  dock.rotation.y = ISLAND_DOCK.yaw;
  group.add(dock);

  // —— 返程出航船（码头泊位，可登船回村）——
  const returnShip = new Group();
  returnShip.name = 'islandReturnShip';
  {
    const hull2 = new Mesh(new BoxGeometry(22, 4.2, 7.2), wood);
    hull2.position.y = 1.6;
    returnShip.add(hull2);
    const bow2 = new Mesh(new BoxGeometry(4.5, 3.6, 6.2), wood);
    bow2.position.set(12.2, 1.5, 0);
    returnShip.add(bow2);
    const deck2 = new Mesh(new BoxGeometry(20, 0.4, 6.6), woodDark);
    deck2.position.set(0, 3.5, 0);
    returnShip.add(deck2);
    const cabin2 = new Mesh(new BoxGeometry(5.5, 2.8, 5.2), wood);
    cabin2.position.set(-5.5, 4.8, 0);
    returnShip.add(cabin2);
    const mast2 = new Mesh(new CylinderGeometry(0.28, 0.34, 16, 6), woodDark);
    mast2.position.set(2, 11, 0);
    returnShip.add(mast2);
    const boom2 = new Mesh(new CylinderGeometry(0.14, 0.14, 10, 5), woodDark);
    boom2.rotation.z = Math.PI / 2;
    boom2.position.set(2, 9.2, 0);
    returnShip.add(boom2);
    const sail2 = new Mesh(new BoxGeometry(0.14, 9, 6.5), sail);
    sail2.position.set(2, 9.5, 0);
    returnShip.add(sail2);
  }
  const berth = BOAT_VOYAGE.islandBerth;
  returnShip.position.set(berth.x, ISLAND_SEA_Y - 0.35, berth.z);
  returnShip.rotation.y = berth.yaw;
  group.add(returnShip);
  world.addCollider(berth.x, berth.z, 8.5, ISLAND_SEA_Y + 3.2);
  world.addPlatform(berth.x, berth.z, 6.2, BOAT_VOYAGE.deckWorldYIsland);

  // —— 海盗营地 ——
  const camp = new Group();
  for (let t = 0; t < 2; t++) {
    const tent = new Group();
    const cloth = new Mesh(new ConeGeometry(2.4, 3.2, 4), canvas);
    cloth.position.y = 1.6;
    tent.add(cloth);
    box(tent, woodDark, 0.15, 2.8, 0.15, 0, 1.2, 0);
    tent.position.set(t * 6.5 - 2, 0, t * 1.5);
    camp.add(tent);
  }
  box(camp, wood, 1.2, 1.0, 1.0, 4, 0.5, 3);
  box(camp, woodDark, 1.0, 0.9, 1.0, 5.4, 0.45, 2.6);
  const barrel = new Mesh(new CylinderGeometry(0.55, 0.55, 1.1, 8), wood);
  barrel.position.set(-3.5, 0.55, 2.8);
  camp.add(barrel);
  const fireLog = box(camp, woodDark, 1.4, 0.25, 0.35, 0.5, 0.15, 4.2);
  void fireLog;
  const flame = new Mesh(new ConeGeometry(0.45, 1.1, 5), M(0xff6a20));
  flame.position.set(0.5, 0.9, 4.2);
  camp.add(flame);
  world.islandFx.campfire = flame;
  camp.position.set(ISLAND_CAMP.x, world.surfaceHeightAt(ISLAND_CAMP.x, ISLAND_CAMP.z), ISLAND_CAMP.z);
  group.add(camp);
  world.addCollider(ISLAND_CAMP.x, ISLAND_CAMP.z, 5.5, world.surfaceHeightAt(ISLAND_CAMP.x, ISLAND_CAMP.z) + 1);

  // —— 开盖藏宝箱 + 散落金币宝石 ——
  const chest = new Group();
  box(chest, woodDark, 1.6, 0.85, 1.0, 0, 0.42, 0);
  const lid = box(chest, woodDark, 1.55, 0.18, 1.0, 0, 1.15, -0.35);
  lid.rotation.x = -1.05;
  box(chest, iron, 0.22, 0.28, 0.12, 0, 0.7, 0.52);
  const pile = new Mesh(new BoxGeometry(1.1, 0.35, 0.7), gold);
  pile.position.set(0, 0.95, 0.05);
  chest.add(pile);
  for (let i = 0; i < 8; i++) {
    const coin = new Mesh(new CylinderGeometry(0.14, 0.14, 0.05, 8), gold);
    coin.rotation.x = Math.PI / 2;
    coin.position.set((i % 4) * 0.28 - 0.4, 0.12, 0.85 + Math.floor(i / 4) * 0.35);
    coin.rotation.z = (i * 0.4) % 1;
    chest.add(coin);
  }
  const gemA = new Mesh(new BoxGeometry(0.28, 0.28, 0.28), M(ISLAND_COLORS.coralA, { metal: 0.35 }));
  gemA.position.set(0.55, 1.15, 0.1);
  chest.add(gemA);
  const gemB = new Mesh(new BoxGeometry(0.22, 0.22, 0.22), M(ISLAND_COLORS.coralC, { metal: 0.35 }));
  gemB.position.set(-0.45, 1.1, 0.2);
  chest.add(gemB);
  chest.position.set(ISLAND_CHEST.x, world.surfaceHeightAt(ISLAND_CHEST.x, ISLAND_CHEST.z), ISLAND_CHEST.z);
  group.add(chest);

  // —— 海盗旗 ——
  const flag = new Group();
  const pole = new Mesh(new CylinderGeometry(0.08, 0.1, 5.5, 6), woodDark);
  pole.position.y = 2.75;
  flag.add(pole);
  const cloth = new Mesh(new BoxGeometry(2.2, 1.4, 0.08), M(0x1a1a1a));
  cloth.position.set(1.1, 4.4, 0);
  flag.add(cloth);
  const skull = new Mesh(new BoxGeometry(0.45, 0.4, 0.12), M(0xf0e8d8));
  skull.position.set(1.1, 4.5, 0.06);
  flag.add(skull);
  flag.position.set(ISLAND_FLAG.x, world.surfaceHeightAt(ISLAND_FLAG.x, ISLAND_FLAG.z), ISLAND_FLAG.z);
  group.add(flag);
  world.islandFx.flag = flag;
}
