---
lesson: kubernetes-BR-02-multi-tenancy-defense
title: "Multi-tenancy: defend your choice"
skill: kubernetes
track: networking
level: BR
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 10
updated: 2026-09-26
---

# Multi-tenancy: defend your choice

Bar-raiser lesson. Canonical background: kubernetes.io/docs/concepts/security/multi-tenancy/.

## kubernetes-BR-02-multi-tenancy-defense-q01

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q01
format: mcq
difficulty: 5
tags: [namespace-tenancy, cluster-per-tenant, isolation-models]
source: https://kubernetes.io/docs/concepts/security/multi-tenancy/
last-verified: 2026-09-26
status: verified
```

### Stem

Constraints: 40 *internal* product teams, one platform team of 6, workloads are trusted first-party code, cost pressure is high. You chose namespace-per-team on shared clusters over cluster-per-team. Which argument best defends that choice?

### Options

- A) Cluster-per-team stops being technically possible past roughly 10 clusters: kubeconfig context limits, node-pool IP allocation, and per-account cloud quota ceilings hard-cap fleet size well below 40 separate control planes
- B) With trusted workloads, the main risks are accidental interference and noisy neighbors — exactly what namespaces + RBAC + quotas + NetworkPolicy handle — while 40 clusters would multiply control-plane cost and upgrade surface by 40
- C) NetworkPolicies are scoped to one cluster's CNI — with separate clusters, team-to-team calls cross as plain external traffic no policy can select, so only the shared model lets the platform enforce network rules between teams
- D) Namespaces provide kernel-level isolation equivalent to separate clusters: each namespace maps to its own Linux namespace set and cgroup subtree, so even a container escape stays contained at the namespace boundary exactly as a cluster boundary would contain it

### Answer

B

### Why

The tenancy decision hinges on the trust model: soft multi-tenancy (teams of one org, accidental-harm threat model) is namespaces' home turf, and the shared-cluster dividend is operational — one control plane to secure, upgrade, and monitor instead of 40. Flip one constraint — untrusted third-party code — and the defense collapses: namespaces share a kernel and control plane, and container escape or noisy-neighbor exhaustion crosses tenant lines, pushing you toward stronger boundaries (dedicated nodes, sandboxed runtimes, or separate clusters).

### Why not

- A) Fleet tooling manages hundreds of clusters; the constraint is the 6-person team's capacity, not possibility.
- C) True but irrelevant to the choice — it's not why shared wins here.
- D) Overclaims — namespaces are an API-scoping construct; the kernel is shared, which is precisely the soft/hard boundary line.

### Probe

Two of the 40 teams now want to run customer-submitted plugins (untrusted code). Do you split them out, and to what — separate namespaces with sandboxed runtimes, dedicated node pools, or a separate cluster?

## kubernetes-BR-02-multi-tenancy-defense-q02

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q02
format: what-breaks
difficulty: 5
tags: [network-isolation, default-open, lateral-movement]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team builds namespace-per-tenant isolation with RBAC and quotas but ships no NetworkPolicies, reasoning "RBAC already isolates tenants". A tenant's pod is compromised. What does the attacker get?

### Scenario

Policy-capable CNI installed; flat pod network; in-cluster services use ClusterIP + DNS.

### Options

- A) Free lateral movement: the pod network is default-allow, so the attacker can reach every pod and Service in every other tenant's namespace — RBAC constrained API calls, never packets
- B) Nothing — RBAC blocks cross-namespace network connections
- C) Only NodePort services, since ClusterIPs are namespace-scoped
- D) Only pods in the same namespace, since DNS doesn't resolve across namespaces

### Answer

A

### Why

RBAC and networking are orthogonal control planes: RBAC gates *API-server verbs*; the CNI moves *packets*, and the Kubernetes network model is deliberately flat and NAT-less with no default deny. Cross-namespace DNS (`svc.ns.svc.cluster.local`) even hands the attacker a service directory. Network tenancy requires an explicit floor: a default-deny ingress (at minimum) policy stamped into every tenant namespace, with allow rules opening only intended paths — the difference between "compromised one pod" and "compromised the cluster's east-west plane".

### Why not

- B) The confusion this option encodes — RBAC as firewall — is the exact gap being exploited.
- C) ClusterIPs are namespaced *objects* but cluster-reachable *addresses*.
- D) DNS resolves cluster-wide by design; namespaces scope names, not reachability.

### Probe

You add default-deny ingress everywhere and things break: cross-tenant on purpose integrations, monitoring scrapes, DNS. What's the minimal standing allow-set every tenant namespace needs?

## kubernetes-BR-02-multi-tenancy-defense-q03

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q03
format: cloze-config
difficulty: 4
tags: [default-deny, network-policy, baseline]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/#default-deny-all-ingress-traffic
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the selector that makes this the namespace's default-deny-ingress baseline — selecting *every* pod while allowing nothing in.

### Config

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
  namespace: tenant-a
spec:
  ____: {}
  policyTypes:
    - Ingress
```

### Answer

`podSelector`

### Why

The empty (`{}`) podSelector selects all pods in the namespace; combined with `policyTypes: [Ingress]` and *no* ingress rules, every selected pod becomes isolated for ingress — deny-by-default. Additional policies are purely additive allows on top. This one object per namespace is the foundation of network tenancy; its egress twin (`policyTypes: [Egress]`) completes the cage but demands the DNS-allow carve-out or the namespace goes dark.

### Probe

Why is `podSelector: {}` with an empty `ingress: []` list equivalent to omitting the ingress key entirely — and which of the two survives a strategic-merge patch more predictably?

## kubernetes-BR-02-multi-tenancy-defense-q04

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q04
format: mcq
difficulty: 5
tags: [crds, cluster-scoped, tenancy-leaks]
source: https://kubernetes.io/docs/concepts/security/multi-tenancy/
last-verified: 2026-09-26
status: verified
```

### Stem

Namespace-based tenancy is working until two tenant teams both want to install operators that ship CRDs. What structural problem surfaces?

### Options

- A) Each CRD requires its own dedicated node pool
- B) CRDs are cluster-scoped: one tenant's definition (name, version, schema) becomes every tenant's reality — version conflicts between the two teams' operators can't be isolated by namespaces at all
- C) Operators cannot watch namespaced resources without cluster-admin
- D) CRDs consume so much etcd space that quotas are exceeded

### Answer

B

### Why

Namespaces scope *instances*, but type definitions are cluster-global — if tenant A needs cert-manager v1.14's CRDs and tenant B needs v1.12's, they're fighting over one object; whoever upgrades it changes schema/conversion behavior for both. This is the canonical example of namespace tenancy's ceiling: some resources (CRDs, webhooks, ClusterRoles, StorageClasses, the kernel) simply have no namespaced form, so shared-cluster tenants inevitably share governance of them. Mitigations are process (platform-owned operator catalog, one version fleet-wide) or architecture (virtual control planes / separate clusters for teams needing API-machinery autonomy).

### Why not

- A) CRDs are API objects with no node placement dimension.
- C) Operators can be scoped to namespaces with ordinary Roles for watching; that's routine.
- D) Definition objects are tiny; storage is not the issue.

### Probe

A "virtual cluster" product (per-tenant apiserver over shared nodes) claims to solve this. What does it actually isolate, and what does it still share?

## kubernetes-BR-02-multi-tenancy-defense-q05

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q05
format: what-breaks
difficulty: 5
tags: [resource-quota, noisy-neighbor, limitrange]
source: https://kubernetes.io/docs/concepts/policy/resource-quotas/
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team sets ResourceQuota per tenant namespace (CPU/memory requests and limits) and declares the noisy-neighbor problem solved. A tenant's workload then degrades everyone on its nodes anyway. Through which channel?

### Scenario

The offending pods stay comfortably inside their CPU/memory quota.

### Options

- A) The tenant annotated their pods to opt out of cgroup enforcement — the kubelet's `--cgroups-per-qos` behavior can be overridden per workload, so their containers burst past limits while quota accounting still shows them comfortably in-bounds
- B) The quota never took effect: ResourceQuota objects are evaluated only in the `default` namespace unless the apiserver's quota admission plugin is configured per-namespace, so every tenant namespace has been running effectively uncapped since onboarding
- C) Nothing else is shareable once CPU and memory are capped: the remaining channels (disk, NIC) are virtualized per-pod by the container runtime, so an in-quota workload physically can't degrade a neighbor — the cause must be off-node
- D) Quotas don't meter disk I/O and network bandwidth contention, ephemeral-storage pressure triggering node evictions, PID exhaustion, or kernel-level contention — quota governs scheduler-reserved compute, not every shared resource on a node

### Answer

D

### Why

ResourceQuota aggregates *declared requests/limits* per namespace; the node, meanwhile, shares dozens of unmetered channels — disk IOPS, NIC bandwidth, conntrack entries, PIDs (cappable via kubelet `podPidsLimit`), inode churn, page cache. A log-flooding or I/O-heavy workload degrades co-tenants while its CPU graph looks innocent. Hard noisy-neighbor guarantees need node-level tenancy: dedicated node pools per tenant via taints + nodeSelectors, which trades bin-packing efficiency for interference isolation — the same soft/hard dial as everywhere in multi-tenancy.

### Why not

- A) Pod-level cgroup enforcement isn't tenant-disableable; no such flag exists.
- B) Quota objects bind to the namespace they're created in; that part worked fine.
- C) The list of node-shared resources beyond CPU/RAM is long; assuming otherwise is the misconception in play.

### Probe

Which single unmetered channel would you instrument *first* on shared tenant nodes, and what signal tells you it's the one biting?

## kubernetes-BR-02-multi-tenancy-defense-q06

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q06
format: mcq
difficulty: 5
tags: [pod-security, sandboxing, runtime-isolation]
source: https://kubernetes.io/docs/concepts/security/pod-security-standards/
last-verified: 2026-09-26
status: verified
```

### Stem

For a SaaS platform executing *customer-supplied* code in pods, the security lead insists Pod Security Standards `restricted` is insufficient and demands sandboxed runtimes (gVisor/Kata) or micro-VMs. What is the strongest version of her argument?

### Options

- A) `restricted` hardens pod configuration but every container still calls the shared host kernel directly — one kernel 0-day crosses all tenants; sandboxes interpose an independent boundary (userspace kernel or VM) so guest-kernel compromise isn't host compromise
- B) Sandboxed runtimes are faster, so the security comes free: gVisor's userspace kernel short-circuits the host syscall path and Kata's virtio devices batch I/O, meaning moving customer code onto RuntimeClass sandboxes improves tail latency while the isolation rides along at no cost
- C) `restricted` cannot block containers from running as root: runAsNonRoot stays a workload-author field that the PSS admission labels don't override, so customer pods can still run as UID 0 and only a sandboxed runtime actually takes that away
- D) PSS only applies to kube-system, not tenant namespaces: the admission controller's built-in exemption list covers tenant namespaces by default, so `restricted` labels never attach to customer workloads and a runtime-level control is the only one that binds

### Answer

A

### Why

PSS restricted narrows the attack surface (no privilege escalation, dropped capabilities, seccomp on) but the trust anchor stays the host kernel's syscall interface — one boundary, shared by all tenants. For adversarial code, defense-in-depth demands a second boundary that fails independently: gVisor's userspace kernel or Kata's per-pod VM means the attacker must beat *two* dissimilar layers. The tradeoff she's implicitly accepting: syscall-emulation overhead, some compatibility loss, and operational complexity (RuntimeClass per workload) — justified by the threat model, unnecessary for trusted first-party code.

### Why not

- B) Sandboxes cost performance; the argument must justify that cost, not deny it.
- C) restricted *does* enforce runAsNonRoot; this understates PSS to make a strawman.
- D) PSS applies per-namespace wherever labeled; scope isn't the issue.

### Probe

Product wants GPU access for these customer workloads. Which sandbox option survives that requirement, and what new sharing does the GPU itself introduce?

## kubernetes-BR-02-multi-tenancy-defense-q07

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q07
format: what-breaks
difficulty: 5
tags: [dns-isolation, information-leak, coredns]
source: https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/
last-verified: 2026-09-26
status: verified
```

### Stem

Tenants on a shared cluster are network-isolated with strict NetworkPolicies. A tenant demonstrates they can still *enumerate other tenants' services* — names, namespaces, and ClusterIPs — without any packet reaching a tenant workload. How?

### Scenario

Standard CoreDNS deployment; DNS egress to kube-dns is (necessarily) allowed from all namespaces.

### Options

- A) NetworkPolicies never apply to UDP: the CNI programs connection-tracking rules that UDP's connectionless datagrams never match, so every UDP service in the cluster — DNS, metrics, syslog — stays reachable from any pod no matter what the policies declare
- B) CoreDNS query logs are world-readable via the API aggregation layer: any authenticated pod can fetch the kube-dns Service's `/logs` subresource, which lists every name other tenants have resolved along with the querying pod IPs
- C) Cluster DNS is a shared oracle: resolving guessable names like `api.tenant-b.svc.cluster.local` or walking SRV/PTR records confirms other tenants' service existence and addresses — NetworkPolicy allowed the DNS path because everything needs it
- D) kube-proxy publishes the full Service list on every node's metrics port by default: port 10249 exports one labeled series per Service carrying name, namespace, and ClusterIP, scrapeable from any pod that can reach a node address

### Answer

C

### Why

DNS must stay open for the cluster to function, and CoreDNS happily serves *any* namespace's records to *any* pod — service discovery was designed cluster-global. Confirming `postgres.tenant-b` exists (and its ClusterIP) is reconnaissance: it maps targets for the day a policy gap or CVE opens a path, and names alone can leak business facts. Countermeasures trade complexity for opacity: per-tenant DNS views/policies in CoreDNS config (e.g. its firewall/policy plugins), unguessable namespace naming, or per-tenant virtual clusters with their own DNS. Defensible position for soft tenancy: accept the leak, document it; for hostile tenancy: it's disqualifying for the shared-DNS model.

### Why not

- A) NetworkPolicy handles UDP like TCP; the leak needs no policy hole at all.
- B) CoreDNS logs aren't exposed via the API to tenants under normal RBAC.
- D) kube-proxy's metrics don't enumerate Services to unprivileged pods, and the vector described doesn't need them.

### Probe

Rank the three countermeasures (CoreDNS per-tenant policy, naming opacity, virtual clusters) by engineering cost vs. leak coverage. Which do you actually ship first?

## kubernetes-BR-02-multi-tenancy-defense-q08

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q08
format: order-steps
difficulty: 4
tags: [tenant-onboarding, guardrails, provisioning]
source: https://kubernetes.io/docs/concepts/security/multi-tenancy/
last-verified: 2026-09-26
status: verified
```

### Stem

Order a defensible automated tenant-onboarding pipeline for namespace-based tenancy, so no tenant ever exists without its guardrails.

### Steps

- A) Create the namespace with PSS labels (enforce=restricted) already set
- B) Apply ResourceQuota and LimitRange (defaults so quota-less pods aren't rejected blind)
- C) Apply the default-deny NetworkPolicy baseline plus standard allows (DNS, monitoring)
- D) Create the tenant's RBAC: group-bound RoleBinding to a platform-owned ClusterRole (edit-minus-dangerous-verbs)
- E) Hand over access: register the tenant's group in SSO/OIDC mapping and run a conformance probe that asserts each guardrail actually rejects a violation

### Answer

A, B, C, D, E

### Why

Ordering is the guardrail: security context (A–C) lands *before* any human gets credentials (D–E), so there is no window where a tenant can create unrestricted pods. LimitRange rides with quota because quota-without-defaults bounces every request-less pod — a classic onboarding papercut. The final probe matters most: guardrails that were applied but never *tested to reject* have a way of being silently broken by later refactors; asserting a violation fails is the only proof the cage is closed.

### Probe

A tenant requests an exemption: their ML workload needs privileged mode for a device driver. What's your process answer — exemption in place, dedicated pool, or refusal — and what precedent does each set?

## kubernetes-BR-02-multi-tenancy-defense-q09

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q09
format: debug-snippet
difficulty: 5
tags: [rbac-tenancy, secrets, cross-tenant-access]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/
last-verified: 2026-09-26
status: verified
```

### Stem

A security review of a shared cluster's tenant RBAC finds this binding in every tenant namespace. The reviewer flags it as a cross-tenant risk even though it's namespaced. Why?

### Code

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: tenant-admin
  namespace: tenant-a
subjects:
  - kind: Group
    name: tenant-a-devs
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: ClusterRole
  name: admin        # built-in
  apiGroup: rbac.authorization.k8s.io
```

### Options

- A) The binding is fine; the reviewer is wrong: `admin` aggregates only namespaced rules, the RoleBinding pins them to tenant-a, and the built-in role already excludes quota and namespace-object writes, so nothing the tenant does can reach beyond their own namespace boundary
- B) Group subjects are forbidden in multi-tenant clusters: group membership is asserted by the IdP token rather than recorded in cluster state, so the platform cannot audit who holds tenant-a-devs at any moment — bindings must name individual users
- C) `admin` includes creating Roles and RoleBindings — the tenant can grant *any subject* (other tenants' users, ServiceAccounts they can name) access inside the namespace and mount any resident ServiceAccount into pods, making it a bridgehead for privilege chains
- D) The `admin` ClusterRole grants cluster-wide access despite the RoleBinding: aggregated ClusterRole rules are resolved cluster-wide at authorization time, so tenant-a-devs effectively holds admin in every namespace, not just tenant-a

### Answer

C

### Why

Scoping is intact (the grant stays inside tenant-a), but *delegation* is now tenant-controlled: `admin` can write RoleBindings, so tenant-a can invite arbitrary identities in — including a compromised or colluding subject from another tenant. (Running pods as any ServiceAccount resident in the namespace is already possible with `edit`, per the RBAC docs; what `admin` adds is control of the guest list.) The defensible pattern for tenancy is `edit`-level (no RBAC verbs) plus platform-owned binding management, keeping the who-may-enter decision with the platform. `admin` is for namespaces whose owner you'd trust with the guest list.

### Why not

- A) The reviewer's flag is precise: RBAC-write inside a tenancy boundary is delegation of the boundary itself.
- B) Group subjects are standard practice (SSO mapping); the issue is which role, not which subject kind.
- D) RoleBinding scope genuinely contains the ClusterRole's rules to the namespace — that part works as designed.

### Probe

You downgrade tenants to `edit`. A team complains their CD tool needs to create ServiceAccounts and Roles for its own operators. Where do you put that capability without re-opening the hole?

## kubernetes-BR-02-multi-tenancy-defense-q10

```yaml
id: kubernetes-BR-02-multi-tenancy-defense-q10
format: mcq
difficulty: 5
tags: [tenancy-spectrum, decision-framework, constraints]
source: https://kubernetes.io/docs/concepts/security/multi-tenancy/
last-verified: 2026-09-26
status: verified
```

### Stem

Across namespace-tenancy → dedicated node pools → virtual control planes → cluster-per-tenant, isolation strengthens while efficiency and operational simplicity fall. Which single question most decisively picks the point on that spectrum?

### Options

- A) "What's our cloud budget?" — cost decides isolation: each tier's control-plane and node overhead is priced, so the highest isolation the budget clears is the right point, since any tier can be hardened further once it's paid for
- B) "How many tenants will we have?" — count determines architecture: below roughly twenty tenants the per-cluster overhead stays affordable, above that only namespace tenancy scales, so the number picks the spectrum point before any threat discussion
- C) "Which CNI do we run?" — network plugin capabilities set the ceiling: an eBPF CNI with per-flow policy makes shared namespaces equivalent to dedicated node pools, while a basic plugin forces cluster-per-tenant whatever the threat model says
- D) "What happens if one tenant fully compromises their own workloads — what must they still *not* be able to touch?" — the answer names the boundary that must hold, and each spectrum point holds different boundaries

### Answer

D

### Why

It's the threat-model question in operational clothing: if the answer is "other teams' quota" you're at namespaces; "other tenants' node-local resources and kernel" demands dedicated nodes or sandboxes; "API machinery, CRDs, versions" pushes virtual control planes; "everything, contractually, with auditable blast radius" is cluster-per-tenant. Count, cost, and CNI shape the implementation *within* the chosen point — they can veto an option, but they can't tell you which boundary must hold. Leading with them produces architectures that optimize the wrong invariant.

### Why not

- A) Budget constrains but doesn't specify — the cheapest architecture that holds the required boundary is the actual objective function.
- B) 5 hostile tenants need more isolation than 500 internal teams; count correlates weakly with the boundary requirement.
- C) CNI choice matters one layer down (policy enforcement quality), after the isolation tier is picked.

### Probe

Your answer to the compromise question differs per tenant (3 hostile, 37 trusted). Defend running a mixed-mode platform versus forcing everyone to the strictest tier.
