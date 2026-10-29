# Let customers subscribe to webhooks

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · security · 28 min · 6 issues_

## Scenario
Customers register a URL for v2 order-event webhooks. PR adds the subscription endpoint plus a test ping fired immediately after creation so customers can verify their endpoint.

## Issues planted in `pr/`
1. **SSRF** — the server POSTs to any customer-supplied URL. `validateUrl` only blocks the literal hostname `localhost`; `http://169.254.169.254/latest/meta-data/iam/security-credentials/`, `http://10.0.3.7/admin`, `http://127.1/`, `http://0/`, `http://2130706433/` (WHATWG URL normalises the last three to `127.0.0.1`/`0.0.0.0`), `http://[::1]/` and `http://localhost./` all pass. A string check is also bypassed by DNS rebinding (hostname resolves public at check time, private at connect time).
2. **Synchronous test ping in the request** — `create` awaits `fetch(sub.url)` with no `signal`/timeout before responding; a target that accepts the connection and never answers holds the request and its memory. The ALB gives up on the client side after its 60 s idle timeout, but the server-side `fetch` keeps the socket open until undici's `headersTimeout` (300 s by default), so a free-tier account can pile up thousands of open requests per pod.
3. **Response reflected to caller** — `{ status_code, body: await resp.text() }` (unbounded body) and the error `cause` are returned to the customer, turning blind SSRF into a read primitive (IMDS credentials, internal admin pages) and a port scanner (`ECONNREFUSED` vs timeout).
4. **Secret handling** — the secret is returned on every `GET /v2/webhooks` (and in the create response, which support tools log), and it's never used: the ping is unsigned, so receivers can't verify origin.
5. **Scheme / redirect handling** — `protocol.startsWith('http')` also accepts `httpx:` etc.; plain `http://` is allowed (payloads in clear); `fetch` follows redirects by default (`redirect: 'follow'`) and, per the Fetch spec, turns a POST into a GET on 301/302/303. So `https://attacker.example/r` → 302 → `http://169.254.169.254/latest/meta-data/iam/security-credentials/<role>` becomes a GET to IMDSv1 and the role's credentials come back in `ping.body`, bypassing any check on the original URL.
6. **Abuse limits / authz** — unlimited subscriptions per account; `events` isn't validated against an allowlist; `delete` removes any subscription id without checking it belongs to the caller's account (IDOR — ids are visible in other customers' support screenshots and logs).

## How to test it here
Write `pr/review.test.ts`, copying the `listen()` helper and `MemStore` from `subscriptions.test.ts` (it exports nothing, and importing a test file would also run its tests). Run `node --test "01-review-room/18-*/**/*.test.ts"`.
- `test('rejects private, loopback and metadata addresses')` — table: `http://127.1/`, `http://0/`, `http://2130706433/`, `http://10.0.0.5/`, `http://169.254.169.254/`, `http://[::1]/`, `http://localhost./` — 400 (today: 201).
- `test('DNS rebinding blocked at connect time')` — needs the seam your fix introduces (the PR calls global `fetch`, so there is nowhere to inject a resolver): inject a `lookup` that returns a public IP first and `127.0.0.1` second — no connection to the local target (check the resolved IP in the agent's `lookup`/`connect`, not the string).
- `test('redirect to internal address not followed')` — public target returns 302 to a second local server — second server never hit.
- `test('slow target does not block create')` — target never responds — `create` returns within 200 ms (ping async).
- `test('ping response body not reflected')` — target returns `"SECRET"` — API response doesn't contain it.
- `test('https only')`, `test('secret shown once')` (GET omits it), `test('per-account subscription limit')`.
- `test('cannot delete another account\'s subscription')` — account 2 deletes account 1's id — 404 and still present.
- `test('ping is signed with HMAC')` — receiver verifies `X-Signature` over timestamp + raw body.

## What a good fix looks like
- Dedicated egress client: HTTPS only; resolve the hostname yourself, reject private/link-local/loopback/CGNAT ranges, and pin the connection to that IP (an `undici` `Agent` with a custom `connect.lookup`, or route via an egress proxy that enforces the policy); `redirect: 'manual'` (or `'error'`); `AbortSignal.timeout(3000)`; cap the bytes read.
- Ping as an async job; expose only success/failure + status code.
- Per-subscription signing secret shown once; rotation; HMAC-sign every delivery.
- Account scoping on every read/delete; per-account limits; event-type allowlist.

## Review comment drafts
- **blocker**: Customer-controlled URL fetched from our network with only a `localhost` string check — `http://169.254.169.254/...` and `http://127.1/` both pass. SSRF to IMDS credentials.
- **blocker**: Ping response body returned to caller; that makes SSRF readable.
- **blocker**: `fetch` follows redirects — even a correct allowlist on the original URL is bypassed.
- **major**: Ping runs inline with no timeout.
- **major**: Secret returned on every GET and never used to sign.
- **major**: `DELETE` doesn't check ownership.

Verdict: block. A free-tier signup can read the node's IAM credentials through the ping response.

## Interview follow-ups
- Why validate at connect time? DNS can change between check and connect (rebinding); only the IP you actually dial matters.
- Egress proxy benefits? Central policy, logging, static IPs customers can allowlist.
- How do you handle failing endpoints? Backoff, auto-disable after N failures, notify customer.
- How do customers verify? HMAC over raw body + timestamp header, with a replay window.
- IMDSv2 — does it fix this? It requires a PUT for a session token, which blocks simple GET-based SSRF, but it's defence in depth, not the fix.
