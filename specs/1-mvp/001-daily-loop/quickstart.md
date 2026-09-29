# Quickstart: validating the Daily Loop

## Prerequisites

- Node (the version in `.tool-versions`), pnpm, Python 3
- Xcode with an iOS simulator, or Android Studio with an emulator
- Maestro CLI, for the kill test
- `pip install fsrs`, for the reference replay

## Build and run

```bash
pnpm install
pnpm --filter core test                   # scheduler, session builder, grader, bundle invariants
pnpm --filter mobile start                # Expo dev server; press i or a
```

The bundle `apps/mobile/assets/content.json` is committed; it is written only
by `bank.py publish` (010, owner-only) from the question bank and carries
`bank_version`. Developers do not build it locally, and no database is
needed to run the app or the tests.

## Scenarios

| # | Proves | How | Expected |
| --- | --- | --- | --- |
| 1 | US1: today's session | Fresh install, dev default track `go` with goal `refresh`. Open the app. | 12 cards, all L2 or above; the first card shows at once |
| 2 | US1: verdict and reveal | Answer an option card wrongly | `fail`, with the chosen and correct answers, then Why, Why not, Handle, Deeper in order |
| 3 | US1: done | Answer all 12 | Summary with time and first-attempt accuracy; reopening shows "done for today" |
| 4 | US2: scheduling | `pnpm --filter core test -- schedule` | A card failed today is in tomorrow's session; intervals grow across 3 passes; with more than 12 due, the 12 most overdue are chosen |
| 5 | US3: typed grading | Type `restartPolicy:  Always ` (a doubled inner space and a trailing space) against the accepted answer `restartPolicy: Always` | pass. A wrong typed answer offers "I was right", which flips it to pass |
| 6 | Reveal cards | Open a `command-recall` card | "Reveal" shows the answer; the pass and fail buttons grade it |
| 7 | US4 and SC-004: kill-safety | `maestro test apps/mobile/e2e/kill-mid-session.yaml` | 20 kills at random points, no answer lost, and each resume is at the first unanswered card |
| 8 | SC-002: every card works | `pnpm --filter core test -- bundle` and `pnpm --filter mobile test -- render-all` All 4,417 cards render without an error, and every auto-graded card passes its own key |
| 9 | SC-005: reference parity | `pnpm --filter core exec tsx scripts/simulate.ts > /tmp/fsrs-log.json && python3 scripts/fsrs_parity.py /tmp/fsrs-log.json` | Exits 0: every review's stability and difficulty match `py-fsrs` within a relative 1e-6, and every due date matches `py-fsrs`'s interval after the ts-fsrs rating-spacing rule; 0 mismatches |
| 10 | SC-003: latency | A release build on a mid-range Android phone; read the `verdict_ms` log line | Under 100 ms at p95 across one session |
| 11 | SC-001: session length | 5 people other than the builder each do one session | Median of 5 minutes or less (done by the user, not automated) |
