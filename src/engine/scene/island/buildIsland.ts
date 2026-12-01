/** 海盗海岛组装：优先 GLB 视觉；失败回退程序化；海洋 FX / 章鱼战斗仍走引擎 */
import { Group, type Object3D } from 'three';
import { ISLAND_HIDE_PROC_TERRAIN_WHEN_GLB } from '../../config/island-assets';
import {
  ISLAND_MAIN_SHAPE,
  ISLAND_SATS,
  ISLAND_SEA_Y,
  islandRiverClosest,
  ISLAND_RIVER,
  mainIslandSdf,
  satIslandSdf,
} from '../../config/island';
import { rand } from '../../core/math';
import type { World } from '../../world/World';
import { islandArchipelagoHeight } from '../terrain/height';
import { buildIslandCharacters } from './characters';
import { buildIslandCompass } from './compass';
import { loadIslandAssets } from './loadIslandAssets';
import { buildIslandMarine } from './marine';
import { buildIslandOcean } from './ocean';
import { preloadOctopusBoss } from './octopusBoss';
import { loadPalmPrefabs, snapPalmToGround, spawnPalm, type PalmPrefabs } from './palms';
import { buildIslandProps } from './props';

function placePalm(
  group: Group,
  prefabs: PalmPrefabs | null,
  x: number,
  z: number,
  preferCluster: boolean,
  variant: number,
  scale: number,
): boolean {
  const h = islandArchipelagoHeight(x, z);
  // 明显高于海面，且必须在主/副岛 SDF 内（排除大陆架浅滩）
  if (h < ISLAND_SEA_Y + 1.35) return false;
  const onMain = mainIslandSdf(x, z) < -0.05;
  const onSat = ISLAND_SATS.some((sat) => satIslandSdf(sat, x, z) < -0.18);
  if (!onMain && !onSat) return false;

  // 邻域也要露出水面，避免种在沙嘴/岬角外缘
  for (const [ox, oz] of [
    [1.6, 0],
    [-1.6, 0],
    [0, 1.6],
    [0, -1.6],
    [1.1, 1.1],
    [-1.1, -1.1],
  ] as const) {
    const nh = islandArchipelagoHeight(x + ox, z + oz);
    if (nh < ISLAND_SEA_Y + 0.95) return false;
  }

  const palm = spawnPalm(prefabs, preferCluster, variant);
  palm.scale.setScalar(scale);
  palm.rotation.y = rand(0, Math.PI * 2);
  // 先落到近似高度，再按缩放后的世界脚底精确贴地
  palm.position.set(x, h, z);
  snapPalmToGround(palm, h, 0.14);
  group.add(palm);
  return true;
}

/** 越靠近岛心（北侧主体）密度越高：岸边稀、内陆密、心部以丛植为主 */
function palmCenterDensity(x: number, z: number): number {
  const s = ISLAND_MAIN_SHAPE;
  const sdf = mainIslandSdf(x, z);
  // 0=近岸，1=深入内陆
  const inland = Math.min(1, Math.max(0, (-sdf - 0.08) / 0.5));
  const nx = (x - s.bodyCx) / s.bodyRx;
  const nz = (z - s.bodyCz) / s.bodyRz;
  const radial = 1 - Math.min(1, Math.sqrt(nx * nx + nz * nz));
  // 径向二次加重岛心
  return Math.min(1, inland * 0.4 + radial * radial * 0.75);
}

/** 沙滩单株 + 内陆椰树丛（岛心加密） */
function plantPalms(group: Group, prefabs: PalmPrefabs | null): void {
  const s = ISLAND_MAIN_SHAPE;
  let v = 0;

  // 岸边稀疏点缀
  let beachN = 0;
  for (let i = 0; i < 140 && beachN < 18; i++) {
    const x = s.cx + (Math.random() - 0.5) * s.rx * 1.75;
    const z = s.cz + (Math.random() - 0.5) * s.rz * 1.75;
    const sdf = mainIslandSdf(x, z);
    if (sdf > -0.1 || sdf < -0.22) continue;
    if (islandRiverClosest(x, z).dist < ISLAND_RIVER.waterHalf + 1.5) continue;
    const h = islandArchipelagoHeight(x, z);
    if (h < 1.7 || h > 7.5) continue;
    if (placePalm(group, prefabs, x, z, false, v++, 0.8 + Math.random() * 0.28)) beachN++;
  }

  // 内陆：接受率随岛心密度升高；心部优先丛植
  let inlandN = 0;
  for (let i = 0; i < 420 && inlandN < 72; i++) {
    const x = s.cx + (Math.random() - 0.5) * s.rx * 1.55;
    const z = s.cz + (Math.random() - 0.5) * s.rz * 1.55;
    const sdf = mainIslandSdf(x, z);
    if (sdf > -0.14) continue;
    if (islandRiverClosest(x, z).dist < ISLAND_RIVER.waterHalf + 1.2) continue;
    const h = islandArchipelagoHeight(x, z);
    if (h < 2.2 || h > 22) continue;

    const density = palmCenterDensity(x, z);
    // 近岸低接受、岛心高接受
    if (Math.random() > 0.12 + 0.88 * density) continue;

    const useCluster = density > 0.5 ? Math.random() < 0.75 + density * 0.2 : Math.random() < 0.35;
    if (
      placePalm(
        group,
        prefabs,
        x,
        z,
        useCluster,
        v++,
        useCluster ? 0.88 + Math.random() * 0.3 : 0.95 + Math.random() * 0.35,
      )
    ) {
      inlandN++;
    }
  }

  for (const sat of ISLAND_SATS) {
    let satN = 0;
    for (let i = 0; i < 28 && satN < 3; i++) {
      const x = sat.x + (Math.random() - 0.5) * (sat.rx ?? sat.r) * 0.85;
      const z = sat.z + (Math.random() - 0.5) * (sat.rz ?? sat.r) * 0.85;
      if (satIslandSdf(sat, x, z) > -0.35) continue;
      const h = islandArchipelagoHeight(x, z);
      if (h < 2.2) continue;
      if (placePalm(group, prefabs, x, z, false, v++, 0.65 + Math.random() * 0.25)) satN++;
    }
  }
}

function hideProceduralTerrain(group: Group): void {
  if (!ISLAND_HIDE_PROC_TERRAIN_WHEN_GLB) return;
  const terrain = group.getObjectByName('terrainMesh');
  if (terrain) terrain.visible = false;
}

/** 程序化回退路径 */
export function buildIslandProcedural(world: World, group: Group, dummy: Object3D): void {
  world.islandFx = { waves: [], marine: [], water: null, campfire: null, flag: null };
  buildIslandOcean(world, group);
  buildIslandCompass(group);
  plantPalms(group, null);
  buildIslandProps(world, group, dummy);
  buildIslandCharacters(world, group);
  buildIslandMarine(world, group);
}

/**
 * 优先挂装饰 GLB；椰树用 Blender 多变体；海洋 FX 始终程序化。
 */
export async function buildIsland(world: World, group: Group, dummy: Object3D): Promise<void> {
  world.islandFx = { waves: [], marine: [], water: null, campfire: null, flag: null };
  buildIslandOcean(world, group);
  buildIslandCompass(group);

  const [assets, palmPrefabs] = await Promise.all([
    loadIslandAssets(),
    loadPalmPrefabs(),
    preloadOctopusBoss(),
  ]);
  if (assets) {
    group.add(assets.root);
    if (assets.hasTerrain) hideProceduralTerrain(group);
  }

  const palms =
    palmPrefabs.singles.length > 0 || palmPrefabs.clusters.length > 0 ? palmPrefabs : null;
  plantPalms(group, palms);
  buildIslandProps(world, group, dummy);
  buildIslandCharacters(world, group);
  buildIslandMarine(world, group);
}
