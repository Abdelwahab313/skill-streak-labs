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

### The agent team

Five subagents in `.claude/agents/` (product-lead, product-designer, architect,
implementer, qa) carry the flow above. For a team run (`lead` and workers as herdr
terminals, one worktree each under `../skill-streak-wt/`), roles and hand-offs are in
[`docs/team.md`](docs/team.md), worker rules in [`docs/worker-brief.md`](docs/worker-brief.md),
the start/rotate/merge how-to in the `team-handoff` skill. Start with
`~/.skillstreak-lead/team/start.sh`; `scripts/merge-check.sh <worktree>` gates every merge
to `main`. Agents draft and verify; only the owner approves a file or a gate.

### Out of the spec flow

- **Content** (`content/`) lives in Postgres (`content` schema, ADR-0010), not in
  files. Docs: `content/SCHEMA.md` (question document format over
  `content/schema/*.json`), `content/AUTHORING.md` (quality rules, quotas, bank
  logins, workflow), `content/TRACKS.md` (track charters; lesson status comes from
  `bank.py lesson-status`). The only way to read or change content is
  `.venv/bin/python scripts/bank.py` (setup: `python3 -m venv .venv &&
  .venv/bin/pip install -r scripts/requirements.txt`; draft copy is the `content`
  schema in the 003 container `ss-pg`; logins in AUTHORING.md "Bank logins").
  - Workflow: `bank.py changeset new --slug <x> --reason "<why>"` prints an id
    and creates `content/changes/<id>.yaml`; `put --cs <id> <file.yaml|->`
    (also `retire`, `lesson`, `track`) validates against the schema, every rule
    and the lesson quotas, and only on success records the entry and applies it to
    the draft; reviewers read `changeset show <id> --diff`; `refresh` rebuilds the
    draft as bank + unpublished change sets; `check` compares the bank with the
    committed `apps/mobile/assets/content.json` and re-runs every rule.
    `publish <id>` is owner-only, from a clean `main`, on a merged change set;
    agents never hold `BANK_PUBLISH_URL`.
  - Never edit `content/changes/*.yaml` or bank rows by hand, and never write
    lesson markdown. Quotas apply once a lesson is `drafted`; a `planned` lesson
    takes `draft` questions one at a time and `bank.py lesson` flips it.
  - First change sets after cutover, in this order: (1) go, 42 non-launch items
    without a launch rendition (`bank.py list --track go --launch missing`);
    (2) go, 28 lessons still pinned "Go 1.23"/"1.23+" (a `lesson` entry each);
    (3) the BR distractor repair (`docs/br-distractor-audit-2026-09-28.md`);
    (4) sql and appsec fan-out after the three pilots each; (5) linux BR-03 q12
    conntrack stem.
- **Mockups** (`mockups/`) are grooming artifacts for exploring design, not product
  code. Decisions that come out of them go into the relevant `spec.md` or `plan.md`.
