---
lesson: ai-fundamentals-L2-04-embeddings-similarity
title: Embeddings & similarity
skill: ai-fundamentals
track: representations
level: L2
status: verified
version-pin: "PyTorch 2.14.0 (CPU), NumPy 2.5.3"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L2-04-embeddings-similarity-q01

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q01
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: mcq
difficulty: 2
tags: [embeddings, vector-space]
source: https://arxiv.org/abs/1301.3781
last-verified: 2026-09-26
status: verified
```

### Stem

What is a learned word or token embedding?

### Options

- A) A one-hot vector as long as the vocabulary, with a single 1 at the
  token's id and zeros in every other position
- B) A compressed copy of the token's characters, from which the original
  spelling can be decoded again if needed
- C) A dense vector of learned numbers per token, placed so that tokens
  used in similar ways end up close together
- D) A pointer into the training corpus to the passages where the token
  appears, retrieved whenever the model needs context

### Answer

C

### Why

Word2vec's stated aim is vectors where "similar words tend to be close to
each other". The vectors are parameters, adjusted by training so
that geometry (distance, direction) reflects usage.

### Why not

- A) One-hot vectors are the sparse *input* encoding; they place every
  pair of tokens at the same distance, so they carry no similarity.
- B) Embeddings encode usage, not spelling; similar spellings can land far
  apart.
- D) The "model looks things up in its training data" misconception; no
  corpus is stored or consulted.

## ai-fundamentals-L2-04-embeddings-similarity-q02

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q02
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: predict-output
difficulty: 2
tags: [nn-embedding, shapes, lookup]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Embedding.html
last-verified: 2026-09-26
status: verified
```

### Stem

A batch of 2 sequences, 3 token ids each, goes through an embedding table
of 1,000 tokens × 16 dims. What shape prints?

### Code

```python
import torch, torch.nn as nn
emb = nn.Embedding(1000, 16)
ids = torch.tensor([[4, 8, 15], [16, 23, 42]])
print(emb(ids).shape)
```

### Options

- A) `torch.Size([2, 3, 16])`
- B) `torch.Size([2, 16])`
- C) `torch.Size([2, 3, 1000])`
- D) `torch.Size([6, 1000])`

### Answer

A

### Why

`nn.Embedding` is "a simple lookup table": each id is replaced by its
16-dim row, so input shape `(*)` becomes `(*, H)`. The batch and sequence
axes are kept; only a feature axis is added.

### Why not

- B) Assumes the sequence is pooled into one vector; the lookup keeps one
  vector per token.
- C) Uses the vocabulary size as the feature size, as if the output were
  one-hot or logits.
- D) Flattens the batch and uses one-hot width; the lookup does neither.

## ai-fundamentals-L2-04-embeddings-similarity-q03

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q03
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: predict-output
difficulty: 2
tags: [cosine-similarity, vectors]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cosine_similarity.html
last-verified: 2026-09-26
status: verified
```

### Stem

What cosine similarity does this print?

### Code

```python
import numpy as np
a = np.array([1.0, 0.0, 1.0])
b = np.array([1.0, 1.0, 0.0])
print(round(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)), 3))
```

### Options

- A) `1.0`
- B) `0.707`
- C) `60.0`
- D) `0.5`

### Answer

D

### Why

The dot product is 1 and each vector has length √2, so cosine =
1 / (√2 · √2) = 0.5. Cosine measures the angle between vectors and ignores
their lengths; 1 means same direction, 0 orthogonal.

### Why not

- A) `1.0` is the raw dot product, before dividing by the lengths.
- B) `0.707` divides by only one vector's norm.
- C) `60.0` is the angle in degrees whose cosine is 0.5, not the
  similarity itself.

## ai-fundamentals-L2-04-embeddings-similarity-q04

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q04
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: predict-output
difficulty: 3
tags: [cosine-similarity, dot-product, magnitude]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cosine_similarity.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

`b` points the same way as `a` but is twice as long. What prints (cosine,
then dot product)?

### Code

```python
import numpy as np
a = np.array([1.0, 2.0])
b = np.array([2.0, 4.0])
print(round(a @ b / (np.linalg.norm(a) * np.linalg.norm(b)), 3), a @ b)
```

### Options

- A) `0.5 10.0`
- B) `1.0 10.0`
- C) `1.0 5.0`
- D) `2.0 10.0`

### Answer

B

### Why

Cosine divides out both lengths, so parallel vectors score 1.0 however
long they are; the dot product (2 + 8 = 10) grows with length. Which one a
similarity search uses decides whether vector magnitude counts.

### Why not

- A) Assumes doubling a vector's length halves its cosine; length cancels.
- C) Halves the dot product; it is 1·2 + 2·4 = 10.
- D) Assumes cosine scales with the length ratio; cosine is at most 1.

## ai-fundamentals-L2-04-embeddings-similarity-q05

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q05
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: fill-blank
difficulty: 2
tags: [cosine-similarity, norm]
source: https://numpy.org/doc/stable/reference/generated/numpy.linalg.norm.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to complete cosine similarity.

### Code

```python
import numpy as np
a = np.array([1.0, 0.0, 1.0])
b = np.array([1.0, 1.0, 0.0])
print(round(a @ b / (np.linalg.____(a) * np.linalg.norm(b)), 3))
```

### Answer

`norm`

### Why

`np.linalg.norm` with default arguments returns the 2-norm (Euclidean
length) of a vector. Cosine is the dot product divided by both lengths;
the run prints `0.5`.

## ai-fundamentals-L2-04-embeddings-similarity-q06

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q06
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: mcq
difficulty: 2
tags: [embeddings, initialization, training]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Embedding.html
last-verified: 2026-09-26
status: verified
```

### Stem

Right after `nn.Embedding(50000, 256)` is created, before any training,
what does the cosine similarity between "cat" and "kitten" tell you?

### Options

- A) That the two words are closely related, because the table is
  initialized from a pretrained dictionary of word meanings
- B) That the two words share subword pieces, because nearby ids are
  initialized with deliberately similar vectors
- C) Nothing about meaning, because the rows start as random draws and
  only training moves related tokens together
- D) That the two words are unrelated, because freshly created embedding
  tables start with every row orthogonal to every other

### Answer

C

### Why

PyTorch initializes the weight "from N(0,1)": every row is random noise.
Similarity structure appears only after training adjusts the rows, which
is why pretrained embeddings are valuable and fresh ones are not.

### Why not

- A) `nn.Embedding` knows nothing about words; loading pretrained vectors
  is an explicit, separate step.
- B) Ids are arbitrary indices, and rows are drawn independently of them.
- D) Random rows are only approximately orthogonal in high dimensions;
  nothing enforces orthogonality, and either way it reflects no meaning.

## ai-fundamentals-L2-04-embeddings-similarity-q07

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q07
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: debug-snippet
difficulty: 3
tags: [vocabulary, nn-embedding, index-error]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Embedding.html
last-verified: 2026-09-26
status: verified
```

### Stem

After a new special token was added to the tokenizer (vocab now 11), the
model crashes with `IndexError: index out of range in self`. What is the
fix?

### Code

```python
import torch, torch.nn as nn
emb = nn.Embedding(10, 4)          # created when the vocab had 10 tokens
new_token_id = 10
emb(torch.tensor([new_token_id]))
```

### Options

- A) Wrap the call in `torch.no_grad()`, because the new token has no
  gradient yet and autograd rejects its index
- B) Convert the id to `torch.float32`, because an embedding lookup
  expects floating-point indices rather than integers
- C) Clamp the id to 9, the last valid row, so the new token reuses the
  embedding of the previous last token
- D) Grow the table to 11 rows so id 10 has a row, then train that new
  row, since ids must be below `num_embeddings`

### Answer

D

### Why

The table has `num_embeddings` rows, indices 0–9; id 10 has no row to look
up. Adding tokens means resizing the embedding (and any tied output layer)
and training the new rows, or the new token's vector is meaningless.

### Why not

- A) Gradient mode does not affect which indices exist.
- B) Lookups take `IntTensor` or `LongTensor` ids; floats are rejected.
- C) Clamping silently makes the new token identical to token 9, a quiet
  correctness bug.

## ai-fundamentals-L2-04-embeddings-similarity-q08

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q08
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: mcq
difficulty: 2
tags: [word2vec, analogies, vector-offsets]
source: https://arxiv.org/abs/1301.3781
last-verified: 2026-09-26
status: verified
```

### Stem

In word2vec, `vector("King") - vector("Man") + vector("Woman")` lands
closest to `vector("Queen")`. What property of the space does that show?

### Options

- A) Relationships such as gender show up as consistent directions, so the
  same offset links many word pairs
- B) Every word's vector stores a list of its dictionary definitions,
  which vector addition can combine
- C) The embedding was trained on labeled analogy questions, so it learned
  to answer this exact kind of query
- D) Words with the same number of letters get similar vectors, so
  arithmetic on them returns other short words

### Answer

A

### Why

Mikolov et al. report that simple algebra on word vectors recovers
relationships, e.g. King − Man + Woman ≈ Queen, found by searching for the
closest vector by cosine distance. The training objective only predicts
nearby words, so the regularity is learned, not programmed.

### Why not

- B) Vectors hold learned numbers, not definitions.
- C) Word2vec trains on raw text; analogies are a test set, not training
  labels.
- D) Spelling length plays no role in word-level embeddings.

## ai-fundamentals-L2-04-embeddings-similarity-q09

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q09
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: what-breaks
difficulty: 3
tags: [dot-product, cosine-similarity, ranking]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cosine_similarity.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate switches a nearest-neighbor ranking from cosine similarity to a
raw dot product "because it's faster". What happens to this query?

### Scenario

Query `q = [1.0, 0.0]`. Candidate `a = [0.9, 0.1]` points almost the same
way as `q`; candidate `b = [3.0, 3.0]` is at 45° but much longer. Run in
NumPy: dot products `a: 0.9`, `b: 3.0`; cosines `a: 0.994`, `b: 0.707`.

### Options

- A) Nothing changes, because the dot product and cosine similarity always
  rank candidates in the same order
- B) `b` now outranks `a`, because the dot product rewards vector length as
  well as direction
- C) `a` now ranks even higher, because the dot product magnifies small
  angle differences more than cosine does
- D) Both tie, because the dot product and cosine similarity agree once
  the vectors have more than one dimension

### Answer

B

### Why

The dot product is `|q|·|v|·cos θ`, so a long vector can beat a better
aligned short one (3.0 vs 0.9 here). Cosine divides the lengths out
(0.994 vs 0.707). The two rankings agree only when all vectors are
normalized to the same length.

### Why not

- A) They agree only for unit-length (or equal-length) vectors.
- C) The dot product adds a length factor; it does not sharpen angles.
- D) Dimension count has nothing to do with it; the scores differ.

## ai-fundamentals-L2-04-embeddings-similarity-q10

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q10
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: mcq
difficulty: 3
tags: [contextual-embeddings, static-embeddings]
source: https://arxiv.org/abs/1810.04805
last-verified: 2026-09-26
status: verified
```

### Stem

In "river bank" and "bank loan", how do a word2vec vector and a BERT
output vector for "bank" differ?

### Options

- A) Both give one fixed vector per word, but BERT's has more dimensions
  so it can hold both meanings of "bank" at once
- B) Both change with context, but word2vec only looks at the words to the
  left while BERT looks at both sides of the word
- C) Word2vec's changes with context, while BERT gives a fixed vector,
  because BERT was trained with masking instead
- D) Word2vec gives one fixed vector for "bank"; BERT's output depends on
  the surrounding words, so the two uses differ

### Answer

D

### Why

A word2vec table has one row per word, used everywhere. BERT's outputs
come from layers that condition "on both left and right context", so the
vector for "bank" is computed from its sentence. The input embedding
lookup is still static; the context enters in the layers above it.

### Why not

- A) BERT's output is contextual; dimension count does not create
  separate senses.
- B) Word2vec vectors do not change with context at all.
- C) Reverses the two; masking is how BERT learns to use context.

## ai-fundamentals-L2-04-embeddings-similarity-q11

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q11
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: predict-output
difficulty: 2
tags: [nn-embedding, lookup, position]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.Embedding.html
last-verified: 2026-09-26
status: verified
```

### Stem

Token id 7 appears at positions 0 and 2. What does this print?

### Code

```python
import torch, torch.nn as nn
torch.manual_seed(0)
emb = nn.Embedding(100, 8)
out = emb(torch.tensor([[7, 3, 7]]))
print(torch.equal(out[0, 0], out[0, 2]))
```

### Answer

`True`

### Why

An embedding lookup depends only on the id: both positions read row 7.
Word order is invisible at this stage, which is why transformers add
positional information and why context only shapes the vectors in later
layers.

## ai-fundamentals-L2-04-embeddings-similarity-q12

```yaml
id: ai-fundamentals-L2-04-embeddings-similarity-q12
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-04-embeddings-similarity
format: debug-snippet
difficulty: 3
tags: [cosine-similarity, dim, batching]
source: https://docs.pytorch.org/docs/2.14/generated/torch.nn.functional.cosine_similarity.html
last-verified: 2026-09-26
status: verified
```

### Stem

The code should give one similarity per pair of rows (4 values) but prints
`torch.Size([16])`. What is wrong?

### Code

```python
import torch, torch.nn.functional as F
torch.manual_seed(0)
x1, x2 = torch.randn(4, 16), torch.randn(4, 16)
print(F.cosine_similarity(x1, x2, dim=0).shape)
```

### Options

- A) `cosine_similarity` needs both inputs L2-normalized first; without it
  PyTorch returns per-feature similarities
- B) The two batches must be concatenated into one `(8, 16)` tensor, since
  the function compares rows inside a single input
- C) `dim=0` compares along the batch axis, giving one value per feature;
  `dim=1` (the default) compares each row pair
- D) The inputs must be 1-D vectors; with 2-D inputs the function falls
  back to comparing each column pair

### Answer

C

### Why

`cosine_similarity` reduces over `dim` (default `dim=1`) and squeezes it
away. With `dim=0` it treats each of the 16 feature columns as a
4-element vector; with `dim=1` the same inputs give `torch.Size([4])`, one
score per row pair.

### Why not

- A) The function divides by the norms itself; pre-normalizing changes no
  shapes.
- B) It compares `x1` with `x2` element-wise along `dim`; concatenating
  breaks the pairing.
- D) 2-D batches are the normal case; the column behavior comes from
  `dim=0`, not from a fallback.
