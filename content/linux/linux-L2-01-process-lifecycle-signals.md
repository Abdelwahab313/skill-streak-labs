---
lesson: linux-L2-01-process-lifecycle-signals
title: Process lifecycle & signals
skill: linux
track: cpu-process
level: L2
status: verified
version-pin: "Linux kernel 6.x"
question-count: 22
schema: 2
updated: 2026-09-26
---

## linux-L2-01-process-lifecycle-signals-q01

```yaml
id: linux-L2-01-process-lifecycle-signals-q01
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: mcq
difficulty: 2
tags: [fork, process-creation]
source: https://man7.org/linux/man-pages/man2/fork.2.html
last-verified: 2026-09-26
status: verified
title: One call, two returns
intent: [learn]
```

### Stem

After a successful `fork()`, how does each of the two processes know
which one it is?

### Options

- A) The child receives a `SIGCHLD` immediately after creation, while
  the parent receives nothing at all
- B) Both get the same return value and must each compare their own
  `getpid()` against `getppid()`
- C) `fork()` returns 0 in the child and the child's PID in the parent,
  from one call returning twice
- D) The kernel sets an environment variable `FORKED=1` in the child
  before it resumes execution

### Answer

C

### Why

fork(2): "On success, the PID of the child process is returned in the
parent, and 0 is returned in the child." One call, two returns — the
branch on that value is where parent and child code paths diverge, and
it is the foundation of the fork/exec model.

### Why not

- A) `SIGCHLD` goes to the *parent*, and only when the child later
  changes state (e.g. terminates) — it is not a birth announcement.
- B) The PID comparison would work, but it is unnecessary; the return
  value already encodes the answer.
- D) Environment variables are inherited data, not a kernel signaling
  channel; nothing is injected at fork.

### Handle

fork returns twice: zero in the child, child PID in the parent.

## linux-L2-01-process-lifecycle-signals-q02

```yaml
id: linux-L2-01-process-lifecycle-signals-q02
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: mcq
difficulty: 2
tags: [exec, process-image, fork-exec]
source: https://man7.org/linux/man-pages/man2/execve.2.html
last-verified: 2026-09-26
status: verified
title: Same PID, new brain
intent: [learn, refresh]
```

### Stem

A shell runs `ls` by calling `fork()` and then, in the child, `execve()`.
What does the `execve()` step do?

### Options

- A) Replaces the child's program image with `ls` (same PID, new code
  and memory) and never returns on success
- B) Creates one more process to run `ls`, which makes the shell a
  grandparent of the command that actually runs
- C) Sends the compiled `ls` code to the kernel, which then runs it in
  kernel space on behalf of the child process
- D) Loads `ls` into the child as a shared library via `dlopen()` and
  calls its `main` as an ordinary function

### Answer

A

### Why

execve(2): the running program is "replaced with a new program, with newly
initialized stack, heap, and ... data segments"; "there is no new process"
and the PID is unchanged. That is
why fork and exec are separate: fork makes the new process, exec changes
what it runs — and the shell (parent) just `wait()`s for the child.

### Why not

- B) Process creation already happened at `fork()`; exec creates
  nothing new.
- C) The program runs in user space in the child, exactly like any
  process.
- D) There is no return into the old program and no library-call
  relationship; the old image is gone.

### Handle

exec swaps the program, keeps the PID, never returns.

## linux-L2-01-process-lifecycle-signals-q03

```yaml
id: linux-L2-01-process-lifecycle-signals-q03
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: predict-run
difficulty: 3
tags: [exit-status, signals, bash]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: One hundred forty-three
intent: [refresh, polish]
```

### Stem

What does the final `echo` print? Type it.

### Code

```console
$ sleep 100 &
$ kill $!
$ wait $!
$ echo $?
```

### Answer

`143`

### Why

Bash reports a signal-killed command's exit status as 128 + signal
number. `kill` with no option sends `SIGTERM` (15), so the status is
128 + 15 = 143. Recognizing the 128+n pattern (137 = KILL, 139 = SEGV)
turns mystery exit codes in CI logs into named signals.

### Verified-output
```console
$ bash -c 'sleep 100 & kill $!; wait $!; echo $?'
143
```

docker run --init ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Killed by signal n means exit status 128+n.

### Launch

#### Format

predict-output

#### Stem

What does the final `echo` print?

#### Code

```console
$ sleep 100 &
$ kill $!
$ wait $!
$ echo $?
```

#### Options

- A) `15`
- B) `137`
- C) `-15`
- D) `143`

#### Answer

D

#### Why not

- A) Reads the signal number as the exit status; bash reports a death by
  signal n as 128 + n, not n.
- B) 137 is 128 + 9, a SIGKILL death; `kill` with no option sends SIGTERM
  (15).
- C) A negative code is how Python's `returncode` reports a signal death
  (-15 here); shell statuses use 128 + n.

## linux-L2-01-process-lifecycle-signals-q04

```yaml
id: linux-L2-01-process-lifecycle-signals-q04
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: mcq
difficulty: 3
tags: [orphans, reparenting, init]
source: https://man7.org/linux/man-pages/man2/PR_SET_CHILD_SUBREAPER.2const.html
last-verified: 2026-09-26
status: verified
title: Adopted, not abandoned
intent: [learn, refresh]
variant-of: linux-L2-01-process-lifecycle-signals-q13
```

### Stem

A parent process dies while its child is still running. What happens to
the child?

### Options

- A) It receives `SIGHUP` from the kernel the moment its parent dies,
  and ends unless it installed a handler
- B) It keeps running as an orphan, reparented to `init` (PID 1) or the
  nearest subreaper, to reap it
- C) It is frozen in state `T` until another process explicitly adopts
  it through a `ptrace()` attach call
- D) It becomes a zombie immediately, since no parent remains alive to
  collect its eventual exit status

### Answer

B

### Why

Orphans are adopted: the kernel reparents them to PID 1, or to the
nearest still-living ancestor marked as a subreaper (some init
frameworks, e.g. systemd, use one). The adopter's job is to `wait()` when the orphan eventually
exits — which is why orphans do not linger as zombies, and why
double-forking traditionally daemonized a process.

### Why not

- A) `SIGHUP` on parent death applies to specific job-control/session
  cases (and via `PR_SET_PDEATHSIG` if requested), not as a general
  rule for every child.
- C) No freezing occurs and adoption is automatic; `ptrace` is a
  debugger mechanism.
- D) Zombie means *already exited and unreaped* — the opposite order of
  events: this child is alive, and its future reaper is guaranteed.

### Handle

Orphans are adopted by init or the nearest subreaper.

## linux-L2-01-process-lifecycle-signals-q05

```yaml
id: linux-L2-01-process-lifecycle-signals-q05
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: debug-snippet
difficulty: 3
tags: [zombies, sigchld, wait]
source: https://man7.org/linux/man-pages/man2/wait.2.html
last-verified: 2026-09-26
status: verified
title: Fifty unread obituaries
intent: [refresh, polish]
```

### Stem

A Python server forks a worker per request, and each worker exits when
done. After a burst of 50 requests you see this; what is the bug?

### Code

```console
$ ps -eo pid,ppid,stat,comm | grep -c ' Z.*python3'
50
$ ps -o pid,ppid,stat,comm --ppid 177 | head -3
    PID    PPID STAT COMMAND
    179     177 Z    python3
    180     177 Z    python3
```

### Options

- A) The workers ignore `SIGTERM`, so the kernel cannot release their
  process-table entries
- B) The server should `SIGKILL` each worker after it finishes, forcing
  the kernel to clear them
- C) The workers were niced too low and never get scheduled to finish
  their own cleanup code
- D) The server never calls `wait()`/`waitpid()` on its exited children,
  so nobody collects them

### Answer

D

### Why

Every dead child stays a zombie until its parent reaps it. A forking
server must call `waitpid(..., WNOHANG)` in a loop from a `SIGCHLD`
handler (or set `SIGCHLD` to `SIG_IGN` to auto-reap). Left unfixed, the
zombies exhaust the PID space and `fork()` starts failing — killing the
*server* would also clear them, since PID 1 reaps re-parented zombies.

### Why not

- A) The workers are already dead; signal handling ended with them. No
  signal, including `SIGKILL`, affects a zombie.
- B) Same misconception as A — there is no process left to kill; only
  the parent's `wait()` (or the parent's own death) removes the entry.
- C) Zombies consume zero CPU and are never scheduled; niceness is
  irrelevant after exit.

### Verified-output
Output above is verbatim. The server was:

```python
import os, signal, sys, time
if sys.argv[1] == "ign":
    signal.signal(signal.SIGCHLD, signal.SIG_IGN)
for _ in range(50):            # 50 "requests"
    if os.fork() == 0:
        os._exit(0)            # worker finishes immediately
time.sleep(30)
```

run as `python3 server.py noign` (PID 177).

docker run --init ubuntu:24.04 (Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Children stay zombies until the parent calls wait().

## linux-L2-01-process-lifecycle-signals-q06

```yaml
id: linux-L2-01-process-lifecycle-signals-q06
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: fill-blank
difficulty: 2
tags: [trap, sigterm, shell-scripting]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: Clean up on the polite signal
intent: [learn, refresh]
```

### Stem

Fill the blank so the temp file is also removed when the script receives
the default signal sent by `kill` (it already handles Ctrl+C via `INT`).

### Code

```bash
tmp=$(mktemp)
trap 'rm -f "$tmp"' ____ INT
```

### Answer

`TERM` (accepted: `SIGTERM`, `15`)

### Why

`trap` changes the shell's disposition for a signal from the default
(terminate) to running the given command list. `kill` sends `SIGTERM` by
default, so `TERM` is the name that catches routine shutdowns — including
the one most service managers send first.

### Handle

Trap TERM too: it is what kill and service managers send.

## linux-L2-01-process-lifecycle-signals-q07

```yaml
id: linux-L2-01-process-lifecycle-signals-q07
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: command-recall
difficulty: 2
tags: [nohup, sighup, background-jobs]
source: https://man7.org/linux/man-pages/man1/nohup.1.html
last-verified: 2026-09-26
status: verified
title: Survive the hang-up
intent: [refresh]
```

### Stem

You want to start a long build over SSH so it survives the SSH session
closing, with output captured to a file. Which command form does that
with coreutils alone?

### Answer

`nohup make -j8 &` (output goes to `nohup.out` unless redirected;
accepted: `nohup make -j8 > build.log 2>&1 &`)

### Why

`nohup` runs the command immune to hangups: it makes the command ignore
`SIGHUP` — the signal delivered to a session's jobs when the terminal
goes away — and redirects output to `nohup.out` if stdout is a terminal.
The `&` is still needed; nohup itself does not background anything.

### Handle

nohup ignores HUP; you still need & to background.

## linux-L2-01-process-lifecycle-signals-q08

```yaml
id: linux-L2-01-process-lifecycle-signals-q08
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: mcq
difficulty: 3
tags: [setsid, sessions, controlling-terminal]
source: https://man7.org/linux/man-pages/man2/setsid.2.html
last-verified: 2026-09-26
status: verified
title: No terminal, no hang-up
intent: [refresh, polish]
```

### Stem

How does `setsid <cmd>` achieve terminal independence differently from
`nohup <cmd>`?

### Options

- A) It blocks every signal the terminal can generate, not only the
  hangup signal that nohup covers
- B) It starts the command in a new session with no controlling
  terminal, so terminal signals cannot reach it
- C) It forks twice so the command's parent is PID 1, which shields it
  from all job-control signals
- D) It redirects the command's file descriptors to `/dev/null`, so the
  dying terminal cannot break its I/O

### Answer

B

### Why

setsid(2) creates a new session with the caller as leader and *no
controlling terminal*. `nohup` leaves the process in the old session and
merely sets `SIGHUP` to ignored; `setsid` removes the terminal
relationship itself, so there is no terminal to send `SIGHUP` (or
Ctrl+C's `SIGINT`) in the first place — the structural version of the
same goal.

### Why not

- A) No signals are blocked; the *source* of terminal signals is
  removed instead.
- C) Reparenting to PID 1 is a side effect of orphaning, not what
  setsid does; the double-fork is a separate daemonization trick.
- D) File descriptors are untouched — a setsid'd command can still
  write to the old terminal until it disappears.

### Handle

setsid removes the terminal; nohup just ignores its hang-up.

## linux-L2-01-process-lifecycle-signals-q09

```yaml
id: linux-L2-01-process-lifecycle-signals-q09
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: mcq
difficulty: 3
tags: [process-states, d-state, ps]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Not even kill -9
intent: [learn, polish]
```

### Stem

`ps -o stat` shows a process in state `D`. What does that state mean?

### Options

- A) Dead: the process has exited and is waiting for its parent to
  read the exit status
- B) Deferred: the scheduler parked the process until CPU pressure
  drops below its nice level
- C) Debugged: a tracer has stopped the process and holds it until it
  is allowed to continue
- D) Uninterruptible sleep: blocked in the kernel, usually on I/O,
  deaf to signals

### Answer

D

### Why

`D` is uninterruptible sleep — the task is blocked in a kernel code path
(disk I/O, NFS, some driver waits) that ordinary signals cannot abort;
unless the wait is one of the kernel's "killable" ones, even `kill -9`
waits until the operation completes or fails. Many
processes stuck in `D` is a storage problem wearing a process costume,
and D-state tasks count toward the load average.

### Why not

- A) Dead-but-unreaped is state `Z` (zombie); `D` processes are very
  much alive.
- B) No such parking state exists; runnable-but-waiting tasks stay `R`.
- C) Stopped-by-tracer (and by job control) is state `T`/`t`.

### Handle

D means blocked in the kernel; signals wait their turn.

## linux-L2-01-process-lifecycle-signals-q10

```yaml
id: linux-L2-01-process-lifecycle-signals-q10
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: predict-run
difficulty: 2
tags: [process-states, sigstop, job-control]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Freeze frame
intent: [learn, refresh]
```

### Stem

What single state letter does the last command print? Type it.

### Code

```console
$ sleep 100 &
$ kill -STOP $!
$ ps -o stat= -p $!
```

### Answer

`T`

### Why

`SIGSTOP` suspends the process (and, like `SIGKILL`, cannot be caught or
ignored); ps reports stopped-by-job-control-signal as state `T`. A
`SIGCONT` would flip it back to `S`/`R`. Trailing modifier letters after
the `T` are possible but the state letter itself is `T`.

### Verified-output
```console
$ sleep 100 & p=$!; kill -STOP $p; sleep 0.2; ps -o stat= -p $p
T
```

docker run --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

STOP gives T; only CONT or KILL changes it.

### Launch

#### Format

predict-output

#### Stem

What single state letter does the last command print?

#### Code

```console
$ sleep 100 &
$ kill -STOP $!
$ ps -o stat= -p $!
```

#### Options

- A) `T`
- B) `S`
- C) `t`
- D) `D`

#### Answer

A

#### Why not

- B) `S` is interruptible sleep; STOP suspends the task outright, and it
  reports `T` until a CONT arrives.
- C) Lowercase `t` is "stopped by debugger during the tracing"; `kill -STOP`
  is a job-control stop, which ps shows as `T`.
- D) `D` is uninterruptible sleep, blocked in the kernel on I/O; a stopped
  task is not waiting on anything.

## linux-L2-01-process-lifecycle-signals-q11

```yaml
id: linux-L2-01-process-lifecycle-signals-q11
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: what-breaks
difficulty: 3
tags: [zombies, pid-exhaustion, fork]
source: https://man7.org/linux/man-pages/man7/pid_namespaces.7.html
last-verified: 2026-09-26
status: verified
title: A graveyard with a quota
intent: [refresh, polish]
trap: true
```

### Stem

A container's PID 1 is a shell script that spawns child jobs but never
waits for them, and the container runs with `pids.max = 4096`. What
breaks after a while?

### Scenario

Inside the container there is no other init; the script loops forever
starting a ~1-second job each iteration.

### Options

- A) Zombies pile up to the pids limit, then every `fork()` fails
  with `EAGAIN`
- B) Nothing: the host's real init reaps dead children on the
  container's behalf
- C) The kernel kills the oldest zombies once over the limit, so the
  loop keeps going
- D) Memory fills up, since each zombie keeps its full heap until a
  parent reaps it

### Answer

A

### Why

Each unreaped child keeps a process-table entry, and inside the
container there is no ancestor beyond the negligent PID 1 to adopt and
reap them — pid_namespaces(7): orphans are reparented to the init "in
the PID namespace of its parent". A zombie counts against `pids.max` like
any task, so the cgroup fills with corpses and `fork` returns `EAGAIN`.
This is why "a real init as PID 1" (tini, `docker run --init`) exists.

### Why not

- B) Reparenting cannot cross the PID namespace boundary; the host init
  never sees these zombies.
- C) The kernel never garbage-collects zombies; only `wait()` by the
  parent (or parent death → reaping ancestor) removes them.
- D) Zombie memory is already released; what leaks is PID/table slots,
  which is why the failure is fork errors, not OOM.

### Handle

A non-reaping PID 1 turns every child into a permanent zombie.

## linux-L2-01-process-lifecycle-signals-q12

```yaml
id: linux-L2-01-process-lifecycle-signals-q12
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: command-recall
difficulty: 2
tags: [pstree, process-tree, ppid]
source: https://man7.org/linux/man-pages/man1/pstree.1.html
last-verified: 2026-09-26
status: verified
title: Family tree, with numbers
intent: [learn, refresh]
```

### Stem

Which command displays the running processes as a parent→child tree,
with PIDs shown next to each name?

### Answer

`pstree -p` (accepted: `ps -ejH`, `ps axjf` — the "forest" views of ps)

### Why

`pstree` renders the ancestry that PPID columns only imply, which is the
fastest way to see who spawned a mystery process or which service owns a
runaway worker. `-p` adds PIDs so you can act on what you see.

### Handle

pstree -p draws the ancestry PPID only implies.

## linux-L2-01-process-lifecycle-signals-q13

```yaml
id: linux-L2-01-process-lifecycle-signals-q13
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: read-the-output
difficulty: 3
tags: [orphans, reparenting, pid-namespaces]
source: https://man7.org/linux/man-pages/man7/pid_namespaces.7.html
last-verified: 2026-09-26
status: verified
title: PPID changed overnight
intent: [learn, refresh]
```

### Stem

A deploy wrapper (PID 20) started a background `sleep` and exited. You
check the child before and after. What happened to it?

### Output

```console
$ ps -o pid,ppid,comm -p 22
    PID    PPID COMMAND
     22      20 sleep
$ ps -o pid,ppid,comm -p 22
    PID    PPID COMMAND
     22       1 sleep
$ ps -o pid,comm -p 1
    PID COMMAND
      1 docker-init
```

### Options

- A) It now belongs to the shell that ran the wrapper, its grandparent,
  shown as PPID 1
- B) It got SIGHUP when its parent exited, and PPID 1 marks a task that
  is shutting down
- C) It was adopted by the namespace's init (docker-init), which will
  reap it when it exits
- D) It became a zombie: PPID 1 marks an exited task waiting for init to
  collect its status

### Answer

C

### Why

pid_namespaces(7): an orphan "is reparented to the 'init' process in the
PID namespace of its parent" unless a nearer ancestor is a subreaper.
Here that init is `docker-init`, which calls `wait()` for adopted
children — so when `sleep` finishes it will not linger as a zombie.

### Why not

- A) Reparenting skips the grandparent unless it registered as a
  subreaper; PID 1 here is docker-init, not a shell.
- B) Parent death sends no signal unless the child asked for one with
  `PR_SET_PDEATHSIG`; the child is still `S`, alive.
- D) The `sleep` is alive; a zombie would show `Z` and `<defunct>`.

### Verified-output
Output above is verbatim. Setup:
`bash -c 'sleep 300 & echo "child $!"; exec sleep 1' &` (PID 20), with the
second `ps` 1.5 s later.

docker run --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Orphans go to their namespace's init, not to grandma.

### Launch

#### Format

debug-snippet

#### Stem

A deploy wrapper (PID 20) started a background `sleep` and exited. You
check the child before and after. What happened to it?

#### Code

```console
$ ps -o pid,ppid,comm -p 22
    PID    PPID COMMAND
     22      20 sleep
$ ps -o pid,ppid,comm -p 22
    PID    PPID COMMAND
     22       1 sleep
$ ps -o pid,comm -p 1
    PID COMMAND
      1 docker-init
```

#### Options

- A) It now belongs to the shell that ran the wrapper, its grandparent,
  shown as PPID 1
- B) It got SIGHUP when its parent exited, and PPID 1 marks a task that
  is shutting down
- C) It was adopted by the namespace's init (docker-init), which will
  reap it when it exits
- D) It became a zombie: PPID 1 marks an exited task waiting for init to
  collect its status

#### Answer

C

#### Why not

- A) Reparenting skips the grandparent unless it registered as a
  subreaper; PID 1 here is docker-init, not a shell.
- B) Parent death sends no signal unless the child asked for one with
  `PR_SET_PDEATHSIG`; the child is still `S`, alive.
- D) The `sleep` is alive; a zombie would show `Z` and `<defunct>`.

## linux-L2-01-process-lifecycle-signals-q14

```yaml
id: linux-L2-01-process-lifecycle-signals-q14
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: case-file
difficulty: 3
tags: [pid-1, sigterm, containers]
source: https://man7.org/linux/man-pages/man7/pid_namespaces.7.html
last-verified: 2026-09-26
status: verified
title: The ten-second goodbye
intent: [refresh, polish]
trap: true
```

### Stem

Work the case: why does this container ignore its stop signal, and how
do you fix it?

### Scenario

A container runs `sleep 300` as its command. `docker stop` (SIGTERM,
then SIGKILL after a 10-second grace period) takes the full 10 seconds
every time, while the same container started with `--init` stops in
about a tenth of a second.

### Step 1

#### Format

mcq

#### Stem

Why does `sleep`, which dies instantly from SIGTERM in a shell, ignore it
here?

#### Options

- A) `sleep` blocks SIGTERM while inside `nanosleep()`, and resumes
  handling it only after waking
- B) As PID 1 of its namespace it receives only signals it has installed
  handlers for, and has none
- C) `docker stop` sends SIGHUP rather than SIGTERM, and `sleep` is
  written to ignore hang-ups
- D) The cgroup freezer holds the SIGTERM until the grace period ends,
  then drops it for SIGKILL

#### Why not

- A) Sleeping in `nanosleep()` is interruptible; the same `sleep` dies
  at once outside PID 1.
- C) Docker's documented first signal is SIGTERM.
- D) Stopping a container does not freeze it; the freezer is used by
  `docker pause`.

### Step 2

#### Format

predict-run

#### Stem

After the 10-second stop, what exit code does Docker record? Type it.

#### Code

```console
$ docker inspect -f '{{.State.ExitCode}}' stopt
```

### Step 3

#### Format

fill-blank

#### Stem

Fill the blank so a tiny init runs as PID 1, forwards SIGTERM to `sleep`
and reaps children.

#### Code

```console
$ docker run -d --____ ubuntu:24.04 sleep 300
```

### Answer

1: B
2: `137`
3: `init`

### Why

pid_namespaces(7): "Only signals for which the 'init' process has
established a signal handler can be sent to the 'init' process by other
members of the PID namespace." `sleep` installs no handlers, so SIGTERM
to PID 1 is dropped; only the SIGKILL from outside the namespace lands,
giving 128 + 9 = 137. With `--init`, `docker-init` is PID 1: it forwards
SIGTERM to `sleep` (a normal process again), which dies at once with
143. Applications that must be PID 1 need their own TERM handler.

### Verified-output
```console
=== docker run -d  ubuntu:24.04 sleep 300
$ time docker stop stopt
stopt

real	0m10.151s
$ docker inspect -f '{{.State.ExitCode}}' stopt
137
=== docker run -d --init ubuntu:24.04 sleep 300
$ time docker stop stopt
stopt

real	0m0.090s
$ docker inspect -f '{{.State.ExitCode}}' stopt
143
```

Inside the first container, `kill -TERM 1` left PID 1 in state `Ss`,
with `SigCgt: 0000000000000000` (no handlers) in `/proc/1/status`.

Docker 29.1.3 (Ubuntu docker.io), ubuntu:24.04 image, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

PID 1 hears only the signals it asked to handle.

### Launch

#### Format

what-breaks

#### Stem

Why does `sleep`, which dies instantly from SIGTERM in a shell, ignore it
in this container?

#### Scenario

A container runs `sleep 300` as its command. `docker stop` (SIGTERM,
then SIGKILL after a 10-second grace period) takes the full 10 seconds
every time, while the same container started with `--init` stops in
about a tenth of a second.

#### Options

- A) `sleep` blocks SIGTERM while inside `nanosleep()`, and resumes
  handling it only after waking
- B) As PID 1 of its namespace it receives only signals it has installed
  handlers for, and has none
- C) `docker stop` sends SIGHUP rather than SIGTERM, and `sleep` is
  written to ignore hang-ups
- D) The cgroup freezer holds the SIGTERM until the grace period ends,
  then drops it for SIGKILL

#### Answer

B

#### Why not

- A) Sleeping in `nanosleep()` is interruptible; the same `sleep` dies
  at once outside PID 1.
- C) Docker's documented first signal is SIGTERM.
- D) Stopping a container does not freeze it; the freezer is used by
  `docker pause`.

## linux-L2-01-process-lifecycle-signals-q15

```yaml
id: linux-L2-01-process-lifecycle-signals-q15
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: review-diff
difficulty: 3
tags: [zombies, sigchld, fork]
source: https://man7.org/linux/man-pages/man2/wait.2.html
last-verified: 2026-09-26
status: verified
title: Tidying away the reaper
intent: [refresh, polish]
trap: true
```

### Stem

A cleanup PR on the forking server swaps one line for a startup log. One
line must be blocked before merge: which, and which comment names the
real risk?

### Diff

```diff
--- a/server.py
+++ b/server.py
@@ -10,7 +10,7 @@ def serve(sock):
-    signal.signal(signal.SIGCHLD, signal.SIG_IGN)
+    log.info("serving on %s", sock.getsockname())
     while True:
         conn, _ = sock.accept()
         if os.fork() == 0:
             handle(conn)
             os._exit(0)
         conn.close()
```

### Comments

- A) line 5: a log line on every startup is noise here; drop it or move
  it to debug level
- B) line 9: `os._exit(0)` skips atexit hooks, so the worker's buffered
  logs are lost
- C) line 4: without SIG_IGN nobody reaps the workers; zombies pile up
  until fork fails
- D) line 10: closing `conn` in the parent drops the client the worker
  is still serving

### Answer

line 4, C

### Why

wait(2): with SIGCHLD set to SIG_IGN, "children that terminate do not
become zombies". That one line was the server's entire reaping strategy;
remove it and every finished worker stays a zombie, eating PIDs until
`fork()` fails. Keep it, or add a `SIGCHLD` handler that loops
`waitpid(-1, WNOHANG)`.

### Why not

- A) A startup log is a style nit, not a merge blocker.
- B) `_exit` in a forked child is the correct call: it avoids re-running
  the parent's atexit hooks and double-flushing inherited buffers.
- D) After fork the worker holds its own copy of the socket; the parent
  closing its copy is required hygiene, not a disconnect.

### Verified-output
```console
$ python3 server.py noign & sleep 1; ps -eo pid,ppid,stat,comm | grep -c " Z.*python3"
50
$ python3 server.py ign & sleep 1; ps -eo pid,ppid,stat,comm | grep -c " Z.*python3"
0
```

Same 50-fork `server.py` as q05, with and without the SIG_IGN line.

docker run --init ubuntu:24.04 (Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Deleting SIG_IGN on SIGCHLD deletes the reaper.

### Launch

#### Format

debug-snippet

#### Stem

A cleanup PR on the forking server swaps one line for a startup log.
Which review comment names the change that must block the merge?

#### Code

```diff
--- a/server.py
+++ b/server.py
@@ -10,7 +10,7 @@ def serve(sock):
-    signal.signal(signal.SIGCHLD, signal.SIG_IGN)
+    log.info("serving on %s", sock.getsockname())
     while True:
         conn, _ = sock.accept()
         if os.fork() == 0:
             handle(conn)
             os._exit(0)
         conn.close()
```

#### Options

- A) The new startup log line is noise here; drop it or move it to debug
  level
- B) `os._exit(0)` skips atexit hooks, so each worker's buffered logs are
  lost
- C) Removing `SIG_IGN` leaves nobody reaping workers; zombies pile up
  until fork fails
- D) Closing `conn` in the parent drops the client the worker is still
  serving

#### Answer

C

#### Why not

- A) A startup log is a style nit, not a merge blocker.
- B) `_exit` in a forked child is the correct call: it avoids re-running
  the parent's atexit hooks and double-flushing inherited buffers.
- D) After fork the worker holds its own copy of the socket; the parent
  closing its copy is required hygiene, not a disconnect.

## linux-L2-01-process-lifecycle-signals-q16

```yaml
id: linux-L2-01-process-lifecycle-signals-q16
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: tap-line
difficulty: 3
tags: [trap, sigterm, shell-scripting]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: Cleaned up and carried on
intent: [refresh, polish]
trap: true
```

### Stem

A deploy tool sends this logger `SIGTERM`, then waits for it to exit.
It never does. Tap the line responsible.

### Code

```bash
#!/bin/bash
tmp=$(mktemp)
trap 'rm -f "$tmp"' TERM
while true; do
  date >> "$tmp"
  sleep 1
done
```

### Bug

The TERM handler cleans up but never exits, so SIGTERM no longer ends
the script.

### Answer

3

### Why

A trap replaces the default action. The default for SIGTERM was
"terminate"; this handler removes the file and returns, and the loop
carries on — even re-creating the file on the next `date >>`. A cleanup
trap on TERM must end with `exit` (e.g. `exit 143`) to keep the signal's
meaning.

### Why not

- Line 2: `mktemp` is the right way to get the file; creation is fine.
- Line 4: an endless loop is the logger's job; it ends on signal with a
  correct trap.
- Line 6: `sleep 1` delays the handler by at most a second; it does not
  swallow the signal.

### Verified-output
```console
$ kill 87
$ ps -o pid,stat,comm -p 87
    PID STAT COMMAND
     87 S    tick.sh
/tmp/tmp.4DWLowoQGy
```

`ps` ran 2.5 s after the `kill`; the last line is `ls /tmp/tmp.*` — the
file the handler removed, re-created by the next loop iteration.

docker run --init ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

A trap replaces the default; add exit to keep dying.

### Launch

#### Format

debug-snippet

#### Stem

A deploy tool sends this logger `SIGTERM`, then waits for it to exit.
It never does. What is the bug?

#### Code

```bash
#!/bin/bash
tmp=$(mktemp)
trap 'rm -f "$tmp"' TERM
while true; do
  date >> "$tmp"
  sleep 1
done
```

#### Options

- A) Line 3: the handler removes the file and returns, so TERM no longer
  ends the script
- B) Line 6: `sleep 1` blocks SIGTERM, so a kill arriving mid-sleep is
  thrown away
- C) Line 2: the `$(mktemp)` subshell stays behind, and it is the process
  still alive
- D) Line 1: a `#!/bin/bash` script ignores SIGTERM unless it runs
  interactively

#### Answer

A

#### Why not

- B) `sleep 1` delays the handler by at most a second; it does not
  swallow the signal.
- C) The command substitution finished before line 3 ran; the survivor
  in `ps` is `tick.sh` itself.
- D) Backwards: bash ignores SIGTERM only when interactive; a script
  shell dies from it until a trap replaces that default.

## linux-L2-01-process-lifecycle-signals-q17

```yaml
id: linux-L2-01-process-lifecycle-signals-q17
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: trace-state
difficulty: 3
tags: [zombies, wait, process-states]
source: https://man7.org/linux/man-pages/man2/wait.2.html
last-verified: 2026-09-26
status: verified
title: Between exit and wait
intent: [learn, polish]
```

### Stem

Trace the child's `ps` state letter over time. What is it at t = 2.0 s?

### Code

```python
import os, time
pid = os.fork()
if pid == 0:
    time.sleep(1)
    os._exit(3)
time.sleep(3)
os.waitpid(pid, 0)
time.sleep(30)
```

### Frames

| Time | Child is doing | Child state |
| --- | --- | --- |
| 0.5 s | sleeping inside `time.sleep(1)` | `S` |
| 2.0 s | exited at 1 s; parent still sleeping | ? |
| 4.0 s | parent's `waitpid` has returned | gone |

### Answer

`Z`

### Why

Between the child's exit (1 s) and the parent's `waitpid` (3 s) the
kernel keeps the PID, exit status 3 and resource usage for the parent to
collect — wait(2) calls that a zombie. The entry vanishes the moment the
wait returns.

### Verified-output
```console
t=0.5 S
t=2.0 Z
t=4.0 gone
```

Probe: `python3 life.py &` then `ps -o stat= -p <child>` at each time
(`gone` = ps found no such PID).

docker run --init ubuntu:24.04 (Python 3.12.3), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

Every child is briefly a zombie; wait() ends it.

### Launch

#### Format

predict-output

#### Stem

The child exits at 1 s; the parent sleeps until 3 s before `waitpid`.
What does `ps -o stat= -p <child>` print at t = 2.0 s?

#### Code

```python
import os, time
pid = os.fork()
if pid == 0:
    time.sleep(1)
    os._exit(3)
time.sleep(3)
os.waitpid(pid, 0)
time.sleep(30)
```

#### Options

- A) `S`
- B) `X`
- C) `Z`
- D) `D`

#### Answer

C

#### Why not

- A) The child was `S` inside its sleep at 0.5 s, but it called `_exit`
  at 1 s; nothing of it runs any more.
- B) ps(1) lists `X` as "dead (should never be seen)"; an exited child
  whose parent has not waited yet shows `Z`.
- D) `D` is a live task blocked in the kernel; the exited child has no
  code left to run, only an entry awaiting collection.

## linux-L2-01-process-lifecycle-signals-q18

```yaml
id: linux-L2-01-process-lifecycle-signals-q18
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: min-edit
difficulty: 3
tags: [timeout, sigkill, shell-scripting]
source: https://man7.org/linux/man-pages/man1/timeout.1.html
last-verified: 2026-09-26
status: verified
title: A deadline with teeth
intent: [refresh, polish]
```

### Stem

A CI step wraps a flush job in `timeout 3`, but the job traps SIGTERM and
keeps going, so the pipeline hangs. Minimal edit so it is killed 1 s
after the TERM?

### Code

```console
$ timeout 3 ./job.sh
job: TERM ignored, still flushing
Terminated
(after 6 s:)
    PID STAT COMMAND
    119 S    /bin/bash ./job.sh
```

### Expected

The job is gone about 4 s after start, and the step reports 137.

### Answer

Add `-k 1`: `timeout -k 1 3 ./job.sh` (accepted: `--kill-after=1`
anywhere before the duration)

### Why

timeout(1) sends TERM at the deadline and, with `-k`, "also send a KILL
signal if COMMAND is still running this long after the initial signal".
A handler can refuse TERM; nothing refuses KILL, and timeout reports it
as 137 (128+9).

### Verified-output
```console
$ time timeout -k 1 3 ./job.sh; echo $?
Terminated
job: TERM ignored, still flushing
/tmp/to.sh: line 1:   154 Killed                  timeout -k 1 3 ./job.sh

real	0m4.005s
user	0m0.000s
sys	0m0.001s
137
```

`job.sh`: `trap 'echo "job: TERM ignored, still flushing"' TERM` then
`while true; do sleep 0.2; done`. The `### Code` listing is the same
job under plain `timeout 3`, with `ps -o pid,stat,args -C job.sh` 6 s in.

docker run --init ubuntu:24.04 (coreutils 9.4), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

timeout -k backs the polite TERM with a KILL.

### Launch

#### Format

fill-blank

#### Stem

A CI step wraps a flush job in `timeout 3`, but the job traps SIGTERM and
keeps going, so the pipeline hangs. Fill the blank so the job is killed
1 s after the TERM.

#### Code

```console
$ timeout ____ 3 ./job.sh
```

#### Answer

`-k 1` (accepted: `-k1`, `--kill-after=1`, `--kill-after 1`)

## linux-L2-01-process-lifecycle-signals-q19

```yaml
id: linux-L2-01-process-lifecycle-signals-q19
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: predict-run
difficulty: 3
tags: [execve, signal-disposition, nohup]
source: https://man7.org/linux/man-pages/man2/execve.2.html
last-verified: 2026-09-26
status: verified
title: Ignorance is inherited
intent: [learn, polish]
trap: true
```

### Stem

The subshell ignores TERM, then execs `sleep`. What state letter does
`ps` print after the `kill`? Type it.

### Code

```console
$ ( trap '' TERM; exec sleep 100 ) &
$ kill $!
$ ps -o stat= -p $!
```

### Answer

`S`

### Why

execve(2): caught signals are reset to default, but dispositions that are
*ignored* are left unchanged. `sleep` starts life ignoring TERM without
ever asking, so `kill` does nothing and it keeps sleeping. This is exactly
how `nohup` works — ignore SIGHUP, then exec the command.

### Verified-output
```console
$ ps -o stat=,comm= -p 80
S    sleep
SigIgn:	0000000000004000
```

The `kill` ran 0.2 s before `ps`; the second line is
`grep SigIgn /proc/80/status` — bit 14 (0x4000) is signal 15, TERM.

docker run --init ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

exec resets handlers but keeps ignored signals ignored.

### Launch

#### Format

predict-output

#### Stem

The subshell ignores TERM, then execs `sleep`. What state letter does
`ps` print after the `kill`?

#### Code

```console
$ ( trap '' TERM; exec sleep 100 ) &
$ kill $!
$ ps -o stat= -p $!
```

#### Options

- A) `Z`
- B) `S`
- C) `R`
- D) `T`

#### Answer

B

#### Why not

- A) Assumes exec reset TERM to its default so `sleep` died; execve(2)
  keeps ignored signals ignored, so the kill does nothing.
- C) An ignored signal never wakes the sleep; the process stays blocked
  in its timer, as the verified `S` shows.
- D) `T` needs a stop signal such as STOP; TERM's default action is to
  terminate, and here even that is switched off.

## linux-L2-01-process-lifecycle-signals-q20

```yaml
id: linux-L2-01-process-lifecycle-signals-q20
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: predict-run
difficulty: 2
tags: [exit-status, sigkill, bash]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: One hundred thirty-seven
intent: [refresh]
variant-of: linux-L2-01-process-lifecycle-signals-q03
```

### Stem

Same setup, but the job is killed with `-9`. What does `echo $?` print?
Type it.

### Code

```console
$ sleep 100 &
$ kill -9 $!
$ wait $!
$ echo $?
```

### Answer

`137`

### Why

SIGKILL is signal 9, so bash reports 128 + 9 = 137. In CI and container
logs, 137 usually means something outside the process — an OOM kill, a
timeout escalation, `docker stop` after its grace period — sent SIGKILL.

### Verified-output
```console
$ bash -c 'sleep 100 & kill -9 $!; wait $!; echo $?'
bash: line 1:    74 Killed                  sleep 100
137
```

docker run --init ubuntu:24.04 (bash 5.2.21), kernel 6.8.0-134-generic (Lima VM k6)

### Handle

137 is 128+9: someone sent SIGKILL.

### Launch

#### Format

predict-output

#### Stem

The background job is killed with `-9`. What does the final `echo`
print?

#### Code

```console
$ sleep 100 &
$ kill -9 $!
$ wait $!
$ echo $?
```

#### Options

- A) `143`
- B) `-9`
- C) `139`
- D) `137`

#### Answer

D

#### Why not

- A) 143 is 128 + 15, the SIGTERM status; `-9` sends SIGKILL.
- B) A negative code is how Python's `returncode` reports a signal
  death; bash reports 128 + n.
- C) 139 is 128 + 11, a SIGSEGV crash, the other famous status;
  SIGKILL is signal 9.

## linux-L2-01-process-lifecycle-signals-q21

```yaml
id: linux-L2-01-process-lifecycle-signals-q21
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: predict-run
difficulty: 2
tags: [process-states, sigcont, job-control]
source: https://man7.org/linux/man-pages/man1/ps.1.html
last-verified: 2026-09-26
status: verified
title: Thawed back to sleep
intent: [learn]
variant-of: linux-L2-01-process-lifecycle-signals-q10
```

### Stem

The stopped `sleep` from before now receives `SIGCONT`. What state letter
does `ps` print? Type it.

### Code

```console
$ kill -CONT $!
$ ps -o stat= -p $!
```

### Answer

`S`

### Why

SIGCONT resumes the process where it was: inside its sleep. So it
returns to `S` (interruptible sleep), not `R` — "continued" means
eligible to run again, not busy.

### Verified-output
```console
T
S
```

Same probe as q10, continued: `ps -o stat= -p $p` after `kill -STOP`, then
again 0.2 s after `kill -CONT`.

docker run --init ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6)

### Handle

CONT resumes whatever the task was doing, sleep included.

### Launch

#### Format

predict-output

#### Stem

A stopped background `sleep` receives `SIGCONT`. What state letter does
`ps` print?

#### Code

```console
$ sleep 100 &
$ kill -STOP $!
$ kill -CONT $!
$ ps -o stat= -p $!
```

#### Options

- A) `R`
- B) `T`
- C) `S`
- D) `D`

#### Answer

C

#### Why not

- A) "Continued" means eligible to run again, not busy; the task resumes
  inside its sleep.
- B) signal(7): CONT's default action is to continue the process if it
  is stopped; `fg` and `bg` only send that signal.
- D) The resumed sleep is interruptible, `S`; `D` is an uninterruptible
  kernel wait, usually on I/O.

## linux-L2-01-process-lifecycle-signals-q22

```yaml
id: linux-L2-01-process-lifecycle-signals-q22
skill: linux
level: L2
lesson: linux-L2-01-process-lifecycle-signals
format: fill-blank
difficulty: 3
tags: [zombies, sigchld, python]
source: https://man7.org/linux/man-pages/man2/wait.2.html
last-verified: 2026-09-26
status: verified
title: Let the kernel reap
intent: [learn, refresh]
variant-of: linux-L2-01-process-lifecycle-signals-q05
```

### Stem

Fill the blank so the forking server's finished workers never become
zombies, with no `wait()` calls anywhere.

### Code

```python
signal.signal(signal.SIGCHLD, signal.____)
```

### Answer

`SIG_IGN`

### Why

wait(2): when SIGCHLD's disposition is SIG_IGN, "children that terminate
do not become zombies". The trade-off: the parent can no longer read
their exit statuses — fine for fire-and-forget workers, wrong when the
parent must know which ones failed.

### Handle

Ignoring SIGCHLD tells the kernel to reap for you.
