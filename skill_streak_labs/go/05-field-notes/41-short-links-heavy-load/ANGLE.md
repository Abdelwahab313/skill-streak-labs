# Short Links Under Heavy Load: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
```bash
docker run -d --name urllab -e POSTGRES_PASSWORD=pw -p 55435:5432 postgres:18
psql postgres://postgres:pw@localhost:55435/postgres -c \
  "CREATE TABLE id_ranges(name text PRIMARY KEY, next bigint NOT NULL); INSERT INTO id_ranges VALUES ('links', 1);"
```

Go, in a scratch module for the pgx part (the labs module is stdlib-only; `go get github.com/jackc/pgx/v5`):

```go
const alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"

// base62 encodes n in exactly width characters, left-padded with '0'.
func base62(n uint64, width int) string {
	b := make([]byte, width)
	for i := width - 1; i >= 0; i-- {
		b[i] = alphabet[n%62]
		n /= 62
	}
	return string(b)
}

func lease(ctx context.Context, db *pgxpool.Pool) (lo, hi int64, err error) {
	err = db.QueryRow(ctx, `UPDATE id_ranges SET next = next + 1000 WHERE name='links' RETURNING next`).Scan(&hi)
	return hi - 1000, hi, err
}
```

1. Start 3 goroutines ("nodes"), each leasing ranges and generating codes until 1M total; insert all codes into a `map[string]struct{}` behind a mutex → assert `len(map) == 1_000_000` (no duplicates). Expect about 1,002 leases for 1,000 needed blocks: nodes that lease a block and then stop waste a few ids, which is fine.
2. Zipf, stdlib only: `z := rand.NewZipf(rand.New(rand.NewSource(1)), 1.1, 1, 999_999)`; replay 5M lookups against an LRU of 10,000 entries (1% of keys) built from `container/list` plus a `map[uint64]*list.Element` (hit → `MoveToFront`; miss at capacity → remove `Back()`). Measured on go1.27.1, 2026-10-28: 60.4% at s=1.01, 75.6% at s=1.1, 98.9% at s=1.5. A cache holding 1% of keys serves most reads, and skew decides how many.
3. Permutation: implement a 4-round unbalanced Feistel over 41 bits (20+21) with an HMAC-SHA256 round function (each round adds the keyed hash of the other half modulo its width, so it is invertible); check it's a bijection on 100k ids (100,000 distinct outputs, all < 2^41) and that consecutive ids produce unrelated codes. Encode with `base62(x, 7)`: every output is exactly 7 characters.

## How to test your understanding here

2. Hands-on: in Go and Postgres, create `id_ranges(name, next bigint)`.
   - 3 goroutine "nodes" each lease 1000 IDs with `UPDATE ... SET next = next + 1000 RETURNING next`.
   - Generate 1M base62 codes and assert no duplicates.
   - Simulate Zipf-distributed lookups (`rand.NewZipf`) against an LRU sized to 1% of the keys (stdlib `container/list` + map). Measured 2026-10-28 on go1.27.1 with seed 1 and 5M lookups: 60.4% at s=1.01, 75.6% at s=1.1, 98.9% at s=1.5.
