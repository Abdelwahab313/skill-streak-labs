# Implementation Plan: Shared Layer

**Branch**: `main` (no feature branches) | **Date**: 2026-09-29 | **Spec**: [spec.md](./spec.md)

**Status**: Approved 2026-09-29 (pre-approved chain)

**Input**: Feature specification from `specs/1-mvp/011-shared-layer/spec.md`;
findings in [research.md](./research.md); state machines and data files in
[data-model.md](./data-model.md); port and hook signatures in
[contracts/ports.ts](./contracts/ports.ts) and [contracts/flows.ts](./contracts/flows.ts).

## Summary

A new workspace package `packages/app` holds one reducer, one hook and one
test file per flow, six port interfaces, the screen-picking functions, the
tokens and the two copy maps imported from `docs/design/`. It has no renderer:
ESLint forbids React Native, Expo, DOM and Supabase imports and DOM globals,
and its TypeScript config has no DOM library. The mobile app keeps every
screen file but each one becomes a renderer of a hook: `db.ts`, `auth.ts`,
`sync.ts` and `analytics.ts` are typed as the port implementations they already
are, and two ten-line adapters wrap `AppState` and the clock. On the way the
three decided changes land once: two-step Check with inline verdict and ring
buttons (001 FR-015, FR-016, FR-007), the Plain skin with its Profile toggle,
and the privacy row (007 T018). `docs/design/` gets the guide; the mockups
are brought in line with the decisions. No database migration, no new server
work, no new screen.

## Technical Context

**Package** (`packages/app`, name `app`): TypeScript 6.0.3 strict, React
19.2.3 as a peer (the RN copy, hoisted), `core` as a workspace dependency.
Tests: Vitest 5.0.2 (as `core`), `@testing-library/react@16.3.3`,
`react-dom@19.2.3`, `@testing-library/dom@^10`, `@types/react-dom`,
`jsdom@30.1.1` for the hook files only (research.md section 1). Lint:
`eslint@10.11.0`, `@eslint/js@10.0.1`, `typescript-eslint@8.71.0`
(research.md section 2). All versions verified with `pnpm ls` or `npm view`
on 2026-09-29.

**Mobile**: unchanged stack (Expo SDK 57, RN 0.86.3, `jest-expo` 57.0.5,
`@testing-library/react-native` 14.0.1, Maestro 2.10.0 on the AVD
`skillstreak`, dev build via `npx expo run:android`; memory 2026-09-28). No
new mobile dependency. `pnpm install` runs once, for the new package, in the
scaffold task, coordinated with the other lanes (007 T006 also touches the
lockfile).

**Design data**: `docs/design/` JSON and Markdown, no build step.

**Scale/Scope**: 1 new package (9 flow modules, 1 ports file, 1 screens file,
1 tokens file, 1 copy module, 1 lint config, about 12 test files); 6 design
files plus 2 copy maps and a schema; 9 mobile screens and 8 components edited,
2 mobile adapters added, 1 config file added; 4 Maestro flows edited or added;
8 mockups edited.

## Constitution Check

| Principle | Status |
| --- | --- |
| I. FSRS only in TS core | Pass. `packages/app` calls `grade`, `buildSession`, `schedule` (through storage) from `core`; it reimplements none of them. |
| II. Thin Go API | N/A. No server change. |
| III. Content is versioned data | Pass. The bundle is an input; nothing in 011 touches content. |
| IV. Minimal diffs | Pass with notes. The package is required by ADR-0012, not speculative. Reducers replace `useState` clusters one for one; no state library, no router, no shared primitives (ADR-0012 forbids them). Two lint rules and one tsconfig line enforce the boundary instead of a custom plugin. The mobile port implementations are the existing modules with a `satisfies` line; the two new adapters are wrappers of `AppState` and `Intl`. Design data is JSON read at import time, not a generator pipeline. |
| V. Verified or assumed | Pass. Claims table below; research.md tags every finding. |

## Design

### Package layout

```text
packages/app/
├── package.json            name "app", main src/index.ts, peer react 19.2.3, dep core workspace:*
├── tsconfig.json           strict, lib ["ES2022"], types [], jsx react-jsx, resolveJsonModule; include src and ../../docs/design only
├── tsconfig.test.json      extends it with lib DOM and types node for test/ and vitest.config.ts (vitest's types reference the DOM lib, so the src check must run alone)
├── eslint.config.js        no-restricted-imports + no-restricted-globals over src/**
├── vitest.config.ts        environment node (hook tests opt into jsdom per file)
├── src/
│   ├── index.ts            public surface = contracts/flows.ts + ports types + tokens + copy
│   ├── ports.ts            contracts/ports.ts, verbatim
│   ├── tokens.ts           import tokens from '../../../docs/design/tokens.json'
│   ├── copy/index.ts       Skin, COPY, copyFor, fill, CopyKey, CopyMap, useCopy, SkinContext
│   ├── skin.ts             readSkin, useSkin, DEFAULT_SKIN (outside flows/, which stay skin-free)
│   ├── screens.ts          pickDayScreen, signInPromptDue, decideAfterSignIn
│   └── flows/
│       ├── session.ts      initSession, reduceSession, selectors, shuffledOrder, keyToEvent, useSessionFlow
│       ├── onboarding.ts   reduceOnboarding, onboardingReady, useOnboarding, MAX_TRACKS
│       ├── tracks.ts       useTracks
│       ├── done.ts         summary, nextSessionAt, payoffTimeline
│       ├── appView.ts      useAppView
│       ├── signin.ts       reduceSignIn, useSignIn, useAfterSignIn
│       ├── keepWhich.ts    useKeepWhich
│       └── account.ts      useAccount
└── test/
    ├── boundary.test.ts    SC-001 second check: no `Skin` under flows/, no forbidden import strings in src/**
    ├── tokens.test.ts      schema, contrast (SC-005), every type role present
    ├── copy.test.ts        identical key sets, every {placeholder} used, fill()
    ├── session.test.ts     reducer: select/change/check/next/undo/order/typed/reveal, resume, double check, keyToEvent
    ├── session.hook.test.tsx   @vitest-environment jsdom: check calls storage.answer once, nothing before, overrule, onDone
    ├── onboarding.test.ts, tracks.test.tsx, done.test.ts, appView.test.tsx, signin.test.tsx, keepWhich.test.tsx, account.test.tsx
    ├── screens.test.ts     pickDayScreen, signInPromptDue, decideAfterSignIn (cases from sync.test.ts today)
    └── skin.test.ts        default, persist, both skins run the same event script to the same state (SC-006)
```

`Ports` fakes for tests live in `test/fakes.ts`: an in-memory `StoragePort`
(Map-backed, same semantics as `db.ts` for the calls the flows make), a
scripted `AuthPort`, a recording `NetworkPort`, a `ClockPort` with a settable
`now` and zone, and `LifecyclePort` with a `fireForeground()` handle.

### Boundary enforcement (FR-002, SC-001)

`eslint.config.js`:

```js
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
export default [
  js.configs.recommended,
  { files: ['src/**/*.ts', 'src/**/*.tsx'],
    languageOptions: { parser: tseslint.parser, ecmaVersion: 2022, sourceType: 'module' },
    rules: {
      'no-restricted-imports': ['error', {
        paths: ['react-native', 'react-dom', 'posthog-react-native'],
        patterns: ['react-native/*', 'react-dom/*', 'expo*', '@react-native*', '@supabase/*'] }],
      'no-restricted-globals': ['error', 'window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'fetch'],
    } },
];
```

`tsconfig.json` `lib: ["ES2022"]`: DOM types are absent, so `document` is
also a type error. `test/boundary.test.ts` reads every file under `src/` and
asserts none contains the forbidden module names as import strings, and none
under `src/flows/` mentions `Skin` (SC-006), so the rule holds even where lint
is not run.

### Flows

One pattern for all nine (data-model.md):

- `reduceX(state, event)` is pure and exported. Events from the learner change
  memory only; events named in the past tense (`checked`, `overruled`) are
  dispatched by the hook after a port call returned.
- `useX(args)` is `useReducer(reduceX, init)` plus the port calls, and returns
  `{ state, ...selectors, ...actions }`. Hooks never import each other; the
  client composes them per screen.
- Errors are copy keys (`signin.errCode`), not strings, so the client renders
  them through the copy map and the tests assert keys.

The session flow is the only one with real logic; its reducer, selectors and
`keyToEvent` table are in data-model.md. `check()` in the hook: `canCheck`
guard, `grade` (core), `storage.answer`, dispatch `checked`, `log('verdict_ms')`.
`storage.answer` still refuses a duplicate review, so double Check is guarded
twice (spec edge case).

### Screen decisions (FR-005)

`screens.ts` holds three pure functions (contracts/flows.ts). `pickDayScreen`
encodes `App.tsx:209,263-265`: no effective tracks → onboarding; empty playable
session → nothing due; `doneAt !== null || doneDay === localDay` → done; else
session. `signInPromptDue` is `App.tsx:194-197` without the side effects; the
client writes `signin_prompt_day` and sets its own view. `decideAfterSignIn`
moves from `sync.ts:193-198` unchanged; `sync.ts` stops exporting it.

### Skin and copy (FR-012 to FR-014)

`useSkin(storage)` reads `kv.skin` on every render (cheap: one SQLite row) and
writes on `setSkin`; a `SkinContext` provided once by the client's root makes
`useCopy()` available to every screen without prop drilling. `useCopy()` returns
`t(key, vars)` and `labelFont`. The mobile `Button`, section headings and mono
labels pick `fonts.mono` or `fonts.sans` from `labelFont`; nothing else reads
the skin. The flows folder never imports `copy/` or `skin.ts` (boundary test).

Both copy maps live in `docs/design/copy/` and are imported by
`src/copy/index.ts`; `plain` is typed as `Record<keyof typeof terminal,
string>`, so a key missing from one file fails `tsc` (US4 AS4).

### Tokens (FR-015)

`docs/design/tokens.json` (shape in data-model.md) is imported by
`src/tokens.ts` and re-exported. `apps/mobile/src/theme.ts` becomes:

```ts
import { tokens } from 'app';
export const colors = tokens.color;
export const type = tokens.type;
export const space = tokens.space;
export const radius = tokens.radius;
export const ring = { borderWidth: tokens.ring.width, borderColor: tokens.color.hairline } as const;
export const durations = tokens.motion;
export const fonts = { sans: 'Inter_400Regular', sansSemiBold: 'Inter_600SemiBold', mono: 'JetBrainsMono_400Regular', monoSemiBold: 'JetBrainsMono_600SemiBold' } as const;
```

Screens keep their `StyleSheet` blocks but replace literal sizes with
`type.<role>.size` / `.line` and paddings with `space[n]` where the value is
one of the steps. A `theme.test.ts` in mobile asserts `theme.ts` contains no
`#` hex literal and that every `fontSize` in `src/**` is a `type` role (regex
over the files; cheap and enough).

### Mobile migration, screen by screen (FR-018, FR-019)

Order matters only inside the session group; the rest are independent.

| File | Change | Keeps |
| --- | --- | --- |
| `src/ports.ts` (new) | `export const ports: Ports = { storage: db, auth: { ...auth, methods: Platform.OS === 'ios' ? ['apple','google','email'] : ['google','email'] }, network: { ...sync, onReachable }, lifecycle, clock, analytics, log: console.log }` with `db satisfies StoragePort` etc. | every existing module |
| `src/lifecycle.ts`, `src/clock.ts` (new) | `AppState` wrapper; `Date` and `Intl` wrapper (from `App.tsx:54-56`) | |
| `src/db.ts` | add `unsyncedCount()`; `satisfies StoragePort` | all SQL |
| `src/sync.ts` | remove `decideAfterSignIn` (import from `app` where used); add `onReachable` (from `App.tsx:114-118`) | batching, back-off |
| `src/config.ts` (new) | `SITE_URL` (007 T018) | |
| `App.tsx` | `useAppView`, `pickDayScreen`, `signInPromptDue`, `useAfterSignIn`; keeps `view`, `signinFrom`, `email`, `keepFor`, `choosing` and the JSX switch; wraps the tree in `SkinContext.Provider` | view-state machine, `AccountEmail`, fonts, `StatusBar` |
| `screens/Session.tsx` | `useSessionFlow`; passes flow state and actions to the inputs; renders `Reveal` when `phase === 'checked'`; one `Button` row under the input: Check (primary, disabled unless `canCheck`) or next (primary) | `VerdictDots`, `Avatar`, `ScrollView` keyed by card, `testID`s |
| `components/OptionsInput.tsx` | controlled: `{ card, chosen, verdict, onSelect }`; FR-011 row states; no `useState` | `option-<L>` ids |
| `components/OrderInput.tsx` | controlled: `{ card, placed, order, onPlace, onUndo }`; `ActionButton` moves to `components/Button.tsx`; `submit` button removed (Check is in Session) | `step-<L>`, `undo` ids; `submit` id is reused by the Check button for typed cards so `answer-card.yaml` needs one edit only |
| `components/TypedInput.tsx` | controlled: `{ text, onType, onSubmitEditing }`; submit button removed | `typed` id |
| `components/RevealInput.tsx` | controlled: `{ card, revealed, onReveal, onSelfGrade }` | `reveal`, `pass`, `fail` ids |
| `components/Button.tsx` (new) | `{ label, onPress, primary?, disabled?, tone?, testID }`: hairline ring, accent ring and label when primary, `labelFont` from `useCopy` (FR-010) | |
| `components/Reveal.tsx` | copy from `useCopy()`; `next` button moves out to Session (it is the primary action now); keeps `overrule` | sections order, diff, ids |
| `screens/Done.tsx` | `summary`, `nextSessionAt`, `payoffTimeline` from `app`; copy keys `done.*`; Seal animation unchanged | Reanimated payoff, reduced motion |
| `screens/Onboarding.tsx` | `useOnboarding` | ids, layout |
| `screens/Tracks.tsx` | `useTracks` | ids |
| `screens/Profile.tsx` | rows: tracks, account, skin (two-way control, `testID="skin-terminal"`, `"skin-plain"`, `accessibilityRole="radio"`), privacy (`profile-privacy`, `Linking.openURL`) | ids |
| `screens/SignIn.tsx` | `useSignIn`; buttons from `ports.auth.methods` | ids |
| `screens/KeepWhich.tsx`, `screens/Account.tsx` | `useKeepWhich`, `useAccount` | ids |
| `components/{Avatar,GoalChoice,VerdictDots,Blocks}.tsx` | copy and tokens only | |

Mobile tests: `inputs.test.tsx` cases change to controlled props;
`session.test.tsx` adds the Check step (`fireEvent.press('check')`) and the
select-then-unmount case (SC-004); `app.test.tsx` gains the privacy row case
(007 T018) and the skin case; new `profile.test.tsx` for the skin control;
`render-all.test.tsx` renders the controlled inputs in the `selecting` state
and `Reveal` as before.

### Maestro (`apps/mobile/e2e/`)

`answer-card.yaml` gains `tapOn: check` after an option tap and after placing
steps (replacing `submit`), keeps `submit` for typed (the Check button carries
`testID="submit"` on typed cards for this reason; see the table), and keeps
`reveal` → `pass`. `kill-mid-session.yaml` inlines the same steps (it does not
`runFlow` the shared file today, `kill-mid-session.yaml:50-133`). New
`select-then-kill.yaml` (SC-004): select option A, kill, relaunch, assert
`option-A` not selected and `dot-0` selected. New `skin-toggle.yaml` (SC-006,
US3 AS3): open profile, tap `skin-plain`, kill, relaunch, answer one card
wrongly, assert text `incorrect`; switch back, assert `fail`.

### Design guide (`docs/design/`, FR-015, FR-016)

```text
docs/design/
├── README.md          what each file is, who reads it (mobile theme, 012 CSS generator)
├── tokens.json        source of truth (data-model.md)
├── tokens.schema.json
├── copy/terminal.json
├── copy/plain.json
├── states.md          9 screens × 7 states
├── motion.md          research.md section 8 + rules (instant on the answer path, 120–180 elsewhere, type-on only in the payoff, no springs, hard-cut navigation)
├── contrast.md        research.md section 5 + the textDim rule
└── no-ai-look.md      the banned tells (design memory 2026-09-18, 007 FR-004), one line each, with the mockup consistency-pass additions (pipes not middle dots, no 09:41 bar, no watermark)
```

### Mockups (FR-017)

`quiz.html` and `quiz-spanish.html`: replace `.sheet` with an inline
`.verdict` block under `.options` (verdict line, diff, explanation), delete the
`transform .3s` rule, set `.opt` `transition: none`, restyle `.btn-cta` as a
ring (`background: none; border: 1px solid var(--accent); color: var(--accent);
font-family: var(--mono)`), disabled state hairline ring and `--text-2`.
`home.html`, `onboarding.html`, `goal.html`, `skill.html`, `landing.html`: the
same `.btn-cta` restyle. `settings.html`: preview trio becomes a pair (time,
accuracy). `index.html`: caption "one sticky CTA" → "ring Check, inline
verdict". Nothing else in the mockups changes.

## Verification

| Area | How | Covers |
| --- | --- | --- |
| Boundary | `pnpm --filter app lint` exits 0; a scratch file with `import 'react-native'` makes it exit 1 (then removed); `tsc --noEmit` with `lib` `ES2022` exits 0; `test/boundary.test.ts` | FR-002, SC-001 |
| Reducers | `test/session.test.ts` and the others under `node`: every AS of US1 as an event script; resume from reviews; double `checked` ignored; `keyToEvent` table row by row | US1 AS1–AS6, FR-007, FR-008, edge cases |
| Hooks | `*.hook.test.tsx` under jsdom via `renderHook` with `test/fakes.ts`: `storage.answer` called once on Check and never before (SC-004 automated half); `onDone` on last next; overrule path; foreground day change rebuilds; sign-in decision table (from `sync.test.ts`) | FR-003, FR-004, SC-004 |
| Skin | `test/skin.test.ts`: default `terminal`; `setSkin` writes `kv.skin`; the three reducers under both skins give identical state for one script (trivially, because they never see it; the test documents it); boundary test forbids `Skin` in `flows/` | FR-013, FR-014, SC-006, US3 AS5 |
| Tokens and copy | `test/tokens.test.ts`: schema valid, contrast ≥ 4.5 for `contrast.readable` on canvas and surface, `textDim` below and listed; `test/copy.test.ts`: identical key sets, placeholders balanced | FR-012, FR-015, SC-005, US4 AS2, AS4 |
| Wall time | `time pnpm --filter app test` under 10 s; recorded in Claims | SC-002 |
| Mobile suites | `pnpm --filter mobile test` all green; `render-all` 4,417; `tsc --noEmit` | SC-003, FR-018, FR-019 |
| Maestro | `kill-mid-session.yaml` 20/20; `onboarding.yaml`; `answer-session.yaml`; new `select-then-kill.yaml`; new `skin-toggle.yaml` | SC-003, SC-004, US1 AS5, US3 AS3 |
| Latency | 20 answers on the AVD dev build before the Session migration and 20 after, `verdict_ms` medians from `adb logcat -s ReactNativeJS`, difference ≤ 20 ms | SC-007 |
| Mockups | `grep -c 'background:var(--accent)' mockups/*.html` on the `.btn-cta` rules is 0; `grep -c 'class="sheet' mockups/quiz*.html` is 0; each page opened in a browser, zero console errors | FR-017, SC-008 |
| Guide | final check walks `states.md` (63 cells), `contrast.md` numbers equal the test's, `motion.md` numbers equal `tokens.motion` | FR-016, SC-009, US4 AS3, AS5 |
| Privacy row | `app.test.tsx`: pressing `profile-privacy` calls `Linking.openURL('https://skillstreak.invalid/privacy')`; on the AVD the browser opens | FR-020, US5 |

## Ownership (sketch for tasks.md)

Disjoint file sets so agents can work in parallel. Arrows are order
dependencies.

| Set | Files | Depends on |
| --- | --- | --- |
| **A. Package scaffold, boundary, design data** | `packages/app/{package.json,tsconfig.json,eslint.config.js,vitest.config.ts}`, `packages/app/src/{index,ports,tokens}.ts`, `packages/app/src/copy/**`, `packages/app/test/{boundary,tokens,copy,fakes}.*`, `docs/design/**`, `pnpm-lock.yaml` | none |
| **B. Flows** | `packages/app/src/flows/**`, `packages/app/src/screens.ts`, `packages/app/test/{session,onboarding,tracks,done,appView,signin,keepWhich,account,skin,screens}*` | A (scaffold and fakes) |
| **C. Mobile** | `apps/mobile/App.tsx`, `apps/mobile/src/**`, `apps/mobile/test/**` | A, B |
| **D. Mockups** | `mockups/**` | none |
| **E. Device and e2e** | `apps/mobile/e2e/**`, on-device measurements | C |

D runs from the start. C starts when B's session flow exists (it is the only
flow with logic the screens cannot fake); the non-session screens can start on
A alone with B's signatures from contracts/flows.ts. The 007 lane's T006 and
this feature's scaffold both change `pnpm-lock.yaml`; whichever runs second
re-runs `pnpm install` on a clean tree.

## Project Structure

```text
specs/1-mvp/011-shared-layer/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── contracts/ports.ts
├── contracts/flows.ts
└── tasks.md                     # next, after this plan is approved

packages/app/**                  # new (layout above)
docs/design/**                   # new
apps/mobile/src/{ports,lifecycle,clock,config}.ts   # new
apps/mobile/src/components/Button.tsx               # new (ActionButton moved out of OrderInput.tsx)
apps/mobile/src/theme.ts                            # derived from tokens.json
apps/mobile/src/{db,sync}.ts                        # port typing, unsyncedCount, onReachable, decideAfterSignIn removed
apps/mobile/App.tsx, src/screens/*.tsx, src/components/*.tsx   # hooks in, local state out
apps/mobile/test/*.test.*                           # cases follow the code; profile.test.tsx, theme.test.ts new
apps/mobile/e2e/{answer-card,kill-mid-session}.yaml # check step
apps/mobile/e2e/{select-then-kill,skin-toggle}.yaml # new
mockups/{quiz,quiz-spanish,home,onboarding,goal,skill,landing,settings,index}.html
```

## Conflicts found

Beyond spec.md "Conflicts with earlier docs and code" (which lists the final
values), these came up while planning:

1. **`ActionButton` lives in `OrderInput.tsx:101-118`** with a comment to move
   it "if a caller outside them appears". Session's Check button is that
   caller. Final: `components/Button.tsx`; `Reveal`, `RevealInput`,
   `OrderInput` import it from there.
2. **The `submit` `testID`** is used by `answer-card.yaml:58,72` and
   `kill-mid-session.yaml:101,115` for both order and typed cards. Final: the
   Check button is `testID="check"` on option and order cards and
   `testID="submit"` on typed cards, so typed steps in the flows stay valid and
   only the option and order steps gain a `check` tap. Recorded in FR-019.
3. **`Reveal` owns the `next` button** (`Reveal.tsx:58`). With Check and next
   sharing one primary slot under the input, `next` moves to Session. Final:
   Session renders the one primary button; `Reveal` keeps `overrule`.
4. **`sync.test.ts` covers `decideAfterSignIn`** (003 plan.md Verification).
   Final: the cases move to `packages/app/test/screens.test.ts`; `sync.test.ts`
   drops them.
5. **Session error copy is English in the hooks today** (`SignIn.tsx:40-52`).
   Final: hooks return copy keys; the client renders `t(key)`.
6. **Where the sync engine lives.** 012 needs the same batching and back-off
   on web. Final for 011: it stays in `apps/mobile/src/sync.ts` behind
   `NetworkPort`, since lifting it needs an HTTP port and a platform/version
   port the ADR does not name. 012 decides; not an ADR (reversible, one module).
7. **Plain palette.** `CONTEXT.md` says a skin may change colours; no Plain
   palette exists. Final for 011: same palette, `labelFont` differs. The owner
   may add a palette later as a tokens.json `skins.plain.color` override with
   no code change beyond the theme mapping. Recorded as assumed.
8. **Two untracked Maestro files** (`answer-card.yaml`, `answer-session*.yaml`)
   belong to the 005 lane on 2026-09-29 (`git status`). 011's e2e edits wait
   until they are committed (tasks.md dependency).

No decision here needs a new ADR: ADR-0012 covers the package and its
boundary; items 6 and 7 are reversible and recorded as assumed.

## Claims

| Claim | Status |
| --- | --- |
| Vitest 5.0.2 is what `core` uses and the latest release | Verified: `pnpm ls --filter core`, `npm view vitest version`, 2026-09-29 |
| `typescript-eslint@8.71.0` supports ESLint 10 and TypeScript 6.0.3 | Verified: peers `eslint ^8.57.0 \|\| ^9.0.0 \|\| ^10.0.0`, `typescript >=4.8.4 <6.1.0`, `npm view --json`, 2026-09-29 |
| `eslint@10.11.0` and `jsdom@30.1.1` run on Node 22.22.3 | Verified: engines `node ^22.13.0` and `^22.22.2`, `npm view --json`; `.tool-versions`, 2026-09-29 |
| `@testing-library/react@16.3.3` peers `react-dom`, `@testing-library/dom ^10`, `@types/react-dom` | Verified: `npm view --json`, 2026-09-29 |
| Vitest sets the environment per file with `// @vitest-environment jsdom` | Verified: ctx7 `/vitest-dev/vitest` `guide/environment.md`, 2026-09-29 |
| `renderHook` returns `result.current` and `rerender`, act-wrapped | Verified: ctx7 `/testing-library/testing-library-docs` `api.mdx`, 2026-09-29 |
| ESLint flat config takes `languageOptions.parser` and `no-restricted-imports` `paths` | Verified: ctx7 `/eslint/eslint` `custom-parsers.md`, `migrate-to-9.0.0.md`, 2026-09-29. T004 deliberate violation (`import 'react-native'` and `document.title` in `src/scratch.ts`): `pnpm --filter app lint` reported both (`no-restricted-imports`, `no-restricted-globals`) and exited non-zero; `tsc -p tsconfig.json` reported TS2584 `document` and TS2304 `window`; both exit 0 after removal. 2026-09-29 |
| ESLint's default parser does not parse TypeScript | Verified: `npm view eslint@10.11.0 dependencies` lists `espree` and no TypeScript parser, 2026-09-29 |
| No ESLint is installed in the workspace today | Verified: `ls node_modules/.bin` has no `eslint`, 2026-09-29 |
| React is pinned to 19.2.3 by the mobile app; one hoisted copy | Verified: `apps/mobile/package.json:18`, `.npmrc` `node-linker=hoisted`, 2026-09-29 |
| `core` is resolved by Metro from `packages/core/src/index.ts` | Verified: `packages/core/package.json:6`; the app runs on the AVD (memory 2026-09-28) |
| Metro will resolve `docs/design/*.json` from `packages/app` | Verified: the dev build served by Metro renders `tokens.json` values on the AVD (screenshot pixels `#040506` canvas, `#3DD68C` accent, `#FF6363` error; `theme.ts` holds no hex literal), 2026-09-30 (T023); no copy step |
| Contrast ratios in research.md section 5 | Verified: Node WCAG computation, 2026-09-29; `textDim` matches 007's independent ~3.2:1 |
| Type scale, spacing and radii inventory | Verified: `StyleSheet` blocks cited in research.md section 6, 2026-09-29 |
| Copy inventory is complete | Verified: every `<Text>` literal and placeholder in `apps/mobile/src/**` read on 2026-09-29; Plain wordings Assumed (owner may re-word) |
| The mobile app has no filled button | Verified: every `Pressable` style in `src/**` uses `ring` or no background; `SignIn.tsx:137-140` and `Account.tsx:144` use `surface` fill on secondary buttons, which FR-010 replaces with the hairline ring on canvas |
| `verdict_ms` and `first_card_ms` logs exist | Verified: `Session.tsx:60-64`, `App.tsx:147-151`, 2026-09-29 |
| The Maestro flows and their `testID`s | Verified: `apps/mobile/e2e/*.yaml`, 2026-09-29 |
| `pnpm --filter app test` runs under 10 s | Verified: 14 files, 90 tests, 1.21 s wall (`vitest run` Duration line), dev Mac, 2026-09-29 (T021) |
| `verdict_ms` median moves by at most 20 ms | Measured 2026-09-30 (T037): before 59.5 ms (005 T026, AVD dev build, n = 24, 2026-09-29, single-sourced from `005-instrumentation/tasks.md:177`); after 35.5 ms (n = 20; 34.0 ms over all 24). 24 ms faster: no regression, but outside the literal 20 ms window; owner decides whether SC-007 is a regression-only bound |
| The 005 lane owns the three untracked e2e files today | Verified: `git status` 2026-09-29 (`?? apps/mobile/e2e/answer-*.yaml`) |

## Complexity Tracking

No constitution violations.
