---
lesson: ai-fundamentals-L3-04-preference-tuning
title: "Preference tuning: reward models, PPO, DPO"
skill: ai-fundamentals
track: training-alignment
level: L3
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L3-04-preference-tuning-q01

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q01
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: order-steps
difficulty: 3
tags: [rlhf, pipeline, reward-model]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

Order the stages of the RLHF recipe described by Ouyang et al., starting
from a pretrained model.

### Steps

- A) Train a reward model to score completions from those human rankings
- B) Collect human-written demonstrations and fine-tune on them (SFT)
- C) Optimize the SFT model with PPO against the reward model, with a KL
  penalty toward the SFT model
- D) Sample several completions per prompt and have humans rank them

### Answer

B, D, A, C

### Why

The paper's three steps are "(1) supervised fine-tuning (SFT), (2) reward
model (RM) training, and (3) reinforcement learning via proximal policy
optimization (PPO) on this reward model". Rankings must exist before the
reward model can be trained, and the RM must exist before PPO can use it.

## ai-fundamentals-L3-04-preference-tuning-q02

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q02
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: predict-output
difficulty: 3
tags: [reward-model, bradley-terry, pairwise-loss]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

A reward model scores the chosen reply 2.0 and the rejected one 0.0. What
prints (preference probability, then pairwise loss)?

### Code

```python
import torch, torch.nn.functional as F
r_chosen, r_rejected = torch.tensor(2.0), torch.tensor(0.0)
print(round(torch.sigmoid(r_chosen - r_rejected).item(), 4),
      round(-F.logsigmoid(r_chosen - r_rejected).item(), 4))
```

### Options

- A) `0.8808 -0.1269`
- B) `1.0 0.0`
- C) `0.8808 0.1269`
- D) `0.8808 2.1269`

### Answer

C

### Why

The reward-model loss is `−log σ(r(x, y_w) − r(x, y_l))` (Ouyang et al.,
Eq. 1): the reward gap passes through a sigmoid to become a preference
probability. σ(2) ≈ 0.881, and its negative log ≈ 0.127.

### Why not

- A) Drops the minus sign: a log-probability is negative, so the loss
  `−log σ` is positive.
- B) Treats any positive gap as certainty; the sigmoid only approaches 1.
- D) Adds the gap to the loss instead of passing it through the log.

## ai-fundamentals-L3-04-preference-tuning-q03

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q03
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: predict-output
difficulty: 4
tags: [reward-model, shift-invariance]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The same pair scored twice: once as (2, 0), once as (52, 50). What does
the pairwise loss print?

### Code

```python
import torch, torch.nn.functional as F
def rm_loss(rw, rl): return -F.logsigmoid(rw - rl).item()
print(round(rm_loss(torch.tensor(2.0), torch.tensor(0.0)), 4),
      round(rm_loss(torch.tensor(52.0), torch.tensor(50.0)), 4))
```

### Options

- A) `0.1269 0.1269`
- B) `0.1269 0.0`
- C) `0.1269 50.1269`
- D) `0.1269 nan`

### Answer

A

### Why

The loss sees only the difference `r_w − r_l`, so adding a constant to
both rewards changes nothing. Reward scores therefore have no absolute
meaning: "since the RM loss is invariant to shifts in reward", Ouyang et
al. add a bias so labeler demonstrations average 0 before RL.

### Why not

- B) Assumes large scores mean the model is surer; only the gap counts.
- C) Treats the loss as depending on absolute score size.
- D) `logsigmoid` is numerically stable for large inputs.

## ai-fundamentals-L3-04-preference-tuning-q04

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q04
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: mcq
difficulty: 3
tags: [kl-penalty, overoptimization, rlhf]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

Why does the PPO stage add a per-token KL penalty toward the SFT model?

### Options

- A) To make each training step cheaper, since the KL term replaces the
  forward pass through the reward model
- B) To keep the policy near the SFT model so it cannot drift into outputs
  that exploit the reward model's blind spots
- C) To make the policy output identical text to the SFT model on every
  prompt, so its behavior is fully predictable
- D) To speed up exploration by pushing the policy away from the SFT
  model toward outputs it has never produced

### Answer

B

### Why

Ouyang et al. "add a per-token KL penalty from the SFT model at each token
to mitigate overoptimization of the reward model". The RM is only
accurate near the data it was trained on; the penalty prices every step
away from that region.

### Why not

- A) The KL term needs an extra reference-model pass; it adds cost.
- C) A penalty trades off against reward; it does not force identity.
- D) Reverses the sign: the penalty discourages drift.

## ai-fundamentals-L3-04-preference-tuning-q05

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q05
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: predict-output
difficulty: 4
tags: [dpo, loss, reference-model]
source: https://arxiv.org/abs/2305.18290
last-verified: 2026-09-26
status: verified
```

### Stem

One DPO example with `β = 0.1`. What prints (margin, then loss)?

### Code

```python
import torch, torch.nn.functional as F
beta = 0.1
pi_w, pi_l = torch.tensor(-10.0), torch.tensor(-12.0)     # policy log-probs
ref_w, ref_l = torch.tensor(-11.0), torch.tensor(-11.0)   # reference log-probs
margin = beta * ((pi_w - ref_w) - (pi_l - ref_l))
print(round(margin.item(), 2), round(-F.logsigmoid(margin).item(), 4))
```

### Options

- A) `2.0 0.1269`
- B) `0.2 0.7981`
- C) `0.0 0.6931`
- D) `0.2 0.5981`

### Answer

D

### Why

DPO's loss is `−log σ(β log πθ(y_w)/π_ref(y_w) − β log πθ(y_l)/π_ref(y_l))`
(Rafailov et al., Eq. 7). The policy raised the chosen reply by 1 nat and
lowered the rejected by 1 relative to the reference: margin 0.1 × 2 = 0.2,
loss −log σ(0.2) ≈ 0.598.

### Why not

- A) Forgets `β`.
- B) Flips the sign of the margin (the chosen/rejected swap bug).
- C) Compares raw policy log-probs to each other as if the reference
  cancelled them out.

## ai-fundamentals-L3-04-preference-tuning-q06

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q06
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: predict-output
difficulty: 4
tags: [ppo, clipped-objective]
source: https://arxiv.org/abs/1707.06347
last-verified: 2026-09-26
status: verified
```

### Stem

PPO's clipped objective with `ε = 0.2` for three (ratio, advantage)
pairs. What prints?

### Code

```python
import torch
def clip_obj(ratio, adv, eps=0.2):
    ratio = torch.tensor(ratio)
    return torch.min(ratio * adv, ratio.clamp(1 - eps, 1 + eps) * adv).item()
print(round(clip_obj(1.5, 1.0), 2), round(clip_obj(0.5, -1.0), 2), round(clip_obj(0.5, 1.0), 2))
```

### Options

- A) `1.5 -0.5 0.5`
- B) `1.2 -0.8 0.5`
- C) `1.2 -0.5 0.8`
- D) `1.2 -0.8 0.8`

### Answer

B

### Why

`L_CLIP = min(r·Â, clip(r, 1−ε, 1+ε)·Â)` (Schulman et al., Eq. 7). The min
takes the pessimistic value: a good action cannot earn more than ratio
1.2, a bad action cannot escape its penalty past 0.8, but when shrinking
a good action's ratio (0.5, +1) the unclipped, worse value is kept.

### Why not

- A) Ignores clipping, the unconstrained surrogate.
- C) Clips the wrong cases, as if `max` replaced `min`.
- D) Clips every ratio unconditionally; the min keeps 0.5 in the third
  case.

## ai-fundamentals-L3-04-preference-tuning-q07

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q07
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: mcq
difficulty: 3
tags: [dpo, rlhf, reward-model]
source: https://arxiv.org/abs/2305.18290
last-verified: 2026-09-26
status: verified
```

### Stem

A team with a fixed preference dataset weighs PPO-based RLHF against DPO.
What does DPO remove from the pipeline?

### Options

- A) The preference data itself: DPO learns directly from raw pretraining
  text and needs no chosen and rejected pairs
- B) The reference model: DPO compares chosen and rejected replies using
  the policy alone, with no second model loaded
- C) The separate reward model and RL loop: a classification-style loss
  trains the policy directly on the preference pairs
- D) The SFT stage: DPO must start from the raw pretrained model, since a
  fine-tuned start would bias its implicit reward

### Answer

C

### Why

Rafailov et al. solve the RLHF objective "with only a simple
classification loss", "eliminating the need for sampling from the LM
during fine-tuning". The policy's log-ratio to the reference acts as an
implicit reward, so no explicit RM is trained.

### Why not

- A) DPO consumes the same preference pairs RLHF does.
- B) The reference log-probs appear in every term of the DPO loss.
- D) DPO usually starts from an SFT model, which also serves as the
  reference.

## ai-fundamentals-L3-04-preference-tuning-q08

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q08
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: debug-snippet
difficulty: 4
tags: [dpo, sign-bug, loss]
source: https://arxiv.org/abs/2305.18290
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A DPO port trains smoothly and the loss falls, but outputs drift toward
the rejected style. On a pair the policy already prefers correctly, it
prints `0.7981`. What is the bug?

### Code

```python
import torch, torch.nn.functional as F
beta = 0.1
pi_w, pi_l = torch.tensor(-10.0), torch.tensor(-12.0)
ref_w, ref_l = torch.tensor(-11.0), torch.tensor(-11.0)
margin = beta * ((pi_l - ref_l) - (pi_w - ref_w))
print(round(-F.logsigmoid(margin).item(), 4))
```

### Options

- A) The margin subtracts the chosen log-ratio from the rejected one, so
  minimizing the loss rewards the rejected reply
- B) `β = 0.1` is too small for DPO, so the preference signal is swamped
  by noise and the policy drifts in a random direction
- C) The reference log-probs should be recomputed from the current policy
  each step, not frozen at the start of training
- D) `logsigmoid` must be replaced by `log(sigmoid(...))`, because the
  fused op returns values with the opposite sign

### Answer

A

### Why

The DPO term is `β(log-ratio of chosen − log-ratio of rejected)`. Swapped,
a pair the policy already gets right has a negative margin and a loss
above `log 2` (0.798 vs the correct 0.598), so gradient descent pushes
probability toward `y_l`.

### Why not

- B) A small β weakens the KL constraint's pull; it does not reverse the
  direction of learning.
- C) The reference must stay fixed; recomputing it from the policy
  zeroes every log-ratio.
- D) `logsigmoid` is a stable form of the same function.

## ai-fundamentals-L3-04-preference-tuning-q09

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q09
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: what-breaks
difficulty: 4
tags: [overoptimization, reward-hacking, goodhart]
source: https://arxiv.org/abs/2210.10760
last-verified: 2026-09-26
status: verified
```

### Stem

What does the team see as the run continues?

### Scenario

An RLHF run sets the KL coefficient to 0 "to let the policy learn
faster" and trains far longer than usual. The dashboard tracks the reward
model's score; a held-out human rating is checked weekly.

### Options

- A) Both curves rise together, because with no penalty the policy is
  free to learn exactly what humans prefer
- B) Both curves stay flat, because without a KL term the PPO gradient
  is zero and the policy never moves
- C) The reward model's score falls while human ratings rise, since the
  policy learns to ignore the proxy entirely
- D) The reward-model score keeps climbing while human ratings peak and
  then fall: the policy exploits the proxy

### Answer

D

### Why

Gao et al.: "Because the reward model is an imperfect proxy, optimizing
its value too much can hinder ground truth performance, in accordance
with Goodhart's law." Removing the KL term lets the policy travel far
from the data the RM was trained on, where its scores stop tracking
human judgment.

### Why not

- A) The RM only approximates human preference; unlimited optimization
  finds its errors.
- B) PPO's gradient comes from the reward; the KL term only constrains
  it.
- C) The policy maximizes the proxy, so its score rises, not falls.

## ai-fundamentals-L3-04-preference-tuning-q10

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q10
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: predict-output
difficulty: 3
tags: [kl-penalty, reward-shaping]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

A two-token reply gets reward-model score 1.0; the KL coefficient is 0.2.
What total reward does PPO optimize?

### Code

```python
import torch
reward, beta = 1.0, 0.2
logp_policy, logp_ref = torch.tensor([-0.5, -0.2]), torch.tensor([-1.5, -0.2])
print(round(reward - beta * (logp_policy - logp_ref).sum().item(), 2))
```

### Options

- A) `1.0`
- B) `1.2`
- C) `0.8`
- D) `0.2`

### Answer

C

### Why

The shaped reward is `r − β·log(π/π_ref)` summed over tokens. The policy
made token 1 one nat more likely than the SFT model did, so it pays
0.2 × 1.0; token 2 matches the reference and costs nothing.

### Why not

- A) Ignores the KL penalty.
- B) Adds the penalty with the wrong sign, rewarding drift.
- D) Charges the full log-ratio without `β` and subtracts it from zero
  reward.

## ai-fundamentals-L3-04-preference-tuning-q11

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q11
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: mcq
difficulty: 3
tags: [alignment-tax, ppo-ptx]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

After RLHF, a model scores worse on some public NLP benchmarks than its
base model. What did Ouyang et al. call this, and how did they reduce it?

### Options

- A) An "alignment tax"; they mixed pretraining-data log-likelihood
  updates into the PPO updates
- B) "Reward collapse"; they retrained the reward model from scratch on
  a larger set of human comparisons
- C) "Catastrophic forgetting"; they froze all but the final layer of
  the model during the PPO stage
- D) "Mode collapse"; they raised the sampling temperature for every
  benchmark evaluation they ran

### Answer

A

### Why

The paper calls the regressions "an 'alignment tax' since our alignment
procedure comes at the cost of lower performance on certain tasks", and
reduces them "by mixing PPO updates with updates that increase the log
likelihood" of the pretraining distribution (their PPO-ptx variant).

### Why not

- B) A better RM does not restore skills the policy lost.
- C) Layer freezing is not the paper's remedy.
- D) Temperature changes decoding, not the regression in capability.

## ai-fundamentals-L3-04-preference-tuning-q12

```yaml
id: ai-fundamentals-L3-04-preference-tuning-q12
skill: ai-fundamentals
level: L3
lesson: ai-fundamentals-L3-04-preference-tuning
format: mcq
difficulty: 3
tags: [reward-model, pairwise-comparisons]
source: https://arxiv.org/abs/1706.03741
last-verified: 2026-09-26
status: verified
```

### Stem

Why do preference pipelines ask humans to compare two outputs rather than
rate each one on an absolute scale?

### Options

- A) Comparisons need no reward model later, because the chosen outputs
  can be copied straight into the SFT training set
- B) Comparisons are easier for people to give, and they are as useful as
  absolute scores for learning a reward
- C) Absolute ratings cannot be stored in a dataset, since scores differ
  in range between labelers and tasks
- D) Comparisons let the reward model predict a class label, which trains
  faster than predicting any number

### Answer

B

### Why

Christiano et al. ask humans "to compare short video clips of the agent's
behavior, rather than to supply an absolute numerical score", finding
comparisons "easier for humans to provide in some domains, while being
equally useful for learning human preferences". The pairwise loss needs
only the ranking, which is also why rewards are shift-invariant.

### Why not

- A) The comparisons exist precisely to train a reward model (or DPO).
- C) Ratings can be stored; the problem is calibration across people.
- D) The reward model outputs a scalar score, not a class label.
