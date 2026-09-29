---
lesson: linux-L1-05-load-monitoring-essentials
title: Load average & monitoring essentials
skill: linux
track: cpu-process
level: L1
status: verified
version-pin: "Linux kernel 6.x"
question-count: 20
schema: 2
updated: 2026-09-26
---

## linux-L1-05-load-monitoring-essentials-q01

```yaml
id: linux-L1-05-load-monitoring-essentials-q01
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: mcq
difficulty: 1
tags: [load-average, uptime]
source: https://man7.org/linux/man-pages/man1/uptime.1.html
last-verified: 2026-09-26
status: verified
title: Three numbers, three windows
intent: [learn]
variant-of: linux-L1-05-load-monitoring-essentials-q13
```

### Stem

`uptime` shows `load average: 2.10, 1.40, 0.90`. What do the three numbers
represent?

### Options

- A) Load on the three busiest CPUs, ordered from highest to lowest
- B) Current load, plus the minimum and maximum seen since last boot
- C) Load averaged per core, per socket, and across the whole machine
- D) Load averaged over the last 1, 5, and 15 minutes, left to right

### Answer

D

### Why

The three figures are exponentially-damped averages of system load over 1,
5 and 15 minutes. Comparing them shows the trend: here 2.10 > 1.40 > 0.90
means load is rising; the reverse ordering would mean a burst is draining.

### Why not

- A) Load is a system-wide queue measure, not a per-CPU ranking.
- B) No min/max since boot is kept; all three are rolling averages.
- C) Per-core breakdowns come from `mpstat -P ALL`, not from `uptime`.

### Handle

1, 5, 15 minutes, left to right; compare them for trend.

## linux-L1-05-load-monitoring-essentials-q02

```yaml
id: linux-L1-05-load-monitoring-essentials-q02
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: mcq
difficulty: 2
tags: [load-average, process-states, d-state]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Runners and the stuck
intent: [learn, refresh]
```

### Stem

Which tasks does the Linux load average count?

### Options

- A) Runnable tasks (state R) plus tasks in uninterruptible sleep (state
  D), typically waiting on disk I/O
- B) Only tasks executing on a CPU at each five-second sampling tick,
  averaged over the whole interval
- C) Every process that exists on the system, including sleeping daemons
  waiting for connections
- D) Only tasks queued for CPU time but not yet running, like a pure
  run-queue depth gauge

### Answer

A

### Why

Per proc_loadavg(5), `/proc/loadavg` averages "jobs in the run queue (state R) or
waiting for disk I/O (state D)". Including D-state is the Linux
peculiarity that matters in triage: load can be sky-high with idle CPUs
when tasks are stuck on storage or NFS.

### Why not

- B) Running tasks are included, but so are those waiting — that is the
  point of the metric.
- C) Interruptible sleepers (state S) — most daemons most of the time —
  are not counted.
- D) That would exclude both running tasks and D-state waiters; Unix
  load on other systems is closer to this, which is the confusion.

### Handle

Linux load counts R plus D: running, queued, or stuck.

## linux-L1-05-load-monitoring-essentials-q03

```yaml
id: linux-L1-05-load-monitoring-essentials-q03
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: mcq
difficulty: 2
tags: [load-average, cpu-count, capacity]
source: https://man7.org/linux/man-pages/man1/uptime.1.html
last-verified: 2026-09-26
status: verified
title: Eight of what
intent: [learn, refresh]
variant-of: linux-L1-05-load-monitoring-essentials-q09
```

### Stem

A host shows a steady 1-minute load average of 8.0. What extra fact do you
need before judging whether that is a problem?

### Options

- A) The amount of RAM installed, since load also counts memory pressure
- B) How long the system has been up, since load accumulates over uptime
- C) The number of CPUs, since load near the CPU count means at capacity
- D) The number of logged-in users shown in the same `uptime` output line

### Answer

C

### Why

Load is an absolute queue length, not a percentage. 8.0 on an 8-CPU box
means demand roughly equals capacity; on 32 CPUs it is light; on 2 CPUs
each CPU has four tasks wanting it, three of them waiting. Always read load against `nproc`.

### Why not

- A) Load counts tasks in R and D states; RAM size never enters the
  formula.
- B) The averages are rolling (1/5/15 min); uptime does not inflate them.
- D) User count sits in the same line but has no relation to CPU demand.

### Handle

Load is a count; divide by CPUs before you judge it.

## linux-L1-05-load-monitoring-essentials-q04

```yaml
id: linux-L1-05-load-monitoring-essentials-q04
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: command-recall
difficulty: 1
tags: [uptime, load-average, monitoring]
source: https://man7.org/linux/man-pages/man1/uptime.1.html
last-verified: 2026-09-26
status: verified
title: The one-glance line
intent: [learn]
```

### Stem

Which single command prints how long the system has been running together
with the three load averages?

### Answer

`uptime` (the same line also appears atop `top` and in `w`)

### Why

`uptime` is the one-glance health line: current time, time since boot,
user count, and the 1/5/15-minute load averages. It is the conventional
first command of a triage session because it is instant and shows the
load trend.

### Handle

uptime: first command, one line, load trend included.

## linux-L1-05-load-monitoring-essentials-q05

```yaml
id: linux-L1-05-load-monitoring-essentials-q05
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: fill-blank
difficulty: 2
tags: [top, batch-mode, monitoring]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-26
status: verified
title: top, but for files
intent: [refresh, polish]
```

### Stem

Fill the blank so `top` runs once in batch mode (plain text, no
interactive screen) and exits — the form you use to capture a snapshot to
a file.

### Code

```console
$ top -____ -n 1 > cpu-snapshot.txt
```

### Answer

`b`

### Why

`-b` puts top in batch mode: output is written as plain text suitable for
redirection instead of driving an interactive terminal, and `-n 1` limits
it to a single iteration. Without `-b`, redirecting top produces control
sequences and garbage.

### Handle

-b for batch, -n for how many frames.

## linux-L1-05-load-monitoring-essentials-q06

```yaml
id: linux-L1-05-load-monitoring-essentials-q06
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: what-breaks
difficulty: 2
tags: [iowait, load-average, top]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-26
status: verified
title: More CPUs for a disk queue
intent: [refresh, polish]
trap: true
```

### Stem

Users report the 4-CPU box is "slow". top shows load average 11.84 with
`2.1 us, 1.4 sy, 75.0 wa`, and a teammate wants to double the CPU count.
What happens after the resize?

### Scenario

The host is resized to 8 CPUs. The storage volume the application reads
from is unchanged.

### Options

- A) Latency halves: twice the CPUs drain the queue behind the load of
  12 twice as fast
- B) Nothing improves: the tasks inflating load wait on storage, and new
  CPUs just idle too
- C) Load drops to about 6, since the figure is divided across the
  doubled CPU count
- D) Latency improves only after a reboot, once the new CPUs join the
  run queues

### Answer

B

### Why

75% `wa` means CPUs sit idle while processes wait on outstanding disk
I/O; those D-state waiters are exactly what inflates Linux load to ~12
with almost no compute happening. More CPUs add idle capacity next to a
storage queue. The next move is `iostat -x` or listing tasks in state D.

### Why not

- A) `us+sy` is about 3.5%; the CPUs are not the queue anyone waits in.
- C) Load is never divided by CPU count; the same blocked tasks give the
  same number.
- D) Reboot or not, new CPUs add no storage throughput; the flaw is the
  diagnosis, not the timing.

### Handle

High load plus high wa is a storage queue, not CPU demand.

## linux-L1-05-load-monitoring-essentials-q07

```yaml
id: linux-L1-05-load-monitoring-essentials-q07
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: mcq
difficulty: 2
tags: [top, cpu-states, system-time]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-26
status: verified
title: sy is not systemd
intent: [learn, refresh]
```

### Stem

In top's `%Cpu(s)` line, what does the `sy` figure measure?

### Options

- A) Time spent running the processes that were started by systemd units
- B) Time the CPU sat idle but held in reserve for system processes
- C) Time spent handling hardware interrupts from disks and NICs
- D) Time spent executing kernel code, such as servicing system calls

### Answer

D

### Why

`sy` is system time: CPU cycles spent in kernel mode — system calls,
memory management, network stack work done on behalf of processes. A
high `sy` share (say, rivaling `us`) points at syscall-heavy or
kernel-bound workloads rather than application computation.

### Why not

- A) "sy = systemd" is a name collision, not a meaning; init ownership is
  irrelevant to CPU accounting.
- B) Idle time is `id`; there is no "reserved idle" state.
- C) Hardware interrupt time has its own field, `hi` (and `si` for
  softirqs).

### Handle

sy is kernel-mode time spent on the processes' behalf.

## linux-L1-05-load-monitoring-essentials-q08

```yaml
id: linux-L1-05-load-monitoring-essentials-q08
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: mcq
difficulty: 2
tags: [top, cpu-percent, threads]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-26
status: verified
title: Four hundred is allowed
intent: [learn, polish]
trap: true
```

### Stem

In top's process list, a single process shows `%CPU 397.0`. How is that
possible?

### Options

- A) In top's default Irix mode 100% is one CPU, so a process using ~4
  cores reads ~400%
- B) It is a display overflow: values above 100 wrap around and must be
  read modulo 100
- C) The process is stealing cycles from other VMs, which top adds to its
  own CPU figure
- D) top multiplies the measured %CPU by thread count, so threaded
  processes stand out

### Answer

A

### Why

Per-task `%CPU` in top's default Irix mode is expressed against a single
CPU, and a process's threads run on several CPUs at once — so ~397%
means roughly four cores busy. Solaris mode (toggled with `I`) divides
by CPU count so 100% means the whole machine.

### Why not

- B) No wrapping occurs; the scale genuinely extends to
  `100% × CPU count`.
- C) Hypervisor steal appears in the summary `st` field and is time taken
  *from* this guest, not credited to a process.
- D) top sums the actual CPU consumption of the threads; it applies no
  multiplier.

### Handle

Irix mode: 100% per core, so threads can exceed 100.

## linux-L1-05-load-monitoring-essentials-q09

```yaml
id: linux-L1-05-load-monitoring-essentials-q09
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: mcq
difficulty: 2
tags: [load-average, cpu-count]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: One loop, one point oh
intent: [learn, refresh]
trap: true
```

### Stem

A 4-CPU host is otherwise idle; a single process has been spinning in a
busy loop (pure CPU, never blocking) for the past hour. Approximately
what does the 1-minute load average read?

### Options

- A) ~0.25
- B) ~1.00
- C) ~4.00
- D) ~25.0

### Answer

B

### Why

Load counts tasks, not utilization share: one continuously runnable task
contributes 1.00 no matter how many CPUs exist. The machine is at a
quarter of CPU capacity (1.00 against `nproc` = 4) — load and percent
utilization are different units.

### Why not

- A) 0.25 treats load as a fraction of total CPU capacity; load is not
  normalized by CPU count.
- C) 4.00 multiplies by CPU count — that would mean four always-runnable
  tasks.
- D) 25.0 reads load as a percentage; load has no percent scale.

### Handle

Each always-runnable task adds one, whatever the CPU count.

## linux-L1-05-load-monitoring-essentials-q10

```yaml
id: linux-L1-05-load-monitoring-essentials-q10
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: fill-blank
difficulty: 2
tags: [proc, loadavg, monitoring]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Where uptime reads from
intent: [refresh, polish]
```

### Stem

Fill the blank: this file is where `uptime` and `top` read the load
averages from.

### Code

```console
$ cat /proc/____
4.24 1.21 0.45 9/187 15556
```

### Answer

`loadavg`

### Why

`/proc/loadavg` holds the three load averages, then
currently-runnable/total scheduling entities (`9/187`), then the most
recently created PID. Monitoring tools are thin formatters over this
file — reading it directly works in containers and initramfs shells
where `uptime` may not exist.

### Verified-output
```console
$ cat /proc/loadavg
4.24 1.21 0.45 9/187 15556
```

Read during an eight-job `sha1sum` burst on the VM host.

kernel 6.8.0-134-generic (Lima VM k6)

### Handle

/proc/loadavg is the source; uptime and top just format it.

## linux-L1-05-load-monitoring-essentials-q11

```yaml
id: linux-L1-05-load-monitoring-essentials-q11
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: read-the-output
difficulty: 2
tags: [top, nice, cpu-states]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-26
status: verified
title: Nice work if you can get it
intent: [learn, refresh]
```

### Stem

You started six batch hash jobs with `nice -n 10`. A teammate points at
`44.7 ni` in this snapshot and asks what it is.

### Output

```console
top - 22:04:47 up 11 min,  1 user,  load average: 5.52, 1.76, 0.65
%Cpu(s): 45.1 us, 10.2 sy, 44.7 ni,  0.0 id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st 

    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
  15561 root      20   0   10272   3180   2680 R 100.0   0.0   0:22.22 sha1sum
  15560 root      20   0   10272   3180   2680 R 100.0   0.0   0:22.22 sha1sum
  15563 root      30  10   10272   3232   2728 R  36.0   0.0   0:07.74 sha1sum
  15567 root      30  10   10272   3196   2696 R  35.0   0.0   0:07.39 sha1sum
  15566 root      30  10   10272   3196   2692 R  34.0   0.0   0:07.46 sha1sum
  15568 root      30  10   10272   3180   2680 R  32.5   0.0   0:07.39 sha1sum
  15564 root      30  10   10272   3196   2696 R  32.0   0.0   0:07.20 sha1sum
  15565 root      30  10   10272   3196   2696 R  31.0   0.0   0:07.22 sha1sum
```

### Options

- A) Network interface time: `ni` counts CPU spent moving packets for
  the host's NICs
- B) Non-interactive time: CPU used by processes that have no terminal
  attached
- C) User time of processes at a positive nice value, such as these six
  `NI 10` jobs
- D) Idle time the scheduler keeps in reserve for higher-priority work
  that may arrive

### Answer

C

### Why

top defines `ni` as "time running niced user processes"; `us` covers only
un-niced ones. The six `NI 10` jobs are the `ni` share. They yield to
normal-priority work: the 45.1 `us` is two nice-0 jobs holding a full CPU
each, which is why six busy loops share the other two at ~33% apiece.

### Why not

- A) "ni = NIC" is a name guess; network softirq time shows under `si`.
- B) Terminal attachment plays no role in CPU-state accounting.
- D) `ni` is busy time, not idle; idle is `id`, here 0.0.

### Verified-output
Output above is verbatim from `top -b -d 2 -n 2 -w 100` (second frame)
while six `nice -n 10 sha1sum /dev/zero` jobs ran next to two nice-0
`sha1sum` jobs on 4 CPUs; the `Tasks:`/memory lines and rows below the
eight jobs were trimmed.

procps-ng 4.0.4 `top`, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

ni is busy time from niced processes; it yields first.

### Launch

#### Format

debug-snippet

#### Stem

You started six batch hash jobs with `nice -n 10`. A teammate points at
`44.7 ni` in this snapshot and asks what it is.

#### Code

```console
top - 22:04:47 up 11 min,  1 user,  load average: 5.52, 1.76, 0.65
%Cpu(s): 45.1 us, 10.2 sy, 44.7 ni,  0.0 id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st 

    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
  15561 root      20   0   10272   3180   2680 R 100.0   0.0   0:22.22 sha1sum
  15560 root      20   0   10272   3180   2680 R 100.0   0.0   0:22.22 sha1sum
  15563 root      30  10   10272   3232   2728 R  36.0   0.0   0:07.74 sha1sum
  15567 root      30  10   10272   3196   2696 R  35.0   0.0   0:07.39 sha1sum
  15566 root      30  10   10272   3196   2692 R  34.0   0.0   0:07.46 sha1sum
  15568 root      30  10   10272   3180   2680 R  32.5   0.0   0:07.39 sha1sum
  15564 root      30  10   10272   3196   2696 R  32.0   0.0   0:07.20 sha1sum
  15565 root      30  10   10272   3196   2696 R  31.0   0.0   0:07.22 sha1sum
```

#### Options

- A) Network interface time: `ni` counts CPU spent moving packets for
  the host's NICs
- B) Non-interactive time: CPU used by processes that have no terminal
  attached
- C) User time of processes at a positive nice value, such as these six
  `NI 10` jobs
- D) Idle time the scheduler keeps in reserve for higher-priority work
  that may arrive

#### Answer

C

#### Why not

- A) "ni = NIC" is a name guess; network softirq time shows under `si`.
- B) Terminal attachment plays no role in CPU-state accounting.
- D) `ni` is busy time, not idle; idle is `id`, here 0.0.

## linux-L1-05-load-monitoring-essentials-q12

```yaml
id: linux-L1-05-load-monitoring-essentials-q12
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: what-breaks
difficulty: 2
tags: [run-queue, load-average, saturation]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Sixty-four into four
intent: [learn, polish]
```

### Stem

A backup script accidentally starts 64 CPU-bound compression workers at
once on a 4-CPU host. What happens over the next few minutes?

### Scenario

All 64 workers are pure CPU (no I/O waits); nothing else heavy runs on
the host.

### Options

- A) Load climbs toward 64 and shells turn sluggish, each worker getting
  ~1/16 of a CPU
- B) The kernel refuses workers beyond one per CPU, so 60 of them exit
  with an error
- C) Load stays near 4.00, because load average is capped at the number
  of CPUs
- D) The machine deadlocks: with more runnable tasks than CPUs, nothing
  makes any progress

### Answer

A

### Why

All 64 tasks are permanently runnable, so the load average converges
toward 64 while 4 CPUs round-robin among them — every process, including
your shell, waits its turn in a 16-deep-per-CPU queue. Work still
completes; the symptom is latency, and the fixes are fewer workers or
`nice`/cgroup limits so interactive tasks keep priority.

### Why not

- B) Nothing limits process creation to CPU count; the run queue absorbs
  any number of runnable tasks.
- C) Load is uncapped queue length — that it can exceed CPU count is
  exactly what makes it a saturation signal.
- D) Time-slicing is the scheduler's core job; oversubscription degrades
  latency but never deadlocks it.

### Handle

Oversubscribed CPUs mean queueing and latency, not failure.

## linux-L1-05-load-monitoring-essentials-q13

```yaml
id: linux-L1-05-load-monitoring-essentials-q13
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: tap-line
difficulty: 2
tags: [load-average, loadavg, alerting]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Fifteen minutes late
intent: [refresh, polish]
trap: true
```

### Stem

This check is meant to page when the box is saturated right now, yet it
stayed quiet through a sharp burst. Tap the line that makes it late.

### Code

```bash
#!/bin/bash
# page if the box is saturated right now
cpus=$(nproc)
load=$(cut -d' ' -f3 /proc/loadavg)
if awk -v l="$load" -v c="$cpus" 'BEGIN { exit !(l > c) }'; then
  echo "PAGE: load $load on $cpus CPUs"
fi
```

### Bug

Field 3 is the 15-minute average; "right now" needs field 1.

### Answer

4

### Why

proc_loadavg(5): the first three fields are the averages "over 1, 5, and
15 minutes", in that order. The 15-minute figure trails a burst by many
minutes, so a check on field 3 pages long after users noticed — or not
at all for a short spike.

### Why not

- Line 3: `nproc` gives the right divisor on an unpinned shell; the
  comparison side is fine.
- Line 5: the awk test is a correct float comparison — it just compares
  the wrong number.
- Line 6: the message prints whatever line 4 read; it cannot fix the
  field choice.

### Verified-output
```console
$ cat /proc/loadavg
4.24 1.21 0.45 9/187 15550
$ bash tapa.sh; echo $?
0
```

Run 45 s into an eight-job `sha1sum` burst on 4 CPUs: the 1-minute load
(4.24) was already over the CPU count, the script read 0.45 and stayed
silent.

kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Field 1 is now; field 3 is a quarter-hour ago.

### Launch

#### Format

debug-snippet

#### Stem

This check is meant to page when the box is saturated right now, yet it
stayed quiet through a sharp burst. What makes it late?

#### Code

```bash
#!/bin/bash
# page if the box is saturated right now
cpus=$(nproc)
load=$(cut -d' ' -f3 /proc/loadavg)
if awk -v l="$load" -v c="$cpus" 'BEGIN { exit !(l > c) }'; then
  echo "PAGE: load $load on $cpus CPUs"
fi
```

#### Options

- A) Line 4 reads field 3, the 15-minute average, which trails a burst
- B) Line 5 compares the values as text, so "10.5" sorts below "4"
- C) Line 5's `exit !(...)` inverts the test, so it pages only when calm
- D) Line 4 reads a file the kernel refreshes only every 15 minutes

#### Answer

A

#### Why not

- B) awk treats `-v` values that look numeric as numbers; in a run,
  `l=10.5, c=4` made the test succeed.
- C) `!(l > c)` is 0 when load exceeds the CPUs, and exit 0 is success,
  so the `if` fires on overload — as a run confirmed.
- D) The 1-minute field had already reached 4.24 45 s into the burst, so
  the file was current; only the third field moves slowly.

## linux-L1-05-load-monitoring-essentials-q14

```yaml
id: linux-L1-05-load-monitoring-essentials-q14
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: tap-line
difficulty: 2
tags: [load-average, cpu-count, alerting]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Four CPUs, forever
intent: [learn, polish]
```

### Stem

This check ships to every host in a fleet of 4- to 64-CPU machines. The
64-CPU hosts page all day while nearly idle. Tap the line at fault.

### Code

```bash
#!/bin/bash
# fleet-wide saturation check (hosts have 4 to 64 CPUs)
load=$(cut -d' ' -f1 /proc/loadavg)
cpus=$(nproc)
if awk -v l="$load" 'BEGIN { exit !(l > 4) }'; then
  echo "PAGE: load $load on $cpus CPUs"
fi
```

### Bug

The threshold is a hardcoded 4 instead of the host's CPU count.

### Answer

5

### Why

Load is a count of runnable and D-state tasks, not a percentage. A load
of 10 is a queue on a 4-CPU host and a quiet afternoon on 64 CPUs. The
script computes `cpus` on line 4 and then never uses it in the test.

### Why not

- Line 3: field 1 is the right, current figure for a live check.
- Line 4: `nproc` is fine here; the bug is that line 5 ignores it.
- Line 6: printing `$cpus` makes the mistake visible, not worse.

### Handle

A load threshold without the CPU count means nothing.

### Launch

#### Format

debug-snippet

#### Stem

This check ships to every host in a fleet of 4- to 64-CPU machines. The
64-CPU hosts page all day while nearly idle. What is at fault?

#### Code

```bash
#!/bin/bash
# fleet-wide saturation check (hosts have 4 to 64 CPUs)
load=$(cut -d' ' -f1 /proc/loadavg)
cpus=$(nproc)
if awk -v l="$load" 'BEGIN { exit !(l > 4) }'; then
  echo "PAGE: load $load on $cpus CPUs"
fi
```

#### Options

- A) Line 3 reads the 1-minute field, which is too jumpy to page on
- B) Line 5 tests against a fixed 4 instead of this host's `$cpus`
- C) Line 5 treats load as a percentage, so 4 means just 4% busy
- D) Line 4's `nproc` counts only the CPUs this shell may run on

#### Answer

B

#### Why not

- A) The 1-minute figure is the right one for a live check; a steadier
  field would still cross 4 on a 64-CPU host that is barely working.
- C) Load is a count of runnable and D-state tasks, not a percentage;
  the fault is which count it is compared with.
- D) The test on line 5 never reads `$cpus`, so whatever `nproc` returns
  cannot cause the pages.

## linux-L1-05-load-monitoring-essentials-q15

```yaml
id: linux-L1-05-load-monitoring-essentials-q15
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: trace-state
difficulty: 2
tags: [load-average, process-states, sigstop]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Frozen does not count
intent: [learn, refresh]
trap: true
```

### Stem

Trace the states of job A and job B. After line 5, how many of the two
count toward the load average?

### Code

```bash
sleep 300 &
a=$!
sha1sum /dev/zero &
b=$!
kill -STOP $b
```

### Frames

| After line | A state | B state | A and B counted in load |
| --- | --- | --- | --- |
| 2 | `S` | — | 0 |
| 4 | `S` | `R` | 1 |
| 5 | `S` | `T` | ? |

### Answer

`0`

### Why

Load counts only state R (runnable) and state D (uninterruptible, usually
I/O) — proc_loadavg(5). `S` is an ordinary sleep, and `T` is stopped: a
frozen CPU hog stops adding to load the moment SIGSTOP lands.

### Verified-output
```console
after 3: A=S B=R
after 5: A=S B=T
```

Probe: the code above with a 0.3 s sleep and
`echo "after N: A=$(ps -o stat= -p $a) B=$(ps -o stat= -p $b)"` after
lines 4 and 5 (script line numbers 3 and 5 in the probe).

docker ubuntu:24.04 (procps-ng 4.0.4), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Only R and D count; sleeping and stopped tasks don't.

### Launch

#### Format

predict-output

#### Stem

The comments show each job's `ps` state. After line 5, how many of the
two jobs count toward the load average, and why?

#### Code

```bash
sleep 300 &
a=$!                  # A: S
sha1sum /dev/zero &
b=$!                  # A: S   B: R
kill -STOP $b         # A: S   B: T
```

#### Options

- A) `0`: load counts only tasks on a CPU at this very instant
- B) `1`: stopped job B keeps its place in the CPU run queue
- C) `0`: A is in state S and B in T, and load counts only R and D
- D) `1`: A's `sleep` counts, since waiting in sleep is like disk I/O

#### Answer

C

#### Why not

- A) Runnable tasks still waiting for a CPU count too — that is how 64
  workers on 4 CPUs push load toward 64.
- B) SIGSTOP parks the task in state T, off the run queue; proc_loadavg(5)
  counts only jobs in state R or D.
- D) `sleep` is an interruptible sleep (S); only uninterruptible D sleep,
  usually disk I/O, counts.

## linux-L1-05-load-monitoring-essentials-q16

```yaml
id: linux-L1-05-load-monitoring-essentials-q16
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: make-it-break
difficulty: 2
tags: [load-average, shell-arithmetic, alerting]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Rounding down the fire
intent: [refresh, polish]
```

### Stem

This helper decides whether a host is overloaded. Give it a load and CPU
count where the load exceeds the CPUs but it still answers "not
overloaded" (exit status 1).

### Code

```bash
overloaded() {           # $1 = 1-minute load, $2 = CPU count
  local whole=${1%%.*}
  [ "$whole" -gt "$2" ]
}
```

### Goal

Wrong result: exit status 1 while the load is greater than the CPU count.

### Answer

Accept any pair where N < load < N+1 for CPU count N — for example
`overloaded 4.50 4`, `overloaded 4.99 4`, `overloaded 8.2 8`.

### Why

`${1%%.*}` chops the fraction, so 4.99 becomes 4, and `4 -gt 4` is false.
Bash's `[ ]` only compares integers; comparing the real load needs awk or
`bc`, or scaling both sides by 100 before truncating.

### Verified-output
```console
overloaded 4.50 4 -> exit 1
overloaded 4.99 4 -> exit 1
overloaded 5.00 4 -> exit 0
overloaded 12.30 8 -> exit 0
```

docker ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Bash test compares integers; truncation hides the overload.

### Launch

#### Format

debug-snippet

#### Stem

This helper decides whether a host is overloaded. Which call wrongly
answers "not overloaded" (exit status 1)?

#### Code

```bash
overloaded() {           # $1 = 1-minute load, $2 = CPU count
  local whole=${1%%.*}
  [ "$whole" -gt "$2" ]
}
```

#### Options

- A) `overloaded 5.00 4`
- B) `overloaded 12.30 8`
- C) `overloaded 3.99 4`
- D) `overloaded 4.50 4`

#### Answer

D

#### Why not

- A) `${1%%.*}` strips the `.00`, leaving 5, and `5 -gt 4` holds — exit 0,
  correctly overloaded.
- B) A fraction alone does no harm: 12 is still above 8, so it exits 0.
- C) 3.99 is below the 4 CPUs, so "not overloaded" is the right answer;
  truncating to 3 does not change it.

## linux-L1-05-load-monitoring-essentials-q17

```yaml
id: linux-L1-05-load-monitoring-essentials-q17
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: min-edit
difficulty: 2
tags: [top, batch-mode, memory-columns]
source: https://man7.org/linux/man-pages/man1/top.1.html
last-verified: 2026-09-26
status: verified
title: Sorted by the wrong hunger
intent: [learn, refresh]
```

### Stem

You suspect a memory hog, but this snapshot is sorted by CPU and the hog
is off-screen. Minimal edit so the rows are sorted by memory?

### Code

```console
$ top -b -n 1 -w 100 | sed -n '7,10p'
    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
   4746 root      25   5    6932   2856   2352 R  90.9   0.0   0:01.98 sha1sum
      1 root      20   0    2280     76      4 S   0.0   0.0   0:00.00 sleep
   4392 root      20   0       0      0      0 Z   0.0   0.0   0:00.00 sleep
```

### Expected

The same header with rows ordered by `%MEM`, largest first — the 300 MB
`python3` at the top.

### Answer

Add `-o %MEM`: `top -b -n 1 -w 100 -o %MEM | sed -n '7,10p'` (accepted:
`-o %MEM` anywhere among top's flags; `-o RES` also sorts by memory)

### Why

`-o` overrides the sort field for this run without touching the saved
configuration, which makes it the scriptable way to get "top by memory"
into a file or a ticket.

### Verified-output
```console
$ top -b -n 1 -w 100 -o %MEM | sed -n '7,10p'
    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND
  15575 root      20   0  324828 316508   5652 S   0.0   3.9   0:00.11 python3
   4809 root      20   0 2201288  91924  57896 S   0.0   1.1   0:01.37 dockerd
   4570 root      20   0 2013376  63996  32948 S   0.0   0.8   0:16.88 containerd
```

Load: a `python3` holding a 300 MB bytearray and one `nice -n 5`
`sha1sum` loop (90.9 %CPU, top of the default CPU sort); both `top`
commands ran back to back.

procps-ng 4.0.4 `top`, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

top -o picks the sort column for one run.

### Launch

#### Format

fill-blank

#### Stem

You suspect a memory hog, but top's default snapshot is sorted by CPU and
the hog is off-screen. Fill the blank so the rows are sorted by memory use.

#### Code

```console
$ top -b -n 1 -w 100 -o ____ | sed -n '7,10p'
```

#### Answer

`%MEM` (accepted: `RES`)

## linux-L1-05-load-monitoring-essentials-q18

```yaml
id: linux-L1-05-load-monitoring-essentials-q18
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: predict-run
difficulty: 2
tags: [nproc, cpu-affinity, load-average]
source: https://man7.org/linux/man-pages/man1/nproc.1.html
last-verified: 2026-09-26
status: verified
title: One CPU, says who
intent: [refresh, polish]
trap: true
```

### Stem

Your triage shell was started under `taskset`. What does the second
command print on this 4-CPU host? Type it.

### Code

```console
$ nproc
4
$ taskset -c 0 nproc
```

### Answer

`1`

### Why

nproc prints "the number of processing units available to the current
process", which honors the affinity mask. Load is machine-wide, so a
pinned shell that divides load by `nproc` overstates saturation; `nproc
--all` reports every installed processor.

### Verified-output
```console
$ nproc
4
$ taskset -c 0 nproc
1
$ taskset -c 0 nproc --all
4
```

docker ubuntu:24.04 (coreutils 9.4), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

nproc counts CPUs you may use; --all counts them all.

### Launch

#### Format

predict-output

#### Stem

Your triage shell was started under `taskset`. What does the second
command print on this 4-CPU host?

#### Code

```console
$ nproc
4
$ taskset -c 0 nproc
```

#### Options

- A) `4`
- B) `0`
- C) `1`
- D) `3`

#### Answer

C

#### Why not

- A) nproc honours the affinity mask; `nproc --all` is the variant that
  still prints 4 under `taskset -c 0`.
- B) nproc prints a count of usable CPUs, not the number of the CPU it
  runs on; CPU 0 is the one CPU in the mask.
- D) `-c 0` lists the CPUs to run on, not the ones to keep away from.

## linux-L1-05-load-monitoring-essentials-q19

```yaml
id: linux-L1-05-load-monitoring-essentials-q19
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: mcq
difficulty: 2
tags: [proc, loadavg, threads]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: 808 of what
intent: [refresh, polish]
variant-of: linux-L1-05-load-monitoring-essentials-q10
```

### Stem

`/proc/loadavg` reads `3.75 2.87 2.10 5/808 4683`. What is the 808?

### Options

- A) Tasks that have run since boot, kept as an ever-growing counter
- B) The pid_max limit for the system, less the kernel's reserved IDs
- C) Tasks runnable right now, averaged across the last fifteen minutes
- D) Scheduling entities (processes and threads) that exist right now

### Answer

D

### Why

proc_loadavg(5): after the slash is "the number of kernel scheduling
entities that currently exist on the system" — threads included, so a
single JVM can add hundreds. The number before the slash (5) is how many
are runnable at this instant.

### Why not

- A) The file holds no lifetime counter; the last field is the most
  recent PID, which is where that idea comes from.
- B) pid_max lives in `/proc/sys/kernel/pid_max`, not in loadavg.
- C) Nothing after the averages is averaged; `5/808` is a snapshot.

### Handle

After the slash: every thread that exists right now.

## linux-L1-05-load-monitoring-essentials-q20

```yaml
id: linux-L1-05-load-monitoring-essentials-q20
skill: linux
level: L1
lesson: linux-L1-05-load-monitoring-essentials
format: mcq
difficulty: 2
tags: [load-average, d-state, nfs]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Sixty-four stuck writers
intent: [refresh, polish]
variant-of: linux-L1-05-load-monitoring-essentials-q12
```

### Stem

Same 4-CPU host, same 64 workers — but this time every worker is blocked
writing to an NFS server that stopped answering. What do you see?

### Options

- A) Load stays near zero, since tasks blocked on I/O are asleep and
  not running
- B) Load climbs toward 64 while the CPUs sit mostly idle; D-state
  waiters count
- C) Load stops at 4.00, since the average cannot exceed the number of
  CPUs present
- D) Load climbs toward 64 and every CPU pins at 100% sys retrying the
  NFS calls

### Answer

B

### Why

Tasks blocked on an unresponsive NFS server sit in uninterruptible sleep
(D), and Linux load counts D alongside R. So load reaches ~64 with the
CPUs doing almost nothing — the same number as the CPU-bound case, for
the opposite reason. Check `%idle`/`wa` before believing load means CPU.

### Why not

- A) That holds for ordinary S sleep; D sleep is exactly the kind that
  counts.
- C) Load has no cap; that is why it can flag saturation at all.
- D) Blocked tasks do not spin; retries happen on timers, and the CPUs
  stay idle.

### Handle

Same load number, opposite cause: check idle before blaming CPU.
