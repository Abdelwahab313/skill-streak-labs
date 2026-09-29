---
lesson: linux-L3-02-memory-management-deep
title: "Memory management: overcommit, THP, reclaim"
skill: linux
track: memory
level: L3
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-25
---

## linux-L3-02-memory-management-deep-q01

```yaml
id: linux-L3-02-memory-management-deep-q01
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "malloc can say no"
intent: [learn, refresh]
format: predict-run
difficulty: 3
trap: true
tags: [overcommit, heuristic-mode]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

The host has 3.8 GiB of RAM, no swap, and `vm.overcommit_memory = 0`. Type
exactly what the second command prints.

### Code

```
$ cat reserve.c
#include <stdio.h>
#include <stdlib.h>
int main(int argc, char **argv) {
    long mib = atol(argv[1]);
    char *p = malloc((size_t)mib << 20);
    if (!p) { perror("malloc"); return 1; }
    printf("reserved %ld MiB\n", mib);
    return 0;
}
$ ./reserve 3072
$ ./reserve 8192
```

### Answer

`malloc: Cannot allocate memory`

### Why

Mode 0 is heuristic overcommit: reservations are granted beyond what could be
backed — the 3 GiB request succeeds untouched — but "obvious overcommits of
address space are refused". On this kernel the line is a single request
larger than total RAM plus swap: 3911 MiB passed, 3912 MiB failed.

### Handle

Heuristic mode refuses only the obviously hopeless.

### Deeper

What would `vm.overcommit_memory = 1` print for the same request? —
`reserved 8192 MiB`: mode 1 grants every reservation and settles the bill at
page-fault time.

### Verified-output

```
$ ./reserve 3072
reserved 3072 MiB
$ ./reserve 8192
malloc: Cannot allocate memory
$ for n in 3800 3900 3911 3912 3950 4096; do echo -n "$n: "; ./reserve $n; done
3800: reserved 3800 MiB
3900: reserved 3900 MiB
3911: reserved 3911 MiB
3912: malloc: Cannot allocate memory
3950: malloc: Cannot allocate memory
4096: malloc: Cannot allocate memory
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap, static glibc 2.39

### Launch

#### Format

predict-output

#### Stem

The host has 3.8 GiB of RAM, no swap, and `vm.overcommit_memory = 0`.
What do the two runs print?

#### Code

```
$ cat reserve.c
#include <stdio.h>
#include <stdlib.h>
int main(int argc, char **argv) {
    long mib = atol(argv[1]);
    char *p = malloc((size_t)mib << 20);
    if (!p) { perror("malloc"); return 1; }
    printf("reserved %ld MiB\n", mib);
    return 0;
}
$ ./reserve 3072
$ ./reserve 8192
```

#### Options

- A) `reserved 3072 MiB`, then `reserved 8192 MiB` as well
- B) `malloc: Cannot allocate memory` from both of the runs
- C) `reserved 3072 MiB`, then `malloc: Cannot allocate memory`
- D) `reserved 3072 MiB`, `reserved 8192 MiB`, then the shell's `Killed`

#### Answer

C

#### Why not

- A) Treats mode 0 as mode 1: the heuristic still refuses a single request
  larger than RAM plus swap, which 8 GiB is here.
- B) Applies strict mode's arithmetic (a ~1.9 GiB CommitLimit); the
  heuristic lets the untouched 3 GiB reservation through.
- D) Nothing is touched, so no page is faulted in and the OOM killer has
  nothing to answer — and the 8 GiB request is refused up front anyway.

## linux-L3-02-memory-management-deep-q02

```yaml
id: linux-L3-02-memory-management-deep-q02
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Say yes to everything"
intent: [refresh]
format: mcq
difficulty: 4
tags: [overcommit, always-mode, sparse-memory]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which workload profile is `vm.overcommit_memory = 1` (always overcommit)
documented as appropriate for?

### Options

- A) Latency-critical services that must never meet the OOM killer in production
- B) Swapless hosts, where the heuristic mode's arithmetic would be meaningless
- C) Databases that preallocate and touch their whole buffer pool at startup
- D) Programs mapping huge, sparse address spaces they mostly never touch

### Answer

D

### Why

The overcommit docs describe mode 1 as suited to "some scientific
applications" and programs using sparse memory: reservations vastly exceed
real use, so refusing them up front would break workloads that are actually
fine. The cost: nothing is refused, so failure arrives later as OOM kills.

### Why not

- A) Mode 1 makes OOM kills *more* likely — nothing is refused at
  reservation time.
- B) The heuristic works with or without swap; swaplessness is not the
  documented use case.
- C) A fully touched buffer pool has no reservation/use gap; mode 1 buys it
  nothing.

### Handle

Always-overcommit suits sparse maps; failure moves to fault time.

## linux-L3-02-memory-management-deep-q03

```yaml
id: linux-L3-02-memory-management-deep-q03
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "No promises past the limit"
intent: [refresh, polish]
format: cloze-config
difficulty: 3
tags: [overcommit, strict-accounting, sysctl-config]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl file so the kernel refuses any allocation that would push
total committed memory past the commit limit.

### Config

```
# /etc/sysctl.d/60-overcommit.conf
vm.overcommit_memory = ____
```

### Answer

`2`

### Why

Mode 2 ("never overcommit") enforces `CommitLimit` = swap + overcommit_ratio
% of RAM (or `overcommit_kbytes`): allocations beyond it fail with ENOMEM at
request time, converting surprise OOM kills into handleable allocation
errors.

### Handle

Mode 2 fails at malloc instead of killing later.

### Verified-output

```
# printf "vm.overcommit_memory = 2\n" > /tmp/60-overcommit.conf
# sysctl -p /tmp/60-overcommit.conf
vm.overcommit_memory = 2
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), procps-ng 4.0.4

## linux-L3-02-memory-management-deep-q04

```yaml
id: linux-L3-02-memory-management-deep-q04
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Fewer, larger pages"
intent: [learn]
format: mcq
difficulty: 3
tags: [thp, tlb, anonymous-memory]
source: https://docs.kernel.org/admin-guide/mm/transhuge.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does Transparent Hugepage Support (THP) do for a process's anonymous
memory?

### Options

- A) Backs eligible regions with 2 MiB pages, cutting TLB misses and faults
- B) Moves cold pages into the `nr_hugepages` pool, exempt from reclaim
- C) Compresses groups of 4 KiB pages into single frames to save memory
- D) Places each thread's stack and heap in separate huge pages per CPU

### Answer

A

### Why

Per the transhuge docs, THP lets the kernel use huge pages for anonymous
memory transparently: one TLB entry then covers 2 MiB instead of 4 KiB, and
one fault maps 512 pages' worth. The gain is address-translation efficiency,
not footprint — a sparsely used huge page can actually *increase* RSS.

### Why not

- B) THP pages are not a reserved pool (that is hugetlbfs) and can be split
  and reclaimed.
- C) THP does no compression; that is zram/zswap territory.
- D) THP has no such placement guarantee and no false-sharing mandate.

### Handle

THP trades 512 small mappings for one big one.

## linux-L3-02-memory-management-deep-q05

```yaml
id: linux-L3-02-memory-management-deep-q05
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Huge pages by request only"
intent: [refresh]
format: cloze-config
difficulty: 4
tags: [thp, madvise, sysfs]
source: https://docs.kernel.org/admin-guide/mm/transhuge.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so THP is used only inside regions that applications
explicitly mark with `madvise(MADV_HUGEPAGE)`, and nowhere else.

### Config

```
# echo ____ > /sys/kernel/mm/transparent_hugepage/enabled
```

### Answer

`madvise`

### Why

`enabled` accepts `always`, `madvise`, or `never`; `madvise` restricts huge
pages to advised regions, so apps that benefit opt in while everything else
avoids THP's memory bloat — the Ubuntu 24.04 default, and the common
compromise on mixed-workload hosts.

### Handle

madvise mode: huge pages only where apps ask.

### Verified-output

```
# echo madvise > /sys/kernel/mm/transparent_hugepage/enabled
# cat /sys/kernel/mm/transparent_hugepage/enabled
always [madvise] never
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64)

## linux-L3-02-memory-management-deep-q06

```yaml
id: linux-L3-02-memory-management-deep-q06
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Stealing from the emergency fund"
intent: [polish]
format: what-breaks
difficulty: 4
tags: [min-free-kbytes, atomic-allocations, watermarks]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

To "stop wasting reserved memory", an admin lowers `vm.min_free_kbytes` from
its auto-tuned 67584 to 512 on a busy web server. What breaks?

### Scenario

The host handles high packet rates; NIC drivers allocate receive buffers in
interrupt context, where the allocator cannot sleep or wait for reclaim.

### Options

- A) Nothing visible: the kernel re-raises the value at the next allocation
- B) Boot-time allocations fail after the next reboot; runtime is unaffected
- C) Atomic allocations start failing under load, and packets get dropped
- D) The page cache stops growing past the watermark, capping file I/O speed

### Answer

C

### Why

`min_free_kbytes` sizes the reserve that PF_MEMALLOC and atomic allocations
draw from — contexts that cannot reclaim. The docs warn that setting it below
1024 KB leaves the system "subtly broken, and prone to deadlock under high
loads"; on a busy NIC the first symptom is allocation failures in the
receive path.

### Why not

- A) The value is recomputed only at boot and on memory hotplug, never per
  allocation; between those events the explicit write stands.
- B) The reserve protects *runtime* atomic paths; damage shows under load.
- D) Watermarks bound free-page reserves, not cache growth.

### Handle

The reserve feeds allocations that cannot wait.

## linux-L3-02-memory-management-deep-q07

```yaml
id: linux-L3-02-memory-management-deep-q07
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "The low-water alarm"
intent: [learn, refresh]
format: mcq
difficulty: 3
tags: [watermarks, kswapd, background-reclaim]
source: https://docs.kernel.org/admin-guide/mm/concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

Free memory in a zone drops below the *low* watermark. What does the kernel
do?

### Options

- A) It invokes the OOM killer at once against the zone's largest consumer
- B) It wakes kswapd to reclaim in the background; allocations carry on
- C) It blocks every allocation in the zone until free rises past *high*
- D) It migrates pages to other zones or NUMA nodes with spare capacity

### Answer

B

### Why

The low watermark is kswapd's wake-up threshold: background reclaim frees
pages asynchronously so applications keep allocating without stalls, until
free memory recovers to the high watermark and kswapd sleeps again.

### Why not

- A) OOM is the last resort after reclaim fails, several escalations later.
- C) Allocation blocking (direct reclaim) begins at the *min* watermark, not
  low.
- D) Zone/node balancing is not the watermark response; reclaim is.

### Handle

Low wakes kswapd; min makes allocators reclaim themselves.

## linux-L3-02-memory-management-deep-q08

```yaml
id: linux-L3-02-memory-management-deep-q08
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Who pays for reclaim"
intent: [learn, polish]
format: critique
difficulty: 4
tags: [direct-reclaim, latency, watermarks]
source: https://docs.kernel.org/admin-guide/mm/concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

A p99 dashboard shows spikes whenever free memory hits the min watermark.
Three teammates explain why direct reclaim hurts latency; which one is wrong?

### Explanations

- A) "In direct reclaim the allocating task does the reclaim itself, so its
  allocation — and whatever it was serving — waits until pages are freed."
- B) "kswapd does the same scanning, but asynchronously in its own thread;
  the cost only lands on a request when the allocator has to do it."
- C) "Direct reclaim can only take pages from swap, which is slower than the
  page-cache reclaim kswapd does, so the requester waits on disk."

### Answer

C

### Why

Both kswapd and direct reclaim scan the same LRU lists and can reclaim file
and anonymous pages alike. The difference is synchrony: past the min
watermark the *requesting* task scans, unmaps and possibly writes back pages
before its allocation returns, putting the cost in its critical path.

### Handle

Direct reclaim bills the task that asked for memory.

### Launch

#### Format

mcq

#### Stem

A p99 dashboard spikes whenever free memory hits the min watermark. Four
teammates explain why direct reclaim hurts latency; which explanation is
wrong?

#### Options

- A) The allocating task reclaims pages itself, so its allocation, and the request it serves, waits for the freeing
- B) kswapd does the same scanning asynchronously in its own thread; a request pays only when its allocator must scan
- C) The allocation cannot return until reclaim frees pages, which can mean writing dirty pages back to disk first
- D) Direct reclaim takes pages only from swap, slower than kswapd's page-cache reclaim, so the requester waits on disk

#### Answer

D

#### Why not

- A) Correct: past the min watermark the requesting task does the reclaim
  itself, in its own critical path.
- B) Correct: kswapd and direct reclaim scan the same lists; only the
  synchrony differs.
- C) Correct: the requester scans, unmaps and possibly writes back pages
  before its allocation returns.

## linux-L3-02-memory-management-deep-q09

```yaml
id: linux-L3-02-memory-management-deep-q09
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "The word for unlimited"
intent: [refresh]
format: fill-blank
difficulty: 3
tags: [cgroup-v2, memory-max]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to remove the hard memory limit from the `app` cgroup
(returning it to unlimited).

### Code

```
# echo ____ > /sys/fs/cgroup/app/memory.max
```

### Answer

`max`

### Why

cgroup v2 limit files use the literal string `max` for "no limit" — it is
both the default value and the way to clear a previously set limit; writing
a byte value re-imposes one.

### Handle

cgroup v2 spells unlimited as max.

### Verified-output

```
# cat /sys/fs/cgroup/app/memory.max
268435456
# echo max > /sys/fs/cgroup/app/memory.max
# cat /sys/fs/cgroup/app/memory.max
max
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2

## linux-L3-02-memory-management-deep-q10

```yaml
id: linux-L3-02-memory-management-deep-q10
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Throttled, never killed"
intent: [learn, polish]
format: read-the-output
difficulty: 4
trap: true
tags: [cgroup-v2, memory-high, throttling]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

A batch job needing 128 MiB ran in a cgroup with `memory.high = 64M`, no
`memory.max` and no swap; a 20 s timeout finally stopped it. What does
`memory.events` establish?

### Output

```
$ timeout 20 ./job; echo "rc=$?"
rc=124
$ cat /sys/fs/cgroup/etl/memory.events
low 0
high 598
max 0
oom 0
oom_kill 0
oom_group_kill 0
```

### Options

- A) The job crossed `memory.high` 598 times and was throttled, never killed
- B) The job was OOM-killed at 64M; `high 598` counts its restart attempts
- C) The `high` limit did nothing, since `max 0` shows no limit was ever hit
- D) The job finished normally; `high` only logs a warning for monitoring

### Answer

A

### Why

Per cgroup-v2, `memory.high` is the throttle limit: over it, the cgroup's
processes "are throttled and put under heavy reclaim pressure" but never
OOM-killed by this limit. `oom_kill 0` plus exit 124 (the timeout's code)
shows the job crawled until an outside timer stopped it.

### Why not

- B) OOM kills appear in `oom`/`oom_kill`, both 0; nothing restarted.
- C) `max` counts `memory.max` breaches — a limit this cgroup never had.
- D) It did not finish: 124 is timeout's exit status, not the job's.

### Handle

memory.high slows the job; only memory.max kills.

### Verified-output

```
$ ( echo $BASHPID > /sys/fs/cgroup/etl/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
rc=124
$ cat /sys/fs/cgroup/etl/memory.events
low 0
high 598
max 0
oom 0
oom_kill 0
oom_group_kill 0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2, no swap; `lazy` allocates and touches 128 MiB

### Launch

#### Format

debug-snippet

#### Stem

A batch job needing 128 MiB ran in a cgroup with `memory.high = 64M`, no
`memory.max` and no swap; a 20 s timeout finally stopped it. What does
`memory.events` establish?

#### Code

```
$ timeout 20 ./job; echo "rc=$?"
rc=124
$ cat /sys/fs/cgroup/etl/memory.events
low 0
high 598
max 0
oom 0
oom_kill 0
oom_group_kill 0
```

#### Options

- A) The job crossed `memory.high` 598 times and was throttled, never killed
- B) The job was OOM-killed at 64M; `high 598` counts its restart attempts
- C) The `high` limit did nothing, since `max 0` shows no limit was ever hit
- D) The job finished normally; `high` only logs a warning for monitoring

#### Answer

A

#### Why not

- B) OOM kills appear in `oom`/`oom_kill`, both 0; nothing restarted.
- C) `max` counts `memory.max` breaches — a limit this cgroup never had.
- D) It did not finish: 124 is timeout's exit status, not the job's.

## linux-L3-02-memory-management-deep-q11

```yaml
id: linux-L3-02-memory-management-deep-q11
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "The bracketed truth"
intent: [refresh]
format: command-recall
difficulty: 3
tags: [thp, sysfs, cli]
source: https://github.com/torvalds/linux/blob/v6.8/mm/huge_memory.c
last-verified: 2026-09-26
status: verified
```

### Stem

Which command shows the current system-wide THP mode (with the active value
bracketed)?

### Answer

`cat /sys/kernel/mm/transparent_hugepage/enabled`

### Why

The sysfs file prints all modes with the active one in brackets — the first
thing to check when a database runbook says "verify THP is not set to
always".

### Handle

The bracketed word in enabled is the live mode.

### Verified-output

```
$ cat /sys/kernel/mm/transparent_hugepage/enabled
always [madvise] never
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), default settings

## linux-L3-02-memory-management-deep-q12

```yaml
id: linux-L3-02-memory-management-deep-q12
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Available, yet refused"
intent: [refresh, polish]
format: read-the-output
difficulty: 4
tags: [overcommit, commit-limit, enomem]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

An ingest service cannot reserve 2 GiB, although `free` shows 3.6 GiB
available. Why is the allocation failing?

### Output

```
$ ./reserve 2048
malloc: Cannot allocate memory
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         212        3801          26          28        3699
Swap:              0           0           0
$ grep -E '^Commit' /proc/meminfo
CommitLimit:     2002776 kB
Committed_AS:      28632 kB
$ cat /proc/sys/vm/overcommit_memory
2
```

### Options

- A) Fragmentation: no physically contiguous 2 GiB range is left anywhere
- B) The process hit its `RLIMIT_AS` ulimit, which caps its address space
- C) A cgroup `memory.max` binds, and host-wide `free` cannot show it
- D) Strict accounting: 2 GiB exceeds the 1.9 GiB `CommitLimit` outright

### Answer

D

### Why

Under `overcommit_memory = 2` the kernel refuses reservations that would push
`Committed_AS` past `CommitLimit` — here swap (0) plus the default 50% of RAM,
about 1955 MiB. Available memory is irrelevant: strict accounting bounds
*promises*, not usage. Raise `overcommit_ratio`/`overcommit_kbytes`, add
swap, or shrink the reservation.

### Why not

- A) User mappings need contiguous *virtual* space only; physical
  fragmentation does not fail them.
- B) Possible in general, but mode 2 with a 1.9 GiB limit already explains
  a 2 GiB refusal.
- C) A cgroup limit kills or throttles at use; it does not refuse a
  reservation.

### Handle

Mode 2 limits promises, not usage.

### Verified-output

```
$ ./reserve 2048; echo "rc=$?"
malloc: Cannot allocate memory
rc=1
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         212        3801          26          28        3699
Swap:              0           0           0
$ grep -E '^Commit' /proc/meminfo
CommitLimit:     2002776 kB
Committed_AS:      28632 kB
$ cat /proc/sys/vm/overcommit_memory
2
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), no swap, overcommit_ratio 50

### Launch

#### Format

debug-snippet

#### Stem

An ingest service cannot reserve 2 GiB, although `free` shows 3.6 GiB
available. Why is the allocation failing?

#### Code

```
$ ./reserve 2048
malloc: Cannot allocate memory
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         212        3801          26          28        3699
Swap:              0           0           0
$ grep -E '^Commit' /proc/meminfo
CommitLimit:     2002776 kB
Committed_AS:      28632 kB
$ cat /proc/sys/vm/overcommit_memory
2
```

#### Options

- A) Fragmentation: no physically contiguous 2 GiB range is left anywhere
- B) The process hit its `RLIMIT_AS` ulimit, which caps its address space
- C) A cgroup `memory.max` binds, and host-wide `free` cannot show it
- D) Strict accounting: 2 GiB exceeds the 1.9 GiB `CommitLimit` outright

#### Answer

D

#### Why not

- A) User mappings need contiguous *virtual* space only; physical
  fragmentation does not fail them.
- B) Possible in general, but mode 2 with a 1.9 GiB limit already explains
  a 2 GiB refusal.
- C) A cgroup limit kills or throttles at use; it does not refuse a
  reservation.

## linux-L3-02-memory-management-deep-q13

```yaml
id: linux-L3-02-memory-management-deep-q13
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Advice after the fact"
intent: [learn, polish]
format: tap-line
difficulty: 4
trap: true
tags: [thp, madvise, page-faults]
source: https://docs.kernel.org/admin-guide/mm/transhuge.html
last-verified: 2026-09-26
status: verified
```

### Stem

THP is in `madvise` mode, yet 4 s in, this process has only 16 MiB of its
64 MiB buffer in huge pages. Tap the line that runs too late.

### Code

```c
#define _GNU_SOURCE
#include <string.h>
#include <unistd.h>
#include <sys/mman.h>

int main(void) {
    size_t len = 64UL << 20;
    char *p = mmap(NULL, len, PROT_READ | PROT_WRITE,
                   MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    memset(p, 1, len);
    madvise(p, len, MADV_HUGEPAGE);
    pause();
}
```

### Bug

huge-page advice given after every page already faulted in at 4 KiB

### Answer

11

### Why

In `madvise` mode the fault path allocates a huge page only inside a region
already marked `MADV_HUGEPAGE`. The `memset` faulted all 64 MiB in as 4 KiB
pages first, so the late advice leaves conversion to khugepaged's slow
background collapse. Swapping lines 10 and 11 gives all 64 MiB huge pages at
fault time.

### Why not

- Line 8: the mapping is fine — the fixed ordering gets 65536 kB of huge
  pages from the same `mmap`.
- Line 10: touching the buffer is needed; only its position relative to the
  advice is wrong.

### Handle

Advise before touching; faults decide the page size.

### Verified-output

```
$ ./thpbug & P=$!; sleep 4; grep AnonHugePages /proc/$P/smaps_rollup; kill $P
AnonHugePages:     16384 kB
$ ./thpfix & P=$!; sleep 4; grep AnonHugePages /proc/$P/smaps_rollup; kill $P
AnonHugePages:     65536 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), THP `always [madvise] never`; thpfix swaps lines 10 and 11

### Launch

#### Format

debug-snippet

#### Stem

THP is in `madvise` mode, yet 4 s in, this process has only 16 MiB of its
64 MiB buffer in huge pages. What is the bug?

#### Code

```c
#define _GNU_SOURCE
#include <string.h>
#include <unistd.h>
#include <sys/mman.h>

int main(void) {
    size_t len = 64UL << 20;
    char *p = mmap(NULL, len, PROT_READ | PROT_WRITE,
                   MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    memset(p, 1, len);
    madvise(p, len, MADV_HUGEPAGE);
    pause();
}
```

#### Options

- A) `mmap` lacks `MAP_HUGETLB`, which THP needs before it will back a region
- B) `pause()` parks the task, and khugepaged collapses pages only for running tasks
- C) `madvise` comes after `memset` has already faulted every page in at 4 KiB
- D) 64 MiB is over the per-process THP allowance, so the kernel stops at 16 MiB

#### Answer

C

#### Why not

- A) `MAP_HUGETLB` asks for hugetlbfs's reserved pool; THP needs no flag,
  and the fixed ordering gets 65536 kB of huge pages from this same `mmap`.
- B) khugepaged is a background thread; the 16 MiB it did collapse accrued
  while the process sat in `pause()`.
- D) No allowance stopped it: with the advice first, the same 64 MiB buffer
  is entirely huge pages (65536 kB).

#### Why

In `madvise` mode the fault path allocates a huge page only inside a region
already marked `MADV_HUGEPAGE`. The `memset` faulted all 64 MiB in as 4 KiB
pages first, so the late advice leaves conversion to khugepaged's slow
background collapse. Calling `madvise` before `memset` gives all 64 MiB
huge pages at fault time.

## linux-L3-02-memory-management-deep-q14

```yaml
id: linux-L3-02-memory-management-deep-q14
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "One knob zeroes its twin"
intent: [learn, refresh]
format: trace-state
difficulty: 4
trap: true
tags: [overcommit, commit-limit, sysctl]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Trace `overcommit_ratio` through these writes on a 3.8 GiB host with no swap.
What does the `?` cell hold?

### Code

```
# echo 80 > /proc/sys/vm/overcommit_ratio
# echo 1048576 > /proc/sys/vm/overcommit_kbytes
# cat /proc/sys/vm/overcommit_ratio
# grep CommitLimit /proc/meminfo
```

### Frames

| step | write | overcommit_ratio | CommitLimit (kB) |
| --- | --- | :---: | :---: |
| 1 | (initial) | 50 | 2002776 |
| 2 | `overcommit_ratio = 80` | 80 | 3204444 |
| 3 | `overcommit_kbytes = 1048576` | ? | 1048576 |

### Answer

`0`

### Why

Per the vm sysctl docs, `overcommit_kbytes` is the counterpart of
`overcommit_ratio`: only one may be in effect, and setting one zeroes the
other. CommitLimit then becomes the kbytes value plus swap — exactly
1048576 kB here.

### Handle

Ratio and kbytes are rivals: write one, zero the other.

### Verified-output

```
# grep -E "^(MemTotal|CommitLimit|Committed_AS)" /proc/meminfo; cat /proc/sys/vm/overcommit_ratio /proc/sys/vm/overcommit_kbytes
MemTotal:        4005556 kB
CommitLimit:     2002776 kB
Committed_AS:      28764 kB
50
0
# echo 80 > /proc/sys/vm/overcommit_ratio; echo "ratio=80:"; grep CommitLimit /proc/meminfo
ratio=80:
CommitLimit:     3204444 kB
# echo 1048576 > /proc/sys/vm/overcommit_kbytes; echo "kbytes=1048576:"; cat /proc/sys/vm/overcommit_ratio; grep CommitLimit /proc/meminfo
kbytes=1048576:
0
CommitLimit:     1048576 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap

### Launch

#### Format

predict-output

#### Stem

On a 3.8 GiB host with no swap you trace `overcommit_ratio` through two
writes. What does the last command print?

#### Code

```
# cat /proc/sys/vm/overcommit_ratio
50
# echo 80 > /proc/sys/vm/overcommit_ratio
# grep CommitLimit /proc/meminfo
CommitLimit:     3204444 kB
# echo 1048576 > /proc/sys/vm/overcommit_kbytes
# grep CommitLimit /proc/meminfo
CommitLimit:     1048576 kB
# cat /proc/sys/vm/overcommit_ratio
```

#### Options

- A) `80`
- B) `0`
- C) `50`
- D) `26`

#### Answer

B

#### Why not

- A) Assumes kbytes merely takes precedence while the ratio keeps its
  value; the write zeroes its rival instead.
- C) Assumes writing kbytes resets the ratio to its default of 50.
- D) Assumes the kernel back-computes the ratio from kbytes (1048576 of
  4005556 kB ≈ 26%); it converts nothing, it zeroes the ratio.

## linux-L3-02-memory-management-deep-q15

```yaml
id: linux-L3-02-memory-management-deep-q15
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Fence first, then move in"
intent: [learn, polish]
format: parsons
difficulty: 3
tags: [cgroup-v2, memory-max, shell-scripts]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Arrange the lines to run `./etl-job` under a 256M hard limit, with the limit
in force before any process joins the cgroup.

### Lines

```
mkdir /sys/fs/cgroup/etl
echo 256M > /sys/fs/cgroup/etl/memory.max
echo $$ > /sys/fs/cgroup/etl/cgroup.procs
exec ./etl-job
```

### Decoys

- `echo 256M > /sys/fs/cgroup/etl/memory.limit_in_bytes` — the cgroup v1
  file name, which does not exist under cgroup v2
- `echo $$ > /sys/fs/cgroup/etl/tasks` — the v1 membership file; v2 moves
  processes through `cgroup.procs`

### Answer

in order

### Why

The directory must exist before its control files do; the limit goes in
before the shell joins; `exec` replaces the shell last, so the job inherits
its cgroup membership and starts already capped.

### Handle

Create, cap, join, exec: children inherit the cgroup.

### Verified-output

```
$ cat /tmp/cap.sh
mkdir /sys/fs/cgroup/etl
echo 256M > /sys/fs/cgroup/etl/memory.max
echo $$ > /sys/fs/cgroup/etl/cgroup.procs
exec ./etl-job
$ bash /tmp/cap.sh
job cgroup: 0::/etl
limit: 268435456
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), `etl-job` prints its cgroup and limit; cgroup v2 with the memory controller enabled at the root

### Launch

#### Format

order-steps

#### Stem

Order the lines to run `./etl-job` under a 256M hard limit, with the limit
in force before any process joins the cgroup.

#### Steps

- A) `echo $$ > /sys/fs/cgroup/etl/cgroup.procs`
- B) `exec ./etl-job`
- C) `mkdir /sys/fs/cgroup/etl`
- D) `echo 256M > /sys/fs/cgroup/etl/memory.max`

#### Answer

C, D, A, B

## linux-L3-02-memory-management-deep-q16

```yaml
id: linux-L3-02-memory-management-deep-q16
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Megabytes, spelled wrong"
intent: [polish]
format: min-edit
difficulty: 3
trap: true
tags: [cgroup-v2, memory-max, units]
source: https://github.com/torvalds/linux/blob/v6.8/mm/page_counter.c
last-verified: 2026-09-26
status: verified
```

### Stem

A provisioning step leaves the `app` cgroup unlimited. Fix the write with one
edit.

### Code

```
# echo 256MB > /sys/fs/cgroup/app/memory.max
/run.sh: line 20: echo: write error: Invalid argument
# cat /sys/fs/cgroup/app/memory.max
max
```

### Expected

```
# cat /sys/fs/cgroup/app/memory.max
268435456
```

### Answer

Drop the `B`: `echo 256M > /sys/fs/cgroup/app/memory.max` (accepted:
`268435456`)

### Why

cgroup v2 memory files take a byte count with an optional single-letter
suffix such as `M` or `G`; `256MB` fails to parse, the write returns EINVAL, and
the old value — `max` — stays. Scripts that ignore the error ship no limit.

### Handle

Suffixes are one letter: 256M, never 256MB.

### Verified-output

```
# echo 256MB > /sys/fs/cgroup/app/memory.max; echo "rc=$?"
/run.sh: line 20: echo: write error: Invalid argument
rc=1
# cat /sys/fs/cgroup/app/memory.max
max
# echo 256M > /sys/fs/cgroup/app/memory.max; echo "rc=$?"
rc=0
# cat /sys/fs/cgroup/app/memory.max
268435456
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2, bash 5.2

### Launch

#### Format

fill-blank

#### Stem

A provisioning step's `256MB` write to `memory.max` failed and left the
`app` cgroup unlimited. Fill the blank so the 256 MiB limit lands.

#### Code

```
# echo 256MB > /sys/fs/cgroup/app/memory.max
/run.sh: line 20: echo: write error: Invalid argument
# echo ____ > /sys/fs/cgroup/app/memory.max
# cat /sys/fs/cgroup/app/memory.max
268435456
```

#### Answer

`256M` (accepted: `256m`, `262144K`, `262144k`, `268435456`)

## linux-L3-02-memory-management-deep-q17

```yaml
id: linux-L3-02-memory-management-deep-q17
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Read back in bytes"
intent: [refresh]
format: predict-run
difficulty: 3
tags: [cgroup-v2, memory-high, units]
source: https://github.com/torvalds/linux/blob/v6.8/lib/cmdline.c
last-verified: 2026-09-26
status: verified
```

### Stem

Type exactly what the second line prints.

### Code

```
echo 100M > /sys/fs/cgroup/app/memory.high
cat /sys/fs/cgroup/app/memory.high
```

### Answer

`104857600`

### Why

The suffix is parsed with binary multipliers (M = 2^20) and the kernel stores
and reports plain bytes: 100 × 1048576 = 104857600. Monitoring that compares
the file against the string `100M` never matches.

### Handle

Write with suffixes, read back in bytes.

### Verified-output

```
# echo 100M > /sys/fs/cgroup/app/memory.high
# cat /sys/fs/cgroup/app/memory.high
104857600
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2

### Launch

#### Format

predict-output

#### Stem

What does the second line print?

#### Code

```
echo 100M > /sys/fs/cgroup/app/memory.high
cat /sys/fs/cgroup/app/memory.high
```

#### Options

- A) `104857600`, with M read as 2^20
- B) `100M`, echoed back as written
- C) `100000000`, with M read as 10^6
- D) `102400`, reported in kibibytes

#### Answer

A

#### Why not

- B) The kernel parses the suffix and stores a byte count; reads return
  plain bytes, never the string written.
- C) The suffix parser uses binary multipliers: M is 2^20, not 10^6.
- D) cgroup v2 memory files report bytes, not the kB units of
  `/proc/meminfo`.

## linux-L3-02-memory-management-deep-q18

```yaml
id: linux-L3-02-memory-management-deep-q18
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Strict mode meets the big cache"
intent: [polish]
format: review-diff
difficulty: 4
tags: [overcommit, commit-limit, capacity-planning]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR tunes the API fleet's sysctls "so allocation failures happen at malloc,
not as OOM kills". Which line do you block, with which comment?

### Diff

```diff
--- a/sysctl.d/60-memory.conf
+++ b/sysctl.d/60-memory.conf
@@ -1,2 +1,4 @@
 # api fleet: 32 GiB RAM, no swap, 24 GiB cache malloc'd at start
 vm.swappiness = 10
+vm.overcommit_memory = 2
+vm.max_map_count = 262144
```

### Comments

- A) max_map_count this high costs kernel memory for every process's
  mappings; keep the default unless a workload needs more maps
- B) No swap plus the default 50% ratio gives a 16 GiB CommitLimit, so
  the 24 GiB cache allocation fails when the service starts
- C) swappiness 10 is dead config on a swapless fleet and should be
  removed in the same change to avoid confusing readers
- D) Strict mode reweights OOM badness toward the largest committer, so
  the service becomes the first victim whenever memory runs short

### Answer

line 6, B

### Why

Mode 2 caps committed address space at swap + 50% of RAM by default: 16 GiB
here. A private writable 24 GiB allocation is charged in full at request
time, so the service fails to launch with an allocation error — the fleet
goes down on the first restart after rollout. Size
`overcommit_ratio`/`overcommit_kbytes` (or swap) first.

### Why not

- A) A higher map-count limit costs nothing until maps are actually created;
  common for JVM and search workloads.
- C) A cleanup nit; it changes no behavior.
- D) The overcommit mode does not touch victim selection; mode 2 refuses
  allocations instead.

### Handle

Strict mode needs the limit sized before it ships.

### Launch

#### Format

debug-snippet

#### Stem

A PR tunes the API fleet's sysctls "so allocation failures happen at
malloc, not as OOM kills". Which review comment names the risk that should
block it?

#### Code

```diff
--- a/sysctl.d/60-memory.conf
+++ b/sysctl.d/60-memory.conf
@@ -1,2 +1,4 @@
 # api fleet: 32 GiB RAM, no swap, 24 GiB cache malloc'd at start
 vm.swappiness = 10
+vm.overcommit_memory = 2
+vm.max_map_count = 262144
```

#### Options

- A) A max_map_count this high costs kernel memory for every process's maps; keep the default
- B) No swap and the default 50% ratio give a 16 GiB CommitLimit; the 24 GiB cache fails at start
- C) swappiness 10 is dead config on a swapless fleet; remove it in this same change to avoid confusion
- D) Strict mode reweights OOM badness toward the largest committer, so the service dies first

#### Answer

B

#### Why not

- A) A higher map-count limit costs nothing until maps are actually created;
  common for JVM and search workloads.
- C) A cleanup nit; it changes no behavior.
- D) The overcommit mode does not touch victim selection; mode 2 refuses
  allocations instead.

## linux-L3-02-memory-management-deep-q19

```yaml
id: linux-L3-02-memory-management-deep-q19
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Gentler is not kinder"
intent: [refresh, polish]
format: review-diff
difficulty: 4
tags: [memory-high, systemd, gray-failure]
source: https://man7.org/linux/man-pages/man5/systemd.resource-control.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR for a stateless queue worker says "throttling is gentler than killing".
Which line do you block, with which comment?

### Diff

```diff
--- a/units/queue-worker.service
+++ b/units/queue-worker.service
@@ -4,5 +4,5 @@
 [Service]
 ExecStart=/usr/bin/queue-worker --leases 64
 Restart=always
-MemoryMax=2G
+MemoryHigh=2G
 TasksMax=512
```

### Comments

- A) Past 2G the worker is throttled, not killed: it keeps its 64 leases
  while crawling, and Restart=always never gets to fire
- B) MemoryHigh takes a percentage rather than a size, so 2G is rejected
  and systemd silently runs the worker with no limit at all
- C) TasksMax=512 is too tight for a worker holding 64 leases with a
  thread per lease, and should be raised in the same change
- D) Without MemoryMax the worker can grow past host RAM, because
  MemoryHigh is only an alerting threshold that nothing enforces

### Answer

line 8, A

### Why

`MemoryHigh=` maps to cgroup `memory.high`: past it, processes are throttled
under heavy reclaim but never killed. For a fungible worker that is the worst
outcome — alive enough to hold leases, too slow to serve them, invisible to a
restart policy that only reacts to exits. `MemoryMax=` converts overload into
a death the supervisor already handles.

### Why not

- B) `MemoryHigh=` accepts sizes with K/M/G/T suffixes as well as
  percentages.
- C) 512 tasks already exceeds 64 lease threads; not this change's risk.
- D) The throttle is enforced, not advisory; growth past 2G is slowed hard.

### Handle

Throttled workers hold work hostage; killed ones restart.

### Launch

#### Format

debug-snippet

#### Stem

A PR for a stateless queue worker says "throttling is gentler than
killing". Which review comment names the risk that should block it?

#### Code

```diff
--- a/units/queue-worker.service
+++ b/units/queue-worker.service
@@ -4,5 +4,5 @@
 [Service]
 ExecStart=/usr/bin/queue-worker --leases 64
 Restart=always
-MemoryMax=2G
+MemoryHigh=2G
 TasksMax=512
```

#### Options

- A) Past 2G the worker is throttled, not killed: it holds its 64 leases while crawling, and Restart=always never fires
- B) MemoryHigh takes a percentage, not a size, so 2G is rejected and systemd runs the worker with no limit at all
- C) TasksMax=512 is too tight for a worker holding 64 leases with a thread per lease; raise it in the same change
- D) Without MemoryMax the worker can outgrow host RAM, since MemoryHigh is an alert threshold nothing enforces

#### Answer

A

#### Why not

- B) `MemoryHigh=` accepts sizes with K/M/G/T suffixes as well as
  percentages.
- C) 512 tasks already exceeds 64 lease threads; not this change's risk.
- D) The throttle is enforced, not advisory; growth past 2G is slowed hard.

## linux-L3-02-memory-management-deep-q20

```yaml
id: linux-L3-02-memory-management-deep-q20
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "The promise ledger is full"
intent: [learn, polish]
format: case-file
difficulty: 4
tags: [overcommit, commit-limit, incident-response]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Work the incident step by step; each step builds on the one before.

### Scenario

After a hardening change, an ingest service on a 3.8 GiB, swapless host fails
at startup reserving its 2 GiB buffer. The host shows:

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         212        3801          26          28        3699
Swap:              0           0           0
$ grep -E '^Commit' /proc/meminfo
CommitLimit:     2002776 kB
Committed_AS:      28632 kB
```

### Step 1

#### Format

read-the-output

#### Stem

Which pair of lines explains the refusal?

#### Options

- A) `free` and `available`: too little RAM is free for the 2 GiB
- B) `CommitLimit` and the request: 2 GiB exceeds what may be promised
- C) `Committed_AS` and `available`: other processes promised too much
- D) `total` and `Committed_AS`: the kernel reserved half for itself

#### Why not

- A) 3.6 GiB is available; usage is not what is being checked.
- C) Only 28 MB is committed; the limit itself is the ceiling.
- D) CommitLimit is a promise ceiling, not a kernel reservation.

### Step 2

#### Format

command-recall

#### Stem

Which command confirms the overcommit mode that makes `CommitLimit` binding?

### Step 3

#### Format

mcq

#### Stem

The team wants to keep strict accounting. Which change admits the 2 GiB
reservation?

#### Options

- A) Drop the page cache so that MemAvailable rises before the start
- B) Raise `vm.overcommit_ratio` to 80, lifting CommitLimit near 3.1 GiB
- C) Lower `vm.min_free_kbytes` so that the kernel keeps less in reserve
- D) Raise the service cgroup's `memory.max` well above 2 GiB instead

#### Why not

- A) Cache does not count against CommitLimit; nothing changes.
- C) Watermarks are unrelated to commit accounting.
- D) cgroup limits act on usage, not on reservations.

### Answer

1: B
2: `cat /proc/sys/vm/overcommit_memory` (accepted: `sysctl vm.overcommit_memory`)
3: B

### Why

In mode 2 the kernel checks every reservation against `CommitLimit` = swap
+ ratio% of RAM; with no swap and ratio 50 that is 1.9 GiB, below the 2 GiB
request however much memory sits idle. Raising the ratio (or setting
`overcommit_kbytes`, or adding swap) moves the ceiling while keeping the
fail-at-malloc guarantee.

### Handle

In strict mode, resize the ceiling, not the cache.

### Launch

#### Format

debug-snippet

#### Stem

After a hardening change, an ingest service on this swapless host fails at
startup reserving its 2 GiB buffer. The team keeps strict accounting; which
change admits the reservation?

#### Code

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         212        3801          26          28        3699
Swap:              0           0           0
$ grep -E '^Commit' /proc/meminfo
CommitLimit:     2002776 kB
Committed_AS:      28632 kB
$ cat /proc/sys/vm/overcommit_memory
2
```

#### Options

- A) Drop the page cache so that MemAvailable rises before the start
- B) Raise `vm.overcommit_ratio` to 80, lifting CommitLimit near 3.1 GiB
- C) Lower `vm.min_free_kbytes` so that the kernel keeps less in reserve
- D) Raise the service cgroup's `memory.max` well above 2 GiB instead

#### Answer

B

#### Why not

- A) Cache does not count against CommitLimit; nothing changes.
- C) Watermarks are unrelated to commit accounting.
- D) cgroup limits act on usage, not on reservations.

## linux-L3-02-memory-management-deep-q21

```yaml
id: linux-L3-02-memory-management-deep-q21
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Mode one signs anything"
intent: [refresh]
format: predict-run
difficulty: 3
variant-of: linux-L3-02-memory-management-deep-q01
tags: [overcommit, always-mode]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same 3.8 GiB swapless host and `reserve` program, now with
`vm.overcommit_memory = 1`. Type exactly what this prints.

### Code

```
$ ./reserve 8192
```

### Answer

`reserved 8192 MiB`

### Why

Mode 1 never refuses a reservation; the 8 GiB mapping is created because
nothing was touched. Touching more than the host can back would end in an
OOM kill instead of an error return.

### Handle

Mode 1 never says no; the OOM killer answers later.

### Verified-output

```
# echo 1 > /proc/sys/vm/overcommit_memory
$ ./reserve 8192
reserved 8192 MiB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap

### Launch

#### Format

predict-output

#### Stem

Same 3.8 GiB swapless host and `reserve` program (malloc the argument in
MiB, print `reserved N MiB`), now with `vm.overcommit_memory = 1`. What does
this print?

#### Code

```
$ ./reserve 8192
```

#### Options

- A) `reserved 8192 MiB`, then the shell reports `Killed`
- B) `malloc: Cannot allocate memory`, as 8 GiB exceeds RAM
- C) `reserved 8192 MiB`, and the program exits normally
- D) `Segmentation fault`, as no memory backs the pointer

#### Answer

C

#### Why not

- A) Nothing is touched, so no page is faulted in and the OOM killer has
  nothing to answer; a kill needs the memory to be used.
- B) That is mode 0 refusing a request larger than RAM plus swap; mode 1
  skips the check.
- D) The program never dereferences the pointer, and untouched memory is
  backed at first touch, not at malloc.

## linux-L3-02-memory-management-deep-q22

```yaml
id: linux-L3-02-memory-management-deep-q22
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "Huge pages, nowhere"
intent: [refresh]
format: cloze-config
difficulty: 3
variant-of: linux-L3-02-memory-management-deep-q05
tags: [thp, sysfs]
source: https://docs.kernel.org/admin-guide/mm/transhuge.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so THP is disabled for every process, even regions that
call `madvise(MADV_HUGEPAGE)`.

### Config

```
# echo ____ > /sys/kernel/mm/transparent_hugepage/enabled
```

### Answer

`never`

### Why

`never` turns off THP at fault time and khugepaged ignores `MADV_HUGEPAGE`
advice; only an explicit `MADV_COLLAPSE` request can still build huge pages.
The advised region in the verified run got none at all.

### Handle

never overrides even madvise.

### Verified-output

```
# echo never > /sys/kernel/mm/transparent_hugepage/enabled
# cat /sys/kernel/mm/transparent_hugepage/enabled
always madvise [never]
$ ./thp 1
madvise-then-touch: AnonHugePages:         0 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64)

## linux-L3-02-memory-management-deep-q23

```yaml
id: linux-L3-02-memory-management-deep-q23
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "A gigabyte, spelled out"
intent: [refresh, polish]
format: predict-run
difficulty: 3
variant-of: linux-L3-02-memory-management-deep-q17
tags: [cgroup-v2, memory-max, units]
source: https://github.com/torvalds/linux/blob/v6.8/lib/cmdline.c
last-verified: 2026-09-26
status: verified
```

### Stem

Type exactly what the second line prints.

### Code

```
echo 1G > /sys/fs/cgroup/app/memory.max
cat /sys/fs/cgroup/app/memory.max
```

### Answer

`1073741824`

### Why

`G` is 2^30, and the file reports bytes: 1073741824, not `1G` and not
1000000000.

### Handle

G means 2^30 bytes, reported in full.

### Verified-output

```
# echo 1G > /sys/fs/cgroup/app/memory.max
# cat /sys/fs/cgroup/app/memory.max
1073741824
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2

### Launch

#### Format

predict-output

#### Stem

What does the second line print?

#### Code

```
echo 1G > /sys/fs/cgroup/app/memory.max
cat /sys/fs/cgroup/app/memory.max
```

#### Options

- A) `1G`, echoed back as written
- B) `1000000000`, with G read as 10^9
- C) `262144`, counted in 4 KiB pages
- D) `1073741824`, with G read as 2^30

#### Answer

D

#### Why not

- A) The kernel parses the suffix and stores a byte count; reads return
  plain bytes, never the string written.
- B) The suffix parser uses binary multipliers: G is 2^30, not 10^9.
- C) The file reports bytes, not pages; 262144 pages would be the same
  gigabyte in the wrong unit.

## linux-L3-02-memory-management-deep-q24

```yaml
id: linux-L3-02-memory-management-deep-q24
skill: linux
level: L3
lesson: linux-L3-02-memory-management-deep
title: "For the sparse mappers"
intent: [refresh]
format: cloze-config
difficulty: 3
variant-of: linux-L3-02-memory-management-deep-q03
tags: [overcommit, always-mode, sysctl-config]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl file so the kernel grants every reservation, for a
simulation that maps huge sparse arrays it mostly never touches.

### Config

```
# /etc/sysctl.d/60-overcommit.conf
vm.overcommit_memory = ____
```

### Answer

`1`

### Why

Mode 1 skips the overcommit check entirely, which the docs recommend for
sparse-array workloads whose reservations far exceed what they touch.

### Handle

Mode 1 grants every reservation, sparse or not.

### Verified-output

```
# printf "vm.overcommit_memory = 1\n" > /tmp/60-overcommit.conf; sysctl -p /tmp/60-overcommit.conf
vm.overcommit_memory = 1
$ ./reserve 8192
reserved 8192 MiB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap
