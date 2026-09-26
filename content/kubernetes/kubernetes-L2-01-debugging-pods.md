---
lesson: kubernetes-L2-01-debugging-pods
title: Debugging pods
skill: kubernetes
track: troubleshooting
level: L2
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Debugging pods

## kubernetes-L2-01-debugging-pods-q01

```yaml
id: kubernetes-L2-01-debugging-pods-q01
format: debug-snippet
difficulty: 2
tags: [imagepullbackoff, images, events]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

Given this transcript, what is the root cause?

### Code

```bash
$ kubectl get pods
NAME    READY   STATUS             RESTARTS   AGE
web     0/1     ImagePullBackOff   0          4m
$ kubectl describe pod web | grep "Failed to pull"
  Warning  Failed  22s (x2 over 39s)  kubelet  Failed to pull image "ngnix:1.27": ...
  pull access denied, repository does not exist or may require authorization:
  server message: insufficient_scope: authorization failed
```

### Options

- A) The image name is misspelled (`ngnix` instead of `nginx`), so the registry has no such repository
- B) The pod's serviceAccount carries no `imagePullSecrets`, so the registry rejects the pull as unauthorized
- C) The kubelet's on-node image cache is corrupted, so containerd rejects the pulled layers at unpack time
- D) The node has no outbound network route to any registry, so every pull attempt from it times out

### Answer

A

### Why

`ImagePullBackOff` means the kubelet keeps failing to pull and is backing off between retries; the event text names the failing reference. Docker Hub answers a pull for a nonexistent repository with the same "pull access denied … may require authorization" text it uses for private repos, so the typo'd name (`ngnix`) is the thing to check first — fix the image field, not the infrastructure.

### Why not

- B) Private-image auth is configured via `imagePullSecrets`, and the error would persist for the *correct* name — the typo is staring at you first.
- C) Cache corruption is vanishingly rare and wouldn't produce a not-found response from the registry.
- D) Registry-unreachable failures surface as network/timeout errors, not "repository does not exist".

## kubernetes-L2-01-debugging-pods-q02

```yaml
id: kubernetes-L2-01-debugging-pods-q02
format: command-recall
difficulty: 2
tags: [kubectl-logs, previous, crashes]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

A container keeps crashing and its fresh instance has no useful logs yet. Give the command that shows the logs of the *previous*, crashed instance of pod `api`.

### Answer

`kubectl logs api --previous`

Accepted variants: `-p` short flag; adding `-c <container>` for multi-container pods.

### Why

The kubelet keeps the last terminated container's log around; `--previous` reads it. Without the flag you see only the current (often just-restarted, near-empty) log — the crash evidence lives in the previous instance.

## kubernetes-L2-01-debugging-pods-q03

```yaml
id: kubernetes-L2-01-debugging-pods-q03
format: mcq
difficulty: 2
tags: [crashloopbackoff, restarts, backoff]
source: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod shows `CrashLoopBackOff` with 8 restarts. What exactly is happening?

### Options

- A) The liveness probe endpoint is returning HTTP 500, so the kubelet kills the container each time `failureThreshold` consecutive probes fail
- B) The container starts, exits (crash or error), and the kubelet is waiting an exponentially growing delay before the next restart
- C) The scheduler keeps moving the pod between nodes in a loop, and each placement on a fresh node counts as one restart
- D) The container never starts because its image can't be pulled, and each failed pull attempt increments RESTARTS

### Answer

B

### Why

`CrashLoopBackOff` is a *waiting* state between restarts: the container repeatedly terminates, and the kubelet backs off 10s, 20s, 40s… capped at 300s (reset after 10 minutes of successful running). The fix is always about *why the process exits* — check `logs --previous` and the exit code.

### Why not

- A) A failing liveness probe *can* cause restarts, but so can any non-zero exit — equating the status with probes specifically is the misconception (and probe kills show `Killing` events).
- C) Pods are never rescheduled; the loop happens on one node, restart by restart.
- D) Pull failures have their own states: `ErrImagePull`/`ImagePullBackOff` — the container in a crash loop *did* start.

## kubernetes-L2-01-debugging-pods-q04

```yaml
id: kubernetes-L2-01-debugging-pods-q04
format: command-recall
difficulty: 3
tags: [kubectl-debug, ephemeral-containers]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

Pod `web` is running a minimal image with no shell. Give the command that attaches an interactive busybox *ephemeral container* to it, sharing the process namespace of its container `app`.

### Answer

`kubectl debug -it web --image=busybox --target=app`

Accepted variants: any debug image (e.g. `busybox:1.36`); flag order variations; `--target app`.

### Why

`kubectl debug` injects an EphemeralContainer into the running pod — no restart, no spec edit. `--target=app` joins the app container's process namespace so you can see its processes; `-it` gives you the interactive shell the distroless image lacks.

## kubernetes-L2-01-debugging-pods-q05

```yaml
id: kubernetes-L2-01-debugging-pods-q05
format: mcq
difficulty: 3
tags: [distroless, kubectl-exec, ephemeral-containers]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

`kubectl exec -it api -- sh` fails with `exec: "sh": executable file not found`. The pod must keep running untouched. What is the right way in?

### Options

- A) `kubectl cp` a static busybox binary into the container, then exec it
- B) `kubectl attach` to the main process
- C) `kubectl debug` — add an ephemeral debug container with its own tooling image
- D) Rebuild the image with a shell and roll the Deployment

### Answer

C

### Why

The image is distroless — there is no shell to exec. Ephemeral containers exist precisely for this: `kubectl debug -it api --image=busybox --target=<container>` brings the tools with it while the workload keeps running unmodified.

### Why not

- A) `kubectl cp` itself depends on `tar` existing in the container — distroless images lack that too.
- B) `attach` connects your terminal to the existing process's stdio; it grants no shell and no new tooling.
- D) Works eventually, but restarts the workload and destroys the live state you're debugging — the stem forbids touching it.

## kubernetes-L2-01-debugging-pods-q06

```yaml
id: kubernetes-L2-01-debugging-pods-q06
format: debug-snippet
difficulty: 3
tags: [pending, failedscheduling, resources]
source: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
last-verified: 2026-09-26
status: verified
```

### Stem

This pod has been `Pending` for 20 minutes. What is the cause?

### Code

```bash
$ kubectl describe pod trainer | tail -2
Warning  FailedScheduling  ...  0/4 nodes are available:
4 Insufficient cpu. preemption: 0/4 nodes are available: ...
$ kubectl get pod trainer -o jsonpath='{.spec.containers[0].resources.requests}'
{"cpu":"16","memory":"2Gi"}
```

### Options

- A) The CPU *request* (16 cores) exceeds what any node can offer, so the scheduler can place it nowhere
- B) The image is too large for the nodes' disks, so kubelets report DiskPressure before the layers unpack
- C) The container is using more CPU than its limit, so the CFS quota is throttling it into a startup stall
- D) A liveness probe is failing during scheduling, so the kubelet won't admit the pod until the probe passes

### Answer

A

### Why

The scheduler places pods by *requests*, and `Insufficient cpu` across 0/4 nodes means no node has 16 allocatable cores free. The pod isn't running at all — this is a placement failure, fixed by lowering the request or adding bigger nodes.

### Why not

- B) Disk pressure produces different events (and usually taints); the event names cpu explicitly.
- C) Throttling only applies to *running* containers exceeding CPU limits; a Pending pod consumes nothing.
- D) Probes don't exist until containers start — nothing probes a Pending pod.

## kubernetes-L2-01-debugging-pods-q07

```yaml
id: kubernetes-L2-01-debugging-pods-q07
format: what-breaks
difficulty: 2
tags: [readiness, endpoints, ready-column]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod shows `STATUS Running` but `READY 0/1`, and has for an hour. What is the traffic-level consequence?

### Scenario

The pod backs a Service; its readiness probe hits `/healthz`, which depends on a database that is down.

### Options

- A) The pod is evicted and rescheduled to another node
- B) Traffic still reaches the pod, but it is deprioritized by kube-proxy
- C) The pod receives no Service traffic — it is excluded from the EndpointSlices until the probe passes
- D) The pod is restarted once `failureThreshold` is hit

### Answer

C

### Why

Readiness failure has exactly one consequence: the pod is marked NotReady and removed from Service endpoints — the process keeps running untouched. That's the deliberate design: a dependency outage drains traffic without restart-storms (which is why "restart on not-ready" belongs to *liveness*, and conflating them causes cascading failures).

### Why not

- A) Probes never trigger eviction or rescheduling.
- B) Endpoint membership is binary — kube-proxy has no "deprioritized" tier for unready pods (ignoring explicit traffic-policy edge cases).
- D) Restarts are the *liveness* probe's consequence; readiness never kills anything.

## kubernetes-L2-01-debugging-pods-q08

```yaml
id: kubernetes-L2-01-debugging-pods-q08
format: order-steps
difficulty: 2
tags: [triage, workflow, troubleshooting]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

Order these steps into the standard cheapest-first triage of a crashing pod.

### Steps

- A) `kubectl get pods` — read STATUS, READY and RESTARTS
- B) `kubectl describe pod` — read state, last state, exit code and Events
- C) `kubectl logs --previous` — read the crashed instance's output
- D) `kubectl debug` — attach an ephemeral container to poke at the live pod
- E) Reproduce with a modified pod copy (`kubectl debug --copy-to`)

### Answer

A, B, C, D, E

### Why

Triage goes from cheap, read-only observations to intrusive tools: status shape narrows the failure class, describe/Events explain what Kubernetes did, previous logs explain what the app did, and only then do you reach for interactive debugging or a mutated pod copy. Jumping straight to exec/debug skips the evidence that usually already names the cause.

## kubernetes-L2-01-debugging-pods-q09

```yaml
id: kubernetes-L2-01-debugging-pods-q09
format: predict-output
difficulty: 3
tags: [oomkilled, exit-codes, memory-limits]
source: https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
last-verified: 2026-09-26
status: verified
```

### Stem

A container exceeded its memory limit and was OOM-killed, then restarted. What number does this print?

### Code

```bash
kubectl get pod web -o \
  jsonpath='{.status.containerStatuses[0].lastState.terminated.exitCode}'
```

### Answer

`137`

### Why

Memory limits are enforced by kernel OOM kills — the process receives SIGKILL (signal 9), and container exit codes for fatal signals are 128 + signal, hence 137. Seeing 137 with reason `OOMKilled` in `lastState.terminated` is the definitive memory-limit signature.

## kubernetes-L2-01-debugging-pods-q10

```yaml
id: kubernetes-L2-01-debugging-pods-q10
format: fill-blank
difficulty: 3
tags: [kubectl-debug, node-debugging]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

You start a node debugging session. Complete the path where the node's root filesystem is mounted inside the debug pod.

### Code

```bash
kubectl debug node/worker-1 -it --image=ubuntu
# inside the debug session, inspect the node's own files:
ls ____/var/log
```

### Answer

`/host`

### Why

`kubectl debug node/...` runs a pod on the target node in the host IPC, network and PID namespaces with the node's root filesystem mounted at `/host` — so kubelet logs, containerd state and node configs are reachable without SSH. The pod is not privileged unless you pass `--profile=sysadmin`; delete it afterwards.

## kubernetes-L2-01-debugging-pods-q11

```yaml
id: kubernetes-L2-01-debugging-pods-q11
format: mcq
difficulty: 2
tags: [events, diagnostics]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

Reasons like `FailedScheduling`, `BackOff`, `Unhealthy` and `FailedMount` are recorded on which Kubernetes mechanism?

### Options

- A) Container logs, read with `kubectl logs --all-containers --timestamps=true`
- B) The kubelet's audit log under `/var/log/kubernetes/audit/` on each node
- C) Pod annotations under the `kubernetes.io/` prefix, shown by `describe`
- D) Events (visible via `kubectl describe` or `kubectl get events`)

### Answer

D

### Why

Components (scheduler, kubelet, controllers) emit Event objects describing what they did to a resource and why it failed; `describe` shows them attached to the object. Events are the cluster's own narration — application logs can't tell you why scheduling or mounting failed.

### Why not

- A) Logs are the *application's* stdout; a pod that never started has none.
- B) Audit logs record API requests for security review, not scheduling or probe outcomes — and they're not visible via kubectl.
- C) Annotations are user/tool metadata, written deliberately, not a failure feed.

## kubernetes-L2-01-debugging-pods-q12

```yaml
id: kubernetes-L2-01-debugging-pods-q12
format: mcq
difficulty: 3
tags: [kubectl-debug, copy-to, pod-copies]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

What does `kubectl debug web --copy-to=web-debug --set-image=app=busybox` do?

### Options

- A) Moves pod `web` into a dedicated debug namespace where it runs with elevated privileges and a relaxed Pod Security admission profile for the session
- B) Creates a *copy* of pod `web` named `web-debug` with the `app` container's image swapped to busybox, leaving the original pod untouched
- C) Replaces the `app` container's image in the running `web` pod in place, restarting only that container with the busybox image
- D) Snapshots `web`'s container filesystem into a new PersistentVolume that can be mounted read-only from another pod

### Answer

B

### Why

`--copy-to` builds a modified clone for experimentation — change images (`--set-image`), the command, or add `--share-processes` — while production `web` keeps serving. It's the safe way to test "what if this container ran with different contents" without touching the original.

### Why not

- A) Namespaces and privileges are unchanged; the copy lands in the same namespace.
- C) In-place image changes would be a Deployment update; `--copy-to` explicitly avoids mutating the source pod.
- D) Nothing about `kubectl debug` snapshots volumes or filesystems.
