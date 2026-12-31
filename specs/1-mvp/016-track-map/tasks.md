# Tasks: Track map and XP on the web

**Input**: [spec.md](./spec.md) and [plan.md](./plan.md), both approved 2026-12-24.

**Status**: Approved by the owner 2026-12-28.

## How to use this file

- **A card is the whole brief.** Read the card and the files it names. Open `plan.md` or
  `spec.md` only when the card is wrong or incomplete, and report that.
- **One commit per task**, code and tests together: `016 T0xx: <what>`. Only QA ticks.
- **Verify** means the card's commands plus `scripts/merge-check.sh` at the worktree root, which also
  runs every package's type check, lint and tests except mobile's.
  `pnpm` in a card stands for `mise exec pnpm@10.23.0 -- pnpm --dir <worktree>`.
- **Tests first.** Each card's tests are written before its code and fail before it.
- `[P]`: can run beside another lane's open task. `[USn]`: the spec story it serves.
- **Surface** says web, core, API or mobile, and names `ss-pg` or the browser pool when the card
  needs one.
- Acceptance criteria are quoted from `spec.md`, without their source notes.
- "The flag" is `TRACK_MAP` from T004. Everything 016 shows on the web sits behind it.

**True on `main`, so not your regression:**

- The main tree's `node_modules` lacks `expo-modules-core`, so mobile checks fail there. In a
  worktree all 22 suites pass and `tsc --noEmit` gives 0 errors (2026-12-28).
- `.venv` runs Python 3.13 in the main tree and in `skill-streak-wt/impl-a`. It is git-ignored, so
  another worktree needs its own: `uv venv --python 3.13 .venv`, then
  `uv pip install --python .venv/bin/python -r scripts/requirements.txt`.
- `ss-pg` is up with all 7 migrations. T019 rebuilt its bank draft.

## Lanes

At most 3 implementers, one worktree each. No file belongs to two lanes at once.

| Lane | Tasks, in order | Files |
| --- | --- | --- |
| **A** | T001, T003, T004, T008, T018, T020, T021 | `scripts/**`, the two contracts, `packages/core/scripts/**`, the two fixture JSON files, `apps/web/src/{content,boot}/**`, `apps/web/src/app/{features,context}.ts`, `App.tsx`, `apps/web/e2e/**` |
| **B** | T002, T005, T006, T007, T013 | `packages/core/{src,test}/**`, `packages/store/**`, `packages/app/**`, `apps/mobile/test/**` |
| **C** | T012, T009, T010, T011, T014, T015, T016, T017 | `docs/design/**`, `apps/web/src/{components,screens,kit}/**`, `router.tsx`, their tests |

- **Why C is one lane.** The copy test fails on an unused `en.json` key and the catalogue test when
  `states.md` and the kit differ, so each screen lands with its copy, rows and kit states.
- **Crossings, safe by order.** T004 edits `kit/screens/harness.tsx`, `router.test.tsx` and
  `semantics.test.tsx` before T010 does. T007 edits `kit/screens/Done.states.tsx` before T009 does,
  and `KeepWhich.states.tsx`, which no other card edits.
  T020 adds a file under `packages/core/test/` when lane B is finished.

T019 (lead) runs as soon as T001 is on `main`. T025 to T029 are the owner's.

---

## Phase 1: Foundation (blocks every story)

- [x] T001 [P] Bundle: `difficulty` on every card, `lessons` per track, in `scripts/bank_bundle.py`

**Depends on**: nothing. **Surface**: content tooling, no database.

**Files**: `scripts/bank_bundle.py`; `scripts/bank.py` (`bundle_problems` only);
`scripts/tests/test_bundle.py`; `specs/1-mvp/001-daily-loop/contracts/content-bundle.md`;
`specs/1-mvp/012-web-client/contracts/content-api.md`.

**Decisions**
- `_card` writes `"difficulty": view["difficulty"]` right after `"input"`.
- `build_bundle` writes `lessons` between `tracks` and `cards`. One entry per lesson of a non-held
  track with at least one card in `cards`, matched on `(track, level, lesson)`:
  `{"track": "kubernetes", "level": "L2", "lesson": 7, "title": "…", "domain": "networking"}`.
  `title` and `domain` come from the lesson row. Sorted as cards are: track, level index, lesson.
- `track_bodies` writes `{version, bank_version, tracks, lessons, cards}` with that track's lessons.
- `bundle_problems` also compares the rows' concatenated `lessons` with the reference's. Read both
  with `.get("lessons", [])`: the committed `content.json` predates the field.
- Never rewrite `apps/mobile/assets/content.json`; only the owner's publish does.
- Contracts, in place, final values only. 001: the envelope gains `lessons`; the Card gains
  `"difficulty": 3 // 1..5, authored`; a "Lesson" block; the "Track bundle" row says "that track's
  lessons and cards"; the concatenation rule covers both arrays; a new invariant, "every card's
  `(track, level, lesson)` has one `lessons` entry and every entry has at least one card". 012: the
  track bundle example gains `lessons`; the `check` row adds "and their concatenated lessons".
- **Tests.** The bank-freeze test compares cards without `difficulty`, checks `difficulty` against
  the question rows, and allows one named difference, `nestjs-L2-01-custom-providers-q08`. New
  tests cover `lessons` in the full bundle, the track bodies and `bundle_problems`.

**Serves**: FR-001, FR-002 and
- AC-24: "When a lesson has no card in the track's bundle, the system does not list it."

**Verify**: `.venv/bin/python scripts/tests/test_bundle.py` passes with 0 failures. The draft
rows are rebuilt and checked in T019.

- [x] T002 [P] Core types, covered set and outline in `packages/core/src/progress.ts`

**Depends on**: nothing. **Surface**: core.

**Files**: `packages/core/src/{bundle,session,progress,index}.ts` (`progress.ts` new);
`packages/core/test/progress.test.ts` (new); `packages/core/test/session.test.ts`.

**Decisions**
- Types in `bundle.ts`: `Card.difficulty?: number` (1..5, absent before 016);
  `Lesson { track: string; level: Card['level']; lesson: number; title: string; domain: string }`;
  `Bundle.lessons?: Lesson[]`.
- `covers(card, goal)` is `eligible()` moved out of `session.ts`: `intent` absent or including the
  goal, and level at or above the start level (Learn L1, Refresh L2, Polish L3). `session.ts`
  imports it, so the session and the map share one definition.
- `belowGoal(level, goal)`: level rank under the goal's start level.
- `outline(bundle, track, goal: Goal | null, met: Set<string>): OutlineLevel[]`, pure:
  - `OutlineLevel { level; below: boolean; covered: number; met: number; domains: OutlineDomain[] }`
  - `OutlineDomain { domain: string; lessons: OutlineLesson[] }`
  - `OutlineLesson { level; lesson: number; title: string | null; cards: number; covered: number; met: number }`
  - Levels in the order L1, L2, L3, L4, BR; a level with no lesson is left out. Domains ordered by
    their lowest lesson number, lessons by number. A lesson with no card is never listed.
  - `met` counts covered cards that are in the set. A level's figures are the sums of its lessons.
    A level below the goal has `below: true` and 0 for both.
  - `goal = null` (track not added): card counts only, every `covered` and `met` 0, `below` false.
  - No `lessons` entry for this track: lessons come from the cards, `title: null`, under one
    domain `''`.
- "Met" is a key of the store's `getCardStates()`. Only cards in the bundle count, so a retired
  card leaves both counts.
- Export every function and type from `index.ts`.
- **Fixture**: hand-written, 3 levels, with a card whose `also` names another track, an `intent`
  that excludes a goal, and a lesson without cards. `Card` has no `also`: cast it in the test.

**Serves**: FR-003 and
- AC-15: "When a level renders, its figure is the sum of its rows' met counts and covered counts."
- AC-18: "When a level is below the goal's start level, the system shows it as question 2 answers:
  the level is marked as below the goal; its rows show card counts and no met/covered figure; its
  cards are left out of every total."
- AC-19: "When a lesson in a covered level has cards whose `intent` excludes the goal, those cards
  are left out of the row's covered count. A row with no covered cards shows its card count and no
  met/covered figure."
- AC-21: "When a publish adds cards to a lesson, the next load shows a larger covered count for that
  row and its level. Met counts and XP are unchanged."
- AC-22: "When a publish retires a card the learner has met, the next load shows one fewer card in
  both the met count and the covered count of that row and its level. XP is unchanged."
- AC-44: "When the loaded bundle has no outline, lesson rows show the level and lesson number with
  no title, under one unnamed domain."

**Verify**: `pnpm --filter core test` and `pnpm --filter core exec tsc --noEmit` pass, with a case
for each criterion above, for each goal, for AC-24 in `outline`, and for the track's Progress: the
sum over levels that are not below the goal. `session.test.ts` gains: with a non-active track's
cards in the bundle, new and due, `buildSession` picks none of them (FR-004).

- [x] T003 [P] Fixture script `packages/core/scripts/outline-fixture.ts` and its first outputs

**Depends on**: T001, T002. **Surface**: core and web kit data, no database.

**Files**: `packages/core/scripts/outline-fixture.ts` (new);
`packages/core/test/fixtures/linux-outline.json` (new, generated);
`apps/web/src/kit/screens/trackmap.json` (new, generated).

**Decisions**
- The script reads one track body on stdin and writes the trimmed bundle to the path in its one
  argument: `version`, `tracks`, `lessons`, and cards cut to `id, track, level, lesson, q, intent,
  difficulty`. It never touches a database and never changes content. Rerunnable, stable output.
- Linux goes to `linux-outline.json`, for SC-002: all its cards have an `intent`. Kubernetes, whose
  cards have none, goes to `trackmap.json`, for the kit.
- The draft has no `lessons` before T019, so the first inputs are the two bodies built from the
  `bank-freeze` rows (linux 596 cards, 27 lessons; kubernetes 354 and 30; 2026-12-24):
  `helpers.frozen_by_op()` in `scripts/tests/helpers.py`, then `build_bundle` and `track_bodies`
  from T001. T020 runs the script again on the rebuilt draft, so no test or kit state may name a
  count from these files.

**Serves**: the input of SC-002 (T020) and the kit states of AC-35 (T014, T015).

**Verify**: run it twice for each track; `shasum -a 256` of both JSON files is the same after each
run. Every card has a `difficulty` in 1..5 and a `lessons` entry (assert it in the script).
`pnpm --filter core test` passes.

- [x] T004 [P] The flag, manifest sizes and `trackBundle` in `apps/web/src/{app,boot,content}`

**Depends on**: T002. **Surface**: web.

**Files**: `apps/web/src/app/{features.ts,context.ts,App.tsx}` (`features.ts` new);
`apps/web/src/boot/{boot,types}.ts`; `apps/web/src/content/{load,merge}.ts`;
`apps/web/src/kit/screens/harness.tsx`; `apps/web/{vitest.config.ts,.env.example}`; tests
`apps/web/test/content/load.test.ts`, `test/boot/boot.test.ts`, `test/app/trackBundle.test.tsx`
(new), and the `AppCtx` literals in `test/app/router.test.tsx` and `test/screens/semantics.test.tsx`.

**Decisions**
- `features.ts` is one constant: `export const TRACK_MAP = import.meta.env.VITE_TRACK_MAP === '1'
  || import.meta.env.VITE_KIT === '1';`. The gate's `VITE_KIT=1` build turns it on unchanged.
  `.env.example` documents `VITE_TRACK_MAP`, empty by default.
- `vitest.config.ts` sets `test.env.VITE_TRACK_MAP` to `'1'`, so the suite runs with 016 on. T018
  tests it off.
- `sizes: Record<string, number> | null` is the manifest's `cards` per slug, null when no manifest
  came. `boot()`, `loadContent()` in `Booted`, and `AppCtx` all carry it.
- `loadTrack(deps, slug)` in `content/load.ts` returns
  `Promise<Bundle | 'offline' | 'gone' | 'stale'>`. It uses `loadContent`'s URL, headers and cache at
  the current version (`kv.content_bank_version`). A cache hit makes no request. 404 → `gone`,
  410 → `stale`, anything else that fails → `offline`. A success is cached.
- `AppCtx.trackBundle(slug): Promise<Bundle | 'offline' | 'gone'>`. On `stale` it awaits
  `reloadContent()` and tries once more; a second `stale` is `offline`. It never changes `bundle`.
- `merge.ts` concatenates `lessons` as it does `cards`.
- The harness takes optional `sizes` (default null) and `trackBundle` (default `'offline'`) props.

**Serves**: FR-004: "When an un-added track's page opens, the web app MUST fetch that track's
bundle through the existing public bundle route, and cache it the same way as the active tracks'
bundles. […] The daily session still builds from active tracks only."

**Verify**: `pnpm --filter web test content boot app` passes, with
cases for: a track fetched once and stored under `loadContent`'s URL; a second call, and a call
offline, make no request; a new `bank_version` fetches again; 404, 410 then success, 410 twice, 503;
`sizes` null offline; `trackBundle` leaves `bundle` the same object.

---

## Phase 2: US1, every answer earns XP (P1)

**Independent test**: core and store suites over fixture sequences; no screen needed.

- [x] T005 [US1] XP rules and the property test in `packages/core/src/progress.ts`

**Depends on**: T002. **Surface**: core.

**Files**: `packages/core/src/{progress,index}.ts`; `packages/core/test/progress.test.ts`;
`packages/core/test/xp-property.test.ts` (new).

**Decisions**: all pure, all exported.
- `answerXp(verdict, difficulty?)`: `fail` → `{ xp: 1, held: false }`; `pass` with `d` →
  `{ xp: d, held: false }`; `pass` without → `{ xp: 0, held: true }`.
- `settleXp(current, difficulty: number | undefined, retired: boolean): number | null`, for a held
  right answer: retired → `max(current, 1)`; `d` known → `max(current, d)`; else `null`, stays held.
- `trackXp(rows: { id; track; xp }[], floor?: { upTo: number; byTrack: Record<string, number> })`:
  the sum per track. With a floor: `max(sum of rows with id ≤ upTo, floor)` plus the sum of later
  rows, so an answer after a restore adds its full XP. A track only in the floor is still returned.
- `totalXp(byTrack, practice = 0)`: the sum of the tracks as shown, plus `practice`. No floor of
  its own.
- `dayXp(reviews: { xp: number }[])`: the sum.
- **Property test**: 10,000 seeded sequences of 1 to 60 operations: answer (pass, fail, reveal
  fail), overrule, undo before Next, goal change, remove, re-add, publish (raise, lower, retire,
  add), settle, restore (rebuilt from the log at current difficulties, floor carried) and Practice
  `p`. The model install uses only the exported functions. After every operation no track figure
  and no total is below the one before. Seeds come from a mulberry32 in the test file; a failure
  prints its seed. No new dependency. Count each kind of operation, and each time the floor is above
  the rebuilt sum; assert that every count is over 0.

**Serves**: FR-003, SC-001 ("passes over at least 10,000 random sequences with zero decreases") and
- AC-01: "When a learner answers a card of difficulty `d` right in a daily session, the system adds
  `d` XP to the card's home track and to the total."
- AC-02: "When the answer is wrong, the system adds 1 XP to the home track and to the total. This
  includes a self-graded "I didn't" on a reveal card."
- AC-04: "When a cross-listed card is answered (its `also` names a lesson of another track), the
  system adds its XP only to the track in the card's `track` field. Every other track's XP is
  unchanged."
- AC-05: "When a publish lowers a card's difficulty or retires the card, the system keeps the same
  track XP and total for answers already counted. Answers given after the publish use the new
  difficulty."
- AC-07: "When the core property test applies a random sequence of answers, overrules, goal changes,
  track removals, re-adds and publishes, no track XP and no total is ever lower than its previous
  value on that install."
- AC-08: "When the total XP is computed: before 015, Practice XP is 0, and the total equals the sum
  of every track's XP, including removed and retired tracks; when a fixture records a Practice
  amount `p`, the total rises by `p` and no track's XP changes."
- AC-09: "When the core test suite runs, every XP and Progress rule is exported from `packages/core`
  and tested in `packages/core/test`. When the API sources are searched for `xp` as a word or as
  part of an identifier, nothing is found."
- AC-45: "When a card's difficulty is not known yet: a wrong answer earns 1 at once; a right answer
  is held, and counted as `d` once the difficulty arrives; an overruled answer keeps the 1 already
  counted on that install until its difficulty arrives; while the card is still published, the right
  answer is not counted as 1; if the card is retired before its difficulty arrives, the exception in
  question 1 applies: the right answer earns 1."

**Verify**: `pnpm --filter core test` and `pnpm --filter core exec tsc --noEmit` pass, with a fixed
case per criterion and an assertion that the sequence count is ≥ 10,000. Lowering a settled row
in the model makes the property test fail and print a seed (then revert). This prints nothing and
exits 1:

```sh
grep -rnE '(^|[^A-Za-z])[Xx][Pp]|[a-z]X[Pp]' --include='*.go' --include='*.sql' api/
```

- [x] T006 [US1] Migration 5 and the store's XP functions in `packages/store/src/db.ts`

**Depends on**: T005. **Surface**: store (web and mobile installs run the migration); mobile tests
only, no file under `apps/mobile/src`.

**Files**: `packages/store/src/db.ts`; `packages/store/test/{db,migrations,sync}.test.ts`;
`packages/store/test/xp-property.test.ts` (new); `apps/mobile/test/migrations.test.ts` (version 4 →
5, six places); the two `Review` literals in `apps/mobile/test/session.test.tsx` (`xp: 0`).

**Decisions**
- Migration 5, appended to `MIGRATIONS`. It is the replay of old reviews: a wrong answer counts 1
  at once, a right one is held until its difficulty arrives.

```sql
ALTER TABLE review ADD COLUMN xp INTEGER NOT NULL DEFAULT 0;
ALTER TABLE review ADD COLUMN xp_held INTEGER NOT NULL DEFAULT 0 CHECK (xp_held IN (0, 1));
UPDATE review SET xp = 1 WHERE verdict = 'fail';
UPDATE review SET xp_held = 1 WHERE verdict = 'pass';
```

- `xp` is what has been counted so far; it never goes down on a row.
- `AnswerArgs.difficulty?: number`; `answer()` writes `answerXp(verdict, difficulty)`.
- `overrule(reviewId, input, now, difficulty?)`: with `d`, `xp = max(xp, d)`; without, `xp` stays 1
  and `xp_held = 1`.
- `settleXp(rows: { id; xp }[])`: `xp = max(xp, ?)`, `xp_held = 0`.
- `xpRows()`: `SELECT r.id, c.track, r.xp FROM review r JOIN card_state c ON c.card_id = r.card_id`.
  `card_state.track` is the home track, and stays when a track is removed.
- `heldXp()`: `{ id, cardId, track }` of the rows with `xp_held = 1`.
- `xpShown(practice = 0)`: `{ byTrack, total }` from core `trackXp(xpRows(), kv.xp_floor)` and
  `totalXp`. The store sums nothing itself.
- `getReviews()` returns `xp`; the store's `Review` gains `xp: number`.
- `replaceAll` (restore, and Keep which's account side), in its one transaction: read
  `xpShown().byTrack` before the deletes; insert each review with `answerXp(verdict)` and no
  difficulty, so passes are held; then write `kv.xp_floor` =
  `{ upTo: max(review.id) or 0, byTrack }`. Ids are AUTOINCREMENT, so later answers have higher ids.
- `wipeLocal` already clears the floor with the other kv keys. Sync and export payloads do not change.

**Serves**: AC-01, AC-02, AC-04, AC-05, AC-07, AC-08 and AC-45 on real SQLite (quoted in T005), the
kept-log half of AC-11 (T009), and
- AC-06: "When the learner removes a track: Profile shows the same total as before; the track
  catalogue shows the same XP for that track; after a re-add, that track's XP continues from the
  same figure."
- AC-46: "When an install restores from the account, or keeps the account's side in Keep which,
  Progress equals the value rebuilt from the kept review log. Track XP and the total equal the
  rebuilt values, except on an install that already showed XP: there, no figure goes below the last
  one shown."

**Verify**: `pnpm --filter store test` passes, with cases for: migration 5 from versions 3 and 4 with seeded rows; answer,
overrule and settle, with and without difficulty; remove and re-add; the cross-listed home track; a
restore after a lowered difficulty keeps the floor, the next answer raises the figure by its full
XP and the total equals the sum of the tracks; a fresh install shows the rebuilt figures; after
`replaceAll`, Progress equals `replay()` and `dayXp` equals the kept log's rows for that day; 300
seeded sequences of T005's property, `replaceAll` included.
`pnpm --filter mobile exec tsc --noEmit` gives 0 errors.

- [x] T007 [US1] Ports, session flow, fakes and `settleHeld` in `packages/app`

**Depends on**: T006. **Surface**: app layer (web); mobile gets the column filled with no edit.

**Files**: `packages/app/src/{ports,index}.ts`; `packages/app/src/flows/session.ts`;
`packages/app/src/flows/xp.ts` (new); `packages/app/test/fakes.ts`;
`packages/app/test/session.hook.test.tsx`; `packages/app/test/xp.test.ts` (new); the `overrule`
arguments in `apps/mobile/test/session.test.tsx`; the `Review` literals in
`packages/app/test/{done,session}.test.ts`, `packages/app/test/keepWhich.test.tsx` and
`apps/web/src/kit/screens/{Done,KeepWhich}.states.tsx`.

**Decisions**
- `ports.ts`: `Review.xp: number`; `AnswerArgs.difficulty?`; `StoragePort` gains `overrule(…,
  difficulty?)`, `xpRows`, `heldXp`, `settleXp`, `xpShown`, typed as T006 built them.
- `flows/session.ts` passes `card.difficulty` to `answer`, and to the pending `overrule`, which is
  stored on Next or when the session closes.
- `settleHeld({ storage, listed, bundleOf })`, synchronous. `listed: string[] | null` is the
  manifest's slugs, null when no manifest came. `bundleOf(slug): Bundle | null`. For each held row:
  - its track is not in a non-null `listed` → `settleXp(current, undefined, true)`;
  - the bundle carries that track's outline: the card present → settle with its difficulty; the
    card absent → retired;
  - no manifest, no bundle, or a bundle from before 016 → the row stays held.
- **A bundle speaks for a track only when it has a `lessons` entry with that `track`.** The web's
  merged bundle holds several tracks and may lack one whose fetch is pending; its cards are late,
  not retired.
- `FakeStorage` keeps `xp`, the held mark, each card's track (from `answer`) and the floor, and
  computes through the same core functions.
- In `Done.states.tsx` give each review an `xp`: 1 on a fail, 2 to 4 on a pass. The other
  literals: 1 on a fail, 2 on a pass.

**Serves**: AC-45 (quoted in T005) and
- AC-03: "When a wrong typed answer is overruled: if the learner then presses Next, the system
  counts the answer as right and adds `d` XP; if the learner presses Undo before Next, the answer
  stays at 1 XP."

**Verify**: `pnpm --filter app test` passes. `session.hook.test.tsx`: overrule then Next stores `xp = d`;
overrule, Undo, Next leaves 1. `xp.test.ts`: held then `d`; held then retired → 1; track unlisted →
1; no manifest, a pre-016 bundle, and a merged bundle missing that track all leave the row held.

- [x] T008 [P] [US1] Settle held answers after each content load, in `apps/web/src/app/App.tsx`

**Depends on**: T004, T007. **Surface**: web.

**Files**: `apps/web/src/app/App.tsx`; `apps/web/test/app/settle.test.tsx` (new).

**Decisions**
- Only when `TRACK_MAP`. Off, nothing settles and no bundle is fetched that 014 would not fetch.
- After every content load, the first one from `boot` included, call `settleHeld` with the loaded
  bundle **before** it is shown. `listed` = the slugs of `sizes`, or null.
- Then, in the background, for each listed track that is not active and still has held rows: await
  `trackBundle(slug)`, one at a time, and settle from it. This is the one-time fetch that counts
  reviews from before 016; the cache keeps it to once per track per version. `offline` or `gone`
  leaves the rows held for the next load. With held rows, an `online` event reloads the content.
- One background pass at a time: a load that ends during a pass settles from its own bundle and
  starts no second pass. `trackBundle` itself calls `reloadContent()` on a 410, so without this a
  lasting 410 would loop.
- Restore and Keep which call `reloadContent()`, so they settle here too.
- No re-render is forced; a figure rises on its next render.

**Serves**: AC-45 and AC-46 on the web (quoted in T005 and T006); spec question 1: "Each answer
earns its card's current difficulty if it was right, and 1 if it was wrong. The bundles of tracks
in the log that are not active are fetched once for this, through the FR-004 route."

**Verify**: `pnpm --filter web test app/settle` passes, with cases for: figures settled on the first render; a held row of a removed track settles after one fetch and
a second load makes no request; offline leaves it held, and coming back online settles it; a
410 that never clears makes two requests for that track, then stops.

---

## Phase 3: US2, Done says what today earned (P1)

**Independent test**: finish a fixture session, read the number, reopen Done.

- [x] T009 [US2] The XP line on `apps/web/src/screens/Done.tsx`

**Depends on**: T004, T007. **Surface**: web, a never-cut screen.

**Files**: `apps/web/src/screens/Done.tsx`; `apps/web/test/screens/done.test.tsx`;
`docs/design/copy/en.json`; `docs/design/states.md` (Done); `apps/web/src/kit/screens/Done.states.tsx`.

**Decisions**
- In the result block, between the summary and the next opening time: `done.xp` in `t-code`, ink,
  `data-testid="done-xp"`. Copy: `"done.xp": "+{n} XP today"`, `n` through `toLocaleString('en')`.
- `n = dayXp(getReviews(localDay))` with the screen's own `localDay`. Read it on render, not in a
  memo, so a settled answer shows on the next one. No line when `n` is 0 or the flag is off.
- No highlighter, no motion, on the first view or later. NothingDue does not change.
- `states.md`: `done.xp` joins the "Shows" cell of `first day`, `streak extended` and
  `already done`. No new state.

**Serves**
- AC-10: "When the daily session is done, Done shows "+N XP today". N is the XP from that learner
  day's daily-session answers. Practice XP is not part of N. While none of that day's answers has
  been counted yet (AC-45), Done shows no XP line."
- AC-11: "When Done opens again on the same learner day, it shows the same N, with no motion. This
  is the already-done rule. Two things change N that day: after a restore or Keep which, N is the XP
  of that day's answers in the kept log; when the difficulty of a held answer arrives (AC-45), N
  rises by the XP that adds."
- AC-12: "When a session finishes at 00:30 local, Done counts its XP in N for the previous learner
  day."
- AC-13: "When nothing is due (the NothingDue screen), the system shows no XP line."

**Verify**: `pnpm --filter web test screens/done kit app/copy` pass, with a
case per criterion, including: nothing counted yet → no line; a held answer settles → the higher
N; answers at 00:30 local count for the previous learner day.

---

## Phase 4: US4, find every track and the total (P2)

Built before US3 because the track page redirects to `/tracks`.
**Independent test**: a 12-track manifest, two active, one removed with XP; check every figure and
the row order.

- [x] T010 [US4] The track catalogue at `/tracks`, `apps/web/src/screens/TrackCatalogue.tsx`

**Depends on**: T009, T012. **Surface**: web.

**Files**: `apps/web/src/screens/TrackCatalogue.tsx` (new); `apps/web/src/app/router.tsx`;
`apps/web/src/kit/screens/TrackCatalogue.states.tsx` (new); `docs/design/copy/en.json`;
`docs/design/states.md`; tests `apps/web/test/screens/trackCatalogue.test.tsx` (new),
`test/screens/semantics.test.tsx`, `test/app/router.test.tsx`.

**Decisions**
- Route, only when `TRACK_MAP`: `{ path: '/tracks', loader: needTracks, element: <TrackCatalogue /> }`.
  Off, the path falls to the catch-all `*` → `/`.
- From the top (`data-testid="screen-track-catalogue"`): Back (`catalogue-back`) to `/profile`; `h1`
  `catalogue.title`; one `RowGroup` with one `Row` (`catalogue-<slug>`) per slug of `bundle.tracks`,
  in that order. Adding a track never reorders the rows.
  - Title: `trackName(slug)`. Sub: `catalogue.line`, the size from `sizes` and the XP from
    `xpShown().byTrack` (0 when absent). Value: the goal, only when active. Chevron; the row opens
    `/tracks/:slug`.
- `sizes` null: `catalogue.offline` as a plain `Notice` (`catalogue-offline`) under the heading from
  the first paint, and subs show only the XP. Hold `sizes` from mount (`useState`): a reload while
  the page is open must not add or remove the notice, which would move the rows.
- `window.scrollTo(0, 0)` in a mount-only layout effect. No `<ScrollRestoration>`, and no other
  screen's scrolling changes. jsdom has no `scrollTo`: stub it in the tests.
- No new token, no motion.
- Copy, `n` with a thousands separator: `catalogue.title` "All tracks"; `catalogue.line`
  "{cards} · {xp}"; `catalogue.offline` "Card counts need a connection."; `xp.amount` "{n} XP".
  `cards.count` and `cards.countOne` exist from T012.
- `states.md` gains `## TrackCatalogue` with exactly `two active`, `removed track with XP`,
  `offline`, and the layout-groups line lists it under lists. The kit file (group `list`) has the
  same three over a fixture manifest of 12 tracks; `BANK` in `kit/screens/fixtures.ts` stays as is.

**Serves**
- AC-27: "When `/tracks` renders, it lists every track in the manifest. Each track shows its display
  name, its size, its track XP, and its goal when it is active. The size is the card count from the
  manifest. Tapping a track opens `/tracks/:slug`."
- AC-40: "When a learner with no active track opens `/tracks` or `/tracks/:slug`, the system
  redirects to `/onboarding`."
- AC-42: "When the install is offline, the track catalogue lists the last known tracks with their XP
  and without card counts. The card counts come from the manifest, and the last known list holds
  slugs only."

**Verify**: `pnpm --filter web test screens/trackCatalogue screens/semantics app kit` pass, with a
case per criterion (AC-40 for `/tracks`), a removed track's XP (AC-06), and `sizes` changing both
ways while the page is open: no notice comes or goes.

- [x] T011 [US4] All tracks row and XP on `apps/web/src/screens/Profile.tsx`

**Depends on**: T010. **Surface**: web.

**Files**: `apps/web/src/screens/Profile.tsx`; `apps/web/test/screens/profile.test.tsx`;
`apps/web/src/kit/screens/Profile.states.tsx`; `docs/design/copy/en.json`; `docs/design/states.md`.

**Decisions**
- A new `Row` (`profile-all-tracks`) directly before `profile-tracks` in the same group: title
  `catalogue.title`, sub `profile.xpTotal` with `xpShown().total`, chevron, opens `/tracks`.
- The Tracks sub joins, by commas, `profile.trackLine` per active track that is in `bundle.tracks`.
  A retired active track is left out; its XP stays in the total. Today's code does not filter.
- With the flag off, Profile is as 014 left it: no row, no XP, no filter.
- Copy: `profile.xpTotal` "{n} XP in total"; `profile.trackLine` "{track} · {goal} ({n} XP)". The
  brackets avoid a third dotted part, which `no-ai-look.md` rule 1 bans.
- `states.md`: Profile gains the state `XP · removed track` (a total larger than the active
  tracks' sum); the other rows gain the All tracks row; `new learner` shows "0 XP in total". The
  kit gains the same state, seeded through `storage.answer()`.
- `profile.test.tsx` mounts with no `bundle` today; give it one.

**Serves**
- AC-25: "When Profile renders: the row that opens `/tracks` sits directly above the Tracks row, in
  the same row group; the row and the track catalogue's heading read "All tracks"."
- AC-26: "When Profile renders, it shows the learner's total XP and the XP of each active track."

**Verify**: `pnpm --filter web test screens/profile kit app/copy` pass, with a
case per criterion, one for a retired active track, and one for the total after a removal (AC-06).

---

## Phase 5: US3, see a track whole (P1)

**Independent test**: known met cards, the page once per goal, every figure against an independent
count.

- [x] T012 [P] [US3] `LessonRow`, `LevelSection` and `ProgressLine` in `apps/web/src/components`

**Depends on**: T002. First card of lane C. **Surface**: web.

**Files**: `apps/web/src/components/{LessonRow,LevelSection,ProgressLine}.tsx` and
`{lessonRow,levelSection,progressLine}.css` (new); `apps/web/src/kit/entries/{LessonRow,LevelSection,ProgressLine}.kit.tsx`
(new); `docs/design/copy/en.json`; tests `apps/web/test/components/{lessonRow,levelSection,progressLine}.test.tsx`
(new), `apps/web/test/kit/catalogue.test.ts` (`FR_020`).

**Decisions**
- **`ProgressLine({ met, covered })`**: a `surface` track with a `hairline` edge, the highlighter
  fill, `radius-highlighter-mark`, `space-2` high. `aria-hidden`: the words beside it say it. The
  width rounds down to a whole percent and reaches the end only when `met === covered`. One met
  card always shows a mark, `space-2` at least.
- **`LessonRow({ lesson, last? })`**, an `li` (`lesson-<level>-<n>`): title in `t-option`, figure in
  `t-code`. Figure `map.figure` "7 / 12" when `covered > 0`, else `cards.count`. The figure slot is
  `space-10` wide, right-aligned, always, so a title never re-wraps when the figure changes. Titles
  wrap and are never cut. No role, handler, chevron, hover or pressed look. Screen readers get
  `map.levelFigure` in place of "7 / 12". `title: null` reads `map.lessonNo`. No line per lesson.
- **`LevelSection({ level, last? })`** (`level-<L>`) takes an `OutlineLevel`:
  - Head: the code in `t-label`, the name (`level.<L>`) in an `h2` `t-heading`, and on the right
    `map.levelFigure` in `t-code`. Minimum height `space-7`. Under it a full-width `ProgressLine` in a
    slot `space-2` high that is there whether or not the line is.
  - Below the goal: the code in `ink-3`, `map.belowGoal` where the figure would be, no line. With
    `covered` 0 for any other reason: no figure, no line.
  - Then one panel: each domain an `h3` `t-label` (its slug spaced and capitalised, as `trackName`'s
    fallback does; no `h3` for `''`), its lessons a `ul`.
  - `last` puts `data-anchor="outline-end"` on the last lesson row, for the reviewer.
- No motion, no new token, no raw value in the CSS.
- Copy: `map.levelFigure` "{met} of {covered} met"; `map.figure` "{met} / {covered}";
  `map.belowGoal` "Below your goal"; `map.lessonNo` "{level}, lesson {n}"; `cards.count` "{n} cards";
  `cards.countOne` "1 card"; `level.L1` "Foundations", `level.L2` "Practitioner", `level.L3`
  "Professional", `level.L4` "Expert", `level.BR` "Bar-raiser".
- Kit entries and their `FR_020` rows: `LessonRow` (`figure`, `card count`, `no title`, `long
  title`), `LevelSection` (`covered`, `below the goal`, `counts only`, `no outline`), `ProgressLine`
  (`empty`, `one met`, `partly met`, `full`).

**Serves**: AC-18 and AC-19 as drawn (quoted in T002) and
- AC-17: "When the learner clicks, taps or presses Enter on a lesson row, nothing navigates. The row
  is not a link or a button in the accessibility tree."
- AC-35: "When `/kit` renders, it shows every new component that the 016 pages use, in every state
  that `docs/design/states.md` names for those pages. Each appears in Dark and Light, at 360 and at
  1280."

**Verify**: `pnpm --filter web test components kit app/copy` pass, with cases
for: 0, 1, all but one and all met in `ProgressLine`; a click and Enter on a row do nothing, and
the row is not found by role `link` or `button`; the below-goal and card-count looks.

- [x] T013 [P] [US3] `useTrackMap` in `packages/app/src/flows/trackMap.ts`

**Depends on**: T007. **Surface**: app layer (web).

**Files**: `packages/app/src/flows/trackMap.ts` (new); `packages/app/src/index.ts`;
`packages/app/test/trackMap.test.ts` (new).

**Decisions**
- `useTrackMap({ bundle, slug, ports })` wraps `useTracks` (unchanged) and returns `levels` (the
  `outline`), `goal` (null when not active), `xp`, `active` (the count, for the cap message),
  `atCap`, `slotOpen` and `pick(goal)`.
- `bundle.tracks` must be **every listed track**: `useTracks` filters the active tracks by it, so a
  single track's own bundle would hide the others and break the cap. The page passes
  `{ ...fetched, tracks: merged.tracks }` when it draws from a fetched bundle.
- `slotOpen`: the track was not active on arrival. Fixed for the visit, also after the add.
- `pick(goal)`: `add` while the track is not active, `changeGoal` once it is. Picking the current
  goal again does nothing (`useTracks` already does this).
- Met = the keys of `storage.getCardStates()`.

**Serves**
- AC-16: "When a card is answered for the first time in a daily session, the next render of its
  lesson row and of its level shows one more met card. A later wrong answer to the same card leaves
  the figures unchanged."
- AC-20: "When the learner changes the goal on the Tracks screen and reopens the track page: the
  met/covered figures follow the new goal's covered set; the XP figures are unchanged."
- AC-50: "When the learner has added a track from its page and, on the same visit, picks a different
  goal there: the system changes the track's goal, and logs one `goal_change` event and no second
  `track_add`; the met/covered figures follow the new goal, and the XP figures are unchanged;
  today's built session is unchanged. When the learner opens the page again while the track is still
  active, it shows no goal choice; the goal is changed on the Tracks screen."

**Verify**: `pnpm --filter app test` pass, with a case per criterion, the cap
with a fetched bundle, and `slotOpen` true through the visit and false on the next mount.

- [x] T014 [US3] The Track map at `/tracks/:slug` for an active track, `apps/web/src/screens/TrackMap.tsx`

**Depends on**: T003, T011, T012, T013. **Surface**: web.

**Files**: `apps/web/src/screens/TrackMap.tsx`, `trackMap.css` (new); `apps/web/src/app/router.tsx`;
`apps/web/src/kit/screens/TrackMap.states.tsx` (new); `docs/design/copy/en.json`;
`docs/design/states.md`; tests `apps/web/test/screens/trackMap.test.tsx` (new),
`test/screens/semantics.test.tsx`, `test/app/router.test.tsx`.

**Decisions**
- Route, only when `TRACK_MAP`: `{ path: '/tracks/:slug', loader: needTrackSlug, element:
  <TrackMap /> }`. `needTrackSlug` is `needTracks`, then `redirect('/tracks')` when the slug is not
  in `g().tracks()`.
- From the top (`screen-track-map`): Back (`map-back`) to `/tracks`; `h1` the track's name; one
  `t-body` `ink-2` line (`map-meta`), "Refresh · 1,907 XP" when active, "88 XP" when not; then the
  levels, one `LevelSection` each. T015 adds the goal slot and T016 the track's own Progress.
- Draws from the merged bundle when it holds the track's cards. An active track without them is
  `cards on their way`: name, goal, XP, and `content.pending` where the levels go. It fills in when
  the bundle arrives. The page of a track that is not active shows its name and XP until T015.
- The levels region carries `data-anchor="outline"` and is at least one viewport high until it
  fills, so the scrollbar is there from the start. The last `LevelSection` gets `last`.
- The route component reads the slug and mounts the one that calls `useTrackMap` with `key={slug}`:
  `slotOpen` is fixed per mount, so a reused mount breaks AC-50.
- `window.scrollTo(0, 0)` in that component's mount-only layout effect, as on the catalogue.
- Offline, an active track renders from the cache with no notice. No percentage anywhere.
- `states.md` gains `## TrackMap` (listed under lists) with `active · Refresh`, `active · Learn`,
  `active · nothing met`, `active · cards on their way`, `no outline`, in that order. The kit file
  (group `list`) draws them from `trackmap.json`; met cards are those whose `q` divides by 3.
  `no outline` strips `lessons` and `difficulty` in code. No state names a count.
- The kit harness mounts a screen at `*`, where `useParams().slug` is undefined. Pass it
  `<Routes><Route path="/tracks/:slug" element={<TrackMap />} /></Routes>` as `screen`, and
  `/tracks/kubernetes` as `path`.

**Serves**
- AC-14: "When the learner opens `/tracks/:slug` for an active track, the system shows: the track's
  name, goal and XP; the track's Progress, "{met} of {covered} met", the sum of its levels that are
  not below the goal, with a line and no percentage; its levels, in the order `L1`, `L2`, `L3`,
  `L4`, `BR`; inside each level, its domains; inside each domain, its lesson rows by lesson number.
  Each row shows the lesson title and "met / covered"." (its Progress line is T016)
- AC-23: "When `/tracks/:slug` names a slug the manifest does not list (unknown, or held as
  retired), the system redirects to `/tracks`."
- AC-41: "When the install is offline, the page of an active track renders from the cached bundle.
  XP and Progress come from the local store."

**Verify**: `pnpm --filter web test screens/trackMap screens/semantics app kit` pass, with a case
per criterion, plus on the page: one level's text equals its rows' sum
(AC-15); AC-17, AC-18, AC-19 and AC-44; `/tracks/nope` and a held slug; AC-40 for `/tracks/:slug`;
navigating from one track's page to another's scrolls to the top again.

---

## Phase 6: US5, add a track from its page (P2)

**Independent test**: installs with 1, 2 and 3 active tracks; the event, the page after, the cap.

- [x] T015 [US5] The goal slot and the un-added states on `apps/web/src/screens/TrackMap.tsx`

**Depends on**: T014. **Surface**: web.

**Files**: `apps/web/src/screens/TrackMap.tsx`, `trackMap.css`;
`apps/web/test/screens/trackMap.test.tsx`; `apps/web/src/kit/screens/TrackMap.states.tsx`;
`docs/design/copy/en.json`; `docs/design/states.md`.

**Decisions**
- **Which bundle.** For a track that is not active and not in the merged bundle, call
  `trackBundle(slug)` and keep the result for the visit, so an add shows its figures at once. Pass
  `useTrackMap` `{ ...fetched, tracks: merged.tracks }`. Waiting: `content.loading` ("Getting SQL
  ready") where the levels go. `offline`: a plain `Notice` (`map-offline`), `map.offline` and `map.offlineSub`, with
  `action.retry` (`map-retry`); it also retries on `network.onReachable`. `gone` → `/tracks`. Name,
  XP and the goal slot show at once, so a goal can be picked without waiting.
- **The goal slot** (`goal-slot`), above the outline, only when `slotOpen`:
  - `map.addTitle`, the existing `GoalChoice` (nothing preselected), a caption `tracks.note`.
  - A pick adds the track. The slot stays for the whole visit, also when this was the third track:
    the goal checked, the title now `map.goalTitle`, the caption now `map.added`. Another pick
    changes the goal; the caption does not change.
  - The caption (`map-note`) is one `role="status"` element from the first render, and always two
    lines high, so nothing below it moves. Focus stays on the picked goal.
- **At the cap**, for a track not added on this visit: `CapMessage` (`map-cap`) with `tracks.cap`,
  then a quiet button `map.changeTracks` (`map-change-tracks`) to `/profile/tracks`. No goal choice.
- Call `pick` once per handler: a second call before a re-render throws.
- After the add only, call `reloadContent()`. Offline, the add is saved and the existing retry
  fetches the bundle later.
- No motion of its own; `CapMessage` and `GoalChoice` keep theirs.
- Copy: `map.addTitle` "Pick a goal to add this track"; `map.goalTitle` "Your goal"; `map.added`
  "Added. Its cards can come up from tomorrow."; `map.changeTracks` "Change your tracks";
  `map.offline` "We couldn't load this track's lessons"; `map.offlineSub` "They need a connection
  the first time you open them."
- `states.md` and the kit gain, between `active · cards on their way` and `no outline`:
  `un-added · goal choice`, `just added`, `un-added · cap`, `un-added · loading`, `un-added ·
  offline`. `un-added · goal choice` declares the transition `add track` (a click on a goal), across
  which the reviewer checks the `outline` and `outline-end` anchors.

**Serves**
- AC-29: "When the learner opens the page of an un-added track and has fewer than 3 active tracks,
  the system shows: the track's outline, with card counts; its XP; the goal choice (Learn, Refresh,
  Polish)."
- AC-30: "When the learner picks a goal there: the system adds the track with that goal through the
  existing add-track flow, which logs one `track_add` event; the page then shows met/covered for
  that goal; today's built session is unchanged."
- AC-31: "When the learner already has 3 active tracks, the page of an un-added track shows the cap
  message (`tracks.cap`, with `n` and `max`) and no goal choice."
- AC-32: "When a removed track is re-added from its page, the system shows its earlier met cards and
  its XP again."
- AC-43: "When the install is offline and the page of an un-added track has no cached bundle, the
  page shows the offline notice."
and AC-50 on the page (quoted in T013).

**Verify**: `pnpm --filter web test screens/trackMap kit app/copy` pass, with
a case per criterion, plus: today's session ids unchanged by the add; opening the page leaves
`bundle` and today's session ids unchanged (FR-004); the caption is the same element before and
after; the slot stays after a third track and is gone on the next visit;
navigating from an active track's page to an un-added one's shows the slot; `gone` → `/tracks`.

---

## Phase 7: built last, one card each

- [x] T016 [US3] The track's own Progress on `apps/web/src/screens/TrackMap.tsx`

**Depends on**: T015. **Surface**: web.

**Files**: `apps/web/src/screens/TrackMap.tsx`, `trackMap.css`;
`apps/web/test/screens/trackMap.test.tsx`; `docs/design/states.md`.

**Decisions**
- Under the goal and XP line, above the goal slot (`map-progress`): `map.levelFigure` for the whole
  track ("94 of 371 met") with a `ProgressLine`.
- The figure is the sum of `levels` that are not below the goal, for `met` and `covered`.
- On a track that is not active the slot keeps its height and stays empty, so the add moves nothing.
  `active · cards on their way` leaves it empty too.
- `states.md`: the TrackMap rows' "Shows" cells name it. No new state, no new copy key.

**Serves**: AC-14's "the track's Progress, "{met} of {covered} met", the sum of its levels that are
not below the goal, with a line and no percentage"; the track figure of SC-002.

**Verify**: `pnpm --filter web test screens/trackMap kit` pass, with a case
per goal, one for an un-added track (empty, same slot), and one with no `%` on the page.

- [x] T017 [US1] XP on the verdict, `apps/web/src/components/Verdict.tsx`

**Depends on**: T016 (same lane) and T007. **Surface**: web. It changes the never-cut Session screen,
so its states pass the gate again in T022.

**Files**: `apps/web/src/screens/Session.tsx`; `apps/web/src/components/{Reveal,Verdict}.tsx`,
`verdict.css`; `apps/web/src/kit/entries/Verdict.kit.tsx`; `apps/web/src/kit/screens/fixtures.ts`;
`docs/design/copy/en.json`; `docs/design/states.md` (Session); tests
`apps/web/test/screens/session.test.tsx`, `test/components/verdict.test.tsx`,
`test/kit/catalogue.test.ts` (`FR_020`).

**Decisions**
- `Verdict` and `Reveal` gain an optional `earned?: number`. It is last on the right of the verdict
  line, after "Answer B": `card.earned` "+{n} XP", `t-code`, ink, never pen (`verdict-xp`).
- `Session` passes `answerXp(verdict, card.difficulty).xp` for the verdict **as shown**. It passes
  nothing when the answer is held, `answered.reviewId` is null, or the flag is off.
  So Right and Counted as right read "+{d} XP", or nothing when the difficulty is unknown; Not quite
  and Coming back sooner read "+1 XP".
- No motion and no announcement of its own: it is read inside the region that already takes focus.
- The line may wrap (at 360, "Counted as right" and "Coming back sooner" push the figure to a second
  line). The Check and Next bar does not move, and the loop gains no tap.
- The kit's `Verdict` gains `Right · earned`, `Not quite · earned` and `Counted as right · earned`, also
  in `FR_020`. `APPENDIX` cards in `fixtures.ts` get a `difficulty` of 3 in code, so the Session
  states show it; `appendixA.json` stays as copied from the bank.
- `states.md`: each Session row that shows a verdict gains `card.earned`.

**Serves**
- AC-47: "When an answer is checked and its XP is known, the verdict line shows "+N XP", where N is
  the XP that answer earns (AC-01, AC-02). It has no motion of its own."
- AC-48: "When a wrong typed answer to a card of difficulty `d` is overruled, the verdict line shows
  "+d XP". When the learner presses Undo before Next, it shows "+1 XP" again."
- AC-49: "When a right or overruled answer's difficulty is not known, the verdict line shows no XP."

**Verify**: `pnpm --filter web test screens/session components/verdict kit app/copy` pass,
with a case per criterion and one for "I didn't" on a reveal card (+1).

---

## Phase 8: US6, the gate (P1)

**Independent test**: lint, the copy test, the catalogue test and the reviewer on a built kit.

- [x] T018 [US6] Prove the cut, and that `/` holds nothing from 016, in `apps/web/test/app/cut.test.tsx`

**Depends on**: T008, T017. **Surface**: web.

**Files**: `apps/web/test/app/cut.test.tsx` (new); `apps/web/test/screens/today.test.tsx`. A leak found
here is fixed where it is, in this commit.

**Decisions**
- `cut.test.tsx` mocks `src/app/features` with `TRACK_MAP: false`. `today.test.tsx` runs with it on:
  no `[data-testid^="screen-track-"]` on `/`.

**Serves**
- AC-28: "When `/` loads with active tracks, the reviewer session's measurements for `/` stay within
  014 SC-006 and SC-007. The page holds no element from the 016 pages." (measured in T022)
- AC-38: "When the launch build is made without that pass: `/tracks` and `/tracks/:slug` redirect to
  `/`; Done shows no XP line; Profile shows no track catalogue row and no XP; the verdict shows no
  XP."

**Verify**: `pnpm --filter web test app/cut screens/today` passes: both routes → `/`; no `done-xp`,
no `profile-all-tracks`, no "XP" text on Done, Profile or the verdict; no bundle fetched for a track
that is not active. Then build twice:

```sh
VITE_API_URL=http://localhost:8080 VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_local pnpm --filter web build
rtk grep -rl screen-track-catalogue apps/web/dist
```

Flag unset, the search finds nothing. With `VITE_TRACK_MAP=1` in front of the build, it finds a file.

- [x] T019 **Lead.** Rebuild the bank draft on `ss-pg` with T001's code

**Depends on**: T001 on `main`. **Surface**: `ss-pg`. No commit; no file changes.

**Decisions**: `make db-backup` first. `check` against the bank keeps its 2 known problems until the first publish.

**Serves**: FR-001 and FR-002 in the dev web client, which then gets `draft-<epoch>` bundles; T020,
T021.

**Verify**: `make draft-rebuild`, then `.venv/bin/python scripts/bank.py check --draft` with the draft
login (`content/AUTHORING.md`, "Bank logins") prints `0 problems`. In each of the 12
`content.bundle` rows, `body::jsonb` has `lessons` and `cards->0` has `difficulty`.

- [x] T020 SC-002: core's counts against SQL on the real linux track, `packages/core/test/outline-real.test.ts`

**Depends on**: T003, T005, T019. **Surface**: core; read-only `ss-pg`.

**Files**: `packages/core/test/outline-real.test.ts` (new);
`packages/core/test/fixtures/linux-outline.json` and `apps/web/src/kit/screens/trackmap.json`
(regenerated by T003's script).

**Decisions**
- Regenerate the first from the linux `body` in `content.bundle`, the second from the kubernetes one.
- Count by a second path, this SQL, and never from core's output. Met cards are those whose question
  number divides by 3, at every level and intent, so some met cards lie outside each goal: by
  `intent` for all three, and also by level for Refresh and Polish.

```sql
WITH g(goal, start) AS (VALUES ('learn', 1), ('refresh', 2), ('polish', 3)),
c AS (
  SELECT l.level, l.lesson_no, q.q_no, q.intent,
         array_position(ARRAY['L1','L2','L3','L4','BR'], l.level) AS rank
  FROM content.question q JOIN content.lesson l ON l.id = q.lesson_id
  WHERE l.track = 'linux' AND q.status = 'verified'
    AND (q.format IN ('mcq','what-breaks','debug-snippet','fill-blank','cloze-config',
                      'predict-output','order-steps','command-recall')
         OR coalesce(q.doc->'launch', 'null'::jsonb) <> 'null'::jsonb))
SELECT g.goal, c.level, c.lesson_no, count(*) AS covered,
       count(*) FILTER (WHERE c.q_no % 3 = 0) AS met
FROM g JOIN c ON c.rank >= g.start AND (c.intent = '{}' OR g.goal = ANY (c.intent))
GROUP BY GROUPING SETS ((g.goal, c.level, c.lesson_no), (g.goal, c.level), (g.goal))
ORDER BY 1, 2, 3;
```

- The test holds the SQL's numbers as literals: every lesson, level and track figure, covered and
  met, for the three goals. For each goal it also asserts that some met cards at or above the start
  level are left out by `intent`.
- Put the SQL output in the report. `arch` copies the level and track rows into "SC-002 counts"
  below; the implementer does not edit this file.

**Serves**: SC-002: "The row, level and track figures on the track page each equal a count made
independently from the fixture's bundle and card states (two derivations,
`.claude/rules/claims.md`). This holds for every goal (Learn, Refresh, Polish) on one real bundle."

**Verify**: `pnpm --filter core test` and `pnpm --filter web test kit` pass. Changing one literal
fails the core test (then revert).

- [ ] T021 Scroll check `apps/web/e2e/track-map.spec.ts`

**Depends on**: T016, T019. **Surface**: web e2e. Needs the e2e lock and the local API on `ss-pg`'s
rebuilt draft (`E2E_API`, default `http://localhost:8090`), which `lead` starts.

**Files**: `apps/web/e2e/track-map.spec.ts` (new); `apps/web/src/screens/{TrackCatalogue,TrackMap}.tsx`
only if the fallback below is needed.

**Decisions**
- At 360 × 640, onboarded with the shared `onboard` helper, `scrollY` is 0 after each of: the
  catalogue scrolled to its end, then its last track opened; Profile scrolled, then the catalogue
  opened; a track scrolled, then the page's Back; the same with the browser's Back.
- After one answered card, its level's `ProgressLine` fill is 8 px wide (`space-2`, the minimum
  mark), which jsdom cannot measure.
- The browser's Back is an assumption (browsers restore scroll themselves). If it fails, set
  `history.scrollRestoration = 'manual'` while either page is mounted, and set it to auto on unmount
  (the value read at mount can be the entry's own manual, which would leak onto other screens).

**Serves**: the plan's "Scroll" decision: both pages open at their top, and no other screen's
scrolling changes.

**Verify**: `pnpm --filter web e2e track-map` passes. `rtk grep -rnE 'scrollTo\(' apps/web/src` lists
the two 016 screens only, and `rtk grep -rn ScrollRestoration apps/web/src` finds nothing.

- [x] T022 [US6] Gate run: `specs/1-mvp/016-track-map/review/<date>/report.md`

**Depends on**: T018, T020, T021. **Surface**: web, browser pool (`browser-pool` skill, one
lease) and the e2e lock, since it uses port 4173.

**Files**: `specs/1-mvp/016-track-map/review/.gitignore` (`*/shots/`, as 014 has);
`specs/1-mvp/016-track-map/review/<date>/report.md` (written by the reviewer). A finding goes back to
the card it belongs to.

**Decisions**
- Build with `VITE_KIT=1 vite build` (`pnpm --filter web build:preview` with T018's three
  variables), serve with `pnpm --filter web preview`. The dev server cannot be measured.
- The reviewer measures 360 and 1280 in Dark and Light. QA checks 768 by hand in T023.

**Serves**: SC-003, SC-004 ("Every new state has a layout-shift score of at most 0.01. The new pages
match the "Lists" group to within 1 px"), FR-005, the measured half of AC-28 (T018), AC-35 (T012) and
- AC-33: "When lint runs over the new and changed files under `apps/web/src`, it reports no raw
  colour, length, duration or easing literal."
- AC-34: "When the copy test runs, every new string comes from `docs/design/copy/en.json` through
  `t()`. This covers the track catalogue, the track page, the Profile row, the Profile XP figures,
  Done's XP line and the verdict's XP."
- AC-36: "When the reviewer session runs, it covers: every track catalogue and track page state in
  `states.md`; Profile, Done and Session with XP. It reports both of the following: a layout-shift
  score of at most 0.01, at load and across the add-track change; header height, column left edge,
  column width and gutter within 1 px of the "Lists" group (Profile, Tracks), at each width."

**Verify**: `pnpm --filter web lint` and `pnpm --filter web test app/copy kit` report no finding. Then
`pnpm --filter web review --base http://localhost:4173 --out
<worktree>/specs/1-mvp/016-track-map/review/<date>` exits 0, and its report has every TrackCatalogue
and TrackMap state of `states.md`, Profile, Done and Session, `add track` with CLS ≤ 0.01 and no
anchor over 1 px, and the `list` group within 1 px.

- [ ] T023 **QA.** Walk every acceptance criterion

**Depends on**: T022. **Surface**: web, browser pool, `ss-pg` (dev bundles), mobile (checks only).

**Files**: the ticks in this file, on QA's branch.

**Decisions**
- Walk AC-01 to AC-50 and SC-001 to SC-004 against `spec.md`, on the built web client at 360, 768
  and 1280, Dark and Light, reduced motion, signed in and out, online and offline. AC-37 and SC-005
  are the owner's (T026).
- Check by hand what no test covers: 768; the keyboard order (Back, the goal slot or cap button,
  Retry; lesson rows take no focus); an install with reviews from before 016, whose XP rises as
  bundles arrive and never falls.
- Run the mobile Jest suites in the worktree.

**Serves**: every criterion, and
- AC-39: "When the 016 changes are diffed, no file under `apps/mobile/src` has changed."

**Verify**: `rtk git log --oneline --grep='^016[^0-9]' -- apps/mobile/src` lists no commit; `pnpm
--filter mobile exec tsc --noEmit` gives 0 errors;
`scripts/merge-check.sh` and `.venv/bin/python scripts/tests/test_bundle.py` pass; the report lists
each criterion with its evidence.

---

## Phase 9: the owner's tasks

No agent runs or ticks these.

- [ ] T025 **Owner.** Publish the bundle change, before any 016 deploy

After T001 is on `main`: `bank.py publish <id>` from a clean `main`, with `BANK_PUBLISH_URL`. It writes
the production bundle rows and commits `content.json`, both with `difficulty` and `lessons`. Until it
runs, a deployed 016 holds every right answer (AC-45) and shows no titles (AC-44).

**Verify**: `bank.py check` reports 0 problems, and `content.json` has a `lessons` array.

- [ ] T026 [US6] **Owner.** Read T022's report and its shots, and write "pass" in it

**Serves**: SC-005 and AC-37: the report records the owner's "pass", dated on or before the gate date
in `spec.md`.

**Verify**: `specs/1-mvp/016-track-map/review/<date>/report.md` holds "pass" and its date. Without it,
the launch build leaves `VITE_TRACK_MAP` unset (AC-38).

- [ ] T027 **Owner.** Launch build with `VITE_TRACK_MAP=1`, after T025 and T026

**Verify**: on the deployed client `/tracks` opens, lesson rows have titles, and a right answer shows
its XP on the verdict.

- [ ] T028 **Owner.** Record the ship date in `plan.md`, "Ship record", the day 016 reaches learners

**Serves**: the spec's rule that the ship date is recorded for the 005 report.

**Verify**: the line holds a date.

- [ ] T029 **Owner.** Decide the five document corrections 016 implies

Approved 2026-12-28 and applied: ADR-0013, `content/SCHEMA.md`, `content/AUTHORING.md`, `CONTEXT.md`.

**Verify**: `spec.md` "Conflicts" lists none open.

---

## SC-002 counts

Linux, `draft-1798470031`, T020's SQL run on 2026-12-31. Each cell is covered / met.

| Goal | L1 | L2 | L3 | L4 | BR | Track |
| --- | --- | --- | --- | --- | --- | --- |
| Learn | 53 / 21 | 67 / 23 | 57 / 14 | 44 / 12 | 23 / 8 | 244 / 78 |
| Refresh | below | 103 / 32 | 111 / 34 | 78 / 27 | 35 / 10 | 327 / 103 |
| Polish | below | below | 95 / 35 | 71 / 24 | 45 / 14 | 211 / 73 |

## Order and delivery

- **Smallest useful cut (US1 and US2)**: T002, T004 to T009 and T012, then T017: XP on Done and the
  verdict, no new page. T012 may move after T009 for this.
