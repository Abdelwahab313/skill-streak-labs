---
name: team-handoff
description: Start, resume or rotate a SkillStreak team run (lead, arch and workers as herdr terminals), and the lead's dispatch and merge routine. Covers the ~/.skillstreak-lead state layout, STATE.md shape, when to rotate, keeping a lead's context small, and how to start a worker in its own worktree. Use when the owner says "start the team", "resume the team", "rotate lead", when a team session passes 35% context, or when a lead takes over.
---

# Team run and handoff

Roles, addressing, rotation and resources are in `docs/team.md`; worker rules in
`docs/worker-brief.md`. This skill is the how-to.

## State layout (`~/.skillstreak-lead/`)

| Path | What it holds |
|---|---|
| `team/start.sh` | starts `skillstreak-root` and `lead` |
| `<role>/STATE.md` | that role's current snapshot only, about 150 lines at most |
| `lead/QUESTIONS.md` | the owner queue, one line per question |
| `handoffs/<name>.md` | a worker's handoff when it rotates mid-task |
| `reports/<task>-<name>.md` | hand-back reports; `lead` reads these, never worker screens |
| `evidence/<task>/` | screenshots and logs |
| `locks/e2e/` | present while someone runs `apps/web` e2e; `owner` names the holder |
| `log/<role>-<date>.md` | append-only notes; grep when needed |

## lead STATE.md shape (rewrite it, do not append)

1. Header: date, `main` sha, last `merge-check` result and sha, disk free.
2. Live workers: name, worktree, model (read from its screen), feature and tasks, port, bar %.
3. Resources: browser leases, e2e lock holder, `ss-pg` state and pending migrations.
4. NEXT: numbered queue, each item with the gate it waits on.
5. Feature status: one line per feature (ticked/total, in flight).

## Start a worker

```sh
REPO=/Users/abdelwahab/projects/playground/skill-streak
WT=/Users/abdelwahab/projects/playground/skill-streak-wt/impl-a
git -C $REPO worktree add -b impl/a $WT main          # once per name
mise exec pnpm@10.23.0 -- pnpm --dir $WT install --frozen-lockfile
SPACE=$(hc get skillstreak-root | jq -r '.labels["herdr.space"] // empty')
env -u HC_TERMINAL_ID hc run --bg --name impl-a --parent skillstreak-root ${SPACE:+--label herdr.space=$SPACE} \
  --cwd $WT skillstreak-implementer \
  "Implement T0xx..T0yy from specs/1-mvp/NNN-name/tasks.md. Follow $REPO/docs/worker-brief.md. Your Vite port is 5291. Report to lead."
```

Reuse a merged, clean worktree for the next feature with `git -C $WT rebase main` (or a new
branch from `main`); never reset a worktree that has uncommitted work.
Check `first_message.sent` in the JSON, then `hc read impl-a --lines 6` for the model.
Templates: `skillstreak-architect`, `skillstreak-implementer` (`-sonnet`), `skillstreak-qa`
(`-sonnet`), `skillstreak-product-lead`, `skillstreak-product-designer` (`hc templates`).
`arch`, `product-lead` and `designer` run in the main tree (`--cwd $REPO`); they edit only
docs, and `lead` commits their approved files. A worker that drives a browser takes a lease
first: `agent-browser lease --for <name> --wait 900`.

## When to rotate

- Read the bar, never a self-report: `hc read <name> --lines 3`, find `NN%`.
- Rotate at 35-40% at a clean point: no merge half-done, no message waiting on a reply.

## Rotate steps

1. Finish or park the current merge. `rtk git status` in the main tree; never stash or commit
   the owner's files.
2. Rewrite `<role>/STATE.md` (a worker writes `handoffs/<name>.md`).
3. Tell `skillstreak-root` you are ready. Root runs `hc kill <name>` and starts the successor
   with the same name (for lead, rerun `~/.skillstreak-lead/team/start.sh`). Always pass
   `--model`.
4. Nobody re-points: senders address the role name.

## Keep a lead's context small

- Startup reads: `docs/team.md`, `lead/STATE.md`, this skill. Nothing else unless a task needs
  one line of it (grep it).
- Verdicts come from `reports/` files, not screens. To check a worker is alive:
  `hc read <name> --lines 6`.
- Review without pulling the diff in: `rtk git show --stat <sha>`, then the `architect` agent
  as a read-only subagent with the sha and the task card; verdict under 150 words. Read raw
  lines only where flagged.
- Wait with `hc wait --children any`, never sleep or poll.

## Merge routine (lead)

1. `scripts/merge-check.sh <worktree>` (add `--mobile` for mobile cards); any FAIL goes back to
   the worker.
2. Reviewer verdict against the card.
3. `rtk git merge --ff-only <branch>` in the main tree.
4. A migration under `api/db` merged: `make db-backup`, then `make db-migrate` once per batch.
5. Send the task to a `qa-n`; merge its tick branch after `merge-check`.
6. Remove a worktree only when merged, clean and with no live worker; keep its `node_modules`.

## Rules every lead carries

- Never answer a worker's permission dialog. A worker stuck on one: kill it, release its leases
  and the e2e lock, start a fresh one with brief rule 13 spelled out.
- Dependency changes, pushes, deploys, `bank.py publish` and every spec/plan/tasks/ADR
  approval are the owner's.
- No backticks inside a double-quoted `hc send`.
