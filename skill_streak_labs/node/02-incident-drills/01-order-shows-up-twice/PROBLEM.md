# The Order That Shows Up Twice

_Incident Drill · api · 12 min_

## Incident report

- **Ticket:** SUP-2291, opened by the mobile team on Monday 09:40.
- **Reported by:** three customers via in-app chat, then reproduced by QA.
- **Impact:** the order-history screen shows some orders twice while scrolling. One customer thought they had been charged twice and opened a dispute.
- **Frequency:** every customer with more than one page of orders. Customers with fewer orders than the page size never see it.

## Evidence

QA walked the history of customer `cus_8812` (47 orders) with the app's default page size of 20:

```
GET /orders?page=1&page_size=20   200   next_page=2
  items: ord_0473, ord_0472, ord_0470, ... , ord_0452, ord_0451

GET /orders?page=2&page_size=20   200   next_page=3
  items: ord_0451, ord_0449, ord_0448, ... , ord_0430, ord_0429

GET /orders?page=3&page_size=20   200   (no next_page)
  items: ord_0429, ord_0428, ... , ord_0402
```

```
mobile-client  WARN  OrderHistoryList: duplicate key "ord_0451" in FlatList data
mobile-client  WARN  OrderHistoryList: duplicate key "ord_0429" in FlatList data
```

The DB has 47 rows for `cus_8812` and every `id` is unique. Nobody wrote to the table during the QA run.

## System context

- `GET /orders` is page-number based: `page` (1-based) and `page_size` (default 20, max 100).
- The client keeps requesting `next_page` until the response omits it.
- `Store.list` mirrors the production SQL: `ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`.
- Code: [`app/orders.ts`](app/orders.ts). Existing tests: [`app/app.test.ts`](app/app.test.ts) (all green).

## Your task (12 min)

1. Find the root cause from the evidence and the code.
2. Write a failing test first that reproduces what QA saw.
3. Fix it and keep the existing tests green.
4. Explain in two sentences why the existing tests missed it.

## How to run

From `skill_streak_labs/node/`:

```
node --test "02-incident-drills/01-*/**/*.test.ts"
npm run typecheck
```
