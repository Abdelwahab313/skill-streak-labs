---
lesson: kubernetes-L4-01-etcd-backup-restore
title: etcd backup & restore
skill: kubernetes
track: cluster-architecture
level: L4
status: verified
version-pin: "Kubernetes 1.31+"
question-count: 12
updated: 2026-09-26
---

# etcd backup & restore

Assumes etcd v3.5+ as shipped with kubeadm on Kubernetes 1.31+ (stacked etcd,
TLS on 2379/2380, certs under /etc/kubernetes/pki/etcd/).

## kubernetes-L4-01-etcd-backup-restore-q01

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q01
format: command-recall
difficulty: 4
tags: [etcd-snapshot, backup, etcdctl]
source: https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/#backing-up-an-etcd-cluster
last-verified: 2026-09-26
status: verified
```

### Stem

Give the command that takes an etcd snapshot to `/backup/etcd.db` on a kubeadm control-plane node (TLS endpoint 127.0.0.1:2379, certs under /etc/kubernetes/pki/etcd/).

### Answer

`ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 --cacert=/etc/kubernetes/pki/etcd/ca.crt --cert=/etc/kubernetes/pki/etcd/server.crt --key=/etc/kubernetes/pki/etcd/server.key snapshot save /backup/etcd.db`

Accepted variants: flag order; omitting `ETCDCTL_API=3` (v3 is default since etcd 3.4); healthcheck-client cert pair instead of server pair.

### Why

`snapshot save` must run against a *live* member, so it needs the full TLS triplet (CA, client cert, key) — the flags people forget under exam pressure. The snapshot is a point-in-time copy of the entire keyspace; it can be taken while the cluster serves traffic.

## kubernetes-L4-01-etcd-backup-restore-q02

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q02
format: mcq
difficulty: 4
tags: [etcdutl, restore, tooling]
source: https://etcd.io/docs/v3.5/op-guide/recovery/
last-verified: 2026-09-26
status: verified
```

### Stem

Which tool do current etcd docs direct you to for restoring a snapshot file to a data directory?

### Options

- A) `etcdutl snapshot restore` — restore is an offline file operation, moved out of the network client
- B) `etcdctl snapshot restore` — the only supported path, since restore talks to the live member over 2379 like any etcdctl command
- C) `etcd --restore` on the server binary, pointing it at the snapshot file so the member unpacks it during startup
- D) `kubeadm init --restore-etcd`, which rebuilds the control plane and seeds etcd from the snapshot in a single pass

### Answer

A

### Why

etcd split its tooling: `etcdctl` for operations against a live cluster over the network, `etcdutl` for offline work on files — and restore is file surgery (rewriting a data dir from a snapshot), not a client call. `etcdctl snapshot restore` was deprecated in favor of `etcdutl` in v3.5 and slated for removal in v3.6 — etcdctl 3.7 (shipped with Kubernetes 1.37) offers only `snapshot save`. Knowing why (offline vs online) is the durable fact.

### Why not

- B) Deprecated since etcd v3.5 and absent from etcdctl 3.7 — and restore never talked to a live member over 2379.
- C) The server binary has no restore flag; it just opens whatever data dir it's given.
- D) kubeadm manages the control plane around etcd but has no snapshot-restore subcommand.

## kubernetes-L4-01-etcd-backup-restore-q03

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q03
format: command-recall
difficulty: 4
tags: [restore, data-dir, etcdutl]
source: https://etcd.io/docs/v3.5/op-guide/recovery/
last-verified: 2026-09-26
status: verified
```

### Stem

Give the command that restores snapshot `/backup/etcd.db` into a *new* data directory `/var/lib/etcd-restored` (single-node kubeadm etcd).

### Answer

`etcdutl snapshot restore /backup/etcd.db --data-dir /var/lib/etcd-restored`

Accepted variants: `etcdctl snapshot restore ...` on etcd v3.5 only (deprecated there, absent from etcdctl 3.7; no TLS flags — it's offline); `--data-dir=` with equals sign.

### Why

Restore materializes a fresh member data directory from the snapshot — it never touches a running etcd and needs no endpoint or TLS flags (a giveaway for spotting cargo-culted commands that copy the backup's flags onto the restore). The target directory must not already exist; pointing etcd at the result is a separate, second step.

## kubernetes-L4-01-etcd-backup-restore-q04

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q04
format: order-steps
difficulty: 4
tags: [restore-procedure, static-pods, kubeadm]
source: https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/#restoring-an-etcd-cluster
last-verified: 2026-09-26
status: verified
```

### Stem

Order the full restore of a kubeadm single-node control plane from snapshot to healthy cluster.

### Steps

- A) Stop the API server's churn by moving the static-pod manifests out of /etc/kubernetes/manifests
- B) Run `etcdutl snapshot restore` into a new data directory
- C) Point etcd at the restored directory (edit etcd.yaml's hostPath volume / --data-dir)
- D) Move the manifests back so the kubelet restarts etcd and the apiserver
- E) Verify: etcd endpoint health, then apiserver /readyz, then spot-check restored objects

### Answer

A, B, C, D, E

### Why

Restoring under a live apiserver risks writes racing the swap, so the control plane is quiesced first (moving manifests is the kubeadm-native stop). The restore itself is offline; the *activation* is the data-dir repoint; and verification works up the dependency chain. Expect post-restore skew: anything created after the snapshot is gone, and controllers will reconcile the world toward the older state — which is the point, and also the danger.

## kubernetes-L4-01-etcd-backup-restore-q05

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q05
format: mcq
difficulty: 4
tags: [quorum, raft, cluster-sizing]
source: https://etcd.io/docs/v3.5/faq/
last-verified: 2026-09-26
status: verified
```

### Stem

How many member failures can a 5-member etcd cluster tolerate while remaining writable, and why that number?

### Options

- A) 3 — reads and writes need only two members
- B) 2, but only if the leader is among the survivors
- C) 2 — writes need a raft majority (3 of 5); losing a third member loses quorum
- D) 4 — as long as one member survives, it can serve

### Answer

C

### Why

Raft commits an entry only when a majority ((n/2)+1) has it — 5 members tolerate 2 failures, 3 tolerate 1. This is also why even cluster sizes buy nothing: 4 members still need 3 for quorum, tolerating the same single failure as 3 members while adding a failure candidate.

### Why not

- A) 2 of 5 is a minority; permitting minority writes is exactly the split-brain raft exists to prevent.
- B) Leaders are replaceable: any quorum of survivors elects a new one — leader loss costs an election timeout, not availability.
- D) A lone survivor of 5 can never assemble a majority; it refuses writes indefinitely.

## kubernetes-L4-01-etcd-backup-restore-q06

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q06
format: what-breaks
difficulty: 5
tags: [restore, cluster-state, split-brain]
source: https://etcd.io/docs/v3.5/op-guide/recovery/
last-verified: 2026-09-26
status: verified
```

### Stem

An operator restores a snapshot on one member of a 3-member etcd cluster while leaving the other two members running with their current data, then rejoins it to them. What is the failure mode?

### Scenario

The intent was "roll back just the broken member to yesterday".

### Options

- A) etcd detects the data mismatch, raises a cluster-wide CORRUPT alarm, and holds all three members read-only until an admin designates the winning data set and disarms the alarm
- B) The cluster reconciles the divergent histories key by key, keeping whichever revision number is highest, so the restore wins only for keys nothing has touched since yesterday
- C) The restored state is overwritten — or the cluster corrupted — because raft treats the two live members as the authoritative majority; a restore must rebuild *all* members from one snapshot as a new cluster
- D) The restored member campaigns immediately and wins the election — a snapshot restore resets its raft term above the live members' terms — then as the new leader it replays yesterday's snapshot state over both running members

### Answer

C

### Why

A snapshot restore stamps a *new* cluster identity (new member/cluster IDs, reset raft index) precisely so a restored node cannot quietly rejoin an old cluster — and if you force-bypass that, the existing majority's log wins and replays over your restore, or ID mismatches wedge membership. A real rollback is all-or-nothing: stop etcd everywhere, restore the same snapshot per member with `--initial-cluster` flags, start as a fresh cluster.

### Why not

- A) No such arbitration mode exists; prevention is via cluster-ID mismatch errors, not a paused referee state.
- B) Raft replicates one log; there is no per-key merge of divergent histories.
- D) Leadership follows log completeness within a term, and two-of-three is the majority — the lone restored member can't win that.

## kubernetes-L4-01-etcd-backup-restore-q07

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q07
format: predict-output
difficulty: 3
tags: [snapshot-status, verification, etcdutl]
source: https://etcd.io/docs/v3.5/op-guide/recovery/
last-verified: 2026-09-26
status: verified
```

### Stem

After taking a backup you sanity-check the file. What kind of information does this print?

### Code

```bash
etcdutl snapshot status /backup/etcd.db -w table
```

### Answer

A one-row table with the snapshot's hash, revision, total keys, and total size (etcdutl 3.7 adds a VERSION column).

### Why

`snapshot status` is the cheap integrity check for a backup artifact: a readable hash/revision/key-count proves the file is a parseable etcd snapshot and hints at whether it's plausibly complete (a 3-key, 20KB "cluster backup" is a red flag). Backup jobs that never verify their artifacts discover corruption on restore day.

## kubernetes-L4-01-etcd-backup-restore-q08

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q08
format: mcq
difficulty: 4
tags: [backup-contents, secrets, security]
source: https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the security status of an etcd snapshot file from a default-configured kubeadm cluster?

### Options

- A) It contains every Secret in the cluster, base64-only unless EncryptionConfiguration was set up — the file must be protected like a root credential
- B) Snapshots are always encrypted with the etcd server key — the file cannot be read back without the server.crt/server.key pair from /etc/kubernetes/pki/etcd
- C) It contains only resource metadata and revision history; object payloads stay in the API server's watch cache and never reach the snapshot file
- D) Secrets are excluded from snapshots by default — `snapshot save` skips the /registry/secrets prefix unless an explicit flag includes it

### Answer

A

### Why

etcd is the cluster's entire object store, Secrets included, and Kubernetes' encryption-at-rest is *opt-in* via the apiserver's `--encryption-provider-config`. Without it, Secret values sit in the snapshot base64-encoded — an encoding, not encryption. A leaked backup equals full cluster compromise (every token, every TLS key), so backup storage, transport, and retention must be treated accordingly.

### Why not

- B) Nothing encrypts the snapshot itself; TLS protected only the transport during `snapshot save`.
- C) The API server holds caches; etcd holds the data — the snapshot *is* the data.
- D) Snapshots are byte-complete keyspace copies; there is no resource filter.

## kubernetes-L4-01-etcd-backup-restore-q09

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q09
format: fill-blank
difficulty: 3
tags: [etcd-ports, client-peer, networking]
source: https://etcd.io/docs/v3.5/op-guide/configuration/
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the port number: etcd serves *client* traffic (apiserver, etcdctl) on 2379 and *peer* raft traffic between members on port ____.

### Code

```bash
# member listening sockets
LISTEN 0 4096 *:2379  # client
LISTEN 0 4096 *:____  # peer
```

### Answer

`2380`

### Why

The 2379/2380 split matters operationally: client TLS and peer TLS are separate cert chains (`server.crt` vs `peer.crt` in kubeadm's pki/etcd), and firewall rules between control-plane nodes must open 2380 or members can't form a cluster — a classic multi-master bring-up failure that looks like "etcd is up but has no quorum".

## kubernetes-L4-01-etcd-backup-restore-q10

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q10
format: debug-snippet
difficulty: 4
tags: [restore-mistakes, data-dir, static-pods]
source: https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/#restoring-an-etcd-cluster
last-verified: 2026-09-26
status: verified
```

### Stem

After a restore, the cluster still shows the *post-incident* (wrong) state. The operator's commands are below. What went wrong?

### Code

```bash
$ etcdutl snapshot restore /backup/etcd.db --data-dir /var/lib/etcd-restored
... restored snapshot

$ grep -A2 'etcd-data' /etc/kubernetes/manifests/etcd.yaml
  - hostPath:
      path: /var/lib/etcd
      type: DirectoryOrCreate
    name: etcd-data
```

### Options

- A) The snapshot file was corrupt, so restore silently produced an empty dir
- B) The etcd manifest still mounts the old `/var/lib/etcd` — the restore landed in a directory nothing uses
- C) The kubelet caches static-pod volumes and needs a node reboot
- D) `--data-dir` may not be used with etcdutl

### Answer

B

### Why

Restore creates data; it doesn't wire it up. The etcd static pod still points its `etcd-data` hostPath at the untouched old directory, so etcd dutifully serves the state you tried to escape. Fix: edit etcd.yaml's hostPath (or the `--data-dir` flag) to `/var/lib/etcd-restored` — the manifest save triggers the kubelet to recreate etcd on the restored data.

### Why not

- A) `etcdutl snapshot restore` fails loudly on unreadable snapshots; it printed success.
- C) The kubelet re-reads manifests on change; no reboot mechanic is involved — but only if the manifest actually changes.
- D) `--data-dir` is precisely the flag that names the restore target.

## kubernetes-L4-01-etcd-backup-restore-q11

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q11
format: mcq
difficulty: 4
tags: [restore-consequences, controllers, drift]
source: https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/
last-verified: 2026-09-26
status: verified
```

### Stem

A cluster is restored from a 6-hour-old snapshot. A Deployment that was scaled from 5 to 10 replicas 3 hours ago (with 10 pods genuinely running on the nodes) is back to `replicas: 5` in the restored state. What happens next?

### Options

- A) The apiserver refuses to start until node-reported state matches etcd, holding /readyz red while every kubelet resyncs its pod list
- B) The 5 extra pods keep running but turn invisible to kubectl, since pods with no matching etcd record are filtered from list and watch responses
- C) The running pods force the spec back up to 10, as kubelet status reports drive the apiserver to raise `replicas` to match observed reality
- D) Controllers reconcile toward the restored spec — the ReplicaSet controller sees 10 pods for a 5-replica spec and terminates 5 of them

### Answer

D

### Why

After a restore, etcd's (old) declared state is the truth and the reconciliation machinery does what it always does: kubelets re-register actual pods, controllers diff desired vs observed, and surplus gets deleted. This cuts both ways — objects created after the snapshot get garbage-collected or orphaned, deleted objects resurrect. An etcd restore is a *cluster-wide time machine*, never a single-object undo.

### Why not

- A) No such consistency gate exists; the apiserver serves whatever etcd holds.
- B) The kubelet reports every pod it runs; once the ReplicaSet controller counts them, their fate is deletion, not invisibility.
- C) Reconciliation is one-directional: spec drives status; running processes never rewrite spec.

## kubernetes-L4-01-etcd-backup-restore-q12

```yaml
id: kubernetes-L4-01-etcd-backup-restore-q12
format: what-breaks
difficulty: 4
tags: [db-size, quota, maintenance]
source: https://etcd.io/docs/v3.5/op-guide/maintenance/
last-verified: 2026-09-26
status: verified
```

### Stem

An etcd cluster's database grows past its backend quota (default 2GiB). What does etcd do?

### Scenario

A misbehaving operator has been writing thousands of large CR updates per minute for days; nobody configured compaction defrag jobs.

### Options

- A) The leader crashes once its backend file hits the quota, and the member with the smallest database takes over as leader
- B) It raises a cluster-wide NOSPACE alarm and accepts only reads and deletes until defrag shrinks the DB and the alarm is disarmed
- C) It silently evicts the least-recently-accessed keys in the background, dropping old entries until the database fits back under the quota
- D) It splits the database across members to gain space, sharding the keyspace so each member stores only a fraction of the data

### Answer

B

### Why

etcd is not a cache — it refuses to drop data, so quota breach means `etcdserver: mvcc: database space exceeded`, a NOSPACE alarm, and a maintenance mode that accepts only key reads and deletes (Kubernetes: nothing can be created or updated). Recovery is compaction of old revisions, `etcdctl defrag` per member to reclaim file space, then `etcdctl alarm disarm`. The apiserver normally auto-compacts revisions, but the *file* only shrinks on defrag — monitoring `etcd_mvcc_db_total_size_in_bytes` is what catches this before it locks the cluster.

### Why not

- A) Quota is enforced logically across the cluster, not by crashing leaders.
- C) LRU eviction would silently destroy cluster state; etcd chooses unavailability over data loss.
- D) Every member stores the full replicated keyspace; there is no sharding to spill into.
