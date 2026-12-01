/** 海岛 GLB 加载：成功则返回视觉根节点；失败返回 null 由调用方回退程序化 */
import {
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  ISLAND_ASSET_BASE,
  ISLAND_GLB_FILES,
  ISLAND_GLB_SKIP_VISUAL,
} from '../../config/island-assets';

const loader = new GLTFLoader();

function hardenIslandMaterials(root: Object3D): void {
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as MeshStandardMaterial;
      if (std.isMeshStandardMaterial) {
        std.flatShading = true;
        std.roughness = Math.max(std.roughness ?? 1, 0.85);
        std.needsUpdate = true;
      }
    }
  });
}

async function tryLoadOne(url: string): Promise<Group | null> {
  try {
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;
    hardenIslandMaterials(root);
    root.name = url.split('/').pop() ?? 'island-part';
    return root;
  } catch (err) {
    console.warn(`[island] GLB 加载失败，跳过: ${url}`, err);
    return null;
  }
}

export interface IslandAssetLoadResult {
  root: Group;
  loaded: string[];
  /** 至少成功加载一块地形类资源 */
  hasTerrain: boolean;
}

/**
 * 并行加载分包 GLB。全部失败返回 null。
 */
export async function loadIslandAssets(): Promise<IslandAssetLoadResult | null> {
  const root = new Group();
  root.name = 'islandGlbRoot';

  const results = await Promise.all(
    ISLAND_GLB_FILES.map(async (file) => {
      const url = `${ISLAND_ASSET_BASE}/${file}`;
      const part = await tryLoadOne(url);
      return { file, part };
    }),
  );

  const loaded: string[] = [];
  const skip = new Set<string>(ISLAND_GLB_SKIP_VISUAL);
  for (const { file, part } of results) {
    if (!part) continue;
    // 地形 GLB 单材质偏灰白，跳过视觉挂载，保留程序化着色地表
    if (skip.has(file)) {
      loaded.push(`${file}(skip-visual)`);
      continue;
    }
    root.add(part);
    loaded.push(file);
  }

  const visualCount = loaded.filter((f) => !f.includes('skip-visual')).length;
  if (visualCount === 0) {
    console.warn('[island] 无可用装饰 GLB，回退程序化组装');
    return null;
  }

  // 高度场始终走 SDF；不把 terrain GLB 当作视觉地形
  const hasTerrain = false;
  console.info(`[island] 已加载 GLB: ${loaded.join(', ')}`);
  return { root, loaded, hasTerrain };
}
