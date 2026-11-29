/** 新手村 v14：台地 + 建筑群 + 动态农田 / 马匹 / 村民 */
import type { BiomeScene, BuildContext } from '../BiomeScene';
import { respawnAnimals } from '../spawn/animals';
import { respawnBirds } from '../spawn/birds';
import { buildTerrainMesh } from '../terrain/buildTerrain';
import { buildBiomeVegetation } from '../vegetation/buildVegetation';
import { buildVillage } from '../village/buildVillage';

export const villageScene: BiomeScene = {
  id: 'village',
  build(ctx: BuildContext) {
    const { world, state, group, renderer } = ctx;
    world.clearEntities();
    buildTerrainMesh('village', group, renderer);
    buildBiomeVegetation('village', world, group);
    buildVillage(world, group, world.dummy);
    respawnAnimals(world, state);
    respawnBirds(world, state);
  },
  dispose() {
    /* mesh / 实体随 worldGroup 释放 */
  },
};