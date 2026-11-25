# Show recent orders on the profile page: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/recent_orders.go`: the new handler and response types.
- `pr/repos.go`: the existing repositories (unchanged), included so you can see what each call runs.
- `pr/recent_orders_test.go`: in-memory repos and the author's test.

## Run

Then write `pr/review_test.go` and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/15-recent-orders-profile/...
```
