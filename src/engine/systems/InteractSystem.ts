/** 靠近可交互目标时提示 F 键；钟楼弹出确认；NPC 随机台词 */
import { BELL_TOWER, INTERACT } from '../config/interact';
import { pickNpcLine } from '../config/npc-dialogue';
import type { Input } from '../input/Input';
import { isBellBusy, startVillageAssembly } from '../scene/village/assembly';
import type { VillagerRuntime } from '../scene/village/types';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class InteractSystem {
  readonly name = 'InteractSystem';
  private prevKeys: Record<string, boolean> = {};
  private talkT = 0;
  dirty = false;

  consumeDirty(): boolean {
    const d = this.dirty;
    this.dirty = false;
    return d;
  }

  private setHint(state: GameState, hint: string | null, detail: string | null): void {
    if (state.interactHint === hint && state.interactDetail === detail) return;
    state.interactHint = hint;
    state.interactDetail = detail;
    this.dirty = true;
  }

  private tickTalk(dt: number, world: World, state: GameState): void {
    if (world.villageAssembly.phase === 'speech') {
      this.talkT = 0;
      return;
    }
    if (this.talkT <= 0) return;
    this.talkT -= dt;
    if (this.talkT <= 0) {
      state.speechSpeaker = null;
      state.speechText = null;
      for (const v of world.villagers) v.talkHold = 0;
      this.dirty = true;
    }
  }

  private speakNpc(v: VillagerRuntime, state: GameState, world: World): void {
    if (world.villageAssembly.phase === 'speech') return;
    const prev = state.speechSpeaker === v.name ? state.speechText : null;
    state.speechSpeaker = v.name;
    state.speechText = pickNpcLine(v.lines, prev);
    this.talkT = INTERACT.talkDuration;
    for (const o of world.villagers) o.talkHold = 0;
    v.talkHold = INTERACT.talkDuration;
    v.wait = 0;
    v.moving = 0;
    this.dirty = true;
  }

  update(dt: number, world: World, state: GameState, input: Input): void {
    const player = world.player;
    if (!player || state.biome !== 'village' || state.hp <= 0) {
      if (state.interactHint || state.interactConfirm || state.speechText) {
        state.interactHint = null;
        state.interactDetail = null;
        state.interactConfirm = null;
        state.speechSpeaker = null;
        state.speechText = null;
        this.talkT = 0;
        for (const v of world.villagers) v.talkHold = 0;
        this.dirty = true;
      }
      this.prevKeys = { ...input.keys };
      return;
    }

    this.tickTalk(dt, world, state);

    const px = player.position.x;
    const pz = player.position.z;
    const confirm = state.interactConfirm;

    if (confirm) {
      this.setHint(state, '按 F 确认 · Esc 取消', confirm.body);
      if (input.consumeJustPressed('KeyF', this.prevKeys) || input.consumeJustPressed('Enter', this.prevKeys)) {
        if (confirm.id === 'bell') startVillageAssembly(world, state);
        state.interactConfirm = null;
        this.dirty = true;
      } else if (input.consumeJustPressed('Escape', this.prevKeys)) {
        state.interactConfirm = null;
        this.dirty = true;
      }
      this.prevKeys = { ...input.keys };
      return;
    }

    let bestD = Infinity;
    let kind: 'bell' | 'npc' | null = null;
    let npc: VillagerRuntime | null = null;

    const bellR = INTERACT.bellRange;
    const bellD = Math.hypot(px - BELL_TOWER.x, pz - BELL_TOWER.z);
    if (bellD <= bellR) {
      bestD = bellD;
      kind = 'bell';
    }

    const npcR = INTERACT.npcRange;
    for (const v of world.villagers) {
      const d = Math.hypot(px - v.mesh.position.x, pz - v.mesh.position.z);
      if (d <= npcR && d < bestD) {
        bestD = d;
        kind = 'npc';
        npc = v;
      }
    }

    if (kind === 'bell') {
      if (isBellBusy(world)) {
        this.setHint(state, '按 F 键交互', '大钟暂不可用');
      } else {
        this.setHint(state, '按 F 键交互', '敲响大钟召集村民');
        if (input.consumeJustPressed('KeyF', this.prevKeys)) {
          state.interactConfirm = {
            id: 'bell',
            title: '钟楼',
            body: '是否敲响大钟召集村民？',
          };
          this.dirty = true;
        }
      }
    } else if (kind === 'npc' && npc) {
      this.setHint(state, '按 F 键交互', `和${npc.name}说话`);
      if (input.consumeJustPressed('KeyF', this.prevKeys)) {
        this.speakNpc(npc, state, world);
      }
    } else {
      this.setHint(state, null, null);
    }

    this.prevKeys = { ...input.keys };
  }
}
