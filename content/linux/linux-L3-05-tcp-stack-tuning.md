---
lesson: linux-L3-05-tcp-stack-tuning
title: "TCP stack behavior & tuning"
skill: linux
track: networking
level: L3
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-26
---

## linux-L3-05-tcp-stack-tuning-q01

```yaml
id: linux-L3-05-tcp-stack-tuning-q01
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: order-steps
title: "Three packets to a socket"
intent: [learn]
difficulty: 3
tags: [three-way-handshake, tcp-states]
source: https://www.rfc-editor.org/rfc/rfc9293
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a TCP connection establishment between a client and
a listening server, including the state each side enters.

### Steps

- A) The client sends a SYN carrying its initial sequence number and
  enters SYN-SENT
- B) The server responds with SYN-ACK (its own ISN, acknowledging the
  client's) and enters SYN-RECEIVED
- C) The client sends the final ACK and enters ESTABLISHED
- D) The server processes the ACK, enters ESTABLISHED, and the
  connection moves to the listener's accept queue

### Answer

A, B, C, D

### Why

The three-way handshake synchronizes both sides' sequence numbers: SYN,
then SYN-ACK, then ACK. On Linux the connection sits in the SYN queue
while half-open (SYN-RECEIVED) and is appended to the accept queue only
when the final ACK arrives — which is why those two queues are tuned by
different knobs.

### Handle

Half-open waits in the SYN queue; complete waits for accept().

## linux-L3-05-tcp-stack-tuning-q02

```yaml
id: linux-L3-05-tcp-stack-tuning-q02
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: mcq
title: "The closer's waiting room"
intent: [learn, refresh]
difficulty: 3
tags: [time-wait, tcp-states, active-close]
source: https://www.rfc-editor.org/rfc/rfc9293
last-verified: 2026-09-26
status: verified
```

### Stem

What is the TIME-WAIT state for?

### Options

- A) It marks connections whose peer vanished without sending any FIN
- B) It flags connections that lost packets during their teardown
- C) It holds the socket open until the local app finally calls close()
- D) It absorbs stray segments and re-ACKs a resent FIN after closing

### Answer

D

### Why

The side that closes first waits in TIME-WAIT (2×MSL; 60 seconds on
Linux) so that stray segments from the old incarnation die out before
the 4-tuple can be reused, and so it can re-acknowledge the peer's FIN
if the last ACK was lost. Piles of TIME-WAIT sockets are the normal
signature of being the side that initiates closes.

### Why not

- A) Detecting a silently vanished peer is keepalive's job; TIME-WAIT
  follows a completed close exchange.
- B) TIME-WAIT occurs on every clean active close, loss or not.
- C) Waiting for the local application to close is CLOSE-WAIT — the
  passive side's state, and the frequent confusion.

### Handle

Close first, wait 2×MSL: stray segments die before reuse.

## linux-L3-05-tcp-stack-tuning-q03

```yaml
id: linux-L3-05-tcp-stack-tuning-q03
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: read-the-output
title: "Twenty-five unanswered goodbyes"
intent: [refresh, polish]
trap: true
difficulty: 4
tags: [close-wait, fd-leak, tcp-states]
source: https://www.rfc-editor.org/rfc/rfc9293
last-verified: 2026-09-26
status: verified
```

### Stem

An upstream load balancer now closes idle connections to your service.
The service then shows this and dies. What is the root cause?

### Output

```console
$ ss -Htan state close-wait "( sport = :8300 )" | wc -l
35
$ tail -1 /tmp/err.txt
OSError: [Errno 24] Too many open files
```

### Options

- A) The app never close()s sockets whose peer already sent a FIN
- B) The kernel keeps CLOSE-WAIT for 2×MSL before reaping it itself
- C) tcp_fin_timeout is set too high and delays CLOSE-WAIT cleanup
- D) The load balancer never completes its own side of the teardown

### Answer

A

### Why

CLOSE-WAIT means the kernel received and acknowledged the peer's FIN
and is waiting for the local application to call close(). Nothing times
it out — the state persists as long as the process holds the
descriptor. Growth there is an application bug (a missing close on the
"peer went away" path), and each stuck socket pins an fd until the
limit is hit.

### Why not

- B) The 2×MSL timer belongs to TIME-WAIT on the closing side; no timer
  reaps CLOSE-WAIT.
- C) tcp_fin_timeout bounds orphaned FIN-WAIT-2 — the peer's end of this
  teardown, not this state.
- D) The peer did its part: its FIN is precisely what moved these
  sockets into CLOSE-WAIT.

### Handle

CLOSE-WAIT waits for your close(); no timer rescues it.

### Verified-output
Produced by the q17 server (a `continue` that skips close) running under
`ulimit -n 32`: 25 clients connected and closed, then 10 more pushed it
over the descriptor limit (their queued connections, closed by the
clients, count as CLOSE-WAIT too). Both blocks in `### Output` are
verbatim, read while the process was still alive.

docker ubuntu:24.04 (Python 3.12.3, iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

An upstream load balancer now closes idle connections to your service.
The service then shows this and dies. What is the root cause?

#### Code

```console
$ ss -Htan state close-wait "( sport = :8300 )" | wc -l
35
$ tail -1 /tmp/err.txt
OSError: [Errno 24] Too many open files
```

#### Options

- A) The app never close()s sockets whose peer already sent a FIN
- B) The kernel keeps CLOSE-WAIT for 2×MSL before reaping it itself
- C) tcp_fin_timeout is set too high and delays CLOSE-WAIT cleanup
- D) The load balancer never completes its own side of the teardown

#### Answer

A

#### Why not

- B) The 2×MSL timer belongs to TIME-WAIT on the closing side; no timer
  reaps CLOSE-WAIT.
- C) tcp_fin_timeout bounds orphaned FIN-WAIT-2 — the peer's end of this
  teardown, not this state.
- D) The peer did its part: its FIN is precisely what moved these
  sockets into CLOSE-WAIT.

## linux-L3-05-tcp-stack-tuning-q04

```yaml
id: linux-L3-05-tcp-stack-tuning-q04
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: cloze-config
title: "The ceiling on backlog"
intent: [refresh]
difficulty: 3
tags: [somaxconn, accept-queue, sysctl]
source: https://man7.org/linux/man-pages/man2/listen.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl name that caps the accept-queue (listen backlog)
length any listener on the host may request.

### Config

```conf
# /etc/sysctl.d/99-net.conf
# ceiling on the backlog value passed to listen()
net.core.____ = 8192
```

### Answer

`somaxconn`

### Why

`net.core.somaxconn` is the system-wide upper bound on a listening
socket's accept queue; a larger backlog requested via listen() is
silently capped to it. The default has been 4096 since Linux 5.4 (128
before).

### Handle

somaxconn caps every listen() backlog, silently.

### Verified-output
```
$ sysctl net.core.somaxconn
net.core.somaxconn = 4096
```

docker ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

## linux-L3-05-tcp-stack-tuning-q05

```yaml
id: linux-L3-05-tcp-stack-tuning-q05
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: predict-run
title: "Raised the ceiling, kept the floor"
intent: [refresh, polish]
trap: true
difficulty: 4
tags: [listen-backlog, somaxconn, accept-queue]
source: https://man7.org/linux/man-pages/man2/listen.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

After somaxconn goes to 65535, the service still overflows. It starts
with listen(128). What number sits in the Send-Q column?

### Code

```console
# sysctl -w net.core.somaxconn=65535
# python3 /tmp/lb.py 128 8000 3 &      # listen(128) on :8000, hold 3 s
# ss -Hltn "sport = :8000"
```

### Answer

`128` (full line: `LISTEN 0 128 0.0.0.0:8000 0.0.0.0:*`)

### Why

For a listening socket, ss's Send-Q column shows the backlog the kernel
granted: min(listen() argument, somaxconn), fixed at listen() time.
somaxconn is only a ceiling, so the app's hardcoded 128 still rules —
the fix is raising the app's own backlog, then re-creating the listener.

### Handle

Effective backlog is min(app's listen() argument, somaxconn).

### Verified-output
`/tmp/lb.py` binds the port in argv 2, calls `listen(int(argv[1]))` and
sleeps argv 3 seconds.

```
net.core.somaxconn = 65535
LISTEN 0      128    0.0.0.0:8000 0.0.0.0:*
```

docker ubuntu:24.04 (--privileged for the namespaced sysctl, iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

After somaxconn goes to 65535, the service still overflows. It starts
with listen(128). Which listener row does ss print?

#### Code

```console
# sysctl -w net.core.somaxconn=65535
# python3 /tmp/lb.py 128 8000 3 &      # listen(128) on :8000, hold 3 s
# ss -Hltn "sport = :8000"
```

#### Options

- A) `LISTEN 0 65535 0.0.0.0:8000 0.0.0.0:*`
- B) `LISTEN 0 129 0.0.0.0:8000 0.0.0.0:*`
- C) `LISTEN 0 128 0.0.0.0:8000 0.0.0.0:*`
- D) `LISTEN 0 0 0.0.0.0:8000 0.0.0.0:*`

#### Answer

C

#### Why not

- A) somaxconn is only a ceiling; the granted backlog is the smaller of
  it and the app's own 128.
- B) Linux admits one connection past the backlog before dropping, but
  Send-Q reports the granted backlog itself, not that admission slack.
- D) On a listener Send-Q is not unsent bytes; it shows the granted
  backlog.

## linux-L3-05-tcp-stack-tuning-q06

```yaml
id: linux-L3-05-tcp-stack-tuning-q06
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: cloze-config
title: "Half-open headcount"
intent: [refresh]
difficulty: 4
tags: [syn-backlog, half-open, sysctl]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl name that limits how many half-open (SYN-RECEIVED)
connections a listener may hold before SYN handling degrades.

### Config

```conf
# /etc/sysctl.d/99-net.conf
# limit on remembered half-open connection requests
net.ipv4.____ = 8192
```

### Answer

`tcp_max_syn_backlog`

### Why

`tcp_max_syn_backlog` is the per-listener limit on remembered connection
requests that have not yet received the client's final ACK. It is the
knob for SYN floods and handshake bursts, distinct from somaxconn's
completed-connection accept queue; when it overflows with syncookies
enabled, the kernel falls back to cookie-based handshakes.

### Handle

SYN queue: tcp_max_syn_backlog. Accept queue: somaxconn.

### Verified-output
The default scales with machine memory; on this 4-CPU, 8 GiB VM:

```
$ sysctl net.ipv4.tcp_max_syn_backlog
net.ipv4.tcp_max_syn_backlog = 512
```

docker ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

## linux-L3-05-tcp-stack-tuning-q07

```yaml
id: linux-L3-05-tcp-stack-tuning-q07
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: mcq
title: "Reuse, outbound only"
intent: [refresh, polish]
difficulty: 4
tags: [tcp-tw-reuse, time-wait, outbound-connections]
source: https://github.com/torvalds/linux/blob/v6.8/net/ipv4/tcp_ipv4.c
last-verified: 2026-09-26
status: verified
```

### Stem

What does setting net.ipv4.tcp_tw_reuse = 1 actually permit?

### Options

- A) Listeners may accept new inbound connections on TIME-WAIT 4-tuples
- B) Outgoing connects may reuse TIME-WAIT ports when timestamps allow
- C) The TIME-WAIT period itself drops from 60 seconds to one second
- D) TIME-WAIT bookkeeping moves to the peer, freeing local memory

### Answer

B

### Why

tcp_tw_reuse applies only to connect()-initiated (outbound) connections:
a local socket in TIME-WAIT may be reused for a new outgoing connection
when it is safe from the protocol viewpoint, which timestamps establish.
The documented default is 2 — enabled for loopback traffic only. It does
nothing for a server drowning in inbound-created TIME-WAIT.

### Why not

- A) Accepting is not covered by this knob; inbound TIME-WAIT reuse is
  handled by TCP's own timestamp/sequence rules, not a sysctl.
- C) The TIME-WAIT duration itself is a fixed constant; no sysctl
  shortens it.
- D) TCP state is strictly per-host; nothing can be delegated to the
  peer.

### Handle

tw_reuse helps the connecting side, never the listener.

## linux-L3-05-tcp-stack-tuning-q08

```yaml
id: linux-L3-05-tcp-stack-tuning-q08
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: read-the-output
title: "Window over RTT, measured"
intent: [refresh, polish]
difficulty: 4
tags: [tcp-rmem, bdp, window-size]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

A single stream across a 200 ms path crawls at 5.0 Mbit/s with zero
retransmits, far below the link. Given this evidence, what is the
bottleneck?

### Output

```console
# sysctl -w net.ipv4.tcp_rmem="4096 131072 262144"
net.ipv4.tcp_rmem = 4096 131072 262144
# ping -c1 127.0.0.1 | tail -1
rtt min/avg/max/mdev = 211.148/211.148/211.148/0.000 ms
# iperf3 -c 127.0.0.1 -t 15 -O 5 -f m
[  5]   0.00-14.99  sec  9.62 MBytes  5.38 Mbits/sec    0             sender
[  5]   0.00-15.21  sec  9.00 MBytes  4.96 Mbits/sec                  receiver
```

### Options

- A) CUBIC's default parameters cap the congestion window on long paths
- B) The path is dropping packets; the buffer sysctl is beside the point
- C) The 131072 default silently disables window scaling above 64 KB
- D) The 262144-byte receive maximum caps the window the receiver offers

### Answer

D

### Why

One stream moves at most one receive window per round trip.
Autotuning can grow the receive buffer only up to tcp_rmem's third
value, and the kernel advertises just part of that buffer as window
(the rest covers per-packet overhead), so the ceiling sits under
256 KB / 0.2 s ≈ 10.5 Mbit/s — here 5.0. A 1 Gbit/s, 200 ms path needs
~25 MB of window, so the max (and the sender's tcp_wmem) must rise.

### Why not

- A) CUBIC grows into whatever window it is offered; the
  retransmit-free run shows it never had to back off.
- B) The sender column reports 0 retransmits — there is no loss to
  blame.
- C) Window scaling is negotiated at connect time and on by default;
  the middle value is a starting size, not a cap.

### Handle

Throughput ≤ receive window ÷ RTT; tcp_rmem[2] caps the window.

### Verified-output
200 ms of added RTT came from `tc qdisc add dev lo root netem delay
100ms` (ping measured 211 ms); iperf3 ran over loopback with a 5-second
omit to skip slow start. The listing in `### Output` is verbatim
(iperf3 summary lines only); an identical earlier run gave 5.03 Mbit/s.

docker ubuntu:24.04 (--privileged, iperf3 3.16), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A single stream across a 200 ms path crawls at 5.0 Mbit/s with zero
retransmits, far below the link. Given this evidence, what is the
bottleneck?

#### Code

```console
# sysctl -w net.ipv4.tcp_rmem="4096 131072 262144"
net.ipv4.tcp_rmem = 4096 131072 262144
# ping -c1 127.0.0.1 | tail -1
rtt min/avg/max/mdev = 211.148/211.148/211.148/0.000 ms
# iperf3 -c 127.0.0.1 -t 15 -O 5 -f m
[  5]   0.00-14.99  sec  9.62 MBytes  5.38 Mbits/sec    0             sender
[  5]   0.00-15.21  sec  9.00 MBytes  4.96 Mbits/sec                  receiver
```

#### Options

- A) CUBIC's default parameters cap the congestion window on long paths
- B) The path is dropping packets; the buffer sysctl is beside the point
- C) The 131072 default silently disables window scaling above 64 KB
- D) The 262144-byte receive maximum caps the window the receiver offers

#### Answer

D

#### Why not

- A) CUBIC grows into whatever window it is offered; the
  retransmit-free run shows it never had to back off.
- B) The sender column reports 0 retransmits — there is no loss to
  blame.
- C) Window scaling is negotiated at connect time and on by default;
  the middle value is a starting size, not a cap.

## linux-L3-05-tcp-stack-tuning-q09

```yaml
id: linux-L3-05-tcp-stack-tuning-q09
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: command-recall
title: "What's on the menu"
intent: [refresh]
difficulty: 3
tags: [congestion-control, sysctl, cli]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command lists the congestion control algorithms currently
registered with the kernel and selectable on this host?

### Answer

`sysctl net.ipv4.tcp_available_congestion_control`
(accepted: `cat /proc/sys/net/ipv4/tcp_available_congestion_control`)

### Why

`tcp_available_congestion_control` shows what is registered with the
kernel (e.g. `reno cubic`, plus `bbr` once its module is loaded — a root write of `bbr` can
autoload it where the module is installed, as on stock Ubuntu);
`tcp_congestion_control` reads/sets the default applied to new sockets.
Checking availability first avoids setting an algorithm the kernel
cannot provide.

### Handle

available lists what's registered; tcp_congestion_control picks the default.

### Verified-output
```
# kernel 7.0.14-orbstack
$ sysctl net.ipv4.tcp_available_congestion_control
net.ipv4.tcp_available_congestion_control = reno cubic
# echo bbr > /proc/sys/net/ipv4/tcp_congestion_control
bash: line 1: echo: write error: No such file or directory
# kernel 6.8.0-134-generic (Ubuntu, tcp_bbr.ko installed)
$ sysctl net.ipv4.tcp_available_congestion_control
net.ipv4.tcp_available_congestion_control = reno cubic
# echo bbr > /proc/sys/net/ipv4/tcp_congestion_control; echo "rc=$?"
rc=0
$ sysctl net.ipv4.tcp_available_congestion_control
net.ipv4.tcp_available_congestion_control = reno cubic bbr
```

OrbStack's kernel has no BBR module, which is exactly the failure the
check prevents; stock Ubuntu autoloads it on the root write.
docker ubuntu:24.04 (--privileged on 6.8), kernel 7.0.14-orbstack and kernel 6.8.0-134-generic (Lima VM k6)

## linux-L3-05-tcp-stack-tuning-q10

```yaml
id: linux-L3-05-tcp-stack-tuning-q10
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: mcq
title: "Loss-driven versus model-driven"
intent: [learn]
difficulty: 4
tags: [congestion-control, cubic, bbr]
source: https://github.com/torvalds/linux/blob/v6.8/net/ipv4/tcp_bbr.c
last-verified: 2026-09-26
status: verified
```

### Stem

What is the core mechanical difference between CUBIC (the Linux
default) and BBR congestion control?

### Options

- A) CUBIC backs off on packet loss; BBR paces to measured bandwidth and RTT
- B) CUBIC is only for data centers; BBR is the kernel default everywhere else
- C) CUBIC requires TCP timestamps, while BBR cannot work without SACK
- D) CUBIC segments in the NIC, while BBR segments inside the kernel

### Answer

A

### Why

CUBIC is loss-based: it grows the window along a cubic curve and
reduces it when loss signals congestion. BBR instead continuously
estimates the bottleneck bandwidth and minimum RTT and paces
transmission to that model, so it does not treat every loss as a
congestion signal and tends to keep queues (and RTT) lower on deep-
buffered paths.

### Why not

- B) CUBIC is the Linux-wide default everywhere; BBR is opt-in via
  tcp_congestion_control.
- C) Neither has such a hard dependency; both benefit from SACK and
  timestamps but function without them.
- D) Segmentation offload is an unrelated NIC feature; both algorithms
  are kernel code.

### Handle

CUBIC reacts to loss; BBR models bandwidth and RTT.

## linux-L3-05-tcp-stack-tuning-q11

```yaml
id: linux-L3-05-tcp-stack-tuning-q11
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: cloze-config
title: "Two hours of silence"
intent: [refresh]
difficulty: 3
tags: [keepalive, sysctl, idle-connections]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl name: seconds a connection must sit idle before the
kernel sends the first keepalive probe.

### Config

```conf
# /etc/sysctl.d/99-net.conf
# idle time before the first keepalive probe (default 7200)
net.ipv4.tcp_keepalive_____ = 600
```

### Answer

`time`

### Why

`tcp_keepalive_time` sets the idle threshold before probing begins;
after it, up to `tcp_keepalive_probes` (default 9) probes are sent
every `tcp_keepalive_intvl` (default 75 s) before the connection is
declared dead. Probes are sent only on sockets that enabled
SO_KEEPALIVE.

### Handle

keepalive_time is the idle wait before the first probe.

### Verified-output
```
net.ipv4.tcp_keepalive_time = 7200
net.ipv4.tcp_keepalive_intvl = 75
net.ipv4.tcp_keepalive_probes = 9
```

docker ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

## linux-L3-05-tcp-stack-tuning-q12

```yaml
id: linux-L3-05-tcp-stack-tuning-q12
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: what-breaks
title: "Probes that arrive at the funeral"
intent: [refresh, polish]
difficulty: 4
tags: [keepalive, firewall-timeout, idle-connections]
source: https://man7.org/linux/man-pages/man7/tcp.7.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does enabling keepalive fail to fix the drops below?

### Scenario

Long-lived database connections cross a stateful firewall that drops
idle flows after 30 minutes. The app team enables SO_KEEPALIVE on the
connections but changes no sysctls. Idle connections still die.

### Options

- A) SO_KEEPALIVE refreshes firewall state for outbound traffic only
- B) The firewall discards keepalive probes since they carry no payload
- C) The first probe goes out after 7200 s idle, long after the 30 min cut
- D) Keepalive is a per-route option that must also be set in ip route

### Answer

C

### Why

Linux defaults send the first keepalive probe after two hours of idle
time (tcp(7): tcp_keepalive_time = 7200). The firewall's state entry
expires at 30 minutes, so probes start far too late to keep the flow
alive. The fix is lowering the idle threshold below the firewall
timeout — system-wide via the sysctl or per-socket with TCP_KEEPIDLE.

### Why not

- A) Traffic direction is not the issue; a probe in either direction
  would refresh state if it were sent in time.
- B) Keepalive probes are valid ACK segments; stateful firewalls
  refresh on them like any packet belonging to the flow.
- D) No such route option exists; keepalive is socket- and
  sysctl-scoped.

### Handle

Keepalive must fire before the middlebox forgets you.

## linux-L3-05-tcp-stack-tuning-q13

```yaml
id: linux-L3-05-tcp-stack-tuning-q13
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: case-file
title: "Five seats, ten guests"
intent: [refresh, polish]
difficulty: 4
tags: [accept-queue, nstat, listen-backlog]
source: https://man7.org/linux/man-pages/man2/listen.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Work the page from the socket table to the counters to the proposed
fix.

### Scenario

Clients of a small internal service report connects that hang for
seconds and then time out, while others succeed instantly. The service
calls listen(4) and handles requests in a single slow thread. You have
a root shell on the host.

### Step 1 — the listener

#### Format

read-the-output

#### Stem

What does this listener row tell you?

#### Output

```console
$ ss -ltn "sport = :8500"
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 5      4            0.0.0.0:8500      0.0.0.0:*          
```

#### Options

- A) Five connections are mid-handshake, still awaiting their final ACKs
- B) The app has accepted five connections and is still holding them
- C) Recv-Q counts bytes waiting to be read on the listening socket
- D) The accept queue holds 5 against a backlog of 4: it is full

#### Why

On a listener, Recv-Q is the current accept-queue length and Send-Q the
granted backlog. Linux admits one connection past the backlog before it
starts dropping, so 5 over 4 means the queue is full and new handshakes
are being dropped.

#### Why not

- A) Half-open connections live in the SYN queue and are not counted
  here.
- B) Accepted connections leave the queue; these are waiting for
  accept().
- C) Listening sockets carry no data stream; the columns are reused.

### Step 2 — the counters

#### Format

command-recall

#### Stem

Which command prints the absolute value of the kernel counter for
accept-queue overflows, even when it is zero?

#### Why

`nstat -a` prints absolute values rather than deltas since the last run,
and `-z` keeps zero counters, so an unmoved counter is proof, not
absence.

### Step 3 — the proposed fix

#### Format

what-breaks

#### Scenario

A teammate runs `sysctl -w net.core.somaxconn=65535`, leaves the app
untouched, and closes the page.

#### Stem

What does the listener row show afterwards?

#### Options

- A) Still Send-Q 4; the app's own listen(4) is the binding limit
- B) Send-Q 65535 at once, as the sysctl resizes live listeners
- C) Send-Q 65535 once the app next calls accept() on the socket
- D) Send-Q 0, because a raised ceiling removes the backlog limit

#### Why

The backlog is min(listen() argument, somaxconn), fixed when listen()
runs; raising the ceiling changes nothing for a socket that asked for 4.

#### Why not

- B) Existing listeners keep the backlog they were granted.
- C) accept() drains the queue; it does not re-read the sysctl.
- D) A ceiling cannot remove a limit the application itself chose.

### Answer

1: D
2: `nstat -az TcpExtListenOverflows` (accepted: adding `TcpExtListenDrops`; `nstat -az | grep -i listen`)
3: A

### Why

The listener row shows the queue full; the overflow counter shows the
kernel dropping handshakes because of it; and the backlog arithmetic
shows why a sysctl alone cannot help. The source-side fix is a larger
listen() backlog plus an app that accepts faster than clients arrive.

### Handle

Recv-Q over Send-Q on a listener: the queue is dropping.

### Verified-output
Reproduced with a listener that calls listen(4) and never accepts, then
10 simultaneous clients with a 4-second timeout. Step 1 is verbatim;
the rest:

```
Counter({'connected': 5, 'TimeoutError: timed out': 5})
$ nstat -az TcpExtListenOverflows TcpExtListenDrops TcpExtTCPReqQFullDrop
#kernel
TcpExtListenOverflows           20                 0.0
TcpExtListenDrops               20                 0.0
TcpExtTCPReqQFullDrop           0                  0.0
```

The five losers sat in SYN-SENT (`ss state syn-sent` counted 5 a second
in): their SYNs were dropped while the queue was full. After
`somaxconn=65535` with the app untouched, a fresh listen(4) still showed
`Send-Q` 4. docker ubuntu:24.04 (--privileged, iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Some clients' connects hang and time out while others succeed
instantly. The service calls listen(4) and serves from one slow thread.
What does this listener row tell you?

#### Code

```console
$ ss -ltn "sport = :8500"
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 5      4            0.0.0.0:8500      0.0.0.0:*          
```

#### Options

- A) Five connections are mid-handshake, still awaiting their final ACKs
- B) The app has accepted five connections and is still holding them
- C) Recv-Q counts bytes waiting to be read on the listening socket
- D) The accept queue holds 5 against a backlog of 4: it is full

#### Answer

D

#### Why not

- A) Half-open connections live in the SYN queue and are not counted
  here.
- B) Accepted connections leave the queue; these are waiting for
  accept().
- C) Listening sockets carry no data stream; the columns are reused.

#### Why

On a listener, Recv-Q is the current accept-queue length and Send-Q the
granted backlog. Linux admits one connection past the backlog before it
starts dropping, so 5 over 4 means the queue is full and new handshakes
are being dropped — which is why some connects hang.

## linux-L3-05-tcp-stack-tuning-q14

```yaml
id: linux-L3-05-tcp-stack-tuning-q14
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: review-diff
title: "A knob gone since 2017"
intent: [refresh, polish]
difficulty: 4
tags: [tcp-tw-recycle, sysctl, time-wait]
source: https://github.com/torvalds/linux/commit/4396e46187ca5070219b81773c4e65088dac50cc
last-verified: 2026-09-26
status: verified
```

### Stem

A proxy-tuning PR copied from an old blog post lands on a kernel 6.x
fleet. Which line do you block, with which comment?

### Diff

```diff
--- a/etc/sysctl.d/60-proxy.conf
+++ b/etc/sysctl.d/60-proxy.conf
@@ -1 +1,3 @@
 net.ipv4.tcp_tw_reuse = 1
+net.ipv4.tcp_tw_recycle = 1
+net.ipv4.tcp_fin_timeout = 30
```

### Comments

- A) fin_timeout=30 halves TIME-WAIT, so port churn gets worse, not better
- B) tw_recycle was removed from the kernel; the key no longer exists
- C) tw_recycle lives under net.core, so this path is misspelled here
- D) tw_reuse plus tw_recycle together disable TIME-WAIT altogether

### Answer

line 5, B

### Why

`tcp: remove tcp_tw_recycle` deleted the knob because it broke
connections behind NAT, and after timestamp randomization broke every
connection: per-destination timestamps stopped being monotonic. On a
current kernel `sysctl -p` reports `cannot stat` for the line and exits
1 — while still applying the other two — so the file half-works and
every boot logs a failure.

### Why not

- A) tcp_fin_timeout bounds orphaned FIN-WAIT-2; it never touches the
  TIME-WAIT timer.
- C) The knob lived under net.ipv4 while it existed; the path is not the
  problem.
- D) The two never had that interaction, and today only one exists.

### Handle

tw_recycle is gone; the NAT breakage it caused is not.

### Verified-output
The three lines as a file, applied:

```
# sysctl -p /tmp/99-tw.conf; echo "rc=$?"
net.ipv4.tcp_tw_reuse = 1
sysctl: cannot stat /proc/sys/net/ipv4/tcp_tw_recycle: No such file or directory
net.ipv4.tcp_fin_timeout = 30
rc=1
```

docker ubuntu:24.04 (--privileged, procps sysctl), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A proxy-tuning PR copied from an old blog post lands on a kernel 6.x
fleet. Which review comment names the real problem?

#### Code

```diff
--- a/etc/sysctl.d/60-proxy.conf
+++ b/etc/sysctl.d/60-proxy.conf
@@ -1 +1,3 @@
 net.ipv4.tcp_tw_reuse = 1
+net.ipv4.tcp_tw_recycle = 1
+net.ipv4.tcp_fin_timeout = 30
```

#### Options

- A) fin_timeout=30 halves TIME-WAIT, so port churn gets worse, not better
- B) tw_recycle was removed from the kernel; the key no longer exists
- C) tw_recycle lives under net.core, so this path is misspelled here
- D) tw_reuse plus tw_recycle together disable TIME-WAIT altogether

#### Answer

B

#### Why not

- A) tcp_fin_timeout bounds orphaned FIN-WAIT-2; it never touches the
  TIME-WAIT timer.
- C) The knob lived under net.ipv4 while it existed; the path is not the
  problem.
- D) The two never had that interaction, and today only one exists.

## linux-L3-05-tcp-stack-tuning-q15

```yaml
id: linux-L3-05-tcp-stack-tuning-q15
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: review-diff
title: "Bigger buffer, smaller window"
intent: [polish]
trap: true
difficulty: 4
tags: [so-rcvbuf, autotuning, bdp]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

The PR says "give the 200 ms cross-region replication stream a bigger
buffer". tcp_rmem's max on these hosts is 32 MB. Which line do you
block, with which comment?

### Diff

```diff
--- a/replicator/stream.py
+++ b/replicator/stream.py
@@ -10,4 +10,5 @@
 def open_stream(host, port):
     s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
+    s.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 262144)
     s.connect((host, port))
     return s
```

### Comments

- A) A fixed SO_RCVBUF turns autotuning off; the window can't grow past it
- B) SO_RCVBUF only takes effect when it is set after connect() returns
- C) 262144 is above rmem_max, so the call fails and raises an error
- D) SO_RCVBUF sizes only the send side; the receive window is unchanged

### Answer

line 6, A

### Why

ip-sysctl (tcp_rmem): calling setsockopt() with SO_RCVBUF disables
automatic tuning of that socket's receive buffer. Left alone, autotuning
could grow this socket toward 32 MB; pinned, it gets at most 512 KB
(socket(7): the value is clamped to rmem_max, then doubled) and only
part of that as window — around 10 Mbit/s at 200 ms, where q08 measured
6.5 Mbit/s for a 256 KB cap. The "bigger" buffer is a hard ceiling.

### Why not

- B) Reversed: it must be set before connect() so the window scale is
  negotiated with it in mind.
- C) Values above rmem_max are silently clamped, not rejected.
- D) SO_RCVBUF is the receive buffer; SO_SNDBUF is the send side.

### Handle

Setting SO_RCVBUF by hand switches receive autotuning off.

### Launch

#### Format

debug-snippet

#### Stem

The PR says "give the 200 ms cross-region replication stream a bigger
buffer". tcp_rmem's max on these hosts is 32 MB. Which review comment
names the real risk?

#### Code

```diff
--- a/replicator/stream.py
+++ b/replicator/stream.py
@@ -10,4 +10,5 @@
 def open_stream(host, port):
     s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
+    s.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 262144)
     s.connect((host, port))
     return s
```

#### Options

- A) A fixed SO_RCVBUF turns autotuning off; the window can't grow past it
- B) SO_RCVBUF only takes effect when it is set after connect() returns
- C) 262144 is above rmem_max, so the call fails and raises an error
- D) SO_RCVBUF sizes only the send side; the receive window is unchanged

#### Answer

A

#### Why not

- B) Reversed: it must be set before connect() so the window scale is
  negotiated with it in mind.
- C) Values above rmem_max are silently clamped, not rejected.
- D) SO_RCVBUF is the receive buffer; SO_SNDBUF is the send side.

## linux-L3-05-tcp-stack-tuning-q16

```yaml
id: linux-L3-05-tcp-stack-tuning-q16
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: predict-run
title: "Servers wait too"
intent: [learn, polish]
trap: true
difficulty: 4
tags: [time-wait, active-close, ss]
source: https://www.rfc-editor.org/rfc/rfc9293
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate says "TIME-WAIT is a client problem; servers never hold it."
This server closes each connection after replying. What does the count
print?

### Code

```console
$ cat /tmp/closer.py
import socket
s=socket.create_server(("0.0.0.0",8100))
while True:
    c,_=s.accept(); c.recv(1024); c.sendall(b"HTTP/1.0 200 OK\r\n\r\nok\n"); c.close()
$ for i in 1 2 3 4 5; do curl -s -o /dev/null http://127.0.0.1:8100/; done
$ ss -Htan state time-wait "( sport = :8100 )" | wc -l
```

### Answer

`5`

### Why

TIME-WAIT belongs to the active closer, whichever role it plays. This
server sends its FIN first (the reply has no length, so curl reads until
the server closes), so every connection leaves a TIME-WAIT entry on the
server's port 8100.

### Handle

Whoever sends the first FIN holds TIME-WAIT.

### Verified-output
```
5
```

docker ubuntu:24.04 (curl 8.5.0, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

A teammate says "TIME-WAIT is a client problem; servers never hold it."
This server closes each connection after replying. What does the count
print?

#### Code

```console
$ cat /tmp/closer.py
import socket
s=socket.create_server(("0.0.0.0",8100))
while True:
    c,_=s.accept(); c.recv(1024); c.sendall(b"HTTP/1.0 200 OK\r\n\r\nok\n"); c.close()
$ for i in 1 2 3 4 5; do curl -s -o /dev/null http://127.0.0.1:8100/; done
$ ss -Htan state time-wait "( sport = :8100 )" | wc -l
```

#### Options

- A) `0`
- B) `10`
- C) `5`
- D) `1`

#### Answer

C

#### Why not

- A) The teammate's rule: TIME-WAIT follows the active closer, and here
  the server sends the first FIN.
- B) Only the active closer enters TIME-WAIT; curl, closing second,
  passes through LAST-ACK and keeps nothing.
- D) Each curl used its own client port, so each connection is a
  distinct 4-tuple with its own TIME-WAIT entry.

## linux-L3-05-tcp-stack-tuning-q17

```yaml
id: linux-L3-05-tcp-stack-tuning-q17
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: tap-line
title: "The continue that forgot"
intent: [polish]
trap: true
difficulty: 4
tags: [close-wait, fd-leak, python-sockets]
source: https://www.rfc-editor.org/rfc/rfc9293
last-verified: 2026-09-26
status: verified
```

### Stem

Under this server, `ss -tan state close-wait` grows by one for every
client that connects and hangs up without sending. Which line is the
bug?

### Code

```python
import socket
srv = socket.create_server(("0.0.0.0", 8200), backlog=128)
sessions = {}
while True:
    conn, addr = srv.accept()
    sessions[addr] = conn
    data = conn.recv(1024)
    if not data:
        continue
    conn.sendall(b"ok\n")
    conn.close()
    del sessions[addr]
```

### Bug

the peer-closed path skips close() and the sessions cleanup, so the
socket stays referenced in CLOSE-WAIT forever

### Answer

9

### Why

An empty recv() means the peer sent its FIN. The kernel has already
moved the socket to CLOSE-WAIT; only the application's close() can
finish it. Line 9 jumps back to accept() with the socket still stored in
`sessions`, so nothing ever closes it.

### Why not

- Line 6 is the tempting pick: the registry keeps the reference alive,
  but registries are fine when every exit path cleans up — this one path
  does not.
- Line 11 is the correct close on the happy path.
- Line 7 is where the FIN is noticed, correctly.

### Handle

Every exit path must close; CLOSE-WAIT waits for you.

### Verified-output
After 20 clients connected and closed immediately:

```
close-wait on 8200: 20
fin-wait-2 to 8200: 20
State      Recv-Q Send-Q Local Address:Port Peer Address:Port Process
LISTEN     0      128          0.0.0.0:8200      0.0.0.0:*           
CLOSE-WAIT 0      0          127.0.0.1:8200    127.0.0.1:51556       
CLOSE-WAIT 0      0          127.0.0.1:8200    127.0.0.1:51522       
CLOSE-WAIT 0      0          127.0.0.1:8200    127.0.0.1:51490       
```

Without the `sessions` dict CPython closes the old socket when `conn` is
rebound, and only one CLOSE-WAIT ever shows (measured on
7.0.14-orbstack). docker ubuntu:24.04 (Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Under this server, `ss -tan state close-wait` grows by one for every
client that connects and hangs up without sending. What is the bug?

#### Code

```python
import socket
srv = socket.create_server(("0.0.0.0", 8200), backlog=128)
sessions = {}
while True:
    conn, addr = srv.accept()
    sessions[addr] = conn
    data = conn.recv(1024)
    if not data:
        continue
    conn.sendall(b"ok\n")
    conn.close()
    del sessions[addr]
```

#### Options

- A) Line 9: the peer-closed path skips close(), so the socket stays stored
- B) Line 6: a dict holding sockets keeps each one in CLOSE-WAIT even after close()
- C) Line 2: backlog=128 is too small, so extra clients queue up in CLOSE-WAIT
- D) Line 11: close() without a prior shutdown() leaves the connection half-closed

#### Answer

A

#### Why not

- B) The registry keeps a reference alive, but registries are fine when
  every exit path closes and cleans up — the happy path here does.
- C) The backlog bounds connections not yet accepted; these sockets were
  accepted, and CLOSE-WAIT means the peer's FIN arrived.
- D) close() is what sends this side's FIN and finishes the teardown;
  line 11 is the correct happy-path close.

## linux-L3-05-tcp-stack-tuning-q18

```yaml
id: linux-L3-05-tcp-stack-tuning-q18
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: min-edit
title: "Probe before the firewall forgets"
intent: [polish]
difficulty: 3
tags: [keepalive, tcp-keepidle, ss-timers]
source: https://man7.org/linux/man-pages/man7/tcp.7.html
last-verified: 2026-09-26
status: verified
```

### Stem

A firewall drops flows idle for 30 minutes. Make this connection send
its first keepalive probe at 10 minutes with a one-line edit, sysctls
untouched.

### Code

```python
import socket, subprocess
srv = socket.create_server(("127.0.0.1", 5432))
s = socket.create_connection(("127.0.0.1", 5432))
s.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
print(subprocess.run(["ss", "-tno", "state", "established", "( dport = :5432 )"], capture_output=True, text=True).stdout)
```

### Answer

Add after line 4: `s.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPIDLE, 600)`

### Expected

```
Recv-Q Send-Q Local Address:Port  Peer Address:PortProcess
0      0          127.0.0.1:52076    127.0.0.1:5432 timer:(keepalive,10min,0)
```

### Why

SO_KEEPALIVE only switches probing on; the idle threshold still comes
from tcp_keepalive_time (7200 s). TCP_KEEPIDLE overrides that threshold
for this socket alone, and ss's `-o` timer column shows the change.

### Handle

TCP_KEEPIDLE sets one socket's idle wait; the sysctl sets everyone's.

### Verified-output
Run as one script with the TCP_KEEPIDLE line behind a flag; before,
then after:

```
Recv-Q Send-Q Local Address:Port  Peer Address:PortProcess
0      0          127.0.0.1:57586    127.0.0.1:5432 timer:(keepalive,119min,0)

Recv-Q Send-Q Local Address:Port  Peer Address:PortProcess
0      0          127.0.0.1:57594    127.0.0.1:5432 timer:(keepalive,9min59sec,0)
```

docker ubuntu:24.04 (Python 3.12.3, iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A firewall drops flows idle for 30 minutes. Which one-line edit makes
this connection send its first keepalive probe at 10 minutes, sysctls
untouched?

#### Code

```python
import socket, subprocess
srv = socket.create_server(("127.0.0.1", 5432))
s = socket.create_connection(("127.0.0.1", 5432))
s.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 1)
print(subprocess.run(["ss", "-tno", "state", "established", "( dport = :5432 )"], capture_output=True, text=True).stdout)
```

#### Options

- A) Add `s.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPINTVL, 600)` after line 4
- B) Add `s.setsockopt(socket.IPPROTO_TCP, socket.TCP_KEEPIDLE, 600)` after line 4
- C) Replace line 4 with `s.setsockopt(socket.SOL_SOCKET, socket.SO_KEEPALIVE, 600)`
- D) Add `s.setsockopt(socket.IPPROTO_TCP, socket.TCP_USER_TIMEOUT, 600000)` after line 4

#### Answer

B

#### Why not

- A) TCP_KEEPINTVL spaces probes once probing has started; the first
  probe still waits 7200 s (timer measured at 119min).
- C) SO_KEEPALIVE is an on/off flag; 600 just means "on", and the timer
  stays at 119min.
- D) TCP_USER_TIMEOUT bounds how long sent data may stay unacknowledged;
  it leaves the keepalive timer at 119min.

## linux-L3-05-tcp-stack-tuning-q19

```yaml
id: linux-L3-05-tcp-stack-tuning-q19
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: trace-state
title: "Half a goodbye"
intent: [learn]
difficulty: 3
tags: [tcp-states, half-close, close-wait]
source: https://www.rfc-editor.org/rfc/rfc9293
last-verified: 2026-09-26
status: verified
```

### Stem

The client half-closes; the server application never calls close().
Fill in the server's state after its kernel acknowledges the FIN.

### Code

```python
srv = socket.create_server(("127.0.0.1", 8400))
c = socket.create_connection(("127.0.0.1", 8400))
s, _ = srv.accept()
c.shutdown(socket.SHUT_WR)   # client sends FIN
time.sleep(0.5)              # server app does nothing with s
```

### Frames

| Step | Event | Client state | Server state |
| --- | --- | --- | --- |
| 1 | handshake completes | ESTABLISHED | ESTABLISHED |
| 2 | client sends FIN | FIN-WAIT-1 | ESTABLISHED |
| 3 | server kernel ACKs the FIN | FIN-WAIT-2 | ? |

### Answer

`CLOSE-WAIT`

### Why

Receiving a FIN moves the passive side to CLOSE-WAIT: "waiting for a
connection termination request from the local user". The kernel ACKs
the FIN on its own; only the application's close() sends the server's
FIN. The client meanwhile sits in FIN-WAIT-2, waiting for exactly that.

### Handle

Peer's FIN received: CLOSE-WAIT until your app closes.

### Verified-output
```
State      Recv-Q Send-Q Local Address:Port  Peer Address:Port Process
LISTEN     0      128        127.0.0.1:8400       0.0.0.0:*           
FIN-WAIT-2 0      0          127.0.0.1:47082    127.0.0.1:8400        
CLOSE-WAIT 1      0          127.0.0.1:8400     127.0.0.1:47082       
```

docker ubuntu:24.04 (Python 3.12.3, iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

The client half-closes; the server application never calls close().
Which state does ss show for the server's socket after its kernel ACKs
the FIN?

#### Code

```python
srv = socket.create_server(("127.0.0.1", 8400))
c = socket.create_connection(("127.0.0.1", 8400))
s, _ = srv.accept()          # both sides: ESTABLISHED
c.shutdown(socket.SHUT_WR)   # client sends FIN -> client FIN-WAIT-1
time.sleep(0.5)              # server kernel ACKs -> client FIN-WAIT-2
                             # server app does nothing with s
```

#### Options

- A) `LAST-ACK`
- B) `CLOSE-WAIT`
- C) `ESTABLISHED`
- D) `TIME-WAIT`

#### Answer

B

#### Why not

- A) LAST-ACK follows the server's own FIN, and only the application's
  close() sends that.
- C) Receiving the FIN moves the passive side on by itself; the app
  never read the EOF (Recv-Q 1 in the verified output), yet it moved.
- D) TIME-WAIT belongs to the active closer — the client here, and only
  after the server's FIN arrives.

## linux-L3-05-tcp-stack-tuning-q20

```yaml
id: linux-L3-05-tcp-stack-tuning-q20
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: parsons
title: "Ceiling first, then listen"
intent: [refresh]
difficulty: 3
tags: [somaxconn, listen-backlog, procedure]
source: https://man7.org/linux/man-pages/man2/listen.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Give a service an 8192-deep accept queue on a host where somaxconn is
4096, and prove it took effect.

### Lines

```
sysctl -w net.core.somaxconn=8192
python3 /tmp/lb.py 8192 8003 3 &
ss -Hltn "sport = :8003"
```

### Decoys

- `sysctl -w net.ipv4.tcp_max_syn_backlog=8192` — sizes the half-open SYN queue, not the accept queue the app asked for
- `ss -Hltn state syn-recv "sport = :8003"` — lists half-open connections; the granted backlog shows on the listener's own row

### Answer

in order

### Why

The kernel caps the backlog when listen() runs, so the ceiling must be
raised before the service starts; a listener created first keeps the
old cap. The listener's Send-Q column then proves the granted size.

### Handle

Raise somaxconn before listen(), never after.

### Verified-output
Wrong order (listener started, then sysctl raised), then right order:

```
net.core.somaxconn = 8192
LISTEN 0      4096   0.0.0.0:8002 0.0.0.0:*
LISTEN 0      8192   0.0.0.0:8003 0.0.0.0:*
```

docker ubuntu:24.04 (--privileged, iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

The service needs an 8192-deep accept queue on a host where somaxconn
was 4096. The sysctl now reads 8192, yet the listener shows 4096. Why?

#### Code

```console
# python3 /tmp/lb.py 8192 8002 3 &      # listen(8192) on :8002, hold 3 s
# sysctl -w net.core.somaxconn=8192
net.core.somaxconn = 8192
# ss -Hltn "sport = :8002"
LISTEN 0      4096   0.0.0.0:8002 0.0.0.0:*
```

#### Options

- A) A sysctl -w value is staged until `sysctl -p` or a reboot applies it
- B) Send-Q shows the SYN-queue limit, so tcp_max_syn_backlog is binding
- C) The kernel caps any listen backlog at 4096, whatever somaxconn says
- D) The listener was created first; the cap is applied once, at listen()

#### Answer

D

#### Why not

- A) `sysctl -w` writes the live value at once; a listener started
  after it gets 8192 (verified on port 8003).
- B) On a listener Send-Q is the granted accept-queue backlog; the SYN
  queue is a separate limit.
- C) A listener created after the raise showed Send-Q 8192, so 4096 was
  the old ceiling, not a hard cap.

## linux-L3-05-tcp-stack-tuning-q21

```yaml
id: linux-L3-05-tcp-stack-tuning-q21
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: predict-run
title: "Asked for 100000, got"
intent: [polish]
variant-of: linux-L3-05-tcp-stack-tuning-q05
difficulty: 3
tags: [listen-backlog, somaxconn, accept-queue]
source: https://man7.org/linux/man-pages/man2/listen.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Now the ceiling is the stock 4096 and the app asks for listen(100000).
What number sits in Send-Q?

### Code

```console
# sysctl -w net.core.somaxconn=4096
# python3 /tmp/lb.py 100000 8001 3 &
# ss -Hltn "sport = :8001"
```

### Answer

`4096`

### Why

Same min(listen argument, somaxconn) rule from the other side: an
oversized request is silently capped to the ceiling, with no error to
warn the application.

### Handle

Oversized backlogs are capped silently, never rejected.

### Verified-output
```
net.core.somaxconn = 4096
LISTEN 0      4096   0.0.0.0:8001 0.0.0.0:*
```

docker ubuntu:24.04 (--privileged, iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

Now the ceiling is the stock 4096 and the app asks for listen(100000).
Which listener row does ss print?

#### Code

```console
# sysctl -w net.core.somaxconn=4096
# python3 /tmp/lb.py 100000 8001 3 &
# ss -Hltn "sport = :8001"
```

#### Options

- A) `LISTEN 0 100000 0.0.0.0:8001 0.0.0.0:*`
- B) `LISTEN 0 65535 0.0.0.0:8001 0.0.0.0:*`
- C) `LISTEN 0 128 0.0.0.0:8001 0.0.0.0:*`
- D) `LISTEN 0 4096 0.0.0.0:8001 0.0.0.0:*`

#### Answer

D

#### Why not

- A) somaxconn is a ceiling on every listen() request; asking for more
  does not raise it.
- B) The cap is somaxconn's current value, not a fixed 16-bit maximum.
- C) An oversized backlog is capped to the ceiling, not reset to the
  pre-5.4 default of 128.

## linux-L3-05-tcp-stack-tuning-q22

```yaml
id: linux-L3-05-tcp-stack-tuning-q22
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: predict-run
title: "Waiting for the client to hang up"
intent: [polish]
variant-of: linux-L3-05-tcp-stack-tuning-q16
difficulty: 4
tags: [time-wait, active-close, ss]
source: https://www.rfc-editor.org/rfc/rfc9293
last-verified: 2026-09-26
status: verified
```

### Stem

This server sends a Content-Length and then waits for the client to
close before closing itself. Same five curls — what does the count
print now?

### Code

```console
$ cat /tmp/eof.py
import socket
s=socket.create_server(("0.0.0.0",8101))
while True:
    c,_=s.accept(); c.recv(1024); c.sendall(b"HTTP/1.0 200 OK\r\nContent-Length: 3\r\n\r\nok\n")
    while c.recv(1024): pass
    c.close()
$ for i in 1 2 3 4 5; do curl -s -o /dev/null http://127.0.0.1:8101/; done
$ ss -Htan state time-wait "( sport = :8101 )" | wc -l
```

### Answer

`0`

### Why

With a known length curl closes first, making the client the active
closer; the server closes only after reading EOF, so it goes through
LAST-ACK and leaves nothing behind. The five TIME-WAIT entries now sit
on the client's ephemeral ports.

### Handle

Let the client close first and the server stays clean.

### Verified-output
```
0
$ ss -Htan state time-wait "( dport = :8101 )" | wc -l
5
```

docker ubuntu:24.04 (curl 8.5.0, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

This server sends a Content-Length and then waits for the client to
close before closing itself. Same five curls — what does the count
print now?

#### Code

```console
$ cat /tmp/eof.py
import socket
s=socket.create_server(("0.0.0.0",8101))
while True:
    c,_=s.accept(); c.recv(1024); c.sendall(b"HTTP/1.0 200 OK\r\nContent-Length: 3\r\n\r\nok\n")
    while c.recv(1024): pass
    c.close()
$ for i in 1 2 3 4 5; do curl -s -o /dev/null http://127.0.0.1:8101/; done
$ ss -Htan state time-wait "( sport = :8101 )" | wc -l
```

#### Options

- A) `5`
- B) `1`
- C) `0`
- D) `10`

#### Answer

C

#### Why not

- A) Calling close() is not enough; TIME-WAIT goes to whoever sends the
  first FIN, and curl closes first here.
- B) TIME-WAIT entries are per 4-tuple, and each curl used its own
  client port — there is no one shared entry per server port.
- D) Only the active closer holds TIME-WAIT; the five entries sit on the
  clients' ephemeral ports, which this filter excludes.

## linux-L3-05-tcp-stack-tuning-q23

```yaml
id: linux-L3-05-tcp-stack-tuning-q23
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: cloze-config
title: "Seventy-five between knocks"
intent: [learn]
variant-of: linux-L3-05-tcp-stack-tuning-q11
difficulty: 3
tags: [keepalive, sysctl, idle-connections]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl name: seconds between keepalive probes once probing
has started.

### Config

```conf
# /etc/sysctl.d/99-net.conf
# gap between unanswered keepalive probes (default 75)
net.ipv4.tcp_keepalive_____ = 30
```

### Answer

`intvl`

### Why

`tcp_keepalive_intvl` spaces the probes; with `tcp_keepalive_probes`
(default 9) it decides how long a dead peer takes to detect after
probing begins: 9 × 75 s ≈ 11 minutes by default.

### Handle

time waits to start; intvl spaces probes; probes counts them.

### Verified-output
```
net.ipv4.tcp_keepalive_intvl = 75
```

docker ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

## linux-L3-05-tcp-stack-tuning-q24

```yaml
id: linux-L3-05-tcp-stack-tuning-q24
skill: linux
level: L3
lesson: linux-L3-05-tcp-stack-tuning
format: read-the-output
title: "Four times the buffer"
intent: [learn, polish]
variant-of: linux-L3-05-tcp-stack-tuning-q08
difficulty: 4
tags: [tcp-rmem, bdp, window-size]
source: https://docs.kernel.org/networking/ip-sysctl.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same path, same tool; only tcp_rmem's max changed from 256 KB to 1 MB.
What does the new result establish?

### Output

```console
# sysctl -w net.ipv4.tcp_rmem="4096 131072 1048576"
net.ipv4.tcp_rmem = 4096 131072 1048576
# iperf3 -c 127.0.0.1 -t 15 -O 5 -f m
[  5]   0.00-15.01  sec  47.5 MBytes  26.5 Mbits/sec    0             sender
[  5]   0.00-15.21  sec  47.1 MBytes  26.0 Mbits/sec                  receiver
```

### Options

- A) Loss was the limit all along, and the larger buffer hid the retransmits
- B) The window was the limit: throughput rose with the buffer cap, ~5×
- C) CUBIC switched to a steeper growth curve once more buffer existed
- D) The link is now saturated, so raising the max again changes nothing

### Answer

B

### Why

4× the buffer cap gave 5.2× the throughput (4.96 → 26.0 Mbit/s) at the
same RTT — throughput tracking the buffer is the signature of a
window-limited flow. Nothing
suggests the link is full: the flow will keep scaling until the buffer
covers the path's bandwidth-delay product.

### Why not

- A) Both runs show 0 retransmits; there was no loss to hide.
- C) The congestion algorithm did not change; its window was simply
  allowed to grow.
- D) Throughput tracking the buffer means the window, not the link,
  still binds.

### Handle

Linear gains from buffer size mean you are window-bound.

### Verified-output
Same netem loopback setup as the parent item; verbatim summary lines.
A second 1 MB run on the same setup gave 34.9 Mbit/s, so the gain
ranged 5–7× across runs; the 256 KB runs held at ~5.0.

docker ubuntu:24.04 (--privileged, iperf3 3.16), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Same 200 ms path, same tool; only tcp_rmem's max changed from 256 KB
(4.96 Mbit/s) to 1 MB. What does the new result establish?

#### Code

```console
# sysctl -w net.ipv4.tcp_rmem="4096 131072 1048576"
net.ipv4.tcp_rmem = 4096 131072 1048576
# iperf3 -c 127.0.0.1 -t 15 -O 5 -f m
[  5]   0.00-15.01  sec  47.5 MBytes  26.5 Mbits/sec    0             sender
[  5]   0.00-15.21  sec  47.1 MBytes  26.0 Mbits/sec                  receiver
```

#### Options

- A) Loss was the limit all along, and the larger buffer hid the retransmits
- B) The window was the limit: throughput rose with the buffer cap, ~5×
- C) CUBIC switched to a steeper growth curve once more buffer existed
- D) The link is now saturated, so raising the max again changes nothing

#### Answer

B

#### Why not

- A) Both runs show 0 retransmits; there was no loss to hide.
- C) The congestion algorithm did not change; its window was simply
  allowed to grow.
- D) Throughput tracking the buffer means the window, not the link,
  still binds.

