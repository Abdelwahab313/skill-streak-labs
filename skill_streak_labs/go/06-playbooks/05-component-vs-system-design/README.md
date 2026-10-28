# Component Design vs System Design Rounds

_Playbook_

## What it covers
The difference between high-level system design and low-level design rounds, why candidates mix them up, how LLD rounds usually escalate stage by stage, and how to practise each.

## Key takeaways
- HLD is about components, data flow, scale and trade-offs across machines. The output is a diagram plus numbers and a deep dive.
- LLD is about a single component's code: types, interfaces, state, invariants, and correctness under concurrency. The output is working code and tests.
- Candidates lose LLD rounds by drawing boxes instead of writing code, and lose HLD rounds by diving into class hierarchies too early.
- LLD rounds escalate: a basic version, then a new constraint that breaks the naive design (atomicity, concurrency, expiry, idempotency). Design so each stage is a small change, not a rewrite.
- In both, state invariants explicitly ("available + reserved = stock") and show how you'd test them.

## Checklist

### Comparison
| | HLD (system design) | LLD (build it) |
|---|---|---|
| Unit | Whole system | One component or service |
| Output | Diagram, API, data model, estimates | Code, types, tests |
| Key skill | Trade-offs at scale | Correctness, invariants, concurrency |
| Typical failure | No numbers, no deep dive | Untestable design, races, rewrites per stage |
| Time | ~60 min, 7 parts | ~90-110 min, 4 stages |
| Senior signal | Failure modes and what you'd change at 10x | Each stage is a small diff; invariants tested |

### HLD practice (Blueprints)
- [ ] [URL shortener](../../03-blueprints/01-short-links-service/PROBLEM.md)
- [ ] [Rate limiter](../../03-blueprints/02-gateway-throttling/PROBLEM.md)
- [ ] [Notification delivery system](../../03-blueprints/03-multi-channel-messaging/PROBLEM.md)
- [ ] [Ticket booking system](../../03-blueprints/04-seat-sale-rush/PROBLEM.md)
- [ ] [Ride-hailing dispatch](../../03-blueprints/05-city-rides-matchmaker/PROBLEM.md)
- [ ] [Multi-tenant SaaS platform](../../03-blueprints/06-one-platform-many-tenants/PROBLEM.md)
- [ ] [Payments ledger and reconciliation](../../03-blueprints/07-money-ledger-bank-matching/PROBLEM.md)
- [ ] [Application performance monitoring](../../03-blueprints/08-telemetry-platform/PROBLEM.md)

### LLD practice (Workbench)
- [ ] [Thread-safe wallet](../../04-workbench/01-concurrent-wallet/PROBLEM.md)
- [ ] [Notification delivery service](../../04-workbench/02-device-notification-fanout/PROBLEM.md)
- [ ] [Inventory reservation service](../../04-workbench/03-stock-holds-and-releases/PROBLEM.md)
- [ ] [Durable background job queue](../../04-workbench/04-crash-safe-job-queue/PROBLEM.md)
- [ ] [Idempotent payment processor](../../04-workbench/05-charge-once-processor/PROBLEM.md)

### Pairs to do back to back (same domain, both levels)
- [ ] Notifications: [HLD](../../03-blueprints/03-multi-channel-messaging/PROBLEM.md) then [LLD](../../04-workbench/02-device-notification-fanout/PROBLEM.md)
- [ ] Booking: [HLD](../../03-blueprints/04-seat-sale-rush/PROBLEM.md) then [LLD](../../04-workbench/03-stock-holds-and-releases/PROBLEM.md)
- [ ] Payments: [HLD](../../03-blueprints/07-money-ledger-bank-matching/PROBLEM.md) then [LLD](../../04-workbench/05-charge-once-processor/PROBLEM.md)
