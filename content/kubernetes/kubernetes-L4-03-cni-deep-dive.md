---
lesson: kubernetes-L4-03-cni-deep-dive
title: CNI deep dive
skill: kubernetes
track: networking
level: L4
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# CNI deep dive

## kubernetes-L4-03-cni-deep-dive-q01

```yaml
id: kubernetes-L4-03-cni-deep-dive-q01
format: mcq
difficulty: 4
tags: [network-model, no-nat, fundamentals]
source: https://kubernetes.io/docs/concepts/services-networking/
last-verified: 2026-09-26
status: verified
```

### Stem

What does the Kubernetes network model require of any conformant pod network?

### Options

- A) Pods can reach other pods only through Service virtual IPs, with kube-proxy providing the sole supported cross-node path
- B) Cross-node pod traffic must traverse a central gateway pod that owns the cluster CIDR and routes between per-node subnets
- C) Every pod gets its own IP, and every pod can reach every other pod's IP directly across nodes without NAT
- D) Pods share their node's IP address and are distinguished by per-pod port ranges the kubelet allocates at sandbox creation

### Answer

C

### Why

The model's core contract — pod-per-IP, flat NAT-less pod-to-pod connectivity, and node-to-pod reachability — is what CNI plugins exist to implement, by whatever mechanism (routing, overlay, eBPF). It's why applications can treat pod IPs like ordinary host addresses, and why "the source IP a pod sees is the real pod IP" holds within the cluster.

### Why not

- A) Services are a discovery/load-balancing layer on top; direct pod-to-pod is guaranteed underneath.
- B) No central chokepoint exists in the model; plugins build distributed dataplanes.
- D) Port-mapping-per-container was the Docker-links world Kubernetes explicitly rejected.

## kubernetes-L4-03-cni-deep-dive-q02

```yaml
id: kubernetes-L4-03-cni-deep-dive-q02
format: mcq
difficulty: 4
tags: [cni-invocation, kubelet, runtime]
source: https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/
last-verified: 2026-09-26
status: verified
```

### Stem

When is a CNI plugin binary actually executed, and by what?

### Options

- A) The API server executes it during pod admission, so the pod's IP is reserved and validated before the object is persisted to etcd
- B) The container runtime invokes it (ADD/DEL commands) during pod sandbox creation and teardown, per the config in /etc/cni/net.d
- C) kube-proxy invokes it on every EndpointSlice change, rewiring pod interfaces as Service endpoints appear and disappear
- D) The kubelet keeps it running as a long-lived daemon started at node boot, which polls the pod list and wires any new sandboxes it discovers

### Answer

B

### Why

CNI is an *exec* protocol, not a daemon protocol: when the runtime (containerd/CRI-O) sets up a pod sandbox, it reads the highest-priority config file in `/etc/cni/net.d`, executes the named plugin binaries from `/opt/cni/bin` with `ADD`, environment variables, and JSON on stdin; the plugin wires veth/routes/IPAM and returns the IP in JSON. `DEL` mirrors it at teardown. (Plugins like Calico or Cilium *also* run daemons — but those program state; the CNI binary call is the per-pod hook.)

### Why not

- A) Admission is API-side policy; pod networking happens on the node at sandbox time.
- C) kube-proxy is Services-only; it neither knows nor calls CNI.
- D) The kubelet delegates networking to the runtime via CRI; and CNI plugins are invoked per-operation, not long-running pollers.

## kubernetes-L4-03-cni-deep-dive-q03

```yaml
id: kubernetes-L4-03-cni-deep-dive-q03
format: predict-output
difficulty: 4
tags: [cni-missing, node-notready, bootstrap]
source: https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/
last-verified: 2026-09-26
status: verified
```

### Stem

A fresh kubeadm control-plane node has no CNI plugin installed yet. What does the node's Ready condition report as the reason?

### Code

```bash
kubectl describe node cp-1 | grep -A1 'Ready.*False'
```

### Answer

`Ready False ... KubeletNotReady container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady message:Network plugin returns error: cni plugin not initialized`

(Wording varies slightly by runtime; the key tokens are `NetworkReady=false` / `NetworkPluginNotReady` / `cni plugin not initialized`.)

### Why

The kubelet gates node readiness on the runtime reporting a functional pod network. Until a CNI config lands in /etc/cni/net.d, the node stays NotReady and regular pods won't schedule there — while hostNetwork pods (like the CNI DaemonSet you're about to install, and kube-proxy) run fine, which is the chicken-and-egg escape hatch every cluster bootstrap relies on.

## kubernetes-L4-03-cni-deep-dive-q04

```yaml
id: kubernetes-L4-03-cni-deep-dive-q04
format: mcq
difficulty: 4
tags: [overlay, vxlan, routed-networks]
source: https://kubernetes.io/docs/concepts/cluster-administration/networking/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the fundamental tradeoff between an overlay (e.g. VXLAN) and a native-routing CNI dataplane?

### Options

- A) Native routing requires NAT for every pod-to-pod flow — the underlay knows only node addresses, so each packet is masqueraded to the node IP on egress and reverse-translated from conntrack state on the destination node before it is handed to the target pod
- B) Overlays only support IPv6, because VXLAN's 24-bit VNI field is consumed mapping IPv6 prefixes to tunnel endpoints; IPv4 clusters must therefore run native routing with BGP-advertised pod CIDRs
- C) Overlays encapsulate pod traffic so the underlay needs no pod-CIDR knowledge (works anywhere), costing encap overhead and harder packet debugging; native routing avoids both but needs an underlay that routes pod CIDRs (BGP, cloud route tables)
- D) Overlays are faster because encapsulation bypasses kernel route lookups, but VXLAN's flood-and-learn scope limits them to one rack's L2 segment; native routing spans racks at lower throughput

### Answer

C

### Why

VXLAN wraps pod packets in UDP between node IPs — the network sees only node-to-node traffic, so it "just works" on networks you don't control; the costs are encap/decap CPU, reduced effective MTU, and tcpdump showing tunnels instead of flows. Native routing (Calico BGP, cloud-integrated modes) makes pod IPs first-class routable — cleaner and faster, but now the underlay must accept those routes (route-table limits, BGP peering, provider cooperation).

### Why not

- A) Avoiding NAT is the entire point of routing pod CIDRs natively.
- B) Address family is orthogonal to encapsulation choice.
- D) Encapsulation adds overhead rather than speed, and spans any L3 network — the inverse on both counts.

## kubernetes-L4-03-cni-deep-dive-q05

```yaml
id: kubernetes-L4-03-cni-deep-dive-q05
format: cloze-config
difficulty: 4
tags: [cni-config, conflist, plugins]
source: https://www.cni.dev/docs/spec/
last-verified: 2026-09-26
status: verified
```

### Stem

This CNI network config chains two plugins: the main interface plugin and one that enables port mappings for hostPort support. Complete the top-level key that holds the chain.

### Config

```json
{
  "cniVersion": "1.0.0",
  "name": "k8s-pod-network",
  "____": [
    { "type": "calico", "ipam": { "type": "calico-ipam" } },
    { "type": "portmap", "capabilities": { "portMappings": true } }
  ]
}
```

### Answer

`plugins`

### Why

A `.conflist` file's `plugins` array defines a chain executed in order for ADD (reverse for DEL): the first plugin creates the interface and allocates the IP; later ones (portmap, bandwidth, tuning) mutate the result. Chaining is why features like hostPort work uniformly across main plugins — and why a missing `portmap` entry manifests as "hostPort silently does nothing".

## kubernetes-L4-03-cni-deep-dive-q06

```yaml
id: kubernetes-L4-03-cni-deep-dive-q06
format: mcq
difficulty: 4
tags: [network-policy, enforcement, cni-responsibility]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

A team applies NetworkPolicies on a cluster whose CNI plugin doesn't implement policy enforcement. What happens?

### Options

- A) kube-proxy falls back to enforcing them with iptables
- B) Pods selected by the policies lose all connectivity
- C) The API server rejects the policies with "no enforcement backend"
- D) The policies are stored and appear valid in kubectl, but nothing enforces them — all traffic keeps flowing

### Answer

D

### Why

NetworkPolicy is an API contract whose dataplane is delegated entirely to the network plugin: the docs warn: "Creating a NetworkPolicy resource without a controller that implements it will have no effect." Nothing in the core reports non-enforcement — a compliance-critical cluster can be silently wide open. Testing an actual denied connection, not `kubectl get networkpolicy`, is the only proof of enforcement.

### Why not

- A) kube-proxy programs Service virtual IPs; policy enforcement is out of its scope entirely.
- B) Fail-closed would at least be noticeable; the actual failure mode is the dangerous fail-open.
- C) The API server validates schema, not dataplane capability — it has no idea who enforces.

## kubernetes-L4-03-cni-deep-dive-q07

```yaml
id: kubernetes-L4-03-cni-deep-dive-q07
format: debug-snippet
difficulty: 5
tags: [mtu, vxlan, packet-loss]
source: https://kubernetes.io/docs/concepts/cluster-administration/networking/
last-verified: 2026-09-26
status: verified
```

### Stem

After migrating to a VXLAN-based CNI, small requests work but large POST bodies and TLS handshakes to certain external hosts hang. Node MTU is 1500; the pod interface shows this. What is the mechanism?

### Code

```bash
$ kubectl exec app -- ip link show eth0 | grep mtu
2: eth0@if14: <BROADCAST,MULTICAST,UP> mtu 1500 ...
# expected for this CNI: pod MTU = node MTU - 50 (VXLAN header)
```

### Options

- A) The pod's route table lost its default route in the migration, so only destinations covered by the remaining connected routes stay reachable from eth0
- B) The pod MTU wasn't reduced for VXLAN overhead — full-size packets exceed the underlay after encapsulation and get dropped, a PMTU black-hole where only large packets die
- C) conntrack is full on that node — large transfers create more tracked entries per flow, so new connections carrying big payloads drop at the table ceiling
- D) VXLAN cannot carry TLS traffic without an eBPF assist — handshake records exceed what the tunnel can forward until the CNI's eBPF datapath is enabled to reassemble them in-kernel

### Answer

B

### Why

VXLAN adds ~50 bytes; a 1500-byte pod packet becomes ~1550 on the wire, exceeding the 1500 underlay MTU. Encapsulated packets that can't fragment get silently dropped, and if ICMP "fragmentation needed" is filtered anywhere, PMTU discovery never converges — hence the signature "small packets fine, big packets hang". Fix: set the CNI's MTU so pod MTU = underlay MTU − encap overhead (most CNIs auto-detect; migrations and jumbo-frame mixes are where it goes wrong).

### Why not

- A) No default route would kill *all* traffic, including the small requests that work.
- C) conntrack exhaustion drops by connection *count*, not packet size, and logs `nf_conntrack: table full`.
- D) VXLAN is payload-agnostic; TLS shows up in symptoms only because handshake certificates produce the first large packets.

## kubernetes-L4-03-cni-deep-dive-q08

```yaml
id: kubernetes-L4-03-cni-deep-dive-q08
format: fill-blank
difficulty: 3
tags: [cni-paths, configuration, node-layout]
source: https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the standard directory where the container runtime looks for CNI network configuration files on each node.

### Code

```bash
ls ____
10-calico.conflist  calico-kubeconfig
```

### Answer

`/etc/cni/net.d`

Accepted variants: with trailing slash.

### Why

Two paths define node-level CNI: `/etc/cni/net.d` for config (lexicographically first file wins — which is why plugins prefix names with numbers, and why stale configs from a *previous* CNI lingering here cause bizarre mixed-plugin behavior after migrations) and `/opt/cni/bin` for the plugin executables the config references.

## kubernetes-L4-03-cni-deep-dive-q09

```yaml
id: kubernetes-L4-03-cni-deep-dive-q09
format: what-breaks
difficulty: 4
tags: [ipam, pod-cidr, exhaustion]
source: https://kubernetes.io/docs/concepts/cluster-administration/networking/
last-verified: 2026-09-26
status: verified
```

### Stem

A cluster allocates each node a /24 pod CIDR (host-local IPAM). One node runs a workload that churns pods rapidly, and eventually new pods on that node fail with sandbox-creation errors while other nodes stay healthy. What broke?

### Scenario

Errors mention "failed to allocate for range" in the kubelet log; the node also carries a maxPods setting of 250.

### Options

- A) The node's pod-CIDR ran out of assignable IPs — churned pods' IPs weren't reclaimed fast enough (or leaked), and per-node IPAM can't borrow from other nodes' ranges
- B) The kubelet's disk-pressure image GC reclaimed /opt/cni/bin alongside unused image layers, leaving the runtime unable to exec the plugin binary when new sandboxes need wiring
- C) The cluster-wide Service CIDR is exhausted, and sandbox creation fails because every new pod also needs a ClusterIP allocation from that shared range
- D) kube-proxy hit its per-node port-allocation ceiling, and sandbox creation fails because each pod requires a reserved host port from kube-proxy's pool

### Answer

A

### Why

Per-node IPAM is a hard local budget: a /24 offers ~254 addresses (before reserved ones) against maxPods 250 — near-zero headroom, so leaked allocations from failed CNI DELs during churn tip it over. The node-locality of the symptom is the tell (other nodes' ranges are untouchable by design). Remedies: fix the leak (restart the node's CNI components, clean stale IP reservations), lower maxPods below capacity with margin, or size node CIDRs larger via the cluster's `--node-cidr-mask-size`.

### Why not

- B) Image GC removes container images, never /opt/cni binaries.
- C) Service CIDR exhaustion breaks *Service creation* cluster-wide, not sandbox creation on one node.
- D) kube-proxy has no per-pod port budget involved in pod startup.

## kubernetes-L4-03-cni-deep-dive-q10

```yaml
id: kubernetes-L4-03-cni-deep-dive-q10
format: command-recall
difficulty: 4
tags: [veth, pod-interfaces, debugging]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

A minimal-image pod has no shell or ip tools. Give the kubectl command that attaches an ephemeral debugging container with networking tools to running pod `app-1`, sharing its network namespace.

### Answer

`kubectl debug -it app-1 --image=nicolaka/netshoot`

Accepted variants: any tools image (busybox, alpine); `--target=<container>` to also share the process namespace; `-n <ns>`.

### Why

Ephemeral containers join the pod's existing namespaces — network always included — so `ip addr`, `ss`, and `tcpdump` inside the debug container observe the *pod's* eth0 and routes without touching the app image. This is the supported replacement for the "our production image has no curl" wall, and the natural place to verify what the CNI actually wired up.

## kubernetes-L4-03-cni-deep-dive-q11

```yaml
id: kubernetes-L4-03-cni-deep-dive-q11
format: mcq
difficulty: 4
tags: [kube-proxy, cni, division-of-labor]
source: https://kubernetes.io/docs/reference/networking/virtual-ips/
last-verified: 2026-09-26
status: verified
```

### Stem

Which networking function belongs to kube-proxy rather than the CNI plugin?

### Options

- A) Translating Service ClusterIPs into DNAT/load-balancing rules toward pod endpoints
- B) Enforcing NetworkPolicy ingress rules
- C) Programming inter-node routes for the pod CIDR
- D) Creating the veth pair and assigning the pod its IP

### Answer

A

### Why

The layering: CNI owns pod *addressing and reachability* (interfaces, IPAM, routes/encap) and — if capable — NetworkPolicy; kube-proxy owns the Service *virtual-IP abstraction*, watching Services/EndpointSlices and programming iptables/IPVS/nftables DNAT so a ClusterIP fans out to real pod IPs. The layers compose: kube-proxy's DNAT picks a pod IP, then the CNI's dataplane delivers to it. (eBPF CNIs like Cilium can absorb the kube-proxy role — the exception that proves the boundary.)

### Why not

- B) Policy enforcement rides the CNI dataplane; kube-proxy ignores NetworkPolicy objects entirely.
- C) Cross-node pod routing is the CNI's reachability mandate.
- D) veth/IPAM is the CNI ADD operation itself.

## kubernetes-L4-03-cni-deep-dive-q12

```yaml
id: kubernetes-L4-03-cni-deep-dive-q12
format: order-steps
difficulty: 4
tags: [pod-networking-flow, sandbox, lifecycle]
source: https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/
last-verified: 2026-09-26
status: verified
```

### Stem

Order how a scheduled pod acquires networking, from kubelet pickup to a reachable pod IP.

### Steps

- A) The kubelet instructs the container runtime (via CRI) to create the pod sandbox
- B) The runtime creates the sandbox's network namespace
- C) The runtime reads /etc/cni/net.d and executes the CNI plugin chain with ADD
- D) The plugin creates the veth pair, gets an IP from IPAM, sets routes, and returns the result JSON
- E) The kubelet reports the IP in pod status, and app containers start inside the now-networked sandbox

### Answer

A, B, C, D, E

### Why

Networking is a *sandbox* concern: the namespace exists before any plugin runs, the CNI chain populates it, and only then do application containers start — which is why they can always assume a working eth0 at entrypoint time. Failures at step C/D surface as pods stuck in `ContainerCreating` with `FailedCreatePodSandBox` events quoting the CNI plugin's error verbatim — the event to read before blaming the app.
