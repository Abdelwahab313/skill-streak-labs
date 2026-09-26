---
lesson: kubernetes-L1-01-pods-basics
title: Pods & containers
skill: kubernetes
track: workloads-scheduling
level: L1
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Pods & containers

## kubernetes-L1-01-pods-basics-q01

```yaml
id: kubernetes-L1-01-pods-basics-q01
format: mcq
difficulty: 1
tags: [pods, objects]
source: https://kubernetes.io/docs/concepts/workloads/pods/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the smallest deployable compute unit you can create and manage in Kubernetes?

### Options

- A) A ReplicaSet
- B) A Pod
- C) A container
- D) A Deployment

### Answer

B

### Why

Per the docs, "_Pods_ are the smallest deployable units of computing that you can create and manage in Kubernetes." A Pod is a group of one or more containers with shared storage and network, always co-located and co-scheduled. Containers only exist inside Pods; the API never schedules a bare container.

### Why not

- A) A ReplicaSet keeps a set of Pods running; it is a management layer, not the deployable unit itself.
- C) Containers are what Pods run, but Kubernetes never schedules a container directly — the Docker-first mental model carried over.
- D) A Deployment is a controller *above* Pods; it manages ReplicaSets, which manage Pods.

## kubernetes-L1-01-pods-basics-q02

```yaml
id: kubernetes-L1-01-pods-basics-q02
format: mcq
difficulty: 2
tags: [pods, networking, multi-container]
source: https://kubernetes.io/docs/concepts/workloads/pods/
last-verified: 2026-09-26
status: verified
```

### Stem

Two containers run in the same Pod. Container A serves on port 8080. How does container B reach it?

### Options

- A) `http://<pod-name>:8080`
- B) Only through a Service that selects the Pod
- C) `http://localhost:8080`
- D) `http://<container-a-name>:8080`

### Answer

C

### Why

Containers in a Pod share the same network namespace — one IP, one port space. Sidecars therefore talk to each other over `localhost`; that shared context is the whole point of co-locating containers in one Pod.

### Why not

- A) Pod names are not DNS names for intra-pod traffic; treating them as hostnames imports the Docker Compose service-name model.
- B) A Service is for traffic *between* Pods; requiring one intra-pod is the "everything needs a Service" misconception.
- D) Container names are metadata for kubectl (`-c`), not resolvable hostnames.

## kubernetes-L1-01-pods-basics-q03

```yaml
id: kubernetes-L1-01-pods-basics-q03
format: cloze-config
difficulty: 1
tags: [pods, manifests, api-version]
source: https://kubernetes.io/docs/concepts/workloads/pods/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the minimal Pod manifest so it is accepted by the API server.

### Config

```yaml
apiVersion: ____
kind: Pod
metadata:
  name: nginx
spec:
  containers:
  - name: nginx
    image: nginx:1.27
```

### Answer

`v1` (Pods live in the core API group; no `apps/v1` prefix)

### Why

Pod is a core-group resource, so its `apiVersion` is bare `v1`. Workload controllers (Deployment, ReplicaSet, StatefulSet) live in `apps/v1` — the two get swapped constantly.

## kubernetes-L1-01-pods-basics-q04

```yaml
id: kubernetes-L1-01-pods-basics-q04
format: what-breaks
difficulty: 2
tags: [init-containers, pod-lifecycle]
source: https://kubernetes.io/docs/concepts/workloads/pods/init-containers/
last-verified: 2026-09-26
status: verified
```

### Stem

A Pod with `restartPolicy: Always` has one init container and one app container. The init container exits with code 1 every time. What happens?

### Scenario

The init container's script points at a config server that is down, so it always fails.

### Options

- A) The kubelet restarts the init container repeatedly with backoff; the app container never starts
- B) The scheduler moves the Pod to another node to retry
- C) The app container starts anyway after the init container's first failure
- D) The Pod immediately moves to phase `Failed`

### Answer

A

### Why

Init containers must run to successful completion, in order, before any app container starts. With `restartPolicy: Always` (treated as OnFailure for init containers), the kubelet retries the failing init container with exponential backoff — the Pod sits in `Init:CrashLoopBackOff` and the app never launches.

### Why not

- B) Scheduling is one-shot: a Pod is bound to its node and is never rescheduled by the scheduler.
- C) Init success is a hard gate, not best-effort — believing it is advisory is the misconception this tests.
- D) `Failed` requires restartPolicy `Never`; with `Always` the kubelet keeps retrying in place.

## kubernetes-L1-01-pods-basics-q05

```yaml
id: kubernetes-L1-01-pods-basics-q05
format: command-recall
difficulty: 1
tags: [kubectl-run, pods]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that creates a single Pod named `nginx` running the `nginx` image (imperatively, no manifest file).

### Answer

`kubectl run nginx --image=nginx`

Accepted variants: any image tag (e.g. `--image=nginx:1.27`); `--image nginx` (space instead of `=`).

### Why

`kubectl run` is the imperative single-Pod generator. It stopped generating Deployments in kubectl 1.18 — `kubectl create deployment` is the command for that; conflating the two is the classic post-1.18 confusion.

## kubernetes-L1-01-pods-basics-q06

```yaml
id: kubernetes-L1-01-pods-basics-q06
format: mcq
difficulty: 2
tags: [restart-policy, pod-lifecycle]
source: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
last-verified: 2026-09-26
status: verified
```

### Stem

A Pod spec omits `restartPolicy`. Which value does the API server default it to?

### Options

- A) `Always`
- B) `Never`
- C) `CrashLoopBackOff`
- D) `OnFailure`

### Answer

A

### Why

`restartPolicy` defaults to `Always`: the kubelet restarts exited containers regardless of exit code, with exponential backoff (10s, 20s, 40s… capped at 300s). This is also the only value a Deployment's Pod template accepts.

### Why not

- B) `Never` is valid but opt-in; it is what leaves failed Pods visible in phase `Failed`.
- C) `CrashLoopBackOff` is a waiting-state *reason* shown in `kubectl get pods`, not a policy value.
- D) `OnFailure` is the sensible default for Jobs and what people *expect* the global default to be — but it must be set explicitly.

## kubernetes-L1-01-pods-basics-q07

```yaml
id: kubernetes-L1-01-pods-basics-q07
format: mcq
difficulty: 2
tags: [pod-phases, pod-lifecycle]
source: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
last-verified: 2026-09-26
status: verified
```

### Stem

A Pod has been accepted by the cluster and bound to a node, but the node is still downloading its container image. Which phase does the Pod report?

### Options

- A) `Waiting`
- B) `Pending`
- C) `Running`
- D) `ContainerCreating`

### Answer

B

### Why

`Pending` covers everything from acceptance until all containers are set up — including time waiting to be scheduled *and* time downloading images over the network. `Running` requires all containers created and at least one running or starting.

### Why not

- A) `Waiting` is a *container* state, not a Pod phase — the two ladders get merged in people's heads.
- C) `Running` starts only after container creation completes; image pull happens before that line.
- D) `ContainerCreating` is a status *reason* kubectl displays, not one of the five phases (Pending, Running, Succeeded, Failed, Unknown).

## kubernetes-L1-01-pods-basics-q08

```yaml
id: kubernetes-L1-01-pods-basics-q08
format: debug-snippet
difficulty: 2
tags: [manifests, restart-policy, pod-spec]
source: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
last-verified: 2026-09-26
status: verified
```

### Stem

`kubectl apply -f pod.yaml` rejects this manifest with a validation error. What is wrong?

### Code

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: batch-runner
spec:
  restartPolicy: OnFailure
  containers:
  - image: busybox:1.36
    command: ["sh", "-c", "do-work"]
```

### Options

- A) `kind: Pod` requires `apiVersion: apps/v1`, the same API group as Deployments and ReplicaSets
- B) `command` must be written as `entrypoint` for busybox images, mirroring the Dockerfile ENTRYPOINT
- C) Every container entry needs a `name`; an unnamed one fails with `Required value`
- D) `restartPolicy: OnFailure` is reserved for Jobs; a bare Pod accepts only `Always` or `Never`

### Answer

C

### Why

`name` is required on every container: kubectl, logs, probes and status all address containers by name, so the API server rejects the Pod with `spec.containers[0].name: Required value`. Nothing else here is wrong — `OnFailure` is a valid Pod-level policy.

### Why not

- A) Pods are core-group `v1`; `apps/v1` is for controllers.
- B) `command` is exactly right — it overrides the image entrypoint; `entrypoint` is Docker Compose vocabulary.
- D) `OnFailure` is valid on any Pod; Jobs merely forbid `Always`, which is where the belief comes from.

## kubernetes-L1-01-pods-basics-q09

```yaml
id: kubernetes-L1-01-pods-basics-q09
format: mcq
difficulty: 2
tags: [bare-pods, controllers, node-failure]
source: https://kubernetes.io/docs/concepts/workloads/pods/
last-verified: 2026-09-26
status: verified
```

### Stem

A bare Pod (created directly, no controller) is running on a node that permanently dies. What happens to that workload?

### Options

- A) The Pod restarts on the same node once the node object is deleted
- B) The scheduler re-binds the Pod to a healthy node
- C) The kubelet on another node adopts and restarts it
- D) It is gone — nothing recreates it until a human or controller does

### Answer

D

### Why

Pods are not self-healing across nodes: scheduling is a one-time binding, and only a controller (Deployment, StatefulSet, Job…) creates replacement Pods. This is exactly why the docs say to create Pods via workload resources rather than directly.

### Why not

- A) `restartPolicy` restarts *containers* on the same node — with the node dead there is no kubelet left to do anything.
- B) The scheduler binds each Pod once; it never migrates or re-binds existing Pods.
- C) Kubelets manage only the Pods bound to their own node; there is no adoption protocol.

## kubernetes-L1-01-pods-basics-q10

```yaml
id: kubernetes-L1-01-pods-basics-q10
format: order-steps
difficulty: 2
tags: [pod-lifecycle, scheduling, kubelet]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps that take a `kubectl apply` of a Pod manifest to a running container.

### Steps

- A) kube-apiserver validates the Pod and persists it to etcd
- B) kube-scheduler notices the unbound Pod and binds it to a node
- C) The kubelet on that node sees the assignment and has the container runtime create the Pod sandbox
- D) The runtime pulls the app image, starts the app container, and the kubelet reports status back
- E) Init containers (if any) run to completion

### Answer

A, B, C, E, D

### Why

Everything flows through the API server first; the scheduler only picks a node (it never starts anything); the node's kubelet has the runtime set up the Pod sandbox, runs init containers to completion, and only then pulls and starts app containers and reports status. Knowing "scheduler decides, kubelet executes" is the core mental model.

## kubernetes-L1-01-pods-basics-q11

```yaml
id: kubernetes-L1-01-pods-basics-q11
format: cloze-config
difficulty: 2
tags: [volumes, emptydir, multi-container]
source: https://kubernetes.io/docs/concepts/storage/volumes/#emptydir
last-verified: 2026-09-26
status: verified
```

### Stem

Two containers in this Pod share a scratch directory that should exist for the Pod's lifetime and vanish when the Pod is deleted. Complete the volume type.

### Config

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: writer-reader
spec:
  containers:
  - name: writer
    image: busybox:1.36
    volumeMounts:
    - name: scratch
      mountPath: /out
  - name: reader
    image: busybox:1.36
    volumeMounts:
    - name: scratch
      mountPath: /in
  volumes:
  - name: scratch
    ____: {}
```

### Answer

`emptyDir`

### Why

`emptyDir` is created empty when the Pod is assigned to a node, is shared by all containers in the Pod, and is deleted with the Pod — the canonical intra-Pod scratch space. `hostPath` would outlive the Pod and pin data to one node; a PVC would persist beyond the Pod.

## kubernetes-L1-01-pods-basics-q12

```yaml
id: kubernetes-L1-01-pods-basics-q12
format: fill-blank
difficulty: 2
tags: [kubectl-get, output-formats]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so the pod listing also shows each Pod's IP and the node it runs on.

### Code

```bash
kubectl get pods -o ____
```

### Answer

`wide`

Accepted variants: `--output=wide` in place of `-o wide`.

### Why

`-o wide` extends the table with IP, NODE, NOMINATED NODE and READINESS GATES columns — the fastest way to answer "where is this Pod and what's its IP" without `describe` or `-o yaml`.
