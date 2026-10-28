# Show recent orders on the profile page

_Review Room · performance · 24 min · 3 issues_

## The PR

**Profile: recent orders card (#4102)**

> Design wants a "Recent orders" card on the profile page showing the user's last 10 orders, each with its line items (product name, thumbnail, quantity). I added `GET /me/recent-orders` and wired it to the existing order, line-item and product repositories, so there's no new SQL to maintain. Sorting is newest-first and capped at 10. The test seeds 12 orders and checks we get the newest 10 with their items. Locally it returns in ~15 ms.

## System context

- **Traffic:** the profile page gets 900 views/s at peak, and the card loads on every view. Web and mobile both call it.
- **Runtime:** Node 22, 12 pods, one process each; each process has a `pg.Pool` with `max: 10`.
- **Data:** 60 M orders and 210 M line items, about 5 items per order on average. A typical user has 20 orders, but 2% of accounts are resellers with 5k–40k orders. The catalog has 1.2 M products.
- **Postgres:** primary plus 2 read replicas, `max_connections` 400, with pgbouncer in front. The `orders` table has an index on `(user_id)`; `line_items` has one on `(order_id)`.
- **Latency budget:** the profile page's p99 budget is 300 ms in total; this card gets 60 ms. The DB round-trip from the app pods is about 0.8 ms.
- **Network:** 40% of mobile traffic is on 3G-class connections.

## Files changed

- `pr/recent-orders.ts`: the new handler and response types.
- `pr/repos.ts`: the existing repositories (unchanged), included so you can see what each call runs.
- `pr/recent-orders.test.ts`: in-memory repos and the author's test.

## Your task

Timebox: **24 minutes**. Leave review comments on the PR. For each one, give:

1. Severity (`blocker` / `major` / `minor` / `nit`).
2. The concrete failure scenario, with numbers: queries per request, rows read, bytes on the wire, and what happens at 900 views/s or for a reseller account.
3. A test (name + setup + assertion) that fails on this code and would pass after your fix. A query-counting fake repo is fine.

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/15-*/**/*.test.ts"
```

Confirm your tests fail on the code as submitted.

## Rules of the round

- "Locally it returns in ~15 ms" is a claim. Say why local numbers don't transfer.
- Work out the cost per request before and after your proposed fix.
- Propose the replacement SQL and the index, not just "optimise it".
- Answers and notes are in [README.md](README.md). Open it only after you've written your review.
