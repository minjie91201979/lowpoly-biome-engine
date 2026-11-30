/** 传送门地面标记：石柱 + 木牌 */
import {
  BoxGeometry,
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import type { PortalDef } from '../../config/portals';
import type { World } from '../../world/World';

function makeSignTexture(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('portal sign canvas');
  ctx.fillStyle = '#c9a66a';
  ctx.fillRect(0, 0, 384, 160);
  ctx.strokeStyle = '#5a3a1c';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 368, 144);
  ctx.fillStyle = '#2a1810';
  ctx.font = 'bold 56px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 192, 80);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildPortalMarkers(world: World, group: Group, biomePortals: readonly PortalDef[]): void {
  const stone = new MeshStandardMaterial({ color: 0x9a958c, flatShading: true, roughness: 1 });
  const wood = new MeshStandardMaterial({ color: 0x7a5530, flatShading: true, roughness: 1 });

  for (const p of biomePortals) {
    const root = new Group();
    const y = world.surfaceHeightAt(p.x, p.z);
    const yaw = p.yaw ?? 0;
    root.position.set(p.x, y, p.z);
    root.rotation.y = yaw;

    for (const sx of [-2.4, 2.4] as const) {
      const post = new Mesh(new BoxGeometry(0.55, 2.4, 0.55), stone);
      post.position.set(sx, 1.2, 0);
      post.castShadow = true;
      root.add(post);
      const cap = new Mesh(new CylinderGeometry(0.38, 0.42, 0.22, 6), stone);
      cap.position.set(sx, 2.45, 0);
      root.add(cap);
    }

    const beam = new Mesh(new BoxGeometry(5.2, 0.28, 0.35), wood);
    beam.position.set(0, 2.55, 0);
    root.add(beam);

    const board = new Mesh(new BoxGeometry(2.4, 1.0, 0.12), wood);
    board.position.set(0, 1.55, 0.35);
    root.add(board);

    const face = new Mesh(
      new PlaneGeometry(2.15, 0.85),
      new MeshBasicMaterial({ map: makeSignTexture(p.label), toneMapped: false }),
    );
    face.position.set(0, 1.55, 0.43);
    root.add(face);

    // 地面圆环暗示触发区
    const ring = new Mesh(
      new CylinderGeometry(p.r * 0.55, p.r * 0.55, 0.06, 20),
      new MeshStandardMaterial({
        color: 0x6fa8ff,
        flatShading: true,
        transparent: true,
        opacity: 0.35,
        roughness: 1,
      }),
    );
    ring.position.y = 0.04;
    root.add(ring);

    group.add(root);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    for (const sx of [-2.4, 2.4] as const) {
      world.addCollider(p.x + sx * cos, p.z - sx * sin, 0.45, y + 2.4);
    }
  }
}
