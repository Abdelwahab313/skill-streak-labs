# Spread posts across three database nodes: Go angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/router.go`: hash an author id to a node.
- `pr/repo.go`: `Repo` with Create, ByAuthor, Get (permalinks), and Recent (global feed).
- `pr/memnode.go`: in-memory node used in tests.
- `pr/repo_test.go`: author tests.

## Run

Run `go test ./01-review-room/03-posts-across-three-nodes/...` from `skill_streak_labs/go/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

