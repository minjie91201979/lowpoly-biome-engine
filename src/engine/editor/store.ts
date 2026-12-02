/** 场景文档仓库：localStorage + 当前激活文档 */
import { BIOMES } from '../config/biomes';
import type { BiomeId } from '../types';
import {
  createEmptySceneDocument,
  isBuiltinBiomeId,
  newId,
  parseSceneDocument,
  type SceneDocument,
} from './scene-document';

const STORAGE_KEY = 'lowpoly-scene-docs-v1';

let docs: Record<string, SceneDocument> = {};
let activeId: string | null = null;
let dirty = false;

function loadFromStorage(): void {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const next: Record<string, SceneDocument> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const doc = parseSceneDocument(v);
      if (doc) next[k] = doc;
    }
    docs = next;
  } catch {
    docs = {};
  }
}

function persist(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(docs));
  } catch (err) {
    console.warn('[editor] localStorage 写入失败', err);
  }
}

loadFromStorage();

/** 确保内置群系有一份可编辑文档（懒创建） */
export function ensureDocForScene(sceneId: string, baseBiome?: BiomeId): SceneDocument {
  const existing = docs[sceneId];
  if (existing) return existing;
  const base =
    baseBiome ??
    (isBuiltinBiomeId(sceneId) ? sceneId : ('plains' as BiomeId));
  const name = isBuiltinBiomeId(sceneId) ? BIOMES[sceneId].name : `自定义·${base}`;
  const doc = createEmptySceneDocument(sceneId, name, base);
  docs[sceneId] = doc;
  persist();
  return doc;
}

export function activateSceneDoc(sceneId: string, baseBiome?: BiomeId): SceneDocument {
  const doc = ensureDocForScene(sceneId, baseBiome);
  activeId = sceneId;
  return doc;
}

export function getActiveSceneDoc(): SceneDocument | null {
  if (!activeId) return null;
  return docs[activeId] ?? null;
}

export function getSceneDoc(sceneId: string): SceneDocument | null {
  return docs[sceneId] ?? null;
}

export function listCustomSceneDocs(): SceneDocument[] {
  return Object.values(docs).filter((d) => !isBuiltinBiomeId(d.id));
}

export function markDocDirty(): void {
  dirty = true;
  if (activeId && docs[activeId]) persist();
}

export function isDocDirty(): boolean {
  return dirty;
}

export function clearDocDirty(): void {
  dirty = false;
}

export function saveActiveDoc(): void {
  if (!activeId) return;
  persist();
  dirty = false;
}

export function resetActiveOverlays(): void {
  const doc = getActiveSceneDoc();
  if (!doc) return;
  doc.heightGrid.offsets.fill(0);
  doc.rivers = [];
  doc.trees = [];
  markDocDirty();
}

export function createCustomScene(name: string, baseBiome: BiomeId): SceneDocument {
  const id = newId('custom');
  const doc = createEmptySceneDocument(id, name || `自定义·${BIOMES[baseBiome].name}`, baseBiome);
  docs[id] = doc;
  persist();
  activeId = id;
  return doc;
}

export function deleteCustomScene(id: string): boolean {
  if (isBuiltinBiomeId(id)) return false;
  if (!docs[id]) return false;
  delete docs[id];
  if (activeId === id) activeId = null;
  persist();
  return true;
}

export function exportActiveDocJson(): string | null {
  const doc = getActiveSceneDoc();
  if (!doc) return null;
  return JSON.stringify(doc, null, 2);
}

export function importSceneDocJson(text: string): SceneDocument | null {
  try {
    const doc = parseSceneDocument(JSON.parse(text));
    if (!doc) return null;
    docs[doc.id] = doc;
    persist();
    activeId = doc.id;
    return doc;
  } catch {
    return null;
  }
}

export function resolveBaseBiome(sceneId: string): BiomeId {
  if (isBuiltinBiomeId(sceneId)) return sceneId;
  const doc = docs[sceneId];
  if (doc) return doc.baseBiome;
  return 'plains';
}
