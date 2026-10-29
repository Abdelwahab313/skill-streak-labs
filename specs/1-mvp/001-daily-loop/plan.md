# Implementation Plan: Daily Loop

**Branch**: `main` (no feature branches) | **Date**: 2026-09-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/1-mvp/001-daily-loop/spec.md`

## Summary

A learner gets one session of 12 cards per local day. Due cards come first,
most overdue first, at most 10 when new cards are eligible (002 FR-011), and
new cards fill the rest in lesson order starting at the
level their goal sets. Cards are rendered and graded in four input modes.
Answers are persisted atomically on the device and scheduled with `ts-fsrs`
inside `packages/core`. Content is compiled from `content/*.md` into one JSON
bundle at build time, so the app parses no markdown.

## Research-driven spec decisions

Three spec requirements follow from research and are reflected in `spec.md`.

- **Recall cards self-grade** ([research R8](./research.md)).
  `command-recall` (144 cards) and `predict-output` without options (420 cards)
  are recall, then reveal, then self-grade. `fill-blank` and `cloze-config`
  (549 cards) are typed, with "I was right" (US3, FR-004, FR-005).
- **The content `difficulty` field doesn't seed FSRS** ([R2](./research.md)),
  because `ts-fsrs` has no supported way to do it (FR-006, Non-goals).
- **SC-005 is checked against `py-fsrs`** ([R3](./research.md)).

## Technical Context

**Language/Version**: TypeScript (strict) for the app and core; Python 3 for
the content build (it reuses `scripts/validate_content.py`'s parsers).

**Primary Dependencies**: Expo SDK 57 (React Native 0.86.3, React 19.2.3),
`ts-fsrs@5.4.2`, `expo-sqlite@57`, `react-native-reanimated` (payoff only),
`expo-font` (Inter and JetBrains Mono). Nothing else.

**Storage**: SQLite on the device (`expo-sqlite`, sync API), and a bundled
read-only content JSON. See [data-model.md](./data-model.md).

**Testing**: Vitest for `packages/core`, `jest-expo` for the app, a Maestro flow
for the kill test, and a Python parity script against `py-fsrs`.

**Target Platform**: iOS 17+ and Android. No web target.

**Project Type**: mobile app, plus a shared TS library, plus a build script.

**Performance Goals**: verdict under 100 ms at p95 (SC-003); a 12-card session
in 5 minutes or less at the median (SC-001).

**Constraints**: works fully offline; no answer lost when the app is killed
(SC-004); follows the design memory's motion grammar and respects reduced
motion.

**Scale/Scope**: 4,417 cards, 12 tracks, 2 screens (session and done), 4 input
components.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. `ts-fsrs` is called only from `packages/core`; the app calls core. |
| II. Thin Go API | N/A. No server in 001. |
| III. Content is versioned data | Pass. The bundle is generated from markdown after the validator passes; nothing is edited by hand. |
| IV. Minimal diffs | Pass. There is no router, state library, markdown library or repository layer. Four input components cover 8 formats. Markdown is parsed once at build time. |
| V. Verified or assumed | Pass. [research.md](./research.md) tags every claim, and the UNVERIFIED items each have a task. |

The re-check after design found no violations, so Complexity Tracking is empty.

## Design

### Core (`packages/core`): pure functions, no I/O

- `schedule(cardBefore | null, rating, now)`: wraps `fsrs({enable_short_term:false, enable_fuzz:false}).next`.
- `buildSession(bundle, activeTracks, cardStates, localDay)`:
  returns up to 12 card ids, following the rules in
  [data-model.md](./data-model.md#rules).
- `grade(card, response)`: returns pass or fail.
  - options: compare the key;
  - order: exact sequence;
  - typed: whitespace-normalized match against `accepted`;
  - reveal: the learner's own grade.
- `localDay(date, timeZone)`: `YYYY-MM-DD`.

### Content build (`scripts/build_content.py`)

It runs the validator (and aborts on failure), imports the validator's
parsers, keeps only verified questions in the 8 formats, converts each section
into blocks, and writes `apps/mobile/assets/content.json` following
[contracts/content-bundle.md](./contracts/content-bundle.md). It prints the card
count, broken down by input mode.

### App (`apps/mobile`)

- **`App.tsx`**: on launch it opens the database, reads `active_track` (seeding
  the dev default `go`/`refresh` if empty), finds or builds today's session,
  and shows either `Session` or `Done`. Screens are swapped by state; there is
  no router.
- **`Session`**: a header strip of verdict dots (one per card: green, red, or a
  ring on the current card), the card, and a reveal sheet. It resumes at the
  first unanswered card.
- **Input components**:
  - `OptionsInput` (4 options, tap);
  - `OrderInput` (tap steps in sequence; shuffled for display with a seed from
    the card id, so the order is stable across resumes);
  - `TypedInput` (one text field, submit);
  - `RevealInput` (reveal, then pass or fail).
- **`Blocks`**: renders paragraphs, inline code, bullet lists, and code blocks
  that scroll horizontally.
- **`Reveal`**: in this order, the verdict (`pass`/`fail`, with the
  `- chosen` / `+ correct` diff), Why, Why not, Handle, then Deeper or Probe,
  then "I was right" on a typed fail.
- **`Done`**: the summary (`real m:ss · NN% first-attempt`), the payoff seal
  (about 1.2 s with Reanimated, skipped under reduced motion), and "next session
  opens when the learner day turns (04:00 local)".
- **`db.ts`**: the schema, and one function per transaction: `answer`,
  `overrule`, `saveSession`. Plain SQL, with no repository layer.
- **Look**: the Terminal Prestige tokens from the design memory, as one
  `theme.ts` constants file.

## Project Structure

### Documentation (this feature)

```text
specs/1-mvp/001-daily-loop/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/content-bundle.md
├── checklists/requirements.md
└── tasks.md            # next step, after this plan is approved
```

### Source Code (repository root)

```text
pnpm-workspace.yaml
package.json
.npmrc                         # node-linker=hoisted
packages/core/
├── src/{fsrs,session,grade,day,bundle}.ts
├── src/index.ts
└── test/*.test.ts
apps/mobile/
├── App.tsx
├── src/{db,theme}.ts
├── src/screens/{Session,Done}.tsx
├── src/components/{Blocks,Reveal,VerdictDots,OptionsInput,OrderInput,TypedInput,RevealInput}.tsx
├── assets/content.json        # generated, committed
├── e2e/kill-mid-session.yaml
└── test/render-all.test.tsx
scripts/
├── validate_content.py        # existing
├── build_content.py
└── fsrs_parity.py
```

**Structure Decision**: two workspace packages (`core` and `mobile`) plus
scripts. `core` exists because the constitution requires it to hold FSRS and
because 003 and 005 reuse the session and grading rules.

## Risks

- **Bundle cold start.** A `require()` of what might be 5–10 MB of JSON could
  slow startup. It is measured in the scaffold task, with an embedded asset plus
  lazy read as the fallback. (Assumed, not yet measured.)
- **Honest self-grading.** Learners may over-claim on reveal cards (564 cards,
  14% of the launch set). Accepted as the Anki norm; the reveal cards are marked
  `self_graded` in the review log, so 005 can tell them apart.
- **Fonts and motion work competing with the timebox.** Only the verdict dots,
  the reveal and one payoff sequence are built in 001; other motion is left to
  later polish (cut order item 2).

## Complexity Tracking

No constitution violations.
