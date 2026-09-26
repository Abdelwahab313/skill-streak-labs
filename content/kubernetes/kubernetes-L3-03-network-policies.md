---
lesson: kubernetes-L3-03-network-policies
title: NetworkPolicies
skill: kubernetes
track: networking
level: L3
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# NetworkPolicies

## kubernetes-L3-03-network-policies-q01

```yaml
id: kubernetes-L3-03-network-policies-q01
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: mcq
difficulty: 3
tags: [isolation-model, defaults]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

No NetworkPolicy in the cluster selects pod `api-7f9c`. What traffic can reach
it?

### Options

- A) Only pod-to-pod traffic — external clients are dropped until a policy admits them
- B) No traffic — every flow must first be allowed by an explicit ingress rule
- C) Any traffic — the pod is non-isolated until some policy selects it
- D) Only traffic from pods in its own namespace, the implicit trust boundary

### Answer

C

### Why

The NetworkPolicy model is default-allow: a pod is "non-isolated" for a
direction until at least one policy both selects it and lists that direction
in `policyTypes`. Only then does it flip to default-deny-except-allowed for
that direction. There is no cluster-wide implicit deny.

### Why not

- A) External reachability is a routing/Service concern, not something the
  policy model denies by default.
- B) That is firewall-style default-deny thinking; Kubernetes inverted it
  deliberately so bare clusters "just work".
- D) Namespaces are a naming boundary, not a network boundary; nothing
  namespace-scoped blocks traffic by default.

## kubernetes-L3-03-network-policies-q02

```yaml
id: kubernetes-L3-03-network-policies-q02
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: cloze-config
difficulty: 3
tags: [default-deny, pod-selector]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

This manifest is the canonical "default deny all ingress" policy for a
namespace — it must select *every* pod there. Fill in the blank.

### Config

```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny-ingress
spec:
  podSelector: ____
  policyTypes:
  - Ingress
```

### Answer

`{}`

### Why

An empty `podSelector` (`{}`) selects all pods in the policy's namespace, so
every pod becomes isolated for ingress. With no `ingress` rules listed,
nothing is allowed — the standard baseline before adding per-app allow
policies. Current API docs make the field optional (an omitted `podSelector`
defaults to the same empty selector), but `{}` states the intent explicitly and
also works on older clusters where the field was required.

## kubernetes-L3-03-network-policies-q03

```yaml
id: kubernetes-L3-03-network-policies-q03
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: debug-snippet
difficulty: 4
tags: [namespace-selector, and-or-semantics]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

This policy was meant to allow ingress to the database *only* from pods
labelled `role: client` running in namespaces labelled `env: prod`. A security
review finds it allows far more. Why?

### Code

```yaml
spec:
  podSelector:
    matchLabels:
      app: db
  policyTypes:
  - Ingress
  ingress:
  - from:
    - namespaceSelector:
        matchLabels:
          env: prod
    - podSelector:
        matchLabels:
          role: client
```

### Options

- A) Listing only `Ingress` under `policyTypes` implicitly leaves an allow-all egress rule active, so the db pods can open connections anywhere
- B) The `podSelector` under `from` matches `role: client` pods cluster-wide — in every namespace, not just the policy's own
- C) The two selectors are separate `from` elements, so they OR: any pod in any `env: prod` namespace, plus any local `role: client` pod
- D) `namespaceSelector` cannot be combined with `podSelector` in one rule, so the API server silently ignores the second list entry

### Answer

C

### Why

Each element of the `from` array is an independent allow rule. To AND the two
conditions they must live in a *single* element (one `-` with both
`namespaceSelector` and `podSelector`). As written, the list ORs them —
one-character YAML indentation separating "clients in prod" from "everything
in prod, or any local client". This is the most-cited NetworkPolicy footgun in
the docs.

### Why not

- A) `policyTypes` only declares which directions the policy isolates; it
  grants nothing.
- B) A bare `podSelector` in `from` is scoped to the policy's own namespace,
  never cluster-wide.
- D) The combined form is explicitly supported — that's precisely the fix.

## kubernetes-L3-03-network-policies-q04

```yaml
id: kubernetes-L3-03-network-policies-q04
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: mcq
difficulty: 3
tags: [additivity, policy-combination]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

Two NetworkPolicies select the same pod for ingress: one allows traffic from
`team-a` pods, the other from `team-b` pods. What is the effective rule?

### Options

- A) Only the intersection — traffic must satisfy both policies
- B) Traffic from both team-a and team-b pods is allowed — the union
- C) Only team-a, because the older policy wins
- D) Neither — conflicting policies cancel out and deny everything

### Answer

B

### Why

NetworkPolicies are additive and cannot conflict: the allowed set is the union
of everything any applicable policy allows. There are no deny rules and no
ordering/precedence, so you can never *narrow* access by adding a policy —
only widen it. Restricting further means editing or removing existing allows.

### Why not

- A) Intersection semantics belong to admission/validation stacks, not the
  NetworkPolicy model.
- C) There is no policy precedence or age-based ordering to win with.
- D) "Conflict → deny" imports firewall rule-clash intuition; the model was
  designed so conflicts cannot exist.

## kubernetes-L3-03-network-policies-q05

```yaml
id: kubernetes-L3-03-network-policies-q05
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: fill-blank
difficulty: 4
tags: [namespace-labels, metadata-name]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

You want to allow ingress from exactly one namespace, `billing`, by *name*.
The control plane maintains an immutable label on every namespace for this.
Fill in the label key.

### Code

```yaml
ingress:
- from:
  - namespaceSelector:
      matchLabels:
        ____: billing
```

### Answer

`kubernetes.io/metadata.name`

### Why

`namespaceSelector` matches labels, not names — so Kubernetes sets the
immutable label `kubernetes.io/metadata.name: <namespace-name>` on every
namespace. Selecting on it is the supported way to target a namespace by name
without requiring teams to hand-label namespaces (and without the risk of the
label being edited away).

## kubernetes-L3-03-network-policies-q06

```yaml
id: kubernetes-L3-03-network-policies-q06
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: what-breaks
difficulty: 3
tags: [cni-enforcement, silent-failure]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Scenario

A team applies a full set of default-deny plus allow policies to a cluster
whose network plugin does not implement NetworkPolicy enforcement. All
manifests apply cleanly, `kubectl get networkpolicy` lists them.

### Stem

What actually happens to traffic?

### Options

- A) Nothing changes — every flow that worked before still works
- B) The API server enforces the policies itself as a fallback
- C) Traffic is denied, because stored policies always take effect
- D) Pods selected by the policies fail to schedule until a CNI supports them

### Answer

A

### Why

NetworkPolicy is an API contract enforced entirely by the network plugin (or a
policy controller). Without an implementation, policies are inert objects:
they validate, store, and list — and block nothing. This silent no-op is the
nastiest failure mode in the feature: audits pass on YAML while the wire is
wide open. Always test enforcement with a real connection probe.

### Why not

- B) The API server never touches the dataplane; it stores intent only.
- C) `kubectl get` proving existence is exactly the trap — storage is not
  enforcement.
- D) Scheduling is independent of network policy support; nothing gates pods
  on it.

## kubernetes-L3-03-network-policies-q07

```yaml
id: kubernetes-L3-03-network-policies-q07
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: mcq
difficulty: 4
tags: [policy-types, defaults]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

A NetworkPolicy omits `policyTypes` entirely and contains only an `ingress`
rules list. Which directions does it isolate for the selected pods?

### Options

- A) Both ingress and egress
- B) Ingress only
- C) Neither, because `policyTypes` is required
- D) Egress only

### Answer

B

### Why

When `policyTypes` is omitted, `Ingress` is always set, and `Egress` is added
only if the policy has egress rules. With only an `ingress` list, the policy
isolates ingress alone — egress stays wide open. The subtle corollary: a
policy with only egress rules gets *both* types inferred, which surprises
people writing egress-only allows.

### Why not

- A) Both would require egress rules (or an explicit `policyTypes` listing
  both).
- C) The field is optional precisely because of these inference defaults.
- D) Egress is never inferred without egress rules present.

## kubernetes-L3-03-network-policies-q08

```yaml
id: kubernetes-L3-03-network-policies-q08
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: what-breaks
difficulty: 4
tags: [egress, dns, default-deny]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Scenario

You apply a default-deny-egress policy (`podSelector: {}`,
`policyTypes: [Egress]`, no rules) to namespace `app`, then add one egress
allow to the `payments` Service's pods on TCP 443. Deploys start failing:
apps report "no such host" for `payments.app.svc.cluster.local`.

### Stem

What did the policy miss?

### Options

- A) A matching ingress allow on the payments pods so they can accept the connection
- B) The `endPort` field on the port entry — the API requires it even when allowing a single port like 443
- C) A namespaceSelector for kube-system, since all cluster egress implicitly transits that namespace first
- D) Egress to the cluster DNS service on port 53 (UDP/TCP) — name resolution is now blocked

### Answer

D

### Why

Egress isolation blocks *all* outbound connections not explicitly allowed —
including the DNS lookups that precede them. The app never reaches 443 because
resolving `payments.app.svc...` requires UDP/TCP 53 to the DNS pods, which the
policy now denies. Every default-deny-egress rollout needs a DNS allow rule
(commonly to `kube-system` pods labelled `k8s-app=kube-dns` on port 53) or
name resolution dies first. "No such host" rather than "connection refused" is
the tell.

### Why not

- A) The error is at resolution, before any packet toward payments; ingress on
  the target isn't reached yet (and may separately be needed).
- B) `endPort` only expresses port *ranges*; single ports don't need it.
- C) Traffic doesn't "transit" kube-system; the DNS allowance is needed
  because the DNS *pods* live there, not because of routing.

## kubernetes-L3-03-network-policies-q09

```yaml
id: kubernetes-L3-03-network-policies-q09
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: cloze-config
difficulty: 3
tags: [ipblock, cidr-exceptions]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

This egress rule should allow the whole `172.17.0.0/16` range while carving
out `172.17.1.0/24`. Fill in the field name.

### Config

```yaml
egress:
- to:
  - ipBlock:
      cidr: 172.17.0.0/16
      ____:
      - 172.17.1.0/24
```

### Answer

`except`

### Why

`ipBlock.except` subtracts CIDRs from the allowed `cidr` — the only
subtractive construct in the whole NetworkPolicy API. Note ipBlock is meant
for cluster-*external* IPs: pod IPs are ephemeral, and NAT along
ingress/egress paths can rewrite addresses before or after policy evaluation,
so matching pod traffic by CIDR is unreliable.

## kubernetes-L3-03-network-policies-q10

```yaml
id: kubernetes-L3-03-network-policies-q10
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: mcq
difficulty: 4
tags: [endport, port-ranges]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

You need one egress rule covering the TCP port range 32000–32768. Which
constraint applies to expressing this with `endPort`?

### Options

- A) `endPort` replaces `port`; you set only `endPort: 32768`
- B) The range must be listed as 769 separate port entries
- C) `endPort` works only for ingress rules, not egress
- D) `endPort` must be ≥ `port`, and `port` must be set (and numeric)

### Answer

D

### Why

Ranges are written as `port: 32000` + `endPort: 32768` on one entry. The API
requires `endPort` ≥ `port` and forbids `endPort` without `port` (or with a
*named* port). One more production caveat: the CNI must support `endPort` —
a plugin that doesn't applies the policy to the single `port` only.

### Why not

- A) `endPort` is the upper bound of a range anchored at `port`, never a
  standalone field.
- B) Enumerating ports is what `endPort` was added (v1.25 stable) to avoid.
- C) The field exists on the shared port structure used by both ingress and
  egress rules.

## kubernetes-L3-03-network-policies-q11

```yaml
id: kubernetes-L3-03-network-policies-q11
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: mcq
difficulty: 4
tags: [hostnetwork, enforcement-limits]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

A monitoring agent runs as a `hostNetwork: true` pod. How do NetworkPolicies'
`podSelector`/`namespaceSelector` rules treat its traffic?

### Options

- A) Kubernetes cannot guarantee they match it — hostNetwork pods use the node's IP and are ignored by pod/namespace selector matching
- B) It is always denied — hostNetwork pods are treated as untrusted node processes, so every policy implementation drops their traffic by default
- C) It is matched normally — the pod object still carries its labels and namespace, which is all the selectors evaluate
- D) It is matched only for ingress rules — egress from a hostNetwork pod always leaves via the node and is exempt

### Answer

A

### Why

hostNetwork pods share the node's network namespace, so their packets carry
the node IP — and traffic to/from the node a pod runs on is always allowed in
the policy model. The docs call hostNetwork behavior undefined: a plugin that
cannot tell hostNetwork pod traffic apart ignores those pods when matching
pod/namespace selectors, so no selector-based rule is guaranteed to match. Practical consequence: node-agent traffic can bypass
your carefully written selectors; scope it with ipBlock on node CIDRs or
plugin-specific host policies instead.

### Why not

- B) No default-deny special case exists for hostNetwork.
- C) The API object exists, but enforcement happens on packets, where the pod
  identity is gone.
- D) The limitation is directionless; both matching directions are affected.

## kubernetes-L3-03-network-policies-q12

```yaml
id: kubernetes-L3-03-network-policies-q12
skill: kubernetes
level: L3
lesson: kubernetes-L3-03-network-policies
format: order-steps
difficulty: 4
tags: [rollout, default-deny, methodology]
source: https://kubernetes.io/docs/concepts/services-networking/network-policies/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to introduce default-deny ingress into a busy production
namespace without an outage.

### Steps

- A) Apply the default-deny-ingress policy (`podSelector: {}`)
- B) Inventory the namespace's real traffic flows (callers, ports, DNS)
- C) Write and apply allow policies for every legitimate flow found
- D) Probe each critical path from a test pod to confirm the allows work alongside deny
- E) Monitor for connection failures and iterate on missed flows

### Answer

B, C, A, D, E

### Why

An allow policy already isolates the pods it selects, so each one must cover
every real flow to those pods — which is why the inventory comes first. Landing
the allows before the deny means the deny only isolates the pods no allow
selected yet: the moment it applies, anything you failed to inventory breaks.
Probe after the deny, when every pod is finally isolated, then watch for the
long-tail flows (cron jobs, monthly batch) the inventory missed.
