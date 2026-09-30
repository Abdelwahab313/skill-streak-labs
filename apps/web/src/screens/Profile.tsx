import { useNavigate } from 'react-router';
import { SKINS, useCopy, type CopyKey } from 'app';
import { useApp } from '../app/context';

const SKIN_LABEL: Record<(typeof SKINS)[number], CopyKey> = { terminal: 'profile.skinTerminal', plain: 'profile.skinPlain' };

/** The profile (002 FR-012): tracks, account, skin, privacy. Rows are buttons; privacy is a link out. */
export function Profile() {
  const { email, skin, setSkin } = useApp();
  const navigate = useNavigate();
  const { t } = useCopy();
  const siteUrl = import.meta.env.VITE_SITE_URL ?? '';
  return (
    <main className="profile" data-testid="screen-profile">
      <div className="screen-head">
        <button type="button" data-testid="profile-back" className="back ring t-glyph" aria-label={t('action.back')} onClick={() => navigate('/')}>
          {t('glyph.back')}
        </button>
        <h1 className="t-title">{t('profile.title')}</h1>
      </div>
      <div className="rows">
        <button type="button" data-testid="profile-tracks" className="row ring" onClick={() => navigate('/profile/tracks')}>
          <span className="t-row">{t('profile.tracks')}</span>
          <span className="t-meaning muted">{t('profile.tracksSub')}</span>
        </button>
        <button
          type="button"
          data-testid="profile-account"
          className="row ring"
          onClick={() => navigate(email ? '/profile/account' : '/sign-in?from=/profile')}
        >
          <span className="t-row">{t('profile.account')}</span>
          <span className="t-meaning muted">{email ?? t('profile.accountSub')}</span>
        </button>
      </div>
      <div role="radiogroup" aria-label={t('profile.skin')} className="skins">
        <span className="t-label muted">{t('profile.skin')}</span>
        {SKINS.map((s) => (
          <button key={s} type="button" role="radio" aria-checked={skin === s} data-testid={`skin-${s}`} className="skin ring t-meta" onClick={() => setSkin(s)}>
            {t(SKIN_LABEL[s])}
          </button>
        ))}
      </div>
      <a data-testid="profile-privacy" className="link t-meta muted" href={`${siteUrl}/privacy`} target="_blank" rel="noopener">
        {t('profile.privacy')}
      </a>
    </main>
  );
}
