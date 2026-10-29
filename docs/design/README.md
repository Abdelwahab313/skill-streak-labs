# Design guide

SkillStreak's design ("Marked by hand", `specs/1-mvp/014-redesign/`) as data and rules. Grey paper
and black ink; a highlighter marks what was earned, a red pen marks what to fix, pencil hatching
marks a day a freeze covered. The web client reads only this folder. `mockups/` are grooming
artifacts; when they and this folder disagree, this folder wins.

| File | What | Read by |
| --- | --- | --- |
| `tokens.json` | colours per appearance (Dark, Light), fonts, type roles, space, layout, sizes, radii, motion | `scripts/design-tokens-to-css.mjs`, which writes `apps/web/src/styles/tokens.css` |
| `tokens.schema.json` | the shape of `tokens.json`; the generator refuses a source that fails it | the generator, editors |
| `copy/en.json` | every learner-facing word and glyph, key to string with `{name}` slots | `apps/web/src/app/copy.ts` (`t`) |
| `states.md` | every web screen in every state, named as in the boards | anyone building a screen; `/kit` screen catalogue |
| `motion.md` | each motion token, where it plays, and what reduced motion leaves | components |
| `contrast.md` | the measured ratio of every required colour pair | the contrast test, reviewers |
| `no-ai-look.md` | the looks the product must never have | every screen review |
| `legacy/` | the previous design, frozen for the mobile app until it is redesigned | `packages/app`, `apps/mobile` |

Rules of the folder:

- Change a value here, never in a client. A client that needs a value the file lacks adds it here
  first; `pnpm --filter web lint` fails on any raw colour, length, duration or easing in
  `apps/web/src` (014 FR-025).
- `tokens.json` lengths are px; line heights are unitless; tracking is in em; colours are 6-digit
  hex or `rgba()`. `color.dark` and `color.light` hold the same keys.
- Run `pnpm --filter web tokens` after editing `tokens.json`; a test fails while `tokens.css` is
  stale.
- A copy key is added to `copy/en.json` before a screen uses it; the copy test fails on a missing
  or unused key (014 FR-011).
