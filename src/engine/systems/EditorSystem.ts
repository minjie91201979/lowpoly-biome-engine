/** 场景编辑：射线拾取、笔刷/河道/种树、刷新地形与树层 */
import {
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  RingGeometry,
  Vector2,
  Vector3,
  type Object3D,
} from 'three';
import { EditorTreeLayer } from '../editor/editor-trees';
import { sampleHeightOffset, stampHeightBrush } from '../editor/height-grid';
import { appendRiverPoint, findNearestControlPoint } from '../editor/river-ops';
import type { EditorTool, HeightBrushMode } from '../editor/scene-document';
import { newId } from '../editor/scene-document';
import { getActiveSceneDoc, markDocDirty, resolveBaseBiome } from '../editor/store';
import { refreshTerrainMesh } from '../editor/terrain-refresh';
import { eraseTrees, plantTree } from '../editor/tree-ops';
import type { Input } from '../input/Input';
import type { GameState } from '../world/GameState';
import type { World } from '../world/World';

export class EditorSystem {
  readonly name = 'EditorSystem';

  private raycaster = new Raycaster();
  private ndc = new Vector2();
  private hit = new Vector3();
  private treeLayer: EditorTreeLayer | null = null;
  private brushRing: Mesh | null = null;
  private terrainDirty = false;
  private refreshAcc = 0;
  private painting = false;
  private activeRiverId: string | null = null;
  private dragPoint: { riverId: string; index: number } | null = null;
  private prevKeys: Record<string, boolean> = {};

  tool: EditorTool = 'height';
  brushRadius = 12;
  brushStrength = 0.55;
  brushMode: HeightBrushMode = 'raise';
  riverBedHalf = 6.5;
  riverDepth = 2.4;
  treeEraseRadius = 8;

  onSceneReady(world: World, state: GameState): void {
    this.detachVisuals();
    const group = world.worldGroup;
    if (!group) return;

    this.treeLayer = new EditorTreeLayer();
    this.treeLayer.setPalette(resolveBaseBiome(state.sceneId));
    group.add(this.treeLayer.root);

    const ring = new Mesh(
      new RingGeometry(0.85, 1, 48),
      new MeshBasicMaterial({
        color: 0xff6644,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.name = 'editorBrushRing';
    ring.visible = false;
    group.add(ring);
    this.brushRing = ring;

    this.syncTrees(world);
    this.queueTerrainRefresh();
  }

  private detachVisuals(): void {
    if (this.treeLayer) {
      this.treeLayer.root.removeFromParent();
      this.treeLayer.dispose();
      this.treeLayer = null;
    }
    if (this.brushRing) {
      this.brushRing.removeFromParent();
      (this.brushRing.material as MeshBasicMaterial).dispose();
      this.brushRing.geometry.dispose();
      this.brushRing = null;
    }
  }

  syncTrees(world: World): void {
    const doc = getActiveSceneDoc();
    if (!doc || !this.treeLayer) return;
    this.treeLayer.sync(world, doc.trees);
  }

  queueTerrainRefresh(): void {
    this.terrainDirty = true;
  }

  newRiverStroke(): void {
    this.activeRiverId = null;
  }

  update(dt: number, world: World, state: GameState, input: Input): void {
    if (!state.editorMode) {
      if (this.brushRing) this.brushRing.visible = false;
      this.painting = false;
      this.dragPoint = null;
      this.prevKeys = { ...input.keys };
      return;
    }

    const doc = getActiveSceneDoc();
    if (!doc || !world.worldGroup) {
      this.prevKeys = { ...input.keys };
      return;
    }

    const hit = this.pickGround(world, input);
    if (this.brushRing) {
      if (hit) {
        this.brushRing.visible = true;
        this.brushRing.position.set(hit.x, hit.y + 0.15, hit.z);
        const r =
          this.tool === 'tree'
            ? this.treeEraseRadius
            : this.tool === 'height'
              ? this.brushRadius
              : 3;
        this.brushRing.scale.setScalar(r);
      } else {
        this.brushRing.visible = false;
      }
    }

    const shift = !!input.keys.ShiftLeft || !!input.keys.ShiftRight;
    const leftDown = input.pointer.leftDown;
    const rightDown = input.pointer.rightDown;
    const leftClick = input.pointer.leftClicked;
    const rightClick = input.pointer.rightClicked;

    if (this.tool === 'height' && hit && (leftDown || rightDown)) {
      let mode: HeightBrushMode = this.brushMode;
      if (rightDown) mode = 'lower';
      else if (this.brushMode === 'lower') mode = 'raise';
      const flattenTarget =
        world.heightAt(hit.x, hit.z) - sampleHeightOffset(doc.heightGrid, hit.x, hit.z);
      if (
        stampHeightBrush(
          doc.heightGrid,
          hit.x,
          hit.z,
          this.brushRadius,
          this.brushStrength * Math.min(2.5, dt * 60) * 0.1,
          mode,
          flattenTarget,
        )
      ) {
        markDocDirty();
        this.queueTerrainRefresh();
        this.painting = true;
      }
    } else if (this.painting && !leftDown && !rightDown) {
      this.painting = false;
      this.queueTerrainRefresh();
    }

    if (this.tool === 'river' && hit) {
      if (input.consumeJustPressed('KeyN', this.prevKeys)) {
        this.activeRiverId = null;
      }
      if (leftClick && !shift) {
        let river = doc.rivers.find((r) => r.id === this.activeRiverId);
        if (!river) {
          river = {
            id: newId('river'),
            points: [],
            bedHalf: this.riverBedHalf,
            depth: this.riverDepth,
          };
          doc.rivers.push(river);
          this.activeRiverId = river.id;
        }
        const near = findNearestControlPoint(doc.rivers, hit.x, hit.z, 4);
        if (near && near.river.id === river.id) {
          this.dragPoint = { riverId: near.river.id, index: near.index };
        } else {
          appendRiverPoint(river, { x: hit.x, z: hit.z });
          markDocDirty();
          this.queueTerrainRefresh();
        }
      }
      if (leftDown && this.dragPoint) {
        const river = doc.rivers.find((r) => r.id === this.dragPoint!.riverId);
        const p = river?.points[this.dragPoint.index];
        if (p) {
          p.x = hit.x;
          p.z = hit.z;
          markDocDirty();
          this.queueTerrainRefresh();
        }
      }
      if (!leftDown) this.dragPoint = null;
      if (rightClick) {
        const near = findNearestControlPoint(doc.rivers, hit.x, hit.z, 5);
        if (near) {
          near.river.points.splice(near.index, 1);
          if (near.river.points.length < 2) {
            doc.rivers = doc.rivers.filter((r) => r.id !== near.river.id);
            if (this.activeRiverId === near.river.id) this.activeRiverId = null;
          }
          markDocDirty();
          this.queueTerrainRefresh();
        }
      }
    }

    if (this.tool === 'tree' && hit) {
      if (leftClick && !shift) {
        plantTree(doc.trees, hit.x, hit.z, 0.85 + Math.random() * 0.5, Math.random() * 10);
        markDocDirty();
        this.syncTrees(world);
      }
      if ((leftDown && shift) || rightDown) {
        if (eraseTrees(doc.trees, hit.x, hit.z, this.treeEraseRadius) > 0) {
          markDocDirty();
          this.syncTrees(world);
        }
      }
    }

    if (this.terrainDirty) {
      this.refreshAcc += dt;
      if (this.refreshAcc > 0.08 || (!leftDown && !rightDown)) {
        this.refreshAcc = 0;
        this.terrainDirty = false;
        refreshTerrainMesh(world, resolveBaseBiome(state.sceneId));
        this.syncTrees(world);
      }
    }

    this.prevKeys = { ...input.keys };
  }

  private pickGround(world: World, input: Input): Vector3 | null {
    const mesh = world.worldGroup?.getObjectByName('terrainMesh') as Object3D | undefined;
    if (!mesh) return null;
    this.ndc.set(input.pointer.ndcX, input.pointer.ndcY);
    this.raycaster.setFromCamera(this.ndc, world.camera);
    const hits = this.raycaster.intersectObject(mesh, false);
    if (!hits.length) return null;
    this.hit.copy(hits[0]!.point);
    return this.hit;
  }
}
