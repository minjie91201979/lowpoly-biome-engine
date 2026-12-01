/** 采集/矿点占位 mesh，挂 World.gatherNodes */
import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import { nodesForBiome, type GatherKind } from '../../config/gather-nodes';
import type { BiomeId } from '../../types';
import type { World } from '../../world/World';

export interface GatherNodeRuntime {
  kind: GatherKind;
  x: number;
  z: number;
  usesLeft: number;
  item: import('../../config/items').ItemId;
  amountMin: number;
  amountMax: number;
  mesh: Group;
  depleted: boolean;
}

const bushMat = new MeshStandardMaterial({ color: 0x4f9c46, roughness: 0.85 });
const rockMat = new MeshStandardMaterial({ color: 0x8a8680, roughness: 0.75, metalness: 0.15 });
const sphereGeo = new SphereGeometry(0.55, 8, 6);
const cylGeo = new CylinderGeometry(0.7, 0.9, 0.55, 7);

export function buildGatherNodes(world: World, biome: BiomeId, group: Group): void {
  world.gatherNodes = [];
  const defs = nodesForBiome(biome);
  for (const d of defs) {
    const mesh = new Group();
    if (d.kind === 'forage') {
      const a = new Mesh(sphereGeo, bushMat);
      a.position.y = 0.45;
      const b = new Mesh(sphereGeo, bushMat);
      b.scale.setScalar(0.7);
      b.position.set(0.35, 0.35, -0.1);
      mesh.add(a, b);
    } else {
      const rock = new Mesh(cylGeo, rockMat);
      rock.position.y = 0.28;
      mesh.add(rock);
    }
    const y = world.surfaceHeightAt(d.x, d.z);
    mesh.position.set(d.x, y, d.z);
    group.add(mesh);
    world.gatherNodes.push({
      kind: d.kind,
      x: d.x,
      z: d.z,
      usesLeft: d.uses,
      item: d.item,
      amountMin: d.amountMin,
      amountMax: d.amountMax,
      mesh,
      depleted: false,
    });
  }
}

export function refreshGatherNodeY(world: World): void {
  for (const n of world.gatherNodes) {
    n.mesh.position.y = world.surfaceHeightAt(n.x, n.z);
  }
}
