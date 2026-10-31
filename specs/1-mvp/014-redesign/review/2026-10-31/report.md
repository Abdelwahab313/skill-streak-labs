# Reviewer session 2026-10-31

- Base: http://localhost:5181 (built bundle)
- Browser: 153.0.8010.12
- Date: 2026-10-31T14:41:22.987Z
- Commit: 0322ae4 with uncommitted changes
- Viewports: 360 and 1280 × 800, dark and light

## Layout shift at load (SC-006)

CLS from navigation to 1000 ms after the state is reached, input-driven entries excluded; limit 0.01. Each context opens /kit first, so the screen states load with the fonts cached.

| Screen | State | 360 dark | 360 light | 1280 dark | 1280 light | Result |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| /kit | components | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Done | first day | 0.0002 | 0.0002 | 0.0000 | 0.0000 | pass |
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
| NothingDue | nothing due | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | pick · nothing picked | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | pick · two picked | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | pick · fourth pick refused | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | goals · one still missing | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Onboarding | goals · every pick has a goal | 0.0000 | 0.0000 | 0.0000 | 0.0000 | pass |
| Session | resumed | 0.0000 | 0.0030 | 0.0000 | 0.0040 | pass |
| Session | options · answering | 0.0000 | 0.0030 | 0.0000 | 0.0000 | pass |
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

Worst: 0.0040 (Session / resumed, 1280 light).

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

## Sibling layout (SC-007, FR-028)

Per width, equal within 1 px: the header across every screen; column left edge, width and gutter within each group.

| Width | Group | Check | Min | Max | Spread | Result |
| ---: | --- | --- | ---: | ---: | ---: | --- |
| 360 | all | header height | 68.0 | 68.0 | 0.0 | pass |
| 360 | day (Done, NothingDue, Session) | column left | 20.0 | 20.0 | 0.0 | pass |
| 360 | day (Done, NothingDue, Session) | column width | 320.0 | 320.0 | 0.0 | pass |
| 360 | day (Done, NothingDue, Session) | gutter | 20.0 | 20.0 | 0.0 | pass |
| 1280 | all | header height | 68.0 | 68.0 | 0.0 | pass |
| 1280 | day (Done, NothingDue, Session) | column left | 300.0 | 300.0 | 0.0 | pass |
| 1280 | day (Done, NothingDue, Session) | column width | 680.0 | 680.0 | 0.0 | pass |
| 1280 | day (Done, NothingDue, Session) | gutter | 20.0 | 20.0 | 0.0 | pass |

## First paint (SC-008)

20 reloads of `/` per appearance, `ss.appearance` stored, the OS set to the other one; the background in the first animation frame.

| Stored | OS | Expected | Seen | Matches | Result |
| --- | --- | --- | --- | ---: | --- |
| dark | light | rgb(17, 18, 19) | rgb(17, 18, 19) | 20/20 | pass |
| light | dark | rgb(228, 228, 223) | rgb(228, 228, 223) | 20/20 | pass |

## Result

Every check passed.

Screenshots: `specs/1-mvp/014-redesign/review/2026-10-31/shots/` (git-ignored).

owner sign-off: pending
