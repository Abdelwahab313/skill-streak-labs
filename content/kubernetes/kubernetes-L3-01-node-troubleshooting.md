---
lesson: kubernetes-L3-01-node-troubleshooting
title: Node troubleshooting
skill: kubernetes
track: troubleshooting
level: L3
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Node troubleshooting

## kubernetes-L3-01-node-troubleshooting-q01

```yaml
id: kubernetes-L3-01-node-troubleshooting-q01
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: mcq
difficulty: 3
tags: [node-conditions, node-controller]
source: https://kubernetes.io/docs/concepts/architecture/nodes/
last-verified: 2026-09-26
status: verified
```

### Stem

`kubectl get nodes` shows a worker's `Ready` condition as `Unknown` (STATUS
`NotReady`). What does `Unknown` specifically indicate?

### Options

- A) The kubelet contacted the API server and reported that it cannot run pods
- B) The node controller has stopped receiving heartbeats from the node's kubelet
- C) The containerd/CRI runtime on the node has crashed, taking its pods down
- D) The node failed the liveness probe the control plane runs against it every 10 seconds

### Answer

B

### Why

The node controller sets `Ready=Unknown` when it stops hearing from the node —
no NodeStatus updates and no Lease renewals in `kube-node-lease`. It means "the
control plane doesn't know", not "the kubelet said something is broken"; a
kubelet that is up but unhealthy reports `Ready=False` itself.

### Why not

- A) That is `Ready=False` — a self-reported unhealthy state; `Unknown` means
  the kubelet said nothing at all.
- C) A dead runtime is one possible root cause, but a live kubelet would still
  heartbeat and report `Ready=False`; `Unknown` is about lost contact.
- D) Nodes have no liveness probes — that concept applies to containers;
  a common mental transfer from pod debugging.

## kubernetes-L3-01-node-troubleshooting-q02

```yaml
id: kubernetes-L3-01-node-troubleshooting-q02
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: what-breaks
difficulty: 3
tags: [taints, tolerations, node-failure]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/
last-verified: 2026-09-26
status: verified
```

### Scenario

A worker node loses network connectivity to the control plane. The node
controller marks it `Ready=Unknown` and adds
`node.kubernetes.io/unreachable:NoExecute`. The Deployment pods on it have no
explicit tolerations.

### Stem

What happens to those pods?

### Options

- A) They stay bound for about 5 minutes, then get evicted and replaced elsewhere
- B) They keep running indefinitely because the taint only blocks new scheduling
- C) They are restarted in place by the kubelet once connectivity returns
- D) They are deleted from the API immediately when the taint lands

### Answer

A

### Why

The DefaultTolerationSeconds admission plugin gives every pod a toleration for
`node.kubernetes.io/unreachable` (and `not-ready`) with `tolerationSeconds=300`.
The pod rides out the taint for 5 minutes; after that the NoExecute eviction
fires and the Deployment controller creates a replacement on a healthy node.
Note the original pod may keep running on the partitioned node — the deletion
can't reach its kubelet.

### Why not

- B) Confuses `NoExecute` with `NoSchedule`; `NoExecute` evicts already-running
  pods.
- C) There is no "restart in place on reconnect" semantic; eviction is a
  deletion, and the replacement is a new pod.
- D) Ignores the auto-added 300s toleration — immediate eviction only happens
  for pods with no toleration for the taint at all.

## kubernetes-L3-01-node-troubleshooting-q03

```yaml
id: kubernetes-L3-01-node-troubleshooting-q03
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: command-recall
difficulty: 3
tags: [drain, node-maintenance]
source: https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/
last-verified: 2026-09-26
status: verified
```

### Stem

You must safely evict all workload pods from node `worker-2` before a kernel
upgrade. The node runs DaemonSet-managed pods (which cannot be evicted). What
command do you run?

### Answer

`kubectl drain worker-2 --ignore-daemonsets`

Accepted variants: flag before node name; additionally passing
`--delete-emptydir-data` when pods use emptyDir volumes.

### Why

`kubectl drain` cordons the node and then evicts every evictable pod.
DaemonSet pods can't be evicted (their controller would immediately recreate
them on the same node), so drain refuses to proceed unless you pass
`--ignore-daemonsets`, which leaves them running and drains everything else.

## kubernetes-L3-01-node-troubleshooting-q04

```yaml
id: kubernetes-L3-01-node-troubleshooting-q04
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: mcq
difficulty: 3
tags: [cordon, drain, node-maintenance]
source: https://kubernetes.io/docs/concepts/architecture/nodes/
last-verified: 2026-09-26
status: verified
```

### Stem

What does `kubectl cordon worker-1` do to the pods already running on
`worker-1`?

### Options

- A) It restarts them so they reschedule onto other nodes
- B) It marks them for eviction after the default 300-second toleration
- C) Nothing — it only prevents the scheduler from placing new pods there
- D) It evicts them gracefully, respecting PodDisruptionBudgets

### Answer

C

### Why

Cordon marks the node unschedulable (`spec.unschedulable: true`), which only
stops *new* pods from being scheduled there. Existing pods are untouched —
that is exactly why drain exists: drain = cordon + evict.

### Why not

- A) No kubectl verb restarts pods in place to move them; rescheduling always
  goes through eviction/deletion.
- B) The 300s toleration timer applies to `not-ready`/`unreachable` NoExecute
  taints, not to the unschedulable marking.
- D) That is `kubectl drain`, which cordons first and then evicts; the classic
  cordon/drain conflation.

## kubernetes-L3-01-node-troubleshooting-q05

```yaml
id: kubernetes-L3-01-node-troubleshooting-q05
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: cloze-config
difficulty: 4
tags: [eviction-thresholds, kubelet-config]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

This KubeletConfiguration reproduces the kubelet's *default* hard eviction
threshold for available memory on a Linux node. Fill in the blank.

### Config

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
evictionHard:
  memory.available: "____"
```

### Answer

`100Mi`

Accepted variants: `100Mi` with or without quotes.

### Why

The kubelet's default hard eviction thresholds are `memory.available<100Mi`
(Linux; 500Mi on Windows), `nodefs.available<10%`, `imagefs.available<15%`,
`nodefs.inodesFree<5%` and `imagefs.inodesFree<5%`. When `memory.available` drops under 100Mi the
kubelet kills pods immediately with a 0s grace period.

## kubernetes-L3-01-node-troubleshooting-q06

```yaml
id: kubernetes-L3-01-node-troubleshooting-q06
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: mcq
difficulty: 4
tags: [eviction-order, pod-priority, qos]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

A node hits its memory hard-eviction threshold. Four pods run there. Which
pod does the kubelet evict first?

### Options

- A) A Burstable pod using more memory than it requested, with low priority
- B) A Burstable pod using less memory than it requested, with low priority
- C) The pod that started most recently, regardless of usage
- D) A Guaranteed pod with low priority

### Answer

A

### Why

Kubelet eviction ranks pods by (1) whether usage exceeds requests, (2)
priority, (3) how far usage exceeds requests. Pods exceeding their requests
are evicted first, ordered by priority; Guaranteed pods and Burstable pods
under their requests go last. QoS class itself is not the sort key — usage
vs. requests is.

### Why not

- B) Usage under requests puts it in the last group with the Guaranteed pods,
  regardless of low priority.
- C) Pod age plays no role in eviction ordering — a plausible carry-over from
  ReplicaSet scale-down heuristics.
- D) Guaranteed pods (usage ≤ requests=limits by definition) are in the
  evicted-last group; "Guaranteed dies first because it's big" inverts the
  model.

## kubernetes-L3-01-node-troubleshooting-q07

```yaml
id: kubernetes-L3-01-node-troubleshooting-q07
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: debug-snippet
difficulty: 4
tags: [terminating-pods, node-failure, stateful]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/
last-verified: 2026-09-26
status: verified
```

### Stem

Node `worker-3` went unreachable 30 minutes ago. You observe:

### Code

```console
$ kubectl get pods -o wide
NAME     READY   STATUS        NODE
web-0    1/1     Terminating   worker-3
$ kubectl get node worker-3
NAME       STATUS     ROLES    AGE   VERSION
worker-3   NotReady   <none>   90d   v1.31.2
```

`web-0` (a StatefulSet pod) has been stuck `Terminating` the whole time.
What explains it?

### Options

- A) The taint-based eviction is queued behind the pod's PodDisruptionBudget, which allows zero disruptions until a replacement is Ready elsewhere
- B) The pod's `terminationGracePeriodSeconds` is high enough that the deletion is still inside its grace window, which keeps the pod Terminating
- C) A finalizer left by the CSI driver holds the volume detach sequence open and blocks the deletion; the standing fix is to patch the pod's finalizer array to empty
- D) The API server can't confirm deletion while the node's kubelet is unreachable, and the StatefulSet controller won't replace the pod until it's confirmed gone

### Answer

D

### Why

Deleting a pod is a two-phase act: mark for deletion, then the node's kubelet
confirms the containers stopped. With the kubelet unreachable, confirmation
never arrives, so the pod sits `Terminating`. StatefulSets require at-most-one
semantics per identity, so `web-0` is not recreated until the pod object is
actually removed — by node deletion, force delete, or fencing the node.

### Why not

- A) PDBs gate voluntary evictions via the Eviction API; this pod is already
  past eviction and into deletion.
- B) Grace periods are measured in seconds; nothing in a grace period holds a
  pod for 30+ minutes when the kubelet is reachable.
- C) Finalizers can block deletion, but nothing shown implicates one, and
  "always patch finalizers away" is exactly the reflex that causes split-brain
  StatefulSet writes.

## kubernetes-L3-01-node-troubleshooting-q08

```yaml
id: kubernetes-L3-01-node-troubleshooting-q08
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: fill-blank
difficulty: 3
tags: [taints, node-controller]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/
last-verified: 2026-09-26
status: verified
```

### Stem

The API server has lost all contact with this node's kubelet (its `Ready`
condition is `Unknown`). The node controller tainted it. Complete the taint
key.

### Code

```console
$ kubectl describe node worker-2 | grep Taints
Taints: node.kubernetes.io/____:NoExecute
```

### Answer

`unreachable`

### Why

`Ready=Unknown` (lost contact) maps to `node.kubernetes.io/unreachable`;
`Ready=False` (kubelet self-reports unhealthy) maps to
`node.kubernetes.io/not-ready`. Both get the `NoExecute` effect so that pods
without matching tolerations are evicted after their tolerationSeconds.

## kubernetes-L3-01-node-troubleshooting-q09

```yaml
id: kubernetes-L3-01-node-troubleshooting-q09
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: mcq
difficulty: 3
tags: [node-pressure-eviction, kubelet]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/
last-verified: 2026-09-26
status: verified
```

### Stem

Which component decides to evict pods when a node's `memory.available` falls
below the hard eviction threshold?

### Options

- A) The kube-controller-manager, via the node controller
- B) The kubelet on that node, acting locally
- C) The API server, via the Eviction API
- D) The kube-scheduler, by preempting lower-priority pods

### Answer

B

### Why

Node-pressure eviction is a purely local kubelet decision: the kubelet watches
eviction signals every housekeeping interval (10s default), sets the pod phase
to `Failed`, and kills it — bypassing the Eviction API entirely, which is why
PodDisruptionBudgets and `terminationGracePeriodSeconds` are not respected.

### Why not

- A) The node controller handles taint-based eviction for NotReady/unreachable
  nodes — a different mechanism with different rules.
- C) The Eviction API serves *voluntary* disruptions (drain), which is exactly
  the path that does respect PDBs.
- D) Scheduler preemption makes room for *pending* pods at schedule time; it
  is not a response to node resource pressure.

## kubernetes-L3-01-node-troubleshooting-q10

```yaml
id: kubernetes-L3-01-node-troubleshooting-q10
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: order-steps
difficulty: 3
tags: [node-maintenance, drain]
source: https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to take a worker node down for a kernel upgrade with minimal
workload disruption.

### Steps

- A) Reboot the node into the new kernel and wait for it to rejoin
- B) Run `kubectl drain <node> --ignore-daemonsets` and wait for it to complete
- C) Verify the node reports `Ready` and the kubelet version/kernel are as expected
- D) Run `kubectl uncordon <node>`
- E) Check PodDisruptionBudgets and replica placement so the drain cannot strand a workload

### Answer

E, B, A, C, D

### Why

Check PDBs first — drain uses the Eviction API and will block (correctly) on a
PDB it cannot satisfy, so you want to know before you start. Drain cordons and
evicts; then do the maintenance; verify the node is healthy *before*
uncordoning, because uncordon makes it schedulable immediately.

## kubernetes-L3-01-node-troubleshooting-q11

```yaml
id: kubernetes-L3-01-node-troubleshooting-q11
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: fill-blank
difficulty: 3
tags: [tolerations, default-toleration-seconds]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/
last-verified: 2026-09-26
status: verified
```

### Stem

The DefaultTolerationSeconds admission plugin adds this toleration to every
pod that doesn't set its own. Fill in the value Kubernetes uses.

### Code

```yaml
tolerations:
- key: "node.kubernetes.io/not-ready"
  operator: "Exists"
  effect: "NoExecute"
  tolerationSeconds: ____
```

### Answer

`300`

### Why

Kubernetes auto-adds tolerations for `node.kubernetes.io/not-ready` and
`node.kubernetes.io/unreachable` with `tolerationSeconds=300`, so workloads on
a failing node get moved after 5 minutes by default — long enough to ride out
a kubelet restart, short enough to restore replicas after real failures.

## kubernetes-L3-01-node-troubleshooting-q12

```yaml
id: kubernetes-L3-01-node-troubleshooting-q12
skill: kubernetes
level: L3
lesson: kubernetes-L3-01-node-troubleshooting
format: what-breaks
difficulty: 4
tags: [oom-killer, qos, oom-score-adj]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/
last-verified: 2026-09-26
status: verified
```

### Scenario

Memory usage on a node spikes faster than the kubelet's 10s housekeeping
interval can react, and the kernel OOM killer fires before any kubelet
eviction happens. Three containers are running: a Guaranteed-QoS database, a
Burstable API server, and a BestEffort batch job — the batch job is using the
most memory.

### Stem

Which container does the kernel kill first?

### Options

- A) The Burstable API server, because Burstable is the middle tier and gets killed before extremes
- B) The Guaranteed database, because it uses the most reserved memory
- C) The BestEffort batch job, because its oom_score_adj is 1000 and it uses the most memory
- D) Whichever container the kubelet's eviction ranking selects

### Answer

C

### Why

The kubelet pre-arms the kernel by setting `oom_score_adj` per QoS: Guaranteed
gets -997, BestEffort gets 1000, Burstable lands in between based on its
request. The kernel adds that to a score based on memory consumed, so a
high-usage BestEffort container is the sure kill. Unlike an eviction, an
OOM-killed container is restarted in place per its restartPolicy.

### Why not

- A) There is no "middle dies first" rule — the middle tier scores between the
  extremes, not above them.
- B) -997 makes Guaranteed containers nearly unkillable; usage alone doesn't
  overcome the adjustment.
- D) The premise is that the kubelet lost the race; the kernel OOM killer uses
  oom_score, not the kubelet's eviction ordering.
