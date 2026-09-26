---
lesson: ai-fundamentals-L2-02-backprop-training-loop
title: Backprop & the training loop
skill: ai-fundamentals
track: ml-foundations
level: L2
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L2-02-backprop-training-loop-q01

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q01
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: mcq
difficulty: 2
tags: [backpropagation, chain-rule]
source: https://cs231n.github.io/optimization-2/
last-verified: 2026-09-26
status: verified
```

### Stem

What does backpropagation compute?

### Options

- A) The updated weights for the next step, applied directly while the
  error signal travels from the output back to the input layer
- B) The model's predictions for the batch, computed from the output layer
  back toward the input layer to save memory
- C) A numerical estimate of each gradient, made by nudging every weight
  slightly and re-running the forward pass each time
- D) The gradient of the loss with respect to every parameter, by applying
  the chain rule backward through the computation

### Answer

D

### Why

CS231n: backpropagation computes gradients "through recursive application
of chain rule". Each operation multiplies its local gradient by the
gradient flowing in from above, so one backward pass yields every
parameter's gradient; a numerical gradient needs one extra loss evaluation
per parameter.

### Why not

- A) Backprop only computes gradients; the optimizer's `step()` applies
  the update separately.
- B) Predictions come from the forward pass, input to output.
- C) That is the numerical (finite-difference) gradient, useful for
  checking backprop but far too slow for training.

## ai-fundamentals-L2-02-backprop-training-loop-q02

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q02
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: predict-output
difficulty: 3
tags: [autograd, chain-rule, gradients]
source: https://cs231n.github.io/optimization-2/
last-verified: 2026-09-26
status: verified
```

### Stem

For `f = (x + y) * z` at `x = -2`, `y = 5`, `z = -4`, what does autograd
print?

### Code

```python
import torch
x = torch.tensor(-2.0, requires_grad=True)
y = torch.tensor(5.0, requires_grad=True)
z = torch.tensor(-4.0, requires_grad=True)
f = (x + y) * z
f.backward()
print(x.grad.item(), y.grad.item(), z.grad.item())
```

### Options

- A) `1.0 1.0 3.0`
- B) `3.0 3.0 -4.0`
- C) `-4.0 -4.0 3.0`
- D) `-12.0 -12.0 -12.0`

### Answer

C

### Why

With `q = x + y = 3`: `df/dz = q = 3`, and `df/dq = z = -4`. The add node
passes its upstream gradient unchanged to both inputs, so `x` and `y` each
get −4 (the CS231n worked example). Multiply swaps its inputs; add
distributes.

### Why not

- A) Uses only the add node's local gradient (1) and forgets to multiply
  by the upstream gradient −4.
- B) Swaps the multiply gate's roles: `x` and `y` get `z`, and `z` gets
  `x + y`, not the reverse.
- D) Reports the value of `f` as if it were every gradient.

## ai-fundamentals-L2-02-backprop-training-loop-q03

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q03
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: predict-output
difficulty: 3
tags: [gradient-accumulation, autograd]
source: https://docs.pytorch.org/docs/2.14/generated/torch.Tensor.backward.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`backward()` runs twice on `loss = 3 * w`. What does this print?

### Code

```python
import torch
w = torch.tensor(2.0, requires_grad=True)
for _ in range(2):
    loss = w * 3
    loss.backward()
print(w.grad)
```

### Options

- A) `tensor(3.)`
- B) `tensor(6.)`
- C) `tensor(9.)`
- D) `None`

### Answer

B

### Why

`backward()` "accumulates gradients in the leaves": each call adds
`d(3w)/dw = 3` into `w.grad`, giving 6. That is why training loops zero
gradients every iteration; the accumulation is also what makes
gradient-accumulation over several micro-batches possible.

### Why not

- A) Assumes each `backward()` overwrites `.grad`.
- C) Multiplies the gradients instead of summing them.
- D) `.grad` is `None` only before the first backward pass.

## ai-fundamentals-L2-02-backprop-training-loop-q04

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q04
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: debug-snippet
difficulty: 2
tags: [zero-grad, training-loop]
source: https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html
last-verified: 2026-09-26
status: verified
```

### Stem

Minimizing `(w - 1)**2` from `w = 0`, this loop prints gradients `-2.0`,
`-3.6`, `-4.48` and overshoots to `w = 1.008` in three steps. What is the
bug?

### Code

```python
import torch
w = torch.tensor([0.0], requires_grad=True)
opt = torch.optim.SGD([w], lr=0.1)
for step in range(3):
    loss = ((w - 1.0) ** 2).sum()
    loss.backward()
    opt.step()
    print(step, round(w.item(), 4), round(w.grad.item(), 4))
```

### Options

- A) `opt.zero_grad()` is never called, so each step's gradient is added
  to all the previous ones and the steps keep growing
- B) The learning rate 0.1 is too large for this loss, so the updates grow
  on their own and overshoot the minimum at `w = 1`
- C) `loss.backward()` must come after `opt.step()`, so the optimizer is
  applying the gradient from the previous iteration
- D) The `.sum()` turns the loss into a scalar that no longer carries a
  gradient, so SGD falls back to reusing stale values

### Answer

A

### Why

The PyTorch tutorial: "Gradients by default add up; to prevent
double-counting, we explicitly zero them at each iteration." With
`opt.zero_grad()` at the top of the loop the same run prints the true
gradients `-2.0`, `-1.6`, `-1.28` and approaches 1 smoothly.

### Why not

- B) With zeroed gradients the same learning rate converges smoothly;
  the growth comes from accumulation.
- C) `backward()` must run *before* `step()`; that order is already
  correct here.
- D) `backward()` needs a scalar; `.sum()` is what makes it work.

## ai-fundamentals-L2-02-backprop-training-loop-q05

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q05
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: order-steps
difficulty: 2
tags: [training-loop, optimizer]
source: https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html
last-verified: 2026-09-26
status: verified
```

### Stem

Put one training iteration in order (gradients were already zeroed at the
end of the previous iteration).

### Steps

- A) `loss.backward()` — compute gradients of the loss
- B) `pred = model(xb)` — forward pass on the batch
- C) `optimizer.step()` — update the parameters
- D) `xb, yb = next(batches)` — take the next mini-batch
- E) `loss = loss_fn(pred, yb)` — score predictions against targets

### Answer

D, B, E, A, C

### Why

Each step needs the previous one's output: a batch to run forward,
predictions to score, a loss to differentiate, gradients to apply. The
PyTorch tutorial lists the optimization part as zero the gradients, call
`loss.backward()`, then `optimizer.step()`.

## ai-fundamentals-L2-02-backprop-training-loop-q06

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q06
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: fill-blank
difficulty: 2
tags: [autograd, backward]
source: https://docs.pytorch.org/docs/2.14/generated/torch.Tensor.backward.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `w.grad` holds `d(loss)/dw`.

### Code

```python
import torch
w = torch.tensor(2.0, requires_grad=True)
loss = (w - 5.0) ** 2
loss.____()
print(w.grad)
```

### Answer

`backward`

### Why

`backward()` walks the recorded graph from the scalar loss to every leaf
with `requires_grad=True`, filling `.grad`. Here `2(w − 5) = -6`, so it
prints `tensor(-6.)`.

## ai-fundamentals-L2-02-backprop-training-loop-q07

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q07
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: what-breaks
difficulty: 3
tags: [autograd-graph, memory, loss-logging]
source: https://docs.pytorch.org/docs/2.14/notes/faq.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR adds a running loss total for logging. GPU memory now climbs every
iteration until the job fails. Why?

### Scenario

```python
total_loss = 0
for xb, yb in loader:
    optimizer.zero_grad()
    loss = loss_fn(model(xb), yb)
    loss.backward()
    optimizer.step()
    total_loss += loss
```

### Options

- A) `optimizer.step()` keeps a copy of every past loss value so it can
  compute momentum, and those copies pile up
- B) `loader` caches every batch in GPU memory after it is used, so memory
  grows by one batch every iteration
- C) `loss.backward()` should be called on `total_loss` instead, since
  calling it per batch allocates a new graph that is never freed
- D) `loss` is a tensor with autograd history, so adding it to
  `total_loss` keeps every iteration's graph alive

### Answer

D

### Why

The PyTorch FAQ: "total_loss is accumulating history across your training
loop", because computations on tensors that require grad "keep history".
`total_loss` becomes a growing graph referencing every batch's
activations. Fix: `total_loss += loss.item()` (or `float(loss)`).

### Why not

- A) Optimizers keep per-parameter state such as momentum buffers, not a
  history of losses.
- B) A DataLoader yields batches; it does not keep them.
- C) Backpropagating through the sum would still hold every graph, the
  same leak made deliberate.

## ai-fundamentals-L2-02-backprop-training-loop-q08

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q08
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: mcq
difficulty: 3
tags: [eval-mode, no-grad]
source: https://docs.pytorch.org/docs/2.14/notes/autograd.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A reviewer says "`model.eval()` already turns off gradients, so the
`torch.no_grad()` in our validation loop is redundant." What is correct?

### Options

- A) The reviewer is right: `eval()` sets `requires_grad=False` on every
  parameter, so autograd has nothing to record
- B) `eval()` only switches layers such as Dropout and BatchNorm to
  inference behavior; `no_grad()` is what stops graph recording
- C) Both calls are redundant during validation, because autograd records
  nothing unless `loss.backward()` is going to run
- D) `no_grad()` is the one that changes Dropout and BatchNorm, while
  `eval()` only reduces the memory used by activations

### Answer

B

### Why

PyTorch's autograd notes: "Evaluation mode is not a mechanism to locally
disable gradient computation." `eval()` changes module behavior (Dropout
becomes identity, BatchNorm uses running stats); `no_grad()` stops
recording the graph, saving memory and time. Validation normally wants
both.

### Why not

- A) `eval()` does not touch `requires_grad`.
- C) Autograd records operations eagerly as they run; it cannot know
  whether `backward()` will be called later.
- D) Swaps the two roles.

## ai-fundamentals-L2-02-backprop-training-loop-q09

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q09
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: predict-output
difficulty: 2
tags: [no-grad, requires-grad]
source: https://docs.pytorch.org/docs/2.14/generated/torch.no_grad.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this print?

### Code

```python
import torch
w = torch.ones(2, requires_grad=True)
with torch.no_grad():
    y = w * 2
print(y.requires_grad)
```

### Answer

`False`

### Why

Inside `torch.no_grad()`, "the result of every computation will have
`requires_grad=False`, even when the inputs have `requires_grad=True`". No
graph is recorded, which is what inference wants: less memory, no
accidental backward.

## ai-fundamentals-L2-02-backprop-training-loop-q10

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q10
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: predict-output
difficulty: 2
tags: [chain-rule, upstream-gradient]
source: https://cs231n.github.io/optimization-2/
last-verified: 2026-09-26
status: verified
```

### Stem

Two chained multiplications. What gradient reaches `x`?

### Code

```python
import torch
x = torch.tensor(1.5, requires_grad=True)
y = 3 * x          # local gradient dy/dx = 3
z = 2 * y          # upstream gradient dz/dy = 2
z.backward()
print(x.grad)
```

### Options

- A) `tensor(6.)`
- B) `tensor(5.)`
- C) `tensor(2.)`
- D) `tensor(3.)`

### Answer

A

### Why

Chain rule: `dz/dx = dz/dy · dy/dx = 2 · 3 = 6`. Each node multiplies its
local gradient by the gradient arriving from above; stacking many layers
multiplies many such factors, which is how gradients vanish or explode.

### Why not

- B) Adds the local gradients; the chain rule multiplies them.
- C) Uses only the upstream gradient and drops the local one.
- D) Uses only the local gradient and drops the upstream one.

## ai-fundamentals-L2-02-backprop-training-loop-q11

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q11
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: debug-snippet
difficulty: 3
tags: [detach, autograd-graph]
source: https://docs.pytorch.org/docs/2.14/generated/torch.Tensor.detach.html
last-verified: 2026-09-26
status: verified
```

### Stem

This raises `RuntimeError: element 0 of tensors does not require grad and
does not have a grad_fn`. What is the cause?

### Code

```python
import torch
w = torch.tensor(2.0, requires_grad=True)
pred = (w * 3).detach()
loss = (pred - 1.0) ** 2
loss.backward()
```

### Options

- A) `w` must be created with `dtype=torch.float64`, because float32
  tensors cannot record gradients for squared terms
- B) `backward()` needs a `gradient=` argument here, because the loss is
  a 0-dimensional tensor rather than a vector
- C) `detach()` cut `pred` out of the graph, so `loss` has no path back to
  `w` and nothing requires a gradient
- D) Squaring with `** 2` is not differentiable in autograd; the code has
  to use `torch.pow` to keep the graph intact

### Answer

C

### Why

`detach()` returns a tensor "detached from the current graph" that "will
never require gradient", so the loss built from it has no `grad_fn` and no
leaf requiring gradients.
Detaching (or `.item()`, `.numpy()`) inside the loss path silently stops
learning; here PyTorch makes it loud.

### Why not

- A) float32 is the default training dtype and fully supports autograd.
- B) The `gradient=` argument is needed for *non-scalar* outputs; a scalar
  loss needs none.
- D) `**` is differentiable; `pow` is the same operation.

## ai-fundamentals-L2-02-backprop-training-loop-q12

```yaml
id: ai-fundamentals-L2-02-backprop-training-loop-q12
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-02-backprop-training-loop
format: predict-output
difficulty: 2
tags: [epoch, batch-size, dataloader]
source: https://docs.pytorch.org/docs/2.14/data.html
last-verified: 2026-09-26
status: verified
```

### Stem

How many optimizer steps make up one epoch over 10,050 examples with batch
size 100?

### Code

```python
import torch
from torch.utils.data import DataLoader, TensorDataset
ds = TensorDataset(torch.zeros(10050, 3))
print(len(DataLoader(ds, batch_size=100)))
```

### Options

- A) `100`
- B) `101`
- C) `10050`
- D) `1`

### Answer

B

### Why

An epoch is one pass over the dataset; with `drop_last=False` (the
default), "the last batch will be smaller", so 100 full batches plus one of
50 give 101 batches, one optimizer step each.

### Why not

- A) Assumes the 50 leftover examples are dropped; that needs
  `drop_last=True`.
- C) Counts examples, as if every example were its own step.
- D) Treats an epoch as one full-dataset update (batch gradient descent).
