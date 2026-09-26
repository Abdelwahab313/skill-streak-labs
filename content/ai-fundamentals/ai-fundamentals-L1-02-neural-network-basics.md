---
lesson: ai-fundamentals-L1-02-neural-network-basics
title: Neural networks: neurons & layers
skill: ai-fundamentals
track: ml-foundations
level: L1
status: verified
version-pin: "PyTorch 2.14.0 (CPU), NumPy 2.5.3"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L1-02-neural-network-basics-q01

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q01
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: mcq
difficulty: 1
tags: [neuron, weights, activation]
source: https://cs231n.github.io/neural-networks-1/
last-verified: 2026-09-26
status: verified
```

### Stem

What does a single artificial neuron compute from its inputs?

### Options

- A) It stores its inputs and returns the stored value whose pattern most
  closely matches the pattern of the current input
- B) A weighted sum of its inputs plus a bias, passed through a nonlinear
  activation function such as ReLU
- C) The average of its inputs, which it then compares against a fixed
  threshold that was chosen by the engineer
- D) The product of all its inputs, so any single input that is zero
  switches the neuron's output off entirely

### Answer

B

### Why

CS231n: each neuron "performs a dot product with the input and its
weights, adds the bias and applies the non-linearity". The weights and bias
are the learned parameters; the activation makes the layer nonlinear.

### Why not

- A) Describes a memory lookup; a neuron keeps no copy of past inputs.
- C) Inputs are *weighted* (by learned weights, not equally), and the
  "threshold" is the learned bias, not a hand-set constant.
- D) Neurons add weighted inputs; multiplying them all together is not the
  neuron model.

## ai-fundamentals-L1-02-neural-network-basics-q02

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q02
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: predict-output
difficulty: 2
tags: [neuron, relu, forward-pass]
source: https://cs231n.github.io/neural-networks-1/
last-verified: 2026-09-26
status: verified
```

### Stem

One neuron with a ReLU activation. What does this print?

### Code

```python
import numpy as np
x = np.array([1.0, 2.0, 3.0])
w = np.array([0.5, -1.0, 0.25])
b = 0.5
z = w @ x + b
print(z, max(0.0, z))
```

### Answer

`-0.25 0.0`

### Why

`w @ x` is 0.5 − 2.0 + 0.75 = −0.75; adding the bias gives `z = -0.25`.
ReLU is `max(0, z)`, so a negative pre-activation becomes `0.0`: the
neuron is "off" for this input.

## ai-fundamentals-L1-02-neural-network-basics-q03

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q03
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: predict-output
difficulty: 1
tags: [relu, activation]
source: https://cs231n.github.io/neural-networks-1/
last-verified: 2026-09-26
status: verified
```

### Stem

What does applying ReLU elementwise print?

### Code

```python
import numpy as np
print(np.maximum(0, np.array([-2.0, 0.0, 3.5])))
```

### Options

- A) `[0.  0.  3.5]`
- B) `[2.  0.  3.5]`
- C) `[0.  1.  1. ]`
- D) `[0.  0.  1. ]`

### Answer

A

### Why

ReLU is `f(x) = max(0, x)`: negatives become 0, non-negatives pass through
unchanged. It is linear with slope 1 above zero, which is why it keeps
magnitudes rather than squashing them.

### Why not

- B) Treats ReLU as absolute value; negatives are zeroed, not flipped.
- C) Treats ReLU as a step function with the step at 0 inclusive; ReLU
  keeps the magnitude of positive inputs.
- D) Also a step function (0 for `x <= 0`); ReLU outputs `3.5`, not `1`.

## ai-fundamentals-L1-02-neural-network-basics-q04

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q04
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: mcq
difficulty: 2
tags: [nonlinearity, depth, activation]
source: https://cs231n.github.io/neural-networks-1/
last-verified: 2026-09-26
status: verified
```

### Stem

Why does a network need a nonlinear activation between its layers?

### Options

- A) Activations normalize every layer's outputs to the range 0 to 1, so
  the numbers stay small enough to avoid overflow
- B) Activations make the forward pass faster, because the zeros that ReLU
  produces can be skipped by the hardware
- C) Activations add randomness to each forward pass, which keeps the
  network from memorizing the training examples
- D) Without one, any stack of linear layers equals a single linear layer,
  so extra depth adds no expressive power

### Answer

D

### Why

Composing linear maps gives another linear map: `W2(W1x)` is `(W2W1)x`.
The nonlinearity between layers is what lets a deep network represent
curved decision boundaries; CS231n: "the non-linearity is where we get the
wiggle".

### Why not

- A) Only some activations (sigmoid) bound their output; ReLU is unbounded
  above, and bounding is not the purpose.
- B) Sparsity can be a side effect, but a network without activations
  would be just as fast and far less capable.
- C) Activations are deterministic functions; injecting noise is what
  dropout does.

## ai-fundamentals-L1-02-neural-network-basics-q05

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q05
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: predict-output
difficulty: 1
tags: [sigmoid, activation, saturation]
source: https://cs231n.github.io/neural-networks-1/
last-verified: 2026-09-26
status: verified
```

### Stem

What does this print?

### Code

```python
import torch
print(torch.sigmoid(torch.tensor([0.0, 100.0, -100.0])))
```

### Answer

`tensor([0.5000, 1.0000, 0.0000])`

### Why

The sigmoid `1 / (1 + e^-x)` squashes any real number into (0, 1): exactly
0.5 at 0, and it saturates toward 1 and 0 for large positive and negative
inputs. Saturation flattens the gradient there, one reason ReLU replaced
sigmoid in hidden layers.

## ai-fundamentals-L1-02-neural-network-basics-q06

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q06
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: predict-output
difficulty: 2
tags: [parameter-count, weights, biases]
source: https://cs231n.github.io/neural-networks-1/
last-verified: 2026-09-26
status: verified
```

### Stem

How many learnable parameters does this 3-input, 4-hidden, 2-output
network have?

### Code

```python
import torch.nn as nn
net = nn.Sequential(nn.Linear(3, 4), nn.ReLU(), nn.Linear(4, 2))
print(sum(p.numel() for p in net.parameters()))
```

### Options

- A) `20`
- B) `9`
- C) `26`
- D) `29`

### Answer

C

### Why

Weights: 3×4 + 4×2 = 20. Biases: one per non-input neuron, 4 + 2 = 6.
Total 26, the same count CS231n gives for this exact architecture. ReLU has
no parameters.

### Why not

- A) Counts only the weights and forgets the biases.
- B) Counts neurons (3 + 4 + 2), not parameters.
- D) Adds a bias for each input unit too; inputs are data, not neurons
  with parameters.

## ai-fundamentals-L1-02-neural-network-basics-q07

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q07
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: fill-blank
difficulty: 1
tags: [linear-layer, shapes]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Linear.html
last-verified: 2026-09-26
status: verified
```

### Stem

Each input row has 32 features. Fill the blank so the layer accepts `x`.

### Code

```python
import torch, torch.nn as nn
x = torch.randn(8, 32)
layer = nn.Linear(____, 16)
print(layer(x).shape)
```

### Answer

`32` (accepted: `in_features=32`, `x.shape[1]`)

### Why

`nn.Linear(in_features, out_features)` maps inputs of shape `(*, H_in)` to
`(*, H_out)`; `in_features` must equal the last dimension of the input.
With 32 it prints `torch.Size([8, 16])`.

## ai-fundamentals-L1-02-neural-network-basics-q08

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q08
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: mcq
difficulty: 1
tags: [forward-pass, inference]
source: https://cs231n.github.io/neural-networks-1/
last-verified: 2026-09-26
status: verified
```

### Stem

What is the "forward pass" of a neural network?

### Options

- A) Computing the output from an input, layer by layer, using the current
  weights
- B) Adjusting every weight by a small step in the direction that lowers
  the loss
- C) Sending the prediction forward to the next service that consumes the
  model's output
- D) Computing how much each weight contributed to the error, from the
  output back

### Answer

A

### Why

In a forward pass each layer takes the previous layer's output, applies its
weights, bias and activation, and hands the result on until the output
layer produces scores. It is the only computation inference needs.

### Why not

- B) That is the optimizer's update step, which happens after gradients
  are known.
- C) Confuses the ML term with request routing in a service pipeline.
- D) That is the backward pass (backpropagation), which runs in the
  opposite direction.

## ai-fundamentals-L1-02-neural-network-basics-q09

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q09
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: debug-snippet
difficulty: 2
tags: [shapes, linear-layer, errors]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Linear.html
last-verified: 2026-09-26
status: verified
```

### Stem

This raises `RuntimeError: mat1 and mat2 shapes cannot be multiplied (1x3
and 4x2)`. What is the cause?

### Code

```python
import torch, torch.nn as nn
layer = nn.Linear(4, 2)
layer(torch.ones(1, 3))
```

### Options

- A) The input must be transposed to shape `(3, 1)`, because a linear
  layer multiplies its weights by column vectors
- B) The layer expects 4 features per row, but each input row has only 3,
  so the matrix product is undefined
- C) The layer expects a batch of at least 2 rows, since a batch of one
  row cannot be multiplied by the weights
- D) `torch.ones` builds an integer tensor by default, and linear layers
  refuse integer inputs with a shape error

### Answer

B

### Why

`nn.Linear(4, 2)` computes `x @ Aᵀ + b` with `A` of shape `(2, 4)`, so the
last dimension of `x` must be 4. The error names the two shapes that failed
to multiply: `1x3` (input) and `4x2` (transposed weight).

### Why not

- A) PyTorch layers take rows as samples (`(*, H_in)`); transposing would
  still not give 4 features.
- C) Any batch size works, including 1.
- D) `torch.ones` defaults to float32; a dtype problem would raise a dtype
  error, not a shape error.

## ai-fundamentals-L1-02-neural-network-basics-q10

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q10
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: mcq
difficulty: 2
tags: [initialization, symmetry]
source: https://cs231n.github.io/neural-networks-2/
last-verified: 2026-09-26
status: verified
```

### Stem

A beginner initializes every weight of a hidden layer to exactly zero.
What goes wrong during training?

### Options

- A) The optimizer divides by the weights, so zero weights raise a
  division-by-zero error on the very first update step
- B) Zero weights mark the layer as frozen, so PyTorch silently excludes
  it from training and only the output layer learns
- C) Nothing goes wrong: training quickly moves the weights away from zero,
  so the starting point stops mattering after a few steps
- D) Every neuron in the layer computes the same output and receives the
  same gradient, so they stay identical copies

### Answer

D

### Why

Identical weights mean identical outputs and identical gradient updates, so
the neurons never differentiate: the layer behaves like a single neuron.
Small random initialization breaks this symmetry (CS231n, "Pitfall: all
zero initialization").

### Why not

- A) Gradient descent subtracts a scaled gradient; nothing divides by the
  weights.
- B) Freezing is controlled by `requires_grad`, not by weight values.
- C) The updates are symmetric too, so the neurons move together and
  never become different.

## ai-fundamentals-L1-02-neural-network-basics-q11

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q11
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: predict-output
difficulty: 1
tags: [batching, shapes, linear-layer]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Linear.html
last-verified: 2026-09-26
status: verified
```

### Stem

A batch of 8 examples, 3 features each, goes through one layer. What does
this print?

### Code

```python
import torch, torch.nn as nn
layer = nn.Linear(3, 4)
x = torch.randn(8, 3)
print(layer(x).shape)
```

### Options

- A) `torch.Size([4, 8])`
- B) `torch.Size([8, 3])`
- C) `torch.Size([8, 4])`
- D) `torch.Size([3, 4])`

### Answer

C

### Why

The layer maps the last dimension from 3 to 4 and keeps the leading batch
dimension: `(8, 3)` becomes `(8, 4)`. The whole batch is one matrix
multiply, which is why hardware processes batches efficiently.

### Why not

- A) Swaps the axes; the batch dimension stays first.
- B) The input shape; a layer with 4 outputs changes the feature size.
- D) The shape of the weight matrix transposed (`in × out`), not the
  output.

## ai-fundamentals-L1-02-neural-network-basics-q12

```yaml
id: ai-fundamentals-L1-02-neural-network-basics-q12
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-02-neural-network-basics
format: debug-snippet
difficulty: 2
tags: [nonlinearity, xor, activation]
source: https://cs231n.github.io/neural-networks-1/
last-verified: 2026-09-26
status: verified
```

### Stem

This network is trained on XOR for 2,000 steps and its loss stays at
`0.25`. What is the fix?

### Code

```python
import torch, torch.nn as nn
torch.manual_seed(0)
X = torch.tensor([[0., 0.], [0., 1.], [1., 0.], [1., 1.]])
y = torch.tensor([[0.], [1.], [1.], [0.]])
net = nn.Sequential(nn.Linear(2, 16), nn.Linear(16, 1))
opt = torch.optim.Adam(net.parameters(), lr=0.01)
for _ in range(2000):
    opt.zero_grad()
    loss = nn.functional.mse_loss(net(X), y)
    loss.backward()
    opt.step()
print(round(loss.item(), 4))
```

### Options

- A) Insert `nn.ReLU()` between the two linear layers, because without it
  the model is one linear function
- B) Widen the hidden layer from 16 to 256 units, because 16 units cannot
  hold the four XOR training examples
- C) Train for 20,000 steps instead of 2,000, because the loss curve has
  only flattened out temporarily here
- D) Raise the learning rate from 0.01 to 1.0, because the steps are too
  small to escape the flat region of the loss

### Answer

A

### Why

XOR is not linearly separable, and two stacked linear layers are still one
linear map; the best linear fit predicts 0.5 everywhere, giving MSE 0.25.
In the same run, adding `nn.ReLU()` between the layers drives the loss to
`0.0`.

### Why not

- B) Width does not help: any number of linear units still composes into
  one linear function.
- C) The loss has already reached the optimum for a linear model; more
  steps cannot beat it.
- D) A larger step size finds the same linear optimum faster at best, and
  may diverge.
