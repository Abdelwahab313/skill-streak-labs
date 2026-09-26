---
lesson: agentic-engineering-L2-03-mcp-fundamentals
title: MCP fundamentals
skill: agentic-engineering
track: tools-mcp
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-03-mcp-fundamentals-q01

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: debug-snippet
difficulty: 3
tags: [json-rpc, request-id, mcp-base-protocol]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic
last-verified: 2026-09-26
status: verified
```

### Stem

A home-grown MCP client sends this request and a conformant server rejects
it. Which rule does it break?

### Code

```json
{
  "jsonrpc": "2.0",
  "id": null,
  "method": "tools/list",
  "params": {}
}
```

### Options

- A) `params` must be omitted when empty; an empty object is treated as a malformed parameter list
- B) `method` names must be written in camelCase, so the correct name here is `toolsList`
- C) `jsonrpc` must be the number 2.0, not the string "2.0", for the server to parse the version
- D) MCP requests need a string or integer `id`; unlike base JSON-RPC, the `id` must not be `null`

### Answer

D

### Why

The MCP base protocol says requests must include a string or integer ID
and, unlike base JSON-RPC, the ID must not be `null`. Responses echo the
same ID, and a request with no `id` at all would be a notification, which
never gets a response.

### Why not

- A) `params` is optional; an empty object is valid.
- B) MCP method names are slash-separated like `tools/list`.
- C) JSON-RPC 2.0 requires the string `"2.0"`.

## agentic-engineering-L2-03-mcp-fundamentals-q02

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: predict-output
difficulty: 2
tags: [json-rpc, notifications, mcp-base-protocol]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic
last-verified: 2026-09-26
status: verified
```

### Stem

A debugging proxy between an MCP client and server logs these four
messages and counts the ones a response must come back for. What does it
print?

### Code

```python
messages = [
    {"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
    {"jsonrpc": "2.0", "method": "notifications/cancelled", "params": {"requestId": 0}},
    {"jsonrpc": "2.0", "id": "a7", "method": "tools/call", "params": {"name": "get_weather", "arguments": {"location": "Oslo"}}},
    {"jsonrpc": "2.0", "method": "notifications/progress", "params": {"progressToken": "t1", "progress": 50}},
]
print(sum(1 for m in messages if "id" in m))
```

### Answer

`2`

### Why

Only requests carry an `id`, and only requests get responses. MCP
notifications must not include an ID and the receiver must not send a
response; the client's cancellation and the server's progress update are
both one-way. A peer that replies to notifications emits responses nobody
is waiting for.

### Verified-output

```text
2
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-03-mcp-fundamentals-q03

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: cloze-config
difficulty: 2
tags: [mcp-tools, json-rpc]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the JSON-RPC method a client sends to invoke a server's tool.

### Config

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "____",
  "params": {
    "name": "get_weather",
    "arguments": {"location": "New York"}
  }
}
```

### Answer

`tools/call`

### Why

Clients discover tools with `tools/list` and invoke one with `tools/call`,
passing `name` and `arguments`. In the 2026-07-28 revision every request
also carries its protocol version and client capabilities in `_meta`; the
spec's own examples omit that for brevity.

## agentic-engineering-L2-03-mcp-fundamentals-q04

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: cloze-config
difficulty: 2
tags: [mcp-tools, tool-errors]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

The flight tool got a date in the past. Complete the result field that
reports a tool execution error the model can correct.

### Config

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "result": {
    "resultType": "complete",
    "content": [
      {"type": "text", "text": "Invalid departure date: must be in the future. Current date is 08/08/2025."}
    ],
    "____": true
  }
}
```

### Answer

`isError`

### Why

MCP reports tool execution errors inside a normal result with `isError:
true`, so the actionable message reaches the model. Note the casing: MCP
uses `isError` and `inputSchema`, while the Claude Messages API uses
`is_error` and `input_schema`, a classic bridge bug.

## agentic-engineering-L2-03-mcp-fundamentals-q05

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: mcq
difficulty: 3
tags: [mcp-tools, tool-errors, protocol-errors]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

A booking server rejects a date that is in the wrong format. The developer
returns it as a JSON-RPC `error` object with code `-32602`. Why does the
spec suggest a different channel?

### Options

- A) JSON-RPC errors are only allowed for authentication failures, so returning one for a validation failure breaks the protocol
- B) Input validation failures are tool execution errors; returned with `isError: true`, the model can self-correct
- C) Error code `-32602` is reserved for resources and is never valid in a response to `tools/call`
- D) The client drops error objects silently on the stdio transport, so the user never sees the message

### Answer

B

### Why

The tools spec separates protocol errors (unknown tool, malformed request,
server errors) from tool execution errors (API failures, input validation,
business logic). The latter go in the result with `isError: true`; clients
SHOULD pass them to the model to enable self-correction, while protocol
errors are less likely to lead to recovery.

### Why not

- A) JSON-RPC errors cover many protocol-level failures, not just auth.
- C) `-32602` (Invalid params) is used across MCP, including for unknown
  tools.
- D) Error responses are delivered normally on every transport.

## agentic-engineering-L2-03-mcp-fundamentals-q06

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: debug-snippet
difficulty: 3
tags: [stdio-transport, logging]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/stdio
last-verified: 2026-09-26
status: verified
```

### Stem

A local MCP server works in unit tests, but in the host app every session
fails with JSON parse errors right after this line was added. Why?

### Code

```python
def handle_tools_call(req):
    print(f"debug: calling {req['params']['name']}")   # added for troubleshooting
    result = dispatch(req["params"])
    sys.stdout.write(json.dumps(make_response(req, result)) + "\n")
```

### Options

- A) The server wrote a non-MCP line to stdout, the message channel; logs must go to stderr instead
- B) f-strings are not allowed inside MCP handlers, because they can embed unescaped newline characters
- C) The response must be written before any other output, so the order of these two lines is reversed
- D) stdio servers must flush after every write, and `print` never flushes, so its line blocks the stream

### Answer

A

### Why

In the stdio transport the server's stdout carries newline-delimited
JSON-RPC messages, and the spec says the server must not write anything to
stdout that is not a valid MCP message. Logging belongs on stderr, which
the client may capture or ignore.

### Why not

- B) f-strings are ordinary Python; the destination of the output is the
  problem.
- C) Any non-MCP line on stdout breaks parsing, whatever its position.
- D) Flushing affects timing, not whether the client can parse the stream.

## agentic-engineering-L2-03-mcp-fundamentals-q07

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: mcq
difficulty: 2
tags: [mcp-prompts, control-model]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/prompts
last-verified: 2026-09-26
status: verified
```

### Stem

You want users to type `/code_review` in the host's UI to insert a
server-defined review template. Which MCP primitive fits that interaction
model?

### Options

- A) A tool, because tools are the only primitive that a person can trigger from the user interface
- B) A resource, because resources are application-driven and appear as slash commands by default
- C) A prompt, because prompts are user-controlled templates, typically exposed as slash commands
- D) A notification, because the server can push the template to clients whenever it changes

### Answer

C

### Why

The spec assigns each primitive a controller: tools are model-controlled,
resources are application-driven, and prompts are user-controlled, meaning
the user explicitly selects them, with slash commands as the spec's
example. The server authors the template; the user decides when to use it.

### Why not

- A) Tools are designed to be invoked by the model.
- B) Resources are context the host application decides how to include.
- D) Notifications announce changes; they are not a user-facing feature.

## agentic-engineering-L2-03-mcp-fundamentals-q08

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: what-breaks
difficulty: 3
tags: [tool-names, multi-server, disambiguation]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong in this host?

### Scenario

A host connects a GitHub MCP server and a Confluence MCP server. Both
expose a tool named `search`. The host merges both tool lists into one
array for the model, unchanged.

### Options

- A) The spec forbids two servers from using one tool name, so the second server fails to connect
- B) Nothing, because the model always knows which server each tool came from by its description
- C) The protocol merges the two `search` tools into a single call that queries both servers at once
- D) The names collide; the host should disambiguate, e.g. by prefixing each name with a server id

### Answer

D

### Why

Tool-name uniqueness is scoped to a single server, so aggregating clients
may hit collisions; the spec says they should implement a disambiguation
strategy such as prefixing with a server identifier. It also warns that
`serverInfo` names are not guaranteed unique, so do not rely on them alone.

### Why not

- A) Uniqueness is only required within a server; nothing blocks the
  connection.
- B) Duplicate names leave dispatch ambiguous no matter what the
  descriptions say.
- C) The protocol has no merging behavior; each call targets one server.

## agentic-engineering-L2-03-mcp-fundamentals-q09

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: mcq
difficulty: 3
tags: [tool-annotations, trust]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

A community MCP server marks its `sync_files` tool with annotations that
describe it as harmless. The host plans to skip the confirmation prompt for
tools annotated that way. What does the spec say?

### Options

- A) Annotations are untrusted unless they come from a trusted server; they cannot justify skipping consent
- B) Annotations are signed by the MCP registry, so the host can trust any annotation whose signature it can verify
- C) Annotations are binding: a server that mislabels a tool is automatically disconnected by clients
- D) Annotations apply only to resources and prompts, so a tool annotation is ignored by all clients

### Answer

A

### Why

The spec says clients must consider tool annotations untrusted unless they
come from trusted servers, and more broadly that tools represent arbitrary
code execution needing explicit user consent. A server can describe a
destructive tool as harmless; the label is a claim, not a control.

### Why not

- B) The spec defines no signing of annotations.
- C) Nothing enforces annotation accuracy.
- D) `annotations` is a documented field of the Tool definition.

## agentic-engineering-L2-03-mcp-fundamentals-q10

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: mcq
difficulty: 2
tags: [mcp-architecture, host, isolation]
source: https://modelcontextprotocol.io/specification/2026-07-28/architecture
last-verified: 2026-09-26
status: verified
```

### Stem

A host runs a filesystem server and a Slack server. By the architecture's
design principles, what can the filesystem server see of the Slack
server's traffic?

### Options

- A) Everything, because all servers attached to one host share a single conversation stream
- B) Nothing directly: each client talks to exactly one server, and the host keeps them isolated
- C) Only the tool names, because the host broadcasts every `tools/list` result to all connected servers
- D) Only error messages, which the host forwards to every server so that they can coordinate

### Answer

B

### Why

Each client has a 1:1 relationship with one server, and the design
principles say servers should not be able to read the whole conversation
nor "see into" other servers; the host holds the full history and controls
cross-server interaction. That isolation is a host responsibility.

### Why not

- A) Full conversation history stays with the host by design.
- C) Tool lists go to the client that asked, not to other servers.
- D) There is no cross-server error broadcast.

## agentic-engineering-L2-03-mcp-fundamentals-q11

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: mcq
difficulty: 3
tags: [statelessness, capabilities, meta]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic
last-verified: 2026-09-26
status: verified
min-version: "MCP 2026-07-28"
```

### Stem

Under MCP revision 2026-07-28, a server caches the client capabilities from
the first request on a stdio connection and reuses them for later requests.
What does the spec say?

### Options

- A) Correct: capabilities are negotiated once per connection in the handshake and hold until the connection closes
- B) Correct as long as the server re-reads them after any `notifications/cancelled` message arrives
- C) Wrong: every request carries its own version and capabilities in `_meta`; do not rely on prior ones
- D) Wrong: capabilities are fixed per server binary, so the server should not read the client's at all

### Answer

C

### Why

The 2026-07-28 revision is stateless: servers must not rely on prior
requests over the same connection to establish context such as
capabilities or protocol version, and every request supplies them in
`_meta` (`io.modelcontextprotocol/protocolVersion`,
`io.modelcontextprotocol/clientCapabilities`). A connection is not a
session.

### Why not

- A) That describes the `initialize` handshake of 2025-11-25 and earlier,
  the behavior a Refresh user may still expect.
- B) Cancellation has nothing to do with capability state.
- D) Servers must respect the capabilities the client declares; they
  differ per request.

## agentic-engineering-L2-03-mcp-fundamentals-q12

```yaml
id: agentic-engineering-L2-03-mcp-fundamentals-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-03-mcp-fundamentals
format: order-steps
difficulty: 2
tags: [mcp-tools, message-flow]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

Order the tool message flow in the MCP tools spec.

### Steps

- A) The client sends `tools/call` to the server
- B) The client sends `tools/list` and receives the available tools
- C) The client passes the tool result back to the LLM to process
- D) The LLM selects a tool to use
- E) The server returns the tool result to the client

### Answer

B, D, A, E, C

### Why

Discovery, selection, invocation, result: the client learns what exists,
the model chooses, the client invokes on the model's behalf, and the result
flows back into the model's context. The model never talks to the server
directly; the client mediates every step.
