/** 大陆流式根节点 + 远山/传送阵/峡谷/雪山/雨林/火山 */
import { Group, type WebGLRenderer } from 'three';
import { MOUNTAIN_ORIGIN, PLAINS_ORIGIN } from '../../config/overworld';
import { PORTALS } from '../../config/portals';
import { buildPlainsMountains } from '../plains/mountains';
import { buildPortalMarkers } from '../shared/portalMarker';
import type { World } from '../../world/World';
import { buildOverworldCanyon } from './buildCanyon';
import { buildOverworldMountain } from './buildMountain';
import { buildOverworldOcean } from './buildOcean';
import { buildOverworldRainforest } from './buildRainforest';
import { buildOverworldVolcano } from './buildVolcano';

export type PlainsLod = 'unloaded' | 'shell' | 'full';

export interface PlainsStreamHandle {
  root: Group;
  chunks: Group;
  props: Group;
  lod: PlainsLod;
  portalsBuilt: boolean;
  mountainsBuilt: boolean;
  canyonBuilt: boolean;
  mountainBuilt: boolean;
  rainforestBuilt: boolean;
  volcanoBuilt: boolean;
  oceanBuilt: boolean;
}

export function createPlainsRoot(worldGroup: Group): PlainsStreamHandle {
  const root = new Group();
  root.name = 'overworldTerrain';
  worldGroup.add(root);
  const chunks = new Group();
  chunks.name = 'owChunks';
  root.add(chunks);
  const props = new Group();
  props.name = 'owProps';
  root.add(props);
  return {
    root,
    chunks,
    props,
    lod: 'unloaded',
    portalsBuilt: false,
    mountainsBuilt: false,
    canyonBuilt: false,
    mountainBuilt: false,
    rainforestBuilt: false,
    volcanoBuilt: false,
    oceanBuilt: false,
  };
}

export function ensureOceanProps(handle: PlainsStreamHandle, world: World): void {
  if (handle.oceanBuilt) return;
  buildOverworldOcean(world, handle.props);
  handle.oceanBuilt = true;
}

export function ensureCanyonProps(handle: PlainsStreamHandle, world: World): void {
  if (handle.canyonBuilt) return;
  buildOverworldCanyon(world, handle.props);
  handle.canyonBuilt = true;
}

export function ensureMountainProps(handle: PlainsStreamHandle, world: World): void {
  if (handle.mountainBuilt) return;
  buildOverworldMountain(world, handle.props);
  handle.mountainBuilt = true;
}

export function ensureRainforestProps(handle: PlainsStreamHandle, world: World): void {
  if (handle.rainforestBuilt) return;
  buildOverworldRainforest(world, handle.props);
  handle.rainforestBuilt = true;
}

export function ensureVolcanoProps(handle: PlainsStreamHandle, world: World): void {
  if (handle.volcanoBuilt) return;
  buildOverworldVolcano(world, handle.props);
  handle.volcanoBuilt = true;
}

export function ensurePlainsBackdrop(handle: PlainsStreamHandle): void {
  if (handle.mountainsBuilt) return;
  const g = new Group();
  g.position.set(PLAINS_ORIGIN.x, 0, PLAINS_ORIGIN.z);
  buildPlainsMountains(g);
  handle.props.add(g);
  handle.mountainsBuilt = true;
}

/** 无缝邻接步行对：不建阵柱 */
const SEAMLESS_WALK_TARGETS = new Set([
  'village',
  'plains',
  'mountain',
  'canyon',
  'rainforest',
  'volcano',
]);

export function ensurePlainsPortals(handle: PlainsStreamHandle, world: World): void {
  if (handle.portalsBuilt) return;
  const parent = handle.root.parent;
  if (!parent) return;

  const markers: Array<(typeof PORTALS)[number] & { x: number; z: number }> = [];

  for (const p of PORTALS) {
    if (p.walkDisabled) continue;
    if (p.biome === 'plains') {
      if (SEAMLESS_WALK_TARGETS.has(p.target)) continue;
      markers.push({
        ...p,
        x: p.x + PLAINS_ORIGIN.x,
        z: p.z + PLAINS_ORIGIN.z,
      });
      continue;
    }
    // 雪山主峰 → 冰雪（仍切场景）
    if (p.biome === 'mountain' && p.target === 'ice') {
      markers.push({
        ...p,
        x: p.x + MOUNTAIN_ORIGIN.x,
        z: p.z + MOUNTAIN_ORIGIN.z,
      });
    }
  }

  buildPortalMarkers(world, parent as Group, markers);
  handle.portalsBuilt = true;
}

export function buildPlainsShell(handle: PlainsStreamHandle, _renderer: WebGLRenderer): void {
  handle.lod = 'shell';
}
