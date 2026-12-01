/** 海岛方位标：场景里标出东南西北，方便对照截图改河道 */
import {
  CanvasTexture,
  Group,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
} from 'three';
import { ISLAND_MAIN_SHAPE, ISLAND_SEA_Y } from '../../config/island';

function makeDirTexture(label: string, sub: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('island compass canvas');

  ctx.clearRect(0, 0, 256, 256);
  ctx.beginPath();
  ctx.arc(128, 128, 110, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 18, 28, 0.72)';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#ff4d4d';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 96px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  ctx.fillText(label, 128, 108);
  ctx.font = 'bold 42px "Microsoft YaHei","PingFang SC","Noto Sans SC",sans-serif';
  ctx.fillStyle = '#ffd0d0';
  ctx.fillText(sub, 128, 178);

  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeDirSprite(label: string, sub: string, scale: number): Sprite {
  const mat = new SpriteMaterial({
    map: makeDirTexture(label, sub),
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const sp = new Sprite(mat);
  sp.scale.set(scale, scale, 1);
  sp.renderOrder = 20;
  return sp;
}

/**
 * 世界约定：+Z 北，-Z 南，+X 东，-X 西。
 * 标在主岛外缘浅海上空，俯视也能看见。
 */
export function buildIslandCompass(parent: Group): void {
  const s = ISLAND_MAIN_SHAPE;
  const y = ISLAND_SEA_Y + 18;
  const pad = 28;
  const root = new Group();
  root.name = 'islandCompass';

  const marks: { label: string; sub: string; x: number; z: number }[] = [
    { label: '北', sub: '+Z', x: s.cx, z: s.cz + s.rz + pad },
    { label: '南', sub: '-Z', x: s.cx, z: s.cz - s.rz - pad },
    { label: '东', sub: '+X', x: s.cx + s.rx + pad, z: s.cz },
    { label: '西', sub: '-X', x: s.cx - s.rx - pad, z: s.cz },
  ];

  for (const m of marks) {
    const sp = makeDirSprite(m.label, m.sub, 22);
    sp.position.set(m.x, y, m.z);
    sp.name = `compass-${m.label}`;
    root.add(sp);
  }

  parent.add(root);
}
