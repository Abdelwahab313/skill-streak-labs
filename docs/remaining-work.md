# What is left on SkillStreak

As of 2026-12-24, at `main@9637f5b`. Read from the checkboxes in every feature's `tasks.md`, `specs/1-mvp/stage.md`, the open pull requests and the 009 launch calendar. It is a snapshot: the specs and their task lists stay the source of truth, and this file goes stale as they move.

**The beta launch is postponed and its new date is not set** (owner, 2026-12-24). `stage.md`, the ADRs and 009 still name 2026-12-20 and wait for the owner's date, so launch items below carry no due date. L is the launch day.

Open tasks per feature, from the checkboxes:

| Feature | Done | Open |
| --- | --- | --- |
| 001 daily loop | 34/38 | T034, T036, T037, T038 |
| 002 goal picker | 24/25 | T024 |
| 003 API and sync | 31/43 | T001 to T004, T023, T031, T032, T033, T036, T038, T039, T040 |
| 004 streak and push | 26/30 | T023, T027, T028, T029 |
| 005 instrumentation | 25/29 | T001, T002, T003, T027 |
| 006 payer signals | 24/24 | none |
| 007 static site | 19/24 | T001 to T004, T021 |
| 008 widget | 21/26 | T002, T013 to T016 |
| 009 beta launch | 7/30 | T001 to T006, T008 to T013, T019 to T028, T030 |
| 010 question bank | 35/39 | T001, T035, T037, T038 |
| 011 shared layer | 41/43 | T001, T037 |
| 012 web client | 46/53 | T001, T002, T003, T044, T045, T046, T053 |
| 013 API layout | 28/28 | none |
| 014 redesign | 45/49 | T001, T002, T071, T072 |
| 016 track map and XP | no `tasks.md` | the plan is a draft |
| 018 one design, Part A | 35/37 | T023, T024 |

`remaining-work.jira.csv` beside this file holds the same items for a Jira CSV import: six epics and their tasks, linked by `Issue ID` and `Parent ID`, with a `Status` column (To Do, In Progress, Done). Map the columns to your project's fields in the importer; the column names are Jira's defaults but your project's issue types and priorities may differ.

## 1. Launch setup that only the owner can do

Accounts, hosts and keys the beta launch needs. Every item is an open "User-owned" task in a spec. None of the launch steps can start without these. No due date until the launch date is set.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Register the domain and name the site, app and API origins | owner | 007 T001; 012 T001. Blocks every deploy and the CSP form-action value. |
| Create the Cloudflare account and the Pages projects for the site and the web client | owner | 007 T002; 012 T044 prerequisites. |
| Create the Supabase project: asymmetric signing keys, email-code template, redirect origins | owner | 003 T001; 012 T002. Blocks sign-in, sync and the bank publish. |
| Stand up the API host with the production environment | owner | 012 T003. The host is chosen: Fly.io, Frankfurt (003 T005, ADR-0015). Needs WEB_ORIGIN and MIN_WEB_VERSION. |
| Pick an SMTP provider for sign-in codes and problem reports | owner | 003 T004; 014 T001. One provider can serve both. |
| Create the PostHog EU organisation, the beta and dev projects, tokens and the personal API key | owner | 005 T001, T002, T003. Blocks the kill-limit report. |
| Create the support mailbox and write it into the site | owner | 007 T004. |
| Legal review of /privacy and /terms | owner | 007 T003: controller name and contact, regions, no "Draft" line left. |
| Sign off the invite texts; name the dry-run testers | owner | 009 T019, T008. Channels and the $500 cap are decided (009 spec.md "Decisions" 3). |
| Create the bank logins on the Supabase project | owner | 010 T001, after 003 T001. Blocks the bank publish. |
| Hand over the production values | owner | 009 T009, from 003, 005, 007 and 012. Kept outside the repo. |

## 2. Launch steps that follow the setup

Deploys and live checks, in order, once the setup exists. No due date until the launch date is set.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Publish the question bank to the live project | owner | 010 T035, then bank.py check and rebuild --verify. Blocked by 010 T001. |
| Deploy the web client as the Preview | owner | 012 T044; 014 T002. |
| Run the live sign-in, sync and analytics checks | agent-after-setup | 003 T023; 012 T045; 005 T027. |
| Deploy the site and run its live checks | owner | 007 T021 (also 018 T024): check, build, links, lhci, deploy. |
| Read the last reviewer report and record "pass" | owner | 014 T071. This is the UI launch gate of ADR-0021. |
| Send a test problem report from the Preview | owner | 014 T072. Confirms the report reaches the owner's inbox. |
| Open the deployed app in Firefox and Safari | owner | 012 T046. |
| Readiness walk at L-7 and L-1 | agent+owner | 009 T023. Only meaningful once the runbook is corrected. |
| Launch: send the invites and record L | owner | 009 T024. Date not set. |

## 3. Bring the launch runbook in line with the web launch

009 still describes a mobile store launch. ADR-0021 made the web client the launch client. A spec edit, so it needs owner approval, and it waits for the owner's launch date.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Rewrite 009 tasks, calendar and the readiness checklist for a web launch | agent | Open tasks T001 to T006, T010 to T013, T020 to T022 and T027 are Apple, Google, EAS, TestFlight and Play steps that no longer gate launch (ADR-0021 "Consequences"). calendar.md is generated for L = 2026-12-20. Needs the new date and owner approval of the edit. |
| Correct the site's launch copy (partly done) | agent | The landing page and /beta/ were corrected in PR 16. /beta/install still gives TestFlight and Play steps (009 T028) and needs the web origin. |

## 4. Decisions waiting on the owner

Approvals and merges that unblock work already prepared.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Set the new beta launch date | owner | ADR-0004 allows two outcomes after a miss: cut scope and launch by 2027-01-17, or kill. Its decision ADR is due within 7 days of 2026-12-20. A later date needs an ADR that supersedes that rule. |
| ~~Merge PR 15: second-edition mockups and removal of the Terminal Prestige mockups~~ Done. | owner | CI green on all three commits. |
| ~~Approve the 018 Part A plan~~ Done. | owner | specs/1-mvp/018-one-design-site-and-mobile/plan.md on branch claude/018-spec-site-and-mobile. Also answer spec questions 2 to 4 or let the assumed answers stand. |
| Confirm the 018 Part A plan and tasks | owner | The approval was relayed from another session, and tasks.md was first committed together with the code (45f2475). |
| Approve the 016 plan (track map and XP) | owner | The plan is "Draft for owner approval" and its Screens and Flows are being rewritten; no tasks.md exists. Its UI gate date, 2026-12-13 (ADR-0023), has passed. |
| Merge the seven routine Dependabot PRs | owner | PRs 3, 5, 9, 10, 11, 13, 14. CI green on each. |
| Hold the three major-version Dependabot PRs until after launch | owner | PR 2 (react-router 7 to 8), PR 4 (expo-task-manager 57 to 58), PR 6 (expo-updates 57 to 58). |
| Record the owner's answer on the 011 design defaults | owner | 011 T001. |
| Decide SC-006 for the web client | owner | 012 T053. |
| Record approval of the 013 spec and plan | owner | Both still say "draft, awaiting approval"; the code is built and merged (28/28). |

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
| Owner review: site and web client side by side | owner | 018 T023 (SC-005). |

## 6. Second edition and later work

Not on the launch path. The second edition is the work in progress; the rest needs a grill or a decision first.

| What | Who | Where it is tracked |
| --- | --- | --- |
| Spec Practice (015) | owner+agent | Queued in stage.md. Cut second, after 016 (ADR-0023; stage.md still lists it first). Board 6 exists. |
| Weekly funnel reviews, the last countable invite and the 009 final check | owner | 009 T025, T026, T030. |
| Decide mobile after launch | owner | ADR-0021. 018 Part B waits on this. |
| Spec the parts of the second edition that need no grill (019) | agent | The workspace layout and track list, code line numbers, letter keys, "+N XP" beside the verdict and the progress line. The spec is being drafted; it needs owner approval. |
| Grill the second-edition proposals | owner | mockups/second-edition-2026-12/README.md lists five: the standing, extra cards and a Today home, recall, pick-several, the word "Standing". Notes for the grill are being written. |
| Session panel (017) | owner+agent | ADR-0023: after the checkpoint. |
| Remaining content change sets | agent | CLAUDE.md "First change sets after cutover"; 010 T037, T038 (the publish halves wait on 010 T001). |
| Mobile checks and measurements | owner | 001 T034, T036, T037, T038; 002 T024; 003 T031, T032, T033, T036, T038; 004 T023, T027, T028; 011 T037. They do not gate a web launch. |
| Google and Apple sign-in | owner | 003 T002, T003, T039, T040. Not in the web launch (ADR-0021). |
| Decide the reminder's time bound | owner | 004 T029: loosen SC-003, or request the exact-alarm permission. Mobile only. |
| iOS widget | owner+agent | 008 T002, T013 to T016. Waits on the mobile decision. |
| Checkpoint report and decision | owner | 8 weeks after beta launch (ADR-0008): api report --launch; decision ADR within 7 days if the kill limit is missed. |

## Who

- **owner**: needs the owner's accounts, money, judgement or sign-off.
- **agent**: can be done in the repository once its approval exists.
- **agent-after-setup**: can be run by an agent once the owner's setup exists.
