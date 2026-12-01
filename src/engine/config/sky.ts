import type { SkyKey } from '../types';

export const SKY_KEYS: SkyKey[] = [
  { t: 0, c: 0x0a1020 },
  { t: 5, c: 0x1e2c4a },
  { t: 6.5, c: 0xf2a06b },
  { t: 9, c: 0x8fc9e8 },
  { t: 12, c: 0x92d4f6 },
  { t: 16, c: 0xa3cde3 },
  { t: 18.5, c: 0xff8a55 },
  { t: 20.5, c: 0x3a2e52 },
  { t: 24, c: 0x0a1020 },
];

/** 月光照明：贴合夜空氛围的弱冷光（可读但不洗白） */
export const MOON_LIGHT = {
  /** 定向光强度（叠在日落后） */
  dirIntensity: 0.28,
  /** 半球光夜间增量（叠在日间衰减后） */
  hemiFloor: 0.18,
  dirColor: 0x8fa6c8,
  hemiSky: 0x6a7f9e,
  hemiGround: 0x242c38,
  /** 整图天空模式下的夜背景，贴近星空穹顶 */
  bg: 0x060b16,
} as const;

/** 天空装饰模式：整图贴图更写实；程序化为旧版低面云/点星 */
export type SkyDecorMode = 'textured' | 'procedural';

/** 天空装饰参数 */
export const SKY_FX = {
  /** 默认整图天空；可在调试面板切回 procedural */
  defaultMode: 'textured' as SkyDecorMode,
  radius: 420,
  starCount: 900,
  starSize: 2.4,
  cloudCount: 18,
  cloudDrift: 0.012,
  /**
   * 整张天空穹顶贴图（含云 / 含星），非单独云片。
   * 可用 equirectangular 或球面 UV 友好的横幅图。
   */
  dayMapUrl: '/sky/day.jpg',
  nightMapUrl: '/sky/night.jpg',
  /** 兼容旧文件名 */
  dayMapFallbackUrl: '/sky/clouds.jpg',
  nightMapFallbackUrl: '/sky/stars.jpg',
  /** 太阳 / 月亮（相对相机的天空球位置） */
  celestialRadius: 360,
  sunSize: 22,
  moonSize: 14,
  sunGlowSize: 48,
  moonGlowSize: 28,
} as const;
