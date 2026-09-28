---
status: accepted
---

# Uncapped beta cohort, checkpoint on a fixed date

This amends rules 1–2 of [ADR-0002](./0002-mvp-soft-kill-limit.md). ADR-0002 measured the first 50 recruited learners, on the day the 50th of them reached day 30. Decided 2026-09-28, while specifying [`specs/1-mvp/005-instrumentation/spec.md`](../../specs/1-mvp/005-instrumentation/spec.md).

## Rule

1. **Checkpoint.** The checkpoint is beta launch plus 8 weeks. The founder supplies the beta launch date to the metric report; it is not derived from data.
2. **Cohort.** The candidates are everyone who reached day 0 on a beta install, minus the exclusion list (the founder and personal-favour joiners). The beta cohort is every candidate whose day 30 falls on or before the checkpoint. There is no cap.
3. **Kill limit.** D30 active and week-1 completion are computed over the beta cohort, with the thresholds of ADR-0002 unchanged: missed if D30 active is below 10% or week-1 completion is below 40%. A beta cohort under 50 learners is a miss on its own.
4. **Later candidates.** Candidates whose day 30 falls after the checkpoint are reported separately and are not part of the verdict.

## Considered Options

- **First 50 learners by day 0.** Rejected in favour of measuring everyone eligible.
- **Keep the 50th learner's day 30 as the checkpoint, with an uncapped cohort.** Rejected: on that date only the first 50 have reached day 30, so it measures the same 50 learners as before.

## Consequences

The checkpoint date is known at beta launch, so the decision ADR's 7-day deadline is known in advance. To count, a learner's day 0 must fall no later than 26 days after beta launch, since day 0 plus 30 must be on or before launch plus 56. Recruitment therefore has under 4 weeks, not 8, to bring in 50 learners.
