# Screen states

Every shared screen in every state. "Shows" is what the learner sees, "can"
what they can do, "source" where the rule comes from. A state that cannot
happen says `n/a` and why. Both clients render every filled cell; a client
that finds a missing state adds the row here first.

States: **loading** (data not yet read), **empty** (nothing to list),
**error** (a port call failed), **offline** (no network), **busy** (a port
call in flight), **done** (the screen's purpose is complete), **disabled** (an
action that cannot be taken right now).

## Onboarding

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a — the track list is the bundle, already in memory | — | 002 FR-002 |
| empty | n/a — the bundle always has at least one track; a bundle with none is a build failure | — | 002 FR-002 |
| error | n/a — no port call can fail: `completeOnboarding` is a local write | — | 002 FR-007 |
| offline | identical to online; no network is used | pick, continue, confirm, sign in | 002 FR-007 |
| busy | n/a — writes are synchronous | — | — |
| done | the first card of today's session (screen changes) | — | 002 US1 AS4 |
| disabled | `continue` until ≥ 1 track picked; `confirm` until every pick has a goal; a 4th pick shows `onboarding.cap` and is not taken | — | 002 FR-003, FR-004 |

## Session

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a — reviews and the card are local reads on mount | — | 001 FR-008 |
| empty | n/a — an empty session shows NothingDue instead | — | `pickDayScreen` |
| error | n/a — `answer` cannot fail; a duplicate is refused silently and the verdict still shows | — | 001 edge "double submit" |
| offline | identical to online; the loop never touches the network | everything | 001 FR-011 |
| busy | n/a — grading and storing are synchronous; verdict is instant | — | 001 SC-003 |
| done | after `next` on the last card the Done screen replaces it | — | 001 US1 AS4 |
| disabled | `check` while the response is incomplete (no option, order not fully placed, empty text); option and step rows after `checked`; `undo` with nothing placed; `I was right` unless typed fail not yet overruled | change selection before Check | 011 FR-007, 001 FR-005 |

Option row states (011 FR-011): idle (hairline ring), selected (accent ring +
`accentTint`), correct after Check (accent ring + tint), chosen-wrong after
Check (error ring + `errorTint`), other rows after Check (`textMuted`).

## Done

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a — the day's reviews are a local read | — | — |
| empty | n/a — a done day has ≥ 1 review; zero reviews render `real 0:00 · 0%` (test only) | — | `summary()` |
| error | n/a | — | — |
| offline | identical; sync runs in the background and never shows here | open profile | 003 FR-014 |
| busy | the payoff (1.2 s) is decorative, nothing is blocked; reduced motion shows the final state | open profile | 001 FR-014 |
| done | seal, summary line, `done.today`, `done.next` with the local time | open profile | 001 FR-010 |
| disabled | n/a — no actions but the avatar | — | — |

Streak block (004), below the summary and above `done.next`; never on a card
or the Session screen:

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| extended today | `streak.uptime` with the number ticking N−1 → N once (180 ms accent, 750 ms after the seal, no spring; reduced motion shows N), then dim pipes: `streak.longest`, `streak.freezes` | open profile | 004 FR-010 |
| already ticked today | the same line at N, no tick | open profile | 004 US1 AS2 |
| restarted | `streak.uptime` at 1 and `streak.restarted` | open profile | 004 US1 AS4 |
| freeze earned | the line plus `streak.earned` | open profile | 004 FR-004, US2 AS3 |
| offline | identical; computed from local days | open profile | 004 FR-011 |

Door card (006), the last child of the Done screen, below the summary, 004's
streak block and `done.next`; never on NothingDue or any other screen:

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| none | no card: fewer than 3 done days, hidden, within 7 days of the last show, or both doors retired or at 3 shows | — | 006 FR-001, FR-002 |
| offer | `door.<door>.title`, `door.<door>.body`, one ring button `door.more`, the `door.hide` link in `textMuted`; no price, number, badge or icon | tap the button, hide | 006 FR-004, FR-005 |
| invite, empty | `door.soon`, an empty field with `field.emailPlaceholder`, one ring button `door.invite`, `door.hide` | type, send, hide, or leave it | 006 FR-006 |
| invite, prefilled | the same with the account email in the field, editable | edit, send, hide | 006 FR-006 |
| invite, error | `field.errEmail` under the field; nothing recorded | fix the address, hide | 006 FR-006 |
| sent | `door.sent` with the email; no button; no card on a later open that day | leave the screen | 006 FR-007 |
| hidden | no card, today or ever again on this install | — | 006 FR-008 |

## NothingDue

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a | — | — |
| empty | this is the empty state: `done.nothing` and `done.next` | open profile | 001 edge "nothing to show" |
| error | n/a | — | — |
| offline | identical | open profile | — |
| busy | n/a | — | — |
| done | n/a — the day is neither done nor missed | — | 001 edge "nothing to show" |
| disabled | n/a | — | — |

## Profile

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | the email row shows `profile.accountSub` until `currentEmail` resolves (one frame) | tap rows | 003 plan "Profile" |
| empty | n/a — rows are fixed | — | — |
| error | n/a — `currentEmail` failure reads as signed out | — | `App.tsx` |
| offline | identical | everything | — |
| busy | n/a | — | — |
| done | n/a | — | — |
| disabled | n/a — every row is always tappable; the selected skin is marked selected, not disabled | — | 011 FR-013 |

Rows: the streak line (`streak.uptime` or `streak.none`, `streak.longest`,
`streak.restarts`, `streak.freezes`, dim pipes) and the week row, then tracks,
account (email or `profile.accountSub`), skin (two-way control, Terminal
selected by default), the reminder row, privacy (opens the site).

Week row (004): seven Monday-first cells, each a mark with its
`streak.cell.*` label for screen readers:

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| done | accent mark | — | 004 FR-010 |
| freeze | hairline accent ring, `streak.cell.freeze` | — | 004 FR-003 |
| missed | error-coloured hairline, `streak.cell.missed` | — | 004 FR-003 |
| empty | dim dash, `streak.cell.empty` | — | 004 Decision 2 |
| today | amber ring until done (pending state) | — | 004 FR-010 |
| future, none | faint mark | — | 004 FR-010 |

Reminder row (004, `testID="reminder"`):

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| on | `reminder.label`, the time as `19:00` in mono, −15 / +15 steps, `reminder.on` | switch off, step the time | 004 FR-008 |
| off | `reminder.label`, `reminder.off`; the time dim, steps hidden | switch on (asks the permission once if never asked) | 004 FR-008, US5 AS3 |
| denied | `reminder.denied` and the `reminder.settings` link; no time | open system settings | 004 FR-008, SC-006 |
| offline | identical; the change is sent at the next sync | everything | 004 FR-012 |

Web (012): the account row reads signed out when the Supabase session failed
to refresh (`signin_again`), exactly as on mobile.

## Tracks

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a — local read | — | — |
| empty | n/a — a learner always has ≥ 1 active track | — | 002 FR-004 |
| error | n/a — local writes | — | — |
| offline | identical | everything | 002 FR-007 |
| busy | n/a | — | — |
| done | n/a — `tracks.note` says changes apply tomorrow | — | 002 FR-006 |
| disabled | `remove` when one track is active; the add list is replaced by `tracks.cap` at 3 | change goals | 002 US3 AS2, AS4 |

Web (012): a track whose bundle is not cached yet (added while offline) shows
`content.pending` under its name until the next foreground or `online` event
fetches it; sessions meanwhile use the other active tracks' cards.

## SignIn

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a | — | — |
| empty | n/a | — | — |
| error | the copy key for the failed step under the buttons: `signin.errSocial`, `signin.errSend`, `signin.errCode`, `signin.errServer`; the learner stays on the screen | retry, `not now` | 003 plan "SignIn" |
| offline | the provider call fails and shows the matching error; `not now` always works | dismiss | 003 FR-003 |
| busy | one call in flight; further taps are ignored | wait | `useSignIn` |
| done | returns to where the learner came from (client navigation) | — | 003 US1 AS2 |
| disabled | `send code` with an empty address is a no-op | — | — |

## KeepWhich

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a — both summaries are known when the screen opens | — | 003 FR-012 |
| empty | a side with no tracks reads `keep.noTracks` and `0 days done` | pick either | — |
| error | `keep.err`; nothing changed | retry | `useKeepWhich` |
| offline | the chosen action fails → error state | retry | — |
| busy | the pick is in flight; further taps ignored | wait | — |
| done | returns to the previous view; sync resumes | — | 003 FR-012 |
| disabled | n/a | — | — |

## Account

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a | — | — |
| empty | n/a | — | — |
| error | `account.errSignOut` or `account.errDelete`; nothing on the phone changed | retry | 003 US4 |
| offline | sign-out shows the unsynced count (`account.unsynced`) and offers `sign out anyway`; delete fails → error | sign out anyway, retry | 003 US4 AS1 |
| busy | one call in flight | wait | — |
| done | signed out → Profile; deleted → onboarding | — | 003 FR-006 |
| disabled | n/a | — | — |

Rows: signed in as, the `account.work` row (`work_domain` or `account.workNone`,
opens WorkEmail), sign out, delete account (006 FR-012).

## WorkEmail

Shown once per install after the first successful sign-in, when the
after-sign-in steps have finished, and again from the Account row.

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a — two `kv` reads and `currentEmail` (one frame) | — | 006 FR-010 |
| empty | `work.title`, `work.reason` in `textMuted`, a field with `work.placeholder`, one ring button `work.save`, `work.skip` (`action.back` when opened from Account) | type, save, skip | 006 FR-009, FR-012 |
| prefilled | the account email in the field when its domain is not on the free-mail list | edit, save, skip | 006 FR-010 |
| error (malformed) | `field.errEmail` under the field; nothing recorded | fix it, skip | 006 FR-010 |
| error (free-mail) | `work.errFree` under the field; nothing recorded | use a work address, skip | 006 FR-010 |
| offline | identical — nothing touches the network; the record waits in the 005 outbox | everything | 006 edge "Offline tap", 005 FR-003 |
| busy | n/a — the record and the `kv` writes are synchronous local inserts | — | 006 FR-011 |
| done | closes to the caller: the screen the sign-in came from, or Account | — | 006 FR-009, FR-012 |
| disabled | n/a — save with an empty field shows `field.errEmail`; skip always works | — | 006 FR-009 |

## Update-required notice (every day screen)

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| shown | `notice.update` in amber at the bottom; the loop keeps working | everything | 003 edge "API version too old" |
| shown (web) | `notice.reload` in amber at the bottom with `action.reload`; a reload fetches the current deploy | reload, everything | 012 FR-017 |

## Widget (Android home screen, 008; not a screen)

The widget renders the record the app writes; it computes nothing. Title and
the streak line in `textMuted`; the state line in the colour below. Canvas
background. System monospaced font under Terminal, system default under Plain
(`label_font`). No animation (008 FR-008).

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| placeholder (no record) | `widget.title` and `widget.none` from `terminal.json`, `textMuted`, mono | tap: opens the app | 008 FR-009 |
| `none` | `widget.none`, `textMuted` | tap: opens the app (onboarding) | 008 FR-001, FR-009 |
| `due` | `widget.due` with the count left (`widget.dueOne` for 1), `text` | tap: opens today's session | 008 FR-001 |
| `done` | `widget.done`, `accent`, no count | tap: opens the Done screen | 008 FR-001 |
| `nothing` | `widget.nothing`, `textMuted` | tap: opens the nothing-due screen | 008 FR-001 |
| `pending` | `widget.pending`, `text`, from the record's `next_day_at` until the app writes the new day | tap: opens today's screen | 008 FR-005 |

## Content (web, 012; the loader behind every route)

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | `content.loading` with the track names under the header, in `textMuted`; onboarding can be confirmed, the first card waits for the bundles | continue onboarding, wait | 012 FR-011, US1 AS2 |
| empty | n/a — the manifest never lists zero tracks; an empty table answers `503`, treated as "API down" | — | 012 contracts/content-api.md |
| error | `content.err` with `action.retry` when nothing is cached; silent when a cached version exists | retry | 012 edge "The API is down at first visit" |
| offline | first visit: `content.offlineFirst` with `action.retry` and nothing else on screen; later: silent, the loop runs from the cache | retry | 012 US2 AS2, AS5 |
| busy | n/a — fetching is background; the day screen renders as soon as the cached bundles are parsed | — | 012 FR-011 |
| done | n/a — the loader has no screen of its own; a fetched bundle applies at the next load | — | 012 US2 AS3 |
| disabled | n/a | — | — |

## Browser guard (web, 012; before the store opens)

One sentence in `textMuted` on the canvas, no other element (states.md rule:
no white screen, no retry loop).

| State | Shows | Can | Source |
| --- | --- | --- | --- |
| loading | n/a — the three checks are synchronous | — | 012 FR-012 |
| empty | n/a | — | — |
| error (headers missing) | `guard.headers`; the client stops | — | 012 edge "Headers missing" |
| error (unsupported browser) | `guard.browser`; the client stops | — | 012 edge "Browser without OPFS or SharedArrayBuffer" |
| offline | identical — the guard needs no network | — | — |
| busy | n/a | — | — |
| done | n/a — the store opens and the guard shows nothing | — | 012 FR-012 |
| disabled (second tab) | `guard.otherTab` with `action.retry`; nothing is corrupted | retry | 012 edge "Two tabs at once" |
