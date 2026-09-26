---
title: SkillStreak — daily skill-retention quizzes for engineers
slug: skill-streak-quizzes
status: 🌱 seed
created: 2026-09-18
updated: 2026-09-18
tags: [edtech, b2c-to-b2b, spaced-repetition, gamification, mobile, interview-prep]
---

# SkillStreak — daily skill-retention quizzes for engineers

## One-liner
A Duolingo-shaped daily habit for working engineers and new grads: 3–5 minute
spaced-repetition quizzes across languages, DevOps and system design, with
streaks, levels, widgets, buddies and leaderboards — so skills stay *live*
instead of decaying between projects.

## Mission (rephrased from the original framing)
> **Stay the engineer who directs the AI, not the one it replaces.**
>
> AI makes it cheap to produce code you don't understand. The engineers who
> stay valuable are the ones who can still reason about what the model emits —
> recall the semantics, spot the wrong answer, know why the config is unsafe.
> SkillStreak keeps that recall warm with a few minutes a day, instead of
> letting it rot until the next interview panic.

(The original phrasing — "keep away of the AI slop of moderate engineers" — is
the right instinct but unusable as public copy: it insults the buyer. The
positive form sells the same idea: *judgment stays yours; typing goes to the
machine.*)

## The problem
Two distinct pains, and they are **not** the same customer:

1. **Decay.** An engineer working in one stack for 18 months quietly loses
   recall of everything else — the Kubernetes flags, the SQL window functions,
   the language they haven't touched since the last job. It only surfaces
   during an interview or an incident, i.e. too late.
2. **Activation.** People who intend to study don't. Long-form courses
   (Udemy, Coursera, Educative) have famously low completion. A 4-minute daily
   loop with a streak is the only format that survives contact with a full-time
   job.

Secondary: new grads need a structured, low-friction path plus peers, and
employers need a cheap way to see whether a team's claimed skills are real.

## The audience
Narrow first, widen later — not "every skill on day one":

- **Primary (payer candidate):** working backend/DevOps engineers, 2–8 years,
  in job-market-active regions (US/EU remote market, Gulf, Egypt), who are
  either interview-prepping or cert-prepping (CKA, AWS SAA, Terraform Associate).
- **Secondary (habit/virality, low ARPU):** CS students and new grads — study
  groups, buddies, leaderboards, free tier.
- **Real B2B buyer (the wedge worth testing):** engineering managers / L&D at
  50–500-person tech companies who want *retention* proof for a team, not a
  course catalog. They already buy Pluralsight/DataCamp seats and complain
  nobody finishes them.

## Why me / why now
- Founder is a senior engineer: authoring accurate DevOps/backend/language
  question banks is inside the domain, and question *quality* is the one thing
  AI-generated competitors are worst at.
- LLMs make the seeding cost collapse: 10K drafted questions is now hours, not
  months — but each still needs an expert pass. Author-plus-verify is the fit.
- Mobile/UI is explicitly priority #1 for this idea, matching the "attractive,
  consistent" requirement; the category is won on feel, not feature count.
- Timing risk cuts both ways: the same collapse in content cost means **every**
  competitor can seed a question bank too. Content is not the moat. See below.

## How it makes money
Layered, cheapest first:

| Layer | Price | Notes |
| --- | --- | --- |
| Free tier | $0 | 5 questions/day, streak, one track — the habit hook |
| Pro (B2C) | $7–12/mo or $59/yr | All tracks, unlimited review, interview decks, offline, buddy/groups |
| Interview packs | $19–29 one-off | "FAANG backend", "DevOps SRE screen", "Kubernetes CKA" — sold to a hot, short-window need |
| **Teams (B2B)** | **$5–9/seat/mo, 10-seat floor** | Manager dashboard: what the team actually retains, gap heatmap, onboarding tracks |
| Employer assessment | $99–299/hiring funnel | Later, only if Teams lands — competes with CodeSignal/HackerRank, do not lead with it |

Realistic path: B2C funds nothing on its own at indie scale; **Teams is the
only line that reaches meaningful MRR with a solo founder's reach**. Treat B2C
as the top of the B2B funnel, not as the business.

## Rough shape of the thing
- **Scheduler:** FSRS (or SM-2) spaced repetition over an item bank — the core
  engine; everything else is a skin on it.
- **Item formats** (variety is what keeps a daily loop alive):
  MCQ · predict-the-output · fill-the-blank on real code · debug-the-snippet ·
  order-the-steps (deploy/migration sequences) · cloze on config
  (YAML/Terraform/nginx) · "what breaks if…" · short command recall.
- **Tracks and levels:** start with 2 tracks only (e.g. Python + Kubernetes/DevOps),
  each with levels/unit progression and an explicit skill map; expand per
  validated demand, never all-skills-at-once.
- **Habit surface:** streaks + freezes, daily goal, push reminder at a
  user-chosen slot, **home-screen widget** (iOS WidgetKit / Android Glance)
  showing streak + one tap-to-answer question. Widget is a genuine
  differentiator — most competitors have none.
- **Social:** study buddy pairing (mutual streak, nudge on break), study groups
  for cohorts/bootcamps/universities, weekly leagues/leaderboards.
- **Authoring pipeline:** LLM drafts from source docs → automated checks
  (runs the code, validates the CLI flag exists) → human expert pass → publish.
  The verification step is the quality claim, so it must be visible.
- **Stack (pinned 2026-09-26):** React Native (Expo) for mobile; a thin Go API
  (`pgx` + `sqlc`) on Postgres for auth, review-log sync, streaks, push and team
  aggregates. FSRS runs on the device, in a shared TypeScript `core` package only.
  The widget is native either way (SwiftUI + App Intents, Android Glance). Rust
  was rejected: the API is thin CRUD, and Postgres, not the API runtime,
  dominates hosting cost. Web in the MVP is a static Astro site only (landing,
  privacy, terms, support, beta sign-up); no Expo web target. The team
  dashboard's stack is decided in the B2B stage. Content stays versioned data, not code. LMS reuse is
  explicitly *not* the path (see open questions).

## Open questions
- **Does anyone pay for retention, or only for acquisition?** People pay to
  *learn* a skill and to *pass* an interview. Paying monthly to *not forget* is
  a much thinner, unproven motive. This is the existential question.
- **Is the B2B dashboard a must-buy or a nice-to-have?** Managers already have
  unfinished Pluralsight seats. Does "retention proof" change a budget line?
- **Retention math.** Duolingo-shaped apps live or die on D30. What is a
  realistic D30 for an adult professional with no language-learning
  cultural habit behind it?
- **Content half-life.** DevOps items rot fast (flags, APIs, deprecations).
  What is the yearly re-verification cost per 1,000 items?
- **Extending an LMS:** tempting for auth/progress/reporting, but the entire
  product value is in the scheduler, the item formats and the mobile feel —
  none of which an LMS provides. Extending Moodle/Canvas would import a
  desktop-course data model that fights the 4-minute mobile loop. Position as:
  *build the engine, integrate with an LMS later only if a B2B buyer demands it.*
- Store economics: 30% platform cut vs web checkout; does the Teams line dodge it?

## Inspiration / references
*(All unverified — training-data recall, to be checked in the validation pass.
No number below has earned its place yet.)*
- **Boot.dev** — gamified backend curriculum, closest tonal match, subscription.
- **Exercism** — free, community mentoring, no monetization pressure.
- **Brilliant** — the clearest proof that a polished daily-quiz consumer app can
  charge real money; math/science, not dev tooling.
- **Sololearn / Mimo / Programiz** — mobile gamified coding, beginner-weighted.
- **LeetCode / AlgoExpert / InterviewBit / CodeSignal** — own the interview-prep
  intent, which is where the money actually is.
- **Enki** — was explicitly "Duolingo for developers"; check what happened to it,
  because its outcome is the single most informative data point for this idea.
- **Anki / RemNote / Quizlet** — the retention motive already has free, beloved
  tools with entrenched dev user bases; that is the substitute to beat.
- **Duolingo** — the mechanics reference (streaks, leagues, freezes, widget).
  Note it spends heavily on content + growth; the mechanics are copyable, the
  budget is not.
