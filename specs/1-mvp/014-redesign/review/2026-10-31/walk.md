# T070 walk, 2026-10-31

Every FR, SC and acceptance scenario of `spec.md` against the code at `ee19d38` and
`report.md` in this folder. Suites at that commit: core 131/131, store 85/85, app
165/165, web 467/467, mobile 245/245 and `tsc` 0, web lint 0 and typecheck 0,
`go -C api test ./...` ok, e2e 24/24 on the local API (`E2E_DB=postgres`),
reviewer exit 0.

## Functional requirements

| ID | Status | Evidence |
| --- | --- | --- |
| FR-001 | met | `docs/design/tokens.json` shape; `test/styles/tokens.test.ts:70` |
| FR-002 | met | `tokens.test.ts:74,80,86`; `focus` = `highlighter-edge` both appearances |
| FR-003 | met | `tokens.test.ts:14,19` |
| FR-004 | met | `public/appearance.js:3-12`, `index.html:6`; `test/app/appearance.test.ts:13` |
| FR-005 | met | `test/screens/profile.test.tsx:58,69`; `e2e/appearance.spec.ts` |
| FR-006 | met | `packages/app/src/tokens.ts:2`, `copy/index.ts:5-6`; mobile 245/245 |
| FR-007 | met | `test/styles/contrast.test.ts:12-23,52,57` |
| FR-008 | met | `src/styles/fonts.css:2-9`; network log recorded under T014 |
| FR-010 | met | `en.json` 373 keys = 349 + 26 − 2 (node set diff); FR-010 text records it |
| FR-011 | met | `test/app/copy.test.ts:82,93,103`; `trackName` prefix named in FR-011 |
| FR-012 | met | `copy.test.ts` RESERVED matches FR-012; `legacy.json` deleted (`b3f2d03`) |
| FR-020 | met | `test/kit/catalogue.test.ts` FR-020 list incl. the form and status parts (`c1041d4`) |
| FR-021 | met | `src/kit/route.tsx:43,47`; production build prints `kit absent: 0 files` |
| FR-022 | met | screen CSS holds layout only; `scripts/check-raw-values.mjs` fails on visual properties in `src/screens/*.css` (`0cfefbf`) |
| FR-025 | met | `check-raw-values.mjs`; `test/styles/rawValues.test.ts:36` |
| FR-026 | met | `e2e/reduced-motion.spec.ts` over `/kit` and every `/kit/screen` state (`2ba90a5`) |
| FR-027 | met | `apps/web/review/run.mjs`; `report.md` |
| FR-028 | met | `report.md` sibling tables, equal per group at 360 and 1280; header anchor required in every catalogued state (`b0a868f`) |
| FR-030 | met | `test/screens/session.test.tsx:134`; `whyNot.test.ts` |
| FR-031 | met | `explanation.test.tsx:25,35,52`; `e2e/next-in-reach.spec.ts` (Next at 784 px on all 10 Appendix A cards) |
| FR-032 | met | `session.test.tsx:117`; `packages/core/test/grade.test.ts:41,51` |
| FR-033 | met | `code.test.tsx:102,126,135` |
| FR-034 | met | `reveal.test.tsx:20,29,50` |
| FR-035 | met | `order.test.tsx:38-120`; `grade.test.ts:19` |
| FR-036 | met | `code.test.tsx:47,56,65,71` |
| FR-037 | met | advance-out/in, unplace, sheet-out on their tokens (`6491067`); `session.test.tsx` answers three cards back to back with nothing inert |
| FR-040 | met | `packages/core/src/day.ts`; Go `server.go:202`, `push.go:36`, `metrics.go:216,235`; both suites read `api/testdata/learner-day.json` |
| FR-041 | met | `Today.tsx` `today.resumed`; `session.test.tsx` close keeps answers. Close label is `action.close` alone (no key for the board's longer text) |
| FR-042 | met | `onboarding.test.tsx:36-56` |
| FR-043 | met | `done.test.tsx:110-117`; `profile.test.tsx:129` |
| FR-044 | met | `done.test.tsx:120-125` |
| FR-045 | met | `done.test.tsx:135-147` |
| FR-046 | met | `done.test.tsx:101-108` |
| FR-047 | met | `done.test.tsx:151` |
| FR-050 | met | `router.tsx:60`, `router.test.tsx:63`; `signin.test.tsx:39`; Apple/Google grep over `src/screens` empty |
| FR-051 | met | `KeepWhich.tsx` days, tracks, last used, `keep.subWeb`, `keep.oneEmptyWeb`; `keepWhich.test.tsx:47,120`. Last used shows a short date, never "today" (no key) |
| FR-052 | met | `workEmail.test.tsx:78-150`; 006 Decision 7 edited (`7d4293e`) |
| FR-053 | met | `tracks.test.tsx:69`; `packages/store/test/db.test.ts:192` |
| FR-054 | met | `Done.tsx:97`; `done.test.tsx:110`; `door.test.tsx:55` |
| FR-055 | met | `profile.test.tsx:52-84`; Account, door, content and guard states catalogued; "You're offline" is the sign-out sheet's title (board 4 § Sign out while offline), `states.md` folded (`c1041d4`). Guard's "use it here" reloads, as in 012 |
| FR-056 | met | `docs/design/legacy/`; skin/Terminal/Plain grep over the four docs empty |
| FR-057 | met | `session.test.tsx:145-160`; `api/internal/httpapi/problem_test.go:116-281` |
| FR-058 | met | `en.json` `onboarding.goalsSub`; `e2e/goals.spec.ts` (12/12/12, then 4) |

## Success criteria

| ID | Status | Evidence |
| --- | --- | --- |
| SC-001 | met | web lint 0 with no skip list |
| SC-002 | met | `contrast.test.ts`; lowest text pair 4.52 |
| SC-003 | met | `catalogue.test.ts`; `kit absent: 0 files` |
| SC-004 | met | `copy.test.ts`; `test/app/unfilled.ts` on every catalogued render |
| SC-005 | met | `e2e/reduced-motion.spec.ts` 2/2, `/kit` and every screen state |
| SC-006 | met | `report.md`: 0 failures, worst CLS 0.0001, no anchor over 1 px |
| SC-007 | met | `report.md` sibling tables |
| SC-008 | met | `report.md` first paint 20/20 in both appearances |
| SC-009 | met | fixture 62 rows, 6 zones; `day.test.ts`, `day_test.go` |
| SC-010 | met | mobile 245/245, `tsc` 0; SC-010 text edited (T031) |
| SC-011 | met | `e2e/next-in-reach.spec.ts` |
| SC-012 | open | T071, owner sign-off on `report.md` |
| SC-013 | met (test), open (live) | `problem_test.go:116,148,205,243`; live inbox half is T001 then T072 |
| SC-014 | met | `e2e/goals.spec.ts` |

## Acceptance scenarios

| ID | Status | Evidence |
| --- | --- | --- |
| US1 AS1 | met | `e2e/appearance.spec.ts` (OS switch with the tab open) |
| US1 AS2 | met | `profile.test.tsx:69`; `appearance.test.ts:28` |
| US1 AS3 | met | `report.md` first paint 20/20 |
| US1 AS4 | met | `tokens.test.ts:14`; raw-value lint |
| US1 AS5 | met | mobile suite and `tsc` |
| US2 AS1 | met | `catalogue.test.ts`; `route.tsx:47` |
| US2 AS2 | met | `route.tsx:43`; `kit.css` phone frame |
| US2 AS3 | met | `router.test.tsx:92`; no kit chunk in the production build |
| US3 AS1 | met | `rawValues.test.ts:36` |
| US3 AS2 | met | `copy.test.ts:103` |
| US3 AS3 | met | `contrast.test.ts` |
| US3 AS4 | met | `e2e/reduced-motion.spec.ts` over every screen state (`2ba90a5`) |
| US3 AS5 | met | reviewer exits 1 on a moved action (T061 scratch proof) |
| US4 AS1 | met | `session.test.tsx:134`; `explanation.test.tsx:25,35` |
| US4 AS2 | met | `explanation.test.tsx:52` |
| US4 AS3 | met | `session.test.tsx:117` |
| US4 AS4 | met | `grade.test.ts:41,51` |
| US4 AS5 | met | `reveal.test.tsx:29,50` |
| US4 AS6 | met | `order.test.tsx:48,64,71` |
| US4 AS7 | met | `code.test.tsx:47,56,71` |
| US4 AS8 | met | `code.test.tsx:102,126` |
| US5 AS1 | met | `e2e/learner-day.spec.ts` |
| US5 AS2 | met | `e2e/learner-day.spec.ts` (03:59, then 04:00) |
| US5 AS3 | met | `onboarding.test.tsx:36-56` |
| US5 AS4 | met | `done.test.tsx:110`; `profile.test.tsx:129` |
| US5 AS5 | met | `done.test.tsx:120` |
| US5 AS6 | met | `done.test.tsx:135-147` (dotted cell); rule unchanged, `streak.go:62` and its 004 tests |
| US5 AS7 | met | `done.test.tsx:101` |
| US5 AS8 | met | `session.test.tsx` close and resume; `e2e/kill-safety.spec.ts` |
| US6 AS1 | met | `signin.test.tsx:39` |
| US6 AS2 | met | `keepWhich.test.tsx:47,120` |
| US6 AS3 | met | `workEmail.test.tsx:102-150`; `signin.test.tsx:143` |
| US6 AS4 | met | `tracks.test.tsx:69`; `db.test.ts:192` |
| US6 AS5 | met | `done.test.tsx:110` |
| US6 AS6 | met | `profile.test.tsx:52-139` |

## In-place spec edits named by tasks

| Task | Status | Evidence |
| --- | --- | --- |
| T031 | landed | SC-010 names instants moved to 04:00 and the additive `lastDay` |
| T032 | landed | FR-040 lists `push.go:36` |
| T020 | landed | `plan.md` Claims, the Vite dead-code row |
| T061 | landed | FR-027 and SC-006 carry the `[data-anchor]` 1 px sentence (`537ea5c`) |

## Open, owner-owned

- T001: SMTP provider and the six API secrets.
- T002: Preview deploy, then the reviewer with `--base https://<preview-origin>`.
- T071: owner sign-off line in `report.md` (SC-012).
- T072: a live report reaches the inbox with no install id (SC-013 live half).
