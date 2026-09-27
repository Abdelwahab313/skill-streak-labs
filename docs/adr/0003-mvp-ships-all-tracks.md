---
status: accepted
---

# The MVP ships all 12 tech tracks, frozen, with a retire-on-rot rule

README.md planned one track and ruled out multi-track for the MVP. That rule came from the Kubernetes-only scope. By 2026-09-27, 12 tech tracks (353 lessons) were authored and verified, and the per-skill goal picker needs several skills to mean anything. We ship all 12. The kill limit measures learners, not tracks ([ADR-0002](./0002-mvp-soft-kill-limit.md)), so having only about 4 learners per track does not weaken the verdict.

## Consequences

- **Track freeze.** The shipped set is these 12 tracks until the MVP checkpoint; shipped-track content work is limited to fixes and re-verification. New tracks may be authored and verified in parallel (decided 2026-09-27) but stay out of the launch bundle, and any app work they need waits for the checkpoint, so the cohort's verdict is measured on unchanged content and the timebox is untouched.
- **Retire on rot.** A track that fails the validator or re-verification and cannot be fixed within a week is hidden, not shipped stale. Verified content is the quality promise, so a missing track costs less than a wrong answer.
- Re-verifying 12 tracks is a recurring cost from day one.
