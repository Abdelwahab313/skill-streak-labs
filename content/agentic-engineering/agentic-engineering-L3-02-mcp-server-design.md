---
lesson: agentic-engineering-L3-02-mcp-server-design
title: MCP server design & state handles
skill: agentic-engineering
track: tools-mcp
level: L3
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L3-02-mcp-server-design-q01

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q01
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: mcq
difficulty: 3
tags: [statelessness, state-handles, mcp-base-protocol]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic
last-verified: 2026-09-26
status: verified
min-version: "MCP 2026-07-28"
```

### Stem

A stdio MCP server keeps each user's shopping cart in a dict keyed by the
connection, and `add_item` takes only a `sku`. Under revision 2026-07-28,
what is wrong with this design?

### Options

- A) Nothing, since a stdio process serves one conversation, so the connection is a safe proxy for the session
- B) Carts must live in the client, since servers are forbidden from storing any state between two requests
- C) State spanning requests must be named by an explicit identifier the client passes on every request
- D) The cart must be sent back in `_meta` on each response, since `_meta` is where cross-call state is kept

### Answer

C

### Why

The 2026-07-28 revision is stateless: a server must not infer state from
earlier requests on the same connection, and state that spans requests must
be referenced by an explicit identifier the client passes each time. A
connection is not a session; clients may interleave unrelated requests on
one stdio process.

### Why not

- A) The spec says the opposite: connection or process identity is not a
  proxy for conversation continuity.
- B) Servers may store state; what they may not do is key it on the
  connection implicitly.
- D) `_meta` carries protocol metadata such as version and capabilities, not
  application state.

## agentic-engineering-L3-02-mcp-server-design-q02

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q02
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: cloze-config
difficulty: 3
tags: [mrtr, input-required, elicitation]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
last-verified: 2026-09-26
status: verified
min-version: "MCP 2026-07-28"
```

### Stem

A `tools/call` needs the user's GitHub login before it can finish. Complete
the interim result the server returns instead of a server-initiated request.

### Config

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "resultType": "____",
    "inputRequests": {
      "github_login": {
        "method": "elicitation/create",
        "params": {"mode": "form", "message": "Please provide your GitHub username"}
      }
    },
    "requestState": "eyJzdGVwIjoxfQ.9f2c"
  }
}
```

### Answer

`input_required`

### Why

Multi Round-Trip Requests replace server-initiated requests: the server ends
the call with an `InputRequiredResult` (`resultType: "input_required"`), the
client gathers the input, then retries the original request with
`inputResponses`. Ordinary results carry `resultType: "complete"`.

## agentic-engineering-L3-02-mcp-server-design-q03

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q03
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: what-breaks
difficulty: 4
tags: [state-handle-hijacking, authorization, state-handles]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong in this authenticated MCP server?

### Scenario

`create_workflow` returns handles like `wf_1041`, `wf_1042` in creation
order. `approve_step(workflow_id)` loads the workflow by that id and
approves the pending step. It verifies the caller's token is valid but never
compares the workflow's owner with the caller.

### Options

- A) Any valid user can guess a nearby id and approve another user's workflow, since the handle is not bound to its owner
- B) The server leaks memory, since sequential ids prevent it from expiring workflows once their steps are approved
- C) The model loses track of the workflow, since sequential ids are far too similar to each other to carry forward reliably
- D) The client rejects the tool, since the spec requires every handle to be a UUIDv4 and refuses any other formats

### Answer

A

### Why

This is state handle hijacking: an attacker obtains or guesses a handle and
the server acts on the owner's state. The spec says servers must not treat
possession of a handle as authentication, should mint non-guessable handles
with a secure RNG, and should bind handles server-side to the verified user,
e.g. keying state as `<user_id>:<handle>`.

### Why not

- B) Expiry is independent of the id format; the breach is authorization.
- C) Carrying a short id forward is easy for the model; that is not the
  failure.
- D) UUIDv4 is given as an example of sufficient entropy, not a required
  format that clients enforce.

## agentic-engineering-L3-02-mcp-server-design-q04

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q04
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: predict-output
difficulty: 3
tags: [state-handles, handle-binding, tool-errors]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/security_best_practices
last-verified: 2026-09-26
status: verified
```

### Stem

This server binds baskets to the authenticated user. Bob presents Alice's
basket id. What does it print?

### Code

```python
import secrets

carts = {}

def create_basket(user_id):
    handle = "bsk_" + secrets.token_hex(8)
    carts[f"{user_id}:{handle}"] = []
    return handle

def add_item(user_id, basket_id, sku):
    key = f"{user_id}:{basket_id}"
    if key not in carts:
        return {"isError": True, "text": f"Unknown basket {basket_id}"}
    carts[key].append(sku)
    return {"isError": False, "text": f"{len(carts[key])} item(s)"}

h = create_basket("alice")
print(add_item("alice", h, "A1")["text"])
print(add_item("bob", h, "B2")["isError"])
```

### Answer

```text
1 item(s)
True
```

### Why

State is keyed by `<user_id>:<handle>` with the user id taken from the
verified token, so a leaked or guessed handle finds nothing under another
principal. The failure comes back as a tool execution error, which the tools
guidance recommends for unknown or expired handles so the model can recover.

### Verified-output

```text
1 item(s)
True
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-02-mcp-server-design-q05

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q05
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: mcq
difficulty: 3
tags: [handle-expiry, tool-errors, state-handles]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

A browser-automation server expires idle sessions after 30 minutes. How
should `click(session_id, selector)` respond to an expired `session_id`?

### Options

- A) Recreate a fresh session under the same id silently, so the model never learns that the old page was lost
- B) Return JSON-RPC error `-32602`, since an unknown handle is a malformed request that the client should drop
- C) Return an empty successful result, since a missing session means the click has nothing left to act on
- D) Return a tool execution error that says the session expired, so the model can recover by opening a new one

### Answer

D

### Why

The tools spec's stateful-tools guidance says a call against an expired or
unknown handle should return a tool execution error that says so, letting
the model recover by creating a new handle. It also advises stating the
retention policy in the creation tool's description.

### Why not

- A) A silent fresh session hides lost page state and makes later clicks act
  on the wrong page.
- B) Protocol errors are for malformed requests; the model rarely recovers
  from them.
- C) A fake success tells the model the click happened.

## agentic-engineering-L3-02-mcp-server-design-q06

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q06
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: debug-snippet
difficulty: 3
tags: [mrtr, json-rpc, request-id]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
last-verified: 2026-09-26
status: verified
min-version: "MCP 2026-07-28"
```

### Stem

A client's MRTR retry is rejected by a conformant server. Which rule does
the retry break?

### Code

```json
// ← server, first attempt
{"jsonrpc": "2.0", "id": 7, "result": {"resultType": "input_required",
  "inputRequests": {"otp": {"method": "elicitation/create", "params": {"mode": "form", "message": "Enter the code"}}},
  "requestState": "c3RlcDox.a81f"}}

// → client retry
{"jsonrpc": "2.0", "id": 7, "method": "tools/call",
 "params": {"name": "transfer", "arguments": {"amount": 40},
            "inputResponses": {"otp": {"action": "accept", "content": {"code": "118822"}}},
            "requestState": "c3RlcDox.a81f"}}
```

### Options

- A) The retry must omit `requestState`, since the server keeps that value in its own store between attempts
- B) The retry reuses `id` 7; the initial request and its retry are independent and need different ids
- C) The retry must use a new method, `tools/resume`, instead of repeating `tools/call` for the same tool
- D) The retry must drop `arguments`, since the server restores the original arguments from `requestState`

### Answer

B

### Why

MRTR says the JSON-RPC `id` must differ between the initial request and the
retry, because they are independent requests. The client must echo
`requestState` exactly and resend the full original request with
`inputResponses` added.

### Why not

- A) The client must echo the exact `requestState` it received; the server
  keeps no store.
- C) There is no `tools/resume`; the retry repeats the original method.
- D) The retry is a complete request; each attempt must carry everything the
  server needs.

## agentic-engineering-L3-02-mcp-server-design-q07

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q07
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: mcq
difficulty: 4
tags: [request-state, integrity, mrtr]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
last-verified: 2026-09-26
status: verified
```

### Stem

A payments server base64-encodes `{"user": "alice", "approved": false}` into
`requestState` and trusts it on retry. What does the spec require?

### Options

- A) Treat `requestState` as attacker-controlled and protect its integrity, e.g. with an HMAC, since it drives authz
- B) Nothing more, since clients are forbidden to inspect or modify `requestState` and all conformant clients comply
- C) Encrypt it with the client's public key, so only the client that received the value can send it back later
- D) Store it in `_meta` instead of the result, since `_meta` values are signed by the transport automatically

### Answer

A

### Why

Servers must treat an incoming `requestState` as attacker-controlled input;
if it influences authorization, resource access or business logic, they must
protect its integrity (HMAC or AEAD) and reject state that fails
verification. The client-side "must not modify" rule binds honest clients,
not attackers.

### Why not

- B) A malicious or compromised client ignores client rules; the spec's
  security section addresses exactly that.
- C) Encrypting for the client lets the client read and forge it; integrity
  must come from a server-held key.
- D) The transport does not sign `_meta`.

## agentic-engineering-L3-02-mcp-server-design-q08

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q08
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: predict-output
difficulty: 3
tags: [request-state, hmac, integrity]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
last-verified: 2026-09-26
status: verified
```

### Stem

The server seals `requestState` with an HMAC. A client flips `approved` and
reuses the old tag. What does this print?

### Code

```python
import base64, hashlib, hmac, json

KEY = b"server-secret"

def seal(state):
    body = base64.urlsafe_b64encode(json.dumps(state).encode()).decode()
    tag = hmac.new(KEY, body.encode(), hashlib.sha256).hexdigest()
    return f"{body}.{tag}"

def verify(token):
    body, tag = token.rsplit(".", 1)
    good = hmac.new(KEY, body.encode(), hashlib.sha256).hexdigest()
    return hmac.compare_digest(tag, good)

token = seal({"user": "alice", "step": 2, "approved": False})
body, tag = token.rsplit(".", 1)
forged = base64.urlsafe_b64encode(
    json.dumps({"user": "alice", "step": 2, "approved": True}).encode()).decode()
print(verify(token), verify(f"{forged}.{tag}"))
```

### Answer

`True False`

### Why

The tag is computed over the encoded body with a key only the server holds,
so any change to the body invalidates it and the server rejects the forged
state. Base64 alone is encoding, not protection. For replay the spec also
suggests sealing the principal, a short expiry and the originating request
inside the payload.

### Verified-output

```text
True False
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-02-mcp-server-design-q09

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q09
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: mcq
difficulty: 3
tags: [tool-descriptions, handle-lifetime, state-handles]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

Draft carts on your server expire after 24 hours of inactivity. Where does
the tools spec suggest you state that retention policy?

### Options

- A) In `serverInfo` on each result, so every client learns the policy once and caches it
- B) In the JSON-RPC error message, so the model only reads it once a basket has expired
- C) In a separate `prompts/get` template, so the user can opt in to reading it on demand
- D) In the creation tool's description, so the model sees it when deciding to create state

### Answer

D

### Why

Because handles outlive any single connection, the guidance is to state the
retention policy in the creation tool's description, for example "baskets
expire after 24 hours of inactivity", so the model sees it at the moment it
decides to create state.

### Why not

- A) `serverInfo` identifies the server; the model does not reason over it
  when choosing tools.
- B) Learning the policy only after failure is too late to plan around it.
- C) Prompts are user-controlled templates, not where the model looks when
  calling a tool.

## agentic-engineering-L3-02-mcp-server-design-q10

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q10
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: what-breaks
difficulty: 4
tags: [tools-list, deterministic-order, prompt-caching]
source: https://modelcontextprotocol.io/specification/2026-07-28/server/tools
last-verified: 2026-09-26
status: verified
```

### Stem

What degrades for hosts that use this server?

### Scenario

A server builds its `tools/list` result by iterating over a Python `set` of
tool objects, so the order of the 40 tools changes between processes and
restarts. The definitions themselves never change.

### Options

- A) Nothing, since hosts sort tool lists by name before they render them into the prompt for the model
- B) Tool calls fail, since each tool's position in the list is its identifier within `tools/call`
- C) Caching suffers: reordered tools change the rendered prompt prefix, so prompt cache hits drop
- D) The client must re-run `server/discover` on every change of order, doubling the request count

### Answer

C

### Why

The 2026-07-28 revision says servers should return tools in a deterministic
order to enable client-side caching and improve LLM prompt cache hit rates.
Tool definitions sit at the start of the prompt, so a new order changes the
prefix and misses the cache even though no tool changed.

### Why not

- A) Hosts are not required to sort, and many pass the list through
  unchanged.
- B) `tools/call` names the tool; list position is not an identifier.
- D) Order changes do not trigger version discovery.

## agentic-engineering-L3-02-mcp-server-design-q11

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q11
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: order-steps
difficulty: 3
tags: [mrtr, message-flow, elicitation]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/mrtr
last-verified: 2026-09-26
status: verified
```

### Stem

Order a tool call that needs one piece of user input under Multi Round-Trip
Requests.

### Steps

- A) The client prompts the user and collects the answer
- B) The client sends `tools/call` with a new request id, the `inputResponses` and the echoed `requestState`
- C) The client sends the original `tools/call`
- D) The server verifies the state and returns a result with `resultType: "complete"`
- E) The server returns an `InputRequiredResult` with `inputRequests` and a `requestState`

### Answer

C, E, A, B, D

### Why

The first request terminates with an interim result; the client gathers the
input and retries as a new, independent request that carries everything the
server needs. The server reconstitutes its state from `requestState` rather
than from memory, so any instance behind a load balancer can finish the call.

## agentic-engineering-L3-02-mcp-server-design-q12

```yaml
id: agentic-engineering-L3-02-mcp-server-design-q12
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-02-mcp-server-design
format: mcq
difficulty: 4
tags: [server-discover, backward-compatibility, stdio-transport]
source: https://modelcontextprotocol.io/specification/2026-07-28/basic/lifecycle
last-verified: 2026-09-26
status: verified
min-version: "MCP 2026-07-28"
```

### Stem

A 2026-07-28 client launches a stdio server of unknown vintage. What should
it send first, and why?

### Options

- A) `initialize`, since every server still needs the handshake before it will accept its first tool call
- B) `server/discover`, since a legacy server may otherwise misread the request and fail unpredictably
- C) `tools/list`, since a legacy server answers it identically and so it doubles as a version probe
- D) Nothing special, since every server negotiates the version from the `_meta` of whatever arrives

### Answer

B

### Why

Servers must implement `server/discover` to advertise versions,
capabilities and identity. Against a legacy server a modern request may be
rejected, ignored, or even processed under legacy semantics, so on stdio the
lifecycle page says clients should send `server/discover` first to fail
deterministically and surface an actionable error.

### Why not

- A) The 2026-07-28 revision removed the `initialize` handshake.
- C) An era-ambiguous method is exactly what a legacy server may process
  under old semantics.
- D) Legacy servers do not read the new per-request `_meta` fields.
