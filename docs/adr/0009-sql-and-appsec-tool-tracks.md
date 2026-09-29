---
status: accepted
---

# Add `sql` and `appsec` as schema-1 tool tracks, held out of the launch bundle

A demand check on 2026-09-28 ranked cross-engine SQL and application security among the most-used skills the bank does not cover (docs/skill-gap-research-2026-09-28.md). The `postgres` track tests PostgreSQL only, and security appears only as tool facts inside other tracks. On 2026-09-29 the owner skipped the grill and asked for authoring to start. We add two tracks: `sql` (28 lessons, PostgreSQL 17 / MySQL 8.4 / SQLite 3.51, 40% cross-engine divergence) and `appsec` (30 lessons, anchored to OWASP Top 10:2025 and ASVS 5.0). Both use schema 1 with plain `### Why not` and launch formats only, and both are held out of the launch bundle like the scenario tracks.

## Considered Options

- **Extend `postgres` with query-scenario lessons.** No new slug, but MySQL and SQLite items break a PostgreSQL-only track, and ADR-0003 limits shipped tracks to fixes until the checkpoint.
- **Schema 2 for `appsec`.** Richer formats (`review-diff`, `min-edit`), but about 600 items and four formats the MVP renderer cannot show, the same gap that hides 55% of `linux`.
- **`### Tradeoffs` verdicts.** Built for strategy choices where several options are viable; these tracks test defects and dialect facts with one right answer.
- **Grow `backend-engineering`'s `access-security` domain instead of `appsec`.** Cheaper, but leaves browser, supply-chain and crypto material without a home.

## Consequences

- Rollout follows the scenario tracks: three pilot lessons per track, cold re-key, owner review, then fan-out.
- SQL Server is out: its images are amd64-only and cannot be verified on the arm64 authoring host.
- `appsec` overlaps `backend-engineering-L2-04` and `nestjs` security lessons; the split is framing (defect in an artifact vs strategy under constraints), with `also` cross-lists instead of restated facts.
