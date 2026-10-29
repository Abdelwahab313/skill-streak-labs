import { type DoorsFlow } from 'app';
import { asEnKey, useT } from '../app/copy';
import { Button } from './Button';
import { Field } from './Field';
import './doorCard.css';

/**
 * 006: one fake door, last on the Done screen (FR-004–FR-008), on the Marked-by-hand card (014 FR-020,
 * FR-054). The invite is the primary button, never highlighter: highlighter marks only what was earned.
 */
export function DoorCard({ flow }: { flow: DoorsFlow }) {
  const t = useT();
  const door = flow.door!;
  return (
    <div data-testid={`door-${door}`} className="door-card-wrap">
      <section className="door-card">
        <div className="door-card-head">
          <h2 className="t-row-title">{t(door === 'pro' ? 'door.pro.title' : 'door.team.title')}</h2>
          <span className="door-card-badge t-label ink-2">{t('door.title')}</span>
        </div>
        {flow.phase === 'sent' ? (
          <p data-testid="door-sent" className="t-body">
            {t('door.sent', { email: flow.sentTo ?? '' })}
          </p>
        ) : (
          <>
            <p className="t-caption ink-2">{t(door === 'pro' ? 'door.pro.body' : 'door.team.body')}</p>
            {flow.phase === 'offer' ? (
              <div>
                <Button testid="door-more" label={t('door.more')} variant="secondary" onClick={flow.tap} />
              </div>
            ) : (
              <form
                className="door-card-form"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  flow.sendInvite();
                }}
              >
                <p className="t-body">{t('door.soon')}</p>
                <Field
                  label={t('signin.emailLabel')}
                  showLabel
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder={t('field.emailPlaceholder')}
                  value={flow.email}
                  onChange={flow.setEmail}
                  error={flow.error ? t(asEnKey(flow.error)) : undefined}
                  testid="door-email"
                  errorTestid="door-error"
                />
                <Button
                  testid="door-invite"
                  type="submit"
                  label={t('door.invite')}
                  variant="primary"
                  block
                  disabled={flow.email.trim() === ''}
                  onClick={() => {}}
                />
              </form>
            )}
          </>
        )}
      </section>
      <div>
        <Button testid="door-hide" variant="quiet" label={t('door.hide')} onClick={flow.hide} />
      </div>
    </div>
  );
}
