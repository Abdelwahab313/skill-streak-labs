---
lesson: linux-L2-03-swap-oom-basics
title: "Swap & OOM basics"
skill: linux
track: memory
level: L2
status: verified
version-pin: "Linux kernel 6.x"
question-count: 21
schema: 2
updated: 2026-09-26
---

## linux-L2-03-swap-oom-basics-q01

```yaml
id: linux-L2-03-swap-oom-basics-q01
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "The knob everyone misquotes"
intent: [learn, refresh]
format: mcq
difficulty: 3
trap: true
tags: [swappiness, reclaim, sysctl]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-25
status: verified
```

### Stem

What does the `vm.swappiness` sysctl actually control?

### Options

- A) The percentage of physical RAM that must be in use before the kernel
  begins moving anonymous pages out to swap
- B) The maximum share of the configured swap space the kernel is permitted
  to fill before reclaim falls back to dropping page cache
- C) The kernel's assumed relative I/O cost of swap versus filesystem paging,
  biasing reclaim between anonymous and file pages
- D) How aggressively the kernel prefetches previously swapped pages back
  into RAM once memory pressure subsides and free pages return

### Answer

C

### Why

Per the vm sysctl docs, swappiness (0–200, default 60) expresses the rough
relative I/O cost of swap versus filesystem paging; at 100 the costs are
assumed equal. It tilts *which* pages reclaim takes — anonymous (to swap) vs
file-backed — not *when* swapping begins.

### Why not

- A) The widespread "swap at X% full" threshold model — no such trigger
  exists; reclaim starts from watermarks, not a fill percentage.
- B) Swap capacity use is bounded by swap size, not by this knob; no
  cache-fallback threshold exists.
- D) Swap-in happens on demand (page fault), not via a tunable prefetcher.

### Handle

Swappiness biases what reclaim evicts, never when swapping starts.

### Deeper

Does `vm.swappiness = 0` disable swap? — No; under real pressure reclaim can
still swap anonymous pages, it just maximally prefers file pages.

## linux-L2-03-swap-oom-basics-q02

```yaml
id: linux-L2-03-swap-oom-basics-q02
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Past one hundred"
intent: [refresh, polish]
format: version-shift
difficulty: 3
trap: true
min-version: "Linux 5.8"
tags: [swappiness, sysctl-config, zram]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-25
status: verified
```

### Stem

A review comment on your zram-swap host config flags the value below as a
typo, "because swappiness caps at 100". Who is right on a 6.x kernel?

### Scenario

```
# roles/zram-swap/files/99-swap.conf
vm.swappiness = 180
```

### Options

- A) The reviewer: sysctl rejects any write above 100 with an
  invalid-argument error, so the role fails at apply time
- B) The reviewer: values above 100 are accepted but silently clamped back
  to 100 the next time reclaim runs
- C) The author: anything above the default already makes reclaim prefer
  swap over file pages, so 180 and 100 behave identically
- D) The author: since kernel 5.8 swappiness ranges 0–200, and values past
  100 declare swap I/O cheaper than file I/O

### Answer

D

### Why

Kernel 5.8 widened `vm.swappiness` from 0–100 to 0–200. 100 marks equal
assumed I/O cost for swap and filesystem paging; higher values tell reclaim
swap is the cheaper of the two — the intended setting when "swap" is
compressed RAM (zram/zswap) rather than a disk.

### Why not

- A) The pre-5.8 range fossilized into folklore; on any ≥5.8 kernel the
  write succeeds.
- B) No clamp exists — the value is honored as the swap-versus-file cost
  bias it encodes.
- C) The bias keeps scaling past the default; if 180 equaled 100 the
  extended range would be pointless.

### Handle

Above 100, swappiness declares swap I/O cheaper than file I/O.

### Deeper

When is a value above 100 actually right? — When swap is compressed RAM
(zram/zswap), genuinely cheaper than re-reading evicted file pages from disk.

### Launch

#### Format

mcq

#### Stem

A review comment flags `vm.swappiness = 180` in your zram-swap host
config as a typo, "because swappiness caps at 100". Who is right on a
6.x kernel?

#### Options

- A) The reviewer: sysctl rejects any write above 100 with an
  invalid-argument error, so the role fails at apply time
- B) The reviewer: values above 100 are accepted but silently clamped back
  to 100 the next time reclaim runs
- C) The author: anything above the default already makes reclaim prefer
  swap over file pages, so 180 and 100 behave identically
- D) The author: since kernel 5.8 swappiness ranges 0–200, and values past
  100 declare swap I/O cheaper than file I/O

#### Answer

D

#### Why not

- A) The pre-5.8 range fossilized into folklore; on any ≥5.8 kernel the
  write succeeds.
- B) No clamp exists — the value is honored as the swap-versus-file cost
  bias it encodes.
- C) The bias keeps scaling past the default; if 180 equaled 100 the
  extended range would be pointless.

## linux-L2-03-swap-oom-basics-q03

```yaml
id: linux-L2-03-swap-oom-basics-q03
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Bringing pages home"
intent: [refresh]
format: command-recall
difficulty: 2
tags: [swapoff, swap-management, cli]
source: https://man7.org/linux/man-pages/man8/swapon.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

Which command deactivates the swap area `/swapfile`, moving its contents
back into RAM?

### Answer

`swapoff /swapfile`

### Why

`swapoff` disables swapping on the named device or file; the kernel must
first fault every page stored there back into memory, which is why it can be
slow — or fail — on a memory-tight host.

### Handle

swapoff must fault every stored page back before returning.

## linux-L2-03-swap-oom-basics-q04

```yaml
id: linux-L2-03-swap-oom-basics-q04
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Swap file, assembly required"
intent: [learn, polish]
format: parsons
difficulty: 3
tags: [swap-file, mkswap, fstab]
source: https://man7.org/linux/man-pages/man8/mkswap.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

Arrange the lines to add a permanent 2 GiB swap file at `/swapfile`.

### Lines

```
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
echo '/swapfile none swap defaults 0 0' >> /etc/fstab
```

### Decoys

- `dd if=/dev/zero of=/swapfile bs=1M count=2048` — the belief that only
  `dd` makes valid swap files; one creation step suffices

### Answer

in order

### Why

The file must exist before anything else; permissions are tightened before
the area holds page contents (`swapon` warns on insecure modes, since swap
can contain any process's memory); `mkswap` must precede `swapon` because
swapon validates the swap signature; the fstab line only needs to land
before the next reboot, so it goes last.

### Handle

Create, lock down, sign, activate; fstab only remembers.

### Verified-output

```
$ mkswap /swapfile
Setting up swapspace version 1, size = 2 GiB (2147479552 bytes)
no label, UUID=da5eee39-73bf-407b-a858-13808972b8ea
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

order-steps

#### Stem

Order the commands that create and activate a 2 GiB swap file at
`/swapfile`.

#### Steps

- A) `mkswap /swapfile`
- B) `swapon /swapfile`
- C) `chmod 600 /swapfile`
- D) `fallocate -l 2G /swapfile`

#### Answer

D, C, A, B

#### Why

The file must exist before anything else. Permissions are tightened before
the area is signed or used, since swap can hold any process's memory
(`mkswap` warns on a 0644 file: "insecure permissions 0644, fix with:
chmod 0600"). `mkswap` writes the signature that `swapon` validates, so it
must come before activation.

## linux-L2-03-swap-oom-basics-q05

```yaml
id: linux-L2-03-swap-oom-basics-q05
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Swap that never leaves"
intent: [learn, polish]
format: mcq
difficulty: 3
tags: [zram, compressed-swap]
source: https://docs.kernel.org/admin-guide/blockdev/zram.html
last-verified: 2026-09-25
status: verified
```

### Stem

When a page is swapped out to a zram device, where does it end up?

### Options

- A) Compressed in a RAM-backed block device — no disk I/O happens at all
- B) Compressed and then written to the disk swap partition to save space
- C) In a reserved area of the CPU cache dedicated to swap acceleration
- D) Deduplicated against identical pages and stored once on the swap disk

### Answer

A

### Why

zram creates a compressed block device *in RAM*; using it as swap trades CPU
(compression) for I/O — swapped pages stay in memory at a fraction of their
size. That is why zram swap remains fast on disk-less or slow-disk machines.

### Why not

- B) Compress-then-write-to-disk describes nothing in zram; a plain disk
  partition stores pages uncompressed.
- C) No such CPU-cache mechanism exists.
- D) Same-value page handling in zram covers trivial patterns, but pages are
  stored in RAM, never on the swap disk.

### Handle

Compressed RAM block device: swap-out becomes compression, not I/O.

### Deeper

Can zram swap absorb more than RAM? — No; compression buys roughly 2–3x
effective space, and pressure past that still ends in OOM.

## linux-L2-03-swap-oom-basics-q06

```yaml
id: linux-L2-03-swap-oom-basics-q06
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Anatomy of a kill line"
intent: [learn, refresh]
format: read-the-output
difficulty: 3
trap: true
tags: [oom-killer, dmesg, anon-rss]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-25
status: verified
```

### Stem

A worker in a 64 MiB memory cgroup died overnight; dmesg holds the record.
How much physical anonymous memory was the bash process using at kill time?

### Output

```
[   67.916906] Memory cgroup out of memory: Killed process 2296 (bash) total-vm:83992kB, anon-rss:65584kB, file-rss:2816kB, shmem-rss:0kB, UID:0 pgtables:192kB oom_score_adj:0
```

### Options

- A) `83992 kB`
- B) `65584 kB`
- C) `2816 kB`
- D) `192 kB`

### Answer

B

### Why

`anon-rss` (65584 kB ≈ 64 MiB — right at the 64 MiB limit) is the
resident anonymous memory: heap and stacks physically in RAM, the number
that measures the process's real claim on memory at kill time.

### Why not

- A) 83992 kB is `total-vm`, the mapped virtual address space — reading it
  as usage is the classic OOM-report misread.
- C) 2816 kB is `file-rss`, resident file-backed pages, not the anonymous
  heap.
- D) 192 kB is `pgtables`, the page-table bookkeeping overhead.

### Handle

anon-rss is the real claim; total-vm is just address space.

### Deeper

Why does the line print `oom_score_adj:0`? — It records the victim-selection
bias in force at kill time; 0 means the badness score was unadjusted.

### Launch

#### Format

debug-snippet

#### Stem

A worker in a 64 MiB memory cgroup died overnight; dmesg holds the record.
How much physical anonymous memory was the bash process using at kill time?

#### Code

```
[   67.916906] Memory cgroup out of memory: Killed process 2296 (bash) total-vm:83992kB, anon-rss:65584kB, file-rss:2816kB, shmem-rss:0kB, UID:0 pgtables:192kB oom_score_adj:0
```

#### Options

- A) `83992 kB`
- B) `65584 kB`
- C) `2816 kB`
- D) `192 kB`

#### Answer

B

#### Why not

- A) 83992 kB is `total-vm`, the mapped virtual address space — reading it
  as usage is the classic OOM-report misread.
- C) 2816 kB is `file-rss`, resident file-backed pages, not the anonymous
  heap.
- D) 192 kB is `pgtables`, the page-table bookkeeping overhead.

## linux-L2-03-swap-oom-basics-q07

```yaml
id: linux-L2-03-swap-oom-basics-q07
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Three a.m., process gone"
intent: [learn, polish]
format: case-file
difficulty: 3
tags: [oom-killer, cgroup-limits, incident-response]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-25
status: verified
```

### Stem

Work the incident step by step; each step builds on the evidence from the
previous one.

### Scenario

A 03:07 page: the batch worker on a host is gone. Its service cgroup has
`memory.max` = 64 MiB and runs several bash workers. dmesg on the host shows:

```
[   67.916906] Memory cgroup out of memory: Killed process 2296 (bash) total-vm:83992kB, anon-rss:65584kB, file-rss:2816kB, shmem-rss:0kB, UID:0 pgtables:192kB oom_score_adj:0
```

### Step 1

#### Format

read-the-output

#### Stem

What does this line establish about the kill?

#### Options

- A) Host-wide exhaustion: the machine itself had no free pages left to
  hand out
- B) A cgroup memory limit was hit; the host as a whole may have had plenty
  of free RAM
- C) The process tripped its RLIMIT_AS address-space cap and the kernel
  enforced it
- D) Swap filled completely, which forces a kill on the next major page
  fault

#### Why not

- A) A global kill opens with "Out of memory:"; "Memory cgroup out of
  memory" names the memcg constraint.
- C) rlimits fail allocations with ENOMEM inside the process; they never
  summon the OOM killer.
- D) Full swap alone does not force kills; reclaim keeps working on file
  pages first.

### Step 2

#### Format

command-recall

#### Stem

You suspect the box is also biased against swapping. Which command prints
the sysctl that controls reclaim's swap-versus-file bias?

### Step 3

#### Format

mcq

#### Stem

`anon-rss` was ~64 MiB against a 64 MiB limit: steady state barely fits.
Which change fixes the 03:00 kill rather than relocating it?

#### Options

- A) Set `oom_score_adj` to -1000 on the worker so the killer is forced to
  choose elsewhere
- B) Raise `vm.swappiness` to 200 so reclaim pushes the worker's heap out
  ahead of file pages
- C) Raise the cgroup memory limit — or shrink the heap — so steady state
  fits with headroom
- D) Restart the worker on a nightly timer so its memory never reaches the
  limit by 03:00

#### Why not

- A) Exemption relocates the kill onto a sibling; the pressure is untouched.
- B) Changes which pages go first; the limit still binds with no headroom.
- D) Masks the symptom on a schedule; any faster growth still hits the
  limit.

### Step 4

#### Format

what-breaks

#### Scenario

Instead, a teammate sets `oom_score_adj = -1000` on the main worker. The
next 03:00 pressure event arrives.

#### Options

- A) The killer skips the worker and takes a sibling process in the same
  cgroup, relocating the damage
- B) The exemption also pins the worker's pages in RAM, so its heap becomes
  effectively mlocked
- C) The write is rejected outright, since lowering the value below zero
  needs a capability root lacks
- D) Nothing changes: the adjustment only breaks ties between otherwise
  equally sized victims

#### Why not

- B) oom_score_adj only steers victim choice; it has no effect on reclaim or
  page residency.
- C) Root holds CAP_SYS_RESOURCE; the write succeeds (verified on this
  lesson's toolchain).
- D) -1000 is an absolute exemption, not a tiebreaker weight.

### Answer

1: B
2: `sysctl vm.swappiness` (accepted: `cat /proc/sys/vm/swappiness`)
3: C
4: A

### Why

The kill line names its constraint: "Memory cgroup out of memory" means the
box, not the host, ran dry. With anon-rss at ~64 MiB against a 64 MiB
`memory.max`, steady state simply does not fit, so only resizing the box (or
the heap) removes the trigger. Re-aiming the killer with `oom_score_adj`
relocates the damage: exempt processes are skipped and siblings die instead.

### Handle

Name the constraint first; fix the box, not the victim.

### Deeper

The host had free RAM — why didn't the worker swap instead of dying? — With
no swap usable by that cgroup, anonymous pages are unreclaimable; OOM is the
only relief left.

### Launch

#### Format

debug-snippet

#### Stem

A batch worker in a cgroup with `memory.max` = 64 MiB was killed at 03:07;
its kill line is below. Which change fixes the kill rather than relocating
it?

#### Code

```
[   67.916906] Memory cgroup out of memory: Killed process 2296 (bash) total-vm:83992kB, anon-rss:65584kB, file-rss:2816kB, shmem-rss:0kB, UID:0 pgtables:192kB oom_score_adj:0
```

#### Options

- A) Set `oom_score_adj` to -1000 on the worker so the killer is forced to
  choose elsewhere
- B) Raise `vm.swappiness` to 200 so reclaim pushes the worker's heap out
  ahead of file pages
- C) Raise the cgroup memory limit — or shrink the heap — so steady state
  fits with headroom
- D) Restart the worker on a nightly timer so its memory never reaches the
  limit by 03:00

#### Answer

C

#### Why not

- A) Exemption relocates the kill onto a sibling; the pressure is untouched.
- B) Changes which pages go first; the limit still binds with no headroom.
- D) Masks the symptom on a schedule; any faster growth still hits the
  limit.

## linux-L2-03-swap-oom-basics-q08

```yaml
id: linux-L2-03-swap-oom-basics-q08
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Off the killer's menu"
intent: [refresh, polish]
format: fill-blank
difficulty: 3
tags: [oom-score-adj, proc]
source: https://man7.org/linux/man-pages/man5/proc_pid_oom_score_adj.5.html
last-verified: 2026-09-25
status: verified
```

### Stem

Fill the blank to exempt process 1234 from the OOM killer entirely.

### Code

```
# echo ____ > /proc/1234/oom_score_adj
```

### Answer

`-1000`

### Why

`oom_score_adj` ranges from -1000 to +1000 and is added to the process's
badness score; -1000 (`OOM_SCORE_ADJ_MIN`) disables OOM killing for the
process outright. Use sparingly — an exempt memory hog forces the killer
onto innocent processes.

### Handle

Exemption frees no memory; someone else gets killed instead.

### Verified-output

```
# echo -1000 > /proc/self/oom_score_adj
# cat /proc/self/oom_score_adj
-1000
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

## linux-L2-03-swap-oom-basics-q09

```yaml
id: linux-L2-03-swap-oom-basics-q09
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Stopping the swapping, harder"
intent: [refresh, polish]
format: review-diff
difficulty: 3
trap: true
tags: [swapoff, incident-response, oom]
source: https://man7.org/linux/man-pages/man8/swapon.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

A teammate PRs this change to the memory-pressure runbook. The target hosts
typically sit at 3 GiB of swap used with about 2 GiB of free RAM. Which line
do you block, with which comment?

### Diff

```diff
--- a/runbooks/memory-pressure.sh
+++ b/runbooks/memory-pressure.sh
@@ -1,3 +1,6 @@
 #!/bin/bash
 # First response: host swapping heavily, services degraded
 systemctl restart app-worker
+# Stop the thrashing at the source
+swapoff -a
+echo "swap disabled" | tee -a /var/log/incident.log
```

### Comments

- A) `tee -a` into /var/log needs root; without sudo the log write fails
  silently and the incident timeline loses this entry
- B) Restarting the worker before capturing /proc/meminfo, vmstat, and the
  cgroup's memory.stat destroys the evidence of what was consuming memory
- C) With swap heavily used and RAM already tight, this faults every swapped
  page back at once — a reclaim storm, long stalls, likely OOM kills
- D) The `-a` covers only areas listed in /etc/fstab, so runtime-added swap
  survives and the script reports success it has not earned

### Answer

line 8, C

### Why

Deactivating swap requires relocating everything stored in it into RAM. With
3 GiB to bring home and 2 GiB free, the kernel must evict file cache and
reclaim hard to make room; the operation is slow, hurts latency, and can
trigger the OOM killer mid-incident — the opposite of stabilizing. Fix
pressure first (kill or restart the offender), not the symptom.

### Why not

- A) Real nit, wrong severity — a lost log line does not endanger the host;
  runbooks run as root anyway.
- B) Defensible process feedback, but it does not name the change that can
  take the host down.
- D) Misreads `-a`: swapoff disables everything in /proc/swaps, not only
  fstab entries — and "too little coverage" is not this script's danger.

### Handle

Swap in use is live memory; swapoff must relocate it.

### Deeper

When is `swapoff -a` the right move? — After pressure is resolved and free
RAM comfortably exceeds the swap still in use.

### Launch

#### Format

debug-snippet

#### Stem

A teammate PRs this change to the memory-pressure runbook; target hosts
sit at 3 GiB of swap used with about 2 GiB of free RAM. Which review
comment names the reason to block it?

#### Code

```diff
--- a/runbooks/memory-pressure.sh
+++ b/runbooks/memory-pressure.sh
@@ -1,3 +1,6 @@
 #!/bin/bash
 # First response: host swapping heavily, services degraded
 systemctl restart app-worker
+# Stop the thrashing at the source
+swapoff -a
+echo "swap disabled" | tee -a /var/log/incident.log
```

#### Options

- A) `tee -a` into /var/log needs root; without sudo the log write fails
  silently and the incident timeline loses this entry
- B) Restarting the worker before capturing /proc/meminfo, vmstat, and the
  cgroup's memory.stat destroys the evidence of what was consuming memory
- C) With swap heavily used and RAM already tight, this faults every swapped
  page back at once — a reclaim storm, long stalls, likely OOM kills
- D) The `-a` covers only areas listed in /etc/fstab, so runtime-added swap
  survives and the script reports success it has not earned

#### Answer

C

#### Why not

- A) Real nit, wrong severity — a lost log line does not endanger the host;
  runbooks run as root anyway.
- B) Defensible process feedback, but it does not name the change that can
  take the host down.
- D) Misreads `-a`: swapoff disables everything in /proc/swaps, not only
  fstab entries — and "too little coverage" is not this script's danger.

## linux-L2-03-swap-oom-basics-q10

```yaml
id: linux-L2-03-swap-oom-basics-q10
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Pecking order for cold pages"
intent: [learn, refresh]
format: mcq
difficulty: 2
tags: [swap-priority, zram]
source: https://man7.org/linux/man-pages/man2/swapon.2.html
last-verified: 2026-09-25
status: verified
```

### Stem

A host has two active swap areas: `/dev/zram0` at priority 100 and
`/dev/sda2` at priority -2. Where do newly swapped-out pages go?

### Options

- A) To `/dev/zram0` until it fills — pages are allocated from the
  highest-priority area first
- B) To `/dev/sda2` first, because negative priorities mark the kernel's
  preferred default area
- C) Split evenly across both areas in round-robin fashion, regardless of
  their priority values
- D) To whichever area currently reports the most free space remaining at
  swap-out time

### Answer

A

### Why

Per `swapon`, swap pages are allocated from the highest-priority area first;
lower-priority areas are used only when higher ones fill. Giving fast zram a
high priority and the disk a low one creates a tiered swap: RAM-speed first,
disk overflow second.

### Why not

- B) Negative numbers are *lower* priority — kernel-assigned defaults are
  negative precisely to rank below explicitly prioritized areas.
- C) Round-robin happens only *between areas of equal priority*.
- D) Free space never drives the choice; priority does.

### Handle

Highest priority drains first; equals round-robin; negatives are defaults.

### Deeper

Why are kernel-assigned priorities negative? — So any explicitly configured
priority (0 or higher) outranks areas nobody prioritized.

## linux-L2-03-swap-oom-basics-q11

```yaml
id: linux-L2-03-swap-oom-basics-q11
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Is swap even on"
intent: [learn, refresh]
format: command-recall
difficulty: 2
tags: [swapon, swap-status, cli]
source: https://man7.org/linux/man-pages/man8/swapon.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

Which command lists the active swap areas with their type, size, usage and
priority?

### Answer

`swapon --show` (accepted: `swapon -s`, `cat /proc/swaps`)

### Why

`swapon --show` prints a table (NAME, TYPE, SIZE, USED, PRIO) of everything
currently registered as swap — the first check when asking "is swap even on,
and which device is absorbing it?"

### Handle

One table: name, type, size, used, priority.

### Verified-output

```
$ swapon --show
NAME       TYPE       SIZE USED  PRIO
/dev/zram0 partition  7.8G   0B 32767
/dev/loop0 partition 1024M   0B     1
/dev/loop1 partition   64M   0B    -2
/dev/loop2 partition   64M   0B    -3
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

## linux-L2-03-swap-oom-basics-q12

```yaml
id: linux-L2-03-swap-oom-basics-q12
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "The missing signature"
intent: [learn, refresh]
format: debug-snippet
difficulty: 2
tags: [mkswap, swapon, troubleshooting]
source: https://man7.org/linux/man-pages/man8/mkswap.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

Activating a freshly created swap file fails. What is the bug?

### Code

```
# fallocate -l 2G /swapfile
# chmod 600 /swapfile
# swapon /swapfile
swapon: /swapfile: read swap header failed
```

### Options

- A) `fallocate` cannot create usable swap files; only a `dd`-written file
  has real blocks behind it
- B) The file was never initialized with `mkswap`, so it carries no swap
  signature for `swapon` to read
- C) The permissions are wrong — swap files must be mode 0400, and anything
  looser fails the header check
- D) Swap files must be listed in `/etc/fstab` before `swapon` can activate
  them by explicit path

### Answer

B

### Why

`swapon` validates the swap header that `mkswap` writes; a raw zeroed file
has none, hence "read swap header failed". Run `mkswap /swapfile`, then
`swapon` succeeds.

### Why not

- A) `fallocate` is fine on most filesystems (on some, e.g. older XFS/btrfs
  setups, `dd` is advised to avoid holes — but that yields a different
  failure, not a missing header).
- C) 0600 is exactly what `swapon` wants; permission problems produce a
  warning, not a header error.
- D) fstab controls boot-time activation; manual `swapon` never consults it.

### Handle

swapon trusts only areas mkswap has signed.

### Verified-output

```
# fallocate -l 2G /swapfile && chmod 600 /swapfile && swapon /swapfile
swapon: /swapfile: read swap header failed
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

## linux-L2-03-swap-oom-basics-q13

```yaml
id: linux-L2-03-swap-oom-basics-q13
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "No clamping at the border"
intent: [learn, refresh]
format: trace-state
difficulty: 3
trap: true
tags: [oom-score-adj, proc, error-handling]
source: https://github.com/torvalds/linux/blob/v6.8/fs/proc/base.c
last-verified: 2026-09-25
status: verified
```

### Stem

Trace the value of `oom_score_adj` through these writes. What does the `?`
cell hold?

### Code

```
# cat /proc/self/oom_score_adj
# echo 500 > /proc/self/oom_score_adj
# echo 1001 > /proc/self/oom_score_adj
# cat /proc/self/oom_score_adj
```

### Frames

| step | write attempted | oom_score_adj after |
| --- | --- | :---: |
| 1 | (none — initial) | 0 |
| 2 | `echo 500` | 500 |
| 3 | `echo 1001` | ? |

### Answer

`500`

### Why

The valid range is -1000 to +1000; a write outside it fails whole with
`Invalid argument` rather than being clamped to the nearest bound, so the
previous value — 500 — persists untouched.

### Handle

Out-of-range writes fail whole; nothing clamps, nothing changes.

### Verified-output

```
# cat /proc/self/oom_score_adj
0
# echo 500 > /proc/self/oom_score_adj
# cat /proc/self/oom_score_adj
500
# echo 1001 > /proc/self/oom_score_adj
bash: line 1: echo: write error: Invalid argument
# cat /proc/self/oom_score_adj
500
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

In one root shell whose `oom_score_adj` starts at 0, you run these
commands. What do the last two produce?

#### Code

```
# echo 500 > /proc/self/oom_score_adj
# echo 1001 > /proc/self/oom_score_adj
# cat /proc/self/oom_score_adj
```

#### Options

- A) An `Invalid argument` error; `cat` then prints `500`
- B) No error; `cat` prints `1000`, clamped to the maximum
- C) No error; `cat` prints `1001`, stored as written
- D) An `Invalid argument` error; `cat` then prints `0`

#### Answer

A

#### Why not

- B) Nothing clamps: an out-of-range write fails whole, so no value lands
  at the bound.
- C) The valid range is -1000 to +1000; the kernel checks it and rejects
  1001.
- D) A rejected write changes nothing; the value does not fall back to its
  default.

## linux-L2-03-swap-oom-basics-q14

```yaml
id: linux-L2-03-swap-oom-basics-q14
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "The activation that wasn't"
intent: [refresh, polish]
format: tap-line
difficulty: 3
tags: [swapon, fstab, shell-scripts]
source: https://man7.org/linux/man-pages/man8/swapon.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

This provisioning script exits 0, yet `/proc/swaps` stays empty. Tap the
line that causes it.

### Code

```
#!/bin/bash
set -e
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon -a
echo '/swapfile none swap defaults 0 0' >> /etc/fstab
```

### Bug

silent no-op — nothing is ever activated

### Answer

6

### Why

`swapon -a` activates the areas listed in fstab *at the moment it runs*; the
`/swapfile` entry is appended one line later, so `-a` finds nothing, exits 0
under `set -e`, and the script reports success with swap still off. Use
`swapon /swapfile` there, or move the fstab append before it.

### Why not

- Line 7: the fstab append looks misplaced, but the entry itself is correct
  and boot-time activation works; the defect is what ran before it.
- Line 3: the only-`dd`-makes-swap-files belief; `fallocate` is fine on
  ext4, and `mkswap` on line 5 succeeds.

### Handle

swapon -a reads fstab; unlisted swap stays off.

### Verified-output

```
# fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon -a; echo "rc=$?"
rc=0
# grep /swapfile /proc/swaps; echo "grep-rc=$?"
grep-rc=1
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

This provisioning script exits 0, yet `/proc/swaps` stays empty. What is
the bug?

#### Code

```
#!/bin/bash
set -e
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon -a
echo '/swapfile none swap defaults 0 0' >> /etc/fstab
```

#### Options

- A) Line 2: `set -e` swallows the `swapon` error, which is why the
  script still exits 0
- B) Line 3: `fallocate` leaves unwritten extents, which the kernel
  will not use for swap
- C) Line 6: `swapon -a` reads fstab before the entry exists, so it
  activates nothing
- D) Line 7: the fstab entry needs `sw` rather than `defaults` to be
  picked up

#### Answer

C

#### Why not

- A) `set -e` aborts with a non-zero status on a failing command; the run
  returned 0 because `swapon -a` succeeded with nothing to do.
- B) A file swapon cannot use is rejected with an error; here it was never
  even tried, and `mkswap` on line 5 succeeds.
- D) swapon(8): `-a` activates every fstab swap entry except those marked
  `noauto`; `defaults` qualifies.

## linux-L2-03-swap-oom-basics-q15

```yaml
id: linux-L2-03-swap-oom-basics-q15
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "One missing equals sign"
intent: [learn, polish]
format: min-edit
difficulty: 2
tags: [sysctl-config, swappiness, troubleshooting]
source: https://man7.org/linux/man-pages/man5/sysctl.conf.5.html
last-verified: 2026-09-25
status: verified
```

### Stem

The config PR shipped, the pipeline stayed green, yet every host still runs
its old swappiness. Fix the file with one edit.

### Code

```
# cat /etc/sysctl.d/99-swap.conf
vm.swappiness 100
# sysctl -p /etc/sysctl.d/99-swap.conf
sysctl: /etc/sysctl.d/99-swap.conf(1): invalid syntax, continuing...
```

### Expected

```
# sysctl -p /etc/sysctl.d/99-swap.conf
vm.swappiness = 100
```

### Answer

Insert the equals sign: `vm.swappiness = 100` (accepted:
`vm.swappiness=100`)

### Why

sysctl.conf syntax is `token = value`; without the `=` the line is invalid.
The sting is in the failure mode: `sysctl -p` prints "invalid syntax,
continuing..." to stderr and still exits 0, so a green pipeline proves
nothing about the setting being applied.

### Handle

sysctl -p skips bad lines and still exits zero.

### Verified-output

```
# printf "vm.swappiness 100\n" > /etc/sysctl.d/99-swap.conf
# sysctl -p /etc/sysctl.d/99-swap.conf; echo "rc=$?"
sysctl: /etc/sysctl.d/99-swap.conf(1): invalid syntax, continuing...
rc=0
# printf "vm.swappiness = 100\n" > /etc/sysctl.d/99-swap.conf
# sysctl -p /etc/sysctl.d/99-swap.conf; echo "rc=$?"
vm.swappiness = 100
rc=0
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

fill-blank

#### Stem

`sysctl -p` on this file prints `invalid syntax, continuing...` yet exits
0, so every host keeps its old swappiness. Fill the blank to fix the line.

#### Code

```
# /etc/sysctl.d/99-swap.conf
vm.swappiness ____ 100
```

#### Answer

`=`

## linux-L2-03-swap-oom-basics-q16

```yaml
id: linux-L2-03-swap-oom-basics-q16
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Too small to swap"
intent: [learn, polish]
format: make-it-break
difficulty: 3
tags: [mkswap, swap-file, limits]
source: https://man7.org/linux/man-pages/man8/mkswap.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

A teammate's helper takes the swap size as its only argument. Find an input
that defeats it.

### Code

```
add_swap() {
  fallocate -l "$1" /swapfile &&
  chmod 600 /swapfile &&
  mkswap /swapfile &&
  swapon /swapfile
}
```

### Goal

Choose an argument that makes the run fail at the `mkswap` step (not at
`fallocate`).

### Answer

Any size below 40 KiB — mkswap requires at least 10 pages (4 KiB pages on
this toolchain), so `fallocate` accepts the size but `mkswap` rejects the
area. Examples: `16K`, `4K`, `39K`.

### Why

mkswap validates a 10-page minimum before writing anything: the first page
is consumed by the swap signature itself, and an area that cannot hold the
header plus a useful number of pages is refused outright.

### Handle

mkswap refuses areas smaller than ten pages.

### Verified-output

```
# fallocate -l 16K /swapfile && chmod 600 /swapfile && mkswap /swapfile; echo "rc=$?"
mkswap: error: swap area needs to be at least 40 KiB
rc=1
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

A teammate's helper takes the swap size as its only argument. Which
argument makes the run fail at the `mkswap` step, not at `fallocate`?

#### Code

```
add_swap() {
  fallocate -l "$1" /swapfile &&
  chmod 600 /swapfile &&
  mkswap /swapfile &&
  swapon /swapfile
}
```

#### Options

- A) `64K`
- B) `16K`
- C) `0K`
- D) `40K`

#### Answer

B

#### Why not

- A) 64 KiB clears mkswap's minimum of ten 4 KiB pages (40 KiB), so
  mkswap succeeds.
- C) `fallocate` itself rejects a zero length ("invalid length value
  specified"), so the run never reaches mkswap.
- D) The minimum is inclusive: exactly 40 KiB is ten pages, and mkswap
  accepts it.

## linux-L2-03-swap-oom-basics-q17

```yaml
id: linux-L2-03-swap-oom-basics-q17
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Signed but never activated"
intent: [refresh, polish]
format: predict-run
difficulty: 3
trap: true
tags: [swapoff, mkswap, error-handling]
source: https://man7.org/linux/man-pages/man2/swapon.2.html
last-verified: 2026-09-25
status: verified
```

### Stem

Type exactly what the second line prints.

### Code

```
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile > /dev/null
swapoff /swapfile
```

### Answer

`swapoff: /swapfile: swapoff failed: Invalid argument` (accepted: any answer
stating swapoff fails with `Invalid argument` because the area is not
active)

### Why

`swapoff` operates on *active* swap areas — the ones the kernel lists in
/proc/swaps. A file that mkswap has signed but swapon never activated is not
among them, so the syscall returns EINVAL. Cleanup scripts that assume
swapoff is idempotent break here; check first or tolerate the error.

### Handle

swapoff needs an active area, not just a signed one.

### Deeper

How do scripts make swapoff safe to re-run? — Check `/proc/swaps` (or
`swapon --show`) before calling it, or tolerate the EINVAL explicitly.

### Verified-output

```
# fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile > /dev/null && swapoff /swapfile; echo "rc=$?"
swapoff: /swapfile: swapoff failed: Invalid argument
rc=4
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

The file is signed by `mkswap` but never activated. What does the second
line print?

#### Code

```
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile > /dev/null
swapoff /swapfile
```

#### Options

- A) `swapoff: /swapfile: swapoff failed: No such file or directory`
- B) `swapoff: /swapfile: swapoff failed: Device or resource busy`
- C) Nothing: swapoff on an inactive area is a silent no-op
- D) `swapoff: /swapfile: swapoff failed: Invalid argument`

#### Answer

D

#### Why not

- A) swapon(2): ENOENT means the path does not exist; `/swapfile` was
  just created.
- B) swapon(2) lists EBUSY for `swapon()` on a path already in use as
  swap; this area was never activated.
- C) Assumes swapoff is idempotent; the syscall returns EINVAL for a path
  that is not currently a swap area, and swapoff reports it.

## linux-L2-03-swap-oom-basics-q18

```yaml
id: linux-L2-03-swap-oom-basics-q18
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Two hundred is the ceiling"
intent: [polish]
format: predict-run
difficulty: 3
trap: true
variant-of: linux-L2-03-swap-oom-basics-q02
tags: [swappiness, sysctl, error-handling]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-25
status: verified
```

### Stem

The range grew once already — does it stretch further? Type exactly what
this prints.

### Code

```
sysctl vm.swappiness=250
```

### Answer

`sysctl: setting key "vm.swappiness": Invalid argument` (accepted: any
answer stating the write is rejected with `Invalid argument`)

### Why

The post-5.8 range is 0–200, a hard bound, not a soft default: the kernel
rejects anything above it with EINVAL and the previous value survives
unchanged. Knowing 180 is legal must not slide into assuming any large
number is.

### Handle

The range grew to 200, not to infinity.

### Verified-output

```
# sysctl vm.swappiness=250; echo "rc=$?"
sysctl: setting key "vm.swappiness": Invalid argument
rc=1
# cat /proc/sys/vm/swappiness
20
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

The swappiness range already grew once, in kernel 5.8. What does this
print on a 6.x kernel?

#### Code

```
sysctl vm.swappiness=250
```

#### Options

- A) `vm.swappiness = 250`, the new value accepted
- B) `vm.swappiness = 200`, clamped to the range's top
- C) `vm.swappiness = 100`, clamped to the old ceiling
- D) `sysctl: setting key "vm.swappiness": Invalid argument`

#### Answer

D

#### Why not

- A) The post-5.8 range is 0–200; 250 lies outside it and is rejected.
- B) Nothing clamps; the out-of-range write fails with EINVAL and the old
  value stays.
- C) 100 was the ceiling before 5.8; on 6.x an out-of-range write is
  rejected, not clamped.

## linux-L2-03-swap-oom-basics-q19

```yaml
id: linux-L2-03-swap-oom-basics-q19
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "The sibling's kill line"
intent: [refresh]
format: read-the-output
difficulty: 2
variant-of: linux-L2-03-swap-oom-basics-q06
tags: [oom-killer, dmesg, file-rss]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-25
status: verified
```

### Stem

The sibling worker died in the same event. How much resident file-backed
memory did it hold at kill time?

### Output

```
[   68.177256] Memory cgroup out of memory: Killed process 2298 (bash) total-vm:83992kB, anon-rss:65464kB, file-rss:2816kB, shmem-rss:0kB, UID:0 pgtables:192kB oom_score_adj:0
```

### Options

- A) `83992 kB`
- B) `65464 kB`
- C) `192 kB`
- D) `2816 kB`

### Answer

D

### Why

`file-rss` (2816 kB) counts resident file-backed pages — the binary, mapped
libraries and files — a separate claim from the anonymous heap, and usually
the cheapest to reclaim since clean file pages can simply be dropped.

### Why not

- A) 83992 kB is `total-vm`, the mapped virtual address space.
- B) 65464 kB is `anon-rss` — the heap, the answer to the *other* question.
- C) 192 kB is `pgtables`, the page-table bookkeeping overhead.

### Handle

file-rss counts resident file-backed pages, not the heap.

### Verified-output

```
[   68.177256] Memory cgroup out of memory: Killed process 2298 (bash) total-vm:83992kB, anon-rss:65464kB, file-rss:2816kB, shmem-rss:0kB, UID:0 pgtables:192kB oom_score_adj:0
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

A sibling worker died in the same cgroup OOM event. How much resident
file-backed memory did it hold at kill time?

#### Code

```
[   68.177256] Memory cgroup out of memory: Killed process 2298 (bash) total-vm:83992kB, anon-rss:65464kB, file-rss:2816kB, shmem-rss:0kB, UID:0 pgtables:192kB oom_score_adj:0
```

#### Options

- A) `83992 kB`
- B) `2816 kB`
- C) `192 kB`
- D) `65464 kB`

#### Answer

B

#### Why not

- A) 83992 kB is `total-vm`, the mapped virtual address space.
- C) 192 kB is `pgtables`, the page-table bookkeeping overhead.
- D) 65464 kB is `anon-rss` — the heap, the answer to a different
  question.

## linux-L2-03-swap-oom-basics-q20

```yaml
id: linux-L2-03-swap-oom-basics-q20
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "First against the wall"
intent: [refresh, polish]
format: fill-blank
difficulty: 2
variant-of: linux-L2-03-swap-oom-basics-q08
tags: [oom-score-adj, proc]
source: https://man7.org/linux/man-pages/man5/proc_pid_oom_score_adj.5.html
last-verified: 2026-09-25
status: verified
```

### Stem

Fill the blank to make process 2468 the OOM killer's preferred first victim.

### Code

```
# echo ____ > /proc/2468/oom_score_adj
```

### Answer

`1000`

### Why

+1000 (`OOM_SCORE_ADJ_MAX`) maximizes the badness score, marking the process
as the designated sacrifice — the standard move for a disposable cache or
batch job whose death is cheaper than anyone else's. Unlike lowering the
value, raising it requires no special capability.

### Handle

+1000 volunteers the process as first casualty.

### Verified-output

```
# echo 1000 > /proc/self/oom_score_adj && cat /proc/self/oom_score_adj
1000
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

## linux-L2-03-swap-oom-basics-q21

```yaml
id: linux-L2-03-swap-oom-basics-q21
skill: linux
level: L2
lesson: linux-L2-03-swap-oom-basics
title: "Just name and rank"
intent: [learn, polish]
format: command-recall
difficulty: 2
variant-of: linux-L2-03-swap-oom-basics-q11
tags: [swapon, swap-status, cli]
source: https://man7.org/linux/man-pages/man8/swapon.8.html
last-verified: 2026-09-25
status: verified
```

### Stem

For a monitoring script you want only the name and priority of each active
swap area. Which command prints exactly those two columns?

### Answer

`swapon --show=NAME,PRIO`

### Why

`--show` takes an optional comma-separated column list, so scripts can
select just the fields they parse instead of cutting the full table apart;
add `--noheadings` when the header line is unwanted too.

### Handle

--show takes a column list when you want less.

### Verified-output

```
$ swapon --show=NAME,PRIO
NAME        PRIO
/dev/zram0 32767
/dev/loop0     1
/dev/loop1    -2
/dev/loop2    -3
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic
