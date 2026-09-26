---
lesson: kubernetes-L1-02-deployments-services
title: Deployments & Services
skill: kubernetes
track: workloads-scheduling
level: L1
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Deployments & Services

## kubernetes-L1-02-deployments-services-q01

```yaml
id: kubernetes-L1-02-deployments-services-q01
format: mcq
difficulty: 1
tags: [deployments, controllers, replication]
source: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
last-verified: 2026-09-26
status: verified
```

### Stem

You need three identical replicas of a stateless web app, with rolling updates when the image changes. Which resource do you create?

### Options

- A) A Service with `replicas: 3`
- B) Three Pods with the same labels
- C) A ReplicaSet
- D) A Deployment

### Answer

D

### Why

A Deployment declaratively manages ReplicaSets, which in turn keep the desired Pod count running — and the Deployment layer is what adds rollout/rollback semantics. The docs explicitly recommend Deployments over managing ReplicaSets or Pods directly.

### Why not

- A) A Service routes traffic; it has no `replicas` field and runs nothing.
- B) Bare Pods are not recreated on node failure and have no update story.
- C) A ReplicaSet keeps replicas alive but has no rolling-update orchestration — the exact gap Deployments fill.

## kubernetes-L1-02-deployments-services-q02

```yaml
id: kubernetes-L1-02-deployments-services-q02
format: cloze-config
difficulty: 1
tags: [deployments, api-version, manifests]
source: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the `apiVersion` so this Deployment manifest is valid.

### Config

```yaml
apiVersion: ____
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
      - name: web
        image: nginx:1.27
```

### Answer

`apps/v1`

### Why

Workload controllers (Deployment, ReplicaSet, StatefulSet, DaemonSet) live in the `apps` API group, so `apps/v1`. Bare `v1` is the core group — Pods, Services, ConfigMaps — and the two are the most common apiVersion mix-up.

## kubernetes-L1-02-deployments-services-q03

```yaml
id: kubernetes-L1-02-deployments-services-q03
format: mcq
difficulty: 2
tags: [services, service-types]
source: https://kubernetes.io/docs/concepts/services-networking/service/
last-verified: 2026-09-26
status: verified
```

### Stem

A Service manifest omits the `type` field. Which type does it get?

### Options

- A) `ClusterIP`
- B) `NodePort`
- C) `ExternalName`
- D) `LoadBalancer`

### Answer

A

### Why

`ClusterIP` is the default: the Service gets a cluster-internal virtual IP reachable only from inside the cluster. The other types build outward from it — NodePort adds a per-node port, LoadBalancer adds a cloud LB on top of a NodePort.

### Why not

- B) NodePort must be requested explicitly; assuming external reachability by default is the misconception.
- C) ExternalName is the special CNAME-style type for pointing at a DNS name outside the cluster.
- D) LoadBalancer is opt-in and needs a cloud (or bare-metal LB) integration to do anything.

## kubernetes-L1-02-deployments-services-q04

```yaml
id: kubernetes-L1-02-deployments-services-q04
format: mcq
difficulty: 2
tags: [services, ports, target-port]
source: https://kubernetes.io/docs/concepts/services-networking/service/
last-verified: 2026-09-26
status: verified
```

### Stem

A Service spec sets `port: 80` and no `targetPort`. Which port on the backend Pods receives the traffic?

### Options

- A) The container's first declared `containerPort`, read from the Pod spec
- B) Port 80 — `targetPort` defaults to the value of `port`
- C) A port auto-allocated from the 30000–32767 range, like a NodePort
- D) Port 8080 — the port application frameworks conventionally serve on

### Answer

B

### Why

"By default and for convenience, the `targetPort` is set to the same value as the `port` field." `port` is where the Service listens on its cluster IP; `targetPort` is where Pods receive it — omit it and they coincide.

### Why not

- A) `containerPort` is documentation-only metadata; Services never read it for defaulting (named ports must be referenced explicitly).
- C) 30000–32767 is the NodePort allocation range — a different field entirely.
- D) There is no convention-based defaulting; that's wishful Spring Boot memory.

## kubernetes-L1-02-deployments-services-q05

```yaml
id: kubernetes-L1-02-deployments-services-q05
format: debug-snippet
difficulty: 2
tags: [deployments, selectors, labels]
source: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
last-verified: 2026-09-26
status: verified
```

### Stem

The API server rejects this Deployment with an error ending ``: `selector` does not match template `labels` ``. What is the fix?

### Code

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api
  template:
    metadata:
      labels:
        app: api-server
    spec:
      containers:
      - name: api
        image: registry.example.com/api:2.4
```

### Options

- A) Change `matchLabels` to `matchNames` so the selector matches Pods by name rather than by label
- B) Remove the `selector` block — Deployments infer it from the template's labels automatically
- C) Make `template.metadata.labels` equal to `selector.matchLabels` (e.g. `app: api` in both)
- D) Move `labels` from `template.metadata` up to the Deployment's top-level `metadata` block

### Answer

C

### Why

`spec.selector` is required in `apps/v1` and must select the Pods the template produces, otherwise the Deployment would create Pods it can't manage — the API server rejects the mismatch at admission. Here `app: api` ≠ `app: api-server`.

### Why not

- A) `matchNames` does not exist; the fields are `matchLabels` and `matchExpressions`.
- B) Selector defaulting from template labels ended with `extensions/v1beta1` and `apps/v1beta1`; in `apps/v1` the field is mandatory.
- D) Top-level `metadata.labels` labels the Deployment object itself — the selector matches *Pod* labels from the template.

## kubernetes-L1-02-deployments-services-q06

```yaml
id: kubernetes-L1-02-deployments-services-q06
format: command-recall
difficulty: 2
tags: [kubectl-scale, deployments]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that scales the existing Deployment `web` to 5 replicas.

### Answer

`kubectl scale deployment web --replicas=5`

Accepted variants: `kubectl scale deployment/web --replicas=5`; `--replicas 5`; adding `-n <namespace>`.

### Why

`kubectl scale` patches `.spec.replicas` on the controller. Scaling acts on the Deployment (or ReplicaSet/StatefulSet), never on Pods — you cannot `kubectl scale pod`.

## kubernetes-L1-02-deployments-services-q07

```yaml
id: kubernetes-L1-02-deployments-services-q07
format: command-recall
difficulty: 2
tags: [rollout, rollback, deployments]
source: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
last-verified: 2026-09-26
status: verified
```

### Stem

A just-deployed image is broken. Give the kubectl command that rolls the Deployment `web` back to its previous revision.

### Answer

`kubectl rollout undo deployment/web`

Accepted variants: `kubectl rollout undo deployment web`; adding `--to-revision=<n>` for a specific revision; adding `-n <namespace>`.

### Why

`rollout undo` re-applies the previous revision's Pod template by scaling the old ReplicaSet back up — this is why Deployments keep old ReplicaSets around (`revisionHistoryLimit`, default 10). `rollout history` lists the revisions if you need a specific one.

## kubernetes-L1-02-deployments-services-q08

```yaml
id: kubernetes-L1-02-deployments-services-q08
format: mcq
difficulty: 2
tags: [nodeport, services, ports]
source: https://kubernetes.io/docs/concepts/services-networking/service/
last-verified: 2026-09-26
status: verified
```

### Stem

You create a `type: NodePort` Service without specifying `nodePort`. From which range does the control plane allocate the port?

### Options

- A) 80–443
- B) 30000–32767
- C) 1024–65535
- D) 8000–9000

### Answer

B

### Why

The control plane allocates NodePorts from the range set by the API server's `--service-node-port-range` flag, default 30000–32767; the chosen value appears in `.spec.ports[*].nodePort` and is opened on every node. The high range avoids colliding with well-known and OS-assigned ports.

### Why not

- A) 80/443 belong to Ingress/LoadBalancer territory; a NodePort can only use them if the cluster admin changed the range.
- C) 1024+ is the general unprivileged-port rule from Unix, not the Kubernetes allocation range.
- D) 8000–9000 is a common app-port convention, nothing more.

## kubernetes-L1-02-deployments-services-q09

```yaml
id: kubernetes-L1-02-deployments-services-q09
format: what-breaks
difficulty: 2
tags: [services, selectors, endpoints]
source: https://kubernetes.io/docs/concepts/services-networking/service/
last-verified: 2026-09-26
status: verified
```

### Stem

A Service's `selector` says `app: fronted` (typo) while the Pods are labelled `app: frontend`. What do clients calling the Service experience?

### Scenario

The Service object creates fine and gets a ClusterIP; `kubectl get svc` looks healthy.

### Options

- A) Connections to the ClusterIP fail — the Service has no ready endpoints
- B) Traffic still reaches the Pods, but kube-proxy load balancing is degraded
- C) kube-proxy falls back to round-robin routing across all Pods in the namespace
- D) The API server rejects the Service at admission because no Pods match the selector

### Answer

A

### Why

The Service controller continuously builds EndpointSlices from Pods matching the selector; with zero matches the slice set is empty, so there is nothing behind the virtual IP and connections are refused or time out. `kubectl get endpointslices` (or `describe svc`) showing no endpoints is the diagnostic tell.

### Why not

- B) No endpoints means no traffic at all, not degraded traffic.
- C) kube-proxy only programs rules for actual endpoints; there is no namespace-wide fallback.
- D) Selectors are matched continuously at runtime, never validated at admission — a Service with zero matches is legal.

## kubernetes-L1-02-deployments-services-q10

```yaml
id: kubernetes-L1-02-deployments-services-q10
format: cloze-config
difficulty: 2
tags: [headless-services, clusterip, dns]
source: https://kubernetes.io/docs/concepts/services-networking/service/
last-verified: 2026-09-26
status: verified
```

### Stem

Make this Service headless, so DNS returns the individual Pod IPs instead of a single virtual IP.

### Config

```yaml
apiVersion: v1
kind: Service
metadata:
  name: db-peers
spec:
  clusterIP: ____
  selector:
    app: db
  ports:
  - port: 5432
```

### Answer

`None`

### Why

`clusterIP: None` declares a headless Service: no virtual IP is allocated and no kube-proxy load balancing happens; DNS for the Service name resolves directly to the set of Pod IPs. StatefulSets rely on this for stable per-Pod identities.

## kubernetes-L1-02-deployments-services-q11

```yaml
id: kubernetes-L1-02-deployments-services-q11
format: fill-blank
difficulty: 2
tags: [rollout, kubectl, deployments]
source: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command that watches a Deployment's rollout and exits once it has fully succeeded or failed.

### Code

```bash
kubectl rollout ____ deployment/web
```

### Answer

`status`

### Why

`kubectl rollout status` blocks while printing progress ("2 out of 3 new replicas have been updated…") and returns a non-zero exit code if the rollout fails or exceeds `progressDeadlineSeconds` (default 600s) — which is why CI pipelines gate on it.

## kubernetes-L1-02-deployments-services-q12

```yaml
id: kubernetes-L1-02-deployments-services-q12
format: order-steps
difficulty: 2
tags: [rolling-update, replicasets, deployments]
source: https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
last-verified: 2026-09-26
status: verified
```

### Stem

You change the image in a Deployment's Pod template (strategy: RollingUpdate). Order what the Deployment controller does.

### Steps

- A) A new ReplicaSet is created for the new Pod template
- B) The new ReplicaSet is scaled up, respecting `maxSurge` (default 25%)
- C) The old ReplicaSet is scaled down, respecting `maxUnavailable` (default 25%)
- D) Scale-up/scale-down repeats until the new ReplicaSet owns all desired replicas
- E) The old ReplicaSet is kept at 0 replicas as rollout history

### Answer

A, B, C, D, E

### Why

Each template change gets its own ReplicaSet; the controller ratchets new-up/old-down within the maxSurge/maxUnavailable envelope so capacity never drops below the floor, and retired ReplicaSets stay (up to `revisionHistoryLimit`, default 10) to make `rollout undo` possible.
