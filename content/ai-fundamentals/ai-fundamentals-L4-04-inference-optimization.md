---
lesson: ai-fundamentals-L4-04-inference-optimization
title: "Quantization, batching & speculative decoding"
skill: ai-fundamentals
track: inference
level: L4
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L4-04-inference-optimization-q01

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q01
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: mcq
difficulty: 4
tags: [speculative-decoding, output-distribution]
source: https://arxiv.org/abs/2211.17192
last-verified: 2026-09-26
status: verified
```

### Stem

What does speculative decoding promise about the text it produces, and
where does its speedup come from?

### Options

- A) Slightly lower quality, traded for speed, because most tokens come
  from the small draft model instead of the large one
- B) The same output distribution as the large model; the speedup is from
  checking several drafted tokens in one pass
- C) Identical text to greedy decoding in every case, because a draft
  model can only propose the single most likely token
- D) Better quality than the large model, because two models vote on
  every token and the stronger candidate is always kept

### Answer

B

### Why

Leviathan et al. sample "from autoregressive models faster without any
changes to the outputs, by computing several tokens in parallel". A cheap
draft proposes tokens; one target-model pass scores them all, and a
rejection rule keeps the target distribution exact.

### Why not

- A) The acceptance rule makes accepted draft tokens distributed exactly
  as the target's.
- C) It works for sampling, not only greedy decoding.
- D) The output matches the target model; it is not an ensemble.

## ai-fundamentals-L4-04-inference-optimization-q02

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q02
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: predict-output
difficulty: 4
tags: [int8-quantization, absmax]
source: https://arxiv.org/abs/2208.07339
last-verified: 2026-09-26
status: verified
```

### Stem

Absmax int8 quantization of a small weight vector. What prints?

### Code

```python
import torch
x = torch.tensor([0.1, -0.5, 1.0, 0.3])
scale = 127 / x.abs().max()
print(torch.round(x * scale).to(torch.int8))
```

### Options

- A) `tensor([ 13, -64, 127,  38], dtype=torch.int8)`
- B) `tensor([ 0, -1,  1,  0], dtype=torch.int8)`
- C) `tensor([ 26, -128, 255,  77], dtype=torch.int8)`
- D) `tensor([ 13,  64, 127,  38], dtype=torch.int8)`

### Answer

A

### Why

Absmax maps the largest magnitude to 127 and scales everything else by
the same factor, then rounds. Dettmers et al. use this per-vector scaling
("separate normalization constants for each inner product"), dividing by
the scale again after the int8 matmul.

### Why not

- B) Rounds without scaling, which destroys the values.
- C) Scales to 255, an unsigned range int8 cannot hold.
- D) Loses the sign; int8 is signed.

## ai-fundamentals-L4-04-inference-optimization-q03

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q03
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: predict-output
difficulty: 5
tags: [outlier-features, int8-quantization]
source: https://arxiv.org/abs/2208.07339
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The same absmax scheme on a vector with one large outlier. What comes
back after quantize and dequantize?

### Code

```python
import torch
x = torch.tensor([0.02, -0.03, 0.05, 60.0])
scale = 127 / x.abs().max()
q = torch.round(x * scale)
print(q / scale)
```

### Options

- A) `tensor([ 0.0200, -0.0300,  0.0500, 60.0000])`
- B) `tensor([ 0.4724, -0.4724,  0.4724, 60.0000])`
- C) `tensor([ 0.0000, -0.0000,  0.0000,  0.0000])`
- D) `tensor([ 0.0000, -0.0000,  0.0000, 60.0000])`

### Answer

D

### Why

The outlier sets a step size of 60/127 ≈ 0.47, so every small value
rounds to zero. Dettmers et al. describe "large magnitude outlier
features that ruin quantization precision", which is why LLM.int8()
routes outlier dimensions through 16-bit math.

### Why not

- A) int8 cannot resolve 0.02 when its step is 0.47.
- B) Rounds small values up to one step; they round to the nearest step,
  which is zero.
- C) The outlier itself maps to 127 and survives.

## ai-fundamentals-L4-04-inference-optimization-q04

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q04
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: predict-output
difficulty: 3
tags: [quantization, weight-memory]
source: https://arxiv.org/abs/2210.17323
last-verified: 2026-09-26
status: verified
```

### Stem

Weight memory for a 7-billion-parameter model at 16, 8 and 4 bits per
weight. What prints (bits, GiB)?

### Code

```python
n = 7e9
for bits in [16, 8, 4]:
    print(bits, round(n * bits / 8 / 2**30, 2))
```

### Options

- A) `16 14.0` / `8 7.0` / `4 3.5`
- B) `16 13.04` / `8 13.04` / `4 13.04`
- C) `16 13.04` / `8 6.52` / `4 3.26`
- D) `16 104.31` / `8 52.15` / `4 26.08`

### Answer

C

### Why

Bytes = parameters × bits / 8, divided by 2³⁰ for GiB. Halving bits halves
weight memory, which is why GPTQ's "3 or 4 bits per weight" lets large
models fit on far less hardware. Activations and the KV cache come on
top.

### Why not

- A) Uses decimal gigabytes (10⁹), not GiB.
- B) Assumes quantization changes compute only, not storage.
- D) Forgets to divide bits by 8.

## ai-fundamentals-L4-04-inference-optimization-q05

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q05
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: predict-output
difficulty: 4
tags: [speculative-sampling, acceptance-rule]
source: https://arxiv.org/abs/2211.17192
last-verified: 2026-09-26
status: verified
```

### Stem

A drafted token has target probability `p` and draft probability `q`.
What acceptance probabilities print for (p=0.3, q=0.6) and (p=0.6, q=0.3)?

### Code

```python
def accept_prob(p, q): return min(1.0, p / q)
print(accept_prob(0.3, 0.6), accept_prob(0.6, 0.3))
```

### Options

- A) `0.5 1.0`
- B) `2.0 0.5`
- C) `0.3 0.6`
- D) `1.0 0.5`

### Answer

A

### Why

The draft token is kept "if q(x) ≤ p(x)", and otherwise rejected "with
probability 1 − p(x)/q(x)". A draft that over-proposes a token gets
trimmed back to the target's rate; under-proposed tokens are always kept
and topped up by the residual distribution.

### Why not

- B) Forgets the `min(1, ·)` cap and inverts the second case.
- C) Uses the target probability alone as the acceptance rate.
- D) Swaps the two cases.

## ai-fundamentals-L4-04-inference-optimization-q06

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q06
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: predict-output
difficulty: 4
tags: [speculative-decoding, expected-speedup]
source: https://arxiv.org/abs/2211.17192
last-verified: 2026-09-26
status: verified
```

### Stem

Acceptance rate `α = 0.8`, and the draft proposes `γ = 4` tokens per
round. How many tokens does each target-model call produce on average?

### Code

```python
alpha, gamma = 0.8, 4
print(round((1 - alpha ** (gamma + 1)) / (1 - alpha), 2))
```

### Options

- A) `5.0`
- B) `3.36`
- C) `4.0`
- D) `0.8`

### Answer

B

### Why

Leviathan et al.'s expected count is `(1 − α^(γ+1)) / (1 − α)`: accepted
drafts plus the one token the target always contributes. At α = 0.8,
each expensive call yields about 3.4 tokens instead of 1, before
subtracting the draft model's own cost.

### Why not

- A) Assumes every draft is accepted, plus the bonus token.
- C) Assumes all four drafts are always accepted but no bonus token.
- D) Confuses the acceptance rate with the token count.

## ai-fundamentals-L4-04-inference-optimization-q07

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q07
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: debug-snippet
difficulty: 5
tags: [speculative-sampling, residual-distribution]
source: https://arxiv.org/abs/2211.17192
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A speculative sampler's exact output distribution should equal the
target `p = [0.5, 0.3, 0.2]`, but this prints `tensor([0.2000, 0.6000,
0.2000])`, the draft's. What is the bug?

### Code

```python
import torch
p = torch.tensor([0.5, 0.3, 0.2])        # target model
q = torch.tensor([0.2, 0.6, 0.2])        # draft model
accepted = q * torch.clamp(p / q, max=1.0)
residual = torch.clamp(q - p, min=0)
residual = residual / residual.sum()
final = accepted + (1 - accepted.sum()) * residual
print(final)
```

### Options

- A) The acceptance ratio must be `q / p`, not `p / q`, so the draft's
  preferred tokens are accepted more often than they are now
- B) The residual must not be renormalized, because dividing by its sum
  gives rejected mass to tokens that were never proposed
- C) The residual uses `q − p`; it must be `max(0, p − q)` so rejected
  draws land where the target has more mass than the draft
- D) The clamp at 1.0 must be removed, because capping the ratio is what
  lets the draft distribution leak into the final output

### Answer

C

### Why

After a rejection, Leviathan et al. resample from
`p′(x) = norm(max(0, p(x) − q(x)))`: exactly the mass the draft
under-proposed. With `q − p` the correction goes to tokens the draft
already over-proposed, and the result collapses to `q`. Fixed, the same
code prints `tensor([0.5000, 0.3000, 0.2000])`.

### Why not

- A) `p/q` is right; `q/p` would accept over-proposed tokens more.
- B) Renormalizing the residual is part of the algorithm.
- D) Without the cap, acceptance "probabilities" exceed 1.

## ai-fundamentals-L4-04-inference-optimization-q08

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q08
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: mcq
difficulty: 4
tags: [llm-int8, mixed-precision-decomposition, outliers]
source: https://arxiv.org/abs/2208.07339
last-verified: 2026-09-26
status: verified
```

### Stem

How does LLM.int8() keep outlier features from ruining 8-bit matrix
multiplication?

### Options

- A) It clips every activation to a fixed range before quantizing, so
  outliers can no longer stretch the quantization scale
- B) It retrains the model with a penalty on large activations, so that
  outlier features never appear in the first place
- C) It stores weights in 8 bits but runs every matrix multiplication in
  FP32, so quantization error never reaches the output
- D) It splits out the few outlier feature dimensions into a 16-bit
  matmul and runs more than 99.9% of values in 8-bit

### Answer

D

### Why

Dettmers et al. use "a new mixed-precision decomposition scheme, which
isolates the outlier feature dimensions into a 16-bit matrix
multiplication while still more than 99.9% of values are multiplied in
8-bit". The outliers are rare but systematic, so isolating them is cheap.

### Why not

- A) Clipping destroys the outliers, which carry important signal.
- B) LLM.int8() is post-training; no retraining.
- C) Running everything in FP32 gives up the speed and memory benefit.

## ai-fundamentals-L4-04-inference-optimization-q09

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q09
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: what-breaks
difficulty: 4
tags: [batching, continuous-batching, serving]
source: https://arxiv.org/abs/2309.06180
last-verified: 2026-09-26
status: verified
```

### Stem

What happens to throughput and latency, and what fixes it?

### Scenario

A server groups 16 requests into a batch and returns results only when
all 16 finish generating. Most replies are 50 tokens, but one in each
batch runs to 2,000 tokens.

### Options

- A) Throughput is unaffected, because the 15 finished sequences stop
  using compute as soon as they emit their end token
- B) Short requests wait on the longest and slots idle; per-iteration
  batching lets done requests leave and new ones join
- C) The server rejects the long request, because static batches must
  hold sequences of the same length throughout generation
- D) Latency drops for the short requests, because the long one soaks
  up the compute that would otherwise slow the rest down

### Answer

B

### Why

With request-level batching, 15 slots finish early and stay padded until
the longest sequence ends. Kwon et al. describe iteration-level
scheduling: "After each iteration, completed requests are removed from
the batch, and new ones are added", so "a new request can be processed
after waiting for a single iteration".

### Why not

- A) In a static batch, finished slots still occupy the batch.
- C) Static batching pads; it does not reject.
- D) Short requests wait longer, not shorter.

## ai-fundamentals-L4-04-inference-optimization-q10

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q10
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: mcq
difficulty: 4
tags: [gptq, post-training-quantization]
source: https://arxiv.org/abs/2210.17323
last-verified: 2026-09-26
status: verified
```

### Stem

What kind of method is GPTQ?

### Options

- A) A quantization-aware training method that retrains the whole model
  from scratch with low-precision weights in the loop
- B) An activation quantization method that converts each layer's inputs
  to 4 bits at run time while leaving the weights at 16 bits
- C) A one-shot post-training method that quantizes weights layer by
  layer using approximate second-order information
- D) A pruning method that deletes the smallest weights and stores the
  remaining ones in their original 16-bit format

### Answer

C

### Why

Frantar et al.: GPTQ is "a new one-shot weight quantization method based
on approximate second-order information", reaching "3 or 4 bits per
weight, with negligible accuracy degradation" without retraining. It
compensates each rounding error by adjusting weights not yet quantized.

### Why not

- A) GPTQ needs no training run, only a small calibration set.
- B) GPTQ quantizes weights, not activations.
- D) GPTQ rounds weights; it does not prune them.

## ai-fundamentals-L4-04-inference-optimization-q11

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q11
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: fill-blank
difficulty: 4
tags: [speculative-sampling, residual-distribution]
source: https://arxiv.org/abs/2211.17192
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the residual keeps only the mass the draft
under-proposed; the run prints `tensor([0.5000, 0.3000, 0.2000])`.

### Code

```python
import torch
p = torch.tensor([0.5, 0.3, 0.2])
q = torch.tensor([0.2, 0.6, 0.2])
accepted = q * torch.clamp(p / q, max=1.0)
residual = torch.clamp(p - q, min=____)
residual = residual / residual.sum()
print(accepted + (1 - accepted.sum()) * residual)
```

### Answer

`0` (accepted: `0.0`)

### Why

`norm(max(0, p − q))` drops tokens where the draft already over-proposed
(negative differences) and spreads the rejected mass over the rest.
Accepted mass plus residual mass reproduces `p` exactly.

## ai-fundamentals-L4-04-inference-optimization-q12

```yaml
id: ai-fundamentals-L4-04-inference-optimization-q12
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-04-inference-optimization
format: what-breaks
difficulty: 4
tags: [speculative-decoding, draft-model, acceptance-rate]
source: https://arxiv.org/abs/2211.17192
last-verified: 2026-09-26
status: verified
```

### Stem

What happens to output quality and to latency?

### Scenario

A team pairs its large model with a tiny, generic draft model whose
acceptance rate on their domain measures `α = 0.2`. They draft `γ = 8`
tokens per round.

### Options

- A) Quality drops sharply, because a poor draft model injects its own
  low-quality tokens straight into the output
- B) Latency improves about 8×, because eight tokens are proposed per
  round whatever the acceptance rate turns out to be
- C) Generation fails, because the algorithm requires an acceptance rate
  above 0.5 before it can produce any tokens at all
- D) Quality is unchanged, but each target call yields about 1.25 tokens,
  so paying for the draft can make it slower

### Answer

D

### Why

Rejection sampling keeps the output distribution exact whatever the
draft, so quality holds. The expected yield is `(1 − 0.2⁹)/(1 − 0.2) ≈
1.25` tokens per target call; running the draft 8 times per round can
cost more than that saves. Leviathan et al.: "If α > c, there exists γ
for which we'll get an improvement", where `c` is the draft's cost
relative to the target.

### Why not

- A) Rejected tokens are resampled from the target's residual.
- B) Proposed is not accepted; the yield depends on α.
- C) Any α works; low α just removes the speedup.
