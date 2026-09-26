---
lesson: ai-fundamentals-L2-07-sampling-temperature
title: Sampling: temperature, top-k, top-p
skill: ai-fundamentals
track: inference
level: L2
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L2-07-sampling-temperature-q01

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q01
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: mcq
difficulty: 2
tags: [temperature, softmax]
source: https://arxiv.org/abs/1503.02531
last-verified: 2026-09-26
status: verified
```

### Stem

What does the sampling temperature `T` do to the next-token distribution?

### Options

- A) It divides the logits by `T` before the softmax, so `T > 1` flattens
  the distribution and `T < 1` sharpens it
- B) It adds random noise of size `T` to each probability after the
  softmax, then renormalizes so they sum to 1 again
- C) It removes every token whose probability is below `T`, then samples
  from whatever tokens remain above that cutoff
- D) It multiplies the logits by `T` before the softmax, so a higher
  temperature makes the top token more likely

### Answer

A

### Why

The softmax with temperature is `exp(z_i/T) / Σ_j exp(z_j/T)`; Hinton et
al.: "Using a higher value for T produces a softer probability
distribution over classes." Low `T` exaggerates logit gaps, pushing toward
greedy; high `T` shrinks them, pushing toward uniform.

### Why not

- B) Temperature rescales logits deterministically; no noise is added.
- C) Cutting low-probability tokens is what top-k and top-p do.
- D) Reverses the operation and its effect; dividing by a large `T`
  flattens.

## ai-fundamentals-L2-07-sampling-temperature-q02

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q02
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: predict-output
difficulty: 2
tags: [temperature, top-token-probability]
source: https://arxiv.org/abs/1503.02531
last-verified: 2026-09-26
status: verified
```

### Stem

What does this print: the temperature, then the top token's probability?

### Code

```python
import torch
logits = torch.tensor([2.0, 1.0, 0.0])
for T in [0.5, 1.0, 2.0]:
    print(T, round(torch.softmax(logits / T, dim=-1)[0].item(), 3))
```

### Options

- A) `0.5 0.506` / `1.0 0.665` / `2.0 0.867`
- B) `0.5 0.665` / `1.0 0.665` / `2.0 0.665`
- C) `0.5 0.867` / `1.0 0.665` / `2.0 0.506`
- D) `0.5 1.0` / `1.0 0.665` / `2.0 0.333`

### Answer

C

### Why

Dividing by `T = 0.5` doubles the logit gaps, so the top token rises to
0.867; `T = 2` halves them and it falls to 0.506. Temperature never changes
the *ranking* of tokens, only how much probability the leaders take.

### Why not

- A) Reverses the direction, as if temperature multiplied the logits.
- B) Assumes temperature only affects the sampling step, not the
  probabilities; it reshapes the distribution itself.
- D) Overstates the extremes: `T = 0.5` sharpens but does not reach
  one-hot, and `T = 2` flattens but does not reach uniform.

## ai-fundamentals-L2-07-sampling-temperature-q03

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q03
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: predict-output
difficulty: 3
tags: [temperature, high-temperature, uniform]
source: https://arxiv.org/abs/1503.02531
last-verified: 2026-09-26
status: verified
```

### Stem

The temperature is set to 100. What does this print?

### Code

```python
import torch
logits = torch.tensor([2.0, 1.0, 0.0])
print(torch.softmax(logits / 100, dim=-1).round(decimals=3))
```

### Options

- A) `tensor([0.3330, 0.3330, 0.3330])`
- B) `tensor([1., 0., 0.])`
- C) `tensor([0.6650, 0.2450, 0.0900])`
- D) `tensor([0.3370, 0.3330, 0.3300])`

### Answer

D

### Why

At `T = 100` the logits become 0.02, 0.01 and 0, so the distribution is
nearly uniform yet still ordered. High temperature approaches uniform
sampling over the whole vocabulary, which is where incoherent tokens
come from.

### Why not

- A) Exactly uniform needs infinite temperature; any finite `T` keeps the
  original ordering.
- B) One-hot is the low-temperature limit, not the high one.
- C) The unscaled (`T = 1`) distribution.

## ai-fundamentals-L2-07-sampling-temperature-q04

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q04
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: fill-blank
difficulty: 2
tags: [temperature, implementation]
source: https://arxiv.org/abs/1503.02531
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to apply temperature before sampling.

### Code

```python
import torch
torch.manual_seed(0)
logits = torch.tensor([2.0, 1.0, 0.0])
temperature = 0.7
probs = torch.softmax(logits / ____, dim=-1)
print(torch.multinomial(probs, 1).item())
```

### Answer

`temperature`

### Why

Temperature scales the logits (`z / T`) *before* the softmax, per the
definition `exp(z_i/T) / Σ_j exp(z_j/T)`. Scaling the probabilities
afterwards and renormalizing gives a different distribution.

## ai-fundamentals-L2-07-sampling-temperature-q05

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q05
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: predict-output
difficulty: 3
tags: [top-k, renormalization]
source: https://arxiv.org/abs/1805.04833
last-verified: 2026-09-26
status: verified
```

### Stem

Top-k filtering with `k = 2`. What distribution is sampled from?

### Code

```python
import torch
probs = torch.tensor([0.5, 0.3, 0.15, 0.05])
top = torch.topk(probs, k=2)
kept = torch.zeros_like(probs).scatter(0, top.indices, top.values)
print(kept / kept.sum())
```

### Options

- A) `tensor([0.5000, 0.3000, 0.0000, 0.0000])`
- B) `tensor([0.6250, 0.3750, 0.0000, 0.0000])`
- C) `tensor([0.5000, 0.5000, 0.0000, 0.0000])`
- D) `tensor([0.5000, 0.3000, 0.1500, 0.0500])`

### Answer

B

### Why

Top-k keeps the `k` most likely tokens and renormalizes their mass:
0.5/0.8 and 0.3/0.8. Fan et al. sample "from the k = 10 most likely"
candidates at each step; the rest get exactly zero chance.

### Why not

- A) Drops the other tokens but forgets to renormalize; the result sums
  to 0.8, not 1.
- C) Makes the survivors equally likely; renormalizing keeps their
  relative odds (5:3).
- D) The unfiltered distribution.

## ai-fundamentals-L2-07-sampling-temperature-q06

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q06
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: predict-output
difficulty: 3
tags: [top-p, nucleus-sampling]
source: https://arxiv.org/abs/1904.09751
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Nucleus (top-p) filtering with `p = 0.9`. What does this print?

### Code

```python
import torch
probs = torch.tensor([0.5, 0.3, 0.15, 0.05])
sorted_p, idx = torch.sort(probs, descending=True)
cum = torch.cumsum(sorted_p, dim=0)
keep = cum - sorted_p < 0.9          # keep tokens until mass reaches p
kept = torch.zeros_like(probs).scatter(0, idx[keep], sorted_p[keep])
print(kept / kept.sum())
```

### Options

- A) `tensor([0.5263, 0.3158, 0.1579, 0.0000])`
- B) `tensor([0.6250, 0.3750, 0.0000, 0.0000])`
- C) `tensor([0.5000, 0.3000, 0.1500, 0.0500])`
- D) `tensor([0.5000, 0.3000, 0.1500, 0.0000])`

### Answer

A

### Why

Holtzman et al. define the top-p vocabulary as "the smallest set" whose
probabilities sum to at least `p`. 0.5 + 0.3 = 0.8 falls short, so the
third token is needed (0.95 ≥ 0.9); the three are renormalized by 0.95.

### Why not

- B) Stops at 0.8, below `p`; the nucleus must *reach* 0.9.
- C) Keeps everything, as if `p = 1.0` (Hugging Face's default).
- D) Picks the right set but forgets to renormalize; it sums to 0.95.

## ai-fundamentals-L2-07-sampling-temperature-q07

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q07
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: mcq
difficulty: 3
tags: [top-p, top-k, adaptive-truncation]
source: https://arxiv.org/abs/1904.09751
last-verified: 2026-09-26
status: verified
```

### Stem

Why do many deployments prefer top-p over a fixed top-k?

### Options

- A) Top-p is guaranteed to pick the single correct next token, while
  top-k can sample a token that is wrong
- B) Top-p skips the softmax entirely, so it is cheaper to compute at every
  generation step than top-k is
- C) Top-p keeps the same number of candidate tokens at every step, which
  makes the generated text more consistent overall
- D) Top-p lets the candidate set shrink when the model is confident and
  grow when it is unsure; top-k never adapts

### Answer

D

### Why

Holtzman et al. sample "from the dynamic nucleus" of the distribution. When
one token holds 0.95 of the mass, the nucleus may be just that token; on a
flat distribution it spans many. A fixed `k` is too wide in the first case
and too narrow in the second.

### Why not

- A) Neither method knows which token is correct; both sample from model
  probabilities.
- B) Top-p needs probabilities, so it runs after the softmax, plus a sort.
- C) Describes top-k; a fixed candidate count is its weakness.

## ai-fundamentals-L2-07-sampling-temperature-q08

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q08
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: what-breaks
difficulty: 2
tags: [temperature, structured-output, tail-sampling]
source: https://arxiv.org/abs/1904.09751
last-verified: 2026-09-26
status: verified
```

### Stem

What happens to the generated JSON?

### Scenario

A service generates JSON with pure sampling (no top-k or top-p). To make
replies "more creative", a teammate raises the temperature from 0.7 to 2.0.

### Options

- A) The JSON stays valid and only the wording of string values changes,
  because temperature affects word choice but not syntax
- B) Syntax errors and odd tokens appear more often, because the flattened
  distribution gives low-probability tokens real odds
- C) Replies get shorter, because a high temperature makes the
  end-of-sequence token the most likely choice at each step
- D) Nothing changes on average, because temperature is ignored whenever
  the output is structured data such as JSON

### Answer

B

### Why

Temperature applies to every token, braces and quotes included. Holtzman
et al. show that pure sampling from the unreliable low-probability tail
produces incoherent text; flattening the distribution enlarges that tail.
Structured output wants low temperature or constrained decoding.

### Why not

- A) The model has no separate syntax channel; structural tokens are
  sampled like any other.
- C) Temperature preserves token ranking, so it cannot make end-of-sequence
  the top choice; it gives all tokens more even odds.
- D) Sampling does not know the output format; nothing exempts JSON.

## ai-fundamentals-L2-07-sampling-temperature-q09

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q09
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: mcq
difficulty: 2
tags: [greedy-decoding, beam-search, repetition]
source: https://huggingface.co/docs/transformers/main/en/generation_strategies
last-verified: 2026-09-26
status: verified
```

### Stem

For long open-ended text, what failure is typical of greedy decoding and
beam search?

### Options

- A) They sample too many rare tokens, so long outputs drift into
  unrelated topics and invented words
- B) They run out of memory on long outputs, because every candidate
  token is stored for the whole sequence
- C) They fall into bland, repetitive text, often looping on the same
  phrase once a high-probability cycle forms
- D) They ignore the prompt after a few sentences, because
  maximization-based decoding forgets the earlier context

### Answer

C

### Why

Hugging Face's guide says greedy search "breaks down when generating
longer sequences because it begins to repeat itself", and Holtzman et al.
found beam search output "bland, incoherent, or gets stuck in repetitive
loops". Always taking the most likely continuation can reinforce a loop.

### Why not

- A) That is the failure of high-temperature pure sampling, the opposite
  strategy.
- B) Greedy keeps one sequence; beam keeps a handful. Memory is not the
  typical failure.
- D) Decoding strategy does not change how much context the model
  attends to.

## ai-fundamentals-L2-07-sampling-temperature-q10

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q10
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: debug-snippet
difficulty: 3
tags: [temperature-zero, nan, greedy]
source: https://huggingface.co/docs/transformers/main/en/main_classes/text_generation
last-verified: 2026-09-26
status: verified
```

### Stem

A sampler supports "temperature 0 for deterministic output". With `T =
0.0` it prints `tensor([nan, nan, nan])`. What is the fix?

### Code

```python
import torch
logits = torch.tensor([2.0, 1.0, 0.0])
T = 0.0
print(torch.softmax(logits / T, dim=-1))
```

### Options

- A) Treat `T = 0` as a special case and take the argmax (greedy decoding)
  instead of dividing the logits by zero
- B) Add a small epsilon to the probabilities after the softmax, so the
  `nan` values turn back into valid numbers
- C) Use `torch.log_softmax`, which is numerically stable and gives finite
  values for any temperature including zero
- D) Cast the logits to float64, because float32 cannot represent the
  large values that a small temperature produces

### Answer

A

### Why

`logits / 0` gives `inf` for every positive logit, and softmax of several
infinities is `inf/inf = nan`. "Temperature 0" is a name for the limit,
which is argmax; libraries implement it as greedy decoding (in Hugging
Face, `do_sample=False`) rather than a division.

### Why not

- B) `nan` propagates through addition; the damage happened before the
  softmax.
- C) Log-softmax of the same infinite inputs is still undefined.
- D) Division by zero gives `inf` in any floating-point width.

## ai-fundamentals-L2-07-sampling-temperature-q11

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q11
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: mcq
difficulty: 3
tags: [do-sample, generation-config, greedy]
source: https://huggingface.co/docs/transformers/main/en/main_classes/text_generation
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A PR sets `temperature=1.5` in a Hugging Face `generate()` call, but every
run still returns the identical reply. What is the likeliest cause?

### Options

- A) A temperature above 1.0 is clamped back to 1.0 by the library, so the
  setting is silently reduced to the default
- B) Sampling is off: without `do_sample=True`, `generate()` decodes
  greedily and temperature does not come into play
- C) The model's tokenizer caches its previous outputs and returns them
  for any repeated prompt to save compute
- D) Temperature only takes effect when `top_k` is set to 0, and the
  library's default top-k is 50

### Answer

B

### Why

`GenerationConfig` documents `do_sample` as "Whether or not to use
sampling; use greedy decoding otherwise", and greedy search is the default
strategy. Temperature reshapes a distribution that greedy decoding never
samples from, so the output stays deterministic.

### Why not

- A) Temperatures above 1 are valid and flatten the distribution; nothing
  clamps them.
- C) Tokenizers convert text to ids; they do not cache model outputs.
- D) Temperature and top-k combine; a top-k of 50 does not cancel
  temperature.

## ai-fundamentals-L2-07-sampling-temperature-q12

```yaml
id: ai-fundamentals-L2-07-sampling-temperature-q12
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-07-sampling-temperature
format: predict-output
difficulty: 2
tags: [seed, reproducibility, sampling]
source: https://docs.pytorch.org/docs/2.14/generated/torch.multinomial.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this print?

### Code

```python
import torch
p = torch.tensor([0.5, 0.3, 0.2])
torch.manual_seed(42); a = torch.multinomial(p, 5, replacement=True)
torch.manual_seed(42); b = torch.multinomial(p, 5, replacement=True)
print(torch.equal(a, b))
```

### Answer

`True`

### Why

Sampling uses a pseudo-random generator; the same seed, inputs and
software reproduce the same draws. That makes sampled outputs repeatable
for debugging, but it is not the same as greedy decoding: change the seed
and the tokens change.
