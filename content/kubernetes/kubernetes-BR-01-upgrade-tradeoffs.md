---
lesson: kubernetes-BR-01-upgrade-tradeoffs
title: "Cluster upgrades: tradeoffs"
skill: kubernetes
track: cluster-architecture
level: BR
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 10
updated: 2026-09-26
---

# Cluster upgrades: tradeoffs

Bar-raiser lesson: every question defends a decision under stated constraints.
Version-skew facts per kubernetes.io/releases/version-skew-policy/.

## kubernetes-BR-01-upgrade-tradeoffs-q01

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q01
format: mcq
difficulty: 4
tags: [version-skew, upgrade-order, control-plane]
source: https://kubernetes.io/releases/version-skew-policy/
last-verified: 2026-09-26
status: verified
```

### Stem

You upgrade the control plane before the nodes. A colleague argues nodes-first is safer "because workloads live there". Which fact defends control-plane-first as the only correct order?

### Options

- A) The control plane upgrades faster, so downtime is shorter that way
- B) Node upgrades are riskier, so postponing them reduces total risk
- C) The skew policy permits kubelets to be older than the apiserver (up to 3 minor versions) but never newer — nodes-first would create an unsupported newer-kubelet state
- D) etcd refuses connections from kubelets of mismatched versions

### Answer

C

### Why

Skew rules are directional: apiserver ≥ kubelet always, with kubelet allowed to lag up to 3 minors (a window that exists precisely so node fleets can be upgraded gradually *after* the control plane). A newer kubelet may use APIs and behaviors its older apiserver lacks — undefined, unsupported territory. So the order is forced regardless of risk appetite: control plane first, then nodes, one minor at a time for the control plane itself.

### Why not

- A) Speed is irrelevant to the ordering constraint.
- B) Risk sequencing is a preference; the skew policy is a hard compatibility contract that overrides it.
- D) Kubelets talk to the apiserver, not etcd; and the constraint is API compatibility, not connection refusal.

### Probe

Your fleet automation lags: nodes will sit 2 minors behind the control plane for a quarter. Is that a problem, and what's the hard limit?

## kubernetes-BR-01-upgrade-tradeoffs-q02

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q02
format: what-breaks
difficulty: 5
tags: [api-removals, deprecations, upgrade-planning]
source: https://kubernetes.io/docs/reference/using-api/deprecation-guide/
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team treats minor upgrades as "routine patching" and jumps a cluster forward without an API audit. Their GitOps repo still contains manifests using an API version removed in the new release. What breaks, and when?

### Scenario

The removed-API objects (say, a beta API that graduated and was dropped) are currently running and healthy. GitOps continuously applies the repo.

### Options

- A) All pods created from the removed API are killed as soon as the upgraded apiserver starts: each kubelet re-validates its running pods' original apiVersion against the new discovery document and terminates any whose group/version is gone
- B) Running workloads keep running (stored objects were migrated to newer versions), but every GitOps re-apply of the old-API manifests now fails — deployments break at the *next change*, hours or days after the upgrade
- C) Nothing breaks yet: removed versions stay readable and writable for one extra release behind a deprecation warning header, leaving until the following minor to migrate manifests before requests get rejected
- D) The upgrade fails preflight: `kubeadm upgrade plan` queries the apiserver for objects stored at to-be-removed versions and aborts with the list of offending manifests until they are converted with `kubectl-convert`

### Answer

B

### Why

API removal is a *request-path* event, not a data event: etcd objects are stored version-agnostically and served at surviving versions, so nothing dies at upgrade time. The failure detonates later, when CI/GitOps next submits the dead apiVersion and gets a 404/400 — an outage-shaped surprise disconnected from its cause. This is why upgrade planning includes an API audit (deprecation warnings from the apiserver, `kubectl-convert`, tools scanning manifests) *before* the version bump, and why "the upgrade went fine" is only half-verified until the first deploy after it.

### Why not

- A) The apiserver never terminates workloads over API versions; kubelets don't re-validate running pods against API changes.
- C) Removal means removal; the transition grace lived and died during the deprecation window.
- D) Neither kubeadm nor managed control planes scan your Git repos; preflight checks cover components, not client manifests.

### Probe

The audit finds 40 old-API manifests owned by 12 teams, and the upgrade is deadline-driven (CVE). Ship the upgrade or block on the migrations?

## kubernetes-BR-01-upgrade-tradeoffs-q03

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q03
format: order-steps
difficulty: 4
tags: [kubeadm-upgrade, procedure, safety]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
last-verified: 2026-09-26
status: verified
```

### Stem

Order a defensible kubeadm minor-version upgrade of a small production cluster (one control-plane node, several workers).

### Steps

- A) Take an etcd snapshot and record current component versions
- B) `kubeadm upgrade plan`, then `kubeadm upgrade apply v1.<next>` on the control plane
- C) Upgrade kubelet/kubectl packages on the control-plane node and restart the kubelet
- D) For each worker in turn: drain, upgrade kubeadm/kubelet packages, `kubeadm upgrade node`, restart kubelet, uncordon
- E) Verify: node versions, workload health, and a test deploy — before declaring success

### Answer

A, B, C, D, E

### Why

The snapshot first is the defense that costs a minute and covers the worst case (a botched control-plane upgrade with no rollback path — Kubernetes has no supported downgrade). Control plane before nodes satisfies skew; draining workers serializes disruption node-by-node and respects PDBs; and the test deploy at the end catches the request-path breakage (removed APIs, webhook incompatibilities) that healthy-looking pods hide.

### Probe

Where in this sequence would you insert a pause if the cluster ran a critical third-party operator, and what would you check?

## kubernetes-BR-01-upgrade-tradeoffs-q04

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q04
format: what-breaks
difficulty: 5
tags: [pdb, drain, deadlock]
source: https://kubernetes.io/docs/tasks/run-application/configure-pdb/
last-verified: 2026-09-26
status: verified
```

### Stem

During a rolling node upgrade, `kubectl drain` on one node hangs for an hour. Investigation finds a single-replica Deployment protected by a PDB with `minAvailable: 1`. Who is wrong here — the drain, the PDB, or the deployment — and what breaks if you force it?

### Scenario

The workload is a legacy internal tool; the node must be upgraded today. `drain` keeps retrying eviction; the PDB never allows it.

### Options

- A) Self-contradictory config — 1 replica with minAvailable 1 makes *zero* disruptions legal; force-deleting bypasses the PDB and takes the tool down hard, so the fix is scaling to 2 (or accepting a planned outage), then draining
- B) Nothing breaks under force: drain hands the pod to the kubelet on a healthy node, which live-migrates the container state over the pod network before the old node cordons, so the tool never drops a request
- C) The drain command is buggy: eviction is specified to escalate past a blocking PDB once the eviction API has returned 429 for the full `--timeout` window, so a drain that retries for an hour instead of force-evicting is a kubectl client defect
- D) The PDB should have been rejected at admission: the disruption controller validates minAvailable against the covered workload's replica count, and a policy that leaves zero evictable pods fails validation at create time

### Answer

A

### Why

PDBs answer "how much voluntary disruption is legal", and this one answers "none" — the eviction API honestly returns 429 forever, and drain honestly retries. The system is doing exactly what it was told; the *telling* was wrong. Breaking the deadlock is a judgment call under constraints: scale up first (costs resources, zero downtime), or announce a window and delete the pod deliberately (cheap, brief outage, honest about it). Force-drain "to unblock the upgrade" without either is choosing an unplanned outage over a planned one.

### Why not

- B) Live migration doesn't exist; force-delete kills the only replica.
- C) An auto-override would make PDBs decorative; the hang *is* the contract working.
- D) minAvailable ≥ replicas is legal (sometimes intentional, to block disruption during sensitive windows); admission can't know intent.

### Probe

The team says "just set terminationGracePeriod higher so it survives the drain". Why does that miss the point entirely?

## kubernetes-BR-01-upgrade-tradeoffs-q05

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q05
format: mcq
difficulty: 5
tags: [blue-green, in-place, migration-strategy]
source: https://kubernetes.io/docs/tasks/administer-cluster/cluster-upgrade/
last-verified: 2026-09-26
status: verified
```

### Stem

Constraints: a 60-node cluster runs revenue-critical stateless services plus two large StatefulSet databases on zonal PVs; the team is 4 engineers; upgrades have caused two past incidents. An architect proposes blue-green cluster upgrades (build a new cluster at n+1, migrate, tear down old). Which argument most strongly *defends in-place* upgrades for this environment instead?

### Options

- A) Blue-green doubles the cluster bill, since both clusters must run in parallel for as long as rollback is wanted
- B) In-place upgrades are always faster, and speed is what matters at 60 nodes
- C) New clusters can't reuse existing container images
- D) The StatefulSets' zonal PVs can't follow workloads to a new cluster — data migration becomes a live replication/restore project per database, dwarfing the risk the blue-green pattern was meant to remove

### Answer

D

### Why

Blue-green shines for stateless fleets: traffic shifts, rollback is DNS. Its cost lands exactly where this environment is weakest — persistent state. PVs are cluster-bound objects over zone-bound disks; moving the databases means snapshot/restore or logical replication with cutover, each a riskier operation than a rehearsed in-place upgrade. Changing one constraint flips the answer: all-stateless workloads (or storage on external managed databases) and blue-green becomes very defensible; a 4-person team is also thin for running two clusters mid-migration.

### Why not

- A) The doubled cost is real but temporary and budgetable; it is the weakest argument when a data-migration project is on the table.
- B) In-place is typically *slower* end-to-end (serialized node drains); its virtue here is state locality, not speed.
- C) Registries are cluster-external; images pull anywhere.

### Probe

Same environment, but the two databases move to a managed cloud DB next quarter. Does your answer change, and what's the new deciding constraint?

## kubernetes-BR-01-upgrade-tradeoffs-q06

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q06
format: what-breaks
difficulty: 5
tags: [surge-upgrades, capacity, cost]
source: https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/
last-verified: 2026-09-26
status: verified
```

### Stem

To avoid paying for surge nodes, a team upgrades their tightly-packed cluster (85% requested capacity) by drain-and-upgrade-in-place, no added capacity. What breaks mid-rollout?

### Scenario

Node drained, being upgraded — its former pods must fit into the remaining 15% headroom minus one node's worth of capacity.

### Options

- A) The evicted pods are compressed to fit: the scheduler lowers their CPU and memory requests proportionally, the way VPA would, until the backlog packs into the remaining headroom, trading performance for placement
- B) Evicted pods can't all reschedule — Pending backlog grows, PDBs on the still-running copies then block the *next* drain, and the rollout wedges mid-way with reduced redundancy until capacity is added anyway
- C) The scheduler enters an upgrade-aware mode: while a node is cordoned it schedules against node capacity instead of allocatable, borrowing the system-reserved headroom on each remaining node until the drain completes
- D) Nothing — drain is capacity-aware: before evicting, it requests a dry-run placement of every pod on the node from the scheduler and pauses the eviction loop until the cluster can absorb them all, so the rollout merely runs slowly

### Answer

B

### Why

Draining one node from a hot cluster subtracts capacity exactly when demand (the evicted pods) arrives. The second-order effect is the killer: workloads now running below desired replicas make their PDBs *stricter in effect*, so subsequent drains stall — the upgrade wedges partway, in the worst possible state (mixed versions, reduced redundancy, no rollback). Surge capacity isn't a luxury; it's the difference between a rolling upgrade and a slow-motion outage. The cost argument flips once you price an incident: one temporary node per zone is the cheap option.

### Why not

- A) Requests are never auto-shrunk; the VPA can adjust them but only by policy you configured, and not reactively mid-drain.
- C) No such upgrade mode exists; allocatable is physics plus reservation, not policy.
- D) Drain evicts against PDBs, not against future capacity forecasts; it will happily strand pods Pending.

### Probe

You have budget for surge capacity in only one form: bigger nodes or more nodes. Which do you pick for upgrade resilience, and why?

## kubernetes-BR-01-upgrade-tradeoffs-q07

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q07
format: mcq
difficulty: 5
tags: [upgrade-cadence, support-window, risk]
source: https://kubernetes.io/releases/patch-releases/
last-verified: 2026-09-26
status: verified
```

### Stem

Kubernetes ships ~3 minor releases a year, each supported ~14 months. A director asks: "why not upgrade once every two years instead of continuously?" Which is the strongest technical rebuttal?

### Options

- A) Falling out of support means running unpatched, and catching up later forces a *serial chain* of minor upgrades (the control plane can't skip minors) — compressing several releases' worth of API removals and behavior changes into one high-risk marathon
- B) It's mainly a cost problem: major clouds move out-of-window clusters onto extended-support pricing (EKS, for one, bills extended support above the standard control-plane rate), so a two-year pause becomes a bigger recurring line item than the upgrade engineering it was meant to avoid
- C) Two-year-old clusters can't run current container images: the nodes' pinned containerd predates newer OCI media types and manifest formats, so images built by up-to-date CI pipelines are rejected at pull time by the older runtime
- D) Old versions stop working when the window ends: managed platforms halt the control plane until you upgrade, and self-hosted clusters lose the published package repos and image tags their components pull from

### Answer

A

### Why

The math is unforgiving: at ~3 releases/year with a 14-month window, a 2-year pause puts you 5–6 minors behind and outside security support, and the way back is one-minor-at-a-time through every intermediate version — each with its own deprecations, each without the option to pause long (you're still unsupported until the end). Continuous small upgrades and rare big ones carry the *same total change*; the cadence choice only decides whether you absorb it in rehearsed slices or one unrehearsed cliff. (Some managed platforms do force upgrades eventually — but the core argument stands without it.)

### Why not

- B) Premium billing exists on some platforms but is the weakest framing; the engineering-risk argument is the load-bearing one.
- C) Container images don't couple to cluster versions.
- D) Nothing "stops working" — that overstates it and hands the director an easy rebuttal; the risks are unpatched CVEs and the catch-up cliff.

### Probe

Your org accepts the argument but can only staff one upgrade push per year. How do you spend it — and what do you automate first to change that math?

## kubernetes-BR-01-upgrade-tradeoffs-q08

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q08
format: what-breaks
difficulty: 5
tags: [webhooks, upgrades, hidden-dependencies]
source: https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/
last-verified: 2026-09-26
status: verified
```

### Stem

A control-plane upgrade completes clean. Hours later, nodes begin failing pod creations across several namespaces with webhook timeout errors. The policy webhook's own pods show TLS handshake failures against the new apiserver. What was missed in upgrade planning?

### Scenario

The webhook was pinned to an old library with a TLS/feature incompatibility surfaced by the new control-plane version. failurePolicy is Fail.

### Options

- A) The apiserver should have been configured to skip webhooks for system namespaces automatically — the exemption flag ships in kubeadm defaults and would have kept pod creation flowing while the webhook's own pods were unhealthy
- B) The webhook's certificate should have been regenerated during the upgrade: `kubeadm upgrade apply` rotates the cluster-CA-signed certs, and a webhook serving cert still chained to pre-rotation material fails the handshake against the new apiserver
- C) Third-party control-plane *extensions* (admission webhooks, CSI/CNI components, operators) have their own compatibility matrices against the Kubernetes version — the checklist validated core components but never the extension ecosystem against n+1
- D) Admission webhooks must be deleted before every control-plane upgrade and recreated after: ValidatingWebhookConfiguration objects bind to the apiserver version at registration, so upgrade runbooks delete and re-register them to refresh that version binding

### Answer

C

### Why

A modern cluster's real compatibility surface is core *plus* everything wired into its request path and node lifecycle: admission webhooks, CSI drivers, CNI, ingress controllers, operators. Each publishes supported-Kubernetes ranges; any one of them can turn a "clean" upgrade into a delayed outage — with fail-closed webhooks being the sharpest edge because they convert their own failure into everyone's failure. Defensible upgrade planning includes an extension inventory with version-range checks and a staging cluster at n+1 running the *same* extension stack.

### Why not

- A) Excluding kube-system via namespaceSelector is good hygiene but wouldn't have saved the several application namespaces failing here.
- B) Cert rotation is routine and unrelated to a version-compatibility break.
- D) Removing policy enforcement during upgrades would be its own security incident; no such practice exists.

### Probe

How would you have caught this pre-upgrade without a full staging environment — what's the minimum viable canary for the webhook path?

## kubernetes-BR-01-upgrade-tradeoffs-q09

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q09
format: mcq
difficulty: 5
tags: [rollback, etcd-restore, forward-fix]
source: https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/
last-verified: 2026-09-26
status: verified
```

### Stem

Six hours after a control-plane upgrade, a subtle scheduler regression is degrading a fraction of workloads. Someone proposes "restore the pre-upgrade etcd snapshot to roll back". What is the decisive argument against?

### Options

- A) A restore requires deleting all worker nodes first: etcd's revision counter resets on restore, and kubelets whose cached resourceVersions run ahead of the new counter are rejected until each node is removed and re-joined to the cluster
- B) Rollback is fine, but only within the first hour after upgrading: the apiserver holds compaction back from garbage-collecting the pre-upgrade revisions for roughly that window, and once they are compacted away the old snapshot no longer applies cleanly
- C) The snapshot is already invalid: `etcdutl snapshot restore` checks the cluster version stamped in the snapshot header against the running binary, and a snapshot taken under the previous Kubernetes minor version fails that compatibility check
- D) The snapshot restores *cluster state*, not binaries — it erases six hours of legitimate changes (deploys, scaling, new objects) while the regression lives in the component version; the proportionate response is a forward fix or component rollback

### Answer

D

### Why

Two categories get conflated under "rollback": component versions (binaries — downgrading a minor is unsupported for the control plane, though a *single misbehaving component* can sometimes be pinned back a patch) and cluster data (etcd — restoring rewinds every object mutation since the snapshot, a cluster-wide time machine). Using the data tool for a binary problem maximizes collateral damage. With a running-but-degraded cluster, the defensible ladder is: mitigate (scheduler config, affinity workarounds), patch-fix forward, and treat etcd restore as the disaster tool it is.

### Why not

- A) No such requirement exists; nodes reconcile against whatever state the control plane serves.
- B) Time elapsed changes the *size* of the data loss, not the category error.
- C) Snapshots restore fine; etcd's format is stable across the Kubernetes versions in play.

### Probe

Same scenario, but the upgrade corrupted RBAC objects cluster-wide and nothing can deploy. Does the etcd restore become the right call, and what do you do about the six-hour gap?

## kubernetes-BR-01-upgrade-tradeoffs-q10

```yaml
id: kubernetes-BR-01-upgrade-tradeoffs-q10
format: order-steps
difficulty: 5
tags: [fleet-rollout, canary-clusters, risk-staging]
source: https://kubernetes.io/releases/version-skew-policy/
last-verified: 2026-09-26
status: verified
```

### Stem

You run 12 clusters across dev, staging, and three production regions. Order the fleet-wide rollout of a new minor version so that blast radius grows only as evidence accumulates.

### Steps

- A) Upgrade dev clusters; soak while running conformance and extension-compatibility checks
- B) Upgrade staging (production-like extensions and workloads); soak through at least one full deploy cycle of every team
- C) Upgrade the lowest-traffic production region; monitor SLOs through a full traffic cycle (including peak)
- D) Upgrade the remaining production regions one at a time, gated on the previous region's soak
- E) Update the fleet baseline: record the version as default for new clusters and close the rollout

### Answer

A, B, C, D, E

### Why

Each stage is chosen to surface a different failure class before it can hurt: dev catches gross breakage cheaply; staging catches extension and *deploy-path* breakage (the removed-API class only shows when teams actually deploy); the first production region catches load- and scale-dependent regressions the smaller environments physically can't. Region-serial rollout keeps a known-good region as live fallback for traffic failover — the fleet-level analogue of maxUnavailable. The discipline that makes it real: gates are SLO measurements and completed deploy cycles, not calendar days.

### Probe

A critical CVE in the apiserver drops mid-rollout, patched only in the new version. Which stages do you compress, which do you refuse to skip, and why?
