---
lesson: kubernetes-L4-04-authn-authz-deep
title: AuthN/AuthZ & admission deep dive
skill: kubernetes
track: cluster-architecture
level: L4
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# AuthN/AuthZ & admission deep dive

CKA curriculum v1.35 alignment: Pod Security Standards replace the removed
PodSecurityPolicy; admission control and authorization modes are in-curriculum.

## kubernetes-L4-04-authn-authz-deep-q01

```yaml
id: kubernetes-L4-04-authn-authz-deep-q01
format: order-steps
difficulty: 4
tags: [request-pipeline, authn-authz-admission, apiserver]
source: https://kubernetes.io/docs/concepts/security/controlling-access/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the stages every write request passes through inside the API server, from TLS termination to persistence.

### Steps

- A) Authentication — establish who the caller is (certs, tokens, OIDC)
- B) Authorization — decide whether that identity may perform this verb on this resource
- C) Mutating admission — plugins and webhooks may modify the object
- D) Validating admission — plugins and webhooks may reject the (final) object
- E) The object is validated against its schema and written to etcd

### Answer

A, B, C, D, E

### Why

The pipeline is fixed: identity, then permission, then mutation, then validation, then storage. Order carries security meaning — validating admission runs *after* all mutation, so it judges the object as it will actually be stored; a policy engine that ran before mutation could be bypassed by a later mutating webhook. Each stage can short-circuit with 401 (authn), 403 (authz), or a webhook denial.

## kubernetes-L4-04-authn-authz-deep-q02

```yaml
id: kubernetes-L4-04-authn-authz-deep-q02
format: mcq
difficulty: 4
tags: [x509, client-certs, groups]
source: https://kubernetes.io/docs/reference/access-authn-authz/authentication/#x509-client-certificates
last-verified: 2026-09-26
status: verified
```

### Stem

When a client authenticates with an x509 certificate, where do its username and group memberships come from?

### Options

- A) Both from a User object stored in etcd
- B) Username from the certificate's Common Name (CN); groups from its Organization (O) fields
- C) Username from CN; groups are looked up live in RBAC bindings
- D) Username from the SAN extension; groups from a bound ConfigMap

### Answer

B

### Why

The cert *is* the identity record: `CN=jane,O=platform,O=oncall` authenticates as user `jane` in groups `platform` and `oncall`. Two operational consequences follow: kubeadm's `admin.conf` historically carried `O=system:masters` (the group that bypasses RBAC entirely — which is why current kubeadm moves it to a separate `super-admin.conf` and gives `admin.conf` `O=kubeadm:cluster-admins`), and certificates can't be individually revoked (no CRL/OCSP support), so a leaked cert is valid until expiry — the reason short lifetimes and OIDC are preferred for humans.

### Why not

- A) Kubernetes famously has no User API object; users exist only as authenticated strings.
- C) RBAC consumes group claims during authorization; it never *produces* them.
- D) SANs bind server hostnames; the authn layer reads subject CN/O.

## kubernetes-L4-04-authn-authz-deep-q03

```yaml
id: kubernetes-L4-04-authn-authz-deep-q03
format: mcq
difficulty: 4
tags: [authorization-modes, evaluation-order, rbac-node]
source: https://kubernetes.io/docs/reference/access-authn-authz/authorization/
last-verified: 2026-09-26
status: verified
```

### Stem

An API server runs `--authorization-mode=Node,RBAC`. How is a request's authorization decided across the two modules?

### Options

- A) Modules are consulted in order; the first to return an explicit allow or deny wins, and a module with no opinion passes to the next — deny only if none allows
- B) RBAC always evaluates first regardless of the flag's order, because the apiserver sorts its authorizer modules alphabetically at startup when assembling the chain
- C) The modules each cast an allow-or-deny vote on every request and the majority wins, with ties broken by the built-in RBAC module
- D) Every module must independently allow the request (a logical AND), so Node and RBAC each need a matching rule before any kubelet request succeeds

### Answer

A

### Why

Authorization is a short-circuit chain: each module answers allow, deny, or no-opinion. Node authorization handles kubelet identities (`system:node:*`), typically no-opinions everything else, and RBAC — which can only allow or abstain, never deny — picks up the rest. The chain semantics are why adding RBAC never *removes* access granted by another module, and why a webhook authorizer placed early can hard-deny before RBAC is even asked.

### Why not

- B) Order comes from the flag's comma list, nothing else.
- C) No voting exists; the first opinionated module is decisive.
- D) Requiring unanimous allows would make multi-mode setups nearly unusable; abstention is the design's key third state.

## kubernetes-L4-04-authn-authz-deep-q04

```yaml
id: kubernetes-L4-04-authn-authz-deep-q04
format: predict-output
difficulty: 4
tags: [serviceaccount-tokens, projected, expiry]
source: https://kubernetes.io/docs/reference/access-authn-authz/service-accounts-admin/
last-verified: 2026-09-26
status: verified
```

### Stem

On a kubeadm cluster with default API server flags, you decode the ServiceAccount token mounted in pod `app` (namespace `t1`, ServiceAccount `default`). What does this print?

### Code

```bash
kubectl exec app -- cat /var/run/secrets/kubernetes.io/serviceaccount/token \
  | jq -c -R 'split(".")[1] | gsub("-";"+") | gsub("_";"/") | @base64d | fromjson
      | {life: (.exp - .iat), warn: (.["kubernetes.io"].warnafter - .iat), aud, sub}'
```

### Answer

`{"life":31536000,"warn":3607,"aud":["https://kubernetes.default.svc.cluster.local"],"sub":"system:serviceaccount:t1:default"}`

Accepted variants: any answer naming a one-year `exp`, a ~1-hour (3607s) `warnafter`, the API-server audience and the ServiceAccount subject.

### Why

Pods get tokens from the TokenRequest API through a projected volume that asks for `expirationSeconds: 3607`, audience-bound to the API server and tied to the pod. By default the API server (`--service-account-extend-token-expiration=true`) stretches the real `exp` to one year for compatibility and records the requested lifetime as `warnafter`, logging clients that keep using the token after it; the kubelet still rotates the file hourly, so clients must re-read it. Long-lived Secret-based tokens are no longer auto-created.

## kubernetes-L4-04-authn-authz-deep-q05

```yaml
id: kubernetes-L4-04-authn-authz-deep-q05
format: mcq
difficulty: 4
tags: [admission-webhooks, mutating-validating, ordering]
source: https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/
last-verified: 2026-09-26
status: verified
```

### Stem

Why does Kubernetes run *all* mutating admission webhooks before *any* validating webhook?

### Options

- A) So validation always judges the final object — no mutation can occur after a validator has approved
- B) Validating webhooks require the object to already exist in etcd, so they can only run once mutation has been flushed to storage
- C) The ordering is arbitrary and configurable per webhook through its reinvocationPolicy setting
- D) Mutating webhooks are faster calls, so the apiserver batches them first to keep total admission latency within timeouts

### Answer

A

### Why

If mutation could follow validation, a mutating webhook (or sidecar injector) could transform an approved object into something the validator would have rejected — a policy bypass by construction. The two-phase design guarantees validators see the end state. Residual subtlety: the docs concede that "a single ordering of mutating admissions plugins (including webhooks) does not work for all cases", so a webhook can opt into reinvocation (`reinvocationPolicy: IfNeeded`) — and mutating webhooks must be idempotent and order-tolerant.

### Why not

- B) All admission runs pre-persistence; nothing exists in etcd yet.
- C) The mutate-then-validate phase boundary is fixed; only ordering *within* the mutating phase is loose.
- D) Latency shapes timeouts, not phase ordering.

## kubernetes-L4-04-authn-authz-deep-q06

```yaml
id: kubernetes-L4-04-authn-authz-deep-q06
format: cloze-config
difficulty: 3
tags: [pod-security-standards, namespaces, labels]
source: https://kubernetes.io/docs/concepts/security/pod-security-admission/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the namespace label key that makes the built-in Pod Security admission controller *reject* pods violating the `restricted` profile.

### Config

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: prod
  labels:
    ____: restricted
    pod-security.kubernetes.io/warn: restricted
```

### Answer

`pod-security.kubernetes.io/enforce`

### Why

Pod Security Admission (stable in 1.25, the PSP replacement) is configured per namespace through labels in three modes: `enforce` (reject), `audit` (annotate audit log), `warn` (kubectl warnings) — each set to a profile (`privileged`, `baseline`, `restricted`). Running `warn`+`audit` at restricted while `enforce` sits at baseline is the standard migration posture: see what would break before breaking it.

## kubernetes-L4-04-authn-authz-deep-q07

```yaml
id: kubernetes-L4-04-authn-authz-deep-q07
format: what-breaks
difficulty: 5
tags: [webhook-failure-policy, availability, admission]
source: https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/#failure-policy
last-verified: 2026-09-26
status: verified
```

### Stem

A policy-enforcement validating webhook is registered with `failurePolicy: Fail`, matching all pod CREATE operations cluster-wide, and its backing Deployment runs in-cluster. The webhook's own nodes go down. What is the blast radius?

### Scenario

The webhook's namespaceSelector excludes nothing, including kube-system.

### Options

- A) Only pod creates in the webhook's own namespace fail, since the apiserver scopes the denial to the namespace hosting the unreachable backing Service
- B) Pod creation falls back to allow after the apiserver retries the webhook three times with backed-off timeouts, logging an admission-bypass warning
- C) All pod creation cluster-wide fails — including the webhook's own pods and restarting system components: a self-locking deadlock until the webhook config is patched or deleted
- D) The scheduler parks incoming pods in its unschedulable queue until the webhook's endpoints recover, then replays each admission request and binds the backlog in strict priority order

### Answer

C

### Why

`failurePolicy: Fail` means "unreachable webhook ⇒ reject the request" — correct for security (fail-closed), catastrophic for availability when the webhook watches everything including the machinery that would heal it: its own pods can't be recreated because creating them requires... the webhook. Production guardrails: exclude kube-system (and the webhook's namespace) via namespaceSelector, run the webhook HA, and know the break-glass move — delete or patch the ValidatingWebhookConfiguration, which is an *update* to a cluster-scoped object and thus not itself gated by the dead webhook.

### Why not

- A) Scope comes from the webhook's rules/selectors, which here match everywhere.
- B) There is no allow-after-retries escape; timeout + Fail = deny, every time.
- D) Admission is synchronous per-request; nothing queues awaiting webhook recovery.

## kubernetes-L4-04-authn-authz-deep-q08

```yaml
id: kubernetes-L4-04-authn-authz-deep-q08
format: command-recall
difficulty: 4
tags: [impersonation, rbac-debugging, kubectl]
source: https://kubernetes.io/docs/reference/access-authn-authz/authentication/#user-impersonation
last-verified: 2026-09-26
status: verified
```

### Stem

As a cluster-admin debugging a user's complaint, give the command that lists deployments in `prod` *as* user `jane` with group `dev-team`, so you see exactly what her authorization yields.

### Answer

`kubectl get deployments -n prod --as=jane --as-group=dev-team`

Accepted variants: flag order; repeated `--as-group` for multiple groups.

### Why

Impersonation headers make the API server run the full authorization stack as the target identity — the ground-truth way to reproduce "it works for me but not for her" without borrowing credentials. It's itself RBAC-gated (`impersonate` verb on users/groups/serviceaccounts), which is why admins can do it and jane can't impersonate back.

## kubernetes-L4-04-authn-authz-deep-q09

```yaml
id: kubernetes-L4-04-authn-authz-deep-q09
format: mcq
difficulty: 4
tags: [node-authorizer, kubelet, least-privilege]
source: https://kubernetes.io/docs/reference/access-authn-authz/node/
last-verified: 2026-09-26
status: verified
```

### Stem

What does the Node authorization mode grant a kubelet, beyond what a generic RBAC role could easily express?

### Options

- A) Full read access to all objects in the cluster, letting kubelets resolve any Secret or ConfigMap a scheduled pod might reference without extra bindings
- B) Write access to other nodes' status subresources, so surviving kubelets can mark unreachable peers NotReady and drive HA failover directly
- C) The right to approve its own certificate signing requests, so kubelet serving and client certs rotate without waiting on controller-manager approvers
- D) Per-node scoping: each kubelet may read only the Secrets/ConfigMaps/PVCs referenced by pods *bound to that node*, not all such objects cluster-wide

### Answer

D

### Why

Static RBAC can say "kubelets read Secrets"; it cannot say "this kubelet reads only the Secrets its own pods mount" — a relationship that changes with every scheduling decision. The Node authorizer computes that graph live, so compromising one node leaks only that node's material. Its enforcement partner is the NodeRestriction admission plugin, which stops a kubelet from modifying other nodes' objects or self-labeling into privileged scheduling pools.

### Why not

- A) Cluster-wide reads are exactly the over-grant Node authorization was built to eliminate (pre-1.8 kubelets effectively had this).
- B) Kubelets update *their own* node and pod status only; NodeRestriction enforces the boundary.
- C) CSR approval belongs to the controller-manager's approvers and explicit RBAC, not the Node authorizer.

## kubernetes-L4-04-authn-authz-deep-q10

```yaml
id: kubernetes-L4-04-authn-authz-deep-q10
format: debug-snippet
difficulty: 4
tags: [pss-restricted, securitycontext, admission-rejection]
source: https://kubernetes.io/docs/concepts/security/pod-security-standards/
last-verified: 2026-09-26
status: verified
```

### Stem

In a namespace with `pod-security.kubernetes.io/enforce: restricted`, this pod is rejected. Which change makes it admissible?

### Code

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: worker
spec:
  containers:
    - name: app
      image: registry.example.com/worker:3.1
      securityContext:
        runAsNonRoot: true
        allowPrivilegeEscalation: true
        capabilities:
          drop: ["ALL"]
        seccompProfile:
          type: RuntimeDefault
```

### Options

- A) Remove `runAsNonRoot`, which conflicts with capability dropping
- B) Set `allowPrivilegeEscalation: false` — restricted requires it explicitly false
- C) Add `privileged: false`, which restricted requires spelled out
- D) Change seccomp to `type: Unconfined` for compatibility

### Answer

B

### Why

The restricted profile's checklist requires `allowPrivilegeEscalation: false` on every container (blocking setuid-style privilege gains), alongside runAsNonRoot, dropped ALL capabilities (NET_BIND_SERVICE optionally re-added), and a RuntimeDefault/Localhost seccomp profile. This manifest satisfies everything except the explicitly-true escalation flag — the single most common restricted-admission failure in practice.

### Why not

- A) runAsNonRoot is *required* by restricted and composes naturally with dropped capabilities.
- C) `privileged: true` is forbidden even by *baseline*, but leaving the field unset is fine — no explicit false is demanded.
- D) Unconfined seccomp is itself a restricted violation — it would add a second rejection reason.

## kubernetes-L4-04-authn-authz-deep-q11

```yaml
id: kubernetes-L4-04-authn-authz-deep-q11
format: fill-blank
difficulty: 4
tags: [anonymous-auth, system-groups, identity]
source: https://kubernetes.io/docs/reference/access-authn-authz/authentication/#anonymous-requests
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the username assigned to requests that present no valid credentials when anonymous auth is enabled (the default).

### Code

```text
username: system:____
group:    system:unauthenticated
```

### Answer

`anonymous`

### Why

Un-credentialed requests aren't dropped at authn — they become `system:anonymous` in group `system:unauthenticated` and proceed to authorization, where RBAC (almost) universally denies them. Default clusters expose only health/discovery endpoints this way. The distinction matters when auditing: a 403 for system:anonymous means "no credentials reached me", pointing at client kubeconfig problems rather than missing RoleBindings.

## kubernetes-L4-04-authn-authz-deep-q12

```yaml
id: kubernetes-L4-04-authn-authz-deep-q12
format: what-breaks
difficulty: 5
tags: [rbac-escalation, secrets-access, privilege-chains]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/#privilege-escalation-prevention-and-bootstrapping
last-verified: 2026-09-26
status: verified
```

### Stem

A platform team grants a CI ServiceAccount `create` on `pods` and `get` on `secrets` in the `infra` namespace, "so builds can run and read their own config". The infra namespace also holds ServiceAccounts with cluster-admin bindings. What's the escalation path?

### Scenario

Assess what an attacker controlling that CI ServiceAccount can reach.

### Options

- A) Read the cluster-admin RoleBinding object and thereby inherit it, since RBAC extends a binding's grants to any identity able to view its subject list
- B) Only a denial-of-service by flooding pod creates until quota or node capacity is exhausted; identity is out of reach because tokens never leave the kubelet
- C) Create a pod that mounts (or requests a token for) a cluster-admin ServiceAccount in `infra`, then use that token — creating pods in a namespace grants the identities living there
- D) Nothing — RBAC's escalation-prevention check compares every request against the granting identity's own rights at admission, capping the CI ServiceAccount at pod create and secret get

### Answer

C

### Why

`create pods` is quietly one of the most privileged verbs in a namespace: a pod spec can set any `serviceAccountName` in that namespace, and the platform mounts a live token for it — no Secret reading even needed. RBAC's escalation prevention only constrains *writing RBAC objects*, not this indirection. The design lesson: namespaces are the RBAC blast-radius unit; privileged ServiceAccounts must live in namespaces where nothing less trusted can create pods (and `get secrets` compounds it — with legacy token Secrets, reading alone suffices).

### Why not

- A) Reading a RoleBinding object confers nothing; bindings act on subjects, not readers.
- B) The pod's mounted token is a full credential — this is identity theft, not just resource burn.
- D) Escalation prevention guards Role/RoleBinding writes; pod creation slips entirely past it.
