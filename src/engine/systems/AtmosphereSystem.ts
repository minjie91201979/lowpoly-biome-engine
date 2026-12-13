import { Color, DirectionalLight, HemisphereLight } from 'three';
import { BIOMES } from '../config/biomes';
import { MOON_LIGHT, SKY_KEYS } from '../config/sky';
import { clamp, colorAt, smoothstep } from '../core/math';
import { buildSkyDecor, disposeSkyDecor, updateSkyDecor } from '../presentation/SkyDecor';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

function nightAmount(time: number): number {
  if (time >= 20.2 || time < 5.2) return 1;
  if (time < 7.2) return 1 - smoothstep(5.2, 7.2, time);
  if (time < 18.4) return 0;
  return smoothstep(18.4, 20.2, time);
}

export class AtmosphereSystem {
  readonly name = 'AtmosphereSystem';
  private readonly fogTint = new Color();
  private readonly hemiMix = new Color(0xffffff);
  private readonly texBg = new Color(MOON_LIGHT.bg);
  private readonly moonDir = new Color(MOON_LIGHT.dirColor);
  private readonly moonHemi = new Color(MOON_LIGHT.hemiSky);
  private readonly moonGround = new Color(MOON_LIGHT.hemiGround);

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
    buildSkyDecor(world);
  }

  dispose(world: World): void {
    disposeSkyDecor(world);
  }

  update(dt: number, world: World, state: GameState): void {
    const sky = colorAt(SKY_KEYS, state.time);
    const night = nightAmount(state.time);
    // 整图天空模式下背景用月光蓝，避免纯黑
    const useTexSky = state.skyMode === 'textured' && !!world.skyDecor?.readyTextured;
    if (useTexSky) {
      this.texBg.set(MOON_LIGHT.bg).lerp(sky, (1 - night) * 0.55);
      world.scene.background = this.texBg;
    } else {
      world.scene.background = sky;
    }
    const fog = world.scene.fog;
    if (fog && 'color' in fog) {
      this.fogTint.set(BIOMES[state.biome].fogTint);
      (fog as { color: Color; density: number }).color.copy(sky).lerp(this.fogTint, 0.25);
      // 夜间雾偏冷、略深，贴近星空而不洗亮
      if (night > 0.01) {
        (fog as { color: Color }).color.lerp(this.moonGround, night * 0.4);
      }
      // 无缝大陆拉远视距后，雾略淡，避免刚加载的远景块被雾吃掉
      const fogMul = state.biome === 'rainforest' ? 0.45 : world.overworldActive ? 0.52 : 1;
      (fog as { density: number }).density = state.fog * fogMul;
    }

    const isRF = state.biome === 'rainforest';
    const isVillage = state.biome === 'village';
    const biomeMul = isRF ? 0.7 : isVillage ? 0.72 : 1;
    const hemiMul = isRF ? 0.72 : isVillage ? 0.76 : 1;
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

    // 日光减弱后叠弱月光，避免夜景过亮洗白
    const sunI = (0.12 + daylight * 1.55) * (1 - night * 0.95);
    const moonI = night * MOON_LIGHT.dirIntensity;
    world.sun.intensity = (sunI + moonI) * state.light * biomeMul;
    world.sun.color.copy(sunColor).lerp(this.moonDir, night);

    const a = (state.time / 24) * Math.PI * 2;
    if (night > 0.45) {
      const ma = a + Math.PI;
      const moonElev = clamp(Math.sin(((state.time - 6) / 12) * Math.PI + Math.PI), 0, 1);
      world.sun.position.set(Math.cos(ma) * 120, 35 + moonElev * 105, Math.sin(ma) * 90);
    } else {
      world.sun.position.set(Math.cos(a) * 120, 35 + daylight * 105, Math.sin(a) * 90);
    }
    world.sun.target.position.set(0, 0, 0);

    // 半球光：夜间只加弱冷光，贴合星空明度
    const hemiDay = 0.22 + daylight * 0.78;
    const hemiBase = hemiDay * (1 - night * 0.72) + night * MOON_LIGHT.hemiFloor;
    world.hemi.intensity = hemiBase * state.light * hemiMul;
    world.hemi.color.copy(sky).lerp(this.hemiMix, 0.35 * (1 - night)).lerp(this.moonHemi, night * 0.55);
    world.hemi.groundColor.set(0x53606a).lerp(this.moonGround, night);

    updateSkyDecor(dt, world, state);
  }
}
