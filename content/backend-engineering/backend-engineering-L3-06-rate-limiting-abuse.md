---
lesson: backend-engineering-L3-06-rate-limiting-abuse
title: Rate limiting & abuse control
skill: backend-engineering
track: access-security
level: L3
status: verified
version-pin: "Redis 8.10.2, Node 22.23.3 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L3-06-rate-limiting-abuse-q01

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q01
format: predict-output
difficulty: 3
tags: [fixed-window, boundary-burst, sliding-log]
source: https://redis.io/docs/latest/commands/incr/
last-verified: 2026-09-28
status: verified
also: [system-design-L2-05-rate-limiting]
```

### Stem

Your limiter admits 10 requests per key per second with an `INCR` on a key
named after the calendar second (the Redis INCR docs' first pattern), and
the script sends 10 requests 60 ms before a second boundary and 10 more
40 ms after it, then repeats the burst against a sorted-set log of
timestamps. What does it print?

Constraints: Redis 8.10.2; both limiters enforce 10 per second; the sorted
set trims entries older than 1,000 ms before counting.

### Code

```js
async function fixedWindow(key) {            // counter per calendar second
  const w = Math.floor(Date.now() / 1000)
  const n = await r.incr(`fw:${key}:${w}`); if (n === 1) await r.expire(`fw:${key}:${w}`, 2)
  return n <= 10
}
async function slidingLog(key) {             // ZSET of request timestamps, count the trailing second
  const now = Date.now()
  const res = await r.multi().zRemRangeByScore(`sl:${key}`, 0, now - 1000)
    .zAdd(`sl:${key}`, { score: now, value: `${now}:${Math.random()}` }).zCard(`sl:${key}`).expire(`sl:${key}`, 2).exec()
  return res[2] <= 10
}
for (const [name, fn] of [['fixed-window', fixedWindow], ['sliding-log', slidingLog]]) {
  await sleep(1000 - (Date.now() % 1000) - 60)                 // 60 ms before the boundary
  let admitted = 0; const t0 = Date.now()
  for (let i = 0; i < 10; i++) if (await fn('k1')) admitted++
  await sleep(100)                                              // the boundary passes
  for (let i = 0; i < 10; i++) if (await fn('k1')) admitted++
  console.log(`${name}: 20 requests within ${Date.now() - t0} ms, limit 10/s, admitted=${admitted}`)
}
```

### Options

- A) `fixed-window: admitted=10` and `sliding-log: admitted=10`: both count 20 requests inside one second
- B) `fixed-window: admitted=20` and `sliding-log: admitted=10`: the calendar-second counter starts fresh at the boundary
- C) `fixed-window: admitted=20` and `sliding-log: admitted=20`: a 140 ms burst is under any 1-second window
- D) `fixed-window: admitted=10` and `sliding-log: admitted=20`: the sorted set only counts entries older than the window

### Answer

B

### Why

The INCR pattern keeps "a counter for every IP, for every different second"
(Redis INCR docs), so the boundary starts a new counter and 20 requests
land inside 140 ms, twice the limit in any trailing second. The log counts
entries whose timestamps fall in the trailing 1,000 ms whatever the
calendar says, so the second batch finds the first 10 still there and is
refused. The fixed window is cheap and fine when the limit protects a
quota; it is the wrong tool when it protects capacity.

### Why not

- A) The fixed counter has no memory across the boundary; nothing in it sees the previous second.
- C) The limit is per second, and 20 requests in 140 ms is twice that; the log correctly refuses the second 10.
- D) `ZREMRANGEBYSCORE` drops entries older than the window before the count; what is counted is what is inside it.

### Verified-output

```
fixed-window: 20 requests within 141 ms, limit 10/s, admitted=20
sliding-log: 20 requests within 116 ms, limit 10/s, admitted=10
```
Node 22.23.3 with redis 6.2.1 client, docker redis:8 (redis_version 8.10.2)

## backend-engineering-L3-06-rate-limiting-abuse-q02

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q02
format: debug-snippet
difficulty: 3
tags: [incr-expire-race, key-leak, lua-atomicity]
source: https://redis.io/docs/latest/commands/incr/
last-verified: 2026-09-28
status: verified
```

### Stem

Support reports a partner locked out for a whole day although their traffic
is low; the limiter and a Redis inspection are below. What is the defect?

Constraints: Redis 8; limit 10 per second per key; the limiter process is
restarted by the orchestrator when it crashes.

### Code

```js
async function limit(key) {
  const n = await r.incr(key)
  if (n === 1) await r.expire(key, 1)      // first hit of the second starts the window
  return n <= 10
}
```

```
> GET rl:203.0.113.7
"13"
> TTL rl:203.0.113.7
(integer) -1
```

### Options

- A) `INCR` and `EXPIRE` are two commands; a crash between them leaves a key with no TTL that counts forever; do both in a `MULTI`/`EXEC` or a Lua script
- B) `EXPIRE` runs only when the counter is 1, so a key that starts at 2 through a race is left without one; call `EXPIRE` on every request instead
- C) A TTL of 1 second is too short for a 10-per-second limit; use `EXPIRE key 60` so the counter survives a whole window of traffic instead of one second
- D) `INCR` on a missing key starts at 1 and the count is not reset by Redis on its own; run `SET key 0 EX 1 NX` before every `INCR` to start the window

### Answer

A

### Why

The Redis docs describe this exact race in the second rate-limiter pattern:
"If for some reason the client performs the INCR command but does not
perform the EXPIRE the key will be leaked until we'll see the same IP
address again", and fix it "by turning the INCR with optional EXPIRE into a
Lua script". Reproduced: with the process killed between the two commands
the key sat at 13 with TTL -1 for good, so every later request was refused.

### Why not

- B) `INCR` on a fresh key returns 1 to exactly one caller, atomically, so the branch is reached; the gap after it is the problem.
- C) The window is one second; a 60 s TTL lets 10 requests lock the key for a minute.
- D) `SET NX` then `INCR` is two commands with the same gap between them.

### Verified-output

```
first request: process killed between INCR and EXPIRE
value: 13 TTL: -1
after 1.5 s -> value: 13 TTL: -1
```
Node 22.23.3 with redis 6.2.1 client, docker redis:8 (redis_version 8.10.2); the first call threw after `INCR` and before `EXPIRE`, then 12 more calls ran. Without the crash the same script printed `value: 13 TTL: 1` and, after 1.5 s, `value: null TTL: -2`

## backend-engineering-L3-06-rate-limiting-abuse-q03

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q03
format: mcq
difficulty: 4
tags: [token-bucket, burst-capacity, algorithm-choice]
source: https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html
last-verified: 2026-09-28
status: verified
also: [system-design-BR-04-rate-limiter-what-breaks]
```

### Stem

A partner's cron sends 1,000 requests in the first second of every hour
against a contract of 10,000 requests per hour; your backend absorbs a
burst of up to 100 requests and 50 requests/s sustained. Which limiter do you
put in front?

Constraints: the gateway keeps no request queue and fails any request not
answered within 5 s; refused requests get 429 with Retry-After; you cannot
change the partner's cron.

### Options

- A) A fixed hourly window of 10,000 requests, since that is the unit the contract is written in and the number the partner will check its own logs against
- B) A sliding window of 10,000 over the trailing hour, so that no calendar boundary can double the burst that gets admitted
- C) A token bucket with capacity 100 refilling at 10,000 per hour, so a burst is admitted up to what the backend absorbs and the rest gets 429
- D) A leaky bucket that queues the burst at the gateway and releases it to the backend at a steady 50 requests per second

### Answer

C

### Why

Both window limiters honor the hourly quota and still admit the 1,000
requests in one second, ten times the burst the backend absorbs. A token
bucket separates the two numbers: capacity bounds the instantaneous burst
and the refill rate enforces the hourly contract, which is why API Gateway
throttles with one, where "a burst can allow pre-defined overrun of those
limits" and requests beyond "the steady-state request rate and burst
limits" get 429. Reproduced with capacity 5 and 2 tokens/s: five admitted,
the sixth refused with a 500 ms retry, one more admitted at +500 ms.

### Tradeoffs

- A) breaks at the boundary — 1,000 requests in the last second of an hour and 1,000 in the first of the next are all admitted (q01), and the 1,000 burst itself lands on a backend that absorbs 100.
- B) wins when the backend absorbs a burst of the contract's size — here 1,000 requests in one second are inside 10,000 an hour and hit a backend that absorbs 100 at once.
- C) fits — accept: 900 of the cron's requests get 429 every hour, and the partner must spread its work or retry after the header. The backend sees at most 100 at once and 2.8/s after that.
- D) wins when the gateway can hold requests for the 20 s a 1,000-request burst takes to drain at 50/s — here it keeps no queue and fails requests after 5 s, so 750 of each burst time out anyway.

### Verified-output

```
burst 1  allowed=1 tokens_left=4 retry_after_ms=0
burst 2  allowed=1 tokens_left=3 retry_after_ms=0
burst 3  allowed=1 tokens_left=2 retry_after_ms=0
burst 4  allowed=1 tokens_left=1 retry_after_ms=0
burst 5  allowed=1 tokens_left=0 retry_after_ms=0
burst 6  allowed=0 tokens_left=0 retry_after_ms=500
+250 ms  allowed=0 tokens_left=0 retry_after_ms=250
+500 ms  allowed=1 tokens_left=0 retry_after_ms=0
+600 ms  allowed=0 tokens_left=0 retry_after_ms=400
```
Node 22.23.3, docker redis:8 (redis_version 8.10.2); the Lua token bucket of q05 with capacity 5 and refill 2 tokens/s, timestamps passed in by the script

## backend-engineering-L3-06-rate-limiting-abuse-q04

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q04
format: cloze-config
difficulty: 3
tags: [ratelimit-headers, reset-seconds, retry-after]
source: https://www.ietf.org/archive/id/draft-ietf-httpapi-ratelimit-headers-09.txt
last-verified: 2026-09-28
status: verified
```

### Stem

Your 429 response advertises the draft RateLimit fields beside
`Retry-After`, and the client's window resets in 15 minutes. Fill the reset
parameter.

Constraints: draft-ietf-httpapi-ratelimit-headers-09 syntax; the quota is
1,000 per hour and is exhausted; both headers must point at the same
instant.

### Config

```
HTTP/1.1 429 Too Many Requests
RateLimit-Policy: "perhour";q=1000;w=3600
RateLimit: "perhour";r=0;t=____
Retry-After: 900
Content-Type: application/problem+json
```

### Answer

`900`

### Why

The draft's "t" parameter "indicates the number of seconds until the quota
associated with the quota policy resets", a delay rather than a timestamp
because it "does not rely on clock synchronization" and "mitigates the risk
related to thundering herd when too many clients are serviced with the same
timestamp". "If a response contains both the Retry-After and the RateLimit
header fields, the reset parameter value SHOULD reference the same point in
time as the Retry-After field value": 15 minutes is 900 s. `r=0` is the
remaining quota; `q` and `w` in the policy are the quota and its window.

## backend-engineering-L3-06-rate-limiting-abuse-q05

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q05
format: order-steps
difficulty: 3
tags: [token-bucket, lua-script, atomic-check]
source: https://redis.io/docs/latest/develop/programmability/eval-intro/
last-verified: 2026-09-28
status: verified
also: [system-design-L2-05-rate-limiting]
```

### Stem

You are writing the Lua script that decides one request against a per-key
token bucket in Redis. Order its steps.

Constraints: capacity and refill rate arrive as arguments; state is a hash of
`tokens` and `ts`; the script must be correct under concurrent callers.

### Steps

- A) Read `tokens` and `ts` from the key, defaulting to a full bucket and now for a key that does not exist
- B) Add `(now - ts) * refill_rate` to `tokens` and cap the sum at `capacity`
- C) If `tokens >= 1`, subtract one and mark the request admitted; otherwise compute the milliseconds until one token exists
- D) Write `tokens` and `ts = now` back to the key and set its TTL to the time a full refill takes
- E) Return the decision, the tokens left and the retry delay

### Answer

A, B, C, D, E

### Why

Refill must be applied before the check, or a bucket idle since its last
refusal never recovers (B before C). The state written back is the
post-decision state, and `ts` moves to now even on refusal so the next call
does not credit the same interval twice (D after C). The TTL bounds memory
to active keys: a key untouched for a full refill is indistinguishable from
a full bucket, which is what the default in A restores. "Redis guarantees
the script's atomic execution" (eval intro), so the read-modify-write is
safe against concurrent callers without a lock.

### Verified-output

```
burst 5  allowed=1 tokens_left=0 retry_after_ms=0
burst 6  allowed=0 tokens_left=0 retry_after_ms=500
+500 ms  allowed=1 tokens_left=0 retry_after_ms=0
```
Node 22.23.3, docker redis:8 (redis_version 8.10.2); the script in this order with capacity 5 and refill 2 tokens/s, `EVAL` with one key and three arguments

## backend-engineering-L3-06-rate-limiting-abuse-q06

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q06
format: mcq
difficulty: 3
tags: [weighted-cost, points-budget, expensive-endpoint]
source: https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api
last-verified: 2026-09-28
status: verified
```

### Stem

One endpoint, `POST /reports/export`, costs 40 times the CPU of any other,
and a single partner at 900 requests/hour of it saturates the database while
staying under the 1,000/hour contract. Which limiter change do you make?

Constraints: 30 partners; the contract gives each account one hourly budget
to spend on any mix of endpoints, and product will not add per-endpoint
limits to it; the database has room for every account's 1,000 cheap calls an
hour, and one export costs as much as 40 of them.

### Options

- A) Weight requests by cost: 40 points for an export and 1 for anything else, against one per-account budget of 1,000 points per hour
- B) A second limit on the export endpoint alone, 25 per hour per account, beside the existing 1,000 per hour account limit
- C) A per-account concurrency cap of 2 in-flight requests, so a partner cannot have many exports running at the same time
- D) Lower every account's limit to 25 per hour, the rate at which exports are harmless to the shared database

### Answer

A

### Why

A request count cannot see cost, which is why GitHub's secondary limits
count "points per minute" and "CPU time" beside plain request counts
(rate limits for the REST API). A weighted budget prices the export at what
it costs and leaves cheap calls cheap: the partner spends the hour on 25
exports or 1,000 reads, never on both.

### Tradeoffs

- A) fits — accept: a cost table to maintain and explain to partners, and a contract restated in points. A partner spends its hour on 25 exports or 1,000 reads, never both.
- B) wins when the contract may carry per-endpoint limits and the export has its own capacity (a reporting replica) — here the contract is one budget per account, and 25 exports plus 975 other calls is twice the load the database has room for.
- C) wins when the cost is in-flight time (streams, long polls) — here exports are short and CPU-heavy, so two at a time still reach 900 an hour.
- D) breaks at every partner that never exports — their 1,000 cheap reads an hour drop to 25 for a problem they do not cause.

## backend-engineering-L3-06-rate-limiting-abuse-q07

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q07
format: what-breaks
difficulty: 4
tags: [retry-after, thundering-herd, per-client-reset]
source: https://www.rfc-editor.org/rfc/rfc9110.txt
last-verified: 2026-09-28
status: verified
```

### Stem

Every hour on the hour 1,000 SDK clients exhaust their quota within the same
second, get `Retry-After: 60`, and come back together 60 s later in a wave
that trips the limiter again. Which change do you make?

Constraints: the SDKs are third-party and honor Retry-After exactly; you
control only the server; each client has its own quota window.

### Scenario

```
fixed Retry-After: 60:               retries spread over 1 second(s), peak 1000 retries in one second
per-client reset (t in RateLimit):   retries spread over 60 second(s), peak 17 retries in one second
```

### Options

- A) Ask the SDK authors to add random jitter to their Retry-After sleep, and document jitter as required client behavior in the public API guide
- B) Drop `Retry-After` from 429 responses altogether, so that each SDK falls back to its own backoff schedule instead of yours
- C) Keep `Retry-After: 60` but admit the returning wave through a larger burst capacity, sized for all 1,000 requests at once
- D) Compute `Retry-After` per client from its own reset time (the `t` of its RateLimit field), so the retries spread across the window

### Answer

D

### Why

Retry-After is a value the server chooses, "a number of seconds to delay
after receiving the response" (RFC 9110 §10.2.3); the draft RateLimit
fields note that a per-response delay "mitigates the risk related to
thundering herd when too many clients are serviced with the same
timestamp", which holds only if the delay differs per client. A client's
own window resets at its own second, so telling each one that number spreads
1,000 retries over 60 s (peak 17 per second in the simulation) instead of
one.

### Tradeoffs

- A) wins when you own the SDKs — here they are third-party, and a documentation request changes nothing until every author ships it.
- B) breaks at the SDKs whose fallback is an immediate retry — with no delay stated, the wave becomes a storm, the retries-without-backoff pattern the SRE book warns of.
- C) wins when the backend can take the whole wave at once — here the wave is the hourly quota arriving in one second, which is what the limiter exists to stop.
- D) fits — accept: per-client state to derive the delay from (the bucket's own refill time), and a value that differs per response. Retries land at most a few per second.

### Verified-output

```
fixed Retry-After: 60: retries spread over 1 second(s), peak 1000 retries in one second
per-client reset (t in RateLimit): retries spread over 60 second(s), peak 17 retries in one second
```
Node 22.23.3; 1,000 clients throttled in the same second, each retrying after exactly the delay it was told; per-client resets spread evenly over the 60 s window

## backend-engineering-L3-06-rate-limiting-abuse-q08

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q08
format: debug-snippet
difficulty: 4
tags: [x-forwarded-for, spoofed-ip, trusted-proxy]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/X-Forwarded-For
last-verified: 2026-09-28
status: verified
```

### Stem

A scraper pulls your catalog at 100 times the per-IP limit from what looks
like thousands of addresses, yet the load balancer's logs show one source;
the limiter's key code is below. What is the defect?

Constraints: the API sits behind one load balancer you operate, which
appends the connecting address to `X-Forwarded-For`; the app is reachable
only through it.

### Code

```js
const xff = req.headers['x-forwarded-for'] ?? ''
const key = xff.split(',')[0].trim()          // "the client IP"
const n = (counts.get(key) ?? 0) + 1; counts.set(key, n)
res.statusCode = n <= LIMIT ? 200 : 429
```

```
key=leftmost XFF: 100 spoofed requests, limit 10, admitted=100
```

### Options

- A) The header should be `Forwarded`, the standardized form of the same idea; `X-Forwarded-For` is a de facto header only, and clients are free to omit or shorten it
- B) The leftmost entry is whatever the client sent; key on the entry your own load balancer appended (the rightmost), or the socket address when there is none
- C) The key should hash the whole `X-Forwarded-For` value, so that spoofed prefixes still map onto one bucket per real client behind them
- D) Limit on `User-Agent` together with the address, since a scraper rotates its addresses but rarely changes the client string it sends

### Answer

B

### Why

MDN: "the rightmost IP address is the IP address of the most recent proxy
and the leftmost IP address is the address of the originating client
(assuming well-behaved client and proxies)", and "any part of the header not
added by a trusted proxy may be spoofed". The scraper sends a fresh leftmost
value on every request, so every request gets a fresh bucket. The one entry
you can trust is the one your own load balancer appended: with exactly one
trusted hop, the last (reproduced: 100 admitted keyed on the leftmost, 10 on
the rightmost).

### Why not

- A) `Forwarded` is just as client-writable; the trust boundary is the proxy that appends, not the header's name.
- C) The attacker changes the prefix per request, so the hash changes with it and every request is a new bucket.
- D) `User-Agent` is one more client-chosen string.

### Verified-output

```
key=leftmost XFF: 100 spoofed requests, limit 10, admitted=100
key=rightmost XFF (our proxy): 100 spoofed requests, limit 10, admitted=10
```
Node 22.23.3; an in-process HTTP server keyed both ways, a simulated load balancer appending `198.51.100.9` to whatever the client sent, and a client sending a different spoofed leftmost address on each of 100 requests

## backend-engineering-L3-06-rate-limiting-abuse-q09

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q09
format: mcq
difficulty: 4
tags: [credential-stuffing, per-account-limit, lockout-dos]
source: https://www.rfc-editor.org/rfc/rfc6585.txt
last-verified: 2026-09-28
status: verified
also: [system-design-BR-04-rate-limiter-what-breaks]
```

### Stem

Credential stuffing hits `POST /login` from 100,000 addresses at 2 attempts
per address per hour; meanwhile a university's 40,000 students sit behind 6
addresses. Which limiter do you ship on login?

Constraints: no CAPTCHA vendor this quarter; an attacker must not be able to
lock a victim out; RFC 6585 semantics for 429.

### Options

- A) Per address: 20 failed attempts per hour, then 429 for every login from that address until the hour ends, whatever account it names
- B) Per account: lock the account for 24 hours after 5 failed attempts, then require a password reset through email to reopen it
- C) Per account: after 5 failures, 429 with a Retry-After that doubles per failure and resets on success, plus a per-address ceiling of 1,000/hour
- D) A global cap on failed logins per minute across the whole site, shedding every login attempt above it until the site-wide failure rate falls again

### Answer

C

### Why

RFC 6585 leaves the identity behind 429 open: a server "might identify the
user by its authentication credentials, or a stateful cookie", not only by
address. The attack is spread per address and concentrated per victim
account, so the per-account counter is the one that sees it: at 2 attempts
per address a per-address limit never trips, while the university's 40,000
legitimate logins through 6 addresses trip it at once. An escalating delay
slows a guesser to a crawl without handing them a lockout button.

### Tradeoffs

- A) breaks at both ends — the attacker stays under 20 per address by design, and the university's 6 addresses hit 20 failures within minutes of a class starting.
- B) wins when accounts are high-value and support can absorb unlock calls (a bank) — here 5 wrong guesses lock any victim, so the attacker can deny service to any user by name.
- C) fits — accept: state per account, and a legitimate user who mistypes five times waits seconds, then minutes. The attacker's per-account rate collapses while addresses stop mattering.
- D) wins when the attack is volumetric and the goal is to keep the service up rather than the accounts safe — here a global cap sheds the students' logins along with the attacker's, and per-account guessing continues under it.

## backend-engineering-L3-06-rate-limiting-abuse-q10

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q10
format: what-breaks
difficulty: 3
tags: [daily-quota, burst-policy, runaway-client]
source: https://www.ietf.org/archive/id/draft-ietf-httpapi-ratelimit-headers-09.txt
last-verified: 2026-09-28
status: verified
```

### Stem

A partner's daily quota of 10,000 calls was spent by a runaway loop at
09:00, and they were shut out until midnight although your backend had
capacity all day. Which policy shape do you ship?

Constraints: the daily quota is the billing unit and stays; a runaway client
must be stopped within a minute, not a day; the draft RateLimit-Policy
header is advertised.

### Scenario

```
09:00:12  the loop has used 10,000 calls; every request until 00:00 gets
          HTTP/1.1 429 Too Many Requests
          RateLimit: "daily";r=0;t=53988
```

### Options

- A) Two policies on the same key, `"burst";q=100;w=60` and `"daily";q=10000;w=86400`, both advertised and both enforced
- B) Keep the daily policy and add an alert at 80% so support can call the partner before they run out
- C) Replace the daily quota with a per-minute limit of 7 (10,000 spread over 1,440 minutes), so no minute can spend more than its share
- D) Keep the daily policy and let support reset a partner's counter on request when a loop is to blame

### Answer

A

### Why

The draft defines RateLimit-Policy as a list of quota policies and shows
exactly this pair in its example, `"burst";q=100;w=60,"daily";q=1000;w=86400`,
each policy with its own quota `q` and window `w`. A short window stops a runaway loop after 100 calls in a minute while the
daily window still meters billing; the loop that spent a day's quota in 12
seconds would have hit the burst policy in its first second.

### Tradeoffs

- A) fits — accept: two counters per key and a client that must read two policies. The loop stops at 100 calls, and the partner keeps 9,900 for the day.
- B) wins when partners run at a steady pace and 80% arrives hours before 100% — here the loop went from 0 to 100% in 12 seconds.
- C) wins when usage is naturally even across the day — here a legitimate batch of 500 calls at 09:00 is refused too, while the billing unit stays daily and now has no counter.
- D) wins when partners are few and support is staffed around the clock — here a manual reset restores the runaway loop's quota so it can keep spending.

## backend-engineering-L3-06-rate-limiting-abuse-q11

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q11
format: mcq
difficulty: 3
tags: [metered-billing, best-effort-throttling, usage-counter]
source: https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your metered API bills partners per call and enforces each plan's monthly
quota with an API Gateway usage plan; three partners dispute invoices that
show more calls than the quota allowed. Which counter do you make
authoritative?

Constraints: API Gateway fronts the service; billing must be exact per call;
throttling can stay approximate.

### Options

- A) The usage plan's own quota counter, exported from API Gateway at the end of each month as the source of the invoice lines
- B) A per-call counter the service writes atomically (Redis `INCR` or a database row) as it serves each request; the usage plan is protection only
- C) The CDN's access logs, aggregated nightly per API key into the month's invoice lines, with the gateway's quota count kept as a cross-check
- D) The partner's own reported usage, reconciled against the gateway's figure once a quarter, with credits issued for any difference

### Answer

B

### Why

AWS: "Both throttles and quotas are applied on a best-effort basis and
should be thought of as targets rather than guaranteed request ceilings",
and in the token bucket "a burst can allow pre-defined overrun of those
limits". An admission control that may overrun cannot be the ledger; a
counter incremented by the code that served the request counts exactly
what was served, and the invoice and the promise agree.

### Tradeoffs

- A) breaks at the overrun the docs allow — the gateway may admit more than the quota, so the invoice and the promise disagree, which is the dispute.
- B) fits — accept: a write per request in the hot path, and a counter store whose outage must be handled (fail closed for billing, or queue the increments). Every billed call was counted by the code that served it.
- C) wins when logs are complete and exactness is only needed monthly — here a lost log shipment is a lost invoice line, and a quota cutoff needs a live count.
- D) wins when the relationship is contractual and audited rather than metered per call — here billing is per call, and the partner's count is the disputed number.

## backend-engineering-L3-06-rate-limiting-abuse-q12

```yaml
id: backend-engineering-L3-06-rate-limiting-abuse-q12
format: mcq
difficulty: 3
tags: [concurrency-limit, in-flight-cap, slow-endpoint]
source: https://docs.stripe.com/rate-limits
last-verified: 2026-09-28
status: verified
```

### Stem

A partner's `GET /search` calls take 2 s each, and at 50 requests/s, within
their rate limit, they hold 100 requests in flight and starve every other
partner. Which control do you add?

Constraints: search is CPU-bound on a shared cluster; rate limits are per
account and stay as they are.

### Options

- A) Lower the search endpoint's rate limit to 10 requests per second per account
- B) Queue search requests per account and run them one at a time in arrival order
- C) Shed load globally whenever the cluster's in-flight request count passes 200
- D) A per-account in-flight cap of 10 concurrent requests, answered with 429 above it

### Answer

D

### Why

A rate limit counts arrivals per second; the cost here is arrivals times
duration, 50/s × 2 s = 100 requests in flight. Stripe keeps the two apart:
"Unlike rate limits, which in general reset after one second, the
concurrency limit counts how many requests are in progress at any given
moment", and GitHub caps clients at 100 concurrent requests for the same
reason. A per-account in-flight cap bounds the partner's share of the
cluster whatever their call duration.

### Tradeoffs

- A) wins when calls are short and evenly costly — here 10/s of 2-second calls is still 20 in flight, and the cheap endpoints share the account's rate limit.
- B) wins when the partner prefers waiting to errors and the queue depth is bounded — here a queue holds connections open and moves the pile-up into your gateway.
- C) wins when the problem is total overload rather than one account's share — here one partner takes 100 of 200 slots and everyone else is shed with them.
- D) fits — accept: an in-flight counter per account that must be decremented on every exit path, timeouts included. The partner gets at most 10 × 2 s of the cluster at once.
