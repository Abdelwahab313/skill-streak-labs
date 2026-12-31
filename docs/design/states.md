# Screen states

Every web screen in every state, named as in the boards (`mockups/redesign-2026-10/boards/`, spec
014 "Boards"). Each `##` screen has a matching `apps/web/src/kit/screens/<Screen>.states.tsx`
whose state names are the rows below, so `/kit/screen/<Screen>/<state>` renders each one. Words
come from `copy/en.json` by key. Not on the web at beta launch (ADR-0021): the Apple and Google
sign-in buttons and their error and callback states, the daily reminder, "Update required ·
mobile", and the widget.

Layout groups (014 FR-028): day screens (Session, Done, NothingDue) use the card column
(`--column-card`, 680 px) on the web; forms (SignIn, KeepWhich, WorkEmail, Account) use the form
column (`--column-form`, 560 px); lists (Profile, Tracks, TrackCatalogue, TrackMap) use the card
column. Every screen shares one header. On a phone the gutter is `--gutter-phone` (20 px).

## Onboarding

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| pick · nothing picked | `onboarding.pick`, `onboarding.pickSub`, the track rows unpicked, `onboarding.pickNone` by a disabled Continue | pick a track; sign in (`onboarding.haveAccount`) | board § Pick tracks · nothing picked; 002 FR-003 |
| pick · two picked | two rows with filled badges, `onboarding.picked` | pick, unpick, Continue | board § Pick tracks · two picked |
| pick · fourth pick refused | the tapped row nudges (`refuse`); `onboarding.cap` names that track, above Continue | unpick one, Continue | board § fourth pick refused; FR-042 |
| goals · one still missing | `onboarding.goals`, `onboarding.goalsSub`, a goal choice per pick, `onboarding.goalMissing`; Start disabled | choose goals, back | board § Set goals · one still missing; FR-058 |
| goals · every pick has a goal | Start (`onboarding.start`) enabled | start the first session | board § Set goals · every pick has a goal |

## Session

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| resumed | `today.resumed` with the count answered before the return, above the first unanswered card | answer | board § Today · Resumed mid-session (count only, no start screen); FR-041 |
| options · answering | prompt, options, Check disabled until one is selected | select, Check | board § Card · options · Answering, Check disabled |
| options · checked right | `verdict.pass` with the highlighter `mark`, `card.earned`, the right option on `highlighter-wash`, Why clamped to three lines | open the explanation, Next | board § Checked · right; FR-031 |
| options · checked wrong | `verdict.fail` with the red-pen `squiggle`, `card.earned`, the pick on `pen-wash`, `section.whyNotMine` above Why | open the explanation, Next | board § Checked · wrong; FR-030 |
| options · explanation open | the verdict with `card.earned`; every non-empty section, `card.human`, `action.report` | report a problem, close, Next | board § Explanation open; FR-031, FR-057 |
| code · wide | code scrolls sideways with an edge fade and `card.codeColumns` | Open wide (`action.openWide`) | board § the longest code block; FR-036 |
| code · opened wide | full-screen reader in `code-wide`, landscape-ready | close (`action.close`, Escape) | board § Code opened wide; FR-036 |
| typed · answering | the blank filled in place as the learner types; Check disabled while empty | type, Check | board § Card · typed · Answering, Check disabled; FR-033 |
| typed · checked right | `verdict.pass` and `card.earned`, `card.accepted` | Next | board § Checked · right · fill-blank |
| typed · checked wrong | `verdict.fail` and `card.earned`, `card.youTyped` beside `card.accepted`, `action.overrule` | Count mine as right, Next | board § Checked · wrong · cloze-config; FR-032 |
| typed · overruled | `verdict.overruled` and `card.earned`, Undo until Next | Undo, Next | board § Overruled · counted as right; FR-032 |
| reveal · before | `card.thinkFirst`, Show answer (`action.reveal`) | reveal | board § Card · reveal · Before reveal; FR-034 |
| reveal · after | the answer alone (`card.answerLabel`), `card.gradeAsk`, I knew it / I didn't | self-grade | board § After reveal · grade yourself; FR-034 |
| reveal · graded knew | `verdict.pass` and `card.earned`, then Why | Next | board § Graded · I knew it |
| reveal · graded didn't | `verdict.selfFail` in ink with `card.selfFailNote`, `card.earned`, then Why | Next | board § Graded · I didn't; FR-034 |
| order · nothing placed | numbered empty slots, the pool, `card.placeHint`; Check disabled | place a step | board § Card · order · Check disabled; FR-035 |
| order · partly placed | placed steps in slots, dashed ghosts in the pool, `card.placeLeft` | place, tap a placed step to return it, Undo | board § Answering · two placed; FR-035 |
| order · all placed | every slot filled; Check enabled | Check, Undo | board § Answering · all placed |
| order · checked right | the verdict with `card.earned`; every slot marked right | Next | board § Checked · right · First Aid |
| order · checked wrong | the verdict with `card.earned`; per-slot marks; a wrong step shows `card.shouldBe` | Next | board § Checked · wrong; FR-035 |
| report sheet | `report.title`, the note field (`report.placeholder`), `report.send`; then `report.sent` or `report.err` | send, close | FR-057 |

## Done

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| first day | `done.seal`, `done.summary`, `done.xp`, `done.first`, `done.firstSub`, the week row with today sealed | — | board § First done day |
| streak extended | the streak number with its highlighter (`seal`, `tick`), `done.dayInRow` or `done.daysInRow`, `done.xp`, `done.next` | — | board § Streak extended today |
| already done | the number without its highlighter, no seal or tick, `done.again`, `done.xp` | — | board § Already done today; FR-046 |
| streak restarted | `streak.restarted`, `streak.restartedSub` (best streak); no door card | — | board § Streak restarted; FR-043, FR-054 |
| freeze earned | `streak.earned`, `streak.earnRule` | — | board § Freeze earned |
| freeze used | `streak.used` naming the covered day; that day hatched in the week row | — | FR-044 |
| door | `door.title`, the Pro and team cards, `door.more`, `door.hide` | open the invite, hide | board § With the "coming soon" offers |
| door · invite empty | the email field, `door.invite` | type, send | board § Offer invite field · empty |
| door · invite prefilled | the field prefilled with the account email | send | board § Offer invite field · prefilled; FR-054 |
| door · invalid email | `field.errEmail` | fix, send | board § Offer invite field · invalid email |
| door · sent | `door.sent` with the address | — | board § Offer sent |

## NothingDue

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| nothing due | `done.nothing`, `done.nothingSub`, `done.nothingStreak`, `done.next` at 04:00, today's dotted cell | — | board § Today · Nothing due; FR-045, FR-047 |

## Profile

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| signed out · System | `profile.title`, the streak line, the week row, the All tracks row (`catalogue.title`, `profile.xpTotal`), Tracks (`profile.trackLine` per active track), Account (`profile.accountSub`), Appearance on System, privacy | open the track catalogue, open tracks, sign in, change appearance, open privacy | board § Signed out · appearance System; FR-005, FR-055; 016 AC-25, AC-26 |
| signed in · Dark | the All tracks row; the account row shows the email; Appearance on Dark | open account | board § Signed in · appearance Dark |
| Light | the All tracks row; Appearance on Light | change appearance | board § appearance Light |
| new learner | `streak.none`; the week row with no done days; the All tracks row reads "0 XP in total" | — | board § New learner · nothing finished yet |
| XP · removed track | a total larger than the active tracks' sum | open the track catalogue | 016 AC-06, AC-26 |

Week cells: Done (highlighter), Covered by a freeze (hatch), Missed, Nothing was due (dotted),
Today not done yet, Coming up, Before you started (`streak.cell.*`).

## Tracks

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| two active · add open | the active tracks with goal choices, `tracks.add` with the inactive tracks | change a goal, remove, add | board § Two active · add list open |
| one active | Remove disabled with `tracks.lastOne` | change the goal, add | board § One active · remove disabled |
| three active · cap | `tracks.cap`; nothing to add | change a goal, remove | board § Three active · cap reached |
| removed | `tracks.kept` | add it back later | FR-053 |

## TrackCatalogue

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| two active | `catalogue.title`, a row per listed track with `catalogue.line`; the goal on the two active rows; 0 XP on a track never answered | open any track | 016 AC-27 |
| removed track with XP | that track with its XP and no goal | open it | 016 AC-06 |
| offline | `catalogue.offline` under the heading; the rows show `xp.amount` only | open any track | 016 AC-42 |

## TrackMap

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| active · Refresh | the track's name, `map.meta`, the track's Progress (`map.levelFigure` with a line), its levels with `map.levelFigure` and a line, domains, lesson rows with `map.figure`; L1 with `map.belowGoal` and `cards.count` | go back to the catalogue | 016 AC-14, AC-18 |
| active · Learn | the same, the track's Progress included, with no level below the goal | go back | 016 AC-14 |
| active · nothing met | every figure at 0 met, the track's Progress included, the lines empty | go back | 016 AC-14 |
| active · cards on their way | the name and `map.meta`; the track's Progress slot empty; `content.pending` where the levels go | go back | 012 FR-008 |
| un-added · goal choice | the name and `xp.amount`; the track's Progress slot empty; `map.addTitle`, the goal choice with nothing picked, `tracks.note`; the levels with `cards.count` on every row | pick a goal, go back | 016 AC-29 |
| just added | the track's Progress (`map.levelFigure` with a line); `map.goalTitle`, the goal choice with the picked goal checked, `map.added`; the levels with figures | pick another goal, go back | 016 AC-30, AC-50 |
| un-added · cap | the track's Progress slot empty; `tracks.cap` and `map.changeTracks` where the goal choice goes; the levels with `cards.count` | open Tracks, go back | 016 AC-31 |
| un-added · loading | the track's Progress slot empty; the goal choice; `content.loading` where the levels go | pick a goal, go back | 016 US5 |
| un-added · offline | the track's Progress slot empty; the goal choice; a notice with `map.offline` and `map.offlineSub` where the levels go | retry (`action.retry`), pick a goal, go back | 016 AC-43 |
| no outline | the track's Progress (`map.levelFigure` with a line); the levels with `map.lessonNo` for each title and no domain names | go back | 016 AC-44 |

## SignIn

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| email | `signin.title`, `signin.subWeb`, the email field, `action.sendCode` | send the code | board § Choose a method (email field alone); FR-050 |
| code sent | `signin.codeTitle`, `signin.codeSent`, the code field | sign in, resend, use another email | board § Code sent |
| error · code not sent | `signin.errSend` | retry | board § Error · code not sent |
| error · wrong code | `signin.errCode` | retype, resend | board § Error · wrong code |
| error · server down | `signin.errServer` | retry | board § Error · server down |
| busy | the spinner on Sign in, the field read-only | — | board § Busy · checking the code |

## KeepWhich

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| both sides | `keep.title`, `keep.subWeb`, per side days done, tracks, last used; "This can't be undone" | keep this browser or the account | board § Both sides have progress; FR-051 |
| one side empty | the one-line `keep.oneEmptyWeb` confirmation | confirm | board § One side is empty; FR-051 |
| error | `keep.err` | retry | board § Error |
| busy | `keep.busy`, the spinner | — | board § Busy |

## Account

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| signed in | `account.title`, `account.signedInAs`, the work row (`account.workNone`), sign out, delete | add a work email, sign out, delete | board § Signed in · no work email |
| work email set | the work row with the domain | change it | board § Signed in · work email set |
| sign out while offline | a sheet titled `account.offline` with `account.unsyncedWeb` and the count | sign out anyway, stay signed in | board § Sign out while offline |
| delete · confirm | `account.deleteTitle`, `account.deleteWarnWeb` | delete everything, keep the account | board § Delete account · confirm |
| deleting | `account.deleting`, the spinner | — | board § Delete your account? |
| error · sign-out | `account.errSignOut` | retry | board § Error · sign-out didn't finish |
| error · delete | `account.errDeleteWeb` | retry | board § Error · account not deleted |

## WorkEmail

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| empty | `work.title`, `work.reason`, the field | save, skip | board § Empty; FR-052 (first Done after sign-in) |
| prefilled | `work.prefilled` with the sign-in domain | save, change, skip | board § Prefilled |
| malformed | `field.errEmail` | fix, save | board § Malformed address |
| free-mail refused | `work.errFree` | fix, skip | board § Personal address refused |
| from Account | `work.titleEdit`; the second button is Back | save, back | board § Opened from Account |

## Content

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | `content.loading` naming the tracks, `content.onceNote` | — | board § Web only · First visit · loading the tracks |
| offline first visit | `content.offlineFirst`, `content.offlineFirstSub` | retry | board § First visit · offline |
| error | `content.err`, `content.errSub` | retry | board § API error · nothing cached |
| pending track | `content.pending` on the track's row | — | 012 FR-008 |

## Guard

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| browser | `guard.browser`, `guard.browserSub` | — | board § Unsupported browser |
| other tab | `guard.otherTab`, `guard.otherTabSub` | use it here (`guard.useHere`) | board § Second tab open |
| headers | `guard.headers`, `guard.headersSub` | — | board § Served without required headers |

## UpdateNotice

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| reload | `notice.reload` above the day screen | reload (`action.reload`) | board § Reload notice on a day screen |
