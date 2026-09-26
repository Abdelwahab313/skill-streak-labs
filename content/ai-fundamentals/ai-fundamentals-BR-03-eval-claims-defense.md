---
lesson: ai-fundamentals-BR-03-eval-claims-defense
title: "Eval claims: defend them"
skill: ai-fundamentals
track: evaluation-reliability
level: BR
status: verified
version-pin: "Python 3.12.14"
question-count: 10
updated: 2026-09-26
---

## ai-fundamentals-BR-03-eval-claims-defense-q01

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q01
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: mcq
difficulty: 4
tags: [standard-error, significance, model-comparison]
source: https://arxiv.org/abs/2411.00640
last-verified: 2026-09-26
status: verified
```

### Stem

Your model scores 71.0% and the baseline 70.2% on the same 1,000
independent questions. Leadership wants a "better model" headline. You
refuse. Which argument best defends that call?

### Options

- A) Any gap under 5 points is noise by convention, so no difference of
  this size can ever be reported whatever the test says
- B) Benchmarks with 1,000 questions are too small to use at all, so the
  team must collect 100,000 questions before claiming anything
- C) The baseline was trained by another team, and results can only be
  compared when both models come from the same training code
- D) Each score's standard error is ~1.4 points, so a 0.8-point gap is
  noise unless a paired test on the same items says otherwise

### Answer

D

### Why

Miller recommends "computing standard errors of the mean using the
Central Limit Theorem" and, when comparing two models, "statistical
inference on the question-level paired differences". SE ≈ √(0.71·0.29/1000)
≈ 1.4 points per model. Because both models answered the same questions,
a paired test can be much tighter than comparing the two intervals, so
it is the test to run before any headline.

### Why not

- A) No fixed threshold exists; significance depends on n and variance.
- B) Size sets the precision; it does not make the eval unusable.
- C) Provenance does not change the statistics of the comparison.

### Probe

The paired test gives p = 0.07. What do you report, and what would you
run next?

## ai-fundamentals-BR-03-eval-claims-defense-q02

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q02
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: predict-output
difficulty: 4
tags: [confidence-interval, standard-error]
source: https://arxiv.org/abs/2411.00640
last-verified: 2026-09-26
status: verified
```

### Stem

Half-width of a 95% confidence interval for 71% accuracy on 1,000
independent questions. What prints?

### Code

```python
import math
p, n = 0.71, 1000
print(round(1.96 * math.sqrt(p * (1 - p) / n), 4))
```

### Options

- A) `0.0143`
- B) `0.0281`
- C) `0.0009`
- D) `0.4538`

### Answer

B

### Why

1.96 × SE, with SE = √(p(1−p)/n) ≈ 0.0143: the interval is 71% ± 2.8
points. Any single-model claim finer than that on this set is not
supported by the data, and a smaller eval widens it by √n.

### Why not

- A) The standard error itself, not the 95% half-width.
- C) Divides by n twice.
- D) Uses the per-question standard deviation instead of the error of
  the mean.

### Probe

You need ±1 point. Roughly how many questions does that take, and is a
paired comparison cheaper?

## ai-fundamentals-BR-03-eval-claims-defense-q03

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q03
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: what-breaks
difficulty: 4
tags: [llm-as-judge, position-bias]
source: https://arxiv.org/abs/2306.05685
last-verified: 2026-09-26
status: verified
```

### Stem

What is wrong with the claimed 62% win rate, and what fixes it?

### Scenario

A team ranks their model against a rival using an LLM judge in pairwise
mode. To keep the harness simple, their model's answer is always shown
first. They report a 62% win rate.

### Options

- A) The win rate may reflect the judge's position preference; judge
  both orders and count wins that survive the swap
- B) Nothing, because an LLM judge reads both answers in full and so the
  order in which they appear cannot affect its verdict
- C) The judge must be given a reference answer, and without one every
  pairwise verdict is random, so the 62% means nothing
- D) The sample is too small for any pairwise judge, and only a
  single-answer grading mode can give a valid win rate

### Answer

A

### Why

Zheng et al.: "Position bias is when an LLM exhibits a propensity to
favor certain positions over others." Their conservative fix is "to call
a judge twice by swapping the order of two answers and only declare a win
when an answer is preferred in both orders", with inconsistent pairs
called ties.

### Why not

- B) The paper measures position bias directly by swapping orders.
- C) References help on math, but verdicts are not random without them.
- D) The flaw is ordering, not the pairwise format.

### Probe

After swapping, 30% of pairs flip. What does that tell you about the
judge on this task?

## ai-fundamentals-BR-03-eval-claims-defense-q04

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q04
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: what-breaks
difficulty: 5
tags: [llm-as-judge, verbosity-bias, goodhart]
source: https://arxiv.org/abs/2306.05685
last-verified: 2026-09-26
status: verified
```

### Stem

What does the rising judge score most likely measure?

### Scenario

A team tunes its model against an LLM judge's scores for three months.
Judge win rate climbs from 50% to 80%. Replies have tripled in length;
a small human spot-check sees no clear quality gain.

### Options

- A) A real quality gain that humans are too slow to notice, since judge
  models are more sensitive to quality than human raters
- B) Random drift, because judge scores wander over time and a 30-point
  rise is within the normal range of such variation
- C) The judge's preference for longer answers, which the tuning learned
  to exploit rather than improving what users need
- D) A gain in factual accuracy alone, since only accuracy can move a
  judge's score that far within three months of tuning

### Answer

C

### Why

Zheng et al.: "Verbosity bias is when an LLM judge favors longer, verbose
responses, even if they are not as clear, high-quality, or accurate as
shorter alternatives." Optimizing against a biased proxy finds the bias.
Length-controlled comparisons and human checks keep the proxy honest.

### Why not

- A) The human check found no gain; the judge is the proxy here.
- B) A steady climb tied to tripling length is systematic, not drift.
- D) Nothing points to accuracy; length is the change that tracks the
  score.

### Probe

How would you design the next judge run so length cannot buy the win?

## ai-fundamentals-BR-03-eval-claims-defense-q05

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q05
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: predict-output
difficulty: 5
tags: [clustered-standard-error, correlated-questions]
source: https://arxiv.org/abs/2411.00640
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

100 questions come from 10 passages (10 each); a model aces 5 passages
and gets 40% on the other 5. What prints (naive SE, clustered SE)?

### Code

```python
import math
clusters = [1.0] * 5 + [0.4] * 5            # 10 passages, 10 questions each
scores = [c for c in clusters for _ in range(10)]
p = sum(scores) / len(scores)
naive = math.sqrt(p * (1 - p) / len(scores))
mean_c = sum(clusters) / len(clusters)
clustered = math.sqrt(sum((c - mean_c) ** 2 for c in clusters) / (len(clusters) - 1) / len(clusters))
print(round(naive, 3), round(clustered, 3))
```

### Options

- A) `0.046 0.046`
- B) `0.1 0.046`
- C) `0.046 0.015`
- D) `0.046 0.1`

### Answer

D

### Why

Questions sharing a passage succeed or fail together, so the effective
sample is closer to 10 passages than 100 questions. Miller: "When
questions are drawn in related groups, computing clustered standard
errors". Here the honest error bar is over twice as wide as the naive
one.

### Why not

- A) Assumes grouping changes nothing.
- B) Swaps the two.
- C) Assumes grouping narrows the error; correlated items widen it.

### Probe

You can add 100 questions: 10 per existing passage, or 100 new passages
with one each. Which do you pick?

## ai-fundamentals-BR-03-eval-claims-defense-q06

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q06
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: what-breaks
difficulty: 4
tags: [pass-at-k, sampling-variance]
source: https://arxiv.org/abs/2107.03374
last-verified: 2026-09-26
status: verified
```

### Stem

What makes the claim fragile, and how should it be measured?

### Scenario

A team claims a 3-point pass@1 gain on 164 coding problems. Each model
was sampled once per problem at temperature 0.8, and each problem was
scored pass or fail from that single sample.

### Options

- A) Nothing, because pass@1 is by definition measured with exactly one
  sample per problem, and anything else would change the metric
- B) One sample per problem makes pass@1 noisy; draw n samples each and
  use the unbiased estimator, which cuts the variance
- C) The temperature must be 0 for pass@1, because sampling at any other
  temperature makes pass@1 undefined for code generation
- D) 164 problems are too few for code benchmarks, and adding more
  problems is the only valid way to reduce variance

### Answer

B

### Why

Chen et al. note that computing pass@k from k samples "can have high
variance"; instead they "generate n ≥ k samples per task ... count the
number of correct samples c ≤ n", and compute the unbiased estimator.
With one sample, each problem's pass/fail is a coin flip weighted by its
true solve rate.

### Why not

- A) pass@1 is an expectation; estimating it from n samples keeps the
  metric and reduces noise.
- C) Temperature choice is a setting to report, not a definition.
- D) More problems help too, but more samples per problem also cut
  variance at fixed problems.

### Probe

Greedy decoding gives a deterministic score. Why not just use that for
the claim?

## ai-fundamentals-BR-03-eval-claims-defense-q07

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q07
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: order-steps
difficulty: 4
tags: [eval-protocol, power-analysis, contamination]
source: https://arxiv.org/abs/2411.00640
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps that make a model-comparison claim defensible.

### Steps

- A) Run both models on the same items and test the paired differences
- B) Check the eval set for overlap with each model's training data
- C) Fix the eval set, prompts and metric before seeing any results
- D) Report the effect size with its confidence interval
- E) Use a power analysis to confirm the set can detect the effect you
  care about

### Answer

C, E, B, A, D

### Why

Freezing the protocol first prevents tuning on the result. Miller
recommends "using power analysis to determine whether an eval ... is
capable of testing a hypothesis of interest" and "statistical inference
on the question-level paired differences". Decontamination before
running ensures the items measure what they claim to.

### Probe

Power analysis says you need 3× more items than you have. What are your
options besides writing more questions?

## ai-fundamentals-BR-03-eval-claims-defense-q08

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q08
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: mcq
difficulty: 5
tags: [llm-as-judge, self-enhancement-bias]
source: https://arxiv.org/abs/2306.05685
last-verified: 2026-09-26
status: verified
```

### Stem

Your team's model and its judge come from the same model family. You
insist on a second judge from another family plus a human spot-check. A
PM calls it overkill. Your best defense?

### Options

- A) Judges may favor their own family's answers; an outside judge and
  human checks test if the win survives that
- B) Judges from the same family cannot read each other's outputs, so the
  first judge's scores are invalid and must be discarded
- C) A second judge doubles the sample size, and that alone is enough to
  make any observed win statistically significant
- D) Human spot-checks are always more accurate than LLM judges, so the
  LLM judge scores should be replaced by humans entirely

### Answer

A

### Why

Zheng et al. describe "self-enhancement bias": "LLM judges may favor the
answers generated by themselves". A result that holds under an
independent judge and agrees with humans is robust to that bias; one that
vanishes was measuring the judge. They also report high agreement between
strong judges and humans once biases are handled, so the check is cheap
insurance, not a replacement.

### Why not

- B) Same-family judges read the outputs fine; the risk is preference.
- C) A second judge on the same items does not add independent samples.
- D) The paper finds strong judges agree with humans well; humans are a
  check, not a wholesale replacement.

### Probe

The two judges disagree on 25% of items. Whose verdict goes in the
report?

## ai-fundamentals-BR-03-eval-claims-defense-q09

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q09
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: predict-output
difficulty: 5
tags: [paired-test, standard-error, model-comparison]
source: https://arxiv.org/abs/2411.00640
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Two models on the same 1,000 questions differ on only 30 of them. What
prints (accuracy gap, unpaired SE of the gap, paired SE)?

### Code

```python
import math
a = [1] * 700 + [0] * 300                   # model A, per question
b = a[:]                                    # model B: same except 30 questions
for i in range(0, 20): b[i] = 0             # B loses 20 A got right
for i in range(700, 710): b[i] = 1          # B gains 10 A got wrong
n = len(a)
pa, pb = sum(a) / n, sum(b) / n
unpaired = math.sqrt(pa * (1 - pa) / n + pb * (1 - pb) / n)
d = [x - y for x, y in zip(a, b)]
md = sum(d) / n
paired = math.sqrt(sum((x - md) ** 2 for x in d) / (n - 1) / n)
print(round(pa - pb, 3), round(unpaired, 4), round(paired, 4))
```

### Options

- A) `0.01 0.0206 0.0206`
- B) `0.01 0.0055 0.0206`
- C) `0.01 0.0206 0.0055`
- D) `0.03 0.0206 0.0055`

### Answer

C

### Why

The two models agree on 970 questions, so those cancel in the paired
differences; only the 30 disagreements carry noise. The paired SE is
nearly 4× smaller, turning a gap that looks like 0.5 SE into about 1.8
SE. Miller recommends inference "on the question-level paired
differences, rather than the population-level summary statistics".

### Why not

- A) Assumes pairing gives no benefit.
- B) Swaps the two errors.
- D) Counts all 30 disagreements as the gap; 20 and 10 go in opposite
  directions.

### Probe

1.8 SE is still short of the usual 1.96. What is the honest sentence for
the report?

## ai-fundamentals-BR-03-eval-claims-defense-q10

```yaml
id: ai-fundamentals-BR-03-eval-claims-defense-q10
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-03-eval-claims-defense
format: what-breaks
difficulty: 5
tags: [contamination, fresh-test-sets, benchmark-transfer]
source: https://arxiv.org/abs/2405.00332
last-verified: 2026-09-26
status: verified
```

### Stem

What undermines the claim, and what evidence would defend it?

### Scenario

A team reports a large gain on a public math benchmark released three
years before their training data was collected. They ran no overlap
check, and they have no private test set.

### Options

- A) Part of the gain may be memorized benchmark items; a fresh set
  written to match it shows whether the gain transfers
- B) Nothing, because public benchmarks are filtered out of all web
  crawls automatically before any training data is assembled
- C) Math benchmarks cannot be contaminated, because every problem has a
  unique numeric answer that a model must compute each time
- D) The gain is certainly fake, and the only honest response is to drop
  the benchmark from the report without further analysis

### Answer

A

### Why

Zhang et al. built a fresh mirror set and found "accuracy drops of up to
8%, with several families of models showing evidence of systematic
overfitting", correlated with how likely models were to generate the
public items. A matched fresh set, an n-gram overlap check or an ordering
test turns suspicion into evidence either way.

### Why not

- B) Filtering is voluntary and imperfect; canaries exist because of that.
- C) Memorizing a problem includes memorizing its answer.
- D) Contamination is a hypothesis to test, not a verdict; many models
  held up on the fresh set.

### Probe

The fresh set shows a 2-point drop, within its error bar. What do you
claim now?
