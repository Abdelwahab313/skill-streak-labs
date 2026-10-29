# Data Model: Daily Loop

There are two stores. The **content bundle** is read-only and ships with the app;
its shape is fixed in [contracts/content-bundle.md](./contracts/content-bundle.md).
The **learner database** is SQLite on the device.

## Learner database (on-device SQLite)

### `card_state`: one row per card the learner has been introduced to

| Column | Type | Notes |
| --- | --- | --- |
| `card_id` | TEXT PK | question id, e.g. `go-L1-03-slices-arrays-q07` |
| `track` | TEXT | skill slug; lets new-card selection count per track |
| `due` | INTEGER | epoch ms; indexed, because "most overdue first" is `ORDER BY due` |
| `fsrs` | TEXT | JSON of the `ts-fsrs` `Card` (stability, difficulty, reps, lapses, state, last_review, …) |

The row is created on a card's first answer, never before (the spec's "Card
state" entity). `due` is copied out of `fsrs` so the query can use an index.

### `review`: append-only, one row per answer

| Column | Type | Notes |
| --- | --- | --- |
| `id` | INTEGER PK | autoincrement |
| `card_id` | TEXT | |
| `local_day` | TEXT | `YYYY-MM-DD` in the learner's timezone at answer time |
| `answered_at` | INTEGER | epoch ms |
| `verdict` | TEXT | `pass` or `fail` |
| `overruled` | INTEGER | 0/1; "I was right" turns a typed fail into a pass |
| `self_graded` | INTEGER | 0/1; the card uses reveal-and-self-grade |
| `ms_taken` | INTEGER | from card shown to submit |
| `card_before` | TEXT | JSON of the FSRS card before this answer (null for a new card). Needed to recompute when an answer is overruled |

This is the record feature 003 syncs and feature 005 computes metrics from.
Rows are updated in exactly one case: an overrule changes `verdict` and
`overruled`, in the same transaction that recomputes `card_state`.

### `session`: one row per local day

| Column | Type | Notes |
| --- | --- | --- |
| `local_day` | TEXT PK | |
| `card_ids` | TEXT | JSON array, fixed when the session is built |
| `created_at` | INTEGER | |
| `done_at` | INTEGER NULL | set when the last card is answered before the learner day turns (04:00 local) |

Progress is derived, not stored: the answered positions are the `review` rows
with this `local_day` whose `card_id` is in `card_ids`. So resuming means
finding the first card id with no review, and one write per answer is enough.

### `active_track` (a dev default until 002)

| Column | Type | Notes |
| --- | --- | --- |
| `track` | TEXT PK | skill slug |
| `goal` | TEXT | `learn` / `refresh` / `polish` |
| `position` | INTEGER | order used to alternate new cards between tracks |

## Rules

- **Eligibility** (FR-003, FR-013). A card is eligible if all of these hold:
  - its format is one of the 8 launch formats;
  - its status is `verified`;
  - its `intent` is absent or contains the goal for its track;
  - its level is at or above the goal's start level (Learn L1, Refresh L2,
    Polish L3), using the order L1 < L2 < L3 < L4 < BR.
- **New-card order** (FR-002). Within a track: level, then lesson ordinal, then
  question number. Across tracks: alternate in `active_track.position` order,
  skipping tracks that have run out.
- **Building a session** (FR-001). This happens once per `local_day`, the first
  time that day that the app has no `session` row:
  1. take due cards (`due <= end of local_day`), ordered by `due` ascending, up
     to 12, or up to 10 when 2 or more new cards are eligible (002 FR-011);
  2. fill the remaining slots with new cards;
  3. save the list.
- **Answering** is one transaction:
  1. insert the `review`;
  2. write `card_state` from `fsrs.next(card_before ?? createEmptyCard(now), now, rating)`;
  3. if this was the last card and the day hasn't rolled over, set
     `session.done_at`.
- **Overrule**: in one transaction, recompute from `card_before` with
  `Rating.Good`, then update `card_state` and the `review` row. Allowed once, and
  only on a typed fail.
- **Day rollover**: when `local_day` changes, yesterday's session stays as it
  was. If it was unfinished, `done_at` stays null.

## State transitions

```
Session:  none -> built (card_ids fixed) -> in progress -> done
                                                        -> abandoned (day rolled over)
Answer:   shown -> submitted -> verdict shown -> [overruled]
          (reveal cards: shown -> revealed -> self-graded pass|fail)
```
