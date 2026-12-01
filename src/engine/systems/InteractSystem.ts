/** 交互：NPC 任务/商店/强化、水井存档、采集挖矿读条、用药 */
import { GATHER } from '../config/gather-nodes';
import {
  INTERACT,
  SHOP_NAME,
  SMITH_NAME,
  WELL_POS,
} from '../config/interact';
import { ITEMS } from '../config/items';
import { getQuestDef } from '../config/quests';
import { nextWeaponTier } from '../config/progression';
import { SHOP } from '../config/shop';
import { STORY } from '../config/story-lines';
import { pickNpcLine } from '../config/npc-dialogue';
import { rand } from '../core/math';
import type { Input } from '../input/Input';
import { isBellBusy, startVillageAssembly } from '../scene/village/assembly';
import { attachGraveFlowers, attachGraveLootHole } from '../scene/village/grave-actions';
import type { GraveRuntime, VillagerRuntime } from '../scene/village/types';
import { addItem, consumeItem } from '../world/inventory';
import {
  acceptQuest,
  canOfferQuest,
  noteItemGained,
  turnInQuest,
} from '../world/quest';
import { QUEST_DONE_CURSOR } from '../config/save';
import { writeSave } from '../world/save';
import { canUpgradeWeapon, upgradePreviewBody, upgradeWeapon } from '../world/smith';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import type { CombatSystem } from './CombatSystem';
import { BELL_TOWER } from '../config/interact';

export class InteractSystem {
  readonly name = 'InteractSystem';
  private prevKeys: Record<string, boolean> = {};
  private talkT = 0;
  private toastT = 0;
  private combat: CombatSystem | null = null;
  private channel: {
    nodeIndex: number;
    t: number;
    need: number;
  } | null = null;
  channelProgress: number | null = null;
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

  showToast(state: GameState, speaker: string | null, text: string): void {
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

  private usePotion(state: GameState): void {
    if (state.hp <= 0) return;
    if ((state.items.potion_hp ?? 0) <= 0) {
      this.showToast(state, null, STORY.potionEmpty);
      return;
    }
    if (state.hp >= state.maxHp) {
      this.showToast(state, null, '你现在很精神，用不着药。');
      return;
    }
    consumeItem(state, 'potion_hp', 1);
    state.hp = Math.min(state.maxHp, state.hp + SHOP.potionHeal);
    this.showToast(state, null, STORY.potionUsed);
    this.dirty = true;
  }

  private clearChannel(state: GameState): void {
    if (!this.channel) return;
    this.channel = null;
    this.channelProgress = null;
    this.dirty = true;
    if (state.interactHint?.includes('读条')) this.setHint(state, null, null);
  }

  private startChannel(world: World, state: GameState, index: number): void {
    const node = world.gatherNodes[index];
    if (!node || node.depleted || node.usesLeft <= 0) return;
    const need = node.kind === 'mine' ? GATHER.mineChannel : GATHER.forageChannel;
    this.channel = { nodeIndex: index, t: 0, need };
    this.channelProgress = 0;
    state.interruptChannel = false;
    this.dirty = true;
  }

  private tickChannel(dt: number, world: World, state: GameState): void {
    if (!this.channel) {
      this.channelProgress = null;
      return;
    }
    if (state.interruptChannel || state.hp <= 0) {
      state.interruptChannel = false;
      this.clearChannel(state);
      this.showToast(state, null, '动作被打断了。');
      return;
    }
    const node = world.gatherNodes[this.channel.nodeIndex];
    if (!node || node.depleted) {
      this.clearChannel(state);
      return;
    }
    const player = world.player;
    if (!player) {
      this.clearChannel(state);
      return;
    }
    const range = node.kind === 'mine' ? GATHER.mineRange : GATHER.forageRange;
    if (Math.hypot(player.position.x - node.x, player.position.z - node.z) > range + 0.4) {
      this.clearChannel(state);
      this.showToast(state, null, '离得太远，停手了。');
      return;
    }

    this.channel.t += dt;
    this.channelProgress = Math.min(1, this.channel.t / this.channel.need);
    this.setHint(
      state,
      '读条中…',
      `${node.kind === 'mine' ? '挖矿' : '采集'} ${Math.round(this.channelProgress * 100)}%`,
    );
    this.dirty = true;

    if (this.channel.t < this.channel.need) return;

    const amount = Math.round(rand(node.amountMin, node.amountMax));
    addItem(state, node.item, amount);
    noteItemGained(state, node.item, amount);
    node.usesLeft -= 1;
    if (node.usesLeft <= 0) {
      node.depleted = true;
      node.mesh.visible = false;
    }
    this.showToast(state, null, `获得 ${ITEMS[node.item].name}×${amount}`);
    this.clearChannel(state);
  }

  private openChiefMenu(state: GameState, world: World, v: VillagerRuntime): void {
    const q = state.quest;
    if (q?.status === 'ready_turnin') {
      const def = getQuestDef(q.id);
      if (def?.turnIn === 'chief') {
        state.interactConfirm = {
          id: 'quest_turnin_chief',
          title: def.title,
          body: '要销号领赏吗？',
          confirmLabel: '交付',
        };
        this.dirty = true;
        return;
      }
    }
    if (q?.status === 'active') {
      const def = getQuestDef(q.id);
      if (def?.turnIn === 'smith') {
        this.speakForced(v, state, world, STORY.chiefRedirectOre);
        return;
      }
      const line =
        def?.id.includes('mountain') || def?.biome === 'mountain'
          ? STORY.chiefHuntProgressMountain
          : STORY.chiefHuntProgress;
      this.speakForced(v, state, world, line);
      return;
    }
    const offerId = canOfferQuest(state);
    if (offerId === 'q_hunt_plains_1') {
      state.interactConfirm = {
        id: 'quest_offer_plains',
        title: STORY.chiefOfferTitle,
        body: STORY.chiefOfferBody,
        confirmLabel: STORY.chiefOfferAccept,
      };
      this.dirty = true;
      return;
    }
    if (offerId === 'q_ore_intro') {
      this.speakForced(v, state, world, STORY.chiefRedirectOre);
      return;
    }
    if (offerId === 'q_hunt_mountain_1') {
      state.interactConfirm = {
        id: 'quest_offer_mountain',
        title: STORY.chiefOfferMountainTitle,
        body: STORY.chiefOfferMountainBody,
        confirmLabel: STORY.chiefOfferAccept,
      };
      this.dirty = true;
      return;
    }
    if (state.questCursor === QUEST_DONE_CURSOR) {
      state.interactConfirm = {
        id: 'quest_repeat',
        title: STORY.chiefRepeatTitle,
        body: STORY.chiefRepeatBody,
        choices: [
          { id: 'plains', label: '平原再清 5 只' },
          { id: 'mountain', label: '雪山再清 6 只' },
        ],
      };
      this.dirty = true;
      return;
    }
    this.speakNpc(v, state, world);
  }

  private openSmithMenu(state: GameState, world: World, v: VillagerRuntime): void {
    const q = state.quest;
    if (q?.status === 'ready_turnin') {
      const def = getQuestDef(q.id);
      if (def?.turnIn === 'smith') {
        state.interactConfirm = {
          id: 'quest_turnin_smith',
          title: def.title,
          body: '粗铁齐了，交给铁柱？',
          confirmLabel: '交付',
        };
        this.dirty = true;
        return;
      }
    }
    if (q?.status === 'active' && getQuestDef(q.id)?.kind === 'ore') {
      this.speakForced(v, state, world, STORY.smithOreProgress);
      return;
    }
    if (canOfferQuest(state) === 'q_ore_intro') {
      state.interactConfirm = {
        id: 'quest_offer_ore',
        title: '铁匠铺',
        body: STORY.smithNeedOre,
        confirmLabel: '接下',
      };
      this.dirty = true;
      return;
    }
    if (!nextWeaponTier(state.weaponTier)) {
      this.speakForced(v, state, world, STORY.smithMax);
      return;
    }
    state.interactConfirm = {
      id: 'smith_upgrade',
      title: '淬刃',
      body: upgradePreviewBody(state),
      confirmLabel: '打',
    };
    this.dirty = true;
  }

  private openShopMenu(state: GameState): void {
    state.interactConfirm = {
      id: 'shop_potion',
      title: '杂货铺',
      body: `${STORY.shopOpen}\n（当前金币 ${state.gold}）`,
      confirmLabel: '买一瓶',
    };
    this.dirty = true;
  }

  private speakForced(v: VillagerRuntime, state: GameState, world: World, text: string): void {
    if (world.villageAssembly.phase === 'speech') return;
    state.speechSpeaker = v.name;
    state.speechText = text;
    this.talkT = INTERACT.talkDuration;
    this.toastT = 0;
    for (const o of world.villagers) o.talkHold = 0;
    v.talkHold = INTERACT.talkDuration;
    v.wait = 0;
    v.moving = 0;
    this.dirty = true;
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
    } else if (confirm.id === 'quest_offer_plains' && choiceId === 'confirm') {
      acceptQuest(state, 'q_hunt_plains_1');
      this.showToast(state, '林正和', STORY.chiefOfferAfter);
    } else if (confirm.id === 'quest_offer_mountain' && choiceId === 'confirm') {
      acceptQuest(state, 'q_hunt_mountain_1');
      this.showToast(state, '林正和', '出村往北边传石走。打完回我这儿销号。');
    } else if (confirm.id === 'quest_offer_ore' && choiceId === 'confirm') {
      acceptQuest(state, 'q_ore_intro');
      this.showToast(state, SMITH_NAME, STORY.smithNeedOre);
    } else if (confirm.id === 'quest_repeat') {
      if (choiceId === 'plains') {
        acceptQuest(state, 'q_hunt_plains_r');
        this.showToast(state, '林正和', STORY.chiefRepeatAccept);
      } else if (choiceId === 'mountain') {
        acceptQuest(state, 'q_hunt_mountain_r');
        this.showToast(state, '林正和', STORY.chiefRepeatAccept);
      }
    } else if (confirm.id === 'quest_turnin_chief' && choiceId === 'confirm') {
      const before = state.quest?.id;
      const res = turnInQuest(state);
      if (res.ok) {
        if (before === 'q_hunt_plains_1') {
          this.showToast(state, '林正和', `${STORY.chiefTurnInPlains} ${STORY.chiefAfterPlains}`);
        } else if (before === 'q_hunt_mountain_1') {
          this.showToast(state, '林正和', STORY.chiefTurnInMountain);
        } else if (before === 'q_hunt_plains_r' || before === 'q_hunt_mountain_r') {
          this.showToast(state, '林正和', '又清了一遭，这点铜板收着。');
        } else {
          this.showToast(state, '林正和', '辛苦了，赏钱收好。');
        }
        writeSave(state);
      }
    } else if (confirm.id === 'quest_turnin_smith' && choiceId === 'confirm') {
      const res = turnInQuest(state);
      if (res.ok) {
        this.showToast(state, SMITH_NAME, STORY.smithOreTurnIn);
        writeSave(state);
      } else {
        this.showToast(state, SMITH_NAME, res.message ?? STORY.smithOreProgress);
      }
    } else if (confirm.id === 'smith_upgrade' && choiceId === 'confirm') {
      const check = canUpgradeWeapon(state);
      if (!check.ok) {
        this.showToast(state, SMITH_NAME, STORY.smithUpgradeFail);
      } else if (upgradeWeapon(state)) {
        this.showToast(state, SMITH_NAME, STORY.smithUpgradeOk);
        writeSave(state);
      } else {
        this.showToast(state, SMITH_NAME, STORY.smithUpgradeFail);
      }
    } else if (confirm.id === 'shop_potion' && choiceId === 'confirm') {
      if (state.gold < SHOP.potionPrice) {
        this.showToast(state, SHOP_NAME, STORY.shopNoGold);
      } else {
        state.gold -= SHOP.potionPrice;
        addItem(state, SHOP.potionItem, 1);
        this.showToast(state, SHOP_NAME, STORY.shopBought);
      }
    } else if (confirm.id === 'save_well' && choiceId === 'confirm') {
      if (writeSave(state)) this.showToast(state, null, STORY.saveOk);
      else this.showToast(state, null, '存档失败了。');
    }

    state.interactConfirm = null;
    this.dirty = true;
  }

  update(dt: number, world: World, state: GameState, input: Input): void {
    this.tickTalk(dt, world, state);
    this.tickChannel(dt, world, state);

    if (state.pendingVisitToast) {
      this.showToast(state, null, state.pendingVisitToast);
      state.pendingVisitToast = null;
    }

    if (input.consumeJustPressed('KeyH', this.prevKeys)) {
      this.usePotion(state);
    }

    const player = world.player;
    if (!player || state.hp <= 0) {
      this.clearChannel(state);
      if (state.interactHint || state.interactConfirm) {
        state.interactHint = null;
        state.interactDetail = null;
        state.interactConfirm = null;
        this.dirty = true;
      }
      this.prevKeys = { ...input.keys };
      return;
    }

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
        } else if (
          input.consumeJustPressed('Digit2', this.prevKeys) ||
          input.consumeJustPressed('Numpad2', this.prevKeys)
        ) {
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

    if (this.channel) {
      this.prevKeys = { ...input.keys };
      return;
    }

    // —— 野外采集 / 挖矿 ——
    if (state.biome !== 'village') {
      let best = Infinity;
      let bestIdx = -1;
      for (let i = 0; i < world.gatherNodes.length; i++) {
        const n = world.gatherNodes[i]!;
        if (n.depleted) continue;
        const range = n.kind === 'mine' ? GATHER.mineRange : GATHER.forageRange;
        const d = Math.hypot(px - n.x, pz - n.z);
        if (d <= range && d < best) {
          best = d;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        const n = world.gatherNodes[bestIdx]!;
        const label = n.kind === 'mine' ? '挖矿' : '采集';
        this.setHint(state, `按 F ${label}`, `${ITEMS[n.item].name} · 剩余 ${n.usesLeft} 次`);
        if (input.consumeJustPressed('KeyF', this.prevKeys)) {
          this.startChannel(world, state, bestIdx);
        }
      } else {
        this.setHint(state, null, null);
      }
      this.prevKeys = { ...input.keys };
      return;
    }

    // —— 村内 ——
    let bestD = Infinity;
    let kind: 'bell' | 'npc' | 'grave' | 'well' | null = null;
    let npc: VillagerRuntime | null = null;
    let graveIndex = -1;

    const wellD = Math.hypot(px - WELL_POS.x, pz - WELL_POS.z);
    if (wellD <= INTERACT.wellRange) {
      bestD = wellD;
      kind = 'well';
    }

    const bellD = Math.hypot(px - BELL_TOWER.x, pz - BELL_TOWER.z);
    if (bellD <= INTERACT.bellRange && bellD < bestD) {
      bestD = bellD;
      kind = 'bell';
    }

    for (let i = 0; i < world.graves.length; i++) {
      const g = world.graves[i]!;
      const d = Math.hypot(px - g.x, pz - g.z);
      if (d <= INTERACT.graveRange && d < bestD) {
        bestD = d;
        kind = 'grave';
        graveIndex = i;
      }
    }

    for (const v of world.villagers) {
      const d = Math.hypot(px - v.mesh.position.x, pz - v.mesh.position.z);
      if (d <= INTERACT.npcRange && d < bestD) {
        bestD = d;
        kind = 'npc';
        npc = v;
      }
    }

    if (kind === 'well') {
      this.setHint(state, '按 F 键交互', '在此歇脚存档');
      if (input.consumeJustPressed('KeyF', this.prevKeys)) {
        state.interactConfirm = {
          id: 'save_well',
          title: STORY.saveTitle,
          body: STORY.saveBody,
          confirmLabel: '存档',
        };
        this.dirty = true;
      }
    } else if (kind === 'bell') {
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
      let detail = `和${npc.name}说话`;
      if (npc.isChief) detail = '找林正和 · 任务';
      else if (npc.isSmith) detail = '找铁柱 · 淬刃/送铁';
      else if (npc.isShop) detail = '找福贵 · 买药';
      this.setHint(state, '按 F 键交互', detail);
      if (input.consumeJustPressed('KeyF', this.prevKeys)) {
        if (npc.isChief) this.openChiefMenu(state, world, npc);
        else if (npc.isSmith) this.openSmithMenu(state, world, npc);
        else if (npc.isShop) this.openShopMenu(state);
        else this.speakNpc(npc, state, world);
      }
    } else {
      this.setHint(state, null, null);
    }

    this.prevKeys = { ...input.keys };
  }
}
