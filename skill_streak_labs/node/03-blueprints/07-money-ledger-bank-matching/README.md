# Money Movement Ledger and Bank Matching

Practice brief: [PROBLEM.md](PROBLEM.md)

_Blueprint · payments · senior · 7 parts · 60 min_

## Prompt
Money-recording backbone of a payments platform: how every movement of money is recorded, how balances are derived, and how the books are checked against the payment processor and the bank.

## Requirements to pin down
Functional
- Record charges, fees, merchant credits, refunds, payouts, chargebacks, wallet top-ups and spends, and FX conversions across 30 currencies.
- Read the available balance for payout and wallet-spend decisions (p99 under 50 ms), plus balance history and "balance as of" any time.
- Ingest daily settlement files from 12 acquirers (CSV, arriving T+1 to T+3) and bank statements (SFTP); match them against the ledger and surface mismatches within 24 hours of a file arriving.
- Corrections only as approved adjustment postings; nobody edits history.
- Month-end close within 3 business days.

Non-functional
- Double-entry: every transaction's debits equal its credits, per currency, enforced at write time.
- A wallet never goes negative; a payout never exceeds the merchant's available balance.
- Idempotent posting: exactly one effect per business event, and replayed files never double count.
- Immutable, auditable, retained 7 years.
- Money in integer minor units plus currency; never floats.

Questions to ask (each has an answer in the facts table)
- Volume, entries per payment, and the peak?
- Number of accounts, currencies, and how FX is sourced?
- Which balance rules are hard limits?
- Which external records arrive, how, and when? What is the reconciliation SLA?
- How are mistakes corrected today, and what is the current state of balances?

## Back-of-envelope numbers
- Entries: 20M payments/day × 4 = 80M entries/day ≈ 930/s average; Black Friday at 5× ≈ 4,600/s.
- Storage: ~200 B per entry ≈ 16 GB/day, about 41 TB over 7 years before indexes and replicas. Partition entries by month and move closed years to cheaper immutable storage.
- Accounts: 5M merchants + 60M wallets = 65M accounts; a balances table at ~100 B per row is about 6.5 GB, which fits in memory.
- Hot account: the platform fee account gets an entry for nearly every payment, about 230/s average and 1,200/s on Black Friday (the curveball says 2,000/s). A single balance row updated in every posting transaction serialises on its row lock, so the fee account must not be updated synchronously as one row.
- Reconciliation input: about 20M settlement lines/day across 12 acquirers; at ~200 B per line, about 4 GB of CSV a day, plus bank statements.

## API + data model sketch
```
POST /v1/transactions {idempotency_key, type, effective_date, entries:[{account_id, direction, amount_minor, currency}], external_ref, fx_rate_id?}
     -> 201 {transaction_id} | 200 (same key, original result) | 409 rule violated (negative wallet, payout over available)
GET  /v1/accounts/{id}/balance?as_of=          -> {ledger_balance, available_balance, currency}
POST /v1/adjustments {...transaction, reason, requested_by}   -> pending approval; posted when a second person approves
GET  /v1/recon/breaks?source=&status=&age=
```
```
accounts(id, type, currency, normal_balance, allow_negative bool)
transactions(id, idempotency_key UNIQUE, type, effective_date, external_ref, fx_rate_id, created_at)
entries(id, transaction_id, account_id, direction, amount_minor, currency, created_at)   -- append-only
balances(account_id, ledger_minor, available_minor, version, last_entry_id)              -- derived, updated at post time
holds(id, account_id, amount_minor, reason, expires_at, released_at)                    -- reduce available, not ledger
fx_rates(id, pair, rate, source, valid_from, valid_to)
settlement_files(id, acquirer, file_date, sequence, sha256, UNIQUE(acquirer, file_date, sequence), status)
settlement_lines(file_id, external_ref, type, amount_minor, currency, UNIQUE(acquirer, external_ref, type))
recon_breaks(id, source, external_ref, kind: missing_internal|missing_external|amount_mismatch, expected, actual, status, opened_at)
periods(month, status: open|closing|closed)
```
- Ledger balance = sum of posted entries. Available balance = ledger minus active holds and reserves (payouts in flight, unsettled funds, risk reserves). Payout and wallet-spend decisions read available.

## High-level design
- Posting service, in one database transaction: check debits = credits per currency, insert the transaction (idempotency key unique, so a retry returns the original), insert the entries, and update the balances of non-hot accounts with a conditional update:
  `UPDATE balances SET available_minor = available_minor - $amt, ledger_minor = ledger_minor - $amt, version = version + 1 WHERE account_id = $acct AND (available_minor >= $amt OR allow_negative)`.
  Zero rows means the wallet would go negative (or the payout exceeds available), and the whole transaction rolls back. A per-row lock on a wallet is fine, because wallets aren't hot.
- Balance reads come from the `balances` row, not from summing entries, which keeps them well under 50 ms; "balance as of" uses periodic snapshots plus the entries since.
- Hot accounts (the fee account) are split into N sub-accounts chosen at random per posting, or credited by a batch job every second from the entries; their balance is the sum. Nothing reads the fee account's balance on the payment path, and it is never at risk of going negative.
- FX: each cross-currency payment posts entries in both currencies through FX conversion accounts and records `fx_rate_id`. A wrong feed for 2 hours is found by querying transactions whose rate falls in that window, then corrected with approved adjustments.
- Reconciliation pipeline: file arrives → dedupe by `(acquirer, file_date, sequence)` and SHA-256 (a re-sent file is a no-op) → parse and normalise lines (unique on `(acquirer, external_ref, type)`) → match against transactions on external_ref, amount and a date window that allows T+1 to T+3 → write breaks with an owner and an age. Breaks become visible within 24 hours of arrival.
- Period close: entries carry an `effective_date`. When a month moves to `closing`, new postings with an effective date in that month go to the next open period as prior-period adjustments with a reference, so a backfill can't change closed numbers. Close produces a trial balance (sum per currency = 0) and a reconciliation report.
- Outbox for downstream consumers (reporting, notifications, risk).
- Invariant jobs: sum of all entries per currency = 0; every cached balance = sum of its entries; every settlement line is matched or has a break.
- Migration from the mutable-balance column: post an opening-balance entry per account against a migration suspense account, run the new ledger in shadow alongside the old system and compare balances daily, explain every difference, then cut over account type by account type.

## Hard parts / where it breaks
- A mutable balance column without entries drifts and nobody can explain it (the current state).
- Retried posting double-records without idempotency.
- Partial failure between ledger and processor: the processor charged but our posting failed, or the reverse. Post a `pending` transaction before calling out, resolve it from the processor's response or a status query, and let reconciliation catch what is left.
- A settlement line with no matching record (`missing_internal`): investigate the processor's charge, post the missing transaction with approval, or dispute it.
- Timing differences: a T+3 settlement looks like a break on day 1; the date window and break ageing prevent false alarms.
- Refund after the merchant was paid out: the merchant's balance goes negative (merchant accounts allow it, wallets don't), recovered from future payouts or a reserve; the platform fronts the money in the meantime.
- Fee splits with remainder pennies: allocate remainders deterministically (largest remainder) so every transaction still balances.
- Late corrections: never update; post reversing entries.

## How to test the design here
- Node note: JavaScript in one process runs on one thread, so "concurrent" tests interleave only at `await` points. Put a random `await setTimeout(Math.random() * 3)` between every read and write to surface races (import it from `node:timers/promises`; the global `setTimeout` needs a callback and can't be awaited), fire callers with `Promise.all`, and use `worker_threads` or several processes against the shared store (Redis/Postgres) for real parallelism. Run with `node --test`; the `TestXxx` names below are labels, written as `test('wallet never goes negative', ...)` titles in `node:test`.
- Node (`pg`) + Postgres prototype of the posting service.
  - `TestUnbalancedTransactionRejected`: debits ≠ credits is rejected; nothing written.
  - `TestIdempotentPosting`: same key posted 10× concurrently creates 1 transaction; all callers get the same ID (fire with `Promise.all`; pool size ≥ 10 so they reach Postgres together).
  - `TestWalletNeverNegative`: 100 concurrent spends of 10 against a balance of 500; exactly 50 succeed and the balance ends at 0.
  - `TestGlobalSumZero`: after 10 K random concurrent transfers, sum over all entries per currency = 0, and each cached balance = sum of its entries.
  - `TestHotAccountThroughput`: 100 concurrent callers charging (pool `max: 90`: Postgres defaults to `max_connections = 100` with 3 reserved for superusers, so a 100-connection pool fails with "too many clients"; or raise `max_connections`), each crediting the fee account; compare single-row vs 16 sub-accounts (throughput and no lost updates).
  - `TestReversalNotUpdate`: correcting an entry leaves the original untouched and adds an offsetting entry.
  - `TestReconMatchesWithinWindow`: settlement file with a T+1 date matches; a missing record becomes a break.
  - `TestReplayedFileIgnored`: ingest the same settlement file twice; no new lines, no new breaks.
- Property test (`fast-check` or a seeded random loop in `node:test`): random transfer sequences never create or destroy money.

## Interview follow-ups
- Why double-entry? Every movement has a source and a destination, so errors surface as an imbalance.
- Balance computed or stored? Stored for reads, verifiable from entries; snapshots plus deltas for history.
- How do you handle a processor timeout? Keep the transaction pending, query the processor by idempotency key, and let reconciliation settle it.
- Multi-currency? Separate entries per currency, FX through explicit conversion accounts, rates recorded on the transaction.
- How do auditors trust it? Immutable entries, a trial balance that sums to zero, reproducible "balance as of" queries, and every adjustment linked to its approval.
