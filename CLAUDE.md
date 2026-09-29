# SkillStreak

Daily spaced-repetition skill app: Learn / Refresh / Polish any skill. The build
contract is `README.md`, but README, `docs/assessment.md` and `docs/strategy.md`
predate the all-skills pivot and are stale — flag conflicts, don't silently follow
or rewrite them.

Stack (pinned 2026-09-26, see `docs/idea.md`): React Native (Expo) mobile, thin Go
API (`pgx` + `sqlc`) on Postgres, FSRS in a shared TypeScript `core` package only
(never reimplemented server-side), content as versioned data. MVP web = static
Astro site only; dashboard stack decided in `specs/2-b2b/`.

## Workflow: grill, then spec, then build

Work moves through three gates. Skipping a gate needs the user's explicit say-so.

### 1. Grooming — broad ideas get grilled

Any broad or high-level idea is grilled before it becomes a spec: a new app stage,
feature area, business-model or pricing change, scope pivot, new skill category,
or anything that changes what the product *is*.

- Use `/grill-with-docs` by default. It resolves terms into `CONTEXT.md` (glossary
  only, no implementation detail) and records hard-to-reverse trade-offs as ADRs in
  `docs/adr/`.
- Use `/grilling` for a quick stress-test that should leave no docs behind.
- Grooming ends when the grill's frontier is empty and the user confirms shared
  understanding. Only then open a spec.

Small, well-understood changes (a bug fix, a copy tweak, a single-screen polish)
skip grooming and go straight to a spec or, if trivial, straight to code.

### 2. Spec-driven development — every build unit has a spec

The app is built in stages; each stage and each feature inside it lives under
`specs/`:

```
specs/
  0-probe/          landing page, web demo quiz, email capture (demand probe)
  1-mvp/            mobile loop, widget, push, Go API, sync
  2-<tbd>/          chosen by grill at MVP checkpoint from payer signal:
                    2-b2b/ (team dashboard, seats) or 2-subscription/
    stage.md        entry gate, exit criteria, kill criteria for the stage
    NNN-<feature>/
      spec.md       what and why: user stories, acceptance criteria, non-goals
      plan.md       how: design, data model, API contracts, screens touched
      tasks.md      ordered, independently verifiable tasks with checkboxes
```

Create stage and feature folders lazily, when the first spec is written.

Rules:
- Each file is approved by the user before the next is written:
  `spec.md` → `plan.md` → `tasks.md` → code. No product code without an approved
  `tasks.md`.
- A stage opens only when the previous stage's `stage.md` exit criteria are met.
  The README's gate (Enki post-mortem + demand probe before product code) was
  dropped by the user on 2026-09-26: build the MVP now and validate with real
  users. Stage 0 is skipped; `specs/1-mvp/` is the first stage.
- Acceptance criteria are testable statements ("When X, the system shows Y"), not
  aspirations. `tasks.md` items each name how they are verified.
- Mark every load-bearing claim in a spec or plan as verified (with source, file:line
  or command, and date) or assumed. Verify the assumptions that would cost real time
  if wrong.
- The spec is the source of truth. If implementation has to diverge, update the
  spec in place first (final values only, no correction trail), then the code.
- Implement task by task; tick the checkbox only after its verification passes.
  Before calling a feature done, check it against every acceptance criterion in
  `spec.md`.

### Out of the spec flow

- **Content freeze (010).** Markdown content edits are frozen from 2026-09-29
  (spec `specs/1-mvp/010-question-bank/`, tag `bank-freeze`): nothing under
  `content/*/` changes until the bank is in Postgres. The pending items become the
  first change sets after cutover: go, 42 non-launch items without `### Launch`;
  go, 28 frontmatters still pinned "Go 1.23"/"1.23+"; the BR distractor repair
  (`docs/br-distractor-audit-2026-09-28.md`); the sql and appsec fan-out after the
  three pilots each; linux BR-03 q12 conntrack stem.
- **Content** (`content/`) already has its spec: `content/SCHEMA.md`,
  `content/AUTHORING.md`, `content/TRACKS.md`. Run
  `python3 scripts/validate_content.py` after any content edit; never ship content
  that fails it. Then regenerate `exports/` with `python3 scripts/export_questions.py`.
- **Mockups** (`mockups/`) are grooming artifacts for exploring design, not product
  code. Decisions that come out of them go into the relevant `spec.md` or `plan.md`.
