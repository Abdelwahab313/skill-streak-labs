---
lesson: ai-fundamentals-L4-02-mixed-precision
title: "Mixed precision & numerics"
skill: ai-fundamentals
track: ml-foundations
level: L4
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L4-02-mixed-precision-q01

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q01
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: mcq
difficulty: 4
tags: [mixed-precision, master-weights, loss-scaling]
source: https://arxiv.org/abs/1710.03740
last-verified: 2026-09-26
status: verified
```

### Stem

Micikevicius et al. train in half precision without losing accuracy.
Which three techniques do they combine?

### Options

- A) Stochastic rounding of every weight, a larger batch size, and a
  longer warmup to absorb the extra rounding noise
- B) Pruning of small weights, 8-bit optimizer states, and gradient
  checkpointing to cut the memory spent on activations
- C) An FP32 master copy of the weights, loss scaling, and FP16 products
  accumulated into FP32 outputs
- D) Training fully in FP16, then a final epoch in FP32 to recover any
  accuracy that was lost to the lower precision

### Answer

C

### Why

The paper keeps "a single-precision copy of weights that accumulates the
gradients after each optimizer step", uses "loss-scaling to preserve
gradient values with small magnitudes", and uses "half-precision
arithmetic that accumulates into single-precision outputs". Each fixes a
different FP16 failure: lost updates, underflow, and summation error.

### Why not

- A) Stochastic rounding is a separate research direction, not this
  recipe.
- B) Memory-saving techniques unrelated to precision.
- D) Mixed precision keeps FP32 where it matters throughout training.

## ai-fundamentals-L4-02-mixed-precision-q02

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q02
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: predict-output
difficulty: 4
tags: [float16, bfloat16, dynamic-range]
source: https://docs.pytorch.org/docs/2.14/type_info.html
last-verified: 2026-09-26
status: verified
```

### Stem

What are the largest finite values of `float16` and `bfloat16`?

### Code

```python
import torch
print(torch.finfo(torch.float16).max, torch.finfo(torch.bfloat16).max)
```

### Options

- A) `65504.0 3.3895313892515355e+38`
- B) `65504.0 65504.0`
- C) `3.3895313892515355e+38 65504.0`
- D) `32767.0 3.4028234663852886e+38`

### Answer

A

### Why

Both are 16-bit, but bfloat16 spends 8 bits on the exponent (like FP32)
and FP16 only 5. So bfloat16 reaches about 3.4×10³⁸, while FP16 overflows
past 65,504. Kalamkar et al.: bfloat16's range "is the same as that of
IEEE 754 floating-point format (FP32)".

### Why not

- B) Assumes equal bit width means equal range.
- C) Swaps the formats.
- D) Uses the int16 maximum for FP16 and the FP32 maximum for bfloat16.

## ai-fundamentals-L4-02-mixed-precision-q03

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q03
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: predict-output
difficulty: 4
tags: [underflow, loss-scaling, float16]
source: https://arxiv.org/abs/1710.03740
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A gradient of 1e-8 cast to FP16, then the same gradient scaled by 1024
first. What prints?

### Code

```python
import torch
g = torch.tensor(1e-8)
print(g.to(torch.float16).item(), (g * 1024).to(torch.float16).item())
```

### Options

- A) `1e-08 1.024e-05`
- B) `0.0 0.0`
- C) `1e-08 0.0`
- D) `0.0 1.0251998901367188e-05`

### Answer

D

### Why

"Any value whose magnitude is smaller than 2−24 becomes zero in FP16"
(≈6×10⁻⁸). Multiplying the loss by a scale factor shifts every gradient
into the representable range; they are divided back in FP32 before the
update. The slightly odd digits are FP16 rounding.

### Why not

- A) Assumes FP16 can hold 1e-8.
- B) Assumes scaling by 1024 is not enough; 1e-5 is well above the FP16
  subnormal floor.
- C) Reverses which value survives.

## ai-fundamentals-L4-02-mixed-precision-q04

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q04
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: mcq
difficulty: 4
tags: [bfloat16, loss-scaling]
source: https://arxiv.org/abs/1905.12322
last-verified: 2026-09-26
status: verified
```

### Stem

A team moving from FP16 to bfloat16 asks whether they still need a
gradient scaler. What is the answer and the reason?

### Options

- A) Yes, more than before: bfloat16 has fewer exponent bits than FP16,
  so small gradients underflow even more often
- B) Usually no: bfloat16 keeps FP32's exponent range, so gradients that
  underflow in FP16 stay representable
- C) Yes, because autocast refuses to run bfloat16 on any device unless a
  gradient scaler object is attached to it
- D) No, because bfloat16 has more mantissa bits than FP16, so every
  gradient is stored with more precision

### Answer

B

### Why

Kalamkar et al.: "Maintaining the same range as FP32 is important to
ensure that no hyper-parameter tuning is required", and "FP16-based
training requires tuning an additional hyper-parameter for loss scaling"
while their bfloat16 runs needed no changes.

### Why not

- A) bfloat16 has more exponent bits (8 vs 5), not fewer.
- C) Autocast with bfloat16 runs without a scaler.
- D) bfloat16 has *fewer* mantissa bits (7 vs 10); range, not precision,
  is its advantage.

## ai-fundamentals-L4-02-mixed-precision-q05

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q05
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: predict-output
difficulty: 4
tags: [master-weights, float16, swamping]
source: https://arxiv.org/abs/1710.03740
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A weight of 1.0 receives an update of 1e-4, once in FP16 and once in
FP32. What prints?

### Code

```python
import torch
w = torch.tensor(1.0, dtype=torch.float16)
print((w + 1e-4).item(), (w.float() + 1e-4).item())
```

### Options

- A) `1.0001 1.0001`
- B) `1.0 1.0`
- C) `1.0 1.000100016593933`
- D) `1.0009765625 1.000100016593933`

### Answer

C

### Why

FP16's spacing near 1.0 is 2⁻¹⁰ ≈ 0.00098, so adding 1e-4 rounds back to
1.0 and the update is lost. This is why Micikevicius et al. keep an FP32
master copy of the weights: many small updates must accumulate somewhere
precise enough to hold them.

### Why not

- A) Assumes FP16 resolves 1e-4 near 1.0.
- B) FP32 resolves the update (its spacing near 1 is about 1.2e-7).
- D) Rounds the update up to one full FP16 step; round-to-nearest drops
  it.

## ai-fundamentals-L4-02-mixed-precision-q06

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q06
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: predict-output
difficulty: 4
tags: [overflow, float16, bfloat16]
source: https://docs.pytorch.org/docs/2.14/type_info.html
last-verified: 2026-09-26
status: verified
```

### Stem

An activation of 300 is squared inside an FP16 layer, and again in
bfloat16. What prints?

### Code

```python
import torch
x = torch.tensor(300.0, dtype=torch.float16)
print((x * x).item(), (x.to(torch.bfloat16) * x.to(torch.bfloat16)).item())
```

### Options

- A) `90000.0 90000.0`
- B) `inf 90112.0`
- C) `65504.0 90112.0`
- D) `inf inf`

### Answer

B

### Why

90,000 exceeds FP16's maximum of 65,504, so it overflows to `inf`, which
then poisons the loss. bfloat16 has room for it but only 8 bits of
significand, so it rounds to 90,112. Range and precision are separate
failure modes.

### Why not

- A) Assumes both formats hold 90,000 exactly.
- C) FP16 overflow gives `inf`, not a clamp to the maximum.
- D) bfloat16's range reaches about 3.4×10³⁸.

## ai-fundamentals-L4-02-mixed-precision-q07

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q07
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: predict-output
difficulty: 5
tags: [accumulation, float16, precision]
source: https://arxiv.org/abs/1710.03740
last-verified: 2026-09-26
status: verified
```

### Stem

An FP16 running sum has reached 2048. What do `+1` and `+2` give?

### Code

```python
import torch
s = torch.tensor(2048.0, dtype=torch.float16)
print((s + 1).item(), (s + 2).item())
```

### Options

- A) `2048.0 2050.0`
- B) `2049.0 2050.0`
- C) `2048.0 2048.0`
- D) `inf inf`

### Answer

A

### Why

With 10 mantissa bits, FP16 numbers between 2048 and 4096 are spaced 2
apart, so `+1` rounds back (ties to even) while `+2` lands on the grid. A
long FP16 sum of small terms stalls this way, which is why products are
accumulated "into single-precision outputs".

### Why not

- B) Assumes integer precision holds at this magnitude.
- C) `+2` is exactly one grid step and survives.
- D) 2050 is far below FP16's maximum.

## ai-fundamentals-L4-02-mixed-precision-q08

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q08
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: debug-snippet
difficulty: 4
tags: [grad-scaler, gradient-clipping, amp]
source: https://docs.pytorch.org/docs/2.14/notes/amp_examples.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

After enabling AMP, clipping to `max_norm=1.0` reports a gradient norm of
`96821.3` every step, and training behaves as if it were never clipped.
What is wrong?

### Code

```python
import torch
torch.manual_seed(0)
model = torch.nn.Linear(4, 1)
opt = torch.optim.SGD(model.parameters(), lr=0.1)
scaler = torch.amp.GradScaler("cpu", init_scale=65536.0)
loss = model(torch.randn(8, 4)).pow(2).mean()
scaler.scale(loss).backward()
print(round(torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0).item(), 1))
```

### Options

- A) `clip_grad_norm_` does not support mixed precision, so it must be
  replaced by clipping each gradient value one at a time
- B) The scale of 65536 is too high, and lowering it to 1.0 is the only
  way to make gradient clipping work under AMP
- C) Clipping must happen after `scaler.step(opt)`, once the optimizer has
  applied the update with the scaled gradients
- D) The gradients are still multiplied by the scale; call
  `scaler.unscale_(opt)` before clipping so the threshold applies

### Answer

D

### Why

PyTorch's AMP notes: "If you attempted to clip without unscaling, the
gradients' norm/maximum magnitude would also be scaled, so your requested
threshold ... would be invalid." `unscale_` divides the gradients by the
scale in place; `scaler.step` then knows not to unscale again.

### Why not

- A) `clip_grad_norm_` works on unscaled AMP gradients.
- B) Disabling scaling reintroduces FP16 underflow.
- C) Clipping after the step is too late to affect the update.

## ai-fundamentals-L4-02-mixed-precision-q09

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q09
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: fill-blank
difficulty: 3
tags: [autocast, bfloat16]
source: https://docs.pytorch.org/docs/2.14/amp.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so this prints `torch.bfloat16`.

### Code

```python
import torch
with torch.autocast(device_type="cpu", dtype=torch.____):
    y = torch.randn(4, 4) @ torch.randn(4, 4)
print(y.dtype)
```

### Answer

`bfloat16`

### Why

Inside `autocast`, eligible ops such as matmul run in the lower-precision
dtype named by `dtype`, while the inputs stay FP32. Outside the context,
ops run in their inputs' dtype again.

## ai-fundamentals-L4-02-mixed-precision-q10

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q10
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: what-breaks
difficulty: 4
tags: [grad-scaler, dynamic-loss-scaling]
source: https://docs.pytorch.org/docs/2.14/notes/amp_examples.html
last-verified: 2026-09-26
status: verified
```

### Stem

What is actually happening in those first steps?

### Scenario

An FP16 run uses `GradScaler` with default settings (`init_scale=65536`,
`backoff_factor=0.5`). In the first few iterations the weights do not
change at all, and the logged scale keeps halving. A teammate files a
bug.

### Options

- A) The scaler finds inf or NaN gradients, skips `optimizer.step()`, and
  halves the scale until the gradients fit; this is expected
- B) The optimizer is broken, because a correct AMP setup must update the
  weights on every single iteration from the very first one
- C) The model has diverged permanently, and the run must be restarted in
  FP32 because the halving scale can never recover afterwards
- D) The learning rate is being halved by the scaler, which slows early
  training until the warmup schedule reaches its full value

### Answer

A

### Why

The AMP notes: `scaler.step()` unscales the gradients and "if these
gradients do not contain infs or NaNs, optimizer.step() is then called,
otherwise, optimizer.step() is skipped". Then `update()` multiplies the
scale by `backoff_factor`. A high initial scale probes for the largest
safe value.

### Why not

- B) Skipped steps on overflow are designed behavior.
- C) The scale grows again after `growth_interval` clean steps.
- D) The scaler changes the loss scale, not the learning rate.

## ai-fundamentals-L4-02-mixed-precision-q11

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q11
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: mcq
difficulty: 4
tags: [bfloat16, float16, precision-range-tradeoff]
source: https://docs.pytorch.org/docs/2.14/type_info.html
last-verified: 2026-09-26
status: verified
```

### Stem

`torch.finfo` gives `eps` of 0.00098 for float16 and 0.0078 for bfloat16.
What trade-off does that reveal?

### Options

- A) bfloat16 is more precise and has a wider range than float16, so it
  is strictly better for every workload
- B) The two formats are equally precise; `eps` differs only because
  bfloat16 stores its sign bit separately
- C) float16 is less precise than bfloat16 but has a wider range, which
  is why it needs no loss scaling in practice
- D) bfloat16 buys FP32's range with fewer mantissa bits, so each value
  is about 8× coarser than in float16

### Answer

D

### Why

`eps` is the gap between 1.0 and the next value: 2⁻¹⁰ for float16 (10
mantissa bits) and 2⁻⁷ for bfloat16 (7 bits). Same 16 bits, split
differently: float16 favors precision, bfloat16 favors range.

### Why not

- A) bfloat16 wins on range but loses on precision.
- B) Both formats store one sign bit; the mantissa widths differ.
- C) Reverses both claims.

## ai-fundamentals-L4-02-mixed-precision-q12

```yaml
id: ai-fundamentals-L4-02-mixed-precision-q12
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-02-mixed-precision
format: order-steps
difficulty: 4
tags: [amp, grad-scaler, training-loop]
source: https://docs.pytorch.org/docs/2.14/notes/amp_examples.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order one FP16 AMP training step that also clips gradients.

### Steps

- A) `scaler.update()`
- B) `scaler.scale(loss).backward()`
- C) Forward pass and loss inside `torch.autocast(...)`
- D) `torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm)`
- E) `scaler.step(opt)`
- F) `scaler.unscale_(opt)`

### Answer

C, B, F, D, E, A

### Why

The AMP examples run the forward pass under autocast, backpropagate the
scaled loss, unscale before clipping, then step (skipped if gradients
contain infs) and finally update the scale for the next iteration.
