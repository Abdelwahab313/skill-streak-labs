# Implementation Plan: One design on the site (018 Part A)

**Branch**: `main` (no feature branches) | **Date**: 2026-12-11 | **Spec**: [spec.md](./spec.md)

**Status**: Approved by the owner 2026-12-11, with the three assumed answers below. Built: see [tasks.md](./tasks.md).

**Scope**: Part A only (spec FR-001 to FR-014, User Stories 1 to 3, SC-001
to SC-005). Part B is not planned here.

**Input**: `spec.md` (Part A approved 2026-12-11); `docs/design/`;
`apps/site` as 007 left it; `scripts/design-tokens-to-css.mjs` and
`apps/web/scripts/check-raw-values.mjs` as 014 left them.

Every load-bearing claim is tagged as verified (source, date) or assumed
(reason, cost if wrong). All verifications are 2026-12-11 at `main@16fc8d5`.

## Summary

The generator gains a second target and writes the site's token stylesheet
from `docs/design/tokens.json`, with colours keyed on
`prefers-color-scheme`. The site's hand-written token block, its two font
packages and its favicon are replaced. Each of the site's 5 components and
9 pages has its scoped styles rewritten on token variables; markup changes
only where the earlier design's devices do not exist in the design (the
terminal window chrome, the prompt glyph, the "exit 0" line, the three
signature devices). The sample card becomes pick, Check, verdict. The site
gets `typecheck`, `lint` and `test` scripts so CI's JS/TS job checks it.

Nothing changes in routes, titles, descriptions, `noindex`, the sitemap,
`_headers`, the beta form or `lighthouserc.json`.

## Open questions this plan assumes an answer to

The owner approved Part A without answering spec questions 2 to 4. The plan
takes the recommended answer for each. Each is cheap to reverse before the
tasks that depend on it start.

| Question | Assumed answer | Tasks that depend on it |
| --- | --- | --- |
| 2. Devices section | Replace with three rows: a card's verdict and why; the week row with a freeze; "Written and checked by people". The ghost race is dropped from the site. | the Devices rewrite |
| 3. Stale launch copy | Fix the landing page's note now. `/beta/install` is rewritten when the web client's origin exists (012 T001, open), under 009 T028. | one line in `index.astro` |
| 4. Timing | Build now. Ship before launch only if `lhci` passes on the first build. | the deploy, which is 007 T021 and owner-run |

## Technical Context

**Site** (`apps/site`): Astro 7.3.5, static output, `@astrojs/sitemap`,
TypeScript 5.9.3, `@lhci/cli` 0.15.1 (verified: `apps/site/package.json`).
Styles are two global stylesheets and scoped `<style>` blocks in 12 of the
15 `.astro` files; two files carry a `<script>` (verified: a search for
`<style` and `<script` in `apps/site/src`). CSS and JS are never inlined,
because the CSP allows only `'self'` (verified:
`apps/site/astro.config.mjs`; `apps/site/public/_headers`).

**Generator** (`scripts/design-tokens-to-css.mjs`): Node, no dependencies.
One target, `apps/web/src/styles/tokens.css`; `--print` writes to stdout; a
positional argument names another source (verified: file header and lines
138 to 150).

**Raw-values check** (`apps/web/scripts/check-raw-values.mjs`): exports
`checkSource(text, file, { breakpoints })`; its `main` walks
`apps/web/src/**/*.{css,ts,tsx}` (verified: lines 185 to 217).

**CI**: the JS/TS job runs `pnpm -r --if-present typecheck`, `lint` and
`pnpm -r test` (verified: `.github/workflows/ci.yml`). `pnpm -r test` runs
`test` in every workspace package that defines it.

No new runtime dependency. Two packages leave (`@fontsource/inter`,
`@fontsource/jetbrains-mono`) and two arrive
(`@fontsource/schibsted-grotesk`, `@fontsource/ibm-plex-mono`), at the
versions `apps/web` already pins.

## Constitution Check

- Spec before code: `spec.md` Part A approved; this plan awaits approval;
  no code until `tasks.md` is approved.
- `docs/design/` is the source: no value is added to a client. A value the
  site needs and the token file lacks is added to `tokens.json` first
  ("Layout lengths" below).
- Closed specs are not edited. 007 FR-004 is superseded in 018's spec.

## Design

### Generator: a second target (FR-001, FR-011)

`--target site` writes `apps/site/src/styles/tokens.css`. The default
target stays the web's, so the web's test and script are untouched.

The site stylesheet differs from the web's only in how colours are
selected:

```
/* Generated from docs/design/tokens.json ... Do not edit; run `pnpm --filter site tokens`. */
:root { <fonts, type roles, space, layout, size, radius, easing, motion> }
:root { color-scheme: light; <light colours> }
@media (prefers-color-scheme: dark) { :root { color-scheme: dark; <dark colours> } }
@media (min-width: 900px) { :root { <web type sizes> } }
@media (prefers-reduced-motion: reduce) { :root { <reduced durations> } }
```

Light is the unprefixed block so a browser that reports no preference gets
grey paper. No `[data-appearance]` selector is emitted: the site has no
control and no script for appearance.

`render(tokens)` becomes `render(tokens, target)`; the shared `:root` list
is built once. `apps/site/package.json` gains
`"tokens": "node ../../scripts/design-tokens-to-css.mjs --target site"`.

### Base stylesheet and type roles (FR-003)

`apps/site/src/styles/tokens.css` today holds the token block and the
site's base rules together (152 lines; verified). It splits in two:

- `tokens.css`: generated, never edited.
- `base.css`: the reset, the `.t-*` type-role classes written against the
  `--type-*` variables exactly as `apps/web/src/styles/base.css:72-88`
  writes them, the focus ring (`--size-edge-strong`, `--color-focus`),
  `.visually-hidden`, the page wrap, and link and button base rules.

The body's radial gradient is removed.

The type-role classes are the one duplication with the web (17 lines).
They hold no value, only variable names. Sharing the web's `base.css` file
was considered and rejected: it carries the web's `[data-layout]` columns
and `.btn` rules, and an import across apps would let a web change restyle
the site.

### Fonts (FR-005, FR-006)

`fonts.css` keeps its shape (latin subset, `font-display: optional`, one
`@font-face` per face, file URLs into the `@fontsource` packages) and
declares the faces the site's roles need:

| Face | Used by |
| --- | --- |
| Schibsted Grotesk 400 | body, caption, option |
| Schibsted Grotesk 600 | prompt, button |
| Schibsted Grotesk 700 | heading |
| Schibsted Grotesk 800 | title, verdict, brand |
| IBM Plex Mono 400 | code |
| IBM Plex Mono 600 | label |

Six faces, as today. `Base.astro` preloads four (Schibsted 400 and 800,
Plex Mono 400 and 600); `index.astro` stops preloading its two extra
faces. Weight 500 is not declared: no site role uses it.

Budget: 4 × about 25 KB plus 2 × about 15 KB is about 130 KB of fonts on a
page that uses all six, against 256 KB in total (assumed from the
`@fontsource` latin file sizes; measured by `lhci` in verification). If a
page exceeds the budget, heading falls back to 600 and the 700 face is
dropped.

### Layout lengths

The site is wider than the web's card column in two places: the page wrap
and the landing hero's two columns (verified:
`apps/site/src/pages/index.astro:36-44`). The plan composes both from
existing tokens: the wrap is `column-card` plus `column-checked-aside`
plus one gap and the gutters; the hero's card column is
`column-checked-aside`. If a length cannot be composed, it is added to
`docs/design/tokens.json` `layout` first, with its schema entry (assumed
not needed; cost if wrong: one token and a regenerate of both
stylesheets).

### Components

| File | Today | After |
| --- | --- | --- |
| `Header.astro` | a "▚" glyph mark, mono lowercase links, an accent "beta" pill | the tally glyph as inline SVG on a highlighter square, the word in the brand role (the `BrandMark` markup and styles); "Support" as a quiet link; "Join the beta" as a secondary button |
| `Footer.astro` | mono meta row | caption role, `ink-2`, hairline above |
| `Legal.astro` | prose wrapper | title, heading, body and caption roles; the explain measure |
| `QuestionCard.astro` | a fake terminal window, numbered options, instant reveal, "✔ exit 0 (1.42s)", auto-reset after 2.6 s | "Sample card" below |
| `Devices.astro` | verdict map, ghost race, uptime streak | "What the product does" below |

Buttons follow the web's `.btn` rules: ink primary, ring secondary, quiet
underlined text; `size-button` high; `press` motion. A page has one
primary: "Join the beta" on the landing page, the submit on `/beta/`.

### Sample card (FR-008, User Story 1 scenarios 3 and 6)

The card keeps its question, its four options and its id comment
(`kubernetes-L2-01-debugging-pods-q02`). It is drawn as the web draws a
card:

1. the meta line in the label role: "Kubernetes · Recall the command";
2. the prompt in the prompt role;
3. the `kubectl get pod api` output in a code well (sunken ground,
   hairline edge, label "kubectl"), with no window chrome and no syntax
   colour;
4. four option rows with letter badges A to D;
5. a primary "Check", disabled until a row is picked;
6. after Check: the picked and right rows in their checked states, the
   verdict word ("Right" with the highlighter mark, or "Not quite" with
   the pen squiggle), one "Why" sentence, and a quiet "Try again".

Behaviour changes, each because the design has no equivalent:

- Pick then Check, not reveal on click: that is the product's interaction.
- No elapsed-seconds line and no auto-reset timer: "Try again" resets.
- Keys A to D and 1 to 4 pick; Enter checks. Today 1 to 4 reveal.

The script stays DOM-only, with no fetch and no storage (007 FR-016), and
stays within the 10 KB script budget (today's is 40 lines; the new one is
about the same). The words "Check", "Right", "Not quite", "Why", "Your
pick" and "Answer" are the `en.json` strings. The "Why" sentence is
written for this card from the bank card's own explanation (assumed
available from the bank; if the explanation cannot be read, the row is
omitted and the spec's FR-008 is narrowed).

### What the product does (FR-010)

Three rows, each a small static specimen and two lines of text, separated
by hairlines, not cards (`no-ai-look.md` rule 4):

1. **Every answer says why.** Specimen: a verdict line with its mark.
2. **A day off doesn't undo you.** Specimen: the week row with done days,
   one hatched freeze day and today. Text from `streak.earnRule`.
3. **Written and checked by people.** Specimen: the explanation foot with
   "Report a problem".

No uptime, restart or maintenance-window wording remains on the site.

### Pages

All nine pages take the new base and components. Per page:

- `index.astro`: hero on the layout above; the title role for the claim;
  the note under the button reads "Free during the beta. It runs in your
  browser." (question 3).
- `beta/index.astro`: the form on `column-form`; fields as the web's
  Field (label above, `control-edge`, `size-input`, error in pen with an
  icon); one primary submit. Field names, validation and the POST are
  unchanged.
- `beta/done.astro`, `beta/install.astro`, `support.astro`,
  `delete-account.astro`, `404.astro`: restyle only. `install.astro`
  keeps its content until 009 T028.
- `privacy.astro`, `terms.astro`: through `Legal.astro`.

### Favicon (FR-007)

`apps/site/public/favicon.svg` becomes a byte-identical copy of
`apps/web/public/favicon.svg`. A test asserts the two files are equal.

### Checks and CI (FR-002, FR-013, User Story 3)

`apps/site/package.json` gains:

- `typecheck`: `astro check` (today's `check`, which stays as an alias).
- `lint`: `node scripts/check-raw-values.mjs`.
- `test`: `node --test test/`. Node's own runner, so no test dependency
  joins the site.

`apps/site/scripts/check-raw-values.mjs` imports `checkSource` from the
web's script and feeds it: each `.css` file except the generated one; and
from each `.astro` file, every `<style>` block as CSS and the front matter
and every `<script>` block as TypeScript. Findings print as
`file:line: rule (match)`.

`apps/site/test/`:

- `tokens.test.mjs`: the committed `tokens.css` equals a fresh
  `--target site --print`.
- `design.test.mjs`: no file under `src` contains `#040506`, `#3DD68C`
  (any case), `Inter` or `JetBrains` (SC-001); `public/favicon.svg`
  equals the web's.
- `rawValues.test.mjs`: the check exits 0 on the tree, and exits 1 on a
  fixture with a raw colour, naming its line.

CI needs no edit: its three commands pick the new scripts up.

## Verification

| Requirement | How it is verified |
| --- | --- |
| FR-001, FR-011 | `tokens.test.mjs`; the generated file has no `[data-appearance]` |
| FR-002 | `pnpm --filter site lint`; `rawValues.test.mjs` |
| FR-003, FR-009, FR-012 | lint passes (no value outside tokens can be written); a Playwright pass in each appearance and with reduced motion, screenshots kept under `review/` |
| FR-005, FR-006 | `design.test.mjs`; the build's requests listed per page |
| FR-007 | `design.test.mjs` |
| FR-008 | Playwright: pick, Check, each verdict, Try again, keys, reduced motion |
| FR-013 | the PR's JS/TS job shows the site's three scripts ran |
| FR-014 | a diff of `dist/` route list, each page's `<title>`, description and robots meta, `sitemap-*.xml` and `_headers` against a build of `main`: equal |
| SC-002 | `pnpm --filter site build && links && lhci`, `lighthouserc.json` unchanged |
| SC-003 | every text colour pair used is listed in `docs/design/contrast.md`; `lhci` accessibility 1.0 in both appearances (run once with each emulated scheme) |
| SC-004 | a throwaway commit with a raw colour fails CI; a stale stylesheet fails CI |
| SC-005 | owner-only, below |

## Ownership (sketch for tasks.md)

| Group | Files |
| --- | --- |
| A. Generator | `scripts/design-tokens-to-css.mjs`; `apps/site/src/styles/tokens.css` (generated) |
| B. Base and fonts | `apps/site/src/styles/base.css`, `fonts.css`; `layouts/Base.astro`; `package.json`; `pnpm-lock.yaml` |
| C. Components | the five files under `src/components/` |
| D. Pages | the nine files under `src/pages/` |
| E. Checks | `apps/site/scripts/`, `apps/site/test/`, `package.json` scripts |
| F. Records | `mockups/README.md` (the site leaves "still live"); this feature's `tasks.md` |

A and E come first, so that B to D are written under the checks.

## Project Structure

```
scripts/design-tokens-to-css.mjs      edited: --target site
apps/site/
  package.json                        edited: fonts, scripts
  public/favicon.svg                  replaced
  scripts/check-raw-values.mjs        new
  test/{tokens,design,rawValues}.test.mjs   new
  src/styles/tokens.css               replaced (generated)
  src/styles/base.css                 new
  src/styles/fonts.css                rewritten
  src/layouts/Base.astro              edited
  src/components/*.astro              rewritten styles; QuestionCard and Devices rewritten
  src/pages/**/*.astro                rewritten styles; one line of copy in index.astro
```

## Owner-only steps

- Answer spec questions 2 to 4, or let the assumed answers stand.
- SC-005: open the landing page and the web client side by side in both
  appearances and record "one product" in the review note.
- Deploy: 007 T021, which is blocked on the domain and Cloudflare (007
  T001, T002).

## Conflicts found

- **Spec FR-006 said "preload at most two".** The layout preloads four
  today and the plan keeps four (verified:
  `apps/site/src/layouts/Base.astro:5-16`). The spec is corrected in place.
- **The sample card is a command-recall card shown as options** (verified:
  `apps/site/src/components/QuestionCard.astro:2-9`). In the product that
  format is a reveal card. The plan keeps 007's choice to show it as a
  pick, and labels it "Recall the command".
- **`/beta/install` describes a mobile install** (verified:
  `apps/site/src/pages/beta/install.astro:11,18`). Left to 009 T028.

## Decisions needing an ADR

None. Appearance by `prefers-color-scheme` on the site is a spec author
decision, reversible, and touches one generated file.

## Claims

| Claim | Status |
| --- | --- |
| The generator has one target and a `--print` flag | Verified: `scripts/design-tokens-to-css.mjs:2-7,138-150` |
| `checkSource` is exported and takes text and a file name | Verified: `apps/web/scripts/check-raw-values.mjs:185` |
| The web's check walks `.css`, `.ts` and `.tsx` only | Verified: `apps/web/scripts/check-raw-values.mjs:193-205` |
| The site's styles are scoped blocks in 12 files and two scripts | Verified: search of `apps/site/src` for `<style` and `<script` |
| The site forbids inline CSS and JS | Verified: `apps/site/astro.config.mjs` (`inlineStylesheets: 'never'`, `assetsInlineLimit: 0`); `public/_headers` CSP |
| The layout preloads four faces and the landing page two more | Verified: `apps/site/src/layouts/Base.astro:5-16`; `apps/site/src/pages/index.astro:4-5,12-13` |
| The web's type-role classes are written against `--type-*` variables | Verified: `apps/web/src/styles/base.css:72-88` |
| CI picks up per-package `typecheck`, `lint` and `test` | Verified: `.github/workflows/ci.yml` |
| Six faces fit the 256 KB budget | Assumed: about 130 KB of fonts from the `@fontsource` latin file sizes. Measured by `lhci` in verification |
| The wrap and hero compose from existing layout tokens | Assumed. Cost if wrong: one token added to `docs/design/tokens.json` |
| `astro check` runs in CI without extra setup | Assumed: it runs `astro sync` itself. Cost if wrong: one `astro sync` step in the script |
| The bank card's explanation is readable for the "Why" line | Assumed. The markdown source left the tree (verified: `QuestionCard.astro:4-7`); the bank is in Postgres and needs `scripts/bank.py`. Cost if wrong: the "Why" row is omitted |

## Complexity Tracking

Nothing here adds a dependency, a service, a build step or a store change.
The one structural addition is the generator's second target.
