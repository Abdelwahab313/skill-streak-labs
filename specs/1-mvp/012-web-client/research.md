# Research: Web Client

Findings behind [plan.md](./plan.md). Every fact is marked Verified (with the
command or file and the date) or Assumed. Today is 2026-09-30.

## 1. Framework and versions

**Decision: Vite 8.3.1 + React 19.2.3 + React Router 7.18.4 (data router,
`createBrowserRouter`).**

| Package | Pin | Why | Status |
| --- | --- | --- | --- |
| `vite` | `8.3.1` | Static SPA build, dev server with configurable headers (needed for COOP/COEP in dev and preview), first-class worker and `?url` asset imports | Verified `npm view vite version`; engines `node ^20.19.0 \|\| >=22.12.0` (repo: 22.22.3) |
| `@vitejs/plugin-react` | `6.1.1` | JSX transform; peers `vite ^8.0.0` | Verified `npm view` |
| `react`, `react-dom` | `19.2.3` | The workspace's hoisted copy (`apps/mobile/package.json:19`, `packages/app/package.json:17,28-29`); one React for `packages/app` hooks and the web renderer. 19.3.0 exists but a bump is a mobile decision | Verified `npm view react version` = 19.3.0; workspace pin read 2026-09-30 |
| `react-router` | `7.18.4` | Small, data-router API, `useNavigate`/`useSearchParams`, peers `react >=18`. **React Router 8.4.0 is excluded**: its peers are `react >=19.2.7`, above the workspace pin | Verified `npm view react-router@7 version peerDependencies` (7.17.0 … 7.18.4 all `react >=18`); `npm view react-router@8.4.0 peerDependencies` |
| `@tanstack/react-router` | 1.170.40 | Rejected, not for compatibility (peers `react >=18`) but for surface: typed route trees, loaders and a code generator for 10 static routes | Verified `npm view` |
| `typescript` | `~6.0.3` | As `packages/app`; 7.0.2 is current but the workspace is on 6 | Verified `packages/app/package.json:30` |
| `@types/react` `~19.2.2`, `@types/react-dom` `19.2.7` | as `packages/app` | one type set for one React | Verified `packages/app/package.json:24-25` |
| `vitest` `5.0.2`, `@testing-library/react` `16.3.3`, `@testing-library/dom` `10.4.2`, `jsdom` `30.1.1` | as `packages/app` | screen tests under jsdom | Verified `packages/app/package.json:21-32` |
| `@testing-library/user-event` | `14.6.7` | keyboard and tab-order tests; peers `@testing-library/dom >=7.21.4` | Verified `npm view` |
| `@playwright/test` | `1.63.0` | e2e in Chromium against `vite preview` with headers; not in the workspace yet (0 lockfile matches); Chromium builds already cached from the MCP tool but 1.63 may need its own (`npx playwright install chromium`) | Verified `npm view`; `grep -c '@playwright/test' pnpm-lock.yaml` = 0; `ls ~/Library/Caches/ms-playwright` |
| `@supabase/supabase-js` | `2.117.2` | same as mobile's `^2.117.2` | Verified `npm view`; `apps/mobile/package.json:7` |
| `posthog-js` | `1.435.1` | 005's second source on the web | Verified `npm view` |
| `@fontsource/inter`, `@fontsource/jetbrains-mono` | `5.3.0` | self-hosted fonts, as the site (`apps/site/package.json:15-16`) | Verified |
| `eslint` `10.11.0`, `@eslint/js` `10.0.1`, `typescript-eslint` `8.71.0` | as `packages/app` | the import fence (spec FR-001) | Verified `packages/app/package.json:20,26,31` |
| `wrangler` | `4.143.1` | Pages direct upload, as the site | Verified `apps/site/package.json:23` |
| `expo-sqlite` | `57.0.3` | the storage engine (section 2); the workspace already holds it hoisted | Verified `npm view`; `apps/mobile/package.json:16` |
| `wa-sqlite` | `1.0.0` | fallback only (section 2) | Verified `npm view wa-sqlite version`; license Assumed MIT |

Node 22.22.3 and pnpm 10.23.0 (`.tool-versions`, `pnpm --version`) satisfy
every engine above. `.npmrc` is `node-linker=hoisted`, so `apps/web` sees the
same `react` as everyone else.

## 2. Storage: expo-sqlite on the web

**What the owner decided**: expo-sqlite's web build (wa-sqlite, OPFS) behind
the synchronous `StoragePort`.

**What is true today (expo-sqlite 57.0.3, installed at
`node_modules/expo-sqlite`)**, all Verified 2026-09-30 by reading the package
and the Expo docs through ctx7:

- Web support is **alpha** (docs.expo.dev/versions/latest/sdk/sqlite, "Web
  setup"). It needs `Cross-Origin-Opener-Policy: same-origin` and a COEP
  header (the docs and `references/web-and-config.md` use
  `credentialless`) so that `SharedArrayBuffer` exists.
- The **synchronous API works on the web through a worker bridge**:
  `web/WorkerChannel.ts:32-33` holds a `lockBuffer` and a 1 MiB
  `resultBuffer` as `SharedArrayBuffer`s and `Atomics` (`:45,104-106`);
  every `*Sync` method of `web/SQLiteModule.ts` calls `invokeWorkerSync`
  (`:60-333`). The docs say `firstSync` and friends are "supported on …
  Web" and recommend `openDatabaseAsync` on the web only to avoid blocking
  the main thread. `withExclusiveTransactionAsync` is the one unsupported
  call (`build/SQLiteDatabase.js:156-157`); `db.ts` does not use it.
- **Persistence is OPFS**: the worker creates an `AccessHandlePoolVFS`
  (`web/worker.ts:10,790`), which uses synchronous access handles and
  therefore lives in a worker; a `MemoryVFS` exists for `:memory:`.
- **The module is written for Metro**: it imports `registerWebModule,
  NativeModule` from `expo` (`web/SQLiteModule.ts:3`), `Platform` from
  `react-native` (`build/SQLiteDatabase.js:1`), `requireNativeModule` from
  `expo` (`build/ExpoSQLite.web.js:1`), picks its web entry by the `.web.js`
  suffix, creates the worker from `new URL('./worker',
  window.location.href)` (`web/SQLiteModule.ts:23`, a page-relative URL, not
  a module-relative one) and imports the wasm as a Metro asset (`import
  wasmModule from './wa-sqlite/wa-sqlite.wasm'`, `web/worker.ts:22`, used as
  `locateFile: () => wasmModule` at `:782`). `peerDependencies` name `expo`
  and `react-native` (`package.json:61-65`).
- The vendored engine is `web/wa-sqlite/` (`wa-sqlite.js` 106 KB,
  `wa-sqlite.wasm` 607 KB, `AccessHandlePoolVFS.js`, `sqlite-api.js`).

**What follows.** Under Vite, expo-sqlite needs: `resolve.extensions` with
`.web.js` first; aliases `react-native` → a shim exporting `Platform = { OS:
'web' }` and `expo` → a shim exporting `registerWebModule` (identity),
`NativeModule` (an empty class) and `requireNativeModule` (throws); a worker
built from `expo-sqlite/web/worker.ts` and emitted at the page-relative path
the module expects (or the module's `getWorker` replaced through an alias of
`expo-sqlite/web/SQLiteModule` to a 30-line copy that creates the worker with
`new URL('./worker', import.meta.url)`); and the wasm import rewritten to a
URL (a Vite plugin `load` hook for `*.wasm` returning `export default
'<asset url>'`, or the same alias copy importing it with `?url`). Each piece
is small; the total is an integration nobody has run here. **Assumed
feasible in a day** (spec Assumptions).

**Fallback (same schema, same port tests)**: `wa-sqlite@1.0.0` directly:
`AccessHandlePoolVFS` and `sqlite-api` from the package in a worker, plus a
bridge modelled on `WorkerChannel.ts` + `SyncSerializer.ts` (about 200 lines,
MIT), exposing the five-method `SqlDb` handle the store binds to. Either
path ends in the same handle; nothing above it changes.

**Why not an async port instead.** `StoragePort` is synchronous by 011
contract and every flow calls it synchronously; making it async would
change nine flows and their tests for a web-only reason. The bridge gives
the web the same contract at the cost of the two headers.

**Why not the main thread with a serialize-and-save scheme.** OPFS
synchronous access handles are worker-only, so a main-thread SQLite would
have to persist by exporting the whole database after each write; a crash
between answer and export loses the answer (001 SC-004 broken).

**Bundler shims** are three files under `apps/web/src/storage/shims/`; the
lint fence forbids `expo-sqlite` imports outside `apps/web/src/storage/`.

## 3. Auth on the web (Supabase)

Verified 2026-09-30 through `npx ctx7@latest docs /supabase/supabase`:

- Google and Apple: `supabase.auth.signInWithOAuth({ provider: 'google' |
  'apple', options: { redirectTo } })`; `redirectTo` must be on the
  dashboard's "Redirect URLs" allow list. Apple's web flow "is designed for
  web or browser based sign in methods" and uses Apple's REST API behind
  Supabase (`auth-apple.mdx`).
- PKCE callback: the app receives `?code=` and calls
  `supabase.auth.exchangeCodeForSession(code)` (Next.js `route.ts`
  example). In a browser client with `detectSessionInUrl` on, supabase-js
  does the exchange itself on load. **Assumed**: 2.117's browser defaults are
  `flowType: 'pkce'`, `detectSessionInUrl: true`, `persistSession: true`
  with `localStorage`; the auth task reads the `createClient` options and
  pins them explicitly either way.
- Email code: `signInWithOtp({ email })` then `verifyOtp({ email, token,
  type: 'email' })`, as mobile (`apps/mobile/src/auth.ts:46-51`; 003 plan.md
  "Auth").
- The refresh timer: mobile starts and stops it with `AppState`
  (`auth.ts:32-33`). In a browser supabase-js runs it itself; nothing to add.

**User-owned configuration** (the same providers 003 T002 set up for
mobile, extended): Google OAuth web client: authorised JavaScript origin
`https://app.<domain>` and the Supabase callback as redirect URI (already
required for the mobile Google flow's web client id); Apple: a Services ID
with the Supabase return URL and a signing key; Supabase: add
`https://app.<domain>/auth/callback` and `http://localhost:4173/auth/callback`
(vite preview) and `http://localhost:5173/auth/callback` (vite dev) to the
redirect allow list.

**Where the session lives.** supabase-js keeps it in the origin's
`localStorage`. 003 FR-004 wanted platform secure storage; the web has none
for a static app (spec Decision 5). Mitigations: CSP `script-src 'self'`,
no third-party script, and account deletion clears it.

## 4. Content endpoint: build at publish, serve rows

Two ways to make per-track bundles (ADR-0013):

| Option | For | Against |
| --- | --- | --- |
| **A. Publish writes `content.bundle` rows; the API serves them** | One builder (`scripts/bank_bundle.py`, already parity-checked at 4,417 cards, 010 Claims); the API stays a row reader with `ETag`; parity with `content.json` is by construction (same call, same transaction) | 010's publish grows one step; the draft needs `bank.py bundle --draft`; a bundle is served only after a publish (or the draft command) |
| B. Go port of `card_for` (`bank_bundle.py:55-108`), `blocks_to_spans`, launch renditions (`bundle_view`, `:35-45`), `input_for` | No 010 change; bundles always reflect the live rows | A second builder that can drift from the mobile asset; the doc → Card mapping has ten branches and inherited reveal keys; a Go parity test needs the whole bank loaded in a test database (the 11 MB import change set, Python) |

**Decision: A.** `bank.py publish` step 8 already builds the bundle inside
the transaction (`scripts/bank.py:546`); writing rows from the same object is
a loop. Row shape and the `bank_version` rule are in data-model.md.

**Versioning.** The bank holds only its current state (no history rows;
`content.change_set` records publishes), so only the current version can be
served. URLs carry the version so browser and CDN caches can treat them as
immutable; a stale URL gets `410` and the current version. The manifest is
the only mutable resource and is `no-cache` with an `ETag`.

**Compression.** Track bodies are 423–933 KB of compact JSON
(spec Claims). Go gzips per response (`compress/gzip`, default level) when
`Accept-Encoding` allows; at MVP traffic (tens of learners, a few fetches per
learner per week) there is nothing to cache in memory. Cost measured at the
API task. Storing a gzipped copy in the row is the escalation path.

**Roles.** The API connects as the project's `postgres` role locally and in
production (003 quickstart, plan.md "Connecting as postgres bypasses RLS"),
which reads `content.*`; if a narrower API role is ever introduced it needs
`content_reader` (`00002_content.sql:97-99`).

## 5. Hosting

The site is Cloudflare Pages, direct upload, `_headers` for response headers
(007 research.md section 3, `apps/site/public/_headers`). Three placements
for the web client:

| Option | For | Against |
| --- | --- | --- |
| **A. Second Pages project `skillstreak-web`, custom domain `app.<domain>`** | Its own origin: its own OPFS, cache, `localStorage` and headers; the isolation headers never touch the site; one `_redirects` SPA fallback that cannot swallow site pages; same tooling (`wrangler pages deploy`) | One more Pages project and DNS record (owner) |
| B. Subpath of the site (`<domain>/app/`) | One project, one domain | The site's `_headers` would need COOP/COEP on `/app/*` only (possible), but the SPA fallback and the Vite build would have to be merged into Astro's `dist`; storage shared with the site's origin |
| C. Serve `dist/` from the Go API host | No Pages project | The API host is not decided (004 plan "Decisions needing an ADR" 2; 003 T005 open); a static asset path on a Go service is more code than a `_headers` file |

**Decision: A, Assumed** until the owner names the origin (user-owned
task). `_headers` and `_redirects` on a direct-upload Pages project are
Assumed to apply; 007's live check (T021) is still open on 2026-09-30, so no
live evidence exists yet for either.

**`require-corp` vs `credentialless`.** The owner named `require-corp`.
Under it every cross-origin subresource must carry CORP or be a CORS
request. The app's cross-origin traffic: the Go API (CORS `fetch`),
Supabase Auth (CORS `fetch`), PostHog ingestion (CORS `fetch`), the OAuth
provider (a navigation). Fonts, the wasm and the worker are same-origin.
Assumed compatible; `credentialless` (what Expo documents) is the fallback
and changes one line in `_headers` and the Vite server config.

## 6. Analytics on the web (posthog-js)

005 FR-016 names the React Native SDK; the web needs the browser SDK with the
same rules: distinct id = install id, no identify or alias, two events, EU
host, no autocapture, no page views, no replay, disabled when keyless
(mirrors `apps/mobile/src/analytics.ts:13-23`). posthog-js options for these
are Assumed by name (`bootstrap: { distinctID, isIdentifiedID: false }`,
`person_profiles: 'always'`, `autocapture: false`, `capture_pageview: false`,
`capture_pageleave: false`, `disable_session_recording: true`,
`disable_surveys: true`, `advanced_disable_flags: true`,
`api_host: 'https://eu.i.posthog.com'`); confirmed against the SDK's config
reference through ctx7 on 2026-09-30 (plan.md Claims: the flags option is
`advanced_disable_flags`; `request_batching: false` because the browser queue
is memory-only).

Two behaviours the mobile SDK has and the browser SDK may not: a persisted
offline queue and a way to drop it (005 FR-019, FR-028). If the browser SDK
lacks either, the module sets `request_batching: false`, so an event is sent
at capture time or lost, and the loss shows as a source disagreement in the
report (005 US3), never as a silent number.

## 7. Testing

- **Screens**: Vitest 5.0.2 + `@testing-library/react` under jsdom with
  `packages/app/test/fakes.ts` (`makePorts`) imported by relative path, so
  no change to `packages/app` (a 006 lane file today). Keyboard cases use
  `@testing-library/user-event`.
- **Ports**: the storage module against `node:sqlite` bound through the same
  five-method fake the mobile test uses (`apps/mobile/test/db.test.ts:6-31`),
  which proves the shared `store` module runs on any `SqlDb`; the sync engine
  against a mocked `fetch` (the mobile `sync.test.ts` cases move with the
  engine to `packages/store/test/`); auth and analytics against mocked SDKs.
- **e2e**: `@playwright/test` in Chromium against `vite preview` (headers
  set in `preview.headers`), with request logging for SC-003 and SC-006,
  `context.setOffline` for offline cases, `page.clock` for day changes, and
  `page.reload()` for kill-safety (SC-001). The Playwright flows mirror the
  Maestro flows' testids (`card`, `option-<L>`, `check`, `next`, `dot-<i>`,
  `track-<slug>`, `goal-<g>`, `confirm`, `avatar`, `profile-*`, `skin-*`,
  `door-*`, `work-*`) so a reader can compare the two clients' e2e.
- **API**: Go tests with testcontainers as 003–007 (`api/main_test.go`);
  the bundle handler tested on rows inserted by the test; parity (SC-004)
  through `bank.py check` against `ss-pg`, recorded in the task.

## 8. Sync engine placement

`apps/mobile/src/sync.ts:56-176` is the engine: `request` (headers, token,
refresh-once on 401, `account_gone` sign-out, 426 note), `run` (capture
points, the 005 install batch loop with 413 halving, the 003 learner batch
loop), `scheduleRetry` (5 s, 15 s, 60 s while foregrounded), statuses. Its
platform facts are exactly: `fetch`, `auth.accessToken/refresh/signOut`,
`VERSION` (`app.json`), `Platform.OS`, `AppState.currentState === 'active'`,
`captureDayDone`, `console.warn`, and the db functions. 011 plan.md
Conflicts 6 left it in mobile because lifting it "needs an HTTP port and a
platform/version port". The `createSync(deps)` factory in `packages/store`
is that: nine injected values, no port types added to `packages/app`.
Mobile's `sync.ts` becomes `export const { syncNow, … } = createSync({ … })`
with the same exports, so `apps/mobile/test/sync.test.ts` keeps its
expectations (its fetch mock and `node:sqlite` setup move with the engine's
tests; the mobile file keeps the adapter cases).

`db.ts` moves the same way: `packages/store/src/db.ts` is today's file with
the module-level `openDatabaseSync('skillstreak.db')` replaced by
`bind(db: SqlDb)`; `apps/mobile/src/db.ts` becomes three lines (import
`openDatabaseSync`, `bind`, `export * from 'store'`), so `jest.mock('expo-sqlite')`
in the mobile tests keeps working and no mobile import changes.

## 9. What the web must render

From `packages/app/src/index.ts` (2026-09-30): `useSessionFlow`,
`useOnboarding` (`MAX_TRACKS` 3), `useTracks`, `summary`/`nextSessionAt`/
`payoffTimeline`/`formatElapsed`, `useAppView`, `useSignIn`,
`useAfterSignIn`, `useKeepWhich`, `useAccount`, `useSkin`, `useCopy`,
`SkinContext`, `pickDayScreen`, `signInPromptDue`, `decideAfterSignIn`,
`tokens`, `COPY`. From 006 (when its T010 lands): `useDoors`,
`useWorkEmail`, `workEmailDue`, `decideDoor`.

Mobile screens and components, the reference for the DOM ones
(`apps/mobile/src/screens/*.tsx`, `components/*.tsx`, read 2026-09-30):
Session (header: dots + avatar; card: title, stem, code; input; one primary
button `check`/`submit`/`next`; `Reveal` after Check), Done + NothingDue,
Onboarding, Tracks, Profile (tracks, account, skin radio, privacy), SignIn,
KeepWhich, Account (+ 006 work-email row), WorkEmail (006); components
OptionsInput, OrderInput, TypedInput, RevealInput, Reveal, Button,
VerdictDots, Avatar, GoalChoice, Blocks.

Copy keys today: 95 in each skin file (`docs/design/copy/*.json`, counted
2026-09-30); 006 adds 18. 012 adds web-only keys (data-model.md "Copy keys").

## 10. The report and web installs

`api/report.go` prints three flag lines (`:298-301`) from `flagRows`; the
learner key comes from `InstallLinks` (`api/db/queries/report.sql:13-14`:
`id, learner_id, erased_at`). Adding `platform` to `install` and to that
query lets `runReport` count, over `r.Server.Cohort`, the keys that are
unlinked `web` installs, and the linked `web` installs, without touching
`measure` or `reconcile` (numbers unchanged, 005 FR-015 style). The golden
file `api/testdata/report-60.golden.txt` changes by the two lines; the
fixture `cohort-60.json` gains three installs.

## 11. Sizes measured

`apps/mobile/assets/content.json` on 2026-09-30: 6,391,407 bytes, 12 tracks,
4,417 cards. Compact JSON per track (sum of `json.dumps(card,
separators=(',',':'))` lengths): agentic-engineering 490,821;
ai-fundamentals 458,826; algorithms 468,813; aws-cloud 502,892;
data-intensive 533,532; go 468,943; kubernetes 507,165; linux 932,790;
nestjs 423,429; postgres 483,505; rust 530,968; system-design 569,993.
Three tracks at the mean is about 1.5 MB before compression. Gzip ratio
Assumed about 4:1 until measured.
