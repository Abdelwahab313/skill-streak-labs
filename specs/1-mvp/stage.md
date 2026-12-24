# Stage 1: MVP

**Status:** approved 2026-09-27 · **Opened:** 2026-09-27

## Purpose

Find out whether real learners keep coming back to a daily spaced-repetition
loop across tech skills. At the same time, gather the first evidence of who
would pay. The stage succeeds on engagement; payment is deferred.

Terms such as learner, daily session done, day 0, D30 active, week-1
completion, checkpoint, extension and payer signal are defined in
[`CONTEXT.md`](../../CONTEXT.md).

## Entry gate

**Met.** The README pre-build gate (Enki post-mortem and demand probe) was
dropped on 2026-09-26, so Stage 0 is skipped
([ADR-0001](../../docs/adr/0001-drop-pre-build-gate.md)).

## Scope

### In

- **Daily loop.** Each day the learner answers the cards due that day. Cards
  are scheduled by FSRS in the shared TypeScript `core` package, on the device.
- **Goal picker.** For each skill, the learner chooses Learn, Refresh or Polish.
- **All 12 tech tracks**, frozen for the stage, with a retire-on-rot rule
  ([ADR-0003](../../docs/adr/0003-mvp-ships-all-tracks.md)).
- **Streak**, computed on the client and held authoritatively by the API.
  The day turns at 04:00 local (`CONTEXT.md` "Learner day").
- **Go API on Postgres** for auth (email code), review-log sync, the
  authoritative streak and timezone.
- **Payer signals:**
  - a "Pro" fake-door card and a "Bring your team" fake-door card. A tap is
    logged and shows "coming soon — want an invite?" with an optional email
    field. No price is shown.
  - optional work email at signup; only the domain is stored.
- **Kill-limit instrumentation**, able to compute D30 active and week-1
  completion exactly as `CONTEXT.md` defines them.
- **Static Astro site** with landing, privacy, terms, support and beta sign-up
  pages.
- **Web client as the beta launch client**
  ([ADR-0021](../../docs/adr/0021-web-is-the-beta-launch-client.md)): the full
  daily loop, onboarding, goals, email-code sign-in and sync, redesigned
  (`014-redesign`) and gated on the UI rules in ADR-0021. It runs as a Preview
  for the founder and testers before beta launch. It sits on the headless
  shared layer ([ADR-0012](../../docs/adr/0012-headless-shared-layer-dom-renderer.md)).
- **Practice** (code playground drills and simulated PR reviews), shipped
  during the beta when ready, outside the streak and the kill limit.
- **Track map and XP** (016, ADR-0023): browsable tracks with Progress, and XP
  on the verdict, Done, Profile and the map. Web only. Aims for launch.
- **Second edition** (019, ADR-0024): letter keys and the "To fix" list on Done
  aim for launch. Its other stories ship after the checkpoint. Web only.

### Out

- Payments, prices and checkout of any kind.
- Team dashboard, seats, and anything else from B2B.
- New tracks, and non-tech skills.
- Leaderboards, leagues, buddies, groups, LMS integration, AI tutor chat.
- The iOS and Android apps, the home-screen widget and the push reminder:
  decided after launch (ADR-0021). Built mobile code stays in the repo.
- Any daily reminder, and Google or Apple sign-in, at launch.

### Formats rendered at launch

| Formats | Questions | Share |
| --- | --- | --- |
| Top 8: `mcq`, `what-breaks`, `predict-output`, `fill-blank`, `debug-snippet`, `order-steps`, `cloze-config`, `command-recall` | 4,086 | 91.5% |
| Other 14 formats | 378 | 8.5% |
| Total | 4,464 | 100% |

**Decided 2026-09-27:** the app renders only the top 8 formats at launch. Questions in the
other 14 formats are skipped by the scheduler rather than shown badly. Each
extra format needs its own interaction design (tap-line, parsons, scheduler,
diff review and so on). Building 14 of them to reach 8.5% of the bank does not
fit the timebox. Extra formats become candidate features once the loop ships.

## Timebox

Beta launch is due by **2027-01-17**, with the scope cut in
[ADR-0024](../../docs/adr/0024-beta-launch-by-2027-01-17-with-a-scope-cut.md).
A miss kills the stage: there is no second slip
([ADR-0004](../../docs/adr/0004-mvp-build-timebox.md)).

016 and 019 need the owner's recorded UI "pass" by **2027-01-10**. The launch
build is made that day without whatever has no pass.

Scope is cut in this order (ADR-0024):

1. Second edition (019)
2. Track map and XP (016)
3. Practice
4. motion polish beyond the core loop
5. every track except the 3 most complete

The web daily loop, the redesigned core-loop screens, the streak, the payer
signals and the instrumentation are never cut.

## Kill limit

This summarises [ADR-0002](../../docs/adr/0002-mvp-soft-kill-limit.md) as
amended by [ADR-0008](../../docs/adr/0008-uncapped-cohort-fixed-checkpoint.md).

- **Checkpoint:** beta launch plus 8 weeks, a fixed date.
- **Cohort:** every recruited learner who reached day 0 on a beta install and
  whose day 30 falls on or before the checkpoint. There is no cap. The founder
  and anyone who joined as a personal favour don't count. Learners whose day 30
  falls after the checkpoint are reported separately, outside the verdict.
- **Missed** if D30 active is below 10% **or** week-1 completion is below 40%,
  both over the cohort, **or** if the cohort has fewer than 50 learners.
- **After a miss:**
  - a decision ADR is due within 7 days: continue, pivot, or kill;
  - continuing needs a falsifiable continue hypothesis;
  - there is at most one 6-week extension, run on a new cohort;
  - missing the extension is a hard kill;
  - a pivot opens a new stage.

## Payer signals reported at the checkpoint

Reported in the checkpoint decision ADR. None of these is a pass/fail gate.

- Pro fake-door tap rate: learners who tapped at least once, divided by the
  cohort.
- Team fake-door tap rate, computed the same way.
- Invite emails left through each fake door.
- Count of work email domains shared by 2 or more learners.

## Exit criteria

The stage exits when all three hold:

1. The kill limit is passed at the checkpoint, or at the extension.
2. The payer signals have been reported.
3. No retired track is unresolved: each one is either fixed or formally dropped.

Exiting opens a grill that uses the payer signals to choose Stage 2:
`2-b2b/` or `2-subscription/`. If both signals are weak, the grill decides
whether engagement without a payer is worth continuing.

## Candidate features

These are proposed. Each feature folder is created when its `spec.md` is
written, and the order below is the proposed build order.

1. `001-daily-loop`: rendering the 8 formats, FSRS scheduling, and the daily queue.
2. `002-goal-picker`: onboarding, skill selection, and a Learn/Refresh/Polish
   goal per skill.
3. `003-api-sync`: Go API, auth, and review-log sync.
4. `005-instrumentation`: computing the kill-limit metrics and logging payer
   signals.
5. `004-streak-push`: authoritative streak, timezone handling, and push reminder.
6. `006-payer-signals`: fake-door cards and work email capture.
7. `007-static-site`: Astro site and beta sign-up.
8. `009-beta-launch`: test-channel distribution and the cohort recruitment plan.
   Store URLs from 007: `/privacy`, `/support`, `/delete-account` (Data safety form)
9. `008-widget`: native home-screen widget, which is also the first thing cut.
10. `010-question-bank`: authoring infrastructure, not learner-facing: the
    question bank moves to Postgres with change sets (ADR-0010). Built now,
    by the owner's choice on 2026-09-29, while markdown content edits are
    frozen.
11. `011-shared-layer`: the headless package that mobile and web share
    (ADR-0012), the two-step Check input (001 FR-015), the Plain skin and its
    toggle, and the written design guide under `docs/design/`. Builds after
    004 and before 006, so 006, 007 and 009 land on the shared layer once.
12. `012-web-client`: the web daily loop on the shared layer, with the API's
    per-track bundle endpoint (ADR-0013). The beta launch client (ADR-0021);
    never cut.
13. `014-redesign`: the "Marked by hand" tokens, Appearance, copy, the web
    component library with its `/kit` gallery, the UI gate, and every web
    screen redesigned, plus the accepted mechanics changes (ADR-0021). A
    launch blocker.
14. `015-practice` (queued): the Practice catalogue, drills in the browser and
    PR reviews (ADR-0022). Ships during the beta; third in the cut order.
15. `016-track-map`: the track catalogue, the Track map and XP (ADR-0023). Aims
    for launch; second in the cut order.
16. `017-session-panel` (queued): today's session as a panel on the Track map
    (ADR-0023). After the checkpoint.
17. `019-second-edition`: User Stories 1 and 3 aim for launch, the others ship
    after the checkpoint, and none ships in between (ADR-0024). First in the
    cut order.

005 comes before 004 because it is never cut and its metrics need two
independent sources; the widget is last because it is the first thing cut.

These open questions are settled in the relevant feature's spec or plan, not
in a grill:

- a cap on active skills per learner
- which analytics tool to use

### Early decisions

These run alongside the build rather than at their feature's slot.

- **Recruitment channel.** Owner: the user. Decided 2026-09-30 in 009
  spec.md Decisions: developer communities and the founder's network as the
  base, Product Hunt on launch day, one newsletter slot as the W4 backstop.
- **Supabase or self-hosted Postgres and auth.** Decided 2026-09-28:
  Supabase as managed Postgres and auth only
  ([ADR-0006](../../docs/adr/0006-supabase-postgres-and-auth.md)).

## Risks

- **Recruiting 50 learners whose day 0 falls within 26 days of beta
  launch** ([ADR-0008](../../docs/adr/0008-uncapped-cohort-fixed-checkpoint.md)).
  This is the most likely way to miss, because a beta cohort under 50 counts
  as a miss. `009` needs a named channel before beta launch.
- **The 12-week build.** The mobile interface is about 40% of the work. The
  widget is Android-only before launch, and the fixed cut order is the
  mitigation.
- **Content rot across 12 tracks.** Re-verification is a recurring cost from
  day one. The mitigation is the retire-on-rot rule.
- **Metric correctness.** A wrong D30 query produces a wrong verdict. The
  metrics must be computed from two independent sources before the checkpoint
  (see Claims).

## Claims

| Claim | Status |
| --- | --- |
| 353/353 lessons pass the validator | Verified: `python3 scripts/validate_content.py`, 2026-09-27 |
| 12 tracks, all tech | Verified: `ls content/`, 2026-09-27 |
| 4,464 questions; top 8 formats = 4,086 (91.5%) | Verified two ways, 2026-09-27: count of `format:` lines = count of `## <id>-qNN` headings = 4,464 |
| 22 formats in the schema | Verified: `content/SCHEMA.md:176-199`, 2026-09-27 |
| Stack: RN (Expo), Go (`pgx` + `sqlc`), Postgres, FSRS in TS only | Verified: `docs/idea.md:105-113`, 2026-09-27 |
| README 8–12 week estimate | Verified that README says it (`README.md:119`); assumed still realistic after scope changes |
| The 12-week build fits a solo side-project pace | Assumed |
| 50 recruited learners reach day 0 within 26 days of launch | Assumed; planned in 009 spec.md "Funnel": 190 sign-ups by L + 24 at an assumed 35% sign-up → day 0 rate give 65; measured weekly (009 SC-001) and once at L + 27 (009 SC-002) |
| App stores require a privacy policy URL (both stores), a support URL with contact details (Apple), the privacy link inside the app (both), and a web page for account-deletion requests (Google Play) | Verified: 007 research.md section 1, 2026-09-29; served by `/privacy`, `/support`, `/delete-account` |
| External TestFlight testers need Beta App Review of the first build; internal testers (up to 100 App Store Connect users) and Play internal testing (up to 100 testers, live within minutes) do not; Play closed testing is reviewed | Verified: 009 spec.md Claims (Apple and Google help pages fetched 2026-09-29). Launch math: first external build submitted at L − 14 |
| Kill-limit metrics can be computed from server review logs plus a second analytics source | Assumed; `005` must provide both sources |
