/** 无缝大陆：雪山盘山路（世界坐标） */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
} from 'three';
import { MT_ROAD } from '../../config/geo';
import { MOUNTAIN_ORIGIN } from '../../config/overworld';
import type { World } from '../../world/World';
import { makeRoadTexture } from '../plains/textures';
import { mountainRoadAt } from '../terrain/height';

function toWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + MOUNTAIN_ORIGIN.x, z: lz + MOUNTAIN_ORIGIN.z };
}

export function buildOverworldMountain(world: World, propsParent: Group): Group {
  const g = new Group();
  g.name = 'owMountainProps';
  const tex = makeRoadTexture();
  tex.repeat.set(1, 1);
  const segs = 340;

  function ribbon(extraW: number, lift: number, color: number, opacity: number): void {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const hw = MT_ROAD.width * 0.5 + extraW;
    for (let r = 0; r <= segs; r++) {
      const t = r / segs;
      const p = mountainRoadAt(t);
      const p1 = mountainRoadAt(Math.max(0, t - 0.0012));
      const p2 = mountainRoadAt(Math.min(1, t + 0.0012));
      const tx = p2.x - p1.x;
      const tz = p2.z - p1.z;
      const tl = Math.sqrt(tx * tx + tz * tz) || 1;
      const nx = -tz / tl;
      const nz = tx / tl;
      for (let s = 0; s < 2; s++) {
        const side = s ? 1 : -1;
        const lx = p.x + nx * side * hw;
        const lz = p.z + nz * side * hw;
        const w = toWorld(lx, lz);
        pos.push(w.x, world.heightAt(w.x, w.z) + lift, w.z);
        uv.push(s, t * 52);
      }
      if (r < segs) {
        const a = r * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    g.add(
      new Mesh(
        geo,
        new MeshStandardMaterial({
          color,
          map: tex,
          transparent: true,
          opacity,
          roughness: 1,
          side: DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }

  ribbon(1.8, 0.16, 0x857456, 0.92);
  ribbon(0, 0.28, 0xc7ab7c, 0.98);

  const wood = new MeshStandardMaterial({ color: 0x8a6a42, flatShading: true, roughness: 1 });
  const board = new MeshStandardMaterial({ color: 0xb08a58, flatShading: true, roughness: 1 });
  ([0.12, 0.42, 0.72, 0.94] as const).forEach((t, i) => {
    const p = mountainRoadAt(t);
    const p1 = mountainRoadAt(Math.max(0, t - 0.002));
    const p2 = mountainRoadAt(Math.min(1, t + 0.002));
    const tx = p2.x - p1.x;
    const tz = p2.z - p1.z;
    const tl = Math.sqrt(tx * tx + tz * tz) || 1;
    const nx = -tz / tl;
    const nz = tx / tl;
    const lx = p.x + nx * 6.3;
    const lz = p.z + nz * 6.3;
    const w = toWorld(lx, lz);
    const sign = new Group();
    const post = new Mesh(new BoxGeometry(0.36, 4.2, 0.36), wood);
    post.position.y = 2.1;
    post.castShadow = true;
    sign.add(post);
    const b1 = new Mesh(new BoxGeometry(3.4, 0.55, 0.22), board);
    b1.position.set(i % 2 ? -1.2 : 1.2, 3.1, 0);
    b1.rotation.z = i % 2 ? -0.16 : 0.16;
    sign.add(b1);
    const b2 = new Mesh(new BoxGeometry(2.4, 0.5, 0.22), board);
    b2.position.set(i % 2 ? -0.8 : 0.8, 2.1, 0);
    b2.rotation.z = i % 2 ? 0.2 : -0.2;
    sign.add(b2);
    sign.position.set(w.x, world.heightAt(w.x, w.z), w.z);
    sign.rotation.y = Math.atan2(tx, tz);
    g.add(sign);
  });

  propsParent.add(g);
  return g;
}
