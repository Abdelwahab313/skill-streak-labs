---
lesson: agentic-engineering-L3-05-agent-evals-harness
title: "Agent evals: trials, pass@k, transcripts"
skill: agentic-engineering
track: evals-observability
level: L3
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 14
updated: 2026-09-29
---

## agentic-engineering-L3-05-agent-evals-harness-q01

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q01
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: predict-output
difficulty: 4
tags: [pass-hat-k, per-task-rates, aggregation]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A suite has two tasks with different per-trial success rates. A dashboard
computes pass^3 from the suite average; you compute it per task, then
average. What does this print?

### Code

```python
per_task = {"refund": 1.0, "cancel": 0.5}   # per-trial success rate of each task
k = 3
suite_rate = sum(per_task.values()) / len(per_task)
print(round(suite_rate ** k, 3), round(sum(p ** k for p in per_task.values()) / len(per_task), 3))
```

### Answer

`0.422 0.562`

### Why

The post notes that each task has its own success rate, so consistency is a
per-task property: the refund task passes all three trials every time, the
cancel task only 1/8 of the time. Raising the pooled 0.75 to the third power
treats both tasks as one coin and reports 0.422 instead of 0.562.

### Verified-output

```text
0.422 0.562
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-05-agent-evals-harness-q02

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q02
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: predict-output
difficulty: 4
tags: [pass-at-k, unbiased-estimator, sampling]
source: https://arxiv.org/abs/2107.03374
last-verified: 2026-09-26
status: verified
```

### Stem

You ran 10 trials of a task and 3 passed. The harness estimates pass@5 with
the HumanEval paper's estimator. What does it print?

### Code

```python
from math import comb

def pass_at_k(n, c, k):
    """Unbiased estimate from n samples of which c passed."""
    if n - c < k:
        return 1.0
    return 1 - comb(n - c, k) / comb(n, k)

print(round(pass_at_k(n=10, c=3, k=5), 3))
```

### Answer

`0.917`

### Why

The estimator draws n ≥ k samples and computes the chance that a random
subset of k contains no pass: C(7,5)/C(10,5) = 21/252, so pass@5 ≈ 0.917.
The paper shows the tempting plug-in `1 - (1 - c/n)**k` (0.832 here)
underestimates the true value; the unbiased form allows fair comparison
across different numbers of samples.

### Verified-output

```text
0.917
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-05-agent-evals-harness-q03

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q03
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: mcq
difficulty: 3
tags: [broken-tasks, reference-solution, task-quality]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A new task scores 0% across 100 trials with a frontier model. Before
concluding the agent cannot do it, what does the post say this most often
signals?

### Options

- A) A broken task or grader; check the spec and write a reference solution that passes every grader
- B) A capability gap to report upward, since a task no trial solves is the ideal hill-climbing target
- C) Too few trials, since rare successes only appear once the harness runs a thousand or more of them
- D) A flaky model endpoint, since failures across all 100 trials point to the provider, not the task

### Answer

A

### Why

With frontier models, 0% pass@100 is most often a broken task, not an
incapable agent. The post's example: a task that asks for a script without a
file path, graded by tests that assume one. A reference solution proves the
task is solvable and the graders are configured correctly.

### Why not

- B) Capability evals should start low, but zero across 100 trials first
  warrants checking the task itself.
- C) At 100 trials, a task with a meaningful success rate would show at
  least one pass.
- D) An outage produces errors, not clean failures on one task only.

## agentic-engineering-L3-05-agent-evals-harness-q04

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q04
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: what-breaks
difficulty: 4
tags: [trial-isolation, shared-state, harness]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A coding-agent eval scores rise run after run with no agent changes. What
is going on?

### Scenario

To save setup time, the harness reuses one checked-out repository for all
trials of a task and only runs `git checkout main` between trials. Commits
from earlier trials stay in the repo's history.

### Options

- A) Nothing is wrong, since `git checkout main` restores every tracked file to a fully clean state
- B) Shared state leaks answers: the agent can read earlier trials' commits and copy their fixes
- C) The model is being fine-tuned on the eval between runs, since trials reuse the same API key
- D) The graders cache their earlier verdicts, since each task's working tree hashes to one value

### Answer

B

### Why

Each trial should start from a clean environment. The post reports that
Claude gained an unfair advantage on some internal tasks by examining the
git history of previous trials, and warns that shared state both inflates
scores and causes correlated failures.

### Why not

- A) Checking out a branch leaves earlier commits and refs in history.
- C) API calls do not train the model between runs.
- D) Grader caching is not the mechanism here; the agent reads the history.

## agentic-engineering-L3-05-agent-evals-harness-q05

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q05
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: mcq
difficulty: 3
tags: [partial-credit, scoring, graders]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Two support agents both fail a refund task: one verifies the customer and
finds the problem but never issues the refund; the other fails at step one.
How does the post say scoring should treat them?

### Options

- A) Identically, since the refund was not issued and any partial progress counts for nothing in production
- B) As a tie broken by latency, since the faster agent wastes less of the customer's time when it fails
- C) Differently: the first is meaningfully better, and results should represent that continuum of success
- D) By transcript length alone, since the agent that tried more tool calls explored the problem more fully

### Answer

C

### Why

The post says an agent that correctly identifies the problem and verifies
the customer but fails to process the refund is meaningfully better than one
that fails immediately, and that results should represent the continuum.
Task scoring can be weighted, binary or hybrid across graders.

### Why not

- A) Binary-only scoring hides real progress between agent versions.
- B) Latency is a separate metric, not a tie-breaker for task success.
- D) More tool calls are not evidence of more progress.

## agentic-engineering-L3-05-agent-evals-harness-q06

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q06
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: mcq
difficulty: 3
tags: [capability-evals, regression-evals, saturation]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A capability suite that started at 20% now passes 98% of tasks after months
of work. What does the post recommend doing with it?

### Options

- A) Retire it, since a suite at that level adds cost to every CI run and gives no further signal at all
- B) Relax its graders, since high pass rates show the tasks were too strict and deserve partial credit
- C) Keep it as the headline capability metric, since a high score is the clearest evidence of progress
- D) Graduate it into a continuously run regression suite, and build new capability tasks to climb

### Answer

D

### Why

Capability evals ask "what can the agent do well?" and should start low;
regression evals ask "does it still do what it used to?" and should sit near
100%. The post says high-pass capability evals can graduate into a
regression suite, while a saturated suite no longer measures improvement.

### Why not

- A) The suite still catches backsliding; only its role changes.
- B) Loosening graders would inflate an already saturated score.
- C) The post warns that saturated evals make large gains look like small
  increases.

## agentic-engineering-L3-05-agent-evals-harness-q07

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q07
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: what-breaks
difficulty: 3
tags: [balanced-evals, overtriggering, eval-design]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong as the team hill-climbs on this suite?

### Scenario

A web-search eval has 60 tasks, every one a question that needs fresh data
("today's weather in Oslo"). The team tunes the prompt until the agent
searches on all 60 and ships it.

### Options

- A) The agent learns to search for everything, since the suite never rewards answering from what it knows
- B) The agent stops searching, since repeated search calls make the grader penalize high token use
- C) Nothing, since searching when unsure is always safe and a search the agent did not need costs nothing
- D) The suite saturates at once, since 60 tasks is below the post's minimum size for search-agent evals

### Answer

A

### Why

The post warns that one-sided evals create one-sided optimization: testing
only whether the agent searches when it should yields an agent that searches
for almost everything. Its fix is to cover both directions, including
questions answerable from existing knowledge, to catch overtriggering.

### Why not

- B) Nothing in this suite rewards searching less.
- C) Unneeded searches add latency and cost and can pull in irrelevant
  content.
- D) The post recommends starting with 20 to 50 tasks, so 60 is not too
  small.

## agentic-engineering-L3-05-agent-evals-harness-q08

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q08
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: mcq
difficulty: 3
tags: [outcome-grading, environment-state, transcripts]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A flight-booking agent's final message says "Your flight has been booked."
What should the grader check to score the outcome?

### Options

- A) That the final message contains a confirmation phrase, since that is what the user actually reads
- B) That a matching reservation exists in the environment's database at the end of the trial
- C) That the transcript calls `book_flight` exactly once, since a second call would double-book
- D) That an LLM judge rates the final message as polite and confident about the booking made

### Answer

B

### Why

The post separates the transcript (everything said and called) from the
outcome, the final state of the environment. Its example is exactly this:
the agent may say the flight is booked, but the outcome is whether a
reservation exists in the environment's SQL database.

### Why not

- A) Text can claim success that never happened.
- C) Call counts grade the path, which the post calls brittle, and still
  do not prove the reservation exists.
- D) Tone is an interaction-quality dimension, not task completion.

## agentic-engineering-L3-05-agent-evals-harness-q09

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q09
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: debug-snippet
difficulty: 3
tags: [grader-bugs, exact-match, numeric-tolerance]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A data-analysis eval's scores look low, and transcripts show correct
answers marked wrong. Running the grader gives `False True` for the two
calls below. What is the bug?

### Code

```python
def grade(answer: str, expected: str) -> bool:
    return answer.strip() == expected

print(grade("96.12", "96.124991"), grade(" 96.124991\n", "96.124991"))
```

### Options

- A) `strip()` removes significant digits, so the agent's answers lose precision before the comparison
- B) The grader should lower-case both strings, since agents often return numbers in mixed case
- C) Exact string match rejects a correctly rounded value; compare numbers within a stated tolerance
- D) The expected value is wrong, since the grader should always hold the rounded version of the result

### Answer

C

### Why

The post cites a benchmark whose rigid grading penalized "96.12" when
expecting "96.124991…", among other grading bugs that hid real ability.
Parse both sides as numbers and compare with a tolerance stated in the task,
then read failing transcripts to confirm the grader is fair.

### Why not

- A) `strip()` only removes surrounding whitespace, as the second call shows.
- B) Case has no effect on digits.
- D) Changing the expected string to one rounding just moves the brittleness.

### Verified-output

```text
False True
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-05-agent-evals-harness-q10

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q10
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: order-steps
difficulty: 3
tags: [eval-roadmap, eval-driven-development, harness]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

Order the first steps of building agent evals you can trust, following the
post's roadmap.

### Steps

- A) Write unambiguous task specs, each with a reference solution that passes the graders
- B) Collect 20 to 50 tasks from real failures, manual checks and the support queue
- C) Read transcripts from many trials to confirm failures are fair before trusting scores
- D) Run trials in a stable harness where each trial starts from a clean environment

### Answer

B, A, D, C

### Why

Start small from real failures, make each task solvable and unambiguous,
run it in isolated trials, then read transcripts before believing the
number. The post says it does not take scores at face value until someone
has read transcripts.

## agentic-engineering-L3-05-agent-evals-harness-q11

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q11
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: mcq
difficulty: 4
tags: [correlated-failures, trial-independence, infrastructure]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

All five trials of a task fail together whenever the eval runs on a small CI
worker that runs out of memory. Why does the post say this undermines the
result?

### Options

- A) Out-of-memory failures are graded as passes by default, so the score is inflated by the environment
- B) Memory limits are part of the agent's task, so the grader should count them as the agent's mistake
- C) Five trials are too few to detect infrastructure noise, so the harness should run fifty per task
- D) Trials that fail from one shared limitation are not independent, so they measure the infra instead

### Answer

D

### Why

The post warns that when multiple trials fail because of the same
environmental limitation, such as limited memory, they are not independent;
the eval then measures infrastructure flakiness rather than agent
performance. Fix the environment instead of adding trials.

### Why not

- A) The failures lower the score; nothing marks them as passes.
- B) Unless the task is about memory, the limit is harness noise.
- C) More correlated trials repeat the same failure fifty times.

## agentic-engineering-L3-05-agent-evals-harness-q12

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q12
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: debug-snippet
difficulty: 4
tags: [llm-judge, rubric, grader-design]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

This LLM judge hallucinates scores on sparse transcripts and its scores for
different criteria bleed into each other. Which change does the post
recommend?

### Code

```python
JUDGE = """Score the research report from 1 to 10 on each of:
accuracy, citation quality, completeness, tone.
Return JSON: {"accuracy": n, "citations": n, "completeness": n, "tone": n}

<transcript>{transcript}</transcript>"""
```

### Options

- A) Grade each dimension with its own isolated judge and a clear rubric, and allow an "Unknown" answer
- B) Raise the scale to 1-100, so the judge can express finer differences between two close reports
- C) Ask for the scores before the transcript, so the judge commits to criteria before reading the text
- D) Add a fifth criterion for overall quality, so the judge can average away errors in the other four

### Answer

A

### Why

The post suggests clear, structured rubrics per dimension, grading each
dimension with an isolated LLM-as-judge, and giving the judge a way out,
such as returning "Unknown" when it lacks information, to avoid
hallucinated grades. Calibrate against human experts before relying on it.

### Why not

- B) A finer scale adds noise without fixing ambiguity.
- C) Scoring before reading removes the evidence the score should rest on.
- D) An overall score adds one more ungrounded judgment.

## agentic-engineering-L3-05-agent-evals-harness-q13

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q13
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: what-breaks
difficulty: 4
tags: [llm-judge, calibration, human-grading]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-29
status: verified
```

### Stem

Judge scores for a research agent rose across three releases. Why is that
rise not yet evidence of better reports?

### Scenario

An LLM judge scores each report against a written quality rubric at
temperature 0, so rerunning it gives the same scores. The judge went into CI
the day its prompt was written, and every release since has been graded by
it alone.

### Options

- A) Nothing is missing, since a written rubric run at temperature 0 makes each of the judge's verdicts objective
- B) Nobody has compared its grades with human experts' grades, so how far it diverges from them is unknown
- C) One judge call per report is noisy, so it should sample five calls at higher temperature and take a vote
- D) Averages over a few dozen reports are unstable, so a rise counts only after a thousand graded reports

### Answer

B

### Why

The post says LLM-as-judge graders should be closely calibrated with human
experts to gain confidence that human and model grading diverge little, and
lists calibration with human graders as a requirement of model-based graders.
Until experts grade a sample of the same reports and the two are compared, a
rising score can track the judge's quirks rather than quality. Once the
judge is shown to agree, occasional human review is enough.

### Why not

- A) Temperature 0 makes a score repeatable, not correct.
- C) Voting over judge calls cuts noise but keeps the same unchecked standard.
- D) More reports shrink sampling noise, not a systematic gap from experts.

## agentic-engineering-L3-05-agent-evals-harness-q14

```yaml
id: agentic-engineering-L3-05-agent-evals-harness-q14
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-05-agent-evals-harness
format: debug-snippet
difficulty: 3
tags: [llm-judge, rubric-clarity, grader-consistency]
source: https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents
last-verified: 2026-09-29
status: verified
```

### Stem

Two domain experts grade the same report with this rubric and give it 2 and
4, and repeated judge runs on it swing just as widely. What does the post
point to as the fix?

### Code

```python
RUBRIC = """Rate how well-sourced this research report is, from 1 to 5.
5 means well-sourced; 1 means poorly sourced.

<report>{report}</report>"""
```

### Options

- A) Run the judge at temperature 0, so the same report gets one repeatable score across calls
- B) Have three judges grade each report and keep the median, so one outlier cannot move the score
- C) Spell out what each score requires, such as how many claims must cite a retrieved source
- D) Average the two experts' grades into a gold label of 3, then tune the judge until it agrees

### Answer

C

### Why

The post holds grader criteria to the same bar as tasks: two domain experts
should independently reach the same verdict, and vague rubrics produce
inconsistent judgments. "Well-sourced" leaves every reader, human or model,
to invent the standard; stating what each score requires turns it into
something both can check.

### Why not

- A) Temperature 0 makes one reading repeatable, and the experts still disagree.
- B) A median of judges averages readings of the same vague criterion without defining it.
- D) Averaging hides the disagreement and tunes the judge to an arbitrary midpoint.
