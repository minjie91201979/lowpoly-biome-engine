import {
  BoxGeometry,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import type { MonsterSpec } from '../config/combat';

export function makeMonster(spec: MonsterSpec): Group {
  const g = new Group();
  const bodyMat = new MeshStandardMaterial({
    color: spec.body,
    flatShading: true,
    roughness: 1,
    emissive: 0x000000,
  });
  const darkMat = new MeshStandardMaterial({ color: spec.dark, flatShading: true, roughness: 1 });
  const hornMat = new MeshStandardMaterial({ color: spec.horn, flatShading: true, roughness: 1 });
  const eyeMat = new MeshBasicMaterial({ color: 0xff3020 });

  const body = new Mesh(new IcosahedronGeometry(1.05, 0), bodyMat);
  body.scale.set(1, 0.9, 1.25);
  body.position.y = 1.25;
  g.add(body);

  const head = new Mesh(new IcosahedronGeometry(0.62, 0), darkMat);
  head.position.set(0, 1.85, 0.85);
  g.add(head);

  const legs: Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const leg = new Mesh(new BoxGeometry(0.26, 1.1, 0.28), darkMat);
    leg.position.set(i % 2 ? 0.62 : -0.62, 0.55, i < 2 ? 0.6 : -0.6);
    g.add(leg);
    legs.push(leg);
  }
  for (let s = -1; s <= 1; s += 2) {
    const horn = new Mesh(new ConeGeometry(0.18, 0.75, 4), hornMat);
    horn.position.set(s * 0.42, 2.35, 0.78);
    horn.rotation.z = s * 0.35;
    g.add(horn);
    const eye = new Mesh(new SphereGeometry(0.13, 6, 4), eyeMat);
    eye.position.set(s * 0.28, 1.95, 1.32);
    g.add(eye);
  }
  const tail = new Mesh(new ConeGeometry(0.26, 1.2, 4), darkMat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.set(0, 1.25, -1.3);
  g.add(tail);

  g.traverse((o) => {
    if ((o as Mesh).isMesh) o.castShadow = true;
  });
  g.userData = { bodyMat, legs };
  return g;
}
