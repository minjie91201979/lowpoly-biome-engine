/** island：海盗海岛群系（GLB 视觉优先，高度场仍程序化） */
import { PORTALS } from '../../config/portals';
import type { BiomeScene, BuildContext } from '../BiomeScene';
import { buildIsland } from '../island/buildIsland';
import { buildPortalMarkers } from '../shared/portalMarker';
import { respawnAnimals } from '../spawn/animals';
import { respawnBirds } from '../spawn/birds';
import { buildTerrainMesh } from '../terrain/buildTerrain';

export const islandScene: BiomeScene = {
  id: 'island',
  async build(ctx: BuildContext) {
    const { world, state, group, renderer } = ctx;
    world.clearEntities();
    // 高度代理网格（GLB 成功后会隐藏可见性）
    buildTerrainMesh('island', group, renderer);
    await buildIsland(world, group, world.dummy);
    buildPortalMarkers(
      world,
      group,
      PORTALS.filter((p) => p.biome === 'island'),
    );
    respawnAnimals(world, state);
    respawnBirds(world, state);
  },
  dispose() {},
};
