/** 珊瑚礁 + 鲨鱼 / 海龟 / 热带鱼 */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import { ISLAND_COLORS, ISLAND_MAIN_SHAPE, ISLAND_REEFS, ISLAND_SEA_Y } from '../../config/island';
import { rand } from '../../core/math';
import type { World } from '../../world/World';
import { isInIslandOcean } from '../terrain/height';
import type { MarineRuntime } from './types';

function M(c: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 });
}

function makeShark(): Group {
  const g = new Group();
  const body = new Mesh(new ConeGeometry(0.55, 2.8, 5), M(0x6a7a82));
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.2;
  g.add(body);
  const fin = new Mesh(new ConeGeometry(0.35, 0.9, 4), M(0x556068));
  fin.position.set(0, 0.55, -0.2);
  g.add(fin);
  const belly = new Mesh(new ConeGeometry(0.35, 2.2, 5), M(0xb8c4c8));
  belly.rotation.x = Math.PI / 2;
  belly.position.set(0, -0.2, 0.15);
  g.add(belly);
  return g;
}

function makeTurtle(): Group {
  const g = new Group();
  const shell = new Mesh(new SphereGeometry(0.7, 6, 4), M(0x4a6b3a));
  shell.scale.set(1.3, 0.55, 1.1);
  g.add(shell);
  const head = new Mesh(new SphereGeometry(0.28, 5, 4), M(0x6b8a4a));
  head.position.set(0, 0.05, 0.85);
  g.add(head);
  for (const s of [-1, 1]) {
    const flip = new Mesh(new BoxGeometry(0.7, 0.12, 0.35), M(0x5a7a3a));
    flip.position.set(s * 0.75, -0.1, 0.1);
    g.add(flip);
  }
  return g;
}

function makeFish(color: number): Group {
  const g = new Group();
  const body = new Mesh(new ConeGeometry(0.22, 0.7, 4), M(color));
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const tail = new Mesh(new ConeGeometry(0.18, 0.35, 3), M(color));
  tail.rotation.z = Math.PI / 2;
  tail.position.z = -0.45;
  g.add(tail);
  return g;
}

function makeCoral(color: number): Group {
  const g = new Group();
  const base = new Mesh(new CylinderGeometry(0.35, 0.55, 0.4, 5), M(0x8a6a4a));
  base.position.y = 0.2;
  g.add(base);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const branch = new Mesh(new CylinderGeometry(0.08, 0.14, 1.2 + Math.random() * 0.8, 4), M(color));
    branch.position.set(Math.cos(a) * 0.25, 0.9, Math.sin(a) * 0.25);
    branch.rotation.z = Math.cos(a) * 0.35;
    branch.rotation.x = Math.sin(a) * 0.35;
    g.add(branch);
  }
  return g;
}

export function buildIslandMarine(world: World, group: Group): void {
  const colors = [ISLAND_COLORS.coralA, ISLAND_COLORS.coralB, ISLAND_COLORS.coralC, 0xf4d35e];
  for (const reef of ISLAND_REEFS) {
    for (let i = 0; i < 5; i++) {
      const ox = (Math.random() - 0.5) * reef.r * 1.6;
      const oz = (Math.random() - 0.5) * reef.r * 1.6;
      const x = reef.x + ox;
      const z = reef.z + oz;
      const y = world.heightAt(x, z);
      if (y > ISLAND_SEA_Y - 0.5) continue;
      const coral = makeCoral(colors[i % colors.length]!);
      coral.position.set(x, y + 0.1, z);
      coral.scale.setScalar(0.8 + Math.random() * 0.7);
      group.add(coral);
    }
  }

  // 主岛南岸海湾浅滩珊瑚
  for (let i = 0; i < 28; i++) {
    const x = ISLAND_MAIN_SHAPE.bayX + rand(-40, 40);
    const z = ISLAND_MAIN_SHAPE.bayZ + rand(-25, 20);
    const y = world.heightAt(x, z);
    if (y > -1 || y < -10) continue;
    const coral = makeCoral(colors[i % colors.length]!);
    coral.position.set(x, y + 0.05, z);
    coral.scale.setScalar(0.7 + Math.random());
    group.add(coral);
  }

  const marine: MarineRuntime[] = [];
  const addOrbit = (
    kind: MarineRuntime['kind'],
    mesh: Group,
    cx: number,
    cz: number,
    radius: number,
    depth: number,
    speed: number,
  ) => {
    group.add(mesh);
    marine.push({
      mesh,
      kind,
      cx,
      cz,
      radius,
      angle: Math.random() * Math.PI * 2,
      speed,
      depth,
      bob: Math.random() * Math.PI * 2,
    });
  };

  // 东南海湾浅海环游（对齐 vast_v1 前景水域）
  addOrbit('shark', makeShark(), 35, -105, 32, 2.8, 0.35);
  addOrbit('shark', makeShark(), 85, -90, 38, 3.4, 0.28);
  addOrbit('turtle', makeTurtle(), 45, -85, 20, 1.6, 0.18);
  addOrbit('turtle', makeTurtle(), -50, -95, 26, 1.9, 0.15);

  for (let i = 0; i < 18; i++) {
    const col = [0xffb703, 0x219ebc, 0xfb8500, 0x8ecae6][i % 4]!;
    let cx = rand(-120, 120);
    let cz = rand(-130, 80);
    let tries = 0;
    while (!isInIslandOcean(cx, cz, 2) && tries++ < 10) {
      cx = rand(-120, 120);
      cz = rand(-130, 80);
    }
    addOrbit('fish', makeFish(col), cx, cz, 8 + rand(4, 16), 1.2 + rand(0, 2), 0.55 + rand(0, 0.4));
  }

  world.islandFx.marine = marine;
}
