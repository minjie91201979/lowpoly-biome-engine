import type { Group, WebGLRenderer } from 'three';
import type { World } from '../world/World';
import type { GameState } from '../world/GameState';
import type { BiomeId } from '../types';

export interface BuildContext {
  world: World;
  state: GameState;
  renderer: WebGLRenderer;
  group: Group;
}

export interface BiomeScene {
  readonly id: BiomeId;
  /** 可同步或异步（island GLB 预加载） */
  build(ctx: BuildContext): void | Promise<void>;
  dispose(): void;
}
