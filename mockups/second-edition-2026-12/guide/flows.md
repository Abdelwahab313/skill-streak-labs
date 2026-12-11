# Flows

Guidance that goes with the boards. Component names are those in `boards/3-components.html`; type roles and colours are `docs/design/tokens.json` names.

How the pieces go together. Each flow names the components it uses.

## The daily loop

1. **Today** (`TodayCard`): one sentence of scope, "12 cards, about 5 minutes", one primary button. Enter starts.
2. **Card** (`CardMeta`, the prompt in `t-prompt`, `CodeWell` or `DiffWell`, `OptionList`): Check stays disabled until something is picked.
3. **Check** (`Verdict`, then `Explanation`): the verdict rises in under the options, focus moves to it, the same button becomes Next card. Nothing is hidden behind a modal; the learner can read why at their own pace.
4. **Next card**: the answered card leaves left, the next enters from the right, the bar never moves and is pressable throughout.
5. **Done**: the result line, the `StreakNumber` with its seal, the `WeekRow`, `Figures` for XP, then what to fix, then one optional next step, then the sign-in nudge if the learner has no account.

Nothing in this loop waits on the network or on an animation.

## Keyboard, on the web

| Key | Does |
| --- | --- |
| A to F, or 1 to 6 | pick that option (numbers are what the web client binds today; letters match the badge) |
| 1 to 9 on an order card | place that step |
| Enter | Check, then Next card; Start on Today |
| [ | collapse or open the track list |
| Escape | close a sheet or the drawer |
| Tab | moves through options, then the action bar |

Show a key in a `Kbd` only beside the control it triggers. A session should be completable without the mouse.

## Switching tracks

The `TrackSidebar` is always present beside a card on the web and one tap away on a phone.

- **Today** is first. It is the daily session and the only thing that counts toward the streak.
- Choosing a track or a domain shows extra cards from there. State it where the learner chooses: "Extra cards from a track never touch your streak or schedule."
- Switching never loses an answer. If a card is picked but not checked, keep the pick when the learner comes back.
- The rail keeps the learner oriented while giving the card the whole screen. Remember the choice per install.
- On a phone the drawer closes as soon as a place is chosen.

## Pick-several and diffs

- Say it above the options, every time: "Pick every one that applies", with a count of picks.
- After Check each row is one of four things, each with a tag: the answer and picked, the answer but not picked (dashed, "Also right, not picked"), picked but wrong (pen), neither (dimmed).
- All right is "Right". Some right is "Partly right" in ink with "2 of 3 found"; it earns the same 1 XP as a miss, so there is nothing to gain by picking everything.
- When an option refers to a line, number the code and mark the line.

## XP, Progress and Recall

Three figures, three questions. Never merge them and never show one where another is meant.

| Figure | Answers | Moves | Shown as |
| --- | --- | --- | --- |
| XP | how much have I done? | only up | a plain number in `t-code` or `Figures`; "+3 XP" beside the verdict |
| Progress | how much of this track have I met? | only up | `ProgressLine`, "64 of 371 met" |
| Recall | how well is it holding? | up and down | `Tally`, 0 to 5 strokes |

- XP for a right answer is the card's difficulty, 1 to 5; a wrong answer earns 1. XP never drops, belongs to the card's home track, and never changes the streak or the schedule.
- The highlighter goes behind XP only at the moment it is earned (today's total on Done).
- When Recall drops, say why in one line: "Recall fell to Holding. Nine cards are due."

## Streak

- A day counts when every card of the daily session is answered before the learner day turns at 04:00.
- A freeze is earned every 7 days in a row, two can be held, and one covers a missed day automatically. The covered day is hatched in the `WeekRow`.
- A day with nothing due does not break a streak.
- On a restart show the best streak next to the new one.
- A `Seal` marks 7, 14, 30, 100 days. No other fanfare.

## Standing

- Before a cohort exists, and for anyone who prefers it: `GhostRace`, the learner against their own last five runs.
- Once at least eight learners who started the same week are active: `Standing`, about 30 to a cohort, ranked by XP from daily sessions since Monday, with the share right beside it. It resets Monday at 04:00.
- The learner's row is always on screen. Nobody is shown a rank without the rows around it.
- Practice XP does not count, the board cannot be bought into, and there are no fake rows. An empty state is honest: "Not enough learners in your week yet. Here are your own runs."
- A learner can leave the standing in Profile and still see their own runs.

## Signing up

Accounts are optional and the first session needs none. Ask once the learner has something to lose.

- First visit: pick up to three tracks, a goal for each, and land on the first card. No account, no email.
- After the first Done, and on each later Done until they sign in: a plain `Notice`, "Keep these 3 days. They live in this browser. Sign in with an emailed code to back them up."
- Sign-in is an emailed six-digit code in a `Sheet`. No password.
- Never block a card, an explanation or the streak behind sign-in.

## Keeping a session going

The aim is a longer, better session, not a trapped one.

- Done offers exactly one optional next step, chosen for the learner: a PR review or drill in a stack they study, with its length and "doesn't affect your streak".
- "Two to fix" lists today's misses with when they return. It needs no action: the scheduler brings them back.
- No autoplay into the next thing, no timers, no streak-loss warnings, no XP multipliers.

## How this fits today's app

Every screen the web client has today keeps its place. The second edition wraps the signed-in ones in the Workspace and adds four.

| Today (route, screen) | In this edition | What changes |
| --- | --- | --- |
| Onboarding, pick and goals | same, in the form column | nothing; the pick list becomes two columns from 900px |
| `/`, Session | the card column inside the Workspace | the track list sits beside the card; keys A to F and Enter; the verdict can show XP |
| Session inputs: options, typed, reveal, order | same components | options gain pick-several; code gains line numbers and marked lines; diffs are new |
| Done | same groups, in the Workspace | XP figures, "Two to fix", one Practice offer, the sign-in notice, seals and the ghost race in the aside |
| NothingDue | unchanged | shown in the Workspace |
| Profile | same rows | gains the Standing row; reached from the sidebar |
| Tracks (settings) | unchanged | `TrackRow` as today |
| `/tracks`, `/tracks/:slug` (spec 016) | Track map screen | reached by choosing a track in the sidebar; adds Recall and "Extra cards" |
| SignIn, KeepWhich, Account, WorkEmail | unchanged, as sheets or form-column screens | sign-in is also offered from the Done notice |
| Practice (board 6) | Practice screen | a sidebar destination; PR-review cards use `DiffWell` |
| none | Today (home) | new: the streak, `TodayCard`, figures, tracks, standing |
| none | Standing | new: the week's cohort or the learner's own runs |
| none | Extra cards | new: cards from one track or domain, outside the daily session |

The sidebar is the only new navigation. Its order is fixed: Today, your tracks, tracks that are not active, then Practice, Standing and Profile.
