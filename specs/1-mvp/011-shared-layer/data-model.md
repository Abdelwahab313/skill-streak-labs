# Data Model: Shared Layer

Three kinds of data: flow state (memory, per mounted screen), the one new
persisted key (`kv.skin`), and the design data files. The learner database is
unchanged: no migration in 011.

## Flow state machines (`packages/app/src/flows/`)

Every flow is `reduce(state, event) => state`, pure, plus selectors and one
hook. Side effects (storage, auth, network, analytics) happen in the hook, which
then dispatches a result event. Types are in
[contracts/flows.ts](./contracts/flows.ts).

### Session (`flows/session.ts`)

Replaces the state in `apps/mobile/src/screens/Session.tsx:50-52` and the
per-input state in `OptionsInput.tsx:16`, `OrderInput.tsx:50-51`,
`TypedInput.tsx:16-17`, `RevealInput.tsx:14-15`.

```text
state
  cardIds: string[]
  index: number                 -1 when every card has a review (hand-off)
  verdicts: (Verdict | null)[]  seeded from the day's reviews (001 US4 AS1)
  phase: 'selecting' | 'checked'
  response: Response            per the current card's input (below)
  answered: { verdict, response: string, reviewId: number | null } | null
  shownAt: number               epoch ms the card appeared (msTaken)

Response
  options: { chosen: 'A'..'D' | null }
  order:   { placed: number[] }            original step indices, display order is shuffledOrder(cardId, n)
  typed:   { text: string }
  reveal:  { revealed: boolean }

events (learner)
  select(letter)     options, phase selecting: chosen = letter (may change)
  place(i)           order, selecting, i not yet placed: placed += i
  undo()             order, selecting, placed non-empty: drop last
  type(text)         typed, selecting
  reveal()           reveal, selecting: revealed = true
  check()            handled in the hook, see below; reducer ignores it
  selfGrade(v)       reveal, revealed: same path as check with response v
  next()             checked: index = next card without a review, phase = selecting, response reset, shownAt = now
events (hook results)
  checked(verdict, response, reviewId)   selecting -> checked; verdicts[index] = verdict
  overruled()                            checked, answered.verdict fail -> pass; verdicts[index] = pass

selectors
  card(state, bundle)          the current Card
  responseOf(state, card)      string in the form `grade` takes, or null when incomplete
  canCheck(state, card)        phase selecting and responseOf !== null (typed: non-empty after normalize)
  canOverrule(state, card)     checked, fail, typed, not yet overruled, reviewId not null
  keyToEvent(key, state, card) FR-008 mapping, see below
```

Hook `useSessionFlow({ bundle, session, ports })`:

- `check()`: if `!canCheck` return; `now = ports.clock.now()`; `verdict =
  grade(card, response)` (core); `result = ports.storage.answer({...})` with
  `msTaken = now - shownAt`, `timeZone = ports.clock.timeZone()`,
  `bundleVersion`; dispatch `checked`. Logs `verdict_ms` through
  `ports.log?.('verdict_ms', n)` when the client passes a logger (001 SC-003
  keeps its measurement; mobile passes `console.log`).
- `overrule()`: `ports.storage.overrule(reviewId, card.input, now)`; on `true`
  dispatch `overruled`.
- `next()`: when `index + 1 >= cardIds.length` call `onDone()`; else dispatch.
- On mount with `index === -1`: call `onDone()` once (current
  `Session.tsx:66-70`).

Keyboard mapping `keyToEvent(key, state, card)`:

| Key | Card | Phase | Event |
| --- | --- | --- | --- |
| `1`–`4` | options | selecting | `select(A..D)` |
| `1`–`6` | order | selecting | `place(displayOrder[n-1])` if not placed |
| `Backspace` | order | selecting | `undo` |
| `Enter` | any | selecting and `canCheck` | `check` |
| `Enter` | reveal | selecting, not revealed | `reveal` |
| `Enter` | any | checked | `next` |
| other | — | — | `null` |

### Onboarding (`flows/onboarding.ts`)

Replaces `Onboarding.tsx:24-38`. `state = { step: 'tracks' | 'goals', picked:
string[], atCap: boolean, goals: Record<track, Goal> }`. Events: `toggle(track)`
(cap `MAX_TRACKS = 3`, 002 FR-004), `continue`, `back`, `setGoal(track, goal)`,
`confirm`. Selectors: `ready` (every pick has a goal). Hook: `confirm()` calls
`ports.storage.completeOnboarding(picks, now, timeZone)` then `onConfirmed()`.
Nothing is saved before confirm (002 edge case).

### Tracks (`flows/tracks.ts`)

Replaces `Tracks.tsx:18-41`. `state = { active: ActiveTrack[], adding: string
| null }`. Events: `changeGoal(track, goal)`, `remove(track)` (refused at 1),
`add(track, goal)` (refused at cap), `toggleAdding(track)`. Every write goes
through the storage port then re-reads `getActiveTracks()` filtered by
`bundleTracks`.

### Done (`flows/done.ts`)

Pure: `summary(reviews)` (moved from `Done.tsx:34-43`, now returns
`{ elapsedSeconds, accuracyPct }` and the copy hook formats it),
`nextSessionAt(now, timeZone)` (from `nextLocalMidnight`), `payoffTimeline`
(fractions `dotsEnd 0.4`, `typeStart 0.5`, from `tokens.motion`).

### App view (`flows/appView.ts`)

Replaces `App.tsx:59-74, 84-86, 125-138, 194-200`. State: `today: { session,
timeZone } | null`, `doneDay: string | null`, `updateRequired: boolean`.
Hook `useAppView({ bundle, ports })` loads or builds the day's session on
mount and on `ports.lifecycle.onForeground` (day or zone change), calls
`ports.network.noteTimeZone` and `syncNow` on foreground and on reachability,
and exposes `markDone(day)`.

Pure decisions (`screens.ts`):

```text
pickDayScreen({ tracks, session, done })   -> 'onboarding' | 'session' | 'done' | 'nothing_due'
signInPromptDue({ signedIn, promptDay, day }) -> boolean          (003 FR-002)
decideAfterSignIn(hasLocalData, me, kvLearnerId) -> 'upload' | 'restore' | 'keep_which'   (moved from sync.ts:193-198)
```

### Sign-in, KeepWhich, Account (`flows/signin.ts`, `flows/keepWhich.ts`, `flows/account.ts`)

State machines for `SignIn.tsx:15-19` (`step`, `email`, `code`, `error`,
`busy`), `KeepWhich.tsx:34-37`, `Account.tsx:25-28`. Events mirror the
handlers; the hooks call `ports.auth`, `ports.network`, `ports.analytics`,
`ports.storage` in the same order the screens do today (`Account.tsx:64-72`
for deletion: flush, delete, drop, sign out, wipe).

### Skin (`flows/skin.ts`, `copy/`)

`useSkin(ports.storage)`: reads `getKv('skin')`, `'terminal'` when null or
unknown; `setSkin(skin)` writes `setKv('skin', skin)` and re-renders. `useCopy()`
returns `copyFor(skin)` and `labelFont` (`'mono' | 'sans'`).

## Persisted data

| Store | Key | Values | Default | Written by |
| --- | --- | --- | --- | --- |
| `kv` (`apps/mobile/src/db.ts:81`) | `skin` | `terminal`, `plain` | absent = `terminal` | Profile skin control via `StoragePort.setKv` |

`wipeLocal` (`db.ts:500-505`) removes it with the rest of `kv`; the web client
(012) implements the same key in its storage port.

## Design data (`docs/design/`)

### `tokens.json`

```json
{
  "$schema": "./tokens.schema.json",
  "version": 1,
  "color": {
    "canvas": "#040506", "surface": "#0D0E12", "surface2": "#13151B",
    "hairline": "#1F2128", "hairlineSoft": "#191B21",
    "text": "#E6E7EB", "textMuted": "#8A8F98", "textDim": "#5C616B",
    "accent": "#3DD68C", "accentTint": "rgba(61,214,140,0.10)", "accentRing": "rgba(61,214,140,0.45)",
    "error": "#FF6363", "errorTint": "rgba(255,99,99,0.10)",
    "amber": "#F5A623",
    "onAccent": "#04150C"
  },
  "font": {
    "sans": { "family": "Inter", "weights": [400, 600] },
    "mono": { "family": "JetBrains Mono", "weights": [400, 600] }
  },
  "type": {
    "display": { "size": 20, "line": 28, "font": "sans", "weight": 600 },
    "title":   { "size": 17, "line": 24, "font": "sans", "weight": 600 },
    "...": "one entry per role in research.md section 6"
  },
  "space": [2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 48, 56],
  "radius": { "sm": 4, "dot": 5, "md": 6, "lg": 8 },
  "ring": { "width": 1 },
  "motion": {
    "instant": 0, "transition": 150, "transitionRange": [120, 180],
    "payoff": 1200, "payoffDotsEnd": 0.4, "payoffTypeStart": 0.5, "typeOnPerChar": 30,
    "navigation": 0
  },
  "contrast": {
    "minReadable": 4.5,
    "readable": ["text", "textMuted", "accent", "error", "amber"],
    "textDimAllowedFor": ["borders", "hairline glyphs", "disabled glyphs"]
  },
  "skins": {
    "terminal": { "labelFont": "mono" },
    "plain":    { "labelFont": "sans" }
  }
}
```

`tokens.schema.json` is a JSON Schema for the shape above, so the file is
validated by the package test (`test/tokens.test.ts`) and editors get
completion. Colours are hex or `rgba()` strings; sizes are numbers in dp/px.

Mobile mapping: `apps/mobile/src/theme.ts` becomes
`export const { color, type, space, radius, ring, motion } = tokens` plus the
four Expo font names (`Inter_400Regular` and so on), which are file names, not
design values, and stay literal. Web mapping (012): one CSS variable per leaf
(`--color-canvas`, `--type-body-size`, `--motion-transition`).

### `copy/terminal.json`, `copy/plain.json`

Flat objects, keys as in research.md section 7 (dotted names), values are
strings. Placeholders use `{name}`. `packages/app/src/copy/index.ts`:

```ts
import terminal from '../../../../docs/design/copy/terminal.json';
import plain from '../../../../docs/design/copy/plain.json';
export type CopyKey = keyof typeof terminal;
export type CopyMap = Record<CopyKey, string>;
export const COPY: Record<Skin, CopyMap> = { terminal, plain };   // plain must satisfy CopyMap: a missing key fails tsc
export function fill(s: string, vars: Record<string, string | number>): string
```

### `states.md`

One table per screen, rows = states, columns = "what shows", "learner can",
"source (FR or file)". Screens: Onboarding, Session, Done, NothingDue, Profile,
Tracks, SignIn, KeepWhich, Account. States: loading, empty, error, offline,
busy, done, disabled. A state that cannot occur is "n/a — <reason>" (for
example Session/offline: "n/a — the loop never touches the network, 001
FR-011").

### `motion.md`, `contrast.md`, `no-ai-look.md`

Prose plus the numbers in research.md sections 5 and 8, and the banned list
from the design memory `feedback_no_ai_look.md` and 007 FR-004, verbatim.
