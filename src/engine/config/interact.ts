/** 交互距离、钟楼集会站位与村长台词 */

export const INTERACT = {
  npcRange: 3.4,
  bellRange: 7.6,
  graveRange: 2.8,
  gatherTimeout: 16,
  gatherArrive: 2.4,
  lineDuration: 4.6,
  dismissHold: 1.2,
  cooldown: 8,
  gatherSpeedMul: 2.35,
  talkDuration: 5.2,
  /** 盗墓：出骷髅的概率，其余得金币 */
  graveSkeletonChance: 0.48,
  graveGoldMin: 8,
  graveGoldMax: 28,
  /** 击败骷髅掉落金币 */
  skeletonGoldMin: 6,
  skeletonGoldMax: 20,
  goldPickupRange: 1.85,
  toastDuration: 3.6,
} as const;

/** 与 buildVillage 钟楼坐标一致 */
export const BELL_TOWER = { x: 7, z: -5 } as const;

/** 村长站在广场北侧面对村民 */
export const CHIEF_SPEAK = { x: 0, z: 1.5 } as const;

export const CROWD = {
  z0: 8.2,
  rowGap: 2.7,
  colGap: 2.55,
  cols: 7,
} as const;

export const CHIEF_ASSEMBLY_LINES: readonly string[] = [
  '乡亲们，大钟已响，大家都到齐了。',
  '村里近日平安，各家守望相助、勤于农事。',
  '今日无大事。散了吧，各回各家。',
];
