---
lesson: ai-fundamentals-BR-01-training-budget-defense
title: "Training budget: defend your choice"
skill: ai-fundamentals
track: training-alignment
level: BR
status: verified
version-pin: "Python 3.12.14"
question-count: 10
updated: 2026-09-26
---

## ai-fundamentals-BR-01-training-budget-defense-q01

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q01
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: mcq
difficulty: 5
tags: [compute-optimal, inference-cost, overtraining]
source: https://arxiv.org/abs/2401.00448
last-verified: 2026-09-26
status: verified
```

### Stem

Fixed training budget; the model will serve about a billion requests a
year. You chose a model half the compute-optimal size, trained on more
tokens. A reviewer says "that wastes training compute". Which argument
best defends your choice?

### Options

- A) Smaller models always reach a lower training loss than larger ones
  at the same budget, so the plan wins on quality as well as cost
- B) Compute-optimal laws only hold for models above a certain size, so
  at this scale the recommended split does not apply at all
- C) Cost is training plus serving; the smaller model is cheaper per
  request, which at this volume outweighs a small loss gap
- D) Training on more tokens removes the need for any later fine-tuning,
  and the saved fine-tuning compute pays for the longer run

### Answer

C

### Why

Compute-optimal recipes minimize loss for *training* FLOPs only.
Sardana et al. note they "neglect to include the cost of inference" and
find that at "reasonably large inference demand (~1B requests)" teams
should "train models smaller and longer". Serving costs about 2N FLOPs
per token, so halving N halves every request. If demand were only a
small internal eval, the serving term would vanish and the
compute-optimal size would win again.

### Why not

- A) At fixed training compute, the compute-optimal size gives the
  lowest loss; the smaller model gives up a little loss.
- B) The laws were fit over a wide range of sizes; nothing exempts this
  one.
- D) Pretraining tokens do not replace task-specific tuning.

### Probe

The model will only ever answer 10,000 internal eval prompts. Does your
choice still hold?

## ai-fundamentals-BR-01-training-budget-defense-q02

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q02
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: what-breaks
difficulty: 5
tags: [data-constrained, repeated-data, scaling]
source: https://arxiv.org/abs/2305.16264
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks as the team repeats the corpus more and more?

### Scenario

A team has only 50B tokens of licensed domain text and 20× more compute
than a compute-optimal run on that data needs. To use the compute, they
plan to train a larger model on the same 50B tokens for 40 epochs.

### Options

- A) Early repeats cost almost nothing, but returns shrink with each
  epoch; far past a few epochs, extra compute buys almost no gain
- B) Loss improves exactly as if the 40 passes were 2T unique tokens,
  because the model sees every token in a new context each epoch
- C) Training diverges on the second epoch, because the optimizer cannot
  handle seeing the same batch of tokens more than once
- D) Nothing changes from epoch 1 onward, because a model learns all it
  can from a document the first time it reads it

### Answer

A

### Why

Muennighoff et al.: "training with up to 4 epochs of repeated data
yields negligible changes to loss compared to having unique data.
However, with more repetition, the value of adding compute eventually
decays to zero." The budget should shift toward more unique data or a
smaller model; a few epochs of repetition are close to free.

### Why not

- B) Repeated tokens are worth less than unique ones beyond a few
  epochs.
- C) Multi-epoch training is routine and stable.
- D) The first few repeats do help, nearly as much as fresh data.

### Probe

Could 4 epochs be the right answer here? What would you trade the rest
of the compute for?

## ai-fundamentals-BR-01-training-budget-defense-q03

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q03
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: predict-output
difficulty: 4
tags: [training-compute, inference-flops, plan-comparison]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
```

### Stem

Two plans at about the same budget. What prints for each: training
FLOPs, then inference FLOPs per token?

### Code

```python
plans = {"A": (7e9, 140e9), "B": (3e9, 330e9)}
for name, (n, d) in plans.items():
    print(name, f"{6 * n * d:.2e}", f"{2 * n:.0e}")
```

### Options

- A) `A 5.88e+21 1e+10` / `B 5.94e+21 1e+10`
- B) `A 1.96e+21 1e+10` / `B 1.98e+21 6e+09`
- C) `A 5.88e+21 4e+10` / `B 5.94e+21 2e+10`
- D) `A 5.88e+21 1e+10` / `B 5.94e+21 6e+09`

### Answer

D

### Why

Training is ≈6ND and inference ≈2N per token (Kaplan et al.), so both
plans cost the same to train while B is about 2.3× cheaper per generated
token. Which plan wins depends on how many tokens will be served and on
which reaches the target loss. With low serving volume, the plan nearer
compute-optimal (A) is the better use of the same FLOPs.

### Why not

- A) Gives B the same serving cost as A; inference scales with N.
- B) Uses 2ND for training, the forward-only count.
- C) Uses 6N per token for inference, as if serving ran a backward pass.

### Probe

Serving volume is small. Which plan do you pick, and what measurement
would change your mind?

## ai-fundamentals-BR-01-training-budget-defense-q04

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q04
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: what-breaks
difficulty: 5
tags: [lora, full-finetuning, continued-pretraining]
source: https://arxiv.org/abs/2405.09673
last-verified: 2026-09-26
status: verified
```

### Stem

Where does the LoRA plan fall short, compared with full fine-tuning?

### Scenario

To save GPU budget, a team adapts a general model to a new programming
domain with low-rank LoRA using about 20B tokens of continued
pretraining. They also need the model to keep its general chat skills.

### Options

- A) It matches full fine-tuning on the target domain and forgets just as
  much, so the only difference is the lower memory cost
- B) It learns the target domain less well than full fine-tuning, though
  it forgets less of what the base model could do before
- C) It fails to train at all, because LoRA cannot be used for continued
  pretraining on unlabeled text rather than instruction data
- D) It learns the domain better than full fine-tuning, because updating
  fewer parameters prevents overfitting to the new tokens

### Answer

B

### Why

Biderman et al.: "in the standard low-rank settings, LoRA substantially
underperforms full finetuning. Nevertheless, LoRA better maintains the
base model's performance on tasks outside the target domain." The choice
turns on the goal: maximum domain gain favors full fine-tuning; keeping
general skills favors LoRA.

### Why not

- A) The paper finds differences on both learning and forgetting.
- C) The paper runs LoRA on continued pretraining.
- D) The reported gap runs the other way on the target domain.

### Probe

The team cares more about general chat quality than domain peak score.
Does that flip the choice?

## ai-fundamentals-BR-01-training-budget-defense-q05

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q05
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: what-breaks
difficulty: 5
tags: [ppo, dpo, memory-budget]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks first when the team runs PPO-based RLHF on this cluster?

### Scenario

A team has a fixed, offline set of preference pairs and GPUs that can hold
two copies of their model at once. They plan PPO with a KL penalty to the
SFT model, following Ouyang et al.

### Options

- A) Nothing: PPO needs only the policy in memory, because the reward is
  read from the preference file instead of a model
- B) The preference data runs out, because PPO consumes each pair once
  and needs a new human label for every step
- C) The KL penalty goes negative, because an offline dataset gives no
  valid reference distribution to compare the policy against
- D) Memory: PPO keeps a policy, the SFT reference, a reward model and a
  value model; DPO needs only policy plus reference

### Answer

D

### Why

Ouyang et al. add "a per-token KL penalty from the SFT model" (a frozen
reference), score with a trained reward model, and initialize "the value
function ... from the RM": four models. DPO trains on the same pairs with
"only a simple classification loss" over policy and reference, and the
reference log-probs can even be precomputed offline, leaving one model
resident.

### Why not

- A) PPO needs a reward model to score fresh samples.
- B) PPO samples its own completions; the RM, not new labels, scores
  them.
- C) The SFT model is the reference; KL divergence is never negative.

### Probe

Later the team gets budget for fresh human labels every week. What does
PPO offer then that offline DPO does not?

## ai-fundamentals-BR-01-training-budget-defense-q06

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q06
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: order-steps
difficulty: 4
tags: [scaling-law-planning, de-risking]
source: https://arxiv.org/abs/2203.15556
last-verified: 2026-09-26
status: verified
```

### Stem

You must defend a single large training run to finance. Order the steps
that make the budget defensible before committing it.

### Steps

- A) Launch the full run with checkpoints and a loss-curve alarm against
  the prediction
- B) Train small models across several fixed FLOP budgets
- C) Fit how optimal size and tokens scale with compute, and pick N and D
  for the target budget
- D) Run a short pilot at the target size and compare early loss with
  the fitted prediction

### Answer

B, C, D, A

### Why

Hoffmann et al. derive the allocation from small IsoFLOP sweeps, then
extrapolate. A pilot at full size checks the extrapolation cheaply before
committing, and comparing the live loss curve with the prediction turns a
silent failure into an early alarm. Each step buys evidence before the
next, larger spend.

### Probe

The pilot's loss sits 5% above the prediction after 1% of the tokens. Do
you stop, and what do you check first?

## ai-fundamentals-BR-01-training-budget-defense-q07

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q07
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: predict-output
difficulty: 4
tags: [training-memory, adam-states, qlora]
source: https://arxiv.org/abs/1910.02054
last-verified: 2026-09-26
status: verified
```

### Stem

A 7B model: full fine-tuning with mixed-precision Adam vs a frozen 4-bit
base for QLoRA. What prints (GiB for model states, then for base
weights)?

### Code

```python
n = 7e9
full_ft = 16 * n                       # fp16 weights + grads, fp32 master + Adam m, v
qlora_base = n * 4 / 8                 # frozen 4-bit base weights
print(round(full_ft / 2**30, 1), round(qlora_base / 2**30, 1))
```

### Options

- A) `104.3 3.3`
- B) `13.0 3.3`
- C) `52.2 6.5`
- D) `104.3 13.0`

### Answer

A

### Why

Rajbhandari et al.: mixed-precision Adam needs "2Ψ + 2Ψ + KΨ = 16Ψ bytes",
with K = 12 for the FP32 master copy and two Adam moments. QLoRA keeps
the base frozen at 4 bits and trains only small adapters, so model
states drop by about 30×, before activations.

### Why not

- B) Counts only the FP16 weights for full fine-tuning.
- C) Uses 8 bytes per parameter, forgetting the FP32 copies.
- D) Counts the frozen base at 16 bits instead of 4.

### Probe

Activations for long sequences now dominate QLoRA memory. What would you
reach for next?

## ai-fundamentals-BR-01-training-budget-defense-q08

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q08
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: mcq
difficulty: 4
tags: [bfloat16, float16, training-stability]
source: https://arxiv.org/abs/1905.12322
last-verified: 2026-09-26
status: verified
```

### Stem

You chose bfloat16 over FP16 for a long pretraining run. A colleague
argues FP16 is 8× more precise. Which argument best defends bfloat16?

### Options

- A) bfloat16 is also more precise than FP16 for values near 1.0, so the
  colleague has the precision comparison backwards
- B) bfloat16 keeps FP32's range, so no loss-scale tuning or overflow
  babysitting; FP32 master weights cover precision
- C) bfloat16 halves memory compared with FP16, which lets the run use a
  much larger batch without adding any more hardware
- D) bfloat16 needs no FP32 copies anywhere in training, so the whole run
  is simpler and all optimizer state is 16-bit as well

### Answer

B

### Why

Kalamkar et al.: keeping FP32's range means "no hyper-parameter tuning is
required for convergence", while FP16 "requires tuning an additional
hyper-parameter for loss scaling". The precision gap matters mostly for
accumulation and updates, which mixed-precision recipes keep in FP32.
On hardware without fast bfloat16, the trade could flip to FP16 with a
gradient scaler.

### Why not

- A) FP16 has more mantissa bits; bfloat16 is coarser.
- C) Both formats are 16 bits.
- D) Master weights and optimizer state usually stay FP32.

### Probe

The target accelerator has no fast bfloat16 path. What do you run, and
what must you add?

## ai-fundamentals-BR-01-training-budget-defense-q09

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q09
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: what-breaks
difficulty: 5
tags: [data-limited, overfitting-penalty, scaling]
source: https://arxiv.org/abs/2001.08361
last-verified: 2026-09-26
status: verified
```

### Stem

What goes wrong as the model grows?

### Scenario

A team has a fixed dataset they cannot grow. Each quarter they train a
model 8× larger than the last on the same data and expect loss to keep
falling at the rate the size-only scaling law predicts.

### Options

- A) Loss falls faster than predicted, because a larger model extracts
  more from the same data and data size never limits it
- B) Loss stays flat from the first increase, because model size stops
  mattering as soon as the dataset is held fixed at all
- C) Gains fall short of the size-only law and flatten: without more
  data, bigger models hit an overfitting penalty
- D) Loss rises immediately, because any larger model trained on the same
  data memorizes it and performs worse on held-out text

### Answer

C

### Why

Kaplan et al.: performance "enters a regime of diminishing returns if
either N or D is held fixed while the other increases", with a penalty
depending on `N^0.74/D`, so "every time we increase the model size 8x, we
only need to increase the data by roughly 5x to avoid a penalty". Held
fixed, data becomes the bottleneck.

### Why not

- A) Sample efficiency does not remove the data constraint.
- B) Early size increases still help; returns diminish gradually.
- D) The failure is diminishing gains, not an immediate reversal.

### Probe

The team can get 2× more data per quarter. How big should the next model
be?

## ai-fundamentals-BR-01-training-budget-defense-q10

```yaml
id: ai-fundamentals-BR-01-training-budget-defense-q10
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-01-training-budget-defense
format: predict-output
difficulty: 4
tags: [compute-optimal, tokens-per-parameter]
source: https://arxiv.org/abs/2203.15556
last-verified: 2026-09-26
status: verified
```

### Stem

Budget `C = 1.2×10²¹` FLOPs, using `C ≈ 6ND` and about 20 tokens per
parameter (Hoffmann et al.'s estimates pair 1B parameters with 20.2B
tokens). What size and token count print?

### Code

```python
import math
C = 1.2e21
n_opt = math.sqrt(C / (6 * 20))        # C = 6ND with D = 20N
print(f"{n_opt:.2e}", f"{20 * n_opt:.2e}")
```

### Options

- A) `3.16e+09 6.32e+10`
- B) `1.00e+10 2.00e+11`
- C) `6.32e+10 3.16e+09`
- D) `2.00e+11 1.00e+10`

### Answer

A

### Why

Substituting D = 20N gives C = 120N², so N = √(C/120) ≈ 3.2B parameters
and D ≈ 63B tokens. It is a starting point: the 20:1 ratio comes from
the paper's fits, and serving volume or data limits can move the choice
away from it.

### Why not

- B) Uses 2 tokens per parameter instead of 20 (N = √(C/12)).
- C) Swaps parameters and tokens.
- D) Swaps them and also uses 2 tokens per parameter.

### Probe

Serving demand is huge and unique data caps at 40B tokens. Which way do
N and D move from this starting point?
