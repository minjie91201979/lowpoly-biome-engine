/** 整张日/夜天空贴图加载：优先 public/sky；失败则 Canvas 生成兜底 */
import {
  CanvasTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
  Texture,
  TextureLoader,
} from 'three';

const loader = new TextureLoader();

function prepSkyTexture(tex: Texture): Texture {
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function loadUrl(url: string): Promise<Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (tex) => resolve(prepSkyTexture(tex)),
      undefined,
      reject,
    );
  });
}

async function loadWithFallback(primary: string, fallback: string): Promise<{ tex: Texture; fromFile: boolean }> {
  try {
    return { tex: await loadUrl(primary), fromFile: true };
  } catch {
    try {
      return { tex: await loadUrl(fallback), fromFile: true };
    } catch {
      return { tex: primary.includes('night') || fallback.includes('star') ? makeFallbackNightSky() : makeFallbackDaySky(), fromFile: false };
    }
  }
}

/** 整张白天天空：上深下浅蓝渐变 + 烘进画面的云 */
function makeFallbackDaySky(): CanvasTexture {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  // 图顶 = 天顶更深；图底 = 近地平线更浅
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1e4a8c');
  sky.addColorStop(0.28, '#3a7ec4');
  sky.addColorStop(0.55, '#6eb4e6');
  sky.addColorStop(0.78, '#a8d4f2');
  sky.addColorStop(1, '#d7ecfa');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 40; i++) {
    const cx = Math.random() * w;
    const cy = h * (0.28 + Math.random() * 0.42);
    const rx = 55 + Math.random() * 170;
    const ry = 22 + Math.random() * 55;
    const grd = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    grd.addColorStop(0, 'rgba(255,255,255,0.88)');
    grd.addColorStop(0.4, 'rgba(245,250,255,0.48)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (Math.random() - 0.5) * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  return prepSkyTexture(new CanvasTexture(canvas)) as CanvasTexture;
}

/** 整张夜空（深空底 + 星） */
function makeFallbackNightSky(): CanvasTexture {
  const w = 4096;
  const h = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#02040c');
  sky.addColorStop(0.5, '#0a1028');
  sky.addColorStop(1, '#12182e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const band = ctx.createLinearGradient(0, h * 0.25, w, h * 0.75);
  band.addColorStop(0, 'rgba(40,60,120,0)');
  band.addColorStop(0.5, 'rgba(90,110,170,0.22)');
  band.addColorStop(1, 'rgba(40,60,120,0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const bright = Math.random();
    const r = bright > 0.94 ? 1.4 + Math.random() : 0.35 + Math.random() * 0.7;
    ctx.fillStyle = `rgba(230,240,255,${0.3 + bright * 0.7})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return prepSkyTexture(new CanvasTexture(canvas)) as CanvasTexture;
}

export interface SkyTextures {
  day: Texture;
  night: Texture;
  fromFile: boolean;
}

export async function loadSkyTextures(
  dayUrl: string,
  nightUrl: string,
  dayFallback: string,
  nightFallback: string,
): Promise<SkyTextures> {
  const dayRes = await loadWithFallback(dayUrl, dayFallback);
  const nightRes = await loadWithFallback(nightUrl, nightFallback);
  return {
    day: dayRes.tex,
    night: nightRes.tex,
    fromFile: dayRes.fromFile && nightRes.fromFile,
  };
}
