---
status: accepted; never-cut list amended by ADR-0021, cut order by ADR-0024, which also records the missed 2026-12-20 date
---

# The MVP must reach beta launch by 2026-12-20

The kill limit ([ADR-0002](./0002-mvp-soft-kill-limit.md)) only bites once a checkpoint happens, and a solo project can avoid it by never launching. So the build is time-boxed. Beta launch is due by **2026-12-20**, 12 weeks from stage open on 2026-09-27; that is the upper end of README's 8–12 week estimate. Decided 2026-09-27.

## Rule

- If the deadline is missed, a decision ADR is due within 7 days. There are only two options: cut scope and launch by **2027-01-17**, or kill. There is no second slip, and "keep polishing" is not an option.
- Scope is cut in this fixed order: first the home-screen widget, then motion polish beyond the core quiz loop, then every track except the 3 most complete.
- Never cut: the daily loop, the streak, the push reminder, and the payer signals.
