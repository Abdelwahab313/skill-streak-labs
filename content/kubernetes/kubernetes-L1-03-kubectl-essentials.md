---
lesson: kubernetes-L1-03-kubectl-essentials
title: kubectl essentials
skill: kubernetes
track: troubleshooting
level: L1
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# kubectl essentials

## kubernetes-L1-03-kubectl-essentials-q01

```yaml
id: kubernetes-L1-03-kubectl-essentials-q01
format: command-recall
difficulty: 1
tags: [kubectl-apply, manifests]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that creates or updates the resources defined in `app.yaml`.

### Answer

`kubectl apply -f app.yaml`

Accepted variants: `--filename` instead of `-f`; a directory or URL as the argument.

### Why

`apply` is the declarative verb: it creates the object if missing and patches it toward the file's state if it exists, recording the applied config for future diffs. It is idempotent, which is why it is the GitOps/CI default over `create`.

## kubernetes-L1-03-kubectl-essentials-q02

```yaml
id: kubernetes-L1-03-kubectl-essentials-q02
format: mcq
difficulty: 2
tags: [kubectl-apply, kubectl-create, declarative]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

You run `kubectl create -f app.yaml` for a Deployment that already exists (created from the same file yesterday). What happens?

### Options

- A) The existing Deployment is updated in place
- B) A second Deployment is created with a generated name suffix
- C) The existing Deployment is deleted and recreated
- D) The command fails with an AlreadyExists error

### Answer

D

### Why

`create` is strictly imperative creation — it refuses to touch an existing object (`Error from server (AlreadyExists)`). `apply` is the verb that converges an existing object toward the file; mixing the two mental models is the classic day-one kubectl trip-up.

### Why not

- A) Updating-in-place is `apply` (or `replace`/`patch`) behavior, not `create`.
- B) Name-suffix generation only happens with `generateName` in a manifest, never from `create -f` on a named object.
- C) Delete-and-recreate is `kubectl replace --force` — deliberately destructive and never implicit.

## kubernetes-L1-03-kubectl-essentials-q03

```yaml
id: kubernetes-L1-03-kubectl-essentials-q03
format: fill-blank
difficulty: 1
tags: [kubectl-get, namespaces]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command (short flag) to list pods across every namespace in the cluster.

### Code

```bash
kubectl get pods ____
```

### Answer

`-A`

Accepted variants: `--all-namespaces`.

### Why

`-A` is the short form of `--all-namespaces`. Without it, kubectl only queries the namespace from your current context (usually `default`) — the number-one reason people think a pod "disappeared".

## kubernetes-L1-03-kubectl-essentials-q04

```yaml
id: kubernetes-L1-03-kubectl-essentials-q04
format: command-recall
difficulty: 1
tags: [kubectl-logs, streaming]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that streams (follows) the logs of pod `api-7d4b9` as they are written.

### Answer

`kubectl logs -f api-7d4b9`

Accepted variants: `kubectl logs api-7d4b9 -f`; `--follow` instead of `-f`; adding `-c <container>`.

### Why

`-f/--follow` keeps the connection open and tails new log lines, like `tail -f`. Without it you get a point-in-time snapshot and miss whatever happens next.

## kubernetes-L1-03-kubectl-essentials-q05

```yaml
id: kubernetes-L1-03-kubectl-essentials-q05
format: mcq
difficulty: 2
tags: [kubectl-logs, multi-container]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

`kubectl logs web-55f` prints `Defaulted container "a" out of: a, b`, then log lines from the wrong process. What is the fix?

### Options

- A) The pod runs several containers and kubectl chose the first — name yours with `-c b`
- B) The pod restarted and kubectl showed the new instance — add `--previous`
- C) RBAC limits your log access to the first container — add `--as=admin`
- D) Container `b` logs to a file, not stdout — use `kubectl exec` and `cat`

### Answer

A

### Why

With more than one container and no `kubectl.kubernetes.io/default-container` annotation, kubectl falls back to the first container in the spec and says so on stderr, listing every container name. `-c <name>` selects the stream you actually want.

### Why not

- B) `--previous` retrieves the prior instance's logs after a restart; restarts never trigger the "Defaulted container" notice.
- C) An RBAC denial reads `Forbidden` and returns no logs at all; RBAC on `pods/log` is not per-container.
- D) File-only logging in `b` would not explain seeing `a`'s output; the notice says kubectl picked `a`.

## kubernetes-L1-03-kubectl-essentials-q06

```yaml
id: kubernetes-L1-03-kubectl-essentials-q06
format: command-recall
difficulty: 2
tags: [kubectl-exec, shell]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that opens an interactive shell (`/bin/sh`) inside the running pod `worker-1`.

### Answer

`kubectl exec -it worker-1 -- /bin/sh`

Accepted variants: `-ti` flag order; `/bin/bash` or `sh` as the shell; adding `-c <container>`.

### Why

`-i` keeps stdin open, `-t` allocates a TTY, and the `--` separates kubectl's own flags from the command run inside the container. Omitting `--` makes kubectl try to parse the shell's arguments as its own flags.

## kubernetes-L1-03-kubectl-essentials-q07

```yaml
id: kubernetes-L1-03-kubectl-essentials-q07
format: fill-blank
difficulty: 2
tags: [dry-run, yaml-generation]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command that prints the Pod manifest YAML this would create — without contacting-the-server-side admission or creating anything.

### Code

```bash
kubectl run nginx --image=nginx --dry-run=____ -o yaml
```

### Answer

`client`

### Why

`--dry-run=client` renders the object locally and prints it — the standard trick for scaffolding manifests. `--dry-run=server` submits the object for full server-side validation/admission without persisting it; the bare `--dry-run` flag form is long gone.

## kubernetes-L1-03-kubectl-essentials-q08

```yaml
id: kubernetes-L1-03-kubectl-essentials-q08
format: mcq
difficulty: 2
tags: [kubectl-describe, events, troubleshooting]
source: https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod is stuck and you want its recent events (scheduling failures, image pull errors, probe failures) together with its current state. Which single command shows that?

### Options

- A) `kubectl explain pod`
- B) `kubectl describe pod <name>`
- C) `kubectl logs <name>`
- D) `kubectl get pod <name>`

### Answer

B

### Why

`describe` aggregates the object's spec highlights, container states, conditions and — crucially — the Events section, which is where the scheduler, kubelet and controllers report *why* something isn't progressing. It is the first command of almost every pod investigation.

### Why not

- A) `explain` prints API schema documentation for a resource type, not live state.
- C) `logs` shows application output — useless when the container never started.
- D) `get` shows the one-line summary table; no events, no reasons.

## kubernetes-L1-03-kubectl-essentials-q09

```yaml
id: kubernetes-L1-03-kubectl-essentials-q09
format: debug-snippet
difficulty: 2
tags: [kubectl-exec, command-syntax]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

This command fails instead of counting error lines in the container. What is the correct form?

### Code

```bash
kubectl exec -it api-pod grep -c error /var/log/app.log
```

### Options

- A) Quote the command so the shell passes it whole: `kubectl exec -it api-pod "grep -c error /var/log/app.log"`
- B) Add `--` before the container command: `kubectl exec -it api-pod -- grep -c error /var/log/app.log`
- C) Use `kubectl run` instead of `kubectl exec` — `run` is the verb that passes arguments through to the container
- D) Replace `-it` with `--attach`, which connects streams directly so kubectl stops parsing the extra flags

### Answer

B

### Why

Everything after `--` is passed verbatim to the container. Without it, current kubectl refuses the call outright (`exec [POD] [COMMAND] is not supported anymore`), and older releases parsed `-c` as their own `--container` flag.

### Why not

- A) Quoting makes the shell pass one giant string as the executable name — `exec` doesn't invoke a shell to re-split it.
- C) `run` creates a new pod; the task is to execute inside an existing one.
- D) `--attach` connects to the running main process; it doesn't fix flag parsing.

## kubernetes-L1-03-kubectl-essentials-q10

```yaml
id: kubernetes-L1-03-kubectl-essentials-q10
format: mcq
difficulty: 2
tags: [kubectl-explain, api-schema]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Mid-exam, offline, you forget whether the probe field is `initialDelaySeconds` or `initialDelay`. Which kubectl command answers it from the cluster's own API schema?

### Options

- A) `kubectl describe pod <pod-name> | grep initialDelay`
- B) `kubectl get pod <pod-name> --output=yaml | grep initialDelay`
- C) `kubectl explain pod.spec.containers.livenessProbe`
- D) `kubectl api-resources --api-group=core -o wide`

### Answer

C

### Why

`kubectl explain` prints the API documentation for any resource path, field by field (drill in with dots, or use `--recursive`). It works against the connected cluster's schema, so it's the sanctioned "offline docs" during certification exams.

### Why not

- A) `describe` shows a live object's state — it can't document fields the object doesn't set.
- B) Dumping YAML only shows fields that happen to be set on some existing pod.
- D) `api-resources` lists resource *types* and their short names, not their inner fields.

## kubernetes-L1-03-kubectl-essentials-q11

```yaml
id: kubernetes-L1-03-kubectl-essentials-q11
format: command-recall
difficulty: 2
tags: [events, sorting, troubleshooting]
source: https://kubernetes.io/docs/reference/kubectl/quick-reference/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that lists cluster events sorted by creation time.

### Answer

`kubectl get events --sort-by=.metadata.creationTimestamp`

Accepted variants: quoting the JSONPath (`--sort-by='.metadata.creationTimestamp'`); adding `-A` or `-n <namespace>`.

### Why

Events arrive unordered by default, which makes cause-and-effect hard to read; `--sort-by` takes a JSONPath into the object and orders the table by it. Sorted events are the quickest cluster-wide "what just happened" view.

## kubernetes-L1-03-kubectl-essentials-q12

```yaml
id: kubernetes-L1-03-kubectl-essentials-q12
format: debug-snippet
difficulty: 2
tags: [namespaces, kubectl-flags]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/
last-verified: 2026-09-26
status: verified
```

### Stem

This command errors with `unknown flag: --namespaces`. What is the correct way to list pods in `kube-system`?

### Code

```bash
kubectl get pods --namespaces kube-system
```

### Options

- A) `kubectl get pods --namespace kube-system` (or `-n kube-system`)
- B) `kubectl --set-namespace kube-system get pods`, which persists across commands
- C) `kubectl get pods -A kube-system`, scoping `-A` down to the one namespace
- D) `kubectl get pods --context kube-system`, selecting it from the kubeconfig

### Answer

A

### Why

The flag is singular: `--namespace`, short form `-n`. The plural form doesn't exist — it's contaminated by `--all-namespaces`, the only plural in that flag family.

### Why not

- B) There is no `--set-namespace` flag; persisting a default is done via `kubectl config set-context --current --namespace=...`.
- C) `-A` means *all* namespaces and takes no value; `kube-system` is then read as a pod name, which fails with `a resource cannot be retrieved by name across all namespaces`.
- D) `--context` switches kubeconfig contexts (cluster/user pairs), not namespaces.
