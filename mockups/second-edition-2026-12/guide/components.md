# Proposed components

Guidelines for the fifteen components the web client does not have. Each is in `kit/src/edition2.jsx`, styled by `kit/second-edition.css`, and shown in `boards/3-components.html`. Colours are `docs/design/tokens.json` names.

Three carried components also gain props: `Option` and its list gain `multi` and a `missed` state; `Verdict` gains the `partial` kind and `earned`; the code well gains `numbered` and `marks`. They are described in `mechanics-changes.md`, 31 to 33.

## TrackSidebar

The collapsible list of tracks and domains beside every card.

Top to bottom: the brand and the collapse button; **Today** (the daily session and how many cards are left); the active tracks, each opening to its progress line and its domains with met counts; then tracks that are not active.

- `value` is `'today'`, a track id or `'trackId/domainId'`. The current place has an ink edge, the same as a selected option.
- A highlighter chip shows cards due today; a grey tick means nothing is due.
- `collapsed` turns it into a 72px rail of two-letter monograms with a highlighter dot for "due". The `[` key toggles it and the choice is remembered.
- Under 900px pass `drawer`: it opens over a scrim from the menu button and closes on choice, on the scrim or on Escape.
- Tracks have monograms, not icons, so the list reads the same for Kubernetes, Spanish or First Aid.
- `nav` adds destinations under the tracks: Practice, Standing, Profile.
- You provide `tracks` with `{ id, name, mono, goal, met, total, due, domains }`.

## Workspace

The desktop shell: track sidebar, a sticky bar, the card column, an optional aside, a sticky footer.

The card column stays `column-card` (680px) wide, because that is the right measure for a prompt; the sidebar and the aside use the width a desktop has left over. Only the column scrolls.

- `bar` sits over the column (the progress segments); `barEnd` holds the close button; `onMenu` adds the menu button under 900px. A bar with nothing but the menu button is hidden on the web.
- `footer` takes a contained ActionBar.
- `aside` (standing, figures) appears from 1200px and drops below the column before that.
- Under 900px the sidebar leaves the grid; pass the drawer in `drawer`.

## Tally

Recall strength as tally marks, 0 to 5.

Each stroke is one step of how well a track's met cards are holding in memory: Not met, Shaky, Forming, Holding, Strong, Solid. Five is the brand glyph itself: four strokes and the slash on a highlighter square.

- Strokes not yet earned are pencilled in `hatch`.
- The value comes from the scheduler, so it can go down as cards fade. That is the point: it is the honest counterpart to Progress, which only goes up. Say so the first time it drops.
- Use `showLabel` wherever there is room; the glyph alone needs its `aria-label`.
- The glossary does not have a word for this figure yet. "Recall" is proposed.

## ProgressLine

Progress through a track: cards met out of the cards the goal covers.

A highlighter stroke on a `surface` track outlined in `hairline`, with "64 of 371 met" in words beside the label. Progress only goes up.

`compact` drops the labels for the sidebar. Don't show a percentage: the count is the truth and a percentage of a growing bank moves backwards.

## Figures

A run of plain numbers with labels, separated by hairlines.

For XP today, XP in all, cards met, best streak. The numbers are `t-summary`, the labels `t-label`, and nothing is boxed: a row of identical stat cards is on the never list.

- Two to four figures.
- `mark` puts the highlighter behind one figure: the one earned just now.
- `note` is a caption for the unit or the total ("of 1,120").

## Mark

The highlighter swipe behind a word or number the learner earned.

Lifted out of Verdict and StreakNumber so the same mark can sit behind today's XP or the word "Done". The irregular corner radius (4px 9px 5px 8px) is what makes it read as drawn by hand; don't square it.

At most one Mark per group of figures. If everything is highlighted, nothing is.

## Standing

Where the learner stands this week among learners who started when they did.

A ranked list by XP earned in daily sessions since Monday, with the share of answers that were right beside it. The learner's own row has an ink edge, `highlighter-wash` and a "You" tag, and is always visible: top three, a gap, then the rows around the learner.

Rules that keep it honest:
- Real learners only. Below eight active learners in the cohort, don't show it; show GhostRace instead.
- Cohorts of about 30 who started the same week, so a newcomer is never ranked against a two-year streak.
- Movement arrows are ink. No red and green, no podium, no medals.
- XP from Practice does not count here, so nobody can farm a rank.
- In a container narrower than 420px it drops the avatar and the Right column.

## GhostRace

The learner against their own last five runs.

The default before a cohort exists. Each run shows right out of total and the time; today's bar is highlighter, the others `ink-3`. It always says "Your own runs only" so nobody mistakes it for a ranking.

## Seal

A milestone, stamped.

It replaces trophies and badges. Earned: a double ink ring, tilted six degrees, with a highlighter mark behind the figure and the date it was earned. Not yet: a dashed `control-edge` ring and how far along ("14 of 30").

- Milestones are facts about work done: days in a row, cards met, a level met. Never for opening the app.
- Show at most one unearned seal: the next one.
- You provide `figure` (one to three characters), `label`, `sub`.

## TodayCard

The way into the daily session.

It states the size of the job in the learner's terms: "12 cards, about 5 minutes", then "9 due for review, 3 new". When resumed it shows what is left and the segments. When done it says so and when tomorrow's cards open.

It is the only primary button on the Today screen. Enter starts it.

## DiffWell

A pull-request diff inside a card or a PR review.

Added lines sit on `highlighter-wash`, removed lines on `pen-wash`; the `+` and `−` signs carry the meaning and the wash only supports it. Old and new line numbers are `ink-3`.

- You provide `file` and `lines` (`{ kind: 'ctx' | 'add' | 'del' | 'hunk', text, old, new }`).
- The head shows the file and the counts.
- Like CodeWell it scrolls sideways and never wraps.
- Use it for PR review items in Practice and for "what does this change break" cards.

## Tag

A short mono label in a ring.

From the "coming soon" badge. `plain` and `quiet` for levels and stacks; `mark` (highlighter) for something earned or "You"; `pen` for something to fix. One or two words.

## Kbd

A key hint.

`t-label` in a `radius-mark` box. Show a hint only where the key works. Hidden on touch devices inside buttons.

## Icon

The line icons: 24px grid, 2px stroke, round caps.

The tick, cross, again, info and flag paths are the web client's own. Icons label controls and never decorate headings. There is no flame, trophy, star or medal in the set, on purpose.

## IconButton

A round, 44px icon-only button.

Generalised from the header's close button. `label` is required and becomes the accessible name and the tooltip.
