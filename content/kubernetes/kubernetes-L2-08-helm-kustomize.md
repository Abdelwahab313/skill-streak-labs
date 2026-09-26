---
lesson: kubernetes-L2-08-helm-kustomize
title: Helm & Kustomize
skill: kubernetes
track: cluster-architecture
level: L2
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Helm & Kustomize

CKA curriculum v1.35 alignment: "use Helm and Kustomize to install cluster
components" sits in the Cluster Architecture, Installation & Configuration
domain.

## kubernetes-L2-08-helm-kustomize-q01

```yaml
id: kubernetes-L2-08-helm-kustomize-q01
format: mcq
difficulty: 2
tags: [helm, kustomize, tooling-model]
source: https://helm.sh/docs/topics/charts/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the core model difference between Helm and Kustomize?

### Options

- A) Kustomize is Helm's designated successor — SIG CLI merged it into kubectl to phase out charts, replacing them with overlay directories going forward
- B) Helm renders Go-templated charts with injected values and tracks installs as releases; Kustomize patches plain YAML bases with overlays, template-free
- C) Helm needs a cloud provider integration to store its release state, so it targets managed clusters; Kustomize's plain-file model is built for on-prem
- D) Helm's scope is application workloads (Deployments, Services); cluster infrastructure such as CNI plugins, StorageClasses, and cluster RBAC belongs to Kustomize

### Answer

B

### Why

Helm is a package manager: charts contain templates, `values.yaml` feeds them, and each install becomes a versioned *release* with upgrade/rollback history. Kustomize is a YAML transformer: valid manifests in a base, declarative patches per environment, no templating language and no install state. Different problems — distributing parameterized software vs. maintaining environment variants.

### Why not

- A) They coexist (Kustomize is even built into kubectl while Helm thrives); many teams use Helm for third-party software and Kustomize for their own.
- C) Both are cluster-agnostic client-side tools.
- D) Either can manage any Kubernetes resources; no such division exists.

## kubernetes-L2-08-helm-kustomize-q02

```yaml
id: kubernetes-L2-08-helm-kustomize-q02
format: command-recall
difficulty: 2
tags: [helm-install, repos, releases]
source: https://helm.sh/docs/intro/using_helm/
last-verified: 2026-09-26
status: verified
```

### Stem

The bitnami repo is already added. Give the command that installs its `nginx` chart as a release named `web` into namespace `frontend`, creating the namespace if needed.

### Answer

`helm install web bitnami/nginx -n frontend --create-namespace`

Accepted variants: flag order; `--namespace frontend`.

### Why

Helm's install grammar is `helm install <release-name> <chart-ref>` — release name first, a perennial argument-order trap. `--create-namespace` spares the separate `kubectl create ns` step; the release's state itself is stored as Secrets inside that namespace.

## kubernetes-L2-08-helm-kustomize-q03

```yaml
id: kubernetes-L2-08-helm-kustomize-q03
format: mcq
difficulty: 3
tags: [helm-values, precedence, configuration]
source: https://helm.sh/docs/chart_template_guide/values_files/
last-verified: 2026-09-26
status: verified
```

### Stem

A chart's `values.yaml` sets `replicaCount: 1`; the user runs `helm install web ./chart -f prod-values.yaml --set replicaCount=5` where `prod-values.yaml` says `replicaCount: 3`. What replica count renders?

### Options

- A) 5 — `--set` overrides `-f` files, which override the chart's defaults
- B) 1 — chart defaults are authoritative
- C) The install fails on the conflicting values
- D) 3 — files always beat command-line flags

### Answer

A

### Why

Precedence stacks lowest-to-highest: chart `values.yaml` → `-f`/`--values` files (later files beat earlier) → `--set`/`--set-string`/`--set-file` flags. Each layer is merged over the previous, so the flag's 5 wins. Knowing the stack is how you debug "my values file is being ignored" (something later in the chain is overriding it).

### Why not

- B) Chart defaults are the *base* layer, overridden by everything user-supplied.
- C) Merging is silent by design; conflicts are resolved by precedence, never errored.
- D) Inverted — plausible because files feel more "declarative", but flags are the last word.

## kubernetes-L2-08-helm-kustomize-q04

```yaml
id: kubernetes-L2-08-helm-kustomize-q04
format: command-recall
difficulty: 3
tags: [helm-rollback, releases, history]
source: https://helm.sh/docs/helm/helm_rollback/
last-verified: 2026-09-26
status: verified
```

### Stem

An upgrade of release `web` broke production. Give the command that reverts it to the immediately previous revision.

### Answer

`helm rollback web`

Accepted variants: `helm rollback web 0` (0 = previous), or an explicit revision number from `helm history web`; with `-n <ns>`.

### Why

Helm keeps every revision of a release (visible via `helm history`), and `rollback` re-applies an old one *as a new revision* — the history moves only forward, so a rollback is itself auditable and re-rollbackable. Omitting the revision (or passing 0) targets the previous one.

## kubernetes-L2-08-helm-kustomize-q05

```yaml
id: kubernetes-L2-08-helm-kustomize-q05
format: cloze-config
difficulty: 2
tags: [kustomization, resources, bases]
source: https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the key under which a kustomization lists the manifest files it manages.

### Config

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: prod
____:
  - deployment.yaml
  - service.yaml
labels:
  - pairs:
      app.kubernetes.io/part-of: shop
```

### Answer

`resources`

### Why

`resources` enumerates the YAML files (or directories/remote refs containing their own kustomization) that form this layer. Cross-cutting fields like `namespace` and `labels` (the replacement for the deprecated `commonLabels`) are then applied to everything listed — declarative transformation instead of per-file editing.

## kubernetes-L2-08-helm-kustomize-q06

```yaml
id: kubernetes-L2-08-helm-kustomize-q06
format: command-recall
difficulty: 2
tags: [kubectl-kustomize, apply, overlays]
source: https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the built-in kubectl command that applies the kustomization in directory `overlays/prod/` (no separate kustomize binary).

### Answer

`kubectl apply -k overlays/prod/`

Accepted variants: absolute path; trailing slash optional. (Render-only preview: `kubectl kustomize overlays/prod/`.)

### Why

Kustomize has been embedded in kubectl since 1.14: `-k` treats the argument as a directory containing `kustomization.yaml`, builds it, and applies the result — versus `-f`, which applies files verbatim. `kubectl kustomize <dir>` prints the rendered YAML without applying, the standard pre-flight check.

## kubernetes-L2-08-helm-kustomize-q07

```yaml
id: kubernetes-L2-08-helm-kustomize-q07
format: mcq
difficulty: 3
tags: [kustomize-overlays, bases, environments]
source: https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/#bases-and-overlays
last-verified: 2026-09-26
status: verified
```

### Stem

In the Kustomize base/overlay pattern, where does environment-specific configuration (prod replica counts, prod hostnames) belong?

### Options

- A) In the overlay — a directory whose kustomization references the base under `resources` and adds patches on top
- B) In the base, wrapped in `{{ if eq .environment "prod" }}` guards that Kustomize evaluates per environment variable at build time
- C) In a `values-prod.yaml` file beside the base, which `kustomize build` merges over the manifests the way Helm merges values
- D) Duplicated per environment: `prod/` and `staging/` each maintain a complete copy of every manifest, edited independently

### Answer

A

### Why

The base holds the complete, environment-neutral manifests; each overlay (`overlays/prod`, `overlays/staging`) imports the base via `resources: [../../base]` and layers patches — replica bumps, image tags, name prefixes. One source of truth, per-environment diffs expressed *as diffs*.

### Why not

- B) Kustomize has no template variables — its explicit no-templating stance is the design's core bet.
- C) `values.yaml` is Helm vocabulary; Kustomize consumes only manifests and patches.
- D) Full copies are the drift-prone status quo the pattern exists to eliminate.

## kubernetes-L2-08-helm-kustomize-q08

```yaml
id: kubernetes-L2-08-helm-kustomize-q08
format: debug-snippet
difficulty: 3
tags: [kustomize-patches, strategic-merge, troubleshooting]
source: https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/#customizing
last-verified: 2026-09-26
status: verified
```

### Stem

`kubectl kustomize overlays/prod` fails with `no matches for Id Deployment.v1.apps/webapp.[noNs]; failed to find unique target for patch Deployment.v1.apps/webapp.[noNs]`. The base deployment is named `web`. What is wrong with this patch file?

### Code

```yaml
# overlays/prod/replicas-patch.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: webapp
spec:
  replicas: 5
```

### Options

- A) The patch is missing the deployment's full `spec.template.spec.containers` list, which strategic merge requires before merging anything
- B) `apiVersion` must be omitted in patch files — Kustomize infers it from the base, and supplying one makes the file parse as a standalone resource
- C) Strategic-merge patches may not change `spec.replicas`; scaling fields need a JSON 6902 patch with an explicit `replace` op and path
- D) The patch's `metadata.name` doesn't match any base resource — strategic-merge patches target by group/version/kind *and name*

### Answer

D

### Why

A strategic-merge patch is matched to its target by GVK + name (+ namespace): `webapp` ≠ `web`, so Kustomize finds no target and refuses to build. Fix the name and the two-line patch merges cleanly over the base — patches carry only identity plus the fields being changed.

### Why not

- A) Strategic merge's virtue is *partial* specs — unlisted fields pass through from the base.
- B) apiVersion/kind are required; they're half of the matching key.
- C) Both patch flavors can set replicas; JSON 6902 is only needed for list-index surgery and other cases merge semantics can't express.

## kubernetes-L2-08-helm-kustomize-q09

```yaml
id: kubernetes-L2-08-helm-kustomize-q09
format: what-breaks
difficulty: 3
tags: [helm, kubectl-drift, release-state]
source: https://helm.sh/docs/helm/helm_upgrade/
last-verified: 2026-09-26
status: verified
```

### Stem

During an incident, an operator hot-patches a Deployment from a release installed with Helm 4 by using `kubectl edit`, raising replicas and changing a chart-defined env var. Weeks later someone runs a routine `helm upgrade` with unchanged values. What happens?

### Scenario

The chart templates still render the old replica count and env var. Helm 4 installed the release with server-side apply, its default for new releases.

### Options

- A) Nothing changes — identical values render identical manifests, so Helm treats the upgrade as a no-op
- B) The upgrade fails — server-side apply reports conflicts with the `kubectl-edit` field manager
- C) The hotfix is silently overwritten — Helm re-applies its rendered manifests over live edits
- D) Both edits survive — server-side apply keeps live values over unchanged template output

### Answer

B

### Why

`kubectl edit` made the `kubectl-edit` field manager the owner of `spec.replicas` and the env value, so Helm's apply of its own values collides — `UPGRADE FAILED: ... Apply failed with 2 conflicts: conflicts with "kubectl-edit" using apps/v1:` followed by `.spec.replicas` and the env var's `.value` path — and the release is marked `failed`. `helm upgrade --force-conflicts` takes the fields back and resets them. The lesson: fold incident hotfixes into values/templates before the next deploy.

### Why not

- A) Upgrades re-render and re-apply even with identical values; the apply is what surfaces the conflict.
- C) That was Helm 3's client-side three-way merge, and still happens on Helm 4 with `--force-conflicts` or a release installed with client-side apply.
- D) Server-side apply never lets a second manager's value win silently; it either errors or, when forced, takes ownership.

## kubernetes-L2-08-helm-kustomize-q10

```yaml
id: kubernetes-L2-08-helm-kustomize-q10
format: fill-blank
difficulty: 2
tags: [helm-templates, values, chart-structure]
source: https://helm.sh/docs/chart_template_guide/values_files/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the template expression so this chart field reads `replicaCount` from the chart's values.

### Code

```yaml
# templates/deployment.yaml
spec:
  replicas: {{ ____.replicaCount }}
```

### Answer

`.Values`

### Why

`.Values` is the built-in object exposing the merged values stack (chart defaults + user files + `--set`) to templates. Its siblings cover the rest of the render context: `.Release` (name, namespace, revision), `.Chart` (Chart.yaml metadata), and `.Capabilities` (cluster/API versions).

## kubernetes-L2-08-helm-kustomize-q11

```yaml
id: kubernetes-L2-08-helm-kustomize-q11
format: command-recall
difficulty: 3
tags: [helm-template, dry-run, rendering]
source: https://helm.sh/docs/helm/helm_template/
last-verified: 2026-09-26
status: verified
```

### Stem

Before installing, you want to see the fully rendered manifests of chart `./mychart` with `prod-values.yaml` applied — locally, without contacting the cluster. Give the command.

### Answer

`helm template mychart ./mychart -f prod-values.yaml`

Accepted variants: any release name; flag order; `--values`. (`helm install --dry-run=server` is the server-connected sibling.)

### Why

`helm template` renders charts entirely client-side — the fastest way to inspect what would be applied, diff against live state, or feed CI validation. The tradeoff vs `install --dry-run=server`: no server round-trip, but also no API-capability awareness and no server-side validation of the output.

## kubernetes-L2-08-helm-kustomize-q12

```yaml
id: kubernetes-L2-08-helm-kustomize-q12
format: order-steps
difficulty: 2
tags: [helm-workflow, repos, upgrades]
source: https://helm.sh/docs/intro/using_helm/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the standard Helm workflow for installing third-party software from a public repo and later updating it.

### Steps

- A) `helm repo add <name> <url>` to register the chart repository
- B) `helm repo update` to fetch the latest chart index
- C) `helm install <release> <name>/<chart> -f values.yaml`
- D) Edit values (or bump the chart version) as requirements change
- E) `helm upgrade <release> <name>/<chart> -f values.yaml`

### Answer

A, B, C, D, E

### Why

Repo registration and index refresh come before any install — a stale index is why "chart not found" and "no newer version" surprises happen. From then on the release lives through `upgrade` cycles (each one a new revision), with `helm history` and `helm rollback` as the safety net.
