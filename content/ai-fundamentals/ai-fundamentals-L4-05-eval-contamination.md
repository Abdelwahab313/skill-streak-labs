---
lesson: ai-fundamentals-L4-05-eval-contamination
title: "Eval contamination & benchmark validity"
skill: ai-fundamentals
track: evaluation-reliability
level: L4
status: verified
version-pin: "Python 3.12.14"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L4-05-eval-contamination-q01

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q01
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: mcq
difficulty: 4
tags: [contamination, benchmark-validity]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

Why does test-set contamination in pretraining data make a benchmark
score hard to interpret?

### Options

- A) Contaminated items crash the evaluation harness, so they are left
  out and the benchmark ends up with fewer questions
- B) The model may have seen the answers, so a high score can reflect
  recall of those items rather than the skill being tested
- C) Contamination always lowers scores, because repeated exposure to
  test items makes the model overfit and answer them wrongly
- D) Contaminated items become ambiguous, so graders disagree on them and
  the scoring noise swamps any real signal

### Answer

B

### Why

A benchmark estimates performance on unseen problems. Brown et al. build
"a 'clean' version which removes all potentially leaked examples" to
check how much overlap inflates results; without such a check, recall
and capability are confounded.

### Why not

- A) Contaminated items run normally; the problem is what their scores
  mean.
- C) Exposure tends to raise, not lower, scores on those items.
- D) Grading is unaffected; the issue is the model's prior access.

## ai-fundamentals-L4-05-eval-contamination-q02

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q02
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: predict-output
difficulty: 4
tags: [n-gram-overlap, contamination-detection]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

An 8-gram overlap check between a test question and a scraped training
line that dropped the punctuation. What prints (shared 8-grams, total
test 8-grams)?

### Code

```python
import re
def ngrams(text, n):
    words = re.findall(r"\w+", text.lower())
    return {tuple(words[i:i + n]) for i in range(len(words) - n + 1)}
test = "Natalia sold clips to 48 of her friends in April, and then she sold half as many clips in May."
train = "natalia sold clips to 48 of her friends in april and then she sold half as many clips in may how many"
t = ngrams(test, 8)
print(len(t & ngrams(train, 8)), len(t))
```

### Options

- A) `13 13`
- B) `0 13`
- C) `1 13`
- D) `13 20`

### Answer

A

### Why

After lowercasing and word tokenization, every 8-gram of the question
appears in the training line: a full leak. Brown et al. flag examples
with "a 13-gram overlap with anything in the pretraining set"; word
n-grams survive punctuation and case changes that defeat exact matching.

### Why not

- B) What an exact-string check would conclude.
- C) Assumes only a single long span matches.
- D) The test sentence has 20 words, which gives 13 8-grams, not 20.

## ai-fundamentals-L4-05-eval-contamination-q03

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q03
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: debug-snippet
difficulty: 4
tags: [deduplication, contamination-detection]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A decontamination script reports the benchmark clean, yet the n-gram
check on the same pair finds a leak; it prints `False True`. What is
wrong with the script's check?

### Code

```python
import re
def ngrams(text, n):
    words = re.findall(r"\w+", text.lower())
    return {tuple(words[i:i + n]) for i in range(len(words) - n + 1)}
test = "Natalia sold clips to 48 of her friends in April, and then she sold half as many clips in May."
train = "natalia sold clips to 48 of her friends in april and then she sold half as many clips in may how many"
t = ngrams(test, 8)
print(test in train, len(t & ngrams(train, 8)) > 0)   # script uses the first check
```

### Options

- A) The n-gram size of 8 is too small and produces false positives on
  common phrases, so the second check should be ignored
- B) The `in` operator only checks the first 100 characters of a string,
  so long training documents are never fully searched
- C) The training text must be tokenized with the model's own tokenizer
  before any contamination check can give a valid answer
- D) Exact substring matching misses copies that differ only in case and
  punctuation; normalize and compare n-grams instead

### Answer

D

### Why

Scraped copies are routinely lowercased, re-punctuated or reflowed, so
`test in train` returns `False` on a real leak. Normalizing text and
comparing word n-grams, the approach Brown et al. use with 13-grams,
catches these near-duplicates.

### Why not

- A) Thirteen consecutive shared 8-grams is a full copy, not a common
  phrase.
- B) Python's `in` searches the whole string.
- C) Word-level n-grams work independently of the model's tokenizer.

## ai-fundamentals-L4-05-eval-contamination-q04

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q04
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: predict-output
difficulty: 4
tags: [contamination, score-inflation]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

100 of 1,000 test items leaked and the model answers all of those
correctly; on clean items it scores 60%. What prints (reported score,
clean score)?

### Code

```python
n, contaminated, clean_acc = 1000, 100, 0.60
reported = (contaminated * 1.0 + (n - contaminated) * clean_acc) / n
print(reported, clean_acc)
```

### Options

- A) `0.6 0.6`
- B) `0.66 0.6`
- C) `0.64 0.6`
- D) `1.0 0.6`

### Answer

C

### Why

(100 × 1.0 + 900 × 0.6) / 1000 = 0.64: a 4-point bump that looks like a
real improvement. Reporting the clean subset alongside the full score, as
Brown et al. do, exposes the gap.

### Why not

- A) Ignores the leaked items' perfect scores.
- B) Scales the clean accuracy up by the 10% leak (0.6 × 1.1).
- D) Treats the whole benchmark as leaked.

## ai-fundamentals-L4-05-eval-contamination-q05

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q05
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: mcq
difficulty: 4
tags: [clean-subset, contamination-analysis]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

Brown et al. could not afford to retrain after finding benchmark overlap
in their training data. How did they estimate its effect?

### Options

- A) They built a clean subset by removing items with 13-gram overlap,
  then compared its scores with the full scores
- B) They added noise to the benchmark answers, so any memorized answer
  would be marked wrong and only reasoning would be counted
- C) They removed the overlapping documents from the trained model's
  weights directly, by fine-tuning it to forget those pages
- D) They doubled every benchmark with new human-written items and only
  reported scores on the newly written half of each set

### Answer

A

### Why

"For each benchmark, we produce a 'clean' version which removes all
potentially leaked examples, defined roughly as examples that have a
13-gram overlap with anything in the pretraining set". A large gap
between clean and full scores signals that contamination inflated the
result.

### Why not

- B) Changing answers would make the benchmark wrong, not clean.
- C) They did not attempt unlearning.
- D) New items are GSM1k's approach, not theirs.

## ai-fundamentals-L4-05-eval-contamination-q06

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q06
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: predict-output
difficulty: 5
tags: [exchangeability, permutation-test, contamination-detection]
source: https://arxiv.org/abs/2310.17623
last-verified: 2026-09-26
status: verified
```

### Stem

A model's log-probability of a benchmark in its published order vs 99
random shuffles of the same examples. What p-value prints?

### Code

```python
import random
random.seed(0)
canonical = -1200.0                               # log-prob of the published order
shuffled = [-1250.0 + random.gauss(0, 5) for _ in range(99)]
p_value = (1 + sum(s >= canonical for s in shuffled)) / (1 + len(shuffled))
print(p_value)
```

### Options

- A) `0.5`
- B) `0.01`
- C) `0.0`
- D) `0.99`

### Answer

B

### Why

Oren et al.: without contamination "all orderings of an exchangeable
benchmark should be equally likely", but a model that saw the file
prefers its canonical order. No shuffle beats the published order, so the
permutation p-value hits its floor of 1/100.

### Why not

- A) What a clean model would give on average: the published order ranks
  mid-pack.
- C) The `+1` terms keep a permutation p-value above zero.
- D) Counts the shuffles *less* likely than the original (99 of 100)
  instead of those at least as likely.

## ai-fundamentals-L4-05-eval-contamination-q07

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q07
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: mcq
difficulty: 3
tags: [canary-string, benchmark-hygiene]
source: https://arxiv.org/abs/2206.04615
last-verified: 2026-09-26
status: verified
```

### Stem

Why do BIG-bench task files carry a fixed "canary" GUID string?

### Options

- A) It encrypts the benchmark answers, so only evaluators who know the
  GUID can read the correct labels in each file
- B) It identifies the benchmark version, so results from older task
  files are not compared with results from newer ones
- C) It lets builders filter the files out of scraped corpora, and later
  lets anyone probe whether a model saw them
- D) It marks which tasks are safe for fine-tuning, so developers know
  which files they may train on legally

### Answer

C

### Why

The canary "is intended to help researchers filter BIG-bench data out of
web-scraped training corpora"; a BIG-bench task "also uses the canary
string for post-hoc diagnosis of whether BIG-bench data was used in model
training": a model that can complete the GUID has seen it.

### Why not

- A) The GUID is plain text; nothing is encrypted.
- B) Versioning is not its stated purpose.
- D) The canary signals "do not train on this", not permission.

## ai-fundamentals-L4-05-eval-contamination-q08

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q08
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: what-breaks
difficulty: 4
tags: [overfitting-to-benchmarks, fresh-test-sets]
source: https://arxiv.org/abs/2405.00332
last-verified: 2026-09-26
status: verified
```

### Stem

What did Zhang et al. see when they did this with a grade-school math
benchmark?

### Scenario

Researchers write a fresh set of problems that mirrors a popular public
benchmark in style, topics and difficulty, but has never been published.
They score many models on both sets.

### Options

- A) Scores matched on both sets for every model, which showed that
  public-benchmark results can be trusted without extra checks
- B) Every model scored higher on the fresh set, because new problems
  lack the typos and errors found in the older public benchmark
- C) Scores on the fresh set were random, because unpublished problems
  cannot be answered by a model that never saw similar data
- D) Several model families dropped up to 8%, and the gap grew with how
  likely a model was to generate public items

### Answer

D

### Why

On GSM1k, Zhang et al. "observe accuracy drops of up to 8%, with several
families of models showing evidence of systematic overfitting", and a
"positive relationship ... between a model's probability of generating an
example from GSM8k and its performance gap". A fresh mirror set is a
direct test of whether scores transfer.

### Why not

- A) The paper found systematic gaps for several families.
- B) Scores fell, not rose, where gaps appeared.
- C) Many models did well on GSM1k; the gap, not collapse, is the signal.

## ai-fundamentals-L4-05-eval-contamination-q09

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q09
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: mcq
difficulty: 4
tags: [benchmark-construction, hand-written-problems]
source: https://arxiv.org/abs/2107.03374
last-verified: 2026-09-26
status: verified
```

### Stem

Why did Chen et al. write the problems of their code benchmark by hand
instead of collecting them from programming sites?

### Options

- A) Hand-written problems are easier to grade, because each one can be
  checked by reading the output rather than running tests
- B) Collected problems use too many languages, and the benchmark was
  meant to test a single language with one fixed style
- C) Their models trained on much of GitHub, which already holds
  solutions to problems from many public sources
- D) Programming sites forbid automated collection, so writing problems
  by hand was the only legal way to build a test set

### Answer

C

### Why

"It is important for these tasks to be hand-written, since our models are
trained on a large fraction of GitHub, which already contains solutions
to problems from a variety of sources." Scraped problems would likely be
contaminated before the first evaluation ran.

### Why not

- A) The benchmark is graded by unit tests either way.
- B) Language choice is not the reason given.
- D) Licensing is not the reason the paper gives.

## ai-fundamentals-L4-05-eval-contamination-q10

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q10
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: fill-blank
difficulty: 3
tags: [normalization, n-gram-overlap]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank so the n-gram check ignores capitalization when comparing
test and training text.

### Code

```python
import re
def ngrams(text, n):
    words = re.findall(r"\w+", text.____())
    return {tuple(words[i:i + n]) for i in range(len(words) - n + 1)}
print(ngrams("In April", 2) == ngrams("in april", 2))
```

### Answer

`lower` (accepted: `casefold`)

### Why

Case is the cheapest difference a scraped copy can introduce. Folding
case (and splitting on word characters, which drops punctuation) makes
overlap detection compare content rather than formatting.

## ai-fundamentals-L4-05-eval-contamination-q11

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q11
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: mcq
difficulty: 5
tags: [exchangeability, black-box-audit]
source: https://arxiv.org/abs/2310.17623
last-verified: 2026-09-26
status: verified
```

### Stem

You must audit a closed model for contamination with no access to its
training data or weights. What idea lets Oren et al. give provable
guarantees anyway?

### Options

- A) A clean model finds all orderings of an exchangeable benchmark equally
  likely; favoring the published one is evidence
- B) A clean model refuses to answer benchmark questions, so any answer at
  all proves that the benchmark leaked into training
- C) A contaminated model answers faster on leaked items, so response
  latency alone separates seen items from unseen ones
- D) A contaminated model always scores 100%, so any score below that
  proves the benchmark was absent from the training data

### Answer

A

### Why

Oren et al. show "provable guarantees of test set contamination in
language models without access to pretraining data or model weights":
"when there is no data contamination, all orderings of an exchangeable
benchmark should be equally likely", while memorized order stands out in
a permutation test.

### Why not

- B) Clean models answer benchmark questions normally.
- C) Latency is not a reliable or provable signal.
- D) Partial contamination gives partial inflation, not 100%.

## ai-fundamentals-L4-05-eval-contamination-q12

```yaml
id: ai-fundamentals-L4-05-eval-contamination-q12
skill: ai-fundamentals
level: L4
lesson: ai-fundamentals-L4-05-eval-contamination
format: order-steps
difficulty: 4
tags: [permutation-test, contamination-detection]
source: https://arxiv.org/abs/2310.17623
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of an ordering-based contamination test on a benchmark
file.

### Steps

- A) Compute the p-value: the share of shuffles at least as likely as the
  published order
- B) Score the model's log-probability of the benchmark in its published
  order
- C) Shuffle the examples many times and score each shuffled file
- D) Flag contamination if the p-value falls below the chosen threshold

### Answer

B, C, A, D

### Why

The published order's likelihood is compared with a null distribution
built from shuffles, which a clean model should find equally likely. The
p-value measures how extreme the canonical order is under that null.
