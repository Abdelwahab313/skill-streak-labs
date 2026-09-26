---
lesson: agentic-engineering-L2-05-context-engineering
title: Context engineering for long tasks
skill: agentic-engineering
track: prompt-context
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-05-context-engineering-q01

```yaml
id: agentic-engineering-L2-05-context-engineering-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: mcq
difficulty: 2
tags: [context-engineering, definitions]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Anthropic describes context engineering as the evolution of prompt
engineering. What does it add to the job?

### Options

- A) Choosing the largest context window available, so the agent never has to leave information out
- B) Curating and maintaining the optimal set of tokens in context across every step of inference
- C) Writing the system prompt in a structured template language that the API compiles before use
- D) Fine-tuning the model on the agent's own transcripts so it stops needing instructions at all

### Answer

B

### Why

The post defines context engineering as the set of strategies for curating
and maintaining the optimal set of tokens during LLM inference. In a
multi-turn agent, the context is rebuilt every step from instructions,
tools, history and fetched data, so what to keep, load or drop is an
ongoing decision, not a one-time prompt.

### Why not

- A) A bigger window does not stop context rot; curation still matters.
- C) There is no compiled template language; prompts are text.
- D) Fine-tuning is a different lever and does not manage per-task
  context.

## agentic-engineering-L2-05-context-engineering-q02

```yaml
id: agentic-engineering-L2-05-context-engineering-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: mcq
difficulty: 3
tags: [system-prompt, altitude]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

One draft system prompt is 200 lines of if-then rules for every case;
another says only "Be helpful and use good judgment." What does the
context-engineering post recommend instead?

### Options

- A) The rules version, because explicit branching is the only reliable way to control an agent's behavior
- B) The short version, because models perform best with minimal instructions and maximal autonomy
- C) Both, placing the rules in the system prompt and the one-liner in each user message as a reminder
- D) A middle altitude: specific enough to guide behavior, flexible enough to give strong heuristics

### Answer

D

### Why

The post names two failure modes: brittle hardcoded if-then logic, which
breaks on cases nobody anticipated and is costly to maintain, and vague
high-level guidance that gives no concrete signal. The target is the "right
altitude" between them: clear direction plus heuristics the model can
apply to new situations.

### Why not

- A) Exhaustive rules are the brittle extreme the post warns about.
- B) Vague guidance is the other extreme; it assumes shared context the
  model does not have.
- C) Combining both extremes inherits both problems.

## agentic-engineering-L2-05-context-engineering-q03

```yaml
id: agentic-engineering-L2-05-context-engineering-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: predict-output
difficulty: 3
tags: [tool-result-clearing, compaction, off-by-one]
source: https://platform.claude.com/docs/en/build-with-claude/context-windows
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A harness clears old tool results to save context. An engineer sets
`keep_last=0` meaning "clear all of them". What does this print?

### Code

```python
def clear_old_tool_results(messages, keep_last):
    tool_idxs = [i for i, m in enumerate(messages) if m["kind"] == "tool_result"]
    for i in tool_idxs[:-keep_last]:
        messages[i] = {"kind": "tool_result", "content": "[cleared]"}
    return messages

msgs = [{"kind": k, "content": "..."} for k in
        ["user", "tool_use", "tool_result", "tool_use", "tool_result",
         "tool_use", "tool_result", "tool_use", "tool_result"]]
out = clear_old_tool_results(msgs, keep_last=0)
print(sum(1 for m in out if m["content"] == "[cleared]"))
```

### Answer

`0`

### Why

`tool_idxs[:-0]` is `tool_idxs[:0]`, an empty slice, so nothing is cleared
and all four results stay in context; with `keep_last=2` it clears two.
Tool result clearing is one of the context-editing strategies the docs list
for agentic workflows, and a silent no-op like this shows up only as slowly
worsening context rot.

### Verified-output

```text
0
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-05-context-engineering-q04

```yaml
id: agentic-engineering-L2-05-context-engineering-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: mcq
difficulty: 2
tags: [just-in-time-context, agentic-search]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A coding agent's harness pre-loads 300 source files into context "so the
agent has everything". What alternative does the post describe?

### Options

- A) Keep lightweight identifiers such as file paths and queries, and load data at runtime
- B) Pre-load the files as before, but compress each one to a one-line summary written by a model
- C) Pre-load only the 30 most recently edited files, since recency predicts which files matter
- D) Pre-load nothing and forbid file access, so the agent works only from the task description

### Answer

A

### Why

The post's "just-in-time" strategy has agents keep lightweight identifiers
(file paths, stored queries, web links) and use tools to load data into
context only when needed. The file system itself becomes the index, and
the context holds what the current step actually uses.

### Why not

- B) One-line summaries lose the detail the agent will need when it edits.
- C) Recency is a weak proxy, and it still front-loads context.
- D) Removing access leaves the agent guessing about code it cannot see.

## agentic-engineering-L2-05-context-engineering-q05

```yaml
id: agentic-engineering-L2-05-context-engineering-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: mcq
difficulty: 2
tags: [sub-agents, context-isolation]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A lead agent delegates a deep code search to a sub-agent that reads tens of
thousands of tokens. What should come back to the lead, per the post?

### Options

- A) The sub-agent's full transcript, so the lead can re-verify every file that it read
- B) Only a success flag, so the lead's context does not grow at all from the delegation
- C) A condensed, distilled summary of the work, often around 1,000 to 2,000 tokens long
- D) The raw contents of every file that matched, so the lead can do the analysis itself

### Answer

C

### Why

Sub-agent architectures work because each sub-agent explores in its own
clean context and returns a condensed, distilled summary (the post says
often 1,000–2,000 tokens). The lead keeps a small, high-signal context and
the detailed search stays isolated.

### Why not

- A) Returning the transcript imports exactly the bulk the delegation was
  meant to isolate.
- B) A bare flag loses the findings the lead needs to act on.
- D) Raw matches move the exploration cost back into the lead's context.

## agentic-engineering-L2-05-context-engineering-q06

```yaml
id: agentic-engineering-L2-05-context-engineering-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: debug-snippet
difficulty: 2
tags: [sub-agents, context-isolation, orchestration]
source: https://claude.com/blog/building-agents-with-the-claude-agent-sdk
last-verified: 2026-09-26
status: verified
```

### Stem

After adding a research sub-agent, the lead agent gets worse at the main
task within a few delegations. What is the defect?

### Code

```python
def delegate(question):
    sub = run_subagent(question, tools=SEARCH_TOOLS)
    return {"type": "tool_result", "tool_use_id": current_call_id,
            "content": json.dumps(sub.messages)}   # entire sub-agent history
```

### Options

- A) The sub-agent should share the lead's context window, so that both of them see exactly the same messages
- B) The whole sub-agent history is returned; return only the relevant excerpts or a distilled summary
- C) The result must be sent as a system message, since sub-agent output outranks normal tool output
- D) `json.dumps` escapes the text, and the model cannot read escaped content inside a tool result

### Answer

B

### Why

Sub-agents serve two purposes: parallelism and context isolation. The Agent
SDK article says they return only the relevant excerpts rather than the
full information set. Serializing the whole history into the lead's tool
result throws the isolation away.

### Why not

- A) Sharing one context removes the isolation that makes sub-agents
  useful.
- C) Sub-agent output is still tool output; promoting it adds trust, not
  focus.
- D) JSON text is readable to the model; the problem is volume.

## agentic-engineering-L2-05-context-engineering-q07

```yaml
id: agentic-engineering-L2-05-context-engineering-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: mcq
difficulty: 2
tags: [few-shot, examples, edge-cases]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

After each incident, a teammate adds another edge case to the agent's
examples; there are now 45. What does the post recommend for examples?

### Options

- A) Keep adding them, because every edge case listed is one the agent will now handle correctly
- B) Move them into a vector store and retrieve the three most similar ones for every single turn
- C) Replace them with rules, because examples teach format only and never teach any behavior
- D) Curate a small set of diverse, canonical examples that portray the expected behavior

### Answer

D

### Why

The post recommends diverse, canonical examples that effectively portray
expected behavior rather than stuffing a laundry list of edge cases into the
prompt. Examples work as "pictures" of the behavior; a long list costs
attention budget and invites imitation of quirks.

### Why not

- A) Each added example dilutes the others and spends context.
- B) Retrieval can help at scale, but the post's guidance is curation of
  canonical examples.
- C) Examples do steer behavior, not just format.

## agentic-engineering-L2-05-context-engineering-q08

```yaml
id: agentic-engineering-L2-05-context-engineering-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: what-breaks
difficulty: 3
tags: [compaction, state-loss]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks after the first compaction in this long coding session?

### Scenario

The agent has edited 14 files and relies on a specific test command. The
harness compacts with a generic "summarize the conversation" instruction,
and the summary mentions neither the modified files nor the command.

### Options

- A) The agent loses track of which files it changed and how to test, so work is repeated or unverified
- B) Nothing, because compaction keeps every tool result verbatim and only summarizes the surrounding chat text
- C) The session ends, because compaction deletes the task description along with the old turns
- D) The model refuses to continue, because a summary is treated as untrusted third-party content

### Answer

A

### Why

Compaction replaces history with a summary, so anything the summary omits
is gone for the model. The Claude Code guide suggests telling compaction
what to keep, for example "When compacting, always preserve the full list
of modified files and any test commands."

### Why not

- B) Compaction summarizes; it does not preserve tool output verbatim.
- C) The session continues; it just continues with less state.
- D) The summary is the harness's own content, not third-party input.

## agentic-engineering-L2-05-context-engineering-q09

```yaml
id: agentic-engineering-L2-05-context-engineering-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: debug-snippet
difficulty: 3
tags: [structured-note-taking, multi-window, state]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

A migration agent runs across many fresh context windows. Each new window
redoes finished work. What does the harness lack?

### Code

```python
for session in range(20):
    messages = [{"role": "user", "content": TASK_DESCRIPTION}]
    run_agent(messages, tools=FILE_AND_SHELL_TOOLS)
    # nothing is written outside the conversation
```

### Options

- A) A larger context window, so that a single session can hold the entire migration from start to end
- B) A higher temperature for later sessions, so the agent explores parts of the migration it skipped
- C) Durable state outside the context: progress notes, a tests file, git commits, read at session start
- D) A shorter task description, because long task descriptions push out earlier progress in each window

### Answer

C

### Why

State that lives only in the conversation dies with the window. The
prompting guide's multi-window advice is structured state (e.g. a
`tests.json`), freeform progress notes, and git as a log and checkpoint,
with each fresh window told to review them first. That is the post's
"structured note-taking" technique.

### Why not

- A) Bigger windows postpone the problem and still suffer context rot.
- B) Randomness does not recover lost progress.
- D) The task description is not what is missing; progress is.

## agentic-engineering-L2-05-context-engineering-q10

```yaml
id: agentic-engineering-L2-05-context-engineering-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: what-breaks
difficulty: 2
tags: [tool-sets, tool-overlap, selection]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

What is the predictable failure of this tool set?

### Scenario

An agent has `search_docs`, `find_docs`, `query_knowledge` and
`lookup_article`, all of which search the same wiki with slightly different
filters. Senior engineers on the team disagree about which to use when.

### Options

- A) The API rejects the request, because tools with similar descriptions are merged by the provider first
- B) The agent picks inconsistently among them; if humans cannot say which fits, the agent cannot either
- C) The agent calls all four every time, which is harmless because their results are identical
- D) Nothing, because more tools always give the agent more ways to succeed on any given task

### Answer

B

### Why

The post's heuristic: if a human engineer cannot definitively say which
tool to use in a situation, an agent cannot be expected to do better.
Bloated, overlapping tool sets create ambiguous decision points and spend
context on definitions; a minimal, distinct set is the fix.

### Why not

- A) The API does not merge or reject similar tools.
- C) The filters differ, so results differ, and four calls cost four
  times the context.
- D) "More tools is better" is the misconception the post argues against.

## agentic-engineering-L2-05-context-engineering-q11

```yaml
id: agentic-engineering-L2-05-context-engineering-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: predict-output
difficulty: 2
tags: [compaction, thresholds, token-budget]
source: https://platform.claude.com/docs/en/build-with-claude/compaction-threshold
last-verified: 2026-09-26
status: verified
```

### Stem

A harness compacts once usage passes 80% of a 200k-token window. What does
this print for the recorded per-turn usage?

### Code

```python
WINDOW = 200_000
THRESHOLD = 0.8 * WINDOW
usage = [60_000, 110_000, 150_000, 165_000, 190_000]
for turn, used in enumerate(usage, start=1):
    if used > THRESHOLD:
        print("compact at turn", turn)
        break
else:
    print("no compaction")
```

### Answer

`compact at turn 4`

### Why

The threshold is 160,000 tokens; turn 4 (165,000) is the first to exceed
it. The API's threshold compaction works the same way: it summarizes older
context once input tokens reach a `trigger` value you set below the window
limit, so the task continues on a compacted context instead of hitting the
limit.

### Verified-output

```text
compact at turn 4
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-05-context-engineering-q12

```yaml
id: agentic-engineering-L2-05-context-engineering-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-05-context-engineering
format: order-steps
difficulty: 2
tags: [multi-window, session-start, state-recovery]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Order the start of a fresh context window on a long task, following the
prompting guide's prescriptive session-start example.

### Steps

- A) Continue with the next item on the todo list
- B) Review `progress.txt`, `tests.json` and the git log
- C) Call `pwd` and confirm the working directory
- D) Run a fundamental integration test before new work

### Answer

C, B, D, A

### Why

The guide suggests being prescriptive about how a fresh window starts:
orient in the file system, recover state from the notes and git history,
then verify the existing work still passes before building on it. Starting
new features on a broken base compounds errors across windows.
