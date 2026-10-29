# Let customers subscribe to webhooks

Practice brief: [PROBLEM.md](PROBLEM.md) · code: [pr/](pr/)

_Review Room · security · 28 min · 6 issues_

## Scenario
Customers register a URL for v2 order-event webhooks. PR adds the subscription endpoint plus a test ping fired immediately after creation so customers can verify their endpoint.

## Issues planted in `pr/`
1. **SSRF** — the server POSTs to any customer-supplied URL from inside the VPC. `validateURL` only blocks the literal hostname `localhost`. All of these pass: `http://169.254.169.254/latest/meta-data/iam/security-credentials/`, `http://10.0.3.7/admin` (internal admin services with no auth accept the POST directly), `http://127.0.0.1:8080/`, `http://[::1]/`, `http://0.0.0.0/`, `http://LOCALHOST/` (`Hostname()` keeps the case), `http://localhost./` and `http://kubernetes.default.svc/`. Any string check, even a correct one, is also bypassed by DNS rebinding: a hostname that resolves to a public IP at check time and to `10.x` when the client dials.
2. **Synchronous ping with no timeout** — `Create` calls `h.ping(sub)` before responding, through `http.DefaultClient`, which has no `Timeout`, and without the request context. A target that accepts the connection and never answers holds the handler goroutine forever. The server's 10 s `WriteTimeout` only cuts the client's connection; it doesn't stop the handler, so goroutines and connections pile up per pod, and a free-tier account can create thousands of them.
3. **Response reflected to the caller** — `PingResult{StatusCode, Body: string(body)}` returns the whole response body, read with an unbounded `io.ReadAll` (a target streaming gigabytes OOMs a 512 MiB pod), and `Error: err.Error()` returns raw dial errors (`connect: connection refused` vs a timeout), which makes it a port scanner. That turns blind SSRF into a read primitive: internal admin pages, and IMDSv1 credentials via the redirect in #5.
4. **Secret handling** — the subscription `Secret` has a `json:"secret"` tag, so `List` returns every secret on every `GET /v2/webhooks`; the create response (which support tooling tends to log) has it too. And it's never used: the ping is unsigned, so receivers can't verify the sender.
5. **Scheme and redirect handling** — `strings.HasPrefix(u.Scheme, "http")` blocks `file://`, `ftp://` and `gopher://`, but allows plain `http://` (payloads in cleartext) and odd schemes like `httpx://`. The default client follows up to 10 redirects, and for 301/302/303 it switches the POST to a GET. So `https://attacker.example/r` → `302 Location: http://169.254.169.254/latest/meta-data/iam/security-credentials/<role>` becomes a GET to IMDS, and the role's temporary credentials come back in `ping.body`. This bypasses any check on the original URL.
6. **Abuse limits and authorization** — `Delete` calls `h.Store.Delete(ctx, id)` without checking the subscription belongs to the caller's account: any customer can delete any other customer's subscription by id (IDOR). Unlimited subscriptions per account, and `events` isn't checked against an allowlist.

## How to test it here
Write `pr/review_test.go` in package `webhooks`, reusing `newMemStore` from the author's tests. For the validation table, give the handler an `http.Client` whose `Transport` returns an error and counts calls, so nothing touches the real network. Run from `skill_streak_labs/go/`:

```
go test -race ./01-review-room/18-customer-webhook-subscriptions/...
```

- `TestRejectsPrivateLoopbackAndMetadataAddresses` — the URLs from issue 1 — each returns 400 and the transport is never called. Today all return 201 and 8 requests go out.
- `TestHTTPSOnly` — `http://hooks.example.com/x` — 400. Today 201.
- `TestRedirectNotFollowed` — a public `httptest` server returns 302 to a second server — the second server is never hit. Today it is.
- `TestSlowTargetDoesNotBlockCreate` — a target that never answers — `Create` returns within 200 ms (ping becomes async). Today it blocks.
- `TestPingBodyNotReflected` — the target returns `"SECRET"` — the API response doesn't contain it. Today it does.
- `TestListDoesNotReturnSecret` — a stored subscription with `whsec_abc` — `List` output doesn't contain it. Today it does.
- `TestCannotDeleteAnotherAccountsSubscription` — account 2 sends `DELETE /v2/webhooks/whsub_1` (account 1's) through a mux with the `{id}` pattern — 404 and the subscription remains. Today 204 and it's gone.
- `TestPingIsSigned` — the target checks for a signature header — present. Today absent.

After the fix, a DNS-rebinding test belongs with the egress client: a `net.Dialer.Control` func that rejects private IPs, tested with a resolver that returns a public IP first and `127.0.0.1` second.

## What a good fix looks like
- A dedicated egress client used by this PR and by delivery:
  - HTTPS only, standard port only.
  - Check the IP actually dialled in `net.Dialer.Control` (or `ControlContext`): reject loopback, RFC 1918, link-local (`169.254.0.0/16`, which covers IMDS), CGNAT `100.64.0.0/10`, unspecified, multicast, and the IPv6 equivalents (`::1`, `fc00::/7`, `fe80::/10`, IPv4-mapped). Checking at dial time is what defeats DNS rebinding.
  - `CheckRedirect` returning `http.ErrUseLastResponse`.
  - `Timeout` of a few seconds, and `io.LimitReader` on anything read.
  - Better still, route it through an egress proxy that enforces the policy and gives customers static source IPs to allowlist.
- Ping as an async job; the API exposes only "succeeded / failed + status code".
- Secret shown once at creation, never in `List`; support rotation; HMAC-sign every ping and delivery over `timestamp + "." + body`.
- Account scoping on every read and delete; per-account subscription limit; event-type allowlist.
- Defence in depth: require IMDSv2 (hop limit 1) on the node group and network policies that stop pods reaching the Kubernetes API and admin services.

## Review comment drafts
- **blocker**: a customer-controlled URL is fetched from inside the VPC with only a `localhost` string check; `169.254.169.254`, `10.x` admin services and `[::1]` all pass. SSRF.
- **blocker**: the ping response body is returned to the caller, so SSRF becomes readable; with the redirect below, that includes IMDS credentials.
- **blocker**: the client follows redirects, turning the POST into a GET to whatever `Location` says; even a correct check on the original URL is bypassed.
- **blocker**: `DELETE` doesn't check ownership; any customer can delete any subscription.
- **major**: the ping runs inline on `http.DefaultClient` with no timeout and an unbounded read.
- **major**: the secret is returned on every GET and never used to sign.

Verdict: block. A free-tier signup can read the node's IAM credentials through the ping response.

## Interview follow-ups
- Why validate at dial time? DNS can change between check and connect (rebinding); only the IP you actually dial matters.
- Does IMDSv2 fix this? It needs a PUT to get a session token, so a redirected GET gets nothing, and a hop limit of 1 keeps pods from reaching it. It's defence in depth, not the fix.
- Egress proxy benefits? Central policy, logging, static IPs customers can allowlist.
- How do you handle failing endpoints? Backoff, auto-disable after N failures, notify the customer.
- How do customers verify? HMAC over timestamp + raw body, with a replay window.
