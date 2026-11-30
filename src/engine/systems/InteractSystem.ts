/** 靠近可交互目标时提示 F 键；钟楼/墓地菜单；NPC 随机台词 */
import { BELL_TOWER, INTERACT } from '../config/interact';
import { pickNpcLine } from '../config/npc-dialogue';
import { rand } from '../core/math';
import type { Input } from '../input/Input';
import { isBellBusy, startVillageAssembly } from '../scene/village/assembly';
import { attachGraveFlowers, attachGraveLootHole } from '../scene/village/grave-actions';
import type { GraveRuntime } from '../scene/village/types';
import type { VillagerRuntime } from '../scene/village/types';
import type { CombatSystem } from './CombatSystem';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class InteractSystem {
  readonly name = 'InteractSystem';
  private prevKeys: Record<string, boolean> = {};
  private talkT = 0;
  private toastT = 0;
  private combat: CombatSystem | null = null;
  dirty = false;

  bindCombat(combat: CombatSystem): void {
    this.combat = combat;
  }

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

  private showToast(state: GameState, speaker: string | null, text: string): void {
    state.speechSpeaker = speaker;
    state.speechText = text;
    this.toastT = INTERACT.toastDuration;
    this.talkT = 0;
    this.dirty = true;
  }

  private tickTalk(dt: number, world: World, state: GameState): void {
    if (world.villageAssembly.phase === 'speech') {
      this.talkT = 0;
      this.toastT = 0;
      return;
    }
    if (this.toastT > 0) {
      this.toastT -= dt;
      if (this.toastT <= 0) {
        state.speechSpeaker = null;
        state.speechText = null;
        this.dirty = true;
      }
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
    this.toastT = 0;
    for (const o of world.villagers) o.talkHold = 0;
    v.talkHold = INTERACT.talkDuration;
    v.wait = 0;
    v.moving = 0;
    this.dirty = true;
  }

  offerFlower(grave: GraveRuntime, state: GameState): void {
    if (grave.offered) {
      this.showToast(state, null, '这里已经献过花了。');
      return;
    }
    grave.offered = true;
    attachGraveFlowers(grave);
    this.showToast(state, null, '你献上一束花，默默祭拜。愿逝者安息。');
  }

  robGrave(grave: GraveRuntime, world: World, state: GameState): void {
    if (grave.looted) {
      this.showToast(state, null, '这座坟已经被翻过了，什么也没有。');
      return;
    }
    grave.looted = true;
    attachGraveLootHole(grave);
    if (Math.random() < INTERACT.graveSkeletonChance) {
      const ox = (Math.random() - 0.5) * 1.2;
      const oz = 1.1 + Math.random() * 0.4;
      this.combat?.spawnSkeleton(world, grave.x + ox, grave.z + oz);
      this.showToast(state, null, '墓土翻开——一具骷髅爬了出来！');
    } else {
      const gold = Math.round(rand(INTERACT.graveGoldMin, INTERACT.graveGoldMax));
      state.gold += gold;
      this.showToast(state, null, `你在棺椁边摸到了 ${gold} 枚金币。`);
    }
  }

  resolveChoice(choiceId: string, world: World, state: GameState): void {
    const confirm = state.interactConfirm;
    if (!confirm) return;

    if (confirm.id === 'bell' && choiceId === 'confirm') {
      startVillageAssembly(world, state);
    } else if (confirm.id === 'grave' && confirm.graveIndex !== undefined) {
      const grave = world.graves[confirm.graveIndex];
      if (grave) {
        if (choiceId === 'offer') this.offerFlower(grave, state);
        else if (choiceId === 'rob') this.robGrave(grave, world, state);
      }
    }

    state.interactConfirm = null;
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
        this.toastT = 0;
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
      const hint =
        confirm.choices && confirm.choices.length > 0
          ? '按 1/2 选择 · Esc 取消'
          : '按 F 确认 · Esc 取消';
      this.setHint(state, hint, confirm.body);

      if (confirm.choices && confirm.choices.length > 0) {
        if (input.consumeJustPressed('Digit1', this.prevKeys) || input.consumeJustPressed('Numpad1', this.prevKeys)) {
          const c = confirm.choices[0];
          if (c) this.resolveChoice(c.id, world, state);
        } else if (input.consumeJustPressed('Digit2', this.prevKeys) || input.consumeJustPressed('Numpad2', this.prevKeys)) {
          const c = confirm.choices[1];
          if (c) this.resolveChoice(c.id, world, state);
        } else if (input.consumeJustPressed('Escape', this.prevKeys)) {
          state.interactConfirm = null;
          this.dirty = true;
        }
      } else if (input.consumeJustPressed('KeyF', this.prevKeys) || input.consumeJustPressed('Enter', this.prevKeys)) {
        this.resolveChoice('confirm', world, state);
      } else if (input.consumeJustPressed('Escape', this.prevKeys)) {
        state.interactConfirm = null;
        this.dirty = true;
      }
      this.prevKeys = { ...input.keys };
      return;
    }

    let bestD = Infinity;
    let kind: 'bell' | 'npc' | 'grave' | null = null;
    let npc: VillagerRuntime | null = null;
    let graveIndex = -1;

    const bellR = INTERACT.bellRange;
    const bellD = Math.hypot(px - BELL_TOWER.x, pz - BELL_TOWER.z);
    if (bellD <= bellR) {
      bestD = bellD;
      kind = 'bell';
    }

    const graveR = INTERACT.graveRange;
    for (let i = 0; i < world.graves.length; i++) {
      const g = world.graves[i]!;
      const d = Math.hypot(px - g.x, pz - g.z);
      if (d <= graveR && d < bestD) {
        bestD = d;
        kind = 'grave';
        graveIndex = i;
      }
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
            confirmLabel: '敲响',
          };
          this.dirty = true;
        }
      }
    } else if (kind === 'grave' && graveIndex >= 0) {
      const grave = world.graves[graveIndex]!;
      const done = grave.offered && grave.looted;
      if (done) {
        this.setHint(state, '按 F 键交互', '这座坟已献花且被翻过');
        if (input.consumeJustPressed('KeyF', this.prevKeys)) {
          this.showToast(state, null, '这座坟暂时没有更多可做的事。');
        }
      } else {
        this.setHint(state, '按 F 键交互', '靠近墓碑');
        if (input.consumeJustPressed('KeyF', this.prevKeys)) {
          const choices = [];
          if (!grave.offered) choices.push({ id: 'offer', label: '献花祭拜' });
          if (!grave.looted) choices.push({ id: 'rob', label: '盗墓' });
          state.interactConfirm = {
            id: 'grave',
            title: '墓地',
            body: '你走近一座孤坟，想做什么？',
            choices,
            graveIndex,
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
