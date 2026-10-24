# Contributing

Thanks for your interest in SkillStreak. This repository is built spec-first:
before product code changes, the relevant `specs/` files are agreed. Small bug
fixes, copy tweaks and documentation can go straight to a pull request.

## Ways to contribute

- **Bug reports and feature ideas** — open an issue using the templates.
- **Content (questions, tracks)** — read `content/AUTHORING.md` and
  `content/TRACKS.md`; content is changed only through `scripts/bank.py`.
- **Code** — Go API (`api/`), shared TypeScript (`packages/`), clients
  (`apps/`).

## Development

Requires: Go 1.27, Node 22 with pnpm, Docker (the API tests spin up Postgres 17
via testcontainers).

```sh
make build      # build the API
make vet        # go vet
make test       # Go + JS tests
make lint       # golangci-lint
make fmt        # gofmt + goimports
make sqlc       # regenerate api/db/sqlc from queries (needs sqlc)
make watch      # live-reload the API (needs air)
make db-up      # dev Postgres container ss-pg (make db-down, db-backup)
```

Copy `api/.env.example` to `api/.env` for local configuration.

The Go binary is `api`. Common commands:

```sh
api serve        # run the HTTP server
api migrate      # apply migrations
```

Run a single Go test:

```sh
cd api && go test -run TestSync ./...
```

### Database code

`api/db/queries/*.sql` is the source; `api/db/sqlc/*.go` is generated and
committed. After editing queries, run `make sqlc` and commit the result. Never
edit `api/db/sqlc/*` by hand.

## Pull requests

- Keep the diff focused; one concern per PR.
- Make sure `make vet lint test` passes.
- Reference the `spec`/`task` you are implementing when there is one.
- Match the surrounding code style; Go code is `gofmt`/`goimports` clean.

## Commit messages

Short imperative subject; explain *why* in the body when it is not obvious.

## Code of conduct

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
