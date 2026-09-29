---
lesson: linux-L2-07-filesystems-mounts
title: "Filesystems, mounts & fstab"
skill: linux
track: io-storage
level: L2
status: verified
version-pin: "Linux kernel 6.x"
question-count: 24
schema: 2
updated: 2026-09-25
---

## linux-L2-07-filesystems-mounts-q01

```yaml
id: linux-L2-07-filesystems-mounts-q01
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: cloze-config
difficulty: 2
tags: [fstab, mount-options]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Say nothing, write defaults
intent: [learn, refresh]
```

### Stem

Complete the fstab entry so the filesystem mounts with the standard default
option set (rw, suid, dev, exec, auto, nouser, async).

### Config

```conf
UUID=6cfa8a3c-3a2e-4bcd-9f01-52ce18b7a5d4  /data  ext4  ____  0  2
```

### Answer

`defaults`

### Why

`defaults` is the mount(8) shorthand for exactly that option set. fstab(5)
notes "the usual convention is to use at least "defaults" keyword" in the
fourth field — and as a placeholder it keeps the dump and fsck fields in
positions five and six.

### Handle

Nothing special to say still gets written as defaults.

## linux-L2-07-filesystems-mounts-q02

```yaml
id: linux-L2-07-filesystems-mounts-q02
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: mcq
difficulty: 2
tags: [fstab, fsck, fs-passno]
source: https://man7.org/linux/man-pages/man5/fstab.5.html
last-verified: 2026-09-26
status: verified
title: Field six, not field five
intent: [refresh]
trap: true
```

### Stem

In the fstab entry `UUID=… / ext4 defaults 0 1`, what does the final field
(`1`) control?

### Options

- A) The order filesystems are mounted at boot, with the root filesystem
  first
- B) How often the dump backup utility should include this filesystem in
  a backup
- C) How many times boot retries this mount before it drops to an emergency
  shell
- D) The fsck check order at boot, with `1` reserved for the root filesystem

### Answer

D

### Why

fstab(5): the sixth field, `fs_passno`, orders filesystem checks at boot
time. The root filesystem should be `1`, other checked filesystems `2`, and
`0` (or omitted) means "do not check".

### Why not

- A) Mount order follows the order of entries (and systemd dependencies),
  not this field.
- B) Dump frequency is the *fifth* field, `fs_freq` — the off-by-one-field
  error this question inoculates against.
- C) No retry counter exists in fstab; `nofail` is how absence is tolerated.

### Handle

Field five is dump, field six is fsck order.

## linux-L2-07-filesystems-mounts-q03

```yaml
id: linux-L2-07-filesystems-mounts-q03
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: mcq
difficulty: 2
tags: [uuid, device-naming, fstab]
source: https://man7.org/linux/man-pages/man5/fstab.5.html
last-verified: 2026-09-26
status: verified
title: sdb is a seating order
intent: [learn, refresh]
```

### Stem

A teammate's fstab uses `/dev/sdb1` in the first field and you suggest
`UUID=…`. What is the argument?

### Options

- A) Disk detection order can change between boots, so `sdb1` may name
  another disk
- B) The kernel resolves UUID lookups faster than it resolves plain device
  paths
- C) UUID entries let unprivileged users mount the filesystem; paths do not
- D) Plain device paths are deprecated in fstab and log a warning at every
  boot

### Answer

A

### Why

fstab(5) calls LABEL= or UUID= "the recommended method, as device names are
often a coincidence of hardware detection order, and can change when other
disks are added or removed." The UUID lives in the superblock and travels
with the filesystem, whatever node it surfaces as.

### Why not

- B) Both resolve to the same block device before mounting; speed is
  identical.
- C) User-mountability is the `user` option's job, field four not field one.
- D) Device paths remain fully supported; nothing warns.

### Handle

Device names follow detection order; UUIDs follow the filesystem.

## linux-L2-07-filesystems-mounts-q04

```yaml
id: linux-L2-07-filesystems-mounts-q04
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: command-recall
difficulty: 2
tags: [blkid, uuid, cli]
source: https://man7.org/linux/man-pages/man8/blkid.8.html
last-verified: 2026-09-26
status: verified
title: Where UUIDs come from
intent: [learn, refresh]
```

### Stem

You are writing an fstab entry and need the filesystem UUID of each block
device. Which command prints them?

### Answer

`blkid` (accepted: `lsblk -f`)

### Why

`blkid` probes block devices and prints their UUID, LABEL and TYPE from the
superblock — the canonical companion to editing fstab. `lsblk -f` shows the
same fields arranged as the device tree.

### Handle

blkid reads UUID and type straight from the superblock.

## linux-L2-07-filesystems-mounts-q05

```yaml
id: linux-L2-07-filesystems-mounts-q05
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: mcq
difficulty: 2
tags: [noatime, mount-options, atime]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Reading without writing
intent: [learn]
```

### Stem

What changes when a filesystem is mounted with `noatime`?

### Options

- A) Writes stop updating the file's modification time, so mtime freezes at
  mount
- B) The filesystem turns read-only for regular users while root can still
  write
- C) Reads stop updating the file's last-access time, removing a write per
  read
- D) Access-time updates are batched in memory and flushed to disk once a
  day

### Answer

C

### Why

`noatime` tells the kernel not to update inode access times on reads —
turning read-mostly workloads from read+write into pure reads. mount(8)
notes it also implies `nodiratime`. It is a common tuning option for
databases and busy caches.

### Why not

- A) mtime is untouched; only atime handling changes.
- B) atime is metadata bookkeeping, unrelated to write permission.
- D) Distorts `relatime`, the kernel default, which updates atime only when
  it is not newer than mtime/ctime or is over a day old — no batching.

### Handle

noatime stops reads from writing access times.

## linux-L2-07-filesystems-mounts-q06

```yaml
id: linux-L2-07-filesystems-mounts-q06
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: what-breaks
difficulty: 2
tags: [umount, target-busy, fuser]
source: https://man7.org/linux/man-pages/man1/fuser.1.html
last-verified: 2026-09-26
status: verified
title: Somebody is still in there
intent: [refresh]
```

### Stem

An unmount fails before a disk swap. What does the error mean, and what is
the right first move?

### Scenario

```sh
$ sudo umount /mnt/backup
umount: /mnt/backup: target is busy.
```

### Options

- A) Dirty pages are still waiting for writeback; run `sync` and retry the
  unmount
- B) A process has a file or working directory inside; find it with
  `fuser -vm`
- C) The superblock was damaged by an unclean shutdown and needs a full fsck
  first
- D) An fstab entry pins the mount in place; comment the line out and retry
  it

### Answer

B

### Why

"Target is busy" means the mount is still referenced: open files, a
process cwd, or an active loop/bind. `fuser -m` shows all processes using
the mounted filesystem (with `-v` naming them and how); then you can stop
or migrate them and unmount cleanly, instead of reaching for `umount -l`
and leaving a detached filesystem behind.

### Why not

- A) Dirty pages are flushed by umount itself; they never cause EBUSY.
- C) Corruption produces I/O or mount errors, not busy-on-unmount.
- D) fstab describes what *can* be mounted; it holds no runtime reference.

### Handle

Busy means referenced; fuser -vm names who.

### Verified-output
```
$ umount /mnt/backup
umount: /mnt/backup: target is busy.
exit=32
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); a shell sat in /mnt/backup (a tmpfs) during the unmount

## linux-L2-07-filesystems-mounts-q07

```yaml
id: linux-L2-07-filesystems-mounts-q07
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: cloze-config
difficulty: 3
tags: [bind-mounts, fstab]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Same files, second door
intent: [refresh, polish]
```

### Stem

Complete the fstab entry so the directory tree at `/srv/appdata` also
appears at `/var/www/data` — a second view of the same files, no new
filesystem.

### Config

```conf
/srv/appdata  /var/www/data  none  ____  0  0
```

### Answer

`bind`

### Why

A bind mount remounts part of the existing file hierarchy at a second
place; mount(8) documents the fstab form with the source path in field one,
fstype `none`, and `bind` among the options. Writes through either path hit
the same inodes.

### Handle

bind shows one directory tree at a second path.

## linux-L2-07-filesystems-mounts-q08

```yaml
id: linux-L2-07-filesystems-mounts-q08
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: mcq
difficulty: 3
tags: [tmpfs, memory-backed-fs]
source: https://man7.org/linux/man-pages/man5/tmpfs.5.html
last-verified: 2026-09-26
status: verified
title: RAM, but negotiable
intent: [learn, polish]
trap: true
```

### Stem

Where do files written to a tmpfs mount actually live?

### Options

- A) In kernel memory, swappable under pressure, and lost at unmount or
  reboot
- B) In a hidden sparse file on the root filesystem, deleted at every
  shutdown
- C) Pinned in RAM, never swapped, and kept until each file is deleted by
  hand
- D) In memory first, then journaled lazily to a disk area in the background

### Answer

A

### Why

tmpfs(5): the filesystem keeps all files in virtual memory, "can employ
swap space when physical memory" runs short, is capped at `size=50%` of RAM
by default, and everything is lost when it is unmounted. That mix — cheap,
bounded, volatile — is why POSIX shared memory lives on a tmpfs at
/dev/shm.

### Why not

- B) Loopback-file thinking; tmpfs has no backing file anywhere.
- C) Describes ramfs (and locked hugetlbfs pages); tmpfs is deliberately
  swappable unless mounted `noswap` (Linux 6.4+).
- D) There is no disk side at all — nothing survives a reboot.

### Handle

tmpfs lives in swappable memory and dies with the mount.

## linux-L2-07-filesystems-mounts-q09

```yaml
id: linux-L2-07-filesystems-mounts-q09
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: command-recall
difficulty: 2
tags: [findmnt, mounts, cli]
source: https://man7.org/linux/man-pages/man8/findmnt.8.html
last-verified: 2026-09-26
status: verified
title: The mount table as a tree
intent: [learn]
```

### Stem

Which command lists all mounted filesystems as a tree, showing source
device, filesystem type and mount options for each?

### Answer

`findmnt`

### Why

`findmnt` reads `/proc/self/mountinfo` (falling back to fstab/mtab on
request) and renders TARGET/SOURCE/FSTYPE/OPTIONS as an indented tree — the
modern replacement for eyeballing `mount` output, with filters like
`findmnt -t ext4` or `findmnt /dev/sdb1`.

### Handle

findmnt draws the live mount table as a tree.

## linux-L2-07-filesystems-mounts-q10

```yaml
id: linux-L2-07-filesystems-mounts-q10
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: predict-run
difficulty: 3
tags: [findmnt, mount-point-resolution]
source: https://man7.org/linux/man-pages/man8/findmnt.8.html
last-verified: 2026-09-26
status: verified
title: Which filesystem am I on
intent: [refresh, polish]
```

### Stem

In this container `/var/log` is a plain directory, not a mount point. Type
exactly what the command prints.

### Code

```sh
findmnt -n -o TARGET -T /var/log
```

### Answer

`/`

### Why

findmnt(8): with `-T`, "if path is not a mountpoint file or directory, then
findmnt checks the path elements in reverse order to get the mountpoint."
`/var/log` lives on the root filesystem, so the enclosing mount is `/`.
That makes `findmnt -T <any-path>` the one-liner for "which filesystem does
this directory actually live on".

### Handle

findmnt -T walks up to the enclosing mount.

### Deeper

What does plain `findmnt /var/log` print? Nothing — it exits 1, because
without `-T` the path must itself be a mount target.

### Verified-output
```
$ findmnt -n -o TARGET -T /var/log
/
$ findmnt -n -o TARGET /var/log
exit=1
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

In this container `/var/log` is a plain directory, not a mount point.
What does the command print?

#### Code

```sh
findmnt -n -o TARGET -T /var/log
```

#### Options

- A) `/var/log`, the path itself, reported as its own target
- B) `/`, the mount point of the filesystem holding the path
- C) Nothing, and it exits 1, because the path is no mount point
- D) `/var`, the directory one level above the given path

#### Answer

B

#### Why not

- A) findmnt reports a path as its own target only when it is a
  mountpoint; here `-T` walks up the path elements instead.
- C) That is plain `findmnt /var/log` without `-T`, which exits 1; `-T`
  exists precisely to resolve non-mountpoint paths.
- D) `-T` keeps walking up until it reaches a mountpoint; `/var` is an
  ordinary directory on the root filesystem too.

## linux-L2-07-filesystems-mounts-q11

```yaml
id: linux-L2-07-filesystems-mounts-q11
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: fill-blank
difficulty: 2
tags: [remount, mount-options, cli]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Freeze it in place
intent: [refresh]
```

### Stem

Fill the blank to switch the already-mounted filesystem to read-only
without unmounting it.

### Code

```sh
mount -o ____,ro /data
```

### Answer

`remount`

### Why

`-o remount` changes the flags of an already-mounted filesystem; it "does
not change device or mount point". `remount,ro` is the standard move before
an fsck or image copy on a filesystem you cannot take offline. It fails
with EBUSY while any file is still open for writing (mount(2)).

### Handle

remount changes options without detaching the filesystem.

### Verified-output
```
$ mount -o remount,ro /data
exit=0
$ touch /data/after.txt
touch: cannot touch '/data/after.txt': Read-only file system
exit=1
$ findmnt -n -o OPTIONS /data
ro,relatime,inode64
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); /data is a tmpfs

## linux-L2-07-filesystems-mounts-q12

```yaml
id: linux-L2-07-filesystems-mounts-q12
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: what-breaks
difficulty: 3
tags: [nofail, fstab, boot-failure]
source: https://man7.org/linux/man-pages/man5/systemd.mount.5.html
last-verified: 2026-09-26
status: verified
title: The drive that held boot hostage
intent: [refresh, polish]
trap: true
```

### Stem

fstab has `/dev/sdc1 /mnt/usb ext4 defaults 0 2` for an external drive that
should mount whenever present. With it unplugged, the server boots into
emergency mode — which edit fixes that?

### Scenario

Boot halts with `Dependency failed for /mnt/usb` and lands in the
emergency shell.

### Options

- A) Add `noauto`, so boot no longer tries to mount the drive by itself
- B) Change the sixth field from 2 to 0, so boot skips checking the drive
- C) Add `nofail`, so boot carries on when the device is absent
- D) Replace `defaults` with `rw`, so the entry stops being mandatory

### Answer

C

### Why

By default systemd makes `local-fs.target` require every `auto` fstab
entry, so a missing device fails the boot. systemd.mount(5): "With nofail,
this mount will be only wanted, not required, by local-fs.target", and "the
boot will continue ... regardless whether the mount point can be mounted
successfully" — while a drive plugged in at boot is still mounted.

### Why not

- A) `noauto` stops the boot failure but also stops automatic mounting —
  the drive would need a manual `mount` every time.
- B) Field six governs fsck order; the failing dependency is the mount
  itself, not the check.
- D) `rw` is already part of `defaults`; option spelling does not change
  the dependency.

### Handle

nofail keeps the mount but drops the boot dependency.

## linux-L2-07-filesystems-mounts-q13

```yaml
id: linux-L2-07-filesystems-mounts-q13
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: tap-line
difficulty: 2
tags: [fstab, shell-redirection, scripting]
source: https://man7.org/linux/man-pages/man1/bash.1.html
last-verified: 2026-09-26
status: verified
title: One angle bracket short
intent: [polish]
trap: true
```

### Stem

A PR adds this provisioning script. The first host it ran on failed to find
its root filesystem at the next boot. Which line did it?

### Code

```sh
#!/bin/bash
# add-disk.sh UUID: register a new data disk at /data
set -e
mkdir -p /data
echo "UUID=$1 /data ext4 defaults,nofail 0 2" > /etc/fstab
echo "added /data"
```

### Bug

`>` truncates fstab — every existing entry, root included, is replaced.

### Answer

5

### Why

`>` opens the target for writing and truncates it first; only `>>` appends.
The script succeeds, prints "added /data", and leaves a one-line fstab with
no `/` or `/boot` entry. The entry itself is well-formed — the redirection
is the bug.

### Why not

- Line 3: `set -e` only stops on failing commands; the clobbering write
  succeeds.
- Line 4: creating the mount point is required and harmless.

### Handle

`>` replaces the file; `>>` appends to it.

### Verified-output
Run against a scratch copy of a three-line fstab:

```
$ wc -l /etc/fstab
3 /etc/fstab
$ bash add-disk.sh 9a8b7c6d-1234-4f00-9abc-def012345678
added /data
$ cat /etc/fstab
UUID=9a8b7c6d-1234-4f00-9abc-def012345678 /data ext4 defaults,nofail 0 2
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

A PR adds this provisioning script. The first host it ran on failed to
find its root filesystem at the next boot. What caused it?

#### Code

```sh
#!/bin/bash
# add-disk.sh UUID: register a new data disk at /data
set -e
mkdir -p /data
echo "UUID=$1 /data ext4 defaults,nofail 0 2" > /etc/fstab
echo "added /data"
```

#### Options

- A) Line 3: `set -e` aborts on the existing /data, leaving fstab half-written
- B) Line 5: pass number 2 makes boot fsck /data before root, and that fails
- C) Line 5: `>` truncates /etc/fstab, dropping every entry, root included
- D) Line 5: `nofail` lets systemd skip every mount it cannot reach, root too

#### Answer

C

#### Why not

- A) `mkdir -p` succeeds when /data already exists, and an abort there
  would leave fstab untouched; the run printed `added /data`.
- B) Pass 2 orders /data's check after root's pass 1 (fstab(5)); it
  cannot make the root entry disappear.
- D) `nofail` makes only its own mount wanted instead of required
  (systemd.mount(5)); root is missing because its line is gone.

## linux-L2-07-filesystems-mounts-q14

```yaml
id: linux-L2-07-filesystems-mounts-q14
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: predict-run
difficulty: 3
tags: [bind-mounts, read-only]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Read-only is per door
intent: [refresh, polish]
trap: true
```

### Stem

`/srv/appdata` holds `f.txt`. After these commands, what does `ls` print?
Type the output.

### Code

```sh
mount --bind -o ro /srv/appdata /var/www/data
touch /srv/appdata/new.txt
ls /var/www/data
```

### Answer

```
f.txt
new.txt
```

### Why

A bind mount is a second view of the same files, and mount(8) documents
that `ro` on a bind applies to the VFS mountpoint only. Writes through the
original path still succeed and show up through the read-only view at once;
only writes *via* `/var/www/data` are refused.

### Handle

A read-only bind guards one path, not the files.

### Verified-output
```
$ mount --bind -o ro /srv/appdata /var/www/data
$ touch /srv/appdata/new.txt
$ ls /var/www/data
f.txt
new.txt
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

`/srv/appdata` holds `f.txt`. What do these commands print?

#### Code

```sh
mount --bind -o ro /srv/appdata /var/www/data
touch /srv/appdata/new.txt
ls /var/www/data
```

#### Options

- A) `f.txt` alone; the read-only view is fixed at bind time
- B) `new.txt` alone; the bind hides what the directory held before
- C) An EROFS error from `touch`, then `f.txt` alone from `ls`
- D) `f.txt` and `new.txt`; both paths reach the same files

#### Answer

D

#### Why not

- A) A bind is a live second view of the same directory, not a copy;
  a change through either path shows through the other at once.
- B) The bind hides only what `/var/www/data` held before; what it shows
  is `/srv/appdata`'s own contents, `f.txt` included.
- C) mount(8): `ro` on a bind applies to that mountpoint only;
  `/srv/appdata` stays writable.

## linux-L2-07-filesystems-mounts-q15

```yaml
id: linux-L2-07-filesystems-mounts-q15
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: read-the-output
difficulty: 3
tags: [findmnt, fstab, verify]
source: https://man7.org/linux/man-pages/man8/findmnt.8.html
last-verified: 2026-09-26
status: verified
title: Zero errors, still wrong
intent: [polish]
```

### Stem

Before rebooting, you check a teammate's new fstab line with
`findmnt --verify`. It exits 0 — what has to change before the reboot?

### Output

```
$ cat fstab.new
UUID=e9cf2711-6e15-4ce7-a1b4-fff3dda2a12c /var/data ext5 defaults,nofail 0 2
$ findmnt --verify --tab-file fstab.new

0 parse errors, 0 errors, 2 warnings
/var/data
   [W] ext5 seems unsupported by the current kernel
   [W] ext5 does not match with on-disk ext4
```

### Options

- A) The UUID: findmnt could not match it to any block device on this host
- B) The type: `ext5` is a typo, and the filesystem on disk is really ext4
- C) Nothing: exit 0 with no errors means the line mounts, warnings or not
- D) The options: `nofail` masks the mismatch and has to be dropped first

### Answer

B

### Why

findmnt(8): `--verify` checks the table's "parsability and usability", and
here it found the device (it read the on-disk type) but the requested type
is one the kernel does not support. The mount would fail at boot — and with
`nofail`, fail quietly. After `ext5` became `ext4` the same check printed
"Success, no errors or warnings detected".

### Why not

- A) The second warning compares against the on-disk type, which means the
  UUID resolved.
- C) Warnings are how `--verify` flags unusable entries; the exit code alone
  hides them.
- D) `nofail` only tolerates a missing device; it neither causes nor masks
  a type mismatch.

### Handle

Read findmnt --verify's warnings, not just its exit code.

### Verified-output
The Output above is verbatim (UUID from a real 64 MiB ext4 image on a
loop device; `/var/data` existed, and the command exited 0). findmnt
writes the summary line to stderr, so where it lands depends on
buffering. After fixing the type, the same command printed `Success, no
errors or warnings detected`.
docker ubuntu:24.04 (privileged), util-linux 2.39.3, kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

Before rebooting, you check a teammate's new fstab line with
`findmnt --verify`. It exits 0 — what has to change before the reboot?

#### Code

```
$ cat fstab.new
UUID=e9cf2711-6e15-4ce7-a1b4-fff3dda2a12c /var/data ext5 defaults,nofail 0 2
$ findmnt --verify --tab-file fstab.new

0 parse errors, 0 errors, 2 warnings
/var/data
   [W] ext5 seems unsupported by the current kernel
   [W] ext5 does not match with on-disk ext4
```

#### Options

- A) The UUID: findmnt could not match it to any block device on this host
- B) The type: `ext5` is a typo, and the filesystem on disk is really ext4
- C) Nothing: exit 0 with no errors means the line mounts, warnings or not
- D) The options: `nofail` masks the mismatch and has to be dropped first

#### Answer

B

#### Why not

- A) The second warning compares against the on-disk type, which means the
  UUID resolved.
- C) Warnings are how `--verify` flags unusable entries; the exit code alone
  hides them.
- D) `nofail` only tolerates a missing device; it neither causes nor masks
  a type mismatch.

## linux-L2-07-filesystems-mounts-q16

```yaml
id: linux-L2-07-filesystems-mounts-q16
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: review-diff
difficulty: 3
tags: [nofail, fstab, shadowed-files]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: Uploads to the wrong disk
intent: [polish]
```

### Stem

A PR adds the uploads volume to fstab; the upload service writes into
`/srv/uploads` from the moment it starts. Which line do you block, and
which comment names the real risk?

### Diff

```diff
--- a/etc/fstab
+++ b/etc/fstab
@@ -1,2 +1,3 @@
 UUID=6cfa8a3c-3a2e-4bcd-9f01-52ce18b7a5d4  /      ext4  defaults         0  1
 UUID=0c1d2e3f-4a5b-6c7d-8e9f-a0b1c2d3e4f5  /boot  ext4  defaults         0  2
+UUID=9a8b7c6d-1234-4f00-9abc-def012345678  /srv/uploads  ext4  defaults,nofail  0  2
```

### Comments

- A) fs_passno 2 adds an fsck to every boot; data volumes should use 0 to
  boot fast
- B) Use the `/dev/sdc1` path here; UUIDs change when a volume is restored
  from backup
- C) `defaults` already includes `nofail`, so repeating it here is only
  noise
- D) If the volume is missing, uploads land on `/` and vanish under the
  mount later

### Answer

line 6, D

### Why

`nofail` lets boot continue without the volume, but the service still
starts and writes into the bare `/srv/uploads` directory on the root
filesystem. When the volume mounts later, mount(8) makes the directory's
previous contents invisible — those uploads are hidden and still eating
space on `/`. Keep `nofail` only if the service is also made to depend on
the mount.

### Why not

- A) A pass-2 fsck on a clean journaled filesystem is a quick replay check;
  it is not the risk here.
- B) Restores preserve the superblock UUID; device names are what shift.
- C) `defaults` is rw,suid,dev,exec,auto,nouser,async — no `nofail`.

### Handle

nofail without a service dependency writes under the mount point.

### Launch

#### Format

debug-snippet

#### Stem

A PR adds the uploads volume to fstab; the upload service writes into
`/srv/uploads` from the moment it starts. Which review comment names the
real risk?

#### Code

```diff
--- a/etc/fstab
+++ b/etc/fstab
@@ -1,2 +1,3 @@
 UUID=6cfa8a3c-3a2e-4bcd-9f01-52ce18b7a5d4  /      ext4  defaults         0  1
 UUID=0c1d2e3f-4a5b-6c7d-8e9f-a0b1c2d3e4f5  /boot  ext4  defaults         0  2
+UUID=9a8b7c6d-1234-4f00-9abc-def012345678  /srv/uploads  ext4  defaults,nofail  0  2
```

#### Options

- A) If the volume is missing, uploads land on `/` and vanish under the
  mount later
- B) fs_passno 2 adds an fsck to every boot; data volumes should use 0 to
  boot fast
- C) Use the `/dev/sdc1` path here; UUIDs change when a volume is restored
  from backup
- D) `defaults` already includes `nofail`, so repeating it here is only
  noise

#### Answer

A

#### Why not

- B) A pass-2 fsck on a clean journaled filesystem is a quick replay check;
  it is not the risk here.
- C) Restores preserve the superblock UUID; device names are what shift.
- D) `defaults` is rw,suid,dev,exec,auto,nouser,async — no `nofail`.

## linux-L2-07-filesystems-mounts-q17

```yaml
id: linux-L2-07-filesystems-mounts-q17
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: case-file
difficulty: 3
tags: [df, du, lsof, deleted-open-files]
source: https://man7.org/linux/man-pages/man8/lsof.8.html
last-verified: 2026-09-26
status: verified
title: The log nobody can see
intent: [refresh, polish]
```

### Stem

Work the disk alert from symptom to fix: three reads of the evidence.

### Scenario

On-call page: `/var/log/app` is at 59% and climbing, yet a colleague's
`du` finds almost nothing there. Someone deleted a large log earlier. The
captures below are from the live host.

### Step 1

#### Format

read-the-output

#### Stem

What do the two views tell you?

#### Output

```
$ df -h /var/log/app
Filesystem      Size  Used Avail Use% Mounted on
tmpfs           512M  300M  212M  59% /var/log/app
$ du -sh /var/log/app
0	/var/log/app
```

#### Options

- A) 300M is allocated to data that no path reaches, so only `df` counts it
- B) `du` rounds everything below one gigabyte down to zero in `-h` mode
- C) `df` is stale; the kernel updates its counters at the next `sync`
- D) The files live in a subdirectory `du -s` skips because it is hidden

#### Why not

- B) `-h` scales units; it reports small sizes as K or M, never as 0.
- C) `df` reads live counters from the filesystem; `sync` deallocates
  nothing.
- D) `du` walks hidden (dot) directories like any others.

### Step 2

#### Format

command-recall

#### Stem

Which `lsof` invocation lists open files that have been unlinked?

### Step 3

#### Format

mcq

#### Stem

It returns the capture below. The service cannot be restarted until the
maintenance window. What frees the space now?

```
COMMAND PID USER   FD   TYPE DEVICE  SIZE/OFF NLINK NODE NAME
sleep   176 root    3w   REG  0,50  314572800     0    2 /var/log/app/scratch.log (deleted)
```

#### Options

- A) Run `rm -f /var/log/app/scratch.log` again, this time forcing it
- B) Truncate the file through its descriptor: `: > /proc/176/fd/3`
- C) Run `sync` so the kernel writes out and releases the deleted blocks
- D) Remount `/var/log/app` read-only so the writer's descriptor is closed

#### Why not

- A) The name is already gone; `rm` has nothing left to remove.
- C) `sync` flushes dirty data; it cannot deallocate an open inode.
- D) The remount fails while a file is open for writing, and it closes
  nothing.

### Answer

1: A
2: `lsof +L1` (accepted: `lsof +aL1 /var/log/app`)
3: B

### Why

`df` counts the filesystem's allocated blocks; `du` adds up files it can
reach by name. lsof(8): `+L1` "will select open files that have been
unlinked" (NLINK 0). The inode stays alive while PID 176 holds fd 3, and
`/proc/176/fd/3` still reaches it — truncating through that path frees the
300M without touching the process.

### Handle

Deleted-but-open files: find them with lsof +L1, truncate via /proc.

### Verified-output
All captures above are verbatim from one live run; after
`: > /proc/176/fd/3`, the next `df -h /var/log/app` showed `Used 0`.
docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

`df` shows 300M used on /var/log/app, `du` finds nothing, and
`lsof +L1` returns the line below. The service cannot restart until the
maintenance window; what frees the space now?

#### Code

```
COMMAND PID USER   FD   TYPE DEVICE  SIZE/OFF NLINK NODE NAME
sleep   176 root    3w   REG  0,50  314572800     0    2 /var/log/app/scratch.log (deleted)
```

#### Options

- A) Run `rm -f /var/log/app/scratch.log` again, this time forcing it
- B) Run `sync` so the kernel writes out and releases the deleted blocks
- C) Truncate the file through its descriptor: `: > /proc/176/fd/3`
- D) Remount `/var/log/app` read-only so the writer's descriptor is closed

#### Answer

C

#### Why not

- A) The name is already gone; `rm` has nothing left to remove.
- B) `sync` flushes dirty data; it cannot deallocate an open inode.
- D) The remount fails while a file is open for writing, and it closes
  nothing.

## linux-L2-07-filesystems-mounts-q18

```yaml
id: linux-L2-07-filesystems-mounts-q18
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: parsons
difficulty: 2
tags: [fstab, blkid, findmnt]
source: https://man7.org/linux/man-pages/man8/findmnt.8.html
last-verified: 2026-09-26
status: verified
title: Persist it, then prove it
intent: [learn, refresh]
```

### Stem

`/data` already exists as an empty directory. Arrange the lines to put a
filesystem on `/dev/sdc1` and make it mount at `/data` on every boot,
checking the fstab edit before anything relies on it.

### Lines

```sh
mkfs.ext4 /dev/sdc1
blkid /dev/sdc1
echo 'UUID=<uuid-from-blkid> /data ext4 defaults,nofail 0 2' | sudo tee -a /etc/fstab
findmnt --verify
mount /data
```

### Decoys

- `echo '...' > /etc/fstab` — `>` truncates the file and deletes every other
  entry
- `mount /dev/sdc1 /data` — mounts today but proves nothing about the fstab
  line
- `sudo echo '...' >> /etc/fstab` — the redirection runs in your unprivileged
  shell, not under sudo

### Answer

in order

### Why

`mkfs` creates the UUID that `blkid` then reads; the fstab line needs that
UUID; `findmnt --verify` checks the edited table before it matters; and
`mount /data` with only a mount point looks the entry up in fstab — the
same path boot will take.

### Handle

mkfs, read the UUID, append, verify, mount by mount point.

### Launch

#### Format

order-steps

#### Stem

`/data` already exists as an empty directory. Order the steps to put a
filesystem on `/dev/sdc1` and make it mount at `/data` on every boot,
checking the fstab edit before anything relies on it.

#### Steps

- A) `findmnt --verify`
- B) `mkfs.ext4 /dev/sdc1`
- C) `mount /data`
- D) `echo 'UUID=<uuid-from-blkid> /data ext4 defaults,nofail 0 2' | sudo tee -a /etc/fstab`
- E) `blkid /dev/sdc1`

#### Answer

B, E, D, A, C

## linux-L2-07-filesystems-mounts-q19

```yaml
id: linux-L2-07-filesystems-mounts-q19
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: min-edit
difficulty: 2
tags: [tmpfs, mount-options]
source: https://man7.org/linux/man-pages/man5/tmpfs.5.html
last-verified: 2026-09-26
status: verified
title: Half the RAM, uninvited
intent: [refresh]
```

### Stem

A CI job wants a 64 MiB RAM scratch area, but `df` reports 4.0G for it on
an 8 GB runner. Make the smallest edit.

### Code

```sh
mount -t tmpfs tmpfs /mnt/scratch
df -h /mnt/scratch
```

### Answer

Add `-o size=64m` to the mount line (`mount -t tmpfs -o size=64m tmpfs
/mnt/scratch`). Also accepted: `size=64M`, `size=67108864`.

### Expected

```
Filesystem      Size  Used Avail Use% Mounted on
tmpfs            64M     0   64M   0% /mnt/scratch
```

### Why

tmpfs(5): "The default, when neither size nor nr_blocks is specified, is
size=50%" of physical RAM. The cap is an upper limit, not a reservation —
but a runaway job can still fill half the machine's memory without it.

### Handle

tmpfs without size= may grow to half of RAM.

### Verified-output
```
$ mount -t tmpfs tmpfs /mnt/scratch
$ df -h /mnt/scratch
Filesystem      Size  Used Avail Use% Mounted on
tmpfs           3.9G     0  3.9G   0% /mnt/scratch
$ mount -t tmpfs -o size=64m tmpfs /mnt/scratch
$ df -h /mnt/scratch
Filesystem      Size  Used Avail Use% Mounted on
tmpfs            64M     0   64M   0% /mnt/scratch
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6); VM with 7.7 GiB RAM (the default is half)

### Launch

#### Format

fill-blank

#### Stem

A CI job wants a 64 MiB RAM scratch area, but `df` reports 4.0G for it
on an 8 GB runner. Fill the blank to cap it.

#### Code

```sh
mount -t tmpfs -o ____ tmpfs /mnt/scratch
df -h /mnt/scratch
```

#### Answer

`size=64m` (accepted: `size=64M`, `size=67108864`)

## linux-L2-07-filesystems-mounts-q20

```yaml
id: linux-L2-07-filesystems-mounts-q20
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: trace-state
difficulty: 3
tags: [mount-stacking, umount]
source: https://man7.org/linux/man-pages/man2/umount.2.html
last-verified: 2026-09-26
status: verified
title: Mounts stack like plates
intent: [polish]
trap: true
```

### Stem

Two tmpfs mounts land on the same directory, then one `umount`. Fill in the
missing listing.

### Code

```sh
mount -t tmpfs tmpfs /m && touch /m/a
mount -t tmpfs tmpfs /m && touch /m/b
umount /m
umount /m
```

### Frames

| Step | After | `ls /m` |
| :---: | --- | --- |
| 1 | first mount, `touch /m/a` | a |
| 2 | second mount, `touch /m/b` | b |
| 3 | first `umount /m` | ? |
| 4 | second `umount /m` | (empty) |

### Answer

`a`

### Why

Since Linux 2.4 "multiple mounts can be stacked on the same mount point"
(mount(2)); the one beneath is hidden, not replaced. umount(2) removes "the
attachment of the (topmost) filesystem mounted on target", so the first
tmpfs — still holding `a` — is visible again. The second `umount` reveals
the original empty directory.

### Handle

umount peels the top mount; the one below reappears.

### Verified-output
```
step1 ls: a
step2 ls: b
step3 ls: a
step4 ls: 
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6) (printed `ls /m` after each step)

### Launch

#### Format

predict-output

#### Stem

Two tmpfs mounts land on the same empty directory, then one `umount`.
What does `ls /m` print after it?

#### Code

```sh
mount -t tmpfs tmpfs /m && touch /m/a    # ls /m prints: a
mount -t tmpfs tmpfs /m && touch /m/b    # ls /m prints: b
umount /m                                # ls /m prints: ?
```

#### Options

- A) `a`, the first tmpfs uncovered again by removing the top one
- B) `b`, since umount detaches the oldest mount at that path first
- C) Nothing; one umount clears every mount stacked on the path
- D) `a b`, since stacked mounts merge their files like an overlay

#### Answer

A

#### Why not

- B) umount(2) removes the topmost filesystem mounted on the target;
  the older one is what reappears.
- C) Each umount peels one layer; a second `umount /m` is what reveals
  the empty directory.
- D) Plain mounts stack and hide, they do not merge; the run shows only
  `a` after the first umount.

## linux-L2-07-filesystems-mounts-q21

```yaml
id: linux-L2-07-filesystems-mounts-q21
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: predict-run
difficulty: 2
tags: [bind-mounts, read-only]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: The locked side door
intent: [learn, refresh]
variant-of: linux-L2-07-filesystems-mounts-q14
```

### Stem

Same read-only bind, now written through the bound path. Type the line
`touch` prints.

### Code

```sh
mount --bind -o ro /srv/appdata /var/www/data
touch /var/www/data/x.txt
```

### Answer

`touch: cannot touch '/var/www/data/x.txt': Read-only file system`

### Why

The `ro` flag sits on the bind mount's VFS mountpoint, so any write whose
path goes through `/var/www/data` fails with EROFS — even though the same
directory stays writable through `/srv/appdata`.

### Handle

Writes through a read-only bind fail with EROFS.

### Verified-output
```
$ mount --bind -o ro /srv/appdata /var/www/data
$ touch /var/www/data/x.txt
touch: cannot touch '/var/www/data/x.txt': Read-only file system
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

`/srv/appdata` is a writable directory. As root, you bind it read-only
and write through the bound path. What does `touch` print?

#### Code

```sh
mount --bind -o ro /srv/appdata /var/www/data
touch /var/www/data/x.txt
```

#### Options

- A) `touch: cannot touch '/var/www/data/x.txt': Permission denied`
- B) `touch: cannot touch '/var/www/data/x.txt': Operation not permitted`
- C) `touch: cannot touch '/var/www/data/x.txt': Read-only file system`
- D) No output; `x.txt` appears under both paths at once

#### Answer

C

#### Why not

- A) EACCES is a permission-bit refusal, which root passes; a write
  into a read-only mount fails with EROFS instead (open(2)).
- B) EPERM is a privilege refusal; the mount flag stops this write
  regardless of privilege, and it reports EROFS.
- D) Since util-linux 2.27, mount applies options given with `--bind`
  through an extra remount (mount(8)); "ro is ignored on a bind" dates
  from before that.

## linux-L2-07-filesystems-mounts-q22

```yaml
id: linux-L2-07-filesystems-mounts-q22
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: predict-run
difficulty: 2
tags: [findmnt, tmpfs, mount-point-resolution]
source: https://man7.org/linux/man-pages/man8/findmnt.8.html
last-verified: 2026-09-26
status: verified
title: Is the cache on disk
intent: [refresh]
variant-of: linux-L2-07-filesystems-mounts-q10
```

### Stem

A service keeps its cache at `/dev/shm/cache.db` and a teammate asks whether
it survives a reboot. Type exactly what this prints.

### Code

```sh
findmnt -n -o FSTYPE -T /dev/shm/cache.db
```

### Answer

`tmpfs`

### Why

`-T` resolves any path to its enclosing mount — here `/dev/shm`, which is a
tmpfs. The cache lives in memory and is gone at reboot.

### Handle

findmnt -T answers which filesystem holds a file.

### Verified-output
```
$ findmnt -n -o FSTYPE -T /dev/shm/cache.db
tmpfs
```

docker ubuntu:24.04 (privileged), kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

predict-output

#### Stem

In this container a service keeps its cache at `/dev/shm/cache.db`, and
a teammate asks whether it survives a reboot. What does this print?

#### Code

```sh
findmnt -n -o FSTYPE -T /dev/shm/cache.db
```

#### Options

- A) `overlay`
- B) `devtmpfs`
- C) `ramfs`
- D) `tmpfs`

#### Answer

D

#### Why not

- A) `overlay` is the container's root filesystem; `-T` stops at the
  nearest enclosing mount, which is `/dev/shm`.
- B) `/dev/shm` is a mount of its own, so the filesystem behind `/dev`
  never answers for files inside it.
- C) ramfs is the older facility without size limits or swap
  (tmpfs(5)); `/dev/shm` is mounted as tmpfs.

## linux-L2-07-filesystems-mounts-q23

```yaml
id: linux-L2-07-filesystems-mounts-q23
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: mcq
difficulty: 3
tags: [relatime, atime, mount-options]
source: https://man7.org/linux/man-pages/man8/mount.8.html
last-verified: 2026-09-26
status: verified
title: The default nobody typed
intent: [refresh, polish]
variant-of: linux-L2-07-filesystems-mounts-q05
```

### Stem

An fstab entry names no atime option at all. On a 6.x kernel, when does
reading a file update its access time?

### Options

- A) On every read, the way POSIX describes, since no option was named
- B) When the old atime is not newer than mtime/ctime, or is over a day old
- C) Never; since 2.6.30 atime stays frozen unless `strictatime` is given
- D) Only for files opened for writing, since reads leave the inode alone

### Answer

B

### Why

mount(8), `relatime`: access time is updated only if the previous one "was
earlier than or equal to the current modify or change time", and "since
Linux 2.6.30, the kernel defaults to the behavior provided by this option"
— plus an update whenever atime is more than one day old.

### Why not

- A) Per-read updates need `strictatime` since 2.6.30.
- C) Confuses the relatime default with `noatime`.
- D) atime is about reads; open mode has nothing to do with it.

### Handle

No atime option means relatime.

## linux-L2-07-filesystems-mounts-q24

```yaml
id: linux-L2-07-filesystems-mounts-q24
skill: linux
level: L2
lesson: linux-L2-07-filesystems-mounts
format: read-the-output
difficulty: 2
tags: [fuser, umount, target-busy]
source: https://man7.org/linux/man-pages/man1/fuser.1.html
last-verified: 2026-09-26
status: verified
title: Parked in the doorway
intent: [refresh]
variant-of: linux-L2-07-filesystems-mounts-q06
```

### Stem

`umount /mnt/backup` said "target is busy", so you ran `fuser -vm`. What is
holding the mount?

### Output

```
$ fuser -vm /mnt/backup
                     USER        PID ACCESS COMMAND
/mnt/backup:         root     kernel mount /mnt/backup
                     root        141 ..c.. sleep
```

### Options

- A) The kernel itself holds it, so only a lazy `umount -l` can detach it
- B) root's shell has a file open for writing somewhere inside the mount
- C) A process named `mount` pins it; killing that process frees the mount
- D) PID 141, a `sleep`, has its current directory there (the `c` flag)

### Answer

D

### Why

fuser(1) marks each access type: `c` is "current directory". PID 141 was
started from inside `/mnt/backup`, so its cwd pins the filesystem. The
`kernel mount` row is fuser describing the mount itself, not a process
you can stop.

### Why not

- A) The `kernel` row is the mount entry; it is present for every mounted
  filesystem.
- B) A file open for writing would show `F` in the ACCESS column; this
  row shows only `c`.
- C) `mount` in that row is the access description, not a command name.

### Handle

fuser's c flag means some process's cwd pins the mount.

### Verified-output
The Output above is verbatim from a live run (a `sleep` started with
`cd /mnt/backup`).
docker ubuntu:24.04 (privileged), psmisc `fuser`, kernel 6.8.0-134-generic (Lima VM k6)

### Launch

#### Format

debug-snippet

#### Stem

`umount /mnt/backup` said "target is busy", so you ran `fuser -vm`. What
is holding the mount?

#### Code

```
$ fuser -vm /mnt/backup
                     USER        PID ACCESS COMMAND
/mnt/backup:         root     kernel mount /mnt/backup
                     root        141 ..c.. sleep
```

#### Options

- A) The kernel itself holds it, so only a lazy `umount -l` can detach it
- B) root's shell has a file open for writing somewhere inside the mount
- C) A process named `mount` pins it; killing that process frees the mount
- D) PID 141, a `sleep`, has its current directory there (the `c` flag)

#### Answer

D

#### Why not

- A) The `kernel` row is the mount entry; it is present for every mounted
  filesystem.
- B) A file open for writing would show `F` in the ACCESS column; this
  row shows only `c`.
- C) `mount` in that row is the access description, not a command name.

