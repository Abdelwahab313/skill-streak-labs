---
lesson: ai-fundamentals-L1-01-what-is-ml
title: What machine learning is
skill: ai-fundamentals
track: ml-foundations
level: L1
status: verified
version-pin: "NumPy 2.5.3 (Python 3.12.14)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L1-01-what-is-ml-q01

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q01
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: mcq
difficulty: 1
tags: [data-driven, learning, parameters]
source: https://cs231n.github.io/classification/
last-verified: 2026-09-26
status: verified
```

### Stem

A team replaces a hand-written spam filter (hundreds of `if` rules) with a
machine-learning model. What changes about how the filter's behavior is
produced?

### Options

- A) The model rewrites its own source code while it runs, adding new `if`
  rules whenever it sees an unfamiliar email
- B) Domain experts still write every rule, but as probabilities instead of
  hard yes/no conditions inside the code
- C) A learning algorithm fits the model's numeric parameters to many
  labeled example emails instead of an engineer writing rules
- D) The model stores every training email and answers each new email by
  searching that archive for an identical message

### Answer

C

### Why

This is the data-driven approach: instead of coding the decision logic, you
supply many labeled examples and a learning algorithm adjusts the model's
parameters until its outputs match the labels. The code (the model's
structure) stays fixed; what training changes is the numbers inside it.

### Why not

- A) Pictures learning as self-modifying code; the program text never
  changes, only parameter values do.
- B) Describes a hand-built probabilistic expert system; nobody writes the
  rules in ML, they are fitted from data.
- D) The "model is a lookup database" misconception; a trained model
  generalizes to emails it has never seen, which exact-match lookup cannot.

## ai-fundamentals-L1-01-what-is-ml-q02

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q02
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: what-breaks
difficulty: 2
tags: [training-vs-inference, deployment]
source: https://docs.pytorch.org/tutorials/beginner/basics/optimization_tutorial.html
last-verified: 2026-09-26
status: verified
```

### Stem

A product manager expects the deployed model to get smarter the more users
query it. What actually happens to its accuracy over months of use?

### Scenario

A classifier was trained once, exported, and deployed behind an API. The
serving code only runs predictions; no job ever retrains it or updates its
weights.

### Options

- A) It rises slowly, because each prediction nudges the weights a little
  toward the answers users seemed to accept
- B) It rises quickly at first and then plateaus once the model has seen
  every common kind of request from users
- C) It drops steadily, because the weights wear out and drift a little
  each time they are read to make a prediction
- D) It stays the same on the same inputs, because inference only reads
  the weights and never writes to them

### Answer

D

### Why

Weights change only in a training step: after the backward pass, "we call
`optimizer.step()` to adjust the parameters by the gradients collected in
the backward pass" (PyTorch optimization tutorial). Serving runs forward
passes only, so without a retraining job the parameters, and so the
behavior, are fixed.

### Why not

- A) The "models learn from every use" misconception; online updates only
  happen if someone builds a retraining loop.
- B) Same misconception with a plateau added; nothing in plain inference
  accumulates experience.
- C) Reading a number does not change it; accuracy can fall if the *world*
  changes (distribution shift), but not from weight wear.

## ai-fundamentals-L1-01-what-is-ml-q03

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q03
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: mcq
difficulty: 1
tags: [supervised-learning, labels]
source: https://cs229.stanford.edu/main_notes.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

You train on 50,000 emails, each tagged `spam` or `not spam` by a human.
Which kind of learning is this?

### Options

- A) Supervised learning, since each example is paired with the correct
  answer the model should output
- B) Unsupervised learning, since the model discovers the spam patterns on
  its own without anyone writing rules
- C) Reinforcement learning, since the model receives a reward signal each
  time it correctly catches a spam email
- D) Self-supervised learning, since the target labels are derived
  automatically from the text of the emails

### Answer

A

### Why

Supervised learning fits a function from inputs `x` to known targets `y`
using a training set of `(x, y)` pairs (CS229 notes, "Supervised
learning"). The human tags are exactly those targets.

### Why not

- B) "No hand-written rules" is true of all ML; unsupervised means there
  are no target labels at all.
- C) Reinforcement learning learns from rewards for actions taken in an
  environment, not from a fixed labeled dataset.
- D) Self-supervised targets come from the data itself (e.g. the next
  word); here a human supplied each label.

## ai-fundamentals-L1-01-what-is-ml-q04

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q04
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: mcq
difficulty: 2
tags: [test-set, generalization, validation-set]
source: https://cs231n.github.io/classification/
last-verified: 2026-09-26
status: verified
```

### Stem

Why is a slice of the labeled data held out as a test set that training
never touches?

### Options

- A) To keep spare examples for a second training run once the first run
  has converged on the rest of the data
- B) To estimate how the model performs on data it has never seen, which
  is what it will face after deployment
- C) To confirm the training code runs end to end on a small sample before
  spending compute on the full dataset
- D) To compare candidate learning rates and keep whichever one scores best
  on those held-out examples

### Answer

B

### Why

A model can score well on its training data simply by fitting it; only
unseen data measures generalization. CS231n: "Evaluate on the test set
only a single time, at the very end" — reuse turns it into training data
and makes the reported score too optimistic.

### Why not

- A) Held-out data is for measurement, not a reserve for more training.
- C) That is a smoke test; any small sample works and it measures nothing
  about accuracy.
- D) Tuning hyperparameters is the validation set's job; tuning on the
  test set leaks it into training, which CS231n explicitly warns against.

## ai-fundamentals-L1-01-what-is-ml-q05

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q05
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: predict-output
difficulty: 1
tags: [linear-model, parameters, inference]
source: https://cs231n.github.io/linear-classify/
last-verified: 2026-09-26
status: verified
```

### Stem

A trained one-feature linear model has learned `w = 2.0` and `b = 1.0`.
What does this print?

### Code

```python
import numpy as np
w, b = 2.0, 1.0            # learned parameters
x = np.array([0.0, 1.5, 3.0])
print(w * x + b)
```

### Answer

`[1. 4. 7.]`

### Why

A linear model's prediction is the score function `w·x + b`; NumPy applies
it to every element (0·2+1, 1.5·2+1, 3·2+1). Training chose `w` and `b`;
inference is just this arithmetic with the parameters held fixed.

## ai-fundamentals-L1-01-what-is-ml-q06

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q06
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: predict-output
difficulty: 1
tags: [classification, argmax, scores]
source: https://numpy.org/doc/stable/reference/generated/numpy.argmax.html
last-verified: 2026-09-26
status: verified
```

### Stem

A classifier outputs one score per class. What does this print?

### Code

```python
import numpy as np
classes = ["cat", "dog", "bird"]
scores = np.array([1.2, 3.4, -0.5])
print(classes[np.argmax(scores)])
```

### Answer

`dog`

### Why

`np.argmax` returns the *index* of the largest value (here 1, for 3.4), and
that index picks the class name. Classifiers predict the highest-scoring
class; the raw scores need not be probabilities for this step.

## ai-fundamentals-L1-01-what-is-ml-q07

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q07
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: predict-output
difficulty: 1
tags: [accuracy, evaluation]
source: https://numpy.org/doc/stable/reference/generated/numpy.mean.html
last-verified: 2026-09-26
status: verified
```

### Stem

What does this accuracy calculation print?

### Code

```python
import numpy as np
y_true = np.array([1, 0, 1, 1, 0])
y_pred = np.array([1, 0, 0, 1, 1])
print(np.mean(y_true == y_pred))
```

### Options

- A) `0.4`
- B) `3`
- C) `0.6`
- D) `0.667`

### Answer

C

### Why

`y_true == y_pred` gives `[True, True, False, True, False]`; the mean of a
boolean array counts `True` as 1, so 3 matches out of 5 is `0.6`. Accuracy
is the fraction of predictions that equal the label.

### Why not

- A) `0.4` is the error rate (2 wrong out of 5), the complement of accuracy.
- B) `3` is the count of matches, what `np.sum` would print, not the mean.
- D) `0.667` is the precision (and recall) for class `1`, a different
  metric computed over a subset of rows.

## ai-fundamentals-L1-01-what-is-ml-q08

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q08
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: fill-blank
difficulty: 1
tags: [train-test-split, test-set]
source: https://cs231n.github.io/classification/
last-verified: 2026-09-26
status: verified
```

### Stem

Hold out the last 20% of 100 shuffled examples as the test set. Fill the
blank so the two slices do not overlap.

### Code

```python
import numpy as np
X = np.arange(100)
n_test = int(0.2 * len(X))
X_train, X_test = X[:-n_test], X[____:]
print(len(X_train), len(X_test))
```

### Answer

`-n_test` (accepted: `80`, `len(X) - n_test`)

### Why

`X[:-20]` is the first 80 rows and `X[-20:]` the last 20, so every example
lands in exactly one split (prints `80 20`). Any overlap would let the
model be scored on rows it trained on, inflating the test score.

## ai-fundamentals-L1-01-what-is-ml-q09

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q09
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: debug-snippet
difficulty: 2
tags: [memorization, evaluation, generalization]
source: https://cs231n.github.io/classification/
last-verified: 2026-09-26
status: verified
```

### Stem

This "model" scores `1.0`, then labels two obvious spam emails as `ham`.
What is wrong with the evaluation?

### Code

```python
train = {"free money": "spam", "lunch at 1?": "ham", "win a prize": "spam"}
def predict(text):
    return train.get(text, "ham")
correct = sum(predict(t) == label for t, label in train.items())
print(correct / len(train))
print(predict("free money now"), predict("claim your prize"))
```

### Options

- A) The division should use `len(train) - 1`, because the first dict
  entry is a header and inflates the reported accuracy
- B) Python compares the strings by object identity here, so `==` reports
  matches that are not really the same label
- C) The `"ham"` default in `train.get` is used for the training emails
  too, which drags the reported training score upward
- D) It is scored on the exact emails it memorized, so `1.0` says nothing
  about emails it has not seen before

### Answer

D

### Why

The run prints `1.0` and then `ham ham`: perfect on the memorized rows,
useless on new ones. Scoring on training data measures recall of the
training set, not generalization, which is why evaluation uses held-out
data.

### Why not

- A) Off-by-one instinct; dicts have no header row and the count is right.
- B) `==` on Python strings compares contents; identity is `is`.
- C) Every training email is a key in the dict, so the default never fires
  for them; it only fires for unseen text.

## ai-fundamentals-L1-01-what-is-ml-q10

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q10
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: mcq
difficulty: 2
tags: [hyperparameters, parameters]
source: https://cs231n.github.io/optimization-1/
last-verified: 2026-09-26
status: verified
```

### Stem

In a model trained by gradient descent, which quantity does the engineer
choose before training rather than the algorithm learning it from data?

### Options

- A) The weight on each input feature that the model multiplies in
- B) The learning rate that scales the size of every update step
- C) The bias term the model adds to each output score it produces
- D) The embedding vector the model stores for each word it knows

### Answer

B

### Why

Weights, biases and embeddings are *parameters*: training adjusts them.
The learning rate is a *hyperparameter*: it controls how training adjusts
them, so it must be set (and tuned on validation data) from outside.

### Why not

- A) Weights are the canonical learned parameters.
- C) The bias is learned alongside the weights (CS231n folds it into `W`
  with the bias trick).
- D) Embedding tables are learned weights too, updated by the same
  gradient steps.

## ai-fundamentals-L1-01-what-is-ml-q11

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q11
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: mcq
difficulty: 1
tags: [regression, classification]
source: https://cs229.stanford.edu/main_notes.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A model predicts a house's sale price in dollars from its floor area.
What kind of learning problem is this?

### Options

- A) Regression, because the target is a continuous number
- B) Classification, because each exact price is one class
- C) Clustering, because houses get grouped by their price
- D) Ranking, because the outputs are sorted by their size

### Answer

A

### Why

CS229: "When the target variable that we're trying to predict is
continuous, such as in our housing example, we call the learning problem a
regression problem"; a small set of discrete targets makes it
classification.

### Why not

- B) Treating every possible price as a class ignores that the target is
  continuous and ordered.
- C) Clustering groups unlabeled data; here each house has a known price.
- D) Ranking orders items relative to each other; the task asks for an
  absolute number.

## ai-fundamentals-L1-01-what-is-ml-q12

```yaml
id: ai-fundamentals-L1-01-what-is-ml-q12
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-01-what-is-ml
format: debug-snippet
difficulty: 2
tags: [supervised-learning, shuffling, labels]
source: https://numpy.org/doc/stable/reference/random/generated/numpy.random.Generator.permutation.html
last-verified: 2026-09-26
status: verified
```

### Stem

This shuffles the dataset before training. After it runs, the model learns
nothing useful. Why?

### Code

```python
import numpy as np
rng = np.random.default_rng(0)
X = np.array([[1.0], [2.0], [3.0], [4.0]])
y = np.array([10, 20, 30, 40])
X = X[rng.permutation(4)]
y = y[rng.permutation(4)]
print(X.ravel(), y)
```

### Options

- A) `default_rng(0)` fixes the seed, so both calls return the same order
  and the data is never really shuffled
- B) `permutation` shuffles in place and returns `None`, so both `X` and
  `y` end up as empty arrays after indexing
- C) Each call draws a different order, so features and labels are shuffled
  separately and no longer belong together
- D) Shuffling before training leaks the test labels into training, which
  is why the model memorizes instead of learning

### Answer

C

### Why

The run prints `[3. 1. 2. 4.] [40 30 20 10]`: feature `1.0` is now paired
with label `30`. Supervised learning needs each `(x, y)` pair intact, so
draw one permutation `idx` and apply it to both: `X[idx], y[idx]`.

### Why not

- A) A seeded generator is reproducible *across runs*, but successive
  draws from it still differ.
- B) `Generator.permutation` returns a new permuted array; the in-place
  variant is `shuffle`.
- D) Shuffling is standard practice; leakage comes from mixing test rows
  into training, which this code does not do.
