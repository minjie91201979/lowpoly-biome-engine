/** 场景编辑文档：覆盖层 schema（高度格 / 河 / 树） */
import { WORLD_SIZE } from '../config/world';
import type { BiomeId } from '../types';

export const SCENE_DOC_VERSION = 1 as const;
export const HEIGHT_GRID_RES = 128;

export type EditorTool = 'height' | 'river' | 'tree';
export type HeightBrushMode = 'raise' | 'lower' | 'flatten' | 'smooth';

export interface HeightGrid {
  res: number;
  worldSize: number;
  /** 行优先 offsets，长度 res*res，加性高度 */
  offsets: number[];
}

export interface RiverPoint {
  x: number;
  z: number;
}

export interface EditorRiver {
  id: string;
  points: RiverPoint[];
  bedHalf: number;
  depth: number;
}

export interface EditorTree {
  id: string;
  x: number;
  z: number;
  scale: number;
  variant: number;
}

export interface SceneDocument {
  version: typeof SCENE_DOC_VERSION;
  id: string;
  name: string;
  baseBiome: BiomeId;
  heightGrid: HeightGrid;
  rivers: EditorRiver[];
  trees: EditorTree[];
}

export function isBuiltinBiomeId(id: string): id is BiomeId {
  return (
    id === 'plains' ||
    id === 'mountain' ||
    id === 'canyon' ||
    id === 'rainforest' ||
    id === 'ice' ||
    id === 'volcano' ||
    id === 'village' ||
    id === 'island'
  );
}

export function emptyHeightGrid(res = HEIGHT_GRID_RES, worldSize = WORLD_SIZE): HeightGrid {
  return {
    res,
    worldSize,
    offsets: new Array(res * res).fill(0),
  };
}

export function createEmptySceneDocument(
  id: string,
  name: string,
  baseBiome: BiomeId,
): SceneDocument {
  return {
    version: SCENE_DOC_VERSION,
    id,
    name,
    baseBiome,
    heightGrid: emptyHeightGrid(),
    rivers: [],
    trees: [],
  };
}

export function newId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e4).toString(36)}`;
}

export function parseSceneDocument(raw: unknown): SceneDocument | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.version !== SCENE_DOC_VERSION) return null;
  if (typeof o.id !== 'string' || typeof o.name !== 'string') return null;
  if (typeof o.baseBiome !== 'string' || !isBuiltinBiomeId(o.baseBiome)) return null;
  const hg = o.heightGrid as Record<string, unknown> | undefined;
  if (!hg || typeof hg.res !== 'number' || typeof hg.worldSize !== 'number') return null;
  if (!Array.isArray(hg.offsets) || hg.offsets.length !== hg.res * hg.res) return null;
  if (!Array.isArray(o.rivers) || !Array.isArray(o.trees)) return null;

  const rivers: EditorRiver[] = [];
  for (const r of o.rivers) {
    if (!r || typeof r !== 'object') continue;
    const rr = r as Record<string, unknown>;
    if (typeof rr.id !== 'string' || !Array.isArray(rr.points)) continue;
    const points: RiverPoint[] = [];
    for (const p of rr.points) {
      if (!p || typeof p !== 'object') continue;
      const pp = p as Record<string, unknown>;
      if (typeof pp.x !== 'number' || typeof pp.z !== 'number') continue;
      points.push({ x: pp.x, z: pp.z });
    }
    rivers.push({
      id: rr.id,
      points,
      bedHalf: typeof rr.bedHalf === 'number' ? rr.bedHalf : 6,
      depth: typeof rr.depth === 'number' ? rr.depth : 2.2,
    });
  }

  const trees: EditorTree[] = [];
  for (const t of o.trees) {
    if (!t || typeof t !== 'object') continue;
    const tt = t as Record<string, unknown>;
    if (typeof tt.id !== 'string') continue;
    if (typeof tt.x !== 'number' || typeof tt.z !== 'number') continue;
    trees.push({
      id: tt.id,
      x: tt.x,
      z: tt.z,
      scale: typeof tt.scale === 'number' ? tt.scale : 1,
      variant: typeof tt.variant === 'number' ? tt.variant : 0,
    });
  }

  return {
    version: SCENE_DOC_VERSION,
    id: o.id,
    name: o.name,
    baseBiome: o.baseBiome,
    heightGrid: {
      res: hg.res,
      worldSize: hg.worldSize,
      offsets: (hg.offsets as number[]).map((v) => (typeof v === 'number' ? v : 0)),
    },
    rivers,
    trees,
  };
}
