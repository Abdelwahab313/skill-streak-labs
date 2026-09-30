import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { SKINS, readStreak, useCopy, type CopyKey } from 'app';
import { localDay } from 'core';
import { useApp } from '../app/context';

const SKIN_LABEL: Record<(typeof SKINS)[number], CopyKey> = { terminal: 'profile.skinTerminal', plain: 'profile.skinPlain' };

/** 004 FR-010 (spec FR-026): the streak line and this week's row; the same numbers as Done, no tick. */
function StreakBlock() {
  const { ports } = useApp();
  const { t } = useCopy();
  const s = useMemo(() => readStreak(ports.storage, localDay(ports.clock.now(), ports.clock.timeZone())), [ports]);
  const parts = [
    s.days > 0 ? t('streak.uptime', { days: s.days }) : t('streak.none'),
    t('streak.longest', { days: s.longest }),
    t('streak.restarts', { n: s.restarts }),
    t('streak.freezes', { n: s.freezes }),
  ];
  return (
    <div className="streak">
      <p data-testid="profile-uptime" className="t-meta muted">
        <span className="uptime-days">{parts[0]}</span>
        {parts.slice(1).map((p) => ` | ${p}`).join('')}
      </p>
      <ol data-testid="week-row" className="week" aria-label={t('streak.week')}>
        {s.week.map((cell, i) => (
          <li key={i} data-testid={`week-${i}`} data-cell={cell}>
            <span role="img" aria-label={t(`streak.cell.${cell}`)} />
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The profile (002 FR-012): the streak, then tracks, account, skin, privacy. Rows are buttons; privacy is a link out. */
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
      <StreakBlock />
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
