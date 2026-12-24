# Mockups

Grooming artifacts for exploring design, not product code (`CLAUDE.md`, "Mockups"). Decisions that
come out of them go into a `spec.md` or `plan.md`. Where a mockup and `docs/design/` disagree,
`docs/design/` wins.

| Folder | What | Status |
| --- | --- | --- |
| `redesign-2026-10/` | The "Marked by hand" delivery: brief, boards, tokens, copy, mechanics changes 1 to 28. | Built. It is the source of `docs/design/` (spec 014) and of the web client. |
| `second-edition-2026-12/` | A proposal that extends "Marked by hand" to a desktop workspace with a track list, XP beside the verdict, a recall figure and a standing. Mechanics changes 29 to 42. | Proposed. Nothing is specced; its README lists what needs a grill first. |

There is one design: "Marked by hand". Both folders are in it.

## Removed

The mockups of the design before it, "Terminal Prestige" (near-black canvas, one green accent,
Inter and JetBrains Mono), were removed on 2026-12-11: the root pages `index`, `landing`, `home`,
`onboarding`, `goal`, `quiz`, `quiz-spanish`, `skill`, `dashboard`, `performance` and `settings`,
the three candidates under `candidates/` (`terminal-prestige`, `phosphor-crt`, `k8s-blueprint`),
and `docs/quiz-ui-inspiration.md`, the audit that fed them.

Specs 001, 002, 004, 007 and 011 cite those files by path and line as verified sources. The
citations are a record of what was read on the date given, written `<commit>:<path>` and read with
`git show`. The commit is `16fc8d5`, the last one before the removal, or `a71d762` where 011
T035 and T036 later changed the text that was cited.

## Where the earlier design is still live

Removing these mockups does not change any client. One client still wears "Terminal Prestige", by
a spec in force, and moving it is product work that is specced but gated:

- **Mobile and the Android widget** read `docs/design/legacy/` (014 FR-006: the previous design,
  frozen for mobile until it is redesigned). `packages/app`, `apps/mobile` and their tests depend
  on that folder, so it stays. 018 Part B covers the move and waits on the post-launch mobile
  decision (ADR-0021).

The web client (`apps/web`) and the static site (`apps/site`, since 018 Part A) are "Marked by
hand" throughout.
