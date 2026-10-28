# Failing Gracefully: Breakers, Bulkheads, Backpressure

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Reliability · ~40 min_

## What it covers
Retries on their own make a struggling downstream worse. Circuit breakers stop calling it, bulkheads stop one slow dependency from starving everything else, and backpressure makes overload visible instead of hiding it in queues.

## Core ideas to own
- Retry amplification: 3 retries at each of 3 layers is up to 4³ = 64× load.
  - Use retry budgets (for example, at most 10% extra traffic).
  - Use exponential backoff with jitter.
  - Retry only idempotent calls.
- Circuit breaker:
  - States: closed → open → half-open.
  - Trip on error rate over a rolling window, with a minimum request volume.
  - Count slow calls as failures.
  - Half-open admits a few probe calls.
- Bulkhead: a separate pool or semaphore per dependency. By Little's law, in-flight = rate × latency. At 200 rps, latency going from 50 ms to 5 s takes in-flight from 10 to 1000, which exhausts a shared pool.
- Timeouts on every remote call. Propagate the deadline (Go `context`) so the callee stops working once the caller has given up. Callee timeout must be shorter than caller timeout.
- Backpressure: bounded queues. When full, either block the producer or reject with `429`/`503`. Unbounded queues turn overload into latency first, then OOM.
- Load shedding: drop low-priority work first. Adaptive concurrency limits work in the spirit of TCP congestion control. Under overload, LIFO beats FIFO, because old requests have already been abandoned.
- Fallbacks (stale cache, default value) must be explicit and safe. Never fall back on a correctness path such as balances.

## Classic traps interviewers probe
- The breaker wrapped around the whole retry loop: it counts one failure per exhausted loop, trips late, and every loop still hammers the dependency. Put retry outside the breaker and treat the open-state error as non-retryable.
- Health checks that call downstream dependencies: one DB blip makes the LB pull every instance.
- Treating a queue as an infinite "buffer".
- Breakers trip but nobody alerts on them.
- Thread pools shared across all outbound calls.

## How to test your understanding here
1. Self-quiz
   1. Why is LIFO sometimes better than FIFO under overload?
   2. What does the half-open state protect against?
   3. Compute the in-flight requests for 500 rps at 2 s latency.
   4. Why should a callee's timeout be shorter than its caller's?
   5. Which calls must not be retried automatically?
   <details><summary>Answers</summary>

   1. The oldest requests' clients have probably timed out already, so serving the newest gives useful work instead of wasted work.
   2. A thundering herd hitting a recovering service. Only a few probes go through until it proves healthy.
   3. 1000 concurrent.
   4. Otherwise the callee keeps working after the caller has given up, and the caller's retry stacks on top.
   5. Non-idempotent writes without an idempotency key (charges, emails), and 4xx client errors.
   </details>
2. Hands-on: write a Go program with two fake dependencies, A (inject 2 s latency) and B (healthy, 10 ms).
   - One shared worker pool of 10 serving both: B's success rate within its 200 ms timeout collapses.
   - Per-dependency semaphores of 5 each: B stays near 100%.
   - In a scratch module (the labs module is stdlib only), add `github.com/sony/gobreaker/v2` around A with `Interval` set: after the trip, calls to A fail in under a microsecond instead of 2 s.

## Links to practice items
- Review Room: Shield the pricing service with a cache; Assistant-written webhook delivery worker; Replace the order poller with a Kafka consumer
- Incident Drills: The Validator Slows Down at Peak
- Field Notes: When Remote Calls Fail (11)
