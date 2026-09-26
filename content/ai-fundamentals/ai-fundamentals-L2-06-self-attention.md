---
lesson: ai-fundamentals-L2-06-self-attention
title: Self-attention mechanics
skill: ai-fundamentals
track: transformers
level: L2
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L2-06-self-attention-q01

```yaml
id: ai-fundamentals-L2-06-self-attention-q01
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: mcq
difficulty: 2
tags: [self-attention, weighted-average]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

For one position in a sequence, what does a self-attention layer output?

### Options

- A) The embedding of whichever other token is most similar to it, copied
  over unchanged to replace its own vector
- B) The average of all token embeddings in the sequence with equal
  weights, so every position gets the same vector
- C) A single score saying how important this token is to the sentence,
  used later to drop the least important tokens
- D) A weighted sum of value vectors, with weights from a softmax over how
  well its query matches every key

### Answer

D

### Why

The Transformer paper: the output is "a weighted sum of the values, where
the weight assigned to each value is computed by a compatibility function
of the query with the corresponding key", i.e.
`softmax(QKᵀ/√d_k)V`. Each position gets its own mixture of the sequence.

### Why not

- A) Softmax gives soft weights over all positions; it is not a hard
  pick of the single best match.
- B) Weights depend on each query, so positions get different mixtures;
  uniform weights would erase that.
- C) The output is a full vector per position, not a pruning score.

## ai-fundamentals-L2-06-self-attention-q02

```yaml
id: ai-fundamentals-L2-06-self-attention-q02
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: predict-output
difficulty: 2
tags: [attention-scores, shapes]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.scaled_dot_product_attention.html
last-verified: 2026-09-26
status: verified
```

### Stem

Batch 2, sequence length 5, head dimension 8. What is the shape of the
attention score matrix?

### Code

```python
import torch
torch.manual_seed(0)
Q, K = torch.randn(2, 5, 8), torch.randn(2, 5, 8)
print((Q @ K.transpose(-2, -1)).shape)
```

### Options

- A) `torch.Size([2, 5, 5])`
- B) `torch.Size([2, 8, 8])`
- C) `torch.Size([2, 5, 8])`
- D) `torch.Size([5, 5])`

### Answer

A

### Why

`(2, 5, 8) @ (2, 8, 5)` gives `(2, 5, 5)`: for each example, one score for
every (query position, key position) pair. That L×S matrix is why
attention memory grows with the square of sequence length.

### Why not

- B) Treats the head dimension as the sequence axis; `d` is contracted
  away.
- C) The shape of `Q` itself; the scores compare positions with positions.
- D) Drops the batch dimension, which matmul keeps.

## ai-fundamentals-L2-06-self-attention-q03

```yaml
id: ai-fundamentals-L2-06-self-attention-q03
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: predict-output
difficulty: 3
tags: [scaling, dot-product-variance]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

Random unit-variance queries and keys at two head sizes. What does this
print (dimension, then variance of `q·k`)?

### Code

```python
import torch
torch.manual_seed(0)
for d in [16, 256]:
    q, k = torch.randn(10000, d), torch.randn(10000, d)
    print(d, round((q * k).sum(-1).var().item()))
```

### Options

- A) `16 4` / `256 16`
- B) `16 1` / `256 1`
- C) `16 16` / `256 262`
- D) `16 0` / `256 0`

### Answer

C

### Why

The Transformer paper's footnote: if components of `q` and `k` have mean 0
and variance 1, their dot product has "mean 0 and variance d_k". The run
matches (16, and 262 ≈ 256 up to sampling noise). Dividing by √d_k brings
the variance back to about 1.

### Why not

- A) Reports the standard deviation (√d), what `.std()` prints, as if it
  were the variance.
- B) The variance *after* dividing by √d_k; the raw dot product is not yet
  scaled, and the variances of its `d` terms add.
- D) Averages the `d` products (`.mean(-1)`) instead of summing them, which
  shrinks the variance to 1/d and rounds to 0.

## ai-fundamentals-L2-06-self-attention-q04

```yaml
id: ai-fundamentals-L2-06-self-attention-q04
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: mcq
difficulty: 3
tags: [scaling, softmax-saturation, gradients]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

Why does scaled dot-product attention divide the scores by `√d_k`?

### Options

- A) To make the attention weights for each query sum to 1, which the
  softmax alone does not guarantee for long sequences
- B) To keep large dot products from pushing the softmax into saturated
  regions where its gradients are extremely small
- C) To convert the scores from degrees to radians, so that they match the
  scale the positional encodings are expressed in
- D) To reduce memory use, since the smaller scores fit in lower-precision
  number formats than the unscaled scores do

### Answer

B

### Why

The paper: for large `d_k` "the dot products grow large in magnitude,
pushing the softmax function into regions where it has extremely small
gradients. To counteract this effect, we scale the dot products by
1/√d_k." A saturated softmax is nearly one-hot, so learning stalls.

### Why not

- A) Softmax always sums to 1; that is its definition.
- C) Scores are not angles, and no unit conversion is involved.
- D) Scaling is for gradient health; precision formats are a separate
  concern.

## ai-fundamentals-L2-06-self-attention-q05

```yaml
id: ai-fundamentals-L2-06-self-attention-q05
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: predict-output
difficulty: 3
tags: [causal-mask, softmax, masking]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.scaled_dot_product_attention.html
last-verified: 2026-09-26
status: verified
```

### Stem

All raw scores are equal. After the causal mask, what are position 1's
attention weights?

### Code

```python
import torch
scores = torch.zeros(4, 4)
mask = torch.ones(4, 4, dtype=torch.bool).tril()
w = torch.softmax(scores.masked_fill(~mask, float("-inf")), dim=-1)
print(w[1])
```

### Options

- A) `tensor([0.2500, 0.2500, 0.2500, 0.2500])`
- B) `tensor([0.0000, 1.0000, 0.0000, 0.0000])`
- C) `tensor([0.0000, 0.3333, 0.3333, 0.3333])`
- D) `tensor([0.5000, 0.5000, 0.0000, 0.0000])`

### Answer

D

### Why

The lower-triangular mask lets position 1 see positions 0 and 1 only;
masked scores become −∞ and get probability 0, and the two equal
survivors split the weight. This mirrors the paper's decoder, which masks
"illegal connections" by setting them to −∞ before the softmax.

### Why not

- A) Ignores the mask; that is bidirectional (encoder) attention.
- B) Assumes a token attends only to itself; causal attention includes all
  earlier positions.
- C) What an inverted mask (`triu`) gives: position 1 sees itself and
  the future, not the past.

## ai-fundamentals-L2-06-self-attention-q06

```yaml
id: ai-fundamentals-L2-06-self-attention-q06
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: fill-blank
difficulty: 2
tags: [causal-mask, tril]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.scaled_dot_product_attention.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `mask[i, j]` is `True` exactly when position `i` may
attend to position `j` in a decoder (itself and earlier positions).

### Code

```python
import torch
mask = torch.ones(4, 4, dtype=torch.bool).____()
print(mask.int())
```

### Answer

`tril` (accepted: `tril(diagonal=0)`)

### Why

`tril` keeps the lower triangle including the diagonal, the same mask
PyTorch's reference `scaled_dot_product_attention` builds for
`is_causal=True`. Row `i` has ones in columns `0..i`, so no position sees a
later one.

## ai-fundamentals-L2-06-self-attention-q07

```yaml
id: ai-fundamentals-L2-06-self-attention-q07
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: debug-snippet
difficulty: 3
tags: [softmax-dim, attention-weights]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.scaled_dot_product_attention.html
last-verified: 2026-09-26
status: verified
```

### Stem

A unit test asserts each query's attention weights sum to 1. It fails:
the row sums print `tensor([0.9419, 0.6136, 1.4445])`. What is the bug?

### Code

```python
import torch
torch.manual_seed(0)
s = torch.randn(3, 3)            # scores[query, key]
w = torch.softmax(s, dim=0)
print(w.sum(dim=-1))
```

### Options

- A) The softmax runs over `dim=0`, normalizing each key across queries;
  it must run over the key axis, `dim=-1`
- B) The scores were not divided by `√d_k`, and without that scaling the
  softmax outputs cannot sum to exactly 1
- C) The random scores contain negative values, and a softmax only yields
  a valid distribution for non-negative inputs
- D) The float32 precision of `randn` loses too many digits across three
  terms, so the row sums drift away from 1

### Answer

A

### Why

With `scores[query, key]`, each query needs a distribution over keys, so
softmax must normalize along the last axis (the reference implementation
uses `dim=-1`). `dim=0` makes each *column* sum to 1, so the per-query
rows do not.

### Why not

- B) Scaling changes how peaked the distribution is, never its sum.
- C) Softmax exponentiates, so negative inputs are fine.
- D) Float32 rounding is around 1e-7, far smaller than these errors.

## ai-fundamentals-L2-06-self-attention-q08

```yaml
id: ai-fundamentals-L2-06-self-attention-q08
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: what-breaks
difficulty: 3
tags: [causal-mask, autoregressive, training]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

What happens to this model's training loss and its generations?

### Scenario

A refactor of a decoder-only language model accidentally drops the causal
mask from its self-attention. Training still uses the usual objective:
predict token `t+1` at every position `t`, all positions in parallel.

### Options

- A) Both stay the same, because the causal mask only affects inference
  speed and has no effect on what the model learns
- B) Training loss rises and generations get shorter, because the model
  can no longer see its own position in the sequence
- C) Training loss drops suspiciously low but generation fails: the
  model learned to copy the next token, not predict it
- D) Training crashes with a shape error, because the attention scores
  lose their square shape once the mask has been removed

### Answer

C

### Why

Without the mask, position `t` can attend to position `t+1`, whose token
is the training target, so the model learns to copy it and the loss
collapses. At generation time that future token does not exist yet. The
paper masks to "prevent leftward information flow in the decoder to
preserve the auto-regressive property".

### Why not

- A) The mask defines what information each position may use; it shapes
  learning, not speed.
- B) Removing the mask gives the model *more* information, so training
  loss falls rather than rises.
- D) The mask only changes values in the score matrix; its shape is
  unchanged.

## ai-fundamentals-L2-06-self-attention-q09

```yaml
id: ai-fundamentals-L2-06-self-attention-q09
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: mcq
difficulty: 2
tags: [queries, keys, values]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

In self-attention, where do the queries, keys and values come from, and
what does each do?

### Options

- A) Queries come from the previous layer; keys and values are fixed
  learned tables shared by every input sequence
- B) All three are learned projections of the same input; query·key sets
  the weights and values are what gets mixed
- C) Queries are the input tokens, keys are their positions, and values
  are the model's predicted next-token probabilities
- D) Keys and values come from a stored index of the training data, and
  the query retrieves the nearest stored passage

### Answer

B

### Why

In self-attention "all of the keys, values and queries come from the same
place", each via its own learned projection (`QW^Q`, `KW^K`, `VW^V`).
Query-key dot products decide how much each position contributes; the
value vectors are the content that is averaged.

### Why not

- A) Keys and values are computed from the current input, not stored
  tables.
- C) Positions enter through positional encodings, and next-token
  probabilities come only at the output head.
- D) The "model retrieves from training data" misconception; attention
  works only over the current sequence.

## ai-fundamentals-L2-06-self-attention-q10

```yaml
id: ai-fundamentals-L2-06-self-attention-q10
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: predict-output
difficulty: 3
tags: [multi-head-attention, shapes, head-dim]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

A model with `d_model = 512` splits activations into 8 heads before
attention. What shape prints?

### Code

```python
import torch
x = torch.randn(2, 10, 512)                  # (batch, seq, d_model)
print(x.view(2, 10, 8, 64).transpose(1, 2).shape)
```

### Options

- A) `torch.Size([2, 10, 8, 64])`
- B) `torch.Size([2, 8, 10, 512])`
- C) `torch.Size([2, 64, 10, 8])`
- D) `torch.Size([2, 8, 10, 64])`

### Answer

D

### Why

Each head gets `d_model / h = 512 / 8 = 64` dimensions (the paper's
`d_k = d_v = 64`), and moving the head axis forward lets one batched matmul
run all heads at once: `(batch, heads, seq, head_dim)`. Total cost stays
similar to one full-width head.

### Why not

- A) The shape before `transpose`; heads are not yet a batch axis.
- B) Gives every head the full 512 dims, which would multiply cost by 8.
- C) Swaps the head count and head size.

## ai-fundamentals-L2-06-self-attention-q11

```yaml
id: ai-fundamentals-L2-06-self-attention-q11
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: predict-output
difficulty: 2
tags: [scaled-dot-product-attention, sdpa]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.scaled_dot_product_attention.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this print?

### Code

```python
import torch, math, torch.nn.functional as F
torch.manual_seed(0)
q, k, v = torch.randn(1, 4, 8), torch.randn(1, 4, 8), torch.randn(1, 4, 8)
manual = torch.softmax(q @ k.transpose(-2, -1) / math.sqrt(8), dim=-1) @ v
print(torch.allclose(manual, F.scaled_dot_product_attention(q, k, v), atol=1e-6))
```

### Answer

`True`

### Why

`F.scaled_dot_product_attention` computes the same
`softmax(QKᵀ/√E)V`; its default scale is `1/sqrt(query.size(-1))`. The fused
function exists for speed and memory (it can dispatch to optimized
kernels), not for different math.

## ai-fundamentals-L2-06-self-attention-q12

```yaml
id: ai-fundamentals-L2-06-self-attention-q12
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-06-self-attention
format: mcq
difficulty: 3
tags: [quadratic-cost, sequence-length, complexity]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

A team doubles a model's input from 4,000 to 8,000 tokens. By what factor
does the size of each head's attention score matrix grow?

### Options

- A) 2×, because the score matrix has one row per token and so grows
  linearly with the input length
- B) Unchanged, because attention uses a fixed number of heads regardless
  of how many tokens are in the input
- C) 4×, because the matrix holds one score for every pair of positions,
  so it grows with the length squared
- D) 8×, because each score also depends on the head dimension, which
  grows along with the sequence length

### Answer

C

### Why

The scores are `n × n`, so doubling `n` quadruples them; the Transformer
paper lists self-attention's per-layer complexity as `O(n²·d)`. This
quadratic term is why long contexts are expensive and why attention
variants target it.

### Why not

- A) Counts only rows; each row also has one column per token.
- B) The head count is fixed, but each head's matrix scales with `n²`.
- D) The head dimension is a fixed architecture choice; it does not grow
  with sequence length.
