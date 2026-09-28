---
status: accepted, amended by ADR-0008
---

# MVP kill limit is soft, with a fixed review rule

With the pre-build gate dropped ([ADR-0001](./0001-drop-pre-build-gate.md)), the MVP needs a stop condition. It has a solo decider and a large sunk content investment. We chose a soft kill limit: a miss triggers a review instead of an automatic stop. We then wrote the review rule tightly enough that sunk cost cannot keep the project going forever. Decided 2026-09-27.

## Rule

Rules 1–2 are amended by [ADR-0008](./0008-uncapped-cohort-fixed-checkpoint.md): the cohort is uncapped and the checkpoint is beta launch plus 8 weeks.

1. **Kill limit.** The beta cohort is 50 recruited learners. The limit is missed if D30 active is below 10% or week-1 completion is below 40%. Missing either metric is enough. The metrics are defined exactly in `CONTEXT.md`: D30 active is exact-day, and week-1 completion is at least 4 of days 0–6.
2. **Checkpoint.** The limit is measured once, on the day the 50th user reaches day 30. If the cohort has fewer than 50 users 8 weeks after beta launch, that counts as a miss.
3. **Decision within 7 days.** After a miss, a decision ADR is due within 7 days of the checkpoint. It picks exactly one of: continue, pivot, or kill.
4. **Continue needs a continue hypothesis.** The hypothesis must be falsifiable and name the metric, the change, and the new target. A reason that can't be falsified doesn't qualify.
5. **One extension.** The extension lasts 6 weeks and uses a new cohort measured against the same thresholds. Missing it is a hard kill: product code stops, the repo is archived, and a post-mortem is written.
6. **Pivot means a new stage.** A pivot opens a new stage with its own criteria. It does not count as an extension.

## Considered Options

- **Hard auto-kill on first miss.** Rejected because a 50-user cohort is noisy and one miss is weak evidence.
- **Soft limit with an open-ended review.** Rejected because with a solo decider it turns into "one more tweak" forever.
