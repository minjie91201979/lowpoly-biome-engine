/** 交互：NPC 任务/商店/强化、职业师授艺、水井存档、采集挖矿读条、用药 */
import { GATHER } from '../config/gather-nodes';
import {
  INTERACT,
  SHOP_NAME,
  SMITH_NAME,
  WELL_POS,
} from '../config/interact';
import { ITEMS } from '../config/items';
import { getQuestDef, type NpcRole } from '../config/quests';
import { MASTER_BY_ROLE, type ClassMasterDef } from '../config/class-masters';
import { nextWeaponTier } from '../config/progression';
import { SHOP } from '../config/shop';
import { STORY } from '../config/story-lines';
import { pickNpcLine } from '../config/npc-dialogue';
import { MAX_SKILL_LEVEL, skillsOf } from '../config/skills';
import { rand } from '../core/math';
import type { Input } from '../input/Input';
import { isBellBusy, startVillageAssembly } from '../scene/village/assembly';
import { attachGraveFlowers, attachGraveLootHole } from '../scene/village/grave-actions';
import type { GraveRuntime, VillagerRuntime } from '../scene/village/types';
import { addItem, consumeItem } from '../world/inventory';
import {
  acceptQuest,
  noteItemGained,
  offerQuestsFor,
  turnInQuest,
  turnInQuestsFor,
} from '../world/quest';
import { writeSave } from '../world/save';
import { canUpgradeWeapon, upgradeWeapon } from '../world/smith';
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

  /** 按 NPC 角色取显示名 */
  private npcNameForRole(_state: GameState, role: NpcRole): string {
    switch (role) {
      case 'chief':
        return '林正和';
      case 'smith':
        return SMITH_NAME;
      case 'shop':
        return SHOP_NAME;
      case 'keeper':
        return '马伯';
      default: {
        const m = MASTER_BY_ROLE[role];
        return m?.name ?? '村民';
      }
    }
  }

  /** NPC 角色标识：用于查任务与头顶标记 */
  private roleOf(v: VillagerRuntime): NpcRole | null {
    if (v.isChief) return 'chief';
    if (v.isSmith) return 'smith';
    if (v.isShop) return 'shop';
    if (v.isKeeper) return 'keeper';
    if (v.masterRole) return v.masterRole;
    return null;
  }

  /** 通用任务菜单：可交付优先，其次可接 */
  private openQuestMenu(state: GameState, world: World, v: VillagerRuntime, role: NpcRole): void {
    const turnIns = turnInQuestsFor(state, role);
    const offers = offerQuestsFor(state, role);

    if (turnIns.length > 0) {
      const def = turnIns[0]!;
      const extra = turnIns.length > 1 ? `（还有 ${turnIns.length - 1} 项可交付）` : '';
      state.interactConfirm = {
        id: `quest_turnin_${def.id}`,
        title: def.title,
        body: `${def.desc}${extra}\n\n要销号领赏吗？`,
        confirmLabel: '交付',
      };
      this.dirty = true;
      return;
    }

    if (offers.length > 0) {
      const def = offers[0]!;
      const extra = offers.length > 1 ? `\n\n（另有 ${offers.length - 1} 项委托可接）` : '';
      state.interactConfirm = {
        id: `quest_offer_${def.id}`,
        title: def.title,
        body: `${def.desc}${extra}`,
        confirmLabel: '接下',
      };
      this.dirty = true;
      return;
    }

    // 没有任务时：职业师走授艺菜单，其余走闲聊
    if (role.startsWith('master_')) {
      this.openMasterMenu(state, world, v, role as ClassMasterDef['role']);
      return;
    }
    this.speakNpc(v, state, world);
  }

  /** 职业师授艺菜单：列出本职业技能供学习/升级 */
  private openMasterMenu(
    state: GameState,
    world: World,
    v: VillagerRuntime,
    role: ClassMasterDef['role'],
  ): void {
    const master = MASTER_BY_ROLE[role];
    if (!master) {
      this.speakNpc(v, state, world);
      return;
    }
    const cls = master.cls;
    const list = skillsOf(cls);
    const body = list
      .map((sk) => {
        const lv = state.skillLevels[sk.id] ?? 0;
        const req = sk.levelReq ?? 1;
        const need = lv >= MAX_SKILL_LEVEL ? '已满级' : '1 技能点';
        const gate = lv > 0 || state.level >= req ? '' : `（需 ${req} 级）`;
        const mark = lv > 0 ? `Lv${lv}` : '未学';
        const trial =
          lv === 0 && sk.trialReq && !state.completedQuests.includes(sk.trialReq)
            ? '　【需先完成我的试炼】'
            : '';
        return `${sk.name}　[${mark}]　${need}${gate}${trial}`;
      })
      .join('\n');

    const trial = list.find(
      (sk) =>
        sk.trialReq &&
        !state.completedQuests.includes(sk.trialReq) &&
        (state.skillLevels[sk.id] ?? 0) === 0,
    );
    const trialDef = trial?.trialReq ? getQuestDef(trial.trialReq) : undefined;

    const choices = [{ id: 'learn', label: '学艺（查看可学技能）' }];
    if (trialDef) {
      choices.unshift({ id: 'trial', label: `接试炼：${trialDef.title}` });
    }
    choices.push({ id: 'talk', label: '随便聊聊' });

    state.interactConfirm = {
      id: 'master_teach',
      title: `${master.name} · ${master.title}`,
      body: `${master.lines[0] ?? ''}\n\n${body}\n\n技能点 ${state.skillPoints} · 你的等级 ${state.level}`,
      choices,
    };
    this.dirty = true;
  }

  /** 铁匠菜单：任务 + 淬刃 */
  private openSmithMenu(state: GameState, world: World, v: VillagerRuntime): void {
    const role: NpcRole = 'smith';
    const turnIns = turnInQuestsFor(state, role);
    const offers = offerQuestsFor(state, role);

    if (turnIns.length > 0) {
      const def = turnIns[0]!;
      state.interactConfirm = {
        id: `quest_turnin_${def.id}`,
        title: def.title,
        body: `${def.desc}\n\n材料齐了，交给铁柱？`,
        confirmLabel: '交付',
      };
      this.dirty = true;
      return;
    }

    const choices = [];
    for (const def of offers) {
      choices.push({ id: `quest_offer_${def.id}`, label: `委托：${def.title}` });
    }
    if (nextWeaponTier(state.weaponTier)) {
      choices.push({ id: 'smith_upgrade', label: `淬刃（${state.weaponTier + 1} 档）` });
    }
    if (choices.length === 0) {
      this.speakForced(v, state, world, STORY.smithMax);
      return;
    }
    state.interactConfirm = {
      id: 'smith_menu',
      title: '铁匠铺',
      body: '铁柱停下手里的活，抬头看你。',
      choices,
    };
    this.dirty = true;
  }

  /** 杂货菜单：任务 + 买药 */
  private openShopMenu(state: GameState, _world: World, _v: VillagerRuntime): void {
    const role: NpcRole = 'shop';
    const turnIns = turnInQuestsFor(state, role);
    const offers = offerQuestsFor(state, role);
    const choices = [];
    for (const def of turnIns) {
      choices.push({ id: `quest_turnin_${def.id}`, label: `交付：${def.title}` });
    }
    for (const def of offers) {
      choices.push({ id: `quest_offer_${def.id}`, label: `委托：${def.title}` });
    }
    choices.push({ id: 'buy_hp', label: `回血药 ${SHOP.potionPrice} 金` });
    choices.push({ id: 'buy_mp', label: `回蓝药 ${SHOP.manaPotionPrice} 金` });

    state.interactConfirm = {
      id: 'shop_menu',
      title: '杂货铺',
      body: `福贵擦着手看你。\n（当前金币 ${state.gold}）`,
      choices,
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
    } else if (choiceId.startsWith('quest_offer_')) {
      // 接取任务
      const qid = choiceId.slice('quest_offer_'.length);
      const def = getQuestDef(qid);
      if (def) {
        if (acceptQuest(state, qid)) {
          this.showToast(state, this.npcNameForRole(state, def.giver), `接下委托：${def.title}`);
        } else {
          this.showToast(state, null, '暂时接不了这活儿。');
        }
      }
    } else if (choiceId.startsWith('quest_turnin_')) {
      // 交付任务
      const qid = choiceId.slice('quest_turnin_'.length);
      const def = getQuestDef(qid);
      const res = turnInQuest(state, qid);
      if (res.ok && def) {
        this.showToast(
          state,
          this.npcNameForRole(state, def.turnIn),
          `${def.title} 办妥！金币 +${def.rewardGold} · 经验 +${def.rewardExp}`,
        );
        writeSave(state);
      } else {
        this.showToast(state, null, res.message ?? '还差点意思。');
      }
    } else if (confirm.id === 'master_teach' && choiceId === 'trial') {
      // 接取职业师试炼
      const master = world.villagers.find((x) => x.masterRole);
      const cls = master?.masterClass;
      const trial = cls
        ? skillsOf(cls).find(
            (sk) =>
              sk.trialReq &&
              !state.completedQuests.includes(sk.trialReq) &&
              (state.skillLevels[sk.id] ?? 0) === 0,
          )
        : undefined;
      const qid = trial?.trialReq;
      if (qid && acceptQuest(state, qid)) {
        const def = getQuestDef(qid);
        this.showToast(state, master?.name ?? '师傅', `试炼：${def?.title ?? qid}`);
      } else {
        this.showToast(state, null, '暂时接不了这活儿。');
      }
    } else if (confirm.id === 'master_teach' && choiceId === 'learn') {
      // 打开职业师授艺面板：允许学习/升级该职业技能
      const master = world.villagers.find((x) => x.masterRole);
      if (master?.masterClass) {
        state.masterTeaching = master.masterClass;
        state.skillsOpen = true;
        state.backpackOpen = false;
        state.interactConfirm = null;
        this.dirty = true;
      }
    } else if (confirm.id === 'master_teach' && choiceId === 'talk') {
      state.interactConfirm = null;
      const v = world.villagers.find((x) => x.masterRole);
      if (v) this.speakNpc(v, state, world);
      this.dirty = true;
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
    } else if (confirm.id === 'shop_menu' && choiceId.startsWith('buy_')) {
      const isMana = choiceId === 'buy_mp';
      const price = isMana ? SHOP.manaPotionPrice : SHOP.potionPrice;
      if (state.gold < price) {
        this.showToast(state, SHOP_NAME, STORY.shopNoGold);
      } else {
        state.gold -= price;
        addItem(state, isMana ? SHOP.manaPotionItem : SHOP.potionItem, 1);
        this.showToast(state, SHOP_NAME, `${isMana ? '回蓝药' : '回血药'}到手。${STORY.shopBought}`);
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

    // 场景名改由居中 SceneTitleBanner 展示，不再挤对话 toast
    if (state.pendingVisitToast) {
      state.pendingVisitToast = null;
    }

    if (input.consumeJustPressed('KeyH', this.prevKeys)) {
      this.usePotion(state);
    }

    // 死亡 / 背包 / 技能面板打开时不处理交互；但已打开的对话框保留可操作
    const player = world.player;
    const modalOpen = !!state.interactConfirm;
    if (!player || state.hp <= 0 || state.backpackOpen || state.skillsOpen) {
      this.clearChannel(state);
      if (!modalOpen && (state.interactHint || state.interactDetail)) {
        state.interactHint = null;
        state.interactDetail = null;
        this.dirty = true;
      }
      this.prevKeys = { ...input.keys };
      return;
    }

    const px = player.position.x;
    const pz = player.position.z;
    const confirm = state.interactConfirm;

    if (confirm) {
      const choiceCount = confirm.choices?.length ?? 0;
      const hint =
        choiceCount > 0
          ? `按 1-${Math.min(4, choiceCount)} 选择 · Esc 取消`
          : '按 F 确认 · Esc 取消';
      this.setHint(state, hint, confirm.body);

      if (confirm.choices && confirm.choices.length > 0) {
        // 数字键 1–4 选择（超过 4 项时请点按钮）
        let picked: string | null = null;
        for (let i = 0; i < 4; i++) {
          const code = `Digit${i + 1}` as const;
          const num = `Numpad${i + 1}` as const;
          if (input.consumeJustPressed(code, this.prevKeys) || input.consumeJustPressed(num, this.prevKeys)) {
            const c = confirm.choices[i];
            if (c) picked = c.id;
            break;
          }
        }
        if (picked) this.resolveChoice(picked, world, state);
        else if (input.consumeJustPressed('Escape', this.prevKeys)) {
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
      const role = this.roleOf(npc);
      let detail = `和${npc.name}说话`;
      if (role) {
        const turnIns = turnInQuestsFor(state, role);
        const offers = offerQuestsFor(state, role);
        if (turnIns.length > 0) detail = `找${npc.name} · 交付任务`;
        else if (offers.length > 0) detail = `找${npc.name} · 接任务`;
        else if (role.startsWith('master_')) detail = `找${npc.name} · 授艺`;
        else if (role === 'smith') detail = `找${npc.name} · 淬刃`;
        else if (role === 'shop') detail = `找${npc.name} · 买药`;
      }
      this.setHint(state, '按 F 键交互', detail);
      if (input.consumeJustPressed('KeyF', this.prevKeys)) {
        if (role === 'smith') this.openSmithMenu(state, world, npc);
        else if (role === 'shop') this.openShopMenu(state, world, npc);
        else if (role) this.openQuestMenu(state, world, npc, role);
        else this.speakNpc(npc, state, world);
      }
    } else {
      this.setHint(state, null, null);
    }

    this.prevKeys = { ...input.keys };
  }
}
