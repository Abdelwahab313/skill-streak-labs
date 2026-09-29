---
lesson: linux-L4-01-page-cache-writeback
title: "Page cache & writeback internals"
skill: linux
track: memory
level: L4
status: verified
version-pin: "Linux kernel 6.x"
question-count: 23
schema: 2
updated: 2026-09-25
---

## linux-L4-01-page-cache-writeback-q01

```yaml
id: linux-L4-01-page-cache-writeback-q01
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "The early starter"
intent: [learn, refresh]
format: mcq
difficulty: 4
tags: [dirty-background-ratio, writeback, flusher]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when the amount of dirty page-cache memory crosses
`vm.dirty_background_ratio`?

### Options

- A) Writers generating dirty pages pause until the share falls back under it
- B) Flusher threads start writing back in the background; writers carry on
- C) New buffered writes fail with EAGAIN until writeback clears the backlog
- D) Every dirty page is flushed synchronously at once, like an implicit sync

### Answer

B

### Why

`dirty_background_ratio` is the *background* threshold: per the docs, at this
percentage of available memory the background kernel flusher threads start
writeback. It sits deliberately below `dirty_ratio` so I/O begins early,
while writers are still unthrottled.

### Why not

- A) Writer throttling belongs to the higher `dirty_ratio` threshold.
- C) Buffered writes do not fail on dirty thresholds; they slow down.
- D) Background writeback is incremental, not a stop-the-world flush.

### Handle

Background threshold wakes flushers; writers keep going.

## linux-L4-01-page-cache-writeback-q02

```yaml
id: linux-L4-01-page-cache-writeback-q02
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Make the culprit pay"
intent: [learn, polish]
format: critique
difficulty: 4
tags: [dirty-ratio, throttling, writeback]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

A fast writer on a slow disk suddenly sees its `write()` calls crawl. Three
teammates explain what `vm.dirty_ratio` did; which explanation is wrong?

### Explanations

- A) "Past `dirty_ratio`, a process generating writes is made to write out
  dirty data itself, so its own `write()` calls slow to device speed."
- B) "The threshold keeps one fast writer from turning all of RAM into an
  unflushed backlog: the cost lands on the process creating the dirt."
- C) "Past `dirty_ratio`, new writes bypass the page cache and go straight
  to the disk, exactly as if the file were opened with `O_DIRECT`."

### Answer

C

### Why

Per the docs, at `dirty_ratio` "a process generating disk writes will itself
start writing out dirty data". The writes stay buffered; the writer is
throttled and pays the flushing cost in line. Nothing switches to direct
I/O.

### Handle

At dirty_ratio the writer is throttled, still buffered.

### Launch

#### Format

mcq

#### Stem

A fast writer on a slow disk suddenly sees its `write()` calls crawl. Which
teammate's explanation of what `vm.dirty_ratio` did is wrong?

#### Options

- A) Past `dirty_ratio`, new writes bypass the page cache and go straight to disk, as if opened with `O_DIRECT`
- B) Past `dirty_ratio`, the process generating writes must write out dirty data itself, so `write()` slows
- C) The threshold stops one fast writer turning all of RAM into unflushed backlog; the writer pays the cost
- D) The limit is a share of free plus reclaimable memory, so less of that means throttling at a smaller backlog

#### Answer

A

#### Why not

- B) Correct: per the docs, at `dirty_ratio` a process generating disk writes
  "will itself start writing out dirty data".
- C) Correct: throttling the dirtying process is what bounds the backlog, so
  the cost lands on the process creating the dirt.
- D) Correct: the docs define the ratio against total available memory that
  contains free and reclaimable pages, which is not total system memory.

## linux-L4-01-page-cache-writeback-q03

```yaml
id: linux-L4-01-page-cache-writeback-q03
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Thirty seconds in centiseconds"
intent: [refresh]
format: cloze-config
difficulty: 4
tags: [dirty-expire, writeback-timing, sysctl-config]
source: https://github.com/torvalds/linux/blob/v6.8/mm/page-writeback.c
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl file so dirty data becomes eligible for writeback once
it has been dirty for 30 seconds (the kernel default).

### Config

```
# /etc/sysctl.d/70-writeback.conf
vm.dirty_expire_centisecs = ____
```

### Answer

`3000`

### Why

The knob is in hundredths of a second: 3000 centisecs = 30 s. Data dirty
longer than this is written out on the flusher threads' next wakeup (every
`dirty_writeback_centisecs`, default 500 = 5 s) — so even a lightly dirty
system bounds its unwritten-data window.

### Handle

Centiseconds: multiply seconds by one hundred.

### Verified-output

```
# printf "vm.dirty_expire_centisecs = 3000\n" > /tmp/70-writeback.conf; sysctl -p /tmp/70-writeback.conf
vm.dirty_expire_centisecs = 3000
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), procps-ng 4.0.4

## linux-L4-01-page-cache-writeback-q04

```yaml
id: linux-L4-01-page-cache-writeback-q04
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Bytes evicts the ratio"
intent: [refresh, polish]
format: trace-state
difficulty: 4
trap: true
tags: [dirty-bytes, sysctl-interaction]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Trace the pair of background-writeback knobs through these writes. What does
the `?` cell hold?

### Code

```
V=/proc/sys/vm
echo "ratio=$(cat $V/dirty_background_ratio) bytes=$(cat $V/dirty_background_bytes)"
echo 268435456 > $V/dirty_background_bytes
echo "ratio=$(cat $V/dirty_background_ratio) bytes=$(cat $V/dirty_background_bytes)"
echo 5 > $V/dirty_background_ratio
echo "ratio=$(cat $V/dirty_background_ratio) bytes=$(cat $V/dirty_background_bytes)"
```

### Frames

| step | write | dirty_background_ratio | dirty_background_bytes |
| --- | --- | :---: | :---: |
| 1 | (initial) | 10 | 0 |
| 2 | `bytes = 268435456` | ? | 268435456 |
| 3 | `ratio = 5` | 5 | 0 |

### Answer

`0`

### Why

The docs define each `*_bytes` knob as the counterpart of its `*_ratio` twin:
only one may be in effect, and writing one makes the other read 0. Byte
values exist because on large-RAM machines even 1% is gigabytes of latent
dirty data.

### Handle

Write bytes and the ratio reads zero, and back.

### Verified-output

```
ratio=10 bytes=0
ratio=0 bytes=268435456
ratio=5 bytes=0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64)

### Launch

#### Format

predict-output

#### Stem

The first `echo` printed `ratio=10 bytes=0`. What do the second and third
`echo` lines print?

#### Code

```
V=/proc/sys/vm
echo "ratio=$(cat $V/dirty_background_ratio) bytes=$(cat $V/dirty_background_bytes)"
echo 268435456 > $V/dirty_background_bytes
echo "ratio=$(cat $V/dirty_background_ratio) bytes=$(cat $V/dirty_background_bytes)"
echo 5 > $V/dirty_background_ratio
echo "ratio=$(cat $V/dirty_background_ratio) bytes=$(cat $V/dirty_background_bytes)"
```

#### Options

- A) `ratio=10 bytes=268435456`, then `ratio=5 bytes=268435456`
- B) `ratio=0 bytes=268435456`, then `ratio=0 bytes=268435456`
- C) `ratio=0 bytes=268435456`, then `ratio=5 bytes=0`
- D) `ratio=10 bytes=0`, then `ratio=5 bytes=0`

#### Answer

C

#### Why not

- A) Both knobs are not stored side by side with the lower one winning: the
  docs allow only one of the pair, and the other reads 0.
- B) Once the bytes knob is set, writing the ratio is not refused; it takes
  over and zeroes the bytes knob in turn.
- D) The bytes write is not refused while a ratio is set; it is taken into
  account immediately and the ratio reads 0.

## linux-L4-01-page-cache-writeback-q05

```yaml
id: linux-L4-01-page-cache-writeback-q05
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Benchmarking your RAM"
intent: [learn, refresh]
format: read-the-output
difficulty: 4
trap: true
tags: [dd, fdatasync, write-caching]
source: https://man7.org/linux/man-pages/man1/dd.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

The same 64 MiB is written twice to a disk capped at 5 MB/s. What explains
the gap between the two reports?

### Output

```
$ dd if=/dev/zero of=/mnt/f bs=1M count=64
64+0 records in
64+0 records out
67108864 bytes (67 MB, 64 MiB) copied, 1.91076 s, 35.1 MB/s
$ dd if=/dev/zero of=/mnt/f bs=1M count=64 conv=fdatasync
64+0 records in
64+0 records out
67108864 bytes (67 MB, 64 MiB) copied, 14.4853 s, 4.6 MB/s
```

### Options

- A) The second run queued behind the first run's leftover dirty backlog
- B) `conv=fdatasync` turns off the drive's write cache the first run used
- C) The device throttled after its first burst; the flag is a coincidence
- D) The first run only filled the page cache; the second timed the flush

### Answer

D

### Why

Buffered writes complete into RAM, so plain `dd` exits while its data is
still dirty and times memory bandwidth. `conv=fdatasync` makes dd call
`fdatasync` before it exits, so the clock includes device writeback — 4.6
MB/s against a 5 MB/s cap is the honest number.

### Why not

- A) The first run's backlog was flushed before the second run started.
- B) The flag adds a flush call; it does not reconfigure the device.
- C) The cap is constant; the gap follows the flag, not the order.

### Handle

Without a sync, dd measures memory, not the disk.

### Verified-output

```
$ dd if=/dev/zero of=/mnt/f bs=1M count=64
64+0 records in
64+0 records out
67108864 bytes (67 MB, 64 MiB) copied, 1.91076 s, 35.1 MB/s
$ grep -E "^(Dirty|Writeback):" /proc/meminfo; sync
Dirty:             65536 kB
Writeback:             0 kB
$ dd if=/dev/zero of=/mnt/f bs=1M count=64 conv=fdatasync
64+0 records in
64+0 records out
67108864 bytes (67 MB, 64 MiB) copied, 14.4853 s, 4.6 MB/s
```

QEMU guest (TCG): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 on virtio-blk throttled to 5 MB/s writes, GNU coreutils 9.4

### Launch

#### Format

debug-snippet

#### Stem

The same 64 MiB is written twice to a disk capped at 5 MB/s. What explains
the gap between the two reports?

#### Code

```
$ dd if=/dev/zero of=/mnt/f bs=1M count=64
64+0 records in
64+0 records out
67108864 bytes (67 MB, 64 MiB) copied, 1.91076 s, 35.1 MB/s
$ dd if=/dev/zero of=/mnt/f bs=1M count=64 conv=fdatasync
64+0 records in
64+0 records out
67108864 bytes (67 MB, 64 MiB) copied, 14.4853 s, 4.6 MB/s
```

#### Options

- A) The second run queued behind the first run's leftover dirty backlog
- B) `conv=fdatasync` turns off the drive's write cache the first run used
- C) The device throttled after its first burst; the flag is a coincidence
- D) The first run only filled the page cache; the second timed the flush

#### Answer

D

#### Why not

- A) The first run's backlog was flushed before the second run started.
- B) The flag adds a flush call; it does not reconfigure the device.
- C) The cap is constant; the gap follows the flag, not the order.

## linux-L4-01-page-cache-writeback-q06

```yaml
id: linux-L4-01-page-cache-writeback-q06
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "What zero promises"
intent: [refresh, polish]
format: mcq
difficulty: 5
tags: [fsync, durability, crash-safety]
source: https://man7.org/linux/man-pages/man2/fsync.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

`fsync(fd)` returns 0. What has the kernel guaranteed at that point?

### Options

- A) The file's dirty pages sit in the driver's queue, to complete in order
- B) The file's data, and every other file's earlier dirty data, are stable
- C) The file's data and its inode metadata reached the storage device
- D) The data is durable only on `sync` mounts; elsewhere it is best-effort

### Answer

C

### Why

Per fsync(2), the call transfers all modified in-core data and metadata of
the file to the storage device "so that all changed information can be
retrieved even if the system crashes or is rebooted", including flushing the
device's own write cache where present. The file's directory entry is not
covered; that needs an `fsync` on the directory. That is the durability
primitive databases build on.

### Why not

- A) "In the queue" is exactly what fsync must go *beyond* — volatile queues
  die with the power.
- B) fsync is per-file; other files' dirty data is not covered.
- D) The guarantee holds on normally mounted filesystems; `sync` mounts
  change when writes flush, not what fsync means.

### Handle

fsync is per-file durability, device cache included.

## linux-L4-01-page-cache-writeback-q07

```yaml
id: linux-L4-01-page-cache-writeback-q07
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Direct is not durable"
intent: [learn, polish]
format: mcq
difficulty: 5
trap: true
tags: [o-direct, durability, page-cache-bypass]
source: https://man7.org/linux/man-pages/man2/open.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

A storage engine opens its data files with `O_DIRECT` "so writes hit disk
immediately" and drops its fsync calls. What did the engineers get wrong?

### Options

- A) Nothing: direct writes reach stable media by definition, so fsync was redundant
- B) `O_DIRECT` is only a hint recent kernels ignore; writes still use the cache
- C) `O_DIRECT` works on raw block devices only and is dropped on filesystems
- D) It bypasses the page cache but not the device cache, so fsync is still needed

### Answer

D

### Why

open(2) is explicit: "The O_DIRECT flag on its own makes an effort to
transfer data synchronously, but does not give the guarantees of the O_SYNC
flag that data and necessary metadata are transferred." Cache bypass is an I/O-path
property; durability needs fsync/fdatasync or O_SYNC — real engines use
O_DIRECT *plus* fsync.

### Why not

- A) Bypassing the *page* cache says nothing about the *device* cache or
  file metadata (size, allocation).
- B) The flag is honored (with alignment requirements), not ignored.
- C) O_DIRECT is supported by major filesystems, not just raw devices.

### Handle

O_DIRECT skips the page cache, not the need for fsync.

## linux-L4-01-page-cache-writeback-q08

```yaml
id: linux-L4-01-page-cache-writeback-q08
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "In flight right now"
intent: [refresh]
format: fill-blank
difficulty: 4
tags: [proc-meminfo, writeback]
source: https://docs.kernel.org/filesystems/proc.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to also show the memory being actively written to disk at
this instant (as opposed to merely dirty).

### Code

```
$ grep -E '^(Dirty|____)' /proc/meminfo
Dirty:            229152 kB
```

### Answer

`Writeback` (accepted: `Writeback:`)

### Why

`Dirty` is modified data waiting for writeback; `Writeback` is the slice in
flight to the device right now. A large steady `Dirty` with tiny `Writeback`
means flushing is lazy or the thresholds are far away; `Dirty` high *and*
`Writeback` pegged means the device cannot keep up.

### Handle

Dirty is the queue; Writeback is what is moving.

### Verified-output

```
# dd if=/dev/zero of=/mnt/f bs=1M count=256
256+0 records in
256+0 records out
268435456 bytes (268 MB, 256 MiB) copied, 5.44513 s, 49.3 MB/s
# grep -E "^(Dirty|Writeback):" /proc/meminfo
Dirty:            229152 kB
Writeback:         29776 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 on virtio-blk throttled to 20 MB/s

## linux-L4-01-page-cache-writeback-q09

```yaml
id: linux-L4-01-page-cache-writeback-q09
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Second run, no disk"
intent: [learn, refresh]
format: read-the-output
difficulty: 4
tags: [page-faults, major-minor, mmap]
source: https://man7.org/linux/man-pages/man2/getrusage.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

A static binary on disk runs twice right after the caches were dropped. Why
does the second run show no major faults?

### Output

```
$ /usr/bin/time -f "maj=%F min=%R" /mnt/busybox true
maj=11 min=42
$ /usr/bin/time -f "maj=%F min=%R" /mnt/busybox true
maj=0 min=47
```

### Options

- A) Major faults are charged once per binary per boot, whatever the cache holds
- B) The binary is now in the page cache, so its faults map pages without I/O
- C) The second process inherited the first one's page tables and mappings
- D) The kernel prefetched the whole binary after the first run finished

### Answer

B

### Why

A major fault needs disk I/O to bring the page in; a minor fault maps a page
already in memory. The first run read the executable's pages from disk
through its mapping; the second still faults to build its own page tables,
but every page is a cache hit — minor, not major.

### Why not

- A) Major faults measure I/O need, not a fixed per-binary toll.
- C) Page tables are per-process and not inherited across `exec`.
- D) The pages are cached because the first run read them, not through a
  separate prefetch after exit.

### Handle

Major faults read disk; cached pages fault minor.

### Verified-output

```
# cp /bin/busybox /mnt/busybox; sync; echo 3 > /proc/sys/vm/drop_caches
$ /usr/bin/time -f "maj=%F min=%R" /mnt/busybox true
maj=11 min=42
$ /usr/bin/time -f "maj=%F min=%R" /mnt/busybox true
maj=0 min=47
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 on virtio-blk, GNU time 1.9

### Launch

#### Format

debug-snippet

#### Stem

A static binary on disk runs twice right after the caches were dropped. Why
does the second run show no major faults?

#### Code

```
$ /usr/bin/time -f "maj=%F min=%R" /mnt/busybox true
maj=11 min=42
$ /usr/bin/time -f "maj=%F min=%R" /mnt/busybox true
maj=0 min=47
```

#### Options

- A) Major faults are charged once per binary per boot, whatever the cache holds
- B) The binary is now in the page cache, so its faults map pages without I/O
- C) The second process inherited the first one's page tables and mappings
- D) The kernel prefetched the whole binary after the first run finished

#### Answer

B

#### Why not

- A) Major faults measure I/O need, not a fixed per-binary toll.
- C) Page tables are per-process and not inherited across `exec`.
- D) The pages are cached because the first run read them, not through a
  separate prefetch after exit.

## linux-L4-01-page-cache-writeback-q10

```yaml
id: linux-L4-01-page-cache-writeback-q10
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Deferred, not deleted"
intent: [polish]
format: what-breaks
difficulty: 5
tags: [dirty-ratio, latency, writeback-storms]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a 256 GiB machine, an admin raises `vm.dirty_ratio` to 60 "so writes
never block". The workload periodically calls `fsync` on its log segments.
What breaks?

### Scenario

Storage is a single SATA SSD (~500 MB/s). Default
`dirty_background_ratio` = 10 was left in place.

### Options

- A) Reads slow down for good, since pinned dirty pages crowd out the working set
- B) The kernel caps dirty memory at 32 GiB anyway, so the change does nothing
- C) Allocations fail past half of RAM, as dirty pages count toward CommitLimit
- D) A huge dirty backlog builds; each fsync then waits on minutes of flushing

### Answer

D

### Why

Percentage thresholds scale with RAM: 60% of the free and reclaimable part
of 256 GiB is a colossal latent backlog behind a 500 MB/s device — minutes of flushing. Deferring writeback
does not delete it; it concentrates it at the worst moment: the next fsync,
sync, or threshold crossing. Large-memory hosts use `dirty_bytes` /
`dirty_background_bytes` to bound the backlog in device-drain terms.

### Why not

- A) Dirty pages do occupy cache, but the acute failure is the flush storm,
  not steady read displacement.
- B) No such hard cap exists; that is why `_bytes` knobs matter.
- C) Dirty pages are reclaimable after writeback and unrelated to commit
  accounting.

### Handle

Size dirty limits by how fast the device drains.

## linux-L4-01-page-cache-writeback-q11

```yaml
id: linux-L4-01-page-cache-writeback-q11
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Before pulling the plug"
intent: [refresh]
format: command-recall
difficulty: 4
tags: [sync, writeback, cli]
source: https://man7.org/linux/man-pages/man1/sync.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Before pulling a host from the rack, which command forces all cached dirty
data (across all filesystems) to be written to persistent storage?

### Answer

`sync`

### Why

`sync(1)` asks the kernel to flush all pending filesystem writes; on Linux it
waits for completion before returning. Per-file variants exist (`sync FILE`,
`-d` for data only), but bare `sync` is the whole-system flush.

### Handle

Bare sync flushes every filesystem and waits.

### Verified-output

```
# dd if=/dev/zero of=/mnt/s bs=1M count=64 status=none; grep -E "^Dirty:" /proc/meminfo; sync; grep -E "^Dirty:" /proc/meminfo
Dirty:             65536 kB
Dirty:                 0 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), GNU coreutils 9.4

## linux-L4-01-page-cache-writeback-q12

```yaml
id: linux-L4-01-page-cache-writeback-q12
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Atomic, not durable"
intent: [learn, polish]
format: debug-snippet
difficulty: 5
tags: [fsync, rename, crash-safety]
source: https://man7.org/linux/man-pages/man2/fsync.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

This "atomic config update" sometimes leaves `app.conf` empty after a power
loss, although the rename was meant to make it safe. What is the bug?

### Code

```c
#include <fcntl.h>
#include <stdio.h>
#include <string.h>
#include <unistd.h>

int main(void) {
    const char *buf = "listen 8080\n"; size_t len = strlen(buf);
    int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    write(fd, buf, len);
    close(fd);
    rename("app.conf.tmp", "app.conf");   /* atomic replace */
    return 0;
}
```

### Options

- A) `rename` within one directory is not atomic; `link` plus `unlink` is needed
- B) `O_TRUNC` empties the destination file at open time, not the temporary
- C) The data was never fsync'd, so the rename can be durable before the data
- D) `close` throws away unwritten cached data unless `fdatasync` ran first

### Answer

C

### Why

Rename gives *atomicity* (readers see old or new, never a mix), not
*durability ordering*: the metadata change can reach disk before the temp
file's data does. The safe sequence is write → `fsync(fd)` → rename →
`fsync` on the directory. The program runs cleanly every time — the bug only
shows after a crash.

### Why not

- A) Same-directory rename is exactly the atomic case POSIX guarantees.
- B) `O_TRUNC` truncates `app.conf.tmp`; the destination changes only at
  rename.
- D) `close` never discards written cache data; it just does not flush it.

### Handle

Rename is atomic; only fsync makes it durable.

### Verified-output

```
$ ./unsafe && cat app.conf
listen 8080
```

docker ubuntu:24.04, gcc 13.3.0, kernel 7.0.14-orbstack (clean run; the defect needs a power loss to show)

## linux-L4-01-page-cache-writeback-q13

```yaml
id: linux-L4-01-page-cache-writeback-q13
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Stopwatch stopped early"
intent: [polish]
format: tap-line
difficulty: 4
trap: true
tags: [benchmarking, sync, write-caching]
source: https://man7.org/linux/man-pages/man1/sync.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

This disk benchmark reports 32 MB/s on a disk capped at 5 MB/s. Tap the line
that runs too late for the number to mean disk speed.

### Code

```
#!/bin/bash
start=$(date +%s)
dd if=/dev/zero of=/mnt/t bs=1M count=64 status=none
end=$(date +%s)
sync
echo "write speed: $(( 64 / (end - start + 1) )) MB/s"
```

### Bug

the flush happens after the clock has stopped

### Answer

5

### Why

`dd` returns once 64 MiB sits dirty in the page cache; the clock stops on
line 4 and only then does `sync` push the data to the device. Moving `sync`
above line 4 puts the flush inside the timed window — 4 MB/s in the fixed
run.

### Why not

- Line 3: `dd` without a sync flag is fine if something flushes before the
  clock stops.
- Line 6: the `+ 1` guards against division by zero; it skews by at most a
  second, not 8x.

### Handle

Stop the clock after the data reaches the disk.

### Verified-output

```
$ bash /tmp/bench.sh
write speed: 32 MB/s
$ sed -i "3a sync" /tmp/bench.sh; sed -i "6d" /tmp/bench.sh; bash /tmp/bench.sh
write speed: 4 MB/s
```

QEMU guest (TCG): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 on virtio-blk throttled to 5 MB/s writes

### Launch

#### Format

debug-snippet

#### Stem

This disk benchmark reports 32 MB/s on a disk capped at 5 MB/s. What is the
bug?

#### Code

```
#!/bin/bash
start=$(date +%s)
dd if=/dev/zero of=/mnt/t bs=1M count=64 status=none
end=$(date +%s)
sync
echo "write speed: $(( 64 / (end - start + 1) )) MB/s"
```

#### Options

- A) Line 2: `date +%s` has one-second resolution, too coarse to time a 64 MiB write
- B) Line 3: `dd` needs `oflag=direct`, because a buffered write cannot be timed at all
- C) Line 6: the `+ 1` in the divisor inflates the figure, turning 5 MB/s into 32
- D) Line 5: `sync` runs after line 4 stops the clock, so no device write is timed

#### Answer

D

#### Why not

- A) At disk speed the write takes over ten seconds; the fixed script, with
  the same clock, reports 4 MB/s.
- B) A buffered write times fine once a flush sits inside the timed window;
  moving `sync` alone fixes it.
- C) Adding 1 to the divisor lowers the figure, by at most a second's worth;
  it cannot produce an 8x overstatement.

## linux-L4-01-page-cache-writeback-q14

```yaml
id: linux-L4-01-page-cache-writeback-q14
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "A third of a second"
intent: [polish]
format: min-edit
difficulty: 4
tags: [dirty-expire, sysctl-config, units]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

The tuning ticket said "expire dirty data after 30 seconds". The file applied
cleanly, yet data now expires after 0.3 s. Fix it with one edit.

### Code

```
# cat /tmp/70-writeback.conf
vm.dirty_expire_centisecs = 30
# sysctl -p /tmp/70-writeback.conf
vm.dirty_expire_centisecs = 30
```

### Expected

```
# sysctl -p /tmp/70-writeback.conf
vm.dirty_expire_centisecs = 3000
```

### Answer

`vm.dirty_expire_centisecs = 3000`

### Why

The unit is hundredths of a second, so 30 means 0.3 s: every dirty page
becomes eligible for writeback almost at once, turning the page cache into a
near write-through cache and multiplying small writes. sysctl accepts the
value silently because it is in range.

### Handle

Centisecs: 30 seconds is 3000, not 30.

### Verified-output

```
# printf "vm.dirty_expire_centisecs = 30\n" > /tmp/70-writeback.conf; sysctl -p /tmp/70-writeback.conf
vm.dirty_expire_centisecs = 30
# printf "vm.dirty_expire_centisecs = 3000\n" > /tmp/70-writeback.conf; sysctl -p /tmp/70-writeback.conf
vm.dirty_expire_centisecs = 3000
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), procps-ng 4.0.4

### Launch

#### Format

fill-blank

#### Stem

The tuning ticket said "expire dirty data after 30 seconds". The file below
applied cleanly, yet data now expires after 0.3 s. Fill in the fixed value.

#### Code

```
# sysctl -p /tmp/70-writeback.conf      # as shipped
vm.dirty_expire_centisecs = 30
# cat /tmp/70-writeback.conf            # fixed
vm.dirty_expire_centisecs = ____
```

#### Answer

`3000`

## linux-L4-01-page-cache-writeback-q15

```yaml
id: linux-L4-01-page-cache-writeback-q15
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Replace it like you mean it"
intent: [learn, polish]
format: parsons
difficulty: 5
tags: [fsync, rename, crash-safety]
source: https://man7.org/linux/man-pages/man2/fsync.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

`dirfd` is already open on the config directory. Arrange the lines into a
config replace that survives power loss (error handling omitted).

### Lines

```
int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
write(fd, buf, len);
fsync(fd);
rename("app.conf.tmp", "app.conf");
fsync(dirfd);
```

### Decoys

- `sync_file_range(fd, 0, len, SYNC_FILE_RANGE_WRITE);` — the belief that
  starting writeback is the same as waiting for it to be durable

### Answer

in order

### Why

The data must be durable (`fsync(fd)`) before the rename publishes it, or a
crash can leave a durable name pointing at empty data. The rename is a
directory change, so the directory itself needs an `fsync` for the new name
to survive.

### Handle

Data durable, then rename, then fsync the directory.

### Verified-output

```
$ ./durable && cat app.conf
fsync(fd) and fsync(dirfd) returned; app.conf replaced
listen 8080
```

docker ubuntu:24.04, gcc 13.3.0, kernel 7.0.14-orbstack (the same sequence compiled with a status line)

### Launch

#### Format

order-steps

#### Stem

`dirfd` is already open on the config directory. Order the calls into a
config replace that survives power loss (error handling omitted).

#### Steps

- A) `fsync(fd);`
- B) `rename("app.conf.tmp", "app.conf");`
- C) `int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);`
- D) `fsync(dirfd);`
- E) `write(fd, buf, len);`

#### Answer

C, E, A, B, D

## linux-L4-01-page-cache-writeback-q16

```yaml
id: linux-L4-01-page-cache-writeback-q16
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Hitting the dirty ceiling"
intent: [learn, polish]
format: make-it-break
difficulty: 4
tags: [dirty-bytes, throttling, writeback]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

On a disk capped at 5 MB/s, dirty memory is limited in bytes as below. Find
a write size whose buffered `dd` crawls near device speed.

### Code

```
echo 8388608 > /proc/sys/vm/dirty_background_bytes   # 8 MiB
echo 16777216 > /proc/sys/vm/dirty_bytes             # 16 MiB
dd if=/dev/zero of=/mnt/h bs=1M count="$N"
```

### Goal

Choose `N` so the buffered write reports under 10 MB/s instead of memory
speed (35+ MB/s here).

### Answer

Any `N` of 48 or more — well past the 16 MiB dirty limit, so most of the
write happens under throttling. Examples: `48`, `96`, `256`. Sizes of 8 or
less stay under the limit and finish at memory speed.

### Why

Below `dirty_bytes` a buffered write only fills the page cache. Once dirty
memory reaches the limit, the writer is throttled to the device's drain
rate, so a write several times larger than the limit spends most of its time
at disk speed.

### Handle

Past dirty_bytes, buffered writes run at disk speed.

### Verified-output

```
# echo 8388608 > /proc/sys/vm/dirty_background_bytes; echo 16777216 > /proc/sys/vm/dirty_bytes
# for c in 4 8 48 96; do echo "-- count=$c"; dd if=/dev/zero of=/mnt/h bs=1M count=$c 2>&1 | tail -1; sync; rm /mnt/h; sync; done
-- count=4
4194304 bytes (4.2 MB, 4.0 MiB) copied, 0.107174 s, 39.1 MB/s
-- count=8
8388608 bytes (8.4 MB, 8.0 MiB) copied, 0.177071 s, 47.4 MB/s
-- count=48
50331648 bytes (50 MB, 48 MiB) copied, 7.46485 s, 6.7 MB/s
-- count=96
100663296 bytes (101 MB, 96 MiB) copied, 16.9209 s, 5.9 MB/s
```

QEMU guest (TCG): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 on virtio-blk throttled to 5 MB/s writes

### Launch

#### Format

mcq

#### Stem

On a disk capped at 5 MB/s, with `dirty_background_bytes` = 8 MiB and
`dirty_bytes` = 16 MiB, a buffered `dd bs=1M count=N` otherwise runs at 35+
MB/s. Which choice makes it report under 10 MB/s?

#### Options

- A) `N=8`: filling dirty memory up to the background limit stalls the writer there
- B) `N=48`: three times the dirty limit, so most of the write runs throttled
- C) `N=4`: below the background limit no flusher runs, so dd writes through
- D) No N: without a sync flag, buffered dd returns once the data is in RAM

#### Answer

B

#### Why not

- A) The background limit wakes the flushers and leaves the writer alone;
  `count=8` ran at 47.4 MB/s.
- C) Below both limits the data just sits dirty in the page cache;
  `count=4` ran at 39.1 MB/s.
- D) That holds only under `dirty_bytes`; past it the writer is throttled,
  and `count=48` fell to 6.7 MB/s.

## linux-L4-01-page-cache-writeback-q17

```yaml
id: linux-L4-01-page-cache-writeback-q17
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "A thousand bytes too honest"
intent: [refresh, polish]
format: read-the-output
difficulty: 4
trap: true
tags: [o-direct, alignment, dd]
source: https://man7.org/linux/man-pages/man2/open.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate tests direct I/O on ext4 and gets the first result below. What
does it tell you?

### Output

```
$ dd if=/dev/zero of=/mnt/o bs=1000 count=1 oflag=direct
dd: error writing '/mnt/o': Invalid argument
1+0 records in
0+0 records out
0 bytes copied, 0.00878242 s, 0.0 kB/s
$ dd if=/dev/zero of=/mnt/o bs=4096 count=1 oflag=direct
1+0 records in
1+0 records out
4096 bytes (4.1 kB, 4.0 KiB) copied, 0.00587894 s, 697 kB/s
```

### Options

- A) ext4 refuses `O_DIRECT` outright, so the 4096 case merely fell back
- B) The disk is read-only to direct I/O until the page cache is dropped
- C) `O_DIRECT` needs block-aligned sizes; 1000 bytes breaks the rule
- D) `oflag=direct` needs root, and the first command ran as another user

### Answer

C

### Why

open(2) documents that `O_DIRECT` may impose alignment restrictions on the
length and address of user buffers and the file offset; misaligned transfers
either fail with EINVAL — as on ext4 here — or fall back to buffered I/O,
depending on the filesystem. Buffered I/O hides that requirement, which is why code
that switches to direct I/O breaks on odd-sized writes.

### Why not

- A) The aligned 4096-byte direct write succeeded; there is no fallback.
- B) Nothing about the cache state is involved; only the size changed.
- D) Both ran as the same user; permission errors read EACCES/EPERM.

### Handle

Direct I/O wants aligned sizes; buffered I/O forgives.

### Verified-output

```
$ dd if=/dev/zero of=/mnt/o bs=1000 count=1 oflag=direct; echo "rc=$?"
dd: error writing '/mnt/o': Invalid argument
1+0 records in
0+0 records out
0 bytes copied, 0.00878242 s, 0.0 kB/s
rc=1
$ dd if=/dev/zero of=/mnt/o bs=4096 count=1 oflag=direct; echo "rc=$?"
1+0 records in
1+0 records out
4096 bytes (4.1 kB, 4.0 KiB) copied, 0.00587894 s, 697 kB/s
rc=0
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 (4 KiB blocks) on virtio-blk, GNU coreutils 9.4

### Launch

#### Format

debug-snippet

#### Stem

A teammate tests direct I/O on ext4 and gets the first result below. What
does it tell you?

#### Code

```
$ dd if=/dev/zero of=/mnt/o bs=1000 count=1 oflag=direct
dd: error writing '/mnt/o': Invalid argument
1+0 records in
0+0 records out
0 bytes copied, 0.00878242 s, 0.0 kB/s
$ dd if=/dev/zero of=/mnt/o bs=4096 count=1 oflag=direct
1+0 records in
1+0 records out
4096 bytes (4.1 kB, 4.0 KiB) copied, 0.00587894 s, 697 kB/s
```

#### Options

- A) ext4 refuses `O_DIRECT` outright, so the 4096 case merely fell back
- B) The disk is read-only to direct I/O until the page cache is dropped
- C) `O_DIRECT` needs block-aligned sizes; 1000 bytes breaks the rule
- D) `oflag=direct` needs root, and the first command ran as another user

#### Answer

C

#### Why not

- A) The aligned 4096-byte direct write succeeded; there is no fallback.
- B) Nothing about the cache state is involved; only the size changed.
- D) Both ran as the same user; permission errors read EACCES/EPERM.

## linux-L4-01-page-cache-writeback-q18

```yaml
id: linux-L4-01-page-cache-writeback-q18
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Rename is atomic, they said"
intent: [polish]
format: review-diff
difficulty: 5
tags: [fsync, rename, crash-safety]
source: https://man7.org/linux/man-pages/man2/fsync.2.html
last-verified: 2026-09-26
status: verified
```

### Stem

The PR title is "perf: drop the fsync, rename is already atomic". Which line
do you block, with which comment?

### Diff

```diff
--- a/src/config_store.c
+++ b/src/config_store.c
@@ -40,7 +40,6 @@ int save_config(const char *buf, size_t len)
     int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
     if (write(fd, buf, len) != (ssize_t)len) return -1;
-    if (fsync(fd) != 0) return -1;
     close(fd);
     if (rename("app.conf.tmp", "app.conf") != 0) return -1;
     return fsync(dirfd);
```

### Comments

- A) `close` can report a deferred write error; its return value should be
  checked now that nothing else will surface I/O failures
- B) Without the fsync the rename can reach disk before the data does, so a
  crash leaves app.conf present but empty or truncated
- C) The temp file's fixed name collides when two processes save at once;
  use mkstemp or include the PID in the temporary name
- D) fsync on the directory is now redundant as well and can go in this PR,
  since the rename no longer needs ordering against data

### Answer

line 6, B

### Why

Atomic rename guarantees readers never see a half-written file, but not that
the new file's data is on disk when its name is. Removing `fsync(fd)` lets
the metadata change land first; after a power loss the name survives with
missing data — the exact failure the pattern exists to prevent.

### Why not

- A) A real hardening point, but it does not name what this change breaks.
- C) A separate concurrency concern that predates this diff.
- D) Wrong direction: the directory fsync makes the rename durable and must
  stay.

### Handle

Atomic visibility is not durable ordering.

### Launch

#### Format

debug-snippet

#### Stem

The PR title is "perf: drop the fsync, rename is already atomic". Which review
comment names the risk you block it on?

#### Code

```diff
--- a/src/config_store.c
+++ b/src/config_store.c
@@ -40,7 +40,6 @@ int save_config(const char *buf, size_t len)
     int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
     if (write(fd, buf, len) != (ssize_t)len) return -1;
-    if (fsync(fd) != 0) return -1;
     close(fd);
     if (rename("app.conf.tmp", "app.conf") != 0) return -1;
     return fsync(dirfd);
```

#### Options

- A) `close` can report a deferred write error; check its return value now that nothing else surfaces I/O failures
- B) Without the fsync the rename can reach disk before the data does, so a crash leaves app.conf empty or truncated
- C) The temp file's fixed name collides when two processes save at once; use mkstemp or put the PID in the name
- D) fsync on the directory is now redundant too and can go in this PR, since the rename no longer needs ordering

#### Answer

B

#### Why not

- A) A real hardening point, but it does not name what this change breaks.
- C) A separate concurrency concern that predates this diff.
- D) Wrong direction: the directory fsync makes the rename durable and must
  stay.

## linux-L4-01-page-cache-writeback-q19

```yaml
id: linux-L4-01-page-cache-writeback-q19
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Last write wins the pair"
intent: [refresh, polish]
format: review-diff
difficulty: 4
tags: [dirty-bytes, dirty-ratio, sysctl-config]
source: https://docs.kernel.org/admin-guide/sysctl/vm.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR bounds dirty data on 512 GiB database hosts. Which line do you block,
with which comment?

### Diff

```diff
--- a/sysctl.d/70-writeback.conf
+++ b/sysctl.d/70-writeback.conf
@@ -1,2 +1,4 @@
 # db hosts: 512 GiB RAM, NVMe ~2 GB/s
 vm.dirty_background_bytes = 268435456
+vm.dirty_bytes = 1073741824
+vm.dirty_ratio = 10
```

### Comments

- A) Written after dirty_bytes, dirty_ratio zeroes it: the limit becomes
  10% of available memory, up to 51 GiB dirty instead of 1 GiB
- B) dirty_bytes must be at least four times dirty_background_bytes, or
  sysctl rejects the value with an invalid-argument error at boot
- C) 1 GiB is too small for NVMe at 2 GB/s; writers would be throttled
  every half second and throughput would fall by half or more
- D) dirty_background_bytes should be expressed as a ratio as well, so
  that both of the thresholds scale when RAM is added to the hosts

### Answer

line 7, A

### Why

Each `_bytes` knob and its `_ratio` twin are mutually exclusive: writing one
makes the other read 0, and sysctl applies the file top to bottom. The last
line silently replaces the 1 GiB byte limit with 10% of the free and
reclaimable part of 512 GiB — the
exact large-RAM backlog the PR set out to prevent.

### Why not

- B) No such ratio between the two knobs is enforced.
- C) Half a second of device drain as the ceiling is a reasonable bound, not
  a throughput collapse.
- D) Ratios are what large-memory hosts move away from.

### Handle

Pair knobs: whichever is written last wins.

### Launch

#### Format

debug-snippet

#### Stem

A PR bounds dirty data on 512 GiB database hosts. Which review comment names
the risk you block it on?

#### Code

```diff
--- a/sysctl.d/70-writeback.conf
+++ b/sysctl.d/70-writeback.conf
@@ -1,2 +1,4 @@
 # db hosts: 512 GiB RAM, NVMe ~2 GB/s
 vm.dirty_background_bytes = 268435456
+vm.dirty_bytes = 1073741824
+vm.dirty_ratio = 10
```

#### Options

- A) Written after dirty_bytes, dirty_ratio zeroes it: the limit becomes 10% of available memory, up to 51 GiB dirty
- B) dirty_bytes must be at least four times dirty_background_bytes, or sysctl rejects it with invalid argument at boot
- C) 1 GiB is too small for NVMe at 2 GB/s; writers would be throttled every half second and throughput would halve
- D) dirty_background_bytes should be a ratio as well, so that both thresholds scale when RAM is added to the hosts

#### Answer

A

#### Why not

- B) No such ratio between the two knobs is enforced.
- C) Half a second of device drain as the ceiling is a reasonable bound, not
  a throughput collapse.
- D) Ratios are what large-memory hosts move away from.

## linux-L4-01-page-cache-writeback-q20

```yaml
id: linux-L4-01-page-cache-writeback-q20
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "The backup that finished early"
intent: [learn, polish]
format: case-file
difficulty: 4
tags: [dirty-pages, sync, removable-media]
source: https://man7.org/linux/man-pages/man1/sync.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Work the incident step by step; each step builds on the one before.

### Scenario

A 128 MiB backup is copied to a slow external disk (5 MB/s). `dd` returns
fast, and a teammate unplugs the disk. The archive on it later reads back
truncated. What the terminal showed:

```
$ dd if=/dev/zero of=/mnt/backup.tar bs=1M count=128
128+0 records in
128+0 records out
134217728 bytes (134 MB, 128 MiB) copied, 2.678 s, 50.1 MB/s
$ grep -E "^(Dirty|Writeback):" /proc/meminfo
Dirty:            131072 kB
Writeback:             0 kB
```

### Step 1

#### Format

read-the-output

#### Stem

What does the meminfo line say about the backup when `dd` returned?

#### Options

- A) All 128 MiB was still dirty in RAM, not yet on the external disk
- B) The disk had it all; `Dirty` counts data it holds in its own cache
- C) Half of it was written; `Writeback` at 0 means the flushing had ended
- D) Nothing: `Dirty` is a system-wide total unrelated to this one file

#### Why not

- B) `Dirty` is kernel page-cache memory, not the device's cache.
- C) `Writeback` 0 means nothing was in flight — none had started.
- D) It is system-wide, but it jumped by exactly the file's 128 MiB.

### Step 2

#### Format

command-recall

#### Stem

Which command should have run before unplugging, to push the dirty data to
the disk and wait for it?

### Step 3

#### Format

mcq

#### Stem

That command took 26.5 s after `dd` reported 2.7 s. What does the gap show?

#### Options

- A) `sync` is slow on removable media and adds its own fixed delay
- B) The page cache spilled to swap first, and sync had to read it back
- C) The real write happened during `sync`: 128 MiB at the disk's 5 MB/s
- D) Two copies were written, since `dd` and `sync` both wrote the data

#### Why not

- A) sync has no fixed cost; it waits for exactly the dirty data.
- B) Dirty file pages are written to their file, never to swap.
- D) The data was written once, by writeback, during the sync.

### Answer

1: A
2: `sync` (accepted: `sync /mnt/backup.tar`, `umount /mnt`)
3: C

### Why

`dd` timed the copy into the page cache; the 128 MiB stayed dirty in RAM and
only reached the disk when `sync` forced writeback — 26.5 s at the disk's
real speed. Unplugging in between loses whatever was still dirty.

### Handle

dd returning is not the data landing; sync is.

### Verified-output

```
$ dd if=/dev/zero of=/mnt/backup.tar bs=1M count=128; grep -E "^(Dirty|Writeback):" /proc/meminfo; sleep 5; grep -E "^(Dirty|Writeback):" /proc/meminfo; time sync; grep -E "^(Dirty|Writeback):" /proc/meminfo
128+0 records in
128+0 records out
134217728 bytes (134 MB, 128 MiB) copied, 2.678 s, 50.1 MB/s
Dirty:            131072 kB
Writeback:             0 kB
Dirty:            131088 kB
Writeback:             0 kB

real	0m26.511s
user	0m0.023s
sys	0m0.635s
Dirty:                 0 kB
Writeback:             0 kB
```

QEMU guest (TCG): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 on virtio-blk throttled to 5 MB/s writes

### Launch

#### Format

debug-snippet

#### Stem

A 128 MiB backup went to a 5 MB/s external disk; `dd` returned fast, a
teammate unplugged the disk, and the archive reads back truncated. What does
the meminfo line say about the backup when `dd` returned?

#### Code

```
$ dd if=/dev/zero of=/mnt/backup.tar bs=1M count=128
128+0 records in
128+0 records out
134217728 bytes (134 MB, 128 MiB) copied, 2.678 s, 50.1 MB/s
$ grep -E "^(Dirty|Writeback):" /proc/meminfo
Dirty:            131072 kB
Writeback:             0 kB
```

#### Options

- A) All 128 MiB was still dirty in RAM, not yet on the external disk
- B) The disk had it all; `Dirty` counts data it holds in its own cache
- C) Half of it was written; `Writeback` at 0 means the flushing had ended
- D) Nothing: `Dirty` is a system-wide total unrelated to this one file

#### Answer

A

#### Why not

- B) `Dirty` is kernel page-cache memory, not the device's cache.
- C) `Writeback` 0 means nothing was in flight — none had started.
- D) It is system-wide, but it jumped by exactly the file's 128 MiB.

#### Why

`dd` timed the copy into the page cache: 131072 kB is exactly 128 MiB, all
still dirty in RAM, with nothing yet in flight. Only writeback (a `sync`,
which here took 26.5 s at the disk's real speed) puts it on the device;
unplugging first loses whatever was still dirty.

## linux-L4-01-page-cache-writeback-q21

```yaml
id: linux-L4-01-page-cache-writeback-q21
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Just this one file"
intent: [refresh]
format: command-recall
difficulty: 4
variant-of: linux-L4-01-page-cache-writeback-q11
tags: [sync, writeback, cli]
source: https://man7.org/linux/man-pages/man1/sync.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Which command flushes only `/mnt/s2`'s dirty data to disk, leaving the rest
of the system's writeback alone?

### Answer

`sync /mnt/s2` (accepted: `sync -d /mnt/s2` for data only)

### Why

Given file arguments, `sync(1)` syncs "only them" instead of every
filesystem; `-d` limits it to file data. Dirty memory fell from 65 MB to
24 kB here while other files were left alone.

### Handle

sync FILE fsyncs one file, not the world.

### Verified-output

```
# dd if=/dev/zero of=/mnt/s2 bs=1M count=64 status=none; grep -E "^Dirty:" /proc/meminfo; sync /mnt/s2; echo "rc=$?"; grep -E "^Dirty:" /proc/meminfo
Dirty:             65444 kB
rc=0
Dirty:                24 kB
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), GNU coreutils 9.4

## linux-L4-01-page-cache-writeback-q22

```yaml
id: linux-L4-01-page-cache-writeback-q22
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "How often the flusher wakes"
intent: [refresh]
format: cloze-config
difficulty: 4
variant-of: linux-L4-01-page-cache-writeback-q03
tags: [dirty-writeback, writeback-timing, sysctl-config]
source: https://github.com/torvalds/linux/blob/v6.8/mm/page-writeback.c
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the sysctl file so the flusher threads wake every 5 seconds (the
kernel default) to write out expired dirty data.

### Config

```
# /etc/sysctl.d/70-writeback.conf
vm.dirty_writeback_centisecs = ____
```

### Answer

`500`

### Why

Same hundredths-of-a-second unit: 500 = 5 s between flusher wakeups. Expiry
(`dirty_expire_centisecs`) decides *which* data is old enough; this interval
decides *how often* anyone checks.

### Handle

Writeback interval wakes the flushers; expiry picks the pages.

### Verified-output

```
$ cat /proc/sys/vm/dirty_writeback_centisecs
500
```

QEMU guest: Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), default settings

## linux-L4-01-page-cache-writeback-q23

```yaml
id: linux-L4-01-page-cache-writeback-q23
skill: linux
level: L4
lesson: linux-L4-01-page-cache-writeback
title: "Four times faster, allegedly"
intent: [refresh, polish]
format: read-the-output
difficulty: 4
variant-of: linux-L4-01-page-cache-writeback-q05
tags: [dd, fdatasync, write-caching]
source: https://man7.org/linux/man-pages/man1/dd.1.html
last-verified: 2026-09-26
status: verified
```

### Stem

Same test with 256 MiB on a disk capped at 20 MB/s. Which figure is the
disk's write speed?

### Output

```
$ dd if=/dev/zero of=/mnt/f bs=1M count=256
256+0 records in
256+0 records out
268435456 bytes (268 MB, 256 MiB) copied, 5.44513 s, 49.3 MB/s
$ dd if=/dev/zero of=/mnt/f bs=1M count=256 conv=fdatasync
256+0 records in
256+0 records out
268435456 bytes (268 MB, 256 MiB) copied, 19.8878 s, 13.5 MB/s
```

### Options

- A) 13.5 MB/s: only the run that waits for `fdatasync` includes the flush
- B) 49.3 MB/s: the first run is clean, and the flag only adds overhead
- C) Their average, about 31 MB/s, since both runs wrote the same data
- D) Neither: dd cannot measure a disk; a separate benchmark tool is needed

### Answer

A

### Why

The plain run returned with most of its 256 MiB still dirty in RAM (meminfo
showed 229152 kB dirty right after), so it timed memory. Only the
`fdatasync` run held the clock until the data was on the device.

### Why not

- B) The "overhead" is the actual write to the device.
- C) Averaging a memory copy with a disk write measures nothing.
- D) dd measures a disk well once it waits for the flush.

### Handle

Trust the dd that waited for the flush.

### Verified-output

```
$ dd if=/dev/zero of=/mnt/f bs=1M count=256
256+0 records in
256+0 records out
268435456 bytes (268 MB, 256 MiB) copied, 5.44513 s, 49.3 MB/s
$ grep -E "^(Dirty|Writeback):" /proc/meminfo; sync
Dirty:            229152 kB
Writeback:         29776 kB
$ dd if=/dev/zero of=/mnt/f bs=1M count=256 conv=fdatasync
256+0 records in
256+0 records out
268435456 bytes (268 MB, 256 MiB) copied, 19.8878 s, 13.5 MB/s
```

QEMU guest (TCG): Ubuntu 24.04 kernel 6.8.0-142-generic (arm64), ext4 on virtio-blk throttled to 20 MB/s writes

### Launch

#### Format

debug-snippet

#### Stem

The same 256 MiB is written twice to a disk capped at 20 MB/s. Which figure
is the disk's write speed?

#### Code

```
$ dd if=/dev/zero of=/mnt/f bs=1M count=256
256+0 records in
256+0 records out
268435456 bytes (268 MB, 256 MiB) copied, 5.44513 s, 49.3 MB/s
$ dd if=/dev/zero of=/mnt/f bs=1M count=256 conv=fdatasync
256+0 records in
256+0 records out
268435456 bytes (268 MB, 256 MiB) copied, 19.8878 s, 13.5 MB/s
```

#### Options

- A) 13.5 MB/s: only the run that waits for `fdatasync` includes the flush
- B) 49.3 MB/s: the first run is clean, and the flag only adds overhead
- C) Their average, about 31 MB/s, since both runs wrote the same data
- D) Neither: dd cannot measure a disk; a separate benchmark tool is needed

#### Answer

A

#### Why not

- B) The "overhead" is the actual write to the device.
- C) Averaging a memory copy with a disk write measures nothing.
- D) dd measures a disk well once it waits for the flush.
