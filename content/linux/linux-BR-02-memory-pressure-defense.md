---
lesson: linux-BR-02-memory-pressure-defense
title: "Memory pressure: defend your choice"
skill: linux
track: memory
level: BR
status: verified
version-pin: "Linux kernel 6.x"
question-count: 20
schema: 2
updated: 2026-09-25
---

## linux-BR-02-memory-pressure-defense-q01

```yaml
id: linux-BR-02-memory-pressure-defense-q01
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Thrashing without swap"
intent: [learn, polish]
format: what-breaks
difficulty: 5
trap: true
tags: [swapless, reclaim, thrashing]
source: https://docs.kernel.org/admin-guide/mm/concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

A latency-sensitive API fleet runs swapless — "so we can never thrash".
During a spike, anonymous memory climbs to ~95% of RAM. What happens
*before* any OOM kill?

### Scenario

Kernel 6.x, no zram/zswap configured. The workload is anon-heavy; the page
cache holds the service binary, its libraries, and hot config/data files.

### Options

- A) The kernel freezes its lowest-priority processes to shed load, which
  keeps p99 flat for the survivors
- B) Allocations fail with ENOMEM below the `min_free_kbytes` watermark,
  giving each service a clean error path
- C) The kernel compresses cold anonymous pages in place, trading a little
  CPU for headroom at no latency cost
- D) Reclaim can only evict file pages — hot binaries too — which fault
  straight back in: p99 soars, no kill yet

### Answer

D

### Why

Reclaim needs evictable pages. Removing swap removes the anonymous half of
the LRU from play, so pressure lands entirely on file pages — the ones being
executed. The result is thrashing *without* swap: major faults re-reading
the binary and libraries in a loop, direct-reclaim stalls, and an OOM killer
that fires only when an allocation finally fails. A small swap buys the
opposite trade: cold anon pages have somewhere to go, and swap-out rate
becomes an early signal — at the cost of accepting some swap-in latency.

### Why not

- A) No freeze-shedding exists in the default kernel path (cgroup freezing
  is manual policy).
- B) Under heuristic overcommit, allocations rarely fail; pressure shows as
  reclaim stalls, not clean ENOMEM.
- C) That is zswap/zram behavior — explicitly not configured here.

### Handle

No swap moves the thrash onto your executable pages.

### Probe

You add a small 4 GiB swap with `vm.swappiness=10`. Which early-warning
signal did you just buy, and which new failure mode do you consciously
accept in exchange?

## linux-BR-02-memory-pressure-defense-q02

```yaml
id: linux-BR-02-memory-pressure-defense-q02
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Swap as a smoke detector"
intent: [refresh, polish]
format: mcq
difficulty: 5
tags: [swap-defense, monitoring, leak-detection]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

You keep a small (4 GiB) swap on 64 GiB hosts with `vm.swappiness=10`. A
teammate says "swap just hides leaks — turn it off." Which argument best
defends your configuration *under these constraints*?

### Options

- A) Swap extends RAM, so the fleet can be sized about 6% smaller, which pays
  for the monitoring it needs
- B) Swap drains truly cold anon pages, and a leak shows as rising swap use
  and swap-out rate hours early
- C) With swap present the kernel OOM killer is disabled, so the service can
  never die mid-request
- D) The kernel assumes a swap device exists, so running swapless is an
  unsupported configuration on 6.x

### Answer

B

### Why

The defense is observability plus reclaim flexibility, not capacity: a few
GiB of swap lets the kernel move truly cold anon pages out of the way, and a
leak turns into a monotonic swap-usage trend — a graphable warning long
before the OOM cliff. For a 100 MB/hour leak, a swap-used alert at 1 GiB
fires about 10 hours after the leak starts eating into swap, while the
swapless host shows nothing until reclaim stalls. Change the constraint —
swap at 2x RAM on a spinning disk, no alerts — and the teammate wins.

### Why not

- A) Sizing against swap makes swap part of steady state — the failure mode
  swap critics rightly fear.
- C) Swap delays, never disables, the OOM killer.
- D) Swapless is fully supported; the argument must be operational.

### Handle

Small swap is an alarm, not extra capacity.

### Probe

The leak grows at ~100 MB/hour. On the swap-on host, which specific alert
fires first and roughly how much lead time does it give over the swapless
host's first symptom?

## linux-BR-02-memory-pressure-defense-q03

```yaml
id: linux-BR-02-memory-pressure-defense-q03
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Gentle all the way to 06:00"
intent: [learn, polish]
format: what-breaks
difficulty: 5
trap: true
tags: [memory-high, throttling, gray-failure]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

A nightly ETL job runs in a cgroup with `memory.high = 28G` and no
`memory.max` on a 32 GiB host — "throttling is gentler than killing".
Tonight's input doubles and the job needs ~34 GiB. What breaks?

### Scenario

The job holds a database connection and an advisory lock for its whole run.
It is idempotent and restartable. SLA: finish by 06:00.

### Options

- A) It is killed at 28 GiB anyway, as `memory.high` escalates to an OOM
  kill after three failed reclaim rounds
- B) The host OOM killer fires at 32 GiB and, going by badness score, most
  likely kills the database instead
- C) Nothing kills or stops it: past 28 GiB it is throttled into a crawl,
  holding its lock — a gray failure
- D) Its pages spill to swap past 28 GiB, and the 6 GiB overage only shows
  as I/O wait; it finishes on time

### Answer

C

### Why

`memory.high` is a throttle, not a limit: the cgroup is put under heavy
reclaim pressure but never OOM-killed by it. For a job that *cannot* fit,
throttling turns a fast failure into an indefinite crawl while it holds its
lock. `memory.events` proves it: the `high` counter climbs while `oom_kill`
stays 0, and `memory.pressure` shows stall time — versus slow input, where
both stay flat. `memory.max` would kill it at the limit and page a human at
01:00, not 06:00.

### Why not

- A) No such escalation exists; `high` never kills.
- B) Throttling pins it near 28 GiB; the host OOM path is not the story.
- D) Reclaim may swap some pages, but the defining outcome is throttled
  progress, not on-time completion.

### Handle

memory.high never kills; it only slows.

### Probe

Which two files under the cgroup directory would prove "throttled by
memory.high" versus "just slow input data", and what would each show?

## linux-BR-02-memory-pressure-defense-q04

```yaml
id: linux-BR-02-memory-pressure-defense-q04
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Dead beats half-alive"
intent: [refresh, polish]
format: mcq
difficulty: 5
tags: [memory-max, fail-fast, orchestration]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

For stateless, replicated queue workers under an orchestrator that restarts
dead processes, you set `memory.max` (with `memory.oom.group=1`) instead of
`memory.high`. Which argument best defends that choice?

### Options

- A) For fungible workers a kill-and-restart is the cheapest failure, while
  throttling leaves half-alive lease holders
- B) `memory.high` needs swap to work at all, and these hosts are swapless,
  so only `memory.max` enforces anything
- C) `memory.max` guarantees a worker never passes its share even for a
  moment, which makes capacity plans exact
- D) `memory.max` reclaims more efficiently than `memory.high`, so the same
  workers finish their batches faster

### Answer

A

### Why

Match the semantics to the workload's failure economics. A throttled
stateless worker has negative value: it holds a replica slot and queue
leases while doing little, and liveness probes see a running process.
Killing at the limit converts overload into the signal orchestrators handle
natively — death — and `oom.group` leaves no half-broken survivors. For a
stateful singleton with a long warmup, pair `memory.high` with an alert on
the `high` counter and pressure, plus an explicit restart policy, to get the
visibility without paying the cold start.

### Why not

- B) `memory.high` works swapless too; it reclaims file pages and throttles.
- C) Charging is page-granular and racy at the margin under both; failure
  shape is the argument.
- D) Both use the same reclaim machinery.

### Handle

For fungible workers, a crisp death is cheapest.

### Probe

Now the same service becomes a stateful singleton with a 10-minute warmup.
What combination of `memory.high`, alerting, and restart policy reconstructs
`memory.max`'s observability without its cold-start cost?

## linux-BR-02-memory-pressure-defense-q05

```yaml
id: linux-BR-02-memory-pressure-defense-q05
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Free TLB wins, billed later"
intent: [refresh, polish]
format: what-breaks
difficulty: 5
tags: [thp, databases, latency-spikes]
source: https://docs.kernel.org/admin-guide/mm/transhuge.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team runs a latency-sensitive OLTP database with THP `enabled = always`
and `defrag = always` — "huge pages are free TLB performance". What breaks?

### Scenario

The database does small random accesses across a large, sparse heap; p99
target is 5 ms. The host stays up for months, so memory fragments.

### Options

- A) Faults stall in synchronous compaction to build 2 MiB pages — p99
  spikes — while sparse heaps bloat RSS
- B) Silent corruption: huge TLB entries go stale across context switches
  and return other processes' data
- C) Shared memory stops being shareable, since huge pages can be mapped by
  one process at a time only
- D) Nothing on 6.x: compaction now runs only in kcompactd, never in the
  fault path, so THP never stalls

### Answer

A

### Why

The transhuge docs say it directly: with `defrag=always`, a faulting
application stalls in direct reclaim and compaction to get a THP
immediately. On a fragmented host those stalls land in a p99-bound fault
path; huge frames backing lightly touched regions add unexplained RSS
growth. To choose between `never` and `enabled=madvise`, compare
`thp_fault_alloc`/`thp_fault_fallback` and `compact_stall` in
`/proc/vmstat` against p99 on a canary.

### Why not

- B) TLB coherence is handled by the kernel; no corruption mode exists.
- C) Huge pages in shared mappings are shareable like any pages.
- D) The *configured* `always` defrag puts compaction back in the fault
  path; "stall-free by design" is false.

### Handle

defrag=always puts compaction in your fault path.

### Probe

Before recommending `never` fleet-wide, what would you measure to decide
between `never` and `enabled=madvise` for this database — name the counters
or events you would compare.

## linux-BR-02-memory-pressure-defense-q06

```yaml
id: linux-BR-02-memory-pressure-defense-q06
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Ten frozen minutes"
intent: [learn, refresh]
format: what-breaks
difficulty: 4
tags: [kernel-oom, psi, interactivity]
source: https://man7.org/linux/man-pages/man8/systemd-oomd.service.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

A CI fleet relies on the kernel OOM killer alone. Builds do get killed — but
each incident costs ~10 minutes of a frozen, SSH-unreachable host first.
Why, and what does a PSI-driven userspace killer change?

### Scenario

Swapless 32 GiB build hosts; runaway link steps regularly demand 30+ GiB.

### Options

- A) Kernel kills queue behind a global lock that loaded hosts take minutes
  to get; oomd's SIGKILL skips it
- B) The kernel acts only once an allocation fails; oomd acts on PSI while
  the host is still degrading
- C) The kernel deliberately waits for the last free page, to capture the
  most detail in its OOM report
- D) sshd froze because its pages were swapped out; on swapless hosts that
  means oomd is already running

### Answer

B

### Why

The triggers differ in kind: the kernel killer is an allocator rescue, while
systemd-oomd acts on sustained pressure "before an OOM occurs in the kernel
space". The frozen minutes are the gap between "latency destroyed" and "an
allocation fails". The watchdog must itself be shielded from the pressure it
polices — protected memory and CPU for its own unit — and if it stalls
anyway, the kernel killer still sits beneath it as the backstop.

### Why not

- A) No such global-lock story; the delay is the trigger condition.
- C) The kernel is simply not designed to fire early; forensics play no
  part.
- D) sshd freezing under reclaim stall needs no swap, and no oomd is
  installed here.

### Handle

Kernel OOM waits for failure; oomd acts on pressure.

### Probe

systemd-oomd itself needs CPU and memory to observe and act. What keeps the
watchdog functional during the very pressure event it exists to handle — and
what is the fallback if it is not?

## linux-BR-02-memory-pressure-defense-q07

```yaml
id: linux-BR-02-memory-pressure-defense-q07
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "The unit of death"
intent: [polish]
format: what-breaks
difficulty: 5
tags: [systemd-oomd, cgroup-kills, granularity]
source: https://man7.org/linux/man-pages/man5/oomd.conf.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

You roll out systemd-oomd with `ManagedOOMMemoryPressure=kill` on user slices
of shared dev servers. A week later: "one runaway compile killed my entire
session — tmux, editors, everything." What did the rollout miss?

### Scenario

Ubuntu 24.04, cgroup v2. Each user session is one cgroup subtree; oomd
monitors the configured slices.

### Options

- A) A units bug: oomd reads MemoryPressureLimit as MB, not percent, which
  arms a hair trigger on any compile
- B) Nothing: oomd picks the single largest process, so the session deaths
  must be the kernel OOM killer
- C) oomd kills whole cgroups: with each session one monitored unit, the
  whole session dies with the compile
- D) oomd needs `memory.max` on every monitored cgroup, or each retry moves
  the kill one level further up

### Answer

C

### Why

oomd acts on cgroups: a kill means SIGKILL to every process in the chosen
leaf cgroup.
That granularity is right for services — killing one process of a unit
leaves a half-broken service whose surviving processes hold locks and
sockets for work nobody finishes — but on a shared box the unit of
monitoring becomes the unit of death. Monitor and confine at a finer scope
(per-app scopes, a separate build slice), rather than wishing for
per-process kills.

### Why not

- A) The limit is a percentage; no unit confusion exists.
- B) Inverted: per-process selection is the *kernel* killer's behavior.
- D) oomd needs no `memory.max` and has no escalate-per-retry semantics.

### Handle

oomd's unit of monitoring is its unit of death.

### Probe

Defend cgroup-granularity kills for *services* (not dev sessions): what
invariant does killing the whole unit preserve that killing the largest
process inside it would violate?

## linux-BR-02-memory-pressure-defense-q08

```yaml
id: linux-BR-02-memory-pressure-defense-q08
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Ninety-two percent of what"
intent: [learn, refresh]
format: order-steps
difficulty: 4
tags: [triage, psi, oom-forensics]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
```

### Stem

A "memory 92% used" alert fires for a production host. Order these steps
into the sequence that avoids both false alarms and blind restarts.

### Steps

- A) Attribute the consumption: top consumers and growth trend via
  `ps`/`smem`/cgroup `memory.current`
- B) Check `/proc/pressure/memory` — is anything actually stalling
  (`some`/`full` rising), or is the number cosmetic?
- C) Check `free -h`: is `available` genuinely low, or did the alert count
  reclaimable cache as "used"?
- D) Act on the finding: cap or restart the identified offender, or add
  capacity — matching the action to the evidence
- E) Check `dmesg`/`journalctl -k` for OOM kills that may already have
  happened

### Answer

C, B, E, A, D

### Why

First rule out the false alarm (`available` versus a cache-blind "used");
then establish harm (PSI says whether anyone waits on memory); then check
whether the kernel already acted; only then attribute, and act last. Near-zero
PSI with `available` falling linearly means no harm yet but a dated cliff —
schedule the fix; climbing PSI with stable `available` means harm now and
outranks it.

### Handle

Rule out cache, measure stall, then blame.

### Probe

PSI is near zero but `available` is genuinely low and falling linearly. What
does that combination tell you, and how much urgency does it carry compared
to the reverse (PSI climbing, `available` stable)?

## linux-BR-02-memory-pressure-defense-q09

```yaml
id: linux-BR-02-memory-pressure-defense-q09
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Strict mode, carefully"
intent: [refresh, polish]
format: order-steps
difficulty: 5
tags: [overcommit, rollout, commit-accounting]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Your platform team wants `vm.overcommit_memory = 2` fleet-wide, "so
allocation failures happen at malloc, not as OOM kills." Order these steps
into a rollout that won't take production down.

### Steps

- A) Canary one host: flip the sysctl, watch for ENOMEM/allocation failures
  at service start and under peak load
- B) Baseline the fleet: record `Committed_AS` vs `CommitLimit` across a
  full workload cycle (deploys, peaks, batch windows)
- C) Gradual rollout with a standing alert on `Committed_AS` approaching
  `CommitLimit`
- D) Size the limit: set `overcommit_ratio`/`overcommit_kbytes` (and swap)
  so `CommitLimit` clears the observed committed peak with real margin
- E) Inventory reservation-heavy processes — JVMs with large fixed heaps,
  sparse mmaps, fork-heavy services — whose committed space far exceeds use

### Answer

B, E, D, A, C

### Why

Strict mode gates on committed address space, so first learn what the fleet
commits (B) and who commits far more than it uses (E); those decide whether
mode 2 is viable and how big the limit must be (D). Only then does a canary
mean anything (A), and the rollout needs the commit-gap alert (C). For a JVM
with a fixed 48 GiB heap failing on a 64 GiB canary, raising the ratio keeps
the heap but weakens the guarantee; shrinking the heap keeps the guarantee
but needs the heap's real peak — measured GC data decides.

### Handle

Measure commitments before you enforce them.

### Probe

On the canary, a JVM with `-Xms48g -Xmx48g` on a 64 GiB host now fails at
startup. Two possible fixes: raise `overcommit_ratio`, or shrink the heap.
What does each choice cost, and which information decides between them?

## linux-BR-02-memory-pressure-defense-q10

```yaml
id: linux-BR-02-memory-pressure-defense-q10
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "The snapshot that commits twice"
intent: [learn, polish]
format: what-breaks
difficulty: 5
tags: [overcommit, fork, copy-on-write]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

After a painful OOM incident, a team sets `vm.overcommit_memory = 2` with the
default `overcommit_ratio=50` on swapless 32 GiB cache hosts whose store
snapshots via `fork()`. What breaks?

### Scenario

The store's process commits ~14 GiB. Snapshots run hourly. CommitLimit = swap
(0) + 50% of RAM = 16 GiB.

### Options

- A) The OOM killer now targets the store alone, because strict mode
  reweights badness toward big committers
- B) The page cache gets capped at CommitLimit too, so reads collapse well
  before any fork problem shows up
- C) Nothing at first, but every fork leaks committed space until a reboot
  finally clears the accounting
- D) Snapshots fail: `fork()` must commit a second 14 GiB copy, and 28 GiB
  overshoots the 16 GiB limit

### Answer

D

### Why

Strict accounting is pessimistic by contract: every committed page must be
backable, so a copy-on-write fork commits the parent's address space again
for as long as the child lives. Under heuristic mode the same fork "worked"
by betting on sharing — the latent risk is an OOM kill mid-snapshot if the
parent dirties enough pages while the child still shares them and free
memory runs out. Escape hatches: raise CommitLimit, `MADV_DONTFORK`, or a
snapshot design that does not fork the heap.

### Why not

- A) Victim selection is unchanged by the overcommit mode.
- B) Page cache is reclaimable and outside commit accounting.
- C) Commit charge is released when the child exits; nothing accumulates.

### Handle

Strict accounting charges every fork a full copy.

### Probe

Under the *heuristic* mode the same fork "worked" — describe the failure it
was silently risking instead, and state the memory condition under which
that latent failure becomes an OOM kill during a snapshot.

## linux-BR-02-memory-pressure-defense-q11

```yaml
id: linux-BR-02-memory-pressure-defense-q11
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Two limits, two fates"
intent: [learn, refresh]
format: trace-state
difficulty: 4
trap: true
tags: [memory-high, memory-max, memory-events]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

The same 128 MiB job runs twice with no swap: once under `memory.high = 64M`
(stopped by a 20 s timeout), once under `memory.max = 64M`. What does the
`?` cell hold?

### Code

```
( echo $BASHPID > /sys/fs/cgroup/etl/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
cat /sys/fs/cgroup/etl/memory.events
( echo $BASHPID > /sys/fs/cgroup/etl2/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
cat /sys/fs/cgroup/etl2/memory.events
```

### Frames

| run | limit | exit code | `high` | `oom_kill` |
| --- | --- | :---: | :---: | :---: |
| 1 | `memory.high = 64M` | 124 | 598 | ? |
| 2 | `memory.max = 64M` | 137 | 0 | 1 |

### Answer

`0`

### Why

Under `memory.high` the job was throttled 598 times and never killed; the
outer timeout ended it (124). Under `memory.max` the same job died at once
(137 = SIGKILL, `oom_kill 1`). Which is better depends on the workload: a
crisp death for fungible or deadline-bound work, degradation for stateful
work that must not restart.

### Handle

high counts throttles; max counts kills.

### Probe

Which of these two outcomes would your on-call rotation notice first, and
through which signal?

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
$ ( echo $BASHPID > /sys/fs/cgroup/etl2/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
/run.sh: line 26:   169 Killed                  ( echo $BASHPID > $CG/etl2/cgroup.procs; exec timeout 20 lazy 128 128 )
rc=137
$ cat /sys/fs/cgroup/etl2/memory.events
low 0
high 0
max 37
oom 1
oom_kill 1
oom_group_kill 0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2, no swap; `lazy` allocates and touches 128 MiB

### Launch

#### Format

predict-output

#### Stem

The same 128 MiB job runs twice with no swap. Under `memory.max = 64M`
(etl2) it dies with rc=137 and `max 37`, `oom 1`, `oom_kill 1`; under
`memory.high = 64M` (etl) a 20 s timeout ends it with rc=124 and
`high 598`. What else does etl's memory.events read?

#### Code

```
( echo $BASHPID > /sys/fs/cgroup/etl/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
cat /sys/fs/cgroup/etl/memory.events
( echo $BASHPID > /sys/fs/cgroup/etl2/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
cat /sys/fs/cgroup/etl2/memory.events
```

#### Options

- A) `max 598`, `oom 1`, `oom_kill 1`
- B) `max 0`, `oom 1`, `oom_kill 0`
- C) `max 0`, `oom 0`, `oom_kill 1`
- D) `max 0`, `oom 0`, `oom_kill 0`

#### Answer

D

#### Why not

- A) Counts high breaches as `max` events and escalates them to a kill;
  the cgroup-v2 doc says going over `memory.high` never invokes the OOM
  killer, and `max` counts only approaches to the max boundary.
- B) `oom` counts usage reaching the limit with an allocation about to
  fail; over `memory.high` allocations are throttled, not failed.
- C) `oom_kill` counts processes killed by an OOM killer; the timeout's
  signal that ended the job is not one.

## linux-BR-02-memory-pressure-defense-q12

```yaml
id: linux-BR-02-memory-pressure-defense-q12
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Room for one, not for two"
intent: [learn, polish]
format: make-it-break
difficulty: 5
trap: true
tags: [overcommit, fork, commit-limit]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

A snapshotting store is modeled below, on a swapless host in
`overcommit_memory = 2` with `CommitLimit` 2002776 kB (about 1955 MiB). Find a
heap size that allocates fine but cannot snapshot.

### Code

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>
int main(int argc, char **argv) {
    long mib = atol(argv[1]);
    char *p = malloc((size_t)mib << 20);
    if (!p) { perror("malloc"); return 1; }
    memset(p, 1, (size_t)mib << 20);
    printf("heap ready: %ld MiB\n", mib); fflush(stdout);
    pid_t pid = fork();
    if (pid < 0) { perror("fork"); return 1; }
    if (pid == 0) _exit(0);
    waitpid(pid, NULL, 0);
    printf("snapshot child forked\n");
    return 0;
}
```

### Goal

Pick `mib` so the program prints `heap ready` and then fails at `fork`.

### Answer

Any size whose single copy fits the limit but whose double does not — from
about 980 up to about 1900 MiB. Examples: `1200`, `1600`. At `900` the fork
still succeeds; near 1955 the `malloc` itself is refused.

### Why

`fork()` duplicates the address space copy-on-write, and strict accounting
charges the child's copy in full although almost nothing is copied. A heap
over half the limit therefore cannot fork, however little the child would
touch — the trap for fork-based snapshots under mode 2.

### Handle

Mode 2 bills a fork for the whole heap again.

### Probe

Which is cheaper for this store: raising `overcommit_ratio` until the fork
fits, or replacing fork-snapshots — and what does each give up?

### Verified-output

```
$ for n in 256 700 900 1200 1600; do echo "-- forker $n"; ./forker $n; echo "rc=$?"; done
-- forker 256
heap ready: 256 MiB
snapshot child forked
rc=0
-- forker 700
heap ready: 700 MiB
snapshot child forked
rc=0
-- forker 900
heap ready: 900 MiB
snapshot child forked
rc=0
-- forker 1200
heap ready: 1200 MiB
fork: Cannot allocate memory
rc=1
-- forker 1600
heap ready: 1600 MiB
fork: Cannot allocate memory
rc=1
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap, `overcommit_memory = 2`, ratio 50

### Launch

#### Format

debug-snippet

#### Stem

A snapshotting store is modeled below, on a swapless host in
`overcommit_memory = 2` with `CommitLimit` about 1955 MiB. Which `mib`
argument prints `heap ready` and then fails at `fork`?

#### Code

```c
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>
int main(int argc, char **argv) {
    long mib = atol(argv[1]);
    char *p = malloc((size_t)mib << 20);
    if (!p) { perror("malloc"); return 1; }
    memset(p, 1, (size_t)mib << 20);
    printf("heap ready: %ld MiB\n", mib); fflush(stdout);
    pid_t pid = fork();
    if (pid < 0) { perror("fork"); return 1; }
    if (pid == 0) _exit(0);
    waitpid(pid, NULL, 0);
    printf("snapshot child forked\n");
    return 0;
}
```

#### Options

- A) `900`
- B) `2000`
- C) `1200`
- D) `256`

#### Answer

C

#### Why not

- A) Treats "near half the limit" as too big; two copies of 900 MiB
  still fit under 1955, and the fork succeeded (verified).
- B) Assumes strict mode bites only at fork; 2000 MiB exceeds the
  limit on its own, so `malloc` is refused before `heap ready` prints.
- D) Assumes strict mode refuses every fork of a touched heap; 256 MiB
  forked fine (verified).

## linux-BR-02-memory-pressure-defense-q13

```yaml
id: linux-BR-02-memory-pressure-defense-q13
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Make it die properly"
intent: [polish]
format: min-edit
difficulty: 4
tags: [memory-max, fail-fast, cgroup-v2]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

This stateless worker's cap made it crawl until an outside timeout stopped
it. With one edit, make the cap kill it so the supervisor can restart it.

### Code

```
# echo 64M > /sys/fs/cgroup/etl/memory.high
$ ( echo $BASHPID > /sys/fs/cgroup/etl/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
rc=124
```

### Expected

```
rc=137
$ cat /sys/fs/cgroup/etl2/memory.events
low 0
high 0
max 37
oom 1
oom_kill 1
oom_group_kill 0
```

### Answer

Write the cap to the hard limit: `echo 64M > /sys/fs/cgroup/etl/memory.max`

### Why

`memory.high` throttles and never kills; `memory.max` invokes the OOM killer
when reclaim cannot keep the cgroup under it. For a stateless worker with a
supervisor, a SIGKILL (exit 137) is the cheapest failure; a 20-second crawl
ending in a timeout is the most expensive one.

### Handle

Kill-worthy workloads get memory.max, not memory.high.

### Probe

Name a workload where you would keep `memory.high` even though it crawls,
and the alert you would pair with it.

### Verified-output

```
$ ( echo $BASHPID > /sys/fs/cgroup/etl/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
rc=124
$ ( echo $BASHPID > /sys/fs/cgroup/etl2/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
/run.sh: line 26:   169 Killed                  ( echo $BASHPID > $CG/etl2/cgroup.procs; exec timeout 20 lazy 128 128 )
rc=137
$ cat /sys/fs/cgroup/etl2/memory.events
low 0
high 0
max 37
oom 1
oom_kill 1
oom_group_kill 0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2, no swap; the fixed run used a second cgroup `etl2` with `memory.max = 64M`

### Launch

#### Format

fill-blank

#### Stem

A 64M `memory.high` cap made this stateless worker crawl until an
outside timeout stopped it (rc=124). Fill the blank so the cap kills it
instead and the supervisor can restart it.

#### Code

```
# echo 64M > /sys/fs/cgroup/etl/____
$ ( echo $BASHPID > /sys/fs/cgroup/etl/cgroup.procs; exec timeout 20 lazy 128 128 ); echo "rc=$?"
```

#### Answer

`memory.max`

## linux-BR-02-memory-pressure-defense-q14

```yaml
id: linux-BR-02-memory-pressure-defense-q14
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Killed by the odometer"
intent: [polish]
format: tap-line
difficulty: 4
trap: true
tags: [psi, watchdog, false-positive]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
```

### Stem

This home-grown watchdog kills the ETL cgroup although its pressure faded
minutes ago. Tap the line that causes it.

### Code

```
#!/bin/bash
f=/sys/fs/cgroup/etl/memory.pressure
full=$(awk "/^full/ {split(\$5, a, \"=\"); print a[2]}" $f)
echo "full stall: ${full}"
if [ "${full%.*}" -gt 20 ]; then echo "KILL: sustained pressure"; fi
```

### Bug

reads the cumulative stall counter instead of a windowed average

### Answer

3

### Why

Field 5 of a PSI line is `total=` — microseconds of stall since the cgroup
was created, which only grows. Any cgroup that ever stalled for 20 µs is
"over threshold" forever. The windowed share is field 2 (`avg10`) — or,
better, sample `total` twice and divide the difference by the interval.

### Why not

- Line 2: the cgroup's own `memory.pressure` is the right file.
- Line 5: stripping decimals before `-gt` is right for an `avgN` field.

### Handle

total only grows; watch a window, not the odometer.

### Probe

Why does systemd-oomd act on pressure sustained over a duration rather than
on one `avg10` sample above the limit?

### Verified-output

```
$ cat /sys/fs/cgroup/etl/memory.pressure
some avg10=0.23 avg60=6.24 avg300=2.92 total=10703101
full avg10=0.23 avg60=6.24 avg300=2.92 total=10702713
$ bash /tmp/psiwatch.sh
full stall: 10702713
KILL: sustained pressure
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), read after the throttled job was stopped

### Launch

#### Format

debug-snippet

#### Stem

This home-grown watchdog kills the ETL cgroup although its pressure
faded minutes ago. What causes it?

#### Code

```
#!/bin/bash
f=/sys/fs/cgroup/etl/memory.pressure
full=$(awk "/^full/ {split(\$5, a, \"=\"); print a[2]}" $f)
echo "full stall: ${full}"
if [ "${full%.*}" -gt 20 ]; then echo "KILL: sustained pressure"; fi
```

#### Options

- A) Line 2 reads the cgroup's memory.pressure; the host-wide /proc file is the one to watch
- B) Line 3 matches the `full` line, which stays set after a stall ends, instead of `some`
- C) Line 5 fires on a single sample with no duration, so one past spike kills the cgroup
- D) Line 3 takes field 5, `total=`, a cumulative stall counter that only ever grows

#### Answer

D

#### Why not

- A) The cgroup's own file is the right one: it reports stalls of this
  cgroup's tasks, which is what the kill decision is about.
- B) `some` and `full` carry the same fields and both decay; after the
  fade the file read `full avg10=0.23` (verified).
- C) A single-sample check is a real weakness, but a faded spike leaves
  `avg10` low (0.23 here, verified); only a counter that never falls
  keeps firing.

## linux-BR-02-memory-pressure-defense-q15

```yaml
id: linux-BR-02-memory-pressure-defense-q15
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "03:40, still crawling"
intent: [learn, polish]
format: read-the-output
difficulty: 5
tags: [memory-high, psi, gray-failure]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

The restartable nightly ETL (`memory.high` cap, holds a lock, deadline 06:00)
shows this at 03:40. Which call do you make?

### Output

```
$ cat /sys/fs/cgroup/etl/memory.events
low 0
high 598
max 0
oom 0
oom_kill 0
oom_group_kill 0
$ cat /sys/fs/cgroup/etl/memory.pressure
some avg10=51.45 avg60=15.31 avg300=3.52 total=10703101
full avg10=51.45 avg60=15.31 avg300=3.52 total=10702713
```

### Options

- A) Kill it and rerun with a real limit or smaller chunks: it is stalled
  half the time and will not recover alone
- B) Leave it alone: `oom_kill 0` shows the job is healthy, and the `high`
  count is only an informational tally
- C) Raise `vm.swappiness` on the host so the throttled job's pages go to
  swap faster and let the job speed up
- D) Drop the page cache on the host so the job gets more free memory and
  stops being throttled in the next minutes

### Answer

A

### Why

`high 598` with `oom_kill 0` and `full avg10=51.45` says the job is being
throttled at its cap and spends half its time stalled — it does not fit, and
`memory.high` will never convert that into a failure. For a restartable job
holding a lock, killing now and rerunning with a fitting limit or smaller
batches beats discovering at 06:00 that it never finished.

### Why not

- B) `oom_kill 0` is the problem, not reassurance: nothing will end the
  crawl.
- C) Swappiness does not raise a cgroup's cap; the job still cannot fit.
- D) The cap is the cgroup's own; host cache is not what it lacks.

### Handle

A throttled job that cannot fit will never fail alone.

### Probe

What single change to the job's cgroup would have turned this 03:40 crawl
into a 01:00 page, and what would that page have said?

### Verified-output

```
$ cat /sys/fs/cgroup/etl/memory.events
low 0
high 598
max 0
oom 0
oom_kill 0
oom_group_kill 0
$ cat /sys/fs/cgroup/etl/memory.pressure
some avg10=51.45 avg60=15.31 avg300=3.52 total=10703101
full avg10=51.45 avg60=15.31 avg300=3.52 total=10702713
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), 128 MiB job under `memory.high = 64M`, no swap

### Launch

#### Format

debug-snippet

#### Stem

The restartable nightly ETL (`memory.high` cap, holds a lock, deadline
06:00) shows this at 03:40. Which call do you make?

#### Code

```
$ cat /sys/fs/cgroup/etl/memory.events
low 0
high 598
max 0
oom 0
oom_kill 0
oom_group_kill 0
$ cat /sys/fs/cgroup/etl/memory.pressure
some avg10=51.45 avg60=15.31 avg300=3.52 total=10703101
full avg10=51.45 avg60=15.31 avg300=3.52 total=10702713
```

#### Options

- A) Kill it and rerun with a real limit or smaller chunks: it is stalled
  half the time and will not recover alone
- B) Leave it alone: `oom_kill 0` shows the job is healthy, and the `high`
  count is only an informational tally
- C) Raise `vm.swappiness` on the host so the throttled job's pages go to
  swap faster and let the job speed up
- D) Drop the page cache on the host so the job gets more free memory and
  stops being throttled in the next minutes

#### Answer

A

#### Why not

- B) `oom_kill 0` is the problem, not reassurance: nothing will end the
  crawl.
- C) Swappiness does not raise a cgroup's cap; the job still cannot fit.
- D) The cap is the cgroup's own; host cache is not what it lacks.

## linux-BR-02-memory-pressure-defense-q16

```yaml
id: linux-BR-02-memory-pressure-defense-q16
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Removing the smoke detector"
intent: [refresh, polish]
format: review-diff
difficulty: 5
tags: [swapless, reclaim, provisioning]
source: https://docs.kernel.org/admin-guide/mm/concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

A provisioning PR for the API fleet reads "swap causes thrashing; go
swapless". Which line do you block, with which comment?

### Diff

```diff
--- a/provision/memory.sh
+++ b/provision/memory.sh
@@ -1,4 +1,4 @@
 #!/bin/bash
 # api fleet: 64 GiB RAM, p99 SLO 20 ms, alerts only on OOM kills
-swapon /swapfile
+swapoff -a && sed -i '/swapfile/d' /etc/fstab
 sysctl -w vm.swappiness=10
```

### Comments

- A) `sed -i` on fstab without a backup can break the boot if the pattern
  matches more than the swap line
- B) Swapless, reclaim can evict only file pages, hot binaries too: the
  thrash moves there, with no early signal
- C) `vm.swappiness=10` becomes dead config on a swapless fleet and should
  be removed in the very same change
- D) `swapoff -a` also turns off zram devices, which this fleet does not
  use, so the command fails on every host

### Answer

line 7, B

### Why

Going swapless does not remove thrashing; it moves it onto file pages the
service executes, and it deletes the one gradual signal (swap-out rate) that
would warn before the OOM cliff. With alerts only on OOM kills, the fleet's
first symptom becomes a livelocked host. Keep a small swap and alert on
swap-out rate and PSI instead.

### Why not

- A) A fair hardening nit; the pattern is specific enough here.
- C) True but cosmetic.
- D) `swapoff -a` disables whatever is active; absent zram is no error.

### Handle

Swapless hides the leak until the cliff.

### Probe

If the team insists on swapless, which two signals would you require before
approving, so the livelock is caught before it becomes an outage?

### Launch

#### Format

debug-snippet

#### Stem

A provisioning PR for the API fleet reads "swap causes thrashing; go
swapless". Which review comment names the real risk?

#### Code

```diff
--- a/provision/memory.sh
+++ b/provision/memory.sh
@@ -1,4 +1,4 @@
 #!/bin/bash
 # api fleet: 64 GiB RAM, p99 SLO 20 ms, alerts only on OOM kills
-swapon /swapfile
+swapoff -a && sed -i '/swapfile/d' /etc/fstab
 sysctl -w vm.swappiness=10
```

#### Options

- A) `sed -i` on fstab without a backup can break the boot if the pattern
  matches more than the swap line
- B) Swapless, reclaim can evict only file pages, hot binaries too: the
  thrash moves there, with no early signal
- C) `vm.swappiness=10` becomes dead config on a swapless fleet and should
  be removed in the very same change
- D) `swapoff -a` also turns off zram devices, which this fleet does not
  use, so the command fails on every host

#### Answer

B

#### Why not

- A) A fair hardening nit; the pattern is specific enough here.
- C) True but cosmetic.
- D) `swapoff -a` disables whatever is active; absent zram is no error.

## linux-BR-02-memory-pressure-defense-q17

```yaml
id: linux-BR-02-memory-pressure-defense-q17
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Hardening that stops the snapshots"
intent: [refresh, polish]
format: review-diff
difficulty: 5
tags: [overcommit, fork, snapshots]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

After an OOM incident, a PR hardens the cache hosts. Which line do you
block, with which comment?

### Diff

```diff
--- a/sysctl.d/60-cache.conf
+++ b/sysctl.d/60-cache.conf
@@ -1,2 +1,4 @@
 # cache hosts: 32 GiB, no swap; store forks hourly to snapshot a 14 GiB heap
 vm.swappiness = 1
+vm.overcommit_memory = 2
+vm.overcommit_ratio = 50
```

### Comments

- A) `overcommit_ratio = 50` is already the default value, so the line is
  noise and should be dropped to keep the file lean
- B) Strict mode makes the OOM killer favor the store as the biggest
  committer, so the next incident takes out the cache
- C) CommitLimit becomes 16 GiB; the hourly fork commits a second 14 GiB
  copy and fails with ENOMEM, ending snapshots
- D) `vm.swappiness = 1` is dead config on swapless hosts and misleads
  readers into thinking swap is part of the design

### Answer

line 6, C

### Why

Mode 2 charges a fork's copy-on-write duplicate in full: 14 + 14 GiB against
a 16 GiB limit. The snapshot, fine for months under heuristic mode, starts
failing with ENOMEM the first hour after rollout — the same shape measured
on a small host, where a 1200 MiB heap forked fine in mode 0 and failed in
mode 2.

### Why not

- A) True, and harmless; not the risk.
- B) Victim selection does not depend on the overcommit mode.
- D) Cosmetic; changes nothing.

### Handle

Strict overcommit and fork snapshots do not mix.

### Probe

Keeping mode 2, what is the smallest change that lets the snapshot fork, and
what failure does it reintroduce?

### Launch

#### Format

debug-snippet

#### Stem

After an OOM incident, a PR hardens the cache hosts. Which review
comment names the real risk?

#### Code

```diff
--- a/sysctl.d/60-cache.conf
+++ b/sysctl.d/60-cache.conf
@@ -1,2 +1,4 @@
 # cache hosts: 32 GiB, no swap; store forks hourly to snapshot a 14 GiB heap
 vm.swappiness = 1
+vm.overcommit_memory = 2
+vm.overcommit_ratio = 50
```

#### Options

- A) `overcommit_ratio = 50` is already the default value, so the line is
  noise and should be dropped to keep the file lean
- B) Strict mode makes the OOM killer favor the store as the biggest
  committer, so the next incident takes out the cache
- C) CommitLimit becomes 16 GiB; the hourly fork commits a second 14 GiB
  copy and fails with ENOMEM, ending snapshots
- D) `vm.swappiness = 1` is dead config on swapless hosts and misleads
  readers into thinking swap is part of the design

#### Answer

C

#### Why not

- A) True, and harmless; not the risk.
- B) Victim selection does not depend on the overcommit mode.
- D) Cosmetic; changes nothing.

## linux-BR-02-memory-pressure-defense-q18

```yaml
id: linux-BR-02-memory-pressure-defense-q18
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "The host that stopped answering"
intent: [learn, polish]
format: case-file
difficulty: 5
tags: [psi, systemd-oomd, incident-response]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
```

### Stem

Work the incident step by step; each step builds on the one before.

### Scenario

A swapless build host goes sluggish during a link step; SSH takes a minute to
answer. You manage one command:

```
$ cat /proc/pressure/memory
some avg10=50.13 avg60=15.29 avg300=3.52 total=11094694
full avg10=49.85 avg60=15.16 avg300=3.48 total=11025105
```

### Step 1

#### Format

read-the-output

#### Stem

What does the pressure file establish?

#### Options

- A) Pressure is fading: `avg300` is low, so the event is ending by itself
- B) For half the last 10 s, all tasks were stalled on memory, and rising
- C) Half the memory is under reclaim, measured over the last ten seconds
- D) Nothing yet: only an OOM report can prove that the host is short

#### Why not

- A) avg10 far above avg60 and avg300 means pressure is *rising*.
- C) PSI measures stall time, not reclaimed memory.
- D) PSI measures the harm directly, before any OOM.

### Step 2

#### Format

mcq

#### Stem

Why has the kernel OOM killer not fired, despite half the time lost?

#### Options

- A) It waits for `full` to hold at 100% for a full minute, by design
- B) It fires only when an allocation fails after reclaim, not on stall
- C) It is switched off on hosts without swap until `panic_on_oom` is set
- D) It already fired once, and it now waits for a cooldown to end first

#### Why not

- A) The kernel killer has no PSI threshold at all.
- C) The kernel killer works with or without swap.
- D) No cooldown mechanism exists.

### Step 3

#### Format

command-recall

#### Stem

Which unit setting opts the build slice into systemd-oomd's pressure-based
kills?

### Answer

1: B
2: B
3: `ManagedOOMMemoryPressure=kill` (accepted: with `ManagedOOMMemoryPressureLimit=` alongside)

### Why

`full avg10` near 50 with lower long-window averages is a stall that is
getting worse, and the kernel killer ignores stalls — it waits for an
allocation to fail. A pressure-driven policy on the build slice kills the
runaway build during the degradation, keeping the kernel killer as the
backstop.

### Handle

Pressure is harm now; the kernel waits for failure.

### Probe

The build slice gets `ManagedOOMMemoryPressure=kill`. What limit and duration
would you start with, and what would make you tighten them?

### Verified-output

```
$ cat /proc/pressure/memory
some avg10=50.13 avg60=15.29 avg300=3.52 total=11094694
full avg10=49.85 avg60=15.16 avg300=3.48 total=11025105
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), one task throttled under `memory.high`, no swap

### Launch

#### Format

debug-snippet

#### Stem

A swapless build host goes sluggish during a link step; SSH takes a
minute to answer. Given this reading, why has the kernel OOM killer not
fired?

#### Code

```
$ cat /proc/pressure/memory
some avg10=50.13 avg60=15.29 avg300=3.52 total=11094694
full avg10=49.85 avg60=15.16 avg300=3.48 total=11025105
```

#### Options

- A) It fires only when an allocation fails after reclaim, not on stall
- B) It waits for `full` to hold at 100% for a full minute, by design
- C) It is switched off on hosts without swap until `panic_on_oom` is set
- D) It already fired once, and it now waits for a cooldown to end first

#### Answer

A

#### Why not

- B) The kernel killer has no PSI threshold at all.
- C) The kernel killer works with or without swap.
- D) No cooldown mechanism exists.

## linux-BR-02-memory-pressure-defense-q19

```yaml
id: linux-BR-02-memory-pressure-defense-q19
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "Why nobody killed it"
intent: [refresh, polish]
format: critique
difficulty: 4
tags: [memory-high, throttling, cgroup-v2]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

In the ETL post-mortem, three engineers explain why the job over
`memory.high` was never killed. Which explanation is wrong?

### Explanations

- A) "`memory.high` is a throttle: over it, the kernel reclaims hard and
  slows the cgroup's allocations, but it never invokes the OOM killer."
- B) "Only `memory.max` — or the host running out — triggers an OOM kill,
  so a job stuck over `high` crawls until something outside stops it."
- C) "`memory.high` escalates to a kill after repeated reclaim failures, but
  only when swap exists; on a swapless host it just keeps throttling."

### Answer

C

### Why

There is no escalation path from `memory.high` to a kill, with or without
swap: `high` throttles, `max` kills. The measured run shows it — `high 598`
with `oom_kill 0` on a swapless guest, and a kill only when the same job ran
under `memory.max`.

### Handle

No escalation exists: high throttles, max kills.

### Probe

If you wanted "throttle first, kill if it persists", which two settings (or
tools) would you combine to build it?

### Launch

#### Format

mcq

#### Stem

In the ETL post-mortem, four engineers explain why the job over
`memory.high` was never killed. Which explanation is wrong?

#### Options

- A) `memory.high` is a throttle: over it, the kernel reclaims hard and slows the cgroup's allocations, but it never invokes the OOM killer.
- B) `memory.high` escalates to a kill after repeated reclaim failures, but only when swap exists; on a swapless host it only throttles.
- C) Only `memory.max`, or the host running out, triggers an OOM kill, so a job stuck over `high` crawls until something outside stops it.
- D) The job's memory.events tells the story in numbers: `high 598` with `oom_kill 0` means 598 rounds of throttling and no kill.

#### Answer

B

#### Why not

- A) Accurate: the cgroup-v2 doc says going over the high limit never
  invokes the OOM killer; the cgroup is throttled and reclaimed.
- C) Accurate: `memory.max` (or global exhaustion) is what reaches the
  OOM killer; nothing inside the cgroup ends a crawl over `high`.
- D) Accurate: `high` counts throttling events and `oom_kill` counts OOM
  kills, and the measured run read 598 and 0.

## linux-BR-02-memory-pressure-defense-q20

```yaml
id: linux-BR-02-memory-pressure-defense-q20
skill: linux
level: BR
lesson: linux-BR-02-memory-pressure-defense
title: "The fork that says no"
intent: [refresh]
format: predict-run
difficulty: 4
trap: true
tags: [overcommit, fork, enomem]
source: https://docs.kernel.org/mm/overcommit-accounting.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same swapless host in `overcommit_memory = 2` (limit about 1955 MiB) and the
same snapshot program. Type exactly the second line `./forker 1200` prints.

### Code

```
$ ./forker 1200
```

### Answer

`fork: Cannot allocate memory`

### Why

The 1200 MiB heap fits under the limit, so `heap ready` prints; the fork
would commit another 1200 MiB and push the total past CommitLimit, so
`fork()` fails with ENOMEM — no OOM kill, just an error the snapshot code
must handle. The same program forks fine in mode 0.

### Handle

In strict mode, fork fails loudly instead of killing later.

### Probe

Is a loud ENOMEM at fork better or worse than the heuristic mode's latent
OOM risk for this store — and who has to handle it?

### Verified-output

```
$ for n in 256 700 900 1200 1600; do echo "-- forker $n"; ./forker $n; echo "rc=$?"; done
-- forker 256
heap ready: 256 MiB
snapshot child forked
rc=0
-- forker 700
heap ready: 700 MiB
snapshot child forked
rc=0
-- forker 900
heap ready: 900 MiB
snapshot child forked
rc=0
-- forker 1200
heap ready: 1200 MiB
fork: Cannot allocate memory
rc=1
-- forker 1600
heap ready: 1600 MiB
fork: Cannot allocate memory
rc=1
# echo 0 > /proc/sys/vm/overcommit_memory
$ ./forker 1200; echo "rc=$?"
heap ready: 1200 MiB
snapshot child forked
rc=0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap, ratio 50

### Launch

#### Format

predict-output

#### Stem

On a swapless host in `overcommit_memory = 2` (limit about 1955 MiB),
this snapshot program runs with a 1200 MiB heap. What does it print?

#### Code

```c
/* forker.c, run as: ./forker 1200 */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include <sys/wait.h>
int main(int argc, char **argv) {
    long mib = atol(argv[1]);
    char *p = malloc((size_t)mib << 20);
    if (!p) { perror("malloc"); return 1; }
    memset(p, 1, (size_t)mib << 20);
    printf("heap ready: %ld MiB\n", mib); fflush(stdout);
    pid_t pid = fork();
    if (pid < 0) { perror("fork"); return 1; }
    if (pid == 0) _exit(0);
    waitpid(pid, NULL, 0);
    printf("snapshot child forked\n");
    return 0;
}
```

#### Options

- A) `heap ready: 1200 MiB`, then `snapshot child forked` as usual
- B) `malloc: Cannot allocate memory`, and no other line at all
- C) `heap ready: 1200 MiB`, then the shell reports `Killed`
- D) `heap ready: 1200 MiB`, then `fork: Cannot allocate memory`

#### Answer

D

#### Why not

- A) Copy-on-write means little is copied, but strict mode charges the
  child's copy in full; this output is what mode 0 prints (verified).
- B) 1200 MiB fits under the limit on its own, so `malloc` succeeds and
  `heap ready` prints (verified).
- C) Mode 2 refuses the commit up front instead of killing later: the
  fork fails with ENOMEM and no OOM kill happens.
