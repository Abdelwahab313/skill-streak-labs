---
lesson: ai-fundamentals-L1-05-llm-limits-basics
title: What LLMs get wrong
skill: ai-fundamentals
track: evaluation-reliability
level: L1
status: verified
version-pin: "PyTorch 2.14.0 (CPU), NumPy 2.5.3"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L1-05-llm-limits-basics-q01

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q01
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: mcq
difficulty: 1
tags: [hallucination, definition]
source: https://arxiv.org/abs/2202.03629
last-verified: 2026-09-26
status: verified
```

### Stem

In NLP, what does it mean when a model "hallucinates"?

### Options

- A) It generates fluent content that is nonsensical or unfaithful to its
  source, stated as confidently as correct content
- B) It crashes partway through generation and returns a random string of
  tokens instead of any answer to the user's request
- C) It refuses to answer a harmless request because a safety filter
  wrongly classified the request as harmful
- D) It repeats the user's prompt back word for word instead of producing
  a continuation, due to a decoding bug

### Answer

A

### Why

The hallucination survey (Ji et al.) gives the standard definition:
"generated content that is nonsensical or unfaithful to the provided
source content". The danger is that it reads exactly like correct output;
nothing in the text flags it.

### Why not

- B) A crash or garbage output is an obvious failure; hallucinations are
  plausible and well-formed.
- C) That is an over-refusal, a different failure mode.
- D) Echoing the prompt is a degenerate decoding behavior, not an
  unfaithful claim.

## ai-fundamentals-L1-05-llm-limits-basics-q02

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q02
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: mcq
difficulty: 2
tags: [hallucination, causes, guessing]
source: https://arxiv.org/abs/2509.04664
last-verified: 2026-09-26
status: verified
```

### Stem

Why can a language model state a wrong fact with no sign of doubt?

### Options

- A) It looks facts up in an internal database, and some of the records
  in that database were entered incorrectly
- B) It deliberately invents answers when a question looks like a test,
  in order to hide gaps in its knowledge
- C) It produces likely-sounding text, and training and grading reward a
  confident guess over saying it is unsure
- D) It copies the most recent web page it read during training, even
  when that page contradicts older pages

### Answer

C

### Why

"Why Language Models Hallucinate" (arXiv 2509.04664) argues that models "guess
when uncertain" because "training and evaluation procedures reward
guessing over acknowledging uncertainty". Generation picks plausible
tokens; there is no separate truth check to make it hedge.

### Why not

- A) The "model is a database" misconception; knowledge is spread across
  weights, with no records to look up or correct.
- B) Imputes intent; the behavior comes from statistical training
  pressure, not a decision to deceive.
- D) Models do not store or replay pages by recency; they learn a
  distribution over all training text.

## ai-fundamentals-L1-05-llm-limits-basics-q03

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q03
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: fill-blank
difficulty: 1
tags: [greedy-decoding, probability-vs-truth]
source: https://huggingface.co/docs/transformers/main/en/generation_strategies
last-verified: 2026-09-26
status: verified
```

### Stem

Suppose the correct answer is `Canberra` but the model's next-token
probabilities are shown below. Fill the blank to pick the answer greedily
(the most likely token).

### Code

```python
import torch
vocab = ["Sydney", "Canberra", "Melbourne"]
probs = torch.tensor([0.55, 0.40, 0.05])
print(vocab[torch.____(probs)])
```

### Answer

`argmax`

### Why

Greedy decoding takes the highest-probability token, which prints
`Sydney`. The model's probabilities reflect patterns in its training text,
not truth, so the most probable answer can still be the wrong one.

## ai-fundamentals-L1-05-llm-limits-basics-q04

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q04
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: mcq
difficulty: 1
tags: [knowledge-cutoff, training-data]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

A model's training text was collected up to a fixed date. You ask it
about an event from after that date. What does the model have to go on?

### Options

- A) Live search results, because models check the web automatically
  whenever a question mentions a date after their training
- B) Updates from other users' chats, because each conversation teaches
  the model about recent events as they happen
- C) A built-in news feed, because providers stream new articles into the
  model's weights continuously after release
- D) Nothing about the event itself, so it may say it does not know or
  produce a plausible-sounding but invented answer

### Answer

D

### Why

A model knows only what its training data contained; GPT-3's data, for
example, was built from Common Crawl shards "covering 2016 to 2019". Later
events are absent from the weights, and the model can still generate
fluent text about them.

### Why not

- A) Web access is an application feature some products add; the model
  itself cannot browse.
- B) Inference does not update weights, so chats teach the model nothing.
- C) Weights change only through a new training run, not a live feed.

## ai-fundamentals-L1-05-llm-limits-basics-q05

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q05
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: predict-output
difficulty: 2
tags: [sampling, unlikely-tokens]
source: https://docs.pytorch.org/docs/2.14/generated/torch.multinomial.html
last-verified: 2026-09-26
status: verified
```

### Stem

A model gives the right answer 90% probability and a wrong one 10%. The
answer is sampled 1,000 times. What does this print?

### Code

```python
import torch
torch.manual_seed(0)
p = torch.tensor([0.9, 0.1])          # [right answer, wrong answer]
draws = torch.multinomial(p, 1000, replacement=True)
print((draws == 1).sum().item())
```

### Options

- A) `0`
- B) `110`
- C) `500`
- D) `900`

### Answer

B

### Why

Sampling draws each index in proportion to its probability, so the 10%
wrong answer comes up about one time in ten (110 of 1,000 in this seeded
run). A model that is "usually right" still produces the wrong answer
regularly when sampled.

### Why not

- A) Assumes the most likely token is always chosen; that is greedy
  decoding, not sampling.
- C) Treats the two outcomes as a fair coin flip, ignoring the weights.
- D) Counts the right-answer draws instead of the wrong ones.

## ai-fundamentals-L1-05-llm-limits-basics-q06

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q06
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: what-breaks
difficulty: 2
tags: [temperature, determinism, hallucination]
source: https://huggingface.co/docs/transformers/main/en/generation_strategies
last-verified: 2026-09-26
status: verified
```

### Stem

A team switches to greedy decoding (temperature 0) to eliminate
hallucinations. What do they get?

### Scenario

The model sometimes answers a product question with an invented feature.
The team reruns their test prompts with greedy decoding, which always picks
the most likely next token.

### Options

- A) Repeatable answers: the same prompt now gives the same reply, but a
  wrong most-likely answer is repeated every time
- B) Correct answers: without randomness, the model can only output facts
  it saw during training, never any invented ones
- C) Refusals: without sampling, the model has no way to choose among
  answers and replies that it cannot help
- D) Slower answers: greedy decoding searches every possible reply before
  choosing, so latency grows with vocabulary

### Answer

A

### Why

Greedy decoding "selects the next most likely token at each step", which
removes sampling variation but not error: if the invented feature is the
most probable continuation, it now appears every time. Determinism is
consistency, not correctness.

### Why not

- B) The "temperature 0 guarantees correctness" misconception; most-likely
  is not the same as true.
- C) Greedy decoding always picks something; a refusal only happens if it
  is the likeliest continuation.
- D) Greedy is the cheapest strategy, one choice per step; exhaustive
  search over replies is not what it does.

## ai-fundamentals-L1-05-llm-limits-basics-q07

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q07
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: mcq
difficulty: 2
tags: [intrinsic-hallucination, summarization, faithfulness]
source: https://arxiv.org/abs/2202.03629
last-verified: 2026-09-26
status: verified
```

### Stem

The source document says a vaccine was approved in 2019; the model's
summary says 2021. How does the hallucination survey classify this?

### Options

- A) Extrinsic hallucination, because the summary adds a detail that is
  neither supported nor contradicted by the source
- B) Not a hallucination, because the summary stays on topic and the rest
  of its content matches the source document
- C) A tokenization error, because the digits of the year were split into
  pieces and reassembled in the wrong order
- D) Intrinsic hallucination, because the generated output directly
  contradicts the source it was supposed to follow

### Answer

D

### Why

The survey defines intrinsic hallucination as "generated output that
contradicts the source content", and uses exactly this vaccine-year
example. Extrinsic hallucination is output the source can neither support
nor contradict.

### Why not

- A) Swaps the two categories; here the source does address the year and
  contradicts it.
- B) One contradicted fact makes the output unfaithful, however on-topic
  the rest is.
- C) Tokenization shapes how numbers are read, but the survey classifies
  the output by its relation to the source.

## ai-fundamentals-L1-05-llm-limits-basics-q08

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q08
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: debug-snippet
difficulty: 2
tags: [self-reported-confidence, verification]
source: https://arxiv.org/abs/2509.04664
last-verified: 2026-09-26
status: verified
```

### Stem

Your records say Zorblax launched in 2021, yet this check prints
`verified: Zorblax launched in 2019`. What is wrong with the check?

### Code

```python
def ask(prompt):                       # stand-in for an LLM call
    return "Zorblax launched in 2019. Confidence: 99%"
answer = ask("When did Zorblax launch?")
if "Confidence: 9" in answer:
    print("verified:", answer.split(".")[0])
```

### Options

- A) The substring test is too strict and should parse the percentage as
  a number, so that 90% and 99% are handled the same way
- B) The confidence threshold is too low; requiring 100% instead of 90% or
  more would have rejected this particular wrong answer
- C) The "confidence" is more generated text, not a measurement, so it
  cannot verify the claim; check against a trusted source
- D) `split(".")` cuts the answer at the first period, so the check
  verified only part of the answer instead of the whole claim

### Answer

C

### Why

Asking a model how sure it is produces another plausible continuation, not
an independent test; a model can guess confidently. Verification needs
ground truth the model did not generate: a database, a document, a human
check.

### Why not

- A) Parsing the number better still trusts the same unverifiable text.
- B) A model can write "Confidence: 100%" just as easily; the threshold is
  not the problem.
- D) The split only trims the printed text; the claim it keeps is the
  wrong one either way.

## ai-fundamentals-L1-05-llm-limits-basics-q09

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q09
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: mcq
difficulty: 2
tags: [bias, training-data, embeddings]
source: https://arxiv.org/abs/1607.06520
last-verified: 2026-09-26
status: verified
```

### Stem

Word embeddings trained on news articles associate "homemaker" with women
and "computer programmer" with men. Where does that bias come from?

### Options

- A) From the engineers, who add gender rules to the embedding algorithm
  so the vectors match common usage
- B) From the training text: the model learns the statistical associations
  present in the data, stereotypes included
- C) From random initialization, which happens to place some words closer
  together and is never corrected by training
- D) From the tokenizer, which splits gendered words into shared pieces
  that pull related vectors toward each other

### Answer

B

### Why

Bolukbasi et al. found that "word embeddings trained on Google News
articles exhibit female/male gender stereotypes": the vectors encode
co-occurrence patterns of the corpus. A model trained on biased text
reproduces that bias unless it is measured and mitigated.

### Why not

- A) No one writes gender rules; the associations are learned, which is
  why they surprise the builders.
- C) Training moves vectors far from their random start; systematic,
  repeatable associations come from data.
- D) Word2vec-style embeddings are per word; the effect appears without
  any subword sharing.

## ai-fundamentals-L1-05-llm-limits-basics-q10

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q10
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: what-breaks
difficulty: 2
tags: [distribution-shift, generalization]
source: https://arxiv.org/abs/2012.07421
last-verified: 2026-09-26
status: verified
```

### Stem

The model scored 95% on its held-out test set. What happens after
deployment?

### Scenario

A support-ticket classifier was trained and tested only on tickets from
one hospital's system. It is rolled out unchanged to a second hospital
whose staff use different templates, abbreviations and equipment names.

### Options

- A) Accuracy stays near 95%, because the held-out test set already proved
  that the model generalizes to data it never saw
- B) Accuracy rises, because the second hospital adds more varied tickets
  and the model adapts to them over time
- C) The model refuses to classify tickets it is unsure about, so accuracy
  stays high but coverage falls
- D) Accuracy can drop well below 95%, because the new tickets come from a
  different distribution than the training data

### Answer

D

### Why

The test set measured generalization to *the same distribution*. WILDS:
"Distribution shifts—where the training distribution differs from the
test distribution—can substantially degrade the accuracy of machine
learning (ML) systems deployed in the wild."

### Why not

- A) A held-out set from the same source cannot reveal how the model does
  on a shifted source.
- B) A deployed model does not adapt without retraining.
- C) A plain classifier always outputs a class; abstention must be built
  in deliberately.

## ai-fundamentals-L1-05-llm-limits-basics-q11

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q11
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: predict-output
difficulty: 2
tags: [self-consistency, sampling, hallucination-detection]
source: https://arxiv.org/abs/2303.08896
last-verified: 2026-09-26
status: verified
```

### Stem

The same question is sampled 10 times from the distribution below. What
does this print?

### Code

```python
import torch
from collections import Counter
torch.manual_seed(0)
vocab = ["Sydney", "Canberra", "Melbourne"]
p = torch.tensor([0.55, 0.40, 0.05])
answers = [vocab[i] for i in torch.multinomial(p, 10, replacement=True)]
print(Counter(answers).most_common())
```

### Options

- A) `[('Canberra', 5), ('Sydney', 4), ('Melbourne', 1)]`
- B) `[('Sydney', 10)]`
- C) `[('Sydney', 6), ('Canberra', 3), ('Melbourne', 1)]`
- D) `[('Sydney', 5), ('Canberra', 5)]`

### Answer

A

### Why

Ten draws from a spread-out distribution rarely match its proportions
exactly; this seeded run gave three different answers. SelfCheckGPT turns
that into a signal: when sampled answers "diverge and contradict one
another", the fact is likely hallucinated.

### Why not

- B) Assumes sampling always returns the most likely answer.
- C) Assumes 10 samples track the 55/40/5 probabilities closely; small
  samples routinely reorder the leaders.
- D) Assumes the two leading answers split evenly and the unlikely one is
  never drawn.

## ai-fundamentals-L1-05-llm-limits-basics-q12

```yaml
id: ai-fundamentals-L1-05-llm-limits-basics-q12
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-05-llm-limits-basics
format: predict-output
difficulty: 2
tags: [evaluation, guessing, abstention]
source: https://arxiv.org/abs/2509.04664
last-verified: 2026-09-26
status: verified
```

### Stem

A benchmark gives 1 point for a correct answer and 0 for anything else,
including "I don't know". What do the two policies score?

### Code

```python
import numpy as np
rng = np.random.default_rng(0)
truth = rng.integers(0, 4, size=1000)          # 4 possible answers
guess = rng.integers(0, 4, size=1000)          # policy 1: always guess
abstain = np.full(1000, -1)                    # policy 2: say "I don't know"
print((guess == truth).mean(), (abstain == truth).mean())
```

### Options

- A) `0.0 0.253`
- B) `0.253 0.253`
- C) `0.253 0.0`
- D) `0.0 0.0`

### Answer

C

### Why

Blind guessing among 4 answers scores about 25% (0.253 here), while
abstaining scores exactly 0. Under binary grading, guessing always wins,
which is the paper's point: evaluations like this reward confident guesses
and push models toward hallucinating.

### Why not

- A) Swaps the policies; "I don't know" never matches a real answer.
- B) Assumes abstaining earns partial credit; this rule gives it none.
- D) Assumes random guesses never hit; with 4 options, about one in four
  matches.
