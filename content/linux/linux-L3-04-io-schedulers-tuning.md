---
lesson: linux-L3-04-io-schedulers-tuning
title: "I/O schedulers & tuning"
skill: linux
track: io-storage
level: L3
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-25
---

## linux-L3-04-io-schedulers-tuning-q01

```yaml
id: linux-L3-04-io-schedulers-tuning-q01
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: read-the-output
difficulty: 3
tags: [io-schedulers, sysfs]
source: https://docs.kernel.org/admin-guide/abi-stable.html#abi-sys-block-disk-queue-scheduler
last-verified: 2026-09-26
status: verified
title: Brackets mark the one in charge
intent: [learn, refresh]
```

### Stem

A tuning runbook says to set this VM's virtio disk to `bfq`. Before
touching anything you read the scheduler file — what does it tell you?

### Output

```
$ cat /sys/block/vda/queue/scheduler
[none] mq-deadline kyber
```

### Options

- A) All three schedulers run together, and the bracket marks the one with
  top priority
- B) `none` is active; bfq is not registered now, and writing it tries a
  module load
- C) This kernel lacks blk-mq; the names listed are legacy single-queue
  schedulers
- D) `none` is only the boot default, and the list is fixed until the next
  reboot

### Answer

B

### Why

The sysfs ABI: reading the file shows "the current and available IO
schedulers", the active one "enclosed in [] brackets", and "writing an IO
scheduler name to this file will attempt to load that IO scheduler module,
if it isn't already present." bfq's absence means it is not registered
right now — built as a module not yet loaded, or not built at all.

### Why not

- A) A queue has exactly one elevator at a time; the others are candidates.
- C) mq-deadline and kyber are blk-mq schedulers; the legacy ones (cfq,
  deadline, noop) are gone since 5.0.
- D) Writing a listed name switches the scheduler live, no reboot.

### Handle

Brackets mark the active scheduler; the rest are candidates.

### Deeper

What happens when `bfq` is written? On the OrbStack VM this output came
from, `write error: Invalid argument` — its kernel has no bfq to load. On
stock Ubuntu 24.04 (6.8, bfq built as a module) the write loads it and
the file reads `[none] mq-deadline kyber bfq` → `... [bfq]`.

### Verified-output
The Output above is from kernel 7.0.14-orbstack (virtio disk), where
writing `bfq` returned `Invalid argument`. Re-run on 6.8 with vda
switched to `none` and kyber loaded, the file read `[none] mq-deadline
kyber` too; there, writing `bfq` to a loop device was accepted
(`none mq-deadline kyber [bfq]`) and vda then listed `[none]
mq-deadline kyber bfq`.
docker ubuntu:24.04 (privileged), kernel 7.0.14-orbstack and kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A tuning runbook says to set this VM's virtio disk to `bfq`. Before
touching anything you read the scheduler file — what does it tell you?

#### Code

```
$ cat /sys/block/vda/queue/scheduler
[none] mq-deadline kyber
```

#### Options

- A) All three schedulers run together, and the bracket marks the one with top priority
- B) `none` is active; bfq is not registered now, and writing it tries a module load
- C) This kernel lacks blk-mq; the names listed are legacy single-queue schedulers
- D) `none` is only the boot default, and the list is fixed until the next reboot

#### Answer

B

#### Why not

- A) A queue has exactly one elevator at a time; the others are candidates.
- C) mq-deadline and kyber are blk-mq schedulers; the legacy ones (cfq,
  deadline, noop) are gone since 5.0.
- D) Writing a listed name switches the scheduler live, no reboot.

## linux-L3-04-io-schedulers-tuning-q02

```yaml
id: linux-L3-04-io-schedulers-tuning-q02
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: fill-blank
difficulty: 3
tags: [bfq, io-schedulers, sysfs]
source: https://docs.kernel.org/block/bfq-iosched.html
last-verified: 2026-09-26
status: verified
title: Fair shares on spinning rust
intent: [learn, refresh]
```

### Stem

A desktop's rotational SATA disk should give each process a fair share of
bandwidth and keep interactive tasks responsive during background copies.
Fill the blank with the scheduler that fits.

### Code

```sh
echo ____ | sudo tee /sys/block/sda/queue/scheduler
```

### Answer

`bfq`

### Why

BFQ is a proportional-share scheduler: each process doing I/O gets a weight
and its own queue, and BFQ "distributes bandwidth, not just time" across
them, with heuristics that privilege interactive and soft real-time
workloads. The kernel doc's first personal-systems use case is exactly "low
latency for interactive applications" under background copies.

### Handle

BFQ trades CPU per request for per-process fairness.

## linux-L3-04-io-schedulers-tuning-q03

```yaml
id: linux-L3-04-io-schedulers-tuning-q03
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: what-breaks
difficulty: 4
tags: [bfq, nvme, scheduler-overhead]
source: https://docs.kernel.org/block/bfq-iosched.html
last-verified: 2026-09-26
status: verified
title: Fairness at 400K a second
intent: [refresh, polish]
trap: true
```

### Stem

Someone switches a busy NVMe drive rated at ~800K IOPS from `none` to `bfq`
hoping for "fairness". What breaks under heavy mixed load?

### Scenario

```sh
echo bfq > /sys/block/nvme0n1/queue/scheduler
```

### Options

- A) TRIM stops passing through the scheduler, so write latency slowly
  climbs over weeks
- B) Nothing measurable, since scheduler choice only matters on spinning
  disks
- C) Peak IOPS drops below the drive's limit, capped by BFQ's per-request
  CPU cost
- D) Write ordering stops being enforced, so the filesystem risks
  corruption

### Answer

C

### Why

The BFQ documentation itself says scheduling overhead "further limits the
maximum IOPS that a CPU can process" and lists BFQ limits of 400 KIOPS on an
i7-4850HQ and 80 KIOPS on a Cortex-A53. On a drive whose hardware outruns
the scheduler, the scheduler becomes the bottleneck — which is why `none`
is the usual NVMe choice.

### Why not

- A) Discard/TRIM is a filesystem/fstrim concern, orthogonal to the
  scheduler.
- B) The choice matters *most* visibly on fast devices — in the opposite
  direction people expect.
- D) Durability ordering is enforced with flush/FUA requests, which every
  scheduler honors; safety is unaffected.

### Handle

On fast NVMe, BFQ's CPU cost becomes the IOPS ceiling.

## linux-L3-04-io-schedulers-tuning-q04

```yaml
id: linux-L3-04-io-schedulers-tuning-q04
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: mcq
difficulty: 3
tags: [mq-deadline, starvation]
source: https://docs.kernel.org/block/deadline-iosched.html
last-verified: 2026-09-26
status: verified
title: Nobody waits forever
intent: [learn]
```

### Stem

What problem is mq-deadline primarily designed to prevent?

### Options

- A) Request starvation: every request gets an expiry, and reads expire
  sooner
- B) One cgroup monopolizing a shared disk's queue at the others' expense
- C) Premature SSD wear from write amplification inside the drive's flash
- D) Excessive per-interrupt CPU load when completions arrive very fast

### Answer

A

### Why

The deadline doc's stated goal is "to attempt to guarantee a start service
time for a request": each request gets a deadline of now + `read_expire` or
`write_expire`, and expired requests are served before sector-order
batching continues. Reads expire sooner: v6.8 `block/mq-deadline.c` sets
`read_expire = HZ / 2` (500 ms) and `write_expire = 5 * HZ` (5 s).

### Why not

- B) Proportional sharing across groups is BFQ territory.
- C) Wear management lives in the drive's FTL; no scheduler addresses it.
- D) Low overhead for fast devices is Kyber's/`none`'s design point, not
  deadline's.

### Handle

mq-deadline bounds how long any request can wait.

## linux-L3-04-io-schedulers-tuning-q05

```yaml
id: linux-L3-04-io-schedulers-tuning-q05
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: what-breaks
difficulty: 3
tags: [ionice, io-priority, bfq]
source: https://docs.kernel.org/block/blk-mq.html
last-verified: 2026-09-26
status: verified
title: A priority nobody reads
intent: [refresh, polish]
trap: true
```

### Stem

A backup was started with `ionice -c 2 -n 7` (best-effort, lowest), yet
database reads still slow down whenever it runs. The disk's scheduler is
`none` — why did the priority not help?

### Scenario

```sh
$ cat /sys/block/vdb/queue/scheduler
[none] mq-deadline kyber
$ ionice -c 2 -n 7 ./backup.sh
```

### Options

- A) The block layer throttles the job to the lowest rate whatever the
  scheduler
- B) The drive's firmware received the priority tags and chose to ignore
  them
- C) ionice silently fell back to raising the job's CPU nice value
  instead
- D) Nothing under `none` picks requests by priority; the class is just
  recorded

### Answer

D

### Why

`ionice` stores a per-process I/O class and level; it only matters when an
I/O scheduler uses it to choose what to dispatch next. The blk-mq doc's
NONE scheduler just places requests on the submitting CPU's software queue
"without any reordering". BFQ, by contrast, serves "ioprio classes ... in
strict priority order", and v6.8 mq-deadline maps RT/BE/IDLE to three
priority queues.

### Why not

- A) There is no generic block-layer priority throttle; cgroup io
  controllers are a separate, explicit mechanism.
- B) Blames the firmware; under `none`, nothing in the kernel orders
  requests by class in the first place.
- C) CPU nice and I/O nice are independent knobs; neither falls back to
  the other.

### Handle

I/O priority needs a scheduler that reads it.

## linux-L3-04-io-schedulers-tuning-q06

```yaml
id: linux-L3-04-io-schedulers-tuning-q06
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: command-recall
difficulty: 3
tags: [ionice, idle-class, cli]
source: https://man7.org/linux/man-pages/man1/ionice.1.html
last-verified: 2026-09-26
status: verified
title: Only when nobody else asks
intent: [refresh]
```

### Stem

Which command starts `backup.sh` in the idle I/O scheduling class, so it
only gets disk time when no one else wants it?

### Answer

`ionice -c 3 ./backup.sh` (accepted: `ionice --class idle ./backup.sh`,
`ionice -c idle ./backup.sh`)

### Why

ionice(1) names class 3 idle: such a program "will only get disk time when
no other program has asked for disk I/O" — wording from the CFQ era. On
6.x the class is honored by BFQ, which serves ioprio classes "in strict
priority order" with "a very thin extra bandwidth" for Idle, and by
mq-deadline; under `none` it does nothing.

### Handle

Class 3 is idle: disk time only when nobody else wants it.

## linux-L3-04-io-schedulers-tuning-q07

```yaml
id: linux-L3-04-io-schedulers-tuning-q07
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: critique
difficulty: 3
tags: [fstrim, discard, trim]
source: https://man7.org/linux/man-pages/man8/fstrim.8.html
last-verified: 2026-09-26
status: verified
title: Weekly trim, argued three ways
intent: [refresh, polish]
```

### Stem

A teammate asks why the distro enables `fstrim.timer` instead of mounting
SSDs with `discard`. Three colleagues answer — which explanation is wrong?

### Explanations

- A) "Inline `discard` sends a TRIM as blocks are freed, right on the delete
  path; the weekly timer does the same work in one batch off the hot path."
- B) "fstrim does more than trim: while it walks the free space it also
  compacts fragmented files, which inline discard never gets to do."
- C) "Both only tell the drive which blocks are unused so its FTL can
  reclaim them; the difference is when the discards are issued, not what
  they do."

### Answer

B

### Why

fstrim(8) discards "blocks which are not in use by the filesystem" and
recommends running it periodically — for most systems once a week — so the
discards happen in one scheduled batch instead of alongside every delete.
It never touches file data: no layout change, no defragmentation.

### Handle

fstrim and discard send the same TRIMs, just at different times.

### Launch

#### Format

mcq

#### Stem

A teammate asks why the distro enables `fstrim.timer` instead of mounting
SSDs with `discard`. Four colleagues answer; which explanation is wrong?

#### Options

- A) fstrim also compacts fragmented files as it walks the free space, which inline discard never does
- B) Inline discard sends TRIM on the delete path as blocks free; the timer batches that work off it
- C) Both just tell the drive which blocks are unused; they differ in when they send it, not in what
- D) A weekly batch keeps TRIM cost off every delete, and fstrim(8) calls once a week enough for most

#### Answer

A

#### Why not

- B) Correct: the same discards, issued in one scheduled batch instead of
  alongside every delete.
- C) Correct: both let the drive's FTL reclaim unused blocks; only the
  timing differs.
- D) Correct: fstrim(8) names once a week a sufficient frequency for most
  desktop and server systems.

## linux-L3-04-io-schedulers-tuning-q08

```yaml
id: linux-L3-04-io-schedulers-tuning-q08
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: cloze-config
difficulty: 3
tags: [discard, fstab, ext4]
source: https://docs.kernel.org/admin-guide/ext4.html
last-verified: 2026-09-26
status: verified
title: Trim as you go
intent: [refresh]
variant-of: linux-L3-04-io-schedulers-tuning-q07
```

### Stem

Complete the fstab entry so ext4 issues TRIM to the device continuously,
as blocks are freed (inline discard rather than periodic fstrim).

### Config

```conf
UUID=9f2c51e0-77aa-4f0e-a2cb-1f83fe1cd0a2  /var/lib/postgresql  ext4  defaults,____  0  2
```

### Answer

`discard`

### Why

The ext4 admin guide documents `discard`/`nodiscard` as controlling
"whether ext4 should issue discard/TRIM commands to the underlying block
device when blocks are freed"; `nodiscard` is the default, which is why
enabling it must be explicit.

### Handle

ext4's discard option trims inline; nodiscard is the default.

## linux-L3-04-io-schedulers-tuning-q09

```yaml
id: linux-L3-04-io-schedulers-tuning-q09
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: fill-blank
difficulty: 4
tags: [readahead, sysfs, tuning]
source: https://docs.kernel.org/admin-guide/abi-stable.html#abi-sys-block-disk-queue-read-ahead-kb
last-verified: 2026-09-26
status: verified
title: Reading ahead in kilobytes
intent: [refresh, polish]
```

### Stem

A reporting workload does large sequential scans. Fill the blank to raise
the device's readahead window to 4 MiB (the value is in kilobytes).

### Code

```sh
echo 4096 | sudo tee /sys/block/sda/queue/____
```

### Answer

`read_ahead_kb`

### Why

The sysfs ABI defines `read_ahead_kb` as the "maximum number of kilobytes
to read-ahead for filesystems on this block device". Bigger windows keep a
scanning workload's next data already in the page cache; the cost is wasted
reads if access is actually random. (`blockdev --setra` is the equivalent
in 512-byte sectors.)

### Handle

read_ahead_kb is in KiB; blockdev --setra is in sectors.

### Verified-output
```
$ echo 4096 | tee /sys/block/loop0/queue/read_ahead_kb
4096
$ cat /sys/block/loop0/queue/read_ahead_kb
4096
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); a loop device stands in for sda

## linux-L3-04-io-schedulers-tuning-q10

```yaml
id: linux-L3-04-io-schedulers-tuning-q10
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: mcq
difficulty: 4
tags: [nr-requests, queue-depth, sysfs]
source: https://docs.kernel.org/admin-guide/abi-stable.html#abi-sys-block-disk-queue-nr-requests
last-verified: 2026-09-26
status: verified
title: How many may wait
intent: [refresh, polish]
```

### Stem

What does `/sys/block/sda/queue/nr_requests` control?

### Options

- A) How many requests the block layer may allocate before submitters must
  wait
- B) The command queue depth negotiated inside the drive's own hardware
  controller
- C) How many hardware dispatch queues blk-mq creates for this particular
  device
- D) The largest number of bios the block layer merges into one single
  request

### Answer

A

### Why

The sysfs ABI: nr_requests "controls how many requests may be allocated in
the block layer", per blk_mq_tags instance. Once that many are in use,
further submitters block until requests complete. Raising it gives the
scheduler more to sort and merge; it also allows deeper queues and longer
worst-case latencies.

### Why not

- B) Device-internal queue depth is negotiated by the driver (e.g. NVMe
  queue pairs), not this file.
- C) Hardware queue count is fixed by driver/hardware and visible under
  `mq/`, not tunable here.
- D) Merge size limits come from `max_sectors_kb` and friends, not from
  `nr_requests`.

### Handle

nr_requests caps block-layer requests; beyond it, submitters sleep.

## linux-L3-04-io-schedulers-tuning-q11

```yaml
id: linux-L3-04-io-schedulers-tuning-q11
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: debug-snippet
difficulty: 4
tags: [io-schedulers, cfq-removal, sysfs]
source: https://docs.kernel.org/block/switching-sched.html
last-verified: 2026-09-26
status: verified
title: CFQ has left the building
intent: [refresh]
variant-of: linux-L3-04-io-schedulers-tuning-q18
```

### Stem

An admin follows an old tuning guide on a kernel 6.x server. Why does the
write fail?

### Code

```sh
# echo cfq > /sys/block/sda/queue/scheduler
bash: echo: write error: Invalid argument
```

### Options

- A) sysfs attributes accept writes only through `tee`, never through shell
  redirection
- B) The scheduler is fixed at boot and can change only via the kernel
  command line
- C) `cfq` is gone from 6.x kernels; the valid names are the ones `cat`
  lists
- D) blk-mq devices have no scheduler layer at all, so every write is
  rejected

### Answer

C

### Why

Writing a name that is not a registered (or loadable) scheduler returns
EINVAL. CFQ (with noop and the legacy deadline) was deleted in kernel 5.0
when the old request path went away; BFQ borrowed its general structure
and much of its code. The
switching-sched doc's own advice applies: `cat` the file first — "the list
of valid names will be displayed".

### Why not

- A) Redirection works fine in a root shell (the `#` prompt); `tee` only
  matters with `sudo`.
- B) Runtime switching through this exact file is the documented mechanism.
- D) blk-mq devices do have optional schedulers — that is what
  mq-deadline/kyber/bfq are.

### Handle

Old scheduler names fail with EINVAL; cat the file first.

### Verified-output
```
$ echo cfq > /sys/block/loop0/queue/scheduler
/tmp/cfq.sh: line 1: echo: write error: Invalid argument
exit=1
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); a loop device stands in for sda

## linux-L3-04-io-schedulers-tuning-q12

```yaml
id: linux-L3-04-io-schedulers-tuning-q12
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: mcq
difficulty: 3
tags: [kyber, io-schedulers, latency-targets]
source: https://github.com/torvalds/linux/blob/v6.8/block/Kconfig.iosched
last-verified: 2026-09-26
status: verified
title: A thermostat for queue depth
intent: [learn, refresh]
```

### Stem

For which device/workload pairing was the Kyber scheduler designed?

### Options

- A) Rotational disks that gain from sector-sorted batching to cut head
  movement
- B) Desktops that need per-application fairness between competing
  programs
- C) Legacy single-queue controllers with shallow queues and slow host
  CPUs
- D) Fast multiqueue devices, with depth throttled to meet latency targets

### Answer

D

### Why

block/Kconfig.iosched calls Kyber "a low-overhead scheduler suitable for
multiqueue and other fast devices" that, given target latencies for reads
and synchronous writes, "will self-tune queue depths to achieve that goal".
The kyber-iosched doc names those targets `read_lat_nsec` and
`write_lat_nsec`; v6.8 kyber-iosched.c defaults them to 2 ms and 10 ms.

### Why not

- A) Seek-order elevators died with the legacy path; Kyber does not sort
  by sector.
- B) Fairness with per-process queues is BFQ's design, at CPU cost Kyber
  deliberately avoids.
- C) Kyber is a blk-mq scheduler aimed at fast devices — the opposite end
  of the spectrum.

### Handle

Kyber throttles depth to hit read and write latency targets.

## linux-L3-04-io-schedulers-tuning-q13

```yaml
id: linux-L3-04-io-schedulers-tuning-q13
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: tap-line
difficulty: 3
tags: [sysfs, shell-redirection, scripting]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: One redirect, many targets
intent: [polish]
```

### Stem

The tuning script prints "tuned", but every loop device is still on
`none`. Which line failed?

### Code

```sh
#!/bin/bash
# switch every loop device to mq-deadline
for q in /sys/block/loop*/queue; do
  cat "$q/scheduler"
done
echo mq-deadline > /sys/block/loop*/queue/scheduler
echo "tuned"
```

### Bug

A glob in a redirection target — bash refuses it as an ambiguous redirect.

### Answer

6

### Why

bash(1): the word after a redirection operator undergoes pathname
expansion, and "if it expands to more than one word, bash reports an
error". With several loop devices the glob matches several files, the
redirect is rejected, `echo` never runs, and without `set -e` the script
carries on to print "tuned". Loop over the files, or use
`echo mq-deadline | tee /sys/block/loop*/queue/scheduler`.

### Why not

- Line 3: the `for` glob is fine — word lists may expand to many paths.
- Line 4: reading each file is correct and shows the unchanged state.

### Handle

A redirect takes one file; globs belong in loops or tee.

### Verified-output
```
$ bash tune.sh
[none] mq-deadline kyber 
[none] mq-deadline kyber 
[none] mq-deadline kyber 
[none] mq-deadline kyber 
/tmp/tune.sh: line 6: /sys/block/loop*/queue/scheduler: ambiguous redirect
tuned
```

Four of the eight `loop*` rows shown (all identical). docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6), with `kyber-iosched` loaded (OrbStack builds kyber in; Ubuntu 6.8 ships it as a module)

### Launch

#### Format

debug-snippet

#### Stem

The tuning script prints "tuned", but every loop device is still on
`none`. What went wrong?

#### Code

```sh
#!/bin/bash
# switch every loop device to mq-deadline
for q in /sys/block/loop*/queue; do
  cat "$q/scheduler"
done
echo mq-deadline > /sys/block/loop*/queue/scheduler
echo "tuned"
```

#### Options

- A) The `for` glob stays one word, so the loop runs once over a literal path
- B) The `echo ... >` write needs `tee`, since sysfs refuses shell redirection
- C) Loop devices do not offer mq-deadline, so each scheduler write gets EINVAL
- D) The redirect's glob matches several files, so bash rejects it as ambiguous

#### Answer

D

#### Why not

- A) Word lists in `for` may expand to many paths; the run printed one
  scheduler line per loop device.
- B) Redirection works in a root shell; `tee` only matters under `sudo`.
- C) Loop devices list mq-deadline and switch to it when written one at a
  time; the run failed with `ambiguous redirect`, not Invalid argument.

## linux-L3-04-io-schedulers-tuning-q14

```yaml
id: linux-L3-04-io-schedulers-tuning-q14
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: min-edit
difficulty: 3
tags: [readahead, blockdev, units]
source: https://man7.org/linux/man-pages/man8/blockdev.8.html
last-verified: 2026-09-26
status: verified
title: Sectors are half a kilobyte
intent: [refresh, polish]
trap: true
```

### Stem

The runbook wants a 4 MiB readahead window, but the check reads 2048. Fix
the command with a one-token edit.

### Code

```sh
blockdev --setra 4096 /dev/loop0
cat /sys/block/loop0/queue/read_ahead_kb
```

### Answer

Change `4096` to `8192`.

### Expected

```
4096
```

### Why

blockdev(8): `--setra` sets "readahead (in 512-byte sectors)". 4096 sectors
is 2 MiB; `read_ahead_kb` reports the same window in kilobytes, so 8192
sectors reads back as 4096 KiB.

### Handle

blockdev counts 512-byte sectors; read_ahead_kb counts KiB.

### Verified-output
```
$ blockdev --setra 4096 /dev/loop0
$ cat /sys/block/loop0/queue/read_ahead_kb
2048
$ blockdev --setra 8192 /dev/loop0
$ cat /sys/block/loop0/queue/read_ahead_kb
4096
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

fill-blank

#### Stem

The runbook wants a 4 MiB readahead window on loop0. Fill the blank so the
check reads back 4096.

#### Code

```sh
blockdev --setra ____ /dev/loop0
cat /sys/block/loop0/queue/read_ahead_kb
4096
```

#### Answer

`8192`

## linux-L3-04-io-schedulers-tuning-q15

```yaml
id: linux-L3-04-io-schedulers-tuning-q15
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: parsons
difficulty: 3
tags: [loop-device, io-schedulers, sysfs]
source: https://docs.kernel.org/block/switching-sched.html
last-verified: 2026-09-26
status: verified
title: A scheduler lab in a file
intent: [learn]
```

### Stem

Arrange the lines to build a throwaway loop device, look at its scheduler
choices, switch it to mq-deadline, inspect the new tunables, and clean up.

### Lines

```sh
truncate -s 64M /tmp/disk.img
losetup -f --show /tmp/disk.img
cat /sys/block/loop0/queue/scheduler
echo mq-deadline > /sys/block/loop0/queue/scheduler
ls /sys/block/loop0/queue/iosched
losetup -d /dev/loop0
```

### Decoys

- `modprobe cfq-iosched` — CFQ was removed in 5.0; there is nothing to
  load
- `echo mq-deadline > /sys/block/loop0p1/queue/scheduler` — partitions have
  no request queue of their own

### Answer

in order

### Why

The backing file must exist before `losetup` attaches it, and the device
must exist before sysfs has a queue directory for it. `iosched/` only
appears once a real scheduler is active — v6.8 `elv_register_queue()` adds
it for an attached elevator, so under `none` it does not exist — so it is
read after the switch; detaching comes last.

### Handle

iosched/ appears only after a scheduler is selected.

### Verified-output
```
$ ls /sys/block/loop0/queue/iosched
ls: cannot access '/sys/block/loop0/queue/iosched': No such file or directory
$ ls /sys/block/loop0/queue/iosched
async_depth
fifo_batch
front_merges
prio_aging_expire
read_expire
write_expire
writes_starved
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6) (first `ls` under `none`, second after `echo mq-deadline`).
7.0 kernels no longer list `async_depth`.

### Launch

#### Format

order-steps

#### Stem

Order the lines to build a throwaway loop device, look at its scheduler
choices, switch it to mq-deadline, inspect the new tunables, and clean up.

#### Steps

- A) `echo mq-deadline > /sys/block/loop0/queue/scheduler`
- B) `truncate -s 64M /tmp/disk.img`
- C) `ls /sys/block/loop0/queue/iosched`
- D) `losetup -d /dev/loop0`
- E) `losetup -f --show /tmp/disk.img`
- F) `cat /sys/block/loop0/queue/scheduler`

#### Answer

B, E, F, A, C, D

## linux-L3-04-io-schedulers-tuning-q16

```yaml
id: linux-L3-04-io-schedulers-tuning-q16
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: trace-state
difficulty: 4
tags: [io-schedulers, sysfs, scheduler-alias]
source: https://github.com/torvalds/linux/blob/v6.8/block/mq-deadline.c
last-verified: 2026-09-26
status: verified
title: The old name still answers
intent: [polish]
trap: true
```

### Stem

Three writes to the same scheduler file, each followed by `cat`. Fill in
the missing reading.

### Code

```sh
echo kyber > $S/scheduler;    cat $S/scheduler
echo cfq > $S/scheduler;      cat $S/scheduler
echo deadline > $S/scheduler; cat $S/scheduler
```

### Frames

| Step | Written | Write result | `cat scheduler` |
| :---: | --- | --- | --- |
| 1 | `kyber` | ok | `none mq-deadline [kyber]` |
| 2 | `cfq` | Invalid argument | `none mq-deadline [kyber]` |
| 3 | `deadline` | ok | ? |

### Answer

`none [mq-deadline] kyber`

### Why

mq-deadline registers `.elevator_alias = "deadline"`, and the kernel's
elevator lookup matches a name *or* its alias — so old guides that write
`deadline` still land on mq-deadline. `cfq` has no such alias; the failed
write in step 2 leaves the previous scheduler in place.

### Handle

deadline is an alias for mq-deadline; cfq is simply gone.

### Verified-output
```
none mq-deadline [kyber] 
/tmp/trace.sh: line 2: echo: write error: Invalid argument
none mq-deadline [kyber] 
none [mq-deadline] kyber 
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6), with `kyber-iosched` loaded (OrbStack builds kyber in; Ubuntu 6.8 ships it as a module); `$S` is a loop device's queue directory

### Launch

#### Format

predict-output

#### Stem

Three writes to a loop device's scheduler file, each followed by `cat`;
the first two readings are shown as comments. What does the last `cat`
print?

#### Code

```sh
echo kyber > $S/scheduler;    cat $S/scheduler   # none mq-deadline [kyber]
echo cfq > $S/scheduler;      cat $S/scheduler   # Invalid argument; none mq-deadline [kyber]
echo deadline > $S/scheduler; cat $S/scheduler
```

#### Options

- A) `none [mq-deadline] kyber`
- B) `none mq-deadline [kyber]`
- C) `[none] mq-deadline kyber`
- D) `none mq-deadline kyber [deadline]`

#### Answer

A

#### Why not

- B) Treats `deadline` as gone like `cfq`; it is registered as
  mq-deadline's alias, so the write succeeds.
- C) A write either selects the named scheduler or fails and leaves the
  current one, as step 2 shows; nothing falls back to `none`.
- D) The legacy deadline scheduler was removed in 5.0; the alias selects
  mq-deadline, and no new entry appears.

## linux-L3-04-io-schedulers-tuning-q17

```yaml
id: linux-L3-04-io-schedulers-tuning-q17
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: predict-run
difficulty: 2
tags: [ionice, idle-class, cli]
source: https://man7.org/linux/man-pages/man1/ionice.1.html
last-verified: 2026-09-26
status: verified
title: Asking a process its class
intent: [learn, refresh]
```

### Stem

What does the last command print? Type it exactly.

### Code

```sh
ionice -c 3 sleep 5 &
sleep 0.3
ionice -p $!
```

### Answer

`idle`

### Why

`ionice -p PID` prints the process's I/O class and priority. Class 3 is
idle, which the man page notes "does not take a priority argument", so only
the class name is printed.

### Handle

ionice -p reads back a process's I/O class.

### Verified-output
```
idle
```

docker ubuntu:24.04 (util-linux 2.39.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

What does the last command print?

#### Code

```sh
ionice -c 3 sleep 5 &
sleep 0.3
ionice -p $!
```

#### Options

- A) `idle: prio 7`, the idle class at its lowest level
- B) `best-effort: prio 7`, idle stored as lowest best-effort
- C) `idle`, since the idle class takes no priority level
- D) `none: prio 0`, as sleep issues no I/O to classify

#### Answer

C

#### Why not

- A) ionice(1): the idle class "does not take a priority argument", so no
  level is stored or printed.
- B) The kernel keeps idle as its own class; the run read back `idle`.
- D) The class is set on the process when it starts, I/O or not;
  `none: prio 0` is what a process that never asked for a class reads back.

## linux-L3-04-io-schedulers-tuning-q18

```yaml
id: linux-L3-04-io-schedulers-tuning-q18
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: make-it-break
difficulty: 3
tags: [io-schedulers, sysfs, einval]
source: https://docs.kernel.org/admin-guide/abi-stable.html#abi-sys-block-disk-queue-scheduler
last-verified: 2026-09-26
status: verified
title: Names the kernel refuses
intent: [polish]
```

### Stem

Find arguments that make this helper fail with `write error: Invalid
argument` on a 6.x kernel whose loop0 lists `[none] mq-deadline kyber`.

### Code

```sh
set_sched() {
  echo "$1" > /sys/block/loop0/queue/scheduler
}
```

### Goal

`set_sched` fails with Invalid argument.

### Answer

Any name that is neither a registered scheduler, an alias of one, nor a
module the kernel can load. Examples: `cfq`, `noop`, `mq_deadline`. Not
accepted: `deadline` — it is an alias and selects mq-deadline. `bfq` counts
only on a kernel built without it (as in the capture); Ubuntu 24.04's 6.8
kernel ships it as a module, so the write loads it and succeeds.

### Why

Writing a name makes the kernel look up a registered elevator by name or
alias and, failing that, "attempt to load that IO scheduler module" (v6.8
`elevator_change()` calls `request_module("%s-iosched")` and looks again);
only when all of that fails does the write return EINVAL. Which names fail is
therefore kernel-build specific — `cat` the file before scripting a switch.

### Handle

EINVAL means no scheduler, alias or module by that name.

### Verified-output
```
cfq: Invalid argument
noop: Invalid argument
bfq: accepted -> none mq-deadline kyber [bfq] 
mq_deadline: Invalid argument
deadline: accepted -> none [mq-deadline] kyber bfq 
none: accepted -> [none] mq-deadline kyber bfq 
kyber: accepted -> none mq-deadline [kyber] bfq 
```

On kernel 7.0.14-orbstack the same loop returned `bfq: Invalid argument`
(no bfq built). docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6), with `kyber-iosched` loaded (OrbStack builds kyber in; Ubuntu 6.8 ships it as a module)

### Launch

#### Format

debug-snippet

#### Stem

On a 6.x kernel whose loop0 lists `[none] mq-deadline kyber`, which call
makes this helper fail with `write error: Invalid argument`?

#### Code

```sh
set_sched() {
  echo "$1" > /sys/block/loop0/queue/scheduler
}
```

#### Options

- A) `set_sched noop`
- B) `set_sched deadline`
- C) `set_sched none`
- D) `set_sched kyber`

#### Answer

A

#### Why not

- B) `deadline` is registered as mq-deadline's alias; the write selects
  mq-deadline.
- C) `none` is a listed entry; writing it detaches the scheduler and
  succeeds.
- D) kyber is listed, so it is registered; a loop device accepts it like
  any other queue.

## linux-L3-04-io-schedulers-tuning-q19

```yaml
id: linux-L3-04-io-schedulers-tuning-q19
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: read-the-output
difficulty: 4
tags: [blk-mq, hardware-queues, sysfs]
source: https://docs.kernel.org/block/blk-mq.html
last-verified: 2026-09-26
status: verified
title: Four CPUs, one doorway
intent: [refresh, polish]
```

### Stem

Tuning a 4-vCPU VM, you inspect blk-mq's layout for its data disk. How do
submissions from the four CPUs reach the device?

### Output

```
$ nproc
4
$ ls /sys/block/vdb/mq/
0
$ grep . /sys/block/vdb/queue/nr_requests /sys/block/vdb/mq/0/nr_tags
/sys/block/vdb/queue/nr_requests:256
/sys/block/vdb/mq/0/nr_tags:256
```

### Options

- A) Four hardware queues, one per CPU, each with its own pool of 256 tags
- B) Per-CPU software queues all feed the one hardware queue, numbered 0
- C) One global software queue feeds all four hardware queues round-robin
- D) No blk-mq here; the `mq` directory is a legacy single-queue alias

### Answer

B

### Why

The blk-mq doc: software staging queues are allocated per CPU (or per
node), and "the number of hardware queues depends on the number of hardware
contexts supported by the hardware and its device driver". `mq/` holds one
directory per hardware queue — here just `0`, with 256 tags — so all four
CPUs' software queues map onto it.

### Why not

- A) That would show four directories, `0` to `3`, under `mq/`.
- C) Software queues are per CPU precisely to avoid a shared global queue.
- D) The `mq` directory exists only for blk-mq devices; there is no legacy
  path left on 6.x.

### Handle

Count mq/ directories to count hardware queues.

### Verified-output
The Output above is verbatim from a live run.
Lima VM k6 host, virtio-blk data disk (vdb), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Tuning a 4-vCPU VM, you inspect blk-mq's layout for its data disk. How do
submissions from the four CPUs reach the device?

#### Code

```
$ nproc
4
$ ls /sys/block/vdb/mq/
0
$ grep . /sys/block/vdb/queue/nr_requests /sys/block/vdb/mq/0/nr_tags
/sys/block/vdb/queue/nr_requests:256
/sys/block/vdb/mq/0/nr_tags:256
```

#### Options

- A) Four hardware queues, one per CPU, each with its own pool of 256 tags
- B) Per-CPU software queues all feed the one hardware queue, numbered 0
- C) One global software queue feeds all four hardware queues round-robin
- D) No blk-mq here; the `mq` directory is a legacy single-queue alias

#### Answer

B

#### Why not

- A) That would show four directories, `0` to `3`, under `mq/`.
- C) Software queues are per CPU precisely to avoid a shared global queue.
- D) The `mq` directory exists only for blk-mq devices; there is no legacy
  path left on 6.x.

## linux-L3-04-io-schedulers-tuning-q20

```yaml
id: linux-L3-04-io-schedulers-tuning-q20
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: review-diff
difficulty: 4
tags: [bfq, nvme, udev]
source: https://docs.kernel.org/block/bfq-iosched.html
last-verified: 2026-09-26
status: verified
title: Fair share, capped IOPS
intent: [polish]
```

### Stem

A PR for the database fleet (NVMe, ~800K IOPS drives) adds this udev rule
so the nightly backup "gets a fair share". Which line do you block, and
which comment names the real problem?

### Diff

```diff
--- /dev/null
+++ b/etc/udev/rules.d/60-iosched.rules
@@ -0,0 +1,2 @@
+# fair share for the database and the nightly backup
+ACTION=="add|change", KERNEL=="nvme[0-9]n[0-9]", ATTR{queue/scheduler}="bfq"
```

### Comments

- A) The KERNEL match also catches partitions like nvme0n1p1, which lack a
  queue
- B) udev cannot write sysfs attributes; a systemd oneshot unit must do this
  instead
- C) The module is named `bfq-iosched`, so the attribute value must use that
  name
- D) BFQ's per-request CPU cost caps IOPS far below these drives; keep
  `none`

### Answer

line 5, D

### Why

BFQ's own documentation puts its ceiling at 400 KIOPS on a laptop-class
CPU and lower on slower cores; on 800K IOPS drives the scheduler, not the
flash, becomes the limit for the database too. If the backup needs to yield,
cgroup io controls or a lighter scheduler fit this hardware better.

### Why not

- A) `nvme[0-9]n[0-9]` needs the name to end right after the namespace
  digit; `nvme0n1p1` does not match.
- B) udev(7): `ATTR{key}` assignment is "the value that should be written
  to a sysfs attribute of the event device".
- C) Userspace writes the scheduler name; the kernel maps it to its module
  itself.

### Handle

Match the scheduler to the device's speed, not the wish.

### Launch

#### Format

debug-snippet

#### Stem

A PR for the database fleet (NVMe, ~800K IOPS drives) adds this udev rule
so the nightly backup "gets a fair share". Which review comment names the
real problem?

#### Code

```diff
--- /dev/null
+++ b/etc/udev/rules.d/60-iosched.rules
@@ -0,0 +1,2 @@
+# fair share for the database and the nightly backup
+ACTION=="add|change", KERNEL=="nvme[0-9]n[0-9]", ATTR{queue/scheduler}="bfq"
```

#### Options

- A) The KERNEL match also catches partitions like nvme0n1p1, which lack a queue
- B) udev cannot write sysfs attributes; a systemd oneshot unit must do this instead
- C) The module is named `bfq-iosched`, so the attribute value must use that name
- D) BFQ's per-request CPU cost caps IOPS far below these drives; keep `none`

#### Answer

D

#### Why not

- A) `nvme[0-9]n[0-9]` needs the name to end right after the namespace
  digit; `nvme0n1p1` does not match.
- B) udev(7): `ATTR{key}` assignment is "the value that should be written
  to a sysfs attribute of the event device".
- C) Userspace writes the scheduler name; the kernel maps it to its module
  itself.

## linux-L3-04-io-schedulers-tuning-q21

```yaml
id: linux-L3-04-io-schedulers-tuning-q21
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: review-diff
difficulty: 4
tags: [write-cache, flush, sysfs]
source: https://docs.kernel.org/admin-guide/abi-stable.html#abi-sys-block-disk-queue-write-cache
last-verified: 2026-09-26
status: verified
title: Safer on paper only
intent: [polish]
```

### Stem

A teammate's hardening PR touches the database volume's queue settings.
Which line do you block, and which comment names the real risk?

### Diff

```diff
--- a/tuning/db-volume.sh
+++ b/tuning/db-volume.sh
@@ -1,2 +1,4 @@
 #!/bin/sh
 echo none > /sys/block/vdb/queue/scheduler
+# make writes safer: stop the disk caching them
+echo "write through" > /sys/block/vdb/queue/write_cache
```

### Comments

- A) sysfs rejects any value containing a space, so this write fails with
  EINVAL
- B) It only changes the kernel's view; the disk keeps caching and no
  flushes go out
- C) write_cache is read-only on virtio disks, so the line always errors
  out
- D) Every write now waits on the media, which will roughly double write
  latency

### Answer

line 7, B

### Why

The sysfs ABI is explicit: writing this file "can change the kernels view
of the device, but it doesn't alter the device state", so toggling from
"write back" to "write through" "will also eliminate cache flushes issued
by the kernel". The drive's volatile cache stays on, and fsync no longer
reaches through it — the opposite of safer.

### Why not

- A) The write succeeds; v6.8 `queue_wc_store()` matches "write through"
  and clears the kernel's write-cache flag.
- C) The attribute is documented `[RW]`.
- D) Latency would not change on the device side — the disk still caches;
  only the flushes stop.

### Handle

write_cache edits the kernel's belief, not the drive.

### Verified-output
```
$ cat /sys/block/loop0/queue/write_cache
write back
$ echo 'write through' > /sys/block/loop0/queue/write_cache
exit=0
$ cat /sys/block/loop0/queue/write_cache
write through
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); a loop device stands in for vdb

### Launch

#### Format

debug-snippet

#### Stem

A teammate's hardening PR touches the database volume's queue settings.
Which review comment names the real risk?

#### Code

```diff
--- a/tuning/db-volume.sh
+++ b/tuning/db-volume.sh
@@ -1,2 +1,4 @@
 #!/bin/sh
 echo none > /sys/block/vdb/queue/scheduler
+# make writes safer: stop the disk caching them
+echo "write through" > /sys/block/vdb/queue/write_cache
```

#### Options

- A) sysfs rejects any value containing a space, so this write fails with EINVAL
- B) It only changes the kernel's view; the disk keeps caching and no flushes go out
- C) write_cache is read-only on virtio disks, so the line always errors out
- D) Every write now waits on the media, which will roughly double write latency

#### Answer

B

#### Why not

- A) The write succeeds; v6.8 `queue_wc_store()` matches "write through"
  and clears the kernel's write-cache flag.
- C) The attribute is documented `[RW]`.
- D) Latency would not change on the device side — the disk still caches;
  only the flushes stop.

## linux-L3-04-io-schedulers-tuning-q22

```yaml
id: linux-L3-04-io-schedulers-tuning-q22
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: case-file
difficulty: 4
tags: [ionice, mq-deadline, io-priority]
source: https://github.com/torvalds/linux/blob/v6.8/block/mq-deadline.c
last-verified: 2026-09-26
status: verified
title: The backup that would not yield
intent: [refresh, polish]
```

### Stem

Work the complaint from evidence to fix: three steps.

### Scenario

Ticket: "the nightly backup runs under `ionice -c 3` but still drags
database latency on vdb". You have root on the VM; the captures below are
from it.

### Step 1

#### Format

read-the-output

#### Stem

What does this capture explain?

#### Output

```
$ cat /sys/block/vdb/queue/scheduler
[none] mq-deadline kyber
```

#### Options

- A) vdb has no scheduler at all, so the device ignores I/O priorities
- B) `none` is active, so nothing in the kernel reads the idle class
- C) kyber is active and treats every I/O class as the same priority
- D) mq-deadline is active but only honors priorities for read requests

#### Why not

- A) The file lists three available schedulers; `none` is one of them, and
  priorities never reach the device anyway.
- C) The brackets are on `none`, not kyber.
- D) The brackets are on `none`; mq-deadline is only a candidate.

### Step 2

#### Format

command-recall

#### Stem

Switch vdb to mq-deadline from a non-root shell with sudo rights, in one
line.

### Step 3

#### Format

mcq

#### Stem

After the switch you list the tunables. Which one shows the scheduler now
tracks I/O priority classes?

```
$ ls /sys/block/vdb/queue/iosched
async_depth
fifo_batch
front_merges
prio_aging_expire
read_expire
write_expire
writes_starved
```

#### Options

- A) `writes_starved`
- B) `fifo_batch`
- C) `prio_aging_expire`
- D) `front_merges`

#### Why not

- A) Balances reads against writes, not priority classes.
- B) Sizes sector-order batches between deadline checks.
- D) Toggles front-merge lookups.

### Answer

1: B
2: `echo mq-deadline | sudo tee /sys/block/vdb/queue/scheduler`
   (accepted: `deadline` as the written name)
3: C

### Why

I/O classes set by `ionice` do nothing until a scheduler reads them; under
`none` requests dispatch in arrival order. mq-deadline keeps separate
queues per class (its source maps IOPRIO_CLASS_RT/BE/IDLE to three
priority levels) and `prio_aging_expire` bounds how long lower-class
requests may starve.

### Handle

ionice needs a priority-aware scheduler; none is not one.

### Verified-output
Step 1 is verbatim from the OrbStack VM (kernel 7.0.14-orbstack),
whose vdb defaulted to `none`. On the 6.8 VM, vdb already runs
mq-deadline by default (`none [mq-deadline] kyber` with kyber loaded),
and Step 3's listing is verbatim from it.
Lima VM k6 host, virtio-blk vdb, kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Ticket: "the nightly backup runs under `ionice -c 3` but still drags
database latency on vdb". What does this capture from the VM explain?

#### Code

```
$ cat /sys/block/vdb/queue/scheduler
[none] mq-deadline kyber
```

#### Options

- A) vdb has no scheduler at all, so the device ignores I/O priorities
- B) `none` is active, so nothing in the kernel reads the idle class
- C) kyber is active and treats every I/O class as the same priority
- D) mq-deadline is active but only honors priorities for read requests

#### Answer

B

#### Why not

- A) The file lists three available schedulers; `none` is one of them, and
  priorities never reach the device anyway.
- C) The brackets are on `none`, not kyber.
- D) The brackets are on `none`; mq-deadline is only a candidate.

#### Why

I/O classes set by `ionice` do nothing until a scheduler reads them; under
`none` requests dispatch in arrival order, so the idle class is recorded
and ignored. mq-deadline keeps separate queues per class (RT/BE/IDLE), so
switching vdb to it is what lets the backup yield.

## linux-L3-04-io-schedulers-tuning-q23

```yaml
id: linux-L3-04-io-schedulers-tuning-q23
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: predict-run
difficulty: 2
tags: [ionice, best-effort, cli]
source: https://man7.org/linux/man-pages/man1/ionice.1.html
last-verified: 2026-09-26
status: verified
title: Best effort, lowest rank
intent: [refresh]
variant-of: linux-L3-04-io-schedulers-tuning-q17
```

### Stem

Same pattern, best-effort class this time. Type exactly what the last
command prints.

### Code

```sh
ionice -c 2 -n 7 sleep 5 &
sleep 0.3
ionice -p $!
```

### Answer

`best-effort: prio 7`

### Why

Best-effort (class 2) takes a level from 0 to 7, "with a lower number being
higher priority", so `ionice -p` prints the class and the level: 7 is the
lowest best-effort rank.

### Handle

Best-effort levels run 0 to 7; 7 is lowest.

### Verified-output
```
best-effort: prio 7
```

docker ubuntu:24.04 (util-linux 2.39.3), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

What does the last command print?

#### Code

```sh
ionice -c 2 -n 7 sleep 5 &
sleep 0.3
ionice -p $!
```

#### Options

- A) `idle`, since level 7 is where best-effort hands over to idle
- B) `best-effort: prio 7`, the class followed by its level
- C) `best-effort: prio 4`, since `-n` counts only for realtime
- D) `none: prio 0`, as sleep issues no I/O to classify

#### Answer

B

#### Why not

- A) Best-effort keeps all eight levels, 0 to 7, inside its own class; 7 is
  its lowest rank, not a step into idle.
- C) ionice(1): "For realtime and best-effort, 0-7 are valid data"; 4 is
  only the default when `-n` is omitted.
- D) The class is set on the process when it starts, I/O or not;
  `none: prio 0` is what a process that never asked for a class reads back.

## linux-L3-04-io-schedulers-tuning-q24

```yaml
id: linux-L3-04-io-schedulers-tuning-q24
skill: linux
level: L3
lesson: linux-L3-04-io-schedulers-tuning
format: read-the-output
difficulty: 3
tags: [io-schedulers, sysfs]
source: https://docs.kernel.org/admin-guide/abi-stable.html#abi-sys-block-disk-queue-scheduler
last-verified: 2026-09-26
status: verified
title: Brackets in the middle
intent: [refresh]
variant-of: linux-L3-04-io-schedulers-tuning-q01
```

### Stem

The same VM's network block device reports its scheduler below. Which one
is handling its requests?

### Output

```
$ cat /sys/block/nbd0/queue/scheduler
none [mq-deadline] kyber
```

### Options

- A) `none`, since the first name listed is always the one currently in use
- B) `kyber`, since the last name listed is the one most recently selected
- C) `mq-deadline`, the bracketed name, whatever its position in the list
- D) All three, with the kernel spreading requests across the schedulers

### Answer

C

### Why

The ABI: "The currently active IO scheduler will be enclosed in []
brackets." List order carries no meaning; the brackets do. Defaults differ
per device: v6.8 `elevator_get_default()` gives single-queue devices such
as nbd mq-deadline, and multi-queue ones `none`.

### Why not

- A) Position is not the signal; on vda `none` is first *and* bracketed,
  here it is first and inactive.
- B) Nothing records selection history in the list.
- D) One queue has one elevator at a time.

### Handle

Only the brackets say which scheduler is active.

### Verified-output
The Output above is verbatim from a live run (`modprobe nbd`, then
`cat /sys/block/nbd0/queue/scheduler`).
Lima VM k6 host, kernel 6.8.0-134-generic (Lima VM k6), with `kyber-iosched` loaded (OrbStack builds kyber in; Ubuntu 6.8 ships it as a module)

### Launch

#### Format

debug-snippet

#### Stem

A VM's network block device reports its scheduler below. Which one is
handling its requests?

#### Code

```
$ cat /sys/block/nbd0/queue/scheduler
none [mq-deadline] kyber
```

#### Options

- A) `none`, since the first name listed is always the one currently in use
- B) `kyber`, since the last name listed is the one most recently selected
- C) `mq-deadline`, the bracketed name, whatever its position in the list
- D) All three, with the kernel spreading requests across the schedulers

#### Answer

C

#### Why not

- A) Position is not the signal; `none` is listed first here and is
  inactive, because the brackets sit elsewhere.
- B) Nothing records selection history in the list.
- D) One queue has one elevator at a time.

