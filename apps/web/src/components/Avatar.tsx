import { useNavigate } from 'react-router';
import { useT } from '../app/copy';
import { useApp } from '../app/context';
import './avatar.css';

/** Opens the profile (002 FR-012): the account email's first letter when signed in, else a person mark. */
export function Avatar() {
  const { email } = useApp();
  const t = useT();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      data-testid="avatar"
      className="avatar"
      data-signed-in={email ? true : undefined}
      aria-label={email ? t('profile.title') : t('avatar.signedOutLabel')}
      onClick={() => navigate('/profile')}
    >
      {email ? (
        <span data-testid="avatar-glyph" className="t-button">
          {t('avatar.glyph', { initial: email[0]!.toUpperCase() })}
        </span>
      ) : (
        <svg data-testid="avatar-glyph" className="avatar-person" viewBox="0 0 20 20" aria-hidden="true">
          <circle cx="10" cy="7" r="3.25" />
          <path d="M3.75 17c.9-3.1 3.3-4.75 6.25-4.75s5.35 1.65 6.25 4.75" />
        </svg>
      )}
    </button>
  );
}
