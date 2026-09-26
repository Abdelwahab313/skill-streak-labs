---
lesson: kubernetes-L2-04-pv-pvc-basics
title: PV & PVC basics
skill: kubernetes
track: storage
level: L2
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# PV & PVC basics

## kubernetes-L2-04-pv-pvc-basics-q01

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q01
format: mcq
difficulty: 2
tags: [pv, pvc, abstraction]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the division of labor between a PersistentVolume and a PersistentVolumeClaim?

### Options

- A) They are two names for the same underlying object, kept at different API versions for backward compatibility with manifests written for older clusters
- B) PV is the cluster-side piece of storage (provisioned by an admin or dynamically); PVC is a namespaced request that binds to a PV
- C) PV is the namespaced request for storage; PVC is the actual disk object the cluster provisions
- D) PV is declared inline in the pod spec's `volumes` list; PVC is the node-local mount the kubelet creates

### Answer

B

### Why

The API deliberately decouples supply from demand: PVs are cluster-scoped resources representing real storage, PVCs are namespaced requests ("give me 10Gi, ReadWriteOnce") that the control plane binds to a matching PV. Pods then reference the claim, never the volume — so workload manifests stay portable across clusters with different storage backends.

### Why not

- A) They are distinct kinds with distinct lifecycles; a PV can outlive the claim that used it.
- C) Inverted — a mnemonic that fails its holder every time they read `kubectl get pv` output.
- D) Neither object lives in a pod spec; pods reference PVCs by name via `volumes[].persistentVolumeClaim`.

## kubernetes-L2-04-pv-pvc-basics-q02

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q02
format: mcq
difficulty: 2
tags: [access-modes, rwo, storage]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes
last-verified: 2026-09-26
status: verified
```

### Stem

What does the access mode `ReadWriteOnce` (RWO) actually constrain?

### Options

- A) Only the pod that created the PVC gets write access; later pods mount the same volume read-only
- B) The volume accepts writes during its first mount only — once that mount is released it is remounted read-only everywhere afterwards
- C) Only one *pod* in the entire cluster can mount it at a time, regardless of which node each pod lands on
- D) The volume can be mounted read-write by a single *node* — multiple pods on that same node may still share it

### Answer

D

### Why

Access modes are node-granular: RWO means one node mounts read-write; RWX means many nodes; ROX means many nodes read-only. Two pods co-scheduled on the same node can legitimately share an RWO volume — the mode that restricts to a single *pod* is the newer `ReadWriteOncePod` (RWOP).

### Why not

- A) PVC creators get no special mount rights; any pod in the namespace can reference the claim.
- B) "Write once" is object-storage/WORM vocabulary, not a Kubernetes access mode.
- C) That is `ReadWriteOncePod`, added precisely because RWO's node-level semantics surprised people.

## kubernetes-L2-04-pv-pvc-basics-q03

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q03
format: cloze-config
difficulty: 2
tags: [pvc, manifests, resources]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#persistentvolumeclaims
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the field under which a PVC states how much storage it wants.

### Config

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: standard
  ____:
    requests:
      storage: 10Gi
```

### Answer

`resources`

### Why

PVCs reuse the pod-style resource-request grammar: `spec.resources.requests.storage`. The claim binds to any PV with *at least* that capacity — a 10Gi request can land on a 50Gi volume, and the claim's recorded capacity becomes the PV's, not the request's.

## kubernetes-L2-04-pv-pvc-basics-q04

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q04
format: cloze-config
difficulty: 2
tags: [pods, pvc, volumes]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#claims-as-volumes
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the volume source key that mounts an existing claim into this pod.

### Config

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: app
spec:
  containers:
    - name: app
      image: nginx:1.27
      volumeMounts:
        - mountPath: /var/lib/data
          name: data-vol
  volumes:
    - name: data-vol
      ____:
        claimName: data
```

### Answer

`persistentVolumeClaim`

### Why

Pods consume claims through the `persistentVolumeClaim` volume source with a `claimName`; the pod must sit in the same namespace as the PVC. The pod spec never names the PV — that indirection is the whole point of the claim layer.

## kubernetes-L2-04-pv-pvc-basics-q05

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q05
format: mcq
difficulty: 3
tags: [reclaim-policy, pv-lifecycle, data-safety]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#reclaiming
last-verified: 2026-09-26
status: verified
```

### Stem

A PVC bound to a PV with `persistentVolumeReclaimPolicy: Delete` is deleted. What happens to the underlying storage asset?

### Options

- A) Nothing — reclaim policies only apply when the PV itself is deleted
- B) The PV object and the backing storage (e.g. the cloud disk) are both removed
- C) The PV returns to `Available` and the next matching claim binds to it, data intact
- D) The PV flips to `Released` and keeps the data until an admin intervenes

### Answer

B

### Why

`Delete` propagates the claim's deletion down through the PV to the external storage — dynamically provisioned volumes default to it (inherited from their StorageClass's `reclaimPolicy`). Data survival after PVC deletion requires `Retain`, which instead parks the PV as `Released`.

### Why not

- A) Reclaim policy is *defined* as what happens when the claim goes away.
- C) No built-in policy returns a used PV to `Available`; even under Retain, an admin must clear the old `claimRef` (and decide about the data) first.
- D) That is `Retain` behavior — the safe-but-manual policy.

## kubernetes-L2-04-pv-pvc-basics-q06

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q06
format: predict-output
difficulty: 3
tags: [pv-phases, released, binding]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#phase
last-verified: 2026-09-26
status: verified
```

### Stem

PV `pv-data` had reclaim policy `Retain`; its bound PVC was just deleted. What does the STATUS column show for the PV now?

### Code

```bash
kubectl get pv pv-data
```

### Answer

`Released`

### Why

The phase ladder is `Available` → `Bound` → `Released` (claim deleted, data still there) → optionally `Failed`. A `Released` PV is *not* reusable: its `spec.claimRef` still points at the dead claim, so new PVCs skip it until an admin removes the claimRef and re-offers the volume.

## kubernetes-L2-04-pv-pvc-basics-q07

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q07
format: debug-snippet
difficulty: 3
tags: [pvc-pending, binding, troubleshooting]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#binding
last-verified: 2026-09-26
status: verified
```

### Stem

On a cluster with only statically created PVs (no dynamic provisioning), this claim sits `Pending` forever. The only PV is shown too. Why doesn't it bind?

### Code

```yaml
# PVC
spec:
  accessModes: [ReadWriteMany]
  storageClassName: ""
  resources:
    requests:
      storage: 5Gi
---
# PV
spec:
  capacity:
    storage: 20Gi
  accessModes: [ReadWriteOnce]
  storageClassName: ""
  hostPath:
    path: /mnt/data
```

### Options

- A) `storageClassName: ""` is invalid and must be removed
- B) hostPath PVs can never be claimed
- C) The PV does not offer `ReadWriteMany`, and access modes must be satisfiable for binding
- D) The PV is too large — capacity must match the request exactly

### Answer

C

### Why

Binding requires the PV to satisfy the claim: capacity ≥ request, compatible storage class, and access modes that include what the claim asks for. This PV only offers RWO, the claim demands RWX, so the control plane keeps waiting for a volume that may never exist — `kubectl describe pvc` events say "no persistent volumes available for this claim".

### Why not

- A) The empty string is the explicit way to request a PV with *no* class — it disables dynamic provisioning fallback, which is intended here.
- B) hostPath PVs bind normally (they're standard in single-node test clusters); their limitation is being node-local, not unclaimable.
- D) Bigger is fine; a 5Gi request happily binds to 20Gi (the claim then "owns" all 20Gi).

## kubernetes-L2-04-pv-pvc-basics-q08

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q08
format: mcq
difficulty: 3
tags: [dynamic-provisioning, storageclass, pvc]
source: https://kubernetes.io/docs/concepts/storage/dynamic-provisioning/
last-verified: 2026-09-26
status: verified
```

### Stem

A PVC names a StorageClass backed by a CSI provisioner, and no existing PV matches. What happens?

### Options

- A) The provisioner creates a brand-new PV (and backing volume) sized to the claim, which then binds to it
- B) The claim fails immediately with the event `no persistent volumes available for this claim`
- C) An admin must first approve the provisioning request, which the CSI driver files as a pending object awaiting sign-off
- D) The claim binds to the closest smaller existing PV, trimming its request down to that PV's capacity

### Answer

A

### Why

That is dynamic provisioning: the StorageClass's `provisioner` watches for unbound claims of its class and manufactures a matching PV on demand — the admin pre-provisioning workflow inverted. It's why most clusters never hand-write PV objects at all.

### Why not

- B) Immediate failure describes static-only clusters (or `storageClassName: ""`); a provisioner exists precisely to remove that failure.
- C) No approval loop exists in the core flow; governance happens via quota (`ResourceQuota` on storage) and class permissions.
- D) Binding never selects a PV smaller than the request, and provisioning creates an exact-fit volume anyway.

## kubernetes-L2-04-pv-pvc-basics-q09

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q09
format: what-breaks
difficulty: 3
tags: [rwo, multi-node, deployments]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes
last-verified: 2026-09-26
status: verified
```

### Stem

A Deployment with 1 replica mounts an RWO PVC backed by a cloud block disk. Someone scales it to 3 replicas. What breaks?

### Scenario

The scheduler places the two new pods on different nodes than the original.

### Options

- A) The new pods stay `ContainerCreating` — the volume can't attach to additional nodes, with Multi-Attach errors in events
- B) The Deployment update is rejected at apply time because the API server validates replica count against the bound claim's access mode
- C) The original pod is evicted so the attach-detach controller can migrate the volume to the new replicas' node
- D) All three pods reach Running, but writes from the two later mounts are silently dropped at the block layer

### Answer

A

### Why

Block-backed RWO volumes attach to one node at a time. Scheduling doesn't fully account for this, so the extra pods land elsewhere and hang in `ContainerCreating` while the attach controller reports `Multi-Attach error for volume`. The fixes are structural: RWX storage (e.g. NFS/CephFS), a StatefulSet with `volumeClaimTemplates` (one PVC per replica), or keeping replicas at 1.

### Why not

- B) Nothing validates replica count against volume access modes at admission; that's exactly why it fails at runtime instead.
- C) Kubernetes never evicts a healthy pod to free a volume for a sibling replica.
- D) Attachment fails at the infrastructure layer before any filesystem is mounted — there is no silent-write mode.

## kubernetes-L2-04-pv-pvc-basics-q10

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q10
format: fill-blank
difficulty: 2
tags: [access-modes, rwx, manifests]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#access-modes
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the access mode that lets many nodes mount the volume read-write simultaneously (e.g. for a shared NFS export).

### Code

```yaml
spec:
  accessModes:
    - ____
  resources:
    requests:
      storage: 100Gi
```

### Answer

`ReadWriteMany`

Accepted variants: none — the API requires the long form (`RWX` is display shorthand only).

### Why

`ReadWriteMany` is the multi-node read-write mode, available only from backends that support shared access (NFS, CephFS, SMB — not plain block disks). In manifests the full CamelCase name is required; `RWX` appears only in `kubectl get` output.

## kubernetes-L2-04-pv-pvc-basics-q11

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q11
format: command-recall
difficulty: 2
tags: [kubectl, pvc, inspection]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the kubectl command that lists all PersistentVolumeClaims in the current namespace with their status, bound volume, and capacity.

### Answer

`kubectl get pvc`

Accepted variants: `kubectl get persistentvolumeclaims`; with `-n <ns>` / `-A` for other scopes.

### Why

`get pvc` is the storage triage entry point: STATUS shows `Pending` vs `Bound`, VOLUME names the PV it landed on, CAPACITY shows what it actually got. Its cluster-scoped sibling `kubectl get pv` shows the same story from the supply side, including `Released` orphans.

## kubernetes-L2-04-pv-pvc-basics-q12

```yaml
id: kubernetes-L2-04-pv-pvc-basics-q12
format: order-steps
difficulty: 3
tags: [pv-lifecycle, binding, provisioning]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#lifecycle-of-a-volume-and-claim
last-verified: 2026-09-26
status: verified
```

### Stem

Order the lifecycle of dynamically provisioned storage (StorageClass `volumeBindingMode: Immediate`), from developer request to a container writing data.

### Steps

- A) A PVC is created naming a StorageClass
- B) The class's provisioner creates the backing volume and a PV object for it
- C) The PVC and PV bind to each other
- D) A pod referencing the claim is scheduled; the volume is attached to that node and mounted
- E) The container writes to the mount path

### Answer

A, B, C, D, E

### Why

Claim → provision → bind → attach/mount → use. Each arrow is owned by a different component (user, external provisioner, PV controller, kubelet + attach-detach controller), which is why a stuck volume is diagnosed by asking *which* transition didn't happen: no PV appearing (provisioner), `Pending` claim (binding), `ContainerCreating` pod (attach/mount). Under `WaitForFirstConsumer` the pod is scheduled first and provisioning follows it.
