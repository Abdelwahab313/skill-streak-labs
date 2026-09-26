---
lesson: kubernetes-L3-08-control-plane-troubleshooting
title: Control-plane troubleshooting
skill: kubernetes
track: troubleshooting
level: L3
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Control-plane troubleshooting

Scenarios assume a kubeadm-built cluster (static-pod control plane), the CKA
troubleshooting domain's standard environment (curriculum v1.35).

## kubernetes-L3-08-control-plane-troubleshooting-q01

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q01
format: mcq
difficulty: 3
tags: [static-pods, kubeadm, manifests]
source: https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/
last-verified: 2026-09-26
status: verified
```

### Stem

On a kubeadm control-plane node, how are kube-apiserver, kube-controller-manager, kube-scheduler, and etcd actually run?

### Options

- A) As systemd services installed by the OS package manager, each with its own unit file and restarted through `systemctl`, like the kubelet itself
- B) As static pods — the kubelet starts them directly from manifests in `/etc/kubernetes/manifests/`, no API server needed
- C) As a Deployment in kube-system with one replica per component, scheduled and rescheduled by the cluster like any other workload
- D) As child processes forked by kube-proxy at boot, which brings up the control plane before it starts programming Service rules

### Answer

B

### Why

kubeadm solves the bootstrap paradox with static pods: the kubelet watches `/etc/kubernetes/manifests/` and runs whatever manifests it finds, independent of any API server — so the API server can be *started by* the mechanism that normally depends on it. Editing a manifest file in that directory makes the kubelet restart that component automatically; the API server merely shows read-only "mirror pods" for visibility.

### Why not

- A) Only the kubelet itself (and the container runtime) run under systemd on kubeadm nodes.
- C) A Deployment needs a working API server and scheduler — circular for the control plane itself.
- D) kube-proxy manages Service dataplane rules; it launches nothing.

## kubernetes-L3-08-control-plane-troubleshooting-q02

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q02
format: command-recall
difficulty: 3
tags: [crictl, apiserver-down, containers]
source: https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/
last-verified: 2026-09-26
status: verified
```

### Stem

kubectl is dead (`connection refused` to the API server). You're on the control-plane node. Give the command that lists all containers — including exited ones — directly through the container runtime.

### Answer

`crictl ps -a`

Accepted variants: `sudo crictl ps -a`; with `--runtime-endpoint` if not configured in /etc/crictl.yaml.

### Why

When the API layer is down, you drop one level: crictl speaks CRI directly to containerd/CRI-O, so it works with zero control-plane dependencies. `-a` includes exited containers — essential, because a crash-looping apiserver container is usually in `Exited` state at the moment you look. Follow with `crictl logs <container-id>` on the dead apiserver container for the actual error.

## kubernetes-L3-08-control-plane-troubleshooting-q03

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q03
format: debug-snippet
difficulty: 4
tags: [apiserver, static-pod-manifest, flags]
source: https://kubernetes.io/docs/tasks/debug/debug-cluster/
last-verified: 2026-09-26
status: verified
```

### Stem

After an admin "tuned" the apiserver manifest, kubectl fails cluster-wide. The runtime shows the apiserver container restarting; its logs end with the line below. What broke?

### Code

```bash
$ crictl logs k8s_kube-apiserver_... 2>&1 | tail -1
Error: unknown flag: --enable-admission-plugin

$ grep admission /etc/kubernetes/manifests/kube-apiserver.yaml
    - --enable-admission-plugin=NodeRestriction,LimitRanger
```

### Options

- A) The flag name is wrong — it is `--enable-admission-plugins` (plural); the apiserver exits immediately on unknown flags, so the kubelet restart-loops it
- B) Admission plugins must be enabled through an AdmissionConfiguration file passed via `--admission-control-config-file`; flag-based enable lists were removed
- C) The edited manifest was never applied — static-pod YAML under /etc/kubernetes/manifests still needs a `kubectl apply -f` before the kubelet acts on changes
- D) NodeRestriction and LimitRanger conflict — a validating and a mutating plugin cannot share one enable list, so the apiserver rejects the combination

### Answer

A

### Why

Component binaries validate their flag set at startup and exit on anything unknown — a one-character flag typo takes the whole control plane's front door down. The kubelet keeps restarting the static pod, so the symptom is a flapping apiserver rather than a clean absence. Fix the manifest file; the kubelet picks up the save within seconds. `kubeadm` clusters have no apply step for static pods — the file *is* the deployment.

### Why not

- B) Flags are the primary mechanism; an AdmissionConfiguration file exists for *plugin settings*, not for the enable list.
- C) Static-pod manifests are file-watched by the kubelet — there is nothing to apply, which is also why the bad flag took effect instantly.
- D) Both are standard plugins and commonly co-enabled (NodeRestriction is in kubeadm defaults).

## kubernetes-L3-08-control-plane-troubleshooting-q04

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q04
format: mcq
difficulty: 3
tags: [scheduler-down, pending-pods, blast-radius]
source: https://kubernetes.io/docs/concepts/architecture/
last-verified: 2026-09-26
status: verified
```

### Stem

kube-scheduler has been down for an hour on a single-control-plane cluster. Which symptom does that produce?

### Options

- A) Nodes flip to `NotReady` one by one as the scheduler stops renewing their heartbeat leases in the kube-node-lease namespace
- B) Services stop resolving in DNS because CoreDNS depends on the scheduler's endpoint placement decisions to answer cluster-local queries
- C) Newly created pods pile up in `Pending` with no node assigned and no scheduling events; everything already running is untouched
- D) Running pods are gradually evicted from their nodes as scheduler-held pod leases expire without renewal, oldest workloads going first

### Answer

C

### Why

The scheduler's sole job is filling in `nodeName` on unbound pods. Without it, new and rescheduled pods (including replacements for crashed ones) queue as Pending — `kubectl describe` shows *no* FailedScheduling events, because nothing is even attempting to schedule. Existing pods run on, since kubelets act on their own node's assignments independently.

### Why not

- A) Node readiness is kubelet ↔ apiserver heartbeat business; the scheduler isn't in that loop.
- B) DNS is CoreDNS + kube-proxy — already-scheduled, already-running machinery.
- D) No lease mechanism evicts workload pods when the scheduler dies; that failure story belongs to kubelet/node health.

## kubernetes-L3-08-control-plane-troubleshooting-q05

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q05
format: mcq
difficulty: 4
tags: [controller-manager, reconciliation, blast-radius]
source: https://kubernetes.io/docs/concepts/architecture/#kube-controller-manager
last-verified: 2026-09-26
status: verified
```

### Stem

With kube-controller-manager down, a team scales a Deployment from 3 to 6 replicas. What do they observe?

### Options

- A) Three new pods appear at once but stay Pending, because the apiserver creates the Pod objects itself and only their node binding needed the controller manager's loops
- B) Existing pods restart in a rolling wave to pick up the new count, since changing spec.replicas produces a new pod-template hash and a fresh ReplicaSet
- C) The scale command is rejected with a 503, since the apiserver proxies writes to the scale subresource through the controller manager, which is down
- D) The Deployment's spec shows 6, but no new pods are ever created — the deployment/replicaset control loops that would act on the change aren't running

### Answer

D

### Why

The apiserver happily persists the spec change — writes only need apiserver + etcd. But turning "replicas: 6" into three new Pod objects is the deployment and replicaset controllers' reconcile work, and they live inside kube-controller-manager. The cluster develops a widening gap between declared and actual state: no scaling, no endpoint updates, no job spawning, no PV binding, silently.

### Why not

- A) Pending pods would mean Pod objects exist; the replicaset controller never created them.
- B) Replica count changes never restart existing pods even in a healthy cluster.
- C) API availability is independent of controller availability — that's the decoupling being tested.

## kubernetes-L3-08-control-plane-troubleshooting-q06

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q06
format: command-recall
difficulty: 3
tags: [etcd-health, etcdctl, endpoints]
source: https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the etcdctl command that checks the health of the local etcd member on a kubeadm control-plane node (etcd serves TLS on 127.0.0.1:2379 with certs under /etc/kubernetes/pki/etcd/).

### Answer

`ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key endpoint health`

Accepted variants: flag order; `endpoint status -w table` for richer output; omitting `ETCDCTL_API=3` (default since etcd 3.4).

### Why

etcd on kubeadm clusters requires mutual TLS, so all three cert flags are mandatory — the most common failure is omitting them and misreading the TLS error as "etcd is down". `endpoint health` round-trips a quorum read; `endpoint status` adds DB size, leader identity, and raft terms for deeper triage.

## kubernetes-L3-08-control-plane-troubleshooting-q07

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q07
format: what-breaks
difficulty: 4
tags: [etcd-down, apiserver, blast-radius]
source: https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/
last-verified: 2026-09-26
status: verified
```

### Stem

etcd loses quorum on a 3-member cluster (2 members down). What is the state of the cluster while quorum is lost?

### Scenario

Workload pods, kubelets, and kube-proxy on all worker nodes were healthy at the moment quorum was lost.

### Options

- A) Only namespaced resources are affected — cluster-scoped objects like Nodes and PersistentVolumes stay writable because they are stored under a separate keyspace with its own raft quorum
- B) All API writes fail and the control plane is effectively read-only-to-frozen — but running workloads, existing Service routing, and DNS keep working from already-distributed state
- C) Worker nodes detect the lost control plane through failed heartbeats, reboot themselves, and re-register once a replacement etcd member restores the majority
- D) All pods on all nodes are terminated within minutes, as each kubelet fails its lease renewal and begins evicting the workloads it runs, node by node

### Answer

B

### Why

Raft demands a majority for writes: with 1 of 3 members, etcd rejects proposals, so the apiserver can't persist anything — no deploys, no scaling, no new tokens, and increasingly failing reads too. The saving grace is the distributed nature of the data plane: kubelets keep running their pods, kube-proxy rules and CoreDNS caches keep Services flowing. The cluster is a plane on autopilot with an unconscious crew — stable until something changes.

### Why not

- A) Quorum is storage-wide; resource scope is irrelevant to raft.
- C) No re-registration/reboot protocol exists; nodes just accumulate unreported status.
- D) Nothing instructs kubelets to kill pods; absence of the control plane defaults to "keep doing what you were doing".

## kubernetes-L3-08-control-plane-troubleshooting-q08

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q08
format: command-recall
difficulty: 3
tags: [certificates, kubeadm, expiry]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/
last-verified: 2026-09-26
status: verified
```

### Stem

A year-old kubeadm cluster starts throwing `x509: certificate has expired` on kubectl. Give the command that shows the expiration date of every control-plane certificate.

### Answer

`kubeadm certs check-expiration`

Accepted variants: `sudo` prefix; `--cert-dir` if non-standard.

### Why

kubeadm issues most control-plane leaf certificates with 1-year validity, so "the cluster died on its birthday" is a genuine failure class. `check-expiration` tables every cert (apiserver, etcd peer/server, front-proxy, embedded kubeconfig certs) with residual time; the companion fix is `kubeadm certs renew all` followed by restarting the control-plane static pods. Normal upgrades auto-renew — clusters that skip upgrades for a year are exactly the ones that hit this.

## kubernetes-L3-08-control-plane-troubleshooting-q09

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q09
format: debug-snippet
difficulty: 4
tags: [apiserver-etcd, connection-refused, dependency-chain]
source: https://kubernetes.io/docs/tasks/debug/debug-cluster/
last-verified: 2026-09-26
status: verified
```

### Stem

kubectl times out. On the control-plane node you find the apiserver container restarting with this log tail. Which component do you fix?

### Code

```bash
$ crictl logs <apiserver-container> 2>&1 | tail -1
W0926 19:27:56.408610  1 logging.go:55] [core] [Channel #2 SubChannel #3] grpc:
  addrConn.createTransport failed to connect to {Addr: "127.0.0.1:2379", ...}.
  Err: connection error: desc = "transport: Error while dialing:
  dial tcp 127.0.0.1:2379: connect: connection refused"

$ crictl ps -a | grep etcd
3f2a91c04d21  ...  Exited  etcd  ...
```

### Options

- A) The kubelet — it should restart the apiserver less aggressively
- B) kube-proxy — port 2379 is a Service port it should be forwarding
- C) etcd — the apiserver is healthy enough to start but exits because its storage backend refuses connections; diagnose the exited etcd container first
- D) The apiserver — 127.0.0.1:2379 is the wrong etcd address and must point at the pod network IP

### Answer

C

### Why

Follow the dependency chain downward: the apiserver's complaint names its dependency (`dial tcp 127.0.0.1:2379: connect: connection refused`), and the runtime confirms etcd is `Exited`. The apiserver is a symptom carrier here — `crictl logs` on the etcd container (disk full? corrupt data dir? bad peer certs?) holds the root cause. Control-plane triage always works storage-upward: etcd → apiserver → controllers/scheduler.

### Why not

- A) Restart pacing is cosmetic; the loop ends when the dependency is fixed, not when retried politely.
- B) etcd traffic is a direct host-level connection; Services and kube-proxy are uninvolved.
- D) Local stacked etcd on 127.0.0.1:2379 is the standard kubeadm topology, not a misconfiguration.

## kubernetes-L3-08-control-plane-troubleshooting-q10

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q10
format: fill-blank
difficulty: 3
tags: [static-pods, manifests, kubelet]
source: https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the default kubeadm path: to restart a control-plane component, you edit (or temporarily move out and back) its manifest in this directory.

### Code

```bash
ls ____
etcd.yaml  kube-apiserver.yaml  kube-controller-manager.yaml  kube-scheduler.yaml
```

### Answer

`/etc/kubernetes/manifests`

Accepted variants: with trailing slash.

### Why

This is the kubelet's `staticPodPath` as configured by kubeadm. The kubelet watches the directory: editing a file triggers a recreate of that component; moving the file out stops it, moving it back starts it — the standard maneuver for etcd restores and component-level restarts. `kubectl delete` on the mirror pod, by contrast, does nothing lasting (it's regenerated).

## kubernetes-L3-08-control-plane-troubleshooting-q11

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q11
format: mcq
difficulty: 3
tags: [pod-logs, log-files, apiserver-down]
source: https://kubernetes.io/docs/concepts/cluster-administration/logging/
last-verified: 2026-09-26
status: verified
```

### Stem

With the apiserver down, `kubectl logs` is unavailable. Where on a node's filesystem do container logs live for direct reading?

### Options

- A) `/var/log/pods/<ns>_<pod>_<uid>/<container>/` (with `/var/log/containers/*.log` as flat symlinks)
- B) journald only — containers have no file logs
- C) `/var/lib/docker/logs/`, one file per image
- D) Inside each container's writable layer under `/logs`

### Answer

A

### Why

The kubelet has the runtime write each container's stdout/stderr to `/var/log/pods/...` (the `/var/log/containers` symlink farm exists for log collectors like Fluent Bit). `kubectl logs` is just a remote read of these files via the kubelet — so when the API path is broken, `cat`/`tail` on the node, or `crictl logs`, read the same bytes.

### Why not

- B) journald holds the *kubelet's own* service logs, not workload container streams.
- C) Docker-era path speculation; CRI runtimes on modern clusters don't organize logs by image there.
- D) Container filesystems hold whatever apps write themselves; the captured stdout stream lives on the host.

## kubernetes-L3-08-control-plane-troubleshooting-q12

```yaml
id: kubernetes-L3-08-control-plane-troubleshooting-q12
format: order-steps
difficulty: 4
tags: [triage, control-plane, methodology]
source: https://kubernetes.io/docs/tasks/debug/debug-cluster/
last-verified: 2026-09-26
status: verified
```

### Stem

kubectl returns `connection refused` against a kubeadm control plane. Order the triage from first check to fix.

### Steps

- A) Confirm the kubelet service is running on the control-plane node (`systemctl status kubelet`)
- B) List runtime containers with `crictl ps -a` to see which control-plane components are running vs exited
- C) Read the exited/restarting component's logs with `crictl logs`
- D) Inspect and correct its static-pod manifest (or certs/etcd data) based on the error
- E) Watch the component come back and verify with `kubectl get --raw /readyz`

### Answer

A, B, C, D, E

### Why

The chain follows who-starts-whom: if the kubelet is dead, no static pod runs at all, so it's checked first; then the runtime view identifies *which* component failed; its own logs name the cause (flag typo, expired cert, dead etcd); the fix happens at the manifest/file layer because that *is* the deployment mechanism; and `/readyz` (or `/livez` with `?verbose`) confirms the apiserver's own health checks pass rather than just the port being open.
