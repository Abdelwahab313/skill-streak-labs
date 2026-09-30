# Data Model: Web Client

Five kinds of data: the server's bundle rows and the two platform columns,
the browser's content cache, the learner record on the web (unchanged
schema, new home), the web-only `kv` keys, and the design data 012 adds.
No change to any `packages/app` flow state.

## Server: `content.bundle` (new, migration `00005_web_client.sql`)

Written only by `bank.py publish` (production) and `bank.py bundle --draft`
(the draft copy). Read by the API's content routes. One row per non-held
track of the current bank state; the table is rewritten whole (delete then
insert) inside the publish transaction, so a reader never sees two versions.

| Column | Type | Meaning |
| --- | --- | --- |
| `track` | `text PRIMARY KEY REFERENCES content.track (slug)` | the track slug |
| `bank_version` | `text NOT NULL` | the change set id of the publish that wrote it; on the draft `draft-<epoch seconds of max(updated_at) over question, lesson, track>` |
| `body` | `text NOT NULL` | the track bundle document (contracts/content-api.md "Track bundle"), compact JSON, UTF-8, the exact bytes served |
| `sha256` | `text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$')` | hash of `body`; the `ETag` |
| `bytes` | `integer NOT NULL` | `length(body)` in bytes, for the manifest |
| `card_count` | `integer NOT NULL` | cards in the body, for the manifest |
| `built_at` | `timestamptz NOT NULL DEFAULT now()` | |

Grants: `content_reader` SELECT and `content_writer` INSERT/UPDATE come from
the schema's default privileges (`00002_content.sql:98-99,103`);
`content_writer` also needs `DELETE ON content.bundle` (the rewrite), granted
in the migration. Every row of one publish shares one `bank_version`; the
manifest's `bank_version` is `min(bank_version)` and the API refuses to serve
(`503 content_unpublished`) when the table is empty or holds two versions
(a failed half-write, impossible inside one transaction, checked anyway).

The card order inside a body is the 001 contract's: by level, lesson
ordinal, question number; the concatenation of the bodies in track slug
order equals `content.json`'s `cards` (spec FR-010 invariant, checked by
`bank.py check`).

## Server: platform columns (same migration)

| Table | Change | Written by |
| --- | --- | --- |
| `install` | `ADD COLUMN platform text CHECK (platform IN ('ios','android','web'))`, nullable (installs seen before this migration stay null) | `EnsureInstall` (005 route) and `LinkInstall`/`LinkInstallIfUnlinked` (003 routes) gain a `platform` argument: `ON CONFLICT (id) DO UPDATE SET platform = COALESCE(install.platform, excluded.platform)` so the first sight wins |
| `learner` | the check becomes `platform IN ('ios','android','web')` | `UpdateLearnerSync`, as today, now valid for `web` (`api/handlers.go:334`) |

Report queries: `InstallLinks` selects `platform` too. `runReport` builds
`platformOf[installId]`; for each cohort learner key it counts
`web-anonymous` when the key is an install id (unlinked) with platform
`web`, and `web linked` for every install with platform `web` and a
`learner_id`. Both are flags (`flags` struct gains `WebAnonymous []string`
and `WebLinked int`); `measure`, `reconcile` and `payerFigures` are untouched.

Fixture `api/testdata/cohort-60.json` gains installs `w1`, `w2` (unlinked,
platform `web`, one done day each on launch + 2, so both are cohort
learners) and `w3` (platform `web`, linked to an existing cohort learner, no
own rows). Expected: cohort 62 on both sources (the two new learners are in
both fixtures' rows), D30 and week-1 counts unchanged in absolute terms (the
two web learners have neither), flags `web-anonymous … 2: w1, w2` and `web
installs linked to an account: 1`. `report-60.golden.txt` is regenerated
once and the diff reviewed by eye (spec SC-009).

## Browser: content cache

`caches.open('content')`, entries keyed by the full versioned URL
`<API>/v1/content/<bank_version>/tracks/<slug>` with the API's response as
stored (gzip is transparent to the Cache API). No index entry: the set of
cached versions is `cache.keys()` parsed. A `kv` key `content_bank_version`
records the version the app last built its `Bundle` from, so the boot can
tell "no manifest yet" from "manifest unchanged".

Boot algorithm (`apps/web/src/content/load.ts`):

```text
manifest ← fetch(manifest, { cache: 'no-cache' }) or null (offline / API down)
version  ← manifest.bank_version ?? kv.content_bank_version ?? null
if version is null → state 'offline_first_visit' (no track list); stop
tracks   ← manifest?.tracks ?? kv.content_tracks (JSON array cached with the version)
active   ← storage.getActiveTracks() ∩ tracks
for each slug in active:
  entry ← cache.match(url(version, slug))
  if missing and online → fetch, put; on 410 → re-read manifest once and restart
  if missing and offline → mark slug pending (Tracks screen note); continue
bundle   ← { version, bank_version: version, tracks, cards: concat(parsed entries in tracks order) }
kv.content_bank_version ← version; kv.content_tracks ← JSON(tracks)
delete every cache key whose version ≠ version
```

The parse cost of three tracks (about 1.5 MB JSON) is paid once per load
and measured at the e2e task (`first_card_ms`). A track added in Tracks
triggers the same fetch for that slug in the background; a track removed
keeps its entry until the next version change.

## Browser: the learner record (`packages/store`)

Same tables, migrations and functions as `apps/mobile/src/db.ts` on
2026-09-30 (migrations 1–4: `card_state`, `review`, `session`,
`active_track`, `track_event`, `kv`, `payer_signal`). What changes is only
how the module gets its database:

```ts
// packages/store/src/sqlite.ts
export interface SqlDb {
  execSync(sql: string): void;
  runSync(sql: string, ...params: SqlParam[]): { lastInsertRowId: number; changes: number };
  getFirstSync<T>(sql: string, ...params: SqlParam[]): T | null;
  getAllSync<T>(sql: string, ...params: SqlParam[]): T[];
  withTransactionSync(task: () => void): void;
}
export type SqlParam = string | number | null;
export function bind(db: SqlDb): void;   // once, before openDb(); throws if called twice with a different handle
```

`packages/store/src/db.ts` is today's file with line 103 (`const db =
openDatabaseSync('skillstreak.db')`) replaced by a module-level `let db:
SqlDb` set by `bind`, and every function unchanged. `openDb()` still runs
`MIGRATIONS` past `PRAGMA user_version`. Exports are identical to today's
`db.ts` (including `UUID_SQL`, `MIGRATIONS`, the wire types).

Binding per client:

| Client | Handle | File |
| --- | --- | --- |
| Mobile | `openDatabaseSync('skillstreak.db')` from `expo-sqlite` | `apps/mobile/src/db.ts` (three lines: import, `bind`, `export * from 'store'`) |
| Web | the expo-sqlite web `SQLiteDatabase` opened with `openDatabaseSync('skillstreak.db')` through the Vite shims, or the fallback bridge (research.md section 2), both after the `crossOriginIsolated` guard | `apps/web/src/storage/db.ts` |
| Tests | `node:sqlite` `DatabaseSync(':memory:')` behind the five methods (the fake from `apps/mobile/test/db.test.ts:6-31`, moved to `packages/store/test/nodeSqlite.ts` and imported by both suites) | `packages/store/test/`, `apps/web/test/` |

The web file location: OPFS, one file per origin, name `skillstreak.db` as
the VFS stores it. "Clear site data" deletes it and the content cache and
`localStorage` together: a fresh install with a new `install_id` (migration
3 runs again).

## Browser: sync engine (`packages/store/src/sync.ts`)

```ts
export interface SyncDeps {
  fetch: typeof fetch;
  apiUrl: string;                     // EXPO_PUBLIC_API_URL / VITE_API_URL
  auth: { accessToken(): Promise<string | null>; refresh(): Promise<boolean>; signOut(): Promise<void> };
  version: string;                    // app.json expo.version / apps/web/package.json version
  platform: 'ios' | 'android' | 'web';
  isForeground(): boolean;            // AppState.currentState === 'active' / document.visibilityState === 'visible'
  captureDayDone(day: WireInstallDay): void;
  warn(message: string, ...rest: unknown[]): void;
}
export function createSync(deps: SyncDeps): {
  syncNow(): Promise<void>; getSyncStatus(): SyncStatus; stopSync(): void;
  noteTimeZone(zone: string, now: Date): void; putMe(): Promise<Me>;
  restore(learnerId: string): Promise<void>; deleteData(): Promise<void>; deleteAccount(): Promise<void>;
};
export class ApiError extends Error { status: number; code: string }
```

The body is `apps/mobile/src/sync.ts:56-220` with the eight platform reads
replaced by `deps`. `onReachable` stays in each client (expo-network on
mobile; the `online` event on the web). Mobile's `sync.ts` after the move:
the `createSync` call with its deps, `onReachable`, and `export const { … }`
of the result, so every import site (`ports.ts`, `App.tsx`, tests) is
unchanged.

## Browser: web-only `kv` keys

All written through `StoragePort.setKv`, cleared by `wipeLocal` with the
rest of `kv` (a deleted account starts over, including keep-which), kept on
sign-out.

| Key | Values | Meaning | Written by |
| --- | --- | --- | --- |
| `content_bank_version` | a `bank_version` | the version the current `Bundle` was built from | content loader |
| `content_tracks` | JSON array of slugs | the manifest's track list, for offline boots | content loader |
| `keep_which_pending` | `Me` as JSON, or absent | the after-sign-in decision was `keep_which` and the learner has not chosen | `/auth/callback` and the in-app sign-in path set it; KeepWhich `onDone` deletes it |
| `oauth_return` | a route string | where to go after the provider redirect (also the sign-in `?from=`) | written before `signInWithOAuth`, read and deleted by `/auth/callback` |

The 011 key `skin` and the 006 keys (`door_*`, `doors_hidden`,
`work_email_asked`, `work_domain`) are read and written by the shared flows
exactly as on mobile.

## Router state

| Route | Screen | Precondition (else redirect to) | State carried |
| --- | --- | --- | --- |
| `/` | Session / Done / NothingDue by `pickDayScreen` | effective tracks exist (`/onboarding`) | none; the day is the store's |
| `/onboarding` | Onboarding, tracks step | no effective tracks (`/`) | picks in the flow |
| `/onboarding?step=goals` | Onboarding, goals step | picks non-empty (`/onboarding`) | the flow's `continue`/`back` follow the search param |
| `/profile` | Profile | — | — |
| `/profile/tracks` | Tracks | effective tracks exist (`/onboarding`) | — |
| `/profile/account` | Account | signed in (`/profile`, which opens `/sign-in?from=/profile` on the account row) | — |
| `/profile/account/work-email` | WorkEmail (006, from Account) | signed in (`/profile`) | `onDone` → `/profile/account` |
| `/sign-in?from=<route>` | SignIn | — | `from` defaults to `/`; `not now` → `from` |
| `/sign-in/keep-which` | KeepWhich | `kv.keep_which_pending` set (`/`) | `Me` from `kv`; sync paused while mounted |
| `/work-email` | WorkEmail (006, after sign-in) | `workEmailDue(storage)` and signed in (`/`) | `onDone` → `kv.oauth_return` ?? `/` |
| `/auth/callback` | a blank screen with the loading line | — | runs the code exchange, `useAfterSignIn.run()`, then `/sign-in/keep-which`, `/work-email` or the saved route |
| anything else | — | redirect `/` | — |

The 003 sign-in prompt: when `useSessionFlow`'s `onDone` fires on `/`, the
client runs `signInPromptDue` and, when due, writes `signin_prompt_day` and
navigates to `/sign-in?from=/` (replacing the entry so back does not
re-enter a finished session).

## Design data 012 adds

### `docs/design/states.md`: two tables

**Content** (the loader): loading ("fetching go, linux" line under the
header, `textMuted`; onboarding can be confirmed, the first card waits),
empty (n/a: the manifest never lists zero tracks; an empty manifest is a
`503`), error (API error: `content.err` line with retry when nothing is
cached; silent when a cached version exists), offline (first visit:
`content.offlineFirst` with retry; later: silent, cached bundles), busy (n/a:
fetch is background), done (n/a), disabled (n/a). Plus a Tracks-screen row:
a track whose bundle is not cached shows `content.pending` under its name.

**Browser guard** (before the store opens): headers missing
(`guard.headers`), unsupported browser (`guard.browser`), second tab
(`guard.otherTab` with retry). Each is one sentence in `textMuted` on the
canvas, no other element.

### Copy keys (both skin files, same commit)

| Key | Terminal | Plain |
| --- | --- | --- |
| `content.loading` | `fetching {tracks}` | `Loading {tracks}` |
| `content.offlineFirst` | `first run needs a connection` | `The first visit needs a connection` |
| `content.err` | `could not reach the content server` | `Could not load the content` |
| `content.pending` | `content pending` | `Content pending` |
| `action.retry` | `retry` | `Retry` |
| `action.reload` | `reload` | `Reload` |
| `notice.reload` | `reload to keep your progress backed up` | `Reload to keep your progress backed up` |
| `guard.headers` | `served without cross-origin isolation headers; storage cannot start` | `This page was served without the headers it needs, so progress cannot be stored` |
| `guard.browser` | `this browser cannot store your progress; use a current chrome, edge, firefox or safari` | `This browser cannot store your progress. Use a current Chrome, Edge, Firefox or Safari` |
| `guard.otherTab` | `already open in another tab` | `SkillStreak is open in another tab` |
| `signin.callback` | `signing in` | `Signing in` |

Terminal values are lower-case shell vocabulary; Plain values are sentence
case with no shell word (011 research.md section 7 rule). Every key is a
web-only string; mobile never renders them and loses nothing by their
presence (the copy test requires identical key sets, which both files keep).

### `tokens.css` mapping (generated)

| `tokens.json` | CSS |
| --- | --- |
| `color.<name>` | `--color-<kebab-name>` (`--color-text-muted`) |
| `font.sans.family`, `font.mono.family` | `--font-sans: "Inter", …`, `--font-mono: "JetBrains Mono", …` with system fallbacks |
| `type.<role>.{size,line,weight,font,letterSpacing}` | `--type-<role>-size: 16px`, `-line: 24px`, `-weight: 400`, `-font: var(--font-sans)`, `-tracking: 6px` when present |
| `space[i]` | `--space-<i>: <value>px` for i in 0..12 |
| `radius.<name>` | `--radius-<name>: <value>px` |
| `ring.width` | `--ring-width: 1px` |
| `motion.<name>` (numbers in ms; fractions unitless) | `--motion-<kebab>: 150ms` / `--motion-payoff-dots-end: 0.4` |
| `skins.<skin>.labelFont` | `[data-skin="terminal"] { --font-label: var(--font-mono) }`, `[data-skin="plain"] { --font-label: var(--font-sans) }` |
| — | `@media (prefers-reduced-motion: reduce) { :root { --motion-transition: 0ms; --motion-payoff: 0ms; --motion-type-on-per-char: 0ms } }` |

`transitionRange` and `contrast.*` produce no variable (rules, not values).
The generator writes a header comment naming the source file and refuses to
run when `tokens.json` fails `tokens.schema.json` (reusing the structural
check from `packages/app/test/tokens.test.ts` by copy, 30 lines).
