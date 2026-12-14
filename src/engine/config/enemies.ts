/**
 * 敌人原型表：新手村(village)以外每个群系 3 种普通敌人 + 1 精英 + 1 BOSS。
 * 攻击类型覆盖近攻(melee)/远攻(ranged)/法术(magic)/用毒(poison)。
 * 数值为初始设计值，均需原型验证后收敛（阿关：待设计验证）。
 */
import type { MonsterSpec } from './combat';
import type { BiomeId } from '../types';

export type AttackKind = 'melee' | 'ranged' | 'magic' | 'poison';
export type EnemyRank = 'normal' | 'elite' | 'boss';
export type LootTier = 'normal' | 'elite' | 'boss';

export interface EnemyArchetype {
  id: string;
  name: string;
  rank: EnemyRank;
  attack: AttackKind;
  spec: MonsterSpec;
  /** 体型缩放（相对标准怪） */
  scale: number;
  attackRange: number;
  detectRadius: number;
  /** ranged/magic 投射物速度 */
  projectileSpeed?: number;
  /** poison 每秒伤害与持续秒数 */
  poisonDps?: number;
  poisonDuration?: number;
  /** boss 领地半径（出圈脱战回巢） */
  leashR?: number;
  loot: LootTier;
}

function darken(c: number, f = 0.6): number {
  const r = Math.round(((c >> 16) & 0xff) * f);
  const g = Math.round(((c >> 8) & 0xff) * f);
  const b = Math.round((c & 0xff) * f);
  return (r << 16) | (g << 8) | b;
}

function E(
  id: string,
  name: string,
  rank: EnemyRank,
  attack: AttackKind,
  body: number,
  hp: [number, number],
  dmg: [number, number],
  speed: [number, number],
  extra: Partial<EnemyArchetype> = {},
): EnemyArchetype {
  const ranged = attack === 'ranged' || attack === 'magic';
  return {
    id,
    name,
    rank,
    attack,
    spec: { body, dark: darken(body), horn: 0xe8d6b0, hp, dmg, speed },
    scale: rank === 'boss' ? 3.1 : rank === 'elite' ? 1.9 : 1,
    attackRange: ranged ? 18 : rank === 'boss' ? 5.4 : 3.3,
    detectRadius: rank === 'boss' ? 30 : 40,
    loot: rank,
    ...(ranged ? { projectileSpeed: attack === 'magic' ? 19 : 24 } : {}),
    ...(attack === 'poison' ? { poisonDps: 3, poisonDuration: 4 } : {}),
    ...(rank === 'boss' ? { leashR: 48 } : {}),
    ...extra,
  };
}

/** 野外 6 群系：每系 3 普通 + 1 精英 + 1 BOSS */
export const ENEMIES_BY_BIOME: Record<BiomeId, readonly EnemyArchetype[]> = {
  plains: [
    E('pl_wolf', '草甸灰狼', 'normal', 'melee', 0x8c6a4a, [46, 58], [6, 9], [3.4, 4.5]),
    E('pl_thrower', '荒原掷石者', 'normal', 'ranged', 0x9a7b52, [40, 52], [6, 10], [2.8, 3.6]),
    E('pl_snake', '草丛毒蛇', 'normal', 'poison', 0x5f8f4a, [38, 48], [5, 8], [3.6, 4.6], {
      poisonDps: 3,
      poisonDuration: 4,
    }),
    E('pl_elite', '平原獠牙王', 'elite', 'melee', 0x7a3b2f, [190, 230], [14, 19], [3.0, 3.8], {
      scale: 1.9,
    }),
    E('pl_boss', '原野巨角兽', 'boss', 'melee', 0x6d2f24, [480, 560], [20, 27], [2.6, 3.2], {
      scale: 3.0,
      leashR: 45,
    }),
  ],
  mountain: [
    E('mt_bear', '雪岭棕熊', 'normal', 'melee', 0x6b5a72, [58, 74], [9, 13], [3.0, 4.0]),
    E('mt_shaman', '冰霜萨满', 'normal', 'magic', 0x5d78a8, [48, 60], [9, 14], [2.6, 3.4], {
      projectileSpeed: 18,
    }),
    E('mt_thrower', '岩壁飞石兽', 'normal', 'ranged', 0x7d8090, [52, 66], [8, 12], [2.9, 3.7]),
    E('mt_elite', '霜脊雪怪', 'elite', 'melee', 0x4f3f66, [220, 260], [16, 21], [3.0, 3.7], {
      scale: 2.0,
    }),
    E('mt_boss', '雪峰冰巨灵', 'boss', 'magic', 0x3f3566, [560, 640], [22, 30], [2.4, 3.0], {
      scale: 3.2,
      leashR: 48,
      projectileSpeed: 17,
    }),
  ],
  canyon: [
    E('cy_lizard', '峡谷沙蜥', 'normal', 'melee', 0x9c5230, [50, 64], [8, 12], [3.4, 4.6]),
    E('cy_thrower', '崖壁投石匪', 'normal', 'ranged', 0xa8623a, [46, 58], [7, 11], [2.9, 3.6]),
    E('cy_scorpion', '赤沙毒蝎', 'normal', 'poison', 0x9a4426, [44, 56], [8, 11], [3.2, 4.2], {
      poisonDps: 4,
      poisonDuration: 4,
    }),
    E('cy_elite', '峡谷巨蜥', 'elite', 'melee', 0x7a3018, [210, 250], [15, 20], [3.1, 3.9], {
      scale: 1.9,
    }),
    E('cy_boss', '红岩沙王', 'boss', 'ranged', 0x6d2a12, [520, 600], [21, 28], [2.5, 3.1], {
      scale: 3.0,
      leashR: 46,
      projectileSpeed: 26,
    }),
  ],
  rainforest: [
    E('rf_panther', '林影豹', 'normal', 'melee', 0x3f7a38, [54, 70], [9, 13], [3.8, 5.0]),
    E('rf_frog', '毒箭蛙', 'normal', 'poison', 0x4fa83a, [42, 54], [7, 10], [3.2, 4.2], {
      poisonDps: 5,
      poisonDuration: 5,
    }),
    E('rf_witch', '缠藤巫师', 'normal', 'magic', 0x3c8a52, [50, 62], [10, 14], [2.7, 3.5], {
      projectileSpeed: 20,
    }),
    E('rf_elite', '雨林巨蟒', 'elite', 'poison', 0x2f6b3a, [230, 270], [17, 22], [2.9, 3.6], {
      scale: 2.1,
      poisonDps: 6,
      poisonDuration: 5,
    }),
    E('rf_boss', '古树守护者', 'boss', 'magic', 0x2a5c30, [600, 700], [23, 31], [2.3, 2.9], {
      scale: 3.3,
      leashR: 50,
      projectileSpeed: 18,
    }),
  ],
  ice: [
    E('ic_wolf', '冰原雪狼', 'normal', 'melee', 0x5a7f9c, [60, 76], [10, 14], [3.2, 4.2]),
    E('ic_shaman', '寒霜术士', 'normal', 'magic', 0x4a6b94, [52, 64], [10, 15], [2.6, 3.4], {
      projectileSpeed: 19,
    }),
    E('ic_thrower', '冰棱投射手', 'normal', 'ranged', 0x6c92ad, [50, 62], [9, 13], [2.8, 3.6], {
      projectileSpeed: 25,
    }),
    E('ic_elite', '冰壳巨兽', 'elite', 'melee', 0x3e5f7c, [240, 280], [18, 23], [2.8, 3.5], {
      scale: 2.1,
    }),
    E('ic_boss', '霜牙冰龙', 'boss', 'magic', 0x33536e, [620, 720], [24, 32], [2.2, 2.8], {
      scale: 3.4,
      leashR: 50,
      projectileSpeed: 18,
    }),
  ],
  volcano: [
    E('vl_hound', '熔岩猎犬', 'normal', 'melee', 0x9a3a20, [64, 82], [11, 15], [3.4, 4.5]),
    E('vl_caster', '火球术士', 'normal', 'magic', 0x8a2e18, [54, 68], [12, 16], [2.7, 3.5], {
      projectileSpeed: 21,
    }),
    E('vl_spitter', '熔渣喷吐者', 'normal', 'ranged', 0x7d3520, [58, 72], [10, 15], [2.9, 3.7], {
      projectileSpeed: 26,
    }),
    E('vl_elite', '熔核巨兽', 'elite', 'melee', 0x6d2412, [260, 300], [19, 25], [2.9, 3.6], {
      scale: 2.2,
    }),
    E('vl_boss', '火山熔岩君王', 'boss', 'magic', 0x5c1c0e, [680, 780], [26, 34], [2.2, 2.8], {
      scale: 3.5,
      leashR: 52,
      projectileSpeed: 20,
    }),
  ],
  village: [],
  island: [],
} as const;

export function getEnemiesFor(biome: BiomeId): readonly EnemyArchetype[] {
  return ENEMIES_BY_BIOME[biome] ?? [];
}

export function getNormals(biome: BiomeId): readonly EnemyArchetype[] {
  return getEnemiesFor(biome).filter((e) => e.rank === 'normal');
}

export function getElite(biome: BiomeId): EnemyArchetype | null {
  return getEnemiesFor(biome).find((e) => e.rank === 'elite') ?? null;
}

export function getBoss(biome: BiomeId): EnemyArchetype | null {
  return getEnemiesFor(biome).find((e) => e.rank === 'boss') ?? null;
}

export const ATTACK_KIND_LABEL: Record<AttackKind, string> = {
  melee: '近攻',
  ranged: '远攻',
  magic: '法术',
  poison: '用毒',
};
