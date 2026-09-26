---
lesson: kubernetes-L3-07-crds-operators
title: CRDs & Operators
skill: kubernetes
track: cluster-architecture
level: L3
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# CRDs & Operators

CKA curriculum v1.35 alignment: "understand extension interfaces (CNI, CSI,
CRI)" and "understand CRDs, install and configure operators" are in the
Cluster Architecture domain.

## kubernetes-L3-07-crds-operators-q01

```yaml
id: kubernetes-L3-07-crds-operators-q01
format: mcq
difficulty: 3
tags: [crd, api-extension, custom-resources]
source: https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/
last-verified: 2026-09-26
status: verified
```

### Stem

What does creating a CustomResourceDefinition actually give you, by itself?

### Options

- A) A running controller that watches and reconciles the new objects — the API server starts one per registered CRD, as it does for built-in types
- B) A new aggregated API server binary running alongside kube-apiserver, registered through an `apiregistration.k8s.io` APIService object
- C) A new REST endpoint in the API server — custom objects can be stored, listed, and watched, but nothing acts on them
- D) A schema-validated namespace of ConfigMaps — each custom object is stored as a ConfigMap keyed by the new kind's group and version

### Answer

C

### Why

A CRD teaches the API server a new resource type: endpoints appear under the group/version, objects persist in etcd, kubectl and RBAC work against them immediately. But CRDs define pure data — behavior requires a controller watching those objects and reconciling the world toward their spec. Data without controller is the "CRD ≠ operator" line.

### Why not

- A) Controllers are deployed separately (usually as a Deployment); nothing spawns one automatically.
- B) Unlike aggregated API servers, CRDs run no extra binary — the main API server serves them itself.
- D) Custom resources are first-class objects with their own kind, not ConfigMaps in disguise.

## kubernetes-L3-07-crds-operators-q02

```yaml
id: kubernetes-L3-07-crds-operators-q02
format: cloze-config
difficulty: 3
tags: [crd, api-version, apiextensions]
source: https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the apiVersion for a CustomResourceDefinition on a current cluster.

### Config

```yaml
apiVersion: ____
kind: CustomResourceDefinition
metadata:
  name: crontabs.stable.example.com
spec:
  group: stable.example.com
  scope: Namespaced
  names:
    plural: crontabs
    singular: crontab
    kind: CronTab
```

### Answer

`apiextensions.k8s.io/v1`

### Why

CRDs themselves live in the `apiextensions.k8s.io` group; `v1` (stable since Kubernetes 1.16, beta removed in 1.22) is the only served version. v1 is stricter than the old beta: structural schemas are mandatory, and defaulting/pruning behave differently — which is why ancient v1beta1 CRD manifests fail on modern clusters.

## kubernetes-L3-07-crds-operators-q03

```yaml
id: kubernetes-L3-07-crds-operators-q03
format: mcq
difficulty: 3
tags: [crd-naming, metadata, groups]
source: https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/
last-verified: 2026-09-26
status: verified
```

### Stem

A CRD declares `group: stable.example.com` and `names.plural: crontabs`. What must its `metadata.name` be?

### Options

- A) `crontabs.stable.example.com` — the plural name joined with the group
- B) Anything unique; the name is free-form
- C) `CronTab` — the kind
- D) `crontab` — the singular name

### Answer

A

### Why

The API server enforces `metadata.name == <plural>.<group>` — the CRD's identity *is* its fully qualified resource name, which also becomes the REST path segment (`/apis/stable.example.com/v1/namespaces/*/crontabs`). A mismatch is rejected at admission with an explicit error.

### Why not

- B) The constraint is hard, precisely so resource paths and CRD objects can never disagree.
- C) Kind is the CamelCase manifest-facing name; CRD names are lowercase resource-path names.
- D) The singular is a kubectl convenience alias, not the object identity.

## kubernetes-L3-07-crds-operators-q04

```yaml
id: kubernetes-L3-07-crds-operators-q04
format: mcq
difficulty: 4
tags: [crd-versions, storage-version, migration]
source: https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definition-versioning/
last-verified: 2026-09-26
status: verified
```

### Stem

A CRD serves versions `v1alpha1` and `v1`. What does the constraint on the `storage` flag across those versions say?

### Options

- A) `storage: true` marks versions retained on disk for rollback — several versions may carry it, and `status.storedVersions` lists the copies available for recovery
- B) Exactly one version has `storage: true` — every object is persisted in etcd converted to that version, whatever version the client wrote
- C) The storage flag only selects which version `kubectl get` prints by default; clients pick any other served version per request, so etcd encoding is unaffected
- D) Every served version must set `storage: true`, since the API server persists each object in every schema it serves to answer reads without conversion

### Answer

B

### Why

One version is the canonical at-rest representation; writes in other served versions are converted to it (via webhook or None-conversion) before hitting etcd. That single-storage-version rule is what makes version migration tractable — and why deprecating an old version requires migrating stored objects before removing it from the list.

### Why not

- A) There is no multi-version rollback store; `status.storedVersions` tracks history for migration, not recovery.
- C) Display version selection is client-side (the request path); storage is purely an etcd-encoding concern.
- D) Multiple storage versions would mean objects at rest in mixed formats with no canonical form.

## kubernetes-L3-07-crds-operators-q05

```yaml
id: kubernetes-L3-07-crds-operators-q05
format: cloze-config
difficulty: 3
tags: [openapi-schema, validation, structural]
source: https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#specifying-a-structural-schema
last-verified: 2026-09-26
status: verified
```

### Stem

Each served version of a v1 CRD must embed a validation schema. Complete the key that holds it.

### Config

```yaml
versions:
  - name: v1
    served: true
    storage: true
    schema:
      ____:
        type: object
        properties:
          spec:
            type: object
            properties:
              replicas:
                type: integer
                minimum: 1
```

### Answer

`openAPIV3Schema`

### Why

`schema.openAPIV3Schema` carries the structural OpenAPI v3 schema — mandatory in apiextensions v1. It drives admission validation, field pruning (unknown fields are dropped unless `x-kubernetes-preserve-unknown-fields` is set), defaulting, and the `kubectl explain` output for the custom type.

## kubernetes-L3-07-crds-operators-q06

```yaml
id: kubernetes-L3-07-crds-operators-q06
format: mcq
difficulty: 3
tags: [operator-pattern, reconciliation, controllers]
source: https://kubernetes.io/docs/concepts/extend-kubernetes/operator/
last-verified: 2026-09-26
status: verified
```

### Stem

What defines the "operator pattern" beyond a plain custom controller?

### Options

- A) A privileged DaemonSet that manages node-level software — kernel modules, container runtime, CNI binaries — with one agent pod pinned to every node
- B) A controller that uses custom resources to encode human operational knowledge for one application — provisioning, backups, upgrades, failover — as a reconcile loop
- C) A controller scaffolded with the Operator SDK specifically — the SDK's generated project layout and OLM bundle metadata are what distinguish an operator from a plain custom controller
- D) Any controller running in the kube-system namespace, where cluster components get the elevated default RBAC and priority classes that reconcile loops require

### Answer

B

### Why

The docs define them this way: "Operators are software extensions to Kubernetes that make use of custom resources to manage applications and their components" — the CRD captures desired state a human operator used to enact ("a 3-node Postgres cluster at v17 with nightly backups"), and the controller continuously drives reality toward it. The pattern is domain knowledge in the loop, not any particular framework.

### Why not

- A) Node agents are a deployment topology, unrelated to the application-lifecycle pattern.
- C) SDKs (Operator SDK, Kubebuilder) are conveniences; an operator can be a bash loop with a watch.
- D) Namespace placement carries no semantic weight.

## kubernetes-L3-07-crds-operators-q07

```yaml
id: kubernetes-L3-07-crds-operators-q07
format: debug-snippet
difficulty: 4
tags: [finalizers, deletion, stuck-resources]
source: https://kubernetes.io/docs/concepts/overview/working-with-objects/finalizers/
last-verified: 2026-09-26
status: verified
```

### Stem

You deleted a custom resource 20 minutes ago, but it still shows up. The operator that owned it was uninstalled last week. What is happening?

### Code

```bash
$ kubectl get dbcluster main -o jsonpath='{.metadata.deletionTimestamp} {.metadata.finalizers}'
2026-09-19T09:12:41Z ["dbclusters.example.com/cleanup"]
```

### Options

- A) The object is soft-deleted but blocked on a finalizer that only the (now-uninstalled) operator would remove — nothing is left to clear it
- B) The deletionTimestamp works like a TTL — garbage collection removes the object only after the timestamp ages past the apiserver's termination grace window
- C) etcd compaction is behind on the control plane, so the delete tombstone hasn't yet propagated through the API server's watch cache to every client view
- D) RBAC blocks the final removal — deleting a custom resource needs the `delete` verb on the `dbclusters/finalize` subresource, which the admin role lacks

### Answer

A

### Why

A set `deletionTimestamp` plus a non-empty `finalizers` list is the definitive stuck-deletion signature: the API server won't remove the object until every finalizer is stripped, and the controller responsible for external cleanup (dropping cloud volumes, deprovisioning the DB) no longer exists. The unblock is manual — verify the external resources yourself, then patch the finalizer away (`kubectl patch ... --type=merge -p '{"metadata":{"finalizers":[]}}'`), accepting that you're now the cleanup logic.

### Why not

- B) deletionTimestamp is a marker, not a countdown — the object can stay "Terminating" forever.
- C) etcd internals never surface as multi-minute object persistence; deletion is synchronous once finalizers clear.
- D) An RBAC-denied delete errors immediately at the CLI; it doesn't half-complete.

## kubernetes-L3-07-crds-operators-q08

```yaml
id: kubernetes-L3-07-crds-operators-q08
format: command-recall
difficulty: 3
tags: [kubectl, crd-discovery, api-resources]
source: https://kubernetes.io/docs/reference/kubectl/generated/kubectl_api-resources/
last-verified: 2026-09-26
status: verified
```

### Stem

An operator was just installed. Give the command that lists every resource type its API group `postgres.example.com` now serves, including shortnames and whether each is namespaced.

### Answer

`kubectl api-resources --api-group=postgres.example.com`

Accepted variants: flag order; adding `-o wide` for verbs.

### Why

`kubectl api-resources` reads live server discovery — the truthful post-install answer to "what kinds exist now?", covering NAME, SHORTNAMES, APIVERSION, NAMESPACED, KIND. Its per-type sibling `kubectl explain <kind> --recursive` then unpacks the schema. `kubectl get crd` shows the definitions instead of the discovery view.

## kubernetes-L3-07-crds-operators-q09

```yaml
id: kubernetes-L3-07-crds-operators-q09
format: what-breaks
difficulty: 4
tags: [crd-deletion, cascading, data-loss]
source: https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#delete-a-customresourcedefinition
last-verified: 2026-09-26
status: verified
```

### Stem

To "clean up" after a failed operator upgrade, an admin runs `kubectl delete crd dbclusters.example.com` on a cluster with 14 production DBCluster objects. What happens to those objects?

### Scenario

The operator pods themselves are still running.

### Options

- A) Deletion is refused with an admission error naming the 14 live instances — a CRD must be empty of objects before the API server will remove the type definition
- B) Only the REST endpoint under `/apis/example.com` disappears; etcd retains the serialized objects indefinitely because only the definition was removed
- C) All 14 custom resources are deleted with the CRD — and the still-running operator may react to those deletions by tearing down the databases it manages
- D) The 14 objects persist in etcd as unservable orphans and reattach automatically once a CRD with the same group and plural names is recreated

### Answer

C

### Why

Deleting a CRD deletes every custom resource of that type — the docs warn this explicitly. Worse, an operator watching those objects sees legitimate delete events and may execute its cleanup path (deprovisioning storage, dropping instances). CRD deletion is a data-destruction operation: back up the CRs first (`kubectl get dbclusters -A -o yaml`), and scale the operator down before touching definitions.

### Why not

- A) No such guard exists — the cascade is silent and immediate (finalizers on the CRD only sequence it).
- B) etcd storage is purged as part of the cascade, not retained.
- D) Nothing orphan-preserves CRs; recreating the CRD yields an empty type.

## kubernetes-L3-07-crds-operators-q10

```yaml
id: kubernetes-L3-07-crds-operators-q10
format: fill-blank
difficulty: 3
tags: [status-subresource, spec-status, controllers]
source: https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/#status-subresource
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the subresource key that gives a custom resource a separate `/status` endpoint, so controllers can update status without touching spec (and vice versa).

### Code

```yaml
versions:
  - name: v1
    served: true
    storage: true
    subresources:
      ____: {}
```

### Answer

`status`

### Why

Enabling `subresources.status` splits writes: updates to the main endpoint ignore `.status` changes, and updates to `/status` ignore everything else. That enforces the spec-is-desired / status-is-observed contract and lets RBAC grant controllers `update` on status without power over spec. Its sibling subresource `scale` wires the CR into `kubectl scale` and the HPA.

## kubernetes-L3-07-crds-operators-q11

```yaml
id: kubernetes-L3-07-crds-operators-q11
format: mcq
difficulty: 3
tags: [crd-scope, namespaced-cluster, tenancy]
source: https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/
last-verified: 2026-09-26
status: verified
```

### Stem

Where is the choice made whether a custom resource type is namespaced or cluster-scoped?

### Options

- A) By the RBAC role of whoever creates each instance
- B) By whether the manifest includes a `metadata.namespace`
- C) Per object, via a `metadata.clusterScoped` boolean
- D) In the CRD's `spec.scope` field (`Namespaced` or `Cluster`), fixed for the type as a whole

### Answer

D

### Why

`spec.scope` is a type-level decision baked into the definition — every instance follows it, and changing scope later effectively means a new CRD plus data migration. Note the definition itself is always cluster-scoped regardless: installing a CRD is a cluster-admin act even when its instances are namespaced.

### Why not

- A) RBAC decides *who may* create; it never alters what the type *is*.
- B) Omitting namespace on a Namespaced kind just defaults it (`default` or the kubectl context's), it doesn't change scope.
- C) No per-object scope switch exists; kinds are uniformly scoped.

## kubernetes-L3-07-crds-operators-q12

```yaml
id: kubernetes-L3-07-crds-operators-q12
format: order-steps
difficulty: 3
tags: [operator-install, reconcile-loop, workflow]
source: https://kubernetes.io/docs/concepts/extend-kubernetes/operator/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the lifecycle of deploying an operator and getting a managed application from it.

### Steps

- A) Install the CRDs the operator defines
- B) Deploy the operator controller (Deployment + ServiceAccount + RBAC)
- C) Create a custom resource describing the desired application state
- D) The operator's watch fires; its reconcile loop creates the underlying Deployments/Services/PVCs
- E) The operator writes observed state into the CR's status subresource

### Answer

A, B, C, D, E

### Why

CRDs must exist before anything references them — the controller's informers fail on an unknown type, and CRs can't be stored. (Helm encodes this ordering with its special `crds/` directory.) Once running, the loop is the operator pattern in miniature: watch CR → reconcile children → report status; users interact only with step C's object from then on.
