# SkillStreak

**A free daily 3-minute Kubernetes recall habit for working engineers — that
quietly reveals which companies have engineers using it.**

> Mission: *stay the engineer who directs the AI, not the one it replaces.*
> AI makes it cheap to produce code you don't understand. The engineers who stay
> valuable can still reason about what the model emits — recall the semantics,
> spot the wrong answer, know why the config is unsafe. A few minutes a day keeps
> that recall warm instead of letting it rot until the next interview or incident.

Seeded from [`project_ideas/ideas/skill-streak-quizzes/`](../project_ideas/ideas/skill-streak-quizzes/)
on 2026-09-18. Scored 67/120 on the cash-rail rubric, **116/140 on the base-first
rubric** — the highest in that vault, and the reason this is the primary bet.

---

## ⛔ Status: gate not cleared — do not open an editor yet

Two things must happen before any product code:

1. **Enki post-mortem** (~2 hours, $0) — the previous "Duolingo for developers".
   Find out what killed it. If it died of *"nobody pays to review"* with no fixable
   distinguishing factor, this project stops here.
2. **Demand probe** (2 weeks, ≤$50) — a landing page and a 10-question live demo,
   no signup, no app. Clears on **300+ demo starts, ≥50% completion, ≥100 emails**,
   **and** either ≥3 of 10 engineering managers asking for the team dashboard, or
   ≥20 pre-orders for one $19–29 cert pack. *Emails alone do not clear the bar —
   curiosity about a quiz demo is free.*

One thing runs now regardless: **register the domain**. Domain age correlates 0.48
with revenue (TrustMRR), higher than founder audience — it ages while you decide.

This repo exists to hold the contract and the probe assets. Product code starts
when the gate clears.

---

## The business model (why this is not a consumer edtech play)

Free forever, no card, no signup wall to start. The engineer is **not** the payer —
developers are the cheapest consumer segment alive and free substitutes (Anki,
LeetCode free tier) cap willingness to pay. The base is the funnel, not the revenue.

**The mechanic that turns the base into a business:** capture work email + employer
at signup, then watch for **domain clusters**. When 3+ engineers at `@acme.com` hit
30-day streaks, that is not a metric — it is a warm inbound lead with proof attached.
The pitch writes itself: *"six of your engineers use this daily; here is their team
gap heatmap; $7/seat."*

No cold sales. The base generates the buyer list. **Build domain clustering from day
one** — it is trivial code and it is the entire asset.

Billing moments, in order of arrival:
- **Month 6+** — one $19–29 cert/interview pack at hot intent (CKA/CKAD/CKS). Small
  money; it exists to price-probe, not to fund anything.
- **Month 9+** — team dashboard, $5–9/seat/mo, 10-seat floor, sold warm into
  detected clusters. This is the only line that reaches meaningful MRR solo.

## Why Kubernetes / cloud-native as the one track

Chosen by what makes the billing moment exist, not by preference:

- **Cert intent is already paid** — CKA/CKAD/CKS exams cost ~$395. A $19–29 pack is
  a rounding error next to the exam fee, and the buyer is demonstrably a spender.
- **SEO long-tail is dense** — "CKA practice questions", "kubectl flags quiz",
  "terraform associate flashcards". Hot intent, compounds forever, zero spend.
- **Employer budget exists** — the K8s/SRE skill gap is a line item managers already
  complain about, so the team dashboard has a home.
- **The community is reachable cold, free, from Egypt** — r/kubernetes, r/devops,
  CNCF Slack, dev.to, Hacker News. (Contrast: US local-SEO agency circles and Gulf
  regulatory procurement are not reachable, which is why those ideas were parked.)
- **Accepted cost: this content rots fastest.** Flags, APIs, deprecations. Mitigated
  by version-tagging every item (`k8s 1.31+`), automated checks that validate a flag
  still exists before publish, and quarterly batch re-verification. This tax is also
  the moat — AI-generated question banks get exactly these details subtly wrong.

Rejected: system design (can't be quizzed in 3 minutes; ByteByteGo / Hello Interview
own the intent), single language (no cert intent, no employer budget).

## The three artifacts

1. **The loop** *(free, for the engineer)* — streak, freeze, daily goal, push at a
   user-chosen time, and a **home-screen widget** with tap-to-answer. The widget is
   the cheapest visible differentiator; almost nothing in dev-learning has one.
2. **The shareable** *(free, the growth engine)* — a daily "what breaks in this
   manifest?" card. Practitioners share *puzzles*, never products. Costs one item
   per day and is the entire content-marketing plan.
3. **The manager artifact** *(the paywall, month 9+)* — a team gap heatmap: what the
   team actually retains versus what it claims. Not a course catalog. Managers
   already own unfinished Pluralsight seats and resent them.

## Hard constraints — break one and the model breaks

- **No runtime LLM in the free tier.** Items are pre-authored static content. LLMs
  draft offline; they never run per request. If free users cost metered money,
  waiting nine months to monetize is arithmetically impossible.
- **No paywall before month 6**, except the single cert pack as a price probe.
- **No social features until there is a population.** Leagues shipped to 30 users is
  a dead room. Buddies, groups, leaderboards gate on ~1k DAU — on population, never
  on enthusiasm.
- **One track until it ranks #1 for its keyword.** A second track only after that.
- **Capture employer + role at signup, from the first build.**
- **Instrument D1/D7/D30 from the first build.** The kill criteria are retention
  numbers; they cannot be evaluated retroactively.

## MVP scope (when the gate clears)

- FSRS spaced-repetition scheduler over a versioned item bank — content is data, not code.
- **Four item formats only:** MCQ · predict-the-output · cloze-on-config (YAML/Terraform) ·
  debug-the-snippet. Formats five through eight wait.
- **400–600 verified items**, not 10,000 — roughly 60 days of daily use, longer than
  most users will last anyway.
- Streak, freeze, daily goal, push reminder, home-screen widget.
- Work email + employer capture; domain-cluster detection.
- **Explicitly not in the MVP:** leaderboards, leagues, buddies, groups, multi-track,
  web app, LMS integration, employer assessments, AI tutor chat.

Estimated 8–12 weeks solo at side-project pace. Honest split: ~40% mobile UI polish,
~25% scheduler and item engine, ~35% authoring and verification. Content is a
*recurring* cost, not a one-time one.

## Twelve-month arc — honest numbers

| Phase | What | Realistic target (solo, organic, $0 ads) |
|---|---|---|
| Week 1–2 | Enki post-mortem + demo probe, no code | 300 demo starts, ≥50% completion, ≥100 emails |
| Month 1–3 | MVP ships | D7 ≥ 25% |
| Month 3–6 | Daily puzzle card + SEO pages | ~2,000 registered, ~300 DAU, D30 ≥ 15% |
| Month 6–9 | First revenue: one $19–29 CKA pack | 1–3% of base buys ⇒ $400–1,200 total |
| Month 9–12 | Team dashboard, sold warm into clusters | 3–5 teams × 10 seats × $7 ≈ $210–350 MRR |

**Year one is not the payday — year one buys the asset:** a few thousand engineers in
a daily habit, plus a list of companies with proven internal usage. If those numbers
are too small to justify twelve months, say so before starting, not at month seven.

## Kill criteria — pre-committed, not renegotiable later

- Demo completion <30%, or <50 emails → never build it.
- Enki died of "nobody pays to review" with no fixable distinguishing factor → stop.
- D30 <10% after three months live, with no lever that moves it → kill. A streak app
  without retention is nothing.
- Month 9, zero domain clusters of ≥3 → the B2B endpoint does not exist. Collapse to
  SEO-fed cert packs only; drop subscriptions and social.

## Repo layout

```
docs/idea.md        # the full vision (three-year shape, all tracks, all mechanics)
docs/strategy.md    # zero-to-first-dollar plan, distribution, risk table
docs/assessment.md  # dual-rubric scoring (A 67/120, B 116/140) + verdicts
README.md           # this file — the build contract that overrides the above
```

Where `docs/` and this README disagree, **this README wins**: the docs carry the
broad vision, the README carries the narrowed contract that was actually greenlit.
