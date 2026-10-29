# Someone Else's Receipt

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [app/](app/)

_Incident Drill · payments · 24 min_

## Symptom
Customer A submits a charge. Minutes later Customer B submits a charge and gets back A's payment confirmation. The idempotency layer leaks across tenants.

## Likely root causes
1. **Cache key is the raw `Idempotency-Key` header only.** Keys are client-chosen and not globally unique (`"1"`, a timestamp, an SDK default, or a retry counter), so B's key collides with A's. Smell: `cache.Get(r.Header.Get("Idempotency-Key"))`.
2. **No request fingerprint check.** The same key with a different body or amount should be a 422 conflict, but the code just replays the stored response.
3. **Scope missing the endpoint/method.** The key is shared across routes, so a refund key replays a charge response.
4. **Shared mutable response buffer.** The middleware stores a pointer to a reused `bytes.Buffer` / `sync.Pool` object, so a concurrent request overwrites the content of the cached entry. Smell: `pool.Put(buf)` while the cache still holds `buf.Bytes()`.
5. **Key derived from something non-tenant-specific**, like a hash of the amount + currency only.

## How to reproduce and test it here
Go, the middleware over `httptest` with the in-memory `Store` and an injected clock for TTL expiry.

- `TestIdempotencyKeyScopedPerTenant`: A (auth=tenantA) POSTs `/charges` with key `abc`, amount 100. B (auth=tenantB) POSTs with key `abc`, amount 50. Assert B's response has B's charge id and amount 50, and that the charge handler ran twice.
- `TestSameTenantSameKeyReplays`: A twice with an identical body. The handler runs once and the second response is byte-identical.
- `TestSameKeyDifferentBodyConflicts`: A, key `abc`, a different amount. Expect 422.
- `TestKeyScopedPerEndpoint`: the same key on `/refunds` does not replay the charge.
- `TestConcurrentResponsesNotShared`: 50 goroutines with distinct tenants and keys. Assert each cached body matches its own request. Run with `-race`, which catches #4.
- `TestInFlightDuplicate`: two identical requests at once. The second waits or gets 409, never a second charge.

## Fix
- Store key = `tenant_id + ":" + method + path + ":" + idempotency_key` (tenant taken from the auth context, never the body).
- Store a request fingerprint (hash of the canonical body) with the record. On mismatch, return 422.
- `r.Body` can be read once. To fingerprint it, read it in the middleware (`io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))`), hash the bytes, then put them back with `r.Body = io.NopCloser(bytes.NewReader(body))` before calling `next`, or the handler decodes an empty body and returns 400.
- Keep copying the response bytes before caching (`append([]byte(nil), rec.buf.Bytes()...)`, as the code already does); storing `rec.buf.Bytes()` directly would alias a buffer that a pooled recorder reuses.
- Reserve the record atomically (`SET NX` / unique insert with status `in_progress`) before running the handler, to handle concurrent duplicates.
- Lock it with the cross-tenant test and the race test.
- Verified 2026-10-29 in a scratch copy: the tenant/method/path-scoped key, SHA-256 fingerprint and restored `r.Body` pass both repro tests and the 4 existing tests under `-race`; without restoring `r.Body`, 3 of them fail.

## Debugging approach to narrate in the interview
1. Take the two request ids. Compare their `Idempotency-Key` values. If they are equal, it is a collision; if different, it is buffer reuse.
2. Inspect the cache key format in the store (`redis-cli --scan`) and look for the tenant prefix.
3. Check whether the handler ran for B (a charge row exists?). If not, the replay path served it.
4. Treat it as an incident: a PII/payment-data leak. Scope the affected pairs, notify, and purge the cache.

## Interview follow-ups
- What is the TTL? Longer than the client's max retry window; Stripe (API v1) may prune keys once they are at least 24h old (verified docs.stripe.com/api/idempotent_requests, 2026-10-27).
- Store responses for errors too? Store deterministic 4xx results. Do not store 5xx or transient failures, so the retry can succeed.
- Redis or DB for the idempotency store? A DB row in the same tx as the charge gives atomicity. Redis is faster but can lose records on failover.
- Who generates keys? The client, as a UUIDv4 per logical operation. The server scopes it.
- Why fingerprint? To detect client bugs that reuse a key for a different operation.

## Verification
- Planted bug: the cache key is the raw `Idempotency-Key` header with no tenant scope and no request fingerprint (hypotheses 1 and 2).
- `go vet` and `go test -race` pass on `app/` (2026-10-27).
- `app/solution_test.go.txt` copied to a `_test.go` file fails on the buggy code.
- repro verified failing: yes
