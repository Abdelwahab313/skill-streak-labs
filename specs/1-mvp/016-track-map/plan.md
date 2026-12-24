# Implementation Plan: Track map and XP on the web

**Branch**: `main` (no feature branches) | **Date**: 2026-11-07 | **Spec**: [spec.md](./spec.md)

**Status**: Approved by the owner 2026-12-24.

**Input**: `specs/1-mvp/016-track-map/spec.md` (approved 2026-11-07, amended 2026-12-24); the
bundle shapes in [001 contracts/content-bundle.md](../001-daily-loop/contracts/content-bundle.md)
and [012 contracts/content-api.md](../012-web-client/contracts/content-api.md);
the web client and gate tooling as 014 left them (`specs/1-mvp/014-redesign/plan.md`).

Every load-bearing claim is tagged inline as verified (source, date) or
assumed (reason, cost if wrong). All verifications are 2026-11-07 unless
another date is given.

## Summary

The bundle builder gains two fields: per-card `difficulty`, and an optional
`lessons` array (one entry per lesson that has at least one card). Both
contracts are edited in place. Core gains one module, `progress.ts`, with the
covered set (the session's `eligible()` moved and exported), the outline
with met/covered per lesson and per level, and the XP rules: an answer's XP,
settling a held answer, track XP with its "never below the last shown" floor,
and the total with a Practice term. A seeded property test runs 10,000
random sequences.

The store gains migration 5: two columns on `review` (`xp`, `xp_held`). An
answer's XP is written once, when it is first counted, and never lowered. A
right answer whose difficulty is not known yet is held (`xp_held = 1`) and
settled later from a bundle that carries difficulty. Every review from
before 016 enters migration 5 as held or as 1, so the replay of question 1 is
the same settle step and needs no separate code path. `replaceAll` records the
figures shown (`kv.xp_floor`) when it replaces the log, so restore and Keep
which never show a lower figure on an install that already showed one, and
later answers still add to it.

The web gains `/tracks` (the track catalogue, "All tracks") and
`/tracks/:slug` (the Track map), both behind `needTracks`; an "All tracks"
row directly above Tracks on Profile, with the total; per-track XP in the
Tracks row; "+N XP today" on Done; the XP an answer earned on the verdict.
Everything 016 adds to the web sits behind one build flag, so a launch build
without the owner's pass ships 014 as it is (AC-38). The API changes in no file.

## Technical Context

**Content tooling** (`scripts/`): Python 3 in `.venv`, `unittest`.
`bank_bundle.py`, `bank.py` (`check` only), `tests/test_bundle.py`.

**Core** (`packages/core`): TypeScript ~6.0.3, Vitest ^5.0.2, `ts-fsrs` 5.4.2
the only runtime dependency (verified: `packages/core/package.json`). No
property-test library in any workspace `package.json` (verified: a search
for `fast-check` across every `package.json` outside `node_modules` returns
nothing). The property test seeds its own generator (mulberry32, 10 lines in
the test file), so failures replay by seed.

**Store and app** (`packages/store`, `packages/app`): migration 5, new store
functions, `StoragePort` additions, the fake storage in
`packages/app/test/fakes.ts`, one new flow file.

**Web** (`apps/web`): Vite 8.3.1, React 19.2.3, React Router 7.18.4 (verified:
`apps/web/package.json`). No new dependency.

**API**: no change (AC-09). The bundle route already serves any listed
track's body byte for byte (verified: `specs/1-mvp/012-web-client/contracts/content-api.md:59-89`).

**Mobile**: no file under `apps/mobile/src` changes (AC-39). Mobile's
`StoragePort` is the store module itself (`export * from 'store'`, verified:
`apps/mobile/src/db.ts:5`, `apps/mobile/src/ports.ts:12`), so new store
exports satisfy new port members without a mobile edit. Migration 5 runs on
mobile installs too; it only adds columns.

**Scale/Scope**: 1 Python module + tests, 2 contract edits, 1 core module +
2 test files, 1 migration, about 6 store functions, 1 app flow, 2 new
screens, 3 changed screens, 3 new components with a kit entry each, 2 new kit
screen files, about 25 copy keys.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. XP and Progress never touch scheduling; `covers()` is the session's own `eligible()`, moved, not copied. |
| II. Thin Go API | Pass. No API file changes; AC-09's search stays empty. |
| III. Content is versioned data | Pass. Difficulty and the outline ride the bundle a publish writes; nothing is authored by hand. |
| IV. Minimal diffs | Pass with one note: a single build flag gates 016 on the web. It is required by AC-38 (cut without a pass), not speculative. |
| V. Verified or assumed | Pass. Inline tags and the Claims table; every task in tasks.md will name its Verify step. |

## Design

### Bundle (spec FR-001, FR-002, question 4)

**Card.** `_card` adds `"difficulty": view["difficulty"]` right after
`"input"`. The question row already holds it (verified: `QUESTION_COLS`
includes `difficulty`, `scripts/bank_db.py:27`), `bundle_view` keeps every
question key through `dict(q, …)` (verified: `scripts/bank_bundle.py:45-46`),
and the bank enforces 1 to 5 (verified by the spec: `api/db/migrations/00002_content.sql:55`).

**Lessons.** `build_bundle` adds `lessons` between `tracks` and `cards`:

```jsonc
"lessons": [
  { "track": "kubernetes", "level": "L2", "lesson": 7, "title": "Services and endpoints", "domain": "networking" }
]
```

- One entry per lesson row of a non-held track that has at least one card
  in `cards`, matched on `(track, level, lesson)` as `parse_lesson_id`
  derives them for cards (verified: `scripts/bank_bundle.py:58`), so a
  planned lesson or one with no launch-format question is not listed
  (AC-24).
- Sorted as cards are: track, level index, lesson.
- `title` and `domain` come from the lesson row (verified: `LESSON_COLS`,
  `scripts/bank_db.py:26`). `domain` is a kebab slug such as
  `workloads-scheduling` (verified: `SELECT DISTINCT domain FROM content.lesson
  WHERE track='kubernetes'` on ss-pg gives 5 slugs).
- **Each entry names its `track`** (FR-002). The full
  bundle (`content.json`) covers every track, and the web merges several
  track bundles into one, so an entry must name its track. It also keeps the
  contract's concatenation invariant one rule for both arrays (verified:
  `contracts/content-bundle.md:30-32`).

**Track bodies.** `track_bodies` writes `{version, bank_version, tracks:[slug],
lessons:[that track's entries], cards}` (today `scripts/bank_bundle.py:188`).

**Size.** About 30 lessons per track (verified twice: the draft's lesson
rows per track, `SELECT track, count(*) FROM content.lesson GROUP BY track`,
gives 20 to 30 for the 12 unheld tracks; and the spec's local-draft count).
At about 100 bytes an entry that is about 3 KB on a 425 to 935 KB body
(verified: `content.bundle.bytes` on ss-pg, 424,834 to 935,287). Difficulty
adds `"difficulty":3,` (15 bytes) per card, about 5 KB per track.

**Tests** (`scripts/tests/test_bundle.py`):
- The bank-freeze equality test (`:34-46`) compares cards with `difficulty`
  removed, then asserts every card's `difficulty` equals its question row's
  and lies in 1..5. The freeze file predates the field, so this is the only
  way the test keeps its meaning.
- The envelope tests (`:69`, `:108`) gain `lessons`.
- New: lessons list only lessons with a card; a retired question that was a
  lesson's only card drops the lesson; the concatenation of track bodies'
  `lessons` equals the full bundle's; every card's `(track, level, lesson)`
  has an entry.

**`bank.py check`** (`bundle_problems`, `scripts/bank.py:628-650`) also
compares the concatenated `lessons` with the reference's (else a body could
drop its outline unnoticed). No other change.

**What `check` and `refresh` do before the publish** (verified by running
both, 2026-11-07):
- `check --draft` against ss-pg today: `0 problems; draft at
  draft-1793073110, 5616 questions`. It compares the draft's
  `content.bundle` rows with a fresh build (`scripts/bank.py:656-659,683`).
  After the code change and before the rows are rebuilt it reports
  "concatenated cards differ"; `make draft-rebuild` (or `bank.py bundle
  --draft`) clears it (`Makefile:56-65` ends with `bank.py bundle --draft`).
- `check` against the bank (local `bank_empty`) today: 2 problems, "cards:
  the bank gives 0, content.json has 4417" and "bundle rows: none". It only
  counts `content.json`'s cards (`scripts/bank.py:681-682`) and compares
  cards with bundle *rows*, of which production has none before the first
  publish. So the committed `content.json` lacking the new fields adds no
  problem. The publish rewrites `content.json` and the rows from one
  `build_bundle` call (`scripts/bank.py:548-559`), so after it they agree.
- `refresh` copies the five bank tables and empties `content.bundle`
  without touching `content.json` (verified: `scripts/bank_db.py:254-259`,
  `scripts/bank.py:577-599`). Unaffected.
- The committed `apps/mobile/assets/content.json` is pre-bank (`version`
  `2026-09-29.41beb2e`, no `bank_version`, 4,417 cards, no `difficulty`;
  verified with `json.load`). The agent never rewrites it; only `publish`
  does.

**Dev bundles before any publish.** The local API reads `DATABASE_URL`
`…/postgres` (verified: `api/.env.example:4`), the same database
`DRAFT_URL` writes (`Makefile:63-65`). So after `make draft-rebuild` the dev
web client gets `draft-<epoch>` bundles with `difficulty` and `lessons`. The
route accepts `draft-[0-9]+` versions (verified: `content-api.md:88-89`).

**Contracts, edited in place** (final values, no history):
- `001-daily-loop/contracts/content-bundle.md`: the envelope gains
  `lessons`; the Card gains `"difficulty": 3 // 1..5, authored`; a new
  "Lesson" block; the table row "Track bundle" says "that track's lessons
  and cards"; the invariants gain "every card's `(track, level, lesson)` has
  one `lessons` entry and every entry has at least one card".
- `012-web-client/contracts/content-api.md`: the track bundle example gains
  `lessons`; the `check` row (`:104`) adds "and their concatenated lessons".

### Core (spec FR-003; AC-01 to AC-09, AC-14 to AC-24, AC-44, AC-45)

**Types** (`packages/core/src/bundle.ts`):

```ts
export interface Card { /* … */ difficulty?: number }          // 1..5; absent on bundles from before 016
export interface Lesson { track: string; level: Card['level']; lesson: number; title: string; domain: string }
export interface Bundle { version: string; tracks: string[]; lessons?: Lesson[]; cards: Card[] }
```

`difficulty` is optional because cached and committed bundles from before the
publish lack it (AC-45). Mobile casts `content.json` to `Bundle` without
validation (verified by the spec: `apps/mobile/App.tsx:27`), so the extra
fields reach mobile harmlessly.

**`packages/core/src/progress.ts`** (new), all pure:

| Function | Rule | Spec |
| --- | --- | --- |
| `covers(card, goal)` | `intent` absent or includes `goal`, and level at or above the goal's start level. Moved from `session.ts:27-32`; `session.ts` imports it, so the session and the map share one definition. | author decision 1 |
| `belowGoal(level, goal)` | level rank below `START_LEVEL[goal]` | question 2 |
| `outline(bundle, track, goal \| null, met: Set<string>)` | levels in `L1…BR` order; per level, domains ordered by lowest lesson number; per domain, lessons by number. Each lesson: `title`, `cards` (count), `covered`, `met` (covered ∩ met). Each level: `below`, `covered`, `met` = sums over its non-below lessons. `goal = null` (un-added track): counts only. No `lessons` entries for the track: one domain `''`, titles `null` (AC-44). | AC-14–AC-24, AC-44 |
| `answerXp(verdict, difficulty?)` | `fail` → `{ xp: 1, held: false }`; `pass` with `d` → `{ xp: d, held: false }`; `pass` without → `{ xp: 0, held: true }` | AC-01–AC-03, AC-45 |
| `settleXp(current, difficulty?, retired)` | a held right answer: `retired` → `max(current, 1)`; `d` known → `max(current, d)`; else `null` (stays held) | question 1 exception, AC-45 |
| `trackXp(rows: {id, track, xp}[], floor?: { upTo, byTrack })` | sum per track. With a floor: `max(sum of rows with id ≤ upTo, floor)` plus the sum of later rows, so an answer after a restore always adds its full XP (AC-01) | AC-04, AC-06, AC-07, AC-46 |
| `totalXp(byTrack, practice = 0)` | sum of every track's figure as shown, plus `practice`; it needs no floor of its own | AC-08 |
| `dayXp(reviews: {xp}[])` | sum, for Done | AC-10 |

"Met" is a key of `getCardStates()`: a `card_state` row is written on every
daily-session answer and kept when a track is removed (verified:
`packages/store/src/db.ts:274-282,380-386`). Retired cards fall out of `met`
counts because `outline` counts only the bundle's cards (AC-22).

**Tests** (`packages/core/test/progress.test.ts`, `xp-property.test.ts`):
- Fixtures: a hand-written 3-level bundle with a cross-listed card (`also`
  to another track), intents that exclude a goal, and a lesson without
  cards; plus `packages/core/test/fixtures/kubernetes-outline.json`, the
  real kubernetes track body from the rebuilt draft trimmed to `id, track,
  level, lesson, q, intent, difficulty` and `lessons` (a script in
  `packages/core/scripts/`, rerunnable; no content edited).
- SC-002: on the real fixture, for each goal, every lesson and level figure,
  **covered and met**, equals a count made by a second path: SQL on ss-pg over
  `content.question` ⋈ `content.lesson` (storage layer), run once by the task and
  its numbers recorded in tasks.md. The fixture's card states are the cards whose
  question number divides by 3, at every level and intent, so some met cards lie
  outside each goal. The SQL counts met with
  `count(*) FILTER (WHERE q_no % 3 = 0)` under the same covered conditions and
  never reads core's output. Core's own test asserts the recorded numbers, and
  that for Refresh and Polish some met cards are left out.
- AC-07 / SC-001: 10,000 seeded sequences of 1 to 60 operations drawn from
  answer (pass, fail, reveal fail), overrule, undo-before-Next, goal change,
  remove, re-add, publish (raise, lower, retire, add cards), settle, restore
  (rebuild from the log with current difficulties, floor carried) and
  Practice `p`. A reference install model built only from the exported
  functions; after every operation no track figure and no total shown is
  below the one before. Failures print the seed.
- Fixed cases for AC-01 to AC-06, AC-08 (`p` raises the total, no track
  changes), AC-45 (held, then `d`; held, then retired → 1; wrong → 1 at once).

### Store (question 5, question 1, AC-45, AC-46)

**Migration 5** (`packages/store/src/db.ts`, appended to `MIGRATIONS`):

```sql
ALTER TABLE review ADD COLUMN xp INTEGER NOT NULL DEFAULT 0;
ALTER TABLE review ADD COLUMN xp_held INTEGER NOT NULL DEFAULT 0 CHECK (xp_held IN (0, 1));
UPDATE review SET xp = 1 WHERE verdict = 'fail';
UPDATE review SET xp_held = 1 WHERE verdict = 'pass';
```

This is the question 1 replay, seeded: every wrong answer from before 016
counts 1 at once; every right one (overrules included, since an overrule
rewrites the row to `pass`, verified: `db.ts:315`) is held until a bundle with
its difficulty arrives. `xp` is the amount counted so far and never goes down
on a row.

**Writes.**
- `answer()` (`db.ts:248-298`): `AnswerArgs` gains optional `difficulty`;
  the insert writes `answerXp(verdict, difficulty)`. The shared session hook
  passes `card.difficulty` (`packages/app/src/flows/session.ts:274-284`), so
  mobile gets the column filled without a mobile edit.
- `overrule()` (`db.ts:307-319`): gains optional `difficulty`. With `d`:
  `xp = max(xp, d)`. Without: `xp` stays 1 and `xp_held = 1`, settled later
  to `max(1, d)`, so the figure never drops below the 1 already counted
  (AC-45). The overrule is stored on Next, or when the session screen
  closes with it pending (verified: `session.ts:311-323`, 2026-12-24), so an
  Undo before either never reaches the row (AC-03).
- `settleXp(rows: {id, xp}[])`: sets `xp = max(xp, ?)`, `xp_held = 0`.

**Reads.**
- `xpRows()`: `SELECT r.id, c.track, r.xp FROM review r JOIN card_state c ON
  c.card_id = r.card_id`. The track is the card's home track as written at
  answer time (`card_state.track`, `db.ts:276-279`), so a cross-listed card
  counts only there (AC-04), and rows of removed and retired tracks stay
  (AC-06, AC-08).
- `heldXp()`: `{id, cardId, track}` of rows with `xp_held = 1`.
- `xpShown(practice = 0)`: `{ byTrack, total }` from core `trackXp(xpRows(),
  kv.xp_floor)` and `totalXp`. The store sums nothing itself.
- `getReviews()` returns `xp` on each review, for Done's `dayXp`.

**Restore and Keep which** (AC-46). Both reach `replaceAll` (verified:
`packages/store/src/sync.ts:321-322`; Keep which's account side calls
`network.restore`, `packages/app/src/flows/keepWhich.ts:40`). In its
transaction, `replaceAll` reads `xpShown().byTrack` before the deletes, inserts
each review with `answerXp(verdict)` and no difficulty (so passes are held), and
then writes `kv.xp_floor` = `{ upTo: max(review.id), byTrack }`. Review ids are
`AUTOINCREMENT` (verified: `db.ts:23`), so every later answer has a higher id.
The settle step then rebuilds the passes from current difficulties: on the web
both paths re-run the content load after a restore (verified:
`apps/web/src/app/signIn.ts:36`, `screens/KeepWhich.tsx:37`, 2026-12-24).
Progress is rebuilt as today from `replay()` into `card_state`
(`db.ts:646-694`).
**Done's "+N" has no floor.** After either path it is the XP of that day's
answers in the kept log (AC-11), so on that install it can be lower than the N
shown before. A new install has no floor, so it shows the rebuilt figures. `wipeLocal` (account deletion, `db.ts:504-510`)
clears every kv key but `install_id`, floor included: a fresh install.

**Tests** (`packages/store/test/`): migration 5 from versions 3 and 4 with
seeded rows (`migrations.test.ts` asserts `user_version` 5 where it asserts
4 today, verified: `:74,90,102,134,166,195`); answer/overrule/settle; a
restore after a lowered difficulty keeps the floor, the next answer raises the
figure by its full XP, and the total still equals the sum of the tracks; 300
seeded sequences of the AC-07 property over the real SQLite
(`test/nodeSqlite.ts`) including `replaceAll`.

### App layer (`packages/app`)

- `ports.ts`: `Review.xp`; `AnswerArgs.difficulty?`; `StoragePort` gains
  `overrule(…, difficulty?)`, `xpRows`, `heldXp`, `settleXp`, `xpShown`,
  `getCardStates` (already there).
- `flows/xp.ts` (new): `settleHeld({ storage, listed, bundleOf })`. For each
  held row's track: if a 016-shaped bundle of that track is at hand (it has
  `lessons`), the card present gives `settleXp(…, d, false)` and the card absent
  gives `retired = true` (1). A track the manifest no longer lists also settles
  at 1 (no published bundle holds it). No manifest (offline) or a pre-016
  bundle: the row stays held (AC-45).
- `flows/session.ts`: passes `card.difficulty` to `answer` and `overrule`.
- `flows/trackMap.ts` (new): `useTrackMap({ bundle, slug, ports })` wraps
  `useTracks` (`flows/tracks.ts`, unchanged) and returns the `outline`, the
  track's goal or null, its XP, `atCap`, `slotOpen` (the track was not active on
  arrival; fixed for the visit) and `pick(goal)`: `add` while the track is not
  active, `changeGoal` once it is (AC-50). Picking the current goal again does
  nothing (verified: `flows/tracks.ts:34-39`, 2026-12-24).
- `test/fakes.ts`: the fake storage keeps `xp`, `xp_held` and the floor with
  the same core calls, so the kit and flow tests see real rules.

### Web (spec FR-004, FR-005; AC-10–AC-43, AC-47–AC-50)

**Flag** (AC-38). `apps/web/src/app/features.ts`: `TRACK_MAP =
import.meta.env.VITE_TRACK_MAP === '1' || import.meta.env.VITE_KIT === '1'`.
Vite replaces both statically (verified for `VITE_KIT`, 014 plan Claims,
2026-10-30). Off: the two routes are not in `routes` and fall to the
catch-all `*` → `/` (`router.tsx:61`); Done and the verdict render no XP;
Profile renders no "All tracks" row and no XP. On: as below. The gate's `VITE_KIT=1
vite build` turns it on, so the user's gate command works unchanged;
`.env.example` documents `VITE_TRACK_MAP`.

It is one exported constant. A probe build with the repo's Vite 8.3.1 drops a
screen behind it when both variables are unset and keeps it when either is `1`
(verified: scratch project, 2026-12-24). `settleHeld` is behind the flag too, so
a cut build fetches no bundle that 014 would not.

**Content.**
- `loadContent` already returns the manifest, and `boot()` drops it
  (`boot/boot.ts:33-34`). The loaded result and `AppCtx` gain `sizes:
  Record<slug, number> | null`, the manifest's `cards` (null when no manifest
  came). The catalogue's list is `bundle.tracks`, which already holds every
  listed track, or the last known ones offline (verified: `content/load.ts:41`,
  `merge.ts`).
- `AppCtx` gains `trackBundle(slug): Promise<Bundle | 'offline' | 'gone'>`, over
  a `loadTrack` in `content/load.ts` that uses `loadContent`'s URL, headers and
  cache at the current version; a cache hit needs no network (FR-004). 404 →
  `gone`. 410 → `reloadContent()`, then one more try. Anything else → `offline`.
- `merge.ts` concatenates `lessons` as it does `cards`.
- After each content load, App settles held rows from the active tracks' bundle
  before it shows it, then, in the background, from `trackBundle` for each other
  track that still has held rows: the question 1 fetch, once per track per
  version, cached.

**Routes** (`app/router.tsx`, when `TRACK_MAP`):
`{ path: '/tracks', loader: needTracks, element: <TrackCatalogue /> }` and
`{ path: '/tracks/:slug', loader: needTrackSlug, element: <TrackMap /> }`.
`needTrackSlug` = `needTracks`, then `redirect('/tracks')` when the slug is
not in `g().tracks()` (held tracks excluded; AC-23, AC-40).

**Scroll.** `TrackCatalogue` and `TrackMap` each call `window.scrollTo(0, 0)` in
a mount-only layout effect. The app has no scroll handling, so a page otherwise
opens at the scroll of the one before it, and a map opened from a low row would
open part-way down. Nothing else changes: `Layout`, Session, Done and every other
screen scroll as today. React Router's `<ScrollRestoration>` is not used: it acts
on every route, and it saves positions in `sessionStorage` by history key and
restores them on reload, so `/` could reopen part-way down a card, and kit states,
which all have the key `default`, could pass scroll to each other (verified:
installed 7.18.4 source, `useScrollRestoration`, `createMemoryHistory`,
2026-12-24; not reproduced in a browser).

**Screens.** Layout, states and words are in "Screens"; this is the wiring.
- `TrackCatalogue`: `Row`s in a `RowGroup` over `bundle.tracks`, `sizes`,
  `xpShown()` and the active tracks (AC-27, AC-42).
- `TrackMap` draws from the merged bundle when it holds the track's cards, else
  from the bundle the page itself fetched, which it keeps for the visit, so an
  add shows its figures without waiting for `reloadContent()`. With neither: an
  active track is `cards on their way`, any other is `loading` or `offline`. It
  fetches only for a track that is not active, and retries on
  `network.onReachable`. `gone` → `/tracks`.
- `TrackMap`, a pick: `pick(goal)`, then, after the add only, `reloadContent()`
  (AC-30).
- `TrackMap`, two anchors: the levels region carries `data-anchor="outline"` and
  the last lesson row `data-anchor="outline-end"` (`LevelSection` puts it there
  when told it is the last). The reviewer leaves input-driven shifts out of CLS
  but fails any anchor whose top or left moves over 1 px (verified:
  `review/run.mjs:39,62,237`, 2026-12-24). The first anchor proves nothing above
  the outline moved; the second catches a row inside it that grew or shrank
  (AC-36 across the add).
- `Profile`: the new Row, and the Tracks sub over the active tracks in
  `bundle.tracks`; today it does not filter retired ones (verified:
  `screens/Profile.tsx:59`, 2026-12-24).
- `TrackMap`, the track's own Progress: the sum of `outline`'s levels that are not
  below the goal (AC-14).
- `Session`: passes `answerXp(verdict, difficulty)` through `Reveal` to `Verdict`
  as `earned`, or nothing when the answer is held, has no stored review, or the
  flag is off (AC-47 to AC-49).
- `Done`: `done.xp` with `dayXp(getReviews(localDay))`, no line at 0. The
  session's own `localDay` is the learner day (AC-12, 014's 04:00 rule).
- Figures use `n.toLocaleString('en')` at the call. A domain's name is its slug
  spaced and capitalised, as `trackName`'s fallback does (`app/copy.ts:12-18`).

**Copy** (`docs/design/copy/en.json`): the table in "Screens", "Copy".

**states.md** (FR-005): new `## TrackCatalogue` and `## TrackMap` with exactly
the state names of S1 and S2. The Session rows that show a verdict gain
`card.earned`. Done's `first day`, `streak extended` and
`already done` rows gain `done.xp`; Profile gains `XP · removed track`, and its
other rows gain the All tracks row. The layout-groups line (`states.md:10-13`)
lists the two new screens under lists.

**Kit.** `kit/screens/TrackCatalogue.states.tsx` and
`kit/screens/TrackMap.states.tsx` (group `list`), with an add-track transition
on `un-added · goal choice`; `kit/entries/` for `LessonRow`, `LevelSection` and
`ProgressLine` in every state, added to `catalogue.test.ts`'s `FR_020` table. The
`Verdict` entry gains `earned` states.
`kit/screens/harness.tsx` supplies `sizes` and `trackBundle`. The fixture is
`fixtures/trackmap.json`, the trimmed real kubernetes body from the core fixture
script, plus a pre-016 copy without `lessons` and `difficulty` for `no outline`.

## Screens

What each 016 surface shows and does. Colours, type roles, spaces and sizes are
`docs/design/tokens.json` names; copy keys are listed under "Copy" below. Claims
marked *measured* come from a throwaway mockup on the web client's own
stylesheets, headless Chrome, 2026-12-24, at 320, 360, 768 and 1280 wide. Its
card counts were invented.

### Shared rules

- **Column.** Every 016 screen sits in the card column (`column-card`, 680 px)
  with `gutter-phone`, under the shared header, like Profile and Tracks.
  - 360: 320 px of content. 768 and 1280: the 680 px column, centred
    (*measured*, no horizontal overflow at any of the four widths).
  - The only change at 900 px is the existing one: `t-title` takes the web size.
  - There is no sidebar, drawer or aside. That is the 019 workspace.
- **No new token.** 016 needs no addition to `tokens.json`. The three lengths
  in the second-edition mockups belong to 019.
- **New components: three.** Everything else is an existing kit part.

  | Component | Why an existing part does not do |
  | --- | --- |
  | `LessonRow` | `Row` is a button or a settings line with `t-row-title`; a lesson row must not read as tappable (AC-17) and has a fixed figure slot |
  | `LevelSection` | no kit part groups a heading, a figure and a panel with subheadings |
  | `ProgressLine` | second edition #42; `ProgressSegments` draws one segment per card and cannot show 23 of 118 |

  The catalogue uses `Row` in a `RowGroup`, and XP is text in an existing type
  role, so `CatalogueRow` and `XpFigure` are not needed.
- **Highlighter.** Only `ProgressLine` uses it on the new pages. XP is plain
  ink, so the seal on Done stays the one highlighted thing there.
- **Appearance.** Dark and Light use the same layout and the same tokens. Text
  pairs used: `ink`, `ink-2` and `ink-3` on `canvas` and `surface`, all at least
  5.77:1, and `ink-3` on `sunken` in `GoalChoice`, at least 5.14:1 (verified:
  `docs/design/contrast.md`, 2026-12-24). Meaning is never
  carried by colour alone: every line has its figure in words, and a level below
  the goal says so.
- **Motion.** The new parts add none. No count-up, no line that grows, no fade.
  `CapMessage` and `GoalChoice` keep their own tokens (`refuse-msg`, `select`)
  and their reduced-motion twins, so reduced motion changes nothing else.
- **Numbers.** XP and card counts take a thousands separator (`1,907`). A count
  of 1 uses the singular key. No percentage appears anywhere (#42).
- **Unknown difficulty.** Figures show what has been counted so far, with no
  "about" and no pending mark. When a held answer settles, the next render shows
  the higher figure, without motion.

### S1. Track catalogue, `/tracks`

From the top:
1. Back, to `/profile`.
2. `h1` `catalogue.title`.
3. One `RowGroup`, one `Row` per track in manifest order. The order does not
   change when a track is added, so a row stays where the learner last saw it.
   - Title: the track's name.
   - Sub: `catalogue.line`, "402 cards · 1,907 XP". A two-part pair, which
     `no-ai-look.md` rule 1 allows.
   - Value, on the right: the goal, only when the track is active.
   - Chevron. The whole row opens `/tracks/:slug`.

| State | Shows | Can |
| --- | --- | --- |
| `two active` | every track; the goal on the two active rows; "0 XP" on a track never answered (AC-27) | open any track |
| `removed track with XP` | that track with its XP and no goal (AC-06) | open it |
| `offline` | `catalogue.offline` as a plain `Notice` under the heading; subs show XP only (AC-42) | open any track |

- **Loading:** none. The list comes from boot, before the router renders.
- **Empty:** cannot happen. The guard needs an active track that the list holds.
- The notice is there from the first paint. It does not appear or leave while
  the page is open, so nothing below it moves.
- Rows are 67 px high at every width, with every sample name on one line
  (*measured*).

### S2. Track map, `/tracks/:slug`

From the top:
1. Back, to `/tracks`.
2. `h1`: the track's name. Under it, one `t-body` `ink-2` line: "Refresh ·
   1,907 XP" for an active track, "88 XP" for one that is not.
3. The track's own Progress: `map.levelFigure` for the whole track ("94 of 371
   met") with a `ProgressLine` (AC-14). On an un-added track the slot keeps its
   height and stays empty.
4. The goal slot, only when the track was not active on arrival.
5. The levels, in the order `L1`, `L2`, `L3`, `L4`, `BR`. A level with no listed
   lesson is not rendered.

**A level** (`LevelSection`):
- The head: the code in `t-label`, the name in `h2` `t-heading`, and on the
  right "23 of 49 met" in `t-code`.
- Under it a full-width `ProgressLine`.
- Then one panel. Each domain is an `h3` `t-label`; its lessons are a `ul`.
- The head has a fixed minimum height (`space-7`) and the line's slot is always
  there (`space-2`), drawn or not.

**A lesson** (`LessonRow`): an `li` with the title in `t-option` and the figure
in `t-code`, "7 / 12".
- The figure slot is `space-10` wide and right-aligned in every state. "12
  cards" fits it at 360 and 1280 (*measured*), and because the width is fixed, a
  title never re-wraps when the figure changes.
- Titles wrap and are never cut. The longest title found in the bank's history,
  50 characters, takes up to three lines at 360.
- No role, handler, chevron, hover or pressed look (AC-17).
- Screen readers get "7 of 12 met" (`map.levelFigure`) in place of "7 / 12".
- There is no line per lesson. Thirty of them would bury the level's own.

**`ProgressLine`**: a `surface` track with a `hairline` edge and the highlighter
fill, `radius-highlighter-mark`.
- `aria-hidden`: the words beside it already say it.
- The width rounds down, and reaches the end only when every covered card is
  met. One met card always shows a mark (`space-2` at least).

| State | Shows | Can |
| --- | --- | --- |
| `active · Refresh` | `L1` in `ink-3` with `map.belowGoal` where its figure would be, no line, and card counts on its rows (AC-18); the rest with figures and lines | scroll, Back |
| `active · Learn` | every level with figures; a lesson the goal covers no card of shows its card count (AC-19) | the same |
| `active · nothing met` | "0 / 12" and empty lines; no message | the same |
| `active · cards on their way` | name, goal and XP; `content.pending` where the levels go | wait; it fills in when the bundle arrives |
| `un-added · goal choice` | XP; the goal slot; levels with card counts and no figures (AC-29) | pick a goal |
| `just added` | the goal slot with the picked goal checked, and `map.added`; levels with figures (AC-30) | pick another goal (AC-50) |
| `un-added · cap` | `CapMessage` with `tracks.cap`, then a quiet button `map.changeTracks` to `/profile/tracks`; the outline (AC-31) | open Tracks |
| `un-added · loading` | name, XP and the goal slot at once; `content.loading` ("Getting SQL ready") where the levels go | pick a goal without waiting |
| `un-added · offline` | the same top; a plain `Notice`, `map.offline` and `map.offlineSub`, with `action.retry` (AC-43) | retry, pick a goal |
| `no outline` | rows read `map.lessonNo` ("L2, lesson 7"); no domain heading (AC-44) | as active |

**The goal slot** (AC-29, AC-30):
- `map.addTitle`, the existing `GoalChoice`, and a caption, `tracks.note`. The
  caption is `role="status"` from the first render, so its change is announced,
  and always keeps the height of two lines.
- Picking a goal adds the track at once. The slot **stays for the rest of the
  visit**, also when this was the third track: the goal checked, the title now
  `map.goalTitle`, the caption now `map.added`.
- Why it stays: removing it would pull the whole outline up. With it in place,
  no lesson row moved when the figures appeared, at 360, 768 and 1280
  (*measured*, 0 px). At 320 a one-line caption wrapped and moved rows 20 px,
  hence the two lines (not re-measured).
- While the slot stays, picking another goal changes the goal, so a wrong tap
  costs one tap (AC-50). The figures follow; the caption does not change.
- On the next visit, while the track is still active, the slot is gone, and the
  goal is changed on the Tracks screen.
- It sits above the outline, so adding never needs a scroll.

**Loading and errors:**
- The levels region is at least one viewport high until it fills. The page
  scrollbar is then there from the start, and the column does not jump sideways.
- `map.offline` also covers a failed request while online, so it does not say
  "you're offline". It retries by itself when the network comes back.
- If the server says the track is gone, the page goes to `/tracks`, as for an
  unknown slug (AC-23).
- An active track offline renders from the cache and shows no notice (AC-41).

### S3. Profile

Inside the existing group, in this order:
- **All tracks** (new `Row`): title `catalogue.title`, sub `profile.xpTotal`
  ("2,846 XP in total"), chevron, opens `/tracks`.
- **Tracks** (as today): each active track in the sub becomes
  `profile.trackLine`, "Kubernetes · Refresh (1,907 XP)", joined by commas. The
  XP is in brackets because a third dotted part would break `no-ai-look.md`
  rule 1.
- With three long track names the Tracks row is 106 px at 360 and 86 px from
  768 (*measured*). The streak block above the group does not move.

| State | Shows |
| --- | --- |
| existing states | the All tracks row; XP in the Tracks row |
| `XP · removed track` | a total larger than the active tracks' sum (AC-06, AC-26) |
| `new learner` | "0 XP in total" |

A retired active track is left out of the Tracks sub; its XP stays in the total.

### S4. Done

In the result block, between the summary and the next opening time: `done.xp`,
"+38 XP today", in `t-code` `ink`.
- No highlighter, no motion, on the first view or a later one (AC-11).
- After a missed day the line reads the same. Nothing says XP was lost, because
  none was.
- NothingDue has no line (AC-13).
- **Nothing counted yet** (every answer right, on a bundle without difficulty):
  the figure would be 0, which is never true of a finished day. The line is left
  out until something is counted (AC-10). With only some answers held, it
  shows the counted part, and more once they settle (AC-11).

### S5. XP on the verdict (#33)

The verdict line gains the XP this answer earned, last on the right, after
"Answer B": `card.earned`, "+3 XP", `t-code` in `ink`. It is an optional
`earned` prop on `Verdict`, and the 016 flag turns it off with the rest.

| Verdict | Shows |
| --- | --- |
| Right, difficulty known | "+{d} XP" |
| Not quite; Coming back sooner | "+1 XP", in ink, never in pen |
| Counted as right, before Next | "+{d} XP"; Undo brings back "+1 XP" (AC-03) |
| Right or Counted as right, difficulty unknown | nothing |

- No motion of its own and no separate announcement: it is read with the
  verdict, inside the region that already takes focus.
- The line may wrap. At 360 "Counted as right" and "Coming back sooner" push the
  figure to a second line; "Right" and "Not quite" fit with "Answer B"
  (*measured*). From 768 everything is on one line.
- The fixed Check and Next bar does not move, and the loop gains no tap.

### Copy

New keys for `docs/design/copy/en.json`.

| Key | Words |
| --- | --- |
| `catalogue.title` | All tracks |
| `catalogue.line` | {cards} · {xp} |
| `catalogue.offline` | Card counts need a connection. |
| `cards.count` / `cards.countOne` | {n} cards / 1 card |
| `xp.amount` | {n} XP |
| `profile.xpTotal` | {n} XP in total |
| `profile.trackLine` | {track} · {goal} ({n} XP) |
| `done.xp` | +{n} XP today |
| `map.levelFigure` | {met} of {covered} met |
| `map.figure` | {met} / {covered} |
| `map.belowGoal` | Below your goal |
| `map.lessonNo` | {level}, lesson {n} |
| `map.addTitle` | Pick a goal to add this track |
| `map.goalTitle` | Your goal |
| `map.added` | Added. Its cards can come up from tomorrow. |
| `map.changeTracks` | Change your tracks |
| `map.offline` | We couldn't load this track's lessons |
| `map.offlineSub` | They need a connection the first time you open them. |
| `level.L1` … `level.BR` | Foundations, Practitioner, Professional, Expert, Bar-raiser |
| `card.earned` | +{n} XP |

Reused: `goal.*`, `tracks.cap`, `tracks.note`, `content.loading`,
`content.pending`, `action.back`, `action.retry`.

## Flows

Tap counts are for a phone, from `/`.

| Path | Taps | Change from today |
| --- | --- | --- |
| Start the session | 0; `/` opens on the card | none |
| Answer an options card | 3: pick, Check, Next | none |
| Finish | 0 more; the last Next opens Done | none |
| Check the streak | 0 on Done, 1 from a card (avatar) | none |
| See today's XP | 0, on Done | new |
| See total XP | 1 (avatar) | new |
| Open a track's map | 3: avatar, All tracks, the track | new |
| Add a track from its map | 4: the three above, then a goal | 4 through Tracks today |

1. **Daily loop.** Card, verdict, Next, Done. 016 adds no screen, tap or wait to
   it, and no link from it to the new pages.
2. **Browse.** Profile, All tracks, a track, Back, Back, Profile. Each Back goes
   one level up, also after a direct link. Both pages open at
   their top, so Back does not return the catalogue to where it was scrolled
   ("Design", Web, "Scroll"). With 12 rows of 67 px that is about one screen.
3. **Add a track.** Open it, pick a goal. The figures appear in place, any
   earlier met cards and XP included (AC-32). Another pick changes the goal
   (AC-50). Today's session does not change.
   The learner stays on the page.
4. **At the cap.** The message names the limit, Change your tracks opens Tracks,
   the learner removes one, then returns through All tracks.
5. **Add while offline.** The goal is saved and the page shows `cards on their
   way` (or the outline, if cached). The bundle is fetched by the existing retry
   when the network returns.
6. **Back after a missed day.** `/` opens on the card as today. Done shows the
   restarted streak and the same XP line. No 016 page mentions the missed day.
7. **First open after 016 ships.** Old wrong answers count at once; old right
   answers count as their bundles arrive (question 1). XP may be low on the first
   render and higher on the next. It never goes down.
8. **Cut, or flag off.** `/tracks` and `/tracks/:slug` go to `/`. Done, Profile
   and the verdict are as 014 left them (AC-38).

**Keyboard.**
- Tab order follows the page: Back, then the goal slot or its cap button, then
  Retry if shown. In the catalogue: Back, then each row. Lesson rows take no
  focus.
- Enter or Space opens a catalogue row or picks a goal. Focus stays on the picked
  goal, since the slot stays.
- There are no new shortcuts, and the session's keys do not change. The focus
  ring is the shared one.
- Headings run `h1` track, `h2` level, `h3` domain, so a screen reader can jump
  by level.

## Verification

Every AC and SC, and the test or check that proves it. "core", "store",
"app", "web" are `pnpm --filter <pkg> test`.

| ID | Proof |
| --- | --- |
| AC-01 | core `progress.test.ts` answerXp pass = d; store test: answer writes `xp = d` and `xpShown` rises by d for the home track and the total |
| AC-02 | core: fail → 1, reveal "I didn't" (`selfGraded`, fail) → 1; store test the same |
| AC-03 | app `session.test.ts`: overrule then Next stores `xp = d`; overrule then Undo then Next leaves 1 (`fakes` records no overrule) |
| AC-04 | core fixture with a card whose `also` names another track: only `card.track`'s XP moves; store test via `card_state.track` |
| AC-05 | core and store: answer at d=4, publish lowers to 2 and retires another card, settle: figures unchanged; a new answer adds 2 |
| AC-06 | store: remove, then `xpShown` total and that track unchanged; re-add continues; web `trackCatalogue.test.tsx` shows the removed track's XP |
| AC-07 | core `xp-property.test.ts`, 10,000 seeded sequences; store property test 300 sequences on SQLite |
| AC-08 | core `totalXp`: sum of all tracks incl. removed and retired, also after a restore with a floor; with `p` the total rises by p, tracks unchanged |
| AC-09 | `pnpm --filter core test` holds every rule; the search under this table exits 1 |
| AC-10 | web `done.test.tsx`: fixture day with known difficulties and verdicts shows `+N XP today`; nothing counted yet → no line |
| AC-11 | web `done.test.tsx`: second render on the same day, same N, no seal class; after a held answer settles, the higher N; store test: after `replaceAll`, `dayXp` equals the kept log's rows for that day |
| AC-12 | web `done.test.tsx`: answers at 00:30 local counted for the previous learner day (014 fixture clock) |
| AC-13 | web `done.test.tsx`: NothingDue has no `done-xp` |
| AC-14 | web `trackMap.test.tsx`: name, goal, XP; levels in order; domains; rows by number with title and figure. core and web: the track's Progress = the sum of its level figures that are not below the goal, for each goal |
| AC-15 | core `outline` test: level = sum of rows; web asserts one level's text |
| AC-16 | app `trackMap.test.ts`: first answer → met +1 on row and level; a later fail on it → unchanged |
| AC-17 | web: click and Enter on a row do not navigate; `getAllByRole('link'/'button')` excludes rows |
| AC-18 | core and web: Refresh shows L1 marked, counts only, excluded from totals |
| AC-19 | core: intent-excluded cards out of covered; a row with 0 covered shows `cards.count` |
| AC-20 | app: goal change → covered set follows; XP unchanged |
| AC-21 | core: bundle v2 with added cards → covered up, met and XP unchanged |
| AC-22 | core: v2 without a met card → met −1 and covered −1; store XP unchanged |
| AC-23 | web `router.test.tsx`: `/tracks/nope` and a held slug → `/tracks` |
| AC-24 | Python `test_bundle.py` (no entry without a card) and core (`outline` never lists a lesson with 0 cards) |
| AC-25 | web `profile.test.tsx`: `profile-all-tracks` is the sibling right before `profile-tracks` in one group; text "All tracks" on row and catalogue heading |
| AC-26 | web `profile.test.tsx`: total and per-active-track XP; a retired active track is left out of the sub |
| AC-27 | web `trackCatalogue.test.tsx`: 12-track fixture manifest, every track, size from `cards`, XP, goal when active, link to `/tracks/:slug` |
| AC-28 | reviewer `report.md`: `/`'s Session and Done states within SC-006/SC-007; web `today.test.tsx`: no `screen-track-*` testid on `/` |
| AC-29 | web `trackMap.test.tsx`: un-added, 2 active → outline, counts, XP, goal choice |
| AC-30 | web: pick Learn → one `track_add` in fake storage events, figures appear, today's session ids unchanged; focus stays on the picked goal; the caption is the same `role="status"` element before and after, reading `map.added`; the slot stays when this was the third track |
| AC-31 | web: 3 active → `tracks.cap` with n and max, no goal choice |
| AC-32 | web: re-add a removed track → earlier met cards and XP show |
| AC-33 | `pnpm --filter web lint` (raw-value check included) |
| AC-34 | `apps/web/test/app/copy.test.ts` |
| AC-35 | `apps/web/test/kit/catalogue.test.ts` (FR_020 additions; states.md sections ↔ kit screens) |
| AC-36 | `pnpm --filter web review --base http://localhost:4173 --out specs/1-mvp/016-track-map/review/<date>` on `VITE_KIT=1 vite build` + `vite preview`: CLS ≤ 0.01 per state; `outline` and `outline-end` anchors within 1 px across the add; siblings within 1 px in group `list`; the Session states, with `earned`, pass again. It measures 360 and 1280; QA checks 768 by hand |
| AC-37 | owner: "pass" in `specs/1-mvp/016-track-map/review/<date>/report.md` dated ≤ 2026-12-13 |
| AC-38 | web `cut.test.tsx` with `TRACK_MAP` false: `/tracks` → `/`, no `done-xp`, no `profile-all-tracks`, no XP text there or on the verdict, no bundle fetched for a non-active track; plus `pnpm --filter web build` (flag unset) output has no `screen-track-catalogue` string |
| AC-39 | `git diff --stat <016 base>..HEAD -- apps/mobile/src` is empty; `pnpm --filter mobile test` and `pnpm --filter mobile exec tsc --noEmit` green |
| AC-40 | web `router.test.tsx`: no active track → `/onboarding` for both routes |
| AC-41 | web: active track page renders with network fake offline, from the merged bundle and store |
| AC-42 | web: manifest null → last known slugs, XP, no counts, `catalogue.offline` |
| AC-43 | web: un-added, offline, no cache → `map.offline` Notice; Retry and `onReachable` load it |
| AC-44 | core and web: bundle without `lessons` → level + `map.lessonNo`, one unnamed domain |
| AC-45 | core: held then d; held then retired → 1; app `xp.test.ts`: pre-016 bundle keeps rows held; fail → 1 at once |
| AC-46 | store: `replaceAll` → Progress equals `replay()`; fresh install figures = rebuilt; install with figures shown → no figure below the last shown, and the next answer adds its full XP |
| AC-47 | web `session.test.tsx`: right → `+d XP`, wrong → `+1 XP`, on the verdict line |
| AC-48 | web `session.test.tsx`: overrule → `+d XP`; Undo → `+1 XP` |
| AC-49 | web `session.test.tsx`: right and overruled with unknown difficulty → no XP |
| AC-50 | app `trackMap.test.ts` and web `trackMap.test.tsx`: a second pick logs one `goal_change` and no second `track_add`; figures follow the new goal; XP and today's session ids unchanged; no slot on the next visit while the track is active |
| SC-001 | AC-07's core test count asserted ≥ 10,000 |
| SC-002 | core test on the real kubernetes fixture for Learn, Refresh, Polish vs the SQL counts recorded in tasks.md, covered and met; the track figure against the SQL total over its levels not below the goal |
| SC-003 | lint and copy test findings on the 016 files = 0 |
| SC-004 | reviewer report: every new state CLS ≤ 0.01; `list` group within 1 px |
| SC-005 | owner "pass" in a report dated ≤ 2026-12-13 |
| FR-004, cache | web `load.test.ts`: `loadTrack` fetches a track once and stores it under `loadContent`'s URL; a second call, and a call offline, make no request; after a new `bank_version` it fetches again |
| FR-004, sessions | web `trackMap.test.tsx`: opening an un-added track's page leaves the app's `bundle` and today's session ids unchanged. core `session.test.ts`: with a non-active track's cards in the bundle, new and due, `buildSession` picks none of them |
| Scroll | web e2e `track-map.spec.ts`, 360 × 640: scroll the catalogue to its end, open the last track → `scrollY` is 0; the same from a scrolled Profile to the catalogue; from a scrolled track, the page's Back and the browser's Back each open the catalogue at 0. `grep -rnE 'scrollTo\(' apps/web/src` lists those two screens only, and `ScrollRestoration` appears nowhere there |

The AC-09 search, in a block because a `|` inside a table cell has to be escaped,
and a copied `\|` matches a literal pipe, so the search would pass on anything:

```sh
grep -rnE '(^|[^A-Za-z])[Xx][Pp]|[a-z]X[Pp]' --include='*.go' --include='*.sql' api/
```

It exits 1 today, and finds a planted `trackXP` (both verified 2026-12-24). It
catches `trackXP`, `trackXp`, `track_xp`, `XP_TOTAL` and `xp`, and skips `EXPO`,
`expo` and `export`.

## Ownership (sketch for tasks.md)

Order, each lane after the one before unless noted:

1. **Bundle and contracts**: `scripts/bank_bundle.py`, `scripts/bank.py`
   (`bundle_problems`), `scripts/tests/test_bundle.py`, the two contracts; then `make draft-rebuild` and `check --draft`.
2. **Core and tests**: `packages/core/src/{bundle,session,progress,index}.ts`,
   `packages/core/test/**`, `packages/core/scripts/outline-fixture.ts`.
3. **Store and app**: `packages/store/src/db.ts`, `packages/store/test/**`,
   `packages/app/src/{ports.ts,index.ts,flows/{session,xp,trackMap}.ts}`,
   `packages/app/test/**`.
4. **Web screens**: `apps/web/src/{app/{features,router,App,context}.ts*,
   boot/**,content/**,screens/{TrackCatalogue,TrackMap,Profile,Done}.tsx,
   components/**}` with their css, `apps/web/test/**` (not kit),
   `apps/web/e2e/track-map.spec.ts`.
5. **Copy, states, kit**: `docs/design/copy/en.json`,
   `docs/design/states.md`, `apps/web/src/kit/**`,
   `apps/web/test/kit/catalogue.test.ts`, `apps/web/.env.example`.
6. **XP on the verdict, and the track's own Progress**, a card each, built last:
   `screens/{Session,TrackMap}.tsx`, `components/{Reveal,Verdict}.tsx` with
   `verdict.css`, their tests, and their copy, `states.md` rows and kit states.
   The first changes the never-cut Session screen, so its states go through the
   gate again.
7. **Gate run**: `review/.gitignore` for `*/shots/` as 014 has, lint, copy test,
   catalogue test, `review` on the kit
   build, core/store/app/web/mobile suites, Python tests, AC walk.

## Project Structure

The lanes above list every source file. `specs/1-mvp/016-track-map/` gains
`tasks.md` and `review/{.gitignore,<date>/report.md}`.

## Owner-only steps

1. **Publish carrying the bundle change, before the 016 deploy.** After lane
   1 is on `main`, the owner runs `bank.py publish <id>` from a clean `main`
   with `BANK_PUBLISH_URL` (`scripts/bank.py:488-503`). It writes the
   production `content.bundle` rows and commits `content.json` with
   `difficulty` and `lessons`. Agents never run it. Until it runs, a deployed
   016 would hold every right answer (AC-45) and show no titles (AC-44).
2. **Reviewer pass by 2026-12-13.** The owner reads
   `specs/1-mvp/016-track-map/review/<date>/report.md` and its shots, and
   writes "pass" in it (AC-37). Without it, the launch build is made without
   `VITE_TRACK_MAP=1` (AC-38).
3. **Launch build with the flag.** After the pass, the build the owner
   deploys sets `VITE_TRACK_MAP=1`.
4. **Record the ship date.** On the day 016 reaches learners, the owner adds
   the date to this file under "Ship record" below, for the 005 report. The
   005 code has no hook for such dates (verified: a search of
   `api/internal/metrics/*.go` for a switch or ship date finds none; 014's
   learner-day switch is likewise recorded only in prose,
   `specs/1-mvp/014-redesign/spec.md:472-475`).
5. **The spec's "Conflicts" items 1 to 12** (CONTEXT.md, ADRs, stage.md),
   which this build does not edit.

### Ship record

- 016 shipped to learners: (owner fills in)

## Conflicts found

Beyond spec.md "Conflicts with earlier docs and code":

1. **The 014 gate command must turn 016 on.** It does, through `VITE_KIT`
   (Design, Flag); no spec edit.
2. **`apps/web/src/kit/screens/fixtures.ts` `BANK`** lists 12 tracks by hand
   (`:47-50`); the catalogue states use a fixture manifest instead, so `BANK`
   is unchanged.
3. **The gate date, 2026-12-13, has passed.** AC-37, SC-005 and "Owner-only
   steps" 2 keep the approved spec's date until the owner replaces it. Read
   literally, AC-38 already cuts 016 from the launch build.
4. **`docs/design/no-ai-look.md`, last line, says "`pts` never `xp`".** ADR-0023
   and CONTEXT.md chose XP. The owner decides; until the line changes, every 016
   screen review fails on it.

## Decisions needing an ADR

None. Checked against the ADR bar:
- Per-answer XP stored on the install with a floor: the owner's answer to
  question 5, recorded in the spec; reversible (a migration can drop the
  columns).
- The outline inside track bundles: the owner's answer to question 4.
- The build flag: reversible, required by AC-38.

## Claims

Claims tagged inline with their source are not repeated here.

| Claim | Status |
| --- | --- |
| `check` against the bank already fails twice before any publish, independent of 016 | Verified: run against `bank_empty`, 2 problems (cards 0 vs 4417; no bundle rows), 2026-11-07 |
| Draft bundle rows lack `difficulty` today | Verified: `body::jsonb->'cards'->0 ? 'difficulty'` is false for all 12 rows on ss-pg, 2026-11-07 |
| The local API serves the draft's bundle rows | Verified: `api/.env.example:4` (`DATABASE_URL …/postgres`) and `Makefile:63-65` (`DRAFT_URL …/postgres`), 2026-11-07 |
| The code this plan cites has not changed since 2026-11-07 | Verified: `git log --since=2026-11-07` over `apps/web`, `packages`, `api`, `scripts/bank*.py` and `docs/design` lists one commit, `bdce590`, which touches only the web favicon there, 2026-12-24 |
| `card_state.track` is the card's home track | Verified: written from `a.track` = `card.track` at answer (`db.ts:276-279`, `session.ts:276`) and from the export's `track` at restore (`db.ts:652,674`), 2026-11-07 |
| Migration tests pin `user_version` 4 | Verified: `packages/store/test/migrations.test.ts:74,90,102,134,166,195`, 2026-11-07 |
| The kit picks up new screens and groups without reviewer changes | Verified: `kit/route.tsx:20-37` globs `screens/*.states.tsx` and emits `group`; `review/run.mjs:255-261` checks every group it finds, 2026-11-07 |
| The catalogue test ties kit screens to `states.md` sections | Verified: `apps/web/test/kit/catalogue.test.ts:112-120`, 2026-11-07 |
| Domain slugs read acceptably when spaced and capitalised | Assumed; cost if wrong: `domainName.*` copy keys for the bad ones, found in the kit review |
| An un-added track's bundle loads fast enough that the loading state is brief | Assumed from 425–935 KB bodies served gzip; cost if wrong: the loading state is measured by the reviewer anyway |
| The browser's Back also opens the catalogue at its top, though browsers restore scroll on Back themselves | Assumed; the e2e scroll check decides. Cost if wrong: `history.scrollRestoration = 'manual'` while the two pages are mounted |
| A pre-016 bundle is cached on some install when 016 ships | Assumed possible (offline install across the publish); AC-45 covers it |

## Complexity Tracking

| Item | Why it is needed | Simpler alternative rejected because |
| --- | --- | --- |
| `xp_held` column besides `xp` | A held right answer and an overrule waiting for its difficulty must be told apart from a settled row, without lowering what was counted | Recomputing XP from current difficulties on every read lowers figures after a publish (question 5) |
| `kv.xp_floor` with `upTo` | AC-46: restore and Keep which on an install that showed XP. A bare floor would hide every new answer's XP until the rebuilt sum passed it | Keeping old review rows after restore would break the "replace" semantics of `replaceAll` |
| Build flag `VITE_TRACK_MAP` | AC-38: the launch build without a pass ships 014 unchanged | Reverting 016 commits at the deadline is error-prone and loses the kit and review work |
