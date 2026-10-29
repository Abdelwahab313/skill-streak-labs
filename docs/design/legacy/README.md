# Design guide

The design decisions of SkillStreak as data, so that the mobile app and the
web client render the same product without reading each other's code or the
mockups (ADR-0012, `specs/1-mvp/011-shared-layer/`). `mockups/` are grooming
artifacts; when they and this folder disagree, this folder wins.

| File | What | Read by |
| --- | --- | --- |
| `tokens.json` | colours, fonts, type scale, spacing, radii, ring, motion, contrast rule, skin fonts | `packages/app/src/tokens.ts` (imports it), `apps/mobile/src/theme.ts` (through `app`), 012's CSS-variable generator |
| `tokens.schema.json` | the shape of `tokens.json`; `packages/app/test/tokens.test.ts` checks it | editors, the test |
| `copy/terminal.json`, `copy/plain.json` | every learner-facing word and glyph per skin; identical key sets | `packages/app/src/copy/index.ts` |
| `states.md` | every shared screen in every state (loading, empty, error, offline, busy, done, disabled): Onboarding, Session, Done (with the 006 door card), NothingDue, Profile, Tracks, SignIn, KeepWhich, Account, WorkEmail | anyone building a screen |
| `motion.md` | the motion grammar as numbers and where each is used | renderers |
| `contrast.md` | the 4.5:1 rule, the measured ratios, the `textDim` exception | renderers, the test |
| `no-ai-look.md` | the looks the product must never have | every screen review |

Rules of the folder:

- Change a value here, never in a client. A client that needs a value the
  file lacks adds it here first.
- `tokens.json` values are numbers in dp (mobile) and px (web); colours are
  6-digit hex or `rgba()`.
- A copy key is added to both skin files in the same commit; the package type
  fails otherwise.
