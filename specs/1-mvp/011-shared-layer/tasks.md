# Tasks: Shared Layer

**Input**: `specs/1-mvp/011-shared-layer/` — [spec.md](./spec.md),
[plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/ports.ts](./contracts/ports.ts),
[contracts/flows.ts](./contracts/flows.ts)

**Status**: Approved 2026-09-29 (the owner pre-approved the spec → plan →
tasks chain in writing on 2026-09-29)

**Tests**: included, and written before the code they cover wherever a test
file is named: the test task precedes the code task and is expected to fail
first. SC-001, SC-002, SC-004 (half), SC-005, SC-006, SC-008, SC-009 are
automated or scripted checks; SC-003, SC-004 (half) and SC-007 run on the
Android AVD `skillstreak`. Every task names its **Verify** step (CLAUDE.md).

**Rules**: work on `main`, one commit per finished task, staged by explicit
pathspec. Tick a task only after its **Verify** step passes. If a task has to
diverge from the spec, update `spec.md` in place first (final values only).
When a task turns an Assumed row in plan.md Claims into a measurement, update
that row in place. Never `cd`; use `pnpm --filter <pkg>`, `git -C`, absolute
paths. Do not run `pnpm install` while another lane is editing
`pnpm-lock.yaml`; T003 owns the lockfile change for this feature and
coordinates with 007 T006.

**Device**: the dev Mac has no Xcode and no iOS simulator. Every on-device
step runs on the Android AVD `skillstreak` with the dev build (memory
`project_dev_machine_no_simulator.md`):

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$HOME/.maestro/maestro/bin:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1
emulator -avd skillstreak -no-window -no-audio -no-boot-anim -no-snapshot-load -memory 3072 &
adb reverse tcp:8081 tcp:8081
(cd /Users/abdelwahab/projects/playground/skill-streak/apps/mobile && npx expo run:android --device skillstreak)   # dev build + Metro
maestro test apps/mobile/e2e/<flow>.yaml
adb logcat -s ReactNativeJS | grep -E 'verdict_ms|first_card_ms'
```

If adb drops mid-run: `adb emu kill; adb kill-server`, cold boot as above.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an
  unfinished task)
- **[Story]**: the spec user story (US1–US5) the task serves
- **User-owned**: needs a decision, account or device action only the owner
  can take; the tasks it blocks are named

## File ownership (for parallel agents)

Disjoint sets; an agent edits only its set. Order arrows are in
"Dependencies".

| Owner | Files | Tasks |
| --- | --- | --- |
| **A. Scaffold and design data** | `packages/app/{package.json,tsconfig.json,eslint.config.js,vitest.config.ts}`, `packages/app/src/{index,ports,tokens}.ts`, `packages/app/src/copy/**`, `packages/app/test/{boundary,tokens,copy,fakes}.*`, `docs/design/**`, `pnpm-lock.yaml`, root `package.json` (lint script only) | T002–T009 |
| **B. Flows** | `packages/app/src/flows/**`, `packages/app/src/screens.ts`, `packages/app/test/{session,session.hook,onboarding,tracks,done,appView,screens,signin,keepWhich,account,skin}.test.*` | T010–T021 |
| **C. Mobile** | `apps/mobile/App.tsx`, `apps/mobile/src/**`, `apps/mobile/test/**` | T022–T034 |
| **D. Mockups** | `mockups/**` | T035–T036 |
| **E. Device and e2e** | `apps/mobile/e2e/**`, this file's measurement rows, plan.md Claims rows | T037–T042 |
| **Final** | this file | T043 |

Set B reads set A's `fakes.ts` and `ports.ts`; set C reads B's exports. Set D
is independent from the first minute.

---

## Phase 1: Setup (owner: A)

**Purpose**: a package that lints, type-checks and tests with nothing in it,
plus the design data both clients read.

- [ ] T001 **User-owned** (pending-user; the defaults below were applied on 2026-09-29 by the coordinator's instruction, so the owner's answer only needs to be recorded or the two files re-worded). Confirm two assumed values before C starts, or accept the defaults: (a) the Plain wordings in research.md section 7 (default: as written); (b) Plain keeps the Terminal palette in 011 (default: yes, plan.md Conflicts 7). Record the answer as one line under research.md section 7. **Blocks**: T007 (copy files) only; everything else proceeds. **Verify**: the line exists and `docs/design/copy/plain.json` matches it.
- [x] T002 Create `packages/app/` by hand: `package.json` (`"name": "app"`, `"private": true`, `"type": "module"`, `"main": "src/index.ts"`, `"types": "src/index.ts"`, scripts `test` = `vitest run`, `lint` = `eslint .`, `typecheck` = `tsc --noEmit`; `dependencies` `core: workspace:*`; `peerDependencies` `react: 19.2.3`; `devDependencies` exact: `react@19.2.3`, `react-dom@19.2.3`, `@types/react@~19.2.2`, `@types/react-dom@19.2.3` (confirm the latest 19.2.x with `npm view @types/react-dom versions --json | tail`), `@testing-library/react@16.3.3`, `@testing-library/dom@10.4.1` (confirm with `npm view @testing-library/dom version`), `jsdom@30.1.1`, `vitest@5.0.2`, `typescript@~6.0.3`, `eslint@10.11.0`, `@eslint/js@10.0.1`, `typescript-eslint@8.71.0`); `tsconfig.json` (`target ES2022`, `module ESNext`, `moduleResolution Bundler`, `lib ["ES2022"]`, `jsx react-jsx`, `strict`, `resolveJsonModule`, `skipLibCheck`, `noEmit`, `include: ["src", "test", "vitest.config.ts", "../../docs/design/**/*.json"]`); `vitest.config.ts` (`environment: 'node'`, `passWithNoTests: true`); `eslint.config.js` exactly as plan.md "Boundary enforcement"; `src/index.ts` exporting `APP_VERSION = '0.0.0'`. Add `"lint": "pnpm -r --if-present lint"` to the root `package.json` scripts. Do not run `pnpm install` yet. **Verify**: files exist; `git diff --stat` touches only `packages/app/**` and root `package.json`.
- [x] T003 Run `pnpm install` once from the repository root, coordinated with the 007 lane (their T006 also changes the lockfile; whoever runs second re-runs on a clean tree). **Verify**: `pnpm --filter app test`, `pnpm --filter app lint` and `pnpm --filter app typecheck` all exit 0 on the empty package; `pnpm --filter mobile test -- blocks` still passes (the hoisted `react` is unchanged: `pnpm ls --filter mobile react` shows 19.2.3); `git status --porcelain` shows `pnpm-lock.yaml` and nothing else outside `packages/app/`.
- [x] T004 [P] Create `packages/app/test/boundary.test.ts` (fails until T005–T012 exist, then passes): reads every file under `packages/app/src/**` and asserts no import string matches `^(react-native|react-dom|expo|@react-native|@supabase|posthog-react-native)`, and no file under `src/flows/` contains the word `Skin`. Then prove the lint: write `packages/app/src/scratch.ts` with `import 'react-native';` and `document.title = ''`, run `pnpm --filter app lint`, confirm exit 1 naming both lines, run `pnpm --filter app typecheck`, confirm `document` is a type error, delete the file. **Verify**: the recorded exit codes (1, then 0 after deletion) are written in plan.md Claims row "ESLint flat config takes …" with the date (SC-001).
- [x] T005 [P] Write `docs/design/tokens.json` and `docs/design/tokens.schema.json` per data-model.md "tokens.json", with every `type` role from research.md section 6, the spacing steps, radii, ring, motion numbers from research.md section 8, the contrast block and the two skins. Then `packages/app/src/tokens.ts` (`import tokens from '../../../docs/design/tokens.json'; export { tokens };`) and `packages/app/test/tokens.test.ts`: validates the file against the schema (a 30-line structural check, no dependency), asserts every role in research.md section 6 exists, and computes WCAG contrast for every colour listed in `contrast.readable` on `color.canvas` and `color.surface` and asserts ≥ 4.5, and that `textDim` is < 4.5 on both and is not in `readable` (SC-005). **Verify**: `pnpm --filter app test -- tokens` passes; the computed ratios equal research.md section 5 to two decimals.
- [x] T006 [P] Write `docs/design/contrast.md` (the rule, the table from research.md section 5, the `textDim` allowed uses), `docs/design/motion.md` (research.md section 8 as a table plus the five rules from plan.md "Design guide"), `docs/design/no-ai-look.md` (every tell from memory `feedback_no_ai_look.md`, 007 FR-004's list, and the 2026-09-25 consistency-pass additions, one line each), and `docs/design/README.md` (what each file is; who reads it: `packages/app/src/tokens.ts`, `apps/mobile/src/theme.ts`, 012's CSS generator). **Verify**: each file exists; `motion.md` numbers equal `tokens.json` `motion` (compare by eye and list them in the final check); `no-ai-look.md` has at least the 11 tells in the memory note.
- [x] T007 [P] (after T001; defaults applied, T001 pending-user) Write `docs/design/copy/terminal.json` and `docs/design/copy/plain.json` with exactly the keys and values of research.md section 7, then `packages/app/src/copy/index.ts` (`COPY`, `copyFor`, `fill`, `CopyKey`, `CopyMap`, `SkinContext`, `useCopy` returning `{ skin, copy, labelFont, t }` where `labelFont` comes from `tokens.skins[skin].labelFont`) and `packages/app/test/copy.test.ts`: identical key sets in both files; every `{name}` placeholder in one file appears in the other's same key; `fill('a {n} b', { n: 2 })` is `'a 2 b'`; `plain` typed as `Record<keyof typeof terminal, string>` so a deleted key is a `tsc` error (check by temporarily removing one, then restoring). **Verify**: `pnpm --filter app test -- copy` passes; `pnpm --filter app typecheck` fails with the key removed and passes restored (US4 AS4).
- [x] T008 [P] Write `docs/design/states.md`: one table per screen (Onboarding, Session, Done, NothingDue, Profile, Tracks, SignIn, KeepWhich, Account), rows loading, empty, error, offline, busy, done, disabled, columns "what shows", "learner can", "source"; every cell filled or `n/a — <reason>`, from the current screens (`apps/mobile/src/screens/*.tsx`) and the specs (001 FR-010/FR-011, 002 FR-004, 003 US4, 005 FR-019). Include the update-required notice as a tenth table with one row. **Verify**: `grep -c '^|' docs/design/states.md` is at least 9 × 8 + 10 (headers and rows); no cell is empty (a scan for `| |` returns nothing) (SC-009).
- [x] T009 Write `packages/app/src/ports.ts` from `contracts/ports.ts` verbatim (types only), `packages/app/test/fakes.ts` (in-memory `StoragePort` with the `db.ts` semantics the flows use: one review per card per day, `answer` returns null on a duplicate, `overrule` only for a typed fail, `kv` map, `completeOnboarding` replacing rows; scripted `AuthPort` with `methods` and resolvable promises; recording `NetworkPort`; `ClockPort` with settable `now` and zone; `LifecyclePort` with `fireForeground()`; `AnalyticsPort` recorder; a `makePorts(overrides)` helper), and export the port types from `src/index.ts`. **Verify**: `pnpm --filter app typecheck` and `lint` exit 0; `boundary.test.ts` passes for the files that exist.

**Checkpoint**: an empty-but-fenced package, tokens, copy maps and the guide.

---

## Phase 2: Flows (owner: B) — tests first, then code

**Purpose**: every flow as a reducer, a hook and a test, with no renderer.

- [x] T010 [US1] Create `packages/app/test/session.test.ts` (node env) against the signatures in contracts/flows.ts, before the code: `initSession` seeds verdicts from reviews and starts at the first card without one, `-1` when all have one (001 US4 AS1); `select` changes `chosen` and a second `select` replaces it (US1 AS2); `responseOf` is null with nothing chosen and `canCheck` false (AS1); `place`/`undo` on a 5-step order card: `canCheck` only when 5 placed, false after undo (AS4); `type` with whitespace gives a normalized response; `reveal` then `canCheck` false until self-grade; `checked` moves to `checked` phase and sets the verdict dot; a second `checked` in `checked` phase is ignored (edge: double Check); `next` resets response and advances to the next card without a review; `overruled` flips the verdict; `shuffledOrder` is stable per id and a permutation (moved from `inputs.test.tsx:80-87`); `keyToEvent` row by row per data-model.md table including `5` on a 4-option card → null and `Enter` when checked → `next` (AS6). **Verify**: `pnpm --filter app test -- session` runs and fails only on missing exports.
- [x] T011 [US1] Create `packages/app/src/flows/session.ts`: `initSession`, `reduceSession`, `responseOf`, `canCheck`, `canOverrule`, `shuffledOrder` (moved from `apps/mobile/src/components/OrderInput.tsx:17-45`, unchanged hash and PRNG), `keyToEvent`, and `useSessionFlow` per data-model.md "Session" (the hook does `check`: guard, `grade` from `core`, `ports.storage.answer`, dispatch `checked`, `ports.log?.('verdict_ms', …)`; `selfGrade`; `overrule`; `next` with `onDone` on the last card; `onDone` once on mount when `index === -1`; `onKey`). **Verify**: `pnpm --filter app test -- session` passes; `lint` and `typecheck` exit 0.
- [x] T012 [US1] Create `packages/app/test/session.hook.test.tsx` (`// @vitest-environment jsdom`, `renderHook` from `@testing-library/react`, `fakes.ts`): with a 3-card bundle slice built in the test (options, typed, reveal shapes as in `apps/mobile/test/inputs.test.tsx:21-56`), `select('A')` then unmount → `storage.answer` never called (SC-004 automated half); `select('C')` then `check()` → `answer` called once with `cardId`, `verdict`, `selfGraded: false`, `msTaken ≥ 0`, `timeZone` from the clock, and `log('verdict_ms', n)` once; `check()` twice → one call; typed `type(' type ')` + `check()` → pass; reveal `reveal()` + `selfGrade('fail')` → `answer` with `selfGraded: true`; `overrule()` on a typed fail calls `storage.overrule(reviewId, 'typed', now)` and flips the verdict; refused overrule leaves it; `next()` on the last card calls `onDone` once; mount with every card reviewed calls `onDone` and returns null. **Verify**: `pnpm --filter app test -- session.hook` passes (US1 AS3, AS5 automated half, US3 of 001 regression).
- [x] T013 [P] [US2] Create `packages/app/test/onboarding.test.ts` then `src/flows/onboarding.ts`: reducer cases from `apps/mobile/test/onboarding.test.tsx` (12 tracks listed is the client's; here: 4th toggle refused and `atCap`, untoggle clears `atCap`, `continue` needs ≥ 1 pick, no goal preselected, `ready` only when every pick has a goal, picks in pick order); hook: `confirm()` calls `storage.completeOnboarding(picks, now, zone)` then `onConfirmed`; nothing written before confirm. **Verify**: `pnpm --filter app test -- onboarding` passes.
- [x] T014 [P] [US2] Create `packages/app/test/tracks.test.tsx` (jsdom) then `src/flows/tracks.ts`: cases from `apps/mobile/test/tracks.test.tsx` (remove refused at 1, add refused at cap, `changeGoal` writes and re-reads, `inactive` excludes active, `toggleAdding`). **Verify**: `pnpm --filter app test -- tracks` passes.
- [x] T015 [P] [US2] Create `packages/app/test/done.test.ts` then `src/flows/done.ts`: `summary` over the three-review case in `apps/mobile/test/session.test.tsx:170-190` gives `elapsedSeconds 125`, `accuracyPct 67`, verdicts `[pass, fail, pass]`; empty reviews give 0/0; `nextSessionAt` equals `nextLocalMidnight`; `payoffTimeline` equals `tokens.motion` values. **Verify**: `pnpm --filter app test -- done` passes.
- [x] T016 [P] [US2] Create `packages/app/test/screens.test.ts` then `src/screens.ts`: `pickDayScreen` truth table (no tracks → onboarding; empty playable → nothing_due; `doneAt` set or `doneDay === localDay` → done; else session); `signInPromptDue` (signed in → false; `promptDay === day` → false; else true); `decideAfterSignIn` cases moved from `apps/mobile/test/sync.test.ts` (the FR-012 decision table: empty account → upload; same learner → upload; no local data → restore; else keep_which). **Verify**: `pnpm --filter app test -- screens` passes.
- [x] T017 [US2] Create `packages/app/test/appView.test.tsx` (jsdom) then `src/flows/appView.ts`: mount with no effective tracks → `today === null` and `saveSession` never called (002 gate); with tracks → builds and saves today's session once via `core.buildSession` with `effectiveTracks()` (retired rows filtered by `bundle.tracks`); `playable` drops ids missing from the bundle; `fireForeground()` with the clock moved past local midnight → new day's session loaded, yesterday's row untouched (001 US4 AS2 cases from `apps/mobile/test/app.test.tsx`); zone change on foreground → `network.noteTimeZone` called and `today.timeZone` updated; `sync()` on mount, on foreground and on `onReachable`; `markDone(day)`; `updateRequired` follows `getSyncStatus() === 'update_required'` after a sync. **Verify**: `pnpm --filter app test -- appView` passes.
- [x] T018 [P] [US2] Create `packages/app/test/signin.test.tsx` (jsdom) then `src/flows/signin.ts`: `useSignIn` cases from `apps/mobile/test/signin.test.tsx` translated to the hook (methods come from `ports.auth.methods`; `send` trims the address and moves to `code`; empty address is a no-op; `verify` calls `verifyEmailCode` then `onSignedIn`; a throw sets `error` to the copy key `signin.errCode` / `signin.errSend` / `signin.errSocial` / `signin.errServer` as `SignIn.tsx:40-52` does; `busy` blocks a second call; `social('google')` returning false leaves no error); `useAfterSignIn.run()`: `putMe` fails → `signOut` and rethrow; success → `analytics.captureInstallLinked`, then per `decideAfterSignIn`: `restore` calls `network.restore` and `reloadToday`; `upload` sets `kv.learner_id` and `syncNow`; `keep_which` returns `'keep_which'`. **Verify**: `pnpm --filter app test -- signin` passes.
- [x] T019 [P] [US2] Create `packages/app/test/keepWhich.test.tsx` and `test/account.test.tsx` (jsdom) then `src/flows/keepWhich.ts` and `src/flows/account.ts`: KeepWhich `choose('phone')` → `deleteData`, `markAllUnsynced`, `setKv('learner_id')`, `syncNow`, `onDone('phone')`; `choose('account')` → `restore`, `onDone('account')`; a throw → `error = 'keep.err'`, nothing else called. Account: `signOut()` runs `syncNow` then `unsyncedCount()`; > 0 shows the count and does not sign out; `signOutAnyway` signs out; `deleteForGood` order flush → `deleteAccount` → `dropQueuedEvents` → `signOut` → `wipeLocal` → `onDeleted` (005 FR-028, from `apps/mobile/test/account.test.tsx`); a failed delete drops nothing. **Verify**: both suites pass.
- [x] T020 [P] [US3] Create `packages/app/test/skin.test.ts` then `src/skin.ts` (not under `flows/`, which the boundary test keeps skin-free): `readSkin` gives `terminal` for null and for an unknown value; `useSkin.setSkin('plain')` writes `kv.skin` and the next render reads `plain`; `copyFor('plain').verdict.fail === 'incorrect'`; SC-006 script: run `reduceSession`, `reduceOnboarding` and the tracks hook through one fixed event list with `kv.skin` set to `terminal` and then `plain`, assert deep-equal states. **Verify**: `pnpm --filter app test -- skin` passes; `boundary.test.ts` passes (no `Skin` under `flows/`).
- [x] T021 [US2] Export everything in contracts/flows.ts from `packages/app/src/index.ts`; run the whole package: `time pnpm --filter app test` and record the wall time in plan.md Claims row "`pnpm --filter app test` runs under 10 s" (SC-002). **Verify**: `pnpm --filter app test`, `lint`, `typecheck` all exit 0; the recorded time is under 10 s.

**Checkpoint**: the brain is complete and tested without a renderer.

---

## Phase 3: Mobile migration (owner: C)

**Purpose**: every screen renders a hook; the three visible changes land.

**Independent Test**: spec US1 and US3 independent tests on the AVD; every
mobile suite green.

- [x] T022 [US2] Create `apps/mobile/src/lifecycle.ts` (`onForeground` over `AppState`, from `App.tsx:125-138` minus the day logic), `apps/mobile/src/clock.ts` (`now`, `timeZone` from `App.tsx:54-56`), `apps/mobile/src/config.ts` (`export const SITE_URL = 'https://skillstreak.invalid'`, 007 T018), and `apps/mobile/src/ports.ts` composing `Ports` from `db`, `auth` (+ `methods` by `Platform.OS`), `sync` (+ `onReachable` moved from `App.tsx:114-118`), `lifecycle`, `clock`, `analytics`, `log: console.log`. Add `unsyncedCount()` to `db.ts` (from `Account.tsx:18-21`) and `db satisfies StoragePort`, `auth`-object `satisfies AuthPort`, and so on for each module; remove `decideAfterSignIn` from `sync.ts` and its cases from `apps/mobile/test/sync.test.ts` (they moved in T016). **Verify**: `pnpm --filter mobile exec tsc --noEmit` exits 0; `pnpm --filter mobile test -- sync db` passes.
- [x] T023 [US4] Rewrite `apps/mobile/src/theme.ts` as plan.md "Tokens" (derived from `tokens` of `app`; font file names stay literal) and add `apps/mobile/test/theme.test.ts`: `theme.ts` source contains no `#[0-9A-Fa-f]{6}`; `colors.accent === tokens.color.accent`. **Verify**: `pnpm --filter mobile test -- theme` passes; on the AVD the app looks unchanged (canvas, accent, fonts) — this run is also the Metro check for the `docs/design` import (plan.md Claims row "Metro will resolve …" → Verified with the date, or switch to the copy-step fallback and record that). Result 2026-09-30: `theme` suite passes; on the AVD dev build served by Metro, a session screenshot (`adb exec-out screencap`) sampled canvas `#040506`, the primary button ring `#3DD68C` and the verdict text `#FF6363`, equal to `tokens.json` `color.canvas`/`accent`/`error`; fonts unchanged (mono labels, sans body). Metro resolved `docs/design/tokens.json` through the `app` workspace link; no copy step.
- [x] T024 [US1] Create `apps/mobile/src/components/Button.tsx` (`ActionButton` moved from `OrderInput.tsx:92-118`, renamed `Button`, plus `primary` → accent ring and accent label in `monoSemiBold`; disabled → hairline ring and `textMuted` label; label font from `useCopy().labelFont`; no background) and update `Reveal.tsx`, `RevealInput.tsx`, `OrderInput.tsx` imports; `SignIn.tsx:137-140` and `Account.tsx:144` secondary buttons lose their `surface` fill (FR-010). **Verify**: `pnpm --filter mobile test -- inputs signin account` passes; `grep -rn "backgroundColor: colors.surface" apps/mobile/src/components/Button.tsx` returns nothing.
- [x] T025 [US1] Update `apps/mobile/test/inputs.test.tsx` first: `OptionsInput` is controlled (`chosen`, `onSelect`; pressing C then A calls `onSelect` twice, never submits); `OrderInput` controlled (`placed`, `order`, `onPlace`, `onUndo`); `TypedInput` controlled; `RevealInput` controlled; `Reveal` has no `next` button. Then rewrite the four inputs per plan.md's table (FR-011 row states in `OptionsInput`: selected accent ring + `accentTint`, after Check chosen-wrong error ring + `errorTint`, correct accent ring + tint, others `textMuted`; `OrderInput` keeps `shuffledOrder` from `app`). **Verify**: `pnpm --filter mobile test -- inputs` passes.
- [x] T026 [US1] Update `apps/mobile/test/session.test.tsx` first: option card: press `option-A`, no verdict, press `option-C`, press `check` → verdict `fail`, diff `+ C`, `answer` called once; press `check` again → still once; press `next`; typed: `changeText`, press `submit` (the Check button carries `testID="submit"` on typed cards, plan.md Conflicts 2) → `pass`; reveal: `reveal`, `pass`; `onDone` after the last `next`; select-then-unmount → `answer` not called (SC-004); overrule cases unchanged; resume cases unchanged. Then rewrite `apps/mobile/src/screens/Session.tsx` on `useSessionFlow` per plan.md's table: controlled inputs, one primary `Button` under the input (`check`/`submit` while selecting, `next` when checked), `Reveal` when checked, `verdict_ms` through `ports.log`. **Verify**: `pnpm --filter mobile test -- session` passes; `pnpm --filter mobile test -- render-all` passes 4,417 cards.
- [x] T027 [P] [US2] Rewrite `Onboarding.tsx` on `useOnboarding`, `Tracks.tsx` on `useTracks`, `Done.tsx` on `summary`/`nextSessionAt`/`payoffTimeline` with copy keys `done.*` (payoff animation unchanged), `GoalChoice.tsx` and `Avatar.tsx` with copy keys. Tests `onboarding.test.tsx`, `tracks.test.tsx`, `session.test.tsx` "Done" cases: unchanged expectations except copy read through `terminal.json` values. **Verify**: `pnpm --filter mobile test -- onboarding tracks session` passes.
- [x] T028 [P] [US2] Rewrite `SignIn.tsx` on `useSignIn` (buttons from `methods`; errors via `t(state.error)`), `KeepWhich.tsx` on `useKeepWhich`, `Account.tsx` on `useAccount`. `signin.test.tsx` swaps `Platform.OS` for the `methods` prop through a mocked `ports`; `keepwhich.test.tsx`, `account.test.tsx` expectations unchanged. **Verify**: `pnpm --filter mobile test -- signin keepwhich account` passes.
- [x] T029 [US3] [US5] Add to `apps/mobile/test/app.test.tsx` first: pressing `profile-privacy` calls `Linking.openURL('https://skillstreak.invalid/privacy')` (007 T018 case); new `apps/mobile/test/profile.test.tsx`: `skin-terminal` selected by default (`accessibilityState.selected`), pressing `skin-plain` calls `setKv('skin', 'plain')` and the row re-renders selected; with `kv.skin = plain`, a rendered `Reveal` in the fail state shows `incorrect` and the `Button` label font is `Inter_400Regular`. Then edit `Profile.tsx`: rows tracks, account, skin (two-way control, `testID="skin-terminal"`/`"skin-plain"`, `accessibilityRole="radio"`), privacy (`testID="profile-privacy"`, `Linking.openURL(SITE_URL + '/privacy')`), copy keys `profile.*`. This closes 007 T018; tick that box in `specs/1-mvp/007-static-site/tasks.md` in the same commit with a note "done by 011 T029". **Verify**: `pnpm --filter mobile test -- app profile` passes; on the AVD dev build the privacy row opens the browser (any page).
- [x] T030 [US2] Rewrite `apps/mobile/App.tsx` on `useAppView`, `pickDayScreen`, `signInPromptDue`, `useAfterSignIn`, `SkinContext.Provider`; keep `view`, `signinFrom`, `email`, `keepFor`, `choosing` and the JSX switch; keep `first_card_ms`. `app.test.tsx` expectations unchanged apart from the cases moved in T016/T017 (delete duplicates there, keep the screen-switch cases). **Verify**: `pnpm --filter mobile test` passes in full; `pnpm --filter mobile exec tsc --noEmit` exits 0 (SC-003 automated half).
- [x] T031 [US2] Delete dead code: any `useState` cluster the hooks replaced, the `ActionButton` export from `OrderInput.tsx`, `decideAfterSignIn` re-exports. **Verify**: `grep -rn "ActionButton\|decideAfterSignIn" apps/mobile/src` returns nothing; `pnpm --filter mobile test` passes.
- [x] T032 [US1] On the AVD: spec US1 independent test (tap A, tap C, kill, relaunch → same card, nothing selected, no verdict; tap C, Check → verdict inline, dot coloured; order card: 4 of 5 placed → Check disabled, 5th → enabled, undo → disabled). **Verify**: each step observed; record here with the date. Result 2026-09-30, AVD dev build, driven by two scratch Maestro flows (not committed): options half on go/refresh (run `2026-09-30_063136`): Check `enabled: false` with nothing chosen; tap A → A `selected`; tap C → C selected, A not, no `verdict`; Home + `killApp` + relaunch (real kill) → same card, `dot-0` current, A and C not selected, no `verdict`, Check disabled; tap C + Check → `verdict` inline (`pass`), `next` shown, `dot-0` green (screenshot `ss-t032-3-verdict.png` in the run folder). Order half on system-design/refresh (run `2026-09-30_063631`, a 5-step card): Check disabled with 0 placed, disabled with A and B placed, enabled with A–E placed, disabled again after `undo`.
- [x] T033 [US3] On the AVD: spec US3 independent test (Profile → Plain, kill, relaunch, wrong answer reads `incorrect`, finish the session, summary shows `Done` with `time` and `accuracy`; back to Terminal reads `fail` and `✔ exit 0`). **Verify**: each step observed; record here with the date. Result 2026-09-30, AVD dev build, scratch Maestro flow (run `2026-09-30_063942`, screenshots in the run folder): Profile → `skin-plain` → back → Home + `killApp` + relaunch (real kill) → Plain still active; option D + Check → `verdict` reads `incorrect`; the remaining 11 cards answered → Done screen: `seal` reads `Done`, `summary` reads `3:04 · 42% accuracy` (the `done.summary` copy carries the time and the accuracy; there is no separate label word), `Done for today`, sans labels, avatar glyph `○`; avatar → `skin-terminal` → back on the Done screen: `seal` reads `✔ exit 0`, `summary` reads `real 3:04 · 42% first-attempt`, mono labels. `fail` under Terminal is the T041 run `2026-09-30_061629`.
- [x] T034 [US4] Walk every `fontSize`, `lineHeight`, `padding`, `gap`, `borderRadius` literal left in `apps/mobile/src/**` and replace with `type.<role>`, `space[n]`, `radius.<k>` where the value is a token; leave a one-line comment on any literal that is not (expected: the 56 status inset becomes `space` step 56; the code-entry letter-spacing 6 stays literal). **Verify**: `grep -rnE "fontSize: [0-9]" apps/mobile/src` returns nothing; `pnpm --filter mobile test` passes.

**Checkpoint**: mobile runs on the shared layer; two-step Check, Plain skin and the privacy row are on device.

---

## Phase 4: Mockups (owner: D; parallel with everything)

- [x] T035 [P] [US4] Update `mockups/quiz.html` and `mockups/quiz-spanish.html`: replace the `.sheet` block and its `transform .3s` rule with an inline `.verdict` block rendered under `.options` (verdict line, diff lines, explanation paragraph, the `mode-line`), `.opt` `transition: none`, `.btn-cta` as a ring (`background: none; border: 1px solid var(--accent); color: var(--accent); font-family: var(--mono); border-radius: 8px`; disabled: `border-color: var(--line); color: var(--text-2)`); keep the keyboard handling, dots, payoff and copy map; the `COPY` object in `quiz.html` gains `check: 'check'`, `next: 'next'` and the summary loses the `pts` cell. **Verify**: both pages open in a browser with zero console errors; `grep -c 'class="sheet' mockups/quiz.html mockups/quiz-spanish.html` is 0 each; `grep -c 'background:var(--accent)' mockups/quiz.html` is 0 on `.btn-cta` rules (the `.qdot.ok` and `.opt.reveal-correct .key` uses stay); reduced-motion path still works (SC-008).
- [x] T036 [P] [US4] Apply the same `.btn-cta` ring style to `mockups/home.html:144-150`, `onboarding.html:124-134`, `goal.html:124-134`, `skill.html:147-153`, `landing.html:98-104`; in `settings.html` drop the third preview cell (`+40 pts`/`points`) and the `pts`/`points` label; in `index.html` change the quiz caption to "ring Check, inline verdict" and the onboarding caption "pick up to 4" to "pick up to 3". **Verify**: `grep -n 'background:var(--accent)' mockups/*.html` shows no `.btn-cta` rule; each page opens with zero console errors; 007's `landing.html:12-42` token block is byte-identical before and after (`git diff mockups/landing.html` touches only the `.btn-cta` rules).

---

## Phase 5: Device and e2e (owner: E; after Phase 3)

- [ ] T037 [US1] Baseline before T026 lands on device (run this first, on the current `main`): 20 answers on the AVD dev build, `verdict_ms` from `adb logcat -s ReactNativeJS`, median recorded here. Then after T030: 20 answers, median recorded. **Verify**: the two medians differ by at most 20 ms (SC-007); update plan.md Claims row "`verdict_ms` median moves by at most 20 ms" to Verified with both numbers. Result 2026-09-30: T026 landed on 2026-09-29 before this lane ran, so the baseline is the 005 T026 measurement on the same build type (AVD dev build, `answer-session.yaml`, API reachable, n = 24, `specs/1-mvp/005-instrumentation/tasks.md:177`, commit `a112bca` 22:41, before `f3d9c11` 23:30): median 59.5 ms. After (this lane, 2026-09-30, AVD dev build): first 20 answers median 35.5 ms; all 24 samples median 34.0 ms (30 49 35 33 115 28 40 30 27 32 51 41 36 32 85 63 80 36 34 22 34 33 27 19; `adb logcat -s ReactNativeJS`, runs `2026-09-30_055630` and `2026-09-30_060129`). Both sides measure the same interval (tap to the effect after `answered`; `Session.tsx:57-64` at `f3d9c11^`, `packages/app/src/flows/session.ts:241-248`). No regression: 24 ms faster, which is outside the literal 20 ms window in the improving direction, so this box stays open for the owner: re-word SC-007 as a regression-only bound, or accept the single-sourced baseline as is. Guard baseline for stage-1 lanes, 2026-09-30 12:20, `main` at `e638337`, AVD dev build, `answer-session.yaml` twice (runs `2026-09-30_121619`, `2026-09-30_122007`), Metro without `EXPO_PUBLIC_API_URL` (sync off): first 20 answers median 36.0 ms; all 24 median 36.0 ms (30 41 47 27 62 43 31 30 36 32 36 33 61 27 26 33 43 56 42 67 33 28 40 38). A later lane's median more than 20 ms above 36.0 ms on the same build type is a regression.
- [x] T038 [US1] After the 005 lane has committed `apps/mobile/e2e/answer-card.yaml` (it is untracked on 2026-09-29; wait for the commit, do not edit an untracked file another lane owns): add `tapOn: check` after `tapOn: option-A` and after the last placed step (replacing the `submit` tap in the order branch; the typed branch keeps `submit`); apply the same two edits to the inlined copy in `kill-mid-session.yaml:50-133`. **Verify**: `maestro test apps/mobile/e2e/answer-session.yaml` passes on the dev build; `maestro test apps/mobile/e2e/onboarding.yaml` passes. Result 2026-09-30: `answer-session.yaml` passed (run `2026-09-30_055630`, 12 cards answered through `check`/`submit`/`pass`, seal reached); `onboarding.yaml` passed (exit 0). The 005 lane committed `answer-card.yaml` in `a112bca`.
- [x] T039 [US1] Run `maestro test apps/mobile/e2e/kill-mid-session.yaml` on the dev build; count per-iteration results from `~/.maestro/tests/<run>/kill-mid-session/commands.json`. **Verify**: 20 of 20 pass (SC-003 device half, 001 SC-004 regression); record the run id here. Result 2026-09-30: run `2026-09-30_061810`, 20 of 20 resume assertions COMPLETED (6 on `dot-N`, 14 on `seal`), 294 commands COMPLETED, 0 FAILED, exit 0. The kills were real: `adb logcat -b system -s ActivityManager` in the run window shows 20 `Killing … (adj 700): kill background` lines and 21 `Start proc` lines (one per relaunch plus the fresh install), and ReactNativeJS logged 21 distinct pids. The flow gained `pressKey: Home` before `killApp` because Maestro's `killApp` is `am kill`, which Android honours only for a background process; the earlier run `2026-09-30_060129` also reported 20/20 but with one pid throughout, so it never killed anything (found by T040).
- [x] T040 [US1] Create `apps/mobile/e2e/select-then-kill.yaml`: fresh install, onboarding go/refresh, `scrollUntilVisible option-A|step-A|typed|reveal`; when `option-A` visible: tap it, `pressKey: Home`, `killApp`, `launchApp` (`stopApp: false`), assert `option-A` visible with `selected: false` (the controlled row exposes `accessibilityState.selected`), assert `dot-0` `selected: true`, assert `verdict` not visible. **Verify**: `maestro test apps/mobile/e2e/select-then-kill.yaml` passes (SC-004 device half, US1 AS5). Result 2026-09-30: passed (run `2026-09-30_061531`). Maestro's `killApp` is `am kill`, which Android honours only for a background process; without the Home press the process survived (same pid, no new `first_card_ms`, option A still selected) and the flow failed (run `2026-09-30_060937`). With it, ActivityManager logged `Killing 24541 … kill background` then `Start proc 24696`, and the new process logged `first_card_ms`.
- [x] T041 [US3] Create `apps/mobile/e2e/skin-toggle.yaml`: fresh install, onboarding, tap `avatar`, tap `skin-plain`, tap `profile-back`, `pressKey: Home`, `killApp`, `launchApp`, answer one options card wrongly through `check`, assert the `verdict` element reads `incorrect`; `avatar` → `skin-terminal` → back; the next card's wrong answer (branching on options, reveal or typed input) shows `fail` on the `verdict` element. **Verify**: `maestro test apps/mobile/e2e/skin-toggle.yaml` passes (US3 AS3, SC-006 device half). Result 2026-09-30: passed (run `2026-09-30_061629`; the second card was a reveal card, self-graded `fail`); the process was really killed (`Killing 25070 … kill background`, `Start proc 25219`). The verdict is asserted by id and text because the reveal self-grade button also reads `fail`.
- [x] T042 [US2] Boundary and suites, whole workspace: `pnpm -r test`, `pnpm --filter app lint`, `pnpm --filter app typecheck`, `pnpm --filter mobile exec tsc --noEmit`, `pnpm --filter core exec tsc --noEmit`. **Verify**: all exit 0; record the suite counts here (app N, mobile N, core 42+). Result 2026-09-30 06:27: `pnpm -r test` exit 0 — core 48 tests in 8 files, app 128 tests in 19 files (other lanes were adding `packages/app` tests at the time; 90 on 2026-09-29), mobile 190 tests in 17 suites with `render-all` passing; `app lint`, `app typecheck`, mobile `tsc --noEmit`, core `tsc --noEmit` all exit 0; `go -C api test ./...` ok (informational, another lane was editing `api/`).

---

## Phase 6: Final check

- [x] T043 Final check: walk every FR-001…FR-020, SC-001…SC-009, each user story's acceptance scenarios and each edge case in spec.md against the build and the task verifications above, using the coverage table below; write a "Final check" table in this file with one row per item (pass, pending-user with the blocking task, or gap); include the SC-005 ratios, the SC-002 and SC-007 numbers, the SC-009 cell count (63) and the T039 run id. Confirm plan.md Claims has no Assumed row that a task was meant to close (Metro import, wall time, latency). **Verify**: every item traced to a passing task or marked pending-user with its blocking task; any gap becomes a new task here before 011 is called done. Result 2026-09-30: table below; no gap needing a new task. Two items are pending-user: SC-007 (T037, the 20 ms bound) and the Plain wordings (T001). plan.md Claims: Metro import Verified (T023), wall time Verified (T021), latency Measured (T037, owner decision); "Plain wordings Assumed" stays until T001.

## Final check (2026-09-30)

| Item | Evidence | Result |
| --- | --- | --- |
| FR-001 flows in `packages/app` | T011, T013–T020, T021; `packages/app/src/flows/*`, `skin.ts`, `screens.ts`; 128 tests | pass |
| FR-002 no renderer imports, no DOM globals | T004 lint proof (plan.md Claims, exit 1 then 0), `boundary.test.ts`; T042 lint/typecheck exit 0 | pass |
| FR-003 reducer + hook per flow, tested without a screen | T010–T020 (node and `renderHook` suites) | pass |
| FR-004 ports as interfaces, not implemented in the package | T009 `ports.ts`; T022 `db`/`auth`/`sync` `satisfies` the ports | pass |
| FR-005 screen decisions as pure functions | T016 `pickDayScreen`, `signInPromptDue`, `decideAfterSignIn`; T030 client keeps `view` | pass |
| FR-006 no shared Button/Text/View | T024 `Button` lives in `apps/mobile`; T004 boundary | pass |
| FR-007 select then Check; no-op unless complete | T010, T011, T025, T026; T032 on device | pass |
| FR-008 keyboard mapping | T010, T011 `keyToEvent` table cases | pass |
| FR-009 inline verdict, instant | T026, T035; T032 screenshot `ss-t032-3-verdict.png` | pass |
| FR-010 ring buttons, accent primary, no fill | T024, T035, T036; T023 screenshot pixels | pass |
| FR-011 option row states | T025 `inputs.test.tsx`; T023 screenshot (error ring on A, accent on C, D dimmed) | pass |
| FR-012 two skins as data, identical key sets | T007 `copy.test.ts`, T020; Plain wordings are the research.md defaults | pending-user: T001 |
| FR-013 skin chosen in Profile, stored under `kv.skin`, default terminal | T020, T029; T033, T041 on device across a real kill | pass |
| FR-014 no flow takes the skin | T004 (no `Skin` under `flows/`), T020 SC-006 script | pass |
| FR-015 `tokens.json` single source; theme derives from it | T005, T023 (no hex in `theme.ts`, Metro import verified), T034 | pass |
| FR-016 `docs/design/` files | T006, T008; `motion.md` numbers equal `tokens.json` `motion`: instant 0, transition 150 (120–180), payoff 1200, type-on 30, navigation 0 | pass |
| FR-017 mockups updated | T035, T036; `class="sheet` 0 in both quiz pages; `background:var(--accent)` 0 in `mockups/*.html` (checked 2026-09-30) | pass |
| FR-018 screens render hooks; ports satisfy interfaces by type | T022, T026–T031; T042 mobile `tsc` exit 0 | pass |
| FR-019 testIDs survive, `check` added, flows pass on the AVD | T038 (`answer-session`, `onboarding`), T039, T040, T041 | pass |
| FR-020 privacy row | T029 (`profile-privacy`, `SITE_URL`); 007 T018 ticked | pass |
| SC-001 zero renderer imports, lint proves it | T004 exit codes recorded; T042 lint 0, typecheck 0 | pass |
| SC-002 `pnpm --filter app test` under 10 s | T021: 1.21 s wall (90 tests, 2026-09-29); 128 tests on 2026-09-30 still well under 10 s | pass |
| SC-003 mobile suites and 20/20 kills | T042: mobile 190 tests, `render-all` 4,417 cards; T039 run `2026-09-30_061810` 20/20 with 20 real process kills | pass |
| SC-004 nothing stored before Check | T012 (`storage.answer` not called), T026; T040 run `2026-09-30_061531` | pass |
| SC-005 text tokens ≥ 4.5:1 | T005 `tokens.test.ts`; `contrast.md`: text 16.51/15.61, textMuted 6.28/5.94, accent 10.87/10.28, error 7.01/6.63, amber 10.06/9.52 (canvas/surface); textDim 3.28/3.10 excluded | pass |
| SC-006 skin changes no behaviour | T020 same-event-script test and static `Skin` check; T041 on device | pass |
| SC-007 `verdict_ms` medians within 20 ms | T037: 59.5 ms before (005 T026, single-sourced) → 35.5 ms after; 24 ms faster, no regression, literal bound exceeded | pending-user: T037 |
| SC-008 mockup greps | T035, T036; re-run 2026-09-30: both 0 | pass |
| SC-009 `states.md` 63 cells filled | T008: 84 table lines (9 screens × 7 states = 63 cells + headers + notice), `| |` count 0 (2026-09-30) | pass |
| US1 AS1 Check disabled with nothing selected | T010; T032 (`check` `enabled: false`) | pass |
| US1 AS2 tap A then C | T010; T032 | pass |
| US1 AS3 Check → inline verdict, stored, button reads next | T012, T026; T032 | pass |
| US1 AS4 order card 4 of 5 / 5th / undo | T010; T032 order half | pass |
| US1 AS5 kill between select and Check | T012; T040 | pass |
| US1 AS6 `"2"` then `Enter` | T010 `keyToEvent` | pass |
| US2 AS1 lint names the file and import | T004 | pass |
| US2 AS2 flow tests under 10 s, no renderer | T021 | pass |
| US2 AS3 mobile suites unchanged in outcome | T030, T042 | pass |
| US2 AS4 20 of 20 kills resume | T039 | pass |
| US2 AS5 screen-picking pure functions | T016 | pass |
| US3 AS1 Terminal by default | T020 `readSkin(null)`; T029 `skin-terminal` selected by default | pass |
| US3 AS2 Plain changes copy and label font at once | T029 (`incorrect`, `Inter_400Regular`); T033 | pass |
| US3 AS3 Plain survives a relaunch | T041, T033 (real kill) | pass |
| US3 AS4 switch mid-session re-labels | T020, T033 (Done screen re-labelled in place; T041 re-labelled between cards) | pass |
| US3 AS5 no flow takes the skin | T020, T004 | pass |
| US4 AS1 theme from tokens, no hex | T023 | pass |
| US4 AS2 contrast rule and `textDim` exception | T005, T006 | pass |
| US4 AS3 states table complete | T008 | pass |
| US4 AS4 identical copy keys, `tsc` on a missing key | T007 | pass (values: pending-user T001) |
| US4 AS5 motion numbers in `tokens.json`, violations recorded | T006 `motion.md` | pass |
| US5 AS1 privacy row opens the browser | T029 (device check in its Verify) | pass |
| Edge: skin switch mid-session | T020; T033 | pass |
| Edge: Check with nothing selected | T010; T032 | pass |
| Edge: order input partial | T010; T032 | pass |
| Edge: app killed between select and Check | T040 | pass |
| Edge: double Check | T010, T012, T026 | pass |
| Edge: low-contrast tokens | T005, T006 | pass |
| Edge: typed and reveal cards | T010, T012, T026; T038, T041 (reveal self-grade) on device | pass |
| Edge: keyboard keys on a card that cannot use them | T010 | pass |
| Edge: skin after account deletion | T020 `readSkin(null)`; `wipeLocal` unchanged | pass |
| Edge: skin and analytics | T029; T042 (005 mock throws on a new event) | pass |
| Edge: reduced motion | T027 (Done unchanged) | pass |
| Edge: mobile Profile grows | T029 | pass |

Finding outside 011's scope, for the owner: Maestro's `killApp` never killed the process before the Home press was added (T039, T040), so the 001 T032 run of 2026-09-28 recorded in `specs/1-mvp/001-daily-loop/tasks.md` (SC-004, `ca9382c`) did not exercise a real kill; today's run `2026-09-30_061810` is the first 20/20 with 20 real process deaths.

---

## Dependencies & execution order

### Phases

- **Setup (T001–T009)**: T002 → T003; T004–T008 after T003, in parallel; T007 also after T001; T009 after T003.
- **Flows (T010–T021)**: T010 → T011 → T012; T013–T016, T018–T020 after T009, in parallel; T017 after T016; T021 last.
- **Mobile (T022–T034)**: T022 and T023 after T009 and T021 (T023 needs only T005); T024 after T007; T025 → T026 after T011/T012 and T024; T027, T028 after T021 and T024, parallel; T029 after T020 and T024; T030 after T026–T029; T031 after T030; T032, T033 after T030; T034 after T030.
- **Mockups (T035–T036)**: any time.
- **Device (T037–T042)**: T037's baseline runs before T026 is on device, its second half after T030; T038 after the 005 lane commits its e2e files and after T030; T039 after T038; T040, T041 after T030; T042 after T031 and T036.
- **Final (T043)**: last.

### Blocked by user-owned tasks

| User-owned task | Blocks |
| --- | --- |
| T001 Plain wordings and palette | T007 (copy files); default values apply if no answer within the day |
| 005 lane commit of `apps/mobile/e2e/answer-*.yaml` | T038, T039 |
| 007 T006 lockfile change | T003 ordering only |

Nothing else needs an account, a domain or a device other than the AVD.

## Parallel examples

```text
# Start (4 agents + owner):
A: T002 → T003 → T004, T005, T006, T008, T009      D: T035, T036      owner: T001 → A: T007
# After T009:
B: T010 → T011 → T012      B': T013, T014, T015, T016 → T017, T018, T019, T020      then T021
# After T021 (and T005, T007):
C: T022, T023, T024 → T025 → T026      C': T027, T028, T029      then T030 → T031 → T032, T033, T034
# After T030:
E: T037 (second half), T038 → T039, T040, T041      then T042 → T043
```

## Implementation strategy

1. Fence the package before filling it (T004 proves the lint on day one).
2. Session flow first with tests first: it is the only flow with real logic
   and the one the mobile screens cannot fake.
3. Migrate mobile screen by screen with the suites green after each; the
   session group last of the screens because it carries the visible change.
4. **Stop and validate** on the AVD after T030 (T032, T033) before the e2e
   edits.
5. Final walk (T043); hand `docs/design/` and `packages/app` to 012.

## Coverage

| Spec item | Tasks |
| --- | --- |
| FR-001 | T011, T013–T020, T021 |
| FR-002 | T002, T004, T009 |
| FR-003 | T010–T020 (reducer + hook per flow) |
| FR-004 | T009, T022 |
| FR-005 | T016, T030 |
| FR-006 | T024 (Button is a client component, not in `app`), T004 |
| FR-007 | T010, T011, T025, T026, T032 |
| FR-008 | T010, T011 |
| FR-009 | T026, T035 |
| FR-010 | T024, T035, T036 |
| FR-011 | T025 |
| FR-012 | T007, T020 |
| FR-013 | T020, T029, T033, T041 |
| FR-014 | T004, T020 |
| FR-015 | T005, T023, T034 |
| FR-016 | T006, T008 |
| FR-017 | T035, T036 |
| FR-018 | T022–T031 |
| FR-019 | T026, T038–T041 |
| FR-020 | T022 (`config.ts`), T029 |
| SC-001 | T004, T042 |
| SC-002 | T021 |
| SC-003 | T030, T039, T042 |
| SC-004 | T012, T026, T040 |
| SC-005 | T005 |
| SC-006 | T020, T041 |
| SC-007 | T037 |
| SC-008 | T035, T036 |
| SC-009 | T008, T043 |
| US1 AS1–AS6 | T010 (AS1, AS2, AS4, AS6), T012 (AS3, AS5), T026, T032, T040 |
| US2 AS1–AS5 | T004 (AS1), T021 (AS2), T030/T042 (AS3), T039 (AS4), T016 (AS5) |
| US3 AS1–AS5 | T020 (AS1, AS5), T029 (AS2), T041 (AS3), T033 (AS4) |
| US4 AS1–AS5 | T023 (AS1), T005 (AS2), T008 (AS3), T007 (AS4), T006 (AS5) |
| US5 AS1 | T029 |
| Edge: skin switch mid-session | T020, T033 |
| Edge: Check with nothing selected | T010, T026 |
| Edge: order input partial | T010, T032 |
| Edge: app killed between select and Check | T040 |
| Edge: double Check | T010, T012, T026 |
| Edge: low-contrast tokens | T005, T006 |
| Edge: typed and reveal cards | T010, T012, T026 |
| Edge: keyboard keys on a card that cannot use them | T010 |
| Edge: skin after account deletion | T020 (`readSkin(null)` → terminal), `wipeLocal` unchanged |
| Edge: skin and analytics | T029 (no analytics call in Profile), T042 (005 mock throws on any new event) |
| Edge: reduced motion | T027 (Done unchanged) |
| Edge: mobile Profile grows | T029 |
