/** 无缝大陆：仅陆地 AABB 外侧铺海面（勿盖住内陆，否则会「淹村」） */
import {
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
} from 'three';
import { LAND_BOUNDS, OCEAN, OVERWORLD_BOUNDS } from '../../config/overworld';
import type { World } from '../../world/World';
import { makeRiverTexture } from '../shared/textures';

function addSeaStrip(
  parent: Group,
  mat: MeshStandardMaterial,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  renderOrder: number,
): void {
  if (w < 1 || d < 1) return;
  const m = new Mesh(new PlaneGeometry(w, d, 1, 1), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.renderOrder = renderOrder;
  parent.add(m);
}

export function buildOverworldOcean(world: World, propsParent: Group): Group {
  const g = new Group();
  g.name = 'owOcean';

  const seaMat = new MeshStandardMaterial({
    color: 0x2f7fa8,
    flatShading: true,
    transparent: true,
    opacity: 0.82,
    roughness: 0.28,
    metalness: 0.04,
    depthWrite: false,
    side: DoubleSide,
  });
  world.waterMats.push(seaMat);

  const L = LAND_BOUNDS;
  const B = OVERWORLD_BOUNDS;
  const y = OCEAN.seaY;
  // 四条外环海域：北 / 南 / 西 / 东（不覆盖陆地内部）
  const midX = (B.minX + B.maxX) * 0.5;
  const midZ = (L.minZ + L.maxZ) * 0.5;
  const fullW = B.maxX - B.minX;
  const landD = L.maxZ - L.minZ;

  // 南
  addSeaStrip(
    g,
    seaMat,
    midX,
    (B.minZ + L.minZ) * 0.5,
    fullW,
    L.minZ - B.minZ,
    y,
    -2,
  );
  // 北
  addSeaStrip(
    g,
    seaMat,
    midX,
    (B.maxZ + L.maxZ) * 0.5,
    fullW,
    B.maxZ - L.maxZ,
    y,
    -2,
  );
  // 西（仅陆地南北跨度，避免与南北条重叠加倍）
  addSeaStrip(
    g,
    seaMat,
    (B.minX + L.minX) * 0.5,
    midZ,
    L.minX - B.minX,
    landD,
    y,
    -2,
  );
  // 东
  addSeaStrip(
    g,
    seaMat,
    (B.maxX + L.maxX) * 0.5,
    midZ,
    B.maxX - L.maxX,
    landD,
    y,
    -2,
  );

  const foamTex = makeRiverTexture();
  foamTex.wrapS = foamTex.wrapT = RepeatWrapping;
  foamTex.repeat.set(8, 1);
  world.flowTexs.push(foamTex);
  const foamMat = new MeshStandardMaterial({
    color: 0xa8d8e8,
    map: foamTex,
    transparent: true,
    opacity: 0.4,
    roughness: 0.35,
    depthWrite: false,
    side: DoubleSide,
  });

  const rim = OCEAN.beach;
  const lcx = (L.minX + L.maxX) * 0.5;
  const lcz = (L.minZ + L.maxZ) * 0.5;
  const lw = L.maxX - L.minX;
  const ld = L.maxZ - L.minZ;
  addSeaStrip(g, foamMat, lcx, L.minZ - rim * 0.35, lw + rim, rim * 0.7, y + 0.04, -1);
  addSeaStrip(g, foamMat, lcx, L.maxZ + rim * 0.35, lw + rim, rim * 0.7, y + 0.04, -1);
  addSeaStrip(g, foamMat, L.minX - rim * 0.35, lcz, rim * 0.7, ld, y + 0.04, -1);
  addSeaStrip(g, foamMat, L.maxX + rim * 0.35, lcz, rim * 0.7, ld, y + 0.04, -1);

  propsParent.add(g);
  return g;
}
