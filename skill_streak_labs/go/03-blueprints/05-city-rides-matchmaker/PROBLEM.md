# City Rides Matchmaker

_Blueprint · distributed · senior · 7 parts · 60 min_

## Prompt as the interviewer says it
"Riders open the app and request a ride. Nearby drivers should get the request, one accepts, and the rider sees the car coming. When demand is higher than supply, prices go up. Design the backend for that."

## Facts the interviewer reveals only if asked
| If you ask about… | The interviewer says |
|---|---|
| Footprint | 300 cities worldwide. |
| Online drivers | 1.5M online at global peak. The largest city has 60,000 online at its peak. |
| Ride requests | The largest city peaks at 40,000 requests per hour. |
| Location updates | Driver apps send their location every 4 seconds. |
| Rider location | Sent with the request and every 10 seconds while waiting. |
| Matching latency | The rider sees an assigned driver within 10 seconds at p95. |
| Driver offer | A driver gets 15 seconds to accept; on decline or timeout, the request moves on. |
| Assignment rule | A driver must never be assigned two rides at the same time. |
| ETA service | Exists already: about 20 ms per call, can batch 100 origin/destination pairs. |
| Surge pricing | A multiplier per small area, recalculated every 60 seconds. The price shown to the rider is honoured for 2 minutes. |
| Networks | Driver phones are often on flaky mobile networks. |
| Location history | Kept 30 days for disputes and safety investigations. |
| Ride types | Single rides only in v1. Pooled rides are on the roadmap. |
| Regulation | Some cities may cap surge multipliers by law. |

## The 7 parts
| Part | Minutes | What you must produce |
|---|---|---|
| 1. Requirements | 5 | Request-to-pickup flow, matching and pricing requirements, invariants, out of scope. |
| 2. Estimation | 5 | Location updates per second (global and largest city), matching decisions per second, memory for live driver state. |
| 3. API | 5 | Driver location stream, ride request, offer/accept, rider status updates; how the app receives pushes. |
| 4. Data model | 7 | Live driver state, ride state machine, offers, surge areas, location history. |
| 5. High-level design | 13 | Location ingestion, nearby-driver lookup, matching, offers, pricing, ride lifecycle; how work splits by city. |
| 6. Deep dive | 15 | The interviewer picks one: nearby search on moving points, the matching strategy, or surge computation. |
| 7. Failures & wrap-up | 10 | Node loss with live offers, GPS errors, offline drivers; what you monitor per city. |

## Curveballs
- A stadium concert ends: 30,000 requests in 5 minutes inside one square kilometre. What breaks first?
- The node running matching for a city crashes while 2,000 offers are out. What happens to those riders and drivers?
- A driver's GPS jumps 3 km and back. How does that affect matching?
- A driver goes offline in a tunnel and accepts an offer 40 seconds later. Is the accept honoured?
- A city caps surge at 2x starting tomorrow. What changes in your system?
- How would pooled rides change your data model and matching?

## Scoring rubric
- **Mid:** Stores driver locations, finds nearby drivers, sends offers, tracks the ride.
- **Senior:** Sizes location ingestion from the facts and keeps live state out of the main database. Justifies the spatial indexing choice and the matching strategy (greedy vs batched) with latency in mind. Enforces one-ride-per-driver at a specific point and handles offer timeouts and stale accepts.
- **Staff:** Partitions the system by city as a deliberate failure and scaling boundary, and covers cross-boundary cases. Talks about marketplace health (supply, wait times, acceptance rate) as the product metric and how to experiment on matching and pricing safely.

## Practice protocol
1. Set a 60-minute timer. Read only the prompt, and cover the facts table.
2. Say each question out loud before you uncover its row.
3. Draw on paper or in Excalidraw. Keep one diagram and evolve it.
4. Record yourself and check the clock at every part boundary.
5. Afterwards, grade yourself against the rubric, then read [README.md](README.md). Log gaps in `../../TRACKER.md`.
6. Read `05-field-notes/21-nearby-search` after the attempt, not before.
