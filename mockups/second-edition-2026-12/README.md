# SkillStreak, second edition: design mockups

A grooming artifact, not product code (`CLAUDE.md`, "Mockups"). It extends the "Marked by hand" design
(`docs/design/`, spec 014) from a phone-width column to a desktop workspace, and proposes how XP, a
track list, a recall figure and a standing could look in the same hand. Where this folder and
`docs/design/` disagree, `docs/design/` wins. Nothing here changes a client.

The same deliverables as `mockups/redesign-2026-10/`, in the same shapes:

| File | What |
| --- | --- |
| `boards/1-walkthrough.html` | The whole journey as one clickable prototype: pick tracks, set goals, six cards covering every input, Done on day one, Today and Done on day 14, the track map, extra cards, Practice, Standing, Profile, sign-in. |
| `boards/2-card-states.html` | Every card input in every state, including the proposed pick-several states. |
| `boards/3-components.html` | Every component in its states. The fifteen proposed ones are tagged. |
| `mechanics-changes.md` | Each change: the screen, what happens today, what is proposed, why. Numbered on from the 2026-10 list. Open decisions are marked. |
| `tokens.json` | The three layout lengths the workspace adds. No colour, type, radius or motion token is added or changed. |
| `copy.json` | Proposed copy keys, key to string, in the style of `docs/design/copy/en.json`. No key repeats an existing one. Where the boards say something `en.json` already says, they use its words and the existing key stands: `today.title`, `practice.title`, `profile.title`, `tracks.title`, `streak.none`, `signin.title`, `done.nothing`. |
| `guide/flows.md` | How the pieces go together, and a table mapping every screen the web client has today to this edition. |
| `guide/components.md` | Guidelines for the fifteen proposed components. |
| `assets/` | The logo mark for each appearance and the 23 line icons, as SVG. |
| `kit/` | The sources the boards are built from. |

## Opening the boards

Each board is one self-contained HTML file: open it from disk, no server and no network. Fonts and
React are packed in. The strip on top is prototype chrome; it also switches Appearance
(`data-appearance` on `<html>`, as the web client does). Narrow the window under 900px for the phone
layout, where the track list becomes a drawer.

Keys in the session: A to F or 1 to 6 pick an option, 1 to 9 place a step, Enter is Check then Next
card, `[` collapses the track list.

## What the boards are built on

The boards load the web client's own `apps/web/src/styles/tokens.css`, `base.css` and component
stylesheets, read at build time, then `kit/second-edition.css` on top. So every colour, size, radius
and motion in them is a `docs/design/tokens.json` value, and `second-edition.css` holds no raw
colour, duration or easing: it would pass `scripts/check-raw-values.mjs` as it stands, apart from
the three layout lengths declared at its top.

`kit/src/carried.jsx` re-implements the web client's components with the same class names, data
attributes and states, taking words as props instead of copy keys, so the boards run without the
app's packages. It is a stand-in for the boards only: `apps/web/src/components` stays the
reference. `kit/src/edition2.jsx` holds the fifteen proposed components.

Sample cards are real bank cards (ids in `kit/boards/data.jsx`), except the pick-several card over a
diff, which is a specimen: the bank has no such format. Learner names, standing rows, track map
lessons and Practice items are invented.

## Rebuilding

The boards are committed built. To rebuild after editing `kit/`:

```bash
node mockups/second-edition-2026-12/kit/build.mjs --deps <dir>
```

`<dir>` is any folder whose `node_modules` has `esbuild`, `react@18`, `react-dom@18`,
`@fontsource/schibsted-grotesk` and `@fontsource/ibm-plex-mono`. The script reads the web client's
stylesheets from this checkout, so a rebuild picks up any change to `docs/design/tokens.json` once
`pnpm --filter web tokens` has run.

## What needs a decision before any spec

These conflict with a fixed decision or a ban, so each is a grill, not a spec (`CLAUDE.md`,
"Grooming"). Details are in `mechanics-changes.md` under the numbers given.

1. **A standing among other learners (38).** The 014 brief says "no leaderboards", and
   `docs/design/no-ai-look.md` rule 14 allows only the ghost race. The proposal keeps the ghost race
   as the default and shows real learners only, in week cohorts, above a floor of eight.
2. **Extra cards from a track or domain (30), and a Today home screen (35).** Spec 016 fixes that
   track rows do not open and `/` stays the full-page daily session; ADR-0023 defers the Session
   panel as 017.
3. **A recall figure (37).** `CONTEXT.md` has no term for it and bans "mastery". "Recall" is
   proposed. It needs a glossary entry and a definition over FSRS state.
4. **Pick-several cards (31).** A new card format: bank schema, authoring rules and the FSRS grade.
5. **"Standing" as a word (38).** New glossary entry if 1 goes ahead.

Not in conflict, and small enough to spec directly: the workspace layout and track list as
navigation only (29), line numbers and marked lines in code (32), letter keys beside the number
keys (34), "+N XP" beside the verdict (33), the progress line (42).

## Suggested order

1. Workspace and track list as navigation over what 016 already ships: Today's session, the track
   map, Profile. No mechanics change.
2. Card additions that need no bank change: line numbers, marked lines, letter keys, XP beside the
   verdict.
3. After their grills: pick-several and diffs in cards; extra cards; recall; the standing.
