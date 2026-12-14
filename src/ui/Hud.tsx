import type { HudSnapshot } from '../engine/types';

interface Props {
  snap: HudSnapshot;
}

export function Hud({ snap }: Props) {
  const pct = Math.max(0, Math.min(100, (snap.hp / snap.maxHp) * 100));
  const expPct =
    snap.expToNext > 0 ? Math.max(0, Math.min(100, (snap.exp / snap.expToNext) * 100)) : 100;
  return (
    <div className="hud">
      <div className="big">
        <span className="hud-scene">{snap.biomeName}</span>
        <span className="hud-level">Lv {snap.level}</span>
      </div>
      <div className="hpwrap">
        <div className="hpbar">
          <div className="hpfill" style={{ width: `${pct}%` }} />
        </div>
        <span className="hptext">
          {Math.round(snap.hp)}/{snap.maxHp}
        </span>
      </div>
      <div className="hpwrap exp-wrap">
        <div className="expbar">
          <div className="expfill" style={{ width: `${expPct}%` }} />
        </div>
        <span className="exptext">
          {snap.expToNext > 0 ? `EXP ${snap.exp}/${snap.expToNext}` : 'EXP 满级'}
        </span>
      </div>
      {snap.bossHud && (
        <div className="boss-hud">
          <div className="boss-name">{snap.bossHud.name} · BOSS</div>
          <div className="boss-bar">
            <div
              className="boss-fill"
              style={{
                width: `${Math.max(0, Math.min(100, (snap.bossHud.hp / snap.bossHud.maxHp) * 100))}%`,
              }}
            />
          </div>
        </div>
      )}
      {snap.questList.length > 0 && (
        <div className="quest-list">
          {snap.questList.map((q) => (
            <div key={q.id} className={`quest-item${q.ready ? ' quest-ready' : ''}`}>
              <span className="quest-mark">{q.ready ? '?' : '·'}</span>
              <span className="quest-title">{q.title}</span>
              <span className="quest-count">
                {q.ready ? '可交付' : `${q.progress}/${q.need}`}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="class-line">
        <span className="class-tag">{snap.className}</span>
        <span>{snap.weaponName} · {snap.basicName}（J）</span>
      </div>
      <div className="muted">
        技能点 {snap.skillPoints} · 技能 T · 背包 B
        {snap.masterTeaching ? ' · 授艺中' : ''}
      </div>
      <div className="muted gear">{snap.gearSummary}</div>
      <div className="muted bonus">{snap.bonusLine}</div>
      <div className="muted">{snap.itemSummary}</div>
      <div className="muted">
        金币 {snap.gold} · 怪物 {snap.monsterCount} · 击倒 {snap.kills} · {snap.fps} FPS
      </div>
      {snap.spawnDebug && snap.biomeId !== 'village' && (
        <div className="muted spawn-debug">{snap.spawnDebug}</div>
      )}
      {snap.channelProgress != null && (
        <div className="channel">
          <div className="channel-fill" style={{ width: `${Math.round(snap.channelProgress * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
