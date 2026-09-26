---
lesson: agentic-engineering-L3-03-long-horizon-state
title: "Long-horizon agents: compaction & memory"
skill: agentic-engineering
track: agent-architecture
level: L3
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L3-03-long-horizon-state-q01

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q01
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: mcq
difficulty: 3
tags: [long-horizon, note-taking, technique-choice]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

An agent ports 40 services to a new logging library over a whole day, one
service per milestone, with little user back-and-forth. Which long-horizon
technique does Anthropic's guidance match to this shape of task?

### Options

- A) Compaction alone, since it is the technique suited to tasks that need a long, unbroken user dialogue
- B) Structured note-taking, since it fits iterative development with clear milestones to track against
- C) A multi-agent research split, since each service needs a parallel breadth-first search of the web
- D) A larger context window, since holding all 40 services at once avoids any loss from summarization

### Answer

B

### Why

The post maps techniques to task shapes: compaction for tasks with extensive
back-and-forth, note-taking for iterative development with clear milestones,
multi-agent architectures for research where parallel exploration pays off.
A progress file the agent rereads after each reset keeps milestone state
outside the window.

### Why not

- A) Compaction is the fit for conversational flow; here the state is a
  checklist of milestones.
- C) Porting services is sequential engineering work, not parallel research.
- D) The post expects context pollution at every window size, so waiting
  for bigger windows is not the answer.

## agentic-engineering-L3-03-long-horizon-state-q02

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q02
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: cloze-config
difficulty: 4
tags: [context-editing, prompt-caching, tool-result-clearing]
source: https://platform.claude.com/docs/en/build-with-claude/context-editing
last-verified: 2026-09-26
status: verified
```

### Stem

Clearing old tool results breaks the cached prompt prefix. Complete the
option that skips a clearing pass unless it frees enough tokens to be worth
the cache write.

### Config

```json
{
  "context_management": {
    "edits": [
      {
        "type": "clear_tool_uses_20250919",
        "trigger": {"type": "input_tokens", "value": 30000},
        "keep": {"type": "tool_uses", "value": 3},
        "____": {"type": "input_tokens", "value": 5000},
        "exclude_tools": ["web_search"]
      }
    ]
  }
}
```

### Answer

`clear_at_least`

### Why

Tool result clearing invalidates cached prefixes from the point it edits, so
each pass costs a new cache write. `clear_at_least` sets a minimum number of
tokens to clear; if the API cannot clear that much, the strategy is not
applied, which keeps small, cache-breaking edits from happening.

## agentic-engineering-L3-03-long-horizon-state-q03

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q03
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: predict-output
difficulty: 3
tags: [tool-result-clearing, keep, exclude-tools]
source: https://platform.claude.com/docs/en/build-with-claude/context-editing
last-verified: 2026-09-26
status: verified
```

### Stem

This trace mirrors the documented clearing rule: oldest results go first,
the 3 most recent tool uses stay, `web_search` is never cleared. What does it
print?

### Code

```python
calls = ["read_file", "web_search", "read_file", "grep", "read_file", "grep", "read_file"]
keep, exclude = 3, {"web_search"}

cutoff = len(calls) - keep
cleared = [i for i, name in enumerate(calls) if i < cutoff and name not in exclude]
print(len(cleared), cleared)
```

### Answer

`3 [0, 2, 3]`

### Why

The API clears the oldest tool results in chronological order, keeps the
`keep` most recent tool uses, and never touches tools listed in
`exclude_tools`. Positions 4 to 6 survive as the recent window, and the
early `web_search` at position 1 survives because it is excluded.

### Verified-output

```text
3 [0, 2, 3]
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-03-long-horizon-state-q04

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q04
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: what-breaks
difficulty: 4
tags: [tool-result-clearing, memory-tool, lost-context]
source: https://platform.claude.com/docs/en/build-with-claude/context-editing
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong late in this session, and which pairing does the doc
recommend?

### Scenario

An audit agent reads a 900-line config early on and notes three risky
settings only in its reasoning. Tool result clearing is enabled with a low
trigger. Two hours later the final report must cite those settings. No
memory tool is configured.

### Options

- A) The API refuses to clear results the model has referenced, so the context overflows before the report is written
- B) The cleared result is restored automatically once the model needs it, so the only cost is one extra request
- C) The raw result is gone; pairing clearing with the memory tool lets the agent save key facts before clearing
- D) Clearing removes the model's own earlier reasoning too, so the agent restarts the audit from the beginning

### Answer

C

### Why

Cleared results are replaced with placeholder text, so a detail kept only in
the tool result is no longer in context. Combined with the memory tool,
Claude gets an automatic warning as context nears the clearing threshold and
can write essential findings to memory files, then look them up on demand.

### Why not

- A) Clearing follows its trigger and `keep` rules; it does not track which
  results were referenced.
- B) Nothing re-inserts a cleared result; the agent would have to fetch it
  again.
- D) Tool result clearing targets tool results (and optionally tool
  inputs), not the model's text.

## agentic-engineering-L3-03-long-horizon-state-q05

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q05
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: debug-snippet
difficulty: 3
tags: [memory-tool, path-traversal, handler-security]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
last-verified: 2026-09-26
status: verified
```

### Stem

This memory-tool handler passed its tests. A red-team prompt makes the
model call `view` with `/memories/../../secrets.env`. What is the flaw?

### Code

```python
ROOT = "/srv/app/memories"

def handle_view(path: str) -> str:
    if not path.startswith("/memories"):
        return "Error: path must be under /memories"
    real = ROOT + path.removeprefix("/memories")
    with open(real) as f:
        return f.read()
```

### Options

- A) `removeprefix` fails on paths that contain a second `/memories`, so nested directories resolve to the wrong file
- B) The handler must reject every `view` of a directory, since the memory tool only defines commands on single files
- C) Reading files is the model's job, so the handler should return the path and let the model open the file itself
- D) A prefix check on the raw string passes `..` segments; resolve to a canonical path and verify it stays in ROOT

### Answer

D

### Why

Because the memory tool is client-side, your handler executes every file
operation the model requests. The docs warn that `/memories/../../secrets.env`
escapes the directory and list the fix: resolve paths to canonical form (for
example `Path.resolve()` with `relative_to()`) and verify they remain inside
the memory directory.

### Why not

- A) Repeated segment names are not the escape route; `..` is.
- B) `view` works on directories as well as files.
- C) The model never touches the filesystem; the application executes each
  memory command.

## agentic-engineering-L3-03-long-horizon-state-q06

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q06
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: predict-output
difficulty: 3
tags: [memory-tool, path-traversal, pathlib]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool
last-verified: 2026-09-26
status: verified
```

### Stem

The fixed handler resolves each path and checks containment. What does it
print?

### Code

```python
from pathlib import Path

ROOT = Path("/srv/app/memories").resolve()

def resolve(p):
    rel = p.removeprefix("/memories").lstrip("/")
    target = (ROOT / rel).resolve()
    target.relative_to(ROOT)          # raises ValueError if outside ROOT
    return target

for p in ["/memories/notes.md", "/memories/../../secrets.env", "/memories/a/../b.md"]:
    try:
        print("ok ", resolve(p))
    except ValueError:
        print("deny", p)
```

### Answer

```text
ok  /srv/app/memories/notes.md
deny /memories/../../secrets.env
ok  /srv/app/memories/b.md
```

### Why

Resolution collapses `..` before the containment check, so the check judges
where the path really lands. The traversal attempt resolves outside ROOT and
is denied, while `a/../b.md` harmlessly resolves back inside it. Checking the
string instead would wrongly reject the third path or accept the second.

### Verified-output

```text
ok  /srv/app/memories/notes.md
deny /memories/../../secrets.env
ok  /srv/app/memories/b.md
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-03-long-horizon-state-q07

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q07
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: mcq
difficulty: 4
tags: [compaction, summary-prompt, recall-precision]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

You are writing a custom compaction prompt and testing it on complex agent
traces. In what order does Anthropic recommend tuning it?

### Options

- A) Maximize recall first so every relevant detail survives, then improve precision by cutting what is superfluous
- B) Maximize precision first so the summary stays short, then add back details whenever a later step goes wrong
- C) Tune only for brevity, because a shorter summary always leaves more room for work after each compaction
- D) Tune for readability by humans first, because a summary people can follow is one the model can follow too

### Answer

A

### Why

The post warns that overly aggressive compaction loses subtle context whose
importance only shows up later. Its advice is to start by maximizing recall
so the prompt captures every relevant piece of the trace, then iterate on
precision by eliminating superfluous content.

### Why not

- B) Starting from precision bakes in exactly the losses the post warns
  about.
- C) Brevity without recall trades a little space for broken continuity.
- D) Human readability is not the criterion; preserving what the agent
  needs next is.

## agentic-engineering-L3-03-long-horizon-state-q08

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q08
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: what-breaks
difficulty: 4
tags: [compaction-threshold, usage-fields, prompt-caching]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A custom harness should compact at 150k tokens. What goes wrong once prompt
caching is on?

### Scenario

After each response the harness checks
`if usage.input_tokens > 150_000: compact()`. The agent caches its growing
history with a breakpoint on the last block of every request.

### Options

- A) Compaction runs on every turn, since cached tokens are counted twice in `input_tokens` once the breakpoint moves
- B) It never compacts, since `input_tokens` counts only tokens after the last breakpoint and stays small
- C) Compaction runs too early, since `input_tokens` also includes the model's output tokens from the turn before
- D) The request fails at 150k, since caching lowers the context limit to the size of the uncached input tokens

### Answer

B

### Why

With caching, `input_tokens` is only the uncached tail after the last
breakpoint; the total is `cache_read_input_tokens +
cache_creation_input_tokens + input_tokens`. The SDK's own compaction sums
input, both cache fields and output for its threshold check. Checking one
field lets the real context grow until it hits the window.

### Why not

- A) Cached tokens appear in the cache fields, not twice in `input_tokens`.
- C) Output tokens are reported separately in `output_tokens`.
- D) Caching changes billing and latency, not the context window size.

## agentic-engineering-L3-03-long-horizon-state-q09

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q09
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: mcq
difficulty: 3
tags: [tool-result-clearing, placeholder, clear-tool-inputs]
source: https://platform.claude.com/docs/en/build-with-claude/context-editing
last-verified: 2026-09-26
status: verified
```

### Stem

With default settings, what does the model see where an old `read_file`
exchange used to be after tool result clearing runs?

### Options

- A) Nothing at all, since the API deletes both the tool call and its result so the history looks untouched
- B) A short model-written summary of the file, since clearing compacts each old result instead of removing it
- C) Its original tool call, with the result replaced by placeholder text saying the content was removed
- D) The first and last lines of the result, since clearing truncates long results rather than removing them

### Answer

C

### Why

By default only tool results are cleared: each is replaced with placeholder
text that tells Claude it was removed, and Claude's original tool calls stay
visible. Setting `clear_tool_inputs: true` also clears the call parameters.
The model therefore knows what it did and can fetch the content again.

### Why not

- A) Calls are kept by default; removing them is opt-in.
- B) Summarizing is compaction, a different mechanism.
- D) Clearing replaces the result; it does not truncate it.

## agentic-engineering-L3-03-long-horizon-state-q10

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q10
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: mcq
difficulty: 3
tags: [context-editing, server-side, client-history]
source: https://platform.claude.com/docs/en/build-with-claude/context-editing
last-verified: 2026-09-26
status: verified
```

### Stem

After enabling server-side context editing, a developer writes code to
mirror each edit into the locally stored history. What does the doc say?

### Options

- A) Required, since the next request fails validation if the client resends results the server cleared
- B) Required, since the server stores the edited history and bills for any cleared content that is resent
- C) Optional, since the server keeps edited copies and merges them when a longer history arrives again
- D) Unneeded: edits apply server-side before the prompt reaches Claude, and the client keeps full history

### Answer

D

### Why

Context editing is applied server-side before the prompt reaches Claude. The
client keeps the full, unmodified conversation and sends it as usual; the
doc says there is no need to sync client state with the edited version.

### Why not

- A) Resending the full history is the expected pattern.
- B) The server does not store your conversation between requests.
- C) Nothing is merged; each request is edited as it arrives.

## agentic-engineering-L3-03-long-horizon-state-q11

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q11
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: order-steps
difficulty: 3
tags: [client-side-compaction, summary, context-replacement]
source: https://platform.claude.com/docs/en/build-with-claude/context-editing
last-verified: 2026-09-26
status: verified
```

### Stem

Order what the SDK's client-side compaction does once a response pushes the
conversation past its threshold.

### Steps

- A) The conversation resumes from the summary
- B) The SDK sums input, cache and output tokens and finds the threshold exceeded
- C) The SDK replaces the entire message history with the summary
- D) A summary prompt is injected as a user turn and Claude writes a summary in `<summary>` tags

### Answer

B, D, C, A

### Why

The SDK checks usage after each response, asks the model for a structured
summary, swaps the whole history for it, and continues. Everything the next
turn knows is whatever the summary kept, which is why the summary prompt
deserves tuning.

## agentic-engineering-L3-03-long-horizon-state-q12

```yaml
id: agentic-engineering-L3-03-long-horizon-state-q12
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-03-long-horizon-state
format: what-breaks
difficulty: 4
tags: [compaction, lost-constraints, structured-notes]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks after the third compaction, and what is the durable fix?

### Scenario

Early in a long data-cleanup run the user says once, in passing, "never
touch the `legacy_billing` table". The run compacts three times. After the
third summary the agent drops rows from `legacy_billing`.

### Options

- A) A one-off constraint was lost in summarization; write constraints to a notes file the agent rereads
- B) Compaction reorders messages, so the constraint was applied to the table that the user named later
- C) The constraint was kept but ignored, since summaries are marked low priority in the model's context
- D) The agent ran out of output tokens, so it skipped the check it normally does before any delete runs

### Answer

A

### Why

The post warns that aggressive compaction can drop subtle but critical
context whose importance only shows up later. Structured note-taking
persists such facts outside the window and pulls them back in after each
reset, so they do not depend on each summary choosing to keep them.

### Why not

- B) Compaction summarizes; it does not reorder facts onto other tables.
- C) Summaries sit in context like any other text; there is no priority
  flag.
- D) Output length has nothing to do with a constraint vanishing after
  summaries.
