/** 群系传送门：靠近自动切换场景 */
import { ISLAND_SPAWN } from './island';
import type { BiomeId } from '../types';

export interface PortalSpawn {
  x: number;
  z: number;
  yaw: number;
  pitch?: number;
}

export interface PortalDef {
  /** 所在群系 */
  biome: BiomeId;
  x: number;
  z: number;
  r: number;
  target: BiomeId;
  /** 到达目标群系后的出生点 */
  arrival: PortalSpawn;
  /** 地面标记文案 */
  label: string;
  /** 标记朝向（Y 轴弧度），默认 0 时牌面朝 +Z */
  yaw?: number;
  /** 无缝后禁用步行触发（仍可保留标记作路标，或不再生成） */
  walkDisabled?: boolean;
}

/** 平原土路南端枢纽：出生点 + 回村节点（与 roadX 对齐） */
export const PLAINS_HUB = {
  x: Math.sin(-100 * 0.006) * 18,
  z: -100,
  yaw: 0,
} as const;

/** 平原土路北端：通往雪山高原 */
export const PLAINS_NORTH_HUB = {
  x: Math.sin(100 * 0.006) * 18,
  z: 100,
  yaw: Math.PI,
} as const;

/** 雪山回平原落点附近 */
export const MOUNTAIN_HUB = {
  x: 122,
  z: 74,
  yaw: -1.5,
} as const;

/** 雪山主峰顶（MT_PEAKS[0]）→ 冰雪世界 */
export const MOUNTAIN_PEAK_HUB = {
  x: -78,
  z: 92,
  yaw: Math.PI / 2,
} as const;

/** 冰雪世界入口（回雪山） */
export const ICE_HUB = {
  x: 0,
  z: -36,
  yaw: 0,
} as const;

/** 平原东岸（旧雨林口；无缝后雨林改挂雪山，单场景保留） */
export const PLAINS_EAST_HUB = {
  x: 158,
  z: -20,
  yaw: -Math.PI / 2,
} as const;

/** 平原西岸：通往红岩峡谷 */
export const PLAINS_WEST_HUB = {
  x: -158,
  z: 10,
  yaw: Math.PI / 2,
} as const;

/** 雪山东缘 → 热带雨林 */
export const MOUNTAIN_EAST_HUB = {
  x: 170,
  z: 30,
  yaw: -Math.PI / 2,
} as const;

/** 雨林东缘（单场景回平原用） */
export const RAINFOREST_EAST_HUB = {
  x: 175,
  z: -20,
  yaw: -Math.PI / 2,
} as const;

/** 雨林西缘 → 雪山高原 */
export const RAINFOREST_WEST_HUB = {
  x: -175,
  z: -20,
  yaw: Math.PI / 2,
} as const;

/** @deprecated 旧雨林北门；无缝改走峡谷→火山 */
export const RAINFOREST_NORTH_HUB = {
  x: 20,
  z: 175,
  yaw: Math.PI,
} as const;

/**
 * 火山东缘入口：无缝从峡谷西岸走入，面向火山腹地（-X）。
 */
export const VOLCANO_HUB = {
  x: 150,
  z: 40,
  yaw: -Math.PI / 2,
} as const;

/** 峡谷大陆西缘 → 熔岩火山（无缝） */
export const CANYON_PLAINS_HUB = {
  x: -175,
  z: 0,
  yaw: -Math.PI / 2,
} as const;

/** 峡谷大陆东缘（地图边界，非河谷）→ 回新手村 */
export const CANYON_VILLAGE_HUB = {
  x: 175,
  z: 0,
  yaw: -Math.PI / 2,
} as const;

/** 村北出生点回村坐标（面向村内） */
const VILLAGE_NORTH_ARRIVAL: PortalSpawn = { x: 0, z: 120, yaw: Math.PI };

const PLAINS_ARRIVAL: PortalSpawn = {
  x: PLAINS_HUB.x,
  z: PLAINS_HUB.z,
  yaw: PLAINS_HUB.yaw,
};

const PLAINS_NORTH_ARRIVAL: PortalSpawn = {
  x: PLAINS_NORTH_HUB.x,
  z: PLAINS_NORTH_HUB.z,
  yaw: PLAINS_NORTH_HUB.yaw,
};

const PLAINS_EAST_ARRIVAL: PortalSpawn = {
  x: PLAINS_EAST_HUB.x,
  z: PLAINS_EAST_HUB.z,
  yaw: PLAINS_EAST_HUB.yaw,
};

const PLAINS_WEST_ARRIVAL: PortalSpawn = {
  x: PLAINS_WEST_HUB.x,
  z: PLAINS_WEST_HUB.z,
  yaw: PLAINS_WEST_HUB.yaw,
};

const MOUNTAIN_ARRIVAL: PortalSpawn = {
  x: MOUNTAIN_HUB.x,
  z: MOUNTAIN_HUB.z,
  yaw: MOUNTAIN_HUB.yaw,
};

const MOUNTAIN_PEAK_ARRIVAL: PortalSpawn = {
  x: MOUNTAIN_PEAK_HUB.x,
  z: MOUNTAIN_PEAK_HUB.z,
  yaw: MOUNTAIN_PEAK_HUB.yaw,
};

const ICE_ARRIVAL: PortalSpawn = {
  x: ICE_HUB.x,
  z: ICE_HUB.z,
  yaw: ICE_HUB.yaw,
};

const RAINFOREST_EAST_ARRIVAL: PortalSpawn = {
  x: RAINFOREST_EAST_HUB.x,
  z: RAINFOREST_EAST_HUB.z,
  yaw: RAINFOREST_EAST_HUB.yaw,
};

const RAINFOREST_WEST_ARRIVAL: PortalSpawn = {
  x: RAINFOREST_WEST_HUB.x,
  z: RAINFOREST_WEST_HUB.z,
  yaw: RAINFOREST_WEST_HUB.yaw,
};

const MOUNTAIN_EAST_ARRIVAL: PortalSpawn = {
  x: MOUNTAIN_EAST_HUB.x,
  z: MOUNTAIN_EAST_HUB.z,
  yaw: MOUNTAIN_EAST_HUB.yaw,
};

const VOLCANO_ARRIVAL: PortalSpawn = {
  x: VOLCANO_HUB.x,
  z: VOLCANO_HUB.z,
  yaw: VOLCANO_HUB.yaw,
};

const CANYON_WEST_ARRIVAL: PortalSpawn = {
  x: CANYON_PLAINS_HUB.x,
  z: CANYON_PLAINS_HUB.z,
  yaw: Math.PI / 2,
};

/** 从平原入峡谷：落到东缘（靠平原一侧） */
const CANYON_FROM_PLAINS_ARRIVAL: PortalSpawn = {
  x: 161,
  z: 0,
  yaw: Math.PI / 2,
};

const CANYON_FROM_VILLAGE_ARRIVAL: PortalSpawn = {
  x: CANYON_VILLAGE_HUB.x,
  z: CANYON_VILLAGE_HUB.z,
  yaw: CANYON_VILLAGE_HUB.yaw,
};

/** 新手村出口 / 各群系回村节点 */
export const PORTALS: readonly PortalDef[] = [
  /** 村北初始路口：西侧 → 平原 */
  {
    biome: 'village',
    x: -7,
    z: 132,
    r: 4.2,
    target: 'plains',
    arrival: PLAINS_ARRIVAL,
    label: '平原草原',
    yaw: Math.PI,
  },
  /** 村北初始路口：东侧 → 峡谷 */
  {
    biome: 'village',
    x: 7,
    z: 132,
    r: 4.2,
    target: 'canyon',
    arrival: CANYON_FROM_VILLAGE_ARRIVAL,
    label: '红岩峡谷',
    yaw: Math.PI,
  },
  /** 村东出口 → 平原 */
  {
    biome: 'village',
    x: 116,
    z: 8,
    r: 5.5,
    target: 'plains',
    arrival: PLAINS_ARRIVAL,
    label: '平原草原',
    yaw: Math.PI / 2,
  },
  /** 平原路南端 → 回新手村 */
  {
    biome: 'plains',
    x: PLAINS_HUB.x,
    z: PLAINS_HUB.z,
    r: 5.5,
    target: 'village',
    arrival: VILLAGE_NORTH_ARRIVAL,
    label: '新手村',
    /** 牌面朝北，对着沿路走来的人 */
    yaw: 0,
  },
  /** 平原路北端 → 雪山高原 */
  {
    biome: 'plains',
    x: PLAINS_NORTH_HUB.x,
    z: PLAINS_NORTH_HUB.z,
    r: 5.5,
    target: 'mountain',
    arrival: MOUNTAIN_ARRIVAL,
    label: '雪山高原',
    /** 牌面朝南，对着沿路走来的人 */
    yaw: Math.PI,
  },
  /** 雪山 → 回平原北端 */
  {
    biome: 'mountain',
    x: MOUNTAIN_HUB.x,
    z: MOUNTAIN_HUB.z,
    r: 5.5,
    target: 'plains',
    arrival: PLAINS_NORTH_ARRIVAL,
    label: '平原草原',
    yaw: MOUNTAIN_HUB.yaw + Math.PI,
  },
  /** 雪山主峰顶 → 冰雪世界 */
  {
    biome: 'mountain',
    x: MOUNTAIN_PEAK_HUB.x,
    z: MOUNTAIN_PEAK_HUB.z,
    r: 6.5,
    target: 'ice',
    arrival: ICE_ARRIVAL,
    label: '冰雪世界',
    yaw: MOUNTAIN_PEAK_HUB.yaw,
  },
  /** 冰雪 → 回雪山主峰 */
  {
    biome: 'ice',
    x: ICE_HUB.x,
    z: ICE_HUB.z,
    r: 5.5,
    target: 'mountain',
    arrival: MOUNTAIN_PEAK_ARRIVAL,
    label: '雪山高原',
    yaw: Math.PI,
  },
  /** 平原东 → 热带雨林（单场景；无缝改走雪山→雨林） */
  {
    biome: 'plains',
    x: PLAINS_EAST_HUB.x,
    z: PLAINS_EAST_HUB.z,
    r: 5.5,
    target: 'rainforest',
    arrival: RAINFOREST_EAST_ARRIVAL,
    label: '热带雨林',
    yaw: Math.PI / 2,
    walkDisabled: true,
  },
  /** 雨林东缘 → 回平原东岸（单场景） */
  {
    biome: 'rainforest',
    x: RAINFOREST_EAST_HUB.x,
    z: RAINFOREST_EAST_HUB.z,
    r: 5.5,
    target: 'plains',
    arrival: PLAINS_EAST_ARRIVAL,
    label: '平原草原',
    yaw: Math.PI / 2,
    walkDisabled: true,
  },
  /** 雪山东缘 → 热带雨林 */
  {
    biome: 'mountain',
    x: MOUNTAIN_EAST_HUB.x,
    z: MOUNTAIN_EAST_HUB.z,
    r: 5.5,
    target: 'rainforest',
    arrival: RAINFOREST_WEST_ARRIVAL,
    label: '热带雨林',
    yaw: MOUNTAIN_EAST_HUB.yaw,
  },
  /** 雨林西缘 → 雪山高原 */
  {
    biome: 'rainforest',
    x: RAINFOREST_WEST_HUB.x,
    z: RAINFOREST_WEST_HUB.z,
    r: 5.5,
    target: 'mountain',
    arrival: MOUNTAIN_EAST_ARRIVAL,
    label: '雪山高原',
    yaw: RAINFOREST_WEST_HUB.yaw,
  },
  /** 平原西 → 红岩峡谷 */
  {
    biome: 'plains',
    x: PLAINS_WEST_HUB.x,
    z: PLAINS_WEST_HUB.z,
    r: 5.5,
    target: 'canyon',
    arrival: CANYON_FROM_PLAINS_ARRIVAL,
    label: '红岩峡谷',
    yaw: -Math.PI / 2,
  },
  /** 峡谷西缘 → 熔岩火山 */
  {
    biome: 'canyon',
    x: CANYON_PLAINS_HUB.x,
    z: CANYON_PLAINS_HUB.z,
    r: 5.5,
    target: 'volcano',
    arrival: VOLCANO_ARRIVAL,
    label: '熔岩火山',
    yaw: CANYON_PLAINS_HUB.yaw,
  },
  /** 火山东缘 → 回红岩峡谷 */
  {
    biome: 'volcano',
    x: VOLCANO_HUB.x,
    z: VOLCANO_HUB.z,
    r: 5.5,
    target: 'canyon',
    arrival: CANYON_WEST_ARRIVAL,
    label: '红岩峡谷',
    yaw: Math.PI / 2,
  },
  /** 峡谷东侧地图边缘 → 回新手村 */
  {
    biome: 'canyon',
    x: CANYON_VILLAGE_HUB.x,
    z: CANYON_VILLAGE_HUB.z,
    r: 5.5,
    target: 'village',
    arrival: VILLAGE_NORTH_ARRIVAL,
    label: '新手村',
    yaw: -Math.PI / 2,
  },
  /** 平原东偏北 → 海盗海岛（步行禁用，改走村南码头登船） */
  {
    biome: 'plains',
    x: 158,
    z: 55,
    r: 5.5,
    target: 'island',
    arrival: { x: ISLAND_SPAWN.x, z: ISLAND_SPAWN.z, yaw: ISLAND_SPAWN.yaw, pitch: ISLAND_SPAWN.pitch },
    label: '海盗海岛',
    yaw: -Math.PI / 2,
    walkDisabled: true,
  },
  /** 海岛南岸码头旁 → 回新手村南码头 */
  {
    biome: 'island',
    x: 28,
    z: -95,
    r: 6,
    target: 'village',
    arrival: { x: 0, z: -120, yaw: 0 },
    label: '新手村码头',
    yaw: Math.PI,
  },
  /** 新手村北口旁 → 海盗海岛（步行禁用） */
  {
    biome: 'village',
    x: 0,
    z: 138,
    r: 4.5,
    target: 'island',
    arrival: { x: ISLAND_SPAWN.x, z: ISLAND_SPAWN.z, yaw: ISLAND_SPAWN.yaw, pitch: ISLAND_SPAWN.pitch },
    label: '海盗海岛',
    yaw: Math.PI,
    walkDisabled: true,
  },
] as const;

export const PORTAL = {
  /** 切换后短暂免疫，避免落地立刻回传 */
  cooldown: 2.4,
} as const;
