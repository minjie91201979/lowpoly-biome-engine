import { BIOMES } from '../../config/biomes';
import { pick, rand } from '../../core/math';
import { makeBird, makeSeagull } from '../../presentation/BirdView';
import type { GameState } from '../../world/GameState';
import type { World } from '../../world/World';

export function respawnBirds(world: World, state: GameState): void {
  const group = world.worldGroup;
  if (!group) return;

  for (const b of world.birds) group.remove(b.mesh);
  world.birds = [];

  const colors = BIOMES[state.biome].birds;
  const island = state.biome === 'island';
  const count = island ? Math.max(state.birdCount, 14) : state.birdCount;
  for (let i = 0; i < count; i++) {
    const mesh = island ? makeSeagull() : makeBird(pick(colors));
    group.add(mesh);
    const wings = mesh.userData.wings as Array<{ pivot: typeof mesh; side: number }>;
    const cx = island ? rand(-90, 90) : rand(-110, 110);
    const cz = island ? rand(-100, 60) : rand(-110, 110);
    const radius = island ? rand(18, 55) : rand(14, 42);
    const angle = rand(0, 6.28);
    const height = island ? rand(12, 38) : rand(14, 34);
    mesh.position.set(cx + Math.cos(angle) * radius, height, cz + Math.sin(angle) * radius);
    mesh.rotation.y = -angle;
    if (island) mesh.scale.setScalar(0.85 + Math.random() * 0.35);
    world.birds.push({
      mesh,
      cx,
      cz,
      radius,
      angle,
      height,
      speed: island ? rand(0.7, 1.35) : rand(0.55, 1.15),
      phase: rand(0, 6.28),
      wings,
    });
  }
}
