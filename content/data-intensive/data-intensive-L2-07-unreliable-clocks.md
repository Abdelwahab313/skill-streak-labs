---
lesson: data-intensive-L2-07-unreliable-clocks
title: Unreliable clocks & process pauses
skill: data-intensive
track: consistency-consensus
level: L2
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L2-07-unreliable-clocks-q01

```yaml
id: data-intensive-L2-07-unreliable-clocks-q01
format: mcq
difficulty: 2
tags: [monotonic-clock, durations, timeouts]
source: https://man7.org/linux/man-pages/man2/clock_gettime.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Linux service measures how long each request takes, to enforce a timeout. Which
clock should it read, and why?

### Options

- A) `CLOCK_REALTIME`, since it is the only clock kept in sync with the other
  machines, so the durations measured match those of other hosts
- B) `CLOCK_MONOTONIC`, since it is not affected by discontinuous jumps in the
  system time, so the difference of two readings is a true interval
- C) `CLOCK_REALTIME`, since a time-of-day reading is exact to the nanosecond
  once NTP has synced it, which makes its intervals the most precise
- D) `CLOCK_MONOTONIC`, since its readings from different machines can be
  compared directly, which also lets it time requests that span hosts

### Answer

B

### Why

clock_gettime(2): `CLOCK_REALTIME` is "affected by discontinuous jumps in the
system time (e.g., if the system administrator manually changes the clock)";
`CLOCK_MONOTONIC` is "not affected by discontinuous jumps." A time-of-day clock
answers "what time is it"; only a monotonic clock answers "how much time
passed."

### Why not

- A) Being synced to other machines is what lets NTP step the clock, which
  corrupts local intervals.
- C) Resolution is not accuracy; a jump in the middle of a measurement
  makes the interval wrong by the size of the jump.
- D) Monotonic readings count from "some unspecified point in the past" per
  machine, so they cannot be compared across machines.

## data-intensive-L2-07-unreliable-clocks-q02

```yaml
id: data-intensive-L2-07-unreliable-clocks-q02
format: what-breaks
difficulty: 2
tags: [clock-step, realtime-clock, timeouts]
source: https://man7.org/linux/man-pages/man2/clock_gettime.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

A job runner computes elapsed time as `time.time() - start` (the time-of-day
clock) and kills jobs after 30 seconds. On a freshly booted VM, chrony steps the
clock back by 40 seconds during a running job. What breaks?

### Scenario

The job started 10 seconds before the step and keeps running normally.

### Options

- A) The job is killed at once, since the step makes the elapsed time jump
  forward by 40 seconds, well past the 30-second limit it has to respect
- B) Nothing, since `time.time()` is shielded from clock steps by the
  interpreter, which smooths out any jumps it sees into a gradual change
- C) The job is killed after exactly 30 seconds anyway, because the kernel
  compensates the step inside every running process for a short while
- D) Elapsed time goes negative and the job overruns: the check does not
  fire until well after 30 seconds of real time have passed

### Answer

D

### Why

A step of the time-of-day clock moves every later reading, so `now - start`
becomes about -30 s right after the step and needs another 60 s of real time to
reach 30. `CLOCK_REALTIME` is "affected by discontinuous jumps in the system
time"; Python's `time.monotonic()` is the fix.

### Why not

- A) The clock went backwards, so elapsed time shrinks, not grows.
- B) `time.time()` returns the system's wall-clock time as is; nothing
  smooths it.
- C) The kernel does not adjust past readings held by programs; each reading
  simply reflects the new time.

## data-intensive-L2-07-unreliable-clocks-q03

```yaml
id: data-intensive-L2-07-unreliable-clocks-q03
format: what-breaks
difficulty: 2
tags: [monotonic-clock, cross-machine, latency]
source: https://man7.org/linux/man-pages/man2/clock_gettime.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Service A stamps each message with its `CLOCK_MONOTONIC` reading, and service B,
on another host, computes delivery latency as its own `CLOCK_MONOTONIC` reading
minus the stamp. What breaks?

### Scenario

Both hosts have correct NTP-synced wall clocks and never step them.

### Options

- A) The latencies are meaningless: each host's monotonic clock counts from
  its own unspecified starting point, often its boot time
- B) The latencies are correct but coarse, since monotonic clocks tick only
  once per millisecond, which is too slow for message latency
- C) The latencies are correct, since NTP keeps the monotonic clocks of both
  hosts aligned in the same way that it aligns their wall clocks
- D) The latencies are off only by the network delay, since that is the one
  thing a pair of monotonic readings from two hosts cannot account for

### Answer

A

### Why

clock_gettime(2): `CLOCK_MONOTONIC` "represents monotonic time since—as described
by POSIX—'some unspecified point in the past'." Two hosts' points differ, so the
difference of their readings has no meaning. Monotonic clocks are for intervals
measured on one machine; cross-machine latency needs synchronized wall clocks
and an error estimate.

### Why not

- B) Resolution is not the problem; the zero points differ.
- C) NTP adjusts the frequency of the monotonic clock but never aligns its
  starting point across machines.
- D) The error is the difference between two arbitrary starting points,
  which can be days, not the network delay.

## data-intensive-L2-07-unreliable-clocks-q04

```yaml
id: data-intensive-L2-07-unreliable-clocks-q04
format: mcq
difficulty: 3
tags: [ntp, chrony, step-vs-slew]
source: https://chrony-project.org/doc/4.6/chrony.conf.html
last-verified: 2026-09-26
status: verified
```

### Stem

A host's `chrony.conf` (chrony 4.6) contains `makestep 1.0 3`. How does chronyd
correct a 5-second offset found one day after boot?

### Options

- A) It steps the clock at once, since `makestep 1.0` means any offset above one
  second is corrected by an immediate jump of the system clock
- B) It stops correcting the clock at all, since the directive only permits
  corrections during the first three updates after chronyd starts
- C) It slews the clock, speeding it up or slowing it down gradually, since
  stepping is allowed only during the first three clock updates
- D) It steps the clock in three jumps of equal size, since the second argument
  sets how many steps a large correction is split into over time

### Answer

C

### Why

The docs: `makestep` "forces chronyd to step the system clock if the adjustment is
larger than a threshold value, but only if there were no more clock updates since
chronyd was started than the specified limit." Otherwise chronyd corrects by
"slowing down or speeding up the clock as required," so a large late offset
takes a long time to remove.

### Why not

- A) The update limit applies; one day after boot it is long exceeded.
- B) Corrections continue by slewing; only stepping is restricted.
- D) The second argument is the update-count limit, not a number of steps.

## data-intensive-L2-07-unreliable-clocks-q05

```yaml
id: data-intensive-L2-07-unreliable-clocks-q05
format: fill-blank
difficulty: 2
tags: [clock-gettime, monotonic-clock, elapsed-time]
source: https://man7.org/linux/man-pages/man2/clock_gettime.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the clock id that makes this elapsed-time measurement immune to someone
setting the system time; the end reading uses the same clock.

### Code

```c
struct timespec start, end;
clock_gettime(____, &start);
do_work();
clock_gettime(/* same clock */, &end);
```

### Answer

`CLOCK_MONOTONIC` (accepted: `CLOCK_MONOTONIC_RAW`, `CLOCK_BOOTTIME`)

### Why

`CLOCK_MONOTONIC` and `CLOCK_BOOTTIME` are documented as "nonsettable," and
`CLOCK_MONOTONIC_RAW` is "similar to CLOCK_MONOTONIC," so setting the system
time moves none of them and their differences are real intervals.
`CLOCK_BOOTTIME` also counts time spent suspended, and
`CLOCK_MONOTONIC_RAW` skips NTP frequency adjustment; plain `CLOCK_MONOTONIC` is
the usual choice for timeouts.

## data-intensive-L2-07-unreliable-clocks-q06

```yaml
id: data-intensive-L2-07-unreliable-clocks-q06
format: mcq
difficulty: 3
tags: [monotonic-raw, frequency-adjustment, ntp]
source: https://man7.org/linux/man-pages/man2/clock_gettime.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

`CLOCK_MONOTONIC` never jumps, yet its rate can still change under NTP. Which
Linux clock gives raw hardware time that NTP never adjusts?

### Options

- A) `CLOCK_REALTIME_COARSE`, since the coarse variant reads a cached value
  that NTP leaves alone, so it neither jumps nor has its rate adjusted
- B) `CLOCK_BOOTTIME`, since it is identical to `CLOCK_MONOTONIC` except that
  NTP does not change its rate, which is why it keeps counting in suspend
- C) `CLOCK_PROCESS_CPUTIME_ID`, since CPU time is counted by the scheduler
  directly and so is not subject to any adjustment made by NTP daemons
- D) `CLOCK_MONOTONIC_RAW`, since it gives raw hardware-based time that is not
  subject to frequency adjustments, unlike `CLOCK_MONOTONIC`

### Answer

D

### Why

clock_gettime(2): `CLOCK_MONOTONIC` "is affected by frequency adjustments";
`CLOCK_MONOTONIC_RAW` is "similar to CLOCK_MONOTONIC, but provides access to a
raw hardware-based time that is not subject to frequency adjustments." Slewing
is how NTP corrects time without jumps, so the plain monotonic clock's rate
reflects it.

### Why not

- A) The coarse realtime clock is a faster, lower-resolution realtime clock;
  it still jumps with the system time.
- B) `CLOCK_BOOTTIME` differs from `CLOCK_MONOTONIC` only by including time
  spent suspended.
- C) CPU-time clocks measure CPU consumed by a process, not elapsed time.

## data-intensive-L2-07-unreliable-clocks-q07

```yaml
id: data-intensive-L2-07-unreliable-clocks-q07
format: what-breaks
difficulty: 3
tags: [clock-skew, event-ordering, logs]
source: https://man7.org/linux/man-pages/man2/clock_gettime.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

During an incident, an engineer merges logs from three servers and sorts them by
wall-clock timestamp. In the result, server B's "reply sent" line comes before
server A's "request sent" line for the same request. What is going on?

### Scenario

The servers run NTP. B handles A's request, so B's reply really came after A's
request.

### Options

- A) The logs were written in a different time zone on server B, and sorting
  by timestamp only works when every server logs in UTC by default
- B) B's clock is behind A's by more than the request took: timestamps from
  separate clocks cannot order events closer together than the skew
- C) B replied from a cache before A's request arrived, so the order in the
  merged logs is right, and B's handler simply answered too early
- D) One of the log lines was written with a monotonic clock, which counts
  from boot time, so it sorts earlier than wall-clock lines would

### Answer

B

### Why

Each timestamp comes from its own machine's time-of-day clock, which NTP keeps
close to, not equal to, true time. When the skew between A and B exceeds the
time between two causally related events, sorting by timestamp inverts cause and
effect. Causal order needs something the events carry, such as a request id or
a logical clock.

### Why not

- A) The scenario says both are wall-clock timestamps from synced servers;
  a time-zone bug would shift lines by hours, not reorder close events.
- C) A reply cannot precede the request that caused it; the causality is
  given.
- D) Nothing indicates a monotonic clock, and such lines would be hours or
  days off, not slightly reordered.

## data-intensive-L2-07-unreliable-clocks-q08

```yaml
id: data-intensive-L2-07-unreliable-clocks-q08
format: mcq
difficulty: 3
tags: [truetime, clock-uncertainty, spanner]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/spanner-osdi2012.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

What does Spanner's `TT.now()` return, compared with an ordinary call such as
`clock_gettime(CLOCK_REALTIME)`?

### Options

- A) An interval `[earliest, latest]` that is guaranteed to contain the
  absolute time at which `TT.now()` was called, exposing the uncertainty
- B) A single timestamp that GPS and atomic clocks keep exactly equal to true
  time, so Spanner can treat clock error as zero in every data center
- C) A logical counter that grows by one on each call across all data centers,
  so timestamps give a total order with no reference to real time at all
- D) A timestamp from the leader's clock that every replica copies, so the
  whole database agrees on one clock, even if that clock drifts

### Answer

A

### Why

The Spanner paper: "TrueTime explicitly represents time as a TTinterval, which is
an interval with bounded time uncertainty (unlike standard time interfaces that
give clients no notion of uncertainty)," and `TT.now()` "returns a TTinterval
that is guaranteed to contain the absolute time during which TT.now() was
invoked."

### Why not

- B) GPS and atomic clocks shrink the uncertainty; they do not remove it,
  which is why the API returns an interval.
- C) A counter would be a logical clock; TrueTime is tied to real time.
- D) There is no single leader clock; each server's TrueTime reports its own
  bounded uncertainty.

## data-intensive-L2-07-unreliable-clocks-q09

```yaml
id: data-intensive-L2-07-unreliable-clocks-q09
format: mcq
difficulty: 3
tags: [commit-wait, truetime, external-consistency]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/spanner-osdi2012.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

In Spanner, after choosing commit timestamp `s` for a transaction, the
coordinator does not let clients see its data until `TT.after(s)` is true. What
does this commit wait buy?

### Options

- A) It gives every replica time to receive the data, since Paxos cannot
  replicate a write while the coordinator is still holding the locks
- B) It averages out clock drift across data centers, since waiting a fixed
  time lets the TrueTime intervals of all the servers converge
- C) It guarantees `s` has passed in absolute time before anyone sees the
  data, so a transaction starting later gets a larger timestamp
- D) It lets clients retry safely, since a transaction whose commit wait has
  not ended can still be aborted without any trace being left behind

### Answer

C

### Why

The paper: "The coordinator leader ensures that clients cannot see any data
committed by Ti until TT.after(si) is true. Commit wait ensures that si is less
than the absolute commit time of Ti." Waiting out the uncertainty turns clock
error into latency, so timestamp order matches real-time order. The expected
wait is at least twice the average error bound, and it is "typically overlapped
with Paxos communication."

### Why not

- A) Replication proceeds during the wait; the paper overlaps the two.
- B) Waiting does not change clocks; it only waits until `s` is surely
  in the past.
- D) Commit wait comes after the commit decision; it is not an abort window.

## data-intensive-L2-07-unreliable-clocks-q10

```yaml
id: data-intensive-L2-07-unreliable-clocks-q10
format: what-breaks
difficulty: 3
tags: [process-pause, leases, gc-pause]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

A worker holds a 10-second lease on a file. Before each write it checks that the
lease has at least 2 seconds left, then writes. After one check passes, the JVM
enters a 15-second stop-the-world GC pause. What breaks?

### Scenario

The lease service grants the lease to another worker once the 10 seconds run out.
The storage accepts any write.

### Options

- A) Nothing, since the check passed with 2 seconds left and the write is part
  of the same operation, which the lease covers until the write returns
- B) The worker's write fails with an error, since the storage checks the
  lease before each write and sees that this worker no longer holds it
- C) The GC pause extends the lease, since a paused process sends no requests,
  and the lease service counts lease time only while the client is active
- D) After the pause, the first worker writes as if it still held the lease,
  overwriting the second holder's work and corrupting the file

### Answer

D

### Why

Kleppmann: "if the GC pause lasts longer than the lease expiry period, and the
client doesn't realise that it has expired, it may go ahead and make some unsafe
change." A check followed by an action is only safe if nothing can pause in
between, which no general-purpose process can promise. Fencing tokens checked
by the storage are the standard fix.

### Why not

- A) The lease is measured in real time; it expires during the pause no
  matter what the worker checked earlier.
- B) The scenario says the storage accepts any write; making it check is
  exactly what fencing adds.
- C) Lease time keeps running in the lease service; client pauses do not
  stop it.

## data-intensive-L2-07-unreliable-clocks-q11

```yaml
id: data-intensive-L2-07-unreliable-clocks-q11
format: order-steps
difficulty: 2
tags: [process-pause, leases, timeline]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the events of the classic paused-lease-holder corruption.

### Steps

- A) Client 1 resumes and writes, still believing it holds the lease
- B) Client 1 acquires the lease
- C) The lease expires; client 2 acquires it and writes
- D) Client 1 pauses (for example, a long GC pause)

### Answer

B, D, C, A

### Why

The pause has to cover the lease expiry and the second grant; the damage is done
by client 1's late write, which lands after client 2's. Kleppmann's point is that
nothing in client 1 can detect this from the inside, so the storage has to
reject the stale write.

## data-intensive-L2-07-unreliable-clocks-q12

```yaml
id: data-intensive-L2-07-unreliable-clocks-q12
format: predict-output
difficulty: 3
tags: [truetime, intervals, ordering]
source: https://static.googleusercontent.com/media/research.google.com/en//archive/spanner-osdi2012.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Two events on different servers were stamped with TrueTime intervals, in seconds.
Can you tell which happened first, and if so which?

### Code

```text
event X: TT.now() = [10.000, 10.007]
event Y: TT.now() = [10.005, 10.012]
```

### Answer

No: the intervals overlap (10.005 to 10.007), so either event may have happened
first.

### Why

Each interval only promises to contain the true time of its call. Y's true time
could be 10.005 while X's is 10.007, or the reverse order could hold. Ordering is
certain only when one interval ends before the other begins, which is why Spanner
waits out the uncertainty instead of trusting a single timestamp.
