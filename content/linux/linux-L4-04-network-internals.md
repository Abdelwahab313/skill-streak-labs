---
lesson: linux-L4-04-network-internals
title: "Network internals: softirqs, rings, offloads"
skill: linux
track: networking
level: L4
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-26
---

## linux-L4-04-network-internals-q01

```yaml
id: linux-L4-04-network-internals-q01
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: critique
title: "One of these is ethtool -C"
intent: [learn, refresh]
difficulty: 4
tags: [napi, interrupts, polling]
source: https://docs.kernel.org/networking/napi.html
last-verified: 2026-09-26
status: verified
```

### Stem

Three colleagues explain what NAPI changes about packet receive under
load. Which explanation is conceptually wrong?

### Explanations

- A) "On the first RX interrupt the driver masks further RX interrupts
  and schedules a poll; the NET_RX softirq then harvests packets in
  batches."
- B) "NAPI is the NIC coalescing interrupts on a hardware timer, which
  is why you tune it with `ethtool -C`."
- C) "Each poll gets a budget; a poll that uses all of it stays
  scheduled and runs again instead of turning the interrupt back on."

### Answer

B

### Why

NAPI is a kernel software mechanism: after the first interrupt the
driver keeps interrupts masked and the softirq polls the device within a
packet budget, re-enabling the IRQ only once the queue is drained. That
turns per-packet interrupt cost into amortized polling under load.
Hardware interrupt coalescing (`ethtool -C`) is a
separate, complementary NIC feature.

### Handle

NAPI polls in software; ethtool -C coalesces in hardware.

### Launch

#### Format

mcq

#### Stem

Four colleagues explain what NAPI changes about packet receive under
load. Which explanation is conceptually wrong?

#### Options

- A) On the first RX interrupt the driver masks further RX interrupts and schedules a poll; the NET_RX softirq then harvests packets in batches.
- B) NAPI is the NIC coalescing interrupts on a hardware timer, which is why you tune it with `ethtool -C`.
- C) Each poll gets a budget; a poll that uses all of it stays scheduled and runs again instead of turning the interrupt back on.
- D) A poll that drains the queue under budget calls napi_complete_done(), and only then does the driver unmask the IRQ.

#### Answer

B

#### Why not

- A) Accurate: drivers keep interrupts masked from scheduling until
  polling finishes, because further interrupts are unnecessary while
  NAPI polls. Flagging it mistakes masking for losing packets.
- C) Accurate: a poll with work left returns exactly its budget and is
  polled again without being rescheduled. Flagging it assumes every
  poll ends by re-enabling the interrupt.
- D) Accurate: the NAPI guide says the IRQ is unmasked only after a
  successful napi_complete_done(). Flagging it assumes the core, not
  the driver, turns interrupts back on.

## linux-L4-04-network-internals-q02

```yaml
id: linux-L4-04-network-internals-q02
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: read-the-output
title: "Soft time, hard numbers"
intent: [refresh]
difficulty: 4
tags: [softirq, mpstat, cpu-usage]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

During a bulk transfer over a veth pair, CPU 2 stands out. What is the
22.61 in its `%soft` column measuring?

### Output

```console
$ mpstat -P ALL 2 1 | grep -E "Average|CPU" | head -7
19:31:06     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
Average:     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
Average:     all    1.03    0.00   37.44    0.00    0.00    7.31    0.00    0.00    0.00   54.23
Average:       0    2.76    0.00   77.90    0.00    0.00    5.52    0.00    0.00    0.00   13.81
Average:       1    0.00    0.00    0.00    0.00    0.00    0.50    0.00    0.00    0.00   99.50
Average:       2    1.51    0.00   75.88    0.00    0.00   22.61    0.00    0.00    0.00    0.00
```

### Options

- A) Time CPU 2 spent in a pinned user process, billed as system time
- B) Time CPU 2 spent migrating tasks so caches stay warm elsewhere
- C) Time CPU 2 spent stalled on disk I/O that mpstat mislabels here
- D) Time CPU 2 spent servicing softirqs, such as network RX work

### Answer

D

### Why

`%soft` (top's `si`) is the share of time spent servicing software
interrupts. NET_RX work runs on the CPU where the device's interrupt or
backlog lands (or where RPS steers it), so a CPU whose soft share stands
far above its peers is where packet processing concentrates — confirm
with per-CPU deltas in /proc/softirqs.

### Why not

- A) Process time is billed to `%usr`/`%sys`, never to `%soft`.
- B) Task migration is scheduler bookkeeping, not softirq time.
- C) I/O wait has its own `%iowait` column, zero here.

### Handle

`%soft` / `si` is softirq time: where packet processing runs.

### Verified-output
Load: one `iperf3` stream between two network namespaces joined by a
veth pair, client pinned to CPU 2 and server to CPU 0. The listing in
`### Output` is verbatim (CPU 3's line fell outside `head -7`).

docker ubuntu:24.04 (--privileged, sysstat 12.6.1 mpstat), kernel 6.8.0-134-generic (Lima VM k6), 4 CPUs

### Launch

#### Format

debug-snippet

#### Stem

During a bulk transfer over a veth pair, CPU 2 stands out. What is the
22.61 in its `%soft` column measuring?

#### Code

```console
$ mpstat -P ALL 2 1 | grep -E "Average|CPU" | head -7
Average:     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
Average:     all    1.03    0.00   37.44    0.00    0.00    7.31    0.00    0.00    0.00   54.23
Average:       0    2.76    0.00   77.90    0.00    0.00    5.52    0.00    0.00    0.00   13.81
Average:       1    0.00    0.00    0.00    0.00    0.00    0.50    0.00    0.00    0.00   99.50
Average:       2    1.51    0.00   75.88    0.00    0.00   22.61    0.00    0.00    0.00    0.00
```

#### Options

- A) Time CPU 2 spent in a pinned user process, billed as system time
- B) Time CPU 2 spent migrating tasks so caches stay warm elsewhere
- C) Time CPU 2 spent stalled on disk I/O that mpstat mislabels here
- D) Time CPU 2 spent servicing softirqs, such as network RX work

#### Answer

D

#### Why not

- A) Process time is billed to `%usr`/`%sys`, never to `%soft`.
- B) Task migration is scheduler bookkeeping, not softirq time.
- C) I/O wait has its own `%iowait` column, zero here.

## linux-L4-04-network-internals-q03

```yaml
id: linux-L4-04-network-internals-q03
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: command-recall
title: "How deep are the rings"
intent: [refresh]
difficulty: 4
tags: [ethtool, ring-buffers, nic]
source: https://man7.org/linux/man-pages/man8/ethtool.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command shows a NIC's RX/TX ring buffer sizes — both the
hardware maximums and the currently configured values?

### Answer

`ethtool -g eth0` (accepted: `ethtool --show-ring eth0`)

### Why

`-g` queries ring parameters, printing "Pre-set maximums" against
"Current hardware settings"; the gap between them is what `ethtool -G`
can claim when ring exhaustion is dropping packets during bursts.

### Handle

`-g` shows rings; `-G` resizes them.

## linux-L4-04-network-internals-q04

```yaml
id: linux-L4-04-network-internals-q04
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: what-breaks
title: "Dropped before the kernel saw it"
intent: [refresh, polish]
trap: true
difficulty: 4
tags: [ring-buffers, nic-drops, ethtool-stats]
source: https://docs.kernel.org/networking/statistics.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is happening to the traffic during these bursts?

### Scenario

During traffic bursts, a physical NIC's driver counters from
`ethtool -S eth0` — `rx_missed_errors` and `rx_no_buffer_count` — climb
by hundreds of thousands, while `ip -s link` shows no RX errors.

### Options

- A) NIC firmware is corrupting descriptors and needs an update now
- B) Checksum offload failures are forcing re-copies of each packet
- C) The RX ring fills before the host drains it, so the NIC drops
- D) The conntrack table is full, so the NIC refuses the new flows

### Answer

C

### Why

`rx_missed_errors` / `rx_no_buffer_count` count packets that arrived
when no free ring descriptor or host buffer was available: the wire
outpaced the host's drain rate for a burst. Remedies attack either
side — larger rings (`ethtool -G`) absorb longer bursts, while better
IRQ/RSS spreading or a higher softirq budget drains faster. Exact
counter names vary by driver.

### Why not

- A) Corruption surfaces as `rx_errors`/CRC counts, which are zero
  here.
- B) A failed hardware checksum just falls back to CPU verification —
  no drop counters involved.
- D) Conntrack drops happen in netfilter far above the NIC, and
  announce themselves in dmesg, not driver stats.

### Handle

Ring full: the NIC drops before the stack sees it.

## linux-L4-04-network-internals-q05

```yaml
id: linux-L4-04-network-internals-q05
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: mcq
title: "Hash picks the queue"
intent: [learn]
difficulty: 4
tags: [rss, multiqueue, packet-steering]
source: https://docs.kernel.org/networking/scaling.html
last-verified: 2026-09-26
status: verified
```

### Stem

How does RSS (Receive Side Scaling) spread incoming traffic across
CPUs?

### Options

- A) The NIC hashes flow headers to pick an RX queue, each with its own IRQ
- B) The kernel replays received packets across CPUs in strict round-robin
- C) A softirq copies packets into per-CPU backlogs by a software flow hash
- D) The scheduler migrates the receiving processes toward the NIC's node

### Answer

A

### Why

RSS is hardware steering: a multiqueue NIC computes a hash (usually
Toeplitz) over addresses and ports and indexes an indirection table
with it to select an RX queue. Each queue's interrupt can target a
different CPU, so flows spread across cores while packets within one
flow stay in order on one queue.

### Why not

- B) Round-robin would reorder packets within a flow — precisely what
  per-flow hashing avoids.
- C) A software hash into per-CPU backlogs describes RPS, the fallback
  for single-queue NICs.
- D) Process placement is a separate concern; RSS steers packets, not
  tasks.

### Handle

RSS: the NIC hashes each flow onto one of its queues.

## linux-L4-04-network-internals-q06

```yaml
id: linux-L4-04-network-internals-q06
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: cloze-config
title: "RSS, done in software"
intent: [refresh]
difficulty: 4
tags: [rps, packet-steering, sysfs]
source: https://docs.kernel.org/networking/scaling.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysfs filename that enables RPS for eth0's first receive
queue, steering its softirq processing onto CPUs 0–3.

### Config

```console
echo f > /sys/class/net/eth0/queues/rx-0/____
```

### Answer

`rps_cpus`

### Why

`rps_cpus` holds a hex CPU bitmap per RX queue; a non-zero mask (f =
CPUs 0–3) makes the kernel hash flows in software and hand their
processing to those CPUs — RSS-like spreading for NICs with too few
hardware queues. The default 0 disables RPS.

### Handle

rps_cpus is a per-queue CPU bitmap; 0 means off.

### Verified-output
On a veth device (default, then after writing `f`):

```
0
f
```

docker ubuntu:24.04 (--privileged), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L4-04-network-internals-q07

```yaml
id: linux-L4-04-network-internals-q07
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: mcq
title: "Fewer, larger trips upstairs"
intent: [learn]
difficulty: 4
tags: [gro, offloads, receive-path]
source: https://docs.kernel.org/networking/segmentation-offloads.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does GRO (Generic Receive Offload) do on the receive path?

### Options

- A) It compresses packet payloads in the driver to save on memory bandwidth
- B) It postpones checksum validation until data reaches the socket layer
- C) It batches unrelated small packets into one jumbo frame on the wire
- D) It merges consecutive same-flow segments into one buffer for the stack

### Answer

D

### Why

Per-packet stack traversal is the dominant cost at high packet rates;
GRO coalesces trains of segments from the same flow into a single large
SKB, so N wire packets pay roughly one traversal. The merge is designed
to be reversible — GSO can re-segment it into the identical frame
sequence — so forwarded traffic leaves unchanged.

### Why not

- A) No compression occurs anywhere in the offload path.
- B) Checksum handling is folded into the merge, not postponed to the
  socket layer.
- C) GRO merges only packets of the same flow, after the wire — frames
  on the wire are unchanged.

### Handle

GRO merges same-flow segments so the stack runs once.

## linux-L4-04-network-internals-q08

```yaml
id: linux-L4-04-network-internals-q08
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: mcq
title: "One segment in, forty-five out"
intent: [learn, refresh]
difficulty: 5
tags: [tso, gso, transmit-path]
source: https://docs.kernel.org/networking/segmentation-offloads.html
last-verified: 2026-09-26
status: verified
```

### Stem

With TSO enabled, how does a 64 KB application write become wire
packets?

### Options

- A) The NIC batches many small kernel writes into a single DMA transfer
- B) The stack hands down one large segment; the NIC cuts it to MSS size
- C) The NIC negotiates a jumbo MSS with the peer so nothing is segmented
- D) The kernel segments in software and leaves only checksums to the NIC

### Answer

B

### Why

TCP Segmentation Offload lets the stack build one super-sized segment
with a prototype header and hand it to the NIC, which slices it into
gso_size (MSS) payloads and fixes up sequence numbers and checksums per
packet. Header processing and per-packet bookkeeping thus happen once
per 64 KB instead of once per 1448 bytes. GSO is the software fallback
when hardware can't do it.

### Why not

- A) DMA batching happens anyway; TSO is about who performs TCP
  segmentation.
- C) The MSS is negotiated end-to-end at connect time and is not
  altered by offloads.
- D) Software segmentation plus checksum offload describes GSO with
  csum offload, the fallback — not TSO.

### Handle

TSO: one big segment down, the NIC slices it.

## linux-L4-04-network-internals-q09

```yaml
id: linux-L4-04-network-internals-q09
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: read-the-output
title: "Squeezed out of budget"
intent: [refresh, polish]
difficulty: 5
tags: [softnet-stat, time-squeeze, netdev-budget]
source: https://github.com/torvalds/linux/blob/v6.8/net/core/net-procfs.c
last-verified: 2026-09-26
status: verified
```

### Stem

CPU0's third field in /proc/net/softnet_stat is 0x00000033 and climbing
between reads. What events is it counting?

### Output

```console
$ head -2 /proc/net/softnet_stat
00a497a8 00000000 00000033 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000
0050135a 00000000 00000008 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000001 00000000 00000000
```

### Options

- A) Times the RX softirq stopped with work left because its budget ran out
- B) Packets dropped because the per-CPU netdev_max_backlog queue was full
- C) CPU cycles consumed in NET_RX softirq context on that CPU so far
- D) Packets steered onto CPU0 by RPS from other CPUs' receive queues

### Answer

A

### Why

The third column is `time_squeeze`: net_rx_action exhausted
netdev_budget packets or netdev_budget_usecs microseconds while packets
still waited, and had to reschedule. Persistent squeezes on one CPU mean
it cannot keep up with its share of RX work — raise the budget, or
better, spread the load with more queues, RSS or RPS.

### Why not

- B) Backlog-overflow drops are the second column, zero here.
- C) All softnet_stat fields are event counters in hex, never cycle
  counts.
- D) RPS arrivals are `received_rps`, the tenth column.

### Handle

softnet_stat column 3 is time_squeeze: budget ran out.

### Verified-output
The listing is verbatim, read right after four `iperf3` streams over a
veth pair with `net.core.netdev_budget` lowered to 8 to force squeezes;
two seconds of more traffic later CPU0's field read `00000036`. This
kernel prints 15 columns per CPU (processed, dropped, time_squeeze, six
zeroed legacy fields, received_rps, flow_limit_count, backlog length,
CPU index, input and process queue lengths).

Lima VM k6 host (Ubuntu 24.04), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

CPU0's third field in /proc/net/softnet_stat is 0x00000033 and climbing
between reads. What events is it counting?

#### Code

```console
$ head -2 /proc/net/softnet_stat
00a497a8 00000000 00000033 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000
0050135a 00000000 00000008 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000000 00000001 00000000 00000000
```

#### Options

- A) Times the RX softirq stopped with work left because its budget ran out
- B) Packets dropped because the per-CPU netdev_max_backlog queue was full
- C) CPU cycles consumed in NET_RX softirq context on that CPU so far
- D) Packets steered onto CPU0 by RPS from other CPUs' receive queues

#### Answer

A

#### Why not

- B) Backlog-overflow drops are the second column, zero here.
- C) All softnet_stat fields are event counters in hex, never cycle
  counts.
- D) RPS arrivals are `received_rps`, the tenth column.

## linux-L4-04-network-internals-q10

```yaml
id: linux-L4-04-network-internals-q10
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: cloze-config
title: "The per-CPU waiting line"
intent: [refresh]
difficulty: 4
tags: [netdev-backlog, sysctl, rps]
source: https://docs.kernel.org/admin-guide/sysctl/net.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl name: the per-CPU input queue length used when
packets arrive faster than the kernel can process them (the RPS /
non-NAPI backlog path).

### Config

```conf
# /etc/sysctl.d/99-net.conf
net.core.____ = 30000
```

### Answer

`netdev_max_backlog`

### Why

`netdev_max_backlog` caps each CPU's input packet queue on the backlog
path (packets steered by RPS, or from non-NAPI drivers); when the
queue is full, further packets are dropped and counted in
softnet_stat's second column. It is irrelevant to packets processed
directly in a NAPI driver's poll loop.

### Handle

netdev_max_backlog bounds the per-CPU backlog; overflow is column 2.

## linux-L4-04-network-internals-q11

```yaml
id: linux-L4-04-network-internals-q11
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: fill-blank
title: "Bit one means CPU one"
intent: [refresh]
difficulty: 4
tags: [irq-affinity, smp-affinity, interrupts]
source: https://docs.kernel.org/core-api/irq/irq-affinity.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to pin IRQ 45 (eth0's RX queue) to CPU 1 using a CPU
bitmask.

### Code

```console
echo 2 > /proc/irq/45/____
```

### Answer

`smp_affinity` (accepted: `smp_affinity_list` with the value written as
`1` instead of the mask `2`)

### Why

`/proc/irq/N/smp_affinity` holds the hex CPU mask an interrupt may be
delivered to — bit 1 (value 2) is CPU 1. Pinning NIC queue IRQs (and
disabling or configuring irqbalance accordingly) fixes where RX softirq
work starts, which is the foundation RSS/XPS layouts are built on.

### Handle

smp_affinity takes a hex mask; bit n is CPU n.

### Verified-output
Read-only look at the same files for IRQ 1 on a 4-CPU host:

```
irq 1: f list=0-3
```

docker ubuntu:24.04 (--privileged, read only), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L4-04-network-internals-q12

```yaml
id: linux-L4-04-network-internals-q12
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: what-breaks
title: "Fifteen cores watching"
intent: [refresh, polish]
difficulty: 5
tags: [single-queue, softirq-saturation, rps]
source: https://docs.kernel.org/networking/scaling.html
last-verified: 2026-09-26
status: verified
```

### Stem

As packet rate keeps growing, what breaks first on this box?

### Scenario

A 16-core server has a virtio NIC with a single RX queue, IRQ landing
on CPU0. Ingress traffic grows toward ~800k packets/s. No RPS is
configured.

### Options

- A) Memory bandwidth saturates as every core contends for the one ring
- B) The scheduler spreads the softirq work over all 16 cores by itself
- C) CPU0 saturates in softirq and drops begin while 15 cores sit idle
- D) The NIC renegotiates a lower link speed to shed the incoming load

### Answer

C

### Why

With RPS disabled, packets are processed on the interrupting CPU; with
one queue, aggregate receive capacity equals what CPU0 can push through
NET_RX. As it pegs (ksoftirqd/0 busy, time_squeeze climbing), packets
drop regardless of the fifteen idle cores. Fixes: more hardware queues
(`ethtool -L`) with spread IRQ affinity, or RPS masks to fan the softirq
work out.

### Why not

- A) One queue is drained essentially by one core; system memory
  bandwidth is nowhere near the first wall.
- B) Softirq work does not migrate on its own — it runs where the IRQ
  landed or where RPS explicitly steers it.
- D) Link speed negotiation reacts to physical-layer conditions, never
  to host overload.

### Handle

One queue, one IRQ, one core's worth of receive.

## linux-L4-04-network-internals-q13

```yaml
id: linux-L4-04-network-internals-q13
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: case-file
title: "Three idle queues in the drawer"
intent: [refresh, polish]
difficulty: 4
tags: [ethtool-channels, multiqueue, rps]
source: https://man7.org/linux/man-pages/man8/ethtool.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Scale a single-queue virtual device out, then judge the follow-up
tweak.

### Scenario

On a 4-CPU host, one veth device carries a busy namespace's traffic and
all of its receive work lands on a single queue. You have root on the
host.

### Step 1 — what the device offers

#### Format

read-the-output

#### Stem

What does this output tell you?

#### Output

```console
$ ethtool -l veth1
Channel parameters for veth1:
Pre-set maximums:
RX:		4
TX:		4
Other:		n/a
Combined:	n/a
Current hardware settings:
RX:		1
TX:		1
Other:		n/a
Combined:	n/a
```

#### Options

- A) The device is limited to one channel and cannot scale further
- B) It supports 4 RX channels but runs 1; there is room to scale out
- C) Four channels are active, but all RX interrupts land on one
- D) `Combined: n/a` means channels are off and RSS is disabled

#### Why

"Pre-set maximums" is what the device can do; "Current hardware
settings" is what it runs. RX 4 against RX 1 is headroom.

#### Why not

- A) The maximum says 4.
- C) Only one RX channel is current.
- D) `n/a` only means this device reports separate RX/TX counts rather
  than combined channels.

### Step 2 — the change

#### Format

command-recall

#### Stem

Which command sets veth1 to 4 RX and 4 TX channels?

#### Why

`-L` (`--set-channels`) takes `rx`, `tx`, `other` or `combined`
counts; the device then exposes one queue directory per channel in
sysfs.

### Step 3 — the follow-up

#### Format

what-breaks

#### Scenario

Now that each of the 4 CPUs has its own queue, a teammate adds
`echo f > rps_cpus` on every rx queue "to spread load even more".

#### Stem

What does that buy?

#### Options

- A) Little: with a queue per CPU, RPS is likely redundant overhead
- B) Receive throughput quadruples again, as RPS stacks on the queues
- C) The device switches its own queue hashing off once RPS is set
- D) Packet order breaks within flows because RPS sprays each packet

#### Why

The kernel's scaling guide: if a hardware receive queue is mapped to
each CPU, RPS is probably redundant — it only adds a software hash and a
cross-CPU hand-off per packet.

#### Why not

- B) There are no idle CPUs left for RPS to recruit.
- C) RPS and queue selection are independent layers.
- D) RPS hashes per flow, so in-flow order is preserved.

### Answer

1: B
2: `ethtool -L veth1 rx 4 tx 4`
3: A

### Why

Read capability before changing it, change it with the matching
set-flag, then stop: once queues match CPUs, extra software steering
adds cost without new parallelism. RPS earns its keep when queues are
fewer than CPUs.

### Handle

Match queues to CPUs; add RPS only when queues run short.

### Verified-output
Step 1 is verbatim. After the change:

```
$ ethtool -L veth1 rx 4 tx 4; echo rc=$?
rc=0
$ ethtool -l veth1 | tail -5
Current hardware settings:
RX:		4
TX:		4
Other:		n/a
Combined:	n/a
$ ls /sys/class/net/veth1/queues/
rx-0
rx-1
rx-2
rx-3
tx-0
tx-1
tx-2
tx-3
```

docker ubuntu:24.04 (--privileged, ethtool 6.7), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

what-breaks

#### Stem

What does the teammate's RPS change buy?

#### Scenario

On a 4-CPU host, veth1 carried all its receive work on one queue until
`ethtool -L veth1 rx 4 tx 4` gave it four RX queues, one per CPU. A
teammate then adds `echo f > rps_cpus` on every rx queue "to spread
load even more".

#### Options

- A) Little: with a queue per CPU, RPS is likely redundant overhead
- B) Receive throughput quadruples again, as RPS stacks on the queues
- C) The device switches its own queue hashing off once RPS is set
- D) Packet order breaks within flows because RPS sprays each packet

#### Answer

A

#### Why

The kernel's scaling guide: if a hardware receive queue is mapped to
each CPU, RPS is probably redundant — it only adds a software hash and a
cross-CPU hand-off per packet. RPS earns its keep when queues are fewer
than CPUs.

#### Why not

- B) There are no idle CPUs left for RPS to recruit.
- C) RPS and queue selection are independent layers.
- D) RPS hashes per flow, so in-flow order is preserved.

## linux-L4-04-network-internals-q14

```yaml
id: linux-L4-04-network-internals-q14
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: review-diff
title: "Honest captures, costly receives"
intent: [polish]
difficulty: 4
tags: [gro, offloads, review]
source: https://docs.kernel.org/networking/segmentation-offloads.html
last-verified: 2026-09-26
status: verified
```

### Stem

The PR says "turn GRO off fleet-wide so tcpdump stops showing fake
giant packets". Which line do you block, with which comment?

### Diff

```diff
--- a/etc/systemd/system/nic-tuning.service
+++ b/etc/systemd/system/nic-tuning.service
@@ -5,3 +5,4 @@
 [Service]
 Type=oneshot
 ExecStart=/usr/sbin/ethtool -G eth0 rx 4096
+ExecStart=/usr/sbin/ethtool -K eth0 gro off
```

### Comments

- A) gro off only changes what tcpdump displays; stack work is unchanged
- B) Every received segment now pays its own stack trip: more CPU per byte
- C) gro off also disables TSO on transmit, halving outbound throughput
- D) ethtool -K state lives in NIC firmware, so the unit is redundant

### Answer

line 7, B

### Why

GRO exists to amortize per-packet stack traversal: N same-flow segments
become one SKB and pay roughly one trip up the stack. Turning it off
permanently makes every host pay per packet on every receive, all to
fix a capture artifact. Toggle it during a capture, or capture off-host
on a mirror port.

### Why not

- A) The captured sizes change because the stack's input changes — the
  saved work is exactly what disappears.
- C) GRO is receive-side; transmit segmentation is governed separately
  by TSO/GSO.
- D) ethtool -K changes are runtime driver state and do not survive a
  reboot; the unit is how they persist.

### Handle

GRO off trades a prettier capture for CPU on every packet.

### Launch

#### Format

debug-snippet

#### Stem

The PR says "turn GRO off fleet-wide so tcpdump stops showing fake
giant packets". Which review comment names the real risk?

#### Code

```diff
--- a/etc/systemd/system/nic-tuning.service
+++ b/etc/systemd/system/nic-tuning.service
@@ -5,3 +5,4 @@
 [Service]
 Type=oneshot
 ExecStart=/usr/sbin/ethtool -G eth0 rx 4096
+ExecStart=/usr/sbin/ethtool -K eth0 gro off
```

#### Options

- A) gro off only changes what tcpdump displays; stack work is unchanged
- B) Every received segment now pays its own stack trip: more CPU per byte
- C) gro off also disables TSO on transmit, halving outbound throughput
- D) ethtool -K state lives in NIC firmware, so the unit is redundant

#### Answer

B

#### Why not

- A) The captured sizes change because the stack's input changes — the
  saved work is exactly what disappears.
- C) GRO is receive-side; transmit segmentation is governed separately
  by TSO/GSO.
- D) ethtool -K changes are runtime driver state and do not survive a
  reboot; the unit is how they persist.

## linux-L4-04-network-internals-q15

```yaml
id: linux-L4-04-network-internals-q15
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: review-diff
title: "Steering the already steered"
intent: [refresh, polish]
difficulty: 5
tags: [rps, rss, review]
source: https://docs.kernel.org/networking/scaling.html
last-verified: 2026-09-26
status: verified
```

### Stem

A tuning script for a 16-CPU box whose NIC already has one RX queue per
CPU. Which line do you block, with which comment?

### Diff

```diff
--- a/usr/local/sbin/net-tune.sh
+++ b/usr/local/sbin/net-tune.sh
@@ -1,3 +1,6 @@
 #!/bin/sh
 # 16 CPUs; eth0 exposes 16 RX queues, one IRQ pinned per CPU
 ethtool -L eth0 combined 16
+for q in /sys/class/net/eth0/queues/rx-*; do
+  echo ffff > "$q/rps_cpus"
+done
```

### Comments

- A) With a queue per CPU, RPS is redundant and adds a cross-CPU hop
- B) ffff is an invalid mask on 16 CPUs, so the write fails outright
- C) rps_cpus must be set before ethtool -L or the new queues ignore it
- D) RPS masks reorder packets within each flow, breaking TCP for all

### Answer

line 8, A

### Why

RSS already lands each flow on a queue whose IRQ is pinned to its own
CPU. An all-CPU RPS mask re-hashes every packet in software and hands it
to a possibly different CPU, adding an inter-processor interrupt and
cache misses for no extra parallelism — the scaling guide calls RPS
"probably redundant and unnecessary" in exactly this layout.

### Why not

- B) ffff sets bits 0–15: all sixteen CPUs, a valid mask here.
- C) The queue directories exist only after `ethtool -L`; setting the
  mask afterwards is the only order that works.
- D) RPS picks the CPU from a flow hash, so in-flow order is preserved.

### Handle

RSS with a queue per CPU makes RPS pure overhead.

### Launch

#### Format

debug-snippet

#### Stem

A tuning script for a 16-CPU box whose NIC already has one RX queue per
CPU. Which review comment names the real risk?

#### Code

```diff
--- a/usr/local/sbin/net-tune.sh
+++ b/usr/local/sbin/net-tune.sh
@@ -1,3 +1,6 @@
 #!/bin/sh
 # 16 CPUs; eth0 exposes 16 RX queues, one IRQ pinned per CPU
 ethtool -L eth0 combined 16
+for q in /sys/class/net/eth0/queues/rx-*; do
+  echo ffff > "$q/rps_cpus"
+done
```

#### Options

- A) With a queue per CPU, RPS is redundant and adds a cross-CPU hop
- B) ffff is an invalid mask on 16 CPUs, so the write fails outright
- C) rps_cpus must be set before ethtool -L or the new queues ignore it
- D) RPS masks reorder packets within each flow, breaking TCP for all

#### Answer

A

#### Why not

- B) ffff sets bits 0–15: all sixteen CPUs, a valid mask here.
- C) The queue directories exist only after `ethtool -L`; setting the
  mask afterwards is the only order that works.
- D) RPS picks the CPU from a flow hash, so in-flow order is preserved.

## linux-L4-04-network-internals-q16

```yaml
id: linux-L4-04-network-internals-q16
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: read-the-output
title: "Fourteen thousand on a 1500 MTU"
intent: [learn, polish]
trap: true
difficulty: 4
tags: [tso, tcpdump-accuracy, offloads]
source: https://docs.kernel.org/networking/segmentation-offloads.html
last-verified: 2026-09-26
status: verified
```

### Stem

The sender's capture on a 1500-MTU veth shows these lengths. A teammate
files "kernel ignores MTU". What is actually going on?

### Output

```console
$ ethtool -k veth0 | grep -E "^(tcp-segmentation-offload|generic-segmentation-offload|generic-receive-offload|rx-gro-hw|large-receive-offload):"
tcp-segmentation-offload: on
generic-segmentation-offload: on
generic-receive-offload: off
large-receive-offload: off [fixed]
rx-gro-hw: off [fixed]
$ tcpdump -i veth0 -nn "tcp dst port 5201"
19:30:27.100688 IP 10.10.0.1.37498 > 10.10.0.2.5201: Flags [P.], seq 14517:28997, ack 1, win 502, options [nop,nop,TS val 1049514044 ecr 918842718], length 14480
19:30:27.100690 IP 10.10.0.1.37498 > 10.10.0.2.5201: Flags [P.], seq 28997:43477, ack 1, win 502, options [nop,nop,TS val 1049514044 ecr 918842718], length 14480
19:30:27.100693 IP 10.10.0.1.37498 > 10.10.0.2.5201: Flags [P.], seq 46373:68093, ack 1, win 502, options [nop,nop,TS val 1049514044 ecr 918842718], length 21720
```

### Options

- A) The veth driver ignores its MTU, so the oversized frames really leave
- B) tcpdump reassembles IP fragments and prints each datagram as one
- C) The tap sees super-segments before segmentation; the wire never does
- D) Jumbo frames were negotiated with the peer, overriding the MTU

### Answer

C

### Why

With TSO on, the stack builds one large segment and leaves the slicing
to the device, and the capture tap sits before that point. 14480 is
exactly 10 × 1448 — ten MSS-sized payloads riding as one buffer. Host
captures are fine for flow and payload analysis but not for per-packet
wire sizes.

### Why not

- A) The MTU still rules: each buffer carries gso_size = MSS, and any
  path that must emit real frames segments it to that size.
- B) tcpdump prints IP fragments individually; it never reassembles
  them.
- D) No such negotiation exists; MSS is advertised per connection and
  the MTU is local.

### Handle

Host captures show pre-TSO buffers, not wire packets.

### Verified-output
Two network namespaces joined by a veth pair, `iperf3` bulk traffic;
the ethtool lines and the tcpdump lines (first three data segments over
10000 bytes) come from the same run.

docker ubuntu:24.04 (--privileged, tcpdump 4.99.4, iperf3 3.16), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

The sender's capture on a 1500-MTU veth shows these lengths. A teammate
files "kernel ignores MTU". What is actually going on?

#### Code

```console
$ ethtool -k veth0 | grep -E "^(tcp-segmentation-offload|generic-segmentation-offload|generic-receive-offload|rx-gro-hw|large-receive-offload):"
tcp-segmentation-offload: on
generic-segmentation-offload: on
generic-receive-offload: off
large-receive-offload: off [fixed]
rx-gro-hw: off [fixed]
$ tcpdump -i veth0 -nn "tcp dst port 5201"
19:30:27.100688 IP 10.10.0.1.37498 > 10.10.0.2.5201: Flags [P.], seq 14517:28997, ack 1, win 502, options [nop,nop,TS val 1049514044 ecr 918842718], length 14480
19:30:27.100690 IP 10.10.0.1.37498 > 10.10.0.2.5201: Flags [P.], seq 28997:43477, ack 1, win 502, options [nop,nop,TS val 1049514044 ecr 918842718], length 14480
19:30:27.100693 IP 10.10.0.1.37498 > 10.10.0.2.5201: Flags [P.], seq 46373:68093, ack 1, win 502, options [nop,nop,TS val 1049514044 ecr 918842718], length 21720
```

#### Options

- A) The veth driver ignores its MTU, so the oversized frames really leave
- B) tcpdump reassembles IP fragments and prints each datagram as one
- C) The tap sees super-segments before segmentation; the wire never does
- D) Jumbo frames were negotiated with the peer, overriding the MTU

#### Answer

C

#### Why not

- A) The MTU still rules: each buffer carries gso_size = MSS, and any
  path that must emit real frames segments it to that size.
- B) tcpdump prints IP fragments individually; it never reassembles
  them.
- D) No such negotiation exists; MSS is advertised per connection and
  the MTU is local.

## linux-L4-04-network-internals-q17

```yaml
id: linux-L4-04-network-internals-q17
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: predict-run
title: "GSO still on, oddly small"
intent: [polish]
trap: true
difficulty: 5
tags: [tso, gso, tcpdump-accuracy]
source: https://docs.kernel.org/networking/segmentation-offloads.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same veth, same bulk transfer, but TSO is switched off while GSO stays
on. What is the largest `length` the sender's capture prints?

### Code

```console
# ip netns exec a ethtool -K veth0 tso off        # generic-segmentation-offload stays on
# ip netns exec a timeout 3 tcpdump -i veth0 -nn -c 400 "tcp dst port 5201" > /tmp/c.txt &
# ip netns exec a iperf3 -c 10.10.0.2 -t 2 > /dev/null; wait
# grep -o "length [0-9]*" /tmp/c.txt | awk '{print $2}' | sort -n | tail -1
```

### Answer

`1448`

### Why

GSO is software segmentation for devices that cannot do it: with TSO
off, the stack still builds large segments, but the kernel splits them
itself before transmit. On this path the capture already saw MSS-sized
packets. 1448 = 1500 − 20 (IPv4) − 20 (TCP) − 12 (timestamp option).

### Handle

GSO slices in software before the tap sees it.

### Deeper

What does turning GSO off as well change here? — Nothing visible: the
maximum stayed 1448 (verified), so `tso off` alone was enough for honest
sizes.

### Verified-output
```
tcp-segmentation-offload: off
generic-segmentation-offload: on
max len: 1448
```

TSO on for comparison: `max len: 65160`. docker ubuntu:24.04 (--privileged, tcpdump 4.99.4,
iperf3 3.16), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

On a 1500-MTU veth pair carrying an iperf3 bulk transfer, TSO is
switched off while GSO stays on. What is the largest `length` the
sender's capture prints?

#### Code

```console
# ip netns exec a ethtool -K veth0 tso off        # generic-segmentation-offload stays on
# ip netns exec a timeout 3 tcpdump -i veth0 -nn -c 400 "tcp dst port 5201" > /tmp/c.txt &
# ip netns exec a iperf3 -c 10.10.0.2 -t 2 > /dev/null; wait
# grep -o "length [0-9]*" /tmp/c.txt | awk '{print $2}' | sort -n | tail -1
```

#### Options

- A) `65160`
- B) `1460`
- C) `1500`
- D) `1448`

#### Answer

D

#### Why not

- A) 65160 is the maximum with TSO on (verified): GSO still being on is
  taken to mean large buffers reach the tap, but GSO segments in
  software before it.
- B) 1500 − 40 counts the IPv4 and TCP headers but forgets the 12-byte
  timestamp option every segment carries.
- C) tcpdump's `length` here is the TCP payload; 1500 is the MTU, which
  also has to hold the headers.

## linux-L4-04-network-internals-q18

```yaml
id: linux-L4-04-network-internals-q18
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: predict-run
title: "Jumbo arithmetic"
intent: [polish]
variant-of: linux-L4-04-network-internals-q17
difficulty: 4
tags: [mtu, mss, tcpdump-accuracy]
source: https://docs.kernel.org/networking/segmentation-offloads.html
last-verified: 2026-09-26
status: verified
```

### Stem

Both veth ends move to MTU 9000, with TSO and GSO off. What is the
largest `length` the sender's capture prints now?

### Code

```console
# ip -n a link set veth0 mtu 9000; ip -n b link set veth1 mtu 9000
# ip netns exec a ethtool -K veth0 tso off gso off
# (same capture and transfer as the parent item)
```

### Answer

`8948`

### Why

Same arithmetic at a new MTU: 9000 − 20 (IPv4) − 20 (TCP) − 12
(timestamps) = 8948 bytes of payload per segment.

### Handle

Payload = MTU − 52 with IPv4, TCP and timestamps.

### Verified-output
```
max len: 8948
```

docker ubuntu:24.04 (--privileged, tcpdump 4.99.4, iperf3 3.16), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

Both ends of a veth pair move to MTU 9000, with TSO and GSO off, and an
iperf3 bulk transfer runs. What is the largest `length` the sender's
capture prints?

#### Code

```console
# ip -n a link set veth0 mtu 9000; ip -n b link set veth1 mtu 9000
# ip netns exec a ethtool -K veth0 tso off gso off
# ip netns exec a timeout 3 tcpdump -i veth0 -nn -c 400 "tcp dst port 5201" > /tmp/c.txt &
# ip netns exec a iperf3 -c 10.10.0.2 -t 2 > /dev/null; wait
# grep -o "length [0-9]*" /tmp/c.txt | awk '{print $2}' | sort -n | tail -1
```

#### Options

- A) `8960`
- B) `8948`
- C) `1448`
- D) `9000`

#### Answer

B

#### Why not

- A) 9000 − 40 counts the IPv4 and TCP headers but forgets the 12-byte
  timestamp option every segment carries.
- C) The MSS is not pinned at the 1500-MTU value; each end advertises
  it from its own MTU, so it grows with the jumbo MTU.
- D) tcpdump's `length` here is the TCP payload; the MTU also has to
  hold the headers.

## linux-L4-04-network-internals-q19

```yaml
id: linux-L4-04-network-internals-q19
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: tap-line
title: "Flow count, filed as CPU mask"
intent: [polish]
trap: true
difficulty: 4
tags: [rps, rfs, sysfs]
source: https://docs.kernel.org/networking/scaling.html
last-verified: 2026-09-26
status: verified
```

### Stem

This script should enable RPS on CPUs 0–3, then give each queue a
2048-entry RFS flow table. Afterwards rps_flow_cnt still reads 0. Which
line is the bug?

### Code

```bash
for q in /sys/class/net/veth1/queues/rx-*; do
  echo f > "$q/rps_cpus"
done
for q in /sys/class/net/veth1/queues/rx-*; do
  echo 2048 > "$q/rps_cpus"
done
```

### Bug

the flow count is written into rps_cpus (as a hex CPU mask) instead of
rps_flow_cnt

### Answer

5

### Why

RFS sizing lives in `rps_flow_cnt`; `rps_cpus` is a hex CPU bitmap.
Line 5 therefore tries to set the mask 0x2048 (CPUs 3, 6 and 13). On a
4-CPU host the kernel rejects it, and RFS never gets its table; on a
larger box the write would succeed and silently re-steer the queue.

### Why not

- Line 2 is correct: `f` is CPUs 0–3, exactly the intent.
- Line 4 loops over the right directories; only the target file is
  wrong.

### Handle

rps_cpus takes a CPU mask; the flow table is rps_flow_cnt.

### Verified-output
```
/tmp/rps.sh: line 5: echo: write error: Value too large for defined data type
rc=1
rps_cpus: f  rps_flow_cnt: 0
```

One error line per rx queue (veth1 had 4 after q13's change; one shown).
With line 5 fixed to `rps_flow_cnt`: `rc=0`, `rps_cpus: f
rps_flow_cnt: 2048`. docker ubuntu:24.04 (--privileged, bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6), 4 CPUs

### Launch

#### Format

debug-snippet

#### Stem

This script should enable RPS on CPUs 0–3, then give each queue a
2048-entry RFS flow table. Afterwards rps_flow_cnt still reads 0. What
is the bug?

#### Code

```bash
for q in /sys/class/net/veth1/queues/rx-*; do
  echo f > "$q/rps_cpus"
done
for q in /sys/class/net/veth1/queues/rx-*; do
  echo 2048 > "$q/rps_cpus"
done
```

#### Options

- A) Line 2 writes `f`, but rps_cpus expects a CPU list such as `0-3`
- B) Line 1 globs rx-* queues, but RPS settings live under the tx-* ones
- C) rps_flow_cnt reads 0 until the global rps_sock_flow_entries is set
- D) Line 5 writes the flow count to rps_cpus, which parses it as a mask

#### Answer

D

#### Why not

- A) rps_cpus takes a hex bitmap; `f` is CPUs 0–3, and writing `0-3`
  is rejected with `Invalid argument` (verified).
- B) RPS is receive steering and lives under rx-N; the tx-N directories
  hold XPS's `xps_cpus`.
- C) rps_sock_flow_entries gates whether RFS steers, not what the file
  holds: with the global at 0, writing 2048 to rps_flow_cnt reads back
  2048 (verified). Here nothing ever writes rps_flow_cnt.

## linux-L4-04-network-internals-q20

```yaml
id: linux-L4-04-network-internals-q20
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: min-edit
title: "Four CPUs is not 4"
intent: [learn, polish]
difficulty: 4
tags: [rps, cpu-mask, sysfs]
source: https://docs.kernel.org/networking/scaling.html
last-verified: 2026-09-26
status: verified
```

### Stem

This was meant to spread rx-0's softirq work across CPUs 0–3. Fix it
with a one-token change.

### Code

```console
# echo 4 > /sys/class/net/veth1/queues/rx-0/rps_cpus
# cat /sys/class/net/veth1/queues/rx-0/rps_cpus
4
```

### Answer

`echo f > /sys/class/net/veth1/queues/rx-0/rps_cpus` (accepted: `0f`)

### Expected

```
f
```

### Why

rps_cpus is a bitmap, not a count: `4` is binary 0100, CPU 2 alone. CPUs
0–3 are bits 0–3, binary 1111, hex `f`.

### Handle

CPU masks are bitmaps; four CPUs is f, not 4.

### Verified-output
```
# echo 4 > .../rx-0/rps_cpus; cat .../rx-0/rps_cpus
4
# echo f > .../rx-0/rps_cpus; cat .../rx-0/rps_cpus
f
```

Paths shortened in this listing. docker ubuntu:24.04 (--privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

fill-blank

#### Stem

A teammate wrote `4` here, meaning "four CPUs". Fill the blank so rx-0's
softirq work spreads across CPUs 0–3.

#### Code

```console
# echo ____ > /sys/class/net/veth1/queues/rx-0/rps_cpus
```

#### Answer

`f` (accepted: `0f`, `F`)

## linux-L4-04-network-internals-q21

```yaml
id: linux-L4-04-network-internals-q21
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: min-edit
title: "The upper pair only"
intent: [polish]
variant-of: linux-L4-04-network-internals-q20
difficulty: 4
tags: [rps, cpu-mask, sysfs]
source: https://docs.kernel.org/networking/scaling.html
last-verified: 2026-09-26
status: verified
```

### Stem

Now rx-0 should steer only to CPUs 2 and 3. Fix the value with a
one-token change.

### Code

```console
# echo 23 > /sys/class/net/veth1/queues/rx-0/rps_cpus
```

### Answer

`echo c > /sys/class/net/veth1/queues/rx-0/rps_cpus` (accepted: `0c`)

### Expected

```
c
```

### Why

Bits 2 and 3 set is binary 1100, hex `c`. `23` is read as hex 0x23 —
CPUs 0, 1 and 5 — not as "CPUs 2 and 3". On this 4-CPU host CPU 5 does
not exist, so the kernel rejects the write (EOVERFLOW) and RPS stays off.

### Handle

Name CPUs as bits, then write the bits in hex.

### Verified-output
```
# echo 23 > .../rx-0/rps_cpus; cat .../rx-0/rps_cpus
bash: line 19: echo: write error: Value too large for defined data type
0
# echo c > .../rx-0/rps_cpus; cat .../rx-0/rps_cpus
c
```

Paths shortened in this listing. docker ubuntu:24.04 (--privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

fill-blank

#### Stem

A teammate wrote `23` here, meaning "CPUs 2 and 3". Fill the blank so
rx-0 steers only to CPUs 2 and 3.

#### Code

```console
# echo ____ > /sys/class/net/veth1/queues/rx-0/rps_cpus
```

#### Answer

`c` (accepted: `0c`, `C`)

## linux-L4-04-network-internals-q22

```yaml
id: linux-L4-04-network-internals-q22
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: trace-state
title: "Budget spent, stay awake"
intent: [learn]
difficulty: 4
tags: [napi, budget, interrupts]
source: https://docs.kernel.org/networking/napi.html
last-verified: 2026-09-26
status: verified
```

### Stem

A NAPI driver's poll runs with budget 64 and 150 packets waiting.
Fill in the RX interrupt state after the third poll.

### Code

```c
static int my_poll(struct napi_struct *napi, int budget)
{
	int work = my_rx(napi, budget);     /* handle up to budget packets */

	if (work == budget)
		return budget;                  /* more waiting: poll again */
	if (napi_complete_done(napi, work))
		my_unmask_rx_irq();             /* drained: interrupts back on */
	return work;
}
```

### Frames

| Poll | Waiting before | Processed | Returned | RX IRQ after |
| --- | --- | --- | --- | --- |
| 1 | 150 | 64 | 64 | masked |
| 2 | 86 | 64 | 64 | masked |
| 3 | 22 | 22 | 22 | ? |

### Answer

`unmasked` (accepted: re-enabled, on)

### Why

A poll that consumes its whole budget returns exactly `budget` and stays
scheduled, so interrupts stay masked. The third poll finds fewer packets
than its budget, calls napi_complete_done(), and only after that
succeeds unmasks the IRQ — the next packet will interrupt again.

### Handle

Under budget: complete, then unmask. At budget: keep polling.

### Launch

#### Format

predict-output

#### Stem

This poll runs with budget 64 and 150 packets waiting, so successive
polls process 64, 64 and 22; napi_complete_done() succeeds whenever it
is called. At the end of which poll is the RX interrupt unmasked?

#### Code

```c
static int my_poll(struct napi_struct *napi, int budget)
{
	int work = my_rx(napi, budget);     /* handle up to budget packets */

	if (work == budget)
		return budget;                  /* more waiting: poll again */
	if (napi_complete_done(napi, work))
		my_unmask_rx_irq();             /* drained: interrupts back on */
	return work;
}
```

#### Options

- A) Poll 1, since that poll took the packets that raised the interrupt
- B) Poll 2, the first poll to leave fewer than a budget's worth waiting
- C) Poll 3, the first poll that processes fewer packets than its budget
- D) A fourth poll, which finds the ring empty and returns zero packets

#### Answer

C

#### Why not

- A) Unmasking after the first batch is the pre-NAPI, per-interrupt
  model; poll 1 used its whole budget, so it returns 64 and stays
  scheduled with interrupts masked.
- B) The poll judges only the work it did, not what is left: poll 2
  also processed a full 64, so it returns budget and keeps polling.
- D) No fourth poll happens: poll 3's napi_complete_done() released
  the instance, and the next packet raises an interrupt instead.

## linux-L4-04-network-internals-q23

```yaml
id: linux-L4-04-network-internals-q23
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: parsons
title: "Measure the wire, not the buffer"
intent: [refresh]
difficulty: 4
tags: [offloads, tcpdump, procedure]
source: https://man7.org/linux/man-pages/man8/ethtool.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Get honest per-segment sizes from the sender's own capture on veth0 in
namespace `a`, peer 10.10.0.2 running `iperf3 -s`.

### Lines

```
ip netns exec a ethtool -K veth0 tso off gso off
ip netns exec a timeout 3 tcpdump -i veth0 -nn -w /tmp/c.pcap "tcp dst port 5201" &
sleep 0.5
ip netns exec a iperf3 -c 10.10.0.2 -t 2 > /dev/null
wait
tcpdump -r /tmp/c.pcap -nn | grep -o "length [0-9]*" | sort -k2 -n | tail -1
```

### Decoys

- `ip netns exec b ethtool -K veth1 gro off` — GRO shapes what the receiver sees; the sender's capture is set by TSO/GSO
- `ip netns exec a ethtool -K veth0 lro off` — LRO is also receive-side, and reported `off [fixed]` on veth anyway

### Answer

in order

### Why

Offloads must be off before the traffic is generated, or the capture
holds pre-segmentation buffers. The capture must be listening before
the transfer starts, and the file is read only after tcpdump exits and
flushes it.

### Handle

Offloads off, capture on, traffic, then read.

### Verified-output
```
length 1448
```

Largest `length` with TSO off (GSO on, and with both off). docker ubuntu:24.04 (--privileged, tcpdump
4.99.4, iperf3 3.16), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

order-steps

#### Stem

Order the steps that get honest per-segment sizes from the sender's own
capture on veth0 in namespace `a`, with peer 10.10.0.2 running
`iperf3 -s`.

#### Steps

- A) `ip netns exec a iperf3 -c 10.10.0.2 -t 2 > /dev/null`
- B) `tcpdump -r /tmp/c.pcap -nn | grep -o "length [0-9]*" | sort -k2 -n | tail -1`
- C) `ip netns exec a ethtool -K veth0 tso off gso off`
- D) `ip netns exec a timeout 3 tcpdump -i veth0 -nn -w /tmp/c.pcap "tcp dst port 5201" &` then `sleep 0.5`
- E) `wait`

#### Answer

C, D, A, E, B

## linux-L4-04-network-internals-q24

```yaml
id: linux-L4-04-network-internals-q24
skill: linux
level: L4
lesson: linux-L4-04-network-internals
format: fill-blank
title: "Lists for humans"
intent: [learn, refresh]
variant-of: linux-L4-04-network-internals-q11
difficulty: 4
tags: [irq-affinity, smp-affinity-list, interrupts]
source: https://docs.kernel.org/core-api/irq/irq-affinity.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to pin IRQ 45 to CPUs 2 and 3 using a CPU list rather
than a bitmask.

### Code

```console
echo 2-3 > /proc/irq/45/____
```

### Answer

`smp_affinity_list`

### Why

`smp_affinity_list` accepts the same setting as a CPU list (`2-3`,
`0,4`), sparing the hex arithmetic — and on very large machines it
avoids long runs of zero-filled mask words.

### Handle

smp_affinity takes hex masks; smp_affinity_list takes CPU lists.

### Verified-output
Read-only, IRQ 1 on a 4-CPU host: the same set in both forms.

```
irq 1: f list=0-3
```

docker ubuntu:24.04 (--privileged, read only), kernel 6.8.0-134-generic (Lima VM k6)

