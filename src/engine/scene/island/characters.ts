/** 海盗、野人、章鱼 BOSS（低面 Q 版） */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import { ISLAND_CAMP, ISLAND_COLORS } from '../../config/island';
import type { World } from '../../world/World';

function M(c: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: c, flatShading: true, roughness: 1 });
}

function makePirate(variant: number): Group {
  const g = new Group();
  const skin = M(0xe8b98a);
  const coat = M(variant === 0 ? 0x8b2e1c : 0x3a4a6a);
  const pants = M(0x3a2c22);
  const body = new Mesh(new BoxGeometry(0.85, 1.1, 0.55), coat);
  body.position.y = 1.35;
  g.add(body);
  const head = new Mesh(new SphereGeometry(0.38, 6, 5), skin);
  head.position.y = 2.15;
  g.add(head);
  const bandana = new Mesh(new BoxGeometry(0.78, 0.22, 0.7), M(0xc62828));
  bandana.position.y = 2.38;
  g.add(bandana);
  const beard = new Mesh(new BoxGeometry(0.4, 0.28, 0.2), M(0x3a2a18));
  beard.position.set(0, 1.95, 0.32);
  g.add(beard);
  for (const s of [-1, 1]) {
    const leg = new Mesh(new BoxGeometry(0.28, 0.7, 0.28), pants);
    leg.position.set(s * 0.22, 0.4, 0);
    g.add(leg);
    const arm = new Mesh(new BoxGeometry(0.22, 0.7, 0.22), coat);
    arm.position.set(s * 0.55, 1.4, 0);
    g.add(arm);
  }
  const sword = new Mesh(new BoxGeometry(0.1, 1.1, 0.18), M(0xb0b8c0));
  sword.position.set(0.7, 1.5, 0.15);
  sword.rotation.z = -0.4;
  g.add(sword);
  return g;
}

function makeSavage(): Group {
  const g = new Group();
  const skin = M(0x5c3a22);
  const body = new Mesh(new BoxGeometry(0.75, 1.0, 0.5), skin);
  body.position.y = 1.25;
  g.add(body);
  const head = new Mesh(new SphereGeometry(0.36, 6, 5), skin);
  head.position.y = 2.05;
  g.add(head);
  const paint = new Mesh(new BoxGeometry(0.5, 0.12, 0.08), M(ISLAND_COLORS.coralA));
  paint.position.set(0, 2.1, 0.34);
  g.add(paint);
  const skirt = new Mesh(new CylinderGeometry(0.55, 0.7, 0.55, 6), M(0x4a7a32));
  skirt.position.y = 0.7;
  g.add(skirt);
  const bone = new Mesh(new BoxGeometry(0.55, 0.1, 0.1), M(0xf0e8d0));
  bone.position.set(0, 1.75, 0.35);
  g.add(bone);
  for (const s of [-1, 1]) {
    const leg = new Mesh(new BoxGeometry(0.26, 0.65, 0.26), skin);
    leg.position.set(s * 0.2, 0.35, 0);
    g.add(leg);
  }
  const spear = new Mesh(new CylinderGeometry(0.06, 0.08, 2.4, 5), M(0x6b4a2e));
  spear.position.set(0.55, 1.6, 0);
  spear.rotation.z = 0.25;
  g.add(spear);
  const tip = new Mesh(new ConeGeometry(0.12, 0.35, 4), M(0xc0c4c8));
  tip.position.set(0.85, 2.7, 0);
  tip.rotation.z = 0.25;
  g.add(tip);
  return g;
}

/** 程序化章鱼（GLB 失败时回退） */
export function makeOctopusBossProcedural(): Group {
  const g = new Group();
  const bodyMat = new MeshStandardMaterial({
    color: ISLAND_COLORS.octopus,
    flatShading: true,
    roughness: 1,
    emissive: 0x000000,
  });
  const body = new Mesh(new SphereGeometry(3.2, 8, 6), bodyMat);
  body.scale.set(1.1, 0.85, 1.1);
  body.position.y = 3.2;
  g.add(body);
  const head = new Mesh(new SphereGeometry(2.2, 7, 5), M(0xa050b8));
  head.position.y = 5.4;
  g.add(head);
  for (const s of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.55, 6, 5), M(0xffffff));
    eye.position.set(s * 0.85, 5.6, 1.6);
    g.add(eye);
    const pupil = new Mesh(new SphereGeometry(0.28, 5, 4), M(0x101018));
    pupil.position.set(s * 0.9, 5.6, 2.05);
    g.add(pupil);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const tent = new Mesh(new CylinderGeometry(0.45, 0.18, 7.5, 5), M(ISLAND_COLORS.octopus));
    tent.position.set(Math.cos(a) * 2.2, 1.2, Math.sin(a) * 2.2);
    tent.rotation.z = Math.cos(a) * 0.9;
    tent.rotation.x = Math.sin(a) * 0.9;
    g.add(tent);
    const suck = new Mesh(new SphereGeometry(0.22, 4, 3), M(0xc070d0));
    suck.position.set(Math.cos(a) * 3.5, 0.35, Math.sin(a) * 3.5);
    g.add(suck);
  }
  g.userData = { bodyMat };
  return g;
}

export function buildIslandCharacters(world: World, group: Group): void {
  const pirates = [
    { x: ISLAND_CAMP.x + 3, z: ISLAND_CAMP.z + 5, v: 0 },
    { x: ISLAND_CAMP.x - 4, z: ISLAND_CAMP.z + 3, v: 1 },
    { x: ISLAND_CAMP.x + 1, z: ISLAND_CAMP.z - 2, v: 0 },
  ];
  for (const p of pirates) {
    const m = makePirate(p.v);
    m.position.set(p.x, world.surfaceHeightAt(p.x, p.z), p.z);
    m.rotation.y = Math.random() * Math.PI * 2;
    group.add(m);
  }

  const savage = makeSavage();
  const sx = ISLAND_CAMP.x - 14;
  const sz = ISLAND_CAMP.z + 8;
  savage.position.set(sx, world.surfaceHeightAt(sx, sz), sz);
  savage.rotation.y = 1.2;
  group.add(savage);

  // 章鱼 BOSS 由 CombatSystem.spawn 接入战斗（领地栓绳）
}
