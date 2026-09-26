---
lesson: aws-cloud-L1-04-storage-s3
title: Core storage: S3
skill: aws-cloud
track: technology-services
level: L1
status: verified
version-pin: "CLF-C02"
question-count: 12
updated: 2026-09-18
---

# Core storage: S3

## aws-cloud-L1-04-storage-s3-q01

```yaml
id: aws-cloud-L1-04-storage-s3-q01
format: mcq
difficulty: 2
tags: [durability, availability]
source: https://aws.amazon.com/s3/storage-classes/
last-verified: 2026-09-18
status: verified
```

### Stem

S3 Standard is designed for 99.999999999% (11 nines). What does that figure
measure?

### Options

- A) The uptime guarantee in the S3 SLA
- B) The success rate of individual PUT requests
- C) Availability — the fraction of time the service successfully returns
  responses to requests, measured over a year
- D) Durability — the likelihood stored objects are not lost or corrupted

### Answer

D

### Why

Eleven nines is S3's *durability* design target: expected annual object loss
is roughly 1 object in 100 billion. Availability for S3 Standard is a
separate, much lower figure (designed for 99.99%, with a 99.9% SLA) — the
service can be temporarily unreachable while your data remains perfectly safe.

### Why not

- A) The SLA credits kick in at the availability number (e.g., 99.9% for
  Standard), never at eleven nines.
- B) Request success is an operational metric, not a design durability
  target.
- C) Availability is quoted separately per storage class (99.5%–99.99%);
  conflating the two is the classic exam trap.

## aws-cloud-L1-04-storage-s3-q02

```yaml
id: aws-cloud-L1-04-storage-s3-q02
format: mcq
difficulty: 2
tags: [storage-classes, glacier]
source: https://aws.amazon.com/s3/storage-classes/
last-verified: 2026-09-18
status: verified
```

### Stem

Medical images are accessed about once a quarter but must open in
milliseconds when a clinician requests one. Data is retained for years. Which
storage class fits at the lowest cost?

### Options

- A) S3 Glacier Flexible Retrieval
- B) S3 Standard
- C) S3 Glacier Deep Archive
- D) S3 Glacier Instant Retrieval

### Answer

D

### Why

Glacier Instant Retrieval is the archive class with millisecond access —
built for long-lived data touched roughly once a quarter, with a 90-day
minimum storage duration and a per-GB retrieval charge that rare accesses
make negligible.

### Why not

- A) Flexible Retrieval takes minutes to hours to restore — a clinician
  waiting on-screen rules it out.
- B) Standard delivers the latency but at the highest storage price;
  quarterly access doesn't justify it.
- C) Deep Archive's standard restore is about 12 hours — for data essentially
  never accessed.

## aws-cloud-L1-04-storage-s3-q03

```yaml
id: aws-cloud-L1-04-storage-s3-q03
format: mcq
difficulty: 1
tags: [storage-classes, deep-archive]
source: https://aws.amazon.com/s3/storage-classes/
last-verified: 2026-09-18
status: verified
```

### Stem

Regulatory records must be kept for 10 years, are almost never read, and a
12-hour wait to retrieve one is acceptable. Which storage class minimizes
cost?

### Options

- A) S3 Intelligent-Tiering
- B) S3 Standard-IA
- C) S3 Glacier Deep Archive
- D) S3 Glacier Instant Retrieval

### Answer

C

### Why

Deep Archive is S3's lowest-cost class, designed for long-term retention and
digital preservation with a ~12-hour standard restore and a 180-day minimum
storage duration — exactly the "write once, hopefully never read" compliance
profile.

### Why not

- A) Intelligent-Tiering adds a monitoring fee to optimize *unknown* access
  patterns; this pattern is known and static.
- B) Standard-IA is priced for *infrequent but rapid* access; for
  near-never access it costs several times more than needed.
- D) Instant Retrieval pays a premium for millisecond access this workload
  explicitly doesn't need.

## aws-cloud-L1-04-storage-s3-q04

```yaml
id: aws-cloud-L1-04-storage-s3-q04
format: mcq
difficulty: 2
tags: [storage-classes, one-zone-ia]
source: https://aws.amazon.com/s3/storage-classes/
last-verified: 2026-09-18
status: verified
```

### Stem

S3 One Zone-IA costs less than Standard-IA. What do you give up for the
discount?

### Options

- A) Objects are limited to 128 KB
- B) First-byte retrieval latency drops from milliseconds to minutes, as with
  the Glacier retrieval tiers
- C) Durability drops to 99.9%
- D) Resilience to the loss of an Availability Zone — data lives in a single
  AZ

### Answer

D

### Why

One Zone-IA stores data in a single AZ instead of the usual minimum of three,
so an AZ-destruction event can mean data loss; AWS positions it for
re-creatable data and secondary backup copies. Within the zone it still
targets 11 nines durability, with 99.5% availability.

### Why not

- A) Confuses the Intelligent-Tiering note that objects under 128 KB bill at
  the frequent tier; no such object cap exists.
- B) Access is still milliseconds, like Standard-IA.
- C) The designed durability remains 11 nines *within* the zone; the tradeoff
  is zone-level blast radius, not per-object durability math.

## aws-cloud-L1-04-storage-s3-q05

```yaml
id: aws-cloud-L1-04-storage-s3-q05
format: mcq
difficulty: 2
tags: [buckets, namespace]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucketnamingrules.html
last-verified: 2026-09-18
status: verified
```

### Stem

A developer's `create-bucket` call fails with "bucket name already exists",
yet no bucket by that name exists anywhere in their account. Why?

### Options

- A) General purpose bucket names are unique across all AWS accounts and
  Regions within a partition — someone else owns that name
- B) The name is cached from a bucket deleted moments ago in the same account
- C) Bucket names must be globally unique across every AWS partition at once —
  the standard partition, China, and GovCloud all share one worldwide
  namespace
- D) Bucket names are unique per Region, and another of the developer's
  Regions has it

### Answer

A

### Why

General purpose buckets live in a global namespace shared by every AWS
account: a name taken by any account in the partition is unavailable to all
others until (and sometimes even after) that bucket is deleted.

### Why not

- B) A same-account recent deletion can delay reuse, but the stem says no
  such bucket ever existed in this account.
- C) Over-scopes it: the namespace is per partition (`aws`, `aws-cn`,
  `aws-us-gov` are separate namespaces).
- D) Under-scopes the namespace: it spans all Regions *and* all accounts in
  the partition, not just your account's Regions.

## aws-cloud-L1-04-storage-s3-q06

```yaml
id: aws-cloud-L1-04-storage-s3-q06
format: what-breaks
difficulty: 2
tags: [multipart-upload, object-size]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/upload-objects.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A backup script uploads a 12 GB database dump to S3 with a single `PutObject`
request.

### Stem

What happens?

### Options

- A) S3 detects the oversized payload and transparently converts the request
  into a multipart upload on the server side, so the dump lands intact
- B) S3 accepts it but silently truncates at 5 GB
- C) The request fails — a single PUT can upload at most 5 GB; larger objects
  need multipart upload
- D) It succeeds, since S3 objects can be up to 50 TB

### Answer

C

### Why

The single-operation PUT limit is 5 GB. Larger objects (up to 50 TB) must go
through the multipart upload API, which also uploads parts in parallel and
retries parts independently — the recommended path from about 100 MB up.

### Why not

- A) High-level tools (CLI `aws s3 cp`, SDK transfer managers) do switch to
  multipart for you, but a raw `PutObject` call has no such fallback.
- B) S3 never truncates; oversize single PUTs are rejected outright.
- D) 50 TB is the *multipart* object-size ceiling, not the single-PUT limit —
  mixing up the two limits is the targeted misconception.

## aws-cloud-L1-04-storage-s3-q07

```yaml
id: aws-cloud-L1-04-storage-s3-q07
format: what-breaks
difficulty: 2
tags: [versioning, storage-costs]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/upload-objects.html
last-verified: 2026-09-18
status: verified
```

### Scenario

A team enables versioning on a bucket, then a nightly job keeps uploading a
fresh file to the same key, assuming each upload replaces yesterday's.

### Stem

What breaks in their cost assumption?

### Options

- A) Every upload creates a new version while all old versions remain stored
  — the bucket's billed size grows every night
- B) Nothing — versioning keeps only the latest version plus one previous
- C) Old versions are automatically expired after 30 days
- D) Versioned buckets are billed only for the newest version of each key

### Answer

A

### Why

In a versioning-enabled bucket, uploading to an existing key creates another
version instead of replacing the object. Every noncurrent version keeps
occupying billable storage until something (typically a lifecycle rule)
expires it.

### Why not

- B) There is no built-in cap at two versions; retention is unbounded by
  default.
- C) Expiration happens only if you configure a lifecycle rule — never
  automatically.
- D) Billing counts every stored byte, current and noncurrent alike.

## aws-cloud-L1-04-storage-s3-q08

```yaml
id: aws-cloud-L1-04-storage-s3-q08
format: what-breaks
difficulty: 2
tags: [encryption, sse-s3]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/upload-objects.html
last-verified: 2026-09-18
status: verified
```

### Scenario

An auditor discovers a team has been uploading objects for a year without
ever configuring encryption, and flags the data as "stored in plaintext".

### Stem

What is actually true of those objects?

### Options

- A) They were rejected at upload time for missing an encryption header
- B) They are stored unencrypted at rest, and remain so until someone switches
  on the bucket's default-encryption setting, which then covers only newly
  uploaded objects
- C) They are encrypted at rest — S3 applies server-side encryption with
  S3-managed keys (SSE-S3) to uploads by default
- D) They are encrypted only if uploaded over HTTPS

### Answer

C

### Why

S3 encrypts new objects with SSE-S3 by default and decrypts transparently on
download; teams needing their own key control layer on SSE-KMS instead. The
auditor's finding may still matter for key-management policy, but "plaintext
at rest" is factually wrong.

### Why not

- A) S3 doesn't require encryption headers; absent ones, the default applies
  silently.
- B) Reflects pre-2023 behavior; default encryption is no longer opt-in.
- D) HTTPS is encryption *in transit*; SSE-S3 at rest applies regardless of
  it.

## aws-cloud-L1-04-storage-s3-q09

```yaml
id: aws-cloud-L1-04-storage-s3-q09
format: what-breaks
difficulty: 2
tags: [block-public-access, bucket-policies]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html
last-verified: 2026-09-18
status: verified
```

### Scenario

Marketing wants a public assets bucket. An engineer attaches a bucket policy
granting `s3:GetObject` to everyone, but account-level Block Public Access is
fully enabled.

### Stem

What happens?

### Options

- A) Objects become public one by one as they are next accessed
- B) The public policy is rejected (or its public access neutralized) —
  Block Public Access overrides policies, and the most restrictive setting
  wins
- C) The bucket becomes public, since a bucket policy outranks account
  settings
- D) The bucket is public for reads but not writes

### Answer

B

### Why

Block Public Access settings override bucket policies and ACLs: with
`BlockPublicPolicy` on, S3 rejects `PutBucketPolicy` calls that allow public
access, and when settings differ across levels S3 applies the most
restrictive combination. Public hosting requires deliberately relaxing BPA
for that bucket.

### Why not

- A) Public status is a property of policy evaluation, not something objects
  acquire on access.
- C) Backwards — BPA exists precisely to trump resource policies, and
  account-level settings cover all the account's buckets.
- D) BPA doesn't split read/write; it blocks the public grant itself.

## aws-cloud-L1-04-storage-s3-q10

```yaml
id: aws-cloud-L1-04-storage-s3-q10
format: cloze-config
difficulty: 2
tags: [bucket-policies, principal]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html
last-verified: 2026-09-18
status: verified
```

### Stem

This bucket-policy statement is the canonical example of a *public* policy —
it grants the action to anyone on the internet. Fill in the principal that
makes it public.

### Config

```json
{
  "Principal": ____,
  "Resource": "*",
  "Action": "s3:PutObject",
  "Effect": "Allow"
}
```

### Answer

`"*"` (accepted: `{"AWS": "*"}`)

### Why

A wildcard principal with no limiting condition means "every principal,
authenticated or not" — S3's Block Public Access documentation uses exactly
this statement as its public-policy example. A policy stops being public only
when access is pinned to fixed values (specific principals, source VPCs,
CIDRs).

## aws-cloud-L1-04-storage-s3-q11

```yaml
id: aws-cloud-L1-04-storage-s3-q11
format: debug-snippet
difficulty: 1
tags: [bucket-naming, cli]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucketnamingrules.html
last-verified: 2026-09-18
status: verified
```

### Stem

This command fails with an invalid bucket name error. Why?

### Code

```bash
aws s3api create-bucket \
  --bucket My_Data_Bucket \
  --region us-west-1 \
  --create-bucket-configuration LocationConstraint=us-west-1
```

### Options

- A) `--create-bucket-configuration` conflicts with `--region`
- B) Bucket names allow only lowercase letters, numbers, hyphens, and
  periods — uppercase letters and underscores are invalid
- C) The name is shorter than the 12-character minimum
- D) Bucket names must start with the account ID

### Answer

B

### Why

General purpose bucket names must be 3–63 characters of lowercase letters,
numbers, periods, and hyphens, beginning and ending with a letter or number.
`My_Data_Bucket` breaks two rules at once: uppercase letters and underscores.

### Why not

- A) `LocationConstraint` matching the region is exactly how the docs' own
  example creates a bucket outside us-east-1.
- C) The minimum is 3 characters, not 12; length is fine here.
- D) Only the opt-in account regional namespace embeds the account ID, and as
  a *suffix* convention — never a general requirement.

## aws-cloud-L1-04-storage-s3-q12

```yaml
id: aws-cloud-L1-04-storage-s3-q12
format: command-recall
difficulty: 2
tags: [cli, buckets]
source: https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucketnamingrules.html
last-verified: 2026-09-18
status: verified
```

### Stem

Using the low-level `s3api` CLI, which command creates a new general purpose
bucket named `team-artifacts-4f2a` in us-west-1?

### Answer

`aws s3api create-bucket --bucket team-artifacts-4f2a --region us-west-1
--create-bucket-configuration LocationConstraint=us-west-1` (accepted: the
high-level equivalent `aws s3 mb s3://team-artifacts-4f2a --region us-west-1`)

### Why

`create-bucket` is the s3api operation behind bucket creation; outside
us-east-1 you must also pass `--create-bucket-configuration
LocationConstraint=<region>` to pin the bucket's Region. The `aws s3 mb`
high-level command wraps the same call.
