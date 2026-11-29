import {
  BoxGeometry,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import type { AnimalKind } from '../types';

function mat(c: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: c, flatShading: true, roughness: 1 });
}

export function makeAnimal(kind: AnimalKind, color: number): Group {
  const g = new Group();
  const bodyMat = mat(color);
  const legs: Mesh[] = [];

  if (kind === 'penguin') {
    const body = new Mesh(new IcosahedronGeometry(0.85, 0), mat(color));
    body.scale.set(0.8, 1.3, 0.8);
    body.position.y = 1.1;
    g.add(body);
    const belly = new Mesh(new IcosahedronGeometry(0.62, 0), mat(0xf4f7fa));
    belly.scale.set(0.72, 1.25, 0.55);
    belly.position.set(0, 1.1, 0.36);
    g.add(belly);
    const beak = new Mesh(new ConeGeometry(0.18, 0.5, 4), mat(0xf0a12c));
    beak.rotation.x = Math.PI / 2;
    beak.position.set(0, 1.45, 0.8);
    g.add(beak);
    for (let e = -1; e <= 1; e += 2) {
      const eye = new Mesh(new SphereGeometry(0.11, 6, 5), mat(0xffffff));
      eye.position.set(e * 0.28, 1.52, 0.66);
      g.add(eye);
      const pupil = new Mesh(new SphereGeometry(0.055, 5, 4), mat(0x101418));
      pupil.position.set(e * 0.3, 1.52, 0.74);
      g.add(pupil);
    }
    const penguinWings: Array<{ pivot: Group; side: number }> = [];
    for (let s = -1; s <= 1; s += 2) {
      const pivot = new Group();
      pivot.position.set(s * 0.62, 1.35, 0);
      pivot.rotation.z = s * 0.18;
      const wing = new Mesh(new BoxGeometry(0.16, 0.85, 0.32), mat(color));
      wing.position.y = -0.4;
      pivot.add(wing);
      g.add(pivot);
      penguinWings.push({ pivot, side: s });
    }
    const l0 = new Mesh(new BoxGeometry(0.2, 0.35, 0.3), mat(0xf0a12c));
    const l1 = new Mesh(new BoxGeometry(0.2, 0.35, 0.3), mat(0xf0a12c));
    l0.position.set(-0.25, 0.2, 0);
    l1.position.set(0.25, 0.2, 0);
    legs.push(l0, l1);
    g.add(l0, l1);
    g.userData.penguinWings = penguinWings;
  } else if (kind === 'lizard') {
    const body2 = new Mesh(new BoxGeometry(1.5, 0.5, 0.8), bodyMat);
    body2.position.y = 0.55;
    g.add(body2);
    const head2 = new Mesh(new IcosahedronGeometry(0.42, 0), bodyMat);
    head2.position.set(0, 0.6, 0.95);
    g.add(head2);
    const tail = new Mesh(new ConeGeometry(0.28, 1.4, 4), bodyMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.set(0, 0.5, -1.3);
    g.add(tail);
    for (let j = 0; j < 4; j++) {
      const l = new Mesh(new BoxGeometry(0.18, 0.45, 0.18), bodyMat);
      l.position.set(j % 2 ? 0.55 : -0.55, 0.25, j < 2 ? 0.5 : -0.5);
      legs.push(l);
      g.add(l);
    }
  } else {
    const body3 = new Mesh(new BoxGeometry(1.7, 0.85, 0.9), bodyMat);
    body3.position.y = 1.1;
    g.add(body3);
    const head3 = new Mesh(new IcosahedronGeometry(0.48, 0), bodyMat);
    head3.position.set(0, 1.35, 1.05);
    g.add(head3);
    const tail2 = new Mesh(new ConeGeometry(0.22, 0.9, 4), bodyMat);
    tail2.rotation.x = -Math.PI / 2;
    tail2.position.set(0, 1.2, -1.15);
    g.add(tail2);
    for (let k = 0; k < 4; k++) {
      const lg = new Mesh(new BoxGeometry(0.22, 1.0, 0.24), bodyMat);
      lg.position.set(k % 2 ? 0.55 : -0.55, 0.5, k < 2 ? 0.55 : -0.55);
      legs.push(lg);
      g.add(lg);
    }
    if (kind === 'monkey') {
      const face = new Mesh(new IcosahedronGeometry(0.3, 0), mat(0xe6c49c));
      face.position.set(0, 1.3, 1.4);
      g.add(face);
    }
  }

  g.traverse((o) => {
    if ((o as Mesh).isMesh) o.castShadow = true;
  });
  g.userData.legs = legs;
  return g;
}
