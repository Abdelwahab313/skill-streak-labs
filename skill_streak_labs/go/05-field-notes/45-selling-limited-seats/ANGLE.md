# Selling Limited Seats Safely: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
```bash
docker run -d --name booklab -e POSTGRES_PASSWORD=pw -p 55436:5432 postgres:18
psql postgres://postgres:pw@localhost:55436/postgres -c \
 "CREATE TABLE seats(seat_id int PRIMARY KEY, status text NOT NULL DEFAULT 'available', holder int, hold_until timestamptz);
  INSERT INTO seats(seat_id) SELECT generate_series(1,100);"
```

Go in a scratch module (the labs module is stdlib-only; `go get github.com/jackc/pgx/v5`), `pgxpool` with `MaxConns` 50, 500 goroutines, all for seat 42, released together via a closed channel:

Version A (racy):
```go
var status string
tx.QueryRow(ctx, `SELECT status FROM seats WHERE seat_id=42`).Scan(&status)
if status == "available" {
    tx.Exec(ctx, `UPDATE seats SET status='held', holder=$1 WHERE seat_id=42`, user)
    successes.Add(1)
}
```
Expected: `successes > 1` (often dozens) and the final holder is whichever committed last.

Version B (correct):
```go
tag, _ := pool.Exec(ctx, `UPDATE seats SET status='held', holder=$1, hold_until=now()+interval '10 minutes'
   WHERE seat_id=42 AND (status='available' OR (status='held' AND hold_until < now()))`, user)
if tag.RowsAffected() == 1 { successes.Add(1) }
```
Expected: `successes == 1` on every run (run 20 times).

Expiry: `UPDATE seats SET hold_until = now() - interval '1 second' WHERE seat_id=42;` then run Version B once with a new user → rowcount 1, holder changes.

Bonus: wrap Version A in `BEGIN ISOLATION LEVEL SERIALIZABLE` and retry on SQLSTATE `40001`: successes become exactly 1, with many serialization failures retried.

## How to test your understanding here

2. Hands-on: Postgres `seats` table and Go with 500 goroutines booking seat 42.
   - Version A, `SELECT status` then `UPDATE`: expect more than one "success".
   - Version B, conditional `UPDATE` plus rowcount check: expect exactly one.
   - Set `hold_until` in the past and check that another user can now hold the seat.
