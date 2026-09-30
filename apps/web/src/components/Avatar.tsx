import { useNavigate } from 'react-router';
import { useCopy } from 'app';
import { useApp } from '../app/context';

/** Opens the profile (002 FR-012): the account email's first letter when signed in, else the skin's glyph. */
export function Avatar() {
  const { email } = useApp();
  const { t } = useCopy();
  const navigate = useNavigate();
  return (
    <button type="button" data-testid="avatar" className="avatar ring" aria-label={t('profile.title')} onClick={() => navigate('/profile')}>
      <span data-testid="avatar-glyph" className="t-glyph" data-initial={email ? '' : undefined}>
        {email ? email[0]!.toUpperCase() : t('avatar.glyph')}
      </span>
    </button>
  );
}
