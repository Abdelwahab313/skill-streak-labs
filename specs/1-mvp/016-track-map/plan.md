# Implementation Plan: Track map and XP on the web

**Branch**: `main` (no feature branches) | **Date**: 2026-11-07 | **Spec**: [spec.md](./spec.md)

**Status**: Draft for owner approval. tasks.md follows only after approval.

**Input**: `specs/1-mvp/016-track-map/spec.md` (approved 2026-11-07); the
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
settling a held answer, track XP, the total with a Practice term, and the
"never below the last shown" floor. A seeded property test runs 10,000
random sequences.

The store gains migration 5: two columns on `review` (`xp`, `xp_held`). An
answer's XP is written once, when it is first counted, and never lowered. A
right answer whose difficulty is not known yet is held (`xp_held = 1`) and
settled later from a bundle that carries difficulty. Every review from
before 016 enters migration 5 as held or as 1, so the replay of question 1 is
the same settle step and needs no separate code path. `replaceAll` writes a
floor (`kv.xp_floor`) before it replaces the log, so restore and Keep which
never show a lower figure on an install that already showed one.

The web gains `/tracks` (the track catalogue, "All tracks") and
`/tracks/:slug` (the Track map), both behind `needTracks`; an "All tracks"
row directly above Tracks on Profile, with the total; per-track XP in the
Tracks row; "+N XP today" on Done. Everything 016 adds to the web sits behind
one build flag, so a launch build without the owner's pass ships 014 as it
is (AC-38). The API changes in no file.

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
screens, 3 changed screens, about 4 new components, 2 new kit screen files
and about 4 kit entries, about 20 copy keys.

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
- **`track` is a fifth field, beyond the four FR-002 names.** The full
  bundle (`content.json`) covers every track, and the web merges several
  track bundles into one, so an entry must name its track. It also keeps the
  contract's concatenation invariant one rule for both arrays (verified:
  `contracts/content-bundle.md:30-32`). **Spec edit**: FR-002 and the "Lesson
  outline entry" key entity gain "track" when the bundle task lands.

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
| `trackXp(rows: {track, xp}[])` | sum per track | AC-04, AC-06 |
| `totalXp(byTrack, practice = 0)` | sum of every track plus `practice` | AC-08 |
| `dayXp(reviews: {xp}[])` | sum, for Done | AC-10 |
| `atLeast(figures, floor)` | per track and for the total, `max(figure, floor)` | AC-07, AC-46 |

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
- SC-002: on the real fixture, for each goal, every lesson and level figure
  equals a count made by a second path: SQL on ss-pg over `content.question`
  ⋈ `content.lesson` (storage layer), run once by the task and its numbers
  recorded in tasks.md. Core's own test asserts the numbers recorded.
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
  to `max(1, d)`. The overrule is stored only on Next (verified:
  `session.ts:305-323`), so Undo before Next never reaches the row (AC-03).
- `settleXp(rows: {id, xp}[])`: sets `xp = max(xp, ?)`, `xp_held = 0`.

**Reads.**
- `xpRows()`: `SELECT c.track, r.xp FROM review r JOIN card_state c ON
  c.card_id = r.card_id`. The track is the card's home track as written at
  answer time (`card_state.track`, `db.ts:276-279`), so a cross-listed card
  counts only there (AC-04), and rows of removed and retired tracks stay
  (AC-06, AC-08).
- `heldXp()`: `{id, cardId, track}` of rows with `xp_held = 1`.
- `xpShown(practice = 0)`: core `trackXp`, `totalXp`, then `atLeast` with
  `kv.xp_floor`. The store sums nothing itself.
- `getReviews()` returns `xp` on each review, for Done's `dayXp`.

**Restore and Keep which** (AC-46). Both reach `replaceAll` (verified:
`packages/store/src/sync.ts:321-322`; Keep which's account side calls
`network.restore`, `packages/app/src/flows/keepWhich.ts:40`). In its
transaction, before the deletes, `replaceAll` writes `kv.xp_floor` =
`atLeast(current figures, old floor)`, then inserts each review with
`answerXp(verdict)` with no difficulty, so passes are held and the settle step
rebuilds them from current difficulties. Progress is rebuilt as today from
`replay()` into `card_state` (`db.ts:646-694`). A new install has no floor, so
it shows the rebuilt figures. `wipeLocal` (account deletion, `db.ts:504-510`)
clears every kv key but `install_id`, floor included: a fresh install.

**Tests** (`packages/store/test/`): migration 5 from versions 3 and 4 with
seeded rows (`migrations.test.ts` asserts `user_version` 5 where it asserts
4 today, verified: `:74,90,102,134,166,195`); answer/overrule/settle; a
restore after a lowered difficulty keeps the floor; 300 seeded sequences of
the AC-07 property over the real SQLite (`test/nodeSqlite.ts`) including
`replaceAll`.

### App layer (`packages/app`)

- `ports.ts`: `Review.xp`; `AnswerArgs.difficulty?`; `StoragePort` gains
  `overrule(…, difficulty?)`, `xpRows`, `heldXp`, `settleXp`, `xpShown`,
  `getCardStates` (already there).
- `flows/xp.ts` (new): `settleHeld({ storage, bundles, manifestTracks })`.
  For each held row's track: if a 016-shaped bundle of that track is at hand
  (it has `lessons`), the card present gives `settleXp(…, d, false)` and the
  card absent gives `retired = true` (1). A track the manifest no longer
  lists also settles at 1 (no published bundle holds it). No manifest
  (offline) or a pre-016 bundle: the row stays held (AC-45).
- `flows/session.ts`: passes `card.difficulty` to `answer` and `overrule`.
- `flows/trackMap.ts` (new): `useTrackMap({ bundle, slug, ports })` returns
  the `outline`, the track's goal or null, and its XP; re-reads after
  `useTracks().add` (reused unchanged, `flows/tracks.ts:45-50`).
- `test/fakes.ts`: the fake storage keeps `xp`, `xp_held` and the floor with
  the same core calls, so the kit and flow tests see real rules.

### Web (spec FR-004, FR-005; AC-10–AC-43)

**Flag** (AC-38). `apps/web/src/app/features.ts`: `TRACK_MAP =
import.meta.env.VITE_TRACK_MAP === '1' || import.meta.env.VITE_KIT === '1'`.
Vite replaces both statically (verified for `VITE_KIT`, 014 plan Claims,
2026-10-30). Off: the two routes are not in `routes` and fall to the
catch-all `*` → `/` (`router.tsx:61`); Done renders no XP line; Profile
renders no "All tracks" row and no XP. On: as below. The gate's `VITE_KIT=1
vite build` turns it on, so the user's gate command works unchanged;
`.env.example` documents `VITE_TRACK_MAP`.

**Content.**
- `boot()` keeps the manifest (today dropped at `boot/boot.ts:33-34`):
  `Booted` and `AppCtx` gain `catalogue: { slug, cards: number | null }[]`
  (counts null offline, from `kv.content_tracks`, verified slugs only:
  `content/load.ts:41,89`) and `trackBundle(slug): Promise<Bundle | 'offline'
  | 'gone'>`.
- `content/load.ts` exports `loadTrack(deps, slug)`: same URL, cache and
  headers as `loadContent` (`load.ts:51-77`), at the current version; a hit
  in the `content` cache needs no network (FR-004). Old versions are
  already pruned by `loadContent` (`load.ts:90-93`).
- `merge.ts` concatenates `lessons` as it does `cards`.
- After each content load, App runs `settleHeld` with the active bundle plus
  `loadTrack` for each other track that still has held rows: the question 1
  fetch, once per track per version, cached.

**Routes** (`app/router.tsx`, when `TRACK_MAP`):
`{ path: '/tracks', loader: needTracks, element: <TrackCatalogue /> }` and
`{ path: '/tracks/:slug', loader: needTrackSlug, element: <TrackMap /> }`.
`needTrackSlug` = `needTracks`, then `redirect('/tracks')` when the slug is
not in `g().tracks()` (the manifest's list, held tracks excluded; AC-23,
AC-40). Both use the card column, so the "Lists" group (`kit` group `list`)
holds Profile, Tracks, TrackCatalogue, TrackMap.

**TrackCatalogue** (`screens/TrackCatalogue.tsx`, AC-27, AC-42). Back to
Profile; heading `catalogue.title` "All tracks"; one row per catalogue track
in manifest order: name (`trackName`), `catalogue.cards` "{n} cards" (absent
offline), XP (`xp.amount`), goal when active. Each row is a link to
`/tracks/:slug`.

**TrackMap** (`screens/TrackMap.tsx`). Header: name, goal, XP. Active
track: from the merged bundle. Un-added: `trackBundle(slug)` with a loading
state (reserved height) and the offline Notice (AC-43). Levels as sections
(`level.L1` … `level.BR` names), below-goal levels marked `map.belowGoal`
and greyed; domains as `t-label` headings (display name = the slug spaced
and capitalised, as `trackName`'s fallback does, `app/copy.ts:12-18`);
lessons as `<li>` rows with no role and no handler (AC-17), title or
`map.lessonNo` (AC-44), and `map.figure` "{met} / {covered}" or
`map.cards` "{n} cards". Un-added and under the cap: `GoalChoice`
(`components/GoalChoice`) with `tracks.note`; at the cap: `CapMessage` with
`tracks.cap` (`n`, `max`) (both as in `screens/Tracks.tsx:70-98`). Picking a
goal calls `useTracks().add` then `reloadContent()` (AC-30). The figure slot
exists in both states so the add does not shift rows (AC-36).

**Profile** (`screens/Profile.tsx:67-83`). In the same `RowGroup`, directly
above the Tracks row: `profile-all-tracks`, title `catalogue.title`, sub
`profile.xpTotal` "{n} XP in total", chevron → `/tracks`. The Tracks row
sub gains each active (listed) track's XP: `profile.trackLine` "{track} ·
{goal} · {xp} XP". XP from `xpShown()`.

**Done** (`screens/Done.tsx:87-96`). Inside `done-result`, below the
summary: `done.xp` "+{n} XP today", `n = dayXp(getReviews(localDay))`
(daily-session answers only; AC-10). Static, so a reopen shows the same line
with no motion (AC-11). The session's own `localDay` is the learner day
(AC-12, 014's 04:00 rule). `NothingDue` gets nothing (AC-13).

**Copy** (`docs/design/copy/en.json`): `catalogue.title`, `catalogue.cards`,
`catalogue.offline`, `xp.amount`, `profile.xpTotal`, `profile.trackLine`,
`done.xp`, `map.belowGoal`, `map.figure`, `map.cards`, `map.lessonNo`,
`map.lessons`, `map.offline`, `map.addTitle`, `level.L1` … `level.BR`
(names from `content/SCHEMA.md` levels table). Final wording is the task's,
reviewed in the kit.

**states.md** (FR-005): new `## TrackCatalogue` (`two active`, `removed
track with XP`, `offline`) and `## TrackMap` (`active · Refresh`, `active ·
Learn`, `un-added · goal choice`, `un-added · cap`, `un-added · loading`,
`un-added · offline`, `no outline`); Done rows `first day`, `streak
extended`, `already done` gain `done.xp`; Profile gains a row `XP · removed
track` and its existing rows gain the "All tracks" row. The layout-groups
line (`states.md:10-13`) lists the two new screens under lists.

**Kit.** `kit/screens/TrackCatalogue.states.tsx`,
`kit/screens/TrackMap.states.tsx` (group `list`), with an add-track
transition on `un-added · goal choice`; `kit/entries/` for the new parts
(`LessonRow`, `LevelSection`, `CatalogueRow`, `XpFigure`) in every state.
`catalogue.test.ts`'s `FR_020` table gains those parts and states. The kit
fixture is `fixtures/trackmap.json`, the trimmed real kubernetes body from
the core fixture script, plus a pre-016 copy without `lessons` and
`difficulty` for `no outline`.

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
| AC-06 | store: remove then `xpShown` total and that track unchanged; re-add continues; web `trackCatalogue.test.tsx` shows the removed track's XP |
| AC-07 | core `xp-property.test.ts`, 10,000 seeded sequences; store property test 300 sequences on SQLite |
| AC-08 | core `totalXp`: sum of all tracks incl. removed and retired; with `p` the total rises by p, tracks unchanged |
| AC-09 | `pnpm --filter core test` holds every rule; `grep -rnE '(^\|[^A-Za-z])[Xx][Pp]\|[a-z]X[Pp]' --include='*.go' --include='*.sql' api/` exits 1 (verified today: exit 1; catches `trackXP`, `trackXp`, `track_xp`, `XP_TOTAL`, `xp`; skips `EXPO`, `expo`, `export`) |
| AC-10 | web `done.test.tsx`: fixture day with known difficulties and verdicts shows `+N XP today` |
| AC-11 | web `done.test.tsx`: second render on the same day, same N, no seal class |
| AC-12 | web `done.test.tsx`: answers at 00:30 local counted for the previous learner day (014 fixture clock) |
| AC-13 | web `done.test.tsx`: NothingDue has no `done-xp` |
| AC-14 | web `trackMap.test.tsx`: name, goal, XP; levels in order; domains; rows by number with title and figure |
| AC-15 | core `outline` test: level = sum of rows; web asserts one level's text |
| AC-16 | app `trackMap.test.ts`: first answer → met +1 on row and level; a later fail on it → unchanged |
| AC-17 | web: click and Enter on a row do not navigate; `getAllByRole('link'/'button')` excludes rows |
| AC-18 | core and web: Refresh shows L1 marked, counts only, excluded from totals |
| AC-19 | core: intent-excluded cards out of covered; a row with 0 covered shows `map.cards` |
| AC-20 | app: goal change → covered set follows; XP unchanged |
| AC-21 | core: bundle v2 with added cards → covered up, met and XP unchanged |
| AC-22 | core: v2 without a met card → met −1 and covered −1; store XP unchanged |
| AC-23 | web `router.test.tsx`: `/tracks/nope` and a held slug → `/tracks` |
| AC-24 | Python `test_bundle.py` (no entry without a card) and core (`outline` never lists a lesson with 0 cards) |
| AC-25 | web `profile.test.tsx`: `profile-all-tracks` is the sibling right before `profile-tracks` in one group; text "All tracks" on row and catalogue heading |
| AC-26 | web `profile.test.tsx`: total and per-active-track XP |
| AC-27 | web `trackCatalogue.test.tsx`: 12-track fixture manifest, every track, size from `cards`, XP, goal when active, link to `/tracks/:slug` |
| AC-28 | reviewer `report.md`: `/`'s Session and Done states within SC-006/SC-007; web `today.test.tsx`: no `screen-track-*` testid on `/` |
| AC-29 | web `trackMap.test.tsx`: un-added, 2 active → outline, counts, XP, goal choice |
| AC-30 | web: pick Learn → one `track_add` in fake storage events, figures appear, today's session ids unchanged |
| AC-31 | web: 3 active → `tracks.cap` with n and max, no goal choice |
| AC-32 | web: re-add a removed track → earlier met cards and XP show |
| AC-33 | `pnpm --filter web lint` (raw-value check included) |
| AC-34 | `apps/web/test/app/copy.test.ts` |
| AC-35 | `apps/web/test/kit/catalogue.test.ts` (FR_020 additions; states.md sections ↔ kit screens) |
| AC-36 | `pnpm --filter web review` on `VITE_KIT=1 vite build` + `vite preview`: CLS ≤ 0.01 per state and across the add transition; siblings within 1 px in group `list` |
| AC-37 | owner: "pass" in `specs/1-mvp/016-track-map/review/<date>/report.md` dated ≤ 2026-12-13 |
| AC-38 | web `cut.test.tsx` with `TRACK_MAP` false: `/tracks` → `/`, no `done-xp`, no `profile-all-tracks`, no XP text; plus `pnpm --filter web build` (flag unset) output has no `screen-track-catalogue` string |
| AC-39 | `git diff --stat <016 base>..HEAD -- apps/mobile/src` is empty; `pnpm --filter mobile test` and `pnpm --filter mobile exec tsc --noEmit` green |
| AC-40 | web `router.test.tsx`: no active track → `/onboarding` for both routes |
| AC-41 | web: active track page renders with network fake offline, from the merged bundle and store |
| AC-42 | web: manifest null → last known slugs, XP, no counts, `catalogue.offline` |
| AC-43 | web: un-added, offline, no cache → `map.offline` Notice |
| AC-44 | core and web: bundle without `lessons` → level + `map.lessonNo`, one unnamed domain |
| AC-45 | core: held then d; held then retired → 1; app `xp.test.ts`: pre-016 bundle keeps rows held; fail → 1 at once |
| AC-46 | store: `replaceAll` → Progress equals `replay()`; fresh install figures = rebuilt; install with figures shown → no figure below the floor |
| SC-001 | AC-07's core test count asserted ≥ 10,000 |
| SC-002 | core test on the real kubernetes fixture for Learn, Refresh, Polish vs the SQL counts recorded in tasks.md |
| SC-003 | lint and copy test findings on the 016 files = 0 |
| SC-004 | reviewer report: every new state CLS ≤ 0.01; `list` group within 1 px |
| SC-005 | owner "pass" in a report dated ≤ 2026-12-13 |

## Ownership (sketch for tasks.md)

Order, each lane after the one before unless noted:

1. **Bundle and contracts**: `scripts/bank_bundle.py`, `scripts/bank.py`
   (`bundle_problems`), `scripts/tests/test_bundle.py`, the two contracts,
   spec FR-002 edit; then `make draft-rebuild` and `check --draft`.
2. **Core and tests**: `packages/core/src/{bundle,session,progress,index}.ts`,
   `packages/core/test/**`, `packages/core/scripts/outline-fixture.ts`.
3. **Store and app**: `packages/store/src/db.ts`, `packages/store/test/**`,
   `packages/app/src/{ports.ts,index.ts,flows/{session,xp,trackMap}.ts}`,
   `packages/app/test/**`.
4. **Web screens**: `apps/web/src/{app/{features,router,App,context}.ts*,
   boot/**,content/**,screens/{TrackCatalogue,TrackMap,Profile,Done}.tsx,
   components/**}`, `apps/web/test/**` (not kit).
5. **Copy, states, kit**: `docs/design/copy/en.json`,
   `docs/design/states.md`, `apps/web/src/kit/**`,
   `apps/web/test/kit/catalogue.test.ts`, `apps/web/.env.example`.
6. **Gate run**: lint, copy test, catalogue test, `review` on the kit
   build, core/store/app/web/mobile suites, Python tests, AC walk.

## Project Structure

```text
specs/1-mvp/016-track-map/
├── spec.md
├── plan.md
├── tasks.md
└── review/<date>/report.md          # shots/ git-ignored
scripts/{bank_bundle.py,bank.py,tests/test_bundle.py}
specs/1-mvp/{001-daily-loop/contracts/content-bundle.md,012-web-client/contracts/content-api.md}
packages/core/src/{bundle,session,progress,index}.ts
packages/core/{scripts/outline-fixture.ts,test/{progress,xp-property}.test.ts,test/fixtures/kubernetes-outline.json}
packages/store/src/db.ts, packages/store/test/{db,migrations,xp}.test.ts
packages/app/src/{ports.ts,index.ts,flows/{session,xp,trackMap}.ts}, packages/app/test/{fakes.ts,xp.test.ts,trackMap.test.ts}
apps/web/src/app/{features.ts,router.tsx,App.tsx,context.ts}
apps/web/src/boot/{boot,types}.ts, apps/web/src/content/{load,merge}.ts
apps/web/src/screens/{TrackCatalogue,TrackMap,Profile,Done}.tsx (+ css)
apps/web/src/components/{LessonRow,LevelSection,CatalogueRow,XpFigure}.tsx
apps/web/src/kit/{entries,screens}/**
apps/web/test/{app,screens,kit}/**
docs/design/{copy/en.json,states.md}
```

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

1. **FR-002 names four outline fields; the build needs a fifth, `track`**
   (Design, Bundle). Spec edit in place when the bundle task lands.
2. **AC-45 versus "XP never drops" for an overrule on a card whose
   difficulty is not known.** The wrong answer already counted 1; holding the
   overrule at 0 would lower the figure. The plan keeps the 1 and settles to
   `max(1, d)`. AC-45 gains: "An overruled answer keeps the 1 it earned until
   its difficulty arrives." Spec edit in place with the store task. Reachable
   only with a pre-016 bundle cached on an install running 016.
3. **AC-09's search** is replaced in the spec, in place, by the regex in
   Verification (it catches identifiers such as `trackXP`; the whole-word
   `xp` search does not). Edited with the gate task.
4. **The 014 gate command must turn 016 on.** It does, through `VITE_KIT`
   (Design, Flag); no spec edit.
5. **`apps/web/src/kit/screens/fixtures.ts` `BANK`** lists 12 tracks by hand
   (`:47-50`); the catalogue states use a fixture manifest instead, so `BANK`
   is unchanged.

## Decisions needing an ADR

None. Checked against the ADR bar:
- Per-answer XP stored on the install with a floor: the owner's answer to
  question 5, recorded in the spec; reversible (a migration can drop the
  columns).
- The outline inside track bundles: the owner's answer to question 4.
- The build flag: reversible, required by AC-38.

## Claims

| Claim | Status |
| --- | --- |
| No property-test library is a dependency | Verified: search of every `package.json` outside `node_modules` for `fast-check`, empty, 2026-11-07 |
| `check --draft` is clean today | Verified: `bank.py check --draft` → `0 problems; draft at draft-1793073110, 5616 questions`, 2026-11-07 |
| `check` against the bank already fails twice before any publish, independent of 016 | Verified: run against `bank_empty`, 2 problems (cards 0 vs 4417; no bundle rows), 2026-11-07 |
| Draft bundle rows lack `difficulty` today | Verified: `body::jsonb->'cards'->0 ? 'difficulty'` is false for all 12 rows on ss-pg, 2026-11-07 |
| The local API serves the draft's bundle rows | Verified: `api/.env.example:4` (`DATABASE_URL …/postgres`) and `Makefile:63-65` (`DRAFT_URL …/postgres`), 2026-11-07 |
| About 30 lessons per track | Verified twice: lesson rows per track on ss-pg (20–30 for the 12 unheld tracks) and the spec's draft count, 2026-11-07 |
| Mobile's StoragePort is the store module | Verified: `apps/mobile/src/db.ts:5`, `apps/mobile/src/ports.ts:12`, 2026-11-07 |
| Overrule reaches storage only on Next | Verified: `packages/app/src/flows/session.ts:305-323`, 2026-11-07 |
| Restore and Keep which both go through `replaceAll` | Verified: `packages/store/src/sync.ts:321-322`, `packages/app/src/flows/keepWhich.ts:40`, 2026-11-07 |
| `card_state.track` is the card's home track | Verified: written from `a.track` = `card.track` at answer (`db.ts:276-279`, `session.ts:276`) and from the export's `track` at restore (`db.ts:652,674`), 2026-11-07 |
| Migration tests pin `user_version` 4 | Verified: `packages/store/test/migrations.test.ts:74,90,102,134,166,195`, 2026-11-07 |
| The kit picks up new screens and groups without reviewer changes | Verified: `kit/route.tsx:20-37` globs `screens/*.states.tsx` and emits `group`; `review/run.mjs:255-261` checks every group it finds, 2026-11-07 |
| The catalogue test ties kit screens to `states.md` sections | Verified: `apps/web/test/kit/catalogue.test.ts:112-120`, 2026-11-07 |
| AC-09's tightened search is empty on `api/` and catches the identifier forms | Verified: run on `api/` exits 1; probe strings matched 5 of 11 as intended, 2026-11-07 |
| Domain slugs read acceptably when spaced and capitalised | Assumed; cost if wrong: `domainName.*` copy keys for the bad ones, found in the kit review |
| An un-added track's bundle loads fast enough that the loading state is brief | Assumed from 425–935 KB bodies served gzip; cost if wrong: the loading state is measured by the reviewer anyway |
| A pre-016 bundle is cached on some install when 016 ships | Assumed possible (offline install across the publish); AC-45 and Conflict 2 cover it |

## Complexity Tracking

| Item | Why it is needed | Simpler alternative rejected because |
| --- | --- | --- |
| `xp_held` column besides `xp` | A held right answer and an overrule waiting for its difficulty must be told apart from a settled row, without lowering what was counted | Recomputing XP from current difficulties on every read lowers figures after a publish (question 5) |
| `kv.xp_floor` | AC-46: restore and Keep which on an install that showed XP | Keeping old review rows after restore would break the "replace" semantics of `replaceAll` |
| Build flag `VITE_TRACK_MAP` | AC-38: the launch build without a pass ships 014 unchanged | Reverting 016 commits at the deadline is error-prone and loses the kit and review work |
