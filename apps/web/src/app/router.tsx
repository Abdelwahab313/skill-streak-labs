// The FR-002 routes and their guards (data-model.md "Router state"). Guards are loaders that redirect
// to the parent when a precondition is missing; they read the store through `setGuards`, set once by App.
import { redirect, type LoaderFunctionArgs, type RouteObject } from 'react-router';
import { workEmailDue, type StoragePort } from 'app';
import { TRACK_MAP } from './features';
import { Layout, type RouteHandle } from './Layout';
import { Account } from '../screens/Account';
import { KeepWhich } from '../screens/KeepWhich';
import { Onboarding } from '../screens/Onboarding';
import { Profile } from '../screens/Profile';
import { SignIn } from '../screens/SignIn';
import { Today } from '../screens/Today';
import { TrackCatalogue } from '../screens/TrackCatalogue';
import { TrackMap } from '../screens/TrackMap';
import { Tracks } from '../screens/Tracks';
import { WorkEmail } from '../screens/WorkEmail';

export interface Guards {
  storage: Pick<StoragePort, 'getActiveTracks' | 'getKv' | 'hasLocalData'>;
  /** The tracks the content server lists; an active track outside it is retired and ignored. */
  tracks(): string[];
  signedIn(): Promise<boolean>;
}

let guards: Guards | null = null;

export function setGuards(next: Guards): void {
  guards = next;
}

function g(): Guards {
  if (!guards) throw new Error('router guards not set');
  return guards;
}

const hasTracks = () => {
  const listed = g().tracks();
  return g().storage.getActiveTracks().some((t) => listed.includes(t.track));
};
const needTracks = () => (hasTracks() ? null : redirect('/onboarding'));
const needTrackSlug = ({ params }: LoaderFunctionArgs) => needTracks() ?? (g().tracks().includes(params.slug!) ? null : redirect('/tracks'));
const needSignedIn = async () => ((await g().signedIn()) ? null : redirect('/profile'));

const form: RouteHandle = { column: 'form' };

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    children: [
      { path: '/', loader: needTracks, element: <Today /> },
      { path: '/onboarding', loader: () => (hasTracks() ? redirect('/') : null), element: <Onboarding /> },
      { path: '/profile', element: <Profile /> },
      { path: '/profile/tracks', loader: needTracks, element: <Tracks /> },
      ...(TRACK_MAP
        ? [
            { path: '/tracks', loader: needTracks, element: <TrackCatalogue /> },
            { path: '/tracks/:slug', loader: needTrackSlug, element: <TrackMap /> },
          ]
        : []),
      { path: '/profile/account', loader: needSignedIn, element: <Account />, handle: form },
      { path: '/profile/account/work-email', loader: needSignedIn, element: <WorkEmail fromAccount />, handle: form },
      { path: '/sign-in', element: <SignIn />, handle: form },
      { path: '/sign-in/keep-which', loader: () => (g().storage.getKv('keep_which_pending') ? null : redirect('/')), element: <KeepWhich />, handle: form },
      {
        path: '/work-email',
        loader: async () => (workEmailDue(g().storage) && (await g().signedIn()) ? null : redirect('/')),
        element: <WorkEmail />,
        handle: form,
      },
      { path: '/auth/callback', loader: () => redirect('/') },
      { path: '*', loader: () => redirect('/') },
    ],
  },
];
