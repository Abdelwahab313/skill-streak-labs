# Ship version two of the orders listing: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/v2.ts`: the v2 DTO and the `listV2` handler (the existing `listV1` is included for reference).
- `pr/store.ts`: the existing store query, shared by v1 and v2.
- `pr/router.ts`: registers the v2 route.
- `pr/v2.test.ts`: the author's pagination test.

## Run

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/17-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **Servers:** Node 22 API pods run in three regions; the container `TZ` is left at each region's default. Postgres stores `created_at` as `timestamptz` (node-postgres returns `Date`). `orders` has an index on `(account_id, created_at)`.
- "Mirrors v1" is a claim; check it against `router.ts` and `listV1`.
