import type { BiomeId } from '../types';

export const COMBAT = {
  spawnMin: 5,
  spawnMax: 9,
  spawnRingMin: 50,
  spawnRingMax: 160,
  spawnLimit: 170,
  playerHP: 100,
  swordDamage: [20, 30] as [number, number],
  critChance: 0.15,
  critMult: 1.8,
  attackRange: 6.0,
  attackHalfAngle: (Math.PI * 70) / 180,
  attackDuration: 0.42,
  attackHitStart: 0.12,
  attackHitEnd: 0.3,
  attackCooldown: 0.55,
  detectRadius: 40,
  monsterAttackRange: 3.2,
  monsterWindup: 0.35,
  monsterCooldown: [1.2, 1.8] as [number, number],
  hurtDuration: 0.3,
  invulnDuration: 0.7,
  verticalHitTolerance: 2.2,
} as const;

export interface MonsterSpec {
  body: number;
  dark: number;
  horn: number;
  hp: [number, number];
  dmg: [number, number];
  speed: [number, number];
}

export const MONSTER_SPECS: Record<BiomeId, MonsterSpec> = {
  plains: { body: 0x8c3b3b, dark: 0x5e2a2a, horn: 0xe8d6b0, hp: [45, 60], dmg: [6, 10], speed: [3.2, 4.6] },
  mountain: { body: 0x5d476f, dark: 0x3d2e4a, horn: 0xdfe8ef, hp: [55, 72], dmg: [8, 12], speed: [3.0, 4.2] },
  canyon: { body: 0x7a3524, dark: 0x4f2318, horn: 0xe8c79a, hp: [48, 65], dmg: [7, 11], speed: [3.4, 5.0] },
  rainforest: { body: 0x3f6b3a, dark: 0x274527, horn: 0xe4d6a6, hp: [50, 68], dmg: [7, 11], speed: [3.6, 5.2] },
  ice: { body: 0x4a6b82, dark: 0x2e4557, horn: 0xeaf6ff, hp: [58, 75], dmg: [8, 12], speed: [3.0, 4.4] },
  volcano: { body: 0x8a2e1c, dark: 0x521a10, horn: 0xffb46b, hp: [60, 78], dmg: [9, 13], speed: [3.2, 4.8] },
  village: { body: 0x6b4a35, dark: 0x4a3122, horn: 0xe0cfa8, hp: [30, 42], dmg: [3, 6], speed: [2.6, 3.6] },
  island: { body: 0x4a6b5c, dark: 0x2e4538, horn: 0xe8d6a0, hp: [52, 70], dmg: [8, 12], speed: [3.4, 4.8] },
};

/** 盗墓冒出的骷髅 */
export const SKELETON_SPEC: MonsterSpec = {
  body: 0xe8e0d0,
  dark: 0xc4b8a4,
  horn: 0xf5f0e6,
  hp: [38, 52],
  dmg: [7, 11],
  speed: [4.2, 5.6],
};

/** 海岛章鱼 BOSS（领地栓绳，见 ISLAND_OCTOPUS_LEASH） */
export const OCTOPUS_BOSS_SPEC: MonsterSpec = {
  body: 0x8b3d9e,
  dark: 0xa050b8,
  horn: 0xc070d0,
  hp: [220, 260],
  dmg: [14, 20],
  speed: [2.2, 2.8],
};

export const OCTOPUS_BOSS = {
  radius: 5.5,
  hitRadius: 4.2,
  attackRange: 7.2,
  /** 领地内感知半径（仍受 leash 约束） */
  detectRadius: 20,
} as const;
