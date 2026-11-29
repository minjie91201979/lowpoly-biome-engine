/** 新手村分区布局（从旧 Demo 迁出） */

export interface VillagePad {
  x: number;
  z: number;
  r: number;
  y: number;
}

export interface FarmBounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface FarmRect extends FarmBounds {
  y: number;
}

export type FarmCrop = 'wheat' | 'pumpkin' | 'tomato' | 'corn';

export interface FarmPlotSpec extends FarmBounds {
  crop: FarmCrop;
  cycle: number;
}

export interface StableBarnSpec {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** 中央广场（大树 + 大钟）台地 */
export const VILLAGE_SQUARE: VillagePad = { x: 0, z: 0, r: 26, y: 1.2 };

/** 各建筑 / 功能区圆形台地 */
export const VILLAGE_FLAT: readonly VillagePad[] = [
  { x: 0, z: 0, r: 27, y: 1.2 },
  { x: -78, z: -84, r: 17, y: 2.0 },
  { x: 82, z: -86, r: 17, y: 2.4 },
  { x: -86, z: -6, r: 15, y: 1.5 },
  { x: 96, z: 8, r: 15, y: 1.4 },
  { x: -80, z: 92, r: 16, y: 1.8 },
  { x: 0, z: 104, r: 16, y: 1.6 },
  { x: 92, z: 96, r: 24, y: 2.2 },
  { x: 0, z: -48, r: 20, y: 1.35 },
  { x: 0, z: -76, r: 18, y: 1.32 },
  { x: 0, z: -98, r: 16, y: 1.35 },
] as const;

/** 广场南侧教堂台地（门朝北对着广场） */
export const VILLAGE_CHURCH: VillagePad = { x: 0, z: -48, r: 20, y: 1.35 };

/** 教堂背面墓地 */
export const VILLAGE_GRAVEYARD: VillagePad = { x: 0, z: -76, r: 18, y: 1.32 };

/** 墓地南侧树林 */
export const VILLAGE_CHURCH_WOODS: VillagePad = { x: 0, z: -98, r: 16, y: 1.35 };

/** 折线段路网 [x1, z1, x2, z2]，广场为枢纽 */
export const VILLAGE_PATHS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-78, -84, 0, 0],
  [82, -86, 0, 0],
  [-86, -6, 0, 0],
  [96, 8, 0, 0],
  [-80, 92, 0, 0],
  [0, 104, 0, 0],
  [0, 104, 92, 96],
  [-80, 92, 0, 104],
  [-78, -84, -86, -6],
  [82, -86, 96, 8],
  [0, 126, 0, 104],
] as const;

export const FARM_REGION: FarmRect = { x0: 22, x1: 78, z0: 24, z1: 70, y: 1.8 };

export const FARM_PLOTS: readonly FarmPlotSpec[] = [
  { x0: 22, x1: 47, z0: 24, z1: 44, crop: 'wheat', cycle: 18 },
  { x0: 53, x1: 78, z0: 24, z1: 44, crop: 'pumpkin', cycle: 26 },
  { x0: 22, x1: 47, z0: 50, z1: 70, crop: 'tomato', cycle: 22 },
  { x0: 53, x1: 78, z0: 50, z1: 70, crop: 'corn', cycle: 30 },
] as const;

export const STABLE_REGION: FarmRect = { x0: -98, x1: -70, z0: 14, z1: 42, y: 1.6 };

export const STABLE_BARN: StableBarnSpec = { x: -84, z: 20, w: 24, d: 10, h: 4.4 };

export const STABLE_PADDOCK: FarmBounds = {
  x0: -95,
  x1: -73,
  z0: 26,
  z1: 40,
};

export const CHIEF_NAME = '林正和';
export const KEEPER_NAME = '马伯';

/** 玩家靠近 NPC 时显示头顶名牌的距离 */
export const NPC_NAME_SHOW_DIST = 9;

/** 居民姓名池，按民居顺序分配 */
export const RESIDENT_NAMES: readonly string[] = [
  '阿福',
  '小禾',
  '春兰',
  '铁柱',
  '桂花',
  '木生',
  '秋月',
  '石头',
  '翠儿',
  '大壮',
  '秀兰',
  '阿牛',
  '梅香',
  '福贵',
  '小满',
  '二狗',
  '桃花',
  '根生',
  '巧巧',
  '老周',
  '燕儿',
  '栓子',
  '金花',
  '水生',
  '玉兰',
  '虎子',
  '莲妹',
  '宝儿',
  '冬梅',
  '三娃',
  '红霞',
  '来福',
  '香芹',
  '喜旺',
  '小菊',
  '满仓',
  '银花',
  '狗剩',
  '海棠',
  '长生',
  '素芬',
  '旺财',
];