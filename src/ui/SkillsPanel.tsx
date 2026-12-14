import { useState } from 'react';
import { ACTION_BAR_SLOTS, MAX_SKILL_LEVEL } from '../engine/config/skills';
import { MASTER_BY_CLASS } from '../engine/config/class-masters';
import type { GameFacade } from '../engine/GameFacade';
import type { HudSnapshot } from '../engine/types';

interface Props {
  snap: HudSnapshot;
  facade: GameFacade;
}

/** 技能面板（T 打开）：学习/升级技能，并手动专配到 4 格动作条 */
export function SkillsPanel({ snap, facade }: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  if (!snap.skillsOpen) return null;

  const active = snap.skillBar.find((s) => s.id === selected) ?? null;
  const slotOf = (id: string): number => snap.skillBarConfig.indexOf(id);
  // 处于职业师授艺状态时，才允许学习/升级
  const teaching = snap.masterTeaching;
  const atMaster = teaching != null;
  const master = teaching ? MASTER_BY_CLASS[teaching] : null;

  return (
    <div className="skills-mask" onMouseDown={(e) => e.stopPropagation()}>
      <div className="skills-panel">
        <div className="sp-head">
          <div>
            <h2>{atMaster ? `${master?.name ?? '职业师'}授艺` : '技能与专配'}</h2>
            <p className="muted">
              {snap.className} · {snap.weaponName} · 技能点{' '}
              <b className="sp-points">{snap.skillPoints}</b> · Lv {snap.level}
            </p>
          </div>
          <button className="bp-close" type="button" onClick={() => facade.closeSkills()}>
            关闭 (T)
          </button>
        </div>

        {atMaster ? (
          <div className="sp-teach-tip">
            在 {master?.name} 处学艺：等级达标即可学习 <b>{snap.className}</b> 技能，每招消耗 1 技能点。
            {!atMaster && '新技能必须回到职业师处学习。'}
          </div>
        ) : (
          <div className="sp-teach-tip sp-teach-tip--warn">
            新技能需到村中对应<b>职业师</b>处学习（需要等级达标）；此处只能升级已学会的技能与专配动作条。
          </div>
        )}

        <div className="sp-body">
          <section className="sp-skills">
            <div className="sp-section-title">
              <b>可用技能</b>
              <span className="muted">点击选中 · 拖入右侧槽位专配</span>
            </div>
            <div className="sp-list">
              {snap.skillBar.map((skill) => {
                const slot = slotOf(skill.id);
                const req = skill.levelReq ?? 1;
                const lvLocked = !skill.learned && snap.level < req;
                const trialLocked = !skill.learned && !!skill.trialReq;
                return (
                  <button
                    type="button"
                    key={skill.id}
                    className={`sp-skill${selected === skill.id ? ' selected' : ''}${skill.learned ? '' : ' locked'}`}
                    draggable={skill.learned}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', skill.id)}
                    onClick={() => setSelected(skill.id)}
                  >
                    <img src={skill.icon} alt={skill.name} draggable={false} />
                    <div className="sp-skill-info">
                      <div className="sp-skill-name">
                        {skill.name}
                        <span className="sp-lv">
                          {skill.learned ? `Lv ${skill.level}/${MAX_SKILL_LEVEL}` : '未学习'}
                        </span>
                        {slot >= 0 && <span className="sp-slotted">槽 {slot + 1}</span>}
                        {lvLocked && <span className="sp-lock">需 {req} 级</span>}
                        {trialLocked && (
                          <span className="sp-lock">需完成「{skill.trialReq}」</span>
                        )}
                      </div>
                      <div className="muted sp-skill-desc">{skill.desc}</div>
                      <div className="sp-skill-stat">
                        法力 {skill.manaCost} · 冷却 {skill.maxCooldown.toFixed(1)}s
                      </div>
                    </div>
                    {skill.learned ? (
                      <span className="sp-lvup">
                        {skill.level >= MAX_SKILL_LEVEL ? '已满级' : '选中升级'}
                      </span>
                    ) : lvLocked ? (
                      <span className="sp-lvup sp-lvup--lock">等级不足</span>
                    ) : trialLocked ? (
                      <span className="sp-lvup sp-lvup--lock">需先过试炼</span>
                    ) : (
                      <span className="sp-lvup">{atMaster ? '选中学习' : '需师授艺'}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="sp-side">
            <div className="sp-section-title">
              <b>动作条专配</b>
              <span className="muted">快捷键 1–4</span>
            </div>
            <div className="sp-slots">
              {Array.from({ length: ACTION_BAR_SLOTS }, (_, i) => {
                const skill = snap.actionBar[i];
                return (
                  <button
                    type="button"
                    key={i}
                    className={`sp-slot${skill ? ' filled' : ''}${active && skill?.id === active.id ? ' selected' : ''}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id = e.dataTransfer.getData('text/plain');
                      if (id) facade.assignSkill(i, id);
                    }}
                    onClick={() => {
                      if (active) facade.assignSkill(i, active.id);
                      else if (skill) facade.clearSkillSlot(i);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      facade.clearSkillSlot(i);
                    }}
                  >
                    {skill ? (
                      <>
                        <img src={skill.icon} alt={skill.name} draggable={false} />
                        <span className="sp-slot-key">{i + 1}</span>
                        <span className="sp-slot-name">{skill.name}</span>
                      </>
                    ) : (
                      <>
                        <span className="sp-slot-empty">＋</span>
                        <span className="sp-slot-key">{i + 1}</span>
                        <span className="sp-slot-name">空槽</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {active ? (
              <div className="sp-detail">
                <img src={active.icon} alt={active.name} draggable={false} />
                <div>
                  <b>{active.name}</b>
                  <div className="muted">
                    {active.learned ? `等级 ${active.level} / ${MAX_SKILL_LEVEL}` : '尚未学习'}
                  </div>
                  <div className="muted">{active.desc}</div>
                  {!active.learned && active.trialReq && (
                    <div className="muted sp-detail-note">
                      需先完成职业师试炼：{active.trialReq}
                    </div>
                  )}
                  {!active.learned && !active.trialReq && active.levelReq > snap.level && (
                    <div className="muted sp-detail-note">
                      需要达到 {active.levelReq} 级才能学习。
                    </div>
                  )}
                  <div className="sp-detail-buttons">
                    {!active.learned && (
                      <button
                        type="button"
                        disabled={
                          snap.skillPoints <= 0 ||
                          !atMaster ||
                          snap.level < (active.levelReq ?? 1) ||
                          !!active.trialReq
                        }
                        onClick={() => facade.learnSkill(active.id)}
                      >
                        学习（1 技能点）
                      </button>
                    )}
                    {active.learned && active.level < MAX_SKILL_LEVEL && (
                      <button
                        type="button"
                        disabled={snap.skillPoints <= 0 || !atMaster}
                        onClick={() => facade.learnSkill(active.id)}
                      >
                        升级（1 技能点）
                      </button>
                    )}
                    {active.learned && (
                      <button type="button" onClick={() => facade.assignSkill(0, active.id)}>
                        放到 1 号槽
                      </button>
                    )}
                  </div>
                  {!atMaster && active.learned && active.level < MAX_SKILL_LEVEL && (
                    <div className="muted sp-detail-note">升级需回到职业师处。</div>
                  )}
                </div>
              </div>
            ) : (
              <div className="sp-detail sp-detail--hint">
                <p>选中左侧技能查看详情，学习后即可专配。</p>
                <p className="muted">技能点：升级 +1、任务奖励；击杀也会累积。右键槽位可清空。</p>
              </div>
            )}
          </aside>
        </div>

        <div className="sp-foot">
          <span>已专配：{snap.actionBar.filter(Boolean).length} / {ACTION_BAR_SLOTS}</span>
          <span className="muted">T 关闭 · 拖动技能到槽位，或选中后点击槽位</span>
        </div>
      </div>
    </div>
  );
}
