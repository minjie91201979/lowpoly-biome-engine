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
    const cx = rand(-110, 110);
    const cz = rand(-110, 110);
    const radius = rand(14, 42);
    const angle = rand(0, 6.28);
    const height = rand(14, 34);
    mesh.position.set(cx + Math.cos(angle) * radius, height, cz + Math.sin(angle) * radius);
    mesh.rotation.y = -angle;
    world.birds.push({
      mesh,
      cx,
      cz,
      radius,
      angle,
      height,
      speed: rand(0.55, 1.15),
      phase: rand(0, 6.28),
      wings,
    });
  }
}
