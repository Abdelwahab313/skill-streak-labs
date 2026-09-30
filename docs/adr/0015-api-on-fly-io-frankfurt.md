---
status: accepted
---

# The Go API runs on one pinned Fly.io Machine in Frankfurt

The API needs an always-on host for sync, the 004 silent cancel, the 007
beta sign-up form and the 012 web client. Decided by the owner on 2026-09-30, from the
options in [`specs/1-mvp/004-streak-push/plan.md`](../../specs/1-mvp/004-streak-push/plan.md)
"Decisions needing an ADR" 2. This is also the decision for 003 T005.

## Rule

- One Fly.io `shared-cpu-1x` 512 MB Machine in `fra`, with
  `min_machines_running = 1` so the Machine never sleeps.
- Deployed from the API's Dockerfile. The host holds `MIN_APP_VERSION`,
  `MIN_WEB_VERSION`, `SITE_URL`, the Supabase and PostHog variables, and the
  Expo push access token as Fly secrets, never in the repo.
- No scheduler process. The reminder design needs only the request-driven API.
- One region, one Machine, no HA, for the beta.

## Why

It is about $3.19/month, sits in the EU next to Supabase EU, deploys from a
Dockerfile, and does not sleep when pinned. A sleeping host would break sync
latency and the silent cancel.

## Considered options

- Railway Hobby, `europe-west4`. A fine second choice: flat $5/month, but
  whether it keeps the API awake had to be confirmed.
- Render, Frankfurt. Rejected: the free tier spins down when idle (assumed in
  004 research.md 4), and the paid price was not verified.
- A VPS with systemd. Rejected: patching, TLS, deploys and backups become the
  founder's job inside the 12-week timebox ([ADR-0004](./0004-mvp-build-timebox.md)).

## Consequences

Fly.io billing needs a card from day one. A single Machine means a restart is
downtime; clients already keep working offline and sync later. Whether Fly's
proxy sets `X-Forwarded-For`/`Fly-Client-IP` for the 007 form is recorded in 007
plan.md Claims when the host is live (007 T005). Revisit when there are
learners outside the EU, or at the stage-2 grill.
