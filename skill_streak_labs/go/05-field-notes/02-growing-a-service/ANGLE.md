# Growing a Service: Up, Then Out: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab

```bash
docker run -d --name pg -e POSTGRES_PASSWORD=x -p 5433:5432 postgres:18
psql "postgres://postgres:x@localhost:5433/postgres" -c \
 "CREATE TABLE counters(id int primary key, n bigint); INSERT INTO counters SELECT g,0 FROM generate_series(1,16) g;"
```

Run the Go code in a scratch module, since the labs module is stdlib only: `mkdir /tmp/hotrow && cd /tmp/hotrow && go mod init scratch && go get github.com/jackc/pgx/v5`.

```go
// main.go — go build -o counter . ; then load with hey
package main

import (
	"context"
	"math/rand/v2"
	"net/http"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
)

func main() {
	// pgxpool defaults to max(4, NumCPU) connections; 50 keeps the pool from becoming the bottleneck.
	pool, _ := pgxpool.New(context.Background(), "postgres://postgres:x@localhost:5433/postgres?pool_max_conns=50")
	sharded := os.Getenv("SHARDED") == "1"
	http.HandleFunc("/inc", func(w http.ResponseWriter, r *http.Request) {
		id := 1
		if sharded {
			id = 1 + rand.IntN(16)
		}
		if _, err := pool.Exec(r.Context(), "UPDATE counters SET n=n+1 WHERE id=$1", id); err != nil {
			http.Error(w, err.Error(), 500)
		}
	})
	http.ListenAndServe(":8080", nil)
}
```

```bash
go build -o counter .
./counter & pid=$!; sleep 1                        # single hot row
hey -z 20s -c 10  http://localhost:8080/inc
hey -z 20s -c 100 http://localhost:8080/inc        # p99 jumps, RPS flat
kill $pid; sleep 1                                 # free :8080 before restarting
SHARDED=1 ./counter & pid=$!; sleep 1
hey -z 20s -c 100 http://localhost:8080/inc        # RPS rises
kill $pid
```

Expected: with one row, requests/sec barely changes from c=10 to c=100 while p99 grows several-fold (row lock queue). With 16 rows, requests/sec rises noticeably. Check `SELECT wait_event_type, count(*) FROM pg_stat_activity GROUP BY 1;` during the single-row run: many sessions wait on `Lock`.

## How to test your understanding here

2. Hands-on: tiny Go HTTP server that does `UPDATE counters SET n=n+1 WHERE id=1` on docker Postgres. Load with `hey -c 10` then `-c 100`. Expected: throughput plateaus and p99 explodes as concurrency rises (row lock serialisation). Then shard the counter into 16 rows (random pick, sum on read) and re-run: throughput climbs.
