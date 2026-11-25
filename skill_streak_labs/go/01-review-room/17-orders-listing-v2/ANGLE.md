# Ship version two of the orders listing: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/v2.go`: the v2 DTO and the `ListV2` handler (the existing `ListV1` is included for reference).
- `pr/store.go`: the existing store query, shared by v1 and v2.
- `pr/router.go`: registers the v2 route.
- `pr/v2_test.go`: the author's pagination test.

## Run

Then write `pr/review_test.go` and run, from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/17-orders-listing-v2/...
```

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- "Mirrors v1" is a claim; check it against `router.go` and `ListV1`.
