/** 组装新手村：地标、路网、栅栏、农田、马棚、NPC */
import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Object3D,
} from 'three';
import {
  VILLAGE_CHURCH,
  VILLAGE_CHURCH_WOODS,
  VILLAGE_FLAT,
  VILLAGE_GRAVEYARD,
  VILLAGE_PATHS,
  VILLAGE_SQUARE,
} from '../../config/village';
import { clamp, rand } from '../../core/math';
import type { World } from '../../world/World';
import { inChurchWoods, inGraveyardRegion, inStableRegion, villageBuildingDist } from './query';
import {
  buildVillagePlaza,
  decorateBigTree,
  makeAncestralHall,
  makeBellTower,
  makeBlacksmith,
  makeGeneralStore,
  makeStoneLantern,
  addMeshRoofStand,
  addRoofStand,
  makeVillageChurch,
  makeVillageHouse,
  makeWell,
} from './buildings';
import { buildFarm } from './farm';
import { makeSmokePuff } from './fx';
import { buildChurchGraveyard } from './graveyard';
import { buildVillageNPCs } from './npcs';
import { overworldConnectorPath } from '../overworld/roads';
import { buildVillagePathSegment, distAlongPaths, villageRoadSpans } from './paths';
import { buildStable } from './stable';

function layRoadsideHouses(world: World, group: Group, dummy: Object3D): Group[] {
  const homes: Group[] = [];
  const occupied: Array<[number, number, number]> = [
    [-78, -84, 12],
    [82, -86, 12],
    [-86, -6, 10],
    [96, 8, 10],
    [-80, 92, 9],
    [-18, 104, 9],
    [92, 96, 14],
    [VILLAGE_CHURCH.x, VILLAGE_CHURCH.z, 18],
    [VILLAGE_CHURCH.x, VILLAGE_CHURCH.z + 18, 14],
    [VILLAGE_GRAVEYARD.x, VILLAGE_GRAVEYARD.z, 18],
    [VILLAGE_CHURCH_WOODS.x, VILLAGE_CHURCH_WOODS.z, 16],
  ];
  const clear = (px: number, pz: number, r: number): boolean => {
    if (inStableRegion(px, pz, r + 3)) return false;
    if (inGraveyardRegion(px, pz, r + 2) || inChurchWoods(px, pz, r + 2)) return false;
    // 教堂本体 + 门前前坪不刷路边房
    if (Math.abs(px - VILLAGE_CHURCH.x) < 16 + r && pz > VILLAGE_CHURCH.z - 14 && pz < -20) {
      return false;
    }
    for (const o of occupied) {
      if (Math.hypot(px - o[0], pz - o[1]) < o[2] + r) return false;
    }
    return true;
  };
  const ROAD_CLEAR = 7.5;
  const HOUSE_PAL: Array<[number, number]> = [
    [0xd8ccae, 0x7ab537],
    [0xc9b896, 0x8b5a2b],
    [0xb8a888, 0x6a994e],
    [0xe8dcc0, 0xc9622e],
  ];
  const STEP = 12;
  const off = 9;
  let seq = 0;

  const layOnRoad = (P: readonly [number, number, number, number]): void => {
    const ax = P[0];
    const az = P[1];
    const bx = P[2];
    const bz = P[3];
    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 16) return;
    const ux = dx / len;
    const uz = dz / len;
    const nx = -uz;
    const nz = ux;
    const spans = villageRoadSpans(ax, az, dx, dz);
    if (!spans.length) return;
    for (const sp of spans) {
      let s = sp[0] * len + rand(3, 6);
      const t1 = sp[1] * len;
      while (s < t1 - 3) {
        seq++;
        const side = seq % 2 ? 1 : -1;
        const px = ax + ux * s + nx * side * off;
        const pz = az + uz * s + nz * side * off;
        const dRoad = distAlongPaths(px, pz, VILLAGE_PATHS);
        if (clear(px, pz, 5.4) && dRoad >= ROAD_CLEAR) {
          const rotToRoad = Math.atan2(-nx * side, -nz * side);
          if (Math.random() < 0.4) {
            const st = makeGeneralStore(dummy);
            st.position.set(px, world.heightAt(px, pz) + 0.1, pz);
            st.rotation.y = rotToRoad;
            group.add(st);
            world.addCollider(px, pz, 6.2, world.heightAt(px, pz) + 1.0);
            addRoofStand(world, px, pz, world.heightAt(px, pz) + 0.1, 9.4, 7.2, 5.0, 1.6, 0);
          } else {
            const pal = HOUSE_PAL[Math.floor(rand(0, HOUSE_PAL.length))]!;
            const hh = makeVillageHouse(
              {
                style: 'villager',
                wall: pal[0],
                roof: pal[1],
                w: rand(7.5, 9.5),
                d: rand(6.5, 8),
                h: rand(3.4, 4.2),
                roofH: rand(2.4, 3.1),
                chimney: false,
              },
              dummy,
            );
            hh.position.set(px, world.heightAt(px, pz) + 0.1, pz);
            hh.rotation.y = rotToRoad;
            group.add(hh);
            homes.push(hh);
            world.addCollider(px, pz, 5.4, world.heightAt(px, pz) + 1.0);
            addMeshRoofStand(world, hh);
          }
          occupied.push([px, pz, 7.5]);
        }
        s += STEP;
      }
    }
  };

  for (const P of VILLAGE_PATHS) {
    if (P[0] === 0 && P[1] === 126) continue;
    layOnRoad(P);
  }
  return homes;
}

function buildForestPatch(world: World, group: Group): void {
  const trunkMat = new MeshStandardMaterial({ color: 0x6b4e2e, flatShading: true, roughness: 1 });
  const leafMat = new MeshStandardMaterial({ color: 0x3f9c46, flatShading: true, roughness: 1 });
  const specs: Array<[number, number]> = [];
  for (let fi = 0; fi < 26; fi++) {
    const fa = rand(0, 6.28);
    const fr = Math.sqrt(Math.random()) * 20;
    specs.push([92 + Math.cos(fa) * fr, 96 + Math.sin(fa) * fr]);
  }
  specs.push([76, 88], [108, 86], [106, 106], [80, 108]);
  for (const fs of specs) {
    const tx = fs[0];
    const tz = fs[1];
    const ty = world.heightAt(tx, tz);
    const ts = rand(0.85, 1.5);
    const fTrunk = new Mesh(new CylinderGeometry(0.4 * ts, 0.6 * ts, 5.2 * ts, 5), trunkMat);
    fTrunk.position.set(tx, ty + 2.6 * ts, tz);
    fTrunk.castShadow = true;
    group.add(fTrunk);
    const fCrown = new Mesh(new DodecahedronGeometry(3.0 * ts, 0), leafMat);
    fCrown.position.set(tx, ty + 5.2 * ts + 1.6 * ts, tz);
    fCrown.rotation.set(rand(0, 0.5), rand(0, 6.28), rand(0, 0.5));
    fCrown.castShadow = true;
    group.add(fCrown);
    world.addCollider(tx, tz, 0.7 * ts + 0.2, ty + 5.2 * ts);
    world.addPlatform(tx, tz, 1.6 * ts, ty + 5.2 * ts + 2.6 * ts);
  }
}

function buildRoadsideFences(world: World, group: Group, dummy: Object3D): void {
  const roadHalf = 6.6;
  const flowerCols = [0xff77a8, 0xf6d25b, 0xffffff, 0xe86a4f, 0xa679e0, 0xff9f43];
  const woodMat = new MeshStandardMaterial({ color: 0x9a7850, flatShading: true, roughness: 1 });
  const postGeo = new BoxGeometry(0.26, 1.7, 0.26);
  const railGeo = new BoxGeometry(3.4, 0.15, 0.12);
  const chains: Array<Array<[number, number]>> = [];
  const flowerPts: Array<[number, number, number, number]> = [];

  VILLAGE_PATHS.forEach((P, pi) => {
    // 无缝：北向出路两侧不建路旁栅栏，避免观感/通行被夹住
    if (world.overworldActive && P[0] === 0 && P[2] === 0 && Math.min(P[1], P[3]) >= 100) {
      return;
    }
    const dx = P[2] - P[0];
    const dz = P[3] - P[1];
    const len = Math.hypot(dx, dz) || 1;
    const dnx = -dz / len;
    const dnz = dx / len;
    const n = Math.floor(len / 3.4);
    for (const side of [-1, 1] as const) {
      const chain: Array<[number, number]> = [];
      for (let s2 = 0; s2 <= n; s2++) {
        const t2 = n === 0 ? 0 : s2 / n;
        const cx = P[0] + dx * t2;
        const cz = P[1] + dz * t2;
        if (Math.hypot(cx, cz) < VILLAGE_SQUARE.r - 2) continue;
        if (villageBuildingDist(cx, cz) < 14) continue;
        if (inGraveyardRegion(cx, cz, 3) || inChurchWoods(cx, cz, 3)) continue;
        let od = 1e9;
        for (let pj = 0; pj < VILLAGE_PATHS.length; pj++) {
          if (pj === pi) continue;
          const Q = VILLAGE_PATHS[pj]!;
          const qdx = Q[2] - Q[0];
          const qdz = Q[3] - Q[1];
          const ql2 = qdx * qdx + qdz * qdz || 1;
          const qt = clamp(((cx - Q[0]) * qdx + (cz - Q[1]) * qdz) / ql2, 0, 1);
          const qx = Q[0] + qdx * qt;
          const qz = Q[1] + qdz * qt;
          od = Math.min(od, Math.hypot(cx - qx, cz - qz));
        }
        if (od < roadHalf + 3.4) continue;
        if (cx < -104 || cx > 112 || cz < -100 || cz > 132) continue;
        chain.push([cx + dnx * roadHalf * side, cz + dnz * roadHalf * side]);
        const fkMax = s2 % 2 === 0 ? 2 : 1;
        for (let fk = 0; fk < fkMax; fk++) {
          const foff = roadHalf - 1.0 - fk * 1.5 - rand(0, 0.7);
          const fj = rand(-0.9, 0.9);
          flowerPts.push([
            cx + dnx * foff * side + (dx / len) * fj,
            cz + dnz * foff * side + (dz / len) * fj,
            flowerCols[(s2 + fk * 3 + (side > 0 ? 2 : 0)) % flowerCols.length]!,
            rand(0.85, 1.45),
          ]);
        }
      }
      if (chain.length > 1) chains.push(chain);
    }
  });

  let total = 0;
  for (const c of chains) total += c.length;
  if (!total) return;

  const postMesh = new InstancedMesh(postGeo, woodMat, total);
  const railMesh = new InstancedMesh(railGeo, woodMat, total * 2);
  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let rz1 = 0; rz1 < total * 2; rz1++) railMesh.setMatrixAt(rz1, dummy.matrix);

  let idx = 0;
  chains.forEach((chain) => {
    chain.forEach((p2, ci) => {
      const py = world.heightAt(p2[0], p2[1]);
      dummy.position.set(p2[0], py + 0.85, p2[1]);
      dummy.rotation.set(0, 0, rand(-0.05, 0.05));
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postMesh.setMatrixAt(idx, dummy.matrix);

      const nxt = chain[ci + 1];
      if (nxt) {
        const sdx = nxt[0] - p2[0];
        const sdz = nxt[1] - p2[1];
        const segLen = Math.hypot(sdx, sdz);
        if (segLen < 5.2) {
          const mx = (p2[0] + nxt[0]) / 2;
          const mz = (p2[1] + nxt[1]) / 2;
          const my =
            (world.heightAt(p2[0], p2[1]) + world.heightAt(nxt[0], nxt[1])) / 2;
          const ang = Math.atan2(-sdz, sdx);
          for (let rl = 0; rl < 2; rl++) {
            dummy.position.set(mx, my + 0.62 + rl * 0.6, mz);
            dummy.rotation.set(0, ang, 0);
            dummy.scale.set(segLen / 3.4, 1, 1);
            dummy.updateMatrix();
            railMesh.setMatrixAt(idx * 2 + rl, dummy.matrix);
          }
        }
      }
      idx++;
    });
  });
  postMesh.instanceMatrix.needsUpdate = true;
  railMesh.instanceMatrix.needsUpdate = true;
  postMesh.castShadow = true;
  group.add(postMesh, railMesh);

  if (!flowerPts.length) return;
  const headMesh = new InstancedMesh(
    new DodecahedronGeometry(0.44, 0),
    new MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1 }),
    flowerPts.length,
  );
  const coreMesh = new InstancedMesh(
    new IcosahedronGeometry(0.2, 0),
    new MeshStandardMaterial({ color: 0xffd94a, flatShading: true, roughness: 1 }),
    flowerPts.length,
  );
  const stemMesh = new InstancedMesh(
    new CylinderGeometry(0.055, 0.055, 0.7, 4),
    new MeshStandardMaterial({ color: 0x5e9e42, flatShading: true, roughness: 1 }),
    flowerPts.length,
  );
  const fCol = new Color();
  flowerPts.forEach((f2, fi) => {
    const fy = world.heightAt(f2[0], f2[1]);
    const fs = f2[3];
    dummy.position.set(f2[0], fy + 0.85 * fs, f2[1]);
    dummy.rotation.set(0, rand(0, 6.28), 0);
    dummy.scale.set(fs, fs * 0.45, fs);
    dummy.updateMatrix();
    headMesh.setMatrixAt(fi, dummy.matrix);
    fCol.setHex(f2[2]);
    headMesh.setColorAt(fi, fCol);

    dummy.position.set(f2[0], fy + 1.02 * fs, f2[1]);
    dummy.scale.set(fs, fs, fs);
    dummy.updateMatrix();
    coreMesh.setMatrixAt(fi, dummy.matrix);

    dummy.position.set(f2[0], fy + 0.35 * fs, f2[1]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, fs, 1);
    dummy.updateMatrix();
    stemMesh.setMatrixAt(fi, dummy.matrix);
  });
  headMesh.instanceMatrix.needsUpdate = true;
  coreMesh.instanceMatrix.needsUpdate = true;
  stemMesh.instanceMatrix.needsUpdate = true;
  if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
  group.add(headMesh, coreMesh, stemMesh);
}

function buildPerimeterFence(world: World, group: Group, dummy: Object3D): void {
  const fenceMat = new MeshStandardMaterial({ color: 0x8a6a42, flatShading: true, roughness: 1 });
  const fencePostGeo = new BoxGeometry(0.34, 2.0, 0.34);
  const fenceRailGeo = new BoxGeometry(3.4, 0.18, 0.14);
  const fencePosts: Array<[number, number]> = [];
  const BOUNDS = { x0: -110, x1: 118, z0: -106, z1: 140, r: 20 };
  const step = 3.4;
  const edges: Array<[number, number, number, number]> = [
    [BOUNDS.x0 + BOUNDS.r, BOUNDS.z0, BOUNDS.x1 - BOUNDS.r, BOUNDS.z0],
    [BOUNDS.x1, BOUNDS.z0 + BOUNDS.r, BOUNDS.x1, BOUNDS.z1 - BOUNDS.r],
    [BOUNDS.x1 - BOUNDS.r, BOUNDS.z1, BOUNDS.x0 + BOUNDS.r, BOUNDS.z1],
    [BOUNDS.x0, BOUNDS.z1 - BOUNDS.r, BOUNDS.x0, BOUNDS.z0 + BOUNDS.r],
  ];
  const corners: Array<[number, number, number, number]> = [
    [BOUNDS.x1 - BOUNDS.r, BOUNDS.z0 + BOUNDS.r, -Math.PI / 2, 0],
    [BOUNDS.x1 - BOUNDS.r, BOUNDS.z1 - BOUNDS.r, 0, Math.PI / 2],
    [BOUNDS.x0 + BOUNDS.r, BOUNDS.z1 - BOUNDS.r, Math.PI / 2, Math.PI],
    [BOUNDS.x0 + BOUNDS.r, BOUNDS.z0 + BOUNDS.r, Math.PI, Math.PI * 1.5],
  ];
  const pushEdge = (E: [number, number, number, number]): void => {
    const ex = E[2] - E[0];
    const ez = E[3] - E[1];
    const n = Math.max(1, Math.round(Math.hypot(ex, ez) / step));
    for (let ei = 0; ei < n; ei++) {
      const et = ei / n;
      const px = E[0] + ex * et;
      const pz = E[1] + ez * et;
      // 无缝大陆：北侧整段不建栅栏，避免挡住通往平原的地形
      if (world.overworldActive && E[1] === BOUNDS.z1 && E[3] === BOUNDS.z1) continue;
      // 北门缺口（单场景模式）
      if (E[1] === BOUNDS.z1 && E[3] === BOUNDS.z1 && Math.abs(px) < 9) continue;
      // 南侧通往码头的出口缺口（加宽）
      if (E[1] === BOUNDS.z0 && E[3] === BOUNDS.z0 && Math.abs(px) < (world.overworldActive ? 16 : 9)) {
        continue;
      }
      // 东侧通往平原的出口缺口（对齐原大门 z≈8，无缝时加宽）
      if (
        Math.abs(E[0] - BOUNDS.x1) < 0.01 &&
        Math.abs(E[2] - BOUNDS.x1) < 0.01 &&
        Math.abs(pz - 8) < (world.overworldActive ? 14 : 7.5)
      ) {
        continue;
      }
      fencePosts.push([px, pz]);
    }
  };
  const pushCorner = (C: [number, number, number, number]): void => {
    // 无缝时跳过东北/西北角（接北开口）
    if (world.overworldActive && (C[1] === BOUNDS.z1 - BOUNDS.r || Math.abs(C[1] - (BOUNDS.z1 - BOUNDS.r)) < 0.1)) {
      return;
    }
    const n = Math.max(2, Math.round(((C[3] - C[2]) * BOUNDS.r) / step));
    for (let ci = 0; ci < n; ci++) {
      const ca = C[2] + ((C[3] - C[2]) * ci) / n;
      fencePosts.push([C[0] + Math.cos(ca) * BOUNDS.r, C[1] + Math.sin(ca) * BOUNDS.r]);
    }
  };
  pushEdge(edges[0]!);
  pushCorner(corners[0]!);
  pushEdge(edges[1]!);
  pushCorner(corners[1]!);
  pushEdge(edges[2]!);
  pushCorner(corners[2]!);
  pushEdge(edges[3]!);
  pushCorner(corners[3]!);

  const fencePostMesh = new InstancedMesh(fencePostGeo, fenceMat, fencePosts.length);
  const fenceRailMesh = new InstancedMesh(fenceRailGeo, fenceMat, fencePosts.length * 2);
  dummy.scale.set(0, 0, 0);
  dummy.updateMatrix();
  for (let rz0 = 0; rz0 < fencePosts.length * 2; rz0++) {
    fenceRailMesh.setMatrixAt(rz0, dummy.matrix);
  }

  fencePosts.forEach((fp, i2) => {
    const fy = world.heightAt(fp[0], fp[1]);
    dummy.position.set(fp[0], fy + 1.0, fp[1]);
    dummy.rotation.set(0, 0, rand(-0.06, 0.06));
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    fencePostMesh.setMatrixAt(i2, dummy.matrix);

    const nxt = fencePosts[(i2 + 1) % fencePosts.length]!;
    const sdx = nxt[0] - fp[0];
    const sdz = nxt[1] - fp[1];
    const segLen = Math.hypot(sdx, sdz);
    if (segLen > 15) return;
    const mx = (fp[0] + nxt[0]) / 2;
    const mz = (fp[1] + nxt[1]) / 2;
    const my = (world.heightAt(fp[0], fp[1]) + world.heightAt(nxt[0], nxt[1])) / 2;
    const ang = Math.atan2(-sdz, sdx);
    for (let rl = 0; rl < 2; rl++) {
      dummy.position.set(mx, my + 0.7 + rl * 0.75, mz);
      dummy.rotation.set(0, ang, 0);
      dummy.scale.set(segLen / 3.4, 1, 1);
      dummy.updateMatrix();
      fenceRailMesh.setMatrixAt(i2 * 2 + rl, dummy.matrix);
    }
  });
  fencePostMesh.instanceMatrix.needsUpdate = true;
  fenceRailMesh.instanceMatrix.needsUpdate = true;
  fencePostMesh.castShadow = true;
  group.add(fencePostMesh, fenceRailMesh);
}

export function buildVillage(world: World, group: Group, dummy: Object3D): void {
  world.villageFx = { fire: null, bell: null, bellSwing: 0, bellRing: 0, smoke: [] };
  world.villageAssembly = { phase: 'idle', timer: 0, line: 0, cooldown: 0 };
  world.farmPlots = [];
  world.farmFx = [];
  world.horses = [];
  world.villagers = [];
  world.graves = [];

  const S = VILLAGE_SQUARE;
  const sqY = S.y;
  buildVillagePlaza(group, sqY, dummy);

  const trunkMat = new MeshStandardMaterial({ color: 0x6b4e2e, flatShading: true, roughness: 1 });
  const leafMat = new MeshStandardMaterial({ color: 0x3f9c46, flatShading: true, roughness: 1 });
  const bigTree = new Group();
  const trunk = new Mesh(new CylinderGeometry(1.1, 1.7, 8.5, 7), trunkMat);
  trunk.position.y = 4.25;
  bigTree.add(trunk);
  const crownSpec = [
    { y: 9.2, r: 5.6 },
    { y: 11.4, r: 4.4 },
    { y: 13.2, r: 3.0 },
  ];
  for (const cs of crownSpec) {
    const crown = new Mesh(new DodecahedronGeometry(cs.r, 0), leafMat);
    crown.position.y = cs.y;
    crown.rotation.set(rand(0, 0.5), rand(0, 6.28), rand(0, 0.5));
    bigTree.add(crown);
  }
  decorateBigTree(bigTree, crownSpec, dummy);
  bigTree.position.set(-6, sqY, -4);
  group.add(bigTree);
  world.addCollider(-6, -4, 1.9, sqY + 8.5);
  for (const cs of crownSpec) {
    world.addPlatform(-6, -4, Math.max(1.0, cs.r * 0.5), sqY + cs.y + cs.r * 0.55);
  }

  const bellTower = makeBellTower(dummy);
  bellTower.position.set(7, sqY, -5);
  group.add(bellTower);
  world.addCollider(7, -5, 2.9, sqY + 1.0);
  addRoofStand(world, 7, -5, sqY, 5.2, 5.2, 14.0, 4.4, 0);
  world.villageFx.bell = bellTower.userData.bell as Group;

  for (const L of [
    [-16, 8],
    [16, 8],
    [-16, -12],
    [16, -12],
  ] as const) {
    const lant = makeStoneLantern();
    lant.position.set(L[0], sqY, L[1]);
    group.add(lant);
    world.addCollider(L[0], L[1], 0.7, sqY + 3.0);
  }

  const well = makeWell(dummy);
  well.position.set(12, sqY, 10);
  group.add(well);
  world.addCollider(12, 10, 1.8, sqY + 1.2);

  const church = makeVillageChurch(dummy);
  church.position.set(VILLAGE_CHURCH.x, VILLAGE_CHURCH.y, VILLAGE_CHURCH.z);
  church.rotation.y = 0;
  group.add(church);
  world.addCollider(VILLAGE_CHURCH.x, VILLAGE_CHURCH.z, 11.5, VILLAGE_CHURCH.y + 1.2);
  addRoofStand(world, VILLAGE_CHURCH.x, VILLAGE_CHURCH.z, VILLAGE_CHURCH.y, 14.2, 20.4, 6.6, 7.2, 1.05);
  const fountainZ = (church.userData.fountainZ as number | undefined) ?? 17.5;
  const fountainR = (church.userData.fountainR as number | undefined) ?? 2.6;
  world.addCollider(
    VILLAGE_CHURCH.x,
    VILLAGE_CHURCH.z + fountainZ,
    fountainR,
    VILLAGE_CHURCH.y + 1.4,
  );
  buildChurchGraveyard(world, group, dummy);

  for (let bn = 0; bn < 4; bn++) {
    const ba = (bn * Math.PI) / 2 + 0.5;
    const bx = Math.cos(ba) * 13;
    const bz = Math.sin(ba) * 13;
    const bench = new Mesh(
      new BoxGeometry(2.6, 0.5, 0.9),
      new MeshStandardMaterial({ color: 0x8f887c, flatShading: true, roughness: 1 }),
    );
    bench.position.set(bx, sqY + 0.55, bz);
    bench.rotation.y = ba + Math.PI / 2;
    bench.castShadow = true;
    group.add(bench);
  }

  const chief = makeVillageHouse(
    { style: 'chief', wall: 0xe8dcc0, w: 13, d: 10, h: 4.6, roofH: 3.6, chimney: true },
    dummy,
  );
  chief.position.set(-78, VILLAGE_FLAT[1]!.y, -84);
  chief.rotation.y = 0.747;
  group.add(chief);
  const homes: Group[] = [chief];
  world.addCollider(-78, -84, 8.0, VILLAGE_FLAT[1]!.y + 1.0);
  addMeshRoofStand(world, chief);
  {
    const sm = new Vector3(3.77, 8.4, -2.2);
    sm.applyEuler(chief.rotation);
    sm.add(chief.position);
    makeSmokePuff(world, group, sm.x, sm.y + 0.3, sm.z, 4.0, 6.5);
  }

  const shrine = makeAncestralHall(dummy);
  shrine.position.set(82, VILLAGE_FLAT[2]!.y, -86);
  shrine.rotation.y = -0.761;
  group.add(shrine);
  world.addCollider(82, -86, 8.5, VILLAGE_FLAT[2]!.y + 1.2);
  addRoofStand(world, 82, -86, VILLAGE_FLAT[2]!.y, 12.4, 8.4, 4.3, 4.8, 1.1);

  const home = makeVillageHouse({ style: 'villager', wall: 0xd8ccae, w: 9, d: 7.5, h: 3.8, roofH: 2.8 }, dummy);
  home.position.set(-86, VILLAGE_FLAT[3]!.y, -6);
  home.rotation.y = 1.504;
  group.add(home);
  homes.push(home);
  world.addCollider(-86, -6, 6.0, VILLAGE_FLAT[3]!.y + 1.0);
  addMeshRoofStand(world, home);

  // 东侧原大门拆除，只留通往平原的路与栅栏缺口
  buildVillagePathSegment(world, group, 96, 8, 178, 8, 1);

  const smithy = makeBlacksmith(dummy);
  smithy.position.set(-80, VILLAGE_FLAT[5]!.y, 92);
  smithy.rotation.y = 2.426;
  group.add(smithy);
  world.addCollider(-80, 92, 6.6, VILLAGE_FLAT[5]!.y + 1.0);
  addRoofStand(world, -80, 92, VILLAGE_FLAT[5]!.y, 12.2, 8.2, 5.0, 2.3, 0.8);
  world.villageFx.fire = smithy.userData.fire as Mesh;
  {
    const sm = new Vector3(0, 9.7, -2.0);
    sm.applyEuler(smithy.rotation);
    sm.add(smithy.position);
    makeSmokePuff(world, group, sm.x, sm.y + 0.3, sm.z, 3.4, 7.5);
  }

  const store = makeGeneralStore(dummy);
  store.position.set(-18, VILLAGE_FLAT[6]!.y, 104);
  store.rotation.y = 2.972;
  group.add(store);
  world.addCollider(-18, 104, 6.2, VILLAGE_FLAT[6]!.y + 1.0);
  addRoofStand(world, -18, 104, VILLAGE_FLAT[6]!.y, 9.4, 7.2, 5.0, 1.6, 0);

  homes.push(...layRoadsideHouses(world, group, dummy));
  buildForestPatch(world, group);

  for (const P of VILLAGE_PATHS) {
    buildVillagePathSegment(world, group, P[0], P[1], P[2], P[3], 0);
  }
  // 无缝：村北口贴地接到平原路南端
  if (world.overworldActive) {
    const C = overworldConnectorPath();
    buildVillagePathSegment(world, group, C[0], C[1], C[2], C[3], 0);
  }
  buildRoadsideFences(world, group, dummy);
  buildPerimeterFence(world, group, dummy);

  buildFarm(world, group);
  buildStable(world, group, dummy);
  buildVillageNPCs(world, group, homes);
}