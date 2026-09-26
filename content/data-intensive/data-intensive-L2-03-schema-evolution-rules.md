---
lesson: data-intensive-L2-03-schema-evolution-rules
title: Schema evolution: compatibility rules
skill: data-intensive
track: encoding-evolution
level: L2
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L2-03-schema-evolution-rules-q01

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q01
format: mcq
difficulty: 2
tags: [backward-compatibility, forward-compatibility, definitions]
source: https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html
last-verified: 2026-09-26
status: verified
```

### Stem

In Confluent Schema Registry (Platform 8.3) terms, what does BACKWARD
compatibility guarantee?

### Options

- A) Consumers still on the old schema can read data that producers write with
  the new schema, so producers may be upgraded before any consumer
- B) Consumers using the new schema can read data written with the old
  schema, so every consumer can be upgraded before any producer is
- C) Data written with the new schema can be converted back into the old
  schema by the registry, so producers may roll back freely at any time
- D) The new schema is identical to the old one except for documentation
  changes, so consumers and producers do not need to be upgraded at all

### Answer

B

### Why

Confluent: BACKWARD means "consumers using new schema can read data written with
old schema," and it is the registry's default mode. It is the same idea as
DDIA's backward compatibility: newer code can read older data. The upgrade
order follows: "upgrade all consumers before you start producing new events."

### Why not

- A) That is FORWARD compatibility: older readers, newer data.
- C) The registry checks compatibility; it does not convert data between
  versions.
- D) Compatibility modes exist precisely to allow real changes.

## data-intensive-L2-03-schema-evolution-rules-q02

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q02
format: predict-output
difficulty: 3
tags: [avro, defaults, schema-resolution]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

With fastavro 1.12.2, `old_bytes` was written with `v1` (`name`, `age`). `v2`
adds `{"name": "email", "type": "string"}` with no default. What happens?

### Code

```python
schemaless_reader(io.BytesIO(old_bytes), v1, v2)   # writer=v1, reader=v2
```

### Options

- A) It returns `{'name': 'Ann', 'age': 30, 'email': None}`, since any field
  that is missing in the data is filled with null by the reader
- B) It returns `{'name': 'Ann', 'age': 30, 'email': ''}`, since a string
  field that is missing takes the empty string as its default value
- C) It raises `SchemaResolutionError: No default value for field email in
  Person`, and no record is returned to the caller at all
- D) It returns `{'name': 'Ann', 'age': 30}`, since the reader leaves out any
  field of its schema that the writer's schema does not contain

### Answer

C

### Why

The Avro spec: "if the reader's record schema has a field with no default value,
and writer's schema does not have a field with the same name, an error is
signalled." Adding a field is only backward compatible when the field carries
a default; the registry's BACKWARD check rejects this schema for that reason.

### Why not

- A) Null is used only when the schema says so, as `"default": null` on a
  union with `null`.
- B) Implicit type defaults are Protobuf's proto3 behavior, not Avro's.
- D) The reader's output always has the reader's fields; it cannot drop
  one.

### Verified-output

```text
fastavro._read_common.SchemaResolutionError: No default value for field email in Person
```

docker python:3.12 (Python 3.12.14, fastavro 1.12.2), last line of the traceback

## data-intensive-L2-03-schema-evolution-rules-q03

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q03
format: predict-output
difficulty: 2
tags: [avro, forward-compatibility, ignored-fields]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-26
status: verified
```

### Stem

`new_bytes` was written with `v2`, which has `name`, `age` and `email`. An old
consumer reads it with `v1` (`name`, `age`) as its reader schema. What does it
print, using fastavro 1.12.2?

### Code

```python
print(schemaless_reader(io.BytesIO(new_bytes), v2, v1))  # writer=v2, reader=v1
```

### Answer

`{'name': 'Ann', 'age': 30}`

### Why

"If the writer's record contains a field with a name not present in the
reader's record, the writer's value for that field is ignored." That rule makes
adding a field forward compatible: old readers keep working while new writers
roll out.

### Verified-output

```text
{'name': 'Ann', 'age': 30}
```

docker python:3.12 (Python 3.12.14, fastavro 1.12.2)

## data-intensive-L2-03-schema-evolution-rules-q04

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q04
format: what-breaks
difficulty: 3
tags: [protobuf, type-widening, truncation]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A producer widens `int32 age = 2` to `int64 age = 2` and starts sending values
above 2^31. Consumers still on the `int32` definition (Python protobuf 7.36.2)
read them. What breaks?

### Scenario

A producer sends `age = 2147483653` (2^31 + 5).

### Options

- A) Old consumers silently read a wrong number: the 64-bit value is
  truncated to 32 bits, and this one arrives as `-2147483643`
- B) Old consumers raise a decode error, since a varint longer than 32 bits
  cannot be placed into an `int32` field by the parser
- C) Old consumers see `age` as unset (0), since the parser treats a value
  that overflows the declared type as an unknown field
- D) Nothing: `int32` and `int64` share one wire encoding, so every value
  arrives intact whichever of the two types the reader declares

### Answer

A

### Why

The proto3 guide: "int32, uint32, int64, uint64, and bool are all compatible,"
but a number that doesn't fit is handled "as if you had cast the number to that
type in C++ (for example, if a 64-bit number is read as an int32, it will be
truncated to 32 bits)." The verified run printed `-2147483643`. Wire compatible
is not value compatible.

### Why not

- B) The parser accepts the varint and truncates it; there is no error.
- C) The field number and wire type match, so the value is decoded, not
  treated as unknown.
- D) The shared encoding is why there is no error, but the reader's type
  still decides what value comes out.

## data-intensive-L2-03-schema-evolution-rules-q05

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q05
format: cloze-config
difficulty: 2
tags: [protobuf, reserved, field-numbers]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-26
status: verified
```

### Stem

`string email = 3;` was deleted from this message. Fill in the keyword that
stops anyone from ever reusing field number 3.

### Config

```proto
message Person {
  ____ 3;
  string name = 1;
  int32 age = 2;
}
```

### Answer

`reserved` (accepted: `reserved 3;` with an added `reserved "email";`)

### Why

The guide: "Removing fields is safe. The same field number must not used again
in your updated message type." Reserving the number (and, optionally, the name)
makes the compiler reject a future field that reuses it, which is the only
reliable way to keep the promise across years of edits.

## data-intensive-L2-03-schema-evolution-rules-q06

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q06
format: mcq
difficulty: 3
tags: [avro, aliases, field-rename]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-26
status: verified
```

### Stem

A team renames the Avro field `name` to `full_name` in its reader schema. Data
written with the old name must still read correctly. What does the new reader
schema need?

### Options

- A) Nothing: Avro matches fields by position, so the renamed field reads the
  same value from the data as it did under its old name
- B) A default on `full_name`, so the old data resolves to the default value
  in place of the `name` value that the old data actually holds
- C) A new field number that matches the old one, so the resolver can pair up
  the two fields despite their different names in the two schemas
- D) An alias on `full_name` listing `name`, so the resolver treats the old
  field as if it had been written under the new name all along

### Answer

D

### Why

The spec: if data "was written as a record with a field named 'x' and is read
as a record with a field named 'y' with alias 'x', then the implementation would
act as though 'x' were named 'y'." Without the alias, the fastavro run failed
with `No default value for field full_name in Person`: fields are matched by
name.

### Why not

- A) Avro resolves fields by name, not position; the verified run without an
  alias errored.
- B) A default would stop the error but silently replace every old value with
  the default.
- C) Field numbers are Protobuf's mechanism; Avro schemas have none.

## data-intensive-L2-03-schema-evolution-rules-q07

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q07
format: mcq
difficulty: 3
tags: [avro, type-promotion, compatibility]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-26
status: verified
```

### Stem

A reader schema changes one field's type. Which change still lets it read data
written under the old type, per the Avro spec?

### Options

- A) Writer `int`, reader `long`: an `int` can be promoted to a `long`, so
  every old value is read into the wider type unchanged
- B) Writer `long`, reader `int`: any `long` narrows to an `int`, and the
  values that do not fit are clamped to the largest `int`
- C) Writer `string`, reader `int`: numeric strings are parsed into integers,
  and the ones that do not parse are read as zero
- D) Writer `double`, reader `float`: a `double` is demoted to a `float`,
  losing some precision but not failing the read

### Answer

A

### Why

The spec lists the allowed promotions: "int is promotable to long, float, or
double; long is promotable to float or double; float is promotable to double;
string is promotable to bytes; bytes is promotable to string." Promotions only
widen. The fastavro run reading `long` data with an `int` reader failed with
`Schema mismatch: long is not int`.

### Why not

- B) Narrowing is not a legal promotion; resolution fails with an error.
- C) `string` promotes only to `bytes`; there is no parsing into numbers.
- D) `double` to `float` is narrowing; only `float` to `double` is allowed.

## data-intensive-L2-03-schema-evolution-rules-q08

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q08
format: what-breaks
difficulty: 3
tags: [protobuf, field-number-reuse, data-corruption]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-26
status: verified
```

### Stem

`string email = 3;` was deleted last year without `reserved`. Today someone
adds `string phone = 3;`. New code (Python protobuf 7.36.2) reads old stored
messages. What breaks?

### Scenario

Old messages were written with `email = "a@x.io"` in field 3.

### Options

- A) Parsing fails on old messages, since the parser sees that field 3 was
  written by an older schema version and refuses to read the value
- B) `phone` is empty for old messages, since the parser recognises that the
  stored value came from a field with a different name and skips it
- C) Old email addresses silently show up as phone numbers, since the wire
  carries only the number and type, and both fields are strings on 3
- D) Nothing, since proto3 keeps a hash of the field name next to each value
  and the parser discards any value whose hash does not match

### Answer

C

### Why

In the verified run, `phone` came back as `'a@x.io'`. The number and wire type
match, so the parser has no way to tell the fields apart. The guide lists what
reusing numbers causes: ambiguous decoding, "leaked PII/SPII," and "data
corruption," which is exactly why deleted numbers are reserved.

### Why not

- A) The wire format has no schema version to check against.
- B) Field names never reach the wire, so the parser cannot notice the
  rename.
- D) Proto3 stores no name hashes; the number is the only identity.

## data-intensive-L2-03-schema-evolution-rules-q09

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q09
format: order-steps
difficulty: 2
tags: [schema-registry, rollout-order, backward-compatibility]
source: https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html
last-verified: 2026-09-26
status: verified
```

### Stem

A topic uses BACKWARD compatibility in Confluent Schema Registry (Platform 8.3).
Order the rollout of a new optional field `email`.

### Steps

- A) Upgrade the producers so they start writing `email`
- B) Register the new version; the registry checks it against the last one
- C) Write the new schema version with `email` and a default value
- D) Upgrade every consumer to the new schema

### Answer

C, B, D, A

### Why

BACKWARD guarantees new readers can read old data, not that old readers can
read new data, so Confluent says to "upgrade all consumers before you start
producing new events." The default on `email` is what makes the new schema pass
the registry's check.

## data-intensive-L2-03-schema-evolution-rules-q10

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q10
format: mcq
difficulty: 3
tags: [full-compatibility, optional-fields, schema-registry]
source: https://docs.confluent.io/platform/current/schema-registry/fundamentals/schema-evolution.html
last-verified: 2026-09-26
status: verified
```

### Stem

A topic's subject is set to FULL compatibility so that producers and consumers
can upgrade in any order. Which Avro change is allowed?

### Options

- A) Adding a new field without a default, since old consumers ignore fields
  that are not in their own schema and so are unaffected by it
- B) Removing a field that has no default, since new consumers no longer need
  it and old data simply carries a value that they will ignore
- C) Renaming a field and adding an alias for it, since aliases make every
  rename safe in both directions for producers and for consumers
- D) Adding or removing a field that has a default, since each side then has
  a value to use when the other side's data lacks that field

### Answer

D

### Why

Confluent: FULL means "both backward and forward compatible" and permits
adding or removing optional fields only. A default covers both directions: new
readers fill it in for old data, and old readers, whose field was removed from
new data, fall back to their own default.

### Why not

- A) Old readers are fine, but new readers of old data hit a missing field
  with no default, which fails the backward half.
- B) Old readers of new data need a value for the removed field and have no
  default to use, which fails the forward half.
- C) An alias lives in the reader schema; an old reader has no alias for the
  new name, so the forward direction still breaks.

## data-intensive-L2-03-schema-evolution-rules-q11

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q11
format: what-breaks
difficulty: 3
tags: [rolling-upgrade, unknown-fields, data-loss]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-26
status: verified
```

### Stem

During a rolling deploy, v2 instances start writing an `email` key into user
JSON documents. v1 instances load documents into a `User` class without that
attribute, change `name`, and save the whole document. What breaks?

### Scenario

Both versions serve traffic for about an hour; the document store has no
schema of its own.

### Options

- A) v1 instances crash on every document that has `email`, since their JSON
  library rejects any key that is not declared in the target class
- B) Emails written by v2 vanish whenever a v1 instance saves the same
  document, since v1 rebuilds it from a class that has no `email`
- C) Nothing, since the document store merges each saved document with the
  stored one, so keys a writer left out are kept automatically
- D) Every document is doubled in size, since v1 saves its copy next to the
  v2 copy instead of replacing it, until a cleanup job runs

### Answer

B

### Why

Forward compatibility needs old code to preserve data it does not understand,
not just to tolerate it. A v1 read-modify-write through a model class drops the
unknown key. Proto3 avoids this by design: it keeps unknown fields and
"include[s] them during parsing and in the serialized output."

### Why not

- A) Many JSON mappers ignore unknown keys by default (Go's `encoding/json`
  does), which is exactly what makes the loss silent.
- C) A whole-document save replaces the stored document; nothing merges it.
- D) A save overwrites the document with the same id; it does not add a
  second copy.

## data-intensive-L2-03-schema-evolution-rules-q12

```yaml
id: data-intensive-L2-03-schema-evolution-rules-q12
format: debug-snippet
difficulty: 3
tags: [avro, writer-schema, schema-resolution]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-26
status: verified
```

### Stem

This consumer (fastavro 1.12.2) upgraded to schema `v2`, which adds `email` with
a default. On records produced before the upgrade it raises `EOFError`. What is
the fix?

### Code

```python
def decode(raw: bytes) -> dict:
    # v2 = name, age, email (default null)
    return schemaless_reader(io.BytesIO(raw), v2)
```

### Options

- A) Look up the schema each record was written with and pass it as the writer
  schema, with `v2` as the reader schema, so Avro can resolve the two
- B) Drop the default from `email` in `v2`, so the reader stops looking for an
  `email` value that old records do not carry and reads them without error
- C) Catch `EOFError` and return the partial record, since the only field
  that is missing at the end of an old record is the new `email` field
- D) Reorder `v2` so `email` comes first, since Avro reads optional fields
  before required ones and so fills them in from their defaults

### Answer

A

### Why

Avro bytes carry no names or tags, so the reader must walk them with the
writer's schema; "the original schema must be provided along with the data."
With only `v2`, the decoder expects an `email` value after `age` and runs off
the end. Passing writer `v1` and reader `v2` returned `{'name': 'Ann', 'age':
30, 'email': None}` in the verified run.

### Why not

- B) Without a default, resolution fails outright; and here resolution is not
  even happening, since no writer schema was given.
- C) Swallowing the error hides the bug and breaks as soon as a change is not
  at the end of the record.
- D) Field order in the schema is the byte order; reordering makes every
  record misread.
