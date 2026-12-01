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
      {snap.questLine && <div className="quest">{snap.questLine}</div>}
      <div className="muted">
        剑·{snap.weaponName} · 药 {snap.potions} · H 使用
      </div>
      <div className="muted">{snap.itemSummary}</div>
      <div className="muted">
        金币 {snap.gold} · 怪物 {snap.monsterCount} · 击倒 {snap.kills} · {snap.fps} FPS
      </div>
      {snap.channelProgress != null && (
        <div className="channel">
          <div className="channel-fill" style={{ width: `${Math.round(snap.channelProgress * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
