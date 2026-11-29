/** 平原远山剪影：地平线外两层锥体山 */
import { ConeGeometry, Mesh, MeshStandardMaterial, type Group } from 'three';
import { rand } from '../../core/math';

export function buildPlainsMountains(group: Group): void {
  const layers = [
    { z: 185, col: 0x7d9a8c, n: 14 },
    { z: 215, col: 0xa3bcc9, n: 12 },
  ];
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const x = -420 + i * (840 / (L.n - 1)) + rand(-25, 25);
      const h = rand(26, 48);
      const r = rand(38, 66);
      const m = new Mesh(
        new ConeGeometry(r, h, 5),
        new MeshStandardMaterial({ color: L.col, flatShading: true, roughness: 1 }),
      );
      m.position.set(x, h * 0.5 - 32, L.z + rand(-18, 18));
      m.rotation.y = rand(0, 6.28);
      group.add(m);
    }
  }
}
