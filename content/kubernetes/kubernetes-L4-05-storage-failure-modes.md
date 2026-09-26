---
lesson: kubernetes-L4-05-storage-failure-modes
title: Storage failure modes
skill: kubernetes
track: storage
level: L4
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# Storage failure modes

## kubernetes-L4-05-storage-failure-modes-q01

```yaml
id: kubernetes-L4-05-storage-failure-modes-q01
format: mcq
difficulty: 4
tags: [binding-mode, waitforfirstconsumer, topology]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode
last-verified: 2026-09-26
status: verified
```

### Stem

Why does `volumeBindingMode: WaitForFirstConsumer` exist, given `Immediate` binding is simpler?

### Options

- A) Immediate binding is deprecated for CSI drivers — the external-provisioner sidecar logs a deprecation warning for it, and newer driver releases implement only the delayed CreateVolume path that WaitForFirstConsumer exercises by default
- B) WaitForFirstConsumer enables volume sharing between namespaces — because binding waits for a consumer, claims in several namespaces can reference the same PV until the first pod locks it in
- C) WaitForFirstConsumer is purely a cost optimization — it defers CreateVolume until a pod actually demands capacity, so clusters never pay for provisioned-but-unused disks sitting idle
- D) Immediate provisions before any pod exists, so in multi-zone clusters the disk can land in a zone where the pod later can't (or shouldn't) schedule; WaitForFirstConsumer provisions only after the pod schedules, in its topology

### Answer

D

### Why

Zonal block storage is topology-constrained: an `Immediate`-bound disk in zone A forces the pod into zone A — colliding with affinity rules, resource availability, or spread constraints, and producing "volume node affinity conflict" Pending states. WaitForFirstConsumer inverts the order: scheduler picks a node first (considering everything else), then the provisioner creates the volume in that node's zone. Unused-PVC cost saving is a pleasant side effect, not the reason.

### Why not

- A) Immediate remains valid and default for many classes; topology-blind storage (NFS) doesn't care.
- B) Binding mode never affects namespace scoping of claims.
- C) The motivating failure is topology mismatch; cost is secondary.

## kubernetes-L4-05-storage-failure-modes-q02

```yaml
id: kubernetes-L4-05-storage-failure-modes-q02
format: debug-snippet
difficulty: 4
tags: [pvc-pending, no-default-class, provisioning]
source: https://kubernetes.io/docs/concepts/storage/storage-classes/#default-storageclass
last-verified: 2026-09-26
status: verified
```

### Stem

On a new cluster, every PVC that omits `storageClassName` sits Pending forever; its only event is `FailedBinding ... no persistent volumes available for this claim and no storage class is set`. The classes are shown below. What's the root cause?

### Code

```bash
$ kubectl get storageclass
NAME       PROVISIONER          RECLAIMPOLICY   VOLUMEBINDINGMODE
fast-ssd   ebs.csi.aws.com      Delete          WaitForFirstConsumer
standard   ebs.csi.aws.com      Delete          WaitForFirstConsumer

$ kubectl get pvc data -o jsonpath='{.spec.storageClassName}'

```

### Options

- A) WaitForFirstConsumer requires the PVC to name its class explicitly
- B) No StorageClass is annotated as default, so class-less PVCs get no class at all — nothing ever provisions for them
- C) The EBS CSI driver only supports one StorageClass per cluster
- D) Two classes with the same provisioner conflict, blocking both

### Answer

B

### Why

A PVC without `storageClassName` is assigned the class annotated `storageclass.kubernetes.io/is-default-class: "true"` — and this cluster has none (the NAME column would show `(default)`). Class-less claims wait for manual static PVs that never come. Fix: annotate one class as default (or set the field in manifests). Related trap: *multiple* defaults — newer Kubernetes resolves it by picking the most recently created default, but tooling that predates that behaves unpredictably.

### Why not

- A) Binding mode changes *when* provisioning happens, not whether a default is applied.
- C) CSI drivers happily serve any number of classes.
- D) Many classes per provisioner (different parameters) is the normal pattern.

## kubernetes-L4-05-storage-failure-modes-q03

```yaml
id: kubernetes-L4-05-storage-failure-modes-q03
format: mcq
difficulty: 4
tags: [multi-attach, node-failure, statefulsets]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/
last-verified: 2026-09-26
status: verified
```

### Stem

A node running a StatefulSet pod with an RWO block volume abruptly dies (kernel panic, no clean shutdown). The replacement pod on another node hangs in ContainerCreating with `Multi-Attach error for volume`. Why doesn't Kubernetes immediately reattach?

### Options

- A) RWO volumes can never move between nodes without admin action — the access mode pins the attachment, and only manually deleting the VolumeAttachment object releases the claim for reuse
- B) The dead node never detached, and the control plane can't prove the old workload stopped writing — the attach-detach controller force-detaches only after a conservative ~6-minute timeout to avoid two writers corrupting the filesystem
- C) The CSI driver must be reinstalled on the replacement node first — until the node plugin re-registers the driver in that node's CSINode object and passes its probe, the controller refuses to attach volumes it last saw staged on another node
- D) The PVC must be deleted and recreated to clear its node lease — the claim records its last attached node in an annotation that only a brand-new claim object resets

### Answer

B

### Why

Detach is normally cooperative: kubelet unmounts, then the controller detaches. A dead node can't cooperate, and prematurely attaching elsewhere risks a split-writer scenario — filesystem corruption being strictly worse than downtime. So the attach-detach controller waits (maxWaitForUnmountDuration, 6 minutes) before force-detach, and pods on unreachable nodes aren't even replaced until eviction/taint logic gives up on the node. Faster recovery paths are explicit: delete the wedged Node object, use `--force` pod deletion (accepting the risk), or the newer non-graceful node shutdown taint (`node.kubernetes.io/out-of-service`), which tells Kubernetes the node is *known* dead.

### Why not

- A) RWO volumes migrate routinely on graceful reschedules; only the ungraceful path stalls.
- C) The driver runs as a DaemonSet and is already on the replacement node; attachment state, not software, is the blocker.
- D) PVC recreation risks orphaning data and clears nothing — attachment is tracked on VolumeAttachment/Node state, not the claim.

## kubernetes-L4-05-storage-failure-modes-q04

```yaml
id: kubernetes-L4-05-storage-failure-modes-q04
format: what-breaks
difficulty: 4
tags: [reclaim-policy, retain, released-pv]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#retain
last-verified: 2026-09-26
status: verified
```

### Stem

A StatefulSet's PVC is accidentally deleted; its PV had `Retain`. The team recreates an identically named PVC expecting automatic re-binding to the old data. What actually happens?

### Scenario

The PV now shows `Released`; the new PVC shows `Pending` — or worse, `Bound` to something unexpected.

### Options

- A) Identical PVC names always re-bind to their former PV — the volume binder matches claims to volumes by namespace and name, so the recreated claim finds the Released PV within a single binder sync loop and the data returns intact
- B) The apiserver rejects a PVC whose name matches a Released PV's former claim, because admission sees the stale claimRef and refuses to create two claims of record for one volume
- C) The new PVC never binds the Released PV (its claimRef still references the deleted claim); with dynamic provisioning available, it binds a *fresh empty volume* instead — data looks "lost" though it survives on the old PV
- D) The Released PV self-resets to Available once the deleted claim's grace period lapses — the PV controller clears the stale claimRef on its next resync, typically within minutes

### Answer

C

### Why

`Released` ≠ `Available`: the PV's `spec.claimRef` still points at the old claim's UID, making it invisible to binding. Meanwhile the default StorageClass happily provisions a new empty PV for the new claim — the dangerous quiet path where an app starts fresh on empty storage. Recovery: edit the Released PV to drop `claimRef` (or set it to the new claim's name/namespace, the precise pre-binding technique), and pin the new PVC with `volumeName` so the provisioner doesn't race you.

### Why not

- A) Binding tracks object identity (UID), not names; the old claim's UID is gone forever.
- B) Names of deleted claims carry no reservation; the API sees an ordinary new PVC.
- D) No automatic Released→Available transition exists for Retain — human intervention is the policy's entire meaning.

## kubernetes-L4-05-storage-failure-modes-q05

```yaml
id: kubernetes-L4-05-storage-failure-modes-q05
format: cloze-config
difficulty: 3
tags: [volume-expansion, storageclass, resize]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#expanding-persistent-volumes-claims
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the StorageClass field that must be true before any PVC of this class can be grown by editing its requested size.

### Config

```yaml
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: fast-ssd
provisioner: ebs.csi.aws.com
____: true
volumeBindingMode: WaitForFirstConsumer
```

### Answer

`allowVolumeExpansion`

### Why

Expansion is opt-in per class: with `allowVolumeExpansion: true` (and a CSI driver that supports it), editing the PVC's `spec.resources.requests.storage` upward triggers backend resize plus filesystem growth. Two permanent constraints: shrinking is never supported (edit downward is rejected), and some backends finish the filesystem step only when a pod (re)mounts — the `FileSystemResizePending` condition.

## kubernetes-L4-05-storage-failure-modes-q06

```yaml
id: kubernetes-L4-05-storage-failure-modes-q06
format: predict-output
difficulty: 4
tags: [pvc-protection, finalizers, in-use]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#storage-object-in-use-protection
last-verified: 2026-09-26
status: verified
```

### Stem

An operator runs `kubectl delete pvc data-db-0 --wait=false` while pod `db-0` still mounts it. The command returns. What state is the PVC in, and what protected it?

### Code

```bash
kubectl get pvc data-db-0 -o jsonpath='{.metadata.deletionTimestamp} {.metadata.finalizers}'
```

### Answer

The PVC shows `Terminating`: a set deletionTimestamp with `["kubernetes.io/pvc-protection"]` still present. Deletion is deferred — the claim (and the data) stay fully usable until the last pod using it goes away, then removal completes automatically.

### Why

Storage Object in Use Protection puts the `pvc-protection` finalizer on every claim (and `pv-protection` on PVs): a delete during active use can't yank storage from a running workload. The subtle operational consequence: a "Terminating" PVC is a *pending sentence*, easily forgotten — the moment the pod restarts or reschedules, the claim vanishes and the pod's replacement finds no storage.

## kubernetes-L4-05-storage-failure-modes-q07

```yaml
id: kubernetes-L4-05-storage-failure-modes-q07
format: mcq
difficulty: 4
tags: [csi-architecture, node-plugin, mount-failures]
source: https://kubernetes.io/docs/concepts/storage/volumes/#csi
last-verified: 2026-09-26
status: verified
```

### Stem

A CSI driver's *node plugin* DaemonSet pod is crash-looping on one worker. What storage capability is lost on that node?

### Options

- A) Nothing — the controller plugin detects the dead node socket and performs NodeStage and NodePublish itself over the attach path until the DaemonSet recovers
- B) All PVCs backed by that driver fail cluster-wide, because node plugins register into a shared quorum with the controller plugin and one crash-looping member wedges the driver's whole API
- C) New volume mounts and unmounts on that node fail (pods stick in ContainerCreating); already-mounted volumes keep serving I/O, and provisioning/attachment elsewhere is unaffected
- D) Data on volumes attached to that node flips to read-only — the kubelet's protective remount when it loses the driver's health socket on that worker

### Answer

C

### Why

CSI splits responsibilities: the controller plugin (Deployment) handles create/delete/attach/detach via the API; the node plugin (DaemonSet) handles the node-local stage/mount/unmount steps over a unix socket the kubelet calls. A dead node plugin breaks only the node-local verbs on that node — running pods do I/O through the kernel, not through CSI, so they're untouched. The distinctive symptom: new pods on *this* node stuck mounting, identical pods fine everywhere else.

### Why not

- A) The controller plugin physically can't mount — it may run on a different machine entirely.
- B) Cluster-wide failure is the *controller* plugin's blast radius (no new provisioning/attach anywhere), a differently-shaped outage.
- D) Mounted filesystems don't demote to read-only when the management plane dies; only backend I/O errors do that.

## kubernetes-L4-05-storage-failure-modes-q08

```yaml
id: kubernetes-L4-05-storage-failure-modes-q08
format: debug-snippet
difficulty: 4
tags: [fsgroup, permissions, security-context]
source: https://kubernetes.io/docs/tasks/configure-pod-container/security-context/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod running as non-root (uid 1000) mounts a fresh block-backed PVC and crashes: `permission denied` writing to `/data`. The volume mounted successfully. What is the standard fix?

### Code

```yaml
spec:
  securityContext:
    runAsUser: 1000
    runAsNonRoot: true
    # currently nothing else set
  containers:
    - name: db
      image: registry.example.com/db:5.2
      volumeMounts:
        - name: data
          mountPath: /data
```

### Options

- A) Add `fsGroup: 1000` (or similar) to the pod securityContext — the kubelet then chowns the volume to that group at mount time, making it writable for the non-root user
- B) Switch the PVC to ReadWriteMany
- C) Grant the pod `CAP_CHOWN` so the app can fix ownership itself
- D) Set `readOnlyRootFilesystem: false` on the container

### Answer

A

### Why

Fresh block volumes arrive root-owned; a uid-1000 process can't write them. `fsGroup` instructs the kubelet to recursively set group ownership and permissions on the volume during mount — the designed mechanism for non-root storage access. On big volumes, that recursive chown can itself delay startup, which is what `fsGroupChangePolicy: OnRootMismatch` mitigates by skipping when the root already matches. (CSI drivers advertise fsGroup support; NFS-style shares manage ownership server-side instead.)

### Why not

- B) Access mode governs multi-node attachment, not file permissions.
- C) Granting CHOWN to work around ownership contradicts the non-root posture and Pod Security restricted profile.
- D) The root *filesystem* setting has no bearing on an attached volume's ownership.

## kubernetes-L4-05-storage-failure-modes-q09

```yaml
id: kubernetes-L4-05-storage-failure-modes-q09
format: fill-blank
difficulty: 4
tags: [volume-node-affinity, topology, pending]
source: https://kubernetes.io/docs/concepts/storage/persistent-volumes/#node-affinity
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the event reason: a pod whose PV lives in zone `eu-west-1a` is constrained by affinity to nodes in `eu-west-1b`, so scheduling fails with `1 node(s) had volume ____ conflict`.

### Code

```text
Warning  FailedScheduling  ...  1 node(s) had volume ____ conflict,
                                2 node(s) didn't match pod affinity rules
```

### Answer

`node affinity`

### Why

PVs carry `nodeAffinity` declaring where they're reachable (zonal disks: their zone); the scheduler enforces it as a hard filter, and the event names it verbatim. It's the diagnostic fingerprint of topology-mismatched storage — the cure is usually WaitForFirstConsumer binding for new claims, or for existing ones, recreating the data in the right zone (volumes don't move across zones; snapshots do).

## kubernetes-L4-05-storage-failure-modes-q10

```yaml
id: kubernetes-L4-05-storage-failure-modes-q10
format: command-recall
difficulty: 3
tags: [kubectl, pvc-events, mount-diagnosis]
source: https://kubernetes.io/docs/tasks/debug/debug-application/
last-verified: 2026-09-26
status: verified
```

### Stem

A pod is stuck ContainerCreating on a suspected volume problem. Give the command that shows the pod's event stream — where attach, mount, and provisioning errors appear verbatim.

### Answer

`kubectl describe pod <pod-name>`

Accepted variants: `kubectl get events --field-selector involvedObject.name=<pod-name>` (raw events); with `-n <ns>`.

### Why

Volume failures announce themselves as events on the *pod*: `FailedAttachVolume`, `FailedMount` (with the CSI driver's exact error), `Multi-Attach error`, timeout waiting for volume. The triage triangle is describe-pod → describe-pvc (binding/provisioning side) → CSI pod logs (driver side); pod events are the entry point because they say which of the other two to open.

## kubernetes-L4-05-storage-failure-modes-q11

```yaml
id: kubernetes-L4-05-storage-failure-modes-q11
format: what-breaks
difficulty: 5
tags: [statefulset, pvc-templates, scale-down]
source: https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/#stable-storage
last-verified: 2026-09-26
status: verified
```

### Stem

A 5-replica StatefulSet using `volumeClaimTemplates` is scaled down to 2, then later back to 5. What happened to the data of replicas 2–4 in between, and what risk does that create?

### Scenario

Default StatefulSet behavior, no `persistentVolumeClaimRetentionPolicy` configured.

### Options

- A) The PVCs of replicas 2–4 survived (StatefulSets don't delete claims by default); on scale-up, pods 2–4 rebind their old PVCs — resurrecting *stale* data that may now conflict with current cluster state
- B) The PVCs were deleted along with their pods through the ownerReference each volumeClaimTemplate stamps on the claims it creates, so scale-up provisions completely fresh, empty volumes for replicas 2–4 from the default StorageClass
- C) The controller drained each departing replica's volume into replicas 0 and 1 before deleting it, rebalancing the data so nothing is lost though the per-ordinal layout changes
- D) Scale-up creates freshly numbered pods (5–7) with new claims, because ordinals are never reused after a scale-down and the retained claims stay permanently orphaned

### Answer

A

### Why

Claim retention is the StatefulSet's data-safety default: scale-down deletes pods but leaves `data-<name>-2..4` Bound and dormant. Re-scale-up reunites each ordinal with its old claim — a blessing for accidental scale-downs, a trap for replicated systems: a database replica returning with weeks-old state can reject replication, resync massively, or (in badly configured quorum systems) vote with stale metadata. Teams must either plan re-join procedures or set `persistentVolumeClaimRetentionPolicy.whenScaled: Delete` (stable in 1.32; beta earlier) to prefer clean slates.

### Why not

- B) Automatic claim deletion is exactly what the default protects against — it requires the explicit retention policy.
- C) No storage-level merging exists anywhere in Kubernetes.
- D) Ordinals are stable identity: scale-up always fills 2, 3, 4 — that determinism is *why* the old claims get picked up.

## kubernetes-L4-05-storage-failure-modes-q12

```yaml
id: kubernetes-L4-05-storage-failure-modes-q12
format: order-steps
difficulty: 4
tags: [mount-pipeline, attach, csi-flow]
source: https://kubernetes.io/docs/concepts/storage/volumes/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the storage pipeline for a pod using a CSI block volume, from scheduling to a writable path in the container — the same order you walk when diagnosing where a mount died.

### Steps

- A) The scheduler places the pod, honoring the PV's node affinity
- B) The attach-detach controller (via the CSI controller plugin) attaches the volume to the chosen node
- C) The kubelet, via the CSI node plugin, stages the device and formats the filesystem if new
- D) The volume is mounted into the pod's volume directory and bind-mounted into the container
- E) The container writes through the mountPath

### Answer

A, B, C, D, E

### Why

Schedule → attach → stage/format → mount → use, with distinct owners per arrow — which is what makes the error vocabulary diagnostic: `volume node affinity conflict` (A, scheduler), `FailedAttachVolume`/`Multi-Attach` (B, controller side), format/staging errors in `FailedMount` (C, node plugin), permission-denied after successful mount (D/E territory — fsGroup, not CSI). Reading which message you have tells you which component to interrogate.
