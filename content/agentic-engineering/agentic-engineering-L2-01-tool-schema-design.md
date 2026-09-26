---
lesson: agentic-engineering-L2-01-tool-schema-design
title: Designing tool schemas
skill: agentic-engineering
track: tools-mcp
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-01-tool-schema-design-q01

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: predict-output
difficulty: 2
tags: [json-schema, enum, validation]
source: https://json-schema.org/understanding-json-schema/reference/object
last-verified: 2026-09-26
status: verified
```

### Stem

Your tool handler validates each call before executing it. What does this
print? (`jsonschema` 4.26, Python 3.12)

### Code

```python
from jsonschema import Draft202012Validator
schema = {
    "type": "object",
    "properties": {
        "location": {"type": "string"},
        "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
    },
    "required": ["location"],
    "additionalProperties": False,
}
for err in Draft202012Validator(schema).iter_errors({"location": "Oslo", "unit": "kelvin"}):
    print(err.message)
```

### Answer

`'kelvin' is not one of ['celsius', 'fahrenheit']`

### Why

`enum` restricts `unit` to the listed values, so the only error is the enum
violation. Putting allowed values in an `enum` instead of prose in the
description makes invalid states unrepresentable, and the validator's
message is specific enough to return as an `is_error` result the model can
correct from.

### Verified-output

```text
'kelvin' is not one of ['celsius', 'fahrenheit']
```

docker python:3.12 (Python 3.12.14), jsonschema 4.26.0

## agentic-engineering-L2-01-tool-schema-design-q02

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: predict-output
difficulty: 3
tags: [json-schema, additional-properties, validation]
source: https://json-schema.org/understanding-json-schema/reference/object
last-verified: 2026-09-26
status: verified
```

### Stem

The model sent `units` instead of `unit`. What does the validator report?
(`jsonschema` 4.26, Python 3.12)

### Code

```python
from jsonschema import Draft202012Validator
schema = {
    "type": "object",
    "properties": {
        "location": {"type": "string"},
        "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
    },
    "required": ["location"],
    "additionalProperties": False,
}
for err in Draft202012Validator(schema).iter_errors({"location": "Oslo", "units": "celsius"}):
    print(err.message)
```

### Options

- A) No output: unknown keys are ignored, so the instance is valid as sent
- B) `Additional properties are not allowed ('units' was unexpected)`
- C) `'unit' is a required property`
- D) `'units' is not one of ['celsius', 'fahrenheit']`

### Answer

B

### Why

`additionalProperties: false` rejects any key not declared in
`properties`, so the typo surfaces as one explicit error. `unit` is not in
`required`, so its absence is not an error. Without `additionalProperties:
false` the call would pass silently and run with the default unit, which is
the bug you actually want to catch.

### Why not

- A) Ignoring unknown keys is JSON Schema's default, which this schema
  turned off.
- C) Only `location` is required; an optional field may be absent.
- D) `enum` applies to the declared `unit` property, not to an undeclared
  key.

### Verified-output

```text
Additional properties are not allowed ('units' was unexpected)
```

docker python:3.12 (Python 3.12.14), jsonschema 4.26.0

## agentic-engineering-L2-01-tool-schema-design-q03

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: predict-output
difficulty: 3
tags: [json-schema, required, null]
source: https://json-schema.org/understanding-json-schema/reference/object
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The model sent `{"location": null}`. What does the validator print?
(`jsonschema` 4.26, Python 3.12)

### Code

```python
from jsonschema import Draft202012Validator
schema = {
    "type": "object",
    "properties": {
        "location": {"type": "string"},
        "unit": {"type": "string", "enum": ["celsius", "fahrenheit"]},
    },
    "required": ["location"],
    "additionalProperties": False,
}
for err in Draft202012Validator(schema).iter_errors({"location": None}):
    print(err.message)
```

### Options

- A) No output: `location` is present, so the instance is valid as sent
- B) `'location' is a required property`
- C) `None is not of type 'string'`
- D) `None is not one of ['celsius', 'fahrenheit']`

### Answer

C

### Why

In JSON Schema a property whose value is `null` is present, so `required`
is satisfied; the `type: string` check is what fails. Knowing which keyword
fires matters because it decides whether your handler reports "missing
argument" or "wrong type" back to the model.

### Why not

- A) Presence satisfies `required`, but `type` still validates the value.
- B) The JSON Schema docs are explicit that null is not equivalent to
  absent, so `required` passes.
- D) The `enum` belongs to `unit`, which was not sent.

### Verified-output

```text
None is not of type 'string'
```

docker python:3.12 (Python 3.12.14), jsonschema 4.26.0

## agentic-engineering-L2-01-tool-schema-design-q04

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: debug-snippet
difficulty: 3
tags: [tool-names, mcp, cross-vendor]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
last-verified: 2026-09-26
status: verified
```

### Stem

A bridge forwards MCP tools to the Claude Messages API unchanged. One tool
makes every request fail validation. Which, and why?

### Code

```python
# tool names as returned by the MCP server's tools/list
mcp_tools = ["getUser", "DATA_EXPORT_v2", "admin.tools.list"]
claude_tools = [{"name": n, "description": d[n], "input_schema": s[n]}
                for n in mcp_tools]
```

### Options

- A) `admin.tools.list`: MCP allows dots in tool names, but the Messages API name regex does not
- B) `getUser`: camelCase names are rejected by the Messages API, which requires snake_case names
- C) `DATA_EXPORT_v2`: mixed case with digits is rejected; names must be all lowercase letters
- D) All three: any name the bridge did not prefix with its server name is rejected by the API

### Answer

A

### Why

MCP's tool-name guidance lists letters, digits, underscore, hyphen and dot
as allowed (its own example is `admin.tools.list`), while the Messages API
requires `^[a-zA-Z0-9_-]{1,128}$`, which has no dot. A bridge must map
names (for example dots to underscores) and keep a reverse map for
dispatch. (Regex check run with `python:3.12` in Docker: only `admin.tools.list` fails.)

### Why not

- B) The regex accepts upper and lower case; casing style is a convention.
- C) Digits and mixed case both match the character class.
- D) Prefixing is recommended for disambiguation, not required for
  validity.

## agentic-engineering-L2-01-tool-schema-design-q05

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: cloze-config
difficulty: 2
tags: [strict-mode, additional-properties, openai]
source: https://developers.openai.com/api/docs/guides/function-calling
last-verified: 2026-09-26
status: verified
```

### Stem

You enable OpenAI strict mode for this function. Complete the value strict
mode requires on every object in `parameters`.

### Config

```json
{
  "type": "function",
  "name": "get_weather",
  "description": "Retrieves current weather for the given location.",
  "strict": true,
  "parameters": {
    "type": "object",
    "properties": {
      "location": {"type": "string", "description": "City and country e.g. Bogotá, Colombia"}
    },
    "required": ["location"],
    "additionalProperties": ____
  }
}
```

### Answer

`false`

### Why

Strict mode constrains generation to the schema, and it requires
`additionalProperties: false` on each object so the set of keys is closed.
Anthropic's structured outputs impose the same requirement for strict tool
use, so a schema written this way is portable between the two.

## agentic-engineering-L2-01-tool-schema-design-q06

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: cloze-config
difficulty: 3
tags: [strict-mode, optional-fields, openai]
source: https://developers.openai.com/api/docs/guides/function-calling
last-verified: 2026-09-26
status: verified
```

### Stem

In OpenAI strict mode every property must be listed in `required`. Complete
the type so `units` can still be effectively optional.

### Config

```json
"properties": {
  "location": {"type": "string"},
  "units": {"type": ["string", "____"], "enum": ["celsius", "fahrenheit", null]}
},
"required": ["location", "units"],
"additionalProperties": false
```

### Answer

`null`

### Why

Because strict mode requires every field in `required`, "optional" is
expressed by allowing `null` as an extra type: the model must send the key
but can send `null` to mean "not provided". Your handler then treats `null`
as absent. Forgetting this is why ported non-strict schemas fail validation
when strict mode is switched on.

## agentic-engineering-L2-01-tool-schema-design-q07

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: mcq
difficulty: 2
tags: [tool-consolidation, tool-selection]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
last-verified: 2026-09-26
status: verified
```

### Stem

A GitHub integration exposes `create_pr`, `review_pr`, `merge_pr`,
`close_pr` and `reopen_pr`, and the agent often picks the wrong one. What
does the tool-definition guide recommend?

### Options

- A) Add a sixth `choose_pr_tool` helper that returns the right tool name for the task at hand
- B) Keep five tools but raise the sampling temperature so the model explores more of the options
- C) Keep five tools and repeat every tool's full description in the system prompt as a reminder
- D) Consolidate them into one tool with an `action` parameter, so selection is less ambiguous

### Answer

D

### Why

The guide says to consolidate related operations into fewer tools, for
example grouping `create_pr`, `review_pr` and `merge_pr` into one tool with
an `action` parameter. Fewer, more capable tools reduce selection
ambiguity; the choice among actions becomes an `enum` the schema can
enforce.

### Why not

- A) A router tool adds a call and a new place to be wrong.
- B) Temperature adds randomness; it does not resolve ambiguity.
- C) Duplicating descriptions adds tokens without removing the overlap.

## agentic-engineering-L2-01-tool-schema-design-q08

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: mcq
difficulty: 2
tags: [parameter-naming, tool-descriptions]
source: https://www.anthropic.com/engineering/writing-tools-for-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A PR review comment on a new tool: "The parameter is called `user`, and the
agent keeps passing display names where we need the numeric ID." What fix
does Anthropic's tool-writing guidance point to?

### Options

- A) Rename it to an unambiguous name like `user_id` and describe its expected format
- B) Accept both names and IDs, and silently look up the ID whenever a name is passed
- C) Add a regex check that rejects names, and return a generic "invalid input" error
- D) Remove the parameter and let the tool infer the user from earlier conversation turns

### Answer

A

### Why

The guidance is to prefer unambiguous parameter names (`user_id` over
`user`) and to write descriptions as if for a new team member, making
implicit context explicit. The name is part of the prompt the model reads
on every call.

### Why not

- B) Silent fuzzy lookup hides the ambiguity and can resolve to the wrong
  user.
- C) Validation helps only with a specific, actionable error; a generic
  one leaves the model guessing.
- D) Tools do not see conversation history; they see only their arguments.

## agentic-engineering-L2-01-tool-schema-design-q09

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: what-breaks
difficulty: 3
tags: [tool-design, token-efficiency, search-vs-list]
source: https://www.anthropic.com/engineering/writing-tools-for-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A CRM with 40,000 contacts wraps its REST API one-to-one as agent tools.
What breaks first when the agent is asked to email "the Acme procurement
lead"?

### Scenario

The only lookup tool is `list_contacts(page)`, which returns 100 full
contact records per page. There is no search tool.

### Options

- A) Nothing breaks: pagination keeps each individual response small, so the context stays healthy
- B) The API rejects the calls, because agents are not permitted to call a paginated endpoint repeatedly
- C) The agent reads page after page into context, burning tokens and degrading before it finds a match
- D) The agent refuses the task, because it infers that listing contacts would violate their privacy

### Answer

C

### Why

This is the tool-writing post's address-book example: a `list_contacts`
tool forces the agent to read through entries token by token, while a
`search_contacts` tool jumps straight to the relevant ones. Wrapping every
endpoint one-to-one produces tools built for programs that loop cheaply,
not for agents that pay for every token read.

### Why not

- A) Each page is small, but the agent keeps all of them in context.
- B) Nothing forbids repeated calls; the cost is the problem.
- D) Nothing in the task implies a refusal; it is a legitimate lookup.

## agentic-engineering-L2-01-tool-schema-design-q10

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: mcq
difficulty: 2
tags: [tool-responses, identifiers, high-signal]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
last-verified: 2026-09-26
status: verified
```

### Stem

A `get_ticket` tool returns 60 fields, including internal row pointers,
cache keys and audit timestamps. What does the guide recommend for tool
responses?

### Options

- A) Return all 60 fields, since the model is better than your code at deciding which ones matter
- B) Return only high-signal fields and semantic, stable identifiers instead of opaque internal refs
- C) Return the fields as a base64 blob, so the response is smaller and harder for injections to use
- D) Return only a success flag and let the model call again for each field that it happens to need

### Answer

B

### Why

The guide asks for tool responses that return only high-signal
information: semantic, stable identifiers (slugs, UUIDs) rather than
opaque internal references, and only the fields the model needs for its
next step. Bloated responses waste context and bury what matters.

### Why not

- A) Every returned field costs context; noise makes extraction harder,
  not easier.
- C) Encoding makes the content unreadable to the model and larger.
- D) One call per field multiplies round trips for no gain.

## agentic-engineering-L2-01-tool-schema-design-q11

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: mcq
difficulty: 2
tags: [namespacing, tool-names]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
last-verified: 2026-09-26
status: verified
```

### Stem

Your agent now has tools from GitHub, Jira and Slack, and two of them are
both called `search`. What naming practice does the guide recommend?

### Options

- A) Number the duplicates as `search_1` and `search_2` in whichever order the services were added
- B) Keep the plain names and explain the differences between the two tools in the system prompt
- C) Merge both into one generic `search` that fans out to all services and concatenates the results
- D) Prefix names with the service, such as `github_list_prs` or `slack_send_message`

### Answer

D

### Why

When tools span multiple services, the guide recommends prefixing names
with the service so selection is unambiguous as the library grows. The
name is the first thing the model matches on; `github_search` and
`jira_search` carry the distinction into every call.

### Why not

- A) Ordinal suffixes carry no meaning the model can use.
- B) Moving the distinction away from the tool itself makes it easy to
  miss.
- C) Fan-out returns mixed, noisy results and hides which system answered.

## agentic-engineering-L2-01-tool-schema-design-q12

```yaml
id: agentic-engineering-L2-01-tool-schema-design-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-01-tool-schema-design
format: mcq
difficulty: 2
tags: [tool-design, intern-test]
source: https://developers.openai.com/api/docs/guides/function-calling
last-verified: 2026-09-26
status: verified
```

### Stem

OpenAI's function-calling guide proposes a quick review test for any
function definition. What is it?

### Options

- A) Could an intern or a human use the function correctly given only what you gave the model?
- B) Does the definition stay under 100 tokens, so that dozens of tools fit in every request?
- C) Does the model call the function on the first try in a single hand-picked demo prompt?
- D) Would the function still work if every parameter were renamed to a single-letter name?

### Answer

A

### Why

"Pass the intern test" asks whether a person could use the function
correctly from the name, description and schema alone. If they would need
to ask questions, the model will guess instead, and the answers belong in
the definition.

### Why not

- B) A short definition is not a clear one; the Anthropic guide asks for
  3–4 sentences per description.
- C) One cherry-picked demo is not evidence; evaluate on realistic tasks.
- D) Names carry meaning the model uses; obfuscating them tests nothing
  useful.
