import {
  BoxGeometry,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';

export function makeBird(color: number): Group {
  const g = new Group();
  const bodyMat = new MeshStandardMaterial({ color, flatShading: true, roughness: 1 });
  const body = new Mesh(new IcosahedronGeometry(0.62, 0), bodyMat);
  body.scale.set(0.8, 0.65, 1.5);
  g.add(body);
  const beak = new Mesh(
    new ConeGeometry(0.15, 0.45, 4),
    new MeshStandardMaterial({ color: 0xf0a12c, flatShading: true }),
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.z = 1.05;
  g.add(beak);

  const wings: Array<{ pivot: Group; side: number }> = [];
  for (let s = -1; s <= 1; s += 2) {
    const pivot = new Group();
    pivot.position.set(s * 0.35, 0.12, 0);
    const wing = new Mesh(new BoxGeometry(2.0, 0.09, 0.85), bodyMat);
    wing.position.x = s * 1.0;
    pivot.add(wing);
    g.add(pivot);
    wings.push({ pivot, side: s });
  }
  g.traverse((o) => {
    if ((o as Mesh).isMesh) o.castShadow = true;
  });
  g.userData.wings = wings;
  return g;
}

/** 海岛专用海鸥：白身、橙喙、展翅更宽 */
export function makeSeagull(): Group {
  const g = new Group();
  const white = new MeshStandardMaterial({ color: 0xf5f7fa, flatShading: true, roughness: 1 });
  const grey = new MeshStandardMaterial({ color: 0xd0d6de, flatShading: true, roughness: 1 });
  const body = new Mesh(new IcosahedronGeometry(0.55, 0), white);
  body.scale.set(0.7, 0.55, 1.55);
  g.add(body);
  const head = new Mesh(new SphereGeometry(0.28, 5, 4), white);
  head.position.set(0, 0.12, 0.85);
  g.add(head);
  const beak = new Mesh(
    new ConeGeometry(0.1, 0.55, 4),
    new MeshStandardMaterial({ color: 0xf0871a, flatShading: true, roughness: 0.85 }),
  );
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.05, 1.25);
  g.add(beak);
  const tail = new Mesh(new ConeGeometry(0.22, 0.7, 4), grey);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0.05, -1.05);
  g.add(tail);

  const wings: Array<{ pivot: Group; side: number }> = [];
  for (let s = -1; s <= 1; s += 2) {
    const pivot = new Group();
    pivot.position.set(s * 0.28, 0.15, 0.05);
    const wing = new Mesh(new BoxGeometry(2.6, 0.08, 0.95), white);
    wing.position.x = s * 1.25;
    pivot.add(wing);
    const tip = new Mesh(new BoxGeometry(0.7, 0.06, 0.55), grey);
    tip.position.set(s * 2.35, 0, -0.1);
    pivot.add(tip);
    g.add(pivot);
    wings.push({ pivot, side: s });
  }
  g.traverse((o) => {
    if ((o as Mesh).isMesh) o.castShadow = true;
  });
  g.userData.wings = wings;
  return g;
}
