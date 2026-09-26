---
lesson: ai-fundamentals-L2-03-overfitting-regularization
title: Overfitting & regularization
skill: ai-fundamentals
track: ml-foundations
level: L2
status: verified
version-pin: "PyTorch 2.14.0 (CPU), NumPy 2.5.3"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L2-03-overfitting-regularization-q01

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q01
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: mcq
difficulty: 2
tags: [overfitting, learning-curves]
source: https://cs231n.github.io/neural-networks-3/
last-verified: 2026-09-26
status: verified
```

### Stem

Which pair of learning curves is the signature of overfitting?

### Options

- A) Training loss keeps falling while validation loss bottoms out and then
  starts rising
- B) Training and validation loss both stay flat and high from the very
  first epoch onward
- C) Training and validation loss fall together and end close to each
  other at a low value
- D) Training loss jumps up and down wildly while validation loss drifts
  down very slowly

### Answer

A

### Why

Overfitting means fitting training-set specifics that do not generalize:
the training metric keeps improving while held-out performance worsens.
CS231n reads a large train/validation gap as overfitting (add
regularization or data) and no gap as too little capacity.

### Why not

- B) Flat and high on both is underfitting or a broken pipeline.
- C) A small gap at a low loss is the healthy case.
- D) Jumpy training loss points to a learning rate or batch-size problem,
  not overfitting.

## ai-fundamentals-L2-03-overfitting-regularization-q02

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q02
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: what-breaks
difficulty: 2
tags: [overfitting, capacity, training-length]
source: https://cs231n.github.io/neural-networks-3/
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate plans to "fix" the validation score by training ten times
longer. What happens to validation accuracy?

### Scenario

A large network trained on 2,000 labeled images reaches 100% training
accuracy and 71% validation accuracy. Validation accuracy peaked at 74% a
few epochs ago and has been sliding since.

### Options

- A) It climbs back toward 100%, because once the model has fully learned
  the training set it starts to generalize from it
- B) It holds at about 71%, because a model that has reached 100% training
  accuracy has stopped changing its weights
- C) It keeps sliding, because further training fits the training set's
  noise and widens the train/validation gap
- D) It jumps to the 74% peak and stays there, because the optimizer
  returns to the best weights it has already visited

### Answer

C

### Why

With 100% training accuracy and a falling validation curve, the model is
memorizing. More epochs keep lowering training loss on the same examples,
so the gap grows. CS231n's remedy for a large gap is more regularization
or more data, not more training.

### Why not

- A) Generalization does not follow from memorization; it is what
  memorization trades away.
- B) 100% accuracy is not zero loss; cross-entropy keeps pushing the
  weights toward more confident fits.
- D) Returning to the best weights is early stopping, which you must
  implement by saving checkpoints; the optimizer does not do it.

## ai-fundamentals-L2-03-overfitting-regularization-q03

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q03
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: predict-output
difficulty: 3
tags: [dropout, inverted-dropout]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Dropout.html
last-verified: 2026-09-26
status: verified
```

### Stem

A freshly created `nn.Dropout(p=0.5)` is in training mode. What does this
print?

### Code

```python
import torch, torch.nn as nn
torch.manual_seed(0)
d = nn.Dropout(p=0.5)
print(d(torch.ones(8)))
```

### Options

- A) `tensor([1., 1., 1., 1., 1., 1., 1., 1.])`
- B) `tensor([0., 0., 2., 0., 0., 0., 2., 2.])`
- C) `tensor([0., 0., 1., 0., 0., 0., 1., 1.])`
- D) `tensor([0.5000, 0.5000, 0.5000, 0.5000, 0.5000, 0.5000, 0.5000, 0.5000])`

### Answer

B

### Why

In training mode Dropout zeroes each element with probability `p` and
scales survivors by `1/(1-p)` = 2 (PyTorch docs). This "inverted dropout"
keeps each unit's expected value unchanged, so evaluation needs no
rescaling at all.

### Why not

- A) That is evaluation mode; new modules start in training mode.
- C) Zeroes without rescaling, so the expected output would halve between
  training and evaluation.
- D) Scales every element by `1 - p` without dropping any, the old
  test-time "mean network" rule applied in the wrong mode.

## ai-fundamentals-L2-03-overfitting-regularization-q04

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q04
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: predict-output
difficulty: 2
tags: [dropout, eval-mode]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Dropout.html
last-verified: 2026-09-26
status: verified
```

### Stem

The same Dropout module after `eval()`. What does this print?

### Code

```python
import torch, torch.nn as nn
d = nn.Dropout(p=0.5)
d.eval()
print(d(torch.ones(4)))
```

### Options

- A) `tensor([0.5000, 0.5000, 0.5000, 0.5000])`
- B) `tensor([2., 2., 2., 2.])`
- C) `tensor([0., 2., 2., 0.])`
- D) `tensor([1., 1., 1., 1.])`

### Answer

D

### Why

"During evaluation the module simply computes an identity function." Since
training already scaled kept units by `1/(1-p)`, evaluation passes inputs
through untouched and deterministically.

### Why not

- A) Multiplying by `1 - p` at test time is the original (non-inverted)
  scheme; PyTorch rescales during training instead.
- B) The `1/(1-p)` scale belongs to training mode only.
- C) A random mask is training-mode behavior; `eval()` turns it off.

## ai-fundamentals-L2-03-overfitting-regularization-q05

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q05
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: debug-snippet
difficulty: 3
tags: [eval-mode, dropout, validation]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Dropout.html
last-verified: 2026-09-26
status: verified
```

### Stem

Validation scores change every time the same checkpoint is evaluated. The
same input run twice prints `-0.1410094052553177 0.007068529725074768`.
What is the fix?

### Code

```python
import torch, torch.nn as nn
torch.manual_seed(0)
model = nn.Sequential(nn.Linear(4, 8), nn.Dropout(0.5), nn.Linear(8, 1))
x = torch.ones(1, 4)
with torch.no_grad():
    print(model(x).item(), model(x).item())
```

### Options

- A) Call `model.eval()` before validating, so Dropout stops sampling a new
  random mask on every forward pass
- B) Remove `torch.no_grad()`, because without gradient tracking PyTorch
  cannot reuse the same dropout mask across calls
- C) Set `torch.manual_seed(0)` before each forward pass, so both calls
  draw the same dropout mask and agree exactly
- D) Lower the dropout rate to 0.1, so the random variation between calls
  becomes too small to show up in the scores

### Answer

A

### Why

Modules are in training mode until `eval()` is called, so Dropout keeps
masking randomly during validation. After `model.eval()` the same run
prints `0.16491129994392395` twice: deterministic, full-network outputs.
`no_grad()` saves memory but does not change module behavior.

### Why not

- B) Gradient tracking has nothing to do with the mask; `no_grad()` stays.
- C) Reseeding makes the noise repeatable, but the scores are still from a
  randomly thinned network, not the real model.
- D) Smaller noise is still noise, and it changes the trained model's
  regularization.

## ai-fundamentals-L2-03-overfitting-regularization-q06

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q06
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: fill-blank
difficulty: 2
tags: [weight-decay, adamw, optimizer]
source: https://docs.pytorch.org/docs/2.14/generated/torch.optim.AdamW.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to set a decoupled weight-decay coefficient of 0.05.

### Code

```python
import torch, torch.nn as nn
model = nn.Linear(4, 1)
opt = torch.optim.AdamW(model.parameters(), lr=1e-3, ____=0.05)
print(opt.defaults["weight_decay"])
```

### Answer

`weight_decay`

### Why

AdamW's `weight_decay` (default `1e-2`) shrinks each parameter directly,
`θ ← θ − γλθ`, separately from the gradient step. The run prints `0.05`.

## ai-fundamentals-L2-03-overfitting-regularization-q07

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q07
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: mcq
difficulty: 2
tags: [early-stopping, validation, checkpoints]
source: https://www.deeplearningbook.org/contents/regularization.html
last-verified: 2026-09-26
status: verified
```

### Stem

How does early stopping act as regularization?

### Options

- A) It stops training at a fixed epoch count chosen in advance, before
  the model has time to see any example twice
- B) It cuts training short whenever the training loss stops falling, to
  save the compute a converged run would waste
- C) It keeps the checkpoint with the lowest validation error and stops
  once validation stops improving for a while
- D) It lowers the learning rate each time the loss plateaus, so the
  weights settle into a flatter region at the end

### Answer

C

### Why

The Deep Learning book describes early stopping as returning the
parameters from the point with the lowest validation error. It limits how
far training can fit the training set, trading a little training loss for
better held-out performance.

### Why not

- A) A fixed epoch budget ignores the validation signal, which is the
  whole mechanism.
- B) Watching *training* loss cannot detect overfitting, which appears on
  held-out data.
- D) That is a learning-rate schedule (reduce-on-plateau), not early
  stopping.

## ai-fundamentals-L2-03-overfitting-regularization-q08

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q08
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: predict-output
difficulty: 2
tags: [early-stopping, checkpoint-selection]
source: https://www.deeplearningbook.org/contents/regularization.html
last-verified: 2026-09-26
status: verified
```

### Stem

Validation loss per epoch is below. Which checkpoint does early stopping
keep?

### Code

```python
val = [0.90, 0.72, 0.65, 0.63, 0.66, 0.70, 0.75]
best = min(range(len(val)), key=val.__getitem__)
print(best, val[best])
```

### Options

- A) `6 0.75`
- B) `3 0.63`
- C) `0 0.9`
- D) `4 0.66`

### Answer

B

### Why

Early stopping keeps the parameters from the epoch with the lowest
validation loss (epoch 3, 0.63), not the last or the first rise. That is
why training loops save a checkpoint whenever validation improves.

### Why not

- A) The final epoch, after three epochs of worsening validation loss.
- C) The first epoch has the highest validation loss of the run.
- D) The epoch where overfitting became visible, one step past the best.

## ai-fundamentals-L2-03-overfitting-regularization-q09

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q09
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: mcq
difficulty: 2
tags: [l2-regularization, weight-decay]
source: https://cs231n.github.io/neural-networks-2/
last-verified: 2026-09-26
status: verified
```

### Stem

What does adding an L2 penalty on the weights to the loss push the model
toward?

### Options

- A) Exactly zero weights on most inputs, so the model keeps only a small
  subset of features and discards the rest
- B) Larger weights on the most predictive inputs, so the model commits
  harder to the features that matter most
- C) Weights that are all equal in size, so each input gets the same
  influence on the output regardless of its value
- D) Smaller weights spread across many inputs, since squared magnitude
  punishes a few large weights the most

### Answer

D

### Why

CS231n: L2 regularization penalizes the squared magnitude of weights,
which favors diffuse weight vectors over peaky ones, and in gradient
descent it appears as linear decay of every weight toward zero (weight
decay). Smaller, spread-out weights make the function smoother.

### Why not

- A) Driving weights to exactly zero (sparsity) is characteristic of an
  L1 penalty.
- B) The penalty grows with weight size; it discourages large weights.
- C) L2 shrinks weights proportionally; it does not equalize them.

## ai-fundamentals-L2-03-overfitting-regularization-q10

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q10
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: mcq
difficulty: 3
tags: [adamw, weight-decay, l2-regularization]
source: https://arxiv.org/abs/1711.05101
last-verified: 2026-09-26
status: verified
```

### Stem

Why does AdamW apply weight decay directly to the weights instead of
adding an L2 term to the loss, as Adam with `weight_decay` does?

### Options

- A) With adaptive methods like Adam, an L2 term in the gradient is not
  equivalent to weight decay, so AdamW decouples the two
- B) An L2 term in the loss would be counted twice by Adam's first and
  second moments, doubling the regularization strength
- C) Adam cannot differentiate the L2 term at all, so it would silently be
  ignored unless the decay is applied separately
- D) Decoupling makes weight decay act only on biases and layer norms,
  which is where overfitting in deep networks starts

### Answer

A

### Why

Loshchilov & Hutter: "L2 regularization and weight decay are not
identical"; they coincide for SGD (up to rescaling by the learning rate)
but not for adaptive methods, where Adam's per-parameter scaling distorts
the L2 gradient. AdamW applies the decay as a separate step,
`θ ← θ − γλθ`.

### Why not

- B) The problem is the adaptive rescaling, not double counting.
- C) The L2 gradient `λθ` is trivial to compute; Adam does apply it, just
  with the wrong effective strength.
- D) Weight decay applies to whatever parameters it is given; practice
  often *excludes* biases and norms.

## ai-fundamentals-L2-03-overfitting-regularization-q11

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q11
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: predict-output
difficulty: 3
tags: [weight-decay, sgd]
source: https://docs.pytorch.org/docs/2.14/generated/torch.optim.SGD.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The loss gradient is exactly zero, but the optimizer has weight decay. What
does one step print?

### Code

```python
import torch
w = torch.nn.Parameter(torch.tensor([1.0]))
opt = torch.optim.SGD([w], lr=0.5, weight_decay=0.1)
loss = (w * 0).sum()      # loss gradient is zero
loss.backward()
opt.step()
print(w.data)
```

### Options

- A) `tensor([1.])`
- B) `tensor([0.9000])`
- C) `tensor([0.9500])`
- D) `tensor([0.5000])`

### Answer

C

### Why

PyTorch's SGD adds `λθ` to the gradient: `g = 0 + 0.1 × 1.0 = 0.1`, then
`θ = 1.0 − 0.5 × 0.1 = 0.95`. Weight decay shrinks weights even when the
data gradient is zero, which is exactly its regularizing pull toward
zero.

### Why not

- A) Assumes no data gradient means no update; weight decay acts anyway.
- B) Subtracts the decay coefficient without scaling by the learning rate.
- D) Subtracts the learning rate itself, as if the gradient were 1.

## ai-fundamentals-L2-03-overfitting-regularization-q12

```yaml
id: ai-fundamentals-L2-03-overfitting-regularization-q12
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-03-overfitting-regularization
format: debug-snippet
difficulty: 3
tags: [data-leakage, preprocessing, validation]
source: https://cs231n.github.io/neural-networks-2/
last-verified: 2026-09-26
status: verified
```

### Stem

A reviewer blocks this preprocessing, saying the validation score is now
optimistic. What is the leak?

### Code

```python
import numpy as np
rng = np.random.default_rng(0)
X = rng.normal(size=(1000, 5))
X = (X - X.mean(axis=0)) / X.std(axis=0)   # standardize features
X_train, X_val = X[:800], X[800:]
```

### Options

- A) Standardizing makes every feature mean 0 and variance 1, which erases
  the scale information the model needs
- B) The mean and std are computed over all rows, so validation statistics
  leak into the training inputs
- C) `axis=0` standardizes each example across its features instead of
  each feature across the examples
- D) The split must be random rather than the first 800 rows, otherwise
  the validation set is never standardized

### Answer

B

### Why

CS231n: "any preprocessing statistics (e.g. the data mean) must only be
computed on the training data, and then applied to the validation / test
data." Fit the scaler on `X_train`, then transform both splits with those
training statistics.

### Why not

- A) Standardizing features is standard practice; linear layers can learn
  any scale back.
- C) `axis=0` reduces over rows, which is per-feature statistics, as
  intended.
- D) Random splitting is good hygiene, but this code standardizes every
  row either way; the leak is where the statistics come from.
