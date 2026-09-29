---
lesson: linux-L3-06-network-troubleshooting
title: "Network troubleshooting"
skill: linux
track: networking
level: L3
status: verified
version-pin: "Linux kernel 6.x"
question-count: 21
schema: 2
updated: 2026-09-26
---

## linux-L3-06-network-troubleshooting-q01

```yaml
id: linux-L3-06-network-troubleshooting-q01
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: case-file
title: "Four floors, one outage"
intent: [refresh]
difficulty: 3
tags: [layered-triage, methodology, iproute2]
source: https://docs.kernel.org/networking/operstates.html
last-verified: 2026-09-25
status: verified
```

### Stem

Work one incident bottom-up. Each step hands you real command output or
asks for your next move; clear a layer before trusting anything above it.

### Scenario

Host `app-7` cannot reach the internal API at `api.internal.example`
(203.0.113.20:443). Other hosts on the same segment connect fine. You
have a root shell on `app-7`.

### Step 1 — link

#### Format

read-the-output

#### Stem

Bottom of the stack first. What has this read established?

#### Output

```console
$ ip link show eth0
2: eth0@if7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DEFAULT group default qlen 1000
    link/ether 3a:af:0f:66:fc:e6 brd ff:ff:ff:ff:ff:ff link-netnsid 0
```

#### Options

- A) `state UP` on its own proves the carrier; the LOWER_UP flag merely reports driver readiness
- B) The default gateway must be reachable, because the interface completed its negotiation
- C) Nothing yet — carrier can only be read reliably with ethtool, not from ip link flags
- D) Admin state is UP and carrier is present (LOWER_UP); the link layer is cleared

#### Why

`UP` is the administrative state (someone ran `ip link set eth0 up`);
`LOWER_UP` reports L1 carrier on the lower layer. Both present means
frames can physically leave and arrive — exactly what this step needed.

#### Why not

- A) Reverses the two flags: `state UP` is administrative intent, LOWER_UP
  is the carrier fact.
- B) Conflates link state with reachability; a live link says nothing
  about addressing or routing above it.
- C) ethtool shows more detail (speed, duplex), but LOWER_UP is the
  kernel's own carrier flag — reliable and script-friendly.

### Step 2 — routing

#### Format

read-the-output

#### Stem

Routing next. What does this output establish — and not establish?

#### Output

```console
$ ip route get 203.0.113.20
203.0.113.20 via 192.168.215.1 dev eth0 src 192.168.215.2 uid 0 
    cache 
```

#### Options

- A) The gateway 192.168.215.1 is alive and forwarding traffic, since route get probes the next hop
- B) 203.0.113.20 is reachable end to end; the kernel confirmed the whole path in `cache`
- C) The kernel picks the default route via 192.168.215.1 — local routing cleared, nothing more
- D) The src field 192.168.215.2 means source NAT is being applied on the way out

#### Why

`ip route get` performs a real routing decision — table plus policy
rules — and prints the selected next hop, device and source address. It
never sends a probe: it proves the local routing layer can pick a path,
not that the path works.

#### Why not

- A) No packet is emitted; a dead gateway produces the same output.
- B) `cache` refers to the local route cache entry, not to any
  end-to-end confirmation.
- D) `src` is the source address the kernel would stamp on the packet —
  address selection, not NAT.

### Step 3 — name resolution

#### Format

command-recall

#### Stem

Other hosts resolve `api.internal.example` to 203.0.113.20. Which
command checks the name on this host through the same lookup chain
applications use — nsswitch order, `/etc/hosts` included — rather than
querying a DNS server directly?

#### Why

`getent hosts` walks the libc/NSS chain exactly like an application's
resolver call, so it catches problems dig never sees: a poisoned
`/etc/hosts` entry, a broken nsswitch.conf order, a missing search
domain. dig and nslookup talk straight to a DNS server and bypass all
of it.

### Step 4 — policy

#### Format

what-breaks

#### Scenario

Link, routing and resolution all check out, yet
`curl https://api.internal.example/healthz` times out during connect
from this host — and only from this host.

#### Stem

Which layer do you interrogate next, and why?

#### Options

- A) Name resolution again, because a stale negative DNS cache entry could outlive getent
- B) Packet policy — a host or path firewall dropping this traffic; read the nft ruleset
- C) Layer 1 again — the link is probably flapping under load; re-check carrier with ethtool
- D) The API service itself is down, and the health endpoint simply has not noticed yet

#### Why

Every layer below has been positively verified, and a connect timeout
with working lower layers is the signature of packets being silently
dropped — which is what packet filters do. `nft list ruleset` shows the
complete in-kernel policy regardless of which frontend wrote it.

#### Why not

- A) getent just returned the right address through the full chain; a
  negative cache would have failed that check too.
- C) LOWER_UP was verified and nothing suggests instability; flapping
  would also hit other traffic, not one destination.
- D) Other hosts connect fine, so the service is answering.

### Answer

1: D
2: C
3: `getent hosts api.internal.example` (accepted: `getent ahosts api.internal.example`)
4: B

### Why

Each layer depends on those below: no address matters on a dead link,
no route works without an address, DNS results are moot if routing is
broken, and firewall or service checks only make sense once packets can
reach the host at all. Bottom-up ordering eliminates whole failure
classes per step instead of guessing at the top.

### Handle

Clear each layer before trusting anything built on it.

### Verified-output

Outputs in Steps 1 and 2 are pasted verbatim from a real run of
`ip link show eth0` and `ip route get 203.0.113.20`:

```console
2: eth0@if7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DEFAULT group default qlen 1000
    link/ether 3a:af:0f:66:fc:e6 brd ff:ff:ff:ff:ff:ff link-netnsid 0
203.0.113.20 via 192.168.215.1 dev eth0 src 192.168.215.2 uid 0 
    cache 
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

what-breaks

#### Stem

You worked this outage bottom-up and every lower layer checked out.
Which layer do you interrogate next, and why?

#### Scenario

Host `app-7` cannot reach `api.internal.example` (203.0.113.20:443);
other hosts on the same segment connect fine. So far: `ip link show
eth0` shows `UP,LOWER_UP`; `ip route get 203.0.113.20` picks the
default gateway; `getent hosts api.internal.example` returns
203.0.113.20. Yet `curl https://api.internal.example/healthz` times out
during connect — only from this host.

#### Options

- A) Name resolution again, because a stale negative DNS cache entry could outlive getent
- B) Layer 1 again — the link is probably flapping under load; re-check carrier with ethtool
- C) The API service itself is down, and the health endpoint simply has not noticed yet
- D) Packet policy — a host or path firewall dropping this traffic; read the nft ruleset

#### Answer

D

#### Why not

- A) getent just returned the right address through the full chain; a
  negative cache would have failed that check too.
- B) LOWER_UP was verified and nothing suggests instability; flapping
  would also hit other traffic, not one destination.
- C) Other hosts connect fine, so the service is answering.

#### Why

Every layer below has been positively verified, and a connect timeout
with working lower layers is the signature of packets being silently
dropped — which is what packet filters do. `nft list ruleset` shows the
complete in-kernel policy regardless of which frontend wrote it.

## linux-L3-06-network-troubleshooting-q02

```yaml
id: linux-L3-06-network-troubleshooting-q02
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: read-the-output
title: "Dropped, not damaged"
intent: [refresh]
difficulty: 4
tags: [interface-counters, drops, ip-stats]
source: https://docs.kernel.org/networking/statistics.html
last-verified: 2026-09-25
status: verified
```

### Stem

During a complaint window you read eth0 twice, moments apart. RX
`dropped` is climbing while `errors` stays 0. What does that
combination indicate?

### Output

```console
$ ip -s link show eth0    # first read
2: eth0@if7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DEFAULT group default qlen 1000
    link/ether 3a:af:0f:66:fc:e6 brd ff:ff:ff:ff:ff:ff link-netnsid 0
    RX:  bytes packets errors dropped  missed   mcast
           144       2      0       0       0       0
    TX:  bytes packets errors dropped carrier collsns
            90       1      0       0       0       0

$ ip -s link show eth0    # second read, moments later
2: eth0@if7: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP mode DEFAULT group default qlen 1000
    link/ether 3a:af:0f:66:fc:e6 brd ff:ff:ff:ff:ff:ff link-netnsid 0
    RX:  bytes packets errors dropped  missed   mcast
        370552    5007      0    5000       0       0
    TX:  bytes packets errors dropped carrier collsns
           266       3      0       0       0       0
```

### Options

- A) Intact frames the host itself discarded — buffering limits or a protocol nobody wanted
- B) Frames corrupted in transit and failing CRC checks, pointing at cabling or the far NIC
- C) Drops happening on the upstream switch, mirrored into this host's counters by the driver
- D) TCP retransmissions on a lossy path, double-counted by the interface as dropped packets

### Answer

A

### Why

The kernel's interface statistics split arrival problems in two:
`errors` counts frames that arrived damaged (CRC, framing, length),
while `dropped` counts good frames the host itself discarded — out of
buffer space, out of memory, or carrying a protocol no handler wanted.
Note RX `packets` grew by ~5,000 too: the frames arrived fine and were
then thrown away. Zero errors with rising drops points at host-side
receive handling, not cabling or the far end.

### Why not

- B) Corrupted frames increment `errors`, which is pinned at zero here.
- C) Packets dropped elsewhere never reach this host and cannot appear
  in its counters — each device counts only what it saw.
- D) Retransmissions are TCP-layer statistics (`nstat`), invisible to
  interface counters.

### Handle

errors counts damaged frames; dropped counts intact frames the host discarded.

### Deeper

Which column would rise instead if frames arrived damaged? — `errors`:
CRC, framing and length failures land there before `dropped` is ever
touched.

### Verified-output

The 5,000 drops were produced by sending 5,000 frames with an
unregistered ethertype (0x88b5) into a veth interface in a network
namespace — "a protocol nobody wanted". Final counters, verbatim:

```console
    RX:  bytes packets errors dropped  missed   mcast
        370552    5007      0    5000       0       0
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

During a complaint window you read eth0 twice, moments apart. RX
`dropped` is climbing while `errors` stays 0. What does that
combination indicate?

#### Code

```console
$ ip -s link show eth0    # first read
    RX:  bytes packets errors dropped  missed   mcast
           144       2      0       0       0       0
$ ip -s link show eth0    # second read, moments later
    RX:  bytes packets errors dropped  missed   mcast
        370552    5007      0    5000       0       0
```

#### Options

- A) Intact frames the host itself discarded — buffering limits or a protocol nobody wanted
- B) Frames corrupted in transit and failing CRC checks, pointing at cabling or the far NIC
- C) Drops happening on the upstream switch, mirrored into this host's counters by the driver
- D) TCP retransmissions on a lossy path, double-counted by the interface as dropped packets

#### Answer

A

#### Why not

- B) Corrupted frames increment `errors`, which is pinned at zero here.
- C) Packets dropped elsewhere never reach this host and cannot appear
  in its counters — each device counts only what it saw.
- D) Retransmissions are TCP-layer statistics (`nstat`), invisible to
  interface counters.

## linux-L3-06-network-troubleshooting-q03

```yaml
id: linux-L3-06-network-troubleshooting-q03
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: mcq
title: "Death by decrement"
intent: [learn, refresh]
difficulty: 3
tags: [traceroute, ttl, icmp]
source: https://man7.org/linux/man-pages/man8/traceroute.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

How does traceroute discover the routers along a path?

### Options

- A) It sets the record-route option on its echo requests and reads the path from the header
- B) It queries each router's management interface hop by hop as its probes pass through
- C) It sends probes with increasing TTL and maps hops from the ICMP Time Exceeded replies
- D) It walks the local routing table recursively until every hop's next hop is resolved

### Answer

C

### Why

traceroute sends probes with TTL 1, 2, 3, …; each router that
decrements TTL to zero discards the probe and returns ICMP Time
Exceeded, revealing its address. The destination itself answers the
final probe (port-unreachable or echo reply), terminating the trace.

### Why not

- A) The IP record-route option is rarely honored and is not the
  mechanism (it exists as `ping -R`, largely dead on the internet).
- B) Routers are never queried directly; they reveal themselves only by
  their ICMP errors.
- D) The local table knows only the first hop — the rest of the path
  lives in other routers' tables.

### Handle

Every TTL expiry makes a router confess with Time Exceeded.

## linux-L3-06-network-troubleshooting-q04

```yaml
id: linux-L3-06-network-troubleshooting-q04
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: mcq
title: "The hop that cried loss"
intent: [refresh, polish]
trap: true
difficulty: 4
tags: [mtr, icmp-rate-limiting, packet-loss]
source: https://manpages.ubuntu.com/manpages/noble/man8/mtr.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

An mtr report shows 30% loss at hop 4 but 0% loss at the destination.
How should hop 4's number be read?

### Options

- A) Hop 4 is dropping 30% of all transit traffic; the path needs rerouting around that router
- B) Hop 4 deprioritizes ICMP replies; loss that vanishes by the final hop is not path loss
- C) The loss sits on the return path, which is why it shows up only in hop 4's own row
- D) mtr has not sent enough probes for the intermediate rows to be statistically valid

### Answer

B

### Why

Routers rate-limit and deprioritize control-plane work like generating
Time Exceeded replies, so a hop can ignore probes while forwarding
transit traffic perfectly. Real forwarding loss at hop 4 would
propagate to every subsequent hop, including the destination. The
destination row is the ground truth for end-to-end loss.

### Why not

- A) Genuine loss at a hop shows at all later hops too; a clean final
  row rules it out.
- C) Return-path problems would also affect replies from later hops and
  the destination, not hop 4 alone.
- D) Sample size affects noise, not this systematic pattern; mtr's
  continuous probing accumulates plenty of samples.

### Handle

Routers deprioritize replying; only destination-row loss is real path loss.

### Deeper

How would real loss at hop 4 look? — Roughly the same loss percentage
on every row after hop 4, destination included.

## linux-L3-06-network-troubleshooting-q05

```yaml
id: linux-L3-06-network-troubleshooting-q05
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: read-the-output
title: "Accepted, then dropped anyway"
intent: [learn]
trap: true
difficulty: 4
tags: [nftables, base-chains, verdicts]
source: https://www.netfilter.org/projects/nftables/manpage.html
last-verified: 2026-09-25
status: verified
```

### Stem

Connections to port 8080 on this host time out. A teammate points at
the svc-allow table: "we accept 8080 right there — and its counter is
even incrementing." Why do connections still die?

### Output

```console
$ nft list ruleset
table inet filter {
	chain input {
		type filter hook input priority filter; policy accept;
		tcp dport 8080 counter packets 6 bytes 360 drop comment "temp block 2026-08 pentest"
	}
}
table inet svc-allow {
	chain input {
		type filter hook input priority filter - 5; policy accept;
		tcp dport 8080 counter packets 6 bytes 360 accept
	}
}
```

### Options

- A) accept ends only svc-allow's evaluation; filter's input chain still runs and drops
- B) Only one input chain can give a verdict, and filter's priority means it overrides svc-allow
- C) Table filter was created first, and creation order decides which table's verdict stands
- D) inet-family tables only match IPv6, so the IPv4 handshake never reaches the accept rule

### Answer

A

### Why

Every base chain hooked at input sees the packet, in priority order
(lower number first — svc-allow's `filter - 5` runs before filter).
Both counters sitting at the same 6 packets is the proof: each SYN was
accepted in svc-allow, then traversed filter's chain and died on the
drop. accept is final only for its own chain's evaluation; drop in any
base chain is final for the packet.

### Why not

- B) There is no single-verdict election; all base chains at a hook run
  in sequence, and both counters incrementing shows exactly that.
- C) Creation order is irrelevant; hook priority orders chains, and
  even running first did not save the packet.
- D) The inet family matches both IPv4 and IPv6 — and the accept
  counter proves the IPv4 SYNs did reach the rule.

### Handle

Every base chain sees the packet; one drop outvotes any accept.

### Deeper

Would giving svc-allow a later priority than filter change anything? —
No for accepts, everything for the counter: the drop ends the packet,
so svc-allow's rule would simply never match (see the variant).

### Verified-output

Ruleset above is verbatim from a real run: rules were installed with
nft, then three connection attempts to 127.0.0.1:8080 all timed out
while both counters advanced to 6 packets in lockstep.

```console
attempt 1 rc=124
attempt 2 rc=124
attempt 3 rc=124
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

Connections to port 8080 on this host time out. A teammate points at
the svc-allow table: "we accept 8080 right there — and its counter is
even incrementing." Why do connections still die?

#### Code

```console
$ nft list ruleset
table inet filter {
	chain input {
		type filter hook input priority filter; policy accept;
		tcp dport 8080 counter packets 6 bytes 360 drop comment "temp block 2026-08 pentest"
	}
}
table inet svc-allow {
	chain input {
		type filter hook input priority filter - 5; policy accept;
		tcp dport 8080 counter packets 6 bytes 360 accept
	}
}
```

#### Options

- A) accept ends only svc-allow's evaluation; filter's input chain still runs and drops
- B) Only one input chain can give a verdict, and filter's priority means it overrides svc-allow
- C) Table filter was created first, and creation order decides which table's verdict stands
- D) inet-family tables only match IPv6, so the IPv4 handshake never reaches the accept rule

#### Answer

A

#### Why not

- B) There is no single-verdict election; all base chains at a hook run
  in sequence, and both counters incrementing shows exactly that.
- C) Creation order is irrelevant; hook priority orders chains, and
  even running first did not save the packet.
- D) The inet family matches both IPv4 and IPv6 — and the accept
  counter proves the IPv4 SYNs did reach the rule.

## linux-L3-06-network-troubleshooting-q06

```yaml
id: linux-L3-06-network-troubleshooting-q06
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: mcq
title: "iptables, secretly nftables"
intent: [refresh]
difficulty: 3
tags: [iptables-nft, nftables, compatibility]
source: https://man7.org/linux/man-pages/man8/xtables-nft.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

On Ubuntu 24.04 / RHEL 9, what is the `iptables` command actually
doing when a rule is added?

### Options

- A) Maintaining a separate legacy rule set in the kernel that is enforced alongside nftables
- B) Nothing once the nf_tables module is loaded; legacy-style rules are silently ignored
- C) Feeding rules to a userspace daemon that polls the kernel and re-applies them on change
- D) Acting as a compatibility layer that writes nf_tables rules into the kernel

### Answer

D

### Why

Both distributions ship iptables-nft: the familiar CLI translates rules
into the nf_tables kernel backend, and they appear in `nft list
ruleset`. Practical consequence for triage: inspect the nft view (or
both `iptables-save` and `nft list ruleset`), because rules added by
either toolchain land in the same kernel but are easy to miss from one
frontend alone.

### Why not

- A) That describes the old iptables-legacy world; on these distros the
  default `iptables` binary is the nft variant, one kernel backend.
- B) The compatibility layer exists precisely so those rules remain
  real and enforced.
- C) nf_tables is in-kernel; `nft` and `iptables` are just clients, no
  polling daemon is involved.

### Handle

One kernel backend; iptables is now a translator in front.

## linux-L3-06-network-troubleshooting-q07

```yaml
id: linux-L3-06-network-troubleshooting-q07
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: what-breaks
title: "Full table, half outage"
intent: [refresh, polish]
difficulty: 4
tags: [conntrack, table-full, nat]
source: https://docs.kernel.org/networking/nf_conntrack-sysctl.html
last-verified: 2026-09-25
status: verified
```

### Stem

What do users behind this gateway experience while the condition
persists?

### Scenario

A NAT gateway takes a connection storm. dmesg fills with
`nf_conntrack: table full, dropping packet` — the tracked-connection
count has hit net.netfilter.nf_conntrack_max.

### Options

- A) All connections through the gateway stall at once until the table is flushed
- B) New connections fail intermittently while established ones keep working
- C) The gateway kernel panics once conntrack exhausts its allocated memory
- D) Only UDP flows are affected because TCP connections have reserved slots

### Answer

B

### Why

When the table is at nf_conntrack_max, packets that would create a new
entry are dropped; packets matching existing entries flow normally. The
resulting signature — "existing sessions fine, new ones time out or
retry" — plus the dmesg line is diagnostic. Remedies: raise
nf_conntrack_max (with hash buckets sized to match), shorten timeouts,
or exempt stateless traffic with NOTRACK rules.

### Why not

- A) Established flows have entries and continue passing — that
  asymmetry is the tell.
- C) The failure mode is quiet packet drops, deliberately bounded
  memory, no panic path.
- D) No per-protocol reservation exists; both protocols compete for the
  same table.

### Handle

No free slot, no new entry; existing flows keep theirs.

### Deeper

How do you watch how close the table is to the limit? — Compare
`/proc/sys/net/netfilter/nf_conntrack_count` against
`nf_conntrack_max`.

## linux-L3-06-network-troubleshooting-q08

```yaml
id: linux-L3-06-network-troubleshooting-q08
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: what-breaks
title: "Small talk still works"
intent: [refresh, polish]
trap: true
difficulty: 4
tags: [pmtud, icmp-filtering, mtu-blackhole]
source: https://datatracker.ietf.org/doc/html/rfc2923
last-verified: 2026-09-25
status: verified
```

### Stem

What is the classic cause of this size-dependent failure?

### Scenario

Over a new VPN, SSH login and small commands work, but `cat` of a
large file hangs, and HTTPS to the same hosts stalls right after the
handshake.

### Options

- A) The far side's conntrack table is full, so it sheds the high-volume bulk flows
- B) A routing loop forms on the tunnel once TCP window scaling starts engaging
- C) The TCP receive window cannot grow past one segment because SACK is off on the tunnel
- D) A smaller-MTU hop drops full-size DF packets; its frag-needed ICMP is filtered

### Answer

D

### Why

Path MTU discovery sends full-size segments with DF set and relies on
the constricting hop returning ICMP Fragmentation Needed. If a firewall
filters that ICMP, large packets vanish silently — a PMTU blackhole.
Small interactive packets fit under the tunnel MTU and work; anything
that fills segments (file output, TLS certificates and bulk data)
hangs. Fixes: allow the ICMP, clamp MSS on the tunnel, or lower the
route MTU.

### Why not

- A) Conntrack exhaustion breaks new connections regardless of packet
  size; here connections establish fine.
- B) Window scaling changes advertised windows, not routing decisions.
- C) Missing SACK slows loss recovery but does not produce a clean
  works-small/hangs-large split.

### Handle

PMTUD runs on ICMP coming back; filter it and large packets vanish.

### Deeper

Why does clamping MSS fix it without touching MTU? — The handshake then
advertises a smaller segment ceiling, so full-size packets are never
generated in the first place.

## linux-L3-06-network-troubleshooting-q09

```yaml
id: linux-L3-06-network-troubleshooting-q09
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: min-edit
title: "The 1472 arithmetic"
intent: [polish]
difficulty: 3
tags: [ping, pmtud, mtu-probing]
source: https://man7.org/linux/man-pages/man8/ping.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

This probe was meant to prove that a full 1500-byte packet fits the
path unfragmented, but it fails instantly with `message too long` even
though eth0's MTU is a healthy 1500. Fix it with a one-token change.

### Code

```console
# ping -c 3 -M do -s 1500 192.168.215.1
```

### Answer

`-s 1472` (replace `-s 1500`; the payload must leave 28 bytes for the
8-byte ICMP header plus 20-byte IPv4 header)

### Expected

```
PING 192.168.215.1 (192.168.215.1) 1472(1500) bytes of data.
1480 bytes from 192.168.215.1: icmp_seq=1 ttl=64 time=0.033 ms
1480 bytes from 192.168.215.1: icmp_seq=2 ttl=64 time=0.023 ms
1480 bytes from 192.168.215.1: icmp_seq=3 ttl=64 time=0.050 ms

--- 192.168.215.1 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2043ms
rtt min/avg/max/mdev = 0.023/0.035/0.050/0.011 ms
```

### Why

`-s` sets the ICMP payload, not the packet size: 1500 of payload plus 8
bytes of ICMP header and 20 of IPv4 header makes a 1528-byte datagram,
which `-M do` (prohibit fragmentation) refuses to send through a
1500-MTU interface. 1472 + 28 fills the MTU exactly — note the header
line's `1472(1500)`.

### Handle

-M do forbids fragmentation; payload plus 28 header bytes must fit.

### Verified-output

Broken, then fixed, from real runs:

```
# ping -c 1 -M do -s 1500 192.168.215.1
PING 192.168.215.1 (192.168.215.1) 1500(1528) bytes of data.
ping: local error: message too long, mtu=1500

--- 192.168.215.1 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 0ms

# ping -c 3 -M do -s 1472 192.168.215.1
PING 192.168.215.1 (192.168.215.1) 1472(1500) bytes of data.
1480 bytes from 192.168.215.1: icmp_seq=1 ttl=64 time=0.033 ms
1480 bytes from 192.168.215.1: icmp_seq=2 ttl=64 time=0.023 ms
1480 bytes from 192.168.215.1: icmp_seq=3 ttl=64 time=0.050 ms

--- 192.168.215.1 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2043ms
rtt min/avg/max/mdev = 0.023/0.035/0.050/0.011 ms
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

fill-blank

#### Stem

eth0's MTU is 1500, and `-s 1500` failed instantly with `message too
long`. Which payload size makes this probe send exactly one full
1500-byte packet, unfragmented?

#### Code

```console
# ping -c 3 -M do -s ____ 192.168.215.1
```

#### Answer

`1472`

## linux-L3-06-network-troubleshooting-q10

```yaml
id: linux-L3-06-network-troubleshooting-q10
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: predict-run
title: "Ask the kernel, not the table"
intent: [refresh]
difficulty: 3
tags: [ip-route, route-lookup, diagnosis]
source: https://man7.org/linux/man-pages/man8/ip-route.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

eth0 is 192.168.215.2/24 with `default via 192.168.215.1` and no other
routes or policy rules. Predict the first line this prints — next hop,
device and source address included.

### Code

```console
$ ip route get 8.8.8.8
```

### Answer

`8.8.8.8 via 192.168.215.1 dev eth0 src 192.168.215.2 uid 0`
(accepted without the trailing `uid 0`; a second line reads `cache`)

### Why

`ip route get` performs a real routing decision for the given
destination and prints the selected route, which beats eyeballing the
table when multiple routes, metrics, or policy rules could match: the
kernel answers with exactly what it would do.

### Handle

route get performs the real lookup instead of you simulating it.

### Verified-output

```
8.8.8.8 via 192.168.215.1 dev eth0 src 192.168.215.2 uid 0 
    cache 
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

eth0 is 192.168.215.2/24 with `default via 192.168.215.1` and no other
routes or policy rules. Which first line does this print?

#### Code

```console
$ ip route get 8.8.8.8
```

#### Options

- A) `8.8.8.8 via 192.168.215.1 dev eth0 src 192.168.215.2 uid 0`
- B) `8.8.8.8 dev eth0 src 192.168.215.2 uid 0`
- C) `8.8.8.8 via 192.168.215.1 dev eth0 src 192.168.215.1 uid 0`
- D) `192.168.215.1 dev eth0 src 192.168.215.2 uid 0`

#### Answer

A

#### Why not

- B) That is the shape for an on-link destination (verified for
  192.168.215.9); 8.8.8.8 is off-subnet, so the default route adds a
  `via` next hop.
- C) `src` is this host's own address stamped on outgoing packets, not
  the gateway's.
- D) route get reports the decision for the destination you asked
  about, not a second lookup of the gateway.

## linux-L3-06-network-troubleshooting-q11

```yaml
id: linux-L3-06-network-troubleshooting-q11
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: debug-snippet
title: "Exit code six"
intent: [learn, refresh]
difficulty: 3
tags: [dns-vs-ip, curl-exit-codes, layer-isolation]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-25
status: verified
```

### Stem

Which layer is broken, given this pair of results?

### Code

```console
$ curl -sS https://api.internal.example/healthz
curl: (6) Could not resolve host: api.internal.example
$ curl -sSk https://10.20.0.15/healthz
{"status":"ok"}
```

### Options

- A) The service is down; the JSON in the second response came from an intermediate cache
- B) A firewall is blocking HTTPS by hostname while permitting requests made to raw IPs
- C) Name resolution is broken; IP connectivity and the service itself are fine
- D) The default route is missing, so only addresses on the local subnet are reachable

### Answer

C

### Why

curl exit 6 is a resolver failure — it happens before a single packet
is sent toward the target. The direct-IP request succeeding proves
routing, TCP, TLS (verification skipped with -k since the cert won't
match an IP), and the application all work. Next stop is the DNS chain:
`resolvectl query api.internal.example`, then the configured servers
and search domains.

### Why not

- A) curl has no cache; a live JSON body is the service answering.
- B) Packet filters match addresses, ports, and protocols — they never
  see hostnames, so they cannot fail a name but pass its IP.
- D) A missing route would fail the IP request too, with "no route to
  host" or a timeout rather than a resolution error.

### Handle

Exit 6 fails before any packet leaves; direct IP isolates DNS.

### Verified-output

The resolver-failure line is verbatim from a real run (curl 8.5.0,
exit code 6); the direct-IP response is scenario framing, not from a
live service:

```
curl: (6) Could not resolve host: api.internal.example
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

## linux-L3-06-network-troubleshooting-q12

```yaml
id: linux-L3-06-network-troubleshooting-q12
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: predict-run
title: "Rejected before departure"
intent: [polish]
trap: true
difficulty: 4
tags: [ping, pmtud, local-error]
source: https://man7.org/linux/man-pages/man8/ping.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

To "stabilize the VPN", someone dropped eth0's MTU to 600. What error
line does the very first oversize probe print?

### Code

```console
# ip link set eth0 mtu 600
# ping -c 1 -M do -s 1000 192.168.215.1
```

### Answer

`ping: local error: message too long, mtu=600`
(the key fact: a local error naming mtu=600 — not a `From <router>`
Frag-needed report, and not a timeout)

### Why

The kernel knows its own egress MTU, so a DF-marked packet larger than
the interface MTU is rejected at send time with EMSGSIZE — nothing ever
reaches the wire. A `From <router> … Frag needed` line only appears
when the constriction is a remote hop that has to tell you about it.

### Handle

Oversize DF packets die locally; the kernel knows its own MTU.

### Deeper

What prints instead when the constriction is a remote 1400-MTU hop? —
`From <router> icmp_seq=1 Frag needed and DF set (mtu = 1400)` on the
first probe; repeats then fail locally against the cached path MTU.

### Verified-output

```
PING 192.168.215.1 (192.168.215.1) 1000(1028) bytes of data.
ping: local error: message too long, mtu=600

--- 192.168.215.1 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 0ms
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

To "stabilize the VPN", someone dropped eth0's MTU to 600. What does
the very first oversize probe print after the PING header line?

#### Code

```console
# ip link set eth0 mtu 600
# ping -c 1 -M do -s 1000 192.168.215.1
```

#### Options

- A) `ping: local error: message too long, mtu=1028`
- B) `1008 bytes from 192.168.215.1: icmp_seq=1 ttl=64 time=0.041 ms`
- C) `ping: local error: message too long, mtu=1500`
- D) `ping: local error: message too long, mtu=600`

#### Answer

D

#### Why not

- A) 1028 is the rejected datagram's own size (1000 + 28, shown in the
  header as `1000(1028)`); mtu= names the limit it broke.
- B) Only `-M want` fragments locally; `-M do` sets DF and the kernel
  rejects packets that are too large.
- C) The check runs against the egress interface's current MTU, which
  is now 600 — not a path value remembered from before the change.

## linux-L3-06-network-troubleshooting-q13

```yaml
id: linux-L3-06-network-troubleshooting-q13
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: tap-line
title: "The invisible /32"
intent: [learn, refresh]
trap: true
difficulty: 3
tags: [ip-address, prefix-length, bring-up]
source: https://man7.org/linux/man-pages/man8/ip-address.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

A teammate pastes their bring-up transcript: "line 3 keeps failing
with `Error: Nexthop has invalid gateway.` — iproute2 must be broken."
Which line is the actual bug?

### Code

```
ip link set eth0 up
ip addr add 192.168.7.20 dev eth0
ip route add default via 192.168.7.1
ip route get 1.1.1.1
```

### Bug

missing prefix length — the address installs as /32, so no connected
route covers the gateway

### Answer

2

### Why

`ip addr add` without a prefix length installs a host address
(192.168.7.20/32). No connected 192.168.7.0/24 route is created, so
when line 3 names 192.168.7.1 as a gateway the kernel finds no route
that reaches it and rejects the command. The error surfaces at line 3;
the mistake lives at line 2.

### Why not

- Line 3 is the tempting pick because that is where the error prints,
  but the command is correct — it fails only because no connected
  route contains 192.168.7.1.
- Line 1 is a legitimate first step; links must be up before traffic,
  and it succeeds.
- Line 4 is correct verification and never gets a chance to matter.

### Handle

Without a prefix length, ip addr installs a /32.

### Verified-output

```
-- addr as installed:
eth0@if3         UP             192.168.7.20/32 fe80::945f:37ff:fe53:ddd3/64 
-- route add default:
Error: Nexthop has invalid gateway.
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

A teammate pastes their bring-up transcript: "line 3 keeps failing
with `Error: Nexthop has invalid gateway.` — iproute2 must be broken."
What is the actual bug?

#### Code

```
ip link set eth0 up
ip addr add 192.168.7.20 dev eth0
ip route add default via 192.168.7.1
ip route get 1.1.1.1
```

#### Options

- A) Line 3 names the gateway before the kernel has learned its MAC, so it is refused
- B) Line 2 gives no prefix length, so the address has no route covering the gateway
- C) Line 1 brings the link up before an address exists, so later routes fail to bind
- D) Line 3 needs `onlink`, because a default gateway is never in the host's own subnet

#### Answer

B

#### Why not

- A) Route installation never waits on ARP; neighbours are resolved
  when packets are sent, not when routes are added.
- C) Bringing the link up first is the normal order and succeeds.
- D) `onlink` forces an off-subnet gateway; a normal gateway sits inside
  the subnet once the address carries its /24.

## linux-L3-06-network-troubleshooting-q14

```yaml
id: linux-L3-06-network-troubleshooting-q14
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: predict-run
title: "Route says no"
intent: [refresh, polish]
difficulty: 3
tags: [route-types, unreachable, ip-route]
source: https://man7.org/linux/man-pages/man8/ip-route.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

To quarantine a scanning subnet without touching the firewall, you
install the route below. Predict the exact error line ping prints.

### Code

```console
# ip route add unreachable 10.66.0.0/24
# ping -c 1 10.66.0.5
```

### Answer

`ping: connect: No route to host`

### Why

An `unreachable` route makes the routing lookup itself return
EHOSTUNREACH, so connect() fails before any packet leaves the host —
no filter is consulted, no traffic hits the wire. It reads like a
missing route, but it is a present route whose type is the verdict.

### Handle

unreachable routes answer from the table; nothing hits the wire.

### Deeper

How do you spot these blocks later? — `ip route show type unreachable`
lists them (here: `unreachable 10.66.0.0/24`).

### Verified-output

```
# ping -c 1 10.66.0.5
ping: connect: No route to host

# ip route get 10.66.0.5
RTNETLINK answers: No route to host

# ip route show type unreachable
unreachable 10.66.0.0/24 
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

To quarantine a scanning subnet without touching the firewall, you
install the route below. Which line does ping print?

#### Code

```console
# ip route add unreachable 10.66.0.0/24
# ping -c 1 10.66.0.5
```

#### Options

- A) `ping: connect: Network is unreachable`
- B) `1 packets transmitted, 0 received`
- C) `ping: connect: No route to host`
- D) `ping: connect: Invalid argument`

#### Answer

C

#### Why not

- A) ENETUNREACH is what a lookup that matches no route at all returns;
  here a route matches and its type decides.
- B) That is a silent drop, what an nft `drop` rule in the output hook
  gives; an unreachable route fails at connect(), before any packet leaves.
- D) EINVAL comes from a `blackhole` route, which discards silently.

## linux-L3-06-network-troubleshooting-q15

```yaml
id: linux-L3-06-network-troubleshooting-q15
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: parsons
title: "Bring-up, in order"
intent: [refresh]
difficulty: 3
tags: [bring-up, iproute2, procedure]
source: https://man7.org/linux/man-pages/man8/ip.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

Put a freshly created interface into service and prove the result,
using only iproute2.

### Lines

```
ip link set eth0 up
ip addr add 10.88.0.2/24 dev eth0
ip route add default via 10.88.0.1
ip route get 8.8.8.8
```

### Decoys

- `systemctl restart networking` — iproute2 changes take effect immediately; no daemon needs to re-read them
- `ip link set eth0 promisc on` — promiscuous mode is for packet capture, not a connectivity requirement
- `ip route flush table main` — clearing the table is not a bring-up step; it severs whatever still works

### Answer

in order

### Why

Each command consumes state the previous one created: the /24 address
installs the connected route, and only then is 10.88.0.1 a valid
on-link next hop — run the route add first and the kernel rejects it
with `Error: Nexthop has invalid gateway.` The final route get proves
the finished state instead of assuming it.

### Handle

Link, address, route, verify — each step feeds the next.

### Verified-output

Out of order (default route before address), then the correct order:

```
-- wrong order: route before addr
Error: Nexthop has invalid gateway.
-- correct order:
8.8.8.8 via 10.88.0.1 dev eth0 src 10.88.0.2 uid 0 
    cache 
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

order-steps

#### Stem

Put a freshly created eth0 into service with iproute2 only, link first,
so that every command succeeds on its first run.

#### Steps

- A) `ip route add default via 10.88.0.1`
- B) `ip route get 8.8.8.8`
- C) `ip link set eth0 up`
- D) `ip addr add 10.88.0.2/24 dev eth0`

#### Answer

C, D, A, B

## linux-L3-06-network-troubleshooting-q16

```yaml
id: linux-L3-06-network-troubleshooting-q16
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: review-diff
title: "Hardening into a blackhole"
intent: [refresh, polish]
trap: true
difficulty: 4
tags: [icmp-filtering, pmtud, nftables]
source: https://datatracker.ietf.org/doc/html/rfc2923
last-verified: 2026-09-25
status: verified
```

### Stem

A teammate hardens an app host's firewall "to stop ping scans". Which
diff line do you block, and which review comment names the real risk?

### Diff

```diff
--- a/etc/nftables.conf
+++ b/etc/nftables.conf
@@ -3,6 +3,7 @@
 	chain input {
 		type filter hook input priority filter; policy accept;
+		meta l4proto icmp drop
 		ct state established,related accept
 		tcp dport { 22, 443 } accept
 	}
```

### Comments

- A) Dropping all inbound ICMP also drops frag-needed errors; path MTU discovery dies for far clients
- B) drop silently discards; use reject here or every scanning tool will hang instead of erroring out
- C) Dead code — the established,related rule right below already accepts every ICMP error packet
- D) The rule belongs in an output chain, since input never sees ICMP that remote routers generate

### Answer

line 6, A

### Why

PMTUD depends on inbound ICMP Fragmentation Needed reaching this host
(RFC 2923 calls the failure a PMTU black hole). Placed above the
conntrack rule, the drop eats those errors before `established,related`
can rescue them, so connections through any smaller-MTU path hang on
large transfers. Placement is the whole bug: below the ct accept, only
fresh echo requests would die.

### Why not

- B) Whether scanners hang is their problem, not the host's risk;
  reject-vs-drop is a taste debate, not the regression here.
- C) Order matters — the ct accept sits after the drop, so it never
  sees the ICMP; the rule is very much live.
- D) ICMP errors from remote routers arrive inbound; the input hook is
  exactly where they appear.

### Handle

ICMP is control plane; drop it all and PMTUD dies.

### Deeper

Which single rule blocks scans without the blackhole? — Drop only
`icmp type echo-request`, placed after the established,related accept.

### Launch

#### Format

debug-snippet

#### Stem

A teammate hardens an app host's firewall "to stop ping scans". Which
review comment names the real risk in this diff?

#### Code

```diff
--- a/etc/nftables.conf
+++ b/etc/nftables.conf
@@ -3,6 +3,7 @@
 	chain input {
 		type filter hook input priority filter; policy accept;
+		meta l4proto icmp drop
 		ct state established,related accept
 		tcp dport { 22, 443 } accept
 	}
```

#### Options

- A) Dropping all inbound ICMP also drops frag-needed errors; path MTU discovery dies for far clients
- B) drop silently discards; use reject here or every scanning tool will hang instead of erroring out
- C) Dead code — the established,related rule right below already accepts every ICMP error packet
- D) The rule belongs in an output chain, since input never sees ICMP that remote routers generate

#### Answer

A

#### Why not

- B) Whether scanners hang is their problem, not the host's risk;
  reject-vs-drop is a taste debate, not the regression here.
- C) Order matters — the ct accept sits after the drop, so it never
  sees the ICMP; the rule is very much live.
- D) ICMP errors from remote routers arrive inbound; the input hook is
  exactly where they appear.

## linux-L3-06-network-troubleshooting-q17

```yaml
id: linux-L3-06-network-troubleshooting-q17
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: review-diff
title: "Strict about the wrong path"
intent: [polish]
difficulty: 4
tags: [rp-filter, asymmetric-routing, sysctl]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-25
status: verified
```

### Stem

This change lands on a dual-uplink router (wan0/wan1) where asymmetric
return paths are normal. Which line do you block, with which comment?

### Diff

```diff
--- a/etc/sysctl.d/99-hardening.conf
+++ b/etc/sysctl.d/99-hardening.conf
@@ -1,3 +1,4 @@
 net.ipv4.ip_forward = 1
+net.ipv4.conf.all.rp_filter = 1
 net.ipv4.tcp_syncookies = 1
 net.core.somaxconn = 1024
```

### Comments

- A) Mode 1 only logs suspicious source addresses; use mode 2 if the intent is really to drop
- B) Strict mode drops packets that return via the other uplink; multi-homed needs loose mode 2
- C) Setting rp_filter under conf.all is silently ignored; it must be set on each interface
- D) rp_filter conflicts with the ip_forward on line 4; a router cannot enable both at once

### Answer

line 5, B

### Why

rp_filter=1 is strict reverse-path filtering (RFC 3704): a packet is
dropped unless the reverse route for its source address exits the
interface it arrived on. Asymmetric multi-homing violates that by
design, so real traffic silently dies. Loose mode (2) only requires the
source to be reachable via some interface — the standard choice for
multi-homed boxes. The effective value is max(conf.all, per-interface).

### Why not

- A) Reverses the modes — 1 drops strictly; 2 is the looser check, and
  neither is log-only.
- C) conf.all participates via max(all, interface), so the setting is
  anything but ignored.
- D) Routers commonly run both; forwarding and source validation are
  orthogonal.

### Handle

Strict rp_filter demands the reply leave where the packet entered.

### Launch

#### Format

debug-snippet

#### Stem

This change lands on a dual-uplink router (wan0/wan1) where asymmetric
return paths are normal. Which review comment names the real risk?

#### Code

```diff
--- a/etc/sysctl.d/99-hardening.conf
+++ b/etc/sysctl.d/99-hardening.conf
@@ -1,3 +1,4 @@
 net.ipv4.ip_forward = 1
+net.ipv4.conf.all.rp_filter = 1
 net.ipv4.tcp_syncookies = 1
 net.core.somaxconn = 1024
```

#### Options

- A) Mode 1 only logs suspicious source addresses; use mode 2 if the intent is really to drop
- B) Strict mode drops packets that return via the other uplink; multi-homed needs loose mode 2
- C) Setting rp_filter under conf.all is silently ignored; it must be set on each interface
- D) rp_filter conflicts with the ip_forward line above; a router cannot enable both at once

#### Answer

B

#### Why not

- A) Reverses the modes — 1 drops strictly; 2 is the looser check, and
  neither is log-only.
- C) conf.all participates via max(all, interface), so the setting is
  anything but ignored.
- D) Routers commonly run both; forwarding and source validation are
  orthogonal.

## linux-L3-06-network-troubleshooting-q18

```yaml
id: linux-L3-06-network-troubleshooting-q18
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: predict-run
title: "Still too long"
intent: [polish]
variant-of: linux-L3-06-network-troubleshooting-q12
difficulty: 3
tags: [ping, pmtud, local-error]
source: https://man7.org/linux/man-pages/man8/ping.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

Same "fix", different numbers: eth0 now carries MTU 900 and monitoring
probes with 1200-byte payloads, DF set. What error line appears?

### Code

```console
# ip link set eth0 mtu 900
# ping -c 1 -M do -s 1200 192.168.215.1
```

### Answer

`ping: local error: message too long, mtu=900`

### Why

Identical mechanism at new values: 1200 + 28 header bytes exceeds the
900-byte interface MTU, so the DF packet is refused locally with
EMSGSIZE before transmission. The reported mtu= names the interface
limit, not anything discovered from the path.

### Handle

The local MTU check runs first; the error names the interface limit.

### Verified-output

```
PING 192.168.215.1 (192.168.215.1) 1200(1228) bytes of data.
ping: local error: message too long, mtu=900

--- 192.168.215.1 ping statistics ---
1 packets transmitted, 0 received, +1 errors, 100% packet loss, time 0ms
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

Same "fix", different numbers: eth0 now carries MTU 900 and monitoring
probes with 1200-byte payloads, DF set. What follows the PING header?

#### Code

```console
# ip link set eth0 mtu 900
# ping -c 1 -M do -s 1200 192.168.215.1
```

#### Options

- A) `ping: local error: message too long, mtu=900`
- B) `ping: local error: message too long, mtu=1228`
- C) `1208 bytes from 192.168.215.1: icmp_seq=1 ttl=64 time=0.041 ms`
- D) `ping: local error: message too long, mtu=872`

#### Answer

A

#### Why not

- B) 1228 is the rejected datagram (1200 + 28, shown in the header as
  `1200(1228)`); mtu= names the interface limit it broke.
- C) `-M do` sets DF, so the kernel rejects the packet; only `-M want`
  fragments locally.
- D) 872 is the largest payload that would fit (900 − 28); the error
  reports the MTU itself, not payload room.

## linux-L3-06-network-troubleshooting-q19

```yaml
id: linux-L3-06-network-troubleshooting-q19
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: predict-run
title: "Denied, not lost"
intent: [polish]
variant-of: linux-L3-06-network-troubleshooting-q14
difficulty: 3
tags: [route-types, prohibit, ip-route]
source: https://man7.org/linux/man-pages/man8/ip-route.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

The same quarantine, made administrative: this time the route type is
`prohibit`. What does the route lookup itself print?

### Code

```console
# ip route add prohibit 10.67.0.0/24
# ip route get 10.67.0.5
```

### Answer

`RTNETLINK answers: Permission denied`

### Why

`prohibit` returns EACCES from the lookup where `unreachable` returns
EHOSTUNREACH — the table itself expresses "administratively denied"
versus "no way there". Same mechanism as the parent item, different
verdict code.

### Handle

prohibit answers EACCES straight from the routing table.

### Deeper

What does ping print for that EACCES? — Confusingly:
`ping: Do you want to ping broadcast? Then -b. If not, check your local
firewall rules` (verified) — iputils maps EACCES onto its
broadcast/firewall hint, sending you hunting in entirely wrong places.

### Verified-output

```
# ip route get 10.67.0.5
RTNETLINK answers: Permission denied

# ping -c 1 10.67.0.5
ping: Do you want to ping broadcast? Then -b. If not, check your local firewall rules
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

The same quarantine, made administrative: this time the route type is
`prohibit`. What does the route lookup itself print?

#### Code

```console
# ip route add prohibit 10.67.0.0/24
# ip route get 10.67.0.5
```

#### Options

- A) `RTNETLINK answers: No route to host`
- B) `RTNETLINK answers: Network is unreachable`
- C) `RTNETLINK answers: Permission denied`
- D) `RTNETLINK answers: Invalid argument`

#### Answer

C

#### Why not

- A) EHOSTUNREACH is the `unreachable` route's verdict; prohibit
  answers with its own code.
- B) ENETUNREACH is what a lookup matching no route at all returns;
  here the prohibit route matches.
- D) EINVAL is what a `blackhole` route returns to the same lookup.

## linux-L3-06-network-troubleshooting-q20

```yaml
id: linux-L3-06-network-troubleshooting-q20
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: read-the-output
title: "The counters that saw nothing"
intent: [polish]
variant-of: linux-L3-06-network-troubleshooting-q02
difficulty: 4
tags: [tc, qdisc, interface-counters]
source: https://man7.org/linux/man-pages/man8/tc-netem.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

Users behind lan0 report total loss. The interface counters look
spotless — zero errors, zero drops in both directions — but a second
tool disagrees. Where is the loss?

### Output

```console
$ ip -s link show lan0
11: lan0@if10: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc netem state UP mode DEFAULT group default qlen 1000
    link/ether aa:a6:43:cb:a4:c0 brd ff:ff:ff:ff:ff:ff link-netns peer
    RX:  bytes packets errors dropped  missed   mcast
           698       9      0       0       0       0
    TX:  bytes packets errors dropped carrier collsns
           284       4      0       0       0       0

$ tc -s qdisc show dev lan0
qdisc netem 8002: root refcnt 5 limit 1000 loss 100%
 Sent 0 bytes 0 pkt (dropped 24, overlimits 0 requeues 0)
 backlog 0b 0p requeues 0
```

### Options

- A) The counters have gone stale; a link flap reset them and the loss is being miscounted
- B) Loss is upstream of this host — clean interface counters prove local transmission works
- C) netem only shapes latency, so these drops are an artifact of the qdisc statistics view
- D) The qdisc is discarding every packet; qdisc drops never appear in ip -s link counters

### Answer

D

### Why

Interface statistics count what the driver handled; packets killed in
the queueing discipline die before they reach the driver, so `ip -s
link` stays clean while `tc -s qdisc` records `Sent 0 … dropped 24`.
Whenever complaints and interface counters disagree, read the qdisc
layer — the `qdisc netem` tag in the ip output is the standing hint.

### Why not

- A) Nothing resets these counters short of driver reload; "stale
  counters" is the excuse that ends investigations early.
- B) Clean interface counters only clear the driver layer — the trap
  this output refutes, since the loss is still on this host.
- C) netem does delay, loss, reordering and more; `loss 100%` with
  `dropped 24` is it doing exactly what it was told.

### Handle

Qdisc drops die above the driver; ip -s link never sees them.

### Verified-output

After one ping to resolve the peer's ARP entry, loss was created with
`tc qdisc add dev lan0 root netem loss 100%`; five pings then showed 100%
loss while the interface counters stayed clean and the qdisc reported the
drops — both blocks in `### Output` are verbatim from that run.

```
5 packets transmitted, 0 received, 100% packet loss, time 4118ms
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

Users behind lan0 report total loss. The interface counters look
spotless — zero errors, zero drops in both directions — but a second
tool disagrees. Where is the loss?

#### Code

```console
$ ip -s link show lan0
11: lan0@if10: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc netem state UP mode DEFAULT group default qlen 1000
    RX:  bytes packets errors dropped  missed   mcast
           698       9      0       0       0       0
    TX:  bytes packets errors dropped carrier collsns
           284       4      0       0       0       0

$ tc -s qdisc show dev lan0
qdisc netem 8002: root refcnt 5 limit 1000 loss 100%
 Sent 0 bytes 0 pkt (dropped 24, overlimits 0 requeues 0)
 backlog 0b 0p requeues 0
```

#### Options

- A) The counters have gone stale; a link flap reset them and the loss is being miscounted
- B) Loss is upstream of this host — clean interface counters prove local transmission works
- C) netem only shapes latency, so these drops are an artifact of the qdisc statistics view
- D) The qdisc is discarding every packet; qdisc drops never appear in ip -s link counters

#### Answer

D

#### Why not

- A) Nothing resets these counters short of driver reload; "stale
  counters" is the excuse that ends investigations early.
- B) Clean interface counters only clear the driver layer — the trap
  this output refutes, since the loss is still on this host.
- C) netem does delay, loss, reordering and more; `loss 100%` with
  `dropped 24` is it doing exactly what it was told.

## linux-L3-06-network-troubleshooting-q21

```yaml
id: linux-L3-06-network-troubleshooting-q21
skill: linux
level: L3
lesson: linux-L3-06-network-troubleshooting
format: read-the-output
title: "The last word that wasn't"
intent: [learn]
variant-of: linux-L3-06-network-troubleshooting-q05
difficulty: 4
tags: [nftables, base-chains, verdicts]
source: https://www.netfilter.org/projects/nftables/manpage.html
last-verified: 2026-09-25
status: verified
```

### Stem

A teammate moved the accept chain to priority `filter + 5` "so it gets
the final say" on port 9090. Connections still time out — and this
time the accept counter reads zero. Why zero?

### Output

```console
$ nft list ruleset
table inet filter {
	chain input {
		type filter hook input priority filter; policy accept;
		tcp dport 9090 counter packets 6 bytes 360 drop comment "incident block"
	}
}
table inet audit {
	chain input {
		type filter hook input priority filter + 5; policy accept;
		tcp dport 9090 counter packets 0 bytes 0 accept
	}
}
```

### Options

- A) The audit table needs its own `ct state` rule before its accept can start matching
- B) With `policy accept` on both chains, counters only ever increment on drop rules
- C) The drop ended those packets; later chains in the hook never evaluate them
- D) Priority `filter + 5` is invalid syntax, so the kernel unregistered the audit chain

### Answer

C

### Why

drop is final for the whole hook traversal: the packet is freed on the
spot, and base chains with later (higher-number) priorities never run
for it. That is the mirror image of the parent item's lesson — accept
ends only its own chain, drop ends the packet — and the zeroed counter
is the observable proof.

### Why not

- A) Counter rules match on their own expression; no conntrack
  precondition exists for an accept to count.
- B) Counters count matches regardless of verdict — the drop rule's own
  counter shows that mechanism working.
- D) The ruleset listing itself shows the chain registered with that
  priority; the syntax is valid nft arithmetic.

### Handle

drop frees the packet; later base chains never run for it.

### Verified-output

Ruleset above is verbatim from a real run; three connection attempts to
127.0.0.1:9090 all timed out, the drop counter advanced to 6 packets,
and the accept counter never moved:

```
attempt 1 rc=124
attempt 2 rc=124
attempt 3 rc=124
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

A teammate moved the accept chain to priority `filter + 5` "so it gets
the final say" on port 9090. Connections still time out — and this
time the accept counter reads zero. Why zero?

#### Code

```console
$ nft list ruleset
table inet filter {
	chain input {
		type filter hook input priority filter; policy accept;
		tcp dport 9090 counter packets 6 bytes 360 drop comment "incident block"
	}
}
table inet audit {
	chain input {
		type filter hook input priority filter + 5; policy accept;
		tcp dport 9090 counter packets 0 bytes 0 accept
	}
}
```

#### Options

- A) The audit table needs its own `ct state` rule before its accept can start matching
- B) With `policy accept` on both chains, counters only ever increment on drop rules
- C) The drop ended those packets; later chains in the hook never evaluate them
- D) Priority `filter + 5` is invalid syntax, so the kernel unregistered the audit chain

#### Answer

C

#### Why not

- A) Counter rules match on their own expression; no conntrack
  precondition exists for an accept to count.
- B) Counters count matches regardless of verdict — the drop rule's own
  counter shows that mechanism working.
- D) The ruleset listing itself shows the chain registered with that
  priority; the syntax is valid nft arithmetic.
