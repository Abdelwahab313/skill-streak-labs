---
lesson: linux-L2-06-cpu-usage-tools
title: "mpstat, pidstat, top fields"
skill: linux
track: cpu-process
level: L2
status: verified
version-pin: "Linux kernel 6.x"
question-count: 18
schema: 2
updated: 2026-09-26
---

## linux-L2-06-cpu-usage-tools-q01

```yaml
id: linux-L2-06-cpu-usage-tools-q01
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: mcq
difficulty: 3
tags: [steal-time, virtualization, mpstat]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-25
status: verified
title: The hypervisor's cut
intent: [learn, refresh]
```

### Stem

On a cloud VM, `mpstat` reports `%steal 18.0`. What is that time?

### Options

- A) CPU cycles burned by other tenants' processes that the host scheduler
  migrated onto this VM's cores
- B) Time this VM's virtual CPU was ready to run while the hypervisor was
  busy servicing a different guest
- C) Time the kernel spent copying pages between guest and host while the
  balloon driver was reclaiming RAM
- D) Scheduler overhead from context switches among this VM's own vCPUs
  under heavy guest-internal task churn

### Answer

B

### Why

mpstat defines %steal as involuntary wait by the virtual CPU while the
hypervisor services another virtual processor. It is capacity the guest
was promised but did not get — the physical host is oversubscribed (or
the instance is being throttled). No amount of in-guest tuning recovers
it.

### Why not

- A) Other tenants' work never runs inside your VM; the contention
  happens underneath it, on the host.
- C) Memory ballooning is a memory mechanism; %steal is pure CPU-time
  accounting.
- D) Guest-internal context switching is ordinary `%sys`/scheduler work,
  visible without any hypervisor.

### Handle

Steal is promised CPU the hypervisor gave to someone else.

### Deeper

Can you tell *which* neighbor is stealing? No — steal is an aggregate
counter; only the provider can attribute it to a tenant.

## linux-L2-06-cpu-usage-tools-q02

```yaml
id: linux-L2-06-cpu-usage-tools-q02
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: case-file
difficulty: 3
tags: [load-average, d-state, iowait, psi]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-25
status: verified
title: Load forty, idle ninety
intent: [refresh, polish]
trap: true
```

### Stem

Work the incident: what is inflating the load, and how do you prove it?

### Scenario

03:20 page: `api-7` has load average 41.8 on a 16-CPU box. `mpstat` shows
`%idle 91`, `%iowait 6`, `%usr 2`. Request latency is 30x baseline. No
deploys since yesterday. The CPUs are doing almost nothing, yet the load
average says the box is buried.

### Step 1

#### Format

mcq

#### Stem

Which tasks does the Linux load average count?

#### Options

- A) Runnable tasks only, exactly as the classic Unix definition had it
- B) Runnable tasks plus tasks in uninterruptible (D) sleep, typically
  blocked on I/O
- C) Every task that is not an idle kernel thread, regardless of its
  current state
- D) Runnable tasks plus every task currently sleeping inside any system
  call

#### Why not

- A) The runnable-only definition is the classic Unix one; Linux
  deliberately added D-state tasks so I/O hangs surface in load.
- C) Idle kernel threads aside, ordinary S-state sleepers never count;
  otherwise every idle daemon would inflate load.
- D) Interruptible sleep inside a syscall does not count either; only
  the uninterruptible kind does.

### Step 2

#### Format

command-recall

#### Stem

List the tasks currently in D state, with what they are blocked on.

### Step 3

#### Format

mcq

#### Stem

A teammate says "iowait is only 6%, so storage is fine." What does
`%iowait` actually measure?

#### Options

- A) Time CPUs spent executing the kernel's block-I/O submission and
  completion code paths
- B) The share of disk-request time that exceeded the device's average
  service latency
- C) Idle time during which at least one task had an outstanding disk
  I/O request pending
- D) Total time tasks spent blocked on I/O, summed across processes and
  divided by the interval

#### Why not

- A) Kernel I/O-path execution is charged to `%sys`/`%irq`, because the
  CPU is genuinely busy then.
- B) Device-level latency lives in `iostat -x`, not in CPU state
  accounting.
- D) Per-task blocked time is what `pidstat -d` and PSI expose; iowait
  is a property of the CPU's idle time.

### Step 4

#### Format

fill-blank

#### Stem

Confirm stalled-on-I/O time system-wide with pressure-stall information.

#### Code

```console
$ cat /proc/pressure/____
```

### Answer

1: B
2: `ps -eo pid,state,wchan:20,comm | awk '$2=="D"'` (accepted: any `ps`
invocation that selects state `D`, e.g. `ps -eo pid,stat,wchan,comm |
grep '^ *[0-9]* *D'`)
3: C
4: `io`

### Why

Per proc_loadavg(5), `/proc/loadavg` counts tasks that are runnable *or*
in uninterruptible (D) sleep — so 40 tasks hung on a dead NFS server or
a stalled disk raise load to 40 while the CPUs idle. `%iowait` cannot
refute it: it is a flavor of *idle* time (mpstat(1)), understated
whenever CPUs find other work. `wchan` names the kernel function each
D-state task sleeps in, and PSI (`/proc/pressure/io`, documented at
docs.kernel.org/accounting/psi.html) reports directly what share of
wall time tasks were stalled on I/O — the number iowait only hints at.

### Handle

Load counts D-state sleepers; high load with idle CPUs means blocked
tasks.

### Deeper

Why can %iowait sit near zero during a real storage stall? Busy CPUs
hide it — iowait needs *idle* time; PSI counts stalled tasks directly.

### Launch

#### Format

mcq

#### Stem

03:20 page: a 16-CPU box shows load average 41.8 while `mpstat` reports
`%idle 91` and `%usr 2`. Which tasks does the Linux load average count?

#### Options

- A) Runnable tasks only, exactly as the classic Unix definition had it
- B) Runnable tasks plus tasks in uninterruptible (D) sleep, usually on I/O
- C) Every task that is not an idle kernel thread, regardless of its
  current state
- D) Runnable tasks plus every task currently sleeping inside any system
  call

#### Answer

B

#### Why not

- A) The runnable-only definition is the classic Unix one; Linux
  deliberately added D-state tasks so I/O hangs surface in load.
- C) Idle kernel threads aside, ordinary S-state sleepers never count;
  otherwise every idle daemon would inflate load.
- D) Interruptible sleep inside a syscall does not count either; only
  the uninterruptible kind does.

#### Why

Per proc_loadavg(5), the load average counts jobs in the run queue
(state R) or waiting for disk I/O (state D). Forty tasks hung on a
stalled disk or a dead NFS server raise load to ~40 while the CPUs sit
idle — high load with idle CPUs means blocked tasks, not busy ones.

## linux-L2-06-cpu-usage-tools-q03

```yaml
id: linux-L2-06-cpu-usage-tools-q03
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: min-edit
difficulty: 2
tags: [mpstat, per-cpu, monitoring]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-25
status: verified
title: One row hides four
intent: [refresh, polish]
```

### Stem

You suspect one core is pegged, but this only prints a system-wide
average. Minimal edit to get one row per CPU?

### Code

```console
$ mpstat 1 1
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

13:52:23     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
13:52:24     all   21.95    0.00    3.24    0.00    0.00    0.00    0.00    0.00    0.00   74.81
Average:     all   21.95    0.00    3.24    0.00    0.00    0.00    0.00    0.00    0.00   74.81
```

### Expected

One row per CPU plus the `all` average — exposing that CPU 1 is at 0%
idle while the `all` row still reads ~75% idle.

### Answer

Add `-P ALL`: `mpstat -P ALL 1 1` (accepted: `-P ALL` placed anywhere
before the interval argument)

### Why

The `all` row is the mean across CPUs: one core pegged at 100% on a
4-core box averages out to 25% and disappears. `-P ALL` prints per-CPU
rows, which is how single-threaded bottlenecks, IRQ hotspots and bad
affinity become visible.

### Verified-output

```console
$ mpstat -P ALL 1 1
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

13:52:24     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
13:52:25     all   22.39    0.00    2.74    0.00    0.00    0.25    0.00    0.00    0.00   74.63
13:52:25       0    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00  100.00
13:52:25       1   89.11    0.00   10.89    0.00    0.00    0.00    0.00    0.00    0.00    0.00
13:52:25       2    0.00    0.00    0.00    0.00    0.00    0.99    0.00    0.00    0.00   99.01
13:52:25       3    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00  100.00
```

Load: `taskset -c 1 sha1sum /dev/zero` running throughout; both commands
run back to back in the same session (`Average:` block trimmed, identical
to the single interval).

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Handle

-P ALL swaps one misleading average row for per-CPU truth.

### Launch

#### Format

fill-blank

#### Stem

You suspect one core is pegged, but `mpstat 1 1` prints only the
system-wide `all` row. Fill the blank to get one row per CPU.

#### Code

```console
$ mpstat ____ 1 1
```

#### Answer

`-P ALL`

## linux-L2-06-cpu-usage-tools-q04

```yaml
id: linux-L2-06-cpu-usage-tools-q04
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: read-the-output
difficulty: 3
tags: [single-threaded-bottleneck, mpstat, per-cpu]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-25
status: verified
title: Three cores watching one work
intent: [learn, refresh]
```

### Stem

A service is maxed out at ~8,000 req/s and the team wants a bigger
instance. `mpstat -P ALL 1 1` on the 4-CPU host shows this steady state.
What is the real constraint?

### Output

```console
13:54:45     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
13:54:46     all   34.60    0.00    3.03    0.00    0.00    0.25    0.00    0.00    0.00   62.12
13:54:46       0   26.26    0.00    2.02    0.00    0.00    1.01    0.00    0.00    0.00   70.71
13:54:46       1   90.00    0.00   10.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00
13:54:46       2   21.65    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00   78.35
13:54:46       3    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00  100.00
```

### Options

- A) Single-threaded workload: CPU 1 sits at zero idle while the others
  keep slack; one core's speed caps throughput
- B) Softirq saturation: CPU 0's %soft shows the NIC interrupt path is
  exhausting its budget at this request rate
- C) The all row's 62 %idle proves host capacity is fine, so the
  bottleneck must be the clients generating the load
- D) Memory-bandwidth saturation, which mpstat cannot see directly and
  misattributes to %usr on the busiest core

### Answer

A

### Why

CPU 1 shows 0.00% idle with ~90% user time while the other cores keep
headroom — the signature of one hot thread (event loop, GIL-style
runtime, or a lock funneling all work through one thread). Throughput is
capped by one core's speed; the fixes are parallelizing the work or
faster per-core hardware, not more cores.

### Why not

- B) ~1% softirq is routine packet processing, nowhere near interrupt
  saturation.
- C) The `all` average is exactly the trap this output demonstrates —
  averaging hides that the binding resource is one core.
- D) Memory-bandwidth stalls spread busy time across the cores doing the
  traffic; they do not pin a single core at 0% idle with the rest slack.

### Handle

A core at zero idle caps a single-threaded workload.

### Verified-output

Output above is verbatim from `mpstat -P ALL 1 1` with
`taskset -c 1 sha1sum /dev/zero` as the pinned single-threaded load; the
moderate %usr on CPUs 0 and 2 is deliberate background noise (duty-cycled
Python loops pinned there, CPU 0's also sending UDP over loopback), which
is why the question keys on the 0.00 %idle shape, not exact values.

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

A service is maxed out at ~8,000 req/s and the team wants a bigger
instance. `mpstat -P ALL 1 1` on the 4-CPU host shows this steady state.
What is the real constraint?

#### Code

```console
13:54:45     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
13:54:46     all   34.60    0.00    3.03    0.00    0.00    0.25    0.00    0.00    0.00   62.12
13:54:46       0   26.26    0.00    2.02    0.00    0.00    1.01    0.00    0.00    0.00   70.71
13:54:46       1   90.00    0.00   10.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00
13:54:46       2   21.65    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00   78.35
13:54:46       3    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00  100.00
```

#### Options

- A) Single-threaded workload: CPU 1 sits at zero idle while the others
  keep slack; one core's speed caps throughput
- B) Softirq saturation: CPU 0's %soft shows the NIC interrupt path is
  exhausting its budget at this request rate
- C) The all row's 62 %idle proves host capacity is fine, so the
  bottleneck must be the clients generating the load
- D) Memory-bandwidth saturation, which mpstat cannot see directly and
  misattributes to %usr on the busiest core

#### Answer

A

#### Why not

- B) ~1% softirq is routine packet processing, nowhere near interrupt
  saturation.
- C) The `all` average is exactly the trap this output demonstrates —
  averaging hides that the binding resource is one core.
- D) Memory-bandwidth stalls spread busy time across the cores doing the
  traffic; they do not pin a single core at 0% idle with the rest slack.

## linux-L2-06-cpu-usage-tools-q05

```yaml
id: linux-L2-06-cpu-usage-tools-q05
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: tap-line
difficulty: 3
tags: [shr, pss, memory-columns]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-25
status: verified
title: Adding libc eight times
intent: [refresh, polish]
```

### Stem

This script reports "RAM used by the java workers" — and the total comes
out larger than what the workers can actually be occupying. Tap the line
that inflates the number.

### Code

```bash
#!/bin/bash
# total RAM used by the java workers, in kB
total=0
for pid in $(pgrep -x java); do
  rss=$(awk '/^VmRSS/ {print $2}' /proc/"$pid"/status)
  total=$((total + rss))
done
echo "${total} kB"
```

### Bug

Summing RSS double-counts shared pages; sum PSS instead.

### Answer

5

### Why

`VmRSS` counts every resident page mapped by the process — including
libc and every other shared library, which exist once in RAM but appear
in *each* worker's RSS. Summing across workers counts those pages N
times. `Pss` (in `/proc/<pid>/smaps_rollup`) divides each shared page by
its number of mappers, so PSS sums are additive across processes.

### Why not

- Line 4: `pgrep -x java` correctly matches the workers; selection is
  not the problem.
- Line 6: the arithmetic is fine — it faithfully sums whatever metric
  line 5 chose; the defect is the metric.
- Line 8: units are consistent (`/proc/<pid>/status` reports kB); the
  display is honest about an inflated number.

### Handle

RSS counts shared pages in every process; PSS splits them.

### Deeper

Where does PSS come from cheaply? `/proc/<pid>/smaps_rollup` — one
pre-summed line per metric, far cheaper than walking `smaps`.

### Launch

#### Format

debug-snippet

#### Stem

This script reports "RAM used by the java workers", and the total comes
out larger than what the workers can actually be occupying. What
inflates the number?

#### Code

```bash
#!/bin/bash
# total RAM used by the java workers, in kB
total=0
for pid in $(pgrep -x java); do
  rss=$(awk '/^VmRSS/ {print $2}' /proc/"$pid"/status)
  total=$((total + rss))
done
echo "${total} kB"
```

#### Options

- A) Line 4: `pgrep -x java` lists every JVM thread, so each worker is summed once per thread
- B) Line 5: VmRSS includes swapped-out pages, so memory sitting on disk is counted as RAM
- C) Line 5: VmRSS is a page count rather than kB, so the total is inflated by the page size
- D) Line 5: VmRSS includes shared pages such as libc, so the sum counts them once per worker

#### Answer

D

#### Why not

- A) pgrep lists processes; thread IDs appear only with `-w`, and a run
  against a four-thread python3 returned a single PID.
- B) VmRSS is RssAnon + RssFile + RssShmem, all resident; swapped-out
  anonymous memory is reported separately as VmSwap.
- C) `/proc/<pid>/status` prints VmRSS in kB (the line ends in `kB`);
  page counts are the unit of `/proc/<pid>/statm`.

## linux-L2-06-cpu-usage-tools-q06

```yaml
id: linux-L2-06-cpu-usage-tools-q06
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: review-diff
difficulty: 3
tags: [virt-vs-res, memory-columns, alerting]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-25
status: verified
title: Paging the wrong number
intent: [refresh, polish]
trap: true
```

### Stem

After a flaky night, a teammate proposes this alerting change for the
JVM workers (hosts have 8 GB RAM). One line must be blocked before
merge. Which line, and which comment names the real risk?

### Diff

```diff
--- a/alerts/worker-memory.yml
+++ b/alerts/worker-memory.yml
@@ -1,6 +1,6 @@
 - name: worker-memory-pressure
-  metric: process.resident_bytes
-  threshold_gb: 6
+  metric: process.virtual_bytes
+  threshold_gb: 20
   for: 10m
   action: page
```

### Comments

- A) line 8: a 20 GB threshold can never fire on an 8 GB host, so this
  change quietly turns the page into dead code
- B) line 9: ten minutes of sustained breach is far too slow for memory
  pressure; this should page on the first sample
- C) line 7: virtual_bytes counts reserved-but-untouched address space;
  keep paging on resident (or available) memory
- D) line 4: the rule name no longer matches the metric being watched;
  rename it before changing what it pages on

### Answer

line 7, C

### Why

VIRT-style metrics count every mapping the process has made —
reserved-but-untouched heap, thread stacks, mapped files, the JVM's
pre-reserved ranges — most never backed by a page. A JVM idling at 1.9 GB
resident routinely maps 20+ GB virtual, so this alert pages constantly
while saying nothing about real pressure. Physical occupancy is what
resident_bytes (and system-wide available memory) measures.

### Why not

- A) Assumes virtual size is bounded by physical RAM — the exact
  misconception the diff encodes; address space routinely exceeds RAM.
- B) A 10-minute hold is a defensible debounce for a paging alert; speed
  is not what breaks here.
- D) A stale name is a nit for a follow-up, not a merge blocker; the
  metric itself is the defect.

### Handle

Alert on resident or available memory, never on VIRT.

### Deeper

What actually predicts an OOM kill? `MemAvailable` in `/proc/meminfo`
(plus cgroup limits) — not any single process's column.

### Launch

#### Format

debug-snippet

#### Stem

After a flaky night, a teammate proposes this alerting change for the
JVM workers (hosts have 8 GB RAM). Which review comment names the risk
that must block the merge?

#### Code

```diff
--- a/alerts/worker-memory.yml
+++ b/alerts/worker-memory.yml
@@ -1,6 +1,6 @@
 - name: worker-memory-pressure
-  metric: process.resident_bytes
-  threshold_gb: 6
+  metric: process.virtual_bytes
+  threshold_gb: 20
   for: 10m
   action: page
```

#### Options

- A) A 20 GB threshold can never fire on an 8 GB host, so this change
  quietly turns the page into dead code
- B) Ten minutes of sustained breach is far too slow for memory
  pressure; this should page on the first sample
- C) virtual_bytes counts reserved-but-untouched address space; keep
  paging on resident (or available) memory
- D) The rule name no longer matches the metric being watched; rename
  it before changing what it pages on

#### Answer

C

#### Why not

- A) Assumes virtual size is bounded by physical RAM — the exact
  misconception the diff encodes; address space routinely exceeds RAM.
- B) A 10-minute hold is a defensible debounce for a paging alert; speed
  is not what breaks here.
- D) A stale name is a nit for a follow-up, not a merge blocker; the
  metric itself is the defect.

## linux-L2-06-cpu-usage-tools-q07

```yaml
id: linux-L2-06-cpu-usage-tools-q07
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: min-edit
difficulty: 2
tags: [top-threads, threads, monitoring]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-25
status: verified
title: One row per thread
intent: [refresh, polish]
```

### Stem

A process is at 100 %CPU and you need to know which of its threads burn
it, non-interactively. This shows one roll-up row. Minimal edit?

### Code

```console
$ top -b -w 120 -n 1 -p 1345
top - 13:52:29 up 0 min,  1 user,  load average: 0.14, 0.03, 0.01
Tasks:   1 total,   0 running,   1 sleeping,   0 stopped,   0 zombie
%Cpu(s): 24.4 us,  0.0 sy,  0.0 ni, 75.6 id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st
MiB Mem :   7922.3 total,   7459.2 free,    357.3 used,    266.8 buff/cache
MiB Swap:      0.0 total,      0.0 free,      0.0 used.   7565.0 avail Mem

    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
   1345 root      20   0  239048   9392   5648 S 100.0   0.1   0:04.22 python3
```

### Expected

One row per thread of PID 1345 — thread IDs in the PID column, each with
its own %CPU and state — instead of the single process roll-up.

### Answer

Add `-H`: `top -b -w 120 -H -n 1 -p 1345` (accepted: `-H` anywhere among
the flags; `H` toggled interactively is the same mode)

### Why

`-H` switches top to threads mode, where each row is a thread with its
own ID and %CPU instead of a per-process roll-up. It is the quickest way
to see whether "a process at 100%" is one hot thread or several warm
ones — and which, so you can match IDs against a stack dump.

### Verified-output

```console
$ top -b -w 120 -H -n 1 -p 1345
top - 13:52:29 up 0 min,  1 user,  load average: 0.14, 0.03, 0.01
Threads:   4 total,   1 running,   3 sleeping,   0 stopped,   0 zombie
%Cpu(s): 25.0 us,  0.0 sy,  0.0 ni, 75.0 id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st
MiB Mem :   7922.3 total,   7459.2 free,    357.3 used,    266.8 buff/cache
MiB Swap:      0.0 total,      0.0 free,      0.0 used.   7565.0 avail Mem

    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
   1347 root      20   0  239048   9392   5648 R  36.4   0.1   0:01.52 python3
   1349 root      20   0  239048   9392   5648 S  36.4   0.1   0:01.50 python3
   1348 root      20   0  239048   9392   5648 S  27.3   0.1   0:01.39 python3
   1345 root      20   0  239048   9392   5648 S   0.0   0.1   0:00.00 python3
```

Target: python3 running three busy threads (the ~33% each is the
interpreter's GIL serializing them).

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Handle

-H gives top one row per thread, TID in the PID column.

### Launch

#### Format

fill-blank

#### Stem

A process is at 100 %CPU and you need to know which of its threads burn
it, non-interactively. Fill the blank so top prints one row per thread.

#### Code

```console
$ top -b -w 120 ____ -n 1 -p 1345
```

#### Answer

`-H`

## linux-L2-06-cpu-usage-tools-q08

```yaml
id: linux-L2-06-cpu-usage-tools-q08
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: min-edit
difficulty: 3
tags: [pidstat, threads, per-thread]
source: https://man7.org/linux/man-pages/man1/pidstat.1.html
last-verified: 2026-09-25
status: verified
title: Totals tell no tales
intent: [learn, polish]
```

### Stem

You are logging CPU usage of process 1345 once per second, but the
output only shows the process total and you need per-thread rows.
Minimal edit?

### Code

```console
$ pidstat -p 1345 1 1
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

13:52:27      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
13:52:28        0      1345   99.00    0.00    0.00    0.00   99.00     1  python3
Average:        0      1345   99.00    0.00    0.00    0.00   99.00     -  python3
```

### Expected

A TGID total row plus one `|__` row per thread with its own TID, %CPU
and %wait.

### Answer

Add `-t`: `pidstat -t -p 1345 1 1` (accepted: `-t` anywhere among the
flags)

### Why

`-t` makes pidstat display statistics for each thread (TID column)
associated with the selected task, not just the process total. Combined
with the 1-second interval it is a scriptable, logging-friendly
alternative to `top -H` for tracking which thread burns the CPU.

### Verified-output

```console
$ pidstat -t -p 1345 1 1
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

13:52:28      UID      TGID       TID    %usr %system  %guest   %wait    %CPU   CPU  Command
13:52:29        0      1345         -   99.00    1.00    0.00    0.00  100.00     1  python3
13:52:29        0         -      1345    0.00    0.00    0.00    0.00    0.00     1  |__python3
13:52:29        0         -      1347   33.00    1.00    0.00    0.00   34.00     1  |__python3
13:52:29        0         -      1348   34.00    0.00    0.00    0.00   34.00     0  |__python3
13:52:29        0         -      1349   32.00    0.00    0.00    0.00   32.00     3  |__python3
```

Target: python3 running three busy threads; `Average:` block trimmed
(identical values).

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Handle

-t adds a TID row per thread under the TGID total.

### Launch

#### Format

fill-blank

#### Stem

You log CPU usage of process 1345 once per second, but pidstat prints
only the process total. Fill the blank to add one row per thread.

#### Code

```console
$ pidstat ____ -p 1345 1 1
```

#### Answer

`-t`

## linux-L2-06-cpu-usage-tools-q09

```yaml
id: linux-L2-06-cpu-usage-tools-q09
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: predict-run
difficulty: 3
tags: [pidstat, runqueue-wait, cpu-contention]
source: https://man7.org/linux/man-pages/man1/pidstat.1.html
last-verified: 2026-09-25
status: verified
title: Waiting for a turn
intent: [learn, refresh]
trap: true
```

### Stem

Three CPU-bound jobs share one pinned core, so each gets ~33 %CPU. Name
the pidstat column where most of each job's remaining two-thirds of the
second will show up.

### Code

```console
$ taskset -c 0 sha1sum /dev/zero &
$ taskset -c 0 sha1sum /dev/zero &
$ taskset -c 0 sha1sum /dev/zero &
$ pidstat -C sha1sum 1 1
```

### Answer

`%wait`

### Why

The jobs are never blocked — they are runnable the whole time, standing
in the run queue while a sibling holds the core. pidstat's %wait is
exactly that time spent waiting *to run*: the per-task face of CPU
saturation. The tempting answer, %iowait, is wrong twice over: it is a
CPU-level idle state, not a pidstat column, and nothing here touches
disk.

### Verified-output

```console
$ pidstat -C sha1sum 1 1
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

13:52:31      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
13:52:32        0      1357   31.00    3.00    0.00   66.00   34.00     0  sha1sum
13:52:32        0      1358   30.00    3.00    0.00   67.00   33.00     0  sha1sum
13:52:32        0      1359   29.00    4.00    0.00   67.00   33.00     0  sha1sum
```

`Average:` block trimmed (identical values).

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Handle

%wait is run-queue delay: starved for CPU, not sleeping.

### Deeper

The system-wide twin of this number? `/proc/pressure/cpu` — PSI's
`some` line is precisely time tasks spent runnable but waiting.

### Launch

#### Format

predict-output

#### Stem

Three CPU-bound jobs share one pinned core, so each gets ~33 %CPU. In
which pidstat column does most of each job's remaining two-thirds show
up?

#### Code

```console
$ taskset -c 0 sha1sum /dev/zero &
$ taskset -c 0 sha1sum /dev/zero &
$ taskset -c 0 sha1sum /dev/zero &
$ pidstat -C sha1sum 1 1
```

#### Options

- A) `%system`, charged for the context switches among the three jobs
- B) `%iowait`, the time each job spends off the core and not running
- C) `%wait`, the time each job spends runnable, queued for the core
- D) None; pidstat reports only time a task actually ran on a CPU

#### Answer

C

#### Why not

- A) Switching costs a few points of `%system` (3–4 per job in the
  run), nowhere near two thirds.
- B) `%iowait` is a CPU-level idle state reported by mpstat, not a
  pidstat column, and nothing here touches disk.
- D) pidstat's `%wait` column reports the time a task spent waiting to
  run; the run shows 66–67 there.

## linux-L2-06-cpu-usage-tools-q10

```yaml
id: linux-L2-06-cpu-usage-tools-q10
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: what-breaks
difficulty: 3
tags: [steal-time, virtualization, capacity]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-25
status: verified
title: You can't out-thread the hypervisor
intent: [refresh, polish]
trap: true
```

### Stem

A latency-sensitive API runs on a VM where `%steal` has climbed from ~0
to a sustained 30%. The team responds by doubling the application's
worker threads. What happens?

### Scenario

The host's physical CPUs are oversubscribed by the provider; the VM's
vCPU count is unchanged.

### Options

- A) Latency recovers: hypervisors grant physical CPU in proportion to
  runnable demand, so more runnable threads win back the guest's share
- B) Nothing changes until the workers are also pinned with `taskset`;
  once thread affinity is fixed, the latency recovers in full
- C) Latency worsens: the stolen 30% stays gone, and the extra threads
  add queuing and context switches to a shrunken budget
- D) Throughput roughly doubles while tail latency holds, because steal
  time delays only the median of the latency curve, not the p99

### Answer

C

### Why

%steal means the *hypervisor* is not scheduling this VM's vCPUs — the
guest's effective CPU capacity is ~70% of nominal. Adding threads adds
demand against that shrunken supply: deeper run queues, more context
switching, worse tails. The levers that work live outside the guest:
larger or dedicated instance, different host, or the provider — steal is
the "you are the noisy neighbor's victim" metric.

### Why not

- A) The hypervisor allocates by vCPU entitlement, not by how many
  runnable threads a guest stacks up; you cannot out-thread your
  neighbor.
- B) Pinning rearranges work across vCPUs that themselves are not
  getting physical time; the shortage is below the pinning layer.
- D) Steal delays whatever happened to be running when the vCPU was
  descheduled — it fattens the tail first, not just the median.

### Handle

More threads add demand; steal already shrank supply.

### Deeper

Steal arriving in bursts rather than a plateau? Suspect burstable-credit
exhaustion — baseline enforcement, not a noisy neighbor.

## linux-L2-06-cpu-usage-tools-q11

```yaml
id: linux-L2-06-cpu-usage-tools-q11
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: predict-run
difficulty: 2
tags: [ps-threads, lwp, threads]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-25
status: verified
title: Counting light-weight processes
intent: [learn, polish]
```

### Stem

How many data rows (excluding the header) does the `ps` command print?
Type the number.

### Code

```console
$ cat burn.py
import threading, time
def burn():
    t = time.time()
    while time.time() - t < 60: pass
for _ in range(3): threading.Thread(target=burn).start()
time.sleep(60)
$ python3 burn.py &
$ ps -L -p $! -o pid,lwp,nlwp,comm
```

### Answer

`4`

### Why

`-L` tells ps to show threads, one line per LWP ("light-weight
process" — kernel-speak for thread): the main thread plus the three
workers. The main thread's LWP equals the PID; NLWP is the thread
count. This is the non-interactive way to enumerate thread IDs for
tools that take a TID.

### Verified-output

```console
$ ps -L -p $! -o pid,lwp,nlwp,comm
    PID     LWP NLWP COMMAND
   1345    1345    4 python3
   1345    1347    4 python3
   1345    1348    4 python3
   1345    1349    4 python3
```

Command run against the backgrounded `burn.py` exactly as shown in
`### Code`.

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Handle

ps -L prints one row per LWP; main LWP equals PID.

### Launch

#### Format

predict-output

#### Stem

How many data rows (excluding the header) does the `ps` command print?

#### Code

```console
$ cat burn.py
import threading, time
def burn():
    t = time.time()
    while time.time() - t < 60: pass
for _ in range(3): threading.Thread(target=burn).start()
time.sleep(60)
$ python3 burn.py &
$ ps -L -p $! -o pid,lwp,nlwp,comm
```

#### Options

- A) `1`
- B) `3`
- C) `5`
- D) `4`

#### Answer

D

#### Why not

- A) One row per process is ps without `-L`; `-L` switches it to one
  row per thread (LWP).
- B) The main thread is a thread too; its LWP equals the PID and it
  gets its own row.
- C) CPython starts no helper thread here; NLWP, the thread count,
  reads 4 in the run.

## linux-L2-06-cpu-usage-tools-q12

```yaml
id: linux-L2-06-cpu-usage-tools-q12
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: mcq
difficulty: 2
tags: [top-threads, tid, threads]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-25
status: verified
title: PIDs that aren't
intent: [learn, refresh]
variant-of: linux-L2-06-cpu-usage-tools-q11
```

### Stem

In `top -H`, the same program now occupies many rows where plain top
showed one. What does each row's `PID` column contain in threads mode?

### Options

- A) A synthetic row number top invents, because threads have no
  first-class identifier inside the kernel
- B) The parent process's PID repeated on every row, with threads told
  apart only by the COMMAND column
- C) The number of the processor each thread last executed on, exposed
  to make affinity debugging easier
- D) The thread's own kernel ID (TID), with each thread's %CPU and
  state accounted for separately

### Answer

D

### Why

In threads mode each row is one thread identified by its kernel thread
ID — the same number ps calls LWP and `gettid()` returns — with
per-thread CPU, state and priority. That TID is what you feed to
`taskset -p`, `chrt -p`, or match against a JVM/Go runtime thread dump.

### Why not

- A) Threads are kernel-scheduled entities with real IDs; nothing is
  synthesized.
- B) Rows would be indistinguishable and unactionable; the ID shown is
  per-thread, not the shared process PID.
- C) Last-used CPU is the separate `P` field, available as an optional
  column.

### Handle

In threads mode the PID column holds kernel TIDs.

## linux-L2-06-cpu-usage-tools-q13

```yaml
id: linux-L2-06-cpu-usage-tools-q13
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: mcq
difficulty: 3
tags: [steal-time, burstable-instances, mpstat]
source: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-credits-baseline-concepts.html
last-verified: 2026-09-25
status: verified
title: Credits ran dry
intent: [refresh]
variant-of: linux-L2-06-cpu-usage-tools-q01
```

### Stem

On a credit-based (burstable) cloud instance, `%steal` jumps from 0 to a
steady 60 after hours of high load, with no code change. What is
happening?

### Options

- A) A noisy neighbor landed on the host; the steal will fade once the
  provider rebalances its tenants elsewhere
- B) The guest kernel is thermal-throttling itself and books the lost
  cycles as steal time instead of idle
- C) The instance's memory burst allowance ran out, and page-reclaim
  stalls are now surfacing as steal time
- D) The hypervisor now deschedules the vCPU to enforce the paid-for
  baseline; the withheld time books as steal

### Answer

D

### Why

Burstable instances earn CPU credits at their baseline rate and spend
them when running hotter; once the balance hits zero the hypervisor
simply stops scheduling the vCPU beyond baseline. From inside the guest
that enforced throttling is indistinguishable from oversubscription —
involuntary vCPU wait, reported by mpstat as %steal — but it is
self-inflicted by the sustained load, not a neighbor.

### Why not

- A) Neighbor-driven steal is erratic and load-independent; a clean
  step to a steady plateau after sustained load is the credit pattern.
- B) Thermal throttling slows clock frequency; the kernel does not
  account it as steal.
- C) Memory pressure shows as reclaim/`%sys`/PSI-memory, never as CPU
  steal accounting.

### Handle

Baseline enforcement is steal too: the hypervisor deschedules your
vCPU.

## linux-L2-06-cpu-usage-tools-q14

```yaml
id: linux-L2-06-cpu-usage-tools-q14
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: read-the-output
difficulty: 2
tags: [single-threaded-bottleneck, mpstat, per-cpu]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-25
status: verified
title: Same box, next incident
intent: [refresh, polish]
variant-of: linux-L2-06-cpu-usage-tools-q04
```

### Stem

Same service, weeks later: it is capped again, and background jobs now
add noise on other cores. Which observation identifies the capacity
ceiling?

### Output

```console
13:54:29     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
13:54:30     all   36.59    0.00    2.51    0.00    0.00    0.00    0.00    0.00    0.00   60.90
13:54:30       0    9.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00   91.00
13:54:30       1   90.10    0.00    9.90    0.00    0.00    0.00    0.00    0.00    0.00    0.00
13:54:30       2   46.94    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00   53.06
13:54:30       3    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00  100.00
```

### Options

- A) CPU 3 sits at 100 %idle: the scheduler is stranding a core, so
  load balancing is the ceiling here
- B) CPU 1 shows 0.00 %idle with ~90 %usr: the serial thread is pinned
  at that single core's full capacity
- C) The all row's 61 %idle shows spare capacity, so the ceiling must
  sit outside this host entirely
- D) CPU 2's 47 %usr shows work already spreading; the ceiling is
  memory bandwidth rather than one core

### Answer

B

### Why

The diagnostic is the same regardless of noise elsewhere: the only core
with *zero* idle is the one the serialized workload lives on. CPU 2's
partial load has headroom left (53% idle), so it is not a cap; a
saturated resource is the one with nothing left to give.

### Why not

- A) An idle core is unused capacity, not a fault; no amount of
  rebalancing splits one serial thread across cores.
- C) Reading the average as headroom is the exact mistake per-CPU rows
  exist to correct.
- D) A core that still shows 53% idle is not a binding constraint of
  any kind.

### Handle

Find the core with zero idle before trusting any average.

### Verified-output

Output above is verbatim from `mpstat -P ALL 1 1` with
`taskset -c 1 sha1sum /dev/zero` as the pinned load; CPU 2's ~47 %usr
and CPU 0's ~9 %usr are deliberate background noise (duty-cycled Python
loops pinned to those cores), which this variant keys on as realistic
noise.

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

Same service, weeks later: it is capped again, and background jobs now
add noise on other cores. Which observation identifies the capacity
ceiling?

#### Code

```console
13:54:29     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
13:54:30     all   36.59    0.00    2.51    0.00    0.00    0.00    0.00    0.00    0.00   60.90
13:54:30       0    9.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00   91.00
13:54:30       1   90.10    0.00    9.90    0.00    0.00    0.00    0.00    0.00    0.00    0.00
13:54:30       2   46.94    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00   53.06
13:54:30       3    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00  100.00
```

#### Options

- A) CPU 3 sits at 100 %idle: the scheduler is stranding a core, so
  load balancing is the ceiling here
- B) CPU 1 shows 0.00 %idle with ~90 %usr: the serial thread is pinned
  at that single core's full capacity
- C) The all row's 61 %idle shows spare capacity, so the ceiling must
  sit outside this host entirely
- D) CPU 2's 47 %usr shows work already spreading; the ceiling is
  memory bandwidth rather than one core

#### Answer

B

#### Why not

- A) An idle core is unused capacity, not a fault; no amount of
  rebalancing splits one serial thread across cores.
- C) Reading the average as headroom is the exact mistake per-CPU rows
  exist to correct.
- D) A core that still shows 53% idle is not a binding constraint of
  any kind.

## linux-L2-06-cpu-usage-tools-q15

```yaml
id: linux-L2-06-cpu-usage-tools-q15
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: mcq
difficulty: 3
tags: [pidstat, runqueue-wait, cpu-contention]
source: https://man7.org/linux/man-pages/man1/pidstat.1.html
last-verified: 2026-09-25
status: verified
title: A queue with one till
intent: [learn, refresh]
trap: true
variant-of: linux-L2-06-cpu-usage-tools-q09
```

### Stem

`pidstat` shows a task with `%CPU 41.0` and `%wait 55.0`. What is the
`%wait` time?

### Options

- A) Time the task was runnable but queued, waiting for its turn on a
  CPU that other tasks were holding
- B) Time the task sat blocked on the disk reads and writes it issued,
  waiting for the device to finish them
- C) Time the task waited on futexes, mutexes and other userspace locks
  held by competing threads
- D) Time the task's CPU spent down in low-power idle states between
  the task's short execution bursts

### Answer

A

### Why

pidstat's %wait is time spent waiting *to run* — run-queue delay, the
per-task face of CPU saturation. A task with high %wait and modest %CPU
is starved by competition (or a cgroup cpu limit), so the cure is less
contention or more priority/quota, not optimizing the task's own code.

### Why not

- B) I/O-blocked time is a sleep state, reported via `pidstat -d` and
  iowait metrics, not %wait — the "wait means disk" misread.
- C) Lock waits are voluntary sleeps; the scheduler does not classify
  them as waiting-for-CPU.
- D) Idle-state residency belongs to the CPU (`cpupower idle-info`),
  never to a task's accounting.

### Handle

%wait measures time runnable in the queue, not blocked time.

## linux-L2-06-cpu-usage-tools-q16

```yaml
id: linux-L2-06-cpu-usage-tools-q16
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: mcq
difficulty: 2
tags: [top-fields, irix-mode, multicore]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-25
status: verified
title: Four hundred percent guilty
intent: [learn, refresh]
trap: true
```

### Stem

top shows a process at `380 %CPU` on a 4-CPU host, and a teammate files
a bug against top for reporting an impossible number. What does the
value mean?

### Options

- A) Its threads together used about 3.8 cores' worth of time; top's
  default Irix mode sums usage across CPUs
- B) %CPU folds in reaped children, so a busy parent can legitimately
  read above 100 even on a single core
- C) Hyperthreading double-counts: each physical core reports twice,
  inflating every busy process's share
- D) A sampling artifact: top read /proc/stat mid-update, and the next
  refresh will fall back under 100

### Answer

A

### Why

In top's default Irix mode, a task's %CPU is its share of *one* CPU's
time, summed over all its threads — so a process keeping ~3.8 cores busy
reads 380%. The scale tops out at 100% × number of CPUs; nothing is
broken. Toggling to Solaris mode divides by CPU count and would show
~95%.

### Why not

- B) Children's time appears in TIME+ accounting on the parent only
  after wait(), and never in the parent's live %CPU.
- C) SMT siblings are ordinary logical CPUs in the count; nothing is
  counted twice.
- D) The value is computed from deltas between refreshes; a torn read
  is not how /proc/stat sampling works.

### Handle

Irix mode sums a process's threads across all CPUs.

### Deeper

How to see the normalized view? The `I` key toggles Irix/Solaris mode;
Solaris mode divides by the CPU count.

## linux-L2-06-cpu-usage-tools-q17

```yaml
id: linux-L2-06-cpu-usage-tools-q17
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: mcq
difficulty: 3
tags: [virt-vs-res, memory-columns, top-fields]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-25
status: verified
title: 22 GB of nothing
intent: [learn, refresh]
trap: true
variant-of: linux-L2-06-cpu-usage-tools-q06
```

### Stem

An alert fires: "java using 22 GB on an 8 GB host". top shows the
process with `VIRT 22.4g`, `RES 1.9g`, `SHR 24m`. Is the process about
to OOM the box?

### Options

- A) Yes: VIRT above physical RAM means the kernel will start
  OOM-killing at the very next memory reclaim
- B) No: VIRT is address space — mappings, reservations, untouched
  stacks; actual occupancy is RES at 1.9g
- C) Yes, but slowly: the 20 GB gap between VIRT and RES sits in swap
  and will thrash back into RAM soon
- D) Cannot tell: VIRT and RES come from different snapshots inside top
  and routinely disagree by this much

### Answer

B

### Why

VIRT counts every mapping the process has made — reserved-but-untouched
heap, thread stacks, mapped files, the JVM's pre-reserved address
ranges — most of which may never be backed by a page. Physical pressure
is what RES (and system-wide `free`/`available`) measures; 1.9g resident
on an 8 GB host is unremarkable. Alerting on VIRT is the classic
false-positive memory alert.

### Why not

- A) Address space is nearly free; Linux overcommits it by design, and
  reclaim/OOM decisions key on physical pages, not mappings.
- C) Swap usage appears in the summary and in `ps`/`smem`; VIRT−RES is
  mostly *nothing* — pages that do not exist anywhere yet.
- D) Both are read from the same `/proc/<pid>/statm` snapshot; the gap
  is real and structural, not a race.

### Handle

VIRT is promises; RES is occupancy.

## linux-L2-06-cpu-usage-tools-q18

```yaml
id: linux-L2-06-cpu-usage-tools-q18
skill: linux
level: L2
lesson: linux-L2-06-cpu-usage-tools
format: mcq
difficulty: 3
tags: [top-fields, shr, memory-columns]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-25
status: verified
title: Shared, not double-counted
intent: [refresh, polish]
variant-of: linux-L2-06-cpu-usage-tools-q05
```

### Stem

In top's process list, what does the `SHR` column report?

### Options

- A) Memory the process allocated explicitly through shmget or memfd
  shared segments, and nothing more than that
- B) The slice of CPU time the process is guaranteed under its cgroup
  weight — its scheduler "share" of the machine
- C) The part of resident memory potentially shared with others, such
  as mapped shared libraries
- D) Memory the process shares with its own children through the
  copy-on-write mappings created at fork

### Answer

C

### Why

SHR is the subset of a process's resident memory (RES) that could be
shared — shared libraries, file-backed mappings, System V/POSIX shared
memory. It is why summing RES across processes overcounts real usage:
each copy of libc's pages appears in every process's RES and SHR while
existing once in RAM.

### Why not

- A) Explicit shared-memory segments are included but are only one
  contributor; mapped libraries usually dominate.
- B) cgroup CPU weight is a scheduler concept with no column in
  default top.
- D) COW pages after fork are one sharing mechanism among many, not the
  column's definition.

### Handle

SHR pages exist once in RAM but appear in every RES.
