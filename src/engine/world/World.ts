/** 权威世界状态：场景图 + 物理表 + 实体表 + 玩家句柄 */
import {
  CubeCamera,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector2,
  WebGLCubeRenderTarget,
} from 'three';
import type { Collider, Platform } from '../types';
import type { BridgeRuntime } from '../scene/terrain/height';
import type { FootprintRuntime } from '../scene/ice/footprints';
import type { IceReflectState } from '../scene/ice/reflection';
import type { RfTree } from '../scene/vegetation/jungle';
import type { PortalFxRuntime } from '../scene/shared/portalMarker';
import type { IslandFxState } from '../scene/island/types';
import type { GatherNodeRuntime } from '../scene/shared/gatherNodes';
import type {
  FarmFxRuntime,
  FarmPlotRuntime,
  GraveRuntime,
  HorseRuntime,
  VillageAssemblyState,
  VillageFxState,
  VillagerRuntime,
} from '../scene/village/types';
import type { SkyDecorRuntime } from '../presentation/SkyDecor';
import type {
  AnimalEntity,
  BirdEntity,
  ButterflyEntity,
  FishEntity,
  LakeRuntime,
  PlayerRig,
  WaterSurface,
} from './entities';

export interface JumpState {
  vy: number;
  count: number;
  airborne: boolean;
  support: Platform | null;
}

export class World {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(58, 1, 0.1, 1400);
  readonly dummy = new Object3D();

  worldGroup: Group | null = null;
  player: Group | null = null;
  playerRig: PlayerRig | null = null;
  playerLegs: Object3D[] = [];
  playerSword: Group | null = null;
  playerAttacking = false;
  slashArc: Mesh | null = null;

  hemi!: HemisphereLight;
  sun!: DirectionalLight;
  skyDecor: SkyDecorRuntime | null = null;

  colliders: Collider[] = [];
  platforms: Platform[] = [];

  lakes: LakeRuntime[] = [];
  fishes: FishEntity[] = [];
  butterflies: ButterflyEntity[] = [];
  waterSurfaces: WaterSurface[] = [];
  animals: AnimalEntity[] = [];
  flockLeader: AnimalEntity | null = null;
  birds: BirdEntity[] = [];
  bridges: BridgeRuntime[] = [];
  rfTrees: RfTree[] = [];
  footprints: FootprintRuntime[] = [];
  iceReflect: IceReflectState | null = null;
  envCubeRT: WebGLCubeRenderTarget | null = null;
  envCubeCam: CubeCamera | null = null;
  waterMats: MeshStandardMaterial[] = [];
  flowTexs: Array<{ offset: { y: number } }> = [];
  volcanoFx: {
    ready: boolean;
    big: InstancedMesh | null;
    small: InstancedMesh | null;
    particles: Array<{
      idx: number;
      kind: 'big' | 'small';
      ang: number;
      spread: number;
      rise: number;
      dur: number;
      offset: number;
      spin: number;
      size: number;
    }>;
    flames: Array<{ mesh: Mesh; phase: number; base: number }>;
    light: PointLight | null;
    craterY: number;
  } | null = null;

  villageFx: VillageFxState = { fire: null, bell: null, bellSwing: 0, bellRing: 0, smoke: [] };
  villageAssembly: VillageAssemblyState = { phase: 'idle', timer: 0, line: 0, cooldown: 0 };
  farmPlots: FarmPlotRuntime[] = [];
  farmFx: FarmFxRuntime[] = [];
  horses: HorseRuntime[] = [];
  villagers: VillagerRuntime[] = [];
  graves: GraveRuntime[] = [];
  portals: PortalFxRuntime[] = [];
  gatherNodes: GatherNodeRuntime[] = [];
  /** 无缝大陆：物理边界（缺省用 WORLD_LIMIT） */
  bounds = { minX: -190, maxX: 190, minZ: -190, maxZ: 190 };
  overworldActive = false;
  plainsLod: 'unloaded' | 'shell' | 'full' = 'unloaded';
  islandFx: IslandFxState = {
    waves: [],
    marine: [],
    water: null,
    campfire: null,
    flag: null,
  };

  yaw = 0;
  pitch = 0;
  walkPhase = 0;
  playerVel = new Vector2();
  jump: JumpState = { vy: 0, count: 0, airborne: false, support: null };

  fps = 0;
  monsterCount = 0;
  frameCount = 0;

  heightAt: (x: number, z: number) => number = () => 0;
  surfaceHeightAt: (x: number, z: number) => number = (x, z) => this.heightAt(x, z);

  resetPhysics(): void {
    this.colliders = [];
    this.platforms = [];
    this.jump = { vy: 0, count: 0, airborne: false, support: null };
    this.playerVel.set(0, 0);
  }

  clearEntities(): void {
    this.lakes = [];
    this.fishes = [];
    this.butterflies = [];
    this.waterSurfaces = [];
    this.animals = [];
    this.flockLeader = null;
    this.birds = [];
    this.bridges = [];
    this.rfTrees = [];
    for (const f of this.footprints) {
      this.scene.remove(f.mesh);
      const mat = f.mesh.material;
      if (mat && !Array.isArray(mat)) mat.dispose();
    }
    this.footprints = [];
    if (this.iceReflect) this.iceReflect.surfaces = [];
    this.waterMats = [];
    this.flowTexs = [];
    this.volcanoFx = null;
    this.villageFx = { fire: null, bell: null, bellSwing: 0, bellRing: 0, smoke: [] };
    this.villageAssembly = { phase: 'idle', timer: 0, line: 0, cooldown: 0 };
    this.farmPlots = [];
    this.farmFx = [];
    this.horses = [];
    this.villagers = [];
    this.graves = [];
    this.portals = [];
    this.gatherNodes = [];
    this.plainsLod = 'unloaded';
    this.islandFx = {
      waves: [],
      marine: [],
      water: null,
      campfire: null,
      flag: null,
    };
  }

  addCollider(x: number, z: number, r: number, top?: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(z) || r <= 0) return;
    this.colliders.push({
      x,
      z,
      r,
      top: Number.isFinite(top) ? (top as number) : -Infinity,
    });
  }

  addPlatform(x: number, z: number, r: number, top: number): void {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(top) || r <= 0) return;
    this.platforms.push({ x, z, r, top });
  }

  setFog(color: number, density: number): void {
    this.scene.fog = new FogExp2(color, density);
  }

  clearWorldGroup(): void {
    if (this.worldGroup) {
      this.scene.remove(this.worldGroup);
      this.worldGroup = null;
    }
  }

  attachWorldGroup(group: Group): void {
    this.clearWorldGroup();
    this.worldGroup = group;
    this.scene.add(group);
  }
}
