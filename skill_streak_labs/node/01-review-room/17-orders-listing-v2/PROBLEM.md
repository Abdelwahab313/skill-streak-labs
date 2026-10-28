# Ship version two of the orders listing

_Review Room · api · 26 min · 7 issues_

## The PR

**Partner API: GET /v2/orders (#5120)**

> v1's response shape was painful to evolve: it serialises the DB row directly. Before we add new features for partners, we want to lock in a v2 contract. This adds `GET /v2/orders`, which mirrors v1's behaviour (same filtering and pagination) with cleaner field names and a proper DTO, so the DB schema no longer leaks. The test covers pagination across two pages and the amount conversion. We're announcing v2 to our 140 partners in the next newsletter, so I'd like a careful once-over: whatever ships here is what we support for years.

## System context

- **Consumers:** 140 partner integrations (ERP connectors, accounting tools, 3PLs). Many sync every 1–5 minutes by walking the list from page 1 until they get an empty page. Several are written in languages where JSON numbers parse as IEEE-754 doubles, and some are 15-year-old ERP systems that are hard to change once integrated.
- **Volume:** the largest partner account has 9 M orders and receives 30 new orders/s at peak. Checkout writes orders continuously, and bulk imports often insert many rows with the same `created_at`.
- **Currencies:** USD, EUR, JPY (zero-decimal) and KWD (three-decimal). `amount_cents` stores the amount in the currency's minor unit.
- **Servers:** Node 22 API pods run in three regions; the container `TZ` is left at each region's default. Postgres stores `created_at` as `timestamptz` (node-postgres returns `Date`). `orders` has an index on `(account_id, created_at)`.
- **Contracts:** partner agreements require an audit trail of data access. Rate limits (600 req/min per partner) are in the public docs.

## Files changed

- `pr/v2.ts`: the v2 DTO and the `listV2` handler (the existing `listV1` is included for reference).
- `pr/store.ts`: the existing store query, shared by v1 and v2.
- `pr/router.ts`: registers the v2 route.
- `pr/v2.test.ts`: the author's pagination test.

## Your task

Timebox: **26 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete failure scenario: which partner, which data and which sequence of calls, and what they get wrong.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix.

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/17-*/**/*.test.ts"
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- For a public API, separate what can be fixed after launch from what is frozen once partners integrate. Rank the frozen items higher.
- "Mirrors v1" is a claim; check it against `router.ts` and `listV1`.
- Sketch the v2 response you would approve.
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
