---
lesson: agentic-engineering-L4-01-multi-agent-orchestration
title: Multi-agent orchestration
skill: agentic-engineering
track: agent-architecture
level: L4
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L4-01-multi-agent-orchestration-q01

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q01
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: mcq
difficulty: 4
tags: [token-budget, parallel-context, multi-agent]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

Anthropic's analysis of its research system asks why the multi-agent
version beat a single agent. Which factor did it find explained most of the
performance variance?

### Options

- A) The number of distinct tools available, since more tools let each subagent reach sources the lead cannot
- B) Token usage, since separate context windows let the system spend enough tokens on the problem
- C) The choice of prompt format, since XML-tagged task descriptions made subagents follow them better
- D) Response latency, since faster parallel agents get more turns within the same wall-clock deadline

### Answer

B

### Why

The post reports that token usage by itself explained most of the variance
in its browsing evaluation, with tool-call count and model choice as the
other factors. Distributing work across agents with separate context
windows adds capacity for parallel reasoning; the same fact explains the
cost, since multi-agent runs use far more tokens than chat.

### Why not

- A) Tool count was not among the explanatory factors named.
- C) Prompt format was not analyzed as a variance factor.
- D) Parallelism cut wall-clock time, but latency was not the explanatory
  factor.

## agentic-engineering-L4-01-multi-agent-orchestration-q02

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q02
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: debug-snippet
difficulty: 4
tags: [delegation, task-descriptions, duplicate-work]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

The lead agent's delegation step below produces three subagents that run
nearly identical searches and leave gaps. What is the flaw?

### Code

```python
topic = "the semiconductor shortage"
tasks = [f"Research {topic}." for _ in range(3)]
results = await asyncio.gather(*(spawn_subagent(t) for t in tasks))
```

### Options

- A) Three subagents are too many for one topic, since the post caps research at one subagent per query
- B) `asyncio.gather` runs subagents on one thread, so they cannot search in parallel and repeat work
- C) Each task lacks an objective, output format, tool guidance and boundaries, so their work overlaps
- D) The subagents should share one context window, so each can see what the others have searched

### Answer

C

### Why

The post says each subagent needs an objective, an output format, guidance
on tools and sources, and clear task boundaries. Its example is this exact
vague brief: subagents misread it and duplicated each other, with one on
the 2021 automotive crisis and two on current supply chains.

### Why not

- A) The post's scaling rules allow several subagents for comparisons and
  more for complex research.
- B) `gather` runs coroutines concurrently; the duplication comes from the
  identical instructions.
- D) Separate context windows are the point of the design.

## agentic-engineering-L4-01-multi-agent-orchestration-q03

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q03
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: mcq
difficulty: 4
tags: [fit, shared-context, coordination]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

A team proposes splitting a refactor of one tightly coupled module across
five parallel coding subagents. What does the post say about this kind of
task?

### Options

- A) A strong fit, since coding tasks parallelize more cleanly than research does in practice
- B) A strong fit, as long as each subagent runs a larger model than the one the lead agent uses
- C) A fit only when done asynchronously, since async subagents coordinate with each other easily
- D) A poor fit today, since it needs shared context and has many dependencies between the agents

### Answer

D

### Why

The post says domains where all agents must share the same context or that
involve many dependencies between agents are not a good fit for multi-agent
systems today; most coding tasks have fewer truly parallelizable parts than
research, and agents are not yet good at coordinating in real time.

### Why not

- A) The post states the opposite about coding versus research.
- B) Model size does not remove the dependency problem.
- C) The post lists async execution as adding coordination challenges.

## agentic-engineering-L4-01-multi-agent-orchestration-q04

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q04
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: what-breaks
difficulty: 4
tags: [synchronous-execution, bottlenecks, steering]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

What limits this orchestrator, according to the post's own description of
its research system?

### Scenario

The lead agent spawns a batch of subagents and waits for all of them to
return before it does anything else. One subagent is stuck paging through a
slow archive for 20 minutes.

### Options

- A) The whole run waits on the slowest subagent, and the lead can neither steer it nor let the others coordinate
- B) The fast subagents are cancelled once they finish, since a synchronous batch keeps only the last result
- C) The stuck subagent's tokens are billed twice, since the lead re-sends its context while it waits for it
- D) The lead's context overflows, since each finished subagent streams its full transcript while it waits

### Answer

A

### Why

The post says its lead agents execute subagents synchronously, which
simplifies coordination but creates bottlenecks: the lead cannot steer
subagents, subagents cannot coordinate, and the system can be blocked
waiting on one subagent. Asynchronous execution would help but adds result
coordination, state consistency and error propagation problems.

### Why not

- B) Finished results are kept; they just sit unused while the batch waits.
- C) Waiting does not re-send context or double billing.
- D) Subagents return condensed results, not streamed transcripts.

## agentic-engineering-L4-01-multi-agent-orchestration-q05

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q05
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: mcq
difficulty: 4
tags: [artifacts, references, information-loss]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

A code-generation subagent's 3,000-line output reaches the user only after
the lead agent rewrites it into its final answer, and details get lost.
What does the post recommend?

### Options

- A) Have the lead agent quote the subagent output verbatim, so its final answer keeps every original detail
- B) Have subagents store work in an external artifact and return a lightweight reference to the lead agent
- C) Give the lead agent a bigger context window, so the full output can pass through without any compression
- D) Merge that subagent into the lead agent, since specialized agents cannot produce outputs for end users

### Answer

B

### Why

The post suggests artifact systems where subagents call tools to store
their work externally and pass lightweight references back, so outputs
persist independently. This prevents information loss across stages and
avoids the token overhead of copying large outputs through conversation
history.

### Why not

- A) Copying everything through the lead costs tokens and still risks loss.
- C) A bigger window treats the symptom; the post routes the output around
  the coordinator.
- D) The post says specialized agents often produce better outputs than a
  general coordinator.

## agentic-engineering-L4-01-multi-agent-orchestration-q06

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q06
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: predict-output
difficulty: 3
tags: [parallelization, wall-clock, subagents]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

Three subagents take 2, 9 and 3 time units. The script times them run one
after another, then in parallel. What does it print?

### Code

```python
import asyncio, time

async def subagent(name, seconds):
    await asyncio.sleep(seconds / 10)      # 1 "minute" of search = 0.1 s here
    return name

async def main():
    work = {"filings": 2, "news": 9, "patents": 3}
    t = time.perf_counter()
    for n, s in work.items():
        await subagent(n, s)
    seq = time.perf_counter() - t
    t = time.perf_counter()
    await asyncio.gather(*(subagent(n, s) for n, s in work.items()))
    par = time.perf_counter() - t
    print(round(seq * 10), round(par * 10))

asyncio.run(main())
```

### Answer

`14 9`

### Why

Sequential runs cost the sum; parallel runs cost the slowest branch. The
post reports that spinning up subagents in parallel instead of serially,
plus parallel tool calls inside each subagent, cut research time sharply
on complex queries. The slowest branch still bounds the batch, which is
the synchronous-execution bottleneck.

### Verified-output

```text
14 9
```

docker python:3.12 (Python 3.12.14), 3 runs identical

## agentic-engineering-L4-01-multi-agent-orchestration-q07

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q07
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: what-breaks
difficulty: 5
tags: [deployments, long-running-agents, versioning]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong with this release process, and what does the post use
instead?

### Scenario

A team ships a new version of its agent's prompts and tool code by
restarting every worker at once. At any moment dozens of research runs are
mid-flight, some an hour into their work.

### Options

- A) Nothing, since an agent's state lives in its context window and so it survives any restart of the worker
- B) Only new runs change, since in-flight runs keep the old prompts cached until they finish on their own
- C) In-flight agents break; the post shifts traffic gradually with old and new versions running side by side
- D) The new version cannot load, since agent code cannot be deployed while any subagent is still running

### Answer

C

### Why

The post describes agents as highly stateful webs of prompts, tools and
execution logic that may be anywhere in their process at deploy time. It
uses rainbow deployments, gradually shifting traffic from old to new
versions while keeping both running, so updates do not break running
agents.

### Why not

- A) Context lives in the running process; a restart without a resume
  point loses the run.
- B) Restarting all workers does not preserve old versions for in-flight
  runs.
- D) Nothing blocks the deploy; the damage is to runs already in progress.

## agentic-engineering-L4-01-multi-agent-orchestration-q08

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q08
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: mcq
difficulty: 4
tags: [effort-scaling, prompting, overinvestment]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

Early versions of the research system spawned dozens of subagents for a
simple fact lookup. What fix does the post describe?

### Options

- A) A hard cap in code of one subagent per query, lifted only when the user explicitly asks for a deep search
- B) A classifier model placed before the lead agent that rejects any query it judges too simple for research
- C) A penalty on token usage in the lead agent's reward, so that it learns to spawn fewer subagents over time
- D) Explicit scaling rules in the prompt that match the number of agents and tool calls to query complexity

### Answer

D

### Why

Agents struggle to judge appropriate effort, so the team embedded scaling
rules in the prompts: simple fact-finding needs one agent with a few tool
calls, comparisons a handful of subagents, complex research more with
clearly divided responsibilities. Prompting was the primary lever for such
coordination failures.

### Why not

- A) A fixed cap would also cripple the complex queries the system exists
  for.
- B) No pre-classifier is described.
- C) The post describes prompt changes, not training the lead agent.

## agentic-engineering-L4-01-multi-agent-orchestration-q09

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q09
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: debug-snippet
difficulty: 4
tags: [context-isolation, subagent-results, compression]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

After adding subagents, the lead agent degrades sharply on long tasks.
What is wrong with the handoff?

### Code

```python
async def delegate(task):
    run = await spawn_subagent(task)
    # hand everything back so the lead has full detail
    return "\n".join(msg.text for msg in run.transcript)   # ~40k tokens each
```

### Options

- A) It returns the whole transcript; subagents should return a condensed, distilled summary of their work
- B) It joins messages with newlines, so the lead cannot tell where one subagent message ends and one starts
- C) It awaits each subagent, so the lead's context stays open and slowly collects the subagent's messages
- D) It drops the subagent's tool calls, since only the text messages are kept and the calls are needed too

### Answer

A

### Why

Sub-agent architectures work because each subagent explores in its own
clean window, possibly using tens of thousands of tokens, and returns only a
condensed summary, often 1,000 to 2,000 tokens. Pouring whole transcripts
back into the lead recreates the context pollution the split was meant to
avoid.

### Why not

- B) Separator choice is not what degrades the lead.
- C) Awaiting a result does not stream the subagent's messages into the
  lead.
- D) Adding tool calls would make the handoff even larger.

## agentic-engineering-L4-01-multi-agent-orchestration-q10

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q10
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: mcq
difficulty: 4
tags: [durable-execution, error-recovery, checkpoints]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

A search API times out 40 minutes into a research run. How does the post
say production agents should handle errors like this?

### Options

- A) Restart the run from the beginning, since a clean restart is the only way to guarantee a consistent state
- B) Resume from where the error occurred, tell the agent the tool is failing, and back it with retries
- C) Fail the run and return the partial results, since agents cannot adapt once one of their tools fails
- D) Hide the failure from the agent and retry silently forever, since error messages derail its planning

### Answer

B

### Why

The post says restarts are expensive and frustrating, so the team built
systems that resume from where the agent was when errors occurred. It also
lets the model know when a tool is failing so it can adapt, combined with
deterministic safeguards such as retry logic and regular checkpoints.

### Why not

- A) The post rejects restart-from-scratch for long-running agents.
- C) The post found agents adapt well when told a tool is failing.
- D) Hiding failures removes the signal the agent uses to adapt.

## agentic-engineering-L4-01-multi-agent-orchestration-q11

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q11
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: order-steps
difficulty: 4
tags: [orchestrator-workers, research-flow, citations]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

Order the research system's workflow as the post describes it.

### Steps

- A) A citation agent attributes each claim in the report to a specific source location
- B) The lead agent plans its approach and saves the plan to memory
- C) The lead agent synthesizes findings and decides whether more research is needed
- D) Subagents search in parallel, evaluate results and return findings
- E) The lead agent creates subagents with specific research tasks

### Answer

B, E, D, C, A

### Why

The lead persists its plan first, because long runs can exceed the context
window and the plan must survive truncation. It then delegates, gathers,
and loops until it has enough, and only then hands the report and sources
to a citation agent.

## agentic-engineering-L4-01-multi-agent-orchestration-q12

```yaml
id: agentic-engineering-L4-01-multi-agent-orchestration-q12
skill: agentic-engineering
level: L4
lesson: agentic-engineering-L4-01-multi-agent-orchestration
format: debug-snippet
difficulty: 5
tags: [plan-persistence, memory, context-limits]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

Long research runs start well but late subagents drift off the original
research questions. What does the lead agent's setup below get wrong?

### Code

```python
messages = [{"role": "user", "content": query}]
plan = await lead.think(messages, "Plan the research and list the questions.")
messages.append({"role": "assistant", "content": plan})   # plan lives only here
while not done:
    messages += await run_research_round(messages)        # grows past the window
```

### Options

- A) The plan should be regenerated at every round, so that each round works from the latest findings only
- B) The plan should be given to subagents only, since the lead agent has no use for it after delegating
- C) The plan exists only in context; past the window limit it is truncated, so it belongs in external memory
- D) The plan should be written as a system prompt, since system prompts are exempt from context limits

### Answer

C

### Why

The post's lead agent saves its plan to memory because once the context
exceeds the window it is truncated, and the plan must be retained. When
limits approach, agents can also spawn fresh subagents and retrieve stored
context like the research plan instead of losing it.

### Why not

- A) Regenerating the plan each round loses the original questions, the
  drift being diagnosed.
- B) The lead needs the plan to judge whether research is complete.
- D) System prompts count toward the context window like any other tokens.
