---
status: accepted
---

# Drop the pre-build gate; build the MVP and validate with real users

README.md required an Enki post-mortem and a 2-week demand probe before any product code. The all-skills pivot (2026-09-18) made the probe's Kubernetes-only criteria stale, so on 2026-09-26 we dropped the gate rather than rewrite it: Stage 0 (probe) is skipped and `specs/1-mvp/` is the first stage. Validation comes from a real beta cohort, measured against the kill limit in [ADR-0002](./0002-mvp-soft-kill-limit.md).

## Consequences

- README.md's gate and kill criteria no longer bind; README.md stays unedited until a re-assessment pass.
- The Enki post-mortem is not done. Nothing learned from Enki informs the MVP unless someone writes it later.
