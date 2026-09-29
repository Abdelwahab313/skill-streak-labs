---
lesson: linux-L2-02-memory-observability
title: "Memory observability: /proc, vmstat, page cache"
skill: linux
track: memory
level: L2
status: verified
version-pin: "Linux kernel 6.x"
question-count: 23
schema: 2
updated: 2026-09-25
---

## linux-L2-02-memory-observability-q01

```yaml
id: linux-L2-02-memory-observability-q01
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Every read takes a detour"
intent: [learn]
format: mcq
difficulty: 2
tags: [page-cache, read-performance]
source: https://docs.kernel.org/admin-guide/mm/concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

What role does the page cache play when a process reads a file with `read()`?

### Options

- A) It holds file metadata only; the file data itself always comes from disk
- B) It buffers writes only; reads bypass it and go straight to the device
- C) Data lands in the cache first; repeat reads of cached pages skip the disk
- D) It is a fixed boot-time region of recent disk blocks, evicted in FIFO order

### Answer

C

### Why

Buffered I/O always goes through the page cache: the first read populates
cache pages from disk and copies them to the process, and later reads of
those pages are served from RAM. This is why re-reading a file is far faster
than the first pass.

### Why not

- A) Metadata is cached too (dentry/inode caches), but file *data* is exactly
  what the page cache holds.
- B) The cache serves both directions — dirty pages buffer writes, clean
  pages serve reads.
- D) The cache is elastic (it grows into free RAM and shrinks under
  pressure), not a fixed FIFO region.

### Handle

Buffered reads fill the cache; the second read skips disk.

## linux-L2-02-memory-observability-q02

```yaml
id: linux-L2-02-memory-observability-q02
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Cache only, hold the dentries"
intent: [refresh]
format: fill-blank
difficulty: 2
tags: [drop-caches, sysctl]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to free the page cache only — leaving the dentry and inode
caches untouched.

### Code

```
# echo ____ > /proc/sys/vm/drop_caches
```

### Answer

`1`

### Why

Per the vm sysctl docs: `1` frees the page cache, `2` frees reclaimable slab
objects (dentries and inodes), `3` frees both. The operation is
non-destructive — only clean, unused cache objects are dropped.

### Handle

One for pages, two for dentries and inodes, three both.

### Verified-output

```
# grep -E '^Cached:' /proc/meminfo; cat /proc/sys/fs/dentry-state
Cached:           556916 kB
4179	3007	45	0	1	0
# echo 1 > /proc/sys/vm/drop_caches
# grep -E '^Cached:' /proc/meminfo; cat /proc/sys/fs/dentry-state
Cached:            32436 kB
4181	3009	45	0	1	0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland

## linux-L2-02-memory-observability-q03

```yaml
id: linux-L2-02-memory-observability-q03
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Sync first, for a reason"
intent: [learn, refresh]
format: mcq
difficulty: 3
trap: true
tags: [drop-caches, dirty-pages, sync]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does the kernel documentation recommend running `sync` before writing to
`/proc/sys/vm/drop_caches`?

### Options

- A) Dirty pages are skipped by the drop; syncing first lets it free more
- B) Dropping without a sync discards unwritten data and corrupts files
- C) `sync` pauses every writer, so no new cache appears during the drop
- D) The file only accepts writes for a short window after a sync ends

### Answer

A

### Why

`drop_caches` only releases *clean* objects; dirty pages and dirty slab
objects are skipped. `sync` writes dirty data back first, minimizing what
remains pinned. The operation never discards unwritten data — it just frees
less without the sync.

### Why not

- B) The dangerous-sounding misconception; the docs call the operation
  non-destructive precisely because dirty data is never dropped.
- C) `sync` flushes and returns; it does not stop writers.
- D) No such interlock exists — the write is always permitted for root.

### Handle

drop_caches drops clean pages; sync makes more of them clean.

## linux-L2-02-memory-observability-q04

```yaml
id: linux-L2-02-memory-observability-q04
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Plenty free, still swapping"
intent: [learn, refresh]
format: read-the-output
difficulty: 3
trap: true
tags: [vmstat, swap-activity, si-so]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

An on-call page says a service host feels slow. Given this `vmstat 1 4`,
what is the machine doing right now?

### Output

```
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0 323164 3662676    148  31572  495 1354   495  1354  648    0  1 13 86  0  0  0
 1  0 332184 3665700    148  31588 9280 8912  9280  8912 1306  341  1 21 78  0  0  0
 1  0 340424 3669224    148  31604 10608 10008 10608 10008 1239  322  1 19 80  0  0  0
 1  0 344800 3664440    148  31620 10028 9644 10028  9644 1218  404  0 18 79  2  0  0
```

### Options

- A) Nothing alarming: 3.6 GB of `free` rules out any memory pressure here
- B) Moving pages to and from swap every second, about 10 MB/s each way
- C) Heavy file I/O only: `bi`/`bo` are the busy columns, and swap is idle
- D) Recovering from past pressure: `swpd` is high but its pages stay put

### Answer

B

### Why

`si` and `so` are *rates* (KiB/s swapped in from and out to disk); sustained
values near 10,000 in both directions mean live swap traffic. With host RAM
free, the pressure comes from a limit elsewhere — here the service's cgroup
`memory.max` — which is why `free` alone clears nothing.

### Why not

- A) Host-wide `free` ignores per-cgroup limits; a capped service swaps with
  gigabytes idle next to it.
- C) `bi`/`bo` equal `si`/`so` here because the swap I/O is the block I/O.
- D) Only true when `si`/`so` sit at 0; the first line is the since-boot
  average, the rest are live.

### Handle

si and so are rates; swpd is only a balance.

### Verified-output

```
$ vmstat 1 4
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0 323164 3662676    148  31572  495 1354   495  1354  648    0  1 13 86  0  0  0
 1  0 332184 3665700    148  31588 9280 8912  9280  8912 1306  341  1 21 78  0  0  0
 1  0 340424 3669224    148  31604 10608 10008 10608 10008 1239  322  1 19 80  0  0  0
 1  0 344800 3664440    148  31620 10028 9644 10028  9644 1218  404  0 18 79  2  0  0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), 400 MiB churn in a 200M `memory.max` cgroup, 1 GiB swap file; procps-ng 4.0.4

### Launch

#### Format

debug-snippet

#### Stem

An on-call page says a service host feels slow. Given this `vmstat 1 4`,
what is the machine doing right now?

#### Code

```
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0 323164 3662676    148  31572  495 1354   495  1354  648    0  1 13 86  0  0  0
 1  0 332184 3665700    148  31588 9280 8912  9280  8912 1306  341  1 21 78  0  0  0
 1  0 340424 3669224    148  31604 10608 10008 10608 10008 1239  322  1 19 80  0  0  0
 1  0 344800 3664440    148  31620 10028 9644 10028  9644 1218  404  0 18 79  2  0  0
```

#### Options

- A) Nothing alarming: 3.6 GB of `free` rules out any memory pressure here
- B) Moving pages to and from swap every second, about 10 MB/s each way
- C) Heavy file I/O only: `bi`/`bo` are the busy columns, and swap is idle
- D) Recovering from past pressure: `swpd` is high but its pages stay put

#### Answer

B

#### Why not

- A) Host-wide `free` ignores per-cgroup limits; a capped service swaps with
  gigabytes idle next to it.
- C) `bi`/`bo` equal `si`/`so` here because the swap I/O is the block I/O.
- D) Only true when `si`/`so` sit at 0; the first line is the since-boot
  average, the rest are live.

## linux-L2-02-memory-observability-q05

```yaml
id: linux-L2-02-memory-observability-q05
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Cache that refuses to drop"
intent: [learn, polish]
format: trace-state
difficulty: 3
trap: true
tags: [proc-meminfo, tmpfs, shmem]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

`/tmp` is a tmpfs mount. Trace `Cached` through these steps: what does the
`?` cell hold?

### Code

```
# grep -E '^(Cached|Shmem):' /proc/meminfo
# dd if=/dev/zero of=/tmp/blob bs=1M count=512 status=none
# grep -E '^(Cached|Shmem):' /proc/meminfo
# sync; echo 3 > /proc/sys/vm/drop_caches
# grep -E '^(Cached|Shmem):' /proc/meminfo
```

### Frames

| step | action | Cached (kB) | Shmem (kB) |
| --- | --- | :---: | :---: |
| 1 | baseline | 21128 | 21128 |
| 2 | 512 MiB written to `/tmp/blob` | 545404 | 545404 |
| 3 | `sync; echo 3 > drop_caches` | ? | 545416 |

### Answer

`545416` (accepted: any value around 545400 — unchanged by the drop)

### Why

Per the proc docs, `Cached` includes tmpfs and shmem pages. That data is the
only copy of the file, so it cannot be dropped like clean page cache — only
deleting the file (or swapping it out) releases it. `Shmem` in meminfo, and
`free`'s `shared` column, reveal how much of `Cached` is this kind.

### Handle

tmpfs lives in Cached but drops only on delete.

### Deeper

What brings `Cached` back to ~21 MB? — `rm /tmp/blob`: the pages are freed
the moment the last reference to the file goes.

### Verified-output

```
Cached:            21128 kB
Shmem:             21128 kB
after 512M to tmpfs
Cached:           545404 kB
Shmem:            545404 kB
after drop 3
Cached:           545416 kB
Shmem:            545416 kB
after rm
Cached:            21128 kB
Shmem:             21128 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland

### Launch

#### Format

predict-output

#### Stem

`/tmp` is a tmpfs mount, and the comments show what each `grep` printed.
What does the last `grep` report for `Cached`?

#### Code

```
# grep -E '^(Cached|Shmem):' /proc/meminfo    # Cached 21128, Shmem 21128
# dd if=/dev/zero of=/tmp/blob bs=1M count=512 status=none
# grep -E '^(Cached|Shmem):' /proc/meminfo    # Cached 545404, Shmem 545404
# sync; echo 3 > /proc/sys/vm/drop_caches
# grep -E '^(Cached|Shmem):' /proc/meminfo    # Cached ?, Shmem 545416
```

#### Options

- A) `Cached: 545416 kB`
- B) `Cached: 21128 kB`
- C) `Cached: 524288 kB`
- D) `Cached: 0 kB`

#### Answer

A

#### Why not

- B) Treats the tmpfs file as clean page cache; its pages are the file's
  only copy, so the drop cannot free them.
- C) Assumes the 21128 kB baseline was droppable file cache; it equals
  Shmem, so it is shmem too and stays.
- D) `echo 3` frees clean cache and slab only; every kB of `Cached` here
  is Shmem, which no drop releases.

## linux-L2-02-memory-observability-q06

```yaml
id: linux-L2-02-memory-observability-q06
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Which mapping holds the memory"
intent: [refresh]
format: command-recall
difficulty: 2
tags: [pmap, process-memory, cli]
source: https://gitlab.com/procps-ng/procps/-/blob/v4.0.4/src/pmap.c
last-verified: 2026-09-26
status: verified
```

### Stem

Which command prints the memory map of PID 4471 in extended format — one line
per mapping with its RSS and dirty pages?

### Answer

`pmap -x 4471` (accepted: `pmap --extended 4471`)

### Why

`pmap -x` shows each mapping's address, size, RSS and dirty KiB, which is how
you find *which* mapping (heap, a specific library, an mmap'd file) accounts
for a process's resident memory.

### Handle

pmap -x breaks RSS down mapping by mapping.

### Verified-output

```
$ pmap -x 116 | tail -3
0000ffffda2e5000     132       8       8 rw---   [ stack ]
---------------- ------- ------- ------- 
total kB         2098004  262728  262724
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), procps-ng 4.0.4

## linux-L2-02-memory-observability-q07

```yaml
id: linux-L2-02-memory-observability-q07
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Splitting the glibc bill"
intent: [learn, refresh]
format: mcq
difficulty: 3
tags: [pss, smaps, shared-memory]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

`smem` and `/proc/<pid>/smaps` report a PSS value per process. What makes PSS
a fairer per-process memory number than RSS?

### Options

- A) PSS leaves out shared pages, counting only memory private to the process
- B) PSS adds the process's swapped-out pages, giving a RAM-plus-swap total
- C) PSS is sampled by hardware counters rather than read from page tables
- D) PSS splits each shared page across its sharers, so the sums add up

### Answer

D

### Why

The proc docs define `Pss` as the process's proportional share of each
mapping: a page shared by 10 processes contributes 1/10 of its size to each.
Unlike RSS sums (which double-count) or private-only views (which
under-count), PSS totals reconcile with actual RAM use.

### Why not

- A) That is `Private_*` in smaps (USS in smem terms) — it under-attributes
  shared costs rather than splitting them.
- B) Swap is reported separately (`Swap:`/`SwapPss` fields), not the reason
  PSS exists.
- C) All of these numbers come from kernel accounting of page tables.

### Handle

PSS divides shared pages among sharers; totals then reconcile.

## linux-L2-02-memory-observability-q08

```yaml
id: linux-L2-02-memory-observability-q08
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Same file, second helping"
intent: [learn]
format: predict-run
difficulty: 2
tags: [page-cache, dd, read-caching]
source: https://docs.kernel.org/admin-guide/mm/concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

`big` is 2.5 GiB, the caches were just dropped, and the host has 3.6 GiB
available. What does the second, identical `dd` report?

### Code

```
$ dd if=/mnt/big of=/dev/null bs=1M
2560+0 records in
2560+0 records out
2684354560 bytes (2.7 GB, 2.5 GiB) copied, 33.6047 s, 79.9 MB/s
$ dd if=/mnt/big of=/dev/null bs=1M
```

### Options

- A) About the same, near 80 MB/s, because every read goes to the disk
- B) Somewhat faster, near 160 MB/s, as disk read-ahead has warmed up
- C) Slightly slower, since each read checks the cache before the disk
- D) Several times faster, since the pages now come from the page cache

### Answer

D

### Why

The first pass left all 2.5 GiB in the page cache (there was room), so the
second pass never touches the disk and copies from RAM — 660 MB/s in this
emulated guest, versus 79.9 MB/s cold.

### Why not

- A) True only under cache pressure or with `iflag=direct`.
- B) Read-ahead helps the *first* sequential pass; it cannot explain an
  8x jump.
- C) Cache lookup is part of every buffered read and costs nanoseconds.

### Handle

Second read is a memory copy, not disk I/O.

### Verified-output

```
$ dd if=/mnt/big of=/dev/null bs=1M
2560+0 records in
2560+0 records out
2684354560 bytes (2.7 GB, 2.5 GiB) copied, 33.6047 s, 79.9 MB/s
$ dd if=/mnt/big of=/dev/null bs=1M
2560+0 records in
2560+0 records out
2684354560 bytes (2.7 GB, 2.5 GiB) copied, 4.0674 s, 660 MB/s
```

QEMU guest (TCG, virtio-blk): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), GNU coreutils 9.4

### Launch

#### Format

predict-output

#### Stem

`big` is 2.5 GiB, the caches were just dropped, and the host has 3.6 GiB
available. What does the second, identical `dd` report?

#### Code

```
$ dd if=/mnt/big of=/dev/null bs=1M
2560+0 records in
2560+0 records out
2684354560 bytes (2.7 GB, 2.5 GiB) copied, 33.6047 s, 79.9 MB/s
$ dd if=/mnt/big of=/dev/null bs=1M
```

#### Options

- A) About the same, near 80 MB/s, because every read goes to the disk
- B) Somewhat faster, near 160 MB/s, as disk read-ahead has warmed up
- C) Slightly slower, since each read checks the cache before the disk
- D) Several times faster, since the pages now come from the page cache

#### Answer

D

#### Why not

- A) True only under cache pressure or with `iflag=direct`.
- B) Read-ahead helps the *first* sequential pass; it cannot explain an
  8x jump.
- C) Cache lookup is part of every buffered read and costs nanoseconds.

## linux-L2-02-memory-observability-q09

```yaml
id: linux-L2-02-memory-observability-q09
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "The 03:00 cache purge"
intent: [refresh, polish]
format: what-breaks
difficulty: 3
tags: [drop-caches, cron, latency]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

An ops team adds a nightly cron on a database host: `sync; echo 3 >
/proc/sys/vm/drop_caches`, "to keep memory free". What breaks?

### Scenario

The database's hot working set (indexes, frequently read tables) lives in
the page cache. The cron runs at 03:00; batch reporting queries start at
03:30.

### Options

- A) Its shared-memory buffers are dropped too, forcing crash recovery nightly
- B) Repeated drops fragment kernel memory until only a reboot restores speed
- C) Nothing: the cache refills lazily, so query latency stays unchanged
- D) The 03:30 queries hit a cold cache and go to disk, for no real gain

### Answer

D

### Why

The kernel docs note dropping caches costs performance because the dropped
data must be re-read from disk. Since clean cache is already reclaimed
automatically under pressure, the cron trades real read latency for a bigger
number in the `free` column — cost without benefit.

### Why not

- A) Process anonymous/shared memory is not clean cache; `drop_caches`
  cannot drop it.
- B) Dropping caches *frees* pages; the docs mention temporary extra I/O, not
  progressive fragmentation requiring reboots.
- C) "Latency unchanged" ignores that the working set was being served from
  RAM — the whole point of the cache.

### Handle

Dropping cache buys a bigger free number with disk reads.

## linux-L2-02-memory-observability-q10

```yaml
id: linux-L2-02-memory-observability-q10
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Written, not yet on disk"
intent: [refresh]
format: fill-blank
difficulty: 2
tags: [proc-meminfo, dirty-pages]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to show how much file-backed memory is currently waiting to be
written back to disk.

### Code

```
$ grep ____ /proc/meminfo
```

### Answer

`Dirty` (accepted: `Dirty:`, `^Dirty`)

### Why

`Dirty` in `/proc/meminfo` is memory that has been modified in the page cache
but not yet written to its backing store; `Writeback` is the slice actively
being written at this instant.

### Handle

Dirty waits for writeback; Writeback is in flight.

### Verified-output

```
# dd if=/dev/zero of=/mnt/f bs=1M count=256
256+0 records in
256+0 records out
268435456 bytes (268 MB, 256 MiB) copied, 5.44513 s, 49.3 MB/s
# grep -E '^(Dirty|Writeback):' /proc/meminfo
Dirty:            229152 kB
Writeback:         29776 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 on virtio-blk throttled to 20 MB/s

## linux-L2-02-memory-observability-q11

```yaml
id: linux-L2-02-memory-observability-q11
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "The b column's confession"
intent: [refresh, polish]
format: mcq
difficulty: 3
tags: [vmstat, uninterruptible-sleep]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

In `vmstat`, what does a persistently high `b` column indicate?

### Options

- A) Processes queued for CPU time, runnable but waiting for a core
- B) Kernel threads parked idle, waiting for work to be handed to them
- C) Processes blocked in the kernel, waiting for I/O to complete
- D) Processes stopped by SIGSTOP or held by a debugger through ptrace

### Answer

C

### Why

vmstat(8) defines `b` as processes blocked waiting for I/O to complete; it
reads `procs_blocked` from `/proc/stat`, which the kernel fills with the
count of tasks sleeping in I/O wait. A high `b` with high `wa` CPU is the
classic I/O-bound signature; on a memory-starved box it often accompanies
swap thrashing.

### Why not

- A) Runnable-and-waiting tasks are the `r` column.
- B) Idle kernel threads are not counted as blocked tasks.
- D) Stopped/traced tasks are not in I/O wait and are not what `b`
  reports.

### Handle

b counts tasks blocked waiting for I/O.

## linux-L2-02-memory-observability-q12

```yaml
id: linux-L2-02-memory-observability-q12
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Ten seconds of truth"
intent: [refresh]
format: command-recall
difficulty: 2
tags: [vmstat, monitoring, cli]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command prints virtual-memory statistics (swap activity, free memory,
I/O, CPU) once per second, for 10 samples?

### Answer

`vmstat 1 10`

### Why

`vmstat <delay> <count>` samples at `delay`-second intervals `count` times.
The first line reports averages since boot, so live analysis starts from
the second line.

### Handle

First vmstat line is since boot; read from line two.

### Verified-output

```
$ vmstat 1 10
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0      0 2573512    192  24572    0    0 25569 10662 1005    0  0 22 77  1  0  0
 2  0      0 2501640    192  24572    0    0     0     0  638   21  1 16 83  0  0  0
 1  0      0 2429368    192  24572    0    0     0     0  898   18  1 22 77  0  0  0
 1  0      0 2340916    192  24572    0    0     0     0  747   34  1 18 81  0  0  0
 1  0      0 2252284    192  24572    0    0     0     0  654   22  1 16 83  0  0  0
 1  0      0 2172048    192  24572    0    0     0     0  590   19  1 15 84  0  0  0
 1  0      0 2091908    192  24572    0    0     0     0  656   25  2 16 83  0  0  0
 1  0      0 2011892    192  24572    0    0     0     0  897   33  1 21 78  0  0  0
 1  0      0 1949188    192  24572    0    0     0     0  661   25  2 16 83  0  0  0
 1  0      0 1919016    192  24572    0    0     0     0  720   22  1 19 81  0  0  0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), procps-ng 4.0.4

## linux-L2-02-memory-observability-q13

```yaml
id: linux-L2-02-memory-observability-q13
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Paging on an old balance"
intent: [polish]
format: tap-line
difficulty: 3
trap: true
tags: [vmstat, swap-activity, alerting]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

This check pages on-call although swap traffic stopped minutes ago. Tap the
line that causes it.

### Code

```
#!/bin/bash
# page when the host is actively swapping
line=$(vmstat 1 2 | tail -1)
swapping=$(echo "$line" | awk "{print \$3}")
if [ "$swapping" -gt 0 ]; then
  echo "PAGE: host swapping (${swapping})"
fi
```

### Bug

reads standing swap occupancy instead of swap rates

### Answer

4

### Why

Field 3 of a vmstat line is `swpd` — KiB currently sitting in swap, which can
stay nonzero for days after pressure ends. Activity is fields 7 and 8
(`si`, `so`); alert on those.

### Why not

- Line 3: `vmstat 1 2 | tail -1` correctly skips the since-boot line and
  keeps a live sample.
- Line 5: `-gt 0` is a strict threshold, but on the right field it would be
  a reasonable one.

### Handle

Alert on si and so; swpd lingers long after pressure.

### Verified-output

```
$ vmstat 1 4
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 0  0 103780 3751200    152  33136    0  705     0   706  897    0  1 19 80  0  0  0
 0  0 103780 3751452    152  33140    0    0     0     0   11   11  0  0 100  0  0  0
 0  0 103780 3751704    152  33140    0    0     0     0   36   31  0  0 100  0  0  0
 0  0 103780 3751704    152  33140    0    0     0     0   28   18  0  0 100  0  0  0
$ bash swapcheck.sh
PAGE: host swapping (103780)
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), procps-ng 4.0.4, bash 5.2

### Launch

#### Format

debug-snippet

#### Stem

This check pages on-call although swap traffic stopped minutes ago.
What causes it?

#### Code

```
#!/bin/bash
# page when the host is actively swapping
line=$(vmstat 1 2 | tail -1)
swapping=$(echo "$line" | awk "{print \$3}")
if [ "$swapping" -gt 0 ]; then
  echo "PAGE: host swapping (${swapping})"
fi
```

#### Options

- A) Line 3: `tail -1` keeps vmstat's since-boot average, which still
  carries old swap traffic
- B) Line 4: field 3 is `swpd`, the swap balance, which stays high long
  after swapping ends
- C) Line 5: `-gt 0` pages on any nonzero value; a higher threshold
  would silence the stale page
- D) Line 4: the shell expands `$3` inside the double quotes, so awk
  prints the whole line

#### Answer

B

#### Why not

- A) With `vmstat 1 2` the since-boot report is the first line; `tail -1`
  keeps the live second sample.
- C) A threshold on `swpd` still measures a balance (103780 KiB in the
  verified run), not traffic; the wrong field stays wrong.
- D) The backslash keeps `$3` literal for awk; the verified page prints
  one number, `103780`.

## linux-L2-02-memory-observability-q14

```yaml
id: linux-L2-02-memory-observability-q14
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Cold read, then warm"
intent: [learn, polish]
format: parsons
difficulty: 2
tags: [page-cache, drop-caches, benchmarking]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Arrange the lines to measure one cold (from disk) and one warm (from cache)
read of `/mnt/big`.

### Lines

```
sync
echo 3 > /proc/sys/vm/drop_caches
dd if=/mnt/big of=/dev/null bs=1M
dd if=/mnt/big of=/dev/null bs=1M
```

### Decoys

- `echo 0 > /proc/sys/vm/drop_caches` — the belief that 0 resets or
  re-enables caching; the kernel rejects it with `Invalid argument`
- `dd if=/mnt/big of=/dev/null bs=1M iflag=direct` — the belief that direct
  I/O measures a cached read; it bypasses the page cache entirely

### Answer

in order

### Why

`sync` first turns dirty pages clean so the drop can release them; the drop
evicts the file so the first `dd` must read the disk; that read populates the
cache, so the identical second `dd` measures RAM.

### Handle

Sync, drop, read cold, read warm.

### Verified-output

```
# sync; echo 3 > /proc/sys/vm/drop_caches
# dd if=/mnt/big of=/dev/null bs=1M
2560+0 records in
2560+0 records out
2684354560 bytes (2.7 GB, 2.5 GiB) copied, 33.6047 s, 79.9 MB/s
# dd if=/mnt/big of=/dev/null bs=1M
2560+0 records in
2560+0 records out
2684354560 bytes (2.7 GB, 2.5 GiB) copied, 4.0674 s, 660 MB/s
```

QEMU guest (TCG, virtio-blk): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), GNU coreutils 9.4

### Launch

#### Format

order-steps

#### Stem

Order the commands to measure one cold (from disk) and one warm (from
cache) read of `/mnt/big`.

#### Steps

- A) `dd if=/mnt/big of=/dev/null bs=1M`, the run that measures the cache
- B) `echo 3 > /proc/sys/vm/drop_caches`
- C) `dd if=/mnt/big of=/dev/null bs=1M`, the run that measures the disk
- D) `sync`

#### Answer

D, B, C, A

## linux-L2-02-memory-observability-q15

```yaml
id: linux-L2-02-memory-observability-q15
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "The average since breakfast"
intent: [polish]
format: min-edit
difficulty: 3
tags: [vmstat, monitoring, since-boot]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

A monitoring probe reports swap-out traffic although nothing has swapped for
minutes. Fix the command with one edit.

### Code

```
$ vmstat 1 1 | tail -1
 0  0 104036 3769024    180  36076    0  984  5003  6005 1107    0  2 24 74  0  0  0
```

### Expected

```
$ vmstat 1 2 | tail -1
 1  0 104036 3769024    180  36092    0    0     0     0   21   17  0  0 100  0  0  0
```

### Answer

Take two samples and keep the live one: `vmstat 1 2 | tail -1` (accepted:
`vmstat -y 1 1 | tail -1`, since `-y`/`--no-first` omits the since-boot
report)

### Why

vmstat's first report is averaged over the whole time since boot, and with a
count of 1 it is the only report. Asking for two samples and keeping the
last one returns what happened during the most recent second.

### Handle

vmstat's first line averages since boot; sample twice.

### Verified-output

```
$ vmstat 1 1 | tail -1
 0  0 104036 3769024    180  36076    0  984  5003  6005 1107    0  2 24 74  0  0  0
$ vmstat 1 2 | tail -1
 1  0 104036 3769024    180  36092    0    0     0     0   21   17  0  0 100  0  0  0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), procps-ng 4.0.4

### Launch

#### Format

fill-blank

#### Stem

A monitoring probe reports swap-out traffic although nothing has swapped
for minutes. Fill the blank so the probe reports only the latest second.

#### Code

```
$ vmstat 1 1 | tail -1
 0  0 104036 3769024    180  36076    0  984  5003  6005 1107    0  2 24 74  0  0  0
$ vmstat 1 ____ | tail -1
```

#### Answer

`2` (accepted: any count of 2 or more, e.g. `3`)

## linux-L2-02-memory-observability-q16

```yaml
id: linux-L2-02-memory-observability-q16
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Zero does not undo"
intent: [learn, polish]
format: make-it-break
difficulty: 2
tags: [drop-caches, sysctl, error-handling]
source: https://github.com/torvalds/linux/blob/v6.8/kernel/sysctl.c
last-verified: 2026-09-26
status: verified
```

### Stem

A runbook helper passes its argument straight to `drop_caches`. Find an
argument the kernel rejects.

### Code

```
drop() {
  echo "$1" > /proc/sys/vm/drop_caches
}
```

### Goal

Make the write fail with `Invalid argument`.

### Answer

Any integer below 1 or above 4. Examples: `0`, `5`, `-1`.

### Why

The accepted values are 1 (page cache), 2 (slab), 3 (both) and 4 (bit 2,
which silences the kernel's `drop_caches:` log line); the handler rejects
anything outside 1–4. There is no "undo" value — a drop is a one-off action,
not a mode.

### Handle

drop_caches takes 1 to 4; it is an action, not a setting.

### Verified-output

```
# for v in 0 1 2 3 4 5; do echo "$v" > /proc/sys/vm/drop_caches && echo "$v ok" ; done
/run.sh: line 52: echo: write error: Invalid argument
1 ok
2 ok
3 ok
4 ok
/run.sh: line 52: echo: write error: Invalid argument
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), bash 5.2

### Launch

#### Format

mcq

#### Stem

A runbook helper runs `echo "$1" > /proc/sys/vm/drop_caches`. A
teammate calls it with `0` to turn caching back on; what happens?

#### Options

- A) The write fails with `Invalid argument`; the file takes only 1 to 4
- B) Caching resumes for the pages that an earlier `echo 3` threw away
- C) The write succeeds as a no-op, since 0 selects no cache to drop
- D) Page caching stays off until a later write of 1, 2 or 3 re-arms it

#### Answer

A

#### Why not

- B) A drop is a one-off action, not a mode; there is nothing to resume,
  and dropped pages come back on their next read.
- C) Reads the value as a bitmask where 0 means "nothing"; the handler
  rejects anything outside 1-4, as the verified run shows.
- D) Writing 3 never switches caching off; it frees what is clean at that
  moment, and the cache refills as files are read.

## linux-L2-02-memory-observability-q17

```yaml
id: linux-L2-02-memory-observability-q17
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Write-only, even for root"
intent: [refresh, polish]
format: predict-run
difficulty: 3
trap: true
tags: [drop-caches, proc-permissions]
source: https://github.com/torvalds/linux/blob/v6.8/kernel/sysctl.c
last-verified: 2026-09-26
status: verified
```

### Stem

As root, you drop caches and then check the setting. Type exactly what the
second line prints.

### Code

```
echo 3 > /proc/sys/vm/drop_caches
cat /proc/sys/vm/drop_caches
```

### Answer

`cat: /proc/sys/vm/drop_caches: Permission denied`

### Why

`drop_caches` is created with mode 0200 (`--w-------`): it is a trigger, not
a stored setting, so there is nothing to read back. sysctl files enforce
their mode bits even for root, so the read fails.

### Handle

drop_caches is a trigger; there is no value to read.

### Verified-output

```
# echo 3 > /proc/sys/vm/drop_caches; cat /proc/sys/vm/drop_caches; echo "rc=$?"; ls -l /proc/sys/vm/drop_caches
cat: /proc/sys/vm/drop_caches: Permission denied
rc=1
--w------- 1 0 0 0 Jan  1 00:03 /proc/sys/vm/drop_caches
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), GNU coreutils 9.4

### Launch

#### Format

predict-output

#### Stem

As root, you drop caches and then read the file back. What does the
second line print?

#### Code

```
echo 3 > /proc/sys/vm/drop_caches
cat /proc/sys/vm/drop_caches
```

#### Options

- A) `3`, the value the drop just wrote
- B) `0`, the value after a finished drop
- C) cat's `Permission denied` error
- D) cat's `Invalid argument` error

#### Answer

C

#### Why not

- A) Most sysctl files read back their value, but drop_caches is mode
  0200: a trigger with no stored value to show.
- B) There is no value to reset; the `--w-------` mode refuses the read
  before any number could print.
- D) `Invalid argument` is the answer to an out-of-range write; this read
  is refused earlier, by the write-only mode.

## linux-L2-02-memory-observability-q18

```yaml
id: linux-L2-02-memory-observability-q18
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Just an estimate, they said"
intent: [refresh, polish]
format: review-diff
difficulty: 3
tags: [memavailable, memfree, alerting]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

The PR title reads "use MemFree, MemAvailable is only an estimate". Which
line do you block, with which comment?

### Diff

```diff
--- a/checks/mem-low.sh
+++ b/checks/mem-low.sh
@@ -1,5 +1,5 @@
 #!/bin/bash
 # page when the host is short of memory
-avail_kib=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
+avail_kib=$(awk '/^MemFree:/ {print $2}' /proc/meminfo)
 total_kib=$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)
 [ $((avail_kib * 100 / total_kib)) -lt 10 ] && page "memory below 10%"
```

### Comments

- A) Integer division floors the percentage, so 10.9% reads as 10 and
  the page fires a little later than the threshold implies
- B) MemFree leaves out reclaimable cache, so every host with a warm
  page cache pages on-call while it has plenty of memory
- C) Reading /proc/meminfo twice is racy: total and free come from two
  different snapshots, so the ratio can be briefly inconsistent
- D) Percent thresholds are the wrong model; the check ought to watch
  /proc/pressure/memory and alert on stall time instead

### Answer

line 7, B

### Why

`MemAvailable` is the kernel's own estimate of what new work can get without
swapping, reclaimable cache included; `MemFree` counts idle pages only and
sits low on any healthy host that reads files. The change converts a working
alert into a pager that fires on normal caching.

### Why not

- A) True of shell arithmetic, but a rounding nit, not a reason to block.
- C) `MemTotal` does not change between the reads; no real race here.
- D) A fair design idea for a follow-up, but it does not name what this
  change breaks.

### Handle

Alert on MemAvailable; MemFree is low by design.

### Launch

#### Format

debug-snippet

#### Stem

The PR title reads "use MemFree, MemAvailable is only an estimate".
Which review comment names the reason to block it?

#### Code

```diff
--- a/checks/mem-low.sh
+++ b/checks/mem-low.sh
@@ -1,5 +1,5 @@
 #!/bin/bash
 # page when the host is short of memory
-avail_kib=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
+avail_kib=$(awk '/^MemFree:/ {print $2}' /proc/meminfo)
 total_kib=$(awk '/^MemTotal:/ {print $2}' /proc/meminfo)
 [ $((avail_kib * 100 / total_kib)) -lt 10 ] && page "memory below 10%"
```

#### Options

- A) Integer division floors the percentage, so 10.9% reads as 10 and
  the page fires a little later than the threshold implies
- B) MemFree leaves out reclaimable cache, so every host with a warm
  page cache pages on-call while it has plenty of memory
- C) Reading /proc/meminfo twice is racy: total and free come from two
  different snapshots, so the ratio can be briefly inconsistent
- D) Percent thresholds are the wrong model; the check ought to watch
  /proc/pressure/memory and alert on stall time instead

#### Answer

B

#### Why not

- A) True of shell arithmetic, but a rounding nit, not a reason to block.
- C) `MemTotal` does not change between the reads; no real race here.
- D) A fair design idea for a follow-up, but it does not name what this
  change breaks.

## linux-L2-02-memory-observability-q19

```yaml
id: linux-L2-02-memory-observability-q19
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Slow host, plenty free"
intent: [learn, polish]
format: case-file
difficulty: 3
tags: [vmstat, swap-activity, incident-response]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

Work the page step by step; each step builds on the evidence before it.

### Scenario

A page reports a slow service host. Its service runs in a cgroup with
`memory.max` = 200M. You grab:

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         432        3580          26          31        3479
Swap:           1023         350         673
$ vmstat 1 2 | tail -1
 1  0 351748 3667744    148  31636 10324 9476 10324  9476 1317  395  1 21 79  0  0  0
```

### Step 1

#### Format

read-the-output

#### Stem

What does the vmstat sample establish?

#### Options

- A) The host is idle; 3.6 GB free leaves nothing for swap to do
- B) Pages are moving in and out of swap at about 10 MB/s right now
- C) 350 MB was swapped at some point, but nothing is moving at present
- D) The disk is saturated by file reads, unrelated to memory at all

#### Why not

- A) Host-wide `free` says nothing about a cgroup's own limit.
- C) That reading fits `swpd` alone; `si`/`so` are live rates here.
- D) `bi`/`bo` mirror `si`/`so` — this block I/O is the swap traffic.

### Step 2

#### Format

command-recall

#### Stem

You have the service's PID, 2210. Which command breaks its resident memory
down mapping by mapping?

### Step 3

#### Format

mcq

#### Stem

The heap mapping accounts for nearly all of it and has grown steadily for a
week. Which move addresses the cause?

#### Options

- A) Run `sync; echo 3 > drop_caches` so the host has more free memory
- B) Raise `vm.swappiness` so the kernel prefers swapping the service out
- C) Treat it as a leak or undersized limit: fix the heap or resize the cap
- D) Add another 4 GiB swap file so the cgroup has more room to spill

#### Why not

- A) Cache is 31 MB here; dropping it frees nothing the cgroup can use.
- B) Changes what gets swapped, not the fact that the heap outgrew the cap.
- D) More swap prolongs the thrash; it does not stop the growth.

### Answer

1: B
2: `pmap -x 2210` (accepted: `pmap --extended 2210`)
3: C

### Why

Live `si`/`so` near 10 MB/s with gigabytes free on the host point at a limit
narrower than the host: the service's cgroup. `pmap -x` attributes its
resident memory to mappings, and a steadily growing heap is a leak or a limit
set below the real working set — fix the heap or the cap, not the cache.

### Handle

Free host, swapping service: look at the cgroup limit.

### Verified-output

```
$ vmstat 1 2 | tail -1
 1  0 351748 3667744    148  31636 10324 9476 10324  9476 1317  395  1 21 79  0  0  0
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         432        3580          26          31        3479
Swap:           1023         350         673
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), 400 MiB churn in a 200M `memory.max` cgroup; procps-ng 4.0.4

### Launch

#### Format

debug-snippet

#### Stem

A slow host's service runs in a cgroup with `memory.max` = 200M, and
`pmap -x` shows its heap holding nearly all of it, growing for a week.
Given this capture, which move addresses the cause?

#### Code

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         432        3580          26          31        3479
Swap:           1023         350         673
$ vmstat 1 2 | tail -1
 1  0 351748 3667744    148  31636 10324 9476 10324  9476 1317  395  1 21 79  0  0  0
```

#### Options

- A) Run `sync; echo 3 > drop_caches` so the host has more free memory
- B) Raise `vm.swappiness` so the kernel prefers swapping the service out
- C) Treat it as a leak or undersized limit: fix the heap or resize the cap
- D) Add another 4 GiB swap file so the cgroup has more room to spill

#### Answer

C

#### Why not

- A) Cache is 31 MB here; dropping it frees nothing the cgroup can use.
- B) Changes what gets swapped, not the fact that the heap outgrew the cap.
- D) More swap prolongs the thrash; it does not stop the growth.

## linux-L2-02-memory-observability-q20

```yaml
id: linux-L2-02-memory-observability-q20
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Forget the names, keep the pages"
intent: [refresh]
format: fill-blank
difficulty: 2
variant-of: linux-L2-02-memory-observability-q02
tags: [drop-caches, slab, dentries]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to free reclaimable slab objects — dentries and inodes — while
leaving the page cache in place.

### Code

```
# echo ____ > /proc/sys/vm/drop_caches
```

### Answer

`2`

### Why

Per the vm sysctl docs, `2` frees reclaimable slab objects, which include
dentries and inodes; `1` is the page cache and `3` both.

### Handle

Two drops dentries and inodes, not file pages.

### Verified-output

```
# grep -E '^Cached:' /proc/meminfo; cat /proc/sys/fs/dentry-state
Cached:           556724 kB
4181	3009	45	0	1	0
# echo 2 > /proc/sys/vm/drop_caches
# grep -E '^Cached:' /proc/meminfo; cat /proc/sys/fs/dentry-state
Cached:           556724 kB
1175	5	45	0	1	0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland

## linux-L2-02-memory-observability-q21

```yaml
id: linux-L2-02-memory-observability-q21
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "The r column's queue"
intent: [refresh]
format: mcq
difficulty: 2
variant-of: linux-L2-02-memory-observability-q11
tags: [vmstat, run-queue]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

In `vmstat`, what does a persistently high `r` column indicate?

### Options

- A) Processes runnable or running, more of them than cores to serve them
- B) Processes stuck in uninterruptible sleep, typically waiting on disk
- C) Pages reclaimed per second by kswapd while it runs in the background
- D) Memory read in from swap each second, reported in KiB per second

### Answer

A

### Why

vmstat(8) defines `r` as the number of runnable processes (running or waiting
for run time). Sustained values above the CPU count mean work is queuing for
CPU.

### Why not

- B) That describes the `b` column (tasks blocked on I/O).
- C) vmstat has no kswapd-reclaim column in its default view.
- D) Swap-in rate is `si`.

### Handle

r counts runnable tasks; compare it to the core count.

## linux-L2-02-memory-observability-q22

```yaml
id: linux-L2-02-memory-observability-q22
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "Third read, around the cache"
intent: [learn]
format: predict-run
difficulty: 3
variant-of: linux-L2-02-memory-observability-q08
tags: [page-cache, o-direct, dd]
source: https://man7.org/linux/man-pages/man2/open.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Right after the warm read at 660 MB/s, the same file is read once more with
`iflag=direct`. What does it report?

### Code

```
$ dd if=/mnt/big of=/dev/null bs=1M iflag=direct
```

### Options

- A) About 660 MB/s again, because the pages are still in the page cache
- B) Well above 660 MB/s, since direct I/O skips a copy through the cache
- C) Well below 660 MB/s, as `O_DIRECT` reads skip the cache for the disk
- D) An `Invalid argument` error, since cached files refuse direct reads

### Answer

C

### Why

`iflag=direct` opens the file with `O_DIRECT`, which transfers data between
the device and the user buffer without going through the page cache — so
the cached copy is ignored and every block comes from the device again
(234 MB/s here, versus 660 MB/s warm).

### Why not

- A) Assumes direct reads consult the page cache; bypassing it is the point.
- B) Skipping one memory copy cannot beat not touching the device at all.
- D) A 1 MiB block size is aligned, so the direct read is valid.

### Handle

O_DIRECT reads ignore the cache and hit the device.

### Verified-output

```
$ dd if=/mnt/big of=/dev/null bs=1M iflag=direct
2560+0 records in
2560+0 records out
2684354560 bytes (2.7 GB, 2.5 GiB) copied, 11.452 s, 234 MB/s
```

QEMU guest (TCG, virtio-blk): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), GNU coreutils 9.4

### Launch

#### Format

predict-output

#### Stem

Right after the warm read at 660 MB/s, the same file is read once more with
`iflag=direct`. What does it report?

#### Code

```
$ dd if=/mnt/big of=/dev/null bs=1M iflag=direct
```

#### Options

- A) About 660 MB/s again, because the pages are still in the page cache
- B) Well below 660 MB/s, as `O_DIRECT` reads skip the cache for the disk
- C) Well above 660 MB/s, since direct I/O skips a copy through the cache
- D) An `Invalid argument` error, since cached files refuse direct reads

#### Answer

B

#### Why not

- A) Assumes direct reads consult the page cache; bypassing it is the point.
- C) Skipping one memory copy cannot beat not touching the device at all.
- D) A 1 MiB block size is aligned, so the direct read is valid.

## linux-L2-02-memory-observability-q23

```yaml
id: linux-L2-02-memory-observability-q23
skill: linux
level: L2
lesson: linux-L2-02-memory-observability
title: "A balance, not a flow"
intent: [polish]
format: read-the-output
difficulty: 3
trap: true
variant-of: linux-L2-02-memory-observability-q04
tags: [vmstat, swap-activity, swpd]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

The same host an hour later. Given this `vmstat 1 4`, what is it doing now?

### Output

```
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 0  0 103780 3751200    152  33136    0  705     0   706  897    0  1 19 80  0  0  0
 0  0 103780 3751452    152  33140    0    0     0     0   11   11  0  0 100  0  0  0
 0  0 103780 3751704    152  33140    0    0     0     0   36   31  0  0 100  0  0  0
 0  0 103780 3751704    152  33140    0    0     0     0   28   18  0  0 100  0  0  0
```

### Options

- A) Still swapping out at about 705 KiB/s, per the `so` column
- B) Swapping in and out steadily, since about 100 MB sits in swap
- C) Thrashing: `swpd` stays flat because pages cycle as fast as they go
- D) Nothing moving: 100 MB sits in swap but `si` and `so` are zero

### Answer

D

### Why

`swpd` is occupancy — how much is parked in swap — and it stays put until
those pages are touched again. The live samples show `si`/`so` at 0; the
705 on the first line is the since-boot average, not current traffic.

### Why not

- A) Reads the since-boot first line as a live sample.
- B) Occupancy says nothing about traffic; the rates are zero.
- C) Thrashing shows as large `si` *and* `so`; both are zero.

### Handle

swpd is what is parked; si and so are traffic.

### Verified-output

```
$ vmstat 1 4
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 0  0 103780 3751200    152  33136    0  705     0   706  897    0  1 19 80  0  0  0
 0  0 103780 3751452    152  33140    0    0     0     0   11   11  0  0 100  0  0  0
 0  0 103780 3751704    152  33140    0    0     0     0   36   31  0  0 100  0  0  0
 0  0 103780 3751704    152  33140    0    0     0     0   28   18  0  0 100  0  0  0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), 1 GiB swap file after churn ended; procps-ng 4.0.4

### Launch

#### Format

debug-snippet

#### Stem

The same host an hour later. Given this `vmstat 1 4`, what is it doing
now?

#### Code

```
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 0  0 103780 3751200    152  33136    0  705     0   706  897    0  1 19 80  0  0  0
 0  0 103780 3751452    152  33140    0    0     0     0   11   11  0  0 100  0  0  0
 0  0 103780 3751704    152  33140    0    0     0     0   36   31  0  0 100  0  0  0
 0  0 103780 3751704    152  33140    0    0     0     0   28   18  0  0 100  0  0  0
```

#### Options

- A) Still swapping out at about 705 KiB/s, per the `so` column
- B) Swapping in and out steadily, since about 100 MB sits in swap
- C) Thrashing: `swpd` stays flat because pages cycle as fast as they go
- D) Nothing moving: 100 MB sits in swap but `si` and `so` are zero

#### Answer

D

#### Why not

- A) Reads the since-boot first line as a live sample.
- B) Occupancy says nothing about traffic; the rates are zero.
- C) Thrashing shows as large `si` *and* `so`; both are zero.
