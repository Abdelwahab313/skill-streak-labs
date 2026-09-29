---
lesson: linux-L4-02-numa-hugepages
title: "NUMA & hugepages"
skill: linux
track: memory
level: L4
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-25
---

## linux-L4-02-numa-hugepages-q01

```yaml
id: linux-L4-02-numa-hugepages-q01
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Memory follows the toucher"
intent: [learn, refresh]
format: predict-run
difficulty: 4
tags: [numa-policy, local-allocation, first-touch]
source: https://man7.org/linux/man-pages/man2/set_mempolicy.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

No memory policy is set; the process only has its CPUs pinned to node 1 and
touches 256 MiB. Type the `numastat -p` column that holds those 256 MiB.

### Code

```
$ numactl --cpunodebind=1 ./lazy 256 256 40 > /dev/null &
$ numastat -p $!
```

### Answer

`Node 1` (accepted: `1`, `node1`)

### Why

The default policy is local allocation: a page lands on the node of the CPU
that first touches it. CPU pinning alone therefore decides placement — and a
buffer initialized by one thread and consumed on another socket ends up
remote to its consumers.

### Handle

Default policy: pages land where they are first touched.

### Verified-output

```
Per-node process memory usage (in MBs) for PID 111 (lazy)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Huge                         0.00            0.00            0.00
Heap                         0.00            0.01            0.01
Stack                        0.00            0.01            0.01
Private                      0.52          256.03          256.55
----------------  --------------- --------------- ---------------
Total                        0.52          256.05          256.57
```

QEMU guest (2 NUMA nodes): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), numactl 2.0.18; `lazy` allocates and touches N MiB

### Launch

#### Format

predict-output

#### Stem

No memory policy is set; the process only has its CPUs pinned to node 1 and
touches 256 MiB. Which `numastat -p` line (Node 0, Node 1, Total) holds it?

#### Code

```
$ numactl --cpunodebind=1 ./lazy 256 256 40 > /dev/null &
$ numastat -p $!
```

#### Options

- A) `Private 0.52 256.03 256.55`
- B) `Private 128.54 128.01 256.55`
- C) `Private 256.03 0.52 256.55`
- D) `Huge 0.00 256.03 256.03`

#### Answer

A

#### Why not

- B) An even split is what `--interleave` produces; the default policy
  allocates locally rather than spreading pages across nodes.
- C) CPU pinning does steer placement: under the default policy a page lands
  on the node of the CPU that first touches it, here node 1.
- D) The run shows `Huge 0.00`: a plain anonymous buffer counts under
  Private, not as huge pages.

## linux-L4-02-numa-hugepages-q02

```yaml
id: linux-L4-02-numa-hugepages-q02
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Deal the pages round the table"
intent: [refresh]
format: command-recall
difficulty: 4
tags: [numactl, interleave, cli]
source: https://man7.org/linux/man-pages/man8/numactl.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command launches `redis-server` with its memory spread round-robin
across all NUMA nodes?

### Answer

`numactl --interleave=all redis-server` (accepted:
`numactl -i all redis-server`)

### Why

`--interleave=all` sets an interleave policy: allocations rotate across the
nodes page by page. For bandwidth-bound or bigger-than-one-node workloads
this trades best-case local latency for predictable average latency and no
single-node exhaustion.

### Handle

Interleave trades local speed for even spread.

### Verified-output

```
$ numactl --interleave=all ./lazy 256 256 40 > /dev/null &
$ numastat -p $!
Per-node process memory usage (in MBs) for PID 115 (lazy)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Huge                         0.00            0.00            0.00
Heap                         0.01            0.00            0.01
Stack                        0.00            0.00            0.01
Private                    128.54          128.01          256.55
----------------  --------------- --------------- ---------------
Total                      128.55          128.02          256.57
```

QEMU guest (2 NUMA nodes): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), numactl 2.0.18

## linux-L4-02-numa-hugepages-q03

```yaml
id: linux-L4-02-numa-hugepages-q03
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Strict or suggested"
intent: [learn, refresh]
format: mcq
difficulty: 4
tags: [numactl, membind, preferred]
source: https://man7.org/linux/man-pages/man8/numactl.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

What distinguishes `numactl --membind=0` from `numactl --preferred=0` when
node 0 runs out of memory?

### Options

- A) `--membind` migrates other processes' pages off node 0 to make room
- B) `--preferred` covers shared memory only; `--membind` covers the rest
- C) `--membind` never falls back to node 1; `--preferred` spills over to it
- D) They act the same; `--preferred` also pins the threads to node 0's CPUs

### Answer

C

### Why

Per numactl(8), `--membind` is strict — memory comes only from the listed
nodes — while `--preferred` sets a preference with fallback. Strict binding
buys locality at the price of reclaim and OOM kills on the bound node while
free memory sits elsewhere in the machine.

### Why not

- A) Neither option migrates other processes' pages.
- B) Both policies cover the process's allocations generally.
- D) CPU pinning is `--cpunodebind`/`--physcpubind`, a separate axis.

### Handle

membind is a wall; preferred is a wish.

## linux-L4-02-numa-hugepages-q04

```yaml
id: linux-L4-02-numa-hugepages-q04
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Missed on one, foreign on the other"
intent: [refresh, polish]
format: read-the-output
difficulty: 4
tags: [numastat, numa-miss, remote-memory]
source: https://man7.org/linux/man-pages/man8/numastat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

During a load test of a service launched with `--preferred=1`, node0's
`numa_miss` climbs in step with node1's `numa_foreign`. What does that tell
you?

### Output

```
$ numastat
                           node0           node1
numa_hit                   44475          642257
numa_miss                 193670               0
numa_foreign                   0          193670
interleave_hit             32873           32863
local_node                232686          606041
other_node                  5459           36216
```

### Options

- A) Pages meant for node 1 are landing on node 0, so they are remote now
- B) Node 0's DIMMs report ECC errors, and bad pages are being retired
- C) TLB misses on node 0 are rising, so the fix is huge pages, not NUMA
- D) Interleaving is active and working, spreading pages as it should

### Answer

A

### Why

numastat's `numa_miss` counts pages allocated on a node although the process
preferred a different one; `numa_foreign` counts, on the preferred node,
the allocations that went elsewhere. Rising together, they show node 1 is
short and the service's memory is spilling to remote node 0.

### Why not

- B) Hardware page retirement is not what these counters measure.
- C) The "miss" is an allocation-placement miss — a name collision with
  TLB misses.
- D) Interleave traffic shows in `interleave_hit`, which is small and
  symmetric here.

### Handle

numa_miss is where it landed; numa_foreign is where it wanted.

### Verified-output

```
$ numactl --preferred=1 ./lazy 2600 2600 120 &
pid 127: allocated 2600 MiB, touched 2600 MiB
$ numastat
                           node0           node1
numa_hit                   44475          642257
numa_miss                 193670               0
numa_foreign                   0          193670
interleave_hit             32873           32863
local_node                232686          606041
other_node                  5459           36216
```

QEMU guest (2 NUMA nodes, ~1.9 GiB each): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), numactl 2.0.18

### Launch

#### Format

debug-snippet

#### Stem

During a load test of a service launched with `--preferred=1`, node0's
`numa_miss` climbs in step with node1's `numa_foreign`. What does that tell
you?

#### Code

```
$ numastat
                           node0           node1
numa_hit                   44475          642257
numa_miss                 193670               0
numa_foreign                   0          193670
interleave_hit             32873           32863
local_node                232686          606041
other_node                  5459           36216
```

#### Options

- A) Pages meant for node 1 are landing on node 0, so they are remote now
- B) Node 0's DIMMs report ECC errors, and bad pages are being retired
- C) TLB misses on node 0 are rising, so the fix is huge pages, not NUMA
- D) Interleaving is active and working, spreading pages as it should

#### Answer

A

#### Why not

- B) Hardware page retirement is not what these counters measure.
- C) The "miss" is an allocation-placement miss — a name collision with
  TLB misses.
- D) Interleave traffic shows in `interleave_hit`, which is small and
  symmetric here.

## linux-L4-02-numa-hugepages-q05

```yaml
id: linux-L4-02-numa-hugepages-q05
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Remote RAM beats a disk read"
intent: [refresh]
format: cloze-config
difficulty: 4
tags: [zone-reclaim, sysctl-config, numa]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl file for a file-server workload so that when a node
fills up, the kernel allocates from other nodes instead of reclaiming the
local node's page cache.

### Config

```
# /etc/sysctl.d/80-numa.conf
vm.zone_reclaim_mode = ____
```

### Answer

`0`

### Why

`zone_reclaim_mode = 0` (the default) lets allocations fall back to other
nodes rather than reclaiming locally. The docs recommend it when the workload
benefits from caching (file servers): remote RAM is far faster than the disk
reads that evicting cache would cause.

### Handle

Zone reclaim off: spill to remote RAM, keep the cache.

### Verified-output

```
$ cat /proc/sys/vm/zone_reclaim_mode
0
```

QEMU guest (2 NUMA nodes): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), default settings

## linux-L4-02-numa-hugepages-q06

```yaml
id: linux-L4-02-numa-hugepages-q06
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Local at any price"
intent: [polish]
format: what-breaks
difficulty: 5
tags: [zone-reclaim, page-cache, latency]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Someone enables `vm.zone_reclaim_mode = 1` on a two-node box running a
cache-heavy storage service, reasoning "local memory is faster, so keep
allocations local". What breaks?

### Scenario

The service's page cache working set exceeds one node's capacity; node1
has tens of GiB free.

### Options

- A) Kernel allocations on node 0 stop entirely, and its drivers fail
- B) The page cache is capped at half of each node, leaving RAM idle
- C) The full node evicts its own cache instead of using node 1's RAM
- D) Processes migrate between nodes on every allocation attempt made

### Answer

C

### Why

Mode 1 means "reclaim locally before allocating remotely". The docs warn
that for workloads benefiting from cache, zone reclaim off is usually
better: throwing away cached file data costs a disk read later, far worse
than the remote-access penalty. The symptoms are cache churn and reclaim
stalls with free memory visible on the other node.

### Why not

- A) Kernel allocations are not blocked this way.
- B) No 50% cache cap exists.
- D) Zone reclaim reclaims pages; it does not migrate processes.

### Handle

Zone reclaim evicts local cache while remote RAM idles.

## linux-L4-02-numa-hugepages-q07

```yaml
id: linux-L4-02-numa-hugepages-q07
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Sixteen gigs, spoken for"
intent: [learn, refresh]
format: mcq
difficulty: 4
tags: [hugetlb, hugepage-pool, reserved-memory]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

An admin sets `vm.nr_hugepages = 8192` (16 GiB of 2 MiB pages) on a 64 GiB
host. What is true of that 16 GiB from then on?

### Options

- A) It stays general-purpose until an application claims it on demand
- B) It returns to 4 KiB use by itself whenever the host runs short
- C) It is swappable, but only in whole 2 MiB units under pressure
- D) It is a reserved pool, usable only by explicit huge-page users

### Answer

D

### Why

The hugetlbpage docs describe a persistent pool: pages are taken from normal
allocator use and serve only huge-page mappings, and hugetlb pages are not
swapped. Consumers opt in via hugetlbfs, `mmap(MAP_HUGETLB)` or
`shmget(SHM_HUGETLB)`. An oversized pool is an immediate 16 GiB tax on
everything else.

### Why not

- A) On-demand carving describes surplus pages (`nr_overcommit_hugepages`),
  not the persistent pool.
- B) No automatic give-back exists; resizing is an explicit admin action.
- C) HugeTLB pages are not swapped.

### Handle

The hugetlb pool is carved out, not borrowed.

## linux-L4-02-numa-hugepages-q08

```yaml
id: linux-L4-02-numa-hugepages-q08
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Filling the pool"
intent: [refresh]
format: fill-blank
difficulty: 4
tags: [nr-hugepages, sysctl, hugetlb]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to reserve a pool of 64 huge pages of the default size
(2 MiB here), for a database configured to use them.

### Code

```
# echo 64 > /proc/sys/vm/____
```

### Answer

`nr_hugepages`

### Why

Writing to `/proc/sys/vm/nr_hugepages` (or `vm.nr_hugepages` via sysctl) sets
the persistent hugetlb pool for the default huge page size. Success is not
guaranteed on a long-running fragmented system — read `HugePages_Total` in
`/proc/meminfo` to see what was actually reserved.

### Handle

Ask with nr_hugepages; trust HugePages_Total.

### Verified-output

```
# echo 64 > /proc/sys/vm/nr_hugepages; grep -E "^HugePages_" /proc/meminfo
HugePages_Total:      64
HugePages_Free:       64
HugePages_Rsvd:        0
HugePages_Surp:        0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Hugepagesize 2048 kB

## linux-L4-02-numa-hugepages-q09

```yaml
id: linux-L4-02-numa-hugepages-q09
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "A gigabyte in one piece"
intent: [refresh, polish]
format: mcq
difficulty: 5
tags: [gigantic-pages, boot-allocation, fragmentation]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why are 1 GiB ("gigantic") huge pages typically allocated at boot, via the
kernel command line, rather than at runtime?

### Options

- A) Each needs 1 GiB of contiguous RAM, which fragmentation soon makes rare
- B) The CPU reports its 1 GiB page size during early boot only, never later
- C) Runtime allocation would need hugetlbfs unmounted while it is in use
- D) Security policy locks out large privileged mappings once init is up

### Answer

A

### Why

The docs call boot-time allocation (`hugepagesz=1G hugepages=N`) the most
reliable method, because memory has not yet become fragmented. A 1 GiB page is
262,144 contiguous 4 KiB frames; on a warm system compaction rarely produces
such a run, so runtime requests usually under-deliver.

### Why not

- B) The CPU capability is known at any time; discovery is not the
  constraint.
- C) Pool sizing does not involve remounting hugetlbfs.
- D) No such lockout applies to hugepage pools.

### Handle

Gigantic pages need contiguity only early boot guarantees.

## linux-L4-02-numa-hugepages-q10

```yaml
id: linux-L4-02-numa-hugepages-q10
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Transparent versus reserved"
intent: [learn, polish]
format: critique
difficulty: 4
tags: [thp, hugetlb, comparison]
source: https://docs.kernel.org/admin-guide/mm/transhuge.html
last-verified: 2026-09-26
status: verified
```

### Stem

A design doc compares THP with the explicit hugetlb pool. Which teammate's
explanation is wrong?

### Explanations

- A) "THP needs no application change and no reserved pool; it backs memory
  opportunistically, so huge pages can fail to appear or be split later."
- B) "THP pages are pinned in RAM just like hugetlb pages, and they also
  back file mappings, which hugetlb can never map."
- C) "hugetlb inverts that: guaranteed huge pages that are never swapped,
  but only for mappings that ask, out of a pool reserved up front."

### Answer

B

### Why

THP is best-effort: huge pages may not materialize, can be split under
reclaim, and anonymous THP memory can be swapped out, whole or after
splitting (the `thp_swpout` counters) — nothing about it is pinned. hugetlb is the pinned, explicit, pre-reserved option;
that is the whole tradeoff between the two.

### Handle

THP is opportunistic; hugetlb is reserved and pinned.

### Launch

#### Format

mcq

#### Stem

A design doc compares THP with the explicit hugetlb pool. Which teammate's
explanation is wrong?

#### Options

- A) THP needs no app change and no reserved pool; it backs memory opportunistically, and pages can be split later
- B) hugetlb gives guaranteed huge pages that are not swapped, but only to mappings that ask, from a pool reserved up front
- C) With THP set to `madvise`, only regions an application marks with `madvise(MADV_HUGEPAGE)` get huge pages
- D) THP pages are pinned in RAM just like hugetlb pages, and they also back file mappings, which hugetlb cannot map

#### Answer

D

#### Why not

- A) Correct: THP is best-effort, so huge pages may fail to appear and can
  be split under reclaim.
- B) Correct: the hugetlbpage docs describe a pool reserved in advance whose
  pages cannot be swapped out, used only by mappings that request it.
- C) Correct: the transhuge docs let THP be enabled only inside
  `MADV_HUGEPAGE` regions, which is what the `madvise` setting selects.

## linux-L4-02-numa-hugepages-q11

```yaml
id: linux-L4-02-numa-hugepages-q11
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "The bystander on node 1"
intent: [learn, polish]
format: read-the-output
difficulty: 5
trap: true
tags: [membind, node-exhaustion, oom]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-26
status: verified
```

### Stem

A 1.7 GiB cache (pid 195) is bound to node 1, and you start a loader bound
there too. What happened?

### Output

```
$ numactl -H | grep free
node 0 free: 1880 MB
node 1 free: 184 MB
$ numactl --membind=1 ./loader 512 512
pid 218: allocated 512 MiB, touched 512 MiB
$ dmesg | grep -E "Killed process|constraint" | tail -2
[  215.588493] oom-kill:constraint=CONSTRAINT_MEMORY_POLICY,nodemask=1,cpuset=/,mems_allowed=0-1,global_oom,task_memcg=/,task=lazy,pid=195,uid=0
[  215.594921] Out of memory: Killed process 195 (lazy) total-vm:1741652kB, anon-rss:1740800kB, file-rss:0kB, shmem-rss:256kB, UID:0 pgtables:3448kB oom_score_adj:0
```

### Options

- A) The loader quietly fell back to node 0, where 1.8 GB were still free
- B) Node 1 ran dry under strict policy; the biggest node-1 task, the cache, died
- C) The loader itself was OOM-killed as the task whose allocation failed
- D) The whole host ran out, so the kernel killed its largest process

### Answer

B

### Why

`CONSTRAINT_MEMORY_POLICY,nodemask=1` shows an OOM scoped to node 1 by the
strict policy: node 0's free memory was off-limits. The killer picked the
highest-badness task that could free node-1 memory — the 1.7 GiB cache —
and the loader then got its pages. Strict binding on a full node turns a
new job into a kill of a neighbor.

### Why not

- A) `--membind` never falls back; node 0's free memory played no part.
- C) The loader printed its success line; victim choice is by badness, not
  by who asked.
- D) 1.8 GB sat free on node 0; the constraint was the node policy, not the
  host.

### Handle

Strict binding on a full node kills a neighbor there.

### Verified-output

```
$ numactl --membind=1 ./lazy 1700 1700 300 > /tmp/hog.out &
$ numactl -H
available: 2 nodes (0-1)
node 0 cpus: 0 1
node 0 size: 1968 MB
node 0 free: 1880 MB
node 1 cpus: 2 3
node 1 size: 1942 MB
node 1 free: 184 MB
node distances:
node   0   1 
  0:  10  20 
  1:  20  10 
$ numactl --membind=1 ./loader 512 512; echo "rc=$?"
pid 218: allocated 512 MiB, touched 512 MiB
/run.sh: line 41:   195 Killed                  numactl --membind=1 lazy 1700 1700 300 > /tmp/hog.out
rc=0
$ dmesg | grep -E "Killed process|constraint" | tail -2
[  215.588493] oom-kill:constraint=CONSTRAINT_MEMORY_POLICY,nodemask=1,cpuset=/,mems_allowed=0-1,global_oom,task_memcg=/,task=lazy,pid=195,uid=0
[  215.594921] Out of memory: Killed process 195 (lazy) total-vm:1741652kB, anon-rss:1740800kB, file-rss:0kB, shmem-rss:256kB, UID:0 pgtables:3448kB oom_score_adj:0
```

QEMU guest (2 NUMA nodes, ~1.9 GiB each): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), numactl 2.0.18; the Output above filters the same run's `numactl -H`

### Launch

#### Format

debug-snippet

#### Stem

A 1.7 GiB cache (pid 195) is bound to node 1, and you start a loader bound
there too. What happened?

#### Code

```
$ numactl -H | grep free
node 0 free: 1880 MB
node 1 free: 184 MB
$ numactl --membind=1 ./loader 512 512
pid 218: allocated 512 MiB, touched 512 MiB
$ dmesg | grep -E "Killed process|constraint" | tail -2
[  215.588493] oom-kill:constraint=CONSTRAINT_MEMORY_POLICY,nodemask=1,cpuset=/,mems_allowed=0-1,global_oom,task_memcg=/,task=lazy,pid=195,uid=0
[  215.594921] Out of memory: Killed process 195 (lazy) total-vm:1741652kB, anon-rss:1740800kB, file-rss:0kB, shmem-rss:256kB, UID:0 pgtables:3448kB oom_score_adj:0
```

#### Options

- A) The loader quietly fell back to node 0, where 1.8 GB were still free
- B) Node 1 ran dry under strict policy; the biggest node-1 task, the cache, died
- C) The loader itself was OOM-killed as the task whose allocation failed
- D) The whole host ran out, so the kernel killed its largest process

#### Answer

B

#### Why not

- A) `--membind` never falls back; node 0's free memory played no part.
- C) The loader printed its success line; victim choice is by badness, not
  by who asked.
- D) 1.8 GB sat free on node 0; the constraint was the node policy, not the
  host.

## linux-L4-02-numa-hugepages-q12

```yaml
id: linux-L4-02-numa-hugepages-q12
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Is it free where it counts"
intent: [refresh]
format: command-recall
difficulty: 4
tags: [numactl, node-inventory, cli]
source: https://man7.org/linux/man-pages/man8/numactl.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command shows the machine's NUMA topology — nodes, their CPUs, and
per-node total and free memory?

### Answer

`numactl -H` (accepted: `numactl --hardware`)

### Why

`numactl --hardware` prints the node inventory with per-node size and free
memory plus the inter-node distance matrix — the first stop when asking
whether "the machine has free memory" is true on the node that matters.

### Handle

Free memory is per node; numactl -H shows it.

### Verified-output

```
$ numactl -H
available: 2 nodes (0-1)
node 0 cpus: 0 1
node 0 size: 1968 MB
node 0 free: 1891 MB
node 1 cpus: 2 3
node 1 size: 1942 MB
node 1 free: 1916 MB
node distances:
node   0   1 
  0:  10  20 
  1:  20  10 
```

QEMU guest (2 NUMA nodes): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), numactl 2.0.18

## linux-L4-02-numa-hugepages-q13

```yaml
id: linux-L4-02-numa-hugepages-q13
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "No small-page consolation"
intent: [learn, polish]
format: predict-run
difficulty: 4
trap: true
tags: [hugetlb, map-hugetlb, enomem]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

The hugetlb pool is empty. Type exactly what `./hugetlb 4` prints.

### Code

```c
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/mman.h>
int main(int argc, char **argv) {
    long n = atol(argv[1]), touch = argc > 2 ? atol(argv[2]) : n; int secs = argc > 3 ? atoi(argv[3]) : 0;
    size_t hp = 2UL << 20;
    char *p = mmap(NULL, n * hp, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_HUGETLB, -1, 0);
    if (p == MAP_FAILED) { perror("mmap"); return 1; }
    for (long i = 0; i < touch; i++) p[i * hp] = 1;
    printf("mapped %ld huge pages, touched %ld\n", n, touch); fflush(stdout);
    if (secs) sleep(secs);
    return 0;
}
```

### Answer

`mmap: Cannot allocate memory`

### Why

`MAP_HUGETLB` draws only on the hugetlb pool (or surplus pages, if
`nr_overcommit_hugepages` allows); there is no quiet fallback to 4 KiB pages.
With no pool, the `mmap` fails with ENOMEM however much ordinary memory is
free — code that wants huge pages "if available" must retry without the
flag itself.

### Handle

MAP_HUGETLB never falls back to small pages.

### Verified-output

```
$ cat /proc/sys/vm/nr_hugepages
0
$ ./hugetlb 4; echo "rc=$?"
mmap: Cannot allocate memory
rc=1
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), 3.8 GiB RAM mostly free, static glibc 2.39

### Launch

#### Format

predict-output

#### Stem

The hugetlb pool is empty and ordinary memory is mostly free. What does
`./hugetlb 4` print?

#### Code

```c
#define _GNU_SOURCE
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/mman.h>
int main(int argc, char **argv) {
    long n = atol(argv[1]), touch = argc > 2 ? atol(argv[2]) : n; int secs = argc > 3 ? atoi(argv[3]) : 0;
    size_t hp = 2UL << 20;
    char *p = mmap(NULL, n * hp, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_HUGETLB, -1, 0);
    if (p == MAP_FAILED) { perror("mmap"); return 1; }
    for (long i = 0; i < touch; i++) p[i * hp] = 1;
    printf("mapped %ld huge pages, touched %ld\n", n, touch); fflush(stdout);
    if (secs) sleep(secs);
    return 0;
}
```

#### Options

- A) `mapped 4 huge pages, touched 4`
- B) `mmap: Operation not permitted`
- C) `Bus error (core dumped)`
- D) `mmap: Cannot allocate memory`

#### Answer

D

#### Why not

- A) `MAP_HUGETLB` draws only on the hugetlb pool; there is no quiet
  fallback to 4 KiB pages when the pool is empty.
- B) An unprivileged user maps huge pages fine once a pool exists; the
  failure here is supply, not permission.
- C) hugetlb commits pages at `mmap` time (`HugePages_Rsvd`), so an empty
  pool fails the `mmap` itself and the touch loop never runs.

## linux-L4-02-numa-hugepages-q14

```yaml
id: linux-L4-02-numa-hugepages-q14
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Promised, not yet taken"
intent: [learn, refresh]
format: trace-state
difficulty: 4
trap: true
tags: [hugetlb, hugepages-rsvd, meminfo]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

Trace the hugetlb counters as a process maps 32 huge pages, first touching
none, then touching 16. What does the `?` cell hold?

### Code

```
# echo 64 > /proc/sys/vm/nr_hugepages
$ ./hugetlb 32 0 30 &      # map 32 huge pages, touch none
$ grep -E '^HugePages_' /proc/meminfo
$ ./hugetlb 32 16 30 &     # map 32, touch 16 (after the first exits)
$ grep -E '^HugePages_' /proc/meminfo
```

### Frames

| step | state | HugePages_Free | HugePages_Rsvd |
| --- | --- | :---: | :---: |
| 1 | pool of 64, unused | 64 | 0 |
| 2 | 32 mapped, 0 touched | 64 | ? |
| 3 | 32 mapped, 16 touched | 48 | 16 |

### Answer

`32`

### Why

A hugetlb `mmap` reserves its pages at map time, so a later fault cannot
fail; reserved pages still count as free until touched. `HugePages_Rsvd` is
the promised-but-unfaulted share: 32 at step 2, and 16 once half are touched
and leave `Free`.

### Handle

Rsvd is promised pages; Free drops only on touch.

### Verified-output

```
HugePages_Total:      64
HugePages_Free:       64
HugePages_Rsvd:        0
HugePages_Surp:        0
-- mapped 32, touched 0
HugePages_Total:      64
HugePages_Free:       64
HugePages_Rsvd:       32
HugePages_Surp:        0
-- mapped 32, touched 16
HugePages_Total:      64
HugePages_Free:       48
HugePages_Rsvd:       16
HugePages_Surp:        0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Hugepagesize 2048 kB

### Launch

#### Format

predict-output

#### Stem

A pool of 64 huge pages sits unused (Free 64, Rsvd 0). A process maps 32 of
them and touches none. What do the Free and Rsvd lines read now?

#### Code

```
# echo 64 > /proc/sys/vm/nr_hugepages
$ ./hugetlb 32 0 30 &      # map 32 huge pages, touch none
$ grep -E '^HugePages_' /proc/meminfo
```

#### Options

- A) `HugePages_Free: 32` and `HugePages_Rsvd: 32`
- B) `HugePages_Free: 32` and `HugePages_Rsvd: 0`
- C) `HugePages_Free: 64` and `HugePages_Rsvd: 32`
- D) `HugePages_Free: 64` and `HugePages_Rsvd: 0`

#### Answer

C

#### Why not

- A) Reserving does not take pages out of `Free`; only a fault allocates
  them, and none has happened yet.
- B) The mapping does not allocate its pages up front; they stay free until
  touched.
- D) The commitment is made at `mmap` time, so `Rsvd` rises before any
  touch; that is what guarantees the later faults succeed.

## linux-L4-02-numa-hugepages-q15

```yaml
id: linux-L4-02-numa-hugepages-q15
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "The global write wins"
intent: [polish]
format: tap-line
difficulty: 4
trap: true
tags: [hugetlb, per-node-pools, sysfs]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

This script should leave 128 huge pages on each of two nodes, but
`HugePages_Total` reads 128. Tap the line that causes it.

### Code

```
#!/bin/bash
# reserve 128 x 2 MiB pages on each NUMA node
echo 128 > /sys/devices/system/node/node0/hugepages/hugepages-2048kB/nr_hugepages
echo 128 > /sys/devices/system/node/node1/hugepages/hugepages-2048kB/nr_hugepages
echo 128 > /proc/sys/vm/nr_hugepages
grep HugePages_Total /proc/meminfo
```

### Bug

global pool size overwrites the per-node reservations

### Answer

5

### Why

`/proc/sys/vm/nr_hugepages` is the *total* pool across nodes. After lines 3–4
built 256 pages, line 5 shrinks the total to 128, freeing pages across the
nodes — the run left 64 on each. Drop line 5; the per-node files already
set the total.

### Why not

- Line 3: the per-node sysfs path and value are correct.
- Line 6: reads the total correctly; it only reports the damage.

### Handle

nr_hugepages is the total; per-node files are the parts.

### Verified-output

```
$ bash /tmp/pools.sh
HugePages_Total:     128
$ cat /sys/devices/system/node/node0/hugepages/hugepages-2048kB/nr_hugepages /sys/devices/system/node/node1/hugepages/hugepages-2048kB/nr_hugepages
64
64
$ bash /tmp/pools.sh
HugePages_Total:     256
```

QEMU guest (2 NUMA nodes): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64); the second run is the script with line 5 removed, after resetting the pool to 0

### Launch

#### Format

debug-snippet

#### Stem

This script should leave 128 huge pages on each of two nodes, but
`HugePages_Total` reads 128. What causes it?

#### Code

```
#!/bin/bash
# reserve 128 x 2 MiB pages on each NUMA node
echo 128 > /sys/devices/system/node/node0/hugepages/hugepages-2048kB/nr_hugepages
echo 128 > /sys/devices/system/node/node1/hugepages/hugepages-2048kB/nr_hugepages
echo 128 > /proc/sys/vm/nr_hugepages
grep HugePages_Total /proc/meminfo
```

#### Options

- A) Line 4: node 1's write replaces node 0's, because the per-node files share one counter
- B) Line 5: the global file sets the total pool, so 128 shrinks the 256 lines 3-4 built
- C) Line 3: per-node pools are ignored until a global pool exists, so node 0 gets none
- D) Line 6: `HugePages_Total` counts only node 0's pool, so it shows half of the pages

#### Answer

B

#### Why not

- A) Each node has its own pool; with line 5 removed the script reports
  256.
- C) The per-node writes take effect on their own; after the run each node
  still held 64 pages.
- D) meminfo reports the pool across all nodes; the same line reads 256 in
  the fixed script.

## linux-L4-02-numa-hugepages-q16

```yaml
id: linux-L4-02-numa-hugepages-q16
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Let it spill"
intent: [polish]
format: min-edit
difficulty: 4
tags: [membind, preferred, numactl]
source: https://man7.org/linux/man-pages/man8/numactl.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Node 1 is nearly full of a cache service. Starting the loader this way got
the cache OOM-killed; fix the launch with one edit so the loader spills to
node 0 instead.

### Code

```
$ numactl -H | grep -E "node [01] free"
node 0 free: 1913 MB
node 1 free: 59 MB
$ numactl --membind=1 ./loader 512 512
pid 170: allocated 512 MiB, touched 512 MiB
/run.sh: line 13:   128 Killed                  numactl --membind=1 lazy 1700 1700 300 > /tmp/hog.out
```

### Expected

```
$ numactl --preferred=1 ./loader 512 512 30 &
pid 156: allocated 512 MiB, touched 512 MiB
$ numastat -p $!
Private                    495.99           16.32          512.31
```

### Answer

`numactl --preferred=1 ./loader 512 512`

### Why

`--preferred=1` asks for node 1 but falls back when it is short, so the
loader takes the 16 MiB node 1 can spare and the rest from node 0 — remote,
but nobody dies. `--membind=1` forbids fallback and resolves node 1's
shortage with an OOM kill.

### Handle

preferred spills over; membind kills to stay put.

### Verified-output

```
$ numactl --preferred=1 ./loader 512 512 30 > /tmp/l.out &
$ cat /tmp/l.out; numastat -p $!
pid 156: allocated 512 MiB, touched 512 MiB

Per-node process memory usage (in MBs) for PID 156 (loader)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Huge                         0.00            0.00            0.00
Heap                         0.00            0.01            0.01
Stack                        0.00            0.01            0.01
Private                    495.99           16.32          512.31
----------------  --------------- --------------- ---------------
Total                      495.99           16.34          512.33
$ numactl --membind=1 ./loader 512 512; echo "rc=$?"
pid 170: allocated 512 MiB, touched 512 MiB
/run.sh: line 13:   128 Killed                  numactl --membind=1 lazy 1700 1700 300 > /tmp/hog.out
rc=0
```

QEMU guest (2 NUMA nodes): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), numactl 2.0.18; a 1.7 GiB `--membind=1` cache held node 1

### Launch

#### Format

fill-blank

#### Stem

Node 1 is nearly full of a cache service, and launching the loader with
`--membind=1` got the cache OOM-killed. Fill in the policy option that still
asks for node 1 but lets the loader spill to node 0.

#### Code

```
$ numactl -H | grep -E "node [01] free"
node 0 free: 1913 MB
node 1 free: 59 MB
$ numactl ____ ./loader 512 512
```

#### Answer

`--preferred=1` (accepted: `-p 1`, `--preferred 1`)

## linux-L4-02-numa-hugepages-q17

```yaml
id: linux-L4-02-numa-hugepages-q17
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Pool first, then the door"
intent: [learn, refresh]
format: parsons
difficulty: 4
tags: [hugetlbfs, nr-hugepages, mount]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

Arrange the lines to reserve 512 huge pages, confirm the reservation, and
only then expose a hugetlbfs mount for the database.

### Lines

```
sysctl -w vm.nr_hugepages=512
grep HugePages_Total /proc/meminfo
mkdir -p /mnt/huge
mount -t hugetlbfs none /mnt/huge
```

### Decoys

- `echo always > /sys/kernel/mm/transparent_hugepage/enabled` — the belief
  that THP and the hugetlb pool are the same mechanism

### Answer

in order

### Why

The pool request can come up short on a fragmented host, so the count is
confirmed before anything depends on it; the mount point must exist before
the mount; files created under a hugetlbfs mount are backed by the pool.

### Handle

Reserve, confirm, then mount the filesystem that uses it.

### Verified-output

```
# sysctl -w vm.nr_hugepages=512
vm.nr_hugepages = 512
# grep HugePages_Total /proc/meminfo
HugePages_Total:     512
# mkdir -p /mnt/huge
# mount -t hugetlbfs none /mnt/huge
# mount | grep hugetlbfs
none on /mnt/huge type hugetlbfs (rw,relatime,pagesize=2M)
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), procps-ng 4.0.4

### Launch

#### Format

order-steps

#### Stem

Order the commands to reserve 512 huge pages, confirm the reservation, and
only then expose a hugetlbfs mount for the database.

#### Steps

- A) `mount -t hugetlbfs none /mnt/huge`
- B) `grep HugePages_Total /proc/meminfo`
- C) `mkdir -p /mnt/huge`
- D) `sysctl -w vm.nr_hugepages=512`

#### Answer

D, B, C, A

## linux-L4-02-numa-hugepages-q18

```yaml
id: linux-L4-02-numa-hugepages-q18
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Pages from nowhere"
intent: [refresh, polish]
format: read-the-output
difficulty: 5
tags: [hugetlb, surplus-pages, overcommit]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

The persistent pool is 0, yet a `MAP_HUGETLB` mapping of 4 pages succeeds.
Where did the pages come from?

### Output

```
# echo 0 > /proc/sys/vm/nr_hugepages; echo 16 > /proc/sys/vm/nr_overcommit_hugepages
$ ./hugetlb 4 4 20 &
mapped 4 huge pages, touched 4
$ grep -E "^HugePages_" /proc/meminfo
HugePages_Total:       4
HugePages_Free:        0
HugePages_Rsvd:        0
HugePages_Surp:        4
```

### Options

- A) The kernel fell back to 4 KiB pages and reports them as huge ones
- B) Transparent huge pages were borrowed from khugepaged for the mapping
- C) Surplus pages built on demand under `nr_overcommit_hugepages`
- D) Stale pages left from an earlier pool, never freed back to the kernel

### Answer

C

### Why

`nr_overcommit_hugepages` lets the pool grow past `nr_hugepages` on demand:
surplus huge pages are assembled from normal memory when a mapping needs
them and freed when it goes away. `HugePages_Surp: 4` counts exactly those —
flexible, but only as reliable as the buddy allocator's supply of
contiguous 2 MiB blocks.

### Why not

- A) There is no small-page fallback for `MAP_HUGETLB`.
- B) THP and hugetlb are separate mechanisms with separate accounting.
- D) Setting the pool to 0 freed its pages; `Surp` counts new ones.

### Handle

Surplus pages are built on demand, freed after.

### Verified-output

```
# echo 0 > /proc/sys/vm/nr_hugepages; echo 16 > /proc/sys/vm/nr_overcommit_hugepages
$ ./hugetlb 4 4 20 &
mapped 4 huge pages, touched 4
$ grep -E "^HugePages_" /proc/meminfo
HugePages_Total:       4
HugePages_Free:        0
HugePages_Rsvd:        0
HugePages_Surp:        4
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Hugepagesize 2048 kB

### Launch

#### Format

debug-snippet

#### Stem

The persistent pool is 0, yet a `MAP_HUGETLB` mapping of 4 pages succeeds.
Where did the pages come from?

#### Code

```
# echo 0 > /proc/sys/vm/nr_hugepages; echo 16 > /proc/sys/vm/nr_overcommit_hugepages
$ ./hugetlb 4 4 20 &
mapped 4 huge pages, touched 4
$ grep -E "^HugePages_" /proc/meminfo
HugePages_Total:       4
HugePages_Free:        0
HugePages_Rsvd:        0
HugePages_Surp:        4
```

#### Options

- A) The kernel fell back to 4 KiB pages and reports them as huge ones
- B) Transparent huge pages were borrowed from khugepaged for the mapping
- C) Surplus pages built on demand under `nr_overcommit_hugepages`
- D) Stale pages left from an earlier pool, never freed back to the kernel

#### Answer

C

#### Why not

- A) There is no small-page fallback for `MAP_HUGETLB`.
- B) THP and hugetlb are separate mechanisms with separate accounting.
- D) Setting the pool to 0 freed its pages; `Surp` counts new ones.

## linux-L4-02-numa-hugepages-q19

```yaml
id: linux-L4-02-numa-hugepages-q19
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "A pool nobody swims in"
intent: [polish]
format: review-diff
difficulty: 4
tags: [hugetlb, capacity, jvm]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR adds huge pages to the search fleet "for TLB performance". Which line
do you block, with which comment?

### Diff

```diff
--- /dev/null
+++ b/sysctl.d/80-hugepages.conf
@@ -0,0 +1,2 @@
+# search nodes: 48 GiB RAM, JVM heap 20g (UseLargePages not set)
+vm.nr_hugepages = 16384
```

### Comments

- A) 16384 x 2 MiB pins 32 GiB in a pool the JVM never maps, leaving just
  16 GiB for its heap, the page cache and all else
- B) nr_hugepages takes a size in MiB rather than a count of pages, so this
  line reserves only 16 GiB, half of what was intended
- C) The pool can only be sized on the kernel command line; a sysctl.d file
  runs too late at boot and the setting is simply ignored
- D) Huge pages swap in whole 2 MiB units, so swap I/O on these nodes gets
  coarser and slower as soon as memory runs short

### Answer

line 5, A

### Why

hugetlb pages leave general use the moment they are reserved and serve only
explicit huge-page mappings. A JVM without large pages enabled never maps
them, so the change silently removes two thirds of each node's RAM from the
heap and page cache — the result is swapping or OOM, not faster TLBs.

### Why not

- B) The value is a page count; 16384 × 2 MiB is 32 GiB.
- C) Runtime sizing works (fragmentation permitting); boot-time is only
  required for reliability, especially for 1 GiB pages.
- D) hugetlb pages are not swapped at all.

### Handle

A hugetlb pool nobody maps is RAM thrown away.

### Launch

#### Format

debug-snippet

#### Stem

A PR adds huge pages to the search fleet "for TLB performance". Which review
comment names the risk you block it on?

#### Code

```diff
--- /dev/null
+++ b/sysctl.d/80-hugepages.conf
@@ -0,0 +1,2 @@
+# search nodes: 48 GiB RAM, JVM heap 20g (UseLargePages not set)
+vm.nr_hugepages = 16384
```

#### Options

- A) nr_hugepages takes a size in MiB, not a page count, so this line reserves only 16 GiB, half the intent
- B) The pool can only be sized on the kernel command line; a sysctl.d file runs too late and is ignored
- C) Huge pages swap in whole 2 MiB units, so swap I/O on these nodes gets coarser once memory runs short
- D) 16384 x 2 MiB pins 32 GiB in a pool the JVM never maps, leaving 16 GiB for heap, page cache and the rest

#### Answer

D

#### Why not

- A) The value is a page count; 16384 × 2 MiB is 32 GiB.
- B) Runtime sizing works (fragmentation permitting); boot-time is only
  required for reliability, especially for 1 GiB pages.
- C) hugetlb pages are not swapped at all.

## linux-L4-02-numa-hugepages-q20

```yaml
id: linux-L4-02-numa-hugepages-q20
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Half the machine, on purpose"
intent: [refresh, polish]
format: review-diff
difficulty: 5
tags: [membind, numactl, systemd]
source: https://man7.org/linux/man-pages/man8/numactl.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

The host has two nodes of 64 GiB; Postgres runs with 80 GB of shared
buffers. Which line do you block, with which comment?

### Diff

```diff
--- a/units/pg.service
+++ b/units/pg.service
@@ -5,3 +5,3 @@
 [Service]
-ExecStart=/usr/lib/postgresql/16/bin/postgres -D /srv/pg
+ExecStart=/usr/bin/numactl --membind=0 /usr/lib/postgresql/16/bin/postgres -D /srv/pg
 LimitNOFILE=65536
```

### Comments

- A) Strict binding caps Postgres at node 0's 64 GiB, so its 80 GB of
  buffers meet a node-policy OOM while node 1 sits idle
- B) numactl has to come after the binary in ExecStart, or systemd hands
  the wrong argv[0] to the postgres process at start
- C) --membind=0 also pins every Postgres thread to node 0's CPUs, which
  halves the number of cores available to queries
- D) LimitNOFILE is unrelated to NUMA and belongs in a separate PR, so this
  change stays small and easy to revert on its own

### Answer

line 6, A

### Why

`--membind` allows memory only from the listed nodes. A working set larger
than node 0 cannot fit, and the shortage is resolved by reclaim and a
policy-constrained OOM kill on node 0 — with 64 GiB free next door. For
bigger-than-a-node workloads, interleave or leave the default policy.

### Why not

- B) `numactl` runs first and execs postgres; argv is passed correctly.
- C) CPU placement is `--cpunodebind`; `--membind` sets memory only.
- D) LimitNOFILE is an unchanged context line.

### Handle

Never strictly bind a workload bigger than the node.

### Launch

#### Format

debug-snippet

#### Stem

The host has two nodes of 64 GiB; Postgres runs with 80 GB of shared
buffers. Which review comment names the risk you block this PR on?

#### Code

```diff
--- a/units/pg.service
+++ b/units/pg.service
@@ -5,3 +5,3 @@
 [Service]
-ExecStart=/usr/lib/postgresql/16/bin/postgres -D /srv/pg
+ExecStart=/usr/bin/numactl --membind=0 /usr/lib/postgresql/16/bin/postgres -D /srv/pg
 LimitNOFILE=65536
```

#### Options

- A) numactl has to come after the binary in ExecStart, or systemd hands the postgres process the wrong argv[0]
- B) Strict binding caps Postgres at node 0's 64 GiB, so 80 GB of buffers meet a node-policy OOM with node 1 idle
- C) --membind=0 also pins every Postgres thread to node 0's CPUs, halving the cores available to queries
- D) LimitNOFILE is unrelated to NUMA and belongs in a separate PR, so this change stays small to revert

#### Answer

B

#### Why not

- A) `numactl` runs first and execs postgres; argv is passed correctly.
- C) CPU placement is `--cpunodebind`; `--membind` sets memory only.
- D) LimitNOFILE is an unchanged context line.

## linux-L4-02-numa-hugepages-q21

```yaml
id: linux-L4-02-numa-hugepages-q21
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Local in name only"
intent: [learn, polish]
format: case-file
difficulty: 4
tags: [numa-miss, preferred, incident-response]
source: https://man7.org/linux/man-pages/man8/numastat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Work the incident step by step; each step builds on the one before.

### Scenario

A latency-sensitive loader runs with `numactl --preferred=1` and its p99
regressed after a cache service moved onto node 1. You capture:

```
Per-node process memory usage (in MBs) for PID 156 (loader)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Private                    495.99           16.32          512.31
```

### Step 1

#### Format

read-the-output

#### Stem

What does the per-node breakdown establish?

#### Options

- A) Nearly all of the loader's memory is on node 0, remote to its node
- B) The loader is interleaved evenly across both nodes, by design
- C) Node 1 holds most of it, so the memory placement is not the issue
- D) The loader is leaking memory on node 0 at a steady, constant rate

#### Why not

- B) Interleave would split roughly evenly; this is 97% on one node.
- C) Reads the columns backwards: 16 MiB on node 1, 496 on node 0.
- D) One snapshot shows placement, not growth.

### Step 2

#### Format

command-recall

#### Stem

Which command shows how much memory is free on each node right now?

### Step 3

#### Format

mcq

#### Stem

Node 1 shows 59 MB free. Which change restores local memory without risking
kills?

#### Options

- A) Switch to `--membind=1` so every page has to come from node 1
- B) Set `vm.zone_reclaim_mode = 1` so node 1 reclaims before spilling
- C) Make room on node 1 — move or shrink the cache — then restart it
- D) Interleave across both nodes so the misses average out over time

#### Why not

- A) Strict binding on a full node OOM-kills a neighbor there.
- B) Reclaiming cache for locality trades memory latency for disk reads.
- D) Interleave makes about half the memory remote by design.

### Answer

1: A
2: `numactl -H` (accepted: `numactl --hardware`)
3: C

### Why

`--preferred` kept the loader alive by spilling to node 0 when the cache
filled node 1 — correct behavior, but most of its memory became remote. The
fix is capacity on the preferred node, after which a restart lets
first-touch place pages locally again.

### Handle

Preferred spills silently; check numastat before blaming code.

### Launch

#### Format

debug-snippet

#### Stem

A latency-sensitive loader runs with `numactl --preferred=1`, and its p99
regressed after a cache service moved onto node 1. What does this per-node
breakdown establish?

#### Code

```
Per-node process memory usage (in MBs) for PID 156 (loader)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Private                    495.99           16.32          512.31
```

#### Options

- A) Nearly all of the loader's memory is on node 0, remote to its node
- B) The loader is interleaved evenly across both nodes, by design
- C) Node 1 holds most of it, so the memory placement is not the issue
- D) The loader is leaking memory on node 0 at a steady, constant rate

#### Answer

A

#### Why not

- B) Interleave would split roughly evenly; this is 97% on one node.
- C) Reads the columns backwards: 16 MiB on node 1, 496 on node 0.
- D) One snapshot shows placement, not growth.

#### Why

`--preferred` kept the loader alive by spilling to node 0 once the cache
filled node 1: correct behavior, but 496 of its 512 MiB is now remote. The
p99 regression is placement, and the fix is room on the preferred node.

## linux-L4-02-numa-hugepages-q22

```yaml
id: linux-L4-02-numa-hugepages-q22
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Home on node one"
intent: [refresh]
format: command-recall
difficulty: 4
variant-of: linux-L4-02-numa-hugepages-q02
tags: [numactl, membind, cpunodebind]
source: https://man7.org/linux/man-pages/man8/numactl.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command runs `redis-server` with both its CPUs and its memory
restricted to node 1?

### Answer

`numactl --cpunodebind=1 --membind=1 redis-server` (accepted:
`numactl -N 1 -m 1 redis-server`)

### Why

CPU placement and memory policy are separate axes: `--cpunodebind` picks
where threads run, `--membind` where pages may come from. Together they keep
the process entirely local to node 1.

### Handle

CPUs and memory are bound separately; bind both.

### Verified-output

```
$ numactl --cpunodebind=1 --membind=1 ./lazy 256 256 40 > /dev/null &
$ numastat -p $!
Per-node process memory usage (in MBs) for PID 120 (lazy)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Huge                         0.00            0.00            0.00
Heap                         0.00            0.01            0.01
Stack                        0.00            0.01            0.01
Private                      0.52          256.03          256.55
----------------  --------------- --------------- ---------------
Total                        0.52          256.05          256.57
```

QEMU guest (2 NUMA nodes): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), numactl 2.0.18

## linux-L4-02-numa-hugepages-q23

```yaml
id: linux-L4-02-numa-hugepages-q23
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Touched pages leave Free"
intent: [refresh, polish]
format: trace-state
difficulty: 4
variant-of: linux-L4-02-numa-hugepages-q14
tags: [hugetlb, hugepages-free, meminfo]
source: https://docs.kernel.org/admin-guide/mm/hugetlbpage.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same pool of 64 and same program. What does the `?` cell hold?

### Code

```
$ ./hugetlb 32 16 30 &     # map 32, touch 16
$ grep -E '^HugePages_' /proc/meminfo
```

### Frames

| step | state | HugePages_Free | HugePages_Rsvd |
| --- | --- | :---: | :---: |
| 1 | pool of 64, unused | 64 | 0 |
| 2 | 32 mapped, 16 touched | ? | 16 |

### Answer

`48`

### Why

Only faulted pages leave `Free`: 64 − 16 = 48. The 16 untouched pages of the
mapping stay counted as free but reserved (`Rsvd` 16), so no other mapping
can claim them.

### Handle

Free counts untouched pages, reserved ones included.

### Verified-output

```
-- mapped 32, touched 16
HugePages_Total:      64
HugePages_Free:       48
HugePages_Rsvd:       16
HugePages_Surp:        0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Hugepagesize 2048 kB

### Launch

#### Format

predict-output

#### Stem

A pool of 64 huge pages sits unused. The program maps 32 of them and writes
one byte into each of the first 16. What does the `HugePages_Free` line read?

#### Code

```
$ ./hugetlb 32 16 30 &     # map 32, touch 16
$ grep -E '^HugePages_' /proc/meminfo
```

#### Options

- A) `HugePages_Free: 64`
- B) `HugePages_Free: 32`
- C) `HugePages_Free: 48`
- D) `HugePages_Free: 16`

#### Answer

C

#### Why not

- A) A fault on any byte maps a whole 2 MiB page from the pool, so 16
  touches take 16 pages out of `Free`.
- B) Mapping 32 reserves them but does not remove them from `Free`; only
  the 16 touched pages leave.
- D) 16 is `Rsvd`, the mapped but untouched pages; `Free` also counts the
  32 pages nobody mapped.

## linux-L4-02-numa-hugepages-q24

```yaml
id: linux-L4-02-numa-hugepages-q24
skill: linux
level: L4
lesson: linux-L4-02-numa-hugepages
title: "Even split, by design"
intent: [learn]
format: read-the-output
difficulty: 4
variant-of: linux-L4-02-numa-hugepages-q04
tags: [numastat, interleave, numa-policy]
source: https://man7.org/linux/man-pages/man8/numactl.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

A service's 256 MiB is split almost exactly in half across the nodes. Which
launch explains this breakdown?

### Output

```
Per-node process memory usage (in MBs) for PID 115 (lazy)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Private                    128.54          128.01          256.55
```

### Options

- A) `--preferred=1`, having spilled half of its pages to node 0
- B) `--interleave=all`, dealing out pages across nodes in turn
- C) `--membind=0,1`, which requires equal use of the listed nodes
- D) The default policy, since the kernel balances the nodes' use

### Answer

B

### Why

Interleave allocates pages round-robin across the listed nodes, so a large
allocation splits almost exactly evenly. Spill from `--preferred` is
lopsided and depends on how full the preferred node is.

### Why not

- A) Preferred spill follows free memory on node 1, not a 50/50 rule.
- C) A multi-node bind allows those nodes; it does not balance them.
- D) The default policy is local first-touch, not balancing.

### Handle

A clean 50/50 split is interleave's fingerprint.

### Verified-output

```
$ numactl --interleave=all ./lazy 256 256 40 > /dev/null &
$ numastat -p $!
Per-node process memory usage (in MBs) for PID 115 (lazy)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Huge                         0.00            0.00            0.00
Heap                         0.01            0.00            0.01
Stack                        0.00            0.00            0.01
Private                    128.54          128.01          256.55
----------------  --------------- --------------- ---------------
Total                      128.55          128.02          256.57
```

QEMU guest (2 NUMA nodes): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), numactl 2.0.18

### Launch

#### Format

debug-snippet

#### Stem

A service's 256 MiB is split almost exactly in half across the nodes. Which
launch explains this breakdown?

#### Code

```
Per-node process memory usage (in MBs) for PID 115 (lazy)
                           Node 0          Node 1           Total
                  --------------- --------------- ---------------
Private                    128.54          128.01          256.55
```

#### Options

- A) `--preferred=1`, having spilled half of its pages to node 0
- B) `--interleave=all`, dealing out pages across nodes in turn
- C) `--membind=0,1`, which requires equal use of the listed nodes
- D) The default policy, since the kernel balances the nodes' use

#### Answer

B

#### Why not

- A) Preferred spill follows free memory on node 1, not a 50/50 rule.
- C) A multi-node bind allows those nodes; it does not balance them.
- D) The default policy is local first-touch, not balancing.
