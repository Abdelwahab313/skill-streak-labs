# SkillStreak Labs

Hands-on practice for senior backend interviews: review PRs, hunt production bugs, design systems, build concurrent components, and study the fundamentals behind them.

Two parallel tracks with the same 98 items, folders and numbering:

| Track | Folder | Toolchain | Tracker |
|---|---|---|---|
| Go | [`go/`](go/) | Go 1.27; the module's runnable code is stdlib only | [go/TRACKER.md](go/TRACKER.md) |
| Node.js | [`node/`](node/) | Node >= 22.18 (native TypeScript), `node:test` | [node/TRACKER.md](node/TRACKER.md) |

Sections in each track:

| # | Section | Practice from | Runnable code |
|---|---|---|---|
| 01 | Review Room (19) | `PROBLEM.md` | `pr/`: the PR as submitted; author tests pass |
| 02 | Incident Drills (10) | `PROBLEM.md` | `app/`: buggy service; write the failing test |
| 03 | Blueprints (8) | `PROBLEM.md` | none: interviewer sheet + rubric |
| 04 | Workbench (5) | `PROBLEM.md` | `starter/`: staged acceptance tests, fail until built |
| 05 | Field Notes (50) | `NOTES.md` | Node: `lab/` in 32 items, zero dependencies. Go: inline hands-on snippets (see below) |
| 06 | Playbooks (6) | `README.md` | none |

`README.md` in each item holds the answer notes; open it after the attempt.

Go field-note snippets and the blueprints' "How to test" prototypes use third-party packages (go-redis, pgx, Kafka clients and similar), which the stdlib-only `skillstreaklabs` module does not include. Run them in a scratch module outside `go/`:

```sh
mkdir /tmp/lab && cd /tmp/lab && go mod init scratch && go get github.com/redis/go-redis/v9   # plus whatever the snippet imports
```

Run:

```sh
# Go
cd skill_streak_labs/go && go test -race ./01-review-room/... ./02-incident-drills/...   # author tests; green as shipped
go test -race ./01-review-room/11-bearer-token-auth/...   # one item, e.g. after adding your review_test.go
go test -race ./04-workbench/01-concurrent-wallet/...     # Workbench stages; fail with "not implemented" until implemented

# Node
cd skill_streak_labs/node && npm install && npm run typecheck && npm test   # author tests; green as shipped
node --test "01-review-room/11-*/**/*.test.ts"   # one item, author tests plus your pr/review.test.ts
npm run test:mine    # every pr/review.test.ts and app/zz_repro.test.ts you have written
npm run test:build   # Workbench stages; fail with "not implemented" until implemented
```

Your own failing tests live next to the code under review. Node keeps them out of `npm test` by name (`review.test.ts`, `zz_repro.test.ts`). Go can't exclude a `_test.go` file from its package, so once you add `review_test.go` or a repro test, the suite-wide Go command fails by design; run that item on its own and delete or rename the file (for example to `review_test.go.txt`) when you're done.
