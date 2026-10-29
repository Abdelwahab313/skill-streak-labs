---
status: superseded by ADR-0021
---

# A web client joins stage 1 after beta launch

Stage 1 originally excluded any web version of the daily loop (`stage.md` Out,
`docs/idea.md` "no Expo web target", reason unrecorded). On 2026-09-29 the user
decided the web app is a full-parity client, not a demo: same daily loop,
onboarding, goals, sign-in and sync. It is not a beta launch blocker. Mobile
launches by 2026-12-20 (ADR-0004); web ships before the checkpoint so web
learners can still enter the beta cohort. Web sits second in the cut order,
after the widget and before motion polish.

Web learners count like mobile learners: `CONTEXT.md` "Beta launch" and "Beta
cohort" now say "any beta client", and "Install" covers a browser profile.
Anonymous web use is allowed under the same rules as mobile. Cleared browser
storage makes a new install and therefore a new learner, the same known limit
as a reinstall (005 spec, Edge Cases). The user accepted that this can add
one-day learners to the cohort and push week-1 completion and D30 active down;
the 005 report should flag web-anonymous learners so the effect is visible.

## Considered options

- Web as a recruitment demo only (a few cards, then install prompt). Rejected:
  the user wants one product on every client.
- Web requires sign-in before the first card. Rejected: keeps the funnel
  account-free everywhere, at the cost above.
- Web at launch with a later date or with the widget cut today. Rejected: the
  launch date holds and the widget keeps its "first to cut" slot.
