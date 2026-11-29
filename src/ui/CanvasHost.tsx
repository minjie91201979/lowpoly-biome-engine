import { useEffect, useRef } from 'react';
import type { Game } from '../engine/Game';

interface Props {
  game: Game;
}

/** 挂载 canvas，生命周期内 start/stop 引擎（StrictMode 安全） */
export function CanvasHost({ game }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    game.start(canvas);
    return () => game.stop();
  }, [game]);

  return <canvas ref={canvasRef} className="scene-canvas" id="scene" />;
}
