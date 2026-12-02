/** 按当前 heightAt 刷新地形 mesh 顶点与顶点色 */
import { BufferAttribute, Mesh, type BufferGeometry } from 'three';
import { BIOMES } from '../config/biomes';
import { clamp } from '../core/math';
import type { BiomeId } from '../types';
import type { World } from '../world/World';
import { groundColor } from '../scene/terrain/groundColor';

export function refreshTerrainMesh(world: World, biome: BiomeId): void {
  const group = world.worldGroup;
  if (!group) return;
  const mesh = group.getObjectByName('terrainMesh') as Mesh | undefined;
  if (!mesh?.geometry) return;
  const geo = mesh.geometry as BufferGeometry;
  const pos = geo.attributes.position;
  if (!pos) return;

  const b = BIOMES[biome];
  let minY = 1e9;
  let maxY = -1e9;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = world.heightAt(x, z);
    pos.setY(i, y);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  pos.needsUpdate = true;

  const seg = Math.round(Math.sqrt(pos.count)) - 1;
  const cols = seg + 1;
  const gy = (ix: number, iz: number) => pos.getY(iz * cols + ix);
  const colors: number[] = [];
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
}
