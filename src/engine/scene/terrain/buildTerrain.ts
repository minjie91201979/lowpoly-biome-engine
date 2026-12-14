import {
  BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  type Group,
  type WebGLRenderer,
} from 'three';
import { BIOMES } from '../../config/biomes';
import { expanseOf, sceneWorldSize } from '../../config/scene-expanse';
import { clamp } from '../../core/math';
import type { BiomeId } from '../../types';
import { groundColor } from './groundColor';
import { makeDetailTexture } from './detailTexture';
import { heightAt } from './height';

function terrainSegments(biome: BiomeId, shell: boolean): number {
  if (shell) return 48;
  return biome === 'plains'
    ? 192
    : biome === 'mountain'
      ? 176
      : biome === 'canyon'
        ? 144
        : biome === 'rainforest' || biome === 'volcano'
          ? 160
          : biome === 'island'
            ? 168
            : 96;
}

export function buildTerrainMesh(
  biome: BiomeId,
  group: Group,
  renderer: WebGLRenderer,
  opts?: { shell?: boolean; name?: string },
): void {
  const b = BIOMES[biome];
  const shell = opts?.shell === true;
  // 面积放大时按倍率提升分段，保持地形细节密度不变（顶点间距恒定）
  const seg = Math.round(terrainSegments(biome, shell) * (shell ? 1 : expanseOf(biome)));
  const size = sceneWorldSize(biome);
  const geo = new PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors: number[] = [];
  let minY = 1e9;
  let maxY = -1e9;

  for (let i = 0; i < pos.count; i++) {
    const y = heightAt(biome, pos.getX(i), pos.getZ(i));
    pos.setY(i, y);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const cols = seg + 1;
  const gy = (ix: number, iz: number) => pos.getY(iz * cols + ix);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const yy = pos.getY(i);
    const ix = i % cols;
    const iz = (i / cols) | 0;
    const dx = (gy(Math.min(ix + 1, seg), iz) - gy(Math.max(ix - 1, 0), iz)) * 0.5;
    const dz = (gy(ix, Math.min(iz + 1, seg)) - gy(ix, Math.max(iz - 1, 0))) * 0.5;
    const slope = Math.min(1, Math.sqrt(dx * dx + dz * dz) / 4.5);
    const hNorm = clamp((yy - minY) / Math.max(1, maxY - minY), 0, 1);
    const c = groundColor(biome, b, x, z, hNorm, slope);
    colors.push(c.r, c.g, c.b);
  }

  geo.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geo.computeVertexNormals();

  const mat = new MeshStandardMaterial({
    vertexColors: true,
    map: makeDetailTexture(biome, renderer),
    flatShading: true,
    roughness: 1,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = opts?.name ?? (shell ? 'terrainShell' : 'terrainMesh');
  mesh.receiveShadow = true;
  group.add(mesh);
}
