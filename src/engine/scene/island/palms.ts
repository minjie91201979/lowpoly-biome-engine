/** 椰树：对照参考图 — 弯锥干 + 有体积的钩状折纸叶 + 基部尖草 */
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  type Object3D,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ISLAND_ASSET_BASE } from '../../config/island-assets';
import { rand } from '../../core/math';

const PALM_FILES = [
  'palms/palm_a.glb',
  'palms/palm_b.glb',
  'palms/palm_c.glb',
  'palms/palm_d.glb',
  'palms/palm_e.glb',
  'palms/palm_f.glb',
  'palms/palm_g.glb',
  'palms/palm_h.glb',
] as const;

const CLUSTER_FILES = [
  'palms/palm_cluster_0.glb',
  'palms/palm_cluster_1.glb',
  'palms/palm_cluster_2.glb',
] as const;

const loader = new GLTFLoader();

const COL = {
  trunk: 0x6b421f,
  trunkDk: 0x472c14,
  leaf: 0x387a29,
  leafDk: 0x245618,
  grass: 0x346b24,
} as const;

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

/**
 * 脚底锚点：优先取「贴地短块」（基部草），否则用整体包围盒底面中心。
 * GLB 从 Blender 成排导出时带有数米 XZ 偏移，必须一并归零。
 */
function footAnchor(root: Object3D): Vector3 {
  root.updateMatrixWorld(true);
  const full = new Box3().setFromObject(root);
  if (full.isEmpty()) return new Vector3();

  const H = Math.max(0.01, full.max.y - full.min.y);
  let bestY = Infinity;
  let bestX = 0;
  let bestZ = 0;
  let foundTuft = false;

  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const b = new Box3().setFromObject(mesh);
    if (b.isEmpty()) return;
    const mh = b.max.y - b.min.y;
    // 基部草丛：矮、贴整体底面
    if (mh > H * 0.22) return;
    if (b.min.y > full.min.y + 0.2) return;
    if (b.min.y < bestY) {
      bestY = b.min.y;
      bestX = (b.min.x + b.max.x) * 0.5;
      bestZ = (b.min.z + b.max.z) * 0.5;
      foundTuft = true;
    }
  });

  if (!foundTuft) {
    return new Vector3(
      (full.min.x + full.max.x) * 0.5,
      full.min.y,
      (full.min.z + full.max.z) * 0.5,
    );
  }
  return new Vector3(bestX, bestY, bestZ);
}

/** 世界坐标下当前脚底高度（归零后应接近 root.position.y） */
function trunkFootY(root: Object3D): number {
  return footAnchor(root).y;
}

/**
 * 把脚底锚点 bake 到本地原点（Y 与 XZ），root 保持 identity。
 * 只修 Y 不够：导出模型在 Blender 里沿 X 排开，视觉会偏到海里。
 */
function bakeFeetToOrigin(root: Object3D): void {
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.scale.set(1, 1, 1);
  root.updateMatrixWorld(true);
  const anchor = footAnchor(root);
  if (anchor.lengthSq() < 1e-10) return;

  if (root.children.length === 0) {
    root.position.sub(anchor);
  } else {
    for (const child of root.children) {
      child.position.x -= anchor.x;
      child.position.y -= anchor.y;
      child.position.z -= anchor.z;
    }
  }
  root.updateMatrixWorld(true);
}

/**
 * 在已设置好 position.xz / scale / rotation 后，把脚底贴到 groundY。
 */
export function snapPalmToGround(root: Object3D, groundY: number, bury = 0.12): void {
  root.updateMatrixWorld(true);
  const foot = trunkFootY(root);
  root.position.y += groundY - bury - foot;
  root.updateMatrixWorld(true);
}

export interface PalmPrefabs {
  singles: Group[];
  clusters: Group[];
}

export async function loadPalmPrefabs(): Promise<PalmPrefabs> {
  const singles: Group[] = [];
  const clusters: Group[] = [];
  await Promise.all([
    ...PALM_FILES.map(async (file) => {
      try {
        const gltf = await loader.loadAsync(`${ISLAND_ASSET_BASE}/${file}`);
        harden(gltf.scene);
        bakeFeetToOrigin(gltf.scene);
        gltf.scene.name = file;
        singles.push(gltf.scene);
      } catch (err) {
        console.warn(`[palm] 加载失败 ${file}`, err);
      }
    }),
    ...CLUSTER_FILES.map(async (file) => {
      try {
        const gltf = await loader.loadAsync(`${ISLAND_ASSET_BASE}/${file}`);
        harden(gltf.scene);
        bakeFeetToOrigin(gltf.scene);
        gltf.scene.name = file;
        clusters.push(gltf.scene);
      } catch (err) {
        console.warn(`[palm] 加载失败 ${file}`, err);
      }
    }),
  ]);
  console.info(
    `[palm] GLB 单株 ${singles.length}/${PALM_FILES.length}，丛植 ${clusters.length}/${CLUSTER_FILES.length}`,
  );
  return { singles, clusters };
}

function clonePrefab(src: Group): Group {
  const g = src.clone(true);
  g.traverse((o) => {
    const mesh = o as Mesh;
    if (mesh.isMesh && mesh.material) {
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((m) => m.clone())
        : mesh.material.clone();
    }
  });
  return g;
}

/** 放射叶：沿 +Z 向外，仅叶尖轻垂；中脊高、两侧下折 */
function makeRadialFrondGeo(length: number, width: number, tipDroop: number, fold: number): BufferGeometry {
  const stations = 6;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < stations; i++) {
    const t = i / (stations - 1);
    const z = length * t;
    const y = -tipDroop * (Math.max(0, t - 0.35) / 0.65) ** 2;
    let w = width * Math.sin(Math.PI * Math.min(0.98, t * 0.92 + 0.04));
    if (i === stations - 1) w = 0.04;
    if (i === 0) w = width * 0.2;
    const fy = y - fold * (0.5 + 0.4 * t);
    positions.push(0, y, z, -w, fy, z, w, fy, z);
  }
  for (let i = 0; i < stations - 1; i++) {
    const a = i * 3;
    const b = (i + 1) * 3;
    indices.push(a, a + 1, b + 1, a, b + 1, b);
    indices.push(a, b, b + 2, a, b + 2, a + 2);
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function M(color: number): MeshStandardMaterial {
  return new MeshStandardMaterial({ color, flatShading: true, roughness: 1, side: DoubleSide });
}

/** 程序化回退：弯干 + 钩叶 + 草簇 */
export function makePalmProcedural(variant = 0): Group {
  const g = new Group();
  const trunkMat = M(variant % 2 === 0 ? COL.trunk : COL.trunkDk);
  const leafMat = M(COL.leaf);
  const leafDk = M(COL.leafDk);
  const grassMat = M(COL.grass);

  const height = 5.2 + (variant % 5) * 0.55;
  const lean = ((variant % 7) - 3) * 0.085;
  const segs = 7;
  let x = 0;
  let y = 0;
  let z = 0;
  let pitch = 0.05;
  const yaw0 = (variant * 0.7) % (Math.PI * 2);

  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs;
    pitch = Math.abs(lean) * (0.25 + 0.9 * t) * Math.sign(lean || 1);
    const h = height / segs;
    const r0 = 0.34 - 0.2 * (i / segs);
    const r1 = 0.34 - 0.2 * ((i + 1) / segs);
    const seg = new Mesh(new CylinderGeometry(r1, r0, h, 6), i % 2 ? trunkMat : M(COL.trunkDk));
    const dx = Math.sin(pitch) * Math.cos(yaw0);
    const dy = Math.cos(pitch);
    const dz = Math.sin(pitch) * Math.sin(yaw0);
    seg.position.set(x + dx * h * 0.5, y + dy * h * 0.5, z + dz * h * 0.5);
    seg.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(dx, dy, dz).normalize());
    seg.castShadow = true;
    g.add(seg);
    x += dx * h;
    y += dy * h;
    z += dz * h;
  }

  const tip = new Vector3(x, y, z);
  const up = new Vector3(
    Math.sin(pitch) * Math.cos(yaw0),
    Math.cos(pitch),
    Math.sin(pitch) * Math.sin(yaw0),
  ).normalize();
  const fronds = 7 + (variant % 3);
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + variant * 0.15;
    // 仰角：略下到上扬，四面八方放射
    const elev = -0.22 + ((i * 2.1 + variant) % 5) * 0.14;
    const len = 2.5 + (i % 3) * 0.35;
    const leaf = new Mesh(
      makeRadialFrondGeo(len, 0.68, 0.32 + (i % 2) * 0.12, 0.26),
      i % 3 === 0 ? leafDk : leafMat,
    );
    const right = new Vector3()
      .crossVectors(up, Math.abs(up.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0))
      .normalize();
    const fwd = new Vector3().crossVectors(right, up).normalize();
    const outH = right
      .clone()
      .multiplyScalar(Math.cos(a))
      .add(fwd.clone().multiplyScalar(Math.sin(a)))
      .normalize();
    const axis = outH
      .clone()
      .multiplyScalar(Math.cos(elev))
      .add(up.clone().multiplyScalar(Math.sin(elev)))
      .normalize();
    leaf.position.copy(tip).addScaledVector(outH, 0.18).addScaledVector(up, 0.1);
    leaf.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), axis);
    leaf.castShadow = true;
    g.add(leaf);
  }

  for (let i = 0; i < 4 + (variant % 3); i++) {
    const a = rand(0, Math.PI * 2);
    const r = 0.28 + rand(0, 0.5);
    const tuft = new Mesh(new ConeGeometry(0.09, 0.55 + rand(0, 0.4), 5), grassMat);
    tuft.position.set(Math.cos(a) * r, 0.22, Math.sin(a) * r);
    tuft.rotation.set(rand(-0.4, 0.4), rand(0, Math.PI), rand(-0.4, 0.4));
    g.add(tuft);
  }
  bakeFeetToOrigin(g);
  return g;
}

/** 参考图式三株丛（程序化） */
export function makePalmClusterProcedural(variant = 0): Group {
  const g = new Group();
  const layouts: [number, number, number][] = [
    [0, 0, variant],
    [-0.85, 0.35, variant + 2],
    [0.9, -0.3, variant + 4],
  ];
  const scales = [1.05, 0.88, 0.82];
  layouts.forEach(([ox, oz, v], i) => {
    const p = makePalmProcedural(v);
    p.position.set(ox, 0, oz);
    p.scale.setScalar(scales[i]!);
    p.rotation.y = rand(0, Math.PI * 2);
    g.add(p);
  });
  bakeFeetToOrigin(g);
  return g;
}

export function spawnPalm(
  prefabs: PalmPrefabs | null,
  preferCluster: boolean,
  variant: number,
): Group {
  if (prefabs) {
    if (preferCluster && prefabs.clusters.length > 0) {
      return clonePrefab(prefabs.clusters[variant % prefabs.clusters.length]!);
    }
    if (preferCluster && prefabs.singles.length === 0) {
      return makePalmClusterProcedural(variant);
    }
    if (prefabs.singles.length > 0) {
      return clonePrefab(prefabs.singles[variant % prefabs.singles.length]!);
    }
  }
  return preferCluster ? makePalmClusterProcedural(variant) : makePalmProcedural(variant);
}
