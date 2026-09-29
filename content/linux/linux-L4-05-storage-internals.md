---
lesson: linux-L4-05-storage-internals
title: "Block layer & storage internals"
skill: linux
track: io-storage
level: L4
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-25
---

## linux-L4-05-storage-internals-q01

```yaml
id: linux-L4-05-storage-internals-q01
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: mcq
difficulty: 4
tags: [blk-mq, block-layer, scalability]
source: https://docs.kernel.org/block/blk-mq.html
last-verified: 2026-09-26
status: verified
title: A queue per CPU, mostly
intent: [learn, refresh]
```

### Stem

How does blk-mq avoid the lock contention that crippled the old
single-request-queue block layer on fast devices?

### Options

- A) It drops request queuing, and drivers take raw bios straight from the
  filesystem
- B) It swaps the queue for one global lock-free ring shared by every CPU
  at once
- C) Per-CPU software queues feed hardware dispatch queues, so CPUs rarely
  share locks
- D) It gives each device one kernel thread that serializes every
  submission

### Answer

C

### Why

The Multi-Queue Block IO doc describes the two-level design: software
staging queues allocated per CPU (or per node) where submission,
merging and scheduling happen locally, mapped onto hardware dispatch
queues that match the device's own queues. Cross-CPU synchronization drops
out of the common path — the property NVMe-class devices need.

### Why not

- A) Bios are still assembled into requests; staging is where merging and
  scheduling live.
- B) A single shared structure is exactly the bottleneck blk-mq was built
  to remove.
- D) A serializing thread would recreate the old single-queue behavior
  with extra context switches.

### Handle

blk-mq stages per CPU and dispatches per hardware queue.

## linux-L4-05-storage-internals-q02

```yaml
id: linux-L4-05-storage-internals-q02
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: predict-run
difficulty: 4
tags: [o-direct, alignment, dd]
source: https://man7.org/linux/man-pages/man2/open.2.html
last-verified: 2026-09-26
status: verified
title: A hundred bytes, direct
intent: [refresh, polish]
trap: true
```

### Stem

`/mnt/data` is ext4 on a device with 512-byte logical blocks. Type the
first line this prints.

### Code

```sh
dd if=/dev/zero of=/mnt/data/f.bin bs=100 count=1 oflag=direct
```

### Answer

`dd: error writing '/mnt/data/f.bin': Invalid argument`

### Why

open(2): since Linux 2.6.0, O_DIRECT I/O on block-device filesystems needs
the file offset, length and buffer address aligned to "the logical block
size of the block device (typically 512 bytes)". Direct I/O DMAs to and
from user pages and the device addresses whole logical blocks, so ext4's
iomap path (v6.8 `fs/iomap/direct-io.c`) rejects the 100-byte write with
EINVAL instead of padding it. dd then
reports `0+0 records out`.

### Handle

Direct I/O moves whole logical blocks or nothing.

### Deeper

How do you learn the alignment a file needs? `statx` with STATX_DIOALIGN
(Linux 6.1+), or `blockdev --getss` for the device's logical block size.

### Verified-output
```
$ blockdev --getss /dev/loop1
512
$ dd if=/dev/zero of=/mnt/data/f.bin bs=100 count=1 oflag=direct
dd: error writing '/mnt/data/f.bin': Invalid argument
1+0 records in
0+0 records out
0 bytes copied, 9.5628e-05 s, 0.0 kB/s
exit=1
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); ext4 on a loop-mounted 1 GiB image

### Launch

#### Format

predict-output

#### Stem

`/mnt/data` is ext4 on a device with 512-byte logical blocks. Which line
does this print first?

#### Code

```sh
dd if=/dev/zero of=/mnt/data/f.bin bs=100 count=1 oflag=direct
```

#### Options

- A) `dd: failed to open '/mnt/data/f.bin': Invalid argument`
- B) `dd: error writing '/mnt/data/f.bin': Input/output error`
- C) `dd: error writing '/mnt/data/f.bin': Invalid argument`
- D) `dd: error writing '/mnt/data/f.bin': Operation not supported`

#### Answer

C

#### Why not

- A) ext4 supports O_DIRECT, so the open succeeds; the alignment check
  runs on the write itself, and dd reports it as a write error.
- B) The misaligned request never reaches the device: the kernel
  rejects it before any I/O, so no device error is involved.
- D) Nothing about direct I/O is unsupported here; write(2) documents
  a misaligned O_DIRECT buffer, count or offset as EINVAL.

## linux-L4-05-storage-internals-q03

```yaml
id: linux-L4-05-storage-internals-q03
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: mcq
difficulty: 5
tags: [fsync, durability, write-cache]
source: https://man7.org/linux/man-pages/man2/fsync.2.html
last-verified: 2026-09-26
status: verified
title: Accepted is not durable
intent: [learn, refresh]
trap: true
```

### Stem

`write()` just returned success for a log record. What is required before
that record is guaranteed to survive an immediate power cut?

### Options

- A) Nothing more, since a successful `write()` means the record reached
  stable media
- B) Reopening the file with O_DIRECT, which makes each write durable when
  it completes
- C) Nothing on ext4, since the journal replays the record automatically
  after a crash
- D) An `fsync()`, pushing it out of the page cache and through the drive's
  own cache

### Answer

D

### Why

`write()` success means the kernel accepted the data (normally into the
page cache). fsync(2) transfers the data to the disk device and explicitly
"includes writing through or flushing a disk cache if present" — the
device-cache flush is the part people forget, and it is why fsync is the
durability boundary databases build on.

### Why not

- A) The core misconception; write() is a memory operation on the common
  path.
- B) open(2): O_DIRECT "does not give the guarantees of the O_SYNC flag";
  the drive's volatile cache can still hold the data.
- C) The journal protects filesystem *metadata consistency*; unfsynced
  application data is not its contract.

### Handle

write() hands data to the kernel; fsync() makes it durable.

## linux-L4-05-storage-internals-q04

```yaml
id: linux-L4-05-storage-internals-q04
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: what-breaks
difficulty: 5
tags: [write-barriers, ext4, power-loss]
source: https://docs.kernel.org/admin-guide/ext4.html
last-verified: 2026-09-26
status: verified
title: Latency bought with the journal
intent: [refresh, polish]
```

### Stem

Chasing latency, someone mounts a database host's ext4 volume with
`barrier=0`. The SSD has a volatile write cache and no power-loss
protection, and weeks later the rack loses power. What breaks?

### Scenario

```conf
/dev/nvme0n1p2  /var/lib/mysql  ext4  defaults,barrier=0  0  2
```

### Options

- A) Committed transactions can be lost or left inconsistent, as flush
  ordering is gone
- B) Nothing, because the drive flushes its cache on residual capacitor
  energy at power loss
- C) Only throughput changes, since journaling alone guarantees ordered
  persistence
- D) Nothing, because 6.x kernels ignore `barrier=0` and always send the
  flushes anyway

### Answer

A

### Why

The ext4 admin guide describes `barrier=0` as disabling write barriers in
the jbd code, which ensure the journal commit block reaches stable media
only after everything it commits. On a drive with a volatile cache the
blocks may then persist in any order, so a crash can leave a "committed"
transaction whose data never hit media. The doc's warning — safe only with
battery-backed caches — is the whole point.

### Why not

- B) Power-loss protection is an enterprise-drive feature; this drive
  explicitly lacks it.
- C) The journal's guarantees are themselves built *on* ordered cache
  flushes; remove the ordering and the guarantee goes with it.
- D) The option is honored; ext4 still allows turning barriers off for
  hardware that makes them redundant.

### Handle

Barriers order the journal; volatile caches break it without them.

## linux-L4-05-storage-internals-q05

```yaml
id: linux-L4-05-storage-internals-q05
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: critique
difficulty: 4
tags: [io-uring, async-io, syscall-overhead]
source: https://man7.org/linux/man-pages/man7/io_uring.7.html
last-verified: 2026-09-26
status: verified
title: Where io_uring's speed lives
intent: [refresh, polish]
```

### Stem

In a design review, three engineers explain why the new storage engine
uses io_uring instead of libaio. Which explanation is wrong?

### Explanations

- A) "The app writes SQEs into a submission ring it shares with the kernel
  and reads CQEs from a completion ring, so one `io_uring_enter` can cover
  a whole batch."
- B) "Every SQE is handed to a pool of kernel worker threads, one per
  request, and that thread pool is where the speed-up over libaio comes
  from."
- C) "With SQ polling, a kernel thread picks SQEs off the ring as they are
  added, so steady-state submission needs no system call at all."

### Answer

B

### Why

io_uring(7): the interface "gets its name from ring buffers which are
shared between user space and kernel space"; SQEs and CQEs move through
that shared memory, and with SQ polling "there is no need for you to call
io_uring_enter(2)". The saving is syscalls per I/O, not threads: thread
pools are glibc POSIX AIO's cost (aio(7): "maintaining multiple threads ...
is expensive and scales poorly"), while io_uring_enter(2) tries each SQE
"non-blocking first" and goes async only if that fails.

### Handle

io_uring saves syscalls through shared rings, not threads.

### Launch

#### Format

mcq

#### Stem

In a design review, four engineers explain why the new storage engine
uses io_uring instead of libaio. Which explanation is wrong?

#### Options

- A) The app writes SQEs into a submission ring it shares with the kernel and reads CQEs from a completion ring, so one `io_uring_enter` can cover a batch.
- B) With SQ polling, a kernel thread picks SQEs off the ring as they are added, so steady-state submission needs no system call at all.
- C) `io_uring_enter` tries each SQE non-blocking first and hands it to async execution only when that attempt would block.
- D) Every SQE is handed to a pool of kernel worker threads, one per request, and that thread pool is where the speed-up comes from.

#### Answer

D

#### Why not

- A) Accurate: io_uring(7) names the interface after the rings shared
  between user space and kernel space; batching submissions through
  them is the saving.
- B) Accurate: io_uring(7) says that with SQ polling there is no need
  to call io_uring_enter(2) at all.
- C) Accurate: io_uring_enter(2) attempts each SQE non-blocking first;
  flagging it assumes async I/O always means a worker thread.

## linux-L4-05-storage-internals-q06

```yaml
id: linux-L4-05-storage-internals-q06
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: order-steps
difficulty: 4
tags: [bio-path, device-mapper, lvm, blk-mq]
source: https://docs.kernel.org/block/blk-mq.html
last-verified: 2026-09-26
status: verified
title: From dirty page to doorbell
intent: [refresh, polish]
```

### Stem

Writeback kicks in for dirty pages of a file on `/dev/mapper/vg0-root`, an
LVM logical volume on an NVMe partition. Order the steps the I/O takes.

### Steps

- A) blk-mq stages the request in the submitting CPU's software queue, for
  merging or scheduling
- B) The NVMe driver rings the doorbell and the device DMAs the data
- C) ext4 builds a bio for the dirty pages and submits it to the LV
- D) The request moves to a hardware dispatch queue mapped to that CPU
- E) device-mapper remaps the bio from logical-volume extents onto the
  underlying partition's sectors

### Answer

C, E, A, D, B

### Why

Stacked block devices process bios top-down: the filesystem submits to
the dm device; the dm linear target rewrites the target device and offset;
only at the bottom-level queue does the bio become a request that flows
through blk-mq's software staging queue to a hardware dispatch queue
(the blk-mq doc: with no scheduler or merge, it may go straight to the
hardware queue), where the driver hands it to the NVMe queue pair. Knowing the order tells
you where each tool observes I/O (and why sector numbers differ between
layers).

### Handle

Bios remap top-down; only the bottom queue makes requests.

## linux-L4-05-storage-internals-q07

```yaml
id: linux-L4-05-storage-internals-q07
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: command-recall
difficulty: 4
tags: [device-mapper, dmsetup, lvm]
source: https://man7.org/linux/man-pages/man8/dmsetup.8.html
last-verified: 2026-09-26
status: verified
title: Under the logical volume
intent: [learn, refresh]
```

### Stem

Which command prints the device-mapper mapping table of the logical volume
`vg0-root` — the targets, and which underlying device and offset each
segment maps to?

### Answer

`dmsetup table vg0-root` (accepted: `dmsetup table` for all dm devices)

### Why

Every LVM volume is a dm device defined by a table of
`logical_start_sector num_sectors target_type target_args` lines (e.g.
`0 209715200 linear 259:3 2048`). `dmsetup table` "outputs the current
table for the device" — the ground truth for where an LV's sectors
physically live, beneath what `lvs` summarizes.

### Handle

dmsetup table shows where each LV segment physically lives.

## linux-L4-05-storage-internals-q08

```yaml
id: linux-L4-05-storage-internals-q08
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: read-the-output
difficulty: 4
tags: [queue-depth, fio, benchmarking]
source: https://fio.readthedocs.io/en/latest/fio_doc.html
last-verified: 2026-09-26
status: verified
title: One request at a time
intent: [refresh, polish]
trap: true
```

### Stem

Validating a volume before a migration, an engineer runs this job, sees
33.2k IOPS against a much higher promise, and files it as a defective
volume. What does the report actually measure?

### Output

```
$ fio --name=probe --filename=/mnt/data/t.bin --size=512M --rw=randread --bs=4k --direct=1 --iodepth=1 --numjobs=1 --runtime=10 --time_based
probe: (g=0): rw=randread, bs=(R) 4096B-4096B, (W) 4096B-4096B, (T) 4096B-4096B, ioengine=psync, iodepth=1
  read: IOPS=33.2k, BW=130MiB/s (136MB/s)(1299MiB/10001msec)
    clat (usec): min=10, max=1294, avg=29.55, stdev= 9.51
  IO depths    : 1=100.0%, 2=0.0%, 4=0.0%, 8=0.0%, 16=0.0%, 32=0.0%, >=64=0.0%
```

### Options

- A) Host-cache throughput, since `--direct=1` switches on the caching the
  rating assumes
- B) Per-request latency: one I/O in flight, so IOPS is just 1 / 30 µs
  average
- C) A defect, since a result this far below the promise rules out any
  test error
- D) Block-size overhead, since IOPS ratings are always measured with 128k
  blocks

### Answer

B

### Why

With `iodepth=1` and the synchronous psync engine, each read must complete
before the next is issued — "IO depths: 1=100.0%". IOPS is then simply the
inverse of latency: 1 / 29.55 µs ≈ 33.8k, close to the 33.2k reported. High
parallel ratings only show up with many requests outstanding: more jobs, or
an async engine with a deeper `iodepth`.

### Why not

- A) `--direct=1` bypasses the page cache; it switches no caching on.
- C) The reasoning error this question exists to catch: a QD1 result
  cannot falsify a high-parallelism rating.
- D) Random-read IOPS ratings are quoted at 4K — larger blocks would lower
  the IOPS number.

### Handle

At queue depth 1, IOPS is just one over latency.

### Verified-output
The Output above is verbatim (fio's grouped summary lines) from a live
run. docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6), fio-3.36; the target is ext4 on a loop-mounted image
on the VM's virtio disk, so absolute numbers reflect that stack, not an
NVMe device (OrbStack's cached loop path gave 225k IOPS at 4.2 µs)

### Launch

#### Format

debug-snippet

#### Stem

Validating a volume before a migration, an engineer runs this job, sees
33.2k IOPS against a much higher promise, and files it as a defective
volume. What does the report actually measure?

#### Code

```
$ fio --name=probe --filename=/mnt/data/t.bin --size=512M --rw=randread --bs=4k --direct=1 --iodepth=1 --numjobs=1 --runtime=10 --time_based
probe: (g=0): rw=randread, bs=(R) 4096B-4096B, (W) 4096B-4096B, (T) 4096B-4096B, ioengine=psync, iodepth=1
  read: IOPS=33.2k, BW=130MiB/s (136MB/s)(1299MiB/10001msec)
    clat (usec): min=10, max=1294, avg=29.55, stdev= 9.51
  IO depths    : 1=100.0%, 2=0.0%, 4=0.0%, 8=0.0%, 16=0.0%, 32=0.0%, >=64=0.0%
```

#### Options

- A) Host-cache throughput, since `--direct=1` switches on the caching the
  rating assumes
- B) Per-request latency: one I/O in flight, so IOPS is just 1 / 30 µs
  average
- C) A defect, since a result this far below the promise rules out any
  test error
- D) Block-size overhead, since IOPS ratings are always measured with 128k
  blocks

#### Answer

B

#### Why not

- A) `--direct=1` bypasses the page cache; it switches no caching on.
- C) The reasoning error this question exists to catch: a QD1 result
  cannot falsify a high-parallelism rating.
- D) Random-read IOPS ratings are quoted at 4K — larger blocks would lower
  the IOPS number.

## linux-L4-05-storage-internals-q09

```yaml
id: linux-L4-05-storage-internals-q09
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: fill-blank
difficulty: 4
tags: [o-direct, page-cache, open-flags]
source: https://man7.org/linux/man-pages/man2/open.2.html
last-verified: 2026-09-26
status: verified
title: Skip the kernel's copy
intent: [learn]
```

### Stem

The database manages its own buffer pool and must not double-cache pages
in the kernel. Fill the blank with the open flag that bypasses the page
cache.

### Code

```c
int fd = open("data.db", O_RDWR | ____, 0644);
```

### Answer

`O_DIRECT`

### Why

open(2): O_DIRECT tries "to minimize cache effects", with file I/O "done
directly to/from user-space buffers", and is "useful in special situations,
such as when applications do their own caching". The price is the
alignment rules and the loss of readahead/writeback.

### Handle

O_DIRECT is for apps that cache for themselves.

## linux-L4-05-storage-internals-q10

```yaml
id: linux-L4-05-storage-internals-q10
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: command-recall
difficulty: 4
tags: [blktrace, observability, block-layer]
source: https://man7.org/linux/man-pages/man8/blktrace.8.html
last-verified: 2026-09-26
status: verified
title: Every request, timestamped
intent: [learn]
```

### Stem

Which command captures a per-request trace of block-layer events (queue,
merge, dispatch, complete) for `/dev/nvme0n1`, for offline analysis with
`blkparse`?

### Answer

`blktrace -d /dev/nvme0n1` (accepted: with `-o <name>`; live view via
`blktrace -d /dev/nvme0n1 -o - | blkparse -i -`; bcc's `biosnoop` is the
lighter per-I/O-latency alternative)

### Why

blktrace attaches to the kernel's block-layer tracepoints and records
every request's lifecycle with timestamps, so you can measure where time
goes — queueing vs device service — rather than inferring it from iostat
averages.

### Verified-output

```console
# blktrace -d /dev/vdb -w 2
  CPU  2:                    0 events,        0 KiB data
  CPU  3:                   39 events,        2 KiB data
  Total:                    64 events (dropped 0),        4 KiB data
# blkparse -i vdb | grep -E ' [QGIDCM] +W' | head -5
253,16   0        2     0.000000583 21688  Q  WS 276480 + 8 [dd]
253,16   0        3     0.000017333 21688  G  WS 276480 + 8 [dd]
253,16   0        6     0.000019625 21688  I  WS 276480 + 8 [dd]
253,16   0        7     0.000025750 21688  D  WS 276480 + 8 [dd]
253,16   0        8     0.000452505     0  C  WS 276480 + 8 [0]
```

One 4 KiB `dd ... oflag=direct` write traced on the VM's data disk: queued
(Q), got a request (G), inserted (I), dispatched (D) and completed (C)
0.45 ms later. `-w 2` stops the trace after 2 s; per-CPU summary lines
trimmed. The device here is vdb because the VM has no NVMe disk.

Lima VM k6 host, blktrace 2.0.0, virtio-blk vdb, kernel 6.8.0-134-generic
(Lima VM k6)

### Handle

blktrace records each request's lifecycle; blkparse reads it.

## linux-L4-05-storage-internals-q11

```yaml
id: linux-L4-05-storage-internals-q11
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: debug-snippet
difficulty: 5
tags: [fsync, close, durability]
source: https://man7.org/linux/man-pages/man2/close.2.html
last-verified: 2026-09-26
status: verified
title: Saved, said the log
intent: [refresh, polish]
trap: true
```

### Stem

This "save" routine returns success, yet after a power loss moments later
the file is empty. Which diagnosis is right?

### Code

```c
int fd = open(path, O_WRONLY | O_CREAT | O_TRUNC, 0600);
write(fd, buf, len);   /* returns len */
close(fd);             /* returns 0   */
/* caller reports "saved to disk" */
```

### Options

- A) `close()` flushes nothing to media; the code needs an `fsync(fd)` before
  closing
- B) `O_TRUNC` discarded the buffer before the write had any chance to land
  on disk
- C) Only a crash inside the ~30 s writeback window loses data, so the code
  is fine
- D) Switching to `fwrite()` would make the save durable with no other
  change needed

### Answer

A

### Why

close(2) states it plainly: a successful close does not guarantee the data
has been "successfully saved to disk, as the kernel uses the buffer cache
to defer writes" — durability requires fsync. For a freshly created file
the directory entry needs its own fsync on the directory fd (fsync(2)), or
the data can survive while the name does not.

### Why not

- B) O_TRUNC empties the file at open time, before the write — it cannot
  eat data written afterwards.
- C) Writeback timing is a tunable heuristic, not a contract; "correct in
  practice" is exactly what postmortems disprove.
- D) fwrite adds a stdio buffer *in front of* the same page cache — one
  more layer to flush, no durability gained.

### Handle

close() is not a flush; fsync() is.

### Verified-output
The routine compiled into a test program (`save.c`) and traced — no
`fsync` or `fdatasync` is ever issued:

```
$ strace -e trace=openat,write,close,fsync,fdatasync ./save
openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_CLOEXEC) = 3
close(3)                                = 0
openat(AT_FDCWD, "/lib/aarch64-linux-gnu/libc.so.6", O_RDONLY|O_CLOEXEC) = 3
close(3)                                = 0
openat(AT_FDCWD, "state.txt", O_WRONLY|O_CREAT|O_TRUNC, 0600) = 3
write(3, "balance=100
", 12)           = 12
close(3)                                = 0
+++ exited with 0 +++
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6), gcc 13.3, strace 6.8

## linux-L4-05-storage-internals-q12

```yaml
id: linux-L4-05-storage-internals-q12
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: mcq
difficulty: 5
tags: [fua, write-cache, flush]
source: https://docs.kernel.org/block/writeback_cache_control.html
last-verified: 2026-09-26
status: verified
title: This write, not the others
intent: [refresh, polish]
```

### Stem

A bio was submitted with REQ_FUA and has completed successfully. What does
that completion tell you?

### Options

- A) The whole volatile cache was flushed before this write began, as with
  a PREFLUSH
- B) The write was moved ahead of everything else still waiting in the
  queue
- C) This write's data is on stable media at completion, with no separate
  flush
- D) The device has no volatile write cache, so FUA had nothing to bypass

### Answer

C

### Why

The writeback-cache-control doc: REQ_FUA makes sure "I/O completion for
this request is only signaled after the data has been committed to
non-volatile storage"; REQ_PREFLUSH makes sure previously completed writes
are on stable storage before the flagged bio starts. Journals combine them
(flush the protected data, FUA the commit record) to build ordering without
draining the cache twice.

### Why not

- A) That is REQ_PREFLUSH's semantic — the complementary half of the pair.
- B) FUA is about persistence, not queue priority.
- D) On cache-less devices the flags are simply stripped; FUA support
  implies nothing about cache absence.

### Handle

FUA makes one write durable; PREFLUSH makes earlier ones durable.

## linux-L4-05-storage-internals-q13

```yaml
id: linux-L4-05-storage-internals-q13
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: tap-line
difficulty: 4
tags: [fsync, rename, atomic-replace]
source: https://docs.kernel.org/admin-guide/ext4.html
last-verified: 2026-09-26
status: verified
title: Atomic, but not durable
intent: [polish]
```

### Stem

This config writer is meant to replace `app.conf` atomically. After a
power cut, `app.conf` exists but is zero-length. Which line is the bug?

### Code

```c
int save_config(const char *buf, size_t len) {
    int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    if (fd < 0) return -1;
    if (write(fd, buf, len) != (ssize_t)len) { close(fd); return -1; }
    if (close(fd) != 0) return -1;
    return rename("app.conf.tmp", "app.conf");
}
```

### Bug

Closes the temp file without `fsync(fd)`, so the rename can reach disk
before the data.

### Answer

5

### Why

`rename` is atomic in the namespace, but it says nothing about whether the
new file's data is on disk yet. The ext4 admin guide names this exact
open/write/close/rename sequence as the pattern of "broken applications"
that skip fsync, and the "zero-length" file as the crash result.
`auto_da_alloc` papers over it on ext4 by default; other filesystems and
mount options do not.

### Why not

- Line 2: O_TRUNC on a temp file is correct — it starts from empty.
- Line 6: rename is the right atomic swap; it just needs durable data
  behind it (and a directory fsync after it).

### Handle

fsync the temp file before renaming it into place.

### Launch

#### Format

debug-snippet

#### Stem

This config writer is meant to replace `app.conf` atomically. After a
power cut, `app.conf` exists but is zero-length. What is the bug?

#### Code

```c
int save_config(const char *buf, size_t len) {
    int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    if (fd < 0) return -1;
    if (write(fd, buf, len) != (ssize_t)len) { close(fd); return -1; }
    if (close(fd) != 0) return -1;
    return rename("app.conf.tmp", "app.conf");
}
```

#### Options

- A) Line 5 closes without `fsync(fd)`, so the rename can reach disk before the data
- B) Line 2's `O_TRUNC` empties the file, and a crash can persist that empty state
- C) Line 6's rename is not atomic on ext4, so a crash can leave the swap half done
- D) Line 6 is never followed by an fsync of the directory, so the new file is lost

#### Answer

A

#### Why not

- B) O_TRUNC empties only the temp file, at open, before the write;
  `app.conf` itself is never truncated.
- C) rename is atomic in the namespace — the name points at the old or
  the new inode, never half of each. What it does not order is the
  new file's data.
- D) A missing directory fsync risks losing the new *name*, leaving
  the old `app.conf`; here the name survived and the data did not.

## linux-L4-05-storage-internals-q14

```yaml
id: linux-L4-05-storage-internals-q14
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: predict-run
difficulty: 4
tags: [o-direct, alignment, tmpfs]
source: https://github.com/torvalds/linux/blob/v6.8/mm/shmem.c#L2422-L2426
last-verified: 2026-09-26
status: verified
title: No block device, no rule
intent: [polish]
trap: true
variant-of: linux-L4-05-storage-internals-q02
min-version: "Linux 6.6"
```

### Stem

The same unaligned direct write, now onto a tmpfs mount on Linux 6.8. Type
the second line dd prints.

### Code

```sh
dd if=/dev/zero of=/mnt/shm/f.bin bs=100 count=1 oflag=direct
```

### Answer

`1+0 records out`

### Why

open(2): direct I/O support and alignment restrictions vary by filesystem
and kernel version — they come from "the filesystem, the individual file,
the underlying storage device(s), and the kernel version". Since Linux 6.6
tmpfs's `shmem_file_open()` sets `FMODE_CAN_ODIRECT`, and its write path
copies through the page cache with no block-size check, so the 100-byte
write succeeds; on 6.5 and earlier, opening with O_DIRECT fails instead.

### Handle

O_DIRECT alignment is a filesystem property, not a syscall rule.

### Verified-output
```
$ dd if=/dev/zero of=/mnt/shm/f.bin bs=100 count=1 oflag=direct
1+0 records in
1+0 records out
100 bytes copied, 2.375e-05 s, 4.2 MB/s
exit=0
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

The same unaligned 100-byte direct write that fails on ext4 now targets a
tmpfs mount on Linux 6.8. What does dd report?

#### Code

```sh
dd if=/dev/zero of=/mnt/shm/f.bin bs=100 count=1 oflag=direct
```

#### Options

- A) `dd: failed to open`, with EINVAL: tmpfs has no O_DIRECT support
- B) `dd: error writing`, with EINVAL: 100 bytes breaks the alignment
- C) `1+0 records out`: tmpfs copies it through the page cache as is
- D) `1+0 records out`, and the file's size is rounded up to 4096 bytes

#### Answer

C

#### Why not

- A) True on 6.5 and earlier; since 6.6 tmpfs sets `FMODE_CAN_ODIRECT`,
  so the open succeeds.
- B) The alignment rule comes from the filesystem and the block device
  beneath it; tmpfs has no block device and no block-size check.
- D) The write is not padded: the file's size reads back as 100 bytes
  after the same command (verified).

## linux-L4-05-storage-internals-q15

```yaml
id: linux-L4-05-storage-internals-q15
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: trace-state
difficulty: 4
tags: [device-mapper, dmsetup, sector-mapping]
source: https://man7.org/linux/man-pages/man8/dmsetup.8.html
last-verified: 2026-09-26
status: verified
title: Following a sector down
intent: [refresh, polish]
```

### Stem

A two-segment linear LV has this table (7:1 and 7:2 are the underlying
devices). Trace each LV sector to where it lands and fill in the missing
cell.

### Code

```
0 65536 linear 7:1 2048
65536 32768 linear 7:2 0
```

### Frames

| LV sector | Table line | Device | Device sector |
| --- | :---: | --- | --- |
| 1000 | 1 | 7:1 | 3048 |
| 70000 | 2 | 7:2 | ? |

### Answer

`4464`

### Why

Each line is `logical_start_sector num_sectors linear destination_device
start_sector`. Sector 70000 falls in line 2 (65536 up to 98303); its
offset into that segment is 70000 − 65536 = 4464, and the segment starts
at sector 0 of 7:2. Line 1 shows the other case: 1000 + 2048 = 3048.

### Handle

Device sector = LV sector − segment start + target offset.

### Verified-output
Markers written through the LV and read back from the underlying loop
devices at the traced sectors:

```
$ dmsetup table vg0-data
0 65536 linear 7:1 2048
65536 32768 linear 7:2 0
$ printf MARKER-1000 | dd of=/dev/mapper/vg0-data bs=512 seek=1000 conv=notrunc,fsync
$ printf MARKER-70000 | dd of=/dev/mapper/vg0-data bs=512 seek=70000 conv=notrunc,fsync
$ dd if=/dev/loop1 bs=512 skip=3048 count=1 | head -c 11
MARKER-1000
$ dd if=/dev/loop2 bs=512 skip=4464 count=1 | head -c 12
MARKER-70000
```

Lima VM k6 host (Ubuntu 24.04, dmsetup 1.02.185), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

A two-segment linear LV has this table; LV sector 1000 lands on 7:1
sector 3048. Which sector of 7:2 does LV sector 70000 land on?

#### Code

```
0 65536 linear 7:1 2048
65536 32768 linear 7:2 0
```

#### Options

- A) `4464`
- B) `72048`
- C) `70000`
- D) `6512`

#### Answer

A

#### Why not

- B) Adds line 1's 2048 offset and never subtracts the segment start:
  each line's target offset applies only to its own segment.
- C) Reads a target offset of 0 as "same sector number"; the LV sector
  must first be made relative to line 2's start, 65536.
- D) Subtracts the segment start correctly but then adds line 1's 2048;
  line 2's own offset is 0.

## linux-L4-05-storage-internals-q16

```yaml
id: linux-L4-05-storage-internals-q16
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: min-edit
difficulty: 4
tags: [fio, queue-depth, ioengine]
source: https://fio.readthedocs.io/en/latest/fio_doc.html
last-verified: 2026-09-26
status: verified
title: Depth 32, capped at 1
intent: [refresh, polish]
```

### Stem

This job is meant to test at queue depth 32, but fio prints "queue depth
will be capped at 1". Fix it with a one-token addition.

### Code

```sh
fio --name=qd32 --filename=/mnt/data/t.bin --size=512M --rw=randread \
    --bs=4k --direct=1 --iodepth=32 --runtime=10 --time_based
```

### Answer

Add `--ioengine=libaio` (accepted: `--ioengine=io_uring`).

### Expected

```
qd32: (g=0): rw=randread, bs=(R) 4096B-4096B, (W) 4096B-4096B, (T) 4096B-4096B, ioengine=libaio, iodepth=32
  IO depths    : 1=0.1%, 2=0.1%, 4=0.1%, 8=0.1%, 16=0.1%, 32=100.0%, >=64=0.0%
```

### Why

fio's default engine on Linux is `psync` — plain pread/pwrite — and the
docs warn that "increasing iodepth beyond 1 will not affect synchronous
ioengines". An async engine keeps 32 requests in flight, and the "IO
depths" line is where the docs tell you to confirm it.

### Handle

iodepth only matters with an async ioengine.

### Verified-output
```
$ fio --name=qd32 --filename=/mnt/data/t.bin --size=512M --rw=randread --bs=4k --direct=1 --iodepth=32 --runtime=10 --time_based
qd32: (g=0): rw=randread, bs=(R) 4096B-4096B, (W) 4096B-4096B, (T) 4096B-4096B, ioengine=psync, iodepth=32
note: both iodepth >= 1 and synchronous I/O engine are selected, queue depth will be capped at 1
  IO depths    : 1=100.0%, 2=0.0%, 4=0.0%, 8=0.0%, 16=0.0%, 32=0.0%, >=64=0.0%
$ fio --name=qd32 --filename=/mnt/data/t.bin --size=512M --rw=randread --bs=4k --direct=1 --iodepth=32 --runtime=10 --time_based --ioengine=libaio
qd32: (g=0): rw=randread, bs=(R) 4096B-4096B, (W) 4096B-4096B, (T) 4096B-4096B, ioengine=libaio, iodepth=32
  IO depths    : 1=0.1%, 2=0.1%, 4=0.1%, 8=0.1%, 16=0.1%, 32=100.0%, >=64=0.0%
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6), fio-3.36 (header, note and IO-depths lines of each report)

### Launch

#### Format

fill-blank

#### Stem

This job must test at queue depth 32, but fio prints "queue depth will
be capped at 1". Fill the blank with the one option that fixes it.

#### Code

```sh
fio --name=qd32 --filename=/mnt/data/t.bin --size=512M --rw=randread \
    --bs=4k --direct=1 --iodepth=32 --runtime=10 --time_based ____
```

#### Answer

`--ioengine=libaio` (accepted: `--ioengine=io_uring`)

## linux-L4-05-storage-internals-q17

```yaml
id: linux-L4-05-storage-internals-q17
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: parsons
difficulty: 4
tags: [fsync, rename, atomic-replace]
source: https://man7.org/linux/man-pages/man2/fsync.2.html
last-verified: 2026-09-26
status: verified
title: Replace it and mean it
intent: [learn, refresh]
```

### Stem

`dfd` is already an open descriptor on the directory. Arrange the calls so
`app.conf` is replaced atomically and the new version survives a power cut.

### Lines

```c
int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);
write(fd, buf, len);
fsync(fd);
close(fd);
rename("app.conf.tmp", "app.conf");
fsync(dfd);
```

### Decoys

- `sync_file_range(fd, 0, len, SYNC_FILE_RANGE_WRITE);` — starts writeback
  but flushes no metadata and no disk cache
- `int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_DIRECT, 0644);` —
  skipping the page cache still leaves the drive's volatile cache

### Answer

in order

### Why

The data must be durable (`fsync(fd)`) before `rename` can publish it, or a
crash can persist the new name over missing data. After the rename, the
directory entry itself is metadata of the directory: fsync(2) says an
explicit fsync on a descriptor for the directory is needed for the entry to
reach disk.

### Handle

Data fsync, close, rename, then fsync the directory.

### Launch

#### Format

order-steps

#### Stem

`dfd` is already an open descriptor on the directory. Order the calls so
`app.conf` is replaced atomically and the new version survives a power
cut.

#### Steps

- A) `rename("app.conf.tmp", "app.conf");`
- B) `fsync(dfd);`
- C) `write(fd, buf, len);`
- D) `fsync(fd);` then `close(fd);`
- E) `int fd = open("app.conf.tmp", O_WRONLY | O_CREAT | O_TRUNC, 0644);`

#### Answer

E, C, D, A, B

## linux-L4-05-storage-internals-q18

```yaml
id: linux-L4-05-storage-internals-q18
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: case-file
difficulty: 5
tags: [fsync, strace, durability]
source: https://man7.org/linux/man-pages/man2/fsync.2.html
last-verified: 2026-09-26
status: verified
title: The empty ledger
intent: [refresh, polish]
```

### Stem

Work the bug report from trace to fix: three steps.

### Scenario

Bug report: after a power cut, `state.txt` came back empty although the
app had logged "saved". You can reproduce the save on a test box and trace
its system calls.

### Step 1

#### Format

read-the-output

#### Stem

What does the trace of one save show?

#### Output

```
$ strace -e trace=openat,write,close,fsync,fdatasync ./save
openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_CLOEXEC) = 3
close(3)                                = 0
openat(AT_FDCWD, "/lib/aarch64-linux-gnu/libc.so.6", O_RDONLY|O_CLOEXEC) = 3
close(3)                                = 0
openat(AT_FDCWD, "state.txt", O_WRONLY|O_CREAT|O_TRUNC, 0600) = 3
write(3, "balance=100\n", 12)           = 12
close(3)                                = 0
+++ exited with 0 +++
```

#### Options

- A) The write failed partway, and the program ignored the short count
- B) No fsync or fdatasync is ever issued; the data stops at the page cache
- C) `O_TRUNC` wiped the file after the write, emptying it on every save
- D) `close(3)` returned 0, which proves the data reached the device

#### Why not

- A) `write` returned 12 of 12 bytes; nothing was short.
- C) Truncation happens at open, before the write.
- D) close(2) explicitly does not guarantee the data is saved to disk.

### Step 2

#### Format

fill-blank

#### Stem

Fill the blank so the data is durable before the descriptor is closed.

#### Code

```c
write(fd, buf, strlen(buf));
____;
close(fd);
```

### Step 3

#### Format

mcq

#### Stem

`state.txt` is created fresh by `O_CREAT` on first run. What else does
fsync(2) say is needed so the file's *name* survives a crash too?

#### Options

- A) An fsync on a descriptor for the directory that contains the file
- B) A second fsync on the same file descriptor after it has been closed
- C) Opening the file with O_APPEND so its metadata is written in order
- D) A call to `sync_file_range` covering the directory's own inode

#### Why not

- B) A closed descriptor cannot be fsynced; the name lives in the
  directory anyway.
- C) O_APPEND positions writes at the end; it orders nothing on disk.
- D) sync_file_range writes out no metadata at all.

### Answer

1: B
2: `fsync(fd)` (accepted: `fdatasync(fd)`)
3: A

### Why

The trace is the evidence: open, write, close — no durability call, so the
bytes sat in the page cache when power went. fsync(2) flushes the file's
data and the drive's cache; for a newly created file it adds that "an
explicit fsync() on a file descriptor for the directory is also needed" so
the entry pointing at the data is durable too.

### Handle

strace shows whether fsync ever happened.

### Verified-output
Step 1's trace is verbatim from the compiled test program.
docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6), gcc 13.3, strace 6.8

### Launch

#### Format

debug-snippet

#### Stem

After a power cut, `state.txt` came back empty although the app had
logged "saved". What does this trace of one save show?

#### Code

```
$ strace -e trace=openat,write,close,fsync,fdatasync ./save
openat(AT_FDCWD, "/etc/ld.so.cache", O_RDONLY|O_CLOEXEC) = 3
close(3)                                = 0
openat(AT_FDCWD, "/lib/aarch64-linux-gnu/libc.so.6", O_RDONLY|O_CLOEXEC) = 3
close(3)                                = 0
openat(AT_FDCWD, "state.txt", O_WRONLY|O_CREAT|O_TRUNC, 0600) = 3
write(3, "balance=100\n", 12)           = 12
close(3)                                = 0
+++ exited with 0 +++
```

#### Options

- A) The write failed partway, and the program ignored the short count
- B) No fsync or fdatasync is ever issued; the data stops at the page cache
- C) `O_TRUNC` wiped the file after the write, emptying it on every save
- D) `close(3)` returned 0, which proves the data reached the device

#### Answer

B

#### Why

The trace is the evidence: open, write, close — no durability call, so
the bytes sat in the page cache when power went. The fix is `fsync(fd)`
before `close`, plus an fsync on the directory for a newly created file.

#### Why not

- A) `write` returned 12 of 12 bytes; nothing was short.
- C) Truncation happens at open, before the write.
- D) close(2) explicitly does not guarantee the data is saved to disk.

## linux-L4-05-storage-internals-q19

```yaml
id: linux-L4-05-storage-internals-q19
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: review-diff
difficulty: 5
tags: [sync-file-range, durability, wal]
source: https://man7.org/linux/man-pages/man2/sync_file_range.2.html
last-verified: 2026-09-26
status: verified
title: Faster commits, softer promise
intent: [polish]
```

### Stem

A PR titled "speed up WAL commits" changes one call. Which line do you
block, and which comment names the real risk?

### Diff

```diff
--- a/src/wal.c
+++ b/src/wal.c
@@ -40,5 +40,5 @@ int wal_commit(struct wal *w)
     if (write_all(w->fd, w->buf, w->len) < 0)
         return -1;
-    if (fdatasync(w->fd) < 0)
+    if (sync_file_range(w->fd, w->off, w->len, SYNC_FILE_RANGE_WRITE) < 0)
         return -1;
     return 0;
```

### Comments

- A) SYNC_FILE_RANGE_WRITE also needs WAIT_BEFORE, or the call returns
  EINVAL
- B) sync_file_range is Linux-only, so the macOS build now needs an #ifdef
  guard
- C) It flushes no metadata and no drive cache, so commits stop being
  durable
- D) Offset and length must be page-aligned, or the kernel rounds the range
  to zero

### Answer

line 7, C

### Why

sync_file_range(2) is blunt: "This system call is extremely dangerous",
"none of these operations writes out the file's metadata", and it "does not
flush disk write caches and thus does not provide any data integrity on
systems with volatile disk write caches." A WAL commit that returns before
data and cache are flushed is no longer a commit.

### Why not

- A) Flags may be combined or used alone; WRITE by itself is valid.
- B) Portability is a real cost but a build issue; the correctness loss is
  what blocks the PR.
- D) The man page rounds nothing to zero; ranges cover the pages they
  touch.

### Handle

sync_file_range starts writeback; it promises no durability.

### Launch

#### Format

debug-snippet

#### Stem

A PR titled "speed up WAL commits" changes one call. Which review
comment names the real risk?

#### Code

```diff
--- a/src/wal.c
+++ b/src/wal.c
@@ -40,5 +40,5 @@ int wal_commit(struct wal *w)
     if (write_all(w->fd, w->buf, w->len) < 0)
         return -1;
-    if (fdatasync(w->fd) < 0)
+    if (sync_file_range(w->fd, w->off, w->len, SYNC_FILE_RANGE_WRITE) < 0)
         return -1;
     return 0;
```

#### Options

- A) SYNC_FILE_RANGE_WRITE also needs WAIT_BEFORE, or the call returns
  EINVAL
- B) sync_file_range is Linux-only, so the macOS build now needs an #ifdef
  guard
- C) It flushes no metadata and no drive cache, so commits stop being
  durable
- D) Offset and length must be page-aligned, or the kernel rounds the range
  to zero

#### Answer

C

#### Why not

- A) Flags may be combined or used alone; WRITE by itself is valid.
- B) Portability is a real cost but a build issue; the correctness loss is
  what blocks the PR.
- D) The man page rounds nothing to zero; ranges cover the pages they
  touch.

## linux-L4-05-storage-internals-q20

```yaml
id: linux-L4-05-storage-internals-q20
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: review-diff
difficulty: 5
tags: [o-direct, fsync, durability]
source: https://man7.org/linux/man-pages/man2/open.2.html
last-verified: 2026-09-26
status: verified
title: Direct is not durable
intent: [polish]
```

### Stem

A storage PR switches the block store to O_DIRECT and drops an fsync as
redundant. Which line do you block, and which comment names the real risk?

### Diff

```diff
--- a/src/store.c
+++ b/src/store.c
@@ -12,2 +12,3 @@ int store_open(const char *path)
-    return open(path, O_WRONLY | O_CREAT, 0600);
+    /* O_DIRECT writes go straight to disk, so the fsync below is redundant */
+    return open(path, O_WRONLY | O_CREAT | O_DIRECT, 0600);
 }
@@ -30,4 +31,4 @@ int store_put(int fd, const void *blk, off_t off)
     if (pwrite(fd, blk, 4096, off) != 4096)
         return -1;
-    return fsync(fd);
+    return 0;
 }
```

### Comments

- A) O_DIRECT skips the page cache, not the drive's cache; keep the fsync
  here
- B) pwrite ignores its offset on O_DIRECT descriptors; seek before each
  write
- C) O_DIRECT cannot be combined with O_CREAT; create first, then reopen
  it
- D) fsync on an O_DIRECT descriptor fails with EINVAL, so dropping it is
  right

### Answer

line 12, A

### Why

open(2): O_DIRECT "makes an effort to transfer data synchronously, but does
not give the guarantees of the O_SYNC flag that data and necessary metadata
are transferred." Completion can mean "in the drive's volatile cache"; the
fsync (or O_DSYNC) is still what flushes it and any allocation metadata.

### Why not

- B) pwrite's offset applies to O_DIRECT descriptors like any other.
- C) Combining O_CREAT with O_DIRECT is ordinary; open(2) documents no such
  restriction.
- D) fsync is valid on any regular-file descriptor, O_DIRECT or not.

### Handle

O_DIRECT bypasses the page cache, not the drive cache.

### Launch

#### Format

debug-snippet

#### Stem

A storage PR switches the block store to O_DIRECT and drops an fsync as
redundant. Which review comment names the real risk?

#### Code

```diff
--- a/src/store.c
+++ b/src/store.c
@@ -12,2 +12,3 @@ int store_open(const char *path)
-    return open(path, O_WRONLY | O_CREAT, 0600);
+    /* O_DIRECT writes go straight to disk, so the fsync below is redundant */
+    return open(path, O_WRONLY | O_CREAT | O_DIRECT, 0600);
 }
@@ -30,4 +31,4 @@ int store_put(int fd, const void *blk, off_t off)
     if (pwrite(fd, blk, 4096, off) != 4096)
         return -1;
-    return fsync(fd);
+    return 0;
 }
```

#### Options

- A) O_DIRECT skips the page cache, not the drive's cache; keep the fsync
  here
- B) pwrite ignores its offset on O_DIRECT descriptors; seek before each
  write
- C) O_DIRECT cannot be combined with O_CREAT; create first, then reopen
  it
- D) fsync on an O_DIRECT descriptor fails with EINVAL, so dropping it is
  right

#### Answer

A

#### Why not

- B) pwrite's offset applies to O_DIRECT descriptors like any other.
- C) Combining O_CREAT with O_DIRECT is ordinary; open(2) documents no such
  restriction.
- D) fsync is valid on any regular-file descriptor, O_DIRECT or not.

## linux-L4-05-storage-internals-q21

```yaml
id: linux-L4-05-storage-internals-q21
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: read-the-output
difficulty: 5
tags: [fua, write-cache, flush]
source: https://docs.kernel.org/block/writeback_cache_control.html
last-verified: 2026-09-26
status: verified
title: FUA without the hardware
intent: [refresh, polish]
```

### Stem

The journal on this disk commits with REQ_PREFLUSH | REQ_FUA. Given these
queue flags, what happens to the FUA part?

### Output

```
$ grep . /sys/block/vda/queue/write_cache /sys/block/vda/queue/fua
/sys/block/vda/queue/write_cache:write back
/sys/block/vda/queue/fua:0
```

### Options

- A) It is dropped silently, so the commit record can sit in the volatile
  cache
- B) The block layer still honors it, completing only once the data is
  durable
- C) The kernel turns the write cache off for the rest of that mount to be
  safe
- D) The write fails with EOPNOTSUPP, and ext4 remounts the filesystem
  read-only

### Answer

B

### Why

`fua` 0 means the driver cannot pass the FUA bit, while `write back` means
the device has a volatile cache the kernel will flush. The writeback-cache
doc tells filesystems they can "simply set the REQ_PREFLUSH and REQ_FUA
bits and do not have to worry if the underlying devices need any explicit
cache flushing and how the Forced Unit Access is implemented". v6.8
`blk_flush_policy()` adds a post-flush when a write-back queue lacks FUA,
so completion still means non-volatile storage.

### Why not

- A) Bits are stripped only for devices *without* a volatile cache, where
  there is nothing to bypass.
- C) The kernel never changes the device's cache mode on its own; the flag
  only records it.
- D) No error path exists for missing FUA; the guarantee is provided another
  way.

### Handle

Without hardware FUA, the block layer still delivers its guarantee.

### Verified-output
The Output above is verbatim from a live run.
Lima VM k6 host, virtio-blk vda, kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

The journal on this disk commits with REQ_PREFLUSH | REQ_FUA. Given these
queue flags, what happens to the FUA part?

#### Code

```
$ grep . /sys/block/vda/queue/write_cache /sys/block/vda/queue/fua
/sys/block/vda/queue/write_cache:write back
/sys/block/vda/queue/fua:0
```

#### Options

- A) It is dropped silently, so the commit record can sit in the volatile
  cache
- B) The block layer still honors it, completing only once the data is
  durable
- C) The kernel turns the write cache off for the rest of that mount to be
  safe
- D) The write fails with EOPNOTSUPP, and ext4 remounts the filesystem
  read-only

#### Answer

B

#### Why not

- A) Bits are stripped only for devices *without* a volatile cache, where
  there is nothing to bypass.
- C) The kernel never changes the device's cache mode on its own; the flag
  only records it.
- D) No error path exists for missing FUA; the guarantee is provided another
  way.

## linux-L4-05-storage-internals-q22

```yaml
id: linux-L4-05-storage-internals-q22
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: read-the-output
difficulty: 5
tags: [ext4, auto-da-alloc, mount-options]
source: https://docs.kernel.org/admin-guide/ext4.html
last-verified: 2026-09-26
status: verified
title: The option that hides the bug
intent: [polish]
```

### Stem

A teammate's open/write/close/rename config writer (no fsync) has never
lost a file on this ext4 host. Which effective option below explains the
luck?

### Output

```
$ findmnt -n -o OPTIONS /mnt/data
rw,relatime
$ cat /proc/fs/ext4/loop1/options
rw
bsddf
nogrpid
block_validity
dioread_nolock
nodiscard
delalloc
nowarn_on_error
journal_checksum
barrier
auto_da_alloc
user_xattr
acl
noquota
resuid=0
resgid=0
errors=continue
commit=5
min_batch_time=0
max_batch_time=15000
stripe=0
data=ordered
inode_readahead_blks=32
init_itable=10
max_dir_size_kb=0
```

### Options

- A) `delalloc`, since delaying allocation keeps the data safe until the
  rename
- B) `barrier`, since flush ordering stops the rename from beating the data
- C) `commit=5`, since each 5 s journal commit writes out the data blocks
- D) `auto_da_alloc`, since it forces the data out before the rename commits

### Answer

D

### Why

The ext4 admin guide: with `auto_da_alloc`, ext4 "will detect the
replace-via-rename and replace-via-truncate patterns and force that any
delayed allocation blocks are allocated such that at the next journal
commit, in the default data=ordered mode, the data blocks of the new file
are forced to disk before the rename() operation is committed." It is a
filesystem-specific safety net for code that skips fsync.

### Why not

- A) Delayed allocation is what *creates* the zero-length risk: blocks are
  not even assigned when the rename commits.
- B) Barriers order the journal against the cache; without auto_da_alloc
  the rename can commit with no data blocks to order.
- C) The commit interval bounds loss windows for journaled metadata; it
  does not tie the new file's data to the rename.

### Handle

auto_da_alloc is ext4 forgiving a missing fsync.

### Verified-output
The Output above is verbatim from an ext4 image loop-mounted with no
explicit options; `/proc/fs/ext4/<dev>/options` lists the effective
defaults that `findmnt` does not show. (7.0 kernels also list
`i_version` and `prefetch_block_bitmaps`.)
docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A teammate's open/write/close/rename config writer (no fsync) has never
lost a file on this ext4 host. Which effective option below explains the
luck?

#### Code

```
$ findmnt -n -o OPTIONS /mnt/data
rw,relatime
$ cat /proc/fs/ext4/loop1/options
rw
bsddf
nogrpid
block_validity
dioread_nolock
nodiscard
delalloc
nowarn_on_error
journal_checksum
barrier
auto_da_alloc
user_xattr
acl
noquota
resuid=0
resgid=0
errors=continue
commit=5
min_batch_time=0
max_batch_time=15000
stripe=0
data=ordered
inode_readahead_blks=32
init_itable=10
max_dir_size_kb=0
```

#### Options

- A) `delalloc`, since delaying allocation keeps the data safe until the
  rename
- B) `barrier`, since flush ordering stops the rename from beating the data
- C) `commit=5`, since each 5 s journal commit writes out the data blocks
- D) `auto_da_alloc`, since it forces the data out before the rename commits

#### Answer

D

#### Why not

- A) Delayed allocation is what *creates* the zero-length risk: blocks are
  not even assigned when the rename commits.
- B) Barriers order the journal against the cache; without auto_da_alloc
  the rename can commit with no data blocks to order.
- C) The commit interval bounds loss windows for journaled metadata; it
  does not tie the new file's data to the rename.

## linux-L4-05-storage-internals-q23

```yaml
id: linux-L4-05-storage-internals-q23
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: mcq
difficulty: 5
tags: [preflush, write-cache, flush]
source: https://docs.kernel.org/block/writeback_cache_control.html
last-verified: 2026-09-26
status: verified
title: Everything before, not this one
intent: [refresh]
variant-of: linux-L4-05-storage-internals-q12
```

### Stem

A bio flagged REQ_PREFLUSH (and not REQ_FUA) has just started executing.
What is guaranteed at that moment?

### Options

- A) Only this bio's own data will be on stable media when it completes
- B) Writes that completed before it are already on non-volatile storage
- C) Every write still queued behind it is blocked until the device is idle
- D) The drive's volatile cache has been switched off for the rest of the
  I/O

### Answer

B

### Why

The doc: REQ_PREFLUSH "explicitly guarantees that previously completed
write requests are on non-volatile storage before the flagged bio starts."
It says nothing about the flagged bio's own data — that is REQ_FUA's job.

### Why not

- A) Describes REQ_FUA, the other half of the pair.
- C) A flush orders against *completed* writes; it does not drain or block
  the queue behind it.
- D) The cache stays on; it is flushed, not disabled.

### Handle

PREFLUSH covers writes already done; FUA covers this one.

## linux-L4-05-storage-internals-q24

```yaml
id: linux-L4-05-storage-internals-q24
skill: linux
level: L4
lesson: linux-L4-05-storage-internals
format: mcq
difficulty: 5
tags: [o-dsync, durability, open-flags]
source: https://man7.org/linux/man-pages/man2/open.2.html
last-verified: 2026-09-26
status: verified
title: fdatasync built into every write
intent: [refresh, polish]
variant-of: linux-L4-05-storage-internals-q03
```

### Stem

The log file was opened with `O_WRONLY | O_APPEND | O_DSYNC`, and `write()`
just returned success. What is true of that record now?

### Options

- A) It sits in the page cache until the next periodic writeback pass
- B) It has reached the device, but its file-size update may still be lost
- C) It is durable only if the drive happens to have no volatile cache
- D) It is on the hardware with the metadata needed to read it back

### Answer

D

### Why

open(2): with O_DSYNC, "by the time write(2) (and similar) return, the
output data has been transferred to the underlying hardware, along with any
file metadata that would be required to retrieve that data (i.e., as though
each write(2) was followed by a call to fdatasync(2))."

### Why not

- A) That is plain buffered `write()` without the flag.
- B) The file length is exactly the metadata "required to retrieve that
  data", so it is included.
- C) fdatasync semantics include flushing a volatile cache, so the drive's
  cache is covered.

### Handle

O_DSYNC makes each write behave like write plus fdatasync.
