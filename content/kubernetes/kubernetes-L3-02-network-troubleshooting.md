---
lesson: kubernetes-L3-02-network-troubleshooting
title: Network troubleshooting
skill: kubernetes
track: troubleshooting
level: L3
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Network troubleshooting

## kubernetes-L3-02-network-troubleshooting-q01

```yaml
id: kubernetes-L3-02-network-troubleshooting-q01
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: order-steps
difficulty: 3
tags: [service-debugging, methodology]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/
last-verified: 2026-09-26
status: verified
```

### Stem

A Service `web` is unreachable from other pods. Order the debugging steps from
the official service-debugging flow (narrowing from "does it exist" to "is the
dataplane broken").

### Steps

- A) Check kube-proxy on the node: is it running, and are its rules programmed?
- B) Confirm the Service object exists (`kubectl get svc web`)
- C) Check the Service has EndpointSlices with ready pod IPs
- D) From a test pod, resolve the Service name via DNS and try the ClusterIP directly
- E) Curl a backend pod IP:port directly to prove the pods themselves serve

### Answer

B, D, C, E, A

### Why

The flow eliminates layers in order of likelihood and cost: existence first,
then name/VIP reachability, then whether
the endpoint controller actually selected pods, then whether the pods serve at
all, and only last the node dataplane (kube-proxy) — the rarest failure and
the most expensive to inspect.

## kubernetes-L3-02-network-troubleshooting-q02

```yaml
id: kubernetes-L3-02-network-troubleshooting-q02
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: debug-snippet
difficulty: 3
tags: [selectors, endpointslices]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/
last-verified: 2026-09-26
status: verified
```

### Stem

Requests to this Service time out. Diagnose from the evidence.

### Code

```yaml
apiVersion: v1
kind: Service
metadata:
  name: web
spec:
  selector:
    app: web
  ports:
  - port: 80
    targetPort: 8080
```

```console
$ kubectl get pods -l app=web-frontend
NAME                  READY   STATUS    RESTARTS
web-6f5c9d7b4-x2lqp   1/1     Running   0
$ kubectl get endpointslices -l kubernetes.io/service-name=web
NAME        ADDRESSTYPE   PORTS     ENDPOINTS   AGE
web-abc12   IPv4          <unset>   <unset>     2h
```

### Options

- A) The Service selector `app: web` matches no pods — the pods are labelled `app: web-frontend`
- B) `targetPort: 8080` doesn't match the port the containers actually listen on, so every forward lands on a closed socket
- C) The pods are failing their readiness probes, so the controller withholds their IPs from the slice
- D) The EndpointSlice controller inside kube-controller-manager has stopped reconciling

### Answer

A

### Why

The EndpointSlice exists but has no endpoints, and the running pod carries
`app: web-frontend` while the Service selects `app: web`. Label selectors are
exact-match on key/value; the endpoint controller found zero matching pods, so
the VIP has nothing to forward to and connections time out.

### Why not

- B) A wrong targetPort gives you endpoints that refuse connections — the
  slice would still list pod IPs.
- C) Unready pods would appear as not-ready endpoints in the slice; here there
  are no matched endpoints at all.
- D) A dead EndpointSlice controller wouldn't have produced the (empty) slice
  and would break every Service in the cluster, not one.

## kubernetes-L3-02-network-troubleshooting-q03

```yaml
id: kubernetes-L3-02-network-troubleshooting-q03
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: command-recall
difficulty: 3
tags: [endpointslices, kubectl]
source: https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/
last-verified: 2026-09-26
status: verified
```

### Stem

List the EndpointSlices that back the Service `web` in the current namespace
(EndpointSlices are linked to their Service by a label, not a name match).

### Answer

`kubectl get endpointslices -l kubernetes.io/service-name=web`

Accepted variants: `endpointslice` singular; adding `-n <namespace>` or
`-o wide`.

### Why

EndpointSlice objects get generated names (`web-abc12`), so you cannot fetch
them by the Service name directly. The controller labels every slice with
`kubernetes.io/service-name=<service>`; selecting on that label is the
reliable way to find all slices for one Service.

## kubernetes-L3-02-network-troubleshooting-q04

```yaml
id: kubernetes-L3-02-network-troubleshooting-q04
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: mcq
difficulty: 3
tags: [readiness-probes, endpoints]
source: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
last-verified: 2026-09-26
status: verified
```

### Stem

A Deployment's pods are `Running` but every one fails its readiness probe.
What does the matching Service do with them?

### Options

- A) Deletes and reschedules them onto other nodes
- B) Routes to them anyway, since Running pods are valid backends
- C) Excludes them from service traffic — the endpoints are marked not-ready
- D) Restarts them after three consecutive probe failures

### Answer

C

### Why

Readiness gates service membership: an unready pod's endpoint is marked
not-ready in its EndpointSlice and load balancing skips it. That is the whole
point of readiness (vs. liveness) — take an instance out of rotation without
killing it, e.g. during warm-up or overload.

### Why not

- A) No probe outcome moves a pod between nodes; rescheduling only happens via
  deletion by other mechanisms.
- B) Running is a pod phase, not a traffic signal; only readiness controls
  rotation.
- D) Restarting on failure is the *liveness* probe's contract — the classic
  probe-type confusion.

## kubernetes-L3-02-network-troubleshooting-q05

```yaml
id: kubernetes-L3-02-network-troubleshooting-q05
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: fill-blank
difficulty: 3
tags: [dns, service-discovery]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod in namespace `default` calls Service `web` in namespace `shop` by its
fully qualified DNS name (cluster domain `cluster.local`). Fill in the URL's
host.

### Code

```console
$ curl http://____:8080/healthz
```

### Answer

`web.shop.svc.cluster.local`

Accepted variants: trailing dot (`web.shop.svc.cluster.local.`).

### Why

Service A/AAAA records follow `<service>.<namespace>.svc.<cluster-domain>`.
Cross-namespace calls need at least `web.shop`; the fully qualified form adds
`svc.cluster.local` and skips the resolver's search-path expansion entirely,
which also avoids ndots-related lookup storms.

## kubernetes-L3-02-network-troubleshooting-q06

```yaml
id: kubernetes-L3-02-network-troubleshooting-q06
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: mcq
difficulty: 3
tags: [coredns, dns-debugging]
source: https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/
last-verified: 2026-09-26
status: verified
```

### Stem

You want the logs of the cluster's CoreDNS pods in `kube-system`. Which label
selector finds them?

### Options

- A) `-l kubernetes.io/name=CoreDNS`
- B) `-l k8s-app=coredns`
- C) `-l app=coredns`
- D) `-l k8s-app=kube-dns`

### Answer

D

### Why

CoreDNS keeps the label `k8s-app=kube-dns` (and its Service is named
`kube-dns`) for backward compatibility with the original kube-dns — workloads
that pinned the old label/Service keep resolving across the migration. So the
canonical log command is
`kubectl logs -n kube-system -l k8s-app=kube-dns`.

### Why not

- A) Invented from label conventions elsewhere (`app.kubernetes.io/name`);
  not what the addon manifests set as the selector.
- B) Mixes the real label key with the new value; the value stayed `kube-dns`.
- C) The natural guess from the deployment's name, but the compat label was
  deliberately kept instead.

## kubernetes-L3-02-network-troubleshooting-q07

```yaml
id: kubernetes-L3-02-network-troubleshooting-q07
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: cloze-config
difficulty: 4
tags: [coredns, corefile, upstream-dns]
source: https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/
last-verified: 2026-09-26
status: verified
```

### Stem

In the default Corefile, this plugin line makes CoreDNS resolve names outside
the cluster domain by delegating to the node's own resolver configuration.
Fill in the blank.

### Config

```
.:53 {
    errors
    health
    kubernetes cluster.local in-addr.arpa ip6.arpa {
       pods insecure
       ttl 30
    }
    forward . ____
    cache 30
    loop
    reload
}
```

### Answer

`/etc/resolv.conf`

### Why

`forward . /etc/resolv.conf` sends every query the `kubernetes` plugin didn't
answer (i.e., non-cluster names) to the upstream nameservers listed in the
CoreDNS pod's resolv.conf — the node's resolvers. When external names fail but
`*.cluster.local` works, this forward target and the node's resolv.conf are
the first suspects.

## kubernetes-L3-02-network-troubleshooting-q08

```yaml
id: kubernetes-L3-02-network-troubleshooting-q08
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: mcq
difficulty: 3
tags: [kube-proxy, proxy-modes]
source: https://kubernetes.io/docs/reference/networking/virtual-ips/
last-verified: 2026-09-26
status: verified
```

### Stem

On a Linux node where kube-proxy is started without an explicit `--proxy-mode`
(and no mode in its config file), which dataplane does it program?

### Options

- A) userspace
- B) iptables
- C) nftables
- D) ipvs

### Answer

B

### Why

`iptables` is the current default proxy mode on Linux; `ipvs` and `nftables`
must be opted into. The docs flag that a future release will flip the default
to `nftables`, which is why production configs should pin the mode explicitly
rather than ride the default through upgrades.

### Why not

- A) The userspace proxier was removed; it survives only in old tutorials.
- C) nftables is GA (since v1.33) and the announced *future* default, but
  today it must be selected explicitly.
- D) ipvs is opt-in, needs IPVS kernel modules, and is deprecated since v1.35;
  often assumed default because of its performance reputation.

## kubernetes-L3-02-network-troubleshooting-q09

```yaml
id: kubernetes-L3-02-network-troubleshooting-q09
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: what-breaks
difficulty: 4
tags: [coredns, dns-outage, blast-radius]
source: https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/
last-verified: 2026-09-26
status: verified
```

### Scenario

All CoreDNS replicas in a cluster go into CrashLoopBackOff. Applications are
mid-flight: some hold open connections, some make new requests.

### Stem

What breaks?

### Options

- A) Only cross-namespace traffic fails — same-namespace names are resolved locally from the pod's hosts file, skipping DNS
- B) All pod-to-pod traffic stops, including established connections, since every packet's route depends on a fresh lookup
- C) New connections that resolve Service names fail; established connections and direct-IP traffic keep working
- D) kube-proxy withdraws its Service rules when its DNS health check fails, restoring them once CoreDNS recovers

### Answer

C

### Why

DNS sits only at connection setup: name → ClusterIP. Established TCP flows
never re-resolve, and anything dialing an IP (ClusterIP, pod IP, external IP)
bypasses CoreDNS entirely — kube-proxy's dataplane rules are static config
pushed from the API server, not DNS-dependent. The observable failure is
timeouts/NXDOMAIN on *new* lookups, which is why DNS outages look like
"intermittent" app errors.

### Why not

- A) Same-namespace short names still require a DNS query (resolved via the
  search path) — they are not resolved locally.
- B) Confuses the name-resolution plane with the packet-forwarding plane; CNI
  routing doesn't involve DNS.
- D) kube-proxy programs rules from watching Services/EndpointSlices over the
  API; it neither uses nor reacts to DNS.

## kubernetes-L3-02-network-troubleshooting-q10

```yaml
id: kubernetes-L3-02-network-troubleshooting-q10
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: debug-snippet
difficulty: 4
tags: [targetport, service-ports]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/
last-verified: 2026-09-26
status: verified
```

### Stem

Connections to the Service are refused, but the pods serve fine when addressed
directly. Diagnose.

### Code

```console
$ kubectl exec test -- curl -s -o /dev/null -w '%{http_code}' 10.107.4.21:80
000  (connection refused)
$ kubectl exec test -- curl -s -o /dev/null -w '%{http_code}' 10.244.1.17:8080
200
$ kubectl get svc web -o jsonpath='{.spec.ports[0]}'
{"port":80,"protocol":"TCP","targetPort":9090}
```

### Options

- A) Port 80 needs to match the container port, and it doesn't
- B) `targetPort: 9090` is wrong — the containers listen on 8080
- C) The pod IP 10.244.1.17 is stale in the EndpointSlice
- D) kube-proxy on the client's node has stale iptables rules

### Answer

B

### Why

The VIP path is `ClusterIP:port → podIP:targetPort`. The pod demonstrably
serves on 8080, but the Service forwards to 9090, where nothing listens —
hence connection refused *through* the Service and 200 direct. Fix the
`targetPort` (or name the container port and reference it by name so the two
can't drift).

### Why not

- A) `port` is the Service's own listening port and is independent of the
  container port; the 80→8080 mapping is exactly what targetPort is for.
- C) A stale endpoint IP would fail the direct pod-IP curl too (or route to a
  dead IP with a timeout, not refused on a live one).
- D) Stale rules produce timeouts/wrong backends; here the forward works but
  lands on a closed port — consistent, not stale.

## kubernetes-L3-02-network-troubleshooting-q11

```yaml
id: kubernetes-L3-02-network-troubleshooting-q11
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: mcq
difficulty: 4
tags: [hairpin, kube-proxy, iptables]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod calls its own Service VIP and the connection hangs — but only when the
VIP load-balances back to that same pod. Other pods reach the Service fine.
What class of problem is this?

### Options

- A) Hairpin traffic is not enabled — the node can't route a pod back to itself via the VIP
- B) The pod's failing readiness probe removed it from the Service's endpoints, leaving no backend for its own calls
- C) SNAT from the masquerade rule is applied twice on the return path, corrupting the packet checksums
- D) The conntrack table on that node is exhausted, so new flow entries are silently dropped

### Answer

A

### Why

When a pod's request to a VIP is DNAT'ed back to the pod itself, the packet
must "hairpin" through the bridge/veth. If the kubelet's hairpin mode isn't
effectively `hairpin-veth` or `promiscuous-bridge` (or the CNI doesn't handle
it), the bridge drops the self-directed packet and the connection hangs —
uniquely for the self-routing case, which is the diagnostic tell.

### Why not

- B) An unready pod would be skipped for *all* callers, not just itself.
- C) Double-SNAT isn't the failure shape here; masquerade on the hairpin path
  is actually part of the *fix*.
- D) conntrack exhaustion drops new connections indiscriminately, not only
  self-via-VIP ones.

## kubernetes-L3-02-network-troubleshooting-q12

```yaml
id: kubernetes-L3-02-network-troubleshooting-q12
skill: kubernetes
level: L3
lesson: kubernetes-L3-02-network-troubleshooting
format: fill-blank
difficulty: 3
tags: [dns, resolv-conf, search-path]
source: https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/
last-verified: 2026-09-26
status: verified
```

### Stem

Inside a pod running in namespace `prod` (cluster domain `cluster.local`),
`/etc/resolv.conf` carries a namespace-scoped search domain first. Fill in the
blank.

### Code

```console
$ kubectl exec -ti dnsutils -n prod -- cat /etc/resolv.conf
search ____.svc.cluster.local svc.cluster.local cluster.local
nameserver 10.96.0.10
options ndots:5
```

### Answer

`prod`

### Why

The kubelet renders each pod's search path from its own namespace:
`<namespace>.svc.<cluster-domain>` comes first, which is why the bare name
`web` resolves to `web.prod.svc.cluster.local` for this pod. Debugging
cross-namespace "name not found" errors usually starts by reading this line.
