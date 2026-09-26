---
lesson: data-intensive-L3-08-dataflow-api-evolution
title: Dataflow through services, workflows & events
skill: data-intensive
track: encoding-evolution
level: L3
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L3-08-dataflow-api-evolution-q01

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q01
format: mcq
difficulty: 3
tags: [rpc, compatibility, rolling-upgrades]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-26
status: verified
```

### Stem

A gRPC service is deployed before its many clients, which upgrade over weeks. It
adds a field to both its request and its response messages. Which compatibility does
each direction need during those weeks?

### Options

- A) Requests need forward compatibility and responses need backward
  compatibility, because the server is the one reading the old messages
- B) Requests need backward compatibility (new server reads old clients'
  requests) and responses forward (old clients read the new responses)
- C) Both directions need only backward compatibility, because the server is
  always the newer side and it both reads and writes every message there is
- D) Neither direction needs any, because gRPC negotiates a common schema
  version when each connection opens and converts messages between them

### Answer

B

### Why

Old clients send requests without the new field, so the new server must read old
data: backward compatibility. New responses reach old clients, which must read newer
data: forward compatibility. The protobuf guide: after adding a field, "messages
serialized by code using your 'old' message format can still be parsed by your new
generated code," and "old binaries simply ignore the new field when parsing."

### Why not

- A) It swaps which side reads which messages.
- C) Old clients read the new server's responses, so forward compatibility is
  needed too.
- D) gRPC does not negotiate schemas; each side decodes with its own `.proto`.

## data-intensive-L3-08-dataflow-api-evolution-q02

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q02
format: predict-output
difficulty: 4
tags: [protobuf, open-enums, unknown-values]
source: https://protobuf.dev/programming-guides/enum/
last-verified: 2026-09-26
status: verified
```

### Stem

A proto3 service adds `REFUNDED = 2` to its `Status` enum. An old client, compiled
with only `PENDING = 0; PAID = 1;`, parses a refunded order with Python protobuf
7.36.2. What does this print?

### Code

```python
import order_v1_pb2 as v1, order_v2_pb2 as v2
wire = v2.Order(id=7, status=v2.REFUNDED).SerializeToString()   # new service writes
old = v1.Order.FromString(wire)                                   # old client reads
print(old.status, v1.Status.Name(old.status) if old.status in v1.Status.values() else "?")
print(old.SerializeToString() == wire)
```

### Answer

```text
2 ?
True
```

### Why

proto3 enums are open: they "will parse the value 2 and store it directly in the
field," and the accessor "will return something that represents 2." The old client
has no name for it, but the value survives a re-serialization intact. A closed
(proto2) enum would instead put 2 in the unknown field set and report the default.

### Verified-output

```text
2 ?
True
```

docker python:3.12-slim, protobuf 7.36.2, classes generated with grpcio-tools 1.84.0

## data-intensive-L3-08-dataflow-api-evolution-q03

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q03
format: debug-snippet
difficulty: 3
tags: [open-enums, forward-compatibility, clients]
source: https://protobuf.dev/programming-guides/enum/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The day the order service starts returning `REFUNDED = 2`, an old client's order
page crashes for refunded orders. Which change to the client makes it survive
enum values added in the future?

### Code

```python
LABELS = {v1.PENDING: "Pending", v1.PAID: "Paid"}

def label(order):
    return LABELS[order.status]          # KeyError: 2
```

### Options

- A) Pin the server to the client's `.proto` version, so that the server
  never sends an enum value that the old client was not compiled to know
- B) Switch the field to a proto2 closed enum, so that unknown values are
  dropped while parsing and the client never sees the unexpected number
- C) Catch the error and retry the RPC, since the server may send one of
  the known values on a later attempt when the order has been refreshed
- D) Treat values the client does not know as a normal case, for example
  `LABELS.get(order.status, "Unknown")`, since open enums deliver them

### Answer

D

### Why

With open enums the old client receives the integer 2, as the run showed. The
protobuf guide calls adding an enum value wire-safe but warns it "would be a
compilation break for any code with an exhaustive switch on that enum." Forward
compatibility needs the reading code to handle values from newer versions too.

### Why not

- A) Freezing the server blocks every future change on the slowest client.
- B) A closed enum reports the default, so a refunded order would show as
  `PENDING`: silently wrong instead of crashing.
- C) The value is stable; retrying returns the same 2.

## data-intensive-L3-08-dataflow-api-evolution-q04

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q04
format: what-breaks
difficulty: 3
tags: [grpc, deadlines, rpc]
source: https://grpc.io/docs/guides/deadlines/
last-verified: 2026-09-26
status: verified
```

### Stem

A checkout service calls a gRPC inventory service with no deadline set. The inventory
service's database stalls, and its handler hangs without failing. What happens to
checkout?

### Scenario

```python
stock = inventory_stub.Reserve(request)      # no timeout= argument
```

### Options

- A) The call fails after gRPC's default 30-second deadline with
  `DEADLINE_EXCEEDED`, and checkout returns an error to its own caller
- B) Checkout's calls wait indefinitely, so its workers and connections fill
  up with stuck requests until checkout itself stops responding
- C) The server's gRPC library notices the stall and cancels the handler
  after a minute, which returns `CANCELLED` to the waiting checkout call
- D) gRPC retries the call on another inventory replica after the default
  retry policy's timeout, so checkout sees only a short increase in latency

### Answer

B

### Why

The docs: "By default, gRPC does not set a deadline which means it is possible for a
client to end up waiting for a response effectively forever. To avoid this you should
always explicitly set a realistic deadline in your clients." A remote call's failure
modes differ from a local call's; unbounded waits turn one slow dependency into a
cascading outage.

### Why not

- A) There is no default deadline.
- C) Servers cancel only once "a deadline set by the client has passed"; there is
  none here.
- D) "there is no default retry policy," and nothing has failed to retry.

## data-intensive-L3-08-dataflow-api-evolution-q05

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q05
format: mcq
difficulty: 4
tags: [deadline-propagation, clock-skew, grpc]
source: https://grpc.io/docs/guides/deadlines/
last-verified: 2026-09-26
status: verified
```

### Stem

A gRPC Java service receives a call with 2 seconds left and calls a downstream service
while handling it. How is the deadline passed on, and why that way?

### Options

- A) As the original absolute time, so that both services cancel at exactly
  the same instant, whatever their clocks happen to read at that moment
- B) As a fresh 2-second deadline, so that the downstream service always
  gets the full time budget that the original client asked for at the start
- C) As a timeout with the elapsed time deducted, which shields the system
  from clock skew between the two servers that an absolute time would hit
- D) Not at all: each hop must set its own deadline, because a deadline is
  only valid on the connection between the original client and first server

### Answer

C

### Why

The docs: propagation "is enabled by default (e.g. Java and Go)," and "Since a
deadline is set point in time, propagating it as-is to a server can be problematic
as the clocks on the two servers might not be synchronized. To address this gRPC
converts the deadline to a timeout from which the already elapsed time is already
deducted."

### Why not

- A) An absolute time would be read against a different, possibly skewed clock.
- B) A fresh budget would let the downstream call outlive the original caller.
- D) Java and Go propagate by default; C++ needs it enabled explicitly.

## data-intensive-L3-08-dataflow-api-evolution-q06

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q06
format: mcq
difficulty: 3
tags: [grpc-retry, idempotence, unknown-outcome]
source: https://grpc.io/docs/guides/retry/
last-verified: 2026-09-26
status: verified
```

### Stem

A `Charge` RPC fails with `DEADLINE_EXCEEDED`. No retry policy is configured, and
gRPC does not retry it. Why not, and what must the caller add before retrying itself?

### Options

- A) The server may have processed it, and gRPC retries on its own only when
  sure it was not; the caller needs a key the server dedupes on
- B) gRPC retries only once the server confirms it failed, so the caller must
  first query the server for the charge's status before it sends it again
- C) gRPC never retries unary calls, so the caller must switch to a streaming
  RPC, which gRPC will retry whenever the stream breaks for any reason
- D) The request message was already freed by the client after sending, so
  the caller must build a new request with a fresh charge id before retrying

### Answer

A

### Why

The docs: without a policy, "Only RPCs that failed due to low-level races are
retried, and only if gRPC is certain the RPCs have not been processed by a server."
After a timeout the charge may have gone through, so a blind retry can charge twice;
a client-chosen key that the server records makes the retry safe.

### Why not

- B) There is no confirmation step; the outcome is unknown to the client.
- C) Retry policies apply to unary calls; streams are not the fix.
- D) A fresh id is exactly what turns the retry into a second charge.

## data-intensive-L3-08-dataflow-api-evolution-q07

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q07
format: predict-output
difficulty: 3
tags: [schema-migration, table-rewrite, postgresql]
source: https://www.postgresql.org/docs/17/sql-altertable.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Data outlives code: a 1-million-row table gains two columns. A changed
`pg_relation_filenode` means PostgreSQL 17 rewrote the table. Which of the three
printed filenodes differ?

### Code

```sql
SELECT pg_relation_filenode('users');                             -- 16440
ALTER TABLE users ADD COLUMN plan text DEFAULT 'free';
SELECT pg_relation_filenode('users');                             -- ?
ALTER TABLE users ADD COLUMN created_at timestamptz DEFAULT clock_timestamp();
SELECT pg_relation_filenode('users');                             -- ?
```

### Options

- A) Both statements rewrite the table, because every existing row must get
  a stored value for the new column, so each prints a new filenode
- B) Neither rewrites the table, because PostgreSQL 17 stores the defaults
  of all added columns in the catalog, so all three filenodes are 16440
- C) Only the first rewrites the table, because `'free'` is a stored text
  value while `clock_timestamp()` is computed lazily when the rows are read
- D) Only the second rewrites the table: `'free'` is stored once in the
  catalog for old rows, while a volatile default needs a value per row

### Answer

D

### Why

The docs: with "a non-volatile DEFAULT... the result stored in the table's metadata.
That value will be used for the column for all existing rows... Adding a column with
a volatile DEFAULT... will require the entire table and its indexes to be
rewritten." The run printed 16440, 16440, 16447. Old rows keep their old layout and
the catalog supplies the new column, which is how one database holds many
generations of data.

### Why not

- A) Constant defaults avoid the rewrite.
- B) A volatile default must differ per row, so it cannot sit in the catalog.
- C) It is the other way round; volatile defaults are evaluated for each row now.

### Verified-output

```text
16440
16440
16447
```

docker postgres:17 (PostgreSQL 17.11), psql -tA

## data-intensive-L3-08-dataflow-api-evolution-q08

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q08
format: cloze-config
difficulty: 3
tags: [temporal, workflow-versioning, patching]
source: https://docs.temporal.io/develop/python/versioning
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the Temporal Python SDK call that lets a changed workflow run new code for
new executions while replays of older executions keep taking the old path.

### Config

```python
if workflow.____("my-patch"):
    self._result = await workflow.execute_activity(post_patch_activity, ...)
else:
    self._result = await workflow.execute_activity(pre_patch_activity, ...)
```

### Answer

`patched`

### Why

The docs: "Using patched inserts a marker into the Event History. During Replay, if a
Worker encounters a history with that marker, it will fail the Workflow task when the
Workflow code doesn't produce the same patch marker." Histories recorded before the
patch have no marker, so their replay takes the old branch.

## data-intensive-L3-08-dataflow-api-evolution-q09

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q09
format: what-breaks
difficulty: 4
tags: [durable-execution, replay, determinism]
source: https://docs.temporal.io/develop/python/versioning
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Temporal workflow ran `charge` then `ship`. A developer swaps them to `ship` then
`charge`, without patching, and deploys while 3,000 executions are part-way through.
What breaks?

### Scenario

```python
# before:  await execute_activity(charge, ...); await execute_activity(ship, ...)
# after:   await execute_activity(ship, ...);   await execute_activity(charge, ...)
```

### Options

- A) In-flight executions replay their history against the new code, get a
  different command sequence, and hit nondeterminism errors
- B) In-flight executions switch to the new order at their next step, so some
  orders are shipped twice and some are never charged at all by the workflow
- C) Nothing: each execution keeps running the code version that started it,
  because Temporal stores the workflow's code together with its history
- D) The deploy is rejected by the Temporal server, because it checks each new
  worker's code against the histories of the open executions before use

### Answer

A

### Why

Workflow code "must be deterministic to support replay": a worker rebuilds state by
re-running the code against the recorded Event History, which must "issue the same
sequence of Commands." Reordering activities breaks that for executions recorded with
the old order. The docs: such a change needs versioning, or "you are likely to cause a
nondeterminism error."

### Why not

- B) Replay detects the mismatch rather than silently mixing orders.
- C) Temporal stores history, not code; the new worker's code replays it.
- D) The server does not inspect code; the failure appears at replay.

## data-intensive-L3-08-dataflow-api-evolution-q10

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q10
format: mcq
difficulty: 3
tags: [durable-execution, activities, side-effects]
source: https://docs.temporal.io/workflow-definition
last-verified: 2026-09-26
status: verified
```

### Stem

A Temporal workflow calls a pricing API directly from workflow code, and workflows
fail after worker restarts. Why do the docs say external calls belong in activities?

### Options

- A) Workflow code runs on the Temporal server, which has no network access,
  while activities run inside the worker process with the network available
- B) Workflow code is replayed to rebuild state, so a live call could return
  something new; activities run outside replay, results recorded
- C) Activities are faster than workflow code, because the worker keeps a
  cached result of each activity and reuses it for every later workflow
- D) Workflow code is limited to one second of running time per step, and
  calls to an outside API often take longer than that limit allows

### Answer

B

### Why

The docs: "Workflow code must be deterministic to support replay. To handle
non-deterministic operations like API calls... put them in Activities. Activities
execute outside the replay path and are automatically retried." The activity's result
is stored in the Event History, so replay reuses it instead of calling again.

### Why not

- A) Workflow code runs in workers, not on the server.
- C) Results are recorded per execution, not shared across workflows.
- D) The constraint is determinism, not a time limit.

## data-intensive-L3-08-dataflow-api-evolution-q11

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q11
format: order-steps
difficulty: 3
tags: [temporal, patching, deprecation]
source: https://docs.temporal.io/develop/python/versioning
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of retiring old workflow code with Temporal's patching API.

### Steps

- A) Replace `patched()` with `deprecate_patch()` and remove the old branch
- B) Wrap the new code in `if workflow.patched("my-patch")`, keeping the old branch
- C) Remove `deprecate_patch()` once no executions of the pre-patch code remain
- D) Deploy, and let new and old executions run side by side

### Answer

B, D, A, C

### Why

The docs describe "a three-step process: Patch in any new, updated code using the
patched() function. Run the new patched code alongside old code. Remove old code and
use deprecate_patch()... Once there are no longer any open Workflow Executions of the
previous version of the code, remove deprecate_patch()." Code changes wait on the
oldest running execution, as schema changes wait on the oldest stored row.

## data-intensive-L3-08-dataflow-api-evolution-q12

```yaml
id: data-intensive-L3-08-dataflow-api-evolution-q12
format: mcq
difficulty: 3
tags: [event-logs, retention, compatibility]
source: https://kafka.apache.org/43/design/design/
last-verified: 2026-09-26
status: verified
```

### Stem

A Kafka 4.3 topic keeps events forever and has had five producer schema versions over
four years. A new analytics service will read it from the beginning. Which versions
must its reader handle?

### Options

- A) Only the latest, because Kafka rewrites retained records into the
  newest schema whenever a producer registers a new schema version
- B) Only the versions produced during the consumer group's retention
  window, because older records are skipped when a new group starts
- C) All five, because retained records keep the encoding they were written
  with, so the oldest record is part of the reader's contract
- D) Only the first, because a new consumer is pinned to the schema the
  topic had when it was created and it converts newer records to it

### Answer

C

### Why

The Kafka design doc's retention discards "old log data... after a fixed period of
time or when the log reaches some predetermined size"; with infinite retention,
nothing is discarded. Brokers store records as producers wrote them, so the reader
must decode every version still in the log: retention sets how far back backward
compatibility must reach.

### Why not

- A) Brokers do not transform record payloads.
- B) A new group starting from the earliest offset reads every retained record.
- D) Consumers decode with their own reader schema; nothing pins them.
