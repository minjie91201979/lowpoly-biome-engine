/** 农田：四块作物轮作 + 收获特效 */
import { Color, Group, type Mesh } from 'three';
import { FARM_PLOTS, FARM_REGION } from '../../config/village';
import { clamp, lerp, rand, smoothstep } from '../../core/math';
import type { World } from '../../world/World';
import type { FarmPlantRuntime, FarmPlotRuntime } from './types';
import { C_PUMP_GREEN, C_PUMP_ORANGE, C_WHEAT_GOLD, C_WHEAT_GREEN } from './types';
import { VBBox, VBCone, VBIco, VBM } from './prims';
import { makeVillager } from './npcs';

function farmGrowth(t: number): number {
  if (t < 0.3) return lerp(0.12, 0.5, t / 0.3);
  if (t < 0.75) return lerp(0.5, 1, (t - 0.3) / 0.45);
  return 1;
}

function makeWheatPlant(lx: number, lz: number, plot: FarmPlotRuntime): FarmPlantRuntime {
  const g = new Group();
  g.position.set(lx, 0.92, lz);
  VBBox(g, plot.stalkMat, 0.13, 1.9, 0.13, 0, 0.95, 0, rand(-0.12, 0.12));
  const head = VBBox(g, plot.headMat, 0.3, 0.8, 0.3, 0, 2.12, 0, rand(0, 3));
  head.scale.setScalar(0.001);
  plot.mesh.add(g);
  return { g, head, jit: rand(0.85, 1.15), kind: 'wheat' };
}

function makePumpkinPlant(lx: number, lz: number, plot: FarmPlotRuntime): FarmPlantRuntime {
  const g = new Group();
  g.position.set(lx, 0.9, lz);
  VBIco(g, plot.leafMat, 0.62, 0, 0.32, 0);
  const fruit = VBIco(g, plot.fruitMat, 0.72, 0.34, 0.38, -0.4);
  fruit.scale.setScalar(0.001);
  plot.mesh.add(g);
  return { g, fruit, jit: rand(0.85, 1.15), kind: 'pumpkin' };
}

function makeTomatoPlant(lx: number, lz: number, plot: FarmPlotRuntime): FarmPlantRuntime {
  const g = new Group();
  g.position.set(lx, 0.9, lz);
  VBCone(g, plot.bushMat, 0.8, 1.6, 6, 0, 1.0, 0);
  const fruits: Mesh[] = [];
  for (let f = 0; f < 4; f++) {
    const fr = VBIco(g, plot.tomatoFruitMat, 0.2, rand(-0.5, 0.5), rand(0.6, 1.3), rand(-0.5, 0.5));
    fr.scale.setScalar(0.001);
    fruits.push(fr);
  }
  plot.mesh.add(g);
  return { g, fruits, jit: rand(0.85, 1.15), kind: 'tomato' };
}

function makeCornPlant(lx: number, lz: number, plot: FarmPlotRuntime): FarmPlantRuntime {
  const g = new Group();
  g.position.set(lx, 0.9, lz);
  VBBox(g, plot.stalkMat, 0.22, 2.9, 0.22, 0, 1.45, 0);
  const cob = VBBox(g, plot.cobMat, 0.28, 0.7, 0.28, 0.3, 1.55, 0.1, 0, 0.25);
  cob.scale.setScalar(0.001);
  plot.mesh.add(g);
  return { g, cob, jit: rand(0.85, 1.15), kind: 'corn' };
}

function farmHarvest(world: World, group: Group, P: FarmPlotRuntime): void {
  const colors: Record<string, number> = {
    wheat: 0xd8b34a,
    pumpkin: 0xe07818,
    tomato: 0xd9402a,
    corn: 0xe8c95a,
  };
  const hx = P.cx + (P.cx < 50 ? 1 : -1) * (P.w / 2 + 1.8);
  const hz = P.cz + (P.cz < 47 ? 1 : -1) * (P.d / 2 + 1.8);
  const g = new Group();
  g.position.set(hx, FARM_REGION.y + 0.1, hz);
  VBBox(g, VBM(0x9a7850), 1.7, 0.9, 1.3, 0, 0.45, 0);
  for (let k = 0; k < 5; k++) {
    const it = VBIco(g, VBM(colors[P.crop]!), 0.3, rand(-0.55, 0.55), 1.12 + rand(0, 0.18), rand(-0.4, 0.4));
    it.rotation.y = rand(0, 6.28);
  }
  group.add(g);
  world.farmFx.push({ mesh: g, life: 5, max: 5 });
}

export function buildFarm(world: World, group: Group): void {
  world.farmPlots = [];
  FARM_PLOTS.forEach((FP, pi) => {
    const w = FP.x1 - FP.x0;
    const d = FP.z1 - FP.z0;
    const cx = (FP.x0 + FP.x1) / 2;
    const cz = (FP.z0 + FP.z1) / 2;
    const root = new Group();
    root.position.set(cx, FARM_REGION.y, cz);
    VBBox(root, VBM(0x8a6a42), w + 1.4, 0.55, d + 1.4, 0, 0.27, 0);
    VBBox(root, VBM(0x5e4326), w - 0.2, 0.5, d - 0.2, 0, 0.5, 0);
    const ridgeN = 5;
    for (let ri = 0; ri < ridgeN; ri++) {
      const rz = -d / 2 + 2.2 + ri * ((d - 4.4) / (ridgeN - 1));
      VBBox(root, VBM(0x6d4f2e), w - 2.6, 0.34, 1.5, 0, 0.78, rz);
    }
    group.add(root);

    const plot: FarmPlotRuntime = {
      mesh: root,
      cx,
      cz,
      w,
      d,
      crop: FP.crop,
      cycle: FP.cycle,
      timer: rand(0, FP.cycle * 0.5),
      plants: [],
      npc: null,
      phase: pi * 1.7,
      stalkMat: VBM(0x55a639),
      headMat: VBM(0xd9b552),
      leafMat: VBM(0x4f9a38),
      fruitMat: VBM(0x7aa03c),
      bushMat: VBM(0x3f8a3a),
      tomatoFruitMat: VBM(0xd9402a),
      cobMat: VBM(0xe8c95a),
    };

    if (FP.crop === 'wheat') {
      for (let j = 0; j < ridgeN; j++) {
        const wz = -d / 2 + 2.2 + j * ((d - 4.4) / (ridgeN - 1));
        for (let k = 0; k < 8; k++) {
          plot.plants.push(makeWheatPlant((k - 3.5) * 2.9 + rand(-0.6, 0.6), wz + rand(-0.5, 0.5), plot));
        }
      }
    } else if (FP.crop === 'pumpkin') {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 4; k++) {
          plot.plants.push(
            makePumpkinPlant(
              (k - 1.5) * (w / 4.8) + rand(-0.7, 0.7),
              -d / 2 + 4 + j * ((d - 8) / 2) + rand(-0.7, 0.7),
              plot,
            ),
          );
        }
      }
    } else if (FP.crop === 'tomato') {
      for (let j = 0; j < 3; j++) {
        for (let k = 0; k < 4; k++) {
          plot.plants.push(
            makeTomatoPlant(
              (k - 1.5) * (w / 4.8) + rand(-0.7, 0.7),
              -d / 2 + 4 + j * ((d - 8) / 2) + rand(-0.7, 0.7),
              plot,
            ),
          );
        }
      }
    } else {
      for (let j = 0; j < ridgeN; j++) {
        const cz2 = -d / 2 + 2.2 + j * ((d - 4.4) / (ridgeN - 1));
        for (let k = 0; k < 6; k++) {
          plot.plants.push(makeCornPlant((k - 2.5) * 3.7 + rand(-0.7, 0.7), cz2 + rand(-0.5, 0.5), plot));
        }
      }
    }

    const npc = makeVillager([0, 1, 7, 5][pi] ?? 0, 'hoe');
    const fx0 = cx < 50 ? 1 : -1;
    const fz0 = cz < 47 ? 1 : -1;
    npc.position.set(cx + fx0 * (w / 2 - 2.6), FARM_REGION.y + 0.8, cz + fz0 * (d / 2 - 2.6));
    npc.rotation.y = Math.atan2(-fx0, -fz0);
    group.add(npc);
    plot.npc = npc;
    world.addCollider(cx, cz, 10.5, FARM_REGION.y + 1.2);
    world.farmPlots.push(plot);
  });
}

export function updateFarmCrops(dt: number, time: number, world: World): void {
  const green = new Color(C_WHEAT_GREEN.r, C_WHEAT_GREEN.g, C_WHEAT_GREEN.b);
  const gold = new Color(C_WHEAT_GOLD.r, C_WHEAT_GOLD.g, C_WHEAT_GOLD.b);
  const pg = new Color(C_PUMP_GREEN.r, C_PUMP_GREEN.g, C_PUMP_GREEN.b);
  const po = new Color(C_PUMP_ORANGE.r, C_PUMP_ORANGE.g, C_PUMP_ORANGE.b);

  for (const P of world.farmPlots) {
    P.timer += dt;
    if (P.timer >= P.cycle) {
      P.timer -= P.cycle;
      farmHarvest(world, world.worldGroup!, P);
    }
    const t = P.timer / P.cycle;
    const grow = farmGrowth(t);
    const ripe = smoothstep(0.72, 0.85, t);
    const headT = smoothstep(0.45, 0.82, t);
    const fruitT = smoothstep(0.18, 0.82, t);
    const bearT = smoothstep(0.55, 0.86, t);

    if (P.crop === 'wheat') {
      const gmix = smoothstep(0.5, 0.8, t);
      P.stalkMat.color.copy(green).lerp(gold, gmix);
      P.headMat.color.copy(green).lerp(gold, gmix);
    } else if (P.crop === 'pumpkin') {
      P.fruitMat.color.copy(pg).lerp(po, smoothstep(0.35, 0.78, t));
    }

    for (const pl of P.plants) {
      pl.g.scale.set(0.55 + 0.45 * grow, Math.max(0.08, grow * pl.jit), 0.55 + 0.45 * grow);
      if (pl.kind === 'wheat' && pl.head) {
        pl.head.scale.setScalar(Math.max(0.001, headT * pl.jit));
      } else if (pl.kind === 'pumpkin' && pl.fruit) {
        pl.fruit.scale.setScalar(Math.max(0.001, (0.12 + 0.88 * fruitT) * grow * pl.jit));
      } else if (pl.kind === 'tomato' && pl.fruits) {
        for (const fr of pl.fruits) fr.scale.setScalar(Math.max(0.001, bearT * pl.jit));
      } else if (pl.kind === 'corn' && pl.cob) {
        pl.cob.scale.setScalar(Math.max(0.001, bearT * pl.jit));
      }
    }

    if (P.npc) {
      const arms = P.npc.userData.arms as Group[] | undefined;
      const swing = ripe > 0.9 ? 0 : Math.sin(time * 2.4 + P.phase) * 0.5;
      if (arms?.[1]) arms[1].rotation.x = -0.55 + swing;
      if (arms?.[0]) arms[0].rotation.x = -0.2 - swing * 0.35;
      P.npc.position.y =
        FARM_REGION.y + 0.8 + (ripe > 0.9 ? 0.06 : Math.abs(Math.sin(time * 2.4 + P.phase)) * 0.04);
    }
  }

  for (let i = world.farmFx.length - 1; i >= 0; i--) {
    const fx = world.farmFx[i]!;
    fx.life -= dt;
    const ph = fx.life / fx.max;
    const sc =
      ph > 0.8 ? lerp(1.25, 1, (1 - ph) / 0.2) : lerp(0.2, 1, clamp((ph - 0.25) / 0.55, 0, 1));
    fx.mesh.scale.setScalar(Math.max(0.001, sc));
    fx.mesh.rotation.y += dt * 0.5;
    if (fx.life <= 0) {
      world.worldGroup?.remove(fx.mesh);
      world.farmFx.splice(i, 1);
    }
  }
}