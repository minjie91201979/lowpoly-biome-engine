/**
 * 玩家等级与经验。
 * 经验来自击杀与任务奖励；等级是「学习职业技能」的硬门槛。
 * 数值为初始设计值，待原型验证。
 */

/** 升到下一级所需经验（1→2 级起算） */
const CURVE: readonly number[] = [20, 34, 52, 76, 104, 136, 172, 212, 256, 304, 356, 412];

/** 最高等级（1 + CURVE.length） */
export const MAX_LEVEL = CURVE.length + 1;

/** 1 级初始生命上限 */
export const BASE_MAX_HP = 100;
/** 1 级初始法力上限 */
export const BASE_MAX_MANA = 80;
/** 每级生命上限成长 */
export const HP_PER_LEVEL = 12;
/** 每级法力上限成长 */
export const MANA_PER_LEVEL = 4;

/** 各等级应有的生命上限（不含装备加成） */
export function baseMaxHpForLevel(level: number): number {
  return BASE_MAX_HP + HP_PER_LEVEL * (Math.max(1, level) - 1);
}

/** 各等级应有的法力上限（不含职业加成） */
export function baseMaxManaForLevel(level: number): number {
  return BASE_MAX_MANA + MANA_PER_LEVEL * (Math.max(1, level) - 1);
}

/** 升到下一级所需经验；已满级返回 0 */
export function expToNext(level: number): number {
  if (level >= MAX_LEVEL) return 0;
  return CURVE[Math.min(CURVE.length - 1, Math.max(1, level) - 1)] ?? 0;
}

/**
 * 结算经验：可能连续升多级。
 * @param level 当前等级
 * @param exp 当前经验（未升级余量）
 * @param amount 本次获得经验
 * @returns 升级后的等级、余量经验、升了几级
 */
export function gainExp(
  level: number,
  exp: number,
  amount: number,
): { level: number; exp: number; levelsGained: number } {
  let lv = Math.max(1, Math.floor(level));
  let cur = Math.max(0, exp) + Math.max(0, amount);
  let gained = 0;
  for (;;) {
    const need = expToNext(lv);
    if (need <= 0) break;
    if (cur < need) break;
    cur -= need;
    lv += 1;
    gained += 1;
  }
  // 满级后经验不再累积
  if (expToNext(lv) <= 0) cur = 0;
  return { level: lv, exp: cur, levelsGained: gained };
}

/** 把任意值夹到合法等级区间（读档防脏数据） */
export function clampLevelSafe(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
}

/** 击杀经验：普通 / 精英 / BOSS 分档 */
export const EXP_REWARD = {
  normal: 6,
  elite: 22,
  boss: 60,
  skeleton: 3,
} as const;

/** 任务奖励经验倍率参考：任务经验 = need × 2 */
export const QUEST_EXP_PER_UNIT = 2;
