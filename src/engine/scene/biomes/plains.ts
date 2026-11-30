/** plains：地形 + 路 + 湖 + 花 + 蝶 + 植被 + 动物飞鸟 */
import { PORTALS } from '../../config/portals';
import type { BiomeScene, BuildContext } from '../BiomeScene';
import { buildButterflies } from '../plains/butterflies';
import { buildFlowers } from '../plains/flowers';
import { buildPlainsLakes } from '../plains/lakes';
import { buildPlainsMountains } from '../plains/mountains';
import { buildPlainsRoad } from '../plains/road';
import { buildPlainsVegetation } from '../plains/vegetation';
import { buildPortalMarkers } from '../shared/portalMarker';
import { respawnAnimals } from '../spawn/animals';
import { respawnBirds } from '../spawn/birds';
import { buildTerrainMesh } from '../terrain/buildTerrain';

export const plainsScene: BiomeScene = {
  id: 'plains',
  build(ctx: BuildContext) {
    const { world, state, group, renderer } = ctx;
    world.clearEntities();
    buildTerrainMesh('plains', group, renderer);
    buildPlainsRoad(world, group);
    buildPlainsLakes(world, group);
    buildFlowers(world, group);
    buildButterflies(world, group);
    buildPlainsVegetation(world, group);
    buildPlainsMountains(group);
    buildPortalMarkers(
      world,
      group,
      PORTALS.filter((p) => p.biome === 'plains'),
    );
    respawnAnimals(world, state);
    respawnBirds(world, state);
  },
  dispose() {
    /* mesh / 实体随 worldGroup 释放，clearEntities 在下次 build 前调用 */
  },
};
