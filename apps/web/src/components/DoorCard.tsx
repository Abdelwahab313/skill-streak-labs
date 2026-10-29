import { type DoorsFlow } from 'app';
import { asEnKey, useT } from '../app/copy';
import { Button } from './Button';

/** 006: one fake door, last on the Done screen; words, one ring button, a hide link (FR-004–FR-008). */
export function DoorCard({ flow }: { flow: DoorsFlow }) {
  const t = useT();
  const door = flow.door!;
  return (
    <section data-testid={`door-${door}`} className="door ring">
      <h2 className="t-row">{t(door === 'pro' ? 'door.pro.title' : 'door.team.title')}</h2>
      {flow.phase === 'sent' ? (
        <p data-testid="door-sent" className="t-meaning muted">
          {t('door.sent', { email: flow.sentTo ?? '' })}
        </p>
      ) : (
        <>
          <p className="t-meaning muted">{t(door === 'pro' ? 'door.pro.body' : 'door.team.body')}</p>
          {flow.phase === 'offer' ? (
            <Button testid="door-more" label={t('door.more')} variant="primary" block onClick={flow.tap} />
          ) : (
            <form
              className="field-form"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                flow.sendInvite();
              }}
            >
              <label htmlFor="door-email" className="t-meaning muted">
                {t('door.soon')}
              </label>
              <input
                id="door-email"
                data-testid="door-email"
                className="field ring t-body"
                type="email"
                autoComplete="email"
                spellCheck={false}
                placeholder={t('field.emailPlaceholder')}
                value={flow.email}
                onChange={(e) => flow.setEmail(e.target.value)}
              />
              <Button testid="door-invite" type="submit" label={t('door.invite')} variant="primary" block onClick={() => {}} />
              {flow.error && (
                <p data-testid="door-error" role="alert" className="t-small error">
                  {t(asEnKey(flow.error))}
                </p>
              )}
            </form>
          )}
        </>
      )}
      <button type="button" data-testid="door-hide" className="link t-meta muted" onClick={flow.hide}>
        {t('door.hide')}
      </button>
    </section>
  );
}
