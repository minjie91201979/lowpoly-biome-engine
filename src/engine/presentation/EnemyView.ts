/**
 * 敌人原型视图：按攻击类型生成差异化低模外观 + 首领冠冕。
 * 复用 MonsterView 的基础四足形体，附加武器/法杖/毒囊/体型缩放。
 */
import {
  BoxGeometry,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  CylinderGeometry,
  type Material,
} from 'three';
import type { EnemyArchetype } from '../config/enemies';
import { makeMonster } from './MonsterView';

function disposeGroup(g: Group): void {
  g.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const m = mesh.material as Material | Material[] | undefined;
    if (Array.isArray(m)) m.forEach((x) => x.dispose());
    else m?.dispose();
  });
}

/** 依据原型生成敌人 mesh（体型缩放 + 攻击类型附件），userData 保留 bodyMat/legs */
export function makeEnemy(arch: EnemyArchetype): Group {
  const g = makeMonster(arch.spec);
  const s = arch.scale;
  g.scale.setScalar(s);

  const bodyMat = g.userData.bodyMat as MeshStandardMaterial;
  const accent = new MeshStandardMaterial({
    color: arch.attack === 'poison' ? 0x7ce04a : arch.attack === 'magic' ? 0x6fa8ff : 0xffb46b,
    flatShading: true,
    roughness: 0.7,
    emissive: arch.attack === 'magic' ? 0x223a66 : 0x000000,
  });

  // 攻击类型附件（挂在 body 前部）
  if (arch.attack === 'ranged') {
    const bow = new Mesh(new CylinderGeometry(0.07, 0.07, 1.6, 5), accent);
    bow.rotation.z = Math.PI / 2;
    bow.position.set(0.9, 1.9, 0.9);
    g.add(bow);
  } else if (arch.attack === 'magic') {
    const staff = new Mesh(new CylinderGeometry(0.06, 0.08, 2.4, 5), accent);
    staff.position.set(0.95, 2.0, 0.8);
    staff.rotation.z = -0.18;
    g.add(staff);
    const orb = new Mesh(new IcosahedronGeometry(0.3, 0), accent);
    orb.position.set(1.12, 3.15, 0.8);
    g.add(orb);
  } else if (arch.attack === 'poison') {
    for (const sx of [-1, 1]) {
      const gland = new Mesh(new SphereGeometry(0.32, 6, 5), accent);
      gland.position.set(sx * 0.7, 1.6, 1.0);
      g.add(gland);
    }
  } else {
    // melee：两把短刃
    for (const sx of [-1, 1]) {
      const blade = new Mesh(new ConeGeometry(0.16, 0.9, 4), accent);
      blade.position.set(sx * 0.85, 1.4, 0.95);
      blade.rotation.x = Math.PI / 2;
      g.add(blade);
    }
  }

  // 精英/BOSS 标识：头顶冠冕/尖角（放大后随整体缩放）
  if (arch.rank === 'elite' || arch.rank === 'boss') {
    const crownMat = new MeshBasicMaterial({
      color: arch.rank === 'boss' ? 0xffd45e : 0xd08cff,
    });
    const n = arch.rank === 'boss' ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const spike = new Mesh(new ConeGeometry(0.14, 0.7, 4), crownMat);
      spike.position.set(Math.cos(a) * 0.55, 2.85, Math.sin(a) * 0.55);
      spike.rotation.z = Math.cos(a) * 0.3;
      spike.rotation.x = -Math.sin(a) * 0.3;
      g.add(spike);
    }
  }

  // 贴地基准：大体型怪物中心下移，避免脚离地太高（缩放后 body y=1.25*s）
  g.userData.bodyMat = bodyMat;
  g.userData.accentMat = accent;
  g.userData.baseScale = s;
  return g;
}

export { disposeGroup as disposeEnemyView };

/** 投射物 mesh：按攻击类型给不同颜色/形状 */
export function makeProjectileMesh(kind: 'ranged' | 'magic' | 'poison'): Group {
  const g = new Group();
  const color = kind === 'ranged' ? 0xe8c79a : kind === 'magic' ? 0x74b4ff : 0x8ce04a;
  const mat = new MeshBasicMaterial({ color });
  if (kind === 'ranged') {
    const m = new Mesh(new BoxGeometry(0.18, 0.18, 0.9), mat);
    g.add(m);
  } else {
    const m = new Mesh(new IcosahedronGeometry(0.36, 0), mat);
    g.add(m);
    const glow = new Mesh(
      new SphereGeometry(0.55, 6, 5),
      new MeshBasicMaterial({ color, transparent: true, opacity: 0.28 }),
    );
    g.add(glow);
  }
  return g;
}
