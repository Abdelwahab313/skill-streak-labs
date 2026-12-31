# Reviewer session 2026-12-31

- Base: http://localhost:4173 (built bundle)
- Browser: 153.0.8010.12
- Date: 2026-12-31T06:47:52.294Z
- Commit: caa23aa
- Viewports: 360 and 1280 × 800, dark and light

## Layout shift at load (SC-006)

CLS from navigation to 1000 ms after the state is reached, input-driven entries excluded; limit 0.01. Each context opens /kit first, so the screen states load with the fonts cached.

| Screen | State | 360 dark | 360 light | 1280 dark | 1280 light | Result |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| /kit | components | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Account | signed in | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Account | work email set | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Account | sign out while offline | 0.0001 | 0.0000 | 0.0000 | 0.0000 | pass |
| Account | delete · confirm | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Account | deleting | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Account | error · sign-out | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Account | error · delete | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Content | loading | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Content | offline first visit | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Content | error | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Content | pending track | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | first day | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | streak extended | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | already done | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | streak restarted | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | freeze earned | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | freeze used | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | door | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | door · invite empty | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | door · invite prefilled | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | door · invalid email | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | door · sent | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Guard | browser | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Guard | other tab | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Guard | headers | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| KeepWhich | both sides | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| KeepWhich | one side empty | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| KeepWhich | error | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| KeepWhich | busy | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| NothingDue | nothing due | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | pick · nothing picked | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | pick · two picked | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | pick · fourth pick refused | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | goals · one still missing | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | goals · every pick has a goal | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Profile | signed out · System | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Profile | signed in · Dark | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Profile | Light | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Profile | new learner | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Profile | XP · removed track | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | resumed | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | options · answering | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | options · checked right | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | options · checked wrong | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | options · explanation open | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | code · wide | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | code · opened wide | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | typed · answering | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | typed · checked right | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | typed · checked wrong | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | typed · overruled | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | reveal · before | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | reveal · after | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | reveal · graded knew | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | reveal · graded didn't | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | order · nothing placed | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | order · partly placed | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | order · all placed | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | order · checked right | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | order · checked wrong | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | report sheet | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| SignIn | email | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| SignIn | code sent | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| SignIn | error · code not sent | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| SignIn | error · wrong code | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| SignIn | error · server down | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| SignIn | busy | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackCatalogue | two active | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackCatalogue | removed track with XP | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackCatalogue | offline | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | active · Refresh | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | active · Learn | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | active · nothing met | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | active · cards on their way | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | un-added · goal choice | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | just added | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | un-added · cap | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | un-added · loading | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | un-added · offline | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| TrackMap | no outline | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Tracks | two active · add open | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Tracks | one active | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Tracks | three active · cap | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Tracks | removed | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| UpdateNotice | reload | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| WorkEmail | empty | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| WorkEmail | prefilled | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| WorkEmail | malformed | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| WorkEmail | free-mail refused | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| WorkEmail | from Account | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |

Worst: 0.0001 (Account / sign out while offline, 360 dark).

## Anchors across state changes (SC-006, FR-027)

No `[data-anchor]` moves more than 1 px across a change (page coordinates; viewport ones for the fixed action bar), and CLS across it stays within 0.01.

| Screen | State | Change | Context | header | prompt | primary-action | CLS | Result |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| Done | streak extended | notice | 360 dark | 0.0 | — | — | 0.0000 | pass |
| Done | door | door invite | 360 dark | 0.0 | — | — | 0.0000 | pass |
| Session | options · answering | verdict | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | options · answering | notice | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | options · checked wrong | explanation open | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | code · wide | verdict | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | typed · answering | verdict | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | typed · checked wrong | overrule | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | reveal · before | reveal | 360 dark | 0.0 | 0.0 | — | 0.0000 | pass |
| Session | reveal · after | verdict | 360 dark | 0.0 | 0.0 | — | 0.0000 | pass |
| Session | order · nothing placed | order placement | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | order · partly placed | order placement | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | order · all placed | verdict | 360 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| TrackMap | un-added · goal choice | add track | 360 dark | 0.0 | — | — | 0.0000 | pass |
| Done | streak extended | notice | 360 light | 0.0 | — | — | 0.0000 | pass |
| Done | door | door invite | 360 light | 0.0 | — | — | 0.0000 | pass |
| Session | options · answering | verdict | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | options · answering | notice | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | options · checked wrong | explanation open | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | code · wide | verdict | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | typed · answering | verdict | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | typed · checked wrong | overrule | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | reveal · before | reveal | 360 light | 0.0 | 0.0 | — | 0.0000 | pass |
| Session | reveal · after | verdict | 360 light | 0.0 | 0.0 | — | 0.0000 | pass |
| Session | order · nothing placed | order placement | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | order · partly placed | order placement | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | order · all placed | verdict | 360 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| TrackMap | un-added · goal choice | add track | 360 light | 0.0 | — | — | 0.0000 | pass |
| Done | streak extended | notice | 1280 dark | 0.0 | — | — | 0.0000 | pass |
| Done | door | door invite | 1280 dark | 0.0 | — | — | 0.0000 | pass |
| Session | options · answering | verdict | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | options · answering | notice | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | options · checked wrong | explanation open | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | code · wide | verdict | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | typed · answering | verdict | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | typed · checked wrong | overrule | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | reveal · before | reveal | 1280 dark | 0.0 | 0.0 | — | 0.0000 | pass |
| Session | reveal · after | verdict | 1280 dark | 0.0 | 0.0 | — | 0.0000 | pass |
| Session | order · nothing placed | order placement | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | order · partly placed | order placement | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | order · all placed | verdict | 1280 dark | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| TrackMap | un-added · goal choice | add track | 1280 dark | 0.0 | — | — | 0.0000 | pass |
| Done | streak extended | notice | 1280 light | 0.0 | — | — | 0.0000 | pass |
| Done | door | door invite | 1280 light | 0.0 | — | — | 0.0000 | pass |
| Session | options · answering | verdict | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | options · answering | notice | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | options · checked wrong | explanation open | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | code · wide | verdict | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | typed · answering | verdict | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | typed · checked wrong | overrule | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | reveal · before | reveal | 1280 light | 0.0 | 0.0 | — | 0.0000 | pass |
| Session | reveal · after | verdict | 1280 light | 0.0 | 0.0 | — | 0.0000 | pass |
| Session | order · nothing placed | order placement | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | order · partly placed | order placement | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| Session | order · all placed | verdict | 1280 light | 0.0 | 0.0 | 0.0 | 0.0000 | pass |
| TrackMap | un-added · goal choice | add track | 1280 light | 0.0 | — | — | 0.0000 | pass |

## Sibling layout (SC-007, FR-028)

Per width, equal within 1 px: the header across every screen; column left edge, width and gutter within each group.

| Width | Group | Check | Min | Max | Spread | Result |
| ---: | --- | --- | ---: | ---: | ---: | --- |
| 360 | all | header height | 68.0 | 68.0 | 0.0 | pass |
| 360 | form (Account, KeepWhich, SignIn, WorkEmail) | column left | 20.0 | 20.0 | 0.0 | pass |
| 360 | form (Account, KeepWhich, SignIn, WorkEmail) | column width | 320.0 | 320.0 | 0.0 | pass |
| 360 | form (Account, KeepWhich, SignIn, WorkEmail) | gutter | 20.0 | 20.0 | 0.0 | pass |
| 360 | day (Done, NothingDue, Session, UpdateNotice) | column left | 20.0 | 20.0 | 0.0 | pass |
| 360 | day (Done, NothingDue, Session, UpdateNotice) | column width | 320.0 | 320.0 | 0.0 | pass |
| 360 | day (Done, NothingDue, Session, UpdateNotice) | gutter | 20.0 | 20.0 | 0.0 | pass |
| 360 | list (Profile, TrackCatalogue, TrackMap, Tracks) | column left | 20.0 | 20.0 | 0.0 | pass |
| 360 | list (Profile, TrackCatalogue, TrackMap, Tracks) | column width | 320.0 | 320.0 | 0.0 | pass |
| 360 | list (Profile, TrackCatalogue, TrackMap, Tracks) | gutter | 20.0 | 20.0 | 0.0 | pass |
| 1280 | all | header height | 68.0 | 68.0 | 0.0 | pass |
| 1280 | form (Account, KeepWhich, SignIn, WorkEmail) | column left | 360.0 | 360.0 | 0.0 | pass |
| 1280 | form (Account, KeepWhich, SignIn, WorkEmail) | column width | 560.0 | 560.0 | 0.0 | pass |
| 1280 | form (Account, KeepWhich, SignIn, WorkEmail) | gutter | 20.0 | 20.0 | 0.0 | pass |
| 1280 | day (Done, NothingDue, Session, UpdateNotice) | column left | 300.0 | 300.0 | 0.0 | pass |
| 1280 | day (Done, NothingDue, Session, UpdateNotice) | column width | 680.0 | 680.0 | 0.0 | pass |
| 1280 | day (Done, NothingDue, Session, UpdateNotice) | gutter | 20.0 | 20.0 | 0.0 | pass |
| 1280 | list (Profile, TrackCatalogue, TrackMap, Tracks) | column left | 300.0 | 300.0 | 0.0 | pass |
| 1280 | list (Profile, TrackCatalogue, TrackMap, Tracks) | column width | 680.0 | 680.0 | 0.0 | pass |
| 1280 | list (Profile, TrackCatalogue, TrackMap, Tracks) | gutter | 20.0 | 20.0 | 0.0 | pass |

## First paint (SC-008)

20 reloads of `/` per appearance, `ss.appearance` stored, the OS set to the other one; the background in the first animation frame.

| Stored | OS | Expected | Seen | Matches | Result |
| --- | --- | --- | --- | ---: | --- |
| dark | light | rgb(17, 18, 19) | rgb(17, 18, 19) | 20/20 | pass |
| light | dark | rgb(228, 228, 223) | rgb(228, 228, 223) | 20/20 | pass |

## Result

Every check passed.

Screenshots: `specs/1-mvp/016-track-map/review/2026-12-31/shots/` (git-ignored).

## Repeat runs on the same build

The tables above are run 1. Runs 2 and 3 used the same build and browser.

| Run | Failed checks | First paint dark | First paint light | Worst CLS |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 0 | 20/20 | 20/20 | 0.0001 |
| 2 | 1 (first paint dark) | **18/20** | 20/20 | 0.0000 |
| 3 | 0 | 20/20 | 20/20 | 0.0000 |

- Every 016 figure is the same in all three runs: CLS 0.0000 on each TrackCatalogue, TrackMap, Profile, Done and Session state, `add track` CLS 0.0000 with 0.0 px of movement, and 0.0 px spread in the list group.
- **First paint dark is not a stable figure of this script.** The script stores Dark in `localStorage` only. The app's own store is empty, so boot correctly resets the page to System, which is light here. When the first frame comes after boot, the script reads light. The same method failed 2 of 200 in a separate probe, and both times boot had reset the page before the first frame.
- A learner who chose Dark in Profile has it in both places. That case was dark in the first frame on 200 of 200 loads, with the OS on light. With the app's code blocked, `localStorage` alone gave 200 of 200.
- The cause is in the 014 reviewer script (`apps/web/review/run.mjs`, `firstPaint`), not in 016.

## `/` with active tracks (AC-28)

The script measures only the first paint of `/`, so this was measured apart, with Go and Linux active: 5 loads at each width and appearance.

| | 360 dark | 360 light | 1280 dark | 1280 light |
| --- | ---: | ---: | ---: | ---: |
| CLS (limit 0.01) | 0.0000 | 0.0000 | 0.0048 | 0.0048 |
| Header height, column left, width, gutter | 68, 20, 320, 20 | 68, 20, 320, 20 | 68, 300, 680, 20 | 68, 300, 680, 20 |
| Elements from the 016 pages | 0 | 0 | 0 | 0 |

The column equals the day group's. Whether the 0.0048 at 1280 was there before 016 was not measured.

## What the screenshots show

Looked at: every TrackCatalogue, TrackMap, Profile and Done shot, and every Session shot with a verdict, at both widths in Dark and Light. No clipped or overlapping text. No sideways scroll on TrackCatalogue, TrackMap or Profile.

- **TrackCatalogue**: 12 rows; the goal shows on the two active tracks only. A removed Postgres keeps its 412 XP and shows no goal. Offline, the notice sits above rows that show XP only.
- **TrackMap**: the four level figures add up to the track's (32 + 32 + 20 + 9 = 93 met of 96 + 96 + 60 + 30 = 282). A level below the goal says so and shows card counts. Adding a track fills in the progress line and the goal without moving the page.
- **Profile**: "30 XP in total" against 24 and 3 on the active tracks, so the removed track's 3 XP is kept.
- **Done**: "+26 XP today" under the day's result in every state.
- **Session**: +3 XP on Right and Counted as right, +1 XP on Not quite and Coming back sooner.

Worth the owner's eye; none breaks a criterion:

1. At 360, "Coming back sooner" and "Counted as right" push the XP to a line of its own, at the right (`360-*/session--reveal-graded-didn-t.png`, `360-*/session--typed-checked-wrong--overrule.png`). The T017 card allows it.
2. Before a track is added there is an empty gap between "0 XP" and "Pick a goal", kept so that nothing moves when it is added (`*/trackmap--un-added-goal-choice.png`).
3. Profile has "All tracks" directly above "Tracks", two similar names for two different pages (`*/profile--xp-removed-track.png`).
4. The shots stop at 800 px. They do not reach the Postgres row in "removed track with XP", the lower levels of a track, or, at 360, the verdict in "typed · overruled" and "options · explanation open".

owner sign-off: pending
