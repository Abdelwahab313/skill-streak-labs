---
lesson: ai-fundamentals-L2-01-loss-gradient-descent
title: Loss & gradient descent
skill: ai-fundamentals
track: ml-foundations
level: L2
status: verified
version-pin: "PyTorch 2.14.0 (CPU), NumPy 2.5.3"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L2-01-loss-gradient-descent-q01

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q01
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: mcq
difficulty: 2
tags: [loss-function, training-objective]
source: https://cs231n.github.io/linear-classify/
last-verified: 2026-09-26
status: verified
```

### Stem

What role does the loss function play during training?

### Options

- A) It lists the training examples the model got wrong so they can be
  shown again more often in later epochs
- B) It condenses how wrong the current predictions are into one number,
  which the optimizer then drives down
- C) It caps how far any single weight may move in one step, so that the
  training run does not diverge
- D) It converts the model's raw output scores into probabilities before
  they are returned to the caller

### Answer

B

### Why

A loss maps predictions and targets to a scalar that is lower when the
model is better (e.g. softmax cross-entropy
`L_i = -log(e^{f_yi} / Σ_j e^{f_j})` in CS231n). Because it is a
differentiable scalar, gradient descent can compute which way to move every
weight to lower it.

### Why not

- A) Describes hard-example mining, a data-sampling strategy, not the loss.
- C) Describes gradient clipping or a trust region, not the loss.
- D) That is softmax; the loss *uses* probabilities but its job is to score
  them against targets.

## ai-fundamentals-L2-01-loss-gradient-descent-q02

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q02
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: predict-output
difficulty: 2
tags: [mse, regression-loss]
source: https://numpy.org/doc/stable/reference/generated/numpy.mean.html
last-verified: 2026-09-26
status: verified
```

### Stem

A regression model is off by 2 on one of three examples. What mean squared
error does this print?

### Code

```python
import numpy as np
y = np.array([1.0, 2.0, 3.0])
pred = np.array([1.0, 2.0, 5.0])
print(round(np.mean((pred - y) ** 2), 3))
```

### Options

- A) `0.667`
- B) `4.0`
- C) `1.333`
- D) `1.155`

### Answer

C

### Why

Errors are `[0, 0, 2]`; squared `[0, 0, 4]`; mean 4/3 = `1.333`. Squaring
makes one large miss cost far more than several small ones, which is why
MSE is sensitive to outliers.

### Why not

- A) `0.667` is the mean *absolute* error (2/3).
- B) `4.0` is the *sum* of squared errors, not the mean.
- D) `1.155` is the root mean squared error, the square root of the MSE.

## ai-fundamentals-L2-01-loss-gradient-descent-q03

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q03
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: predict-output
difficulty: 3
tags: [cross-entropy, logits]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.CrossEntropyLoss.html
last-verified: 2026-09-26
status: verified
```

### Stem

The correct class is 0 and the model's logits favor it. What does this
print?

### Code

```python
import torch, torch.nn.functional as F
logits = torch.tensor([[2.0, 0.0, 0.0]])
target = torch.tensor([0])
print(F.cross_entropy(logits, target))
```

### Options

- A) `tensor(0.2395)`
- B) `tensor(0.7870)`
- C) `tensor(2.2395)`
- D) `tensor(0.6995)`

### Answer

A

### Why

Softmax gives class 0 probability 0.7870, and cross-entropy is its negative
log: −ln(0.7870) ≈ 0.2395. A confident correct prediction gives a loss near
0; the loss grows without bound as the correct class's probability goes
to 0.

### Why not

- B) `0.7870` is the softmax probability of the correct class, not the
  loss.
- C) `2.2395` is the loss if the target were class 1, a class the model
  scores low.
- D) `0.6995` is what you get by applying softmax before `cross_entropy`,
  which expects raw logits.

## ai-fundamentals-L2-01-loss-gradient-descent-q04

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q04
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: predict-output
difficulty: 3
tags: [cross-entropy, sanity-check, initialization]
source: https://cs231n.github.io/neural-networks-3/
last-verified: 2026-09-26
status: verified
```

### Stem

A 10-class model at initialization outputs all-zero logits. What loss does
this print?

### Code

```python
import torch, torch.nn.functional as F
print(F.cross_entropy(torch.zeros(1, 10), torch.tensor([3])))
```

### Options

- A) `tensor(0.)`
- B) `tensor(0.1000)`
- C) `tensor(0.9000)`
- D) `tensor(2.3026)`

### Answer

D

### Why

Equal logits give each class probability 1/10, so the loss is
−ln(0.1) = ln(10) ≈ 2.3026. CS231n uses this as a sanity check: a fresh
10-class softmax classifier should start near 2.302; a very different
first loss points to a bug.

### Why not

- A) Assumes a model with no information has no loss; uncertainty is
  penalized.
- B) `0.1` is the probability assigned to the correct class, not its
  negative log.
- C) `0.9` is the error rate of a uniform guess, not cross-entropy.

## ai-fundamentals-L2-01-loss-gradient-descent-q05

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q05
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: fill-blank
difficulty: 2
tags: [gradient-descent, update-rule, learning-rate]
source: https://cs231n.github.io/optimization-1/
last-verified: 2026-09-26
status: verified
```

### Stem

Minimize `f(w) = (w - 1)**2` with gradient `2 * (w - 1)`. Fill the blank to
complete one gradient-descent step.

### Code

```python
w, lr = 3.0, 0.1
grad = 2 * (w - 1.0)
w = w - ____ * grad
print(w)
```

### Answer

`lr` (accepted: `0.1`)

### Why

The update is `weights += - step_size * weights_grad` (CS231n): move
against the gradient, scaled by the learning rate. Here 3.0 − 0.1 × 4.0
prints `2.6`, closer to the minimum at 1.

## ai-fundamentals-L2-01-loss-gradient-descent-q06

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q06
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: predict-output
difficulty: 2
tags: [gradient-descent, convergence]
source: https://cs231n.github.io/optimization-1/
last-verified: 2026-09-26
status: verified
```

### Stem

Three steps of gradient descent on `f(w) = (w - 1)**2`. What values are
printed (one per line)?

### Code

```python
w = 3.0
for step in range(3):
    grad = 2 * (w - 1.0)
    w = w - 0.1 * grad
    print(round(w, 3))
```

### Options

- A) `2.6` / `2.2` / `1.8`
- B) `2.6` / `2.28` / `2.024`
- C) `3.0` / `2.6` / `2.28`
- D) `3.4` / `3.88` / `4.456`

### Answer

B

### Why

The gradient shrinks as `w` nears the minimum, so each step is smaller:
`w − 1` is multiplied by 0.8 each time (2 → 1.6 → 1.28 → 1.024 above 1).
Gradient descent slows down near a minimum on its own, without any
schedule.

### Why not

- A) Assumes a constant step of 0.4; the step is proportional to the
  gradient, which shrinks.
- C) Traces the loop as if `print` ran before the update, so it shows the
  starting `3.0` and drops the third step; `w` is printed after updating.
- D) The trajectory of gradient *ascent* (`w + lr * grad`), moving away
  from the minimum.

## ai-fundamentals-L2-01-loss-gradient-descent-q07

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q07
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: what-breaks
difficulty: 3
tags: [learning-rate, divergence]
source: https://cs231n.github.io/optimization-1/
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate raises the learning rate from 0.1 to 1.1 "to train faster".
What happens?

### Scenario

Same problem, `f(w) = (w - 1)**2` starting at `w = 3.0`, now with
`w = w - 1.1 * grad`. The first four printed values of `w` are `-1.4`,
`3.88`, `-2.456`, `5.147`.

### Options

- A) It diverges: each step overshoots the minimum by more than the last,
  so `w` flips sides and grows
- B) It converges faster: the larger steps reach `w = 1` in fewer
  iterations than the 0.1 run needed
- C) It oscillates briefly around the minimum and then settles at `w = 1`
  once the steps average out
- D) It stalls at `w = 3`, because updates larger than the weight itself
  are discarded by the optimizer

### Answer

A

### Why

Each step multiplies the distance `w − 1` by `1 − 2·1.1 = −1.2`: the sign
flips and the magnitude grows 20% per step. CS231n warns that too large a
step size can overshoot and make the loss *increase*; real training shows
the same thing as a loss that explodes to `inf` or `nan`.

### Why not

- B) Faster only holds while the step stays below the stability limit;
  past it the error grows.
- C) The printed values move away from 1 on every step; nothing damps
  them.
- D) Plain gradient descent applies every update; nothing discards large
  steps unless you add clipping.

## ai-fundamentals-L2-01-loss-gradient-descent-q08

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q08
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: mcq
difficulty: 2
tags: [gradient, steepest-descent]
source: https://cs231n.github.io/optimization-1/
last-verified: 2026-09-26
status: verified
```

### Stem

Why does gradient descent step in the direction of the *negative*
gradient?

### Options

- A) The gradient points toward the global minimum, and the minus sign
  corrects for how the loss is conventionally signed
- B) The negative gradient is the direction in which the weights change
  least, which keeps each training step numerically stable
- C) The gradient points where the loss increases fastest, so its opposite
  is the direction of steepest local decrease
- D) Negating the gradient normalizes it to unit length, so every weight
  moves by the same amount on each update

### Answer

C

### Why

The gradient is the direction of steepest *ascent* of the loss at the
current point; CS231n: following the negative gradient gives the steepest
descent. It is purely local information, which is why the step must be
small enough for the slope to stay valid.

### Why not

- A) The gradient knows only the local slope, not where any minimum is.
- B) Stability comes from a small learning rate, not from the direction.
- D) Negation flips the sign; it does not change length.

## ai-fundamentals-L2-01-loss-gradient-descent-q09

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q09
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: debug-snippet
difficulty: 3
tags: [cross-entropy, softmax, logits]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.CrossEntropyLoss.html
last-verified: 2026-09-26
status: verified
```

### Stem

A PR adds this loss computation, and training plateaus early. It prints
`0.6995 0.2395`. What is the bug?

### Code

```python
import torch, torch.nn.functional as F
logits = torch.tensor([[2.0, 0.0, 0.0]])
target = torch.tensor([0])
loss = F.cross_entropy(torch.softmax(logits, dim=1), target)
print(round(loss.item(), 4), round(F.cross_entropy(logits, target).item(), 4))
```

### Options

- A) `cross_entropy` needs one-hot targets such as `[[1, 0, 0]]`, so the
  class index `0` is read as an all-zero target
- B) The softmax should run over `dim=0` (the batch), since each column of
  the logits holds one class across examples
- C) The loss must be negated before calling `backward()`, because
  cross-entropy returns a log-probability to maximize
- D) `cross_entropy` already applies log-softmax, so feeding it softmax
  outputs applies softmax twice and squashes the loss

### Answer

D

### Why

PyTorch's docs: "The input is expected to contain the unnormalized logits
for each class"; the loss formula takes `log(exp(x_y) / Σ_c exp(x_c))` of
that input itself. Softmax
outputs lie in [0, 1], so a second softmax flattens them and the loss can
never approach 0 (0.6995 here versus 0.2395 on raw logits), which weakens
the gradients.

### Why not

- A) Class-index targets are the standard form; the docs list "Class
  indices in the range [0, C)".
- B) Rows are examples and columns are classes; `dim=1` is correct.
- C) `cross_entropy` already returns a *negative* log-likelihood to
  minimize.

## ai-fundamentals-L2-01-loss-gradient-descent-q10

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q10
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: mcq
difficulty: 2
tags: [mini-batch, sgd]
source: https://cs231n.github.io/optimization-1/
last-verified: 2026-09-26
status: verified
```

### Stem

Why does training compute each update from a mini-batch (say 256 examples)
instead of the full dataset?

### Options

- A) A batch gradient is a cheap, good-enough estimate of the full
  gradient, so many more updates fit in the same compute
- B) Gradients over the full dataset always cancel out to zero, so the
  weights would never move from their starting values
- C) The full-dataset gradient points toward overfitting, while small
  batches point toward the generalizing solution
- D) Mini-batches let the model skip examples it already predicts well,
  which removes most of the data from each epoch

### Answer

A

### Why

CS231n: examples in the training data are correlated, so the gradient from
a mini-batch approximates the full-data gradient well, and computing it is
far cheaper. More, noisier updates beat few exact ones for the same
budget.

### Why not

- B) The full-data gradient is zero only at a stationary point, not in
  general.
- C) Mini-batch noise can act as a mild regularizer, but the full gradient
  is not "the overfitting direction".
- D) Standard mini-batch SGD samples all examples every epoch; skipping
  easy ones is a separate technique.

## ai-fundamentals-L2-01-loss-gradient-descent-q11

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q11
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: debug-snippet
difficulty: 2
tags: [gradient-descent, sign-error]
source: https://docs.pytorch.org/docs/2.14/generated/torch.optim.SGD.html
last-verified: 2026-09-26
status: verified
```

### Stem

A hand-written optimizer makes the loss rise every step. The run prints
`(3.4, 5.76)`, `(3.88, 8.294)`, `(4.456, 11.944)`. What is wrong?

### Code

```python
w = 3.0
for step in range(3):
    grad = 2 * (w - 1.0)
    w = w + 0.1 * grad
    print(round(w, 3), round((w - 1) ** 2, 3))
```

### Options

- A) The gradient formula is wrong: the derivative of `(w - 1)**2` is
  `(w - 1)`, so every step is twice too large
- B) The learning rate 0.1 is too large for this loss, so each step
  overshoots the minimum and lands farther away
- C) The update adds the gradient instead of subtracting it, so every step
  climbs uphill on the loss
- D) The loss needs more steps before it starts to fall; early increases
  are normal while momentum builds

### Answer

C

### Why

SGD's rule is `θ_t ← θ_{t−1} − γ g_t` (PyTorch docs). With `+` the code
does gradient *ascent*, moving `w` away from the minimum at 1 on every
step; the loss rises steadily and never oscillates, which separates this
from a learning-rate problem.

### Why not

- A) `2 * (w - 1)` is the correct derivative; halving it would still climb.
- B) Overshooting flips `w` to the other side of the minimum; here `w`
  only moves away from 1.
- D) Plain gradient descent has no momentum phase; a correct update lowers
  this convex loss from the first step.

## ai-fundamentals-L2-01-loss-gradient-descent-q12

```yaml
id: ai-fundamentals-L2-01-loss-gradient-descent-q12
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-01-loss-gradient-descent
format: mcq
difficulty: 3
tags: [surrogate-loss, accuracy, cross-entropy]
source: https://www.deeplearningbook.org/contents/optimization.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate asks why we train classifiers on cross-entropy when accuracy is
the metric we report. What is the core reason?

### Options

- A) Accuracy needs labels for every example, while cross-entropy can be
  computed from the model's outputs alone
- B) Accuracy changes in jumps, so its gradient is zero almost everywhere;
  cross-entropy is smooth and gives a useful gradient
- C) Cross-entropy is always a tighter estimate of accuracy on the test
  set, so optimizing it predicts the final score better
- D) Accuracy is too expensive to compute during training, because it
  needs a full pass over the whole dataset per step

### Answer

B

### Why

The Deep Learning book: 0-1 loss has "no useful derivatives (the
derivative is either zero or undefined everywhere)", so one optimizes a
surrogate, typically "the negative log-likelihood of the correct class".
Nudging a weight rarely flips a prediction, so accuracy gives gradient
descent nothing to follow.

### Why not

- A) Cross-entropy needs the labels too; it scores the probability of the
  correct class.
- C) Cross-entropy is a proxy, not a tighter estimate; the two can move
  differently.
- D) Batch accuracy is cheap; the obstacle is the missing gradient, not
  cost.
