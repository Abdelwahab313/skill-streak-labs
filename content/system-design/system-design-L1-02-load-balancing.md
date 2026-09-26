---
lesson: system-design-L1-02-load-balancing
title: Load balancing basics
skill: system-design
track: scalability-availability
level: L1
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L1-02-load-balancing-q01

```yaml
id: system-design-L1-02-load-balancing-q01
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: mcq
difficulty: 1
tags: [round-robin, nginx, lb-algorithms]
source: https://nginx.org/en/docs/http/load_balancing.html
last-verified: 2026-09-26
status: verified
```

### Stem

An nginx `upstream` block lists three servers with no load-balancing
directive and no weights. How are requests distributed?

### Options

- A) To the server with the fewest active connections
- B) All to the first server until it fails, then the second
- C) Round-robin — each server in turn
- D) By hashing the client IP

### Answer

C

### Why

Round-robin is nginx's default load-balancing method; with equal (default)
weights each upstream server receives requests in rotation. The other methods
(`least_conn`, `ip_hash`) must be requested explicitly.

### Why not

- A) That is `least_conn`, an explicit directive.
- B) Describes failover/primary-backup (nginx's `backup` server parameter),
  not the default distribution.
- D) That is `ip_hash`, used for session affinity — also explicit.

## system-design-L1-02-load-balancing-q02

```yaml
id: system-design-L1-02-load-balancing-q02
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: cloze-config
difficulty: 2
tags: [least-conn, nginx, lb-algorithms]
source: https://nginx.org/en/docs/http/load_balancing.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the nginx config so each new request goes to the upstream server
with the fewest active connections.

### Config

```nginx
upstream app {
    ____;
    server srv1.example.com;
    server srv2.example.com;
}
```

### Answer

`least_conn`

Accepted variants: `least_conn;`

### Why

`least_conn` routes to the server currently handling the fewest connections
— the right choice when request durations vary widely, so a server stuck on
slow requests doesn't keep receiving its full round-robin share.

## system-design-L1-02-load-balancing-q03

```yaml
id: system-design-L1-02-load-balancing-q03
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: mcq
difficulty: 2
tags: [l4-vs-l7, alb, routing]
source: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team wants to route `/api/*` to one server pool and `/static/*` to
another, on the same hostname and port. Which kind of load balancer can do
this, and why?

### Options

- A) A layer-7 load balancer, because it parses the HTTP request and can
  route on path and headers
- B) A layer-4 load balancer, because paths are visible in the TCP header
- C) Neither — path routing requires the application itself to redirect
- D) Either kind — all load balancers inspect URLs

### Answer

A

### Why

Content-based routing needs visibility into the application protocol: a
layer-7 balancer (e.g. AWS ALB, nginx) terminates the connection, reads the
HTTP request, and picks a target group by path, host or header. A layer-4
balancer sees only IPs and ports — it forwards TCP/UDP flows without knowing
what a "path" is.

### Why not

- B) TCP headers carry ports and sequence numbers, never URLs; this is the
  core L4/L7 confusion.
- C) App-level redirects work but aren't required; path routing is a
  standard L7 feature.
- D) L4 balancers (e.g. AWS NLB) deliberately skip HTTP parsing — that's
  where their lower latency comes from.

## system-design-L1-02-load-balancing-q04

```yaml
id: system-design-L1-02-load-balancing-q04
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: what-breaks
difficulty: 2
tags: [ip-hash, sticky-sessions, nat]
source: https://nginx.org/en/docs/http/load_balancing.html
last-verified: 2026-09-26
status: verified
```

### Stem

An operator enables `ip_hash` for session stickiness. Most of the user base
sits behind one corporate network. What breaks?

### Scenario

nginx balances four app servers. To keep users on the same server, the
operator switches the upstream to `ip_hash`. 70% of users work from offices
of one company whose outbound traffic NATs through a single public IP.

### Options

- A) Users behind NAT are refused, because their IP is shared
- B) nginx rejects the config — ip_hash requires exactly two servers
- C) Sessions break entirely, because ip_hash disables cookies
- D) Load becomes badly skewed — all NATed users hash to one server

### Answer

D

### Why

`ip_hash` picks the server from a hash of the client's IP address, so every
client sharing one NAT egress IP lands on the same upstream — 70% of traffic
onto one of four servers. IP-based affinity assumes client IPs are roughly
uniformly distributed; NAT and mobile carrier-grade NAT break that
assumption.

### Why not

- A) Shared IPs are routed, not rejected — the problem is concentration, not
  refusal.
- B) ip_hash works with any number of servers.
- C) ip_hash doesn't touch cookies; it replaces the balancing algorithm only.

## system-design-L1-02-load-balancing-q05

```yaml
id: system-design-L1-02-load-balancing-q05
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: mcq
difficulty: 2
tags: [health-checks, nginx, failure-handling]
source: https://nginx.org/en/docs/http/load_balancing.html
last-verified: 2026-09-26
status: verified
```

### Stem

With nginx's passive health checks, what happens to an upstream server after
it fails `max_fails` requests within `fail_timeout`?

### Options

- A) nginx keeps sending traffic but logs a warning per request
- B) nginx stops sending it traffic for the `fail_timeout` period, then
  probes it again
- C) nginx removes it from the config file permanently
- D) nginx restarts the backend process over SSH

### Answer

B

### Why

Passive health checking marks the server failed after `max_fails`
consecutive failures (default 1) and avoids it for `fail_timeout`; afterwards
it is gracefully probed with live requests and returned to rotation if it
responds. This is reactive — it detects failure only from real traffic.

### Why not

- A) Continuing to route to a known-failed server would turn one bad backend
  into user-visible errors, defeating the point.
- C) Marking is in-memory state, never a config mutation; the server returns
  automatically.
- D) A load balancer routes; it has no remediation powers over backends —
  wishful thinking from orchestration tools.

## system-design-L1-02-load-balancing-q06

```yaml
id: system-design-L1-02-load-balancing-q06
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: what-breaks
difficulty: 2
tags: [health-checks, cascading-failure, dependencies]
source: https://aws.amazon.com/builders-library/implementing-health-checks/
last-verified: 2026-09-26
status: verified
```

### Stem

Every app server's health check endpoint verifies its database connection.
The database has a 30-second blip. What breaks?

### Scenario

Ten app servers sit behind a load balancer that stops routing to any target
failing its check (it has no fail-open mode). Their `/health` endpoint returns
200 only if a test query against the shared database succeeds. The database
becomes unreachable for 30 seconds, then recovers.

### Options

- A) Nothing — health checks only verify that the app process is up and
  listening, and ignore dependency failures like this one by design
- B) Only the first server whose scheduled probe happens to run during the
  30-second blip is marked unhealthy and removed; the other nine keep serving
  because their next checks land after the database has recovered
- C) The load balancer notices the app tier failing and begins routing
  incoming requests directly to the database until the blip clears
- D) The load balancer marks all ten servers unhealthy at once and has
  nowhere to send traffic — a total outage caused by the health check itself

### Answer

D

### Why

A dependency shared by every server turns a "deep" health check into a
correlated failure: all servers fail the check simultaneously, and the load
balancer removes the entire fleet even though the servers themselves could
still serve cached reads or degrade gracefully. The AWS Builders' Library
names the safeguard: some load balancers "fail open" when every server fails
its check at once, routing to all of them instead of none (ALB does this);
without it, a shared dependency's blip removes the whole fleet.

### Why not

- A) The check as written *does* test the dependency; that's precisely the
  hazard.
- B) The database is shared — every server's check fails, not one.
- C) Load balancers only route to registered targets; they have no fallback
  path to a database.

## system-design-L1-02-load-balancing-q07

```yaml
id: system-design-L1-02-load-balancing-q07
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: order-steps
difficulty: 2
tags: [health-checks, failover, target-groups]
source: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html
last-verified: 2026-09-26
status: verified
```

### Stem

A backend instance behind a load balancer crashes and later recovers. Order
what the load balancer does.

### Steps

- A) Consecutive health checks against the instance fail
- B) The instance passes the required number of consecutive checks again
- C) The instance is marked unhealthy and new requests stop being routed to it
- D) Traffic is spread across the remaining healthy instances
- E) The instance is returned to rotation and receives traffic

### Answer

A, C, D, B, E

### Why

Health-check-driven failover is a detect → isolate → redistribute → recover
loop: failures must cross an unhealthy threshold (avoiding flapping on one
blip), traffic shifts to the healthy set, and recovery likewise requires
consecutive successes before the instance is trusted again.

## system-design-L1-02-load-balancing-q08

```yaml
id: system-design-L1-02-load-balancing-q08
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: mcq
difficulty: 2
tags: [least-conn, lb-algorithms, request-duration]
source: https://nginx.org/en/docs/http/load_balancing.html
last-verified: 2026-09-26
status: verified
```

### Stem

For which traffic pattern does `least_conn` beat plain round-robin?

### Options

- A) Requests with widely varying completion times
- B) Traffic to a single upstream server
- C) Uniform requests that all take 5 ms
- D) Traffic that must stay on one server per user

### Answer

A

### Why

Round-robin counts requests, not work: a server bogged down by slow requests
keeps receiving its equal share. `least_conn` uses active connection count as
a live proxy for load, steering new requests away from busy servers — which
only matters when request durations differ enough to skew load.

### Why not

- B) With one server there is nothing to balance.
- C) With uniform fast requests, connection counts stay nearly equal and
  least_conn converges to round-robin — no benefit.
- D) Per-user affinity is `ip_hash`/sticky sessions, a different goal
  entirely.

## system-design-L1-02-load-balancing-q09

```yaml
id: system-design-L1-02-load-balancing-q09
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: what-breaks
difficulty: 2
tags: [spof, redundancy, availability]
source: https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team removes their app-server single point of failure by putting three
servers behind one load balancer. What single point of failure remains?

### Scenario

Previously: one app server. Now: one load balancer instance in front of
three app servers. The team declares the SPOF eliminated.

### Options

- A) DNS, because fronting the pool with a load balancer means the DNS
  record must now be kept mutable and re-pointed on every topology change
- B) None — three servers guarantee availability
- C) The load balancer itself — if that one instance dies, all three healthy
  servers are unreachable
- D) The clients, since they now retry against multiple servers

### Answer

C

### Why

Redundancy was added one layer down but the entry point is still a single
box. Production setups run load balancers in redundant pairs, or use a
managed service that is replicated for you (Elastic Load Balancing creates a
load balancer node in every enabled Availability Zone) — otherwise you have
concentrated the SPOF, not removed it.

### Why not

- A) DNS didn't change; this distractor pattern-matches on "DNS is always
  the problem".
- B) Availability is bounded by the least redundant component on the request
  path, not the most.
- D) Clients talk to the LB's single address; they never see the three
  servers.

## system-design-L1-02-load-balancing-q10

```yaml
id: system-design-L1-02-load-balancing-q10
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: mcq
difficulty: 1
tags: [weights, nginx, capacity]
source: https://nginx.org/en/docs/http/load_balancing.html
last-verified: 2026-09-26
status: verified
```

### Stem

In an nginx upstream, `server big.example.com weight=3;` and
`server small.example.com;` share the pool. Out of every 4 requests, how many
go to `big`?

### Options

- A) 1
- B) 2
- C) 3
- D) All 4, with `small` as backup

### Answer

C

### Why

Weights bias the round-robin rotation proportionally: weight 3 vs the
default weight 1 means 3 of every 4 requests go to the heavier-weighted
server. Weights are how heterogeneous hardware shares one pool sensibly.

### Why not

- A) Inverts the weighting — weight raises, not lowers, a server's share.
- B) An even split ignores the weight entirely.
- D) `backup` is a separate parameter; weighting keeps both servers active.

## system-design-L1-02-load-balancing-q11

```yaml
id: system-design-L1-02-load-balancing-q11
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: what-breaks
difficulty: 2
tags: [connection-draining, deploys, in-flight-requests]
source: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-target-group-attributes.html
last-verified: 2026-09-26
status: verified
```

### Stem

An autoscaler terminates instances the moment they are deselected, with no
draining period. What breaks?

### Scenario

During scale-in, an instance serving 200 in-flight requests (some are
30-second file uploads) is deregistered from the load balancer and terminated
immediately.

### Options

- A) Nothing — the load balancer notices the severed connections and
  transparently replays each interrupted request against another healthy
  instance in the pool
- B) In-flight requests are severed mid-response — users see connection
  resets and failed uploads on every scale-in
- C) The instance refuses to terminate while connections are open
- D) New requests keep arriving at the dead instance for hours

### Answer

B

### Why

Deregistration stops *new* requests, but existing connections need time to
finish — that's what a draining/deregistration-delay window is for (ELB's
default is 300 seconds): the target stays alive, receives no new traffic, and
completes what it has. Killing the instance instantly turns every routine
scale-in into a burst of user-visible failures.

### Why not

- A) Load balancers can't safely replay requests — they don't know if the
  half-finished request had side effects.
- C) Instance termination doesn't wait for sockets unless you build that
  lifecycle hook yourself.
- D) Deregistration is fast; the failure mode is cut connections, not
  long-lived stale routing.

## system-design-L1-02-load-balancing-q12

```yaml
id: system-design-L1-02-load-balancing-q12
skill: system-design
level: L1
lesson: system-design-L1-02-load-balancing
format: order-steps
difficulty: 2
tags: [rolling-deploy, zero-downtime, draining]
source: https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to replace one app server behind a load balancer with zero
dropped requests.

### Steps

- A) Deploy the new version on the instance
- B) Deregister the instance so it stops receiving new requests
- C) Wait for in-flight requests to drain
- D) Re-register the instance with the load balancer
- E) The instance passes its initial health checks and starts receiving
  requests

### Answer

B, C, A, D, E

### Why

Zero-downtime replacement is: take it out of rotation first, let existing
work finish, then change it, then let the load balancer *prove* it healthy
before exposing users to it. A re-registered ALB target must pass its initial
health checks before it receives requests, so the health gate sits after
re-registration; deploying before deregistering serves errors during the
restart.
