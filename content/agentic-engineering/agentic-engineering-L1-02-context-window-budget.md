---
lesson: agentic-engineering-L1-02-context-window-budget
title: The context window as a budget
skill: agentic-engineering
track: prompt-context
level: L1
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L1-02-context-window-budget-q01

```yaml
id: agentic-engineering-L1-02-context-window-budget-q01
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: mcq
difficulty: 1
tags: [context-window, token-accounting]
source: https://platform.claude.com/docs/en/build-with-claude/context-windows
last-verified: 2026-09-26
status: verified
```

### Stem

Which tokens count toward a request's context window?

### Options

- A) Only the `messages` array; the system prompt and tool definitions are held by the API in separate storage
- B) The system prompt and messages, while generated output is charged against a separate output-only budget
- C) The system prompt, all messages including tool results, the tool definitions, and the output generated
- D) Only the newest user message, because earlier turns are kept server-side between successive requests

### Answer

C

### Why

The context window is everything the model can reference while generating,
including the response itself. The docs list the system prompt, every
message (tool results, images, documents), the tool definitions, and the
turn's output, extended thinking included.

### Why not

- A) Tool definitions and the system prompt are input tokens like any
  other; they are why a large tool catalog shrinks usable space.
- B) Output shares the same window; `max_tokens` is a cap inside it, not a
  separate pool.
- D) The API keeps no conversation state; the client resends history.

## agentic-engineering-L1-02-context-window-budget-q02

```yaml
id: agentic-engineering-L1-02-context-window-budget-q02
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: predict-output
difficulty: 2
tags: [context-growth, stateless-api, cost]
source: https://platform.claude.com/docs/en/build-with-claude/context-windows
last-verified: 2026-09-26
status: verified
```

### Stem

Each request resends the whole conversation so far. Each of four turns
adds 1,000 tokens of history. What does the script print: the total input
tokens sent across the four requests?

### Code

```python
history_tokens = 0
sent = []
for turn_tokens in [1000, 1000, 1000, 1000]:
    history_tokens += turn_tokens
    sent.append(history_tokens)
print(sum(sent))
```

### Answer

`10000`

### Why

Every input phase contains all previous history plus the new message, so
the requests carry 1,000, 2,000, 3,000 and 4,000 tokens: 10,000 in total,
not 4,000. Cumulative input grows quadratically with turn count, which is
why long agent sessions get expensive and slow well before the window is
full.

### Verified-output

```text
10000
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L1-02-context-window-budget-q03

```yaml
id: agentic-engineering-L1-02-context-window-budget-q03
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: mcq
difficulty: 2
tags: [context-rot, curation]
source: https://platform.claude.com/docs/en/build-with-claude/context-windows
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate proposes pasting the entire 800k-token wiki into every request
"because the model has a 1M-token window". What is the main quality risk?

### Options

- A) Recall degrades as token count grows (context rot), so the relevant page is found less reliably
- B) The API silently drops the oldest 200k tokens so that the request fits beneath a hidden soft limit
- C) Wiki markup is stripped on input, so any tables and headings in the pages arrive as unreadable text
- D) The model answers only from its training data once any input exceeds half of the context window

### Answer

A

### Why

The docs are explicit that "more context isn't automatically better": as
token count grows, accuracy and recall degrade, a phenomenon called context
rot. Curating what goes into context matters as much as how much space is
available, which is why retrieval and just-in-time loading exist.

### Why not

- B) The API does not silently truncate; oversize input is rejected with a
  400 error.
- C) Markup is just text to the model; nothing strips it.
- D) There is no threshold that switches off the context; quality degrades
  gradually, not by a mode switch.

## agentic-engineering-L1-02-context-window-budget-q04

```yaml
id: agentic-engineering-L1-02-context-window-budget-q04
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: what-breaks
difficulty: 2
tags: [context-overflow, api-errors]
source: https://platform.claude.com/docs/en/build-with-claude/context-windows
last-verified: 2026-09-26
status: verified
```

### Stem

What does the API do with this request?

### Scenario

An ingestion job sends one request whose system prompt, documents and
history already total more input tokens than the model's context window,
before any output is generated.

### Options

- A) It accepts the request and stops early with a `max_tokens` stop reason once the output budget runs out
- B) It truncates the start of the conversation to make room and answers from the tokens that remain
- C) It accepts the request but returns an empty response with a `refusal` stop reason and no content
- D) It rejects the request with a 400 `invalid_request_error` ("prompt is too long") and generates nothing

### Answer

D

### Why

If the input alone exceeds the window, no generation is possible, and the
docs state the API returns a 400 `invalid_request_error` on every model.
The client must shrink the input (retrieve less, compact, or split the job)
before retrying; retrying unchanged fails the same way.

### Why not

- A) `max_tokens` is a stop reason for a generation that ran; this request
  never starts generating.
- B) The Messages API does not silently drop history; rolling truncation is
  a chat-interface behavior the client would have to implement itself.
- C) `refusal` means the model declined to respond, not that the request
  was too large.

## agentic-engineering-L1-02-context-window-budget-q05

```yaml
id: agentic-engineering-L1-02-context-window-budget-q05
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: what-breaks
difficulty: 2
tags: [context-overflow, stop-reason, max-tokens]
source: https://platform.claude.com/docs/en/build-with-claude/context-windows
last-verified: 2026-09-26
status: verified
```

### Stem

On a Claude 4.5-or-newer model, what happens with this request?

### Scenario

The input fits in the window, but input tokens plus the requested
`max_tokens` exceed the window size. The model then writes a very long
answer that reaches the window limit.

### Options

- A) The request is rejected up front with a validation error, because input plus `max_tokens` is too large
- B) Generation runs and stops at the limit with stop reason `model_context_window_exceeded`, truncated
- C) Generation runs to completion because the API extends the window temporarily for output tokens
- D) Generation runs and stops at the limit with stop reason `end_turn`, so it looks like a normal finish

### Answer

B

### Why

For Claude 4.5 models and newer, the docs say the API accepts such a
request; if generation reaches the window limit it stops with
`stop_reason: "model_context_window_exceeded"`. The response is valid but
truncated, so the client must check the stop reason before trusting it.

### Why not

- A) That up-front validation error is the behavior of earlier models, a
  common carry-over belief.
- C) The window is a hard limit on input plus output; nothing extends it.
- D) `end_turn` means the model finished naturally, which is exactly what
  did not happen here.

## agentic-engineering-L1-02-context-window-budget-q06

```yaml
id: agentic-engineering-L1-02-context-window-budget-q06
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: cloze-config
difficulty: 1
tags: [max-tokens, output-budget]
source: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the request parameter that caps how many tokens the model may
generate for this response.

### Config

```json
{
  "model": "MODEL_ID",
  "____": 1024,
  "messages": [{"role": "user", "content": "Summarize the incident report."}]
}
```

### Answer

`max_tokens`

### Why

`max_tokens` caps the output for one response; when generation hits it, the
response comes back truncated with `stop_reason: "max_tokens"`. It limits
output only, so it does not shrink the input side of the context budget.

## agentic-engineering-L1-02-context-window-budget-q07

```yaml
id: agentic-engineering-L1-02-context-window-budget-q07
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: debug-snippet
difficulty: 2
tags: [tool-results, token-efficiency, pagination]
source: https://www.anthropic.com/engineering/writing-tools-for-agents
last-verified: 2026-09-26
status: verified
```

### Stem

After a few calls to this tool, an agent's answers degrade and requests
start failing on size. What is the best fix?

### Code

```python
def read_log(path: str) -> str:
    """Return the service log so the agent can find errors."""
    with open(path) as f:
        return f.read()          # production logs are 50-500 MB
```

### Options

- A) Raise the model's `max_tokens` so it has enough room to read the whole log in one tool result
- B) Keep the tool as it is and tell the agent in the system prompt to read only the relevant log lines
- C) Base64-encode the log before returning it, because encoded text costs fewer tokens than plain text
- D) Add filtering and pagination with sensible defaults, e.g. a pattern, a time range and a line limit

### Answer

D

### Why

Every tool result lands in the context window, so a tool that dumps an
unbounded file spends the whole budget on noise. Anthropic's tool-writing
guidance is to build in pagination, range selection, filtering and
truncation with sensible defaults; Claude Code, for example, caps tool
responses at 25,000 tokens by default.

### Why not

- A) `max_tokens` controls output length; the log is input.
- B) The model cannot un-read what the tool already returned; the full
  file is in context before any instruction applies.
- C) Base64 inflates size and makes the text unreadable to the model.

## agentic-engineering-L1-02-context-window-budget-q08

```yaml
id: agentic-engineering-L1-02-context-window-budget-q08
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: mcq
difficulty: 2
tags: [lost-in-the-middle, position, long-context]
source: https://arxiv.org/abs/2307.03172
last-verified: 2026-09-26
status: verified
```

### Stem

The "Lost in the Middle" study moved the one relevant passage to different
positions in a long input. Where was performance often lowest?

### Options

- A) When the relevant passage sat in the middle of the long input context
- B) When the relevant passage sat at the very beginning of the input
- C) When the relevant passage sat at the very end, right before the question
- D) Performance was the same at every position once the input fit the window

### Answer

A

### Why

Liu et al. found performance often highest when relevant information is at
the beginning or end of the input, and significantly degraded when it sits
in the middle of long contexts, even for long-context models. Fitting in
the window does not mean being used well, which is why ordering and
curation matter.

### Why not

- B) The beginning is one of the two strong positions, not the weak one.
- C) The end is the other strong position.
- D) The "if it fits, it is used" belief is exactly what the study
  disproved.

## agentic-engineering-L1-02-context-window-budget-q09

```yaml
id: agentic-engineering-L1-02-context-window-budget-q09
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: debug-snippet
difficulty: 2
tags: [stop-reason, truncation, max-tokens]
source: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons
last-verified: 2026-09-26
status: verified
```

### Stem

Some saved reports end mid-sentence. What is the defect in this handler?

### Code

```python
resp = client.messages.create(model=MODEL, max_tokens=800, messages=msgs)
report = resp.content[0].text
save_report(report)
```

### Options

- A) `content[0]` is always a thinking block, so the saved text is the model's scratch work, not the report
- B) `messages.create` streams by default, so the handler reads the text before the stream has finished
- C) It never checks `stop_reason`, so responses cut off at `max_tokens` are saved as if complete
- D) `max_tokens=800` is below the API minimum, so the service quietly shortens each report it returns

### Answer

C

### Why

A response that hits the output cap is a successful HTTP 200 with
`stop_reason: "max_tokens"` and truncated text. The docs say to check
`stop_reason` on every response and either raise `max_tokens` or continue
the response; skipping the check turns truncation into silent data loss.

### Why not

- A) Content blocks depend on the request; there is no rule that block 0
  is thinking.
- B) `create` without streaming returns the complete response object.
- D) There is no such minimum; the cut happens because the cap was reached.

## agentic-engineering-L1-02-context-window-budget-q10

```yaml
id: agentic-engineering-L1-02-context-window-budget-q10
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: mcq
difficulty: 2
tags: [prompt-caching, context-window]
source: https://platform.claude.com/docs/en/build-with-claude/context-windows
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate says: "We cache the 150k-token product manual, so it no longer
uses our context window." How do you respond?

### Options

- A) Correct: cached prefixes are stored server-side and replaced in the window by a short reference token
- B) Wrong: caching changes what you pay for those tokens, but cached prefixes still occupy the window
- C) Correct, but only for the 1-hour cache duration; 5-minute cached prefixes still count toward it
- D) Wrong: caching applies only to tool definitions, so a manual in the system prompt is never cached

### Answer

B

### Why

The context-windows page says it directly: cached prompt prefixes still
occupy the context window; prompt caching changes what you pay for them,
not whether they count. A cached 150k-token manual leaves the same space
for everything else as an uncached one.

### Why not

- A) There is no reference-token substitution; the model still attends to
  the full prefix.
- C) Cache duration affects price and expiry, not window accounting.
- D) System prompts and message content are cacheable too; tools are just
  the first level of the prefix.

## agentic-engineering-L1-02-context-window-budget-q11

```yaml
id: agentic-engineering-L1-02-context-window-budget-q11
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: cloze-config
difficulty: 1
tags: [usage, token-accounting, observability]
source: https://platform.claude.com/docs/en/build-with-claude/context-windows
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the response field your cost dashboard should read to see what a
request consumed.

### Config

```json
{
  "stop_reason": "end_turn",
  "____": {
    "input_tokens": 1520,
    "output_tokens": 310
  }
}
```

### Answer

`usage`

### Why

Every response reports its consumption in the `usage` object; with prompt
caching the input count is split across `input_tokens`,
`cache_read_input_tokens` and `cache_creation_input_tokens`, and all three
count toward the window. Measuring from `usage` beats estimating from
character counts.

## agentic-engineering-L1-02-context-window-budget-q12

```yaml
id: agentic-engineering-L1-02-context-window-budget-q12
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-02-context-window-budget
format: mcq
difficulty: 1
tags: [coding-agents, context-hygiene, clear]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

In a coding-agent session you just finished a bug fix and now want an
unrelated feature. What does the Claude Code guide recommend first?

### Options

- A) Keep the session going, because the earlier files in context will make the new feature faster to build
- B) Raise the output token cap so the older turns and the new task both fit comfortably in the session
- C) Paste a summary of the bug fix at the top of the next prompt so the agent keeps both tasks in view
- D) Reset the context with `/clear`, because irrelevant earlier turns reduce performance on the new task

### Answer

D

### Why

The guide's central constraint is that performance degrades as the context
fills, and its "kitchen sink session" failure pattern is mixing unrelated
tasks in one context. The fix it gives is `/clear` between unrelated tasks.

### Why not

- A) Unrelated history is noise, not a head start.
- B) The output cap has nothing to do with stale input clutter.
- C) Re-injecting the old task keeps exactly the irrelevant context the
  reset is meant to remove.
