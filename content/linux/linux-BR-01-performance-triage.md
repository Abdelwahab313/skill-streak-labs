---
lesson: linux-BR-01-performance-triage
title: "Performance triage: defend your first move"
skill: linux
track: cpu-process
level: BR
status: verified
version-pin: "Linux kernel 6.x"
question-count: 18
schema: 2
updated: 2026-09-26
---

## linux-BR-01-performance-triage-q01

```yaml
id: linux-BR-01-performance-triage-q01
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: mcq
difficulty: 5
tags: [use-method, triage-strategy]
source: https://www.brendangregg.com/usemethod.html
last-verified: 2026-09-26
status: verified
title: Checklist before hunch
intent: [refresh, polish]
```

### Stem

A tier-1 service is "slow", cause unknown. A teammate wants to start by
strace-ing the busiest-looking PID; you insist on a USE-method pass
first. Which argument best defends your first move?

### Options

- A) strace output is unreadable at production volumes, while USE
  metrics come pre-aggregated by most monitoring stacks
- B) The USE pass usually names the guilty process by itself, so strace
  and the per-process toolbox can be skipped for the incident
- C) strace needs elevated privileges and a change window, while a USE
  pass is read-only and needs no approval from anyone
- D) USE bounds the search in minutes by covering every resource; the
  strace opener bets on one unproven target and slows it

### Answer

D

### Why

USE's value is *completeness with cheap checks*: every resource (CPU,
memory, disks, NICs, and their saturation/error counters) gets a quick
verdict, so the true bottleneck cannot hide in an unexamined corner
while you tunnel on a hunch. Starting from one PID assumes the answer
before any evidence, and ptrace-based strace slows the target heavily
(strace(1): "a traced process runs more slowly"). A clean USE pass is
itself information: it rules out resource saturation and points at
software-level causes — lock contention, a slow dependency, queueing
inside the application — where per-request tracing is the next move.

### Why not

- A) Readability is cosmetic; the real objection is unproven target
  plus overhead, which stays true even with clean output.
- B) USE names the *resource*, not always the process — the defense
  cannot promise more than the method delivers; drill-down usually
  still follows.
- C) Privilege logistics vary by shop and strace of your own service
  may need none; the argument must survive a root shell.

### Probe

Your USE pass comes back clean — every resource comfortably
under-utilized, no saturation, no errors. What class of problem have
you *not* ruled out, and what is your next move?

### Handle

Cover every resource cheaply before betting on one process.

## linux-BR-01-performance-triage-q02

```yaml
id: linux-BR-01-performance-triage-q02
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: what-breaks
difficulty: 5
tags: [d-state, load-average, io-wait]
source: https://man7.org/linux/man-pages/man5/proc_loadavg.5.html
last-verified: 2026-09-26
status: verified
title: Scaling out a traffic jam
intent: [refresh, polish]
trap: true
```

### Stem

Load average is 42 on an 8-CPU host, alarms firing, but `mpstat` shows
~90% idle and near-zero `%usr`/`%sys`. The on-call proposes two more
application instances "to absorb the load"; why does that fail?

### Scenario

The application writes to an NFS mount; nothing else on the host
changed recently.

### Options

- A) The load is stale: averages decay over 15 minutes, so the alarm
  describes a burst that has already drained away
- B) The load is D-state writers queued on the NFS mount; more
  instances only add stuck writers to that queue
- C) The idle figure is wrong: mpstat cannot see NFS client work, and
  the host is in fact compute-saturated right now
- D) A fork storm exhausted run-queue accounting, and load will settle
  once PIDs recycle, whatever the team does next

### Answer

B

### Why

Linux counts D-state (uninterruptible, usually I/O) tasks in load, so
"load high, CPU idle" reads as *waiting, not working* — here, dozens of
writers stuck against a slow or broken NFS server. Scaling out
multiplies the queued writers without touching the constraint. First
moves: `ps -eo pid,stat,wchan:20,comm | awk '$2 ~ /^D/'` to see who and
where, then the NFS server and network path. A task in plain
uninterruptible sleep ignores every signal, SIGKILL included, until the
kernel operation returns (only the kernel's "killable" waits let SIGKILL
through) — so the real options are restoring the server, a `soft` mount
chosen *before* the incident (nfs(5): requests fail with EIO, at the
risk of silent data corruption; `intr` is ignored since 2.6.25), or a
reboot.

### Why not

- A) The 1-minute figure is part of the alarm and equally high; decay
  cannot explain a *sustained* 42.
- C) mpstat reads the same kernel CPU accounting everything else does;
  NFS client work that used CPU would appear as `%sys`.
- D) Load counts current R+D tasks, not historical forks; there is no
  "accounting exhaustion" to wait out.

### Probe

You confirm 38 tasks in D state. `kill -9` removes none of them. Why
not — and what are your real options for clearing them?

### Handle

High load with idle CPUs is a queue, not demand.

## linux-BR-01-performance-triage-q03

```yaml
id: linux-BR-01-performance-triage-q03
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: mcq
difficulty: 5
tags: [cpu-weight, nice, resource-isolation]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: A swarm of polite workers
intent: [refresh, polish]
```

### Stem

A nightly pipeline (a coordinator forking a variable number of workers)
keeps degrading a latency-sensitive API on the same host. Renicing it to
+19 was proposed; you chose a cgroup with low `cpu.weight`. Why?

### Options

- A) The weight bounds the *whole group* to one share however many it
  forks; nice is per task, so +19 workers add up
- B) Nice values are advisory hints EEVDF may ignore under memory
  pressure, while cgroup weights are contractual guarantees
- C) Renicing needs root on every nightly run, while the cgroup is set
  up once; the difference is operational, not behavioral
- D) cgroup weights also throttle the pipeline's disk and memory use
  besides CPU, so one knob covers three resources at once

### Answer

A

### Why

The failure mode is *aggregation*: fair-share scheduling gives every
runnable task a weight, so N nice+19 workers still collectively claim
N low-weights' worth of CPU — the API's degradation scales with the
pipeline's parallelism. A cgroup is a single competitor in the
scheduler's hierarchy: `cpu.weight 10` bounds the pipeline's share as
one unit whether it forks 4 workers or 400. What the weight cannot fix
is *latency*: it divides CPU time but does not stop a runnable pipeline
thread from holding a CPU when an API request wakes, or the pipeline
from thrashing shared caches and memory bandwidth. Next knobs: a
`cpu.max` cap, separate cpusets, or `SCHED_IDLE` for the workers.

### Why not

- B) Nice is not advisory — it deterministically sets fair-class
  weights; inventing "contractual guarantees" weakens the defense.
- C) The operational point is real but secondary; behavior differs
  even with perfect automation.
- D) `cpu.weight` governs CPU only; I/O and memory need the io and
  memory controllers — claiming otherwise over-promises.

### Probe

The API's p99 is still spiky during the pipeline window even with
`cpu.weight` set low. What mechanism can the weight *not* fix, and
which knob would you reach for next?

### Handle

Nice is per task; a cgroup weight caps the swarm.

## linux-BR-01-performance-triage-q04

```yaml
id: linux-BR-01-performance-triage-q04
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: what-breaks
difficulty: 5
tags: [sampling-bias, off-cpu, tail-latency]
source: https://www.brendangregg.com/offcpuanalysis.html
last-verified: 2026-09-26
status: verified
title: Optimizing the median by accident
intent: [refresh, polish]
```

### Stem

To fix a p99 latency regression, a team runs `perf record -g` for five
minutes, optimizes the hottest function (~30% of samples), ships it —
and p99 does not move. Where did the method go wrong?

### Scenario

Median latency did improve slightly. The service makes RPC calls and
takes locks; the regression appeared without a deploy.

### Options

- A) Five minutes is too short for p99 events, which occur in under 1%
  of requests; hours of samples would have exposed them
- B) The fix shrank the function's samples, but the compiler moved the
  saved cycles over to the next-hottest function instead
- C) A CPU profile shows where CPU time goes; the tail is spent waiting
  on locks and RPCs, which cycle sampling never sees
- D) Flame graphs weight all requests equally; filtering to only the
  slow requests would have exposed a different hot function

### Answer

C

### Why

Two mismatches stack: aggregate-versus-tail (the profile is dominated
by the 99% of normal requests) and on-CPU-versus-off-CPU (blocked time
produces no cycle samples at all). A service whose slow requests wait
on locks or downstream calls can show a *beautiful* CPU profile — and
optimizing it moves the median, exactly as observed. With one hour and
one tool: off-CPU analysis (scheduler-switch tracing with eBPF, or
`perf sched timehist`) on the slow path, looking for long `wait time`
blocks attributed to a lock or a socket read; or request-scoped tracing
that timestamps each hop of the slow 1%.

### Why not

- A) At 1,000 req/s a five-minute window holds ~3,000 p99-class events
  — plenty; window length is not the flaw.
- B) Saved cycles do not migrate; other functions keep their absolute
  cost and the profile just re-normalizes.
- D) Right about aggregate bias, wrong mechanism: the slow requests'
  distinguishing time is off-CPU, so even a filtered *CPU* profile
  would largely miss it.

### Probe

You get one hour and one tool to find the p99's cause. What do you
run, and what exactly will you look for in its output?

### Handle

CPU profiles explain the median; tails live off-CPU.

## linux-BR-01-performance-triage-q05

```yaml
id: linux-BR-01-performance-triage-q05
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: what-breaks
difficulty: 4
tags: [steal-time, virtualization, capacity-planning]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-26
status: verified
title: The old runbook in a new cloud
intent: [refresh, polish]
```

### Stem

After a cloud migration, an API degrades every day at peak, with
`%steal` at 20–30%. The team's response is the pre-migration runbook:
profile the app and raise worker counts. What breaks?

### Scenario

Same binary, same config as on-prem; the instance type is a shared
(non-dedicated) class.

### Options

- A) Profiling under steal double-counts kernel time, so the profile
  points at the wrong functions and tuning regresses
- B) Raising workers helps only when neighbours idle at peak; the flaw
  is not checking neighbour load before scaling up
- C) Worker counts stop mattering above 15% steal, because the
  hypervisor pins the guest onto one physical core
- D) The bottleneck is outside the guest: the hypervisor withholds CPU,
  so profiling finds nothing and workers deepen queues

### Answer

D

### Why

%steal is time the vCPU was runnable but the host ran someone else —
the guest's ceiling has been lowered from outside, daily at peak
because tenants correlate. No in-guest profile can show the missing
time, and adding demand against reduced supply lengthens run queues
and tails. Responses are placement-level: dedicated/larger instances,
another host class, or provider escalation. On burstable types the
same signal can be self-inflicted: a steady plateau that starts after
sustained load, and matches the credit balance hitting zero, is
baseline enforcement — fixed by a fixed-performance class or unlimited
mode, not by waiting out a neighbour.

### Why not

- A) Steal skews *wall-clock* interpretation, but sample attribution
  among the guest's own functions stays roughly proportional — the
  profile is uninformative here, not maliciously wrong.
- B) Other tenants' idleness is not observable from the guest and not
  actionable by it; "check neighbours first" keeps the wrong frame.
- C) No such 15% pinning rule exists; steal degrades continuously.

### Probe

On burstable (credit-based) instance types, sustained steal-like
throttling can be self-inflicted rather than a noisy neighbour. How do
you distinguish the two cases, and why does the fix differ?

### Handle

Steal is capacity taken below the guest; tune above it.

## linux-BR-01-performance-triage-q06

```yaml
id: linux-BR-01-performance-triage-q06
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: order-steps
difficulty: 4
tags: [triage-method, use-method, baseline]
source: https://www.brendangregg.com/usemethod.html
last-verified: 2026-09-26
status: verified
title: The first quarter hour
intent: [learn, refresh]
```

### Stem

Order these into a defensible first quarter-hour of triage for "the
platform is slow" on a single suspect host.

### Steps

- A) Sweep every resource with the USE checklist — CPU, memory, disks,
  network: utilization, saturation, errors (mpstat, free, iostat -x,
  ss/ethtool, PSI)
- B) Take a 60-second baseline: `uptime` trend, `dmesg -T | tail`,
  `vmstat 1` — cheap, non-invasive, catches the obvious
- C) Apply one change based on the evidence, then re-measure against
  the recorded baseline before touching anything else
- D) Drill into the one resource the sweep flagged, with its targeted
  tool (perf for CPU, iostat/blktrace for disk, ss/tcpdump for
  network)
- E) Pin down the symptom: what is slow, for whom, by how much, since
  when — and write that measurement down

### Answer

E, B, A, D, C

### Why

Each step earns the next: without E you cannot know when you are done;
B catches kernel messages and gross pathology in one minute; A bounds
the search space completely before any deep dive; D spends expensive
tool time only where evidence points; C changes one variable and
closes the loop against the E-baseline. If B and A come back clean but
E is still bad, the host's resources are not the bottleneck: the time
is being spent waiting elsewhere — a downstream dependency, the network
path, or queueing inside the application — so the next measurement
belongs on the request path, not on this host.

### Probe

Your step-B `vmstat 1` and step-A sweep both come back clean, but the
user-facing measurement from step E is still bad. What does that
combination logically imply about where the problem lives?

### Handle

Define slow, sweep everything, then drill one thing.

## linux-BR-01-performance-triage-q07

```yaml
id: linux-BR-01-performance-triage-q07
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: what-breaks
difficulty: 5
tags: [io-wait, vmstat, first-move]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-26
status: verified
title: Reprioritizing an empty queue
intent: [learn, polish]
trap: true
```

### Stem

During an incident on a database host, the channel proposes "renice
postgres to -10". What happens if you ship that change?

### Scenario

`vmstat 1` holds steady at: `r` 1, `b` 13–15, `wa` 73–77%, `bi` about
88,000 KiB/s (~90 MB/s), `free` about 210 MB with about 6 GB in `cache`.

### Options

- A) Latency improves a little: with one runnable task, raising
  postgres's priority is free and may help at the margin
- B) Nothing improves: ~14 tasks are blocked on reads at 75% `wa`; the
  queue is at the disk, so the move is `iostat -x 1`
- C) It helps once postgres is pinned with taskset: ~5,000 switches/s
  is a storm of migrations that the renice cannot fix
- D) It hides a memory crisis: 210 MB free means the cache collapsed,
  so drop caches and add swap before tuning anything

### Answer

B

### Why

The columns tell one coherent story: run queue nearly empty (`r`=1) so
CPU priority is not the contested resource; `b`≈14 tasks in
uninterruptible wait; `wa`≈75% of CPU time idle-with-pending-I/O;
`bi`≈88,000 KiB/s (~90 MB/s) of sustained reads. Renicing reorders a queue
nobody is standing in. With the volume at 99% util and await 40 ms from
postgres's own reads, the database-layer move is finding the query
behind the reads (a lost index, a scan) — evidence: `pg_stat_statements`
reads per call; the infrastructure move is more IOPS or cache — evidence:
the working set exceeding the page cache.

### Why not

- A) Nice arbitrates CPU contention; with `r`=1 there is none — the
  change is a placebo that costs incident time.
- C) ~5k context switches/s is modest for a database host, and
  switches are a symptom of I/O blocking here, not a cause.
- D) `free` low with ~6 GB in `cache` is healthy Linux behavior — the
  page cache *is* that cache column, not collapsed.

### Probe

`iostat -x 1` shows the data volume at 99% util with await 40 ms, and
the reads trace to postgres itself. Name two different next moves —
one at the database layer, one at the infrastructure layer — and the
evidence that would pick between them.

### Handle

Renice only helps when tasks queue for CPU.

## linux-BR-01-performance-triage-q08

```yaml
id: linux-BR-01-performance-triage-q08
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: what-breaks
difficulty: 5
tags: [cpu-affinity, isolation, taskset]
source: https://man7.org/linux/man-pages/man1/taskset.1.html
last-verified: 2026-09-26
status: verified
title: A reservation nobody honored
intent: [learn, polish]
```

### Stem

To guarantee a trading gateway low latency, an engineer pins it to
CPUs 6–7 with `taskset -c 6,7` and calls those cores "reserved". A
month later, latency spikes return at busy times; what did it never do?

### Scenario

Nothing else was configured — no cpusets, no isolcpus, no IRQ
affinity changes. Other services on the host grew over the month.

### Options

- A) Keep everything else off CPUs 6–7: the mask binds only the gateway,
  so neighbours and IRQs still land there and preempt it
- B) Survive restarts: the mask died with the PID, so every deploy since
  has run unpinned and bounced between cold caches
- C) Cover the gateway's threads: taskset masks only the main thread,
  and the workers kept floating across all the cores
- D) Preserve cache locality: the two pinned cores share an L2, so the
  pinning created the contention it meant to prevent

### Answer

A

### Why

Affinity is one-directional: it tells the scheduler where the *pinned*
task may run, and says nothing to anyone else. As neighbours grew they
spilled onto 6–7 and preempted the gateway at exactly the busy moments
— and the pin removed its escape route. A real fix: cgroup cpusets that
confine every other service to CPUs 0–5 (or `isolcpus`/`nohz_full` at
boot), device IRQs steered away via `/proc/irq/*/smp_affinity`, then
proof that 6–7 are quiet — `mpstat -P 6,7` idle apart from the
gateway, and `/proc/interrupts` counts on 6–7 not rising.

### Why not

- B) Restart persistence is a real operational gap, but the scenario's
  mechanism operates even while the mask is correctly applied.
- C) Affinity set before exec is inherited by every thread the process
  creates; per-thread divergence needs deliberate
  `pthread_setaffinity_np` calls.
- D) Shared cache between the gateway's own two cores is the intended
  locality, not the failure; the foreign preemption is.

### Probe

You are given the host to fix properly. Sketch the config: which
mechanism keeps other workloads out, what happens to IRQs, and what
do you check to confirm the gateway's cores are actually quiet?

### Handle

Affinity fences one task in; it keeps nobody out.

## linux-BR-01-performance-triage-q09

```yaml
id: linux-BR-01-performance-triage-q09
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: what-breaks
difficulty: 5
tags: [psi, load-average, alerting]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
title: Paging on the wrong unit
intent: [refresh, polish]
```

### Stem

A platform team pages on `load average > 1.5 × nCPU` as its "host
saturated" signal. You argue for PSI (`/proc/pressure/*`) thresholds;
what is the strongest failure story against the load alert?

### Scenario

The fleet mixes API hosts, batch/backup hosts, and NFS-client file
processors.

### Options

- A) Load is damped over minutes, so short bursts page long after users
  noticed; PSI's 10 s window fixes that and nothing else
- B) Load cannot exceed the process count, so small fleets with few
  daemons can saturate while the alert stays quiet
- C) Load mixes unlike things and measures no harm: D-state waiters and
  nice'd batch trip it, while PSI reports real stall time
- D) Load is already normalized by CPU count on modern kernels, so the
  `× nCPU` factor double-corrects to a flat 1.5 everywhere

### Answer

C

### Why

The alert's unit is wrong for its question. Load = R + D task count: it
fires on waiting-on-storage (no CPU problem), on deliberately
deprioritized batch demand (no victim), and stays modest during a
genuine few-task starvation. PSI's `some` line is "the share of time in
which at least some tasks are stalled" on a resource, per resource.
For CPU on the API fleet, page on `some`: system-level CPU `full` "is
undefined" and reads zero. For memory, `full` — every non-idle task
stalled at once — is the thrashing signal worth waking someone for.

### Why not

- A) The 1-minute average is continuously maintained, and its lag is
  a tuning nuisance, not the design flaw.
- B) Load regularly exceeds any static relation to daemon count; the
  premise is false.
- D) Linux load was never CPU-normalized; comparing to nCPU is the
  operator's (correct) job.

### Probe

You deploy PSI alerting. For the API fleet, do you page on `some` or
`full` for CPU, and why is that choice different for the memory
resource?

### Handle

Page on stalled time per resource, not on task counts.

## linux-BR-01-performance-triage-q10

```yaml
id: linux-BR-01-performance-triage-q10
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: read-the-output
difficulty: 5
tags: [per-cpu-saturation, averages, mpstat]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-26
status: verified
title: Room for one more, on paper
intent: [learn, polish]
trap: true
```

### Stem

Capacity review: this 4-CPU host averages 74% busy, "room for one more
service", yet its API misses its latency SLO daily. What does the
per-CPU view say about consolidating another service here?

### Output

```console
$ mpstat -P ALL 5 1 | grep -v Average
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

22:04:58     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
22:05:03     all   70.77    0.00    2.75    0.00    0.00    0.00    0.00    0.00    0.00   26.48
22:05:03       0   65.00    0.00    0.20    0.00    0.00    0.00    0.00    0.00    0.00   34.80
22:05:03       1   89.40    0.00   10.60    0.00    0.00    0.00    0.00    0.00    0.00    0.00
22:05:03       2   64.40    0.00    0.20    0.00    0.00    0.00    0.00    0.00    0.00   35.40
22:05:03       3   64.26    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00   35.74
```

### Options

- A) The average hides CPU 1 at 0% idle, the API's serial bottleneck; a
  new service squeezes that core further
- B) Load is spread across every CPU, which shows healthy balancing, so
  the host can take one more service without risk
- C) CPU 1 is running mpstat itself, a known sysstat artifact on busy
  hosts, so that row can safely be left out of the review
- D) The 10.60 `%sys` on CPU 1 shows kernel overhead is what kills the
  SLO, so where the new service lands does not matter

### Answer

A

### Why

Averaged utilization answers "how much CPU is left", the wrong question
for a workload with a serial component: its latency is set by the one
core its hot thread saturates. CPU 1 at 0.00 idle and the daily SLO
misses are the same fact. For next week, systems-layer options are
thin: faster cores help directly; affinity can keep neighbours *off*
CPU 1 (cpusets for the others), not add capacity; nice and `cpu.weight`
only matter if others compete on that core. The real fix is
parallelizing or sharding the event loop.

### Why not

- B) Busy rows elsewhere do not help a single thread capped at one
  core's speed.
- C) mpstat's own cost is a rounding error, and it does not pin itself
  to a core for five seconds of user time.
- D) `%sys` is a ninth of CPU 1's busy time; the other 89% is user
  work, and the core is saturated either way.

### Verified-output
Output above is verbatim, with `taskset -c 1 sha1sum /dev/zero` as the
pinned single-threaded load; `stress-ng --cpu 3 --cpu-load 65 --taskset
0,2,3` stands in for the host's other services.

sysstat 12.6.1, kernel 6.8.0-134-generic (Lima VM k6)

### Probe

The hot thread turns out to be the service's event loop. Management
asks for an interim mitigation for next week, before any re-architecture.
What can and cannot help at the systems layer — evaluate affinity,
nice, cpu.weight, and faster cores.

### Handle

Averages hide the one core that sets your latency.

### Launch

#### Format

debug-snippet

#### Stem

Capacity review: this 4-CPU host averages 74% busy, "room for one more
service", yet its API misses its latency SLO daily. What does the
per-CPU view say about consolidating another service here?

#### Code

```console
$ mpstat -P ALL 5 1 | grep -v Average
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

22:04:58     CPU    %usr   %nice    %sys %iowait    %irq   %soft  %steal  %guest  %gnice   %idle
22:05:03     all   70.77    0.00    2.75    0.00    0.00    0.00    0.00    0.00    0.00   26.48
22:05:03       0   65.00    0.00    0.20    0.00    0.00    0.00    0.00    0.00    0.00   34.80
22:05:03       1   89.40    0.00   10.60    0.00    0.00    0.00    0.00    0.00    0.00    0.00
22:05:03       2   64.40    0.00    0.20    0.00    0.00    0.00    0.00    0.00    0.00   35.40
22:05:03       3   64.26    0.00    0.00    0.00    0.00    0.00    0.00    0.00    0.00   35.74
```

#### Options

- A) The average hides CPU 1 at 0% idle, the API's serial bottleneck; a
  new service squeezes that core further
- B) Load is spread across every CPU, which shows healthy balancing, so
  the host can take one more service without risk
- C) CPU 1 is running mpstat itself, a known sysstat artifact on busy
  hosts, so that row can safely be left out of the review
- D) The 10.60 `%sys` on CPU 1 shows kernel overhead is what kills the
  SLO, so where the new service lands does not matter

#### Answer

A

#### Why not

- B) Busy rows elsewhere do not help a single thread capped at one
  core's speed.
- C) mpstat's own cost is a rounding error, and it does not pin itself
  to a core for five seconds of user time.
- D) `%sys` is a ninth of CPU 1's busy time; the other 89% is user
  work, and the core is saturated either way.

## linux-BR-01-performance-triage-q11

```yaml
id: linux-BR-01-performance-triage-q11
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: tap-line
difficulty: 4
tags: [strace, triage-strategy, overhead]
source: https://man7.org/linux/man-pages/man1/strace.1.html
last-verified: 2026-09-26
status: verified
title: The step that made it worse
intent: [refresh, polish]
trap: true
```

### Stem

This is the team's "first five minutes" script for a slow API host. One
line can deepen the incident it is meant to diagnose. Tap it.

### Code

```bash
#!/bin/bash
# first five minutes on a slow API host
uptime
dmesg -T | tail -20
vmstat 1 5
strace -f -p "$(pgrep -o api)" -o /tmp/api.trace &
mpstat -P ALL 1 5
iostat -x 1 5
```

### Bug

Attaching strace to the live service slows every one of its syscalls
before any evidence points at it.

### Answer

6

### Why

strace(1): "A traced process runs more slowly than a non-traced one."
With ptrace every syscall stops the process twice; measured here, a
syscall-heavy `dd` ran about 350x slower under `strace -f`. On a degraded tier-1
service that is a self-inflicted outage. strace is justified once the
sweep points at one process's syscall behavior — and then bounded:
`-c` for a few seconds, `-e` filters with `--seccomp-bpf`, or eBPF
tools (`perf trace`, bpftrace) that avoid ptrace stops.

### Why not

- Line 3: `uptime` reads the load trend in a millisecond.
- Line 4: reading the kernel log is passive and often decisive.
- Line 7: `mpstat` samples kernel counters; its cost is negligible.

### Verified-output
```console
$ time dd if=/dev/zero of=/dev/null bs=1 count=500000
500000 bytes (500 kB, 488 KiB) copied, 0.154307 s, 3.2 MB/s
real	0m0.155s
$ time strace -f -o /dev/null dd if=/dev/zero of=/dev/null bs=1 count=500000
500000 bytes (500 kB, 488 KiB) copied, 53.8497 s, 9.3 kB/s
real	0m53.863s
```

strace 6.8, coreutils 9.4, kernel 6.8.0-134-generic (Lima VM k6)

### Probe

When is strace on a production process justified, and how do you bound
its cost while it runs?

### Handle

Observation that stops every syscall is not free.

### Launch

#### Format

debug-snippet

#### Stem

This is the team's "first five minutes" script for a slow API host. One
line can deepen the incident it is meant to diagnose. Which, and why?

#### Code

```bash
#!/bin/bash
# first five minutes on a slow API host
uptime
dmesg -T | tail -20
vmstat 1 5
strace -f -p "$(pgrep -o api)" -o /tmp/api.trace &
mpstat -P ALL 1 5
iostat -x 1 5
```

#### Options

- A) Line 4: `dmesg -T` clears the kernel ring buffer, destroying evidence the next responder needs
- B) Line 7: `mpstat -P ALL` wakes every CPU each second, stealing cycles from the busy service
- C) Line 6: strace stops the live service at every syscall before any evidence points at it
- D) Line 8: `iostat -x` sends probe I/O to each disk to time it, adding load to busy devices

#### Answer

C

#### Why not

- A) Only `-c`/`-C` clear the ring buffer; `-T` just prints
  human-readable timestamps.
- B) mpstat reads the kernel's CPU counters under /proc; it samples,
  it does not interrupt the service's cores.
- D) iostat reads /proc/diskstats counters and issues no I/O of its
  own.

## linux-BR-01-performance-triage-q12

```yaml
id: linux-BR-01-performance-triage-q12
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: min-edit
difficulty: 4
tags: [d-state, ps, wchan]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Looking for D, missing Ds
intent: [refresh, polish]
```

### Stem

Load is 7.34 on a 4-CPU host and writes are slow, but your D-state
filter finds nothing. Minimal edit so it lists the blocked tasks?

### Code

```console
$ ps -eo pid,stat,wchan:20,comm | awk '$2=="D"'
$ cat /proc/loadavg
7.34 2.81 1.11 1/220 15688
```

### Expected

One row per task in uninterruptible sleep, with the kernel function it
waits in.

### Answer

Match the first letter: `awk '$2 ~ /^D/'` (accepted: `-o pid,state,...`
with `$2=="D"`, since `state` is the bare letter)

### Why

`stat` appends modifiers to the state letter — `s` session leader, `+`
foreground, `<`/`N` priority, `l` multi-threaded — so a blocked daemon
reads `Ds`, not `D`, and an exact match misses it. Here all 16 blocked
writers were `Ds`, waiting in `wait_log_commit` (one in `btrfs_sync_log`
writing it): the btrfs log-tree commit (its fsync write-ahead log)
behind their fsyncs. That names the layer — the journal/write
path — so the next check is fsync rate and device latency, not CPU.

### Verified-output
```console
$ ps -eo pid,stat,wchan:20,comm | awk '$2=="D"'
$ ps -eo pid,stat,wchan:20,comm | awk '$2 ~ /^D/'
  15657 Ds   wait_log_commit      fio
  15658 Ds   wait_log_commit      fio
  15659 Ds   wait_log_commit      fio
  15660 Ds   btrfs_sync_log       fio
  15661 Ds   wait_log_commit      fio
  15662 Ds   wait_log_commit      fio
```

First six of 16 rows shown; the rest were `Ds` in `wait_log_commit`.
Load: 16 `fio` jobs of 4 KiB random writes with `--direct=1 --fsync=1`
on a btrfs loop file; both `ps` commands ran within the same second.

fio 3.36, btrfs-progs 6.6.3, kernel 6.8.0-134-generic (Lima VM k6)

### Probe

The list shows 16 writers queued on the btrfs log commit. What do you check next,
and what result would make you stop blaming the disk?

### Handle

stat has modifiers; match the state letter, not the string.

### Launch

#### Format

debug-snippet

#### Stem

Load is 7.34 on a 4-CPU host and writes are slow, but your D-state
filter finds nothing. Which fix makes it list the blocked tasks?

#### Code

```console
$ ps -eo pid,stat,wchan:20,comm | awk '$2=="D"'
$ cat /proc/loadavg
7.34 2.81 1.11 1/220 15688
```

#### Options

- A) Run it as root: an unprivileged ps cannot read other users' task states
- B) Match the first letter, `$2 ~ /^D/`: stat appends modifiers such as `s`
- C) Sample it in a loop: D states last microseconds, so one snapshot misses
- D) Read the fourth field of /proc/loadavg instead: it counts tasks now in D

#### Answer

B

#### Why not

- A) /proc/PID/stat is world-readable, so an unprivileged ps shows every
  task's state (checked: mode `-r--r--r--`, and PID 1 reads `Ss` for a
  normal user).
- C) Load 7.34 with slow writes means tasks sit in D for long
  stretches; the corrected filter found 16 of them in the same second.
- D) proc(5): the fourth field is runnable entities over existing
  entities — it counts runnable tasks, not blocked ones.

## linux-BR-01-performance-triage-q13

```yaml
id: linux-BR-01-performance-triage-q13
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: make-it-break
difficulty: 5
tags: [autoscaling, averages, mpstat]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-26
status: verified
title: Green gate, red service
intent: [learn, polish]
trap: true
```

### Stem

The autoscaler adds hosts only when this gate says CPU is *not* fine.
Describe a CPU-saturated service for which the gate still returns 0
("fine").

### Code

```bash
cpu_ok() {                     # autoscaler gate: 0 = "CPU is fine"
  local idle
  idle=$(mpstat 1 1 | awk '/^Average/ {print $NF}')
  [ "${idle%.*}" -gt 20 ]
}
```

### Goal

Wrong result: exit status 0 while the service is limited by CPU.

### Answer

Accept any saturation confined to fewer CPUs than the average can see:
a single- or few-threaded service pegging its cores while the
machine-wide idle stays above 20% — e.g. one hot event-loop thread on a
4-CPU host with the other cores partly idle, or a service throttled by
its cgroup `cpu.max` on an idle host.

### Why

The gate reads the `all` row: the mean idle across CPUs. A pegged core
contributes 0% to it and three partly idle cores lift it back over the
threshold, so the service's real limit — one core, or one quota — never
shows. The verified run had CPU 1 at 0.00 idle and the gate still
answered "fine".

### Verified-output
```console
$ cpu_ok; echo $?
0
```

Run while `taskset -c 1 sha1sum /dev/zero` pegged CPU 1 next to the
q10 load, seconds after the q10 output (CPU 1 `%idle` 0.00); this
`mpstat 1 1` read `all` `%idle` 25.62.

sysstat 12.6.1, kernel 6.8.0-134-generic (Lima VM k6)

### Probe

Redesign the gate. Which signal would you scale on instead, and what
does it still miss?

### Handle

Mean idle hides saturation smaller than the machine.

### Launch

#### Format

debug-snippet

#### Stem

The autoscaler adds hosts only when this gate says CPU is *not* fine.
On a 4-CPU host, which CPU-limited service still gets 0 ("fine") from it?

#### Code

```bash
cpu_ok() {                     # autoscaler gate: 0 = "CPU is fine"
  local idle
  idle=$(mpstat 1 1 | awk '/^Average/ {print $NF}')
  [ "${idle%.*}" -gt 20 ]
}
```

#### Options

- A) All four cores sit at 95% busy, most of it `%sys` time spent in syscalls
- B) Eight worker threads keep every core 90% busy, spread evenly by the scheduler
- C) The vCPUs run 60% busy while the hypervisor steals another 30% of their time
- D) One hot event-loop thread pegs one core while the other three idle partly

#### Answer

D

#### Why not

- A) `%sys` is busy time like `%usr`; mean idle of about 5 fails the
  `-gt 20` test, so the gate returns 1 and hosts are added.
- B) Mean idle of about 10 fails the test, so the gate returns 1; even
  saturation is exactly what an average does see.
- C) mpstat reports `%steal` in its own column, apart from `%idle`; the
  idle left is about 10, so the gate returns 1.

## linux-BR-01-performance-triage-q14

```yaml
id: linux-BR-01-performance-triage-q14
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: review-diff
difficulty: 5
tags: [psi, load-average, alerting]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
title: Back to counting tasks
intent: [refresh, polish]
```

### Stem

A PR "simplifies" the fleet's saturation page back to load average. One
line must be blocked before merge: which, and which comment names the
real risk?

### Diff

```diff
--- a/alerts/host-saturation.yml
+++ b/alerts/host-saturation.yml
@@ -1,5 +1,5 @@
 - name: host-saturated
-  expr: pressure.cpu.some.avg60 > 20
+  expr: load1 / cpu_count > 1.5
   for: 10m
   fleet: [api, batch, nfs-clients]
   action: page
```

### Comments

- A) line 7: ten minutes is far too slow for saturation; page on the
  very first sample that breaches the threshold
- B) line 6: load counts D-state waiters, so NFS stalls page as CPU
  saturation; PSI measured real stalls
- C) line 8: batch hosts should come off the fleet list, since batch
  work is expected to saturate its hosts anyway
- D) line 9: paging on saturation alone is noisy; route this alert to a
  ticket queue instead of waking anyone up

### Answer

line 6, B

### Why

The old expression measured harm: the share of time runnable tasks
could not get a CPU. The new one counts R + D tasks, so the NFS-client
hosts — whose writers sit in D state on every server hiccup — page as
"CPU saturated" while their CPUs idle. For those hosts, page on
`/proc/pressure/io` instead: `some` for degraded, `full` for everyone
stalled, the same unit of harm applied to the resource that actually
hurts them.

### Why not

- A) A 10-minute hold is a defensible debounce; speed is not what this
  diff breaks.
- C) Batch hosts under a PSI rule are quiet unless tasks truly stall;
  removing them hides real starvation.
- D) Routing is a separate policy question; the metric swap is the
  defect.

### Probe

The NFS clients' D-state waits do hurt users sometimes. How do you page
on that harm without the load metric?

### Handle

Load counts waiters of every kind; PSI measures stalls.

### Launch

#### Format

debug-snippet

#### Stem

A PR "simplifies" the fleet's saturation page back to load average. It
must be blocked before merge: which review comment names the real risk?

#### Code

```diff
--- a/alerts/host-saturation.yml
+++ b/alerts/host-saturation.yml
@@ -1,5 +1,5 @@
 - name: host-saturated
-  expr: pressure.cpu.some.avg60 > 20
+  expr: load1 / cpu_count > 1.5
   for: 10m
   fleet: [api, batch, nfs-clients]
   action: page
```

#### Options

- A) Ten minutes is far too slow for saturation; page on the very first
  sample that breaches the threshold
- B) Load counts D-state waiters, so NFS stalls page as CPU saturation;
  PSI measured real stalls
- C) Batch hosts should come off the fleet list, since batch work is
  expected to saturate its hosts anyway
- D) Paging on saturation alone is noisy; route this alert to a ticket
  queue instead of waking anyone up

#### Answer

B

#### Why not

- A) A 10-minute hold is a defensible debounce; speed is not what this
  diff breaks.
- C) Batch hosts under a PSI rule are quiet unless tasks truly stall;
  removing them hides real starvation.
- D) Routing is a separate policy question; the metric swap is the
  defect.

## linux-BR-01-performance-triage-q15

```yaml
id: linux-BR-01-performance-triage-q15
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: review-diff
difficulty: 5
tags: [drop-caches, page-cache, runbooks]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
title: Ruling out the cache by burning it
intent: [learn, polish]
```

### Stem

A PR adds one step to the "database is slow" runbook. It must be
blocked: which line, and which comment names the real risk?

### Diff

```diff
--- a/runbooks/db-slow.sh
+++ b/runbooks/db-slow.sh
@@ -2,4 +2,5 @@
 uptime
 vmstat 1 5
+sync; echo 3 > /proc/sys/vm/drop_caches   # rule out stale cache
 iostat -x 1 5
 pidstat -d 1 5
```

### Comments

- A) line 4: `uptime` adds nothing that `vmstat` does not already show;
  drop it and save the on-call a step
- B) line 8: `pidstat -d` needs root to read other users' I/O, so the
  runbook fails for on-call without sudo
- C) line 6: dropping caches mid-incident discards the database's hot
  pages; reads go to disk and it slows further
- D) line 7: `iostat -x` belongs before `vmstat`, because the disk is
  the most likely culprit on a database host

### Answer

line 6, C

### Why

vm sysctl docs: dropping caches "may cost a significant amount of I/O
and CPU to recreate the dropped objects, especially if they were under
heavy use" and is "not recommended" outside testing. On a database host
the page cache *is* part of the working set, so the step turns a slow
database into a disk-bound one and erases the evidence. To learn whether
cache is the problem, measure instead: `vmstat` `bi`, per-process read
rates from `pidstat -d`, and the database's own buffer hit ratio.

### Why not

- A) `uptime` is cheap and shows the load trend; removing it saves
  nothing.
- B) Unprivileged `pidstat -d` still reports the caller's processes;
  this is a nit.
- D) Order among read-only sweeps barely matters; none of them changes
  the system.

### Probe

A teammate says the drop "proves" whether cache is the issue. What would
you measure instead to answer that question without damage?

### Handle

Never destroy the state you are trying to diagnose.

### Launch

#### Format

debug-snippet

#### Stem

A PR adds one step to the "database is slow" runbook. It must be
blocked: which review comment names the real risk?

#### Code

```diff
--- a/runbooks/db-slow.sh
+++ b/runbooks/db-slow.sh
@@ -2,4 +2,5 @@
 uptime
 vmstat 1 5
+sync; echo 3 > /proc/sys/vm/drop_caches   # rule out stale cache
 iostat -x 1 5
 pidstat -d 1 5
```

#### Options

- A) `uptime` adds nothing that `vmstat` does not already show; drop it
  and save the on-call a step
- B) `pidstat -d` needs root to read other users' I/O, so the runbook
  fails for on-call without sudo
- C) Dropping caches mid-incident discards the database's hot pages;
  reads go to disk and it slows further
- D) `iostat -x` belongs before `vmstat`, because the disk is the most
  likely culprit on a database host

#### Answer

C

#### Why not

- A) `uptime` is cheap and shows the load trend; removing it saves
  nothing.
- B) Unprivileged `pidstat -d` still reports the caller's processes;
  this is a nit.
- D) Order among read-only sweeps barely matters; none of them changes
  the system.

## linux-BR-01-performance-triage-q16

```yaml
id: linux-BR-01-performance-triage-q16
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: case-file
difficulty: 5
tags: [d-state, fsync, scale-out]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Two more writers, one journal
intent: [refresh, polish]
trap: true
```

### Stem

Work the case: what is the load made of, and does scaling out help?

### Scenario

A write-heavy service host shows load 7.34 on 4 CPUs and slow commits.
A teammate proposes adding two more service instances on the same
volume "to spread the load".

### Step 1

#### Format

command-recall

#### Stem

List every task in uninterruptible sleep, with the kernel function each
one waits in.

### Step 2

#### Format

read-the-output

#### Stem

Your listing shows this. What are the blocked tasks waiting on?

#### Output

```console
  15657 Ds   wait_log_commit      fio
  15658 Ds   wait_log_commit      fio
  15659 Ds   wait_log_commit      fio
  15660 Ds   btrfs_sync_log       fio
  15661 Ds   wait_log_commit      fio
  15662 Ds   wait_log_commit      fio
```

#### Options

- A) The filesystem's journal commit: fsync-heavy writers queue behind
  each log commit on the shared volume
- B) A CPU: in state D a task is runnable and waits for a free run-queue
  slot on a busy core
- C) Memory reclaim: `D` in `btrfs_sync_log` marks pages being written
  out to swap by the kernel
- D) The network: these writers are blocked on a remote storage target
  that stopped answering

#### Why not

- B) Runnable tasks are `R`; `D` is a sleep inside the kernel.
- C) `btrfs_sync_log` is the fsync path writing the log tree, not
  reclaim; the others wait for that log's commit.
- D) `wait_log_commit` is a local filesystem journal wait; no network
  function appears.

### Step 3

#### Format

mcq

#### Stem

Given Step 2, what happens if the two extra instances ship onto the
same volume?

#### Options

- A) More fsync writers join the same journal queue; commit latency
  rises for every instance, old and new
- B) Per-instance latency halves, because the writes are now spread over
  three processes instead of one
- C) Nothing changes, because the kernel gives each new process its own
  private journal on the shared volume
- D) Throughput doubles, because D-state waits overlap perfectly when
  more processes issue fsyncs at once

#### Why not

- B) Spreading writers does not spread the journal; all commits funnel
  through one log.
- C) No per-process journal exists; writers on one filesystem (on btrfs,
  one subvolume) share its log.
- D) Some batching happens, but the queue deepens; latency is the
  service's problem.

### Answer

1: `ps -eo pid,stat,wchan:20,comm | awk '$2 ~ /^D/'` (accepted: any ps
form selecting state D, e.g. `-o pid,state,wchan,comm` with `$2=="D"`)
2: A
3: A

### Why

Six writers in `D`, five in `wait_log_commit` and one in `btrfs_sync_log`,
are queued on the journal:
every fsync must wait for a log commit, and commits serialize on the
shared log. Load counts them, so load looks like "demand" while the CPUs
are not the constraint. Adding writers on the same volume deepens that
one queue. Separate volumes (separate journals and devices) would change
the answer: then scale-out adds commit capacity rather than queue depth
— which is the constraint that flips the decision.

### Verified-output
Step 2 output is the first six of 16 rows from
`ps -eo pid,stat,wchan:20,comm | awk '$2 ~ /^D/'` during 16 `fio` jobs of
4 KiB random writes with `--direct=1 --fsync=1` on a btrfs loop file;
`/proc/loadavg` read 7.34 in the same second.

fio 3.36, btrfs-progs 6.6.3, kernel 6.8.0-134-generic (Lima VM k6)

### Probe

The writers move to three separate volumes. Does the scale-out argument
change, and what would you measure to prove it?

### Handle

Load from a shared journal grows with every writer you add.

### Launch

#### Format

what-breaks

#### Stem

What happens if the two extra instances ship onto the same volume?

#### Scenario

A write-heavy service host shows load 7.34 on 4 CPUs and slow commits.
Its blocked tasks, from `ps -eo pid,stat,wchan:20,comm | awk '$2 ~ /^D/'`:

```console
  15657 Ds   wait_log_commit      fio
  15658 Ds   wait_log_commit      fio
  15659 Ds   wait_log_commit      fio
  15660 Ds   btrfs_sync_log       fio
  15661 Ds   wait_log_commit      fio
  15662 Ds   wait_log_commit      fio
```

A teammate proposes adding two more service instances on the same
volume "to spread the load".

#### Options

- A) Per-instance latency halves, because the writes are now spread over
  three processes instead of one
- B) Nothing changes, because the kernel gives each new process its own
  private journal on the shared volume
- C) More fsync writers join the same journal queue; commit latency
  rises for every instance, old and new
- D) Throughput doubles, because D-state waits overlap perfectly when
  more processes issue fsyncs at once

#### Answer

C

#### Why not

- A) Spreading writers does not spread the journal; all commits funnel
  through one log.
- B) No per-process journal exists; writers on one filesystem (on btrfs,
  one subvolume) share its log.
- D) Some batching happens, but the queue deepens; latency is the
  service's problem.

## linux-BR-01-performance-triage-q17

```yaml
id: linux-BR-01-performance-triage-q17
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: read-the-output
difficulty: 5
tags: [cgroup-throttling, pidstat, scale-out]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Each gets exactly a quarter
intent: [learn, refresh]
```

### Stem

Four API workers each sit at ~25% CPU and ~75% `%wait`, on four
different CPUs. The team wants to scale out; you want the cgroup first.
Which reading best defends that?

### Output

```console
$ pidstat -u -C sha1sum 5 1
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

22:06:02      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
22:06:07        0     15612   21.76    2.79    0.00   75.05   24.55     0  sha1sum
22:06:07        0     15613   22.55    2.40    0.00   74.65   24.95     1  sha1sum
22:06:07        0     15614   22.16    2.79    0.00   74.85   24.95     2  sha1sum
22:06:07        0     15615   22.36    2.79    0.00   74.45   25.15     3  sha1sum
```

### Options

- A) `%wait` above 50% means the host is saturated, so scaling out is
  right and the cgroup is just a detour
- B) The workers are blocked on disk 75% of the time, so the cgroup's
  `io.max` is the limit to check first
- C) A cpuset pins each worker to one CPU, and the host has no spare
  core left to schedule the workers on
- D) Four runnable workers on four CPUs, each held to a quarter: that is
  the shape of one shared CPU quota

### Answer

D

### Why

pidstat's `%wait` is time runnable but not running. Four workers on
four *different* CPUs each getting almost exactly 25% is not run-queue
competition among them — it is a shared budget of one CPU split four
ways, which `cpu.stat` confirms (`nr_throttled` 70 of 73 periods under
`cpu.max 100000 100000`). If the quota was an accident, raising it is
free capacity on this host; if it is a deliberate tenant limit, scaling
out buys more quota elsewhere at the cost of more hosts — the decision
turns on why the quota exists.

### Why not

- A) Throttled time shows as `%wait` too; the number alone cannot tell
  a saturated host from a capped group.
- B) Tasks blocked on I/O sleep and do not count in `%wait`, which is
  runnable time.
- C) The `CPU` column shows four different CPUs; one worker per core is
  not a shortage.

### Verified-output
Output above is verbatim. The four workers, each pinned with `taskset`
to its own CPU, ran in a cgroup with `cpu.max` `100000 100000`;
afterwards `cpu.stat` read `nr_periods 73`, `nr_throttled 70`.

sysstat 12.6.1, cgroup v2, kernel 6.8.0-134-generic (Lima VM k6)

### Probe

`cpu.stat` confirms throttling in almost every period. Do you raise `cpu.max`
or scale out, and what decides it?

### Handle

Even quarters across idle cores smell like a quota.

### Launch

#### Format

debug-snippet

#### Stem

Four API workers each sit at ~25% CPU and ~75% `%wait`, on four
different CPUs. The team wants to scale out; you want the cgroup first.
Which reading best defends that?

#### Code

```console
$ pidstat -u -C sha1sum 5 1
Linux 6.8.0-134-generic (lima-k6) 	09/26/26 	_aarch64_	(4 CPU)

22:06:02      UID       PID    %usr %system  %guest   %wait    %CPU   CPU  Command
22:06:07        0     15612   21.76    2.79    0.00   75.05   24.55     0  sha1sum
22:06:07        0     15613   22.55    2.40    0.00   74.65   24.95     1  sha1sum
22:06:07        0     15614   22.16    2.79    0.00   74.85   24.95     2  sha1sum
22:06:07        0     15615   22.36    2.79    0.00   74.45   25.15     3  sha1sum
```

#### Options

- A) `%wait` above 50% means the host is saturated, so scaling out is
  right and the cgroup is just a detour
- B) The workers are blocked on disk 75% of the time, so the cgroup's
  `io.max` is the limit to check first
- C) A cpuset pins each worker to one CPU, and the host has no spare
  core left to schedule the workers on
- D) Four runnable workers on four CPUs, each held to a quarter: that is
  the shape of one shared CPU quota

#### Answer

D

#### Why not

- A) Throttled time shows as `%wait` too; the number alone cannot tell
  a saturated host from a capped group.
- B) Tasks blocked on I/O sleep and do not count in `%wait`, which is
  runnable time.
- C) The `CPU` column shows four different CPUs; one worker per core is
  not a shortage.

## linux-BR-01-performance-triage-q18

```yaml
id: linux-BR-01-performance-triage-q18
skill: linux
level: BR
lesson: linux-BR-01-performance-triage
format: critique
difficulty: 4
tags: [steal-time, burstable-instances, capacity-planning]
source: https://man7.org/linux/man-pages/man1/mpstat.1.html
last-verified: 2026-09-26
status: verified
title: Stolen is not spare
intent: [learn, refresh]
```

### Stem

On a burstable cloud instance, `%steal` steps from 0 to a flat 40% after
six hours of heavy load. Which colleague's explanation is conceptually
wrong?

### Explanations

- A) "A flat plateau that starts after sustained load is the credit
  pattern: the hypervisor now holds the vCPU to its paid baseline."
- B) "Neighbour contention comes and goes with their load; a step to a
  steady level tied to our own usage points back at us."
- C) "Steal is time the guest sat idle, so 40% steal means 40% headroom
  we can safely fill with more work."

### Answer

C

### Why

mpstat defines steal as time the virtual CPU waited involuntarily while
the hypervisor served another processor: runnable time the guest *did
not get*. It is lost capacity, not idle capacity; adding work deepens
queues. To confirm the credit theory, read the provider's CPU-credit
balance for the instance: zero at the moment steal stepped up settles
it. The fix is then a fixed-performance class or unlimited mode — a
billing and placement change, not in-guest tuning.

### Probe

How would you confirm the credit theory from the provider side, and
what changes once it is confirmed?

### Handle

Steal is capacity you lost, never capacity you have.

### Launch

#### Format

mcq

#### Stem

On a burstable cloud instance, `%steal` steps from 0 to a flat 40% after
six hours of heavy load. Which colleague's explanation is conceptually
wrong?

#### Options

- A) Steal is time the guest sat idle, so 40% steal means 40% headroom we can safely fill with more work.
- B) A flat plateau that starts after sustained load is the credit pattern: the hypervisor now holds the vCPU to its paid baseline.
- C) Neighbour contention comes and goes with their load; a step to a steady level tied to our own usage points back at us.
- D) If credits are the cause, the provider's CPU-credit balance for the instance reads zero from the moment steal stepped up.

#### Answer

A

#### Why not

- B) Accurate: a plateau that begins after sustained load matches
  credit exhaustion holding the vCPU to its baseline.
- C) Accurate: neighbour noise fluctuates with their load, so a steady
  step tied to our own usage points at our own credits.
- D) Accurate: a zero credit balance at the moment of the step is the
  provider-side confirmation of the credit theory.
