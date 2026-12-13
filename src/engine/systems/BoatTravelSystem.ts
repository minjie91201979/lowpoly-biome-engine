/** 村港 ↔ 海岛：驶离 → 切场景 → 靠岸下船（双向） */
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import { BOAT_VOYAGE } from '../config/boat-voyage';
import { HARBOR } from '../config/overworld';
import { PHYS } from '../config/physics';
import { lerp, smoothstep } from '../core/math';
import type { Input } from '../input/Input';
import type { GameFacade } from '../GameFacade';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import type { InteractSystem } from './InteractSystem';

const HINT_TO_ISLAND = '按 F 开船';
const DETAIL_TO_ISLAND = '扬帆前往海盗海岛';
const HINT_TO_VILLAGE = '按 F 回村';
const DETAIL_TO_VILLAGE = '扬帆返回新手村码头';

type Phase = 'idle' | 'depart' | 'crossing' | 'arrive';
type Dir = 'toIsland' | 'toVillage';

function mat(c: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: c, flatShading: true, roughness: 1 });
}

function buildFerryShip(name = 'voyageFerry'): Group {
  const ship = new Group();
  ship.name = name;
  const wood = mat(0x6b4a2e);
  const woodDark = mat(0x4a321c);
  const sail = mat(0xe8e4d8);
  const hull = new Mesh(new BoxGeometry(22, 4.2, 7.2), wood);
  hull.position.y = 1.6;
  ship.add(hull);
  const bow = new Mesh(new BoxGeometry(4.5, 3.6, 6.2), wood);
  bow.position.set(12.2, 1.5, 0);
  ship.add(bow);
  const deck = new Mesh(new BoxGeometry(20, 0.4, 6.6), woodDark);
  deck.position.set(0, 3.5, 0);
  ship.add(deck);
  const cabin = new Mesh(new BoxGeometry(5.5, 2.8, 5.2), wood);
  cabin.position.set(-5.5, 4.8, 0);
  ship.add(cabin);
  const mast = new Mesh(new CylinderGeometry(0.28, 0.34, 16, 6), woodDark);
  mast.position.set(2, 11, 0);
  ship.add(mast);
  const boom = new Mesh(new CylinderGeometry(0.14, 0.14, 10, 5), woodDark);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(2, 9.2, 0);
  ship.add(boom);
  const sailMesh = new Mesh(new BoxGeometry(0.14, 9, 6.5), sail);
  sailMesh.position.set(2, 9.5, 0);
  ship.add(sailMesh);
  return ship;
}

export class BoatTravelSystem {
  readonly name = 'BoatTravelSystem';
  private facade: GameFacade | null = null;
  private interact: InteractSystem | null = null;
  private prevF = false;
  private phase: Phase = 'idle';
  private dir: Dir = 'toIsland';
  private t = 0;
  private ship: Object3D | null = null;
  private from = new Vector3();
  private to = new Vector3();
  private fromYaw = 0;
  private toYaw = 0;
  private bob = 0;

  bindFacade(facade: GameFacade): void {
    this.facade = facade;
  }

  bindInteract(interact: InteractSystem): void {
    this.interact = interact;
  }

  private clearBoatHints(state: GameState): void {
    if (
      state.interactHint === HINT_TO_ISLAND ||
      state.interactHint === HINT_TO_VILLAGE ||
      state.interactHint === '登船'
    ) {
      state.interactHint = null;
      state.interactDetail = null;
      if (this.interact) this.interact.dirty = true;
    }
  }

  private seatPlayer(world: World, ship: Object3D): void {
    const player = world.player;
    if (!player) return;
    const deck = new Vector3(0, BOAT_VOYAGE.deckLocalY, 0);
    ship.localToWorld(deck);
    player.position.set(deck.x, deck.y + PHYS.footY * 0.15, deck.z);
    player.rotation.y = world.yaw;
    world.playerVel.set(0, 0);
    world.jump.airborne = false;
    world.jump.vy = 0;
    world.jump.support = null;
  }

  private beginDepart(world: World, state: GameState, dir: Dir): void {
    const root = world.worldGroup;
    this.dir = dir;

    let vessel: Object3D | null = null;
    if (dir === 'toIsland') {
      vessel = (root?.getObjectByName('harborShip') as Object3D | undefined) ?? null;
      if (!vessel) {
        state.pendingSpawn = { ...BOAT_VOYAGE.toIslandArriveFrom, pitch: 0.22 };
        this.facade?.setBiome('island');
        return;
      }
      this.from.set(vessel.position.x, vessel.position.y, vessel.position.z);
      this.to.set(
        this.from.x + BOAT_VOYAGE.toIslandDepartDelta.x,
        this.from.y,
        this.from.z + BOAT_VOYAGE.toIslandDepartDelta.z,
      );
      this.fromYaw = vessel.rotation.y;
      this.toYaw = Math.atan2(
        BOAT_VOYAGE.toIslandDepartDelta.x,
        BOAT_VOYAGE.toIslandDepartDelta.z,
      );
      this.interact?.showToast(state, null, '解缆起航，驶向大海…');
    } else {
      vessel =
        (root?.getObjectByName('islandReturnShip') as Object3D | undefined) ??
        (root?.getObjectByName('voyageFerry') as Object3D | undefined) ??
        null;
      if (!vessel) {
        state.pendingSpawn = { ...BOAT_VOYAGE.villageDisembark };
        this.facade?.setBiome('village');
        return;
      }
      this.from.set(vessel.position.x, vessel.position.y, vessel.position.z);
      this.to.set(
        this.from.x + BOAT_VOYAGE.toVillageDepartDelta.x,
        this.from.y,
        this.from.z + BOAT_VOYAGE.toVillageDepartDelta.z,
      );
      this.fromYaw = vessel.rotation.y;
      this.toYaw = Math.atan2(
        BOAT_VOYAGE.toVillageDepartDelta.x,
        BOAT_VOYAGE.toVillageDepartDelta.z,
      );
      this.interact?.showToast(state, null, '解缆返航，驶回新手村…');
    }

    this.ship = vessel;
    this.phase = 'depart';
    this.t = 0;
    this.bob = 0;
    state.cutsceneLock = true;
    this.clearBoatHints(state);
    this.seatPlayer(world, vessel);
    world.yaw = this.toYaw;
    world.pitch = 0.18;
  }

  private beginArrive(world: World, state: GameState): void {
    const parent = world.worldGroup;
    if (!parent) {
      this.finishArrive(world, state);
      return;
    }

    const old = parent.getObjectByName('voyageFerry');
    if (old) parent.remove(old);

    if (this.dir === 'toIsland') {
      // 靠岸过场时先藏起泊位返程船，避免双船重叠
      const parked = parent.getObjectByName('islandReturnShip');
      if (parked) parked.visible = false;
      const ferry = buildFerryShip();
      const seaY = BOAT_VOYAGE.seaYIsland - 0.35;
      const from = BOAT_VOYAGE.toIslandArriveFrom;
      const to = BOAT_VOYAGE.toIslandArriveTo;
      ferry.position.set(from.x, seaY, from.z);
      ferry.rotation.y = from.yaw;
      parent.add(ferry);
      this.ship = ferry;
      this.from.set(from.x, seaY, from.z);
      this.to.set(to.x, seaY, to.z);
      this.fromYaw = from.yaw;
      this.toYaw = to.yaw;
      this.interact?.showToast(state, null, '海岛在望，准备靠岸…');
      world.pitch = 0.22;
    } else {
      const ferry = buildFerryShip();
      const seaY = BOAT_VOYAGE.seaYVillage - 0.35;
      const from = BOAT_VOYAGE.toVillageArriveFrom;
      const to = BOAT_VOYAGE.toVillageArriveTo;
      ferry.position.set(from.x, seaY, from.z);
      ferry.rotation.y = from.yaw;
      parent.add(ferry);
      this.ship = ferry;
      this.from.set(from.x, seaY, from.z);
      this.to.set(to.x, seaY, to.z);
      this.fromYaw = from.yaw;
      this.toYaw = to.yaw;
      this.interact?.showToast(state, null, '村港在望，准备靠岸…');
      world.pitch = 0.12;
    }

    this.phase = 'arrive';
    this.t = 0;
    this.bob = 0;
    state.cutsceneLock = true;
    if (this.ship) this.seatPlayer(world, this.ship);
    world.yaw = this.toYaw;
  }

  private finishArrive(world: World, state: GameState): void {
    const player = world.player;
    if (this.dir === 'toIsland') {
      const d = BOAT_VOYAGE.islandDisembark;
      if (player) {
        player.position.set(d.x, world.surfaceHeightAt(d.x, d.z) + PHYS.footY, d.z);
        world.yaw = d.yaw;
        world.pitch = d.pitch;
      }
      if (this.ship?.parent) this.ship.parent.remove(this.ship);
      const parked = world.worldGroup?.getObjectByName('islandReturnShip');
      if (parked) parked.visible = true;
      this.interact?.showToast(state, null, '靠岸了，海盗海岛到了。');
    } else {
      const d = BOAT_VOYAGE.villageDisembark;
      if (player) {
        player.position.set(d.x, world.surfaceHeightAt(d.x, d.z) + PHYS.footY, d.z);
        world.yaw = d.yaw;
        world.pitch = d.pitch;
      }
      if (this.ship?.parent) this.ship.parent.remove(this.ship);
      this.interact?.showToast(state, null, '靠岸了，回到新手村码头。');
    }
    this.ship = null;
    this.phase = 'idle';
    this.t = 0;
    state.cutsceneLock = false;
  }

  private tickDepart(dt: number, world: World, state: GameState, input: Input): void {
    if (!this.ship) return;
    this.t += dt;
    this.bob += dt;
    const u = smoothstep(0, BOAT_VOYAGE.departDur, this.t);
    const x = lerp(this.from.x, this.to.x, u);
    const z = lerp(this.from.z, this.to.z, u);
    const y = this.from.y + Math.sin(this.bob * 2.4) * 0.12;
    this.ship.position.set(x, y, z);
    this.ship.rotation.y = lerp(this.fromYaw, this.toYaw, u);
    this.ship.rotation.z = Math.sin(this.bob * 1.8) * 0.03;
    this.seatPlayer(world, this.ship);
    world.yaw = this.ship.rotation.y;
    if (this.t >= BOAT_VOYAGE.departDur) {
      this.phase = 'crossing';
      this.ship = null;
      if (this.dir === 'toIsland') {
        const a = BOAT_VOYAGE.toIslandArriveFrom;
        state.pendingSpawn = { x: a.x, z: a.z, yaw: a.yaw, pitch: 0.22 };
        this.interact?.showToast(state, null, '乘风破浪，前往海盗海岛…');
        this.facade?.setBiome('island');
      } else {
        const a = BOAT_VOYAGE.toVillageArriveFrom;
        state.pendingSpawn = {
          x: a.x,
          z: a.z,
          yaw: a.yaw,
          pitch: 0.12,
        };
        this.interact?.showToast(state, null, '乘风破浪，返回新手村…');
        this.facade?.setBiome('village');
      }
    }
    this.prevF = !!input.keys['KeyF'];
  }

  private tickArrive(dt: number, world: World, state: GameState, input: Input): void {
    if (!this.ship) return;
    this.t += dt;
    this.bob += dt;
    const u = smoothstep(0, BOAT_VOYAGE.arriveDur, this.t);
    const x = lerp(this.from.x, this.to.x, u);
    const z = lerp(this.from.z, this.to.z, u);
    const y = this.from.y + Math.sin(this.bob * 2.2) * 0.1;
    this.ship.position.set(x, y, z);
    this.ship.rotation.y = lerp(this.fromYaw, this.toYaw, u);
    this.ship.rotation.z = Math.sin(this.bob * 1.6) * 0.025;
    this.seatPlayer(world, this.ship);
    world.yaw = this.ship.rotation.y;
    if (this.t >= BOAT_VOYAGE.arriveDur) {
      this.finishArrive(world, state);
    }
    this.prevF = !!input.keys['KeyF'];
  }

  private tryIslandReturnHint(
    world: World,
    state: GameState,
    input: Input,
  ): void {
    const player = world.player;
    if (!player) return;
    const berth = BOAT_VOYAGE.islandBerth;
    const near =
      Math.hypot(player.position.x - berth.x, player.position.z - berth.z) <=
      BOAT_VOYAGE.boardR;
    const onDeck =
      near && player.position.y >= BOAT_VOYAGE.deckWorldYIsland - 1.2;

    if (near && (onDeck || player.position.y >= BOAT_VOYAGE.seaYIsland + 0.3)) {
      if (state.interactHint !== HINT_TO_VILLAGE) {
        state.interactHint = HINT_TO_VILLAGE;
        state.interactDetail = DETAIL_TO_VILLAGE;
        if (this.interact) this.interact.dirty = true;
      }
      const f = !!input.keys['KeyF'];
      if (f && !this.prevF) {
        this.beginDepart(world, state, 'toVillage');
      }
      this.prevF = f;
      return;
    }

    if (state.interactHint === HINT_TO_VILLAGE) {
      state.interactHint = null;
      state.interactDetail = null;
      if (this.interact) this.interact.dirty = true;
    }
    this.prevF = !!input.keys['KeyF'];
  }

  private tryVillageDepartHint(
    world: World,
    state: GameState,
    input: Input,
  ): void {
    const player = world.player;
    if (!player) return;

    const nearShip =
      Math.hypot(player.position.x - HARBOR.ship.x, player.position.z - HARBOR.ship.z) <=
      HARBOR.boardR;
    const onDeck = player.position.y >= HARBOR.deckY - 0.8 && nearShip;
    const near = nearShip && (onDeck || player.position.y >= HARBOR.seaY + 0.4);

    if (near) {
      if (state.interactHint !== HINT_TO_ISLAND) {
        state.interactHint = HINT_TO_ISLAND;
        state.interactDetail = DETAIL_TO_ISLAND;
        if (this.interact) this.interact.dirty = true;
      }
      const f = !!input.keys['KeyF'];
      if (f && !this.prevF) {
        this.beginDepart(world, state, 'toIsland');
      }
      this.prevF = f;
      return;
    }

    this.clearBoatHints(state);
    this.prevF = !!input.keys['KeyF'];
  }

  update(dt: number, world: World, state: GameState, input: Input): void {
    if (!this.facade || state.hp <= 0) return;

    if (this.phase === 'depart') {
      this.tickDepart(dt, world, state, input);
      return;
    }
    if (this.phase === 'crossing') {
      if (state.loadingBiome) {
        this.prevF = !!input.keys['KeyF'];
        return;
      }
      const expectIsland = this.dir === 'toIsland';
      const ready = expectIsland
        ? state.biome === 'island'
        : state.mapMode === 'overworld' || state.biome === 'village';
      if (ready) {
        this.beginArrive(world, state);
      } else {
        state.cutsceneLock = false;
        this.phase = 'idle';
      }
      this.prevF = !!input.keys['KeyF'];
      return;
    }
    if (this.phase === 'arrive') {
      this.tickArrive(dt, world, state, input);
      return;
    }

    if (state.interactConfirm || state.cutsceneLock) {
      this.prevF = !!input.keys['KeyF'];
      return;
    }

    // 海岛：返程船交互
    if (state.biome === 'island' && state.mapMode === 'single') {
      this.tryIslandReturnHint(world, state, input);
      return;
    }

    // 无缝大陆村港：去岛
    if (state.mapMode === 'overworld') {
      this.tryVillageDepartHint(world, state, input);
      return;
    }

    this.prevF = !!input.keys['KeyF'];
  }
}
