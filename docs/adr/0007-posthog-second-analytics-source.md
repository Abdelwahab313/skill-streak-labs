---
status: accepted
---

# PostHog Cloud EU as the second analytics source

The kill limit ([ADR-0002](./0002-mvp-soft-kill-limit.md)) must be computed from two independent sources, so that a wrong query or a lost record shows up as a disagreement instead of a wrong verdict (`specs/1-mvp/stage.md`, Risks: "Metric correctness"). The first source is the server's own record: the `daily_session` rows 003 syncs, plus the install-only done records 005 adds for learners who never sign in. Decided 2026-09-28, in [`specs/1-mvp/005-instrumentation/spec.md`](../../specs/1-mvp/005-instrumentation/spec.md).

## Rule

- The second source is PostHog Cloud, EU region. The app sends events to it directly through the PostHog React Native SDK. Nothing in the Go API or Postgres is on that path.
- Events are keyed by the 003 install id. The link to a learner id after sign-in is carried in an event, not through PostHog's person merging.
- Only the events the kill limit and checkpoint need are sent. Autocapture, lifecycle events, screen views and session replay stay off.
- Events carry no personal data: no email, name, email domain or free text, and PostHog stores no client IP.
- Analytics is on by default with no in-app toggle. It is disclosed in the privacy policy (007) and the beta invite.

## Why

Per-learner reconciliation needs per-learner, per-day rows out of the second source. PostHog exposes them through a SQL query API, and its free tier covers an MVP cohort's volume many times over.

## Considered Options

- **Firebase Analytics.** Rejected: per-learner, per-event export needs the BigQuery link, which adds a Google Cloud project and billing account to a one-query job.
- **Aptabase.** Rejected: it reports anonymous aggregates only, so a disagreement cannot be traced to a learner or a day.
- **Our own event table in Postgres.** Rejected: it shares the server, the database and the sync path with the first source, so it is not independent. A bug in either would show up in both.

## Consequences

The kill-limit verdict depends on a PostHog account that the founder owns. The metric logic can still be built and tested against fixture rows without it. Account deletion leaves events in PostHog unless they are deleted there too. Revisit if PostHog's free tier, EU hosting or query API changes, or if the privacy policy review finds default-on analytics inadequate.
