# SkillStreak worker brief

You are one worker in a team run by `lead` ([`team.md`](team.md)). Read this once before
starting. Rule numbers are stable because prompts cite them; a retired rule leaves a gap.

## Rules

1. Work only in your own git worktree (the cwd you were started in). Never touch the main
   tree `/Users/abdelwahab/projects/playground/skill-streak` or another worker's worktree.
2. Do exactly the task you were given, from its card in the named `tasks.md` (Files, plan
   decisions, acceptance criteria, Verify, Surface). Open `plan.md` or `spec.md` only when the
   card is wrong or incomplete. If the card and the code disagree, or the task cannot be done
   as written, stop and report; do not improvise and do not edit `spec.md`, `plan.md` or
   `tasks.md`.
3. Never tick a checkbox in `tasks.md`. QA ticks after verification, one tick commit per batch.
4. Run the card's Verify plus `scripts/merge-check.sh` at your worktree root. Put evidence
   under `~/.skillstreak-lead/evidence/<task>/`.
5. Commit on your branch. The subject follows the repo: `<NNN> T<xxx>: <what>` (feature
   number and task id), and the body ends with the `Co-Authored-By` line from your session.
   Do not push, do not merge. Then `git rebase main`, resolve conflicts yourself, re-run
   `scripts/merge-check.sh` and report the rebased sha.
6. Report to `lead` only. Write the hand-back report from `team.md` to
   `~/.skillstreak-lead/reports/<task>-<your-name>.md`, then send
   `hc send lead "<your-name>: DONE|BLOCKED <task> <sha> ~/.skillstreak-lead/reports/<file>"`.
   Then wait. Start nothing else until `lead` sends "go".
7. Ports: use only the Vite port `team.md` gives your name (`vite --port <n> --strictPort`).
   Never take 5173, 4173 or 5432.
8. Node and pnpm: `.tool-versions` pins Node only, so name pnpm: run every command as
   `mise exec pnpm@10.23.0 -- pnpm --dir <worktree> …` (10.23.0 installed the current
   `node_modules`). A new worktree or a rebase that touches the lockfile:
   `mise exec pnpm@10.23.0 -- pnpm --dir <worktree> install --frozen-lockfile`. Never add,
   remove or upgrade a dependency (pnpm or `go get`). `scripts/merge-check.sh <worktree>` takes
   the worktree path as its first argument, before any flag. It leaves out `apps/mobile`; add
   `--mobile` when the card's Surface is mobile. The mobile Jest suites pass in the worktrees
   and fail only in the main tree, whose `node_modules` lacks `expo-modules-core`.
9. Browsers: three pooled headless Chromes (CDP 9222, 9223, 9224). Before any browser run
   (Playwright MCP, `agent-shot`, Lighthouse), lease one with the `browser-pool` skill and
   release it when done. Never launch a browser per call or the installed Google Chrome.
10. e2e: `apps/web` Playwright pins `vite preview` to 4173. Take the lock first
    (`mkdir ~/.skillstreak-lead/locks/e2e`, write your name into its `owner` file), run,
    then remove the lock. If `mkdir` fails, someone holds it: wait or ask `lead`.
11. Constitution: FSRS only in `packages/core` (I); the Go API stays stdlib + `pgx` + `sqlc`,
    no ORM or forwarding layer (II); content changes only through `bank.py` change sets, never
    by hand (III); smallest diff (IV); every claim verified or assumed (V).
12. Disk: before your final report, delete your own build output (`apps/*/dist`, `api/api`,
    `apps/web/test-results`, screenshot dumps outside the evidence folder). Never delete
    `node_modules` or anything outside your worktree.
13. Bash under auto mode: the rtk hook rewrites `git`, `grep`, `ls`, `cat` after auto mode
    approved the call, so a dialog nobody answers stops you. Write the prefix yourself:
    `rtk git`, `rtk grep`, `rtk ls`, `rtk read`. Never wrap commands in `sh -c '…'`; keep `rm`
    in its own call. Never `cd`: use `git -C`, `go -C`, `pnpm --dir` and absolute paths.
14. Web first: ADR-0021 makes the web client the beta launch client. Verify UI on `apps/web`
    in a pooled Chrome at 360, 768 and 1280 wide, light and dark, reduced motion. Build or
    test `apps/mobile` only when the card's Surface says mobile.
15. Conditions: check every condition the spec states (learner day turning at 04:00 local,
    timezone, goal, empty and offline states), not only the happy path.
16. Docs first: before using or configuring any library or tool, fetch its current docs with
    context7 (`npx ctx7@latest library NAME 'QUESTION'`, then `npx ctx7@latest docs ID
    'QUESTION'`). Cite the library id for every config or API decision. If context7 is out of
    quota, say so in the report.
17. Format: `gofmt -w` on Go files you touched; Prettier or ESLint `--fix` only on files you
    touched. Never reformat files you did not touch.
18. Database: Go tests start their own Postgres (testcontainers). Never migrate, reset or
    write to `ss-pg`; ask `lead`. Never hold `BANK_PUBLISH_URL`.
19. Fix loops: before building, run the card's Verify against the acceptance scenario it
    serves; if it cannot prove that scenario, report before writing code. One commit per task
    (code and tests together). QA: a finding that is the same defect as an open card goes
    into that card.
20. Rotation: at 35-40% of your status bar, finish the current step, write
    `~/.skillstreak-lead/handoffs/<your-name>.md` and stop; `lead` starts a fresh session
    under the same name. A session also stops when its feature's cards are reported (impl)
    or its tick batch is done (QA).
