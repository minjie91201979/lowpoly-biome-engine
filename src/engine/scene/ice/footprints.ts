/** 雪地靴印：非冰面行走留下压痕，渐隐后回收 */
import {
  CanvasTexture,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  type Texture,
} from 'three';
import { clamp } from '../../core/math';
import type { World } from '../../world/World';

export interface FootprintRuntime {
  mesh: Mesh;
  life: number;
  max: number;
  base: number;
}

const FOOT_LIFE = 14;
const FOOT_MAX = 80;

let footprintGeo: PlaneGeometry | null = null;
let footprintTex: Texture | null = null;

function makeFootprintTexture(): Texture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(255,255,255,1)';
  ctx.beginPath();
  ctx.ellipse(size * 0.5, size * 0.36, size * 0.16, size * 0.22, 0, 0, Math.PI * 2);
  ctx.ellipse(size * 0.5, size * 0.72, size * 0.13, size * 0.15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = 'destination-in';
  const g = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.12,
    size * 0.5,
    size * 0.5,
    size * 0.5,
  );
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.78, 'rgba(255,255,255,0.95)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
  return new CanvasTexture(canvas);
}

export function clearFootprints(world: World): void {
  for (const f of world.footprints) {
    world.scene.remove(f.mesh);
    const mat = f.mesh.material;
    if (mat && !Array.isArray(mat)) mat.dispose();
  }
  world.footprints = [];
}

export function spawnFootprint(world: World, x: number, z: number, side: number): void {
  if (!footprintGeo) {
    footprintGeo = new PlaneGeometry(0.46, 0.82);
    footprintGeo.rotateX(-Math.PI / 2);
    footprintGeo.rotateY(Math.PI);
  }
  if (!footprintTex) footprintTex = makeFootprintTexture();

  if (world.footprints.length >= FOOT_MAX) {
    const old = world.footprints.shift()!;
    world.scene.remove(old.mesh);
    const mat = old.mesh.material;
    if (mat && !Array.isArray(mat)) mat.dispose();
  }

  const mat = new MeshBasicMaterial({
    color: 0x5a7d99,
    map: footprintTex,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new Mesh(footprintGeo, mat);
  mesh.rotation.y = world.yaw;
  const px = x + Math.cos(world.yaw) * side * 0.32;
  const pz = z - Math.sin(world.yaw) * side * 0.32;
  mesh.position.set(px, world.surfaceHeightAt(px, pz) + 0.16, pz);
  world.scene.add(mesh);
  world.footprints.push({ mesh, life: FOOT_LIFE, max: FOOT_LIFE, base: 0.88 });
}

export function updateFootprints(dt: number, world: World): void {
  for (let i = world.footprints.length - 1; i >= 0; i--) {
    const f = world.footprints[i]!;
    f.life -= dt;
    const t = clamp(f.life / f.max, 0, 1);
    const mat = f.mesh.material as MeshBasicMaterial;
    mat.opacity = f.base * (t < 0.35 ? t / 0.35 : 1);
    if (f.life <= 0) {
      world.scene.remove(f.mesh);
      mat.dispose();
      world.footprints.splice(i, 1);
    }
  }
}
