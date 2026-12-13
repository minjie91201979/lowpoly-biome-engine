/** 无缝大陆：火山熔岩湖与岩浆河道（世界坐标，精简版） */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PointLight,
} from 'three';
import { VL_END_Z, VL_START_Z } from '../../config/geo';
import { VOLCANO_ORIGIN } from '../../config/overworld';
import { fbm, lerp } from '../../core/math';
import type { World } from '../../world/World';
import { makeSoftDiscTexture } from '../plains/textures';
import { makeLavaFlowTexture } from '../shared/textures';
import {
  volcanoCraterLavaY,
  volcanoLavaHalf,
  volcanoLavaX,
  volcanoLavaY,
} from '../terrain/height';

function toWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + VOLCANO_ORIGIN.x, z: lz + VOLCANO_ORIGIN.z };
}

function makeCraterLavaGeometry(radius: number): BufferGeometry {
  const rings = 10;
  const segs = 48;
  const c0 = toWorld(0, 0);
  const pos = [c0.x, volcanoCraterLavaY(0, 0), c0.z];
  const uv = [0.5, 0.5];
  const idx: number[] = [];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const wob = 1 + (fbm(Math.cos(a) * 2.4 + 11, Math.sin(a) * 2.4 - 7, 3) - 0.5) * 0.1;
      const rr = radius * t * wob;
      const lx = Math.cos(a) * rr;
      const lz = Math.sin(a) * rr;
      const w = toWorld(lx, lz);
      pos.push(w.x, volcanoCraterLavaY(lx, lz), w.z);
      uv.push(0.5 + Math.cos(a) * t * 0.5, 0.5 + Math.sin(a) * t * 0.5);
    }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + ((s + 1) % segs));
  for (let r = 0; r < rings - 1; r++) {
    const a0 = 1 + r * segs;
    const b0 = 1 + (r + 1) * segs;
    for (let s = 0; s < segs; s++) {
      const n = (s + 1) % segs;
      idx.push(a0 + s, b0 + s, a0 + n, a0 + n, b0 + s, b0 + n);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function buildOverworldVolcano(world: World, propsParent: Group): Group {
  const g = new Group();
  g.name = 'owVolcanoProps';

  const lavaTex = makeSoftDiscTexture(true, 0.84);
  const crater = new Mesh(
    makeCraterLavaGeometry(38),
    new MeshBasicMaterial({
      map: lavaTex,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  crater.renderOrder = 1;
  g.add(crater);

  const glowAt = toWorld(0, 0);
  const glow = new PointLight(0xff6a20, 2.2, 140);
  glow.position.set(glowAt.x, 6, glowAt.z);
  g.add(glow);

  const startZ = VL_START_Z - 2;
  const endZ = VL_END_Z;
  const segs = 96;
  const cross = 8;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let s = 0; s <= segs; s++) {
    const lz = lerp(startZ, endZ, s / segs);
    const cx = volcanoLavaX(lz);
    const half = volcanoLavaHalf(lz);
    const y = volcanoLavaY(lz);
    for (let j = 0; j < cross; j++) {
      const u = (j / (cross - 1)) * 2 - 1;
      const py = y - 0.35 * Math.pow(Math.abs(u), 4) + 0.1 * Math.sin(lz * 0.18 + u * 3.2);
      const w = toWorld(cx + u * half, lz);
      pos.push(w.x, py, w.z);
      uv.push(j / (cross - 1), (lz - startZ) / 26);
    }
  }
  for (let s2 = 0; s2 < segs; s2++) {
    for (let j2 = 0; j2 < cross - 1; j2++) {
      const a0 = s2 * cross + j2;
      const b0 = (s2 + 1) * cross + j2;
      idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
    }
  }
  const flowGeo = new BufferGeometry();
  flowGeo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  flowGeo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  flowGeo.setIndex(idx);
  flowGeo.computeVertexNormals();
  const flowTex = makeLavaFlowTexture();
  flowTex.offset.y = 0.35;
  world.flowTexs.push(flowTex);
  const flow = new Mesh(
    flowGeo,
    new MeshBasicMaterial({
      map: flowTex,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  flow.renderOrder = 2;
  g.add(flow);

  propsParent.add(g);
  return g;
}
