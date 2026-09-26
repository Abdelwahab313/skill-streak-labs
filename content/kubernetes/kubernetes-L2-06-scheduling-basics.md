---
lesson: kubernetes-L2-06-scheduling-basics
title: "Scheduling: requests, limits, affinity"
skill: kubernetes
track: workloads-scheduling
level: L2
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Scheduling: requests, limits, affinity

## kubernetes-L2-06-scheduling-basics-q01

```yaml
id: kubernetes-L2-06-scheduling-basics-q01
format: mcq
difficulty: 2
tags: [requests, limits, scheduling]
source: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
last-verified: 2026-09-26
status: verified
```

### Stem

When the scheduler decides whether a pod fits on a node, which resource figure does it use?

### Options

- A) The minimum resource requirements the container image declares in its OCI metadata, which the kubelet reads at pull time
- B) The pod's *limits* — the worst case it could consume, so a node is never oversubscribed even at peak burst
- C) The pod's *requests* — compared against the node's allocatable minus the requests of pods already there
- D) The pod's live CPU and memory usage, averaged by the metrics pipeline over the last five minutes

### Answer

C

### Why

Scheduling is a reservation system: filters compare summed requests against node allocatable, ignoring both limits and actual usage. That's why a cluster can be "full" for the scheduler while nodes idle at 20% CPU — and why unset requests make bin-packing meaningless.

### Why not

- A) Images carry no resource metadata Kubernetes consumes.
- B) Limits are enforced at runtime (CPU throttling, memory OOM) — the scheduler never reads them for fitting.
- D) The default scheduler uses no live metrics; usage-aware placement needs external components.

## kubernetes-L2-06-scheduling-basics-q02

```yaml
id: kubernetes-L2-06-scheduling-basics-q02
format: mcq
difficulty: 3
tags: [limits, cpu-throttling, oom]
source: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/#how-pods-with-resource-limits-are-run
last-verified: 2026-09-26
status: verified
```

### Stem

A container exceeds its CPU limit; another exceeds its memory limit. What happens to each?

### Options

- A) CPU: throttled, keeps running. Memory: the container is OOM-killed
- B) Both containers are killed
- C) Both are throttled until usage drops
- D) CPU: killed. Memory: swapped to disk

### Answer

A

### Why

The two resources have different natures: CPU is compressible — the CFS quota just withholds cycles, degrading latency but not survival. Memory is incompressible — once allocated it can't be squeezed back, so breaching the limit gets the container OOMKilled (exit 137), then restarted per policy.

### Why not

- B) Killing on CPU-limit contact would make every burst fatal; throttling exists to avoid exactly that.
- C) There is no mechanism to "throttle" committed memory.
- D) Kubernetes traditionally runs with swap disabled for workloads (limited opt-in support exists, but limit-breach → OOM remains the model).

## kubernetes-L2-06-scheduling-basics-q03

```yaml
id: kubernetes-L2-06-scheduling-basics-q03
format: predict-output
difficulty: 3
tags: [qos-classes, guaranteed, burstable]
source: https://kubernetes.io/docs/tasks/configure-pod-container/quality-service-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

A single-container pod sets `requests: {cpu: 500m, memory: 256Mi}` and `limits: {cpu: "1", memory: 512Mi}`. What does this print?

### Code

```bash
kubectl get pod app -o jsonpath='{.status.qosClass}'
```

### Answer

`Burstable`

### Why

`Guaranteed` requires requests == limits for both CPU and memory in *every* container; any requests set but not everywhere-equal yields `Burstable`; nothing set at all is `BestEffort`. QoS matters under node pressure: BestEffort and over-request Burstable pods are first in line for eviction.

## kubernetes-L2-06-scheduling-basics-q04

```yaml
id: kubernetes-L2-06-scheduling-basics-q04
format: cloze-config
difficulty: 2
tags: [nodeselector, labels, placement]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/#nodeselector
last-verified: 2026-09-26
status: verified
```

### Stem

This pod must only run on nodes labeled `disktype=ssd`. Complete the field name.

### Config

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: fast-db
spec:
  containers:
    - name: db
      image: postgres:17
  ____:
    disktype: ssd
```

### Answer

`nodeSelector`

### Why

`spec.nodeSelector` is the simplest placement constraint: a map of labels the node must all carry. It's a hard requirement with no expressions or preferences — anything softer or richer (In/NotIn operators, weighted preferences) is node affinity's job.

## kubernetes-L2-06-scheduling-basics-q05

```yaml
id: kubernetes-L2-06-scheduling-basics-q05
format: mcq
difficulty: 3
tags: [node-affinity, required-preferred, scheduling]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/#node-affinity
last-verified: 2026-09-26
status: verified
```

### Stem

In node affinity, what distinguishes `requiredDuringSchedulingIgnoredDuringExecution` from `preferredDuringSchedulingIgnoredDuringExecution`?

### Options

- A) `required` terms are re-evaluated continuously, evicting running pods whenever a node's labels stop matching; `preferred` terms never trigger eviction
- B) `required` is enforced by the kubelet at runtime on every sync loop, while `preferred` is consulted only by the scheduler at placement time
- C) `required` clauses constrain which nodes qualify, while `preferred` clauses steer toward nodes running pods with matching labels
- D) `required` is a hard filter (no matching node → pod stays Pending); `preferred` is a weighted scoring hint the scheduler can ignore

### Answer

D

### Why

The two clauses split hard vs soft: required terms must match or the pod cannot schedule; preferred terms add weight (1–100) to nodes that match, influencing but never blocking placement. The shared `IgnoredDuringExecution` suffix says neither re-evaluates after placement — a node's labels changing later strands nothing.

### Why not

- A) Eviction-on-change would be `RequiredDuringExecution`, which does not exist in the API today — the suffix explicitly disclaims it.
- B) Both are scheduling-time constructs; nothing here runs at runtime.
- C) Both are node-affinity clauses; *pod* affinity is a separate `podAffinity`/`podAntiAffinity` stanza.

## kubernetes-L2-06-scheduling-basics-q06

```yaml
id: kubernetes-L2-06-scheduling-basics-q06
format: mcq
difficulty: 2
tags: [taints, tolerations, direction]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/
last-verified: 2026-09-26
status: verified
```

### Stem

How do taints and tolerations divide the work of keeping pods off special nodes?

### Options

- A) Taints advertise a node's special capability and attract pods whose tolerations match it; tolerations mark the pods that should be repelled
- B) Taints on *nodes* repel all pods; tolerations on *pods* switch off that repulsion for specific taints — but grant no attraction
- C) A toleration acts as a placement directive, forcing the pod onto the tainted node much like `nodeName` but keyed to the taint
- D) Both fields live on the pod spec — the taint marks it special, the toleration cancels the mark, netting normal scheduling

### Answer

B

### Why

The polarity is repulsion-based: `kubectl taint nodes gpu-1 gpu=true:NoSchedule` keeps everything off `gpu-1` except pods that tolerate that taint. Crucially, tolerating only *permits* — a tolerating pod may still land elsewhere. Reserving nodes *for* a workload takes taints (keep others out) plus node affinity (pull the workload in), together.

### Why not

- A) Inverted polarity — the most common taint misunderstanding.
- C) Forcing placement is affinity/nodeName territory; tolerations never steer.
- D) Taints are node properties; putting both on pods has no meaning.

## kubernetes-L2-06-scheduling-basics-q07

```yaml
id: kubernetes-L2-06-scheduling-basics-q07
format: debug-snippet
difficulty: 3
tags: [pending-pods, insufficient-resources, troubleshooting]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/
last-verified: 2026-09-26
status: verified
```

### Stem

This pod has been Pending for 10 minutes. Based on the event, what fixes it?

### Code

```bash
$ kubectl describe pod big-app | tail -3
Events:
  Warning  FailedScheduling  2m (x14 over 10m)  default-scheduler
  0/3 nodes are available: 3 Insufficient cpu.
  preemption: 0/3 nodes are available: 3 Preemption is not helpful for scheduling.
```

### Options

- A) Add a toleration for the `node.kubernetes.io/cpu-pressure:NoSchedule` taint the nodes are advertising
- B) Lower the pod's CPU *request* (or add node capacity) — no node has enough unreserved CPU
- C) Raise the pod's CPU *limit* — the scheduler admits pods whose limits permit bursting past the node's free CPU
- D) Restart kube-scheduler so it rebuilds its node cache with fresh allocatable figures

### Answer

B

### Why

`Insufficient cpu` is arithmetic: on every node, allocatable CPU minus already-reserved requests is smaller than this pod's request. The levers are exactly the terms of that inequality — request less, free reservations, or add capacity. The preemption line adds that evicting lower-priority pods would not make room either.

### Why not

- A) Taint problems announce themselves distinctly ("node(s) had untolerated taint …"); this event says resources.
- C) Limits aren't in the scheduling equation; raising them changes nothing about fit.
- D) The message reflects real bookkeeping, not a stale cache; restarts don't create CPU.

## kubernetes-L2-06-scheduling-basics-q08

```yaml
id: kubernetes-L2-06-scheduling-basics-q08
format: what-breaks
difficulty: 3
tags: [requests, overcommit, oom]
source: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
last-verified: 2026-09-26
status: verified
```

### Stem

A team removes all resource requests and limits from their manifests "to let pods use whatever they need". What breaks first under load?

### Scenario

The workloads run memory-heavy batch jobs alongside latency-sensitive services on shared nodes.

### Options

- A) Nodes overcommit — the scheduler packs unlimited pods per node, memory pressure hits, and the requestless (BestEffort) pods are evicted or OOM-killed first
- B) Nothing — the kubelet observes each container's real usage over its first minutes and writes computed fair requests back into the pod spec, keeping bin-packing accurate
- C) Every manifest is rejected at admission — the API server requires `resources.requests` on each container, so the pods never reach the scheduler
- D) The scheduler leaves the BestEffort pods Pending forever, since without a request figure it cannot prove they fit on any node

### Answer

A

### Why

With zero requests, every pod "fits" everywhere, so nodes fill until real memory runs out. Then two enforcement layers bite: kubelet node-pressure eviction ranks pods partly by usage-over-request (BestEffort pods rank worst), and the kernel OOM killer favors them too (lowest oom_score_adj protection). The "free" pods become the first casualties — on exactly the nodes they overloaded.

### Why not

- B) No component invents requests; LimitRange can inject *defaults*, but only if an admin configured one.
- C) Requests are optional in the core API; only namespace policies like LimitRange make them mandatory.
- D) BestEffort pods schedule fine — too easily, which is the problem.

## kubernetes-L2-06-scheduling-basics-q09

```yaml
id: kubernetes-L2-06-scheduling-basics-q09
format: fill-blank
difficulty: 2
tags: [cpu-units, millicores, requests]
source: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/#meaning-of-cpu
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the value so this container requests one quarter of a CPU core, written in millicores.

### Code

```yaml
resources:
  requests:
    cpu: ____
```

### Answer

`250m`

Accepted variants: `"0.25"` (quoted decimal form is equivalent; millicore form was asked).

### Why

CPU is measured in cores, with `m` denoting thousandths: `250m` = 0.25 core, `1000m` = 1 core. The docs recommend the milliCPU form because Kubernetes rejects precision finer than `1m`, and an invalid value like `0.0005` is easier to spot as `0.5m`; note `m` here has nothing to do with the memory suffixes `Mi`/`M`.

## kubernetes-L2-06-scheduling-basics-q10

```yaml
id: kubernetes-L2-06-scheduling-basics-q10
format: command-recall
difficulty: 2
tags: [kubectl, taints, node-management]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the command that taints node `gpu-node-1` with key `dedicated`, value `ml`, blocking scheduling of non-tolerating pods (without touching running ones).

### Answer

`kubectl taint nodes gpu-node-1 dedicated=ml:NoSchedule`

Accepted variants: `node` singular; any flag placement. (Removal for reference: same command with a trailing `-`.)

### Why

The taint grammar is `key=value:effect`. `NoSchedule` blocks only new placements; `NoExecute` would additionally evict running non-tolerating pods; `PreferNoSchedule` is the soft version. The trailing-dash removal syntax is a classic exam stumble.

## kubernetes-L2-06-scheduling-basics-q11

```yaml
id: kubernetes-L2-06-scheduling-basics-q11
format: cloze-config
difficulty: 3
tags: [pod-anti-affinity, topology, spreading]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/#inter-pod-affinity-and-anti-affinity
last-verified: 2026-09-26
status: verified
```

### Stem

This anti-affinity rule must prevent two `app=web` replicas from sharing a *node*. Complete the topology key.

### Config

```yaml
spec:
  affinity:
    podAntiAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        - labelSelector:
            matchLabels:
              app: web
          topologyKey: ____
```

### Answer

`kubernetes.io/hostname`

### Why

`topologyKey` names the node label that defines the "domain" within which co-location is forbidden; `kubernetes.io/hostname` is unique per node, making the domain a single machine. Swapping in `topology.kubernetes.io/zone` would instead forbid two replicas per *zone* — same rule, coarser blast-radius control.

## kubernetes-L2-06-scheduling-basics-q12

```yaml
id: kubernetes-L2-06-scheduling-basics-q12
format: order-steps
difficulty: 3
tags: [scheduling-flow, filter-score, binding]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/
last-verified: 2026-09-26
status: verified
```

### Stem

Order what happens between `kubectl apply` of an unscheduled pod and its containers starting.

### Steps

- A) The API server persists the pod with an empty `nodeName`
- B) kube-scheduler filters out nodes that fail hard constraints (resources, taints, affinity)
- C) kube-scheduler scores the feasible nodes and picks the best
- D) The scheduler binds the pod — writing the chosen node into `nodeName`
- E) The kubelet on that node sees the assignment and starts the containers

### Answer

A, B, C, D, E

### Why

Scheduling is two phases (filter, then score) ending in a bind API call; the kubelet takes over only after the binding lands. The split explains the two distinct failure signatures: Pending with `FailedScheduling` events means filtering found nothing (steps B–C), while Pending with no events but a set nodeName — or stuck `ContainerCreating` — means the handoff to the kubelet (step E) is where it died.
