# Money Movement Ledger and Bank Matching: Go angle

Shared notes: [README.md](README.md)

## How to test the design here

- Go + Postgres prototype of the posting service (a scratch module: `go mod init scratch && go get github.com/jackc/pgx/v5`).
  - `TestUnbalancedTransactionRejected`: debits ≠ credits is rejected; nothing written.
  - `TestIdempotentPosting`: same key posted 10× concurrently creates 1 transaction; all callers get the same ID. Run with `-race`.
  - `TestWalletNeverNegative`: 100 concurrent spends of 10 against a balance of 500; exactly 50 succeed and the balance ends at 0.
  - `TestGlobalSumZero`: after 10 K random concurrent transfers, sum over all entries per currency = 0, and each cached balance = sum of its entries.
  - `TestHotAccountThroughput`: 100 goroutines charging, each crediting the fee account; compare single-row vs 16 sub-accounts (throughput and no lost updates).
  - `TestReversalNotUpdate`: correcting an entry leaves the original untouched and adds an offsetting entry.
  - `TestReconMatchesWithinWindow`: settlement file with a T+1 date matches; a missing record becomes a break.
  - `TestReplayedFileIgnored`: ingest the same settlement file twice; no new lines, no new breaks.

- Property test (`testing/quick` or a seeded random loop): random transfer sequences never create or destroy money.
