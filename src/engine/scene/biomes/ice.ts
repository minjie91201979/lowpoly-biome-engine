import { PORTALS } from '../../config/portals';
import type { BiomeScene, BuildContext } from '../BiomeScene';
import { buildIceLakes } from '../ice/reflection';
import { buildPortalMarkers } from '../shared/portalMarker';
import { respawnAnimals } from '../spawn/animals';
import { respawnBirds } from '../spawn/birds';
import { buildTerrainMesh } from '../terrain/buildTerrain';
import { buildBiomeVegetation } from '../vegetation/buildVegetation';

export const iceScene: BiomeScene = {
  id: 'ice',
  build(ctx: BuildContext) {
    const { world, state, group, renderer } = ctx;
    world.clearEntities();
    buildTerrainMesh('ice', group, renderer);
    buildIceLakes(world, group);
    buildBiomeVegetation('ice', world, group);
    buildPortalMarkers(
      world,
      group,
      PORTALS.filter((p) => p.biome === 'ice'),
    );
    respawnAnimals(world, state);
    respawnBirds(world, state);
  },
  dispose() {},
};
