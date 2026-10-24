---
status: accepted
---

# `js-semantics` takes as many lessons as valid questions need

ADR-0018 gave the `typescript` track 30 lessons, of which `js-semantics` (20%) is about 6. A coverage audit on 2026-10-24 mapped three public JavaScript question collections against the bank: lydiahallie/javascript-questions (155 output questions, 4 covered), sudheerj/javascript-interview-questions (427 in-scope entries, 16 covered) and Chalarangelo/30-seconds-of-interviews (58 JavaScript questions, 10 covered). Six lessons cannot hold that ground. The owner decided on 2026-10-24 that the bank should be broad: lesson count is not capped, and a question needs to be valid, not mapped to a source question.

`js-semantics` grows by 18 lessons (L1 3 · L2 7 · L3 6 · L4 2) beside the 30 planned in ADR-0018, and may grow again on the same terms. The three collections are a concept checklist only: every item is written fresh under AUTHORING.md (own wording and code, a job moment at L2 and above, `reveal.verified_output` from `node:26`). sudheerj carries no license, so nothing of its text or code is reused; the other two are MIT and are not copied either, because their items are bare "what's the output?" puzzles.

## Considered Options

- **Keep the ADR-0018 shape and pick the best 72 questions.** Cheaper to verify, but leaves most of the mapped mechanisms (scope and hoisting, closures, prototypes and classes, descriptors, generators, collections, Proxy) untested.
- **Split out a `javascript` track now.** Rejected for the same reason as in ADR-0018: a third held track's pilot and re-verification cost before any payer signal. The domain can still be promoted later, since lesson ids only name the track.
- **Import the questions with attribution.** Lydia's and 30-seconds' MIT text could be reused, but 59 of Lydia's 155 are puzzles with no job moment, 5 assume sloppy mode and 2 have wrong explanations; every kept item would need rewriting anyway.

## Consequences

- `domain_weights` stay as ADR-0018 set them; `js-semantics` has more lessons to walk through at the same 20% share of a session.
- JS-only code items run in `node:26` and paste the `node --version` line; `tsc` runs only on TypeScript code.
- DOM event propagation and delegation stay in `frontend-engineering`; module loading stays in `nodejs`.
