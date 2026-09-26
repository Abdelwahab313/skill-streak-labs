---
title: SkillStreak — Strategy
slug: skill-streak-quizzes
updated: 2026-09-18
---

# Strategy: SkillStreak

> Zero to first dollar. Written wedge-first: the full "every skill, every
> level, buddies, leagues, LMS" vision is the 3-year shape, not the build
> order. Anything in this file that assumes demand is labelled **assumed**.

## The strategic problem to solve first

This idea fails the founder's own filters on paper: consumer edtech is
crowded, UI-heavy, content-heavy, low-ACV and marketing-led — the opposite of
"niche B2B, distribution-first, passive". It only becomes viable if **one** of
these is true, and the job of validation is to find out which:

- **(A) Team-paid retention.** An engineering manager pays $5–9/seat/mo for
  visible team skill retention. → real MRR, sales-led, not passive.
- **(B) Hot-intent packs.** Cert/interview prep at $19–29 one-off, where intent
  is high and SEO-addressable ("CKA practice questions"). → passive-ish, but a
  short buying window per user and near-zero retention.
- **(C) Niche track ownership.** Own *one* underserved track end-to-end
  (e.g. Kubernetes/Terraform/SRE recall) rather than "all skills". → defensible
  by depth, small ceiling.

Going straight at general "Duolingo for code" against Boot.dev, Sololearn,
Brilliant, Mimo and free Anki decks is the kill case. **Do not start there.**

## MVP — the smallest sellable version

One track. One platform. One paid thing.

- **Track:** Kubernetes/DevOps recall *or* one language — chosen by the demand
  probe below, not by preference.
- **Engine:** FSRS scheduler + 4 item formats only (MCQ, predict-output,
  cloze-on-config, debug-the-snippet). Formats 5–8 wait.
- **Habit:** streak, freeze, daily goal, push reminder, **home-screen widget**.
  The widget ships in the MVP — it is the cheapest visible differentiator and
  the strongest retention lever.
- **Content:** 400–600 verified items (not 10,000). Enough for ~60 days of
  daily use, which is longer than most users will last anyway.
- **Paid:** a single $19–29 interview/cert pack, charged from week one. No free
  trial theatre — the free daily tier *is* the trial.
- **Explicitly NOT in MVP:** leaderboards, leagues, buddies, groups, multi-track,
  web app, LMS integration, employer assessments, AI tutor chat.
  Social mechanics only earn their cost once there is a population to be social
  *with*; shipping leagues to 30 users is a dead room.

## First 3 steps

1. **Week 1 — kill-check the premise ($0).** Answer: *does anyone pay to not
   forget?* Concretely: find out what happened to Enki (the previous
   "Duolingo for developers"); count how many of Boot.dev/Sololearn/Mimo/
   Brilliant-for-devs actually charge for *review* vs *first learning*; read 20+
   reviews/threads of devs describing skill decay and note whether they mention
   paying for anything. Write the answer into `assessment.md`.
2. **Week 2 — demand probe before code ($0–50).** Landing page with the
   mission line + a 10-question live demo of the *best* item format, no signup.
   Post the demo itself (not the product) in r/devops, r/kubernetes, dev.to,
   Hacker News "Show HN", and 3 Arabic/MENA dev communities. Measure: demo
   completion rate, then email capture. Separately DM 10 engineering managers
   with the Teams pitch (option A) — their reaction is worth more than 500
   emails from engineers.
3. **Week 3–8 — build only if the probe clears the bar below.** Ship the MVP to
   the captured list; charge from day one.

## Distribution — how people find it

Pick two, not all. Best candidates, in order of founder fit:

- **SEO on hot-intent, long-tail queries** — "CKA practice questions",
  "terraform associate flashcards", "kubernetes interview questions 2026".
  This is the only channel that compounds passively and it maps directly to
  wedge (B). Register the domain immediately; domain age correlates 0.48 with
  revenue (TrustMRR, see `MICROSAAS-CANDIDATES.md` data notes).
- **The demo as the content** — a shareable single-question widget/embed
  ("can you spot what breaks in this manifest?") posted daily. Practitioner
  communities share *puzzles*, not products.
- Cohort/bootcamp partnerships for the study-group feature (later, and only if
  groups are built).
- **Not** paid acquisition: consumer edtech CAC against a $7–12/mo ARPU is a
  losing trade at indie scale. **Assumed**, but the direction is not in doubt.

## Monetization detail

- **Model:** freemium B2C → one-off packs → B2B seats (the actual target).
- **Price point:** free / $7–12 mo / $59 yr / $19–29 pack / $5–9 seat/mo.
- **Path to first $100:** 4–5 interview-pack sales from the week-2 email list.
- **Path to passive:** only via SEO-fed pack sales plus an item bank whose
  re-verification is batched quarterly. The B2B line is explicitly *not*
  passive — it is a sales job, and that tradeoff must be made consciously.

## Cost & effort to start

- **Time to MVP:** 8–12 weeks solo at side-project pace — and that is with the
  scope cuts above. The honest split: ~40% mobile UI polish (priority #1 by
  the brief), ~25% scheduler + item engine, ~35% content authoring and
  verification. Content is a *recurring* cost, not a one-time one.
- **Upfront cost:** ~$150–300 (domain, Apple/Google developer accounts, LLM
  drafting credits).
- **Ongoing maintenance:** **high** — content decay (DevOps flags/APIs change),
  store/OS releases, community moderation if social ships. This is the single
  biggest departure from the portfolio's passive bias.

## Risks & how I'd de-risk them

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Nobody pays to *retain* (only to *learn* or *pass*) | **H** | Step 1 kill-check; if confirmed, pivot the whole product to interview/cert intent and drop the retention framing |
| Crowded category, no moat — content is now AI-cheap for everyone | **H** | Compete on verification + item-format variety + feel; own one narrow track rather than breadth |
| D30 retention collapses (adults ≠ language learners) | **H** | Widget + buddy nudges + realistic goals; instrument D1/D7/D30 from the first build and kill on the number |
| Content re-verification eats all the time | M | Automated checks (execute snippets, validate flags against current docs) before human review; batch quarterly |
| Free substitutes (Anki decks, LeetCode free tier) cap willingness to pay | **H** | Sell the thing Anki can't: curated correctness, mobile feel, a manager dashboard |
| B2B needs a sales motion the founder doesn't want | M | Accept it explicitly or don't chase (A); choosing (B) instead is a legitimate smaller answer |
| App-store 30% cut on a $7–12 ARPU | M | Web checkout for subs; store IAP only where required |
| Scope explosion ("every skill, all levels, leagues, LMS") | **H** | The MVP list above is a contract; social and multi-track are gated on population, not enthusiasm |

## Validation experiment

**Bar to clear before any code (2 weeks, ≤$50):**

- 300+ demo starts, **≥50% completion** of the 10-question demo, **≥100 emails**;
- **and** ≥3 of 10 engineering managers say "send me a link when the team
  dashboard exists" — or ≥20 people answer "yes, I'd pay $19 today" to a
  specific cert pack (a pre-order link is the only honest version of this test).

Emails alone do not clear the bar. Curiosity about a quiz demo is free.

## Success / kill criteria

- **Continue if:** the bar above is met, *and* the step-1 kill-check finds no
  fresh corpse in the exact niche (i.e. Enki-style failure explained by
  something fixable rather than by "the motive doesn't exist").
- **Pivot if:** demo engagement is strong but no payment intent → collapse to
  wedge (B): SEO-fed cert/interview packs, drop subscriptions and social.
- **Kill if:** <50 emails, or demo completion <30%, or the closest prior
  attempt died of "people don't pay to review" with no distinguishing factor —
  or after launch, D30 <10% with no lever that moves it.
