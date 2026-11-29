/** 新手村低多边形拼装原语（对应旧 Demo VBM / VB*） */
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Shape,
  TorusGeometry,
  type BufferGeometry,
  type Material,
  type MeshStandardMaterialParameters,
  type Object3D,
} from 'three';

export type VbMaterialExtra = Omit<Partial<MeshStandardMaterialParameters>, 'color' | 'flatShading'>;

export function VBM(hex: number, extra?: VbMaterialExtra): MeshStandardMaterial {
  return new MeshStandardMaterial({ color: hex, flatShading: true, roughness: 1, ...extra });
}

export function VBBox(
  g: Group,
  mat: Material,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  ry?: number,
  rz?: number,
): Mesh {
  const m = new Mesh(new BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  if (rz) m.rotation.z = rz;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

export function VBCyl(
  g: Group,
  mat: Material,
  rt: number,
  rb: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  rx?: number,
  rz?: number,
): Mesh {
  const m = new Mesh(new CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  if (rx) m.rotation.x = rx;
  if (rz) m.rotation.z = rz;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

export function VBCone(
  g: Group,
  mat: Material,
  r: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  ry?: number,
  rz?: number,
): Mesh {
  const m = new Mesh(new ConeGeometry(r, h, seg), mat);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  if (rz) m.rotation.z = rz;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

export function VBIco(g: Group, mat: Material, r: number, x: number, y: number, z: number): Mesh {
  const m = new Mesh(new IcosahedronGeometry(r, 0), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

export function VBTorus(
  g: Group,
  mat: Material,
  r: number,
  tube: number,
  x: number,
  y: number,
  z: number,
  arc?: number,
  rx?: number,
  ry?: number,
  rz?: number,
): Mesh {
  const m = new Mesh(new TorusGeometry(r, tube, 4, 14, arc ?? Math.PI * 2), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx ?? 0, ry ?? 0, rz ?? 0);
  m.castShadow = true;
  g.add(m);
  return m;
}

/** 方形石砖塔身：分层错缝砖块（4 面） */
export function VBBrickBox(
  g: Group,
  half: number,
  y0: number,
  h: number,
  mats: Material[],
  courseH: number,
  dummy: Object3D,
): void {
  const courses = Math.max(1, Math.floor(h / courseH));
  const buckets: VbInstanceRow[][] = mats.map(() => []);
  for (let c = 0; c < courses; c++) {
    const yy = y0 + (c + 0.5) * (h / courses);
    const per = Math.max(3, Math.floor((half * 2) / 1.15));
    for (let f = 0; f < 4; f++) {
      for (let i = 0; i < per; i++) {
        const t = (i + 0.5 + (c % 2 ? 0.5 : 0)) / per;
        if (t > 1) continue;
        const p = -half + t * half * 2;
        const ci = (c + i + f) % mats.length;
        const item: VbInstanceRow =
          f === 0
            ? [p, yy, half + 0.06, 0, 0, 0, ((half * 2) / per) * 0.9, (h / courses) * 0.86, 0.16]
            : f === 1
              ? [p, yy, -half - 0.06, 0, 0, 0, ((half * 2) / per) * 0.9, (h / courses) * 0.86, 0.16]
              : f === 2
                ? [half + 0.06, yy, p, 0, Math.PI / 2, 0, ((half * 2) / per) * 0.9, (h / courses) * 0.86, 0.16]
                : [-half - 0.06, yy, p, 0, Math.PI / 2, 0, ((half * 2) / per) * 0.9, (h / courses) * 0.86, 0.16];
        buckets[ci]!.push(item);
      }
    }
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), mats, buckets, dummy);
}

/** 中式红灯笼 */
export function VBRedLantern(g: Group, x: number, y: number, z: number, scale = 1): Group {
  const s = scale;
  const red = VBM(0xd8402c, { emissive: 0x5e1208, emissiveIntensity: 0.35 });
  const gold = VBM(0xe8b64a, { metalness: 0.3, roughness: 0.6 });
  const lg = new Group();
  VBCyl(lg, red, 0.42 * s, 0.42 * s, 0.72 * s, 8, 0, 0, 0);
  VBCyl(lg, gold, 0.24 * s, 0.24 * s, 0.12 * s, 8, 0, 0.42 * s, 0);
  VBCyl(lg, gold, 0.24 * s, 0.24 * s, 0.12 * s, 8, 0, -0.42 * s, 0);
  VBBox(lg, gold, 0.08 * s, 0.42 * s, 0.08 * s, 0, -0.62 * s, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    VBBox(
      lg,
      gold,
      0.035 * s,
      0.7 * s,
      0.035 * s,
      Math.cos(a) * 0.4 * s,
      0,
      Math.sin(a) * 0.4 * s,
    );
  }
  lg.position.set(x, y, z);
  lg.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = true;
  });
  g.add(lg);
  return lg;
}

/** 实例矩阵批次：[x,y,z, rx,ry,rz, sx,sy,sz] */
export type VbInstanceRow = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export function VBInst(
  g: Group,
  geo: BufferGeometry,
  mat: Material,
  list: readonly VbInstanceRow[],
  dummy: Object3D,
): InstancedMesh | null {
  if (!list.length) return null;
  const im = new InstancedMesh(geo, mat, list.length);
  list.forEach((p, i) => {
    dummy.position.set(p[0], p[1], p[2]);
    dummy.rotation.set(p[3], p[4], p[5]);
    dummy.scale.set(p[6], p[7], p[8]);
    dummy.updateMatrix();
    im.setMatrixAt(i, dummy.matrix);
  });
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  im.receiveShadow = true;
  g.add(im);
  return im;
}

export function VBInstM(
  g: Group,
  geo: BufferGeometry,
  mats: Material[],
  buckets: (readonly VbInstanceRow[])[],
  dummy: Object3D,
): void {
  mats.forEach((m, i) => {
    const bucket = buckets[i];
    if (bucket?.length) VBInst(g, geo, m, bucket, dummy);
  });
}

export interface VBGableOpts {
  w: number;
  d: number;
  rise: number;
  y0: number;
  ov?: number;
  mat: MeshStandardMaterial;
  tileMats: MeshStandardMaterial[];
  trim: MeshStandardMaterial;
  gableMat?: MeshStandardMaterial;
  rows?: number;
  cols?: number;
}

/** 双坡瓦屋顶：屋脊沿 Z，前后三角山墙 */
export function VBGable(g: Group, o: VBGableOpts, dummy: Object3D): void {
  const ov = o.ov ?? 0.8;
  const hw = o.w / 2 + ov;
  const dd = o.d + 2 * ov;
  const rise = o.rise;
  const y0 = o.y0;
  const L = Math.sqrt(hw * hw + rise * rise);
  const th = Math.atan2(rise, hw);
  const tiles = o.tileMats;
  const buckets: VbInstanceRow[][] = tiles.map(() => []);

  for (let s = -1; s <= 1; s += 2) {
    VBBox(g, o.mat, L, 0.32, dd, (s * hw) / 2, y0 + rise / 2, 0, 0, -s * th);
    const rows = o.rows ?? 5;
    const cols = o.cols ?? 8;
    for (let r = 0; r < rows; r++) {
      const u = (r + 0.5) / rows;
      const bx = s * hw * (1 - u) + ((s * rise) / L) * 0.22;
      const by = y0 + rise * u + (hw / L) * 0.22;
      for (let c = 0; c < cols; c++) {
        const v = (c + 0.5 + (r % 2 ? 0.45 : 0)) / cols;
        if (v > 1) continue;
        buckets[(r * 3 + c + (s > 0 ? 1 : 0)) % tiles.length]!.push([
          bx,
          by,
          -dd / 2 + v * dd,
          0,
          0,
          -s * th,
          (L / rows) * 0.9,
          0.16,
          (dd / cols) * 0.88,
        ]);
      }
    }
  }
  VBInstM(g, new BoxGeometry(1, 1, 1), tiles, buckets, dummy);

  VBBox(g, o.trim, 0.6, 0.5, dd + 0.35, 0, y0 + rise + 0.14, 0);
  for (let s2 = -1; s2 <= 1; s2 += 2) {
    VBBox(g, o.trim, 0.55, 0.34, dd, s2 * hw, y0 - 0.08, 0);
  }

  const shp = new Shape();
  shp.moveTo(-hw, 0);
  shp.lineTo(hw, 0);
  shp.lineTo(0, rise);
  shp.closePath();
  const gable = new Mesh(
    new ExtrudeGeometry(shp, { depth: o.d, bevelEnabled: false }),
    o.gableMat ?? o.mat,
  );
  gable.position.set(0, y0, -o.d / 2);
  gable.castShadow = true;
  gable.receiveShadow = true;
  g.add(gable);

  for (let zz = -1; zz <= 1; zz += 2) {
    for (let s3 = -1; s3 <= 1; s3 += 2) {
      VBBox(
        g,
        o.trim,
        L,
        0.3,
        0.3,
        (s3 * hw) / 2,
        y0 + rise / 2,
        zz * (o.d / 2 + 0.16),
        0,
        -s3 * th,
      );
    }
  }
}