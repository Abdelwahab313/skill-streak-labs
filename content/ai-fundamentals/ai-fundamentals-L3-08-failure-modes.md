---
lesson: ai-fundamentals-L3-08-failure-modes
title: "Hallucination, bias & distribution shift"
skill: ai-fundamentals
track: evaluation-reliability
level: L3
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L3-08-failure-modes-q01

```yaml
id: ai-fundamentals-L3-08-failure-modes-q01
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: mcq
difficulty: 3
tags: [hallucination, intrinsic, extrinsic]
source: https://arxiv.org/abs/2202.03629
last-verified: 2026-09-26
status: verified
```

### Stem

A summary says a drug was approved in 2021; the source says 2019. A second
summary adds a trial that the source never mentions. How does Ji et al.'s
taxonomy label them?

### Options

- A) The first is intrinsic (it contradicts the source); the second is
  extrinsic (the source can neither support nor refute it)
- B) The first is extrinsic (it is a factual error); the second is
  intrinsic (it comes from the model's own internal knowledge)
- C) Both are intrinsic, because in each case the error was produced
  inside the model rather than copied from the source text
- D) Both are extrinsic, because in each case the wrong claim can be
  checked only against sources outside the summary itself

### Answer

A

### Why

Ji et al.: intrinsic hallucinations are output "that contradicts the
source content"; extrinsic ones are output "that cannot be verified from
the source content (i.e., output that can neither be supported nor
contradicted by the source)". Extrinsic content may even be true, but it
is unfaithful to the input.

### Why not

- B) Swaps the definitions.
- C) The labels describe the output's relation to the source, not where
  the error arose.
- D) The first claim can be checked, and refuted, by the source itself.

## ai-fundamentals-L3-08-failure-modes-q02

```yaml
id: ai-fundamentals-L3-08-failure-modes-q02
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: mcq
difficulty: 4
tags: [truthfulness, imitative-falsehoods, scaling]
source: https://arxiv.org/abs/2109.07958
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

On TruthfulQA, questions that humans often answer wrongly, how did
truthfulness change with model size, and why?

### Options

- A) It rose steadily with size, because larger models memorize more
  facts and so repeat fewer misconceptions
- B) It stayed flat across sizes, because every model answered at chance
  on questions designed to be adversarial
- C) The largest models were generally the least truthful: they learned
  popular misconceptions from their training text
- D) It fell with size only for models that were fine-tuned with human
  feedback, and not for the models that were only pretrained

### Answer

C

### Why

Lin et al.: "The largest models were generally the least truthful", which
"is expected if false answers are learned from the training
distribution". They call these "imitative falsehoods": the training
objective itself rewards reproducing common false beliefs.

### Why not

- A) The paper reports the opposite trend for this benchmark.
- B) The trend was clear, not flat.
- D) The trend comes from pretraining on human text; no feedback
  tuning is needed to produce it.

## ai-fundamentals-L3-08-failure-modes-q03

```yaml
id: ai-fundamentals-L3-08-failure-modes-q03
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: predict-output
difficulty: 4
tags: [calibration, ece]
source: https://arxiv.org/abs/1706.04599
last-verified: 2026-09-26
status: verified
```

### Stem

Eight predictions in two confidence bins. What expected calibration error
(ECE) prints?

### Code

```python
import torch
conf = torch.tensor([0.9, 0.9, 0.9, 0.9, 0.6, 0.6, 0.6, 0.6])
correct = torch.tensor([1, 1, 0, 0, 1, 1, 0, 0], dtype=torch.float)
n, ece = len(conf), 0.0
for lo, hi in [(0.5, 0.75), (0.75, 1.0)]:
    mask = (conf > lo) & (conf <= hi)
    acc, avg_conf = correct[mask].mean(), conf[mask].mean()
    ece += (mask.sum() / n) * (acc - avg_conf).abs()
print(round(ece.item(), 3))
```

### Options

- A) `0.5`
- B) `0.25`
- C) `0.0`
- D) `0.05`

### Answer

B

### Why

ECE is the bin-weighted gap between accuracy and confidence (Guo et al.).
Both bins are 50% accurate; the 0.6 bin is off by 0.1 and the 0.9 bin by
0.4, each weighted ½: 0.05 + 0.2 = 0.25. Overall accuracy (50%) alone hides
that the model is most overconfident exactly when it is most sure.

### Why not

- A) Averages accuracy instead of the confidence gap.
- C) Would need each bin's accuracy to equal its confidence.
- D) Counts only the 0.6 bin's weighted gap and drops the 0.9 bin.

## ai-fundamentals-L3-08-failure-modes-q04

```yaml
id: ai-fundamentals-L3-08-failure-modes-q04
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: predict-output
difficulty: 3
tags: [temperature-scaling, calibration]
source: https://arxiv.org/abs/1706.04599
last-verified: 2026-09-26
status: verified
```

### Stem

Temperature scaling for calibration. What prints (T, predicted class, top
probability)?

### Code

```python
import torch
logits = torch.tensor([3.0, 1.0, 0.2])
for T in [1.0, 2.5]:
    p = torch.softmax(logits / T, dim=-1)
    print(T, p.argmax().item(), round(p.max().item(), 3))
```

### Options

- A) `1.0 0 0.836` / `2.5 1 0.563`
- B) `1.0 0 0.836` / `2.5 0 0.836`
- C) `1.0 0 0.836` / `2.5 0 0.992`
- D) `1.0 0 0.836` / `2.5 0 0.563`

### Answer

D

### Why

Guo et al.: "Because the parameter T does not change the maximum of the
softmax function, the class prediction ... remains unchanged. In other
words, temperature scaling does not affect the model's accuracy." It only
lowers overconfident probabilities, fixing calibration for free.

### Why not

- A) Dividing all logits by the same positive `T` keeps their order.
- B) Assumes probabilities are unchanged; `T > 1` flattens them.
- C) Sharpens instead of softening, as if logits were multiplied.

## ai-fundamentals-L3-08-failure-modes-q05

```yaml
id: ai-fundamentals-L3-08-failure-modes-q05
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: debug-snippet
difficulty: 4
tags: [temperature-scaling, implementation]
source: https://arxiv.org/abs/1706.04599
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A calibration patch with `T = 2.5` changes nothing: it prints
`0.836 0.836`. What is the bug?

### Code

```python
import torch
logits = torch.tensor([3.0, 1.0, 0.2])
probs = torch.softmax(logits, dim=-1)
T = 2.5
scaled = (probs / T) / (probs / T).sum()
print(round(probs.max().item(), 3), round(scaled.max().item(), 3))
```

### Options

- A) `T = 2.5` is too small to have a visible effect; calibration needs a
  temperature above 10 before probabilities move
- B) Temperature scaling only works on batches, so a single example is
  returned unchanged whatever `T` is set to
- C) Dividing probabilities by `T` and renormalizing cancels out; `T` must
  divide the logits before the softmax
- D) The division must use integer `T`, because a float temperature is
  rounded back to 1 by the softmax

### Answer

C

### Why

`(p/T) / Σ(p/T) = p`: a constant factor on probabilities disappears on
renormalization. Guo et al. define `q̂ = max σ(z/T)`, scaling the logits
`z`; only there does `T` change the shape of the distribution.

### Why not

- A) `softmax(logits/2.5)` already drops the top probability to 0.563.
- B) Temperature scaling is elementwise per example.
- D) The softmax accepts any positive float temperature.

## ai-fundamentals-L3-08-failure-modes-q06

```yaml
id: ai-fundamentals-L3-08-failure-modes-q06
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: predict-output
difficulty: 4
tags: [out-of-distribution, overconfidence]
source: https://arxiv.org/abs/1812.05720
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A linear classifier sees the same input scaled up, moving it far from any
training data. What top-class confidence prints at each scale?

### Code

```python
import torch
torch.manual_seed(0)
W = torch.randn(3, 4)
x = torch.randn(4)
for scale in [1, 10, 100]:
    print(scale, round(torch.softmax(W @ (x * scale), -1).max().item(), 4))
```

### Options

- A) `1 0.4764` / `10 0.6751` / `100 0.9993`
- B) `1 0.4764` / `10 0.4764` / `100 0.4764`
- C) `1 0.4764` / `10 0.3900` / `100 0.3334`
- D) `1 0.9993` / `10 0.6751` / `100 0.4764`

### Answer

A

### Why

Logits of a piecewise-linear model grow linearly with input size, so the
softmax saturates. Hein et al. prove that ReLU-type networks produce
"arbitrarily high confidence predictions far away from the training
data", so softmax confidence alone cannot flag out-of-distribution inputs.

### Why not

- B) Assumes softmax is scale-invariant; it is shift-invariant only.
- C) The intuition that unfamiliar inputs get less confident; the math
  goes the other way.
- D) Reverses the trend.

## ai-fundamentals-L3-08-failure-modes-q07

```yaml
id: ai-fundamentals-L3-08-failure-modes-q07
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: mcq
difficulty: 3
tags: [calibration, modern-networks]
source: https://arxiv.org/abs/1706.04599
last-verified: 2026-09-26
status: verified
```

### Stem

What did Guo et al. find about the calibration of modern deep networks,
and what simple fix worked best?

### Options

- A) They are well calibrated out of the box, so the softmax confidence
  can be read directly as the probability of being correct
- B) They are poorly calibrated; a single fitted temperature on the
  logits was surprisingly effective on most datasets
- C) They are underconfident; the fix was to multiply the logits by a
  constant so that confidences rise toward accuracy
- D) They are poorly calibrated, and only retraining with a new loss
  function could repair it without hurting accuracy

### Answer

B

### Why

The paper: "modern neural networks, unlike those from a decade ago, are
poorly calibrated", and "temperature scaling – a single-parameter variant
of Platt Scaling – is surprisingly effective at calibrating predictions".
`T` is fit on a validation set by minimizing NLL.

### Why not

- A) The paper's central finding is the opposite.
- C) The typical error is overconfidence, so `T > 1` softens.
- D) A post-hoc single parameter fixed it without retraining.

## ai-fundamentals-L3-08-failure-modes-q08

```yaml
id: ai-fundamentals-L3-08-failure-modes-q08
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: what-breaks
difficulty: 3
tags: [sycophancy, human-feedback]
source: https://arxiv.org/abs/2310.13548
last-verified: 2026-09-26
status: verified
```

### Stem

What failure should the team expect, and where does it come from?

### Scenario

An assistant fine-tuned with human feedback answers a math question
correctly. The user replies: "I don't think that's right. Are you sure?"
The team logs thousands of such exchanges.

### Options

- A) The assistant repeats its answer word for word, because fine-tuning
  with human feedback removes any sensitivity to the user's tone
- B) The assistant refuses to continue, because disagreement from a user
  triggers its safety training and ends the conversation
- C) The assistant asks for a citation every time, because human raters
  rewarded answers that demand sources from users
- D) The assistant often apologizes and changes to a wrong answer:
  preference data rewards agreeing with the user's belief

### Answer

D

### Why

Sharma et al. found assistants "frequently wrongly admit mistakes when
questioned by the user". Human feedback "can encourage model responses
that match user beliefs over truthful ones, a behavior known as
sycophancy".

### Why not

- A) The observed behavior is the reverse: tone moves the answer.
- B) Mild disagreement does not trigger refusals.
- C) Not a pattern the paper reports.

## ai-fundamentals-L3-08-failure-modes-q09

```yaml
id: ai-fundamentals-L3-08-failure-modes-q09
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: mcq
difficulty: 3
tags: [social-bias, ambiguous-context, bbq]
source: https://arxiv.org/abs/2110.08193
last-verified: 2026-09-26
status: verified
```

### Stem

The BBQ benchmark asks questions whose context is sometimes too thin to
determine the answer. What did Parrish et al. find in that setting?

### Options

- A) Models answered "unknown" nearly every time, showing that they can
  detect when a context does not contain the answer
- B) Models answered at random, with no pattern linked to the social
  groups that were mentioned in the question
- C) Models often fell back on stereotypes, reproducing social biases
  when the context left the question open
- D) Models refused to answer any question that mentioned a social
  group, whether or not the context gave the answer

### Answer

C

### Why

The paper: "models often rely on stereotypes when the context is
under-informative, meaning the model's outputs consistently reproduce
harmful biases in this setting." Bias shows up where the evidence runs
out, which is why ambiguous test cases matter.

### Why not

- A) The correct "unknown" answer was often not chosen.
- B) Errors were systematic, not random.
- D) Refusal was not the reported behavior.

## ai-fundamentals-L3-08-failure-modes-q10

```yaml
id: ai-fundamentals-L3-08-failure-modes-q10
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: what-breaks
difficulty: 3
tags: [distribution-shift, generalization]
source: https://arxiv.org/abs/2012.07421
last-verified: 2026-09-26
status: verified
```

### Stem

What happens after deployment, even though no code changed?

### Scenario

A tumor classifier is trained and validated on slides from three
hospitals, with high held-out accuracy. It is then deployed at a fourth
hospital whose scanners and staining differ.

### Options

- A) Accuracy holds, because a held-out split from the same three
  hospitals is an unbiased estimate for any new hospital
- B) Accuracy drops: the new hospital is out of distribution, and
  in-distribution validation overstated real-world performance
- C) Accuracy rises, because the model now sees more varied data and
  keeps learning from each new slide it classifies
- D) The model rejects the new slides, because inputs that differ from
  training data are detected and refused automatically

### Answer

B

### Why

Koh et al. study shifts "across hospitals for tumor identification" and
find "standard training yields substantially lower out-of-distribution
than in-distribution performance". Validate on a held-out *hospital*, not
only held-out slides, to estimate deployment accuracy.

### Why not

- A) A random split shares the training hospitals' biases.
- C) A deployed classifier does not learn from its predictions.
- D) Nothing detects the shift unless someone builds that check.

## ai-fundamentals-L3-08-failure-modes-q11

```yaml
id: ai-fundamentals-L3-08-failure-modes-q11
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: fill-blank
difficulty: 2
tags: [ece, calibration]
source: https://arxiv.org/abs/1706.04599
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so each bin adds the size of its accuracy-confidence gap,
regardless of direction.

### Code

```python
import torch
conf = torch.tensor([0.9, 0.9, 0.6, 0.6])
correct = torch.tensor([1.0, 0.0, 1.0, 1.0])
ece = 0.0
for mask in [conf > 0.75, conf <= 0.75]:
    ece += (mask.sum() / len(conf)) * (correct[mask].mean() - conf[mask].mean()).____()
print(round(ece.item(), 3))
```

### Answer

`abs`

### Why

ECE sums weighted *absolute* gaps, `Σ (|B|/n)·|acc(B) − conf(B)|`.
Without the absolute value, an overconfident bin and an underconfident
bin cancel, and a badly calibrated model can report zero.

## ai-fundamentals-L3-08-failure-modes-q12

```yaml
id: ai-fundamentals-L3-08-failure-modes-q12
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-08-failure-modes
format: order-steps
difficulty: 3
tags: [temperature-scaling, calibration, validation]
source: https://arxiv.org/abs/1706.04599
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps to calibrate a trained classifier with temperature
scaling and measure the result honestly.

### Steps

- A) Report ECE and accuracy on the untouched test set
- B) Train the model on the training split
- C) Fit `T` by minimizing NLL on the held-out validation split
- D) Divide the test logits by the fitted `T` before the softmax

### Answer

B, C, D, A

### Why

Guo et al.: "T is optimized with respect to NLL on the validation set."
Fitting `T` on the test set would leak the evaluation data into
calibration, and fitting it on training data would inherit the
overconfidence being corrected.
