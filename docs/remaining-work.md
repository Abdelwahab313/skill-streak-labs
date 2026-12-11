# What is left on SkillStreak

As of 2026-12-11, at `main@9637f5b` (after PRs 15 and 16 merged). Read from `specs/1-mvp/stage.md`, every feature's `tasks.md`, the open pull requests and the 009 launch calendar. It is a snapshot: the specs and their task lists stay the source of truth, and this file goes stale as they move.

Beta launch is due **2026-12-20** (`stage.md` "Timebox"). The first readiness walk is 2026-12-13.

`remaining-work.jira.csv` beside this file holds the same items for a Jira CSV import: six epics and their tasks, linked by `Issue ID` and `Parent ID`, with a `Status` column (To Do, In Progress, Done). Map the columns to your project's fields in the importer; the column names are Jira's defaults but your project's issue types and priorities may differ.

## 1. Launch setup that only the owner can do

Accounts, hosts and keys the beta launch needs. Every item is an open "User-owned" task in a spec. None of the launch steps can start without these. Due 2026-12-13.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Register the domain and name the site, app and API origins | owner | 007 T001; 012 T001. Blocks every deploy and the CSP form-action value. |
| Create the Cloudflare account and the Pages projects for the site and the web client | owner | 007 T002; 012 T044 prerequisites. |
| Create the Supabase project: asymmetric signing keys, email-code template, redirect origins | owner | 003 T001; 012 T002. Blocks sign-in, sync and the bank publish. |
| Stand up the API host with the production environment | owner | 012 T003 (003 T005). Needs WEB_ORIGIN and MIN_WEB_VERSION. |
| Pick an SMTP provider for sign-in codes and problem reports | owner | 003 T004; 014 T001. One provider can serve both. |
| Create the PostHog EU organisation, the beta and dev projects, tokens and the personal API key | owner | 005 T001, T002, T003. Blocks the kill-limit report. |
| Create the support mailbox and write it into the site | owner | 007 T004. |
| Legal review of /privacy and /terms | owner | 007 T003: controller name and contact, regions, no "Draft" line left. |
| Decide recruitment channels, the paid cap and the dry-run testers; sign off the invite texts | owner | 009 T008, T019. |

## 2. Launch steps that follow the setup

Deploys and live checks, in order, once the setup exists. Beta launch is due 2026-12-20 (stage.md "Timebox"). Due 2026-12-20.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Publish the question bank to the live project | owner | 010 T035, then bank.py check and rebuild --verify. Blocked by the Supabase project. |
| Deploy the web client as the Preview | owner | 012 T044; 014 T002. |
| Run the live sign-in, sync and analytics checks | agent-after-setup | 003 T023; 012 T045; 005 T027. |
| Deploy the site and run its live checks | owner | 007 T021: check, build, links, lhci, deploy. |
| Read the last reviewer report and record "pass" | owner | 014 T071. This is the UI launch gate of ADR-0021. |
| Send a test problem report from the Preview | owner | 014 T072. Confirms the report reaches the owner's inbox. |
| Open the deployed app in Firefox and Safari | owner | 012 T046. |
| Readiness walk at L-7 and L-1 | agent+owner | 009 T023, on 2026-12-13 and 2026-12-19. Only meaningful once the runbook is corrected. |
| Launch: send the invites and record L | owner | 009 T024, on 2026-12-20. |

## 3. Bring the launch runbook in line with the web launch

009 still describes a mobile store launch. ADR-0021 made the web client the launch client. A spec edit, so it needs owner approval. Due 2026-12-13.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Rewrite 009 tasks and the readiness checklist for a web launch | agent | Open tasks T001 to T006, T010 to T013 and T020 to T022 are Apple, Google, EAS, TestFlight and Play steps that no longer gate launch (ADR-0021 "Consequences"). Needs owner approval of the edit. |
| Correct the site's launch copy (partly done) | agent | apps/site/src/pages/index.astro:25 says "iOS and Android first; a web version follows". /beta/install gives TestFlight steps. Covered by 018 Part A (one line) and 009 T028 (the install page). |

## 4. Decisions waiting on the owner

Approvals and merges that unblock work already prepared. Due 2026-12-15.

| What | Who | Where it is tracked |
| --- | --- | --- |
| ~~Merge PR 15: second-edition mockups and removal of the Terminal Prestige mockups~~ Done. | owner | CI green on all three commits. |
| ~~Approve the 018 Part A plan~~ Done. | owner | specs/1-mvp/018-one-design-site-and-mobile/plan.md on branch claude/018-spec-site-and-mobile. Also answer spec questions 2 to 4 or let the assumed answers stand. |
| Approve the 016 plan (track map and XP) | owner | Plan is "Draft for owner approval"; no tasks.md exists. 016 aims for launch, so this is at risk. |
| Merge the seven routine Dependabot PRs | owner | PRs 3, 5, 9, 10, 11, 13, 14. CI green on each. |
| Hold the three major-version Dependabot PRs until after launch | owner | PR 2 (react-router 7 to 8), PR 4 (expo-task-manager 57 to 58), PR 6 (expo-updates 57 to 58). |
| Record the owner's answer on the 011 design defaults | owner | 011 T001. |
| Decide SC-006 for the web client | owner | 012 T053. |

## 5. Site on the one design (018 Part A)

Restyle apps/site on "Marked by hand" and put it under CI. Built and merged 2026-12-11 (PR 16). Open: the owner's side-by-side review, and the deploy (007 T021).

| What | Who | Where it is tracked |
| --- | --- | --- |
| ~~Write tasks.md for 018 Part A~~ Done. | agent | After the plan is approved. |
| ~~Generator: add the site target and generate the site token stylesheet~~ Done. | agent | plan.md "Generator: a second target". |
| ~~Site checks: raw-values lint, stale-stylesheet test, design test; typecheck, lint and test scripts~~ Done. | agent | plan.md "Checks and CI". Done first so the restyle is written under them. |
| ~~Site base stylesheet and fonts~~ Done. | agent | Schibsted Grotesk and IBM Plex Mono replace Inter and JetBrains Mono. |
| ~~Restyle the five site components; rebuild the sample card and the devices section~~ Done. | agent | plan.md "Components", "Sample card", "What the product does". |
| ~~Restyle the nine site pages~~ Done. | agent | plan.md "Pages". |
| ~~Verify: lhci unchanged, both appearances, reduced motion, route and metadata diff~~ Done. | agent | plan.md "Verification". |
| Owner review: site and web client side by side | owner | 018 SC-005. |

## 6. After launch

Not on the launch path. Each needs a grill or a decision first.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Spec Practice (015) | owner+agent | Queued in stage.md; first in the cut order. Board 6 exists. |
| Weekly funnel reviews and the last countable invite | owner | 009 T025, T026. |
| Decide mobile after launch | owner | ADR-0021. 018 Part B waits on this. |
| Grill the second-edition proposals | owner | mockups/second-edition-2026-12/README.md lists five: the standing, extra cards and a Today home, recall, pick-several, the word "Standing". |
| Session panel (017) | owner+agent | ADR-0023: after the checkpoint (2027-02-14). |
| Remaining content change sets | agent | CLAUDE.md "First change sets after cutover"; 010 T037, T038. |
| On-device measurements | owner | 001 T034, T036, T038; 002 T024; 003 T031 to T040; 011 T037. Mobile-only; they do not gate a web launch. |
| Checkpoint report and decision | owner | 2027-02-14: api report --launch; decision ADR within 7 days if the kill limit is missed. |

## Who

- **owner**: needs the owner's accounts, money, judgement or sign-off.
- **agent**: can be done in the repository once its approval exists.
- **agent-after-setup**: can be run by an agent once the owner's setup exists.
