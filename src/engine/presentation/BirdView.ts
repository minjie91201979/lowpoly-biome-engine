import {
  BoxGeometry,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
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
