# Feature Specification: Web Client

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-30

**Status**: Approved 2026-09-30 (the owner pre-approved the spec → plan →
tasks chain in writing on 2026-09-29 for every stage-1 feature)

**Input**: `specs/1-mvp/stage.md` candidate feature 12: "the web daily loop
on the shared layer (ADR-0011), with the API's per-track bundle endpoint
(ADR-0013). After beta launch, before the checkpoint; second in the cut
order." Decision records:
[ADR-0011](../../../docs/adr/0011-web-client-in-stage-1.md) (a full-parity
web client in stage 1),
[ADR-0012](../../../docs/adr/0012-headless-shared-layer-dom-renderer.md)
(one headless layer, a DOM renderer for web),
[ADR-0013](../../../docs/adr/0013-content-bundles-served-by-api.md)
(content as versioned per-track bundles from the API).

Terms (learner, skill, track, active track, goal, skin, client, install,
daily session, daily session done, day 0, beta cohort, question bank,
publish, change set) follow [`CONTEXT.md`](../../../CONTEXT.md). "Owner"
means the founder.

This feature is the third client: the daily loop, onboarding, goals,
sign-in, sync, the skins and the payer-signal flows, in a browser. It
renders the flows of `packages/app` (011) with DOM elements, implements the
six ports the package declares with browser APIs, and adds the one server
piece the web needs: the Go API serves the published question bank as one
bundle per track, cached by version, so a browser never downloads the 6.4 MB
mobile asset before its first screen. A web install is an install
(`CONTEXT.md`): one browser profile on one origin, its own random install id,
counted like a phone.

## Decisions fixed by the owner (2026-09-30, not reopened here)

1. `apps/web` is a DOM renderer on `packages/app`: semantic elements, real
   buttons, keyboard answering, focus rings, text selection. No
   react-native-web, no shared primitive kit (ADR-0012).
2. Navigation is router-owned, with URLs and a working back button; the
   shared layer only exports the screen-picking pure functions.
3. Storage is SQLite in the browser through expo-sqlite's web build
   (wa-sqlite in an OPFS-backed worker), which needs cross-origin isolation:
   `Cross-Origin-Opener-Policy: same-origin` and
   `Cross-Origin-Embedder-Policy: require-corp`. The mobile `db.ts` schema and
   migrations are reused where the API allows; what differs is stated
   (plan.md "Storage").
4. Auth is Supabase on the web: email one-time code, Google and Apple through
   the OAuth redirect flows, confined to one module implementing `AuthPort`.
5. Content: a new Go API endpoint serves the published bundle per track and
   version from the 010 question bank (`content` schema), cacheable by
   `bank_version`. The client fetches the bundles of the learner's active
   tracks, caches them by version in browser storage and runs the loop from
   the cache. Mobile keeps its asset in 012.
6. Design tokens reach the web as CSS custom properties generated from
   `docs/design/tokens.json` by a script; no hand-written colour literal in
   `apps/web`; both skins as data; `docs/design/contrast.md`, `motion.md` and
   `no-ai-look.md` apply to every screen.
7. Ships after beta launch and before the checkpoint; second in the cut
   order. Web-anonymous learners are flagged in the 005 report.
8. Hosting: the smallest option consistent with the headers and the existing
   Cloudflare Pages site; the domain and origin are the owner's.
9. No new ADR from this feature.

## Decisions by the author (2026-09-30, under the pre-approval; each reversible)

1. **Content bundles are built once, at publish, and stored as rows.**
   `bank.py publish` already builds the whole bundle inside its transaction
   (010 plan.md "Publish" step 8); it now also writes one row per track into
   `content.bundle` (the compact JSON of that track's cards, the
   `bank_version`, a hash and the byte size). The API serves those rows. The
   alternative, a Go port of `bank_bundle.py` (the doc → Card mapping with
   launch renditions and inherited reveal keys), would be a second bundle
   builder that can drift from the mobile asset, which ADR-0013 exists to
   avoid ("one bundle contract and one publish"). Reversible: drop the table
   and port the builder.
2. **Bundle URLs are versioned and immutable; the manifest is not.** A client
   asks `GET /v1/content/manifest` (current `bank_version`, track list, card
   counts) and then `GET /v1/content/{bank_version}/tracks/{slug}`. The API
   holds only the current bank state, so a request for an older version
   answers `410` with the current version and the client re-reads the
   manifest. Reversible.
3. **The learner's local record and the sync engine move to one shared
   module, `packages/store`.** `apps/mobile/src/db.ts` imports nothing from
   React Native (only `expo-sqlite` and `core`) and `sync.ts`'s engine
   (batching, back-off, 413 halving, 426, statuses, the 005 install batch and
   capture points) is platform-free once its five platform facts are
   injected. Duplicating either on the web would be a second copy of tested
   logic that drifts; ADR-0012 shares behaviour and forbids only shared
   *primitives*. Mobile's `db.ts` and `sync.ts` become thin adapters with
   their exports unchanged, so no mobile test changes expectation.
   Reversible: copy the module back.
4. **The web has no service worker in 012.** The loop runs with no network in
   an open tab (answers, verdicts, storage, later sync), and content comes
   from the browser cache; loading the page itself needs the network once per
   visit. A service worker that precaches the shell is additive and is a
   named gap (Non-goals), not built now: it adds an update lifecycle to a
   client that ships after launch inside the timebox. ADR-0013's "runs the
   loop offline from the cache" holds for the loop; reload-while-offline does
   not. Reversible.
5. **The Supabase session lives in the browser's origin storage**
   (supabase-js default, `localStorage`), scoped to the app's origin and
   protected by the CSP. 003 FR-004 says "the platform's secure storage"; a
   browser has none for a static app. Recorded as a conflict below.
6. **Hosting is a second Cloudflare Pages project on a subdomain of the
   site's domain** (`app.<domain>`, direct upload, `_headers` for the
   isolation headers and the CSP, `_redirects` for the SPA fallback). A
   subpath of the site would put the isolation headers and the SPA fallback
   on the marketing pages and mix two builds in one `dist`. Assumed until the
   owner names the origin (user-owned task).
7. **Keep-which survives a reload.** The web persists the pending
   "keep which" choice in `kv` from the moment the sign-in decision is
   `keep_which` until the learner picks, and pauses sync while it is set.
   Mobile keeps it in memory (a kill drops it); a browser reload is common
   enough that the hole would be met. The mobile behaviour is unchanged.
8. **Web bundle `version` equals `bank_version`.** The mobile asset's
   `version` is `date.sha`; both are opaque strings the app stores as
   `review.bundle_version`. Recorded in the bundle contract.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Do today's session in a browser (Priority: P1)

A learner opens the web app's URL, picks up to three skills and a goal each,
and answers today's cards with the keyboard: `1`–`4` selects, `Enter`
checks, `Enter` again moves on. The verdict appears inline. They close the
tab halfway; when they come back the same card is on screen. After the last
card the Done screen shows the seal, the summary and, from day 3, a fake
door (006).

**Why this priority**: it is the product on a third client; without it 012
is nothing. Web learners join the beta cohort (ADR-0011), so the loop must
behave exactly as on mobile: same cards, same scheduling, same "daily
session done".

**Independent Test**: on a fresh browser profile against the local API and
`ss-pg`, load `/`, finish onboarding (`go`, `refresh`), answer three cards
with the keyboard only, reload the page, confirm the fourth card is on
screen with nothing selected, finish the session, and confirm the Done
screen. Pull the OPFS database (Playwright: read through the app's debug
export) or the server after sync: 12 reviews once each and one session with
`done_at` set.

**Acceptance Scenarios**:

1. **Given** a browser profile that never opened the app, **When** `/`
   loads with the network on, **Then** the track list is on screen within
   3 s on a 10 Mbit/s connection, no account is asked for, and the browser's
   back button is the only way out (002 FR-001).
2. **Given** onboarding confirmed, **When** the first card renders, **Then**
   it is the first card of a session built by `core.buildSession` from the
   cached bundles of the picked tracks, and `first_card_ms` is logged
   (002 SC-001 method).
3. **Given** an option card, **When** the learner presses `2` then `Enter`,
   **Then** option B is shown selected before `Enter`, and after `Enter` the
   verdict renders inline below the options, the option rows take the 011
   FR-011 states, focus moves to the verdict region, and the review is
   stored (011 US1 AS3, AS6).
4. **Given** an order card, **When** the learner presses `3`, `1`,
   `Backspace`, `1`, `2`, `4` on a 4-step card, **Then** the placed list
   reads the steps in that order, Check enables only when all four are
   placed, and `Backspace` outside a text field undoes the last step.
5. **Given** a typed card, **When** the learner types digits into the answer
   field, **Then** the digits go into the field and select no option; `Enter`
   in the field checks (011 FR-008 "anything else is ignored" applies to the
   session key handler, not to the field).
6. **Given** a selection made but not checked, **When** the page is reloaded,
   **Then** the same card shows with nothing selected and no verdict, and no
   review exists for it (011 US1 AS5).
7. **Given** the last card checked, **When** the learner presses `Enter`,
   **Then** the Done screen shows the seal payoff (or its final state under
   `prefers-reduced-motion`), the summary, and the 006 door when
   `decideDoor` says so; a signed-out learner is offered sign-in once per
   local day (003 FR-002).
8. **Given** the Done screen, **When** the learner reloads, **Then** the
   Done screen shows again (not the session), and the next local day's
   session appears at the next foreground after the learner day turns (04:00
   local).

---

### User Story 2 - Content arrives per track and stays (Priority: P1)

The learner's first visit downloads only the tracks they picked, not the
whole bank. Later visits read the cached bundles and check for a newer bank
version in the background. On a train with no signal, the open tab keeps
working: cards render, verdicts are instant, answers are stored and synced
later.

**Why this priority**: ADR-0013 makes the API the content path for every
client from now on; the web is its first user, and 001 FR-011 (offline loop)
must hold on the web too.

**Independent Test**: with `ss-pg` holding the imported bank and
`content.bundle` filled by `bank.py bundle --draft`, load the app, pick `go`
and `linux`; confirm exactly the manifest and two track bundles were fetched
(Playwright request log), `go` at about 469 KB and `linux` at about 933 KB
before compression. Set the browser offline, answer five cards, set it
online: the five reviews reach the local API within 60 s (003 SC-004). Then
publish a change set that retires one `go` question into the draft, re-run
`bank.py bundle --draft`, reload the app: the manifest shows the new
`bank_version`, `go` and `linux` are fetched once each at the new version
(every track body carries its `version`, so a new version is a new URL for
every track), and the retired card is gone from the next session.

**Acceptance Scenarios**:

1. **Given** a fresh profile with the network on, **When** onboarding is
   confirmed with `go` and `linux`, **Then** the client fetches
   `GET /v1/content/manifest` and then exactly
   `GET /v1/content/{bank_version}/tracks/go` and `.../tracks/linux`, each
   with `Content-Encoding: gzip`, `ETag` and `Cache-Control: public,
   max-age=31536000, immutable`, and stores them in the browser cache keyed
   by the versioned URL (FR-011).
2. **Given** cached bundles for the active tracks, **When** the app loads
   with the network off (the tab is opened from the browser's cache or was
   already open), **Then** the session builds from the cache, answering works
   with no request on the answer path, and the update-required and offline
   notices are not shown (001 FR-011, 003 SC-003 method).
3. **Given** the manifest reports a `bank_version` different from the cached
   one, **When** the app loads, **Then** it fetches only the active tracks'
   bundles at the new version, replaces the cache, and deletes the entries of
   the old version; the current day's session is rebuilt only if it was not
   yet started (no review today), otherwise it keeps its card list with
   missing ids filtered (`playable`, 002 missing-card guard).
4. **Given** the client asks for a bundle at a version the API no longer
   holds, **When** the API answers `410` with the current `bank_version`,
   **Then** the client re-reads the manifest and fetches at the current
   version, with no learner-visible error.
5. **Given** a fresh profile with the network off, **When** `/` loads,
   **Then** a plain one-line notice says the first visit needs a connection,
   with a retry action; nothing else is on screen (states.md "Content").
6. **Given** every published, non-held track, **When** the API's bundle for
   it is compared with the cards of the same track in a `content.json` built
   from the same bank state, **Then** they are identical (ADR-0013 "one
   bundle contract").

---

### User Story 3 - Sign in on the web and keep one record (Priority: P1)

After their first daily session done, the learner is asked to sign in. They
choose Google; the browser goes to Google and comes back to the app, which
links the install, uploads their days and returns them to the Done screen.
Weeks later on another computer they sign in with the email code and their
tracks, goals and due cards are restored. A learner who already has data in
the account and in this browser is asked which to keep, even if they reload
in the middle.

**Why this priority**: signed-in learners are one of 005's two sources and
the only way a learner is one learner across a phone and a browser
(`CONTEXT.md` "Client").

**Independent Test**: against the Supabase dev project (003 T001) and the
local API: finish one session unsigned, take the sign-in prompt, sign in with
the email code; `psql` shows the install linked and the 12 reviews under the
learner. Open a second browser profile, choose "have an account? sign in"
from onboarding, sign in with the same email: the same tracks and due dates
appear (003 US3). Google and Apple: one manual run each after the owner
configures the providers (user-owned).

**Acceptance Scenarios**:

1. **Given** the sign-in screen, **When** it renders on the web, **Then** it
   offers Google, Apple and email, in that order, each as a ring button
   (`AuthPort.methods`), and "not now" when opened from the prompt.
2. **Given** the learner chooses Google or Apple, **When** the provider
   returns to `/auth/callback` with a code, **Then** the client exchanges it
   for a session, runs the 011 after-sign-in decision (`upload`, `restore`
   or `keep_which`), and navigates to the route the learner came from,
   which was saved before the redirect; a callback with no code or an error
   shows `signin.errSocial` on the sign-in screen.
3. **Given** the email method, **When** the learner sends and enters the
   6-digit code, **Then** the same flow as mobile runs (`useSignIn`), with
   the errors as copy keys.
4. **Given** the decision is `keep_which`, **When** the learner reloads before
   choosing, **Then** the keep-which screen shows again with both summaries,
   and nothing has been uploaded to the account in between (FR-015).
5. **Given** a signed-in learner, **When** they open Account, **Then** they
   can sign out (local data kept) and delete the account (the 003 and 005
   deletion sequence through `useAccount`), after which the browser profile
   is a fresh install with the same install id.
6. **Given** the first successful sign-in on this browser, **When** the
   after-sign-in steps finish, **Then** the 006 work-email screen shows once
   (006 FR-009) before the learner returns to where they were.

---

### User Story 4 - The web feels like the web (Priority: P2)

Every screen has a URL; back and forward work; Tab reaches every control in
reading order with a visible focus ring; text can be selected; the Plain
skin is one click away in Profile; nothing slides, bounces or glows; and the
page looks like the mobile app's sibling because both read the same tokens.

**Why this priority**: ADR-0012 paid for a second renderer to get exactly
this; a web app that behaves like a wrapped phone app would have been
react-native-web at a fraction of the cost.

**Independent Test**: keyboard-only walk through onboarding, a session,
Profile, Tracks, Profile again, Account and back to `/` with Playwright,
asserting the active element after each `Tab`, that every focused element
has a computed outline in the accent ring colour, and that the URL changes on
every screen and reverses with `page.goBack()`. Screenshots of every route at
360 px and 1280 px walked against `no-ai-look.md`.

**Acceptance Scenarios**:

1. **Given** any screen, **When** its DOM is inspected, **Then** it has one
   `<main>`, one `<h1>`, every action is a `<button>` or `<a>`, option rows
   are a `radiogroup` of `radio` buttons, placed steps are an ordered list,
   the answer field is an `<input>`, and no element sets `user-select: none`
   (FR-003).
2. **Given** the learner is on `/profile/tracks`, **When** they press the
   browser's back button, **Then** they are on `/profile`; again, on `/`,
   with today's session exactly as it was (002 FR-006: leaving profile
   re-reads nothing).
3. **Given** Profile, **When** the learner selects Plain, **Then** every
   copy-map word and glyph changes at once, the label font becomes the sans
   family, the choice survives a reload, and nothing else changes (011 US3).
4. **Given** `prefers-reduced-motion: reduce`, **When** the Done screen
   renders, **Then** the payoff shows its final state at once and no
   transition runs anywhere (motion.md rule 6).
5. **Given** `apps/web/src`, **When** it is searched for a colour literal
   (`#` followed by 3–8 hex digits, or `rgb(`/`rgba(`) outside the generated
   `tokens.css`, **Then** none is found (FR-005).
6. **Given** a 360 px wide viewport, **When** any route renders, **Then**
   there is no horizontal scroll and every tap target is at least 44 × 44 px
   (007 SC-006 method).

---

### User Story 5 - The founder sees web learners in the report (Priority: P2)

At the checkpoint the founder runs `api report`. Under the flags it says how
many cohort learners are web installs that never signed in, and how many web
installs are linked to accounts, so the effect ADR-0011 accepted (cleared
browser storage makes a new one-day learner) is visible next to the verdict.

**Why this priority**: ADR-0011 requires it ("the 005 report should flag
web-anonymous learners so the effect is visible"); 005 does not do it today
(Claims).

**Independent Test**: extend the 60-learner fixture with three web installs
(two anonymous cohort learners with one day each, one linked to an existing
learner); the report's metrics are unchanged and the new lines read
`web-anonymous learners in the beta cohort: 2` and `web installs linked to
an account: 1`.

**Acceptance Scenarios**:

1. **Given** a request with `X-Platform: web` to `POST /v1/install/sync` or
   `POST /v1/sync`, **When** the server stores the install, **Then**
   `install.platform` is `web` (set once, on first sight) and, for a signed-in
   sync, `learner.platform` is `web` (FR-020).
2. **Given** the report runs, **When** it prints the flags block, **Then** it
   adds the two web lines with counts and learner keys, and every number
   above the flags equals the run without the web lines (005 FR-015 "changes
   no number").

---

### User Story 6 - Payer signals on the web (Priority: P2)

On the web the Done screen shows the Pro and team fake doors on the 006
schedule, the invite panel and the sent line; after the first sign-in the
work-email screen asks once; Account shows the work-email row. The records
reach the server through the same install batch.

**Why this priority**: 006 is never cut and its flows are shared; a web
learner who taps a door is a payer signal like any other. It is P2 only
because the flows are built by 006 and the web renders them.

**Independent Test**: on a profile with three done days (clock moved by the
test), the Done screen shows the Pro card; tap, type `a@acme.example`,
"invite me": the local API holds one `fake_door_tap` and one
`fake_door_invite` row for the install within 60 s (006 US1 independent
test, on the web).

**Acceptance Scenarios**:

1. **Given** `useDoors` returns a door, **When** the Done screen renders,
   **Then** the card is the last element of `<main>`, below 019's "To fix"
   list (019 AC-26; only 019's next seal may follow it), with the 006 testids
   (`door-<door>`, `door-more`, `door-hide`, `door-email`, `door-invite`),
   and in each phase shows exactly what 006 FR-004 to FR-007 say.
2. **Given** the work-email step is due, **When** the after-sign-in path
   ends, **Then** `/work-email` shows the 006 screen; save and skip return to
   the saved origin route.
3. **Given** Account, **When** it renders, **Then** it has the 006 work-email
   row (`account-work`) that opens `/profile/account/work-email`.

---

### User Story 7 - The streak on the web (Priority: P2)

A learner on the web sees the same streak as on mobile: the uptime line on
the Done screen and the streak line with this week's row on Profile, from
004's shared `readStreak`/`useStreak` over the browser's own day records,
replaced by the server's streak of record when it is live (004 FR-002). A day
with nothing due in the browser reaches the server as an `empty_days` entry, so
a web-only learner's empty day costs no freeze. The web has no reminder.

**Why this priority**: the streak is the stage's retention hook and is never
cut (stage.md); a browser learner without it has no reason to come back
tomorrow. P2 only because the flows are 004's and the web renders them.

**Independent Test**: on a profile with three done days (clock moved by the
test), finish today's session: the Done screen shows `uptime 4d | longest 4d
| maintenance windows: 1` (Terminal) and Profile shows the same number and a
week row of 7 cells.

**Acceptance Scenarios**:

1. **Given** today's session just extended the streak, **When** the Done
   screen renders, **Then** under the summary it shows the 004 FR-010 uptime
   line (`data-testid="uptime"`), parts joined by ` | `, and the day count
   ticks once after the payoff unless `prefers-reduced-motion` is set.
2. **Given** Profile, **When** it renders, **Then** it shows the 004 streak
   line (`profile-uptime`) and the week row (`week-row`, cells `week-0` to
   `week-6`, each with the `streak.cell.<state>` label as its accessible name),
   the same numbers as Done, with no tick.
3. **Given** a web-only learner whose tracks had nothing due on a day,
   **When** the browser syncs, **Then** the install batch carries that day in
   `empty_days` and the server's streak of record carries over it without
   using a freeze.
4. **Given** any web screen, **When** it renders, **Then** no reminder row,
   notification prompt or push registration appears.

---

### Edge Cases

- **Headers missing.** Without cross-origin isolation the SQLite worker
  bridge cannot start. Before opening the store the client checks
  `crossOriginIsolated`; when false it renders one plain sentence naming the
  two headers (for whoever deployed it) and stops. No white screen, no retry
  loop.
- **Browser without OPFS synchronous access handles or
  `SharedArrayBuffer`.** The same guard renders "this browser cannot store
  your progress; use a current Chrome, Edge, Firefox or Safari" (copy key)
  and stops. Supported browsers are recorded in plan.md as assumed and
  checked at the e2e task in Chromium only; Firefox and Safari runs are
  user-owned.
- **Two tabs at once.** The OPFS access-handle pool is single-owner; the
  second tab fails to open the store. It shows "SkillStreak is open in
  another tab" with a retry action; nothing is corrupted. Assumed behaviour
  of the VFS, checked at the spike task.
- **Storage cleared or evicted.** A new install id, a new learner, day 0
  again (ADR-0011 accepted this). The client requests
  `navigator.storage.persist()` once so the browser prefers not to evict;
  the request may be refused and nothing depends on it.
- **First visit offline.** No manifest, no track list, no onboarding: the
  offline notice with retry (US2 AS5). Never a partial onboarding.
- **Track added while offline.** The `Tracks` flow writes the row; the bundle
  fetch fails and is retried at the next foreground or `online` event. Until
  it arrives, sessions are built from the other active tracks' cards and the
  Tracks screen shows the pending track with a `content.pending` note (states
  table "Content").
- **Bank version changes mid-session.** New bundles are applied at the next
  app load, never under an open session; `playable` drops ids no longer in
  the bundle exactly as on mobile.
- **OAuth return without a code, or cancelled.** `/auth/callback` shows the
  sign-in screen with `signin.errSocial`; the saved origin route is kept for
  the next attempt.
- **Session expired while offline for weeks.** supabase-js refreshes when the
  network returns; on failure the sync status is `signin_again` and the
  Profile account row reads signed out, exactly as on mobile.
- **Reload between select and Check.** Selection is memory only (011 FR-007);
  the card returns unselected (US1 AS6).
- **Reload on `/sign-in/keep-which`.** `kv.keep_which_pending` holds the
  account summary; the route re-mounts from it and sync stays paused
  (Decision 7, FR-015).
- **Signing in to a different account in a browser that holds another
  account's record.** The shared sync engine sends no learner batch until
  `PUT /v1/me` has linked the install under the new session's subject and the
  keep-which choice has recorded that learner (003 plan.md "After sign-in"),
  so the other account's tracks are never replaced by this browser's.
- **Digits typed in a text field.** The session key handler ignores key
  events whose target is an `input` or `textarea`, except `Enter`, which
  checks a typed card through the field's own submit (US1 AS5).
- **Focus after Check.** Focus moves to the verdict region so a screen
  reader announces it (`aria-live="polite"`) and `Enter` still means next
  because the key handler listens on `window`.
- **Update required (426).** `MIN_WEB_VERSION` on the API compares the web
  build's version. The notice reads `notice.reload` with a reload action; a
  reload fetches the current deploy (no store, no app-store round trip).
- **Time zone change.** `ClockPort.timeZone()` re-reads `Intl` on every call;
  the foreground listener (`visibilitychange` to visible, `focus`) re-runs
  the day check as mobile does on `AppState`.
- **Tab kept in the background across midnight.** The next visibility change
  fires `onForeground`; `useAppView` loads the new day; the Done screen of
  yesterday is replaced by today's session (001 US4 AS2 on the web).
- **Onboarding back button.** The goals step is `?step=goals`; the browser's
  back returns to the track picking with the picks kept (the flow's `back`
  event), so the first screen a learner meets obeys the back button too.
- **Deep link to a guarded route.** `/sign-in/keep-which` without a pending
  choice, `/profile/account` while signed out, `/work-email` when not due:
  each redirects to its parent (`/`, `/profile`, `/`) with no flash of the
  wrong screen.
- **Not found.** Any other path redirects to `/`.
- **Large bundle on a slow connection.** `linux` is about 933 KB before
  compression (about 200 KB gzipped, assumed). The content loading state
  shows the track names being fetched; onboarding's confirm is not blocked,
  the first card waits for the bundles (states table "Content").
- **The API is down at first visit.** Same as offline: the notice with
  retry. With cached bundles, the app runs and sync retries with back-off.
- **Skin and analytics, reduced motion, double Check, keyboard keys on a
  card that cannot use them.** As 011 spec edge cases; the web adds nothing.
- **Payer-signal edge cases.** As 006 spec edge cases; the door state is
  `kv`, per install, per origin.

## Requirements *(mandatory)*

### Functional Requirements

**The client**

- **FR-001**: A workspace package `apps/web` (name `web`) MUST build a static
  single-page app with Vite, React 19.2.3 (the workspace pin) and React
  Router 7, TypeScript strict, and MUST render every learner-facing flow of
  `packages/app` (session, onboarding, tracks, done, app view, sign-in,
  after-sign-in, keep-which, account, skin, and 006's doors and work email)
  with DOM elements. `apps/web/src` MUST NOT import `react-native`,
  `react-native-web`, `@react-native*` or `expo` (the package); `expo-sqlite`
  is allowed only under `apps/web/src/storage/`. A lint command enforces it.
- **FR-002**: Navigation is the router's. These routes exist and no others:
  `/` (today: session, done or nothing due by `pickDayScreen`; redirects to
  `/onboarding` when there are no effective tracks), `/onboarding`
  (`?step=goals` for the second step), `/profile`, `/profile/tracks`,
  `/profile/account`, `/profile/account/work-email`, `/sign-in`
  (`?from=<route>`), `/sign-in/keep-which`, `/work-email`, `/auth/callback`;
  any other path redirects to `/`. The browser's back and forward buttons
  move between screens; guarded routes redirect to their parent when their
  precondition is missing. The day screen is chosen by the shared pure
  functions; the client decides only which URL shows it.
- **FR-003**: Every screen uses semantic elements: one `<main>` and one
  `<h1>` per screen; `<header>` for the dots-and-avatar bar; every action a
  `<button>` (or `<a>` for the privacy link); option rows a `radiogroup` of
  `role="radio"` buttons with `aria-checked`; placed steps an `<ol>`; the
  typed answer an `<input type="text" autocomplete="off" spellcheck="false">`;
  the verdict block an `aria-live="polite"` region that receives focus on
  Check; visible `:focus-visible` rings in `accentRing` on every interactive
  element; no `user-select: none`; tap targets at least 44 × 44 CSS px at
  viewports under 600 px.
- **FR-004**: The session screen binds the keyboard to the flow's `onKey`
  (011 FR-008) with a `keydown` listener on `window` that ignores events
  whose target is a text field, except `Enter`; the typed field's own submit
  calls `check`. `Tab` order follows reading order; no key other than those
  in the 011 mapping does anything, except `[` where 019's track list shows
  (019 FR-001).
- **FR-005**: `apps/web/src/styles/tokens.css` is generated from
  `docs/design/tokens.json` by `scripts/design-tokens-to-css.mjs` and
  committed; a test fails when the committed file differs from a fresh
  generation. It defines one custom property per leaf (`--color-<name>`,
  `--font-sans`, `--font-mono`, `--type-<role>-size|line|weight|font`,
  `--space-<index>`, `--radius-<name>`, `--ring-width`,
  `--motion-<name>`), a `[data-skin="terminal"|"plain"]` block setting
  `--font-label`, and a `prefers-reduced-motion` block zeroing the
  transition and payoff durations. No other file under `apps/web/src`
  contains a colour literal or a font-size number; a test enforces it. Inter
  and JetBrains Mono are served from the app's origin (Fontsource packages,
  weights 400 and 600).
- **FR-006**: Motion follows `docs/design/motion.md`: nothing on the answer
  path transitions; the Done payoff uses `payoffTimeline` from `packages/app`
  (dots to 40 %, type-on from 50 % at 30 ms per character, 1,200 ms total)
  and shows its final state under `prefers-reduced-motion`; navigation is a
  hard cut; no springs, glows or confetti.
- **FR-007**: Every screen renders every filled cell of
  `docs/design/states.md`, plus a new "Content" table (loading, empty,
  error, offline, busy, done, disabled) and a "Browser guard" table
  (headers missing, unsupported browser, second tab) that 012 adds to that
  file. New copy keys go into both skin files in one commit.
- **FR-008**: `docs/design/no-ai-look.md` applies to every route; the page
  has a favicon, a `<title>` per route, `lang="en"`, and a clean console.
  The 003 update notice and the content notices are one plain line each in
  the tokens' amber or `textMuted`.

**Content (ADR-0013)**

- **FR-009**: The Go API serves, without a sign-in token and with the 003
  headers optional: `GET /v1/content/manifest` (current `bank_version`, the
  published non-held tracks with card counts, byte sizes and hashes;
  `Cache-Control: no-cache`, `ETag` = the `bank_version`; `304` on
  `If-None-Match`) and `GET /v1/content/{bank_version}/tracks/{slug}` (the
  track's bundle; `Cache-Control: public, max-age=31536000, immutable`,
  `ETag` = the row's hash, `Content-Encoding: gzip` when accepted; `410` with
  the current version when `{bank_version}` is not the current one; `404` for
  an unknown or held track; `503 content_unpublished` when no bundle rows
  exist). Contract: [contracts/content-api.md](./contracts/content-api.md).
  The API also answers CORS preflights for the web origin (`WEB_ORIGIN`)
  on every `/v1/*` route.
- **FR-010**: `bank.py publish` writes one `content.bundle` row per non-held
  track in its transaction (the track's cards as compact JSON, `bank_version`
  = the change set id, `sha256`, `bytes`, `card_count`), from the same build
  that writes `content.json`; `bank.py bundle --draft` fills the table on the
  draft copy (with `bank_version` `draft-<epoch seconds of the newest row>`);
  `bank.py check` also compares the rows with `content.json`. The invariant:
  concatenating the rows in track order equals `content.json`'s `cards`.
- **FR-011**: On every load the client reads the manifest (when the network
  allows), fetches the bundles of the active tracks that are missing or at
  another version, stores them in the browser cache (`Cache API`, one cache
  named `content`, keyed by the versioned URL), deletes entries of other
  versions, and builds one `Bundle` for `packages/app`: `version` and
  `bank_version` from the manifest, `tracks` = every track in the manifest,
  `cards` = the concatenation of the cached track bundles of the active
  tracks. A track without a cached bundle is retried at the next
  foreground or `online` event. With no network and cached bundles, the
  loop runs from the cache with no request on the answer path (001 FR-011).

**Storage**

- **FR-012**: The learner record on the web is a SQLite database in the
  browser's origin private file system, opened through the synchronous
  expo-sqlite web API over its worker bridge, with the same tables, SQL,
  migrations and functions as the mobile app: `db.ts` moves to
  `packages/store` (name `store`) behind a five-method `SqlDb` handle
  (`execSync`, `runSync`, `getFirstSync`, `getAllSync`,
  `withTransactionSync`) that each client binds (`bind(db)`); the web binds
  the expo-sqlite web database, mobile binds `openDatabaseSync('skillstreak.db')`;
  the web module `satisfies StoragePort` by type. The store is opened only
  when `crossOriginIsolated` is true; otherwise the browser guard of FR-007 shows.
  What differs from mobile is exactly: the database handle, the file
  location (OPFS instead of the app sandbox), and the guard.
- **FR-013**: `kv.install_id` is created by migration 3 as on mobile and
  survives sign-out and account deletion; every request carries
  `X-Platform: web` and `X-App-Version` = the web build's version
  (`apps/web/package.json` `version`, starting at `1.0.0`).

**Auth (ADR-0006 on the web)**

- **FR-014**: `apps/web/src/ports/auth.ts` is the only module that imports
  `@supabase/supabase-js`. It implements `AuthPort` with `methods`
  `['google', 'apple', 'email']`, email one-time code through
  `signInWithOtp` and `verifyOtp({ type: 'email' })`, and Google and Apple
  through `signInWithOAuth({ provider, options: { redirectTo:
  <origin>/auth/callback } })` (PKCE, full-page redirect, no popup). The
  session is kept in the browser's origin storage by supabase-js; the CSP
  allows scripts from the app origin only.
- **FR-015**: Before an OAuth redirect the client saves the route to return
  to; `/auth/callback` completes the sign-in (code exchange), runs
  `useAfterSignIn.run()`, then the 006 work-email decision, then navigates
  to the saved route. When the decision is `keep_which`, the client writes
  `kv.keep_which_pending` (the `Me` JSON) before showing
  `/sign-in/keep-which`, pauses sync while it is set, and clears it when the
  learner has chosen; on load with the key set, the client opens that route
  and keeps sync paused.

**Network and sync**

- **FR-016**: `NetworkPort` on the web is the same sync engine as mobile:
  `apps/mobile/src/sync.ts`'s engine moves to `packages/store` as
  `createSync(deps)` with injected `fetch`, `accessToken`, `refresh`,
  `signOut`, `version`, `platform`, `isForeground()`, `captureDayDone` and
  `warn`; mobile's `sync.ts` keeps every export by calling the factory; the
  web calls it with `window.fetch`, the web auth module, the web version,
  `'web'`, `document.visibilityState === 'visible'` and the web analytics
  module. `onReachable` is the `online` event. Every trigger of 003 FR-014
  fires on the web: app load, `online`, foreground, after a daily session
  done. The 005 install batch and the capture points are unchanged.
- **FR-017**: The API's version check applies `MIN_WEB_VERSION` (env,
  optional) to requests with `X-Platform: web` and `MIN_APP_VERSION` to the
  others. On 426 the web shows the update notice with a reload action
  (`notice.reload`).

**Analytics (005 on the web)**

- **FR-018**: `apps/web/src/ports/analytics.ts` is the only module that
  imports `posthog-js`. It sends the same two events as mobile with the same
  properties, distinct id = `kv.install_id`, person profiles always,
  autocapture, page views, page leaves, session replay, surveys and feature
  flags off, host `https://eu.i.posthog.com`, and is disabled when
  `VITE_POSTHOG_KEY` is unset. `captureDayDone` is called from the sync engine
  as on mobile; `flushAnalytics` and `dropQueuedEvents` run in the deletion
  sequence (005 FR-028). The web test suite mocks `posthog-js` so any other
  event fails the run (005 SC-005).

**Lifecycle and clock**

- **FR-019**: `LifecyclePort.onForeground` fires on `visibilitychange` to
  `visible` and on window `focus`, at most once per 500 ms; `ClockPort` reads
  `Date` and `Intl.DateTimeFormat().resolvedOptions().timeZone` on every call.

**Report (ADR-0011)**

- **FR-020**: The API records the platform of an install on first sight
  (`install.platform`: `ios`, `android` or `web`, from `X-Platform`, on both
  `POST /v1/install/sync` and the 003 routes) and accepts `web` in
  `learner.platform`. `api report` adds two flag lines that change no
  number: `web-anonymous learners in the beta cohort: N: <keys>` (cohort
  learners whose key is an unlinked install with platform `web`) and `web
  installs linked to an account: M`. The 60-learner fixture gains web cases
  and the golden output is updated.

**006 on the web**

- **FR-021**: The Done screen renders the 006 door card from `useDoors`, the
  `/work-email` and `/profile/account/work-email` routes render
  `useWorkEmail`, and Account gains the work-email row, with the testids and
  states 006 plan.md names for mobile, the same copy keys, and no new record
  path. 012 builds the DOM; 006 owns the flows.

**Build, checks, deploy**

- **FR-022**: `pnpm --filter web typecheck`, `lint`, `test` (vitest,
  jsdom), `build` and `e2e` (Playwright, Chromium, against `vite preview`
  with the isolation headers) exit 0 on the dev Mac with the local API and
  `ss-pg`. Build-time env: `VITE_API_URL`, `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_POSTHOG_KEY` (optional),
  `VITE_SITE_URL`; the build fails if the first three are unset.
- **FR-023**: The built `dist/` deploys to a Cloudflare Pages project
  `skillstreak-web` by direct upload with `dist/_headers` (written at build
  from the build's `VITE_*` origins) setting, for
  every path: `Cross-Origin-Opener-Policy: same-origin`,
  `Cross-Origin-Embedder-Policy: require-corp`, a CSP (`default-src 'self';
  script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' <API origin>
  <Supabase origin> https://eu.i.posthog.com; img-src 'self' data:; font-src
  'self'; style-src 'self'; worker-src 'self'; frame-ancestors 'none';
  base-uri 'self'; object-src 'none'`), `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy:
  camera=(), microphone=(), geolocation=()`; and `public/_redirects` with
  the SPA fallback `/* /index.html 200`. The origin is `app.<site domain>`
  (owner's). The API's `WEB_ORIGIN` names it. 009 T028 links to it from
  `/beta/install`.
- **FR-024**: Profile's privacy row opens `VITE_SITE_URL + '/privacy'` in a
  new tab (`rel="noopener"`).
- **FR-025**: The Done screen renders 004's `useStreak` as the uptime line
  under the summary: `streak.uptime`, then `streak.restarted` or
  `streak.longest`, `streak.freezes`, and `streak.earned` when earned, joined
  by ` | `. The day count shows one less and ticks to the new value, in the
  accent colour for one transition, 750 ms after the payoff when `tick` is
  true; under reduced motion it shows the final value at once.
- **FR-026**: Profile renders 004's `readStreak` above the rows: the streak
  line (`streak.uptime` or `streak.none`, `streak.longest`,
  `streak.restarts`, `streak.freezes`, joined by ` | `) and the week row of
  7 cells labelled `streak.week`, each cell a `streak.cell.<state>` label.
  The web has no reminder row.
- **FR-027**: Where shared copy names the device as a phone, the web renders a
  web-only key that names this browser (or "another browser or device") in both
  skins: `signin.subWeb`,
  `keep.subWeb`, `keep.browser`, `account.unsyncedWeb`,
  `account.deleteWarnWeb`, `account.errDeleteWeb`. Mobile keeps the phone keys.

### Key Entities

- **Web install**: one browser profile on the app's origin: an OPFS database
  with `kv.install_id`, a content cache, a Supabase session if signed in.
- **Manifest**: the API's current `bank_version` and its track list.
- **Track bundle**: the cards of one track at one `bank_version`, a `Bundle`
  whose `tracks` has one element; stored as a `content.bundle` row on the
  server and as a cache entry in the browser.
- **Content cache**: the browser `Cache` named `content`, keyed by versioned
  bundle URLs.
- **Route**: one URL of FR-002 and the screen it shows.
- **Store**: `packages/store`: the learner record (`db.ts`) and the sync
  engine, bound to a client's `SqlDb` and platform facts.

## Success Criteria *(mandatory)*

- **SC-001**: Kill-safety on the web: a Playwright run reloads the page at
  20 random points inside a 12-card session (between cards, after select,
  after Check) and every time the app resumes at the first card without a
  review, with the same verdict dots; 20 of 20 (001 SC-004 on the web).
- **SC-002**: Verdict latency: `verdict_ms` median over 20 answers in
  headless Chromium with the store on OPFS is under 100 ms (001 SC-003), and
  with the network blocked it is within 50 ms of the same measurement online
  (003 SC-003).
- **SC-003**: Offline loop: with cached bundles and the browser offline, a
  full session is answered with zero network requests on the answer path
  (request log), and after going online the reviews reach the local API
  within 60 s (003 SC-004).
- **SC-004**: Parity: for every non-held track, the API's bundle at the
  current `bank_version` deep-equals the cards of that track in a
  `content.json` built from the same bank state (`bank.py check`), and the
  concatenation is 4,417 cards on the 2026-09-29 bank.
- **SC-005**: Keyboard only: a Playwright run completes onboarding, a 12-card
  session and a Profile → Tracks → Profile → Account → back walk using only
  `Tab`, `Shift+Tab`, digits, `Enter`, `Space` and `Backspace`; every focused
  element has a visible outline in the accent ring colour; the URL sequence
  and `goBack()` behave as FR-002 says.
- **SC-006**: Payload: the app shell (JS and CSS of the first route, gzipped,
  excluding fonts, the SQLite wasm and content) is at most 300 KB, the wasm
  at most 300 KB gzipped, and onboarding with two tracks transfers at most
  2 MB in total on a fresh profile; measured from the Playwright request log
  and `vite build` output.
- **SC-007**: Design data: zero colour literals and zero font-size numbers in
  `apps/web/src` outside `tokens.css` (test); `tokens.css` regenerates
  byte-identical from `tokens.json` (test); every readable text colour is a
  token in `contrast.readable` (inherits 011 SC-005).
- **SC-008**: No-AI-look: a walk of `no-ai-look.md` over screenshots of every
  route at 360 px and 1280 px, in both skins, finds none; recorded in
  tasks.md Final check.
- **SC-009**: Report: on the extended fixture the two web lines print the
  expected counts and keys and every other line of the golden output is
  unchanged.
- **SC-010**: One learner across clients: the 003 SC-001 30-day fixture
  synced from the local API is restored into a fresh browser profile with
  identical card states, tracks, goals and done days (the `restore` path
  through the web ports).
- **SC-011**: Sign-in on the dev Supabase project: email code end to end in
  a browser, Google and Apple once each after the owner configures them;
  recorded with dates (pending-user until 003 T001 and the provider
  configuration exist).
- **SC-012**: 20 sessions with a 006 door on the Done screen and 20 without
  differ by at most 20 ms in time from the last answer to the Done screen
  (006 SC-008 on the web, measured with `performance.mark`).
- **SC-013**: For the same day records, the web Done and Profile lines show
  the same streak numbers as `computeStreak` and as mobile (vitest over the
  004 fixture `api/testdata/streak.json` histories through the web screens).
- **SC-014**: A web-only learner with done days around a nothing-due day:
  after the browser syncs, the server's streak of record counts across the
  empty day with its freezes unchanged (API test through `/v1/install/sync`
  with `X-Platform: web`).
- **SC-015**: No web screen contains the word "phone" in either skin
  (semantics test over every route).

## Non-goals

- A service worker, offline reload of the page, or an installable PWA
  (Decision 4; a named gap for a later feature).
- Push and reminders (004 FR-005 to FR-009): the web shows no reminder row and
  registers no push token.
- The home-screen widget (008).
- Moving the mobile app to the bundle endpoint (ADR-0013: a later feature).
- A Plain palette, a light mode, or any token the design guide lacks.
- Safari and Firefox test runs on the dev Mac beyond a manual check
  (Chromium is the automated target); polyfills for browsers without OPFS.
- Localisation, SEO, marketing pages (007), an admin page, a dashboard.
- Server-side rendering or any server other than the Go API.
- Changing any flow in `packages/app` or any shared copy other than adding
  web-only keys.
- A new ADR (owner's decision 9).

## Assumptions

- **expo-sqlite's web module can be bundled by Vite** with three aliases
  (`expo`, `react-native`, `.web.js` first), a worker entry and a wasm URL.
  Assumed from reading the module (plan.md Claims); the spike task has a
  one-day box and a named fallback: `wa-sqlite` directly with a bridge
  modelled on expo-sqlite's, behind the same `SqlDb` handle. The schema and
  every port test are unaffected by which path lands.
- **`Cross-Origin-Embedder-Policy: require-corp` breaks nothing** because
  every cross-origin request is a CORS `fetch` (API, Supabase, PostHog) or a
  navigation (OAuth). Assumed; the fallback is `credentialless`, which Expo's
  own docs use.
- **Supported browsers**: Chromium ≥ 108, Firefox ≥ 111, Safari ≥ 17 (OPFS
  synchronous access handles in a worker plus `SharedArrayBuffer` under
  isolation). Assumed; only Chromium is checked automatically.
- **Cloudflare Pages applies `_headers` and `_redirects` to a direct-upload
  project** (007 verified `_headers` indirectly and the live check is
  pending). Assumed; checked at the deploy task.
- **supabase-js 2.117 defaults to the PKCE flow and detects the code in the
  URL on the web.** Assumed; the auth task reads `createClient`'s options.
- **posthog-js keeps unsent events across reloads and can drop them.**
  Assumed; the analytics task checks the SDK and, if not, sets
  `request_batching: false` so there is nothing to drop (an offline event is
  then lost and shows up as a source disagreement, never silently).
- **Sizes**: about 4:1 gzip on the track bundles (from the JSON's
  repetition); SC-006's budgets. Assumed until measured.
- **The dev Supabase project (003 T001) exists before the sign-in tasks
  run.** It did not on 2026-09-29 (010 Claims); SC-011 is pending-user
  until then. Everything else runs against the local API and `ss-pg`.
- **The 006 flows land before lane C's 006 screens start.** 006 T005–T010
  were unchecked on 2026-09-30; the tasks name the dependency.

## Conflicts with earlier docs and code

Final values are the ones in this spec.

1. **`README.md:116-117` and `docs/strategy.md:47-48`** list "web app" as
   explicitly not in the MVP. Final: ADR-0011 (2026-09-29) put a web client
   in stage 1 after beta launch. Not rewritten (stale by CLAUDE.md's rule).
2. **`docs/idea.md:110-111`**: "Web in the MVP is a static Astro site only;
   no Expo web target". Final: a web client exists (ADR-0011); it is not an
   Expo web target (Vite, DOM), so the second half still holds. Not
   rewritten.
3. **003 FR-004** ("credentials stored only in the platform's secure
   storage"). Final for the web: supabase-js's origin storage plus the CSP
   (Decision 5); mobile unchanged.
4. **003 contracts/api.md** lists `X-Platform` as `ios` or `android`, and
   `learner.platform` has a two-value check
   (`api/db/migrations/00001_init.sql:7`). Final: `web` is a third value
   (FR-013, FR-020); the 003 contract is amended in place by the API task.
5. **005 contracts/api.md "no 401"** and `versionOK` apply one
   `MIN_APP_VERSION` to every client. Final: `MIN_WEB_VERSION` for the web
   (FR-017).
6. **011 plan.md Conflicts 6** left the sync engine in mobile and said "012
   decides". Final: it moves to `packages/store` (Decision 3).
7. **ADR-0012** says the web implements storage "with browser storage" and
   `packages/app/src/ports.ts:51` says "Web (012): browser storage". Final:
   SQLite in OPFS is browser storage; the wording stands.
8. **001 contracts/content-bundle.md** describes one file. Final: it gains
   the per-track shape and the manifest (updated in place by this feature,
   final values only); `bank_version` appears in `content.json` from the
   first publish (the committed file predates it, Claims).
9. **stage.md candidate 12** and **009 tasks.md:127** wait for "the task that
   deploys the web client". Final: tasks.md names it (T044).

## Claims

| Claim | Status |
| --- | --- |
| ADR-0011: full-parity web client after launch; anonymous web use allowed; cleared storage = new install; the 005 report should flag web-anonymous learners | Verified: `docs/adr/0011-web-client-in-stage-1.md:1-17`, 2026-09-30 |
| ADR-0012: DOM renderer, no react-native-web, navigation not shared, ports implemented per client | Verified: `docs/adr/0012-headless-shared-layer-dom-renderer.md:1-46`, 2026-09-30 |
| ADR-0013: per-track versioned bundles from the API, cached by the client; mobile keeps its asset; the API is the one runtime reader of the bank | Verified: `docs/adr/0013-content-bundles-served-by-api.md:1-36`, 2026-09-30 |
| 005 does not mention the web anywhere and the report has no platform flag | Verified: `grep -i web` over `specs/1-mvp/005-instrumentation/{spec,plan,tasks}.md` and `contracts/api.md` returns nothing; `api/report.go` and `api/metrics.go` contain no `platform`, 2026-09-30 |
| `learner.platform` accepts only `ios`/`android`; `install` has no platform column; the sync handler stores platform only for those two values | Verified: `api/db/migrations/00001_init.sql:7,11-16`; `api/handlers.go:333-334`, 2026-09-30 |
| The API has no CORS handling | Verified: `grep -F Access-Control api/*.go` returns nothing, 2026-09-30 |
| The API's routes are `GET /healthz`, `PUT /v1/me`, `POST /v1/sync`, `GET /v1/me/export`, `DELETE /v1/me/data`, `DELETE /v1/me`, `POST /v1/install/sync`, `POST /v1/beta/signup` | Verified: `api/handlers.go:54-65`, 2026-09-30 |
| `versionOK` applies one `MIN_APP_VERSION` to every request that runs it | Verified: `api/auth.go:44-50`, 2026-09-30 |
| The `content` schema's comment already names the API bundle endpoint as its reader; `content_reader` has SELECT on every table | Verified: `api/db/migrations/00002_content.sql:2-3,97-99`, 2026-09-30 |
| `bank.py publish` builds the bundle inside its transaction and `check` compares the bank with `content.json` | Verified: `scripts/bank.py:461-464,546,608-622`; `scripts/bank_bundle.py:159-166`, 2026-09-30 |
| The committed `content.json` is 6,391,407 bytes, 12 tracks, 4,417 cards, and has no `bank_version` key (the first publish, 010 T035, is unchecked) | Verified: `ls -la`, a Python read of the top-level keys, `specs/1-mvp/010-question-bank/tasks.md:177`, 2026-09-30 |
| Per-track compact JSON sizes: nestjs 423,429 B (smallest) … linux 932,790 B (largest); go 468,943 B | Verified: Python sum of compact-JSON card sizes per track, 2026-09-30 |
| `apps/mobile/src/db.ts` imports only `expo-sqlite` and `core`, opens the database at module load, and uses exactly `execSync`, `runSync`, `getFirstSync`, `getAllSync`, `withTransactionSync` | Verified: `apps/mobile/src/db.ts:1-2,103,106-111,186,198,204,251`; the mobile test fakes the same five (`apps/mobile/test/db.test.ts:6-31`), 2026-09-30 |
| `sync.ts` imports `react-native` (`AppState`, `Platform`), `expo-network`, `app.json`, `./analytics`, `./auth`, `./db`; the engine is `request`/`run`/`scheduleRetry` | Verified: `apps/mobile/src/sync.ts:2-19,56-176`, 2026-09-30 |
| `auth.ts` is the only supabase-js import on mobile; `methods` is decided by `Platform.OS`; the calls are `signInWithOtp`, `verifyOtp`, `signInWithIdToken` | Verified: `apps/mobile/src/auth.ts:1-8,18,46-51,68,79`, 2026-09-30 |
| `analytics.ts` configures PostHog with `host eu.i.posthog.com`, `disabled` when keyless, `bootstrap.distinctId = install_id`, `personProfiles 'always'`, lifecycle events, geoip, flags and surveys off | Verified: `apps/mobile/src/analytics.ts:13-23`, 2026-09-30 |
| `StoragePort` (with the three 006 record methods), `AuthPort`, `NetworkPort`, `LifecyclePort`, `ClockPort`, `AnalyticsPort` as the web must implement them | Verified: `packages/app/src/ports.ts:52-76,82-94,105-115,119-121,125-128,132-136`, 2026-09-30 |
| `useAppView` takes a `Bundle` and uses `bundle.cards` ids and `bundle.tracks` membership; `useSessionFlow` exposes `onKey`; `useCopy` reads `SkinContext` | Verified: `packages/app/src/flows/appView.ts:34-37`; `flows/session.ts:214-223,297-303`; `copy/index.ts:41-63`, 2026-09-30 |
| The mobile client loads the bundle with `require('./assets/content.json')`, owns a view-state machine (`today, profile, tracks, signin, keepwhich, account`) and keeps the keep-which `Me` in memory | Verified: `apps/mobile/App.tsx:22,30,47-52,72-81`, 2026-09-30 |
| Mobile's Session renders one primary button with testids `check`/`submit`/`next` | Verified: `apps/mobile/src/screens/Session.tsx:49-53`, 2026-09-30 |
| 006's flows: `useDoors({ ports, day })`, `useWorkEmail`, `workEmailDue`; mobile testids `door-<door>`, `door-more`, `door-hide`, `door-email`, `door-invite`, `work-email`, `work-save`, `work-skip`, `account-work` | Verified: `specs/1-mvp/006-payer-signals/contracts/flows.ts:71-123`; `plan.md:118-121`, 2026-09-30 |
| 006 flow tasks T005–T010 are unchecked; T001 (StoragePort methods) is done | Verified: `specs/1-mvp/006-payer-signals/tasks.md:97-198`; commit `324b890`, 2026-09-30 |
| expo-sqlite 57.0.3 web: `SQLiteModule.ts` imports `registerWebModule, NativeModule` from `expo` and creates the worker from `new URL('./worker', window.location.href)`; the worker imports `AccessHandlePoolVFS` and `wa-sqlite.wasm`; the sync bridge is `SharedArrayBuffer` + `Atomics`; `SQLiteDatabase.js` imports `Platform` from `react-native`; the web entry uses `requireNativeModule` from `expo` | Verified: `node_modules/expo-sqlite/web/SQLiteModule.ts:3,23`; `web/worker.ts:10,20-22,782,790`; `web/WorkerChannel.ts:32-33,45,104-106`; `build/SQLiteDatabase.js:1`; `build/ExpoSQLite.web.js:1-11`, 2026-09-30 |
| Expo docs: expo-sqlite web is alpha; needs COOP `same-origin` and COEP (Expo shows `credentialless`) for `SharedArrayBuffer`; Metro must treat `.wasm` as an asset; `openDatabaseAsync` is recommended on web because the sync API blocks through the bridge; `firstSync` and the sync API are supported on Web | Verified: `npx ctx7@latest docs /websites/expo_dev` (sdk/sqlite "Web setup"), `/expo/expo` (`packages/expo-sqlite/skills/expo-sqlite/references/web-and-config.md`, `SQLiteDatabase.ts`), 2026-09-30 |
| Supabase web OAuth: `signInWithOAuth({ provider: 'apple' \| 'google', options: { redirectTo } })`; `redirectTo` must be allow-listed in the dashboard; the PKCE callback exchanges the code with `exchangeCodeForSession` | Verified: `npx ctx7@latest docs /supabase/supabase` (`auth-apple.mdx` "Using the OAuth flow for web", social-auth `route.ts`, expo social-auth example), 2026-09-30 |
| Versions today: vite 8.3.1, @vitejs/plugin-react 6.1.1, react-router 7.18.4 (latest 7.x; 8.4.0 needs react ≥ 19.2.7), @tanstack/react-router 1.170.40, @playwright/test 1.63.0, @testing-library/user-event 14.6.7, posthog-js 1.435.1, @supabase/supabase-js 2.117.2, expo-sqlite 57.0.3, wa-sqlite 1.0.0, react 19.3.0 (workspace stays on 19.2.3) | Verified: `npm view <pkg> version` and `peerDependencies`, 2026-09-30 |
| Node 22.22.3 and pnpm 10.23.0 satisfy vite 8 (`^20.19.0 \|\| >=22.12.0`), react-router 7 (`react >=18`), supabase-js (`node >=22`) | Verified: `.tool-versions`, `pnpm --version`, `npm view … engines`, 2026-09-30 |
| `@playwright/test` is not in the workspace lockfile; Playwright Chromium builds exist under `~/Library/Caches/ms-playwright/` from the MCP tool; 007 used the MCP, not `@playwright/test` | Verified: `grep -c '@playwright/test' pnpm-lock.yaml` = 0; `ls ~/Library/Caches/ms-playwright`; `specs/1-mvp/007-static-site/tasks.md:10`, 2026-09-30 |
| `packages/app` pins react 19.2.3 as a peer and dev dependency, typescript ~6.0.3, vitest 5.0.2, @testing-library/react 16.3.3, jsdom 30.1.1, eslint 10.11.0, typescript-eslint 8.71.0 | Verified: `packages/app/package.json:16-33`, 2026-09-30 |
| `.npmrc` sets `node-linker=hoisted`; the workspace globs `apps/*` and `packages/*` | Verified: `.npmrc`, `pnpm-workspace.yaml:1-3`, 2026-09-30 |
| The site's `_headers` carries the CSP, nosniff, referrer and permissions headers; the site origin placeholder is `https://skillstreak.invalid` | Verified: `apps/site/public/_headers:1-5`; `apps/site/astro.config.mjs:8`, 2026-09-30 |
| 009 T028 adds the browser link to `/beta/install` "when 012's deploy task is done" and the task is unnamed | Verified: `specs/1-mvp/009-beta-launch/tasks.md:51,127`, 2026-09-30 |
| `SITE_URL` on mobile is a placeholder constant | Verified: `apps/mobile/src/config.ts:3`, 2026-09-30 |
| Design data: `tokens.json` has 15 colours, 19 type roles, 13 space steps, 4 radii, ring width 1, 8 motion numbers and the two skins; `contrast.readable` lists `text, textMuted, accent, error, amber` | Verified: `docs/design/tokens.json:4-67`, 2026-09-30 |
| `states.md` has 9 screen tables plus the update notice; no content or browser-guard table | Verified: `docs/design/states.md:13-134`, 2026-09-30 |
| `motion.md` says the 150 ms transition "exists for 012 and later polish" and reduced motion skips the payoff | Verified: `docs/design/motion.md:9,22-24`, 2026-09-30 |
| 001 FR-011 already reads "content is a versioned bundle per track, served by the API … until 012 ships, the mobile app carries the bundle as an asset" | Verified: `specs/1-mvp/001-daily-loop/spec.md:210-214`, 2026-09-30 |
| 001 Non-goals hand keyboard answering to 012 | Verified: `specs/1-mvp/001-daily-loop/spec.md:273`, 2026-09-30 |
| Cloudflare Pages honours `_headers` (indirect) | Verified indirectly by 007 (`specs/1-mvp/007-static-site/research.md:75`), 2026-09-29; the live check is 007 T021, still open |
| Vite bundles expo-sqlite's web module with aliases, a worker entry and a wasm URL | Assumed; spike task with a one-day box and the `wa-sqlite` fallback |
| `require-corp` is compatible with every cross-origin request the app makes | Assumed; fallback `credentialless` |
| Supported browsers (Chromium ≥ 108, Firefox ≥ 111, Safari ≥ 17) | Assumed; Chromium checked, the rest user-owned |
| Cloudflare Pages `_redirects` SPA fallback on a direct-upload project | Assumed; deploy task |
| supabase-js web defaults: PKCE and `detectSessionInUrl` | Assumed; auth task |
| posthog-js persists its queue across reloads and offers a way to drop it | Assumed; analytics task, fallback `request_batching: false` |
| Track bundles compress about 4:1; SC-006 budgets are reachable | Assumed; measured at the e2e task |
| The OPFS access-handle pool refuses a second tab cleanly | Assumed; spike task |
| A web learner accepts a one-time content download of 0.5–2 MB on first visit | Assumed; ADR-0013 accepted the trade |
