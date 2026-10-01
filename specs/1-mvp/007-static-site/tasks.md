# Tasks: Static Site

**Input**: `specs/1-mvp/007-static-site/` — [spec.md](./spec.md),
[plan.md](./plan.md), [research.md](./research.md),
[contracts/api.md](./contracts/api.md)

**Status**: Approved 2026-09-29

**Tests**: included. SC-001, SC-002 and SC-004 are automated; SC-003 and
SC-006 run in Playwright; SC-005 and SC-008 are recorded walk-throughs;
SC-007 runs against the live site. Every task names its **Verify** step
(CLAUDE.md).

**Rules**: work on `main`, one commit per finished task. Tick a task only
after its **Verify** step passes. If a task has to diverge from the spec,
update `spec.md` in place first. When a task turns an Assumed row in
plan.md Claims into a measurement, update that row in place. Do not run
`pnpm install` while another lane is editing `pnpm-lock.yaml`; T006 owns the
lockfile change for this feature.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an
  unfinished task)
- **[Story]**: the spec user story (US1–US4) the task serves
- **User-owned**: needs an account, a domain, a payment or a decision only
  the user can make; the tasks it blocks are named in the task

## Path conventions

pnpm workspace: `apps/site/` (new Astro package, name `site`),
`apps/mobile/` (Expo app). Go service in `api/`; Go commands run with
`go -C api …`. Site commands run with `pnpm --filter site <script>`. Site
screenshots go under `/tmp/site-shots/`. Server checks use
`psql "$DATABASE_URL"`. The local API runs as in 003 quickstart step 1 plus
`SITE_URL=http://localhost:4321`; the site dev server runs with
`PUBLIC_API_URL=http://localhost:8080`.

## File ownership (for parallel agents)

| Owner | Files | Tasks |
| --- | --- | --- |
| Site scaffold | `apps/site/{package.json,astro.config.mjs,tsconfig.json,lighthouserc.json,.env.example}`, `apps/site/public/**`, `apps/site/scripts/**`, `apps/site/src/{styles,layouts,components}/**`, `pnpm-lock.yaml` | T006–T008 |
| Site pages | `apps/site/src/pages/**` | T009–T014 |
| API | `api/db/migrations/0000N_beta_signup.sql`, `api/db/queries/beta.sql`, `api/db/sqlc/**`, `api/beta.go`, `api/beta_test.go`, `api/delete_learner.go`, `api/delete_learner_test.go`, `api/main.go` (`SITE_URL`, command switch), `api/handlers.go` (`routes()` only) | T015–T017 |
| Mobile link | `apps/mobile/src/config.ts`, `apps/mobile/src/screens/Profile.tsx`, `apps/mobile/test/app.test.tsx` | T018 |
| Checks and deploy | `apps/site/lighthouserc.json` (thresholds only), `specs/1-mvp/stage.md` (one Claims row), this file | T019–T023 |

Site scaffold and API start at once. Site pages start after T007. Mobile
link is independent. User-owned tasks T001–T005 start now; they have lead
time and block only what they name.

---

## Phase 1: User-owned setup (start now, in parallel with everything)

**Purpose**: the domain, the host account, the legal inputs and the support
mailbox. Nothing in Phases 2–5 waits on these; they block the live checks
and the final publish.

- [ ] T001 **User-owned.** Register the domain (README.md:32-33 still asks for it) and decide the two origins: the site (`https://<domain>`) and the API (`https://api.<domain>`, or whatever 003 T005's host allows). Write the site origin into `apps/site/astro.config.mjs` (`SITE_URL`), `apps/site/public/robots.txt` and `apps/mobile/src/config.ts`; write the API origin into `apps/site/public/_headers` (`form-action`) and `apps/site/.env.example`. **Blocks**: T021, T022. **Verify**: `grep -rn "skillstreak.invalid" apps/site apps/mobile/src` returns nothing; `dig +short <domain>` answers once T002 attaches it. *Pending user (2026-09-29)*: placeholders in place — `SITE_URL` in `apps/site/astro.config.mjs`, the `Sitemap:` line in `public/robots.txt`, `https://api.skillstreak.invalid` as the `form-action` origin in `public/_headers`, `.env.example`; the mobile constant is created by 011's copy of T018. T022's row was done without the domain (it needs none).
- [ ] T002 **User-owned.** Create the Cloudflare account and the Pages project `skillstreak-site` (Free plan); run `pnpm --filter site exec wrangler login` once on the Mac; attach the custom domain from T001 in the Pages dashboard. **Blocks**: T021. **Verify**: `pnpm --filter site exec wrangler pages project list` shows `skillstreak-site`; after the domain is attached, `curl -sI https://<domain>/` returns a Cloudflare response (any status) over HTTPS. *Pending user (2026-09-29)*: `wrangler@4.143.1` is installed in `apps/site` and the `deploy` script is `wrangler pages deploy dist --project-name skillstreak-site`.
- [ ] T003 **User-owned.** Legal review of `/privacy` and `/terms` (after T010 and T011 exist): supply the controller's name and contact, the Supabase project region, the API host region, PostHog EU's region for the policy text, the minimum age line, the governing law and venue, whether a postal line is needed on `/support`, and whether the 30-day deletion window stands; have the text reviewed by someone qualified, or record in this task that it was published without review by the user's choice. Then set `draft: false` in both pages' front matter and, if 004 has shipped, confirm inventory row 12 is filled (T010). **Blocks**: T022 (publishing the final text) and 009's store listings. **Verify**: both pages render without the draft line; every "(T003)" placeholder in plan.md's inventory and terms checklist is replaced by the final value in place; the plan.md Claims row "PostHog Cloud EU is hosted in Frankfurt" is Verified or corrected. *Pending user (2026-09-29)*: both pages exist as drafts (T010, T011) with `draft = true` in their front matter and every owner input marked `(T003: …)` in the text: controller name and contact, Supabase region, API host and region, PostHog region, minimum age (privacy "Age", terms 2), governing law and venue (terms 7), mail provider (privacy 10), postal line slot (`support.astro` comment). The founder's name is `FOUNDER_NAME` in `Footer.astro`. Row 12 is filled from 004's draft spec; re-read it when 004's push-provider ADR closes.
- [ ] T004 **User-owned.** Create the support mailbox (on the domain from T001, or name the existing address to use) and write it into `apps/site/src/components/Footer.astro`, `support.astro`, `delete-account.astro` and `beta/index.astro`, replacing the `support@skillstreak.invalid` placeholder. **Blocks**: T021. **Verify**: `grep -rn "skillstreak.invalid" apps/site` returns nothing; a test mail to the address arrives. *Pending user (2026-09-29)*: the address is one constant, `SUPPORT_EMAIL` in `apps/site/src/components/Footer.astro`, imported by `support.astro`, `delete-account.astro`, `privacy.astro`, `terms.astro` and `beta/index.astro`; change that one line.
- [x] T005 Record whether the API host from 003 T005 sets `X-Forwarded-For` in plan.md Claims (row "The API host sets `X-Forwarded-For`"). **Blocks**: nothing in this feature. **Verify**: the Claims row reads Verified with the host name and the date. Done 2026-09-30: the host is Fly.io fra (ADR-0015, decided 2026-09-30). Fly's docs say its `http` handler sets `Fly-Client-IP` and appends to `X-Forwarded-For`, whose leftmost value is client-supplied, so the limiter keyed on it could be bypassed by rotating the header. `clientKey` in `api/beta.go` now reads `Fly-Client-IP` first; the new `TestBeta` case "sixth request in a minute from one Fly-Client-IP is dropped whatever X-Forwarded-For says" failed before the change (request 6 stored) and passes after; `go -C api vet ./...` clean. The live forged-header check is in T021.

**Checkpoint**: none of Phases 2–5 depend on this phase.

---

## Phase 2: Foundational — site scaffold, layout, tokens, checks (owner: Site scaffold)

**Purpose**: an Astro package that builds, type-checks, self-hosts its fonts, sets its headers, and can be checked for links and budget before any page has content.

**⚠️ No page work (Phase 3) starts before T007 is done.**

- [x] T006 Create `apps/site/` by hand (no `npm create`, no template): `package.json` with `"name": "site"`, `"private": true`, the scripts from plan.md ("Site", `package.json scripts`), and exact-pinned dependencies `astro@7.3.5`, `@astrojs/sitemap@3.7.4`, `@fontsource/inter@5.3.0`, `@fontsource/jetbrains-mono@5.3.0` and dev dependencies `@astrojs/check@0.9.10`, `typescript@5.9.3`, `@lhci/cli@0.15.1`, `wrangler@4.143.1`; `astro.config.mjs` with `const SITE_URL = 'https://skillstreak.invalid'`, `site: SITE_URL`, `output: 'static'`, `integrations: [sitemap()]`, `build: { inlineStylesheets: 'never' }`; `tsconfig.json` extending `astro/tsconfigs/strict`; `.env.example` with `PUBLIC_API_URL=http://localhost:8080`; a placeholder `src/pages/index.astro` ("SkillStreak"). Then `pnpm install` from the repo root, once, coordinated with the other lanes (this is the only lockfile change in 007). **Verify**: `pnpm --filter site build` exits 0 and writes `apps/site/dist/index.html` and `apps/site/dist/sitemap-index.xml`; `pnpm --filter site check` exits 0; `git status --porcelain pnpm-lock.yaml` shows one modified lockfile and nothing else outside `apps/site/`.
- [x] T007 Create `src/styles/tokens.css` (the `:root` block from `mockups/landing.html:12-42`, base resets, `:focus-visible`, `prefers-reduced-motion` → `transition: none`, `.prose { max-width: 72ch }`; `--text-3` used only in a comment that says "borders and disabled glyphs only"), `src/layouts/Base.astro` (`<html lang="en">`; head with `<title>`, `meta description`, canonical from `Astro.site` + `Astro.url.pathname`, `<link rel="icon" href="/favicon.svg" type="image/svg+xml">`, the six Fontsource CSS imports, `tokens.css`; `<header>`, `<main>`, `<footer>` landmarks; props `title`, `description`, `noindex?`), `src/components/Header.astro` (mark `▚` + "SkillStreak"; nav links `support`, `beta`), `src/components/Footer.astro` ("SkillStreak is run by <name>." with a `FOUNDER_NAME` placeholder constant, then three separate anchors privacy, terms, support, and the support address placeholder `support@skillstreak.invalid`), `public/favicon.svg` (the SVG from `mockups/landing.html:7` as a file), `public/robots.txt`, `public/_headers` (plan.md "Site", `_headers`, with `<API origin>` as a placeholder), `src/pages/404.astro`. **Verify**: `pnpm --filter site build` exits 0; `grep -c "<style" apps/site/dist/index.html` is 0 (turns the plan.md Claims row "`build.inlineStylesheets: 'never'`…" to Verified, or records the `'unsafe-inline'` fallback in `_headers` and the row); `ls apps/site/dist/_astro/*.woff2 | wc -l` is at least 6 and every `@font-face` in `dist/_astro/*.css` has a `unicode-range` (turns the `@fontsource` Claims row to Verified); `dist/404.html`, `dist/favicon.svg`, `dist/robots.txt`, `dist/_headers` exist; `pnpm --filter site check` exits 0.
- [x] T008 [P] Create `scripts/check-links.mjs` per plan.md ("Site", `check-links.mjs`) with no dependencies, and `lighthouserc.json` per plan.md (`staticDistDir`, `numberOfRuns: 3`, the SC-001 assertions). Add a deliberate broken link to a scratch page, run, remove it. **Verify**: `pnpm --filter site links` exits 1 naming the broken link while it is present and 0 after; `pnpm --filter site lhci` runs against the T007 build and exits 0 or reports only assertions this scaffold cannot yet meet (a placeholder page with one `h1` should pass; record any failing assertion here with its number before moving on). Records in plan.md Claims whether `staticDistDir` discovered `404.html` and `index.html` on its own (row "lhci `staticDistDir` audits every HTML file"). *Done 2026-09-29*: `links` named `scratch/index.html: broken internal link /nowhere/` while present; on the scaffold it still exits 1 for the header and footer targets (`/support/`, `/beta/`, `/privacy/`, `/terms/`) that Phase 3 creates, so the "0 after" half is confirmed at T009. `lhci` (with `CHROME_PATH` set to the Playwright Chrome for Testing binary) first failed one assertion, `404.html` `categories:seo` 0.66, because the 404 page carried `noindex`, which the spec never asked for; removed, and the rerun passed all assertions on both pages (404: performance 0.99, accessibility 1, best-practices 1, seo 1; total 117,395 B, fonts 92,364 B, script 0, third-party 0).

**Checkpoint**: an empty site that builds, type-checks, self-hosts fonts, sets headers and is measurable.

---

## Phase 3: User Stories 1, 3 and 4 — the pages (owner: Site pages)

**Goal**: every public page with its final structure and copy (legal copy as reviewed drafts).

**Independent Test**: spec US1, US3 and US4 independent tests.

- [x] T009 [US1] Create `src/components/QuestionCard.astro` and `src/components/Devices.astro`, and write `src/pages/index.astro` per spec FR-003 and plan.md ("Landing content"): claim, sub-line naming the daily 3-minute session and Learn / Refresh / Polish, "Join the beta" → `/beta`, the card for `kubernetes-L2-01-debugging-pods-q02` (stem from `content/kubernetes/kubernetes-L2-01-debugging-pods.md:78`, four options per research.md section 9, keycaps `1`–`4`, hidden exit line, an HTML comment naming the question id and noting the pick rendition), the three devices each with its own fragment (dots, ghost strip, week cells as `mockups/landing.html:353-377`), the teams line → `/beta?src=team`, and the footer. The card's `<script>`: click or keys `1`–`4` reveal the correct option, mark a wrong pick, show `✔ exit 0` / `✘ exit 1`, reset after 2.6 s; no fetch, no storage. No pricing link, no store badges, no numbers about learners, no track count. Captions use `--text-2`. **Verify**: `pnpm --filter site build && pnpm --filter site links` exit 0; `grep -c "kubernetes-L2-01-debugging-pods-q02" apps/site/dist/index.html` is at least 1; `grep -ci "pricing\|testimonial\|trusted by" apps/site/dist/index.html` is 0; Playwright at 1280×800 and 360×800: `scrollWidth <= innerWidth`, the FR-003 order in the DOM (`h1`, card, beta link, devices, teams line, footer), and pressing `1` shows the exit line with zero requests after load and `localStorage.length === 0` (FR-016); with `javaScriptEnabled: false` the stem, the four options and the beta link are visible (US1 AS3); screenshots saved to `/tmp/site-shots/index-{1280,360}.png`. *Done 2026-09-29*: the markdown source left the tree at commit `61db49d` (010 cutover), so the stem is copied from `git show 61db49d^:content/kubernetes/kubernetes-L2-01-debugging-pods.md` and the page comment records that. Astro inlined the card script into the HTML, which the CSP forbids; `vite.build.assetsInlineLimit: 0` in `astro.config.mjs` makes it an external 887 B file (566 B gzipped). The devices are three hairline-separated rows, not three identical cards (FR-004). Playwright: scrollWidth 1265/1280 and 345/360, DOM order `H1, #demo, a.btn-cta, section.devices, p.teams, footer`, key `1` shows `✘ exit 1 (0.51s)` with 0 requests after load, `localStorage.length` 0, no cookie, every request on the site origin, no console message; without JavaScript the stem, 4 options and the beta link are visible. `links` still lists the header and footer targets until T010–T014 exist; it exits 0 at T014.
- [x] T010 [US3] Write `src/components/Legal.astro` (h1, "Last updated <date>", the draft line while `draft`, `.prose`) and `src/pages/privacy.astro` with front matter `updated`, `draft: true`, and one section per row of plan.md "Data inventory" in plain English (what, why, where and who, how long, how to delete), plus the sections listed under the table (controller with `(T003)` placeholders, rights, no selling or advertising, age, deletion paths, analytics on by default with the two events and "no IP address stored"). Row 12 (004): if 004's spec exists when this task runs, fill it from that spec; otherwise write the row as "Reminders: not yet available; this section is updated when reminders ship" and leave a `TODO-004` comment. **Verify**: build and links exit 0; a table in this file's Final check maps inventory rows 1–12 and each listed extra section to a heading or sentence on the page (SC-005 first half); `grep -c "Last updated" apps/site/dist/privacy/index.html` is 1; Playwright at 360 px: no horizontal scroll; screenshot saved. *Done 2026-09-29*: 004's spec exists (draft), so row 12 is filled from 004 FR-012/FR-014 and `push_token` in its data-model, in plan.md and on the page; build, check and links exit 0 (8 pages); "Last updated" once; scrollWidth 345/360 and 1265/1280; `/tmp/site-shots/privacy-{360,1280}.png`. Mapping table in the Final check.
- [x] T011 [P] [US3] Write `src/pages/terms.astro` with front matter `updated`, `draft: true`, and one section per item of plan.md "Terms checklist", `(T003)` placeholders where the checklist says so. **Verify**: build and links exit 0; the Final check table maps checklist items 1–7 to headings (SC-005 second half); "Last updated" present once; Playwright at 360 px: no horizontal scroll; screenshot saved. *Done 2026-09-29*: seven numbered sections; "Last updated" once; scrollWidth 345/360; `/tmp/site-shots/terms-{360,1280}.png`.
- [x] T012 [P] [US4] Write `src/pages/support.astro` per spec FR-008: the support address as text and `mailto:` (placeholder `support@skillstreak.invalid` until T004), what to include, the reply-time line, the four short answers (sync and optional sign-in; delete the account → `/delete-account`; off the beta list; report a wrong question by its id), links to `/privacy` and `/terms`, and a commented slot for the postal line T003 may require. **Verify**: build and links exit 0; `grep -c "mailto:" apps/site/dist/support/index.html` is at least 1; `grep -c 'href="/delete-account' apps/site/dist/support/index.html` is at least 1; Playwright at 360 px: no horizontal scroll; screenshot saved. *Done 2026-09-29*: the address is one constant, `SUPPORT_EMAIL` in `Footer.astro`, imported by every page that shows it, so T004 edits one line; `mailto:` 2 on the page, `/delete-account/` link 1; scrollWidth 345/360; `/tmp/site-shots/support-{360,1280}.png`.
- [x] T013 [P] [US4] Write `src/pages/delete-account.astro` per spec FR-009: in-app path (Profile › Account › Delete account, two confirmations), email path (from the sign-in email, subject "Delete my account"), what is deleted at once and for good, that PostHog deletion is requested, that nothing is kept, on-device data ends with uninstall, and the 30-day / normally 7-day line. Only about deletion; no other topics. **Verify**: build and links exit 0; the page's `<h1>` contains "Delete"; `grep -ci "posthog" apps/site/dist/delete-account/index.html` is at least 1; Playwright at 360 px: no horizontal scroll; screenshot saved. *Done 2026-09-29*: `<h1>Delete your account</h1>`, PostHog named once; scrollWidth 345/360; `/tmp/site-shots/delete-account-{360,1280}.png`.
- [x] T014 [US2] Write `src/pages/beta/index.astro` and `src/pages/beta/done.astro` per spec FR-010: the form (`method="post"`, `action={PUBLIC_API_URL + '/v1/beta/signup'}` with a front-matter throw if `PUBLIC_API_URL` is unset, `enctype` default, email input `type="email" required autocomplete="email"`, the honeypot `website` field hidden with CSS and `tabindex="-1" autocomplete="off" aria-hidden="true"`, hidden `source` input, one submit button), the purpose line with the `/privacy` link and the support address, the hidden error line, and a `<script>` that fills `source` from `?src=` and unhides the error line when `?error=1`. `done.astro` says an invite will come by email, links `/`, and passes `noindex` to the layout. **Verify**: `PUBLIC_API_URL=http://localhost:8080 pnpm --filter site build` exits 0 and an unset `PUBLIC_API_URL` makes the build fail with a message naming the variable; `grep -c 'name="robots" content="noindex"' apps/site/dist/beta/done/index.html` is 1; `grep -c 'action="http://localhost:8080/v1/beta/signup"' apps/site/dist/beta/index.html` is 1; Playwright: `/beta?src=team` sets the hidden input to `team`, `/beta?error=1` shows the error line, plain `/beta` hides it; at 360 px no horizontal scroll; screenshots saved. The end-to-end submit is T020. *Done 2026-09-29*: build with `PUBLIC_API_URL=http://localhost:8080` exits 0 and the `action` is `http://localhost:8080/v1/beta/signup`; an unset variable fails the build with `PUBLIC_API_URL is not set: the beta form needs the API origin at build time`; `noindex` meta once on `/beta/done/`; the page script is an external file. Playwright: `?src=team` → `team`, `?src=Bad!Junk` → empty (the script applies the same `[a-z0-9-]{1,32}` rule as the API), `?error=1` shows the line, plain hides it, and with JavaScript off the line stays hidden while the form and email field show; honeypot at x = -10,000 px with `aria-hidden`, `tabindex=-1`, `autocomplete=off`; scrollWidth 360/360 and 1280/1280; `/tmp/site-shots/beta-{360,1280}.png`, `beta-done-{360,1280}.png`. `links` exits 0 over all 8 pages (closes the T008/T009 note).

**Checkpoint**: every page exists with final structure; legal pages are marked drafts.

---

## Phase 4: User Story 2 and founder deletion — API (owner: API; parallel with Phases 2–3)

**Purpose**: the one form route, its table, its config, and the founder-run deletion command. Hermetic tests with Docker Postgres.

- [x] T015 [US2] Add `api/db/migrations/0000N_beta_signup.sql` (N = the next free number at run time; check `ls api/db/migrations/`) with the table from contracts/api.md and RLS enabled with no policies; add `api/db/queries/beta.sql` with `InsertBetaSignup :execrows` (`ON CONFLICT (email) DO NOTHING`; the row count tells `stored` from `duplicate` in the contract's log line) and `DeleteBetaSignup :exec`; regenerate `api/db/sqlc/`. Extend `TestMigrations` (in `api/main_test.go`): after `Up`, `beta_signup` exists with columns exactly `email, source, created_at` and `relrowsecurity` true. **Verify**: `sqlc generate -f api/sqlc.yaml` leaves `git status --porcelain api/db/sqlc` empty on a second run; `go -C api test -run TestMigrations ./...` passes. *Done 2026-09-29*: N = 00004 (00001–00003 present; 004's planned `00004_streak_push.sql` has not landed and takes the next free number when it does). The table also carries `CHECK` constraints for a lower-cased non-empty email and the `source` slug rule. Second `sqlc generate` left `api/db/sqlc` unchanged; `TestMigrations` passes with the new table and column list.
- [x] T016 [US2] Create `api/beta_test.go` before the handler (testcontainers, `httptest`, `SITE_URL=http://site.test`): valid `email=Someone%40Example.com` → 303 to `http://site.test/beta/done` and one row `someone@example.com`; the same email twice more → 303 done, still one row; `email=nope` → 303 to `http://site.test/beta?error=1`, no row; `website=x` → 303 done, no row; six requests from one `X-Forwarded-For` within the window → the sixth is 303 done with no row while the first five stored (use distinct emails); the same six with no header from one `RemoteAddr` behave the same; `source=Team!` → row with `source` NULL; `source=team` → `team`; a 5 KiB body → 413; `Content-Type: application/json` → 415; the request log line contains no email; `information_schema.columns` for `beta_signup` has no column named like `ip`, `addr`, `agent`, `learner`. Also create `api/delete_learner_test.go`: seed `auth.users` and a learner with rows and two installs as 005's delete tests do; `delete-learner --dry-run <email>` prints the id, days done and 2 installs and changes no row; `delete-learner <email>` leaves 0 rows in every table with a cascading `learner_id` FK, marks both installs erased, and the stubbed Supabase admin and PostHog endpoints each received one call; an unknown email exits non-zero with "no user". **Verify**: `go -C api test -run 'TestBeta|TestDeleteLearner' ./...` runs and fails only on the missing handler and command. *Done 2026-09-29*: both files written before the code; `go -C api vet ./...` fails only on `undefined: runDeleteLearner`, `config.SiteURL` (set in `helpers_test.go` for every test server) and the route. `TestDeleteLearner` seeds through `signUp`, `postInstall` and `uploadFixture` as 005's delete tests do.
- [x] T017 [US2] Implement `api/beta.go` (handler and limiter per contracts/api.md), `SiteURL` in `api/main.go` `loadConfig` with the boot check, the `delete-learner` command in `api/delete_learner.go` (email → `auth.users` id as 005's `api exclude` does; then the deletion function `DELETE /v1/me` uses — extract it from `api/handlers.go` into a function taking a learner id if it is not one already; `--dry-run`), and register `POST /v1/beta/signup` in `routes()` outside `authed` and outside the 005 `versionOK` wrapper (if 005's wrapper is not yet on `main`, register it as a plain route and leave a comment for the rebase). **Verify**: `go -C api test ./...` passes in full; `go -C api vet ./...` exits 0; `SITE_URL= go -C api run . serve` exits non-zero naming `SITE_URL`; plan.md Claims row "003's deletion function is callable outside the HTTP handler" is updated to what was done. *Done 2026-09-29*: `go -C api test ./...` ok (TestBeta 9 cases, TestDeleteLearner 3, TestDelete unchanged), vet 0; serve exits 1 with `SITE_URL is not set: the beta form needs the site origin to redirect to`. The limiter runs after the honeypot and before validation, so invalid submits count against the 5-per-minute limit too. 005's `versionOK` is a per-handler call, not a wrapper, so the route is a plain `HandleFunc` that never calls it. Database errors are logged as the Postgres error class only, never the message, since a message could echo the row.

**Checkpoint**: the route and the command work against Docker Postgres.

---

## Phase 5: Mobile link (owner: Mobile link; independent)

- [x] T018 [P] [US3] (done by 011 T029, commit noted in 011 tasks.md) Create `apps/mobile/src/config.ts` exporting `SITE_URL = 'https://skillstreak.invalid'` (T001 replaces it) and add a `privacy` row to `apps/mobile/src/screens/Profile.tsx` (`testID="profile-privacy"`, calls `Linking.openURL(SITE_URL + '/privacy')`), in the existing row style (1 px rings, no shadows). Case in `apps/mobile/test/app.test.tsx`: pressing the row calls `Linking.openURL` with `https://skillstreak.invalid/privacy`. **Verify**: `pnpm --filter mobile test -- app` passes; `pnpm --filter mobile exec tsc --noEmit` exits 0; on the AVD dev build the row opens the browser (any page; the domain does not resolve yet). *Moved to 011 tasks.md* (2026-09-29): 011 owns `apps/mobile` and carries this task in its own list; nothing under `apps/mobile` was touched by 007. 011 T029 landed it in commit `873460e` ("Profile gains the skin control and the privacy row (closes 007 T018)"); its verification is recorded there.

---

## Phase 6: Checks, deploy, hand-offs (owner: Checks and deploy)

- [x] T019 [US1] Budget and accessibility over the full site: `pnpm --filter site build && pnpm --filter site lhci`. If a threshold fails: first trim fonts (drop the 500 weight where unused, confirm only latin files load), then fix the page; lower a threshold only with the measured number recorded in spec.md SC-001 in place and the reason here. **Verify**: `lhci autorun` exits 0 for all seven pages plus 404 with the SC-001 assertions; the measured total and script sizes for `/` are recorded in plan.md Claims (row "The SC-001 thresholds are reachable…" → Verified with the numbers). *Done 2026-09-29*: first run audited only 5 pages (lhci's default `maxAutodiscoverUrls`), now 20 in `lighthouserc.json`; `/beta/done` scored SEO 0.66 because its required `noindex` fails `is-crawlable`, so `lighthouserc.json` uses an `assertMatrix` that asserts the eight other SEO audits on that page instead of the category, and spec.md SC-001 says so in place. Rerun: all 8 pages, every assertion passes; numbers in plan.md Claims. Only latin woff2 files load (4 on most pages, 6 on `/`).
- [x] T020 [US2] End to end against the local API (T014, T017): API up with `SITE_URL=http://localhost:4321`, site served by `pnpm --filter site dev` (or `astro preview`) with `PUBLIC_API_URL=http://localhost:8080`. Playwright with `javaScriptEnabled: false`: open `/beta?src=team`, submit `Someone@Example.com`, assert the final URL is `http://localhost:4321/beta/done`; then submit `nope` and assert the final URL ends with `/beta?error=1` and the page shows the error line only with JavaScript on (without it the line stays hidden, which is the accepted no-JS limit: the browser's own `type="email"` validation catches it first). **Verify**: `psql` shows one row `someone@example.com` with `source` `team` (note: with JavaScript off the hidden `source` input is empty, so run the `?src=team` case once with JavaScript on and record both); SC-003 recorded here with the date. *Done 2026-09-29 (SC-003)*: throwaway Postgres container `ss-pg-007` on port 5440 (migrated, `auth.users` stub, removed afterwards; `ss-pg` untouched), a static JWKS stub on 8099 for `SUPABASE_URL`, `go run . serve` with `SITE_URL=http://localhost:4321`, site from `astro preview`. Without JavaScript: `/beta/?src=team` + `Someone@Example.com` → final URL `http://localhost:4321/beta/done`, h1 "You're on the list"; `/beta/?error=1` keeps the line hidden. With JavaScript: `/beta/?src=team` + `Team.Person@Example.com` → `/beta/done`; `nope` (form `noValidate` set from the console to get past the browser check) → `http://localhost:4321/beta?error=1` with the error line shown; `someone@example.com` twice more → `/beta/done`. `psql` (via `docker exec`): exactly two rows, `someone@example.com` with `source` NULL (the no-JS case) and `team.person@example.com` with `source` `team`. API log: `stored, stored, invalid, duplicate, duplicate`, no field values.
- [ ] T021 Deploy and live checks, **blocked by T001, T002, T004** (and 003 T005 for the form): `pnpm --filter site check && build && links && lhci`, then `pnpm --filter site deploy`. **Verify**: `curl -sI https://<domain>/` and each of `/privacy`, `/terms`, `/support`, `/delete-account`, `/beta` return 200 with `content-security-policy`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin` and `permissions-policy` headers; `/nope` returns 404; `/beta/done` returns `x-robots-tag: noindex`; `curl -s https://<domain>/sitemap-index.xml` lists the site origin; one real submit from a browser lands on `/beta/done` and `psql` on production shows the row, then delete it with the founder command (SC-007); six `curl` form posts to the production `/v1/beta/signup` within a minute, each with a forged `Fly-Client-IP` and a different forged `X-Forwarded-For`, leave the sixth unstored (plan.md Claims row "The API host sets `X-Forwarded-For`": Fly overwrites a client-sent `Fly-Client-IP`); plan.md Claims rows "`wrangler pages deploy …`" and "Cloudflare Pages honours a `_headers` file" → Verified with the date; if 003 T005 is still open, record the site as live with `/beta` returning the browser's connection error and re-run the submit when the API is up. *Pending user (2026-09-29)*: blocked by T001 (domain), T002 (Cloudflare account and `wrangler login`) and T004 (mailbox); the local equivalents are done — `check`, `build`, `links` and `lhci` all exit 0 on the current tree, `dist/_headers` carries the FR-014 headers, and the submit ran against the local API at T020. Run the deploy with `PUBLIC_API_URL=<API origin> pnpm --filter site build` first.
- [x] T022 Update the stage claim, **blocked by T003 for the final text, not for the row**: in `specs/1-mvp/stage.md` Claims, replace the row `| App stores require privacy policy and support URLs | Assumed; verify when `007` is specced |` with `| App stores require a privacy policy URL (both stores), a support URL with contact details (Apple), the privacy link inside the app (both), and a web page for account-deletion requests (Google Play) | Verified: 007 research.md section 1, 2026-09-29; served by `/privacy`, `/support`, `/delete-account` |`. Hand the three URLs to 009 by adding one line under stage.md's 009 candidate entry: "Store URLs from 007: `/privacy`, `/support`, `/delete-account` (Data safety form)". **Verify**: `grep -n "delete-account" specs/1-mvp/stage.md` shows both lines; no other line of stage.md changed (`git diff --stat specs/1-mvp/stage.md` shows 2 insertions, 1 deletion). *Done 2026-09-29*: `grep` shows lines 142 and 205; `git diff --stat` shows `1 file changed, 2 insertions(+), 1 deletion(-)`. The pages carry their draft line until T003 closes.
- [x] T023 Final check: walk every FR-001…FR-017, SC-001…SC-008, each user story's acceptance scenarios and each edge case in spec.md against the build and the task verifications above, using the coverage table below; write a "Final check" table in this file with one row per item (status pass, pending-user with the blocking task, or gap); include the SC-005 mapping tables from T010 and T011 and the SC-008 banned-tells walk over the screenshots in `/tmp/site-shots/` (one row per tell in FR-004, per page, "absent"). **Verify**: every item traced to a passing task or marked pending-user with its blocking task; any gap becomes a new task here before 007 is called done.
- [x] T024 `/support/` fails `lhci` on 2026-09-30: performance 0.9, CLS 0.195 (three full runs by 009 T017, `CHROME_PATH` = Playwright `chromium-1243` Chrome for Testing 153.0.8010.12, the binary plan.md Claims names); regressed after `b78495f`. `git log b78495f..HEAD -- apps/site` lists only 009's `9410489` (`beta/install.astro`, `_headers`, `lighthouserc.json` matcher), which does not touch `/support/`, so no commit is suspected; the shift is on the page's prose (`largest-contentful-paint-element` is `article.prose > p`), most likely the Inter font swap. Every other page, including `/beta/install/`, passes. **Verify**: `pnpm --filter site lhci` exits 0 with `/support/` performance at 0.95 or above on three runs. *Done 2026-09-30*: reproduced on the same binary: `lhci` gave `/support/` performance 0.9 and CLS 0.195 on two of three runs and 1 / 0.000 on the third (the race is real, so 009's three failing runs and lhci's best-of-three passing runs are both possible), three direct Lighthouse runs with saved traces gave 0.195 on all three, `/privacy/` and `/terms/` 0.001–0.004. Cause, from the traces: one `LayoutShift` at first paint (35–56 ms) as the four woff2 files finished (25–52 ms); Fontsource's `font-display: swap` painted the system sans first, then Inter replaced it and the "Write to us" paragraph gained one 25 px line at `support@skillstreak.invalid`, moving "Please include:", the `ul` and the next heading down 25 px; the other prose pages wrap the same in both fonts. Fix: `src/styles/fonts.css` (six latin faces, `font-display: optional`) replaces the six Fontsource stylesheets, and each page preloads exactly the faces it renders (four in `Base.astro`, the 500s through its `head` slot on `/` and `/beta/install/`), because `optional` alone made Chrome keep the fallback on some loads (verified on a build without the preloads: the paragraph rendered two lines in Lighthouse and three under puppeteer). After: `check`, `build`, `links`, `lhci` all exit 0; `lhci` 9 pages × 3 runs, every run performance 1 and CLS 0, `/support/` 1 / 0.000 on all three (total 97,442 B, CSS 2,481 B; was 16.4 KB of `Base.*.css` before); a puppeteer probe with the same Chrome on `/`, `/support/`, `/beta/install/` and `/privacy/` measured rendered text at the Inter and JetBrains Mono widths (e.g. the address 190.08 px, Inter 190.07, fallback 182.97) with the 500 faces loaded only where preloaded and an empty console after 3.5 s on every page. plan.md "Fonts" and the two font Claims rows carry the final values.

---

## Dependencies & execution order

### Phases

- **User-owned (T001–T005)**: start now; block only T021, T022 and the final legal text as stated.
- **Site scaffold (T006–T008)**: T006 → T007; T008 after T006, parallel with T007.
- **Site pages (T009–T014)**: after T007; T009 first (it defines the card and devices), then T010–T014 in any order; T010 and T011 before T003's review.
- **API (T015–T017)**: T015 → T016 → T017; parallel with Phases 2–3.
- **Mobile link (T018)**: any time.
- **Checks (T019–T023)**: T019 after T014; T020 after T014 and T017; T021 after T019, T020 and the user-owned tasks; T022 after T021 (the row can be updated earlier since the research is done); T023 last.

### Blocked by user-owned tasks

| User-owned task | Blocks |
| --- | --- |
| T001 domain and origins | T021, T022 |
| T002 Cloudflare account and project | T021 |
| T003 legal review | final text on `/privacy`, `/terms`; 009 store listings |
| T004 support mailbox | T021 |
| T005 `X-Forwarded-For` | nothing; a Claims row |
| 003 T005 API host | the live form in T021 |

Everything else (T006–T020, T023) runs without any outside account.

## Parallel examples

```text
# Start (3 agents + user):
Site scaffold T006 → T007, T008    API T015 → T016 → T017    Mobile T018    User T001–T005

# After T007:
Site pages T009 → T010, T011, T012, T013, T014 (one agent, or split T010–T013 across two)

# After T014 and T017:
T019 budget    T020 end-to-end

# After the user-owned tasks:
T021 deploy → T022 stage row → T023 final check
```

## Implementation strategy

1. Scaffold and API in parallel: a measurable empty site and a tested route.
2. Pages, landing first, then legal drafts, support, deletion, beta.
3. Budget and end-to-end locally. **Stop and validate** with T019 and T020.
4. Hand the legal drafts to the user (T003) and deploy to the `*.pages.dev`
   URL as soon as T002 exists, even before the domain.
5. Final walk (T023); hand the URLs to 009 (T022).

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T007, T008, T009–T014 |
| FR-002 | T009, T014, T019 (script size), T020 (no-JS submit) |
| FR-003 | T009 |
| FR-004 | T007, T009, T023 (tells walk) |
| FR-005 | T007 (fonts), T019 (third-party count 0) |
| FR-006 | T010, T018 (in-app link), T003 |
| FR-007 | T011, T003 |
| FR-008 | T012, T004 |
| FR-009 | T013, T016, T017 (`delete-learner`) |
| FR-010 | T014, T020 |
| FR-011 | T015, T016, T017 |
| FR-012 | T012 (how to get off the list), T015 (`DeleteBetaSignup`), plan.md "Founder-run commands" |
| FR-013 | T006, T007, T008, T019 |
| FR-014 | T007 (`_headers`, robots, 404), T014 (noindex), T021 |
| FR-015 | T007 (landmarks, focus), T019 (accessibility 1.0) |
| FR-016 | T009 |
| FR-017 | T010, T011, T003 |
| SC-001 | T008, T019 |
| SC-002 | T006, T007, T008 |
| SC-003 | T020 |
| SC-004 | T016, T017 |
| SC-005 | T010, T011, T023 |
| SC-006 | T009–T014 (per-page Playwright), T023 |
| SC-007 | T021 |
| SC-008 | T023 |
| US1 AS1–AS4 | T009, T019 |
| US2 AS1–AS6 | T012 (AS6), T014, T016, T020 |
| US3 AS1–AS5 | T010, T011, T013, T003 |
| US4 AS1–AS3 | T012, T013, T017 |
| Edge: API down at submit | T014 (support address under the form) |
| Edge: `SITE_URL` misconfigured | T021 (live submit) |
| Edge: bots | T016, T017 |
| Edge: submit before the API is deployed | T021 (dependency note) |
| Edge: case and whitespace | T016 |
| Edge: `?src=` junk | T016 |
| Edge: legal text changes | T010, T011 (`updated`) |
| Edge: review not done before launch | T010, T011 (draft line), T003 |
| Edge: JavaScript disabled | T009, T020 |
| Edge: reduced motion | T007 |
| Edge: reviewer before custom domain | T021 |

## Final check (T023, 2026-09-29)

Every item of spec.md walked against the build at commit `b78495f` and the
task records above. Status: **pass** (verified, with the task that holds the
evidence), **pending-user** (blocked by a user-owned task), **pending-011**
(the one task 011 owns), or **gap**.

### Functional requirements

| Item | Status | Evidence |
| --- | --- | --- |
| FR-001 pages, head tags, sitemap, robots, 404, noindex on done | pass | T007, T014: `links` checks title, description, canonical, favicon and one `h1` on all 8 pages; `dist/sitemap-index.xml`, `robots.txt`, `404.html`; `noindex` meta on `/beta/done` |
| FR-002 static, usable without JavaScript, two scripts under 10 KB | pass | T009, T014, T019, T020: two external scripts, 1,239 B + 577 B uncompressed; no-JS card, links and form submit verified in Playwright |
| FR-003 landing order and content, real question, no prices/badges/counts | pass | T009: DOM order `h1, card, beta link, devices, teams line, footer`; question id in a comment; `grep -ci "pricing\|testimonial\|trusted by"` 0; no store badge, learner count or track count on the page |
| FR-004 tokens, fonts, rings, motion, `--text-3` never readable, banned tells | pass | T007 tokens copied from the mockup; transitions 150 ms only; `prefers-reduced-motion` → `transition: none`; `--text-3` used by no rule; tells walk below |
| FR-005 every request same-origin, no cookie, no third party | pass | T009 (all resource origins = site origin, `document.cookie` empty), T019 (`resource-summary:third-party:count` 0 on all 8 pages) |
| FR-006 privacy policy content | pass (draft) | T010 mapping below; `(T003)` placeholders remain by design until the review; in-app link pending-011 (T018) |
| FR-007 terms content | pass (draft) | T011 mapping below |
| FR-008 support page | pass | T012: address as text and `mailto:`, what to include, reply time, four answers, links to privacy and terms, commented postal slot |
| FR-009 deletion page and founder command | pass | T013 page; T016/T017 `api delete-learner` with `--dry-run`, tested against Docker Postgres |
| FR-010 form fields, transport, purpose line, error line, done page | pass | T014, T020 |
| FR-011 route behaviour | pass | T016/T017: 9 `TestBeta` cases green |
| FR-012 founder reads and prunes with psql; team count reported single-sourced | pass | contracts/api.md and plan.md "Founder-run commands" hold the queries; `DeleteBetaSignup` exists; the checkpoint report reads `SELECT source, count(*) …` by hand next to 005's figures (no code in 005's report changed) |
| FR-013 package, pinned deps, four checks exit 0 | pass | T006–T008, T019: `check`, `build`, `links`, `lhci` exit 0 on the tree at `b78495f` with `PUBLIC_API_URL` set |
| FR-014 HTTPS host, headers, 404, robots, sitemap, noindex | pending-user | `dist/_headers` carries the four headers and the `X-Robots-Tag`; live check is T021 (T001, T002, T004) |
| FR-015 landmarks, one `h1`, focus ring, contrast, keyboard card | pass | T007 layout (`header`, `nav`, `main`, `footer`), `:focus-visible` ring; T019 accessibility 1.0 on all pages (contrast audit included); options are `<button>`s |
| FR-016 card sends and stores nothing | pass | T009: 0 requests after load, `localStorage.length` 0, `sessionStorage.length` 0 |
| FR-017 last-updated date, draft line | pass | T010, T011: `updated = '2026-09-29'` equals the date of the commits that created the pages; `draft: true` shows the line |

### Success criteria

| Item | Status | Evidence |
| --- | --- | --- |
| SC-001 Lighthouse budget | pass | T019, all 8 pages, numbers in plan.md Claims; `/beta/done` per spec.md's noindex clause |
| SC-002 check, build, links | pass | T014 record: 0 errors, 8 pages, 0 broken links |
| SC-003 no-JS submit stores the row | pass | T020 |
| SC-004 API tests | pass | T017: `go -C api test ./...` green |
| SC-005 inventory and checklist mapping | pass | tables below |
| SC-006 viewports | pass | T009–T014: every page 360 and 1280 with `scrollWidth <= innerWidth`; `/` order visible in `/tmp/site-shots/index-{360,1280}.png` |
| SC-007 live checks | pending-user | T021 |
| SC-008 banned-tells walk | pass | table below |

### User stories

| Item | Status | Evidence |
| --- | --- | --- |
| US1 AS1 order, no horizontal scroll | pass | T009 |
| US1 AS2 keyboard verdict, no request | pass | T009 (`✘ exit 1 (0.51s)` on key `1`, 0 requests) |
| US1 AS3 no JavaScript: card and beta link visible | pass | T009 |
| US1 AS4 every request same-origin | pass | T009, T019 |
| US2 AS1 valid email → done, one lower-cased row with time | pass | T016, T020 |
| US2 AS2 repeat → done, still one row | pass | T016, T020 |
| US2 AS3 `?src=team` → `source` team | pass | T014, T020 (JavaScript on) |
| US2 AS4 invalid → `/beta?error=1`, no row | pass | T016, T020 |
| US2 AS5 no JavaScript: AS1, AS2, AS4 hold; AS3 source not captured | pass | T020: `someone@example.com` stored with `source` NULL from the no-JS submit |
| US2 AS6 off the list via `/support` | pass | T012 answer, `DeleteBetaSignup` and the psql line in contracts |
| US3 AS1 inventory rows covered | pass | mapping below |
| US3 AS2 analytics section: on by default, PostHog EU, two events, no personal data | pass | `/privacy` section 7 |
| US3 AS3 deletion paths on privacy and deletion page | pass | `/privacy` "Deleting your data", `/delete-account` |
| US3 AS4 checklist covered | pass | mapping below |
| US3 AS5 last updated equals last commit date | pass | T010, T011 |
| US4 AS1 support content | pass | T012 |
| US4 AS2 deletion content | pass | T013 |
| US4 AS3 founder commands, no new UI | pass | plan.md "Founder-run commands", T017 |

### Edge cases

| Edge case | Status | Evidence |
| --- | --- | --- |
| API down at submit | pass | `/beta` note under the form names the support address |
| `SITE_URL` misconfigured | pending-user | live submit in T021; boot check refuses an empty value (T017) |
| Bots | pass | T016 honeypot and limiter cases; key kept in memory only |
| Submit before the API is deployed | pending-user | T021 dependency note |
| Case and whitespace | pass | T016 first case (`  Someone@Example.com ` → one row) |
| `?src=` junk | pass | T016 (`Team!` → NULL) and T014 (page script drops it too) |
| Legal text changes | pass | `updated` front matter, T010/T011 |
| Review not done before launch | pass | draft line visible on both pages until T003 |
| JavaScript disabled | pass | T009, T014, T020 |
| Reduced motion | pass | T007 `tokens.css` |
| Reviewer before custom domain | pending-user | T021 |

### SC-005: data inventory → `/privacy`

| Inventory row | Page section |
| --- | --- |
| 1 install id | "1. The install id" |
| 2 sign-in identity | "2. Sign-in identity" |
| 3 reviews, sessions, tracks | "3. Reviews, sessions and tracks" |
| 4 time zone | "4. Time zone" |
| 5 app version, platform, sync times | "5. App version and platform" |
| 6 install-only done days | "6. Done days without an account" |
| 7 analytics events, SDK properties, no IP | "7. Analytics" |
| 8 payer signals | "8. Interest in a paid version" |
| 9 beta sign-up | "9. The beta sign-up list" |
| 10 support emails | "10. Support emails" |
| 11 site visits | "11. Visiting this website" |
| 12 reminders (004) | "12. Reminders" |
| controller and contact | "Who is responsible" |
| rights | "Your rights" |
| no selling or advertising | "No selling, no advertising" |
| age | "Age" |
| deletion paths | "Deleting your data" |

### SC-005: terms checklist → `/terms`

| Checklist item | Page section |
| --- | --- |
| 1 beta may change or end; founder may close it or remove a tester | "1. This is a beta" |
| 2 who may use it, one account per person | "2. Who may use it" |
| 3 content checked by people, may be wrong, not advice, report via support | "3. The questions" |
| 4 your data, delete any time, privacy policy governs | "4. Your data" |
| 5 not allowed | "5. What is not allowed" |
| 6 no fee, no warranty, liability limited | "6. No fee, no warranty" |
| 7 governing law, venue, contact, last updated | "7. Law and contact" and the "Last updated" line |

### SC-008: banned tells over `/tmp/site-shots/*-{360,1280}.png`

Pages: `/`, `/privacy`, `/terms`, `/support`, `/delete-account`, `/beta`, `/beta/done`, 404. Every cell is **absent** on both widths.

| Tell | `/` | privacy | terms | support | delete | beta | done | 404 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| middle-dot meta chain | absent (uptime line uses spacing, footer uses separate anchors) | absent | absent | absent | absent | absent | absent | absent |
| footer watermark / "built with" | absent | absent | absent | absent | absent | absent | absent | absent |
| phone status bar | absent | absent | absent | absent | absent | absent | absent | absent |
| three or more identical cards in a row | absent (devices are hairline rows) | absent | absent | absent | absent | absent | absent | absent |
| synthetic zigzag chart data | absent (no chart) | absent | absent | absent | absent | absent | absent | absent |
| warning colour on a healthy state | absent (amber only on the freeze cell and the draft notice) | absent (draft notice is a warning state) | absent | absent | absent | absent | absent | absent |
| chrome brighter than content | absent | absent | absent | absent | absent | absent | absent | absent |
| gradient text | absent | absent | absent | absent | absent | absent | absent | absent |
| emoji | absent (glyphs `▚ ❯ ✔ ✘` are text) | absent | absent | absent | absent | absent | absent | absent |
| stock illustration | absent | absent | absent | absent | absent | absent | absent | absent |

No gaps. Open items are the user-owned tasks T001–T005 (and T021 they block)
and T018, which 011 carries.
