---
lesson: backend-engineering-L4-03-schema-evolution-events
title: Evolving event schemas
skill: backend-engineering
track: data-changes
level: L4
status: verified
version-pin: "Node 22.22.3 with avsc 5.7.9 and protobufjs 7.6.6 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## backend-engineering-L4-03-schema-evolution-events-q01

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q01
format: mcq
difficulty: 4
tags: [avro-defaults, backward-compatibility, replay]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-28
status: verified
also: [data-intensive-L2-03-schema-evolution-rules]
```

### Stem

Finance needs a `currency` field on `OrderCreated`, which six services
consume from a Kafka topic with Avro and Confluent Schema Registry. How do
you add it?

Constraints: the subject is on the registry's default `BACKWARD` mode; the
topic keeps 30 days; a reporting consumer replays the whole topic every
Monday; every order so far was in USD.

### Options

- A) Add `currency` as a `string` with `"default": "USD"`, so records written before the change resolve to the default
- B) Add `currency` without a default and deploy the producers and all six consumers inside one release window
- C) Start an `orders.v2` topic with the new schema and move consumers over one at a time as they are ready
- D) Register the new schema after switching the subject to `NONE`, so the registry accepts the required field

### Answer

A

### Why

Avro schema resolution reads old data with the new schema field by field:
"if the reader's record schema has a field that contains a default value,
and writer's schema does not have a field with the same name, then the
reader should use the default value", but with no default "an error is
signalled". Monday's replay reads 30 days of records without the field, so
the default is what keeps it running; USD is the value those records meant,
which is what makes the default honest.

### Tradeoffs

- A) fits — accept: every pre-change record reads as USD for as long as it exists, so the default must be what old producers meant. Old and new records resolve under one schema.
- B) wins when no consumer ever reads a record older than the deploy — here Monday's replay does, and `BACKWARD` rejects the registration because the new schema cannot read old data.
- C) wins when the change cannot be expressed compatibly (a rename or a type change) — here it is one added field, and a second topic doubles retention and consumer work.
- D) breaks at Monday's replay — the registration goes through, then every old record fails resolution with `no matching field for default-less OrderCreated.currency`.

## backend-engineering-L4-03-schema-evolution-events-q02

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q02
format: predict-output
difficulty: 4
trap: true
tags: [schema-resolution, avro, default-less-field]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-28
status: verified
```

### Stem

A consumer upgraded its reader schema to v2 and reads a record that was
written with v1 last year. What does the script print?

Constraints: avsc 5.7.9 on Node 22; `createResolver` implements Avro schema
resolution.

### Code

```js
import avro from 'avsc'
const v1 = avro.Type.forSchema({ type: 'record', name: 'OrderCreated', fields: [
  { name: 'order_id', type: 'long' }, { name: 'amount_cents', type: 'int' } ] })
const bytes = v1.toBuffer({ order_id: 42, amount_cents: 1999 })
const v2 = avro.Type.forSchema({ type: 'record', name: 'OrderCreated', fields: [
  { name: 'order_id', type: 'long' }, { name: 'amount_cents', type: 'int' },
  { name: 'currency', type: 'string' } ] })
try { console.log(JSON.stringify(v2.fromBuffer(bytes, v2.createResolver(v1)))) }
catch (e) { console.log(`${e.constructor.name}: ${e.message}`) }
```

### Options

- A) `{"order_id":42,"amount_cents":1999,"currency":null}`, the missing field filled with null
- B) `{"order_id":42,"amount_cents":1999,"currency":""}`, the missing field filled with the type's empty value
- C) `Error: no matching field for default-less OrderCreated.currency`, raised while building the resolver
- D) `{"order_id":42,"amount_cents":1999}`, the field the writer never wrote left out of the decoded record

### Answer

C

### Why

Resolution matches fields by name, and for a reader field the writer lacks
the spec is explicit: with no default value "an error is signalled". Avro
has no implicit empty values; a `string` field is either present in the
data, defaulted in the reader schema, or unreadable. The error surfaces at
resolver construction, before a single record is decoded, which is why a
consumer with this schema fails at startup rather than on one bad record.

### Why not

- A) Null needs a union type and a default of `null`; a plain `string` cannot hold it.
- B) Confuses Avro with protobuf's zero values; Avro fills nothing on its own.
- D) Records are decoded against the reader schema in full; a field cannot be silently absent.

### Verified-output

```
add currency, no default    : Error: no matching field for default-less OrderCreated.currency
add currency, default "USD" : {"order_id":42,"amount_cents":1999,"currency":"USD"}
```
Node v22.22.3, avsc 5.7.9 (darwin/arm64); the second line is the same script with `default: 'USD'` on the new field

## backend-engineering-L4-03-schema-evolution-events-q03

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q03
format: debug-snippet
difficulty: 4
tags: [field-rename, avro-aliases, reader-schema]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate renamed `amount_cents` to `total_cents` in the consumer's reader
schema to match a new domain model, and the consumer now fails at startup
with the log below. Which change lets it read every record in the topic?

Constraints: the topic holds 30 days of records written as `amount_cents`;
producers are another team's and will not change this quarter.

### Code

```json
{ "type": "record", "name": "OrderCreated", "fields": [
  { "name": "order_id", "type": "long" },
  { "name": "total_cents", "type": "int" } ] }
```

```
Error: no matching field for default-less OrderCreated.total_cents
```

### Options

- A) Give `total_cents` a `"default": 0` so the resolver no longer needs a writer field of that name
- B) Add `"aliases": ["amount_cents"]` to `total_cents`, mapping the writer's field onto the new name
- C) Set the subject's compatibility to `NONE` so the registry lets the renamed reader schema through
- D) Re-encode the topic's 30 days of records under the new schema into a fresh topic and read that instead

### Answer

B

### Why

To the resolver a rename is a removal plus an addition, and the added field
has no writer counterpart. Aliases are the spec's rename mechanism: they
"function by re-writing the writer's schema using aliases from the reader's
schema", so a writer field `amount_cents` is read as `total_cents` and the
value comes through (reproduced below). Nothing on the producer side or in
the topic has to change.

### Why not

- A) The consumer starts, and every one of the 30 days of records reads `total_cents: 0`; a silent zero is worse than the crash.
- C) The registry is not involved in this failure; resolution happens in the consumer, against the writer schema embedded with each record.
- D) A copy of the topic to fix a consumer-side name, with the producers still writing `amount_cents` into the old one.

### Verified-output

```
rename to total_cents       : Error: no matching field for default-less OrderCreated.total_cents
rename with alias           : {"order_id":42,"total_cents":1999}
```
Node v22.22.3, avsc 5.7.9 (darwin/arm64); the record was written with the v1 schema (`order_id`, `amount_cents`)

## backend-engineering-L4-03-schema-evolution-events-q04

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q04
format: what-breaks
difficulty: 4
tags: [protobuf-rename, field-numbers, json-mapping]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-28
status: verified
also: [data-intensive-L2-03-schema-evolution-rules]
```

### Stem

Product wants `customer_id` renamed to `buyer_id` in the protobuf
`OrderCreated` message. Pick the change.

Constraints: two consumers decode the binary form with generated code; a
third consumes the message through the protobuf JSON mapping and reads
fields by name; the topic keeps 14 days.

### Scenario

The rename ships to producers at 10:00; consumers redeploy on their own
schedules over the following week.

### Options

- A) Rename the field in place and keep number 2, since the binary wire format identifies fields by number, not by name
- B) Add `buyer_id = 4`, have producers fill both fields for two releases, then drop `customer_id` and reserve its number and name
- C) Rename the field to `buyer_id` and move it to number 4 in the same change, dropping number 2 from the message
- D) Define `OrderCreatedV2` as a new message type on a new topic and migrate the three consumers to it

### Answer

B

### Why

The wire format carries field numbers, so a rename that keeps number 2 is
invisible to binary decoders (reproduced: the same bytes decode as
`buyer_id`), but the JSON mapping and any code that reads the field by
name break at once. Adding a new number and populating both is the only
change that keeps every consumer reading during the week they redeploy;
the guide's rules for the cleanup follow: "Field numbers should never be
reused", so number 2 is reserved when it goes.

### Tradeoffs

- A) wins when every consumer decodes the binary form with generated code — here the JSON consumer reads `customer_id` by name and gets `undefined`.
- B) fits — accept: two releases of double-populated payloads and a reserved number and name in the message forever. Every consumer reads its field throughout the week.
- C) breaks at the 14 days of old records — bytes written under number 2 decode with `buyer_id` absent, because number 4 never appears in them.
- D) wins when several fields change shape at once — here one rename does not justify a second topic and a migration for three consumers.

### Verified-output

```
producer v1 as written        : {"order_id":42,"customer_id":"c_9f1","amount_cents":1999}
rename customer_id->buyer_id  : {"order_id":42,"buyer_id":"c_9f1","amount_cents":1999}
renumber: buyer_id = 4        : {"order_id":42,"amount_cents":1999}
TypeError: Cannot read properties of undefined (reading 'toUpperCase')
```
Node v22.22.3, protobufjs 7.6.6 (`keepCase: true`); one buffer encoded with the original message, decoded with each variant; the last line is a JSON consumer running `event.customer_id.toUpperCase()` on a payload that carries `buyer_id`

## backend-engineering-L4-03-schema-evolution-events-q05

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q05
format: cloze-config
difficulty: 4
tags: [schema-registry, transitive-compatibility, retention]
source: https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html
last-verified: 2026-09-28
status: verified
also: [data-intensive-L2-03-schema-evolution-rules]
```

### Stem

Producers of `orders` change the schema about once a week and the topic
keeps 30 days, so up to five schema versions sit in it at once; consumers
run the newest schema and must read every record. Fill in the subject's
compatibility level.

Constraints: consumers deploy before producers on each change; the
registry is Confluent Schema Registry.

### Config

```http
PUT /config/orders-value
Content-Type: application/vnd.schemaregistry.v1+json

{"compatibility": "____"}
```

### Answer

`BACKWARD_TRANSITIVE`

### Why

`BACKWARD` only checks a new schema against the previous one: "consumers
using the new schema X can process data written by producers using schema X
or X-1, but not necessarily X-2". With five versions alive in the topic
that is not enough; the docs name `BACKWARD_TRANSITIVE` for exactly this,
where "consumers using the new schema X can process data written by
producers using schema X, X-1, or X-2", and note that the default
`BACKWARD` "is non-transitive".

## backend-engineering-L4-03-schema-evolution-events-q06

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q06
format: order-steps
difficulty: 4
tags: [field-removal, rollout-order, backward-compatibility]
source: https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html
last-verified: 2026-09-28
status: verified
```

### Stem

You are removing `legacy_sku` from the Avro `OrderCreated` schema. Order
the rollout.

Constraints: the subject is `BACKWARD`; four consumers still declare
`legacy_sku` without a default in their reader schemas; a sink connector
writes the events into a warehouse table that has the column; the topic
keeps 30 days.

### Steps

- A) Remove every use of `legacy_sku` from consumer code and from each consumer's reader schema, then deploy the consumers
- B) Deploy producers with the schema that drops the field; the serializer registers it under the subject on first produce
- C) Wait out the topic's 30-day retention, or confirm the replay consumers no longer need the field
- D) Drop `legacy_sku` from the warehouse table that the sink connector writes

### Answer

A, B, C, D

### Why

Removing a field is a backward-compatible change, so the registry accepts
it, but backward compatibility protects new readers of old data, not old
readers of new data: a consumer whose reader schema still has `legacy_sku`
without a default hits "an error is signalled" on the first record written
without it. The docs put it as a rule: "upgrade all consumers before you
start producing new events". The warehouse column waits until no record in
the retention window can still carry a value for it.

## backend-engineering-L4-03-schema-evolution-events-q07

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q07
format: mcq
difficulty: 4
tags: [json-events, expand-contract, type-change]
source: https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html
last-verified: 2026-09-28
status: verified
```

### Stem

Your JSON `OrderCreated` event carries `amount` as an integer in cents;
you must move to a money object `{ "amount": 1999, "currency": "EUR" }`.
Twelve consumers across four teams read the topic, each on its own release
cadence. How do you change the payload?

Constraints: no schema registry; the topic keeps 7 days and two consumers
replay it after incidents; no budget for a new service this quarter.

### Options

- A) Change `amount` in place to the object and bump the envelope's `version` to 2 so consumers branch on it
- B) Start `orders.v2` with the new shape and run a translator that republishes each v2 event in v1 form on the old topic
- C) Change `amount` in place on a date announced to the four teams, after each has deployed a parser that accepts both
- D) Add `money` next to `amount`, keep writing both, and drop `amount` once the last consumer reads `money`

### Answer

D

### Why

Without a registry the topic itself is the contract, and both shapes will
coexist in it for at least the 7-day retention. Adding a field is the one
change every consumer already tolerates, so each team moves to `money`
when it deploys and the replay consumers meet only records they can read;
the type change happens in the consumer's choice of field, never in a field
they already parse. The registry docs describe the same asymmetry: adding a
field is the forward-compatible change, and consumers on the old schema
keep working "even though they may not be able to use the full
capabilities of the new schema".

### Tradeoffs

- A) breaks at the first replay — a consumer without the branch parses the object as a number and computes `NaN`, and every team must deploy the branch before the switch.
- B) wins when the contract is reshaped wholesale and a translator can be run — here it is one field, and the quarter has no budget for a service.
- C) wins when all four teams can deploy inside one window — here their cadences differ, and the 7 days of old records still need the old parser after the date.
- D) fits — accept: two fields carrying the same value for months, and a removal step someone must remember to schedule. No consumer ever meets a shape it cannot parse.

## backend-engineering-L4-03-schema-evolution-events-q08

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q08
format: mcq
difficulty: 4
tags: [enum-evolution, avro-enum-default, unknown-symbol]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-28
status: verified
also: [data-intensive-L3-08-dataflow-api-evolution]
```

### Stem

You are defining the `status` field of a new `OrderStatusChanged` Avro
event; today it has `PAID` and `SHIPPED`, and `REFUNDED` and others will
follow. Which shape do you ship?

Constraints: one consumer belongs to a partner that redeploys quarterly;
producers ship weekly; Confluent Schema Registry on `BACKWARD`.

### Options

- A) An Avro `enum` that includes an `UNKNOWN` symbol declared as the enum's `default`, which readers route to a fallback path
- B) An Avro `enum` with today's symbols only, adding a symbol later by upgrading every consumer before the producer
- C) A plain `string` field holding the symbol name, which each consumer validates against its own list of known values
- D) An `int` status code with a lookup table published in a shared library that every consumer pins to a version

### Answer

A

### Why

Avro enums resolve by symbol, and the spec covers the new-symbol case: "if
the writer's symbol is not present in the reader's enum and the reader has
a default value, then that value is used, otherwise an error is
signalled". A partner reader compiled with the enum's default keeps
decoding when `REFUNDED` arrives (reproduced below), while one without it
stops on the first such record. The default must be in the schema from the
first version, because a partner cannot be redeployed to add it.

### Tradeoffs

- A) fits — accept: every reader must do something sensible with `UNKNOWN`, and the symbol stays in the schema forever. A new symbol reaches old readers as `UNKNOWN`, not as a crash.
- B) wins when every consumer is in-house and deploys before the producer — here the partner redeploys quarterly, and its reader would fail with `cannot read "Status" as "Status"`.
- C) wins when values are free-form text — here the schema stops checking symbols at all, so a producer typo reaches every consumer.
- D) breaks at library lag — a consumer pinned to the old table maps the new code to nothing, the same failure with less to read in the data.

### Verified-output

```
old reader, no enum default       : Error: cannot read "Status" as "Status"
old reader, default UNKNOWN       : {"order_id":42,"status":"UNKNOWN"}
```
Node v22.22.3, avsc 5.7.9 (darwin/arm64); the record was written with an enum holding `PAID, SHIPPED, REFUNDED`, the readers know `PAID, SHIPPED` (plus `UNKNOWN` as `default` in the second run)

## backend-engineering-L4-03-schema-evolution-events-q09

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q09
format: debug-snippet
difficulty: 4
tags: [json-consumer, field-rename, tolerant-reader]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-28
status: verified
```

### Stem

At 10:04 the loyalty consumer started crashing on every `OrderCreated`
with the log below; the consumer code has not changed since March. What
happened, and what do you do first?

Constraints: JSON events; the order team deployed at 10:00; the loyalty
team owns only the consumer.

### Code

```js
const customerKey = event.customer_id.toUpperCase()
```

```
TypeError: Cannot read properties of undefined (reading 'toUpperCase')
    at file:///srv/loyalty/consumer.mjs:2:39
event: {"type":"OrderCreated","order_id":42,"buyer_id":"c_9f1","amount_cents":1999}
```

### Options

- A) Guest checkouts now produce orders without a customer; add optional chaining and skip loyalty for them
- B) The producer now sends `customer_id` as a number for new accounts; wrap it in `String()` before `toUpperCase`
- C) The producer renamed `customer_id` to `buyer_id`; have it roll back, then reintroduce `buyer_id` alongside `customer_id` with a removal date
- D) The producer moved the order fields under a `data` envelope; read `event.data.customer_id` and redeploy the consumer

### Answer

C

### Why

The logged event still carries the customer, under a new name, so the
contract changed on the producer side at 10:00 and the fix belongs there:
a rename is a removal to every existing reader. Protobuf's guide states
the same asymmetry for its own JSON mapping, where names, not numbers,
identify fields. Rolling the producer back restores loyalty at once;
shipping the new name as an added field gives every consumer a window to
move, and the removal of the old name becomes a scheduled contract change.

### Why not

- A) The event has a customer, `c_9f1`; a null-guard would silently drop loyalty for every order.
- B) `buyer_id` is a string in the log; the field's name changed, not its type.
- D) The fields are at the top level in the logged event; there is no envelope to unwrap.

### Verified-output

```
TypeError: Cannot read properties of undefined (reading 'toUpperCase')
    at file:///private/tmp/ss-backend-l4br/node/jsonrename.mjs:2:39
```
Node v22.22.3; the script parses the logged payload and runs the consumer's line

## backend-engineering-L4-03-schema-evolution-events-q10

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q10
format: mcq
difficulty: 4
tags: [compatibility-mode, forward-compatibility, upgrade-order]
source: https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html
last-verified: 2026-09-28
status: verified
also: [data-intensive-L2-03-schema-evolution-rules]
```

### Stem

A new `shipments` topic exists for two partner services that read it
through a mirror and redeploy quarterly; your producers deploy daily and
will add required fields (no defaults) over the next months. Which
compatibility level do you set on the subject?

Constraints: no in-house consumer reads the topic; the partners' reader
schemas must keep working unchanged between their quarterly deploys.

### Options

- A) `BACKWARD`, the default, and ask the partners to deploy each new reader schema before the producer change ships
- B) `FORWARD`, so data written with each new schema stays readable by the partners' last schema until they upgrade
- C) `FULL`, so the topic stays readable in both directions and neither side has to coordinate its deploys
- D) `NONE`, and have the producers check the partners' reader schemas in CI before every release

### Answer

B

### Why

The docs match the mode to who upgrades first: `FORWARD` "means that data
produced with a new schema can be read by consumers using the last schema",
so "first upgrade all producers to using the new schema ... then upgrade
the consumers". A reader ignores writer fields it does not know, so a
required field added by the producer costs the partners nothing until
their next quarterly deploy. `FULL` would refuse the same field, because
it also demands that the new schema read old data, which a default-less
field cannot do.

### Tradeoffs

- A) wins when consumers are yours to deploy first — here `BACKWARD` demands the partners move before every producer change, which their cadence cannot do.
- B) fits — accept: your new consumers, if any appear, cannot read old records that lack the required fields, and the registry rejects removals of fields the partners still need.
- C) wins when both sides deploy slowly and every change can carry a default — here required fields without defaults fail the backward half of the check.
- D) breaks at the first release that skips the CI check — nothing in the write path stops an incompatible schema from reaching the partners' mirror.

## backend-engineering-L4-03-schema-evolution-events-q11

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q11
format: what-breaks
difficulty: 4
tags: [type-promotion, avro, id-growth]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-28
status: verified
also: [data-intensive-L2-03-schema-evolution-rules]
```

### Stem

`order_id` is an Avro `int` and the sequence behind it will pass 2^31 in
about four months. Pick the schema change.

Constraints: ids stay numeric; the field must keep the name `order_id`,
which partner contracts reference; nine consumers store it in their own
databases and can all redeploy within two weeks; the subject is
`BACKWARD`; the topic keeps 30 days.

### Scenario

Consumers deploy the new reader schema first; a week later producers
switch, and a replay reads 30 days of records written before the change.

### Options

- A) Change `order_id` to `string`, so ids can grow without bound and consumers treat them as opaque
- B) Keep `int` and reset the sequence, reusing the ids of orders older than two years
- C) Add `order_id_long` next to `order_id`, and drop the old field once every consumer reads the new one
- D) Change the field's type from `int` to `long` in place, under the subject's current setting

### Answer

D

### Why

Resolution allows a writer type to be promoted to the reader's: "int is
promotable to long, float, or double", so a reader on `long` reads every
old record (reproduced below), and the registry accepts the change under
`BACKWARD`. No promotion goes to `string`, and none goes downward: a
consumer still on `int` cannot resolve a `long` writer schema at all,
whatever the value, which is why `BACKWARD` rolls out consumers first. The
name constraint is what rules out a parallel `order_id_long`, which would
end with the wrong name in the contract or a second migration back.

### Tradeoffs

- A) wins when ids must become non-numeric, on a new field or a new topic — here the in-place change fails, since `int` does not promote to `string`: new readers fail on old records and the registry refuses it under `BACKWARD`.
- B) breaks at the nine consumer databases — a reused id collides with a stored order in every one of them.
- C) wins when the field may change its name, or consumers cannot redeploy before producers — here `order_id` must keep its name, so the new field ends as `order_id_long` in partner contracts or needs a second migration back.
- D) fits — accept: every consumer must deploy the `long` reader before producers switch, since a reader still on `int` fails on the first record written with the new schema. Old records read unchanged.

### Verified-output

```
widen amount_cents to long  : {"order_id":42,"amount_cents":1999}
```
Node v22.22.3, avsc 5.7.9 (darwin/arm64); a record written with `amount_cents: int` read by a reader schema declaring it `long`

## backend-engineering-L4-03-schema-evolution-events-q12

```yaml
id: backend-engineering-L4-03-schema-evolution-events-q12
format: what-breaks
difficulty: 5
tags: [message-key, partition-ordering, key-change]
source: https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html
last-verified: 2026-09-28
status: verified
```

### Stem

A new customer-timeline consumer wants every event of a customer, and its
team proposes changing the topic's message key from `order_id` to
`customer_id`. Pick the design.

Constraints: existing consumers rely on per-order ordering; the timeline
needs a customer's events within a minute, in any order; 24 partitions;
30-day retention.

### Scenario

The key change ships at noon; an order created at 11:59 is cancelled at
12:01.

### Options

- A) Change the key to `customer_id`, so the timeline consumer reads each customer's events from one partition
- B) Use a composite key `customer_id:order_id`, so the partitioner groups events for both consumers at once
- C) Keep `order_id` as the key and let the timeline consumer index events by `customer_id` in its own store
- D) Mirror the topic into `orders.by-customer` keyed by `customer_id`, and point the timeline consumer at that

### Answer

C

### Why

The key is the ordering contract: the outbox router uses `aggregateid` as
the message key because it "is important for maintaining correct order in
Kafka partitions". Changing it mid-topic moves an order's later events to
a different partition from its earlier ones, so `OrderCancelled` for the
11:59 order can be consumed before its `OrderCreated`. The timeline needs
grouping, not ordering, and grouping is a consumer-side index; only an
ordering need would justify a second keyed topic.

### Tradeoffs

- A) breaks at the 11:59 order — its `OrderCreated` sits on the partition chosen by `order_id`, its `OrderCancelled` on the one chosen by `customer_id`, and consumers can see them in either order.
- B) wins when the topic is new, with no records under the old key — here the composite key sends the 11:59 order's cancellation to a new partition too, and it groups nothing by customer since the partitioner hashes the whole key.
- C) fits — accept: the timeline consumer maintains its own customer index, and a customer's events arrive from many partitions. Every existing contract holds.
- D) wins when the timeline needs per-customer ordering — here any order within a minute suffices, so the mirror doubles storage and adds a component for nothing.
