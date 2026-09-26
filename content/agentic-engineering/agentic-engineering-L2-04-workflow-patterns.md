---
lesson: agentic-engineering-L2-04-workflow-patterns
title: Workflow patterns
skill: agentic-engineering
track: agent-architecture
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-04-workflow-patterns-q01

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: mcq
difficulty: 2
tags: [prompt-chaining, workflow-patterns]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A pipeline writes marketing copy and then translates it into German. The
two steps never change. Which pattern fits, and what does it trade?

### Options

- A) Prompt chaining: each call processes the previous output, trading latency for accuracy
- B) Routing: a classifier picks one of two prompts, trading accuracy for a lower cost per call
- C) Orchestrator-workers: a lead model plans the steps, trading cost for flexibility at runtime
- D) Voting: several drafts are compared, trading extra tokens for more confidence in the result

### Answer

A

### Why

Prompt chaining decomposes a task into a fixed sequence where each call
works on the previous one's output; "Building effective agents" uses this
exact copy-then-translate example. Each call gets an easier, narrower job,
at the cost of more round trips.

### Why not

- B) Routing chooses one path per input; here every input takes both steps.
- C) Orchestration pays for dynamic planning the task does not need.
- D) Voting answers the same question several times; it does not
  sequence different steps.

## agentic-engineering-L2-04-workflow-patterns-q02

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: mcq
difficulty: 2
tags: [routing, cost-optimization]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Support traffic mixes password resets, refund requests and rare
multi-system outages. Which pattern does the article describe for sending
each kind to its own prompt, tools, or even a smaller model?

### Options

- A) Prompt chaining, running every ticket through the reset, refund and outage prompts in turn
- B) Voting, asking three prompts about each ticket and then keeping the majority's reply for it
- C) Routing: classify the input first, then send it to a specialized downstream path for its kind
- D) Evaluator-optimizer, drafting a reply and then refining it until an evaluator model approves it

### Answer

C

### Why

Routing classifies an input and directs it to a specialized follow-up; the
article's examples are customer-service categories (general, refund,
technical) and sending easy questions to smaller, cheaper models and hard
ones to more capable models. It works when categories are distinct and
classification is accurate.

### Why not

- A) Running every ticket through every path wastes calls and mixes
  instructions.
- B) Voting improves confidence on one task; it does not specialize.
- D) Refinement loops improve quality, not triage.

## agentic-engineering-L2-04-workflow-patterns-q03

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: predict-output
difficulty: 2
tags: [voting, parallelization]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Five independent reviewer prompts vote on whether a diff is safe. What does
the aggregation print?

### Code

```python
from collections import Counter
votes = ["safe", "vulnerable", "safe", "vulnerable", "vulnerable"]
label, n = Counter(votes).most_common(1)[0]
print(label, n)
```

### Answer

`vulnerable 3`

### Why

Majority voting keeps the most common label, 3 of 5 here. The article's
voting example is exactly this, several prompts reviewing code for
vulnerabilities, and it notes you can tune vote thresholds to balance false
positives and negatives (for security, one "vulnerable" vote might be
enough to escalate).

### Verified-output

```text
vulnerable 3
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-04-workflow-patterns-q04

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: debug-snippet
difficulty: 2
tags: [routing, fallback, robustness]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

The router crashes a few times a day with `KeyError: 'refund'`. What is the
robust fix?

### Code

```python
HANDLERS = {"billing": billing_flow, "technical": tech_flow}
label = classify(ticket_text)          # model returns a free-text label
return HANDLERS[label](ticket_text)
```

### Options

- A) Retry the classifier until it happens to return one of the two known labels for the ticket
- B) Constrain the label to an enum of known routes and send anything unmatched to a default path
- C) Add a `refund` entry that maps to `billing_flow`, since refunds are the only unexpected label
- D) Lower the classifier temperature to 0, because deterministic sampling never invents new labels

### Answer

B

### Why

Routing only works when the classifier's output is one of the routes you
built. Making the label an `enum` (via a tool or structured output) removes
invented labels, and a default route handles anything that still falls
through. Patching one label fixes today's crash, not the class of crashes.

### Why not

- A) Retrying burns calls and can loop without bound.
- C) The next unseen label crashes the same way.
- D) Temperature 0 makes output repeatable, not constrained to your set.

## agentic-engineering-L2-04-workflow-patterns-q05

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: mcq
difficulty: 3
tags: [parallelization, sectioning, guardrails]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

One model instance answers the user while a second instance, running at the
same time, screens the request for inappropriate content. Which variant of
parallelization is this?

### Options

- A) Voting, because two instances look at the same request and their verdicts are combined
- B) Routing, because the screening instance decides which downstream prompt handles the request
- C) Chaining, because the screening verdict is passed as input to the answering instance next
- D) Sectioning: independent subtasks run in parallel, each with its own focus on the input

### Answer

D

### Why

The article splits parallelization into sectioning (different subtasks in
parallel) and voting (the same task several times). Its sectioning example
is this guardrail setup: separating "answer" from "screen" lets each call
focus on one job, which tends to beat one prompt juggling both.

### Why not

- A) Voting repeats one task for diverse outputs; here the two tasks
  differ.
- B) Nothing is dispatched by category.
- C) The calls run simultaneously; neither consumes the other's output.

## agentic-engineering-L2-04-workflow-patterns-q06

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: mcq
difficulty: 3
tags: [orchestrator-workers, parallelization]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A coding feature must change an unknown number of files, and which files
depends on the request. Why does the article pick orchestrator-workers over
parallelization here?

### Options

- A) The subtasks are not predefined; the orchestrator decides them from the specific input
- B) Orchestrator-workers is cheaper, because workers run on smaller models than the orchestrator
- C) Parallelization cannot call tools, so any task that edits files needs an orchestrator instead
- D) Orchestrator-workers guarantees the files are edited in a fixed order, avoiding merge conflicts

### Answer

A

### Why

The article's key distinction: orchestrator-workers is like parallelization
but flexible, because subtasks are not predefined but determined by the
orchestrator based on the input. Its examples are coding changes across
multiple files and multi-source search.

### Why not

- B) Worker model size is a separate choice; the pattern is about who
  decides the subtasks.
- C) Both patterns can use tools.
- D) The pattern makes no ordering guarantee.

## agentic-engineering-L2-04-workflow-patterns-q07

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: mcq
difficulty: 2
tags: [evaluator-optimizer]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

When is the evaluator-optimizer loop worth its extra calls, according to
the article?

### Options

- A) Whenever a task is long, since any output over a page improves with a second model's review
- B) When the generator model is small, since the evaluator adds knowledge the generator is missing
- C) When there are clear evaluation criteria and iterative refinement adds measurable value
- D) When the first draft must be produced quickly, since the evaluator can check it in parallel

### Answer

C

### Why

The article says the pattern is effective when there are clear evaluation
criteria and iterative refinement provides measurable value, with literary
translation as an example: the evaluator can articulate critiques the
generator can act on. Without criteria, the loop has nothing reliable to
converge on.

### Why not

- A) Length alone does not create criteria an evaluator can apply.
- B) The pattern is about feedback, not supplementing knowledge.
- D) Refinement is sequential by nature; it adds latency.

## agentic-engineering-L2-04-workflow-patterns-q08

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: debug-snippet
difficulty: 2
tags: [evaluator-optimizer, termination, stopping-conditions]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A translation job occasionally never finishes and racks up cost. What is
wrong with the loop?

### Code

```python
draft = generate(source_text)
verdict = evaluate(draft)
while not verdict.passed:
    draft = generate(source_text, feedback=verdict.feedback)
    verdict = evaluate(draft)
return draft
```

### Options

- A) `generate` ignores the feedback argument, so each new draft ends up identical to the first one
- B) The evaluator must run before the first draft, so it can set the criteria the generator targets
- C) The loop should `return` inside the body, since the first revised draft is always acceptable
- D) Its only exit is the evaluator passing; add a round cap and return the best draft when hit

### Answer

D

### Why

If the evaluator's bar is never met (ambiguous criteria, an untranslatable
pun), the loop has no other exit. The article's general rule applies:
include stopping conditions such as a maximum number of iterations, and
decide what to return when the cap is reached (best-scoring draft, or
escalate to a human).

### Why not

- A) Nothing in the code shows feedback being ignored; the missing bound
  is visible regardless.
- B) Criteria come from the evaluator prompt, not from call order.
- C) Returning unconditionally removes the point of evaluating.

## agentic-engineering-L2-04-workflow-patterns-q09

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: what-breaks
difficulty: 3
tags: [prompt-chaining, gates, error-propagation]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A report pipeline chains three calls. What breaks, and where does the
article say to intervene?

### Scenario

Call 1 writes an outline, call 2 writes the document from the outline,
call 3 polishes style. One day call 1 returns an outline that skips the
required "Risks" section. Nothing checks intermediate outputs.

### Options

- A) Call 2 detects the gap and adds the section, because later calls re-read the original request
- B) The gap flows through to a polished report missing "Risks"; add a programmatic gate after call 1
- C) Call 3 rejects the document, because style passes are designed to validate content structure
- D) The chain fails with an exception, since a missing section makes call 2's input schema invalid

### Answer

B

### Why

In a chain each step trusts the previous output, so a defect early on is
faithfully developed and polished downstream. The article's remedy is
programmatic checks (the "gate") on intermediate steps; its example is
checking that an outline meets criteria before writing the document.

### Why not

- A) Call 2 sees what the pipeline passes it; nothing guarantees it
  re-reads or rechecks requirements.
- C) A style pass has no reason to know the required sections.
- D) Free-text outputs have no schema that a missing heading would violate.

## agentic-engineering-L2-04-workflow-patterns-q10

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: order-steps
difficulty: 2
tags: [orchestrator-workers]
source: https://www.anthropic.com/engineering/building-effective-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Order one pass of the orchestrator-workers workflow.

### Steps

- A) Worker calls each complete their assigned subtask
- B) The orchestrator receives the input and analyzes the task
- C) The orchestrator synthesizes the workers' results into one output
- D) The orchestrator breaks the task into subtasks and delegates them

### Answer

B, D, A, C

### Why

A central model dynamically breaks the task down, delegates to workers, and
synthesizes their results. Because the breakdown depends on the input, the
number and kind of subtasks vary per run, which is the pattern's advantage
over fixed parallel sections.

## agentic-engineering-L2-04-workflow-patterns-q11

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: predict-output
difficulty: 3
tags: [sectioning, asyncio, result-order]
source: https://docs.python.org/3.12/library/asyncio-task.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Three review sections run in parallel with different durations. What does
the synthesizer receive?

### Code

```python
import asyncio

async def section(name, seconds):
    await asyncio.sleep(seconds)
    return name

async def main():
    results = await asyncio.gather(
        section("security", 0.3),
        section("style", 0.1),
        section("tests", 0.2),
    )
    print(results)

asyncio.run(main())
```

### Answer

`['security', 'style', 'tests']`

### Why

`asyncio.gather` returns results in the order of the awaitables passed in,
not in completion order, even though "style" finishes first. Sectioned
calls can therefore be merged positionally; code that assumes completion
order (or uses `as_completed` and then indexes positionally) mislabels
sections.

### Verified-output

```text
['security', 'style', 'tests']
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-04-workflow-patterns-q12

```yaml
id: agentic-engineering-L2-04-workflow-patterns-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-04-workflow-patterns
format: what-breaks
difficulty: 3
tags: [multi-agent, shared-context, fit]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

What is the main risk of this design, according to Anthropic's
multi-agent research write-up?

### Scenario

A team splits a tightly coupled refactor across five parallel subagents,
one per module. Each module's change depends on interface decisions made in
the others.

### Options

- A) The subagents run out of tools, because each subagent is limited to one tool call per task
- B) The system becomes cheaper than a single agent, so the budget is under-spent on the refactor
- C) Parallel agents without shared context make conflicting choices; such coupled work fits poorly
- D) The orchestrator cannot start five subagents at once, so the subagents run one after another

### Answer

C

### Why

The write-up says multi-agent systems fit parallelizable work that exceeds
one context window, and fit poorly when all agents need the same context or
there are many dependencies between agents, naming most coding tasks as an
example. Coupled interface decisions made in isolation diverge.

### Why not

- A) No such per-subagent limit exists.
- B) The write-up reports multi-agent systems using about 15x the tokens
  of chat, so cost goes up, not down.
- D) Spawning subagents in parallel is exactly what the architecture does.
