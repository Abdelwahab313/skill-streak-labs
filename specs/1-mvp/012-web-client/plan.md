# Implementation Plan: Web Client

**Branch**: `main` (no feature branches) | **Date**: 2026-09-30 | **Spec**: [spec.md](./spec.md)

**Status**: Approved 2026-09-30 (pre-approved chain of 2026-09-29)

**Input**: Feature specification from `specs/1-mvp/012-web-client/spec.md`;
findings in [research.md](./research.md); tables, cache, store handle,
router state and design data in [data-model.md](./data-model.md); the API
addition in [contracts/content-api.md](./contracts/content-api.md); the
bundle shapes in
[001 contracts/content-bundle.md](../001-daily-loop/contracts/content-bundle.md).

## Summary

A new workspace package `apps/web` renders the flows of `packages/app` with
DOM elements behind React Router 7, styled by CSS custom properties
generated from `docs/design/tokens.json`, and implements the six ports with
browser APIs: SQLite in OPFS through expo-sqlite's synchronous web bridge,
supabase-js with the OAuth redirect flows, `fetch` with the shared sync
engine, `visibilitychange`, `Intl`, and posthog-js. The learner record
(`db.ts`) and the sync engine leave `apps/mobile/src` for a new
`packages/store`, bound by each client to its database handle and platform
facts; mobile's two files become adapters with unchanged exports. The Go API
gains three things: per-track content routes that serve rows `bank.py
publish` now writes into `content.bundle`, CORS for the web origin with a
`web` platform value and its own minimum version, and two report lines that
flag web installs. The client caches track bundles by version in the Cache
API and runs the loop from them. Deploy is a second Cloudflare Pages project
with the isolation headers. No new ADR is needed (below).

## Technical Context

**Web** (`apps/web`, name `web`): Vite 8.3.1, `@vitejs/plugin-react` 6.1.1,
React and `react-dom` 19.2.3 (workspace pin), `react-router` 7.18.4,
TypeScript ~6.0.3 strict, `@supabase/supabase-js` 2.117.2, `posthog-js`
1.435.1, `expo-sqlite` 57.0.3 (already hoisted), `@fontsource/inter` and
`@fontsource/jetbrains-mono` 5.3.0. Dev: `vitest` 5.0.2, `jsdom` 30.1.1,
`@testing-library/react` 16.3.3, `@testing-library/dom` 10.4.2,
`@testing-library/user-event` 14.6.7, `@playwright/test` 1.63.0, `eslint`
10.11.0, `@eslint/js` 10.0.1, `typescript-eslint` 8.71.0, `wrangler`
4.143.1. Every version checked with `npm view` on 2026-09-30 (research.md
section 1). Node 22.22.3, pnpm 10.23.0.

**Store** (`packages/store`, name `store`): TypeScript, `core` and
`expo-sqlite` types; tests with Vitest under node using `node:sqlite`.

**API**: as 003–007 (Go 1.27, `net/http`, `pgx` v5, `sqlc`, goose,
testcontainers). One migration, one query file, one handler file, one
middleware, report edits.

**Bank tooling**: `scripts/bank.py`, `bank_db.py`, `bank_bundle.py` (Python
3.13, as 010), stdlib `unittest`.

**Testing**: Vitest + RTL (screens, ports), Vitest on node (store), Go tests
(API), Python unittest (bank), Playwright in Chromium against `vite preview`
(e2e), `bank.py check` plus `curl` (parity), `wrangler` + `curl` (live).

**Scale/Scope**: 1 new app (about 10 routes, 12 screens and components,
6 port modules, 1 content loader, 1 boot guard, 3 shims, 1 generated
stylesheet, about 20 test files, 7 e2e specs); 1 new package (2 moved
modules, 1 handle type, tests moved); 1 migration, 3 query changes, 1 handler
file, 1 middleware, 4 report edits, 1 fixture and golden change; 3 `bank.py`
changes; 2 design tables and 11 copy keys; 2 mobile files reduced to
adapters.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. The web calls `core` through `packages/app` and the store exactly as mobile does; nothing schedules elsewhere. |
| II. Thin Go API | Pass. The content routes read rows and set headers; the bundle is built by the existing Python producer at publish. CORS is one middleware. The report change is two counts. |
| III. Content is versioned data | Pass. Bundles are rows keyed by `bank_version`, produced by publish; the client caches by version. Nothing edits content. |
| IV. Minimal diffs | Pass with notes. `packages/store` is a move of two existing modules behind an injected handle, not a new abstraction; the alternative was a second copy of 900 lines. No state library, no CSS framework, no component kit (ADR-0012 forbids one), no service worker (spec Decision 4). Twelve runtime dependencies, each named to a port or the renderer. |
| V. Verified or assumed | Pass. Claims table below; research.md tags every finding. |

## Design

### `apps/web` layout

```text
apps/web/
├── package.json            name "web", version 1.0.0; scripts dev, build, preview, typecheck, lint, test, e2e, tokens, deploy
├── index.html              <html lang="en" data-skin="terminal">, <title>, favicon, <div id="root">, one module script
├── vite.config.ts          react plugin; resolve.extensions ['.web.ts','.web.js', …]; aliases expo, react-native → src/storage/shims; worker + wasm handling (T010); server.headers and preview.headers = COOP/COEP; base '/'
├── tsconfig.json           strict, lib ["ES2022","DOM","DOM.Iterable","WebWorker"], jsx react-jsx, paths none
├── eslint.config.js        no-restricted-imports: react-native, react-native-web, @react-native*, expo; expo-sqlite allowed only under src/storage/** (overrides block)
├── vitest.config.ts        environment jsdom; setupFiles test/setup.ts (posthog-js mock that throws on unknown events, matchMedia stub)
├── playwright.config.ts    (D) chromium; webServer `vite preview --port 4173`; baseURL; headers come from preview.headers
├── .env.example            VITE_API_URL, VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_POSTHOG_KEY, VITE_SITE_URL
├── public/
│   ├── favicon.svg         the site's mark (apps/site/public/favicon.svg, copied)
│   ├── _headers            (D) COOP, COEP, CSP, nosniff, referrer, permissions (spec FR-023)
│   └── _redirects          (D) /* /index.html 200
├── src/
│   ├── main.tsx            boot(): guard → store → content → ports; then createRoot(<App boot={…} />)
│   ├── boot/               (B)
│   │   ├── guard.ts        crossOriginIsolated, SharedArrayBuffer, OPFS checks → GuardResult
│   │   ├── boot.ts         the sequence above; returns BootResult { ports, bundle, content, version }
│   │   └── types.ts        BootResult, ContentState (the C ↔ B contract)
│   ├── storage/            (B) db.ts (bind + openDb), sqlite.ts (the spike's handle), shims/{expo,react-native}.ts, worker entry
│   ├── content/            (B) manifest.ts (fetch + ETag), cache.ts (Cache API), load.ts (data-model "Boot algorithm"), merge.ts
│   ├── ports/              (B) auth.ts (supabase-js), network.ts (createSync + online), lifecycle.ts, clock.ts, analytics.ts (posthog-js), index.ts (Ports)
│   ├── styles/             (B) tokens.css (generated), fonts.css (fontsource imports), base.css (reset, focus ring, type roles as classes, canvas)
│   ├── app/                (C) router.tsx (FR-002 routes, guards, redirects), App.tsx (SkinContext, notices), Layout.tsx (header: dots + avatar)
│   ├── components/         (C) Blocks, Button, OptionsInput, OrderInput, TypedInput, RevealInput, Reveal, VerdictDots, Avatar, GoalChoice, Notice, DoorCard (006)
│   └── screens/            (C) Session, Done, NothingDue, Onboarding, Profile, Tracks, SignIn, AuthCallback, KeepWhich, Account, WorkEmail (006), Guard, ContentNotice
├── test/                   (B: ports/**, content/**, storage/**; C: screens/**, components/**) + setup.ts, nodeSqlite.ts (re-export from store's test helper)
└── e2e/                    (D) onboarding-session.spec.ts, kill-safety.spec.ts, offline-sync.spec.ts, content-version.spec.ts, keyboard-urls.spec.ts, restore-skin.spec.ts, screenshots.spec.ts, helpers/{api,clock,db}.ts
```

### `packages/store` layout

```text
packages/store/
├── package.json            name "store", main src/index.ts; deps core workspace:*; peer expo-sqlite (types only); dev vitest, typescript, @types/node
├── tsconfig.json           strict, lib ES2022 (no DOM)
├── src/
│   ├── sqlite.ts           SqlDb, SqlParam, bind(db)
│   ├── db.ts               apps/mobile/src/db.ts as of 2026-09-30 with line 103 replaced by the bound handle
│   ├── sync.ts             createSync(deps), ApiError, SyncDeps, SyncStatus, Me (from apps/mobile/src/sync.ts:21-220)
│   └── index.ts            export * from db, sync, sqlite
└── test/
    ├── nodeSqlite.ts       the five-method fake over node:sqlite (from apps/mobile/test/db.test.ts:6-31), exported as openNodeDb()
    ├── db.test.ts          apps/mobile/test/db.test.ts and migrations.test.ts cases, on the fake, no jest.mock
    └── sync.test.ts        apps/mobile/test/sync.test.ts engine cases with a fetch mock injected through deps
```

Mobile after the move: `apps/mobile/src/db.ts` = `import { openDatabaseSync }
from 'expo-sqlite'; import { bind } from 'store'; bind(openDatabaseSync('skillstreak.db'));
export * from 'store';` (the `export *` re-exports `createSync` too, harmless).
`apps/mobile/src/sync.ts` = the `createSync({ fetch, apiUrl:
process.env.EXPO_PUBLIC_API_URL ?? '', auth, version: app.expo.version,
platform: Platform.OS, isForeground: () => AppState.currentState ===
'active', captureDayDone, warn: console.warn })` call, `onReachable`
(unchanged, expo-network), and `export const { syncNow, getSyncStatus,
stopSync, noteTimeZone, putMe, restore, deleteData, deleteAccount } = engine;
export { ApiError, type Me, type SyncStatus } from 'store'`. Mobile tests:
`db.test.ts` and `migrations.test.ts` keep running against the shim (their
`jest.mock('expo-sqlite')` still intercepts the shim's import); their cases
are also copied into `packages/store/test/` so the store is tested where it
lives; `sync.test.ts` keeps its adapter cases and the engine cases move.
One condition: the move lands in one commit when `git status` shows no
uncommitted change under `apps/mobile/src/` (the 006 lane edits `Done.tsx`,
`Account.tsx`, `App.tsx`, not `db.ts` or `sync.ts`; 006 data-model.md: "no
device migration").

Metro resolves `packages/store/src` through the workspace link exactly as
`core` and `app` (verified by use, 011 plan.md Claims); `store` needs no
Metro config.

### Storage on the web (spec FR-012; research.md section 2)

`src/storage/sqlite.ts` exports `openSqlite(name): Promise<SqlDb>`, the one
place the engine choice lives. Path 1 (default): expo-sqlite's
`openDatabaseAsync(name)` (the open is awaited so the worker and the wasm are
ready before the first synchronous call, which would otherwise spin on the
bridge until its timeout; every call after the open is the synchronous
five-method handle) through the Vite setup in `vite.config.ts`:
`resolve.extensions` with `.web.js`/`.web.ts` first; aliases `react-native` →
`src/storage/shims/react-native.ts` (`Platform = { OS: 'web' }`), `expo`
(exact) → `shims/expo.ts` (`NativeModule` with a small emitter,
`registerWebModule` instantiates, `requireNativeModule` throws), `expo-asset`
→ `shims/expo-asset.ts` (hooks.js imports it), `expo-sqlite-web` → the
package's `web/` directory (its `exports` map exposes no `./web/*`); and a
plugin `expo-sqlite-web` that (a) resolves the worker's `.wasm` import to
`?url`, (b) replaces `./ExpoSQLite` (a `require()`-based picker) and
`./SQLiteDevToolsClient` (`require('expo/devtools')`) imported from
`expo-sqlite/build/` with shims, and (c) gives `web/wa-sqlite/wa-sqlite.js`,
whose tail is `module.exports = Module` with no ESM export, an
`export default Module` (matched on the id without its `?v=` query), and (d)
marks `web/worker.ts` as having side effects (the package declares
`sideEffects` for one file only, so a production build would tree-shake the
worker to an empty file), and (e) patches `web/WorkerChannel.ts`'s
`sendWorkerResult`, which writes a sync result's byte length with
`Uint8Array.set(new Uint32Array([length]))` and so stores only
`length % 256`: every synchronous result over 255 bytes arrived truncated
and failed `JSON.parse`; the patch writes the 4-byte length (and fails the
build if the upstream line changes). The plugin is also the worker's plugin
(`worker: { format: 'es', plugins: () => [expoSqlite] }`). `shims/SQLiteModule.ts` is the original module with
`getWorker` = `new Worker(new URL('../sqlite.worker.ts', import.meta.url),
{ type: 'module' })`; `src/storage/sqlite.worker.ts` = `import
'expo-sqlite-web/worker'`. `define: { __DEV__: 'false' }` for
`WorkerChannel.ts`; `optimizeDeps.exclude: ['expo-sqlite', 'expo-sqlite-web']`
so the plugin sees the files in dev (a pre-bundled worker hides the wasm
import from it). Path 1 landed (T010, 2026-09-30). Path 2
(fallback, same `SqlDb`): `wa-sqlite@1.0.0` in a worker with our bridge
(about 200 lines modelled on `WorkerChannel.ts`). T010 decides within one day
and records the path in Claims. Whichever lands, the guard runs first:

```ts
// src/boot/guard.ts
if (!crossOriginIsolated) return 'headers';
if (typeof SharedArrayBuffer === 'undefined') return 'browser';
if (!navigator.storage?.getDirectory) return 'browser';
// second tab: openSqlite throws on the access-handle pool → 'otherTab'
```

Then `bind(openSqlite('skillstreak.db')); openDb();` and
`navigator.storage.persist?.()` (result ignored). The web storage port is
`export * from 'store'` plus `satisfies StoragePort`.

### Content loader (spec FR-011; data-model.md "Boot algorithm")

`src/content/load.ts` returns `{ state, bundle }` where `state` is
`'ready' | 'loading' | 'offline_first_visit' | 'error'` and `pending:
string[]` (tracks without a cached bundle). It runs once at boot and again
on `onForeground`/`online` when `pending` is non-empty or the manifest
`ETag` changed; a changed version is applied at the next boot only (spec
US2 AS3), so `bundle` is stable for the life of the page. `merge.ts` builds
the `Bundle` (`tracks` = manifest slugs, `cards` = concat). Requests carry
`X-App-Version`/`X-Platform` for the version check and no token.

### Ports (spec FR-014 to FR-019)

| Port | Web module | Implementation |
| --- | --- | --- |
| `StoragePort` | `src/storage/db.ts` | the store, bound to `openSqlite` |
| `AuthPort` | `src/ports/auth.ts` | `createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } })`; `methods = ['google','apple','email']`; `signInWithGoogle/Apple` = `setKv('oauth_return', route); signInWithOAuth({ provider, options: { redirectTo: origin + '/auth/callback' } })` and returns a never-resolving promise (the page navigates away); `sendEmailCode`, `verifyEmailCode`, `signOut`, `accessToken`, `refresh`, `currentEmail`, `onAuthChange` as mobile |
| `NetworkPort` | `src/ports/network.ts` | `createSync({ fetch: window.fetch.bind(window), apiUrl: VITE_API_URL, auth, version: APP_VERSION, platform: 'web', isForeground: () => document.visibilityState === 'visible', captureDayDone, warn: console.warn })` + `onReachable = (l) => { addEventListener('online', l); return () => removeEventListener('online', l) }` |
| `LifecyclePort` | `src/ports/lifecycle.ts` | `visibilitychange` (to visible) and `focus`, debounced 500 ms |
| `ClockPort` | `src/ports/clock.ts` | as `apps/mobile/src/clock.ts` |
| `AnalyticsPort` | `src/ports/analytics.ts` | posthog-js with the research.md section 6 options; `captureDayDone`, `captureInstallLinked`, `flushAnalytics`, `dropQueuedEvents`; disabled when `VITE_POSTHOG_KEY` is unset |
| `log` | `src/ports/index.ts` | `(name, value) => { console.log(name, value); performance.mark(name) }` |

### Router and screens (spec FR-002, FR-003; data-model.md "Router state")

`src/app/router.tsx`: `createBrowserRouter` with the FR-002 routes, a root
`Layout` (header with `VerdictDots` on `/` during a session and `Avatar`
everywhere) and route guards as `loader`s that `redirect()` when the
precondition fails (`redirect` needs the store and content, which the
router gets from `BootResult` through a module-level setter set once in
`App`). `useNavigate` replaces the mobile `setScreen`; `from` is a search
param. `/auth/callback` is a route component that awaits the session,
calls `useAfterSignIn().run()`, then `workEmailDue(storage)`, then navigates
to `kv.oauth_return ?? '/'` (`replace: true`).

| Mobile screen / component | Web element | Notes |
| --- | --- | --- |
| `Session` | `<main>` with `<h1 class="visually-hidden">` (the card title when present), `<article data-testid="card">`, the input, one `<button>` primary (`check`/`submit`/`next`), `<section aria-live="polite" tabIndex={-1}>` for `Reveal` | `window` `keydown` → `flow.onKey(e.key)` unless the target is a text field and the key is not `Enter`; focus moves to the verdict section on Check |
| `OptionsInput` | `<div role="radiogroup">` of `<button role="radio" aria-checked data-testid="option-A">` with the FR-011 states as `data-state="idle\|selected\|correct\|wrong\|dimmed"` | keycap `1`–`4` rendered as a `<kbd>` on viewports ≥ 600 px |
| `OrderInput` | `<ol data-testid="placed">` of placed steps with rank numbers; `<div role="group">` of step `<button data-testid="step-A">`; `<button data-testid="undo">` | `Backspace` outside a field = undo |
| `TypedInput` | `<form onSubmit={check}>` with `<input data-testid="typed">` | `Enter` in the field submits the form; `autocomplete="off" spellcheck="false" autocapitalize="off"` |
| `RevealInput` | `<button data-testid="reveal">`, then `pass`/`fail` buttons | |
| `Reveal` | `<section>` with `<h2>` per section (`section.why`, …), diff lines as `<pre>` with `<ins>`/`<del>`, `overrule` button | |
| `Blocks` | `<p>`, `<code>` spans, `<pre><code>` for fenced blocks with horizontal overflow, `<ul>` | |
| `Button` | `<button class="ring" data-primary data-disabled>` | ring, accent when primary, `--font-label` |
| `VerdictDots` | `<ol aria-label="progress">` of `<li data-testid="dot-0" data-state>` | |
| `Avatar` | `<button data-testid="avatar">` linking to `/profile` | |
| `Done`, `NothingDue` | `<main>` with the seal (`<p aria-live="off">` typed on by `payoffTimeline`; instant under reduced motion), summary, `done.today`, `done.next`, then `DoorCard` (006) | the payoff uses `requestAnimationFrame` and `tokens.motion` numbers only |
| `Onboarding` | two steps by `?step`; tracks as `<button role="checkbox" data-testid="track-<slug>">`; `GoalChoice` as radiogroups; `continue`/`confirm` buttons; `onboarding.haveAccount` link → `/sign-in?from=/` | back button = `back` event |
| `Profile` | rows as `<a>`/`<button>` (`profile-tracks`, `profile-account`), skin `radiogroup` (`skin-terminal`, `skin-plain`), privacy `<a target="_blank" rel="noopener">` | `data-skin` on `<html>` follows `useSkin` |
| `Tracks` | list with goal radiogroups, remove, add | `content.pending` under a track without a cached bundle |
| `SignIn`, `AuthCallback` | method buttons, email form, code form; callback shows `signin.callback` | |
| `KeepWhich`, `Account`, `WorkEmail` (006) | as mobile, with `account-work` row | |
| `Guard`, `ContentNotice` | one `<p>` sentence, optional retry button | |
| `UpdateNotice` | `<p role="status">` in amber at the bottom with `action.reload` | |

Testids equal the mobile `testID`s so the Playwright specs read like the
Maestro flows.

### CSS (spec FR-005, FR-006)

`scripts/design-tokens-to-css.mjs` (node, no dependencies) reads
`docs/design/tokens.json`, validates it structurally, and writes
`apps/web/src/styles/tokens.css` per data-model.md "tokens.css mapping".
`pnpm --filter web tokens` runs it; `test/styles/tokens.test.ts` regenerates
into memory and asserts equality with the committed file, and
`test/styles/literals.test.ts` walks `apps/web/src/**/*.{ts,tsx,css}` except
`tokens.css` for `#[0-9a-fA-F]{3,8}\b`, `rgba?\(`, `font-size:\s*\d` and
`fontSize`. `base.css` defines the type roles as classes (`.t-body`,
`.t-verdict`, …) from the variables, the ring (`border: var(--ring-width)
solid var(--color-hairline)`), `:focus-visible { outline: var(--ring-width)
solid var(--color-accent-ring); outline-offset: 2px }`, `button { all:
unset; … }` base, and `transition` only where motion.md rule 2 allows (none
on the answer path). Fonts: `fonts.css` imports
`@fontsource/inter/{400,600}.css` and `@fontsource/jetbrains-mono/{400,600}.css`.

### API (spec FR-009, FR-010, FR-017, FR-020; contracts/content-api.md)

```text
api/
├── db/migrations/00005_web_client.sql   content.bundle; install.platform; learner.platform check; DELETE grant
├── db/queries/content.sql               BundleManifest :many (track, bank_version, sha256, bytes, card_count); TrackBundle :one; BundleVersions :many
├── db/queries/{instrumentation,learner,report}.sql   platform params; InstallLinks + platform
├── content.go                           getManifest, getTrackBundle, gzip writer, ETag/304, 410/404/503
├── cors.go                              withCORS(next, origin) middleware; OPTIONS preflight
├── auth.go                              versionOK per platform (MIN_WEB_VERSION)
├── handlers.go                          routes(): content routes, CORS wrap; platform passed to Link/Ensure
├── install.go                           platform to EnsureInstall
├── report.go, metrics.go                web flags
├── main.go                              WebOrigin, MinWebVersion config
└── *_test.go                            content_test.go, cors_test.go; report/metrics/install/sync tests extended
```

Routes are registered outside `authed` and outside `versionOK` (content is
public and version-free); the CORS middleware wraps the whole mux for
`/v1/` paths when `WEB_ORIGIN` is set.

### Bank tooling (spec FR-010)

`scripts/bank_bundle.py`: `track_bodies(bundle) -> list[(slug, body_text,
sha256, bytes, card_count)]` splitting `bundle["cards"]` by `track`.
`scripts/bank_db.py`: `write_bundles(conn, rows, bank_version)` (DELETE all,
INSERT rows) and `read_bundles(conn)`. `scripts/bank.py`: `publish` calls
`write_bundles` inside its transaction after `build_bundle`; new `bundle
--draft`; `check` gains the three assertions. Tests in
`scripts/tests/test_bundle.py` (bodies split and concat equals `cards`) and
`test_publish.py` (rows written in the publish transaction, rolled back on
failure).

### Deploy (spec FR-023; research.md section 5)

Cloudflare Pages project `skillstreak-web`, direct upload:
`pnpm --filter web build` with the production `VITE_*` values in the shell,
then `pnpm --filter web deploy` (`wrangler pages deploy dist --project-name
skillstreak-web`). `_headers` is emitted into `dist/` by the build (`pages-headers` plugin, CSP `connect-src` from the build's `VITE_*` origins); `public/_redirects` ships as is.
Custom domain `app.<domain>` attached in the dashboard (owner). Until then
the `*.pages.dev` URL serves the same files over HTTPS, and `WEB_ORIGIN` on
the API may point at it for the first live check.

### Local development

```sh
# API (003 quickstart) with the 012 variables
export WEB_ORIGIN=http://localhost:5173 MIN_WEB_VERSION=1.0.0
go -C api run . migrate && go -C api run . serve
# bank rows on the draft (010 setup; ss-pg holds the imported bank)
.venv/bin/python scripts/bank.py bundle --draft
# web
cp apps/web/.env.example apps/web/.env.local   # VITE_API_URL=http://localhost:8080 …
pnpm --filter web dev                            # http://localhost:5173 with COOP/COEP from vite.config.ts
pnpm --filter web build && pnpm --filter web preview   # http://localhost:4173 for e2e
```

The Supabase dev project (003 T001) is needed only for sign-in; every other
flow runs with `VITE_SUPABASE_*` pointing at a placeholder (`auth.ts` reports
signed out when unconfigured, as mobile's `configured()` does).

### Streak and web wording (US7, FR-025 to FR-027)

- `Done.tsx` gets `Uptime` over 004's `useStreak({ ports, today: localDay })`,
  the same parts and tick timing as mobile's (`TICK_DELAY_MS` 750, flash for
  `tokens.motion.transitionRange[1]`); the flash is the `.uptime-days.flash`
  colour transition. Reduced motion shows the final number.
- `Profile.tsx` gets `StreakBlock` over `readStreak(ports.storage,
  localDay(ports.clock.now(), ports.clock.timeZone()))`: the streak line and an
  `<ol class="week">` of 7 `<li data-cell>` cells, each with a
  `role="img"` span named by its `streak.cell.<state>` label. The cells are not
  focusable, so the tab order is unchanged.
- Nothing-due days reach the server through the shared engine's
  `empty_days` on `/v1/install/sync`, as on mobile; there is no reminder row
  and no push registration (the engine sends `push` only for ios and android).
- Web-only copy keys `signin.subWeb`, `keep.subWeb`, `keep.browser`,
  `account.unsyncedWeb`, `account.deleteWarnWeb`, `account.errDeleteWeb` in
  both skins; Account maps the shared flow's `account.errDelete` to
  `account.errDeleteWeb`.

## Verification

| Area | How | Covers |
| --- | --- | --- |
| Import fence | `pnpm --filter web lint`: a scratch `import 'react-native-web'` in `src/screens/` fails; `import 'expo-sqlite'` fails outside `src/storage/`; both removed | FR-001 |
| Tokens | `test/styles/tokens.test.ts` (regeneration equality), `test/styles/literals.test.ts` (no literals) | FR-005, SC-007 |
| Store | `packages/store/test/db.test.ts`, `sync.test.ts` on node; `pnpm --filter mobile test -- db migrations sync` unchanged in outcome | FR-012, FR-016 |
| Storage engine | T010 spike: open, migrate, `answer`, reload, read back in Chromium; second tab; recorded in Claims | FR-012, edge cases |
| Ports | `apps/web/test/ports/*.test.ts`: auth (supabase mock: methods, redirectTo, `oauth_return`), network (`createSync` deps and `online`), lifecycle (visibility + focus debounce), analytics (two events only; unknown event throws), content loader (manifest/410/offline/pending with mocked `fetch` and a Cache fake) | FR-011, FR-014–FR-019 |
| Screens | `apps/web/test/screens/*.test.tsx` with `makePorts` fakes: every acceptance scenario that needs no browser; keyboard cases with `user-event`; semantics test (one `main`, one `h1`, every action a button or link, radiogroup roles) per screen | FR-002–FR-004, FR-021, US1, US3, US4, US6 |
| Report | `api/report_test.go` on the extended fixture; golden diff is the two lines | FR-020, SC-009 |
| API | `api/content_test.go` (manifest, ETag/304, track 200 gzip, 404, 410, 503), `cors_test.go` (preflight, exact origin, no header for others), `install_test.go`/`sync_test.go` (platform stored, `web` accepted, `MIN_WEB_VERSION` 426) | FR-009, FR-013, FR-017, FR-020 |
| Bank | `scripts/tests/test_bundle.py`, `test_publish.py`; `bank.py bundle --draft` then `bank.py check` on `ss-pg` | FR-010, SC-004 |
| Parity | `curl` every track from the local API, concatenate, compare with `content.json` `cards` (Python one-liner), 4,417 | SC-004, US2 AS6 |
| e2e | Playwright specs (layout above): keyboard-only + URLs + back (SC-005), 20 reloads (SC-001), `verdict_ms` medians online/offline (SC-002), offline loop + sync ≤ 60 s + request log + sizes (SC-003, SC-006), version change + 410 + 426 (US2 AS3, AS4; FR-017), restore of the 003 fixture + skin (SC-010, US4 AS3), screenshots 360/1280 both skins + no-AI-look walk + no horizontal scroll (SC-008, US4 AS6), door timing (SC-012) | as listed |
| Live | `curl -sI https://app.<domain>/` shows the six headers; `/profile` deep link answers 200 (SPA fallback); one real session on the deployed app | FR-023, deploy |
| Sign-in live | email code, Google, Apple on the dev project | SC-011 (pending-user) |

## Ownership (sketch for tasks.md)

| Set | Files | Depends on |
| --- | --- | --- |
| **A. API and bank** | `api/**`, `scripts/bank*.py`, `scripts/tests/**`, `specs/1-mvp/003-api-sync/{contracts/api.md,data-model.md}` (amendment lines) | none |
| **B. Web infrastructure** | `apps/web/**` except `src/app/**`, `src/screens/**`, `src/components/**`, `test/screens/**`, `test/components/**`, `e2e/**`, `playwright.config.ts`, `public/_headers`, `public/_redirects`; `packages/store/**`; `apps/mobile/src/{db,sync}.ts`; `apps/mobile/test/{db,migrations,sync}.test.ts`; `scripts/design-tokens-to-css.mjs`; `docs/design/states.md` (two tables), `docs/design/copy/*.json` (web keys); `pnpm-lock.yaml`; root `package.json` (nothing expected) | none; the store move waits for a clean `apps/mobile/src` |
| **C. Screens** | `apps/web/src/app/**`, `src/screens/**`, `src/components/**`, `test/screens/**`, `test/components/**` | B's scaffold, `boot/types.ts`, `styles/`; 006 T010 for the 006 screens |
| **D. e2e and deploy** | `apps/web/e2e/**`, `apps/web/playwright.config.ts`, `apps/web/public/{_headers,_redirects}`, measurement rows in tasks.md, Claims rows here | B and C; A for the content and platform routes |

B writes `package.json` scripts and dev dependencies once (T004), including
Playwright's, so D never edits it.

## Project Structure

```text
specs/1-mvp/012-web-client/
├── spec.md
├── research.md
├── data-model.md
├── plan.md
├── contracts/content-api.md
└── tasks.md                       # next

apps/web/**                        # new (layout above)
packages/store/**                  # new: db.ts and sync.ts moved from apps/mobile/src
apps/mobile/src/{db,sync}.ts       # adapters, exports unchanged
apps/mobile/test/{db,migrations,sync}.test.ts   # cases shared with packages/store/test
scripts/design-tokens-to-css.mjs   # new
scripts/{bank,bank_db,bank_bundle}.py, scripts/tests/{test_bundle,test_publish}.py   # bundle rows
api/db/migrations/00005_web_client.sql, api/db/queries/content.sql, api/{content,cors}.go, api/*_test.go, api/testdata/{cohort-60.json,report-60.golden.txt}
docs/design/states.md, docs/design/copy/{terminal,plain}.json   # two tables, 11 keys
specs/1-mvp/001-daily-loop/contracts/content-bundle.md          # done (commit 34ff397)
specs/1-mvp/003-api-sync/contracts/api.md, data-model.md        # `web` platform, content routes (A)
```

## Conflicts found

Beyond spec.md "Conflicts with earlier docs and code":

1. **`packages/app/src/ports.ts:51` comment** says the web storage is
   "browser storage". Final: OPFS SQLite is browser storage; no edit.
2. **`expo-sqlite`'s `peerDependencies`** name `expo` and `react-native`;
   `apps/web` installs neither. pnpm prints a peer warning for `web`; the
   hoisted install already has both at the root. Accepted; recorded here.
3. **`apps/mobile/test/db.test.ts` mocks `expo-sqlite` by module name.** The
   shim keeps importing it, so the mock still applies; the same cases run in
   `packages/store/test` without a mock. Two runs of one suite is the price
   of not changing the mobile test.
4. **005 contracts "no 401" section** says the 426 check is one wrapper for
   both route groups. Final: the wrapper reads the platform to choose the
   variable; the section is amended by the API task.
5. **006's `useDoors` takes `Pick<Ports,'auth'>` for the prefill**; the web
   auth port's `currentEmail` resolves from supabase-js's session, so the
   prefill works after the redirect return. No conflict, noted for lane C.
6. **The 007 site and the web client share a favicon file** by copy, not by
   import (two packages, two `public/`). Accepted.

## Decisions needing an ADR

None. Checked against the ADR bar (hard to reverse, viable alternatives):

- Storage engine on the web: reversible before any web install exists (the
  schema is the store's, the engine is one file); the owner decided it.
- Bundle rows written at publish: reversible (drop the table, port the
  builder); ADR-0013 already fixed "one publish".
- Hosting on a subdomain: reversible; user-owned.
- Session in origin storage: the only option for a static app without a
  server; recorded as a conflict.
- Sync engine in `packages/store`: reversible by copying back; 011 left it
  to 012 explicitly.

## Claims

| Claim | Status |
| --- | --- |
| Pinned versions in Technical Context | Verified: `npm view <pkg> version` / `peerDependencies` / `engines`, 2026-09-30 (research.md section 1) |
| React Router 8.4.0 needs `react >=19.2.7`; 7.18.4 needs `>=18` | Verified: `npm view react-router@8.4.0 peerDependencies`, `npm view react-router@7 peerDependencies`, 2026-09-30 |
| expo-sqlite 57.0.3's web module: sync bridge on `SharedArrayBuffer`, worker from a page-relative URL, wasm as a Metro asset, imports from `expo` and `react-native` | Verified: file lines in spec.md Claims, 2026-09-30 |
| Expo docs: web alpha, COOP/COEP, Metro wasm asset, `openDatabaseAsync` recommended, sync API supported on web | Verified: ctx7 `/websites/expo_dev`, `/expo/expo`, 2026-09-30 |
| `db.ts` uses five database methods and opens at module load; `sync.ts`'s platform reads are the eight named in research.md section 8 | Verified: `apps/mobile/src/db.ts:103,106-111`; `sync.ts:2-4,31,57-63,90`, 2026-09-30 |
| The mobile `db.test.ts` fake implements exactly those five methods over `node:sqlite` | Verified: `apps/mobile/test/db.test.ts:6-31`, 2026-09-30 |
| `bank.py publish` builds the bundle inside the transaction (step 8) and `check` compares with `content.json` | Verified: `scripts/bank.py:546,608-622`, 2026-09-30 |
| `content.change_set` has `seq` and `id`; the schema's default privileges give `content_reader` SELECT on new tables | Verified: `api/db/migrations/00002_content.sql:7-15,97-99`, 2026-09-30 |
| The API stores `platform` only for `ios`/`android` and `learner.platform` has that check; `install` has no platform | Verified: `api/handlers.go:333-334`; `00001_init.sql:7,11-16`, 2026-09-30 |
| The API has no CORS code | Verified: `grep -F Access-Control api/*.go` empty, 2026-09-30 |
| `report.go` flags block and `InstallLinks` shape | Verified: `api/report.go:101-116,298-301`; `api/db/queries/report.sql:13-14`, 2026-09-30 |
| Supabase web OAuth calls and the redirect allow list | Verified: ctx7 `/supabase/supabase`, 2026-09-30 |
| The site's `_headers` and Pages direct upload | Verified: `apps/site/public/_headers`, `apps/site/package.json:11`, 2026-09-30 |
| Per-track sizes and the 6.39 MB asset without `bank_version` | Verified: Python over `apps/mobile/assets/content.json`, 2026-09-30 |
| Metro resolves a new `packages/*` package through the workspace link with no config | Verified by use for `core` and `app` (011 T023 on the AVD); for `store` verified 2026-09-30 by `expo export --platform android` (bundle contains the store); and on the AVD dev build 2026-09-30 (Metro `--clear` after `3d67903`; 12 cards answered per day in `fake-door.yaml` run `2026-09-30_132845`) |
| Vite bundles expo-sqlite's web module with the shims and worker/wasm handling | Verified 2026-09-30 (T010), Path 1, in `vite dev` and in a `vite build` + `vite preview` run in headless Chromium 153: open 16–77 ms, a row survives two reloads, 50 `getFirstSync` round trips median 0.25–0.44 ms (p90 ≤ 0.62 ms); built worker 95,207 B, wasm 621,492 B (304,273 B `gzip -c`) |
| `require-corp` works with every cross-origin request | Same-origin part verified 2026-09-30 (T010: `crossOriginIsolated` true, worker and wasm load under `require-corp` in dev and preview). API requests verified 2026-09-30: the 13 e2e specs fetch manifest, bundles, `/v1/sync` and `/v1/install/sync` from `http://localhost:8090` under `require-corp` on `vite preview` (:4173). Supabase requests Assumed until T045; fallback `credentialless` |
| Supported browsers: Chromium ≥ 108, Firefox ≥ 111, Safari ≥ 17 | Assumed; T046 (user-owned manual runs) |
| Cloudflare Pages applies `_headers` and `_redirects` to a direct-upload project | Assumed; T044 |
| supabase-js browser defaults | Verified: auth-js 2.117.2 `DEFAULT_OPTIONS` are `autoRefreshToken: true`, `persistSession: true`, `detectSessionInUrl: true`, `flowType: 'implicit'` (`node_modules/@supabase/auth-js/dist/module/GoTrueClient.js:17-21`); supabase-js 2.117.2 passes `auth` options through unchanged (`grep flowType dist/*.mjs` empty). The default flow is implicit, not PKCE, so T012 pins `flowType: 'pkce'` explicitly; 2026-09-30 |
| posthog-js option names and offline queue behaviour | Verified: ctx7 `/posthog/posthog-js` (`packages/types/src/posthog-config.ts`, `packages/browser/src/posthog-core.ts`, `request-queue.ts`), 2026-09-30. Names: `api_host`, `person_profiles: 'always'`, `autocapture: false`, `capture_pageview: false` (default `'history_change'`), `capture_pageleave: false`, `disable_session_recording: true`, `disable_surveys: true`, `advanced_disable_flags: true` (not `advanced_disable_feature_flags`; the deprecated alias is `advanced_disable_decide`), `bootstrap: { distinctID, isIdentifiedID }`, `request_batching`. Queue: the request queue and retry queue are in memory; on `pagehide` they drain through `sendBeacon` and a failed send is logged and lost; nothing persists an unsent event across a reload and no API drops the queue. Final: `request_batching: false` (an event is sent at capture or lost; the loss shows as a source disagreement, 005 US3) and `dropQueuedEvents` is a no-op that the test pins to that option. The names are also enforced at compile time against the installed 1.435.1: `POSTHOG_OPTIONS … satisfies Partial<PostHogConfig>` (an unknown key fails `tsc`, checked 2026-09-30) |
| Gzip on track bodies: 3.40:1 (linux 935,287 B → 274,918 B, go 470,739 B → 138,442 B; Go `compress/gzip` default level); SC-006 budgets | Ratio measured 2026-09-30 at T023 (`curl`) and again at T040 in Chromium (go 138,924 B, linux 275,870 B transferred). Budgets measured 2026-09-30 (T040): shell 279,256 B gzipped (≤ 300 KB, met after posthog-js became a lazy import; it was 374,630 B with the SDK in the first chunk); wasm 304,773 B gzipped (**over the 300 KB budget by 4,773 B**; expo-sqlite's `wa-sqlite.wasm`, not ours to shrink); two-track onboarding ≈ 1.1 MB total (≤ 2 MB, met) |
| SQLite wasm size against SC-006's "300 KB gzipped" wasm budget | Verified 2026-09-30 on `dist/assets/wa-sqlite-DxMlPwpu.wasm` (expo-sqlite 57.0.3) with Node zlib: raw 621,492 B; gzip -9 304,704 B (297.6 KiB, so the budget is met if KB means 1,024 B and missed by 4,704 B if it means 1,000 B); brotli quality 11 261,486 B (255.4 KiB). The budget is stated for gzip, so it stays as written; the unit and whether to budget the brotli transfer are the owner's call |
| expo-sqlite 57.0.3's sync bridge carries results of any size up to its 1 MiB buffer | Verified 2026-09-30 after the patch above: without it the golden path (onboarding go + linux) failed at the first `getSession` with `Unterminated string in JSON at position 37`; with it the 12-card session renders and answers in Chromium. The 1 MiB result buffer is a hard cap per call (the largest call, `getCardStates` over three tracks, is about 1,100 rows × ~150 B, Assumed ~170 KB) |
| The OPFS pool refuses a second tab cleanly | Verified 2026-09-30 (T010, Chromium 153): the second tab's open rejects with `NoModificationAllowedError: … Access Handles cannot be created if there is another open Access Handle …`, which `openSqlite` maps to `OtherTabError`; the first tab keeps working and reopens after the second closes |
| `verdict_ms` median under 100 ms through the worker bridge | Verified 2026-09-30 (T039, Chromium 153, `vite preview`, local API): 20 answers online median 6 ms (5–8), 20 offline with the API blocked median 7 ms (5–8) |
| The 006 flows exist before lane C's T034 | Verified: 006 T010 ticked in `specs/1-mvp/006-payer-signals/tasks.md:201` before T034 landed; `test/screens/door.test.tsx` renders `useDoors`, 2026-09-30 |
| The dev Supabase project exists before T045 | Assumed; 003 T001 open on 2026-09-30 |

## Complexity Tracking

No constitution violations.
