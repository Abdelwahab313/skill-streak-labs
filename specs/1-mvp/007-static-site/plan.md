# Implementation Plan: Static Site

**Branch**: `main` (no feature branches) | **Date**: 2026-09-29 | **Spec**: [spec.md](./spec.md)

**Status**: Approved 2026-09-29

**Input**: Feature specification from `specs/1-mvp/007-static-site/spec.md`;
findings in [research.md](./research.md); the API addition in
[contracts/api.md](./contracts/api.md).

## Summary

A new workspace package `apps/site/` holds an Astro 7 static site: seven
pages and a 404, one layout, the Terminal Prestige tokens as CSS variables,
two self-hosted font families from the Fontsource packages, and two small
bundled scripts. The Go API gains one form route, `POST /v1/beta/signup`,
one table and one config value, plus a founder-run `api delete-learner
<email>` command so account deletion requested by email needs no new UI.
The privacy policy and terms are drafted from a data inventory that this
plan writes down from 003, 005 and `stage.md`, and are marked as drafts
until the user's legal review closes. The site is checked locally with
`astro check`, a link and head-tag script, and Lighthouse CI assertions, and
deployed to Cloudflare Pages by direct upload.

## Technical Context

**Site**: Astro 7.3.5 (verified `npm view astro version`, 2026-09-29),
`output: 'static'`. Dev dependencies pinned exactly: `@astrojs/check@0.9.10`,
`@astrojs/sitemap@3.7.4`, `typescript@5.9.3` (`@astrojs/check` peers
`^5.0.0 || ^6.0.0`; TypeScript 7.0.2 is current but outside the range;
verified `npm view`, 2026-09-29), `@fontsource/inter@5.3.0`,
`@fontsource/jetbrains-mono@5.3.0`, `@lhci/cli@0.15.1`, `wrangler@4.143.1`
(all verified `npm view <pkg> version`, 2026-09-29). Node 22.22.3 and pnpm
10.23.0 satisfy Astro's engines (`node >=22.12.0`, `pnpm >=7.1.0`; verified
`npm view astro@7.3.5 engines`, 2026-09-29). No UI framework, no
integration beyond sitemap, no Tailwind.

**API**: as 003 plan.md (Go 1.27, `net/http`, `pgx` v5, `sqlc`, goose,
testcontainers). One migration, one query file, one handler, one command.

**Testing**: `astro check`; `scripts/check-links.mjs` over `dist/`;
`lhci autorun` over `dist/`; Playwright (the repo's `.playwright-mcp` setup)
for the viewport and no-JavaScript checks; Go tests for the route; `curl`
and `psql` for the live checks.

**Scale/Scope**: 1 new package (about 8 pages/components, 1 layout, 1
stylesheet, 2 scripts, 3 config files, 1 check script), 1 migration, 1 query
file, 1 handler file, 1 command, 1 test file, 1 one-line mobile change.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. The site runs no scheduling; the question card is a DOM toggle. |
| II. Thin Go API | Pass. One route that does one `INSERT … ON CONFLICT DO NOTHING` and one redirect; the limiter is a map. `delete-learner` reuses the existing deletion function. |
| III. Content is versioned data | Pass. The landing card names one question by id; the page copies its stem and answer by hand and the comment records the id, so a bank change can be found. |
| IV. Minimal diffs | Pass with notes: no form service, no edge function, no analytics SDK, no UI framework, no CSS framework. Fonts come from two npm packages instead of the Astro Fonts API to avoid a build-time download and a possible experimental flag. Seven dev dependencies, each named to a check or the build. |
| V. Verified or assumed | Pass. Claims table below. |

## Design

### Site (`apps/site/`)

```text
apps/site/
├── package.json               # name "site"; scripts: dev, build, check, links, lhci, deploy
├── astro.config.mjs           # site: SITE_URL constant; output 'static'; sitemap(); build.inlineStylesheets 'never'
├── tsconfig.json              # extends astro/tsconfigs/strict
├── lighthouserc.json          # collect.staticDistDir './dist', numberOfRuns 3; assertions per SC-001
├── public/
│   ├── favicon.svg            # the mark from 16fc8d5:mockups/landing.html:7, as a file
│   ├── robots.txt             # User-agent: *  Allow: /  Sitemap: <SITE_URL>/sitemap-index.xml
│   └── _headers               # FR-014 headers for every path
├── scripts/check-links.mjs    # SC-002: internal links resolve; head tags present
└── src/
    ├── styles/fonts.css       # six @font-face rules, latin woff2 from the Fontsource packages, font-display optional
    ├── styles/tokens.css      # :root variables from 16fc8d5:mockups/landing.html:12-42; base rules; reduced motion
    ├── layouts/Base.astro     # <html lang="en">, head (title, description, canonical, favicon, four font preloads, head slot), header, footer, slot
    ├── components/
    │   ├── Header.astro       # brand mark + word; nav: support, beta
    │   ├── Footer.astro       # "SkillStreak is run by <name>." and three separate anchors: privacy, terms, support
    │   ├── QuestionCard.astro # the terminal window + options + exit line; <script> for the verdict
    │   ├── Devices.astro      # verdict map, ghost race, uptime streak — three different fragments
    │   └── Legal.astro        # wrapper for prose pages: h1, "last updated", draft line, prose width
    └── pages/
        ├── index.astro
        ├── privacy.astro
        ├── terms.astro
        ├── support.astro
        ├── delete-account.astro
        ├── beta/index.astro   # the form; <script> shows the ?error=1 line
        ├── beta/done.astro    # noindex
        └── 404.astro
```

- **`site`**: a constant `SITE_URL` at the top of `astro.config.mjs`,
  `'https://skillstreak.invalid'` until the user names the domain (T001
  replaces it). `.invalid` is reserved and cannot resolve, so a forgotten
  placeholder shows up in the sitemap and canonical checks rather than
  pointing at a real host.
- **API origin**: `import.meta.env.PUBLIC_API_URL`, read in
  `beta/index.astro` for the form's `action`; the build fails if unset (a
  one-line check in the page's front matter). `.env.example` documents
  `PUBLIC_API_URL=http://localhost:8080`.
- **Fonts**: `src/styles/fonts.css` declares the six faces the site uses,
  Inter and JetBrains Mono at 400, 500 and 600, each as one `@font-face` over
  the latin woff2 file from the Fontsource package
  (`@fontsource/<family>/files/<family>-latin-<weight>-normal.woff2`, the
  Fontsource latin `unicode-range`) with `font-display: optional`; the
  Fontsource stylesheets are not imported (they declare `swap` and 33 more
  subsets no page loads). Astro emits the six files under `/_astro/`, served
  from the site origin. `Base.astro` preloads the four faces every page uses
  (Inter 400 and 600, JetBrains Mono 400 and 600) with
  `<link rel="preload" as="font" type="font/woff2" crossorigin>` from the
  same `?url` imports, and exposes a `head` slot through which `index.astro`
  preloads both 500 faces and `beta/install.astro` Inter 500; a page preloads
  exactly the faces it renders, so Chrome never warns about an unused
  preload. Why both: with `optional` Chrome never swaps a fallback after first
  layout, which removes the swap reflow (T024, CLS 0.195 on `/support/`), but
  a face Chrome only discovers from the CSS loses the race to first layout
  and the fallback stays; a preloaded face holds first render for up to
  100 ms, so on any fast connection the web fonts paint first. On a first
  visit over a link where the files take longer than that, the page renders
  in the system fonts (`--sans`, `--mono` fallbacks) without a later swap, and
  the cached files serve the next page.
- **Tokens and rules**: `tokens.css` copies the `:root` block from the
  mockup, drops `--text-3` from any text use (research.md section 7), sets
  `:focus-visible` as the mockup does, `prefers-reduced-motion` →
  `transition: none`, and a `max-width: 72ch` prose measure for legal pages.
- **CSS delivery**: `build.inlineStylesheets: 'never'` so every stylesheet is
  an external file and the CSP needs no `'unsafe-inline'` (that the option
  exists with this value is assumed; T007 checks and falls back to a
  `style-src 'self' 'unsafe-inline'` CSP if not).
- **Scripts**: exactly two `<script>` blocks, both bundled by Astro:
  `QuestionCard.astro` (click and `1`–`4` keys reveal the verdict, reset after
  2.6 s, nothing stored, nothing fetched) and `beta/index.astro` (if
  `location.search` contains `error=1`, unhide the error line). Together
  under 10 KB compressed (SC-001 asserts).
- **Landing content** (FR-003): the card renders
  `kubernetes-L2-01-debugging-pods-q02` (research.md section 9) with the
  terminal bar title `pod/api — kubectl`, the stem, four options with
  keycaps, and the hidden exit line. The teams line links to
  `/beta?src=team`. The footer names who runs the site and links privacy,
  terms and support as three separate anchors, not a dot chain.
- **Legal pages**: front matter `updated: 'YYYY-MM-DD'` and `draft: true`;
  `Legal.astro` prints "Last updated <date>" and, while `draft`, the line
  "Draft: under review before the beta opens." T003 flips `draft` to
  `false`. The text is drafted from the data inventory and the terms
  checklist below.
- **`_headers`**:

  ```text
  /*
    Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; form-action 'self' <API origin>; base-uri 'self'; frame-ancestors 'none'; object-src 'none'
    X-Content-Type-Options: nosniff
    Referrer-Policy: strict-origin-when-cross-origin
    Permissions-Policy: camera=(), microphone=(), geolocation=()
  /beta/done
    X-Robots-Tag: noindex
  ```

  `<API origin>` is written in at T001. The done page also carries
  `<meta name="robots" content="noindex">` so the rule holds on any host.
- **`check-links.mjs`**: walks `dist/**/*.html`; for every `href`, `src`
  and `action` that starts with `/`, checks that `dist/<path>/index.html`,
  `dist/<path>.html` or `dist/<path>` exists; for every page checks one
  `<title>`, one `meta[name=description]`, one `link[rel=canonical]` that
  starts with `SITE_URL`, one `link[rel=icon]`, exactly one `<h1>`, and no
  `href="#"`; exits 1 with a list on any failure. No dependencies.
- **`lighthouserc.json`**: `collect.staticDistDir: "./dist"`,
  `collect.numberOfRuns: 3`, `collect.url` listing the seven pages (added
  only if auto-discovery does not cover them, research.md section 6);
  `assert.assertions`: `categories:performance` minScore 0.95,
  `categories:accessibility` 1, `categories:best-practices` 0.95,
  `categories:seo` 0.95, `errors-in-console` error,
  `resource-summary:third-party:count` maxNumericValue 0,
  `resource-summary:total:size` 256000, `resource-summary:script:size` 10240.
- **`package.json` scripts**: `dev: astro dev`, `build: astro build`,
  `check: astro check`, `links: node scripts/check-links.mjs`,
  `lhci: lhci autorun`, `deploy: wrangler pages deploy dist --project-name skillstreak-site`.

### API (`api/`)

- **Migration** `api/db/migrations/0000N_beta_signup.sql` (N = next free
  number when T015 runs; 00001 exists, 010 takes 00002 and 005 00003 per
  commit `5273da7`): the table in contracts/api.md, RLS enabled with no
  policies like every other table (003 T014).
- **Query** `api/db/queries/beta.sql`: `InsertBetaSignup :exec` with
  `ON CONFLICT (email) DO NOTHING`; regenerate `api/db/sqlc/`.
- **Handler** `api/beta.go`: `handleBetaSignup` per contracts/api.md;
  `newLimiter(limit 5, window 60s)` as a small type in the same file;
  registered in `routes()` **outside** `authed` and outside the 005
  `versionOK` wrapper. `ParseForm` after `http.MaxBytesReader(4096)`;
  content-type check first. Client key: `Fly-Client-IP` (set by Fly's
  proxy, ADR-0015), else the first comma-separated value of
  `X-Forwarded-For`, else `r.RemoteAddr` without the port. On Fly the first
  `X-Forwarded-For` value is whatever the client sent, so it never keys the
  limiter there.
- **Config**: `SiteURL` from `SITE_URL` in `main.go` `loadConfig`;
  `serve` returns an error at boot if empty (like the pending-migrations
  check at `api/main.go:126-128`).
- **Founder-run deletion** `api delete-learner <email>` in `main.go`'s
  command switch: reads `auth.users` for the id the way 005's `api exclude`
  resolves emails (005 plan.md, Constitution row IV: "one SQL read of
  `auth.users`"), then calls the same function `DELETE /v1/me` uses (003
  T022, extended by 005 FR-025–FR-027), so PostHog deletion and the Supabase
  admin delete happen exactly as from the app. Prints what it did. With
  `--dry-run` it prints the learner id, days done and linked install count
  and changes nothing. Refuses if the email matches no user.

### Mobile (one line)

`apps/mobile/src/screens/Profile.tsx` gets a `privacy` row that opens
`<SITE_URL>/privacy` with `Linking.openURL` (Apple: the privacy link must be
within the app; research.md section 1). The URL is a constant in
`apps/mobile/src/config.ts` (new, one export) so 009 can reuse it for the
support link. `testID="profile-privacy"`.

### Data inventory (source for `/privacy`)

Every row is a claim about the product's behaviour with its source. The
policy has one plain-English sentence or paragraph per row; SC-005 checks
the mapping.

| # | What | When | Why | Where, processor | Kept | Deleted by | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Install id (random, not derived from the device) | first launch | joins an install's records; PostHog distinct id | our Postgres (Supabase, region T003); PostHog Cloud EU | until account deletion marks it erased; an install that never signs in keeps only this id and its done days | in-app deletion, or uninstall ends new data | 003 FR-017; 005 FR-016 |
| 2 | Sign-in identity: email address, or Apple / Google account id and the email they share | on sign-in, optional | account, restore on a new phone | Supabase Auth (processor), region T003 | until account deletion | in-app deletion; email request | 003 FR-001, ADR-0006 |
| 3 | Reviews (card id, day, time, verdict, time taken), daily sessions, track and goal changes, active tracks | when signed in, in the background | sync, restore, the streak, the stage's metrics | our Postgres via the API host (T003 region) | until account deletion | same | 003 FR-010 |
| 4 | Time zone (IANA name) and its history | on sync | "today" and the streak | our Postgres | until account deletion | same | 003 FR-013 |
| 5 | App version, platform (iOS/Android), time of last sync, time each record arrived | on sync | support, clock-skew checks | our Postgres | until account deletion | same | 003 FR-015 |
| 6 | Install-only done days (day, time, zone) | after each daily session done, signed in or not | the stage's metrics for learners who never sign in | our Postgres | until erased (row 1) | in-app deletion of a later-linked account; otherwise not personal data | 005 FR-001, FR-003 |
| 7 | Analytics events `daily_session_done` (day, time, zone) and `install_linked` (learner id), keyed by install id, plus the SDK's device model, OS version and app version; **no** IP address stored, no email, no name | after a session is done; after sign-in; on by default, no toggle | second, independent count of the stage's metrics | PostHog Cloud EU (processor), Frankfurt region (assumed from "EU"; T003 confirms) | until deletion is requested at account deletion | in-app deletion requests PostHog deletion (005 FR-026) | 005 FR-016–FR-018; ADR-0007 |
| 8 | Payer signals: taps on the "Pro" and "Bring your team" cards; an invite email if typed; the domain of a work email if typed (never the address) | when the learner taps or types, signed in or not | evidence of who would pay | our Postgres | until account deletion or the stage checkpoint | in-app deletion | 005 FR-021; `stage.md:34-38` (006) |
| 9 | Beta sign-up email and the link source | on the site's form | the beta invite and beta-only messages | our Postgres | until requested or the beta list is retired at the checkpoint | email request via `/support` | 007 FR-011, FR-012 |
| 10 | Support emails | when the learner writes | replying | the founder's mailbox (provider T003) | as long as the thread is needed | on request | 007 FR-008 |
| 11 | Site visits | on every page | none by us: no cookies, no analytics | the host may keep short-lived access logs (Cloudflare; assumed) | host's default | n/a | 007 FR-005 |
| 12 | Reminders: per learner, reminder on/off and the minute of day; per install, the push token, platform, last known zone and when the token was last seen | when the learner turns reminders on; token sent with the install record whether signed in or not | the daily reminder, and cancelling it on one phone when the session is done on another | our Postgres; Apple's and Google's push services, and the relay provider 004's open ADR picks (Expo Push Service is the candidate) | until reminders are turned off or the account is deleted | in-app deletion deletes the setting and the tokens of every erased install | 004 spec FR-012, FR-014; 004 data-model.md `push_token` (spec still a draft on 2026-09-29; the provider line on `/privacy` is re-read when the 004 ADR closes) |

Also stated on the page: the controller's name and contact (T003), the
learner's rights (access, correction, deletion, objection, complaint to a
supervisory authority), that no data is sold or used for advertising, that
children under the age the review sets may not use the app, and the
in-app and email deletion paths (row 2 and `/delete-account`).

### Terms checklist (source for `/terms`)

1. Beta: the service may change, pause or end; the founder may close the
   beta or remove a tester; the stage may be killed (plain words, no ADR
   jargon).
2. Who may use it: adults, or the age T003 sets; one account per person.
3. Content: written and checked by people; may still be wrong or out of
   date; not professional, safety or certification advice; a wrong question
   can be reported via `/support`.
4. Your data: yours; delete it any time (in-app or `/delete-account`); the
   privacy policy governs it.
5. Not allowed: scraping or redistributing the question bank; abusing or
   probing the API; sharing the beta build outside the cohort; automated
   answering.
6. No fee, no warranty, liability limited to what the governing law allows.
7. Governing law and venue (T003), contact (T003), "last updated".

### Founder-run commands

```sh
# read the beta list
psql "$DATABASE_URL" -c "SELECT email, source, created_at FROM beta_signup ORDER BY created_at;"
# remove one sign-up on request
psql "$DATABASE_URL" -c "DELETE FROM beta_signup WHERE email = lower('someone@example.com');"
# delete an account on an emailed request
go -C api run . delete-learner someone@example.com --dry-run
go -C api run . delete-learner someone@example.com
```

### Hosting

Cloudflare Pages, direct upload (research.md section 3). The founder runs,
in order, `pnpm --filter site check`, `build`, `links`, `lhci`, then
`deploy`. `wrangler` authenticates once with `wrangler login` (user-owned).
The project name is `skillstreak-site`; the custom domain is attached in the
Cloudflare dashboard (T002). Until it is, the `*.pages.dev` URL serves the
same pages over HTTPS. If the repo later gets a GitHub remote, Git
integration uses root `/`, build `pnpm --filter site build`, output
`apps/site/dist`.

### Dependencies and order

- `/beta` is live only once the API is reachable at the API origin (003
  T005, user-owned, still open on 2026-09-29). The site can be built and
  fully checked before that against the local API.
- The store URLs (`/privacy`, `/support`, `/delete-account`) are needed by
  009 when the listings are created; 009 enters them and the Data safety
  form link.
- The policy is published only after row 12 (004) is settled and T003
  closes; until then the pages carry the draft line.

### Local development

`pnpm --filter site dev` serves `http://localhost:4321`. The API runs as in
003 quickstart step 1 with `SITE_URL=http://localhost:4321` added. The form
posts to `http://localhost:8080/v1/beta/signup` and comes back to
`localhost:4321`. `pnpm --filter site build && pnpm --filter site lhci` runs
the budget against `dist/` with lhci's own server.

## Verification

| Area | How | Covers |
| --- | --- | --- |
| Types and templates | `pnpm --filter site check` exits 0 | SC-002, FR-013 |
| Build | `pnpm --filter site build` exits 0 and `dist/` holds `index.html`, `privacy/`, `terms/`, `support/`, `delete-account/`, `beta/`, `beta/done/`, `404.html`, `sitemap-index.xml`, `robots.txt`, `_headers`, `favicon.svg` | FR-001, FR-013 |
| Links and head tags | `pnpm --filter site links` exits 0 | SC-002, FR-001 |
| Budget, a11y, console, third parties | `pnpm --filter site lhci` exits 0 with the assertions above | SC-001, FR-002 (script size), FR-005 (third-party count 0), FR-015 (accessibility 1.0, contrast) |
| Viewports | Playwright: for each page at 360×800 and 1280×800, `scrollWidth <= innerWidth`; screenshots saved under `/tmp/site-shots/` | SC-006, US1 AS1 |
| No JavaScript | Playwright with `javaScriptEnabled: false`: `/` shows the card and the beta link; `/beta` submit against the local API lands on `/beta/done`; `psql` shows the row | SC-003, FR-002, US2 AS5 |
| Card is inert | Playwright: answer the card, assert zero network requests after load and `localStorage.length === 0` | FR-016, US1 AS2 |
| API route | `api/beta_test.go` (testcontainers): the SC-004 cases | SC-004, FR-011 |
| Founder deletion | `api/delete_learner_test.go`: `delete-learner` on a seeded learner leaves 0 learner-owned rows and calls the stubbed Supabase and PostHog endpoints; unknown email refuses; `--dry-run` changes nothing | FR-009 |
| Privacy and terms mapping | walk the inventory and the checklist, table in tasks.md Final check | SC-005, FR-006, FR-007 |
| Banned tells | walk FR-004's list over the screenshots, table in tasks.md Final check | SC-008, FR-004 |
| Live | `curl -sI` each page for 200/404 and the four headers; one real submit; `psql` on production | SC-007, FR-014 |
| Mobile link | `apps/mobile/test/app.test.tsx`: the `profile-privacy` row calls `Linking.openURL` with the constant | FR-006 (in-app link) |

## Project Structure

```text
specs/1-mvp/007-static-site/
├── spec.md
├── research.md
├── plan.md
├── contracts/api.md
└── tasks.md                          # next, after this plan is approved

apps/site/                            # new, layout above
api/db/migrations/0000N_beta_signup.sql
api/db/queries/beta.sql
api/db/sqlc/                          # regenerated
api/beta.go                           # new: handler + limiter
api/beta_test.go                      # new
api/main.go                           # SITE_URL, delete-learner command
api/delete_learner.go                 # new: founder-run deletion
api/delete_learner_test.go            # new
apps/mobile/src/config.ts             # new: SITE_URL constant
apps/mobile/src/screens/Profile.tsx   # privacy row
apps/mobile/test/app.test.tsx         # one case
```

## Conflicts found

1. **The mockup's `--text-3` captions fail contrast.** The site uses
   `--text-2` for captions (research.md section 7). The mockups are not
   changed by this feature; 011's design guide should carry the rule.
2. **The API's 426 wrapper.** 005 moves the version check into `versionOK`
   (005 contracts, "No 401"). The beta route must be registered outside it,
   which means `routes()` gains a third group (public, versioned-public,
   authed). Whoever lands second (005 lane or 007) rebases on the other's
   `routes()`.
3. **Command-recall as a pick.** The landing card shows a typed-input
   question as four options. Acceptable for a demonstration; the page
   comment says so, and the card never claims to be the app.
4. **004's data row is unknown.** The policy cannot be final before 004's
   spec names what push stores (inventory row 12).

## Needs a user decision (not blocking tasks.md)

- **Domain and API subdomain** (T001): the site origin and the API origin
  are written into `astro.config.mjs`, `_headers`, the API's `SITE_URL`, and
  the mobile constant.
- **Controller identity, hosting regions, age line, governing law** (T003):
  the four inputs the legal pages cannot invent.
- **Support mailbox** (T004): an address on the site's domain or the
  founder's existing address.

## Claims

| Claim | Status |
| --- | --- |
| Pinned versions: astro 7.3.5, @astrojs/check 0.9.10, @astrojs/sitemap 3.7.4, typescript 5.9.3, @fontsource/inter 5.3.0, @fontsource/jetbrains-mono 5.3.0, @lhci/cli 0.15.1, wrangler 4.143.1 | Verified: `npm view <pkg> version`, 2026-09-29 |
| `@astrojs/check@0.9.10` peers `typescript ^5.0.0 \|\| ^6.0.0`, so TypeScript 7 is out | Verified: `npm view @astrojs/check@0.9.10 peerDependencies`, 2026-09-29 |
| Astro 7.3.5 engines: node >=22.12.0, pnpm >=7.1.0; repo has Node 22.22.3, pnpm 10.23.0 | Verified: `npm view astro@7.3.5 engines`, `node --version`, `pnpm --version`, 2026-09-29 |
| `pnpm-workspace.yaml` globs `apps/*`, so `apps/site` joins the workspace with no config change | Verified: `pnpm-workspace.yaml:1-3`, 2026-09-29 |
| `.npmrc` sets `node-linker=hoisted` | Verified: `.npmrc`, 2026-09-29; no effect expected on Astro, checked at T006 |
| `astro check` needs `@astrojs/check` and `typescript`; exits 1 on errors | Verified: ctx7 `/withastro/docs`, 2026-09-29 |
| Astro bundles `<script>` blocks and inlines nothing else by default | Verified: ctx7 `/withastro/docs` (client-side-scripts), 2026-09-29 |
| `build.inlineStylesheets: 'never'` keeps all CSS external | Verified: `grep -c "<style" apps/site/dist/index.html` is 0 after T007's build, so the CSP keeps `style-src 'self'`, 2026-09-29 |
| `@fontsource/*` packages ship woff2 with `unicode-range` and need no Astro flag | Verified: the build emits the six latin woff2 files `fonts.css` names under `dist/_astro/` and all six `@font-face` rules in `dist/_astro/Base.*.css` carry the latin `unicode-range` with `font-display: optional`, no Astro flag set, 2026-09-30 (T024); T019's transfer sizes are unchanged since the files are the same bytes |
| Cloudflare Pages Free: 500 builds/month, 1 concurrent, 20,000 files, 25 MiB per file; direct upload and Git integration; custom root dir for monorepos | Verified: ctx7 `/websites/developers_cloudflare_pages`, 2026-09-29 |
| Cloudflare Pages honours a `_headers` file in the output directory | Verified indirectly (an Astro integration exists solely to write one for Pages; ctx7 listing 2026-09-29); T021 checks the live headers |
| `wrangler pages deploy <dir> --project-name <name>` is the direct-upload command | Assumed; T021 confirms |
| A plain form POST across origins is a navigation and needs no CORS | Assumed from the standard; SC-003 checks in a browser |
| The API host sets `X-Forwarded-For` | Verified from Fly.io's docs, 2026-09-30 (host Fly.io fra, ADR-0015; docs.fly.io/networking/request-headers and /networking/services): the `http` handler sets `Fly-Client-IP` (the address Fly accepted the connection from) and appends to `X-Forwarded-For`, whose rightmost entry is the app's own Fly IP and whose leftmost is client-supplied. The limiter keys on `Fly-Client-IP` first (`api/beta.go` `clientKey`; `TestBeta` "one Fly-Client-IP … whatever X-Forwarded-For says"). Assumed: Fly overwrites a client-sent `Fly-Client-IP`; T021 checks live by sending a forged one |
| lhci `staticDistDir` audits every HTML file it finds | Verified with one setting: auto-discovery stops at lhci's default of 5 URLs, so `lighthouserc.json` sets `collect.maxAutodiscoverUrls: 20` and T019's run then audited all 8 HTML files with no `url` entry, 2026-09-29. Chrome comes from `CHROME_PATH` (this Mac has no system Chrome; the Playwright Chrome for Testing 153 binary under `~/Library/Caches/ms-playwright/` is used) |
| The SC-001 thresholds are reachable with six woff2 files | Verified at T024, 2026-09-30 (Lighthouse 12.6.1 via lhci 0.15.1, Chrome for Testing 153, 3 runs per page, lhci's own static server, uncompressed transfer): `/` performance 1, accessibility 1, best-practices 1, SEO 1, CLS 0 on every run, total 147,235 B of which fonts 139,078 B (all six woff2), CSS 3,831 B, script 1,239 B, third-party 0; every other page performance 1 and CLS 0 on every run with 96,695–100,100 B total (four woff2 files, 92,364 B; `/beta/install/` 121,835 B with Inter 500 as a fifth), script 0 or 577 B (`/beta`). No threshold was lowered and no font weight was cut; `/beta/done` and `/beta/install/` SEO 0.66 is the `noindex` case spec.md SC-001 names |
| `auth.users` can be read by the API's role for the email lookup | Verified for 005's design (005 plan.md Constitution row IV) and assumed to hold for the same connection here; T016's test uses a seeded `auth.users` row as 005's tests do |
| 003's deletion function is callable outside the HTTP handler | Verified after a refactor at T017, 2026-09-29: the body of `deleteMe` became `(*server).deleteLearner(ctx, learner) error` in `api/handlers.go`; `deleteMe` maps an `authDeleteError` to 502 and any other error to 500 as before (`TestDelete` unchanged and passing), and `api delete-learner` calls the same function |
| Apple, Google and Astro facts in spec.md Claims | As recorded there, 2026-09-29 |
| `Linking.openURL` is available in the Expo app without a new dependency | Assumed (React Native core); T018 checks the jest run |
| PostHog Cloud EU is hosted in Frankfurt | Assumed; T003 confirms from PostHog's own page for the policy text |
