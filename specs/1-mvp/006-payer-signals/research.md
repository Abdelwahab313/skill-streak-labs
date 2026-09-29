# Research: Payer Signals

Findings that plan.md relies on. Each is marked verified (source and date) or
assumed. Nothing here was run against a live PostHog, Supabase or store.

## 1. The free-mail list

`free-email-domains` (npm, MIT, 1.12.13, published 2026-09-29):

- `main` is `domains.js`, whose whole content is
  `module.exports = require('./domains.json')`; the package has no
  dependencies. Verified: `npm view free-email-domains main dependencies
  license version time.modified`; `curl
  https://unpkg.com/free-email-domains@1.12.13/domains.js`, 2026-09-29.
- `domains.json` is a JSON array of 14,324 strings. It contains `gmail.com`,
  `googlemail.com`, `outlook.com`, `icloud.com`, `proton.me`,
  `protonmail.com`; it does not contain `hey.com` or `acme.example`.
  Verified: parsed with `python3 -c "import json; …"` on the unpkg file,
  2026-09-29.
- It is data only, so it passes 011's boundary lint (no `react-native`,
  `expo*`, DOM globals; `packages/app/eslint.config.js` in 011 plan.md) and
  its `resolveJsonModule` tsconfig. The package is imported as
  `import domains from 'free-email-domains'` and turned into a `Set<string>`
  once at module load.
- Bundle cost: the JSON is about 290 KB (14,324 strings averaging about 18
  characters plus quotes and separators). Assumed acceptable inside the
  mobile bundle next to a 4,417-card content asset; measured in the build
  task and recorded in plan.md Claims. Fallback if it is not: a build step
  that writes the top 500 providers to `docs/design/` is not planned; the
  whole list is the point.
- Missing from the list are recent or niche providers; a work domain check
  on the device can therefore let a personal domain through. Accepted (spec
  Assumptions).

## 2. Civil-date arithmetic for the schedule

The schedule compares local days as calendar dates (spec FR-002; 005 edge
cases "Neither source derives a day from a timestamp"). `YYYY-MM-DD` strings
are turned into a day number with `Date.UTC(y, m - 1, d) / 86_400_000`, which
is exact for civil dates because UTC has no DST. Verified: the same technique
is what 005's Go side does with `civil` dates (`api/metrics.go` `doneRow`
comment, 005 data-model.md "Report model"); the JS form was checked in Node
(`Date.UTC(2027,2,28)-Date.UTC(2027,2,21)` = `604800000`), 2026-09-29.

`core` exports `localDay` and `endOfLocalDay` but no day-difference helper
(`packages/core/scripts/history.ts:10` imports only those two, 003 plan
Claims). 004 FR-001 (draft) will want one for the streak, in `core`. 006 keeps
a six-line helper inside `flows/doors.ts` rather than adding to `core` on a
guess; if 004 lands `daysBetween` in `core` first, 006 imports it (tasks.md
notes the swap).

## 3. Where the card sits on the Done screen

`apps/mobile/src/screens/Done.tsx:123-139` renders, top to bottom: the seal
(animated or static), `summary`, "done for today", "next session opens at";
the frame is `justifyContent: 'center'` with `gap: 12` (`:156`). 004 FR-010
(draft) adds the streak block with the uptime tick on this screen. Verified
2026-09-29.

With a card of four lines added, a centred column no longer fits a small
phone in every state (invite panel plus keyboard). The renderer wraps the
column in a `ScrollView` with `contentContainerStyle` keeping the centred
look when it fits and scrolling when it does not; the seal animation is
unaffected (it is a child, not the container). The card is the last child.
Assumed: no layout regression in `render-all` or the Maestro flows; checked
by 011 SC-003's regression net when 006 runs it.

## 4. The after-sign-in path and where the work-email step goes

Today `apps/mobile/App.tsx:156-181` (`afterSignIn`) runs `putMe`,
`captureInstallLinked`, `decideAfterSignIn`, then restore / keep-which /
upload, and ends with `setView(signinFrom)`; `afterKeep` (`:183-191`) ends
the keep-which branch the same way. 011 moves this into `useAfterSignIn.run()`
returning `'done' | 'keep_which'` (011 contracts/flows.ts:187-189) and keeps
the view machine in `App.tsx` (011 FR-018). Verified 2026-09-29.

006 therefore adds one pure decision, `workEmailDue(storage)` (true while
`kv.work_email_asked` is unset), and the client checks it at the two places
the path ends: after `run()` returns `'done'`, and in the keep-which
`onDone`. If due, the client shows the WorkEmail view and, when it closes,
goes to `signinFrom`. No 011 hook is changed. This matches ADR-0012
("clients own navigation").

The sign-in prompt (`App.tsx:194-200`, 003 FR-002) is untouched.

## 5. What 005 already tests and what the API accepts

- `apps/mobile/test/db.test.ts:57-58` imports and exercises
  `recordFakeDoorTap` and `recordInvite` (and, by the same block,
  `recordWorkDomain`): each inserts one `payer_signal` row with a UUID and
  `synced = 0`. Verified 2026-09-29.
- `apps/mobile/test/{account,app}.test.tsx:12-14,45-47` already mock the
  three functions, so the screens can be tested with `jest.fn()` counts.
  Verified 2026-09-29.
- `api/install.go:44-50`: `emailOK` is 3–254 characters with exactly one
  `@`; `domainOK` is 1–253 characters with no `@`; both are lower-cased by
  `lowerText` (`:52-57`) before insert. The device rules in spec FR-006 and
  FR-010 are a superset (they add "at least one `.` after the `@`"), so
  every 006 record passes. Verified 2026-09-29.
- `api/metrics_test.go:399-412` `TestPayerFigures` reads
  `f.Expected.Payer` from `cohort-60.json`; `payerRows()` (`:197-206`)
  builds `payerRow` values from fixture rows. A new test can build
  `[]payerRow` literals directly and call `payerFigures(rows, cohort)`
  without touching the fixture. Verified 2026-09-29.

## 6. Copy rules and the two skins

011 research.md section 7 sets the rule: Terminal values are lower-case shell
vocabulary; Plain values are sentence case with no shell word and no glyph
that needs a terminal to decode. Keys are dotted (`done.next`,
`signin.errCode`); placeholders are `{name}`. `field.emailPlaceholder`
(`you@example.com`) already exists and is reused for the invite field.
Verified: `specs/1-mvp/011-shared-layer/research.md:153-253`, 2026-09-29.

Words kept out of every 006 string (design memory `feedback_no_ai_look.md`;
007 FR-004; spec FR-016): "Unlock", "Upgrade", "Premium", exclamation marks,
emoji, "N people", countdowns, badges.

## 7. The reduced-motion and payoff interaction

The Done screen's payoff (dots flash, seal types on, about 1.2 s;
`Done.tsx:64-93`) runs on mount. The card has no animation and mounts with
the screen, below the fold when the keyboard is up. Under reduced motion the
static seal is used and the card is identical. No 006 timing is added to
`tokens.motion`. Verified: `Done.tsx:123-129`, 2026-09-29.

## 8. Test infrastructure available

- Shared package: Vitest 5.0.2, `renderHook` under `// @vitest-environment
  jsdom` for hook files, `test/fakes.ts` with an in-memory `StoragePort`
  (011 plan.md "Package layout", "Flows"). 006 extends the fake with the
  three record methods as recording stubs.
- Mobile: `jest-expo` with `node:sqlite` behind `expo-sqlite`, fetch mocked,
  `__mocks__/posthog-react-native.ts` throwing on any event outside 005's
  two (`:41-43`). Maestro 2.10.0 on the AVD `skillstreak`; emulator clock
  moves are the 005 pattern for multi-day checks (005 spec Claims, FR-003
  offline row).
- Go: `testing` with testcontainers Postgres for routes; pure tests for
  `metrics.go`. `TestInstall` (005 T-series) already sends each signal shape
  and asserts 200 or 400.

Verified: 011 plan.md Technical Context; 005 plan.md Technical Context and
"Test mock"; 2026-09-29.
