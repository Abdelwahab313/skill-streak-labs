---
status: accepted
---

# Scenario tracks grade one key and reveal a verdict for every option

The backend-engineering, frontend-engineering and sre tracks test strategy choices where several options are viable in the real world. We kept single-key grading, with constraints in the stem that make exactly one strategy fit, and added a `### Tradeoffs` reveal: each option is marked `fits` (with its cost), `wins when <constraint change>` or `breaks at <failure point>`. At least one option per item, two at L3+, must be a `wins when` competitor, which rules out strawman distractors. Questions can be cross-listed into other tracks' lessons (`also`) instead of being duplicated. Decided 2026-09-27.

## Considered Options

- **Learner rates every option (ship / ship-with-cost / breaks).** Deeper, but a new format the MVP renderer cannot show, and four sub-grades per card complicate FSRS's pass/fail rating.
- **Multi-step case files.** Richest scenarios, but `case-file` is not a launch format.

## Consequences

- Single-key grading means cards render with the existing option input as soon as the freeze lifts; until the reveal screen renders `### Tradeoffs` natively, it shows in the Why not slot.
- "Verified" for a judgment item means its mechanisms are sourced or reproduced and a cold second reader picks the same key (AUTHORING.md → "Scenario tracks").
