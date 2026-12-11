# Feature Specification: One design on the site and on mobile

**Feature Branch**: none (single-developer repo; work lands on `main`)

**Created**: 2026-12-11

**Status**: Part A approved by the owner 2026-12-11 ("proceed with part a").
Part B stays drafted and is not approved: it conflicts with ADR-0021 and
`stage.md` ("Gate" below). Open questions 2 to 4 were settled on 2026-12-11 with the
recommendation given for each; Part A is built ([tasks.md](./tasks.md)).

**Input**: the owner's request of 2026-12-11 to move the mobile app and the
marketing site to the current design, so that it is the only one;
`docs/design/` ("Marked by hand", 014); `mockups/redesign-2026-10/` (boards
at phone 360×800 and the 4×1 widget); `mockups/README.md` ("Where the
earlier design is still live"); `specs/1-mvp/007-static-site/spec.md`;
`specs/1-mvp/011-shared-layer/spec.md`;
[ADR-0021](../../../docs/adr/0021-web-is-the-beta-launch-client.md).

Terms follow [`CONTEXT.md`](../../../CONTEXT.md): learner, track, goal,
daily session, learner day, client, install, skin, appearance, beta launch,
Preview. "The design" means "Marked by hand" as `docs/design/` defines it.
"The earlier design" means "Terminal Prestige": near-black canvas, one
green accent, Inter and JetBrains Mono, terminal vocabulary.

Other names used here:
- "The site" means `apps/site`, the static Astro site.
- "Mobile" means `apps/mobile` (iOS and Android) and its Android widget
  module.
- "The generator" means `scripts/design-tokens-to-css.mjs`.

Every load-bearing claim is tagged as verified (source and date) or assumed
(reason, and the cost if wrong). All verifications are 2026-12-11 at
`main@16fc8d5` unless another date is given.

## Summary and why

Three clients show a learner the product, and they do not look like one
product. The web client is the design throughout. The site and mobile still
wear the earlier design: other colours, other fonts, another mark, and on
mobile another vocabulary ("pass", "✔ exit 0", "uptime 14d").

A recruited learner meets the site first and the web client second. Today
that is a black page with a green accent, then grey paper with a
highlighter. The product's credibility claim is that people wrote and
checked every card; two unrelated looks in one sign-up undercut it.

This feature has two parts that ship separately:

- **Part A, the site.** Restyle `apps/site` on the design's tokens, fonts,
  mark and rules. Same pages, same routes, same form, same budgets.
- **Part B, mobile.** Move `packages/app`, `apps/mobile` and the Android
  widget to `docs/design/tokens.json` and `docs/design/copy/en.json`, give
  mobile the two appearances, remove the skin engine, and delete
  `docs/design/legacy/`.

When both are done there is one design, one token file, one copy map and
one mark in the repository.

## Gate

Part A is in the stage's scope: `stage.md` lists the static Astro site
under "In" (verified: `specs/1-mvp/stage.md:41`).

Part B is not. `stage.md` lists the iOS and Android apps and the widget
under "Out", "decided after launch" (verified: `specs/1-mvp/stage.md:58`).
ADR-0021 says built mobile code "stays in the repo, untouched by the
redesign until then" (verified:
`docs/adr/0021-web-is-the-beta-launch-client.md:31-33`). 014 froze mobile on
the earlier design for that reason and called the freeze reversible "when
its post-launch decision is made" (verified:
`specs/1-mvp/014-redesign/spec.md:68-77`).

So this spec asks the owner for one of two things (open question 1):

- approve Part A alone and leave Part B drafted until the post-launch
  mobile decision; or
- open Part B now, which needs ADR-0021 and `stage.md` amended first.

Nothing in Part B starts on the strength of this document.

## Decisions by the author (2026-12-11; each reversible)

1. **One feature, two parts, in this order.** The site is small (9 pages,
   5 components, 2 stylesheets), is what a new learner sees first, and is
   in scope. Mobile is larger (9 screens, 11 components, a native widget)
   and gated. Each part is independently shippable and testable.
2. **The site follows the device's appearance and has no control for it.**
   The site's script budget is 10 KB (verified:
   `apps/site/lighthouserc.json`, `resource-summary:script:size`), and a
   stored choice would need script before first paint. `prefers-color-scheme`
   needs none. Reversible: a control can come with an account-aware site.
3. **The site's tokens are generated, not copied.** The generator writes a
   second stylesheet for the site from `docs/design/tokens.json`. The
   earlier design reached the site as a hand copy of a mockup (verified:
   `apps/site/src/styles/tokens.css:1-5`), which is how it drifted.
4. **The site's three "signature devices" are replaced, not restyled.**
   They are the verdict map, the ghost race and the "uptime streak"
   (verified: `specs/1-mvp/007-static-site/spec.md:238-239`;
   `apps/site/src/components/Devices.astro:31,38`). Uptime, restarts and
   maintenance windows are the earlier design's vocabulary, which the
   product no longer uses. The section instead shows three things the web
   client really does: a card with its verdict and why; the week row with a
   day a freeze covered; "Written and checked by people" with Report a
   problem. Content is open question 2.
5. **Mobile gets both appearances, following the device by default.**
   Stored per install like the web's `kv.appearance` (014 author decision
   3). Today mobile is fixed (verified: `apps/mobile/app.json:9`,
   `"userInterfaceStyle": "light"`, over a dark-only token file).
6. **The skin engine is removed, not kept dormant.** `CONTEXT.md` says the
   product ships one skin and the learner does not choose it (verified:
   `CONTEXT.md:65-66`). Mobile still offers Terminal and Plain (verified:
   `packages/app/src/copy/index.ts:9-11`;
   `apps/mobile/src/screens/Profile.tsx:19-21`). After Part B there is one
   copy map and no skin type, context, label-font switch or Profile row.
7. **`docs/design/legacy/` is deleted in the last task of Part B, not
   before.** Until then mobile reads it and its tests assert against it.
8. **No mechanics change.** Neither part changes what a screen does or
   when. The second-edition proposals (`mockups/second-edition-2026-12/`)
   are not in this feature.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The site and the web client are one product (Priority: P1)

A recruited learner opens the landing page, joins the beta, and follows the
link to the web client. Colours, type, the mark and the wording of the
sample card are the same on both sides of the link.

**Why this priority**: it is the first thing every learner in the cohort
sees, and it is in the stage's scope.

**Independent test**: build the site and the web client; open the landing
page and the web client's first card side by side in each appearance.

**Acceptance scenarios**:

1. **Given** a device set to light, **When** the landing page loads,
   **Then** the ground is the design's light canvas, text is its ink, and
   no colour on the page is outside `docs/design/tokens.json`.
2. **Given** a device set to dark, **When** any site page loads, **Then**
   it uses the dark values of the same tokens, with no flash of the other
   appearance.
3. **Given** the landing page's sample card, **When** the visitor picks an
   option and checks, **Then** the verdict reads "Right" or "Not quite"
   with the highlighter mark or the pen squiggle, as the web client's
   Verdict does, and the card is still the real bank card it is today.
4. **Given** any site page, **When** it is inspected, **Then** its fonts
   are Schibsted Grotesk and IBM Plex Mono served from the site's origin,
   and Inter and JetBrains Mono are not requested.
5. **Given** the browser tab of the site and of the web client, **When**
   both are open, **Then** both show the tally mark.
6. **Given** reduced motion, **When** the sample card is checked, **Then**
   nothing moves; the verdict and its mark are shown at once.

### User Story 2 - The site keeps every promise 007 made (Priority: P1)

The restyle changes how the site looks and nothing else it guarantees.

**Why this priority**: 007's budgets and privacy rules are launch
requirements; a restyle that breaks one is a regression.

**Independent test**: run the site's existing checks on the restyled build.

**Acceptance scenarios**:

1. **Given** the restyled build, **When** `pnpm --filter site lhci` runs,
   **Then** every assertion in `lighthouserc.json` passes unchanged:
   performance, accessibility 1.0, best practices, SEO, no console errors,
   no third-party request, total size and script size.
2. **Given** the restyled build, **When** `pnpm --filter site check` and
   `pnpm --filter site links` run, **Then** both pass.
3. **Given** any page, **When** its requests are listed, **Then** every one
   goes to the site's own origin except the beta form's POST (007 FR-005).
4. **Given** the beta form, **When** it is submitted valid, invalid and
   while the API is down, **Then** it behaves as today; only its look
   changed.

### User Story 3 - Drift is caught by a check, not by eye (Priority: P1)

A later edit that puts a raw colour or a second font into the site fails a
check before it ships.

**Why this priority**: the site drifted because nothing checked it. CI runs
`typecheck`, `lint` and `test` per package, and the site defines none of
the three (verified: `.github/workflows/ci.yml`;
`apps/site/package.json` scripts are `dev`, `build`, `check`, `links`,
`lhci`, `deploy`).

**Independent test**: add a raw hex colour to a site component; CI fails.

**Acceptance scenarios**:

1. **Given** a raw colour, length from outside the scales, duration or
   easing in `apps/site/src`, **When** the site's lint runs, **Then** it
   fails and names the file and line, as the web's does.
2. **Given** `docs/design/tokens.json` changed without regenerating,
   **When** the site's test runs, **Then** it fails on the stale
   stylesheet.
3. **Given** a pull request, **When** CI runs, **Then** the site's
   typecheck, lint and test run in the JS/TS job.

### User Story 4 - Mobile reads the one token file and the one copy map (Priority: P2, gated)

A developer changes a colour in `docs/design/tokens.json` or a word in
`docs/design/copy/en.json`. Web, site, mobile and the widget all change.

**Why this priority**: it is the structural half of Part B, and everything
visible on mobile depends on it. Gated on open question 1.

**Independent test**: change one token and one copy string; run every
package's suite; each client's snapshot of that value moves.

**Acceptance scenarios**:

1. **Given** `packages/app`, **When** it is read, **Then** it imports
   tokens from `docs/design/tokens.json` and copy from
   `docs/design/copy/en.json`, and nothing in the repository imports from
   `docs/design/legacy/`.
2. **Given** the skin engine, **When** the repository is searched, **Then**
   `Skin`, `SKINS`, `SkinContext`, `labelFontFor`, `tokens.skins` and the
   three `profile.skin*` keys are gone, with the web's exclusion for them.
3. **Given** `apps/mobile/src`, **When** its lint runs, **Then** a raw
   colour, duration or easing fails it.
4. **Given** the Android widget, **When** its test runs, **Then** each
   constant in `Colors.kt` equals a `docs/design/tokens.json` value for
   each appearance, and its placeholder strings equal `en.json`'s
   `widget.*`.

### User Story 5 - The daily loop on a phone is the design (Priority: P2, gated)

A learner opens the app, answers today's cards and reaches Done. Every
screen matches `docs/design/states.md` and the phone frames of the boards.

**Why this priority**: the daily loop is the product.

**Independent test**: on a device or simulator in each appearance, run
onboarding, a session with all four inputs, and Done; compare each state
with its row in `states.md`.

**Acceptance scenarios**:

1. **Given** an options card, **When** the learner picks and checks,
   **Then** the option, verdict and explanation show the states of
   `states.md` "Session", in the web client's words.
2. **Given** a typed, a reveal and an order card, **When** each is
   answered right and wrong, **Then** each shows its `states.md` states,
   including "Count mine as right" and "Coming back sooner".
3. **Given** the day's last card, **When** it is answered, **Then** Done
   shows the streak number with its highlighter, the week row with today
   sealed, and the motion of `motion.md` `seal` and `tick`.
4. **Given** a device set to dark, light, or the in-app choice, **When**
   any screen opens, **Then** it uses that appearance from first frame.
5. **Given** reduced motion on the device, **When** any screen animates,
   **Then** only fades of 120 ms or less remain (`motion.md` rule 3).
6. **Given** a 360-wide phone, **When** the longest code block in the bank
   is shown, **Then** it scrolls sideways in its well and Open wide works.

### User Story 6 - Everything around the loop on a phone (Priority: P3, gated)

Profile, Tracks, sign-in, Keep which, Account, Work email, the reminder row
and the widget match the design.

**Independent test**: walk each screen in `states.md` on a device; place
the widget and step it through its six states.

**Acceptance scenarios**:

1. **Given** Profile, **When** it opens, **Then** it shows the streak
   line, the week row, Tracks, Account, Appearance (System, Dark, Light),
   the reminder row and Privacy, and no skin control.
2. **Given** the 4×1 widget, **When** it is in each of: no data, not
   onboarded, N due, done, nothing due, new day pending, **Then** it
   matches board 5 in the device's appearance.
3. **Given** the reminder, **When** it fires, **Then** its title and body
   are `en.json`'s `reminder.title` and `reminder.body`.

### Edge Cases

- **A learner mid-session when the update installs.** Answers already
  given are kept; the next card renders in the new design. No migration of
  stored data is needed: neither part changes the store.
- **A stored skin.** An install that chose Plain has a stored skin value.
  It is ignored and may be left in place; it is never read again.
- **A mobile-only state the boards lack.** If a mobile screen has a state
  with no row in `states.md`, the row is added there first.
- **The site's size budget.** The design uses up to eight font faces; the
  site's total budget is 256 KB per page. Pages load only the faces they
  use (FR-006).
- **A font file fails to load on the site.** `font-display: optional`
  stands: the fallback is used and nothing reflows.
- **Dark-mode screenshots in store listings.** Out of this feature.

## Requirements *(mandatory)*

### Functional Requirements

#### Part A, the site

- **FR-001**: The generator MUST write a stylesheet for the site from
  `docs/design/tokens.json`, holding the colour tokens for both
  appearances keyed on `prefers-color-scheme`, and the font, type, space,
  size, radius and motion tokens. The site MUST NOT hold a hand-written
  token block.
- **FR-002**: `apps/site/src` MUST hold no raw colour, duration or easing,
  and no length outside the token scales, checked by the same script the
  web uses or a copy of its rules.
- **FR-003**: Every site page MUST use the design's canvas, surface, ink,
  hairline and control-edge tokens for grounds, text and edges; the
  highlighter only for something earned; the pen only for something to
  fix. The radial gradient on `body` is removed.
- **FR-004**: This requirement replaces 007 FR-004's token list. 007
  FR-004's list of things that never appear stands, and
  `docs/design/no-ai-look.md` applies to the site in full.
- **FR-005**: Fonts MUST be Schibsted Grotesk and IBM Plex Mono, from the
  `@fontsource` packages, self-hosted and unmodified (014 author decision
  7), latin subset, `font-display: optional`. `@fontsource/inter` and
  `@fontsource/jetbrains-mono` are removed from the site.
- **FR-006**: The site MUST declare only the font faces its pages use, and
  the layout MUST preload at most four, as it does today. The 256 KB total
  and 10 KB script budgets stand.
- **FR-007**: The header MUST show the brand mark as the web client's
  `BrandMark` draws it, and `public/favicon.svg` MUST be the tally mark,
  the same file the web client serves.
- **FR-008**: The landing page's sample card MUST render as the web
  client's card does: the meta line, the prompt, option rows with letter
  badges, Check, then the verdict with its mark or squiggle and the "Why".
  The card id and its content do not change. Its words come from
  `docs/design/copy/en.json` where a key exists.
- **FR-009**: Buttons and links MUST follow the web's Button: one ink
  primary action per page, secondary as a ring, no coloured button.
- **FR-010**: The devices section MUST be replaced as author decision 4
  says, pending open question 2.
- **FR-011**: The site MUST follow the device's appearance with no control
  and no script for it, and MUST set `color-scheme` to match.
- **FR-012**: Motion MUST use the design's `press`, `select`, `verdict`,
  `mark` and `squiggle` tokens and no other, and reduced motion removes
  every transform.
- **FR-013**: `apps/site/package.json` MUST define `typecheck`, `lint` and
  `test` so that CI's JS/TS job runs `astro check`, the raw-values check
  and a stale-stylesheet test for the site.
- **FR-014**: Routes, page titles, descriptions, `noindex` flags, the
  sitemap, the `_headers` file, the beta form's fields and its POST MUST
  NOT change.

#### Part B, mobile (gated)

- **FR-020**: `packages/app/src/tokens.ts` MUST import
  `docs/design/tokens.json`. Types that name colours and type roles follow
  the new file.
- **FR-021**: `packages/app` MUST expose one copy map, `en.json`, through
  the existing `t` and `fill`. The skin engine is removed (author decision
  6), and `apps/web/src/app/copy.ts` loses its five-key exclusion.
- **FR-022**: `apps/mobile/src/theme.ts` MUST derive colours for the
  active appearance, type styles, space, radii, sizes and motion from the
  tokens, and hold no design literal, as today's test requires.
- **FR-023**: Mobile MUST support Dark, Light and System appearance.
  `app.json` `userInterfaceStyle` becomes `automatic`. The choice is
  stored per install and applied before the first frame.
- **FR-024**: Mobile MUST bundle Schibsted Grotesk at 400, 500, 600, 700
  and 800 and IBM Plex Mono at 400, 500 and 600, unmodified, with their
  OFL texts. The Inter and JetBrains Mono files are removed.
- **FR-025**: Mobile's components MUST cover, under the web's names where
  one exists, every component state in `docs/design/states.md` that mobile
  shows: Button, Option, Verdict, Explanation, CodeWell with Open wide,
  Blank, TypedInput, AnswerPair, RevealInput, OrderSlots,
  ProgressSegments, StreakNumber, WeekCell, Row, Field, SegmentedControl,
  GoalChoice, TrackRow, ChoiceCard, Notice, Sheet, DoorCard, Avatar,
  BrandMark, plus the mobile-only ReminderRow.
- **FR-026**: Each of mobile's 9 screens MUST render every state its
  `states.md` section lists, plus the states `states.md` marks as not on
  the web at launch that mobile has: the daily reminder and "Update
  required".
- **FR-027**: Minimum touch target, button, option and input heights MUST
  be the `size` tokens. The phone gutter is `gutter-phone`.
- **FR-028**: Motion MUST follow `docs/design/motion.md` token for token,
  including its reduced-motion column.
- **FR-029**: `apps/mobile/src` MUST pass a raw-values check for colours,
  durations and easings.
- **FR-030**: The Android widget's `Colors.kt` MUST hold the token values
  it uses for both appearances and follow the device's appearance. Its
  strings come from `en.json` `widget.*`. The widget MUST show the six
  states of board 5.
- **FR-031**: The reminder's notification text MUST come from `en.json`
  `reminder.*`.
- **FR-032**: When no file imports from it, `docs/design/legacy/` MUST be
  deleted, `docs/design/README.md` loses its `legacy/` row, and
  `mockups/README.md` "Where the earlier design is still live" is removed.
- **FR-033**: The Maestro flow `e2e/skin-toggle.yaml` is replaced by one
  that switches Appearance and checks the ground changed.

### Key Entities

- **Token file** (`docs/design/tokens.json`): after this feature, the only
  one. Read by the generator (web and site stylesheets) and by
  `packages/app` (mobile and the widget's test).
- **Copy map** (`docs/design/copy/en.json`): after this feature, the only
  one.
- **Appearance** (`system`, `dark`, `light`): stored per install on web
  and mobile; not stored on the site.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A search of `apps/site/src` for the earlier design's values
  (`#040506`, `#3DD68C`, `Inter`, `JetBrains`) returns nothing.
- **SC-002**: `pnpm --filter site lhci` passes with `lighthouserc.json`
  unchanged.
- **SC-003**: In each appearance, every text pair the site uses is one
  `docs/design/contrast.md` already lists at 4.5:1 or better.
- **SC-004**: CI's JS/TS job fails on a raw colour added to
  `apps/site/src`, and on a site stylesheet staler than the token file.
- **SC-005**: The owner opens the landing page and the web client side by
  side in both appearances and records "one product" in the review note.
  This is Part A's only manual check.
- **SC-006** *(Part B)*: A search of the repository outside `specs/` and
  `docs/adr/` for `design/legacy`, `terminal.json`, `plain.json`, `Skin`
  and `skin` returns nothing but `CONTEXT.md`'s glossary entry.
- **SC-007** *(Part B)*: `pnpm --filter mobile test`, `pnpm --filter app
  test` and both typechecks pass. Expectations change only for design
  values, words and the removed skin; no behavioural expectation changes.
- **SC-008** *(Part B)*: Every row of `states.md` that mobile shows has a
  rendered test in each appearance at 360×800.
- **SC-009** *(Part B)*: The widget test asserts every `Colors.kt`
  constant against the token file for both appearances.
- **SC-010** *(Part B)*: One reviewer session on a device in each
  appearance finds no screen laid out differently from its siblings (the
  ADR-0021 UI gate, applied to mobile).

## Non-goals

- Any mechanics change, and every proposal in
  `mockups/second-edition-2026-12/`.
- New site pages, a pricing page, analytics, or a site appearance control.
- Rewriting the site's claims or the beta sign-up flow, except as open
  question 3 decides.
- Releasing mobile to a store, TestFlight or Play testing; store listing
  art; push delivery; Google and Apple sign-in.
- Practice on mobile.
- An iOS widget, tablet layouts, landscape beyond Open wide.
- Editing closed specs. 007 FR-004 and 014 FR-006 are superseded by this
  spec's FR-004 and FR-020, and say so here, not there.

## Open questions for the owner

1. **The gate.** Approve Part A alone and leave Part B drafted until the
   post-launch mobile decision (recommended), or open Part B now by
   amending ADR-0021 and `stage.md` first?
2. **The devices section.** Is the replacement in author decision 4 right:
   a card with its verdict and why, the week row with a freeze, and
   "Written and checked by people"? The ghost race could stay as a fourth,
   since `no-ai-look.md` rule 14 allows it.
3. **Stale launch copy on the site.** The landing page says "iOS and
   Android first; a web version follows", and `/beta/install` gives
   TestFlight and Play testing steps. ADR-0021 made the web the launch
   client. Fix both in Part A (recommended: one line and one page), or
   leave them to 009?
4. **Timing against beta launch (no later than 2026-12-20).** Ship Part A
   before launch, so the cohort never sees two designs, or just after, to
   keep launch risk down? Recommended: before, only if SC-002 passes on
   the first build; otherwise the first change after launch.
5. **Mobile's default appearance.** System, as on the web (recommended),
   or Dark, to match what the earlier design looked like?

## Assumptions

- The generator can emit a second stylesheet with `prefers-color-scheme`
  selectors. Assumed: it already emits the same values under
  `[data-appearance]` and a `system` media block for the web (verified:
  `apps/web/src/styles/tokens.css`), so the selectors differ and the
  values do not. If wrong, the cost is a small second generator.
- Eight unmodified latin font faces fit the site's per-page budget when
  only used faces are declared. Assumed: the faces are 15 to 25 KB each
  (verified sizes: Schibsted Grotesk 24 to 25 KB, IBM Plex Mono 15 to
  16 KB, from the `@fontsource` latin files), and the landing page needs
  about four. If wrong, FR-006 drops a weight on the site.
- Schibsted Grotesk and IBM Plex Mono are available as static `.ttf` files
  at the weights FR-024 names, for Expo's font loader. Assumed, not
  checked. If wrong, mobile uses the nearest available weights and the
  type tokens gain a mobile note.
- `en.json` covers every key mobile uses. Verified in part: the two legacy
  maps have 162 keys each, and all but five (`profile.skin`,
  `profile.skinTerminal`, `profile.skinPlain`, `glyph.diffMinus`,
  `glyph.diffPlus`) exist in `en.json`. Not verified: that each shared
  key's new wording fits its mobile screen.
- The boards' phone frames and widget board are complete enough to build
  from. Assumed from the brief's deliverables (verified:
  `mockups/redesign-2026-10/BRIEF.md:113-114`). 014 found the boards off
  the token scales in places and built to tokens; Part B does the same.

## Conflicts with earlier docs and code

- **ADR-0021 and `stage.md` against Part B.** See "Gate".
- **007 FR-004** fixes the earlier design's tokens for the site (verified:
  `specs/1-mvp/007-static-site/spec.md:246-258`). FR-004 here replaces it.
- **014 FR-006** requires mobile to read `docs/design/legacy/` (verified:
  `specs/1-mvp/014-redesign/spec.md:521-522`). FR-020 and FR-032 here end
  that.
- **011's skins** (two copy maps, a label font per skin) against
  `CONTEXT.md` "Skin". Author decision 6 follows `CONTEXT.md`.
- **The site's launch copy against ADR-0021.** Open question 3.
- **`no-ai-look.md` rule 13 against the design's own Button.** Rule 13 says
  every button is a hairline ring (001 FR-016). 014 built an ink primary
  button (verified: `apps/web/src/components/button.css`,
  `[data-variant='primary']`). FR-004 applies `no-ai-look.md` to the site
  except rule 13, and FR-009 follows 014's Button. The rule file itself is
  not edited here.
- **Closed specs cite removed mockups.** 001, 002, 004, 007 and 011 cite
  files deleted from `mockups/`; `mockups/README.md` records it. Not
  changed here.

## Claims

| Claim | Status |
| --- | --- |
| The site is in stage scope; mobile and the widget are out until a post-launch decision | Verified: `specs/1-mvp/stage.md:41,58`; `docs/adr/0021-web-is-the-beta-launch-client.md:31-33` |
| The site's tokens are a hand copy of the earlier design | Verified: `apps/site/src/styles/tokens.css:1-33` (canvas `#040506`, accent `#3dd68c`, Inter, JetBrains Mono) |
| The site depends on `@fontsource/inter` and `@fontsource/jetbrains-mono` and declares six faces | Verified: `apps/site/package.json`; `apps/site/src/styles/fonts.css` (six `@font-face` rules) |
| The site's favicon is the earlier mark | Verified: `apps/site/public/favicon.svg` (`#040506` ground, `#3DD68C` squares) |
| The site has 9 pages, 5 components, 1 layout | Verified: `apps/site/src/pages` (6 and 3 under `beta/`), `src/components`, `src/layouts` |
| The site's budgets are 256 KB total, 10 KB script, no third-party request, accessibility 1.0 | Verified: `apps/site/lighthouserc.json` |
| CI does not check the site | Verified: `.github/workflows/ci.yml` runs `pnpm -r --if-present typecheck`, `lint` and `pnpm -r test`; `apps/site/package.json` defines none of them |
| The site's devices use uptime vocabulary | Verified: `apps/site/src/components/Devices.astro:31,38` |
| The site says mobile comes first | Verified: `apps/site/src/pages/index.astro:25`; `apps/site/src/pages/beta/install.astro:11,18` |
| Mobile reads tokens and copy from `docs/design/legacy/` through `packages/app` | Verified: `packages/app/src/tokens.ts:2`; `packages/app/src/copy/index.ts:5-6`; `apps/mobile/src/theme.ts:3` |
| The legacy token file is one dark palette with skins | Verified: `docs/design/legacy/tokens.json` (`color` has 15 keys and no appearance level; `skins` at lines 64-67) |
| Mobile offers two skins | Verified: `packages/app/src/copy/index.ts:9-11`; `apps/mobile/src/screens/Profile.tsx:19-21`; `apps/mobile/e2e/skin-toggle.yaml` |
| The legacy copy uses terminal vocabulary | Verified: `docs/design/legacy/copy/terminal.json` (`verdict.pass` "pass", `done.seal` "✔ exit 0", `streak.uptime` "uptime {days}d") |
| Mobile has 9 screens, 11 components and 22 test files | Verified: `apps/mobile/src/screens`, `src/components`, `test` |
| Mobile's fonts are Inter and JetBrains Mono at two weights each | Verified: `apps/mobile/assets/fonts`; `apps/mobile/src/theme.ts:16-21` |
| The widget holds four colour constants checked against the legacy tokens | Verified: `apps/mobile/modules/skillstreak-widget/android/src/main/java/com/skillstreak/widget/Colors.kt:4-9`; `apps/mobile/test/widget-native.test.ts:9-10,23-26` |
| The web excludes five legacy-only keys from its copy check | Verified: `apps/web/src/app/copy.ts:31` |
| `en.json` has `widget.*` and `reminder.*` keys | Verified: `docs/design/copy/en.json:258-281` |
| The 014 delivery includes phone frames and the widget | Verified: `mockups/redesign-2026-10/BRIEF.md:91,113-114`; `mockups/redesign-2026-10/boards/5-web-only-widget.html` exists |
| The web client's favicon is the tally mark | Verified on branch `claude/second-edition-mockups` (PR 15), not on `main`: `apps/web/public/favicon.svg` |
