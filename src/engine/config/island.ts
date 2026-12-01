/** 海盗海岛布局：对齐 vast_v1/v2 的 C 形主岛（北体+西南沙滩臂+东南山脊 − 东南海湾） */

export const ISLAND_SEA_Y = 0.35;
export const ISLAND_OCEAN_FLOOR = -12.5;

/**
 * 群岛大陆架：主岛与副岛坐在同一浅平台上，海面隔开、水下相连。
 * 架顶约 -2.6，外缘再缓降至深海。
 */
export const ISLAND_SHELF = {
  cx: 0,
  cz: 15,
  rx: 235,
  rz: 225,
  y: -2.55,
  /** 架缘落入深海的径向比例（相对椭圆） */
  rimStart: 0.72,
  rimEnd: 1.08,
} as const;

export interface IslandSpec {
  x: number;
  z: number;
  r: number;
  peak: number;
  peakX?: number;
  peakZ?: number;
  /** 椭圆长短轴（副岛可扁） */
  rx?: number;
  rz?: number;
}

/**
 * 主岛轮廓（世界 XZ）：北侧主体 + 西南沙滩臂 + 东南脊，减去东南深湾。
 * 沙滩约占南侧 1/4 陆域；副岛约主岛 1/10。
 */
export const ISLAND_MAIN_SHAPE = {
  cx: 0,
  cz: 10,
  rx: 120,
  rz: 105,
  /** 北侧高原主体 */
  bodyCx: 0,
  bodyCz: 25,
  bodyRx: 110,
  bodyRz: 79,
  /** 西南沙滩臂（约占南侧 1/4，避免大片空沙滩） */
  beachCx: -28,
  beachCz: -52,
  beachRx: 72,
  beachRz: 38,
  /** 东南脊（C 的右臂） */
  ridgeCx: 48,
  ridgeCz: -22,
  ridgeRx: 52,
  ridgeRz: 48,
  /** 东南海湾（切入近岛心） */
  bayX: 55,
  bayZ: -55,
  bayRx: 52,
  bayRz: 46,
  peakX: -6,
  peakZ: 55,
  peakR: 36,
  /** 相对高原约 2× */
  peakH: 34,
  plateau: 9,
} as const;

/** 兼容旧引用：等效包围圆 */
export const ISLAND_MAIN: IslandSpec = {
  x: ISLAND_MAIN_SHAPE.cx,
  z: ISLAND_MAIN_SHAPE.cz,
  r: Math.max(ISLAND_MAIN_SHAPE.rx, ISLAND_MAIN_SHAPE.rz),
  peak: ISLAND_MAIN_SHAPE.peakH,
  peakX: ISLAND_MAIN_SHAPE.peakX,
  peakZ: ISLAND_MAIN_SHAPE.peakZ,
  rx: ISLAND_MAIN_SHAPE.rx,
  rz: ISLAND_MAIN_SHAPE.rz,
};

/** 四座副岛（坐落大陆架上，距主岛更近以便浅滩相连） */
export const ISLAND_SATS: readonly IslandSpec[] = [
  { x: -168, z: -95, r: 13, rx: 14, rz: 12, peak: 5.5 },
  { x: 162, z: -102, r: 14, rx: 15, rz: 12, peak: 6 },
  { x: 148, z: 148, r: 12, rx: 13, rz: 11, peak: 5 },
  { x: -142, z: 155, r: 11, rx: 12, rz: 10, peak: 4.5 },
];

export const ISLAND_REEFS: readonly { x: number; z: number; r: number; h: number }[] = [
  { x: -90, z: -125, r: 5.5, h: 1.8 },
  { x: 100, z: -130, r: 5, h: 1.6 },
  { x: -145, z: 25, r: 4.5, h: 1.4 },
  { x: 135, z: 35, r: 6, h: 1.9 },
  { x: 35, z: -135, r: 4, h: 1.2 },
  { x: -45, z: 145, r: 4.5, h: 1.3 },
];

/** 西南沙滩营地带（面向海湾与北峰） */
export const ISLAND_SPAWN = { x: -18, z: -72, yaw: 0.2, pitch: 0.28 } as const;
export const ISLAND_CAMP = { x: -32, z: -64 } as const;
export const ISLAND_SHIP = { x: 22, z: -88, yaw: -0.55 } as const;
export const ISLAND_DOCK = { x: 8, z: -78, yaw: 0.35 } as const;
/** 海湾内侧沙滩，远离营地以免一出生被打 */
export const ISLAND_OCTOPUS = { x: -6, z: -50 } as const;
export const ISLAND_OCTOPUS_LEASH = 20;
export const ISLAND_CHEST = { x: -16, z: -58 } as const;
export const ISLAND_FLAG = { x: -36, z: -58 } as const;

type RiverPathDef = {
  /** 中心线控制点 */
  points: readonly { x: number; z: number }[];
  /** 起点（points[0]）是否淡入；汇入主河的一端应 false */
  fadeStart: boolean;
  /** 终点是否淡入 */
  fadeEnd: boolean;
};

/**
 * 河道：折线挖槽至海面以下，海面透出；不另铺河面网格。
 * 按标注：整条走山体西侧（-X）；东侧旧槽填平。
 * 西岸入海 → 西侧林带南弯 → 西南岸出海。
 */
export const ISLAND_RIVER = {
  /** 河床半宽（含缓坡岸） */
  bedHalf: 7.5,
  /** 槽心半宽（须整段低于海面） */
  waterHalf: 4.2,
  /** 相对海面下挖深度 */
  depth: 2.6,
  /** 河口淡入长度（世界单位） */
  fadeLen: 14,
  paths: [
    {
      fadeStart: true,
      fadeEnd: true,
      points: [
        { x: -82, z: 38 },
        { x: -68, z: 18 },
        { x: -55, z: -5 },
        { x: -50, z: -32 },
        { x: -46, z: -58 },
        { x: -32, z: -82 },
        { x: -18, z: -100 },
      ],
    },
  ] as const satisfies readonly RiverPathDef[],
} as const;

export type IslandRiverHit = {
  /** 到最近中心线水平距离 */
  dist: number;
  /** 该段弧长参数 0→1 */
  t: number;
  /** 中心线上最近点 */
  cx: number;
  cz: number;
  /** 所在折线：是否对 t=0 / t=1 淡入 */
  fadeStart: boolean;
  fadeEnd: boolean;
  /** 该折线总长（淡入换算用） */
  pathLen: number;
};

function pathSegLens(points: readonly { x: number; z: number }[]): {
  lens: number[];
  total: number;
} {
  const lens: number[] = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    lens.push(len);
    total += len;
  }
  return { lens, total: Math.max(total, 1e-3) };
}

function closestOnPath(
  x: number,
  z: number,
  points: readonly { x: number; z: number }[],
): { dist: number; t: number; cx: number; cz: number; pathLen: number } {
  const { lens, total } = pathSegLens(points);
  let bestDist = Infinity;
  let bestT = 0;
  let bestCx: number = points[0]!.x;
  let bestCz: number = points[0]!.z;
  let acc = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const len = lens[i]!;
    const inv = len > 1e-6 ? 1 / (len * len) : 0;
    let u = ((x - a.x) * abx + (z - a.z) * abz) * inv;
    u = Math.max(0, Math.min(1, u));
    const cx = a.x + abx * u;
    const cz = a.z + abz * u;
    const d = Math.hypot(x - cx, z - cz);
    if (d < bestDist) {
      bestDist = d;
      bestT = (acc + u * len) / total;
      bestCx = cx;
      bestCz = cz;
    }
    acc += len;
  }

  return { dist: bestDist, t: bestT, cx: bestCx, cz: bestCz, pathLen: total };
}

/** 查询点到所有河道中心线的最近投影 */
export function islandRiverClosest(x: number, z: number): IslandRiverHit {
  let best: IslandRiverHit | null = null;
  for (const path of ISLAND_RIVER.paths) {
    const hit = closestOnPath(x, z, path.points);
    if (!best || hit.dist < best.dist) {
      best = {
        dist: hit.dist,
        t: hit.t,
        cx: hit.cx,
        cz: hit.cz,
        fadeStart: path.fadeStart,
        fadeEnd: path.fadeEnd,
        pathLen: hit.pathLen,
      };
    }
  }
  return best!;
}

/** @deprecated 兼容旧调用 */
export function islandRiverCenterX(z: number): number {
  return islandRiverClosest(0, z).cx;
}

/** 河床目标高度：整条低于海面，不另铺河面 */
export function islandRiverBedY(_t = 0): number {
  return ISLAND_SEA_Y - ISLAND_RIVER.depth;
}

/** 沿程淡入权重：仅对标记为河口的端点淡入，汇合口保持满挖 */
export function islandRiverAlongWeight(hit: IslandRiverHit): number {
  const fade = ISLAND_RIVER.fadeLen / hit.pathLen;
  const ease = (x: number) => x * x * (3 - 2 * x);
  let w = 1;
  if (hit.fadeStart) {
    w *= ease(Math.max(0, Math.min(1, hit.t / fade)));
  }
  if (hit.fadeEnd) {
    w *= ease(Math.max(0, Math.min(1, (1 - hit.t) / fade)));
  }
  return w;
}

/** 椭圆有向距离（<0 在内） */
export function ellipseSdf(
  x: number,
  z: number,
  cx: number,
  cz: number,
  rx: number,
  rz: number,
): number {
  const ex = (x - cx) / rx;
  const ez = (z - cz) / rz;
  return Math.sqrt(ex * ex + ez * ez) - 1;
}

/** 主岛 SDF：三瓣并集减东南海湾 + 岸线噪声 → C / 豆形 */
export function mainIslandSdf(x: number, z: number): number {
  const s = ISLAND_MAIN_SHAPE;
  const body = ellipseSdf(x, z, s.bodyCx, s.bodyCz, s.bodyRx, s.bodyRz);
  const beach = ellipseSdf(x, z, s.beachCx, s.beachCz, s.beachRx, s.beachRz);
  const ridge = ellipseSdf(x, z, s.ridgeCx, s.ridgeCz, s.ridgeRx, s.ridgeRz);
  let d = Math.min(body, beach, ridge);
  const bay = ellipseSdf(x, z, s.bayX, s.bayZ, s.bayRx, s.bayRz);
  d = Math.max(d, -bay);
  d += 0.08 * Math.sin(x * 0.038) * Math.cos(z * 0.032);
  d += 0.055 * Math.sin(x * 0.09 + z * 0.07);
  d += 0.03 * Math.sin(x * 0.17 - z * 0.13);
  return d;
}

export function satIslandSdf(spec: IslandSpec, x: number, z: number): number {
  const rx = spec.rx ?? spec.r;
  const rz = spec.rz ?? spec.r * 0.85;
  let d = ellipseSdf(x, z, spec.x, spec.z, rx, rz);
  d += 0.05 * Math.sin(x * 0.08) * Math.cos(z * 0.07);
  return d;
}

export const ISLAND_COLORS = {
  sand: 0xe8c98a,
  sandWet: 0xd4b06e,
  shallow: 0x29b6c8,
  deep: 0x1565a8,
  foam: 0xf5fafc,
  palm: 0x2f6b28,
  bush: 0x245c28,
  bushDark: 0x1a4520,
  canopy: 0x245828,
  pebble: 0xb8a888,
  pebbleDark: 0x8a7a62,
  river: 0x3ec4d4,
  trunk: 0x8b5a2b,
  rock: 0x6b5344,
  rockDark: 0x4a3a30,
  coralA: 0xe0557a,
  coralB: 0xff8a4a,
  coralC: 0x4ecdc4,
  octopus: 0x8b3d9e,
  pirate: 0x8b4513,
  savage: 0x5c3a22,
} as const;
