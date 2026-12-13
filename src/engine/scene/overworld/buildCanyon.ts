/** 无缝大陆：峡谷河谷水面 + 绳桥（世界坐标，挂在 CANYON_ORIGIN） */
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector3,
} from 'three';
import { BRIDGE_DEFS } from '../../config/geo';
import { CANYON_ORIGIN, LAND_BOUNDS, OCEAN } from '../../config/overworld';
import { hash2, lerp } from '../../core/math';
import type { World } from '../../world/World';
import { makeRiverTexture } from '../shared/textures';
import { bridgeDeckY, type BridgeRuntime } from '../terrain/height';

function toWorld(lx: number, lz: number): { x: number; z: number } {
  return { x: lx + CANYON_ORIGIN.x, z: lz + CANYON_ORIGIN.z };
}

function canyonCx(lz: number): number {
  return Math.sin(lz * 0.009) * 34;
}

/** 河谷中心：内陆段用局部 z；南端以下世界坐标出海 */
function canyonRiverCenter(wz: number): { x: number; z: number } {
  const zInland0 = CANYON_ORIGIN.z - 200;
  if (wz >= zInland0) {
    const lz = wz - CANYON_ORIGIN.z;
    return { x: canyonCx(lz) + CANYON_ORIGIN.x, z: wz };
  }
  const mouthX = canyonCx(-200) + CANYON_ORIGIN.x;
  const mouthZ1 = LAND_BOUNDS.minZ - OCEAN.rim * 0.25;
  const t = Math.min(1, Math.max(0, (zInland0 - wz) / (zInland0 - mouthZ1 + 1e-6)));
  return { x: lerp(mouthX, mouthX + 18, t), z: wz };
}

function buildCanyonRiver(world: World, group: Group): void {
  const tex = makeRiverTexture();
  world.flowTexs.push(tex);
  function ribbon(width: number, color: number, opacity: number, yOffset: number): void {
    const zStart = LAND_BOUNDS.minZ - OCEAN.rim * 0.25;
    const zEnd = CANYON_ORIGIN.z + 200;
    const step = 6;
    const rows = Math.floor((zEnd - zStart) / step) + 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let r = 0; r < rows; r++) {
      const wz = zStart + r * step;
      const c = canyonRiverCenter(wz);
      const flare = wz < CANYON_ORIGIN.z - 200 ? lerp(1.6, 1, (wz - zStart) / 80) : 1;
      const hw = width * 0.5 * flare;
      // 谷底采样；近海口才贴海面，内陆勿抬到 seaY（否则横切峡谷成一条青线）
      const bedY = world.heightAt(c.x, c.z);
      const nearMouth = wz < CANYON_ORIGIN.z - 170;
      const y = nearMouth
        ? Math.max(bedY + yOffset, OCEAN.seaY + 0.06)
        : bedY + yOffset;
      positions.push(c.x - hw, y, c.z, c.x + hw, y, c.z);
      uvs.push(0, r / (rows - 1), 1, r / (rows - 1));
      if (r < rows - 1) {
        const a = r * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    group.add(
      new Mesh(
        geo,
        new MeshStandardMaterial({
          color,
          map: tex,
          transparent: true,
          opacity,
          roughness: 0.25,
          metalness: 0.05,
          side: DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }
  ribbon(15, 0x2f9fb5, 0.42, 0.55);
  ribbon(9, 0x46c6d8, 0.9, 0.7);
  ribbon(3.2, 0x9ce8f0, 0.55, 0.82);
}

function buildBridges(world: World, group: Group): void {
  const woodMat = new MeshStandardMaterial({ color: 0x9a7448, flatShading: true, roughness: 1 });
  const ropeMat = new MeshStandardMaterial({ color: 0x6d5a3a, flatShading: true, roughness: 1 });
  const postMat = new MeshStandardMaterial({ color: 0x6b4b2f, flatShading: true, roughness: 1 });
  const tmp = new Color();

  // 原两座 + 中段加一座，河谷更有纵深
  const defs = [...BRIDGE_DEFS, { z: 8, half: 34, sag: 2.8, width: 5.0 }];
  for (const def of defs) {
    const lx = canyonCx(def.z);
    const wCenter = toWorld(lx, def.z);
    const w1 = toWorld(lx - def.half, def.z);
    const w2 = toWorld(lx + def.half, def.z);
    const br: BridgeRuntime = {
      z: wCenter.z,
      width: def.width,
      sag: def.sag,
      x1: Math.min(w1.x, w2.x),
      x2: Math.max(w1.x, w2.x),
      y1: world.heightAt(w1.x, w1.z) + 0.9,
      y2: world.heightAt(w2.x, w2.z) + 0.9,
    };
    world.bridges.push(br);

    const span = br.x2 - br.x1;
    const plankCount = Math.floor(span / 1.7);
    const planks = new InstancedMesh(new BoxGeometry(1.5, 0.2, def.width), woodMat, plankCount);
    for (let k = 0; k < plankCount; k++) {
      const t = (k + 0.5) / plankCount;
      const px = lerp(br.x1, br.x2, t);
      world.dummy.position.set(px, bridgeDeckY(br, px), br.z);
      world.dummy.rotation.set(0, (hash2(k, 7) - 0.5) * 0.07, 0);
      world.dummy.scale.set(1, 1, 1);
      world.dummy.updateMatrix();
      planks.setMatrixAt(k, world.dummy.matrix);
      const shade = 0.82 + hash2(k, 19) * 0.3;
      planks.setColorAt(k, tmp.setRGB(shade, shade * 0.97, shade * 0.9));
    }
    planks.castShadow = true;
    planks.receiveShadow = true;
    planks.instanceMatrix.needsUpdate = true;
    if (planks.instanceColor) planks.instanceColor.needsUpdate = true;
    group.add(planks);

    const up = new Vector3(0, 1, 0);
    const pa = new Vector3();
    const pb = new Vector3();
    const dir = new Vector3();
    const ropeSegs = new InstancedMesh(
      new CylinderGeometry(0.055, 0.055, 1, 4),
      ropeMat,
      (plankCount - 1) * 2,
    );
    let segIdx = 0;
    for (let s = -1; s <= 1; s += 2) {
      for (let k = 0; k < plankCount - 1; k++) {
        const t = (k + 0.5) / plankCount;
        const t2 = (k + 1.5) / plankCount;
        const x1 = lerp(br.x1, br.x2, t);
        const x2 = lerp(br.x1, br.x2, t2);
        pa.set(x1, bridgeDeckY(br, x1) + 1.55, br.z + s * (def.width * 0.5 - 0.1));
        pb.set(x2, bridgeDeckY(br, x2) + 1.55, br.z + s * (def.width * 0.5 - 0.1));
        dir.subVectors(pb, pa);
        world.dummy.position.copy(pa).addScaledVector(dir, 0.5);
        world.dummy.quaternion.setFromUnitVectors(up, dir.clone().normalize());
        world.dummy.scale.set(1, dir.length(), 1);
        world.dummy.updateMatrix();
        ropeSegs.setMatrixAt(segIdx++, world.dummy.matrix);
      }
    }
    ropeSegs.instanceMatrix.needsUpdate = true;
    group.add(ropeSegs);

    const hangers = new InstancedMesh(
      new CylinderGeometry(0.045, 0.045, 1, 4),
      ropeMat,
      Math.floor(plankCount / 4) * 2,
    );
    let hi = 0;
    for (let s = -1; s <= 1; s += 2) {
      for (let k = 2; k < plankCount - 1; k += 4) {
        const t = (k + 0.5) / plankCount;
        const px = lerp(br.x1, br.x2, t);
        world.dummy.position.set(px, bridgeDeckY(br, px) + 0.82, br.z + s * (def.width * 0.5 - 0.1));
        world.dummy.quaternion.identity();
        world.dummy.scale.set(1, 1.55, 1);
        world.dummy.updateMatrix();
        hangers.setMatrixAt(hi++, world.dummy.matrix);
      }
    }
    hangers.count = hi;
    hangers.instanceMatrix.needsUpdate = true;
    group.add(hangers);

    for (let s = -1; s <= 1; s += 2) {
      for (let end = 0; end < 2; end++) {
        const ex = end ? br.x2 : br.x1;
        const ey = bridgeDeckY(br, ex);
        const post = new Mesh(new BoxGeometry(0.8, 3.0, 0.8), postMat);
        post.position.set(ex, ey + 0.7, br.z + s * (def.width * 0.5 + 0.25));
        post.rotation.y = (hash2(end, s) - 0.5) * 0.12;
        post.castShadow = true;
        group.add(post);
        world.addCollider(ex, br.z + s * (def.width * 0.5 + 0.25), 0.52);
        for (let ring = 0; ring < 2; ring++) {
          const torus = new Mesh(new TorusGeometry(0.44, 0.08, 4, 8), ropeMat);
          torus.rotation.x = Math.PI / 2;
          torus.position.set(ex, ey + 1.25 + ring * 0.28, br.z + s * (def.width * 0.5 + 0.25));
          group.add(torus);
        }
      }
    }
  }
}

/** 在 overworld props 下构建峡谷河与绳桥（世界坐标） */
export function buildOverworldCanyon(world: World, propsParent: Group): Group {
  const g = new Group();
  g.name = 'owCanyonProps';
  buildCanyonRiver(world, g);
  buildBridges(world, g);
  propsParent.add(g);
  return g;
}
