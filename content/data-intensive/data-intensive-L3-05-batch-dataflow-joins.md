---
lesson: data-intensive-L3-05-batch-dataflow-joins
title: Batch dataflow & distributed joins
skill: data-intensive
track: derived-data
level: L3
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L3-05-batch-dataflow-joins-q01

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q01
format: mcq
difficulty: 3
tags: [sort-merge-join, partitioning, mapreduce]
source: https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/
last-verified: 2026-09-26
status: verified
```

### Stem

A MapReduce job joins a user table with an activity log on `user_id`. Both mappers
emit `user_id` as the key. Why does one reducer end up with every record for a
given user from both inputs?

### Options

- A) Both inputs go through the same partitioning function on the same key,
  such as `hash(key) mod R`, so one key's records meet in one reducer
- B) The master reads both inputs first and assigns each user to the reducer
  that already holds that user's profile record from an earlier run
- C) The reducers query the user table for each activity record they get, so
  the profile does not have to travel through the shuffle phase at all
- D) Each mapper sends its output to every reducer, and each reducer then
  discards the records whose `user_id` falls outside its own key range

### Answer

A

### Why

The paper: "Reduce invocations are distributed by partitioning the intermediate key
space into R pieces using a partitioning function (e.g., hash(key) mod R)." Records
from both inputs with the same key hash to the same partition, and "within a given
partition, the intermediate key/value pairs are processed in increasing key order,"
so the reducer sees each user's records together: a sort-merge join.

### Why not

- B) The master schedules tasks; it does not route individual records.
- C) Per-record remote lookups are what a batch join exists to avoid.
- D) Broadcasting all map output would multiply network traffic by R.

## data-intensive-L3-05-batch-dataflow-joins-q02

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q02
format: predict-output
difficulty: 3
tags: [secondary-sort, reduce-side-join, sort-order]
source: https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/
last-verified: 2026-09-26
status: verified
```

### Stem

A reduce-side join sorts each key's records so that the user row comes before that
user's events. What does this print?

### Code

```python
users  = [(42, "U", "name=Ann")]
events = [(42, "E", "view /a"), (42, "E", "click /b")]
records = events + users                   # map output from both inputs
records.sort(key=lambda r: (r[0], r[1] != "U"))   # sort by key, user row first
for key, tag, value in records:
    print(key, tag, value)
```

### Answer

```text
42 U name=Ann
42 E view /a
42 E click /b
```

### Why

The sort key is `(user_id, is_event)`, and `False` sorts before `True`, so the user
row leads. Python's sort is stable, so the two events keep their input order. With
the profile first, the reducer can hold one user row in memory and stream the events
past it, instead of buffering all of a user's events.

### Verified-output

```text
42 U name=Ann
42 E view /a
42 E click /b
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-05-batch-dataflow-joins-q03

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q03
format: what-breaks
difficulty: 4
tags: [skew, stragglers, backup-tasks]
source: https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A join keyed on `account_id` has one account with 30% of all events. Its reducer
runs for hours after the others finish. An engineer says backup tasks will handle
it, as they do for slow machines. What happens?

### Scenario

```text
R = 500 reduce tasks
reducer for account 1001: 30% of all input records
backup (speculative) execution: enabled
```

### Options

- A) The backup copy of the task finishes the job quickly, because it runs
  on a healthy machine and races the slow original to completion
- B) The master splits the slow reducer's key into sub-keys and hands them to
  the backup tasks, which spreads the work of the hot key across machines
- C) Nothing improves: a backup re-runs the same task with the same 30% of
  the input, so it is just as slow; the hot key itself must be split
- D) The job fails, because backup execution of a reduce task produces the
  same output file twice, and the second rename overwrites the first one

### Answer

C

### Why

The paper's backup tasks target a "straggler: a machine that takes an unusually long
time," such as a bad disk. A backup is a copy of the same task with the same input,
so it cannot help when the task itself is huge. Skew needs the hot key spread out,
for example by salting it with a random suffix and replicating the other side of
the join for that key.

### Why not

- A) A faster machine does not help with 30% of the input in one task.
- B) Backups are copies; the key-to-partition mapping is fixed by the partitioner.
- D) Output commits are atomic, and the master ignores a second completion.

## data-intensive-L3-05-batch-dataflow-joins-q04

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q04
format: mcq
difficulty: 4
tags: [adaptive-query-execution, skew-join, spark]
source: https://spark.apache.org/docs/latest/sql-performance-tuning.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Spark 4.2 sort-merge join has a median shuffle partition of 100 MB and two large
ones, P1 at 600 MB and P2 at 400 MB. With default AQE settings, which partitions
does skew-join handling split?

### Options

- A) Both, because each one is larger than the 256 MB threshold, and that
  threshold alone decides whether a shuffle partition counts as skewed
- B) Only P1, since a partition must exceed 5 times the median (500 MB) and
  also 256 MB, and P2 at 400 MB fails the first of those two tests
- C) Neither, because skew handling only starts once a partition is more
  than 10 times the median size, which neither P1 nor P2 reaches here
- D) Only P2, because AQE splits the smaller skewed partitions first and
  leaves P1 to be broadcast to the executors as a separate join side

### Answer

B

### Why

The docs: a partition is skewed "if its size is larger than this factor multiplying
the median partition size and also larger than" the byte threshold, with defaults
`skewedPartitionFactor` 5.0 and `skewedPartitionThresholdInBytes` 256MB. Spark then
handles skew "by splitting (and replicating if needed) skewed partitions."

### Why not

- A) Both conditions must hold; 400 MB is under 5 × 100 MB.
- C) The default factor is 5.0, not 10.
- D) Splitting targets partitions that pass both tests; P2 does not.

## data-intensive-L3-05-batch-dataflow-joins-q05

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q05
format: cloze-config
difficulty: 3
tags: [broadcast-join, spark, configuration]
source: https://spark.apache.org/docs/latest/sql-performance-tuning.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the Spark 4.2 setting that sets the size limit (default 10 MB) under which a
join side is broadcast; `-1` turns automatic broadcasting off.

### Config

```python
spark.conf.set("____", -1)
```

### Answer

`spark.sql.autoBroadcastJoinThreshold`

### Why

The docs: it "Configures the maximum size in bytes for a table that will be broadcast
to all worker nodes when performing a join. By setting this value to -1,
broadcasting can be disabled," default `10485760 (10 MB)`. In the verified run,
setting it to `-1` (with AQE off) turned a `BroadcastHashJoin` plan into a
`SortMergeJoin`.

## data-intensive-L3-05-batch-dataflow-joins-q06

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q06
format: read-the-output
difficulty: 3
tags: [sort-merge-join, shuffle, spark]
source: https://spark.apache.org/docs/latest/sql-performance-tuning.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate asks what the two `Exchange` lines in this Spark 4.2 plan do. Broadcasting
is disabled.

### Output

```text
*(5) Project [country_id#1L, id#0L, name#4]
+- *(5) SortMergeJoin [country_id#1L], [country_id#3L], Inner
   :- *(2) Sort [country_id#1L ASC NULLS FIRST], false, 0
   :  +- Exchange hashpartitioning(country_id#1L, 200), ENSURE_REQUIREMENTS, [plan_id=66]
   :     +- *(1) Project [id#0L, (id#0L % 1000) AS country_id#1L]
   +- *(4) Sort [country_id#3L ASC NULLS FIRST], false, 0
      +- Exchange hashpartitioning(country_id#3L, 200), ENSURE_REQUIREMENTS, [plan_id=72]
         +- *(3) Project [id#2L AS country_id#3L, concat(c, cast(id#2L as string)) AS name#4]
```

### Options

- A) They copy the smaller side to every executor, once per join key, so
  that each executor can build a hash table of that side in memory
- B) They write both sides to disk in their original order, so that a
  failed task can re-read its input without recomputing the `Range`
- C) They merge the two inputs into one dataset of 200 rows per country,
  which the `Sort` steps then order by the value of `name`
- D) They shuffle both sides by a hash of `country_id` into 200 partitions,
  so matching keys meet in one task to be sorted and merged

### Answer

D

### Why

`Exchange hashpartitioning(country_id, 200)` is the shuffle: both inputs are
repartitioned by the join key, as MapReduce's partitioner does, then each side is
sorted and the join merges the two sorted streams. 200 is the default of
`spark.sql.shuffle.partitions`, which "Configures the number of partitions to use
when shuffling data for joins or aggregations."

### Why not

- A) Copying a side to every executor is a `BroadcastExchange`, absent here.
- B) An exchange repartitions by key; it does not preserve input order.
- C) 200 is the partition count, not rows per key; the sorts are by `country_id`.

### Verified-output

```text
== Physical Plan ==
*(5) Project [country_id#1L, id#0L, name#4]
+- *(5) SortMergeJoin [country_id#1L], [country_id#3L], Inner
```

docker apache/spark:4.2.0-python3 (Spark 4.2.0, Java 21), `local[2]`, `explain()`; plan above trimmed of its `Filter` and `Range` leaves

## data-intensive-L3-05-batch-dataflow-joins-q07

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q07
format: what-breaks
difficulty: 3
tags: [broadcast-join, join-hints, memory]
source: https://spark.apache.org/docs/latest/sql-performance-tuning.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A 2 TB clickstream table is joined with a 400 GB `sessions` table. To avoid the
shuffle, someone adds a `BROADCAST` hint on `sessions`. What happens on Spark 4.2?

### Scenario

```python
clicks.join(sessions.hint("broadcast"), "session_id")
```

### Options

- A) Spark honors the hint despite the threshold, and every executor must
  hold a hash table of all 400 GB of `sessions`, so it runs out of memory
- B) Spark ignores the hint because `sessions` is above the 10 MB threshold,
  and it quietly falls back to a sort-merge join that shuffles both tables
- C) Spark broadcasts `sessions` one partition at a time, so each executor
  only ever holds 1/200 of the table and the join completes without a shuffle
- D) Spark raises an analysis error before running, because a join hint may
  only name the table that its statistics already show to be the smaller one

### Answer

A

### Why

The docs: with a `BROADCAST` hint, that side "will be prioritized by Spark even if the
size of table 't1' suggested by the statistics is above the configuration
spark.sql.autoBroadcastJoinThreshold." A broadcast hash join ships the whole build
side to every worker to build an in-memory hash table, so a 400 GB side cannot fit.
Broadcast joins fit only when one side is small.

### Why not

- B) Hints override the threshold; they are not bounded by it.
- C) A broadcast copies the entire relation; splitting it is what a shuffle does.
- D) The hint can name either side; the docs only say Spark may not honor it for
  unsupported join types.

## data-intensive-L3-05-batch-dataflow-joins-q08

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q08
format: read-the-output
difficulty: 3
tags: [broadcast-hash-join, spark, build-side]
source: https://spark.apache.org/docs/latest/sql-performance-tuning.html
last-verified: 2026-09-26
status: verified
```

### Stem

Joining 5 million orders with a 1,000-row `countries` table, Spark 4.2 with default
settings produced this plan. What does it tell you about the data movement?

### Output

```text
AdaptiveSparkPlan isFinalPlan=false
+- Project [country_id#1L, id#0L, name#4]
   +- BroadcastHashJoin [country_id#1L], [country_id#3L], Inner, BuildRight, false, false
      :- Project [id#0L, (id#0L % 1000) AS country_id#1L]
      :  +- Range (0, 5000000, step=1, splits=2)
      +- BroadcastExchange HashedRelationBroadcastMode(List(input[0, bigint, false]),false), [plan_id=28]
         +- Project [id#2L AS country_id#3L, concat(c, cast(id#2L as string)) AS name#4]
            +- Range (0, 1000, step=1, splits=2)
```

### Options

- A) Both sides are shuffled by `country_id`, and the `BuildRight` flag only
  says which side's partitions are sorted first before the two are merged
- B) The orders are copied to every executor, because the side with more
  rows is always the build side of the hash table in a broadcast join
- C) Only `countries` moves: it is sent whole to every executor as a hash
  table, and each order partition is joined in place with no shuffle
- D) The join is computed on the driver alone, since broadcast mode gathers
  both sides onto the driver and hashes them there before the output

### Answer

C

### Why

`BuildRight` with a `BroadcastExchange` under the right child means the 1,000-row
`countries` side is broadcast as a `HashedRelation`, and each task probes it with its
own slice of orders. The 5 million orders never cross the network, which is why a
broadcast (map-side) join beats a sort-merge join when one side is small.

### Why not

- A) There is no `Exchange hashpartitioning` in this plan.
- B) The build side is the small side; broadcasting orders would copy 5 million rows.
- D) Probing happens in the tasks; the driver only coordinates the broadcast.

### Verified-output

```text
+- BroadcastHashJoin [country_id#1L], [country_id#3L], Inner, BuildRight, false, false
```

docker apache/spark:4.2.0-python3 (Spark 4.2.0, Java 21), `local[2]`, `explain()`; plan above trimmed of its `Filter` line

## data-intensive-L3-05-batch-dataflow-joins-q09

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q09
format: debug-snippet
difficulty: 3
tags: [combiner, associativity, aggregation]
source: https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A job computes the mean latency per key with a combiner on each map task. The true
mean of 10, 20, 30 and 100 is 40, but the job prints 60.0. Which change fixes it?

### Code

```python
# per-map-task partial results for the key "latency"
task1 = [10, 20, 30]
task2 = [100]

def combine(values):                      # runs on each map task
    return [sum(values) / len(values)]

def reduce(values):                       # runs once per key
    return sum(values) / len(values)

print(reduce(combine(task1) + combine(task2)))
```

### Options

- A) Drop the combiner and send each map task's values to the reducer
  sorted, since sorted input lets the reducer weight the means correctly
- B) Run the combiner twice on each map task, so that each partial mean is
  already final before it reaches the reducer, which then just adds them
- C) Make the reducer take the median of the partial means instead of the
  mean, since the median ignores how many values each map task contributed
- D) Have the combiner emit `(sum, count)` pairs and the reducer divide the
  total sum by the total count, which combines in any grouping

### Answer

D

### Why

The paper allows a combiner when the reduce function "is commutative and
associative." A mean of means is not associative; it weights task2's single value as
much as task1's three. Sums and counts are, so the fixed version printed 40.0.

### Why not

- A) Sorting does not restore the lost counts; and dropping the combiner gives up
  the network savings it was added for.
- B) Averaging an average again changes nothing.
- C) The median of partial means is still not the mean of the values.

### Verified-output

```text
60.0
```

docker python:3.12-slim (Python 3.12.14); the `(sum, count)` version printed `40.0`

## data-intensive-L3-05-batch-dataflow-joins-q10

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q10
format: what-breaks
difficulty: 3
tags: [side-effects, idempotence, re-execution]
source: https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/
last-verified: 2026-09-26
status: verified
```

### Stem

A batch job's reduce function, besides writing its output file, inserts one row per
key into a production PostgreSQL `daily_totals` table. Speculative execution is on
and workers occasionally fail. What breaks?

### Scenario

```python
def reduce(key, values):
    total = sum(values)
    db.execute("INSERT INTO daily_totals VALUES (%s, %s)", (key, total))
    emit(key, total)
```

### Options

- A) The output file ends up with duplicate keys, because each re-executed
  reduce task appends its records to the file written by the first attempt
- B) Some keys get two or more rows, because re-executed and backup attempts
  repeat the insert, and only the output file commit is made atomic
- C) The job is rejected at submission, because the framework forbids any
  reduce function that opens a connection to a system outside the cluster
- D) The totals come out too small, because a backup attempt deletes the
  first attempt's database rows before it writes its own set of rows

### Answer

B

### Why

The framework commits task output atomically ("Each in-progress task writes its
output to private temporary files") and ignores duplicate completions, but it cannot
undo a write to an outside system. The paper: "We rely on the application writer to
make such side-effects atomic and idempotent." Writing the output files, then bulk
loading or swapping them in, keeps the job safe to retry.

### Why not

- A) Each attempt writes private temporary files; one atomic rename wins.
- C) Nothing checks what user code does; the risk is left to the developer.
- D) Attempts do not coordinate with each other; they only add rows.

## data-intensive-L3-05-batch-dataflow-joins-q11

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q11
format: order-steps
difficulty: 3
tags: [reduce-side-join, shuffle, mapreduce]
source: https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the stages of a reduce-side join of two inputs on `user_id`, from input to
committed output.

### Steps

- A) Each reduce task sorts its partition by key and walks each key's records
- B) Map tasks read both inputs and emit each record keyed by `user_id`
- C) The reduce task renames its private temporary file to the final output name
- D) Map output is partitioned by `hash(user_id) mod R` into R local files
- E) Reduce tasks fetch their partition's files from every map task

### Answer

B, D, E, A, C

### Why

Map tasks key the records, the partitioner splits map output into R pieces on local
disk, and each reducer pulls its piece from every mapper (the shuffle). The reducer
then sorts so that "intermediate key/value pairs are processed in increasing key
order," joins, and commits by atomic rename of its temporary file.

## data-intensive-L3-05-batch-dataflow-joins-q12

```yaml
id: data-intensive-L3-05-batch-dataflow-joins-q12
format: predict-output
difficulty: 3
tags: [many-to-many, join-cardinality, sort-merge-join]
source: https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Inside one reducer, key 7 has 2 order records and 3 shipment records. The join emits
one row per matching pair. What does this print?

### Code

```python
left  = [(7, "order-a"), (7, "order-b")]            # sorted by key
right = [(7, "ship-x"), (7, "ship-y"), (7, "ship-z")]
out = [(l, r) for k1, l in left for k2, r in right if k1 == k2]
print(len(out))
```

### Answer

`6`

### Why

An inner join on a key that repeats on both sides emits the cross product of the two
groups: 2 × 3 rows. The reducer must buffer one side's group for that key, so a key
that is hot on both sides costs memory in the reducer and rows in the output.

### Verified-output

```text
6
```

docker python:3.12-slim (Python 3.12.14)
