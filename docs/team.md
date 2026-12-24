# The SkillStreak agent team

How a team run is organised: several Claude sessions as herdr-core terminals (`hc`), each
implementer and QA in its own git worktree, one `lead` holding `main`. Worker rules are in
[`worker-brief.md`](worker-brief.md). The role prompts in `.claude/agents/`, the
`team-handoff` skill and `~/.skillstreak-lead/team/start.sh` point here and do not restate it.
If a rule changes, change it here.

**Agents draft, critique, build and verify; only the owner approves** a `spec.md`, `plan.md`
or `tasks.md`, an ADR, a constitution amendment, a stage gate, a feature's acceptance, a
content `publish`, and any push or deploy. Exception: a card edit that does not change
behaviour (test-only, type-fix, a narrowed or re-pointed Verify) needs no owner approval;
`lead` or `arch` approves it and `lead` logs it. Cards that follow an approved plan count as
approved; only off-plan behaviour or scope goes to the owner.

**Finish first, WIP 3.** At most 3 features in build at once. A feature in QA or waiting on
the owner does not count. Features in QA close first, then the ones closest to acceptance.
Order follows `specs/1-mvp/stage.md` (cut order, beta launch 2027-01-17).

**Status lives in `tasks.md` checkboxes**, ticked only by QA. No other tracker.

## Roles: one owner per thing

| Name (`hc --name`) | Template / model | Owns, and is the only one that writes it | Never |
|---|---|---|---|
| `skillstreak-root` | zsh shell | parent of every session; the owner's tab | rotates |
| `lead` | claude, Opus | merges to `main`, every `skill-streak-wt/*` worktree and branch, dispatch, the `ss-pg` dev database, the e2e stack, the owner queue `~/.skillstreak-lead/lead/QUESTIONS.md` | code, spec edits, ticks |
| `arch` | `skillstreak-architect` | `plan.md`, `tasks.md`, task cards, ADR drafts, rulings, review findings | code, merges |
| `product-lead`, `designer` | `skillstreak-product-lead`, `skillstreak-product-designer` | `spec.md` drafts; screens, flows, copy, `mockups/` | plan, tasks, code |
| `impl-a` .. `impl-c` | `skillstreak-implementer` (Opus) or `-sonnet` | its own worktree `skill-streak-wt/impl-<x>` and branch `impl/<x>` | ticks, `main`, other worktrees, spec/plan/tasks |
| `qa-1`, `qa-2` | `skillstreak-qa-sonnet` (`skillstreak-qa` for hard checks) | ticks in `tasks.md`, on branch `qa/<n>` in `skill-streak-wt/qa-<n>` | code fixes |

- **One lead.** No other session merges to `main`, moves a worktree, resets `ss-pg`, or runs
  `make draft-rebuild`, `db-migrate` or `db-restore`.
- **At most 6 workers** under `lead` at once.
- **Models.** Opus plans, builds and reviews; Sonnet runs QA and small cards. Fable only when
  the owner names it.
- **Content work is not a team lane by default.** Change sets go through `bank.py` against
  the shared `ss-pg` draft; `lead` assigns at most one content worker at a time, and only the
  owner runs `bank.py publish`.

## Addressing

- Send to a role name, never a terminal id: `hc send lead "..."`.
- Workers report only to `lead`. A request that belongs to another role is forwarded to that
  role, never acted on.
- **One channel to the owner: `lead`.** It keeps every open question in `QUESTIONS.md`, one
  line each with its source and a recommended answer, and brings them in one batch when work
  is blocked or once a day. A reversible detail carries "default unless you object" and the
  default; approvals of spec, plan, tasks, ADRs and gates never default.
- Reports travel as files. A worker writes its hand-back report to
  `~/.skillstreak-lead/reports/<task>-<name>.md` and sends only
  `hc send lead "<name>: DONE|BLOCKED <task> <sha> ~/.skillstreak-lead/reports/<file>"`.
  `lead` reads the report file, never a worker's screen. No backticks inside a double-quoted
  `hc send`.

## Hand-back report

```
VERDICT: ready | changes-needed | blocked | pass | fail
SHA: <rebased sha, or none>
FILES: <path> — <what changed>
COMMANDS: <command> — <shortest decisive output line>
FINDINGS: <blocker|major|minor> · <file:line> · <problem> · <fix>
OWNER QUESTIONS: <question> — recommended: <answer> — because: <reason>
NEXT: <role> — <the input it needs>
```

## Starting and rotating

- `~/.skillstreak-lead/team/start.sh` starts `skillstreak-root` and `lead`. Every session
  starts with `--parent skillstreak-root` and `--label herdr.space=<root's space>`, so
  retiring a `lead` never kills workers and every session opens in its own visible tab.
- Never start a helper, background job or session from a role's terminal without
  `env -u HC_TERMINAL_ID`: a child that inherits the id receives that role's mail.
- **Rotate any session at 35-40% context**, at a clean point: no merge half-done, no message
  waiting on a reply. Read the bar (`hc read <name> --lines 3`), never a self-report. The
  session writes its state file and stops; `lead` kills it (`hc kill <name>`, idle and clean
  worktree only) and starts a fresh one under the same name.
- **A worker session lives for one feature's cards** (impl) or one tick batch (QA). Then it
  writes its handoff and stops; the next gets a fresh session under the same name.
- State lives in `~/.skillstreak-lead/<role>/STATE.md` (a snapshot, rewritten, about 150
  lines at most) and worker handoffs in `~/.skillstreak-lead/handoffs/<name>.md`. Never in
  `/tmp`.

## Shared resources: one holder at a time

| Resource | Holder | How others get it |
|---|---|---|
| `main` | `lead` | report a rebased sha; `lead` runs `scripts/merge-check.sh`, then `git merge --ff-only` |
| `ss-pg` (port 5432: bank draft, dev API data) | `lead` | read-only use; ask `lead` for migrate, rebuild, restore or a content worker slot. Before a migration: `make db-backup` |
| e2e stack: local API + `vite preview` on 4173 (`apps/web/playwright.config.ts` pins it) | one runner at a time | take the lock `mkdir ~/.skillstreak-lead/locks/e2e` (fails if held), remove it when done; name the holder in `~/.skillstreak-lead/locks/e2e/owner` |
| Browsers 9222, 9223, 9224 | `agent-browser lease` | lease before Playwright MCP or `agent-shot`, release after |
| Go tests | nobody | testcontainers starts a private Postgres per run; Docker must be up |
| Dependency changes, pushes, deploys (`wrangler`), `bank.py publish` | the owner | ask through `lead`. `pnpm install --frozen-lockfile` in a new worktree is allowed (brief rule 8) |

Vite dev ports, fixed per name (5173 and 4173 stay free for the owner and e2e):

| impl-a | impl-b | impl-c | qa-1 | qa-2 | designer | lead |
|---|---|---|---|---|---|---|
| 5291 | 5292 | 5293 | 5294 | 5295 | 5296 | 5297 |

## Per-feature loop

1. **Spec.** The product-lead drafts from `.specify/templates/`; the designer adds per-screen
   behaviour. The architect reviews; a blocker sends the draft back. After 2 rounds, a
   remaining disagreement goes to the owner as one question with a recommendation. **The
   owner approves.**
2. **Plan.** The architect writes it with `speckit-plan`; the designer writes "Screens" and
   "Flows". The product-lead reviews it against the spec. **The owner approves.**
3. **Tasks.** The architect writes task cards (below) with `speckit-tasks`, then runs
   `speckit-analyze`. **The owner approves.**
4. **Build.** `lead` picks the next card in feature order.
   - `lead` starts `impl-x` in its worktree with the feature, task ids, its port and "report
     to lead".
   - Before building, `impl-x` runs the card's Verify against the acceptance scenario it
     serves, so a card that cannot prove its scenario is caught before code is written.
   - One commit per task: any card edit, the code and the tests together.
   - `impl-x` reports a rebased sha. `lead` runs `scripts/merge-check.sh`, has the diff
     reviewed against the card (the `architect` agent as a read-only subagent, verdict under
     150 words), then fast-forwards `main`.
   - `lead` sends the task to `qa-n`; QA ticks on `qa/<n>`, one tick commit per batch; `lead`
     runs `merge-check` on the tick branch and fast-forwards it.
   - A QA finding that is the same defect as an open card goes into that card.
   - After 3 failed rounds on one task, it goes to the architect, then to the owner.
5. **Done.** QA checks every acceptance criterion in `spec.md`; the architect confirms the
   constitution checks; the owner accepts.

## Task cards and document size

- **A task in `tasks.md` is a self-contained card**: Files, the plan decisions it needs
  copied in (not a pointer to a section), the acceptance criteria it serves quoted, Verify,
  Surface (web, mobile, API, core). A worker reads its card and the files it names; it opens
  `plan.md` or `spec.md` only when the card is wrong or incomplete, and reports that.
- **Size limits.** Live `plan.md` and `tasks.md` under 60 KB each, `spec.md` under 50 KB.
  Past that, the architect splits the plan by area (`plan-<area>.md`).
- **Ticked tasks leave the live file.** When a phase is fully ticked, the architect moves its
  cards to `tasks-done.md` beside it, in the next batch the owner approves.

## Speckit in this repo

- Never run `.specify/scripts/bash/create-new-feature.sh`: features nest under
  `specs/<stage>/`. Create `specs/1-mvp/NNN-<name>/` by hand from `.specify/templates/` and
  point `.specify/feature.json` at it before `speckit-plan`, `speckit-tasks` or
  `speckit-analyze`.
- `feature.json` names one feature at a time, so only one agent at a time runs a speckit
  skill (the architect, in the main tree).
- `speckit-implement` is not used in a team run; build through the loop above. Only QA ticks.

## Known weaknesses

- **No field evidence.** Five agents agreeing is not evidence about learners. Every claim
  about learner behaviour stays "assumed" until beta data or a logged conversation supports it.
- **Reviewer drift.** Reviews run as fresh agents with a fixed checklist; QA never sees the
  implementer's reasoning, only its diff and report.
- **The approval queue is the bottleneck** by design; `lead` batches questions.
