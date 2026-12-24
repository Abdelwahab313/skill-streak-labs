# SkillStreak Constitution

## Core Principles

### I. FSRS lives only in the TypeScript core
Scheduling (FSRS) MUST be implemented once, in the shared TS `core` package, and run on the
device. The server stores review logs and MUST NOT reimplement or recompute scheduling.
Rationale: two schedulers drift.

### II. Thin Go API
The API is Go stdlib + `pgx` + `sqlc` on Postgres, limited to auth, review-log sync, the
authoritative streak and timezone, push scheduling, payer-signal capture and problem-report
capture (014 spec decision 8). No ORM, no
framework, no service layer that only forwards calls.

### III. Content is versioned data
The question bank lives in Postgres and changes only through published change sets
written by `bank.py` and checked by its validator (ADR-0010). No one edits bank rows by
hand. Content that fails the validator MUST NOT ship.

### IV. Minimal diffs, no speculative abstraction
Each change solves the task in front of it with the smallest diff. No layers, flags,
config or helpers for hypothetical needs; three similar lines beat a premature
abstraction. Mobile feel is the priority where effort is spent.

### V. Verified or assumed
Every load-bearing claim in a spec or plan is marked verified (source, file:line or
command, date) or assumed. Every task names its verification, and a task is ticked only
after that verification passes.

## Scope Constraints

Scope, timebox (beta launch by 2027-01-17), cut order and feature order are fixed in
`specs/1-mvp/stage.md`. Terms follow `CONTEXT.md`; decisions follow `docs/adr/`.

## Development Workflow

Features live in `specs/1-mvp/NNN-<name>/`. `spec.md`, then `plan.md`, then `tasks.md` are each
approved by the user before the next is written; no product code before `tasks.md` is
approved. If implementation diverges, `spec.md` is updated in place first.

## Governance

This constitution defers to `CLAUDE.md` where they overlap. Amendments need user
approval and a version bump (MAJOR: principle removed or redefined; MINOR: principle
added; PATCH: wording).

**Version**: 2.0.2 | **Ratified**: 2026-09-27 | **Last Amended**: 2026-12-24
