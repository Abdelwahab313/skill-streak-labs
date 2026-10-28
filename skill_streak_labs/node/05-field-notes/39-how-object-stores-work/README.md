# How Object Stores Work

Full notes: [NOTES.md](NOTES.md)

_Field Note · Infrastructure, Distributed Systems · ~40 min_

## What it covers
S3 promises eleven nines of durability for objects with no schema and no query language. Object storage is roughly what a filesystem becomes once you drop POSIX and design for scale, durability and cost first.

## Core ideas to own
- Flat namespace: bucket + key → object.
  - "Folders" are just key prefixes.
  - LIST is a range scan over a sorted metadata index.
  - On general purpose buckets, rename is copy + delete per object and isn't atomic. S3 Express One Zone (single-AZ directory buckets) added atomic `RenameObject` and appends.
- Architecture: a metadata service (key → versions → chunk locations) is separate from the storage nodes holding data chunks.
- Durability:
  - Replication (3×), or erasure coding. Example: 6 data + 3 parity costs about 1.5× and survives any 3 lost fragments.
  - Spread placement across failure domains and AZs.
  - Background scrubbing with checksums, plus repair.
- Consistency: S3 has offered strong read-after-write for PUT, DELETE and LIST since December 2020.
- Conditional writes: `If-None-Match: *` (create only if absent) and `If-Match: <etag>` (update only if unchanged) give single-key compare-and-set. Useful for write-once manifests and leases; still no TTL or fencing, so not a lock service.
- Objects are immutable and whole. Large objects use multipart upload:
  - Parts are at least 5 MiB, except the last; at most 10,000 parts.
  - Parts upload in parallel and resume after failure.
  - Abandoned parts still cost money, so add a lifecycle rule to abort them.
- Presigned URLs let clients upload or download directly, so your app servers never proxy bytes.
- Versioning, lifecycle tiering (hot → infrequent → archive), and object lock (WORM).
- Performance: S3 partitions automatically and scales per prefix (at least 3,500 writes/s and 5,500 reads/s per partitioned prefix), gradually, with 503 SlowDown while it scales. Use parallel ranged GETs.
- The small-object problem: per-object metadata and request cost dominate. Pack small files together.

## Classic traps interviewers probe
- Using object storage as a filesystem or a database.
- Uploads proxied through the API tier.
- Listing a huge bucket on a request path.
- Confusing durability (eleven nines) with availability (lower SLA).

## How to test your understanding here
1. Self-quiz
   1. Replication vs erasure coding: trade-offs?
   2. How would you let a mobile app upload a 2 GB video?
   3. Why is "rename a folder" expensive?
   4. What does S3 guarantee after a successful PUT?
   5. How do you avoid paying for abandoned multipart uploads?
   6. Two workers must not both process `job42`. What can S3 alone give you?
   <details><summary>Answers</summary>

   1. EC uses far less storage for the same fault tolerance, but costs CPU and more network on reads/repair and has worse small-object latency. Replication is simpler and gives faster reads.
   2. The backend creates a multipart upload and presigned part URLs. The client uploads parts in parallel with retries, then calls complete.
   3. A "folder" is only a key prefix, so each object under it is copied and deleted one by one, and readers can see a half-renamed folder. (Express One Zone's `RenameObject` is atomic per object, not per prefix.)
   4. Strong read-after-write: subsequent GET and LIST see it.
   5. A lifecycle rule `AbortIncompleteMultipartUpload` after N days.
   6. A conditional `PUT leases/job42` with `If-None-Match: *`: exactly one worker gets 200, the rest get 412. It has no expiry or fencing token, so a crashed winner leaves the lease forever unless you add a timestamp and a takeover rule; for real mutual exclusion use a lock service.
   </details>
2. Hands-on: run SeaweedFS (single-node S3-compatible server) in Docker and use AWS SDK v3 for JavaScript (`@aws-sdk/client-s3`, `lib-storage`, `s3-request-presigner`, in a scratch dir). See NOTES.md for the code.
   - Multipart-upload a 200 MB file with parallel parts. Kill the program mid-upload and list incomplete uploads; expect your upload ID there.
   - Generate a presigned PUT and upload with `curl -T`; retry after expiry and expect 403.
   - Create the same key twice with `If-None-Match: *`; expect 200 then 412.
   - Rebuild a lost shard from XOR parity (zero dependencies); expect `overhead 1.25x, shard 2 rebuilt: true`.

## Links to practice items
- Field Notes: Surviving a Region Outage (22); Streaming Video to Every Screen (49); Crawling the Web Politely (48)
