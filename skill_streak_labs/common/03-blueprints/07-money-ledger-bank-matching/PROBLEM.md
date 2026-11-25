# Money Movement Ledger and Bank Matching

_Blueprint · payments · senior · 7 parts · 60 min_

## Prompt as the interviewer says it
"We're a payments platform. Money moves between customers, merchants, and us all day. Finance needs to know exactly where every cent is, and the books have to match what the payment processors and banks say. Design that system."

## Facts the interviewer reveals only if asked
| If you ask about… | The interviewer says |
|---|---|
| Business | Marketplace payments: customers pay, merchants get paid out, the platform keeps fees. Customers also hold wallets. |
| Volume | 20M payments per day. Each payment creates about 4 ledger entries (charge, fee, merchant credit, and so on). |
| Peak | Black Friday is 5x the average. |
| Accounts | 5M merchant accounts and 60M customer wallets. |
| Currencies | 30 currencies. Cross-currency payments use an FX rate from an external feed. |
| Balance reads | Payout and wallet-spend decisions read the available balance: p99 under 50 ms. |
| Balance rules | A wallet may never go negative. A payout may never exceed the merchant's available balance. |
| External records | 12 acquirers send daily settlement files (CSV), arriving T+1 to T+3. Banks send daily statements over SFTP. |
| Reconciliation SLA | Mismatches must be visible within 24 hours of a file arriving. |
| Month-end | Finance must close the books within 3 business days of month end. |
| Corrections | Nobody edits history. Finance fixes mistakes by posting adjustments, with approval. |
| Retention | 7 years, immutable, auditable. |
| Hot accounts | The platform's own fee account receives an entry for nearly every payment. |
| Existing state | Today, balances are a mutable column on the accounts table. Nobody can explain last month's discrepancies. |

## The 7 parts
| Part | Minutes | What you must produce |
|---|---|---|
| 1. Requirements | 5 | What the ledger guarantees, who reads it, reconciliation outputs, out of scope. |
| 2. Estimation | 5 | Entries per second (average and peak), storage over 7 years, reconciliation file volume per day. |
| 3. API | 5 | Posting a transaction, reading balances and history, posting adjustments, querying mismatches. |
| 4. Data model | 7 | Accounts, transactions, entries, balances; the invariants enforced at write time. |
| 5. High-level design | 13 | Posting path, balance reads, ingestion of external files, matching engine, mismatch workflow. |
| 6. Deep dive | 15 | The interviewer picks one: the posting invariants under concurrency, hot accounts, or the matching process. |
| 7. Failures & wrap-up | 10 | Partial failures between ledger and processor, replays, how auditors verify the system. |

## Curveballs
- A settlement file contains a charge we have no record of. What happens next, and who sees it?
- The FX rate feed was wrong for 2 hours. How do you find and fix the affected entries?
- The platform fee account gets 2,000 entries per second. Where does it hurt?
- An acquirer re-sends yesterday's settlement file. What prevents double counting?
- Month-end close starts while a backfill is still writing entries for last month. What do you do?
- A refund arrives after the merchant has already been paid out. Where does the money come from?

## Scoring rubric
- **Mid:** Uses an append-only entries table, computes balances, compares files to records.
- **Senior:** Makes double-entry invariants concrete and enforced at write time. Separates the posting path from balance reads and from reconciliation, and explains how each scales. Handles idempotent posting and file replays. Treats the 50 ms balance read and the no-negative rule as the hard concurrency problem.
- **Staff:** Designs for auditors and finance as users: provable completeness, time-based views ("balance as of"), the period-close process. Plans migration from the mutable-balance system without losing trust in the numbers.

## Practice protocol
1. Set a 60-minute timer. Read only the prompt, and cover the facts table.
2. Say each question out loud before you uncover its row.
3. Draw on paper or in Excalidraw. Keep one diagram and evolve it.
4. Record yourself and check the clock at every part boundary.
5. Afterwards, grade yourself against the rubric, then read [README.md](README.md). Log gaps in `../../TRACKER.md`.
6. Pair with `02-incident-drills/02-refund-retry-ledger-drift` for the code-level version of the same risks.
