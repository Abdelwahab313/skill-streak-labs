---
lesson: kubernetes-BR-03-outage-what-breaks
title: "Outage scenarios: what breaks"
skill: kubernetes
track: troubleshooting
level: BR
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 10
updated: 2026-09-26
---

# Outage scenarios: what breaks

Bar-raiser lesson: each question predicts precise blast radius of a component
failure — what dies, what survives, and on what clock.

## kubernetes-BR-03-outage-what-breaks-q01

```yaml
id: kubernetes-BR-03-outage-what-breaks-q01
format: what-breaks
difficulty: 5
tags: [apiserver-down, blast-radius, data-plane]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

The API server becomes completely unreachable for 30 minutes (single control plane). Rank the truth of this claim: "our users won't notice, because the data plane is independent."

### Scenario

Steady-state web workloads behind Services and Ingress; HPA enabled; one deploy per hour typical; pods occasionally crash and restart.

### Options

- A) Mostly true with sharp edges: running pods, Service routing, DNS, and local container restarts continue — but *no rescheduling* if a node dies, no deploys, no HPA, no new pods at all; risk compounds with each failure that would normally self-heal
- B) False — pods are terminated when their kubelet can't renew its lease: once the lease TTL lapses the kubelet must treat itself as partitioned from the cluster, so it stops the containers it manages and waits for the apiserver to return before restarting anything
- C) False — Services stop routing within seconds because kube-proxy needs the apiserver to resolve endpoints for each new connection, so once its watch drops, every fresh connection to a ClusterIP fails even though established flows survive
- D) Fully true — the data plane has zero control-plane dependencies by design: kubelets, the CNI, and kube-proxy all run from durable on-disk state, so restarts, rescheduling, and even HPA scaling continue normally for the entire 30 minutes

### Answer

A

### Why

The data plane runs on *distributed cached state*: kube-proxy's programmed rules keep routing, CoreDNS serves from its cache/watches, kubelets restart crashing containers per restartPolicy locally. What's lost is every *change*: scheduling, scaling, endpoint updates for pods that die (a dead backend keeps receiving traffic until endpoints update — connection errors leak through), certificate issuance, new tokens. The honest formulation: a control-plane outage converts a self-healing system into a static one, and the user-visible risk is the *product* of outage duration and data-plane entropy during it.

### Why not

- B) Lease expiry marks nodes NotReady in the (dead) control plane; nothing instructs kubelets to kill pods — that machinery is also down.
- C) kube-proxy programs rules from watches; it consults nothing per-connection.
- D) Endpoint staleness and lost self-healing are real user-facing edges; "zero dependency" oversells it.

### Probe

Same outage, but it starts 10 minutes after a bad deploy went out. What's your rollback story with no API server?

## kubernetes-BR-03-outage-what-breaks-q02

```yaml
id: kubernetes-BR-03-outage-what-breaks-q02
format: what-breaks
difficulty: 5
tags: [node-failure, eviction-timeline, failover]
source: https://kubernetes.io/docs/concepts/architecture/nodes/#node-status
last-verified: 2026-09-26
status: verified
```

### Scenario

A worker node's hardware dies at T+0.

### Stem

For a standard Deployment pod on it (default tolerations), what is the approximate timeline until a replacement pod is *running* elsewhere?

### Options

- A) ~50s total — NotReady triggers immediate rescheduling
- B) Never automatically — dead-node pods require manual deletion
- C) ~50s: node marked NotReady (lease/heartbeat grace) → NoExecute taint applied → ~5min: default toleration expires, pods marked for deletion → controller creates replacements → plus image pull and startup time; total ≈ 5–6+ minutes by default
- D) Instant — kube-proxy detects the dead node and reschedules within seconds

### Answer

C

### Why

Three stacked timers: kubelet heartbeat/lease staleness until the node controller flips NotReady (`--node-monitor-grace-period`: 50s by default on current releases, 40s on older ones), then the `not-ready`/`unreachable` NoExecute taints meet the default `tolerationSeconds: 300` stamped on every pod, and only then does deletion + controller replacement begin (with the pods on the lost node stuck `Terminating` — the kubelet that would confirm death is gone). The design errs toward not killing pods over transient partitions. Teams needing faster failover tune pod tolerationSeconds down — accepting more churn during network blips; that tradeoff is the point.

### Why not

- A) NotReady alone evicts nothing; the 300s toleration window is the dominant term everyone forgets.
- B) Manual force-deletion is needed only for *StatefulSet* pods wanting faster-than-timeline recovery (identity safety); Deployments proceed automatically.
- D) kube-proxy routes traffic; it plays no role in pod lifecycle.

### Probe

Why does a StatefulSet's replacement pod additionally wait where a Deployment's doesn't, and when is force-deleting it safe?

## kubernetes-BR-03-outage-what-breaks-q03

```yaml
id: kubernetes-BR-03-outage-what-breaks-q03
format: what-breaks
difficulty: 5
tags: [coredns-down, dns-outage, degradation-shape]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

All CoreDNS replicas go down at once. What is the *shape* of the resulting application degradation?

### Scenario

Typical microservices calling each other by Service name; some clients cache DNS, some resolve per-request; established connections use pooling.

### Options

- A) Only external (out-of-cluster) lookups fail; cluster-internal names are static: Service records are compiled into each node's resolv.conf and static hosts entries at pod-sandbox creation, so in-cluster names keep resolving from node-local files while upstream forwarding goes dark
- B) A spreading brownout, not a cliff: established connections and cached names keep working until TTL expiry, but every fresh resolution fails — new pods, scaled-out clients, and pool refreshes progressively turn a healthy-looking cluster into cascading timeouts
- C) Instant total outage — every inter-service call re-resolves its Service name per request, so all east-west traffic stops the moment the last CoreDNS replica exits; the clean cliff is what makes this failure easy to spot on dashboards
- D) No impact — kube-proxy resolves Service names in the kernel: its rules match the DNS query name and answer with the ClusterIP directly, so CoreDNS only ever serves external domains and its loss touches nothing in-cluster

### Answer

B

### Why

DNS sits *before* connections, not inside them: existing sockets never re-resolve, so traffic keeps flowing exactly until something needs a fresh lookup — which is why DNS outages present as weird, staggered, "some things work" incidents rather than clean failures, and why the retry amplification (apps hammering a dead resolver, ndots multiplying attempts) often *worsens* recovery. This shape is also the argument for treating CoreDNS as tier-0: multiple replicas spread across nodes/zones, resource headroom, PDB, and NodeLocal DNSCache to absorb exactly this failure.

### Why not

- A) Cluster-internal records live in CoreDNS's memory, not in any static store; internal and external lookups die together.
- C) The cliff model misses connection pooling and caching — the diagnostic signature would mislead an on-call following it.
- D) kube-proxy translates *IPs*, never names; name resolution is entirely CoreDNS's.

### Probe

Your monitoring shows CoreDNS "up" (pods Running) during such an incident. Name two ways it can be up-but-failing, and the probe that catches each.

## kubernetes-BR-03-outage-what-breaks-q04

```yaml
id: kubernetes-BR-03-outage-what-breaks-q04
format: what-breaks
difficulty: 5
tags: [kubelet-down, node-agent, silent-degradation]
source: https://kubernetes.io/docs/concepts/architecture/nodes/
last-verified: 2026-09-26
status: verified
```

### Scenario

The kubelet process dies on one node, but the container runtime and all containers keep running.

### Stem

What breaks on that node, and what's deceptive about it?

### Options

- A) Containers keep serving (the runtime is independent) but the node loses its agent: no probes run (a deadlocked container stays that way), no new pods start, no mounts happen; after the grace period NotReady and the eviction timeline begin — while users initially notice nothing
- B) All containers on the node stop immediately — the kubelet is their parent process: containerd's shims run as its children, so when the kubelet dies the kernel reparents the tree and cgroup cleanup SIGKILLs every container, which is why kubelet restarts are scheduled like node reboots
- C) The node reboots automatically to recover its agent: the kubelet's systemd unit registers a hardware watchdog, and a missed heartbeat escalates from service restart to full reboot within two minutes, so the incident clears before any eviction timer fires
- D) Nothing at all breaks as long as containers stay healthy: probes, readiness, and volume mounts are executed by containerd once the kubelet has handed over pod specs, so the agent matters only at pod creation and its death is cosmetic until the next deploy lands

### Answer

A

### Why

The kubelet is manager, not parent: containerd keeps containers alive without it. What silently stops is the *supervision layer* — liveness restarts, readiness reporting (stale Ready=true persists in the last-written status), volume operations, pod admission. The deception window is between kubelet death and NotReady (~50s, the node-monitor grace period), then the same 300s taint clock from node failure — but with containers actually healthy, evicting them is arguably the *wrong* outcome, which is why kubelet health deserves its own node-level alerting rather than riding on pod symptoms.

### Why not

- B) Container lifecycles are owned by the runtime; kubelet restarts don't touch running containers (that independence is what makes kubelet upgrades non-disruptive).
- C) No self-reboot exists; systemd may restart the *kubelet* if configured — the actual mitigation worth checking.
- D) "Healthy containers" is a point-in-time claim; the first crash or deadlock after kubelet death goes unrepaired.

### Probe

During the NotReady window, the scheduler still won't place new pods on this node — but what happens to the pods evicted from it if the *cluster* is near capacity?

## kubernetes-BR-03-outage-what-breaks-q05

```yaml
id: kubernetes-BR-03-outage-what-breaks-q05
format: mcq
difficulty: 5
tags: [zone-failure, topology, capacity-planning]
source: https://kubernetes.io/docs/setup/best-practices/multiple-zones/
last-verified: 2026-09-26
status: verified
```

### Stem

A three-zone cluster loses one zone. Workloads use zone-spread constraints; total cluster utilization was 75% of requests before the failure. What determines whether this is a non-event or an outage?

### Options

- A) Surviving-capacity math: losing a third of nodes puts prior demand at ~112% of what remains — without headroom or fast autoscaling, displaced pods go Pending and priority/preemption decides *who* stays up; spread ensured survival, capacity decides recovery
- B) Nothing — zone spread guarantees full recovery by definition: the constraints keep every Deployment's replicas balanced across surviving zones, and the same constraint machinery rebalances the displaced pods automatically, so recovery follows from the spread math itself
- C) Whether etcd was in the failed zone: losing the leader forces a raft re-election during which nothing can be rescheduled anywhere, so control-plane placement — not workload capacity — separates the blip from the outage
- D) The CNI plugin's tunneling mode is the deciding factor: with VXLAN encapsulation the surviving zones must re-form overlay tunnels before rescheduled pods regain connectivity, and that re-convergence time — not raw capacity — decides recovery

### Answer

A

### Why

Spread constraints solve *placement* (no zone holds all replicas → the failure doesn't zero any service); they do nothing about *reabsorption* — the displaced third of workloads needs somewhere to land, and 75% pre-failure utilization means the survivors can't hold it all. What separates brownout from outage is prepared slack: N+1 zone headroom (cap utilization at ~66% for 3 zones), autoscaler capacity in surviving zones (with cloud capacity actually available under zonal-failure demand spikes), and PriorityClasses that pre-decide the shedding order instead of leaving it to OOM chance.

### Why not

- B) Spread guarantees distribution, not spare capacity — conflating the two is the classic multi-AZ false comfort.
- C) A properly deployed control plane spans zones with etcd quorum surviving one zone loss; and even with a healthy control plane, the capacity question stands — this option swaps in a different (already-mitigated) failure.
- D) CNI encapsulation affects performance characteristics, not zonal capacity arithmetic.

### Probe

Finance pushes back on paying for 33% headroom. Give the two cheaper alternatives and the failure-mode cost each one accepts.

## kubernetes-BR-03-outage-what-breaks-q06

```yaml
id: kubernetes-BR-03-outage-what-breaks-q06
format: what-breaks
difficulty: 5
tags: [cascading-failure, eviction-storm, feedback-loops]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

One over-packed node hits memory pressure and the kubelet starts evicting pods. Ten minutes later, *five* nodes are evicting. What turned one node's problem into a spreading storm?

### Scenario

Deployments recreate evicted pods immediately; many workloads have no or low memory requests relative to usage; nodes are homogeneous and similarly loaded.

### Options

- A) etcd replicates the memory pressure condition to all node objects: the node controller reconciles conditions across a homogeneous pool, stamping MemoryPressure onto similarly loaded nodes whose kubelets then begin evicting preemptively
- B) The kubelet's eviction manager gossips pressure signals to other nodes over the node-lease channel, and peers start evicting at a lowered threshold once any node reports MemoryPressure — sympathetic eviction that pre-empts a cluster-wide OOM at the cost of extra churn during load spikes
- C) Simultaneous coincidental hardware faults: homogeneous nodes imaged together with the same DIMM population hit physical memory limits at similar uptimes, so five near-simultaneous pressure incidents are expected batch behavior — the timing only looks causal
- D) A displacement feedback loop: evicted pods (under-requested, hence small to the scheduler) land on similarly loaded peers, push *their* real memory past thresholds, and trigger more evictions — each round concentrates load on fewer nodes; under-requesting is the accelerant

### Answer

D

### Why

The storm mechanic needs no communication between nodes — the *workload migration itself* is the contagion. Requests-vs-usage gap is the root defect: the scheduler packs by requests, reality bills by usage, so every node runs closer to the edge than the scheduler believes, and each eviction wave concentrates real load onto fewer nodes. Breaking the loop: accurate requests (the fix), eviction thresholds with headroom, priority classes so shedding is ordered, and cluster-autoscaler responding to the Pending backlog before the last nodes tip.

### Why not

- A) Node conditions are per-node status records, not replicated pressure.
- B) No inter-kubelet pressure protocol exists; each kubelet decides alone from local signals.
- C) Correlated-by-causation beats coincidence: the timing follows rescheduling waves, which is testable in the events timeline.

### Probe

Mid-storm, you can do exactly one thing first: add nodes, delete the noisiest workload, or cordon the healthy nodes. Which, and why do the other two backfire?

## kubernetes-BR-03-outage-what-breaks-q07

```yaml
id: kubernetes-BR-03-outage-what-breaks-q07
format: mcq
difficulty: 5
tags: [kube-proxy-down, service-routing, staleness]
source: https://kubernetes.io/docs/reference/networking/virtual-ips/
last-verified: 2026-09-26
status: verified
```

### Stem

kube-proxy crashes on one node (iptables mode) and stays down. What is the failure signature for pods *on that node*?

### Options

- A) Pods on the node lose their IP addresses within one resync period: kube-proxy renews each local pod's address lease with the CNI's IPAM every 30 seconds, so within a minute the node's pods drop out of every Service's endpoint set
- B) Only NodePort access breaks — the nodePort listener is a kube-proxy socket, while ClusterIP translation is kernel-native conntrack behavior needing no userspace maintenance, so in-cluster traffic from this node stays completely unaffected for however long the process is down
- C) All Service traffic from the node fails immediately — kube-proxy proxies each packet in userspace, accepting on the ClusterIP and copying bytes to a chosen backend, so its death severs established flows mid-connection and refuses all new ones at once
- D) Slow rot, not sudden loss: the existing iptables rules keep translating Service IPs, so traffic works — but the ruleset freezes; as backends elsewhere churn, this node increasingly DNATs to dead endpoints, producing rising, hard-to-correlate connection failures

### Answer

D

### Why

In iptables/IPVS modes kube-proxy is a *rule programmer*, not a data-path element — its death leaves the last-written ruleset running in the kernel indefinitely. The decay rate therefore tracks cluster churn: a quiet cluster shows nothing for hours; a busy one shows this node timing out toward IPs of long-gone pods while every other node behaves — the "why does only node-7 hate the payments service" incident. One-node staleness also evades cluster-level SLO alerting; per-node blackbox probes through Service VIPs are what catch it.

### Why not

- A) Pod IPs come from the CNI at sandbox creation; kube-proxy has no role in keeping them.
- B) ClusterIP DNAT rules are exactly what kube-proxy maintains; "kernel-native" doesn't mean self-updating.
- C) Per-packet userspace proxying died with the legacy mode; modern modes put the kernel in the data path.

### Probe

Same failure, but the cluster runs an eBPF CNI that replaced kube-proxy. What's the equivalent component to watch, and does the staleness failure mode change shape?

## kubernetes-BR-03-outage-what-breaks-q08

```yaml
id: kubernetes-BR-03-outage-what-breaks-q08
format: order-steps
difficulty: 5
tags: [incident-triage, layering, methodology]
source: https://kubernetes.io/docs/tasks/debug/
last-verified: 2026-09-26
status: verified
```

### Stem

Mid-incident: "many services erroring cluster-wide", cause unknown. Order these triage moves so each one *halves the search space* before descending a layer.

### Steps

- A) Establish scope: all namespaces or some, all nodes or some, all traffic paths or only ingress — one kubectl round plus dashboards
- B) Check control-plane health (apiserver reachability, component status, recent apply/deploy activity) to split "cluster broken" from "workloads broken"
- C) Check shared data-plane dependencies — DNS resolution test, one Service VIP curl from two different nodes — to isolate the common-infrastructure layer
- D) Pick one representative failing request path and trace it hop by hop (client → Service → endpoint pod → its logs)
- E) Form the hypothesis, apply the minimal mitigation, and verify the error rate responds before writing the full fix

### Answer

A, B, C, D, E

### Why

The ordering is bisection across the architecture: scope (A) distinguishes local from systemic; control-plane vs data-plane (B) is the biggest fork — a dead scheduler and a dead DNS produce superficially similar "everything is weird" symptoms with disjoint fixes; shared dependencies (C) cover the components whose failure *looks like* everyone's failure (DNS, ingress, CNI); only then is a single-path deep dive (D) efficient, because you now know which layer the path will break in. Jumping straight to D on a random service — the instinctive move — burns the first 20 minutes of the incident inspecting a victim instead of the cause.

### Probe

Which single pre-built dashboard row would let you execute steps A–C in under a minute, and what five signals are on it?

## kubernetes-BR-03-outage-what-breaks-q09

```yaml
id: kubernetes-BR-03-outage-what-breaks-q09
format: what-breaks
difficulty: 5
tags: [cert-expiry, total-outage, bootstrapping]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/
last-verified: 2026-09-26
status: verified
```

### Stem

On an un-upgraded one-year-old kubeadm cluster, the API server's serving certificate and the kubelet client certs all expire the same week. What makes this outage *categorically harder* than a component crash?

### Scenario

Symptoms began as intermittent `x509: certificate has expired` from various components, now escalating.

### Options

- A) Expired certificates crash etcd and destroy its data: peers that fail mutual TLS are ejected from the raft group, and once quorum is lost the surviving member truncates its WAL during compaction, so the entire cluster state must be rebuilt from an external backup taken beforehand
- B) Workload pods stop immediately because their TLS to each other also expires: service-to-service handshakes chain up to the same cluster CA whose leaf material just lapsed, making this a simultaneous app-layer outage on top of the control-plane one
- C) The recovery tooling is itself locked out: kubectl fails TLS, kubelets can't authenticate, new certs can't ship through the API — the fix happens *underneath* Kubernetes (kubeadm certs renew, new kubeconfigs, component restarts) while the data plane serves on borrowed time
- D) It isn't harder — a single `kubectl rotate certs` regenerates and redistributes the whole chain; the subcommand exists precisely for this scenario, so the only difference from a component crash is knowing the verb and running it against one control-plane node

### Answer

C

### Why

Ordinary failures are fixed *through* the control plane; identity failures lock the front door with the keys inside. Every management path assumes working mTLS — the same expired material breaks kubectl, kubelet↔apiserver, and controller loops simultaneously, so the fix is host-level: `kubeadm certs renew all` on control-plane nodes, restart static pods, redistribute admin kubeconfigs, and handle kubelet client certs (re-join or manual rotation) node by node. Prevention is embarrassingly cheap by comparison: `kubeadm certs check-expiration` in monitoring, kubelet client rotation enabled, and the fact that routine upgrades auto-renew — clusters that never upgrade are precisely the ones that detonate.

### Why not

- A) etcd's data is untouched by certificate time; peers with expired certs refuse *connections*, not disk contents.
- B) Workload-to-workload TLS uses application-managed certs (or none); the expiring material here is cluster identity, so the data plane initially hums along — deceptively.
- D) No such kubectl verb exists — and if it did, kubectl's own TLS failure would block it; that circularity is the entire lesson.

### Probe

Design the earliest-warning alert for this class: what exactly do you probe, from where, and why is "days until expiry < 30" on the apiserver cert alone insufficient?

## kubernetes-BR-03-outage-what-breaks-q10

```yaml
id: kubernetes-BR-03-outage-what-breaks-q10
format: mcq
difficulty: 5
tags: [graceful-degradation, design-review, dependency-audit]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

In an outage-readiness review, a staff engineer asks each service team one question about their Kubernetes dependencies. Which question best predicts how the service behaves during a *control-plane* outage?

### Options

- A) "What are your pods' CPU and memory limits?"
- B) "Which of your runtime code paths call the Kubernetes API — directly or through operators, service meshes, or leader election — and what happens to each when those calls hang or fail?"
- C) "Do you use Deployments or StatefulSets?"
- D) "How many replicas do you run?"

### Answer

B

### Why

Data-plane workloads survive control-plane outages *only if they're actually data-plane-pure*. The killers hide in runtime API coupling: leader election that treats lease-renewal failure as "step down and exit", operators that gate app behavior on CR reads, sidecars/meshes needing config pushes, admission-webhook-dependent restarts, secrets-refresh loops that crash on failure. Each such path converts a control-plane outage into an application outage. The audit question surfaces them; the follow-up discipline — fail static, cache last-known-good, never make liveness depend on the apiserver — is what graceful degradation concretely means here.

### Why not

- A) Limits shape node-pressure behavior, orthogonal to control-plane coupling.
- C) Workload kind affects update/identity semantics, not runtime API dependence.
- D) Replica count buys node-failure resilience; ten replicas all exiting on lease failure fail as one.

### Probe

Your service uses leader election via the coordination API. The apiserver goes down: defend "keep acting as leader on stale lease" versus "step down" — which is right, and for which class of workload does the answer invert?
