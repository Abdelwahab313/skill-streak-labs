# Seat Sale Rush: Go angle

Shared notes: [README.md](README.md)

## How to test the design here

- Go + Postgres (local Docker) prototype of the hold path, built in a scratch module (`go mod init scratch && go get github.com/jackc/pgx/v5`).
  - `TestNoDoubleSellUnderContention`: 500 goroutines each try to hold the same 4 seats; exactly one hold succeeds, and the seats table shows 4 held rows with one hold_id. Run with `-race`.
  - `TestMultiSeatAllOrNothing`: user A holds seat 2; user B requests seats 1–3; B gets a 409 and seats 1 and 3 remain available.
  - `TestNoDeadlockOverlappingHolds`: random overlapping seat sets from 200 goroutines; zero deadlock errors (sorted `FOR UPDATE` locking).
  - `TestExpiredHoldReclaimable`: fake clock or `hold_until` in the past; a new hold succeeds; paying with the old hold returns 410.
  - `TestSoldSeatNeverReheld`: sell a seat, move its old `hold_until` into the past, try to hold it; zero rows updated.
  - `TestTicketLimit`: one user's concurrent holds totalling 8 seats; at most 6 succeed.
  - `TestGACounterNeverNegative`: 1000 concurrent buys of 1 against remaining=100; exactly 100 succeed.
