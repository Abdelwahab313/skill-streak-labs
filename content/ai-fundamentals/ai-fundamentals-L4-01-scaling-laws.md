---
lesson: ai-fundamentals-L4-01-scaling-laws
title: "Scaling laws & compute-optimal training"
skill: ai-fundamentals
track: training-alignment
level: L4
status: verified
version-pin: "Python 3.12.14"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L4-01-scaling-laws-q01

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q01
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: mcq
difficulty: 4
tags: [scaling-laws, power-law]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
```

### Stem

What was the central empirical finding of Kaplan et al. on language-model
loss?

### Options

- A) Loss depends mostly on architecture details such as depth versus
  width, and only weakly on total size or data
- B) Loss follows smooth power laws in parameters, data and compute, and
  depends only weakly on model shape
- C) Loss falls linearly with parameter count until a fixed threshold,
  after which extra parameters bring no gain
- D) Loss is unpredictable across scales, so every size must be trained
  in full before its quality can be known

### Answer

B

### Why

The paper: "Performance depends strongly on scale, weakly on model shape",
and it has "a power-law relationship with each individual factor when not
bottlenecked by the other two". Smooth power laws are what make it
possible to predict a large run from small ones.

### Why not

- A) Reverses the finding: shape mattered little within reasonable
  limits.
- C) The relationship is a power law with no hard plateau in the range
  studied.
- D) Predictability across scales is the point of the paper.

## ai-fundamentals-L4-01-scaling-laws-q02

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q02
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: predict-output
difficulty: 4
tags: [training-compute, flops-estimate]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
```

### Stem

Training compute for a 1B-parameter model on 20B tokens, by the standard
estimate. What prints?

### Code

```python
n_params, n_tokens = 1e9, 20e9
print(f"{6 * n_params * n_tokens:.1e}")
```

### Options

- A) `1.2e+20`
- B) `4.0e+19`
- C) `2.0e+19`
- D) `1.2e+11`

### Answer

A

### Why

Kaplan et al. estimate training compute as "C ≈ 6N floating point
operators per training token": about 2N for the forward pass and twice
that for the backward pass. 6 × 10⁹ × 2×10¹⁰ = 1.2×10²⁰ FLOPs.

### Why not

- B) Counts the forward pass only (2ND).
- C) Counts one FLOP per parameter per token.
- D) Reads 20B tokens as 20, dropping the 10⁹.

## ai-fundamentals-L4-01-scaling-laws-q03

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q03
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: predict-output
difficulty: 5
tags: [power-law, parameter-scaling]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Kaplan et al. fit `L(N) = (N_c/N)^α_N` with `α_N ≈ 0.076`. Growing the
model 10× (data not a bottleneck) multiplies the loss by what factor?

### Code

```python
alpha_N = 0.076
print(round(10 ** -alpha_N, 3))
```

### Options

- A) `0.1`
- B) `0.5`
- C) `0.839`
- D) `0.924`

### Answer

C

### Why

`L(10N)/L(N) = 10^(−0.076) ≈ 0.839`: a 10× larger model cuts loss by only
about 16%. Small exponents are why each visible gain costs an order of
magnitude more parameters or compute.

### Why not

- A) Assumes loss is inversely proportional to size (exponent 1).
- B) Assumes an exponent near 0.3.
- D) Uses `1 − α_N`, a linear reading of a power law.

## ai-fundamentals-L4-01-scaling-laws-q04

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q04
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: predict-output
difficulty: 4
tags: [compute-optimal, chinchilla-scaling]
source: https://arxiv.org/abs/2203.15556
last-verified: 2026-09-26
status: verified
```

### Stem

Under Hoffmann et al.'s result (optimal `N` and `D` each grow as about
`C^0.5`), a team gets 4× the compute. How should parameters and tokens
each scale?

### Code

```python
compute_multiplier = 4
a = b = 0.5                                  # N_opt ∝ C^a, D_opt ∝ C^b
print(compute_multiplier ** a, compute_multiplier ** b)
```

### Options

- A) `4.0 1.0`
- B) `1.0 4.0`
- C) `4.0 4.0`
- D) `2.0 2.0`

### Answer

D

### Why

"The model size and the number of training tokens should be scaled
equally: for every doubling of model size the number of training tokens
should also be doubled." Since C ≈ 6ND, doubling both uses exactly 4× the
compute.

### Why not

- A) Spends all new compute on size, close to the earlier Kaplan-style
  allocation.
- B) Spends all new compute on data.
- C) Would need 16× the compute, since C grows with N·D.

## ai-fundamentals-L4-01-scaling-laws-q05

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q05
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: mcq
difficulty: 4
tags: [compute-optimal, undertrained-models]
source: https://arxiv.org/abs/2203.15556
last-verified: 2026-09-26
status: verified
```

### Stem

What did Hoffmann et al. conclude about the large language models of
their time?

### Options

- A) They were significantly undertrained: for their compute, they were
  too large and saw too few tokens
- B) They were overtrained: at the same compute, a larger model trained
  on fewer tokens would have scored better
- C) They were compute-optimal already, so further gains could only come
  from better data rather than a new allocation
- D) Their size did not matter, since only the number of training tokens
  predicted their final loss at a fixed budget

### Answer

A

### Why

The paper: "current large language models are significantly
undertrained, a consequence of the recent focus on scaling language
models whilst keeping the amount of training data constant". Its
compute-optimal model used the same budget with fewer parameters and 4×
more data, and outperformed the larger one.

### Why not

- B) The opposite direction from the finding.
- C) The paper's point is that the allocation was wrong.
- D) Both size and tokens matter; the claim is about their balance.

## ai-fundamentals-L4-01-scaling-laws-q06

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q06
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: predict-output
difficulty: 4
tags: [training-time, mfu, capacity-planning]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
```

### Stem

The 1.2×10²⁰-FLOP run on 8 accelerators at 10¹⁵ peak FLOP/s each, reaching
40% utilization. How long does it take?

### Code

```python
flops = 1.2e20
gpus, peak_flops, mfu = 8, 1e15, 0.4
print(round(flops / (gpus * peak_flops * mfu) / 3600, 1), "hours")
```

### Options

- A) `4.2 hours`
- B) `10.4 hours`
- C) `83.3 hours`
- D) `1.3 hours`

### Answer

B

### Why

Time = FLOPs ÷ (devices × peak × utilization) = 1.2e20 ÷ 3.2e15 ≈ 37,500 s.
Real runs never reach peak; the fraction achieved (model FLOPs
utilization) often decides whether a plan fits the budget.

### Why not

- A) Assumes 100% utilization.
- C) Uses one accelerator instead of eight.
- D) Divides by the 8 devices twice.

## ai-fundamentals-L4-01-scaling-laws-q07

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q07
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: debug-snippet
difficulty: 4
tags: [flops-estimate, backward-pass]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A budget planner's training estimate comes out 3× below the finance
team's actual bill. It prints `4.0e+19`. What is wrong?

### Code

```python
n_params, n_tokens = 1e9, 20e9
est = 2 * n_params * n_tokens
print(f"{est:.1e}")
```

### Options

- A) It counts embedding parameters, which inflate `N` and should be
  excluded before multiplying by the token count
- B) It uses tokens instead of training steps, and the formula needs the
  number of optimizer updates in place of tokens
- C) It uses float64 arithmetic, which rounds large FLOP counts down by a
  factor that grows with the size of the model
- D) `2ND` counts only the forward pass; training adds a backward pass
  of about twice that, giving `6ND`

### Answer

D

### Why

A forward pass costs about 2 FLOPs per parameter per token (a multiply
and an add). Kaplan et al. add "the backwards pass (approximately twice
the compute as the forwards pass)" to get C ≈ 6N per token. `2ND` is the
right estimate for inference, not training.

### Why not

- A) Excluding embeddings lowers the estimate further, the wrong
  direction.
- B) Kaplan's `6NBS` equals `6ND`, since batch size × steps = tokens.
- C) Float64 represents these magnitudes with ample precision.

## ai-fundamentals-L4-01-scaling-laws-q08

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q08
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: what-breaks
difficulty: 5
tags: [compute-optimal, allocation]
source: https://arxiv.org/abs/2203.15556
last-verified: 2026-09-26
status: verified
```

### Stem

How does the big model compare with a compute-optimal alternative?

### Scenario

With a fixed compute budget, a team follows the older advice of
"training very large models on a relatively modest amount of data" and
trains a model 4× larger than the compute-optimal size, on 4× fewer
tokens.

### Options

- A) It wins clearly, because larger models are always more
  sample-efficient and so extract more from each token they see
- B) It ties exactly, because the same FLOPs always produce the same
  final loss however the budget is split between N and D
- C) It loses to a smaller model trained on more tokens with the same
  FLOPs, and it also costs more to serve for every request
- D) It cannot be trained at all, because the budget is exceeded as soon
  as the model is larger than the compute-optimal size

### Answer

C

### Why

Hoffmann et al. show the loss at fixed compute is minimized at a
specific balance of N and D; far from it, loss is worse. Their
compute-optimal model used the same budget as a much larger one and
"uniformly and significantly outperforms" it, while being cheaper per
token at inference.

### Why not

- A) Sample efficiency does not compensate for too few tokens at fixed
  compute.
- B) The IsoFLOP curves are U-shaped; the split matters.
- D) Compute is `6ND`; a larger N with smaller D fits the same budget.

## ai-fundamentals-L4-01-scaling-laws-q09

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q09
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: mcq
difficulty: 4
tags: [inference-cost, overtraining]
source: https://arxiv.org/abs/2401.00448
last-verified: 2026-09-26
status: verified
```

### Stem

A model will serve about a billion requests. Why might the team train it
smaller and longer than the compute-optimal recipe says?

### Options

- A) Compute-optimal recipes assume a fixed dataset, and serving at scale
  produces new training data that must be used
- B) Smaller models reach a lower final loss at any training budget, so
  the compute-optimal size is always too large
- C) Longer training is needed to fit a bigger context window, which
  large deployments require for long user prompts
- D) Compute-optimal recipes ignore inference cost; a smaller model is
  cheaper per request, which repays extra training

### Answer

D

### Why

Sardana et al. note the compute-optimal laws "neglect to include the cost
of inference" and find that teams "expecting reasonably large inference
demand (~1B requests) should train models smaller and longer" than the
compute-optimal recipe. Total cost is training plus serving.

### Why not

- A) The recipe's input is compute, not a dataset tied to serving.
- B) At a fixed training budget, the compute-optimal size gives the
  lowest loss.
- C) Context length is a separate architecture and training choice.

## ai-fundamentals-L4-01-scaling-laws-q10

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q10
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: fill-blank
difficulty: 4
tags: [training-compute, flops-estimate]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the constant in the standard estimate of dense-Transformer
training FLOPs.

### Code

```python
def train_flops(n_params, n_tokens):
    return ____ * n_params * n_tokens
print(f"{train_flops(7e9, 1e12):.1e}")
```

### Answer

`6`

### Why

About 2 FLOPs per parameter per token forward and about 4 backward
(Kaplan et al.: "C ≈ 6N floating point operators per training token").
The estimate ignores the attention term that grows with context length,
which is small when `d_model` is large relative to context.

## ai-fundamentals-L4-01-scaling-laws-q11

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q11
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: order-steps
difficulty: 4
tags: [isoflop, scaling-law-fitting]
source: https://arxiv.org/abs/2203.15556
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of the IsoFLOP method for choosing a model size at a
target budget.

### Steps

- A) Fit a power law of optimal size (and tokens) against compute
- B) For several fixed FLOP budgets, train a range of model sizes
- C) Read off the model size and token count for the target budget
- D) At each budget, find the model size with the lowest final loss

### Answer

B, D, A, C

### Why

Hoffmann et al. "vary the model size for a fixed set of 9 different
training FLOP counts" and take the loss minimum of each curve. The minima
across budgets define `N_opt(C)`, which is extrapolated to the target.

## ai-fundamentals-L4-01-scaling-laws-q12

```yaml
id: ai-fundamentals-L4-01-scaling-laws-q12
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-01-scaling-laws
format: mcq
difficulty: 4
tags: [scaling-laws, extrapolation, limits]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
```

### Stem

A lead cites a fitted scaling law to promise a specific benchmark score
at 100× the current compute. What is the strongest objection?

### Options

- A) Scaling laws only apply to image models, so they say nothing about
  the loss of a language model at any compute budget
- B) The fit covers pretraining loss in a tested range; extrapolating
  100× and mapping loss to a score both need evidence
- C) Scaling laws predict that loss stops improving at 10× compute, so a
  100× run is guaranteed to give no benefit at all
- D) Fitted scaling laws depend on the random seed, so each fit gives a
  different exponent and none can be used to plan

### Answer

B

### Why

Kaplan et al. fit cross-entropy loss "within reasonable limits" of the
sizes they trained; the law says nothing directly about a downstream
score. Both steps, going 100× past the data and turning loss into a
benchmark number, need their own evidence.

### Why not

- A) The paper is about language models.
- C) No such plateau is claimed.
- D) The fits were stable enough across runs to plan with; seed noise is
  not the main risk.
