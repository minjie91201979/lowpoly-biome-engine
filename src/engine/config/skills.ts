/**
 * 武器职业与技能配置（暗黑式：技能面板学习/升级 + 手动专配到 4 格动作条）。
 * 职业由当前装备的武器决定：剑/斧/矛=战士，法杖=法师，弓=游侠。
 * 每职业 5 个技能，技能等级 0=未学习，1–5 可提升；释放消耗法力与冷却。
 * 数值为初始设计值，待原型验证。
 */

export type WeaponClass = 'warrior' | 'mage' | 'ranger';

export type SkillEffect =
  | 'cleave' // 以自身为中心的环形斩击
  | 'charge' // 向前突进并伤害沿途目标
  | 'fireball' // 飞行后在落点范围爆裂
  | 'frostnova' // 自身周围范围伤害（冰/毒色可复用）
  | 'pierce' // 穿透直线上的多个目标
  | 'poisonarrow' // 命中挂中毒 DoT
  | 'multishot' // 扇形多发投射物
  | 'blink' // 瞬移 + 落点小范围伤害
  | 'warcry' // 战吼：范围伤害 + 自身回血 + 短时攻击增益
  | 'dash'; // 疾风步：瞬移 + 短时攻速增益

export interface SkillDef {
  id: string;
  name: string;
  /** 技能图标（public/icons/skill-*.svg） */
  icon: string;
  desc: string;
  /** 冷却秒数（1 级基准） */
  cooldown: number;
  /** 相对普攻基准伤害的倍率（1 级基准） */
  damageMult: number;
  /** 法力消耗（1 级基准） */
  manaCost: number;
  effect: SkillEffect;
  /** 射程/突进距离（范围技为 0） */
  range: number;
  /** 命中/爆裂半径 */
  radius?: number;
  /** 特效色 */
  color: number;
  /** 毒箭/陷阱专用 */
  poisonDps?: number;
  poisonDuration?: number;
  /** 多重射击发数 */
  shots?: number;
  /** 增益持续时间（战吼/疾风步） */
  buffDuration?: number;
  /** 增益强度：warcry=攻击倍率加值；dash=攻速加值 */
  buffValue?: number;
  /** 战吼回血量 */
  heal?: number;
  /** 学习所需玩家等级（职业师授艺门槛） */
  levelReq?: number;
  /**
   * 首次学习（0→1 级）需先完成该试炼任务 id。
   * 升级（1→2 及以上）不再校验此字段，只受 levelReq 约束。
   */
  trialReq?: string;
}

export interface ClassMeta {
  name: string;
  basicName: string;
  color: string;
  desc: string;
  /** 每秒法力回复 */
  manaRegen: number;
  /** 法力上限加成 */
  manaBonus: number;
}

export const CLASS_META: Record<WeaponClass, ClassMeta> = {
  warrior: {
    name: '战士',
    basicName: '挥砍',
    color: '#ffb66b',
    desc: '近身扇形挥砍，攻守均衡；技能主打范围斩击、突进与战吼。',
    manaRegen: 3.2,
    manaBonus: 0,
  },
  mage: {
    name: '法师',
    basicName: '奥术飞弹',
    color: '#9fc0ff',
    desc: '远程法术弹，冷却短；技能主打火球、冰霜与奥术连射。',
    manaRegen: 5.4,
    manaBonus: 40,
  },
  ranger: {
    name: '游侠',
    basicName: '射箭',
    color: '#a6e39a',
    desc: '远程箭矢，射速快；技能主打穿透、毒箭与疾风走位。',
    manaRegen: 4.2,
    manaBonus: 20,
  },
};

export const SKILLS: Record<WeaponClass, readonly SkillDef[]> = {
  warrior: [
    {
      id: 'sk_warrior_cleave',
      name: '旋风斩',
      icon: 'cleave',
      desc: '原地环形斩击，对身周 6 米内所有敌人造成 1.8 倍伤害。',
      cooldown: 6,
      damageMult: 1.8,
      manaCost: 12,
      effect: 'cleave',
      range: 0,
      radius: 6,
      color: 0xffa54f,
      levelReq: 2,
      trialReq: 'q_trial_warrior_1',
    },
    {
      id: 'sk_warrior_charge',
      name: '裂地冲锋',
      icon: 'charge',
      desc: '朝面向突进最多 14 米，沿途敌人受到 2.2 倍伤害并被击退。',
      cooldown: 9,
      damageMult: 2.2,
      manaCost: 16,
      effect: 'charge',
      range: 14,
      radius: 2.6,
      color: 0xffd07a,
      levelReq: 4,
    },
    {
      id: 'sk_warrior_shockwave',
      name: '震地波',
      icon: 'shockwave',
      desc: '重击地面，9 米范围造成 1.5 倍伤害并击退。',
      cooldown: 8,
      damageMult: 1.5,
      manaCost: 14,
      effect: 'frostnova',
      range: 0,
      radius: 9,
      color: 0xd9a066,
      levelReq: 5,
    },
    {
      id: 'sk_warrior_warcry',
      name: '战吼',
      icon: 'warcry',
      desc: '怒吼震慑 7 米内敌人（1.6 倍伤害），立即回复 25 生命，5 秒内伤害 +20%。',
      cooldown: 15,
      damageMult: 1.6,
      manaCost: 18,
      effect: 'warcry',
      range: 0,
      radius: 7,
      color: 0xff7a3c,
      buffDuration: 5,
      buffValue: 0.2,
      heal: 25,
      levelReq: 6,
    },
    {
      id: 'sk_warrior_execute',
      name: '致死斩',
      icon: 'execute',
      desc: '蓄力重斩，对身周 5 米敌人造成 2.8 倍伤害。',
      cooldown: 12,
      damageMult: 2.8,
      manaCost: 22,
      effect: 'cleave',
      range: 0,
      radius: 5,
      color: 0xff4d4d,
      levelReq: 8,
    },
  ],
  mage: [
    {
      id: 'sk_mage_fireball',
      name: '炽炎爆',
      icon: 'fireball',
      desc: '发射火球，命中后爆裂，对 4 米内敌人造成 2 倍伤害。',
      cooldown: 5,
      damageMult: 2,
      manaCost: 14,
      effect: 'fireball',
      range: 24,
      radius: 4,
      color: 0xff6b3c,
      levelReq: 2,
      trialReq: 'q_trial_mage_1',
    },
    {
      id: 'sk_mage_nova',
      name: '寒霜新星',
      icon: 'nova',
      desc: '冰霜冲击身边 9 米范围，造成 1.4 倍伤害并击退。',
      cooldown: 8,
      damageMult: 1.4,
      manaCost: 18,
      effect: 'frostnova',
      range: 0,
      radius: 9,
      color: 0x8fd8ff,
      levelReq: 4,
    },
    {
      id: 'sk_mage_missiles',
      name: '奥术连射',
      icon: 'missiles',
      desc: '一次射出 5 枚奥术飞弹，每枚造成 0.9 倍伤害。',
      cooldown: 6,
      damageMult: 0.9,
      manaCost: 16,
      effect: 'multishot',
      range: 26,
      radius: 0.8,
      color: 0xb69cff,
      shots: 5,
      levelReq: 5,
    },
    {
      id: 'sk_mage_blink',
      name: '闪现',
      icon: 'blink',
      desc: '瞬移至 12 米处，并对落点 4 米内敌人造成 1.2 倍伤害。',
      cooldown: 11,
      damageMult: 1.2,
      manaCost: 14,
      effect: 'blink',
      range: 12,
      radius: 4,
      color: 0xa78bfa,
      levelReq: 6,
    },
    {
      id: 'sk_mage_meteor',
      name: '陨星',
      icon: 'meteor',
      desc: '召唤陨星砸向 26 米处，6 米范围造成 3 倍伤害。',
      cooldown: 18,
      damageMult: 3,
      manaCost: 34,
      effect: 'fireball',
      range: 26,
      radius: 6,
      color: 0xff9840,
      levelReq: 8,
    },
  ],
  ranger: [
    {
      id: 'sk_ranger_pierce',
      name: '穿透箭',
      icon: 'pierce',
      desc: '射出贯穿箭矢，命中直线上最多 5 个目标，造成 1.9 倍伤害。',
      cooldown: 5,
      damageMult: 1.9,
      manaCost: 12,
      effect: 'pierce',
      range: 30,
      radius: 1,
      color: 0xd8f5a0,
      levelReq: 2,
      trialReq: 'q_trial_ranger_1',
    },
    {
      id: 'skill_ranger_poison',
      name: '毒藤箭',
      icon: 'poison',
      desc: '射出毒箭，造成 1.2 倍伤害并使目标中毒 5 秒。',
      cooldown: 7,
      damageMult: 1.2,
      manaCost: 14,
      effect: 'poisonarrow',
      range: 28,
      radius: 0.9,
      color: 0x9ade6a,
      poisonDps: 7,
      poisonDuration: 5,
      levelReq: 4,
    },
    {
      id: 'sk_ranger_multishot',
      name: '连珠箭',
      icon: 'multishot',
      desc: '扇形射出 5 支箭，每支造成 1 倍伤害。',
      cooldown: 6,
      damageMult: 1,
      manaCost: 14,
      effect: 'multishot',
      range: 30,
      radius: 0.6,
      color: 0xc8e89a,
      shots: 5,
      levelReq: 5,
    },
    {
      id: 'sk_ranger_trap',
      name: '荆棘陷阱',
      icon: 'trap',
      desc: '在身周布置荆棘，8 米范围造成 1.3 倍伤害并使敌人中毒 4 秒。',
      cooldown: 12,
      damageMult: 1.3,
      manaCost: 16,
      effect: 'frostnova',
      range: 0,
      radius: 8,
      color: 0x8fc95a,
      poisonDps: 5,
      poisonDuration: 4,
      levelReq: 6,
    },
    {
      id: 'sk_ranger_dash',
      name: '疾风步',
      icon: 'dash',
      desc: '瞬移 14 米，5 秒内攻速 +35%。',
      cooldown: 10,
      damageMult: 0,
      manaCost: 10,
      effect: 'dash',
      range: 14,
      radius: 0,
      color: 0xa6e39a,
      buffDuration: 5,
      buffValue: 0.35,
      levelReq: 8,
    },
  ],
};

/** 最大技能等级 */
export const MAX_SKILL_LEVEL = 5;
/** 动作条格数 */
export const ACTION_BAR_SLOTS = 4;
/** 每击杀多少普通怪给 1 技能点 */
export const SKILL_POINT_PER_KILLS = 8;

export const ALL_SKILLS: readonly SkillDef[] = Object.values(SKILLS).flat();
export const SKILL_BY_ID: Record<string, SkillDef> = Object.fromEntries(
  ALL_SKILLS.map((s) => [s.id, s]),
);

export function skillsOf(cls: WeaponClass): readonly SkillDef[] {
  return SKILLS[cls];
}

/** 技能等级带来的伤害倍率 */
export function skillDamageMult(skill: SkillDef, level: number): number {
  return skill.damageMult * (1 + Math.max(0, level - 1) * 0.15);
}

/** 技能等级带来的法力消耗 */
export function skillManaCost(skill: SkillDef, level: number): number {
  return Math.round(skill.manaCost * (1 + Math.max(0, level - 1) * 0.1));
}

/** 技能等级带来的冷却缩短 */
export function skillCooldown(skill: SkillDef, level: number): number {
  return skill.cooldown * (1 - Math.min(0.4, Math.max(0, level - 1) * 0.08));
}

/** 默认动作条：初始无技能，需向职业师学习后手动专配 */
export function defaultSkillBar(_cls: WeaponClass): string[] {
  return ['', '', '', ''];
}

/** 学习/升级门槛：玩家等级是否达标（升级沿用已学等级） */
export function skillUnlocked(skill: SkillDef, playerLevel: number): boolean {
  const req = skill.levelReq ?? 1;
  return playerLevel >= req;
}

export function skillIcon(skill: SkillDef): string {
  return `/icons/skill-${skill.icon}.svg`;
}
