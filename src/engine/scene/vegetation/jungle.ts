/** 雨林巨型乔木 + 藤蔓（缠绕 / 垂挂 / 树间横连） */
import {
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  DoubleSide,
  InstancedMesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type Group,
} from 'three';
import { BIOMES } from '../../config/biomes';
import { clamp, hash2, lerp, pick, rand } from '../../core/math';
import type { World } from '../../world/World';
import { rfInRiver } from '../terrain/height';

export interface RfTree {
  x: number;
  z: number;
  y: number;
  th: number;
  crownR: number;
  top: number;
}

function sampleAwayFromRiver(pad: number): [number, number] {
  let x = rand(-185, 185);
  let z = rand(-185, 185);
  for (let t = 0; t < 12; t++) {
    if (!rfInRiver(x, z, pad) && Math.hypot(x - 50, z + 20) >= 32) return [x, z];
    x = rand(-185, 185);
    z = rand(-185, 185);
  }
  if (rfInRiver(x, z, pad) || Math.hypot(x - 50, z + 20) < 32) return [900, 900];
  return [x, z];
}

export function buildJungleTrees(world: World, group: Group): void {
  const b = BIOMES.rainforest;
  const n = b.treeCount;
  const trunkGeo = new CylinderGeometry(0.85, 1.5, 1, 7);
  const trunkMat = new MeshStandardMaterial({ color: b.trunk, flatShading: true, roughness: 1 });
  const canopyGeo = new DodecahedronGeometry(1, 0);
  const canopyMat = new MeshStandardMaterial({ color: b.treeColor, flatShading: true, roughness: 1 });
  const LAYERS = 6;
  const trunks = new InstancedMesh(trunkGeo, trunkMat, n);
  const canopies = new InstancedMesh(canopyGeo, canopyMat, n * LAYERS);
  const roots = new InstancedMesh(new ConeGeometry(1, 1, 4), trunkMat, n * 4);
  const branches = new InstancedMesh(new CylinderGeometry(0.16, 0.3, 1, 5), trunkMat, n * 4);

  world.rfTrees = [];
  const treeSpots: Array<[number, number]> = [];
  let ci = 0;
  let ri = 0;
  let bi = 0;
  const tmpColor = new Color();

  for (let k = 0; k < n; k++) {
    let x: number;
    let z: number;
    if (Math.random() < 0.6 && treeSpots.length) {
      const anchor = treeSpots[Math.floor(Math.random() * treeSpots.length)]!;
      const a = rand(0, 6.28);
      const r = rand(3.5, 8);
      x = anchor[0] + Math.cos(a) * r;
      z = anchor[1] + Math.sin(a) * r;
      let tries = 0;
      while ((rfInRiver(x, z, 6) || Math.hypot(x - 50, z + 20) < 32) && tries < 12) {
        [x, z] = sampleAwayFromRiver(4);
        tries++;
      }
    } else {
      [x, z] = sampleAwayFromRiver(4);
    }
    if (rfInRiver(x, z, 6) || Math.hypot(x - 50, z + 20) < 32) {
      x = 900;
      z = 900;
    }
    treeSpots.push([x, z]);
    const y = world.heightAt(x, z);
    const s = rand(0.8, 1.35) * (Math.random() < 0.15 ? 1.25 : 1);
    const th = rand(11, 17) * s;
    const spin = rand(0, 6.28);
    const crownR = rand(5, 7.5) * s;
    world.addCollider(x, z, 1.5 * s + 0.3, y + th);

    world.dummy.position.set(x, y + th * 0.5, z);
    world.dummy.rotation.set(0, spin, 0);
    world.dummy.scale.set(s, th, s);
    world.dummy.updateMatrix();
    trunks.setMatrixAt(k, world.dummy.matrix);

    for (let rr = 0; rr < 4; rr++) {
      const ra = spin + rr * Math.PI * 0.5 + rand(-0.2, 0.2);
      const rlen = rand(3, 5.5) * s;
      world.dummy.position.set(
        x + Math.cos(ra) * rlen * 0.42,
        y + rlen * 0.34,
        z + Math.sin(ra) * rlen * 0.42,
      );
      world.dummy.rotation.set(Math.sin(ra) * 0.85, ra, -Math.cos(ra) * 0.85);
      world.dummy.scale.set(1.1 * s, rlen, 1.1 * s);
      world.dummy.updateMatrix();
      roots.setMatrixAt(ri++, world.dummy.matrix);
    }

    const baseY = y + th;
    for (let ly = 0; ly < LAYERS; ly++) {
      const lt = ly / (LAYERS - 1);
      const bulge = Math.sin(lt * Math.PI) * 0.42 + 0.62;
      const lr = crownR * bulge * rand(0.9, 1.08);
      const lh = lr * rand(0.42, 0.6);
      const loff = rand(0.35, 1.5) * s;
      const lrot = spin + ly * 1.1 + rand(-0.4, 0.4);
      const lx = x + Math.cos(lrot) * loff;
      const lz = z + Math.sin(lrot) * loff;
      const lyy = baseY - crownR * 0.35 + lt * crownR * 1.35 + rand(-0.5, 0.5) * s;
      world.dummy.position.set(lx, lyy, lz);
      world.dummy.rotation.set(rand(-0.2, 0.2), lrot, rand(-0.2, 0.2));
      world.dummy.scale.set(lr, lh, lr);
      world.dummy.updateMatrix();
      canopies.setMatrixAt(ci, world.dummy.matrix);
      world.addPlatform(lx, lz, lr * 0.72, lyy + lh * 0.78);
      const shade = 0.5 + hash2(k * 13 + ly, k * 7 - ly) * 0.42;
      canopies.setColorAt(
        ci,
        tmpColor.setRGB(
          clamp(shade * 0.78, 0, 1.2),
          clamp(shade, 0, 1.2),
          clamp(shade * 0.7, 0, 1.2),
        ),
      );
      ci++;
    }

    for (let j = 0; j < 4; j++) {
      const ba = spin + j * Math.PI * 0.5 + rand(-0.3, 0.3);
      const bl = rand(4, 7) * s;
      const by = y + th * rand(0.72, 0.9);
      world.dummy.position.set(
        x + Math.cos(ba) * bl * 0.35,
        by,
        z + Math.sin(ba) * bl * 0.35,
      );
      world.dummy.rotation.set(Math.sin(ba) * 0.7, ba, -Math.cos(ba) * 0.7);
      world.dummy.scale.set(s, bl, s);
      world.dummy.updateMatrix();
      branches.setMatrixAt(bi++, world.dummy.matrix);
    }

    world.rfTrees.push({ x, z, y, th, crownR, top: baseY + crownR * 1.1 });
  }

  trunks.instanceMatrix.needsUpdate = true;
  canopies.count = ci;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  roots.count = ri;
  roots.instanceMatrix.needsUpdate = true;
  branches.count = bi;
  branches.instanceMatrix.needsUpdate = true;
  group.add(trunks, canopies, roots, branches);
}

export function buildRainforestVines(world: World, group: Group): void {
  const trees = world.rfTrees;
  if (!trees.length) return;

  const vineMat = new MeshStandardMaterial({
    color: 0x3d6b28,
    flatShading: true,
    roughness: 1,
    side: DoubleSide,
  });
  const leafMat = new MeshStandardMaterial({
    color: 0x4f9c33,
    flatShading: true,
    roughness: 1,
    side: DoubleSide,
  });
  const MAX = trees.length * 95 + 600;
  const vines = new InstancedMesh(new CylinderGeometry(0.14, 0.2, 1, 5), vineMat, MAX);
  const leaves = new InstancedMesh(new ConeGeometry(0.5, 1.3, 3), leafMat, MAX);
  let vi = 0;
  let li = 0;
  const up = new Vector3(0, 1, 0);
  const dir = new Vector3();
  const mid = new Vector3();
  const q = new Quaternion();

  const segment = (
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    r: number,
    leaf: boolean,
  ): void => {
    if (vi >= MAX) return;
    dir.set(x2 - x1, y2 - y1, z2 - z1);
    const len = dir.length();
    if (len < 0.05) return;
    mid.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    q.setFromUnitVectors(up, dir.normalize());
    world.dummy.position.copy(mid);
    world.dummy.quaternion.copy(q);
    world.dummy.scale.set(r, len, r);
    world.dummy.updateMatrix();
    vines.setMatrixAt(vi++, world.dummy.matrix);
    if (leaf && li < MAX) {
      world.dummy.position.set(x2, y2, z2);
      world.dummy.quaternion.identity();
      world.dummy.rotation.set(rand(-1, 1), rand(0, 6.28), rand(-1, 1));
      world.dummy.scale.set(rand(0.5, 1.0), rand(0.9, 1.6), rand(0.5, 1.0));
      world.dummy.updateMatrix();
      leaves.setMatrixAt(li++, world.dummy.matrix);
    }
  };

  trees.forEach((T, idx) => {
    const wraps = Math.random() < 0.7 ? 1 : 2;
    for (let w = 0; w < wraps; w++) {
      const phase = rand(0, 6.28);
      const h0 = rand(0.5, T.th * 0.3);
      const h1 = Math.min(T.th * 0.95, h0 + rand(8, 16));
      const turns = rand(2, 3.6);
      let prevX = 0;
      let prevY = 0;
      let prevZ = 0;
      const steps = 14;
      for (let s = 0; s <= steps; s++) {
        const st = s / steps;
        const ang = phase + st * turns * 6.28;
        const rad = 1.55 * (T.th / 20 + 0.5) + 0.1;
        const px = T.x + Math.cos(ang) * rad;
        const py = h0 + (h1 - h0) * st;
        const pz = T.z + Math.sin(ang) * rad;
        if (s > 0) segment(prevX, prevY, prevZ, px, py, pz, 1, false);
        prevX = px;
        prevY = py;
        prevZ = pz;
      }
    }

    const hangs = Math.floor(rand(5, 8));
    for (let hh = 0; hh < hangs; hh++) {
      const ha = rand(0, 6.28);
      const hr = T.crownR * rand(0.6, 1.0);
      const hx = T.x + Math.cos(ha) * hr;
      const hz = T.z + Math.sin(ha) * hr;
      const hy = T.top - rand(0, T.crownR * 0.5);
      const drop = rand(7, 22);
      const segs = 6;
      let px2 = hx;
      let py2 = hy;
      let pz2 = hz;
      for (let s2 = 1; s2 <= segs; s2++) {
        const st2 = s2 / segs;
        const sway = Math.sin(st2 * 3 + idx) * 1.4;
        const nx = hx + Math.cos(ha) * sway + Math.sin(st2 * 6 + idx) * 0.6;
        const ny = hy - drop * st2;
        const nz = hz + Math.sin(ha) * sway;
        segment(px2, py2, pz2, nx, ny, nz, 1, s2 === segs && Math.random() < 0.5);
        px2 = nx;
        py2 = ny;
        pz2 = nz;
      }
    }
  });

  let links = 0;
  for (let i = 0; i < trees.length && links < 150; i++) {
    const A = trees[i]!;
    for (let j = i + 1; j < trees.length && links < 150; j++) {
      const B = trees[j]!;
      const d = Math.hypot(A.x - B.x, A.z - B.z);
      if (d < 16 || d > 34) continue;
      const ay = Math.min(A.top, B.top) - rand(1, 5);
      const by = ay - rand(0.5, 3);
      const segs2 = 9;
      let px3 = A.x;
      let py3 = ay;
      let pz3 = A.z;
      for (let s3 = 1; s3 <= segs2; s3++) {
        const t3 = s3 / segs2;
        const sag = Math.sin(t3 * Math.PI) * rand(2.5, 5);
        const lx = lerp(A.x, B.x, t3);
        const lz = lerp(A.z, B.z, t3);
        const ly = lerp(ay, by, t3) - sag;
        segment(px3, py3, pz3, lx, ly, lz, 1.1, s3 % 3 === 0 && Math.random() < 0.5);
        px3 = lx;
        py3 = ly;
        pz3 = lz;
      }
      links++;
      if (links >= 9) break;
    }
  }

  vines.count = vi;
  vines.instanceMatrix.needsUpdate = true;
  leaves.count = li;
  leaves.instanceMatrix.needsUpdate = true;
  group.add(vines, leaves);
}

/** 巨型蕨叶 / 放大花朵 / 红伞蘑菇 */
export function buildJungleFlora(world: World, group: Group): void {
  const fernCount = 210;
  const frondGeo = new ConeGeometry(1.15, 5, 4);
  const fpos = frondGeo.attributes.position!;
  for (let fv = 0; fv < fpos.count; fv++) {
    const fy = fpos.getY(fv);
    const ft = clamp((fy + 2.5) / 5, 0, 1);
    fpos.setZ(fv, fpos.getZ(fv) * 0.18);
    fpos.setY(fv, fy + 2.5);
    fpos.setX(fv, fpos.getX(fv) * (0.55 + ft * 0.45));
  }
  fpos.needsUpdate = true;
  frondGeo.computeVertexNormals();
  const fronds = new InstancedMesh(
    frondGeo,
    new MeshStandardMaterial({
      color: 0x4fa838,
      flatShading: true,
      roughness: 1,
      side: DoubleSide,
    }),
    fernCount * 7,
  );
  let fi = 0;
  for (let k = 0; k < fernCount; k++) {
    let [x, z] = sampleAwayFromRiver(2);
    if (rfInRiver(x, z, 4) || Math.hypot(x - 50, z + 20) < 16) {
      x = 900;
      z = 900;
    }
    const y = world.heightAt(x, z);
    const scale = rand(0.9, 1.9);
    const nfr = Math.floor(rand(5, 8));
    for (let j = 0; j < nfr; j++) {
      const a = (j / nfr) * 6.28 + rand(-0.2, 0.2);
      const fsy = scale * rand(0.7, 1.0);
      world.dummy.quaternion.identity();
      world.dummy.position.set(x, y + 0.2 * scale, z);
      world.dummy.rotation.set(Math.cos(a) * 0.78, a, -Math.sin(a) * 0.78);
      world.dummy.scale.set(scale, fsy, scale);
      world.dummy.updateMatrix();
      fronds.setMatrixAt(fi++, world.dummy.matrix);
      world.addPlatform(
        x + Math.cos(a) * 1.5 * fsy,
        z + Math.sin(a) * 1.5 * fsy,
        0.75 * scale,
        y + 0.2 * scale + 3.2 * fsy,
      );
    }
  }
  fronds.count = fi;
  fronds.instanceMatrix.needsUpdate = true;
  group.add(fronds);

  const bloomCount = 42;
  const petals = new InstancedMesh(
    new DodecahedronGeometry(1.05, 0),
    new MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 1 }),
    bloomCount * 6,
  );
  const cores = new InstancedMesh(
    new SphereGeometry(0.42, 6, 5),
    new MeshStandardMaterial({ color: 0xffd23f, flatShading: true, roughness: 1 }),
    bloomCount,
  );
  const stems = new InstancedMesh(
    new CylinderGeometry(0.11, 0.15, 1, 5),
    new MeshStandardMaterial({ color: 0x3f9a48, flatShading: true, roughness: 1 }),
    bloomCount,
  );
  const bloomColors = [0xff4f96, 0xff6a2b, 0xff3d5e, 0xb44ede, 0xff2f7a, 0xff8f3a] as const;
  let pi = 0;
  for (let b = 0; b < bloomCount; b++) {
    let [bx, bz] = sampleAwayFromRiver(2);
    if (rfInRiver(bx, bz, 3) || Math.hypot(bx - 50, bz + 20) < 18) {
      bx = 900;
      bz = 900;
    }
    const by = world.heightAt(bx, bz);
    const bs = rand(1.6, 2.8);
    const col = new Color(pick(bloomColors));
    world.dummy.quaternion.identity();
    world.dummy.position.set(bx, by + 1.4 * bs, bz);
    world.dummy.rotation.set(0, 0, 0);
    world.dummy.scale.set(bs, 3 * bs, bs);
    world.dummy.updateMatrix();
    stems.setMatrixAt(b, world.dummy.matrix);
    const fy = by + 2.9 * bs;
    for (let p = 0; p < 5; p++) {
      const pa = (p / 5) * 6.28;
      world.dummy.position.set(
        bx + Math.cos(pa) * 1.5 * bs,
        fy,
        bz + Math.sin(pa) * 1.5 * bs,
      );
      world.dummy.rotation.set(rand(-0.3, 0.3), pa, rand(-0.3, 0.3));
      world.dummy.scale.set(bs * 1.25, bs * 0.7, bs * 1.25);
      world.dummy.updateMatrix();
      petals.setMatrixAt(pi, world.dummy.matrix);
      petals.setColorAt(pi, col);
      pi++;
    }
    world.dummy.position.set(bx, fy + 0.3 * bs, bz);
    world.dummy.rotation.set(0, 0, 0);
    world.dummy.scale.set(bs, bs, bs);
    world.dummy.updateMatrix();
    cores.setMatrixAt(b, world.dummy.matrix);
    world.addPlatform(bx, bz, 1.5 * bs + 0.6, fy + 0.62 * bs);
  }
  petals.count = pi;
  petals.instanceMatrix.needsUpdate = true;
  if (petals.instanceColor) petals.instanceColor.needsUpdate = true;
  cores.instanceMatrix.needsUpdate = true;
  stems.instanceMatrix.needsUpdate = true;
  group.add(stems, petals, cores);

  const mushCount = 30;
  const mStems = new InstancedMesh(
    new CylinderGeometry(0.5, 0.7, 1, 7),
    new MeshStandardMaterial({ color: 0xf2ead8, flatShading: true, roughness: 1 }),
    mushCount,
  );
  const mCaps = new InstancedMesh(
    new SphereGeometry(1, 9, 6, 0, 6.28, 0, Math.PI * 0.5),
    new MeshStandardMaterial({ color: 0xe33a2e, flatShading: true, roughness: 0.9 }),
    mushCount,
  );
  const mSpots = new InstancedMesh(
    new SphereGeometry(0.22, 5, 4),
    new MeshStandardMaterial({ color: 0xfff6e8, flatShading: true, roughness: 1 }),
    mushCount * 5,
  );
  let si = 0;
  for (let m = 0; m < mushCount; m++) {
    let [mx, mz] = sampleAwayFromRiver(2);
    if (rfInRiver(mx, mz, 3) || Math.hypot(mx - 50, mz + 20) < 16) {
      mx = 900;
      mz = 900;
    }
    const my = world.heightAt(mx, mz);
    const ms = rand(1.3, 2.6);
    world.dummy.quaternion.identity();
    world.dummy.position.set(mx, my + 1.6 * ms, mz);
    world.dummy.rotation.set(0, 0, 0);
    world.dummy.scale.set(ms, 3.2 * ms, ms);
    world.dummy.updateMatrix();
    mStems.setMatrixAt(m, world.dummy.matrix);
    const cy = my + 3.1 * ms;
    world.dummy.position.set(mx, cy, mz);
    world.dummy.rotation.set(0, rand(0, 6.28), 0);
    world.dummy.scale.set(2.6 * ms, 1.9 * ms, 2.6 * ms);
    world.dummy.updateMatrix();
    mCaps.setMatrixAt(m, world.dummy.matrix);
    world.addPlatform(mx, mz, 1.35 * ms, cy + 1.5 * ms);
    for (let sp2 = 0; sp2 < 5; sp2++) {
      const sa = rand(0, 6.28);
      const sr = rand(0.3, 0.78) * 2.6 * ms;
      world.dummy.position.set(
        mx + Math.cos(sa) * sr,
        cy + Math.cos(sr / (2.6 * ms) * 1.57) * 1.9 * ms + 0.2,
        mz + Math.sin(sa) * sr,
      );
      world.dummy.rotation.set(0, 0, 0);
      world.dummy.scale.set(ms, ms, ms);
      world.dummy.updateMatrix();
      mSpots.setMatrixAt(si++, world.dummy.matrix);
    }
  }
  mStems.instanceMatrix.needsUpdate = true;
  mCaps.instanceMatrix.needsUpdate = true;
  mSpots.count = si;
  mSpots.instanceMatrix.needsUpdate = true;
  group.add(mStems, mCaps, mSpots);
}
