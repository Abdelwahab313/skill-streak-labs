---
lesson: kubernetes-L4-02-advanced-scheduling
title: Advanced scheduling & preemption
skill: kubernetes
track: workloads-scheduling
level: L4
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Advanced scheduling & preemption

## kubernetes-L4-02-advanced-scheduling-q01

```yaml
id: kubernetes-L4-02-advanced-scheduling-q01
format: mcq
difficulty: 4
tags: [priorityclass, preemption, eviction]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/
last-verified: 2026-09-26
status: verified
```

### Stem

A high-priority pod cannot fit on any node. What does the scheduler's preemption logic do?

### Options

- A) Moves lower-priority pods onto nodes with spare capacity, live-migrating their containers so space consolidates without any workload restarting
- B) Pauses lower-priority pods by freezing their containers through the runtime, holding their CPU and memory reservations until capacity frees up
- C) Picks a node where evicting lower-priority pods makes it fit, deletes those victims (respecting graceful termination), and marks that node as nominated for the pending pod
- D) Immediately evicts the lowest-priority pod in the cluster wherever it runs, repeating cluster-wide until enough aggregate capacity has been freed somewhere for the pending pod to land

### Answer

C

### Why

Preemption is targeted, not global: the scheduler simulates removal of lower-priority pods node by node, chooses a node where that yields feasibility with minimal damage, deletes the victims via the API (they get their full `terminationGracePeriodSeconds`), and records the node in the pending pod's `status.nominatedNodeName`. Nomination is a hint, not a lock — the pod can still land elsewhere if something frees up faster.

### Why not

- A) Live migration doesn't exist — pods are never "moved", only killed and recreated by their controllers.
- B) Kubernetes has no container-freeze mechanism for scheduling; eviction is deletion.
- D) Cluster-wide lowest-priority eviction could destroy pods whose removal helps nothing; victims must be *on the node that becomes feasible*.

## kubernetes-L4-02-advanced-scheduling-q02

```yaml
id: kubernetes-L4-02-advanced-scheduling-q02
format: cloze-config
difficulty: 3
tags: [priorityclass, manifests, scheduling-api]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#priorityclass
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the apiVersion for a PriorityClass.

### Config

```yaml
apiVersion: ____
kind: PriorityClass
metadata:
  name: critical-batch
value: 100000
globalDefault: false
description: "Business-critical batch jobs"
```

### Answer

`scheduling.k8s.io/v1`

### Why

PriorityClass is a cluster-scoped object in `scheduling.k8s.io/v1` (stable since 1.14). Pods reference it by name via `priorityClassName`; admission resolves that to the integer `value`, and only the resolved integer drives scheduling order and preemption. At most one class may set `globalDefault: true` for pods that name none.

## kubernetes-L4-02-advanced-scheduling-q03

```yaml
id: kubernetes-L4-02-advanced-scheduling-q03
format: mcq
difficulty: 4
tags: [non-preempting, preemption-policy, batch]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#non-preempting-priority-class
last-verified: 2026-09-26
status: verified
```

### Stem

A PriorityClass sets `preemptionPolicy: Never` with a high `value`. How do pods using it behave?

### Options

- A) The scheduler ignores the high value entirely once preemption is off, treating them as default-priority for queue ordering and victim selection alike in every scheduling cycle
- B) They can neither preempt others nor be preempted themselves — the policy grants immunity, so preemptors skip them when simulating victim sets
- C) They preempt only pods with no PriorityClass at all, since classless pods resolve to priority 0 and rank below any explicitly valued class
- D) They queue ahead of lower-priority pods but wait for capacity instead of evicting anyone — and can still be preempted by higher-priority preempting pods

### Answer

D

### Why

`preemptionPolicy: Never` decouples the two effects of priority: queue position (kept — they're scheduled ahead of the backlog) and victim eviction (surrendered). It fits high-importance batch work: jump the line without killing running services. Their own preemptability is untouched — being non-preempt*ing* is not being non-preempt*ible*.

### Why not

- A) The value still sorts the scheduling queue and still protects against lower-priority preemptors.
- B) Immunity from preemption isn't grantable via any PriorityClass field; only a higher value protects you.
- C) The policy is absolute — no victims, classed or classless.

## kubernetes-L4-02-advanced-scheduling-q04

```yaml
id: kubernetes-L4-02-advanced-scheduling-q04
format: cloze-config
difficulty: 4
tags: [topology-spread, maxskew, zones]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/
last-verified: 2026-09-26
status: verified
```

### Stem

This constraint must spread `app=web` pods evenly across zones, tolerating at most a difference of 1 between the fullest and emptiest zone, and refusing to schedule rather than skew further. Complete the field name.

### Config

```yaml
spec:
  topologySpreadConstraints:
    - ____: 1
      topologyKey: topology.kubernetes.io/zone
      whenUnsatisfiable: DoNotSchedule
      labelSelector:
        matchLabels:
          app: web
```

### Answer

`maxSkew`

### Why

`maxSkew` bounds the pod-count spread between topology domains: with 1, a new pod may only go where it keeps every zone within one pod of the minimum. `whenUnsatisfiable: DoNotSchedule` makes it a hard filter (`ScheduleAnyway` degrades it to scoring). Note the counting is done at *scheduling time* per constraint's selector — scale-downs can un-balance it, since nothing re-spreads running pods.

## kubernetes-L4-02-advanced-scheduling-q05

```yaml
id: kubernetes-L4-02-advanced-scheduling-q05
format: mcq
difficulty: 4
tags: [noexecute, tolerationseconds, node-failure]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/#taint-based-evictions
last-verified: 2026-09-26
status: verified
```

### Stem

A node goes NotReady. Roughly five minutes later, its pods start terminating. Which mechanism produced the five-minute delay?

### Options

- A) The node controller adds the `node.kubernetes.io/not-ready:NoExecute` taint, and pods carry a default toleration for it with `tolerationSeconds: 300`
- B) The kube-controller-manager's `--pod-eviction-timeout` flag, which defaults to 5m0s and tells the node controller when to start deleting pods from a NotReady node
- C) EndpointSlice cleanup, which reconciles every five minutes and deletes pods whose endpoints have stayed unready across a full resync cycle
- D) The kubelet's garbage collector, which sweeps on a hardcoded five-minute interval and removes pods whose status it can no longer refresh

### Answer

A

### Why

Taint-based eviction is the modern path: NotReady/unreachable nodes get `NoExecute` taints from the node lifecycle controller, and the admission machinery has already stamped every pod with tolerations for `not-ready` and `unreachable` with `tolerationSeconds: 300`. When the clock runs out, `NoExecute` evicts. The whole timeline is tunable per pod — critical DaemonSets tolerate forever; a latency-sensitive service can set 10 seconds for faster failover.

### Why not

- B) `--pod-eviction-timeout` has been removed from kube-controller-manager (1.37 exits with `unknown flag: --pod-eviction-timeout`); taint-based eviction replaced it — a classic stale-knowledge trap.
- C) EndpointSlices track Service readiness; they never delete pods.
- D) The kubelet on a dead node is exactly the component that *can't* act; eviction is control-plane-driven.

## kubernetes-L4-02-advanced-scheduling-q06

```yaml
id: kubernetes-L4-02-advanced-scheduling-q06
format: debug-snippet
difficulty: 4
tags: [pdb, preemption, disruption]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/#poddisruptionbudget-is-supported-but-not-guaranteed
last-verified: 2026-09-26
status: verified
```

### Stem

A team protected their quorum-based service with the PDB below, yet during a burst of high-priority deployments one of its pods was still preempted, breaking quorum. Is this a bug?

### Code

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: quorum-guard
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: consensus
```

### Options

- A) Yes — but only because `minAvailable` should have been `maxUnavailable`
- B) No — scheduler preemption honors PDBs only on a best-effort basis; if no PDB-respecting victim set makes the pod fit, it violates the budget anyway
- C) Yes — PDB violations by any component are API-level impossible
- D) No — PDBs only apply to voluntary node drains, and preemption counts as involuntary

### Answer

B

### Why

The docs state it plainly: preemption considers PDBs when choosing victims, "but respecting PDB is best effort" — a sufficiently large or constrained high-priority pod will take PDB-protected victims if that's the only way to fit. Guaranteed protection against preemption comes from *priority* (give the quorum service a PriorityClass ≥ the aggressor's), not from disruption budgets.

### Why not

- A) Either budget form would be equally best-effort here; the field choice isn't the lesson.
- C) PDB enforcement is strict only for the *eviction API* path (drains, descheduler); preemption is a different code path with softer semantics.
- D) Preemption is neither drain-like voluntary nor node-failure involuntary — it's its own category with its own best-effort PDB handling, so "PDBs don't apply at all" overstates it.

## kubernetes-L4-02-advanced-scheduling-q07

```yaml
id: kubernetes-L4-02-advanced-scheduling-q07
format: predict-output
difficulty: 4
tags: [nominated-node, preemption, pending]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/
last-verified: 2026-09-26
status: verified
```

### Stem

A high-priority pod triggered preemption; victims on node `worker-3` are still in their 60-second graceful shutdown. During this window, what do the two columns show?

### Code

```bash
kubectl get pod urgent-api -o custom-columns=PHASE:.status.phase,NOMINATED:.status.nominatedNodeName
```

### Answer

`PHASE: Pending`, `NOMINATED: worker-3`

### Why

Preemption doesn't schedule the preemptor — it clears ground and records the intent in `nominatedNodeName` while victims exit gracefully. The pod stays Pending through the entire grace period, and the scheduler may even final-place it elsewhere if another node frees first. A Pending pod *with* a nominated node is thus a preemption-in-progress signature, distinct from ordinary unschedulability.

## kubernetes-L4-02-advanced-scheduling-q08

```yaml
id: kubernetes-L4-02-advanced-scheduling-q08
format: what-breaks
difficulty: 4
tags: [priority-inflation, preemption-storms, governance]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/
last-verified: 2026-09-26
status: verified
```

### Stem

On a saturated multi-team cluster, one team quietly gives all its workloads a PriorityClass of 1,000,000 — above every other team. What breaks?

### Scenario

Cluster utilization sits around 90%; other teams' workloads use modest or no priorities.

### Options

- A) Every scale-up or deploy from that team evicts other teams' pods; displaced controllers recreate victims with nowhere to fit — preemption churn and Pending backlogs cluster-wide
- B) Nothing during normal operation — priority only takes effect when nodes fail, ordering which pods the eviction manager saves first; steady-state scheduling remains strictly first-come-first-served
- C) The apiserver rejects PriorityClass values above 100,000 at admission, so the objects fail validation and the team's pods fall back to the cluster default priority
- D) The scheduler detects the skewed priority distribution and throttles that team's pods in its queue as a fairness penalty, delaying their binding to protect other tenants

### Answer

A

### Why

Priority is a zero-sum weapon on a full cluster: the inflated team wins every contention by evicting others, whose ReplicaSets immediately recreate victims that now have nowhere to go — sustained preemption churn, cold restarts, and SLO damage for everyone else. This is why priority needs governance: user-creatable values cap at 1 billion (system classes sit above 2 billion), but *policy* — quotas per PriorityClass via ResourceQuota scopes, admission rules on who may use which class — is what actually prevents the arms race.

### Why not

- B) Priority drives queue order and preemption at every scheduling decision, not just failure recovery.
- C) No such low ceiling exists; the technical cap (~1e9 for user classes) is far above any sane value, which is exactly the problem.
- D) The scheduler has no fairness backpressure tied to priority abuse; it faithfully executes the incentives it's given.

## kubernetes-L4-02-advanced-scheduling-q09

```yaml
id: kubernetes-L4-02-advanced-scheduling-q09
format: fill-blank
difficulty: 3
tags: [nodename, scheduler-bypass, static-placement]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/#nodename
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the pod-spec field that pins a pod to a specific node while *bypassing the scheduler entirely* — no filters, no scoring, no preemption.

### Code

```yaml
spec:
  ____: worker-2
  containers:
    - name: probe
      image: busybox:1.36
```

### Answer

`nodeName`

### Why

A pre-set `nodeName` means the pod never enters the scheduling queue — the named node's kubelet just tries to run it. All safety checks are skipped: taints ignored (except NoExecute evicting later), resource fit unchecked (the kubelet's admission fails the pod with reason `OutOfcpu`/`OutOfmemory` if it doesn't fit), affinity unread. Legitimate for debugging a specific node; a footgun anywhere else — `nodeSelector`/affinity keep the scheduler in the loop.

## kubernetes-L4-02-advanced-scheduling-q10

```yaml
id: kubernetes-L4-02-advanced-scheduling-q10
format: mcq
difficulty: 4
tags: [pod-affinity, symmetry, anti-affinity-cost]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/#inter-pod-affinity-and-anti-affinity
last-verified: 2026-09-26
status: verified
```

### Stem

The docs warn against required pod anti-affinity in clusters "larger than several hundred nodes". What is the underlying cost?

### Options

- A) Anti-affinity rules consume etcd storage that grows with the square of node count, as the scheduler persists a per-node-pair exclusion record for every rule it evaluates
- B) Inter-pod affinity makes the scheduler cross-check existing pods across every candidate node's topology domain — a much slower computation than node-local filters
- C) kube-proxy must sync anti-affinity state to every node, rebuilding its rule chains whenever a matching pod starts or stops anywhere in the cluster
- D) Each rule requires a dedicated per-node controller pod that reports placement state back to the scheduler, and those reporters saturate the apiserver at scale

### Answer

B

### Why

Node filters (resources, selectors) evaluate a node against the pod in isolation. Inter-pod (anti-)affinity instead asks "what pods run in this node's topology domain, and do their labels match?" — for every feasible node, against potentially every running pod. That's the documented warning that inter-pod affinity requires "substantial amounts of processing". Same functional goal, cheaper machinery: `topologySpreadConstraints` for spreading, which the scheduler computes from pre-aggregated counts.

### Why not

- A) Rules live in pod specs; they add no per-node etcd amplification.
- C) kube-proxy handles Services only; scheduling constraints never reach it.
- D) Scheduling plugins run inside kube-scheduler; no per-node agents exist for affinity.

## kubernetes-L4-02-advanced-scheduling-q11

```yaml
id: kubernetes-L4-02-advanced-scheduling-q11
format: command-recall
difficulty: 3
tags: [kubectl, priorityclass, inspection]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the command that lists all PriorityClasses in the cluster with their integer values — the first step when auditing who could preempt whom.

### Answer

`kubectl get priorityclasses`

Accepted variants: `kubectl get pc` (shortname), `kubectl get priorityclass`. The default table already shows VALUE, GLOBAL-DEFAULT, AGE and PREEMPTIONPOLICY.

### Why

The output includes the two system classes every cluster ships — `system-cluster-critical` (2000000000) and `system-node-critical` (2000001000) — which anchor the top of the hierarchy for control-plane components. An audit compares team classes against these and each other: preemption capability is exactly "my value > your value" (unless preemptionPolicy says Never).

## kubernetes-L4-02-advanced-scheduling-q12

```yaml
id: kubernetes-L4-02-advanced-scheduling-q12
format: order-steps
difficulty: 4
tags: [preemption-flow, scheduling-cycle, internals]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the full sequence when a high-priority pod arrives on a saturated cluster and preemption resolves it.

### Steps

- A) The pod fails the normal scheduling cycle — no feasible node
- B) Preemption simulates victim removal per node and selects the node with the least-damaging viable victim set
- C) Victims are deleted via the API and begin graceful termination; the pod's nominatedNodeName is set
- D) Victims finish terminating, freeing the reserved resources
- E) A subsequent scheduling cycle binds the pod (usually to the nominated node)

### Answer

A, B, C, D, E

### Why

Preemption is strictly a fallback after normal scheduling fails, and it ends with a *nomination*, not a binding — the pod re-enters the queue and schedules only once the victims' grace periods actually release resources. The gap between C and E is why preempting pods sit Pending for tens of seconds (victim `terminationGracePeriodSeconds` bounds it), and why a faster-freeing node can legally steal the pod from its nominated home.
