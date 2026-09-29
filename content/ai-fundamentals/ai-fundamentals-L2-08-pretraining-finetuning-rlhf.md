---
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
title: Pretraining, fine-tuning & RLHF
skill: ai-fundamentals
track: training-alignment
level: L2
status: verified
version-pin: "PyTorch 2.14.0 (CPU)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q01

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q01
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: mcq
difficulty: 2
tags: [pretraining, self-supervised, data]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

What makes language-model pretraining able to use web-scale text?

### Options

- A) Annotators label a sample of the web with correct answers, and the
  model generalizes from that labeled sample to everything else
- B) The targets are the text's own next tokens, so any raw text becomes
  training data without anyone labeling it
- C) The corpus is filtered down to question-answer pairs, which are
  plentiful enough on the web to cover every task
- D) The model is rewarded by human raters for each document it reads,
  which scales with the size of the rating team

### Answer

B

### Why

GPT-3 is "an autoregressive language model": trained to predict each next
token of its corpus (in its case, filtered Common Crawl among other
sources). Because the label is just the next token, the supply of training
examples is the supply of text.

### Why not

- A) Human labeling cannot scale to hundreds of billions of tokens; that
  is why the objective avoids it.
- C) Pretraining uses ordinary text of all kinds, not just Q&A pairs.
- D) Human ratings belong to the much smaller RLHF stage.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q02

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q02
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: predict-output
difficulty: 2
tags: [next-token, input-target-shift]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

A training sequence of 4 token ids is turned into inputs and next-token
targets. What does this print?

### Code

```python
ids = [5, 9, 2, 7]
print(ids[:-1], ids[1:])
```

### Options

- A) `[5, 9, 2, 7] [5, 9, 2, 7]`
- B) `[9, 2, 7] [5, 9, 2]`
- C) `[5, 9, 2] [5, 9, 2]`
- D) `[5, 9, 2] [9, 2, 7]`

### Answer

D

### Why

Each position's target is the token that follows it: after `5` comes `9`,
after `9` comes `2`, and so on. One sequence of length n yields n − 1
training examples at once, all scored in parallel under the causal mask.

### Why not

- A) Targets equal to inputs teach the model to copy, not predict.
- B) Shifts the wrong way: it would predict each token from the one after
  it.
- C) Same slice twice; again a copy task.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q03

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q03
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: fill-blank
difficulty: 2
tags: [next-token, targets]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so each input position is paired with the next token.

### Code

```python
import torch
ids = torch.tensor([[5, 9, 2, 7]])
inputs, targets = ids[:, :-1], ids[:, ____:]
print(inputs.tolist(), targets.tolist())
```

### Answer

`1`

### Why

`ids[:, 1:]` drops the first token, so `targets[t]` is `inputs[t+1]`'s
token; the run prints `[[5, 9, 2]] [[9, 2, 7]]`. This one-position shift is
the entire labeling step of language-model pretraining.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q04

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q04
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: debug-snippet
difficulty: 3
tags: [next-token, label-shift, training-bug]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

On purely random token data, this language-model training loop reaches a
loss of `0.001`. Why is that a red flag, and what is the bug?

### Code

```python
import torch, torch.nn as nn, torch.nn.functional as F
torch.manual_seed(0)
ids = torch.randint(0, 50, (64, 16))                      # random token data
model = nn.Sequential(nn.Embedding(50, 32), nn.Linear(32, 50))
opt = torch.optim.Adam(model.parameters(), lr=0.01)
for _ in range(300):
    logits, targets = model(ids), ids
    loss = F.cross_entropy(logits.reshape(-1, 50), targets.reshape(-1))
    opt.zero_grad(); loss.backward(); opt.step()
print(round(loss.item(), 3))
```

### Options

- A) The learning rate is too high, so Adam overshoots into a region where
  the loss reads as zero even though the model has not learned anything
- B) The model is too small to overfit random data, so a near-zero loss
  here can only mean the loss is computed on the wrong device
- C) The targets are the inputs themselves, so the model learns to copy
  its current token; targets must be shifted by one position
- D) `cross_entropy` needs probabilities rather than raw logits, and
  feeding it logits makes the reported loss collapse toward zero

### Answer

C

### Why

Random tokens are unpredictable, so a near-zero next-token loss is
impossible; this loss measures copying. With `model(ids[:, :-1])` against
`ids[:, 1:]`, the same run ends at `2.742`. The shift is what turns text
into a prediction task.

### Why not

- A) A learning rate problem shows up as a high or unstable loss, not a
  suspiciously perfect one.
- B) Device placement does not change the loss value; the copying task is
  simply trivial.
- D) `cross_entropy` expects raw logits, which is what it is given.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q05

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q05
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: mcq
difficulty: 2
tags: [supervised-fine-tuning, demonstrations, instructgpt]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

In the InstructGPT recipe, what is the supervised fine-tuning (SFT) step
trained on?

### Options

- A) Prompts paired with human-written demonstrations of the desired
  response, trained with the ordinary next-token loss
- B) Human rankings of several model outputs per prompt, trained with a
  pairwise loss that scores the preferred output higher
- C) The model's own sampled replies, trained with reinforcement learning
  against a learned reward signal from a reward model
- D) A fresh crawl of web text, trained with the same next-token objective
  as pretraining but at a smaller learning rate

### Answer

A

### Why

Step 1 of InstructGPT: "Collect demonstration data, and train a supervised
policy", fine-tuning GPT-3 "on our labeler demonstrations using supervised
learning". It teaches the response format and behavior by example.

### Why not

- B) Rankings train the reward model, step 2.
- C) RL against the reward model is step 3 (PPO).
- D) More web text is continued pretraining, not instruction tuning.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q06

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q06
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: predict-output
difficulty: 3
tags: [loss-masking, ignore-index, sft]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.CrossEntropyLoss.html
last-verified: 2026-09-26
status: verified
```

### Stem

During SFT the two prompt positions get label `-100`. What does this print?

### Code

```python
import torch, torch.nn.functional as F
torch.manual_seed(0)
logits = torch.randn(4, 10)
labels = torch.tensor([-100, -100, 3, 1])      # prompt positions masked
full = F.cross_entropy(logits, labels)
resp = F.cross_entropy(logits[2:], labels[2:])
print(torch.allclose(full, resp))
```

### Answer

`True`

### Why

`ignore_index` defaults to `-100`, a target value that "is ignored and
does not contribute to the input gradient", and the mean is "averaged over
non-ignored targets". So
the loss covers only the response tokens: the model is trained to write
answers, not to reproduce prompts.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q07

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q07
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: mcq
difficulty: 2
tags: [reward-model, human-preferences, rankings]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

How do InstructGPT's labelers provide the training data for the reward
model?

### Options

- A) They write an ideal answer for each prompt, and the reward model
  learns to score answers by their similarity to it
- B) They give each output an absolute quality score from 1 to 10, and the
  reward model regresses directly on those raw scores
- C) They rank several model outputs for the same prompt, and every pair
  from that ranking becomes a comparison to learn from
- D) They flag outputs containing factual errors, and the reward model
  learns to detect errors from those flagged outputs

### Answer

C

### Why

Labelers see "anywhere between K = 4 and K = 9 responses to rank", which
yields K-choose-2 comparisons per prompt. Relative judgments are easier
for people to make consistently than absolute scores.

### Why not

- A) Written answers are the SFT demonstration data, a different dataset.
- B) The paper trains on comparisons, not absolute ratings.
- D) Rankings capture overall preference, not a factual-error flag.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q08

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q08
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: predict-output
difficulty: 3
tags: [reward-model, pairwise-loss, bradley-terry]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

The reward model scores the preferred reply 2.0 and the rejected one 0.0.
What is the pairwise loss for this comparison?

### Code

```python
import torch, torch.nn.functional as F
r_chosen, r_rejected = torch.tensor(2.0), torch.tensor(0.0)
print(round((-F.logsigmoid(r_chosen - r_rejected)).item(), 4))
```

### Options

- A) `2.1269`
- B) `0.1269`
- C) `0.8808`
- D) `2.0`

### Answer

B

### Why

InstructGPT's loss is `−log σ(r(x, y_w) − r(x, y_l))`: only the reward
*difference* matters. σ(2) = 0.8808, so the loss is −ln 0.8808 ≈ 0.1269;
it shrinks toward 0 as the preferred reply's margin grows.

### Why not

- A) The loss with the pair swapped (`σ(0 − 2)`), i.e. if the rejected
  reply had been preferred.
- C) σ(2), the modeled probability that the chosen reply wins, before the
  negative log.
- D) The raw reward margin, not a loss.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q09

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q09
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: what-breaks
difficulty: 3
tags: [kl-penalty, reward-hacking, ppo]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-26
status: verified
```

### Stem

What happens as RL training continues without the penalty?

### Scenario

An RLHF run maximizes a learned reward model's score with PPO. To "let it
learn faster", an engineer removes the per-token KL penalty that kept the
policy close to the SFT model.

### Options

- A) Quality keeps improving steadily, because the reward model is an
  exact stand-in for human preference on every reply
- B) Training stops early, because PPO cannot compute a policy update
  unless a KL term is present in the objective
- C) The policy snaps back to the pretrained base model, because without
  the penalty the SFT behavior is no longer anchored
- D) The policy drifts toward outputs that exploit the reward model's
  flaws: high scores that humans would not prefer

### Answer

D

### Why

The reward model is only an approximation fit on limited comparisons.
InstructGPT adds "a per-token KL penalty from the SFT model at each token
to mitigate overoptimization of the reward model". Without it, the policy
can wander wherever the proxy is wrong and exploit it.

### Why not

- A) The reward model is a learned proxy with errors, which is exactly
  what optimization pressure finds.
- B) PPO works without a KL term; the penalty is a design choice, not a
  requirement.
- C) Removing the anchor lets the policy move *further* from SFT, not
  back toward the base model.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q10

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q10
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: mcq
difficulty: 3
tags: [dpo, preference-tuning]
source: https://arxiv.org/abs/2305.18290
last-verified: 2026-09-26
status: verified
```

### Stem

What does Direct Preference Optimization (DPO) remove from the RLHF
pipeline?

### Options

- A) The separate reward model and the RL loop: it trains the policy on
  preference pairs with a classification-style loss
- B) The preference data: it aligns the model using only human-written
  demonstrations and the ordinary next-token loss
- C) The reference model: it optimizes preferences without any constraint
  that keeps the policy close to where it started
- D) The pretraining stage: it aligns a randomly initialized model on
  preference pairs, which is cheaper than pretraining

### Answer

A

### Why

Rafailov et al. solve "the standard RLHF problem with only a simple
classification loss", "eliminating the need for sampling from the LM
during fine-tuning". The reward model becomes implicit in the policy, so
no reward model is trained and no PPO loop runs.

### Why not

- B) DPO still needs preference pairs; demonstrations alone are SFT.
- C) DPO keeps a reference policy in its loss; that is how it stays close
  to the starting model.
- D) DPO fine-tunes an existing (pretrained, usually SFT) model.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q11

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q11
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: mcq
difficulty: 2
tags: [in-context-learning, few-shot, fine-tuning]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A teammate says "putting five examples in the prompt fine-tunes the model
for our task". What is correct?

### Options

- A) The examples are applied as a small fine-tuning step before the reply
  is generated, then rolled back once the reply is done
- B) The examples update the weights permanently, which is why the
  provider limits how many examples a prompt may contain
- C) The examples are stored in a cache and applied to later requests from
  the same user, so the effect builds up over time
- D) The examples only condition this one request; few-shot prompting
  makes no gradient updates, so the weights stay the same

### Answer

D

### Why

GPT-3 performs few-shot tasks "without any gradient updates or
fine-tuning, with tasks and few-shot demonstrations specified purely via
text interaction". In-context learning lasts exactly as long as the
examples are in the context window.

### Why not

- A) No temporary training step happens; it is one ordinary forward pass
  per token.
- B) Weights never change at inference; the limit is the context window.
- C) Nothing carries over between requests unless an application resends
  the examples.

## ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q12

```yaml
id: ai-fundamentals-L2-08-pretraining-finetuning-rlhf-q12
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-08-pretraining-finetuning-rlhf
format: what-breaks
difficulty: 3
tags: [alignment-tax, regressions, ppo-ptx]
source: https://arxiv.org/abs/2203.02155
last-verified: 2026-09-29
status: verified
```

### Stem

What does the InstructGPT paper report can happen to scores on standard
public NLP benchmarks after this kind of tuning?

### Scenario

A team runs RLHF (PPO against a reward model) on their instruction-tuned
model. Human raters prefer the new model's replies on the team's own
prompts.

### Options

- A) They rise on every benchmark, because better human preference scores
  always carry over to academic tasks
- B) They are unchanged, because RLHF only alters the style of replies and
  never touches the underlying capabilities
- C) Some regress, an "alignment tax"; mixing in pretraining gradients
  (PPO-ptx) reduced those regressions
- D) They collapse to chance, because RL training overwrites all the
  knowledge learned during pretraining

### Answer

C

### Why

InstructGPT observed "performance regressions on public NLP datasets" and
calls it "an example of an 'alignment tax'". Their PPO-ptx variant mixes
pretraining gradients into PPO to "greatly reduce" those regressions
"without compromising labeler preference scores"; some (DROP, SQuADv2,
translation) remained.

### Why not

- A) Preference gains on one distribution do not guarantee gains
  elsewhere; the paper measured losses.
- B) RLHF updates the weights, so capabilities can shift.
- D) The regressions were modest ("minimal" in the abstract), not a
  collapse.
