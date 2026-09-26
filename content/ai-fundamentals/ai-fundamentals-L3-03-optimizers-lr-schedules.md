---
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
title: "Optimizers & learning-rate schedules"
skill: ai-fundamentals
track: ml-foundations
level: L3
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L3-03-optimizers-lr-schedules-q01

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q01
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: mcq
difficulty: 3
tags: [adam, moments]
source: https://arxiv.org/abs/1412.6980
last-verified: 2026-09-26
status: verified
```

### Stem

What two running statistics does Adam keep per parameter, and how does it
use them?

### Options

- A) The largest and smallest gradient seen so far; the step is scaled
  to fit inside that observed range
- B) The previous parameter value and the previous loss; the step grows
  whenever the loss went down last time
- C) A count of updates and the total loss; the step shrinks as one over
  the number of updates made so far in
  training
- D) Averages of the gradient and the squared gradient; the step is the
  first divided by the square root of the second

### Answer

D

### Why

Kingma & Ba keep exponential moving averages that estimate "the 1st
moment (the mean) and the 2nd raw moment (the uncentered variance) of the
gradient". The update `m̂ / (√v̂ + ε)` gives each parameter its own
effective step size.

### Why not

- A) Min/max tracking is not part of Adam; it averages.
- B) Loss-driven step control describes line search or heuristics, not
  Adam.
- C) A 1/t decay is a schedule; Adam's per-parameter scaling comes from
  gradient statistics.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q02

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q02
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: predict-output
difficulty: 4
tags: [adam, gradient-scale, first-step]
source: https://arxiv.org/abs/1412.6980
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

One Adam step with `lr = 0.1`, once with a huge gradient and once with a
tiny one. What prints?

### Code

```python
import torch
for g in [1000.0, 0.001]:
    p = torch.nn.Parameter(torch.tensor([1.0]))
    opt = torch.optim.Adam([p], lr=0.1)
    p.grad = torch.tensor([g])
    opt.step()
    print(g, round(p.item(), 4))
```

### Options

- A) `1000.0 0.9` / `0.001 0.9`
- B) `1000.0 -99.0` / `0.001 0.9999`
- C) `1000.0 0.9` / `0.001 0.9999`
- D) `1000.0 -99.0` / `0.001 0.9`

### Answer

A

### Why

On the first step the bias-corrected moments are `g` and `g²`, so the
update is `lr · g/|g|`: exactly `lr` in size. Adam's "magnitudes of
parameter updates are invariant to rescaling of the gradient", unlike
SGD, where the step is `lr · g`.

### Why not

- B) Plain SGD's result (`1 − 0.1·g`).
- C) Treats only the large gradient as normalized.
- D) Treats only the small gradient as normalized.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q03

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q03
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: mcq
difficulty: 4
tags: [adam, bias-correction]
source: https://arxiv.org/abs/1412.6980
last-verified: 2026-09-26
status: verified
```

### Stem

Why does Adam apply bias correction to its moment estimates?

### Options

- A) To remove the bias that weight decay adds to the gradient, so the
  moments reflect only the loss gradient itself
- B) To keep the gradient estimate unbiased when minibatches are sampled
  with replacement from the training data
- C) The averages start at zero, so early estimates are pulled toward
  zero; dividing by `1 − βᵗ` undoes that pull
- D) To correct the rounding error that accumulates in the averages when
  they are stored in half-precision numbers

### Answer

C

### Why

The paper: the moving averages "are initialized as (vectors of) 0's,
leading to moment estimates that are biased towards zero, especially
during the initial timesteps". With β₂ = 0.999, the raw `v` after one step
is only 0.001·g²; dividing by `1 − β₂ᵗ` restores its scale.

### Why not

- A) Weight decay handling is AdamW's topic, not bias correction.
- B) Minibatch sampling bias is unrelated to the zero initialization.
- D) Bias correction is exact algebra, not a precision fix.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q04

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q04
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: predict-output
difficulty: 4
tags: [adamw, weight-decay, l2-regularization]
source: https://arxiv.org/abs/1711.05101
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The loss gradient is zero; only weight decay acts. What does each
optimizer leave the weight at after one step?

### Code

```python
import torch
for cls in [torch.optim.Adam, torch.optim.AdamW]:
    p = torch.nn.Parameter(torch.tensor([1.0]))
    opt = cls([p], lr=0.1, weight_decay=0.1)
    p.grad = torch.tensor([0.0])       # loss gradient is zero this step
    opt.step()
    print(cls.__name__, round(p.item(), 4))
```

### Options

- A) `Adam 0.99` / `AdamW 0.99`
- B) `Adam 0.9` / `AdamW 0.99`
- C) `Adam 0.99` / `AdamW 0.9`
- D) `Adam 1.0` / `AdamW 0.99`

### Answer

B

### Why

`Adam(weight_decay=…)` adds `wd·p` to the gradient (L2), and Adam then
normalizes it, so the tiny 0.1 gradient becomes a full `lr`-sized step.
AdamW decays the weight directly, `p ← p·(1 − lr·wd)`. Loshchilov & Hutter:
the two are equivalent for SGD, "but ... this is not the case for adaptive
gradient algorithms, such as Adam".

### Why not

- A) Assumes both implement decoupled decay.
- C) Swaps the two behaviors.
- D) Assumes Adam ignores `weight_decay` when the gradient is zero; it
  still adds `wd·p`.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q05

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q05
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: mcq
difficulty: 3
tags: [adamw, weight-decay]
source: https://arxiv.org/abs/1711.05101
last-verified: 2026-09-26
status: verified
```

### Stem

A PR switches a model from `Adam(weight_decay=0.1)` to
`AdamW(weight_decay=0.1)`. What does the reviewer say changed?

### Options

- A) Decay is now applied to the weights directly, outside the adaptive
  scaling, so all weights shrink by the same fraction
- B) Nothing changed in behavior; AdamW is only a renamed alias of Adam
  that PyTorch keeps for compatibility with older code
- C) Decay now applies only to bias terms and norm weights, while the
  large weight matrices are left with no decay at all
- D) The learning rate is now multiplied by the decay factor at each step,
  so AdamW also acts as a built-in schedule

### Answer

A

### Why

AdamW "decouples" weight decay from the gradient-based update: the
weights shrink by `lr·wd` of their value each step, independent of
Adam's per-parameter scaling. With `Adam`, decay enters the gradient and
gets rescaled, so weights with large gradient history are barely
regularized.

### Why not

- B) The two differ in behavior, as the paper and the PyTorch docs show.
- C) Which parameters get decay is a param-group choice, not what AdamW
  changes.
- D) The learning rate is untouched; the weights are decayed.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q06

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q06
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: predict-output
difficulty: 3
tags: [cosine-schedule, lr-scheduler]
source: https://docs.pytorch.org/docs/2.14/generated/torch.optim.lr_scheduler.CosineAnnealingLR.html
last-verified: 2026-09-26
status: verified
```

### Stem

Cosine annealing from 1.0 over `T_max = 4` steps. What learning rates are
used?

### Code

```python
import torch
p = torch.nn.Parameter(torch.zeros(1))
opt = torch.optim.SGD([p], lr=1.0)
sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=4)
lrs = []
for _ in range(5):
    lrs.append(round(opt.param_groups[0]["lr"], 4))
    opt.step(); sched.step()
print(lrs)
```

### Options

- A) `[1.0, 0.75, 0.5, 0.25, 0.0]`
- B) `[1.0, 0.5, 0.25, 0.125, 0.0625]`
- C) `[0.0, 0.1464, 0.5, 0.8536, 1.0]`
- D) `[1.0, 0.8536, 0.5, 0.1464, 0.0]`

### Answer

D

### Why

The schedule is `η_min + ½(η_max − η_min)(1 + cos(π·t/T_max))`
(Loshchilov & Hutter, SGDR). It falls slowly at first, fastest in the
middle, then slowly again near zero, which spends more steps at high and
low rates than a straight line does.

### Why not

- A) A linear decay.
- B) Exponential halving (`ExponentialLR` with gamma 0.5).
- C) The same curve run backwards, a warmup shape.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q07

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q07
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: fill-blank
difficulty: 2
tags: [adamw, pytorch-api]
source: https://docs.pytorch.org/docs/2.14/generated/torch.optim.AdamW.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank with the PyTorch optimizer class that implements Adam with
decoupled weight decay.

### Code

```python
import torch
model = torch.nn.Linear(16, 4)
opt = torch.optim.____(model.parameters(), lr=3e-4, weight_decay=0.1)
print(type(opt).__name__)
```

### Answer

`AdamW`

### Why

`torch.optim.AdamW` applies decay as `θ ← θ − γλθ` before the Adam update,
separate from the gradient moments. `torch.optim.Adam` with the same
argument adds `λθ` to the gradient instead, which Adam then rescales.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q08

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q08
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: debug-snippet
difficulty: 3
tags: [zero-grad, gradient-accumulation, training-loop]
source: https://docs.pytorch.org/docs/2.14/generated/torch.optim.Optimizer.zero_grad.html
last-verified: 2026-09-26
status: verified
```

### Stem

At step 1 the true gradient is `0.8`, but the loop prints `4.8`. The
output is `0 4.0` / `1 4.8` / `2 1.76`. What is wrong?

### Code

```python
import torch
w = torch.nn.Parameter(torch.tensor([1.0]))
opt = torch.optim.SGD([w], lr=0.1)
for step in range(3):
    loss = (w * 2.0 - 1.0) ** 2
    loss.backward()
    print(step, round(w.grad.item(), 2))
    opt.step()
```

### Options

- A) The learning rate is too high, so each step overshoots the minimum
  and the printed gradient values swing between signs
- B) `loss.backward()` must be called after `opt.step()`, or it computes
  the gradient at the previous weights
- C) The loop never calls `opt.zero_grad()`, so `backward()` adds each new
  gradient to the one left over from before
- D) The weight is a leaf tensor, and leaf tensors keep a frozen copy of
  their first gradient for every later step

### Answer

C

### Why

`backward()` accumulates into `.grad`; it does not overwrite it. Step 1
reports 4.0 + 0.8 = 4.8. Calling `opt.zero_grad()` each iteration resets
the gradients (accumulation is only wanted on purpose, to simulate a
larger batch).

### Why not

- A) Overshoot changes the true gradient, but the printed value is a sum
  of two steps, which a learning rate cannot produce.
- B) Reversing the order would step on a stale or missing gradient.
- D) Leaf tensors accumulate, they do not freeze.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q09

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q09
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: what-breaks
difficulty: 4
tags: [cosine-schedule, scheduler-step, training-loop]
source: https://docs.pytorch.org/docs/2.14/generated/torch.optim.lr_scheduler.CosineAnnealingLR.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What learning rate does training see at steps 10, 15 and 20?

### Scenario

A config sets `CosineAnnealingLR(opt, T_max=10)` meaning 10 epochs, but
the loop calls `sched.step()` after every batch. Base learning rate is
1.0 and the run lasts 20 batches.

### Options

- A) It reaches 0 at step 10 and stays at 0, so training silently
  freezes for the remaining batches
- B) It reaches 0 at step 10, then climbs back to 0.5 at 15 and 1.0 at
  20: the cosine keeps going past `T_max`
- C) It stays at 1.0 throughout, because the scheduler ignores calls
  that happen before the first epoch has ended
- D) It halves at step 10 and again at step 20, because the scheduler
  falls back to step decay once `T_max` is passed

### Answer

B

### Why

`CosineAnnealingLR` follows the cosine formula for any step count; past
`T_max` the curve rises again (the run prints `10 0.0`, `15 0.5`,
`20 1.0`). Stepping per batch with an epoch count compresses the whole
schedule into the first few batches and then restarts the rate high.

### Why not

- A) Nothing clamps the schedule at its minimum.
- C) The scheduler has no notion of epochs; each `step()` advances it.
- D) There is no fallback to step decay.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q10

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q10
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: mcq
difficulty: 3
tags: [warmup, large-batch]
source: https://arxiv.org/abs/1706.02677
last-verified: 2026-09-26
status: verified
```

### Stem

Why do large-batch training recipes start with a learning-rate warmup?

### Options

- A) Warmup lets the data loader fill its prefetch buffers before the
  first full-speed steps begin
- B) Warmup is needed for the bias correction in Adam, which divides by
  zero if the rate starts at full size
- C) Warmup keeps dropout disabled during the first steps, which makes
  the early gradients easier to compute
- D) The network changes fastest early in training; a full-size rate
  there is unstable, so it ramps up gradually

### Answer

D

### Why

Goyal et al.: the linear scaling rule "breaks down when the network is
changing rapidly, which commonly occurs in early stages of training", and
a warmup, "less aggressive learning rates at the start of training",
fixes it. They ramp linearly to the target rate over 5 epochs.

### Why not

- A) Data loading is unrelated to the learning rate.
- B) Adam's bias correction divides by `1 − βᵗ`, which is never zero for
  `t ≥ 1`.
- C) Warmup controls the rate, not dropout.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q11

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q11
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: predict-output
difficulty: 3
tags: [warmup, linear-lr]
source: https://docs.pytorch.org/docs/2.14/generated/torch.optim.lr_scheduler.LinearLR.html
last-verified: 2026-09-26
status: verified
```

### Stem

A linear warmup from 10% of the base rate over 4 steps. What rates are
used for the first 6 steps?

### Code

```python
import torch
p = torch.nn.Parameter(torch.zeros(1))
opt = torch.optim.SGD([p], lr=1.0)
sched = torch.optim.lr_scheduler.LinearLR(opt, start_factor=0.1, total_iters=4)
lrs = []
for _ in range(6):
    lrs.append(round(opt.param_groups[0]["lr"], 3))
    opt.step(); sched.step()
print(lrs)
```

### Options

- A) `[0.1, 0.325, 0.55, 0.775, 1.0, 1.0]`
- B) `[0.1, 0.2, 0.3, 0.4, 0.5, 0.6]`
- C) `[0.1, 0.325, 0.55, 0.775, 1.0, 1.225]`
- D) `[1.0, 0.775, 0.55, 0.325, 0.1, 0.1]`

### Answer

A

### Why

`LinearLR` scales the base rate by a factor that moves linearly from
`start_factor` to `end_factor` (default 1.0) over `total_iters` steps, then
holds. Warmup is usually chained with a decay schedule (for example via
`SequentialLR`) once the ramp ends.

### Why not

- B) Adds 0.1 per step as if the ramp were a fixed increment.
- C) Assumes the ramp keeps growing after `total_iters`.
- D) Runs the ramp in reverse, a decay rather than a warmup.

## ai-fundamentals-L3-03-optimizers-lr-schedules-q12

```yaml
id: ai-fundamentals-L3-03-optimizers-lr-schedules-q12
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-03-optimizers-lr-schedules
format: order-steps
difficulty: 2
tags: [training-loop, gradient-clipping, scheduler-step]
source: https://docs.pytorch.org/docs/2.14/optim.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order one training step that uses gradient clipping and a per-step
scheduler.

### Steps

- A) `loss.backward()`
- B) `opt.zero_grad()`
- C) `sched.step()`
- D) `loss = loss_fn(model(x), y)`
- E) `opt.step()`
- F) `torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)`

### Answer

B, D, A, F, E, C

### Why

Clear stale gradients, compute the loss, backpropagate, clip the fresh
gradients, apply the update, then advance the schedule. PyTorch's optim
docs warn that since 1.1.0 `scheduler.step()` belongs after the
optimizer's update;
clipping before `backward()` would clip nothing, and after `opt.step()`
too late.
