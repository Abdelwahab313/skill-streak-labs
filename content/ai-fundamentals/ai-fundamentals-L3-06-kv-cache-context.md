---
lesson: ai-fundamentals-L3-06-kv-cache-context
title: "KV cache & context windows"
skill: ai-fundamentals
track: inference
level: L3
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L3-06-kv-cache-context-q01

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q01
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: mcq
difficulty: 3
tags: [kv-cache, decoding]
source: https://arxiv.org/abs/2211.05102
last-verified: 2026-09-26
status: verified
```

### Stem

During autoregressive decoding, what exactly does the KV cache store, and
why not the queries too?

### Options

- A) The final logits of every earlier step, so sampling can reuse them
  instead of running the model again for old tokens
- B) Each layer's keys and values for all earlier tokens; a past query is
  never needed again once its own token has been produced
- C) The queries, keys and values of every earlier token, since each new
  token must attend from and to all previous positions
- D) The embedding of each earlier token only, since all later layers can
  recompute their keys and values from those cheaply

### Answer

B

### Why

Pope et al.: "The attention key and value tensors of each layer, which we
refer to as the KV cache, must also be stored in memory for the duration
of decoding." A new token attends *from* its own query *to* all past keys
and values; old queries have no further use.

### Why not

- A) Logits are per step and not reused by later steps.
- C) Caching queries wastes memory; only the current query is used.
- D) Recomputing every layer's K and V per step is the cost the cache
  removes.

## ai-fundamentals-L3-06-kv-cache-context-q02

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q02
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: predict-output
difficulty: 3
tags: [kv-cache, memory-footprint]
source: https://arxiv.org/abs/2211.05102
last-verified: 2026-09-26
status: verified
```

### Stem

A 32-layer model with 32 KV heads of size 128, fp16, one 4,096-token
sequence. How much KV cache does it hold?

### Code

```python
layers, kv_heads, head_dim, seq, batch, bytes_per = 32, 32, 128, 4096, 1, 2
kv_bytes = 2 * layers * kv_heads * head_dim * seq * batch * bytes_per
print(kv_bytes / 2**30, "GiB")
```

### Options

- A) `1.0 GiB`
- B) `4.0 GiB`
- C) `2.0 GiB`
- D) `0.0625 GiB`

### Answer

C

### Why

Keys *and* values (the leading 2), per layer, per head, per head
dimension, per token, per sequence, at 2 bytes each: 2 GiB for a single
4k-token request. That is why batch size and context length in serving
are bounded by KV-cache memory, not only by weights.

### Why not

- A) Forgets that values are cached alongside keys.
- B) Uses 4-byte floats instead of fp16.
- D) Drops the layer count, as if only one layer cached anything.

## ai-fundamentals-L3-06-kv-cache-context-q03

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q03
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: predict-output
difficulty: 4
tags: [kv-cache, incremental-decoding, causal-attention]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

Token-by-token attention with a growing cache vs one masked pass over the
whole sequence. What does this print?

### Code

```python
import torch, math
torch.manual_seed(0)
d = 16
Wq, Wk, Wv = (torch.randn(d, d) for _ in range(3))
x = torch.randn(6, d)
def full_causal(x):
    q, k, v = x @ Wq, x @ Wk, x @ Wv
    s = q @ k.T / math.sqrt(d)
    s = s.masked_fill(torch.ones(len(x), len(x), dtype=torch.bool).triu(1), float("-inf"))
    return torch.softmax(s, -1) @ v
K, V, outs = [], [], []
for t in range(len(x)):
    K.append(x[t] @ Wk); V.append(x[t] @ Wv)
    q = x[t] @ Wq
    w = torch.softmax(q @ torch.stack(K).T / math.sqrt(d), -1)
    outs.append(w @ torch.stack(V))
print(torch.allclose(torch.stack(outs), full_causal(x), atol=1e-5))
```

### Answer

`True`

### Why

Under a causal mask, position `t`'s output depends only on tokens `0..t`,
and their keys and values never change once computed. Caching them and
attending from each new query gives the same result as recomputing the
full masked attention, at a fraction of the cost.

## ai-fundamentals-L3-06-kv-cache-context-q04

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q04
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: mcq
difficulty: 4
tags: [prefill, decode, memory-bandwidth]
source: https://arxiv.org/abs/2211.05102
last-verified: 2026-09-26
status: verified
```

### Stem

Why is the decode phase usually limited by memory bandwidth, while the
prefill phase is not?

### Options

- A) Decode runs on the CPU while prefill runs on the accelerator, so the
  slower host memory bus sets the pace during decode
- B) Decode must re-read the whole prompt from disk at each step, while
  prefill reads it once and keeps it entirely in memory
- C) Decode uses a larger batch than prefill, so it moves more activations
  between memory and compute than prefill ever does
- D) Each decode step makes one token per sequence yet loads all weights
  and the KV cache: little compute per byte moved

### Answer

D

### Why

Prefill processes the whole prompt in parallel, doing many FLOPs per
loaded weight. Decode generates one token at a time; Pope et al. note the
"large amount of memory traffic to load the parameters and KV cache from
high-bandwidth memory (HBM) into the compute cores for each step".

### Why not

- A) Both phases usually run on the same accelerator.
- B) The prompt is not re-read from disk; its KV cache sits in memory.
- C) Batch size is a serving choice for both phases; the per-step
  one-token shape is what starves decode.

## ai-fundamentals-L3-06-kv-cache-context-q05

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q05
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: fill-blank
difficulty: 3
tags: [kv-cache, tensor-shapes]
source: https://docs.pytorch.org/docs/2.14/generated/torch.cat.html
last-verified: 2026-09-26
status: verified
```

### Stem

Append one new token's key to the cache so it prints
`torch.Size([1, 8, 11, 64])`.

### Code

```python
import torch
k_cache = torch.randn(1, 8, 10, 64)       # (batch, heads, seq, head_dim)
k_new = torch.randn(1, 8, 1, 64)
print(torch.cat([k_cache, k_new], dim=____).shape)
```

### Answer

`-2` (accepted: `2`)

### Why

The cache grows along the sequence axis, which is second from last in the
`(batch, heads, seq, head_dim)` layout used by
`scaled_dot_product_attention`. Concatenating on `-1` would widen each
key vector instead, breaking the dot product with the query.

## ai-fundamentals-L3-06-kv-cache-context-q06

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q06
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: debug-snippet
difficulty: 4
tags: [kv-cache, off-by-one, causal-attention]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A cached decoder's outputs no longer match full causal attention (the
parity test prints `False`). Here is its loop. What is the bug?

### Code

```python
K, V, outs = [], [], []
for t in range(len(x)):
    q = x[t] @ Wq
    if K:
        w = torch.softmax(q @ torch.stack(K).T / math.sqrt(d), -1)
        outs.append(w @ torch.stack(V))
    else:
        outs.append(x[t] @ Wv)
    K.append(x[t] @ Wk); V.append(x[t] @ Wv)
```

### Options

- A) The new token's key and value are appended after attention, so each
  token attends to earlier tokens but never to itself
- B) The loop must cache the queries as well, because each new token
  attends from every earlier query as well as its own
- C) `torch.stack(K)` reverses the token order, so the scores line up with
  the wrong values and the mixture comes out permuted
- D) The softmax needs a causal mask here too, because without it each
  query still sees keys from later positions

### Answer

A

### Why

Causal attention includes the diagonal: token `t` attends to `0..t`. The
cache must hold token `t`'s key and value *before* its query is scored.
Appending afterwards shifts the window to `0..t−1`, an off-by-one that
changes every output.

### Why not

- B) Past queries are never used; only the current one is.
- C) `stack` keeps list order.
- D) The cache only ever contains past tokens, so there is nothing future
  to mask.

## ai-fundamentals-L3-06-kv-cache-context-q07

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q07
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: what-breaks
difficulty: 3
tags: [kv-cache, out-of-memory, serving]
source: https://arxiv.org/abs/2309.06180
last-verified: 2026-09-26
status: verified
```

### Stem

What happens under peak load?

### Scenario

A serving node fits the model weights with 10 GiB to spare and was tuned
with short chats. A new feature sends 16 concurrent requests, each with
an 8,000-token document, to a model whose KV cache costs 0.5 MiB per
token.

### Options

- A) Throughput rises, because longer prompts let the accelerator run
  larger matrix multiplications and use its compute better
- B) Latency rises slightly but nothing fails, because the KV cache is
  kept on disk and paged in only when each request needs it
- C) The server runs out of memory or must queue requests: the caches
  need about 62.5 GiB, far more than the 10 GiB left
- D) Output quality drops but memory is fine, because the cache is
  truncated automatically to fit whatever memory is left

### Answer

C

### Why

16 × 8,000 × 0.5 MiB ≈ 62.5 GiB of KV cache. Kwon et al.: "the key-value
cache (KV cache) memory for each request is huge and grows and shrinks
dynamically", so it, not the weights, limits batch size in serving.

### Why not

- A) Prefill does get more parallel work, but only if the caches fit.
- B) KV caches live in accelerator memory; they are not paged from disk
  by default.
- D) Silent truncation is not standard behavior; servers reject, queue or
  fail.

## ai-fundamentals-L3-06-kv-cache-context-q08

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q08
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: mcq
difficulty: 4
tags: [paged-attention, fragmentation, serving]
source: https://arxiv.org/abs/2309.06180
last-verified: 2026-09-26
status: verified
```

### Stem

What problem does PagedAttention solve, and with what idea?

### Options

- A) KV memory lost to fragmentation from reserving each request's
  maximum length; it stores the cache in fixed-size blocks, like OS pages
- B) Slow attention kernels on long sequences; it computes attention in
  tiles that fit in on-chip SRAM to avoid ever writing out the full score matrix
- C) Large model weights; it pages rarely used layers out to CPU memory
  and loads them back only when a request needs them
- D) Wasted compute on padding; it sorts requests by length so each batch
  holds sequences of about the same size

### Answer

A

### Why

Kwon et al. found "only 20.4% - 38.2% of the KV cache memory is used to
store the actual token states in the existing systems", because space is
reserved contiguously per request. PagedAttention is "inspired by the
classical virtual memory and paging techniques in operating systems":
blocks are allocated on demand and can be shared.

### Why not

- B) Describes FlashAttention, a kernel technique.
- C) Weight offloading is a different technique.
- D) Length bucketing is an older batching trick, not PagedAttention.

## ai-fundamentals-L3-06-kv-cache-context-q09

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q09
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: predict-output
difficulty: 3
tags: [kv-cache, attention-cost]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

At step 1,000 of generation, compare the score matrix of full
recomputation with the cached step. What shapes print?

### Code

```python
import torch
n = 1000
q_all, k_all = torch.randn(n, 64), torch.randn(n, 64)
print((q_all @ k_all.T).shape, (q_all[-1:] @ k_all.T).shape)
```

### Options

- A) `torch.Size([1000, 1000]) torch.Size([1000, 1000])`
- B) `torch.Size([1000, 64]) torch.Size([1, 64])`
- C) `torch.Size([1, 1000]) torch.Size([1000, 1000])`
- D) `torch.Size([1000, 1000]) torch.Size([1, 1000])`

### Answer

D

### Why

Without a cache every step rebuilds all `n × n` scores; with one, only the
new query scores against `n` cached keys. Per-step attention work drops
from quadratic to linear in the sequence length, while cache memory grows
linearly.

### Why not

- A) Assumes caching does not change the work per step.
- B) Confuses the head dimension with the key axis; it is contracted
  away.
- C) Swaps the two cases.

## ai-fundamentals-L3-06-kv-cache-context-q10

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q10
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: mcq
difficulty: 3
tags: [long-context, lost-in-the-middle]
source: https://arxiv.org/abs/2307.03172
last-verified: 2026-09-26
status: verified
```

### Stem

A team puts the key fact in the middle of a 20-document prompt and
accuracy drops. What did Liu et al. find about position in long contexts?

### Options

- A) Accuracy rises steadily with position, so the best place for key
  facts is always at the very end of the prompt
- B) Accuracy is often highest when the relevant text is at the start or
  end, and drops when it sits in the middle
- C) Position has no measurable effect once a model's context window is
  large enough to hold the whole prompt comfortably
- D) Accuracy is highest for text in the exact middle, because attention
  weights are spread most evenly across that region

### Answer

B

### Why

Liu et al.: "performance is often highest when relevant information occurs
at the beginning or end of the input context, and significantly degrades
when models must access relevant information in the middle of long
contexts, even for explicitly long-context models." A large window is not
the same as using it evenly.

### Why not

- A) The curve is U-shaped; the start also scores well.
- C) The effect held even for explicitly long-context models.
- D) The middle is the weakest region, not the strongest.

## ai-fundamentals-L3-06-kv-cache-context-q11

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q11
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: predict-output
difficulty: 3
tags: [kv-cache, per-token-cost]
source: https://arxiv.org/abs/2211.05102
last-verified: 2026-09-26
status: verified
```

### Stem

Same model as before (32 layers, 32 KV heads × 128, fp16). How much cache
does each generated token add, in MiB?

### Code

```python
layers, kv_heads, head_dim, bytes_per = 32, 32, 128, 2
print(2 * layers * kv_heads * head_dim * bytes_per / 2**20)
```

### Options

- A) `0.5`
- B) `0.25`
- C) `16.0`
- D) `0.015625`

### Answer

A

### Why

2 (K and V) × 32 × 32 × 128 × 2 bytes = 512 KiB per token. The cache grows
by that amount at every decode step, so a 4,096-token sequence reaches
2 GiB, matching the whole-sequence calculation.

### Why not

- B) Forgets the values half of the cache.
- C) Multiplies by the head count twice.
- D) Counts one layer only.

## ai-fundamentals-L3-06-kv-cache-context-q12

```yaml
id: ai-fundamentals-L3-06-kv-cache-context-q12
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-06-kv-cache-context
format: order-steps
difficulty: 3
tags: [prefill, decode, kv-cache]
source: https://arxiv.org/abs/2211.05102
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of generating the first two new tokens with a KV cache.

### Steps

- A) Sample token 1 from the last position's logits
- B) Run the whole prompt through the model in parallel (prefill)
- C) Compute query, key and value for token 1 only
- D) Store every prompt token's keys and values in the cache
- E) Append token 1's key and value, attend over the cache, and sample
  token 2

### Answer

B, D, A, C, E

### Why

Pope et al. split inference into "prefill", processing the input tokens,
and "decode", generating output tokens autoregressively. Prefill fills the
cache in one parallel pass; each decode step computes only the new
token's projections and extends the cache before attending.
