---
lesson: linux-L1-02-memory-basics
title: "Memory basics: free & virtual memory"
skill: linux
track: memory
level: L1
status: verified
version-pin: "Linux kernel 6.x"
question-count: 22
schema: 2
updated: 2026-09-25
---

## linux-L1-02-memory-basics-q01

```yaml
id: linux-L1-02-memory-basics-q01
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "The number meant to stay low"
intent: [learn, refresh]
format: mcq
difficulty: 1
tags: [free-command, memfree]
source: https://man7.org/linux/man-pages/man1/free.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

In the output of `free`, what does the `free` column report?

### Options

- A) Memory the kernel holds back for emergency atomic allocations
- B) Memory that applications could still obtain if they asked for it
- C) Memory that processes have released since the most recent boot
- D) Memory given to nothing at all, not even to the page cache

### Answer

D

### Why

`free`'s `free` column is `MemFree` from `/proc/meminfo`: pages the kernel is
using for nothing at all. A healthy Linux box keeps this number *low* on
purpose, because idle RAM is put to work as page cache.

### Why not

- A) Kernel reserves (watermarks) exist but are not what this column shows.
- B) That is the `available` column — obtainable memory includes reclaimable
  cache, not just `free`.
- C) `free` is a snapshot of current state, not a counter since boot.

### Handle

Free means idle; idle RAM is wasted RAM.

## linux-L1-02-memory-basics-q02

```yaml
id: linux-L1-02-memory-basics-q02
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Linux did not eat your RAM"
intent: [learn]
format: mcq
difficulty: 2
tags: [page-cache, buff-cache, reclaim]
source: https://man7.org/linux/man-pages/man1/free.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does the `buff/cache` column of `free` mostly consist of?

### Options

- A) Memory leaked by applications, tracked by the kernel for cleanup later
- B) File data cached in otherwise idle RAM, dropped when programs need it
- C) The kernel's own code and data structures, which can never be reclaimed
- D) Memory that device drivers set aside for DMA transfers during boot time

### Answer

B

### Why

Per free(1), `buff/cache` is `Buffers` plus `Cached` and `SReclaimable` from
`/proc/meminfo`. It is the kernel caching disk contents in RAM that nothing
else wants; under allocation pressure most of it is dropped or written back
and handed to applications.

### Why not

- A) Cache is deliberate and healthy, not a leak — the "Linux ate my RAM"
  misconception.
- C) Unreclaimable kernel memory exists (`SUnreclaim`), but it is not this
  column and it is comparatively small.
- D) DMA/driver reservations are not accounted here.

### Handle

Cache borrows idle RAM and gives it back on demand.

## linux-L1-02-memory-basics-q03

```yaml
id: linux-L1-02-memory-basics-q03
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Room for one more job"
intent: [learn, refresh]
format: read-the-output
difficulty: 2
trap: true
tags: [memavailable, free-command, capacity]
source: https://man7.org/linux/man-pages/man1/free.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

A job that needs 2 GiB of RAM is about to start on this host, which has no
swap. Does it fit?

### Output

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         296        1237          20        2588        3615
Swap:              0           0           0
```

### Options

- A) No: only 1237 MiB is free, so the job is OOM-killed as it starts
- B) Only with swap added, since free plus swap must cover the 2 GiB
- C) Yes: 3615 MiB is available, because clean cache is reclaimed
- D) It cannot be told from `free`; per-process RSS figures are needed

### Answer

C

### Why

`available` is free(1)'s "estimation of how much memory is available for
starting new applications, without swapping" — it counts `free` *plus* the
reclaimable part of the cache. The 2588 MiB of cache here is a file the host
just read; the kernel drops it as the job allocates.

### Why not

- A) Reads the `free` column as capacity — the core misconception; cache is
  reclaimed on demand.
- B) Treats swap as routine spare RAM; nothing here needs it.
- D) Answering exactly this question is why `available` exists.

### Handle

Plan capacity with available; free just counts idle pages.

### Verified-output

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         296        1237          20        2588        3615
Swap:              0           0           0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

### Launch

#### Format

debug-snippet

#### Stem

A job that needs 2 GiB of RAM is about to start on this host, which has no
swap. Does it fit?

#### Code

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         296        1237          20        2588        3615
Swap:              0           0           0
```

#### Options

- A) No: only 1237 MiB is free, so the job is OOM-killed as it starts
- B) Only with swap added, since free plus swap must cover the 2 GiB
- C) Yes: 3615 MiB is available, because clean cache is reclaimed
- D) It cannot be told from `free`; per-process RSS figures are needed

#### Answer

C

#### Why not

- A) Reads the `free` column as capacity — the core misconception; cache is
  reclaimed on demand.
- B) Treats swap as routine spare RAM; nothing here needs it.
- D) Answering exactly this question is why `available` exists.

## linux-L1-02-memory-basics-q04

```yaml
id: linux-L1-02-memory-basics-q04
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Asking the kernel directly"
intent: [refresh]
format: fill-blank
difficulty: 1
tags: [proc-meminfo, memavailable]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to print the kernel's own estimate of memory available for new
applications without swapping.

### Code

```
$ grep ____ /proc/meminfo
```

### Answer

`MemAvailable` (accepted: `MemAvailable:`)

### Why

`/proc/meminfo`'s `MemAvailable` is the kernel-computed estimate that
accounts for reclaimable page cache and slab minus the low watermarks — the
same number `free` shows in its `available` column.

### Handle

free's available column is MemAvailable, straight from the kernel.

### Verified-output

```
$ grep MemAvailable /proc/meminfo
MemAvailable:    3809864 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

## linux-L1-02-memory-basics-q05

```yaml
id: linux-L1-02-memory-basics-q05
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Numbers for humans"
intent: [refresh]
format: command-recall
difficulty: 1
tags: [free-command, cli]
source: https://man7.org/linux/man-pages/man1/free.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command prints total, used, free and available memory in human-readable
units (Gi/Mi)?

### Answer

`free -h` (accepted: `free --human`)

### Why

`-h`/`--human` scales each value to the shortest three-digit unit
automatically; without it `free` prints raw kibibytes, which are hard to
eyeball on multi-GiB machines.

### Handle

-h scales each column to a readable unit.

### Verified-output

```
$ free -h
               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       191Mi       3.7Gi        20Mi        22Mi       3.6Gi
Swap:             0B          0B          0B
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

## linux-L1-02-memory-basics-q06

```yaml
id: linux-L1-02-memory-basics-q06
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Big numbers, no alarm"
intent: [learn, refresh]
format: mcq
difficulty: 2
tags: [vsz, virtual-memory, ps]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does the VSZ value that `ps` reports for a process measure?

### Options

- A) The size of its virtual address space, untouched allocations included
- B) The physical RAM the process occupies right now, excluding its swap
- C) The peak physical memory the process has used since it was started
- D) The process's proportional share of the system-wide page cache pool

### Answer

A

### Why

`ps` documents `vsz` as the virtual memory size of the process (device
mappings excluded). Reserved-but-untouched allocations and file mappings count
in full, which is why VSZ can dwarf physical RAM without anything being wrong.

### Why not

- B) Physical occupancy is RSS — the classic VSZ/RSS swap.
- C) Peak RSS is `VmHWM` in `/proc/<pid>/status`, not VSZ.
- D) Proportional shares are PSS, reported in smaps — not VSZ.

### Handle

VSZ counts promises; RSS counts pages actually in RAM.

## linux-L1-02-memory-basics-q07

```yaml
id: linux-L1-02-memory-basics-q07
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Two gigs on paper"
intent: [learn]
format: predict-run
difficulty: 2
tags: [vsz, rss, demand-paging]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

This program allocates 2 GiB but writes to only the first 256 MiB, then
sleeps. What does `ps -o vsz,rss -p <pid>` report?

### Code

```c
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

int main(void) {
    char *p = malloc(2L << 30);   /* 2 GiB */
    memset(p, 1, 256L << 20);     /* touch 256 MiB */
    pause();
}
```

### Options

- A) VSZ ≈ 2 GiB, RSS ≈ 2 GiB
- B) VSZ ≈ 2 GiB, RSS ≈ 256 MiB
- C) VSZ ≈ 256 MiB, RSS ≈ 256 MiB
- D) VSZ ≈ 2 GiB, RSS ≈ 0 KiB

### Answer

B

### Why

Linux allocates lazily: `malloc` creates a 2 GiB mapping (all of it counts in
VSZ), but physical pages are only assigned on first touch, so only the
256 MiB the `memset` wrote becomes resident (RSS).

### Why not

- A) Assumes `malloc` commits physical memory up front — exactly what
  demand paging avoids.
- C) Assumes VSZ tracks touched memory; VSZ counts the whole mapping.
- D) Pages a process writes are resident in that process; RSS is not limited
  to file-backed memory.

### Handle

Pages become real on first touch, not at malloc.

### Verified-output

```
$ ./l1q07 & sleep 6; ps -o vsz,rss -p $!
   VSZ   RSS
2097968 262624
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

### Launch

#### Format

predict-output

#### Stem

This program allocates 2 GiB but writes to only the first 256 MiB, then
sleeps. What does `ps -o vsz,rss -p <pid>` report?

#### Code

```c
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

int main(void) {
    char *p = malloc(2L << 30);   /* 2 GiB */
    memset(p, 1, 256L << 20);     /* touch 256 MiB */
    pause();
}
```

#### Options

- A) VSZ ≈ 2 GiB, RSS ≈ 2 GiB
- B) VSZ ≈ 2 GiB, RSS ≈ 256 MiB
- C) VSZ ≈ 256 MiB, RSS ≈ 256 MiB
- D) VSZ ≈ 2 GiB, RSS ≈ 0 KiB

#### Answer

B

#### Why not

- A) Assumes `malloc` commits physical memory up front — exactly what
  demand paging avoids.
- C) Assumes VSZ tracks touched memory; VSZ counts the whole mapping.
- D) Pages a process writes are resident in that process; RSS is not limited
  to file-backed memory.

## linux-L1-02-memory-basics-q08

```yaml
id: linux-L1-02-memory-basics-q08
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "More RSS than RAM"
intent: [refresh, polish]
format: critique
difficulty: 2
tags: [rss, shared-memory, accounting]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Summing the RSS of every process on a host gives more than total RAM. Which
teammate's explanation is wrong?

### Explanations

- A) "Shared pages — glibc mapped by hundreds of processes, say — are counted
  in full in every mapper's RSS."
- B) "RSS includes each process's swapped-out pages, so the sum also counts
  memory that is not in RAM at all."
- C) "RSS does no de-duplication; PSS in `/proc/<pid>/smaps` splits each
  shared page across its mappers instead."

### Answer

B

### Why

`ps` defines RSS as the *non-swapped* physical memory a task uses, so swapped
pages leave RSS rather than inflating it. The real cause is A: a shared
library page physically present once is charged to every mapper, which is
the double-count PSS (C) was invented to remove.

### Handle

RSS double-counts shared pages; PSS splits them fairly.

### Launch

#### Format

mcq

#### Stem

Summing the RSS of every process on a host gives more than total RAM. Which
teammate's explanation is wrong?

#### Options

- A) "Shared pages — glibc mapped by hundreds of processes, say — are counted
  in full in every mapper's RSS."
- B) "RSS includes each process's swapped-out pages, so the sum also counts
  memory that is not in RAM at all."
- C) "RSS does no de-duplication; PSS in `/proc/<pid>/smaps` splits each
  shared page across its mappers instead."
- D) "After `fork()`, pages the child has not yet written stay shared, so
  parent and child each count them in full."

#### Answer

B

#### Why not

- A) Correct: a library page physically present once is charged to every
  process that maps it — the main source of the overcount.
- C) Correct: PSS divides each shared page by its number of mappers, which
  is why summing PSS counts each shared page once.
- D) Correct: copy-on-write pages stay shared until written; in a run, a
  parent and its fresh child each showed ~210 MiB RSS for one 200 MiB buffer.

## linux-L1-02-memory-basics-q09


```yaml
id: linux-L1-02-memory-basics-q09
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Freeing memory that was free"
intent: [learn]
format: predict-run
difficulty: 2
trap: true
tags: [drop-caches, page-cache, free-command]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

The host had just read a 1.5 GiB file when this ran. What does the final
`free -h` show, compared to the first?

### Code

```
# free -h
               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       284Mi       2.3Gi        20Mi       1.5Gi       3.5Gi
Swap:             0B          0B          0B
# sync
# echo 3 > /proc/sys/vm/drop_caches
# free -h
```

### Options

- A) `available` rises by about 1.5Gi now that the cache no longer holds it
- B) `used` rises by about 1.5Gi as cache pages pass to running processes
- C) Nothing changes until reboot, since cache drops take effect at boot
- D) `buff/cache` drops to ~22Mi and `free` gains it; `available` barely moves

### Answer

D

### Why

`drop_caches` frees clean page cache (and, with 3, reclaimable slab), moving
those pages from `buff/cache` to `free`. `available` already counted
reclaimable cache, so it moves from 3.5Gi to 3.6Gi — dropping caches
relabels memory, it does not create capacity.

### Why not

- A) The belief that cache is "lost" memory; `available` was already telling
  the truth.
- B) No process memory changes; nothing is reassigned.
- C) The write acts immediately; the next `free` already shows it.

### Handle

Dropping cache moves numbers between columns, not into available.

### Verified-output

```
# free -h
               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       284Mi       2.3Gi        20Mi       1.5Gi       3.5Gi
Swap:             0B          0B          0B
# sync
# echo 3 > /proc/sys/vm/drop_caches
# free -h
               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       197Mi       3.7Gi        20Mi        22Mi       3.6Gi
Swap:             0B          0B          0B
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

### Launch

#### Format

predict-output

#### Stem

The host had just read a 1.5 GiB file when this ran. What does the final
`free -h` show, compared to the first?

#### Code

```
# free -h
               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       284Mi       2.3Gi        20Mi       1.5Gi       3.5Gi
Swap:             0B          0B          0B
# sync
# echo 3 > /proc/sys/vm/drop_caches
# free -h
```

#### Options

- A) `available` rises by about 1.5Gi now that the cache no longer holds it
- B) `used` rises by about 1.5Gi as cache pages pass to running processes
- C) Nothing changes until reboot, since cache drops take effect at boot
- D) `buff/cache` drops to ~22Mi and `free` gains it; `available` barely moves

#### Answer

D

#### Why not

- A) The belief that cache is "lost" memory; `available` was already telling
  the truth.
- B) No process memory changes; nothing is reassigned.
- C) The write acts immediately; the next `free` already shows it.

## linux-L1-02-memory-basics-q10

```yaml
id: linux-L1-02-memory-basics-q10
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Just the two sizes"
intent: [refresh, polish]
format: command-recall
difficulty: 2
tags: [ps, vsz, rss, cli]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command prints just the virtual size and resident set size of the
process with PID 4471?

### Answer

`ps -o vsz,rss -p 4471` (accepted: `ps -p 4471 -o vsz,rss`,
`ps -o vsz=,rss= -p 4471`)

### Why

`ps -o` selects output columns by keyword; `vsz` and `rss` are the standard
format specifiers for virtual and resident size (both in KiB), and `-p`
restricts output to one PID.

### Handle

ps -o picks columns; vsz and rss report KiB.

### Verified-output

```
$ ps -o vsz,rss -p 116
   VSZ   RSS
2098004 262728
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

## linux-L1-02-memory-basics-q11

```yaml
id: linux-L1-02-memory-basics-q11
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Used got redefined"
intent: [refresh, polish]
format: version-shift
difficulty: 2
trap: true
min-version: "procps-ng 4.0.1"
tags: [free-command, used-column]
source: https://man7.org/linux/man-pages/man1/free.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate's runbook says `free`'s `used` equals total minus free minus
buffers and cache. On Ubuntu 24.04 (procps-ng 4.0.4), how is `used` computed?

### Scenario

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         192        3821          20          22        3719
```

### Options

- A) `total - free`, so any cache the kernel keeps counts as used
- B) `total - free - buffers - cache`, exactly as the runbook says
- C) `total - available`: whatever cannot be handed out is used
- D) The sum of resident set sizes over every running process

### Answer

C

### Why

procps-ng 4.0.1 redefined `used` as `total - available`, and free(1) now
reads "Used or unavailable memory (calculated as total - available)". The
output shows it: 3911 − 3719 = 192, while the runbook's formula gives
3911 − 3821 − 22 = 68.

### Why not

- A) The pre-3.3.10 formula that counted cache as used and fueled the "Linux
  ate my RAM" panic.
- B) The procps-ng 3.3.10–4.0.0 definition — correct on older userlands, off by
  whatever cache is not reclaimable on 4.0.1 and later.
- D) RSS sums double-count shared pages and ignore kernel usage.

### Handle

Since procps-ng 4.0.1, used means total minus available.

### Deeper

Why would `used` exceed total − free − buff/cache? — Some of buff/cache
(shmem, busy slab) cannot be reclaimed, so it is unavailable and now counts
as used.

### Launch

#### Format

what-breaks

#### Stem

A teammate's runbook says `free`'s `used` equals total minus free minus
buffers and cache. On Ubuntu 24.04 (procps-ng 4.0.4), how is `used` computed?

#### Scenario

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         192        3821          20          22        3719
```

#### Options

- A) `total - free`, so any cache the kernel keeps counts as used
- B) `total - free - buffers - cache`, exactly as the runbook says
- C) `total - available`: whatever cannot be handed out is used
- D) The sum of resident set sizes over every running process

#### Answer

C

#### Why not

- A) The pre-3.3.10 formula that counted cache as used and fueled the "Linux
  ate my RAM" panic.
- B) The procps-ng 3.3.10–4.0.0 definition — correct on older userlands, off by
  whatever cache is not reclaimable on 4.0.1 and later.
- D) RSS sums double-count shared pages and ignore kernel usage.

## linux-L1-02-memory-basics-q12

```yaml
id: linux-L1-02-memory-basics-q12
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Where the cache hides"
intent: [refresh]
format: fill-blank
difficulty: 2
tags: [proc-meminfo, page-cache]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the command so it also prints the size of the page cache.

### Code

```
$ grep -E '^(MemFree|____)' /proc/meminfo
MemFree:         3913652 kB
```

### Answer

`Cached` (accepted: `Cached:`)

### Why

`Cached` in `/proc/meminfo` is the in-memory cache for files read from disk
(the page cache, which also holds tmpfs/shmem data), excluding
`SwapCached` — the main component of what `free` shows as `buff/cache`.

### Handle

Cached is the page cache, tmpfs included.

### Verified-output

```
$ grep -E '^(MemFree|Cached)' /proc/meminfo
MemFree:         3913652 kB
Cached:            21116 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

## linux-L1-02-memory-basics-q13

```yaml
id: linux-L1-02-memory-basics-q13
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "The gatekeeper reads the wrong column"
intent: [polish]
format: tap-line
difficulty: 2
trap: true
tags: [free-command, memavailable, shell-scripts]
source: https://man7.org/linux/man-pages/man1/free.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

This launch guard refuses a 2 GiB job on a host with 3.6 GiB available. Tap
the line that causes it.

### Code

```
#!/bin/bash
need_mib=$1
read -r _ total used free shared cache avail < <(free -m | grep "^Mem:")
if [ "$free" -ge "$need_mib" ]; then
  echo "ok: ${need_mib} MiB fits"
else
  echo "refuse: only ${free} MiB"
fi
```

### Bug

capacity check against the idle-pages column

### Answer

4

### Why

The guard compares against `free` — pages used for nothing at all — which
stays low on any host that has been reading files. The field to test is
`avail` (free's `available`), which counts reclaimable cache.

### Why not

- Line 3: the `read` splits the `Mem:` row correctly; `avail` is already
  captured, just never used.
- Line 7: the message reports the wrong number, but it only echoes the
  decision line 4 already made.

### Handle

Test the avail column; free stays low on busy hosts.

### Verified-output

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         296        1237          20        2588        3615
Swap:              0           0           0
$ bash /tmp/fits.sh 2048
refuse: only 1237 MiB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

### Launch

#### Format

debug-snippet

#### Stem

This launch guard refuses a 2 GiB job on a host with 3.6 GiB available and
prints `refuse: only 1237 MiB`. What causes the refusal?

#### Code

```
#!/bin/bash
need_mib=$1
read -r _ total used free shared cache avail < <(free -m | grep "^Mem:")
if [ "$free" -ge "$need_mib" ]; then
  echo "ok: ${need_mib} MiB fits"
else
  echo "refuse: only ${free} MiB"
fi
```

#### Options

- A) Line 4 tests `$free`, the idle-pages column, instead of `$avail`
- B) Line 3 runs `read` in a subshell, so `$free` comes back empty
- C) Line 3 shifts the fields by one, so `$free` holds the `used` value
- D) Line 4's `-ge` compares the two numbers as text, not as integers

#### Answer

A

#### Why not

- B) Process substitution keeps `read` in the current shell (a `|` pipe
  would not); the message shows `$free` was set to 1237.
- C) `_` absorbs the `Mem:` label, so the fields line up — 1237 is the
  `free` column, not `used` (296).
- D) Inside `[ ]`, `-ge` is an integer comparison; the numbers are compared
  correctly, it is the column that is wrong.

## linux-L1-02-memory-basics-q14

```yaml
id: linux-L1-02-memory-basics-q14
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "A hundred megs of nothing"
intent: [learn]
format: trace-state
difficulty: 2
trap: true
tags: [rss, demand-paging, malloc]
source: https://man7.org/linux/man-pages/man5/proc_pid_status.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

The program prints its own `VmRSS` (in MiB) after each step. What does the
`?` cell hold?

### Code

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static long rss_mib(void) {
    char line[256]; long kb = -1; FILE *f = fopen("/proc/self/status", "r");
    while (fgets(line, sizeof line, f)) if (sscanf(line, "VmRSS: %ld", &kb) == 1) break;
    fclose(f); return kb / 1024;
}
int main(void) {
    printf("start:                  RSS %ld MiB\n", rss_mib());
    char *p = malloc(100 << 20);
    printf("after malloc(100 MiB):  RSS %ld MiB\n", rss_mib());
    memset(p, 1, 40 << 20);
    printf("after touching 40 MiB:  RSS %ld MiB\n", rss_mib());
    free(p);
    printf("after free():           RSS %ld MiB\n", rss_mib());
    return 0;
}
```

### Frames

| step | event | RSS (MiB) |
| --- | --- | :---: |
| 1 | start | 0 |
| 2 | `malloc(100 MiB)` | ? |
| 3 | `memset` first 40 MiB | 40 |

### Answer

`0`

### Why

`malloc` only reserves address space; no physical page is assigned until the
program writes to it. RSS stays at 0 MiB until the `memset` touches 40 MiB,
and only those 40 MiB become resident.

### Handle

malloc reserves addresses; writing makes pages resident.

### Deeper

What does step 4, after `free()`, show? — 0 MiB: an allocation this large
gets its own `mmap`, and freeing it hands the pages back to the kernel.

### Verified-output

```
$ ./rss
start:                  RSS 0 MiB
after malloc(100 MiB):  RSS 0 MiB
after touching 40 MiB:  RSS 40 MiB
after free():           RSS 0 MiB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), static glibc 2.39 binary

### Launch

#### Format

predict-output

#### Stem

The program prints its own `VmRSS` in MiB: 0 at the start, 40 after the
`memset`. What does it print right after the `malloc`, and why?

#### Code

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static long rss_mib(void) {
    char line[256]; long kb = -1; FILE *f = fopen("/proc/self/status", "r");
    while (fgets(line, sizeof line, f)) if (sscanf(line, "VmRSS: %ld", &kb) == 1) break;
    fclose(f); return kb / 1024;
}
int main(void) {
    printf("start:                  RSS %ld MiB\n", rss_mib());   /* 0 */
    char *p = malloc(100 << 20);
    printf("after malloc(100 MiB):  RSS %ld MiB\n", rss_mib());   /* ? */
    memset(p, 1, 40 << 20);
    printf("after touching 40 MiB:  RSS %ld MiB\n", rss_mib());   /* 40 */
    free(p);
    printf("after free():           RSS %ld MiB\n", rss_mib());
    return 0;
}
```

#### Options

- A) 0 MiB: malloc only reserved addresses; no page has been written yet
- B) 100 MiB: malloc takes physical pages for the whole block up front
- C) 0 MiB: VmRSS counts file-backed pages only, never heap allocations
- D) 100 MiB: new pages must be zeroed, so the kernel maps them all at once

#### Answer

A

#### Why not

- B) Linux assigns physical pages on first touch, not at `malloc`; the run
  printed 0 after it.
- C) VmRSS includes anonymous memory (proc_pid_status(5): RssAnon +
  RssFile + RssShmem) — the 40 after the `memset` is heap memory.
- D) Zeroing happens per page when each page is first faulted in, so an
  untouched block costs no RAM.

## linux-L1-02-memory-basics-q15


```yaml
id: linux-L1-02-memory-basics-q15
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Build a better gatekeeper"
intent: [learn, polish]
format: parsons
difficulty: 2
tags: [memavailable, proc-meminfo, shell-scripts]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

Arrange the lines into a check that says whether a 2 GiB job fits.

### Lines

```
need_mib=2048
avail_kib=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)
avail_mib=$((avail_kib / 1024))
if [ "$avail_mib" -ge "$need_mib" ]; then echo "fits: ${avail_mib} MiB available"; else echo "too big"; fi
```

### Decoys

- `avail_kib=$(awk '/^MemFree:/ {print $2}' /proc/meminfo)` — the belief
  that idle pages are the capacity a new job can use
- `avail_mib=$((avail_kib / 1000))` — the belief that meminfo's `kB` means
  decimal kilobytes

### Answer

in order

### Why

The need is set first, then `MemAvailable` is read (the kernel's estimate
including reclaimable cache), converted from KiB to MiB by dividing by 1024,
and only then compared. Reading `MemFree` would refuse jobs on any host with
a warm cache.

### Handle

Read MemAvailable, divide by 1024, then compare.

### Verified-output

```
$ bash /tmp/fits.sh
fits: 3668 MiB available
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland

### Launch

#### Format

order-steps

#### Stem

Arrange the lines into a check that says whether a 2 GiB job fits.

#### Steps

- A) `avail_mib=$((avail_kib / 1024))`
- B) `else echo "too big"; fi`
- C) `need_mib=2048; avail_kib=$(awk '/^MemAvailable:/ {print $2}' /proc/meminfo)`
- D) `if [ "$avail_mib" -ge "$need_mib" ]; then echo "fits: ${avail_mib} MiB available"`

#### Answer

C, A, D, B

## linux-L1-02-memory-basics-q16

```yaml
id: linux-L1-02-memory-basics-q16
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "The header ate my math"
intent: [polish]
format: min-edit
difficulty: 2
tags: [ps, rss, shell-scripts]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

This helper should print PID 1's resident memory in MiB. Fix it with one
edit.

### Code

```
$ cat /tmp/rssmib.sh
pid=$1
rss=$(ps -o rss -p "$pid")
echo "$((rss / 1024)) MiB"
$ bash /tmp/rssmib.sh 1
/tmp/rssmib.sh: line 3: RSS
 1376: syntax error in expression (error token is "1376")
```

### Expected

```
$ bash /tmp/rssmib.sh 1
1 MiB
```

### Answer

Blank the header: `rss=$(ps -o rss= -p "$pid")`

### Why

`ps -o rss` prints a header line (`RSS`) above the value, so the variable
holds two lines and shell arithmetic chokes. A trailing `=` in the format
(`rss=`) sets an empty header, and with every header empty `ps` prints none.

### Handle

rss= kills the header; scripts want bare numbers.

### Verified-output

```
$ bash /tmp/rssmib.sh 1
/tmp/rssmib.sh: line 3: RSS
 1376: syntax error in expression (error token is "1376")
$ cat /tmp/rssmib.sh
pid=$1
rss=$(ps -o rss= -p "$pid")
echo "$((rss / 1024)) MiB"
$ bash /tmp/rssmib.sh 1
1 MiB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4, bash 5.2)

### Launch

#### Format

fill-blank

#### Stem

This helper should print PID 1's resident memory in MiB. With a plain
`rss` in the blank it fails as shown; fill the blank so it prints `1 MiB`.

#### Code

```
$ cat /tmp/rssmib.sh
pid=$1
rss=$(ps -o ____ -p "$pid")
echo "$((rss / 1024)) MiB"
$ bash /tmp/rssmib.sh 1
/tmp/rssmib.sh: line 3: RSS
 1376: syntax error in expression (error token is "1376")
```

#### Answer

`rss=`

## linux-L1-02-memory-basics-q17

```yaml
id: linux-L1-02-memory-basics-q17
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Refused with room to spare"
intent: [polish]
format: make-it-break
difficulty: 2
tags: [free-command, memavailable, capacity]
source: https://man7.org/linux/man-pages/man1/free.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

This guard was written against a snapshot of a host showing `free` 1237 MiB
and `available` 3615 MiB. Find a job size it wrongly refuses.

### Code

```
fits() {
  local need_mib=$1 free_mib=1237
  if [ "$need_mib" -le "$free_mib" ]; then echo "fits"; else echo "refuse"; fi
}
```

### Goal

Pick a `need_mib` the guard refuses although the host could start the job
without swapping.

### Answer

Any whole number from 1238 to 3615 — above `free` but within `available`.
Examples: `1500`, `2048`, `3615`.

### Why

The guard treats idle pages as the limit, but the kernel will reclaim clean
cache for a new job; every size between the two columns is a false refusal.
Sizes above 3615 MiB are correctly refused.

### Handle

Between free and available lies every false refusal.

### Verified-output

```
$ for n in 1200 1500 2048 3615; do echo "$n: $(fits $n)"; done
1200: fits
1500: refuse
2048: refuse
3615: refuse
```

docker ubuntu:24.04 (bash 5.2), kernel 7.0.14-orbstack

### Launch

#### Format

debug-snippet

#### Stem

This guard was written against a host showing `free` 1237 MiB, `available`
3615 MiB and `total` 3911 MiB. Which call does it wrongly refuse?

#### Code

```
fits() {
  local need_mib=$1 free_mib=1237
  if [ "$need_mib" -le "$free_mib" ]; then echo "fits"; else echo "refuse"; fi
}
```

#### Options

- A) `fits 1237`
- B) `fits 3800`
- C) `fits 2048`
- D) `fits 1200`

#### Answer

C

#### Why not

- A) `-le` includes equality, so 1237 prints `fits` — the boundary is
  handled correctly.
- B) 3800 MiB is above `available`, so the host could not start it
  without swapping; refusing it is right, even though it is under `total`.
- D) 1200 MiB is below both columns; the guard accepts it, as it should.

## linux-L1-02-memory-basics-q18

```yaml
id: linux-L1-02-memory-basics-q18
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Kilobytes, allegedly"
intent: [refresh]
format: predict-run
difficulty: 1
tags: [proc-meminfo, units]
source: https://github.com/torvalds/linux/blob/v6.8/fs/proc/meminfo.c
last-verified: 2026-09-26
status: verified
```

### Stem

A dashboard converts `MemTotal` to bytes. Type exactly what this prints — the
unit label the kernel writes.

### Code

```
awk '/^MemTotal/ {print $3}' /proc/meminfo
```

### Answer

`kB`

### Why

Every size in `/proc/meminfo` carries the label `kB`, but the values are in
units of 1024 bytes: `MemTotal: 4005556 kB` is about 3.8 GiB. Multiplying by
1000 instead of 1024 undercounts by 2.4%.

### Handle

meminfo writes kB and means KiB.

### Verified-output

```
$ awk '/^MemTotal/ {print $3}' /proc/meminfo
kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (mawk)

### Launch

#### Format

predict-output

#### Stem

A dashboard converts `MemTotal` to bytes. Which unit label does this
print — the one the kernel writes?

#### Code

```
awk '/^MemTotal/ {print $3}' /proc/meminfo
```

#### Options

- A) `KiB`
- B) `kB`
- C) `KB`
- D) `kb`

#### Answer

B

#### Why not

- A) Expects the label to match the 1024-byte unit; `fs/proc/meminfo.c`
  writes ` kB` after every size although the unit is 1024 bytes.
- C) Expects the uppercase K often used for 1024-byte kilobytes; the
  kernel writes a lowercase `k`.
- D) Treats unit case as cosmetic; the kernel writes exactly `kB`, so a
  parser matching `kb` finds nothing.

## linux-L1-02-memory-basics-q19

```yaml
id: linux-L1-02-memory-basics-q19
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Pages doing nothing"
intent: [refresh]
format: fill-blank
difficulty: 1
variant-of: linux-L1-02-memory-basics-q04
tags: [proc-meminfo, memfree]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to print the memory the kernel is using for nothing at all —
the source of `free`'s `free` column.

### Code

```
$ grep ____ /proc/meminfo
```

### Answer

`MemFree` (accepted: `MemFree:`)

### Why

`MemFree` counts pages unused by anything, cache included; it is the number
`free` prints under `free` and the wrong one to plan capacity with.

### Handle

MemFree is idle pages only; cache is elsewhere.

### Verified-output

```
$ grep MemFree /proc/meminfo
MemFree:         3914408 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland

## linux-L1-02-memory-basics-q20

```yaml
id: linux-L1-02-memory-basics-q20
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Mebibytes, no rounding"
intent: [refresh]
format: command-recall
difficulty: 1
variant-of: linux-L1-02-memory-basics-q05
tags: [free-command, cli]
source: https://man7.org/linux/man-pages/man1/free.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

A script needs `free`'s numbers as whole mebibytes rather than human-scaled
units. Which command prints them?

### Answer

`free -m` (accepted: `free --mebi`)

### Why

`-m`/`--mebi` fixes every column in MiB, so values stay comparable and
parseable; `-h` picks a different unit per value, which breaks arithmetic.

### Handle

-m fixes one unit; -h is for eyes only.

### Verified-output

```
$ free -m
               total        used        free      shared  buff/cache   available
Mem:            3911         192        3821          20          22        3719
Swap:              0           0           0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

## linux-L1-02-memory-basics-q21

```yaml
id: linux-L1-02-memory-basics-q21
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Reserved, never touched"
intent: [learn]
format: predict-run
difficulty: 2
variant-of: linux-L1-02-memory-basics-q07
tags: [vsz, rss, demand-paging]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

This program allocates 1 GiB and never writes to it. What does
`ps -o vsz,rss -p <pid>` report?

### Code

```c
#include <stdlib.h>
#include <unistd.h>

int main(void) {
    char *p = malloc(1L << 30);   /* 1 GiB, never touched */
    (void)p;
    pause();
}
```

### Options

- A) VSZ ≈ 1 GiB, RSS under 1 MiB
- B) VSZ ≈ 1 GiB, RSS ≈ 1 GiB
- C) VSZ under 1 MiB, RSS under 1 MiB
- D) VSZ ≈ 1 GiB, RSS ≈ 512 MiB

### Answer

A

### Why

The 1 GiB mapping exists, so VSZ counts it; no page was ever written, so
none became resident. RSS holds only the program's own few hundred KiB.

### Why not

- B) Assumes `malloc` makes memory resident up front.
- C) Assumes an untouched allocation does not even count as a mapping.
- D) Imagines a partial pre-fault; Linux faults pages in on first write only.

### Handle

Untouched allocations cost address space, not RAM.

### Verified-output

```
$ ./l1q21 & sleep 3; ps -o vsz,rss -p $!
   VSZ   RSS
1049392  480
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), Ubuntu 24.04 userland (procps-ng 4.0.4)

### Launch

#### Format

predict-output

#### Stem

This program allocates 1 GiB and never writes to it. What does
`ps -o vsz,rss -p <pid>` report?

#### Code

```c
#include <stdlib.h>
#include <unistd.h>

int main(void) {
    char *p = malloc(1L << 30);   /* 1 GiB, never touched */
    (void)p;
    pause();
}
```

#### Options

- A) VSZ ≈ 1 GiB, RSS under 1 MiB
- B) VSZ ≈ 1 GiB, RSS ≈ 1 GiB
- C) VSZ under 1 MiB, RSS under 1 MiB
- D) VSZ ≈ 1 GiB, RSS ≈ 512 MiB

#### Answer

A

#### Why not

- B) Assumes `malloc` makes memory resident up front.
- C) Assumes an untouched allocation does not even count as a mapping.
- D) Imagines a partial pre-fault; Linux faults pages in on first write only.

## linux-L1-02-memory-basics-q22

```yaml
id: linux-L1-02-memory-basics-q22
skill: linux
level: L1
lesson: linux-L1-02-memory-basics
title: "Free really means free"
intent: [polish]
format: trace-state
difficulty: 2
variant-of: linux-L1-02-memory-basics-q14
tags: [rss, malloc, mmap]
source: https://man7.org/linux/man-pages/man3/malloc.3.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same program as before: after 40 MiB of the 100 MiB block were touched, it
calls `free(p)`. What does the `?` cell hold?

### Code

```c
char *p = malloc(100 << 20);
memset(p, 1, 40 << 20);
free(p);
```

### Frames

| step | event | RSS (MiB) |
| --- | --- | :---: |
| 1 | `malloc(100 MiB)` | 0 |
| 2 | `memset` first 40 MiB | 40 |
| 3 | `free(p)` | ? |

### Answer

`0`

### Why

glibc serves allocations above `MMAP_THRESHOLD` (128 kB by default) with a
private anonymous `mmap`, so the block is its own mapping; freeing it gave
the pages straight back to the kernel, and RSS fell to 0 in the run. Small
allocations live in the heap instead, and RSS may not shrink.

### Handle

Big malloc is mmap; freeing it unmaps immediately.

### Verified-output

```
$ ./rss
start:                  RSS 0 MiB
after malloc(100 MiB):  RSS 0 MiB
after touching 40 MiB:  RSS 40 MiB
after free():           RSS 0 MiB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), static glibc 2.39 binary

### Launch

#### Format

predict-output

#### Stem

The same program prints its own `VmRSS` after each step, as commented.
What does it print after `free(p)`, and why?

#### Code

```c
char *p = malloc(100 << 20);   /* RSS 0 MiB  */
memset(p, 1, 40 << 20);        /* RSS 40 MiB */
free(p);                       /* RSS ?      */
```

#### Options

- A) 40 MiB: glibc keeps the freed block in its heap for the next malloc
- B) 0 MiB: free() hands every block back to the kernel, whatever its size
- C) 40 MiB: freed pages stay resident until memory pressure reclaims them
- D) 0 MiB: the block was its own mmap, and free() unmapped it at once

#### Answer

D

#### Why not

- A) That is the fate of small allocations; above `MMAP_THRESHOLD` (128 kB
  by default) glibc uses a private mapping, which `free()` unmaps.
- B) Small allocations stay in the heap and RSS may not shrink; the 0 here
  comes from this block being its own mapping.
- C) Unmapped anonymous pages are released right away — the run printed 0;
  waiting for memory pressure is how page cache behaves.
