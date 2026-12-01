/** 海岛 GLB 资源清单（Blender 导出 → public/models/island） */

export const ISLAND_ASSET_BASE = '/models/island';

/** 有则优先加载；全部失败则回退程序化装饰 */
export const ISLAND_GLB_FILES = [
  'terrain_main.glb',
  'terrain_sats.glb',
  'vegetation.glb',
  'props_camp.glb',
  'props_ship.glb',
  'chars.glb',
  'marine_static.glb',
] as const;

export type IslandGlbFile = (typeof ISLAND_GLB_FILES)[number];

/**
 * 程序化地表保留显示：vertexColor 沙滩/密林/岩峰更接近效果图；
 * terrain_*.glb 仅作备份，运行时不挂载，避免灰白单材质盖住着色高度场。
 */
export const ISLAND_HIDE_PROC_TERRAIN_WHEN_GLB = false;

/** 视觉层跳过的 GLB（高度场仍由 SDF 驱动；地形/密林/营船走程序化以控比例） */
export const ISLAND_GLB_SKIP_VISUAL = [
  'terrain_main.glb',
  'terrain_sats.glb',
  'vegetation.glb',
  'props_camp.glb',
  'props_ship.glb',
  'chars.glb',
] as const;
