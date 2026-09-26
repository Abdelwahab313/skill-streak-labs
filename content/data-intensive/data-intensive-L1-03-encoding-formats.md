---
lesson: data-intensive-L1-03-encoding-formats
title: Encoding formats: JSON, Protobuf, Avro
skill: data-intensive
track: encoding-evolution
level: L1
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L1-03-encoding-formats-q01

```yaml
id: data-intensive-L1-03-encoding-formats-q01
format: mcq
difficulty: 1
tags: [protobuf, field-tags, wire-format]
source: https://protobuf.dev/programming-guides/encoding/
last-verified: 2026-09-26
status: verified
```

### Stem

In Protocol Buffers binary encoding, what identifies which field a value
belongs to?

### Options

- A) The field's name, written as a short UTF-8 string in front of each value
  so that any reader can match it against its own schema
- B) The field's position in the `.proto` file, since values are written in
  declaration order with no marker between them at all
- C) A hash of the field's name and type, computed by the compiler and stored
  as a fixed 4-byte prefix in front of every value
- D) A tag built from the field number and the wire type, so the name is known
  only to code that has the `.proto` definition

### Answer

D

### Why

The encoding guide: the tag is "(field_number << 3) | wire_type," and "the
binary version of a message just uses the field's number as the key – the
name and declared type for each field can only be determined on the decoding
end by referencing the message type's definition." Numbers, not names, are
the contract.

### Why not

- A) That is JSON's approach; Protobuf's compactness comes from dropping
  names from the wire.
- B) Positional encoding without markers is Avro's approach, not Protobuf's.
- C) No name hashes are involved; the key is the number chosen by the
  author in the `.proto` file.

## data-intensive-L1-03-encoding-formats-q02

```yaml
id: data-intensive-L1-03-encoding-formats-q02
format: predict-output
difficulty: 2
tags: [protobuf, tag-byte, wire-types]
source: https://protobuf.dev/programming-guides/encoding/
last-verified: 2026-09-26
status: verified
```

### Stem

Field 1 of a message is a `string` (wire type LEN = 2). What is the tag byte,
in hex, that precedes its value on the wire?

### Code

```python
field_number, wire_type = 1, 2
print(format((field_number << 3) | wire_type, "02x"))
```

### Answer

`0a`

### Why

The tag is `(field_number << 3) | wire_type` = `(1 << 3) | 2` = 10 = `0x0a`.
This is why so many Protobuf hex dumps start with `0a`: field 1 is usually a
string or nested message, both length-delimited.

### Verified-output

```text
0a
```

docker python:3.12 (Python 3.12.14)

## data-intensive-L1-03-encoding-formats-q03

```yaml
id: data-intensive-L1-03-encoding-formats-q03
format: mcq
difficulty: 2
tags: [avro, writer-schema, binary-encoding]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-26
status: verified
```

### Stem

fastavro 1.12.2 encodes the record `{"name": "Ann", "age": 30}` as the five
bytes `06 41 6e 6e 3c`. With no field names or tags in those bytes, how does
a reader decode them?

### Options

- A) It tries each field in the reader's own schema against the bytes until
  the types line up, like a parser that backtracks on a mismatch
- B) It needs the exact schema the writer used, and walks those bytes
  field by field in the order in which that schema declares them
- C) It relies on a type byte that Avro writes before each value, from which
  string and int values can be told apart on their own
- D) It treats the first value as the record's key and the rest as a list
  of values, which the application then maps onto fields itself

### Answer

B

### Why

The Avro spec: binary encoding "does not include field names,
self-contained information about the types of individual bytes, nor field or
record separators," so "the original schema must be provided along with the
data." Here `06` is the zig-zag length 3, `41 6e 6e` is "Ann", and `3c` is
the zig-zag int 30.

### Why not

- A) Without the writer's schema there is nothing to line up against;
  guessing types from raw bytes is not how Avro works.
- C) The spec explicitly says no per-value type information is written.
- D) Avro records have no key/value structure on the wire; they are just
  field values in schema order.

## data-intensive-L1-03-encoding-formats-q04

```yaml
id: data-intensive-L1-03-encoding-formats-q04
format: fill-blank
difficulty: 2
tags: [avro, zig-zag, varint]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-26
status: verified
```

### Stem

Avro encodes `int` and `long` with variable-length zig-zag coding. Fill in
the byte for the value 1.

### Code

```text
value   encoded byte (hex)
0       00
-1      01
1       ____
-2      03
```

### Answer

`02` (accepted: `0x02`)

### Why

Zig-zag interleaves signed values onto unsigned ones (0, -1, 1, -2, 2 → 0,
1, 2, 3, 4) so that small negative numbers stay small; a plain varint of -1
would need the full width. The result is then written as a varint, which is
why 30 became `3c` (60) in Avro's output.

## data-intensive-L1-03-encoding-formats-q05

```yaml
id: data-intensive-L1-03-encoding-formats-q05
format: predict-output
difficulty: 2
tags: [json, number-precision, interop]
source: https://www.rfc-editor.org/rfc/rfc8259#section-6
last-verified: 2026-09-26
status: verified
```

### Stem

A service emits 64-bit ids in JSON. What does Node.js 22 print for this
one?

### Code

```console
$ node -e 'console.log(JSON.parse("{\"id\": 9007199254740993}").id)'
```

### Answer

`9007199254740992`

### Why

RFC 8259 only promises that integers in `[-(2**53)+1, (2**53)-1]` are
interoperable, because many parsers store every number as an IEEE 754
double. 2^53 + 1 has no exact double, so it silently rounds to 2^53. Large
ids in JSON are usually sent as strings for this reason.

### Verified-output

```text
9007199254740992
```

docker node:22 (Node.js v22.23.3)

## data-intensive-L1-03-encoding-formats-q06

```yaml
id: data-intensive-L1-03-encoding-formats-q06
format: what-breaks
difficulty: 2
tags: [language-specific-formats, pickle, security]
source: https://docs.python.org/3/library/pickle.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Python worker decodes jobs from a shared queue with `pickle.loads`. A
partner team now wants to publish jobs to the same queue. What breaks?

### Scenario

The partner's producer is outside your trust boundary, and the queue does not
sign or authenticate messages.

### Options

- A) Only interoperability: the partner must also write Python, but a Python
  producer on their side can publish jobs to the queue safely
- B) Throughput, since pickle output is text-based and several times bigger
  than an equivalent binary encoding of the same job payload
- C) Security: crafted pickle data runs arbitrary code in the worker at
  decode time, so any producer can take over the worker process
- D) Schema evolution only: adding a field to the job class will make older
  workers raise an error on every message that carries the field

### Answer

C

### Why

The Python docs: "It is possible to construct malicious pickle data which
will execute arbitrary code during unpickling. Never unpickle data that could
have come from an untrusted source." Language-built-in serializers
reconstruct arbitrary objects, which is exactly what makes them dangerous at
a trust boundary.

### Why not

- A) Pickle is Python-only, but a Python producer does not fix the problem;
  the danger is who controls the bytes.
- B) The docs describe pickle as a binary format, not a text one.
- D) Versioning pain is real with pickle, but it is not what breaks first
  here.

## data-intensive-L1-03-encoding-formats-q07

```yaml
id: data-intensive-L1-03-encoding-formats-q07
format: mcq
difficulty: 1
tags: [self-describing, json, schemas]
source: https://protobuf.dev/programming-guides/encoding/
last-verified: 2026-09-26
status: verified
```

### Stem

A generic debugging tool has no schema files at all and must print each
message with its field names. Which encoding makes that possible?

### Options

- A) JSON, because every message carries its field names as text next to
  the values, so no schema is needed to label them
- B) Protobuf, because each value is prefixed with a tag, and the tag byte
  can be turned back into the field name that it encodes
- C) Avro, because a binary Avro record lists its field names once at the
  start of the record, before the field values themselves
- D) Protobuf or Avro alike, because both formats reserve a header area in
  the message for a copy of the schema used to write it

### Answer

A

### Why

JSON is self-describing: names travel in every message, which costs space
and gives up nothing to a schemaless reader. Protobuf's tag holds only a
number and wire type; the encoding guide says the name "can only be
determined on the decoding end by referencing the message type's
definition."

### Why not

- B) The tag encodes the field number, not the name; without the `.proto`
  the tool sees `1`, `2`, `3`.
- C) A binary Avro record contains no names at all; the schema lives
  outside the record (for example in a container-file header).
- D) Neither format embeds its schema in each message; that is precisely
  where their compactness comes from.

## data-intensive-L1-03-encoding-formats-q08

```yaml
id: data-intensive-L1-03-encoding-formats-q08
format: predict-output
difficulty: 2
tags: [protobuf, default-values, backward-compatibility]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-26
status: verified
```

### Stem

`old_bytes` was written by code whose `Person` had only `name = 1` and
`age = 2`. The new code (Python protobuf 7.36.2) added `string email = 3`.
What does the last line print?

### Code

```python
p = v2_pb2.Person()
p.ParseFromString(old_bytes)
print(repr(p.email))
```

### Answer

`''`

### Why

A field that is absent on the wire takes its type's default in proto3,
which for `string` is the empty string. New code can read old data without
error, but it cannot tell "never sent" from "sent as empty," which is why
new fields need a sensible default meaning.

### Verified-output

```text
''
```

docker python:3.12 (Python 3.12.14, protobuf 7.36.2, grpcio-tools 1.84.0)

## data-intensive-L1-03-encoding-formats-q09

```yaml
id: data-intensive-L1-03-encoding-formats-q09
format: cloze-config
difficulty: 2
tags: [avro, defaults, schema-evolution]
source: https://avro.apache.org/docs/1.12.0/specification/
last-verified: 2026-09-26
status: verified
```

### Stem

A new reader schema adds `email`, and must still read records written before
the field existed. Fill in the attribute name that makes that work.

### Config

```json
{"type": "record", "name": "Person", "fields": [
  {"name": "name",  "type": "string"},
  {"name": "age",   "type": "int"},
  {"name": "email", "type": ["null", "string"], "____": null}
]}
```

### Answer

`default`

### Why

The spec: if the reader's field "contains a default value, and writer's
schema does not have a field with the same name, then the reader should use
the default"; with no default "an error is signalled." In a fastavro 1.12.2
run, the same read without a default failed with `No default value for field
email in Person`.

## data-intensive-L1-03-encoding-formats-q10

```yaml
id: data-intensive-L1-03-encoding-formats-q10
format: what-breaks
difficulty: 2
tags: [protobuf, field-numbers, silent-data-loss]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-26
status: verified
```

### Stem

A refactor renumbers `string name = 1;` to `string name = 4;` in a
`.proto`. New code (Python protobuf 7.36.2) then reads messages written
before the change. What breaks?

### Scenario

```proto
// before
message Person { string name = 1; int32 age = 2; }
// after
message Person { string name = 4; int32 age = 2; }
```

### Options

- A) Parsing raises a decode error on the first old message, since the
  reader meets field number 1 and has no matching field defined for it
- B) Nothing: the reader falls back to matching fields by type when a number
  is not found, so `name` still picks up the string from field 1
- C) `name` reads back as an empty string with no error, while `age` is
  fine; field 1's bytes are kept only as an unknown field
- D) Both fields come back empty, since changing any field number shifts the
  offsets of all the fields that follow it in the message

### Answer

C

### Why

The guide: "Changing field numbers for any existing field is not safe";
it is "equivalent to deleting the field and adding a new field." The reader
finds nothing under number 4, so `name` is the default `''`; in the verified
run `age` still decoded as `30`. The loss is silent, which is what makes it
dangerous.

### Why not

- A) Unknown field numbers are skipped and preserved, not treated as errors.
- B) Protobuf never matches by type or name; the number is the only key.
- D) Protobuf has no positional offsets; each field is independently tagged,
  so `age` is unaffected.

## data-intensive-L1-03-encoding-formats-q11

```yaml
id: data-intensive-L1-03-encoding-formats-q11
format: mcq
difficulty: 2
tags: [protobuf, unknown-fields, forward-compatibility]
source: https://protobuf.dev/programming-guides/proto3/
last-verified: 2026-09-26
status: verified
```

### Stem

An old service (no `email` field in its `.proto`) reads a message that
includes `email`, changes `age`, and writes the message back. With Python
protobuf 7.36.2, what happens to `email`?

### Options

- A) It is dropped, because the old code has no field to keep it in, and
  newer readers will then find `email` empty in the rewritten message
- B) It survives: proto3 keeps unknown fields during parsing and writes them
  back out when the message is serialized again
- C) Parsing fails, because proto3 refuses any message that contains a field
  number which is missing from the reader's `.proto` definition
- D) It survives only as a copy stored in a side table, which a newer reader
  must query explicitly to find the value of the field

### Answer

B

### Why

The proto3 guide: "Proto3 messages preserve unknown fields and include them
during parsing and in the serialized output." In the verified run the
round-tripped message still carried `email = 'a@x.io'`. This is what lets old
code sit in the middle of a pipeline without destroying new data.

### Why not

- A) Assumes a reader can only keep what its own schema names; proto3
  keeps unknown fields and re-emits them on serialization.
- C) Unknown fields are expected during rollouts and are not an error.
- D) Unknown fields are kept inside the message itself, not in a separate
  store.

## data-intensive-L1-03-encoding-formats-q12

```yaml
id: data-intensive-L1-03-encoding-formats-q12
format: order-steps
difficulty: 2
tags: [protobuf, wire-format, varint]
source: https://protobuf.dev/programming-guides/encoding/
last-verified: 2026-09-26
status: verified
```

### Stem

Python protobuf 7.36.2 serialized `Person(name="Ann", age=30)` (name = 1,
age = 2) as `0a 03 41 6e 6e 10 1e`. Put the parts in wire order.

### Steps

- A) `41 6e 6e`: the UTF-8 bytes of "Ann"
- B) `10`: tag for field 2, wire type VARINT
- C) `0a`: tag for field 1, wire type LEN
- D) `1e`: the varint value 30
- E) `03`: the length of the string, in bytes

### Answer

C, E, A, B, D

### Why

Each field is a tag, then its payload. A LEN field's payload is a varint
length followed by that many bytes; a VARINT field's payload is the number
itself. `0x10` is `(2 << 3) | 0` and `0x1e` is 30. Seven bytes total, with no
field names anywhere.
