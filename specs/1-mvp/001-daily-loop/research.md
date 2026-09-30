# Research: Daily Loop

All findings were checked on 2026-09-27. The Source column says where each
claim comes from; anything marked UNVERIFIED is resolved by a task.

## R1. Scheduler: `ts-fsrs` 5.4.2

- **Decision**: use `ts-fsrs@5.4.2` (MIT, FSRS-6), set to `enable_short_term: false`
  and `enable_fuzz: false`, with `request_retention` left at 0.9. Pass is graded
  `Rating.Good` and fail `Rating.Again`, through `fsrs(params).next(card, now, rating)`.
- **Rationale**: this is the TS reference implementation, which the constitution
  requires to live only in TS core. Turning off short-term steps means a card is
  never repeated within the same session, as the spec requires. Turning off fuzz
  makes the due-date tests deterministic.
- **Alternatives**: the `6.0.0-beta` line was rejected because it is a beta.
  Writing our own FSRS was rejected: it's a drift risk and violates constitution I.
- **Source**: `npm view ts-fsrs version license dist-tags` gives 5.4.2 as latest
  and MIT, with 6.0.0-beta.11 on the beta tag. The defaults and `enable_short_term`
  come from the 5.4.2 tarball (`index.d.ts:94,343`, `dist/index.mjs`).
- **Verified**: with short-term steps off, Good on a new card is due in 3 days
  and Again in 1 day (`packages/core/test/fsrs.test.ts`, 2026-09-27). Derived a
  second way from the 5.4.2 source (`LongTermScheduler.next_interval`): initial
  stabilities `w0 = 0.212`, `w1 = 1.2931`, `w2 = 2.3065` round to 0, 1 and 2 days;
  intervals are floored at 1 and forced apart (again 1, hard 2, good 3).

## R2. Seeding FSRS from the content `difficulty` field isn't supported

- **Finding**: `init_difficulty` depends on the grade alone (`index.d.ts:251`,
  `index.mjs:957`). There is no supported way to seed difficulty from our 1–5
  prior; it would mean editing `card.difficulty` after the first review, or
  subclassing the algorithm.
- **Decision (needs spec change B)**: don't seed. FSRS learns difficulty from
  the first answer. The content `difficulty` field is not used by 001.
- **Rejected**: editing card state after the first review. It is a hidden
  divergence from the reference algorithm, for a marginal gain.

## R3. Checking the schedule against a reference (SC-005)

- **Finding**: the npm tarball ships no fixtures; the tests live in the repo
  only.
- **Decision (needs spec change C)**: SC-005 becomes: a 60-day simulated review
  log is replayed through `py-fsrs` (FSRS-6) with the same parameters, and every
  due date matches the result from our core once ts-fsrs's rating-spacing rule
  (below) is applied to py-fsrs's intervals. The FSRS math is an independent
  second derivation; the spacing step is ts-fsrs-only.
- **Verified** (2026-09-27): `py-fsrs` 6.3.2, installed with
  `python3 -m pip install --user fsrs` into
  `~/.local/lib/python3.13/site-packages/fsrs/`, implements FSRS-6: its 21
  `DEFAULT_PARAMETERS` with decay 0.1542 (`fsrs/scheduler.py:31-54`) are
  identical to `ts-fsrs@5.4.2`'s `default_w`
  (`node_modules/ts-fsrs/dist/index.mjs:520-542`), so the ts-fsrs replay
  fallback was not needed. Constructor names (`scheduler.py:164-177`):
  `Scheduler(parameters=DEFAULT_PARAMETERS, desired_retention=0.9,
  learning_steps=(), relearning_steps=(), maximum_interval=36500,
  enable_fuzzing=False)`; `Rating.Again = 1`, `Rating.Good = 3`
  (`fsrs/rating.py`); `review_card(card, rating, review_datetime)` requires a
  UTC-aware datetime (`scheduler.py:259-262`).
- **Divergence found** (2026-09-27): the two schedulers differ in one step after
  the FSRS math. With short-term steps off, ts-fsrs's `LongTermScheduler`
  computes the interval for all four ratings and forces them apart
  (`dist/index.mjs:1266-1269`: again = min(again, hard), hard ≥ again + 1,
  good ≥ hard + 1, easy ≥ good + 1); py-fsrs's `_next_interval`
  (`scheduler.py:679-695`) returns the chosen rating's interval alone, and
  neither library has a switch for this. Measured: Good on a new card is 3 days
  in ts-fsrs (`packages/core/test/fsrs.test.ts`) and 2 days in py-fsrs
  (`Scheduler(learning_steps=(), relearning_steps=(),
  enable_fuzzing=False).review_card(Card(), Rating.Good, now)`); over the
  60-day log, 247 of 720 due dates differ without the rule.
- **What SC-005 checks**: `pnpm --filter core exec tsx scripts/simulate.ts`
  writes 60 days of sessions (tracks `go`/refresh and `postgres`/learn, seeded
  75 % pass rate, every answer at 09:00 UTC so ts-fsrs's calendar-date elapsed
  days, `dateDiffInDays` at `index.mjs:227`, equal py-fsrs's `timedelta.days`).
  `scripts/fsrs_parity.py` replays it through py-fsrs and compares, per review,
  stability and difficulty to a relative 1e-6 (ts-fsrs rounds the decay factor,
  retrievability, stability and difficulty to 8 dp each step; drift after 20
  reviews is about 3e-8 relative) and the due date against py-fsrs's four
  candidate intervals with the ordering rule applied. Result 2026-09-28 at
  `5927dd4` (sessions include 002's 2 reserved new-card slots): 720 reviews
  of 160 cards, 0 due mismatches, 0 memory-state mismatches; 502/720 dues
  equal py-fsrs's bare interval.

## R4. App platform: Expo SDK 57

- **Decision**: Expo SDK 57 (`expo@57.0.25`, React Native 0.86.3, React 19.2.3),
  using the blank TypeScript template with no expo-router. The two screens swap
  in `App.tsx` state.
- **Source**: `npm view expo dist-tags`, and
  `npm view expo-template-blank-typescript@57.0.27 dependencies`.
- **Verified**: `--template blank-typescript` is the CLI value
  (`npx create-expo-app@latest --help`, create-expo-app 5.0.0, 2026-09-27, lists
  `default, blank, blank-typescript, tabs, bare-minimum`). The app was scaffolded
  with `--template blank-typescript@sdk-57` (template 57.0.27).

## R5. Monorepo

- **Decision**: a pnpm workspace with `apps/*` and `packages/*`, plus
  `node-linker=hoisted` in `.npmrc`.
- **Rationale**: Expo detects monorepos and configures Metro itself since SDK 52
  (docs.expo.dev/guides/monorepos). Isolated installs are supported from SDK 54,
  but hoisted is the lower-risk default (docs.expo.dev/more/create-expo).

## R6. On-device storage: `expo-sqlite` 57.0.3

- **Decision**: `expo-sqlite` with the synchronous API (`openDatabaseSync`,
  `execSync`, `runSync`, `getAllSync`, `getFirstSync`, `withTransactionSync`),
  and one transaction per answer.
- **Rationale**: "most overdue first" is an indexed query, and a transaction
  makes each answer atomic across the review row, the card state and the
  session progress, which SC-004 needs. MMKV and AsyncStorage are key-value
  stores and would need hand-built indexing.
- **Caveat**: sync calls block the JS thread. That's acceptable for a single
  small transaction per answer (about 3 statements); SC-003 measures it.

## R7. Shipping the content

- **Decision**: a build script emits one JSON bundle, which the app imports.
  Start with a plain `require()`. Measure cold start, and switch to an embedded
  asset plus a file read only if the numbers justify it.
- **Verified**: the bundle is 5,828,203 bytes (minified JSON, 4,086 cards;
  `python3 scripts/build_content.py`, 2026-09-27, version `2026-09-27.e81a8f3`).
- **Measured on the AVD, not yet on a phone** (2026-09-30, T034): release
  build (`expo run:android --variant release`) on the AVD `skillstreak`
  (Android 16, arm64 on an Apple-silicon Mac), bundle still loaded with
  `require()`; 5 cold launches (`am force-stop`, `am start -W`), process start
  (ActivityManager `Start proc`) to the `first_card_ms` log line: 423, 443,
  609, 564, 371 ms, median 443 ms; JS-side `first_card_ms` 41–90 ms. Under the
  2 s budget by a wide margin, so no switch to an embedded asset read. The
  mid-range phone run is open (T034): an emulator on this Mac is faster than
  such a phone, so the phone number is the one that decides.
- **SC-003 on the release build** (2026-09-30, T035, AVD): one full session
  (`answer-session-continue.yaml`, run `2026-09-30_163129`), 12 `verdict_ms`
  samples 17–35 ms, median 24 ms, p95 35 ms (nearest rank), under 100 ms.

## R8. How each launch card is answered and graded

We measured how the 4,086 launch cards write their answer keys (2026-09-27,
parsing each question):

| Input | Formats | Cards | Answer key shape |
| --- | --- | --- | --- |
| Tap an option | `mcq`, `what-breaks`, `debug-snippet`, `predict-output` with options | 2,737 | a single letter |
| Order | `order-steps` | 236 | a letter sequence such as `A, C, B, D` |
| Typed | `fill-blank`, `cloze-config` | 549 | mostly one short token in backticks |
| Typed today, but not machine-gradable | `command-recall` (144), `predict-output` without options (420) | 564 | long commands and multi-line output; prose rules for variants |

Of all 1,113 typed cards, 721 are a single backticked answer, 112 have a clean
list of accepted variants, 63 describe their variants as prose rules
("`-d` for `--dry-run`"), and 217 are other shapes ("`1`, `2`, `3` on three
lines", or spans naming a wrong answer, such as "`aws:kms:dsse` selects a
different mode").

- **Decision (needs spec change A)**:
  - `fill-blank` and `cloze-config` stay typed and auto-graded.
  - `command-recall` and `predict-output` without options become
    **recall, then reveal, then self-grade**: the learner recalls the answer,
    taps reveal, and marks pass or fail.
- **Rationale**: typing multi-line output or a 60-character command on a phone
  threatens SC-001 (a 5-minute session). Grading prose variants automatically
  would produce false fails, and a naive "any backtick span" rule would produce
  false passes.
- **Accepted-answer rule for typed cards**: the answer is the first backtick
  span on the Answer section's first line, or the whole first line when that
  line has no backtick span. If the answer section has an `(accepted: …)` clause
  containing only backtick spans separated by commas, those spans are also
  accepted. Anything else relies on "I was right".
  Verified 2026-09-27 by parsing the 549 typed cards: 19 have a first line with
  no backtick span (15 bare `postgres` tokens such as `fillfactor`, and 4 whose
  only spans sit in the accepted clause, such as `pg_stat_user_tables` with
  `(accepted: \`pg_stat_all_tables\`)`); 103 have an accepted clause, 87 of them
  spans only.
