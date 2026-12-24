# Feature Specification: Static Site

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-09-29

**Status**: Approved 2026-09-29

**Input**: `specs/1-mvp/stage.md` candidate feature 007: "Astro site and beta
sign-up", within the stage scope item "Static Astro site with landing,
privacy, terms, support and beta sign-up pages" (`stage.md:41-42`), and the
stage Claims row "App stores require privacy policy and support URLs —
Assumed; verify when `007` is specced" (`stage.md:204`).

Terms (learner, client, install, beta launch, beta cohort, payer signal, goal,
track, skin) follow [`CONTEXT.md`](../../../CONTEXT.md).

This feature is the public face of SkillStreak before and during the beta: a
static site with a landing page, the legal pages the app stores require, a
support page, an account-deletion page and a beta sign-up form. It is not the
web client ([ADR-0011](../../../docs/adr/0011-web-client-in-stage-1.md), built
in `012-web-client`) and it runs none of the daily loop. Every page is plain
HTML and CSS, built once and served from a static host; the only dynamic
piece is one form that posts to the existing Go API.

Decided by the user on 2026-09-29 through this spec and not reopened here:

1. Five public pages plus a done page and a 404: `/`, `/privacy`, `/terms`,
   `/support`, `/delete-account`, `/beta`, `/beta/done`.
2. Beta sign-up emails are stored in our own Postgres through one new
   account-free route on the Go API. No form service, no Supabase data path,
   no host-side function ([plan.md](./plan.md), Decisions).
3. The site loads nothing from a third party: no analytics, no cookies, no
   font CDN, no consent banner.
4. The Terminal Prestige skin is the site's look, on desktop and phone.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A recruited engineer decides in one screen (Priority: P1)

An engineer lands on `/` from the recruitment channel that 009 chooses. In
one screen they see what SkillStreak is, try one real question, and either
join the beta or leave. They never see a price, a fake number or a promise
the MVP does not keep.

**Why this priority**: the beta cohort must reach 50 learners within 26 days
of beta launch (`stage.md`, Risks). The landing page is the last step before
the sign-up; a page that reads as generated or over-claims loses the very
people the product is for (memory: "UI is the product's main selling point").

**Independent Test**: open `/` on a 360 px wide phone viewport and on a
1280 px desktop viewport with JavaScript disabled. Confirm the claim, the
question card, the three devices and the beta call to action are visible
without horizontal scroll, every link resolves, and nothing on the page is a
price, a testimonial, a logo wall or a learner count. Enable JavaScript and
answer the question with the keyboard.

**Acceptance Scenarios**:

1. **Given** `/` loads on any viewport from 360 px up, **When** the page is
   rendered, **Then** it shows, in this order, the one-line claim, the
   question card, the "join the beta" action, the three devices (verdict map,
   ghost race, uptime streak) and a footer with links to privacy, terms and
   support (FR-003), with no horizontal scroll (SC-006).
2. **Given** JavaScript is enabled, **When** the visitor presses `1`–`4` or
   clicks an option on the question card, **Then** the card shows the
   verdict and the exit line at once, and no request leaves the page
   (FR-016).
3. **Given** JavaScript is disabled, **When** `/` loads, **Then** the card
   still shows the question and its options, and the beta link still works
   (FR-002).
4. **Given** the page loads, **When** its requests are listed, **Then** every
   one is to the site's own origin (FR-005).

---

### User Story 2 - An engineer joins the beta (Priority: P1)

The engineer types their email on `/beta`, submits, and sees a page that says
an invite will come by email. The founder later reads the list and sends
invites by hand through the 009 channel.

**Why this priority**: it is the funnel's endpoint; the cohort is recruited
through it.

**Independent Test**: with the API running locally against Postgres in Docker
and the site built with `PUBLIC_API_URL=http://localhost:8080`, submit the
form with JavaScript disabled. Confirm the browser lands on `/beta/done`, and
`psql` shows one `beta_signup` row with the lower-cased email and the
`source` from the link. Submit the same email twice more and a malformed one;
confirm one row.

**Acceptance Scenarios**:

1. **Given** `/beta`, **When** a visitor submits a valid email, **Then** the
   browser arrives at `/beta/done` and the server holds one row with that
   email, lower-cased, and the time (FR-010, FR-011).
2. **Given** the same email is submitted again, **When** the server receives
   it, **Then** the visitor still arrives at `/beta/done` and there is still
   one row (FR-011).
3. **Given** the visitor reached `/beta` from a link with `?src=team`,
   **When** they submit, **Then** the row's `source` is `team` (FR-010).
4. **Given** an email that is not an email, **When** the visitor submits,
   **Then** the browser returns to `/beta` with an error shown and no row is
   stored (FR-011).
5. **Given** JavaScript is disabled, **When** the visitor submits, **Then**
   scenarios 1, 2 and 4 hold unchanged; only the `source` of scenario 3 is
   not captured, because a static page cannot read `?src=` without a
   script (FR-002, FR-010).
6. **Given** the visitor wants off the list, **When** they read `/support`,
   **Then** it tells them how to ask, and the founder can delete the row
   (FR-012).

---

### User Story 3 - A learner reads what happens to their data (Priority: P1)

A learner, or an app reviewer, opens `/privacy` from the store listing or
from inside the app and finds what the app collects, where it goes, why, and
how to have it deleted. `/terms` tells them what they agree to by using a
beta.

**Why this priority**: both stores require a public privacy policy URL
before the app can be listed, and Apple requires the link inside the app
(Claims). Analytics is on by default with no toggle, and 005 and ADR-0007 rely
on this page to disclose it (005 FR-018).

**Independent Test**: walk the data inventory in `plan.md` ("Data
inventory") row by row and find the sentence in `/privacy` that covers each
row. Walk the terms checklist in `plan.md` the same way against `/terms`.

**Acceptance Scenarios**:

1. **Given** `/privacy`, **When** it is read against the data inventory,
   **Then** every row (what, why, where it is stored, who processes it, how
   long, how to delete it) has a matching statement (FR-006, SC-005).
2. **Given** `/privacy`, **When** a learner looks for analytics, **Then** it
   says analytics is on by default, names PostHog Cloud EU, lists the two
   events and their fields, and says they carry no personal data (FR-006).
3. **Given** `/privacy` or `/delete-account`, **When** a learner wants their
   data gone, **Then** each names the in-app path and the email path, and
   says deletion is immediate and permanent on the server and requested from
   PostHog (FR-009).
4. **Given** `/terms`, **When** it is read against the terms checklist,
   **Then** every item has a matching statement (FR-007).
5. **Given** either page, **When** it is rendered, **Then** it shows a "last
   updated" date that equals the date of the last commit touching it
   (FR-017).

---

### User Story 4 - Someone needs help or wants their account deleted from outside the app (Priority: P2)

A learner who uninstalled the app wants their account gone. They find
`/delete-account` from the store listing, follow the email path, and the
founder deletes the account. Another learner has a question and finds the
support address on `/support`.

**Why this priority**: Google Play requires a web link for account deletion
requests when the app offers account creation, and Apple requires a support
URL with contact information (Claims). Few learners will use either.

**Independent Test**: from a clean browser, reach `/delete-account` and
`/support` from the landing footer, confirm each states the contact address,
and confirm the deletion page states what to send and what happens next.

**Acceptance Scenarios**:

1. **Given** `/support`, **When** it is rendered, **Then** it shows the
   support email address as text and as a `mailto:` link, what to include,
   and answers the questions in FR-008 (FR-008).
2. **Given** `/delete-account`, **When** it is rendered, **Then** it shows the
   in-app path, the email path with what to include, that deletion is
   permanent and immediate on the server, that PostHog deletion is requested,
   and the time within which an emailed request is carried out (FR-009).
3. **Given** the founder receives a deletion request by email, **When** they
   act on it, **Then** the plan names the exact commands (`plan.md`,
   "Founder-run deletion") and no new UI is needed (FR-009).

---

### Edge Cases

- **API down or unreachable at submit.** The form is a plain HTML POST, so the
  browser shows its own connection error. The `/beta` page states the
  support email under the form so the visitor can still write in (FR-010).
- **API reachable but the site URL misconfigured.** The API redirects to
  `SITE_URL`, a server setting. A wrong value sends the visitor to the wrong
  place after a stored sign-up; the live check in `tasks.md` submits once
  through the real site.
- **Bots.** A hidden honeypot field filled in, or more than 5 submissions a
  minute from one address, is answered exactly like success and stored
  nowhere. The address is held in memory for the limiter and never written
  anywhere (FR-011).
- **Visitor submits before the API is deployed.** The site is not published
  until the API host from 003 T005 exists; `/beta` is never live without it
  (plan.md, Dependencies).
- **Case and whitespace in emails.** Trimmed and lower-cased before storing;
  `A@B.example` and `a@b.example` are one row (FR-011).
- **`?src=` with junk.** Anything outside `[a-z0-9-]{1,32}` is stored as
  null, and the sign-up is still stored (FR-011).
- **Legal text changes after learners joined.** The page's "last updated"
  date changes with the commit; nothing is emailed. The beta invite (009)
  points to the current text.
- **Legal review not done before beta launch.** The pages ship with the
  draft marked as such in a visible line under the title until the
  user-owned review task closes; the app stores are not applied to before
  it does (tasks.md T003).
- **JavaScript disabled.** Every page and the form work; only the question
  card's verdict and the inline form error need a script (FR-002).
- **Prefers reduced motion.** The question card's reveal has no animation to
  remove; the page sets `transition: none` under `prefers-reduced-motion`
  as the mockup does (FR-004).
- **Store reviewer opens the URLs before the site has a custom domain.**
  The host's default `*.pages.dev` URL serves the same pages over HTTPS, so
  review can proceed; the store metadata is updated to the custom domain
  when it lands (plan.md, Hosting).

## Requirements *(mandatory)*

### Functional Requirements

**Pages and rendering**

- **FR-001**: The site serves these pages at these paths, each with a
  `<title>`, a meta description, a canonical URL, the SkillStreak favicon and
  a shared header and footer: `/` (landing), `/privacy`, `/terms`,
  `/support`, `/delete-account`, `/beta`, `/beta/done`, and a `404` page. The
  done page carries `noindex`. A `sitemap-index.xml` and `robots.txt` exist.
- **FR-002**: Every page is a static file built ahead of time; nothing is
  rendered per request. Every page is usable with JavaScript disabled,
  including the beta form. Client-side script is limited to two pieces: the
  question card's verdict on `/` and the inline error message on `/beta`,
  together under 10 KB compressed.
- **FR-003**: `/` shows, in this order: the one-line claim ("Skills decay.
  Yours won't."), a sub-line that names the daily 3-minute session and the
  three goals (Learn, Refresh, Polish), one question card, the "join the beta"
  action linking to `/beta`, the three devices (verdict map, ghost race,
  uptime streak) each with its own fragment as in `16fc8d5:mockups/landing.html`, one
  line for teams ("Bring your team? Tell us.") linking to `/beta?src=team`,
  and the footer. The card shows a real question from the question bank
  (`kubernetes-L2-01-debugging-pods-q02`, `content/kubernetes/kubernetes-L2-01-debugging-pods.md:64-88`)
  rendered as options; the source comment in the page names the question id.
  The page shows no price, no pricing link, no team dashboard, no learner
  count, no testimonial, no logo wall, no store badges, and no track count.
- **FR-004**: The site uses the Terminal Prestige tokens
  (`16fc8d5:mockups/landing.html:12-42`): canvas `#040506`, surface `#0D0E12`,
  hairline `#1F2128`, text `#E6E7EB` and `#8A8F98`, accent `#3DD68C`, error
  `#FF6363`, amber `#F5A623`; Inter for prose and JetBrains Mono for
  terminal, code and meta text; 1 px rings and no drop shadows; transitions
  of 120–180 ms or none, no springs, no type-on outside the card's verdict;
  `prefers-reduced-motion` removes transitions. `#5C616B` (`--text-3`) is not
  used for any readable text, because it fails 4.5:1 on the canvas. The
  following never appear on any page: middle-dot meta chains ("A · B · C"),
  footer watermarks or "built with" lines, phone status bars, three or more
  identical cards in a row, synthetic zigzag chart data, warning colours on
  healthy states, chrome brighter than content, gradient text, emoji, stock
  illustrations.
- **FR-005**: Every request a page makes goes to the site's own origin:
  fonts are served from the site, images and scripts are bundled, and no
  analytics, tag, pixel, embed or consent banner exists. The one cross-origin
  request the site causes is the form POST to the API (FR-010). The site sets
  no cookie.
- **FR-015**: Every page uses semantic landmarks (`header`, `main`, `nav`,
  `footer`), one `h1`, a visible focus ring on every interactive element, and
  text contrast of at least 4.5:1 for all readable text; the question card
  options are keyboard-operable.
- **FR-016**: The question card on `/` never sends anything: answering it
  changes the DOM only. It stores nothing, not even in `localStorage`.
- **FR-017**: `/privacy` and `/terms` each show a "last updated" date kept in
  the page's front matter and equal to the date of the last commit that
  changed the page; the git history is the version record. Each carries a
  visible "draft, under review" line until tasks.md T003 closes.

**Legal and support content**

- **FR-006**: `/privacy` states, in plain English, for each row of the data
  inventory in `plan.md`: what is collected, why, where it is stored and by
  whom (the API host, Supabase, PostHog Cloud EU), how long it is kept, and
  how it is deleted. It names the controller (the founder, with a contact
  address), says analytics is on by default with no in-app toggle, lists the
  two PostHog events and their fields, says events carry no personal data
  and PostHog stores no client IP (005 FR-018), covers the beta sign-up list
  (this feature) and the invite emails and work-email domains of 006, states
  the learner's rights (access, correction, deletion, objection, complaint
  to a supervisory authority) and how to exercise them, and gives the
  in-app and email deletion paths. It has a "last updated" date (FR-017).
- **FR-007**: `/terms` states: the service is a beta that may change or end
  (stage kill rules, in plain words) and that the founder may close the beta;
  who may use it (adults, or the age the review sets); that content is
  written and verified by people but may be wrong and is not professional
  advice; that the learner keeps their own data and may delete it; what is
  not allowed (scraping the question bank, abusing the API, sharing the beta
  build outside the cohort); that there is no fee and no warranty in the
  beta; the governing law and contact (user-owned inputs); and a "last
  updated" date (FR-017).
- **FR-008**: `/support` shows the support email as text and as a `mailto:`
  link, what to include (device, app version from the Profile screen, what
  happened), the expected reply time, and short answers to: how sync works
  and why sign-in is optional; how to delete the account (link to
  `/delete-account`); how to get off the beta list; how to report a wrong
  question (the question id shown on the card). It links to `/privacy` and
  `/terms`. It contains a postal or legal contact line if the review (T003)
  requires one.
- **FR-009**: `/delete-account` shows: the in-app path (Profile › Account ›
  Delete account, two confirmations, 003 FR-006); the email path (write to
  the support address from the sign-in email, subject "Delete my account");
  what is deleted (the account and every server row, at once and for good;
  PostHog data requested for deletion, 005 FR-026) and what is not
  (nothing is kept; on-device data goes when the app is uninstalled); and
  that an emailed request is carried out within 30 days, normally within 7.
  The founder carries it out with the commands in `plan.md` ("Founder-run
  deletion"); no new UI or endpoint is added.

**Beta sign-up**

- **FR-010**: `/beta` shows one form: an email field (`type="email"`,
  `required`, `autocomplete="email"`), a hidden honeypot field, a hidden
  `source` field that the page's script fills from `?src=` when present
  (empty without JavaScript; a known limit, and 009 may add a static
  per-channel page if it needs script-free attribution), and one submit
  button. The form is a plain HTML `POST` with
  `application/x-www-form-urlencoded` to `<API origin>/v1/beta/signup`, set
  at build time from `PUBLIC_API_URL`. Under the form, one line says what the
  email is used for (the beta invite and beta-only messages), links to
  `/privacy`, and gives the support address as a fallback. On return with
  `?error=1` the page shows one error line ("That didn't look like an email.
  Try again, or write to <support address>."). `/beta/done` says an invite
  will come by email and links back to `/`.
- **FR-011**: The API route `POST /v1/beta/signup` (contract in
  [`contracts/api.md`](./contracts/api.md)) takes the form body without a
  token or app-version header, trims and lower-cases the email, and:
  - stores `(email, source, created_at)` with `email` as the key, so a
    repeat is a no-op;
  - accepts an email of 3–254 characters with exactly one `@` and at least
    one `.` after it; anything else is invalid;
  - stores `source` only when it matches `[a-z0-9-]{1,32}`, otherwise null;
  - treats a non-empty honeypot, or a sixth request within 60 s from one
    client address, as success without storing anything;
  - keeps the client address only in memory for the limiter, never in a row,
    a log line or a header echo;
  - answers `303 See Other` to `<SITE_URL>/beta/done` on success and on
    silent drops, and to `<SITE_URL>/beta?error=1` on an invalid email;
  - rejects a body over 4 KiB with 413 and anything but the form content
    type with 415.
- **FR-012**: The founder reads and prunes the list with `psql` against the
  production database (`plan.md`, "Founder-run commands"); there is no
  export endpoint, no admin page, no email sending, and no confirmation
  email. A sign-up email is used only to send the beta invite and beta-only
  messages, and is deleted on request (via `/support`) or when the beta list
  is retired at the stage checkpoint, whichever is first. The `source`
  column's `team` count is reported next to 005's payer-signal figures,
  labelled single-sourced (005 FR-024).

**Build, checks and hosting**

- **FR-013**: The site lives at `apps/site/` in the pnpm workspace with
  pinned dependencies. `pnpm --filter site build`, `pnpm --filter site check`
  (`astro check`), `pnpm --filter site links` (internal link and head-tag
  check over `dist/`) and `pnpm --filter site lhci` (Lighthouse CI
  assertions over `dist/`) all exit 0 on a clean clone, with no network but
  the package registry. No CI service exists in this repo; these run locally
  before each deploy.
- **FR-014**: The site is served over HTTPS from a static host at a
  user-owned domain, with a `404` page, `robots.txt`, a sitemap, `noindex` on
  `/beta/done`, and these response headers: a `Content-Security-Policy`
  that allows only the site origin for everything and the API origin for
  `form-action`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`, and
  `Permissions-Policy` denying camera, microphone and geolocation.

### Key Entities

- **Page**: one static route with a title, a description, a canonical URL
  and a body; seven public pages and a 404.
- **Legal document**: `/privacy` or `/terms`; has a "last updated" date and a
  draft flag; versioned by git.
- **Beta sign-up**: an email (key, lower-cased), an optional `source` slug,
  and a created time. Not linked to a learner, an install or any app data.
- **Data inventory**: the table in `plan.md` that lists every data item the
  product collects; `/privacy` is written from it and checked against it.

## Success Criteria *(mandatory)*

- **SC-001**: Lighthouse CI over `dist/` for every page asserts: performance
  score at least 0.95, accessibility 1.0, best practices at least 0.95, SEO
  at least 0.95, `errors-in-console` passing, third-party request count 0,
  total transfer at most 250 KB, script transfer at most 10 KB. On
  `/beta/done` the SEO category is replaced by its individual audits
  (`document-title`, `meta-description`, `http-status-code`, `link-text`,
  `crawlable-anchors`, `robots-txt`, `hreflang`, `canonical`), because the
  `noindex` that FR-001 requires fails the `is-crawlable` audit by design and
  holds the category at 0.66. Checked automatically.
- **SC-002**: `astro check` reports 0 errors; the build succeeds; the link
  check finds 0 broken internal links and every page has a `<title>`, a
  meta description, a canonical URL and the favicon link. Checked
  automatically.
- **SC-003**: With JavaScript disabled, submitting the beta form lands on
  `/beta/done` and one `beta_signup` row exists with the lower-cased email
  and the `source`. Checked in a browser against the local API.
- **SC-004**: The API's beta tests pass: valid email stored once across
  three submits; invalid email redirects to the error URL with no row;
  honeypot and the sixth request in a minute redirect to done with no row;
  junk `source` stored as null; oversized body 413; wrong content type 415;
  the `beta_signup` table has no address, user-agent or learner column.
  Checked automatically.
- **SC-005**: Every row of the plan's data inventory and every item of the
  terms checklist maps to a sentence on `/privacy` or `/terms`, recorded as
  a table in `tasks.md` Final check. Checked by walk-through.
- **SC-006**: Every page at 360 px and 1280 px viewports has
  `document.documentElement.scrollWidth <= window.innerWidth`, and its
  screenshot at both widths shows the FR-003 order on `/`. Checked with
  Playwright.
- **SC-007**: On the live site, `/`, `/privacy`, `/terms`, `/support`,
  `/delete-account` and `/beta` answer 200 over HTTPS with the FR-014
  headers, `/nope` answers 404, and one real submit stores one row. Checked
  with `curl` and `psql` after deploy.
- **SC-008**: A walk of the FR-004 banned-tells list over screenshots of
  every page at both widths finds none, recorded in `tasks.md` Final check.
  Checked by walk-through.

## Decisions

Settled by the user on 2026-09-29 through this spec.

1. **Sign-ups go to our Postgres through the Go API** (FR-011). Trade-off:
   `/beta` cannot go live before the API is hosted (003 T005), and the API
   gains one unauthenticated write route with a bot guard; in exchange no new
   processor holds emails, the privacy policy stays short, and the list sits
   next to the invite emails 006 already stores.
2. **No analytics on the site** (FR-005). Trade-off: no page-view funnel;
   the sign-up rows and their `source` are the only measure, and the host's
   request counts give a rough visits number. In exchange: no cookie, no
   consent banner, no third-party script, and a privacy policy that says so.
3. **Plain HTML form, no JavaScript needed** (FR-002, FR-010). Trade-off:
   the API answers with redirects rather than JSON, and the error state is
   one line; in exchange the form works everywhere, including with script
   blockers, which the audience uses.
4. **A separate `/delete-account` page** (FR-009), not an anchor on
   `/support`, so the Play Console field has a page that is only about
   deletion.
5. **Legal text is drafted by the agent from the data inventory and reviewed
   by the user** (FR-006, FR-007; tasks.md T003). The pages ship marked as
   drafts until the review closes.

## Non-goals

- The web client: the daily loop, onboarding, sign-in and sync on the web
  (`012-web-client`, ADR-0011). Nothing on this site is a client or an
  install in `CONTEXT.md` terms.
- The team dashboard and anything from `2-b2b/`.
- Payments, prices, plans, checkout.
- Store listing metadata, screenshots and the test-channel build (009); this
  feature only supplies the URLs 009 enters.
- The beta invite email and the recruitment channel (009).
- A blog, docs, SEO landing pages per track, a changelog.
- Sending any email from the site or the API.
- Localisation; the site is in English.
- Server-side rendering, edge functions, an admin UI, a dashboard.
- Cookie consent tooling: nothing on the site needs consent.

## Assumptions

- **The stores accept a `*.pages.dev` URL until the custom domain lands.**
  Assumed; the store rules ask for an active, publicly reachable URL and do
  not name domain requirements (Claims).
- **A plain form POST from the site to the API origin is not blocked by
  browsers.** Assumed on the standard that navigational form submissions
  are not subject to CORS; verified in a browser at SC-003.
- **The audience uses script blockers often enough that a no-JavaScript form
  matters.** Assumed; the cost of the choice is small either way.
- **Lighthouse thresholds in SC-001 are reachable for a static page with two
  self-hosted font families.** Assumed; measured at tasks.md T019, and the
  fonts are trimmed (weights, subsets) before any threshold is lowered.
- **The 30-day deletion window in FR-009 satisfies the review.** Assumed;
  T003 may shorten it.
- **Cloudflare Pages remains available for new static projects on the Free
  plan through the MVP.** Assumed; the fallback is any static host that
  serves a directory, since the build has no host-specific code beyond the
  `_headers` file.

## Conflicts with stale docs

- `README.md:18-31` and `CLAUDE.md:40` describe a Stage 0 demand-probe
  landing page with a 10-question demo, email thresholds and manager
  interviews. Stage 0 was skipped (ADR-0001). This site is the MVP's public
  face, not the probe: one question, no thresholds, no probe metrics.
- `README.md:32-33` says to register the domain now. Still true; it is
  user-owned tasks.md T001.
- `a71d762:mockups/landing.html:296-297` has a "pricing" link and a "start free"
  action, and `:380-418` a teams band that links to the dashboard mockup.
  Prices and the dashboard are out of the stage (`stage.md:49-52`); FR-003
  drops the pricing link, replaces "start free" with the beta action and
  reduces the teams band to one line.
- `stage.md:28` says "all 12 tech tracks"; `content/` has 17 track
  directories on 2026-09-29 (`ls content/`), some held out (ADR-0009). The
  site therefore names no track count (FR-003).
- `docs/idea.md:110-111` matches this spec ("static Astro site only").

## Claims

| Claim | Status |
| --- | --- |
| Apple: apps must link to their privacy policy in App Store Connect and within the app; the policy must detail collection, use and sharing | Verified: `npx ctx7@latest docs /websites/developer_apple_app-store_review` (guideline 5.1.1), 2026-09-29 |
| Apple: a Privacy Policy URL is required for all apps in App Store Connect; a Support URL is required and must give contact information (address, email or phone) | Verified: `npx ctx7@latest docs /websites/developer_apple_help_app-store-connect` (App privacy; Platform version information), 2026-09-29 |
| Apple: account deletion must be offered in-app when accounts can be created | Verified: same App Store Review source (5.1.1(v)), 2026-09-29; 003 already provides it |
| Google Play: an app that enables account creation must provide an in-app deletion path **and** a web link where users can request deletion, declared in the Data safety form; the page must load and be about deletion | Verified: support.google.com/googleplay/android-developer/answer/13327111, fetched 2026-09-29 |
| Google Play: a privacy policy link on the store listing and within the app is required for apps that access sensitive data or permissions, on an active URL | Verified: support.google.com/googleplay/android-developer/answer/9859455, fetched 2026-09-29. Whether SkillStreak's data (email for sign-in, sync records) counts as sensitive is assumed yes; the link costs nothing either way |
| Astro's current release is 7.3.5 | Verified: `npm view astro version`, 2026-09-29 |
| Astro 7 needs Node 22.12.0 or newer; the repo pins Node 22.22.3 | Verified: `npx ctx7@latest docs /withastro/docs` (install-and-setup), `.tool-versions`, 2026-09-29 |
| `astro check` needs `@astrojs/check` and `typescript` and exits 1 on errors | Verified: same Astro docs (cli-reference, upgrade-to v3), 2026-09-29 |
| Astro bundles `<script>` tags and ships no framework JavaScript by default | Verified: same Astro docs (client-side-scripts), 2026-09-29 |
| Astro's `fonts` config can serve Inter and JetBrains Mono from the site origin (Fontsource or local provider) | Verified that the config exists with `weights`, `subsets`, `formats`: same Astro docs (guides/fonts), 2026-09-29. Whether it is stable or behind `experimental.fonts` in 7.3.5 is assumed stable from the import path shown; tasks.md T007 checks |
| Lighthouse CI can serve `dist/` itself and assert category scores, `resource-summary` sizes and counts | Verified: `npx ctx7@latest docs /googlechrome/lighthouse-ci` (configuration.md), 2026-09-29 |
| The question `kubernetes-L2-01-debugging-pods-q02` exists, is verified, and asks for `kubectl logs api --previous` | Verified: `content/kubernetes/kubernetes-L2-01-debugging-pods.md:64-88`, 2026-09-29 |
| 005 already has an account-free API route pattern (`POST /v1/install/sync`) and stores invite emails server-side | Verified: `specs/1-mvp/005-instrumentation/contracts/api.md:7-58`, 2026-09-29 |
| 003's SC-007 deletion check counts only tables with a `learner_id` FK, so `beta_signup` (no such column) does not affect it | Verified: `specs/1-mvp/003-api-sync/data-model.md:137`, `tasks.md:110`, 2026-09-29 |
| `#5C616B` on `#040506` is below 4.5:1 | Verified by computing relative luminance (about 3.2:1), 2026-09-29; the Lighthouse contrast audit in SC-001 re-checks it |
| The repo has no git remote and no CI configuration | Verified: `git remote -v` empty, no `.github/`, 2026-09-29 |
| Default-on analytics disclosed in the privacy policy is adequate for EU learners | Assumed (005 Claims); the user-owned legal review (T003) is where it is checked |
| Emails for the beta list need no separate consent step beyond the form and its purpose line | Assumed; T003 |
