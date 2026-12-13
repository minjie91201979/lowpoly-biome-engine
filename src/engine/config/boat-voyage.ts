/** 村港 ↔ 海岛：驶离与靠岸时间轴 */
import { ISLAND_DOCK, ISLAND_SEA_Y } from './island';
import { HARBOR } from './overworld';

export const BOAT_VOYAGE = {
  departDur: 3.4,
  arriveDur: 3.6,
  boardR: 11,
  deckLocalY: 3.55,
  deckWorldYIsland: ISLAND_SEA_Y - 0.35 + 3.55,

  /** 村 → 岛：驶离相对泊位 */
  toIslandDepartDelta: { x: 12, z: -78 },
  /** 村 → 岛：外海进港 */
  toIslandArriveFrom: {
    x: ISLAND_DOCK.x + 6,
    z: ISLAND_DOCK.z - 38,
    yaw: 0.2,
  },
  toIslandArriveTo: {
    x: ISLAND_DOCK.x + 4.5,
    z: ISLAND_DOCK.z - 8,
    yaw: ISLAND_DOCK.yaw + 0.15,
  },
  /** 岛上下船点 */
  islandDisembark: {
    x: ISLAND_DOCK.x,
    z: ISLAND_DOCK.z - 2,
    yaw: 0,
    pitch: 0.2,
  },

  /** 岛上返程船泊位（与靠岸点一致） */
  islandBerth: {
    x: ISLAND_DOCK.x + 4.5,
    z: ISLAND_DOCK.z - 8,
    yaw: ISLAND_DOCK.yaw + 0.15,
  },
  /** 岛 → 村：驶离相对泊位（继续向外海） */
  toVillageDepartDelta: { x: 10, z: -72 },
  /** 岛 → 村：进村港外海 → 泊位 */
  toVillageArriveFrom: {
    x: HARBOR.ship.x + 10,
    z: HARBOR.ship.z - 55,
    yaw: 0,
  },
  toVillageArriveTo: {
    x: HARBOR.ship.x,
    z: HARBOR.ship.z,
    yaw: HARBOR.ship.yaw,
  },
  /** 村港下船点（码头尽头） */
  villageDisembark: {
    x: HARBOR.dock.x,
    z: HARBOR.dock.z - 14,
    yaw: Math.PI,
    pitch: 0.12,
  },

  seaYVillage: HARBOR.seaY,
  seaYIsland: ISLAND_SEA_Y,
} as const;
