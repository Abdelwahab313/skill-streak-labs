---
lesson: ai-fundamentals-L4-03-attention-variants
title: "Attention variants: MQA, GQA, FlashAttention"
skill: ai-fundamentals
track: transformers
level: L4
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L4-03-attention-variants-q01

```yaml
id: ai-fundamentals-L4-03-attention-variants-q01
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: mcq
difficulty: 4
tags: [multi-query-attention, decoding, memory-bandwidth]
source: https://arxiv.org/abs/1911.02150
last-verified: 2026-09-26
status: verified
```

### Stem

What does multi-query attention (MQA) change, and which cost does it
target?

### Options

- A) It gives each head its own separate query sequence, which removes
  the quadratic cost of the attention score matrix
- B) It runs all heads on a single shared query, which halves the number
  of FLOPs needed during training
- C) All heads share one key and one value projection, cutting the KV
  tensors reloaded at every decoding step
- D) It merges all heads into one wide head, which improves quality at
  the cost of slower decoding at inference

### Answer

C

### Why

Shazeer: "the keys and values are shared across all of the different
attention 'heads', greatly reducing the size of these tensors and hence
the memory bandwidth requirements of incremental decoding". Queries stay
per-head; the KV cache shrinks by the head count.

### Why not

- A) The score matrix is still n×n per head.
- B) Queries are the part that stays per-head.
- D) MQA targets decoding speed, and it trades a little quality for it.

## ai-fundamentals-L4-03-attention-variants-q02

```yaml
id: ai-fundamentals-L4-03-attention-variants-q02
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: predict-output
difficulty: 4
tags: [kv-cache, gqa, mqa]
source: https://arxiv.org/abs/2305.13245
last-verified: 2026-09-26
status: verified
```

### Stem

A 32-layer model with 32 query heads, one 4,096-token sequence in fp16.
What KV cache (GiB) does each KV-head count need?

### Code

```python
layers, head_dim, seq, bytes_per = 32, 128, 4096, 2
for kv_heads in [32, 8, 1]:
    print(kv_heads, 2 * layers * kv_heads * head_dim * seq * bytes_per / 2**30)
```

### Options

- A) `32 2.0` / `8 0.5` / `1 0.0625`
- B) `32 2.0` / `8 2.0` / `1 2.0`
- C) `32 2.0` / `8 1.0` / `1 0.5`
- D) `32 1.0` / `8 0.25` / `1 0.03125`

### Answer

A

### Why

The cache scales linearly with the number of KV heads. Multi-head (32),
GQA with 8 groups, and MQA (1) hold 2 GiB, 0.5 GiB and 64 MiB. That
freed memory buys a larger batch or a longer context at the same memory.

### Why not

- B) Assumes query heads, not KV heads, set the cache size.
- C) Assumes the cache halves per step instead of scaling linearly.
- D) Forgets that values are cached alongside keys.

## ai-fundamentals-L4-03-attention-variants-q03

```yaml
id: ai-fundamentals-L4-03-attention-variants-q03
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: mcq
difficulty: 4
tags: [grouped-query-attention, quality-speed-tradeoff]
source: https://arxiv.org/abs/2305.13245
last-verified: 2026-09-26
status: verified
```

### Stem

What is grouped-query attention (GQA), and what did Ainslie et al. report
for it?

### Options

- A) It groups the tokens into chunks and attends within each chunk only,
  reaching linear cost with no loss of quality
- B) It groups several layers so they share a single KV cache, which
  halves the memory at the cost of a large quality drop
- C) It groups queries by their position in the sequence, so nearby
  tokens share one query vector across all heads
- D) Query heads are split into groups that each share one KV head; it
  nears multi-head quality at close to MQA speed

### Answer

D

### Why

GQA is "a generalization of multi-query attention which uses an
intermediate (more than one, less than number of query heads) number of
key-value heads", and "uptrained GQA achieves quality close to multi-head
attention with comparable speed to MQA". One group equals MQA; one head
per group equals multi-head.

### Why not

- A) Describes local or block-sparse attention.
- B) Cross-layer KV sharing is a different technique.
- C) Queries are per token and per head in GQA.

## ai-fundamentals-L4-03-attention-variants-q04

```yaml
id: ai-fundamentals-L4-03-attention-variants-q04
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: predict-output
difficulty: 4
tags: [gqa, scaled-dot-product-attention]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.scaled_dot_product_attention.html
last-verified: 2026-09-26
status: verified
```

### Stem

32 query heads, 8 KV heads, GQA enabled. What output shape prints?

### Code

```python
import torch, torch.nn.functional as F
torch.manual_seed(0)
q = torch.randn(1, 32, 10, 64)
k, v = torch.randn(1, 8, 10, 64), torch.randn(1, 8, 10, 64)
out = F.scaled_dot_product_attention(q, k, v, enable_gqa=True)
print(out.shape)
```

### Options

- A) `torch.Size([1, 8, 10, 64])`
- B) `torch.Size([1, 32, 10, 64])`
- C) `torch.Size([1, 32, 10, 256])`
- D) `torch.Size([1, 40, 10, 64])`

### Answer

B

### Why

Each query head still produces its own output, so the result has 32
heads. The documented reference implementation repeats each KV head
(`repeat_interleave`) across its group of 4 query heads before the usual
attention math.

### Why not

- A) Assumes the output follows the KV head count.
- C) Assumes the grouped heads' outputs are concatenated per group.
- D) Adds the head counts together.

## ai-fundamentals-L4-03-attention-variants-q05

```yaml
id: ai-fundamentals-L4-03-attention-variants-q05
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: debug-snippet
difficulty: 5
tags: [gqa, head-grouping, implementation]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.scaled_dot_product_attention.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A hand-written GQA path should match `enable_gqa=True`, but
`torch.allclose(out, bad)` prints `False`. Shapes are fine. What is the
bug?

### Code

```python
import torch, torch.nn.functional as F
torch.manual_seed(0)
q = torch.randn(1, 32, 10, 64)
k, v = torch.randn(1, 8, 10, 64), torch.randn(1, 8, 10, 64)
out = F.scaled_dot_product_attention(q, k, v, enable_gqa=True)
bad = F.scaled_dot_product_attention(q, k.repeat(1, 4, 1, 1), v.repeat(1, 4, 1, 1))
print(torch.allclose(out, bad, atol=1e-6))
```

### Options

- A) `repeat` tiles KV heads as 0..7,0..7,…, so query head 1 meets KV
  head 1, not 0; `repeat_interleave(4, dim=1)` gives 0,0,0,0,1,…
- B) The expanded K and V must be divided by 4, since each KV head is now
  used by four query heads and its weight must be shared out
- C) The softmax scale must use the KV head dimension times the group
  size, since the expanded keys cover four query heads each
- D) `enable_gqa=True` computes an approximation, so any exact manual
  version is expected to differ slightly from it in value

### Answer

A

### Why

GQA assigns contiguous query heads to one KV head (query head `i` uses KV
head `i // 4`). PyTorch's reference implementation expands with
`repeat_interleave(query.size(-3) // key.size(-3), -3)`; `repeat` produces
a different, wrong head mapping with the same shape.

### Why not

- B) Each query head still attends with an unscaled copy; nothing is
  divided.
- C) The scale is `1/√head_dim`, independent of grouping.
- D) GQA via `enable_gqa` is exact.

## ai-fundamentals-L4-03-attention-variants-q06

```yaml
id: ai-fundamentals-L4-03-attention-variants-q06
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: predict-output
difficulty: 5
tags: [flashattention, online-softmax, tiling]
source: https://arxiv.org/abs/2205.14135
last-verified: 2026-09-26
status: verified
```

### Stem

One query's scores processed in two blocks, each with its own max and
sum, then merged by rescaling. What does this print?

### Code

```python
import torch
torch.manual_seed(0)
s = torch.randn(8)                    # one query's scores over 8 keys
v = torch.randn(8)
m1, m2 = s[:4].max(), s[4:].max()
l1, l2 = torch.exp(s[:4] - m1).sum(), torch.exp(s[4:] - m2).sum()
o1, o2 = (torch.exp(s[:4] - m1) * v[:4]).sum(), (torch.exp(s[4:] - m2) * v[4:]).sum()
m = torch.maximum(m1, m2)
out_tiled = (o1 * torch.exp(m1 - m) + o2 * torch.exp(m2 - m)) / (l1 * torch.exp(m1 - m) + l2 * torch.exp(m2 - m))
print(torch.allclose(out_tiled, torch.softmax(s, 0) @ v, atol=1e-6))
```

### Answer

`True`

### Why

Softmax can be computed block by block if each block keeps its running
max and sum and later blocks rescale earlier ones. FlashAttention uses
this "incrementally performing the softmax reduction (also known as
tiling)", so the full score row never has to sit in slow memory, and
the result is exact.

## ai-fundamentals-L4-03-attention-variants-q07

```yaml
id: ai-fundamentals-L4-03-attention-variants-q07
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: predict-output
difficulty: 4
tags: [sliding-window, local-attention, causal-mask]
source: https://arxiv.org/abs/2004.05150
last-verified: 2026-09-26
status: verified
```

### Stem

A causal sliding-window mask with window 3. Which keys can query 5 see?

### Code

```python
import torch
n, w = 6, 3
i = torch.arange(n)
mask = (i[:, None] >= i[None, :]) & (i[:, None] - i[None, :] < w)
print(mask[5].int())
```

### Options

- A) `tensor([1, 1, 1, 1, 1, 1], dtype=torch.int32)`
- B) `tensor([0, 0, 0, 0, 0, 1], dtype=torch.int32)`
- C) `tensor([0, 0, 0, 1, 1, 1], dtype=torch.int32)`
- D) `tensor([0, 0, 1, 1, 1, 1], dtype=torch.int32)`

### Answer

C

### Why

Each query sees itself and the `w − 1` tokens before it, so cost per
token is fixed and total cost grows linearly. Stacked layers widen the
reach: Beltagy et al. note that "multiple stacked layers of such windowed
attention results in a large receptive field".

### Why not

- A) Full causal attention with no window.
- B) A window of 1: self only.
- D) A window of 4, an off-by-one in `<` versus `<=`.

## ai-fundamentals-L4-03-attention-variants-q08

```yaml
id: ai-fundamentals-L4-03-attention-variants-q08
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: predict-output
difficulty: 4
tags: [attention-memory, flashattention]
source: https://arxiv.org/abs/2205.14135
last-verified: 2026-09-26
status: verified
```

### Stem

Standard attention materializes the full score matrix. At 32,768 tokens
in fp16, how big is it for a single head?

### Code

```python
n = 32768
print(n * n * 2 / 2**30, "GiB per head")
```

### Options

- A) `0.5 GiB per head`
- B) `1.0 GiB per head`
- C) `64.0 GiB per head`
- D) `2.0 GiB per head`

### Answer

D

### Why

n² scores × 2 bytes = 2 GiB for one head of one layer. FlashAttention
"requires O(N) additional memory beyond inputs and output" because it
never stores this matrix, and it recomputes blocks in the backward pass
instead of reading them back.

### Why not

- A) Uses half the sequence length (16,384 tokens).
- B) Uses 1-byte values.
- C) Multiplies by a head count of 32.

## ai-fundamentals-L4-03-attention-variants-q09

```yaml
id: ai-fundamentals-L4-03-attention-variants-q09
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: mcq
difficulty: 4
tags: [flashattention, exact-attention, io-awareness]
source: https://arxiv.org/abs/2205.14135
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A reviewer objects that switching to FlashAttention "changes model
outputs because it approximates attention". Is the objection right?

### Options

- A) Yes: it drops the smallest attention weights to save work, so the
  outputs differ from standard attention by a small margin
- B) No: it computes exact attention; it speeds things up by cutting
  reads and writes between GPU HBM and on-chip SRAM
- C) Yes: it replaces the softmax with a low-rank kernel, which is where
  both its speed and its memory savings come from
- D) No: it computes the same result, but only because it runs every
  operation in FP32 instead of the half precision used elsewhere

### Answer

B

### Why

Dao et al.: FlashAttention is "an IO-aware exact attention algorithm that
uses tiling to reduce the number of memory reads/writes between GPU high
bandwidth memory (HBM) and GPU on-chip SRAM". Its FLOPs stay O(N²d);
the speedup is fewer memory accesses, not less math.

### Why not

- A) Describes sparse approximations; FlashAttention prunes nothing.
- C) Describes low-rank approximations, which the paper contrasts with.
- D) Exactness comes from the algorithm, not from FP32 everywhere.

## ai-fundamentals-L4-03-attention-variants-q10

```yaml
id: ai-fundamentals-L4-03-attention-variants-q10
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: what-breaks
difficulty: 5
tags: [gqa, checkpoint-conversion, uptraining]
source: https://arxiv.org/abs/2305.13245
last-verified: 2026-09-26
status: verified
```

### Stem

What happens, and what does the GQA paper recommend instead?

### Scenario

To cut serving memory, a team converts a 32-KV-head checkpoint to a
GQA-8 architecture by keeping KV heads 0, 4, 8, … and discarding the
rest. They deploy it with no further training.

### Options

- A) Nothing changes, because the discarded heads were redundant copies
  of the kept ones in any trained multi-head model
- B) The model crashes at load time, because GQA checkpoints use an
  incompatible file format from multi-head ones
- C) Quality drops; the paper mean-pools each group's K and V heads,
  then uptrains briefly (about 5% of pretraining compute)
- D) Quality improves, because fewer KV heads act as a regularizer that
  reduces overfitting to the fine-tuning data

### Answer

C

### Why

Ainslie et al.: the key and value projections are "mean pooled", which
"works better than selecting a single key and value head", followed by
"additional pre-training to allow the model to adapt to its new
structure". Their recipe uses "5% of original pre-training compute".

### Why not

- A) Trained KV heads are not copies; discarding them removes learned
  information.
- B) Converted weights load fine; the problem is quality.
- D) Removing heads without adaptation does not act as a regularizer.

## ai-fundamentals-L4-03-attention-variants-q11

```yaml
id: ai-fundamentals-L4-03-attention-variants-q11
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: fill-blank
difficulty: 3
tags: [gqa, scaled-dot-product-attention]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.scaled_dot_product_attention.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so 32 query heads can attend with 8 KV heads.

### Code

```python
import torch, torch.nn.functional as F
q = torch.randn(1, 32, 10, 64)
k, v = torch.randn(1, 8, 10, 64), torch.randn(1, 8, 10, 64)
out = F.scaled_dot_product_attention(q, k, v, enable_gqa=____)
print(out.shape)
```

### Answer

`True`

### Why

`enable_gqa` defaults to `False`; with mismatched head counts the call
then fails on shapes. Set to `True`, it expands each KV head across its
group of query heads, as in the documented reference code.

## ai-fundamentals-L4-03-attention-variants-q12

```yaml
id: ai-fundamentals-L4-03-attention-variants-q12
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-03-attention-variants
format: mcq
difficulty: 4
tags: [longformer, sparse-attention, long-context]
source: https://arxiv.org/abs/2004.05150
last-verified: 2026-09-26
status: verified
```

### Stem

How does Longformer make attention cost grow linearly with length while
still letting some tokens see the whole document?

### Options

- A) It combines a local sliding window for most tokens with global
  attention on a few task-chosen tokens
- B) It compresses the whole sequence into one summary vector, and every
  token then attends to that single vector
- C) It processes the document in independent fixed-size chunks and
  concatenates each chunk's outputs at the end
- D) It samples a random subset of keys for each query at every step, so
  over training each token sees all the others

### Answer

A

### Why

Beltagy et al.: the attention "scales linearly with sequence length" and
"combines a local windowed attention with a task motivated global
attention". Global tokens (such as a classification token) attend to and
from all positions; the rest see only their window.

### Why not

- B) Describes a pooling bottleneck, not Longformer.
- C) Independent chunks would never exchange information.
- D) Random sampling is not Longformer's mechanism.
