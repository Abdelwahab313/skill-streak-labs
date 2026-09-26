---
lesson: ai-fundamentals-L3-07-evaluating-models
title: "Evaluating models: perplexity to benchmarks"
skill: ai-fundamentals
track: evaluation-reliability
level: L3
status: verified
version-pin: "PyTorch 2.14.0 (CPU), NumPy 2.5.3"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L3-07-evaluating-models-q01

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q01
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: mcq
difficulty: 3
tags: [perplexity, cross-entropy]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cross_entropy.html
last-verified: 2026-09-26
status: verified
```

### Stem

How is a language model's perplexity on a text computed?

### Options

- A) The share of tokens the model ranks first, inverted, so a model
  that is right half the time has perplexity 2
- B) The number of distinct tokens the model generated on the text,
  divided by the total number of tokens it produced
- C) The exponential of the mean negative log-probability the model
  assigns to each actual next token in the text
- D) The average probability the model gives the correct next token,
  multiplied by the size of the model's vocabulary

### Answer

C

### Why

Perplexity is `exp(mean cross-entropy)` in nats: `exp(−(1/N) Σ log p(xᵢ |
x₍<ᵢ₎))`. It reads as an effective branching factor: perplexity 50 means
the model is as uncertain as a uniform choice among 50 tokens.

### Why not

- A) Top-1 accuracy ignores how much probability the right token got.
- B) Measures output diversity, not how well the model predicts text.
- D) Averages probabilities instead of log-probabilities and adds an
  arbitrary vocabulary factor.

## ai-fundamentals-L3-07-evaluating-models-q02

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q02
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: predict-output
difficulty: 3
tags: [perplexity, uniform-baseline]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cross_entropy.html
last-verified: 2026-09-26
status: verified
```

### Stem

A model that gives every one of 50 tokens the same score. What prints
(loss in nats, then perplexity)?

### Code

```python
import torch, math, torch.nn.functional as F
logits = torch.zeros(4, 50)                  # same score for all 50 tokens
targets = torch.tensor([3, 17, 42, 8])
loss = F.cross_entropy(logits, targets)
print(round(loss.item(), 3), round(math.exp(loss.item()), 1))
```

### Options

- A) `0.02 1.0`
- B) `3.912 50.0`
- C) `5.644 282.8`
- D) `3.912 25.0`

### Answer

B

### Why

Equal logits give each token probability 1/50, so the loss is `ln 50 ≈
3.912` and perplexity is 50: exactly the vocabulary size. Any trained
model should beat this uniform baseline; perplexity near it means
nothing was learned.

### Why not

- A) Treats 1/50 as the loss rather than the probability.
- C) Uses log base 2 (bits) for the loss, then exponentiates with e.
- D) Halves the perplexity, as if two tokens were always ruled out.

## ai-fundamentals-L3-07-evaluating-models-q03

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q03
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: predict-output
difficulty: 3
tags: [perplexity, branching-factor]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cross_entropy.html
last-verified: 2026-09-26
status: verified
```

### Stem

A model assigns probability 0.5 to each correct next token. What is its
perplexity?

### Code

```python
import torch
p_correct = torch.tensor([0.5, 0.5, 0.5, 0.5])
print(round(torch.exp(-torch.log(p_correct).mean()).item(), 2))
```

### Options

- A) `0.5`
- B) `0.69`
- C) `1.0`
- D) `2.0`

### Answer

D

### Why

`exp(−ln 0.5) = 1/0.5 = 2`: the model is as unsure as a fair coin flip at
each step. Perplexity is the inverse of the geometric mean probability
of the correct tokens, so its floor is 1 (always certain and right).

### Why not

- A) The probability itself, not its inverse.
- B) The loss `ln 2` in nats, before exponentiating.
- C) The perplexity of a perfect model.

## ai-fundamentals-L3-07-evaluating-models-q04

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q04
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: predict-output
difficulty: 4
tags: [perplexity, tokenizer-dependence, bits-per-byte]
source: https://arxiv.org/abs/2101.00027
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Two models assign the same total probability to the same text (20 nats),
but their tokenizers split it into 10 and 20 tokens. What perplexities
print?

### Code

```python
import math
total_nll = 20.0                             # nats for the same text
for n_tokens in [10, 20]:
    print(n_tokens, round(math.exp(total_nll / n_tokens), 3))
```

### Options

- A) `10 7.389` / `20 2.718`
- B) `10 7.389` / `20 7.389`
- C) `10 2.718` / `20 7.389`
- D) `10 20.0` / `20 20.0`

### Answer

A

### Why

Per-token perplexity divides by the token count, so a tokenizer that
cuts text finer looks better with identical predictions. Gao et al.
prefer bits per UTF-8 byte "due to its invariance to different
tokenization schemes"; compare models across tokenizers only on a
byte- or character-normalized metric.

### Why not

- B) Assumes perplexity depends only on total probability; it is a
  per-token average.
- C) Reverses the effect of the token count.
- D) Reports total loss, not perplexity.

## ai-fundamentals-L3-07-evaluating-models-q05

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q05
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: predict-output
difficulty: 4
tags: [pass-at-k, code-evaluation]
source: https://arxiv.org/abs/2107.03374
last-verified: 2026-09-26
status: verified
```

### Stem

10 samples for a coding task, 3 pass the tests. What does the Chen et al.
estimator give for pass@1 and pass@5?

### Code

```python
import numpy as np
def pass_at_k(n, c, k):
    if n - c < k: return 1.0
    return 1.0 - np.prod(1.0 - k / np.arange(n - c + 1, n + 1))
print(round(pass_at_k(10, 3, 1), 4), round(pass_at_k(10, 3, 5), 4))
```

### Options

- A) `0.3 1.5`
- B) `0.3 0.8319`
- C) `0.3 0.9167`
- D) `0.3 0.3`

### Answer

C

### Why

pass@k is the chance that at least one of `k` samples drawn without
replacement from the `n` passes: `1 − C(n−c, k)/C(n, k)` = 1 − 21/252 ≈
0.917 for k = 5. Chen et al. give this "numerically stable script for
calculating an unbiased estimate of pass@k".

### Why not

- A) Multiplies pass@1 by `k`, which can exceed 1.
- B) `1 − (1 − 0.3)⁵`, the plug-in formula the paper shows "results in a
  consistent underestimate".
- D) Assumes more samples cannot help.

## ai-fundamentals-L3-07-evaluating-models-q06

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q06
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: mcq
difficulty: 4
tags: [pass-at-k, estimator-bias]
source: https://arxiv.org/abs/2107.03374
last-verified: 2026-09-26
status: verified
```

### Stem

A PR reports pass@10 as `1 − (1 − p̂)^10`, where `p̂` is the measured
pass@1. What is the reviewer's objection?

### Options

- A) The formula ignores the unit tests, so it measures style instead of
  whether the generated code actually works
- B) It is a biased estimate that consistently underestimates pass@k; use
  the unbiased estimator over `n ≥ k` samples instead
- C) The formula overestimates pass@k because it counts duplicate
  correct samples more than once in the total
- D) pass@k can only be computed for `k = 1`; any larger `k` needs a
  separate human evaluation of each solution

### Answer

B

### Why

Chen et al.: estimating pass@k "with 1 − (1 − p̂)^k using the empirical
pass@1, results in a consistent underestimate". Their estimator draws
`n ≥ k` samples, counts correct ones `c`, and computes `1 − C(n−c,
k)/C(n, k)`, which is unbiased.

### Why not

- A) `p̂` itself comes from unit tests; the flaw is statistical.
- C) The bias runs the other way: it underestimates.
- D) pass@k is defined for any `k` up to `n`.

## ai-fundamentals-L3-07-evaluating-models-q07

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q07
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: debug-snippet
difficulty: 4
tags: [perplexity, padding, ignore-index]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cross_entropy.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

An eval script reports perplexity `12.1` on padded batches, far better
than the same model scores unpadded. What is the bug?

### Code

```python
import torch, math, torch.nn.functional as F
torch.manual_seed(0)
logits = torch.randn(1, 6, 100)
logits[0, 3:, 0] = 20.0                               # model is sure about padding
targets = torch.tensor([[5, 9, 2, 0, 0, 0]])          # 0 = padding id
loss = F.cross_entropy(logits.view(-1, 100), targets.view(-1))
print(round(math.exp(loss.item()), 1))
```

### Options

- A) The logits need a softmax before `cross_entropy`, because the
  function expects probabilities rather than raw scores
- B) The perplexity must use `math.exp2`, because `cross_entropy` returns
  its loss in bits rather than in nats
- C) The batch dimension must be kept, because flattening it with `view`
  mixes tokens from different sequences together
- D) Padding positions count as easy predictions; pass `ignore_index=0`
  so only the three real tokens enter the mean

### Answer

D

### Why

`cross_entropy` averages over every target, so three near-zero losses on
padding drag the mean down. With `ignore_index=0` the same run prints
146.8, the model's real perplexity on the text. Masking padding is a
standard eval pitfall.

### Why not

- A) `cross_entropy` takes raw logits and applies log-softmax itself.
- B) PyTorch's cross-entropy uses the natural log, so `exp` is right.
- C) Flattening keeps each position paired with its own target.

## ai-fundamentals-L3-07-evaluating-models-q08

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q08
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: what-breaks
difficulty: 3
tags: [bleu, functional-correctness, code-evaluation]
source: https://arxiv.org/abs/2107.03374
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong with the ranking?

### Scenario

A team compares code-generation models by BLEU score against one
reference solution per task, and ships the top scorer. No generated code
is executed during the evaluation.

### Options

- A) Correct programs written differently from the reference score low,
  while near-copies with a bug can score high
- B) Nothing, because BLEU and unit-test pass rates rank code models the
  same way whenever there is a reference solution
- C) BLEU crashes on code, because it only accepts natural-language
  sentences with ordinary punctuation and spacing
- D) Every model gets the same score, because BLEU ignores identifiers
  and keywords and compares only the code's layout

### Answer

A

### Why

Chen et al.: "match-based metrics are unable to account for the large and
complex space of programs functionally equivalent to a reference
solution". They evaluate by functional correctness instead: run the code
against unit tests.

### Why not

- B) The paper shows BLEU "may not be a reliable indicator of functional
  correctness".
- C) BLEU runs on any token sequence; it just measures the wrong thing.
- D) BLEU compares n-grams of tokens, identifiers included.

## ai-fundamentals-L3-07-evaluating-models-q09

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q09
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: mcq
difficulty: 3
tags: [benchmarks, mmlu, multiple-choice]
source: https://arxiv.org/abs/2009.03300
last-verified: 2026-09-26
status: verified
```

### Stem

What does a knowledge benchmark such as MMLU measure, and what is its
chance baseline?

### Options

- A) Fluency of long-form writing, graded by humans; a random model
  scores zero because it cannot write sentences
- B) Perplexity on a fixed corpus of textbooks; a random model scores
  the vocabulary size because it predicts uniformly
- C) Speed of answering, in tokens per second; the baseline depends on
  the hardware the benchmark is run on
- D) Multiple-choice accuracy across 57 subjects; with four options per
  question, random guessing scores about 25%

### Answer

D

### Why

Hendrycks et al.: "The test covers 57 tasks including elementary
mathematics, US history, computer science, law, and more", as
four-option multiple choice. A score must be read against the 25% chance
floor, not against zero.

### Why not

- A) Answers are graded automatically by the chosen letter.
- B) The benchmark scores accuracy, not perplexity.
- C) Latency is not what the test measures.

## ai-fundamentals-L3-07-evaluating-models-q10

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q10
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: predict-output
difficulty: 4
tags: [standard-error, eval-statistics]
source: https://arxiv.org/abs/2411.00640
last-verified: 2026-09-26
status: verified
```

### Stem

A model scores 70% on 1,000 independent questions. What is the standard
error of that accuracy?

### Code

```python
import math
p, n = 0.70, 1000
print(round(math.sqrt(p * (1 - p) / n), 4))
```

### Options

- A) `0.21`
- B) `0.0145`
- C) `0.0002`
- D) `0.4583`

### Answer

B

### Why

Miller recommends "computing standard errors of the mean using the
Central Limit Theorem". SE ≈ 1.45 points, so a 95% interval is about
±2.8 points: a 1-point gap between two models on this set is noise.

### Why not

- A) The variance `p(1−p)` without dividing by `n` or taking the root.
- C) Divides the variance by `n` but forgets the square root.
- D) The per-question standard deviation, not the error of the mean.

## ai-fundamentals-L3-07-evaluating-models-q11

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q11
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: fill-blank
difficulty: 2
tags: [perplexity, cross-entropy]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cross_entropy.html
last-verified: 2026-09-26
status: verified
```

### Stem

Turn a mean cross-entropy loss of 2.0 nats into a perplexity.

### Code

```python
import torch
loss = torch.tensor(2.0)
print(round(torch.____(loss).item(), 3))
```

### Answer

`exp`

### Why

Perplexity is `e` raised to the mean loss in nats: `e² ≈ 7.389`. PyTorch's
cross-entropy uses the natural log, so `exp` (not `exp2` or `10**`)
inverts it.

## ai-fundamentals-L3-07-evaluating-models-q12

```yaml
id: ai-fundamentals-L3-07-evaluating-models-q12
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-07-evaluating-models
format: mcq
difficulty: 3
tags: [few-shot, in-context-learning, evaluation-setup]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

A results table says "5-shot". What does that setting mean?

### Options

- A) Five solved examples are placed in the prompt before each test
  question, and the model's weights are not updated
- B) The model is fine-tuned for five epochs on the benchmark's training
  split before it answers the test questions
- C) The model gets five attempts per question, and the question counts
  as solved if any one of the attempts is right
- D) The benchmark is split into five parts, and the reported score is
  the best of the five resulting part scores

### Answer

A

### Why

Brown et al. evaluate "without any gradient updates or fine-tuning, with
tasks and few-shot demonstrations specified purely via text interaction
with the model". Shot count changes scores, so comparisons are fair only
at the same setting.

### Why not

- B) That is fine-tuning, which few-shot evaluation explicitly avoids.
- C) Multiple attempts describe pass@k-style scoring.
- D) Best-of-splits would inflate scores; it is not what shots mean.
