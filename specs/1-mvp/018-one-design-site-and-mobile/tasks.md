# Tasks: One design on the site (018 Part A)

**Input**: [spec.md](./spec.md) (Part A approved 2026-12-11), [plan.md](./plan.md)
(approved 2026-12-11 with the three assumed answers; the owner's words, relayed
from another session: "Yes please proceed there with best practices for the
project to be finished").

**Scope**: Part A only. Part B has no tasks.

**Order**: generator and checks first (groups A and E of plan.md "Ownership"),
so the restyle is written under the checks; then base and fonts, components,
pages; then verification and records.

All verifications below were run on 2026-12-11 in a cloud container (Node
22.23.5, pnpm 10.28.0, Chromium 1243), on a branch cut from the PR 15 branch.

## Format: `[ID] [Story] Description`

## Phase 1: Generator and checks

- [x] T001 [US1] Add `--target site` to `scripts/design-tokens-to-css.mjs`: the same `:root` list, light colours in a plain `:root`, dark under `prefers-color-scheme: dark`, the web type step and reduced-motion blocks, no `[data-appearance]`. The default target stays the web's. **Verify**: `node scripts/design-tokens-to-css.mjs --print | diff - apps/web/src/styles/tokens.css` is empty, with and without a positional source; `--target nope` exits 1. Done: both diffs empty; exit 1.
- [x] T002 [US1] Add `"tokens"` to `apps/site/package.json` and generate `apps/site/src/styles/tokens.css`. **Verify**: line 1 says generated; no `data-appearance` in the file. Done.
- [x] T003 [US3] Write `apps/site/scripts/check-raw-values.mjs`: imports `checkSource` from the web's script; checks each `.css` except the generated one, and in each `.astro` every `<style>` block as CSS and the front matter and every `<script>` as TypeScript; reports `file:line`. **Verify**: on the unrestyled site it exits 1. Done: 207 findings before the restyle.
- [x] T004 [US3] Add `typecheck` (`astro check`), `lint` and `test` (`node --test test/*.test.mjs`) to `apps/site/package.json`; `check` stays. **Verify**: the three run with `PUBLIC_API_URL` unset, as in CI. Done.
- [x] T005 [US3] Write `apps/site/test/tokens.test.mjs`, `design.test.mjs`, `rawValues.test.mjs` and `test/fixtures/raw.astro`. **Verify**: `pnpm --filter site test`. Done: 10 pass, 0 fail (11 after T037).

## Phase 2: Base and fonts

- [x] T006 [US1] Replace `@fontsource/inter` and `@fontsource/jetbrains-mono` with `@fontsource/schibsted-grotesk` and `@fontsource/ibm-plex-mono` at 5.3.0, the web's pins. **Verify**: `design.test.mjs` "two font packages and no other". Done.
- [x] T007 [US1] Rewrite `src/styles/fonts.css`: six faces (Schibsted Grotesk 400, 600, 700, 800; IBM Plex Mono 400, 600), latin, `font-display: optional`. **Verify**: `design.test.mjs` "six faces". Done.
- [x] T008 [US1] Write `src/styles/base.css` (reset, type-role classes, focus ring, wrap, buttons, page head, prose, field, error notice, mark, reduced motion) and import it in `Base.astro`; the old base rules leave with the old `tokens.css`. The wrap composes to 1220 px from `column-card`, `column-checked-aside`, `space-8` and two gutters, the width it had. **Verify**: lint. Done.
- [x] T009 [US1] `Base.astro` preloads Schibsted 400 and 800 and Plex Mono 400 and 600; `index.astro` and `beta/install.astro` stop preloading weight 500. **Verify**: `design.test.mjs` "preloads four". Done.
- [x] T010 [US1] `public/favicon.svg` becomes the web client's file. **Verify**: `design.test.mjs` "favicon". Done.

## Phase 3: Components

- [x] T011 [US1] `Header.astro`: the tally glyph and wordmark as `BrandMark` draws them; "Support" as a quiet link; "Join the beta" as a small secondary button. **Verify**: lint; screenshot. Done.
- [x] T012 [US1] `Footer.astro` and `Legal.astro` on the caption, label and title roles; the draft line as a dashed ring in ink (the design has no amber). **Verify**: lint; `/privacy/` screenshot. Done.
- [x] T013 [US1] `QuestionCard.astro`: meta line, prompt, code well, four option rows with letter badges, Check, the verdict panel with mark or squiggle, "Why", "Try again"; keys A to D, 1 to 4 and Enter; DOM only. The "Why" is the card's own, from `apps/mobile/assets/content.json` (id `kubernetes-L2-01-debugging-pods-q02`). **Verify**: Playwright in each appearance: a wrong pick gives "Not quite" with tags "Answer" and "Your pick"; Try again, then a right pick gives "Right"; with reduced motion no transform animation runs. Done.
- [x] T014 [US1] `Devices.astro`: three rows (a verdict with its mark; the week row with a freeze day; "Written and checked by people"), hairlines between, no cards. **Verify**: lint; `design.test.mjs` finds no "uptime" or "exit 0". Done.

## Phase 4: Pages

- [x] T015 [US1] `index.astro`: the hero on token layout; one primary "Join the beta"; the note reads "Free during the beta. It runs in your browser." **Verify**: no horizontal scroll at 1280 and 390. Done.
- [x] T016 [US2] `beta/index.astro`: the form on `column-form` with the Field look; the honeypot hidden by clip, still `aria-hidden` and out of the tab order; field names, `action` and the script unchanged. **Verify**: the form's `action` and input names equal the baseline build's. Done.
- [x] T017 [US1] `beta/done.astro`, `beta/install.astro`, `support.astro`, `delete-account.astro`, `404.astro`: page head and prose on the shared rules; the "✔ exit 0" and "✘ exit 404" lines become plain labels. **Verify**: lint; screenshots. Done.

## Phase 5: Verification

- [x] T018 [US2] FR-014: compare the build with a build of the branch point. **Verify**: the 9 routes, each page's `<title>`, description, robots meta, canonical, form `action` and input names, and `_headers`, `robots.txt`, `sitemap-0.xml`, `sitemap-index.xml` are equal. Done: all equal.
- [x] T019 [US2] SC-002: `pnpm --filter site typecheck && build && links && lhci` with `lighthouserc.json` unchanged. **Verify**: every assertion passes. Done: `astro check` 0 errors; `check-links: 9 page(s) ok`; 27 Lighthouse runs over 9 URLs, all assertions passed.
- [x] T020 [US1] Playwright pass in light and dark at 1280 and 390 over `/`, `/beta/`, `/privacy/`, `/404.html`, `/beta/install/`. **Verify**: no console error; canvas is `rgb(228, 228, 223)` in light and `rgb(17, 18, 19)` in dark; the title's family is Schibsted Grotesk. Done.
- [x] T021 The web client is untouched by T001. **Verify**: `pnpm --filter web test` and `lint`. Done: 470 tests pass; lint clean.
- [x] T022 [US3] SC-004 in CI: the JS/TS job runs the site's three scripts on the pull request. **Verify**: the job log shows `site typecheck`, `site lint` and `site test`. Done: on PR 16 at `4c2800f` the JS/TS job ran `apps/site typecheck` (`astro check`, 23 files, 0 errors), `apps/site lint` and `apps/site test`; both jobs passed.
- [ ] T023 **User-owned.** SC-005: open the landing page and the web client side by side in both appearances and record "one product" here.
- [ ] T024 **User-owned.** Deploy: 007 T021, blocked on 007 T001 and T002.

## Phase 6: Records

- [x] T025 `mockups/README.md`: the site leaves "Where the earlier design is still live". Done.

## Phase 7: Review

An independent review of the Part A commit found the following; each was reproduced, fixed and re-verified on 2026-12-11.

- [x] T026 The lint read CSS one line at a time, so a value on the lines after its property passed (the site writes `transition` and `grid-template-areas` that way). **Fix**: the site's check folds each declaration onto its first line, keeping line numbers. **Verify**: `rawValues.test.mjs` fixture lines 17 and 20. The same gap is in `apps/web/scripts/check-raw-values.mjs` and is left as found: it is the web's tool, and fixing it there may surface findings in `apps/web`.
- [x] T027 The lint did not read the template: `style=""` attributes and SVG `fill`, `stroke` and `stroke-width` passed; front matter after a blank line and uppercase tags were skipped. **Fix**: all four. **Verify**: fixture lines 3, 6, 7 and 10; the parts test.
- [x] T028 `.prose p` outranked the type-role classes, so "Last updated" and the lead lines rendered in the explain role. **Fix**: `.prose p:not([class])`. **Verify**: the label's computed family on `/privacy/` is IBM Plex Mono.
- [x] T029 The sample card bound single keys on `document` (WCAG 2.1.4). **Fix**: keys act only while focus is inside the card; held keys and IME composition are ignored. **Verify**: a key with focus on `body` picks nothing.
- [x] T030 Enter on a focused option checked a different, earlier pick. **Fix**: Enter on an option that is not the pick picks it; Enter on the pick checks. **Verify**: Playwright.
- [x] T031 The options claimed the radio role without its keyboard pattern. **Fix**: one tab stop for the group and arrow keys that move and pick. **Verify**: Playwright.
- [x] T032 After Check, focus moved to a panel with no outline, role or name. **Fix**: `role="group"` named by the verdict word, and the focus outline kept. **Verify**: Playwright.
- [x] T033 The landing page had two primary buttons (FR-009). **Fix**: the card's Check and Try again are secondary; "Join the beta" is the one primary. **Verify**: one `[data-variant=primary]` on the page.
- [x] T034 `--target=site` was silently ignored and wrote the web's file. **Fix**: the `=` form works and an unknown `--flag` exits 1. **Verify**: both forms print the site stylesheet; `--bogus` exits 1; the web output is unchanged.
- [x] T035 At exactly 900 px the single-column layout met the desktop type step. **Fix**: `(width < 900px)`. **Verify**: at 900 px the hero has two columns.
- [x] T036 "Written and checked by people" appeared three times on the landing page (`no-ai-look.md` rule 6), and "Answer B" was hard-coded. **Fix**: the line is gone from the card's verdict, the third row's heading reads "No card is generated", and the answer letter comes from the options. **Verify**: read.
- [x] T037 Tests: the fixture now covers front matter, template, script and multi-line declarations; the earlier-design test covers ten values, not two. **Verify**: 11 site tests pass.

Left as found from the review: the honeypot field is named `website` with a "Website" label, which a browser may autofill for a real person. The markup predates this feature and the API reads that field name (007 FR-010), so changing it is a change to the form contract.

After these fixes: `typecheck` 0 errors; `links` 9 pages ok; `lhci` all assertions pass; `pnpm --filter web test` 470 pass.

## Departures from plan.md

- **One more line of copy.** `/beta/` said "The beta is free, on iOS and Android first." It now says "The beta is free and runs in your browser.", the same correction as the landing page's note.
- **The "Why" came from the committed bundle, not the bank.** `apps/mobile/assets/content.json` holds the card with its explanation, so `scripts/bank.py` was not needed.
- **Lighthouse ran in the light appearance only.** `lhci` has no setting for the colour scheme in `lighthouserc.json`, and the file was not to change. Dark was checked by Playwright for rendering, and its text pairs are the ones `docs/design/contrast.md` lists.

## Left as found

- The landing page's title, description and first line say "three-minute"; the product's own copy says "about five minutes a day". FR-014 forbids changing titles and descriptions here.
- `/beta/install`, `/support/`, `/delete-account/` and `/privacy/` speak of "the app" and "your phone". 009 T028 and 007 T003 own those words.
