/** 章鱼 BOSS：优先加载 Blender 骨骼 GLB（idle/swim/attack），失败回退程序化 */
import {
  AnimationMixer,
  Box3,
  DoubleSide,
  Group,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshStandardMaterial,
  type AnimationAction,
  type AnimationClip,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ISLAND_ASSET_BASE } from '../../config/island-assets';
import { makeOctopusBossProcedural } from './characters';

const OCTOPUS_GLB = `${ISLAND_ASSET_BASE}/octopus_boss.glb`;
const loader = new GLTFLoader();

export type OctopusAnimName = 'idle' | 'swim' | 'attack';

export interface OctopusRuntime {
  root: Group;
  mixer: AnimationMixer | null;
  actions: Partial<Record<OctopusAnimName, AnimationAction>>;
  current: OctopusAnimName | null;
}

let prefabRoot: Group | null = null;
let prefabClips: AnimationClip[] = [];
let loadPromise: Promise<boolean> | null = null;

function harden(root: Object3D): void {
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
        std.roughness = 1;
        std.side = DoubleSide;
        std.needsUpdate = true;
      }
    }
  });
}

/** 脚底贴地：枢轴移到包围盒最低点 */
function bakeFeet(root: Object3D): void {
  root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const minY = box.min.y;
  for (const child of root.children) {
    child.position.y -= minY;
  }
  root.updateMatrixWorld(true);
}

function clipName(clip: AnimationClip): OctopusAnimName | null {
  const n = clip.name.toLowerCase();
  if (n.includes('attack')) return 'attack';
  if (n.includes('swim') || n.includes('walk') || n.includes('move')) return 'swim';
  if (n.includes('idle') || n.includes('wait')) return 'idle';
  return null;
}

export async function preloadOctopusBoss(): Promise<boolean> {
  if (prefabRoot) return true;
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    try {
      const gltf = await loader.loadAsync(OCTOPUS_GLB);
      harden(gltf.scene);
      bakeFeet(gltf.scene);
      gltf.scene.name = 'octopusBossGlb';
      prefabRoot = gltf.scene;
      prefabClips = gltf.animations ?? [];
      console.info(
        `[octopus] GLB 已加载，动画 ${prefabClips.map((c) => c.name).join(', ') || '(无)'}`,
      );
      return true;
    } catch (err) {
      console.warn('[octopus] GLB 加载失败，使用程序化模型', err);
      prefabRoot = null;
      prefabClips = [];
      return false;
    }
  })();
  return loadPromise;
}

function bindActions(root: Group, clips: AnimationClip[]): OctopusRuntime {
  if (!clips.length) {
    return { root, mixer: null, actions: {}, current: null };
  }
  const mixer = new AnimationMixer(root);
  const actions: Partial<Record<OctopusAnimName, AnimationAction>> = {};
  for (const clip of clips) {
    const key = clipName(clip);
    if (!key || actions[key]) continue;
    const action = mixer.clipAction(clip);
    if (key === 'attack') {
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
    } else {
      action.setLoop(LoopRepeat, Infinity);
    }
    actions[key] = action;
  }
  return { root, mixer, actions, current: null };
}

/** 生成一只可战斗的章鱼（优先 GLB 克隆） */
export function spawnOctopusBoss(): OctopusRuntime {
  if (prefabRoot) {
    const root = prefabRoot.clone(true);
    root.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh && mesh.material) {
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map((m) => m.clone())
          : mesh.material.clone();
      }
    });
    // 克隆不带动画绑定，用原始 clips 在克隆根上建 mixer
    return bindActions(root, prefabClips);
  }
  const root = makeOctopusBossProcedural();
  return { root, mixer: null, actions: {}, current: null };
}

export function playOctopusAnim(rt: OctopusRuntime, name: OctopusAnimName, fade = 0.2): void {
  if (!rt.mixer) return;
  if (rt.current === name) return;
  const next = rt.actions[name] ?? rt.actions.idle;
  if (!next) return;
  const prev = rt.current ? rt.actions[rt.current] : null;
  if (prev) prev.fadeOut(fade);
  next.reset().fadeIn(fade).play();
  rt.current = name;
}

export function updateOctopusAnim(rt: OctopusRuntime, dt: number): void {
  rt.mixer?.update(dt);
}
