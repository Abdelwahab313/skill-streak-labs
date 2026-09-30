---
status: accepted
---

# Individual developer accounts on both stores for the beta

The beta ships through TestFlight and Play testing tracks. Decided by the owner on
2026-09-30, from [`specs/1-mvp/009-beta-launch/spec.md`](../../specs/1-mvp/009-beta-launch/spec.md)
"Decisions needing an ADR" 1.

## Rule

- The Apple Developer Program ($99/year) and the Google Play developer account
  ($25 once) are both enrolled as an individual, not an organisation.
- The seller name is the founder's personal legal name.

## Why

It is the fastest path: no legal entity, no D-U-N-S number, no verification
lead time inside the 81 days left before 2026-12-20. The beta needs no production
release, so the Play personal-account rule (a 12-tester, 14-day closed test
before production, for accounts created after 2023-11-13) does not apply yet.

## Considered options

- Organisation accounts. Rejected for now: a legal entity and D-U-N-S on both
  stores would put the 2026-11-29 dry run at risk.

## Consequences

The founder's legal name is public on the store listing. Apple can convert
an individual membership to an organisation (assumed); a personal Play account
cannot convert, so a later organisation account means an app transfer
(assumed). Revisit at the stage-2 grill, before any production release.
