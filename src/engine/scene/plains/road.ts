import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  type Group,
} from 'three';
import type { World } from '../../world/World';
import { roadX } from './query';
import { makeRoadTexture } from './textures';

export function buildPlainsRoad(world: World, group: Group): void {
  const tex = makeRoadTexture();
  const layers = [
    { w: 14, col: 0x9c8058, op: 0.5, off: 0.1 },
    { w: 9, col: 0xb89a6b, op: 0.95, off: 0.18 },
  ];

  for (const L of layers) {
    const z0 = -200;
    const z1 = 200;
    const step = 5;
    const rows = Math.floor((z1 - z0) / step) + 1;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let r = 0; r < rows; r++) {
      const z = z0 + r * step;
      const cx = roadX(z);
      const y = world.heightAt(cx, z) + L.off;
      for (let s = 0; s < 2; s++) {
        pos.push(cx + (s ? L.w * 0.5 : -L.w * 0.5), y, z);
        uv.push(s, r / (rows - 1));
      }
      if (r < rows - 1) {
        const a = r * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new MeshStandardMaterial({
      color: L.col,
      map: tex,
      transparent: true,
      opacity: L.op,
      roughness: 1,
      side: DoubleSide,
      depthWrite: false,
    });
    group.add(new Mesh(geo, mat));
  }
}
