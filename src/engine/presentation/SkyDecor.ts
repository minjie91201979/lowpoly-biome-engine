/**
 * 天空装饰双轨：
 * - procedural：旧版低面云球 + Points 星（保留）
 * - textured：日/夜各一张「整天空」穹顶贴图（云与星已烘进图内，无单独云片）
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
  type Texture,
} from 'three';
import { SKY_FX, type SkyDecorMode } from '../config/sky';
import { clamp, hash2, lerp, smoothstep } from '../core/math';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import { loadSkyTextures } from './skyTextures';

interface CloudRuntime {
  mesh: Group;
  az: number;
  elev: number;
  spin: number;
  speed: number;
}

export interface SkyDecorRuntime {
  root: Group;
  procedural: Group;
  textured: Group;
  celestial: Group;
  /** —— procedural —— */
  stars: Points;
  starMat: PointsMaterial;
  clouds: CloudRuntime[];
  cloudMats: MeshBasicMaterial[];
  /** —— textured：整天空穹顶 —— */
  dayDome: Mesh | null;
  dayDomeMat: MeshBasicMaterial | null;
  nightDome: Mesh | null;
  nightDomeMat: MeshBasicMaterial | null;
  textures: { day: Texture; night: Texture } | null;
  readyTextured: boolean;
  /** 太阳 / 月亮（昼夜交替） */
  sun: Mesh;
  sunGlow: Mesh;
  sunMat: MeshBasicMaterial;
  sunGlowMat: MeshBasicMaterial;
  moon: Mesh;
  moonGlow: Mesh;
  moonMat: MeshBasicMaterial;
  moonGlowMat: MeshBasicMaterial;
  tmpColor: Color;
}

const starGeoShared = /* @__PURE__ */ (() => {
  const geo = new BufferGeometry();
  const n = SKY_FX.starCount;
  const pos = new Float32Array(n * 3);
  const R = SKY_FX.radius;
  for (let i = 0; i < n; i++) {
    const u = hash2(i * 3, 11);
    const v = hash2(i * 7, 29);
    const az = u * Math.PI * 2;
    const elev = lerp(-0.08, 1.05, Math.pow(v, 0.65)) * (Math.PI * 0.5);
    const ce = Math.cos(elev);
    pos[i * 3] = Math.cos(az) * ce * R;
    pos[i * 3 + 1] = Math.sin(elev) * R;
    pos[i * 3 + 2] = Math.sin(az) * ce * R;
  }
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  return geo;
})();

const puffGeo = /* @__PURE__ */ new SphereGeometry(1, 7, 5);
const domeGeo = /* @__PURE__ */ new SphereGeometry(SKY_FX.radius * 0.98, 96, 48);
const sunBodyGeo = /* @__PURE__ */ new SphereGeometry(1, 16, 12);
const moonBodyGeo = /* @__PURE__ */ new SphereGeometry(1, 12, 10);
const glowDiscGeo = /* @__PURE__ */ new CircleGeometry(1, 24);

function nightAmount(time: number): number {
  if (time >= 20.2 || time < 5.2) return 1;
  if (time < 7.2) return 1 - smoothstep(5.2, 7.2, time);
  if (time < 18.4) return 0;
  return smoothstep(18.4, 20.2, time);
}

function cloudAmount(time: number): number {
  if (time >= 7.5 && time <= 17.2) return 1;
  if (time > 6.0 && time < 7.5) return smoothstep(6.0, 7.5, time);
  if (time > 17.2 && time < 19.2) return 1 - smoothstep(17.2, 19.2, time);
  return 0;
}

function makeCloudPuff(mats: MeshBasicMaterial[], seed: number): Group {
  const g = new Group();
  const parts = 4 + Math.floor(hash2(seed, 3) * 3);
  for (let i = 0; i < parts; i++) {
    const mat = mats[i % mats.length]!;
    const m = new Mesh(puffGeo, mat);
    const s = 6 + hash2(seed, i + 4) * 11;
    m.scale.set(s * (0.85 + hash2(seed, i + 20) * 0.5), s * 0.45, s * (0.8 + hash2(seed, i + 40) * 0.55));
    m.position.set(
      (hash2(seed, i + 60) - 0.5) * 18,
      (hash2(seed, i + 80) - 0.5) * 4,
      (hash2(seed, i + 100) - 0.5) * 14,
    );
    g.add(m);
  }
  return g;
}

function buildProceduralLayer(parent: Group): Pick<
  SkyDecorRuntime,
  'stars' | 'starMat' | 'clouds' | 'cloudMats'
> {
  const starMat = new PointsMaterial({
    color: 0xe8f0ff,
    size: SKY_FX.starSize,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  const stars = new Points(starGeoShared, starMat);
  stars.frustumCulled = false;
  parent.add(stars);

  const cloudMats = [
    new MeshBasicMaterial({
      color: 0xf4f7fb,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    }),
    new MeshBasicMaterial({
      color: 0xe4ebf4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    }),
    new MeshBasicMaterial({
      color: 0xd5dee8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    }),
  ];

  const clouds: CloudRuntime[] = [];
  const cloudRoot = new Group();
  parent.add(cloudRoot);
  for (let i = 0; i < SKY_FX.cloudCount; i++) {
    const mesh = makeCloudPuff(cloudMats, i * 17 + 3);
    const elev = lerp(0.12, 0.42, hash2(i, 1));
    const az = hash2(i, 2) * Math.PI * 2;
    const R = SKY_FX.radius * 0.78;
    const ce = Math.cos(elev * Math.PI * 0.5);
    mesh.position.set(Math.cos(az) * ce * R, Math.sin(elev * Math.PI * 0.5) * R * 0.92, Math.sin(az) * ce * R);
    mesh.lookAt(0, 0, 0);
    cloudRoot.add(mesh);
    clouds.push({
      mesh,
      az,
      elev,
      spin: hash2(i, 5) * Math.PI * 2,
      speed: SKY_FX.cloudDrift * (0.55 + hash2(i, 6) * 0.9),
    });
  }

  return { stars, starMat, clouds, cloudMats };
}

function makeSkyDome(map: Texture, name: string): { mesh: Mesh; mat: MeshBasicMaterial } {
  const mat = new MeshBasicMaterial({
    map,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    side: DoubleSide,
  });
  const mesh = new Mesh(domeGeo, mat);
  mesh.name = name;
  mesh.scale.set(-1, 1, 1); // 贴图朝内
  mesh.frustumCulled = false;
  mesh.renderOrder = -20;
  return { mesh, mat };
}

function buildTexturedLayer(
  parent: Group,
  dayMap: Texture,
  nightMap: Texture,
): Pick<SkyDecorRuntime, 'dayDome' | 'dayDomeMat' | 'nightDome' | 'nightDomeMat'> {
  const day = makeSkyDome(dayMap, 'skyDayDome');
  const night = makeSkyDome(nightMap, 'skyNightDome');
  parent.add(day.mesh);
  parent.add(night.mesh);
  return {
    dayDome: day.mesh,
    dayDomeMat: day.mat,
    nightDome: night.mesh,
    nightDomeMat: night.mat,
  };
}

function buildCelestialLayer(parent: Group): Pick<
  SkyDecorRuntime,
  'sun' | 'sunGlow' | 'sunMat' | 'sunGlowMat' | 'moon' | 'moonGlow' | 'moonMat' | 'moonGlowMat'
> {
  const sunMat = new MeshBasicMaterial({
    color: 0xfff0a8,
    fog: false,
    depthWrite: false,
    transparent: true,
    opacity: 1,
  });
  const sunGlowMat = new MeshBasicMaterial({
    color: 0xffc978,
    fog: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.45,
    blending: AdditiveBlending,
    side: DoubleSide,
  });
  const sun = new Mesh(sunBodyGeo, sunMat);
  sun.scale.setScalar(SKY_FX.sunSize);
  sun.renderOrder = -5;
  const sunGlow = new Mesh(glowDiscGeo, sunGlowMat);
  sunGlow.scale.setScalar(SKY_FX.sunGlowSize);
  sunGlow.renderOrder = -6;

  const moonMat = new MeshBasicMaterial({
    color: 0xe8eef8,
    fog: false,
    depthWrite: false,
    transparent: true,
    opacity: 1,
  });
  const moonGlowMat = new MeshBasicMaterial({
    color: 0xb8c8e8,
    fog: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.35,
    blending: AdditiveBlending,
    side: DoubleSide,
  });
  const moon = new Mesh(moonBodyGeo, moonMat);
  moon.scale.setScalar(SKY_FX.moonSize);
  moon.renderOrder = -5;
  // 简单月相缺口（暗侧球）
  const moonShade = new Mesh(
    moonBodyGeo,
    new MeshBasicMaterial({
      color: 0x1a2238,
      fog: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.55,
    }),
  );
  moonShade.scale.setScalar(0.98);
  moonShade.position.x = 0.35;
  moon.add(moonShade);

  const moonGlow = new Mesh(glowDiscGeo, moonGlowMat);
  moonGlow.scale.setScalar(SKY_FX.moonGlowSize);
  moonGlow.renderOrder = -6;

  parent.add(sunGlow);
  parent.add(sun);
  parent.add(moonGlow);
  parent.add(moon);

  return { sun, sunGlow, sunMat, sunGlowMat, moon, moonGlow, moonMat, moonGlowMat };
}

function applyModeVisibility(sky: SkyDecorRuntime, mode: SkyDecorMode): void {
  const useTex = mode === 'textured' && sky.readyTextured;
  sky.textured.visible = useTex;
  sky.procedural.visible = !useTex;
}

function celestialDir(time: number, phaseOffset: number): { x: number; y: number; z: number } {
  const a = (time / 24) * Math.PI * 2 + phaseOffset;
  const daylight = clamp(Math.sin(((time - 6) / 12) * Math.PI + phaseOffset), 0, 1);
  const x = Math.cos(a) * 120;
  const y = 35 + daylight * 105;
  const z = Math.sin(a) * 90;
  const len = Math.max(0.001, Math.sqrt(x * x + y * y + z * z));
  const R = SKY_FX.celestialRadius;
  return { x: (x / len) * R, y: (y / len) * R, z: (z / len) * R };
}

export function buildSkyDecor(world: World): void {
  disposeSkyDecor(world);

  const root = new Group();
  root.name = 'skyDecor';
  root.renderOrder = -10;

  const procedural = new Group();
  procedural.name = 'skyProcedural';
  const textured = new Group();
  textured.name = 'skyTextured';
  textured.visible = false;
  const celestial = new Group();
  celestial.name = 'skyCelestial';
  root.add(procedural);
  root.add(textured);
  root.add(celestial);

  const proc = buildProceduralLayer(procedural);
  const bodies = buildCelestialLayer(celestial);

  world.scene.add(root);
  world.skyDecor = {
    root,
    procedural,
    textured,
    celestial,
    ...proc,
    ...bodies,
    dayDome: null,
    dayDomeMat: null,
    nightDome: null,
    nightDomeMat: null,
    textures: null,
    readyTextured: false,
    tmpColor: new Color(),
  };

  void loadSkyTextures(
    SKY_FX.dayMapUrl,
    SKY_FX.nightMapUrl,
    SKY_FX.dayMapFallbackUrl,
    SKY_FX.nightMapFallbackUrl,
  ).then((maps) => {
    const sky = world.skyDecor;
    if (!sky || sky.root !== root) {
      maps.day.dispose();
      maps.night.dispose();
      return;
    }
    const tex = buildTexturedLayer(textured, maps.day, maps.night);
    sky.dayDome = tex.dayDome;
    sky.dayDomeMat = tex.dayDomeMat;
    sky.nightDome = tex.nightDome;
    sky.nightDomeMat = tex.nightDomeMat;
    sky.textures = { day: maps.day, night: maps.night };
    sky.readyTextured = true;
    applyModeVisibility(sky, SKY_FX.defaultMode);
  });
}

export function updateSkyDecor(dt: number, world: World, state: GameState): void {
  const sky = world.skyDecor;
  if (!sky) return;

  sky.root.position.copy(world.camera.position);
  applyModeVisibility(sky, state.skyMode);

  const night = nightAmount(state.time);
  const dayVis = 1 - night;
  const cloudsOn = cloudAmount(state.time);
  const twinkle = 0.82 + 0.18 * Math.sin(state.time * 1.7 + world.frameCount * 0.02);

  // —— 太阳 / 月亮：对向轨道，昼夜交替淡入 ——
  const sunPos = celestialDir(state.time, 0);
  const moonPos = celestialDir(state.time, Math.PI);
  sky.sun.position.set(sunPos.x, sunPos.y, sunPos.z);
  sky.sunGlow.position.copy(sky.sun.position);
  sky.moon.position.set(moonPos.x, moonPos.y, moonPos.z);
  sky.moonGlow.position.copy(sky.moon.position);
  sky.sunGlow.lookAt(0, 0, 0);
  sky.moonGlow.lookAt(0, 0, 0);

  const sunAbove = sunPos.y > -40 ? clamp((sunPos.y + 40) / 80, 0, 1) : 0;
  const moonAbove = moonPos.y > -40 ? clamp((moonPos.y + 40) / 80, 0, 1) : 0;
  const sunOp = dayVis * sunAbove;
  const moonOp = night * moonAbove;
  sky.sunMat.opacity = sunOp;
  sky.sunGlowMat.opacity = sunOp * 0.5;
  sky.moonMat.opacity = moonOp;
  sky.moonGlowMat.opacity = moonOp * 0.4;
  sky.sun.visible = sunOp > 0.02;
  sky.sunGlow.visible = sunOp > 0.02;
  sky.moon.visible = moonOp > 0.02;
  sky.moonGlow.visible = moonOp > 0.02;

  // 日出日落暖色
  const warm =
    clamp((state.time - 16.5) / 2.2, 0, 1) * (1 - clamp((state.time - 18.8) / 1.4, 0, 1)) +
    clamp((7.2 - state.time) / 1.8, 0, 1) * clamp((state.time - 5.2) / 1.5, 0, 1);
  sky.sunMat.color.setRGB(lerp(1, 1, warm), lerp(0.94, 0.55, warm), lerp(0.66, 0.28, warm));
  sky.sunGlowMat.color.setRGB(lerp(1, 1, warm), lerp(0.78, 0.42, warm), lerp(0.47, 0.18, warm));

  // —— procedural ——
  sky.starMat.opacity = night * twinkle;
  sky.stars.visible = sky.procedural.visible && night > 0.02;

  const cloudOp = cloudsOn * 0.72;
  for (const mat of sky.cloudMats) mat.opacity = cloudOp;
  const showProcClouds = sky.procedural.visible && cloudsOn > 0.02;
  for (const c of sky.clouds) {
    c.mesh.visible = showProcClouds;
    if (!showProcClouds) continue;
    c.az += c.speed * dt;
    c.spin += dt * 0.05;
    const elev = c.elev;
    const R = SKY_FX.radius * 0.78;
    const ce = Math.cos(elev * Math.PI * 0.5);
    c.mesh.position.set(
      Math.cos(c.az) * ce * R,
      Math.sin(elev * Math.PI * 0.5) * R * 0.92,
      Math.sin(c.az) * ce * R,
    );
    c.mesh.rotation.y = c.spin;
  }
  if (showProcClouds) {
    const cloudWarm = clamp((state.time - 16.5) / 2.2, 0, 1) * (1 - clamp((state.time - 18.8) / 1.4, 0, 1));
    sky.cloudMats[0]!.color.setRGB(lerp(0.96, 1, cloudWarm), lerp(0.97, 0.78, cloudWarm), lerp(0.98, 0.62, cloudWarm));
    sky.cloudMats[1]!.color.setRGB(lerp(0.89, 0.95, cloudWarm), lerp(0.92, 0.7, cloudWarm), lerp(0.96, 0.55, cloudWarm));
  }

  // —— textured：日/夜整图穹顶交叉淡入 ——
  if (sky.readyTextured && sky.dayDomeMat && sky.nightDomeMat) {
    const showTex = sky.textured.visible;
    const dayOp = showTex ? dayVis : 0;
    const nightOp = showTex ? night : 0;
    sky.dayDomeMat.opacity = dayOp;
    sky.nightDomeMat.opacity = nightOp * (0.92 + 0.08 * twinkle);
    if (sky.dayDome) sky.dayDome.visible = showTex && dayOp > 0.01;
    if (sky.nightDome) sky.nightDome.visible = showTex && nightOp > 0.01;

    if (showTex && sky.dayDome && sky.nightDome) {
      const spin = dt * 0.0035;
      sky.dayDome.rotation.y += spin;
      sky.nightDome.rotation.y += spin;
    }
  }
}

export function disposeSkyDecor(world: World): void {
  const sky = world.skyDecor;
  if (!sky) return;
  world.scene.remove(sky.root);
  for (const mat of sky.cloudMats) mat.dispose();
  sky.starMat.dispose();
  sky.dayDomeMat?.dispose();
  sky.nightDomeMat?.dispose();
  sky.textures?.day.dispose();
  sky.textures?.night.dispose();
  sky.sunMat.dispose();
  sky.sunGlowMat.dispose();
  sky.moonMat.dispose();
  sky.moonGlowMat.dispose();
  sky.moon.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh !== sky.moon && mesh.isMesh) {
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    }
  });
  world.skyDecor = null;
}
