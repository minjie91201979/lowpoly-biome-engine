import { BIOMES } from '../../config/biomes';
import { pick, rand } from '../../core/math';
import { makeBird } from '../../presentation/BirdView';
import type { GameState } from '../../world/GameState';
import type { World } from '../../world/World';

export function respawnBirds(world: World, state: GameState): void {
  const group = world.worldGroup;
  if (!group) return;

  for (const b of world.birds) group.remove(b.mesh);
  world.birds = [];

  const colors = BIOMES[state.biome].birds;
  for (let i = 0; i < state.birdCount; i++) {
    const mesh = makeBird(pick(colors));
    group.add(mesh);
    const wings = mesh.userData.wings as Array<{ pivot: typeof mesh; side: number }>;
    world.birds.push({
      mesh,
      cx: rand(-110, 110),
      cz: rand(-110, 110),
      radius: rand(14, 42),
      angle: rand(0, 6.28),
      height: rand(14, 34),
      speed: rand(0.55, 1.15),
      phase: rand(0, 6.28),
      wings,
    });
  }
}
