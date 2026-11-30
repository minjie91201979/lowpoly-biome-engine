import type { HudSnapshot } from '../engine/types';

interface Props {
  snap: HudSnapshot;
}

export function Hud({ snap }: Props) {
  const pct = Math.max(0, Math.min(100, (snap.hp / snap.maxHp) * 100));
  return (
    <div className="hud">
      <div className="big">{snap.biomeName}</div>
      <div className="hpwrap">
        <div className="hpbar">
          <div className="hpfill" style={{ width: `${pct}%` }} />
        </div>
        <span className="hptext">
          {Math.round(snap.hp)}/{snap.maxHp}
        </span>
      </div>
      <div className="muted">
        动物 {snap.animalCount} · 飞鸟 {snap.birdCount}
      </div>
      <div className="muted">
        金币 {snap.gold} · 怪物 {snap.monsterCount} · 击倒 {snap.kills} · {snap.fps} FPS
      </div>
    </div>
  );
}
