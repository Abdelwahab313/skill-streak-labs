---
lesson: kubernetes-L3-05-storage-classes
title: StorageClasses & dynamic provisioning
skill: kubernetes
track: storage
level: L3
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# StorageClasses & dynamic provisioning

## kubernetes-L3-05-storage-classes-q01

```yaml
id: kubernetes-L3-05-storage-classes-q01
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: mcq
difficulty: 3
tags: [dynamic-provisioning, pvc]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Stem

A PVC names a StorageClass whose provisioner is a running CSI driver, but no
existing PersistentVolume matches the claim. What happens?

### Options

- A) The claim is rejected because no PV matched at admission time
- B) The provisioner creates a new PV (and backing volume) sized to the claim, which then binds to it
- C) The PVC binds to the closest larger PV from another StorageClass
- D) The PVC stays Pending until an admin pre-creates a matching PV

### Answer

B

### Why

That is dynamic provisioning: the class's `provisioner` watches for claims
referencing it and creates both the backing storage and the PV object on
demand. Pre-created PVs are only required for *static* provisioning — the
mode you force by setting `storageClassName: ""`.

### Why not

- A) PVC admission validates the spec, not PV availability; provisioning is
  asynchronous by design.
- C) Binding never crosses StorageClasses — the class is part of the match
  criteria.
- D) Waiting on admins is static provisioning; a functioning provisioner
  removes that step.

## kubernetes-L3-05-storage-classes-q02

```yaml
id: kubernetes-L3-05-storage-classes-q02
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: cloze-config
difficulty: 3
tags: [reclaim-policy, data-retention]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Stem

Volumes provisioned from this class must survive PVC deletion so data can be
recovered manually. Fill in the blank.

### Config

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: critical-data
provisioner: ebs.csi.aws.com
reclaimPolicy: ____
```

### Answer

`Retain`

### Why

`reclaimPolicy` on a StorageClass is inherited by the PVs it provisions:
`Delete` removes the PV *and the backing storage* when the claim goes away;
`Retain` leaves the PV as `Released` for manual recovery. Unspecified defaults
to `Delete` — the reason "deleted a PVC, lost the disk" incidents happen.

## kubernetes-L3-05-storage-classes-q03

```yaml
id: kubernetes-L3-05-storage-classes-q03
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: fill-blank
difficulty: 3
tags: [volume-binding-mode, topology]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Stem

This class must delay volume binding and provisioning until a pod using the
PVC is scheduled, so the volume lands in a topology (zone) the pod can reach.
Fill in the value.

### Code

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: zonal-ssd
provisioner: pd.csi.storage.gke.io
volumeBindingMode: ____
```

### Answer

`WaitForFirstConsumer`

### Why

`volumeBindingMode` defaults to `Immediate` (bind/provision at PVC creation,
blind to where the pod will run). `WaitForFirstConsumer` postpones the
decision until a pod is scheduled, letting the scheduler account for the pod's
zone, node selectors, and affinity when the volume is placed.

## kubernetes-L3-05-storage-classes-q04

```yaml
id: kubernetes-L3-05-storage-classes-q04
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: what-breaks
difficulty: 4
tags: [volume-binding-mode, zonal-storage, scheduling]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Scenario

A three-zone cluster uses a zonal-disk StorageClass with
`volumeBindingMode: Immediate`. A PVC is created; minutes later a pod using it
is deployed with a nodeSelector pinning it to zone `eu-west-1c`. The pod stays
Pending with a volume node-affinity conflict.

### Stem

Why?

### Options

- A) Zonal disks require `reclaimPolicy: Retain` to be schedulable — with the default `Delete`, the scheduler treats the volume's node affinity as unsatisfiable
- B) With zonal storage the PVC must be created after the pod that mounts it, so the provisioner can read the pod's placement first
- C) The volume was provisioned in some zone at PVC-creation time, before the pod's zone was known, and it landed in a zone the selector forbids
- D) The nodeSelector blocks the CSI driver's attach call — `ControllerPublishVolume` is refused for pods with node constraints

### Answer

C

### Why

`Immediate` provisions at claim time, when nothing about pod placement is
known — the provisioner picks a zone (effectively arbitrarily from the
workload's perspective). The resulting PV carries node affinity for that zone;
a pod constrained to a different zone can never satisfy both, so it deadlocks
Pending. `WaitForFirstConsumer` exists precisely to sequence these decisions
correctly.

### Why not

- A) Reclaim policy governs what happens after release; it has no scheduling
  effect.
- B) Creation order doesn't help under `Immediate` — the zone is still chosen
  before scheduling.
- D) The selector constrains the pod, not the driver; attach only happens
  post-scheduling.

## kubernetes-L3-05-storage-classes-q05

```yaml
id: kubernetes-L3-05-storage-classes-q05
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: mcq
difficulty: 4
tags: [default-storageclass, annotations]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Stem

Two StorageClasses in a cluster both carry
`storageclass.kubernetes.io/is-default-class: "true"`. A new PVC is created
without `storageClassName`. Which class provisions it?

### Options

- A) The one that is alphabetically first
- B) Neither — the PVC is rejected as ambiguous
- C) The one that has existed longer, for stability
- D) The most recently created of the two defaults

### Answer

D

### Why

Multiple defaults are tolerated (to allow seamless migration between
defaults); ties break to the *most recently created* default class. It's
still an anti-pattern to leave two defaults standing — the tiebreak makes
migrations smooth, not configurations legible.

### Why not

- A) Name ordering is never a selection criterion here.
- B) Older releases failed such PVCs; current behavior deliberately keeps
  admission working during migrations.
- C) Backwards — recency wins so a *newly promoted* default takes over.

## kubernetes-L3-05-storage-classes-q06

```yaml
id: kubernetes-L3-05-storage-classes-q06
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: debug-snippet
difficulty: 3
tags: [pvc-pending, wait-for-first-consumer]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate reports "storage is broken" based on this output. No pod references
the PVC yet. What is the correct reading?

### Code

```console
$ kubectl get pvc data-pvc
NAME       STATUS    VOLUME   CAPACITY   STORAGECLASS   AGE
data-pvc   Pending                       zonal-ssd      12m
$ kubectl describe pvc data-pvc | tail -2
  Normal  WaitForFirstConsumer  2m (x41 over 12m)  persistentvolume-controller
          waiting for first consumer to be created before binding
```

### Options

- A) The PVC spec omits `accessModes`, and the persistentvolume-controller cannot bind a claim without one declared
- B) The provisioner is down — an event repeating 41 times over 12 minutes is the persistentvolume-controller signalling failure
- C) Working as designed — the class uses WaitForFirstConsumer, so the claim binds only once a pod that uses it is scheduled
- D) The zonal-ssd backend is out of capacity, so provisioning attempts sit queued until space frees up

### Answer

C

### Why

`WaitForFirstConsumer` on the class means Pending is the *expected* state for
an unused claim; the recurring Normal-type event says exactly what it's
waiting for. Create the pod and the bind/provision proceeds. Reading event
type (Normal vs Warning) before escalating is the habit this situation
teaches.

### Why not

- A) A PVC without accessModes fails validation at creation — it wouldn't sit
  Pending.
- B) A dead provisioner surfaces as Warning events like "failed to provision",
  not a calm Normal wait message.
- D) Capacity errors come from the provisioner as Warning events once
  provisioning is actually attempted.

## kubernetes-L3-05-storage-classes-q07

```yaml
id: kubernetes-L3-05-storage-classes-q07
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: fill-blank
difficulty: 4
tags: [default-storageclass, annotations]
source: https://kubernetes.io/docs/tasks/administer-cluster/change-default-storage-class/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the annotation key that marks a StorageClass as the cluster default.

### Code

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: gold
  annotations:
    ____: "true"
provisioner: ebs.csi.aws.com
```

### Answer

`storageclass.kubernetes.io/is-default-class`

### Why

The default is annotation-driven: `storageclass.kubernetes.io/is-default-class`
set to the string `"true"` makes the class the default; any other value or a
missing annotation reads as false. PVCs created without `storageClassName` are
mutated to reference the default class.

## kubernetes-L3-05-storage-classes-q08

```yaml
id: kubernetes-L3-05-storage-classes-q08
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: mcq
difficulty: 4
tags: [storageclassname, retroactive-default]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Stem

Cluster has no default StorageClass. PVC `a` was created with
`storageClassName: ""` and PVC `b` with the field omitted entirely. An admin
then marks a class as default. What happens to the two claims?

### Options

- A) `b` is retroactively updated to use the new default; `a` is left alone
- B) Neither — defaults only apply at PVC creation time
- C) `a` is updated; `b` must be recreated
- D) Both are updated to the new default

### Answer

A

### Why

Empty-string and unset are distinct: `""` is an explicit request for *no*
class (static binding to `""`-class PVs) and is never touched. An unset
`storageClassName` means "give me the default when one exists" — the control
plane retroactively sets it once a default appears. This distinction is what
lets you pre-create claims before the platform team lands its default class.

### Why not

- B) Retroactive assignment is precisely the modern (stable) behavior change.
- C) Reversed — the explicit `""` is the one that stays.
- D) Overwriting `""` would break intentional static-provisioning setups.

## kubernetes-L3-05-storage-classes-q09

```yaml
id: kubernetes-L3-05-storage-classes-q09
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: mcq
difficulty: 3
tags: [volume-expansion, allowvolumeexpansion]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Stem

A team wants to grow a bound PVC from 100Gi to 200Gi by editing the claim.
What must be true of the StorageClass for the edit to be accepted?

### Options

- A) It has `volumeBindingMode: Immediate`
- B) Nothing — PVC resizing is always allowed for CSI volumes
- C) It has `reclaimPolicy: Retain`
- D) It has `allowVolumeExpansion: true`

### Answer

D

### Why

Expansion is opt-in per class: only PVCs whose class sets
`allowVolumeExpansion: true` accept a larger `spec.resources.requests.storage`.
And it is one-directional — you can grow a volume, never shrink it; a smaller
value is rejected outright.

### Why not

- A) Binding mode chooses *when* to provision, not whether volumes can grow.
- B) CSI support is necessary at the driver level but the class flag still
  gates the API operation.
- C) Reclaim policy is about post-release lifecycle, unrelated to resizing.

## kubernetes-L3-05-storage-classes-q10

```yaml
id: kubernetes-L3-05-storage-classes-q10
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: command-recall
difficulty: 4
tags: [default-storageclass, kubectl-patch]
source: https://kubernetes.io/docs/tasks/administer-cluster/change-default-storage-class/
last-verified: 2026-09-26
status: verified
```

### Stem

Mark the existing StorageClass `gold` as the cluster's default, using a single
imperative kubectl command (annotation-based).

### Answer

`kubectl patch storageclass gold -p '{"metadata": {"annotations":{"storageclass.kubernetes.io/is-default-class":"true"}}}'`

Accepted variants: `kubectl annotate storageclass gold storageclass.kubernetes.io/is-default-class=true --overwrite`; whitespace differences in the JSON patch.

### Why

The default flag is just metadata, so a strategic-merge patch (or
`kubectl annotate`) on the annotation flips it live — no recreation. Remember
to set the *previous* default's annotation to `"false"` afterwards, or new
PVCs will resolve the tie by class creation recency rather than your intent.

## kubernetes-L3-05-storage-classes-q11

```yaml
id: kubernetes-L3-05-storage-classes-q11
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: what-breaks
difficulty: 3
tags: [reclaim-policy, data-loss]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Scenario

A staging namespace is deleted as part of cleanup. Its PVCs were provisioned
by a StorageClass with no `reclaimPolicy` set.

### Stem

What happens to the data?

### Options

- A) The backing volumes are deleted along with the PVs — the class defaulted to Delete, and the data is gone
- B) The PVs are released and rebind to equivalent PVCs of the same size and class in other namespaces
- C) Namespace deletion hangs in Terminating — PV protection finalizers block it until an admin removes the volumes manually
- D) The PVs move to Released and the backing disks survive, available for manual recovery by an admin

### Answer

A

### Why

Unset `reclaimPolicy` on a StorageClass defaults to `Delete`, and provisioned
PVs inherit it: deleting the namespace deletes the PVCs, which triggers
deletion of the PVs *and* the underlying storage assets. Anything that must
survive claim deletion needs `Retain` (or a snapshot/backup discipline) —
after the fact there is nothing left to recover.

### Why not

- B) PVs never rebind across claims without an admin clearing the claimRef;
  deleted PVs certainly don't.
- C) PV cleanup does not gate namespace deletion; the finalizers involved
  resolve by deleting, not by waiting for an admin.
- D) Released-and-recoverable is `Retain` behavior — the opposite of the
  default.

## kubernetes-L3-05-storage-classes-q12

```yaml
id: kubernetes-L3-05-storage-classes-q12
skill: kubernetes
level: L3
lesson: kubernetes-L3-05-storage-classes
format: debug-snippet
difficulty: 4
tags: [wait-for-first-consumer, nodename, scheduler-bypass]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/
last-verified: 2026-09-26
status: verified
```

### Stem

This pod sits in `ContainerCreating` with `FailedMount ... PVC is not bound`,
and its PVC stays Pending. The class uses `volumeBindingMode:
WaitForFirstConsumer`. Find the cause.

### Code

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: importer
spec:
  nodeName: worker-4
  containers:
  - name: importer
    image: importer:2.1
    volumeMounts:
    - name: data
      mountPath: /data
  volumes:
  - name: data
    persistentVolumeClaim:
      claimName: import-pvc
```

### Options

- A) With delayed binding the `claimName` must equal the pod name so the controller can pair the claim with its consumer
- B) `nodeName` bypasses the scheduler, which WaitForFirstConsumer relies on to trigger binding — the claim never gets its binding decision
- C) In the pod spec the `volumes` entry must be declared before the container whose `volumeMounts` references it, or the kubelet skips the mount
- D) WaitForFirstConsumer requires the PVC and pod to be applied together in one manifest so the consumer is known at claim creation

### Answer

B

### Why

Setting `spec.nodeName` places the pod directly on the kubelet, skipping
kube-scheduler entirely. But with `WaitForFirstConsumer`, it is the scheduler
that selects topology and signals the PVC to bind/provision — no scheduling
pass, no binding. The docs say it plainly: don't use `nodeName` with this
mode; use `nodeSelector` or node affinity, which still route through the
scheduler.

### Why not

- A) No naming relationship exists between pods and claims.
- C) YAML field order never carries semantics in Kubernetes objects.
- D) Object co-creation is irrelevant; the trigger is scheduling, not apply
  order.
