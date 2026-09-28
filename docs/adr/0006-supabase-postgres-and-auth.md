---
status: accepted
---

# Supabase as managed Postgres and auth only

The Go API needs a Postgres host and the Expo app needs sign-in. Decided 2026-09-28, from the research in [`specs/1-mvp/003-api-sync/research.md`](../../specs/1-mvp/003-api-sync/research.md).

## Rule

- Supabase provides Postgres and Supabase Auth, nothing else. No PostgREST data path, no RLS-based authorization, no Realtime or Storage.
- The Go API owns every data path. It connects over `pgx` and verifies each request's JWT locally against Supabase's JWKS.
- The app uses `supabase-js` for auth calls only, confined to one module.
- Sign-in methods: email OTP, native Apple, native Google.
- Schema migrations use goose, owned by the Go API, not Supabase CLI migrations.
- Build on the Free plan; move to Pro before the first beta tester installs, for backups and no pausing.

## Why

Hand-built auth is the largest avoidable chunk of 003 inside the 12-week timebox ([ADR-0004](./0004-mvp-build-timebox.md)). Cost is flat at $0–25/month from 50 to 500 learners.

## Consequences

Identity lives in Supabase's `auth` schema and depends on its token issuer. Leaving later costs a forced re-sign-in and an app release, not just a `pg_dump`. Revisit if Neon Auth is shown to support email OTP plus native Apple and Google ID tokens with JWKS, or if a Stage 2 buyer needs data residency or SSO that Supabase Pro can't meet.
