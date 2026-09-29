---
lesson: linux-L1-04-networking-basics
title: "Networking basics: ip, ports, DNS"
skill: linux
track: networking
level: L1
status: verified
version-pin: "Linux kernel 6.x"
question-count: 20
schema: 2
updated: 2026-09-26
---

## linux-L1-04-networking-basics-q01

```yaml
id: linux-L1-04-networking-basics-q01
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: command-recall
title: "Addresses, all of them"
intent: [learn]
difficulty: 1
tags: [iproute2, ip-addr, interfaces]
source: https://man7.org/linux/man-pages/man8/ip-address.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command shows the IP addresses assigned to all network interfaces
(iproute2, not net-tools)?

### Answer

`ip addr show` (accepted: `ip addr`, `ip address`, `ip a`)

### Why

`ip address show` is the iproute2 object/verb form for listing protocol
addresses per interface; with no device argument it covers all interfaces.
It supersedes `ifconfig -a` from the older net-tools package.

### Handle

`ip a` lists every interface's addresses, no device needed.

## linux-L1-04-networking-basics-q02

```yaml
id: linux-L1-04-networking-basics-q02
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: read-the-output
title: "Default goes via"
intent: [learn, refresh]
difficulty: 2
tags: [ip-route, default-gateway, routing]
source: https://man7.org/linux/man-pages/man8/ip-route.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Given this routing table, which router receives a packet this machine
sends to 8.8.8.8?

### Output

```console
$ ip route
default via 192.168.1.1 dev eth0 proto dhcp metric 100 
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.50 
```

### Options

- A) 192.168.1.50, the address the kernel lists as src
- B) 192.168.1.1, the next hop named by default via
- C) None; 8.8.8.8 goes out directly on the eth0 link
- D) 192.168.1.0, the first address of the local subnet

### Answer

B

### Why

8.8.8.8 matches no specific route, so the lookup falls through to the
`default` route, whose `via 192.168.1.1` names the next-hop gateway; the
packet is handed to that router on eth0. `ip route get 8.8.8.8` asks the
kernel to make exactly that decision and prints it.

### Why not

- A) `src` is the source address this host stamps on its own outgoing
  packets — reading it as a destination reverses the field's meaning.
- C) Only destinations inside 192.168.1.0/24 are on-link; everything else
  needs a gateway.
- D) 192.168.1.0 is the network prefix from the second route, not a host
  that can forward anything.

### Handle

No specific match? The packet goes to `default via`.

### Verified-output
The table was built with `ip addr add 192.168.1.50/24` and
`ip route add default via 192.168.1.1 dev eth0 proto dhcp metric 100`;
the listing above and this lookup are verbatim:

```
$ ip route get 8.8.8.8
8.8.8.8 via 192.168.1.1 dev eth0 src 192.168.1.50 uid 0 
    cache 
```

docker ubuntu:24.04 (iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Given this routing table, which router receives a packet this machine
sends to 8.8.8.8?

#### Code

```console
$ ip route
default via 192.168.1.1 dev eth0 proto dhcp metric 100 
192.168.1.0/24 dev eth0 proto kernel scope link src 192.168.1.50 
```

#### Options

- A) 192.168.1.50, the address the kernel lists as src
- B) 192.168.1.1, the next hop named by default via
- C) None; 8.8.8.8 goes out directly on the eth0 link
- D) 192.168.1.0, the first address of the local subnet

#### Answer

B

#### Why not

- A) `src` is the source address this host stamps on its own outgoing
  packets — reading it as a destination reverses the field's meaning.
- C) Only destinations inside 192.168.1.0/24 are on-link; everything else
  needs a gateway.
- D) 192.168.1.0 is the network prefix from the second route, not a host
  that can forward anything.

## linux-L1-04-networking-basics-q03

```yaml
id: linux-L1-04-networking-basics-q03
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: mcq
title: "Sixteen bits of address"
intent: [learn]
difficulty: 1
tags: [ports, tcp-udp, sockets]
source: https://man7.org/linux/man-pages/man7/ip.7.html
last-verified: 2026-09-26
status: verified
```

### Stem

In TCP/IP networking, what is a port?

### Options

- A) A physical socket on the network card that a cable plugs into
- B) The process ID the kernel assigns to each network service
- C) A 16-bit number naming one communication endpoint on a host
- D) A private IP address the kernel gives each running program

### Answer

C

### Why

TCP and UDP address a specific endpoint within a host by a 16-bit port
number (0–65535); the pair (IP address, port) is what a socket binds to,
letting one machine run many services behind one address.

### Why not

- A) Confuses the software concept with the physical jack; ports exist per
  protocol, not per connector.
- B) PIDs and ports are unrelated numbers — a process can hold many ports
  and a port can outlive a process.
- D) Applications share the host's IP address; the port is the
  discriminator, not an extra address.

### Handle

One address, many services; the port picks which one.

## linux-L1-04-networking-basics-q04

```yaml
id: linux-L1-04-networking-basics-q04
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: mcq
title: "Below 1024, show credentials"
intent: [learn, refresh]
difficulty: 2
tags: [privileged-ports, capabilities, bind]
source: https://man7.org/linux/man-pages/man7/ip.7.html
last-verified: 2026-09-26
status: verified
```

### Stem

A non-root user's web server fails to bind port 80 with "Permission
denied", while port 8080 works. Why?

### Options

- A) Ports below 1024 need root or the CAP_NET_BIND_SERVICE capability
- B) Port 80 is reserved for the distribution's packaged web server
- C) The kernel holds port 80 until a firewall rule releases it
- D) Low ports must first be enabled per program in /etc/services

### Answer

A

### Why

ip(7) defines ports below 1024 as privileged: only processes with the
CAP_NET_BIND_SERVICE capability (which root has) may bind them. Granting
that capability to the binary, or listening high and fronting with a
proxy, are the standard workarounds.

### Why not

- B) No package owns a port; the restriction is a kernel privilege check,
  not a reservation.
- C) Firewalls filter packets in flight; they neither hold nor release
  listening ports.
- D) /etc/services is only a name-to-number lookup table for tools; it
  grants nothing.

### Handle

Ports under 1024 are gated by CAP_NET_BIND_SERVICE.

## linux-L1-04-networking-basics-q05

```yaml
id: linux-L1-04-networking-basics-q05
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: mcq
title: "The file that outranks DNS"
intent: [learn]
difficulty: 2
tags: [etc-hosts, nsswitch, dns-resolution]
source: https://man7.org/linux/man-pages/man5/nsswitch.conf.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

A hostname has an entry in /etc/hosts and a different IP in DNS. On a
default Linux configuration, which address do most programs get?

### Options

- A) The DNS answer, since an authoritative server outranks local files
- B) Whichever source answers first, since the resolver races them
- C) Neither; conflicting sources are reported as a resolution error
- D) The /etc/hosts entry, because nsswitch lists files before dns

### Answer

D

### Why

Name lookups follow the `hosts:` line in /etc/nsswitch.conf; services are
queried in order until one returns a result, and the default action on
success is to stop. Default configurations list `files` (which reads
/etc/hosts) ahead of `dns`, so the local entry shadows DNS — also why a
stale /etc/hosts line is a classic "wrong server" bug.

### Why not

- A) Authority matters within DNS, but the NSS source order decides which
  source is consulted at all.
- B) Sources are tried strictly in order, never raced.
- C) There is no cross-source conflict detection; later sources are simply
  not consulted after a hit.

### Handle

nsswitch order decides; first source with an answer wins.

## linux-L1-04-networking-basics-q06

```yaml
id: linux-L1-04-networking-basics-q06
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: cloze-config
title: "Files first, then DNS"
intent: [refresh]
difficulty: 2
tags: [nsswitch, etc-hosts, name-service]
source: https://man7.org/linux/man-pages/man5/nsswitch.conf.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the nsswitch.conf line so hostname lookups consult /etc/hosts
before querying DNS.

### Config

```conf
# /etc/nsswitch.conf
hosts: ____ dns
```

### Answer

`files`

### Why

`files` is the NSS service name for flat-file databases — for the `hosts`
database that means /etc/hosts. Listing it before `dns` makes local
entries take precedence over resolver queries.

### Handle

`files` means /etc/hosts for the hosts database.

### Verified-output
The stock Ubuntu 24.04 line:

```
$ grep ^hosts: /etc/nsswitch.conf
hosts:          files dns
```

docker ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

## linux-L1-04-networking-basics-q07

```yaml
id: linux-L1-04-networking-basics-q07
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: fill-blank
title: "Four and done"
intent: [learn]
difficulty: 1
tags: [ping, icmp, cli-flags]
source: https://man7.org/linux/man-pages/man8/ping.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so ping sends exactly four echo requests and then exits
(instead of running until interrupted).

### Code

```console
ping ____ 4 example.com
```

### Answer

`-c`

### Why

`-c count` stops ping after sending that many ECHO_REQUEST packets;
without it, Linux ping runs until interrupted, which is why the flag is
the scripting default.

### Handle

`-c` counts probes, then ping exits by itself.

### Verified-output
```
$ ping -c 4 127.0.0.1
PING 127.0.0.1 (127.0.0.1) 56(84) bytes of data.
64 bytes from 127.0.0.1: icmp_seq=1 ttl=64 time=0.049 ms
64 bytes from 127.0.0.1: icmp_seq=2 ttl=64 time=0.046 ms
64 bytes from 127.0.0.1: icmp_seq=3 ttl=64 time=0.026 ms
64 bytes from 127.0.0.1: icmp_seq=4 ttl=64 time=0.029 ms

--- 127.0.0.1 ping statistics ---
4 packets transmitted, 4 received, 0% packet loss, time 3073ms
rtt min/avg/max/mdev = 0.026/0.037/0.049/0.010 ms
```

docker ubuntu:24.04 (iputils 20240117), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L1-04-networking-basics-q08

```yaml
id: linux-L1-04-networking-basics-q08
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: mcq
title: "Ping says yes, curl says no"
intent: [refresh, polish]
trap: true
difficulty: 2
tags: [ping, icmp, reachability]
source: https://man7.org/linux/man-pages/man8/ping.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

`ping 203.0.113.7` gets replies, but `curl https://203.0.113.7` times
out. What has the successful ping actually established?

### Options

- A) The web service is running but is too overloaded to answer
- B) The host answers ICMP echo; that says nothing about TCP 443
- C) Every firewall on the path passes traffic in both directions
- D) The TCP handshake works and only the HTTP transfer is failing

### Answer

B

### Why

ping speaks ICMP ECHO_REQUEST/ECHO_REPLY — a network-layer probe. It
demonstrates IP reachability and a live host, but a TCP service on port
443 involves a listening socket and firewall policy for that port, which
ICMP never exercises.

### Why not

- A) ping carries no information about services; the service may not even
  exist.
- C) Firewalls commonly allow ICMP while blocking specific TCP ports —
  exactly the situation described.
- D) No TCP handshake occurred; ping does not open connections.

### Handle

ICMP replies prove a live host, not a live service.

## linux-L1-04-networking-basics-q09

```yaml
id: linux-L1-04-networking-basics-q09
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: read-the-output
title: "Which number is me"
intent: [learn]
difficulty: 1
tags: [ip-addr, addressing, prefix-length]
source: https://man7.org/linux/man-pages/man8/ip-address.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

From this output, what is the machine's IPv4 address on eth0?

### Output

```console
$ ip -4 addr show dev eth0
2: eth0@if20: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default  link-netnsid 0
    inet 10.0.4.17/24 brd 10.0.4.255 scope global eth0
       valid_lft forever preferred_lft forever
```

### Options

- A) 10.0.4.17, the host part of the inet field
- B) 10.0.4.255, the value that follows brd
- C) 10.0.4.0, the network the /24 prefix implies
- D) 1500, the number that follows mtu on line 1

### Answer

A

### Why

The `inet` field carries the interface's IPv4 address in CIDR form:
10.0.4.17 is the host address and `/24` its subnet prefix length.
`valid_lft forever` is the default for an address added without a
lifetime; one added with a finite `valid_lft` shows the seconds left.

### Why not

- B) `brd 10.0.4.255` is the subnet broadcast address, not the host's.
- C) 10.0.4.0 is the network address implied by the /24 prefix.
- D) 1500 is the interface MTU in bytes, a size limit, not an address.

### Handle

The address sits after `inet`, before the slash.

### Verified-output
Address added with `ip addr add 10.0.4.17/24 brd + dev eth0`; the
listing in `### Output` is verbatim from that run.

docker ubuntu:24.04 (iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

From this output, what is the machine's IPv4 address on eth0?

#### Code

```console
$ ip -4 addr show dev eth0
2: eth0@if20: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc noqueue state UP group default  link-netnsid 0
    inet 10.0.4.17/24 brd 10.0.4.255 scope global eth0
       valid_lft forever preferred_lft forever
```

#### Options

- A) 10.0.4.17, the host part of the inet field
- B) 10.0.4.255, the value that follows brd
- C) 10.0.4.0, the network the /24 prefix implies
- D) 1500, the number that follows mtu on line 1

#### Answer

A

#### Why not

- B) `brd 10.0.4.255` is the subnet broadcast address, not the host's.
- C) 10.0.4.0 is the network address implied by the /24 prefix.
- D) 1500 is the interface MTU in bytes, a size limit, not an address.

## linux-L1-04-networking-basics-q10

```yaml
id: linux-L1-04-networking-basics-q10
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: predict-run
title: "Nowhere to send it"
intent: [refresh]
difficulty: 2
tags: [default-gateway, routing, unreachable]
source: https://github.com/torvalds/linux/blob/v6.8/include/net/ip_fib.h
last-verified: 2026-09-26
status: verified
```

### Stem

This machine has only its on-link route and no default route. Predict
the exact line ping prints.

### Code

```console
# ip route
10.0.4.0/24 dev eth0 proto kernel scope link src 10.0.4.17 
# ping -c 1 8.8.8.8
```

### Answer

`ping: connect: Network is unreachable`

### Why

Route lookup finds only the on-link 10.0.4.0/24 route; 8.8.8.8 matches
nothing and there is no `default` entry, so the kernel fails the send
immediately with ENETUNREACH — no packet leaves, so there is nothing to
time out. Supplying that catch-all is exactly the job of a default
gateway.

### Handle

No matching route: the kernel refuses before sending anything.

### Verified-output
```
# ping -c 1 8.8.8.8
ping: connect: Network is unreachable
```

docker ubuntu:24.04 (iputils 20240117), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

This machine has only its on-link route and no default route. Which line
does ping print?

#### Code

```console
# ip route
10.0.4.0/24 dev eth0 proto kernel scope link src 10.0.4.17 
# ping -c 1 8.8.8.8
```

#### Options

- A) `ping: connect: No route to host`
- B) `ping: connect: Connection timed out`
- C) `ping: connect: Network is unreachable`
- D) `ping: connect: Invalid argument`

#### Answer

C

#### Why not

- A) EHOSTUNREACH comes from a route that exists but rejects (an
  `unreachable` route) or from a neighbour that never answers ARP; here no
  route matches at all.
- B) Nothing is sent, so nothing can time out — the kernel refuses at the
  route lookup.
- D) EINVAL is what a `blackhole` route returns; a destination with no
  matching route is not invalid, just unreachable.

## linux-L1-04-networking-basics-q11

```yaml
id: linux-L1-04-networking-basics-q11
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: command-recall
title: "Just the headers, please"
intent: [refresh]
difficulty: 2
tags: [curl, http-headers, cli-flags]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which curl invocation fetches a URL but shows only the response headers
(sending a HEAD request)?

### Answer

`curl -I https://example.com` (accepted: `curl --head https://example.com`)

### Why

`-I/--head` makes curl issue an HTTP HEAD request and print the response
headers only — the quick way to check status codes, redirects, and
caching headers without downloading the body.

### Handle

`-I` sends HEAD: status and headers, no body.

## linux-L1-04-networking-basics-q12

```yaml
id: linux-L1-04-networking-basics-q12
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: predict-run
title: "A 404 that exits happy"
intent: [polish]
trap: true
difficulty: 2
tags: [curl, exit-codes, http-status]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

A local test server answers `/missing` with HTTP 404. What does this
line print?

### Code

```console
$ curl -s -o /dev/null http://127.0.0.1:8000/missing; echo "exit=$?"
```

### Answer

`exit=0`

### Why

To curl, a completed request/response is a successful transfer regardless
of HTTP status; the 404 body is written out and the exit code is 0.
Scripts that need HTTP errors to fail must pass `-f/--fail`, which then
exits 22 with no body output.

### Handle

HTTP errors are successful transfers until you pass `-f`.

### Verified-output
Server: `python3 -m http.server 8000`, which returns 404 for unknown
paths.

```
exit=0
```

docker ubuntu:24.04 (curl 8.5.0, Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

A local test server answers `/missing` with HTTP 404. What does this
line print?

#### Code

```console
$ curl -s -o /dev/null http://127.0.0.1:8000/missing; echo "exit=$?"
```

#### Options

- A) `exit=22`
- B) `exit=7`
- C) `exit=404`
- D) `exit=0`

#### Answer

D

#### Why not

- A) 22 is what curl returns for an HTTP error only with `-f/--fail`;
  without it the 404 is a completed transfer.
- B) 7 means curl could not connect at all; here the server answered.
- C) curl's exit codes are its own error numbers, not HTTP statuses — and
  an exit status cannot exceed 255.

## linux-L1-04-networking-basics-q13

```yaml
id: linux-L1-04-networking-basics-q13
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: tap-line
title: "Name first, lookup never"
intent: [polish]
trap: true
difficulty: 2
tags: [etc-hosts, file-format, name-resolution]
source: https://man7.org/linux/man-pages/man5/hosts.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

After editing /etc/hosts, `getent hosts cache.internal` answers but
`getent hosts db.internal` prints nothing. Which line is broken?

### Code

```
127.0.0.1 localhost
::1 localhost ip6-localhost ip6-loopback
db.internal 10.0.4.30
10.0.4.31 cache.internal
```

### Bug

fields reversed — every hosts line starts with the IP address, then the
canonical name, then aliases

### Answer

3

### Why

hosts(5) fixes the column order: `IP_address canonical_hostname
[aliases...]`. Line 3 puts the name where the address belongs, so the
resolver cannot parse `db.internal` as an address and the line never
maps anything.

### Why not

- Line 4 looks "backwards" next to line 3 but is the correct order —
  address first.
- Line 2 lists several names on one line, which is legal: the first is
  canonical, the rest are aliases.

### Handle

hosts lines read address first, names after.

### Verified-output
Lines 3 and 4 were appended to the container's /etc/hosts:

```
$ getent hosts db.internal; echo "rc=$?"
rc=2
$ getent hosts cache.internal
10.0.4.31       cache.internal
```

docker ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

After editing /etc/hosts, `getent hosts cache.internal` answers but
`getent hosts db.internal` prints nothing. What is wrong?

#### Code

```
127.0.0.1 localhost
::1 localhost ip6-localhost ip6-loopback
db.internal 10.0.4.30
10.0.4.31 cache.internal
```

#### Options

- A) Line 4 is backwards: the name must come first, then its address
- B) Line 2 maps several names, and parsing stops at the first such line
- C) The resolver caches /etc/hosts until a name-service cache restarts
- D) Line 3 is backwards: every hosts line must start with the address

#### Answer

D

#### Why not

- A) Line 4 is the correct order, which is why `cache.internal` resolves.
- B) One address with several names is legal — the first is canonical,
  the rest aliases — and line 4, after it, still resolves.
- C) Both names were added in the same edit and `cache.internal` answers
  at once, so no cache is serving an old copy of the file.

## linux-L1-04-networking-basics-q14

```yaml
id: linux-L1-04-networking-basics-q14
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: parsons
title: "Start at the cable"
intent: [refresh]
difficulty: 2
tags: [layered-triage, iproute2, methodology]
source: https://man7.org/linux/man-pages/man8/ip.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

A web page on this host "doesn't load". Order the checks from the bottom
of the stack up.

### Lines

```
ip -br link show eth0
ip -br addr show eth0
ip route
getent hosts localhost
curl -sI http://localhost:8000/
```

### Decoys

- `nslookup localhost` — queries a DNS server directly and skips /etc/hosts, so it tests a different path than programs use
- `systemctl restart systemd-networkd` — restarting a service changes state; it is not a check and erases the evidence

### Answer

in order

### Why

Each layer depends on the ones below: an address needs an UP link, a
route needs an address, a name is useless without a route, and the HTTP
check only means something once the name resolves. Checking bottom-up
rules out a whole layer per command instead of guessing from the top.

### Handle

Link, address, route, name, service — clear each in turn.

### Verified-output
```
eth0@if20        UP             ae:c9:87:82:f4:c4 <BROADCAST,MULTICAST,UP,LOWER_UP> 
eth0@if20        UP             172.17.0.2/16 
default via 172.17.0.1 dev eth0 
172.17.0.0/16 dev eth0 proto kernel scope link src 172.17.0.2 
::1             localhost ip6-localhost ip6-loopback
HTTP/1.0 200 OK
```

One line per command, in order; the curl output was cut to its status
line with `head -1`. docker ubuntu:24.04 (iproute2 6.1.0, curl 8.5.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

order-steps

#### Stem

A web page on this host "doesn't load". Order the checks from the bottom
of the stack up.

#### Steps

- A) `ip route`
- B) `curl -sI http://localhost:8000/`
- C) `ip -br link show eth0`
- D) `getent hosts localhost`
- E) `ip -br addr show eth0`

#### Answer

C, E, A, D, B

## linux-L1-04-networking-basics-q15

```yaml
id: linux-L1-04-networking-basics-q15
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: trace-state
title: "The most specific wins"
intent: [learn, polish]
difficulty: 2
tags: [routing, longest-prefix, ip-route]
source: https://datatracker.ietf.org/doc/html/rfc1812#section-2.2.5.2
last-verified: 2026-09-26
status: verified
```

### Stem

Walk each destination through this routing table. Which next hop does
the kernel pick for 10.8.3.3?

### Code

```console
$ ip route
default via 10.0.4.1 dev eth0 
10.0.4.0/24 dev eth0 proto kernel scope link src 10.0.4.17 
10.8.0.0/16 via 10.0.4.254 dev eth0 
```

### Frames

| Step | Destination | Routes that contain it | Next hop chosen |
| --- | --- | --- | --- |
| 1 | 8.8.8.8 | default | 10.0.4.1 |
| 2 | 10.0.4.99 | default, 10.0.4.0/24 | none (on-link) |
| 3 | 10.8.3.3 | default, 10.8.0.0/16 | ? |
| 4 | 10.9.3.3 | default | 10.0.4.1 |

### Answer

`10.0.4.254`

### Why

When several routes contain a destination, the most specific one — the
longest matching prefix — wins. `default` is 0.0.0.0/0 and matches
everything, so it only ever carries traffic nothing narrower claims;
10.8.0.0/16 beats it for 10.8.3.3.

### Handle

Longest matching prefix wins; default is the fallback.

### Verified-output
```
$ ip route get 8.8.8.8
8.8.8.8 via 10.0.4.1 dev eth0 src 10.0.4.17 uid 0 
$ ip route get 10.0.4.99
10.0.4.99 dev eth0 src 10.0.4.17 uid 0 
$ ip route get 10.8.3.3
10.8.3.3 via 10.0.4.254 dev eth0 src 10.0.4.17 uid 0 
$ ip route get 10.9.3.3
10.9.3.3 via 10.0.4.1 dev eth0 src 10.0.4.17 uid 0 
```

First line of each lookup shown. docker ubuntu:24.04 (iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

The comments show where the kernel sends three destinations. Which next
hop does it pick for 10.8.3.3?

#### Code

```console
$ ip route
default via 10.0.4.1 dev eth0 
10.0.4.0/24 dev eth0 proto kernel scope link src 10.0.4.17 
10.8.0.0/16 via 10.0.4.254 dev eth0 
# 8.8.8.8   -> via 10.0.4.1
# 10.0.4.99 -> on-link, no next hop
# 10.9.3.3  -> via 10.0.4.1
# 10.8.3.3  -> ?
```

#### Options

- A) `10.0.4.1`, from the default route listed first
- B) None: it leaves on-link, straight out of eth0
- C) `10.0.4.254`, from the 10.8.0.0/16 route
- D) `10.0.4.17`, the `src` the on-link route names

#### Answer

C

#### Why not

- A) Order in the table decides nothing; `default` is 0.0.0.0/0 and loses
  to any narrower prefix that contains the address.
- B) On-link delivery covers only 10.0.4.0/24; 10.8.3.3 is outside it.
- D) `src` is the address this host puts on its own packets, never a next
  hop.

## linux-L1-04-networking-basics-q16

```yaml
id: linux-L1-04-networking-basics-q16
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: min-edit
title: "DNS got there first"
intent: [polish]
difficulty: 2
tags: [nsswitch, etc-hosts, name-service]
source: https://man7.org/linux/man-pages/man5/nsswitch.conf.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

For a migration test, /etc/hosts pins `10.9.9.9 example.com`, yet
programs keep getting the public address. Fix the config with a one-line
edit.

### Code

```conf
# /etc/nsswitch.conf
hosts:          dns files
```

### Answer

`hosts:          files dns` (swap the order; whitespace is free)

### Expected

```
$ python3 -c 'import socket; print(socket.gethostbyname("example.com"))'
10.9.9.9
```

### Why

NSS queries services left to right and stops at the first answer. With
`dns` first, the public DNS record is returned and /etc/hosts is never
read; putting `files` first lets the local pin win.

### Handle

Whoever is listed first on the hosts line answers.

### Verified-output
```
hosts:          dns files
$ python3 -c 'import socket; print(socket.gethostbyname("example.com"))'
172.66.147.243
hosts:          files dns
$ python3 -c 'import socket; print(socket.gethostbyname("example.com"))'
10.9.9.9
```

docker ubuntu:24.04 (Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

cloze-config

#### Stem

For a migration test, /etc/hosts pins `10.9.9.9 example.com`, yet with
`hosts: dns files` programs keep getting the public address. Fill the
blank so the pin wins and DNS still answers every other name.

#### Config

```conf
# /etc/nsswitch.conf
hosts:          ____ dns
```

#### Answer

`files`

## linux-L1-04-networking-basics-q17

```yaml
id: linux-L1-04-networking-basics-q17
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: predict-run
title: "Pinned in a text file"
intent: [refresh, polish]
variant-of: linux-L1-04-networking-basics-q05
difficulty: 2
tags: [etc-hosts, nsswitch, gethostbyname]
source: https://man7.org/linux/man-pages/man3/gethostbyname.3.html
last-verified: 2026-09-26
status: verified
```

### Stem

The stock `hosts: files dns` line is in place. Predict what the second
command prints.

### Code

```console
# echo "10.9.9.9 example.com" >> /etc/hosts
# python3 -c 'import socket; print(socket.gethostbyname("example.com"))'
```

### Answer

`10.9.9.9`

### Why

gethostbyname goes through NSS; `files` is consulted first, finds the
appended line, and the lookup stops there — the real DNS answer is never
requested.

### Handle

A single hosts line silently overrides the whole DNS.

### Deeper

Why does `getent hosts example.com` still print DNS addresses here? — It
asks for IPv6 first; /etc/hosts has no IPv6 line for the name, so `files`
returns nothing and `dns` answers with AAAA records (verified).

### Verified-output
```
10.9.9.9
$ getent hosts example.com
2606:4700:10::ac42:93f3 example.com
2606:4700:10::6814:179a example.com
$ getent ahosts example.com
10.9.9.9        STREAM example.com
10.9.9.9        DGRAM  
10.9.9.9        RAW    
```

Run with `--dns 1.1.1.1`: the Deeper answer needs a resolver that serves
AAAA records (Lima's built-in 192.168.5.2 returns none, and then
`getent hosts` falls back to the IPv4 `files` line).

docker ubuntu:24.04 (Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

The stock `hosts: files dns` line is in place. What does the second
command print, and why?

#### Code

```console
# echo "10.9.9.9 example.com" >> /etc/hosts
# python3 -c 'import socket; print(socket.gethostbyname("example.com"))'
```

#### Options

- A) `10.9.9.9`: `files` is asked first, and the lookup stops there
- B) The public address: a real DNS record outranks a local text file
- C) The public address: /etc/hosts is read at boot, so the line waits
- D) `10.9.9.9`: Python reads /etc/hosts itself and never asks NSS

#### Answer

A

#### Why not

- B) NSS has no notion of authority; it asks sources in the listed order
  and takes the first answer.
- C) The appended line answered on the very next lookup in the run; no
  reboot or restart was needed.
- D) Python calls the libc resolver, which follows nsswitch.conf — with
  `hosts: dns files` the same one-liner printed the DNS address instead.

## linux-L1-04-networking-basics-q18

```yaml
id: linux-L1-04-networking-basics-q18
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: predict-run
title: "Now it minds the 404"
intent: [polish]
variant-of: linux-L1-04-networking-basics-q12
difficulty: 2
tags: [curl, exit-codes, fail-flag]
source: https://man7.org/linux/man-pages/man1/curl.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same server, same missing path — this time with `-f`. What prints?

### Code

```console
$ curl -sf -o /dev/null http://127.0.0.1:8000/missing; echo "exit=$?"
```

### Answer

`exit=22`

### Why

`-f/--fail` makes curl treat an HTTP error response as a failed transfer:
no body output, exit code 22. It is the flag that lets `&&` chains and
`set -e` scripts notice a 404 or 500.

### Handle

`-f` turns HTTP errors into exit 22.

### Verified-output
```
exit=22
```

docker ubuntu:24.04 (curl 8.5.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

Same server, same missing path — this time with `-f`. What prints?

#### Code

```console
$ curl -sf -o /dev/null http://127.0.0.1:8000/missing; echo "exit=$?"
```

#### Options

- A) `exit=0`
- B) `exit=22`
- C) `exit=404`
- D) `exit=1`

#### Answer

B

#### Why not

- A) `-s` hides the progress meter and error messages, not the exit
  status; `-f` still turns the 404 into a failure.
- C) curl's exit codes are its own error numbers, not HTTP statuses — and
  an exit status cannot exceed 255.
- D) Expects a generic "failed" status; curl(1) lists 1 as "Unsupported
  protocol", and an HTTP error under `-f` is 22.

## linux-L1-04-networking-basics-q19

```yaml
id: linux-L1-04-networking-basics-q19
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: predict-run
title: "Unreachable, says me"
intent: [polish]
trap: true
variant-of: linux-L1-04-networking-basics-q10
difficulty: 2
tags: [arp, on-link, unreachable]
source: https://github.com/torvalds/linux/blob/v6.8/net/ipv4/route.c
last-verified: 2026-09-26
status: verified
```

### Stem

eth0 is 10.0.4.17/24. 10.0.4.99 sits inside that subnet, but no machine
owns it. What is the first error line ping prints?

### Code

```console
# ping -c 5 10.0.4.99
```

### Answer

`From 10.0.4.17 icmp_seq=1 Destination Host Unreachable`

### Why

The destination is on-link, so the kernel must learn its MAC address via
ARP before sending. When ARP gets no answer, the host itself declares the
neighbor unreachable — the report comes from the local address, not from
any router.

### Handle

Failed ARP: your own host reports the neighbor unreachable.

### Deeper

What does `ip neigh show 10.0.4.99` say afterwards? — `10.0.4.99 dev eth0
FAILED`: the neighbor entry records the unanswered ARP (verified).

### Verified-output
```
PING 10.0.4.99 (10.0.4.99) 56(84) bytes of data.
From 10.0.4.17 icmp_seq=1 Destination Host Unreachable
From 10.0.4.17 icmp_seq=2 Destination Host Unreachable
From 10.0.4.17 icmp_seq=3 Destination Host Unreachable
ping: sendmsg: No route to host
From 10.0.4.17 icmp_seq=5 Destination Host Unreachable

--- 10.0.4.99 ping statistics ---
5 packets transmitted, 0 received, +4 errors, 100% packet loss, time 4123ms
pipe 3
```

docker ubuntu:24.04 (iputils 20240117), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

eth0 is 10.0.4.17/24, and the default gateway is 10.0.4.1. 10.0.4.99 sits
inside that subnet, but no machine owns it. What is the first error line
ping prints?

#### Code

```console
# ping -c 5 10.0.4.99
```

#### Options

- A) `From 10.0.4.1 icmp_seq=1 Destination Host Unreachable`
- B) `From 10.0.4.17 icmp_seq=1 Destination Host Unreachable`
- C) `From 10.0.4.99 icmp_seq=1 Destination Host Unreachable`
- D) `From 10.0.4.17 icmp_seq=1 Destination Net Unreachable`

#### Answer

B

#### Why not

- A) An on-link destination never goes through the gateway, so the router
  has nothing to report; the host resolves the neighbour itself via ARP.
- C) Nobody owns 10.0.4.99, so nothing there can send a reply of any kind.
- D) The network is reachable — 10.0.4.0/24 is directly attached; it is
  the one host that never answers ARP.

## linux-L1-04-networking-basics-q20

```yaml
id: linux-L1-04-networking-basics-q20
skill: linux
level: L1
lesson: linux-L1-04-networking-basics
format: trace-state
title: "Almost inside the /12"
intent: [polish]
variant-of: linux-L1-04-networking-basics-q15
difficulty: 2
tags: [routing, longest-prefix, ip-route]
source: https://datatracker.ietf.org/doc/html/rfc1812#section-2.2.5.2
last-verified: 2026-09-26
status: verified
```

### Stem

Two more routes joined the table. Which next hop carries 172.32.0.1?

### Code

```console
$ ip route
default via 10.0.4.1 dev eth0 
10.0.4.0/24 dev eth0 proto kernel scope link src 10.0.4.17 
10.8.0.0/16 via 10.0.4.254 dev eth0 
10.8.3.0/24 via 10.0.4.253 dev eth0 
172.16.0.0/12 via 10.0.4.252 dev eth0 
```

### Frames

| Step | Destination | Routes that contain it | Next hop chosen |
| --- | --- | --- | --- |
| 1 | 10.8.3.3 | default, 10.8.0.0/16, 10.8.3.0/24 | 10.0.4.253 |
| 2 | 10.8.4.4 | default, 10.8.0.0/16 | 10.0.4.254 |
| 3 | 172.20.1.1 | default, 172.16.0.0/12 | 10.0.4.252 |
| 4 | 172.32.0.1 | ? | ? |

### Answer

`10.0.4.1` (only `default` contains it)

### Why

A /12 fixes the first 12 bits, so 172.16.0.0/12 spans 172.16.0.0 to
172.31.255.255. 172.32.0.1 falls just outside it; only the default route
contains it, so it goes to 10.0.4.1.

### Handle

Check the prefix really contains the address before it wins.

### Verified-output
```
$ ip route get 10.8.3.3
10.8.3.3 via 10.0.4.253 dev eth0 src 10.0.4.17 uid 0 
$ ip route get 10.8.4.4
10.8.4.4 via 10.0.4.254 dev eth0 src 10.0.4.17 uid 0 
$ ip route get 172.20.1.1
172.20.1.1 via 10.0.4.252 dev eth0 src 10.0.4.17 uid 0 
$ ip route get 172.32.0.1
172.32.0.1 via 10.0.4.1 dev eth0 src 10.0.4.17 uid 0 
```

First line of each lookup shown. docker ubuntu:24.04 (iproute2 6.1.0), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

The comments show where three destinations go. Which next hop carries
172.32.0.1?

#### Code

```console
$ ip route
default via 10.0.4.1 dev eth0 
10.0.4.0/24 dev eth0 proto kernel scope link src 10.0.4.17 
10.8.0.0/16 via 10.0.4.254 dev eth0 
10.8.3.0/24 via 10.0.4.253 dev eth0 
172.16.0.0/12 via 10.0.4.252 dev eth0 
# 10.8.3.3   -> via 10.0.4.253
# 10.8.4.4   -> via 10.0.4.254
# 172.20.1.1 -> via 10.0.4.252
# 172.32.0.1 -> ?
```

#### Options

- A) `10.0.4.1`, since only the default route contains it
- B) `10.0.4.252`, since 172.16.0.0/12 contains it
- C) None: no route matches, so the send fails at once
- D) None: every route here uses eth0, so it goes on-link

#### Answer

A

#### Why not

- B) A /12 fixes the first 12 bits: 172.16.0.0/12 ends at
  172.31.255.255, one address short of 172.32.0.0.
- C) `default` is 0.0.0.0/0 and contains every address, so a lookup with
  a default route never comes back empty.
- D) `dev eth0` names the outgoing interface; only 10.0.4.0/24 is on-link,
  and the rest go via a next hop on it.

