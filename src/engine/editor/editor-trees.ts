/** 编辑器树木可视化层（与程序化植被分离） */
import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
} from 'three';
import { BIOMES } from '../config/biomes';
import type { BiomeId } from '../types';
import type { World } from '../world/World';
import type { EditorTree } from './scene-document';

const MAX_TREES = 2048;

export class EditorTreeLayer {
  readonly root = new Group();
  private trunks: InstancedMesh;
  private canopies: InstancedMesh;
  private dummy = new Object3D();

  constructor() {
    this.root.name = 'editorTreeLayer';
    const trunkGeo = new CylinderGeometry(0.28, 0.42, 4.2, 5);
    const canopyGeo = new ConeGeometry(1.6, 3.2, 6);
    const trunkMat = new MeshStandardMaterial({ color: 0x70512f, flatShading: true, roughness: 1 });
    const canopyMat = new MeshStandardMaterial({ color: 0x3f9c46, flatShading: true, roughness: 1 });
    this.trunks = new InstancedMesh(trunkGeo, trunkMat, MAX_TREES);
    this.canopies = new InstancedMesh(canopyGeo, canopyMat, MAX_TREES);
    this.trunks.count = 0;
    this.canopies.count = 0;
    this.trunks.castShadow = true;
    this.canopies.castShadow = true;
    this.root.add(this.trunks, this.canopies);
  }

  setPalette(biome: BiomeId): void {
    const b = BIOMES[biome];
    (this.trunks.material as MeshStandardMaterial).color.setHex(b.trunk);
    (this.canopies.material as MeshStandardMaterial).color.setHex(b.treeColor);
  }

  sync(world: World, trees: EditorTree[]): void {
    const n = Math.min(trees.length, MAX_TREES);
    this.trunks.count = n;
    this.canopies.count = n;
    for (let i = 0; i < n; i++) {
      const t = trees[i]!;
      const y = world.heightAt(t.x, t.z);
      const s = t.scale;
      const trunkH = 4.2 * s;
      this.dummy.position.set(t.x, y + trunkH * 0.5, t.z);
      this.dummy.rotation.set(0, t.variant * 1.7, 0);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.trunks.setMatrixAt(i, this.dummy.matrix);

      this.dummy.position.set(t.x, y + trunkH + 1.2 * s, t.z);
      this.dummy.scale.set(s * 1.1, s * 1.1, s * 1.1);
      this.dummy.updateMatrix();
      this.canopies.setMatrixAt(i, this.dummy.matrix);
    }
    this.trunks.instanceMatrix.needsUpdate = true;
    this.canopies.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.trunks.geometry.dispose();
    this.canopies.geometry.dispose();
    (this.trunks.material as MeshStandardMaterial).dispose();
    (this.canopies.material as MeshStandardMaterial).dispose();
  }
}
