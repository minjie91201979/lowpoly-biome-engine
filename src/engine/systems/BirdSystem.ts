import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class BirdSystem {
  readonly name = 'BirdSystem';

  update(dt: number, world: World, state: GameState, time: number): void {
    for (const b of world.birds) {
      b.angle += dt * b.speed * state.birdSpeed * (1 + Math.sin(time * 0.4 + b.phase) * 0.18);
      const r = b.radius * (1 + Math.sin(time * 0.27 + b.phase) * 0.09);
      const p = b.mesh.position;
      p.x = b.cx + Math.cos(b.angle) * r;
      p.z = b.cz + Math.sin(b.angle) * r;
      p.y = b.height + Math.sin(time * 0.9 + b.phase) * 2.3;
      b.mesh.rotation.y = -b.angle + Math.PI / 2;
      const flap = Math.sin(time * (7 + b.speed * 3) * state.birdSpeed + b.phase) * 0.65;
      for (const w of b.wings) w.pivot.rotation.z = w.side * flap;
    }
  }
}
