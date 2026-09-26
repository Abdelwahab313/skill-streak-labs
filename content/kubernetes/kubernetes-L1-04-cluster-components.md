---
lesson: kubernetes-L1-04-cluster-components
title: Cluster components
skill: kubernetes
track: cluster-architecture
level: L1
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Cluster components

## kubernetes-L1-04-cluster-components-q01

```yaml
id: kubernetes-L1-04-cluster-components-q01
format: mcq
difficulty: 1
tags: [kube-apiserver, control-plane]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

Every kubectl command, controller reconciliation and kubelet status report goes through one component — the front end of the control plane. Which one?

### Options

- A) kube-apiserver
- B) kube-controller-manager
- C) kube-scheduler
- D) etcd

### Answer

A

### Why

The kube-apiserver exposes the Kubernetes API and is the sole front end of the control plane: every client — human or component — reads and writes cluster state through it. It's also designed to scale horizontally behind a load balancer.

### Why not

- B) The controller-manager is an API *client* running reconciliation loops, not an entry point.
- C) The scheduler is likewise just another API client that watches and binds Pods.
- D) etcd stores the state but has no Kubernetes API; nothing except the API server should ever talk to it.

## kubernetes-L1-04-cluster-components-q02

```yaml
id: kubernetes-L1-04-cluster-components-q02
format: mcq
difficulty: 2
tags: [etcd, kube-apiserver, control-plane]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

Which component is the only one that communicates directly with etcd?

### Options

- A) kube-controller-manager
- B) kube-apiserver
- C) kube-scheduler
- D) kubelet

### Answer

B

### Why

etcd is the cluster's backing key-value store, and by design only the kube-apiserver reads and writes it; every other component gets state by watching the API. This single choke point is what makes admission control, auth and validation enforceable.

### Why not

- A) Controllers read/write objects via the API server; giving them etcd access would bypass validation entirely.
- C) The scheduler watches Pods and posts bindings through the API, same as any client.
- D) The kubelet is a node-level API client — it never sees etcd.

## kubernetes-L1-04-cluster-components-q03

```yaml
id: kubernetes-L1-04-cluster-components-q03
format: mcq
difficulty: 1
tags: [kube-scheduler, scheduling]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

A new Pod exists in the API but has no node assigned. Which component picks the node it will run on?

### Options

- A) kube-scheduler
- B) kube-apiserver
- C) kube-proxy
- D) kubelet

### Answer

A

### Why

kube-scheduler watches for newly created Pods with no assigned node and selects one for them, weighing resource requests, (anti-)affinity, taints, and policy constraints. It only writes the binding — starting the containers is the kubelet's job.

### Why not

- B) The API server stores and serves the Pod; it makes no scheduling decisions.
- C) kube-proxy is about Service networking, not placement.
- D) The kubelet executes what's assigned to *its* node; it never chooses placements.

## kubernetes-L1-04-cluster-components-q04

```yaml
id: kubernetes-L1-04-cluster-components-q04
format: mcq
difficulty: 2
tags: [kube-proxy, kubelet, node-components]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

Which node component maintains the network rules that make Service virtual IPs actually route to backend Pods?

### Options

- A) The container runtime
- B) cloud-controller-manager
- C) kube-proxy
- D) kubelet

### Answer

C

### Why

kube-proxy runs on each node and programs the packet-forwarding rules (iptables or IPVS/nftables modes) that implement the Service abstraction. It's optional only when a network plugin ships its own replacement (e.g. Cilium's eBPF proxy).

### Why not

- A) The runtime (containerd, CRI-O) starts containers; it knows nothing about ClusterIPs.
- B) cloud-controller-manager provisions cloud load balancers and routes — control-plane side, cloud clusters only.
- D) The kubelet manages containers and Pod lifecycle on the node; it doesn't touch Service routing.

## kubernetes-L1-04-cluster-components-q05

```yaml
id: kubernetes-L1-04-cluster-components-q05
format: what-breaks
difficulty: 2
tags: [kube-scheduler, failure-modes]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

kube-scheduler crashes and stays down for an hour. What is the observable impact?

### Scenario

Workloads were healthy before the crash; during the hour a Deployment is scaled from 3 to 6 replicas.

### Options

- A) All Pods on all nodes stop within minutes, as kubelets need scheduler heartbeats to keep containers running
- B) The 3 new Pods are created but sit in `Pending` with no node assigned; existing Pods keep running
- C) The scale-up is rejected by the API server because no scheduler is registered to place the new replicas
- D) The kubelets elect a temporary scheduler among themselves, the way control-plane components use leader election

### Answer

B

### Why

The scheduler's only job is assigning nodes to new Pods. Running Pods are managed by their node's kubelet and don't depend on the control plane staying perfect; the ReplicaSet controller still creates the Pod objects, which simply queue up unbound (`Pending`, no node) until a scheduler returns.

### Why not

- A) Data-plane workloads survive control-plane component outages — that separation is a core design property.
- C) The API server accepts the spec change fine; nothing validates "a scheduler must be alive".
- D) There is no kubelet-side fallback election; kubelets only run what's bound to them.

## kubernetes-L1-04-cluster-components-q06

```yaml
id: kubernetes-L1-04-cluster-components-q06
format: fill-blank
difficulty: 1
tags: [nodes, kubectl-get]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command that lists every node in the cluster with its Ready/NotReady status.

### Code

```bash
kubectl get ____
```

### Answer

`nodes`

Accepted variants: `node`, `no` (the short name).

### Why

Nodes are cluster-scoped API objects like any other, so `kubectl get nodes` lists them with STATUS, ROLES, AGE and VERSION — the first health check on any cluster.

## kubernetes-L1-04-cluster-components-q07

```yaml
id: kubernetes-L1-04-cluster-components-q07
format: cloze-config
difficulty: 2
tags: [nodename, scheduling, pod-spec]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the field that pins this Pod to node `worker-2` directly — bypassing the scheduler entirely.

### Config

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: pinned
spec:
  ____: worker-2
  containers:
  - name: app
    image: nginx:1.27
```

### Answer

`nodeName`

### Why

Setting `spec.nodeName` pre-binds the Pod, so kube-scheduler never sees it — the named node's kubelet just runs it (and the Pod fails if that node lacks resources or doesn't exist). This is how you *prove* the scheduler's role: it only acts on Pods without a nodeName.

## kubernetes-L1-04-cluster-components-q08

```yaml
id: kubernetes-L1-04-cluster-components-q08
format: fill-blank
difficulty: 1
tags: [kube-system, namespaces, control-plane]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
last-verified: 2026-09-26
status: verified
```

### Stem

On a kubeadm cluster, the control-plane components run as Pods. Complete the namespace where Kubernetes-system objects live.

### Code

```bash
kubectl get pods -n ____
```

### Answer

`kube-system`

### Why

`kube-system` is "the namespace for objects created by the Kubernetes system" — on kubeadm clusters that's where you'll find kube-apiserver, etcd, kube-scheduler, kube-controller-manager, CoreDNS and kube-proxy Pods, making it the first stop for control-plane debugging.

## kubernetes-L1-04-cluster-components-q09

```yaml
id: kubernetes-L1-04-cluster-components-q09
format: mcq
difficulty: 2
tags: [controller-manager, reconciliation, control-plane]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

A node dies and, some time later, its Deployment-managed Pods get replacements created. Which control-plane component ran the loop that noticed the node failure and drove the replacement?

### Options

- A) kubelet
- B) kube-scheduler
- C) kube-apiserver
- D) kube-controller-manager

### Answer

D

### Why

kube-controller-manager hosts the reconciliation loops — the node controller notices unresponsive nodes, and the ReplicaSet controller creates replacement Pods to restore the desired count. Controllers close the gap between desired and actual state; the scheduler then merely places the new Pods.

### Why not

- A) The dead node's kubelet is gone, and kubelets never manage other nodes' workloads.
- B) The scheduler assigns nodes to already-created Pods; it neither watches node health nor creates Pods.
- C) The API server stores state changes but runs no reconciliation logic.

## kubernetes-L1-04-cluster-components-q10

```yaml
id: kubernetes-L1-04-cluster-components-q10
format: order-steps
difficulty: 2
tags: [node-failure, node-controller, self-healing]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

A worker node loses power. Order how the cluster recovers the Deployment-managed Pods that were on it.

### Steps

- A) The node's kubelet heartbeats (node Lease updates) stop arriving
- B) The node controller marks the node `NotReady`
- C) After the eviction timeout, the Pods on the node are marked for deletion
- D) The ReplicaSet controller creates replacement Pods to restore the desired count
- E) kube-scheduler binds the replacements to healthy nodes

### Answer

A, B, C, D, E

### Why

Recovery is a controller relay, not a single actor: missing heartbeats → node marked NotReady by the node controller → pods evicted after a grace period → replica count reconciled by the ReplicaSet controller → placement by the scheduler. Knowing the relay explains why node recovery takes minutes, not seconds, by default.

## kubernetes-L1-04-cluster-components-q11

```yaml
id: kubernetes-L1-04-cluster-components-q11
format: debug-snippet
difficulty: 2
tags: [taints, control-plane, pending-pods]
source: https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/
last-verified: 2026-09-26
status: verified
```

### Stem

On a fresh one-node kubeadm cluster (control-plane node only), your first Pod won't start. Given this transcript, what's the cause?

### Code

```bash
$ kubectl get pods
NAME    READY   STATUS    RESTARTS   AGE
web     0/1     Pending   0          5m
$ kubectl describe pod web | grep FailedScheduling
  Warning  FailedScheduling  5m  default-scheduler  0/1 nodes are available: 1 node(s) had untolerated taint(s). preemption: 0/1 nodes are available: 1 Preemption is not helpful for scheduling.
$ kubectl describe node cp-1 | grep Taints
Taints:             node-role.kubernetes.io/control-plane:NoSchedule
```

### Options

- A) Pods may not run in the `default` namespace on control-plane nodes
- B) The image cannot be pulled on the control-plane node
- C) kube-scheduler is not running on single-node clusters
- D) The control-plane node carries a `NoSchedule` taint that the Pod does not tolerate

### Answer

D

### Why

kubeadm taints control-plane nodes with `node-role.kubernetes.io/control-plane:NoSchedule` so workloads don't land on them. With no other node, every Pod is unschedulable until you add a worker, remove the taint (`kubectl taint nodes <n> node-role.kubernetes.io/control-plane-`), or add a toleration.

### Why not

- A) Namespaces have no relationship to node placement.
- B) Image pull problems show `ImagePullBackOff` *after* scheduling — this Pod never got a node.
- C) The scheduler is clearly running: it evaluated the node and reported the taint; a missing scheduler leaves no FailedScheduling event at all.

## kubernetes-L1-04-cluster-components-q12

```yaml
id: kubernetes-L1-04-cluster-components-q12
format: what-breaks
difficulty: 2
tags: [etcd, failure-modes, control-plane]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

etcd becomes completely unavailable (all members down), but every other component is healthy. What can the cluster still do?

### Scenario

Users keep sending kubectl commands, and existing application Pods are mid-traffic.

### Options

- A) All Pods terminate within the eviction timeout because kubelets can no longer read their specs from the store
- B) Everything continues normally; the API server serves reads and writes from its own watch-cache database
- C) Existing Pods keep serving traffic, but API reads/writes fail — no new state can be stored or changed
- D) Only read-only kubectl commands (`get`, `describe`) keep working indefinitely from the API server's caches

### Answer

C

### Why

etcd is the single backing store for all cluster data; without it the API server cannot persist or reliably serve state, so the control plane is effectively frozen. The data plane, though, is already programmed — kubelets keep containers running and kube-proxy rules stay in place — which is why etcd outages are severe but not instantly customer-visible.

### Why not

- A) Kubelets don't re-read specs to keep containers alive; running workloads don't evaporate.
- B) The API server has caches but no independent database — etcd *is* the database.
- D) Watch caches may briefly serve stale reads, but the API can't guarantee reads without its store — "reads keep working indefinitely" overstates it.
