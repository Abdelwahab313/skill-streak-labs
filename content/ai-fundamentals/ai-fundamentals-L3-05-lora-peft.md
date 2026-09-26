---
lesson: ai-fundamentals-L3-05-lora-peft
title: "LoRA & parameter-efficient fine-tuning"
skill: ai-fundamentals
track: training-alignment
level: L3
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L3-05-lora-peft-q01

```yaml
id: ai-fundamentals-L3-05-lora-peft-q01
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: mcq
difficulty: 3
tags: [lora, low-rank, frozen-weights]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
```

### Stem

What does LoRA train, and what does it leave untouched?

### Options

- A) It freezes the pretrained weights and trains two small matrices per
  layer whose product is added to each frozen weight
- B) It trains every pretrained weight, but in lower precision, and then
  rounds the weights back to full precision at the end
- C) It freezes all layers but the last few, and trains those final layers
  in full, like classic transfer learning on a new task
- D) It trains a small copy of the whole model, then distills what the
  copy learned back into the frozen original network

### Answer

A

### Why

Hu et al.: LoRA "freezes the pretrained model weights and injects
trainable rank decomposition matrices into each layer". The forward pass
becomes `h = W₀x + BAx`, with `B` (d×r) and `A` (r×k) for a small rank
`r`.

### Why not

- B) Describes lower-precision full fine-tuning, not LoRA.
- C) Describes partial fine-tuning; LoRA touches many layers but trains
  none of their original weights.
- D) Describes distillation.

## ai-fundamentals-L3-05-lora-peft-q02

```yaml
id: ai-fundamentals-L3-05-lora-peft-q02
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: predict-output
difficulty: 3
tags: [lora, parameter-count]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
```

### Stem

A 4096×4096 projection gets a rank-8 LoRA. What prints (full weights,
LoRA weights, share)?

### Code

```python
d, r = 4096, 8
full = d * d
lora = d * r + r * d
print(full, lora, f"{100 * lora / full:.2f}%")
```

### Options

- A) `16777216 32768 0.20%`
- B) `16777216 4096 0.02%`
- C) `16777216 65536 3.12%`
- D) `16777216 65536 0.39%`

### Answer

D

### Why

`B` is 4096×8 and `A` is 8×4096: 2·d·r = 65,536 trainable values instead
of d² = 16.8 M, or 2r/d ≈ 0.39%. The saving grows with `d`, which is why
LoRA pays off most on wide layers.

### Why not

- A) Counts only one of the two factors.
- B) Counts a single rank-1 vector per side.
- C) Right count, wrong share (uses r/d·4 instead of 2r/d).

## ai-fundamentals-L3-05-lora-peft-q03

```yaml
id: ai-fundamentals-L3-05-lora-peft-q03
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: predict-output
difficulty: 3
tags: [lora, initialization]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
```

### Stem

LoRA factors initialized the way the paper does. Before any training,
what does this print?

### Code

```python
import torch
torch.manual_seed(0)
W = torch.randn(64, 64)
A = torch.randn(8, 64) * 0.01          # r = 8
B = torch.zeros(64, 8)
x = torch.randn(5, 64)
print(torch.equal(x @ W.T, x @ W.T + x @ (B @ A).T))
```

### Answer

`True`

### Why

"We use a random Gaussian initialization for A and zero for B, so ∆W = BA
is zero at the beginning of training." The adapted model starts as an
exact copy of the pretrained one, so fine-tuning begins from known-good
behavior.

## ai-fundamentals-L3-05-lora-peft-q04

```yaml
id: ai-fundamentals-L3-05-lora-peft-q04
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: mcq
difficulty: 3
tags: [lora, initialization]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
```

### Stem

Why is exactly one of LoRA's two factors initialized to zero?

### Options

- A) Zero factors use less memory on the GPU, and one of the two is
  enough to meet the memory budget
- B) A zero factor makes the update matrix full rank, which a pair of
  random factors could never produce
- C) The update starts at zero, so training begins at the pretrained
  weights, yet the random factor lets gradients flow
- D) Only the zero factor is trained; the random one stays fixed for the
  whole run and serves as a frozen random projection

### Answer

C

### Why

With `B = 0`, `BA = 0` and the first forward pass matches the base model.
The gradient for `B` is proportional to `A`, which is random and nonzero,
so `B` moves on step one. Zeroing both would leave both gradients zero.

### Why not

- A) A zero tensor occupies the same memory as any other.
- B) `BA` has rank at most `r` whatever the initialization.
- D) Both factors are trainable in LoRA.

## ai-fundamentals-L3-05-lora-peft-q05

```yaml
id: ai-fundamentals-L3-05-lora-peft-q05
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: predict-output
difficulty: 3
tags: [lora, rank]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
```

### Stem

A LoRA update with `r = 8` on a 64×64 layer. What prints (rank of the
update, its shape)?

### Code

```python
import torch
torch.manual_seed(0)
B = torch.randn(64, 8); A = torch.randn(8, 64)
print(torch.linalg.matrix_rank(B @ A).item(), (B @ A).shape)
```

### Options

- A) `64 torch.Size([64, 64])`
- B) `8 torch.Size([64, 64])`
- C) `8 torch.Size([8, 8])`
- D) `64 torch.Size([8, 64])`

### Answer

B

### Why

The product is full-sized (64×64) so it can be added to `W₀`, but its rank
cannot exceed the inner dimension `r = 8`. LoRA's bet is that the change
fine-tuning needs is low-rank; Hu et al. report that "a very low rank
(i.e., r in Figure 1 can be one or two) suffices" in their experiments.

### Why not

- A) Right shape, but a product through 8 dimensions cannot have rank 64.
- C) Right rank, but `B @ A` is 64×64, not r×r (`A @ B` would be 8×8).
- D) The shape of `A`, not of the product.

## ai-fundamentals-L3-05-lora-peft-q06

```yaml
id: ai-fundamentals-L3-05-lora-peft-q06
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: debug-snippet
difficulty: 4
tags: [lora, merging, scaling]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A deploy script merges a LoRA adapter into the base weights, but the
merged model disagrees with the adapter run; this prints `False`. What is
the bug?

### Code

```python
import torch
torch.manual_seed(0)
W = torch.randn(32, 32); A = torch.randn(4, 32); B = torch.randn(32, 4)
alpha, r = 16, 4
x = torch.randn(3, 32)
lora_out = x @ W.T + (alpha / r) * (x @ A.T @ B.T)
merged = W + B @ A
print(torch.allclose(lora_out, x @ merged.T, atol=1e-4))
```

### Options

- A) Merging is impossible in principle: the adapter path is nonlinear,
  so it must stay a separate branch at inference time
- B) The merge must use `A @ B` instead of `B @ A`, because the adapter is
  applied to `x` before the base weight is applied
- C) `atol=1e-4` is too strict for float32 matmuls of this size, so a
  correct merge still fails the tolerance check
- D) The merge drops the `alpha / r` scale that the adapter path applies,
  so it should be `W + (alpha / r) * B @ A`

### Answer

D

### Why

LoRA scales the update "by α/r" in the forward pass, so the merged weight
must be `W₀ + (α/r)·BA`. Here α/r = 4, so the merged model applies only a
quarter of the learned change. With the scale included the merge is exact
up to float error.

### Why not

- A) `W₀x + BAx = (W₀ + BA)x`: the adapter is linear, which is what makes
  merging possible.
- B) `A @ B` is r×r and cannot be added to a 32×32 weight.
- C) The mismatch is a factor of 4, far beyond any rounding error.

## ai-fundamentals-L3-05-lora-peft-q07

```yaml
id: ai-fundamentals-L3-05-lora-peft-q07
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: mcq
difficulty: 3
tags: [lora, adapters, inference-latency]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
```

### Stem

A latency-sensitive service compares LoRA with adapter layers (Houlsby et
al.). Which difference matters most for serving?

### Options

- A) Adapters train far fewer parameters than LoRA, so their fine-tuned
  checkpoints are much smaller to store and load
- B) LoRA can be merged into the base weights, adding no inference
  latency; adapters insert extra layers that run in sequence
- C) LoRA needs a separate model server per task, while adapters let many
  tasks share one server without any extra cost
- D) Adapters work only on encoder models, while LoRA works only on
  decoder models, so the choice is fixed by architecture

### Answer

B

### Why

Hu et al. list "Adapter Layers Introduce Inference Latency" as the
adapters' main drawback, while for LoRA "we can explicitly compute and
store W = W0 + BA and perform inference as usual". A merged LoRA model has
exactly the base model's shape and cost.

### Why not

- A) Parameter budgets are comparable and tunable for both.
- C) LoRA adapters can be swapped on one base model; that is a selling
  point.
- D) Both methods apply to any Transformer.

## ai-fundamentals-L3-05-lora-peft-q08

```yaml
id: ai-fundamentals-L3-05-lora-peft-q08
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: what-breaks
difficulty: 4
tags: [lora, initialization, zero-gradient]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does the loss curve show?

### Scenario

A custom LoRA layer initializes both `A` and `B` to zeros "so the model
starts exactly at the pretrained weights". Training runs for an epoch with
a normal learning rate.

### Options

- A) The loss stays flat: both gradients are exactly zero, so neither
  factor ever moves away from zero
- B) The loss falls normally, because LoRA only needs `BA = 0` at the
  start and any initialization achieves that
- C) The loss explodes on step one, because zero factors make the update
  matrix singular and the gradient diverges
- D) The loss falls slowly at first and then normally, because the
  factors pick up noise from dropout and break free

### Answer

A

### Why

`∂L/∂A` is proportional to `Bᵀ` and `∂L/∂B` to `Aᵀ`; with both zero, both
gradients are zero (a real run prints `0.0 0.0`), a fixed point. The paper
zeros only `B` and draws `A` from a Gaussian, which gives the same start
but a nonzero gradient for `B`.

### Why not

- B) Starting at zero is necessary but not sufficient; the gradients must
  also be nonzero.
- C) Zero gradients cannot diverge; nothing moves.
- D) Noise on the input `x` is still multiplied by zero factors, so the
  gradients stay zero; nothing breaks the symmetry.

## ai-fundamentals-L3-05-lora-peft-q09

```yaml
id: ai-fundamentals-L3-05-lora-peft-q09
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: fill-blank
difficulty: 2
tags: [frozen-weights, requires-grad]
source: https://docs.pytorch.org/docs/2.14/generated/torch.Tensor.requires_grad_.html
last-verified: 2026-09-26
status: verified
```

### Stem

Freeze the base layer before attaching adapters, so that this prints `0`.

### Code

```python
import torch
model = torch.nn.Linear(4, 4)
for p in model.parameters(): p.requires_grad_(____)
print(sum(p.numel() for p in model.parameters() if p.requires_grad))
```

### Answer

`False`

### Why

`requires_grad_(False)` stops autograd from computing gradients for the
base weights, so the optimizer has nothing to update and no optimizer
state is kept for them. This is where LoRA's memory saving comes from:
only the adapter factors carry gradients and Adam moments.

## ai-fundamentals-L3-05-lora-peft-q10

```yaml
id: ai-fundamentals-L3-05-lora-peft-q10
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: mcq
difficulty: 4
tags: [qlora, quantization, nf4]
source: https://arxiv.org/abs/2305.14314
last-verified: 2026-09-26
status: verified
```

### Stem

What does QLoRA change relative to plain LoRA?

### Options

- A) It quantizes the LoRA factors to 4 bits while keeping the base model
  in 16-bit precision throughout training
- B) It replaces the low-rank factors with a 4-bit copy of the full
  weights, which is then fine-tuned directly
- C) It keeps the frozen base model in 4-bit NF4 and backpropagates
  through it into 16-bit LoRA adapters
- D) It trains in 4 bits end to end, including the optimizer state, and
  never keeps any values in higher precision

### Answer

C

### Why

Dettmers et al.: QLoRA "backpropagates gradients through a frozen, 4-bit
quantized pretrained language model into Low Rank Adapters". Its
additions are 4-bit NormalFloat (NF4), double quantization of the
quantization constants, and paged optimizers.

### Why not

- A) Reverses which part is quantized; the frozen base is the big part.
- B) The low-rank adapters are kept; the full weights stay frozen.
- D) Adapters and computation use higher precision; only the stored base
  weights are 4-bit.

## ai-fundamentals-L3-05-lora-peft-q11

```yaml
id: ai-fundamentals-L3-05-lora-peft-q11
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: mcq
difficulty: 3
tags: [lora, multi-task, adapter-swapping]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
```

### Stem

A platform serves 50 customer-specific fine-tunes of one base model. Why
does LoRA fit this better than 50 full fine-tunes?

### Options

- A) LoRA fine-tunes need no training data of their own, so each
  customer's model can be generated from its base model directly
- B) LoRA models generate text faster than full fine-tunes, so the same
  hardware serves 50 times as many requests per second
- C) LoRA guarantees that no customer's data can affect another's model,
  which full fine-tuning cannot do by any means
- D) One frozen base is shared; each task adds only small factors, and
  switching means swapping `BA` rather than a whole model

### Answer

D

### Why

The paper: to switch tasks "we can recover W0 by subtracting BA and then
adding a different B′A′, a quick operation with very little memory
overhead". Fifty tasks cost one base model plus fifty small adapters,
not fifty full copies.

### Why not

- A) Each adapter is still trained on task data.
- B) Merged LoRA runs at base-model speed, not faster.
- C) Isolation comes from training each adapter separately; full
  fine-tunes trained separately are isolated too.

## ai-fundamentals-L3-05-lora-peft-q12

```yaml
id: ai-fundamentals-L3-05-lora-peft-q12
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-05-lora-peft
format: predict-output
difficulty: 3
tags: [lora, alpha, scaling]
source: https://arxiv.org/abs/2106.09685
last-verified: 2026-09-26
status: verified
```

### Stem

`alpha` is fixed at 16 while the rank is swept. What scale factor is
applied to the LoRA update at each rank?

### Code

```python
alpha = 16
print([alpha / r for r in [4, 8, 16]])
```

### Options

- A) `[4.0, 2.0, 1.0]`
- B) `[16, 16, 16]`
- C) `[0.25, 0.5, 1.0]`
- D) `[64, 128, 256]`

### Answer

A

### Why

The update is scaled by `α/r`, so raising the rank with α fixed shrinks
each rank's contribution. Hu et al. note this scaling "helps to reduce the
need to retune hyperparameters when we vary r": the total update keeps a
similar size across ranks.

### Why not

- B) Ignores the division by `r`.
- C) Inverts the ratio (`r/α`).
- D) Multiplies instead of dividing.
