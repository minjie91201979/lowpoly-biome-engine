/** 传送阵：石盘铭文 + 四角宝石柱 + 青辉光柱/碎晶 */
import {
  AdditiveBlending,
  CanvasTexture,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PlaneGeometry,
  SRGBColorSpace,
  TorusGeometry,
} from 'three';
import type { PortalDef } from '../../config/portals';
import type { World } from '../../world/World';

export interface PortalFxRuntime {
  beam: Group;
  ring: Mesh;
  gems: Mesh[];
  shards: Array<{ mesh: Mesh; phase: number; radius: number; speed: number; lift: number }>;
}

const CYAN = 0x4de8ff;
const CYAN_SOFT = 0x7cf0ff;

function makeRuneTexture(): CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('portal rune canvas');

  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  // 石盘底
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = '#8e8980';
  ctx.fill();

  // 暗石块拼缝
  ctx.strokeStyle = 'rgba(55,52,48,0.55)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * size * 0.48, cy + Math.sin(a) * size * 0.48);
    ctx.stroke();
  }
  for (const r of [0.18, 0.3, 0.4] as const) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * r, 0, Math.PI * 2);
    ctx.stroke();
  }

  const strokeRune = (fn: () => void) => {
    ctx.strokeStyle = 'rgba(90, 230, 255, 0.92)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    fn();
    ctx.strokeStyle = 'rgba(180, 250, 255, 0.55)';
    ctx.lineWidth = 2;
    fn();
  };

  // 外环符文段
  strokeRune(() => {
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2 + 0.08;
      const a1 = a0 + Math.PI / 12;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.42, a0, a1);
      ctx.stroke();
      const mx = cx + Math.cos((a0 + a1) / 2) * size * 0.42;
      const my = cy + Math.sin((a0 + a1) / 2) * size * 0.42;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(
        cx + Math.cos((a0 + a1) / 2) * size * 0.36,
        cy + Math.sin((a0 + a1) / 2) * size * 0.36,
      );
      ctx.stroke();
    }
  });

  // 中环菱形符
  strokeRune(() => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const r = size * 0.28;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x + 11, y);
      ctx.lineTo(x, y + 14);
      ctx.lineTo(x - 11, y);
      ctx.closePath();
      ctx.stroke();
    }
  });

  // 中心星芒
  strokeRune(() => {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? size * 0.16 : size * 0.07;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.045, 0, Math.PI * 2);
    ctx.stroke();
  });

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeLabelTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('portal label canvas');
  ctx.clearRect(0, 0, 384, 96);
  ctx.fillStyle = 'rgba(12, 28, 36, 0.55)';
  ctx.fillRect(8, 12, 368, 72);
  ctx.strokeStyle = 'rgba(90, 230, 255, 0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 12, 368, 72);
  ctx.fillStyle = '#dffbff';
  ctx.font = 'bold 64px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 192, 48);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function glowMat(color: number, opacity: number): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
}

export function buildPortalMarkers(world: World, group: Group, biomePortals: readonly PortalDef[]): void {
  const runeMap = makeRuneTexture();
  const stoneTop = new MeshStandardMaterial({
    color: 0x9a958c,
    flatShading: true,
    roughness: 0.95,
    map: runeMap,
    transparent: true,
  });
  const stonePlain = new MeshStandardMaterial({ color: 0x8a8680, flatShading: true, roughness: 1 });
  const gemMat = new MeshStandardMaterial({
    color: CYAN_SOFT,
    emissive: CYAN,
    emissiveIntensity: 1.35,
    flatShading: true,
    roughness: 0.25,
    metalness: 0.15,
  });
  const ringMat = glowMat(CYAN, 0.85);
  const beamMat = glowMat(CYAN_SOFT, 0.42);
  const beamCoreMat = glowMat(0xffffff, 0.55);
  const shardMat = glowMat(CYAN, 0.9);

  const discBodyGeo = new CylinderGeometry(1, 1, 0.28, 28);
  const discTopGeo = new CircleGeometry(1, 32);
  const rimGeo = new TorusGeometry(1, 0.05, 8, 40);
  const pedestalGeo = new CylinderGeometry(0.32, 0.42, 0.85, 6);
  const gemGeo = new OctahedronGeometry(0.32, 0);
  const beamOuterGeo = new ConeGeometry(0.95, 3.6, 8, 1, true);
  const beamInnerGeo = new ConeGeometry(0.38, 3.2, 6, 1, true);
  const shardGeo = new OctahedronGeometry(0.12, 0);
  const labelGeo = new PlaneGeometry(4.8, 1.2);

  for (const p of biomePortals) {
    const root = new Group();
    const yaw = p.yaw ?? 0;
    const radius = Math.max(2.9, Math.min(3.8, p.r * 0.62));

    // 取盘面范围最高点，避免斜坡把石盘埋进地里
    let y = world.surfaceHeightAt(p.x, p.z);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const hx = p.x + Math.cos(a) * radius;
      const hz = p.z + Math.sin(a) * radius;
      y = Math.max(y, world.surfaceHeightAt(hx, hz));
    }
    y += 0.18;
    root.position.set(p.x, y, p.z);
    root.rotation.y = yaw;

    // 石盘本体 + 顶面铭文（底面抬离地面）
    const disc = new Mesh(discBodyGeo, stonePlain);
    disc.scale.set(radius, 1, radius);
    disc.position.y = 0.14;
    disc.receiveShadow = true;
    root.add(disc);
    const top = new Mesh(discTopGeo, stoneTop);
    top.rotation.x = -Math.PI / 2;
    top.scale.set(radius, radius, 1);
    top.position.y = 0.29;
    top.receiveShadow = true;
    root.add(top);

    // 青辉外环
    const ring = new Mesh(rimGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(radius * 0.92, radius * 0.92, 1);
    ring.position.y = 0.32;
    root.add(ring);

    // 四角石台 + 宝石
    const gems: Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const px = Math.cos(a) * radius * 0.88;
      const pz = Math.sin(a) * radius * 0.88;
      const ped = new Mesh(pedestalGeo, stonePlain);
      ped.position.set(px, 0.7, pz);
      ped.castShadow = true;
      root.add(ped);

      const gem = new Mesh(gemGeo, gemMat);
      gem.position.set(px, 1.27, pz);
      gem.rotation.y = a;
      root.add(gem);
      gems.push(gem);

      world.addCollider(p.x + px * Math.cos(yaw) - pz * Math.sin(yaw), p.z + px * Math.sin(yaw) + pz * Math.cos(yaw), 0.4, y + 1.3);
    }

    // 中央光柱（倒置锥体朝上）
    const beam = new Group();
    beam.position.y = 0.35;
    const outer = new Mesh(beamOuterGeo, beamMat);
    outer.position.y = 1.8;
    outer.rotation.x = Math.PI;
    beam.add(outer);
    const inner = new Mesh(beamInnerGeo, beamCoreMat);
    inner.position.y = 1.7;
    inner.rotation.x = Math.PI;
    beam.add(inner);
    // 底部漩涡盘
    const swirl = new Mesh(new CylinderGeometry(0.7, 0.15, 0.9, 8, 1, true), beamMat);
    swirl.position.y = 0.55;
    beam.add(swirl);
    root.add(beam);

    // 上升碎晶
    const shards: PortalFxRuntime['shards'] = [];
    for (let i = 0; i < 10; i++) {
      const shard = new Mesh(shardGeo, shardMat);
      beam.add(shard);
      shards.push({
        mesh: shard,
        phase: (i / 10) * Math.PI * 2,
        radius: 0.35 + (i % 4) * 0.18,
        speed: 0.55 + (i % 3) * 0.2,
        lift: 2.4 + (i % 5) * 0.35,
      });
    }

    // 悬浮地名牌
    const label = new Mesh(
      labelGeo,
      new MeshBasicMaterial({
        map: makeLabelTexture(p.label),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    label.position.set(0, 4.6, 0);
    root.add(label);
    // 背面再贴一张，避免背面看不见
    const labelBack = label.clone();
    labelBack.rotation.y = Math.PI;
    root.add(labelBack);

    group.add(root);
    world.portals.push({ beam, ring, gems, shards });
  }
}

/** 光柱脉动、外环旋转、碎晶上升 */
export function updatePortalFx(dt: number, time: number, world: World): void {
  for (const fx of world.portals) {
    fx.ring.rotation.z += dt * 0.55;
    const pulse = 0.92 + 0.1 * Math.sin(time * 3.4);
    fx.beam.scale.set(pulse, 1 + 0.08 * Math.sin(time * 2.6), pulse);
    fx.beam.rotation.y += dt * 1.1;

    for (const g of fx.gems) {
      g.rotation.y += dt * 1.4;
      g.position.y = 1.27 + 0.06 * Math.sin(time * 4.2 + g.position.x);
    }

    for (const s of fx.shards) {
      const ph = (((time * s.speed + s.phase) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const t = ph / (Math.PI * 2);
      const ang = ph * 1.7 + s.phase;
      s.mesh.position.set(Math.cos(ang) * s.radius, 0.3 + t * s.lift, Math.sin(ang) * s.radius);
      const sc = 0.55 + (1 - t) * 0.9;
      s.mesh.scale.setScalar(sc);
      s.mesh.rotation.set(ph, ph * 1.3, ph * 0.7);
      const mat = s.mesh.material as MeshBasicMaterial;
      mat.opacity = 0.25 + (1 - t) * 0.7;
    }
  }
}
