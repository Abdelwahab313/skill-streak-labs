---
lesson: agentic-engineering-L1-04-agent-loop-basics
title: The agent loop
skill: agentic-engineering
track: agent-architecture
level: L1
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L1-04-agent-loop-basics-q01

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q01
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: mcq
difficulty: 1
tags: [agents-vs-workflows, definitions]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

"Building effective agents" separates *workflows* from *agents*. What is
the distinguishing property of an agent?

### Options

- A) It uses more than one model, with at least one model reviewing what another model produced
- B) It runs on a schedule without any human in the loop, while a workflow is started by a person
- C) It calls at least one external tool, while a workflow is limited to plain text generation only
- D) The model directs its own process and tool use, rather than following a predefined code path

### Answer

D

### Why

The article defines workflows as LLMs and tools orchestrated through
predefined code paths, and agents as systems where the LLM dynamically
directs its own process and tool usage. Tools, multiple models, and
automation can appear in either; who decides the next step is the
difference.

### Why not

- A) Multiple models is the evaluator-optimizer workflow, which is still a
  fixed code path.
- B) Scheduling and human involvement are deployment choices, not the
  definition.
- C) Workflows routinely call tools; the path is just fixed in code.

## agentic-engineering-L1-04-agent-loop-basics-q02

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q02
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: predict-output
difficulty: 2
tags: [agent-loop, stop-reason, termination]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works
last-verified: 2026-09-26
status: verified
```

### Stem

`call_model` replays three scripted responses. What does the loop print:
the number of model calls, then the number of tool executions?

### Code

```python
scripted = [
    {"stop_reason": "tool_use", "calls": ["search"]},
    {"stop_reason": "tool_use", "calls": ["fetch", "fetch"]},
    {"stop_reason": "end_turn", "calls": []},
]

def call_model(turn):
    return scripted[turn]

executed = 0
turn = 0
resp = call_model(turn)
while resp["stop_reason"] == "tool_use":
    executed += len(resp["calls"])
    turn += 1
    resp = call_model(turn)
print(turn + 1, executed)
```

### Answer

`3 3`

### Why

The loop keeps going while the stop reason is `tool_use`: the first
response triggers 1 execution, the second triggers 2 (a parallel pair), and
the third is `end_turn`, which exits. Three model calls, three tool
executions; one model turn can carry several tool calls, so the two counts
are not the same thing.

### Verified-output

```text
3 3
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L1-04-agent-loop-basics-q03

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q03
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: predict-output
difficulty: 2
tags: [agent-loop, stop-reason, truncation]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The scripted stop reasons simulate one run. What does this print?

### Code

```python
scripted = ["tool_use", "max_tokens", "tool_use", "end_turn"]
turn = 0
while scripted[turn] == "tool_use":
    turn += 1
print(turn, scripted[turn])
```

### Answer

`1 max_tokens`

### Why

A `while stop_reason == "tool_use"` loop exits on any other stop reason, not
only on `end_turn`. Here it stops at the truncated `max_tokens` response, so
code that treats "loop exited" as "task finished" would ship a cut-off
answer. The docs list `end_turn`, `max_tokens`, `stop_sequence` and
`refusal` as exits your application must handle distinctly.

### Verified-output

```text
1 max_tokens
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L1-04-agent-loop-basics-q04

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q04
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: debug-snippet
difficulty: 2
tags: [stopping-conditions, max-iterations]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A research agent occasionally runs for hours and burns its budget. What is
missing from its loop?

### Code

```python
resp = call_model(messages)
while resp.stop_reason == "tool_use":
    messages += [assistant_turn(resp), tool_results(resp)]
    resp = call_model(messages)
return resp
```

### Options

- A) A `sleep()` between iterations, so the API's rate limiter can pace the agent and stop it for you
- B) A stopping condition such as a maximum iteration count or budget, checked on every pass of the loop
- C) A check that `resp.stop_reason == "end_turn"`, since `end_turn` is what the model sends when it is stuck
- D) A larger `max_tokens`, so each response contains more tool calls and the loop needs fewer iterations

### Answer

B

### Why

The loop's only exit is the model choosing to stop calling tools. The
article recommends including stopping conditions, such as a maximum number
of iterations, to maintain control; a cost or wall-clock budget does the
same job. The cap is what turns "the model keeps searching" into a bounded
failure.

### Why not

- A) Sleeping slows the runaway down but never ends it.
- C) `end_turn` means the model finished; it is not a "stuck" signal, and
  the loop already exits on it.
- D) Bigger responses do not bound how many turns the model decides to
  take.

## agentic-engineering-L1-04-agent-loop-basics-q05

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q05
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: mcq
difficulty: 2
tags: [react, reasoning-and-acting]
source: https://arxiv.org/abs/2210.03629
last-verified: 2026-09-26
status: verified
```

### Stem

What does the ReAct pattern (Yao et al.) add over plain chain-of-thought
prompting?

### Options

- A) It interleaves reasoning traces with actions such as lookups, so reasoning can use fetched facts
- B) It trains a separate reward model that scores each reasoning step before the next one is generated
- C) It removes the reasoning text entirely and has the model emit only actions, to cut token costs
- D) It runs many chains of thought in parallel and keeps whichever answer appears most often overall

### Answer

A

### Why

ReAct generates reasoning traces and task-specific actions in an
interleaved manner: thoughts plan the next action, and actions (a simple
Wikipedia API in the paper) bring in external information. The paper
positions this against the hallucination and error propagation of
chain-of-thought that reasons only from internal knowledge.

### Why not

- B) Step-level reward models are a different line of work; ReAct is a
  prompting pattern.
- C) Keeping the reasoning is the point; it is what tracks and adjusts the
  plan.
- D) That describes self-consistency voting, not interleaved acting.

## agentic-engineering-L1-04-agent-loop-basics-q06

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q06
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: mcq
difficulty: 2
tags: [verification, feedback, agent-loop]
source: https://claude.com/blog/building-agents-with-the-claude-agent-sdk
last-verified: 2026-09-26
status: verified
```

### Stem

The Agent SDK article frames the loop as gather context, take action,
verify work, repeat. Which verification approach does it call the best
form of feedback?

### Options

- A) Asking a second model to grade the output against fuzzy criteria, since model judges handle nuance well
- B) Asking the same agent to re-read its own output once more and state how confident it is in the result
- C) Clearly defined rules for the output, with feedback saying which rules failed and why they failed
- D) Showing the final output to the end user and treating silence afterwards as implicit acceptance

### Answer

C

### Why

The article names rule-based feedback as the best form: concrete rules
(a linter, a test, a schema) produce a specific signal the agent can act on.
Visual feedback and LLM-as-judge are listed too, with the judge described
as less robust and slower.

### Why not

- A) LLM-as-judge is useful for fuzzy criteria but is the least robust of
  the three.
- B) Self-reported confidence is not a check against anything external.
- D) Silence is not verification; the loop needs a signal it can read.

## agentic-engineering-L1-04-agent-loop-basics-q07

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q07
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: order-steps
difficulty: 1
tags: [agent-loop, client-tools]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works
last-verified: 2026-09-26
status: verified
```

### Stem

Order the canonical client-side agent loop as the tool-use docs describe
it.

### Steps

- A) Execute each tool and format the outputs as `tool_result` blocks
- B) Send a request with the `tools` array and the user message
- C) Repeat from the model's response while `stop_reason` is `"tool_use"`
- D) The model responds with `stop_reason: "tool_use"` and `tool_use` blocks
- E) Send a new request: prior messages, the assistant turn, and the results

### Answer

B, D, A, E, C

### Why

The model cannot run your code, so every tool call is a round trip: ask,
execute, report back, continue. The loop is keyed on `stop_reason` and
exits on any value other than `"tool_use"`, which your application then
handles.

## agentic-engineering-L1-04-agent-loop-basics-q08

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q08
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: what-breaks
difficulty: 2
tags: [pause-turn, server-tools]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works
last-verified: 2026-09-26
status: verified
```

### Stem

A research feature uses only server-side search tools. What goes wrong with
this handling?

### Scenario

The client treats any response whose `stop_reason` is not `"tool_use"` as
the final answer and shows it to the user. Long searches sometimes return
`stop_reason: "pause_turn"`.

### Options

- A) Nothing: `pause_turn` is only a hint that the model paused for effect before writing its conclusion
- B) Users get unfinished work: the server-side loop hit its iteration cap and must be resent to continue
- C) The request is charged twice, because a paused turn is billed again once the client acknowledges it
- D) The conversation is locked until the client sends an explicit resume call to a separate endpoint

### Answer

B

### Why

Server tools run their own loop with an iteration limit; if the model is
still working when it hits the cap, the response ends with `pause_turn`.
The docs say a paused turn means the work is not finished: resend the
conversation, including the paused response, so the model continues.

### Why not

- A) `pause_turn` is a control signal, not style.
- C) Continuing costs the tokens of the follow-up request; there is no
  double charge for the pause itself.
- D) There is no resume endpoint; continuation is an ordinary request.

## agentic-engineering-L1-04-agent-loop-basics-q09

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q09
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: debug-snippet
difficulty: 2
tags: [message-history, tool-result-pairing]
source: https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
last-verified: 2026-09-26
status: verified
```

### Stem

The second request in this loop is rejected. What is the bug?

### Code

```python
resp = client.messages.create(model=MODEL, max_tokens=1024,
                              tools=tools, messages=messages)
while resp.stop_reason == "tool_use":
    results = [run(b) for b in resp.content if b.type == "tool_use"]
    messages.append({"role": "user", "content": results})
    resp = client.messages.create(model=MODEL, max_tokens=1024,
                                  tools=tools, messages=messages)
```

### Options

- A) `tools` must be omitted from follow-up requests, because the model already knows the tools from turn one
- B) The results need `role: "tool"`, since the Messages API expects a dedicated role for all tool output
- C) `run()` must return plain strings; `tool_result` blocks are only accepted inside the assistant message
- D) The assistant's response is never appended, so each `tool_result` has no `tool_use` block before it

### Answer

D

### Why

Tool results must immediately follow the assistant message containing the
matching `tool_use` blocks. Because the loop appends only the results, the
history has a user turn answering calls that do not exist in it. The fix is
to append `{"role": "assistant", "content": resp.content}` first.

### Why not

- A) Requests are stateless; the `tools` array must be sent every time.
- B) The Messages API puts tool results in the `user` role; a `tool` role
  is another vendor's convention.
- C) `tool_result` blocks belong in the user message, not the assistant
  one.

## agentic-engineering-L1-04-agent-loop-basics-q10

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q10
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: mcq
difficulty: 2
tags: [start-simple, agents-vs-workflows]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A team's task is always the same three steps: extract fields from an
invoice, validate them, write a summary. They plan an autonomous agent.
What does "Building effective agents" advise?

### Options

- A) Start with the simplest solution, such as a fixed prompt chain, and add agency only if it falls short
- B) Build the agent, because agents are strictly more capable and cost the same as a fixed workflow
- C) Build the agent now and remove tools later, since agents are easier to simplify than to extend
- D) Use a multi-agent system with one agent per step, since each specialist beats a generalist model

### Answer

A

### Why

The article's advice is to find the simplest solution and add complexity
only when needed; agentic systems trade latency and cost for task
performance. A task that decomposes into fixed subtasks is its example of
where prompt chaining fits.

### Why not

- B) Agents are not free: they spend more latency and tokens, and their
  errors compound.
- C) Simplifying later is the costlier direction once behavior depends on
  autonomy.
- D) Adding agents multiplies cost and coordination without a need for
  dynamic decisions.

## agentic-engineering-L1-04-agent-loop-basics-q11

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q11
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: mcq
difficulty: 2
tags: [reflexion, self-reflection, memory]
source: https://arxiv.org/abs/2303.11366
last-verified: 2026-09-26
status: verified
```

### Stem

Reflexion (Shinn et al.) improves an agent across repeated attempts at a
task. How does it do that without updating model weights?

### Options

- A) It fine-tunes a small adapter after each failed trial and then swaps that adapter in for the next run
- B) It retries the exact same prompt at a higher temperature until one attempt happens to succeed
- C) The agent writes verbal reflections on feedback into an episodic memory used in later trials
- D) It removes every failed trial from the history, so the model never sees its earlier mistakes

### Answer

C

### Why

Reflexion agents verbally reflect on task feedback (scalar or free-form,
external or self-generated) and keep that reflective text in an episodic
memory buffer that conditions the next attempt. The learning lives in
text in context, not in weights.

### Why not

- A) Adapters are weight updates, which is exactly what Reflexion avoids.
- B) Random retries carry no lesson forward.
- D) Hiding failures discards the signal Reflexion is built on.

## agentic-engineering-L1-04-agent-loop-basics-q12

```yaml
id: agentic-engineering-L1-04-agent-loop-basics-q12
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-04-agent-loop-basics
format: what-breaks
difficulty: 2
tags: [verification, coding-agents, done-criteria]
source: https://code.claude.com/docs/en/best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

What is the predictable failure of this setup?

### Scenario

A coding agent is asked to "implement a function that validates email
addresses". The repository has no tests, and the prompt names no example
inputs or command to run.

### Options

- A) The agent refuses to start, because agents require a test suite before they can edit any code
- B) The agent stops when the code looks done, so edge-case bugs wait for a human to notice them
- C) The agent loops forever, since it cannot tell whether its email validator is finished or not
- D) The agent rewrites the whole repository to add a test framework before touching the function

### Answer

B

### Why

The Claude Code guide says the agent stops when the work looks done;
without a check it can run, "looks done" is the only signal and you become
the verification loop. Giving it tests or example cases ("user@.com is
false") closes the loop so it can iterate until the check passes.

### Why not

- A) Agents do not require tests to start; they just lack a finish signal.
- C) The loop ends when the model decides it is done, which is the
  problem: it ends too early, not never.
- D) Nothing in the task asks for that; the realistic risk is under- not
  over-verification.
