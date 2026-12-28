import { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { readStreak } from 'app';
import { localDay, type ActiveTrack } from 'core';
import { trackName, useT } from '../app/copy';
import { useApp } from '../app/context';
import { TRACK_MAP } from '../app/features';
import { APPEARANCES, useAppearance, type Appearance } from '../app/appearance';
import { Button } from '../components/Button';
import { Row, RowGroup } from '../components/Row';
import { SegmentedControl } from '../components/SegmentedControl';
import { WeekRow } from '../components/WeekCell';
import './profile.css';

const APPEARANCE_KEY = { system: 'profile.appearanceSystem', dark: 'profile.appearanceDark', light: 'profile.appearanceLight' } as const;

/** The streak line without the restart count (014 FR-043), this week's row and a legend of the marks it uses. */
function StreakBlock() {
  const { ports } = useApp();
  const t = useT();
  const s = useMemo(() => readStreak(ports.storage, localDay(ports.clock.now(), ports.clock.timeZone())), [ports]);
  // Before the first finished day the line stays alone (board § New learner).
  const meta =
    s.longest === 0
      ? []
      : [s.longest === 1 ? t('streak.longestOne') : t('streak.longest', { days: s.longest }), ...(s.freezes === 1 ? [t('streak.freezeOne')] : s.freezes > 1 ? [t('streak.freezes', { n: s.freezes })] : [])];
  const marks = [...new Set(s.week)];
  return (
    <div className="streak">
      <div className="intro">
        <p data-testid="profile-uptime" className="t-heading">
          {s.days > 0 ? t('streak.uptime', { days: s.days }) : t('streak.none')}
        </p>
        {meta.length > 0 && (
          <p data-testid="profile-best" className="t-caption ink-2">
            {meta.join(' · ')}
          </p>
        )}
      </div>
      <p className="t-label ink-2" aria-hidden="true">
        {t('streak.week')}
      </p>
      <WeekRow week={s.week} />
      <ul className="profile-legend t-caption ink-2" aria-hidden="true">
        {marks.map((cell) => (
          <li key={cell}>{t(`streak.cell.${cell}`)}</li>
        ))}
      </ul>
    </div>
  );
}

/** Profile (014 FR-005, FR-055; board § Profile; 016 US4): streak, XP, tracks, account, Appearance, privacy. No skin, no reminder. */
export function Profile() {
  const { ports, email, bundle } = useApp();
  const navigate = useNavigate();
  const t = useT();
  const { appearance, setAppearance } = useAppearance(ports.storage);
  const siteUrl = import.meta.env.VITE_SITE_URL ?? '';
  const xp = TRACK_MAP ? ports.storage.xpShown() : null;
  const tracks = ports.storage.getActiveTracks().filter((a) => !xp || bundle.tracks.includes(a.track));
  const trackLine = ({ track, goal }: ActiveTrack) =>
    xp
      ? t('profile.trackLine', { track: trackName(track), goal: t(`goal.${goal}`), n: (xp.byTrack[track] ?? 0).toLocaleString('en') })
      : `${trackName(track)} · ${t(`goal.${goal}`)}`;
  return (
    <main className="profile" data-testid="screen-profile">
      <div className="screen-head">
        <Button variant="quiet" testid="profile-back" label={`${t('glyph.back')} ${t('action.back')}`} onClick={() => navigate('/')} />
      </div>
      <h1 className="t-title">{t('profile.title')}</h1>
      <StreakBlock />
      <RowGroup>
        {xp && (
          <Row
            testid="profile-all-tracks"
            title={t('catalogue.title')}
            sub={t('profile.xpTotal', { n: xp.total.toLocaleString('en') })}
            chevron
            onClick={() => navigate('/tracks')}
          />
        )}
        <Row
          testid="profile-tracks"
          title={t('profile.tracks')}
          sub={tracks.length > 0 ? tracks.map(trackLine).join(', ') : t('profile.tracksSub')}
          chevron
          onClick={() => navigate('/profile/tracks')}
        />
        <Row
          testid="profile-account"
          title={t('profile.account')}
          sub={email ? `${t('account.signedInAs')} ${email}` : t('profile.accountSub')}
          value={email ? undefined : t('action.signIn')}
          chevron
          onClick={() => navigate(email ? '/profile/account' : '/sign-in?from=/profile')}
        />
      </RowGroup>
      <div className="profile-appearance">
        <p className="t-row-title" aria-hidden="true">
          {t('profile.appearance')}
        </p>
        <SegmentedControl<Appearance>
          label={t('profile.appearance')}
          testid="appearance"
          value={appearance}
          options={APPEARANCES.map((value) => ({ value, label: t(APPEARANCE_KEY[value]) }))}
          onChange={setAppearance}
        />
      </div>
      <div className="row-group">
        <a data-testid="profile-privacy" className="row" href={`${siteUrl}/privacy`} target="_blank" rel="noopener">
          <span className="row-text">
            <span className="t-row-title">{t('profile.privacy')}</span>
            <span className="t-caption ink-2">{t('profile.privacySub')}</span>
          </span>
          <span className="row-chevron t-heading ink-2" aria-hidden="true">
            {t('glyph.forward')}
          </span>
        </a>
      </div>
    </main>
  );
}
