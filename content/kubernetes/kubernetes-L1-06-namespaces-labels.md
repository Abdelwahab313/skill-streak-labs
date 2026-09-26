---
lesson: kubernetes-L1-06-namespaces-labels
title: Namespaces & labels
skill: kubernetes
track: cluster-architecture
level: L1
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Namespaces & labels

## kubernetes-L1-06-namespaces-labels-q01

```yaml
id: kubernetes-L1-06-namespaces-labels-q01
format: mcq
difficulty: 1
tags: [namespaces, kube-system]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
last-verified: 2026-09-26
status: verified
```

### Stem

Which initial namespace holds the objects created by the Kubernetes system itself (CoreDNS, kube-proxy, and on kubeadm clusters the control-plane Pods)?

### Options

- A) `kube-public`
- B) `kube-node-lease`
- C) `default`
- D) `kube-system`

### Answer

D

### Why

`kube-system` is defined as "the namespace for objects created by the Kubernetes system" — system workloads live there, deliberately separated from user workloads.

### Why not

- A) `kube-public` is readable by all clients including unauthenticated ones; it's for cluster-wide public info, and is mostly empty.
- B) `kube-node-lease` holds per-node Lease objects backing kubelet heartbeats — plumbing, not system workloads.
- C) `default` is the landing zone for *user* objects created without a namespace.

## kubernetes-L1-06-namespaces-labels-q02

```yaml
id: kubernetes-L1-06-namespaces-labels-q02
format: predict-output
difficulty: 2
tags: [namespaces, initial-namespaces]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
last-verified: 2026-09-26
status: verified
```

### Stem

On a brand-new cluster with nothing user-created, which namespaces does this list (names only)?

### Code

```bash
kubectl get namespaces
```

### Answer

`default`, `kube-node-lease`, `kube-public`, `kube-system`

### Why

Kubernetes starts with exactly these four initial namespaces: `default` for early user objects, `kube-node-lease` for node heartbeat Leases, `kube-public` for publicly readable cluster info, and `kube-system` for system-created objects. Knowing the set makes any fifth entry stand out immediately.

## kubernetes-L1-06-namespaces-labels-q03

```yaml
id: kubernetes-L1-06-namespaces-labels-q03
format: mcq
difficulty: 2
tags: [namespaces, cluster-scoped, resources]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
last-verified: 2026-09-26
status: verified
```

### Stem

Which of these resources is cluster-scoped — it exists outside any namespace?

### Options

- A) Node
- B) Pod
- C) Deployment
- D) Service

### Answer

A

### Why

Low-level resources like Nodes and PersistentVolumes are not in any namespace, because they represent cluster-wide physical/infrastructure state that can't belong to one tenant. `kubectl api-resources --namespaced=false` lists the full set.

### Why not

- B) Pods are the canonical namespaced resource.
- C) Deployments are namespaced workload controllers.
- D) Services are namespaced — their DNS names literally embed the namespace.

## kubernetes-L1-06-namespaces-labels-q04

```yaml
id: kubernetes-L1-06-namespaces-labels-q04
format: command-recall
difficulty: 2
tags: [kubectl-config, namespaces, contexts]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that makes `dev` the default namespace for all subsequent commands in your current context.

### Answer

`kubectl config set-context --current --namespace=dev`

Accepted variants: `--namespace dev` with a space.

### Why

This rewrites the namespace field of the active kubeconfig context, so you stop typing `-n dev` on every command. `--current` targets the context in use — without it you'd have to name a context explicitly.

## kubernetes-L1-06-namespaces-labels-q05

```yaml
id: kubernetes-L1-06-namespaces-labels-q05
format: fill-blank
difficulty: 2
tags: [api-resources, cluster-scoped, kubectl]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the flag that lists only the cluster-scoped resource types.

### Code

```bash
kubectl api-resources --____=false
```

### Answer

`namespaced`

### Why

`kubectl api-resources --namespaced=false` filters the resource-type catalog to cluster-scoped kinds (`=true` shows the namespaced ones). It's the authoritative way to check scope instead of guessing.

## kubernetes-L1-06-namespaces-labels-q06

```yaml
id: kubernetes-L1-06-namespaces-labels-q06
format: mcq
difficulty: 2
tags: [labels, syntax, limits]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the maximum length of a label *value*?

### Options

- A) 253 characters
- B) 63 characters
- C) 128 characters
- D) 1024 characters

### Answer

B

### Why

Label values (and the name segment of keys) are capped at 63 characters, must begin and end with an alphanumeric, and may contain `-`, `_`, `.` in between. The limit comes from DNS label rules — labels are designed to be DNS-safe.

### Why not

- A) 253 is the cap for the optional *prefix* of a label key (a DNS subdomain like `example.com/`), the number everyone swaps with 63.
- C) 128 is a common string-limit guess with no basis here.
- D) There is no kilobyte-scale allowance; that's annotation territory (annotations have a total-size cap instead).

## kubernetes-L1-06-namespaces-labels-q07

```yaml
id: kubernetes-L1-06-namespaces-labels-q07
format: command-recall
difficulty: 2
tags: [kubectl-label, labels]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that adds the label `env=prod` to the existing pod `web`.

### Answer

`kubectl label pod web env=prod`

Accepted variants: `pods` plural; `pod/web`; adding `-n <namespace>`. Changing an *existing* value additionally needs `--overwrite`.

### Why

`kubectl label` patches labels in place on live objects. Without `--overwrite` it refuses to change a key that already has a different value — a guard against clobbering selectors by accident.

## kubernetes-L1-06-namespaces-labels-q08

```yaml
id: kubernetes-L1-06-namespaces-labels-q08
format: fill-blank
difficulty: 2
tags: [kubectl-label, labels, removal]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command that *removes* the `env` label from pod `web` (one character).

### Code

```bash
kubectl label pod web env____
```

### Answer

`-`

(The full command is `kubectl label pod web env-`.)

### Why

A trailing dash after the key name deletes that label — mirroring the `key=value` add syntax with `key-` for removal. The same idiom works for `kubectl annotate` and `kubectl taint`.

## kubernetes-L1-06-namespaces-labels-q09

```yaml
id: kubernetes-L1-06-namespaces-labels-q09
format: mcq
difficulty: 2
tags: [label-selectors, kubectl-get]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/
last-verified: 2026-09-26
status: verified
```

### Stem

What does `kubectl get pods -l env=prod,tier!=frontend` return?

### Options

- A) Pods matching `env=prod`, sorted by tier
- B) Pods that have `env=prod` OR any `tier` other than `frontend`
- C) Pods that have `env=prod` AND do not have `tier` equal to `frontend`
- D) An error — `!=` is not valid in label selectors

### Answer

C

### Why

The comma in a label selector is a logical AND; there is no OR operator in a single selector. `!=` is one of the three equality-based operators (`=`, `==`, `!=`), and note it also matches pods with no `tier` label at all.

### Why not

- A) Selection and sorting are unrelated; sorting is `--sort-by`.
- B) OR semantics require set-based `in (a, b)` on one key — comma never means OR.
- D) `!=` is fully valid equality-based syntax; confusing it with field selectors breeds this doubt.

## kubernetes-L1-06-namespaces-labels-q10

```yaml
id: kubernetes-L1-06-namespaces-labels-q10
format: cloze-config
difficulty: 2
tags: [match-expressions, selectors, set-based]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the operator so this selector matches Pods whose `env` label is either `prod` or `qa`.

### Config

```yaml
selector:
  matchExpressions:
  - key: env
    operator: ____
    values:
    - prod
    - qa
```

### Answer

`In`

### Why

`matchExpressions` is the set-based selector form; `In` matches when the label's value is in the given set. Its companions are `NotIn`, `Exists` and `DoesNotExist` (the last two take no `values` list).

## kubernetes-L1-06-namespaces-labels-q11

```yaml
id: kubernetes-L1-06-namespaces-labels-q11
format: what-breaks
difficulty: 2
tags: [namespaces, dns, service-discovery]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod in namespace `frontend` calls `http://orders:8080`. The `orders` Service exists — but in namespace `backend`. What happens?

### Scenario

The same call worked in staging, where everything shared one namespace.

### Options

- A) DNS resolution fails — the bare name only searches the pod's own namespace; use `orders.backend`
- B) The request works; CoreDNS resolves Service short names cluster-wide regardless of the caller's namespace
- C) The request is routed to the Service but the target rejects it with HTTP 403 for the foreign namespace
- D) kube-proxy forwards it to whichever `orders` Service registered first in any namespace

### Answer

A

### Why

A Service's DNS entry is `<service>.<namespace>.svc.cluster.local`, and a pod's resolv.conf search path expands bare names within its *own* namespace first. Cross-namespace calls must qualify the namespace — `orders.backend` (or the FQDN) fixes it.

### Why not

- B) Short names are namespace-relative by design; cluster-wide short names would make namespaces collide.
- C) The packet never leaves — this fails at name resolution, before HTTP exists.
- D) DNS and kube-proxy never guess across namespaces; there is no fallback search of other namespaces for Services.

## kubernetes-L1-06-namespaces-labels-q12

```yaml
id: kubernetes-L1-06-namespaces-labels-q12
format: mcq
difficulty: 2
tags: [labels, annotations, metadata]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/
last-verified: 2026-09-26
status: verified
```

### Stem

You want to attach a build SHA and a runbook URL to a Deployment — for humans and tooling to read, never for selection. Where do they belong?

### Options

- A) Labels
- B) Annotations
- C) The `spec.metadata` field
- D) A ConfigMap referenced by name

### Answer

B

### Why

Annotations hold non-identifying metadata: arbitrary strings (URLs, SHAs, JSON blobs) that selectors never query. Labels are the identifying, selectable primitive with strict syntax limits — putting a URL in a label fails validation anyway (`/` and `:` are illegal in values).

### Why not

- A) Labels are for grouping/selecting; free-form values violate both intent and the 63-char/character-set rules.
- C) `spec.metadata` doesn't exist — object metadata lives at top-level `metadata`.
- D) A ConfigMap stores app config to *consume*, and nothing links it visibly to the Deployment's metadata for tooling.
