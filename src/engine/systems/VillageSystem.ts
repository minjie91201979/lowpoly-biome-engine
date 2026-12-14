import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import { updateVillageAssembly } from '../scene/village/assembly';
import { updateFarmCrops } from '../scene/village/farm';
import { updateVillageFx } from '../scene/village/fx';
import { updateVillagers } from '../scene/village/npcs';
import { updateHorses } from '../scene/village/stable';

export class VillageSystem {
  readonly name = 'VillageSystem';

  update(dt: number, world: World, state: GameState, time: number): void {
    if (state.biome !== 'village') return;
    updateVillageAssembly(dt, world, state);
    updateFarmCrops(dt, time, world);
    updateHorses(dt, time, world);
    updateVillagers(dt, time, world, state);
    updateVillageFx(dt, time, world);
  }
}