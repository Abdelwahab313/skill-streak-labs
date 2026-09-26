---
lesson: kubernetes-L3-06-kubeadm-lifecycle
title: kubeadm cluster lifecycle
skill: kubernetes
track: cluster-architecture
level: L3
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# kubeadm cluster lifecycle

## kubernetes-L3-06-kubeadm-lifecycle-q01

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q01
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: order-steps
difficulty: 4
tags: [kubeadm-upgrade, control-plane]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to upgrade the *first* control-plane node of a kubeadm cluster
to a new minor version.

### Steps

- A) Upgrade the kubeadm package to the target version
- B) Run `kubeadm upgrade plan`
- C) Run `kubeadm upgrade apply v<target>`
- D) Drain the node
- E) Upgrade kubelet and kubectl packages, `systemctl daemon-reload && systemctl restart kubelet`
- F) Uncordon the node

### Answer

A, B, C, D, E, F

### Why

kubeadm itself must be new *first* — old kubeadm can't drive a new upgrade.
`plan` validates and shows target versions; `apply` upgrades the control-plane
static pods (and renews managed certs). Only then does the node-local part
happen: drain before touching the kubelet (required for minor-version kubelet
upgrades), upgrade kubelet/kubectl, restart, uncordon.

## kubernetes-L3-06-kubeadm-lifecycle-q02

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q02
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: mcq
difficulty: 4
tags: [kubeadm-upgrade, ha-control-plane]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
last-verified: 2026-09-26
status: verified
```

### Stem

In an HA cluster, the first control-plane node was upgraded with
`kubeadm upgrade apply v1.32.2`. Which command upgrades the control plane on
the *remaining* control-plane nodes?

### Options

- A) `kubeadm upgrade apply v1.32.2` again on each node
- B) `kubeadm upgrade plan --apply`
- C) `kubeadm upgrade node`
- D) `kubeadm join --control-plane` after removing the old membership

### Answer

C

### Why

`apply` runs exactly once per cluster upgrade — it makes the cluster-level
decisions (target version, cert renewal, component config migration). Every
other control-plane node runs `kubeadm upgrade node`, which pulls the already-
decided configuration and upgrades that node's static pods; `plan` isn't
needed there either.

### Why not

- A) Re-running `apply` per node repeats cluster-wide reconfiguration; the
  documented flow reserves it for the first node.
- B) `plan` has no `--apply` flag; it is a dry-run/report command.
- D) Rejoin is for replacing broken members, not for upgrades.

## kubernetes-L3-06-kubeadm-lifecycle-q03

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q03
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: mcq
difficulty: 3
tags: [version-skew, upgrade-policy]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
last-verified: 2026-09-26
status: verified
```

### Stem

A cluster runs v1.31 and the team wants v1.33. What is the supported kubeadm
upgrade path?

### Options

- A) Upgrade to v1.32 first, then to v1.33 — one minor version at a time
- B) Fresh-install v1.33 and migrate workloads; in-place minor upgrades are unsupported
- C) Directly to v1.33; kubeadm handles multi-minor jumps
- D) Directly to v1.33, but only if etcd is external

### Answer

A

### Why

kubeadm supports upgrading between patch releases and from one minor to the
*next* minor; skipping minor versions is explicitly unsupported. Each hop also
keeps component version skew (kubelet vs API server) inside its guaranteed
window; a double jump can put kubelets outside it mid-flight.

### Why not

- B) In-place upgrades are the whole point of `kubeadm upgrade`.
- C) Tools like some managed platforms hide the hops, but kubeadm itself
  forbids the skip.
- D) etcd topology doesn't change the minor-version policy.

## kubernetes-L3-06-kubeadm-lifecycle-q04

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q04
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: command-recall
difficulty: 3
tags: [kubeadm-join, tokens]
source: https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-join/
last-verified: 2026-09-26
status: verified
```

### Stem

You're adding a worker to an existing kubeadm cluster and the original
bootstrap token is long gone. One command on a control-plane node prints a
fresh, ready-to-paste `kubeadm join` line (new token plus CA cert hash). What
is it?

### Answer

`kubeadm token create --print-join-command`

Accepted variants: with `sudo`; adding `--ttl <duration>`.

### Why

`kubeadm token create` mints a new bootstrap token, and
`--print-join-command` renders the complete join invocation including
`--discovery-token-ca-cert-hash sha256:...` — sparing you from separately
extracting the CA hash with openssl. Tokens default to a 24-hour TTL, so this
is the routine way to add nodes to a mature cluster.

## kubernetes-L3-06-kubeadm-lifecycle-q05

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q05
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: cloze-config
difficulty: 3
tags: [static-pods, kubelet-config]
source: https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

On a kubeadm control-plane node, the kubelet runs the API server, scheduler,
controller-manager and (stacked) etcd as static pods from the conventional
manifest directory. Fill in the blank.

### Config

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
staticPodPath: ____
```

### Answer

`/etc/kubernetes/manifests`

### Why

The kubelet watches `staticPodPath` and runs every pod manifest it finds
there, independent of the API server — which is how kubeadm bootstraps a
control plane before (and without) an API. Editing or removing a file in
`/etc/kubernetes/manifests` immediately reconfigures or stops that component;
that is also the standard lever for etcd restore and control-plane debugging.

## kubernetes-L3-06-kubeadm-lifecycle-q06

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q06
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: mcq
difficulty: 4
tags: [certificates, cert-renewal]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/
last-verified: 2026-09-26
status: verified
```

### Stem

kubeadm-managed client certificates expire after one year, yet clusters that
upgrade every few months never hit that expiry. Why?

### Options

- A) Patch releases reset certificate lifetimes cluster-wide via the API
- B) `kubeadm upgrade` automatically renews all managed certificates on the node during the upgrade
- C) The kubelet rotates all control-plane certificates daily
- D) Certificates only start their one-year clock at first use

### Answer

B

### Why

Certificate renewal is bundled into `kubeadm upgrade` (opt out with
`--certificate-renewal=false`): upgrading at least once a year keeps every
managed cert fresh as a side effect. Clusters that *don't* upgrade for a year
are the ones that wake up to `x509: certificate has expired` — the fix being
`kubeadm certs renew all` plus control-plane component restarts.

### Why not

- A) Nothing about installing patch binaries touches certificates unless
  kubeadm's renewal runs.
- C) The kubelet can rotate *its own* serving/client certs; it doesn't touch
  API server, scheduler, or controller-manager certs.
- D) Validity is fixed at issue time (default 8760h), not first use.

## kubernetes-L3-06-kubeadm-lifecycle-q07

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q07
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: fill-blank
difficulty: 3
tags: [certificates, check-expiration]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the subcommand that prints the expiration date of every
kubeadm-managed certificate on a control-plane node.

### Code

```console
$ sudo kubeadm certs ____
CERTIFICATE                EXPIRES                  RESIDUAL TIME   ...
admin.conf                 Sep 17, 2027 09:12 UTC   364d
apiserver                  Sep 17, 2027 09:12 UTC   364d
```

### Answer

`check-expiration`

### Why

`kubeadm certs check-expiration` is the audit half of cert management —
listing residual lifetime per certificate (and whether it's externally
managed); `kubeadm certs renew all` (or a per-cert name) is the acting half.
Running the check belongs in the pre-upgrade and quarterly-ops ritual.

## kubernetes-L3-06-kubeadm-lifecycle-q08

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q08
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: debug-snippet
difficulty: 4
tags: [kubeadm-join, token-expiry]
source: https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-join/
last-verified: 2026-09-26
status: verified
```

### Stem

A new worker fails to join using a join command saved in the team wiki two
weeks ago. The control plane is healthy and reachable. Diagnose.

### Code

```console
$ sudo kubeadm join 10.0.0.5:6443 --token abcdef.0123456789abcdef \
    --discovery-token-ca-cert-hash sha256:1234...cdef
[discovery] Trying to connect to API Server "10.0.0.5:6443"
error execution phase preflight: couldn't validate the identity of the
API Server: could not find a JWS signature in the cluster-info ConfigMap
for token ID "abcdef"
```

### Options

- A) The bootstrap token expired — tokens default to a 24-hour TTL; mint a new one with `kubeadm token create --print-join-command`
- B) The `cluster-info` ConfigMap in `kube-public` was deleted, and joining requires recreating it with `kubeadm init phase bootstrap-token`
- C) A firewall change now blocks TCP 6443 between the worker and the control plane, so the discovery phase cannot complete
- D) The `--discovery-token-ca-cert-hash` value is stale after a CA rotation, so the API server identity check fails

### Answer

A

### Why

The JWS signature the worker looks for in the `cluster-info` ConfigMap is
produced by a *live* token; when the token expires (default TTL 24h from
`kubeadm init` or `token create`), its signature is removed and discovery
fails with exactly this message. Two-week-old join commands are stale by
design — regenerate rather than archive them.

### Why not

- B) A missing ConfigMap yields a not-found error; the message says the map
  exists but lacks a signature for this token ID.
- C) A blocked port fails at "Trying to connect" with connection
  refused/timeout, never reaching ConfigMap inspection.
- D) A hash mismatch fails *after* discovery retrieves the cluster-info, with
  a "cert hash does not match" style error.

## kubernetes-L3-06-kubeadm-lifecycle-q09

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q09
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: what-breaks
difficulty: 4
tags: [upgrade-failure, recovery, idempotency]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
last-verified: 2026-09-26
status: verified
```

### Scenario

A control-plane node loses power in the middle of
`kubeadm upgrade apply v1.32.2`. It boots back up with a half-upgraded control
plane.

### Stem

What is the documented recovery?

### Options

- A) Restore the static pod manifests under `/etc/kubernetes/manifests` from git, and keep the node on the old version until the next window
- B) Run `kubeadm upgrade apply` again — it is idempotent and converges to the declared state (`--force` recovers from a bad state)
- C) Run `kubeadm reset` to wipe the node's control-plane state, then re-init and rejoin it to the cluster from scratch
- D) Restore the whole cluster from the latest etcd snapshot with `etcdutl snapshot restore`, then retry the upgrade

### Answer

B

### Why

`kubeadm upgrade` is explicitly idempotent: rerunning it reconciles actual
state to the target version. For stuck states there is
`kubeadm upgrade apply --force` (same version, re-applies). kubeadm also
leaves per-node backups under `/etc/kubernetes/tmp`
(`kubeadm-backup-etcd-*`, `kubeadm-backup-manifests-*`) as the manual fallback
if automatic rollback failed.

### Why not

- A) The pre-upgrade manifests are already backed up by kubeadm; manual
  rollback is the last resort, not the documented first step.
- C) `reset` destroys the node's control-plane state — vastly more disruptive
  than replaying an idempotent command.
- D) etcd data wasn't necessarily damaged; a full restore risks losing writes
  for no reason.

## kubernetes-L3-06-kubeadm-lifecycle-q10

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q10
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: fill-blank
difficulty: 3
tags: [package-management, apt-hold]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
last-verified: 2026-09-26
status: verified
```

### Stem

On Debian-family nodes, kubelet and kubectl are pinned so that a routine
`apt-get upgrade` can't move them. Fill in the subcommand used before and
after a deliberate upgrade.

### Code

```console
$ sudo apt-mark unhold kubelet kubectl
$ sudo apt-get update && sudo apt-get install -y kubelet='1.32.x-*' kubectl='1.32.x-*'
$ sudo apt-mark ____ kubelet kubectl
```

### Answer

`hold`

### Why

`apt-mark hold` freezes the packages so only an explicit unhold→install→hold
dance can change them. Kubernetes version changes must be orchestrated (drain,
skew rules, order of nodes); an unattended package upgrade sidesteps all of
that, which is why the docs bake the hold into every install/upgrade snippet.

## kubernetes-L3-06-kubeadm-lifecycle-q11

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q11
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: mcq
difficulty: 4
tags: [worker-upgrade, kubeadm-upgrade-node]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/upgrading-linux-nodes/
last-verified: 2026-09-26
status: verified
```

### Stem

On a *worker* node mid-upgrade, what does `sudo kubeadm upgrade node`
actually do?

### Options

- A) Upgrades the kubelet binary itself
- B) Re-joins the node to the cluster with fresh certificates
- C) Drains the node and upgrades all remaining node components
- D) Upgrades the node's local kubelet configuration to match the new cluster version

### Answer

D

### Why

On workers, `kubeadm upgrade node` downloads the cluster's kubelet
configuration (as decided during `upgrade apply`) and writes it locally.
The kubelet *binary* still comes from the package manager, and drain/uncordon
remain your job — kubeadm orchestrates configuration, not package installs or
scheduling state.

### Why not

- A) Binaries are installed via apt/dnf; kubeadm never replaces them.
- B) Certificates and membership are untouched on workers during upgrade.
- C) Draining is an explicit separate step in the documented flow.

## kubernetes-L3-06-kubeadm-lifecycle-q12

```yaml
id: kubernetes-L3-06-kubeadm-lifecycle-q12
skill: kubernetes
level: L3
lesson: kubernetes-L3-06-kubeadm-lifecycle
format: what-breaks
difficulty: 4
tags: [certificates, expiry-outage]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/
last-verified: 2026-09-26
status: verified
```

### Scenario

A kubeadm cluster has run untouched for 13 months. This morning every kubectl
command fails with `x509: certificate has expired or is not yet valid`, and
controllers are logging authentication errors. Workload pods are still
serving traffic.

### Stem

What happened, and what is the recovery?

### Options

- A) The ServiceAccount tokens all expired at once; delete every SA token Secret in kube-system so the controller-manager regenerates them
- B) etcd hit its retention limit after 13 months of revisions and began rejecting writes, taking the API server read-write path down
- C) The kubeadm-managed client certs (1-year) expired; run `kubeadm certs renew all` on each control-plane node, restart control-plane components, refresh admin kubeconfigs
- D) The cluster CA itself (1-year validity) expired; renewing leaf certs cannot help, so the cluster must be rebuilt from scratch with a fresh `kubeadm init` and every node re-joined

### Answer

C

### Why

kubeadm client certificates default to one year; skipping upgrades for 13
months blows through it. The CA itself defaults to 10 years, so trust is
intact — renewal (`kubeadm certs renew all`, then restart API server,
scheduler, controller-manager, etcd so they load new certs, and re-copy
`admin.conf`) restores the control plane. Data-plane pods keep running
throughout: the kubelet's runtime doesn't depend on those certs, which is why
the outage looks like "control plane dead, apps alive".

### Why not

- A) ServiceAccount JWTs are signed by a key, not the expiring client certs;
  they're unaffected here.
- B) etcd has no retention-based write rejection; that misconception borrows
  from log/TSDB systems.
- D) CA validity is 10 years by default; assuming CA death turns a 30-minute
  fix into a rebuild.
