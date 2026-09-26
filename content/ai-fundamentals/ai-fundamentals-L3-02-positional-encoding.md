---
lesson: ai-fundamentals-L3-02-positional-encoding
title: "Positional encoding & RoPE"
skill: ai-fundamentals
track: transformers
level: L3
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L3-02-positional-encoding-q01

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q01
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: mcq
difficulty: 3
tags: [positional-encoding, order-blindness]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

Why does a Transformer need a positional encoding at all, when an RNN
does not?

### Options

- A) Attention can only compare tokens that sit next to each other, so it
  needs positions to know which tokens are neighbors
- B) Attention treats its input as an unordered set; with no recurrence
  or convolution, order must be injected explicitly
- C) Tokenizers discard word order when they split text, so positions
  restore the order that tokenization threw away
- D) The softmax in attention is unstable without positions, because the
  position values keep the raw scores small

### Answer

B

### Why

Vaswani et al.: "Since our model contains no recurrence and no
convolution, in order for the model to make use of the order of the
sequence, we must inject some information about the relative or absolute
position of the tokens". An RNN gets order for free by reading tokens one
at a time.

### Why not

- A) Attention compares every pair of positions, near or far.
- C) Token ids arrive in order; it is attention that ignores the order.
- D) Stability comes from √d_k scaling, not from positions.

## ai-fundamentals-L3-02-positional-encoding-q02

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q02
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: predict-output
difficulty: 3
tags: [permutation-invariance, self-attention]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Plain self-attention with no positional encoding. Tokens 1 and 2 are
swapped. What does this print?

### Code

```python
import torch, math
torch.manual_seed(0)
x = torch.randn(4, 8)
def attn(x): return torch.softmax(x @ x.T / math.sqrt(8), dim=-1) @ x
y = x[[0, 2, 1, 3]]                    # swap tokens 1 and 2
print(torch.allclose(attn(x)[0], attn(y)[0]))
```

### Answer

`True`

### Why

Without positions, token 0's output is a weighted sum over the *set* of
tokens; reordering the others only reorders terms in that sum. "Dog bites
man" and "man bites dog" look identical to it, which is why the paper
must inject position information.

## ai-fundamentals-L3-02-positional-encoding-q03

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q03
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: predict-output
difficulty: 3
tags: [sinusoidal-encoding, positional-encoding]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

Sinusoidal encodings with `d = 4`. What is the encoding of position 1?

### Code

```python
import torch
d = 4
pos = torch.arange(3).unsqueeze(1)
i = torch.arange(0, d, 2)
pe = torch.zeros(3, d)
pe[:, 0::2] = torch.sin(pos / 10000 ** (i / d))
pe[:, 1::2] = torch.cos(pos / 10000 ** (i / d))
print(pe[1].round(decimals=4))
```

### Options

- A) `tensor([0., 1., 0., 1.])`
- B) `tensor([1., 1., 1., 1.])`
- C) `tensor([0.8415, 0.5403, 0.0100, 1.0000])`
- D) `tensor([0.8415, 0.5403, 0.8415, 0.5403])`

### Answer

C

### Why

Even dimensions take `sin`, odd take `cos`, each at its own frequency
`1/10000^(2i/d)`. The first pair turns fast (sin 1, cos 1); the second
turns 100× slower, so it has barely moved. The paper: "The wavelengths
form a geometric progression from 2π to 10000 · 2π."

### Why not

- A) Position 0's encoding (sin 0 = 0, cos 0 = 1).
- B) Treats the encoding as a constant, which would carry no position.
- D) Uses one frequency for every pair; distinct frequencies are what let
  distant positions stay distinguishable.

## ai-fundamentals-L3-02-positional-encoding-q04

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q04
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: predict-output
difficulty: 4
tags: [rope, relative-position]
source: https://arxiv.org/abs/2104.09864
last-verified: 2026-09-26
status: verified
```

### Stem

The same query and key vectors, rotated with RoPE at positions (3, 1) and
then at (10, 8). What prints?

### Code

```python
import torch

def rope(v, pos, base=10000.0):
    theta = pos * base ** (-torch.arange(0, v.shape[-1], 2) / v.shape[-1])
    x1, x2 = v[0::2], v[1::2]
    return torch.stack([x1 * theta.cos() - x2 * theta.sin(),
                        x1 * theta.sin() + x2 * theta.cos()], dim=-1).flatten()

torch.manual_seed(1)
q, k = torch.randn(8), torch.randn(8)
print(round((rope(q, 3) @ rope(k, 1)).item(), 4), round((rope(q, 10) @ rope(k, 8)).item(), 4))
```

### Options

- A) `-0.0093 -0.0093`
- B) `-0.0093 -0.0310`
- C) `-1.2136 -1.2136`
- D) `-0.0093 0.0000`

### Answer

A

### Why

RoPE "encodes the absolute position with a rotation matrix and meanwhile
incorporates the explicit relative position dependency". Rotating `q` by
angle `mθ` and `k` by `nθ` leaves their dot product depending on `m − n`
only, so both pairs (offset 2) score the same.

### Why not

- B) Assumes the absolute positions still matter after rotation; they
  cancel.
- C) The unrotated `q·k`; rotation by a nonzero offset changes the score.
- D) Assumes distant positions are forced to zero; RoPE only tends to
  decay with distance.

## ai-fundamentals-L3-02-positional-encoding-q05

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q05
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: fill-blank
difficulty: 3
tags: [sinusoidal-encoding, rope, base-frequency]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the base the original Transformer uses for its sinusoid
frequencies (RoPE reuses the same default).

### Code

```python
import torch
d = 512
i = torch.arange(0, d, 2)
inv_freq = 1.0 / (____ ** (i / d))
print(inv_freq[0].item(), inv_freq[-1].item())
```

### Answer

`10000` (accepted: `10000.0`, `1e4`)

### Why

The paper uses `PE(pos,2i) = sin(pos / 10000^(2i/d_model))`, so wavelengths
run from 2π up to 10000·2π. A larger base stretches the slowest
wavelengths, which is why long-context work often raises it.

## ai-fundamentals-L3-02-positional-encoding-q06

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q06
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: debug-snippet
difficulty: 4
tags: [rope, relative-position, implementation]
source: https://arxiv.org/abs/2104.09864
last-verified: 2026-09-26
status: verified
```

### Stem

A RoPE port should give equal scores for equal offsets. Pairs (3, 1) and
(10, 8) print `0.6012 0.9049`. What is the bug?

### Code

```python
import torch

def rope(v, pos, base=10000.0):
    theta = pos * base ** (-torch.arange(0, v.shape[-1], 2) / v.shape[-1])
    x1, x2 = v[0::2], v[1::2]
    return torch.stack([x1 * theta.cos() - x2 * theta.sin(),
                        x1 * theta.sin() + x2 * theta.cos()], dim=-1).flatten()

def score(q, k, m, n):                 # query at position m, key at position n
    return rope(q, m) @ k

torch.manual_seed(1)
q, k = torch.randn(8), torch.randn(8)
print(round(score(q, k, 3, 1).item(), 4), round(score(q, k, 10, 8).item(), 4))
```

### Options

- A) The base of 10000 is too large for an 8-dimensional head, so all
  angles collapse and the scores drift apart
- B) The scores need the `1/√d` scale; without it the two offsets are
  compared on different scales and never agree
- C) Positions must be counted from 1, not 0, or the rotation for the
  first token is undefined and skews every score
- D) Only the query is rotated; the key must also be rotated by its own
  position `n` so that absolute angles cancel

### Answer

D

### Why

The relative property comes from `(R_m q)·(R_n k) = q·R_(n−m) k`: both
sides must be rotated. Rotating only `q` leaves the score depending on the
query's absolute position `m`, so equal offsets disagree.

### Why not

- A) The base sets frequencies; any base keeps the relative property when
  both vectors are rotated.
- B) A constant scale multiplies both scores equally; it cannot make
  them differ.
- C) Rotation by angle 0 is the identity, which is well defined.

## ai-fundamentals-L3-02-positional-encoding-q07

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q07
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: what-breaks
difficulty: 3
tags: [learned-positions, context-length]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Embedding.html
last-verified: 2026-09-26
status: verified
```

### Stem

What happens on the first 4,096-token request?

### Scenario

A model uses a learned absolute position table,
`nn.Embedding(2048, d_model)`, indexed by `torch.arange(seq_len)`. A
product team raises the request limit from 2,048 to 4,096 tokens without
touching the model.

### Options

- A) The model runs, and positions past 2,047 quietly reuse the last
  learned row, so quality degrades only on the tail
- B) The forward pass fails with `IndexError: index out of range in
  self`: the table has no row for position 2,048 or later
- C) The model runs, and positions wrap around modulo 2,048, so token
  2,048 is encoded exactly like token 0
- D) The model runs at full quality, because position embeddings are
  interpolated automatically for longer inputs

### Answer

B

### Why

A learned table is a lookup with exactly 2,048 rows, so index 2,048 does
not exist and `nn.Embedding` raises (verified on PyTorch 2.14.0 CPU).
Unlike sinusoids, learned rows cannot be computed for unseen positions;
extending needs new rows and further training.

### Why not

- A) Embedding lookup does not clamp indices.
- C) Nothing wraps indices unless the code does it explicitly.
- D) Interpolation is a deliberate technique someone must implement; it
  is not automatic.

## ai-fundamentals-L3-02-positional-encoding-q08

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q08
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: mcq
difficulty: 3
tags: [sinusoidal-encoding, learned-positions, extrapolation]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

Vaswani et al. tried both learned and sinusoidal position encodings. Why
did they keep the sinusoidal one?

### Options

- A) The results were nearly identical, and sinusoids may let the model
  extrapolate to sequences longer than those in training
- B) Sinusoids gave clearly better translation scores than learned
  embeddings, at every model size they tested
- C) Learned embeddings could not be trained with the Adam optimizer, so
  a fixed formula was the only option that worked
- D) Sinusoids take no memory at all, while a learned table would have
  doubled the size of the embedding layer

### Answer

A

### Why

The paper found "the two versions produced nearly identical results" and
"chose the sinusoidal version because it may allow the model to
extrapolate to sequence lengths longer than the ones encountered during
training". A formula exists for every position; a table does not.

### Why not

- B) The reported difference was negligible, not a clear win.
- C) Learned position embeddings train with Adam like any other
  parameter.
- D) A position table is small next to the vocabulary embedding; memory
  was not the reason given.

## ai-fundamentals-L3-02-positional-encoding-q09

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q09
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: mcq
difficulty: 3
tags: [alibi, attention-bias]
source: https://arxiv.org/abs/2108.12409
last-verified: 2026-09-26
status: verified
```

### Stem

How does ALiBi give a model position information?

### Options

- A) It adds a learned vector per position to the token embeddings, like
  a position table but shared across all layers
- B) It rotates queries and keys by position-dependent angles, so their
  dot products depend on the offset between them
- C) It sorts the keys by position before attention, so earlier tokens
  always receive higher attention weights
- D) It adds no position embeddings; it subtracts a penalty from each
  query-key score in proportion to their distance

### Answer

D

### Why

Press et al.: "ALiBi does not add positional embeddings to word
embeddings; instead, it biases query-key attention scores with a penalty
that is proportional to their distance." Each head gets its own fixed
slope, so some heads look locally and others farther away.

### Why not

- A) Describes learned absolute embeddings, which ALiBi removes.
- B) Describes RoPE.
- C) Attention has no sorting step; ALiBi changes scores, not order.

## ai-fundamentals-L3-02-positional-encoding-q10

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q10
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: predict-output
difficulty: 3
tags: [alibi, attention-bias]
source: https://arxiv.org/abs/2108.12409
last-verified: 2026-09-26
status: verified
```

### Stem

An ALiBi head with slope `m = 0.5`. What bias does query position 3 add to
its scores for keys 0 to 3?

### Code

```python
import torch
m, i = 0.5, 3
print(m * -(i - torch.arange(i + 1)))
```

### Options

- A) `tensor([0.0000, 0.5000, 1.0000, 1.5000])`
- B) `tensor([-0.5000, -0.5000, -0.5000, 0.0000])`
- C) `tensor([-1.5000, -1.0000, -0.5000,  0.0000])`
- D) `tensor([-3.0000, -2.0000, -1.0000,  0.0000])`

### Answer

C

### Why

The paper adds `m · [−(i − 1), ..., −2, −1, 0]` (1-indexed) after the
query-key product: 0 for the token itself, growing more negative with
distance. The slope scales the penalty; the result is a recency bias
with no learned parameters.

### Why not

- A) A positive bias would favor distant tokens, the opposite of ALiBi.
- B) A flat penalty ignores distance, which is the whole signal.
- D) Omits the slope `m`.

## ai-fundamentals-L3-02-positional-encoding-q11

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q11
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: mcq
difficulty: 3
tags: [rope, implementation]
source: https://arxiv.org/abs/2104.09864
last-verified: 2026-09-26
status: verified
```

### Stem

In a RoPE model, where in the network is the position rotation applied?

### Options

- A) To the token embeddings once at the input, the same way the original
  Transformer adds its sinusoids
- B) To the queries and keys inside every attention layer, right before
  their dot product is taken
- C) To the value vectors in every layer, so that the mixed output carries
  the position of each source token
- D) To the final hidden state only, just before the output head predicts
  the next token

### Answer

B

### Why

RoPE multiplies queries and keys by a position-dependent rotation "in
self-attention formulation", so the relative offset shows up in each
score. Values are left alone, and nothing is added to the embeddings.

### Why not

- A) Describes additive absolute encodings.
- C) Rotating values would not make the scores position-aware.
- D) By then attention is done; positions would have no effect on which
  tokens were attended.

## ai-fundamentals-L3-02-positional-encoding-q12

```yaml
id: ai-fundamentals-L3-02-positional-encoding-q12
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-02-positional-encoding
format: what-breaks
difficulty: 4
tags: [rope, context-extension, position-interpolation]
source: https://arxiv.org/abs/2306.15595
last-verified: 2026-09-26
status: verified
```

### Stem

What happens to long inputs, and what fix did Chen et al. propose?

### Scenario

A RoPE model trained only on sequences up to 2,048 tokens is served with
8,192-token prompts. Nothing else changes: no fine-tuning, no change to
the rotation.

### Options

- A) Quality collapses past 2,048 tokens as unseen angles blow up attention
  scores; they down-scale positions to fit
- B) Nothing breaks, because RoPE is relative and so any length works as
  well as the trained one without further changes
- C) The model refuses to run, because RoPE hard-codes the maximum length
  into its weight shapes during training
- D) Only speed suffers, because rotations for new positions must be
  computed on the fly rather than read from a cache

### Answer

A

### Why

Chen et al.: extrapolating "beyond the trained context length ... may lead
to catastrophically high attention scores that completely ruin the
self-attention mechanism". Position Interpolation "linearly down-scales
the input position indices to match the original context window size",
then a short fine-tune adapts the model.

### Why not

- B) Relative scores are still computed from angles the model never saw
  in training.
- C) RoPE has no learned position weights; the rotation is a formula.
- D) The failure is quality, not latency.
