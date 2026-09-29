---
lesson: linux-BR-03-io-network-what-breaks
title: "I/O & network: what breaks at scale"
skill: linux
track: networking
level: BR
status: verified
version-pin: "Linux kernel 6.x"
question-count: 20
schema: 2
updated: 2026-09-26
---

## linux-BR-03-io-network-what-breaks-q01

```yaml
id: linux-BR-03-io-network-what-breaks-q01
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: what-breaks
title: "Twenty-eight thousand doors"
intent: [refresh, polish]
difficulty: 5
tags: [ephemeral-ports, time-wait, connection-churn]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Within a minute of the traffic pattern below starting, connect() calls
begin failing. What breaks?

### Scenario

A reverse proxy opens a fresh TCP connection per request to a single
upstream IP:port at ~2,000 requests/s and closes each connection after
the response (proxy closes first). ip_local_port_range is the default
32768–60999; no connection pooling.

### Options

- A) File descriptors run out: TIME-WAIT sockets keep fds open for 60 s
- B) The upstream's accept queue overflows at this connection rate
- C) Local ports to that upstream run out: ~28k ports ÷ 60 s ≈ 470/s
- D) conntrack entries expire too slowly and throttle NAT translation

### Answer

C

### Why

The active-closing side keeps each (src IP, src port, dst IP, dst port)
tuple in TIME-WAIT for 60 s. With one destination tuple, the proxy can
have at most 28,232 ports cycling, i.e. a sustainable churn of ~470
connections/s; at 2,000/s the range exhausts in ~14 s and connect()
returns EADDRNOTAVAIL. Fixes in order of leverage: connection
reuse/pooling (removes the churn), more upstream IPs or ports
(multiplies tuples), tcp_tw_reuse=1 (outbound, timestamp-gated), or
having the upstream close first (moves TIME-WAIT to it). Even with reuse,
the range still caps *concurrent* connections to one tuple at ~28k;
only more destination tuples or pooling lift that.

### Why not

- A) After close() returns, TIME-WAIT sockets are kernel-owned
  mini-sockets with no user-space fd — the fd table is not the limit.
- B) Accept-queue pressure shows as client-side SYN retries and
  latency, not local address-assignment failures.
- D) Conntrack exhaustion drops packets and logs "table full" to
  dmesg; it cannot make local port allocation fail.

### Probe

You enable tcp_tw_reuse and the errors vanish at 2,000 req/s. What
still caps you at roughly 28k *concurrent* connections to that
upstream, and which fix removes that cap rather than the churn?

### Handle

Churn ÷ TIME-WAIT seconds must stay under the port range.

## linux-BR-03-io-network-what-breaks-q02

```yaml
id: linux-BR-03-io-network-what-breaks-q02
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: mcq
title: "The wrong timer, confidently"
intent: [refresh, polish]
trap: true
difficulty: 5
tags: [tcp-fin-timeout, time-wait, tuning-myths]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

For the proxy in the previous scenario, a teammate proposes
`net.ipv4.tcp_fin_timeout = 5` to "shrink TIME-WAIT to 5 seconds".
Which response holds up?

### Options

- A) Accept: tcp_fin_timeout is the TIME-WAIT timer, and 5 s is safe here
- B) Reject: it bounds orphaned FIN-WAIT-2; TIME-WAIT stays a fixed 60 s
- C) Accept, and pair it with tcp_tw_recycle to cover the server side too
- D) Reject: the sysctl refuses values below 30, so it would change nothing

### Answer

B

### Why

tcp_fin_timeout is "the length of time an orphaned connection will
remain in the FIN_WAIT_2 state" — a memory-protection knob for a
different state. Linux's TIME-WAIT period is a compile-time constant
(60 s; no sysctl exists for it), so the durable fixes are lifecycle
changes: pooling, tuple multiplication, tw_reuse, or shifting the
active close. Lowering fin_timeout is right when orphaned FIN-WAIT-2
sockets pile up — peers that half-close and vanish — and it protects
kernel memory, not ports.

### Why not

- A) Conflates FIN-WAIT-2 with TIME-WAIT — the myth itself.
- C) tcp_tw_recycle broke clients behind NAT and has been removed from
  the kernel; recommending it dates the advice badly.
- D) The sysctl accepts 5 without complaint (verified); it is simply the
  wrong timer.

### Probe

When *would* you lower tcp_fin_timeout, and what resource is it
actually protecting on a server whose peers frequently half-close and
vanish?

### Handle

fin_timeout bounds orphaned FIN-WAIT-2, never TIME-WAIT.

## linux-BR-03-io-network-what-breaks-q03

```yaml
id: linux-BR-03-io-network-what-breaks-q03
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: what-breaks
title: "Bigger table, same buckets"
intent: [polish]
difficulty: 5
tags: [conntrack, hash-buckets, nat-scale]
source: https://docs.kernel.org/networking/nf_conntrack-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Under peak load after this change, what degrades first?

### Scenario

An edge NAT gateway tracks ~5M concurrent flows — short-lived HTTP
plus heavy stateless DNS forwarding. After "table full" drops, ops
raises nf_conntrack_max from 262144 to 8M at runtime and changes
nothing else.

### Options

- A) Memory: 8M entries at a few hundred bytes each trigger the OOM killer
- B) The gateway starts applying syncookies to all of the forwarded flows
- C) NAT port allocations start colliding and reset established flows
- D) Lookup cost: 8M entries chained over the old, small hash table

### Answer

D

### Why

Conntrack is a hash table whose bucket count (nf_conntrack_buckets) was
sized at load time — nf_conntrack_max merely defaults to it — and does
not grow when max is raised. Each entry is hashed once per direction,
so average chain length ≈ 2 × entries/buckets, and
lookups that were O(1) become long linked-list walks executed per
packet in softirq; CPU saturates and latency climbs precisely at peak.
The fix is raising buckets alongside max, plus shrinking the table's
contents: NOTRACK the stateless DNS forwarding and tighten timeouts.
NOTRACKed flows give up stateful matching and NAT.

### Why not

- A) Entry memory is significant but static and budgetable — a
  planning line-item, not the collapse mode.
- B) Syncookies protect the host's own listening sockets; forwarded
  flows never touch that machinery.
- C) Conntrack itself prevents translation collisions while entries
  exist; that invariant is not what scale breaks.

### Probe

Which traffic classes on this gateway are safe to NOTRACK, and name
the capability those flows give up by leaving conntrack.

### Handle

Raise conntrack max without buckets and every lookup walks a chain.

## linux-BR-03-io-network-what-breaks-q04

```yaml
id: linux-BR-03-io-network-what-breaks-q04
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: mcq
title: "Loss that isn't congestion"
intent: [learn, polish]
difficulty: 5
tags: [bbr, cubic, congestion-control-choice]
source: https://github.com/torvalds/linux/blob/v6.8/net/ipv4/tcp_bbr.c
last-verified: 2026-09-26
status: verified
```

### Stem

You serve large downloads to mobile clients over paths with ~1% random
(non-congestion) loss and deep buffers, and you switched those senders
from CUBIC to BBR. Which defense of that choice holds?

### Options

- A) CUBIC reads random loss as congestion and shrinks; BBR's model does not
- B) BBR compresses payloads harder, and long mobile RTTs amplify the gain
- C) BBR opens parallel subflows that statistically mask the random loss
- D) CUBIC cannot negotiate window scaling, so its windows stay at 64 KB

### Answer

A

### Why

CUBIC's control law backs off on loss, so persistent random loss caps
throughput far below path capacity regardless of actual congestion.
BBR paces to estimated bottleneck bandwidth and minimum RTT, treating
stray loss as noise, and also avoids filling the deep buffers that
give CUBIC bufferbloat-inflated RTTs. The honest cost: BBR's probing
can take more than its share from loss-based flows sharing a congested
queue. Flip the constraints — clean low-loss internal links,
fairness-sensitive peering — and default CUBIC becomes the defensible
pick.

### Why not

- B) Congestion control never touches payload encoding; no compression
  exists to amplify.
- C) Parallel subflows are MPTCP — an entirely different mechanism and
  layer.
- D) Window scaling is a TCP option negotiated at connect, independent
  of the congestion algorithm.

### Probe

A peering partner shows you graphs of your BBR flows crowding out
their CUBIC traffic on a shared congested link. What mechanism causes
that, and does it change your deployment scope?

### Handle

Loss-based control punishes random loss; model-based pacing shrugs.

## linux-BR-03-io-network-what-breaks-q05

```yaml
id: linux-BR-03-io-network-what-breaks-q05
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: what-breaks
title: "The impossible 45 KB packet"
intent: [learn, refresh]
difficulty: 4
tags: [gro-tso, tcpdump-accuracy, offloads]
source: https://docs.kernel.org/networking/segmentation-offloads.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is actually happening in the capture below?

### Scenario

Debugging an MTU complaint, an engineer runs tcpdump on the server and
sees "impossible" 45,000-byte TCP packets. They conclude the NIC is
violating the 1500-byte MTU and escalate to the network team.

### Options

- A) tcpdump is misparsing VLAN-tagged jumbo frames as oversized packets
- B) The tap sits above GRO/TSO: buffers are merged or not yet segmented
- C) The NIC is in a loopback test mode that echoes merged buffers back
- D) The kernel fragments large writes and tcpdump reassembles them for display

### Answer

B

### Why

Packet capture hooks into the stack, not the wire: on RX it sees
post-GRO aggregates, on TX it sees pre-TSO super-segments (a veth
capture with TSO on showed 14480-byte segments on a 1500 MTU; with TSO
off, 1448). Host captures are reliable for flow, state, and payload
analysis but misleading for per-packet wire claims — sizes, counts,
pacing. For wire truth, disable the offloads during capture (at a real
CPU cost) or capture at a switch mirror/tap, which also gives honest
timing because no host scheduling sits between wire and timestamp.

### Why not

- A) A VLAN decode error shifts header fields; it cannot inflate sizes
  thirty-fold.
- C) No such default mode exists on production NICs.
- D) tcpdump displays IP fragments individually; it never reassembles
  behind your back.

### Probe

You now need trustworthy per-packet inter-arrival timing for a latency
investigation. Where do you capture, and why is "offloads off on the
host" still second-best?

### Handle

Host captures see stack buffers; only a tap sees the wire.

## linux-BR-03-io-network-what-breaks-q06

```yaml
id: linux-BR-03-io-network-what-breaks-q06
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: what-breaks
title: "Twenty thousand at the door"
intent: [refresh, polish]
difficulty: 5
tags: [accept-queue, listen-backlog, burst-sizing]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

What do the overflowed clients experience during these bursts?

### Scenario

A login service behind a mobile push system receives bursts of ~20k
connection attempts within 100 ms. Its listener has backlog 4096
(somaxconn matches) and the app drains accepts at ~5k/s.
tcp_abort_on_overflow is 0 (default).

### Options

- A) The kernel grows the accept queue for the burst; all connect, a bit late
- B) Attempts beyond the queue limit are answered with immediate RSTs
- C) All 20k connect, but the SYN queue starves other listeners on the box
- D) Overflowed attempts are dropped silently; they retry late or time out

### Answer

D

### Why

With the accept queue full, the kernel drops rather than answers. SYNs
arriving while it is full are discarded, leaving clients in SYN-SENT
retrying on their backoff; handshakes whose final ACK lands on a full
queue are dropped too, so those clients believe they are connected and
stall until retransmission recovers them. Either way the result is
multi-second tail latency or timeouts, with nothing sent back. Both
paths increment TcpExtListenOverflows and TcpExtListenDrops together.
Sizing defense: the backlog must absorb burst-minus-drain (~19.5k here,
so 4096 is undersized nearly five-fold).

### Why not

- A) The backlog is a hard cap; nothing elastic exists to expand.
- B) Nothing is sent back by default — a reproduction showed zero RSTs
  on the wire while the overflowed clients simply timed out.
- C) SYN and accept queues are per-listening-socket; there is no
  cross-listener starvation.

### Probe

Which two kernel counters prove the accept queue — not the network —
lost these clients, and why do they move in lockstep?

### Handle

A full accept queue drops in silence; clients learn by timeout.

## linux-BR-03-io-network-what-breaks-q07

```yaml
id: linux-BR-03-io-network-what-breaks-q07
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: what-breaks
title: "Cookies are not capacity"
intent: [polish]
difficulty: 5
tags: [syncookies, syn-flood, tcp-options]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks with the plan below?

### Scenario

After surviving a SYN flood thanks to tcp_syncookies=1, a team decides
to treat cookies as capacity management: "keep the SYN queue small —
cookies will absorb any overflow, attack or not."

### Options

- A) Routine spikes get degraded cookie handshakes; the small queue stays hidden
- B) Cookies add a round trip, doubling handshake latency for every client
- C) Cookies only cover IPv4, so IPv6 clients get dropped silently in bursts
- D) The cookie secret rotates each minute, resetting established connections

### Answer

A

### Why

Syncookies encode the connection's minimal state in the sequence
number, discarding what doesn't fit: full option negotiation survives
only where timestamps can carry it. The kernel documentation is
explicit that syncookies "seriously violate TCP protocol" and are not a
substitute for tuning; using them as a capacity valve converts every
legitimate burst into degraded connections while masking the real
signal. Flood versus slow accept path: a flood fills the SYN queue with
half-opens that never complete (TcpExtSyncookiesSent climbs), while a
slow app fills the accept queue with completed ones (ListenOverflows
climbs, cookies stay at zero).

### Why not

- B) The handshake remains three packets; no extra round trip exists.
- C) IPv6 syncookies are implemented; protocol coverage is not the
  flaw.
- D) Established connections never depend on the cookie secret after
  setup.

### Probe

Before touching either knob during an incident, which signals
distinguish "we are under SYN flood" from "our accept path is too
slow"?

### Handle

Syncookies are for surviving floods, not for sizing queues.

## linux-BR-03-io-network-what-breaks-q08

```yaml
id: linux-BR-03-io-network-what-breaks-q08
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: what-breaks
title: "Faster, and blind"
intent: [learn, polish]
difficulty: 5
tags: [kernel-bypass, dpdk, xdp]
source: https://doc.dpdk.org/guides/linux_gsg/linux_drivers.html
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks operationally with this migration?

### Scenario

To fix packet drops at ~3M packets/s ingest, a team moves their
service wholesale to DPDK, taking the NIC out of the kernel with a
poll-mode driver.

### Options

- A) DPDK cannot reach 3M pps on commodity NICs, so the drops will remain
- B) Nothing: DPDK is strictly faster and kernel tooling keeps working
- C) ss, tcpdump, netfilter and kernel TCP lose that NIC; poll cores spin
- D) DPDK requires jumbo frames end to end, forcing a network redesign

### Answer

C

### Why

Kernel bypass buys per-packet cost reductions by removing the kernel
— which is also the loss: the mature TCP implementation, netfilter,
observability (ss, tcpdump, counters), and the security boundary all
apply only to traffic the kernel sees, and poll-mode cores burn 100%
even when idle. XDP is the middle path this team skipped: eBPF at the
driver before SKB allocation takes the cheap drop/redirect fast path
(XDP_DROP, XDP_TX), while XDP_PASS hands normal traffic to the intact
kernel stack and its tooling.

### Why not

- A) Commodity 10/25G NICs handle far more than 3M pps under DPDK —
  raw capacity is not the objection.
- B) The tooling loss is structural: those tools observe kernel
  stack state that no longer exists for this NIC.
- D) No jumbo-frame requirement exists in DPDK.

### Probe

Sketch the XDP alternative for the same 3M pps problem: which packets
take XDP_DROP/XDP_TX, which must take XDP_PASS, and why does that
split preserve your incident tooling?

### Handle

Bypass the kernel and you bypass its tools too.

## linux-BR-03-io-network-what-breaks-q09

```yaml
id: linux-BR-03-io-network-what-breaks-q09
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: what-breaks
title: "Harmless until correlated"
intent: [refresh]
difficulty: 4
tags: [tcp-mem, buffer-sizing, memory-pressure]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

During the incident below, what failure mode did the tuning create?

### Scenario

To "fix throughput", ops raises tcp_rmem/tcp_wmem max to 128 MB
fleet-wide on API servers that each hold ~200k mostly-idle
connections. Months later, a slow-consumer incident causes tens of
thousands of sockets to buffer toward their max simultaneously.

### Options

- A) Socket memory hits tcp_mem pressure; the kernel squeezes every socket
- B) Each socket reserved 128 MB at accept time, exhausting RAM long before
- C) Autotuning ignores the raised max, so the change was cosmetic anyway
- D) Only connections opened after the sysctl change were ever affected

### Answer

A

### Why

Buffers are allocated on demand, so the fleet ran fine — until
correlated backpressure made the exposure real: per-socket max ×
concurrency dwarfed tcp_mem (the global page budget with its
min/pressure/max thresholds). Under pressure the kernel squeezes all
sockets collectively, so one incident degrades every connection on the
host. Sound sizing keys per-socket max to the actual paths'
bandwidth-delay product; a single flow that needs a huge window is
better served by a per-socket SO_RCVBUF — at the price of turning off
its receive autotuning.

### Why not

- B) Nothing is reserved up front; on-demand allocation is exactly why
  the risk stayed invisible.
- C) Auto-tuning honors the max — that is the mechanism that made the
  exposure real.
- D) tcp_mem pressure is global; it clamps old and new sockets alike.

### Probe

One of these boxes also carries a single 10 Gbit/s, 150 ms replication
stream that genuinely needs ~190 MB of window. How do you give that
one flow headroom without re-exposing the fleet — and what does
setting SO_RCVBUF explicitly cost that flow?

### Handle

Per-socket max times concurrency must fit inside tcp_mem.

## linux-BR-03-io-network-what-breaks-q10

```yaml
id: linux-BR-03-io-network-what-breaks-q10
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: what-breaks
title: "The capture lost the packets"
intent: [refresh]
difficulty: 4
tags: [tcpdump-drops, capture-fidelity, measurement]
source: https://man7.org/linux/man-pages/man1/tcpdump.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is wrong with using this capture as evidence?

### Scenario

Investigating a reported 5% packet loss, an engineer captures on the
loaded server itself. The capture is missing many packets the
application demonstrably received, and on exit tcpdump reports
`1284393 packets dropped by kernel`.

### Options

- A) The NIC dropped those packets before DMA, so they never reached the host
- B) The BPF filter sheds matching packets whenever the CPU is contended
- C) The capture buffer overflowed: the gaps are a measurement artifact
- D) The kernel deprioritizes pcap sockets under load, truncating captures

### Answer

C

### Why

"Dropped by kernel" counts packets dropped for lack of buffer space in
the OS capture mechanism before userspace consumed them — capture-path
loss, which grows precisely when the box is busiest, i.e. exactly when
you are debugging. Improve fidelity (`-B` larger buffer, tighter filter,
smaller snaplen, `-w` instead of live decode) or step off-host; better,
corroborate with counters first: TCP retransmission counters (`nstat`)
show whether loss is real, and interface or driver drop counters show
where — though neither names the flow.

### Why not

- A) Pre-host drops appear in NIC/ethtool counters and would also be
  invisible to the application — which received the packets.
- B) Filters select packets; they have no load-shedding mode that
  discards matches.
- D) No such scheduling rule exists; the bottleneck is the buffer, not
  a priority cap.

### Probe

Using only this host and no packet capture, name two counter-based
signals that would tell you whether the 5% loss is real — and what
each one cannot tell you.

### Handle

"Dropped by kernel" is capture loss, not network loss.

## linux-BR-03-io-network-what-breaks-q11

```yaml
id: linux-BR-03-io-network-what-breaks-q11
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: case-file
title: "Errno 99 at rush hour"
intent: [refresh, polish]
difficulty: 5
tags: [ephemeral-ports, time-wait, tcp-tw-reuse]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Diagnose the failure, measure it, then pick the relief that fits the
constraints.

### Scenario

A proxy opens a fresh connection per request to one upstream IP:port
and closes first. After a traffic ramp, requests fail. You reproduce it
at small scale with `ip_local_port_range = 40000 40009`,
`tcp_tw_reuse = 0` and a client that connects, sends, reads, closes.
The upstream is a single address you do not control, and the pooling
fix cannot ship until next week.

### Step 1 — the error

#### Format

read-the-output

#### Stem

What failed?

#### Output

```console
$ python3 /tmp/churn.py
request 9 ok
request 10 ok
Traceback (most recent call last):
  File "/tmp/churn.py", line 3, in <module>
    s = socket.create_connection(('127.0.0.1', 8080))
        ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/usr/lib/python3.12/socket.py", line 852, in create_connection
    raise exceptions[0]
  File "/usr/lib/python3.12/socket.py", line 837, in create_connection
    sock.connect(sa)
OSError: [Errno 99] Cannot assign requested address
```

#### Options

- A) The upstream refused the connect because its accept queue was full
- B) connect() found no free local port for this destination 4-tuple
- C) The resolver failed, so connect() received an unusable address
- D) The process ran out of file descriptors for new client sockets

#### Why

Errno 99 is EADDRNOTAVAIL: the local side could not assign an address
— here, a source port — before any packet left.

#### Why not

- A) A refusal is ECONNREFUSED, which needs a packet exchange.
- C) The address is a literal; no resolution happened.
- D) Descriptor exhaustion is errno 24, EMFILE.

### Step 2 — the measurement

#### Format

command-recall

#### Stem

Which command counts this host's TIME-WAIT sockets toward upstream
port 8080?

#### Why

The ports are held by TIME-WAIT entries on the closing side; counting
them against the range size shows the exhaustion directly.

### Step 3 — relief today

#### Format

mcq

#### Stem

Given the constraints, which change relieves the failure today?

#### Options

- A) tcp_fin_timeout=5, which shortens how long TIME-WAIT holds a port
- B) Raise somaxconn here so that more connections can queue locally
- C) tcp_tw_reuse=1, letting outbound connects reuse TIME-WAIT ports
- D) Raise the fd limit so the process can hold more sockets at once

#### Why

tw_reuse lets a new outbound connection take a port still in TIME-WAIT
when timestamps make it safe — exactly the side this proxy is on. In the
reproduction, setting it let all 12 requests through the 10-port range.

#### Why not

- A) fin_timeout bounds orphaned FIN-WAIT-2, not TIME-WAIT.
- B) somaxconn sizes listeners' accept queues; this host is the client.
- D) The failure is port assignment, not descriptors.

### Answer

1: B
2: `ss -Htan state time-wait '( dport = :8080 )' | wc -l` (accepted: without `-H`, off by one for the header; `dst :8080`)
3: C

### Why

The error names the resource (a local port), the socket count proves
TIME-WAIT is holding it, and the constraint set (no upstream change, no
code change today) leaves the client-side reuse knob as the only lever.
Pooling next week removes the churn itself, after which the knob is no
longer needed: roll it back and watch the TIME-WAIT count toward the
upstream stay flat under peak load.

### Probe

Next week's pooling fix lands. Which of today's changes do you roll
back, and what would you watch to prove the churn is really gone?

### Handle

Errno 99 on connect: the port range, not the upstream.

### Verified-output
The traceback above is verbatim; after the failure:

```
$ ss -Htan state time-wait | wc -l
10
```

With `tcp_tw_reuse = 1`, the same script printed through `request 12 ok`.
The upstream stand-in replies, then waits for the client to close first.
docker ubuntu:24.04 (--privileged, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A proxy opens a fresh connection per request to one upstream and closes
first. Your small-scale repro (`ip_local_port_range = 40000 40009`,
`tcp_tw_reuse = 0`) dies like this. What failed?

#### Code

```console
$ python3 /tmp/churn.py
request 9 ok
request 10 ok
Traceback (most recent call last):
  File "/tmp/churn.py", line 3, in <module>
    s = socket.create_connection(('127.0.0.1', 8080))
        ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^
  File "/usr/lib/python3.12/socket.py", line 852, in create_connection
    raise exceptions[0]
  File "/usr/lib/python3.12/socket.py", line 837, in create_connection
    sock.connect(sa)
OSError: [Errno 99] Cannot assign requested address
```

#### Options

- A) connect() found no free local port for this destination 4-tuple
- B) The upstream refused the connect because its accept queue was full
- C) The resolver failed, so connect() received an unusable address
- D) The process ran out of file descriptors for new client sockets

#### Answer

A

#### Why not

- B) A refusal is ECONNREFUSED, which needs a packet exchange.
- C) The address is a literal; no resolution happened.
- D) Descriptor exhaustion is errno 24, EMFILE.

#### Why

Errno 99 is EADDRNOTAVAIL: the local side could not assign an address
— here, a source port — before any packet left. The client closes
first, so each used port sits in TIME-WAIT for 60 s; ten ports to one
destination allow ten connects a minute, and the eleventh has nothing
to assign. Today's relief is `tcp_tw_reuse=1` on the proxy (outbound
reuse of TIME-WAIT ports); once connection pooling removes the churn,
roll it back and watch the TIME-WAIT count toward the upstream stay
flat at peak.

## linux-BR-03-io-network-what-breaks-q12

```yaml
id: linux-BR-03-io-network-what-breaks-q12
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: review-diff
title: "Evicting the quiet ones"
intent: [polish]
difficulty: 5
tags: [conntrack, timeouts, nat]
source: https://docs.kernel.org/networking/nf_conntrack-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a NAT gateway (nf_conntrack_tcp_loose = 0) whose clients include
database pools that idle for 20 minutes, a PR "frees table space". Which line do you block, with which
comment?

### Diff

```diff
--- a/etc/sysctl.d/70-nat-gw.conf
+++ b/etc/sysctl.d/70-nat-gw.conf
@@ -1,2 +1,3 @@
 net.netfilter.nf_conntrack_max = 1048576
+net.netfilter.nf_conntrack_tcp_timeout_established = 300
 net.netfilter.nf_conntrack_udp_timeout = 30
```

### Comments

- A) 300 s is still too long; established flows should expire in 60 s
- B) Idle pooled connections lose NAT state at 5 min and die mid-session
- C) The key is read-only at runtime, so this value is silently ignored
- D) Shorter timeouts raise per-packet lookup cost for every flow tracked

### Answer

line 5, B

### Why

The established timeout defaults to 432000 s (5 days) precisely so idle
but live TCP connections keep their state. At 300 s, a pooled connection
idle for 20 minutes loses its entry; with tcp_loose off, conntrack will
not pick up its next mid-stream packet, so NAT never translates it and
it never reaches the right peer: the session hangs until the application
times out. Keep the table small without that cost by
sending TCP keepalives more often than the timeout, applying short
timeouts only to known short-lived traffic, or NOTRACKing stateless
flows.

### Why not

- A) Shorter still makes the breakage worse, not better.
- C) The value is writable and takes effect for tracked flows.
- D) Timeouts change how long entries live, not how lookups are
  performed.

### Probe

How would you shrink this table without breaking the idle pools — and
which of those options needs no change on the gateway at all?

### Handle

Conntrack timeouts shorter than idle gaps sever live sessions.

### Launch

#### Format

debug-snippet

#### Stem

On a NAT gateway (nf_conntrack_tcp_loose = 0) whose clients include
database pools that idle for 20 minutes, a PR "frees table space".
Which review comment names the real risk?

#### Code

```diff
--- a/etc/sysctl.d/70-nat-gw.conf
+++ b/etc/sysctl.d/70-nat-gw.conf
@@ -1,2 +1,3 @@
 net.netfilter.nf_conntrack_max = 1048576
+net.netfilter.nf_conntrack_tcp_timeout_established = 300
 net.netfilter.nf_conntrack_udp_timeout = 30
```

#### Options

- A) 300 s is still too long; established flows should expire in 60 s
- B) Idle pooled connections lose NAT state at 5 min and die mid-session
- C) The key is read-only at runtime, so this value is silently ignored
- D) Shorter timeouts raise per-packet lookup cost for every flow tracked

#### Answer

B

#### Why not

- A) Shorter still makes the breakage worse, not better.
- C) The value is writable and takes effect for tracked flows.
- D) Timeouts change how long entries live, not how lookups are
  performed.

## linux-BR-03-io-network-what-breaks-q13

```yaml
id: linux-BR-03-io-network-what-breaks-q13
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: review-diff
title: "Your port, borrowed"
intent: [refresh, polish]
difficulty: 5
tags: [ephemeral-ports, port-collision, sysctl]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

The proxy hosts also run a metrics agent on 9100 and a sidecar on
15001, both started after the proxy. Which line do you block, with
which comment?

### Diff

```diff
--- a/etc/sysctl.d/60-proxy.conf
+++ b/etc/sysctl.d/60-proxy.conf
@@ -1,2 +1,2 @@
-net.ipv4.ip_local_port_range = 32768 60999
+net.ipv4.ip_local_port_range = 1024 65535
 net.ipv4.tcp_tw_reuse = 1
```

### Comments

- A) Ports below 32768 need root, so outbound connects will start failing
- B) The kernel caps the range at 60999, so the change has no effect
- C) A wider range slows every connect(), since there are more to scan
- D) The agent's 9100 or sidecar's 15001 can be taken by an outbound connect

### Answer

line 5, D

### Why

The widened range lets automatic source-port assignment pick 9100 or
15001 for an outbound connection; when the agent or sidecar starts
later, its bind() fails with the port in use. The widening is a fair
answer to port exhaustion, so keep it and add
`net.ipv4.ip_local_reserved_ports = 9100,15001`: reserved ports "will
not be used by automatic port assignments". The residual risk is the
list going stale: every service added later needs its port reserved
too, or the collision returns.

### Why not

- A) Privilege applies to binding ports below 1024; automatic source
  ports above that need none.
- B) The range accepts up to 65535; the change takes effect.
- C) More free ports make a free one easier to find, not harder.

### Probe

You keep the wide range. Which sysctl protects the service ports, and
what failure do you still risk for services added later?

### Handle

Ephemeral ranges must not overlap ports your services bind.

### Launch

#### Format

debug-snippet

#### Stem

The proxy hosts also run a metrics agent on 9100 and a sidecar on
15001, both started after the proxy. Which review comment names the
real risk in this change?

#### Code

```diff
--- a/etc/sysctl.d/60-proxy.conf
+++ b/etc/sysctl.d/60-proxy.conf
@@ -1,2 +1,2 @@
-net.ipv4.ip_local_port_range = 32768 60999
+net.ipv4.ip_local_port_range = 1024 65535
 net.ipv4.tcp_tw_reuse = 1
```

#### Options

- A) Ports below 32768 need root, so outbound connects will start failing
- B) The kernel caps the range at 60999, so the change has no effect
- C) A wider range slows every connect(), since there are more to scan
- D) The agent's 9100 or sidecar's 15001 can be taken by an outbound connect

#### Answer

D

#### Why not

- A) Privilege applies to binding ports below 1024; automatic source
  ports above that need none.
- B) The range accepts up to 65535; the change takes effect.
- C) More free ports make a free one easier to find, not harder.

## linux-BR-03-io-network-what-breaks-q14

```yaml
id: linux-BR-03-io-network-what-breaks-q14
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: predict-run
title: "Ten ports, twelve requests"
intent: [learn, polish]
trap: true
difficulty: 4
tags: [ephemeral-ports, time-wait, eaddrnotavail]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

The server waits for the client to close. Each request's socket is
closed before the next starts. What is the last line the script prints?

### Code

```console
# sysctl -w net.ipv4.ip_local_port_range="40000 40009" net.ipv4.tcp_tw_reuse=0
# cat /tmp/churn.py
import socket, time
for i in range(1, 13):
    s = socket.create_connection(('127.0.0.1', 8080))
    s.sendall(b'GET / HTTP/1.0\r\n\r\n')
    s.recv(1024)
    s.close()
    print('request', i, 'ok')
    time.sleep(0.2)
# python3 /tmp/churn.py
```

### Answer

`OSError: [Errno 99] Cannot assign requested address` (raised on the
11th connect, after `request 10 ok`)

### Why

close() does not return the port: the client closed first, so each
4-tuple sits in TIME-WAIT for 60 s. Ten ports to one destination give
ten connections per minute; the eleventh has nothing to assign. At
production scale the same arithmetic is 28,232 ports ÷ 60 s. The trap
inside the trap: the default tcp_tw_reuse=2 enables reuse for loopback
traffic, so without the explicit `=0` this localhost script passes all
12 — while a proxy talking to a remote upstream gets no such help.

### Handle

A closed socket keeps its port for the full TIME-WAIT.

### Probe

Rerun with `tcp_tw_reuse` left at its default of 2 and all 12 requests
succeed. Why, and why does that make this a misleading repro of a
production proxy?

### Verified-output
```
request 9 ok
request 10 ok
Traceback (most recent call last):
  ...
OSError: [Errno 99] Cannot assign requested address
```

Traceback frames elided; full text in q11. docker ubuntu:24.04 (--privileged, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

The server waits for the client to close. Each request's socket is
closed before the next starts. How far does the script get?

#### Code

```console
# sysctl -w net.ipv4.ip_local_port_range="40000 40009" net.ipv4.tcp_tw_reuse=0
# cat /tmp/churn.py
import socket, time
for i in range(1, 13):
    s = socket.create_connection(('127.0.0.1', 8080))
    s.sendall(b'GET / HTTP/1.0\r\n\r\n')
    s.recv(1024)
    s.close()
    print('request', i, 'ok')
    time.sleep(0.2)
# python3 /tmp/churn.py
```

#### Options

- A) `request 12 ok`, after which the script exits normally with status 0
- B) `request 10 ok`, then `ConnectionRefusedError: [Errno 111] Connection refused`
- C) `request 10 ok`, then `OSError: [Errno 99] Cannot assign requested address`
- D) `request 10 ok`, then `OSError: [Errno 24] Too many open files`

#### Answer

C

#### Why not

- A) close() does not free the port: the client closed first, so each
  4-tuple holds its port in TIME-WAIT for 60 s.
- B) A refusal needs a SYN to reach a closed port; the eleventh connect
  never gets a source port to send one from.
- D) close() releases the descriptor at once; TIME-WAIT is kernel state
  that holds a port, not an fd.

## linux-BR-03-io-network-what-breaks-q15

```yaml
id: linux-BR-03-io-network-what-breaks-q15
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: predict-run
title: "Backlog four, plus one"
intent: [refresh, polish]
trap: true
difficulty: 4
tags: [accept-queue, listen-backlog, burst-sizing]
source: https://man7.org/linux/man-pages/man2/listen.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Ten clients hit a listener that never calls accept(). What does the
script print?

### Code

```python
import socket, threading
srv = socket.socket()
srv.bind(('127.0.0.1', 8500))
srv.listen(4)                     # never calls accept()
ok = []
def client():
    try:
        socket.create_connection(('127.0.0.1', 8500), timeout=2)
        ok.append(1)
    except OSError:
        pass
threads = [threading.Thread(target=client) for _ in range(10)]
for t in threads: t.start()
for t in threads: t.join()
print(len(ok), 'of 10 connected')
```

### Answer

`5 of 10 connected`

### Why

A completed handshake waits in the accept queue until the app calls
accept(), so "connected" needs no accept at all — but only as far as
the queue reaches. Linux lets it hold one more than the backlog before
treating it as full; the other five SYNs are dropped and their clients
time out. Sizing a burst is therefore backlog versus arrivals minus
drain, whatever the app's accept speed feels like. The five "winners"
fare worse in one way: their requests are ACKed by the kernel and then
sit unread until the app accepts, so they hang on a connection they
believe is healthy, where the losers at least got a clear timeout.

### Handle

Connected means queued, not accepted; the queue holds backlog + 1.

### Probe

The five that "connected" send a request and wait. What do they
experience, and how is that worse for them than the five that timed
out?

### Verified-output
```
5 of 10 connected
```

docker ubuntu:24.04 (--privileged, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

Ten clients hit a listener that never calls accept(). What does the
script print?

#### Code

```python
import socket, threading
srv = socket.socket()
srv.bind(('127.0.0.1', 8500))
srv.listen(4)                     # never calls accept()
ok = []
def client():
    try:
        socket.create_connection(('127.0.0.1', 8500), timeout=2)
        ok.append(1)
    except OSError:
        pass
threads = [threading.Thread(target=client) for _ in range(10)]
for t in threads: t.start()
for t in threads: t.join()
print(len(ok), 'of 10 connected')
```

#### Options

- A) `5 of 10 connected`
- B) `4 of 10 connected`
- C) `0 of 10 connected`
- D) `10 of 10 connected`

#### Answer

A

#### Why not

- B) The backlog is not an exact seat count: Linux lets the queue hold
  one more than the backlog before treating it as full.
- C) The kernel completes the handshake and parks it in the accept
  queue; connecting never waited for accept().
- D) The queue is bounded; once it is full the remaining SYNs are
  dropped and those clients time out after 2 s.

## linux-BR-03-io-network-what-breaks-q16

```yaml
id: linux-BR-03-io-network-what-breaks-q16
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: tap-line
title: "Blame the line that connects"
intent: [polish]
trap: true
difficulty: 4
tags: [connection-churn, http-client, ephemeral-ports]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Under load this client dies with `OSError: [Errno 99]`, and the
traceback points at `conn.request`. Which line is the real design flaw?

### Code

```python
import http.client

def fetch(path):
    conn = http.client.HTTPConnection('127.0.0.1', 8080)
    conn.request('GET', path)
    body = conn.getresponse().read()
    conn.close()
    return body

for i in range(12):
    fetch('/')
print('all 12 fetched')
```

### Bug

a new connection per call — every request pays a handshake and leaves a
TIME-WAIT port behind

### Answer

4

### Why

HTTPConnection connects lazily, so the connect failure surfaces inside
`conn.request` on line 5 — but line 4 is the decision that creates a
fresh connection per request. Creating the connection once and reusing
it (or a pool) removes the churn, and with it the TIME-WAIT pile-up that
exhausts the port range. The price: a long-lived connection can be
closed by the server or a middlebox while idle, so the client must
detect a dead connection and reconnect-and-retry idempotent requests.

### Why not

- Line 5 is where the traceback points, because that is where the lazy
  connect actually happens.
- Line 7 is tempting because the active close creates the TIME-WAIT,
  but closing is correct hygiene; the flaw is needing a close per
  request.

### Handle

Tracebacks show where it failed, not where it was decided.

### Probe

You hoist the connection out of `fetch`. What new failure mode must the
client now handle that the per-call version never saw?

### Verified-output
Same 10-port range and `tcp_tw_reuse = 0`:

```
Traceback (most recent call last):
  File "/tmp/fetch.py", line 9, in <module>
    fetch('/')
  File "/tmp/fetch.py", line 4, in fetch
    conn.request('GET', path)
  ...
OSError: [Errno 99] Cannot assign requested address
```

Standard-library frames elided. docker ubuntu:24.04 (--privileged, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Under load this client dies with `OSError: [Errno 99]`, and the
traceback points at `conn.request`. What is the real design flaw?

#### Code

```python
import http.client

def fetch(path):
    conn = http.client.HTTPConnection('127.0.0.1', 8080)
    conn.request('GET', path)
    body = conn.getresponse().read()
    conn.close()
    return body

for i in range(12):
    fetch('/')
print('all 12 fetched')
```

#### Options

- A) Line 5: `conn.request` connects with no retry, so one busy port fails the call
- B) Line 7: `conn.close()` makes this side the active closer; skip it to avoid TIME-WAIT
- C) Line 4: every call builds a new connection, so each request burns a fresh port
- D) Line 10: twelve back-to-back fetches outrun the range; pace the loop with a sleep

#### Answer

C

#### Why not

- A) Line 5 is where the lazy connect happens, so the traceback points
  there; retrying cannot conjure a port the range no longer has.
- B) Closing is correct hygiene — skipping it leaks the socket; the
  flaw is needing a close per request at all.
- D) The loop is just the workload; pacing only hides the problem while
  every call still churns a new connection.

## linux-BR-03-io-network-what-breaks-q17

```yaml
id: linux-BR-03-io-network-what-breaks-q17
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: read-the-output
title: "The queue that cookies can't help"
intent: [learn, refresh]
difficulty: 4
tags: [nstat, accept-queue, syncookies]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Right after a push burst, with tcp_syncookies=1, you read these
counters. Which queue lost the clients?

### Output

```console
$ nstat -az TcpExtListenOverflows TcpExtListenDrops TcpExtSyncookiesSent TcpExtTCPReqQFullDrop TcpExtTCPReqQFullDoCookies
#kernel
TcpExtSyncookiesSent            0                  0.0
TcpExtListenOverflows           10                 0.0
TcpExtListenDrops               10                 0.0
TcpExtTCPReqQFullDoCookies      0                  0.0
TcpExtTCPReqQFullDrop           0                  0.0
```

### Options

- A) The SYN queue: half-open requests overflowed and cookies failed
- B) The accept queue: arriving handshakes found it already full
- C) The NIC ring: packets died before the kernel processed them
- D) The network: upstream loss made clients give up on connecting

### Answer

B

### Why

ListenOverflows and ListenDrops count handshakes dropped because the
listener's accept queue was full. Every SYN-queue counter — cookies
sent, request-queue drops — sits at zero, so half-open capacity never
ran out and cookies had nothing to do: they protect the SYN queue, not
the accept queue. What would have saved these clients is accept-queue
capacity: a larger listen() backlog (with somaxconn to match) and an
app that accepts faster than bursts arrive.

### Why not

- A) A SYN-queue overflow would move TCPReqQFullDrop or
  TCPReqQFullDoCookies/SyncookiesSent.
- C) NIC ring drops never reach TCP counters; they live in driver
  statistics.
- D) Network loss does not increment listen-overflow counters, which
  are local drop decisions.

### Probe

SyncookiesSent stays 0 although tcp_syncookies=1. Why didn't cookies
save these clients, and what would have?

### Handle

ListenOverflows means a full accept queue; cookies can't help.

### Verified-output
Produced by q15's script (listen(4), ten clients, no accept); `nstat
-n` reset the history first. Output verbatim.

docker ubuntu:24.04 (--privileged, iproute2 6.1.0 nstat), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Right after a push burst, with tcp_syncookies=1, you read these
counters. Which queue lost the clients?

#### Code

```console
$ nstat -az TcpExtListenOverflows TcpExtListenDrops TcpExtSyncookiesSent TcpExtTCPReqQFullDrop TcpExtTCPReqQFullDoCookies
#kernel
TcpExtSyncookiesSent            0                  0.0
TcpExtListenOverflows           10                 0.0
TcpExtListenDrops               10                 0.0
TcpExtTCPReqQFullDoCookies      0                  0.0
TcpExtTCPReqQFullDrop           0                  0.0
```

#### Options

- A) The SYN queue: half-open requests overflowed and cookies failed
- B) The accept queue: arriving handshakes found it already full
- C) The NIC ring: packets died before the kernel processed them
- D) The network: upstream loss made clients give up on connecting

#### Answer

B

#### Why not

- A) A SYN-queue overflow would move TCPReqQFullDrop or
  TCPReqQFullDoCookies/SyncookiesSent.
- C) NIC ring drops never reach TCP counters; they live in driver
  statistics.
- D) Network loss does not increment listen-overflow counters, which
  are local drop decisions.

## linux-BR-03-io-network-what-breaks-q18

```yaml
id: linux-BR-03-io-network-what-breaks-q18
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: same-or-not
title: "Can't reproduce on localhost"
intent: [polish]
trap: true
difficulty: 5
tags: [tcp-tw-reuse, loopback, reproduction]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate's localhost repro of the proxy's port exhaustion "doesn't
reproduce". Same q14 script, two settings: same result or not?

### Code A

```console
sysctl -w net.ipv4.ip_local_port_range="40000 40009" net.ipv4.tcp_tw_reuse=0
python3 /tmp/churn.py
```

### Code B

```console
sysctl -w net.ipv4.ip_local_port_range="40000 40009" net.ipv4.tcp_tw_reuse=2
python3 /tmp/churn.py
```

### Answer

different — line 1 (`tcp_tw_reuse=0` versus the default `2`)

### Why

tcp_tw_reuse=2, the default, enables reuse for loopback traffic only.
The repro talks to 127.0.0.1, so B quietly reuses TIME-WAIT ports and
all 12 requests pass, while A fails on the 11th. The production proxy
talks to a remote upstream, where the default does nothing — the repro
has to switch reuse off (or leave loopback) to be faithful. Loopback
also has near-zero RTT and no middleboxes, so connection lifetimes,
churn rates and NAT state all differ from the real path.

### Handle

Default tw_reuse covers loopback only; localhost repros lie.

### Probe

Besides tw_reuse, what else differs between a localhost repro and the
production path that could hide or exaggerate port exhaustion?

### Verified-output
```
-- A (tcp_tw_reuse = 0)
request 10 ok
OSError: [Errno 99] Cannot assign requested address
time-wait: 10
-- B (tcp_tw_reuse = 2)
request 10 ok
request 11 ok
request 12 ok
time-wait: 5
```

Last lines of each run (A's traceback frames cut). docker ubuntu:24.04 (--privileged, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

A teammate's localhost repro of the proxy's port exhaustion "doesn't
reproduce". How does each run end?

#### Code

```console
# churn.py: 12 sequential connects to 127.0.0.1:8080, client closes first
# run A, fresh host:
sysctl -w net.ipv4.ip_local_port_range="40000 40009" net.ipv4.tcp_tw_reuse=0
python3 /tmp/churn.py
# run B, fresh host:
sysctl -w net.ipv4.ip_local_port_range="40000 40009" net.ipv4.tcp_tw_reuse=2
python3 /tmp/churn.py
```

#### Options

- A) Both runs die with Errno 99 right after `request 10 ok`; the setting changes nothing
- B) Run A dies with Errno 99 after `request 10 ok`; run B reaches `request 12 ok`
- C) Both runs reach `request 12 ok`, since each port is closed before the next connect
- D) Run A reaches `request 12 ok`; run B dies with Errno 99 after `request 10 ok`

#### Answer

B

#### Why not

- A) The default 2 enables reuse for loopback traffic, and this script
  talks to 127.0.0.1 — so run B reuses TIME-WAIT ports.
- C) With reuse off, close() leaves each port in TIME-WAIT for 60 s;
  ten ports allow ten connects a minute.
- D) Reversed: 0 disables reuse, while 2 (the default) enables it for
  loopback only.

## linux-BR-03-io-network-what-breaks-q19

```yaml
id: linux-BR-03-io-network-what-breaks-q19
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: version-shift
title: "The runbook from 2016"
intent: [refresh]
min-version: "Linux 4.12"
difficulty: 4
tags: [tcp-tw-recycle, time-wait, nat]
source: https://github.com/torvalds/linux/commit/4396e46187ca5070219b81773c4e65088dac50cc
last-verified: 2026-09-26
status: verified
```

### Stem

An old runbook says "enable tcp_tw_recycle to clear TIME-WAIT fast".
What happens when you apply it on a kernel 6.x host?

### Scenario

The runbook's file, applied with `sysctl -p`:

```
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_tw_recycle = 1
net.ipv4.tcp_fin_timeout = 30
```

### Options

- A) It works, but only for connections that carry TCP timestamps
- B) It applies silently and breaks clients behind NAT, as it always did
- C) It is an alias for tcp_tw_reuse now, so sysctl maps the key across
- D) The key no longer exists: sysctl errors on it and applies the rest

### Answer

D

### Why

The knob was deleted (`tcp: remove tcp_tw_recycle`): it had always
broken clients behind NAT, whose per-destination timestamps are not
monotonic, and once timestamps were randomized per connection it broke
for everyone. Removal rather than repair followed because the feature's
core assumption was gone. sysctl reports `cannot stat` for the key,
applies the other lines, and exits 1.

### Why not

- A) Nothing can work through a key the kernel no longer has.
- B) That was the behavior before removal; now it fails loudly.
- C) No alias exists; tw_reuse is a separate, outbound-only mechanism.

### Probe

Why was tcp_tw_recycle removed rather than fixed — what assumption did
timestamp randomization break?

### Handle

tw_recycle is gone; its NAT breakage is why.

### Launch

#### Format

what-breaks

#### Stem

An old runbook says "enable tcp_tw_recycle to clear TIME-WAIT fast".
What happens when you apply it on a kernel 6.x host?

#### Scenario

The runbook's file, applied with `sysctl -p`:

```
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_tw_recycle = 1
net.ipv4.tcp_fin_timeout = 30
```

#### Options

- A) It works, but only for connections that carry TCP timestamps
- B) It applies silently and breaks clients behind NAT, as it always did
- C) It is an alias for tcp_tw_reuse now, so sysctl maps the key across
- D) The key no longer exists: sysctl errors on it and applies the rest

#### Answer

D

#### Why not

- A) Nothing can work through a key the kernel no longer has.
- B) That was the behavior before removal; now it fails loudly.
- C) No alias exists; tw_reuse is a separate, outbound-only mechanism.

### Verified-output
```
net.ipv4.tcp_tw_reuse = 1
sysctl: cannot stat /proc/sys/net/ipv4/tcp_tw_recycle: No such file or directory
net.ipv4.tcp_fin_timeout = 30
rc=1
```

docker ubuntu:24.04 (--privileged, procps sysctl), kernel 6.8.0-134-generic (Lima VM k6)

## linux-BR-03-io-network-what-breaks-q20

```yaml
id: linux-BR-03-io-network-what-breaks-q20
skill: linux
level: BR
lesson: linux-BR-03-io-network-what-breaks
format: critique
title: "Free cookies are never free"
intent: [learn]
difficulty: 4
tags: [syncookies, tcp-options, syn-queue]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Three colleagues defend keeping tcp_syncookies=1 on a public login
service. Which explanation is conceptually wrong?

### Explanations

- A) "A cookie encodes the connection request in the SYN-ACK's sequence
  number, so the server holds no half-open state for it."
- B) "Cookie handshakes are full-fidelity — window scaling and SACK
  always survive — so running on cookies full-time costs nothing."
- C) "Cookies engage when a listener's SYN queue overflows; they do
  nothing when the accept queue is the one that is full."

### Answer

B

### Why

The kernel documentation warns that syncookies "seriously violate TCP
protocol" and do not allow TCP extensions: options survive only as far
as timestamps can carry them, so cookie-mode connections can lose
window scaling and SACK. Cookies are a flood-survival fallback, not a
free capacity valve. A and C are correct: no half-open state is held,
and accept-queue overflow is outside their reach (q17's counters show
exactly that). The routine-load tell is TcpExtSyncookiesSent climbing at
ordinary daily peaks, with no flood of never-completed half-opens behind
it.

### Probe

What signal tells you cookies are firing during routine load rather
than during an attack?

### Handle

Cookies trade TCP options for survival; never free.

### Launch

#### Format

mcq

#### Stem

Four colleagues defend keeping tcp_syncookies=1 on a public login
service. Which explanation is conceptually wrong?

#### Options

- A) "A cookie encodes the connection request in the SYN-ACK's sequence
  number, so the server holds no half-open state for it."
- B) "Cookies engage when a listener's SYN queue overflows; they do
  nothing when the accept queue is the one that is full."
- C) "Cookies are a flood fallback: if they fire under legitimate peak
  load, tune the SYN backlog rather than lean on them."
- D) "Cookie handshakes keep window scaling and SACK intact, so letting
  cookies absorb daily peaks is free extra capacity."

#### Answer

D

#### Why not

- A) Accurate: the request travels in the SYN-ACK's sequence number,
  which is exactly why no half-open entry is kept.
- B) Accurate: cookies protect the SYN queue only; accept-queue
  overflow is outside their reach.
- C) Accurate: the kernel docs say cookies must not be used to help
  loaded servers stand against a legal connection rate, and point at
  tcp_max_syn_backlog instead.

#### Why

The kernel documentation warns that syncookies "seriously violate TCP
protocol" and do not allow TCP extensions: options survive only as far
as timestamps can carry them, so cookie-mode connections can lose
window scaling and SACK. Cookies are a flood-survival fallback, not a
free capacity valve. The routine-load tell is TcpExtSyncookiesSent
climbing at ordinary daily peaks, with no flood of never-completed
half-opens behind it.
