/** 敲钟召集：村民赶往广场、村长讲话、散会 */
import { CHIEF_ASSEMBLY_LINES, CHIEF_SPEAK, CROWD, INTERACT } from '../../config/interact';
import { CHIEF_NAME } from '../../config/village';
import type { GameState } from '../../world/GameState';
import type { World } from '../../world/World';
import { newVillagerTarget } from './npcs';
import type { VillagerRuntime } from './types';

function assignSlots(villagers: VillagerRuntime[]): void {
  const others: VillagerRuntime[] = [];
  for (const v of villagers) {
    // 铁柱/福贵留守铺面，不进集会队列
    if (v.isSmith || v.isShop) {
      v.assembleX = undefined;
      v.assembleZ = undefined;
      continue;
    }
    if (v.isChief) {
      v.assembleX = CHIEF_SPEAK.x;
      v.assembleZ = CHIEF_SPEAK.z;
    } else {
      others.push(v);
    }
  }
  const cols = CROWD.cols;
  for (let i = 0; i < others.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const nThisRow = Math.min(cols, others.length - row * cols);
    const x0 = -((nThisRow - 1) * CROWD.colGap) / 2;
    others[i]!.assembleX = x0 + col * CROWD.colGap;
    others[i]!.assembleZ = CROWD.z0 + row * CROWD.rowGap;
  }
}

export function startVillageAssembly(world: World, state: GameState): void {
  if (world.villageAssembly.phase !== 'idle') return;
  assignSlots(world.villagers);
  world.villageAssembly.phase = 'gather';
  world.villageAssembly.timer = 0;
  world.villageAssembly.line = 0;
  world.villageFx.bellRing = 7.5;
  state.speechSpeaker = null;
  state.speechText = null;
  for (const v of world.villagers) {
    v.wait = 0;
    v.stuck = 0;
    v.talkHold = 0;
    if (v.assembleX !== undefined && v.assembleZ !== undefined) {
      v.target.x = v.assembleX;
      v.target.z = v.assembleZ;
    }
  }
}

function allArrived(world: World): boolean {
  for (const v of world.villagers) {
    const ax = v.assembleX;
    const az = v.assembleZ;
    if (ax === undefined || az === undefined) continue;
    if (Math.hypot(v.mesh.position.x - ax, v.mesh.position.z - az) > INTERACT.gatherArrive) {
      return false;
    }
  }
  return world.villagers.length > 0;
}

function beginSpeech(world: World, state: GameState): void {
  world.villageAssembly.phase = 'speech';
  world.villageAssembly.timer = 0;
  world.villageAssembly.line = 0;
  const line = CHIEF_ASSEMBLY_LINES[0] ?? '';
  state.speechSpeaker = CHIEF_NAME;
  state.speechText = line;
}

function beginDismiss(world: World, state: GameState): void {
  world.villageAssembly.phase = 'dismiss';
  world.villageAssembly.timer = 0;
  world.villageAssembly.cooldown = INTERACT.cooldown;
  state.speechSpeaker = null;
  state.speechText = null;
  for (const v of world.villagers) {
    v.wait = 0;
    newVillagerTarget(v);
  }
}

export function updateVillageAssembly(dt: number, world: World, state: GameState): void {
  const a = world.villageAssembly;
  if (a.cooldown > 0) a.cooldown -= dt;

  if (a.phase === 'idle') return;

  a.timer += dt;

  if (a.phase === 'gather') {
    if (allArrived(world) || a.timer >= INTERACT.gatherTimeout) {
      beginSpeech(world, state);
    }
    return;
  }

  if (a.phase === 'speech') {
    const idx = Math.min(
      CHIEF_ASSEMBLY_LINES.length - 1,
      Math.floor(a.timer / INTERACT.lineDuration),
    );
    if (idx !== a.line) {
      a.line = idx;
      state.speechText = CHIEF_ASSEMBLY_LINES[idx] ?? null;
    }
    if (a.timer >= CHIEF_ASSEMBLY_LINES.length * INTERACT.lineDuration) {
      beginDismiss(world, state);
    }
    return;
  }

  if (a.phase === 'dismiss' && a.timer >= INTERACT.dismissHold) {
    a.phase = 'idle';
    a.timer = 0;
  }
}

export function isBellBusy(world: World): boolean {
  const a = world.villageAssembly;
  return a.phase !== 'idle' || a.cooldown > 0;
}
