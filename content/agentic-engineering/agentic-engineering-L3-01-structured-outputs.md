---
lesson: agentic-engineering-L3-01-structured-outputs
title: Structured outputs & strict schemas
skill: agentic-engineering
track: tools-mcp
level: L3
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L3-01-structured-outputs-q01

```yaml
id: agentic-engineering-L3-01-structured-outputs-q01
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: mcq
difficulty: 3
tags: [json-mode, structured-outputs, schema-adherence]
source: https://developers.openai.com/api/docs/guides/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate says JSON mode is enough for the invoice extractor because "the
output always parses". What does JSON mode not give you that Structured
Outputs does?

### Options

- A) Streaming, because JSON mode must return the whole object in one final chunk before parsing starts
- B) Schema adherence: JSON mode guarantees valid JSON, but not that the keys and types match your schema
- C) Refusal detection, because JSON mode turns every safety refusal into an empty JSON object silently
- D) Lower latency, because JSON mode compiles a grammar for each request and Structured Outputs caches it

### Answer

B

### Why

OpenAI's comparison table says both modes output valid JSON, but only
Structured Outputs adheres to the schema. JSON mode can still omit a
required key or invent an enum value; you would need a validator and retries
to catch that.

### Why not

- A) Structured Outputs responses can be streamed; streaming is not the
  difference between the two modes.
- C) The docs make refusals programmatically detectable under Structured
  Outputs; JSON mode does not convert them into empty objects.
- D) Grammar compilation belongs to schema-constrained decoding, not to
  JSON mode.

## agentic-engineering-L3-01-structured-outputs-q02

```yaml
id: agentic-engineering-L3-01-structured-outputs-q02
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: cloze-config
difficulty: 3
tags: [strict-mode, optional-fields, function-calling]
source: https://developers.openai.com/api/docs/guides/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

In OpenAI strict mode every property must be listed in `required`. Complete
the type so the model may still leave `unit` empty.

### Config

```json
{
  "name": "get_weather",
  "strict": true,
  "parameters": {
    "type": "object",
    "properties": {
      "location": {"type": "string"},
      "unit": {"type": ["string", "____"], "enum": ["F", "C", null]}
    },
    "required": ["location", "unit"],
    "additionalProperties": false
  }
}
```

### Answer

`"null"` (accepted: `null` as the JSON type name)

### Why

Strict mode requires every field in `required`, so the model always returns a
value for each one. The documented way to emulate an optional parameter is a
union with `null`: the key is always present, and `null` means "not
supplied".

## agentic-engineering-L3-01-structured-outputs-q03

```yaml
id: agentic-engineering-L3-01-structured-outputs-q03
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: debug-snippet
difficulty: 4
tags: [json-schema-subset, strict-tool-use, validation]
source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

Sending this strict tool to the Claude Messages API returns HTTP 400. Which
part of the schema causes it?

### Code

```json
{
  "name": "book_seats",
  "strict": true,
  "input_schema": {
    "type": "object",
    "properties": {
      "flight": {"type": "string", "pattern": "^[A-Z]{2}[0-9]{1,4}$"},
      "passengers": {"type": "integer", "minimum": 1}
    },
    "required": ["flight", "passengers"],
    "additionalProperties": false
  }
}
```

### Options

- A) The `pattern` keyword, because regular expressions are never allowed in strict tool schemas at all
- B) `additionalProperties: false`, because strict mode expects it to be left out and set by the API itself
- C) `minimum` on `passengers`, because numerical constraints are outside the supported JSON Schema subset
- D) The integer type, because strict schemas accept only `number` for numeric fields and reject `integer`

### Answer

C

### Why

Strict tool use and JSON outputs share one JSON Schema subset. Numerical
constraints such as `minimum`, `maximum` and `multipleOf` are listed as not
supported, and using an unsupported feature returns a 400 error. Enforce the
bound in your own code, or let an SDK move it into the description and
validate the response.

### Why not

- A) Simple patterns with character classes and `{n,m}` quantifiers are
  supported; lookarounds and backreferences are not.
- B) The subset requires `additionalProperties` to be `false` on objects.
- D) `integer` is one of the supported basic types.

## agentic-engineering-L3-01-structured-outputs-q04

```yaml
id: agentic-engineering-L3-01-structured-outputs-q04
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: what-breaks
difficulty: 3
tags: [stop-reason, truncation, structured-outputs]
source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

The team trusts schema-constrained output and parses it without checks. What
goes wrong on large invoices?

### Scenario

A JSON-outputs request extracts every line item of an invoice with
`max_tokens: 1024`. The handler does `json.loads(block.text)` whenever the
HTTP status is 200 and never reads `stop_reason`.

### Options

- A) Nothing, because constrained decoding closes every open array and brace before the token limit is reached
- B) The API rejects the request up front, because it estimates the output size and compares it to `max_tokens`
- C) The model silently drops line items to fit the budget, so the JSON parses but the totals are incomplete
- D) Long invoices stop with `stop_reason: "max_tokens"`, so the JSON is cut off and `json.loads` raises

### Answer

D

### Why

The docs list the token limit as one of the cases where output may not match
the schema: the response stops with `stop_reason: "max_tokens"` and may be
incomplete. Constrained decoding shapes each token, but it cannot finish a
document it ran out of room for. Check `stop_reason` before parsing and retry
with a higher `max_tokens`.

### Why not

- A) Constraints restrict which tokens are allowed; they do not reserve room
  to close the document.
- B) The API does not pre-reject requests based on predicted output size.
- C) The model is not told to drop items to fit; the output is simply cut
  off at the limit.

## agentic-engineering-L3-01-structured-outputs-q05

```yaml
id: agentic-engineering-L3-01-structured-outputs-q05
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: predict-output
difficulty: 3
tags: [validation, non-strict-tools, type-coercion]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use
last-verified: 2026-09-26
status: verified
```

### Stem

A non-strict booking tool received the input below from the model. What does
the validator print?

### Code

```python
from jsonschema import Draft202012Validator

schema = {
    "type": "object",
    "properties": {"passengers": {"type": "integer"}},
    "required": ["passengers"],
    "additionalProperties": False,
}
tool_input = {"passengers": "2"}   # non-strict tool call from the model
for err in Draft202012Validator(schema).iter_errors(tool_input):
    print(err.message)
```

### Answer

`'2' is not of type 'integer'`

### Why

Without strict mode the model may send `"2"` where the function needs `2`,
the exact example the strict-tool-use page gives. JSON Schema does not coerce
types, so a validator rejects it, and without one your function receives a
string. `strict: true` removes this class of error by constraining sampling
to the schema.

### Verified-output

```text
'2' is not of type 'integer'
```

docker python:3.12 (Python 3.12.14, jsonschema 4.26.0)

## agentic-engineering-L3-01-structured-outputs-q06

```yaml
id: agentic-engineering-L3-01-structured-outputs-q06
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: what-breaks
difficulty: 4
tags: [property-ordering, reasoning-field, structured-outputs]
source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

A grader schema lists `reasoning` before `verdict` so the model thinks before
it judges. Why did grading quality not improve on Claude?

### Scenario

```json
{
  "type": "object",
  "properties": {
    "reasoning": {"type": "string"},
    "verdict": {"type": "string", "enum": ["pass", "fail"]}
  },
  "required": ["verdict"],
  "additionalProperties": false
}
```

### Options

- A) Required properties are emitted first, so `verdict` comes out before the optional `reasoning`
- B) Enum fields are always generated last, so `verdict` is produced after all free-text properties
- C) Properties are emitted in alphabetical order, so `reasoning` still precedes `verdict` in the output
- D) Optional string properties are dropped from constrained output, so `reasoning` never gets written

### Answer

A

### Why

Claude's structured outputs keep schema order with one caveat: required
properties appear first, then optional ones. Here `verdict` is required and
`reasoning` is optional, so the model commits to the verdict before writing
any reasoning. Mark both required to keep the intended order.

### Why not

- B) Ordering depends on required versus optional, not on the field type.
- C) The output follows schema order within each group, not the alphabet.
- D) Optional properties can still appear; they are placed after the
  required ones.

## agentic-engineering-L3-01-structured-outputs-q07

```yaml
id: agentic-engineering-L3-01-structured-outputs-q07
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: mcq
difficulty: 4
tags: [enum, casing, structured-outputs]
source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

A router's strict schema has the enum `["Billing issue", "Tech issue"]`. A
response contains `"Billing Issue"` with no error. How should the consumer
handle routing?

### Options

- A) Reject the response as a schema violation and retry, since a strict enum means the value must match it exactly
- B) Remove the enum from the schema and parse free text, since constrained sampling cannot enforce enums at all
- C) Add every casing variant to the enum list, since the grammar then accepts whichever casing the model picks
- D) Compare enum values case-insensitively, since structured outputs do not guarantee the casing of enum strings

### Answer

D

### Why

The docs warn that structured outputs do not guarantee the capitalization of
string `enum` and `const` values, typically the first letter after a space,
and that the response completes normally. They advise comparing
case-insensitively and avoiding enum values that differ only in case.

### Why not

- A) Retrying treats a documented, expected variation as an error and wastes
  calls.
- B) The enum still constrains which label is chosen; only casing can drift.
- C) Values that differ only in capitalization are exactly what the docs
  say to avoid.

## agentic-engineering-L3-01-structured-outputs-q08

```yaml
id: agentic-engineering-L3-01-structured-outputs-q08
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: cloze-config
difficulty: 3
tags: [output-config, json-outputs, claude-api]
source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the Claude Messages API request so the final text answer is
constrained to the schema.

### Config

```json
{
  "max_tokens": 1024,
  "messages": [{"role": "user", "content": "Extract the contact from this email: ..."}],
  "output_config": {
    "format": {
      "type": "____",
      "schema": {
        "type": "object",
        "properties": {"name": {"type": "string"}, "email": {"type": "string"}},
        "required": ["name", "email"],
        "additionalProperties": false
      }
    }
  }
}
```

### Answer

`json_schema`

### Why

JSON outputs are enabled with `output_config.format` of type `json_schema`;
the older top-level `output_format` parameter is deprecated. The schema
constrains Claude's text response, while `strict: true` on a tool constrains
tool inputs; the two can be combined in one request.

## agentic-engineering-L3-01-structured-outputs-q09

```yaml
id: agentic-engineering-L3-01-structured-outputs-q09
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: mcq
difficulty: 4
tags: [sdk-transformation, validation, pydantic]
source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

A Pydantic model declares `seats: int = Field(ge=100)` and is passed to the
Python SDK's parse helper. Where is the `ge=100` bound actually enforced?

### Options

- A) In the SDK: it strips the bound from the sent schema, notes it in the description, and validates the reply
- B) In the grammar: the SDK converts the bound into a regular expression that constrains the digits it samples
- C) Nowhere: the SDK drops unsupported constraints silently, so replies below 100 pass through unchecked
- D) On the server: the API reads Pydantic metadata and rejects any sampled value below the declared bound

### Answer

A

### Why

The SDKs remove unsupported constraints such as `minimum`, add them to the
field description ("Must be at least 100"), and validate the response against
the original schema. The model gets a hint, but only your client-side
validation guarantees the bound.

### Why not

- B) The SDK does not synthesize patterns from numeric bounds.
- C) The bound survives in the description and in response validation.
- D) The API never sees Pydantic metadata, only the transformed schema.

## agentic-engineering-L3-01-structured-outputs-q10

```yaml
id: agentic-engineering-L3-01-structured-outputs-q10
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: mcq
difficulty: 4
tags: [grammar-complexity, optional-parameters, strict-tool-use]
source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

An agent with many strict tools now gets "Schema is too complex for
compilation." Every tool must stay strict, and most parameters are optional
with sensible defaults. Which change does the doc suggest next?

### Options

- A) Split every tool into its own request, so each grammar compiles separately in parallel
- B) Convert optional fields into `anyOf` unions with `null`, so the grammar stays flat
- C) Make those parameters required and have the model send the default value explicitly
- D) Raise the compilation timeout in the request, so the large grammar has time to finish

### Answer

C

### Why

Each optional parameter roughly doubles part of the grammar's state space,
and the limits apply to the combined total across all strict schemas. The
doc's ordered tips start with marking only critical tools strict and
reducing optional parameters, for example by making a parameter required
and having Claude supply the default. Splitting requests comes last.

### Why not

- A) Splitting across requests is the last tip, not the first, and it costs
  extra round trips.
- B) Union types are even more expensive and have their own lower limit.
- D) The compilation timeout is fixed by the API, not a request setting.

## agentic-engineering-L3-01-structured-outputs-q11

```yaml
id: agentic-engineering-L3-01-structured-outputs-q11
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: debug-snippet
difficulty: 4
tags: [discriminated-union, root-schema, structured-outputs]
source: https://developers.openai.com/api/docs/guides/structured-outputs
last-verified: 2026-09-26
status: verified
```

### Stem

This OpenAI Structured Outputs schema is rejected before any tokens are
generated. What is wrong?

### Code

```javascript
const Success = z.object({ status: z.literal("ok"), total: z.number() });
const Failure = z.object({ status: z.literal("error"), reason: z.string() });

const Result = z.discriminatedUnion("status", [Success, Failure]);
const format = zodResponseFormat(Result, "result");
```

### Options

- A) `z.literal` values are unsupported, so both of the `status` fields must be changed to plain strings
- B) The union compiles to a root-level `anyOf`, but the root must be an object and not use `anyOf`
- C) `z.number()` needs an explicit minimum and maximum before strict mode will accept the schema
- D) Two object shapes cannot share one property name, so `status` must be renamed in one of them

### Answer

B

### Why

OpenAI's supported-schema rules say the root must be an object and must not
be `anyOf`, and they use exactly this Zod discriminated union as the
failing example. Wrap the union in an object property, where nested `anyOf`
is allowed.

### Why not

- A) Constant-valued fields are expressible; the root shape is the problem.
- C) Numeric bounds are optional, and some are unsupported for fine-tuned
  models.
- D) Branches of a nested `anyOf` may share property names.

## agentic-engineering-L3-01-structured-outputs-q12

```yaml
id: agentic-engineering-L3-01-structured-outputs-q12
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-01-structured-outputs
format: predict-output
difficulty: 3
tags: [additional-properties, validation, json-schema]
source: https://json-schema.org/understanding-json-schema/reference/object
last-verified: 2026-09-26
status: verified
```

### Stem

A hand-written validator guards a non-strict extraction. The model added a
field nobody asked for. What does this print?

### Code

```python
from jsonschema import Draft202012Validator

schema = {
    "type": "object",
    "properties": {"name": {"type": "string"}, "email": {"type": "string"}},
    "required": ["name", "email"],
}
output = {"name": "Ada", "email": "ada@example.com", "is_admin": True}
print(Draft202012Validator(schema).is_valid(output))
```

### Answer

`True`

### Why

In JSON Schema, `additionalProperties` defaults to allowing extra keys, so an
unexpected `is_admin` passes validation. That is why both vendors' strict
modes require `additionalProperties: false` on every object: without it,
"valid" output can smuggle fields into code that spreads the dict into a
record.

### Verified-output

```text
True
```

docker python:3.12 (Python 3.12.14, jsonschema 4.26.0)
