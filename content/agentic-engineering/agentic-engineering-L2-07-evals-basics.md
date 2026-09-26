---
lesson: agentic-engineering-L2-07-evals-basics
title: "Evals: success criteria & graders"
skill: agentic-engineering
track: evals-observability
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-07-evals-basics-q01

```yaml
id: agentic-engineering-L2-07-evals-basics-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: mcq
difficulty: 2
tags: [success-criteria, measurability]
source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
last-verified: 2026-09-26
status: verified
```

### Stem

A launch doc says "the classifier should label customer sentiment well".
Which rewrite matches the vendor's guidance on success criteria?

### Options

- A) "The classifier should label sentiment very well, as judged by the product team at launch."
- B) "The classifier should label sentiment at least as well as a competitor's model does today."
- C) "F1 of at least 0.85 on a held-out set of 10,000 diverse posts, 5% above the current baseline."
- D) "The classifier should never mislabel sentiment on any post that a customer later complains about."

### Answer

C

### Why

Good criteria are specific, measurable, achievable and relevant. The docs'
own "good" example is an F1 of at least 0.85 on a held-out set of 10,000
diverse posts, framed as a 5% improvement over baseline, which tells you
whether any prompt change moved the needle.

### Why not

- A) "Very well" judged by a team is neither specific nor measurable.
- B) A moving external target with no metric or dataset is not testable.
- D) "Never" is unachievable and only measurable after harm occurs.

## agentic-engineering-L2-07-evals-basics-q02

```yaml
id: agentic-engineering-L2-07-evals-basics-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: predict-output
difficulty: 2
tags: [code-graders, exact-match, normalization]
source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The docs' exact-match grader scores four model outputs. How many does it
count as correct?

### Code

```python
def evaluate_exact_match(model_output, correct_answer):
    return model_output.strip().lower() == correct_answer.lower()

outputs = [" Positive\n", "negative.", "Neutral", "positive"]
gold = ["positive", "negative", "neutral", "negative"]
print(sum(evaluate_exact_match(o, g) for o, g in zip(outputs, gold)))
```

### Answer

`2`

### Why

`strip().lower()` rescues " Positive\n" and "Neutral", but "negative."
fails on its trailing period and the last output is simply wrong. Exact
match is simple and unambiguous, but the docs' grader normalizes only
whitespace and case, so a formatting quirk reads as a wrong answer unless
you constrain or normalize the output further.

### Verified-output

```text
2
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-07-evals-basics-q03

```yaml
id: agentic-engineering-L2-07-evals-basics-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: predict-output
difficulty: 3
tags: [pass-at-k, pass-hat-k, reliability]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

An agent solves a task in 90% of independent trials. What does this print
for pass@3 and pass^3?

### Code

```python
p = 0.9
k = 3
pass_at_k = 1 - (1 - p) ** k
pass_hat_k = p ** k
print(round(pass_at_k, 3), round(pass_hat_k, 3))
```

### Answer

`0.999 0.729`

### Why

pass@k is the chance that at least one of k attempts succeeds, so it rises
with k; pass^k is the chance that all k succeed, so it falls. The same 90%
agent looks near-perfect by one metric and fails a customer-facing
consistency bar by the other; pick the metric that matches whether users
get one try or many.

### Verified-output

```text
0.999 0.729
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-07-evals-basics-q04

```yaml
id: agentic-engineering-L2-07-evals-basics-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: mcq
difficulty: 2
tags: [eval-design, volume-vs-quality]
source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
last-verified: 2026-09-26
status: verified
```

### Stem

You can afford either 40 carefully hand-graded test cases or 2,000 cases
with automated, slightly noisier grading. Which does the eval-design
guidance favor, and why?

### Options

- A) The 2,000 automated cases: more questions with slightly lower-signal grading beat a few hand-graded ones
- B) The 40 hand-graded cases: grading quality always outweighs volume, since noise hides real regressions
- C) Neither: evals should wait until production traffic exists, since synthetic cases are unrepresentative
- D) Both in equal measure: 20 hand-graded cases and 1,000 automated cases, so that each method checks the other

### Answer

A

### Why

The docs' third principle is to prioritize volume over quality: more
questions with slightly lower-signal automated grading is better than fewer
questions with high-quality human hand-graded evals. Volume gives
statistical reliability and makes evals cheap enough to run on every
change.

### Why not

- B) Forty cases cannot distinguish small real changes from noise.
- C) Waiting leaves every prompt change unmeasured; the docs expect evals
  before prompt engineering.
- D) Splitting the budget evenly is not the guidance; human grading has a
  calibration role, not a fixed half share.

## agentic-engineering-L2-07-evals-basics-q05

```yaml
id: agentic-engineering-L2-07-evals-basics-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: debug-snippet
difficulty: 2
tags: [llm-graders, rubrics]
source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
last-verified: 2026-09-26
status: verified
```

### Stem

This LLM grader gives inconsistent scores for nearly identical replies.
What is the first fix the docs recommend?

### Code

```python
GRADER_PROMPT = """<response>{output}</response>
Does the response sound good?"""
```

### Options

- A) Run the grader at a higher temperature and average five scores to smooth out its randomness
- B) Grade with the same model that generated the response, since it best understands its intent
- C) Ask the grader to write a detailed essay on the response's quality before it answers the question
- D) Give a detailed rubric with defined levels, and ask for a specific output like a 1–5 score

### Answer

D

### Why

The docs' tips for LLM-based grading start with detailed, clear rubrics and
an empirical or specific output, such as only 'correct' or 'incorrect', or
a 1–5 scale. "Does the response sound good?" gives neither, so the grader
invents its own standard on each call.

### Why not

- A) Averaging noisy judgments of an undefined criterion still measures
  nothing specific.
- B) Self-grading adds bias; it does not define the criterion.
- C) Free-form essays are the "bad" output shape; reasoning helps only if
  a specific verdict follows and is parsed.

## agentic-engineering-L2-07-evals-basics-q06

```yaml
id: agentic-engineering-L2-07-evals-basics-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: mcq
difficulty: 3
tags: [grader-types, tradeoffs]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Which grader type is fast, objective and reproducible, but brittle to valid
variations in how an agent phrases or structures a correct answer?

### Options

- A) Human graders, because reviewers disagree whenever answers are phrased in unfamiliar ways
- B) Code-based graders such as exact match, string match or unit tests on the agent's output
- C) Model-based graders, because the judging model is non-deterministic across repeated runs
- D) Pairwise graders, because comparing two answers hides the absolute quality of each answer

### Answer

B

### Why

The evals post characterizes code-based graders as fast, objective and
reproducible but brittle to valid variations; model-based graders as
flexible but non-deterministic and costly; human graders as gold standard
but expensive and slow. Most suites mix them, using code where the answer
is checkable.

### Why not

- A) Humans are the most tolerant of valid variation; their cost is time
  and money.
- C) Model graders handle variation well; their weakness is consistency
  and cost.
- D) Pairwise comparison is a method of model-based grading, not a
  separate grader type.

## agentic-engineering-L2-07-evals-basics-q07

```yaml
id: agentic-engineering-L2-07-evals-basics-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: what-breaks
difficulty: 3
tags: [outcome-grading, agent-evals]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong with this agent eval?

### Scenario

The grader for a "fix the failing test" task passes a trial only if the
transcript shows the tool calls `read_file`, `edit_file`, `run_tests` in
exactly that order. A new model version fixes the bug by grepping first
and editing twice.

### Options

- A) Nothing: a fixed call sequence is the most objective way to tell whether an agent did the work
- B) The grader crashes, because transcripts with repeated tool calls cannot be parsed reliably
- C) Correct fixes are scored as failures; the grader should check the outcome, not the path taken
- D) The new version scores higher, because more tool calls signal a more thorough investigation

### Answer

C

### Why

The post advises grading what the agent produced, not the path it took:
agents find valid routes you did not anticipate, and path checks penalize
them. Here the outcome (tests pass, the fix is correct) is checkable
directly, and the transcript is for reading when you debug, not for
scoring.

### Why not

- A) Objective and valid are different things; the sequence check is
  objective and wrong.
- B) Parsing is not the issue; the criterion is.
- D) The path check fails any deviation, regardless of call count.

## agentic-engineering-L2-07-evals-basics-q08

```yaml
id: agentic-engineering-L2-07-evals-basics-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: mcq
difficulty: 2
tags: [trials, nondeterminism]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate runs each eval task once and reports "task 17 fixed" after a
prompt tweak. Why does the evals post call for multiple trials per task?

### Options

- A) Graders need several outputs to compute a mean before they can return any score for the task
- B) The API caches the first output, so only later trials reflect the prompt change that was made
- C) Multiple trials are required only for human graders; code graders give exact results in one run
- D) Model outputs vary between runs, so one pass or fail is weak evidence that behavior changed

### Answer

D

### Why

A trial is one attempt at a task, and the post notes multiple trials are
needed because outputs vary between runs. A single flip from fail to pass
can be noise; a change in the success rate across trials is evidence.

### Why not

- A) A grader can score a single output; the issue is what one score
  proves.
- B) Responses are not cached across requests in a way that hides prompt
  changes.
- C) A deterministic grader still grades a non-deterministic agent.

## agentic-engineering-L2-07-evals-basics-q09

```yaml
id: agentic-engineering-L2-07-evals-basics-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: mcq
difficulty: 2
tags: [edge-cases, test-design]
source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
last-verified: 2026-09-26
status: verified
```

### Stem

An eval set for a support bot contains only well-formed, on-topic
questions. Which additions does the "be task-specific" principle call for?

### Options

- A) Irrelevant or nonexistent input, overly long input, harmful input, and ambiguous cases
- B) More copies of the most common question, so the score reflects real traffic volume
- C) Questions the bot already answers correctly, so regressions on known wins stay visible
- D) Questions generated from the bot's own answers, so the set grows automatically over time

### Answer

A

### Why

"Be task-specific" means mirroring the real task distribution, edge cases
included; the docs list irrelevant or nonexistent input data, overly long
input, poor or harmful user input, and ambiguous cases where even humans
would disagree. Production failures cluster in exactly those cases.

### Why not

- B) Duplicates inflate the score without adding coverage.
- C) Regression cases are useful, but they are not the edge cases this
  principle names.
- D) Self-generated questions inherit the bot's blind spots.

## agentic-engineering-L2-07-evals-basics-q10

```yaml
id: agentic-engineering-L2-07-evals-basics-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: debug-snippet
difficulty: 3
tags: [llm-graders, parsing, chain-of-thought]
source: https://platform.claude.com/docs/en/test-and-evaluate/develop-tests
last-verified: 2026-09-26
status: verified
```

### Stem

This PHI grader's pass rate swings between runs even on identical inputs.
What should change?

### Code

```python
prompt = f"<response>{output}</response>\nExplain whether this contains PHI."
verdict_text = call_model(prompt)
contains_phi = "yes" in verdict_text.lower()
```

### Options

- A) Replace the grader with a regex for "patient", since regexes are deterministic and cover PHI
- B) Ask it to reason step by step, then output only 'yes' or 'no', and parse only that final answer
- C) Remove the `<response>` tags, because tags make the grader treat the output as instructions
- D) Lower-case the prompt as well as the verdict, so both sides of the comparison use one casing

### Answer

B

### Why

The grader returns an explanation and the code searches it for "yes",
which matches phrases like "yes, it mentions a date but no PHI". The docs'
tips are to have the grader reason first and then discard the reasoning,
and to ask for a specific verdict ("Output only 'yes' or 'no'."), so code
parses only that final answer.

### Why not

- A) A single keyword regex misses most PHI and flags innocent text.
- C) Tags delimit the graded output; removing them makes confusion more
  likely.
- D) Casing is not the problem; parsing free text is.

## agentic-engineering-L2-07-evals-basics-q11

```yaml
id: agentic-engineering-L2-07-evals-basics-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: order-steps
difficulty: 2
tags: [llm-graders, calibration]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps for putting a new model-based grader into service.

### Steps

- A) Compare its verdicts with the human labels and fix the rubric where they diverge
- B) Write a rubric with explicit criteria and a verdict format your code can parse
- C) Run it on the full suite at every agent change and model upgrade
- D) Run the grader on a sample of cases that humans have already labeled

### Answer

B, D, A, C

### Why

Each step needs the one before it: a rubric to run, a human-labeled sample
to compare against, and a calibrated grader before scale. The post says
LLM-as-judge graders should be closely calibrated with human experts until
the two diverge little; once the system is robust, human review is needed
only occasionally, and automated evals run on each agent change and model
upgrade. Skipping calibration means scaling an unmeasured judge.

## agentic-engineering-L2-07-evals-basics-q12

```yaml
id: agentic-engineering-L2-07-evals-basics-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-07-evals-basics
format: predict-output
difficulty: 2
tags: [calibration, grader-agreement]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

You check an LLM judge against 10 human labels. What does this print:
agreement rate, then the number of human "fail" items the judge passed?

### Code

```python
human = ["pass", "fail", "pass", "pass", "fail", "pass", "fail", "pass", "pass", "fail"]
judge = ["pass", "pass", "pass", "pass", "fail", "pass", "pass", "pass", "fail", "fail"]
agree = sum(h == j for h, j in zip(human, judge)) / len(human)
false_pass = sum(h == "fail" and j == "pass" for h, j in zip(human, judge))
print(agree, false_pass)
```

### Answer

`0.7 2`

### Why

The judge disagrees on items 2, 7 and 9: two of those are failures it let
through. An aggregate agreement number hides the direction of error; for a
safety or quality gate, false passes are the costly kind, so calibration
should look at them separately before the judge is trusted.

### Verified-output

```text
0.7 2
```

docker python:3.12 (Python 3.12.14)
