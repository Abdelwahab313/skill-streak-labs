---
lesson: ai-fundamentals-L1-04-next-token-prediction
title: How an LLM writes: next-token prediction
skill: ai-fundamentals
track: inference
level: L1
status: verified
version-pin: "PyTorch 2.14.0 (CPU), NumPy 2.5.3"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L1-04-next-token-prediction-q01

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q01
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: mcq
difficulty: 1
tags: [next-token, probability-distribution]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

At each generation step, what does a decoder-only language model output?

### Options

- A) The complete answer to the prompt, which is then streamed to the user
  a few characters at a time for display
- B) The single correct next word, retrieved from the training document
  that best matches the prompt so far
- C) A probability for every token in its vocabulary, describing how likely
  each one is to come next
- D) A yes/no confidence flag saying whether the answer so far is true,
  which decides whether generation continues

### Answer

C

### Why

The final layer produces one score (logit) per vocabulary entry, and a
softmax turns them into "predicted next-token probabilities" (Transformer
paper, section 3.4). A decoding rule (greedy, sampling) then picks one
token from that distribution.

### Why not

- A) Streaming shows tokens as they are produced one by one; the full
  answer does not exist in advance.
- B) The "model retrieves text from its training data" misconception;
  there is no document store, only a distribution.
- D) The model has no built-in truth signal; it only scores continuations.

## ai-fundamentals-L1-04-next-token-prediction-q02

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q02
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: predict-output
difficulty: 2
tags: [softmax, logits, probabilities]
source: https://cs231n.github.io/linear-classify/
last-verified: 2026-09-26
status: verified
```

### Stem

Three candidate tokens have logits `2.0`, `1.0` and `0.1`. What does this
softmax print?

### Code

```python
import numpy as np
z = np.array([2.0, 1.0, 0.1])
p = np.exp(z) / np.exp(z).sum()
print(np.round(p, 3))
```

### Options

- A) `[0.645 0.323 0.032]`
- B) `[1. 0. 0.]`
- C) `[2.  1.  0.1]`
- D) `[0.659 0.242 0.099]`

### Answer

D

### Why

Softmax exponentiates each score and divides by the sum, so outputs are
positive and add to 1. Exponentiation stretches gaps: a logit lead of 1.0
makes the first token about e ≈ 2.7 times as likely as the second.

### Why not

- A) Divides the raw logits by their sum (linear normalization), which
  ignores the exponent and breaks for negative logits.
- B) That is argmax as a one-hot vector; softmax keeps probability on every
  token.
- C) The unchanged logits; they are scores, not probabilities, and do not
  sum to 1.

## ai-fundamentals-L1-04-next-token-prediction-q03

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q03
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: mcq
difficulty: 1
tags: [autoregressive, generation-loop]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

GPT-style models are "autoregressive". What does that mean for how they
write a 50-token reply?

### Options

- A) They run 50 times, each time appending the token they just chose to
  the input before predicting the next
- B) They predict all 50 tokens in one parallel step, then sort those
  tokens into the most grammatical order
- C) They write a rough full draft first, then revise it in several passes
  until the reply stops changing
- D) They pick the reply's final token first and then work backwards to
  choose each earlier token in turn

### Answer

A

### Why

Autoregressive means each output is conditioned on the previous outputs:
the chosen token is appended and the model runs again. That is why replies
stream token by token and why a bad early token can derail everything
after it.

### Why not

- B) Training scores all positions in parallel, but generation must be
  sequential because each token depends on the ones before.
- C) Describes iterative-refinement decoders (e.g. diffusion-style text
  models), not GPT-style decoding.
- D) Decoding runs left to right; nothing is generated in reverse.

## ai-fundamentals-L1-04-next-token-prediction-q04

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q04
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: predict-output
difficulty: 1
tags: [greedy-decoding, eos, generation-loop]
source: https://huggingface.co/docs/transformers/main/en/generation_strategies
last-verified: 2026-09-26
status: verified
```

### Stem

A toy "model" gives next-token probabilities for the last token only. What
does this greedy generation loop print?

### Code

```python
probs = {"the": {"cat": 0.6, "dog": 0.4}, "cat": {"sat": 0.7, "ran": 0.3},
         "sat": {"down": 0.9, "<eos>": 0.1}, "down": {"<eos>": 1.0}}
tokens = ["the"]
while tokens[-1] != "<eos>":
    nxt = probs[tokens[-1]]
    tokens.append(max(nxt, key=nxt.get))
print(" ".join(tokens))
```

### Answer

`the cat sat down <eos>`

### Why

Greedy search "selects the next most likely token at each step" (HF
docs): `cat` (0.6), `sat` (0.7), `down` (0.9), then `<eos>` (1.0), which
ends the loop. Real models condition on the whole prefix, but the loop
shape (predict, pick, append, stop at end-of-sequence) is the same.

## ai-fundamentals-L1-04-next-token-prediction-q05

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q05
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: fill-blank
difficulty: 1
tags: [softmax, normalization]
source: https://cs231n.github.io/linear-classify/
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so `p` is a valid probability distribution over the three
tokens.

### Code

```python
import numpy as np
z = np.array([2.0, 1.0, 0.1])
p = np.exp(z) / np.exp(z).____()
print(round(p.sum(), 6))
```

### Answer

`sum`

### Why

Softmax divides each exponentiated score by the sum of all of them
(`e^{z_j} / Σ_k e^{z_k}`), so the outputs add to 1: the run prints `1.0`.
Without the division the values are positive but not probabilities.

## ai-fundamentals-L1-04-next-token-prediction-q06

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q06
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: mcq
difficulty: 2
tags: [eos, stopping, max-new-tokens]
source: https://huggingface.co/docs/transformers/main/en/main_classes/text_generation
last-verified: 2026-09-26
status: verified
```

### Stem

What makes an LLM stop generating a reply?

### Options

- A) It stops once it has answered the question, which it detects by
  checking the reply against the facts it knows
- B) It emits a special end-of-sequence token, or the caller's limit on
  new tokens is reached
- C) It stops when the probability of every remaining token drops to zero,
  meaning nothing else could follow
- D) It stops after a fixed number of sentences that is set during
  training and cannot be changed at run time

### Answer

B

### Why

Generation is a loop the caller controls. It ends when the model picks the
end-of-sequence token (`eos_token_id` in Hugging Face's
`GenerationConfig`) or when `max_new_tokens` is hit, which is why a reply
can be cut off mid-sentence.

### Why not

- A) The model has no separate "answered" check; stopping is just another
  predicted token.
- C) Softmax gives every token a nonzero probability; the distribution
  never empties.
- D) Length is limited in tokens by the caller, not sentences fixed at
  training time.

## ai-fundamentals-L1-04-next-token-prediction-q07

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q07
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: what-breaks
difficulty: 2
tags: [context-window, truncation, memory]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

What happens when the user later asks for the name given in the first
message?

### Scenario

A chat app sends the whole conversation to the model on every turn. Once
the conversation exceeds the model's context window, the app drops the
oldest messages. The user's name was stated only in the first message,
which has now been dropped.

### Options

- A) The model still answers correctly, because it learned the name
  during the earlier turns and stored it in its weights
- B) The model still answers correctly, because the provider keeps a
  per-user memory database that the model searches automatically
- C) The model cannot see the name anymore, so it can only guess or say
  it does not know
- D) The request is rejected, because the model refuses any prompt whose
  history has been shortened by the app

### Answer

C

### Why

The model only sees the tokens in its current input; the GPT-3 paper
describes a fixed "context window of nctx = 2048 tokens" for that model.
Earlier turns are not learned into the weights during a chat, so a dropped
message is simply gone for that request.

### Why not

- A) Inference does not update weights; nothing from the chat is learned.
- B) Memory features exist only if an application builds them; the model
  itself has no hidden store.
- D) A shortened history is just a shorter input; the model processes it
  normally.

## ai-fundamentals-L1-04-next-token-prediction-q08

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q08
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: predict-output
difficulty: 2
tags: [logits, vocabulary, lm-head]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Linear.html
last-verified: 2026-09-26
status: verified
```

### Stem

The last layer maps each position's 64-dim hidden vector to a score per
vocabulary entry (50,257 entries). What shape is printed for a 5-token
input?

### Code

```python
import torch, torch.nn as nn
torch.manual_seed(0)
lm_head = nn.Linear(64, 50257)
hidden = torch.randn(5, 64)        # one vector per input token
print(lm_head(hidden).shape)
```

### Options

- A) `torch.Size([5, 50257])`
- B) `torch.Size([50257])`
- C) `torch.Size([5, 64])`
- D) `torch.Size([1, 50257])`

### Answer

A

### Why

The output head scores the whole vocabulary at every position: 5 rows of
50,257 logits. For generation only the last row matters (the prediction for
the token after the prompt); in training every row is used as a
next-token prediction.

### Why not

- B) Assumes one distribution for the whole input; there is one per
  position.
- C) The hidden-state shape before the output head.
- D) Assumes the model already reduced to the last position; the head
  itself keeps all 5.

## ai-fundamentals-L1-04-next-token-prediction-q09

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q09
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: debug-snippet
difficulty: 2
tags: [generation-loop, autoregressive]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

Using the toy `probs` table from before, this loop prints
`['cat', 'cat', 'cat']`. What is the bug?

### Code

```python
probs = {"the": {"cat": 0.6, "dog": 0.4}, "cat": {"sat": 0.7, "ran": 0.3},
         "sat": {"down": 0.9, "<eos>": 0.1}, "down": {"<eos>": 1.0}}
prompt = ["the"]
out = []
for _ in range(3):
    nxt = probs[prompt[-1]]
    out.append(max(nxt, key=nxt.get))
print(out)
```

### Options

- A) `max` with `key=nxt.get` returns the highest probability instead of
  the token, so the same value repeats every time
- B) The table holds too few tokens, so greedy decoding falls back to
  repeating the first prediction once it runs out
- C) Greedy decoding always repeats itself; switching to sampling is the
  only way to get past the first predicted token
- D) Each chosen token goes into `out` but never into the model's input,
  so every step predicts from the same prompt

### Answer

D

### Why

Autoregressive generation feeds each chosen token back as input. Here the
lookup always uses `prompt[-1]` (`"the"`), so every step makes the same
prediction. Appending to the sequence the model reads, as in
`tokens.append(...)`, gives `cat`, `sat`, `down`.

### Why not

- A) `max(d, key=d.get)` returns the *key* with the largest value, which is
  why `cat` (a token) is printed.
- B) The table has entries for `cat` and `sat`; they are never looked up.
- C) Greedy decoding can loop on real models over long outputs, but this
  repetition comes from the missing feedback, not from greedy choice.

## ai-fundamentals-L1-04-next-token-prediction-q10

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q10
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: mcq
difficulty: 2
tags: [sampling, nondeterminism]
source: https://huggingface.co/docs/transformers/main/en/generation_strategies
last-verified: 2026-09-26
status: verified
```

### Stem

The same prompt sent twice to a chat model returns two different replies.
What is the usual cause?

### Options

- A) The model is retrained between the two requests on whatever other
  users typed in the meantime
- B) The next token is sampled from the probability distribution, so
  different tokens can be drawn each time
- C) The model re-initializes its weights randomly for each request, then
  warms up quickly on the prompt
- D) The model searches the web for each request and the results it
  finds changed between the two calls

### Answer

B

### Why

With sampling, "every token with a non-zero probability has a chance to be
selected" (HF generation docs), so two runs can diverge at the first
differing draw and continue differently from there. Greedy decoding avoids
this particular source of variation.

### Why not

- A) Deployed weights are fixed between requests; training is a separate,
  offline process.
- C) Random weights would produce gibberish; inference uses the same
  trained weights every time.
- D) A bare model has no web access; any browsing is an application
  feature, not the source of this variation.

## ai-fundamentals-L1-04-next-token-prediction-q11

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q11
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: mcq
difficulty: 2
tags: [pretraining, language-modeling, self-supervised]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

A base model like GPT-3 was pretrained on a large text corpus. What task
was it trained on?

### Options

- A) Answering a curated list of questions, each written together with
  its correct answer by paid human experts
- B) Ranking pairs of candidate replies by which one a human reader would
  prefer to receive from a helpful assistant
- C) Predicting the next token of ordinary text, using the text itself as
  the target, with no human-written labels
- D) Classifying every document by its topic, so the model learns to
  route each question to the right domain

### Answer

C

### Why

GPT-3 is "an autoregressive language model": trained to predict each next
token of its corpus. The targets are just the following tokens of the text,
so no labeling is needed, which is what lets pretraining scale to web-sized
data.

### Why not

- A) Curated question-answer demonstrations belong to supervised
  fine-tuning, a later stage.
- B) Preference rankings train a reward model in RLHF, also a later stage.
- D) Topic classification is a separate supervised task, not the
  pretraining objective.

## ai-fundamentals-L1-04-next-token-prediction-q12

```yaml
id: ai-fundamentals-L1-04-next-token-prediction-q12
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-04-next-token-prediction
format: predict-output
difficulty: 1
tags: [softmax, logits, uniform]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.softmax.html
last-verified: 2026-09-26
status: verified
```

### Stem

Three tokens have the same logit. What does this print?

### Code

```python
import torch
print(torch.softmax(torch.tensor([3.0, 3.0, 3.0]), dim=0))
```

### Answer

`tensor([0.3333, 0.3333, 0.3333])`

### Why

Softmax depends only on differences between logits: equal scores give
equal probabilities, whatever the shared value. The model is maximally
unsure among these three tokens, and any decoding rule has to break the
tie.
