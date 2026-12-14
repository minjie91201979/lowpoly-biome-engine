import type { GameFacade } from '../engine/GameFacade';
import type { HudSnapshot } from '../engine/types';

interface Props {
  snap: HudSnapshot;
  facade: GameFacade;
}

export function InteractHud({ snap, facade }: Props) {
  const confirm = snap.interactConfirm;
  const choices = confirm?.choices;

  return (
    <>
      {snap.speechText && (
        <div className="speech-box" aria-live="polite">
          {snap.speechSpeaker && <div className="speech-name">{snap.speechSpeaker}</div>}
          <div className="speech-text">{snap.speechText}</div>
        </div>
      )}
      {snap.interactHint && !confirm && (
        <div className="interact-hint">
          <kbd>F</kbd>
          <span>
            {snap.interactHint}
            {snap.interactDetail ? <small>{snap.interactDetail}</small> : null}
          </span>
        </div>
      )}
      {confirm && (
        <div className="interact-modal">
          <div className="interact-dialog" role="dialog" aria-labelledby="interact-title">
            <h3 id="interact-title">{confirm.title}</h3>
            <p>{confirm.body}</p>
            <div className="interact-actions">
              {choices && choices.length > 0 ? (
                choices.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    className={c.id === 'rob' ? 'btn-no' : 'btn-yes'}
                    onClick={() => facade.chooseInteract(c.id)}
                  >
                    {i + 1}. {c.label}
                  </button>
                ))
              ) : (
                <button type="button" className="btn-yes" onClick={() => facade.confirmInteract()}>
                  {confirm.confirmLabel ?? '确认'}
                </button>
              )}
              <button type="button" className="btn-no" onClick={() => facade.cancelInteract()}>
                取消
              </button>
            </div>
            <div className="interact-keys">
              {choices && choices.length > 0
                ? `1 - ${Math.min(4, choices.length)} 选择 · Esc 取消`
                : 'F / Enter 确认 · Esc 取消'}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
