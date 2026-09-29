---
lesson: linux-L3-01-cgroups-resource-limits
title: cgroups v2 & resource limits
skill: linux
track: cpu-process
level: L3
status: verified
version-pin: "Linux kernel 6.x"
question-count: 23
schema: 2
updated: 2026-09-26
---

## linux-L3-01-cgroups-resource-limits-q01

```yaml
id: linux-L3-01-cgroups-resource-limits-q01
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: mcq
difficulty: 3
tags: [cgroup-v2, unified-hierarchy]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: One tree to rule them
intent: [learn, refresh]
```

### Stem

What is the structural change cgroup v2's "unified hierarchy" made
relative to v1?

### Options

- A) Each controller got its own mount point under `/sys/fs/cgroup`, so
  limits can be layered per resource
- B) All controllers operate on a single cgroup tree, so a process sits
  in exactly one cgroup for every resource
- C) The hierarchy moved from the filesystem into a binary netlink API
  managed exclusively through systemd
- D) Control moved from directories to per-process files under
  `/proc/<pid>/`, eliminating the shared tree

### Answer

B

### Why

In v1 every controller (cpu, memory, blkio, …) could be mounted as its
own hierarchy, so one process could occupy inconsistent positions across
resources — a coordination headache the cgroup-v2 docs call out
directly. v2 mounts one tree (normally at `/sys/fs/cgroup`) and all
controllers bind to it, making a cgroup a single resource-domain for
CPU, memory, IO and PIDs together.

### Why not

- A) Per-controller mounts are exactly the v1 design being replaced.
- C) v2 is still a filesystem (`cgroup2` fstype); systemd is its main
  *consumer*, not its interface.
- D) `/proc/<pid>/cgroup` only *reports* membership; control files live
  in the cgroupfs tree.

### Handle

v2: one tree, one cgroup per process, every controller.

## linux-L3-01-cgroups-resource-limits-q02

```yaml
id: linux-L3-01-cgroups-resource-limits-q02
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: cloze-config
difficulty: 3
tags: [cpu-max, cpu-quota, throttling]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Half a CPU, in microseconds
intent: [learn, refresh]
```

### Stem

Fill the blank so the cgroup is hard-capped at half of one CPU
(period is in microseconds).

### Config

```console
$ echo "____ 100000" > /sys/fs/cgroup/app.slice/cpu.max
```

### Answer

`50000`

### Why

`cpu.max` takes `$MAX $PERIOD`: the group may consume at most $MAX
microseconds of CPU time per $PERIOD-microsecond window. 50000/100000
means 50 ms of runtime per 100 ms window — 0.5 CPU-equivalents — with
the excess forcibly throttled even if every other CPU is idle.

### Handle

cpu.max is quota then period: 50000 100000 is half a CPU.

## linux-L3-01-cgroups-resource-limits-q03

```yaml
id: linux-L3-01-cgroups-resource-limits-q03
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: mcq
difficulty: 3
tags: [cpu-max, cpu-weight, limits-vs-shares]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: The cap does not stretch
intent: [refresh, polish]
trap: true
variant-of: linux-L3-01-cgroups-resource-limits-q19
```

### Stem

A cgroup has `cpu.max = "100000 100000"` (1 CPU) on an otherwise idle
16-CPU host. Its multi-threaded workload wants 4 CPUs. How much does it
get?

### Options

- A) About 4 CPUs, because the quota stretches while no other group
  competes for the machine
- B) About 16 CPUs, because `cpu.max` only takes effect once the host
  itself is saturated
- C) Between 1 and 4 CPUs, depending on the group's `cpu.weight`
  relative to its siblings
- D) 1 CPU in total, because the quota is a hard ceiling that idle
  capacity does not loosen

### Answer

D

### Why

`cpu.max` is a bandwidth *limit*: aggregate runtime across all the
group's threads is capped at MAX per PERIOD, and beyond it they are
throttled regardless of idle CPUs. That is the defining contrast with
`cpu.weight`, which is *proportional* and only bites under contention.
Limits buy predictability (and multi-tenant fairness) at the price of
wasting idle capacity.

### Why not

- A) "Stretching when idle" describes weight-based sharing; quotas never
  stretch.
- B) Quota enforcement is per-period accounting inside the group; host
  saturation is irrelevant to it.
- C) `cpu.weight` divides *contended* CPU among siblings; it cannot
  raise a group's own hard cap.

### Handle

Quota is a ceiling; idle CPUs do not lift it.

## linux-L3-01-cgroups-resource-limits-q04

```yaml
id: linux-L3-01-cgroups-resource-limits-q04
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: mcq
difficulty: 3
tags: [cpu-weight, proportional-share]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Two to one, when it matters
intent: [learn, refresh]
variant-of: linux-L3-01-cgroups-resource-limits-q18
```

### Stem

Two sibling cgroups both run CPU-hungry batch jobs. A has
`cpu.weight = 200`, B has the default. When the host's CPUs are fully
contended, how is CPU time divided between them?

### Options

- A) A gets roughly two thirds and B one third, since the default weight
  is 100 and shares are proportional
- B) A gets exactly twice the CPU *count*: its tasks may run on twice as
  many cores as B's at any instant
- C) A finishes first because weight sets strict priority: B runs only
  when A has nothing runnable left
- D) They split evenly, because weights apply only between processes in
  the same cgroup, not siblings

### Answer

A

### Why

`cpu.weight` ranges 1–10000 with a default of 100, and active sibling
groups receive CPU in proportion to their weights: 200 vs 100 → 2:1,
i.e. ~66%/33% of contended CPU time. When B goes idle, A may use
everything — proportionality only bites under competition, which is why
weights (unlike quotas) never waste idle capacity.

### Why not

- B) Weight divides CPU *time* across the whole machine; it does not
  partition cores — that is cpuset's job.
- C) Strict priority would starve B; weight-based scheduling is
  work-conserving fair sharing, not preemptive priority classes.
- D) Weights are defined precisely for sibling-versus-sibling
  distribution at each level of the tree.

### Handle

Weights split contended time proportionally; default is 100.

## linux-L3-01-cgroups-resource-limits-q05

```yaml
id: linux-L3-01-cgroups-resource-limits-q05
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: predict-run
difficulty: 3
tags: [cpu-max, defaults, cgroup-files]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Unlimited, spelled out
intent: [learn, refresh]
```

### Stem

A fresh cgroup is created and nothing has been written to its CPU
files. What does the read print? Type it.

### Code

```console
$ mkdir /sys/fs/cgroup/newgroup
$ cat /sys/fs/cgroup/newgroup/cpu.max
```

### Answer

`max 100000`

### Why

The default `cpu.max` is quota `max` (no limit) over a 100000 µs
(100 ms) period — a new group is unconstrained until someone writes a
number. Seeing the literal string `max` in these files is cgroup v2's
convention for "unlimited", the same one `memory.max` and `pids.max`
use.

### Verified-output
```console
$ mkdir /sys/fs/cgroup/newgroup
$ cat /sys/fs/cgroup/newgroup/cpu.max
max 100000
```

docker run --privileged --init ubuntu:24.04 (cgroup v2, cpu controller enabled in the parent), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

max means unlimited; the period defaults to 100 ms.

### Launch

#### Format

predict-output

#### Stem

A fresh cgroup is created and nothing has been written to its CPU
files. What does the read print?

#### Code

```console
$ mkdir /sys/fs/cgroup/newgroup
$ cat /sys/fs/cgroup/newgroup/cpu.max
```

#### Options

- A) `-1 100000`
- B) `100000 100000`
- C) `max 100000`
- D) `100000 max`

#### Answer

C

#### Why not

- A) -1 is how cgroup v1's `cpu.cfs_quota_us` spelled "no limit"; v2
  writes the literal `max`.
- B) 100000 µs of runtime per 100000 µs period would already cap the
  group at one CPU; a new group starts unlimited.
- D) The file is `$MAX $PERIOD`, quota first; the period is always a
  number, and only the quota can read `max`.

## linux-L3-01-cgroups-resource-limits-q06

```yaml
id: linux-L3-01-cgroups-resource-limits-q06
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: cloze-config
difficulty: 3
tags: [subtree-control, controllers, cgroup-v2]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Controllers flow downhill
intent: [refresh, polish]
```

### Stem

`/sys/fs/cgroup/batch/` exists, but its children have no `cpu.max` or
`cpu.weight` files yet. Fill the blank to make the cpu controller
available inside the children.

### Config

```console
$ echo "____" > /sys/fs/cgroup/batch/cgroup.subtree_control
```

### Answer

`+cpu`

### Why

Controllers are enabled top-down: writing `+cpu` (or `-cpu` to revoke)
into a cgroup's `cgroup.subtree_control` creates the cpu controller's
interface files in each child. A controller can only be enabled in
children if the parent has it in its own `cgroup.controllers` list —
availability flows down the tree one level at a time.

### Handle

subtree_control hands a controller down one level.

## linux-L3-01-cgroups-resource-limits-q07

```yaml
id: linux-L3-01-cgroups-resource-limits-q07
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: mcq
difficulty: 4
tags: [ulimit, rlimit, cgroup-limits]
source: https://man7.org/linux/man-pages/man2/getrlimit.2.html
last-verified: 2026-09-26
status: verified
title: Fifty polite workers
intent: [refresh, polish]
```

### Stem

A service keeps exhausting host memory by spawning workers, each staying
politely under its `ulimit -v` cap. Why does the cgroup `memory.max`
approach succeed where the ulimit did not?

### Options

- A) ulimits are enforced only when a process calls `setrlimit` itself,
  and most runtimes skip that call
- B) ulimits reset to unlimited whenever a process forks, so the workers
  never inherited the parent's cap
- C) An rlimit binds each process separately, while `memory.max`
  accounts all members against one budget
- D) `ulimit -v` caps address space only, which the kernel cannot map to
  physical pages at fault time

### Answer

C

### Why

`RLIMIT_*` limits are per-process attributes: fifty workers, each under
a 1 GB rlimit, may still sum to 50 GB. A cgroup is a resource *domain* —
`memory.max` (like `pids.max` and `cpu.max`) constrains the aggregate of
every member process, which is the semantic you almost always wanted for
a service. This is the core reason service managers moved resource
control onto cgroups.

### Why not

- A) rlimits are inherited across fork/exec and enforced by the kernel
  unconditionally; no opt-in call is needed.
- B) fork preserves rlimits; inheritance is exactly why per-process
  caps *seem* sufficient until process counts grow.
- D) True that `RLIMIT_AS` caps address space rather than resident
  memory — but that nuance is secondary; even a perfect per-process
  RSS cap would still miss the aggregate.

### Handle

rlimits are per process; cgroup limits cover the whole group.

## linux-L3-01-cgroups-resource-limits-q08

```yaml
id: linux-L3-01-cgroups-resource-limits-q08
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: command-recall
difficulty: 3
tags: [proc, cgroup-membership]
source: https://man7.org/linux/man-pages/man7/cgroups.7.html
last-verified: 2026-09-26
status: verified
title: Whose limits apply
intent: [learn, refresh]
```

### Stem

Which command shows which cgroup process 3127 currently belongs to?

### Answer

`cat /proc/3127/cgroup` (on a pure v2 system it prints one line like
`0::/system.slice/nginx.service`; `systemd-cgls` shows the whole tree)

### Why

Per-process membership is published in `/proc/<pid>/cgroup`; the v2
entry is the one starting `0::`. Reading it is the first step of any
"why is this process throttled/OOM-killed" investigation, since it tells
you *whose* `cpu.max`/`memory.max` files to inspect.

### Handle

/proc/PID/cgroup tells you which limit files to read.

## linux-L3-01-cgroups-resource-limits-q09

```yaml
id: linux-L3-01-cgroups-resource-limits-q09
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: what-breaks
difficulty: 4
tags: [cpu-throttling, cpu-max, latency]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Stalls on a 100 ms beat
intent: [refresh, polish]
trap: true
```

### Stem

A latency-sensitive API is placed in a cgroup with
`cpu.max = "200000 100000"` (2 CPUs) "to be safe". Under load spikes it
shows periodic latency stalls at a ~100 ms cadence, though the host has
idle CPUs. What is happening?

### Scenario

Eight worker threads occasionally all run hot at once; per-request work
is a few milliseconds.

### Options

- A) The group burns its 200 ms quota early in each 100 ms period, and
  all its threads wait for the next period
- B) The kernel migrates the workers between CPUs every period, and the
  stalls are cache refills after each move
- C) The `cpu.weight` default of 100 is too low for eight threads, so
  siblings preempt the API at period edges
- D) The 100 ms period forces a 100 ms scheduling tick on the group, so
  requests queue a full tick before dispatch

### Answer

A

### Why

Quota is aggregate: 8 hot threads spend 200 ms of runtime in ~25 ms of
wall time, then the whole group sits throttled for the remaining ~75 ms
of the period — appearing as recurring stalls at the period cadence
while the machine idles. Mitigations: raise the quota, lower the period
(finer slicing), rely on `cpu.weight` instead of a hard cap, or cap
concurrency below the quota. `cpu.stat`'s `nr_throttled`/
`throttled_usec` confirms the diagnosis.

### Why not

- B) Load balancing does not operate on quota periods, and migration
  costs are microseconds, not ~75 ms gaps.
- C) Weight matters under sibling contention; the scenario has idle
  CPUs, and weight never causes hard stalls at a fixed cadence.
- D) The period is a quota accounting window, not a dispatch tick;
  unthrottled tasks schedule at normal granularity.

### Handle

Many threads spend the quota early, then all wait.

## linux-L3-01-cgroups-resource-limits-q10

```yaml
id: linux-L3-01-cgroups-resource-limits-q10
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: mcq
difficulty: 3
tags: [systemd, slices, scopes]
source: https://man7.org/linux/man-pages/man5/systemd.scope.5.html
last-verified: 2026-09-26
status: verified
title: Adopted into a scope
intent: [learn, polish]
```

### Stem

In systemd's cgroup layout, what distinguishes a *scope* unit (`.scope`)
from a *service* unit (`.service`)?

### Options

- A) A scope groups processes systemd did not start itself, placed in it
  later, like user sessions
- B) A scope is a scheduling class with real-time guarantees, while
  services always run in the fair class
- C) A scope may contain other units as members, while services are
  always the leaves of the unit tree
- D) A scope exists only in the user manager (`systemd --user`), never in
  the system manager's hierarchy

### Answer

A

### Why

Services are processes systemd forks and supervises from unit files;
scopes wrap *externally created* processes that get registered with
systemd and moved into a cgroup (pam_systemd(8) creates one per login
session, e.g. an SSH `session-*.scope` under `user.slice`;
`systemd-run --scope` wraps ad-hoc commands). Both
sit inside slices — the hierarchy units (`-.slice`, `system.slice`,
`user.slice`) that exist to group services/scopes and carry resource
settings down the tree.

### Why not

- B) Resource and scheduling settings apply to both alike; no unit type
  implies an RT class.
- C) Grouping other units is what *slices* do; scopes contain
  processes, not units.
- D) `session-N.scope` units live in the *system* manager — the
  counterexample every multi-user box shows.

### Handle

Services are forked by systemd; scopes wrap processes started elsewhere.

## linux-L3-01-cgroups-resource-limits-q11

```yaml
id: linux-L3-01-cgroups-resource-limits-q11
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: fill-blank
difficulty: 3
tags: [cgroup-procs, process-migration]
source: https://man7.org/linux/man-pages/man7/cgroups.7.html
last-verified: 2026-09-26
status: verified
title: Moving house
intent: [learn]
variant-of: linux-L3-01-cgroups-resource-limits-q16
```

### Stem

Fill the blank to move the current shell into the `test` cgroup (so
everything started from it inherits the group's limits).

### Code

```console
$ echo $$ > /sys/fs/cgroup/test/____
```

### Answer

`cgroup.procs`

### Why

Writing a PID to a cgroup's `cgroup.procs` migrates that process (all
its threads together) into the group; reading the file lists member
PIDs. Children then start in their parent's cgroup, so migrating the
shell is the standard trick for testing limits interactively.

### Handle

Write a PID to cgroup.procs to move the whole process.

## linux-L3-01-cgroups-resource-limits-q12

```yaml
id: linux-L3-01-cgroups-resource-limits-q12
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: debug-snippet
difficulty: 4
tags: [no-internal-process, subtree-control, cgroup-v2]
source: https://github.com/torvalds/linux/blob/v6.8/kernel/cgroup/cgroup.c
last-verified: 2026-09-26
status: verified
title: Busy with residents
intent: [refresh, polish]
trap: true
```

### Stem

An admin builds a sub-hierarchy under a cgroup that already runs
processes, and the memory controller refuses. What rule fired?

### Code

```console
$ cat /sys/fs/cgroup/svc/cgroup.procs
20
21
$ echo "+memory" > /sys/fs/cgroup/svc/cgroup.subtree_control
bash: line 12: echo: write error: Device or resource busy
```

### Options

- A) The memory controller is already on one level up, and v2 forbids
  enabling it at two depths at once
- B) `cgroup.subtree_control` is writable only during boot, before any
  process has entered the hierarchy
- C) The no-internal-process rule: a cgroup with member processes may
  not hand domain controllers down
- D) PIDs 20 and 21 hold open file descriptors in the directory, so
  the kernel refuses the change

### Answer

C

### Why

cgroup-v2: "Non-root cgroups can distribute domain resources to their
children only when they don't have any processes of their own." Violating
it is `EBUSY` (`cgroup_vet_subtree_control_enable()` in cgroup.c). The fix is structural: create a leaf (`svc/leaf`), move
the PIDs there via `cgroup.procs`, then enable `+memory` in `svc`. The
trap: the same write with `+cpu` succeeds, because cpu, cpuset,
perf_event and pids are threaded controllers, exempt from this rule.

### Why not

- A) Controllers are enabled level-by-level along the whole path;
  depth stacking is the normal case, not an error.
- B) The file is writable any time the rule's precondition is met —
  systems reshape their trees constantly at runtime.
- D) Open fds never block `subtree_control`; the EBUSY is the rule's
  documented signature, not a locking artifact.

### Verified-output
```console
$ echo "+cpu" > /sys/fs/cgroup/svc/cgroup.subtree_control
(accepted)
--- fix
$ echo "+memory" > /sys/fs/cgroup/svc2/cgroup.subtree_control
(accepted)
```

Same run as the `### Code` block, continued: `+cpu` on the populated
`svc` succeeded (and turned `svc` into `domain threaded`); `svc2` had its
only process moved into `svc2/leaf` first. `(accepted)` is the probe's
own echo after a zero exit status.

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Domain controllers need empty parents; threaded ones don't.

## linux-L3-01-cgroups-resource-limits-q13

```yaml
id: linux-L3-01-cgroups-resource-limits-q13
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: predict-run
difficulty: 3
tags: [cpu-max, cgroup-files]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Half the sentence
intent: [refresh, polish]
```

### Stem

Only one number is written to `cpu.max`. What does the read print? Type
it.

### Code

```console
$ echo 50000 > /sys/fs/cgroup/newgroup/cpu.max
$ cat /sys/fs/cgroup/newgroup/cpu.max
```

### Answer

`50000 100000`

### Why

cgroup-v2: "If only one number is written, $MAX is updated." The period
keeps its existing value, 100000 µs, so the group is now capped at half
a CPU — the one-number form is a quota change, not a reset.

### Verified-output
```console
$ echo 50000 > /sys/fs/cgroup/newgroup/cpu.max
$ cat /sys/fs/cgroup/newgroup/cpu.max
50000 100000
```

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

One number updates the quota; the period stays.

### Launch

#### Format

predict-output

#### Stem

The group's `cpu.max` reads `max 100000`, and only one number is
written to it. What does the read print?

#### Code

```console
$ echo 50000 > /sys/fs/cgroup/newgroup/cpu.max
$ cat /sys/fs/cgroup/newgroup/cpu.max
```

#### Options

- A) `50000 50000`
- B) `50000 100000`
- C) `max 50000`
- D) `max 100000`

#### Answer

B

#### Why not

- A) One number updates only $MAX; it is not copied into the period.
- C) The single number is the quota, not the period: "If only one
  number is written, $MAX is updated."
- D) The write succeeds and takes effect at once; the quota changes
  from `max` to 50000.

## linux-L3-01-cgroups-resource-limits-q14

```yaml
id: linux-L3-01-cgroups-resource-limits-q14
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: tap-line
difficulty: 3
tags: [cpu-max, cpu-quota, shell-scripting]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Half a CPU, times four
intent: [refresh, polish]
trap: true
```

### Stem

The nightly report was supposed to be held to half a CPU, yet it still
starves the API. Tap the line that set the wrong limit.

### Code

```bash
#!/bin/bash
cg=/sys/fs/cgroup/nightly
mkdir -p "$cg"
echo "+cpu" > /sys/fs/cgroup/cgroup.subtree_control
echo "100000 50000" > "$cg/cpu.max"      # half a CPU
echo $$ > "$cg/cgroup.procs"
exec ./nightly-report
```

### Bug

The fields are reversed: quota 100000 per 50000 µs period is 2 CPUs, not
0.5.

### Answer

5

### Why

`cpu.max` is `$MAX $PERIOD`. `100000 50000` allows 100 ms of runtime
every 50 ms — two full CPUs, four times the intended cap. The kernel
accepts it silently because it is a valid limit. `50000 100000` is half
a CPU.

### Why not

- Line 4: enabling `+cpu` at the root is what makes `cpu.max` exist in
  `nightly`; it is required.
- Line 6: moving the shell before `exec` is the standard way to put the
  job in the group.
- Line 3: `mkdir -p` is idempotent; re-running the script is safe.

### Verified-output
```console
$ cat /sys/fs/cgroup/nightly/cpu.max
100000 50000
usage_usec delta over 5 s: 10064906
$ cat /sys/fs/cgroup/nightly/cpu.max
50000 100000
usage_usec delta over 5 s: 2539388
```

Four `sha1sum /dev/zero` workers in `nightly`, measured from `cpu.stat`:
~2 CPUs with the reversed line, 0.5 CPU with the fields in order.

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Quota first, period second; reversed, the cap quadruples.

### Launch

#### Format

debug-snippet

#### Stem

The nightly report was supposed to be held to half a CPU, yet it still
starves the API. What is the bug?

#### Code

```bash
#!/bin/bash
cg=/sys/fs/cgroup/nightly
mkdir -p "$cg"
echo "+cpu" > /sys/fs/cgroup/cgroup.subtree_control
echo "100000 50000" > "$cg/cpu.max"      # half a CPU
echo $$ > "$cg/cgroup.procs"
exec ./nightly-report
```

#### Options

- A) Line 4: the root refuses `+cpu` while it holds processes, so no cap is ever set
- B) Line 6: the shell joins after the limit is written, so the cap binds only later children
- C) Line 7: `exec` starts a new process for the report, which begins outside the group
- D) Line 5: `100000 50000` grants 100 ms of runtime per 50 ms period, which is two CPUs

#### Answer

D

#### Why not

- A) The root cgroup is exempt from the no-internal-process rule (and
  cpu is a threaded controller besides); the write succeeds and creates
  `cpu.max` in `nightly`.
- B) Limits apply to whoever is in the group, whenever they joined; with
  line 5 fixed, the same order measured 0.5 CPU.
- C) exec runs the new program in the same process ("there is no new
  process", execve(2)), so it keeps the shell's cgroup.

## linux-L3-01-cgroups-resource-limits-q15

```yaml
id: linux-L3-01-cgroups-resource-limits-q15
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: trace-state
difficulty: 3
tags: [cgroup-procs, process-migration, inheritance]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: The kids stay behind
intent: [learn, polish]
trap: true
```

### Stem

Trace the cgroup of each process. After line 3, which cgroup is the
first `sleep` in?

### Code

```bash
echo $$ > /sys/fs/cgroup/a/cgroup.procs
sleep 600 &
echo $$ > /sys/fs/cgroup/b/cgroup.procs
sleep 600 &
```

### Frames

| After line | Shell | First `sleep` | Second `sleep` |
| --- | --- | --- | --- |
| 1 | `0::/a` | — | — |
| 2 | `0::/a` | `0::/a` | — |
| 3 | `0::/b` | ? | — |
| 4 | `0::/b` | (not shown) | `0::/b` |

### Answer

`0::/a`

### Why

A child starts in its parent's cgroup, but after that membership is per
process. Writing the shell's PID to `b/cgroup.procs` moves the shell (all
its threads) and nothing else — the cgroup-v2 docs note migration does
not affect existing descendant processes. Only children forked
afterwards start in `b`.

### Verified-output
```console
after line 2: shell=0::/a sleep=0::/a
after line 3: shell=0::/b sleep=0::/a
after line 4: new sleep=0::/b
```

Probe: the code above run in `bash -c`, printing `/proc/<pid>/cgroup` for
the shell and each `sleep` after lines 2–4.

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Moving a parent leaves its existing children where they were.

### Launch

#### Format

predict-output

#### Stem

A bash shell runs these lines, with cgroups `a` and `b` already
created. What does the last line print?

#### Code

```bash
echo $$ > /sys/fs/cgroup/a/cgroup.procs
sleep 600 &
echo $$ > /sys/fs/cgroup/b/cgroup.procs
echo "shell=$(cat /proc/$$/cgroup) sleep=$(cat /proc/$!/cgroup)"
```

#### Options

- A) `shell=0::/b sleep=0::/b`
- B) `shell=0::/a sleep=0::/a`
- C) `shell=0::/b sleep=0::/a`
- D) `shell=0::/b sleep=0::/`

#### Answer

C

#### Why not

- A) A child starts in its parent's cgroup, but migrating the parent
  later "doesn't affect already existing descendant processes".
- B) The shell's own move succeeds; a child left behind in `a` does not
  block migrating the parent.
- D) After fork, membership no longer depends on the parent; the sleep
  stays in `a` and never drops to the root.

#### Why

A child starts in its parent's cgroup, but after that membership is per
process. Writing the shell's PID to `b/cgroup.procs` moves the shell
(all its threads) and nothing else, so the `sleep` forked earlier stays
in `a`. The same probe run in `bash -c` printed
`shell=0::/b sleep=0::/a` (docker run --privileged --init
ubuntu:24.04, kernel 6.8.0-142-generic).

## linux-L3-01-cgroups-resource-limits-q16

```yaml
id: linux-L3-01-cgroups-resource-limits-q16
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: min-edit
difficulty: 3
tags: [cgroup-procs, cgroup-threads, process-migration]
source: https://github.com/torvalds/linux/blob/v6.8/kernel/cgroup/cgroup.c
last-verified: 2026-09-26
status: verified
title: Wrong door, same house
intent: [refresh, polish]
```

### Stem

You want process 55, with all its threads, in the `batch` cgroup. This
fails. Minimal edit?

### Code

```console
$ echo 55 > /sys/fs/cgroup/batch/cgroup.threads
bash: line 28: echo: write error: Operation not supported
```

### Expected

The write succeeds and `cat /proc/55/cgroup` prints `0::/batch`.

### Answer

Write to `cgroup.procs` instead: `echo 55 > /sys/fs/cgroup/batch/cgroup.procs`

### Why

`cgroup.procs` migrates a whole process — every thread. `cgroup.threads`
moves individual threads, and only within one resource domain (threaded
subtrees); `batch` is an ordinary domain cgroup and 55 lives in another
domain, so the kernel refuses with `EOPNOTSUPP`
(`cgroup_attach_permissions()` in cgroup.c).

### Verified-output
```console
$ echo 55 > /sys/fs/cgroup/batch/cgroup.procs
ok
$ cat /proc/55/cgroup
0::/batch
```

`ok` is the probe's echo after a zero exit status.

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

cgroup.procs moves processes; cgroup.threads is for threaded subtrees.

### Launch

#### Format

debug-snippet

#### Stem

You want process 55, with all its threads, in the `batch` cgroup, an
ordinary domain cgroup. This write fails; which fix works?

#### Code

```console
$ echo 55 > /sys/fs/cgroup/batch/cgroup.threads
bash: line 28: echo: write error: Operation not supported
```

#### Options

- A) Write each of 55's thread IDs to `cgroup.threads`, one write per TID
- B) Write 55 to `batch/cgroup.procs`, which migrates all its threads at once
- C) Enable `+cpu` in the parent's `cgroup.subtree_control`, then retry the write
- D) Mark `batch` threaded (`echo threaded > cgroup.type`), then retry the write

#### Answer

B

#### Why not

- A) Each per-thread write fails the same way: the threads live in
  another domain; a run got `Operation not supported` for every TID.
- C) The refusal is about domains, not controllers; with cpu enabled in
  the parent, the same write still failed with `Operation not
  supported`.
- D) Threads move only within one threaded subtree, and 55's domain is
  elsewhere; in the run both the type change and the retried write were
  refused.

## linux-L3-01-cgroups-resource-limits-q17

```yaml
id: linux-L3-01-cgroups-resource-limits-q17
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: predict-run
difficulty: 4
tags: [pids-max, pids-controller, fork]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: The shell takes a seat
intent: [refresh, polish]
trap: true
```

### Stem

A shell joins a cgroup with `pids.max` 5, then tries to start ten
`sleep`s. How many `sleep` processes end up running? Type the number.

### Code

```console
# echo 5 > /sys/fs/cgroup/p6/pids.max
# bash -c 'echo $$ > /sys/fs/cgroup/p6/cgroup.procs
    for i in 1 2 3 4 5 6 7 8 9 10; do sleep 600 & done; wait' &
```

### Answer

`4`

### Why

The pids controller counts every task in the group, and the shell doing
the forking is one of them. With a limit of 5, the shell plus four
`sleep`s fill it; the other forks fail with `EAGAIN` (bash retries, then
gives up). Size `pids.max` for the supervisor too, and remember threads
count.

### Verified-output
```console
$ cat /sys/fs/cgroup/p6/cgroup.procs
58
60
61
62
63
$ cat /sys/fs/cgroup/p6/pids.current
5
--- stderr of the loop (first 3 lines):
bash: fork: retry: Resource temporarily unavailable
bash: fork: retry: Resource temporarily unavailable
bash: fork: retry: Resource temporarily unavailable
```

PID 58 is the shell; 60–63 are the four `sleep`s.

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

pids.max counts the forking shell too.

### Launch

#### Format

predict-output

#### Stem

A shell joins a cgroup with `pids.max` 5, then tries to start ten
`sleep`s. How many `sleep` processes end up running?

#### Code

```console
# echo 5 > /sys/fs/cgroup/p6/pids.max
# bash -c 'echo $$ > /sys/fs/cgroup/p6/cgroup.procs
    for i in 1 2 3 4 5 6 7 8 9 10; do sleep 600 & done; wait' &
```

#### Options

- A) `4`
- B) `5`
- C) `10`
- D) `0`

#### Answer

A

#### Why not

- B) The forking shell is itself a task in the group and holds one of
  the five slots.
- C) Children start in their parent's cgroup, so every `sleep` counts
  against `pids.max` as it is forked.
- D) The limit refuses individual forks once the count reaches 5; the
  first four succeed (`pids.current` read 5 in the run).

## linux-L3-01-cgroups-resource-limits-q18

```yaml
id: linux-L3-01-cgroups-resource-limits-q18
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: read-the-output
difficulty: 3
tags: [cpu-weight, proportional-share, cpu-stat]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Six point six to three point three
intent: [learn, refresh]
```

### Stem

Two sibling groups each run one busy loop, both confined to CPU 0. Over
10 seconds they used this much CPU. What explains the split?

### Output

```console
$ cat wa/cpu.weight wa/cpuset.cpus
200
0
$ cat wb/cpu.weight wb/cpuset.cpus
100
0
wa usage_usec delta over 10 s: 6677275
wb usage_usec delta over 10 s: 3338298
```

### Options

- A) wa's loop ran on twice as many cores, since weight 200 doubles the
  CPUs the group may use
- B) Both loops shared one contended CPU in proportion to weight, 200 to
  100, so about 2:1
- C) wb hit a hidden quota: weight 100 implies a one-third-CPU ceiling
  in `cpu.max` terms
- D) wa ran first by strict priority, and wb got CPU 0 only while the wa
  loop was sleeping

### Answer

B

### Why

Both groups are confined to CPU 0, so they contend, and `cpu.weight`
divides contended time in proportion to weight: 6.68 s vs 3.34 s is
exactly 2:1. Weight sets shares only under contention — alone, either
loop would take the whole CPU.

### Why not

- A) Weight never changes where a group may run; cpuset does, and both
  are pinned to CPU 0.
- C) Weight does not translate into any quota; `cpu.max` stayed `max`.
- D) A busy loop never sleeps; strict priority would have starved wb
  entirely, not given it a third.

### Verified-output
Output above is verbatim. Each group ran
`bash -c 'echo $$ > .../cgroup.procs; exec sha1sum /dev/zero'`; the
deltas are `usage_usec` from each group's `cpu.stat`, read 10 s apart.

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Contended time splits by weight ratio, here 2:1.

### Launch

#### Format

debug-snippet

#### Stem

Two sibling groups each run one busy loop, both confined to CPU 0. Over
10 seconds they used this much CPU. What explains the split?

#### Code

```console
$ cat wa/cpu.weight wa/cpuset.cpus
200
0
$ cat wb/cpu.weight wb/cpuset.cpus
100
0
wa usage_usec delta over 10 s: 6677275
wb usage_usec delta over 10 s: 3338298
```

#### Options

- A) wa's loop ran on twice as many cores, since weight 200 doubles the
  CPUs the group may use
- B) Both loops shared one contended CPU in proportion to weight, 200 to
  100, so about 2:1
- C) wb hit a hidden quota: weight 100 implies a one-third-CPU ceiling
  in `cpu.max` terms
- D) wa ran first by strict priority, and wb got CPU 0 only while the wa
  loop was sleeping

#### Answer

B

#### Why not

- A) Weight never changes where a group may run; cpuset does, and both
  are pinned to CPU 0.
- C) Weight does not translate into any quota; `cpu.max` stayed `max`.
- D) A busy loop never sleeps; strict priority would have starved wb
  entirely, not given it a third.

## linux-L3-01-cgroups-resource-limits-q19

```yaml
id: linux-L3-01-cgroups-resource-limits-q19
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: read-the-output
difficulty: 4
tags: [cpu-max, cpu-stat, throttling]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: Throttled fifty times out of fifty
intent: [refresh, polish]
```

### Stem

Four busy workers run in cgroup `cap` (`cpu.max` `100000 100000`) on a
4-CPU host. These two reads of `cpu.stat` are 5 s apart. What happened?

### Output

```console
$ cat /sys/fs/cgroup/cap/cpu.stat   # t=0
usage_usec 1063699
user_usec 943446
system_usec 120252
core_sched.force_idle_usec 0
nr_periods 10
nr_throttled 9
throttled_usec 2690735
nr_bursts 0
burst_usec 0
$ cat /sys/fs/cgroup/cap/cpu.stat   # t=5s
usage_usec 6064036
user_usec 5436216
system_usec 627819
core_sched.force_idle_usec 0
nr_periods 60
nr_throttled 59
throttled_usec 17672651
nr_bursts 0
burst_usec 0
```

### Options

- A) About 4 CPUs of time: with spare cores on the host the quota
  stretched to fit all four workers
- B) About 1 CPU of time, but only because the workers spent most of
  each period blocked on disk I/O
- C) About 4 CPUs of time: `nr_throttled` counts periods that could have
  throttled, not ones that did
- D) About 1 CPU of time (5.0 s used in 5 s), throttled in all 50 of the
  periods between the reads

### Answer

D

### Why

`usage_usec` grew by 5,000,337 µs in 5 s — one CPU's worth, exactly the
quota — and `nr_throttled` rose in lockstep with `nr_periods` (50 of 50).
The four runnable workers exhausted the 100 ms quota early in every
period and waited out the rest; `throttled_usec` grew by ~15 s, the
workers' combined time spent throttled (20 s wanted, 5 s granted).

### Why not

- A) A quota never stretches; that is what `cpu.weight` would do.
- B) Busy loops do not block; the time lost is throttling, and
  `throttled_usec` records it directly.
- C) `nr_throttled` counts periods in which the group was actually
  throttled.

### Verified-output
Output above is verbatim, with four `sha1sum /dev/zero` workers in `cap`.
6.8 lists `core_sched.force_idle_usec` where 7.0 kernels list
`nice_usec`; neither field bears on the answer.

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

usage_usec shows the cap; nr_throttled shows it biting.

### Launch

#### Format

debug-snippet

#### Stem

Four busy workers run in cgroup `cap` (`cpu.max` `100000 100000`) on a
4-CPU host. These two reads of `cpu.stat` are 5 s apart. What happened?

#### Code

```console
$ cat /sys/fs/cgroup/cap/cpu.stat   # t=0
usage_usec 1063699
user_usec 943446
system_usec 120252
nr_periods 10
nr_throttled 9
throttled_usec 2690735
$ cat /sys/fs/cgroup/cap/cpu.stat   # t=5s
usage_usec 6064036
user_usec 5436216
system_usec 627819
nr_periods 60
nr_throttled 59
throttled_usec 17672651
```

#### Options

- A) About 4 CPUs of time: with spare cores on the host the quota
  stretched to fit all four workers
- B) About 1 CPU of time, but only because the workers spent most of
  each period blocked on disk I/O
- C) About 4 CPUs of time: `nr_throttled` counts periods that could have
  throttled, not ones that did
- D) About 1 CPU of time (5.0 s used in 5 s), throttled in all 50 of the
  periods between the reads

#### Answer

D

#### Why not

- A) A quota never stretches; that is what `cpu.weight` would do.
- B) Busy loops do not block; the time lost is throttling, and
  `throttled_usec` records it directly.
- C) `nr_throttled` counts periods in which the group was actually
  throttled.

## linux-L3-01-cgroups-resource-limits-q20

```yaml
id: linux-L3-01-cgroups-resource-limits-q20
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: case-file
difficulty: 4
tags: [pids-max, threads, pids-controller]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: One process, ten tenants
intent: [refresh, polish]
trap: true
```

### Stem

Work the case: why can a single process not start another thread?

### Scenario

After a deploy, a Python service (PID 98) logs `can't start new thread`.
`ps` shows it as one process, memory is fine, and nothing else on the
host is failing.

### Step 1

#### Format

command-recall

#### Stem

Which command tells you which cgroup PID 98 belongs to?

### Step 2

#### Format

read-the-output

#### Stem

You read the group's pids files. Why is `pids.current` 10 for a single
process?

#### Output

```console
$ ps -o pid,nlwp,comm -p 98
    PID NLWP COMMAND
    98   10 python3
$ cd /sys/fs/cgroup/svc9; cat pids.current pids.max pids.events
10
10
max 1
```

#### Options

- A) The pids controller counts tasks, so each of the process's ten
  threads holds one slot
- B) `pids.current` keeps the ten most recent PIDs in the group,
  including ones that exited
- C) `pids.current` counts the file descriptors the process holds, and
  each thread opened one
- D) `pids.current` is the group's lifetime fork count, which the kernel
  never decrements

#### Why not

- B) Exited tasks leave the count at once (zombies aside); nothing is
  remembered.
- C) File descriptors are not tasks; no cgroup controller counts them.
- D) The value is live: it drops as tasks exit.

### Step 3

#### Format

fill-blank

#### Stem

Fill the blank to remove the group's task limit entirely.

#### Code

```console
$ echo ____ > /sys/fs/cgroup/svc9/pids.max
```

### Answer

1: `cat /proc/98/cgroup` (prints `0::/svc9`)
2: A
3: `max`

### Why

The pids controller limits task creation — fork *and* clone — and
counts kernel task IDs, so every thread takes a slot (cgroup-v2, "PID").
NLWP 10 against `pids.max` 10 means the next `pthread_create` fails,
and `pids.events` shows `max 1`: one attempt was refused. Thread-heavy
runtimes (JVMs, Python thread pools) need `pids.max` sized in threads;
`max` removes the limit.

### Verified-output
```console
$ cat /proc/98/cgroup
0::/svc9
```

The `#### Output` block is verbatim from the same run: a `python3` that
moved itself into `svc9` (`pids.max` 10) and started daemon threads in a
loop until `threading.Thread.start()` raised (`can't start new thread`
after 9 threads).

docker run --privileged --init ubuntu:24.04 (Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

pids.max counts threads, not just processes.

### Launch

#### Format

debug-snippet

#### Stem

After a deploy, a Python service (PID 98) logs `can't start new thread`
while memory is fine. Why is `pids.current` 10 for this single process?

#### Code

```console
$ ps -o pid,nlwp,comm -p 98
    PID NLWP COMMAND
    98   10 python3
$ cd /sys/fs/cgroup/svc9; cat pids.current pids.max pids.events
10
10
max 1
```

#### Options

- A) The pids controller counts tasks, so each of the process's ten
  threads holds one slot
- B) `pids.current` keeps the ten most recent PIDs in the group,
  including ones that exited
- C) `pids.current` counts the file descriptors the process holds, and
  each thread opened one
- D) `pids.current` is the group's lifetime fork count, which the kernel
  never decrements

#### Answer

A

#### Why not

- B) Exited tasks leave the count at once (zombies aside); nothing is
  remembered.
- C) File descriptors are not tasks; no cgroup controller counts them.
- D) The value is live: it drops as tasks exit.

## linux-L3-01-cgroups-resource-limits-q21

```yaml
id: linux-L3-01-cgroups-resource-limits-q21
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: review-diff
difficulty: 4
tags: [systemd, cpu-quota, throttling]
source: https://man7.org/linux/man-pages/man5/systemd.resource-control.5.html
last-verified: 2026-09-26
status: verified
title: Safety cap, latency tax
intent: [refresh, polish]
trap: true
```

### Stem

A teammate changes the latency-critical API's drop-in "to be safe". One
line must be blocked: which, and which comment names the real risk?

### Diff

```diff
--- a/api.service.d/limits.conf
+++ b/api.service.d/limits.conf
@@ -1,3 +1,3 @@
 [Service]
-CPUWeight=500
+CPUQuota=200%
 MemoryMax=4G
```

### Comments

- A) line 7: systemd rejects the `G` suffix on MemoryMax; spell the size
  out in bytes instead
- B) line 6: CPUQuota caps the API at 2 CPUs even with idle cores; bursts
  will stall on throttling
- C) line 5: CPUWeight is a cgroup v1 knob that v2 hosts silently
  ignore, so dropping it changes nothing
- D) line 4: resource settings in a drop-in are ignored; they only apply
  in the main unit file

### Answer

line 6, B

### Why

systemd.resource-control(5): `CPUWeight=` drives `cpu.weight` (a share
under contention), `CPUQuota=` drives `cpu.max` (a hard ceiling).
`200%` lets the API burn 2 CPUs per period and then throttles every
thread until the next one — the periodic stall pattern — while losing
the 5x priority it had over neighbours.

### Why not

- A) `MemoryMax=` accepts K, M, G and T suffixes (base 1024).
- C) `CPUWeight=` maps to v2's `cpu.weight` directly; it is the v2
  knob.
- D) Drop-ins are the standard way to override resource settings.

### Handle

Weight shares under contention; quota throttles even when idle.

### Launch

#### Format

debug-snippet

#### Stem

A teammate changes the latency-critical API's drop-in "to be safe".
Which review comment names the real risk?

#### Code

```diff
--- a/api.service.d/limits.conf
+++ b/api.service.d/limits.conf
@@ -1,3 +1,3 @@
 [Service]
-CPUWeight=500
+CPUQuota=200%
 MemoryMax=4G
```

#### Options

- A) systemd rejects the `G` suffix on MemoryMax; spell the size out in
  bytes instead
- B) CPUQuota caps the API at 2 CPUs even with idle cores; bursts will
  stall on throttling
- C) CPUWeight is a cgroup v1 knob that v2 hosts silently ignore, so
  dropping it changes nothing
- D) Resource settings in a drop-in are ignored; they only apply in the
  main unit file

#### Answer

B

#### Why not

- A) `MemoryMax=` accepts K, M, G and T suffixes (base 1024).
- C) `CPUWeight=` maps to v2's `cpu.weight` directly; it is the v2
  knob.
- D) Drop-ins are the standard way to override resource settings.

## linux-L3-01-cgroups-resource-limits-q22

```yaml
id: linux-L3-01-cgroups-resource-limits-q22
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: review-diff
difficulty: 4
tags: [memory-high, memory-max, oom]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: From slow to dead
intent: [learn, polish]
```

### Stem

A cleanup PR "tightens" the cache service's memory setting. One line
must be blocked before merge: which, and which comment names the risk?

### Diff

```diff
--- a/deploy/cgroup-setup.sh
+++ b/deploy/cgroup-setup.sh
@@ -3,4 +3,4 @@ cg=/sys/fs/cgroup/cache.slice
 mkdir -p "$cg"
-echo 6G > "$cg/memory.high"
+echo 6G > "$cg/memory.max"
 echo 2048 > "$cg/pids.max"
 echo "$pid" > "$cg/cgroup.procs"
```

### Comments

- A) line 7: a pids.max of 2048 is far too low for a cache; raise it to
  max before this can merge
- B) line 8: the PID has to go in before the limits are written, or
  none of them apply to it
- C) line 4: `mkdir -p` hides the case where the group already exists
  and still has stale limits
- D) line 6: at memory.max the kernel OOM-kills instead of throttling;
  the cache slowed, now it dies

### Answer

line 6, D

### Why

cgroup-v2: `memory.high` is a throttle limit — over it, the group is
pushed into reclaim and slowed, but the OOM killer is not invoked.
`memory.max` is the hard limit; if reclaim cannot get under it, the OOM
killer runs in the group. A page cache heavy service that used to
degrade gracefully at 6 G now gets killed there.

### Why not

- A) 2048 tasks is generous for a cache process; this line did not
  change.
- B) Limits apply to members whenever they join; the order of writes
  does not matter.
- C) `mkdir -p` is idempotent, and every limit is rewritten on the next
  lines anyway.

### Handle

memory.high slows the group; memory.max kills in it.

### Launch

#### Format

debug-snippet

#### Stem

A cleanup PR "tightens" the cache service's memory setting. Which review
comment names the risk that must block the merge?

#### Code

```diff
--- a/deploy/cgroup-setup.sh
+++ b/deploy/cgroup-setup.sh
@@ -3,4 +3,4 @@ cg=/sys/fs/cgroup/cache.slice
 mkdir -p "$cg"
-echo 6G > "$cg/memory.high"
+echo 6G > "$cg/memory.max"
 echo 2048 > "$cg/pids.max"
 echo "$pid" > "$cg/cgroup.procs"
```

#### Options

- A) A pids.max of 2048 is far too low for a cache; raise it to max
  before this can merge
- B) The PID has to go in before the limits are written, or none of
  them apply to it
- C) At memory.max the kernel OOM-kills instead of throttling; the
  cache slowed, now it dies
- D) `mkdir -p` hides the case where the group already exists and still
  has stale limits

#### Answer

C

#### Why not

- A) 2048 tasks is generous for a cache process; this line did not
  change.
- B) Limits apply to members whenever they join; the order of writes
  does not matter.
- D) `mkdir -p` is idempotent, and every limit is rewritten on the next
  lines anyway.

## linux-L3-01-cgroups-resource-limits-q23

```yaml
id: linux-L3-01-cgroups-resource-limits-q23
skill: linux
level: L3
lesson: linux-L3-01-cgroups-resource-limits
format: predict-run
difficulty: 3
tags: [cpu-weight, defaults, cgroup-files]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
title: The default share
intent: [learn]
variant-of: linux-L3-01-cgroups-resource-limits-q05
```

### Stem

Same fresh cgroup, nothing written. What does this print? Type it.

### Code

```console
$ cat /sys/fs/cgroup/newgroup/cpu.weight
```

### Answer

`100`

### Why

`cpu.weight` defaults to 100 on a 1–10000 scale. Weights only mean
something relative to siblings, so a group left at 100 competes as an
equal with every other untouched sibling.

### Verified-output
```console
$ cat /sys/fs/cgroup/newgroup/cpu.weight
100
```

docker run --privileged --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Every group starts at weight 100; only ratios matter.

### Launch

#### Format

predict-output

#### Stem

A fresh cgroup is created and nothing has been written to its CPU
files. What does this print?

#### Code

```console
$ cat /sys/fs/cgroup/newgroup/cpu.weight
```

#### Options

- A) `1024`
- B) `max`
- C) `10000`
- D) `100`

#### Answer

D

#### Why not

- A) 1024 is the nice-0 weight on the scheduler's internal scale;
  cgroup v2 rescales that neutral value to 100.
- B) `max` is how limit files such as `cpu.max` say "unlimited"; a
  weight is a relative share, always a number.
- C) 10000 is the top of the 1–10000 range; an untouched group starts
  at the default, not the maximum.
