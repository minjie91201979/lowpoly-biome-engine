import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import { updateFarmCrops } from '../scene/village/farm';
import { updateVillageFx } from '../scene/village/fx';
import { updateVillagers } from '../scene/village/npcs';
import { updateHorses } from '../scene/village/stable';

export class VillageSystem {
  readonly name = 'VillageSystem';

  update(dt: number, world: World, state: GameState, time: number): void {
    if (state.biome !== 'village') return;
    updateFarmCrops(dt, time, world);
    updateHorses(dt, time, world);
    updateVillagers(dt, time, world);
    updateVillageFx(dt, time, world);
  }
}