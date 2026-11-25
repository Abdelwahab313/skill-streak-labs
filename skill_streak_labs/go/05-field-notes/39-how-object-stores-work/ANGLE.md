# How Object Stores Work: Go angle

Shared notes: [NOTES.md](NOTES.md)

## Hands-on lab
The S3-compatible server is SeaweedFS in its single-node mode (maintained, release 4.51 on 2026-10-25; it supports multipart, presigned URLs and conditional writes). The community MinIO server is no longer maintained (its GitHub README says so) and `minio/minio` no longer exists on Docker Hub (404, checked 2026-10-28), so it is not used here.

```bash
docker run -d --name s3lab -p 8333:8333 -v s3lab-data:/data \
  -e AWS_ACCESS_KEY_ID=admin -e AWS_SECRET_ACCESS_KEY=secret -e S3_BUCKET=lab \
  chrislusf/seaweedfs
dd if=/dev/urandom of=/tmp/big.bin bs=1m count=200
```

Go with the AWS SDK v2 in a scratch module (the labs module is stdlib-only): `go mod init s3lab && go get github.com/aws/aws-sdk-go-v2/config github.com/aws/aws-sdk-go-v2/service/s3`. Client: `s3.NewFromConfig(cfg, func(o *s3.Options) { o.BaseEndpoint = aws.String("http://localhost:8333"); o.UsePathStyle = true })`, with `cfg` from `config.LoadDefaultConfig(ctx, config.WithRegion("us-east-1"))` and the two `AWS_*` variables above exported.
1. Multipart by hand, so the mechanics are visible: `CreateMultipartUpload`, then `UploadPart` for 16 MiB parts from 4 goroutines; `kill -9` the program after ~2 s. `ListMultipartUploads(ctx, &s3.ListMultipartUploadsInput{Bucket: aws.String("lab")})` → your key appears with an `UploadId`. Clean with `AbortMultipartUpload`; in production add a lifecycle rule `AbortIncompleteMultipartUpload`. (The SDK's high-level uploader moved from `feature/s3/manager`, now deprecated, to `feature/s3/transfermanager`.)
2. `s3.NewPresignClient(client).PresignPutObject(ctx, &s3.PutObjectInput{Bucket: aws.String("lab"), Key: aws.String("direct.bin")}, s3.WithPresignExpires(5*time.Minute))` → `curl -T /tmp/big.bin "<url>"` returns 200; `curl` again after 5 minutes → 403.
3. Conditional write: `PutObject` with `IfNoneMatch: aws.String("*")` on a new key → 200; repeat on the same key → 412 Precondition Failed. Two programs racing to create `leases/job42` → exactly one wins.
4. Erasure coding without a cluster, stdlib only (`go run .` in a scratch dir): split 4 MiB into `k=4` shards, XOR them into one parity shard, drop shard 2, XOR the survivors. Prints `overhead 1.25x, shard 2 rebuilt: true`. XOR parity is the `m=1` case; Reed–Solomon generalises it to any `m` lost shards.

```go
const k, shardSize = 4, 1 << 20
data := make([]byte, k*shardSize)
rand.Read(data) // crypto/rand
shards := make([][]byte, k+1)
for i := range k {
	shards[i] = data[i*shardSize : (i+1)*shardSize]
}
parity := make([]byte, shardSize)
for _, s := range shards[:k] {
	for j := range parity {
		parity[j] ^= s[j]
	}
}
shards[k], shards[2] = parity, nil // lose shard 2
rebuilt := make([]byte, shardSize)
for i, s := range shards {
	if i != 2 {
		for j := range rebuilt {
			rebuilt[j] ^= s[j]
		}
	}
}
fmt.Printf("overhead %.2fx, shard 2 rebuilt: %v\n",
	float64(k+1)/k, bytes.Equal(rebuilt, data[2*shardSize:3*shardSize]))
```

## How to test your understanding here

2. Hands-on: run SeaweedFS (single-node S3-compatible server) in Docker and use the AWS SDK for Go v2 in a scratch module (the labs module is stdlib-only). See NOTES.md for the code.
   - Multipart-upload a 200 MB file with parallel parts. Kill the program mid-upload and list incomplete uploads; expect your upload ID there.
   - Generate a presigned PUT and upload with `curl -T`; retry after expiry and expect 403.
   - Create the same key twice with `If-None-Match: *`; expect 200 then 412.
   - Rebuild a lost shard from XOR parity (zero dependencies); expect `overhead 1.25x, shard 2 rebuilt: true`.
