---
lesson: kubernetes-L2-07-probes-restarts
title: Probes & restart policies
skill: kubernetes
track: troubleshooting
level: L2
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Probes & restart policies

## kubernetes-L2-07-probes-restarts-q01

```yaml
id: kubernetes-L2-07-probes-restarts-q01
format: mcq
difficulty: 2
tags: [liveness, readiness, probe-consequences]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the consequence of a failing *liveness* probe versus a failing *readiness* probe?

### Options

- A) Liveness failure restarts the container; readiness failure removes the pod from Service endpoints without restarting anything
- B) Liveness failure removes the pod from Service endpoints until the probe recovers; readiness failure restarts the container per restartPolicy
- C) Both restart the container — liveness immediately, readiness only after an exponential backoff starting at 10 seconds
- D) Both remove the pod from Service endpoints; a liveness failure additionally deletes the pod object so its controller replaces it

### Answer

A

### Why

The two probes answer different questions: liveness — "is this process beyond recovery?" (kill and restart per restartPolicy); readiness — "can it take traffic *right now*?" (pull it out of EndpointSlices until it passes again). Readiness is reversible and gentle; liveness is destructive and final for that container instance.

### Why not

- B) Inverted — a mixup that turns a busy-but-healthy service into a restart loop.
- C) Readiness never restarts; that's precisely what makes it safe for temporary conditions like warmup or backpressure.
- D) Pod deletion isn't a probe outcome at all; only the container is restarted, in place.

## kubernetes-L2-07-probes-restarts-q02

```yaml
id: kubernetes-L2-07-probes-restarts-q02
format: mcq
difficulty: 3
tags: [startup-probe, slow-start, probe-interaction]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/#define-startup-probes
last-verified: 2026-09-26
status: verified
```

### Stem

A legacy JVM app needs up to 4 minutes to boot, but once running you want tight 10-second liveness checking. What is the designed solution?

### Options

- A) A startup probe with a generous budget — liveness and readiness are suspended until it succeeds, then take over
- B) Set `initialDelaySeconds: 240` on the liveness probe so its first check lands only after the slowest boot completes
- C) Set `restartPolicy: OnFailure` so restarts during the boot window stay cheap and stop once the JVM is up
- D) Move the JVM warmup into an init container, since app-container probes begin only after all init containers complete

### Answer

A

### Why

`startupProbe` exists exactly for slow starters: while it hasn't yet succeeded, the kubelet holds off liveness and readiness checks; e.g. `failureThreshold: 30, periodSeconds: 10` allows up to 300s of boot. After the first success, the tight liveness settings apply — you no longer trade boot tolerance against detection speed.

### Why not

- B) A 240s initialDelay works for boot but permanently couples the two concerns — and pays the full delay even when the app boots in 20s (liveness stays blind that whole window).
- C) restartPolicy tunes what happens *after* failure; it does nothing to stop the premature liveness kills.
- D) Init containers run *before* the app container exists — the JVM warmup happens inside the app container itself, so no probe delay is achieved.

## kubernetes-L2-07-probes-restarts-q03

```yaml
id: kubernetes-L2-07-probes-restarts-q03
format: cloze-config
difficulty: 2
tags: [liveness, httpget, manifests]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/#define-a-liveness-http-request
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the probe mechanism key: this liveness check should issue an HTTP GET against `/healthz` on port 8080.

### Config

```yaml
containers:
  - name: app
    image: registry.example.com/app:2.4
    livenessProbe:
      ____:
        path: /healthz
        port: 8080
      periodSeconds: 10
      failureThreshold: 3
```

### Answer

`httpGet`

### Why

The probe mechanisms are `httpGet`, `tcpSocket`, `exec`, and `grpc`. For httpGet, any status ≥200 and <400 counts as success — so a 302 redirect passes, while 401/500 fail; the check runs from the kubelet on the pod's node.

## kubernetes-L2-07-probes-restarts-q04

```yaml
id: kubernetes-L2-07-probes-restarts-q04
format: predict-output
difficulty: 3
tags: [failure-threshold, probe-timing, detection-time]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/#configure-probes
last-verified: 2026-09-26
status: verified
```

### Stem

A container's liveness probe has `periodSeconds: 10` and `failureThreshold: 3`. The app deadlocks and every probe from then on fails. Roughly how long after the first failed probe does the kubelet initiate the restart?

### Code

```yaml
livenessProbe:
  httpGet: {path: /healthz, port: 8080}
  periodSeconds: 10
  failureThreshold: 3
```

### Answer

About 20 seconds after the first failure (three consecutive failures at 10s spacing: t=0, t=10, t=20) — roughly 30s of total probe-cycle time from the last success.

### Why

The kubelet acts only after `failureThreshold` *consecutive* failures, so worst-case detection is approximately `periodSeconds × failureThreshold` (plus up to `timeoutSeconds` per attempt). This arithmetic is how you budget "how long can a dead pod keep receiving liveness grace" — and why threshold 1 is dangerous: a single slow response kills the container.

## kubernetes-L2-07-probes-restarts-q05

```yaml
id: kubernetes-L2-07-probes-restarts-q05
format: mcq
difficulty: 2
tags: [restart-policy, pods, workloads]
source: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#restart-policy
last-verified: 2026-09-26
status: verified
```

### Stem

Which restartPolicy values does a Deployment's pod template accept?

### Options

- A) `OnFailure` only
- B) Only `Always` — Deployments manage services meant to run forever
- C) `Always`, `OnFailure`, or `Never`
- D) Whatever the container image's HEALTHCHECK specifies

### Answer

B

### Why

The pod-level field offers `Always`/`OnFailure`/`Never`, but each workload controller constrains it: Deployments (via ReplicaSets) require `Always`; Jobs accept `OnFailure` or `Never`. The API rejects a Deployment template saying otherwise — run-to-completion semantics belong to Jobs, not Deployments.

### Why not

- A) `OnFailure` is Job vocabulary; Deployments can't use it at all.
- C) True for a *bare pod*, not for a Deployment's template — the controller narrows the choice.
- D) Docker HEALTHCHECK is ignored by Kubernetes; probes and restartPolicy fully replace it.

## kubernetes-L2-07-probes-restarts-q06

```yaml
id: kubernetes-L2-07-probes-restarts-q06
format: debug-snippet
difficulty: 3
tags: [liveness-misuse, cascading-failure, probe-design]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/
last-verified: 2026-09-26
status: verified
```

### Stem

During a database slowdown, every pod of this healthy-but-waiting API service gets restarted in waves, making the outage worse. What is the design flaw?

### Code

```yaml
livenessProbe:
  httpGet:
    path: /health/deep    # checks DB + cache + downstream API
    port: 8080
  periodSeconds: 5
  failureThreshold: 2
readinessProbe:
  httpGet:
    path: /health/deep
    port: 8080
  periodSeconds: 5
```

### Options

- A) `periodSeconds: 5` fires HTTP checks faster than the app can answer, and the piled-up probe requests themselves overload it into failing
- B) The liveness probe checks external dependencies — a slow DB now kills processes that a restart cannot fix, amplifying the outage
- C) `failureThreshold: 2` is below the API's legal minimum of 3, so the kubelet treats every single failure as immediately fatal
- D) Liveness and readiness must never share a path and port — the kubelet coalesces identical checks, so one failure counts against both probes

### Answer

B

### Why

Liveness must test only what a *restart would cure* — the process's own health, not the dependency graph. Deep dependency checks belong (arguably) in readiness, which merely sheds traffic and self-heals when the DB recovers. Here the DB slowdown fails deep checks fleet-wide → mass container kills → cold caches and connection storms on the still-slow DB — the classic probe-induced cascade.

### Why not

- A) 5s HTTP probes are routine and cheap; frequency isn't the amplifier here.
- C) `failureThreshold` minimum is 1; 2 is legal, merely aggressive.
- D) Sharing a port (even a path) is fine — the *content* of the check is what differs by purpose.

## kubernetes-L2-07-probes-restarts-q07

```yaml
id: kubernetes-L2-07-probes-restarts-q07
format: predict-output
difficulty: 3
tags: [crashloopbackoff, backoff, restarts]
source: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#container-restarts
last-verified: 2026-09-26
status: verified
```

### Stem

A container exits with an error a few seconds after every start (restartPolicy `Always`). After several restarts, what does the STATUS column settle into, and at what cadence does the kubelet retry?

### Code

```bash
kubectl get pod broken-app
```

### Answer

`CrashLoopBackOff` — restart delays double from 10s up to a cap of 5 minutes (10s, 20s, 40s, … 300s), resetting after a container runs cleanly for 10 minutes.

### Why

CrashLoopBackOff is not itself an error — it's the kubelet's exponential backoff *between* restarts of a repeatedly dying container, protecting the node from restart churn. The actionable signal is the container's own exit: `kubectl logs --previous` shows the last crash's output, which is where the real diagnosis lives.

## kubernetes-L2-07-probes-restarts-q08

```yaml
id: kubernetes-L2-07-probes-restarts-q08
format: what-breaks
difficulty: 3
tags: [readiness, endpoints, rollouts]
source: https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/#pod-readiness-gate
last-verified: 2026-09-26
status: verified
```

### Stem

A team ships a Deployment whose containers have *no* readiness probe. The app takes ~30 seconds after process start before it can serve. What breaks during each rolling update?

### Scenario

The Service routes to the Deployment's pods; rolling updates replace pods one batch at a time.

### Options

- A) The rollout deadlocks at the first batch — with no probe Kubernetes cannot determine readiness, so replacement pods never count as available and progress halts
- B) Old pods are kept serving until each new container logs a "ready" line, which the kubelet tails to pace the batches
- C) Nothing — kube-proxy detects the refused connections on new pods and transparently retries each request against another endpoint
- D) A window of errors each rollout — containers count Ready at start, enter Service endpoints immediately, and get traffic 30 seconds before they can serve

### Answer

D

### Why

Without a readiness probe, the default readiness state is Ready as soon as the container is running. Two failures compound: traffic reaches not-yet-serving pods, and the rollout's `maxUnavailable` pacing believes new pods are fine, so it keeps killing old ones — the error window repeats at every batch of every deploy. A readiness probe gating "can serve" closes both holes.

### Why not

- A) The rollout proceeds — too eagerly; that is the problem.
- B) Log lines play no role in readiness; only probes (and readiness gates) do.
- C) kube-proxy programs connection routing, not application-aware retries; refused/failed requests surface to clients.

## kubernetes-L2-07-probes-restarts-q09

```yaml
id: kubernetes-L2-07-probes-restarts-q09
format: fill-blank
difficulty: 2
tags: [exec-probe, probe-mechanisms, manifests]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/#define-a-liveness-command
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the mechanism key for a probe that runs a command inside the container and treats exit code 0 as healthy.

### Code

```yaml
livenessProbe:
  ____:
    command:
      - cat
      - /tmp/healthy
  periodSeconds: 5
```

### Answer

`exec`

### Why

`exec` probes run the command in the container's own environment (not a shell unless you invoke one) and grade purely on exit status: 0 healthy, anything else failing. They fit processes without network endpoints, at the cost of process-spawn overhead per probe tick.

## kubernetes-L2-07-probes-restarts-q10

```yaml
id: kubernetes-L2-07-probes-restarts-q10
format: command-recall
difficulty: 2
tags: [kubectl-logs, previous, crash-diagnosis]
source: https://kubernetes.io/docs/reference/kubectl/generated/kubectl_logs/
last-verified: 2026-09-26
status: verified
```

### Stem

A container keeps crashing and its current logs are empty because it just restarted. Give the command that shows the logs from the *previous*, crashed instance of pod `api-7d4f9`.

### Answer

`kubectl logs api-7d4f9 --previous`

Accepted variants: `-p` short flag; with `-c <container>` for multi-container pods; `-n <ns>` anywhere.

### Why

The kubelet retains the last terminated container's log file; `--previous` reads it instead of the fresh instance's. For crash loops it is *the* diagnostic command — the fatal stack trace is almost always in the dying instance's final lines, which plain `kubectl logs` no longer shows.

## kubernetes-L2-07-probes-restarts-q11

```yaml
id: kubernetes-L2-07-probes-restarts-q11
format: mcq
difficulty: 3
tags: [tcp-probe, grpc-probe, probe-selection]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/
last-verified: 2026-09-26
status: verified
```

### Stem

What does a `tcpSocket` probe actually verify about the target container?

### Options

- A) That the port appears in the container's `ports` list — undeclared ports fail the probe before a connection is even attempted
- B) That the application completes a valid protocol-level handshake — an initial banner or greeting beyond the raw TCP accept
- C) Only that the port accepts a TCP connection — nothing about whether the application behind it behaves correctly
- D) That a payload the kubelet writes to the socket is echoed back intact within `timeoutSeconds`

### Answer

C

### Why

The kubelet opens a connection to the port; success means the socket accepted, and the connection is closed. A deadlocked app whose listener thread survives passes forever. It's the right tool for non-HTTP protocols where connectability *is* the contract (or as a cheap readiness floor); when the server speaks gRPC, the native `grpc` probe checks the standard health service instead.

### Why not

- A) The `ports` list is documentation; probes connect to whatever port they name, declared or not.
- B) No protocol bytes are exchanged beyond the TCP handshake.
- D) No echo or payload check exists in the mechanism.

## kubernetes-L2-07-probes-restarts-q12

```yaml
id: kubernetes-L2-07-probes-restarts-q12
format: order-steps
difficulty: 3
tags: [probe-lifecycle, startup-flow, endpoints]
source: https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod defines startup, readiness, and liveness probes. Order the events from container start to the pod receiving Service traffic.

### Steps

- A) The container process starts; startup probe attempts begin
- B) The startup probe succeeds, ending its window
- C) Liveness and readiness probes begin their periodic cycles
- D) The readiness probe passes; the pod's Ready condition flips to True
- E) The pod's IP appears as a ready endpoint and Service traffic arrives

### Answer

A, B, C, D, E

### Why

The startup probe holds an exclusive lock on the health-checking phase — the other two probes are disabled until it passes (or it exhausts its threshold and the container is killed). Only then do liveness (keep-alive) and readiness (traffic gate) run in parallel, and only a passing readiness check propagates through the Ready condition into EndpointSlices. Knowing the sequence tells you which probe to blame from *when* a pod stalls: never Ready at all (startup/readiness) vs. restarting after being fine (liveness).
