# How Object Stores Work

_Field Note · Infrastructure, Distributed Systems · ~40 min_

## Mental model

Object storage is a flat key → blob map with three separated planes: a **metadata service** (bucket + key → object version, size, checksum, where the chunks live), a **data plane** of storage nodes that hold immutable chunks protected by replication or erasure coding, and a stateless **front end** that authenticates, routes and streams. Objects are written whole and never edited in place; "update" means writing a new version and flipping the metadata pointer. That immutability is what makes eleven-nines durability, cheap replication and simple caching possible — and it's why classic object storage has no append, no rename, and no POSIX. The exception proves the rule: S3 Express One Zone (single-AZ directory buckets) added appends (`PutObject` with `x-amz-write-offset-bytes`, up to 10,000 appends per object) and an atomic `RenameObject`, because it gave up multi-AZ placement for a low-latency metadata path (verified docs.aws.amazon.com directory-buckets-objects-append and RenameObject, 2026-10-28). General purpose buckets still have neither.

```
 PUT /bucket/key ─> front end ─> metadata: allocate version v7, placement
                         │
                         └─> data: split into chunks, erasure code k+m
                                 node1 d1  node2 d2 ... node(k+m) p_m
                         <── all chunk acks ──┘
                    metadata commit (key -> v7) ──> 200 OK
 GET  ─> metadata lookup (key -> v7, chunk map) ─> read any k of k+m chunks
```

## Mechanics

1. **Write path.** Front end streams the body, computes checksums (MD5/CRC), splits into chunks, writes data+parity to nodes in different failure domains (racks/AZs), and only after durable acks commits the metadata entry. Readers never see a half-written object because the pointer flips last.
2. **Erasure coding.** Reed–Solomon `k+m`: any `k` of `k+m` fragments reconstruct the data; storage overhead `(k+m)/k`. Example 10+4 tolerates 4 lost fragments at 1.4x overhead versus 3x for triple replication. Cost: reconstruction reads `k` fragments (network-heavy repair) and small objects pay per-fragment overhead, so small objects are often replicated or packed.
3. **Durability math** is about repair speed: you lose data only if more than `m` fragments of the same stripe fail before repair finishes. Fast background scrubbing (re-reading and verifying checksums) catches bit rot.
4. **Metadata** is the scaling bottleneck: a sharded, strongly consistent KV store keyed by `(bucket, key)`. Listing by prefix needs range scans, so key prefixes matter. S3 used to advise randomized prefixes; it now partitions automatically and supports "at least 3,500 PUT/COPY/POST/DELETE or 5,500 GET/HEAD requests per second per partitioned Amazon S3 prefix", scaling gradually and returning 503 SlowDown while it does (verified docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html, 2026-10-28). S3 "delivers strong read-after-write consistency automatically for all applications" (verified aws.amazon.com/s3/consistency, 2026-10-27), announced 1 December 2020 (verified AWS What's New, 2026-10-28).
5. **Conditional writes.** `PutObject`, `CompleteMultipartUpload` and `CopyObject` accept `If-None-Match: *` (fail with 412 if the key exists) and `If-Match: <etag>` (fail if the object changed); `DeleteObject` accepts conditions too (verified docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-requests.html, 2026-10-28). That gives compare-and-set on a single key: write-once manifests, optimistic updates, and a lease file that only one writer can create. It is still not a lock service: no TTL, no fencing token, no blocking wait.
6. **Multipart upload.** Client initiates, uploads parts in parallel (retry per part), then completes with the ordered part list; the service stitches metadata. S3 limits: up to 10,000 parts, part size 5 MiB–5 GiB with no minimum on the last part, maximum object size 48.8 TiB (verified docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html, 2026-10-27). Incomplete uploads keep consuming storage until aborted — set a lifecycle rule `AbortIncompleteMultipartUpload`.
7. **Presigned URLs.** The server signs (method, bucket, key, expiry, headers) with its credentials; the client uploads/downloads directly to storage, so app servers never proxy bytes. Scope tightly: short expiry, exact key, content-type and length conditions (POST policy).
8. **Versioning and lifecycle.** Versioning keeps old versions (protects against overwrite/delete); lifecycle rules transition to colder tiers or expire versions. Object Lock gives WORM retention.
9. **Consistency of derived data.** Events (S3 notifications) are at-least-once and may be out of order; consumers should re-read the object/version they were told about.

## Trade-offs

| Choice | Durability | Overhead | Read latency | Repair cost |
|---|---|---|---|---|
| 3x replication | High | 3.0x | Lowest (any replica) | Copy 1 object |
| EC 6+3 | Higher | 1.5x | Needs 6 fragments | Read 6 to rebuild 1 |
| EC 10+4 across AZs | Very high, AZ-loss tolerant | 1.4x | Cross-AZ reads | Heavy cross-AZ traffic |
| Pack small objects into larger blobs | Same | Lower metadata | Extra indirection | Compaction needed |

| Access pattern | Use object storage? |
|---|---|
| Write-once blobs, media, backups, data lake files | Yes |
| Frequent small in-place updates, appends, locks | No — use a DB or block/file storage. Conditional writes give single-key compare-and-set, not a lock service |
| Write-once manifest or "first writer wins" marker | Yes, with `If-None-Match: *` |

## Failure modes in production

1. **Storage bill grows with no new objects** → abandoned multipart uploads or noncurrent versions → lifecycle: abort incomplete uploads after N days; expire noncurrent versions.
2. **Uploads through API servers saturate network/CPU** → app proxies bytes → presigned direct uploads + completion callback.
3. **Leaked presigned URL used for days** → long expiry, broad scope → minutes-long expiry, exact key, content-length-range.
4. **Event consumer processes stale content** → notifications reordered/duplicated → include version id; consumer reads that version; idempotent processing.
5. **Throttling (503 SlowDown) on a hot prefix** → request rate concentrated on one partition → spread keys, retry with backoff, cache hot objects in a CDN.
6. **Large upload restarts from zero on failure** → single PUT → multipart with per-part retry and resumable state.

## Worked interview answer

"Design S3-like object storage."

"I'd split it into a stateless API tier, a metadata service and a data tier. Metadata maps bucket and key to the current version and its chunk layout; it must be strongly consistent and range-scannable for listings, so it's a sharded, replicated KV store — Raft groups per shard. The data tier stores immutable chunks. For durability per byte I'd use erasure coding, say 10+4 spread across racks and AZs: survive four fragment losses at 1.4x overhead instead of 3x. Small objects I'd replicate or pack, because EC on tiny objects wastes space and IOPS. Writes: stream, checksum, write fragments, wait for durable acks, then commit metadata — the pointer flip is the commit, so readers never see partial objects and overwrite is just a new version. Large uploads use multipart with independent part retries. Durability comes from continuous scrubbing and fast repair, because loss only happens if more fragments of one stripe die than repair can keep up with. I'd expose presigned URLs so clients bypass our app servers, lifecycle rules for tiering and cleanup, and at-least-once event notifications with version ids."

**Likely follow-ups**

- *How do you list a bucket with a billion keys?* Range scan of the metadata shard(s) by prefix with a continuation token; never a full scan per request. Paginated, lexicographic, bounded page size.
- *What about small objects?* Pack them into larger blobs with an index (Haystack-style), or replicate rather than erasure-code, because per-fragment overhead dominates for tiny objects.
- *How do you delete safely?* Metadata tombstone first (object disappears for readers), then asynchronous garbage collection of chunks once no version references them; versioning and Object Lock can block deletion for retention.
- *How do you bill and meter?* Emit usage events per request and per stored byte-hour from the front end and metadata service into an aggregation pipeline; never compute billing by scanning storage.

## Hands-on lab

The S3-compatible server is SeaweedFS in its single-node mode (maintained, release 4.51 on 2026-10-25; it supports multipart, presigned URLs and conditional writes). The community MinIO server is no longer maintained (its GitHub README says so) and `minio/minio` no longer exists on Docker Hub (404, checked 2026-10-28), so it is not used here.

```bash
docker run -d --name s3lab -p 8333:8333 -v s3lab-data:/data \
  -e AWS_ACCESS_KEY_ID=admin -e AWS_SECRET_ACCESS_KEY=secret -e S3_BUCKET=lab \
  chrislusf/seaweedfs
dd if=/dev/urandom of=/tmp/big.bin bs=1m count=200
```

Node with AWS SDK v3, in a scratch dir: `npm i @aws-sdk/client-s3 @aws-sdk/lib-storage @aws-sdk/s3-request-presigner`. Client: `new S3Client({ endpoint: 'http://localhost:8333', forcePathStyle: true, region: 'us-east-1', credentials: { accessKeyId: 'admin', secretAccessKey: 'secret' } })` — `forcePathStyle` puts the bucket in the path instead of the hostname, which a local server needs. Option names and defaults below checked in the SDK READMEs via ctx7, 2026-10-27.
1. `new Upload({ client, params: { Bucket: 'lab', Key: 'big.bin', Body: createReadStream('/tmp/big.bin') }, partSize: 16 * 1024 * 1024, queueSize: 4 }).done()`; `kill -9` the process after ~2 s. `leavePartsOnError` defaults to `false`, so a *handled* failure aborts the upload — but `kill -9` gives it no chance. Then `ListMultipartUploadsCommand({ Bucket: 'lab' })` → your key appears with an `UploadId`. Clean with `AbortMultipartUploadCommand`, and in production add a lifecycle rule `AbortIncompleteMultipartUpload`.
2. `getSignedUrl(client, new PutObjectCommand({ Bucket: 'lab', Key: 'direct.bin' }), { expiresIn: 300 })` (default is 900 s) → `curl -T /tmp/big.bin "<url>"` returns 200; `curl` again after 5 minutes → 403.
3. Conditional write: `new PutObjectCommand({ Bucket: 'lab', Key: 'leases/job42', Body: 'me', IfNoneMatch: '*' })` on a new key → 200; send it again → `PreconditionFailed` (HTTP 412). Two processes racing to create the key → exactly one wins.
4. Erasure coding without a cluster (`node ec.ts` in a scratch dir, zero dependencies): split 4 MiB into `k=4` shards, XOR them into one parity shard, drop shard 2, XOR the survivors. Prints `overhead 1.25x, shard 2 rebuilt: true`. XOR parity is the `m=1` case; Reed–Solomon generalises it to any `m` lost shards.

```ts
import { randomBytes } from 'node:crypto';

const k = 4, shardSize = 1 << 20;
const data = randomBytes(k * shardSize);
const shards: (Buffer | null)[] = [];
for (let i = 0; i < k; i++) shards.push(data.subarray(i * shardSize, (i + 1) * shardSize));
const parity = Buffer.alloc(shardSize);
for (const s of shards) for (let j = 0; j < shardSize; j++) parity[j] ^= s![j];
shards.push(parity);

const lost = 2;
shards[lost] = null;
const rebuilt = Buffer.alloc(shardSize);
shards.forEach((s, i) => { if (i !== lost) for (let j = 0; j < shardSize; j++) rebuilt[j] ^= s![j]; });
console.log(`overhead ${((k + 1) / k).toFixed(2)}x, shard ${lost} rebuilt: ${rebuilt.equals(data.subarray(lost * shardSize, (lost + 1) * shardSize))}`);
```

## Node.js angle

- Stream, don't buffer: pass a `Readable` (`fs.createReadStream`, the incoming request) as `Body`; `await req.arrayBuffer()` on a 2 GB upload puts 2 GB on the heap.
- `Upload` (lib-storage) memory use is roughly `queueSize × partSize`; 4 × 16 MB = 64 MB per in-flight upload, multiplied by concurrent requests on one pod.
- Prefer presigned URLs so clients upload straight to the bucket; the Node API only signs (`getSignedUrl`) and later receives the bucket's event, keeping large bodies off the event loop entirely.
- Hashing large objects (`crypto.createHash` on a stream) is CPU work on the main thread; for many concurrent uploads, move checksums to workers or rely on the store's own checksum headers.
- Abort on client disconnect: wire the request's `close` event to `upload.abort()` so half-finished multipart uploads don't pile up.

## Further reading

- AWS SDK for JavaScript v3, `lib-storage` and `s3-request-presigner` READMEs: https://github.com/aws/aws-sdk-js-v3
- Amazon S3 User Guide — multipart upload limits, consistency model, lifecycle: https://docs.aws.amazon.com/AmazonS3/latest/userguide/
- Calder et al., "Windows Azure Storage: A Highly Available Cloud Storage Service with Strong Consistency", SOSP 2011.
- Muralidhar et al., "f4: Facebook's Warm BLOB Storage System", OSDI 2014.
- Beaver et al., "Finding a needle in Haystack: Facebook's photo storage", OSDI 2010.
- Amazon S3 User Guide, conditional requests: https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-requests.html
- SeaweedFS wiki, Erasure Coding for warm storage: https://github.com/seaweedfs/seaweedfs/wiki/Erasure-Coding-for-warm-storage
