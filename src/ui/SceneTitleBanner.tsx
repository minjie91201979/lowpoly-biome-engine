/** 进入场景时居中显示名称，左右花边，约 5 秒后淡出 */
import { useEffect, useRef, useState } from 'react';
import type { BiomeId } from '../engine/types';

interface Props {
  biomeId: BiomeId;
  biomeName: string;
  loading: boolean;
}

interface Banner {
  key: number;
  name: string;
}

export function SceneTitleBanner({ biomeId, biomeName, loading }: Props) {
  const seq = useRef(0);
  const [banner, setBanner] = useState<Banner | null>(null);

  useEffect(() => {
    if (loading) return;
    seq.current += 1;
    const key = seq.current;
    setBanner({ key, name: biomeName });
  }, [biomeId, biomeName, loading]);

  if (!banner) return null;

  return (
    <div
      key={banner.key}
      className="scene-title"
      aria-live="polite"
      role="status"
      onAnimationEnd={(e) => {
        if (e.animationName !== 'scene-title-life') return;
        setBanner((cur) => (cur?.key === banner.key ? null : cur));
      }}
    >
      <span className="scene-title__flourish" aria-hidden="true">
        <i className="scene-title__line" />
        <i className="scene-title__gem" />
        <i className="scene-title__line scene-title__line--short" />
      </span>
      <span className="scene-title__name">{banner.name}</span>
      <span className="scene-title__flourish scene-title__flourish--right" aria-hidden="true">
        <i className="scene-title__line scene-title__line--short" />
        <i className="scene-title__gem" />
        <i className="scene-title__line" />
      </span>
    </div>
  );
}
