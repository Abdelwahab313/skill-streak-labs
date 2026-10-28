# Debugging Under Interview Pressure

_Playbook_

## What it covers
How senior debugging rounds work, what interviewers listen for, and a repeatable four-step process for reaching a root cause under time pressure.

## Key takeaways
- The interviewer grades the path, not just the answer: a structured search that you narrate beats a lucky guess.
- Restate the symptom precisely before touching anything: who, what, since when, how often, and what "wrong" looks like in numbers.
- Check cheap things first: recent deploys and config changes, dependency status, traffic shape, time-based triggers (cron, DST, month end).
- Narrow with evidence. Each step should rule out a class of causes; say which class and why.
- Separate mitigation from root cause. Stop the bleeding (rollback, feature flag, rate limit), then find the cause.
- Finish with root cause, fix, the regression test, and what monitoring would have caught it earlier.

## Checklist

### The process (run it on every bug hunt, out loud)
- [ ] **1. Restate the symptom**: affected users or tenants, start time, frequency, error rate or latency numbers, and what correct behaviour is.
- [ ] **2. Cheap checks**: deploys, flags and config in the window; dependency dashboards; traffic and data volume changes; scheduled jobs; clock and time-zone edges.
- [ ] **3. Narrow with data**: form 2-3 hypotheses, pick the observation that splits them (a log query, a trace, a DB row, a metric breakdown by host or tenant), and eliminate.
- [ ] **4. Root cause, then fix**: one sentence of mechanism, the minimal fix, a failing test that becomes green, and a guard (alert, invariant check) to catch recurrence.
- [ ] **Wrap-up**: blast radius, data repair needed, and who to tell.

### Practise on the local Incident Drills folders
| # | Folder | Symptom class | Step that cracks it |
|---|---|---|---|
| 01 | [Order pagination duplicates](../../02-incident-drills/01-order-shows-up-twice/PROBLEM.md) | API correctness | Narrow: compare page boundaries row by row |
| 02 | [Refund Retries and the Drifting Ledger](../../02-incident-drills/02-refund-retry-ledger-drift/PROBLEM.md) | Money / idempotency | Narrow: diff ledger vs wallet for retried requests |
| 03 | [Click counter drops events](../../02-incident-drills/03-vanishing-clicks/PROBLEM.md) | Concurrency | Restate: undercount only under load |
| 04 | [Validation p99 under load](../../02-incident-drills/04-validator-slows-at-peak/PROBLEM.md) | Performance | Narrow: profile the hot path |
| 05 | [Daily summary on wrong day](../../02-incident-drills/05-digest-shows-wrong-day/PROBLEM.md) | Time zones | Cheap checks: time-zone and DST edges |
| 06 | [JWT accepts forged tokens](../../02-incident-drills/06-tokens-nobody-signed/PROBLEM.md) | Security | Narrow: craft tokens per header variant |
| 07 | [Worker pool leaks on shutdown](../../02-incident-drills/07-workers-outlive-the-pool/PROBLEM.md) | Lifecycle | Restate: correlates with each restart or reload |
| 08 | [Profile privilege escalation](../../02-incident-drills/08-self-promotion-to-admin/PROBLEM.md) | Security / mass assignment | Narrow: which body fields reach the update |
| 09 | [Orphan spans in background tasks](../../02-incident-drills/09-spans-without-a-parent/PROBLEM.md) | Observability | Narrow: where context crosses an async boundary |
| 10 | [Idempotency cross-tenant leak](../../02-incident-drills/10-someone-elses-receipt/PROBLEM.md) | Security / payments | Narrow: what the cache key contains |

### Common debugging interview prompts to rehearse
- [ ] "p99 tripled overnight with no deploy." (see [questions guide](../02-senior-backend-question-bank/README.md))
- [ ] "Some users see stale data after an update."
- [ ] "The queue backlog keeps growing but consumers look healthy."
- [ ] "Memory grows until the pod is OOM-killed every few hours."
