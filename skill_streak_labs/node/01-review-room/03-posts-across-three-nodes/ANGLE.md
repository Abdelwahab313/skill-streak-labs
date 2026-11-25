# Spread posts across three database nodes: Node.js angle

Shared brief: [PROBLEM.md](PROBLEM.md)

## Files changed

- `pr/router.ts`: hash an author id to a node.
- `pr/repo.ts`: `Repo` with `create`, `byAuthor`, `get` (permalinks), and `recent` (global feed).
- `pr/memnode.ts`: in-memory node used in tests.
- `pr/repo.test.ts`: author tests.

## Run

Run `node --test "01-review-room/03-*/**/*.test.ts"` from `skill_streak_labs/node/`.

## Stack context

The shared brief says this in neutral terms; here is the wording for this stack.

- **Deploy**: 20 stateless Node.js API pods (one process each); rolling deploys; pods restart several times a day.
