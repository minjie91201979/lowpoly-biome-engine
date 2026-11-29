import {
  PCFSoftShadowMap,
  SRGBColorSpace,
  WebGLRenderer,
} from 'three';
import { disposeIceReflect, updateIceReflection } from '../scene/ice/reflection';
import type { BiomeId } from '../types';
import type { World } from '../world/World';
import { disposeEnvCube, updateEnvCube } from './EnvCube';

export class RendererHost {
  readonly renderer: WebGLRenderer;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
  }

  resize(world: World): void {
    world.camera.aspect = innerWidth / innerHeight;
    world.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

  render(world: World, biome: BiomeId): void {
    if (biome === 'plains' && world.envCubeCam) {
      updateEnvCube(world, this.renderer);
    }
    updateIceReflection(world, this.renderer, biome);
    this.renderer.render(world.scene, world.camera);
  }

  dispose(world?: World): void {
    if (world) {
      disposeIceReflect(world);
      disposeEnvCube(world);
    }
    this.renderer.dispose();
  }
}
