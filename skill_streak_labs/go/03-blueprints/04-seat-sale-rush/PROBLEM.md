# Seat Sale Rush

_Blueprint · distributed · mid · 7 parts · 60 min_

## Prompt as the interviewer says it
"We sell tickets for concerts and sports. Most days it's quiet, but when a big artist goes on sale, a huge crowd tries to buy the same seats at the same moment. Design the booking backend."

## Facts the interviewer reveals only if asked
| If you ask about… | The interviewer says |
|---|---|
| Catalogue | About 5,000 events listed per day, worldwide. |
| Biggest on-sale | A 50,000-seat stadium; 2M users arrive in the first 10 minutes. |
| Seating | Reserved seats with a seat map. Some events also have general-admission sections sold by count. |
| Ticket limit | At most 6 tickets per user per event. |
| Hold time | After choosing seats, the user has 8 minutes to pay. |
| Payment | External payment provider: p99 of 3 seconds, about 2% declines, occasional timeouts with unknown outcome. |
| Overselling | Zero tolerance. Selling the same seat twice is a legal and PR incident. |
| Double charging | Zero tolerance. |
| Seat map freshness | Seat availability may be up to 2 seconds stale. |
| Hold latency | Selecting seats should answer in under 500 ms at p99. |
| Fairness | Leadership wants a fair chance for humans; scalper bots are a known problem. |
| Regions | Global platform. Each event's inventory belongs to one region. |
| Out of scope for v1 | Resale, refunds, dynamic pricing. |
| Organiser changes | Organisers can release extra seats during a sale. |

## The 7 parts
| Part | Minutes | What you must produce |
|---|---|---|
| 1. Requirements | 5 | Booking flow from seat map to confirmation; the invariants (no oversell, no double charge); out of scope. |
| 2. Estimation | 5 | Seat map reads/s and hold attempts/s during the 10-minute rush; size of the inventory per event. |
| 3. API | 5 | Seat map, hold, pay/confirm, and release endpoints, with idempotency. |
| 4. Data model | 7 | Event, seat/section inventory, hold, order, payment; state transitions for a seat. |
| 5. High-level design | 13 | Admission/queue, inventory service, holds, payment integration, confirmation. |
| 6. Deep dive | 15 | The interviewer picks one: concurrent holds on one seat, hold expiry vs payment, or the on-sale rush. |
| 7. Failures & wrap-up | 10 | Payment timeouts, node loss mid-sale, bots; how you'd load-test an on-sale before it happens. |

## Curveballs
- The payment provider goes down five minutes into the biggest on-sale of the year. What do users see, and what happens to their holds?
- A hold expires at 8:00 and the payment succeeds at 8:01. Who owns the seat?
- The inventory database fails over in the middle of the on-sale. Can any seat be sold twice?
- The organiser releases 5,000 extra seats mid-sale. How do they become visible and bookable?
- Bots open 100,000 sessions in the first second. What changes?
- A user double-taps "Pay" on a slow network. What prevents two charges?

## Scoring rubric
- **Mid:** Locks or conditionally updates the seat, expires holds, takes payment.
- **Senior:** States the seat state machine and the exact atomic step that prevents oversell. Treats a payment timeout as "outcome unknown", not "failed". Protects the inventory store from the crowd instead of just scaling it.
- **Staff:** Designs the on-sale as an operated event: admission control, capacity rehearsal, kill switches, and a reconciliation pass that proves no oversell after the sale. Weighs fairness against throughput openly.

## Practice protocol
1. Set a 60-minute timer. Read only the prompt, and cover the facts table.
2. Say each question out loud before you uncover its row.
3. Draw on paper or in Excalidraw. Keep one diagram and evolve it.
4. Record yourself and check the clock at every part boundary.
5. Afterwards, grade yourself against the rubric, then read [README.md](README.md). Log gaps in `../../TRACKER.md`.
6. Pair with `04-workbench/03-stock-holds-and-releases` to code the hold logic.
