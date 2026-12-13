/** 无缝大陆：雨林河道水面 + 瀑布（世界坐标，连续一条河） */
import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';
import { RF_FALL_Z, RF_RIVER_HALF } from '../../config/geo';
import { LAND_BOUNDS, OCEAN, RAINFOREST_ORIGIN } from '../../config/overworld';
import { clamp, lerp, smoothstep } from '../../core/math';
import type { World } from '../../world/World';
import { makeFallTexture, makeRiverTexture } from '../shared/textures';
import { heightAt, rfRiverX, rfWaterY } from '../terrain/height';

function toWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + RAINFOREST_ORIGIN.x, z: lz + RAINFOREST_ORIGIN.z };
}

/** 河道水面高度：与地形同用 overworld 高度，再叠本地水位相对河岸的抬升 */
function waterYAt(
  world: World,
  lx: number,
  lz: number,
  yOff: number,
  edge: number,
  wide: boolean,
): number {
  const w = toWorld(lx, lz);
  const terrain = world.heightAt(w.x, w.z);
  const bank = heightAt('rainforest', lx, lz);
  const wyLocal = rfWaterY(lz);
  const waterLift = wyLocal - bank;
  if (wide) {
    return (
      terrain +
      waterLift +
      yOff -
      smoothstep(0.82, 1, edge) * (waterLift + yOff + 0.45)
    );
  }
  return terrain + waterLift + yOff - smoothstep(0.8, 1, edge) * 0.42;
}

export function buildOverworldRainforest(world: World, propsParent: Group): Group {
  const g = new Group();
  g.name = 'owRainforestProps';
  const tex = makeRiverTexture();
  tex.repeat.set(1, 10);
  world.flowTexs.push(tex);

  const zStart = -200;
  const zEnd = 200;
  const step = 2;
  const inlandRows = Math.floor((zEnd - zStart) / step) + 1;

  // 出海口折线：从南端 tip 接到外海（与内陆段共用同一套半宽/高度算法）
  const tipLx = rfRiverX(zStart);
  const tip = toWorld(tipLx, zStart);
  const mouth = {
    x: Math.min(tip.x + 48, LAND_BOUNDS.maxX + OCEAN.rim * 0.12),
    z: LAND_BOUNDS.minZ - OCEAN.rim * 0.18,
  };
  const mouthSegs = 40;

  type Sample = { lx: number; lz: number; wx: number; wz: number; along: number };

  function buildSpine(): Sample[] {
    const samples: Sample[] = [];
    // 出海口：t=0 在 tip（与内陆南端重合），向外海
    for (let i = mouthSegs; i >= 1; i--) {
      const t = i / mouthSegs;
      const wx = lerp(tip.x, mouth.x, t);
      const wz = lerp(tip.z, mouth.z, t);
      samples.push({
        lx: wx - RAINFOREST_ORIGIN.x,
        lz: wz - RAINFOREST_ORIGIN.z,
        wx,
        wz,
        along: -t,
      });
    }
    // 内陆段：沿局部 Z，含瀑布区（不再挖空，保证一条连续带）
    for (let r = 0; r < inlandRows; r++) {
      const lz = zStart + r * step;
      const lx = rfRiverX(lz);
      const w = toWorld(lx, lz);
      samples.push({ lx, lz, wx: w.x, wz: w.z, along: (lz - zStart) / (zEnd - zStart) });
    }
    return samples;
  }

  const spine = buildSpine();

  function ribbon(widthFrac: number, color: number, opacity: number, yOff: number): void {
    const N = 8;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const rows = spine.length;

    for (let r = 0; r < rows; r++) {
      const s0 = spine[r]!;
      const s1 = spine[Math.min(r + 1, rows - 1)]!;
      const sPrev = spine[Math.max(r - 1, 0)]!;
      // 半宽方向：沿流向切线的垂直（XZ）
      let tx = s1.wx - sPrev.wx;
      let tz = s1.wz - sPrev.wz;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      const nx = -tz;
      const nz = tx;

      // 出海段加宽；瀑布附近略收
      const nearFall = 1 - Math.abs(s0.lz - RF_FALL_Z) / 8;
      const fallNarrow = nearFall > 0 ? lerp(1, 0.92, clamp(nearFall, 0, 1)) : 1;
      const mouthWide = s0.along < 0 ? lerp(1, 1.55, -s0.along) : 1;
      const half = RF_RIVER_HALF * widthFrac * fallNarrow * mouthWide;

      for (let s = 0; s <= N; s++) {
        const off = (s / N) * 2 - 1;
        const edge = Math.abs(off);
        const wx = s0.wx + nx * off * half;
        const wz = s0.wz + nz * off * half;
        const lx = wx - RAINFOREST_ORIGIN.x;
        const lz = wz - RAINFOREST_ORIGIN.z;
        let y: number;
        if (s0.along < 0) {
          // 出海：贴 overworld 地表，不低于海面
          y = Math.max(world.heightAt(wx, wz) + yOff + 0.1, OCEAN.seaY + 0.06);
          y -= smoothstep(0.8, 1, edge) * 0.35;
        } else {
          y = waterYAt(world, lx, lz, yOff, edge, widthFrac >= 0.99);
        }
        positions.push(wx, y, wz);
        uvs.push(s / N, s0.along * 10);
      }
    }

    for (let r2 = 0; r2 < rows - 1; r2++) {
      for (let s = 0; s < N; s++) {
        const a = r2 * (N + 1) + s;
        const b = (r2 + 1) * (N + 1) + s;
        indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    g.add(
      new Mesh(
        geo,
        new MeshStandardMaterial({
          color,
          map: tex,
          transparent: true,
          opacity,
          roughness: 0.22,
          metalness: 0.06,
          side: DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }

  ribbon(1.0, 0x1f7e93, 0.55, -0.18);
  ribbon(0.62, 0x38b6cf, 0.85, 0.02);
  ribbon(0.22, 0xa8ecf0, 0.5, 0.12);

  // 瀑布水幕：按上下游中心对齐，盖住落差
  const topLz = RF_FALL_Z + 3.2;
  const botLz = RF_FALL_Z - 3.2;
  const topC = toWorld(rfRiverX(topLz), topLz);
  const botC = toWorld(rfRiverX(botLz), botLz);
  const midX = (topC.x + botC.x) * 0.5;
  const midZ = (topC.z + botC.z) * 0.5;
  const topY = waterYAt(world, rfRiverX(topLz), topLz, 0.1, 0, true) + 0.6;
  const botY = waterYAt(world, rfRiverX(botLz), botLz, 0.1, 0, true) - 0.3;
  const fallW = RF_RIVER_HALF * 2.15;
  const fallTex = makeFallTexture();
  world.flowTexs.push(fallTex);
  const fall = new Mesh(
    new PlaneGeometry(fallW, Math.max(2.5, topY - botY), 8, 12),
    new MeshStandardMaterial({
      color: 0xd8f4ff,
      map: fallTex,
      transparent: true,
      opacity: 0.9,
      roughness: 0.18,
      metalness: 0.05,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  fall.position.set(midX, (topY + botY) * 0.5, midZ);
  fall.rotation.y = Math.atan2(topC.x - botC.x, topC.z - botC.z);
  g.add(fall);

  propsParent.add(g);
  return g;
}
