/** 近战战斗：刷怪 / 挥剑扇形判定 / AI 追击 / 受击特效 */
import {
  AdditiveBlending,
  CanvasTexture,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Sprite,
  SpriteMaterial,
  TetrahedronGeometry,
  Vector3,
  type Group,
  type Material,
} from 'three';
import {
  COMBAT,
  MONSTER_SPECS,
  OCTOPUS_BOSS,
  OCTOPUS_BOSS_SPEC,
  SKELETON_SPEC,
} from '../config/combat';
import {
  getBoss,
  getElite,
  getNormals,
  type AttackKind,
  type EnemyArchetype,
  type LootTier,
} from '../config/enemies';
import {
  ELITE_GEAR,
  BOSS_GEAR,
  GEAR,
  computeGearBonuses,
  effectiveMaxHp,
  gearRarityName,
  weaponClassOf,
} from '../config/gear';
import { ISLAND_OCTOPUS, ISLAND_OCTOPUS_LEASH } from '../config/island';
import { INTERACT } from '../config/interact';
import { ITEMS, type ItemId } from '../config/items';
import {
  baseMaxHpForLevel,
  baseMaxManaForLevel,
  EXP_REWARD,
  gainExp,
} from '../config/levels';
import { rollMonsterLoot } from '../config/loot';
import { CRIT_MULT, getWeaponDef } from '../config/progression';
import { PHYS } from '../config/physics';
import {
  ACTION_BAR_SLOTS,
  CLASS_META,
  SKILL_BY_ID,
  SKILL_POINT_PER_KILLS,
  skillCooldown,
  skillDamageMult,
  skillManaCost,
  type SkillDef,
  type WeaponClass,
} from '../config/skills';
import { SHOP } from '../config/shop';
import { expanseOf } from '../config/scene-expanse';
import { clamp, lerp, rand } from '../core/math';
import { makeEnemy, makeProjectileMesh } from '../presentation/EnemyView';
import { PLAYER_SWORD_REST } from '../presentation/PlayerView';
import { makeMonster } from '../presentation/MonsterView';
import { makeSkeleton } from '../presentation/SkeletonView';
import {
  playOctopusAnim,
  spawnOctopusBoss as createOctopusBossView,
  updateOctopusAnim,
  type OctopusRuntime,
} from '../scene/island/octopusBoss';
import { isInLake } from '../scene/plains/query';
import { isInIslandOcean, isInLavaChannel, isOnIce } from '../scene/terrain/height';
import { addItem, pickupGear } from '../world/inventory';
import { noteBossKill, noteHuntKill, noteItemGained } from '../world/quest';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';
import { moveWithCollision, pushOutStatic } from './Physics';

type ReviveHandler = (world: World, state: GameState) => void;
type LootToast = (state: GameState, text: string) => void;

export type MonsterState = 'patrol' | 'chase' | 'attack' | 'hurt' | 'dead';

export interface MonsterEntity {
  mesh: Group;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  state: MonsterState;
  target: Vector3;
  cooldown: number;
  windup: number;
  hurt: number;
  dead: number;
  flash: number;
  knock: Vector3;
  phase: number;
  /** 盗墓骷髅：击杀后掉落可拾取金币 */
  isSkeleton?: boolean;
  droppedLoot?: boolean;
  /** 领地栓绳：出圈不追击/不攻击 */
  homeX?: number;
  homeZ?: number;
  leashR?: number;
  radius?: number;
  hitRadius?: number;
  attackRange?: number;
  detectRadius?: number;
  isOctopusBoss?: boolean;
  /** Blender 骨骼动画运行时 */
  octopusRt?: OctopusRuntime;
  // —— 新增：敌人原型 ——
  /** 敌人显示名 */
  label?: string;
  attackKind?: AttackKind;
  rank?: 'normal' | 'elite' | 'boss';
  lootTier?: LootTier;
  /** 基准攻击间隔（远程/近战共用） */
  baseCooldown?: [number, number];
  projectileSpeed?: number;
  poisonDps?: number;
  poisonDuration?: number;
  /** 视觉基准体型（死亡缩放用） */
  baseScale?: number;
  /** 玩家毒箭施加的中毒状态（poisonDps 复用敌人原型字段） */
  poisonLeft?: number;
  poisonTick?: number;
}

export interface GoldDrop {
  mesh: Mesh;
  amount: number;
  phase: number;
  age: number;
}

interface HitEffect {
  mesh: Mesh;
  life: number;
  max: number;
  vel: Vector3;
  spin: Vector3;
}

interface DamageLabel {
  sprite: Sprite;
  life: number;
  max: number;
}

/** 敌人投射物（远攻/法术/毒液） */
interface Projectile {
  group: Group;
  vel: Vector3;
  life: number;
  damage: number;
  kind: 'ranged' | 'magic' | 'poison';
  poisonDps?: number;
  poisonDuration?: number;
  radius: number;
}

/** 玩家普攻/技能发射的投射物：命中怪物而非玩家 */
interface PlayerProjectile {
  group: Group;
  vel: Vector3;
  life: number;
  damage: number;
  crit: boolean;
  kind: 'ranged' | 'magic' | 'poison';
  radius: number;
  pierce: boolean;
  maxHits: number;
  hit: Set<MonsterEntity>;
  explodeRadius?: number;
  color: number;
  poisonDps?: number;
  poisonDuration?: number;
}

/** 玩家中毒状态（DoT） */
interface PoisonState {
  dps: number;
  left: number;
  tick: number;
}

export class CombatSystem {
  readonly name = 'CombatSystem';

  private monsters: MonsterEntity[] = [];
  private goldDrops: GoldDrop[] = [];
  private hitEffects: HitEffect[] = [];
  private damageLabels: DamageLabel[] = [];
  private invuln = 0;
  private flashLevel = 0;
  private flashColor = '#ff2020';
  private attack = { active: false, t: 0, cooldown: 0, resolved: false };
  private readonly hitParticleGeo = new TetrahedronGeometry(0.28, 0);
  private readonly coinGeo = new CylinderGeometry(0.28, 0.28, 0.08, 10);
  private readonly hitOffset = new Vector3();
  private prevKeys: Record<string, boolean> = {};
  private onRevive: ReviveHandler | null = null;
  private onLootToast: LootToast | null = null;
  private projectiles: Projectile[] = [];
  private playerProjectiles: PlayerProjectile[] = [];
  private spawnDebug: string | null = null;
  /** 技能剩余冷却，key=skill.id */
  private skillCooldowns: Record<string, number> = {};
  private poison: PoisonState = { dps: 0, left: 0, tick: 0 };
  /** UI 点击技能格时使用的最近一帧 world */
  private world: World | null = null;
  /** 战吼/疾风步增益剩余秒数与强度 */
  private buffDamage = { left: 0, value: 0 };
  private buffSpeed = { left: 0, value: 0 };
  /** 当前血条 BOSS（取领地内最近活着的 BOSS） */
  private activeBoss: MonsterEntity | null = null;
  dirty = false;

  /** 最近一次刷怪诊断（排障用，不随 HUD 高频刷新） */
  getSpawnDebug(): string | null {
    return this.spawnDebug;
  }

  bindRevive(handler: ReviveHandler): void {
    this.onRevive = handler;
  }

  bindLootToast(handler: LootToast): void {
    this.onLootToast = handler;
  }

  consumeDirty(): boolean {
    const d = this.dirty;
    this.dirty = false;
    return d;
  }

  getAliveCount(): number {
    let n = 0;
    for (const m of this.monsters) if (m.state !== 'dead') n++;
    return n;
  }

  getFlash(): { level: number; color: string } {
    return { level: this.flashLevel, color: this.flashColor };
  }

  getBossHud(): { name: string; hp: number; maxHp: number } | null {
    const m = this.activeBoss;
    if (!m || m.state === 'dead' || m.hp <= 0) return null;
    return { name: m.label ?? '首领', hp: Math.max(0, m.hp), maxHp: m.maxHp };
  }

  /** 技能冷却表，供 HUD 读取；每帧随快照刷新 */
  getSkillCooldowns(): Readonly<Record<string, number>> {
    return this.skillCooldowns;
  }

  /** 当前攻速增益（疾风步），供 HUD 换算冷却 */
  buffAttackSpeed(): number {
    return this.buffSpeed.left > 0 ? this.buffSpeed.value : 0;
  }

  /** UI 点击动作条：走与键盘一致的释放入口 */
  castSlot(state: GameState, slot: number): void {
    if (!this.world || slot < 0 || slot >= ACTION_BAR_SLOTS || state.hp <= 0) return;
    const cls = weaponClassOf(state.equipped);
    const id = state.skillBarByClass[cls][slot];
    const skill = id ? SKILL_BY_ID[id] : undefined;
    if (skill) this.castSkill(this.world, state, skill);
  }

  reset(world: World, state: GameState): void {
    this.clearEffects(world);
    this.clearProjectiles(world);
    this.clearPlayerProjectiles(world);
    this.skillCooldowns = {};
    this.poison = { dps: 0, left: 0, tick: 0 };
    this.activeBoss = null;
    for (const m of this.monsters) world.worldGroup?.remove(m.mesh);
    this.monsters = [];
    // 账户层（gold/items/weaponTier/quest）保留；仅重置场景战斗态
    const effHp = effectiveMaxHp(state.equipped);
    state.maxHp = Math.max(state.maxHp || COMBAT.playerHP, effHp);
    state.hp = state.maxHp;
    state.kills = 0;
    state.defeated = false;
    this.invuln = 0;
    this.flashLevel = 0;
    this.attack = { active: false, t: 0, cooldown: 0, resolved: false };
    world.jump.vy = 0;
    world.jump.count = 0;
    world.jump.airborne = false;
    world.jump.support = null;
    if (world.slashArc) {
      world.slashArc.visible = false;
      (world.slashArc.material as MeshBasicMaterial).opacity = 0;
    }
    if (world.playerSword) {
      const rest = PLAYER_SWORD_REST;
      world.playerSword.rotation.set(rest.rot.x, rest.rot.y, rest.rot.z);
      world.playerSword.position.set(rest.pos.x, rest.pos.y, rest.pos.z);
    }
    const rig = world.playerRig;
    if (rig) {
      rig.upperArmR.rotation.x = 0;
      rig.upperArmR.rotation.z = -0.22;
      rig.forearmR.rotation.x = -0.12;
    }
    world.playerAttacking = false;
    world.monsterCount = 0;
    if (state.pendingReviveBuff) {
      state.pendingReviveBuff = false;
      this.invuln = 1.2;
    }
    this.spawn(world, state);
  }

  /** 在玩家周围找一个未被水域/熔岩占用的刷怪点 */
  private findSpawnPoint(world: World, state: GameState, ringMax: number, limit: number): { x: number; z: number } {
    const player = world.player;
    const px = player?.position.x ?? 0;
    const pz = player?.position.z ?? 0;
    for (let tries = 0; tries < 12; tries++) {
      const a = rand(0, Math.PI * 2);
      const r = rand(COMBAT.spawnRingMin, ringMax);
      const x = clamp(px + Math.cos(a) * r, -limit, limit);
      const z = clamp(pz + Math.sin(a) * r, -limit, limit);
      const blocked =
        (state.biome === 'plains' && isInLake(world, x, z, 2)) ||
        (state.biome === 'ice' && isOnIce(x, z, 2)) ||
        (state.biome === 'volcano' && isInLavaChannel(x, z, 2)) ||
        (state.biome === 'island' && isInIslandOcean(x, z, 1));
      if (!blocked) return { x, z };
    }
    return { x: rand(-120, 120), z: rand(-120, 120) };
  }

  /** 依据原型生成一只敌人实体 */
  private spawnArchetype(
    world: World,
    state: GameState,
    arch: EnemyArchetype,
    at?: { x: number; z: number },
  ): void {
    const group = world.worldGroup;
    if (!group) return;
    const scale = expanseOf(state.biome);
    const point =
      at ?? this.findSpawnPoint(world, state, COMBAT.spawnRingMax * scale, COMBAT.spawnLimit * scale);
    let x = point.x;
    let z = point.z;
    const colR = PHYS.monsterR * arch.scale;
    const spot = new Vector3(x, 0, z);
    pushOutStatic(world, spot, colR);
    x = spot.x;
    z = spot.z;

    const mesh = makeEnemy(arch);
    mesh.position.set(x, world.surfaceHeightAt(x, z), z);
    group.add(mesh);
    const hp = Math.round(rand(arch.spec.hp[0], arch.spec.hp[1]));
    const isBoss = arch.rank === 'boss';
    this.monsters.push({
      mesh,
      hp,
      maxHp: hp,
      damage: Math.round(rand(arch.spec.dmg[0], arch.spec.dmg[1])),
      speed: rand(arch.spec.speed[0], arch.spec.speed[1]),
      state: isBoss ? 'patrol' : 'patrol',
      target: new Vector3(rand(-150, 150) * scale, 0, rand(-150, 150) * scale),
      cooldown: rand(0.4, 1.2),
      windup: 0,
      hurt: 0,
      dead: 0,
      flash: 0,
      knock: new Vector3(),
      phase: rand(0, 6.28),
      label: arch.name,
      attackKind: arch.attack,
      rank: arch.rank,
      lootTier: arch.loot,
      baseCooldown: COMBAT.monsterCooldown,
      projectileSpeed: arch.projectileSpeed,
      poisonDps: arch.poisonDps,
      poisonDuration: arch.poisonDuration,
      radius: colR,
      hitRadius: 1 * arch.scale,
      attackRange: arch.attackRange,
      detectRadius: arch.detectRadius,
      ...(isBoss ? { homeX: x, homeZ: z, leashR: arch.leashR ?? 48 } : {}),
      baseScale: arch.scale,
    });
  }

  private spawnRingLimit(world: World, state: GameState): number {
    const player = world.player;
    if (!player || !world.bounds) return COMBAT.spawnRingMax;
    const xLimit = Math.abs(world.bounds.maxX) - Math.abs(player.position.x);
    const zLimit = Math.abs(world.bounds.maxZ) - Math.abs(player.position.z);
    return Math.max(20, Math.min(COMBAT.spawnRingMax * expanseOf(state.biome), xLimit, zLimit));
  }

  spawn(world: World, state: GameState): void {
    if (state.biome === 'village') {
      world.monsterCount = 0;
      this.spawnDebug = null;
      return;
    }
    const player = world.player;
    const group = world.worldGroup;
    if (!player || !group) {
      this.spawnDebug = 'spawn skipped: player/worldGroup missing';
      return;
    }
    const scale = expanseOf(state.biome);
    const ringMax = this.spawnRingLimit(world, state);
    const boundLimit = world.bounds ? Math.min(world.bounds.maxX, world.bounds.maxZ) : COMBAT.spawnLimit;

    const normals = getNormals(state.biome);
    const elite = getElite(state.biome);
    const boss = getBoss(state.biome);
    if (normals.length === 0 && !elite && !boss) {
      this.spawnDebug = `spawn skipped: no enemy archetypes for biome=${state.biome}`;
      return;
    }

    // 海岛：沿用章鱼 BOSS 专属逻辑，普通怪仍按原型/旧表生成
    if (state.biome === 'island' && normals.length === 0) {
      const spec = MONSTER_SPECS[state.biome];
      const count = Math.floor(rand(COMBAT.spawnMin, COMBAT.spawnMax + 1));
      for (let i = 0; i < count; i++) {
        const point = this.findSpawnPoint(world, state, ringMax, boundLimit);
        const spot = new Vector3(point.x, 0, point.z);
        pushOutStatic(world, spot, PHYS.monsterR);
        const mesh = makeMonster(spec);
        mesh.position.set(spot.x, world.surfaceHeightAt(spot.x, spot.z), spot.z);
        group.add(mesh);
        const hp = Math.round(rand(spec.hp[0], spec.hp[1]));
        this.monsters.push({
          mesh, hp, maxHp: hp,
          damage: Math.round(rand(spec.dmg[0], spec.dmg[1])),
          speed: rand(spec.speed[0], spec.speed[1]),
          state: 'patrol',
          target: new Vector3(rand(-150, 150), 0, rand(-150, 150)),
          cooldown: rand(0, 1), windup: 0, hurt: 0, dead: 0, flash: 0,
          knock: new Vector3(), phase: rand(0, 6.28),
          label: '海岛兽', attackKind: 'melee', rank: 'normal', lootTier: 'normal',
          baseCooldown: COMBAT.monsterCooldown, baseScale: 1,
        });
      }
      this.spawnOctopusBoss(world);
      world.monsterCount = this.getAliveCount();
      this.spawnDebug = `island legacy: ${count} normal + octopus boss`;
      return;
    }

    // 每场景：3 种普通怪混合刷（数量按倍率小幅增加）
    const count = Math.floor(rand(COMBAT.spawnMin, COMBAT.spawnMax + 1)) + (scale > 1 ? 2 : 0);
    for (let i = 0; i < count; i++) {
      const arch = normals[i % Math.max(1, normals.length)];
      if (arch) this.spawnArchetype(world, state, arch);
    }
    // 1 只精英 + 1 只 BOSS（固定领地）
    if (elite) this.spawnArchetype(world, state, elite);
    if (boss) this.spawnArchetype(world, state, boss);
    world.monsterCount = this.getAliveCount();
    this.spawnDebug = `${state.biome}: ${count} normal + ${elite ? 1 : 0} elite + ${boss ? 1 : 0} boss → alive=${this.getAliveCount()}`;
  }

  /** 海岛章鱼 BOSS：固定领地，出圈脱战（优先 Blender 骨骼 GLB） */
  spawnOctopusBoss(world: World): void {
    const group = world.worldGroup;
    if (!group) return;
    const x = ISLAND_OCTOPUS.x;
    const z = ISLAND_OCTOPUS.z;
    const octopusRt = createOctopusBossView();
    const mesh = octopusRt.root;
    // GLB 体型略小于原程序化球模，放大以匹配碰撞半径观感
    if (octopusRt.mixer) mesh.scale.setScalar(1.35);
    mesh.position.set(x, Math.max(world.surfaceHeightAt(x, z) - 0.5, 0.2), z);
    group.add(mesh);
    playOctopusAnim(octopusRt, 'idle', 0);
    const hp = Math.round(rand(OCTOPUS_BOSS_SPEC.hp[0], OCTOPUS_BOSS_SPEC.hp[1]));
    this.monsters.push({
      mesh,
      hp,
      maxHp: hp,
      damage: Math.round(rand(OCTOPUS_BOSS_SPEC.dmg[0], OCTOPUS_BOSS_SPEC.dmg[1])),
      speed: rand(OCTOPUS_BOSS_SPEC.speed[0], OCTOPUS_BOSS_SPEC.speed[1]),
      state: 'patrol',
      target: new Vector3(x, 0, z),
      cooldown: 0.8,
      windup: 0,
      hurt: 0,
      dead: 0,
      flash: 0,
      knock: new Vector3(),
      phase: rand(0, 6.28),
      homeX: x,
      homeZ: z,
      leashR: ISLAND_OCTOPUS_LEASH,
      radius: OCTOPUS_BOSS.radius,
      hitRadius: OCTOPUS_BOSS.hitRadius,
      attackRange: OCTOPUS_BOSS.attackRange,
      detectRadius: OCTOPUS_BOSS.detectRadius,
      isOctopusBoss: true,
      octopusRt,
      label: '海岛章鱼王',
      attackKind: 'magic',
      rank: 'boss',
      lootTier: 'boss',
      baseCooldown: COMBAT.monsterCooldown,
      projectileSpeed: 18,
    });
  }

  /** 盗墓：在坟前刷一只立即追击的骷髅 */
  spawnSkeleton(world: World, x: number, z: number): void {
    const group = world.worldGroup;
    if (!group) return;
    const spot = new Vector3(x, 0, z);
    pushOutStatic(world, spot, PHYS.monsterR);
    const mesh = makeSkeleton();
    mesh.position.set(spot.x, world.surfaceHeightAt(spot.x, spot.z), spot.z);
    group.add(mesh);
    const hp = Math.round(rand(SKELETON_SPEC.hp[0], SKELETON_SPEC.hp[1]));
    this.monsters.push({
      mesh,
      hp,
      maxHp: hp,
      damage: Math.round(rand(SKELETON_SPEC.dmg[0], SKELETON_SPEC.dmg[1])),
      speed: rand(SKELETON_SPEC.speed[0], SKELETON_SPEC.speed[1]),
      state: 'chase',
      target: new Vector3(spot.x, 0, spot.z),
      cooldown: 0.35,
      windup: 0,
      hurt: 0,
      dead: 0,
      flash: 0,
      knock: new Vector3(),
      phase: rand(0, 6.28),
      isSkeleton: true,
      droppedLoot: false,
      label: '盗墓骷髅',
      attackKind: 'melee',
      rank: 'normal',
      lootTier: 'normal',
      baseCooldown: COMBAT.monsterCooldown,
      baseScale: 1,
    });
    world.monsterCount = this.getAliveCount();
  }

  update(
    dt: number,
    world: World,
    state: GameState,
    time: number,
    keys: Record<string, boolean>,
  ): void {
    this.world = world;
    if (state.cutsceneLock) {
      this.prevKeys = { ...keys };
      world.playerAttacking = false;
      return;
    }
    if (keys.KeyB && !this.prevKeys.KeyB) {
      state.backpackOpen = !state.backpackOpen;
      if (state.backpackOpen) {
        state.skillsOpen = false;
        state.masterTeaching = null;
      }
      this.dirty = true;
    }
    if (keys.KeyT && !this.prevKeys.KeyT) {
      state.skillsOpen = !state.skillsOpen;
      if (state.skillsOpen) {
        state.backpackOpen = false;
        // 用 T 键打开视为「自学」，不能学习新技能
        state.masterTeaching = null;
      } else {
        state.masterTeaching = null;
      }
      this.dirty = true;
    }
    if (keys.Escape && !this.prevKeys.Escape && (state.backpackOpen || state.skillsOpen)) {
      state.backpackOpen = false;
      state.skillsOpen = false;
      state.masterTeaching = null;
      this.dirty = true;
    }
    const canAct = !state.editorMode && !state.backpackOpen && !state.skillsOpen;
    if (canAct && keys.KeyJ && !this.prevKeys.KeyJ) this.startAttack(world, state);
    if (canAct) {
      // 暗黑式 1–4 技能栏快捷键
      const slotKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
      for (let i = 0; i < ACTION_BAR_SLOTS; i++) {
        if (keys[slotKeys[i]] && !this.prevKeys[slotKeys[i]]) this.castSlot(state, i);
      }
      // 兼容旧操作：K/L = 动作条前两格
      if (keys.KeyK && !this.prevKeys.KeyK) this.castSlot(state, 0);
      if (keys.KeyL && !this.prevKeys.KeyL) this.castSlot(state, 1);
      // Q 血瓶 / E 蓝瓶
      if (keys.KeyQ && !this.prevKeys.KeyQ && state.hp > 0 && state.hp < state.maxHp) {
        if ((state.items.potion_hp ?? 0) > 0) {
          state.items.potion_hp!--;
          if (state.items.potion_hp! <= 0) delete state.items.potion_hp;
          state.hp = Math.min(state.maxHp, state.hp + SHOP.potionHeal);
          this.dirty = true;
        }
      }
      if (keys.KeyE && !this.prevKeys.KeyE && state.hp > 0 && state.mana < state.maxMana) {
        if ((state.items.potion_mp ?? 0) > 0) {
          state.items.potion_mp!--;
          if (state.items.potion_mp! <= 0) delete state.items.potion_mp;
          state.mana = Math.min(state.maxMana, state.mana + SHOP.manaPotionHeal);
          this.dirty = true;
        }
      }
    }
    if (keys.KeyR && !this.prevKeys.KeyR) this.revive(world, state);
    this.tickResources(dt, state);
    this.prevKeys = { ...keys };
    if (world.playerSword) {
      world.playerSword.visible = weaponClassOf(state.equipped) === 'warrior';
    }

    this.updateCooldowns(dt);
    this.updateAttack(dt, world, state);
    this.updateMonsters(dt, world, state, time);
    this.updateProjectiles(dt, world, state);
    this.updatePlayerProjectiles(dt, world, state);
    this.updatePoison(dt, state);
    this.updateGoldDrops(dt, world, state, time);
    this.updateEffects(dt, world);
    this.updateActiveBoss(world);
    world.playerAttacking = this.attack.active;
    world.monsterCount = this.getAliveCount();
  }

  private updateCooldowns(dt: number): void {
    for (const id of Object.keys(this.skillCooldowns)) {
      const left = (this.skillCooldowns[id] ?? 0) - dt;
      if (left <= 0) delete this.skillCooldowns[id];
      else this.skillCooldowns[id] = left;
    }
  }

  /** 法力回复、职业切换时上限重算、增益计时 */
  private tickResources(dt: number, state: GameState): void {
    const cls = weaponClassOf(state.equipped);
    const maxMana = 80 + CLASS_META[cls].manaBonus;
    if (state.maxMana !== maxMana) {
      state.maxMana = maxMana;
      state.mana = Math.min(state.mana, maxMana);
    }
    if (state.hp > 0 && state.mana < maxMana) {
      state.mana = Math.min(maxMana, state.mana + CLASS_META[cls].manaRegen * dt);
    }
    if (this.buffDamage.left > 0) this.buffDamage.left -= dt;
    if (this.buffSpeed.left > 0) this.buffSpeed.left -= dt;
  }

  /** 中毒 DoT：每秒跳一次，无视无敌帧但受未死亡限制 */
  private updatePoison(dt: number, state: GameState): void {
    if (this.poison.left <= 0 || state.hp <= 0) return;
    this.poison.left -= dt;
    this.poison.tick += dt;
    if (this.poison.tick >= 0.5) {
      this.poison.tick -= 0.5;
      const amount = Math.max(1, Math.round(this.poison.dps * 0.5));
      state.hp = Math.max(0, state.hp - amount);
      this.screenFlash('#7ce04a', 0.14);
      this.onLootToast?.(state, `中毒 -${amount}`);
      this.dirty = true;
      if (state.hp <= 0) state.defeated = true;
    }
    if (this.poison.left <= 0) this.poison.dps = 0;
  }

  private applyPoison(dps: number, duration: number): void {
    // 取更强毒，刷新持续时间
    if (dps >= this.poison.dps) this.poison.dps = dps;
    this.poison.left = Math.max(this.poison.left, duration);
  }

  /** 投射物飞行、命中玩家判定 */
  private updateProjectiles(dt: number, world: World, state: GameState): void {
    const player = world.player;
    if (!player) return;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!;
      p.life -= dt;
      p.group.position.addScaledVector(p.vel, dt);
      if (p.kind !== 'ranged') p.group.rotation.y += dt * 6;
      const px = player.position.x;
      const py = player.position.y + 1.2;
      const pz = player.position.z;
      const hit =
        Math.hypot(p.group.position.x - px, p.group.position.z - pz) < p.radius + 1.4 &&
        Math.abs(p.group.position.y - py) < 2.2;
      if (hit && state.hp > 0) {
        this.damagePlayer(world, state, p.damage, p.group.position);
        if (p.kind === 'poison' && p.poisonDps) {
          this.applyPoison(p.poisonDps, p.poisonDuration ?? 4);
        }
      }
      if (hit || p.life <= 0) {
        this.disposeProjectile(world, p.group);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private clearProjectiles(world: World): void {
    for (const p of this.projectiles) this.disposeProjectile(world, p.group);
    this.projectiles = [];
  }

  /** 敌人发射投射物：朝玩家当前位置（含少量预判） */
  private fireProjectile(
    world: World,
    m: MonsterEntity,
    kind: 'ranged' | 'magic' | 'poison',
    px: number,
    pz: number,
  ): void {
    const group = makeProjectileMesh(kind);
    const origin = m.mesh.position.clone();
    origin.y += 1.6 * (m.baseScale ?? 1);
    group.position.copy(origin);
    world.scene.add(group);

    const speed = m.projectileSpeed ?? (kind === 'magic' ? 19 : 24);
    // 简单预判：朝玩家方向，纵向抬高一点做抛物观感
    const dir = new Vector3(px - origin.x, 0, pz - origin.z).normalize();
    const vel = new Vector3(dir.x * speed, kind === 'ranged' ? 2.5 : 1.2, dir.z * speed);
    this.projectiles.push({
      group,
      vel,
      life: 2.6,
      damage: m.damage,
      kind,
      poisonDps: kind === 'poison' ? m.poisonDps : undefined,
      poisonDuration: kind === 'poison' ? m.poisonDuration : undefined,
      radius: kind === 'magic' ? 0.6 : 0.4,
    });
  }

  private updateActiveBoss(world: World): void {
    const player = world.player;
    if (!player) return;
    let best: MonsterEntity | null = null;
    let bestD = Infinity;
    for (const m of this.monsters) {
      if (m.rank !== 'boss' || m.state === 'dead' || m.hp <= 0) continue;
      const d = Math.hypot(
        m.mesh.position.x - player.position.x,
        m.mesh.position.z - player.position.z,
      );
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    const next = bestD <= (best?.detectRadius ?? 0) * 1.3 ? best : null;
    if (next !== this.activeBoss) {
      this.activeBoss = next;
      this.dirty = true;
    }
  }

  private startAttack(world: World, state: GameState): void {
    if (this.attack.active || this.attack.cooldown > 0 || state.hp <= 0) return;
    const cls = weaponClassOf(state.equipped);
    if (cls === 'warrior') {
      this.attack.active = true;
      this.attack.t = 0;
      this.attack.resolved = false;
      if (world.slashArc) world.slashArc.visible = true;
      return;
    }
    // 法师/游侠普攻：即时发射投射物，剑只做持握动作
    this.firePlayerBasic(world, state, cls);
    const speed = 1 + computeGearBonuses(state.equipped).attackSpeed;
    this.attack.cooldown = (cls === 'mage' ? 0.5 : 0.36) / speed;
  }

  private firePlayerBasic(world: World, state: GameState, cls: WeaponClass): void {
    const { dmg, crit } = this.rollDamage(state);
    this.spawnPlayerProjectile(world, {
      damage: dmg,
      crit,
      kind: cls === 'mage' ? 'magic' : 'ranged',
      speed: cls === 'mage' ? 27 : 38,
      range: cls === 'mage' ? 32 : 42,
      radius: cls === 'mage' ? 0.7 : 0.5,
      color: cls === 'mage' ? 0x9fc0ff : 0xe8e0a8,
      pierce: false,
      maxHits: 1,
    });
  }

  private revive(world: World, state: GameState): void {
    if (state.hp > 0) return;
    if (this.onRevive) {
      this.onRevive(world, state);
      return;
    }
    state.hp = effectiveMaxHp(state.equipped);
    state.mana = state.maxMana;
    state.defeated = false;
    this.invuln = 1.2;
    world.jump.vy = 0;
    world.jump.count = 0;
    world.jump.airborne = false;
    world.jump.support = null;
  }

  /** 复活后由 Game 在切村完成后调用 */
  finishRevive(state: GameState): void {
    state.maxHp = effectiveMaxHp(state.equipped);
    state.hp = state.maxHp;
    state.maxMana = 80 + CLASS_META[weaponClassOf(state.equipped)].manaBonus;
    state.mana = state.maxMana;
    this.skillCooldowns = {};
    this.buffDamage = { left: 0, value: 0 };
    this.buffSpeed = { left: 0, value: 0 };
    state.defeated = false;
    this.invuln = 1.2;
  }

  private updateAttack(dt: number, world: World, state: GameState): void {
    if (this.attack.cooldown > 0) this.attack.cooldown -= dt;
    if (this.invuln > 0) this.invuln -= dt;

    const sword = world.playerSword;
    const slash = world.slashArc;
    const rig = world.playerRig;
    const rest = PLAYER_SWORD_REST;
    if (!this.attack.active) {
      if (slash) slash.visible = false;
      if (sword) {
        const k = clamp(dt * 12, 0, 1);
        sword.rotation.x = lerp(sword.rotation.x, rest.rot.x, k);
        sword.rotation.y = lerp(sword.rotation.y, rest.rot.y, k);
        sword.rotation.z = lerp(sword.rotation.z, rest.rot.z, k);
        sword.position.x = lerp(sword.position.x, rest.pos.x, k);
        sword.position.y = lerp(sword.position.y, rest.pos.y, k);
        sword.position.z = lerp(sword.position.z, rest.pos.z, k);
      }
      return;
    }

    this.attack.t += dt;
    const p = clamp(this.attack.t / COMBAT.attackDuration, 0, 1);
    if (slash) {
      slash.visible = true;
      slash.rotation.y = lerp(-0.55, 0.55, p);
      slash.scale.setScalar(lerp(0.85, 1.12, p));
      (slash.material as MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.8;
    }
    if (rig) {
      const sweep = Math.sin(p * Math.PI);
      rig.upperArmR.rotation.z = -0.22 - 0.35 + 1.55 * p;
      rig.upperArmR.rotation.x = -0.55 * sweep;
      rig.forearmR.rotation.x = -0.12 - 0.4 * sweep;
    }
    if (sword) {
      sword.rotation.z = rest.rot.z - 0.4 + 1.5 * p;
      sword.rotation.x = rest.rot.x + Math.sin(p * Math.PI) * 0.45;
    }

    if (
      !this.attack.resolved &&
      this.attack.t >= COMBAT.attackHitStart &&
      this.attack.t <= COMBAT.attackHitEnd
    ) {
      this.resolveAttack(world, state);
      this.attack.resolved = true;
    }
    if (this.attack.t >= COMBAT.attackDuration) {
      this.attack.active = false;
      this.attack.cooldown = COMBAT.attackCooldown / (1 + computeGearBonuses(state.equipped).attackSpeed);
      if (slash) slash.visible = false;
    }
  }

  private resolveAttack(world: World, state: GameState): void {
    const player = world.player;
    if (!player) return;
    let hitAny = false;
    const px = player.position.x;
    const pz = player.position.z;
    const { dmg, crit } = this.rollDamage(state);

    for (const m of this.monsters) {
      if (m.state === 'dead') continue;
      const dx = m.mesh.position.x - px;
      const dz = m.mesh.position.z - pz;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const hitPad = m.hitRadius ?? 1;
      if (dist > COMBAT.attackRange + hitPad) continue;
      let diff = Math.atan2(dx, dz) - world.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > COMBAT.attackHalfAngle) continue;
      this.dealMonsterDamage(world, state, m, dmg, crit, 7, crit ? 0xffcf4d : 0xff7a3c);
      hitAny = true;
    }
    if (hitAny) this.screenFlash('#7df0ff', 0.1);
  }

  /** 当前武器档位 + 装备加成后的单次伤害 */
  private rollDamage(state: GameState, mult = 1): { dmg: number; crit: boolean } {
    const weapon = getWeaponDef(state.weaponTier);
    const gear = computeGearBonuses(state.equipped);
    const crit = Math.random() < Math.min(0.8, weapon.critChance + gear.critAdd);
    const buff = this.buffDamage.left > 0 ? 1 + this.buffDamage.value : 1;
    const dmg = Math.max(
      1,
      Math.round(
        (rand(weapon.damage[0], weapon.damage[1]) + gear.damageAdd) *
          mult *
          (1 + gear.damagePct) *
          buff *
          (crit ? CRIT_MULT : 1),
      ),
    );
    return { dmg, crit };
  }

  /** 怪物受伤统一入口：特效、击退、击杀掉落 */
  private dealMonsterDamage(
    world: World,
    state: GameState,
    m: MonsterEntity,
    dmg: number,
    crit: boolean,
    knockStrength: number,
    color: number,
  ): void {
    if (m.state === 'dead' || m.hp <= 0) return;
    const player = world.player;
    m.hp -= dmg;
    m.flash = 0.22;
    m.hurt = COMBAT.hurtDuration;
    if (player) {
      const dx = m.mesh.position.x - player.position.x;
      const dz = m.mesh.position.z - player.position.z;
      const len = Math.max(0.001, Math.sqrt(dx * dx + dz * dz));
      const knock = m.isOctopusBoss ? knockStrength * 0.5 : knockStrength;
      m.knock.set((dx / len) * knock, 0, (dz / len) * knock);
    }
    this.spawnHitEffect(
      world,
      m.mesh.position.clone().add(this.hitOffset.set(0, m.isOctopusBoss ? 4 : 1.5, 0)),
      color,
      crit ? 14 : 9,
    );
    this.makeDamageLabel(world, m.mesh.position, dmg, crit);
    // 吸血：按实际造成伤害回血，不超过生命上限
    const steal = computeGearBonuses(state.equipped).lifesteal;
    if (steal > 0 && state.hp > 0 && state.hp < state.maxHp) {
      const heal = Math.min(state.maxHp - state.hp, Math.max(1, Math.round(dmg * steal)));
      state.hp += heal;
      this.dirty = true;
    }
    if (m.hp <= 0) this.killMonster(world, state, m);
  }

  private killMonster(world: World, state: GameState, m: MonsterEntity): void {
    m.state = 'dead';
    m.dead = 0;
    state.kills++;
    // 技能点：主要来源是升级与任务；击杀仅少量累积，避免技能过早全满
    const pointGain = m.rank === 'boss' ? 3 : m.rank === 'elite' ? 1 : 0;
    if (pointGain > 0) {
      state.skillPointProgress += pointGain;
      while (state.skillPointProgress >= SKILL_POINT_PER_KILLS) {
        state.skillPointProgress -= SKILL_POINT_PER_KILLS;
        state.skillPoints += 1;
        this.onLootToast?.(state, '领悟技能点 +1（去找职业师授艺）');
      }
    }
    // 经验：普通 / 精英 / BOSS 分档
    const expGain = m.isSkeleton
      ? EXP_REWARD.skeleton
      : m.rank === 'boss'
        ? EXP_REWARD.boss
        : m.rank === 'elite'
          ? EXP_REWARD.elite
          : EXP_REWARD.normal;
    this.grantExp(state, expGain);
    this.dirty = true;
    if (m.isSkeleton && !m.droppedLoot) {
      m.droppedLoot = true;
      this.spawnGoldDrop(world, m.mesh.position.x, m.mesh.position.z);
    } else if (!m.isSkeleton) {
      this.grantMonsterLoot(state, m.lootTier ?? 'normal');
      this.grantGearDrop(state, m);
      noteHuntKill(state, state.biome);
      if (m.rank === 'boss') noteBossKill(state, state.biome);
      if (m.isOctopusBoss) {
        state.gold += 25;
        this.onLootToast?.(state, '击败章鱼怪！额外金币+25');
        this.dirty = true;
      }
      if (m.rank === 'boss' && this.activeBoss === m) {
        this.activeBoss = null;
        this.dirty = true;
      }
    }
  }

  /** 给予经验并处理升级：提升生命/法力上限并回满增量 */
  private grantExp(state: GameState, amount: number): void {
    if (amount <= 0) return;
    const res = gainExp(state.level, state.exp, amount);
    state.exp = res.exp;
    if (res.levelsGained <= 0) return;
    state.level = res.level;
    const hpBefore = state.maxHp;
    // 等级带来的基础生命上限成长（装备加成由 effectiveMaxHp 单独叠加）
    const baseHp = baseMaxHpForLevel(state.level);
    state.maxHp = Math.max(state.maxHp, baseHp);
    state.hp = Math.min(state.maxHp, state.hp + (state.maxHp - hpBefore));
    const manaBefore = state.maxMana;
    const cls = weaponClassOf(state.equipped);
    state.maxMana = baseMaxManaForLevel(state.level) + CLASS_META[cls].manaBonus;
    state.mana = Math.min(state.maxMana, state.mana + (state.maxMana - manaBefore));
    // 升级赠送 1 技能点
    state.skillPoints += res.levelsGained;
    this.onLootToast?.(state, `升级！Lv ${state.level} · 生命/法力上限提升 · 技能点 +${res.levelsGained}`);
    this.dirty = true;
  }

  /** 释放动作条技能：检查等级/冷却/法力，按效果分支结算 */
  private castSkill(world: World, state: GameState, skill: SkillDef): void {
    const player = world.player;
    if (!player || state.hp <= 0) return;
    const level = state.skillLevels[skill.id] ?? 0;
    if (level <= 0) return;
    if ((this.skillCooldowns[skill.id] ?? 0) > 0) return;
    const cost = skillManaCost(skill, level);
    if (state.mana < cost) return;

    state.mana -= cost;
    const speed = 1 + computeGearBonuses(state.equipped).attackSpeed + this.buffAttackSpeed();
    this.skillCooldowns[skill.id] = skillCooldown(skill, level) / speed;
    this.dirty = true;

    const { dmg, crit } = this.rollDamage(state, skillDamageMult(skill, level));
    const flash = `#${skill.color.toString(16).padStart(6, '0')}`;
    switch (skill.effect) {
      case 'cleave':
      case 'frostnova': {
        const radius = skill.radius ?? 6;
        for (const m of this.monsters) {
          if (m.state === 'dead') continue;
          const d = Math.hypot(
            m.mesh.position.x - player.position.x,
            m.mesh.position.z - player.position.z,
          );
          if (d > radius + (m.hitRadius ?? 1)) continue;
          this.dealMonsterDamage(world, state, m, dmg, crit, 10, skill.color);
          if (skill.poisonDps && m.hp > 0) {
            m.poisonDps = skill.poisonDps;
            m.poisonLeft = skill.poisonDuration ?? 4;
            m.poisonTick = 0;
          }
        }
        const at = player.position.clone();
        at.y = world.surfaceHeightAt(at.x, at.z) + 0.6;
        this.spawnHitEffect(world, at, skill.color, 22);
        this.screenFlash(flash, 0.14);
        break;
      }
      case 'warcry': {
        const radius = skill.radius ?? 7;
        for (const m of this.monsters) {
          if (m.state === 'dead') continue;
          const d = Math.hypot(
            m.mesh.position.x - player.position.x,
            m.mesh.position.z - player.position.z,
          );
          if (d > radius + (m.hitRadius ?? 1)) continue;
          this.dealMonsterDamage(world, state, m, dmg, crit, 14, skill.color);
        }
        if (skill.heal) state.hp = Math.min(state.maxHp, state.hp + skill.heal);
        if (skill.buffDuration) this.buffDamage = { left: skill.buffDuration, value: skill.buffValue ?? 0.2 };
        const at = player.position.clone();
        at.y = world.surfaceHeightAt(at.x, at.z) + 0.8;
        this.spawnHitEffect(world, at, skill.color, 30);
        this.screenFlash(flash, 0.2);
        break;
      }
      case 'charge': {
        const dx = Math.sin(world.yaw);
        const dz = Math.cos(world.yaw);
        const steps = Math.max(1, Math.ceil(skill.range / 2));
        const step = skill.range / steps;
        const hit = new Set<MonsterEntity>();
        for (let i = 0; i < steps; i++) {
          moveWithCollision(world, player.position, dx * step, dz * step, PHYS.playerR, player);
          for (const m of this.monsters) {
            if (m.state === 'dead' || hit.has(m)) continue;
            const d = Math.hypot(
              m.mesh.position.x - player.position.x,
              m.mesh.position.z - player.position.z,
            );
            if (d > (skill.radius ?? 2.2) + (m.hitRadius ?? 1)) continue;
            hit.add(m);
            this.dealMonsterDamage(world, state, m, dmg, crit, 12, skill.color);
          }
          const at = player.position.clone();
          at.y = world.surfaceHeightAt(at.x, at.z) + 0.7;
          this.spawnHitEffect(world, at, skill.color, 3);
        }
        this.screenFlash(flash, 0.16);
        break;
      }
      case 'blink':
      case 'dash': {
        const dx = Math.sin(world.yaw);
        const dz = Math.cos(world.yaw);
        const steps = Math.max(1, Math.ceil(skill.range / 1.5));
        for (let i = 0; i < steps; i++) {
          moveWithCollision(
            world,
            player.position,
            (dx * skill.range) / steps,
            (dz * skill.range) / steps,
            PHYS.playerR,
            player,
          );
        }
        const at = player.position.clone();
        at.y = world.surfaceHeightAt(at.x, at.z) + 0.9;
        this.spawnHitEffect(world, at, skill.color, 18);
        if (skill.effect === 'blink') {
          const radius = skill.radius ?? 4;
          for (const m of this.monsters) {
            if (m.state === 'dead') continue;
            const d = Math.hypot(
              m.mesh.position.x - player.position.x,
              m.mesh.position.z - player.position.z,
            );
            if (d > radius + (m.hitRadius ?? 1)) continue;
            this.dealMonsterDamage(world, state, m, dmg, crit, 8, skill.color);
          }
        } else if (skill.buffDuration) {
          this.buffSpeed = { left: skill.buffDuration, value: skill.buffValue ?? 0.35 };
        }
        this.screenFlash(flash, 0.14);
        break;
      }
      case 'multishot': {
        const shots = skill.shots ?? 5;
        const spread = 0.72;
        for (let i = 0; i < shots; i++) {
          const offset = shots === 1 ? 0 : (i / (shots - 1) - 0.5) * spread;
          this.spawnPlayerProjectile(world, {
            damage: dmg,
            crit,
            kind: skill.color === 0xb69cff ? 'magic' : 'ranged',
            speed: 36,
            range: skill.range,
            radius: skill.radius ?? 0.6,
            color: skill.color,
            pierce: false,
            maxHits: 1,
            yawOffset: offset,
          });
        }
        break;
      }
      case 'fireball': {
        this.spawnPlayerProjectile(world, {
          damage: dmg,
          crit,
          kind: 'magic',
          speed: 22,
          range: skill.range,
          radius: 0.7,
          color: skill.color,
          pierce: false,
          maxHits: 1,
          explodeRadius: skill.radius ?? 4,
        });
        break;
      }
      case 'pierce':
      case 'poisonarrow': {
        this.spawnPlayerProjectile(world, {
          damage: dmg,
          crit,
          kind: skill.effect === 'poisonarrow' ? 'poison' : 'ranged',
          speed: skill.effect === 'poisonarrow' ? 32 : 40,
          range: skill.range,
          radius: skill.radius ?? 0.9,
          color: skill.color,
          pierce: skill.effect === 'pierce',
          maxHits: 5,
          poisonDps: skill.poisonDps,
          poisonDuration: skill.poisonDuration,
        });
        break;
      }
    }
  }

  private spawnPlayerProjectile(
    world: World,
    opts: {
      damage: number;
      crit: boolean;
      kind: 'ranged' | 'magic' | 'poison';
      speed: number;
      range: number;
      radius: number;
      color: number;
      pierce: boolean;
      maxHits: number;
      explodeRadius?: number;
      poisonDps?: number;
      poisonDuration?: number;
      /** 相对角色朝向的水平偏角（多重射击扇形） */
      yawOffset?: number;
    },
  ): void {
    const player = world.player;
    if (!player) return;
    const group = makeProjectileMesh(opts.kind);
    group.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as MeshBasicMaterial;
      mat?.color?.setHex(opts.color);
    });
    const origin = player.position.clone();
    origin.y += 1.35;
    group.position.copy(origin);
    world.scene.add(group);
    const yaw = world.yaw + (opts.yawOffset ?? 0);
    const dir = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    this.playerProjectiles.push({
      group,
      vel: dir.multiplyScalar(opts.speed),
      life: opts.range / opts.speed + 0.25,
      damage: opts.damage,
      crit: opts.crit,
      kind: opts.kind,
      radius: opts.radius,
      pierce: opts.pierce,
      maxHits: opts.maxHits,
      hit: new Set<MonsterEntity>(),
      explodeRadius: opts.explodeRadius,
      color: opts.color,
      poisonDps: opts.poisonDps,
      poisonDuration: opts.poisonDuration,
    });
  }

  /** 玩家投射物：普攻/穿透箭命中单体，火球在命中点范围爆裂 */
  private updatePlayerProjectiles(dt: number, world: World, state: GameState): void {
    for (let i = this.playerProjectiles.length - 1; i >= 0; i--) {
      const p = this.playerProjectiles[i]!;
      p.life -= dt;
      p.group.position.addScaledVector(p.vel, dt);
      if (p.kind !== 'ranged') p.group.rotation.y += dt * 7;
      let consumed = false;

      if (p.explodeRadius) {
        const target = this.monsters.find(
          (m) =>
            m.state !== 'dead' &&
            Math.hypot(
              m.mesh.position.x - p.group.position.x,
              m.mesh.position.z - p.group.position.z,
            ) <
              p.radius + (m.hitRadius ?? 1),
        );
        if (target) {
          this.explodeAt(world, state, p.group.position, p.explodeRadius, p.damage, p.crit, p.color);
          consumed = true;
        }
      } else {
        for (const m of this.monsters) {
          if (m.state === 'dead' || p.hit.has(m)) continue;
          const d = Math.hypot(
            m.mesh.position.x - p.group.position.x,
            m.mesh.position.z - p.group.position.z,
          );
          if (d > p.radius + (m.hitRadius ?? 1)) continue;
          p.hit.add(m);
          this.dealMonsterDamage(world, state, m, p.damage, p.crit, p.pierce ? 5 : 7, p.color);
          if (p.poisonDps) {
            m.poisonDps = p.poisonDps;
            m.poisonLeft = p.poisonDuration ?? 4;
            m.poisonTick = 0;
          }
          if (!p.pierce || p.hit.size >= p.maxHits) {
            consumed = true;
            break;
          }
        }
      }

      // 火球飞到射程尽头也会爆裂
      if (!consumed && p.explodeRadius && p.life <= 0) {
        this.explodeAt(world, state, p.group.position, p.explodeRadius, p.damage, p.crit, p.color);
        consumed = true;
      }
      if (consumed || p.life <= 0) {
        this.disposeProjectile(world, p.group);
        this.playerProjectiles.splice(i, 1);
      }
    }
  }

  private explodeAt(
    world: World,
    state: GameState,
    pos: Vector3,
    radius: number,
    dmg: number,
    crit: boolean,
    color: number,
  ): void {
    for (const m of this.monsters) {
      if (m.state === 'dead') continue;
      const d = Math.hypot(m.mesh.position.x - pos.x, m.mesh.position.z - pos.z);
      if (d > radius + (m.hitRadius ?? 1)) continue;
      const falloff = d > radius ? 0.6 : 1;
      this.dealMonsterDamage(
        world,
        state,
        m,
        Math.max(1, Math.round(dmg * falloff)),
        crit,
        8,
        color,
      );
    }
    const at = pos.clone();
    at.y = world.surfaceHeightAt(pos.x, pos.z) + 1;
    this.spawnHitEffect(world, at, color, 26);
    this.screenFlash('#ff9a5a', 0.18);
  }

  private disposeProjectile(world: World, group: Group): void {
    world.scene.remove(group);
    group.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const mat = mesh.material as Material | Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
  }

  private clearPlayerProjectiles(world: World): void {
    for (const p of this.playerProjectiles) this.disposeProjectile(world, p.group);
    this.playerProjectiles = [];
  }

  private grantMonsterLoot(state: GameState, tier: LootTier = 'normal'): void {
    const loot = rollMonsterLoot(state.biome, tier);
    if (loot.gold > 0) {
      state.gold += loot.gold;
      this.dirty = true;
    }
    const parts: string[] = [];
    if (loot.gold > 0) parts.push(`金币+${loot.gold}`);
    for (const [id, n] of Object.entries(loot.items)) {
      if (!n) continue;
      addItem(state, id as keyof typeof ITEMS, n);
      noteItemGained(state, id as keyof typeof ITEMS, n);
      parts.push(`${ITEMS[id as keyof typeof ITEMS].name}+${n}`);
    }
    if (parts.length > 0) {
      const prefix = tier === 'boss' ? 'BOSS 战利品' : tier === 'elite' ? '精英战利品' : '缴获';
      this.onLootToast?.(state, `${prefix} ${parts.join(' · ')}`);
      this.dirty = true;
    }
  }

  /** 精英/BOSS 装备掉落：BOSS 必掉一件对应档位装备；精英概率掉一件 */
  private grantGearDrop(state: GameState, m: MonsterEntity): void {
    if (m.isOctopusBoss) return; // 章鱼 BOSS 走原有金币奖励
    const biome = state.biome;
    let pool: string[] = [];
    let chance = 0;
    if (m.rank === 'boss') {
      pool = BOSS_GEAR[biome] ?? [];
      chance = 1;
    } else if (m.rank === 'elite') {
      pool = ELITE_GEAR[biome] ?? [];
      chance = 0.5;
    }
    if (pool.length === 0 || Math.random() > chance) return;
    const gearId = pool[Math.floor(Math.random() * pool.length)]!;
    const def = GEAR.find((g) => g.id === gearId);
    if (!def) return;
    // equipGear 内部已即时重算生命上限并补足差值
    const name = pickupGear(state, def.item as ItemId);
    if (name) {
      const tip = def.slot === 'weapon' ? '按 B 在背包装备' : '已自动装备';
      this.onLootToast?.(
        state,
        `获得${gearRarityName(def)}装备【${name}】${def.desc}（${tip}）`,
      );
    } else {
      this.onLootToast?.(state, `重复装备【${def.name}】已转化入库`);
    }
    this.dirty = true;
  }

  private damagePlayer(world: World, state: GameState, amount: number, source: Vector3): void {
    const player = world.player;
    if (!player || this.invuln > 0 || state.hp <= 0) return;
    if (world.jump.support) return;
    if (Math.abs(player.position.y - source.y) > COMBAT.verticalHitTolerance) return;

    const armor = computeGearBonuses(state.equipped).armorAdd;
    const reduced = Math.max(1, Math.round(amount * (100 / (100 + armor))));
    state.hp = Math.max(0, state.hp - reduced);
    state.interruptChannel = true;
    this.invuln = COMBAT.invulnDuration;
    this.screenFlash('#ff2020', 0.34);
    const dx = player.position.x - source.x;
    const dz = player.position.z - source.z;
    const len = Math.max(0.001, Math.sqrt(dx * dx + dz * dz));
    player.position.x = clamp(player.position.x + (dx / len) * 2, world.bounds.minX, world.bounds.maxX);
    player.position.z = clamp(player.position.z + (dz / len) * 2, world.bounds.minZ, world.bounds.maxZ);
    if (state.hp <= 0) state.defeated = true;
  }

  private updateMonsters(dt: number, world: World, state: GameState, time: number): void {
    const player = world.player;
    if (!player) return;
    const px = player.position.x;
    const pz = player.position.z;

    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i]!;
      const p = m.mesh.position;
      const dx = px - p.x;
      const dz = pz - p.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const colR = m.radius ?? PHYS.monsterR;
      const atkRange = m.attackRange ?? COMBAT.monsterAttackRange;
      const detectR = m.detectRadius ?? COMBAT.detectRadius;
      const leashed = m.leashR !== undefined && m.homeX !== undefined && m.homeZ !== undefined;
      const homeX = m.homeX ?? 0;
      const homeZ = m.homeZ ?? 0;
      const leashR = m.leashR ?? 0;
      const playerFromHome = leashed
        ? Math.hypot(px - homeX, pz - homeZ)
        : 0;
      const selfFromHome = leashed ? Math.hypot(p.x - homeX, p.z - homeZ) : 0;
      /** 玩家在领地外：BOSS 脱战，只回巢，不攻击 */
      const playerInLeash = !leashed || playerFromHome <= leashR;

      if (m.state === 'dead') {
        m.dead += dt;
        p.y -= dt * 2.2;
        const base = m.baseScale ?? 1;
        m.mesh.scale.setScalar(base * Math.max(0.01, 1 - m.dead / 0.7));
        if (m.dead >= 0.7) {
          world.worldGroup?.remove(m.mesh);
          m.mesh.traverse((o) => {
            const mesh = o as Mesh;
            mesh.geometry?.dispose();
            const mat = mesh.material;
            if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
            else mat?.dispose();
          });
          this.monsters.splice(i, 1);
        }
        continue;
      }

      // 玩家毒箭：每 0.5 秒跳伤一次，可击杀目标
      if ((m.poisonLeft ?? 0) > 0) {
        m.poisonLeft = Math.max(0, (m.poisonLeft ?? 0) - dt);
        m.poisonTick = (m.poisonTick ?? 0) + dt;
        if (m.poisonTick >= 0.5) {
          m.poisonTick -= 0.5;
          const tick = Math.max(1, Math.round((m.poisonDps ?? 0) * 0.5));
          m.hp -= tick;
          this.makeDamageLabel(world, p, tick, false);
          if (m.poisonLeft <= 0) m.poisonDps = 0;
          if (m.hp <= 0) {
            this.killMonster(world, state, m);
            continue;
          }
        }
      }

      if (m.hurt > 0) {
        m.hurt -= dt;
        moveWithCollision(world, p, m.knock.x * dt, m.knock.z * dt, colR, m.mesh);
        m.knock.multiplyScalar(Math.max(0, 1 - dt * 6));
        if (m.hurt <= 0) {
          m.state = playerInLeash && dist < detectR ? 'chase' : 'patrol';
        }
      }

      const bodyMat = m.mesh.userData.bodyMat as MeshStandardMaterial | undefined;
      if (m.flash > 0) {
        m.flash -= dt;
        const f = clamp(m.flash / 0.22, 0, 1);
        bodyMat?.emissive.setRGB(f * 0.9, f * 0.5, f * 0.35);
      } else if (bodyMat && bodyMat.emissive.r !== 0) {
        bodyMat.emissive.setRGB(0, 0, 0);
      }

      if (m.cooldown > 0) m.cooldown -= dt;

      if (leashed) {
        if (!playerInLeash && (m.state === 'chase' || m.state === 'attack')) {
          m.state = 'patrol';
          m.windup = 0;
          m.target.set(homeX, 0, homeZ);
        }
        if (selfFromHome > leashR * 0.92) {
          m.state = 'patrol';
          m.windup = 0;
          m.target.set(homeX, 0, homeZ);
        }
      }

      if (m.state !== 'hurt' && m.state !== 'attack') {
        if (playerInLeash && dist < detectR) m.state = 'chase';
        else if (!playerInLeash || dist > detectR * 1.6) m.state = 'patrol';
      }

      if (m.state === 'attack') {
        m.windup -= dt;
        m.mesh.rotation.y = Math.atan2(dx, dz);
        if (m.windup <= 0) {
          if (playerInLeash && dist < atkRange + 0.9) {
            const kind = m.attackKind ?? 'melee';
            const isRanged = kind === 'ranged' || kind === 'magic' || kind === 'poison';
            if (isRanged && !m.isOctopusBoss) {
              this.fireProjectile(world, m, kind, px, pz);
            } else {
              this.damagePlayer(world, state, m.damage, p);
              if (kind === 'poison' && m.poisonDps) {
                this.applyPoison(m.poisonDps, m.poisonDuration ?? 4);
              }
            }
          }
          const cd = m.baseCooldown ?? COMBAT.monsterCooldown;
          // 精英/BOSS 攻击更快，形成压迫感（待设计验证）
          const rankMul = m.rank === 'boss' ? 0.72 : m.rank === 'elite' ? 0.85 : 1;
          m.cooldown = rand(cd[0], cd[1]) * rankMul;
          m.state = playerInLeash ? 'chase' : 'patrol';
        }
      } else if (m.state === 'chase') {
        const canReach =
          playerInLeash &&
          !world.jump.support &&
          Math.abs(player.position.y - p.y) <= COMBAT.verticalHitTolerance + (m.isOctopusBoss ? 2 : 0);
        if (dist < atkRange && m.cooldown <= 0 && canReach) {
          m.state = 'attack';
          m.windup = COMBAT.monsterWindup;
        } else if (dist > 0.1 && playerInLeash) {
          const step = Math.min(m.speed * dt, dist);
          let mx = (dx / dist) * step;
          let mz = (dz / dist) * step;
          if (leashed) {
            const nx = p.x + mx;
            const nz = p.z + mz;
            if (Math.hypot(nx - homeX, nz - homeZ) > leashR) {
              m.state = 'patrol';
              m.target.set(homeX, 0, homeZ);
              mx = 0;
              mz = 0;
            }
          }
          if (mx !== 0 || mz !== 0) {
            moveWithCollision(world, p, mx, mz, colR, m.mesh);
            m.mesh.rotation.y = Math.atan2(dx, dz);
          }
        }
      } else if (m.state !== 'hurt') {
        const tdx = m.target.x - p.x;
        const tdz = m.target.z - p.z;
        const td = Math.sqrt(tdx * tdx + tdz * tdz);
        if (td < 2.5) {
          if (leashed) {
            const a = rand(0, Math.PI * 2);
            const r = rand(0, leashR * 0.55);
            m.target.set(homeX + Math.cos(a) * r, 0, homeZ + Math.sin(a) * r);
          } else {
            const b = world.bounds;
            const lo = b ? Math.max(-b.maxX, -b.maxZ) : -155;
            const hi = b ? Math.min(b.maxX, b.maxZ) : 155;
            m.target.set(rand(lo, hi), 0, rand(lo, hi));
          }
        } else {
          const s2 = Math.min(m.speed * 0.5 * dt, td);
          moveWithCollision(world, p, (tdx / td) * s2, (tdz / td) * s2, colR, m.mesh);
          m.mesh.rotation.y = Math.atan2(tdx, tdz);
        }
      }

      if (m.isOctopusBoss) {
        p.y = Math.max(world.surfaceHeightAt(p.x, p.z) - 0.5, 0.2);
        if (m.octopusRt) {
          const anim =
            m.state === 'attack' || m.state === 'hurt'
              ? 'attack'
              : m.state === 'chase' || m.state === 'patrol'
                ? 'swim'
                : 'idle';
          playOctopusAnim(m.octopusRt, anim);
          updateOctopusAnim(m.octopusRt, dt);
        }
      } else {
        p.y = world.surfaceHeightAt(p.x, p.z);
      }
      const legs = m.mesh.userData.legs as Array<{ rotation: { x: number } }> | undefined;
      const moving = m.state === 'chase' || m.state === 'patrol';
      if (legs) {
        for (let j = 0; j < legs.length; j++) {
          legs[j]!.rotation.x = moving ? Math.sin(time * 8 + m.phase + j * Math.PI) * 0.45 : 0;
        }
      }
    }
  }

  private spawnHitEffect(world: World, pos: Vector3, color: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const mat = new MeshBasicMaterial({
        color,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new Mesh(this.hitParticleGeo, mat);
      mesh.position.copy(pos);
      world.scene.add(mesh);
      this.hitEffects.push({
        mesh,
        life: rand(0.35, 0.6),
        max: 0.6,
        vel: new Vector3(rand(-7, 7), rand(4, 11), rand(-7, 7)),
        spin: new Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)),
      });
    }
  }

  private makeDamageLabel(world: World, pos: Vector3, value: number, crit: boolean): void {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#15121c';
    ctx.strokeText(String(value), 64, 34);
    ctx.fillStyle = crit ? '#ffd23f' : '#ffffff';
    ctx.fillText(String(value), 64, 34);
    const mat = new SpriteMaterial({
      map: new CanvasTexture(c),
      transparent: true,
      depthTest: false,
    });
    const sp = new Sprite(mat);
    sp.position.copy(pos);
    sp.position.y += 2.7;
    sp.scale.set(crit ? 4.2 : 3.2, crit ? 2.1 : 1.6, 1);
    world.scene.add(sp);
    this.damageLabels.push({ sprite: sp, life: 0.9, max: 0.9 });
  }

  private screenFlash(color: string, level: number): void {
    this.flashColor = color;
    this.flashLevel = Math.max(this.flashLevel, level);
  }

  private updateEffects(dt: number, world: World): void {
    for (let i = this.hitEffects.length - 1; i >= 0; i--) {
      const e = this.hitEffects[i]!;
      e.life -= dt;
      e.vel.y -= 22 * dt;
      e.mesh.position.addScaledVector(e.vel, dt);
      e.mesh.rotation.x += e.spin.x * dt;
      e.mesh.rotation.y += e.spin.y * dt;
      (e.mesh.material as MeshBasicMaterial).opacity = clamp(e.life / e.max, 0, 1);
      if (e.life <= 0) {
        world.scene.remove(e.mesh);
        (e.mesh.material as MeshBasicMaterial).dispose();
        this.hitEffects.splice(i, 1);
      }
    }
    for (let i = this.damageLabels.length - 1; i >= 0; i--) {
      const d = this.damageLabels[i]!;
      d.life -= dt;
      d.sprite.position.y += dt * 1.8;
      (d.sprite.material as SpriteMaterial).opacity = clamp(d.life / d.max, 0, 1);
      if (d.life <= 0) {
        world.scene.remove(d.sprite);
        const mat = d.sprite.material as SpriteMaterial;
        mat.map?.dispose();
        mat.dispose();
        this.damageLabels.splice(i, 1);
      }
    }
    if (this.flashLevel > 0) this.flashLevel = Math.max(0, this.flashLevel - dt * 1.6);
  }

  private spawnGoldDrop(world: World, x: number, z: number): void {
    const group = world.worldGroup;
    if (!group) return;
    const amount = Math.round(rand(INTERACT.skeletonGoldMin, INTERACT.skeletonGoldMax));
    const count = Math.min(5, Math.max(2, Math.round(amount / 5)));
    for (let i = 0; i < count; i++) {
      const mat = new MeshStandardMaterial({
        color: 0xf0c94a,
        flatShading: true,
        roughness: 0.35,
        metalness: 0.55,
      });
      const mesh = new Mesh(this.coinGeo, mat);
      const ox = (Math.random() - 0.5) * 1.4;
      const oz = (Math.random() - 0.5) * 1.4;
      const y = world.surfaceHeightAt(x + ox, z + oz) + 0.35;
      mesh.position.set(x + ox, y, z + oz);
      mesh.rotation.x = Math.PI / 2;
      mesh.castShadow = true;
      group.add(mesh);
      const share =
        i === count - 1
          ? amount - Math.floor(amount / count) * (count - 1)
          : Math.floor(amount / count);
      this.goldDrops.push({
        mesh,
        amount: share,
        phase: rand(0, 6.28),
        age: 0,
      });
    }
  }

  private updateGoldDrops(dt: number, world: World, state: GameState, time: number): void {
    const player = world.player;
    if (!player) return;
    const px = player.position.x;
    const pz = player.position.z;
    const range = INTERACT.goldPickupRange;

    for (let i = this.goldDrops.length - 1; i >= 0; i--) {
      const drop = this.goldDrops[i]!;
      drop.age += dt;
      const baseY = world.surfaceHeightAt(drop.mesh.position.x, drop.mesh.position.z);
      // 掉落弹出后落回地面并缓慢旋转
      const pop = drop.age < 0.35 ? Math.sin((drop.age / 0.35) * Math.PI) * 0.7 : 0;
      drop.mesh.position.y = baseY + 0.28 + pop + Math.sin(time * 3.2 + drop.phase) * 0.08;
      drop.mesh.rotation.z += dt * 2.4;

      const dx = drop.mesh.position.x - px;
      const dz = drop.mesh.position.z - pz;
      if (dx * dx + dz * dz <= range * range) {
        state.gold += drop.amount;
        this.screenFlash('#ffd76a', 0.12);
        this.dirty = true;
        world.worldGroup?.remove(drop.mesh);
        (drop.mesh.material as MeshStandardMaterial).dispose();
        this.goldDrops.splice(i, 1);
      }
    }
  }

  private clearGoldDrops(world: World): void {
    for (const d of this.goldDrops) {
      world.worldGroup?.remove(d.mesh);
      (d.mesh.material as MeshStandardMaterial).dispose();
    }
    this.goldDrops = [];
  }

  private clearEffects(world: World): void {
    this.clearGoldDrops(world);
    for (const e of this.hitEffects) {
      world.scene.remove(e.mesh);
      (e.mesh.material as MeshBasicMaterial).dispose();
    }
    this.hitEffects = [];
    for (const d of this.damageLabels) {
      world.scene.remove(d.sprite);
      const mat = d.sprite.material as SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.damageLabels = [];
  }
}
