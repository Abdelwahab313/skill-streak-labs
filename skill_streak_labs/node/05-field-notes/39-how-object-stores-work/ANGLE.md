# How Object Stores Work: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- Stream, don't buffer: pass a `Readable` (`fs.createReadStream`, the incoming request) as `Body`; `await req.arrayBuffer()` on a 2 GB upload puts 2 GB on the heap.
- `Upload` (lib-storage) memory use is roughly `queueSize × partSize`; 4 × 16 MB = 64 MB per in-flight upload, multiplied by concurrent requests on one pod.
- Prefer presigned URLs so clients upload straight to the bucket; the Node API only signs (`getSignedUrl`) and later receives the bucket's event, keeping large bodies off the event loop entirely.
- Hashing large objects (`crypto.createHash` on a stream) is CPU work on the main thread; for many concurrent uploads, move checksums to workers or rely on the store's own checksum headers.
- Abort on client disconnect: wire the request's `close` event to `upload.abort()` so half-finished multipart uploads don't pile up.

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

## Further reading

- AWS SDK for JavaScript v3, `lib-storage` and `s3-request-presigner` READMEs: https://github.com/aws/aws-sdk-js-v3

## How to test your understanding here

2. Hands-on: run SeaweedFS (single-node S3-compatible server) in Docker and use AWS SDK v3 for JavaScript (`@aws-sdk/client-s3`, `lib-storage`, `s3-request-presigner`, in a scratch dir). See NOTES.md for the code.
   - Multipart-upload a 200 MB file with parallel parts. Kill the program mid-upload and list incomplete uploads; expect your upload ID there.
   - Generate a presigned PUT and upload with `curl -T`; retry after expiry and expect 403.
   - Create the same key twice with `If-None-Match: *`; expect 200 then 412.
   - Rebuild a lost shard from XOR parity (zero dependencies); expect `overhead 1.25x, shard 2 rebuilt: true`.
