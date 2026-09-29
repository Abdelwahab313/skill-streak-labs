---
lesson: linux-L4-03-perf-tracing
title: "perf & tracing (ftrace, eBPF basics)"
skill: linux
track: cpu-process
level: L4
status: verified
version-pin: "Linux kernel 6.x"
question-count: 23
schema: 2
updated: 2026-09-26
---

## linux-L4-03-perf-tracing-q01

```yaml
id: linux-L4-03-perf-tracing-q01
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: mcq
difficulty: 4
tags: [perf-record, sampling, profiling]
source: https://man7.org/linux/man-pages/man1/perf-record.1.html
last-verified: 2026-09-26
status: verified
title: Snapshots, not a diary
intent: [learn, refresh]
```

### Stem

How does `perf record` obtain the data behind a CPU profile?

### Options

- A) It instruments every function's entry and exit with trampolines,
  logging exact call counts and durations
- B) It replays the program in a lightweight emulator that counts each
  instruction as it is executed
- C) It samples: at a recurring event it records the instruction
  pointer and, with `-g`, the stack
- D) It parses the scheduler's context-switch log and credits each CPU
  slice to the function named in `comm`

### Answer

C

### Why

perf is a *sampling* profiler: the PMU (or a software clock) raises an
interrupt every N occurrences of the sampled event and perf records
where the CPU was. Costs stay low and unmodified binaries work, but the
result is statistical — rare-but-slow paths need enough samples, and
work shorter than the sampling interval can be missed entirely.

### Why not

- A) Entry/exit instrumentation is *tracing* — ftrace's function graph
  or uprobes do that, at far higher overhead.
- B) Emulation-based counting (à la valgrind/callgrind) is orders of
  magnitude slower and is not perf's model.
- D) Scheduler data says which *task* ran, never which function; comm
  is just the process name.

### Handle

perf record samples where the CPU is; it does not trace.

## linux-L4-03-perf-tracing-q02

```yaml
id: linux-L4-03-perf-tracing-q02
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: what-breaks
difficulty: 5
tags: [off-cpu, sampling-blindspot, latency-analysis]
source: https://www.brendangregg.com/offcpuanalysis.html
last-verified: 2026-09-26
status: verified
title: Slow, but not busy
intent: [refresh, polish]
trap: true
```

### Stem

A request-serving process has p99 latency of 3 s. You run
`perf record -g -p <pid> -- sleep 60` during the problem window, and the
report shows the process collecting under 2% of the samples, spread
thinly over its normal code paths. What does this tell you?

### Scenario

CPU-cycle sampling at default settings; the host itself is mostly idle.

### Options

- A) The latency is off-CPU time: the slow seconds are spent blocked,
  which cycle sampling cannot see
- B) The sampling frequency was too low to catch the process; a higher
  `-F` will reveal the hot function
- C) The kernel hides the process's samples for security reasons, and
  running perf as root restores them
- D) perf attached to the wrong PID, since a process this slow would
  otherwise dominate any CPU profile

### Answer

A

### Why

Cycle sampling only fires while the task is *on* a CPU. A process that
is slow because it waits — on a mutex, a database, a disk — is invisible
to it almost by definition: few samples, boring stacks, idle host. The
question "where does wall-clock time go?" needs off-CPU tooling:
tracing scheduler switches (`perf sched`, sched tracepoints) or eBPF
off-CPU profiling that timestamps block/wake pairs. Distinguishing
on-CPU from off-CPU problems *before* profiling is the single biggest
time-saver in latency work.

### Why not

- B) Higher frequency multiplies samples of the same on-CPU 2%; it adds
  nothing where the task simply is not running.
- C) Permission problems produce errors or kernel-symbol gaps, not a
  quiet, plausible-looking profile.
- D) Wall-clock latency implies nothing about CPU consumption — that
  assumption is precisely the trap this scenario demonstrates.

### Handle

CPU profiles cannot see time spent waiting.

## linux-L4-03-perf-tracing-q03

```yaml
id: linux-L4-03-perf-tracing-q03
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: command-recall
difficulty: 4
tags: [perf-record, call-graphs, profiling]
source: https://man7.org/linux/man-pages/man1/perf-record.1.html
last-verified: 2026-09-26
status: verified
title: Thirty seconds, everywhere
intent: [learn, refresh]
```

### Stem

Which command profiles the whole system for 30 seconds, with call-stack
capture, sampling at 99 Hz — the standard prelude to building a flame
graph?

### Answer

`perf record -F 99 -a -g -- sleep 30` (then `perf script` feeds the
flame-graph tools; `perf report` browses it directly)

### Why

`-a` profiles all CPUs, `-g` records call graphs (without it you get
leaf functions with no ancestry), `-F 99` sets the sampling rate, and
the `sleep 30` child bounds the duration. The data lands in `perf.data`
for later analysis.

### Handle

-F rate, -a all CPUs, -g stacks, sleep bounds it.

## linux-L4-03-perf-tracing-q04

```yaml
id: linux-L4-03-perf-tracing-q04
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: mcq
difficulty: 4
tags: [flame-graphs, visualization]
source: https://www.brendangregg.com/flamegraphs.html
last-verified: 2026-09-26
status: verified
title: Wide is not long
intent: [learn, refresh]
variant-of: linux-L4-03-perf-tracing-q18
```

### Stem

In a CPU flame graph, what does the *width* of a frame represent?

### Options

- A) The wall-clock duration of that function's single longest
  invocation during the profile
- B) The share of samples with that function on-CPU, itself or via its
  children: its share of CPU time
- C) The number of distinct call sites from which the function was
  invoked during the recording
- D) Elapsed time flowing left to right, so wider frames are functions
  that ran later and for longer

### Answer

B

### Why

Frame width is proportional to how many samples contained that frame,
which estimates its share of CPU time (self plus everything it called);
the widest towers are where optimization pays. The x-axis is *not*
time — stacks are merged and sorted (typically alphabetically), so
left/right position carries no temporal meaning.

### Why not

- A) Individual invocation durations are invisible to sampling; only
  aggregate sample counts exist.
- C) Call-site fan-in shows as a frame appearing above several parents,
  not as width.
- D) Reading the x-axis as a timeline is the most common flame-graph
  misreading; that view exists separately as a "flame chart".

### Handle

Width is share of samples; the x-axis is not time.

## linux-L4-03-perf-tracing-q05

```yaml
id: linux-L4-03-perf-tracing-q05
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: critique
difficulty: 5
tags: [perf-stat, ipc, memory-bound]
source: https://www.brendangregg.com/blog/2017-05-09/cpu-utilization-is-wrong.html
last-verified: 2026-09-26
status: verified
title: A busy core doing nothing
intent: [refresh, polish]
trap: true
```

### Stem

A job top shows at 100% CPU gets `perf stat`: 41.2 G cycles, 10.4 G
instructions (0.25 insn per cycle), 60.5% of cache references missed.
Which colleague's explanation is conceptually wrong?

### Explanations

- A) "100% in top only means the thread was on a CPU. At 0.25 IPC most of
  those cycles are stalls, not retired work."
- B) "With 60% of cache references missing, the loop is waiting on
  memory; a cache-friendly data layout could raise IPC without changing
  the algorithm."
- C) "0.25 IPC means the core is only a quarter busy, so there is room
  to run a second job on the same core at no cost."

### Answer

C

### Why

IPC measures work retired per cycle, not how much of the core is
occupied: at 0.25 the core is fully occupied, mostly stalled waiting for
data. A modern core can retire several instructions per cycle, so 0.25
with a ~60% miss ratio is the signature of a memory-latency-bound loop
(pointer chasing, cache-hostile layout); the payoff is locality, not
arithmetic tuning. A second job would compete for the same caches.

### Handle

Low IPC is stalls on a busy core, not spare capacity.

### Launch

#### Format

mcq

#### Stem

A job top shows at 100% CPU gets `perf stat`: 41.2 G cycles, 10.4 G
instructions (0.25 insn per cycle), 60.5% of cache references missed.
Which colleague's explanation is conceptually wrong?

#### Options

- A) 100% in top only means the thread was on a CPU; at 0.25 IPC most of those cycles are stalls, not work
- B) With 60% of cache references missing, the loop waits on memory; a cache-friendly layout could raise IPC
- C) A 4-wide core can retire four instructions per cycle, so 0.25 IPC is about 6% of its top rate
- D) 0.25 IPC means the core is only a quarter busy, so a second job could share that core at no cost

#### Answer

D

#### Why not

- A) Correct: %CPU counts non-idle time, and stalled cycles are non-idle;
  low IPC shows most of them retired nothing.
- B) Correct: a high miss ratio with low IPC is the signature of a
  memory-bound loop, and locality is the lever.
- C) Correct: IPC is judged against the core's width; 0.25 of a possible
  4.0 is a small fraction of its top speed.

## linux-L4-03-perf-tracing-q06

```yaml
id: linux-L4-03-perf-tracing-q06
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: fill-blank
difficulty: 4
tags: [perf-record, sampling-frequency]
source: https://man7.org/linux/man-pages/man1/perf-record.1.html
last-verified: 2026-09-26
status: verified
title: Samples per second
intent: [refresh]
variant-of: linux-L4-03-perf-tracing-q03
```

### Stem

Fill the single missing flag letter: sample all CPUs at 99 hertz with
call graphs for 30 seconds.

### Code

```console
$ perf record -____ 99 -a -g -- sleep 30
```

### Answer

`F`

### Why

`-F` sets the sampling *frequency* (samples per second, adaptively
adjusting the event period); its sibling `-c` sets a fixed event
*count* per sample instead. Frequency mode is what you want for
profiles with predictable overhead and enough samples on both busy and
quiet CPUs.

### Handle

-F is samples per second; -c is events per sample.

## linux-L4-03-perf-tracing-q07

```yaml
id: linux-L4-03-perf-tracing-q07
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: mcq
difficulty: 4
tags: [sampling-frequency, lockstep, profiling]
source: https://www.brendangregg.com/FlameGraphs/cpuflamegraphs.html
last-verified: 2026-09-26
status: verified
title: Why not a round hundred
intent: [refresh, polish]
```

### Stem

Profiling recipes conventionally sample at 99 Hz rather than a round
100 Hz. What is the reason?

### Options

- A) To avoid lockstep with periodic activity: a matching rate keeps
  catching the same phase and biases the profile
- B) PMU hardware cannot divide clock frequencies by even numbers, so
  odd sampling rates are the only accurate ones
- C) 99 Hz keeps overhead under the kernel's fixed 1% profiling budget,
  which 100 Hz would exceed and get throttled
- D) The perf tool reserves every multiple of 10 Hz for its own internal
  bookkeeping and housekeeping events

### Answer

A

### Why

Plenty of system activity is aligned to round frequencies (timer ticks,
100 Hz/250 Hz kernels, periodic jobs). A profiler sampling in lockstep
with such activity samples the same phase of it every time —
systematically over- or under-representing it. 99 Hz drifts relative to
those cycles, spreading samples across phases; the same reasoning gives
49 or 999 for other budgets.

### Why not

- B) PMUs count events with arbitrary periods; parity of the rate is
  meaningless to hardware.
- C) No fixed 1% budget exists; overhead scales smoothly with rate, and
  100 vs 99 differs by 1%.
- D) perf reserves no frequencies; round numbers work fine, just with
  aliasing risk.

### Handle

Odd rates avoid sampling in lockstep with timers.

## linux-L4-03-perf-tracing-q08

```yaml
id: linux-L4-03-perf-tracing-q08
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: fill-blank
difficulty: 4
tags: [ftrace, tracefs, function-graph]
source: https://docs.kernel.org/trace/ftrace.html
last-verified: 2026-09-26
status: verified
title: Pick a tracer
intent: [learn, refresh]
variant-of: linux-L4-03-perf-tracing-q14
```

### Stem

Fill the blank to switch ftrace to the tracer that records kernel
function entries *and* exits with durations, then watch it live.

### Code

```console
# cd /sys/kernel/tracing
# echo function_graph > ____
# cat trace_pipe
```

### Answer

`current_tracer`

### Why

ftrace is driven through tracefs at `/sys/kernel/tracing`: writing a
tracer name into `current_tracer` activates it (the default is `nop`),
and `function_graph` traces "both entry and exit of the functions" with
per-call durations (the plain `function` tracer logs entries only).
`trace_pipe` streams events as they arrive; `available_tracers` lists
what the kernel offers.

### Verified-output
```console
# cat /sys/kernel/tracing/current_tracer
nop
# cat /sys/kernel/tracing/available_tracers
timerlat osnoise hwlat blk function_graph wakeup_dl wakeup_rt wakeup function nop
```

Lima VM k6 host (Ubuntu 24.04), tracefs at /sys/kernel/tracing, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

current_tracer picks the tracer; nop is the default.

## linux-L4-03-perf-tracing-q09

```yaml
id: linux-L4-03-perf-tracing-q09
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: mcq
difficulty: 4
tags: [tracepoints, kprobes, instrumentation]
source: https://bpftrace.org/docs/release_027/language
last-verified: 2026-09-26
status: verified
title: Stable hooks, sharp hooks
intent: [refresh, polish]
```

### Stem

When writing a tracing one-liner, what do you trade off by attaching to
a kprobe on a kernel function instead of a tracepoint?

### Options

- A) Kprobes require rebooting into an instrumented kernel, while
  tracepoints attach to the running kernel
- B) Kprobes can observe only a function's arguments, while tracepoints
  can also read its return values
- C) Stability: tracepoints have defined fields; kprobes hook
  functions that may change in any release
- D) Performance only: both see the same events, but the kprobe path
  costs an order of magnitude more

### Answer

C

### Why

Tracepoints are placed in the source by maintainers with declared,
introspectable fields (`/sys/kernel/tracing/events/...`), so scripts
using them tend to survive upgrades. A kprobe can hook nearly any
kernel symbol — vastly more coverage — but it is dynamic patching of an
implementation detail: functions get renamed, inlined, or re-signatured
without notice. Rule of thumb for bpftrace/perf probes: prefer a
tracepoint when one exists, reach for kprobes when it does not.

### Why not

- A) Both attach at runtime to a stock kernel; that is the point of
  dynamic tracing.
- B) Return values are the job of *kretprobes*, and many tracepoints
  expose result fields; the split is not argument-vs-return.
- D) They do not see the same events — a kprobe reaches functions no
  tracepoint covers; the decisive difference is interface stability.

### Handle

Prefer tracepoints; kprobes hook internals that move.

## linux-L4-03-perf-tracing-q10

```yaml
id: linux-L4-03-perf-tracing-q10
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: predict-run
difficulty: 4
tags: [bpftrace, one-liners, syscall-tracing]
source: https://bpftrace.org/docs/release_027/language
last-verified: 2026-09-26
status: verified
title: Counts on the way out
intent: [learn]
```

### Stem

This bpftrace one-liner runs for a while and is stopped with Ctrl+C.
What appears on the terminal at that moment?

### Code

```console
# bpftrace -e 'tracepoint:syscalls:sys_enter_openat { @[comm] = count(); }'
Attaching 1 probe...
^C
```

### Options

- A) Nothing: maps are discarded unless the script has an explicit
  `END { print(@); }` block
- B) A table of process names, each with the number of `openat` calls
  made while attached
- C) One line per `openat` call, flushed on exit because the buffer
  drains only at the end
- D) A single total of all `openat` calls, since string-keyed maps
  collapse into a sum

### Answer

B

### Why

`@[comm] = count()` builds a map keyed by process name whose values
count probe firings, and "by default when a bpftrace program exits it
will print all maps" (bpftrace language reference). Only counters cross
to user space, which keeps per-event cost tiny — the template for most
eBPF one-liners.

### Why not

- A) Auto-printing needs no END block; an END block that `clear()`s a
  map is how you suppress it.
- C) Per-event lines require an explicit `printf` in the action; none
  exists here.
- D) Map keys are preserved on printing; nothing collapses distinct
  comms into one total.

### Verified-output
```console
# timeout -s INT 3 bpftrace -e 'tracepoint:syscalls:sys_enter_openat { @[comm] = count(); }'
Attaching 1 probe...


@[bash]: 1
@[ls]: 34
@[sleep]: 60
```

`timeout -s INT` stands in for Ctrl+C; a short `sleep`/`ls` burst ran
alongside so the map has entries.

Lima VM k6 host (Ubuntu 24.04), bpftrace 0.20.2, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

bpftrace prints every map when it exits.

### Launch

#### Format

predict-output

#### Stem

This bpftrace one-liner runs for a while and is stopped with Ctrl+C.
What appears on the terminal at that moment?

#### Code

```console
# bpftrace -e 'tracepoint:syscalls:sys_enter_openat { @[comm] = count(); }'
Attaching 1 probe...
^C
```

#### Options

- A) Nothing: maps are discarded unless the script has an explicit `END { print(@); }` block
- B) A table of process names, each with the number of `openat` calls made while attached
- C) One line per `openat` call, flushed on exit because the buffer drains only at the end
- D) A single total of all `openat` calls, since string-keyed maps collapse into a sum

#### Answer

B

#### Why not

- A) Auto-printing needs no END block; an END block that `clear()`s a
  map is how you suppress it.
- C) Per-event lines require an explicit `printf` in the action; none
  exists here.
- D) Map keys are preserved on printing; nothing collapses distinct
  comms into one total.

## linux-L4-03-perf-tracing-q11

```yaml
id: linux-L4-03-perf-tracing-q11
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: debug-snippet
difficulty: 5
tags: [flame-graphs, frame-pointers, stack-unwinding]
source: https://man7.org/linux/man-pages/man1/perf-record.1.html
last-verified: 2026-09-26
status: verified
title: Stacks with missing floors
intent: [refresh, polish]
trap: true
```

### Stem

A flame graph from `perf record -g` of a production binary has broken
stacks: callers are missing, and on x86-64 hosts whole towers read
`[unknown]`. What is the usual cause?

### Code

```console
$ perf record -F 99 -g -p 3127 -- sleep 30
$ perf script | ./stackcollapse-perf.pl | ./flamegraph.pl > out.svg
```

### Options

- A) 99 Hz is too coarse for this binary, so perf interpolates missing
  frames and labels the guesses
- B) The stacks exceed perf's default depth limit, and every frame past
  it is replaced by a placeholder
- C) The SVG generator cannot render C++ template brackets in symbol
  names, so it blanks those frames out
- D) The binary was built without frame pointers, so perf's default
  unwinder cannot walk the stack

### Answer

D

### Why

perf's default user-space unwinder walks the frame-pointer chain;
perf-record(1) warns that with `-fomit-frame-pointer` builds "using the
'fp' method will produce bogus call graphs". Callers vanish or become
`[unknown]`. Fixes: `--call-graph dwarf` (heavier, copies stack dumps),
`lbr` on supported Intel CPUs, or rebuilding with
`-fno-omit-frame-pointer`.

### Why not

- A) Sampling rate affects sample *count*; perf never invents or
  interpolates frames.
- B) Depth limits truncate at the top; they do not turn resolvable
  frames into placeholders.
- C) flamegraph.pl escapes symbol text fine; mangled C++ shows as
  mangled names, not blanks.

### Verified-output
```console
$ perf record -o nofp.data -F 99 -e cpu-clock -g -- ./burn-nofp
$ perf report -i nofp.data --stdio --no-children | grep -v '^#' | grep -v '^$'
    25.06%  burn-nofp  burn-nofp      [.] parse
            |
            ---parse
               handle
               __libc_start_main
               _start
$ perf record -o dw.data -F 99 -e cpu-clock --call-graph dwarf -- ./burn-nofp
$ perf report -i dw.data --stdio --no-children | grep -v '^#' | grep -v '^$'
    22.07%  burn-nofp  burn-nofp      [.] parse
            |
            ---parse
               handle
               main
               0xe5c8dd1684c3
               __libc_start_main
               _start
```

`burn-nofp` is the q13 program built with `gcc -O2 -fomit-frame-pointer`;
the checksum entries are trimmed. On this arm64 host the fp walk silently
drops `main`; DWARF unwinding restores it. `cpu-clock` replaces the
default `cycles` event, which reads `<not supported>` in this VM.
`burn.c` (reconstructed for this run): `main` loops 400,000 times over
`handle`, which does `return checksum(parse(x));` — `parse` is a 2,000-step
multiply loop, `checksum` a 6,000-step xor-multiply loop, all `noinline`.

Lima VM k6 host (Ubuntu 24.04), perf 6.8.12 (linux-tools-6.8.0-134), gcc 13.3, kernel 6.8.0-134-generic (Lima VM k6) (aarch64; re-verify the `[unknown]` form on
x86-64)

### Handle

No frame pointers, no fp unwinding; use DWARF.

## linux-L4-03-perf-tracing-q12

```yaml
id: linux-L4-03-perf-tracing-q12
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: fill-blank
difficulty: 4
tags: [perf-stat, ipc, counters]
source: https://man7.org/linux/man-pages/man1/perf-stat.1.html
last-verified: 2026-09-26
status: verified
title: Two per tick
intent: [learn, refresh]
```

### Stem

A `perf stat` run counts 4,000,000,000 cycles and 8,000,000,000
instructions. Fill in the `insn per cycle` value perf annotates.

### Code

```text
insn per cycle = instructions / cycles = 8,000,000,000 / 4,000,000,000 = ____
```

### Answer

`2.00` (accepted: `2`)

### Why

IPC = instructions retired ÷ cycles. perf annotates the raw counts with
it because it is the quickest health read of a core: superscalar CPUs
can retire ~4+ per cycle, so ~2 is decent throughput, while well under
1 flags stalls (memory, branches) worth chasing with more specific
events.

### Handle

IPC is instructions over cycles; under 1 means stalls.

## linux-L4-03-perf-tracing-q13

```yaml
id: linux-L4-03-perf-tracing-q13
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: min-edit
difficulty: 4
tags: [perf-record, call-graphs, profiling]
source: https://man7.org/linux/man-pages/man1/perf-record.1.html
last-verified: 2026-09-26
status: verified
title: Leaves without branches
intent: [refresh, polish]
```

### Stem

This profile names the hot functions but not who called them. Minimal
edit to the `perf record` command so the report shows call chains?

### Code

```console
$ perf record -o nog.data -F 99 -e cpu-clock -- ./burn-fp
$ perf report -i nog.data --stdio | grep -v '^#' | grep -v '^$' | head -8
    79.72%  burn-fp  burn-fp        [.] checksum
    20.28%  burn-fp  burn-fp        [.] parse
```

### Expected

Each symbol followed by its call chain, e.g. `parse` ← `handle` ←
`main`.

### Answer

Add `-g`: `perf record -o nog.data -F 99 -e cpu-clock -g -- ./burn-fp`
(accepted: `--call-graph fp` or `--call-graph dwarf` in place of `-g`)

### Why

perf-record(1): `-g` "enables call-graph (stack chain/backtrace)
recording". Without it each sample stores only the instruction pointer,
so perf can say *where* time went but not *through which callers* —
which is what you need when the hot function is a shared helper.

### Verified-output
```console
$ perf record -o g.data -F 99 -e cpu-clock -g -- ./burn-fp
$ perf report -i g.data --stdio --no-children | grep -v '^$' | head -30
    77.26%  burn-fp  burn-fp        [.] checksum
            |
            ---checksum
               main
               0xeb0b15c484c4
               __libc_start_main
               _start
    22.74%  burn-fp  burn-fp        [.] parse
            |
            ---parse
               handle
               main
               0xeb0b15c484c4
               __libc_start_main
               _start
```

The `#` header block (11 lines) is trimmed from the top of the output.
`burn-fp`: the program below built with `-O2 -fno-omit-frame-pointer`.
`cpu-clock` because hardware `cycles` is not supported in this VM.
`burn.c` (reconstructed for this run): `main` loops 400,000 times over
`handle`, which does `return checksum(parse(x));` — `parse` is a 2,000-step
multiply loop, `checksum` a 6,000-step xor-multiply loop, all `noinline`.

Lima VM k6 host (Ubuntu 24.04), perf 6.8.12 (linux-tools-6.8.0-134), gcc 13.3, kernel 6.8.0-134-generic (Lima VM k6) (aarch64)

### Handle

Without -g, perf records where, not who called.

### Launch

#### Format

fill-blank

#### Stem

This profile names the hot functions but not who called them. Fill in the
flag that makes the re-run's report show call chains.

#### Code

```console
$ perf record -o nog.data -F 99 -e cpu-clock -- ./burn-fp
$ perf report -i nog.data --stdio | grep -v '^#' | grep -v '^$' | head -8
    79.72%  burn-fp  burn-fp        [.] checksum
    20.28%  burn-fp  burn-fp        [.] parse
$ perf record -o g.data -F 99 -e cpu-clock ____ -- ./burn-fp    # re-run
```

#### Answer

`-g` (accepted: `--call-graph fp`, `--call-graph dwarf`)

## linux-L4-03-perf-tracing-q14

```yaml
id: linux-L4-03-perf-tracing-q14
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: tap-line
difficulty: 4
tags: [ftrace, function-graph, set-graph-function]
source: https://docs.kernel.org/trace/ftrace.html
last-verified: 2026-09-26
status: verified
title: A graph with one node
intent: [refresh, polish]
trap: true
```

### Stem

This script should show `vfs_fstat` and every kernel function it calls,
with durations. The trace shows only bare `vfs_fstat();` lines. Tap the
line at fault.

### Code

```bash
#!/bin/bash
# show vfs_fstat and everything it calls, with durations
cd /sys/kernel/tracing
echo vfs_fstat > set_ftrace_filter
echo function_graph > current_tracer
echo 1 > tracing_on
sleep 0.3
echo 0 > tracing_on
cat trace
```

### Bug

`set_ftrace_filter` limits tracing to `vfs_fstat` itself; the graph
tracer needs `set_graph_function` to include its callees.

### Answer

4

### Why

`set_ftrace_filter` restricts *which functions are traced*, so the graph
tracer records `vfs_fstat` alone, as a leaf. `set_graph_function` makes
the graph tracer "only trace these functions and the functions that
they call" (ftrace docs) — the call tree the author wanted.

### Why not

- Line 5: `function_graph` is the right tracer for entry, exit and
  durations.
- Line 6: `tracing_on` gates writes to the ring buffer; toggling it is
  correct.
- Line 9: reading `trace` after stopping is fine for a snapshot.

### Verified-output
```console
### A: set_ftrace_filter
 0)   3.959 us    |  vfs_fstat();
 0)   0.542 us    |  vfs_fstat();
 0)   0.583 us    |  vfs_fstat();
 0)   0.459 us    |  vfs_fstat();
### B: set_graph_function
 0)               |  vfs_fstat() {
 0)               |    __fdget_raw() {
 0)   0.167 us    |      __fget_light();
 0)   0.416 us    |    }
 0)               |    vfs_getattr() {
 0)   0.084 us    |      make_vfsuid();
```

Both runs: the script above (A), and the same with line 4 writing
`set_graph_function` (B), while a `cat` loop called `fstat`; `trace`
filtered of comments, first rows only.

Lima VM k6 host (Ubuntu 24.04), tracefs, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

set_graph_function gives the call tree; set_ftrace_filter gives one line.

### Launch

#### Format

debug-snippet

#### Stem

This script should show `vfs_fstat` and every kernel function it calls,
with durations. The trace shows only bare `vfs_fstat();` lines. What is the
fault?

#### Code

```bash
#!/bin/bash
# show vfs_fstat and everything it calls, with durations
cd /sys/kernel/tracing
echo vfs_fstat > set_ftrace_filter
echo function_graph > current_tracer
echo 1 > tracing_on
sleep 0.3
echo 0 > tracing_on
cat trace
```

#### Options

- A) Line 5: `function_graph` logs entries alone; callees need the plain `function` tracer
- B) Line 4: `set_ftrace_filter` traces `vfs_fstat` alone; `set_graph_function` adds callees
- C) Line 6: `tracing_on` must be set before the tracer is chosen, or the graph starts empty
- D) Line 9: `cat trace` keeps top-level calls only; `trace_pipe` would show nested callees

#### Answer

B

#### Why not

- A) `function_graph` traces entry and exit with durations; the plain
  `function` tracer is the one that logs entries only.
- C) The same order produced the full call tree once only line 4 changed,
  so toggling `tracing_on` after choosing the tracer is correct.
- D) The fixed run read the same `trace` file and showed nested callees;
  the file is not what drops them.

## linux-L4-03-perf-tracing-q15

```yaml
id: linux-L4-03-perf-tracing-q15
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: make-it-break
difficulty: 4
tags: [bpftrace, comm, task-comm-len]
source: https://man7.org/linux/man-pages/man5/proc_pid_comm.5.html
last-verified: 2026-09-26
status: verified
title: Names cut at fifteen
intent: [refresh, polish]
trap: true
```

### Stem

This helper counts sleeps made by one service. Name a service binary for
which it reports zero even while the service sleeps constantly.

### Code

```bash
#!/bin/bash
# count sleeps made by one service: ./naps.sh <binary-name>
bpftrace -e "tracepoint:syscalls:sys_enter_clock_nanosleep
  /comm == \"$1\"/ { @naps = count(); }"
```

### Goal

Wrong result: `@naps` stays 0 while the named service is calling
`clock_nanosleep`.

### Answer

Accept any executable name longer than 15 characters, e.g.
`payment-reconciler`, `inventory-sync-worker`, `metrics-exporter-v2`.

### Why

A task's `comm` is truncated: "Strings longer than TASK_COMM_LEN (16)
characters (including the terminating null byte) are silently
truncated" (proc_pid_comm(5)). `payment-reconciler` runs as
`payment-reconci`, so the string comparison never matches. Filter on
the truncated name, on `pid`, or on `cgroup`.

### Verified-output
```console
Attaching 3 probes...


@full: 0
@truncated: 3
$ cat /proc/<pid>/comm
payment-reconci
```

Probe: one filter on `"payment-reconciler"` (`@full`), one on
`"payment-reconci"` (`@truncated`), both `sum()` maps zeroed in `BEGIN`,
while a copy of `sleep` named `payment-reconciler` slept three times.

Lima VM k6 host (Ubuntu 24.04), bpftrace 0.20.2, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

comm holds 15 characters; longer names never match.

### Launch

#### Format

debug-snippet

#### Stem

This helper counts sleeps made by one service. For which service binary does
it report zero even while the service sleeps constantly?

#### Code

```bash
#!/bin/bash
# count sleeps made by one service: ./naps.sh <binary-name>
bpftrace -e "tracepoint:syscalls:sys_enter_clock_nanosleep
  /comm == \"$1\"/ { @naps = count(); }"
```

#### Options

- A) `payment-reconci`: at 15 characters, the terminating null pushes its last letter out
- B) `sleep-copy`: a renamed copy of `sleep`, whose comm still reads the original `sleep`
- C) `payment-reconciler`: past 15 characters, comm keeps only the first 15, so no match
- D) `pay-recon`: bpftrace parses the hyphen inside the interpolated string as a minus

#### Answer

C

#### Why not

- A) Fifteen characters plus the null byte fit TASK_COMM_LEN (16); a
  filter on `payment-reconci` counted all three sleeps.
- B) comm comes from the name the binary was run as: a renamed copy of
  `sleep` showed its own (truncated) name in `/proc/<pid>/comm`.
- D) The name sits inside a string literal; the hyphenated filter on
  `payment-reconci` matched without trouble.

## linux-L4-03-perf-tracing-q16

```yaml
id: linux-L4-03-perf-tracing-q16
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: trace-state
difficulty: 4
tags: [bpftrace, maps, latency-tracing]
source: https://bpftrace.org/docs/release_027/language
last-verified: 2026-09-26
status: verified
title: Who is still asleep
intent: [learn, polish]
```

### Stem

Two `napper` processes start sleeping together: A for 0.5 s, B for 4 s.
Trace the map. Which keys are in `@start` after A's exit fires?

### Code

```text
tracepoint:syscalls:sys_enter_clock_nanosleep /comm == "napper"/ {
  @start[tid] = nsecs;
}
tracepoint:syscalls:sys_exit_clock_nanosleep /@start[tid]/ {
  @done = count();
  delete(@start[tid]);
}
```

### Frames

| Time | Event | Keys in `@start` | `@done` |
| --- | --- | --- | --- |
| 0.0 s | A and B enter | A, B | 0 |
| 0.5 s | A exits | ? | 1 |
| 1.8 s | Ctrl+C | printed at exit | 1 |

### Answer

`B` (only B's tid)

### Why

Entry stores a timestamp per thread; exit consumes it and deletes the
key, so the map holds exactly the threads currently inside the syscall.
At Ctrl+C bpftrace prints every map, and B's entry is still there — the
standard way in-flight operations show up in such tools.

### Verified-output
```console
Attaching 2 probes...


@done: 1
@start[17742]: 1335977804011
```

Probe: the program above under `timeout -s INT 3`, with `./napper 0.5 &
./napper 4 &` started 1.2 s in (`napper` is a copy of `sleep`). The key
is B's tid (17742, B's PID as printed by the launching shell).

Lima VM k6 host (Ubuntu 24.04), bpftrace 0.20.2, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

The start map holds exactly the operations still in flight.

### Launch

#### Format

predict-output

#### Stem

Two `napper` processes start sleeping together: A for 0.5 s, B for 4 s.
Which keys does `@start` hold just after A's exit probe fires?

#### Code

```text
tracepoint:syscalls:sys_enter_clock_nanosleep /comm == "napper"/ {
  @start[tid] = nsecs;
}
tracepoint:syscalls:sys_exit_clock_nanosleep /@start[tid]/ {
  @done = count();
  delete(@start[tid]);
}
```

#### Options

- A) B's tid alone, still holding its entry timestamp
- B) A's and B's tids, with A's value reset to 0 by `delete`
- C) None: A's exit deleted the one entry both sleepers shared
- D) A's and B's tids, both still holding entry timestamps

#### Answer

A

#### Why not

- B) `delete` removes the key; at Ctrl+C the run printed B's key alone,
  with no zeroed entry for A.
- C) The key is `tid`, so each sleeper has its own entry; B's was still
  printed at Ctrl+C.
- D) The exit probe deletes A's key as it fires; only B's key survived to
  the printout.

## linux-L4-03-perf-tracing-q17

```yaml
id: linux-L4-03-perf-tracing-q17
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: parsons
difficulty: 4
tags: [flame-graphs, perf-script, pipeline]
source: https://www.brendangregg.com/flamegraphs.html
last-verified: 2026-09-26
status: verified
title: From samples to SVG
intent: [learn, refresh]
```

### Stem

Arrange the lines into a working CPU flame graph pipeline, from
recording to SVG.

### Lines

- `perf record -F 99 -a -g -- sleep 30`
- `perf script > out.perf`
- `./stackcollapse-perf.pl out.perf > out.folded`
- `./flamegraph.pl out.folded > flame.svg`

### Decoys

- `./flamegraph.pl out.perf > flame.svg` — flamegraph.pl needs folded
  stacks; fed raw `perf script` text it finds no stack counts
- `perf report --stdio > out.folded` — a report is a summary tree, not
  the per-sample stacks the collapser reads
- `perf stat -a -- sleep 30` — counts events, records no stacks at all

### Answer

in order

### Why

Each step consumes the previous one's output: `perf record` writes
`perf.data`, `perf script` dumps every sample's stack as text,
`stackcollapse-perf.pl` folds identical stacks into one line with a
count, and `flamegraph.pl` draws the folded lines.

### Verified-output
```console
$ /opt/FlameGraph/stackcollapse-perf.pl out.perf > out.folded; cat out.folded
burn-fp;_start;__libc_start_main;[libc.so.6];main;checksum 3404040370
burn-fp;_start;__libc_start_main;[libc.so.6];main;handle;parse 888888880
$ /opt/FlameGraph/flamegraph.pl out.perf > bad.svg
Stack count is low (0). Did something go wrong?
Ignored 3063 lines with invalid format
ERROR: No stack counts found
```

Recorded with `perf record -F 99 -e cpu-clock -g -- ./burn-fp` (the q13
program) and dumped with `perf script`; the correct pipeline produced a
14,892-byte `flame.svg`.

Lima VM k6 host (Ubuntu 24.04), perf 6.8.12 (linux-tools-6.8.0-134), FlameGraph (git 41fee1f), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

record, script, collapse, draw — each eats the last's output.

### Launch

#### Format

order-steps

#### Stem

Order the commands into a working CPU flame graph pipeline, from recording
to SVG.

#### Steps

- A) `./stackcollapse-perf.pl out.perf > out.folded`
- B) `./flamegraph.pl out.folded > flame.svg`
- C) `perf record -F 99 -a -g -- sleep 30`
- D) `perf script > out.perf`

#### Answer

C, D, A, B

## linux-L4-03-perf-tracing-q18

```yaml
id: linux-L4-03-perf-tracing-q18
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: read-the-output
difficulty: 4
tags: [flame-graphs, folded-stacks, visualization]
source: https://www.brendangregg.com/flamegraphs.html
last-verified: 2026-09-26
status: verified
title: Main takes the whole floor
intent: [learn, polish]
```

### Stem

These are the folded stacks behind a flame graph. How wide is `main`'s
frame compared with `checksum`'s?

### Output

```console
burn-fp;_start;__libc_start_main;[libc.so.6];main;checksum 3404040370
burn-fp;_start;__libc_start_main;[libc.so.6];main;handle;parse 888888880
```

### Options

- A) main is narrower than checksum, since main's own code ran during
  almost none of the samples
- B) main and checksum are equally wide, since each of them sits on one
  and the same stack line
- C) main is drawn once per stack line, so it shows up as two separate
  narrow frames side by side
- D) main spans the full width, covering both stacks, while checksum
  takes about 79% of it

### Answer

D

### Why

A frame's width is the total weight of every stack that contains it,
self plus children. Both lines share the prefix up to `main`, so they
merge into one `main` frame spanning 100%; `checksum` covers
3404040370 / 4292929250 ≈ 79%, and `handle;parse` the rest.

### Why not

- A) Width counts samples *containing* the frame, not samples where it
  was the leaf; "self" time is the top edge.
- B) `checksum` appears in one line; `main` appears in both.
- C) Identical prefixes merge; that merge is what makes towers.

### Verified-output
Output above is verbatim from `stackcollapse-perf.pl` on the q17
recording.

Lima VM k6 host (Ubuntu 24.04), perf 6.8.12 (linux-tools-6.8.0-134), FlameGraph (git 41fee1f), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

A frame is as wide as all the stacks passing through it.

### Launch

#### Format

debug-snippet

#### Stem

These are the folded stacks behind a flame graph. How wide is `main`'s
frame compared with `checksum`'s?

#### Code

```console
burn-fp;_start;__libc_start_main;[libc.so.6];main;checksum 3404040370
burn-fp;_start;__libc_start_main;[libc.so.6];main;handle;parse 888888880
```

#### Options

- A) main is narrower than checksum, since main's own code ran during almost none of the samples
- B) main and checksum are equally wide, since each of them sits on one and the same stack line
- C) main is drawn once per stack line, so it shows up as two separate narrow frames side by side
- D) main spans the full width, covering both stacks, while checksum takes about 79% of it

#### Answer

D

#### Why not

- A) Width counts samples *containing* the frame, not samples where it
  was the leaf; "self" time is the top edge.
- B) `checksum` appears in one line; `main` appears in both.
- C) Identical prefixes merge; that merge is what makes towers.

## linux-L4-03-perf-tracing-q19

```yaml
id: linux-L4-03-perf-tracing-q19
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: read-the-output
difficulty: 5
tags: [call-graphs, tail-calls, stack-unwinding]
source: https://gcc.gnu.org/onlinedocs/gcc/Optimize-Options.html
last-verified: 2026-09-26
status: verified
title: The caller that jumped away
intent: [refresh, polish]
trap: true
```

### Stem

In the source, `main` calls `handle`, which calls `parse` and then
`checksum`. Why does `checksum`'s stack skip `handle`?

### Code

```c
__attribute__((noinline)) uint64_t handle(uint64_t x) {
    return checksum(parse(x));
}
```

### Output

```console
    77.26%  burn-fp  burn-fp        [.] checksum
            |
            ---checksum
               main
               0xeb0b15c484c4
               __libc_start_main
               _start
    22.74%  burn-fp  burn-fp        [.] parse
            |
            ---parse
               handle
               main
```

### Options

- A) `handle` ends in a tail call, so -O2 made it a jump and its frame is
  gone before `checksum` runs
- B) `handle` was inlined into `main` at -O2, so no separate frame for it
  ever existed at runtime
- C) At 99 Hz the sampler caught `checksum` between frames, just before
  `handle`'s frame was pushed
- D) The fp unwinder skips any frame whose function body is shorter than
  a single cache line

### Answer

A

### Why

`return checksum(...)` is a tail call, and gcc enables
`-foptimize-sibling-calls` at -O2: the compiler tears down
`handle`'s frame and *jumps* to `checksum`, which then returns straight
to `main`. The stack is honest — `handle` is no longer on it. Profiles
of optimized code routinely lose callers this way; the missing frame is
not an unwinding bug, and no unwinder can recover it.

### Why not

- B) `parse`'s stacks show `handle`, so it exists as a real function
  (it is also marked `noinline`).
- C) A sample records the stack as it is at that instant; nothing is
  "between frames" for 77% of samples.
- D) No unwinder skips frames by size; `handle` has a valid frame
  pointer when it is on the stack.

### Verified-output
Output above is verbatim (`perf report --stdio --no-children`, trimmed
below parse's `main`) from `perf record -F 99 -e cpu-clock -g --
./burn-fp`, built with `gcc -O2 -fno-omit-frame-pointer`.
`burn.c` (reconstructed for this run): `main` loops 400,000 times over
`handle`, which does `return checksum(parse(x));` — `parse` is a 2,000-step
multiply loop, `checksum` a 6,000-step xor-multiply loop, all `noinline`.

Lima VM k6 host (Ubuntu 24.04), perf 6.8.12 (linux-tools-6.8.0-134), gcc 13.3, kernel 6.8.0-134-generic (Lima VM k6) (aarch64)

### Handle

Tail calls leave no frame; the caller is truly gone.

### Launch

#### Format

debug-snippet

#### Stem

In the source, `main` calls `handle`, whose body is
`return checksum(parse(x));` (marked `noinline`, built at -O2). Why does
`checksum`'s stack skip `handle`?

#### Code

```console
    77.26%  burn-fp  burn-fp        [.] checksum
            |
            ---checksum
               main
               0xeb0b15c484c4
               __libc_start_main
               _start
    22.74%  burn-fp  burn-fp        [.] parse
            |
            ---parse
               handle
               main
```

#### Options

- A) `handle` ends in a tail call, so -O2 made it a jump and its frame is gone before `checksum` runs
- B) `handle` was inlined into `main` at -O2, so no separate frame for it ever existed at runtime
- C) At 99 Hz the sampler caught `checksum` between frames, just before `handle`'s frame was pushed
- D) The fp unwinder skips any frame whose function body is shorter than a single cache line

#### Answer

A

#### Why not

- B) `parse`'s stacks show `handle`, so it exists as a real function
  (it is also marked `noinline`).
- C) A sample records the stack as it is at that instant; nothing is
  "between frames" for 77% of samples.
- D) No unwinder skips frames by size; `handle` has a valid frame
  pointer when it is on the stack.

## linux-L4-03-perf-tracing-q20

```yaml
id: linux-L4-03-perf-tracing-q20
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: read-the-output
difficulty: 4
tags: [bpftrace, histograms, latency-tracing]
source: https://bpftrace.org/docs/release_027/language
last-verified: 2026-09-26
status: verified
title: One sleeper left behind
intent: [learn, refresh]
```

### Stem

You traced `sleep` latencies in milliseconds and pressed Ctrl+C. What
does the final `@start` line mean?

### Output

```console
Attaching 2 probes...


@ms: 
[8, 16)                8 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[16, 32)               0 |                                                    |
[32, 64)               0 |                                                    |
[64, 128)              0 |                                                    |
[128, 256)             0 |                                                    |
[256, 512)             3 |@@@@@@@@@@@@@@@@@@@                                 |

@start[17759]: 1342021767838
```

### Options

- A) bpftrace leaked the entry: `delete()` runs asynchronously and lost
  a race with the exit
- B) One traced sleep returned an error, so its exit probe skipped the
  `delete()` call
- C) It is the histogram's overflow bucket: a latency too large for the
  printed range
- D) A `sleep` was still inside nanosleep at Ctrl+C, so its exit probe
  never fired

### Answer

D

### Why

The tool stores a timestamp at syscall entry and deletes it at exit, so
any key left in `@start` is a thread still inside the call. bpftrace
prints every map at exit, including this bookkeeping map. The histogram
itself is clean: eight 10 ms sleeps in `[8, 16)`, three 300 ms sleeps in
`[256, 512)`.

### Why not

- A) Map updates happen synchronously in the probe; there is no
  deferred delete to race.
- B) The exit probe fires whatever the return value; the predicate only
  checks that `@start[tid]` exists.
- C) Every histogram bucket prints as a row inside `@ms`; `@start` is
  a separate map.

### Verified-output
Output above is verbatim. Program:
`sys_enter_clock_nanosleep /comm == "sleep"/ { @start[tid] = nsecs; }`
and `sys_exit_clock_nanosleep /@start[tid]/ { @ms = hist((nsecs -
@start[tid]) / 1000000); delete(@start[tid]); }`, run while eight
`sleep 0.01` and three `sleep 0.3` ran. The leftover tid is a `sleep 10`
started just before the Ctrl+C stand-in (`timeout -s INT`); `pgrep`
showed it still running afterwards.

Lima VM k6 host (Ubuntu 24.04), bpftrace 0.20.2, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Leftover start keys are operations still in flight.

### Launch

#### Format

debug-snippet

#### Stem

You traced `sleep` latencies in milliseconds and pressed Ctrl+C. What
does the final `@start` line mean?

#### Code

```console
Attaching 2 probes...


@ms: 
[8, 16)                8 |@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@|
[16, 32)               0 |                                                    |
[32, 64)               0 |                                                    |
[64, 128)              0 |                                                    |
[128, 256)             0 |                                                    |
[256, 512)             3 |@@@@@@@@@@@@@@@@@@@                                 |

@start[17759]: 1342021767838
```

#### Options

- A) bpftrace leaked the entry: `delete()` runs asynchronously and lost a race with the exit
- B) One traced sleep returned an error, so its exit probe skipped the `delete()` call
- C) It is the histogram's overflow bucket: a latency too large for the printed range
- D) A `sleep` was still inside nanosleep at Ctrl+C, so its exit probe never fired

#### Answer

D

#### Why not

- A) Map updates happen synchronously in the probe; there is no
  deferred delete to race.
- B) The exit probe fires whatever the return value; the predicate only
  checks that `@start[tid]` exists.
- C) Every histogram bucket prints as a row inside `@ms`; `@start` is
  a separate map.

## linux-L4-03-perf-tracing-q21

```yaml
id: linux-L4-03-perf-tracing-q21
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: case-file
difficulty: 5
tags: [off-cpu, perf-sched, latency-analysis]
source: https://man7.org/linux/man-pages/man1/perf-sched.1.html
last-verified: 2026-09-26
status: verified
title: Where the fifty milliseconds went
intent: [refresh, polish]
```

### Stem

Work the case: a handler is slow, yet its CPU profile is nearly empty.
Where does the time go?

### Scenario

A request handler takes ~1 s for 20 requests. A CPU flame graph of it is
thin and flat, and the team is about to "optimize the hot loop".

### Step 1

#### Format

mcq

#### Stem

`perf stat` reports `30.66 msec task-clock` and `0.027 CPUs utilized`
over 1.12 s elapsed. What does that tell you?

#### Options

- A) The handler was on a CPU for ~3% of its wall time; the other ~97%
  it was off-CPU, waiting
- B) The handler ran on 3% of the host's CPUs, so it is starved by a
  cgroup cpuset limit set too tight
- C) The handler's hot loop runs at 3% efficiency, so optimizing it will
  cut the latency by roughly 30x
- D) The measurement is broken: a handler taking 1 s must show about
  1.0 CPUs utilized in `perf stat`

#### Why not

- B) "CPUs utilized" is task-clock divided by wall time, not a count of
  CPUs the task was allowed.
- C) Speeding up 33 ms of CPU work cannot remove ~1 s of waiting.
- D) Wall time and CPU time diverge whenever a task blocks.

### Step 2

#### Format

command-recall

#### Stem

Record the handler's scheduler events so you can see its sleeps and
wakeups, running it under perf.

### Step 3

#### Format

read-the-output

#### Stem

`perf sched timehist` for the handler shows these rows. What is each
request's latency made of?

#### Output

```console
           time    cpu  task name                       wait time  sch delay   run time
                        [tid/pid]                          (msec)     (msec)     (msec)
--------------- ------  ------------------------------  ---------  ---------  ---------
    1345.898039 [0001]  python3[17773]                     55.217      0.025      0.246 
    1345.949236 [0001]  python3[17773]                     50.973      0.019      0.223 
```

#### Options

- A) Waiting for an event: ~53 ms off-CPU per request, next to no queueing
  for a CPU, and ~0.2 ms of running
- B) CPU contention: the 53 ms is time spent runnable in the run queue
  behind other busy tasks
- C) Pure computation: the run time column is in seconds here, so each
  request burns ~0.2 s of CPU
- D) Scheduler overhead: 53 ms of context-switch cost per request, paid
  on every wakeup

#### Why not

- B) Run-queue time is `sch delay`, and it is ~0.02 ms.
- C) All three columns are milliseconds, as the header says.
- D) A context switch costs microseconds; the gap is the task asleep.

### Answer

1: A
2: `perf sched record -- python3 handler.py` (accepted: any `perf sched
record` form targeting the handler, e.g. `-p <pid>` or `-- <command>`),
then `perf sched timehist`
3: A

### Why

`CPUs utilized` is task-clock over wall time: 0.027 means the handler
was running about 3% of the time. perf-sched(1) splits the rest: `wait time`
is how long the task was off-CPU before running again, `sch delay` the
part of that spent runnable but queued, `run time` the burst itself.
53 ms of wait with ~0.02 ms of delay is a task blocked on something — here a
50 ms downstream call — so the fix lives in what it waits for, not in
the CPU loop.

### Verified-output
```console
 Performance counter stats for 'python3 handler.py':
             30.66 msec task-clock                       #    0.027 CPUs utilized             
                20      context-switches                 #  652.332 /sec                      
                 1      cpu-migrations                   #   32.617 /sec                      
              1041      page-faults                      #   33.954 K/sec                     
       1.124118491 seconds time elapsed
```

`handler.py`: 20 iterations of `sum(range(20000))` then
`time.sleep(0.05)`. The Step 3 rows come from `perf sched record --
python3 handler.py` and `perf sched timehist`, verbatim (rows 2–3; row 1
is start-up).

Lima VM k6 host (Ubuntu 24.04), perf 6.8.12 (linux-tools-6.8.0-134), Python 3.12.3, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Low CPUs-utilized means go look at the waiting.

### Launch

#### Format

debug-snippet

#### Stem

A request handler takes ~1 s for 20 requests; its CPU flame graph is thin
and flat, and the team is about to "optimize the hot loop". What does this
`perf stat` tell you?

#### Code

```console
 Performance counter stats for 'python3 handler.py':
             30.66 msec task-clock                       #    0.027 CPUs utilized
                20      context-switches                 #  652.332 /sec
       1.124118491 seconds time elapsed
```

#### Options

- A) The handler ran on 3% of the host's CPUs, so it is starved by a cgroup cpuset limit set too tight
- B) The handler was on a CPU for ~3% of its wall time; the other ~97% it was off-CPU, waiting
- C) The handler's hot loop runs at 3% efficiency, so optimizing it will cut the latency by roughly 30x
- D) The measurement is broken: a handler taking 1 s must show about 1.0 CPUs utilized in `perf stat`

#### Answer

B

#### Why not

- A) "CPUs utilized" is task-clock divided by wall time, not a count of
  CPUs the task was allowed.
- C) Speeding up 33 ms of CPU work cannot remove ~1 s of waiting.
- D) Wall time and CPU time diverge whenever a task blocks.

#### Why

`CPUs utilized` is task-clock over wall time: 0.027 means the handler was
running about 3% of the time and blocked for the rest. A CPU profile cannot
see that waiting, so the next step is scheduler tracing (`perf sched`), and
the fix lives in what the handler waits for, not in the CPU loop.

## linux-L4-03-perf-tracing-q22

```yaml
id: linux-L4-03-perf-tracing-q22
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: review-diff
difficulty: 4
tags: [frame-pointers, build-flags, profiling]
source: https://man7.org/linux/man-pages/man1/perf-record.1.html
last-verified: 2026-09-26
status: verified
title: Two percent faster, half blind
intent: [refresh, polish]
```

### Stem

A build PR says "drop debug flags for a leaner release". One line must
be blocked: which, and which comment names the real risk?

### Diff

```diff
--- a/Makefile
+++ b/Makefile
@@ -1,3 +1,3 @@
 CC      = gcc
-CFLAGS  = -O2 -g -fno-omit-frame-pointer
+CFLAGS  = -O2 -fomit-frame-pointer
 LDFLAGS = -Wl,--as-needed
```

### Comments

- A) line 7: `--as-needed` drops the shared libraries perf needs to
  resolve symbols later at report time
- B) line 6: no frame pointers breaks `perf -g` stacks; only a costly
  DWARF unwind can recover them
- C) line 4: pin the compiler version here, or profiles taken across
  builds cannot be compared at all
- D) line 6: `-fomit-frame-pointer` makes the binary slower, so any
  profile numbers will be inflated

### Answer

line 6, B

### Why

perf's default unwinder follows frame pointers; perf-record(1) warns
that `-fomit-frame-pointer` builds give "bogus call graphs". The fallback,
`--call-graph dwarf`, still unwinds from `.eh_frame` without `-g` (as the
q11 run shows), but records an 8192-byte user stack dump per sample — far
heavier for routine production profiling. All that for a small gain in
register pressure.

### Why not

- A) `--as-needed` only skips libraries nothing references; perf
  resolves symbols from the libraries actually loaded.
- C) A compiler pin is a reasonable follow-up, not this PR's risk.
- D) Omitting frame pointers frees a register and is usually a little
  *faster*; the cost is observability, not speed.

### Handle

Frame pointers are cheap; blind production profiles are not.

### Launch

#### Format

debug-snippet

#### Stem

A build PR says "drop debug flags for a leaner release". Which review comment
names the risk you block it on?

#### Code

```diff
--- a/Makefile
+++ b/Makefile
@@ -1,3 +1,3 @@
 CC      = gcc
-CFLAGS  = -O2 -g -fno-omit-frame-pointer
+CFLAGS  = -O2 -fomit-frame-pointer
 LDFLAGS = -Wl,--as-needed
```

#### Options

- A) `--as-needed` drops the shared libraries perf needs to resolve symbols later at report time
- B) Without frame pointers `perf -g` stacks break; only a costly DWARF unwind can recover them
- C) Pin the compiler version in CC, or profiles taken across builds cannot be compared at all
- D) `-fomit-frame-pointer` makes the binary slower, so any profile numbers will be inflated

#### Answer

B

#### Why not

- A) `--as-needed` only skips libraries nothing references; perf
  resolves symbols from the libraries actually loaded.
- C) A compiler pin is a reasonable follow-up, not this PR's risk.
- D) Omitting frame pointers frees a register and is usually a little
  *faster*; the cost is observability, not speed.

## linux-L4-03-perf-tracing-q23

```yaml
id: linux-L4-03-perf-tracing-q23
skill: linux
level: L4
lesson: linux-L4-03-perf-tracing
format: review-diff
difficulty: 5
tags: [kprobes, tracepoints, bpftrace]
source: https://docs.kernel.org/trace/kprobes.html
last-verified: 2026-09-26
status: verified
title: Hooking the plumbing
intent: [learn, polish]
```

### Stem

A PR moves the team's `opens.bt` tool onto a kprobe "for more detail".
One line must be blocked: which, and which comment names the risk?

### Diff

```diff
--- a/tools/opens.bt
+++ b/tools/opens.bt
@@ -1,4 +1,4 @@
 #!/usr/bin/env bpftrace
-tracepoint:syscalls:sys_enter_openat
+kprobe:do_sys_openat2
 {
   @[comm] = count();
```

### Comments

- A) line 8: `count()` is unbounded, so the map keeps growing until
  bpftrace runs out of memory
- B) line 4: `/usr/bin/env` breaks under sudo's secure_path, so the tool
  cannot start as root
- C) line 6: `do_sys_openat2` is an internal function that any release
  may rename, re-sign or inline
- D) line 6: kprobes cost ten times what tracepoints do, so on busy hosts
  this change stalls opens

### Answer

line 6, C

### Why

The syscall tracepoint is a maintained interface with declared fields;
`do_sys_openat2` is an implementation detail. The kprobes docs warn that
gcc "may inline a function without being asked", in which case the probe
silently stops firing; renames break the tool outright. The kprobe also
changes what is counted — it catches `open` and `openat2` too. Keep the
tracepoint unless nothing stable exposes the data.

### Why not

- A) `@[comm]` has one key per process name; it is bounded by the
  names seen, not by call volume.
- B) `env` finds bpftrace on the PATH sudo provides; it is a common,
  working shebang.
- D) The kprobes docs measure a hit at ~0.5 µs (~0.05 µs optimized):
  overhead, not a stall. Stability is the real trade.

### Verified-output
```console
# bpftrace -l 'kprobe:do_sys_openat2'
kprobe:do_sys_openat2
# bpftrace -l 'tracepoint:syscalls:sys_enter_openat'
tracepoint:syscalls:sys_enter_openat
```

Both probe points exist on this kernel; the question is which survives
the next one.

Lima VM k6 host (Ubuntu 24.04), bpftrace 0.20.2, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Kprobes hook internals; internals move between releases.

### Launch

#### Format

debug-snippet

#### Stem

A PR moves the team's `opens.bt` tool onto a kprobe "for more detail".
Which review comment names the risk you block it on?

#### Code

```diff
--- a/tools/opens.bt
+++ b/tools/opens.bt
@@ -1,4 +1,4 @@
 #!/usr/bin/env bpftrace
-tracepoint:syscalls:sys_enter_openat
+kprobe:do_sys_openat2
 {
   @[comm] = count();
```

#### Options

- A) `count()` is unbounded, so the map keeps growing until bpftrace runs out of memory
- B) `/usr/bin/env` breaks under sudo's secure_path, so the tool cannot start as root
- C) `do_sys_openat2` is an internal function that any release may rename, re-sign or inline
- D) kprobes cost ten times what tracepoints do, so on busy hosts this change stalls opens

#### Answer

C

#### Why not

- A) `@[comm]` has one key per process name; it is bounded by the
  names seen, not by call volume.
- B) `env` finds bpftrace on the PATH sudo provides; it is a common,
  working shebang.
- D) The kprobes docs measure a hit at ~0.5 µs (~0.05 µs optimized):
  overhead, not a stall. Stability is the real trade.
