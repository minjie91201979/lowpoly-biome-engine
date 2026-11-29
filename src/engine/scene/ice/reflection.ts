/** 冰面平面反射：镜像相机隔帧渲染到共享 RT，Shader 采样投影 UV */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  IcosahedronGeometry,
  InstancedMesh,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
  WebGLRenderTarget,
  type Group,
  type WebGLRenderer,
} from 'three';
import { ICE_LAKE_SPECS, ICE_SURFACE_Y } from '../../config/geo';
import { fbm, rand, smoothstep } from '../../core/math';
import type { World } from '../../world/World';
import { makeIceCrackTexture } from './cracks';

export interface IceReflectState {
  rt: WebGLRenderTarget;
  cam: PerspectiveCamera;
  frame: number;
  surfaces: Mesh[];
}

const _dir = new Vector3();
const _up = new Vector3();

function makeLakeSurfaceGeometry(
  L: { x: number; z: number; r: number },
  radius: number,
  baseY: number,
): BufferGeometry {
  const rings = 6;
  const segs = 28;
  const pos: number[] = [L.x, baseY, L.z];
  const uv: number[] = [0.5, 0.5];
  const idx: number[] = [];
  for (let r = 1; r <= rings; r++) {
    const t = r / rings;
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const wob =
        1 +
        (fbm(Math.cos(a) * 2 + L.x * 0.05, Math.sin(a) * 2 + L.z * 0.05, 3) - 0.5) * 0.5 +
        Math.sin(a * 3 + L.x * 0.1) * 0.07;
      const rr = radius * t * wob;
      const lift = smoothstep(0.88, 1, t) * 0.3;
      pos.push(L.x + Math.cos(a) * rr, baseY + lift, L.z + Math.sin(a) * rr);
      uv.push(0.5 + Math.cos(a) * t * 0.5, 0.5 + Math.sin(a) * t * 0.5);
    }
  }
  for (let s = 0; s < segs; s++) idx.push(0, 1 + s, 1 + ((s + 1) % segs));
  for (let r = 0; r < rings - 1; r++) {
    const a0 = 1 + r * segs;
    const b0 = 1 + (r + 1) * segs;
    for (let s = 0; s < segs; s++) {
      const n = (s + 1) % segs;
      idx.push(a0 + s, b0 + s, a0 + n, a0 + n, b0 + s, b0 + n);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export function ensureIceReflect(world: World): IceReflectState {
  if (world.iceReflect) return world.iceReflect;
  const rt = new WebGLRenderTarget(1024, 1024, {
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    format: RGBAFormat,
  });
  const cam = new PerspectiveCamera();
  world.iceReflect = { rt, cam, frame: 0, surfaces: [] };
  return world.iceReflect;
}

function createIceMaterial(reflect: IceReflectState): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      tReflect: { value: reflect.rt.texture },
      tCracks: { value: makeIceCrackTexture() },
      tint: { value: new Color(0x75b4d6) },
    },
    vertexShader: `
      varying vec4 vProj;
      varying vec2 vUvIce;
      void main() {
        vUvIce = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vProj = projectionMatrix * viewMatrix * worldPos;
        gl_Position = vProj;
      }
    `,
    fragmentShader: `
      uniform sampler2D tReflect;
      uniform sampler2D tCracks;
      uniform vec3 tint;
      varying vec4 vProj;
      varying vec2 vUvIce;
      void main() {
        vec2 ruv = vProj.xy / max(vProj.w, 0.0001) * 0.5 + 0.5;
        vec3 refl = texture2D(tReflect, ruv).rgb;
        vec4 cr = texture2D(tCracks, vUvIce);
        vec3 base = mix(vec3(0.24, 0.52, 0.68), tint, 0.45);
        vec3 col = mix(base, refl, 0.39);
        col = mix(col, vec3(0.90, 0.98, 1.0), cr.a * 0.60);
        float edge = smoothstep(0.0, 0.16, vUvIce.x) * smoothstep(0.0, 0.16, vUvIce.y)
          * smoothstep(0.0, 0.16, 1.0 - vUvIce.x) * smoothstep(0.0, 0.16, 1.0 - vUvIce.y);
        gl_FragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(0.4545)), 0.72 + 0.26 * edge);
      }
    `,
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
  });
}

export function buildIceLakes(world: World, group: Group): void {
  const reflect = ensureIceReflect(world);
  reflect.surfaces = [];
  const iceMat = createIceMaterial(reflect);
  const chunkGeo = new IcosahedronGeometry(1, 0);
  const chunkMat = new MeshStandardMaterial({
    color: 0xe8f6ff,
    flatShading: true,
    roughness: 0.35,
    metalness: 0.05,
  });

  for (const L of ICE_LAKE_SPECS) {
    const surf = new Mesh(makeLakeSurfaceGeometry(L, L.r * 0.99, ICE_SURFACE_Y), iceMat);
    surf.renderOrder = 2;
    group.add(surf);
    reflect.surfaces.push(surf);

    const chunks = new InstancedMesh(chunkGeo, chunkMat, 10);
    for (let k = 0; k < 10; k++) {
      const a = rand(0, 6.28);
      const rr = rand(0.62, 0.94) * L.r;
      const s = rand(0.5, 1.6);
      world.dummy.position.set(
        L.x + Math.cos(a) * rr,
        ICE_SURFACE_Y + 0.08,
        L.z + Math.sin(a) * rr,
      );
      world.dummy.rotation.set(rand(-0.2, 0.2), rand(0, 6.28), rand(-0.2, 0.2));
      world.dummy.scale.set(s, s * rand(0.18, 0.32), s * rand(0.7, 1.2));
      world.dummy.updateMatrix();
      chunks.setMatrixAt(k, world.dummy.matrix);
    }
    chunks.instanceMatrix.needsUpdate = true;
    group.add(chunks);
  }
}

export function updateIceReflection(
  world: World,
  renderer: WebGLRenderer,
  biome: string,
): void {
  if (biome !== 'ice') return;
  const reflect = world.iceReflect;
  if (!reflect || !reflect.surfaces.length) return;

  reflect.frame++;
  if (reflect.frame % 2 !== 0) return;

  const camera = world.camera;
  camera.updateMatrixWorld();
  const Y = ICE_SURFACE_Y;
  camera.getWorldDirection(_dir);
  const lx = camera.position.x + _dir.x;
  const ly = camera.position.y + _dir.y;
  const lz = camera.position.z + _dir.z;
  _up.set(0, 1, 0).applyQuaternion(camera.quaternion);

  const cam = reflect.cam;
  cam.position.set(camera.position.x, 2 * Y - camera.position.y, camera.position.z);
  cam.up.set(_up.x, -_up.y, _up.z);
  cam.lookAt(lx, 2 * Y - ly, lz);
  cam.fov = camera.fov;
  cam.aspect = camera.aspect;
  cam.near = camera.near;
  cam.far = camera.far;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  for (const s of reflect.surfaces) s.visible = false;
  const oldShadowAuto = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(reflect.rt);
  renderer.clear();
  renderer.render(world.scene, cam);
  renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = oldShadowAuto;
  for (const s of reflect.surfaces) s.visible = true;
}

export function disposeIceReflect(world: World): void {
  if (!world.iceReflect) return;
  world.iceReflect.rt.dispose();
  world.iceReflect = null;
}
