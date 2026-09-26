---
lesson: data-intensive-L2-08-partitioned-secondary-indexes
title: Secondary indexes on sharded data
skill: data-intensive
track: replication-sharding
level: L2
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L2-08-partitioned-secondary-indexes-q01

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q01
format: mcq
difficulty: 2
tags: [local-index, document-partitioned, scatter-gather]
source: https://www.elastic.co/docs/deploy-manage/distributed-architecture/reading-and-writing-documents
last-verified: 2026-09-26
status: verified
```

### Stem

A catalogue is sharded by product id, and each shard keeps its own index on
`color` covering only its own products. What does a query for `color = 'red'`
have to do?

### Options

- A) Ask every shard, since red products can live on any of them, and then
  merge the partial results from all the shards into one response
- B) Ask one shard, picked by hashing `'red'`, since the `color` index is
  stored on the shard that the hash of each colour value points to
- C) Ask the shard that holds the lowest product id, since each local index
  also records which other shards contain matches for every value
- D) Ask any single shard, since each shard's local index is a full copy
  kept in sync with the others, so any one of them can answer

### Answer

A

### Why

With a local (document-partitioned) index, each shard indexes only its own
documents, so matches for a secondary value can be anywhere. Elasticsearch
describes the read path: searches "typically need to read from multiple shards,
each representing a different subset of the data," then the coordinator
combines the results. Writes stay local, and reads fan out.

### Why not

- B) Placing index entries by the hash of the value is a global
  (term-partitioned) index, not a local one.
- C) Local indexes know nothing about other shards.
- D) Local indexes are partial by definition; a full copy on every shard
  would be a replicated global index.

## data-intensive-L2-08-partitioned-secondary-indexes-q02

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q02
format: mcq
difficulty: 2
tags: [global-index, term-partitioned, dynamodb]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

A DynamoDB global secondary index (GSI) on `GameTitle` has its own partition key.
Compared with a local, per-partition index, what does that change?

### Options

- A) Writes get cheaper and reads get costlier, because a GSI entry is kept
  in the same partition as its base item and each query must scan them all
- B) Nothing about routing changes, because a GSI is stored inside the base
  table's partitions and simply sorted in a different order on disk there
- C) A query on one `GameTitle` goes to that value's partition, but one write
  to the table may update index partitions stored elsewhere
- D) Reads and writes both touch only the base item's partition, because
  DynamoDB moves every item to the partition of its GSI key when written

### Answer

C

### Why

A GSI is "organized by a primary key that is different from that of the table,"
so all entries for one title sit together and a query reads one place. The cost
moves to writes: updating an item may touch the GSI's partitions, which DynamoDB
does "asynchronously, using an eventually consistent model."

### Why not

- A) That describes a local index; a GSI is partitioned by its own key.
- B) Only a local secondary index shares the base table's partition key.
- D) Items stay in the base table's partitions; the index is a separate
  structure.

## data-intensive-L2-08-partitioned-secondary-indexes-q03

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q03
format: what-breaks
difficulty: 2
tags: [gsi, eventual-consistency, read-after-write]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

Right after a successful `PutItem` for a new player score, the app queries the
`GameTitleIndex` GSI to render the leaderboard. What can go wrong?

### Scenario

The table write returned 200 OK a few milliseconds earlier.

### Options

- A) The query is rejected, since DynamoDB blocks GSI queries on a partition
  key for as long as a write to that key is still being propagated
- B) The new score can be missing, since the GSI is updated asynchronously
  and a query on it may return results that are not yet up to date
- C) Nothing, since `PutItem` returns only after every GSI on the table has
  been updated, which makes the index read-your-writes consistent
- D) The query returns the score twice, since the GSI briefly holds both the
  new entry and a placeholder entry written by the `PutItem` call

### Answer

B

### Why

The docs: GSIs "are updated asynchronously, using an eventually consistent
model," normally "within a fraction of a second," so "applications need to
anticipate and handle situations where a query on a global secondary index
returns results that are not up to date." GSIs support only eventually
consistent reads.

### Why not

- A) Queries are never blocked by pending propagation; they just may be
  stale.
- C) The write is acknowledged before index propagation; that is what
  asynchronous means here.
- D) There is no placeholder entry; propagation adds the one index entry
  later.

## data-intensive-L2-08-partitioned-secondary-indexes-q04

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q04
format: mcq
difficulty: 3
tags: [lsi, strong-consistency, item-collections]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/LSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

DynamoDB allows strongly consistent reads on a local secondary index (LSI) but
not on a GSI. What about an LSI makes that possible?

### Options

- A) An LSI is smaller than a GSI, since it holds only projected attributes,
  and small indexes can be read under a lock without any throttling
- B) An LSI is updated by the client in the same request as the table, while
  a GSI is updated by DynamoDB on its own schedule after the request
- C) An LSI can only be queried by `GetItem`, and point reads are strongly
  consistent in DynamoDB, whichever index they happen to use
- D) An LSI shares the table's partition key, so an item and its index entries
  live in the same partition and can be kept in step as one update

### Answer

D

### Why

"The data in a local secondary index is organized by the same partition key as
the base table," and "each item collection is stored in one partition." Keeping
index and data together makes a synchronous update local; a GSI is partitioned
differently, so DynamoDB updates it asynchronously.

### Why not

- A) Index size does not decide consistency; LSIs can project every
  attribute.
- B) Applications "never write directly to an index" of either kind.
- C) `GetItem` "can't be used on a local secondary index"; LSIs are read
  with `Query` or `Scan`.

## data-intensive-L2-08-partitioned-secondary-indexes-q05

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q05
format: what-breaks
difficulty: 3
tags: [lsi, item-collection-limit, hot-partition]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/LSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

A DynamoDB table keyed by `tenant_id` has an LSI on `created_at`. One enterprise
tenant's items plus index entries grow past 10 GB. What breaks?

### Scenario

Other tenants are small; the big tenant keeps writing new items.

### Options

- A) DynamoDB splits the tenant's item collection across two partitions on
  its own, and the LSI then only serves eventually consistent reads for it
- B) The LSI is dropped for that tenant only, and its queries fall back to a
  full scan of the base table's items for that partition key from then on
- C) Writes that grow that tenant's item collection can fail with
  `ItemCollectionSizeLimitExceededException`; other tenants are unaffected
- D) Nothing, since the 10 GB limit applies only to tables that have global
  secondary indexes, and this table has a local secondary index only

### Answer

C

### Why

"The maximum size of any item collection for a table which has one or more local
secondary indexes is 10 GB," because each item collection lives in one partition.
Past it, DynamoDB "might return an ItemCollectionSizeLimitExceededException, and
you might not be able to add more items to the item collection." For unbounded
collections the docs point to a GSI instead.

### Why not

- A) Co-location in one partition is what the LSI depends on; DynamoDB does
  not split it.
- B) Indexes are not dropped per key; writes are refused.
- D) The limit applies precisely to tables with LSIs; it "does not apply to
  item collections in global secondary indexes."

## data-intensive-L2-08-partitioned-secondary-indexes-q06

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q06
format: what-breaks
difficulty: 3
tags: [gsi, write-throttling, back-pressure]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

A provisioned-mode DynamoDB table has 1,000 WCU; its GSI was given 100 WCU to save
money. A bulk import writes items that all carry the GSI key attribute. What
breaks?

### Scenario

The import runs at about 800 writes per second of 1 KB items.

### Options

- A) Writes to the base table get throttled, since a table write succeeds only
  if the table and all its GSIs have enough write capacity
- B) Only the GSI falls behind, lagging minutes behind the base table, while
  base table writes continue at the full 800 writes per second
- C) The GSI drops the entries it cannot keep up with, and a later scan of the
  base table is needed to find and re-index the items it missed
- D) Nothing, since GSI writes are billed to the base table's write capacity,
  so the GSI's own setting only limits queries against the index

### Answer

A

### Why

The docs: "For a table write to succeed, the provisioned throughput settings for
the table and all of its global secondary indexes must have enough write capacity
to accommodate the write. Otherwise, the write to the table is throttled," and
they advise GSI write capacity "equal or greater than the write capacity of the
base table." Asynchronous indexing still pushes back on writers.

### Why not

- B) A falling-behind index is a reasonable guess, but DynamoDB throttles the
  base table instead of letting the GSI lag unboundedly.
- C) Index entries are not dropped; the write is throttled before that
  can happen.
- D) GSI updates "consume write capacity units from the index, not from the
  base table."

## data-intensive-L2-08-partitioned-secondary-indexes-q07

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q07
format: predict-output
difficulty: 2
tags: [global-index, term-partitioning, write-fanout]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two global indexes are each range-partitioned by term into p0 (a–m) and p1 (n–z).
Which index partitions does inserting this one car update?

### Code

```text
color index:  p0 = a..m   p1 = n..z
make index:   p0 = a..m   p1 = n..z
insert car #893: {color: "red", make: "honda"}
```

### Answer

Two: the `color` index's p1 (`red`) and the `make` index's p0 (`honda`).

### Why

A global index places each entry by the indexed value, not by the document's
key, so one document's entries can land on different index partitions, often on
other nodes than the document itself. That is the write-side cost DynamoDB
handles by updating GSIs asynchronously.

## data-intensive-L2-08-partitioned-secondary-indexes-q08

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q08
format: order-steps
difficulty: 2
tags: [scatter-gather, coordinating-node, search]
source: https://www.elastic.co/docs/deploy-manage/distributed-architecture/reading-and-writing-documents
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of an Elasticsearch search over an index with several shards.

### Steps

- A) The coordinating node combines the shard results and responds
- B) Each selected shard copy runs the search against its own local data
- C) The coordinating node resolves which shards the request must read
- D) The coordinating node sends shard-level requests to one copy of each

### Answer

C, D, B, A

### Why

Elasticsearch's read path is: resolve the request "to the relevant shards," "send
shard level read requests to the selected copies," and "combine the results and
respond." Each shard only knows its own documents, so the coordinator is where
the global answer is assembled.

## data-intensive-L2-08-partitioned-secondary-indexes-q09

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q09
format: mcq
difficulty: 3
tags: [gsi, projections, fetches]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

A GSI projects only `UserId` and `TopScore`. A query on the index asks for `Wins`,
which is not projected. What happens, unlike on a local secondary index?

### Options

- A) DynamoDB fetches `Wins` from the base table for each result, charging
  extra read capacity for each item it has to fetch from the table
- B) DynamoDB adds `Wins` to the index projection the first time a query
  asks for it, so the next query on the index returns it for every item
- C) DynamoDB fetches `Wins` from the base table, but only on strongly
  consistent queries, since only those may cross from index to table
- D) The index cannot supply `Wins`: GSI queries cannot fetch base table
  attributes, whereas LSI queries fetch unprojected ones automatically

### Answer

D

### Why

GSI docs: "global secondary index queries cannot fetch attributes from the base
table." LSI docs: "When you query a local secondary index, the query can also
retrieve attributes that are not projected into the index. DynamoDB
automatically fetches these attributes from the base table." The LSI's base item
is in the same partition; a GSI entry's base item may not be.

### Why not

- A) That is LSI behavior, including the extra read cost.
- B) Projections are set when the index is created; queries never change
  them.
- C) GSIs support only eventually consistent reads, so there is no strongly
  consistent path.

## data-intensive-L2-08-partitioned-secondary-indexes-q10

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q10
format: predict-output
difficulty: 2
tags: [sparse-index, gsi, missing-attributes]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

`GameTitleIndex` has partition key `GameTitle` and sort key `TopScore`. How many
items does a query on the index for `GameTitle = "Comet Quest"` return?

### Code

```text
UserId  GameTitle     TopScore
123     Comet Quest   0
201     Comet Quest   0
301     Comet Quest   0
400     Comet Quest   (not set)
```

### Answer

`3`

### Why

"A global secondary index only tracks data items where its key attributes
actually exist." Item 400 lacks `TopScore`, the index's sort key, so it was never
propagated to the index, although a query on the base table returns all four.
Sparse indexes are handy on purpose, and surprising by accident.

## data-intensive-L2-08-partitioned-secondary-indexes-q11

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q11
format: cloze-config
difficulty: 2
tags: [lsi, consistent-read, query-api]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/LSI.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the value that requests a strongly consistent read from this DynamoDB
local secondary index.

### Config

```json
{
  "TableName": "Thread",
  "IndexName": "LastPostIndex",
  "ConsistentRead": ____,
  "KeyConditionExpression": "ForumName = :f AND LastPostDateTime > :t"
}
```

### Answer

`true`

### Why

"You can query a local secondary index using either eventually consistent or
strongly consistent reads," chosen with `ConsistentRead`. The same flag on a GSI
query is not supported, because a GSI is maintained asynchronously in separate
partitions.

## data-intensive-L2-08-partitioned-secondary-indexes-q12

```yaml
id: data-intensive-L2-08-partitioned-secondary-indexes-q12
format: what-breaks
difficulty: 3
tags: [scatter-gather, tail-latency, fan-out]
source: https://www.elastic.co/docs/deploy-manage/distributed-architecture/reading-and-writing-documents
last-verified: 2026-09-26
status: verified
```

### Stem

A search cluster grows from 5 to 60 shards per index to spread data. Each shard
still answers a query in 20 ms at the median, with an occasional 400 ms outlier.
What happens to search latency?

### Scenario

Every search reads all shards, since the index is document-partitioned. About
1 shard request in 100 hits the 400 ms outlier.

### Options

- A) It improves in step with the shard count, since each shard now holds less
  data and every search can finish once its fastest shards have replied
- B) Slow searches become common: each search waits for the slowest of 60
  replies, so one shard's rare outlier now hits many more searches
- C) Nothing changes, since the coordinator returns partial results from the
  shards that answered within the median and silently skips the others
- D) It improves at the median and the tail alike, since spreading the data
  over more shards removes the outliers that come from any single shard

### Answer

B

### Why

The coordinator must "combine the results" from every shard it asked, so a
search is as slow as its slowest shard. If 1 request in 100 per shard is slow,
a search touching 60 shards hits at least one outlier in about 45% of cases
(1 - 0.99^60). Fan-out turns rare shard stalls into common query stalls.

### Why not

- A) Less data per shard helps each shard, but the search still waits for
  the last reply.
- C) The docs promise partial results "if one or more shards fail"; a shard
  that is slow but answers is waited for, not skipped.
- D) More shards mean more chances to hit an outlier, not fewer.
