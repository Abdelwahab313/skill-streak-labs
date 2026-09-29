---
lesson: linux-L2-05-network-tools
title: "Network tools: ss, tcpdump, curl"
skill: linux
track: networking
level: L2
status: verified
version-pin: "Linux kernel 6.x"
question-count: 23
schema: 2
updated: 2026-09-26
---

## linux-L2-05-network-tools-q01

```yaml
id: linux-L2-05-network-tools-q01
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: command-recall
title: "Who is listening here"
intent: [learn]
difficulty: 2
tags: [ss, listening-ports, cli-flags]
source: https://man7.org/linux/man-pages/man8/ss.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command lists all listening TCP sockets with numeric ports and
the process that owns each one?

### Answer

`ss -tlnp` (accepted: any flag order, e.g. `ss -ltnp`, `ss -plnt`;
`sudo` prefix)

### Why

`-t` selects TCP, `-l` restricts to listening sockets, `-n` prints ports
as numbers instead of service names (ss leaves addresses numeric unless
`-r` is given), and `-p` shows the owning
process (full process info requires root). It is the standard first look
at "what is listening on this box".

### Handle

`ss -tlnp`: TCP, listening, numeric, with processes.

## linux-L2-05-network-tools-q02

```yaml
id: linux-L2-05-network-tools-q02
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: read-the-output
title: "Listening, but only to itself"
intent: [learn, refresh]
trap: true
difficulty: 3
tags: [ss, bind-address, loopback]
source: https://man7.org/linux/man-pages/man7/ip.7.html
last-verified: 2026-09-26
status: verified
```

### Stem

Remote clients report "postgres is down" although it is running. Based
on the Local Address column, which listeners can another machine reach?

### Output

```console
$ ss -tln
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      128          0.0.0.0:80        0.0.0.0:*          
LISTEN 0      128        127.0.0.1:5432      0.0.0.0:*          
LISTEN 0      128             [::]:22           [::]:*          
```

### Options

- A) All three; a LISTEN state means the port is reachable remotely
- B) Only port 80, because the bracketed [::] form is loopback-only
- C) Ports 80 and 22; the 5432 listener is bound to loopback only
- D) Only port 22, since binding 0.0.0.0 restricts access to the host

### Answer

C

### Why

The bind address controls who can reach a listener: 127.0.0.1 accepts
only loopback connections, while 0.0.0.0 (IPv4 wildcard, INADDR_ANY) and
[::] (IPv6 wildcard) accept connections on any interface. A
loopback-bound 5432 is why "postgres is running but remote clients can't
connect" is usually a bind-address issue, not a firewall one.

### Why not

- A) LISTEN describes socket state, not reachability; the bind address
  still gates who can connect.
- B) [::] is the IPv6 wildcard — IPv6 loopback would be [::1].
- D) Reads the wildcard as a restriction; 0.0.0.0 means "all addresses",
  the opposite.

### Handle

LISTEN is state; the bind address decides who gets in.

### Verified-output
Three Python listeners were bound to 127.0.0.1:5432, 0.0.0.0:80 and
[::]:22 (IPV6_V6ONLY set); the listing in `### Output` is verbatim.

docker ubuntu:24.04 (iproute2 6.1.0, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Remote clients report "postgres is down" although it is running. Based
on the Local Address column, which listeners can another machine reach?

#### Code

```console
$ ss -tln
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      128          0.0.0.0:80        0.0.0.0:*          
LISTEN 0      128        127.0.0.1:5432      0.0.0.0:*          
LISTEN 0      128             [::]:22           [::]:*          
```

#### Options

- A) All three; a LISTEN state means the port is reachable remotely
- B) Only port 80, because the bracketed [::] form is loopback-only
- C) Ports 80 and 22; the 5432 listener is bound to loopback only
- D) Only port 22, since binding 0.0.0.0 restricts access to the host

#### Answer

C

#### Why not

- A) LISTEN describes socket state, not reachability; the bind address
  still gates who can connect.
- B) [::] is the IPv6 wildcard — IPv6 loopback would be [::1].
- D) Reads the wildcard as a restriction; 0.0.0.0 means "all addresses",
  the opposite.

## linux-L2-05-network-tools-q03

```yaml
id: linux-L2-05-network-tools-q03
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: mcq
title: "ifconfig has left the building"
intent: [learn]
difficulty: 2
tags: [iproute2, net-tools, deprecation]
source: https://man7.org/linux/man-pages/man8/ip.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a modern distribution without net-tools installed, which command
replaces `ifconfig` for viewing interface addresses and state?

### Options

- A) `ss -a`, which lists interfaces along with all of their sockets
- B) `ip addr`, from the iproute2 suite that replaced net-tools
- C) `ethtool`, which took over ifconfig's role for interface state
- D) `nmcli`, the kernel's own canonical interface configuration tool

### Answer

B

### Why

iproute2 is the maintained toolset: `ip addr` / `ip link` cover what
`ifconfig` did (addresses, flags, MTU, up/down), just as `ss` replaces
`netstat` and `ip route` replaces `route`. ip(8) lists `address`
(protocol address on a device) and `link` (network device) as objects
of the one `ip` command.

### Why not

- A) `ss` investigates sockets, not interface configuration.
- C) `ethtool` queries driver/hardware settings (speed, offloads, rings)
  — a different layer than addressing.
- D) `nmcli` is NetworkManager's client — a configuration daemon
  frontend, not part of the kernel or of iproute2.

### Handle

iproute2 replaced net-tools: `ip` for interfaces, `ss` for sockets.

## linux-L2-05-network-tools-q04

```yaml
id: linux-L2-05-network-tools-q04
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: fill-blank
title: "Just the 443 conversation"
intent: [refresh]
difficulty: 2
tags: [tcpdump, capture-filters, pcap]
source: https://man7.org/linux/man-pages/man7/pcap-filter.7.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so tcpdump captures only traffic to or from port 443 on
eth0.

### Code

```console
tcpdump -i eth0 ____ 443
```

### Answer

`port`

### Why

`port 443` is a pcap filter primitive, true when the source or
destination TCP/UDP port is 443; direction can be narrowed with
`src port` / `dst port`. The filter runs in the kernel via BPF, so
unwanted packets never reach tcpdump at all.

### Handle

`port N` matches either direction; add src or dst to narrow.

### Verified-output
Same primitive on loopback with port 8000 (header lines are stderr):

```
$ tcpdump -i lo -nn -c 2 port 8000
tcpdump: verbose output suppressed, use -v[v]... for full protocol decode
listening on lo, link-type EN10MB (Ethernet), snapshot length 262144 bytes
19:19:23.523969 IP 127.0.0.1.35402 > 127.0.0.1.8000: Flags [S], seq 3224026799, win 65495, options [mss 65495,sackOK,TS val 494063106 ecr 0,nop,wscale 7], length 0
19:19:23.523996 IP 127.0.0.1.8000 > 127.0.0.1.35402: Flags [S.], seq 2515913684, ack 3224026800, win 65483, options [mss 65495,sackOK,TS val 494063106 ecr 494063106,nop,wscale 7], length 0
```

docker ubuntu:24.04 (tcpdump 4.99.4), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L2-05-network-tools-q05

```yaml
id: linux-L2-05-network-tools-q05
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: mcq
title: "Stop asking DNS mid-capture"
intent: [refresh]
difficulty: 3
tags: [tcpdump, name-resolution, cli-flags]
source: https://man7.org/linux/man-pages/man1/tcpdump.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why is `-n` almost always added to tcpdump invocations during incident
debugging?

### Options

- A) It limits the capture to n packets and then exits on its own
- B) It turns off promiscuous mode so only this host's traffic shows
- C) It lets tcpdump capture without root by dropping privileges
- D) It skips name lookups, which stall output and add DNS traffic

### Answer

D

### Why

Without `-n`, tcpdump reverse-resolves every address and looks up port
names, which stalls the display and generates DNS queries of its own —
noise you do not want in a capture, and a hang risk when DNS itself is
the broken component.

### Why not

- A) A packet-count limit is `-c`.
- B) Disabling promiscuous mode is `-p`.
- C) Privilege dropping after capture setup is `-Z user`.

### Handle

`-n` keeps tcpdump from generating DNS traffic of its own.

## linux-L2-05-network-tools-q06

```yaml
id: linux-L2-05-network-tools-q06
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: predict-output
title: "Answers, hold the ceremony"
intent: [learn]
difficulty: 2
tags: [dig, dns, cli-flags]
source: https://bind9.readthedocs.io/en/latest/manpages.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this command print on success?

### Code

```console
$ dig +short example.com A
```

### Options

- A) Only the answer data, e.g. `104.20.23.154`, one record per line
- B) The full response with HEADER, QUESTION and ANSWER sections
- C) The authoritative nameservers responsible for example.com
- D) Nothing at all, because +short prints only when the query fails

### Answer

A

### Why

`+short` switches dig to a terse answer: just the answer-section record
data — for an A query, the bare IP address(es) — which is why it is the
form used in scripts and quick checks.

### Why not

- B) That is dig's default verbose output, exactly what `+short` strips.
- C) Nameservers come back for an `NS` query, not an `A` query.
- D) `+short` trims the output; it never silences a successful answer.

### Handle

`+short` prints only the record data, one per line.

### Verified-output
```
172.66.147.243
104.20.23.154
```

docker ubuntu:24.04 (dig from bind9-dnsutils), kernel 6.8.0-134-generic (Lima VM k6); the addresses are whatever
example.com resolved to on 2026-09-26.

## linux-L2-05-network-tools-q07

```yaml
id: linux-L2-05-network-tools-q07
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: mcq
title: "Nameserver 127.0.0.53, allegedly"
intent: [refresh, polish]
difficulty: 3
tags: [resolvectl, systemd-resolved, dns]
source: https://man7.org/linux/man-pages/man1/resolvectl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

On Ubuntu 24.04 (systemd-resolved active), which command shows the DNS
servers the system is actually forwarding queries to?

### Options

- A) `cat /etc/resolv.conf`, which lists the real upstream servers
- B) `dig example.com`, whose footer names the upstream it followed
- C) `resolvectl status`, which shows the per-link servers in use
- D) `ss -uln`, which lists the resolver's upstream UDP endpoints

### Answer

C

### Why

With systemd-resolved, /etc/resolv.conf typically points at the local
stub listener 127.0.0.53, hiding the real upstreams. `resolvectl status`
reports the actual DNS servers configured per link plus global settings
— the authoritative view of where queries go.

### Why not

- A) On a resolved system it usually shows only the 127.0.0.53 stub —
  the classic "why is my nameserver localhost?" confusion.
- B) dig's footer names the server it queried (the stub), not what the
  stub forwards to.
- D) `ss -uln` shows local listening UDP sockets, not configured
  upstream servers.

### Handle

resolv.conf shows the stub; resolvectl shows the real upstreams.

## linux-L2-05-network-tools-q08

```yaml
id: linux-L2-05-network-tools-q08
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: what-breaks
title: "New CA, old trust store"
intent: [refresh, polish]
difficulty: 3
tags: [curl, tls-verification, exit-codes]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

After the change described below, which layer is broken?

### Scenario

An internal service's certificate is rotated to one issued by a new
private CA. A monitoring script running
`curl -sS https://internal.example/health` begins failing with
`curl: (60) SSL certificate problem`. `ping` and `ss` on the service
host look normal.

### Options

- A) DNS: the name now resolves to a host serving a different site
- B) TCP: a middlebox is resetting the connection mid-handshake
- C) HTTP: the server is answering the health path with an error
- D) TLS: the server certificate no longer chains to a trusted CA

### Answer

D

### Why

curl exit 60 means the peer's certificate could not be authenticated
against the local trust store. Reaching certificate validation proves
DNS and the TCP connection already succeeded. The fix is distributing
the new CA to clients (or `--cacert` for this script) — `-k` merely
disables verification and belongs in debugging only.

### Why not

- A) A resolution failure is exit 6 ("could not resolve host") and never
  reaches TLS.
- B) A reset or refused connection is exit 7; the handshake here got far
  enough to exchange certificates.
- C) An HTTP status can only arrive after TLS is established — this
  failure is one layer below.

### Handle

Exit 60 means TLS trust failed; DNS and TCP already worked.

## linux-L2-05-network-tools-q09

```yaml
id: linux-L2-05-network-tools-q09
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: mcq
title: "Show me the conversation"
intent: [learn]
difficulty: 2
tags: [curl, verbose, debugging]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

What extra information does `curl -v` add when debugging a request?

### Options

- A) Request and response headers plus connect and TLS handshake detail
- B) The response body with escape sequences and control bytes visible
- C) Millisecond timings for every transfer phase in a summary table
- D) A full hex dump of every single byte sent and received on the wire

### Answer

A

### Why

`-v/--verbose` writes the conversation to stderr: name resolution and
connect steps, TLS negotiation (protocol, certificate subject/issuer),
the outgoing request headers (`>` lines) and incoming response headers
(`<` lines) — enough to see which stage of a failing request breaks.

### Why not

- B) `-v` does not transform the body; it is printed as received either
  way.
- C) Per-phase timing variables are `-w/--write-out` territory.
- D) A byte-level dump is `--trace`; `-v` stays at header level.

### Handle

`-v` narrates connect, TLS and headers; `--trace` dumps bytes.

## linux-L2-05-network-tools-q10

```yaml
id: linux-L2-05-network-tools-q10
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: debug-snippet
title: "Running is not listening"
intent: [refresh, polish]
trap: true
difficulty: 3
tags: [ss, listening-ports, diagnosis]
source: https://man7.org/linux/man-pages/man8/ss.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

The python3 app is supposed to serve TCP 8080. Given this session, what
is the correct conclusion?

### Code

```console
# pgrep -x python3
94
95
# ss -tlnp | grep 8080; echo "grep rc=$?"
grep rc=1
```

### Options

- A) A firewall rule is hiding the listening socket from ss output
- B) Nothing listens on TCP 8080; check the app's real bind port
- C) ss hides other users' sockets unless -e is also passed
- D) grep needs -E before it can match a number such as 8080

### Answer

B

### Why

ss reads socket tables directly from the kernel; any TCP listener on
8080 would appear regardless of firewall policy. An empty result means
no such listener exists — the app is bound to another port, a Unix
socket, or failed after starting. A running process and a listening
socket answer different questions.

### Why not

- A) Packet filters drop traffic in flight; they cannot unbind or
  conceal a listening socket.
- C) `-e` adds extended socket details; visibility of the socket line
  itself does not depend on it (only the `-p` process column needs
  privilege).
- D) grep matches the literal string 8080 with no flags at all.

### Handle

A live process proves nothing; ss shows what is bound.

### Verified-output
The two python3 processes were `http.server` instances on 8000 and 8081;
the session above is verbatim, and this is where the app actually was:

```
# ss -tlnp | grep 808
LISTEN 0      5            0.0.0.0:8081      0.0.0.0:*    users:(("python3",pid=95,fd=3))
```

docker ubuntu:24.04 (iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L2-05-network-tools-q11

```yaml
id: linux-L2-05-network-tools-q11
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: fill-blank
title: "Save it for Wireshark"
intent: [refresh]
difficulty: 2
tags: [tcpdump, pcap-files, cli-flags]
source: https://man7.org/linux/man-pages/man1/tcpdump.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the capture is written to a pcap file for later
analysis in Wireshark instead of being printed.

### Code

```console
tcpdump -i eth0 -c 1000 ____ web.pcap
```

### Answer

`-w`

### Why

`-w file` saves raw captured packets to a file in pcap format rather
than decoding them to stdout; the file replays later with
`tcpdump -r` or opens in Wireshark, preserving full packet data instead
of one-line summaries.

### Handle

`-w` writes raw packets; `-r` reads them back.

### Verified-output
Same flags on loopback, then counting what `-r` reads back:

```
$ tcpdump -i lo -nn -c 10 -w web.pcap port 8000
tcpdump: listening on lo, link-type EN10MB (Ethernet), snapshot length 262144 bytes
10 packets captured
72 packets received by filter
0 packets dropped by kernel
$ tcpdump -r web.pcap -nn 2>/dev/null | wc -l
10
```

docker ubuntu:24.04 (tcpdump 4.99.4), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L2-05-network-tools-q12

```yaml
id: linux-L2-05-network-tools-q12
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: command-recall
title: "UDP has no LISTEN"
intent: [refresh]
variant-of: linux-L2-05-network-tools-q01
difficulty: 2
tags: [ss, udp, listening-ports]
source: https://man7.org/linux/man-pages/man8/ss.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command lists listening UDP sockets with numeric ports
(e.g. to check whether a DNS or DHCP daemon is bound)?

### Answer

`ss -uln` (accepted: any flag order, e.g. `ss -lun`, `ss -unl`)

### Why

`-u` selects UDP sockets and, combined with `-l` and `-n`, shows
UNCONN/listening UDP endpoints numerically — the UDP counterpart of
`ss -tln`, since UDP has no LISTEN state but bound datagram sockets
still appear.

### Handle

Swap `-t` for `-u`; bound UDP sockets show as UNCONN.

## linux-L2-05-network-tools-q13

```yaml
id: linux-L2-05-network-tools-q13
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: case-file
title: "Healthy at home only"
intent: [refresh, polish]
difficulty: 3
tags: [curl-exit-codes, ss-filters, bind-address]
source: https://man7.org/linux/man-pages/man8/ss.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Work the ticket from the client error to the socket that explains it.

### Scenario

A new health endpoint answers `ok` to `curl http://127.0.0.1:8080/health`
on its own host, but every other machine gets an error. You reproduce it
from the host itself against its eth0 address, 172.17.0.2.

### Step 1 — the error

#### Format

read-the-output

#### Stem

What does the shape of this failure rule out?

#### Output

```console
$ curl -sS http://172.17.0.2:8080/health; echo "exit=$?"
curl: (7) Failed to connect to 172.17.0.2 port 8080 after 0 ms: Couldn't connect to server
exit=7
```

#### Options

- A) A silent packet drop; a drop would stall until a timeout instead
- B) A DNS fault; the name resolved to the wrong address this time
- C) A TLS fault; the certificate check failed before data flowed
- D) Wire loss; the retransmits are why the connect failed so fast

#### Why

Exit 7 after 0 ms is an active refusal: a RST came straight back, which
is what the stack sends when nothing is listening on that address and
port. A filtering drop leaves the client waiting for SYN retransmits.

#### Why not

- B) The URL is a literal IP; no name was resolved.
- C) It is plain HTTP, and TLS would come after a successful connect.
- D) Loss makes connects slow, never instant.

### Step 2 — the socket

#### Format

command-recall

#### Stem

Which ss invocation lists only TCP listeners on port 8080, with the
owning process, using ss's own filter instead of grep?

#### Why

The expression filter compares the source port numerically, so it
cannot match 18080 or 80800 the way a text grep can.

### Step 3 — the reading

#### Format

read-the-output

#### Stem

What explains the refusal?

#### Output

```console
$ ss -tlnp 'sport = :8080'
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      5          127.0.0.1:8080      0.0.0.0:*    users:(("python3",pid=107,fd=3))
```

#### Options

- A) The listen backlog of 5 is full, so new connects are refused
- B) python3 lacks the privilege to accept remote connections
- C) It is bound to 127.0.0.1, so only loopback clients reach it
- D) Peer 0.0.0.0:* means the socket accepts no peers at all

#### Why

The Local Address is 127.0.0.1:8080: the socket exists only on the
loopback address. A connection to 172.17.0.2:8080 finds no socket and
gets a RST.

#### Why not

- A) Recv-Q 0 on a listener means an empty accept queue.
- B) Port 8080 needs no privilege, and accepting is not per-client.
- D) `0.0.0.0:*` in the peer column is how every listener shows "any
  peer".

### Step 4 — the proposed fix

#### Format

what-breaks

#### Scenario

A teammate proposes allowing TCP 8080 in the host firewall and closing
the ticket.

#### Stem

What do remote clients see after that change?

#### Options

- A) They connect, because the firewall was the only real blocker
- B) Nothing changes; no socket listens on 172.17.0.2:8080 yet
- C) Loopback clients now break, as the rule shadows 127.0.0.1
- D) They now time out instead of being refused immediately

#### Why

The refusal came from the socket layer, not a filter; an allow rule
lets packets reach a port where nothing listens. The fix is the bind
address (`--bind 0.0.0.0` or the service's listen setting).

#### Why not

- A) Nothing was being filtered — the RST proves packets arrived.
- C) Allow rules add permission; they cannot take loopback away.
- D) Timeouts come from drops; an allow rule adds none.

### Answer

1: A
2: `ss -tlnp 'sport = :8080'` (accepted: `ss -tlnp '( sport = :8080 )'`, any flag order)
3: C
4: B

### Why

The instant exit 7 says "refused, not filtered", which points at the
socket table rather than the firewall; ss's port filter then shows the
listener bound to loopback only. Every step narrows the layer before
anyone touches configuration, which is why the firewall change is
visibly a no-op before it ships.

### Handle

Refused means no socket there; check the bind address first.

### Verified-output
Server: `python3 -m http.server 8080 --bind 127.0.0.1`. Steps 1 and 3
are verbatim; the loopback check from the scenario:

```
$ curl -sS http://127.0.0.1:8080/health
ok
```

docker ubuntu:24.04 (curl 8.5.0, iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

what-breaks

#### Stem

A teammate proposes the change below and wants to close the ticket.
What do remote clients see after it?

#### Scenario

A health endpoint answers `curl http://127.0.0.1:8080/health` on its
own host, but from that host against its eth0 address, 172.17.0.2, the
same request fails at once:
`curl: (7) Failed to connect to 172.17.0.2 port 8080 after 0 ms`.
`ss -tlnp 'sport = :8080'` shows one listener, Local Address
`127.0.0.1:8080`, owned by python3. The proposed change: allow TCP 8080
in the host firewall.

#### Options

- A) Nothing changes; no socket listens on 172.17.0.2:8080 yet
- B) They connect, because the firewall was the only real blocker
- C) Loopback clients now break, as the rule shadows 127.0.0.1
- D) They now time out instead of being refused immediately

#### Answer

A

#### Why not

- B) Nothing was being filtered — the RST proves packets arrived.
- C) Allow rules add permission; they cannot take loopback away.
- D) Timeouts come from drops; an allow rule adds none.

#### Why

The refusal came from the socket layer, not a filter: the only listener
is bound to 127.0.0.1, so a connection to 172.17.0.2:8080 finds no
socket and gets a RST. An allow rule lets packets reach a port where
nothing listens. The fix is the bind address (`--bind 0.0.0.0` or the
service's listen setting).

## linux-L2-05-network-tools-q14

```yaml
id: linux-L2-05-network-tools-q14
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: review-diff
title: "Silencing the smoke alarm"
intent: [refresh, polish]
difficulty: 3
tags: [curl, tls-verification, review]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

After the CA rotation, this PR "fixes the flapping health check". Which
diff line do you block, and which comment names the real risk?

### Diff

```diff
--- a/checks/internal-health.sh
+++ b/checks/internal-health.sh
@@ -1,3 +1,3 @@
 #!/bin/sh
 # page on-call if the internal API is unhealthy
-curl -sSf --cacert /etc/ssl/internal-ca.pem https://internal.example/health
+curl -sSfk https://internal.example/health
```

### Comments

- A) -k accepts any certificate, so an impostor host can pass as healthy
- B) -k is redundant; curl only verifies certificates for public hosts
- C) Dropping --cacert makes curl fall back to plain HTTP on port 80
- D) -f must go now, since -k already makes TLS failures exit nonzero

### Answer

line 7, A

### Why

`-k/--insecure` tells curl to accept any TLS certificate without
verifying the peer. The check turns green, but it now vouches for
whichever host answers the name — the verification that caught the
rotation is exactly what was deleted. The real fix is shipping the new
CA bundle and keeping `--cacert`.

### Why not

- B) curl verifies every HTTPS peer against its trust store; private
  hosts are not exempt.
- C) The URL still says https; curl never downgrades the scheme.
- D) `-f` is about HTTP error statuses, a different failure class that
  still needs catching.

### Handle

`-k` does not fix trust; it stops checking it.

### Launch

#### Format

debug-snippet

#### Stem

After the CA rotation, this PR "fixes the flapping health check". Which
review comment names the real risk?

#### Code

```diff
--- a/checks/internal-health.sh
+++ b/checks/internal-health.sh
@@ -1,3 +1,3 @@
 #!/bin/sh
 # page on-call if the internal API is unhealthy
-curl -sSf --cacert /etc/ssl/internal-ca.pem https://internal.example/health
+curl -sSfk https://internal.example/health
```

#### Options

- A) -k is redundant; curl only verifies certificates for public hosts
- B) Dropping --cacert makes curl fall back to plain HTTP on port 80
- C) -k accepts any certificate, so an impostor host can pass as healthy
- D) -f must go now, since -k already makes TLS failures exit nonzero

#### Answer

C

#### Why not

- A) curl verifies every HTTPS peer against its trust store; private
  hosts are not exempt.
- B) The URL still says https; curl never downgrades the scheme.
- D) `-f` is about HTTP error statuses, a different failure class that
  still needs catching.

## linux-L2-05-network-tools-q15

```yaml
id: linux-L2-05-network-tools-q15
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: make-it-break
title: "Grep sees a 5432 everywhere"
intent: [polish]
trap: true
difficulty: 3
tags: [ss, grep, port-check]
source: https://man7.org/linux/man-pages/man8/ss.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

This check gates a deploy on postgres being up. Describe a listener
that makes it print `postgres is listening` while nothing listens on
5432.

### Code

```bash
port=5432
if ss -Htln | grep -q ":$port"; then
  echo "postgres is listening"
else
  echo "nothing on $port"
fi
```

### Goal

wrong result: the "listening" branch runs with no socket on port 5432

### Answer

Accept any TCP listener whose ss address text contains `:5432` without
being port 5432 — any port 54320–54329, or a listener on an IPv6
address containing `:5432` (e.g. `[fd00::5432]:80`, once configured).
Examples: a listener on 0.0.0.0:54321; one on 0.0.0.0:54329.

### Why

grep matches substrings, so `:5432` also hits `:54321`. ss's own filter
compares the port as a number: `ss -Htln 'sport = :5432'` prints nothing
for a 54321 listener.

### Handle

Filter ports with ss expressions, not with grep.

### Verified-output
With only 0.0.0.0:54321 listening:

```
postgres is listening
$ ss -Htln "sport = :5432" | grep -q . && echo "filter: listening" || echo "filter: nothing on 5432"
filter: nothing on 5432
```

docker ubuntu:24.04 (iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

This check gates a deploy on postgres being up. Which socket makes it
print `postgres is listening` while no TCP socket listens on port 5432?

#### Code

```bash
port=5432
if ss -Htln | grep -q ":$port"; then
  echo "postgres is listening"
else
  echo "nothing on $port"
fi
```

#### Options

- A) A UDP socket bound to `0.0.0.0:5432`
- B) A TCP listener on `0.0.0.0:54321`
- C) A TCP listener on `0.0.0.0:15432`
- D) A Unix socket at `/tmp/.s.PGSQL.5432`

#### Answer

B

#### Why not

- A) `-t` restricts ss to TCP sockets; the UDP socket never reaches grep,
  so the check prints `nothing on 5432`.
- C) The text `:15432` has a 1 between the colon and 5432, so the
  pattern `:5432` does not match it.
- D) Unix sockets show only with `-x`; under `-t` the path never reaches
  grep.

## linux-L2-05-network-tools-q16

```yaml
id: linux-L2-05-network-tools-q16
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: parsons
title: "Record, provoke, replay"
intent: [refresh]
difficulty: 3
tags: [tcpdump, pcap-files, procedure]
source: https://man7.org/linux/man-pages/man1/tcpdump.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Capture one request to a local service on port 8000 into a file, then
read the handshake back.

### Lines

```
timeout 4 tcpdump -i lo -nn -w /tmp/h.pcap 'tcp port 8000' &
sleep 1
curl -s -o /dev/null http://127.0.0.1:8000/
wait $!
tcpdump -r /tmp/h.pcap -nn | head -3
```

### Decoys

- `tcpdump -i lo -nn 'tcp port 8000' > /tmp/h.pcap &` — redirecting decoded text does not make a pcap file; `-r` cannot read it
- `kill -9 $(pgrep tcpdump)` — SIGKILL skips tcpdump's exit path, so packets still buffered can miss the file

### Answer

in order

### Why

The capture must be running before the traffic exists, and the sleep
gives it time to attach. `wait $!` waits for the backgrounded tcpdump to
exit (timeout ends it cleanly, flushing the file); only then is the
file complete enough to read with `-r`.

### Handle

Start the capture, make traffic, let it exit, then read.

### Verified-output
The answer's pipeline against `python3 -m http.server 8000`:

```
19:19:25.682002 IP 127.0.0.1.35436 > 127.0.0.1.8000: Flags [S], seq 873035887, win 65495, options [mss 65495,sackOK,TS val 494065264 ecr 0,nop,wscale 7], length 0
19:19:25.682016 IP 127.0.0.1.8000 > 127.0.0.1.35436: Flags [S.], seq 1678245363, ack 873035888, win 65483, options [mss 65495,sackOK,TS val 494065264 ecr 494065264,nop,wscale 7], length 0
19:19:25.682024 IP 127.0.0.1.35436 > 127.0.0.1.8000: Flags [.], ack 1, win 512, options [nop,nop,TS val 494065264 ecr 494065264], length 0
```

A bare `wait` would hang: it also waits for the server running in the
background, so the pipeline uses `wait $!`.

docker ubuntu:24.04 (tcpdump 4.99.4, curl 8.5.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

order-steps

#### Stem

Order these lines to capture one request to a local service on port
8000 into a file, then read the handshake back.

#### Steps

- A) `curl -s -o /dev/null http://127.0.0.1:8000/`
- B) `tcpdump -r /tmp/h.pcap -nn | head -3`
- C) `timeout 4 tcpdump -i lo -nn -w /tmp/h.pcap 'tcp port 8000' &`
- D) `wait $!`
- E) `sleep 1`

#### Answer

C, E, A, D, B

## linux-L2-05-network-tools-q17

```yaml
id: linux-L2-05-network-tools-q17
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: min-edit
title: "A socket with no owner"
intent: [polish]
difficulty: 2
tags: [ss, processes, cli-flags]
source: https://man7.org/linux/man-pages/man8/ss.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

You need to know which process holds port 5432, but the output has no
process column. Fix the command with a one-token change.

### Code

```console
# ss -tln 'sport = :5432'
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      128        127.0.0.1:5432      0.0.0.0:*          
```

### Answer

`ss -tlnp 'sport = :5432'` (add `p` to the flag group, or a separate
`-p`)

### Expected

```
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      128        127.0.0.1:5432      0.0.0.0:*    users:(("python3",pid=7,fd=3))
```

### Why

`-p` asks ss to map each socket to the processes holding it, printed as
`users:(("name",pid=…,fd=…))`. Other users' processes only show when
run as root.

### Handle

`-p` adds the owning process; root sees everyone's.

### Verified-output
```
# ss -tln "sport = :5432"
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      128        127.0.0.1:5432      0.0.0.0:*          
# ss -tlnp "sport = :5432"
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      128        127.0.0.1:5432      0.0.0.0:*    users:(("python3",pid=83,fd=3))
```

docker ubuntu:24.04 (iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

fill-blank

#### Stem

You need to know which process holds port 5432, but `ss -tln` prints no
process column. Fill the blank with the flag that adds it.

#### Code

```console
# ss -tln ____ 'sport = :5432'
```

#### Answer

`-p` (accepted: `--processes`)

## linux-L2-05-network-tools-q18

```yaml
id: linux-L2-05-network-tools-q18
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: predict-run
title: "Status, not success"
intent: [learn, refresh]
difficulty: 2
tags: [curl, write-out, http-status]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

A synthetic check logs the status of each probe. The server has no
`/missing` path. What does this print?

### Code

```console
$ curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/missing
```

### Answer

`404`

### Why

`-w` prints variables after the transfer; `%{http_code}` is the numeric
HTTP status of the last response. With `-o /dev/null` the body goes
nowhere, leaving just the code — and curl still exits 0, since the
transfer itself worked.

### Handle

`-w '%{http_code}'` reports the status; the exit code won't.

### Verified-output
Server: `python3 -m http.server 8000`.

```
404
```

docker ubuntu:24.04 (curl 8.5.0, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

A synthetic check logs the status of each probe. The server has no
`/missing` path. What does this print?

#### Code

```console
$ curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/missing
```

#### Options

- A) `200`, since the transfer itself completed without an error
- B) `000`, since `-o /dev/null` discards the response unread
- C) `404`, the status code of the response the server sent
- D) `22`, curl's error code for an HTTP request that failed

#### Answer

C

#### Why not

- A) A transfer that worked is what exit status 0 reports;
  `%{http_code}` is the server's status, whatever it was.
- B) `-o` only chooses where the body goes; the status is still
  recorded. `000` appears when no response arrives at all, as with a
  refused connect.
- D) 22 is curl's exit code for HTTP errors of 400 and above, and only
  with `-f`; it never replaces `%{http_code}`.

## linux-L2-05-network-tools-q19

```yaml
id: linux-L2-05-network-tools-q19
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: predict-run
title: "Knocking on port 9"
intent: [learn]
difficulty: 2
tags: [curl, exit-codes, connection-refused]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Nothing listens on port 9 of this host. What does the second line of
output read?

### Code

```console
$ curl -sS http://127.0.0.1:9/; echo "exit=$?"
```

### Answer

`exit=7`

### Why

Exit 7 is "failed to connect to host": the TCP connection itself was
refused. It sits between exit 6 (the name never resolved) and any HTTP
or TLS error, which need a connection first.

### Handle

Exit 7: the connect itself failed, before any HTTP.

### Verified-output
```
curl: (7) Failed to connect to 127.0.0.1 port 9 after 0 ms: Couldn't connect to server
exit=7
```

docker ubuntu:24.04 (curl 8.5.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

Nothing listens on port 9 of this host. What does the second line of
output read?

#### Code

```console
$ curl -sS http://127.0.0.1:9/; echo "exit=$?"
```

#### Options

- A) `exit=7`
- B) `exit=6`
- C) `exit=52`
- D) `exit=28`

#### Answer

A

#### Why not

- B) 6 is "could not resolve host"; a literal IP needs no resolving.
- C) 52 means a server accepted the connection and replied nothing;
  here no connection was ever established.
- D) 28 is an operation timeout; a refused connect fails at once, as
  the "after 0 ms" in curl's error shows.

## linux-L2-05-network-tools-q20

```yaml
id: linux-L2-05-network-tools-q20
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: trace-state
title: "Who closed first"
intent: [polish]
trap: true
difficulty: 3
tags: [tcpdump, tcp-flags, time-wait]
source: https://datatracker.ietf.org/doc/html/rfc9293#section-3.6
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate insists "the server always ends up in TIME-WAIT". Walk this
real capture of one curl request and fill in the last row.

### Code

```
1  127.0.0.1.44068 > 127.0.0.1.8000: Flags [S], seq 1171150618, length 0
2  127.0.0.1.8000 > 127.0.0.1.44068: Flags [S.], seq 2658065355, ack 1171150619, length 0
3  127.0.0.1.44068 > 127.0.0.1.8000: Flags [.], ack 1, length 0
4  127.0.0.1.44068 > 127.0.0.1.8000: Flags [P.], seq 1:78, ack 1, length 77
   ... 5 packets of response data and ACKs ...
10 127.0.0.1.44068 > 127.0.0.1.8000: Flags [F.], seq 78, ack 499, length 0
11 127.0.0.1.8000 > 127.0.0.1.44068: Flags [F.], seq 499, ack 79, length 0
12 127.0.0.1.44068 > 127.0.0.1.8000: Flags [.], ack 500, length 0
```

### Frames

| Pkt | Sent by | Flags | What it does |
| --- | --- | --- | --- |
| 1 | client | S | opens the connection |
| 2 | server | S. | accepts and acknowledges |
| 10 | client | F. | first FIN: active close |
| 11 | server | F. | answers with its own FIN |
| 12 | client | . | acks the last FIN; ? is now in TIME-WAIT |

### Answer

`client` (the 127.0.0.1:44068 side)

### Why

TIME-WAIT belongs to whichever side sends the first FIN — the active
closer — not to "the server". Here packet 10 comes from port 44068, the
curl side, so the client holds TIME-WAIT after acknowledging the
server's FIN. Read flags as S = SYN, F = FIN, P = PUSH, `.` = ACK.

### Handle

The first FIN's sender inherits TIME-WAIT.

### Verified-output
The capture was abridged to the fields shown (timestamps, windows and
TCP options dropped; packets 5–9 are the request/response exchange).
Right after it, ss agreed:

```
$ ss -Htan state time-wait
0      0      127.0.0.1:44068 127.0.0.1:8000 
```

Which side closes first against `python3 -m http.server` is not fixed:
this was the sixth try, after five server-first closes. docker ubuntu:24.04
(tcpdump 4.99.4, curl 8.5.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

A teammate insists "the server always ends up in TIME-WAIT". In this
real capture of one curl request, which side is in TIME-WAIT once
packet 12 is sent?

#### Code

```
1  127.0.0.1.44068 > 127.0.0.1.8000: Flags [S], seq 1171150618, length 0
2  127.0.0.1.8000 > 127.0.0.1.44068: Flags [S.], seq 2658065355, ack 1171150619, length 0
3  127.0.0.1.44068 > 127.0.0.1.8000: Flags [.], ack 1, length 0
4  127.0.0.1.44068 > 127.0.0.1.8000: Flags [P.], seq 1:78, ack 1, length 77
   ... 5 packets of response data and ACKs ...
10 127.0.0.1.44068 > 127.0.0.1.8000: Flags [F.], seq 78, ack 499, length 0
11 127.0.0.1.8000 > 127.0.0.1.44068: Flags [F.], seq 499, ack 79, length 0
12 127.0.0.1.44068 > 127.0.0.1.8000: Flags [.], ack 500, length 0
```

#### Options

- A) The server, since TIME-WAIT belongs to the listening side of a connection
- B) Both sides, since each one sent a FIN and had it acknowledged
- C) Neither; packet 12 takes both ends straight to CLOSED together
- D) The client, since packet 10 made it the first side to send a FIN

#### Answer

D

#### Why not

- A) TIME-WAIT follows who closed first, not who listened; the passive
  closer goes from LAST-ACK to CLOSED when the final ACK arrives
  (RFC 9293, Figure 12).
- B) Both sides wait only in a simultaneous close, when the FINs cross;
  here packet 11 answers packet 10 (its ack 79 covers the client's FIN).
- C) The final ACK closes only the passive side; the active closer
  lingers in TIME-WAIT for 2 MSL.

## linux-L2-05-network-tools-q21

```yaml
id: linux-L2-05-network-tools-q21
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: read-the-output
title: "The star speaks both"
intent: [polish]
variant-of: linux-L2-05-network-tools-q02
difficulty: 3
tags: [ss, bind-address, dual-stack]
source: https://man7.org/linux/man-pages/man7/ipv6.7.html
last-verified: 2026-09-26
status: verified
```

### Stem

A remote IPv4 client dials this host's address 10.0.4.17. Which of
these ports can it reach?

### Output

```console
$ ss -tln
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      128        10.0.4.17:8443      0.0.0.0:*          
LISTEN 0      128                *:9000            *:*          
LISTEN 0      128            [::1]:6379         [::]:*          
```

### Options

- A) Only 8443, since `*` listeners accept IPv6 clients exclusively
- B) Only 9000; an address-bound listener ignores remote clients
- C) All three, since [::1] also covers the host's IPv4 addresses
- D) 8443 and 9000; the `*` wildcard serves IPv4 and IPv6 alike

### Answer

D

### Why

8443 is bound to exactly the address being dialled. `*:9000` is an IPv6
wildcard socket without IPV6_V6ONLY, which ss prints as `*`: it accepts
IPv4 clients too, as IPv4-mapped addresses. `[::1]` is IPv6 loopback and
reachable only from the host itself.

### Why not

- A) `[::]` would be IPv6-only; the bare `*` marks the dual-stack case.
- B) Binding to a specific address restricts which address works, not
  which clients may connect.
- C) ::1 is loopback; it covers no external address in either family.

### Handle

`*` means dual-stack wildcard; `[::]` means IPv6 only.

### Verified-output
9000 was bound on `::` with IPV6_V6ONLY=0, 6379 on `::1`, 8443 on
10.0.4.17; the listing above is verbatim. An IPv4 connect to the
wildcard:

```
ipv4 connect ok ('127.0.0.1', 9000)
```

docker ubuntu:24.04 (iproute2 6.1.0, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A remote IPv4 client dials this host's address 10.0.4.17. Which of
these ports can it reach?

#### Code

```console
$ ss -tln
State  Recv-Q Send-Q Local Address:Port Peer Address:PortProcess
LISTEN 0      128        10.0.4.17:8443      0.0.0.0:*          
LISTEN 0      128                *:9000            *:*          
LISTEN 0      128            [::1]:6379         [::]:*          
```

#### Options

- A) Only 8443, since `*` listeners accept IPv6 clients exclusively
- B) Only 9000; an address-bound listener ignores remote clients
- C) All three, since [::1] also covers the host's IPv4 addresses
- D) 8443 and 9000; the `*` wildcard serves IPv4 and IPv6 alike

#### Answer

D

#### Why not

- A) `[::]` would be IPv6-only; the bare `*` marks the dual-stack case.
- B) Binding to a specific address restricts which address works, not
  which clients may connect.
- C) ::1 is loopback; it covers no external address in either family.

## linux-L2-05-network-tools-q22

```yaml
id: linux-L2-05-network-tools-q22
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: predict-run
title: "Missing a slash"
intent: [polish]
variant-of: linux-L2-05-network-tools-q18
difficulty: 3
tags: [curl, write-out, redirects]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same server; `docs` is a directory in its web root. What does the check
print for it?

### Code

```console
$ curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/docs
```

### Answer

`301`

### Why

The server redirects a directory path without a trailing slash to
`/docs/`. curl does not follow redirects unless given `-L`, so
`%{http_code}` reports the redirect itself.

### Handle

Without `-L`, curl reports the redirect, not its target.

### Verified-output
```
301
```

docker ubuntu:24.04 (curl 8.5.0, Python 3.12.3 http.server), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

Same `python3 -m http.server` on port 8000; `docs` is a directory in
its web root. What does the check print for it?

#### Code

```console
$ curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8000/docs
```

#### Options

- A) `200`
- B) `301`
- C) `404`
- D) `000`

#### Answer

B

#### Why not

- A) 200 is what `-L` reports after following the redirect to `/docs/`;
  without `-L` curl stops at the redirect.
- C) The server recognises `docs` as a directory and redirects to the
  slashed path instead of reporting it missing.
- D) `000` means no response arrived at all; the redirect is a complete
  response with its own status.

## linux-L2-05-network-tools-q23

```yaml
id: linux-L2-05-network-tools-q23
skill: linux
level: L2
lesson: linux-L2-05-network-tools
format: predict-run
title: "Nobody knows that name"
intent: [learn, polish]
variant-of: linux-L2-05-network-tools-q19
difficulty: 2
tags: [curl, exit-codes, dns]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

`.invalid` names never resolve. What does the second line of output
read?

### Code

```console
$ curl -sS http://build-cache.invalid/; echo "exit=$?"
```

### Answer

`exit=6`

### Why

Exit 6 is "could not resolve host": curl fails before a single packet
goes to any server, so the problem sits in the resolver chain, not the
network path.

### Handle

Exit 6: the name failed before any connection existed.

### Verified-output
```
curl: (6) Could not resolve host: build-cache.invalid
exit=6
```

docker ubuntu:24.04 (curl 8.5.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

`.invalid` names never resolve. What does the second line of output
read?

#### Code

```console
$ curl -sS http://build-cache.invalid/; echo "exit=$?"
```

#### Options

- A) `exit=7`
- B) `exit=3`
- C) `exit=6`
- D) `exit=28`

#### Answer

C

#### Why not

- A) 7 is a failed connect; with no address resolved there was nothing
  to connect to.
- B) 3 is a malformed URL; `build-cache.invalid` is a well-formed host
  name that simply never resolves.
- D) 28 is an operation timeout; the lookup here ends in a definite
  "not found", which curl reports as 6.

