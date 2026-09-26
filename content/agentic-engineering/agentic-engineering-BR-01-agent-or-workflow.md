---
lesson: agentic-engineering-BR-01-agent-or-workflow
title: "Agent or workflow: defend it"
skill: agentic-engineering
track: agent-architecture
level: BR
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 10
updated: 2026-09-26
---

## agentic-engineering-BR-01-agent-or-workflow-q01

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q01
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: what-breaks
difficulty: 4
tags: [agents-vs-workflows, fixed-steps, cost]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A team built an autonomous agent for invoice intake: classify, extract
fields, post to the ledger, always in that order. It handles 50,000
invoices a day under a 3-second budget. What breaks first compared with a
workflow?

### Scenario

The agent decides its own tool calls each turn. Across runs it sometimes
re-extracts, sometimes skips classification, and averages several model
turns per invoice.

### Options

- A) Cost, latency and consistency: it pays for model-driven decisions on a fixed path a workflow would hardcode
- B) Accuracy on unusual invoices, since a workflow can adapt its steps to odd layouts while an agent cannot
- C) Throughput, since agents cannot run in parallel and so the queue grows every time volume goes up
- D) Security, since an agent that posts to the ledger bypasses the permissions a workflow would enforce

### Answer

A

### Why

Workflows run LLMs and tools through predefined code paths; agents direct
their own process. The post says agentic systems trade latency and cost for
performance, and workflows offer predictability for well-defined tasks.
With a fixed three-step path and a tight budget, model-chosen steps add
turns and variance without buying anything.

### Why not

- B) Adapting to unusual inputs is the agent's advantage, not the
  workflow's.
- C) Agent runs can be parallelized like any other job.
- D) Permissions depend on the tools' credentials, not on who sequences
  the calls.

### Probe

Five percent of invoices arrive as multi-document bundles whose steps
cannot be predicted. Does that justify the agent for all traffic?

## agentic-engineering-BR-01-agent-or-workflow-q02

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q02
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: mcq
difficulty: 4
tags: [prompt-chaining, gates, defend-choice]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

You split "draft a policy summary, then translate it into German" into two
chained calls with a check between them. A reviewer says one call would be
faster. Which argument best defends your choice?

### Options

- A) Two calls cost fewer tokens overall, since each prompt is shorter than the combined single prompt
- B) Each call gets an easier task, trading latency for accuracy, and the gate catches a bad draft early
- C) Chaining lets the model plan its own steps, so it can choose to skip translating when it is not needed
- D) A single call cannot produce two languages at once, since models answer in one language per response

### Answer

B

### Why

Prompt chaining fits tasks that decompose cleanly into fixed subtasks; the
post says its main goal is to trade latency for higher accuracy by making
each call an easier task, with programmatic gates on intermediate steps.
The reviewer is right about speed, which is exactly the cost you accepted.

### Why not

- A) Chaining usually adds tokens, since the second call re-reads the
  draft.
- C) Chains follow predefined paths; self-directed planning is what agents
  do.
- D) Models can write in several languages in one response.

### Probe

Latency now matters more than accuracy for this feature. Which part of your
defense collapses, and what would you keep?

## agentic-engineering-BR-01-agent-or-workflow-q03

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q03
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: what-breaks
difficulty: 5
tags: [routing, classification-accuracy, specialization]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A support system routes each message to one of three specialized prompts.
Where does routing fail under these constraints?

### Scenario

Categories are "billing", "account" and "technical". About a third of real
messages mix two of them ("my card was charged twice after the app
crashed"). The router picks exactly one category per message.

### Options

- A) Nowhere, since specialized prompts share the same model and can each answer any category equally well
- B) Latency, since a classification call before every answer doubles response time for all users alike
- C) Mixed messages get misrouted, since routing works when classes are distinct and reliably classified
- D) Cost, since the router must call all three specialized prompts to compare them before it can choose

### Answer

C

### Why

The post says routing works well for tasks with distinct categories that
are better handled separately and where classification can be handled
accurately. When a third of inputs span two classes, a single-label router
sends them to a prompt tuned for half the problem, and optimizing that
prompt cannot fix the other half.

### Why not

- A) Specialization is the point of routing; each prompt is tuned for its
  class.
- B) The extra call adds some latency, but it is not where quality breaks.
- D) A router calls one downstream prompt, not all of them.

### Probe

Would you fix this with multi-label routing, a fourth "mixed" route, or no
router at all? What does each cost?

## agentic-engineering-BR-01-agent-or-workflow-q04

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q04
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: mcq
difficulty: 4
tags: [agents, unpredictable-steps, decision-boundary]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

You defended a fixed workflow for a data-cleanup job. Which change in the
requirements would most clearly flip the decision to an agent?

### Options

- A) The job must now finish in half the time, so fewer model calls per record become the main goal
- B) Output must be byte-identical across reruns, so auditors can diff each run against the last
- C) Volume grows tenfold, so the same fixed steps now have to run across ten times as many records
- D) Sources vary so much that the number and order of steps can no longer be predicted in advance

### Answer

D

### Why

The post recommends agents for open-ended problems where it is hard or
impossible to predict the number of steps and a fixed path cannot be
hardcoded. Speed, reproducibility and volume all push toward workflows;
only unpredictable paths make model-driven control worth its cost.

### Why not

- A) Tighter time budgets favor fixed, cheaper paths.
- B) Reproducibility favors predefined code paths.
- C) More volume on the same steps is a scaling problem, not a control-flow
  one.

### Probe

Could you get most of the benefit with a workflow whose one step is an
agent? Where would you draw that boundary?

## agentic-engineering-BR-01-agent-or-workflow-q05

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q05
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: what-breaks
difficulty: 4
tags: [stopping-conditions, runaway-loops, control]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

You chose an agent for a flaky-test investigator. What breaks without the
control the post calls common for agents?

### Scenario

The agent loops until it believes the test is fixed. One test depends on a
third-party service that is down for the weekend. There is no iteration or
budget limit.

### Options

- A) The loop never ends: without a stopping condition such as a maximum iteration count, cost runs unbounded
- B) The agent exits after its first failed run, since agents stop as soon as a tool call returns an error
- C) The model refuses to continue after a while, since long loops trigger its safety refusal behavior
- D) The context window resets on its own, so the agent starts over with no memory of what it has tried

### Answer

A

### Why

Agents usually terminate on completion, but the post notes it is common to
add stopping conditions, such as a maximum number of iterations, to keep
control. When completion is impossible because of the environment, only an
explicit limit ends the run; a checkpoint for human feedback is the other
lever.

### Why not

- B) Agents are designed to read errors as ground truth and keep going.
- C) Loop length does not trigger refusals.
- D) Nothing resets the context automatically; it grows until it hits the
  window.

### Probe

What should the agent report when it hits the limit, so the time spent is
not wasted?

## agentic-engineering-BR-01-agent-or-workflow-q06

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q06
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: what-breaks
difficulty: 4
tags: [frameworks, abstraction, debugging]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A team adopts an agent framework to ship faster. Two weeks in, the agent
ignores a rule the team wrote. What does the post warn will make this hard?

### Scenario

The framework builds the final prompt from templates, merges tool
descriptions and trims history on its own. The team never logs the exact
request sent to the model.

### Options

- A) The framework blocks custom rules, since only its built-in instructions are sent to the model
- B) The abstraction hides the real prompt, so wrong assumptions about what it sends go unnoticed
- C) Frameworks run on older model versions, so the rule syntax the team used is not understood
- D) The framework caches responses, so rule changes take effect only after its cache has expired

### Answer

B

### Why

The post says frameworks simplify getting started but add abstraction
layers that can obscure the underlying prompts and responses, making them
harder to debug, and that incorrect assumptions about what is under the
hood are a common source of customer error. Its advice: start with the API
directly, or understand the framework's code.

### Why not

- A) Frameworks pass user instructions through; the question is how.
- C) Model choice is configured by the team, not fixed by the framework.
- D) Response caching is not the issue described.

### Probe

You keep the framework. What is the minimum instrumentation you add so the
next "ignored rule" takes minutes to diagnose?

## agentic-engineering-BR-01-agent-or-workflow-q07

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q07
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: order-steps
difficulty: 4
tags: [complexity-ladder, simplest-solution, escalation]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Order the escalation path the post recommends, from the first thing to try
to the last resort.

### Steps

- A) An autonomous agent, tested in a sandbox with guardrails
- B) A single LLM call, optimized with retrieval and in-context examples
- C) A predefined workflow such as prompt chaining or routing
- D) A multi-agent system for tasks that exceed one agent's context

### Answer

B, C, A, D

### Why

The post advises finding the simplest solution and adding complexity only
when needed; for many applications an optimized single call is enough.
Workflows add predictability for well-defined tasks, agents add flexibility
at the cost of latency and compounding errors, and the multi-agent post
reserves multiple agents for valuable, parallelizable work.

### Probe

Which measurement would tell you it is time to move up one rung, rather
than a hunch that the system "feels limited"?

## agentic-engineering-BR-01-agent-or-workflow-q08

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q08
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: predict-output
difficulty: 4
tags: [compounding-errors, step-count, reliability]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

The post warns that autonomy brings compounding errors. If each step
succeeds independently 95% of the time, what does this print for a 3-step
and an 8-step run?

### Code

```python
def chain_success(per_step, steps):
    return per_step ** steps

for steps in (3, 8):
    print(steps, round(chain_success(0.95, steps), 3))
```

### Answer

```text
3 0.857
8 0.663
```

### Why

Independent per-step success multiplies, so reliability falls with every
step a run must get right. A fixed short workflow keeps the step count low
and adds gates; an agent that takes eight turns on average needs
ground-truth checks at each step to catch errors before they compound.

### Verified-output

```text
3 0.857
8 0.663
```

docker python:3.12 (Python 3.12.14)

### Probe

Real agent steps are not independent: a wrong early step makes later ones
likelier to fail. Does that make the 8-step number optimistic or
pessimistic?

## agentic-engineering-BR-01-agent-or-workflow-q09

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q09
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: what-breaks
difficulty: 5
tags: [multi-agent, economics, shared-context]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

A team proposes a lead agent with four subagents for a password-reset chat
flow that handles millions of short conversations a month. What breaks?

### Scenario

Each conversation needs the same small context (account, last messages),
takes two or three steps, and has little value per interaction.

### Options

- A) Accuracy, since subagents are less capable than the lead and give wrong answers on short tasks
- B) Privacy, since subagents must share the user's credentials with each other to finish a reset
- C) Economics: multi-agent runs burn far more tokens and pay off only on high-value, parallel work
- D) Nothing, since four subagents finish sooner than one agent, which makes up for the extra calls

### Answer

C

### Why

The multi-agent post says these systems use far more tokens than chat and
need tasks whose value covers the cost; domains where all agents need the
same context or have many dependencies are a poor fit. A short, shared-
context, low-value flow has none of the breadth-first parallelism that
justifies the spend.

### Why not

- A) Subagent capability is a configuration choice; cost is the structural
  problem.
- B) Credential sharing is not inherent to the pattern.
- D) There is nothing to parallelize in a two-step reset.

### Probe

Which single property of a task would you check first to decide whether
multi-agent is even worth prototyping?

## agentic-engineering-BR-01-agent-or-workflow-q10

```yaml
id: agentic-engineering-BR-01-agent-or-workflow-q10
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-01-agent-or-workflow
format: what-breaks
difficulty: 4
tags: [parallelization, guardrails, separation-of-concerns]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

To save a call, one prompt both answers the user and decides whether the
request is inappropriate. What does the post predict?

### Scenario

The combined prompt is tuned repeatedly. Each round that makes screening
stricter makes answers more hedged, and each round that sharpens answers
lets more bad requests through.

### Options

- A) Nothing unusual, since one call sees the full request and so screens better than a separate check
- B) Latency rises, since a combined prompt is longer and takes more time than two short parallel calls
- C) Cost rises, since the combined prompt is billed twice, once for the answer and once for the screen
- D) The two jobs compete in one call; a separate screening instance tends to perform better at both

### Answer

D

### Why

The post's parallelization section says guardrails implemented as one model
instance handling queries while another screens them tend to perform better
than having the same call handle both. LLMs generally do better when each
consideration gets its own focused call, which removes the tuning tug-of-war.

### Why not

- A) Seeing the request is not the bottleneck; divided attention is.
- B) The failure described is quality, not latency.
- C) A single call is billed once.

### Probe

The screen and the answer run in parallel. What do you show the user if the
screen flags the request after the answer has started streaming?
