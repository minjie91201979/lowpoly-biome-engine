/** 玩家周围 CubeCamera：给平原湖面等提供动态 envMap */
import { CubeCamera, WebGLCubeRenderTarget, type WebGLRenderer } from 'three';
import type { World } from '../world/World';

export function ensureEnvCube(world: World): void {
  if (world.envCubeCam && world.envCubeRT) return;
  world.envCubeRT = new WebGLCubeRenderTarget(128);
  world.envCubeCam = new CubeCamera(0.5, 600, world.envCubeRT);
  world.scene.add(world.envCubeCam);
}

export function updateEnvCube(world: World, renderer: WebGLRenderer): void {
  if (!world.envCubeCam || !world.envCubeRT || !world.player) return;
  if (world.frameCount % 8 !== 0) return;
  const surfaces = world.waterSurfaces;
  for (const m of surfaces) m.visible = false;
  world.envCubeCam.position.copy(world.player.position);
  world.envCubeCam.update(renderer, world.scene);
  for (const m of surfaces) m.visible = true;
}

export function disposeEnvCube(world: World): void {
  if (world.envCubeCam) {
    world.scene.remove(world.envCubeCam);
    world.envCubeCam = null;
  }
  if (world.envCubeRT) {
    world.envCubeRT.dispose();
    world.envCubeRT = null;
  }
}
