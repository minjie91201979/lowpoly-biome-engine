import { iconForItem } from '../engine/config/icons';
import type { GameFacade } from '../engine/GameFacade';
import type { HudSnapshot } from '../engine/types';

interface Props {
  snap: HudSnapshot;
  facade: GameFacade;
}

/** 暗黑式底部动作条：左血瓶 / 中 4 格技能 / 右蓝瓶 */
export function ActionBar({ snap, facade }: Props) {
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (snap.mana / Math.max(1, snap.maxMana)) * 100));

  return (
    <div className="actionbar-wrap">
      <div className="actionbar-meters">
        <div className="ab-meter ab-meter--hp">
          <span>HP</span>
          <div className="ab-meter-track">
            <div className="ab-meter-fill" style={{ width: `${hpPct}%` }} />
          </div>
          <b>
            {Math.round(snap.hp)}/{snap.maxHp}
          </b>
        </div>
        <div className="ab-meter ab-meter--mp">
          <span>MP</span>
          <div className="ab-meter-track">
            <div className="ab-meter-fill" style={{ width: `${mpPct}%` }} />
          </div>
          <b>
            {Math.round(snap.mana)}/{Math.round(snap.maxMana)}
          </b>
        </div>
      </div>

      <div className="actionbar">
        <button
          type="button"
          className="ab-flask ab-flask--hp"
          title={`回血药 ×${snap.potions} · Q 使用`}
          onClick={() => facade.usePotion('hp')}
        >
          <img src={iconForItem('potion_hp')} alt="回血药" draggable={false} />
          <span className="ab-flask-key">Q</span>
          {snap.potions > 0 ? <i className="ab-flask-qty">{snap.potions}</i> : <i className="ab-flask-qty empty">0</i>}
          <span className="ab-flask-label">血瓶</span>
        </button>

        <div className="ab-slots">
          {snap.actionBar.map((skill, i) => {
            if (!skill) {
              return (
                <button
                  type="button"
                  key={i}
                  className="ab-slot empty"
                  title="空槽 · 按 T 打开技能面板专配"
                  onClick={() => facade.toggleSkills()}
                >
                  <span className="ab-slot-plus">＋</span>
                  <span className="ab-slot-key">{i + 1}</span>
                </button>
              );
            }
            const cdPct = skill.maxCooldown > 0 ? (skill.cooldown / skill.maxCooldown) * 100 : 0;
            const noMana = snap.mana < skill.manaCost;
            return (
              <button
                type="button"
                key={skill.id}
                className={`ab-slot${skill.cooldown > 0 ? ' cooling' : ''}${noMana ? ' nomana' : ''}${!skill.learned ? ' locked' : ''}`}
                title={`${skill.name} Lv${skill.level} · ${skill.desc} · 法力 ${skill.manaCost}`}
                onClick={() => facade.castActionSlot(i)}
              >
                <img src={skill.icon} alt={skill.name} draggable={false} />
                <span className="ab-slot-key">{i + 1}</span>
                <span className="ab-slot-lv">Lv{skill.level}</span>
                {skill.cooldown > 0 && (
                  <>
                    <span className="ab-slot-cover" style={{ height: `${Math.max(0, cdPct)}%` }} />
                    <b className="ab-slot-cd">{skill.cooldown.toFixed(1)}</b>
                  </>
                )}
                <span className="ab-slot-name">{skill.name}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className="ab-flask ab-flask--mp"
          title={`回蓝药 ×${snap.manaPotions} · E 使用`}
          onClick={() => facade.usePotion('mp')}
        >
          <img src={iconForItem('potion_mp')} alt="回蓝药" draggable={false} />
          <span className="ab-flask-key">E</span>
          {snap.manaPotions > 0 ? (
            <i className="ab-flask-qty">{snap.manaPotions}</i>
          ) : (
            <i className="ab-flask-qty empty">0</i>
          )}
          <span className="ab-flask-label">蓝瓶</span>
        </button>
      </div>

      <div className="actionbar-hint">
        <span>{snap.className}</span>
        <span>J 普攻 · 1–4 技能 · Q/E 药水 · T 技能 · B 背包</span>
      </div>
    </div>
  );
}
