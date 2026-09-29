# Data Model: Payer Signals

Three kinds of data: the payer-signal records (005's, unchanged), the 006
state on the device (`kv` keys), and the flow state in memory. No server
change, no device migration, no new table.

## Payer-signal records (005, unchanged)

Device outbox `payer_signal` (`apps/mobile/src/db.ts:91-99`), server table
`payer_signal` (`api/db/migrations/00003_instrumentation.sql:14-29`), wire
shape in 005 contracts/api.md. 006 writes rows only through:

| Function (`apps/mobile/src/db.ts`) | Row written | When 006 calls it |
| --- | --- | --- |
| `recordFakeDoorTap(door)` (`:592`) | `kind = 'fake_door_tap'`, `door` | first tap on a show (FR-005) |
| `recordInvite(door, email)` (`:596`) | `kind = 'fake_door_invite'`, `door`, `email` (device lower-cases and trims; API lower-cases again) | "invite me" with a valid email (FR-006) |
| `recordWorkDomain(domain)` (`:601`) | `kind = 'work_domain'`, `domain` (lower-cased, trimmed) | "save" with a work email, from the post-sign-in screen or Account (FR-011, FR-012) |

006 never reads `payer_signal`. Sync, deletion and reporting are 005's.

## Device state: `kv` keys (FR-015)

All written through `StoragePort.setKv`; all read through `getKv`; all
cleared by `wipeLocal` (`db.ts:503`), none by sign-out. Values are strings.

| Key | Values | Meaning | Written by |
| --- | --- | --- | --- |
| `door_day` | `YYYY-MM-DD` | local day of the current or last show | `useDoors` when a show starts |
| `door_current` | `pro` \| `team` | the door of that show | same |
| `door_tapped` | `1` or absent | the current show was tapped (invite state on re-open) | `useDoors.tap()` |
| `door_pro_shows`, `door_team_shows` | `0`…`3` as text | shows so far per door | `useDoors` when a show starts |
| `door_pro_retired`, `door_team_retired` | `1` or absent | an invite was left through that door (FR-006) | `useDoors.sendInvite()` |
| `doors_hidden` | `1` or absent | the learner opted out (FR-008) | `useDoors.hide()` |
| `work_email_asked` | `1` or absent | the post-sign-in screen was shown and answered or skipped (FR-009) | `useWorkEmail.save()` / `.skip()` |
| `work_domain` | a domain | the latest domain stored, shown in Account (FR-012) | `useWorkEmail.save()` |

`door_tapped` is cleared (set to `0`) when a new show starts. Absent and `0`
mean the same for every flag.

## Flow state (memory, `packages/app/src/flows/`)

### Doors (`flows/doors.ts`)

```text
constants
  DOOR_FIRST_DAYS_DONE = 3     spec FR-002
  DOOR_GAP_DAYS        = 7
  DOOR_MAX_SHOWS       = 3
  DOORS: ['pro', 'team']       tie-break order

DoorSchedule (read from kv + storage.localSummary().daysDone)
  daysDone: number
  lastShowDay: string | null   door_day
  lastDoor: Door | null        door_current
  tapped: boolean              door_tapped
  shows: { pro: number; team: number }
  retired: { pro: boolean; team: boolean }
  hidden: boolean

decideDoor(s: DoorSchedule, day: string): Door | null       pure
  hidden                                   -> null
  lastShowDay === day                      -> retired[lastDoor] ? null : lastDoor   (same show continues; a sent show is over)
  daysDone < 3                             -> null
  lastShowDay && daysBetween(lastShowDay, day) < 7 -> null
  candidates = DOORS.filter(d => !retired[d] && shows[d] < 3)
  none                                     -> null
  else the candidate with the fewest shows; ties -> 'pro'

DoorState
  door: Door | null
  phase: 'offer' | 'invite' | 'sent'
  email: string                 the invite field (memory only)
  error: CopyKey | null         'field.errEmail'
  sentTo: string | null         the email named in the sent line (memory only)

events
  tapped                        offer -> invite (hook has recorded the tap)
  setEmail(text)                invite
  invalid                       invite: error = field.errEmail
  sent(email)                   invite -> sent, sentTo = email, error null
  hidden                        any -> door null
```

`useDoors({ ports: Pick<Ports, 'storage' | 'auth'>, day })`:

- On mount and whenever `day` changes: build `DoorSchedule` from `kv` and
  `storage.localSummary().daysDone`; `door = decideDoor(schedule, day)`. If
  `door` and `lastShowDay !== day`: a new show starts: write `door_day = day`,
  `door_current = door`, `door_tapped = 0`, `door_<door>_shows += 1`. Phase is
  `invite` when `door_tapped = 1` on the same day, else `offer`. If the door
  is in `invite` phase and `auth.currentEmail()` resolves to an email, the
  field is prefilled once (FR-006), only while the field is still empty.
- `tap()`: if phase is `offer`: `storage.recordFakeDoorTap(door)`, set
  `door_tapped = 1`, dispatch `tapped`. Otherwise no-op.
- `setEmail(v)`: dispatch.
- `sendInvite()`: `normalizeEmail(email)` (trim, lower-case); if invalid
  dispatch `invalid`; else `storage.recordInvite(door, email)`, set
  `door_<door>_retired = 1`, dispatch `sent(email)`.
- `hide()`: set `doors_hidden = 1`, dispatch `hidden`.

`normalizeEmail(s)` and `isValidEmail(s)` are shared with the work-email flow:
trimmed and lower-cased; valid when 3–254 characters, exactly one `@`, and at
least one `.` after it (spec FR-006).

### Work email (`flows/workEmail.ts`)

```text
domainOf(email)      -> string | null    normalizeEmail, isValidEmail, then the part after '@'
isFreeMail(domain)   -> boolean          Set(free-email-domains).has(domain)
workEmailDue(storage)-> boolean          getKv('work_email_asked') !== '1'

WorkEmailState
  email: string
  error: CopyKey | null       'field.errEmail' | 'work.errFree'
  stored: string | null       kv.work_domain at mount (Account row)

events: setEmail(text), invalid(key), saved(domain)
```

`useWorkEmail({ ports: Pick<Ports, 'storage' | 'auth'>, onDone(): void })`:

- On mount: `stored = getKv('work_domain')`; if `auth.currentEmail()`
  resolves and `domainOf(it)` is a non-free domain, prefill `email` (FR-010).
- `save()`: `d = domainOf(email)`; null → `invalid('field.errEmail')`;
  `isFreeMail(d)` → `invalid('work.errFree')`; else
  `storage.recordWorkDomain(d)`, `setKv('work_domain', d)`,
  `setKv('work_email_asked', '1')`, dispatch `saved(d)`, `onDone()`.
- `skip()`: `setKv('work_email_asked', '1')`, `onDone()`. Nothing recorded.

The email string exists only in `WorkEmailState.email` and the hook's
closure; it is never passed to `setKv`, a logger or a port other than as the
derived domain (FR-011).

## Ports (006 additions to 011 `StoragePort`)

Three methods, already implemented by `apps/mobile/src/db.ts`, so `db
satisfies StoragePort` keeps holding:

```ts
// 006 payer signals (005 FR-022 functions; the only writes 006 makes)
recordFakeDoorTap(door: 'pro' | 'team'): void;
recordInvite(door: 'pro' | 'team', email: string): void;
recordWorkDomain(domain: string): void;
```

`AuthPort.currentEmail()` (011) is used for the two prefills. No other port
changes. See [contracts/flows.ts](./contracts/flows.ts).

## Copy keys (both skins, `docs/design/copy/*.json`)

| Key | Terminal | Plain |
| --- | --- | --- |
| door.pro.title | pro | Pro |
| door.pro.body | more than 3 tracks at once, full run history, review forecast | More than 3 tracks at once, full history, a review forecast |
| door.team.title | bring your team | Bring your team |
| door.team.body | seats for your team, shared tracks, a view of where the team is sharp | Seats for your team, shared tracks, a view of where the team is sharp |
| door.more | tell me more | Tell me more |
| door.soon | coming soon — want an invite? | Coming soon — want an invite? |
| door.invite | invite me | Invite me |
| door.sent | queued — we'll write to {email} | Thanks — we'll email {email} |
| door.hide | hide these | Don't show these again |
| field.errEmail | that's not an email | That doesn't look like an email |
| work.title | work email? | Work email? |
| work.reason | optional. we keep only the domain, to see which teams use skillstreak. | Optional. We keep only the domain, to see which teams use SkillStreak. |
| work.placeholder | you@company.com | you@company.com |
| work.save | save | Save |
| work.skip | skip | Skip |
| work.errFree | that looks like a personal address — a work one, if you have it | That looks like a personal address — a work one, if you have it |
| account.work | work email | Work email |
| account.workNone | none | None |

18 keys. The invite field reuses `field.emailPlaceholder` (011). The
Account-opened work-email screen labels its second button with the existing
`action.back` instead of `work.skip`.

## Design guide rows (`docs/design/states.md`, 011 FR-016)

- **Done** gains a "door" block with states: none (no door today), offer,
  invite (field empty / prefilled / error), sent, hidden. Each names what
  shows and the source FR.
- **WorkEmail** is a new screen row set: loading (n/a — reads two `kv` keys),
  empty (field with placeholder), prefilled, error (`field.errEmail`,
  `work.errFree`), busy (n/a — writes are synchronous local inserts),
  offline (identical — nothing touches the network), done (closes to the
  caller), disabled (n/a).

011 SC-009 counts 9 screens × 7 states = 63 cells; after 006 the file holds
10 screens and the Done door block, so the count in 011's own doc is
superseded by the file (006 plan.md Conflicts 3).
