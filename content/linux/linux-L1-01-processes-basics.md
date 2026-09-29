---
lesson: linux-L1-01-processes-basics
title: Processes & signals basics
skill: linux
track: cpu-process
level: L1
status: verified
version-pin: "Linux kernel 6.x"
question-count: 21
schema: 2
updated: 2026-09-26
---

## linux-L1-01-processes-basics-q01

```yaml
id: linux-L1-01-processes-basics-q01
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: mcq
difficulty: 1
tags: [ps, pid, ppid]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Who's your parent
intent: [learn]
```

### Stem

In `ps -ef` output, what does the `PPID` column identify?

### Options

- A) The scheduling priority the process currently runs at
- B) The PID of the parent process that created this one
- C) The processor (CPU number) the process last ran on
- D) The PID of the process-group leader for job control

### Answer

B

### Why

Every process is created by another process; the kernel records the
creator's PID as the parent PID (PPID). `ps -ef` prints it next to PID
precisely so you can walk the ancestry of any process.

### Why not

- A) Priority lives in the `PRI`/`NI` columns; "P for priority" is the
  plausible wrong expansion.
- C) The last-run processor is the `PSR` column (`ps -o psr`).
- D) The process group id is `PGID` — a different grouping used for job
  control, not ancestry.

### Handle

PPID names the process that forked this one.

## linux-L1-01-processes-basics-q02

```yaml
id: linux-L1-01-processes-basics-q02
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: command-recall
difficulty: 1
tags: [ps, process-listing]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Where did my daemon go
intent: [learn, refresh]
```

### Stem

Which command lists every process on the system in full-format listing
(UID, PID, PPID, start time, command)?

### Answer

`ps -ef` (BSD-style `ps aux` is the accepted equivalent; it shows %CPU/%MEM
instead of PPID)

### Why

`-e` selects every process, `-f` requests the full-format listing. Plain
`ps` shows only your own processes on the current terminal, and a daemon
has no terminal: the classic "where is my daemon?" trap.

### Handle

Plain ps shows your terminal; -e shows the whole system.

## linux-L1-01-processes-basics-q03

```yaml
id: linux-L1-01-processes-basics-q03
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: mcq
difficulty: 2
tags: [kill, sigterm, signals]
source: https://man7.org/linux/man-pages/man1/kill.1.html
last-verified: 2026-09-26
status: verified
title: Kill says please first
intent: [learn, refresh]
trap: true
```

### Stem

`kill 4321` is run with no signal specified. Which signal does the process
receive?

### Options

- A) `SIGKILL` (9)
- B) `SIGUSR1` (10)
- C) `SIGTERM` (15)
- D) `SIGINT` (2)

### Answer

C

### Why

`kill`'s default signal is `SIGTERM`, the polite termination request: the
process may catch it, clean up, and exit. That default is why `kill` then
`kill -9` (only if needed) is the standard escalation order.

### Why not

- A) The name "kill" makes people assume the forced kill; `SIGKILL` must be
  requested explicitly with `-9`/`-KILL`.
- B) `SIGUSR1` is an application-defined signal (log reopen, status dump);
  it is sent only when named, never by default.
- D) `SIGINT` is what Ctrl+C sends from a terminal, not what `kill` sends by
  default.

### Handle

Bare kill sends TERM: a request, not an execution.

## linux-L1-01-processes-basics-q04

```yaml
id: linux-L1-01-processes-basics-q04
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: mcq
difficulty: 2
tags: [sigkill, signals, signal-handling]
source: https://man7.org/linux/man-pages/man7/signal.7.html
last-verified: 2026-09-26
status: verified
title: No last words
intent: [refresh, polish]
variant-of: linux-L1-01-processes-basics-q06
```

### Stem

What makes `SIGKILL` different from `SIGTERM`?

### Options

- A) `SIGKILL` is delivered with higher scheduling priority, so the target
  process receives it faster than a `SIGTERM`
- B) `SIGKILL` also terminates every child process of the target, while
  `SIGTERM` affects only the named process
- C) `SIGKILL` frees the process's memory immediately, while `SIGTERM`
  waits for the process's next allocation to reclaim it
- D) `SIGKILL` cannot be caught, blocked, or ignored, so the process gets
  no chance to run cleanup before it dies

### Answer

D

### Why

signal(7) lists exactly two signals that cannot be caught, blocked, or
ignored: `SIGKILL` and `SIGSTOP`. A `SIGTERM` handler can flush buffers,
remove temp files, or refuse to die; `SIGKILL` bypasses the process
entirely — which is also why it should be the last resort, not the first.

### Why not

- A) Signal delivery has no fast lane; the difference is disposition, not
  speed.
- B) Signals target the named process (or a group if you ask for one);
  children are not automatically included.
- C) The kernel reclaims memory on any termination path; nothing about it
  is deferred under `SIGTERM`.

### Handle

KILL skips the process entirely, so no handler ever runs.

## linux-L1-01-processes-basics-q05

```yaml
id: linux-L1-01-processes-basics-q05
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: predict-run
difficulty: 1
tags: [kill, signal-numbers]
source: https://man7.org/linux/man-pages/man1/kill.1.html
last-verified: 2026-09-26
status: verified
title: Fifteen by name
intent: [learn, refresh]
```

### Stem

What does this command print? Type the output.

### Code

```console
$ kill -l 15
```

### Answer

`TERM`

### Why

`kill -l <number>` translates a signal number to its name (and `kill -l
<name>` does the reverse). Signal 15 is `SIGTERM`, printed without the
`SIG` prefix — handy when a script exits with status 143 and you need to
know which signal 143−128 was.

### Verified-output
```console
$ kill -l 15
TERM
```

docker ubuntu:24.04 (bash 5.2.21 builtin `kill`), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

kill -l turns numbers into names, SIG prefix dropped.

### Launch

#### Format

predict-output

#### Stem

What does this command print?

#### Code

```console
$ kill -l 15
```

#### Options

- A) `KILL`
- B) `STOP`
- C) `INT`
- D) `TERM`

#### Answer

D

#### Why not

- A) Bare `kill` sends 15, so it is tempting to call 15 "KILL"; SIGKILL is
  9 (`kill -l 9` prints `KILL`).
- B) "Stop the process" is loose talk for terminating it; SIGSTOP pauses
  a process and is signal 19 on x86 and arm.
- C) SIGINT is the interrupt Ctrl+C sends, signal 2 — a polite stop, but
  not the one numbered 15.

## linux-L1-01-processes-basics-q06

```yaml
id: linux-L1-01-processes-basics-q06
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: fill-blank
difficulty: 2
tags: [sigkill, kill, signals]
source: https://man7.org/linux/man-pages/man7/signal.7.html
last-verified: 2026-09-26
status: verified
title: When please stops working
intent: [learn]
```

### Stem

Process 4321 ignores `SIGTERM`. Fill the blank to send the termination
signal it cannot catch or ignore.

### Code

```console
$ kill -____ 4321
```

### Answer

`9` (accepted: `KILL`, `SIGKILL`)

### Why

`SIGKILL` (9) is uncatchable and unignorable, so it terminates any process
the kernel can terminate. The cost: no cleanup handler runs, so locks,
temp files, and unflushed buffers are left behind — use it only after
`SIGTERM` has failed.

### Handle

Nine is the signal no handler can intercept.

## linux-L1-01-processes-basics-q07

```yaml
id: linux-L1-01-processes-basics-q07
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: mcq
difficulty: 2
tags: [sighup, daemons, signals]
source: https://nginx.org/en/docs/control.html
last-verified: 2026-09-26
status: verified
title: Hang up, then reload
intent: [refresh, polish]
```

### Stem

By long-standing convention, what does sending `SIGHUP` to a daemon (e.g.
`kill -HUP $(pidof nginx)`) ask it to do?

### Options

- A) Reload its configuration files without a restart
- B) Shut down gracefully, draining connections first
- C) Pause execution until a `SIGCONT` resumes it
- D) Write a core dump for post-mortem debugging

### Answer

A

### Why

`SIGHUP` originally meant "terminal hung up". A daemon has no controlling
terminal, so the signal was repurposed: daemons conventionally trap it as
"re-read your config" (nginx documents HUP as "changing configuration";
sshd(8) "rereads its configuration file"). The kernel's default action for
a process that does not catch it is still termination (signal(7)).

### Why not

- B) Shutdown is TERM's job (nginx: TERM is fast shutdown, QUIT is
  graceful); HUP keeps the service running.
- C) Pausing is `SIGSTOP`/`SIGTSTP` territory; `SIGCONT` resumes those.
- D) Core dumps come from signals like `SIGQUIT`, `SIGSEGV`, `SIGABRT`.

### Handle

Daemons have no terminal, so HUP got repurposed as reload.

## linux-L1-01-processes-basics-q08

```yaml
id: linux-L1-01-processes-basics-q08
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: fill-blank
difficulty: 1
tags: [job-control, background-jobs]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: One character of patience
intent: [learn]
```

### Stem

Fill the blank so the command starts in the background and the shell
prompt returns immediately.

### Code

```console
$ sleep 300 ____
```

### Answer

`&`

### Why

A trailing `&` makes the shell run the command asynchronously as a
background job: the shell prints the job number and PID and does not wait
for it. The job still belongs to this terminal session — it is not a
daemon.

### Handle

A trailing & returns the prompt; the job stays yours.

## linux-L1-01-processes-basics-q09

```yaml
id: linux-L1-01-processes-basics-q09
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: command-recall
difficulty: 1
tags: [job-control, foreground]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: The editor that vanished
intent: [learn, refresh]
```

### Stem

You suspended a running program with Ctrl+Z. Which command resumes it in
the foreground?

### Answer

`fg` (for a specific job: `fg %1`; `bg` resumes it in the background
instead)

### Why

Ctrl+Z stops the job (`SIGTSTP`) but does not terminate it. `fg` sends
`SIGCONT` and reattaches the job to the terminal; `bg` continues it
detached from input. Forgetting a stopped job is the classic reason an
editor "disappeared" but the file stays locked.

### Handle

Ctrl+Z parks the job; fg brings it back to the keyboard.

## linux-L1-01-processes-basics-q10

```yaml
id: linux-L1-01-processes-basics-q10
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: predict-run
difficulty: 1
tags: [job-control, jobs, background-jobs]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: Taking attendance
intent: [learn, refresh]
```

### Stem

What state word does `jobs` print for job `[1]`? Type it.

### Code

```console
$ sleep 100 &
$ jobs
```

### Answer

`Running` (full line: `[1]+  Running                 sleep 100 &`)

### Why

`jobs` lists the shell's job table: job number `[1]`, `+` marking the
current job, its state (`Running`, since sleep is alive in the
background), and the command line. A Ctrl+Z-suspended job would show
`Stopped` instead.

### Verified-output
```console
$ bash -c 'sleep 100 & jobs'
[1]+  Running                 sleep 100 &
```

docker ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

jobs reads the shell's own table: number, current mark, state.

### Launch

#### Format

predict-output

#### Stem

Which state word does `jobs` print for job `[1]`?

#### Code

```console
$ sleep 100 &
$ jobs
```

#### Options

- A) `Sleeping`
- B) `Running`
- C) `Stopped`
- D) `Detached`

#### Answer

B

#### Why not

- A) `S` (sleeping) is the kernel state `ps` reports for a waiting
  process; `jobs` reports the shell's job state, and a live background
  job is `Running`.
- C) `Stopped` is the state after Ctrl+Z; a trailing `&` starts the job
  running, not suspended.
- D) `&` does not detach anything — the job stays in this shell's job
  table, which is why `jobs` can list it at all.

## linux-L1-01-processes-basics-q11

```yaml
id: linux-L1-01-processes-basics-q11
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: mcq
difficulty: 2
tags: [zombies, process-states, wait]
source: https://man7.org/linux/man-pages/man2/wait.2.html
last-verified: 2026-09-26
status: verified
title: Dead but still listed
intent: [learn, polish]
```

### Stem

`ps` shows a process in state `Z` (zombie / `<defunct>`). What is it?

### Options

- A) A runaway process burning CPU that no longer responds to any
  signal an operator sends it
- B) A terminated process whose table entry remains until its parent
  reads the exit status with `wait()`
- C) A process whose parent died and that now runs on unsupervised,
  reparented to the init process
- D) A process stuck inside the kernel on disk I/O that cannot be
  interrupted until the request completes

### Answer

B

### Why

A zombie is finished: its memory is released and no code runs; only the
process-table entry with the exit status remains, waiting for the parent
to `wait()` for it. That is why `kill -9` on a zombie does nothing — there
is nothing left to kill. The fix is making the parent reap (or killing
the parent so PID 1 reaps).

### Why not

- A) A zombie uses zero CPU; "unkillable resource hog" confuses it with a
  runaway live process.
- C) That is an orphan — a live process reparented after its parent died.
- D) Stuck-in-I/O is state `D` (uninterruptible sleep), a live process.

### Handle

A zombie is an exit status waiting for its parent.

## linux-L1-01-processes-basics-q12

```yaml
id: linux-L1-01-processes-basics-q12
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: debug-snippet
difficulty: 2
tags: [kill, cli-syntax, signals]
source: https://man7.org/linux/man-pages/man1/kill.1.html
last-verified: 2026-09-26
status: verified
title: The missing dash
intent: [refresh, polish]
trap: true
```

### Stem

An operator wants to force-kill process 4321 and runs this. Why is it
wrong?

### Code

```console
$ kill 9 4321
```

### Options

- A) `kill` accepts only one PID per invocation, so the second operand
  `4321` is silently discarded
- B) Signals may only be passed by name, so the `9` is rejected and
  nothing at all is sent to process 4321
- C) With no dash, `9` is read as a PID: `SIGTERM` goes to both 9 and
  4321, and `SIGKILL` goes nowhere
- D) The signal must follow the PID, so the correct invocation here is
  `kill 4321 9` rather than `kill 9 4321`

### Answer

C

### Why

Without a leading dash there is no signal argument, so every operand is a
PID and the default `SIGTERM` is sent to each. The typo both fails to
force-kill 4321 and terminates an unrelated process (PID 9) if the caller
has permission — a real way to take down a system daemon. The intended
command is `kill -9 4321`.

### Why not

- A) `kill` happily signals a list of PIDs — that is exactly what makes
  this typo dangerous.
- B) `-9` and `-KILL`/`-SIGKILL` are all valid spellings; numbers are fine.
- D) There is no postfix syntax; the signal is always a dash-prefixed
  option before the PIDs.

### Verified-output
```console
$ bash -c 'kill 9 4321'
bash: line 1: kill: (9) - No such process
bash: line 1: kill: (4321) - No such process
```

Neither PID existed in the container, so both errors show `kill` treating
`9` as a target, not a signal.

docker ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

No dash, no signal: every number becomes a victim.

## linux-L1-01-processes-basics-q13

```yaml
id: linux-L1-01-processes-basics-q13
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: predict-run
difficulty: 2
tags: [kill, signal-numbers, exit-status]
source: https://www.gnu.org/software/bash/manual/html_node/Job-Control-Builtins.html
last-verified: 2026-09-26
status: verified
title: Decoding 137
intent: [refresh, polish]
variant-of: linux-L1-01-processes-basics-q05
```

### Stem

A CI step died with exit status 137. What does this print? Type it.

### Code

```console
$ kill -l 137
```

### Answer

`KILL`

### Why

Bash's `kill -l` accepts an exit status as well as a signal number: any
argument above 128 is treated as "died from signal N−128", so 137 → 9 →
`KILL`. That one lookup turns an opaque CI failure into "something sent
SIGKILL" — often an OOM kill or a timeout escalation.

### Verified-output
```console
$ kill -l 137
KILL
$ kill -l 143
TERM
```

docker ubuntu:24.04 (bash 5.2.21 builtin `kill`), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Above 128, subtract 128 and you have the signal.

### Launch

#### Format

predict-output

#### Stem

A CI step died with exit status 137. What does this print?

#### Code

```console
$ kill -l 137
```

#### Options

- A) `KILL`
- B) `TERM`
- C) `SEGV`
- D) `INT`

#### Answer

A

#### Why not

- B) Timeouts usually send TERM first, but a TERM death is status 143
  (`kill -l 143` prints `TERM`), not 137.
- C) The segfault status is 139 (128+11, `kill -l 139` prints `SEGV`);
  137 and 139 are easy to swap from memory.
- D) An interrupted step exits 130 (128+2, `INT`); a status above 128 names
  a specific signal, not "interrupted" in general.

## linux-L1-01-processes-basics-q14

```yaml
id: linux-L1-01-processes-basics-q14
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: read-the-output
difficulty: 2
tags: [zombies, wait, reaping]
source: https://man7.org/linux/man-pages/man2/wait.2.html
last-verified: 2026-09-26
status: verified
title: Talk to the parent
intent: [learn, polish]
trap: true
```

### Stem

A teammate pastes this and asks how to get rid of PID 10. Which action
actually removes it?

### Output

```console
$ ps -o pid,ppid,stat,args -p 8 --ppid 8
    PID    PPID STAT COMMAND
      8       7 S    sleep 300
     10       8 Z    [sleep] <defunct>
```

### Options

- A) Send `kill -9 10`, since SIGKILL cannot be ignored and ends any
  process on the system
- B) Leave it: the kernel sweeps up defunct entries on its own after
  a few seconds
- C) Send `kill -CONT 10`, since the zombie is paused and must resume to
  finish its exit
- D) Deal with PID 8: make it call `wait()`, or end it so init adopts
  and reaps PID 10

### Answer

D

### Why

PID 10 has already exited; only its exit status remains, kept for its
parent (PID 8). wait(2): the entry goes away when the parent waits, or —
if the parent terminates — the zombie is adopted by init, which "performs
a wait to remove the zombies". Every fix goes through the parent.

### Why not

- A) There is no running code left to kill; the signal is simply
  discarded, as the verified run shows.
- B) The kernel never garbage-collects zombies by itself; it keeps the
  status for as long as the parent might ask.
- C) `Z` is not a stopped state (`T` is); nothing is paused.

### Verified-output
```console
$ ps -o pid,ppid,stat,args -p 8 --ppid 8
    PID    PPID STAT COMMAND
      8       7 S    sleep 300
     10       8 Z    [sleep] <defunct>
$ kill -9 10
$ ps -o stat= -p 10
Z
$ kill 8
$ ps -o stat= -p 10
(exit 1)
```

Setup: `bash -c "sleep 1 & exec sleep 300" &` (the parent execs into a
`sleep` that never waits). `(exit 1)` is ps finding no such PID after the
parent died and `docker-init` reaped the orphan.

docker run --init ubuntu:24.04 (procps-ng 4.0.4), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Zombies answer only to their parent's wait().

### Launch

#### Format

debug-snippet

#### Stem

A teammate pastes this and asks how to get rid of PID 10. Which action
actually removes it?

#### Code

```console
$ ps -o pid,ppid,stat,args -p 8 --ppid 8
    PID    PPID STAT COMMAND
      8       7 S    sleep 300
     10       8 Z    [sleep] <defunct>
```

#### Options

- A) Send `kill -9 10`, since SIGKILL cannot be ignored and ends any
  process on the system
- B) Leave it: the kernel sweeps up defunct entries on its own after
  a few seconds
- C) Send `kill -CONT 10`, since the zombie is paused and must resume to
  finish its exit
- D) Deal with PID 8: make it call `wait()`, or end it so init adopts
  and reaps PID 10

#### Answer

D

#### Why not

- A) There is no running code left to kill; the signal is simply
  discarded, as the verified run shows.
- B) The kernel never garbage-collects zombies by itself; it keeps the
  status for as long as the parent might ask.
- C) `Z` is not a stopped state (`T` is); nothing is paused.

## linux-L1-01-processes-basics-q15

```yaml
id: linux-L1-01-processes-basics-q15
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: tap-line
difficulty: 2
tags: [trap, sigkill, cleanup]
source: https://man7.org/linux/man-pages/man7/signal.7.html
last-verified: 2026-09-26
status: verified
title: A promise nobody can keep
intent: [learn, polish]
```

### Stem

The author says this script "always removes its lock file, however it
dies". Tap the line that makes a promise the kernel will not keep.

### Code

```bash
#!/bin/bash
lock=/tmp/report.lock
touch "$lock"
trap 'rm -f "$lock"; exit' TERM KILL
sleep 300 & wait
```

### Bug

Trapping `KILL`: bash accepts it silently, but SIGKILL is never delivered
to a handler.

### Answer

4

### Why

signal(7): SIGKILL and SIGSTOP "cannot be caught, blocked, or ignored".
Bash even records the trap without complaint, which is what makes the
line dangerous — it reads as coverage. `kill -9` ends the script with the
lock still on disk, so the next run must cope with a stale lock.

### Why not

- Line 3: creating the lock is fine; the defect is the claim about
  removing it.
- Line 5: `& wait` is deliberate — `wait` returns early when a trapped
  signal arrives, so the TERM trap runs promptly.
- Line 2: a fixed path is a style choice; it does not affect which
  signals the trap can see.

### Verified-output
```console
$ /tmp/cleanup.sh & p=$!; sleep 0.5; kill $p; wait $p; echo "status $?"; ls /tmp/report.lock
status 0
ls: cannot access '/tmp/report.lock': No such file or directory
$ /tmp/cleanup.sh & p=$!; sleep 0.5; kill -9 $p; wait $p; echo "status $?"; ls /tmp/report.lock
bash: line 29:    37 Killed                  /tmp/cleanup.sh
status 137
/tmp/report.lock
```

docker ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

You can write a KILL trap; it will never run.

### Launch

#### Format

debug-snippet

#### Stem

The author says this script "always removes its lock file, however it
dies". Which line makes a promise the kernel will not keep?

#### Code

```bash
#!/bin/bash
lock=/tmp/report.lock
touch "$lock"
trap 'rm -f "$lock"; exit' TERM KILL
sleep 300 & wait
```

#### Options

- A) Line 3: `touch` only updates timestamps, so no lock file is ever created
- B) Line 5: `wait` holds the TERM trap until `sleep 300` exits on its own
- C) Line 4: bash records the `KILL` trap, but SIGKILL never runs a handler
- D) Line 4: single quotes keep `$lock` literal, so `rm` gets the wrong path

#### Answer

C

#### Why not

- A) `touch` creates a missing file; the kill -9 run leaves
  `/tmp/report.lock` on disk, so it existed.
- B) bash(1): a trapped signal makes `wait` "return immediately", and the
  trap runs right after — the TERM run removed the lock.
- D) Single quotes only delay expansion until the trap fires; `$lock` is
  set by then, which is why the TERM path removes the file.

## linux-L1-01-processes-basics-q16

```yaml
id: linux-L1-01-processes-basics-q16
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: trace-state
difficulty: 2
tags: [sigstop, sigcont, process-states]
source: https://github.com/torvalds/linux/blob/v6.8/kernel/signal.c
last-verified: 2026-09-26
status: verified
title: Terminated, eventually
intent: [refresh, polish]
trap: true
```

### Stem

Trace the `ps -o stat=` letter for `$p` after each line. What does it
show after line 4?

### Code

```bash
sleep 300 &
p=$!
kill -STOP $p
kill -TERM $p
kill -CONT $p
```

### Frames

| After line | Signal just sent | State of `$p` |
| --- | --- | --- |
| 2 | none | `S` |
| 3 | STOP | `T` |
| 4 | TERM | ? |
| 5 | CONT | gone (exit status 143) |

### Answer

`T`

### Why

A stopped process does not run, so it cannot act on SIGTERM: the signal
stays pending while the task sits in `T` (kernel `wants_signal()` refuses
a stopped task for every signal except SIGKILL). Only when SIGCONT resumes it is
the pending TERM delivered, and the process dies with 128+15 = 143. SIGKILL
is the exception — it ends even a stopped process at once.

### Verified-output
```console
1 S
2 T
3 T
4 gone=1
status 143
```

Probe: the code above with `echo N $(ps -o stat= -p $p)` and a 0.2 s
sleep after each step, then `wait $p; echo status $?`. `gone=1` is ps
finding no such PID after the CONT.

docker ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

A stopped process holds TERM pending until someone continues it.

### Launch

#### Format

predict-output

#### Stem

The comments show what `ps -o stat= -p $p` prints after each line. What
does it print right after line 4?

#### Code

```bash
sleep 300 &
p=$!              # S
kill -STOP $p     # T
kill -TERM $p     # ?
kill -CONT $p     # gone, exit status 143
```

#### Options

- A) Nothing: TERM ended the process, so ps finds no such PID
- B) `T`: the process stays stopped with the TERM still pending
- C) `Z`: the process ended and waits for the shell to reap it
- D) `R`: TERM wakes the stopped process to run its exit path

#### Answer

B

#### Why not

- A) A stopped task cannot act on TERM; only SIGKILL ends a stopped
  process at once, and the run shows `T` after line 4.
- C) A zombie is a process that already exited; this one has not run
  since the STOP, so it has not exited.
- D) Only SIGCONT (or SIGKILL) gets a stopped task moving; the kernel
  does not wake it for TERM.

## linux-L1-01-processes-basics-q17

```yaml
id: linux-L1-01-processes-basics-q17
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: make-it-break
difficulty: 2
tags: [ps, grep, kill]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Collateral grep
intent: [refresh, polish]
```

### Stem

This stop script has worked for months. Name a process that, if running,
it would also kill even though it is not `myapp`.

### Code

```bash
#!/bin/bash
# stop every myapp process
ps -eo pid,args | grep myapp | grep -v grep | awk '{print $1}' | xargs -r kill
```

### Goal

A wrong result: the script terminates a process other than `myapp`.

### Answer

Accept any process whose command line contains the substring `myapp` but
is not the application itself. Examples: `tail -f /tmp/myapp.log`,
`vim /etc/myapp.conf`, `less myapp-notes.txt`.

### Why

`grep myapp` matches the substring anywhere in `args` — arguments,
paths, file names — not the program name. Anyone tailing the app's log is
matched and killed. `pgrep -x myapp` (exact process name) or the PID file
the service writes selects the right process.

### Verified-output
```console
$ ps -eo pid,args | grep [m]yapp
     53 myapp 300
     55 tail -f /tmp/myapp.log
$ ./stop-app.sh
$ ps -eo pid,args | grep [m]yapp
```

`myapp` was `exec -a myapp sleep 300`; the second listing is empty — the
log tail died with it.

docker ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

grep matches text, not programs; pgrep -x matches names.

### Launch

#### Format

debug-snippet

#### Stem

This stop script has worked for months. Which of these running processes
would it also kill, even though it is not `myapp`?

#### Code

```bash
#!/bin/bash
# stop every myapp process
ps -eo pid,args | grep myapp | grep -v grep | awk '{print $1}' | xargs -r kill
```

#### Options

- A) `tail -f /tmp/myapp.log`, run by a teammate reading the log
- B) `grep myapp`, the search stage of the script's own pipeline
- C) `sleep 5`, a child process that `myapp` itself started
- D) `MyApp 301`, a second build started with a capitalised name

#### Answer

A

#### Why not

- B) `grep -v grep` drops every line containing "grep", which is exactly
  what that stage is there for.
- C) The pipeline matches command-line text, not ancestry; a child's
  `args` is its own command line and contains no "myapp".
- D) grep is case-sensitive without `-i`; in a run, `MyApp 301` survived
  the script while the log tail died.

## linux-L1-01-processes-basics-q18

```yaml
id: linux-L1-01-processes-basics-q18
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: fill-blank
difficulty: 1
tags: [job-control, background-jobs]
source: https://www.gnu.org/software/bash/manual/html_node/Job-Control-Builtins.html
last-verified: 2026-09-26
status: verified
title: Keep compiling, give me the prompt
intent: [learn, refresh]
variant-of: linux-L1-01-processes-basics-q09
```

### Stem

You pressed Ctrl+Z on a long compile. Fill the blank so it keeps running
while you get the prompt back.

### Code

```console
$ ____ %1
```

### Answer

`bg`

### Why

Ctrl+Z leaves the job stopped. `bg` resumes a suspended job "in the
background, as if it had been started with '&'" (bash manual): it runs
again, but no longer owns the keyboard.

### Handle

bg resumes a stopped job as if started with &.

## linux-L1-01-processes-basics-q19

```yaml
id: linux-L1-01-processes-basics-q19
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: mcq
difficulty: 1
tags: [sigint, terminal, signals]
source: https://man7.org/linux/man-pages/man3/termios.3.html
last-verified: 2026-09-26
status: verified
title: What Ctrl+C really sends
intent: [learn, refresh]
variant-of: linux-L1-01-processes-basics-q03
```

### Stem

You press Ctrl+C while `make` runs in the foreground. Which signal is
sent, and to whom?

### Options

- A) `SIGINT`, to every process in the foreground process group
- B) `SIGTERM`, to the one process that last read the keyboard
- C) `SIGHUP`, to every process in the terminal's whole session
- D) `SIGQUIT`, to the shell, which relays it to its current job

### Answer

A

### Why

The terminal driver turns the interrupt character into SIGINT (termios(3),
`VINTR`), and credentials(7): it "is sent to the processes in the
foreground job". That is why Ctrl+C stops
`make` and every compiler it spawned at once — they share the group.

### Why not

- B) SIGTERM is `kill`'s default, not the terminal's; and delivery is
  per group, not per last reader.
- C) SIGHUP is what the session sees when the terminal goes away.
- D) SIGQUIT is Ctrl+\ (`VQUIT`); the shell relays nothing — the driver
  signals the group directly.

### Handle

Ctrl+C is SIGINT to the whole foreground group.

## linux-L1-01-processes-basics-q20

```yaml
id: linux-L1-01-processes-basics-q20
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: predict-run
difficulty: 2
tags: [zombies, sigkill, process-states]
source: https://man7.org/linux/man-pages/man2/wait.2.html
last-verified: 2026-09-26
status: verified
title: Killing the already dead
intent: [refresh, polish]
trap: true
variant-of: linux-L1-01-processes-basics-q11
```

### Stem

PID 10 is a zombie whose parent (PID 8) is alive. What does the last
command print? Type it.

### Code

```console
$ kill -9 10
$ ps -o stat= -p 10
```

### Answer

`Z`

### Why

A zombie has no code left to run, so SIGKILL has nothing to terminate;
the entry exists only to hold the exit status for PID 8's `wait()`.
It stays `Z` until the parent reaps it or dies.

### Verified-output
```console
$ kill -9 10
$ ps -o stat= -p 10
Z
```

Same run as the zombie listing in q14 (parent PID 8 alive at this point).

docker run --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

You cannot kill what already exited.

### Launch

#### Format

predict-output

#### Stem

PID 10 is a zombie whose parent (PID 8) is alive. What do the two
commands print?

#### Code

```console
$ kill -9 10
$ ps -o stat= -p 10
```

#### Options

- A) kill prints nothing; ps prints nothing, as PID 10 is gone
- B) kill prints `(10) - No such process`; ps prints `Z`
- C) kill prints `(10) - No such process`; ps prints nothing
- D) kill prints nothing; ps prints `Z`, as PID 10 is still there

#### Answer

D

#### Why not

- A) SIGKILL has nothing left to terminate in a zombie; the entry stays
  until PID 8 reaps it.
- B) A zombie still has a PID, so `kill` finds it and succeeds silently;
  the signal is simply discarded.
- C) Nothing has removed the entry yet — that takes PID 8's `wait()` or
  PID 8's own exit.

## linux-L1-01-processes-basics-q21

```yaml
id: linux-L1-01-processes-basics-q21
skill: linux
level: L1
lesson: linux-L1-01-processes-basics
format: min-edit
difficulty: 1
tags: [ps, ppid, process-tree]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Who started this sleep
intent: [learn]
```

### Stem

A stray `sleep` (PID 16) turned up and you want to know what launched
it. Minimal edit to this command?

### Code

```console
$ ps -o pid,comm -p 16
    PID COMMAND
   16 sleep
```

### Expected

A PPID column next to PID, naming the process that started 16.

### Answer

Add `ppid` to the format list: `ps -o pid,ppid,comm -p 16` (accepted:
`ppid` anywhere in the `-o` list)

### Why

`-o` prints exactly the columns you name. `ppid` is the parent's PID; feed
it back into `ps -o pid,comm -p <ppid>` and repeat to walk up the tree
until the launcher is obvious.

### Verified-output
```console
$ ps -o pid,ppid,comm -p 16
    PID    PPID COMMAND
     16       7 sleep
```

PID 7 was the bash shell that ran `sleep 300 &`.

docker ubuntu:24.04 (procps-ng 4.0.4), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

ps -o prints only what you ask; ask for ppid.

### Launch

#### Format

fill-blank

#### Stem

A stray `sleep` (PID 16) turned up and you want to know what launched
it. Fill the blank so ps adds the column that answers that.

#### Code

```console
$ ps -o pid,____,comm -p 16
```

#### Answer

`ppid`
