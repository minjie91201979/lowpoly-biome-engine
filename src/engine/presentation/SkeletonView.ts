/** 盗墓冒出的低模骷髅：双足骨人，可被现有战斗系统击倒 */
import {
  BoxGeometry,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';

export function makeSkeleton(): Group {
  const g = new Group();
  const bone = new MeshStandardMaterial({ color: 0xe8e0d0, flatShading: true, roughness: 0.92 });
  const dark = new MeshStandardMaterial({ color: 0xc4b8a4, flatShading: true, roughness: 0.95 });
  const eye = new MeshBasicMaterial({ color: 0x4cff8a });

  const pelvis = new Mesh(new BoxGeometry(0.55, 0.28, 0.38), dark);
  pelvis.position.y = 1.05;
  g.add(pelvis);

  const ribs = new Mesh(new BoxGeometry(0.62, 0.7, 0.36), bone);
  ribs.position.y = 1.55;
  g.add(ribs);

  const skull = new Mesh(new SphereGeometry(0.38, 7, 6), bone);
  skull.position.set(0, 2.22, 0.06);
  skull.scale.set(1, 1.05, 1.1);
  g.add(skull);

  const jaw = new Mesh(new BoxGeometry(0.32, 0.12, 0.22), dark);
  jaw.position.set(0, 1.95, 0.22);
  g.add(jaw);

  for (const s of [-1, 1] as const) {
    const socket = new Mesh(new SphereGeometry(0.09, 5, 4), eye);
    socket.position.set(s * 0.14, 2.26, 0.34);
    g.add(socket);

    const upper = new Mesh(new BoxGeometry(0.14, 0.55, 0.14), bone);
    upper.position.set(s * 0.42, 1.55, 0);
    g.add(upper);
    const lower = new Mesh(new BoxGeometry(0.12, 0.5, 0.12), dark);
    lower.position.set(s * 0.42, 1.05, 0.02);
    g.add(lower);

    const thigh = new Mesh(new BoxGeometry(0.16, 0.55, 0.16), bone);
    thigh.position.set(s * 0.18, 0.72, 0);
    g.add(thigh);
    const shin = new Mesh(new BoxGeometry(0.14, 0.5, 0.14), dark);
    shin.position.set(s * 0.18, 0.28, 0.02);
    g.add(shin);
    const foot = new Mesh(new BoxGeometry(0.18, 0.1, 0.32), bone);
    foot.position.set(s * 0.18, 0.06, 0.08);
    g.add(foot);
  }

  const spine = new Mesh(new ConeGeometry(0.08, 0.35, 4), dark);
  spine.position.set(0, 1.95, -0.05);
  g.add(spine);

  g.traverse((o) => {
    if ((o as Mesh).isMesh) o.castShadow = true;
  });
  g.userData = { bodyMat: bone, legs: [] as Mesh[] };
  return g;
}
