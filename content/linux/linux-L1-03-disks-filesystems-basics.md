---
lesson: linux-L1-03-disks-filesystems-basics
title: Disks & filesystems basics
skill: linux
track: io-storage
level: L1
status: verified
version-pin: "Linux kernel 6.x"
question-count: 22
schema: 2
updated: 2026-09-25
---

## linux-L1-03-disks-filesystems-basics-q01

```yaml
id: linux-L1-03-disks-filesystems-basics-q01
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: mcq
difficulty: 1
tags: [df, disk-usage]
source: https://man7.org/linux/man-pages/man1/df.1.html
last-verified: 2026-09-26
status: verified
title: Ask the filesystem, not the files
intent: [learn]
```

### Stem

How does `df` arrive at the numbers it reports?

### Options

- A) It walks the directory tree and adds up the on-disk size of every file
  it finds
- B) It asks each mounted filesystem for its own totals: size, used and
  available
- C) It samples the disk's read and write throughput over a short measuring
  interval
- D) It reads the partition table and reports the full size of each partition
  listed

### Answer

B

### Why

`df` "report[s] file system space usage" for mounted filesystems only — it
"cannot show the space available on unmounted file systems" — because it
asks each one for its own counters of total, used and available blocks
(the `statfs` call). It never walks files, which is why it answers "how
full is this filesystem" in constant time.

### Why not

- A) That is `du`'s method — the classic df/du confusion.
- C) Throughput is `iostat`'s job; `df` is about space, not speed.
- D) Partition size says nothing about how much of the filesystem is used.

### Handle

df asks the filesystem; du walks the files.

## linux-L1-03-disks-filesystems-basics-q02

```yaml
id: linux-L1-03-disks-filesystems-basics-q02
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: mcq
difficulty: 2
tags: [df, du, deleted-open-files]
source: https://man7.org/linux/man-pages/man2/unlink.2.html
last-verified: 2026-09-26
status: verified
title: Space held by the nameless
intent: [learn, refresh]
```

### Stem

`df` says `/var` is 90% full, but `du -sh /var` accounts for less than half
of that. What is the likeliest explanation?

### Options

- A) `df` also counts the swap area's usage inside the filesystem's used
  total
- B) `du` skips every file smaller than one block, so tiny files go
  uncounted
- C) A process still holds deleted files open, so their blocks stay
  allocated
- D) `df` counts the ext4 journal twice, once as data and once as metadata

### Answer

C

### Why

`unlink` removes the name, but "if the name was the last link to a file but
any processes still have the file open, the file will remain in existence
until the last file descriptor referring to it is closed." `du` sums what it
can reach by name; unlinked-but-open files have no name, yet still occupy
blocks that `df` sees.

### Why not

- A) Swap lives outside any mounted filesystem; `df` never touches it.
- B) `du` reports small files' allocated blocks fine; there is no size floor.
- D) The journal is fixed-size, counted once — nowhere near half a filesystem.

### Handle

Deleted-but-open files keep their blocks until the last close.

## linux-L1-03-disks-filesystems-basics-q03

```yaml
id: linux-L1-03-disks-filesystems-basics-q03
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: predict-output
difficulty: 1
tags: [lsblk, device-naming, partitions]
source: https://github.com/torvalds/linux/blob/v6.8/block/partitions/core.c#L329-L333
last-verified: 2026-09-26
status: verified
title: The p before the one
intent: [learn]
```

### Stem

The NVMe disk `nvme0n1` carries exactly one partition. What does this
command print?

### Code

```sh
lsblk -o NAME,TYPE /dev/nvme0n1
```

### Options

- A) `nvme0n1 disk`, with a child row `nvme0n1p1 part`
- B) `nvme0n1 part`, with a child row `nvme0n1p1 disk`
- C) `nvme0n1 disk`, with a child row `nvme0n11 part`
- D) Only `nvme0n1 disk`; partition rows need `-P`

### Answer

A

### Why

`lsblk` prints block devices as a tree: the whole disk (`TYPE disk`) with
its partitions nested under it (`TYPE part`). The kernel names partitions
in `add_partition()`: if the disk name ends in a digit it uses `"%sp%d"`,
otherwise `"%s%d"` — so `nvme0n1` gets `nvme0n1p1`, while `sda` gets
`sda1`.

### Why not

- B) Reverses the hierarchy — the suffixed name is the child, not the parent.
- C) Applies the `sda1`-style bare-digit suffix; NVMe needs the `p` separator.
- D) Partitions appear by default; `-P` changes the output format to
  key="value" pairs, it does not reveal partitions.

### Handle

A name ending in a digit gets p before the partition number.

### Verified-output
The capture environment has no NVMe device; the same digit-then-`p` rule,
captured on a partitioned loop device (`loop0`, also ending in a digit):

```
$ lsblk -o NAME,TYPE /dev/loop0
NAME      TYPE
loop0     loop
`-loop0p1 part
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L1-03-disks-filesystems-basics-q04

```yaml
id: linux-L1-03-disks-filesystems-basics-q04
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: mcq
difficulty: 2
tags: [device-naming, nvme, block-devices]
source: https://manpages.ubuntu.com/manpages/noble/man1/nvme-id-ns.1.html
last-verified: 2026-09-26
status: verified
title: Namespaces, not partitions
intent: [learn]
```

### Stem

On a new server the system disk shows up as `/dev/nvme0n1` instead of
`/dev/sda`. What does that name tell you about the device?

### Options

- A) A SATA disk on host controller 0, holding primary partition number 1
- B) A SCSI disk reached through the controller's logical unit number 1
- C) A network block device exported by the remote node with index 1
- D) An NVMe drive: first controller (`nvme0`), first namespace (`n1`)

### Answer

D

### Why

NVMe has its own naming: nvme-id-ns(1) distinguishes "the NVMe
character device (ex: /dev/nvme0)" — the controller — from "a namespace
block device (ex: /dev/nvme0n1)". `/dev/sd*` names belong to SCSI-protocol
disks (SATA and USB storage reach them via the kernel's SCSI layer); NVMe
drives sit on PCIe and bypass that layer entirely.

### Why not

- A) Partition numbers on NVMe appear as a `p` suffix (`nvme0n1p1`); `n1` is
  the namespace, not a partition.
- B) Carries the SCSI mental model over; NVMe does not enumerate as sd/LUN.
- C) Network block devices appear as `/dev/nbd*`.

### Handle

nvme0n1 reads controller 0, namespace 1 — no partition yet.

## linux-L1-03-disks-filesystems-basics-q05

```yaml
id: linux-L1-03-disks-filesystems-basics-q05
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: command-recall
difficulty: 1
tags: [lsblk, block-devices, cli]
source: https://man7.org/linux/man-pages/man8/lsblk.8.html
last-verified: 2026-09-26
status: verified
title: First look at a stranger
intent: [learn, refresh]
```

### Stem

Which command lists all block devices — disks and their partitions — as a
tree, with sizes and mount points?

### Answer

`lsblk` (add `-f` to also show filesystem type, label and UUID)

### Why

`lsblk` reads the sysfs block-device tree and prints disks with partitions
nested beneath them, including SIZE, TYPE and MOUNTPOINTS columns — the
first orientation command on any unfamiliar machine.

### Handle

lsblk draws the disk-and-partition tree.

## linux-L1-03-disks-filesystems-basics-q06

```yaml
id: linux-L1-03-disks-filesystems-basics-q06
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: read-the-output
difficulty: 2
tags: [inodes, enospc, df]
source: https://man7.org/linux/man-pages/man1/df.1.html
last-verified: 2026-09-26
status: verified
title: Plenty of bytes, no names left
intent: [refresh, polish]
trap: true
```

### Stem

A job writing thousands of tiny cache files stops with
`touch: cannot touch '/m3/f8': No space left on device`. Both views of the
filesystem are below — why did it fail?

### Output

```
$ df -h /m3
Filesystem      Size  Used Avail Use% Mounted on
tmpfs            16M     0   16M   0% /m3
$ df -i /m3
Filesystem     Inodes IUsed IFree IUse% Mounted on
tmpfs               8     8     0  100% /m3
```

### Options

- A) The journal is full and must wrap around before new files can be
  created
- B) Every inode is in use; a new file needs one, however many blocks are
  free
- C) The root-reserved blocks are used up, and `df -h` never shows those as
  used
- D) The filesystem went read-only after an error and reports that as ENOSPC

### Answer

B

### Why

Every file needs an inode as well as data blocks, and a filesystem has a
fixed inode pool. `df -i` (`--inodes`) lists "inode information instead of
block usage": IUse% 100 while blocks sit unused. Millions of tiny files hit
this on ext4, whose bytes-per-inode ratio is fixed at mkfs time.

### Why not

- A) Journals are fixed-size rings; they wrap, they do not fill up. tmpfs has
  none at all.
- C) `df`'s Avail column already excludes the root reserve, so 16M available
  rules this out.
- D) A read-only filesystem fails with "Read-only file system", a different
  errno than ENOSPC.

### Handle

Files need inodes too; df -i counts them.

### Deeper

Why does the job fail at `f8` with 8 inodes? The mounted filesystem's root
directory already holds one.

### Verified-output
The Output above matches a run on a tmpfs mounted with
`nr_inodes=8`, after the loop creating `f1`..`f7` failed at `f8`: the
same `touch` error and both `df` views, byte for byte.
docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A job writing thousands of tiny cache files stops with
`touch: cannot touch '/m3/f8': No space left on device`. Both views of the
filesystem are below — why did it fail?

#### Code

```
$ df -h /m3
Filesystem      Size  Used Avail Use% Mounted on
tmpfs            16M     0   16M   0% /m3
$ df -i /m3
Filesystem     Inodes IUsed IFree IUse% Mounted on
tmpfs               8     8     0  100% /m3
```

#### Options

- A) The journal is full and must wrap around before new files can be
  created
- B) Every inode is in use; a new file needs one, however many blocks are
  free
- C) The root-reserved blocks are used up, and `df -h` never shows those as
  used
- D) The filesystem went read-only after an error and reports that as ENOSPC

#### Answer

B

#### Why not

- A) Journals are fixed-size rings; they wrap, they do not fill up. tmpfs has
  none at all.
- C) `df`'s Avail column already excludes the root reserve, so 16M available
  rules this out.
- D) A read-only filesystem fails with "Read-only file system", a different
  errno than ENOSPC.

## linux-L1-03-disks-filesystems-basics-q07

```yaml
id: linux-L1-03-disks-filesystems-basics-q07
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: fill-blank
difficulty: 1
tags: [df, inodes, cli]
source: https://man7.org/linux/man-pages/man1/df.1.html
last-verified: 2026-09-26
status: verified
title: Count the names, not the bytes
intent: [refresh]
```

### Stem

Fill the blank to report inode usage instead of block usage for
`/mnt/data`.

### Code

```sh
df ____ /mnt/data
```

### Answer

`-i` (accepted: `--inodes`)

### Why

`df -i` switches the columns to Inodes/IUsed/IFree/IUse% — the diagnostic
for "no space left" errors on filesystems that still show free bytes.

### Handle

df -i swaps bytes for inodes.

### Verified-output
```
$ df -i /mnt/data
Filesystem     Inodes IUsed IFree IUse% Mounted on
/dev/loop0      16384    11 16373    1% /mnt/data
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); a 64 MiB ext4 image loop-mounted at /mnt/data

## linux-L1-03-disks-filesystems-basics-q08

```yaml
id: linux-L1-03-disks-filesystems-basics-q08
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: mcq
difficulty: 1
tags: [mount, mount-point, filesystems]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Grafting, not copying
intent: [learn]
```

### Stem

What does `mount /dev/sdb1 /mnt/data` actually do?

### Options

- A) Copies everything stored on `/dev/sdb1` into the `/mnt/data` directory
- B) Creates a symbolic link at `/mnt/data` that points to the device node
- C) Formats `/dev/sdb1` as a new filesystem and gives it the label `data`
- D) Attaches the filesystem on `/dev/sdb1` to the tree at `/mnt/data`

### Answer

D

### Why

Linux has one file tree; `mount` grafts the filesystem found on the device
onto it at the chosen directory (the mount point). Files are accessed in
place on the device — nothing is copied — and `umount` detaches it again.

### Why not

- A) Mounting moves no data; access goes through to the device.
- B) A symlink is a filesystem object; mounting is a kernel namespace
  operation on the tree itself.
- C) Formatting is `mkfs`; `mount` requires an existing filesystem.

### Handle

mount grafts a filesystem onto the tree; nothing is copied.

## linux-L1-03-disks-filesystems-basics-q09

```yaml
id: linux-L1-03-disks-filesystems-basics-q09
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: predict-output
difficulty: 2
tags: [mount, mount-point, shadowed-files]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Where did old-file.txt go
intent: [learn, refresh]
trap: true
```

### Stem

`/mnt/backup` already contains `old-file.txt`. What does the final `ls`
show?

### Code

```sh
ls /mnt/backup            # old-file.txt
mount /dev/sdb1 /mnt/backup
ls /mnt/backup
```

### Options

- A) `old-file.txt` plus the new filesystem's files, merged in one listing
- B) An error: `mount` refuses a mount point that already holds files
- C) Only the new filesystem's files; `old-file.txt` is hidden until umount
- D) Only the new filesystem's files; `old-file.txt` was deleted to make room

### Answer

C

### Why

mount(8): "The previous contents (if any) and owner and mode of dir become
invisible" while the filesystem is mounted. The old files still exist and
still consume space on the parent filesystem — a classic source of df/du
confusion — and reappear after `umount`.

### Why not

- A) Merging is union/overlay-mount behavior, which needs overlayfs — a
  plain mount shadows, never merges.
- B) Non-empty mount points are allowed; nothing is checked.
- D) Nothing is deleted; the files are only shadowed.

### Handle

A mount hides what was underneath; it deletes nothing.

### Verified-output
The same sequence with an empty tmpfs standing in for `/dev/sdb1`:

```
$ ls /mnt/backup
old-file.txt
$ mount -t tmpfs tmpfs /mnt/backup
$ ls /mnt/backup
$ umount /mnt/backup; ls /mnt/backup
old-file.txt
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L1-03-disks-filesystems-basics-q10

```yaml
id: linux-L1-03-disks-filesystems-basics-q10
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: fill-blank
difficulty: 1
tags: [mount, ext4, cli]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Say the type out loud
intent: [refresh]
```

### Stem

The partition is formatted as ext4. Fill the blank to pass the filesystem
type explicitly instead of relying on autodetection.

### Code

```sh
mount -t ____ /dev/sdb1 /mnt/data
```

### Answer

`ext4`

### Why

`-t` names the filesystem type from the kernel's supported list (see
`/proc/filesystems`). Without it, mount probes the superblock via libblkid —
usually right, but explicit `-t` fails fast when the device does not contain
what you think it does.

### Handle

-t names the filesystem type; without it mount guesses.

### Verified-output
```
$ mount -t ext4 -o loop disk.img /mnt/data
exit=0
$ findmnt -o TARGET,FSTYPE /mnt/data
TARGET    FSTYPE
/mnt/data ext4
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); an ext4 image file stands in for /dev/sdb1

## linux-L1-03-disks-filesystems-basics-q11

```yaml
id: linux-L1-03-disks-filesystems-basics-q11
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: fill-blank
difficulty: 1
tags: [du, disk-usage, cli]
source: https://man7.org/linux/man-pages/man1/du.1.html
last-verified: 2026-09-26
status: verified
title: One number, please
intent: [refresh]
```

### Stem

Fill the blank to print one human-readable total for the whole directory
instead of a line per subdirectory.

### Code

```sh
du ____ /var/log
```

### Answer

`-sh` (accepted: `-s -h`, `--summarize --human-readable`)

### Why

`-s` (`--summarize`) collapses the output to a single total for each
argument, and `-h` scales it to K/M/G units — the standard "how big is this
directory" invocation.

### Handle

du -sh: one total, human units.

### Verified-output
```
$ du -sh /var/log
288K	/var/log
```

docker ubuntu:24.04 (stock image), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L1-03-disks-filesystems-basics-q12

```yaml
id: linux-L1-03-disks-filesystems-basics-q12
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: what-breaks
difficulty: 2
tags: [deleted-open-files, df, log-rotation]
source: https://man7.org/linux/man-pages/man2/unlink.2.html
last-verified: 2026-09-26
status: verified
title: rm that frees nothing
intent: [refresh, polish]
trap: true
```

### Stem

A disk-full alert fires. You `rm` a 5 GiB `scratch.log` that a running
service is still writing to, and `df` shows no change. What happened?

### Scenario

```sh
rm /var/log/scratch.log     # succeeds
df -h /var                  # Use% unchanged
```

### Options

- A) The service still holds the file open; its blocks free when that
  descriptor closes
- B) The space comes back only after the next scheduled fsck rechecks the
  block maps
- C) `df` serves cached numbers; running `sync` refreshes them and shows the
  space
- D) ext4 keeps deleted files recoverable in its journal for a short grace
  period

### Answer

A

### Why

`rm` only unlinks the name. Per unlink(2), the file persists until the last
open file descriptor closes — the service keeps writing to a file with no
name. Restarting it (or signaling it to reopen logs) closes the descriptor;
`truncate -s 0` on a live log releases blocks without deleting.

### Why not

- B) fsck repairs inconsistencies; block accounting here is correct, just
  not what you expected.
- C) `df` reads live filesystem counters; `sync` flushes dirty pages, it
  does not deallocate anything.
- D) The journal replays metadata for crash consistency; it is not a trash
  can with retention.

### Handle

rm drops the name; the open descriptor keeps the blocks.

### Verified-output
The same sequence at 500 MiB on a tmpfs, with a background writer holding
the file open:

```
$ df -h /var/log/svc
Filesystem      Size  Used Avail Use% Mounted on
tmpfs           1.0G  500M  524M  49% /var/log/svc
$ rm /var/log/svc/scratch.log
$ df -h /var/log/svc
Filesystem      Size  Used Avail Use% Mounted on
tmpfs           1.0G  500M  524M  49% /var/log/svc
$ kill 54  # the writer exits, closing its descriptor
$ df -h /var/log/svc
Filesystem      Size  Used Avail Use% Mounted on
tmpfs           1.0G     0  1.0G   0% /var/log/svc
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

## linux-L1-03-disks-filesystems-basics-q13

```yaml
id: linux-L1-03-disks-filesystems-basics-q13
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: predict-run
difficulty: 2
tags: [du, sparse-files]
source: https://man7.org/linux/man-pages/man1/truncate.1.html
last-verified: 2026-09-26
status: verified
title: A gigabyte of nothing
intent: [learn, refresh]
trap: true
```

### Stem

What does the second command print? Type its output.

### Code

```sh
truncate -s 1G big.img
du -h big.img
```

### Answer

`0	big.img` (accepted: `0 big.img`)

### Why

truncate(1) extends a short file with a "sparse extended part (hole)" that
reads as zero bytes but has no blocks allocated. `du` reports device usage
— allocated blocks — so a brand-new 1 GiB hole occupies nothing.

### Handle

Holes cost nothing; du counts allocated blocks.

### Deeper

What makes `du` report the 1.0G? `--apparent-size`, which counts the length
instead of the blocks.

### Verified-output
```
$ truncate -s 1G big.img
$ du -h big.img
0	big.img
```

docker ubuntu:24.04 (coreutils 9.4), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

What does the second command print?

#### Code

```sh
truncate -s 1G big.img
du -h big.img
```

#### Options

- A) `0 big.img`
- B) `1.0G big.img`
- C) `4.0K big.img`
- D) `1.1G big.img`

#### Answer

A

#### Why not

- B) That is the file's length, which `ls -l` or `du --apparent-size`
  shows; plain `du` counts allocated blocks, and a hole has none.
- C) Expects every non-empty file to hold at least one block; a file that
  is all hole holds zero.
- D) Needs both the length view and decimal units (`--si`); `du -h` counts
  blocks and scales by powers of 1024.

## linux-L1-03-disks-filesystems-basics-q14

```yaml
id: linux-L1-03-disks-filesystems-basics-q14
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: predict-run
difficulty: 2
tags: [du, sparse-files]
source: https://man7.org/linux/man-pages/man1/du.1.html
last-verified: 2026-09-26
status: verified
title: Counting the length instead
intent: [refresh]
variant-of: linux-L1-03-disks-filesystems-basics-q13
```

### Stem

Same fresh sparse file, different flag. Type the output.

### Code

```sh
truncate -s 1G big.img
du -h --apparent-size big.img
```

### Answer

`1.0G	big.img` (accepted: `1.0G big.img`)

### Why

du(1): `--apparent-size` prints "apparent sizes rather than device usage",
and the man page names holes in sparse files as one reason the two differ.
The apparent size is the file's length — what `ls -l` shows.

### Handle

Apparent size is the length; du's default is the blocks.

### Verified-output
```
$ truncate -s 1G big.img
$ du -h --apparent-size big.img
1.0G	big.img
```

docker ubuntu:24.04 (coreutils 9.4), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

Same fresh sparse file, different flag. What does `du` print?

#### Code

```sh
truncate -s 1G big.img
du -h --apparent-size big.img
```

#### Options

- A) `0 big.img`
- B) `1.1G big.img`
- C) `1.0G big.img`
- D) `1.0Gi big.img`

#### Answer

C

#### Why not

- A) Reads "apparent" as "what is really there"; `--apparent-size` counts
  the length, holes included, and plain `du` is the one that prints 0.
- B) 1.1G is the decimal-unit reading that `--si` prints; `-h` scales by
  powers of 1024, so 1 GiB is 1.0G.
- D) The `Gi` suffix is what `free -h` prints; `du -h` writes a bare `G`.

## linux-L1-03-disks-filesystems-basics-q15

```yaml
id: linux-L1-03-disks-filesystems-basics-q15
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: tap-line
difficulty: 2
tags: [mount, mountpoint, scripting]
source: https://man7.org/linux/man-pages/man1/mountpoint.1.html
last-verified: 2026-09-26
status: verified
title: Substring says mounted
intent: [polish]
trap: true
```

### Stem

`/mnt/data` is not mounted — only `/mnt/data2` is — yet this guard prints
"mounted, starting backup". Which line lets it through?

### Code

```sh
#!/bin/bash
# refuse to run the backup unless /mnt/data is mounted
if mount | grep -q "/mnt/data"; then
  echo "mounted, starting backup"
else
  echo "not mounted" >&2; exit 1
fi
```

### Bug

Substring match — `/mnt/data` is found inside `/mnt/data2`.

### Answer

3

### Why

`grep` matches the text anywhere in `mount`'s output, and the line for
`/mnt/data2` contains `/mnt/data`. The backup then writes into the bare
directory on the parent filesystem. `mountpoint -q /mnt/data` asks the
precise question — "is this directory a mountpoint" — and exits non-zero
here.

### Why not

- Line 4: the message is honest about what the test concluded; the test is
  wrong.
- Line 6: the failure branch is correct; the bug is that it never runs.

### Handle

Ask mountpoint, not grep; substrings match neighbors.

### Verified-output
```
$ findmnt -n -o TARGET /mnt/data2
/mnt/data2
$ bash check.sh
mounted, starting backup
$ mountpoint /mnt/data
/mnt/data is not a mountpoint
exit=32
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

`/mnt/data` is not mounted — only `/mnt/data2` is — yet this guard prints
"mounted, starting backup". Why does line 3 let it through?

#### Code

```sh
#!/bin/bash
# refuse to run the backup unless /mnt/data is mounted
if mount | grep -q "/mnt/data"; then
  echo "mounted, starting backup"
else
  echo "not mounted" >&2; exit 1
fi
```

#### Options

- A) `grep -q` only silences output; it exits 0 whether or not a line matched
- B) `mount` with no arguments lists `/etc/fstab`, not what is mounted now
- C) The `if` tests the exit status of `mount`, the first command in the pipe
- D) `grep` finds `/mnt/data` as a substring of the `/mnt/data2` mount line

#### Answer

D

#### Why not

- A) `grep -q` still exits 1 when nothing matches; a pattern absent from
  every line makes the test fail.
- B) mount(8) with no arguments lists the filesystems mounted right now,
  which is why `/mnt/data2` appears in it.
- C) A pipeline's status is its last command's (bash(1), without
  `pipefail`) — here `grep`'s, not `mount`'s.

## linux-L1-03-disks-filesystems-basics-q16

```yaml
id: linux-L1-03-disks-filesystems-basics-q16
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: parsons
difficulty: 1
tags: [mkfs, mount, new-disk]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: New disk, first five minutes
intent: [learn]
```

### Stem

A new disk arrived with one empty partition, `/dev/sdb1`. Arrange the lines
to put a filesystem on it and use it at `/mnt/data`.

### Lines

```sh
lsblk
mkfs.ext4 /dev/sdb1
mkdir -p /mnt/data
mount /dev/sdb1 /mnt/data
df -h /mnt/data
```

### Decoys

- `mount /dev/sdb /mnt/data` — the filesystem lives on the partition, not
  on the whole disk
- `ln -s /dev/sdb1 /mnt/data` — a link to the device node is not a mount
- `du -sh /mnt/data` — measures files written so far, not the filesystem's
  size or free space

### Answer

in order

### Why

Look first (`lsblk` confirms which device is new), create the filesystem
(`mkfs`), create the mount point, attach the filesystem there, then let
`df` confirm the new size is live at that path. Mounting before `mkfs`
fails — there is no filesystem to find.

### Handle

Find it, format it, make the directory, mount it, check it.

### Launch

#### Format

order-steps

#### Stem

A new disk arrived with one empty partition, `/dev/sdb1`. Put the steps in
order to give it a filesystem and use it at `/mnt/data`.

#### Steps

- A) `mkdir -p /mnt/data && mount /dev/sdb1 /mnt/data`
- B) `df -h /mnt/data`
- C) `lsblk`
- D) `mkfs.ext4 /dev/sdb1`

#### Answer

C, D, A, B

## linux-L1-03-disks-filesystems-basics-q17

```yaml
id: linux-L1-03-disks-filesystems-basics-q17
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: min-edit
difficulty: 2
tags: [deleted-open-files, truncate, log-rotation]
source: https://man7.org/linux/man-pages/man1/truncate.1.html
last-verified: 2026-09-26
status: verified
title: Empty it, keep the name
intent: [polish]
```

### Stem

The service keeps `app.log` open for appending, and this cleanup frees
nothing. Make the smallest edit so the space comes back without a restart.

### Code

```sh
rm /var/log/app/app.log
df -h /var/log/app
```

### Answer

Replace `rm` with `truncate -s 0` (the line becomes
`truncate -s 0 /var/log/app/app.log`). Also accepted: `: > /var/log/app/app.log`.

### Expected

```
Filesystem      Size  Used Avail Use% Mounted on
tmpfs            64M     0   64M   0% /var/log/app
```

### Why

`rm` removes the name, but the service's open descriptor keeps the inode
and its blocks alive (unlink(2)). `truncate -s 0` keeps the name and cuts
the file's length to zero, which frees the blocks immediately; the writer
keeps appending to the same, now empty, file.

### Handle

Truncate a live log; deleting it frees nothing.

### Verified-output
```
$ rm /var/log/app/app.log
$ df -h /var/log/app
Filesystem      Size  Used Avail Use% Mounted on
tmpfs            64M   40M   24M  63% /var/log/app
$ truncate -s 0 /var/log/app/app.log
$ df -h /var/log/app
Filesystem      Size  Used Avail Use% Mounted on
tmpfs            64M     0   64M   0% /var/log/app
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); a 40 MiB log on a 64 MiB tmpfs, held open by a background
writer in both runs

### Launch

#### Format

debug-snippet

#### Stem

The service keeps `app.log` open for appending, and this cleanup frees
nothing. Which change gives the space back without a restart?

#### Code

```sh
rm /var/log/app/app.log
df -h /var/log/app
```

#### Options

- A) Run `sync` after the `rm`, so the freed blocks are flushed to disk
- B) Use `rm -f`, so the file goes even while the service holds it open
- C) Replace the `rm` with `truncate -s 0` on the same path
- D) Follow the `rm` with `touch app.log`, giving the service a fresh file

#### Answer

C

#### Why not

- A) The blocks are not waiting on a flush; the open descriptor keeps the
  inode alive — in a run, `df` still showed 40M used after `sync`.
- B) Plain `rm` already removed the name; `-f` only skips prompts and
  missing-file errors, and the open descriptor still holds the blocks.
- D) The service keeps writing through its descriptor to the old, nameless
  inode; a new file under the same name frees nothing (40M still used).

## linux-L1-03-disks-filesystems-basics-q18

```yaml
id: linux-L1-03-disks-filesystems-basics-q18
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: make-it-break
difficulty: 2
tags: [df, du, shadowed-files, deleted-open-files]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Make df and du argue
intent: [polish]
```

### Stem

Without editing the function, get `check_space` to show `df` reporting at
least 100 MB more used on `/data` than `du` finds.

### Code

```sh
check_space() {
  df -h /data | tail -1
  du -sh /data
}
```

### Goal

`df` Used for `/data` exceeds `du`'s total by 100 MB or more.

### Answer

Any setup that leaves ≥100 MB allocated on `/data` that no path reaches.
Examples: delete a big file while a process still holds it open
(`sleep 600 < /data/big.log & rm /data/big.log`); fill a subdirectory, then
mount something over it (`mount -t tmpfs tmpfs /data/cache` over a
directory holding 200 MB). Both leave blocks `df` counts and `du` cannot
walk to.

### Why

`df` reads the filesystem's own block counters; `du` can only add up files
it reaches by name. A deleted-but-open file has no name (unlink(2)), and a
mount hides the directory's previous contents (mount(8)) — so both
disagreements are expected, not corruption.

### Handle

df counts blocks; du counts only what a path reaches.

### Verified-output
```
-- baseline
tmpfs           1.0G     0  1.0G   0% /data
0	/data
-- after: tmpfs mounted over /data/cache, which holds a 200M file
tmpfs           1.0G  200M  824M  20% /data
0	/data
-- after: 200M file deleted while a process holds it open
tmpfs           1.0G  200M  824M  20% /data
0	/data
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); /data is a 1 GiB tmpfs

### Launch

#### Format

debug-snippet

#### Stem

Without editing the function, which setup gets `check_space` to show `df`
reporting at least 100 MB more used on `/data` than `du` finds?

#### Code

```sh
check_space() {
  df -h /data | tail -1
  du -sh /data
}
```

#### Options

- A) Write 200 MB of files under a hidden directory, `/data/.cache`
- B) Delete a 200 MB file on `/data` while a process holds it open
- C) Create a 1 GB sparse file with `truncate -s 1G /data/big.img`
- D) Give a 200 MB file on `/data` a second name with a hard link

#### Answer

B

#### Why not

- A) `du` walks dot-directories like any other; in a run both tools
  showed 200M.
- C) A hole allocates no blocks, so both tools report 0 for it — the
  filesystem's counters never move.
- D) Both names point at one inode; `du` counts a hard-linked file once
  and `df` sees one set of blocks — 200M each in a run.

## linux-L1-03-disks-filesystems-basics-q19

```yaml
id: linux-L1-03-disks-filesystems-basics-q19
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: trace-state
difficulty: 2
tags: [sparse-files, du, ls]
source: https://man7.org/linux/man-pages/man1/du.1.html
last-verified: 2026-09-26
status: verified
title: Filling in the hole
intent: [refresh, polish]
```

### Stem

Track the file's length and its real disk usage through three commands.
Fill in the missing cell.

### Code

```sh
truncate -s 1G big.img
dd if=/dev/zero of=big.img bs=1M count=10 conv=notrunc
truncate -s 2G big.img
```

### Frames

| Step | After | `ls -lh` size | `du -h` |
| :---: | --- | --- | --- |
| 1 | `truncate -s 1G` | 1.0G | 0 |
| 2 | `dd ... count=10 conv=notrunc` | 1.0G | ? |
| 3 | `truncate -s 2G` | 2.0G | 10M |

### Answer

`10M`

### Why

`dd` with `conv=notrunc` overwrites the first 10 MiB in place, so those
blocks are now allocated while the rest of the file stays a hole; the length
does not change. Extending to 2G adds only more hole — length doubles, usage
stays at 10M.

### Handle

Writing allocates; extending with truncate only adds hole.

### Verified-output
```
step1 1.0G 0
step2 1.0G 10M
step3 2.0G 10M
```

docker ubuntu:24.04, kernel 6.8.0-134-generic (Lima VM k6) (printed with `ls -lh` size and `du -h` after
each step)

### Launch

#### Format

predict-output

#### Stem

The comment shows `ls -lh` size and `du -h` after line 1. What do the two
report for `big.img` right after the `dd`?

#### Code

```sh
truncate -s 1G big.img                                    # ls 1.0G, du 0
dd if=/dev/zero of=big.img bs=1M count=10 conv=notrunc    # ls ?,    du ?
```

#### Options

- A) `ls` 1.0G, `du` 0
- B) `ls` 10M, `du` 10M
- C) `ls` 1.0G, `du` 1.0G
- D) `ls` 1.0G, `du` 10M

#### Answer

D

#### Why

`dd` with `conv=notrunc` overwrites the first 10 MiB in place, so those
blocks are now allocated while the rest of the file stays a hole; the length
does not change.

#### Why not

- A) `dd` from `/dev/zero` writes real zero-filled blocks; skipping zeros
  as holes takes a sparse-aware writer such as `conv=sparse`.
- B) That is `dd` without `conv=notrunc`, which cuts the output file at
  the end of what it wrote; `notrunc` keeps the 1G length.
- C) A write allocates only the blocks it touches; the other ~1014 MiB
  stay a hole.

## linux-L1-03-disks-filesystems-basics-q20

```yaml
id: linux-L1-03-disks-filesystems-basics-q20
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: read-the-output
difficulty: 2
tags: [inodes, enospc, df]
source: https://man7.org/linux/man-pages/man1/df.1.html
last-verified: 2026-09-26
status: verified
title: Full the ordinary way
intent: [polish]
variant-of: linux-L1-03-disks-filesystems-basics-q06
```

### Stem

A `dd` into `/mnt/data` just failed with "No space left on device". Which
resource ran out?

### Output

```
$ df -h /mnt/data
Filesystem      Size  Used Avail Use% Mounted on
/dev/loop0       56M   55M     0 100% /mnt/data
$ df -i /mnt/data
Filesystem     Inodes IUsed IFree IUse% Mounted on
/dev/loop0      16384    12 16372    1% /mnt/data
```

### Options

- A) Inodes, since `df -i` is the view that explains ENOSPC on ext4
- B) Data blocks: Avail is 0 while almost every inode is still free
- C) Neither; a 1 MiB missing from Size means the journal is corrupt
- D) Both at once, because each block written also uses up an inode

### Answer

B

### Why

`df -h` shows Avail 0 and Use% 100 — the blocks are gone — while `df -i`
shows 12 of 16,384 inodes used. ENOSPC has two possible causes; the two
views tell you which one you hit. Size (56M) is below the 64 MiB image
because ext4 keeps its own metadata out of the usable total.

### Why not

- A) Inode exhaustion shows as IUse% 100; here it is 1%.
- C) Size excludes filesystem metadata by design; that gap is not damage.
- D) One file uses one inode however many blocks it holds.

### Handle

Check both views: blocks with df -h, inodes with df -i.

### Verified-output
The Output above matches a run that filled a 64 MiB ext4 image with one
`dd` until it failed (`55 MiB copied`), line for line.
docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A `dd` into `/mnt/data` just failed with "No space left on device". Which
resource ran out?

#### Code

```
$ df -h /mnt/data
Filesystem      Size  Used Avail Use% Mounted on
/dev/loop0       56M   55M     0 100% /mnt/data
$ df -i /mnt/data
Filesystem     Inodes IUsed IFree IUse% Mounted on
/dev/loop0      16384    12 16372    1% /mnt/data
```

#### Options

- A) Inodes, since `df -i` is the view that explains ENOSPC on ext4
- B) Data blocks: Avail is 0 while almost every inode is still free
- C) Neither; a 1 MiB missing from Size means the journal is corrupt
- D) Both at once, because each block written also uses up an inode

#### Answer

B

#### Why not

- A) Inode exhaustion shows as IUse% 100; here it is 1%.
- C) Size excludes filesystem metadata by design; that gap is not damage.
- D) One file uses one inode however many blocks it holds.

## linux-L1-03-disks-filesystems-basics-q21

```yaml
id: linux-L1-03-disks-filesystems-basics-q21
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: predict-run
difficulty: 2
tags: [device-naming, partitions, losetup]
source: https://github.com/torvalds/linux/blob/v6.8/block/partitions/core.c#L329-L333
last-verified: 2026-09-26
status: verified
title: Loop devices count too
intent: [learn]
variant-of: linux-L1-03-disks-filesystems-basics-q03
```

### Stem

`disk.img` holds a partition table with one partition, and `-P` asks the
kernel to scan it. `losetup` printed `/dev/loop0`. Type the partition's
device name.

### Code

```sh
losetup -f --show -P disk.img
lsblk -o NAME,TYPE /dev/loop0
```

### Answer

`loop0p1` (accepted: `/dev/loop0p1`)

### Why

losetup(8): `-P` forces "the kernel to scan the partition table on a newly
created loop device". The kernel's `add_partition()` then names the node
with the same rule as NVMe: `loop0` ends in a digit, so it uses `"%sp%d"`
and the partition number gets a `p` separator.

### Handle

Digit-ending disk names always take p before the partition.

### Verified-output
```
$ losetup -f --show -P disk.img
/dev/loop0
$ lsblk -o NAME,TYPE /dev/loop0
NAME      TYPE
loop0     loop
`-loop0p1 part
```

docker ubuntu:24.04 (privileged), util-linux 2.39.3, kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

`disk.img` holds a partition table with one partition, and `-P` asks the
kernel to scan it. `losetup` printed `/dev/loop0`. What is the partition's
device name in the `lsblk` tree?

#### Code

```sh
losetup -f --show -P disk.img
lsblk -o NAME,TYPE /dev/loop0
```

#### Options

- A) `loop0p1`
- B) `loop01`
- C) `loop1`
- D) `loop0p0`

#### Answer

A

#### Why not

- B) Applies the `sda1`-style bare-digit suffix; a name that already ends
  in a digit gets the `"%sp%d"` form with a `p`.
- C) Treats the partition as a second loop device, as when one is attached
  by offset; `-P` creates a partition node under `loop0`.
- D) Partition numbers start at 1, so the first partition is `p1`.

## linux-L1-03-disks-filesystems-basics-q22

```yaml
id: linux-L1-03-disks-filesystems-basics-q22
skill: linux
level: L1
lesson: linux-L1-03-disks-filesystems-basics
format: fill-blank
difficulty: 1
tags: [tmpfs, mount, cli]
source: https://man7.org/linux/man-pages/man5/tmpfs.5.html
last-verified: 2026-09-26
status: verified
title: A disk made of RAM
intent: [refresh]
variant-of: linux-L1-03-disks-filesystems-basics-q10
```

### Stem

Fill the blank to mount a 64 MiB memory-backed scratch filesystem — no
device needed.

### Code

```sh
mount -t ____ -o size=64m tmpfs /mnt/scratch
```

### Answer

`tmpfs`

### Why

tmpfs(5) keeps files in memory (swappable) and needs no block device, so
the "device" field is a free-form label; `size=` caps it. Its example is
exactly `mount -t tmpfs -o size=10M tmpfs /mnt/mytmpfs`.

### Handle

tmpfs needs a type and a size, never a device.

### Verified-output
```
$ mount -t tmpfs -o size=64m tmpfs /mnt/scratch
$ df -h /mnt/scratch
Filesystem      Size  Used Avail Use% Mounted on
tmpfs            64M     0   64M   0% /mnt/scratch
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

