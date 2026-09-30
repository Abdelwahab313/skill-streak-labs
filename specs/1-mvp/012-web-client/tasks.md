# Tasks: Web Client

**Input**: `specs/1-mvp/012-web-client/` — [spec.md](./spec.md),
[plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md),
[contracts/content-api.md](./contracts/content-api.md); the bundle shapes in
[001 contracts/content-bundle.md](../001-daily-loop/contracts/content-bundle.md).

**Status**: Approved 2026-09-30 (the owner pre-approved the spec → plan →
tasks chain in writing on 2026-09-29)

**Tests**: included, and written before the code they cover wherever a test
file is named: the test task or half precedes the code and is expected to
fail first. SC-001 to SC-010 and SC-012 are automated (Vitest, Go, Python,
Playwright in Chromium); SC-011 is a live check on the dev Supabase project
(pending-user). Every task names its **Verify** step (CLAUDE.md).

**Rules**: work on `main`, one commit per finished task, staged by explicit
pathspec. Tick a task only after its **Verify** step passes. If a task has to
diverge from the spec, update `spec.md` in place first (final values only).
When a task turns an Assumed row in plan.md Claims into a measurement,
update that row in place. Never `cd`; use `pnpm --filter <pkg>`, `git -C`,
`go -C api`, `make -C`, absolute paths. **Install rule**: run `pnpm install`
only when `pgrep -fl pnpm` prints nothing and `git status --porcelain
pnpm-lock.yaml` is empty; T005 owns this feature's lockfile change and any
later dependency addition re-runs the same check first. Do not run `pnpm
install` while the 006 lane's `pnpm --filter app add` (006 T004) is in
flight; whoever runs second re-runs on a clean tree.

**Deploy task for 009 T028**: **T044** below ("Deploy the web client to
Cloudflare Pages"). 009 T028 links to the origin T001 names once T044 is
ticked.

**Local stack**: the API from 003 quickstart step 1 with
`WEB_ORIGIN=http://localhost:5173` (dev) or `http://localhost:4173`
(preview) and `MIN_WEB_VERSION=1.0.0`; `ss-pg` (`postgres:17-alpine`) with
the imported bank (010) and `bank.py bundle --draft` run (T022); the web
app with `apps/web/.env.local` from `.env.example`. Sign-in flows need the
dev Supabase project (003 T001, open on 2026-09-30); everything else runs
without it.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an
  unfinished task)
- **[Story]**: the spec user story (US1–US6) the task serves
- **User-owned**: needs a decision, account or device action only the owner
  can take; the tasks it blocks are named

## File ownership (for parallel agents)

Disjoint sets; an agent edits only its set. Order arrows are in
"Dependencies".

| Owner | Files | Tasks |
| --- | --- | --- |
| **A. API and bank** | `api/**`, `scripts/bank.py`, `scripts/bank_db.py`, `scripts/bank_bundle.py`, `scripts/tests/**`, `specs/1-mvp/003-api-sync/contracts/api.md`, `specs/1-mvp/003-api-sync/data-model.md` (one row), `specs/1-mvp/005-instrumentation/contracts/api.md` (one paragraph) | T020–T026 |
| **B. Web infrastructure** | `apps/web/{package.json,index.html,vite.config.ts,tsconfig.json,eslint.config.js,vitest.config.ts,.env.example,.gitignore}`, `apps/web/public/favicon.svg`, `apps/web/src/{main.tsx,boot/**,storage/**,content/**,ports/**,styles/**}`, `apps/web/test/{setup.ts,nodeSqlite.ts,ports/**,content/**,storage/**,styles/**}`, `packages/store/**`, `apps/mobile/src/{db,sync}.ts`, `apps/mobile/test/{db,migrations,sync}.test.ts`, `scripts/design-tokens-to-css.mjs`, `docs/design/states.md` (two new tables), `docs/design/copy/{terminal,plain}.json` (the 11 web keys), `pnpm-lock.yaml` | T004–T019 |
| **C. Screens** | `apps/web/src/{app,screens,components}/**`, `apps/web/test/{screens,components}/**` | T027–T036 |
| **D. e2e and deploy** | `apps/web/e2e/**`, `apps/web/playwright.config.ts`, `apps/web/public/{_headers,_redirects}`, measurement rows in this file, plan.md Claims rows | T037–T044 |
| **Owner** | accounts, DNS, dashboards, browsers other than Chromium | T001–T003, T045, T046 |
| **Final** | this file | T047 |

Set C reads B's `src/boot/types.ts`, `src/styles/*.css`, `src/ports/index.ts`
and `src/content/load.ts` exports; B writes their signatures first (T004,
T017 stubs) so C can start on fakes. Set D reads everything and edits none
of it.

---

## Phase 0: User-owned setup (start now; nothing else waits on them until T012, T037, T044)

- [ ] T001 **User-owned.** Name the web client's origin: `app.<domain>` on
  the domain from 007 T001 (or accept the default name `skillstreak-web` and
  its `*.pages.dev` URL until the domain exists), create the Cloudflare Pages
  project `skillstreak-web` (direct upload), and add the DNS record in the
  dashboard. Record the origin in plan.md "Deploy" and in
  `apps/web/.env.example` (as a comment). **Blocks**: T044 (deploy), T003
  (`WEB_ORIGIN`), T002 (redirect URLs). **Verify**: `curl -sI
  https://<origin>/` answers (any status) over HTTPS.
- [ ] T002 **User-owned.** In the Supabase dev project (003 T001): add
  `https://<origin>/auth/callback`, `http://localhost:5173/auth/callback` and
  `http://localhost:4173/auth/callback` to Auth → URL Configuration →
  Redirect URLs; in Google Cloud, add `https://<origin>` and the two
  localhost origins as authorised JavaScript origins on the OAuth web client
  003 T002 created (the redirect URI is Supabase's, already set); in the
  Apple Developer portal, create a Services ID with Sign in with Apple, the
  Supabase return URL, and a key, and enter them in Supabase → Auth →
  Providers → Apple (web). **Blocks**: T045 (live sign-in). **Verify**:
  each dashboard shows the values; recorded here with the date.
- [ ] T003 **User-owned.** On the API host (003 T005, open) set
  `WEB_ORIGIN=https://<origin>` and `MIN_WEB_VERSION=1.0.0`; in the
  production Supabase project (when it exists) repeat T002's redirect URLs.
  **Blocks**: T044's live check. **Verify**: `curl -sI -X OPTIONS
  https://<api>/v1/content/manifest -H "Origin: https://<origin>" -H
  "Access-Control-Request-Method: GET"` shows
  `Access-Control-Allow-Origin: https://<origin>`.

---

## Phase 1: Web infrastructure (owner: B)

**Purpose**: a fenced, styled, empty app; the shared store; every port
implemented and unit-tested; the content loader; the boot sequence.

- [x] T004 [US4] Create `apps/web/` by hand: `package.json` (`"name":
  "web"`, `"version": "1.0.0"`, `"private": true`, `"type": "module"`;
  scripts `dev` = `vite`, `build` = `vite build`, `preview` = `vite preview
  --port 4173`, `typecheck` = `tsc --noEmit`, `lint` = `eslint .`, `test` =
  `vitest run`, `e2e` = `playwright test`, `tokens` = `node
  ../../scripts/design-tokens-to-css.mjs`, `deploy` = `wrangler pages deploy
  dist --project-name skillstreak-web`; `dependencies` exact: `app`,
  `core`, `store` (`workspace:*`), `react@19.2.3`, `react-dom@19.2.3`,
  `react-router@7.18.4`, `@supabase/supabase-js@2.117.2`,
  `posthog-js@1.435.1`, `expo-sqlite@57.0.3`, `@fontsource/inter@5.3.0`,
  `@fontsource/jetbrains-mono@5.3.0`; `devDependencies` exact:
  `vite@8.3.1`, `@vitejs/plugin-react@6.1.1`, `typescript@~6.0.3`,
  `@types/react@~19.2.2`, `@types/react-dom@19.2.7`, `@types/node@~26.6.3`,
  `vitest@5.0.2`, `jsdom@30.1.1`, `@testing-library/react@16.3.3`,
  `@testing-library/dom@10.4.2`, `@testing-library/user-event@14.6.7`,
  `@playwright/test@1.63.0`, `eslint@10.11.0`, `@eslint/js@10.0.1`,
  `typescript-eslint@8.71.0`, `wrangler@4.143.1`); `index.html` (`lang="en"`,
  `data-skin="terminal"`, title `SkillStreak`, favicon link, `#root`, one
  module script `src/main.tsx`); `vite.config.ts` (react plugin;
  `resolve.extensions` `['.web.tsx','.web.ts','.web.js','.tsx','.ts','.js','.json']`;
  `server.headers` and `preview.headers` = `Cross-Origin-Opener-Policy:
  same-origin`, `Cross-Origin-Embedder-Policy: require-corp`; the storage
  aliases are added by T010); `tsconfig.json` (strict, `lib
  ["ES2022","DOM","DOM.Iterable","WebWorker"]`, `jsx react-jsx`,
  `moduleResolution Bundler`, `resolveJsonModule`, `noEmit`, `include
  ["src","test","e2e","vite.config.ts","playwright.config.ts"]`);
  `eslint.config.js` (flat; `no-restricted-imports` paths `react-native`,
  `react-native-web`, `expo`, patterns `@react-native*`, `react-native/*`;
  an override for files outside `src/storage/**` adding `expo-sqlite` and
  `expo-sqlite/*`); `vitest.config.ts` (`environment: 'jsdom'`,
  `setupFiles: ['test/setup.ts']`, `passWithNoTests: true`);
  `.env.example` (the five `VITE_*` keys with local values and the origin
  comment); `.gitignore` (`dist`, `.env.local`, `test-results`,
  `playwright-report`); `public/favicon.svg` copied from
  `apps/site/public/favicon.svg`; `src/main.tsx` rendering `<p>web</p>`;
  `src/boot/types.ts` with `BootResult`, `ContentState` and `GuardResult`
  per plan.md; `test/setup.ts` (a `posthog-js` mock whose `capture` throws
  on any event other than `daily_session_done` and `install_linked`, 005
  SC-005; a `matchMedia` stub). Do not run `pnpm install`. **Verify**: files
  exist; `git status --porcelain` shows only `apps/web/**`.
- [x] T005 Create `packages/store/{package.json,tsconfig.json}` (name
  `store`, `main src/index.ts`, deps `core: workspace:*`, peer
  `expo-sqlite: *` for the types, dev `vitest@5.0.2`, `typescript@~6.0.3`,
  `@types/node@~26.6.3`; `lib ["ES2022"]`, `types ["node"]` for tests only
  via `tsconfig.test.json`), an empty `src/index.ts`, then, under the
  install rule, `pnpm install` once from the repository root. Then `pnpm
  --filter web exec playwright install chromium` (browser download; record
  the version). **Verify**: `pnpm --filter web typecheck`, `lint`, `test`
  and `pnpm --filter store test` exit 0 on the empty packages; `pnpm ls
  --filter mobile react` still shows 19.2.3; `pnpm --filter mobile test --
  blocks` passes; `git status --porcelain` shows `pnpm-lock.yaml`,
  `apps/web/**` and `packages/store/**` only; the pnpm peer warning for
  `expo-sqlite` (`expo`, `react-native`) is the only warning (plan.md
  Conflicts 2). Done 2026-09-30: every pinned version exists on npm (`npm view`); the
  earlier "install pending" was the asdf shim, not the registry (run pnpm
  from the Node 22.22.3 bin). `pnpm install` added 275 lockfile lines;
  Chromium is Chrome for Testing 153.0.8010.12 (playwright v1243). Peer
  warnings: `react-native`'s `@react-native/metro-config@0.86.3` (found
  0.87.1) under mobile, web and store, the chain `expo-sqlite` pulls in, and
  mobile's existing `react-reconciler` wanting react ^19.3.0. `vitest.config.ts`
  merges the callback form of `vite.config.ts` (`viteConfig(env)`).
- [x] T006 [P] [US4] Write `scripts/design-tokens-to-css.mjs` (node, no
  dependencies): reads `docs/design/tokens.json`, runs the 30-line
  structural check copied from `packages/app/test/tokens.test.ts`, and
  writes `apps/web/src/styles/tokens.css` per data-model.md "tokens.css
  mapping" with a header comment naming the source; exits 1 with the path
  of any shape error. Run it. Then `apps/web/test/styles/tokens.test.ts`
  (regenerates into memory, asserts equality with the committed file) and
  `apps/web/test/styles/literals.test.ts` (walks `apps/web/src/**/*.{ts,tsx,css}`
  except `tokens.css` and fails on `#[0-9a-fA-F]{3,8}\b`, `rgba?\(`,
  `font-size:\s*\d`, `fontSize`). **Verify**: `pnpm --filter web tokens`
  is idempotent (`git diff --stat` empty on a second run); `grep -c '^  --'
  apps/web/src/styles/tokens.css` ≥ 15 + 2 + 19×4 + 13 + 4 + 1 + 8 (the
  leaf count); both tests pass (SC-007).
- [x] T007 [P] [US4] Write `apps/web/src/styles/fonts.css`
  (`@fontsource/inter/400.css`, `/600.css`, `@fontsource/jetbrains-mono/400.css`,
  `/600.css` imports), `base.css` (reset; `html { background: var(--color-canvas);
  color: var(--color-text) }`; type-role classes `.t-<role>` from the
  variables; `.ring`; `:focus-visible` outline in `--color-accent-ring`
  with `outline-offset: 2px`; `button { all: unset; cursor: pointer }` base
  with `min-height: 44px` under `max-width: 600px`; `.visually-hidden`; no
  `transition` except a `.fade` helper at `var(--motion-transition)` on
  opacity for notices), and `src/styles/index.ts` importing the three in
  order. **Verify**: `pnpm --filter web build` emits one CSS file that
  contains `--color-canvas` and 26 `@font-face` rules, each with a
  `unicode-range` (Fontsource's per-subset faces; a browser fetches only the
  subsets a page uses); `literals.test.ts` still passes. Done 2026-09-30:
  one CSS file, 33.34 kB (16.40 kB gzipped), 26 faces, 26 `unicode-range`;
  `main.tsx` imports `./styles`.
- [x] T008 [US1] Move the learner record to the store. When `git status
  --porcelain apps/mobile/src` is empty: create
  `packages/store/src/sqlite.ts` (`SqlDb`, `SqlParam`, `bind`) and
  `packages/store/src/db.ts` = `apps/mobile/src/db.ts` with line 103
  replaced by `let db: SqlDb` set through `bind` (a call before `bind`
  throws "store not bound"); `packages/store/test/nodeSqlite.ts` (the fake
  from `apps/mobile/test/db.test.ts:6-31` as `openNodeDb()`);
  `packages/store/test/db.test.ts` = the cases of `apps/mobile/test/db.test.ts`
  and `migrations.test.ts` on `openNodeDb()` (Vitest, no mock); replace
  `apps/mobile/src/db.ts` with the three-line adapter (plan.md "packages/store
  layout"); export from `packages/store/src/index.ts`. **Verify**: `pnpm
  --filter store test` passes; `pnpm --filter mobile test -- db migrations
  session app` passes unchanged; `pnpm --filter mobile exec tsc --noEmit`
  exits 0; on the AVD dev build the app opens and answers one card (Metro
  resolves `store`; update plan.md Claims row "Metro resolves a new
  `packages/*` package…" to Verified with the date). Done 2026-09-30 except the AVD
  run: store 44 tests (`db`, `migrations` on `openNodeDb()`), mobile 222
  tests, mobile `tsc --noEmit` 0; `expo export --platform android` bundles
  `store` through the workspace link (the bundle holds "store not bound").
  AVD 2026-09-30: the dev build on Metro (`--clear`, after `3d67903`) opened and
  answered 12 cards a day on 11 scripted days (`fake-door.yaml`, last run
  `2026-09-30_132845`), rows written through `store`.
- [x] T009 [US2] Move the sync engine. `packages/store/src/sync.ts` =
  `createSync(deps)` from `apps/mobile/src/sync.ts:21-220` with the eight
  platform reads replaced by `SyncDeps` (data-model.md "sync engine");
  `packages/store/test/sync.test.ts` = the engine cases of
  `apps/mobile/test/sync.test.ts` with `fetch` injected (pending batch
  shape, overruled-between-read-and-200 stays unsynced, 413 halving, 426
  status, 401 refresh once then `signin_again`, `account_gone` signs out,
  install batch before learner batch, capture points, restore); replace
  `apps/mobile/src/sync.ts` with the adapter (the `createSync` call,
  `onReachable`, the `export const { … }` line) and trim
  `apps/mobile/test/sync.test.ts` to the adapter cases (`onReachable`, deps
  wiring). **Verify**: `pnpm --filter store test` passes; `pnpm --filter
  mobile test -- sync app account` passes with unchanged expectations;
  `tsc --noEmit` on mobile exits 0; `grep -n "AppState\|Platform" apps/mobile/src/sync.ts`
  shows only the deps wiring. Done 2026-09-30: `createSync` carries 004's
  `onSynced`, push registration and reminder adoption; `localReminder` and
  `noteTimeZone` are module functions of the store. `SyncDeps.fetch` is a
  structural `FetchLike`, called unbound (a browser `fetch` called as a
  method throws); mobile reads `apiUrl` through a getter so tests set it
  late. Store 80 tests (36 engine cases); mobile 191 tests with the full
  pre-move `sync.test.ts` passing against the adapter first, then trimmed to
  5 adapter cases; `app.test.tsx`'s sync mock routes `noteTimeZone` to its
  mocked kv (expectations unchanged); mobile `tsc --noEmit` 0.
- [x] T010 [US1] **Storage spike, one working day, then decide.** Path 1:
  `apps/web/src/storage/shims/{react-native,expo,SQLiteModule}.ts`, the
  worker entry `src/storage/sqlite.worker.ts`, the wasm-URL plugin and the
  aliases in `vite.config.ts` (plan.md "Storage on the web"), and
  `src/storage/sqlite.ts` exporting `openSqlite(name): Promise<SqlDb>` over
  expo-sqlite's `openDatabaseAsync` (awaited once so the worker and wasm are
  up before the first synchronous call; the handle's methods stay
  synchronous). Prove it in Chromium (a throwaway page
  under `src/storage/spike.html`, deleted after): open, `PRAGMA
  user_version`, create a table, insert, reload the page, read the row back;
  open the same page in a second tab and record what happens; measure 50
  `getFirstSync` round trips. If Path 1 is not green by the end of the day,
  Path 2: `wa-sqlite@1.0.0` (add under the install rule) in
  `sqlite.worker.ts` with `AccessHandlePoolVFS`, and a bridge in
  `src/storage/bridge.ts` modelled on expo-sqlite's `WorkerChannel.ts` and
  `SyncSerializer.ts` (MIT notice kept), exposing the same `openSqlite`.
  **Verify**: the row survives a reload; the second-tab behaviour is
  recorded (spec edge case "Two tabs"); the round-trip median is recorded;
  plan.md Claims rows "Vite bundles expo-sqlite…", "The OPFS pool refuses a
  second tab cleanly" and "`require-corp` works…" become Verified (or the
  fallback is recorded as the final value in spec.md FR-012 and plan.md
  "Storage on the web", final values only); `pnpm --filter web lint` still
  passes (expo-sqlite only under `src/storage/`). Done 2026-09-30: **Path 1 landed.**
  Spike in headless Chromium 153 (dev server and `vite build` + `preview`):
  the row survives reloads (1 → 2 → 3); second tab → `OtherTabError`
  (`NoModificationAllowedError`), first tab unaffected; `getFirstSync` ×50
  median 0.25–0.44 ms. Three build fixes: `optimizeDeps.exclude` gains
  `expo-sqlite-web`, the glue transform matches the id without `?v=`, the
  worker module keeps its side effects. The wasm is 304,273 B gzipped,
  4,273 B over SC-006's 300 KB wasm budget (T040 measures the final value).
- [x] T011 [US1] Write `apps/web/src/storage/db.ts`: `openStore()` runs the
  guard order (`crossOriginIsolated`, `SharedArrayBuffer`,
  `navigator.storage.getDirectory`), then `bind(openSqlite('skillstreak.db'))`,
  `openDb()`, `navigator.storage.persist?.()` (result ignored), returning
  `GuardResult | 'ok'`; `export * from 'store'` and `const _: StoragePort =
  storage` (a `satisfies` line) so the port is checked by type. Test
  `apps/web/test/storage/db.test.ts` (jsdom, `openNodeDb()` from
  `packages/store/test/nodeSqlite.ts` bound in place of `openSqlite`):
  `openDb` migrates to 4, `kv.install_id` exists, `answer` then `getReviews`
  round trip; the guard returns `'headers'` when `crossOriginIsolated` is
  false. **Verify**: test passes; `pnpm --filter web typecheck` exits 0. Done
  2026-09-30: 5 cases (guard `headers`, `browser`, `otherTab` from
  `OtherTabError`, the bound store migrating with an install id and an
  answer round trip, the node handle); the store's node fake loads
  `node:sqlite` through `process.getBuiltinModule` so jsdom suites can use it.
- [x] T012 [P] [US3] Write `apps/web/test/ports/auth.test.ts` first
  (supabase-js mocked): `methods` is `['google','apple','email']`;
  `signInWithGoogle()` writes `kv.oauth_return` and calls `signInWithOAuth`
  with `provider 'google'` and `redirectTo` = `location.origin +
  '/auth/callback'`; the same for Apple; `sendEmailCode`/`verifyEmailCode`
  call `signInWithOtp`/`verifyOtp({ type: 'email' })`; `accessToken` is
  null when `VITE_SUPABASE_URL` is unset; `onAuthChange` unsubscribes. Then
  `apps/web/src/ports/auth.ts` per plan.md "Ports", with `createClient`
  options pinned explicitly (`flowType: 'pkce'`, `detectSessionInUrl:
  true`, `persistSession: true`, `autoRefreshToken: true`) after reading
  supabase-js 2.117's `createClient` option types (`node_modules/@supabase/supabase-js`
  types; record the defaults found in plan.md Claims row "supabase-js
  browser defaults"). **Verify**: test passes; `grep -rn "supabase" apps/web/src
  --include=*.ts --include=*.tsx -l` lists only `src/ports/auth.ts`.
- [x] T013 [P] [US2] Write `apps/web/test/ports/network.test.ts` first: the
  port is `createSync` with `platform 'web'`, `version '1.0.0'`,
  `isForeground` following `document.visibilityState`, and a `fetch` that
  receives `X-Platform: web`; `onReachable` fires on the `online` event and
  unsubscribes. Then `apps/web/src/ports/network.ts`. **Verify**: test
  passes. Done 2026-09-30: 5 cases on the node-bound store (web headers
  and version on both routes, one analytics hand-off per day, retry only
  while visible, `online` subscribe and unsubscribe, `noteTimeZone`).
- [x] T014 [P] [US1] Write `apps/web/test/ports/lifecycle.test.ts` and
  `clock.test.ts` first: `onForeground` fires on `visibilitychange` to
  `visible` and on `focus`, once for both within 500 ms, not on `hidden`;
  `timeZone()` re-reads `Intl` (mock `resolvedOptions`). Then
  `apps/web/src/ports/{lifecycle,clock}.ts`. **Verify**: tests pass.
- [x] T015 [P] [US2] Confirm the posthog-js option names against the SDK
  reference (`npx ctx7@latest docs /posthog/posthog-js "init options
  bootstrap distinctID person_profiles autocapture capture_pageview
  disable_session_recording request_batching offline queue"`; record the
  findings and the queue behaviour in plan.md Claims row "posthog-js option
  names…"). Write `apps/web/test/ports/analytics.test.ts` first (the
  `test/setup.ts` mock): `captureDayDone` and `captureInstallLinked` send
  the 005 properties only; distinct id is `kv.install_id`; keyless →
  nothing captured; `dropQueuedEvents` clears what the SDK persists (or,
  when the SDK cannot, the module was built with `request_batching: false`
  and the test asserts that option). Then `apps/web/src/ports/analytics.ts`.
  **Verify**: test passes; `grep -rln "posthog-js" apps/web/src` is only
  `src/ports/analytics.ts`. Done 2026-09-30: ctx7 re-read; `POSTHOG_OPTIONS` now
  `satisfies Partial<PostHogConfig>`, so a misspelt option fails typecheck;
  `analytics.test.ts` passes after the install.
- [x] T016 [US2] Write `apps/web/test/content/load.test.ts` first (mocked
  `fetch`, an in-memory `Cache` fake, the `FakeStorage` of
  `packages/app/test/fakes.ts` for the active tracks and `kv`; the loader
  takes `fetch`, `apiUrl`, `version`, `cache` and `storage` as
  `ContentDeps`, so it needs no store to run): fresh
  profile online → manifest then the active tracks' bundles, cache put,
  `kv.content_bank_version` and `content_tracks` written, `bundle.tracks`
  = manifest slugs, `bundle.cards` = concat in slug order; offline first
  visit → `offline_first_visit`; offline with cache → `ready` with no fetch;
  a 410 → manifest re-read once and refetch; a missing track offline →
  `pending` contains it; a version change → old keys deleted; `merge`
  version equals `bank_version`. Then `apps/web/src/content/{manifest,cache,load,merge}.ts`
  per data-model.md "Boot algorithm". **Verify**: test passes.
- [x] T017 [US1] Write `apps/web/src/ports/index.ts` (`Ports` composed from
  T011–T015 plus `log` with `console.log` and `performance.mark`) and
  `apps/web/src/boot/boot.ts` (`boot(): Promise<BootResult>`: guard →
  store → content → ports; on a guard failure returns `{ guard }` and no
  ports; when `kv.keep_which_pending` is set, `BootResult.keepWhich` carries
  the parsed `Me`), and make `src/main.tsx` call it and render `<App
  boot={result} />` from `src/app` (C's file; until it exists, render the
  guard sentence or `<p>ok</p>`). `apps/web/test/boot/boot.test.ts`: guard
  short-circuit; a bound store; `keepWhich` read. **Verify**: test passes;
  `pnpm --filter web dev` serves a page whose console shows no error and
  whose response carries the two isolation headers (`curl -sI
  http://localhost:5173/ | grep -i cross-origin` prints both). Done
  2026-09-30: `boot(deps)` takes its store, ports, cache and fetch as
  `BootDeps` (`browserDeps()` in the page); 3 cases. Headless Chromium on
  `vite dev` against a local API on `ss-pg`: the page renders `ok` with no
  console error; a second tab in the same profile renders `guard.otherTab`.
  A page whose open failed cannot reopen in place (`Invalid VFS state`), so
  the guard's retry reloads the page (T035).
- [x] T018 [P] [US4] Add to `docs/design/states.md` the "Content" and
  "Browser guard" tables (data-model.md "Design data 012 adds") and the
  Tracks-row note, and add the 11 web copy keys with the Terminal and Plain
  values of data-model.md to `docs/design/copy/terminal.json` and
  `plain.json` in one commit, after 006 T011 has landed (it adds 18 keys to
  the same files; a JSON merge is trivial but sequential commits avoid it).
  **Verify**: `pnpm --filter app test -- copy` passes (identical key sets;
  no Plain value with `✔`, `exit`, `pts`, `uptime`, `queued`); `grep -c
  '^|' docs/design/states.md` grew by at least 2 × 8 + 1.
- [x] T019 [US1] Whole-lane check: `pnpm --filter web typecheck`, `lint`,
  `test`; `pnpm --filter store test`; `pnpm --filter mobile test`;
  `pnpm --filter app test`. Prove the fence: a scratch
  `apps/web/src/screens/x.ts` with `import 'react-native-web'` and
  `import 'expo-sqlite'` makes `lint` exit non-zero naming both; deleted
  after. **Verify**: all exit 0; the fence exit codes recorded here with the
  date (FR-001). Done 2026-09-30: web typecheck, lint 0; web 64, store 80,
  app 144, mobile 191 tests pass (mobile run without lane 004's uncommitted
  `test/reminder.test.ts`, which fails on its own `jest.mock` factory). Fence:
  the scratch `src/screens/x.ts` makes `lint` exit 1 with two
  `no-restricted-imports` errors, `'react-native-web'` and `'expo-sqlite'`.

**Checkpoint**: the app boots to a guard or an empty screen with the store
open, content cached and every port tested.

---

## Phase 2: API and bank (owner: A; parallel with Phase 1)

**Purpose**: bundle rows at publish, the content routes, CORS and the
`web` platform, the report flags.

- [x] T020 [US2] [US5] Migration `api/db/migrations/00005_web_client.sql`
  (data-model.md "Server"): `content.bundle`; `GRANT DELETE ON
  content.bundle TO content_writer`; `ALTER TABLE install ADD COLUMN
  platform text CHECK (platform IN ('ios','android','web'))`; drop and
  re-add the `learner.platform` check with `web`; `Down` reverses. Queries:
  `api/db/queries/content.sql` (`BundleManifest :many`, `TrackBundle :one`
  by track, `BundleVersions :many` distinct); `platform` parameters on
  `EnsureInstall`, `LinkInstall`, `LinkInstallIfUnlinked` (`COALESCE`
  first-sight rule) and `InstallLinks` (+ `platform`). Regenerate
  `api/db/sqlc/`. Extend `api/migrations_test.go` (up on empty Postgres,
  then no pending). **Verify**: `go -C api test ./... -run
  'Migrations|ContentSchema'` passes; `go -C api run . migrate` on `ss-pg`
  applies 00005 and a second run has nothing pending.
- [x] T021 [US5] [US3] Write tests first in `api/cors_test.go` (preflight
  from `WEB_ORIGIN` → 204 with the five headers and `Vary: Origin`; a GET
  with that `Origin` → `Access-Control-Allow-Origin` exact; another origin →
  no CORS headers; `WEB_ORIGIN` unset → none), in `api/auth_test.go`
  (`X-Platform: web` below `MIN_WEB_VERSION` → 426; a web request with
  `MIN_WEB_VERSION` unset and `MIN_APP_VERSION` set → not 426; an ios
  request keeps `MIN_APP_VERSION`), in `api/install_test.go` and
  `sync_test.go` (`install.platform` `web` after an install sync; `ios`
  first sight wins over a later `web`; `learner.platform` `web` after a
  sync). Then `api/cors.go` (`withCORS(next, origin)`), `versionOK` reading
  the platform (`api/auth.go`), config `WebOrigin`, `MinWebVersion`
  (`main.go`), platform passed in `install.go` and `handlers.go` (`putMe`,
  `postSync`), routes wrapped for `/v1/`. **Verify**: `go -C api test ./...`
  passes.
- [x] T022 [US2] Write `scripts/tests/test_bundle.py` cases first
  (`track_bodies` splits `cards` by track in slug order, each body is the
  track-bundle document with `version` = `bank_version`, `sha256` and
  `bytes` describe the exact text, concat equals `cards`) and
  `test_publish.py` cases (publish writes one `content.bundle` row per
  non-held track with the change set id; a rule failure leaves the table as
  before; `bundle --draft` writes rows with `draft-<epoch>` and `check
  --draft` passes against a fresh build from the same rows (the draft has no
  publish, so no `content.json` to compare with); `check` fails when a row's
  cards differ). Then `bank_bundle.track_bodies`,
  `bank_db.write_bundles`/`read_bundles`, the `publish` step, the `bundle
  --draft` subcommand and the `check` assertions (contracts/content-api.md
  "`bank.py`"). Run `bank.py bundle --draft` on `ss-pg`. **Verify**:
  `.venv/bin/python -m unittest discover -s scripts/tests` passes with
  `TEST_DATABASE_URL` set; `psql "$DRAFT_READ_URL" -c "SELECT track,
  bank_version, card_count, bytes FROM content.bundle ORDER BY track"`
  lists 12 rows whose `card_count` sums to 4,417 and whose `bytes` equal
  research.md section 11 plus the `version`/`tracks` envelope plus the UTF-8
  surplus of non-ASCII characters (section 11 counted characters).
  Measured 2026-09-30 on `ss-pg` at `draft-1790711171` (= max
  `updated_at` 2026-09-29T19:46:11Z): 12 rows, 4,417 cards, 6,392,373 bytes;
  go 470,739 = 468,943 + 426 envelope + 1,370 UTF-8 surplus.
- [x] T023 [US2] Write `api/content_test.go` first (rows inserted by the
  test): manifest 200 with sorted tracks, `ETag` = `"<bank_version>"`,
  `Cache-Control: no-cache`, 304 on `If-None-Match`; track 200 with the
  row's bytes, `ETag` = `"<sha256>"`, `immutable`, gzip when accepted and
  identity otherwise, `Vary: Accept-Encoding`; 404 for an unknown slug and
  for a bad slug; 410 with `bank_version` for a stale version; 503 when the
  table is empty or holds two versions; no `Authorization` needed; the
  routes are outside `versionOK`. Then `api/content.go` and the two routes
  in `routes()`. **Verify**: `go -C api test ./... -run Content` passes;
  `curl -s -H 'Accept-Encoding: gzip' -o /dev/null -w '%{size_download}
  %{time_total}\n' http://localhost:8080/v1/content/$(curl -s
  http://localhost:8080/v1/content/manifest | python3 -c 'import
  json,sys;print(json.load(sys.stdin)["bank_version"])')/tracks/linux`
  prints the gzipped size and time; record both here and update plan.md
  Claims row "Gzip about 4:1…" with the ratio. Measured 2026-09-30 against
  `go run . serve` on `ss-pg` at `draft-1790711171`: linux 274,918 B gzipped
  in 0.011 s (935,287 B identity, 3.40:1); go 138,442 B (470,739 B, 3.40:1).
- [x] T024 [US5] Extend `api/testdata/cohort-60.json` with `w1`, `w2`
  (unlinked `web` installs, one done day each on launch + 2, in both the
  server and PostHog rows) and `w3` (`web`, linked to an existing cohort
  learner, no rows); write the `TestReportCohort60` expectation first (two
  new lines; cohort 55 on both sources, 53 + w1 + w2 (the fixture's 60
  learners become 62; the cohort is the subset); every other metric line unchanged
  in absolute counts) and regenerate `report-60.golden.txt` once, reviewing
  the diff by eye (only the cohort and percentage lines and the two new
  lines change). Then `report.go`/`metrics.go`: `flags` gains `WebAnonymous
  []string` and `WebLinked int`, computed in `runReport` from `InstallLinks`
  platforms over `r.Server.Cohort`; `render` prints `web-anonymous learners
  in the beta cohort: <n>: <keys>` and `web installs linked to an account:
  <m>` under the flags. **Verify**: `go -C api test ./... -run
  'Report|Measure|Reconcile|PayerFigures'` passes; `git diff
  api/testdata/report-60.golden.txt` shows the expected lines only (SC-009).
- [x] T025 [US2] Parity on `ss-pg`: with T022's rows and the local API,
  fetch every track (`for t in $(curl -s …/manifest | python3 -c '…slugs…');
  do curl -s …/tracks/$t; done`), concatenate their `cards` in slug order
  and deep-compare with `apps/mobile/assets/content.json` `cards` in Python
  (`==` on the parsed lists); then `bank.py check`. **Verify**: equal, 4,417
  cards; `check` reports 0 problems; recorded here with the date (SC-004,
  US2 AS6). If `content.json` predates T022's bank state (a change set was
  loaded into the draft since 2026-09-29), compare against a fresh
  `bank.py`-built bundle from the same draft instead and say so here.
  Recorded 2026-09-30: 12 tracks fetched from `go run . serve` on `ss-pg` at
  `draft-1790711171`; 4,417 cards; `cards == content.json["cards"]` True and
  `tracks` equal (content.json is at the draft's state, no fresh build
  needed); `bank.py check --draft` 0 problems (`check` without `--draft`
  reads `BANK_READ_URL`, not set on this machine).
- [x] T026 [P] Amend in place (final values only):
  `specs/1-mvp/003-api-sync/contracts/api.md` (`X-Platform` `ios`, `android`
  or `web`; the two content routes and the CORS preflight listed as "no
  auth"; the version-check paragraph naming `MIN_WEB_VERSION`),
  `specs/1-mvp/003-api-sync/data-model.md` (`platform` row gains `web`),
  `specs/1-mvp/005-instrumentation/contracts/api.md` ("No 401" paragraph:
  `versionOK` picks the variable by platform). **Verify**: `grep -n web`
  in each file shows the lines; nothing else in the files changed (`git
  diff --stat`).

**Checkpoint**: the API serves bundles from publish-written rows, accepts
the web, and the report shows web learners.

---

## Phase 3: Screens (owner: C; starts after T004 and T006, uses fakes until T017)

**Purpose**: every screen as DOM, tested with the shared fakes; the router.

Tests use `makePorts` from `../../../packages/app/test/fakes` (relative
import; `packages/app` is not edited), `user-event` for keys, and the
`BootResult` shape from `src/boot/types.ts`.

- [x] T027 [US4] Write `apps/web/test/components/*.test.tsx` first
  (`Blocks` renders `p`/`pre code`/`ul` with code spans as `<code>`;
  `Button` is a `<button>` with `data-primary`, disabled state, label font
  class; `VerdictDots` is an `<ol>` with `dot-<i>` items and `data-state`;
  `Avatar` is a link to `/profile`) and `test/app/router.test.tsx`
  (every FR-002 route resolves; `/nope` redirects to `/`; guarded routes
  redirect to their parent when the precondition fails: no tracks →
  `/onboarding`, signed out `/profile/account` → `/profile`,
  `/sign-in/keep-which` without pending → `/`). Then
  `src/components/{Blocks,Button,VerdictDots,Avatar,Notice}.tsx`,
  `src/app/{router,App,Layout}.tsx` (plan.md "Router and screens";
  `App` provides `SkinContext` from `useSkin(storage)`, sets
  `document.documentElement.dataset.skin`, renders the update notice when
  `useAppView().updateRequired`), with every screen a placeholder
  component. **Verify**: tests pass; `pnpm --filter web dev` shows the
  Layout on `/`. Done 2026-09-30: `Blocks`, `Button`, `VerdictDots`,
  `Notice`, `Avatar`, `src/app/{router,App,Layout,context}.tsx`; the
  guards are loaders over `setGuards` (store, the bundle's track list,
  `signedIn`); `App` renders `Guard` for a guard result and
  `ContentNotice` while there is no bundle; `Booted.loadContent()` re-runs
  the loader. `router.test.tsx` 17 cases (11 routes, `/nope`, the four
  guards, avatar → `/profile`) plus the 8 component cases. In Chromium the
  dev page redirects `/` to `/onboarding` under the header with the avatar.
- [x] T028 [US1] Write `apps/web/test/screens/session.test.tsx` first (fake
  ports, a 3-card bundle slice as `packages/app/test/session.hook.test.tsx`
  builds it): option rows are `radio` buttons in a `radiogroup`; clicking B
  then C leaves C `aria-checked`; `check` disabled until a choice; `check`
  → verdict section rendered, `aria-live`, receives focus, `answer` called
  once, rows carry `data-state` per 011 FR-011; `user.keyboard('2{Enter}')`
  selects B and checks; `{Enter}` when checked → `next`; on an order card
  `3 1 {Backspace} 1 2 4` places in that order and `check` enables at four;
  typing digits in the typed field does not select; `{Enter}` in the field
  checks; `reveal` → `pass`/`fail`; overrule; `onDone` after the last
  `next`; select then unmount → `answer` never called (011 SC-004);
  `verdict_ms` logged through `ports.log`. Then
  `src/components/{OptionsInput,OrderInput,TypedInput,RevealInput,Reveal}.tsx`
  and `src/screens/Session.tsx` with the `window` `keydown` binding of
  FR-004 and the testids of plan.md. **Verify**: test passes (US1 AS3–AS6).
  Done 2026-09-30: the five components (`inputs.test.tsx`, 8 cases) and
  `Session.tsx` with `session.test.tsx` (10 cases, US1 AS3–AS6). The window
  binding skips text fields (the form submit is Check, so Enter in the field
  answers once) and leaves Enter/Space on a focused button to its click;
  the verdict region takes focus on Check; the flow's progress goes to the
  header through `setDots`. `Today.tsx` renders the `pickDayScreen` result
  and logs `first_card_ms` once per page load.
- [x] T029 [P] [US1] Write `test/screens/done.test.tsx` first: seal, summary
  (`summary`/`formatElapsed` from `app`), `done.today`, `done.next` with the
  local time; under `matchMedia('(prefers-reduced-motion: reduce)')` the
  final state renders at once; otherwise the type-on advances with fake
  timers per `payoffTimeline`; `NothingDue` renders `done.nothing`; the
  avatar link. Then `src/screens/{Done,NothingDue}.tsx` (the payoff with
  `requestAnimationFrame` and `tokens.motion` only). **Verify**: test
  passes (FR-006, US1 AS7). Done 2026-09-30: 3 cases (reduced motion final at once
  with one `main` and one `h1`; the type-on with fake animation frames
  along `payoffTimeline`; NothingDue). The seal is the screen's `h1`.
- [x] T030 [P] [US1] Write `test/screens/onboarding.test.tsx` first: tracks
  as `checkbox` buttons `track-<slug>`; a 4th pick refused with
  `onboarding.cap`; `continue` sets `?step=goals`; `GoalChoice` radiogroups
  `goal-<g>`; browser back (`history.back()` in the router memory) returns
  to the tracks step with picks kept; `confirm` calls
  `completeOnboarding` then navigates to `/`; `onboarding.haveAccount` →
  `/sign-in?from=/`. Then `src/screens/Onboarding.tsx`,
  `src/components/GoalChoice.tsx`. **Verify**: test passes (US1 AS1, edge
  "Onboarding back button"). Done 2026-09-30: `onboarding.test.tsx` 6 cases
  plus `goalChoice.test.tsx` 2. The URL owns the step and the flow follows
  it once per history entry; a goals URL without picks returns to
  `/onboarding`. Confirm stores the picks, re-runs the content loader, then
  replaces the entry with `/`; App rebuilds today when the bundle changes and
  `/` shows `content.loading` until it is built. In Chromium against the
  local API: go + linux → a 12-card session, answered by keyboard, no
  console error.
- [x] T031 [P] [US4] Write `test/screens/profile.test.tsx` and
  `tracks.test.tsx` first: Profile rows link to `/profile/tracks` and
  `/profile/account` (or `/sign-in?from=/profile` when signed out); the skin
  `radiogroup` with `skin-terminal` checked by default; choosing
  `skin-plain` calls `setKv('skin','plain')` and `<html data-skin>` updates;
  the privacy `<a href="<VITE_SITE_URL>/privacy" target="_blank"
  rel="noopener">`; Tracks: goal changes, remove refused at one, add refused
  at three, `content.pending` under a track listed in `ContentState.pending`.
  Then `src/screens/{Profile,Tracks}.tsx`. **Verify**: tests pass (US4 AS2,
  AS3; FR-024). Done 2026-09-30: profile 4 cases, tracks 5 cases; adding
  a track re-runs the content loader (offline it stays `content.pending`).
- [x] T032 [US3] Write `test/screens/signin.test.tsx` and
  `authCallback.test.tsx` first: methods in order Google, Apple, email;
  `not now` navigates to `?from`; email → code step; errors through `t(key)`;
  clicking Google calls `auth.signInWithGoogle` (which the fake resolves);
  `/auth/callback` with a session runs `useAfterSignIn().run()`, then
  `workEmailDue` (when the 006 export exists; else skipped), navigates to
  `kv.oauth_return` with `replace`, and clears the key; `run()` returning
  `keep_which` writes `kv.keep_which_pending` and navigates to
  `/sign-in/keep-which`; a callback without a session shows
  `signin.errSocial`. The sign-in prompt: when `Session`'s `onDone` fires on
  `/` and `signInPromptDue` is true, `signin_prompt_day` is written and the
  router goes to `/sign-in?from=/` with `replace`. Then
  `src/screens/{SignIn,AuthCallback}.tsx` and the prompt wiring in
  `src/screens/Today.tsx` (where `onDone` lives). **Verify**: tests pass
  (US3 AS1–AS3; FR-015). Done 2026-09-30: 10 cases in `signin.test.tsx`
  (screen, callback, prompt). `src/app/signIn.ts` holds the shared end of
  every sign-in: `useFinishSignIn` (keep-which, the work-email step, or the
  return route, clearing `kv.oauth_return` at the end) and `returnRoute`,
  which reads `from` out of a saved `/sign-in` URL (the auth port saves the
  page that started the redirect).
- [x] T033 [US3] Write `test/screens/keepWhich.test.tsx` and
  `account.test.tsx` first: KeepWhich mounts from `kv.keep_which_pending`,
  pauses sync (`pauseSync(true)` on mount, `false` on unmount), `choose`
  clears the key and navigates to the saved route; Account shows the email,
  `signOut` path with the unsynced count, `deleteForGood` order
  (flush → delete → drop → sign out → wipe), then navigates to `/`
  (onboarding by redirect) with `kv.install_id` unchanged. Then
  `src/screens/{KeepWhich,Account}.tsx`. **Verify**: tests pass (US3 AS4,
  AS5). Done 2026-09-30: 5 cases in `keepWhich.test.tsx` (KeepWhich 3,
  Account 2). After a choice KeepWhich goes on through the same
  `nextAfterSignIn` as a sign-in (the work-email step, else the saved route).
- [x] T034 [US6] **After 006 T010 is ticked** (`useDoors`, `useWorkEmail`,
  `workEmailDue` exported from `app`). Write `test/screens/door.test.tsx`
  and `workEmail.test.tsx` first (the 006 plan.md `done.test.tsx` and
  `workemail.test.tsx` cases translated to the DOM: no card under 2 done
  days; Pro at 3; one `recordFakeDoorTap` over 5 clicks; invite records
  once and shows the sent line; invalid email shows `field.errEmail`; hide
  removes the card; Plain strings; prefill from the auth email; save
  records the domain only and never logs the email; free-mail refused;
  skip records nothing; Account's `account-work` row). Then
  `src/components/DoorCard.tsx` (last child of Done's `<main>`),
  `src/screens/WorkEmail.tsx`, the `/work-email` and
  `/profile/account/work-email` routes, the Account row, and the
  `workEmailDue` step in `AuthCallback` and the in-app sign-in path.
  **Verify**: tests pass (US6 AS1–AS3; FR-021). Done 2026-09-30 (006 T010 ticked): door 6 cases,
  work email 4 cases. The email forms are `noValidate` so the flow's own
  copy (`field.errEmail`, `work.errFree`) shows instead of the browser's.
- [x] T035 [P] [US2] Write `test/screens/notices.test.tsx` first: `Guard`
  renders one sentence per `GuardResult` (`guard.headers`, `guard.browser`,
  `guard.otherTab` with `action.retry`); `ContentNotice` renders
  `content.offlineFirst` + retry, `content.err` + retry, and the loading
  line `content.loading` with the track names; `UpdateNotice` renders
  `notice.reload` with `action.reload` calling `location.reload`. Then
  `src/screens/{Guard,ContentNotice}.tsx`, the notice in `App.tsx`.
  **Verify**: tests pass (US2 AS5; FR-008, FR-017). Done 2026-09-30: 7 cases. The
  `otherTab` retry reloads the page (a page whose open failed cannot reopen
  the OPFS pool in place: `Invalid VFS state`, T017).
- [x] T036 [US4] Write `test/screens/semantics.test.tsx`: render every
  screen with fakes and assert one `main`, one `h1`, every clickable is a
  `button` or `a`, option rows have `role="radio"` inside a `radiogroup`,
  the typed field is an `input`, no element's computed style has
  `user-select: none`; and run `literals.test.ts` again over C's files.
  **Verify**: passes for all 12 screens (FR-003, US4 AS1, SC-007). Done
  2026-09-30: 14 screen renders under the Layout (Session options and typed,
  Done, NothingDue, Onboarding, Profile, Tracks, Account, WorkEmail, SignIn,
  KeepWhich, AuthCallback, Guard, ContentNotice) plus the typed-input and
  stylesheet cases; `literals.test.ts` passes over all of `src`.

**Checkpoint**: the whole app renders and every acceptance scenario that
needs no browser passes under jsdom.

---

## Phase 4: e2e and deploy (owner: D; after T017, T023, T028–T036)

**Purpose**: the browser proves what jsdom cannot; then the app goes live.

- [x] T037 [US1] Write `apps/web/playwright.config.ts` (chromium only;
  `webServer` = `pnpm --filter web preview` on 4173 with `reuseExistingServer`;
  `baseURL`; `trace: 'retain-on-failure'`), `apps/web/e2e/helpers/{api,clock,db}.ts`
  (reset the local Postgres rows for a test install through `psql`; move
  the day with `page.clock`; read the store through a `window.__ss_debug`
  export that `main.tsx` exposes only when `import.meta.env.DEV ||
  VITE_E2E`), and `apps/web/public/{_headers,_redirects}` (spec FR-023
  values with the origin from T001 or the local placeholders). **Verify**:
  `pnpm --filter web build && pnpm --filter web e2e -- --list` lists the
  specs; `curl -sI http://localhost:4173/ | grep -ci cross-origin` is 2;
  the built `dist/_headers` contains the six headers. Done 2026-09-30: `dist/_headers`
  is emitted at build by the `pages-headers` plugin in `vite.config.ts` from
  the build's `VITE_API_URL` and `VITE_SUPABASE_URL` origins (no
  placeholder); `public/_redirects` is static. `webServer` builds with
  `VITE_E2E=1` and previews on 4173; helpers `app.ts` (onboard, store
  reads), `api.ts`, `db.ts` (psql in `ss-pg`, `E2E_DB`), `clock.ts`;
  `smoke.spec.ts` passes. `curl -sI :4173/ | grep -ci cross-origin` = 2;
  `/profile` answers 200 from preview.
- [x] T038 [US1] [US4] `e2e/keyboard-urls.spec.ts`: keyboard only (`Tab`,
  `Shift+Tab`, digits, `Enter`, `Space`, `Backspace`) through onboarding
  (`go`, `refresh`), a 12-card session and the Profile → Tracks → Profile →
  Account (signed out: `/sign-in?from=/profile`, `not now`) → `/` walk;
  after every `Tab` assert `document.activeElement` is the next control in
  reading order and its computed `outline-color` equals the accent ring
  token; assert the URL sequence and `page.goBack()` reversals per FR-002.
  **Verify**: passes; record the number of tab stops here (SC-005, US4
  AS2). Done 2026-09-30: passes in Chromium (preview + local API):
  onboarding go/refresh, the 12-card session by digits, Enter and Tab (typed
  field, reveal self-grade), the sign-in prompt → not now, Profile →
  Tracks → Profile → sign-in → not now, then five back steps and one
  forward. **40 tab stops**, each the next control in reading order with an
  outline in `--color-accent-ring`. From the last control Chromium moves
  focus to its own UI, and after a screen change it resumes from where the
  removed control was; the helper allows both.
- [x] T039 [US1] `e2e/kill-safety.spec.ts`: 20 iterations, each a
  `page.reload()` at a random point (between cards, after a select, after
  Check) with the seed logged; after each reload the first card without a
  review is on screen, nothing selected, dots unchanged. Then
  `verdict_ms`: 20 answers online, medians from the console; 20 with
  `context.setOffline(true)` and the API blocked; both recorded here and in
  plan.md Claims row "`verdict_ms` median…". **Verify**: 20 of 20 (SC-001);
  online median under 100 ms and the two medians within 50 ms (SC-002).
  Done 2026-09-30: 20 of 20 on seeds 1–8, 8034 and 75027 (`KILL_SEED`
  replays one; the seed is printed). A reload after Check shows the checked
  card's stored verdict on its dot (the flow lights a dot on next) and opens
  the next card. `verdict_ms` online median **6 ms**, offline **7 ms**.
- [x] T040 [US2] `e2e/offline-sync.spec.ts`: fresh context, onboarding
  `go`+`linux`; assert the request log holds the manifest and exactly two
  track fetches with `Content-Encoding: gzip`, `ETag` and the immutable
  `Cache-Control`; record each transfer size and the app-shell JS+CSS size
  from `dist/` (gzipped with `gzip -c | wc -c`) and the wasm size; set
  offline, answer a full session with zero requests on the answer path,
  set online, poll `psql` for the 12 reviews within 60 s. **Verify**:
  passes; sizes recorded here against SC-006's budgets (shell ≤ 300 KB, wasm
  ≤ 300 KB gzipped, onboarding with two tracks ≤ 2 MB total); update
  plan.md Claims rows "Gzip about 4:1…" and "SC-006 budgets" (SC-003,
  SC-006, US2 AS1, AS2).
  Done 2026-09-30: passes; a signed-in learner comes from the e2e token
  (`helpers/jwks.mjs` stands in for Supabase's JWKS on :9999, the API runs
  with `SUPABASE_URL=http://localhost:9999`, VITE_E2E builds read
  `localStorage.e2e_token`); the learner signs in through `/auth/callback`,
  which links the install (`kv.learner_id`) before onboarding. Two track fetches (gzip, strong ETag, immutable), zero requests
  while answering 12 cards offline, 12 reviews on the server 282 ms after
  going online. Sizes: see plan.md Claims. **SC-006's wasm budget is missed
  by 4,773 B** (304,773 B gzipped); the owner decides whether the budget
  counts gzip or the brotli Cloudflare serves.
- [x] T041 [US2] `e2e/content-version.spec.ts`: after a session, rewrite
  `content.bundle` on `ss-pg` with a new `bank_version` and one `go` card
  removed (a SQL helper in `e2e/helpers/db.ts`, not `bank.py`), reload:
  the manifest shows the new version, both active tracks are fetched once
  at it (each body carries its version), old cache keys are gone, today's started session keeps its list minus the removed
  id; then request the old version URL directly and assert 410 handling
  (the app recovers with no error text); then set `MIN_WEB_VERSION=9.9.9`
  on a second API instance, sync, and assert the `notice.reload` notice
  with its reload button. **Verify**: passes (US2 AS3, AS4; FR-017). Done
  2026-09-30: passes; the spec backs up and restores `content.bundle`. The
  410 case serves the old manifest once (Playwright route) with the cache
  cleared, so a track is requested at the old version, answered 410, and
  the loader recovers at the new one with no notice. The 426 case answers
  the install upload with 426 in the browser; the server's own
  `MIN_WEB_VERSION` check is `api/auth_test.go` (T021).
- [x] T042 [US3] [US4] `e2e/restore-skin.spec.ts`: load the 003 30-day
  fixture (`api/testdata/history-30d.json`) into the local Postgres for a
  test learner through the API's test helpers or `psql`; with a stubbed
  session (a `VITE_E2E` hook that lets the auth port accept a fixed token
  the local API's `httptest` JWKS signs, as 003's Go tests do) sign in on a
  fresh profile and take the `restore` path; assert card states, tracks,
  goals and done days equal the fixture (through `window.__ss_debug`).
  Then switch to Plain in Profile, reload, answer one card wrongly: the
  verdict reads `incorrect` and the label font is the sans family; back to
  Terminal: `fail`. **Verify**: passes (SC-010, US4 AS3). Done
  2026-09-30: passes. The fixture is uploaded with fresh row ids through
  `POST /v1/sync` (the `api/sync_test.go` mapping, `helpers/api.ts
  uploadHistory`); a fresh profile signs in at `/auth/callback`, restores,
  skips the work-email step; 96 card states, 3 tracks with goals and 29 done
  days equal `expected`. Found and fixed on the way: a restore now reloads
  content before today is built (7d16e60); the sync engine sends no learner
  batch before the install is linked (9fb76ac: a fresh browser's boot sync
  was replacing the account's active tracks with `[]`); the mono UI type
  roles follow the skin's label font (Plain: sans).
- [x] T043 [US4] [US6] `e2e/screenshots.spec.ts`: every route in both skins
  at 360×800 and 1280×800 to `/tmp/web-shots/`, asserting
  `scrollWidth <= innerWidth` and every `button`/`a` bounding box ≥ 44 px
  on the 360 px run; then the door timing: 20 sessions with a door on Done
  (clock at day 3+) and 20 without, `performance.mark` from the last answer
  to Done's `<main>` paint, medians within 20 ms. Walk `no-ai-look.md` over
  the screenshots and write the table in the Final check. **Verify**:
  passes; the walk finds none; medians recorded here (SC-008, SC-012, US4
  AS6). Done 2026-09-30: 52 screenshots (13 routes × 2 skins × 360
  and 1280 px) in `/tmp/web-shots/`; no horizontal scroll; every button and
  link ≥ 44 × 44 at 360 px after `a.link` got the 44 px minimum (the privacy
  link was 40 px). Door timing (last answer → Done `<main>` painted, 20 each,
  the prompt pre-shown so Done stays): **with door 26.7 ms, without 28.8 ms**.
  No-AI-look walk (for T047's Final check):

  | Rule | Result |
  | --- | --- |
  | 1 meta chains | pass: the one chain is `real 0:00 · 42% first-attempt`, two segments |
  | 2 watermarks, 3 status bars | pass: none |
  | 4 identical cards | pass: the track picker is a list of rows, as mobile |
  | 5 charts, 12 flames/confetti/donuts | pass: no charts or icons |
  | 6 duplicate announcements | pass |
  | 7 warning colours | pass: amber only on the cap and update lines; red only for a fail and delete |
  | 8 chrome brighter than data | pass: header is the dots and a muted avatar |
  | 9 gradient text, 10 emoji, 11 illustrations | pass: none (the seal's ✔ is copy, not a header emoji) |
  | 13 filled buttons | pass: every button is a hairline ring |
  | 14 fake social proof, 15 background pattern | pass: none |
  | favicon, clean console | pass (T017, T038) |
- [ ] T044 [US1] **Deploy the web client to Cloudflare Pages** (the task
  009 T028 waits for). **After T001–T003** and every task above: with the
  production `VITE_*` values in the shell (`VITE_API_URL` = the API origin,
  `VITE_SUPABASE_URL`/`_PUBLISHABLE_KEY` = the production project when it
  exists, else the dev project, `VITE_POSTHOG_KEY` = the beta project's
  token from 005 T001, `VITE_SITE_URL` = the site origin), run `pnpm
  --filter web typecheck && lint && test && build && e2e`, then `wrangler
  login` (once, owner) and `pnpm --filter web deploy`; attach the custom
  domain in the dashboard (owner). **Verify**: `curl -sI https://<origin>/`
  shows the six headers of FR-023 and `curl -sI https://<origin>/profile`
  answers 200 (SPA fallback); one real session on the deployed app from a
  fresh profile reaches the production API (`psql` shows the install with
  `platform = 'web'`); plan.md Claims row "Cloudflare Pages applies
  `_headers` and `_redirects`…" becomes Verified with the date; tell the
  009 lane the origin (their T028).
- [ ] T045 [US3] **Pending-user** (needs T002 and 003 T001). Live sign-in
  on the deployed app or `vite preview`: email code end to end (the code
  arrives through 003's SMTP setup), Google once, Apple once; after each,
  `psql` shows the install linked and `install.platform = 'web'`; sign out
  and in again on a second browser profile restores the record (US3
  independent test). **Verify**: each recorded here with the date (SC-011).
- [ ] T046 **User-owned.** Open the deployed app in Firefox (≥ 111) and
  Safari (≥ 17) once each: onboarding, three cards, reload, the fourth card
  is on screen. **Verify**: recorded here with the browser versions; plan.md
  Claims row "Supported browsers…" becomes Verified, or the unsupported
  browser is named in `guard.browser`'s copy (final value).

---

## Phase 4b: Streak, wording and account switching (after 004)

- [x] T048 [US7] `Done.tsx` `Uptime` per plan.md "Streak and web wording";
  tests in `test/screens/done.test.tsx` first: reduced motion final at once,
  restarted, Plain words, the tick from one less after the payoff and not
  replayed. **Verify**: `pnpm --filter web test` green; the four new cases pass.
- [x] T049 [US7] `Profile.tsx` `StreakBlock` and the `.week` styles; tests in
  `test/screens/profile.test.tsx`: the 2027-01-07 week (running, maintenance,
  running, pending, scheduled ×3, as mobile's test), the streak line, no
  reminder row, and every `api/testdata/streak.json` case (16) rendered
  through Profile (SC-013). **Verify**: all pass; e2e `keyboard-urls` still counts
  40 tab stops and `screenshots` passes at 360 and 1280 px in both skins.
- [x] T050 [US7] SC-014: `api/install_test.go` `TestWebEmptyDaysKeepFreezes`:
  a web install (`X-Platform: web`) sends done days either side of an
  `empty_days` day, signs in, and `PUT /v1/me` answers days 2, freezes 1,
  restarts 0; without the empty day the freeze is used. **Verify**:
  `go -C api test -run TestWebEmptyDaysKeepFreezes ./...` passes.
- [x] T051 [US4] FR-027, SC-015: the six web-only copy keys in both skins, used
  by SignIn, KeepWhich and Account; `test/screens/semantics.test.tsx` renders
  every screen in both skins and scans every copy key the web source names.
  **Verify**: no screen and no rendered key says "phone".
- [x] T052 [US3] Edge case "Signing in to a different account": the shared
  sync engine's link gate (`kv.link_sub`, `kv.link_learner`) with three
  `packages/store/test/sync.test.ts` cases, two of which failed before it.
  **Verify**: `pnpm --filter store test` green (84).

---

## Phase 5: Final check

- [x] T047 Final check: walk every FR-001…FR-027, SC-001…SC-015, each user
  story's acceptance scenarios and each edge case in spec.md against the
  build and the task verifications above, using the coverage table below;
  write a "Final check" table in this file with one row per item (pass,
  pending-user with the blocking task, or gap); include the SC-002, SC-006
  and SC-012 numbers, the T010 path that landed, the T025 parity count, the
  T038 tab-stop count and the T043 no-AI-look table. Confirm plan.md Claims
  has no Assumed row a task was meant to close (Vite + expo-sqlite,
  `require-corp`, second tab, gzip ratio, budgets, posthog-js options,
  supabase-js defaults, Pages headers). **Verify**: every item traced to a
  passing task or marked pending-user with its blocking task; any gap
  becomes a new task here before 012 is called done.
- [ ] T053 **User-owned decision** (gap from the T047 walk). SC-006's wasm
  budget "at most 300 KB gzipped": the file is 304,704 B under gzip -9 and
  261,486 B under brotli quality 11 (plan.md Claims "SQLite wasm size").
  Decide whether KB means 1,024 B (met: 297.6 KiB) or 1,000 B (missed by
  4,704 B), or whether the budget should name the brotli transfer. **Verify**:
  SC-006 carries the final wording and the T047 row for SC-006 reads pass.

### Final check (T047 walk, 2026-09-30)

Numbers from this walk's runs on `ff9bd20` (e2e against `vite preview` and the
local API on :8090 over a copy of the `lane_b` database, `helpers/jwks.mjs` on
:9999): SC-001 20 of 20 reloads (seed 30040); SC-002 `verdict_ms` median 6 ms
online and 6 ms offline (20 answers each); SC-006 shell 280,990 B gzipped, wasm
304,773 B gzipped as served by `vite preview` (the file, 621,492 B, is 304,704 B
under Node zlib gzip -9 and 261,486 B under brotli quality 11), onboarding with
two tracks 414,794 B transferred (go 138,924 B, linux 275,870 B); SC-012 door
medians 29.8 ms with the door and 26.2 ms without; T010 landed Path 1; T025
parity 4,417 cards over 12 tracks fetched from the local API, equal to
`apps/mobile/assets/content.json` `cards`; T038 40 tab stops; the no-AI-look
table is under T043 (no web screen or style changed after it; 52 screenshots
regenerated).

| Item | Result |
| --- | --- |
| FR-001 to FR-022, FR-024 to FR-027 | Pass: every task in the coverage table is ticked; web 183, store 84, app 159, mobile 243 tests; web typecheck and lint clean; `go vet ./...` clean, `go test ./...` 33 tests; 13/13 e2e |
| FR-023 | Build side pass (`dist/_headers` from T037); deploy pending-user: T044 (012 T001, 003 T005) |
| SC-001 to SC-005, SC-007 to SC-010, SC-012 to SC-015 | Pass (numbers above; SC-013 16/16 fixture cases; SC-014 `TestWebEmptyDaysKeepFreezes`; SC-015 semantics test in both skins) |
| SC-006 | Shell and total pass; wasm is the gap in T053 |
| SC-011 | Pending-user: T045 (003 T001, 012 T002) |
| US1, US2, US4, US5, US6, US7 acceptance scenarios | Pass through the tasks in the coverage table |
| US3 AS1 to AS6 | Pass with the e2e token; live providers pending-user: T045 |
| Every edge case in spec.md | Pass through the edge rows of the coverage table |
| Supported browsers other than Chromium | Pending-user: T046 |
| plan.md Claims | No Assumed row that a task was meant to close is left open: Vite + expo-sqlite, the second tab, the gzip ratio, posthog-js options, supabase-js defaults, `require-corp` for the API and the 006 flows are Verified; the budgets row is measured (its wasm half is T053); Supabase requests under `require-corp`, Pages headers and other browsers stay Assumed until T045, T044 and T046 |

T047 is ticked on the owner's instruction with SC-006 waiting on T053; every
other open item is user-owned (T044, T045, T046).

---

## Dependencies & execution order

### Phases

- **User-owned (T001–T003)**: start now; T002 needs 003 T001; T003 needs
  003 T005.
- **B (T004–T019)**: T004 → T005; T006, T007 after T005, parallel; T008 →
  T009 (each when `apps/mobile/src` is clean); T010 after T005; T011 after
  T008 and T010; T012–T015 after T005, parallel; T016 after T011; T017 after
  T011–T016; T018 after 006 T011; T019 last.
- **A (T020–T026)**: T020 → T021, T023; T022 after T020 (the table);
  T024 after T020; T025 after T022 and T023; T026 any time after T021.
- **C (T027–T036)**: T027 after T004, T006, T007; T028 after T027; T029–T031
  after T027, parallel; T032 → T033 after T027 (T032 also after T012 for
  the port shape, fakes until then); T034 after T027 and 006 T010; T035
  after T027; T036 after T028–T035.
- **D (T037–T044)**: T037 after T017 and T027; T038–T043 after T036, T023
  (content routes), T022 (rows), T021 (CORS) — T038, T039, T043 need only
  content; T040, T041 need the API; T042 needs T024's fixture path and the
  auth stub; T044 after T038–T043, T001–T003, T025.
- **T045** after T044 (or T037 with `vite preview`) and T002; **T046** after
  T044; **T047** last.

### Blocked by user-owned tasks

| User-owned task | Blocks |
| --- | --- |
| T001 origin and Pages project | T044; the `_headers` origin values in T037 use placeholders until then |
| T002 Supabase redirect URLs, Google origins, Apple Services ID (needs 003 T001) | T045 |
| T003 `WEB_ORIGIN`, `MIN_WEB_VERSION` on the API host (needs 003 T005) | T044's live check |
| 003 T001 dev Supabase project | T045 (T012's unit tests run on a mock) |
| 006 T010 (flows exported) and T011 (copy keys) | T034; T018 ordering |
| T046 Firefox and Safari | plan.md Claims row only |

Nothing else needs an account, a domain or a device: every automated check
runs on the dev Mac with Chromium, the local API and `ss-pg`.

## Parallel examples

```text
# Start (3 lanes + owner):
B: T004 → T005 → T006, T007 | T008 → T009 | T010 | T012, T013, T014, T015
A: T020 → T021, T022, T023, T024 → T025; T026
owner: T001, T002, T003
# After T006/T007 (C on fakes):
C: T027 → T028 | T029, T030, T031 | T032 → T033 | T035
# After T011 (B):
B: T016 → T017 → T018 (after 006 T011) → T019
# After 006 T010:
C: T034 → T036
# After T017, T027, T036 and A:
D: T037 → T038, T039, T040, T041, T042, T043 → T044 → T045 (owner), T046 (owner) → T047
```

## Implementation strategy

1. Fence and style the empty app first (T004–T007), so C can start on
   fakes while B does the risky part.
2. Spike the storage engine early (T010) with a one-day box; the store move
   (T008) does not depend on its outcome.
3. Build the API side in parallel; parity (T025) is the gate for the
   content path.
4. Screens test-first under jsdom; the browser proves only what jsdom
   cannot (T038–T043).
5. **Stop and validate** at T019 (infrastructure) and T036 (screens) before
   the e2e specs; deploy only after every automated check is green.
6. Final walk (T047); hand the origin to 009 T028.

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T004, T005, T019 |
| FR-002 | T027, T030, T032, T038 |
| FR-003 | T027, T028, T036 |
| FR-004 | T028, T038 |
| FR-005 | T006, T007, T036 |
| FR-006 | T007, T029, T043 |
| FR-007 | T018, T031, T035 |
| FR-008 | T004 (favicon, title), T035, T043 |
| FR-009 | T020, T023, T025 |
| FR-010 | T022, T025 |
| FR-011 | T016, T017, T040, T041 |
| FR-012 | T008, T010, T011 |
| FR-013 | T011 (install id), T013, T021 |
| FR-014 | T012 |
| FR-015 | T012, T032, T033 |
| FR-016 | T009, T013, T040 |
| FR-017 | T021, T035, T041 |
| FR-018 | T015 |
| FR-019 | T014 |
| FR-020 | T020, T021, T024 |
| FR-021 | T034 |
| FR-022 | T004, T005, T019, T037 |
| FR-023 | T037, T044 |
| FR-024 | T031 |
| FR-025 | T048 |
| FR-026 | T049 |
| FR-027 | T051 |
| SC-001 | T039 |
| SC-002 | T039 |
| SC-003 | T040 |
| SC-004 | T022, T025 |
| SC-005 | T038 |
| SC-006 | T040 |
| SC-007 | T006, T036 |
| SC-008 | T043, T047 |
| SC-009 | T024 |
| SC-010 | T042 |
| SC-011 | T045 (pending-user) |
| SC-012 | T043 |
| SC-013 | T048, T049 |
| SC-014 | T050 |
| SC-015 | T051 |
| US1 AS1–AS8 | T030 (AS1), T017/T040 (AS2), T028 (AS3–AS6), T029 (AS7), T039 (AS8) |
| US2 AS1–AS6 | T040 (AS1, AS2), T041 (AS3, AS4), T035 (AS5), T025 (AS6) |
| US3 AS1–AS6 | T032 (AS1–AS3), T033 (AS4, AS5), T034 (AS6), T045 (live) |
| US4 AS1–AS6 | T036 (AS1), T038 (AS2), T031/T042 (AS3), T029 (AS4), T006/T036 (AS5), T043 (AS6) |
| US5 AS1–AS2 | T021 (AS1), T024 (AS2) |
| US6 AS1–AS3 | T034 |
| US7 AS1–AS4 | T048 (AS1), T049 (AS2, AS4), T050 (AS3) |
| Edge: headers missing, unsupported browser, second tab | T010, T011, T035 |
| Edge: storage cleared or evicted | T011 (`persist`), by design (ADR-0011) |
| Edge: first visit offline | T016, T035 |
| Edge: track added while offline | T016, T031 |
| Edge: bank version changes mid-session | T016, T041 |
| Edge: OAuth return without a code | T032 |
| Edge: session expired while offline | T009 (engine), T013 |
| Edge: signing in to a different account | T052 |
| Edge: reload between select and Check | T039 |
| Edge: reload on keep-which | T017, T033 |
| Edge: digits typed in a text field | T028 |
| Edge: focus after Check | T028 |
| Edge: update required | T021, T035, T041 |
| Edge: time zone change; tab across midnight | T014, T017 (`useAppView` unchanged) |
| Edge: onboarding back button | T030 |
| Edge: deep link to a guarded route; not found | T027 |
| Edge: large bundle on a slow connection | T035 (loading line), T040 (sizes) |
| Edge: API down at first visit | T016, T035 |
| Edge: payer-signal edge cases | T034 |
| Decision 3 (store move keeps mobile green) | T008, T009 |
| Decision 7 (keep-which survives reload) | T033 |
| 009 T028 hand-off | T044 |
