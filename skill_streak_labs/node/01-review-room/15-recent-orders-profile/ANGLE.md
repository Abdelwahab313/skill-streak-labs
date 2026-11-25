# Show recent orders on the profile page: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/recent-orders.ts`: the new handler and response types.
- `pr/repos.ts`: the existing repositories (unchanged), included so you can see what each call runs.
- `pr/recent-orders.test.ts`: in-memory repos and the author's test.

## Run

Then write `pr/review.test.ts` and run from `skill_streak_labs/node/`:

```
node --test "01-review-room/15-*/**/*.test.ts"
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **Runtime:** Node 22, 12 pods, one process each; each process has a `pg.Pool` with `max: 10`.
