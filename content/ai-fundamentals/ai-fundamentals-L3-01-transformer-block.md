---
lesson: ai-fundamentals-L3-01-transformer-block
title: "Transformer block anatomy: residuals, norms, MLP"
skill: ai-fundamentals
track: transformers
level: L3
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L3-01-transformer-block-q01

```yaml
id: ai-fundamentals-L3-01-transformer-block-q01
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: mcq
difficulty: 3
tags: [post-ln, residual-connection, layer-norm]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

In the original Transformer, how is each sub-layer (attention or
feed-forward) wired into the block?

### Options

- A) `x + LayerNorm(Sublayer(x))`: the sub-layer output is normalized
  first, then added to the untouched input
- B) `Sublayer(LayerNorm(x))`: the input is normalized, and the result
  replaces `x` with no skip path around it
- C) `LayerNorm(x + Sublayer(x))`: the sub-layer output is added to its
  input, then the sum is normalized
- D) `LayerNorm(Sublayer(x)) * x`: the normalized output gates the input
  elementwise instead of being added to it

### Answer

C

### Why

Vaswani et al.: "the output of each sub-layer is LayerNorm(x +
Sublayer(x))". This placement, normalization after the residual add, is
called Post-LN. Later models moved the norm inside the residual branch
(Pre-LN), which changes training stability.

### Why not

- A) Normalizes only the branch; that is closer to a Pre-LN variant, not
  the original wiring.
- B) Drops the residual connection, which the paper keeps around every
  sub-layer.
- D) Gating is a GLU-style idea inside the FFN, not how sub-layers join
  the residual path.

## ai-fundamentals-L3-01-transformer-block-q02

```yaml
id: ai-fundamentals-L3-01-transformer-block-q02
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: predict-output
difficulty: 3
tags: [layer-norm, normalization]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.LayerNorm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Activations with mean around 3 and spread around 5 go through a fresh
`LayerNorm`. What prints for row 0 (mean, then biased variance)?

### Code

```python
import torch, torch.nn as nn
torch.manual_seed(0)
x = torch.randn(4, 8) * 5 + 3
y = nn.LayerNorm(8)(x)
print(round(y[0].mean().item(), 4), round(y[0].var(unbiased=False).item(), 3))
```

### Options

- A) `0.0 1.0`
- B) `3.0 25.0`
- C) `0.0 5.0`
- D) `3.0 1.0`

### Answer

A

### Why

LayerNorm subtracts each row's mean and divides by its standard deviation
over the last `normalized_shape` dimensions. A fresh layer has weight 1
and bias 0, so every token vector comes out with mean 0 and variance 1,
whatever its original scale.

### Why not

- B) The input statistics; normalization removes them.
- C) Centers the row but keeps the spread; LayerNorm also rescales.
- D) Rescales but keeps the offset; LayerNorm also re-centers.

## ai-fundamentals-L3-01-transformer-block-q03

```yaml
id: ai-fundamentals-L3-01-transformer-block-q03
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: predict-output
difficulty: 4
tags: [rms-norm, layer-norm, re-centering]
source: https://arxiv.org/abs/1910.07467
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Same input, two norms. What prints (LayerNorm output mean, then RMSNorm
output mean)?

### Code

```python
import torch, torch.nn as nn
x = torch.tensor([11.0, 12.0, 13.0, 14.0])
print(round(nn.LayerNorm(4)(x).mean().item(), 3),
      round(nn.RMSNorm(4)(x).mean().item(), 3))
```

### Options

- A) `0.0 0.0`
- B) `12.5 1.0`
- C) `1.0 0.0`
- D) `0.0 0.996`

### Answer

D

### Why

RMSNorm divides by the root mean square and never subtracts the mean;
Zhang & Sennrich "hypothesize that re-centering invariance in LayerNorm
is dispensable". Here the values are all near their RMS (≈12.5), so the
output sits near 1, while LayerNorm centers it on 0.

### Why not

- A) Assumes RMSNorm also re-centers; it only re-scales.
- B) Treats LayerNorm as a no-op on the mean.
- C) Swaps the two behaviors.

## ai-fundamentals-L3-01-transformer-block-q04

```yaml
id: ai-fundamentals-L3-01-transformer-block-q04
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: mcq
difficulty: 4
tags: [pre-ln, post-ln, warmup]
source: https://arxiv.org/abs/2002.04745
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate asks why the block moved LayerNorm inside the residual
branch (Pre-LN). What did Xiong et al. show about that change?

### Options

- A) Pre-LN cuts the parameter count in half, because each block then
  needs only one normalization layer instead of two
- B) Pre-LN keeps gradients well-behaved at initialization, so the
  learning-rate warm-up stage can be removed
- C) Pre-LN makes attention exactly linear in sequence length, because
  normalized queries never produce large dot products
- D) Pre-LN is required for causal masking, since Post-LN blocks let the
  normalization leak future tokens into the past

### Answer

B

### Why

For Post-LN, "the expected gradients of the parameters near the output
layer are large" at initialization, so a large learning rate is unstable
and warm-up is needed. Xiong et al. "are the first to show that the
learning-rate warm-up stage can be removed for the Pre-LN Transformer".

### Why not

- A) Both variants have a norm per sub-layer; placement changes, not
  count.
- C) Attention cost depends on the n×n score matrix, not on norm
  placement.
- D) LayerNorm acts per token over features, so neither placement mixes
  positions.

## ai-fundamentals-L3-01-transformer-block-q05

```yaml
id: ai-fundamentals-L3-01-transformer-block-q05
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: predict-output
difficulty: 3
tags: [feed-forward, parameter-count, d-ff]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

The paper's base FFN: `d_model = 512`, inner size `2048`. How many
parameters does it have?

### Code

```python
import torch.nn as nn
ffn = nn.Sequential(nn.Linear(512, 2048), nn.ReLU(), nn.Linear(2048, 512))
print(sum(p.numel() for p in ffn.parameters()))
```

### Options

- A) `1048576`
- B) `2099712`
- C) `2097152`
- D) `4194304`

### Answer

B

### Why

Two weight matrices of 512×2048 give 2,097,152, plus biases 2048 + 512.
The paper sets "dmodel = 512, and the inner-layer has dimensionality
dff = 2048"; this 4× expansion is why the FFN, not attention, holds most
of a block's weights.

### Why not

- A) Counts only one of the two matrices.
- C) Forgets the two bias vectors.
- D) Counts each matrix twice, as if the layers were not shared across
  positions.

## ai-fundamentals-L3-01-transformer-block-q06

```yaml
id: ai-fundamentals-L3-01-transformer-block-q06
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: fill-blank
difficulty: 3
tags: [pre-ln, residual-connection]
source: https://arxiv.org/abs/2002.04745
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so this Pre-LN feed-forward sub-layer keeps its residual
path.

### Code

```python
import torch.nn as nn

class FFBlock(nn.Module):
    def __init__(self, d):
        super().__init__()
        self.norm = nn.LayerNorm(d)
        self.ff = nn.Sequential(nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d))

    def forward(self, x):
        return ____ + self.ff(self.norm(x))
```

### Answer

`x`

### Why

In Pre-LN the norm sits inside the branch and the raw input is added back
unnormalized: `x + F(LN(x))`. The identity path lets gradients reach early
layers directly; adding `self.norm(x)` instead would put a norm on the
residual stream, which is the Post-LN pattern again.

## ai-fundamentals-L3-01-transformer-block-q07

```yaml
id: ai-fundamentals-L3-01-transformer-block-q07
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: what-breaks
difficulty: 3
tags: [residual-connection, deep-networks, degradation]
source: https://arxiv.org/abs/1512.03385
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when the deep variant trains?

### Scenario

To "simplify the graph", a refactor removes every residual add from a
48-block model, so each block computes `x = Sublayer(LN(x))`. The same
code with 6 blocks trained fine before and after the change.

### Options

- A) Nothing measurable, because the norms alone keep activations in
  range and residuals only matter for inference speed
- B) Training loss drops faster than before, because each block must now
  learn the full transform instead of a small correction
- C) Only the validation loss rises, because removing the skip paths
  makes the deep model overfit its training data
- D) Training loss stalls higher than the shallow model's: the deep stack
  is harder to optimize without identity paths

### Answer

D

### Why

He et al. describe the degradation problem: with depth "accuracy gets
saturated ... and then degrades rapidly", and "such degradation is not
caused by overfitting" since training error also rises. Residual paths
let a block default to near-identity (`F(x) + x`), which keeps deep
stacks trainable.

### Why not

- A) Normalization fixes scale, not the missing identity path through
  48 blocks.
- B) Learning a full transform per block is harder, not faster.
- C) The failure shows up in *training* loss, so it is optimization, not
  overfitting.

## ai-fundamentals-L3-01-transformer-block-q08

```yaml
id: ai-fundamentals-L3-01-transformer-block-q08
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: debug-snippet
difficulty: 4
tags: [normalization-axis, causal-leak, layer-norm]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.LayerNorm.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A custom norm in a decoder-only model passes shape tests, yet this check
prints `False`: editing the last token changed position 0's output. What
is the bug?

### Code

```python
import torch
torch.manual_seed(0)
def seq_norm(x):                       # x: (batch, seq, d)
    return (x - x.mean(dim=1, keepdim=True)) / x.std(dim=1, keepdim=True)
a = torch.randn(1, 5, 8)
b = a.clone(); b[0, 4] += 10.0         # change only the last token
print(torch.allclose(seq_norm(a)[0, 0], seq_norm(b)[0, 0]))
```

### Options

- A) Statistics are taken over `dim=1`, the sequence axis, so every
  position sees later tokens; normalize over the feature axis `dim=-1`
- B) The missing `eps` in the denominator lets tiny variances blow up,
  and that numerical noise is what changes the output at position 0
- C) `x.std` uses the unbiased estimator here, while LayerNorm uses the
  biased one, and that mismatch shifts every position's output
- D) The norm lacks learnable weight and bias, so its outputs cannot be
  stable until those affine parameters are trained

### Answer

A

### Why

LayerNorm computes statistics per token over its features (the last
`normalized_shape` dims). Pooling over the sequence mixes every position
into every other, so the future leaks into the past and the causal mask
no longer guarantees anything.

### Why not

- B) A missing `eps` risks division by zero, not a dependency on other
  tokens.
- C) Changes the scale by a constant factor, the same for any input.
- D) Affine parameters rescale per feature; they cannot create
  cross-position dependence.

## ai-fundamentals-L3-01-transformer-block-q09

```yaml
id: ai-fundamentals-L3-01-transformer-block-q09
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: predict-output
difficulty: 4
tags: [swiglu, glu-variants, parameter-count]
source: https://arxiv.org/abs/2002.05202
last-verified: 2026-09-26
status: verified
```

### Stem

A bias-free ReLU FFN (two matrices) vs a SwiGLU FFN (three matrices) at
`d = 512`. What prints?

### Code

```python
d = 512
relu_ffn = 2 * d * 2048
swiglu = 3 * d * int(2048 * 2 / 3)
print(relu_ffn, swiglu)
```

### Options

- A) `2097152 3145728`
- B) `2097152 1048576`
- C) `2097152 2096640`
- D) `1048576 2096640`

### Answer

C

### Why

GLU variants have "three weight matrices, as opposed to two", so Shazeer
reduces the hidden size by a factor of 2/3 "to keep the number of
parameters and the amount of computation constant". 3 × 512 × 1365 lands
within rounding of 2 × 512 × 2048.

### Why not

- A) Keeps the full 2048 hidden size with a third matrix: 50% more
  parameters, not a fair comparison.
- B) Shrinks too far, as if the hidden size were halved per matrix.
- D) Miscounts the baseline as one matrix.

## ai-fundamentals-L3-01-transformer-block-q10

```yaml
id: ai-fundamentals-L3-01-transformer-block-q10
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: mcq
difficulty: 3
tags: [feed-forward, attention, token-mixing]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

Within one block, which sub-layer moves information between positions,
and which one works on each position alone?

### Options

- A) The FFN mixes positions through its large hidden layer, while
  attention transforms each token's vector on its own
- B) Both mix positions equally; the only difference between them is
  that attention has no nonlinearity at all
- C) Neither mixes positions; information flows between tokens only
  through the residual stream that joins the blocks
- D) Attention mixes positions; the FFN is applied to each position
  separately with the same weights

### Answer

D

### Why

The paper's FFN "is applied to each position separately and identically"
(equivalently, two convolutions with kernel size 1). Attention is the only
place one token reads another, so all cross-token reasoning must route
through it.

### Why not

- A) Swaps the roles; the FFN has no cross-position weights.
- B) The FFN never mixes positions, and attention has a softmax.
- C) The residual stream is per position; it carries, but does not mix,
  information.

## ai-fundamentals-L3-01-transformer-block-q11

```yaml
id: ai-fundamentals-L3-01-transformer-block-q11
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: order-steps
difficulty: 3
tags: [pre-ln, block-order, residual-connection]
source: https://arxiv.org/abs/2002.04745
last-verified: 2026-09-26
status: verified
```

### Stem

Order the operations of one Pre-LN decoder block, from input `x` to
block output.

### Steps

- A) Add the attention output to `x` (first residual add)
- B) Apply LayerNorm to `x`
- C) Run the feed-forward network
- D) Run causal self-attention on the normalized input
- E) Apply the second LayerNorm to the updated residual stream
- F) Add the feed-forward output to the residual stream

### Answer

B, D, A, E, C, F

### Why

Pre-LN puts each norm at the start of its branch and adds each branch
back to the unnormalized stream: `x = x + Attn(LN1(x))`, then
`x = x + FFN(LN2(x))`. Xiong et al. contrast this with Post-LN, which
normalizes after each add.

## ai-fundamentals-L3-01-transformer-block-q12

```yaml
id: ai-fundamentals-L3-01-transformer-block-q12
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-01-transformer-block
format: mcq
difficulty: 3
tags: [rms-norm, efficiency]
source: https://arxiv.org/abs/1910.07467
last-verified: 2026-09-26
status: verified
```

### Stem

What does RMSNorm give up compared with LayerNorm, and what did its
authors report in exchange?

### Options

- A) It drops mean subtraction; they report comparable quality with 7%
  to 64% less running time
- B) It drops the learned gain; they report higher accuracy on every
  task, at the same running time
- C) It drops division by the scale; they report faster convergence but
  a worse final loss on most tasks
- D) It drops per-token statistics for per-batch ones; they report lower
  memory use at large batch sizes

### Answer

A

### Why

Zhang & Sennrich keep re-scaling but drop re-centering, and report that
"RMSNorm achieves comparable performance against LayerNorm but reduces
the running time by 7%∼64% on different models". One fewer reduction per
token is the saving.

### Why not

- B) RMSNorm keeps a learned gain; the paper claims parity, not wins
  everywhere.
- C) Division by the RMS is exactly what RMSNorm keeps.
- D) Per-batch statistics describe BatchNorm; RMSNorm stays per token.
