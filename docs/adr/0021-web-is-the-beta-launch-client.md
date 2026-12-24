---
status: accepted; launch date and cut order amended by ADR-0024
---

# The web client is the beta launch client; mobile leaves stage 1's beta

On 2026-10-29 the owner moved the beta launch from the mobile app to the web
client, to get the product in front of people sooner and learn from it faster.
The web client (012) was already built; mobile still needed store review lead
time (L − 14) and device work. This supersedes ADR-0011's "web after launch"
and amends ADR-0004's cut order and never-cut list. The 2026-12-20 deadline,
the 2027-01-17 one-time fallback and the no-second-slip rule stay.

## Decision

- **Preview, then launch.** The web client is deployed as soon as the owner
  infrastructure exists (domain, Cloudflare Pages, Supabase, Fly API, first
  content publish) and used by the founder and invited testers as a Preview,
  outside the beta cohort. Beta launch is the day the redesigned web client
  opens to recruited learners, no later than 2027-01-17 (ADR-0024).
- **The UI is a launch gate.** The redesigned daily loop (onboarding, card,
  Done, nothing due, Profile, Tracks, sign-in, account) must pass: one token
  source with no raw design values in the client, a component library with a
  `/kit` gallery of every component state in both appearances at 360 and
  1280, and a reviewer session in a real browser that finds no layout shift
  and no screen laid out differently from its siblings.
- **Sign-in at launch is email code only.** Google and Apple sign-in are not
  in the web launch.
- **No reminder at launch.** The daily reminder returns in the first
  iteration after launch, in a form decided then.
- **Mobile is out of the beta scope.** The iOS and Android apps, the widget
  and the push reminder get their own decision after launch. Built mobile code
  stays in the repo, untouched by the redesign until then.
- **Practice ranks above mobile.** It ships during the beta when ready, never
  counts toward the streak or the kill limit, and is grilled separately.

Never cut: the web daily loop, the redesigned core-loop screens, the streak,
the payer signals and the kill-limit instrumentation. Cut order, first to go
(ADR-0024): 019 Second edition, 016 Track map and XP, Practice, motion polish
beyond the core loop, every track except the 3 most complete.

## Considered options

- Build order only (web redesigned first, mobile still launches). Rejected:
  the owner wants the fastest path to real feedback, and web has no store
  review.
- Pull launch forward with the current design. Rejected: a UI changing
  mid-cohort would muddy the kill-limit numbers.
- Web Push or email reminders at launch. Rejected for now: a browser cannot
  schedule a reminder without a new server scheduler, and the owner chose
  simplicity over the habit lever for the first cohort.

## Consequences

- Week-1 completion and D30 active are measured without a reminder. If the
  kill limit is missed, the continue hypothesis has an obvious first
  candidate.
- Anonymous web learners who clear storage become new learners (ADR-0011's
  known limit) and now make up the whole cohort's risk; the 005 report flags
  them.
- 009's store timeline and tester plan no longer gate launch; recruitment
  points at the web URL.
