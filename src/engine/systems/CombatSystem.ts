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
} from 'three';
import {
  COMBAT,
  MONSTER_SPECS,
  OCTOPUS_BOSS,
  OCTOPUS_BOSS_SPEC,
  SKELETON_SPEC,
} from '../config/combat';
import { ISLAND_OCTOPUS, ISLAND_OCTOPUS_LEASH } from '../config/island';
import { INTERACT } from '../config/interact';
import { ITEMS } from '../config/items';
import { rollMonsterLoot } from '../config/loot';
import { CRIT_MULT, getWeaponDef } from '../config/progression';
import { PHYS } from '../config/physics';
import { WORLD_LIMIT } from '../config/world';
import { clamp, lerp, rand } from '../core/math';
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
import { addItem } from '../world/inventory';
import { noteHuntKill, noteItemGained } from '../world/quest';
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
  dirty = false;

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

  reset(world: World, state: GameState): void {
    this.clearEffects(world);
    for (const m of this.monsters) world.worldGroup?.remove(m.mesh);
    this.monsters = [];
    // 账户层（gold/items/weaponTier/quest）保留；仅重置场景战斗态
    state.hp = state.maxHp || COMBAT.playerHP;
    state.maxHp = state.maxHp || COMBAT.playerHP;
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

  spawn(world: World, state: GameState): void {
    if (state.biome === 'village') {
      world.monsterCount = 0;
      return;
    }
    const player = world.player;
    const group = world.worldGroup;
    if (!player || !group) return;

    const spec = MONSTER_SPECS[state.biome];
    const count = Math.floor(rand(COMBAT.spawnMin, COMBAT.spawnMax + 1));
    const px = player.position.x;
    const pz = player.position.z;

    for (let i = 0; i < count; i++) {
      let x = 0;
      let z = 0;
      let placed = false;
      for (let tries = 0; tries < 12; tries++) {
        const a = rand(0, Math.PI * 2);
        const r = rand(COMBAT.spawnRingMin, COMBAT.spawnRingMax);
        x = clamp(px + Math.cos(a) * r, -COMBAT.spawnLimit, COMBAT.spawnLimit);
        z = clamp(pz + Math.sin(a) * r, -COMBAT.spawnLimit, COMBAT.spawnLimit);
        const blocked =
          (state.biome === 'plains' && isInLake(world, x, z, 2)) ||
          (state.biome === 'ice' && isOnIce(x, z, 2)) ||
          (state.biome === 'volcano' && isInLavaChannel(x, z, 2)) ||
          (state.biome === 'island' && isInIslandOcean(x, z, 1));
        if (!blocked) {
          placed = true;
          break;
        }
      }
      if (!placed) {
        x = rand(-120, 120);
        z = rand(-120, 120);
      }
      const spot = new Vector3(x, 0, z);
      pushOutStatic(world, spot, PHYS.monsterR);
      x = spot.x;
      z = spot.z;

      const mesh = makeMonster(spec);
      mesh.position.set(x, world.surfaceHeightAt(x, z), z);
      group.add(mesh);
      const hp = Math.round(rand(spec.hp[0], spec.hp[1]));
      this.monsters.push({
        mesh,
        hp,
        maxHp: hp,
        damage: Math.round(rand(spec.dmg[0], spec.dmg[1])),
        speed: rand(spec.speed[0], spec.speed[1]),
        state: 'patrol',
        target: new Vector3(rand(-150, 150), 0, rand(-150, 150)),
        cooldown: rand(0, 1),
        windup: 0,
        hurt: 0,
        dead: 0,
        flash: 0,
        knock: new Vector3(),
        phase: rand(0, 6.28),
      });
    }
    if (state.biome === 'island') this.spawnOctopusBoss(world);
    world.monsterCount = this.getAliveCount();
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
    if (state.cutsceneLock) {
      this.prevKeys = { ...keys };
      world.playerAttacking = false;
      return;
    }
    if (!state.editorMode && keys.KeyJ && !this.prevKeys.KeyJ) this.startAttack(world, state);
    if (keys.KeyR && !this.prevKeys.KeyR) this.revive(world, state);
    this.prevKeys = { ...keys };

    this.updateAttack(dt, world, state);
    this.updateMonsters(dt, world, state, time);
    this.updateGoldDrops(dt, world, state, time);
    this.updateEffects(dt, world);
    world.playerAttacking = this.attack.active;
    world.monsterCount = this.getAliveCount();
  }

  private startAttack(world: World, state: GameState): void {
    if (this.attack.active || this.attack.cooldown > 0 || state.hp <= 0) return;
    this.attack.active = true;
    this.attack.t = 0;
    this.attack.resolved = false;
    if (world.slashArc) world.slashArc.visible = true;
  }

  private revive(world: World, state: GameState): void {
    if (state.hp > 0) return;
    if (this.onRevive) {
      this.onRevive(world, state);
      return;
    }
    state.hp = state.maxHp || COMBAT.playerHP;
    state.defeated = false;
    this.invuln = 1.2;
    world.jump.vy = 0;
    world.jump.count = 0;
    world.jump.airborne = false;
    world.jump.support = null;
  }

  /** 复活后由 Game 在切村完成后调用 */
  finishRevive(state: GameState): void {
    state.hp = state.maxHp || COMBAT.playerHP;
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
      this.attack.cooldown = COMBAT.attackCooldown;
      if (slash) slash.visible = false;
    }
  }

  private resolveAttack(world: World, state: GameState): void {
    const player = world.player;
    if (!player) return;
    let hitAny = false;
    const px = player.position.x;
    const pz = player.position.z;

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

      const weapon = getWeaponDef(state.weaponTier);
      const crit = Math.random() < weapon.critChance;
      const dmg = Math.round(rand(weapon.damage[0], weapon.damage[1]) * (crit ? CRIT_MULT : 1));
      m.hp -= dmg;
      m.flash = 0.22;
      m.hurt = COMBAT.hurtDuration;
      const len = Math.max(0.001, dist);
      const knock = m.isOctopusBoss ? 3.5 : 7;
      m.knock.set((dx / len) * knock, 0, (dz / len) * knock);
      this.spawnHitEffect(
        world,
        m.mesh.position.clone().add(this.hitOffset.set(0, m.isOctopusBoss ? 4 : 1.5, 0)),
        crit ? 0xffcf4d : 0xff7a3c,
        crit ? 14 : 9,
      );
      this.makeDamageLabel(world, m.mesh.position, dmg, crit);
      hitAny = true;
      if (m.hp <= 0) {
        m.state = 'dead';
        m.dead = 0;
        state.kills++;
        if (m.isSkeleton && !m.droppedLoot) {
          m.droppedLoot = true;
          this.spawnGoldDrop(world, m.mesh.position.x, m.mesh.position.z);
        } else if (!m.isSkeleton) {
          this.grantMonsterLoot(state);
          noteHuntKill(state, state.biome);
          if (m.isOctopusBoss) {
            state.gold += 25;
            this.onLootToast?.(state, '击败章鱼怪！额外金币+25');
            this.dirty = true;
          }
        }
      }
    }
    if (hitAny) this.screenFlash('#7df0ff', 0.1);
  }

  private grantMonsterLoot(state: GameState): void {
    const loot = rollMonsterLoot(state.biome);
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
      this.onLootToast?.(state, `缴获 ${parts.join(' · ')}`);
      this.dirty = true;
    }
  }

  private damagePlayer(world: World, state: GameState, amount: number, source: Vector3): void {
    const player = world.player;
    if (!player || this.invuln > 0 || state.hp <= 0) return;
    if (world.jump.support) return;
    if (Math.abs(player.position.y - source.y) > COMBAT.verticalHitTolerance) return;

    state.hp = Math.max(0, state.hp - amount);
    state.interruptChannel = true;
    this.invuln = COMBAT.invulnDuration;
    this.screenFlash('#ff2020', 0.34);
    const dx = player.position.x - source.x;
    const dz = player.position.z - source.z;
    const len = Math.max(0.001, Math.sqrt(dx * dx + dz * dz));
    player.position.x = clamp(player.position.x + (dx / len) * 2, -WORLD_LIMIT, WORLD_LIMIT);
    player.position.z = clamp(player.position.z + (dz / len) * 2, -WORLD_LIMIT, WORLD_LIMIT);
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
        m.mesh.scale.setScalar(Math.max(0.01, 1 - m.dead / 0.7));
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
            this.damagePlayer(world, state, m.damage, p);
          }
          m.cooldown = rand(COMBAT.monsterCooldown[0], COMBAT.monsterCooldown[1]);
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
            m.target.set(rand(-155, 155), 0, rand(-155, 155));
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
