---
lesson: agentic-engineering-L2-02-tool-results-errors
title: Tool results, errors & parallel calls
skill: agentic-engineering
track: tools-mcp
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-02-tool-results-errors-q01

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: predict-output
difficulty: 2
tags: [parallel-tool-use, is-error, tool-result]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
last-verified: 2026-09-26
status: verified
```

### Stem

The model asked for the weather in two cities in one turn; the Lima call
times out. What does the handler print?

### Code

```python
assistant_content = [
    {"type": "text", "text": "Checking both cities."},
    {"type": "tool_use", "id": "toolu_A", "name": "get_weather", "input": {"location": "Oslo"}},
    {"type": "tool_use", "id": "toolu_B", "name": "get_weather", "input": {"location": "Lima"}},
]
results = []
for block in assistant_content:
    if block["type"] != "tool_use":
        continue
    try:
        if block["input"]["location"] == "Lima":
            raise TimeoutError("weather API timed out after 10s")
        results.append({"type": "tool_result", "tool_use_id": block["id"], "content": "4 C"})
    except Exception as e:
        results.append({"type": "tool_result", "tool_use_id": block["id"],
                        "content": str(e), "is_error": True})
user_msg = {"role": "user", "content": results}
print(len(user_msg["content"]), [r.get("is_error", False) for r in results])
```

### Answer

`2 [False, True]`

### Why

The handler returns one `tool_result` per `tool_use`, both in a single user
message, and turns the timeout into an `is_error: true` result instead of
crashing. That is the shape the docs require for parallel calls: every call
answered, matched by `tool_use_id`, together in the next user message.

### Verified-output

```text
2 [False, True]
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-02-tool-results-errors-q02

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: debug-snippet
difficulty: 3
tags: [parallel-tool-use, message-history]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
last-verified: 2026-09-26
status: verified
```

### Stem

After a refactor of the history builder, the agent gradually stops making
parallel tool calls and latency climbs. What did the refactor break?

### Code

```python
for block in resp.content:
    if block.type == "tool_use":
        messages.append({"role": "user", "content": [
            {"type": "tool_result", "tool_use_id": block.id, "content": run(block)}
        ]})
```

### Options

- A) The results are missing `is_error: false`, which the model reads as a hint that parallel calls failed
- B) The results are appended in execution order, while the API expects them in reverse order of the calls
- C) Each result goes in its own user message; the docs say this teaches the model to avoid parallel calls
- D) `run()` is called synchronously, and the model can detect from timing that the calls were serialized

### Answer

C

### Why

The parallel-tool-use page names this as the most common issue: a separate
user message for each tool result "teaches" the model to avoid parallel
calls. All results for one assistant turn belong together in the next user
message.

### Why not

- A) `is_error` is optional and defaults to a successful result.
- B) Results are matched by `tool_use_id`; there is no reverse-order rule.
- D) The model sees only the message history, not your execution timing.

## agentic-engineering-L2-02-tool-results-errors-q03

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: cloze-config
difficulty: 2
tags: [is-error, tool-result]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
last-verified: 2026-09-26
status: verified
```

### Stem

The weather service returned HTTP 500. Complete the result so the model
knows the tool failed.

### Config

```json
{
  "type": "tool_result",
  "tool_use_id": "toolu_01A09q90qw90lq917835lq9",
  "content": "ConnectionError: the weather service API is not available (HTTP 500)",
  "is_error": ____
}
```

### Answer

`true`

### Why

`is_error: true` marks the result as a failed execution, so the model can
tell the user, retry differently, or pick another route instead of treating
the error text as data. The error message itself goes in `content`.

## agentic-engineering-L2-02-tool-results-errors-q04

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: what-breaks
difficulty: 3
tags: [parallel-tool-use, missing-results, api-errors]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
last-verified: 2026-09-26
status: verified
```

### Stem

What happens on the next request?

### Scenario

The model issued `write_file` and then `run_tests` in one turn. Your
harness runs them in order; `write_file` fails, so it skips `run_tests` and
sends back only the `write_file` result with `is_error: true`.

### Options

- A) The model infers that `run_tests` was skipped and simply issues it again in its next response turn
- B) The request is rejected: every `tool_use` needs a `tool_result`, so the skipped one needs an error result
- C) The API runs `run_tests` itself on the server, since your harness did not return a result for it
- D) Nothing visible, because a missing tool result is treated as an empty success by the Messages API

### Answer

B

### Why

The docs require one `tool_result` for each `tool_use` block; a missing
one yields errors like "tool_use ids were found without tool_result blocks
immediately after". For a call you chose not to run, return a result with
`is_error: true` and a short reason, e.g. "Not executed: the preceding
write_file call failed."

### Why not

- A) The request never reaches the model; validation fails first.
- C) The API never executes client tools.
- D) The docs show an empty result as a `tool_result` block with no
  `content`; omitting the block entirely is an error.

## agentic-engineering-L2-02-tool-results-errors-q05

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: mcq
difficulty: 2
tags: [error-messages, recovery]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
last-verified: 2026-09-26
status: verified
```

### Stem

A tool that hits a rate limit returns `"failed"` with `is_error: true`, and
the agent keeps hammering it. What do the docs recommend for the error
content?

### Options

- A) Return an empty string, so the model is not distracted by error details it cannot use anyway
- B) Return the full stack trace, so the model can debug the tool's code and patch the failure itself
- C) Return HTTP status 429 as the only content, since the model knows all standard status codes
- D) Say what went wrong and what to try next, e.g. "Rate limit exceeded. Retry after 60 seconds."

### Answer

D

### Why

The docs say to write instructive error messages: instead of generic
errors like "failed", include what went wrong and what the model should try
next. That gives it enough to recover or adapt without guessing, which is
what the tool-writing post means by actionable errors.

### Why not

- A) An empty error removes the only signal the model has.
- B) Stack traces cost context and describe your code, not the next action.
- C) A bare code says what failed but not how long to wait or what to do.

## agentic-engineering-L2-02-tool-results-errors-q06

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: mcq
difficulty: 2
tags: [invalid-tool-calls, retries]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
last-verified: 2026-09-26
status: verified
```

### Stem

A call arrives without the required `location`. You reply with
`"Error: Missing required 'location' parameter"` and `is_error: true`. What
behavior do the docs describe next?

### Options

- A) The model retries with corrections, typically 2–3 times, before apologizing to the user
- B) The model ends the conversation, since any error result is treated as a terminal failure
- C) The model retries forever until the call succeeds, so your harness must cut it off at once
- D) The model ignores the error text and repeats the identical call, since results are opaque

### Answer

A

### Why

The handle-tool-calls page says that if a tool request is invalid or
missing parameters, Claude will retry 2–3 times with corrections before
apologizing to the user. For development, the better fix is a more detailed
`description`; to eliminate invalid calls, use strict tool use.

### Why not

- B) Error results are information, not a stop signal.
- C) The documented behavior is bounded, though your loop should still
  have its own cap.
- D) The error content is exactly what the correction is based on.

## agentic-engineering-L2-02-tool-results-errors-q07

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: debug-snippet
difficulty: 2
tags: [error-handling, agent-loop, is-error]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
last-verified: 2026-09-26
status: verified
```

### Stem

On-call page: the support agent crashes whenever the orders database is
slow. What is the design flaw in the tool runner?

### Code

```python
def run(block):
    if block.name == "lookup_order":
        return db.query(ORDER_SQL, block.input["order_id"], timeout=2)
    raise ValueError(f"unknown tool {block.name}")

results = [{"type": "tool_result", "tool_use_id": b.id, "content": run(b)}
           for b in resp.content if b.type == "tool_use"]
```

### Options

- A) The timeout is too short; with a 30-second timeout the tool would never raise any exceptions
- B) Tool names must be matched case-insensitively, so `lookup_order` can fail to match the call
- C) Exceptions escape the loop; catch them and return the message in a result with `is_error: true`
- D) The list comprehension runs the calls in parallel threads, which the database driver cannot handle

### Answer

C

### Why

A tool failure is an ordinary event the model can handle, but only if it is
reported: the docs' pattern is to return the error message in `content`
with `is_error: true`. Letting the exception propagate kills the whole
agent run over one slow query.

### Why not

- A) A longer timeout makes the failure rarer, not handled.
- B) Names are matched exactly as defined; the model emits the defined
  name.
- D) A list comprehension runs sequentially in one thread.

## agentic-engineering-L2-02-tool-results-errors-q08

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: mcq
difficulty: 3
tags: [parallel-tool-use, execution-order, side-effects]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
last-verified: 2026-09-26
status: verified
```

### Stem

One assistant turn contains three `tool_use` blocks: `read_file(a)`,
`read_file(b)` and `delete_branch(x)`. How do the docs say you must execute
them?

### Options

- A) Strictly in the listed order, because the API requires results to reflect sequential execution
- B) However suits your tools: parallel for independent reads, sequential where side effects matter
- C) All concurrently, because the model only emits parallel calls that are proven to be independent
- D) Only the first one, because the model expects you to run one call and then re-plan with the result

### Answer

B

### Why

The API does not prescribe an execution order: you may run calls
concurrently, sequentially, or mixed. The docs advise running independent
read-only operations in parallel and running tools with side effects,
shared state or ordering needs sequentially; either way, all results go
back together.

### Why not

- A) There is no ordering requirement on execution; results are matched
  by id.
- C) The model does not prove independence; your harness decides what is
  safe to overlap.
- D) Every call must get a result; running only one leaves the others
  unanswered.

## agentic-engineering-L2-02-tool-results-errors-q09

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: cloze-config
difficulty: 2
tags: [tool-choice, parallel-tool-use]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
last-verified: 2026-09-26
status: verified
```

### Stem

A payments tool must never run twice in one turn. Complete the field that
turns parallel tool use off.

### Config

```json
{
  "model": "MODEL_ID",
  "max_tokens": 1024,
  "tools": [{"name": "charge_card", "description": "...", "input_schema": {"type": "object"}}],
  "tool_choice": {"type": "auto", "____": true},
  "messages": [{"role": "user", "content": "Charge order 1042."}]
}
```

### Answer

`disable_parallel_tool_use`

### Why

Parallel tool use is on by default; setting `disable_parallel_tool_use:
true` inside the `tool_choice` object turns it off (it is not a top-level
parameter). With `type: auto` the model then calls at most one tool per
response and can still answer in plain text.

## agentic-engineering-L2-02-tool-results-errors-q10

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: mcq
difficulty: 3
tags: [tool-choice, parallel-tool-use]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use
last-verified: 2026-09-26
status: verified
```

### Stem

With `tool_choice: {"type": "auto", "disable_parallel_tool_use": true}`,
what may a single response contain?

### Options

- A) Exactly one tool call, every time, because disabling parallelism also forces a tool to be used
- B) Any number of calls to one tool, as long as the calls all share the same tool name and schema
- C) Any number of calls, but the API executes them one at a time on the server in the listed order
- D) At most one tool call, or none at all if the model answers directly in plain text instead

### Answer

D

### Why

With `auto`, disabling parallel use means at most one tool per response,
and the model may still answer without tools. "Exactly one" is the
semantics when `tool_choice` is `any` or `tool`, where a call is forced.

### Why not

- A) That is the `any`/`tool` behavior; `auto` never forces a call.
- B) The limit is on calls, not distinct tool names.
- C) The API does not execute client tools at all.

## agentic-engineering-L2-02-tool-results-errors-q11

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: mcq
difficulty: 2
tags: [openai, function-call-output, cross-vendor]
source: https://developers.openai.com/api/docs/guides/function-calling
last-verified: 2026-09-26
status: verified
```

### Stem

You port the handler to OpenAI's function calling. How must a function's
result be tied back to the call the model made?

### Options

- A) As a `function_call_output` item that references the model's call by `call_id`
- B) As a `tool_result` block inside a user message, matched by the call's `tool_use_id`
- C) As a new user message quoting the function name, matched by position in the turn
- D) As a system message holding the output, matched by the order the calls were made

### Answer

A

### Why

OpenAI's guide returns results as `function_call_output` referencing the
specific tool call by `call_id`. The concept is the same as Anthropic's
`tool_use_id` pairing, but the field and item names differ, which is where
ported code breaks.

### Why not

- B) That is the Anthropic Messages API shape, the common carry-over.
- C) Position-based matching is not how either API pairs results.
- D) Results are not delivered as system messages in either API.

## agentic-engineering-L2-02-tool-results-errors-q12

```yaml
id: agentic-engineering-L2-02-tool-results-errors-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-02-tool-results-errors
format: what-breaks
difficulty: 3
tags: [strict-tool-use, validation, semantics]
source: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A teammate enables `strict: true` on `transfer_funds` and deletes the
server-side checks. What can still go wrong?

### Scenario

The schema requires `from_account` (string), `to_account` (string) and
`amount_cents` (integer). The handler now executes whatever arrives.

### Options

- A) Nothing: strict mode guarantees that every call carries correct values for the user's intent
- B) Calls can omit `amount_cents`, because strict mode only validates the types of present fields
- C) Schema-valid but wrong values, such as swapped accounts or an amount far larger than intended
- D) The tool name can be misspelled, because strict mode validates only inputs and never names

### Answer

C

### Why

Strict tool use guarantees schema conformance: required fields present and
types correct. It says nothing about whether the values are right for the
user. Business rules (limits, ownership, confirmation for large transfers)
still need server-side enforcement.

### Why not

- A) Shape is guaranteed; intent is not.
- B) Required fields are exactly what strict mode guarantees are present.
- D) The structured-outputs docs say strict mode validates tool names and
  inputs.
