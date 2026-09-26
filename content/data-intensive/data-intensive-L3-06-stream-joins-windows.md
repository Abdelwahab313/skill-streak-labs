---
lesson: data-intensive-L3-06-stream-joins-windows
title: Stream joins, windows & watermarks
skill: data-intensive
track: derived-data
level: L3
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L3-06-stream-joins-windows-q01

```yaml
id: data-intensive-L3-06-stream-joins-windows-q01
format: mcq
difficulty: 3
tags: [window-join, inner-join, flink]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/operators/joining/
last-verified: 2026-09-26
status: verified
```

### Stem

A Flink 2.3 job joins `orders` and `payments` by order id in 10-minute tumbling
event-time windows. An order lands in the window [12:00, 12:10) and its payment in
[12:10, 12:20). What does the join emit for that order?

### Options

- A) One joined pair, emitted when the second window closes, since Flink
  keeps unmatched elements from the first window until a match turns up
- B) Nothing: a window join pairs elements with the same key in the same
  window, behaves like an inner join, and each element sits in one window
- C) The order with a null payment when the first window closes, followed
  by a correction once the payment arrives in the next window over
- D) An error at runtime, since a window join requires that every key has
  at least one element from each of the two streams in every window

### Answer

B

### Why

The docs: a window join "joins the elements of two streams that share a common key
and lie in the same window," and "behaves like an inner-join, meaning elements from
one stream will not be emitted if they don't have a corresponding element from the
other stream." Pairs that straddle a boundary are lost; an interval join relative to
each order's timestamp avoids that.

### Why not

- A) Window state is per window; nothing carries unmatched elements forward.
- C) Window joins are inner joins; there is no null-padded output.
- D) Missing matches are normal; they just produce no output.

## data-intensive-L3-06-stream-joins-windows-q02

```yaml
id: data-intensive-L3-06-stream-joins-windows-q02
format: predict-output
difficulty: 3
tags: [sliding-windows, window-assignment, event-time]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/operators/windows/
last-verified: 2026-09-26
status: verified
```

### Stem

This models how a sliding window assigner places one event. Windows are 10 minutes
long and start every 5 minutes. What does it print for an event at minute 7?

### Code

```python
def sliding_windows(ts, size, slide):
    last_start = ts - ts % slide
    return [(s, s + size) for s in range(last_start, ts - size, -slide)]

print(sliding_windows(ts=7, size=10, slide=5))   # minutes
```

### Answer

`[(5, 15), (0, 10)]`

### Why

The docs: "sliding windows can be overlapping if the slide is smaller than the window
size. In this case elements are assigned to multiple windows." With size 10 and
slide 5, each event belongs to 10 / 5 = 2 windows, so a per-window count counts it
twice across the two outputs; that is the point of a sliding window, not a bug.

### Verified-output

```text
[(5, 15), (0, 10)]
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-06-stream-joins-windows-q03

```yaml
id: data-intensive-L3-06-stream-joins-windows-q03
format: debug-snippet
difficulty: 3
tags: [global-windows, triggers, flink]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/operators/windows/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Flink 2.3 job should emit a running click count per user. It runs for hours,
state grows, and the sink never receives a record. Which change fixes it?

### Code

```java
clicks
    .keyBy(c -> c.userId)
    .window(GlobalWindows.create())
    .sum("count")
    .sinkTo(sink);
```

### Options

- A) Enable checkpointing, because a window only emits its result when a
  checkpoint completes and records the window's contents as final
- B) Add a watermark strategy, because the global window fires when the
  watermark reaches the end of the stream's current event time
- C) Replace `sum` with a `ProcessWindowFunction`, because a plain `sum`
  aggregation never emits until the job is stopped and drained
- D) Add a trigger such as `CountTrigger`, or use a time-based window,
  because a global window's default trigger never fires at all

### Answer

D

### Why

The docs: a global window "is only useful if you also specify a custom trigger.
Otherwise, no computation will be performed, as the global window does not have a
natural end," and "The default trigger of the GlobalWindow is the NeverTrigger which
does never fire." Flink also never removes global windows on its own, so their
state keeps growing.

### Why not

- A) Checkpoints snapshot state; they do not fire windows.
- B) A global window has no end timestamp for a watermark to pass.
- C) The window function runs only when a trigger fires; none ever does here.

## data-intensive-L3-06-stream-joins-windows-q04

```yaml
id: data-intensive-L3-06-stream-joins-windows-q04
format: predict-output
difficulty: 4
tags: [allowed-lateness, late-firing, watermarks]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/operators/windows/
last-verified: 2026-09-26
status: verified
```

### Stem

This models the Flink docs' example: 5-minute tumbling windows with 1 minute of
allowed lateness. An event stamped 12:03 arrives at three different moments, given
as the watermark in minutes past 12:00. What prints?

### Code

```python
SIZE, LATENESS = 5, 1            # minutes: tumbling 5-min windows, 1 min allowed lateness
def handle(event_ts, watermark):
    end = event_ts - event_ts % SIZE + SIZE
    if watermark < end:            return "on time"
    if watermark < end + LATENESS: return "late firing"
    return "dropped"

# event for window [12:00, 12:05) arriving at three different watermarks
for wm in (4.5, 5.5, 7.0):
    print(wm, handle(event_ts=3.0, watermark=wm))
```

### Options

- A) `4.5 on time`, `5.5 late firing`, `7.0 dropped`: the window stays until
  the watermark passes 12:06, and a late event within that fires it again
- B) `4.5 on time`, `5.5 dropped`, `7.0 dropped`: once the watermark passes
  a window's end, every event for that window is late and gets discarded
- C) `4.5 on time`, `5.5 on time`, `7.0 late firing`: allowed lateness moves
  the window's end, so the window only fires once the watermark is at 12:06
- D) `4.5 late firing`, `5.5 late firing`, `7.0 dropped`: an event counts as
  late as soon as its timestamp is behind the time at which it arrives

### Answer

A

### Why

The docs: Flink "will create a new window for the interval between 12:00 and 12:05
when the first element with a timestamp that falls into this interval arrives, and
it will remove it when the watermark passes the 12:06 timestamp." A late but not
dropped element "could trigger another firing for the window," a late firing, so
downstream must accept updated results for the same window.

### Why not

- B) That is the default allowed lateness of 0, not this configuration.
- C) Lateness does not delay the main firing at the window's end.
- D) Lateness is measured against the watermark, not against arrival time.

### Verified-output

```text
4.5 on time
5.5 late firing
7.0 dropped
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L3-06-stream-joins-windows-q05

```yaml
id: data-intensive-L3-06-stream-joins-windows-q05
format: mcq
difficulty: 3
tags: [late-data, side-outputs, flink]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/operators/windows/
last-verified: 2026-09-26
status: verified
```

### Stem

Finance asks why the per-hour revenue from a Flink 2.3 job is slightly lower than the
ledger. The windows use the default allowed lateness. How can the team see exactly
which events the windows discarded?

### Options

- A) Raise the job's parallelism, since events are only dropped when the
  window operator falls behind and runs out of buffer space for them
- B) Read the checkpoint files, since Flink writes every discarded element
  into the next checkpoint along with the state of the window operator
- C) Call `sideOutputLateData(tag)` on the windowed stream and read the
  side output, which receives the elements that were discarded as late
- D) Switch the windows to processing time, since processing-time windows
  report the events they drop to the job's log file at the WARN level

### Answer

C

### Why

The docs: "By default, the allowed lateness is set to 0. That is, elements that
arrive behind the watermark will be dropped," and "Using Flink's side output feature
you can get a stream of the data that was discarded as late." The side output can
feed a correction job or an alert.

### Why not

- A) Late data is defined by the watermark, not by load.
- B) Dropped elements are not stored anywhere.
- D) Processing-time windows have no late data, but they also measure the wrong
  hour for revenue.

## data-intensive-L3-06-stream-joins-windows-q06

```yaml
id: data-intensive-L3-06-stream-joins-windows-q06
format: what-breaks
difficulty: 4
tags: [idle-sources, watermarks, kafka-partitions]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/event-time/generating_watermarks/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Flink 2.3 job reads a 12-partition Kafka topic. Producers route one region's
events to partition 11, and that region goes quiet overnight. What happens to the
job's hourly event-time windows?

### Scenario

```text
partitions 0-10: events every second, watermarks advancing
partition 11: no events since 22:00
WatermarkStrategy.forBoundedOutOfOrderness(Duration.ofSeconds(20))
```

### Options

- A) The windows keep firing on time, because each partition's source
  subtask fires its own windows independently of the other partitions
- B) The windows stop firing: the operator's watermark is the minimum over
  its inputs, and the idle partition's watermark stays at about 22:00
- C) The windows fire but leave out partitions 0-10, because the operator
  waits for partition 11 and drops the others' events as late in the end
- D) The job fails its next checkpoint, because a source subtask with no
  events for an hour is treated as crashed and the job then restarts

### Answer

B

### Why

The docs: if a partition "does not carry events for a while... the watermark will be
held back, because it is computed as the minimum over all the different parallel
watermarks." Downstream operators take "the minimum of its input streams' event
times," so no window after 22:00 can close. `withIdleness(...)` marks such inputs
idle so the others can advance the watermark.

### Why not

- A) After `keyBy`, window operators combine watermarks from all inputs.
- C) The other partitions' events are buffered in open windows, not dropped.
- D) An idle source is not a failure; checkpoints still complete.

## data-intensive-L3-06-stream-joins-windows-q07

```yaml
id: data-intensive-L3-06-stream-joins-windows-q07
format: cloze-config
difficulty: 3
tags: [idle-sources, watermark-strategy, flink]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/event-time/generating_watermarks/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the `WatermarkStrategy` method (Flink 2.3, Java) that marks an input idle
after a minute with no events, so it stops holding back the watermark.

### Config

```java
WatermarkStrategy
    .<Tuple2<Long, String>>forBoundedOutOfOrderness(Duration.ofSeconds(20))
    .____(Duration.ofMinutes(1));
```

### Answer

`withIdleness`

### Why

The docs offer this "convenience helper" for idle inputs. The trade-off: once the
quiet partition is marked idle, its events that arrive later may already be behind
the watermark and count as late.

## data-intensive-L3-06-stream-joins-windows-q08

```yaml
id: data-intensive-L3-06-stream-joins-windows-q08
format: mcq
difficulty: 3
tags: [interval-join, event-time, flink]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/operators/joining/
last-verified: 2026-09-26
status: verified
```

### Stem

A Flink 2.3 interval join matches each order with payments in
`.between(Duration.ofMinutes(0), Duration.ofMinutes(15))`. An order is stamped 12:00.
Which payments for it are joined?

### Options

- A) Payments stamped between 11:45 and 12:15, because the bounds apply on
  both sides of the order's time, whatever their signs are in the call
- B) Payments that arrive within 15 minutes of processing time after the
  order arrives, since interval joins measure the time of arrival
- C) Payments stamped between 12:00 and 12:15, with 12:15 excluded, since
  the upper bound of an interval join is exclusive unless it is changed
- D) Payments stamped from 12:00 to 12:15, both ends included by default;
  the joined pair takes the larger of the two timestamps it joined

### Answer

D

### Why

The docs: the join matches `a.timestamp + lowerBound <= b.timestamp <= a.timestamp +
upperBound`, "these boundaries are inclusive, but .lowerBoundExclusive() and
.upperBoundExclusive() can be applied," a joined pair gets "the larger timestamp...
of the two elements," and "The interval join currently only supports event time."

### Why not

- A) The bounds are signed offsets; a lower bound of 0 excludes earlier payments.
- B) Interval joins use event time only.
- C) Both bounds are inclusive unless made exclusive explicitly.

## data-intensive-L3-06-stream-joins-windows-q09

```yaml
id: data-intensive-L3-06-stream-joins-windows-q09
format: what-breaks
difficulty: 4
tags: [co-partitioning, kafka-streams, joins]
source: https://kafka.apache.org/43/streams/developer-guide/dsl-api/
last-verified: 2026-09-26
status: verified
```

### Stem

A Kafka Streams 4.3 app joins the `clicks` topic (6 partitions) with the `users`
table topic (12 partitions), both keyed by user id. Many clicks never find their
user. What breaks?

### Scenario

```java
KStream<String, Click> clicks = builder.stream("clicks");   // 6 partitions
KTable<String, User> users = builder.table("users");        // 12 partitions
clicks.join(users, (c, u) -> enrich(c, u));
```

### Options

- A) The inputs are not co-partitioned: with different partition counts, one
  key can land in different partition numbers on the two topics
- B) The table has not finished loading, since a KTable reads its topic only
  once a day, and clicks that arrive before that reload find no user yet
- C) The join is windowed by default, and clicks older than the default
  five-minute window no longer match the user row that they belong to
- D) The users topic is compacted, so the older user records the join needs
  have been deleted and no longer exist for the clicks to be joined with

### Answer

A

### Why

The docs: "For equi-joins, input data must be co-partitioned when joining," which
requires that "The input topics of the join (left side and right side) must have the
same number of partitions" and the same partitioning strategy, so "input records
with the same key from both sides of the join, are delivered to the same stream
task." A `GlobalKTable` join or repartitioning one side avoids the requirement.

### Why not

- B) A KTable is continuously updated from its changelog topic.
- C) "KStream-KTable joins are always non-windowed joins."
- D) Compaction keeps each key's latest value, which is what a table join needs.

## data-intensive-L3-06-stream-joins-windows-q10

```yaml
id: data-intensive-L3-06-stream-joins-windows-q10
format: what-breaks
difficulty: 4
tags: [stream-table-join, time-dependence, versioned-tables]
source: https://kafka.apache.org/43/streams/developer-guide/dsl-api/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Kafka Streams 4.3 app enriches orders with each customer's tax region from a plain
(unversioned) KTable. A customer moves at 10:00; an order stamped 09:59 is processed
after the move update. What does the order get, and what makes the join time-aware?

### Scenario

```text
customers table: c7 -> region=EU (09:00), c7 -> region=UK (10:00)
orders stream:   o1 (c7, ts=09:59), processed after the 10:00 update
```

### Options

- A) EU, because a KStream-KTable join always looks up the table row whose
  timestamp is closest to the order, whether or not the table is versioned
- B) No result, because the order is older than the table's newest row, and
  the join drops stream records that are older than the table's latest update
- C) UK, the table's state at processing time; a versioned table with a grace
  period joins the latest row stamped at or before the order's timestamp
- D) Both, because the join emits one output record for every version of
  the customer row that has been seen since the order's timestamp

### Answer

C

### Why

The docs: "Only input records for the left side (stream) trigger the join. Input
records for the right side (table) update only the internal right-side join state."
A plain table holds the latest value at processing time. "When the table is
versioned, the table record to join with is determined by performing a timestamped
lookup," and a grace period buffers the stream for table records that arrive late.

### Why not

- A) Timestamped lookups need a versioned table.
- B) Records are dropped only when older than a versioned table's history retention.
- D) The join emits one output per stream record.

## data-intensive-L3-06-stream-joins-windows-q11

```yaml
id: data-intensive-L3-06-stream-joins-windows-q11
format: order-steps
difficulty: 3
tags: [window-lifecycle, triggers, allowed-lateness]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/operators/windows/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the life of one Flink 2.3 event-time tumbling window with allowed lateness
greater than 0.

### Steps

- A) The watermark passes the window's end and the default trigger fires
- B) The first element whose timestamp falls in the window arrives
- C) The watermark passes the window's end plus the allowed lateness
- D) A late element arrives and causes a late firing
- E) Flink removes the window and its state

### Answer

B, A, D, C, E

### Why

The docs: "a window is created as soon as the first element that should belong to
this window arrives," the event-time trigger "fires once the watermark passes the end
of a window," a late element within the allowed lateness "could trigger another
firing," and the window "is completely removed when the time... passes its end
timestamp plus the user-specified allowed lateness."

## data-intensive-L3-06-stream-joins-windows-q12

```yaml
id: data-intensive-L3-06-stream-joins-windows-q12
format: mcq
difficulty: 4
tags: [session-windows, late-data, window-merging]
source: https://nightlies.apache.org/flink/flink-docs-release-2.3/docs/dev/datastream/operators/windows/
last-verified: 2026-09-26
status: verified
```

### Stem

A Flink 2.3 job uses event-time session windows with a 30-minute gap and some
allowed lateness. A user's two sessions have already fired as separate results. A
late click then arrives, stamped between them. What can happen?

### Options

- A) The click is dropped, because a session that has fired is closed and
  can accept no further elements, even ones that arrive within lateness
- B) The late click bridges the gap, the two sessions merge into one, and a
  late firing emits a result that supersedes the two earlier outputs
- C) The click opens a third session of its own between the other two, and
  the earlier results stay as they are with a new third output added
- D) The click is added to whichever session is closer in time, and only
  that session's result is updated while the other remains unchanged

### Answer

B

### Why

The docs: "In case of session windows, late firings can further lead to merging of
windows, as they may 'bridge' the gap between two pre-existing, unmerged windows."
Consumers of session results must treat later outputs as replacing earlier ones,
not as extra sessions.

### Why not

- A) Allowed lateness keeps fired windows open until end plus lateness.
- C) Session windows merge whenever elements fall within the gap of each other.
- D) Merging takes in both neighbours if the click is within the gap of both.
