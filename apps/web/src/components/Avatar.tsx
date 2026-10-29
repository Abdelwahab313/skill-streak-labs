import { useNavigate } from 'react-router';
import { useT } from '../app/copy';
import { useApp } from '../app/context';

/** Opens the profile (002 FR-012): the account email's first letter when signed in, else a person mark. */
export function Avatar() {
  const { email } = useApp();
  const t = useT();
  const navigate = useNavigate();
  return (
    <button type="button" data-testid="avatar" className="avatar ring" aria-label={email ? t('profile.title') : t('avatar.signedOutLabel')} onClick={() => navigate('/profile')}>
      <span data-testid="avatar-glyph" className="t-glyph" data-initial={email ? '' : undefined}>
        {email ? t('avatar.glyph', { initial: email[0]!.toUpperCase() }) : null}
      </span>
    </button>
  );
}
