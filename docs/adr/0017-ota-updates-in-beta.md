---
status: accepted
---

# The beta build ships with OTA updates on

Decided by the owner on 2026-09-30, from
[`specs/1-mvp/009-beta-launch/spec.md`](../../specs/1-mvp/009-beta-launch/spec.md)
"Decisions needing an ADR" 2.

## Rule

- The beta build includes `expo-updates` with
  `runtimeVersion: { policy: "appVersion" }` on the `beta` update channel.
- OTA updates carry JavaScript and asset fixes only, under 009 FR-009. Any
  native change or "significant" change (Apple guideline 2.2) is a new
  `expo.version` and a store build.
- Roll back with `eas update --republish` of the previous update on the same
  channel.

## Why

Once the beta launches, bug fixes reach every install at the next app open,
with no store round-trip and no Beta App Review wait. The choice is hard to
reverse: a build without `expo-updates` can never be reached OTA.

## Considered options

- OTA off. Rejected: every fix becomes a new build and, for anything
  significant, a Beta App Review, during the 26 days when the cohort is forming.

## Consequences

The app gains one dependency and an update check at launch. A bad update
reaches every install at once, so each update is rehearsed first (009 T012's
OTA rehearsal) and can be republished back. The Profile screen shows the update id
(009 T014) so a tester's report names the exact code they ran.
