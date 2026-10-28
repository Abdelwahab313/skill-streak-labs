# Gateway Throttling Service

_Blueprint · distributed · mid · 7 parts · 60 min_

## Prompt as the interviewer says it
"All our public API traffic goes through a shared gateway. Some clients hammer us, by accident or on purpose, and they take down the services behind it. Design the rate limiter the gateway calls before it forwards each request."

## Facts the interviewer reveals only if asked
| If you ask about… | The interviewer says |
|---|---|
| Gateway fleet | 200 stateless gateway nodes across 3 regions. |
| Total traffic | 1.5M requests per second at peak, across all regions. |
| Who is limited | 50,000 API keys. Unauthenticated traffic is limited per client IP. |
| Limit tiers | Free: 100 requests/min. Pro: 6,000 requests/min. Enterprise: custom, up to 100,000 requests/s. |
| Limit dimensions | Per key, per endpoint class (read, write, search). |
| Bursts | Clients may burst to 2x their rate for up to 10 seconds. |
| Unauthenticated limit | 20 requests/s per IP. |
| Global or regional | Limits are global per key. A key's traffic can land in any region. |
| Accuracy | Up to 5% overshoot is acceptable. Rejecting a compliant client is a support ticket, so keep false rejects under 0.1%. |
| Latency budget | The limit check may add at most 2 ms at p99. |
| Config changes | A changed limit must take effect everywhere within 30 seconds. |
| Limiter outage | Business decision: fail open for keyed traffic and page someone. Per-IP abuse limits must keep working. |
| Response contract | 429 with `Retry-After` and `X-RateLimit-Limit/Remaining/Reset` headers. |
| Observability | Per-key rejection counts on a dashboard within 1 minute. |
| Cost | The limiter may cost at most 10% of the gateway's infrastructure spend. |

## The 7 parts
| Part | Minutes | What you must produce |
|---|---|---|
| 1. Requirements | 5 | Who is limited and on what dimensions, accuracy and latency targets, fail-open/fail-closed policy. |
| 2. Estimation | 5 | Counter operations per second, number of live counters, memory for counter state. |
| 3. API | 5 | The internal check call (inputs and outputs), the client-facing 429 contract, and the config API. |
| 4. Data model | 7 | Counter key layout, what's stored per key, expiry, and where limit config lives. |
| 5. High-level design | 13 | Gateway, limiter, counter store, and config distribution across 3 regions. |
| 6. Deep dive | 15 | The interviewer picks one: the algorithm and its edge cases, global limits across regions, or hot keys. |
| 7. Failures & wrap-up | 10 | Store outage, clock skew, partitions; how you would test and roll it out. |

## Curveballs
- One enterprise key sends 80,000 requests per second, spread evenly across all 3 regions. How accurate is your limit, and what does it cost?
- The counter store's primary fails over and the replica is a few seconds behind. What do clients see?
- Two gateway nodes' clocks differ by 2 seconds. Does anything break?
- A customer says they were throttled at 90 requests per minute on a 100/min plan. How do you investigate and explain it?
- A botnet sends 5M requests per second from 400,000 IPs. Does the limiter protect the backends, or does it become the bottleneck?
- Product wants monthly quotas for billing on top of per-minute limits. What changes?

## Scoring rubric
- **Mid:** Picks a known algorithm and explains it correctly, puts counters in a shared store, and returns a correct 429.
- **Senior:** Compares algorithms on the stated accuracy and burst facts, sizes the store, and keeps the 2 ms budget in view. Treats fail-open, clock skew, and cross-region behaviour as design inputs rather than footnotes.
- **Staff:** States the explicit accuracy/latency/cost trade-off for global limits and offers more than one operating point. Plans rollout (shadow mode, per-key overrides) and how to prove the limiter isn't the cause of an outage.

## Practice protocol
1. Set a 60-minute timer. Read only the prompt, and cover the facts table.
2. Say each question out loud before you uncover its row.
3. Draw on paper or in Excalidraw. Keep one diagram and evolve it.
4. Record yourself and check the clock at every part boundary.
5. Afterwards, grade yourself against the rubric, then read [README.md](README.md). Log gaps in `../../TRACKER.md`.
6. Optional: prototype the algorithm you chose in TypeScript (Node) and run the burst scenario from the facts table.
