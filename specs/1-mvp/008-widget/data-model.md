# Data Model: Home-Screen Widget

One document, the **widget record**, written by the app and read by the
widget. No database table, no migration, no server row. The record is the whole
contract between the TypeScript side and the two native renderers, so it is
specified here field by field; the native readers are dumb by design (spec
FR-002).

## The widget record (JSON, version 1)

Stored as one JSON string under a versioned key (spec FR-003). Every field is
present unless marked optional; the native readers treat a missing key, a
parse failure or an unknown version as "no record" (placeholder).

| Field | Type | Meaning | Set from |
| --- | --- | --- | --- |
| `v` | `1` | record version; the key name carries it too (`widget_state_v1`, `state_v1`) | constant |
| `local_day` | `YYYY-MM-DD` | the day the record describes (001 `local_day`) | `session.localDay`, or `localDay(now, zone)` when there is no session |
| `next_day_at` | integer, epoch ms | the next local midnight after `local_day` in the zone the record was written in | `nextLocalMidnight(now, timeZone)` (`packages/app` `done.ts`, 001) |
| `written_at` | integer, epoch ms | when the app wrote it; diagnostics only | `ports.clock.now()` |
| `state` | `"due" \| "done" \| "nothing" \| "none"` | the state for `local_day` (spec FR-001); `pending` is never written, it is derived by the reader from `next_day_at` | `widgetState()` below |
| `remaining` | integer ≥ 0 | cards of today's session not yet answered; 0 unless `state = due` | playable session ids minus the day's reviewed ids |
| `total` | integer ≥ 0 | cards in today's session; 0 when no session | `session.cardIds.length` (playable) |
| `title` | string | the rendered title (`widget.title`) | active copy map |
| `line` | string | the rendered state line for `state` (`widget.due` / `widget.dueOne` / `widget.done` / `widget.nothing` / `widget.none`, filled) | active copy map |
| `pending_line` | string | the rendered `widget.pending`, shown by the reader from `next_day_at` on | active copy map |
| `label_font` | `"mono" \| "sans"` | which system font family the reader uses for every line | `tokens.skins[skin].labelFont` |
| `streak` | integer ≥ 0, **optional** | the streak of record on the device; absent until 004 is built | 004 `computeStreak(...).days` (Assumed pending 004) |
| `streak_line` | string, **optional** | the rendered `widget.streak`; present only when `streak ≥ 1` | active copy map |

Rules:

- The record never carries the skin name, a copy key, a card, a track, an
  email, an install id or a learner id. Strings are already rendered.
- `state` is what the reader shows before `next_day_at`; from `next_day_at`
  on the reader shows `pending_line` in the `pending` colour regardless of
  `state`, until a new record arrives (spec FR-005). Exception: `none` stays
  `none` after midnight (a learner with no track is not "ready").
- Colours are the reader's from the state (spec FR-001 table); the record
  carries none.

Example, Terminal skin, 5 of 12 answered, no streak yet:

```json
{"v":1,"local_day":"2026-12-21","next_day_at":1766358000000,"written_at":1766312345678,
 "state":"due","remaining":7,"total":12,
 "title":"skillstreak","line":"7 due","pending_line":"session ready","label_font":"mono"}
```

## The pure functions (`packages/app/src/widget.ts`)

Outside `flows/`, like `skin.ts`, because they take the copy map (011 FR-014:
flows never see the skin; this module is copy, not a flow).

```ts
export type WidgetState = 'due' | 'done' | 'nothing' | 'none';

export interface WidgetInput {
  hasTracks: boolean;                 // effectiveTracks().length > 0
  session: Session | null;            // the playable session for today, or null
  answeredIds: ReadonlySet<string>;   // card ids of today's reviews
  doneDay: string | null;             // useAppView.doneDay
  now: Date;
  timeZone: string;
  streak?: number | null;             // 004; undefined until it exists
}

/** Skin-free: which state and which counts. Mirrors pickDayScreen. */
export function widgetState(i: WidgetInput): { state: WidgetState; remaining: number; total: number };

/** The record, with strings from `copy` and the font from `tokens.skins[skin]`. */
export function widgetRecord(i: WidgetInput, copy: CopyMap, labelFont: 'mono' | 'sans'): WidgetRecord;
```

`widgetState` truth table (the same order as `pickDayScreen`,
`packages/app/src/screens.ts:8-13`):

| `hasTracks` | `session` | `doneAt` set or `doneDay === localDay` | `cardIds.length` | `remaining` | → `state` |
| --- | --- | --- | --- | --- | --- |
| false | any | — | — | — | `none` |
| true | null | — | — | — | `none` (no session could be built: treated as not started) |
| true | row | yes | any | — | `done` |
| true | row | no | 0 | — | `nothing` |
| true | row | no | ≥ 1 | ≥ 1 | `due` |

Precondition: `session.localDay === localDay(now, timeZone)`; `widgetState`
throws otherwise, and the mobile hook skips the write when the days differ
(the foreground rewrite for the new day follows, `appView.ts:75-88`). So the
row "every card reviewed but the day not done", which 001 US4 AS2 produces
only when the last answer lands after local midnight, never reaches the
function: the previous record (≥ 1 due for the old day) stays on the widget
until the new day's session is built.

`remaining = cardIds.filter(id => !answeredIds.has(id)).length`; `total =
cardIds.length` (the playable list, `useAppView.playable`).

`widgetRecord` strings: `title = copy['widget.title']`; `line` by state:
`due` → `fill(copy[remaining === 1 ? 'widget.dueOne' : 'widget.due'], { n:
remaining })`, `done` → `copy['widget.done']`, `nothing` →
`copy['widget.nothing']`, `none` → `copy['widget.none']`; `pending_line =
copy['widget.pending']`; `streak_line = fill(copy['widget.streak'], { n:
streak })` when `streak ≥ 1`, else omitted with `streak`.

## When the app writes (spec FR-002)

One mobile hook, `useWidgetSync` in `apps/mobile/src/widget.ts`, mounted once
in `App.tsx`. It computes the record from `view` (today, doneDay,
effectiveTracks), the answered count, the skin and, later, the streak, and
writes when the derived record differs from the last one it wrote (compared as
JSON). Inputs that change it:

| Moment | What changes | Source of the change |
| --- | --- | --- |
| app open, today loaded | `session`, `total` | `useAppView` mount (`appView.ts:54`) |
| foreground day or zone change | `local_day`, `next_day_at`, `session` | `appView.ts:75-88` |
| an answer | `remaining` | `Session` reports progress (`onProgress(remaining)`) after `checked` |
| daily session done | `state = done` | `view.markDone` (App.tsx `onDone`) |
| onboarding, tracks, restore, keep-which | `hasTracks`, `session` | `view.reloadToday` |
| account deletion | `state = none` | `view.clear` (`afterDelete`) |
| skin change | `title`, `line`, `pending_line`, `label_font`, `streak_line` | `useSkin.setSkin` |
| streak change (004) | `streak`, `streak_line` | 004's Done/Profile value (Assumed pending 004) |

No timer, no interval, no background task. Each write is one
`setWidgetState(json)` call (spec SC-009).

## Native stores and readers

### iOS

| Item | Value |
| --- | --- |
| Store | `UserDefaults(suiteName: "group.com.skillstreak.mobile")` |
| Key | `widget_state_v1` (string) |
| Writer | `SkillstreakWidgetModule.swift` (local Expo module, app target): `set(json, forKey:)`, then `WidgetCenter.shared.reloadAllTimelines()` |
| Reader | `Provider.swift` in the extension target: `getTimeline` decodes `WidgetRecord` (`Codable`, fields above, `streak`/`streak_line` optional); builds two entries: `Entry(date: now, record, pending: false)` and `Entry(date: Date(ms: next_day_at), record, pending: true)`; policy `.never`. `placeholder`/`getSnapshot` return the placeholder record |
| Placeholder | `title "skillstreak"`, `line "not started"`, `label_font mono`, `state none` (equals `terminal.json` `widget.title`, `widget.none`; spec SC-006) |
| Kind | `"skillstreak.today"` |

### Android

| Item | Value |
| --- | --- |
| Store | `context.getSharedPreferences("skillstreak_widget", Context.MODE_PRIVATE)` |
| Key | `state_v1` (string) |
| Writer | `SkillstreakWidgetModule.kt`: `edit().putString(...).commit()` (synchronous so the widget never reads a half-written value), then `SkillstreakWidget().updateAll(context)` |
| Reader | `SkillstreakWidget.provideGlance`: reads the string, parses with `org.json.JSONObject` (no extra dependency), decides `pending` from `System.currentTimeMillis() >= next_day_at` (unless `state == none`), renders |
| Placeholder | as iOS |
| Re-render triggers | every `updateAll` from the writer; `updatePeriodMillis = 1800000`; the launcher's own resize/re-add |

## Widget state machine (as the learner sees it)

```
(no record) ──placeholder──▶ none
none ──onboarding done, today built──▶ due | nothing
due ──answer──▶ due (n−1) ──last answer before midnight──▶ done
due | done | nothing ──local midnight, app closed──▶ pending ──app opened──▶ due | nothing
any ──account deletion──▶ none
any ──skin switch──▶ same state, other words and font
```

`pending` is a reader-side state; the record's `state` is one of the other
four.

## Copy keys added to both `docs/design/copy/*.json`

| Key | Terminal | Plain |
| --- | --- | --- |
| `widget.title` | `skillstreak` | `SkillStreak` |
| `widget.due` | `{n} due` | `{n} cards due` |
| `widget.dueOne` | `1 due` | `1 card due` |
| `widget.done` | `✔ exit 0` | `Done for today` |
| `widget.nothing` | `nothing due` | `Nothing due today` |
| `widget.pending` | `session ready` | `Today's session is ready` |
| `widget.none` | `not started` | `Open to start` |
| `widget.streak` | `uptime {n}d` | `{n}-day streak` |

Plain wordings and the Terminal `uptime` word are Assumed (spec Assumptions;
004 Decisions).

## Tokens used by the readers

| Use | Token | Value (tokens.json, 2026-09-30) |
| --- | --- | --- |
| background | `color.canvas` | `#040506` |
| title, streak line, `nothing`, `none` | `color.textMuted` | `#8A8F98` |
| `due`, `pending` | `color.text` | `#E6E7EB` |
| `done` | `color.accent` | `#3DD68C` |

The four values are constants in `Tokens.swift` and `Colors.kt`; spec SC-006's
test reads both files and compares them with `docs/design/tokens.json`.
