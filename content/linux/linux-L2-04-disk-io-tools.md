---
lesson: linux-L2-04-disk-io-tools
title: "Disk I/O tools: iostat, iotop"
skill: linux
track: io-storage
level: L2
status: verified
version-pin: "Linux kernel 6.x"
question-count: 20
schema: 2
updated: 2026-09-26
---

## linux-L2-04-disk-io-tools-q01

```yaml
id: linux-L2-04-disk-io-tools-q01
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: mcq
difficulty: 2
tags: [iostat, await, latency]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: The whole wait, itemized
intent: [learn, refresh]
```

### Stem

In `iostat -x` output, what does the `r_await` column measure?

### Options

- A) The time the device spent physically seeking and rotating, averaged over
  each completed read
- B) The time read requests spent queued in the block layer, not counting the
  device's own service time
- C) The average total time per read request — queue wait plus device service
  — in milliseconds
- D) The fraction of read requests that missed the page cache and had to be
  fetched from the device

### Answer

C

### Why

The iostat man page defines `r_await` as the average time for read requests
issued to the device to be served, and states it "includes the time spent by
the requests in queue and the time spent servicing them." It is the closest
thing `iostat` has to a per-request read latency.

### Why not

- A) Seek time is a mechanical-disk sub-component; iostat cannot see inside
  the device.
- B) Queue-only wait is the misread that makes people blame the scheduler
  when the device itself is slow.
- D) Cache hit rates live in memory statistics; everything iostat shows
  already reached the block layer.

### Handle

await is queue wait plus service time, per completed request.

### Deeper

What does high await with a near-empty queue (`aqu-sz` ≈ 0) suggest? Slow
service at the device itself, not congestion in front of it.

## linux-L2-04-disk-io-tools-q02

```yaml
id: linux-L2-04-disk-io-tools-q02
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: read-the-output
difficulty: 3
tags: [iostat, util, saturation]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: Busy is not full
intent: [refresh, polish]
trap: true
```

### Stem

During a write burst on a cloud VM you capture one interval with
`iostat -x -y 1 1 vdb` (virtio volume, NVMe-backed). The on-call declares the
volume nearly saturated because `%util` is 79.4 — what does the report
actually support?

### Output

```
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    3.63   19.69    0.00   76.68

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00 11126.00 148292.00 14827.00  57.13    0.08    13.33    0.00      0.00     0.00   0.00    0.00     0.00 7418.00    0.08    1.45  79.40
```

### Options

- A) I/O was in flight ~79% of the time, but 0.08 ms w_await and aqu-sz 1.45
  leave plenty of headroom
- B) Nearly saturated — only 21% of the interval is left, so more writes can
  only lengthen the queue
- C) The CPUs are the real bottleneck: 19.7 %iowait means cores stall on I/O
  for a fifth of each second
- D) The 7,418 f/s of flushes shows the write cache is full and the device is
  already throttling

### Answer

A

### Why

`%util` is the share of elapsed time the device had any I/O in progress. The
man page is explicit: saturation occurs near 100% only "for devices serving
requests serially" — for devices serving requests in parallel, such as RAID
arrays and modern SSDs, "this number does not reflect their performance
limits." Here 11,126 writes/s complete in 0.08 ms each with under two
requests in flight on average: busy, not full.

### Why not

- B) The serial-device rule misapplied — true for one-request-at-a-time
  spinning disks, false for parallel devices.
- C) iowait is idle time with I/O outstanding, not cores stalling; the device
  section, not the CPU line, says how the disk is doing.
- D) Flushes are completing in 0.08 ms (`f_await`); a fast flush stream is
  routine fsync traffic, not throttling evidence.

### Handle

%util times busyness, not capacity; parallel devices saturate far beyond it.

### Deeper

What would saturation look like here? w_await and aqu-sz climbing interval
over interval while wkB/s stops growing.

### Verified-output

The Output above is pasted verbatim from a live run under a sustained
`dd bs=16k oflag=direct,dsync` writer on the ext4 data volume.
Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

During a write burst on a cloud VM you capture one interval with
`iostat -x -y 1 1 vdb` (virtio volume, NVMe-backed). The on-call declares the
volume nearly saturated because `%util` is 79.4 — what does the report
actually support?

#### Code

```
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    3.63   19.69    0.00   76.68

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00 11126.00 148292.00 14827.00  57.13    0.08    13.33    0.00      0.00     0.00   0.00    0.00     0.00 7418.00    0.08    1.45  79.40
```

#### Options

- A) I/O was in flight ~79% of the time, but 0.08 ms w_await and aqu-sz 1.45
  leave plenty of headroom
- B) Nearly saturated — only 21% of the interval is left, so more writes can
  only lengthen the queue
- C) The CPUs are the real bottleneck: 19.7 %iowait means cores stall on I/O
  for a fifth of each second
- D) The 7,418 f/s of flushes shows the write cache is full and the device is
  already throttling

#### Answer

A

#### Why not

- B) The serial-device rule misapplied — true for one-request-at-a-time
  spinning disks, false for parallel devices.
- C) iowait is idle time with I/O outstanding, not cores stalling; the device
  section, not the CPU line, says how the disk is doing.
- D) Flushes are completing in 0.08 ms (`f_await`); a fast flush stream is
  routine fsync traffic, not throttling evidence.

## linux-L2-04-disk-io-tools-q03

```yaml
id: linux-L2-04-disk-io-tools-q03
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: mcq
difficulty: 2
tags: [iowait, cpu-metrics]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: Idle with an excuse
intent: [learn, refresh]
```

### Stem

What does the CPU statistic `%iowait` measure?

### Options

- A) The percentage of time the disk itself was busy servicing at least one
  outstanding request
- B) The percentage of time CPUs sat idle while at least one disk I/O request
  was outstanding
- C) The percentage of time processes spent blocked in uninterruptible
  D-state sleep on disk I/O
- D) The share of CPU time the kernel spent moving data between the page
  cache and the disk

### Answer

B

### Why

Per the iostat man page, `%iowait` is the "percentage of time that the CPU
or CPUs were idle during which the system had an outstanding disk I/O
request." It is a flavor of idle time — the CPU had nothing runnable and
something was waiting on a disk.

### Why not

- A) Disk busyness is `%util` in the device section, not a CPU statistic.
- C) D-state process counts are related evidence (`vmstat`'s `b` column) but
  a different metric.
- D) CPU time spent in kernel I/O paths is accounted as `%system`.

### Handle

iowait is idle time with I/O outstanding — a CPU metric.

## linux-L2-04-disk-io-tools-q04

```yaml
id: linux-L2-04-disk-io-tools-q04
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: what-breaks
difficulty: 3
tags: [iowait, misreading-metrics]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: The vanishing iowait
intent: [refresh, polish]
trap: true
```

### Stem

A database host shows a steady 30% `%iowait`. A CPU-heavy batch job is then
deployed on the same host. `%iowait` drops to 3%, while every disk metric
(r/s, w/s, r_await) is unchanged. What does the drop mean?

### Scenario

Same disk traffic, same latencies — only CPU utilization went up, and
`%iowait` collapsed.

### Options

- A) The batch job's sequential writes are being merged in the block layer,
  lowering the real device load
- B) The page cache warmed up and now absorbs most of the database's reads,
  so the waits genuinely ended
- C) The iowait moved into %user because the batch job's threads spin on the
  CPU instead of sleeping
- D) Nothing about I/O changed — busy CPUs erased the idle window that iowait
  was being counted in

### Answer

D

### Why

`%iowait` only accumulates while CPUs are otherwise idle. Give those CPUs
runnable work and the same outstanding I/O is hidden inside `%user`/`%sys`
time. That is why iowait can only be trusted as a hint, never as "I/O got
better/worse" — the disk columns are the ground truth.

### Why not

- A) Merging would move `rrqm/s`/`wrqm/s` and drop r/s+w/s; the stem says
  disk metrics are unchanged.
- B) A cache-hit shift would reduce r/s; it did not move.
- C) Processes waiting on disk sleep in D state; they do not convert waits
  into user-mode spinning.

### Handle

Busy CPUs erase the idle window iowait is counted in.

### Deeper

How do you see I/O stalls regardless of CPU load? Pressure stall
information: `some`/`full` percentages in `/proc/pressure/io`.

## linux-L2-04-disk-io-tools-q05

```yaml
id: linux-L2-04-disk-io-tools-q05
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: debug-snippet
difficulty: 3
tags: [dd, page-cache, benchmarking]
source: https://man7.org/linux/man-pages/man1/dd.1.html
last-verified: 2026-09-25
status: verified
title: Benchmarking your RAM by accident
intent: [learn, refresh]
trap: true
variant-of: linux-L2-04-disk-io-tools-q11
```

### Stem

An engineer "benchmarks" a SATA SSD rated at ~550 MB/s sequential write and
gets this. What is wrong with the test?

### Code

```sh
$ dd if=/dev/zero of=/mnt/data/test.img bs=1M count=1024
1024+0 records in
1024+0 records out
1073741824 bytes (1.1 GB, 1.0 GiB) copied, 0.486 s, 2.2 GB/s
```

### Options

- A) `bs=1M` is far larger than the device's native block size, which
  inflates the apparent transfer rate
- B) The writes landed in the page cache, not the SSD — add `oflag=direct`
  or `conv=fdatasync`
- C) `/dev/zero` writes compress so well that the SSD controller absorbs
  them faster than line rate
- D) The run is too short to be statistically meaningful; raise `count`
  until it takes at least a minute

### Answer

B

### Why

Plain `dd` writes are buffered: `dd` exits once the data is in the page
cache, so the 2.2 GB/s is memory bandwidth. `oflag=direct` bypasses the
cache per write; `conv=fdatasync` forces a sync before dd reports the time
so the flush is included. Either brings the number back to device reality.

### Why not

- A) Larger block sizes reduce syscall overhead; they cannot push a SATA
  link past its line rate.
- C) A real phenomenon on some old controllers, but it cannot explain
  exceeding the interface's ~600 MB/s ceiling.
- D) A longer run would eventually saturate the cache and slow down — but
  the flaw is what is measured, not for how long.

### Handle

dd exits when the page cache accepts, not when disk finishes.

### Deeper

Why do `oflag=direct` and `conv=fdatasync` differ? direct bypasses the cache
on every write; fdatasync writes buffered, then charges one final flush to
the clock.

### Verified-output

The same buffered command reproduces the impossibly-fast number in a live
VM run (writes absorbed by the cache):

```
$ dd if=/dev/zero of=/tmp/test.img bs=1M count=1024
1024+0 records in
1024+0 records out
1073741824 bytes (1.1 GB, 1.0 GiB) copied, 0.552388 s, 1.9 GB/s
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

## linux-L2-04-disk-io-tools-q06

```yaml
id: linux-L2-04-disk-io-tools-q06
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: command-recall
difficulty: 2
tags: [iotop, per-process-io, cli]
source: https://man7.org/linux/man-pages/man8/iotop.8.html
last-verified: 2026-09-25
status: verified
title: Only the guilty
intent: [learn, refresh]
```

### Stem

Which command gives a live, top-like view of disk I/O restricted to only
the processes and threads actually doing I/O?

### Answer

`iotop -o` (accepted: `iotop --only`; needs root)

### Why

`iotop` displays per-process/thread read and write bandwidth from kernel
taskstats accounting; `-o`/`--only` filters out the idle rows so the actual
I/O producers are visible immediately. The same toggle is the `o` key
inside the UI.

### Handle

iotop -o hides every task not doing I/O.

## linux-L2-04-disk-io-tools-q07

```yaml
id: linux-L2-04-disk-io-tools-q07
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: case-file
difficulty: 3
tags: [pidstat, iostat, iowait, triage]
source: https://man7.org/linux/man-pages/man1/pidstat.1.html
last-verified: 2026-09-25
status: verified
title: Finding the writer
intent: [refresh, polish]
```

### Stem

Work the incident from device to process: three reads of the evidence.

### Scenario

On-call page: p99 API latency tripled on db-01, and the CPU line shows
`%iowait` around 20. You have shell access and the sysstat suite. The
captures below are from the live host.

### Step 1

#### Format

read-the-output

#### Stem

The second (interval) report of `iostat -x 1 2 vda vdb` is below. Which
device carries the load?

#### Output

```
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    4.17   20.05    0.00   75.78

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vda              0.00      0.00     0.00   0.00    0.00     0.00    0.00      0.00     0.00   0.00    0.00     0.00    0.00      0.00     0.00   0.00    0.00     0.00    0.00    0.00    0.00   0.00
vdb              0.00      0.00     0.00   0.00    0.00     0.00 11791.00 157204.00 15720.00  57.14    0.07    13.33    0.00      0.00     0.00   0.00    0.00     0.00 7861.00    0.07    1.36  74.80
```

#### Options

- A) vda, the root disk — its read traffic dominates the report
- B) vdb, the data volume — 11,791 writes/s and ~154 MiB/s in this interval
- C) Neither — 20 %iowait means the bottleneck is CPU scheduling, not disk
- D) Cannot tell from iostat; per-device attribution needs blktrace

#### Why not

- A) vda shows literal zeroes this interval; picking it means reading the
  since-boot report by habit.
- C) Inverts the metric — iowait is idle-while-waiting-on-I/O, which points
  at the disk, not the scheduler.
- D) Per-device is exactly the granularity iostat provides; blktrace is for
  per-request forensics.

### Step 2

#### Format

command-recall

#### Stem

iostat named the device but not the culprit. Which sysstat command reports
per-process disk read/write rates every second, in a form you can redirect
to a log file?

### Step 3

#### Format

mcq

#### Stem

Your command returns the capture below. What do you report to the service
owner?

```
14:01:54      UID       PID   kB_rd/s   kB_wr/s kB_ccwr/s iodelay  Command
14:01:55        0      1437      0.00  57756.86      0.00       0  dd

14:01:55      UID       PID   kB_rd/s   kB_wr/s kB_ccwr/s iodelay  Command
14:01:56        0       972      0.00      4.00      0.00       0  jbd2/vdb1-8
14:01:56        0      1437      0.00  56976.00      0.00       0  dd

Average:      UID       PID   kB_rd/s   kB_wr/s kB_ccwr/s iodelay  Command
Average:        0       972      0.00      1.98      0.00       0  jbd2/vdb1-8
Average:        0      1437      0.00  57370.30      0.00       0  dd
```

#### Options

- A) PID 1437, a dd process, is writing ~56 MiB/s — that is the I/O source
- B) No writer can be identified because kB_ccwr/s is zero for every task
- C) dd is mostly reading — kB_rd/s spikes while kB_wr/s stays modest
- D) iodelay 0 shows the writes never leave the page cache, so the disk is
  idle

#### Why not

- B) kB_ccwr/s counts writes cancelled from dirty pages before flushing;
  zero is normal, not a failure to attribute.
- C) Reads the wrong column: kB_rd/s sits at 0.00 while kB_wr/s runs in
  the tens of thousands.
- D) Delay accounting is disabled by default (`kernel.task_delayacct=0`),
  so iodelay reads 0 whether or not the task waited.

### Answer

1: B
2: `pidstat -d 1` (accepted: any interval/count, e.g. `pidstat -d 1 5`)
3: A

### Why

The triage ladder is device first, process second: `iostat -x` says which
device is loaded (vdb: 11,791 w/s, sub-millisecond w_await), then
`pidstat -d` attributes the traffic to a PID using per-task I/O accounting.
The pidstat capture pins ~56 MiB/s of writes on one dd process — the answer
the service owner can act on. (The device moves more than dd's own
figure because each O_DSYNC write also forces an ext4 journal commit.)

### Handle

iostat names the device; pidstat -d names the process.

### Deeper

Why not iotop for step 2? `iotop -o` answers it interactively, but needs
root and does not redirect cleanly to a log.

### Verified-output

Both captures above are pasted verbatim from live runs under a sustained
`dd bs=16k oflag=direct,dsync` writer on the ext4 data volume (the pidstat
PID is that dd).
Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

command-recall

#### Stem

`iostat -x` shows the data volume vdb taking 11,791 writes/s on a slow
database host, but not who is writing. Which sysstat command reports
per-process disk read/write rates every second, in a form you can redirect
to a log file?

#### Answer

`pidstat -d 1` (accepted: any interval/count, e.g. `pidstat -d 1 5`)

## linux-L2-04-disk-io-tools-q08

```yaml
id: linux-L2-04-disk-io-tools-q08
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: read-the-output
difficulty: 2
tags: [iostat, since-boot-stats]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: First report, old news
intent: [learn, refresh]
trap: true
```

### Stem

A migration writer is hammering this volume as you run `iostat -x 1 2 vdb`,
yet the first report shows a near-idle 78.2 w/s. What is the first report
actually showing?

### Output

```
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.28    0.00    0.27    0.25    0.00   99.20

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              3.24     73.27     0.01   0.27    0.04    22.61   78.22   3086.23   107.75  57.94    0.10    39.45    0.05  93077.70     0.00   0.00    0.00 1906316.00   51.57    0.11    0.01   0.74


avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    4.15   20.21    0.00   75.65

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00 10827.00 144344.00 14432.00  57.14    0.08    13.33    0.00      0.00     0.00   0.00    0.00     0.00 7219.00    0.08    1.38  76.40
```

### Options

- A) Averages over everything since the system booted — one minute of burst
  drowns in that history
- B) The first full 1-second interval, which landed between two of the
  writer's commit bursts
- C) Only requests already in the device queue when iostat started; later
  arrivals count in report two
- D) Startup noise — without -y, iostat prints an uninitialized first sample
  you are meant to discard

### Answer

A

### Why

The man page: the first report generated by iostat provides statistics
covering the time since the system was booted; each subsequent report covers
the interval since the previous one. The burst is real — report two shows
10,827 w/s at 76% util — but the since-boot average dilutes it to
near-invisibility. Taking report one as "now" is the classic misread.

### Why not

- B) Interval accounting only begins with the second report; the first is
  never a 1-second window.
- C) iostat reads cumulative counters from /proc/diskstats; there is no
  queue-snapshot semantic.
- D) The first report is well-defined since-boot data, which is exactly why
  `-y` exists to omit it — not garbage.

### Handle

iostat's first report averages everything since boot.

### Deeper

How do you skip it in scripts? `iostat -y 1 ...` suppresses the since-boot
report entirely.

### Verified-output

The Output above is pasted verbatim from a live run with the write loop
running throughout both reports.
Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

A migration writer is hammering this volume as you run `iostat -x 1 2 vdb`,
yet the first report shows a near-idle 78.2 w/s. What is the first report
actually showing?

#### Code

```
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.28    0.00    0.27    0.25    0.00   99.20

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              3.24     73.27     0.01   0.27    0.04    22.61   78.22   3086.23   107.75  57.94    0.10    39.45    0.05  93077.70     0.00   0.00    0.00 1906316.00   51.57    0.11    0.01   0.74


avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    4.15   20.21    0.00   75.65

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00 10827.00 144344.00 14432.00  57.14    0.08    13.33    0.00      0.00     0.00   0.00    0.00     0.00 7219.00    0.08    1.38  76.40
```

#### Options

- A) Averages over everything since the system booted — one minute of burst
  drowns in that history
- B) The first full 1-second interval, which landed between two of the
  writer's commit bursts
- C) Only requests already in the device queue when iostat started; later
  arrivals count in report two
- D) Startup noise — without -y, iostat prints an uninitialized first sample
  you are meant to discard

#### Answer

A

#### Why not

- B) Interval accounting only begins with the second report; the first is
  never a 1-second window.
- C) iostat reads cumulative counters from /proc/diskstats; there is no
  queue-snapshot semantic.
- D) The first report is well-defined since-boot data, which is exactly why
  `-y` exists to omit it — not garbage.

## linux-L2-04-disk-io-tools-q09

```yaml
id: linux-L2-04-disk-io-tools-q09
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: mcq
difficulty: 2
tags: [iostat, request-merging]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: Counting after the merge
intent: [refresh]
```

### Stem

In `iostat -x`, what exactly does the `r/s` column count?

### Options

- A) The number of 512-byte sectors read from the device each second, before
  any unit conversion
- B) Read requests issued by applications each second, counted before the
  block layer merges them
- C) The volume of data read from the device each second, expressed in
  binary kilobytes
- D) Read requests completed by the device each second, counted after
  adjacent requests merge

### Answer

D

### Why

The man page defines `r/s` as the number of read requests, after merges,
completed per second for the device. Adjacent application reads that the
block layer merged count once — the separate `rrqm/s`/`%rrqm` columns show
how much merging happened.

### Why not

- A) Sector counts are not an extended-stats column; volume is reported in
  kB (`rkB/s`).
- B) Pre-merge request counts are exactly what `rrqm/s` exists to separate
  out.
- C) That is `rkB/s` — throughput, not request rate.

### Handle

r/s counts completed requests, after the block layer merges.

## linux-L2-04-disk-io-tools-q10

```yaml
id: linux-L2-04-disk-io-tools-q10
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: mcq
difficulty: 3
tags: [iostat, queue-depth, aqu-sz]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: Queue math, time-weighted
intent: [refresh, polish]
```

### Stem

What does the `aqu-sz` column in `iostat -x` report?

### Options

- A) The largest number of requests seen waiting in the queue at any instant
  during the interval
- B) The configured maximum queue depth, read from the device's nr_requests
  sysfs tunable
- C) The average number of requests queued or in flight at the device across
  the interval
- D) The average size of the queued requests in kilobytes, weighted by their
  time in queue

### Answer

C

### Why

`aqu-sz` is the average queue length of the requests issued to the device —
a load-style measure (it can exceed 1 on parallel devices and is the better
saturation signal than `%util` there). Sustained growth means requests are
arriving faster than the device retires them.

### Why not

- A) It is a time-weighted average, not a peak.
- B) `nr_requests` is a sysfs tunable — a ceiling, not a measurement.
- D) Request sizes have their own columns, `rareq-sz`/`wareq-sz`.

### Handle

aqu-sz averages requests in flight; sustained growth means falling behind.

### Deeper

Why does aqu-sz ≈ rate × await feel familiar? It is Little's law applied to
the device queue.

## linux-L2-04-disk-io-tools-q11

```yaml
id: linux-L2-04-disk-io-tools-q11
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: min-edit
difficulty: 3
tags: [dd, benchmarking, fdatasync]
source: https://man7.org/linux/man-pages/man1/dd.1.html
last-verified: 2026-09-25
status: verified
title: Make the flush count
intent: [refresh, polish]
```

### Stem

This "SSD write benchmark" reports a rate the bus cannot carry. Make the
smallest edit so the reported time includes getting the data to the device.

### Code

```sh
dd if=/dev/zero of=/tmp/test.img bs=1M count=1024
```

### Answer

Append `conv=fdatasync` (one token). Also accepted: `oflag=direct`, which
opens the file O_DIRECT and bypasses the page cache on every write.

### Expected

```
1024+0 records in
1024+0 records out
1073741824 bytes (1.1 GB, 1.0 GiB) copied, 1.46789 s, 731 MB/s
```

### Why

`conv=fdatasync` makes dd call fdatasync(2) once before printing its timing,
so the flush out of the page cache is charged to the clock. In the verified
runs the unfixed command reports 1.9 GB/s of pure cache acceptance, the
fixed one 731 MB/s. Note the virtualization caveat: on this VM even
`oflag=direct` completed at 2.6 GB/s — the host's own caching absorbs
O_DIRECT guest writes — so on virtual disks fdatasync is the number to
trust; on bare metal both edits converge to device speed.

### Handle

Include the flush in the timing or you measure RAM.

### Verified-output

```
$ dd if=/dev/zero of=/tmp/test.img bs=1M count=1024
1073741824 bytes (1.1 GB, 1.0 GiB) copied, 0.552388 s, 1.9 GB/s
$ dd if=/dev/zero of=/tmp/test.img bs=1M count=1024 conv=fdatasync
1073741824 bytes (1.1 GB, 1.0 GiB) copied, 1.46789 s, 731 MB/s
$ dd if=/dev/zero of=/tmp/test.img bs=1M count=1024 oflag=direct
1073741824 bytes (1.1 GB, 1.0 GiB) copied, 0.413953 s, 2.6 GB/s
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

fill-blank

#### Stem

This "SSD write benchmark" reports a rate the bus cannot carry. Fill the
blank so the reported time includes getting the data to the device.

#### Code

```sh
dd if=/dev/zero of=/tmp/test.img bs=1M count=1024 ____
```

#### Answer

`conv=fdatasync` (accepted: `conv=fsync`, `oflag=direct`)

## linux-L2-04-disk-io-tools-q12

```yaml
id: linux-L2-04-disk-io-tools-q12
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: review-diff
difficulty: 2
tags: [page-cache, benchmarking, ci]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-25
status: verified
title: Best of two, worst of one
intent: [polish]
```

### Stem

A teammate adds a disk benchmark to CI and asks for review. Which line do
you block, and which comment names the real problem?

### Diff

```diff
--- a/ci/disk-bench.sh
+++ b/ci/disk-bench.sh
@@ -1,2 +1,5 @@
 #!/bin/sh
-echo "skipping disk benchmark"
+# sequential read throughput, best of two runs
+dd if=/mnt/data/big.iso of=/dev/null bs=1M
+dd if=/mnt/data/big.iso of=/dev/null bs=1M
+echo "disk read benchmark done"
```

### Comments

- A) These reads will evict the app's working set from the page cache; move
  the benchmark off shared CI hosts
- B) The second run is served from the page cache at RAM speed, so "best of
  two" measures memory, not disk
- C) bs=1M is too small for sequential streaming; use bs=16M so the drive
  can reach its full rate
- D) Without iflag=fullblock, short reads will silently corrupt the measured
  byte count on line 7

### Answer

line 8, B

### Why

Run one pulls big.iso into the page cache; run two then reads from RAM at
tens of GB/s, and "best of two" guarantees the bogus number wins. Either
bypass the cache (`iflag=direct`) or evict it between runs —
`echo 3 > /proc/sys/vm/drop_caches`, which the kernel sysctl docs describe
as freeing the page cache plus reclaimable slab objects.

### Why not

- A) Cache eviction is a real cost of running benchmarks on shared hosts,
  but it is a side effect — not what falsifies this measurement.
- C) 1 MiB requests already stream sequentially at full rate; block-size
  inflation is a write-benchmark superstition.
- D) `iflag=fullblock` matters for pipes and tapes where reads can come up
  short; regular-file reads of a fixed-size file do not need it.

### Handle

A cache-warm rerun benchmarks memory, not the disk.

### Launch

#### Format

debug-snippet

#### Stem

A teammate adds a disk benchmark to CI and asks for review. Which comment
names the problem that should block it?

#### Code

```diff
--- a/ci/disk-bench.sh
+++ b/ci/disk-bench.sh
@@ -1,2 +1,5 @@
 #!/bin/sh
-echo "skipping disk benchmark"
+# sequential read throughput, best of two runs
+dd if=/mnt/data/big.iso of=/dev/null bs=1M
+dd if=/mnt/data/big.iso of=/dev/null bs=1M
+echo "disk read benchmark done"
```

#### Options

- A) These reads will evict the app's working set from the page cache; move
  the benchmark off shared CI hosts
- B) The second run is served from the page cache at RAM speed, so "best of
  two" measures memory, not disk
- C) bs=1M is too small for sequential streaming; use bs=16M so the drive
  can reach its full rate
- D) Without iflag=fullblock, short reads will silently corrupt the measured
  byte count of each run

#### Answer

B

#### Why not

- A) Cache eviction is a real cost of running benchmarks on shared hosts,
  but it is a side effect — not what falsifies this measurement.
- C) 1 MiB requests already stream sequentially at full rate; block-size
  inflation is a write-benchmark superstition.
- D) `iflag=fullblock` matters for pipes and tapes where reads can come up
  short; regular-file reads of a fixed-size file do not need it.

## linux-L2-04-disk-io-tools-q13

```yaml
id: linux-L2-04-disk-io-tools-q13
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: tap-line
difficulty: 3
tags: [drop-caches, sudo, benchmarking]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-25
status: verified
title: sudo stops at the redirect
intent: [polish]
```

### Stem

Run as a regular user with sudo rights, this "cold-cache" read benchmark
still reports a cache-hot 12 GB/s. Which line failed to do its job?

### Code

```sh
#!/bin/bash
# cold-cache sequential read benchmark
sync
sudo echo 3 > /proc/sys/vm/drop_caches
dd if=/data/big.img of=/dev/null bs=1M
```

### Bug

Privilege boundary at the redirection — the cache was never dropped.

### Answer

4

### Why

`sudo` elevates `echo`, but the redirection `> /proc/sys/vm/drop_caches` is
performed by the invoking user's unprivileged shell, which gets permission
denied on the root-owned, write-only sysctl file. The caches survive, and
the read on line 5 is served from RAM. The working forms are
`echo 3 | sudo tee /proc/sys/vm/drop_caches` or a root shell.

### Why not

- Line 3: `sync` is correct and necessary — drop_caches does not evict
  dirty pages, so they must be flushed first.
- Line 5: the read command is a fine sequential benchmark once the cache is
  actually cold.

### Handle

sudo elevates the command; your shell still owns the redirection.

### Deeper

Why is `sync` first? The kernel doc: dirty pages are not droppable, so an
unsynced cache partially survives drop_caches.

### Launch

#### Format

debug-snippet

#### Stem

Run as a regular user with sudo rights, this "cold-cache" read benchmark
still reports a cache-hot 12 GB/s. What is the bug?

#### Code

```sh
#!/bin/bash
# cold-cache sequential read benchmark
sync
sudo echo 3 > /proc/sys/vm/drop_caches
dd if=/data/big.img of=/dev/null bs=1M
```

#### Options

- A) Line 3: `sync` pulls the file's dirty pages back into the cache just
  before the read
- B) Line 5: a `dd` without `iflag=direct` always reads through the cache,
  so it cannot run cold
- C) Line 4: the redirect runs in the user's own shell, not under sudo,
  so the write is denied
- D) Line 4: `echo 3` drops only dentries and inodes; freeing the page
  cache takes `echo 1`

#### Answer

C

#### Why not

- A) `sync` writes dirty data out to disk and reads nothing in; drop_caches
  needs it first because dirty pages cannot be dropped.
- B) A buffered read of a file evicted from the cache must fetch it from
  disk; line 5 is a fine cold benchmark once the drop works.
- D) Per the vm sysctl docs, 3 frees the page cache and reclaimable slab
  both; 2 is the dentries-and-inodes value.

## linux-L2-04-disk-io-tools-q14

```yaml
id: linux-L2-04-disk-io-tools-q14
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: parsons
difficulty: 2
tags: [drop-caches, benchmarking, page-cache]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-25
status: verified
title: Cold cache, honest read
intent: [learn, refresh]
```

### Stem

Arrange the lines into a sequential read benchmark whose timed read really
comes from the disk.

### Lines

```sh
dd if=/dev/zero of=/data/big.img bs=1M count=1024 oflag=direct
sync
echo 3 | sudo tee /proc/sys/vm/drop_caches
dd if=/data/big.img of=/dev/null bs=1M
```

### Decoys

- `dd if=/dev/zero of=/data/big.img bs=1M count=1024` — creating the file
  buffered leaves it cache-hot for the timed read
- `free -h` — checking free memory neither evicts the page cache nor proves
  it cold
- `sysctl vm.swappiness=0` — swappiness steers anonymous-page reclaim, not
  whether a file's pages sit in the cache

### Answer

in order

### Why

Create the file with O_DIRECT so its pages never enter the cache, `sync` so
no dirty pages are pinned, drop the caches so nothing of the file remains
resident, then time the read. Any reordering leaves warm pages in front of
the timed dd.

### Handle

sync, then drop caches, then read — order is the benchmark.

### Launch

#### Format

order-steps

#### Stem

Order the commands into a sequential read benchmark whose timed read really
comes from the disk.

#### Steps

- A) `sync`
- B) `dd if=/data/big.img of=/dev/null bs=1M`
- C) `dd if=/dev/zero of=/data/big.img bs=1M count=1024 oflag=direct`
- D) `echo 3 | sudo tee /proc/sys/vm/drop_caches`

#### Answer

C, A, D, B

## linux-L2-04-disk-io-tools-q15

```yaml
id: linux-L2-04-disk-io-tools-q15
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: make-it-break
difficulty: 3
tags: [page-cache, benchmarking]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-25
status: verified
title: Inflate the benchmark
intent: [polish]
```

### Stem

Without editing the function, make it lie: get `read_bench` to report a
rate at least 10x the disk's real sequential read speed.

### Code

```sh
read_bench() {
  dd if=/data/big.img of=/dev/null bs=1M
}
```

### Goal

`read_bench` prints a transfer rate ≥ 10x the device's rated sequential
read throughput.

### Answer

Any preceding command that leaves `/data/big.img` resident in the page
cache. Examples: run `read_bench` twice and keep the second number;
`cat /data/big.img > /dev/null` first; `md5sum /data/big.img` first; write
the file buffered immediately before benchmarking. Each one serves the
timed read from RAM at memory bandwidth.

### Why

Buffered reads both populate and hit the page cache: the first pass through
the file caches it, and every later pass is memory traffic. This is the
attack behind most too-good-to-be-true disk numbers — the benchmark is
correct, the cache state is not.

### Handle

Anything resident in the page cache reads back at RAM speed.

### Launch

#### Format

mcq

#### Stem

A `read_bench` helper runs `dd if=/data/big.img of=/dev/null bs=1M`, and
`/data` lives on `/dev/vdb`. Which command, run just before it, makes it
report at least 10x the disk's real sequential read speed?

#### Options

- A) `sudo sysctl vm.drop_caches=3`
- B) `cat /data/big.img > /dev/null`
- C) `sudo sysctl vm.swappiness=0`
- D) `sudo blockdev --setra 16384 /dev/vdb`

#### Answer

B

#### Why not

- A) Dropping caches evicts the file, so the next read comes from disk:
  the honest cold number, not an inflated one.
- C) Swappiness biases which pages reclaim takes; it puts none of the
  file into the cache.
- D) Read-ahead helps a sequential pass, but every byte still comes from
  the device; it cannot explain a 10x jump.

## linux-L2-04-disk-io-tools-q16

```yaml
id: linux-L2-04-disk-io-tools-q16
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: predict-run
difficulty: 2
tags: [dd, block-size, cli]
source: https://man7.org/linux/man-pages/man1/dd.1.html
last-verified: 2026-09-25
status: verified
title: Blocks times count
intent: [learn]
```

### Stem

Exactly how many bytes does this pipeline report? Type the number.

### Code

```sh
dd if=/dev/zero bs=64k count=16 2>/dev/null | wc -c
```

### Answer

`1048576`

### Why

dd copies `count` blocks of `bs` bytes: the `k` suffix is binary, so
64 × 1024 × 16 = 1,048,576 bytes — exactly 1 MiB through the pipe, which
`wc -c` counts.

### Handle

Bytes moved equal bs times count; k means 1024.

### Verified-output

```
1048576
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

Exactly how many bytes does this pipeline report?

#### Code

```sh
dd if=/dev/zero bs=64k count=16 2>/dev/null | wc -c
```

#### Options

- A) `1048576`
- B) `1024000`
- C) `65536`
- D) `1048577`

#### Answer

A

#### Why not

- B) That is 64 × 1000 × 16; dd reads `k` as 1024, and the decimal
  suffix is `kB` (`bs=64kB` gives 1024000).
- C) 65,536 bytes is the default pipe capacity, a buffer limit; dd
  blocks and resumes as `wc` reads, so all 16 blocks flow through.
- D) `wc -c` counts bytes exactly; /dev/zero yields only NUL bytes and
  dd adds no trailing newline.

## linux-L2-04-disk-io-tools-q17

```yaml
id: linux-L2-04-disk-io-tools-q17
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: min-edit
difficulty: 2
tags: [iostat, cli, monitoring]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: One flag short of extended
intent: [refresh]
```

### Stem

This cron capture was meant to feed a latency dashboard, but the log has no
await, request-size or %util columns. Fix it with a one-token change.

### Code

```sh
iostat -d 1 2 vdb
```

### Answer

Change `-d` to `-dx` (equivalently: add `-x`). The extended statistics flag
adds the await, rareq-sz/wareq-sz, aqu-sz and %util columns.

### Expected

```
Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              3.12     70.44     0.01   0.27    0.04    22.61  434.65   7758.56   582.70  57.28    0.07    17.85    0.05  89486.95     0.00   0.00    0.00 1906316.00  289.23    0.08    0.05   2.96


Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00 11146.53 148605.94 14859.41  57.14    0.07    13.33    0.00      0.00     0.00   0.00    0.00     0.00 7431.68    0.07    1.28  71.88
```

### Why

Plain `iostat -d` prints only tps and volume columns (kB_read/s, kB_wrtn/s,
...) — no latency at all. `-x` switches on the extended device report where
r_await/w_await, the request-size columns and %util live; a latency
dashboard without it has nothing to plot.

### Handle

The extended device columns live behind -x.

### Verified-output

```
$ iostat -d 1 2 vdb
Device             tps    kB_read/s    kB_wrtn/s    kB_dscd/s    kB_read    kB_wrtn    kB_dscd
vdb             389.70        70.74      7125.72     89874.32      16506    1662572   20969476

Device             tps    kB_read/s    kB_wrtn/s    kB_dscd/s    kB_read    kB_wrtn    kB_dscd
vdb           11545.54         0.00    153873.27         0.00          0     155412          0
```

After the fix, `iostat -dx 1 2 vdb` produced the Expected output above in
the same session.
Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

fill-blank

#### Stem

This cron capture was meant to feed a latency dashboard, but the log has no
await, request-size or %util columns. Fill the blank to fix it.

#### Code

```sh
iostat ____ 1 2 vdb
```

#### Answer

`-dx` (accepted: `-xd`, `-d -x`, `-x` — the last also prints the CPU report)

## linux-L2-04-disk-io-tools-q18

```yaml
id: linux-L2-04-disk-io-tools-q18
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: predict-run
difficulty: 2
tags: [dd, block-size, cli]
source: https://man7.org/linux/man-pages/man1/dd.1.html
last-verified: 2026-09-25
status: verified
title: Bytes by default
intent: [learn]
variant-of: linux-L2-04-disk-io-tools-q16
```

### Stem

Exactly how many bytes does this pipeline report? Type the number.

### Code

```sh
dd if=/dev/zero bs=512 count=6 2>/dev/null | wc -c
```

### Answer

`3072`

### Why

With no suffix, `bs` is plain bytes: 512 × 6 = 3,072 bytes through the
pipe. (512 is also dd's historical default block size — the unit tape and
disk sectors made standard.)

### Handle

A bare bs counts plain bytes.

### Verified-output

```
3072
```

Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

predict-output

#### Stem

How many bytes does `wc -c` report for this pipeline?

#### Code

```sh
dd if=/dev/zero bs=512 count=6 2>/dev/null | wc -c
```

#### Options

- A) `3073` bytes
- B) `1572864` bytes
- C) `3145728` bytes
- D) `3072` bytes

#### Answer

D

#### Why not

- A) `wc -c` counts bytes exactly; /dev/zero yields only NUL bytes and
  dd adds no trailing newline.
- B) Reads the bare 512 as 512-byte blocks, the `b` suffix
  (512 × 512 × 6); without a suffix, dd counts plain bytes.
- C) Reads the bare 512 as KiB, the `K` suffix (512 × 1024 × 6); without
  a suffix, dd counts plain bytes.

## linux-L2-04-disk-io-tools-q19

```yaml
id: linux-L2-04-disk-io-tools-q19
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: read-the-output
difficulty: 3
tags: [iostat, util, throughput]
source: https://man7.org/linux/man-pages/man1/iostat.1.html
last-verified: 2026-09-25
status: verified
title: Streaming at ninety-four percent
intent: [polish]
variant-of: linux-L2-04-disk-io-tools-q02
```

### Stem

The nightly backup streams to this volume in 1 MiB direct writes, and a
dashboard alert fires on `%util > 90`. One interval from
`iostat -x -y 1 1 vdb` is below — what do you tell the alert's author?

### Output

```
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    1.50   23.81    0.00   74.69

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00  818.00 835592.00     0.00   0.00    1.17  1021.51    0.00      0.00     0.00   0.00    0.00     0.00    0.00    0.00    0.96  93.80
```

### Options

- A) The alert is right: at 94% utilization only 6% of the device's write
  bandwidth remains unused
- B) The volume is thrashing on small random writes; batching them into
  larger requests is the fix
- C) 818 w/s is the ceiling — request rate, not bandwidth, is what pins this
  device near 100% util
- D) Streaming ~816 MiB/s in 1 MiB requests at ~1 ms await, under one
  queued — busy, not stuck

### Answer

D

### Why

`wareq-sz` 1021.51 says virtually every write is already a full 1 MiB
request, and 818 of them complete per second — ~816 MiB/s — with w_await at
1.17 ms and aqu-sz under 1. The device is simply occupied most of the
interval; alerting on `%util` alone flags healthy streaming as an incident.
Await and queue growth are the alert-worthy signals.

### Why not

- A) Maps %util to a bandwidth fraction — the man page reserves that reading
  for serial devices; parallel devices exceed it.
- B) Inverts the workload: wareq-sz ~1022 with zero merges is large
  sequential I/O, the opposite of small-write thrash.
- C) Nothing shows a request-rate ceiling — under one request is queued on
  average and each completes in about a millisecond.

### Handle

High %util with flat, low await is streaming, not saturation.

### Verified-output

The Output above is pasted verbatim from a live run under a sustained
`dd bs=1M oflag=direct` writer on the ext4 data volume.
Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

The nightly backup streams to this volume in 1 MiB direct writes, and a
dashboard alert fires on `%util > 90`. One interval from
`iostat -x -y 1 1 vdb` is below — what do you tell the alert's author?

#### Code

```
avg-cpu:  %user   %nice %system %iowait  %steal   %idle
           0.00    0.00    1.50   23.81    0.00   74.69

Device            r/s     rkB/s   rrqm/s  %rrqm r_await rareq-sz     w/s     wkB/s   wrqm/s  %wrqm w_await wareq-sz     d/s     dkB/s   drqm/s  %drqm d_await dareq-sz     f/s f_await  aqu-sz  %util
vdb              0.00      0.00     0.00   0.00    0.00     0.00  818.00 835592.00     0.00   0.00    1.17  1021.51    0.00      0.00     0.00   0.00    0.00     0.00    0.00    0.00    0.96  93.80
```

#### Options

- A) The alert is right: at 94% utilization only 6% of the device's write
  bandwidth remains unused
- B) The volume is thrashing on small random writes; batching them into
  larger requests is the fix
- C) 818 w/s is the ceiling — request rate, not bandwidth, is what pins this
  device near 100% util
- D) Streaming ~816 MiB/s in 1 MiB requests at ~1 ms await, under one
  queued — busy, not stuck

#### Answer

D

#### Why not

- A) Maps %util to a bandwidth fraction — the man page reserves that reading
  for serial devices; parallel devices exceed it.
- B) Inverts the workload: wareq-sz ~1022 with zero merges is large
  sequential I/O, the opposite of small-write thrash.
- C) Nothing shows a request-rate ceiling — under one request is queued on
  average and each completes in about a millisecond.

## linux-L2-04-disk-io-tools-q20

```yaml
id: linux-L2-04-disk-io-tools-q20
skill: linux
level: L2
lesson: linux-L2-04-disk-io-tools
format: read-the-output
difficulty: 3
tags: [vmstat, since-boot-stats]
source: https://man7.org/linux/man-pages/man8/vmstat.8.html
last-verified: 2026-09-25
status: verified
title: vmstat's long memory
intent: [refresh, polish]
trap: true
variant-of: linux-L2-04-disk-io-tools-q08
```

### Stem

A dsync writer is hammering the disk while you run `vmstat 1 2`. A teammate
reads line one — `wa` 0, `bo` ~3,200 — and declares the disk fine. What did
they miss?

### Output

```
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  1      0 7569956  91540 259832    0    0  1196  3179  889    3  0  0 99  0  0  0
 0  1      0 7554332 106220 260328    0    0     0 146784 37088 55133  0  4 75 21  0  0
```

### Options

- A) vmstat's bi and bo columns are in pages, not kilobytes, so line one
  understates the real traffic
- B) The wa column only counts waits on swap devices, so a file writer never
  registers there
- C) Line one averages everything since boot; the live picture is line two —
  bo 146,784, wa 21
- D) The gu column stole the wait: guest ticks are subtracted from wa on
  virtualized hosts

### Answer

C

### Why

vmstat shares iostat's habit: per the man page, the first report gives
averages since the last reboot, and only subsequent reports cover the
sampling interval. Line two is the live second — 146,784 kB/s written and a
fifth of CPU time in wa. Reading line one as "now" hides an active I/O
storm, exactly as it did here.

### Why not

- A) Modern vmstat reports bi/bo in kilobytes per second; the understatement
  comes from the since-boot window, not the units.
- B) wa counts idle-while-any-disk-I/O-is-outstanding — file I/O included;
  swap has its own si/so columns.
- D) gu is time spent running KVM guest code; it takes nothing away
  from wa.

### Handle

vmstat's first line is a since-boot average too.

### Deeper

Which other sysstat-family first samples share this rule? iostat and mpstat
— any tool reading cumulative /proc counters must start somewhere.

### Verified-output

The Output above is pasted verbatim from a live run with the write loop
running throughout both samples.
Ubuntu 24.04.4 VM (Lima, vz), kernel 6.8.0-134-generic

### Launch

#### Format

debug-snippet

#### Stem

A dsync writer is hammering the disk while you run `vmstat 1 2`. A teammate
reads line one — `wa` 0, `bo` ~3,200 — and declares the disk fine. What did
they miss?

#### Code

```
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  1      0 7569956  91540 259832    0    0  1196  3179  889    3  0  0 99  0  0  0
 0  1      0 7554332 106220 260328    0    0     0 146784 37088 55133  0  4 75 21  0  0
```

#### Options

- A) vmstat's bi and bo columns are in pages, not kilobytes, so line one
  understates the real traffic
- B) The wa column only counts waits on swap devices, so a file writer never
  registers there
- C) Line one averages everything since boot; the live picture is line two —
  bo 146,784, wa 21
- D) The gu column stole the wait: guest ticks are subtracted from wa on
  virtualized hosts

#### Answer

C

#### Why not

- A) Modern vmstat reports bi/bo in kilobytes per second; the understatement
  comes from the since-boot window, not the units.
- B) wa counts idle-while-any-disk-I/O-is-outstanding — file I/O included;
  swap has its own si/so columns.
- D) gu is time spent running KVM guest code; it takes nothing away
  from wa.
