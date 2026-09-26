---
lesson: agentic-engineering-L1-03-tool-calling-basics
title: Tool calling basics
skill: agentic-engineering
track: tools-mcp
level: L1
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L1-03-tool-calling-basics-q01

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q01
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: mcq
difficulty: 1
tags: [tool-use-contract, client-tools]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works
last-verified: 2026-09-26
status: verified
```

### Stem

You define a `refund_order` tool in your application and the model decides
to call it. Who actually executes the refund?

### Options

- A) The model runs the refund itself inside the API, using the schema to build and send the HTTP call
- B) Your application: the model only emits a structured request, and your code runs it and returns a result
- C) The API provider runs it by calling the HTTPS endpoint URL that you registered inside the tool description
- D) Nobody runs anything until a human approves it, because the API pauses every tool call for consent

### Answer

B

### Why

Tool use is a contract: you declare operations and their input shape, the
model decides when to call them, and your code (or the provider, for
server tools) executes. For a user-defined tool the model never runs
anything; it emits a `tool_use` block and waits for your `tool_result`.

### Why not

- A) The model generates text and structured calls; it has no execution
  environment for your code.
- C) Only provider-hosted server tools (web search, code execution) run on
  the provider side; a user-defined tool has no registered endpoint.
- D) Human approval is something your application may add; the API does
  not impose it.

## agentic-engineering-L1-03-tool-calling-basics-q02

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q02
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: cloze-config
difficulty: 1
tags: [tool-definition, json-schema]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the field of this Claude tool definition that holds the JSON
Schema for the tool's parameters.

### Config

```json
{
  "name": "get_weather",
  "description": "Get the current weather in a given location",
  "____": {
    "type": "object",
    "properties": {
      "location": {"type": "string", "description": "The city and state, e.g. San Francisco, CA"}
    },
    "required": ["location"]
  }
}
```

### Answer

`input_schema`

### Why

A user-defined tool is `name`, `description`, and `input_schema` (a JSON
Schema object). The model's `tool_use.input` is generated to conform to
that schema, so the schema is both documentation and contract. OpenAI's
equivalent field is `parameters`, a common source of copy-paste bugs.

## agentic-engineering-L1-03-tool-calling-basics-q03

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q03
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: fill-blank
difficulty: 1
tags: [stop-reason, tool-loop]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the `stop_reason` value that means "the model wants you
to run one or more client tools".

### Code

```python
if response.stop_reason == "____":
    results = [run_tool(b) for b in response.content if b.type == "tool_use"]
```

### Answer

`tool_use`

### Why

When the model calls client tools, the response has `stop_reason:
"tool_use"` and one or more `tool_use` content blocks. Other values
(`end_turn`, `max_tokens`, `stop_sequence`, `refusal`, …) mean there is
nothing for your code to execute this turn.

## agentic-engineering-L1-03-tool-calling-basics-q04

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q04
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: cloze-config
difficulty: 1
tags: [tool-result, content-blocks]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the field that ties this result back to the model's call
`toolu_01A09q90qw90lq917835lq9`.

### Config

```json
{
  "role": "user",
  "content": [
    {
      "type": "tool_result",
      "____": "toolu_01A09q90qw90lq917835lq9",
      "content": "15 degrees"
    }
  ]
}
```

### Answer

`tool_use_id`

### Why

Each `tool_use` block carries an `id`; the matching `tool_result` echoes it
as `tool_use_id`. That pairing is how the model knows which result answers
which call, which matters as soon as it makes several calls in one turn.

## agentic-engineering-L1-03-tool-calling-basics-q05

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q05
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: predict-output
difficulty: 2
tags: [json-schema, required, validation]
source: https://json-schema.org/understanding-json-schema/reference/object
last-verified: 2026-09-26
status: verified
```

### Stem

Your handler validates tool inputs before executing them. What does this
print? (`jsonschema` 4.26, Python 3.12)

### Code

```python
from jsonschema import Draft202012Validator
schema = {
    "type": "object",
    "properties": {"location": {"type": "string"}},
    "required": ["location"],
}
tool_input = {"city": "Paris"}
for err in Draft202012Validator(schema).iter_errors(tool_input):
    print(err.message)
```

### Answer

`'location' is a required property`

### Why

`required` demands that `location` be present; `city` is simply an extra
property, which JSON Schema allows by default because `additionalProperties`
was not set to `false`. So there is exactly one error. Validating inputs
server-side catches malformed calls you can return as an `is_error` result.

### Verified-output

```text
'location' is a required property
```

docker python:3.12 (Python 3.12.14), jsonschema 4.26.0

## agentic-engineering-L1-03-tool-calling-basics-q06

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q06
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: mcq
difficulty: 2
tags: [tool-description, tool-design]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
last-verified: 2026-09-26
status: verified
```

### Stem

Your `get_stock_price` tool is described as "Gets the stock price for a
ticker." and the model misuses it. What does the tool-definition guide call
by far the most important factor to fix?

### Options

- A) A shorter tool name, since the model matches on the name first and reads the description only as a fallback
- B) Adding more tools that overlap with it, so that the model always has a close alternative to choose from
- C) Moving the whole description into the system prompt, where the model gives instructions more weight
- D) A detailed description: what it does, when to use it and not, what each parameter means, its limits

### Answer

D

### Why

The docs call extremely detailed descriptions "by far the most important
factor in tool performance" and suggest at least 3–4 sentences covering
what the tool does, when to use it, parameter meaning, and caveats such as
what it does not return. The description is the only documentation the
model has.

### Why not

- A) Names help disambiguate, but the description carries the usage
  contract; shortening the name removes information.
- B) Overlapping tools increase selection ambiguity; the guide recommends
  consolidating related operations instead.
- C) The tool description is where the model looks when deciding on that
  tool; splitting the contract across places makes it harder to find.

## agentic-engineering-L1-03-tool-calling-basics-q07

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q07
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: debug-snippet
difficulty: 2
tags: [tool-result, message-format, api-errors]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
last-verified: 2026-09-26
status: verified
```

### Stem

This follow-up request returns a 400 error. Why?

### Code

```json
{
  "role": "user",
  "content": [
    {"type": "text", "text": "Here are the results:"},
    {"type": "tool_result", "tool_use_id": "toolu_01", "content": "15 degrees"}
  ]
}
```

### Options

- A) In a message carrying tool results, `tool_result` blocks must come first; text may only follow them
- B) Tool results must be sent with the `assistant` role, because the assistant is the side that made the call
- C) The `content` of a `tool_result` must be a list of blocks; a bare string such as "15 degrees" is invalid
- D) Mixing text and tool results in one message is never allowed, so the text needs a separate user message

### Answer

A

### Why

The docs' formatting rule: in the user message containing tool results,
`tool_result` blocks must come first in the content array and any text must
come after all of them. The docs use this exact text-before-result shape as
their 400-error example.

### Why not

- B) Results go back in a `user` message; `assistant` messages carry the
  model's `tool_use` blocks.
- C) `content` may be a plain string, a list of content blocks, or
  documents.
- D) Text after the results is allowed when the turn called only client
  tools; the problem is the order.

## agentic-engineering-L1-03-tool-calling-basics-q08

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q08
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: mcq
difficulty: 2
tags: [structured-intent, when-to-use-tools]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works
last-verified: 2026-09-26
status: verified
```

### Stem

A loan-triage service asks the model to end its reply with `DECISION:
APPROVE` or `DECISION: REJECT`, then extracts it with a regex. What does
the tool-use guide say about this design?

### Options

- A) It is the recommended pattern, because free text keeps the model's reasoning visible next to the result
- B) It is fine as long as the regex is case-insensitive and tolerates extra whitespace near the colon
- C) The decision belongs in a tool schema; regexing a decision out of free text is the sign to use a tool
- D) It should be replaced by asking the model to answer in all caps so that the regex never has to guess

### Answer

C

### Why

The guide gives this as its clear signal: "if you're writing a regex to
extract a decision from model output, that decision should have been a tool
call." A schema with an `enum` makes the shape guaranteed instead of
parsed, and removes the class of bugs where the model phrases it slightly
differently.

### Why not

- A) Reasoning can still appear as text beside a tool call; free-text
  parsing is not required for visibility.
- B) A more forgiving regex still depends on the model's phrasing.
- D) Formatting requests reduce variance but guarantee nothing.

## agentic-engineering-L1-03-tool-calling-basics-q09

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q09
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: mcq
difficulty: 2
tags: [server-tools, client-tools]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
last-verified: 2026-09-26
status: verified
```

### Stem

You enable the provider's server-side web search tool and no other tools.
What does your application have to do when the model searches?

### Options

- A) Nothing special: the search runs on the provider's side and the results come back in the same response
- B) Run the search query yourself against a search engine and return the hits in a `tool_result` block
- C) Poll a separate job endpoint until the search completes, then attach the results to a new request
- D) Pass the search results back to the model inside a system prompt, since server tools cannot use messages

### Answer

A

### Why

Server tools such as `web_search` run on the provider's infrastructure: you
enable them and read the results, and you never construct a `tool_result`
for them. Client tools are the opposite: you execute and reply. (A turn
that mixes a server tool with a client tool is the documented exception.)

### Why not

- B) That is the client-tool flow, a common confusion between the two
  kinds.
- C) There is no polling endpoint; a long server-side loop can return
  `pause_turn`, which you continue by resending.
- D) Nothing is routed through the system prompt.

## agentic-engineering-L1-03-tool-calling-basics-q10

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q10
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: mcq
difficulty: 1
tags: [tool-choice]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools
last-verified: 2026-09-26
status: verified
```

### Stem

You pass five tools and set no `tool_choice`. What behavior do you get?

### Options

- A) The model must call at least one of the five tools before it is allowed to write any text reply
- B) The model calls tools only if the user's message explicitly names one of the five tools
- C) The model decides each turn whether to call a tool or answer directly, the `auto` default
- D) The model is prevented from using tools until you set `tool_choice` explicitly, the `none` default

### Answer

C

### Why

`auto` is the default when tools are provided: the model decides whether
to call any of them. `any` forces some tool, `tool` forces a named one, and
`none` forbids tools; `none` is the default only when no tools are
provided.

### Why not

- A) That is `any`, which you must request explicitly.
- B) Selection is driven by the request and the tool descriptions, not by
  the user naming the tool.
- D) `none` is the default only when the request has no tools.

## agentic-engineering-L1-03-tool-calling-basics-q11

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q11
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: what-breaks
difficulty: 2
tags: [required-parameters, guessed-arguments]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What is the realistic risk in this exchange?

### Scenario

`get_weather` requires a `location` string. A user types only "What's the
weather?" with no location anywhere in the conversation.

### Options

- A) The API rejects the model's call with a schema error, so the user sees a raw error message
- B) The model always asks the user for the location, so the only cost is one extra round trip
- C) The tool is skipped entirely, because calls with a missing required field are never generated
- D) The model may fill `location` with a plausible guess, such as a large city, and answer for it

### Answer

D

### Why

The docs show exactly this: asked "What's the weather?", a model may infer a
value you never supplied (their example fills in "New York, NY"). More
capable models are more likely to ask, but it is not guaranteed. Hence the
advice to describe parameters precisely and, where a guess would be
harmful, say in the description when to ask instead.

### Why not

- A) A guessed string satisfies the schema; nothing is rejected.
- B) Asking is likely for some models but explicitly not guaranteed.
- C) Missing information does not stop the model from producing a call.

## agentic-engineering-L1-03-tool-calling-basics-q12

```yaml
id: agentic-engineering-L1-03-tool-calling-basics-q12
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-03-tool-calling-basics
format: order-steps
difficulty: 1
tags: [tool-round-trip, client-tools]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
last-verified: 2026-09-26
status: verified
```

### Stem

Order one client-tool round trip for "What's the weather in San Francisco?".

### Steps

- A) Your code runs the weather lookup with the `input` from the `tool_use` block
- B) You send the request with the user question and the `tools` array
- C) The model replies using the result: "It's 15 degrees and partly cloudy."
- D) The response arrives with `stop_reason: "tool_use"` and a `tool_use` block
- E) You send a second request that appends the assistant turn and a `tool_result`

### Answer

B, D, A, E, C

### Why

Client tools are a round trip: request with tools, model emits a call, your
code executes, you send the result back (with the assistant's turn appended
so the history stays intact), and only then does the model answer. Skipping
the append of the assistant turn breaks the `tool_use`/`tool_result`
pairing.
