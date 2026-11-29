import { Color, DirectionalLight, HemisphereLight } from 'three';
import { BIOMES } from '../config/biomes';
import { SKY_KEYS } from '../config/sky';
import { clamp, colorAt } from '../core/math';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class AtmosphereSystem {
  readonly name = 'AtmosphereSystem';

  initLights(world: World): void {
    world.hemi = new HemisphereLight(0xffffff, 0x53606a, 0.9);
    world.scene.add(world.hemi);
    world.sun = new DirectionalLight(0xffffff, 1.2);
    world.sun.castShadow = true;
    world.sun.shadow.mapSize.set(1024, 1024);
    world.sun.shadow.camera.left = -130;
    world.sun.shadow.camera.right = 130;
    world.sun.shadow.camera.top = 130;
    world.sun.shadow.camera.bottom = -130;
    world.sun.shadow.camera.near = 1;
    world.sun.shadow.camera.far = 420;
    world.sun.shadow.bias = -0.0008;
    world.scene.add(world.sun);
    world.scene.add(world.sun.target);
    world.setFog(0xbfe0ff, 0.006);
  }

  update(_dt: number, world: World, state: GameState): void {
    const sky = colorAt(SKY_KEYS, state.time);
    world.scene.background = sky;
    const fog = world.scene.fog;
    if (fog && 'color' in fog) {
      (fog as { color: Color; density: number }).color.copy(sky).lerp(new Color(BIOMES[state.biome].fogTint), 0.25);
      (fog as { density: number }).density =
        state.biome === 'rainforest' ? state.fog * 0.45 : state.fog;
    }

    const isRF = state.biome === 'rainforest';
    const isVillage = state.biome === 'village';
    const daylight = clamp(Math.sin(((state.time - 6) / 12) * Math.PI), 0, 1);
    const sunColor = colorAt(
      [
        { t: 0, c: 0x8fa8e8 },
        { t: 6, c: 0xff9a63 },
        { t: 9, c: 0xfff0cf },
        { t: 15, c: 0xfff6e0 },
        { t: 18.5, c: 0xff7442 },
        { t: 24, c: 0x8fa8e8 },
      ],
      state.time,
    );
    world.sun.color.copy(sunColor);
    world.sun.intensity = (0.12 + daylight * 1.55) * state.light * (isRF ? 0.7 : isVillage ? 0.72 : 1);
    world.hemi.intensity = (0.22 + daylight * 0.78) * state.light * (isRF ? 0.72 : isVillage ? 0.76 : 1);
    world.hemi.color.copy(sky).lerp(new Color(0xffffff), 0.45);
    const a = (state.time / 24) * Math.PI * 2;
    world.sun.position.set(Math.cos(a) * 120, 35 + daylight * 105, Math.sin(a) * 90);
    world.sun.target.position.set(0, 0, 0);
  }
}
