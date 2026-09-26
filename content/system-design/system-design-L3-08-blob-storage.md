---
lesson: system-design-L3-08-blob-storage
title: Blob storage design
skill: system-design
track: data-storage
level: L3
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L3-08-blob-storage-q01

```yaml
id: system-design-L3-08-blob-storage-q01
format: mcq
difficulty: 3
tags: [blob-vs-database, storage-choice]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why do systems store user-uploaded images in object storage (S3-style)
and keep only a reference in the relational database, rather than
storing image bytes in a database column?

### Options

- A) Storing bytes in two systems is required for durability
- B) Databases cannot store binary data at all
- C) Object storage is faster than a database for every access pattern —
  its flat namespace lookup beats B-tree traversal, so even small hot
  values come back with lower latency than a relational point read
  through the buffer pool, which is why the bytes belong there in every
  case
- D) Object stores are built for large immutable blobs — cheap
  per-byte, horizontally scalable, HTTP-addressable — while blobs in the
  database bloat its storage, backups, cache, and replication for data
  that never needs transactions or joins

### Answer

D

### Why

The split follows the data's needs: images are large, immutable, and
accessed whole over HTTP — none of which uses a database's strengths
(transactions, indexes, small-row point access), and all of which taxes
its weaknesses (buffer pool pollution, backup size, replication
volume). The metadata row (owner, key, size, content type) stays where
relational features matter. This metadata/data separation is the
defining pattern of every blob-storage design.

### Why not

- A) Durability comes from replication within one system, not from
  splitting across two.
- B) BLOB/bytea columns exist; the question is cost, not possibility.
- C) For small hot values a database or cache wins; object stores add
  per-request overhead.

## system-design-L3-08-blob-storage-q02

```yaml
id: system-design-L3-08-blob-storage-q02
format: mcq
difficulty: 3
tags: [multipart-upload, s3-limits]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does S3 multipart upload provide for large objects, per AWS's
documented limits (as of 2026)?

### Options

- A) Automatic compression of each part before transfer
- B) Transactional upload of multiple distinct objects at once
- C) Parts (5 MiB–5 GiB each, up to 10,000) upload independently and
  in parallel, failed parts retry individually, and objects can reach
  the 48.8 TiB (~50 TB) maximum — single-PUT uploads cap at 5 GB
- D) Unlimited object size, as long as each individual part stays under
  100 MB — the part cap is the only limit AWS enforces, so arbitrarily
  large objects just mean proportionally more parts in the completion
  manifest

### Answer

C

### Why

Multipart turns one fragile multi-hour stream into independent,
parallel, individually-retryable part uploads, completed by a manifest
call that assembles the object. AWS's limits (S3 multipart-limits page
and upload guide, 2026-09-26): 48.8 TiB max object, parts 5 MiB–5 GiB,
10,000 parts max, and "up to 5 GB" for a single PUT. The same decomposition idea shows up in every
large-file protocol — resumable uploads are chunked uploads plus
recorded progress.

### Why not

- A) No compression is applied; parts are byte ranges of the original.
- B) Multipart assembles one object; it is not a batch or transaction
  API.
- D) Object size is bounded at 48.8 TiB, and parts may be up to 5 GiB.

## system-design-L3-08-blob-storage-q03

```yaml
id: system-design-L3-08-blob-storage-q03
format: mcq
difficulty: 4
tags: [haystack, small-files, metadata]
source: https://www.usenix.org/legacy/event/osdi10/tech/full_papers/Beaver.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Facebook's Haystack paper rejects storing each photo as one file in a
POSIX filesystem. What was the bottleneck that motivated the design?

### Options

- A) Filesystems cannot hold billions of files at any cost
- B) POSIX permissions checks were too slow at scale
- C) Metadata: reading a photo cost multiple disk operations just to
  resolve directory entries and inodes, so Haystack packs many photos
  into large append-only files and keeps per-photo offsets in memory,
  reducing reads to one disk operation per photo
- D) Small files waste disk space due to block alignment — a 4 KB-block
  filesystem rounds every few-kilobyte thumbnail up to a full block, and
  at billions of photos that rounding, the paper argues, was the primary
  storage cost that drove the redesign of the serving stack

### Answer

C

### Why

Haystack's stated problem: with billions of small photos, per-file
filesystem metadata (directory + inode lookups) meant several disk
seeks per read and far too much metadata to cache in RAM. Packing
photos into large "haystack" files shrinks metadata to an in-memory
index of offsets, so a read is one seek. The general lesson —
aggregate small objects, hold the object→location index in memory — is
the core of most blob-store data planes.

### Why not

- A) Filesystems can hold them; each access just pays the metadata tax.
- B) Permission overhead is mentioned as avoidable cost, but seeks for
  metadata resolution were the bottleneck.
- D) Space overhead exists but the paper's driving metric is disk
  operations per photo read.

## system-design-L3-08-blob-storage-q04

```yaml
id: system-design-L3-08-blob-storage-q04
format: mcq
difficulty: 4
tags: [erasure-coding, replication, durability-cost]
source: https://www.usenix.org/system/files/conference/atc12/atc12-final181_0.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A blob store must survive the loss of any two disks. Compare 3x
replication with a (10+4) erasure code on storage overhead and repair
behavior.

### Options

- A) Replication costs 3.0x with trivial repair (copy a surviving
  replica); the erasure code costs 1.4x but repairing one lost fragment
  requires reading ~10 fragments — cheaper bytes, costlier recovery and
  degraded reads
- B) Replication costs 1.4x because copies compress each other
- C) The erasure code costs 3.0x — parity fragments are full copies of the
  stripe — but repairs faster than replication, because any single
  surviving fragment can regenerate a lost one without contacting the
  rest of the placement group
- D) Both cost the same; erasure coding only changes placement

### Answer

A

### Why

Erasure coding (k data + m parity fragments) reaches replication-grade
durability at k+m/k overhead — 1.4x for 10+4 versus 3x — which at
exabyte scale is the difference between one fleet and two. The price:
reconstructing a lost fragment reads k surviving fragments (repair
amplification), and reads during failure must decode. Hence the common
hybrid: Windows Azure Storage keeps 3 replicas while an extent is open,
then "erasure codes a sealed extent lazily in the background" once it is
immutable — replication for fresh data, cheap bytes for the long tail.

### Why not

- B) Independent replicas don't compress against each other; 3 copies
  cost 3x.
- C) Overheads inverted; EC's entire appeal is the storage saving.
- D) Coding changes the fundamental byte overhead, not merely layout.

## system-design-L3-08-blob-storage-q05

```yaml
id: system-design-L3-08-blob-storage-q05
format: what-breaks
difficulty: 3
tags: [presigned-urls, upload-path, proxy-bottleneck]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html
last-verified: 2026-09-26
status: verified
```

### Stem

A file-sharing app routes every upload through its API servers, which
then write to S3. Usage grows to thousands of concurrent 100 MB
uploads. What breaks, and what is the standard fix?

### Scenario

Upload path: client → API server (streams body) → S3. API servers also
serve all interactive traffic. Each upload occupies a connection,
memory buffers, and NIC bandwidth on an API server for its full
duration.

### Options

- A) The fix is to compress uploads on the API server first
- B) API servers become a bandwidth-and-connection bottleneck for
  traffic they add no value to — fixed by issuing presigned URLs so
  clients upload directly to S3, with the API keeping only authorization
  and metadata
- C) Nothing breaks — API servers only forward pointers, not bytes
- D) S3 throttles the API servers' IP address for uploading too much —
  thousands of concurrent PUTs from one address trips its abuse
  detection, so uploads start failing until the fleet's egress IPs
  rotate or AWS lifts the block

### Answer

B

### Why

Proxying blob bytes through application servers couples interactive
latency to bulk-transfer load: upload bytes consume the same NICs,
sockets and memory that serve every other user. A presigned URL moves
the byte path to the object store — the app authorizes (signs a
time-limited URL for one key), the client PUTs directly, and a
completion callback or notification records metadata. The app's job
shrinks to control-plane work, which is cheap and stateless.

### Why not

- A) Compression spends more API-server CPU to shave already-cheap S3
  bytes — it deepens the bottleneck.
- C) In this architecture the API server streams the *body* — that is
  the stated design being tested.
- D) S3 throttling is per-prefix request rate, not a per-uploader-IP
  penalty in this regime; the app servers die first.

## system-design-L3-08-blob-storage-q06

```yaml
id: system-design-L3-08-blob-storage-q06
format: what-breaks
difficulty: 4
tags: [orphaned-blobs, consistency, two-systems]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/NotificationHowTo.html
last-verified: 2026-09-26
status: verified
```

### Stem

An app writes the blob to object storage first, then inserts the
metadata row in its database. The process crashes between the two
steps, and this path runs millions of times a month. What breaks?

### Scenario

There is no transaction spanning the object store and the database. No
reconciliation job exists. Storage is billed per GB-month.

### Options

- A) The database rows point at missing blobs, breaking downloads — each
  crash leaves a committed metadata row whose object write never
  happened, so users see files in the UI that 404 when they click them,
  at a rate of thousands of broken files a month
- B) Nothing — crashes between two writes are impossible if both
  systems are durable
- C) The object store rolls back the blob when the insert fails
- D) Orphaned blobs accumulate — bytes with no metadata row are
  unreachable by the app but still stored and billed forever; the fix
  is reconciliation (sweep unreferenced objects past an age threshold)
  or lifecycle rules on an uploads prefix

### Answer

D

### Why

Blob-then-metadata ordering fails *safe but leaky*: the dangerous
inverse (metadata-then-blob) creates rows pointing at nothing, breaking
reads. With no cross-system transaction, some inconsistency is
inevitable at scale; the design choice is which side to leak on
(unreachable bytes beat broken downloads) plus a reconciliation loop —
sweep objects unreferenced after N hours, or write uploads to a staging
prefix with a lifecycle expiry and "commit" by recording metadata.

### Why not

- A) Dangling rows come from the *opposite* write order — the reason
  blob-first is the standard choice.
- B) Durability of each system says nothing about atomicity across
  them.
- C) Object stores have no knowledge of, or transactions with, your
  database.

## system-design-L3-08-blob-storage-q07

```yaml
id: system-design-L3-08-blob-storage-q07
format: what-breaks
difficulty: 4
tags: [s3-consistency, read-after-write]
source: https://aws.amazon.com/blogs/aws/amazon-s3-update-strong-read-after-write-consistency/
last-verified: 2026-09-26
status: verified
```

### Stem

A data pipeline written in 2018 contains elaborate retry-and-verify
logic because "S3 LIST may not show objects we just PUT". An engineer
asks in 2026 whether the complexity is still needed. What changed?

### Scenario

The pipeline writes objects, then lists the prefix to discover work,
and retries listing until the expected objects appear.

### Options

- A) S3 became strongly consistent, but only for buckets created after
  2020
- B) S3 made all read operations — GET, LIST, HEAD — strongly
  consistent (read-after-write) in December 2020 at no cost change, so
  new PUTs are immediately visible and the workaround logic is dead
  code for S3 (though not necessarily for other object stores)
- C) Nothing changed; S3 LIST remains eventually consistent in 2026
- D) Strong consistency became available as a paid per-request option

### Answer

B

### Why

AWS announced strong read-after-write consistency for S3 in December
2020 — automatically, for all buckets, all regions, free — covering
GETs, LISTs, and HEADs of new and overwritten objects. It is a dated
example of content rot in reverse: complexity that *was* mandatory
became dead weight. The portable lesson: consistency models of managed
services are versioned facts, and workaround code should cite the fact
it works around so it can be retired when the fact changes.

### Why not

- A) The change applied to all existing buckets, no opt-in.
- C) True until December 2020; stale knowledge afterward.
- D) It shipped "at no extra charge", with "no impact on performance".

## system-design-L3-08-blob-storage-q08

```yaml
id: system-design-L3-08-blob-storage-q08
format: what-breaks
difficulty: 3
tags: [hot-partition, key-naming, request-rate]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html
last-verified: 2026-09-26
status: verified
```

### Stem

A logging system writes millions of objects per hour to one bucket,
all under the key prefix `logs/2026-09-19/…`. Request rates climb far
past S3's documented per-prefix limits. What breaks?

### Scenario

S3 documents baseline request rates per partitioned prefix (3,500
PUT/COPY/POST/DELETE and 5,500 GET/HEAD requests per second, per the
performance-optimization guide). All writes land in the single
date-of-today prefix.

### Options

- A) Nothing — S3 request limits are per bucket, and buckets scale
  infinitely and instantly
- B) Old prefixes slow down as new ones are created
- C) The bucket fills up — buckets have per-day object-count caps
- D) The single active prefix becomes a hot partition — requests
  throttle with 503 SlowDown errors once the per-prefix rate is
  exceeded, while the rest of the keyspace sits idle; spreading load
  across many prefixes (e.g. hash shards ahead of the date) is the fix

### Answer

D

### Why

S3 scales request capacity by partitioning the keyspace *by prefix*,
and it documents the per-prefix baseline rates plus gradual automatic
scaling. A date-prefixed scheme concentrates 100% of today's writes in
one partition — the textbook self-inflicted hot key. Prepending a
bounded hash shard (`logs/3f/2026-09-19/…`) multiplies available
throughput by the shard count. The same monotonic-key trap appears in
DynamoDB and range-sharded databases; object stores just express it as
key prefixes.

### Why not

- A) Limits attach to key partitions, not the bucket as a whole, and
  auto-scaling of partitions takes time — bursts see SlowDown first.
- B) Cold prefixes are unaffected; the hot one throttles.
- C) Buckets have no object-count cap; the constraint is request rate.

## system-design-L3-08-blob-storage-q09

```yaml
id: system-design-L3-08-blob-storage-q09
format: mcq
difficulty: 3
tags: [storage-classes, lifecycle, cost]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-transition-general-considerations.html
last-verified: 2026-09-26
status: verified
```

### Stem

Access logs are written daily, queried heavily for a week, rarely for
90 days, and kept 7 years for compliance. How does a blob store's
tiering machinery map onto this?

### Options

- A) A lifecycle policy transitions each object by age: standard (hot)
  class first, infrequent-access class after ~30 days, archive class
  after ~90 — trading retrieval latency/fees for per-GB price at each
  step
- B) Compression replaces tiering — compressed objects are billed at
  the archive rate
- C) Manually copy old objects to a second bucket named "archive" on a
  weekly cron — the copy job moves anything older than 90 days, and the
  second bucket's name signals to the team that its contents are cold
  and rarely read
- D) Delete and re-upload objects to change their storage class

### Answer

A

### Why

Storage classes price the same durability at different
access-readiness: colder classes cost less per GB-month but add
retrieval fees, minimum storage durations, and (for deep archive)
restore delays of hours. Lifecycle rules automate the transitions by
object age against a prefix — matching data whose access probability
decays with time, which is most append-mostly data (logs, backups,
media originals). The design skill is matching the decay curve to the
class boundaries and checking minimum-duration charges against the
transition schedule.

### Why not

- B) Compression shrinks bytes but the class — and its per-GB rate — is
  orthogonal.
- C) A second bucket duplicates the mechanism the store already
  provides, without the per-class pricing.
- D) Transitions happen in place via lifecycle or class-change copy; no
  delete/re-upload cycle.

## system-design-L3-08-blob-storage-q10

```yaml
id: system-design-L3-08-blob-storage-q10
format: fill-blank
difficulty: 3
tags: [content-addressing, dedup, immutability]
source: https://git-scm.com/book/en/v2/Git-Internals-Git-Objects
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the description of content-addressed storage, the scheme Git's
object store uses and blob stores borrow for dedup and cache-safety.

### Code

```
The object's key is derived from a ____ of its content, so identical
uploads map to the same key and stored objects are immutable by
construction.
```

### Answer

`hash` (accepted: `cryptographic hash`, `digest`, `SHA-1/SHA-256 hash`)

### Why

Content addressing makes the name a commitment to the bytes: identical
content deduplicates to one stored object, integrity checks are free
(re-hash and compare to the key), and cached copies can never be stale
because content changes produce new keys. Git's object database is the
canonical implementation; blob systems reuse the idea for chunk-level
dedup and for the immutable-URL caching pattern from the CDN lesson.

## system-design-L3-08-blob-storage-q11

```yaml
id: system-design-L3-08-blob-storage-q11
format: order-steps
difficulty: 3
tags: [presigned-upload, control-plane, data-plane]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of a direct-to-storage upload using presigned URLs.

### Steps

- A) The client asks the application API to start an upload (filename,
  size, content type)
- B) The API authorizes the request and generates a time-limited
  presigned URL for a chosen object key
- C) The client uploads the bytes directly to the object store using
  the presigned URL
- D) The object store (or the client) notifies the API that the upload
  finished
- E) The API validates the stored object and records the metadata row,
  making the file visible in the product

### Answer

A, B, C, D, E

### Why

The pattern splits control plane (A, B, D, E — small requests through
the app, where authorization and bookkeeping live) from data plane (C —
bulk bytes straight to storage). The commit step E is what prevents
half-uploaded or never-completed files from appearing in the product,
and pairing it with a staging-prefix lifecycle rule cleans up uploads
that die after C.

## system-design-L3-08-blob-storage-q12

```yaml
id: system-design-L3-08-blob-storage-q12
format: order-steps
difficulty: 3
tags: [read-path, cdn, metadata-lookup]
source: https://www.usenix.org/legacy/event/osdi10/tech/full_papers/Beaver.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Order the read path for serving a user's photo in a
metadata-separated, CDN-fronted blob architecture (Haystack-style).

### Steps

- A) The application resolves the photo id to a storage location/URL
  via the metadata service
- B) The browser requests that URL, which points at the CDN
- C) The CDN checks its cache for the object
- D) On a miss, the CDN fetches from the blob storage tier, which reads
  the photo in one disk operation via its in-memory index
- E) The CDN caches the object and returns it to the browser

### Answer

A, B, C, D, E

### Why

Metadata resolution happens once, when the page is built (A) — the
returned URL encodes where the bytes live, so the byte path (B–E) never
touches the database. The CDN absorbs the popular head of the access
distribution; the blob tier's one-seek design (Haystack's in-memory
offset index) exists precisely because the CDN passes it the *long
tail*, which is nearly uncacheable by definition.
