import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  TorusGeometry,
  Vector3,
  type Group,
} from 'three';
import { BRIDGE_DEFS } from '../../config/geo';
import { PORTALS } from '../../config/portals';
import { hash2, lerp } from '../../core/math';
import type { BiomeScene, BuildContext } from '../BiomeScene';
import { buildPortalMarkers } from '../shared/portalMarker';
import { makeRiverTexture } from '../shared/textures';
import { respawnAnimals } from '../spawn/animals';
import { respawnBirds } from '../spawn/birds';
import { bridgeDeckY, type BridgeRuntime } from '../terrain/height';
import { buildTerrainMesh } from '../terrain/buildTerrain';
import { buildBiomeVegetation } from '../vegetation/buildVegetation';

function buildCanyonRiver(world: BuildContext['world'], group: Group): void {
  const tex = makeRiverTexture();
  function ribbon(width: number, color: number, opacity: number, yOffset: number): void {
    const zStart = -200;
    const zEnd = 200;
    const step = 6;
    const rows = Math.floor((zEnd - zStart) / step) + 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let r = 0; r < rows; r++) {
      const z = zStart + r * step;
      const cx = Math.sin(z * 0.009) * 34;
      const y = world.heightAt(cx, z) + yOffset;
      for (let s = 0; s < 2; s++) {
        positions.push(cx + (s ? width * 0.5 : -width * 0.5), y, z);
        uvs.push(s, r / (rows - 1));
      }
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

function buildBridges(world: BuildContext['world'], group: Group): void {
  const woodMat = new MeshStandardMaterial({ color: 0x9a7448, flatShading: true, roughness: 1 });
  const ropeMat = new MeshStandardMaterial({ color: 0x6d5a3a, flatShading: true, roughness: 1 });
  const postMat = new MeshStandardMaterial({ color: 0x6b4b2f, flatShading: true, roughness: 1 });
  const tmp = new Color();

  for (const def of BRIDGE_DEFS) {
    const cx = Math.sin(def.z * 0.009) * 34;
    const br: BridgeRuntime = {
      z: def.z,
      width: def.width,
      sag: def.sag,
      x1: cx - def.half,
      x2: cx + def.half,
      y1: world.heightAt(cx - def.half, def.z) + 0.9,
      y2: world.heightAt(cx + def.half, def.z) + 0.9,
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

    // 两侧绳索扶手：细圆柱段拼出自然下垂曲线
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

    // 竖向吊索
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

    // 两端木桩与绳圈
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

export const canyonScene: BiomeScene = {
  id: 'canyon',
  build(ctx: BuildContext) {
    const { world, state, group, renderer } = ctx;
    world.clearEntities();
    buildTerrainMesh('canyon', group, renderer);
    buildCanyonRiver(world, group);
    buildBridges(world, group);
    buildBiomeVegetation('canyon', world, group);
    buildPortalMarkers(
      world,
      group,
      PORTALS.filter((p) => p.biome === 'canyon'),
    );
    respawnAnimals(world, state);
    respawnBirds(world, state);
  },
  dispose() {},
};
