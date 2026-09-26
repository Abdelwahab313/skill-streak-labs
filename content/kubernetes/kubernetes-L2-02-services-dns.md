---
lesson: kubernetes-L2-02-services-dns
title: Services & CoreDNS
skill: kubernetes
track: networking
level: L2
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Services & CoreDNS

## kubernetes-L2-02-services-dns-q01

```yaml
id: kubernetes-L2-02-services-dns-q01
format: mcq
difficulty: 2
tags: [dns, service-discovery, fqdn]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

Service `web` lives in namespace `prod` on a cluster using the default `cluster.local` domain. What is its full DNS name?

### Options

- A) `web.prod.cluster.local`
- B) `prod.web.svc.cluster.local`
- C) `web.prod.svc.cluster.local`
- D) `web.svc.prod.cluster.local`

### Answer

C

### Why

Service A/AAAA records follow `<service>.<namespace>.svc.<cluster-domain>` — name first, then namespace, then the literal `svc` marker. The record resolves to the Service's ClusterIP (or pod IPs, if headless).

### Why not

- A) Dropping `svc` collides with the pod record namespace (`.pod.`) — the marker distinguishes record types.
- B) Namespace-first inverts the hierarchy — DNS goes specific→general left to right.
- D) `svc` sits after the namespace, not before it.

## kubernetes-L2-02-services-dns-q02

```yaml
id: kubernetes-L2-02-services-dns-q02
format: predict-output
difficulty: 2
tags: [resolv-conf, search-domains, dns]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

Inside a pod in namespace `test` (cluster domain `cluster.local`, default DNS policy), what does the `search` line of this file contain?

### Code

```bash
cat /etc/resolv.conf
```

### Answer

`search test.svc.cluster.local svc.cluster.local cluster.local`

(Plus a `nameserver` line pointing at the cluster DNS ClusterIP and `options ndots:5`.)

### Why

The kubelet writes each pod's resolv.conf with search suffixes scoped own-namespace-first — which is exactly why a bare `web` resolves to a Service in the pod's own namespace, and `web.prod` resolves cross-namespace via the second suffix.

## kubernetes-L2-02-services-dns-q03

```yaml
id: kubernetes-L2-02-services-dns-q03
format: mcq
difficulty: 2
tags: [headless-services, dns, statefulsets]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

A client resolves the DNS name of a *headless* Service (`clusterIP: None`) that selects 3 ready pods. What does the lookup return?

### Options

- A) NXDOMAIN — headless Services have no DNS records
- B) A CNAME to the first pod
- C) Three A/AAAA records — the IPs of the individual pods
- D) One A record — the Service's virtual IP

### Answer

C

### Why

For headless Services, DNS "resolves to the set of IPs of all of the Pods selected by the Service" — clients see the real endpoints and do their own selection. That's the mechanism behind StatefulSet peer discovery and client-side load balancing.

### Why not

- A) Headless Services keep their DNS name; only the virtual IP disappears.
- B) CNAMEs are the `ExternalName` Service mechanism, not headless behavior.
- D) A single virtual IP is exactly what headless mode *removes* — no ClusterIP is allocated.

## kubernetes-L2-02-services-dns-q04

```yaml
id: kubernetes-L2-02-services-dns-q04
format: mcq
difficulty: 2
tags: [coredns, kube-system, dns]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

Which component actually answers the DNS queries that pods send to the cluster resolver IP?

### Options

- A) kube-proxy, which intercepts port-53 packets on each node and answers them locally
- B) The upstream nameservers in the node's `/etc/resolv.conf`, which pods query directly
- C) The kubelet's built-in caching resolver on each node's loopback
- D) CoreDNS, running as pods in `kube-system` behind the `kube-dns` Service

### Answer

D

### Why

CoreDNS is the cluster DNS server: a Deployment in `kube-system`, exposed by a Service historically named `kube-dns`, whose ClusterIP is what the kubelet writes into every pod's resolv.conf. It serves cluster records and forwards the rest upstream.

### Why not

- A) kube-proxy routes the packets *to* CoreDNS like any Service traffic; it doesn't answer queries.
- B) The node's upstream sees only what CoreDNS forwards — pods with default policy never query it directly.
- C) The kubelet configures resolv.conf but runs no DNS server for pods.

## kubernetes-L2-02-services-dns-q05

```yaml
id: kubernetes-L2-02-services-dns-q05
format: debug-snippet
difficulty: 3
tags: [coredns, dns-failures, troubleshooting]
source: https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/
last-verified: 2026-09-26
status: verified
```

### Stem

From a test pod, every Service lookup fails like this — but connecting to Service ClusterIPs directly by IP works fine. Where is the problem?

### Code

```bash
$ nslookup web.prod.svc.cluster.local
;; connection timed out; no servers could be reached

$ kubectl get pods -n kube-system -l k8s-app=kube-dns
NAME                       READY   STATUS             RESTARTS   AGE
coredns-76f75df574-x8k2p   0/1     CrashLoopBackOff   12         40m
coredns-76f75df574-9qwzr   0/1     CrashLoopBackOff   12         40m
```

### Options

- A) The cluster DNS itself is down — CoreDNS pods are crash-looping, so nothing answers on the resolver IP
- B) The `web` Service's selector matches no ready pods, leaving no endpoints behind its ClusterIP
- C) A NetworkPolicy in the namespace is blocking egress on port 80 from the test pod to the backends
- D) The test pod's `dnsPolicy` is set to `None`, so the kubelet wrote it a resolv.conf with no nameserver entries

### Answer

A

### Why

IP connectivity working while *all* name resolution times out isolates the failure to the DNS layer, and the CrashLoopBackOff CoreDNS pods confirm it: the resolver IP in resolv.conf has no live backends. Fix CoreDNS (its logs will say why it crashes) and resolution returns everywhere at once.

### Why not

- B) A single Service without endpoints breaks *that* name (or its connections), not resolution of every name.
- C) NetworkPolicy on port 80 wouldn't touch DNS (port 53) — and direct-IP connections already work.
- D) `dnsPolicy: None` requires explicit `dnsConfig` and would be a per-pod misconfig — it can't explain the crashed CoreDNS deployment you can see.

## kubernetes-L2-02-services-dns-q06

```yaml
id: kubernetes-L2-02-services-dns-q06
format: command-recall
difficulty: 3
tags: [kubectl-run, dns-testing, throwaway-pods]
source: https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/
last-verified: 2026-09-26
status: verified
```

### Stem

Give a one-liner that starts a throwaway busybox pod, runs `nslookup web`, and cleans itself up afterwards.

### Answer

`kubectl run tmp --rm -it --image=busybox:1.36 --restart=Never -- nslookup web`

Accepted variants: any pod name; `busybox` untagged; flag order variations.

### Why

`--rm` deletes the pod when the command exits, `--restart=Never` makes it a bare pod instead of trying to keep it alive, and everything after `--` runs as the container command — the standard pattern for in-cluster network/DNS spot checks.

## kubernetes-L2-02-services-dns-q07

```yaml
id: kubernetes-L2-02-services-dns-q07
format: what-breaks
difficulty: 3
tags: [dns-policy, host-network]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

A monitoring agent pod is switched to `hostNetwork: true` (dnsPolicy left untouched). Suddenly it cannot resolve `metrics-api.monitoring` anymore. Why?

### Scenario

The agent needs raw node network access but still scrapes an in-cluster Service by name.

### Options

- A) Service DNS records are answered only on the pod network interface, so a pod bound to the node's interfaces never sees the `*.svc.cluster.local` zone
- B) With hostNetwork, the pod falls back to the node's DNS config; it needs `dnsPolicy: ClusterFirstWithHostNet` to keep resolving cluster names
- C) Once on the host network the pod must target the Service's IP directly, since cluster DNS names only resolve for pods on the pod network
- D) hostNetwork pods are firewalled off from CoreDNS by default and need an explicit NetworkPolicy exemption to reopen port 53

### Answer

B

### Why

For hostNetwork pods the effective default DNS policy becomes the node's resolver ("Default" behavior), whose upstream knows nothing about `*.svc.cluster.local`. The docs' explicit instruction: pods running with hostNetwork should set `dnsPolicy: ClusterFirstWithHostNet` to keep cluster DNS.

### Why not

- A) DNS records live in CoreDNS, not on interfaces; anything that queries CoreDNS gets them.
- C) Cluster DNS remains fully usable from host-network pods once the policy says to use it.
- D) No firewalling is involved — the pod can reach CoreDNS's ClusterIP fine; it just never asks it.

## kubernetes-L2-02-services-dns-q08

```yaml
id: kubernetes-L2-02-services-dns-q08
format: cloze-config
difficulty: 2
tags: [externalname, services, cname]
source: https://kubernetes.io/docs/concepts/services-networking/service/
last-verified: 2026-09-26
status: verified
```

### Stem

This Service should make `db.prod.svc.cluster.local` resolve as a CNAME to an external managed database. Complete the field.

### Config

```yaml
apiVersion: v1
kind: Service
metadata:
  name: db
  namespace: prod
spec:
  type: ExternalName
  ____: db.eu-west-1.rds.example.com
```

### Answer

`externalName`

### Why

`type: ExternalName` Services map the in-cluster name to the contents of `spec.externalName` via a DNS CNAME — no proxying, no endpoints, just indirection. Apps keep using the stable cluster name while the real backend moves.

## kubernetes-L2-02-services-dns-q09

```yaml
id: kubernetes-L2-02-services-dns-q09
format: mcq
difficulty: 3
tags: [srv-records, named-ports, dns]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

For a Service port declared with `name: metrics` and `protocol: TCP`, which DNS query returns the port *number* along with the host?

### Options

- A) An SRV lookup of `_metrics._tcp.web.prod.svc.cluster.local`
- B) A TXT lookup of `web.prod.svc.cluster.local`
- C) A PTR lookup of the Service's ClusterIP
- D) An A lookup of `metrics.web.prod.svc.cluster.local`

### Answer

A

### Why

Named ports get SRV records of the form `_<port-name>._<protocol>.<service>.<ns>.svc.<domain>`; SRV answers carry priority, weight, *port* and target host — the DNS-native way to discover a numeric port instead of hardcoding it.

### Why not

- B) TXT records aren't populated by Kubernetes DNS.
- C) PTR is reverse DNS — IP to name — and never contains port data.
- D) A/AAAA records return only IP addresses; prefixing the port name like a subdomain isn't a defined record.

## kubernetes-L2-02-services-dns-q10

```yaml
id: kubernetes-L2-02-services-dns-q10
format: fill-blank
difficulty: 2
tags: [fqdn, dns, svc-marker]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the missing token in the fully qualified Service URL.

### Code

```bash
curl http://web.prod.____.cluster.local:8080/status
```

### Answer

`svc`

### Why

The literal `svc` segment marks Service records (`pod` marks pod records) inside the cluster domain. Omitting it is the most common reason a hand-typed FQDN "mysteriously" fails while the short name works.

## kubernetes-L2-02-services-dns-q11

```yaml
id: kubernetes-L2-02-services-dns-q11
format: mcq
difficulty: 3
tags: [ndots, resolv-conf, dns-performance]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

Pod resolv.conf contains `options ndots:5`. What does that make the resolver do with the name `api.example.com` (2 dots)?

### Options

- A) Cache the result for five times the record's TTL before re-querying CoreDNS
- B) Try each search suffix first (`api.example.com.prod.svc.cluster.local`, …) before querying the name as-is
- C) Query the name as-is immediately, since any name already containing a dot is treated as fully qualified by the resolver
- D) Reject the query with a FORMERR, since names need at least five dots to be resolvable

### Answer

B

### Why

`ndots:5` means any name with fewer than five dots is treated as *relative* — the resolver walks the search list first and only then tries the absolute name. That's why external lookups from pods generate a burst of NXDOMAIN queries against cluster suffixes (and why a trailing dot, `api.example.com.`, skips the dance).

### Why not

- A) ndots has nothing to do with TTLs or caching.
- C) "Has a dot → absolute" is the ndots:1 default on normal Linux hosts — precisely the intuition Kubernetes overrides.
- D) ndots influences query *order*, never validity.

## kubernetes-L2-02-services-dns-q12

```yaml
id: kubernetes-L2-02-services-dns-q12
format: order-steps
difficulty: 3
tags: [dns, resolution-flow, kube-proxy]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

An app pod in namespace `test` opens `http://web`. Order what happens until the TCP connection reaches a backend pod.

### Steps

- A) The container's resolver applies the first search suffix, forming `web.test.svc.cluster.local`
- B) The query is sent to the cluster DNS ClusterIP from resolv.conf
- C) CoreDNS answers with the `web` Service's ClusterIP
- D) The app connects to the ClusterIP; kube-proxy-programmed rules DNAT the connection
- E) The connection lands on one ready endpoint pod of the Service

### Answer

A, B, C, D, E

### Why

Discovery and routing are two separate systems doing a relay: search-suffix expansion → CoreDNS answers with the virtual IP → kube-proxy's dataplane rewrites the virtual IP to a concrete pod endpoint. Knowing which half failed (no answer vs. answer-but-no-connection) is the first fork in every Service debugging session.
