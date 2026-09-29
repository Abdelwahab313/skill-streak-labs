---
lesson: linux-L3-03-oom-killer
title: "OOM killer & memory pressure (PSI)"
skill: linux
track: memory
level: L3
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-25
---

## linux-L3-03-oom-killer-q01

```yaml
id: linux-L3-03-oom-killer-q01
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "No threshold, only failure"
intent: [learn, refresh]
format: mcq
difficulty: 3
tags: [oom-killer, trigger-conditions]
source: https://docs.kernel.org/admin-guide/mm/concepts.html
last-verified: 2026-09-26
status: verified
```

### Stem

Under what condition does the kernel's OOM killer actually fire?

### Options

- A) When system-wide use crosses a fixed share, around 95%, set at boot
- B) When an allocation still cannot be met after reclaim has failed
- C) When swap is completely full, however much RAM is still reclaimable
- D) When one process's RSS exceeds RAM divided by the process count

### Answer

B

### Why

Per the mm concepts doc, the OOM killer runs when the machine is low on
memory *and* reclaim cannot free enough to satisfy an allocation. There is
no utilization threshold — which is exactly why a host can thrash for a long
time while the killer never fires.

### Why not

- A) Threshold-based killing is what userspace daemons (systemd-oomd,
  earlyoom) add; the kernel has no such trigger.
- C) Full swap contributes to pressure but is neither necessary nor
  sufficient; swapless hosts OOM too.
- D) No per-process fair-share rule exists.

### Handle

The kernel kills on allocation failure, never on a percentage.

## linux-L3-03-oom-killer-q02

```yaml
id: linux-L3-03-oom-killer-q02
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "The asker walks away"
intent: [learn, refresh]
format: predict-run
difficulty: 3
trap: true
tags: [oom-killer, victim-selection, memcg]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-26
status: verified
```

### Stem

Three processes share a cgroup with `memory.max = 300M` and no swap; `grow`
makes the allocation that fails. Type the name of the process the OOM killer
kills.

### Code

```
small 60 60 60 > /dev/null &    # touch 60 MiB, then hold it
big 150 150 60 > /dev/null &    # touch 150 MiB, then hold it
sleep 10
grow 120 120 5                  # touch 120 MiB
```

### Answer

`big`

### Why

The killer does not punish the task whose allocation failed; it scans the
candidates and kills the one with the highest badness — essentially the
largest memory footprint — to free the most memory with one kill. `grow`
then gets its pages and finishes normally.

### Handle

The biggest dies, not the one that asked.

### Verified-output

```
$ ( echo $BASHPID > /sys/fs/cgroup/svc/cgroup.procs; small 60 60 60 >/dev/null & big 150 150 60 >/dev/null & sleep 10; grow 120 120 5; echo "grow rc=$?" ; sleep 1; ps -eo pid,comm,rss | grep -E "small|big|grow"; kill %1 %2 2>/dev/null ); dmesg | grep "Killed process" | tail -1
pid 198: allocated 120 MiB, touched 120 MiB
/run.sh: line 43:   196 Killed                  big 150 150 60 > /dev/null
grow rc=0
  195 small           62024
[  153.742550] Memory cgroup out of memory: Killed process 196 (big) total-vm:154452kB, anon-rss:153600kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:344kB oom_score_adj:0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2 `memory.max` 300M, no swap; small/big/grow are one static allocate-and-touch helper

### Launch

#### Format

predict-output

#### Stem

Three processes share a cgroup with `memory.max = 300M` and no swap; `grow`
makes the allocation that fails. Which process does the OOM killer kill?

#### Code

```
small 60 60 60 > /dev/null &    # touch 60 MiB, then hold it
big 150 150 60 > /dev/null &    # touch 150 MiB, then hold it
sleep 10
grow 120 120 5                  # touch 120 MiB
```

#### Options

- A) `grow`, since its allocation is the one that could not be met
- B) `small`, since it is the cheapest process to lose and restart
- C) None: `grow` gets ENOMEM back and exits with an error instead
- D) `big`, since it holds the most memory of the three processes

#### Answer

D

#### Why not

- A) The killer does not punish the asker; it picks the highest badness,
  and `grow` finished with rc=0 in the run.
- B) Badness favours the kill that frees the most memory; 60 MiB would not
  even cover `grow`'s 120 MiB.
- C) Page-fault allocations in a full cgroup invoke the killer; they do not
  fail with ENOMEM.

## linux-L3-03-oom-killer-q03

```yaml
id: linux-L3-03-oom-killer-q03
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Everyone waiting at once"
intent: [learn, refresh]
format: read-the-output
difficulty: 4
tags: [psi, memory-pressure, full-metric]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
```

### Stem

A throttled batch job is running when you capture this. What does
`full avg10=44.10` mean?

### Output

```
$ cat /proc/pressure/memory
some avg10=44.21 avg60=17.33 avg300=5.66 total=19963167
full avg10=44.10 avg60=17.22 avg300=5.62 total=19827948
```

### Options

- A) 44.1% of the running tasks are blocked on memory at this very moment
- B) 44.1% of RAM pages were scanned by reclaim in the last ten seconds
- C) In the last 10 s, all non-idle tasks were stalled at once 44.1% of the time
- D) Memory stalls have consumed 44.1% of all CPU time since the last boot

### Answer

C

### Why

PSI's `full` line tracks time in which *every* non-idle task was stalled on
memory simultaneously — lost productivity, not just slowdown — and `avg10`
is that share over a 10-second window. Here a single throttled job is the
only busy task, so `some` and `full` nearly coincide.

### Why not

- A) The averages are time shares over a window, not an instantaneous count.
- B) PSI measures task stall time, not how much memory is being reclaimed.
- D) Since-boot accounting is the `total=` field, in microseconds.

### Handle

full means nobody could make progress; avg10 is the window.

### Verified-output

```
$ cat /proc/pressure/memory
some avg10=44.21 avg60=17.33 avg300=5.66 total=19963167
full avg10=44.10 avg60=17.22 avg300=5.62 total=19827948
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), one task churning 96 MiB under `memory.high` 48M

### Launch

#### Format

debug-snippet

#### Stem

A throttled batch job is running when you capture this. What does
`full avg10=44.10` mean?

#### Code

```
$ cat /proc/pressure/memory
some avg10=44.21 avg60=17.33 avg300=5.66 total=19963167
full avg10=44.10 avg60=17.22 avg300=5.62 total=19827948
```

#### Options

- A) 44.1% of the running tasks are blocked on memory at this very moment
- B) 44.1% of RAM pages were scanned by reclaim in the last ten seconds
- C) In the last 10 s, all non-idle tasks were stalled at once 44.1% of the time
- D) Memory stalls have consumed 44.1% of all CPU time since the last boot

#### Answer

C

#### Why not

- A) The averages are time shares over a window, not an instantaneous count.
- B) PSI measures task stall time, not how much memory is being reclaimed.
- D) Since-boot accounting is the `total=` field, in microseconds.

## linux-L3-03-oom-killer-q04

```yaml
id: linux-L3-03-oom-killer-q04
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "What a death would free"
intent: [refresh]
format: mcq
difficulty: 4
tags: [oom-score, badness, accounting]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-26
status: verified
```

### Stem

Which memory does the OOM badness score primarily count against a process?

### Options

- A) Its virtual address-space size, since it might touch all of it later
- B) Only its anonymous memory, because file pages can always be re-read
- C) Its page-cache share, weighted by the age of the data it keeps alive
- D) Its resident memory, swap and page tables — what its death gives back

### Answer

D

### Why

The badness heuristic aims to reclaim the maximum memory per kill: it counts
the process's RSS, swap entries, and page-table pages — what actually frees
up on its death. `oom_score_adj` then shifts the result by a caller-chosen
share of memory.

### Why not

- A) VSZ includes never-touched reservations that free nothing.
- B) Swapped-out pages also free swap on kill; anon-only is incomplete.
- C) Page cache survives process death (it belongs to files); it is not
  charged this way.

### Handle

Badness counts what a kill would actually free.

## linux-L3-03-oom-killer-q05

```yaml
id: linux-L3-03-oom-killer-q05
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Opting into early death"
intent: [refresh, polish]
format: cloze-config
difficulty: 4
tags: [systemd-oomd, psi, unit-config]
source: https://man7.org/linux/man-pages/man5/systemd.resource-control.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the drop-in so `systemd-oomd` will kill this service's cgroup when
its memory pressure exceeds the configured limit.

### Config

```
# /etc/systemd/system/worker.service.d/oomd.conf
[Service]
ManagedOOMMemoryPressure=____
```

### Answer

`kill`

### Why

`ManagedOOMMemoryPressure=` takes `auto` or `kill`; `kill` opts the unit's
cgroup into systemd-oomd's PSI-based policing — when the cgroup's memory
pressure stays above `ManagedOOMMemoryPressureLimit=` for the monitoring
window, oomd picks a descendant cgroup and SIGKILLs every process in it.

### Handle

kill opts the unit into oomd's pressure policing.

## linux-L3-03-oom-killer-q06

```yaml
id: linux-L3-03-oom-killer-q06
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Acting before the cliff"
intent: [learn, polish]
format: critique
difficulty: 4
tags: [systemd-oomd, userspace-oom, psi]
source: https://man7.org/linux/man-pages/man8/systemd-oomd.service.8.html
last-verified: 2026-09-26
status: verified
```

### Stem

A design review asks what `systemd-oomd` adds on top of the kernel OOM
killer. Which teammate's explanation is wrong?

### Explanations

- A) "oomd acts on sustained pressure signals — PSI and swap use — while the
  host is still degrading, instead of waiting for an allocation to fail."
- B) "oomd's advantage is raw speed: a userspace SIGKILL skips the kernel's
  locking, so its kills land faster than the kernel killer's."
- C) "oomd kills whole cgroups picked by policy, so the unit that caused the
  pressure goes, rather than whichever process is largest at that instant."

### Answer

B

### Why

Kill latency is not the differentiator; *when to act* is. The systemd-oomd
man page describes it taking corrective action on pressure and swap
thresholds "before an OOM occurs in the kernel space", and its unit of action is
a cgroup. The kernel killer is a last-resort allocator rescue.

### Handle

oomd wins on timing and granularity, not kill speed.

### Launch

#### Format

mcq

#### Stem

A design review asks what `systemd-oomd` adds on top of the kernel OOM
killer. Four teammates answer; which explanation is wrong?

#### Options

- A) It acts on sustained PSI and swap signals while the host degrades, not after an allocation fails
- B) It kills whole cgroups picked by policy, so the unit behind the pressure goes, not the largest process
- C) Its edge is raw speed: a userspace SIGKILL skips the kernel's locking, so its kills land sooner
- D) Each unit opts in with `ManagedOOMMemoryPressure=kill` and can override the pressure limit

#### Answer

C

#### Why not

- A) Correct: oomd acts on pressure and swap thresholds before the kernel
  ever reaches an OOM.
- B) Correct: its unit of action is a cgroup, chosen by policy.
- D) Correct: `ManagedOOMMemoryPressure=kill` makes a unit a candidate,
  and `ManagedOOMMemoryPressureLimit=` overrides the oomd.conf default for
  it.

## linux-L3-03-oom-killer-q07

```yaml
id: linux-L3-03-oom-killer-q07
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Where the kill is written down"
intent: [refresh]
format: command-recall
difficulty: 3
tags: [dmesg, oom-forensics, cli]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-26
status: verified
```

### Stem

A service died overnight and you suspect the OOM killer. Which command
checks the kernel log for OOM kills?

### Answer

`dmesg | grep -i "out of memory"` (accepted: `dmesg | grep -i oom`,
`journalctl -k | grep -i "out of memory"`, `journalctl -k -g oom`)

### Why

OOM kills are reported by the kernel, so they land in the kernel ring buffer
(`dmesg`) and the journal's kernel transport (`journalctl -k`) — not in the
service's own logs, which simply stop. The report names the victim, its
`anon-rss`, and the constraint (host-wide or a memory cgroup).

### Handle

The victim's logs just stop; the kernel log explains.

### Verified-output

```
# dmesg | grep -i "out of memory"; echo "grep-rc=$?"
[  128.641745] Memory cgroup out of memory: Killed process 170 (lazy) total-vm:131924kB, anon-rss:65152kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:168kB oom_score_adj:0
grep-rc=0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), util-linux 2.39

## linux-L3-03-oom-killer-q08

```yaml
id: linux-L3-03-oom-killer-q08
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "All or nothing"
intent: [refresh, polish]
format: fill-blank
difficulty: 4
tags: [cgroup-v2, oom-group]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so that when the OOM killer strikes inside the `db` cgroup,
it kills the workload as an indivisible unit rather than picking off single
processes.

### Code

```
# echo 1 > /sys/fs/cgroup/db/memory.____
```

### Answer

`oom.group`

### Why

`memory.oom.group=1` tells the OOM killer to treat the cgroup as a single
unit: all its tasks (except those with `oom_score_adj=-1000`) are killed
together. For multi-process workloads that cannot function partially — a
database and its helpers — a clean whole-group death beats a crippled
survivor.

### Handle

oom.group kills the whole cgroup or nothing.

### Verified-output

```
# echo 1 > /sys/fs/cgroup/svc/memory.oom.group; cat /sys/fs/cgroup/svc/memory.oom.group
1
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2

## linux-L3-03-oom-killer-q09

```yaml
id: linux-L3-03-oom-killer-q09
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Protecting the arsonist"
intent: [polish]
format: what-breaks
difficulty: 4
trap: true
tags: [oom-score-adj, misprotection]
source: https://man7.org/linux/man-pages/man5/proc_pid_oom_score_adj.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

A team sets `oom_score_adj = -1000` on their main application "so OOM never
takes down prod". The application later develops a slow memory leak. What
breaks?

### Scenario

Single-purpose host: the application plus the usual system daemons (sshd,
monitoring agent, journald).

### Options

- A) The killer works through sshd, the agent and journald, sparing the leaker
- B) Protection lapses once the process passes 50% of RAM, exactly when needed
- C) The process becomes immune to SIGKILL, so only a reboot can restart it
- D) Nothing changes, since the killer would have spared the largest anyway

### Answer

A

### Why

-1000 (`OOM_SCORE_ADJ_MIN`) removes the process from OOM candidacy entirely.
The killer still must free memory, so it works through every other process
— typically the small, operationally vital ones — until nothing killable
remains, leaving an unreachable, unobserved host running the very process
that is eating it.

### Why not

- B) No such conditional lapse exists; the exemption is absolute.
- C) OOM exemption has nothing to do with signal delivery; `kill -9` still
  works.
- D) The default ranking targets the *largest* consumer — exactly what the
  -1000 disabled.

### Handle

Exempt the small and critical, never the big consumer.

## linux-L3-03-oom-killer-q10

```yaml
id: linux-L3-03-oom-killer-q10
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Plenty of RAM, still killed"
intent: [learn, refresh]
format: read-the-output
difficulty: 4
tags: [cgroup-oom, memory-max, containers]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-26
status: verified
```

### Stem

A containerized worker keeps dying although the host has gigabytes of free
memory. What do these kernel log lines establish?

### Output

```
[  128.629516] lazy invoked oom-killer: gfp_mask=0xcc0(GFP_KERNEL), order=0, oom_score_adj=0
[  128.640258] oom-kill:constraint=CONSTRAINT_MEMCG,nodemask=(null),cpuset=/,mems_allowed=0-1,oom_memcg=/etl2,task_memcg=/etl2,task=lazy,pid=170,uid=0
[  128.641745] Memory cgroup out of memory: Killed process 170 (lazy) total-vm:131924kB, anon-rss:65152kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:168kB oom_score_adj:0
```

### Options

- A) A kernel accounting bug: the host is not out of memory, so it is spurious
- B) The `/etl2` cgroup hit its own limit; free host memory does not matter
- C) The host-wide killer picked it for its score, as `oom_score_adj` was 0
- D) One NUMA node ran dry before allocations could fall back to the other

### Answer

B

### Why

`constraint=CONSTRAINT_MEMCG` with `oom_memcg=/etl2` and the prefix "Memory
cgroup out of memory" say the kill was triggered by that cgroup's
`memory.max`; a host-wide kill reads plain "Out of memory". The fix is the
container's limit or its footprint — host capacity has nothing to offer.

### Why not

- A) The two numbers measure different scopes; no contradiction, no bug.
- C) The host-wide killer only runs when the *host* is out of memory; the
  constraint field rules it out.
- D) A node-policy OOM reports `CONSTRAINT_MEMORY_POLICY`, not memcg.

### Handle

Read the constraint field before blaming the host.

### Verified-output

```
# dmesg | grep -i -E "out of memory|oom-kill|Killed process" | tail -5
[  128.629516] lazy invoked oom-killer: gfp_mask=0xcc0(GFP_KERNEL), order=0, oom_score_adj=0
[  128.640258] oom-kill:constraint=CONSTRAINT_MEMCG,nodemask=(null),cpuset=/,mems_allowed=0-1,oom_memcg=/etl2,task_memcg=/etl2,task=lazy,pid=170,uid=0
[  128.641745] Memory cgroup out of memory: Killed process 170 (lazy) total-vm:131924kB, anon-rss:65152kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:168kB oom_score_adj:0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), 128 MiB touched in a 64M `memory.max` cgroup

### Launch

#### Format

debug-snippet

#### Stem

A containerized worker keeps dying although the host has gigabytes of free
memory. What do these kernel log lines establish?

#### Code

```
[  128.629516] lazy invoked oom-killer: gfp_mask=0xcc0(GFP_KERNEL), order=0, oom_score_adj=0
[  128.640258] oom-kill:constraint=CONSTRAINT_MEMCG,nodemask=(null),cpuset=/,mems_allowed=0-1,oom_memcg=/etl2,task_memcg=/etl2,task=lazy,pid=170,uid=0
[  128.641745] Memory cgroup out of memory: Killed process 170 (lazy) total-vm:131924kB, anon-rss:65152kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:168kB oom_score_adj:0
```

#### Options

- A) A kernel accounting bug: the host is not out of memory, so it is spurious
- B) The `/etl2` cgroup hit its own limit; free host memory does not matter
- C) The host-wide killer picked it for its score, as `oom_score_adj` was 0
- D) One NUMA node ran dry before allocations could fall back to the other

#### Answer

B

#### Why not

- A) The two numbers measure different scopes; no contradiction, no bug.
- C) The host-wide killer only runs when the *host* is out of memory; the
  constraint field rules it out.
- D) A node-policy OOM reports `CONSTRAINT_MEMORY_POLICY`, not memcg.

## linux-L3-03-oom-killer-q11

```yaml
id: linux-L3-03-oom-killer-q11
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "At least one is waiting"
intent: [refresh]
format: fill-blank
difficulty: 3
tags: [psi, some-metric]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank: this PSI line reports the share of time in which *at least
one* task was stalled on memory (while others may have kept running).

### Code

```
$ cat /proc/pressure/memory
____ avg10=50.13 avg60=15.29 avg300=3.52 total=11094694
full avg10=49.85 avg60=15.16 avg300=3.48 total=11025105
```

### Answer

`some`

### Why

PSI distinguishes `some` (one or more tasks stalled — partial slowdown) from
`full` (all non-idle tasks stalled — total stall). `some` rising first is the
early-warning signal; `full` rising means the system as a whole is losing
time.

### Handle

some is partial stall; full is total stall.

### Verified-output

```
$ cat /proc/pressure/memory
some avg10=50.13 avg60=15.29 avg300=3.52 total=11094694
full avg10=49.85 avg60=15.16 avg300=3.48 total=11025105
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), CONFIG_PSI enabled

## linux-L3-03-oom-killer-q12

```yaml
id: linux-L3-03-oom-killer-q12
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Shoot whoever asked"
intent: [refresh, polish]
format: mcq
difficulty: 4
tags: [oom-kill-allocating-task, sysctl]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

What changes when `vm.oom_kill_allocating_task` is set to a nonzero value?

### Options

- A) The OOM killer kills every task in the allocating task's session
- B) The kernel panics instead of killing, so the machine reboots clean
- C) A host-wide OOM kills the task that triggered it, skipping the scan
- D) The allocating task gets ENOMEM while the usual victim dies as well

### Answer

C

### Why

Per the sysctl docs, this knob makes the OOM killer kill the task that
triggered the out-of-memory condition, avoiding the potentially expensive
tasklist scan — at the cost of killing a possibly innocent task that merely
allocated at the wrong moment.

### Why not

- A) No session-wide kill semantics exist here (that is closer to
  `memory.oom.group`, per cgroup).
- B) Panic-on-OOM is the separate `vm.panic_on_oom` sysctl.
- D) The knob *replaces* victim selection; it does not add an error return.

### Handle

The knob swaps the scan for the nearest allocator.

### Deeper

Does it apply inside a memory cgroup? — No: memcg OOMs still pick the
highest-badness task, as the variant card shows on a real run.

## linux-L3-03-oom-killer-q13

```yaml
id: linux-L3-03-oom-killer-q13
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Seven hundred for an ordinary job"
intent: [learn, polish]
format: trace-state
difficulty: 4
trap: true
tags: [oom-score, oom-score-adj, proc]
source: https://github.com/torvalds/linux/blob/v6.8/fs/proc/base.c
last-verified: 2026-09-26
status: verified
```

### Stem

A process holds 512 MiB resident on a 3.8 GiB host with no swap. Trace its
`/proc/<pid>/oom_score` across adjustments: what does the `?` cell hold?

### Code

```
for a in 0 500 -500 1000 -1000; do echo $a > /proc/$P/oom_score_adj; echo "adj=$a oom_score=$(cat /proc/$P/oom_score)"; done
```

### Frames

| step | oom_score_adj | oom_score |
| --- | :---: | :---: |
| 1 | 0 | ? |
| 2 | 1000 | 1420 |
| 3 | -1000 | 0 |

### Answer

`754` (accepted: any value from 750 to 760)

### Why

On 6.8, `fs/proc/base.c` reports `oom_score` as `(1000 + badness) × 2/3`,
with badness in thousandths of RAM plus swap and the adj added in. Here
badness is about 131 thousandths for 13% of memory, so the score is 754: an
unadjusted process reads well above 500. Compare scores with each other,
never against a fixed "percent" reading.

### Handle

oom_score is rescaled; compare scores, do not read percentages.

### Verified-output

```
# for a in 0 500 -500 1000 -1000; do echo $a > /proc/$P/oom_score_adj; echo "adj=$a oom_score=$(cat /proc/$P/oom_score)"; done
adj=0 oom_score=754
adj=500 oom_score=1087
adj=-500 oom_score=421
adj=1000 oom_score=1420
adj=-1000 oom_score=0
# grep -E "VmRSS|VmSwap|VmPTE" /proc/$P/status
VmRSS:	  524872 kB
VmPTE:	    1064 kB
VmSwap:	       0 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap; $P touches 512 MiB

### Launch

#### Format

predict-output

#### Stem

A process holds 512 MiB resident on a 3.8 GiB host with no swap. You step
its `oom_score_adj`; what is the missing `oom_score`?

#### Code

```
# for a in 0 1000 -1000; do echo $a > /proc/$P/oom_score_adj; echo "adj=$a oom_score=$(cat /proc/$P/oom_score)"; done
adj=0 oom_score=?
adj=1000 oom_score=1420
adj=-1000 oom_score=0
```

#### Options

- A) `754`
- B) `131`
- C) `710`
- D) `13`

#### Answer

A

#### Why not

- B) The raw badness in thousandths of memory; 6.8 reports it rescaled as
  `(1000 + badness) × 2/3`.
- C) The midpoint of 0 and 1420, which forgets that -1000 is a special
  case reported as 0, not the bottom of a linear scale.
- D) The percentage of memory used; `oom_score` is not a percentage.

## linux-L3-03-oom-killer-q14

```yaml
id: linux-L3-03-oom-killer-q14
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Shielding the wrong process"
intent: [polish]
format: tap-line
difficulty: 3
trap: true
tags: [oom-score-adj, fork, shell-scripts]
source: https://man7.org/linux/man-pages/man5/proc_pid_oom_score_adj.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

This launcher should shield the app from the OOM killer, yet it prints
`app: 0`. Tap the line that causes it.

### Code

```
lazy 16 16 30 > /dev/null &
echo -1000 > /proc/$$/oom_score_adj
echo "shell: $(cat /proc/$$/oom_score_adj)  app: $(cat /proc/$!/oom_score_adj)"
kill $!
```

### Bug

adjustment set on the parent after the child was already forked

### Answer

2

### Why

`oom_score_adj` is inherited at `fork()`, not shared afterwards. The app was
forked on line 1 with the shell's value, 0; line 2 then changes only the
shell. Set the value before starting the app — or write it to
`/proc/$!/oom_score_adj` directly.

### Why not

- Line 1: starting the app in the background is fine; the order relative to
  line 2 is the defect.
- Line 3: reads both values correctly; it only reveals the bug.

### Handle

Children inherit oom_score_adj at fork, not after.

### Verified-output

```
$ bash /tmp/launch.sh
shell: -1000  app: 0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), bash 5.2

### Launch

#### Format

debug-snippet

#### Stem

This launcher should shield the app from the OOM killer, yet it prints
`shell: -1000  app: 0`. What causes it?

#### Code

```
lazy 16 16 30 > /dev/null &
echo -1000 > /proc/$$/oom_score_adj
echo "shell: $(cat /proc/$$/oom_score_adj)  app: $(cat /proc/$!/oom_score_adj)"
kill $!
```

#### Options

- A) `$!` inside the `$(...)` names the subshell running `cat`, not the app
- B) The read races the kernel copying the shell's new value down to the app
- C) The `-1000` is written after the app was forked, so only the shell gets it
- D) The `&` puts the app in its own process group, which resets its value to 0

#### Answer

C

#### Why not

- A) `$!` still holds the background job's PID inside the substitution;
  with the write moved first, this same line prints `app: -1000`.
- B) Nothing is copied later: the value is inherited once, at `fork()`.
- D) Backgrounding resets nothing: a job started with `&` after the write
  reads -1000.

## linux-L3-03-oom-killer-q15

```yaml
id: linux-L3-03-oom-killer-q15
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Counting deaths per minute"
intent: [learn, polish]
format: parsons
difficulty: 3
tags: [memory-events, oom-kill, monitoring]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Arrange the lines into a check that reports how many OOM kills hit the `db`
cgroup in the last minute.

### Lines

```
before=$(awk '/^oom_kill /{print $2}' /sys/fs/cgroup/db/memory.events)
sleep 60
after=$(awk '/^oom_kill /{print $2}' /sys/fs/cgroup/db/memory.events)
[ "$after" -gt "$before" ] && echo "db: $((after - before)) OOM kills in the last minute"
```

### Decoys

- `before=$(awk '/^oom /{print $2}' /sys/fs/cgroup/db/memory.events)` — the
  belief that `oom` counts kills; it counts times the limit was reached with
  an allocation about to fail, which need not match the kills

### Answer

in order

### Why

`memory.events` holds cumulative counters, so a rate needs two reads with the
window between them and a subtraction at the end. `oom_kill` counts processes
killed; `oom` counts times the cgroup's limit invoked the OOM path.

### Handle

Counters are cumulative: sample, wait, sample, subtract.

### Verified-output

```
$ bash /tmp/oomwatch.sh
db: 2 OOM kills in the last minute
$ cat /sys/fs/cgroup/db/memory.events
low 0
high 0
max 70
oom 2
oom_kill 2
oom_group_kill 0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), two 100 MiB jobs killed in a 64M cgroup during the window

### Launch

#### Format

order-steps

#### Stem

Order the lines into a check that reports how many OOM kills hit the `db`
cgroup in the last minute.

#### Steps

- A) `after=$(awk '/^oom_kill /{print $2}' /sys/fs/cgroup/db/memory.events)`
- B) `[ "$after" -gt "$before" ] && echo "db: $((after - before)) OOM kills in the last minute"`
- C) `before=$(awk '/^oom_kill /{print $2}' /sys/fs/cgroup/db/memory.events)`
- D) `sleep 60`

#### Answer

C, D, A, B

## linux-L3-03-oom-killer-q16

```yaml
id: linux-L3-03-oom-killer-q16
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Capital O, zero results"
intent: [refresh, polish]
format: min-edit
difficulty: 3
trap: true
tags: [dmesg, oom-forensics, grep]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-26
status: verified
```

### Stem

The forensics script finds no OOM kills, yet a container died in one. Fix the
command with one edit.

### Code

```
# dmesg | grep "Out of memory"; echo "grep-rc=$?"
grep-rc=1
```

### Expected

```
[  128.641745] Memory cgroup out of memory: Killed process 170 (lazy) total-vm:131924kB, anon-rss:65152kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:168kB oom_score_adj:0
grep-rc=0
```

### Answer

Make the match case-insensitive: `dmesg | grep -i "out of memory"`

### Why

Host-wide kills log "Out of memory: Killed process …", but cgroup kills log
"Memory cgroup out of memory: …" with a lowercase `o`. A case-sensitive grep
misses every container kill — the most common kind on modern hosts.

### Handle

Container kills say lowercase out of memory; grep -i.

### Verified-output

```
# dmesg | grep "Out of memory"; echo "grep-rc=$?"
grep-rc=1
# dmesg | grep -i "out of memory"; echo "grep-rc=$?"
[  128.641745] Memory cgroup out of memory: Killed process 170 (lazy) total-vm:131924kB, anon-rss:65152kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:168kB oom_score_adj:0
grep-rc=0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), GNU grep 3.11

### Launch

#### Format

fill-blank

#### Stem

The forensics script finds no OOM kills, yet a container died in one. Fill
the blank so the search also catches memory cgroup kills.

#### Code

```
# dmesg | grep "Out of memory"; echo "grep-rc=$?"
grep-rc=1
# dmesg | grep ____ "Out of memory"; echo "grep-rc=$?"
```

#### Answer

`-i` (accepted: `--ignore-case`)

## linux-L3-03-oom-killer-q17

```yaml
id: linux-L3-03-oom-killer-q17
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Score of the untouchable"
intent: [refresh]
format: predict-run
difficulty: 3
tags: [oom-score, oom-score-adj, proc]
source: https://man7.org/linux/man-pages/man5/proc_pid_oom_score_adj.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

`$P` holds 512 MiB resident. Type exactly what the second line prints.

### Code

```
echo -1000 > /proc/$P/oom_score_adj
cat /proc/$P/oom_score
```

### Answer

`0`

### Why

-1000 is the special exemption value (`OOM_SCORE_ADJ_MIN`): the task is
never a candidate, and `oom_score` reports 0 whatever its size. Any other
value, even -999, leaves it a candidate.

### Handle

-1000 zeroes the score and removes the candidate.

### Verified-output

```
# for a in 0 500 -500 1000 -1000; do echo $a > /proc/$P/oom_score_adj; echo "adj=$a oom_score=$(cat /proc/$P/oom_score)"; done
adj=0 oom_score=754
adj=500 oom_score=1087
adj=-500 oom_score=421
adj=1000 oom_score=1420
adj=-1000 oom_score=0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap

### Launch

#### Format

predict-output

#### Stem

`$P` holds 512 MiB resident on a 3.8 GiB swapless host, where its
`oom_score` reads 754 at adj 0. What does the second line print?

#### Code

```
echo -1000 > /proc/$P/oom_score_adj
cat /proc/$P/oom_score
```

#### Options

- A) `754`, since the adjustment counts only when a victim is picked
- B) `0`, since -1000 takes the task out of candidacy altogether
- C) `87`, since -1000 shifts the badness down by all of memory
- D) `-17`, the legacy disable value the kernel reports for it

#### Answer

B

#### Why not

- A) The score file includes the adjustment: in the same run, adj 500 read
  1087 and adj -500 read 421.
- C) That is the plain linear shift, `(1000 + 131 - 1000) × 2/3`; -1000 alone
  is special-cased to 0.
- D) -17 is what the legacy `oom_adj` file shows for -1000; `oom_score` is a
  different file.

## linux-L3-03-oom-killer-q18

```yaml
id: linux-L3-03-oom-killer-q18
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Immortal indexer"
intent: [polish]
format: review-diff
difficulty: 4
tags: [oom-score-adj, systemd, misprotection]
source: https://man7.org/linux/man-pages/man5/systemd.exec.5.html
last-verified: 2026-09-26
status: verified
```

### Stem

The PR says "the indexer keeps getting OOM-killed; make it immune". It is the
largest process on its hosts. Which line do you block, with which comment?

### Diff

```diff
--- a/units/indexer.service
+++ b/units/indexer.service
@@ -3,4 +3,5 @@
 [Service]
 ExecStart=/usr/bin/indexer --heap 12g
 Restart=on-failure
+OOMScoreAdjust=-1000
 MemoryAccounting=yes
```

### Comments

- A) Exempting the largest process points the killer at sshd, the
  monitoring agent and journald, while the indexer keeps growing
- B) OOMScoreAdjust only accepts -999 to 1000 in unit files, so -1000
  fails to parse and the unit refuses to start at all
- C) Restart=on-failure never fires after an OOM kill, because a SIGKILL
  is not counted as a failure by systemd, so add Restart=always
- D) MemoryAccounting=yes is redundant with this fleet's defaults and
  could be dropped as noise in the same change to keep units tidy

### Answer

line 7, A

### Why

`OOMScoreAdjust=-1000` sets the process's `oom_score_adj` to the exemption
value. The killer still has to free memory, so it takes the next-biggest
candidates — small daemons whose loss makes the host unreachable and
unobserved. Fix the indexer's footprint or its limit instead.

### Why not

- B) The documented range is -1000 to 1000; the value parses.
- C) Death by an unclean signal counts as a failure for `on-failure`.
- D) A tidiness nit; it changes no kill decision.

### Handle

Immunity for the biggest process moves the kill to bystanders.

### Launch

#### Format

debug-snippet

#### Stem

The PR says "the indexer keeps getting OOM-killed; make it immune". It is
the largest process on its hosts. Which review comment names the risk that
should block it?

#### Code

```diff
--- a/units/indexer.service
+++ b/units/indexer.service
@@ -3,4 +3,5 @@
 [Service]
 ExecStart=/usr/bin/indexer --heap 12g
 Restart=on-failure
+OOMScoreAdjust=-1000
 MemoryAccounting=yes
```

#### Options

- A) Exempting the largest process points the killer at sshd, the agent and journald while the indexer grows
- B) OOMScoreAdjust accepts only -999 to 1000 in unit files, so -1000 fails to parse and the unit won't start
- C) Restart=on-failure never fires after an OOM kill, since systemd does not count a SIGKILL as a failure
- D) MemoryAccounting=yes is redundant with this fleet's defaults and could be dropped as noise in this change

#### Answer

A

#### Why not

- B) The documented range is -1000 to 1000; the value parses.
- C) Death by an unclean signal counts as a failure for `on-failure`.
- D) A tidiness nit; it changes no kill decision.

## linux-L3-03-oom-killer-q19

```yaml
id: linux-L3-03-oom-killer-q19
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Faster, and wrong"
intent: [refresh, polish]
format: review-diff
difficulty: 4
tags: [oom-kill-allocating-task, sysctl, victim-selection]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR for the shared build hosts says "skip the slow OOM scan". Which line do
you block, with which comment?

### Diff

```diff
--- a/sysctl.d/70-oom.conf
+++ b/sysctl.d/70-oom.conf
@@ -1,2 +1,3 @@
 # shared build hosts
 vm.panic_on_oom = 0
+vm.oom_kill_allocating_task = 1
```

### Comments

- A) Setting it to 1 makes the kernel panic on OOM rather than kill, so
  every shared host reboots in the middle of the builds
- B) It kills whoever allocates at the wrong moment — often a small shell
  or agent — while the runaway build that caused it lives on
- C) The knob only takes effect when panic_on_oom is set to 2, so in this
  file it is silently ignored at boot and changes nothing
- D) It must be paired with memory.oom.group on each build cgroup, or the
  kernel rejects the sysctl write with an invalid-argument error

### Answer

line 6, B

### Why

The knob replaces "kill the highest-badness task" with "kill the task that
tripped the OOM". On a shared host the trigger is often a small innocent
allocation, so the hog survives and the next OOM follows. It also leaves
cgroup-scoped OOMs untouched — they still pick by badness.

### Why not

- A) Panicking is `vm.panic_on_oom`, a different knob, set to 0 here.
- C) The two knobs are independent; no such dependency exists.
- D) No pairing is required; the sysctl write succeeds on its own.

### Handle

Killing the asker spares the hog.

### Launch

#### Format

debug-snippet

#### Stem

A PR for the shared build hosts says "skip the slow OOM scan". Which review
comment names the risk that should block it?

#### Code

```diff
--- a/sysctl.d/70-oom.conf
+++ b/sysctl.d/70-oom.conf
@@ -1,2 +1,3 @@
 # shared build hosts
 vm.panic_on_oom = 0
+vm.oom_kill_allocating_task = 1
```

#### Options

- A) Setting it to 1 makes the kernel panic on OOM instead of killing, so every host reboots mid-build
- B) It kills whoever allocates at the wrong moment, often a small shell or agent, while the runaway build lives
- C) The knob takes effect only when panic_on_oom is 2, so in this file it is silently ignored at boot
- D) It must be paired with memory.oom.group on each build cgroup, or the sysctl write fails with EINVAL

#### Answer

B

#### Why not

- A) Panicking is `vm.panic_on_oom`, a different knob, set to 0 here.
- C) The two knobs are independent; no such dependency exists.
- D) No pairing is required; the sysctl write succeeds on its own.

## linux-L3-03-oom-killer-q20

```yaml
id: linux-L3-03-oom-killer-q20
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "The container that kept dying"
intent: [learn, polish]
format: case-file
difficulty: 4
tags: [cgroup-oom, oom-forensics, incident-response]
source: https://docs.kernel.org/admin-guide/cgroup-v2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Work the incident step by step; each step builds on the one before.

### Scenario

An ETL container restarts every few minutes; the host shows gigabytes free.
The kernel log holds:

```
[  128.640258] oom-kill:constraint=CONSTRAINT_MEMCG,nodemask=(null),cpuset=/,mems_allowed=0-1,oom_memcg=/etl2,task_memcg=/etl2,task=lazy,pid=170,uid=0
[  128.641745] Memory cgroup out of memory: Killed process 170 (lazy) total-vm:131924kB, anon-rss:65152kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:168kB oom_score_adj:0
```

### Step 1

#### Format

read-the-output

#### Stem

What scope ran out of memory?

#### Options

- A) The whole host, since the kernel's own OOM killer made the kill
- B) The `/etl2` cgroup, which reached its own configured memory limit
- C) NUMA node 1, since `mems_allowed=0-1` lists both of the nodes
- D) The process's address space, because total-vm passed its ulimit

#### Why not

- A) Host-wide kills print plain "Out of memory:"; this line names a
  memory cgroup.
- C) `mems_allowed` lists permitted nodes; a node OOM reads
  `CONSTRAINT_MEMORY_POLICY`.
- D) Address-space rlimits fail allocations; they never invoke the killer.

### Step 2

#### Format

command-recall

#### Stem

Which file shows how many OOM kills the `/etl2` cgroup has taken so far?

### Step 3

#### Format

mcq

#### Stem

`anon-rss` is about 64 MiB at every kill and the limit is 64M. Which change
fixes the cause rather than moving it?

#### Options

- A) Set `oom_score_adj` to -1000 on the job so that it survives the limit
- B) Turn on `memory.oom.group` so the whole container dies as one unit
- C) Raise `memory.max` above the job's working set, or shrink its footprint
- D) Set `vm.oom_kill_allocating_task` so the scan is skipped next time

#### Why not

- A) Exemption does not make the job fit; the limit still binds at 64 MiB
  and the pressure lands on whatever else is in the cgroup.
- B) Changes how it dies, not whether.
- D) Does not apply to cgroup OOMs, and changes only the victim.

### Answer

1: B
2: `cat /sys/fs/cgroup/etl2/memory.events` (accepted: `grep oom_kill /sys/fs/cgroup/etl2/memory.events`)
3: C

### Why

The constraint field names the cgroup, so the host's free memory is beside
the point; `memory.events` counts `oom_kill` per cgroup. A job whose
resident set sits at the limit at every kill simply does not fit — resize
the limit or the job.

### Handle

Name the constraint, count the kills, resize the box.

### Verified-output

```
$ cat /sys/fs/cgroup/etl2/memory.events
low 0
high 0
max 37
oom 1
oom_kill 1
oom_group_kill 0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), 128 MiB touched in a 64M `memory.max` cgroup

### Launch

#### Format

debug-snippet

#### Stem

An ETL container with `memory.max = 64M` restarts every few minutes,
although the host shows gigabytes free. Which change fixes the cause rather
than moving it?

#### Code

```
[  128.640258] oom-kill:constraint=CONSTRAINT_MEMCG,nodemask=(null),cpuset=/,mems_allowed=0-1,oom_memcg=/etl2,task_memcg=/etl2,task=lazy,pid=170,uid=0
[  128.641745] Memory cgroup out of memory: Killed process 170 (lazy) total-vm:131924kB, anon-rss:65152kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:168kB oom_score_adj:0
```

#### Options

- A) Set `oom_score_adj` to -1000 on the job so that it survives the limit
- B) Turn on `memory.oom.group` so the whole container dies as one unit
- C) Set `vm.oom_kill_allocating_task` so the scan is skipped next time
- D) Raise `memory.max` above the job's working set, or shrink its footprint

#### Answer

D

#### Why not

- A) Exemption does not make the job fit; the limit still binds at 64 MiB
  and the pressure lands on whatever else is in the cgroup.
- B) Changes how it dies, not whether.
- C) Does not apply to cgroup OOMs, and changes only the victim.

#### Why

The constraint field names the cgroup, so the host's free memory is beside
the point. `anon-rss` of 65152 kB sits right at the 64M limit: the job does
not fit its box, so resize the limit or the job. Exemptions, group kills and
victim-selection knobs change who dies or how, not whether.

## linux-L3-03-oom-killer-q21

```yaml
id: linux-L3-03-oom-killer-q21
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Nobody moving at all"
intent: [refresh]
format: fill-blank
difficulty: 3
variant-of: linux-L3-03-oom-killer-q11
tags: [psi, full-metric]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank: this PSI line reports the share of time in which *all*
non-idle tasks were stalled on memory at once.

### Code

```
$ cat /proc/pressure/memory
some avg10=44.21 avg60=17.33 avg300=5.66 total=19963167
____ avg10=44.10 avg60=17.22 avg300=5.62 total=19827948
```

### Answer

`full`

### Why

`full` counts time with zero productive tasks — every runnable task waiting
on memory — while `some` counts time with at least one waiting.

### Handle

full: every task stalled, nothing got done.

### Verified-output

```
$ cat /proc/pressure/memory
some avg10=44.21 avg60=17.33 avg300=5.66 total=19963167
full avg10=44.10 avg60=17.22 avg300=5.62 total=19827948
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), CONFIG_PSI enabled

## linux-L3-03-oom-killer-q22

```yaml
id: linux-L3-03-oom-killer-q22
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "The knob stops at the cgroup"
intent: [learn]
format: predict-run
difficulty: 4
trap: true
variant-of: linux-L3-03-oom-killer-q12
tags: [oom-kill-allocating-task, memcg, victim-selection]
source: https://github.com/torvalds/linux/blob/v6.8/mm/oom_kill.c
last-verified: 2026-09-26
status: verified
```

### Stem

Same 300M cgroup and processes as before, now with
`vm.oom_kill_allocating_task = 1`. Which process does the OOM killer kill?

### Code

```
# echo 1 > /proc/sys/vm/oom_kill_allocating_task
small 60 60 60 > /dev/null &
big 150 150 60 > /dev/null &
sleep 10
grow 120 120 5
```

### Options

- A) `grow`, because it made the failing allocation and the knob targets it
- B) None of them: `grow`'s allocation returns ENOMEM and the job carries on
- C) `small`, being the most recently created task in the memory cgroup
- D) `big`, since a memory cgroup OOM still picks the highest-badness task

### Answer

D

### Why

The sysctl only changes host-wide OOMs; a memory-cgroup OOM ignores it and
still scans the cgroup for the highest badness. The run killed `big` exactly
as it did with the knob at 0, and `grow` completed.

### Why not

- A) The intuitive reading of the knob — true only for a global OOM.
- B) Page-fault allocations in a full cgroup invoke the killer; they do not
  fail with ENOMEM.
- C) Recency plays no role in victim selection.

### Handle

oom_kill_allocating_task ignores cgroup OOMs.

### Verified-output

```
# echo 1 > /proc/sys/vm/oom_kill_allocating_task
$ ( echo $BASHPID > /sys/fs/cgroup/svc/cgroup.procs; small 60 60 60 >/dev/null & big 150 150 60 >/dev/null & sleep 10; grow 120 120 5; echo "grow rc=$?" ; sleep 1; ps -eo pid,comm,rss | grep -E "small|big|grow"; kill %1 %2 2>/dev/null ); dmesg | grep "Killed process" | tail -1
pid 211: allocated 120 MiB, touched 120 MiB
/run.sh: line 45:   209 Killed                  big 150 150 60 > /dev/null
grow rc=0
  208 small           62024
[  174.016373] Memory cgroup out of memory: Killed process 209 (big) total-vm:154452kB, anon-rss:153600kB, file-rss:0kB, shmem-rss:512kB, UID:0 pgtables:340kB oom_score_adj:0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), cgroup v2 `memory.max` 300M, no swap

### Launch

#### Format

predict-output

#### Stem

Three processes share a cgroup with `memory.max = 300M` and no swap;
`grow` makes the allocation that fails. With the sysctl below set, which
process does the OOM killer kill?

#### Code

```
# echo 1 > /proc/sys/vm/oom_kill_allocating_task
small 60 60 60 > /dev/null &    # touch 60 MiB, then hold it
big 150 150 60 > /dev/null &    # touch 150 MiB, then hold it
sleep 10
grow 120 120 5                  # touch 120 MiB
```

#### Options

- A) `grow`, because it made the failing allocation and the knob targets it
- B) None of them: `grow`'s allocation returns ENOMEM and the job carries on
- C) `small`, being the most recently created task in the memory cgroup
- D) `big`, since a memory cgroup OOM still picks the highest-badness task

#### Answer

D

#### Why not

- A) The intuitive reading of the knob — true only for a global OOM.
- B) Page-fault allocations in a full cgroup invoke the killer; they do not
  fail with ENOMEM.
- C) Recency plays no role in victim selection.

## linux-L3-03-oom-killer-q23

```yaml
id: linux-L3-03-oom-killer-q23
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "The storm has passed"
intent: [polish]
format: read-the-output
difficulty: 3
variant-of: linux-L3-03-oom-killer-q03
tags: [psi, memory-pressure, cgroup-v2]
source: https://docs.kernel.org/accounting/psi.html
last-verified: 2026-09-26
status: verified
```

### Stem

A watchdog reads the `etl` cgroup's pressure file a while after its throttled
job was stopped. Is the cgroup stalling now?

### Output

```
$ cat /sys/fs/cgroup/etl/memory.pressure
some avg10=0.23 avg60=6.24 avg300=2.92 total=10703101
full avg10=0.23 avg60=6.24 avg300=2.92 total=10702713
```

### Options

- A) No: `avg10` is near zero; the minute and five-minute averages lag behind
- B) Yes: `total` is over ten million, so stalls are still accumulating now
- C) Yes: `avg60` at 6.24 means stalls for 6.24 s out of the last minute alone
- D) No: `full` equals `some`, which means the tasks in it have all exited

### Answer

A

### Why

The averages are decaying windows: `avg10` reflects the last ten seconds and
has fallen to 0.23, while `avg60`/`avg300` still carry the earlier stall.
`total` is a cumulative microsecond counter that never goes down.

### Why not

- B) `total` only grows; read its change over time, not its size.
- C) The averages are percentages of time, not seconds.
- D) `some` ≈ `full` means one task dominated, not that tasks exited.

### Handle

Recent pressure is avg10; total only ever grows.

### Verified-output

```
$ cat /sys/fs/cgroup/etl/memory.pressure
some avg10=0.23 avg60=6.24 avg300=2.92 total=10703101
full avg10=0.23 avg60=6.24 avg300=2.92 total=10702713
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), read after the throttled job was stopped

### Launch

#### Format

debug-snippet

#### Stem

A watchdog reads the `etl` cgroup's pressure file a while after its
throttled job was stopped. Is the cgroup stalling now?

#### Code

```
$ cat /sys/fs/cgroup/etl/memory.pressure
some avg10=0.23 avg60=6.24 avg300=2.92 total=10703101
full avg10=0.23 avg60=6.24 avg300=2.92 total=10702713
```

#### Options

- A) No: `avg10` is near zero; the minute and five-minute averages lag behind
- B) Yes: `total` is over ten million, so stalls are still accumulating now
- C) Yes: `avg60` at 6.24 means stalls for 6.24 s out of the last minute alone
- D) No: `full` equals `some`, which means the tasks in it have all exited

#### Answer

A

#### Why not

- B) `total` only grows; read its change over time, not its size.
- C) The averages are percentages of time, not seconds.
- D) `some` ≈ `full` means one task dominated, not that tasks exited.

## linux-L3-03-oom-killer-q24

```yaml
id: linux-L3-03-oom-killer-q24
skill: linux
level: L3
lesson: linux-L3-03-oom-killer
title: "Halfway to volunteer"
intent: [refresh, polish]
format: trace-state
difficulty: 4
variant-of: linux-L3-03-oom-killer-q13
tags: [oom-score, oom-score-adj, proc]
source: https://github.com/torvalds/linux/blob/v6.8/fs/proc/base.c
last-verified: 2026-09-26
status: verified
```

### Stem

Same 512 MiB process on the same host. What does the `?` cell hold?

### Code

```
for a in 0 500 -500 1000 -1000; do echo $a > /proc/$P/oom_score_adj; echo "adj=$a oom_score=$(cat /proc/$P/oom_score)"; done
```

### Frames

| step | oom_score_adj | oom_score |
| --- | :---: | :---: |
| 1 | 0 | 754 |
| 2 | 500 | ? |
| 3 | 1000 | 1420 |

### Answer

`1087` (accepted: any value from 1080 to 1095)

### Why

Each +500 of `oom_score_adj` adds half the machine's memory to the badness,
and the reported score is scaled by 2/3: 754 + 500 × 2/3 ≈ 1087. The steps
are even because the adjustment is linear in the badness.

### Handle

Each adj point shifts the score by two thirds.

### Verified-output

```
# for a in 0 500 -500 1000 -1000; do echo $a > /proc/$P/oom_score_adj; echo "adj=$a oom_score=$(cat /proc/$P/oom_score)"; done
adj=0 oom_score=754
adj=500 oom_score=1087
adj=-500 oom_score=421
adj=1000 oom_score=1420
adj=-1000 oom_score=0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), MemTotal 4005556 kB, no swap

### Launch

#### Format

predict-output

#### Stem

A process holds 512 MiB resident on a 3.8 GiB host with no swap. You step
its `oom_score_adj`; what is the missing `oom_score`?

#### Code

```
# for a in 0 500 1000; do echo $a > /proc/$P/oom_score_adj; echo "adj=$a oom_score=$(cat /proc/$P/oom_score)"; done
adj=0 oom_score=754
adj=500 oom_score=?
adj=1000 oom_score=1420
```

#### Options

- A) `1254`
- B) `1087`
- C) `1131`
- D) `754`

#### Answer

B

#### Why not

- A) Adds the adj straight onto the score; the adj is added to the badness,
  which is scaled by 2/3 on the way out.
- C) Treats the adj as a percentage multiplier (754 × 1.5); it adds a share
  of memory instead.
- D) Assumes the file ignores the adj until a kill; the score moves with
  every adj value, as the 1420 at adj 1000 shows.
