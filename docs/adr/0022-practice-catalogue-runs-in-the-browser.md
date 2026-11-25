---
status: accepted
---

# Practice is a separate catalogue whose code runs in the learner's browser

On 2026-10-29 the owner put Practice (drills and PR reviews, from the
2026-10 redesign) into stage 1, shipped during the beta and first in the cut
order (ADR-0021). Four choices shape it.

- **Source: Labs, converted by editors.** Review rooms become PR reviews (the
  listed bugs become seeded issues with lines and a category); workbench
  stages and incident drills become drills (visible tests from the starter,
  hidden tests written by an editor). Every item is written, solved and
  checked by a person before learners see it, the same promise as cards.
  Labs stays the authoring workspace.
- **Catalogue: separate from tracks.** Every learner can open all of
  Practice, filtered by level and stack. Items do not belong to a track and
  do not feed the daily session: a miss is taught on the result screen
  (explanation and reference solution) and never becomes a card. Linking
  misses to cards is a later decision.
- **Runtime: the learner's browser, Node (JS/TS) only.** Drills run in a
  sandboxed iframe and Web Worker with no network and a time limit, under a
  small harness for `node:test`, `node:assert/strict` and
  `node:timers/promises`. Drills that need real sockets (`node:http`,
  `node:net`) are rewritten in memory or held back. PR reviews need no runtime,
  so Go and Node PR reviews both ship; Go drills come later.
- **No server execution.** Learner code never runs on SkillStreak servers.
  Drafts are stored with the learner's account so work continues on another
  device (decided 2026-11-06); the server stores them as text and never
  executes them.

## Considered options

- Server-side runner (isolated Fly Machines or gVisor) for full Go and Node.
  Rejected: arbitrary code execution on our infrastructure, abuse controls and
  cost, for a solo builder before a fixed launch date.
- WebContainers. Rejected: commercial licence, heavy, a vendor dependency, and
  still no Go.
- Practice items owned by launch tracks, with misses returning as daily cards
  (designer's mechanics change 27). Rejected for now: owner wants Practice as
  its own page and catalogue, and the Node Labs items have no launch track
  (ADR-0018 holds `nodejs` out).
