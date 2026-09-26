---
lesson: system-design-L1-03-sql-vs-nosql
title: SQL vs NoSQL
skill: system-design
track: data-storage
level: L1
status: verified
version-pin: none
question-count: 12
updated: 2026-09-26
---

## system-design-L1-03-sql-vs-nosql-q01

```yaml
id: system-design-L1-03-sql-vs-nosql-q01
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: mcq
difficulty: 1
tags: [acid, transactions, atomicity]
source: https://www.postgresql.org/docs/current/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

A transaction debits Alice's account and credits Bob's. What does atomicity
guarantee about these two updates?

### Options

- A) Other sessions can see the debit before the credit
- B) The updates happen within one millisecond of each other
- C) The updates survive a disk failure
- D) Either both updates happen or neither does

### Answer

D

### Why

Atomicity is all-or-nothing: if anything fails mid-transaction (including a
crash), the completed steps roll back, so money is never debited without
being credited. This bank-transfer pair is the canonical example in the
PostgreSQL transaction tutorial.

### Why not

- A) That would violate isolation; atomic transactions expose no
  intermediate states to others.
- B) Atomicity says nothing about timing — a transaction can be slow and
  still atomic.
- C) Surviving failures after commit is durability, the D in ACID.

## system-design-L1-03-sql-vs-nosql-q02

```yaml
id: system-design-L1-03-sql-vs-nosql-q02
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: mcq
difficulty: 1
tags: [document-store, schema-flexibility, nosql-types]
source: https://aws.amazon.com/nosql/document/
last-verified: 2026-09-26
status: verified
```

### Stem

A product catalog stores items whose attributes differ wildly per item
(books have authors, TVs have screen sizes) and evolve every sprint. Which
storage model fits with the least friction?

### Options

- A) A document store, where each item is a self-describing JSON document
- B) A relational table with one column per possible attribute
- C) A graph database, since attributes form relationships
- D) A flat file per item on a shared disk

### Answer

A

### Why

Document databases store each record as a semi-structured document (JSON),
so items can carry different fields and new attributes appear without schema
migrations — the catalog use case AWS's NoSQL documentation calls out
explicitly.

### Why not

- B) One-column-per-attribute yields hundreds of mostly-NULL columns and a
  migration per new attribute — the pain that pushes catalogs off pure
  relational modeling.
- C) Graphs shine when *relationships between entities* are the query
  target, not when records merely vary in shape.
- D) Flat files give up querying, indexing and concurrent access entirely.

## system-design-L1-03-sql-vs-nosql-q03

```yaml
id: system-design-L1-03-sql-vs-nosql-q03
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: what-breaks
difficulty: 2
tags: [key-value, joins, access-patterns]
source: https://aws.amazon.com/nosql/
last-verified: 2026-09-26
status: verified
```

### Stem

A reporting feature is added on top of a key-value store. What breaks?

### Scenario

Orders live in a key-value store keyed by `order_id`. A new dashboard needs
"total revenue per customer per month, joined with the customers' signup
cohort".

### Options

- A) Nothing breaks — aggregation is a storage-engine feature everywhere
- B) The store can only fetch by key — the app must scan everything and join
  in application code, slowly and expensively
- C) The store automatically builds the join, but the dashboard needs SQL
  syntax
- D) Key-value stores forbid reading more than one key per request

### Answer

B

### Why

Key-value stores trade query flexibility for speed and scale: retrieval is
by key, and there is no join or ad-hoc aggregation engine. Cross-entity
analytics on top of one means full scans plus application-side joins — the
workload relational databases (or a warehouse fed by the KV store) are built
for.

### Why not

- A) Aggregation pushdown is exactly what a KV store omits by design.
- C) There is no hidden join engine; the query model *is* the limitation.
- D) Batch/multi-get exists in most KV stores; the issue is finding rows
  without knowing their keys, not request arity.

## system-design-L1-03-sql-vs-nosql-q04

```yaml
id: system-design-L1-03-sql-vs-nosql-q04
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: mcq
difficulty: 1
tags: [foreign-keys, referential-integrity]
source: https://www.postgresql.org/docs/current/tutorial-fk.html
last-verified: 2026-09-26
status: verified
```

### Stem

In a relational database, what does a foreign key constraint on
`orders.customer_id` referencing `customers.id` enforce?

### Options

- A) No order can reference a customer that doesn't exist
- B) `customer_id` values are encrypted at rest
- C) Orders are physically stored next to their customer row
- D) Every customer must have at least one order

### Answer

A

### Why

A foreign key maintains referential integrity: inserts into `orders` with an
unknown `customer_id` are rejected, and deleting a referenced customer is
blocked (or cascaded, if declared). The database enforces the invariant so
application bugs can't create orphaned rows.

### Why not

- B) Constraints are about validity, not storage security.
- C) Physical co-location is a storage detail (clustering), unrelated to
  constraints.
- D) The constraint restricts the referencing side only; customers with zero
  orders are fine.

## system-design-L1-03-sql-vs-nosql-q05

```yaml
id: system-design-L1-03-sql-vs-nosql-q05
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: mcq
difficulty: 2
tags: [horizontal-scaling, partitioning, nosql]
source: https://aws.amazon.com/nosql/
last-verified: 2026-09-26
status: verified
```

### Stem

How do NoSQL stores like DynamoDB or Cassandra typically scale beyond one
machine's capacity?

### Options

- A) Compressing data until it fits
- B) Buying a single ever-larger server
- C) Partitioning data across many nodes by key, adding nodes to add capacity
- D) Moving old data to tape archives automatically

### Answer

C

### Why

NoSQL systems are designed scale-out: the keyspace is partitioned
(sharded) across nodes, each holding a subset, so both storage and
throughput grow roughly linearly as nodes are added. The simplified query
model (access by key) is what makes automatic partitioning practical.

### Why not

- A) Compression buys a constant factor, not a scaling model.
- B) Vertical scaling is the classic single-node relational path and hits a
  hardware ceiling — the opposite of the NoSQL design bet.
- D) Tiering to cold storage is an archival policy, not how live throughput
  scales.

## system-design-L1-03-sql-vs-nosql-q06

```yaml
id: system-design-L1-03-sql-vs-nosql-q06
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: what-breaks
difficulty: 2
tags: [access-patterns, dynamodb, ad-hoc-queries]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-general-nosql-design.html
last-verified: 2026-09-26
status: verified
```

### Stem

Six months after launching on a key-value NoSQL database, product asks for
ad-hoc filtering. What breaks?

### Scenario

A team modeled orders in DynamoDB around two known queries: "order by id"
and "orders for a customer". Product now wants users to filter orders by any
combination of status, date range, item category and price.

### Options

- A) DynamoDB notices the new filter combinations and builds the necessary
  indexes for them automatically, since all the data is already in the table
- B) The table must be dropped — NoSQL tables are immutable after creation
- C) Arbitrary filters aren't served by the existing keys — they require
  expensive full-table scans or redesigned/additional indexes per pattern
- D) Only date filtering breaks; the rest map to the primary key

### Answer

C

### Why

AWS's own NoSQL design guidance says you design the schema *after* you know
the access patterns: keys and secondary indexes serve specific queries.
Arbitrary combinations weren't designed for, so they fall back to scans
(slow, cost scales with table size) or force adding a secondary index per
pattern — or offloading to a search/analytics system. Relational databases
absorb this kind of pivot far more gracefully.

### Why not

- A) There is no query planner conjuring indexes; unindexed filters become
  filtered *scans*, paying for every item read.
- B) Tables evolve fine (new attributes, new GSIs); immutability is not the
  issue — the query model is.
- D) Status, category and price are equally unindexed — nothing about dates
  is special here.

## system-design-L1-03-sql-vs-nosql-q07

```yaml
id: system-design-L1-03-sql-vs-nosql-q07
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: what-breaks
difficulty: 2
tags: [eventual-consistency, read-after-write]
source: https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/HowItWorks.ReadConsistency.html
last-verified: 2026-09-26
status: verified
```

### Stem

A profile edit is written, and the very next read uses the store's default
consistency. What can break?

### Scenario

A user saves a new avatar. The app writes to DynamoDB, then immediately
reads the profile back to render the page, using the default (eventually
consistent) read.

### Options

- A) The read blocks until all replicas acknowledge the new avatar, trading
  latency for freshness
- B) The read fails with a retryable replication-lag error until every
  replica has durably applied the write
- C) The read may return the old avatar — eventually consistent reads can
  miss a just-completed write
- D) The write is lost permanently

### Answer

C

### Why

DynamoDB's default reads are eventually consistent: the response "might not
reflect the results of a recently completed write". The write is durable and
replicas converge quickly, but a read racing the propagation can see stale
data. For read-your-own-write flows, request a strongly consistent read or
render from the data you just wrote.

### Why not

- A) Blocking on replicas describes a strongly consistent/quorum read, the
  non-default option.
- B) Stale reads succeed with old data; no error signals staleness (that's
  what makes the bug subtle).
- D) Staleness is temporary visibility, not data loss — the write is safely
  stored.

## system-design-L1-03-sql-vs-nosql-q08

```yaml
id: system-design-L1-03-sql-vs-nosql-q08
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: mcq
difficulty: 1
tags: [indexes, read-write-tradeoff]
source: https://www.postgresql.org/docs/current/indexes-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does adding an index to a database column trade away in exchange for
faster lookups on that column?

### Options

- A) The ability to store NULLs in that column
- B) Slower writes and extra storage, since the index must be maintained on
  every insert and update
- C) Read consistency — reads served through the index can lag the table
  and return stale rows until the index catches up
- D) Nothing; indexes are pure gain

### Answer

B

### Why

An index is a redundant, ordered structure the database keeps in sync with
the table: every insert/update/delete now also updates the index, and the
index consumes disk. PostgreSQL's docs state the overhead plainly: keeping
an index synchronized with the table "adds overhead to data manipulation
operations", so indexes should earn their keep on real query patterns.

### Why not

- A) Standard B-tree indexes handle NULLs fine.
- C) Index reads within a transactional database are as consistent as heap
  reads; staleness is a replication concept.
- D) "Index everything" is a junior reflex that dies at the first
  write-heavy table.

## system-design-L1-03-sql-vs-nosql-q09

```yaml
id: system-design-L1-03-sql-vs-nosql-q09
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: what-breaks
difficulty: 2
tags: [indexes, full-scan, growth]
source: https://www.postgresql.org/docs/current/indexes-intro.html
last-verified: 2026-09-26
status: verified
```

### Stem

A lookup that was instant at launch is now timing out. The table grew from
10 thousand to 10 million rows. What broke?

### Scenario

`SELECT * FROM users WHERE email = $1` backs the login flow. There is a
primary key on `id` but nothing on `email`. At 10k rows logins were
instant; at 10M rows logins take seconds and time out under load.

### Options

- A) The equality operator gets slower on longer strings
- B) Postgres limits tables to one million fast rows
- C) The primary key index on `id` fragmented as the table grew and must be
  rebuilt with REINDEX before lookups recover
- D) Without an index on `email`, every login scans the whole table — cost
  grew a thousandfold with the data

### Answer

D

### Why

With no index on the filtered column, the database must read every row to
find matches — fine at 10k rows, catastrophic at 10M under concurrent
logins. An index on `email` (unique, in this case) turns the linear scan
into a logarithmic lookup. Missing-index-revealed-by-growth is the most
common "it was fast in dev" failure.

### Why not

- A) String comparison cost is per-row and constant-ish; the multiplier is
  the row *count*.
- B) No such limit exists; Postgres handles billions of rows with proper
  indexing.
- C) The primary key index is irrelevant to a `WHERE email = …` predicate.

## system-design-L1-03-sql-vs-nosql-q10

```yaml
id: system-design-L1-03-sql-vs-nosql-q10
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: order-steps
difficulty: 2
tags: [query-lifecycle, planner, executor]
source: https://www.postgresql.org/docs/current/query-path.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the stages a SQL query passes through inside PostgreSQL, from arrival
to results.

### Steps

- A) Executor runs the plan and produces rows
- B) Parser checks syntax and builds the query tree
- C) Planner/optimizer chooses among possible execution plans
- D) Rewrite system applies rules (e.g. expands views)
- E) Results are returned to the client

### Answer

B, D, C, A, E

### Why

PostgreSQL documents "the path of a query" as parse → rewrite → plan →
execute. Understanding that a *planner chooses* among plans (using
statistics and available indexes) is the foundation for reading EXPLAIN
output later — slow queries are usually plans, not parsing.

## system-design-L1-03-sql-vs-nosql-q11

```yaml
id: system-design-L1-03-sql-vs-nosql-q11
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: cloze-config
difficulty: 2
tags: [constraints, unique, ddl]
source: https://www.postgresql.org/docs/current/ddl-constraints.html
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the DDL so the database itself rejects two users registering with
the same email address.

### Config

```sql
CREATE TABLE users (
    id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL ____
);
```

### Answer

`UNIQUE`

Accepted variants: `UNIQUE` (any casing), `CONSTRAINT users_email_key UNIQUE`

### Why

A unique constraint makes the database the enforcement point: concurrent
requests, background jobs and future services all hit the same guarantee,
unlike an application-level "check then insert" which races. Postgres
implements it via a unique index, so the lookup is fast too.

## system-design-L1-03-sql-vs-nosql-q12

```yaml
id: system-design-L1-03-sql-vs-nosql-q12
skill: system-design
level: L1
lesson: system-design-L1-03-sql-vs-nosql
format: what-breaks
difficulty: 2
tags: [transactions, consistency, money]
source: https://www.postgresql.org/docs/current/tutorial-transactions.html
last-verified: 2026-09-26
status: verified
```

### Stem

Account balances are stored in a system without multi-item transactions.
What breaks under concurrency?

### Scenario

A wallet service keeps balances in a store offering only single-key atomic
writes. A transfer is implemented as: read both balances, write the debited
balance, then write the credited balance.

### Options

- A) The store recognizes the read-write-write sequence as a transfer and
  silently upgrades the three operations into one atomic transaction
- B) Transfers get slower but remain correct
- C) Only balances above a threshold are affected
- D) A crash or race between the two writes leaves money debited but never
  credited (or double-spent) with no automatic rollback

### Answer

D

### Why

Correct transfers need atomicity *across* two items plus isolation from
concurrent readers/writers — exactly what ACID transactions provide and
single-key writes don't. Between the writes, the invariant "money is
conserved" is violated, and a crash freezes that broken state permanently.
This is why ledgers and balances are the textbook "use a transactional
database" workload.

### Why not

- A) Stores don't infer transactional intent from write patterns.
- B) The problem is correctness, not speed — partial failure corrupts state.
- C) Race windows don't care about amounts; every concurrent transfer is
  exposed.
