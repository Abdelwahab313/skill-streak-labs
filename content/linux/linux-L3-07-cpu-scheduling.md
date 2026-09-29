---
lesson: linux-L3-07-cpu-scheduling
title: "CPU scheduling: CFS/EEVDF, nice, affinity"
skill: linux
track: cpu-process
level: L3
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-26
---

## linux-L3-07-cpu-scheduling-q01

```yaml
id: linux-L3-07-cpu-scheduling-q01
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: mcq
difficulty: 3
tags: [nice, priority-range]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Nicer means slower
intent: [learn, refresh]
```

### Stem

What is the range of nice values, and which end runs first under
contention?

### Options

- A) −20 to 19, where −20 is the most favorable to the process (highest
  priority)
- B) −20 to 19, where 19 is the most favorable to the process (highest
  priority)
- C) 0 to 99, where 99 preempts everything below it, including the
  kernel threads
- D) 1 to 40, where 20 is the neutral default automatically given to
  new processes

### Answer

A

### Why

Niceness spans −20 (least "nice", most CPU-favored) through 0 (default)
to +19 (most yielding). It scales a task's scheduler weight within the
normal time-sharing class, so lower numbers win proportionally more CPU
under contention — it is a bias, not a strict priority.

### Why not

- B) Inverting the scale is the most common nice mistake; "nicer" (higher
  number) means *giving way*, not going first.
- C) 0–99 with strict preemption describes real-time priorities
  (`SCHED_FIFO`/`SCHED_RR`), a different scheduling class.
- D) 1–40 is the offset scale `RLIMIT_NICE` uses (20 − nice), which
  getrlimit(2) documents; the user-facing nice range is −20..19.

### Handle

−20 is greediest, +19 is nicest; zero is default.

## linux-L3-07-cpu-scheduling-q02

```yaml
id: linux-L3-07-cpu-scheduling-q02
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: command-recall
difficulty: 3
tags: [renice, nice, running-process]
source: https://man7.org/linux/man-pages/man1/renice.1.html
last-verified: 2026-09-26
status: verified
title: Tell the backup to relax
intent: [refresh]
```

### Stem

A running backup (PID 5150) is starving interactive work. Which command
lowers its CPU priority to the weakest setting without restarting it?

### Answer

`renice -n 19 -p 5150` (`renice 19 5150` is the accepted short form)

### Why

`renice` changes the niceness of a live process (or a user's/group's
processes with `-u`/`-g`), where `nice` only applies at launch. Setting
+19 makes the backup yield to any normal-priority work while still
consuming idle CPU — usually the right fix for "batch job hurts the
service".

### Handle

nice is for launch; renice is for running processes.

## linux-L3-07-cpu-scheduling-q03

```yaml
id: linux-L3-07-cpu-scheduling-q03
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: mcq
difficulty: 3
tags: [nice, privileges, rlimit-nice]
source: https://man7.org/linux/man-pages/man2/setpriority.2.html
last-verified: 2026-09-26
status: verified
title: Going up is free
intent: [learn, refresh]
```

### Stem

An unprivileged user runs `renice -n -5 -p 5150` on their own process
(currently nice 0) and gets "Permission denied". Why?

### Options

- A) Only the process itself may change its niceness; other processes
  can never adjust it at all
- B) renice requires the target to be stopped first, and the process is
  still running at the moment
- C) Lowering nice is privileged: without `CAP_SYS_NICE` or an
  `RLIMIT_NICE` grant, users only go up
- D) Negative niceness is reserved for kernel threads, so −5 is an
  invalid value for any user process

### Answer

C

### Why

Unprivileged users may make processes *nicer* (increase the value) but
not the reverse — otherwise everyone would run at −20. setpriority(2),
which renice calls: lowering the nice value without `CAP_SYS_NICE` fails
with `EACCES` ("Permission denied"); since Linux 2.6.12 an unprivileged
process may do it within its `RLIMIT_NICE` soft limit (limits.conf). "I reniced it to −10" in a war story implies
someone had root.

### Why not

- A) Ownership (same UID) or privilege is what matters; processes
  routinely renice other processes.
- B) renice operates on running processes by design; no stop is
  involved.
- D) User processes can hold any nice from −20 to 19 — given the
  privilege to set it.

### Verified-output
```console
$ renice -n -5 -p 25
renice: failed to set priority for 25 (process ID): Permission denied
```

Run as an unprivileged user `u` on its own `sleep`.

docker run --init ubuntu:24.04 (util-linux 2.39.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Anyone can be nicer; being greedier needs privilege.

## linux-L3-07-cpu-scheduling-q04

```yaml
id: linux-L3-07-cpu-scheduling-q04
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: fill-blank
difficulty: 3
tags: [taskset, cpu-affinity]
source: https://man7.org/linux/man-pages/man1/taskset.1.html
last-verified: 2026-09-26
status: verified
title: A list, not a mask
intent: [refresh, polish]
variant-of: linux-L3-07-cpu-scheduling-q14
```

### Stem

Fill the blank so the process starts allowed to run only on CPUs 0
through 3.

### Code

```console
$ taskset -c ____ ./ingest-worker
```

### Answer

`0-3` (accepted: `0,1,2,3`)

### Why

`taskset -c` takes a CPU list (ranges and commas) and applies it via
`sched_setaffinity(2)`; the kernel will then only ever schedule the
process on that mask, which children inherit across fork/exec.
Programs can read the same mask back with `sched_getaffinity(2)` —
that is what `nproc` respects, which is why a pinned process sees
fewer CPUs.

### Handle

With -c, taskset takes lists like 0-3.

## linux-L3-07-cpu-scheduling-q05

```yaml
id: linux-L3-07-cpu-scheduling-q05
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: command-recall
difficulty: 3
tags: [chrt, scheduling-policy]
source: https://man7.org/linux/man-pages/man1/chrt.1.html
last-verified: 2026-09-26
status: verified
title: Which class is it in
intent: [learn, refresh]
```

### Stem

Which command shows the scheduling policy and real-time priority of the
running process 5150?

### Answer

`chrt -p 5150`

### Why

`chrt -p <pid>` prints the current policy (`SCHED_OTHER`, `SCHED_FIFO`,
`SCHED_RR`, …) and RT priority; with a priority argument it *sets* them
(e.g. `chrt -f -p 50 5150` for FIFO/50). It is the standard check when
you suspect a process was — or should be — moved out of the normal
time-sharing class.

### Handle

chrt -p reads policy and priority; add a number to set.

## linux-L3-07-cpu-scheduling-q06

```yaml
id: linux-L3-07-cpu-scheduling-q06
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: mcq
difficulty: 4
tags: [sched-fifo, sched-rr, real-time]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Equals under FIFO
intent: [refresh, polish]
```

### Stem

Two threads run at the same real-time priority and are both always
runnable on one CPU. How do `SCHED_FIFO` and `SCHED_RR` differ in
handling them?

### Options

- A) FIFO alternates them on every timer tick, while RR lets the first
  one run until it is complete
- B) Under FIFO the running thread keeps the CPU until it blocks or
  yields; RR rotates equals per quantum
- C) RR gradually boosts whichever thread waited longest to a higher
  priority; FIFO keeps priorities fixed
- D) FIFO applies only to kernel threads and RR only to user threads,
  so the two never actually compete

### Answer

B

### Why

Both are fixed-priority classes and identical across *different*
priorities (higher always preempts). The difference appears among
equals: sched(7) — a FIFO thread runs until it blocks, yields, or a
higher-priority thread preempts it, so an equal-priority peer can wait
indefinitely; RR adds a time slice (see `sched_rr_get_interval`) after
which the thread goes to the tail of its priority queue.

### Why not

- A) It is the reverse: FIFO has no tick-based rotation at all.
- C) No aging exists in either class; RT priorities change only when
  explicitly set.
- D) Both classes are available to user space (with privilege) and to
  kernel threads alike.

### Handle

FIFO never rotates equals; RR adds a time slice.

## linux-L3-07-cpu-scheduling-q07

```yaml
id: linux-L3-07-cpu-scheduling-q07
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: mcq
difficulty: 4
tags: [static-priority, sched-other, real-time]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Zero is healthy
intent: [refresh, polish]
variant-of: linux-L3-07-cpu-scheduling-q13
```

### Stem

`chrt -p` reports a busy server process as `SCHED_OTHER` with
`current priority: 0`. The admin wants it "priority 10". What does the
0 signify?

### Options

- A) The process has been demoted to the idle class, and now runs only
  when nothing else is runnable
- B) The priority field failed to read; live processes always carry a
  nonzero scheduling priority
- C) A misconfiguration: normal processes should sit at priority 20 to
  mirror their default nice
- D) Every normal-class task has static priority 0; the 1–99 scale
  belongs to the RT classes alone

### Answer

D

### Why

sched(7): `SCHED_OTHER` (and BATCH/IDLE) must use static priority 0;
priorities 1–99 exist only for `SCHED_FIFO`/`SCHED_RR`, which always
preempt priority-0 classes. "Give it priority 10" therefore means
either a nice adjustment inside the normal class, or an explicit —
and much more dangerous — move into an RT class with `chrt`.

### Why not

- A) The idle class is a distinct policy (`SCHED_IDLE`), not implied
  by priority 0.
- B) 0 is the correct, healthy value for every normal task; nothing
  failed.
- C) 20 is nice 0 on the kernel's 0–39 nice encoding (field 18 of
  `/proc/<pid>/stat`); the static priority of normal tasks is 0.

### Handle

Normal tasks are priority 0; nice is their only dial.

## linux-L3-07-cpu-scheduling-q08

```yaml
id: linux-L3-07-cpu-scheduling-q08
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: what-breaks
difficulty: 4
tags: [sched-fifo, starvation, rt-throttling]
source: https://docs.kernel.org/scheduler/sched-rt-group.html
last-verified: 2026-09-26
status: verified
title: Five percent of a box
intent: [refresh, polish]
trap: true
```

### Stem

On a single-CPU edge device, an engineer sets their control loop to
`SCHED_FIFO` priority 99. A bug makes it spin without ever blocking.
What does the system look like?

### Scenario

Default settings are in place (`sched_rt_runtime_us = 950000`,
`sched_rt_period_us = 1000000`).

### Options

- A) The machine is nearly frozen: shells, daemons and most kernel work
  share ~5% of the CPU each second
- B) A watchdog demotes the spinning thread to `SCHED_OTHER` after a few
  seconds, and the system recovers
- C) Nothing unusual: the spinner and other tasks still alternate on the
  CPU through fair time slices
- D) A kernel panic within seconds, since FIFO tasks may not exceed one
  full period of runtime

### Answer

A

### Why

FIFO-99 preempts every normal task unconditionally; a spinning RT task
would own the CPU forever without a starvation guard. The defaults
reserve 50 ms of each second for fair tasks — enforced by RT throttling
(docs.kernel.org, sched-rt-group) and, from 6.12, also by the per-CPU
fair deadline server. That sliver keeps SSH barely
alive, but the box is effectively down. RT classes need code with
proven blocking points.

### Why not

- B) No automatic demotion exists; the policy stays until changed by
  something that manages to run.
- C) RT versus normal is not weighted sharing — fair-class tasks never
  preempt a runnable FIFO-99 thread.
- D) Exceeding the RT budget throttles the RT task, not the kernel; the
  mechanism is a limiter, not an assertion.

### Verified-output
```console
Average:      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
Average:        0        99    4.59    0.20    0.00  106.79    4.79     -  sha1sum
Average:        0       100   84.63   10.38    0.00    4.79   95.01     -  sha1sum
```

PID 100: `taskset -c 3 chrt -f 99 sha1sum /dev/zero`; PID 99: a nice-0
`sha1sum` on the same CPU. `pidstat -u -p 99,100 5 1`, `Average:` lines,
with the defaults (`sched_rt_runtime_us` 950000). This 6.8 kernel has no
fair server (no `sched/fair_server` in debugfs), so the ~5% comes from
RT throttling alone.

docker run --privileged --init ubuntu:24.04 (sysstat 12.6.1), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

A spinning FIFO-99 leaves everyone else about 5%.

## linux-L3-07-cpu-scheduling-q09

```yaml
id: linux-L3-07-cpu-scheduling-q09
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: version-shift
difficulty: 4
tags: [eevdf, cfs, scheduler-history]
source: https://docs.kernel.org/scheduler/sched-eevdf.html
last-verified: 2026-09-26
status: verified
title: CFS retired quietly
intent: [refresh, polish]
min-version: "Linux kernel 6.6"
```

### Stem

Since kernel 6.6, which scheduler runs normal (`SCHED_OTHER`) tasks,
and what did it replace?

### Options

- A) The O(1) scheduler returned, replacing CFS to cut scheduling
  overhead on large machines
- B) EEVDF (Earliest Eligible Virtual Deadline First) replaced CFS as
  the fair-class scheduler
- C) BORE replaced CFS after being merged from the gaming-focused
  community patch sets
- D) EEVDF replaced the real-time classes, while CFS still handles all
  normal time-sharing tasks

### Answer

B

### Why

Kernel 6.6 began replacing CFS with EEVDF: tasks with lag ≥ 0 are
eligible, each gets a virtual deadline, and the scheduler picks the
eligible task with the earliest one (nice still sets the task's weight). The
class structure is unchanged: EEVDF is the new engine *inside* the fair
class; FIFO/RR sit above it as before. A runbook written for CFS
tunables (`sched_latency_ns` and friends) predates this.

### Why not

- A) The O(1) scheduler is the pre-2007 design CFS itself replaced;
  it never came back.
- C) BORE is an out-of-tree CFS/EEVDF tweak; it was never mainlined as
  the default.
- D) Backwards: the RT classes were untouched; EEVDF took over the
  *fair* (normal) class.

### Handle

EEVDF replaced CFS inside the fair class; nice still works.

### Launch

#### Format

mcq

#### Stem

Since kernel 6.6, which scheduler runs normal (`SCHED_OTHER`) tasks,
and what did it replace?

#### Options

- A) The O(1) scheduler returned, replacing CFS to cut scheduling
  overhead on large machines
- B) EEVDF (Earliest Eligible Virtual Deadline First) replaced CFS as
  the fair-class scheduler
- C) BORE replaced CFS after being merged from the gaming-focused
  community patch sets
- D) EEVDF replaced the real-time classes, while CFS still handles all
  normal time-sharing tasks

#### Answer

B

#### Why not

- A) The O(1) scheduler is the pre-2007 design CFS itself replaced;
  it never came back.
- C) BORE is an out-of-tree CFS/EEVDF tweak; it was never mainlined as
  the default.
- D) Backwards: the RT classes were untouched; EEVDF took over the
  *fair* (normal) class.

## linux-L3-07-cpu-scheduling-q10

```yaml
id: linux-L3-07-cpu-scheduling-q10
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: predict-run
difficulty: 3
tags: [nice, niceness-inheritance]
source: https://man7.org/linux/man-pages/man1/nice.1.html
last-verified: 2026-09-26
status: verified
title: Nice all the way down
intent: [learn, refresh]
```

### Stem

What does this print? Type it.

### Code

```console
$ nice -n 5 nice
```

### Answer

`5`

### Why

`nice` with no command prints the current niceness. The outer invocation
runs its command (the inner `nice`) with niceness raised by 5 from the
shell's 0, and niceness is inherited — so the inner one reports 5. Handy
mnemonic for both facts: the adjustment is *relative*, and children
inherit it.

### Verified-output
```console
$ nice -n 5 nice
5
```

docker run --init ubuntu:24.04 (coreutils 9.4), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

nice adds to the current value, and children inherit it.

### Launch

#### Format

predict-output

#### Stem

The shell runs at niceness 0. What does this print?

#### Code

```console
$ nice -n 5 nice
```

#### Options

- A) `0`
- B) `5`
- C) `15`
- D) `-5`

#### Answer

B

#### Why not

- A) The inner `nice` is the outer one's child, and niceness is
  inherited — it reports the raised value, not the shell's.
- C) With no command, nice only prints the current niceness; its
  default +10 applies only when it runs a command.
- D) A positive `-n` adds to niceness, making the command yield more;
  it does not subtract.

## linux-L3-07-cpu-scheduling-q11

```yaml
id: linux-L3-07-cpu-scheduling-q11
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: debug-snippet
difficulty: 3
tags: [taskset, cpu-affinity, serialization]
source: https://man7.org/linux/man-pages/man1/taskset.1.html
last-verified: 2026-09-26
status: verified
title: Cache locality, one core
intent: [learn, polish]
```

### Stem

To "improve cache locality", a deploy script pins every worker of a
CPU-bound service to the same core. Throughput collapses. What went
wrong?

### Code

```bash
for pid in $(pgrep -f ingest-worker); do
    taskset -p -c 0 "$pid"
done
```

### Options

- A) `taskset -p` clears each worker's page cache when it changes the
  mask, so they all refault their data
- B) The pinning triggered the RT throttle, which caps any single CPU at
  95% across all its pinned tasks
- C) Repeated `taskset -p` calls stack: each invocation further halves
  the target's scheduler weight
- D) All the CPU-bound workers now time-share CPU 0 while the other
  cores sit idle; affinity only restricts

### Answer

D

### Why

An affinity mask is an upper bound on where a task may run; pinning
every busy worker to one core serializes them onto one core's capacity
(and the "shared cache" they now fight over is one core's L1/L2).
Sensible pinning spreads workers — and reserving a core additionally
requires keeping *other* work off it (cpusets/`isolcpus`), which taskset
alone never does.

### Why not

- A) Affinity changes never touch the page cache; at worst a migrating
  task refills its *CPU* caches once.
- B) The RT throttle governs real-time-class runtime, and these workers
  are in the normal class.
- C) taskset sets a mask idempotently; it has no interaction with
  scheduler weights.

### Verified-output
```console
$ pidstat -u -C sha1sum 5 1
Linux 6.8.0-134-generic (31529592bbd7) 	09/26/26 	_aarch64_	(4 CPU)

19:12:23      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
19:12:28        0        67   22.16    2.79    0.00   74.85   24.95     0  sha1sum
19:12:28        0        68   22.16    2.99    0.00   75.25   25.15     0  sha1sum
19:12:28        0        69   22.55    2.20    0.00   75.05   24.75     0  sha1sum
19:12:28        0        70   22.16    2.59    0.00   75.05   24.75     0  sha1sum
```

Stand-in: four `sha1sum /dev/zero` workers on a 4-CPU host, pinned with
the loop above using `pgrep -x sha1sum`. Each gets a quarter of CPU 0 and
spends 75% of its time in `%wait` (runnable, queued).

docker run --init ubuntu:24.04 (sysstat 12.6.1), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Affinity restricts where tasks run; it reserves nothing.

## linux-L3-07-cpu-scheduling-q12

```yaml
id: linux-L3-07-cpu-scheduling-q12
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: predict-run
difficulty: 4
tags: [rt-throttling, sysctl, defaults]
source: https://docs.kernel.org/scheduler/sched-rt-group.html
last-verified: 2026-09-26
status: verified
title: The ninety-five percent budget
intent: [refresh, polish]
```

### Stem

On a stock kernel with default settings, what does this print? Type it.

### Code

```console
$ cat /proc/sys/kernel/sched_rt_runtime_us
```

### Answer

`950000`

### Why

The default RT budget is 950000 µs of real-time execution per
1000000 µs period (`sched_rt_period_us`): RT tasks may monopolize at
most 95% of CPU time each second, chosen "so that a run-away real-time
tasks will not lock up the machine". Writing `-1` removes the RT limit —
and the first thing to check when RT tasks mysteriously stall 50 ms each
second.

### Verified-output
```console
$ cat /proc/sys/kernel/sched_rt_runtime_us
950000
```

docker run --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

950000 of 1000000 µs: RT gets 95% at most.

### Launch

#### Format

predict-output

#### Stem

On a stock kernel with default settings, what do these two reads print,
in order?

#### Code

```console
$ cat /proc/sys/kernel/sched_rt_runtime_us /proc/sys/kernel/sched_rt_period_us
```

#### Options

- A) `-1` then `1000000`
- B) `1000000` then `1000000`
- C) `950000` then `1000000`
- D) `50000` then `1000000`

#### Answer

C

#### Why not

- A) `-1` is the value that removes the RT limit; it is opt-in, not the
  default.
- B) A runtime equal to the period would let a runaway RT task hold the
  CPU for the whole second; the default keeps 5% back.
- D) 50000 µs is the slice left over for fair tasks, not the RT
  runtime itself.

## linux-L3-07-cpu-scheduling-q13

```yaml
id: linux-L3-07-cpu-scheduling-q13
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: predict-run
difficulty: 3
tags: [chrt, sched-other, static-priority]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Your shell's rank
intent: [learn, refresh]
```

### Stem

What number does the second line of output end with? Type it.

### Code

```console
$ chrt -p $$
```

### Answer

`0`

### Why

An ordinary shell runs in `SCHED_OTHER`, and sched(7) fixes the static
priority of every OTHER, BATCH and IDLE task at 0. The only lever inside
that class is nice; numbers 1–99 appear only after a move to FIFO or RR.

### Verified-output
```console
$ chrt -p $$
pid 7's current scheduling policy: SCHED_OTHER
pid 7's current scheduling priority: 0
```

docker run --init ubuntu:24.04 (util-linux 2.39.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

SCHED_OTHER always reports priority 0.

### Launch

#### Format

predict-output

#### Stem

You run this from an ordinary login shell (PID 7). Which second line
does it print?

#### Code

```console
$ chrt -p $$
```

#### Options

- A) `pid 7's current scheduling priority: 0`
- B) `pid 7's current scheduling priority: 20`
- C) `pid 7's current scheduling priority: 1`
- D) `pid 7's current scheduling priority: 120`

#### Answer

A

#### Why not

- B) 20 is nice 0 on the kernel's 0–39 nice encoding; chrt reports the
  static priority, which is 0 for every normal task.
- C) 1–99 is the RT classes' scale (`chrt -m`: SCHED_OTHER 0/0); a
  normal task does not sit at its bottom.
- D) 120 is the kernel's internal prio for nice 0 (`prio` in
  `/proc/<pid>/sched`), not the policy priority chrt shows.

## linux-L3-07-cpu-scheduling-q14

```yaml
id: linux-L3-07-cpu-scheduling-q14
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: min-edit
difficulty: 3
tags: [taskset, cpu-affinity, cli-syntax]
source: https://man7.org/linux/man-pages/man1/taskset.1.html
last-verified: 2026-09-26
status: verified
title: Parsed as hex, rejected
intent: [refresh, polish]
```

### Stem

An old script pinned worker 40 to CPU 0; you want it back on all four
CPUs. Minimal edit?

### Code

```console
$ taskset -p 0-3 40
taskset: failed to parse CPU mask: 0-3
```

### Expected

`pid 40's new affinity list: 0-3`

### Answer

Add `-c`: `taskset -cp 0-3 40` (accepted: `taskset -p -c 0-3 40`,
`taskset -p f 40`)

### Why

Without `-c`, taskset reads its argument as a hexadecimal bitmask
("lowest order bit corresponding to the first logical CPU"), and `0-3`
is not hex. `-c` switches to a CPU list. The mask form `f` (binary 1111)
would also mean CPUs 0–3.

### Verified-output
```console
$ taskset -cp 0-3 40
pid 40's current affinity list: 0
pid 40's new affinity list: 0-3
```

docker run --init ubuntu:24.04 (util-linux 2.39.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

taskset reads hex masks unless -c says list.

### Launch

#### Format

fill-blank

#### Stem

An old script pinned worker 40 to CPU 0; you want it back on all four
CPUs, but `taskset -p 0-3 40` fails with `failed to parse CPU mask:
0-3`. Fill in the one missing option.

#### Code

```console
$ taskset ____ -p 0-3 40
```

#### Answer

`-c` (accepted: `--cpu-list`)

## linux-L3-07-cpu-scheduling-q15

```yaml
id: linux-L3-07-cpu-scheduling-q15
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: tap-line
difficulty: 3
tags: [nice, batch-jobs, shell-scripting]
source: https://man7.org/linux/man-pages/man2/nice.2.html
last-verified: 2026-09-26
status: verified
title: Minus means more
intent: [refresh, polish]
trap: true
```

### Stem

This nightly job was written to stay out of the API's way, yet the API
slows down every night at 02:00. Tap the line responsible.

### Code

```bash
#!/bin/bash
# nightly reindex: must never slow the API
for shard in 1 2 3 4; do
  nice -n -10 ./reindex --shard "$shard" &
done
wait
```

### Bug

`-n -10` raises the shards' priority; yielding needs a positive value
such as `-n 19`.

### Answer

4

### Why

nice(2): the range is "+19 (low priority) to -20 (high priority)". Run
as root (as cron jobs often are), `nice -n -10` succeeds and gives four
CPU-bound shards roughly ten times the weight of the nice-0 API. The
comment says "yield"; the sign says "outrank".

### Why not

- Line 3: four shards is the job's intended parallelism; the count is
  not what hurts.
- Line 5: `done` only closes the loop that starts the shards in parallel.
- Line 6: `wait` just holds the script until the shards finish.

### Verified-output
```console
$ ps -o pid,ni,args --ppid 46
    PID  NI COMMAND
     48 -10 sleep 300
     49 -10 sleep 300
     50 -10 sleep 300
     51 -10 sleep 300
```

Stand-in `./reindex`: a script that `exec`s `sleep 300`; the loop ran as
root.

docker run --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Negative nice is a promotion, not a courtesy.

### Launch

#### Format

debug-snippet

#### Stem

This nightly job, run from root's crontab, was written to stay out of
the API's way, yet the API slows down every night at 02:00. What is
the bug?

#### Code

```bash
#!/bin/bash
# nightly reindex: must never slow the API
for shard in 1 2 3 4; do
  nice -n -10 ./reindex --shard "$shard" &
done
wait
```

#### Options

- A) Line 3: four parallel shards outweigh the API whatever nice value they carry
- B) Line 4: the `&` backgrounds each shard, and background jobs drop back to nice 0
- C) Line 6: `wait` keeps the parent shell spinning on a CPU until the shards end
- D) Line 4: `-n -10` raises the shards' priority; yielding needs a positive value

#### Answer

D

#### Why not

- A) Nice sets weight per task; at nice 19 four shards would each carry
  a tiny share — the parallelism is the intended design.
- B) Niceness is inherited by the backgrounded children: all four ran
  at NI -10 in the verified run.
- C) `wait` blocks until the shards finish; it holds the script, not
  a CPU.

## linux-L3-07-cpu-scheduling-q16

```yaml
id: linux-L3-07-cpu-scheduling-q16
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: trace-state
difficulty: 3
tags: [nice, niceness-inheritance, renice]
source: https://man7.org/linux/man-pages/man2/setpriority.2.html
last-verified: 2026-09-26
status: verified
title: Renicing the parent only
intent: [learn, polish]
trap: true
```

### Stem

Run as root, trace the nice value of each process. After line 5, what
is sleep 1's nice value?

### Code

```bash
nice -n 5 bash -c '
  sleep 300 &
  nice -n 3 sleep 300 &
  renice -n 0 -p $$
  sleep 300 &
'
```

### Frames

| After line | Shell | sleep 1 | sleep 2 | sleep 3 |
| --- | --- | --- | --- | --- |
| 3 | 5 | 5 | 8 | — |
| 5 | 0 | ? | (not shown) | 0 |

### Answer

`5`

### Why

Niceness is copied at fork and then belongs to each process. The shell
starts at 5; sleep 1 inherits 5; sleep 2 adds 3 to its parent's 5 for
8. Renicing the shell to 0 changes the shell alone — sleep 1 keeps 5 —
while children forked afterwards, like sleep 3, inherit the new 0.

### Verified-output
```console
shell=  5 sleep1=  5 sleep2=  8
after renice: shell=  0 sleep1=  5 sleep3=  0
```

Probe: the code above with `ps -o ni= -p <pid>` for each process after
lines 3 and 5, run as root.

docker run --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

renice changes one process; children keep what they inherited.

### Launch

#### Format

predict-output

#### Stem

Run as root, this script reniced its own shell partway through. After
line 5, what are the nice values of sleep 1 and sleep 3?

#### Code

```bash
nice -n 5 bash -c '
  sleep 300 &               # sleep 1  (shell is at 5)
  nice -n 3 sleep 300 &     # sleep 2  (runs at 8)
  renice -n 0 -p $$         # shell now at 0
  sleep 300 &               # sleep 3
'
```

#### Options

- A) sleep 1 at `0`, sleep 3 at `0`
- B) sleep 1 at `5`, sleep 3 at `0`
- C) sleep 1 at `5`, sleep 3 at `5`
- D) sleep 1 at `0`, sleep 3 at `5`

#### Answer

B

#### Why not

- A) renice changes the shell alone; sleep 1 keeps the 5 it copied at
  fork.
- C) Children copy the parent's value when forked; sleep 3 forks after
  the renice, so it copies 0.
- D) Backwards: existing children keep their copy, while new forks copy
  the shell's new 0.

## linux-L3-07-cpu-scheduling-q17

```yaml
id: linux-L3-07-cpu-scheduling-q17
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: read-the-output
difficulty: 3
tags: [chrt, static-priority, scheduling-policy]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Priority ten, rejected
intent: [refresh, polish]
```

### Stem

A teammate plans `chrt -o -p 10 <api-pid>` to "bump the API to priority
10". Given this output, what happens?

### Output

```console
$ chrt -m
SCHED_OTHER min/max priority	: 0/0
SCHED_FIFO min/max priority	: 1/99
SCHED_RR min/max priority	: 1/99
SCHED_BATCH min/max priority	: 0/0
SCHED_IDLE min/max priority	: 0/0
SCHED_DEADLINE min/max priority	: 0/0
```

### Options

- A) It works: the API moves to priority 10 of 99 and preempts the rest
  of the normal-class tasks
- B) It works, but priority 10 under SCHED_OTHER maps onto nice −10, as
  the two scales are shared
- C) It fails: SCHED_OTHER accepts only priority 0, and 1–99 exists
  solely for FIFO and RR
- D) It fails, but only because `-f` must come first; every policy takes
  1–99 given privilege

### Answer

C

### Why

`chrt -m` lists each policy's valid static priorities, and SCHED_OTHER's
range is 0/0 (sched(7): OTHER, BATCH and IDLE "must" use 0). The command
is rejected outright. Favoring the API inside the normal class is a
nice or `cpu.weight` job; 1–99 means leaving the class entirely.

### Why not

- A) Normal-class tasks have no numeric rank to raise; only the RT
  classes use 1–99.
- B) Nice and static priority are separate settings; chrt never
  translates one into the other.
- D) Policy flags change the class; BATCH and IDLE are 0/0 too.

### Verified-output
```console
$ chrt -o -p 10 38
chrt: unsupported priority value for the policy: 10: see --max for valid range
```

docker run --init ubuntu:24.04 (util-linux 2.39.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

OTHER, BATCH and IDLE are 0/0; 1–99 is RT only.

### Launch

#### Format

debug-snippet

#### Stem

A teammate plans `chrt -o -p 10 <api-pid>` to "bump the API to priority
10". Given this output, what happens?

#### Code

```console
$ chrt -m
SCHED_OTHER min/max priority	: 0/0
SCHED_FIFO min/max priority	: 1/99
SCHED_RR min/max priority	: 1/99
SCHED_BATCH min/max priority	: 0/0
SCHED_IDLE min/max priority	: 0/0
SCHED_DEADLINE min/max priority	: 0/0
```

#### Options

- A) It works: the API moves to priority 10 of 99 and preempts the rest
  of the normal-class tasks
- B) It works, but priority 10 under SCHED_OTHER maps onto nice −10, as
  the two scales are shared
- C) It fails: SCHED_OTHER accepts only priority 0, and 1–99 exists
  solely for FIFO and RR
- D) It fails, but only because `-f` must come first; every policy takes
  1–99 given privilege

#### Answer

C

#### Why not

- A) Normal-class tasks have no numeric rank to raise; only the RT
  classes use 1–99.
- B) Nice and static priority are separate settings; chrt never
  translates one into the other.
- D) Policy flags change the class; BATCH and IDLE are 0/0 too.

## linux-L3-07-cpu-scheduling-q18

```yaml
id: linux-L3-07-cpu-scheduling-q18
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: read-the-output
difficulty: 4
tags: [nice, scheduler-weight, pidstat]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Ten steps, nine to one
intent: [learn, refresh]
trap: true
```

### Stem

Two CPU-bound jobs share CPU 3; PID 83 was started with `nice -n 10`.
Why is the split this lopsided?

### Output

```console
$ pidstat -u -p 82,83 5 1
Linux 6.8.0-134-generic (31529592bbd7) 	09/26/26 	_aarch64_	(4 CPU)

19:12:29      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
19:12:34        0        82   81.64    8.78    0.00    9.58   90.42     3  sha1sum
19:12:34        0        83    8.58    1.00    0.00   90.22    9.58     3  sha1sum
```

### Options

- A) Nice 10 caps PID 83 at 10% of a CPU, a fixed ceiling that applies
  even when the core is idle
- B) PID 83 hit the RT throttle, which reserves just 5% of each CPU for
  tasks running at positive nice
- C) Each nice step scales weight by about 1.25x, so ten steps give a
  weight ratio of roughly 9:1
- D) PID 83 spent most of its time blocked on I/O, which pidstat reports
  here in the `%wait` column

### Answer

C

### Why

sched(7): each unit of nice difference is "a factor of 1.25 in the
degree to which the scheduler favors the higher priority process".
1.25^10 ≈ 9.3, so on a contended CPU the split lands near 90/10 — far
more than "slightly lower priority". Alone on a core, PID 83 would still
get the whole CPU.

### Why not

- A) Nice is a weight, not a ceiling; with no competitor it uses 100%.
- B) RT throttling limits real-time tasks; both jobs here are
  SCHED_OTHER.
- D) pidstat's `%wait` is time runnable but waiting for the CPU; hashing
  `/dev/zero` never blocks on I/O.

### Verified-output
Output above is verbatim (`Average:` block trimmed, same values). PID 82:
`taskset -c 3 sha1sum /dev/zero`; PID 83: the same under `nice -n 10`.

docker run --init ubuntu:24.04 (sysstat 12.6.1), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Each nice step is about 1.25x weight; it compounds.

### Launch

#### Format

debug-snippet

#### Stem

Two CPU-bound jobs share CPU 3; PID 83 was started with `nice -n 10`.
Why is the split this lopsided?

#### Code

```console
$ pidstat -u -p 82,83 5 1
19:12:29      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
19:12:34        0        82   81.64    8.78    0.00    9.58   90.42     3  sha1sum
19:12:34        0        83    8.58    1.00    0.00   90.22    9.58     3  sha1sum
```

#### Options

- A) Nice 10 caps PID 83 at 10% of a CPU, a fixed ceiling that applies
  even when the core is idle
- B) PID 83 hit the RT throttle, which reserves just 5% of each CPU for
  tasks running at positive nice
- C) Each nice step scales weight by about 1.25x, so ten steps give a
  weight ratio of roughly 9:1
- D) PID 83 spent most of its time blocked on I/O, which pidstat reports
  here in the `%wait` column

#### Answer

C

#### Why not

- A) Nice is a weight, not a ceiling; with no competitor it uses 100%.
- B) RT throttling limits real-time tasks; both jobs here are
  SCHED_OTHER.
- D) pidstat's `%wait` is time runnable but waiting for the CPU; hashing
  `/dev/zero` never blocks on I/O.

## linux-L3-07-cpu-scheduling-q19

```yaml
id: linux-L3-07-cpu-scheduling-q19
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: review-diff
difficulty: 4
tags: [sched-fifo, starvation, chrt]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Real-time for throughput
intent: [refresh, polish]
```

### Stem

A PR makes the ingest service "faster under load". One line must be
blocked before merge: which, and which comment names the real risk?

### Diff

```diff
--- a/bin/start-ingest
+++ b/bin/start-ingest
@@ -1,3 +1,3 @@
 #!/bin/bash
 ulimit -n 65536
-exec ./ingest --threads 8
+exec chrt -f 50 ./ingest --threads 8
```

### Comments

- A) line 7: eight busy FIFO threads outrank every normal task, so
  shells and daemons queue behind them
- B) line 5: a 65536 fd limit needs a matching sysctl, or ingest fails
  at startup under this change
- C) line 6: dropping the old exec line leaves bash as the parent, so
  signals stop reaching ingest
- D) line 7: FIFO 50 sits below the IRQ threads' priority, so the change
  gains ingest nothing at all

### Answer

line 7, A

### Why

A FIFO thread preempts every SCHED_OTHER task and keeps the CPU until
it blocks. Eight CPU-bound ingest threads can fill eight CPUs; on a host
with eight or fewer, normal work — shells, health checks, the API —
gets only what the fair-task reserve allows. Throughput belongs in the
fair class (nice, `cpu.weight`), not in RT.

### Why not

- B) The fd limit is unchanged context, raised within the hard limit;
  it is not part of the risk.
- C) The new line still uses `exec`, so ingest replaces the shell as
  before.
- D) Outranking IRQ threads was never the goal; the damage is to the
  normal class, which FIFO 50 outranks completely.

### Handle

RT classes are for latency with blocking points, not throughput.

### Launch

#### Format

debug-snippet

#### Stem

A PR makes the ingest service "faster under load". Which review comment
names the real risk that should block the merge?

#### Code

```diff
--- a/bin/start-ingest
+++ b/bin/start-ingest
@@ -1,3 +1,3 @@
 #!/bin/bash
 ulimit -n 65536
-exec ./ingest --threads 8
+exec chrt -f 50 ./ingest --threads 8
```

#### Options

- A) Eight busy FIFO threads outrank every normal task, so shells and
  daemons queue behind them
- B) A 65536 fd limit needs a matching sysctl, or ingest fails at
  startup under this change
- C) Dropping the old exec line leaves bash as the parent, so signals
  stop reaching ingest
- D) FIFO 50 sits below the IRQ threads' priority, so the change gains
  ingest nothing at all

#### Answer

A

#### Why not

- B) The fd limit is unchanged context, raised within the hard limit;
  it is not part of the risk.
- C) The new line still uses `exec`, so ingest replaces the shell as
  before.
- D) Outranking IRQ threads was never the goal; the damage is to the
  normal class, which FIFO 50 outranks completely.

## linux-L3-07-cpu-scheduling-q20

```yaml
id: linux-L3-07-cpu-scheduling-q20
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: version-shift
difficulty: 5
tags: [rt-throttling, fair-server, sched-deadline]
source: https://github.com/torvalds/linux/blob/v6.12/kernel/sched/deadline.c
last-verified: 2026-09-26
status: verified
title: The safety net moved
intent: [refresh, polish]
trap: true
min-version: "Linux kernel 6.12"
```

### Stem

A runbook from the 6.1 era says `sched_rt_runtime_us = -1` lets a
runaway FIFO task starve a CPU completely. On a 6.12-or-later kernel,
what share does a fair task get?

### Scenario

`sched_rt_runtime_us` is set to `-1`. A `chrt -f 99` busy loop and a
nice-0 busy loop are both pinned to CPU 3 for 5 seconds.

### Options

- A) 0%: with RT throttling disabled, the FIFO spinner owns the CPU and
  the fair task starves
- B) About 50%: with throttling off, EEVDF splits the CPU evenly between
  the two busy tasks
- C) About 95%: with `-1` set, the kernel demotes the spinning FIFO task
  into the fair class
- D) About 5%: since 6.12 a per-CPU fair server reserves 50 ms a second
  for fair tasks

### Answer

D

### Why

Linux 6.12 merged SCHED_DEADLINE servers, which "should be able to
replace and improve" RT throttling (kernelnewbies, Linux 6.12). Each CPU
runs a fair server (`dl_server_start()`: runtime 50 ms per 1 s period,
debugfs `sched/fair_server/cpuN`) that preempts RT work to run fair
tasks, whatever `sched_rt_runtime_us` says. Before 6.12, the RT
throttle was the only guard, and `-1` really did remove it.

### Why not

- A) True on 6.1–6.11; on 6.12+ the fair server still runs.
- B) RT always outranks the fair class; only the reserve gets fair
  tasks onto the CPU.
- C) No policy change ever happens automatically.

### Verified-output
```console
# kernel 7.0.14-orbstack (fair server present)
rt_runtime=-1
Average:      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
Average:        0        75    4.40    0.60    0.00   95.00    5.00     -  sha1sum
Average:        0        77   85.00   10.00    0.00    4.00   95.00     -  sha1sum
restored rt_runtime=950000
$ cat /sys/kernel/debug/sched/fair_server/cpu3/runtime /sys/kernel/debug/sched/fair_server/cpu3/period
50000000
1000000000
# kernel 6.8.0-134-generic (pre-6.12)
$ ls /sys/kernel/debug/sched/fair_server
ls: cannot access '/sys/kernel/debug/sched/fair_server': No such file or directory
rt_runtime=-1
Average:      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
Average:        0       110    0.00    0.00    0.00    0.00    0.00     -  taskset
Average:        0       111   89.60   10.60    0.00    0.00  100.20     -  sha1sum
restored rt_runtime=950000
```

On 7.0, PID 75 is the fair task and PID 77 the FIFO-99 spinner: the fair
server still hands the fair task 5%. On 6.8 (Why not A), PID 111 is the
spinner and PID 110 the fair task, which got 0% — it never ran long
enough to `exec` from `taskset` into `sha1sum`.

docker run --privileged --init ubuntu:24.04 on kernel 7.0.14-orbstack
(OrbStack) and on kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Since 6.12 the fair server, not the RT throttle, saves fair tasks.

### Launch

#### Format

what-breaks

#### Stem

A runbook from the 6.1 era says `sched_rt_runtime_us = -1` lets a
runaway FIFO task starve a CPU completely. On a 6.12-or-later kernel,
what share does a fair task get?

#### Scenario

`sched_rt_runtime_us` is set to `-1`. A `chrt -f 99` busy loop and a
nice-0 busy loop are both pinned to CPU 3 for 5 seconds.

#### Options

- A) 0%: with RT throttling disabled, the FIFO spinner owns the CPU and
  the fair task starves
- B) About 50%: with throttling off, EEVDF splits the CPU evenly between
  the two busy tasks
- C) About 95%: with `-1` set, the kernel demotes the spinning FIFO task
  into the fair class
- D) About 5%: since 6.12 a per-CPU fair server reserves 50 ms a second
  for fair tasks

#### Answer

D

#### Why not

- A) True on 6.1–6.11; on 6.12+ the fair server still runs.
- B) RT always outranks the fair class; only the reserve gets fair
  tasks onto the CPU.
- C) No policy change ever happens automatically.

## linux-L3-07-cpu-scheduling-q21

```yaml
id: linux-L3-07-cpu-scheduling-q21
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: case-file
difficulty: 4
tags: [sched-idle, nice, background-jobs]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Nice nineteen isn't zero
intent: [refresh, polish]
trap: true
```

### Stem

Work the case: why does a nice-19 backup still take CPU from the API,
and what is the stronger setting?

### Scenario

A backup and the API share a busy CPU. The backup already runs at
nice 19, yet the API team still sees it in their CPU profile.

### Step 1

#### Format

read-the-output

#### Stem

PID 88 is the API stand-in (nice 0); PID 89 is the backup (nice 19).
Why does the backup still get CPU?

#### Output

```console
Average:      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
Average:        0        88   89.40    9.20    0.00    1.40   98.60     -  sha1sum
Average:        0        89    1.20    0.20    0.00   98.20    1.40     -  sha1sum
```

#### Options

- A) Nice 19 is still a weight, about 1/70 of nice 0, so the backup keeps
  a small share of a busy CPU
- B) Nice applies only to new processes, so the backup must restart
  before its nice 19 takes effect
- C) pidstat counts niced tasks' queue time as CPU, so the 1.40 is really
  waiting, not running time
- D) Nice 19 is ignored for root-owned processes, so the backup has been
  running at nice 0 all along

#### Why not

- B) renice takes effect on the running process immediately.
- C) Queue time is the separate `%wait` column (98.20 here).
- D) Root may *lower* nice freely; raising it applies to anyone.

### Step 2

#### Format

command-recall

#### Stem

Start `./backup` under the policy meant for jobs that should run only
when the CPU would otherwise idle.

### Step 3

#### Format

predict-run

#### Stem

After starting it that way (PID 93), what policy name does `chrt`
report? Type it.

#### Code

```console
$ chrt -p 93
```

### Answer

1: A
2: `chrt -i 0 ./backup` (accepted: `chrt --idle 0 ./backup`)
3: `SCHED_IDLE`

### Why

sched(7): "each unit of difference in the nice values" is a factor of
1.25, so nice 19 is about 1.25^19 ≈ 70x less weight than nice 0 — small,
not zero. SCHED_IDLE is "lower even than a +19 nice value": the measured
share fell from 1.40% to 0.20%. For work that must never compete, use
SCHED_IDLE or a low `cpu.weight` cgroup.

### Verified-output
```console
$ chrt -p 93
pid 93's current scheduling policy: SCHED_IDLE
pid 93's current scheduling priority: 0
Average:      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
Average:        0        88   90.02    9.38    0.00    0.40   99.40     -  sha1sum
Average:        0        93    0.20    0.00    0.00  102.20    0.20     -  sha1sum
```

All jobs were `sha1sum /dev/zero` pinned to CPU 3 with `taskset -c 3`;
`pidstat -u -p <pids> 5 1`, `Average:` lines. The Step 1 rows are the
same pair before the backup was restarted under `chrt -i 0`.

docker run --privileged --init ubuntu:24.04 (sysstat 12.6.1), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Nice 19 shrinks a share; SCHED_IDLE nearly removes it.

### Launch

#### Format

debug-snippet

#### Stem

The backup (PID 89) already runs at nice 19 on a busy CPU it shares
with the API (PID 88, nice 0), yet it still shows in the API's CPU
profile. Why does the backup still get CPU?

#### Code

```console
Average:      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
Average:        0        88   89.40    9.20    0.00    1.40   98.60     -  sha1sum
Average:        0        89    1.20    0.20    0.00   98.20    1.40     -  sha1sum
```

#### Options

- A) Nice 19 is ignored for root-owned processes, so the backup has been
  running at nice 0 all along
- B) Nice applies only to new processes, so the backup must restart
  before its nice 19 takes effect
- C) pidstat counts niced tasks' queue time as CPU, so the 1.40 is really
  waiting, not running time
- D) Nice 19 is still a weight, about 1/70 of nice 0, so the backup keeps
  a small share of a busy CPU

#### Answer

D

#### Why not

- A) Root may *lower* nice freely; raising it applies to anyone.
- B) renice takes effect on the running process immediately.
- C) Queue time is the separate `%wait` column (98.20 here).

## linux-L3-07-cpu-scheduling-q22

```yaml
id: linux-L3-07-cpu-scheduling-q22
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: predict-run
difficulty: 4
tags: [renice, privileges, rlimit-nice]
source: https://man7.org/linux/man-pages/man2/setpriority.2.html
last-verified: 2026-09-26
status: verified
title: No way back down
intent: [refresh, polish]
trap: true
variant-of: linux-L3-07-cpu-scheduling-q03
```

### Stem

As an unprivileged user, you renice your own `sleep` to 5, then try to
set it back to 2. What does the last command print? Type it.

### Code

```console
$ sleep 300 &
$ renice -n 5 -p $!
$ renice -n 2 -p $!
$ ps -o ni= -p $!
```

### Answer

`5`

### Why

Going from 5 to 2 *lowers* the nice value, which needs privilege (or
`RLIMIT_NICE`) even though 2 is still nicer than where the process
started. The second renice fails with Permission denied, so the value
stays 5: unprivileged renicing is one-way.

### Verified-output
```console
$ renice -n 5 -p 29
29 (process ID) old priority 0, new priority 5
$ renice -n 2 -p 29
renice: failed to set priority for 29 (process ID): Permission denied
$ ps -o ni= -p 29
  5
```

Run as unprivileged user `u`.

docker run --init ubuntu:24.04 (util-linux 2.39.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Unprivileged renice only goes up, even to undo.

### Launch

#### Format

predict-output

#### Stem

As an unprivileged user, you renice your own `sleep` to 5, then try to
set it back to 2. What does the last command print?

#### Code

```console
$ sleep 300 &
$ renice -n 5 -p $!
$ renice -n 2 -p $!
$ ps -o ni= -p $!
```

#### Options

- A) `2`
- B) `7`
- C) `5`
- D) `0`

#### Answer

C

#### Why not

- A) 2 is still nicer than the start, but it is lower than the current
  5, and lowering needs privilege — that renice is refused.
- B) util-linux `renice -n` sets an absolute value, not an increment
  (the first call reports `old priority 0, new priority 5`).
- D) Raising niceness needs no privilege; the first renice succeeded,
  and only the second failed.

## linux-L3-07-cpu-scheduling-q23

```yaml
id: linux-L3-07-cpu-scheduling-q23
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: review-diff
difficulty: 4
tags: [sched-batch, systemd, latency]
source: https://man7.org/linux/man-pages/man7/sched.7.html
last-verified: 2026-09-26
status: verified
title: Batch mode for a waiter
intent: [learn, polish]
```

### Stem

A drop-in switches the request-serving API's policy "for throughput".
One line must be blocked: which, and which comment names the real risk?

### Diff

```diff
--- a/api.service.d/sched.conf
+++ b/api.service.d/sched.conf
@@ -1,3 +1,3 @@
 [Service]
-CPUSchedulingPolicy=other
+CPUSchedulingPolicy=batch
 Nice=0
```

### Comments

- A) line 7: `Nice=0` duplicates what batch implies, and systemd warns
  about the clash on every reload
- B) line 6: batch treats the API as CPU-bound, so wakeups lose
  preemption and latency grows
- C) line 5: removing `other` drops the API into the idle class until
  the unit is restarted by hand
- D) line 6: batch needs `CPUSchedulingPriority=` of 1 or more, or
  systemd refuses to start the unit

### Answer

line 6, B

### Why

sched(7): SCHED_BATCH makes the scheduler "always assume that the thread
is CPU-intensive" and apply "a small scheduling penalty with respect to
wakeup behavior". A request handler lives on wakeups — every request
arrives as one — so batch trades exactly the latency the API exists for.
It suits non-interactive work that wants fewer preemptions.

### Why not

- A) Nice and policy are independent; batch honors nice as OTHER does.
- C) A removed line in a diff is replaced by the added one, not by the
  idle class.
- D) BATCH must use static priority 0; a priority of 1 or more is what
  would fail.

### Handle

Batch penalizes wakeups; request handlers live on wakeups.

### Launch

#### Format

debug-snippet

#### Stem

A drop-in switches the request-serving API's policy "for throughput".
Which review comment names the real risk that should block it?

#### Code

```diff
--- a/api.service.d/sched.conf
+++ b/api.service.d/sched.conf
@@ -1,3 +1,3 @@
 [Service]
-CPUSchedulingPolicy=other
+CPUSchedulingPolicy=batch
 Nice=0
```

#### Options

- A) `Nice=0` duplicates what batch implies, and systemd warns about the
  clash on every reload
- B) Batch treats the API as CPU-bound, so wakeups lose preemption and
  latency grows
- C) Removing `other` drops the API into the idle class until the unit is
  restarted by hand
- D) Batch needs `CPUSchedulingPriority=` of 1 or more, or systemd
  refuses to start the unit

#### Answer

B

#### Why not

- A) Nice and policy are independent; batch honors nice as OTHER does.
- C) A removed line in a diff is replaced by the added one, not by the
  idle class.
- D) BATCH must use static priority 0; a priority of 1 or more is what
  would fail.

## linux-L3-07-cpu-scheduling-q24

```yaml
id: linux-L3-07-cpu-scheduling-q24
skill: linux
level: L3
lesson: linux-L3-07-cpu-scheduling
format: predict-run
difficulty: 3
tags: [nice, clamping]
source: https://man7.org/linux/man-pages/man2/nice.2.html
last-verified: 2026-09-26
status: verified
title: Twenty-five, clamped
intent: [learn]
variant-of: linux-L3-07-cpu-scheduling-q10
```

### Stem

What does this print? Type it.

### Code

```console
$ nice -n 25 nice
```

### Answer

`19`

### Why

nice(2): "Attempts to set a nice value outside the range are clamped to
the range." +25 from 0 lands on the ceiling, 19 — no error, which is why
a typo like `-n 50` silently behaves like `-n 19`.

### Verified-output
```console
$ nice -n 25 nice
19
```

docker run --init ubuntu:24.04 (coreutils 9.4), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Out-of-range nice clamps silently to −20 or 19.

### Launch

#### Format

predict-output

#### Stem

The shell runs at niceness 0. What does this print?

#### Code

```console
$ nice -n 25 nice
```

#### Options

- A) `19`
- B) `25`
- C) `20`
- D) `0`

#### Answer

A

#### Why not

- B) Niceness has a fixed range; nice(2) clamps an out-of-range
  request instead of storing it.
- C) The range is asymmetric, −20 to +19; 20 is not a valid niceness.
- D) An out-of-range adjustment is clamped, not ignored — the child
  still moves as far as the range allows.
