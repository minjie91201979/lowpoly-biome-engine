import { Color } from 'three';
import { ICE_LAKE_SPECS, RF_RIVER_HALF, VL_START_Z } from '../../config/geo';
import { ISLAND_COLORS, ISLAND_RIVER, islandRiverClosest } from '../../config/island';
import { VILLAGE_SQUARE } from '../../config/village';
import { LAKE_SPECS } from '../../config/world';
import { clamp, fbm, smoothstep } from '../../core/math';
import { closestRiverDist } from '../../editor/river-ops';
import { getActiveSceneDoc } from '../../editor/store';
import type { BiomeConfig, BiomeId } from '../../types';
import { roadX } from '../plains/query';
import { villagePathDist } from '../village/query';
import { islandArchipelagoHeight, rfRiverX, volcanoLavaHalf, volcanoLavaX } from './height';

export function groundColor(
  biome: BiomeId,
  b: BiomeConfig,
  x: number,
  z: number,
  hNorm: number,
  slope: number,
): Color {
  const n1 = fbm(x * 0.028 + 17.3, z * 0.026 - 9.1, 4);
  const n2 = fbm(x * 0.085 - 31.7, z * 0.079 + 12.4, 3);
  const c = new Color(b.groundLow);
  const t = clamp(hNorm * 0.62 + n1 * 0.38, 0, 1);
  c.lerp(new Color(b.groundHigh), smoothstep(0.05, 0.95, t));

  if (biome === 'plains') {
    c.lerp(new Color(0xbca56e), smoothstep(0.66, 0.87, n2 + n1 * 0.12) * 0.42);
    c.lerp(new Color(0x3f8a3a), smoothstep(0.56, 0.82, 1 - n2) * 0.32);
    for (const LK of LAKE_SPECS) {
      const dd2 = Math.sqrt((x - LK.x) ** 2 + (z - LK.z) ** 2);
      if (dd2 < LK.r + 1) {
        const w = smoothstep(LK.r - 0.75, LK.r + 0.75, dd2);
        c.lerp(new Color(0xb08a5c), clamp(Math.sin(w * Math.PI) * 1.15, 0, 0.92));
        c.lerp(new Color(0x7fa089), (1 - smoothstep(LK.r * 0.55, LK.r * 0.8, dd2)) * 0.4);
      }
    }
    // 土路烤进地形色
    {
      const rd = Math.abs(x - roadX(z));
      const roadMask = 1 - smoothstep(4.2, 7.5, rd);
      c.lerp(new Color(0xc0a276), roadMask * 0.88);
      c.lerp(new Color(0x9c8058), roadMask * 0.4);
    }
    c.lerp(new Color(0x86998c), smoothstep(145, 205, z) * 0.8);
  } else if (biome === 'mountain') {
    const alt = hNorm + (n1 - 0.5) * 0.13;
    c.lerp(new Color(0x9a9a63), smoothstep(0.55, 0.82, n2) * (1 - smoothstep(0.22, 0.42, alt)) * 0.5);
    const scree = smoothstep(0.24, 0.5, alt) * (1 - smoothstep(0.62, 0.82, alt));
    c.lerp(new Color(0x8d8a7e), scree * (0.5 + slope * 0.38));
    const rock = clamp(smoothstep(0.38, 0.68, alt) + slope * 1.25, 0, 1);
    c.lerp(new Color(0x5c6063), smoothstep(0.1, 0.85, rock) * 0.92);
    const strata = Math.sin(alt * 42 + n2 * 6) * 0.5 + 0.5;
    c.lerp(new Color(0x44494e), rock * strata * 0.35);
    const snowLine = 0.78 + (n2 - 0.5) * 0.12;
    const snow = smoothstep(snowLine, snowLine + 0.16, alt) * (1 - smoothstep(0.42, 0.84, slope) * 0.78);
    c.lerp(new Color(0xf2f7fb), snow);
    c.lerp(new Color(0xd6e6f2), snow * smoothstep(0.55, 0.9, n1) * 0.32);
  } else if (biome === 'canyon') {
    const strata = fbm(x * 0.012 - 5, z * 0.012 + 21, 3);
    const layers = hNorm * 0.55 + strata * 0.38 + Math.sin(hNorm * 22 + strata * 4) * 0.07;
    c.lerp(new Color(0xf0b276), smoothstep(0.3, 0.82, layers) * 0.8);
    c.lerp(new Color(0x8f4124), clamp(slope * 0.85, 0, 0.7));
    c.lerp(new Color(0xb86638), smoothstep(0.58, 0.88, n2) * 0.35);
    c.lerp(new Color(0x6d3320), (1 - smoothstep(0.05, 0.3, hNorm)) * 0.45);
  } else if (biome === 'rainforest') {
    c.lerp(new Color(0x6a5736), smoothstep(0.62, 0.85, n2 + n1 * 0.1) * 0.5);
    c.lerp(new Color(0x1f6b33), smoothstep(0.56, 0.84, 1 - n1) * 0.42);
    const rdist = Math.abs(x - rfRiverX(z));
    if (rdist < RF_RIVER_HALF + 22) {
      const wet = 1 - smoothstep(RF_RIVER_HALF - 1, RF_RIVER_HALF + 20, rdist);
      c.lerp(new Color(0x4a6b3a), wet * 0.42);
      c.lerp(new Color(0x5d4a2c), wet * (1 - smoothstep(0.05, 0.4, hNorm)) * 0.5);
    }
  } else if (biome === 'ice') {
    c.lerp(new Color(0xa9cde0), smoothstep(0.46, 0.78, n2 + n1 * 0.18) * 0.62);
    c.lerp(new Color(0x8d9ea6), clamp(smoothstep(0.8, 0.95, n1) * (0.3 + slope), 0, 0.55));
    for (const IK of ICE_LAKE_SPECS) {
      const cdd = Math.sqrt((x - IK.x) ** 2 + (z - IK.z) ** 2);
      if (cdd < IK.r - 3) c.lerp(new Color(0x8fc4dc), 0.5);
      else if (cdd < IK.r + 4) {
        const band = Math.sin(smoothstep(IK.r - 3, IK.r + 4, cdd) * Math.PI);
        c.lerp(new Color(0x5e9fc4), band * 0.92);
      }
    }
  } else if (biome === 'volcano') {
    c.lerp(new Color(0x241f1e), smoothstep(0.4, 0.76, n1) * 0.7);
    const crack = smoothstep(0.7, 0.89, n2) * (1 - smoothstep(0.55, 0.8, hNorm));
    c.lerp(new Color(0xd8511c), crack * 0.85);
    const vr = Math.sqrt(x * x + z * z);
    if (vr < 44) {
      const ct = smoothstep(4, 42, vr);
      c.lerp(new Color(0x0a0503), (1 - ct) * 0.98);
      c.lerp(new Color(0x4a2a1a), ct * 0.95);
    }
    if (z > VL_START_Z) {
      const lvD = Math.abs(x - volcanoLavaX(z));
      const lvH = volcanoLavaHalf(z);
      if (lvD < lvH + 18) {
        const lvBank = 1 - smoothstep(lvH, lvH + 18, lvD);
        c.lerp(new Color(0x191313), lvBank * 0.68);
        const lvRim = Math.sin(smoothstep(lvH, lvH + 5, lvD) * Math.PI);
        c.lerp(new Color(0x8f3415), lvRim * 0.72);
      }
    }
  } else if (biome === 'village') {
    const pd = villagePathDist(x, z);
    const sd = Math.sqrt(x * x + z * z);
    const plazaMask = smoothstep(VILLAGE_SQUARE.r - 4, VILLAGE_SQUARE.r - 1, sd);
    const pathMask = (1 - smoothstep(3.2, 5.8, pd)) * plazaMask;
    c.lerp(new Color(0xbca56e), smoothstep(0.6, 0.85, n2) * 0.4);
    if (sd < VILLAGE_SQUARE.r + 6) {
      const sq = 1 - smoothstep(VILLAGE_SQUARE.r - 2, VILLAGE_SQUARE.r + 6, sd);
      const slab = Math.sin(x * 0.55 + Math.floor(z * 0.55) * 1.7) * 0.5 + 0.5;
      c.lerp(new Color(0xc9b088), sq);
      c.lerp(new Color(0x9c8260), sq * slab * 0.55);
    }
    c.lerp(new Color(0xc0a276), pathMask * 0.85);
    c.lerp(new Color(0x9c8058), pathMask * smoothstep(0.55, 0.9, n2) * 0.4);
  } else if (biome === 'island') {
    const ih = islandArchipelagoHeight(x, z);
    // 缓坡沙滩带宽（含水下浅架上的沙底）
    const sandBand = smoothstep(-3.2, 0.6, ih) * (1 - smoothstep(1.6, 4.5, ih));
    c.lerp(new Color(ISLAND_COLORS.sand), sandBand * 0.95);
    c.lerp(new Color(ISLAND_COLORS.sandWet), sandBand * (1 - smoothstep(-0.4, 1.0, ih)) * 0.55);
    const canopy = smoothstep(3.2, 6.5, ih) * (1 - smoothstep(18, 28, ih));
    c.lerp(new Color(ISLAND_COLORS.canopy), canopy * 0.85);
    c.lerp(new Color(ISLAND_COLORS.bushDark), canopy * smoothstep(8, 14, ih) * 0.45);
    // 大陆架浅水色：透出沙底 / 远架转深蓝
    if (ih < -1.2) {
      c.lerp(new Color(0x4a9aaa), clamp((-ih - 1.2) / 4, 0, 0.55));
      c.lerp(new Color(0x2a5a7a), clamp((-ih - 4.5) / 6, 0, 0.75));
    }
    c.lerp(new Color(ISLAND_COLORS.rock), smoothstep(16, 24, ih) * 0.7);
    c.lerp(new Color(ISLAND_COLORS.rockDark), smoothstep(24, 36, ih) * 0.65);
    const rd = islandRiverClosest(x, z).dist;
    if (rd < ISLAND_RIVER.bedHalf + 1.5) {
      const bank = 1 - smoothstep(ISLAND_RIVER.waterHalf, ISLAND_RIVER.bedHalf + 1.5, rd);
      c.lerp(new Color(0x6e5a3a), bank * 0.55);
      c.lerp(new Color(ISLAND_COLORS.sandWet), bank * 0.35);
    }
  }

  const doc = getActiveSceneDoc();
  if (doc?.rivers.length) {
    const { dist, river } = closestRiverDist(doc.rivers, x, z);
    if (river && dist < river.bedHalf + 2) {
      const wet = 1 - smoothstep(river.bedHalf * 0.45, river.bedHalf + 2, dist);
      c.lerp(new Color(0x5a6b4a), wet * 0.42);
      c.lerp(new Color(0x6e5a3a), wet * 0.38);
    }
  }

  return c;
}
