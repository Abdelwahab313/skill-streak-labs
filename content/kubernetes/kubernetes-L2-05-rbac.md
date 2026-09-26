---
lesson: kubernetes-L2-05-rbac
title: RBAC
skill: kubernetes
track: cluster-architecture
level: L2
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# RBAC

## kubernetes-L2-05-rbac-q01

```yaml
id: kubernetes-L2-05-rbac-q01
format: mcq
difficulty: 2
tags: [rbac, role, clusterrole]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the scope difference between a Role and a ClusterRole?

### Options

- A) A Role is the deprecated `v1beta1` name for ClusterRole, kept as an accepted alias so manifests written before 1.22 still apply
- B) A Role can carry only read verbs like `get`, `list`, and `watch`; granting write verbs such as `create`, `update`, or `delete` requires a ClusterRole
- C) A Role grants permissions within one namespace; a ClusterRole is cluster-scoped and can also cover cluster-scoped resources like nodes
- D) A Role binds human subjects — the `User` and `Group` kinds — while ServiceAccount tokens are honored only through a ClusterRole

### Answer

C

### Why

Roles are namespaced objects granting access to namespaced resources in their own namespace. ClusterRoles are cluster-scoped and additionally the only way to grant access to cluster-scoped resources (nodes, persistentvolumes), non-resource URLs (`/healthz`), or resources across all namespaces.

### Why not

- A) Both kinds coexist in `rbac.authorization.k8s.io/v1`; neither deprecates the other.
- B) Both list arbitrary verbs; nothing about the kind restricts read vs write.
- D) Subject kind (User/Group/ServiceAccount) is a *binding* concern, orthogonal to the role type.

## kubernetes-L2-05-rbac-q02

```yaml
id: kubernetes-L2-05-rbac-q02
format: cloze-config
difficulty: 2
tags: [rbac, verbs, rules]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/#role-and-clusterrole
last-verified: 2026-09-26
status: verified
```

### Stem

This Role should let its holders read pods — retrieving single pods, listing them, and watching for changes. Complete the field name.

### Config

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  namespace: dev
  name: pod-reader
rules:
  - apiGroups: [""]
    resources: ["pods"]
    ____: ["get", "list", "watch"]
```

### Answer

`verbs`

### Why

Each RBAC rule is (apiGroups, resources, verbs): which API group, which resource kinds, which actions. `get`/`list`/`watch` is the canonical read-only triple; the empty-string apiGroup denotes the core group where pods live.

## kubernetes-L2-05-rbac-q03

```yaml
id: kubernetes-L2-05-rbac-q03
format: mcq
difficulty: 3
tags: [rolebinding, clusterrole, scope]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/#rolebinding-and-clusterrolebinding
last-verified: 2026-09-26
status: verified
```

### Stem

A RoleBinding in namespace `dev` references the built-in ClusterRole `view`. What access does the bound subject get?

### Options

- A) Nothing — RoleBindings can only reference Roles
- B) Read access across the whole cluster, because the role is a ClusterRole
- C) Read access to namespaced resources in `dev` only — the binding's namespace limits the ClusterRole's reach
- D) Read access in `dev` plus all cluster-scoped resources

### Answer

C

### Why

The binding controls the scope: a RoleBinding grants its referenced role's rules *within its own namespace*, even when the role is a ClusterRole. That is the intended pattern — define common permission sets once as ClusterRoles (`view`, `edit`, `admin`) and scope them per namespace with RoleBindings.

### Why not

- A) RoleBindings may reference either kind — referencing ClusterRoles is the reuse mechanism.
- B) Cluster-wide grants require a ClusterRoleBinding; the role kind alone never widens the binding's scope.
- D) Cluster-scoped resource rules in a ClusterRole are inert when granted through a namespaced RoleBinding.

## kubernetes-L2-05-rbac-q04

```yaml
id: kubernetes-L2-05-rbac-q04
format: command-recall
difficulty: 2
tags: [kubectl, auth-can-i, verification]
source: https://kubernetes.io/docs/reference/access-authn-authz/authorization/#checking-api-access
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that checks whether the ServiceAccount `dev:ci-bot` is allowed to create deployments in namespace `dev`.

### Answer

`kubectl auth can-i create deployments --as=system:serviceaccount:dev:ci-bot -n dev`

Accepted variants: flag order variations; `--namespace=dev`; `deployments.apps`.

### Why

`kubectl auth can-i <verb> <resource>` asks the authorizer directly (SelfSubjectAccessReview), and `--as=system:serviceaccount:<ns>:<name>` impersonates the ServiceAccount using its canonical username form — the standard way to test RBAC without borrowing the account's token. Answers are a plain `yes`/`no`.

## kubernetes-L2-05-rbac-q05

```yaml
id: kubernetes-L2-05-rbac-q05
format: debug-snippet
difficulty: 3
tags: [rbac, forbidden, api-groups]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/#role-and-clusterrole
last-verified: 2026-09-26
status: verified
```

### Stem

A subject bound to this Role still gets `deployments.apps is forbidden` when listing deployments in `dev`. What is wrong with the Role?

### Code

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  namespace: dev
  name: deploy-reader
rules:
  - apiGroups: [""]
    resources: ["deployments"]
    verbs: ["get", "list"]
```

### Options

- A) `apiGroups: [""]` names the core group, but Deployments live in the `apps` group — the rule matches nothing they ask for
- B) The verb for a collection read is `read`, not `list` — `list` covers single objects, so the List request falls through to deny
- C) `resources` must name the singular kind `deployment` — the plural form only matches the legacy `extensions` group endpoints
- D) Roles only cover core-group objects like pods and configmaps; workload kinds such as Deployments need a ClusterRole and ClusterRoleBinding

### Answer

A

### Why

RBAC rules match on the (group, resource) pair, and the error message even prints it: `deployments.apps`. The empty string means the core/legacy group (pods, services, configmaps); Deployments require `apiGroups: ["apps"]`. Group-mismatch is the single most common cause of "I granted it but it's still forbidden".

### Why not

- B) `list` is a real verb (the collection read); `read` is not in the verb vocabulary.
- C) RBAC uses the lowercase plural resource name; singular would be the actual mistake.
- D) Deployments are namespaced, squarely within a Role's reach.

## kubernetes-L2-05-rbac-q06

```yaml
id: kubernetes-L2-05-rbac-q06
format: mcq
difficulty: 2
tags: [serviceaccounts, pods, identity]
source: https://kubernetes.io/docs/concepts/security/service-accounts/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod spec sets no `serviceAccountName`. Which identity does the pod's mounted token authenticate as?

### Options

- A) The kubelet's node identity
- B) The `default` ServiceAccount of the pod's namespace
- C) No identity — the pod cannot reach the API server at all
- D) The cluster-admin user

### Answer

B

### Why

Every namespace ships with a `default` ServiceAccount, and pods that don't name one get it, with a projected token mounted at `/var/run/secrets/kubernetes.io/serviceaccount`. Out of the box that identity has essentially no RBAC grants — authenticated but nearly powerless, which is the correct default posture.

### Why not

- A) Node identities (`system:node:<name>`) belong to kubelets, never to workload pods.
- C) The token mounts and authenticates fine; it's *authorization* that mostly says no.
- D) Granting admin by default would invert the least-privilege design; no such fallback exists.

## kubernetes-L2-05-rbac-q07

```yaml
id: kubernetes-L2-05-rbac-q07
format: cloze-config
difficulty: 3
tags: [rolebinding, serviceaccounts, subjects]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-subjects
last-verified: 2026-09-26
status: verified
```

### Stem

This RoleBinding grants `pod-reader` to the ServiceAccount `ci-bot` in `dev`. Complete the subject's kind.

### Config

```yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: read-pods
  namespace: dev
subjects:
  - kind: ____
    name: ci-bot
    namespace: dev
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io
```

### Answer

`ServiceAccount`

### Why

Subjects come in three kinds — `User`, `Group`, `ServiceAccount` — and only ServiceAccount subjects carry a `namespace` field (users and groups are not namespaced API objects, just authenticated strings). ServiceAccount subjects also use `apiGroup: ""` implicitly, unlike User/Group which use the rbac group.

## kubernetes-L2-05-rbac-q08

```yaml
id: kubernetes-L2-05-rbac-q08
format: what-breaks
difficulty: 3
tags: [roleref, immutability, bindings]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/#clusterrolebinding-example
last-verified: 2026-09-26
status: verified
```

### Stem

You try to repoint an existing RoleBinding at a different Role by editing its `roleRef`. What happens?

### Scenario

`kubectl edit rolebinding read-pods -n dev`, changing `roleRef.name` from `pod-reader` to `deploy-reader`.

### Options

- A) The edit succeeds but takes effect only after an apiserver restart
- B) The update is rejected — `roleRef` is immutable; you must delete and recreate the binding
- C) The edit succeeds and permissions switch instantly
- D) The binding is silently duplicated, one per role

### Answer

B

### Why

`roleRef` immutability is a deliberate security property: a binding's meaning (who ↔ which permission set) cannot be repurposed in place, so tooling that granted approval for one binding can't have it quietly swapped underneath. Changing the target means delete + recreate — `kubectl apply --force` does this automatically when it hits the immutability error.

### Why not

- A) RBAC changes never need apiserver restarts — the authorizer reads live objects.
- C) Subjects are mutable; the roleRef half specifically is not.
- D) Nothing in the API duplicates bindings on edit.

## kubernetes-L2-05-rbac-q09

```yaml
id: kubernetes-L2-05-rbac-q09
format: mcq
difficulty: 3
tags: [rbac, additive-model, deny]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/
last-verified: 2026-09-26
status: verified
```

### Stem

Security asks you to write an RBAC rule that explicitly *denies* one noisy ServiceAccount access to Secrets while broad read roles stay in place. What do you tell them?

### Options

- A) Set `deny: true` on a dedicated RoleBinding that attaches the ServiceAccount to the broad read role, flipping that one grant negative
- B) Annotate the ServiceAccount with `rbac.authorization.k8s.io/deny: secrets` so the authorizer filters Secrets from every evaluation for that subject
- C) Add a rule with `apiGroups: [""]`, `resources: ["secrets"]`, `verbs: ["deny"]` to a new Role and bind the ServiceAccount to it
- D) RBAC has no deny rules — permissions are purely additive, so the fix is restructuring the broad role to not include Secrets

### Answer

D

### Why

RBAC evaluates to "allow if any rule matches; otherwise deny" — there is no negative rule type, no precedence system to order one. Least privilege must be built by granting narrowly (e.g. splitting Secrets out of shared roles, or using `resourceNames`), not by subtracting; a genuine deny layer requires a different authorizer (webhook) or admission policy in front.

### Why not

- A) Bindings carry no boolean semantics — they only attach subjects to a role.
- B) No such annotation exists; annotations never participate in authorization decisions.
- C) `deny` is not in the verb set; verbs describe API actions to allow.

## kubernetes-L2-05-rbac-q10

```yaml
id: kubernetes-L2-05-rbac-q10
format: fill-blank
difficulty: 3
tags: [resource-names, least-privilege, rbac]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/#referring-to-resources
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the field that narrows this rule to a single named ConfigMap instead of all of them.

### Code

```yaml
rules:
  - apiGroups: [""]
    resources: ["configmaps"]
    ____: ["app-settings"]
    verbs: ["get", "update"]
```

### Answer

`resourceNames`

### Why

`resourceNames` restricts a rule to specific object instances — the finest-grained RBAC gets. Caveats: it cannot restrict top-level `create` or `deletecollection` (the name is not known or not singular at authorization time), and a name-restricted `list`/`watch` only succeeds when the client sends a matching `metadata.name` field selector — so it pairs naturally with `get`/`update`/`delete`.

## kubernetes-L2-05-rbac-q11

```yaml
id: kubernetes-L2-05-rbac-q11
format: mcq
difficulty: 3
tags: [default-clusterroles, edit, view]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/#user-facing-roles
last-verified: 2026-09-26
status: verified
```

### Stem

You need to give a developer full read-write access to workloads in one namespace, but they must not be able to modify Roles and RoleBindings there. Which built-in ClusterRole fits?

### Options

- A) `edit`
- B) `cluster-admin`
- C) `view`
- D) `admin`

### Answer

A

### Why

The user-facing ladder is `view` (read-only) → `edit` (read-write on most namespaced objects, but *not* Roles/RoleBindings) → `admin` (adds RBAC management within the namespace) → `cluster-admin` (everything, everywhere). "Can change workloads but can't grant permissions" is the exact line between `edit` and `admin`.

### Why not

- B) `cluster-admin` via ClusterRoleBinding is superuser everywhere — maximal overshoot.
- C) `view` blocks the writes the developer legitimately needs.
- D) `admin` can create RoleBindings in the namespace — the capability being excluded.

## kubernetes-L2-05-rbac-q12

```yaml
id: kubernetes-L2-05-rbac-q12
format: order-steps
difficulty: 3
tags: [rbac, workflow, least-privilege]
source: https://kubernetes.io/docs/reference/access-authn-authz/rbac/
last-verified: 2026-09-26
status: verified
```

### Stem

A new in-cluster controller needs to watch Jobs in namespace `batch`. Order the least-privilege setup from identity to verification.

### Steps

- A) Create a dedicated ServiceAccount in `batch` for the controller
- B) Create a Role in `batch` with `apiGroups: ["batch"]`, `resources: ["jobs"]`, `verbs: ["get", "list", "watch"]`
- C) Create a RoleBinding in `batch` joining the ServiceAccount to the Role
- D) Set `serviceAccountName` in the controller's pod spec
- E) Verify with `kubectl auth can-i --as=system:serviceaccount:batch:<sa> list jobs -n batch`

### Answer

A, B, C, D, E

### Why

Identity → permission set → binding → attachment → proof. Doing it in this order means the account never exists with excess rights, the pod picks up its identity at creation (tokens are injected at pod start), and the `can-i` check catches group/verb typos before the controller ever logs a Forbidden.
