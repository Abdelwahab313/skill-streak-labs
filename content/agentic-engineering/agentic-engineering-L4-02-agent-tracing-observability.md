---
lesson: agentic-engineering-L4-02-agent-tracing-observability
title: Agent tracing & observability
skill: agentic-engineering
track: evals-observability
level: L4
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L4-02-agent-tracing-observability-q01

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q01
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: cloze-config
difficulty: 4
tags: [otel-genai, span-names, tool-spans]
source: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-spans.md
last-verified: 2026-09-26
status: verified
```

### Stem

Your harness instruments its own tool calls by hand. Complete the span name
the OpenTelemetry GenAI semantic conventions give a call to the
`get_weather` tool.

### Config

```python
with tracer.start_as_current_span(
    "____ get_weather",
    kind=SpanKind.INTERNAL,
    attributes={"gen_ai.operation.name": "execute_tool",
                "gen_ai.tool.name": "get_weather",
                "gen_ai.tool.call.id": call.id},
):
    result = get_weather(**call.input)
```

### Answer

`execute_tool`

### Why

The execute-tool span is named `execute_tool {gen_ai.tool.name}` with kind
`INTERNAL`, and `gen_ai.operation.name` is `execute_tool`. The conventions
ask developers to instrument tools their own code invokes manually, because
automatic instrumentation of the model client cannot see them.

## agentic-engineering-L4-02-agent-tracing-observability-q02

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q02
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: mcq
difficulty: 4
tags: [otel-genai, span-kind, invoke-agent]
source: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
last-verified: 2026-09-26
status: verified
```

### Stem

Your orchestrator calls a hosted agent over a provider's API and also runs a
local planner agent in-process. Which span kinds do the conventions give
their `invoke_agent` spans?

### Options

- A) `CLIENT` for the hosted agent called remotely, `INTERNAL` for the agent that runs in the same process
- B) `SERVER` for the hosted agent, since the provider serves the request, and `CLIENT` for the local one
- C) `INTERNAL` for both, since the orchestrator treats every agent as part of one logical application
- D) `PRODUCER` for both, since agent invocations are fire-and-forget messages with results arriving later

### Answer

A

### Why

The conventions define an invoke-agent client span for agent invocation
over a remote service, with kind `CLIENT`, and an invoke-agent internal span
for invocation within the same process, with kind `INTERNAL`. Span kind
tells backends whether a network hop sits under the span.

### Why not

- B) `SERVER` would describe the provider's side, not the caller's span.
- C) A remote call is not internal; the kind records the network hop.
- D) The invocation is a request that waits for a result, not a message
  producer.

## agentic-engineering-L4-02-agent-tracing-observability-q03

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q03
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: what-breaks
difficulty: 4
tags: [content-capture, pii, telemetry]
source: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-spans.md
last-verified: 2026-09-26
status: verified
```

### Stem

What is wrong with this production tracing setup, per the GenAI
conventions?

### Scenario

A team enables full content capture in production so every span carries
`gen_ai.system_instructions`, `gen_ai.input.messages` and
`gen_ai.output.messages`. The telemetry backend is shared with all
engineers and keeps data for 13 months.

### Options

- A) Nothing, since content attributes are required on every inference span and cannot be switched off
- B) Content is sensitive and large, so capture is opt-in, and production should store it externally
- C) Only `gen_ai.output.messages` is sensitive, so the team should drop that one attribute and keep the others
- D) Capturing content breaks trace propagation, since large attributes push the `traceparent` header out

### Answer

B

### Why

Instructions, inputs and outputs are considered sensitive and often large,
so instrumentations should not capture them by default and should offer an
opt-in. For production the conventions recommend storing content externally
with references on the spans, which allows separate access controls from
operational telemetry.

### Why not

- A) These attributes are `Opt-In`, not required.
- C) Inputs and system instructions are flagged as sensitive too.
- D) Span attributes do not affect the propagation header.

## agentic-engineering-L4-02-agent-tracing-observability-q04

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q04
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: predict-output
difficulty: 5
tags: [token-accounting, cache-tokens, otel-genai]
source: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

An exporter maps a Claude response's `usage` onto
`gen_ai.usage.input_tokens`. The conventions say cache-read and cache-write
tokens SHOULD be included in that attribute. What does this print?

### Code

```python
usage = {"input_tokens": 50, "cache_read_input_tokens": 100_000,
         "cache_creation_input_tokens": 0, "output_tokens": 400}

naive = usage["input_tokens"]
per_semconv = (usage["input_tokens"] + usage["cache_read_input_tokens"]
               + usage["cache_creation_input_tokens"])
print(naive, per_semconv)
```

### Answer

`50 100050`

### Why

Claude's `input_tokens` counts only uncached tokens after the last cache
breakpoint, while the OTel attribute is meant to include cache reads and
writes. Copying the field across makes a 100k-token request look like a
50-token one on every dashboard; the fix is to sum the three fields.

### Verified-output

```text
50 100050
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L4-02-agent-tracing-observability-q05

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q05
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: debug-snippet
difficulty: 4
tags: [trace-propagation, mcp-meta, traceparent]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic
last-verified: 2026-09-26
status: verified
```

### Stem

Server-side spans from an MCP server never join the client's traces. The
client sends this request. What is wrong?

### Code

```json
{
  "jsonrpc": "2.0",
  "id": 9,
  "method": "tools/call",
  "params": {
    "name": "search_tickets",
    "arguments": {"query": "refund"},
    "_meta": {
      "io.modelcontextprotocol/traceparent": "00-0af7651916cd43dd8448eb211c80319c-00f067aa0ba902b7-01"
    }
  }
}
```

### Options

- A) Trace context must travel in an HTTP header only, since `_meta` is stripped by every transport
- B) The value must be base64-encoded, since `_meta` accepts only opaque strings for vendor data
- C) The key must be plain `traceparent`, which MCP reserves unprefixed for OpenTelemetry context
- D) The trace context belongs in `arguments`, since the server reads tracing data from tool inputs

### Answer

C

### Why

MCP makes an exception to its `_meta` prefix rule: the keys `traceparent`,
`tracestate` and `baggage` are reserved, unprefixed, for OpenTelemetry trace
context propagation, and their values must follow W3C Trace Context and
Baggage. A prefixed key is just unknown metadata to the server's
instrumentation.

### Why not

- A) `_meta` is part of the message and reaches the server on every
  transport.
- B) The value must use the W3C format as-is.
- D) Arguments go to the tool; tracing metadata belongs in `_meta`.

## agentic-engineering-L4-02-agent-tracing-observability-q06

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q06
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: predict-output
difficulty: 4
tags: [traceparent, span-ids, w3c-trace-context]
source: https://www.w3.org/TR/trace-context/
last-verified: 2026-09-26
status: verified
```

### Stem

An MCP client receives a `traceparent`, starts a child span for the tool
call and forwards a new header in `_meta`. What does this print?

### Code

```python
import secrets

incoming = "00-0af7651916cd43dd8448eb211c80319c-00f067aa0ba902b7-01"
version, trace_id, parent_id, flags = incoming.split("-")

# the MCP client starts a child span and propagates it to the server in _meta
child_span_id = secrets.token_hex(8)
outgoing = f"{version}-{trace_id}-{child_span_id}-{flags}"

o = outgoing.split("-")
print(o[1] == trace_id, o[2] == parent_id)
```

### Answer

`True False`

### Why

The trace-id identifies the whole trace and stays the same across every
hop; the parent-id is the ID of this request as known by the caller, so each
hop sends its own span's ID. Reusing the incoming parent-id would attach the
server's spans to the wrong parent.

### Verified-output

```text
True False
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L4-02-agent-tracing-observability-q07

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q07
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: mcq
difficulty: 4
tags: [production-tracing, privacy, decision-patterns]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

Users report the research agent "doesn't find obvious information", and
the team cannot store conversation contents. What did Anthropic's research
team monitor to diagnose such failures?

### Options

- A) Only aggregate latency and error rates, since anything more detailed requires reading user conversations
- B) The raw text of a random sample of conversations, reviewed by engineers under a data-access exception
- C) The final answers only, compared against a web search baseline, since the steps are nondeterministic
- D) Agent decision patterns and interaction structures from full tracing, without conversation contents

### Answer

D

### Why

The post says full production tracing let the team diagnose whether agents
used bad queries, chose poor sources or hit tool failures, and that it
monitors agent decision patterns and interaction structures without
monitoring the contents of individual conversations, to maintain privacy.

### Why not

- A) Latency and errors alone cannot tell a bad query from a bad source.
- B) The post explicitly avoids monitoring conversation contents.
- C) Final answers hide which step failed.

## agentic-engineering-L4-02-agent-tracing-observability-q08

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q08
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: what-breaks
difficulty: 4
tags: [error-type, tool-errors, span-status]
source: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-spans.md
last-verified: 2026-09-26
status: verified
```

### Stem

Why does the tool-reliability dashboard show 100% success while users see
failures?

### Scenario

The harness wraps each tool call in an `execute_tool` span. When a tool
fails, it returns `{"is_error": true, "content": "upstream timeout"}` to the
model as designed, and the span ends normally with no error attributes.

### Options

- A) The span never records the failure; failed operations should set `error.type` and the error status
- B) The model retried each failing call, so the dashboard only counts the final successful attempt
- C) Tool spans are sampled out on failure, since the conventions drop spans that end in an error state
- D) `is_error` results are counted under the model's inference span, since the model saw the failure

### Answer

A

### Why

Returning the error to the model is right for recovery, but telemetry must
record it too: `error.type` is conditionally required when the operation
ended in an error, and span status follows the recording-errors rules. A
span that ends cleanly reports success no matter what the model was told.

### Why not

- B) Nothing in the scenario retries; the failures are simply unrecorded.
- C) The conventions do not drop error spans; sampling is configured
  separately.
- D) The failure belongs to the tool span; the inference span only sees
  the result.

## agentic-engineering-L4-02-agent-tracing-observability-q09

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q09
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: mcq
difficulty: 4
tags: [conversation-id, correlation, otel-genai]
source: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-spans.md
last-verified: 2026-09-26
status: verified
```

### Stem

Each user turn in your chat agent creates its own trace. Which attribute do
the GenAI conventions provide to tie those traces back into one thread?

### Options

- A) `gen_ai.response.id`, since every response in one thread shares the identifier of the first response
- B) `gen_ai.conversation.id`, the identifier used to store and correlate messages within one conversation
- C) `gen_ai.agent.id`, since a single agent instance is created per user conversation and is never reused
- D) `gen_ai.tool.call.id`, since each tool call carries the thread identifier of the turn that started it

### Answer

B

### Why

`gen_ai.conversation.id` is defined as the unique identifier for a
conversation (session, thread), used to store and correlate messages within
it, and instrumentations should populate it when one is available. Traces
per turn stay small while the attribute links them.

### Why not

- A) Response IDs identify one response, not a thread.
- C) An agent ID identifies the agent, which serves many conversations.
- D) A tool call ID identifies a single call.

## agentic-engineering-L4-02-agent-tracing-observability-q10

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q10
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: order-steps
difficulty: 4
tags: [span-hierarchy, agent-loop, otel-genai]
source: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-agent-spans.md
last-verified: 2026-09-26
status: verified
```

### Stem

One agent turn calls the model, runs one tool, then calls the model again.
Order the spans by start time.

### Steps

- A) `execute_tool get_weather`
- B) `invoke_agent Weather Assistant`
- C) The second `chat` span, which sends the tool result to the model
- D) The first `chat` span, whose response requests the tool

### Answer

B, D, A, C

### Why

The `invoke_agent` span wraps the whole turn; inside it, each model call is
an inference span named `{operation} {model}` (such as `chat ...`) and each
tool run an `execute_tool` span. Reading the children in order replays the
loop: ask, act, ask again.

## agentic-engineering-L4-02-agent-tracing-observability-q11

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q11
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: what-breaks
difficulty: 4
tags: [cardinality, span-names, telemetry-cost]
source: https://github.com/open-telemetry/semantic-conventions-genai/blob/main/docs/gen-ai/gen-ai-spans.md
last-verified: 2026-09-26
status: verified
```

### Stem

What does this naming choice break in the tracing backend?

### Scenario

To make traces easy to search, a team names each inference span
`chat resp_<response id>` and each fetch span `fetch_response <response id>`,
putting the unique ID in the span name.

### Options

- A) Nothing, since span names are free text and backends index only the attributes and never the name
- B) Trace propagation, since the span name is carried in `traceparent` and exceeds the header's length
- C) Aggregation: every span gets a unique name, so per-operation latency and error views break apart
- D) Sampling, since head samplers keep only spans whose names appear in the configured allow list

### Answer

C

### Why

Span names are meant to be low-cardinality so backends can group
operations. The conventions keep the response identifier out of the
`fetch_response` span name because it is high cardinality, and name
inference spans `{operation} {model}`. Put the ID in an attribute instead.

### Why not

- A) Backends group and index by span name, which is why cardinality
  matters.
- B) `traceparent` carries IDs and flags, never the span name.
- D) Samplers do not require allow-listed names.

## agentic-engineering-L4-02-agent-tracing-observability-q12

```yaml
id: agentic-engineering-L4-02-agent-tracing-observability-q12
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-02-agent-tracing-observability
format: mcq
difficulty: 4
tags: [nondeterminism, debugging, tracing]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

Why do agents need step-level production tracing more than a conventional
web service does, according to Anthropic's research-system post?

### Options

- A) Agents run on GPUs, and GPU services lack the standard metrics that ordinary services export by default
- B) Agent traffic is too low to reach significance, so each request must be traced to get any signal at all
- C) Agents call more third-party APIs, and those vendors require traces as a condition of their SLAs
- D) Agents choose different paths across runs of the same prompt, so a report cannot be replayed to debug

### Answer

D

### Why

The post notes agents make dynamic decisions and are nondeterministic
between runs even with identical prompts, which makes debugging harder:
reproducing a user's report may take a different path. Full production
tracing records the path actually taken so the failing step can be found.

### Why not

- A) Hardware is not the post's reason.
- B) Traffic volume is not the argument.
- C) No SLA requirement is involved.
