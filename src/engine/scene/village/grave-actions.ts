/** 墓地交互：献花视效 / 盗洞标记 */
import { ConeGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import type { GraveRuntime } from './types';

const FLOWER_COLORS = [0xff6b9a, 0xffd76a, 0xffffff, 0xb07cff, 0xff8f5a] as const;

export function attachGraveFlowers(grave: GraveRuntime): void {
  if (grave.root.getObjectByName('graveFlowers')) return;
  const bunch = new Group();
  bunch.name = 'graveFlowers';
  bunch.position.set(0, 0.15, -0.35);
  for (let i = 0; i < 5; i++) {
    const stem = new Mesh(
      new ConeGeometry(0.035, 0.55, 4),
      new MeshStandardMaterial({ color: 0x3a7a38, flatShading: true, roughness: 1 }),
    );
    stem.position.set((i - 2) * 0.12, 0.22, (i % 2) * 0.06);
    bunch.add(stem);
    const head = new Mesh(
      new SphereGeometry(0.1, 5, 4),
      new MeshStandardMaterial({
        color: FLOWER_COLORS[i % FLOWER_COLORS.length]!,
        flatShading: true,
        roughness: 0.85,
      }),
    );
    head.position.set(stem.position.x, 0.52, stem.position.z);
    head.scale.set(1, 0.7, 1);
    bunch.add(head);
  }
  grave.root.add(bunch);
}

export function attachGraveLootHole(grave: GraveRuntime): void {
  if (grave.root.getObjectByName('graveLootHole')) return;
  const hole = new Group();
  hole.name = 'graveLootHole';
  hole.position.set(0, 0.02, -0.4);
  const pit = new Mesh(
    new SphereGeometry(0.55, 7, 5),
    new MeshStandardMaterial({ color: 0x2a2016, flatShading: true, roughness: 1 }),
  );
  pit.scale.set(1.1, 0.35, 0.9);
  pit.position.y = -0.05;
  hole.add(pit);
  const dirt = new Mesh(
    new SphereGeometry(0.4, 6, 4),
    new MeshStandardMaterial({ color: 0x6a5438, flatShading: true, roughness: 1 }),
  );
  dirt.position.set(0.55, 0.12, 0.1);
  dirt.scale.set(1.2, 0.55, 1);
  hole.add(dirt);
  grave.root.add(hole);
}
