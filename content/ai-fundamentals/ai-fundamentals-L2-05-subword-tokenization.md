---
lesson: ai-fundamentals-L2-05-subword-tokenization
title: Subword tokenization (BPE)
skill: ai-fundamentals
track: representations
level: L2
status: verified
version-pin: "tokenizers 0.23.2 (gpt2, bert-base-uncased tokenizer.json), Python 3.12.14"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L2-05-subword-tokenization-q01

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q01
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: mcq
difficulty: 2
tags: [bpe, training, merges]
source: https://arxiv.org/abs/1508.07909
last-verified: 2026-09-26
status: verified
```

### Stem

How does byte-pair encoding (BPE) build its vocabulary from a training
corpus?

### Options

- A) It adds every whitespace-separated word seen more than a set number
  of times, and maps all remaining words to `[UNK]`
- B) It starts from single characters and repeatedly merges the most
  frequent adjacent pair of symbols into a new symbol
- C) It starts from whole words and repeatedly splits the rarest word at
  its most common prefix until the size target is met
- D) It asks a linguistic analyzer to split each word into morphemes, then
  keeps the most frequent morphemes as the vocabulary

### Answer

B

### Why

Sennrich et al.: "We iteratively count all symbol pairs and replace each
occurrence of the most frequent pair ('A', 'B') with a new symbol 'AB'."
The final vocabulary is the initial characters plus one symbol per merge,
so the number of merges is the size knob.

### Why not

- A) Describes a word-level vocabulary with a frequency cutoff, the design
  BPE was introduced to replace.
- C) BPE grows symbols bottom-up by merging; it never splits words
  top-down.
- D) BPE is purely frequency-driven; no linguistic analysis is involved.

## ai-fundamentals-L2-05-subword-tokenization-q02

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q02
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: predict-output
difficulty: 3
tags: [bpe, merges, pair-counts]
source: https://arxiv.org/abs/1508.07909
last-verified: 2026-09-26
status: verified
```

### Stem

Sennrich et al.'s reference BPE learner runs 3 merges on a word-frequency
table. What does it print (one line per merge)?

### Code

```python
import re, collections
def get_stats(vocab):
    pairs = collections.defaultdict(int)
    for word, freq in vocab.items():
        symbols = word.split()
        for i in range(len(symbols) - 1):
            pairs[symbols[i], symbols[i + 1]] += freq
    return pairs
def merge_vocab(pair, v_in):
    v_out = {}
    bigram = re.escape(' '.join(pair))
    p = re.compile(r'(?<!\S)' + bigram + r'(?!\S)')
    for word in v_in:
        v_out[p.sub(''.join(pair), word)] = v_in[word]
    return v_out
vocab = {'h u g': 10, 'p u g': 5, 'p u n': 12, 'b u n': 4, 'h u g s': 5}
for _ in range(3):
    pairs = get_stats(vocab)
    best = max(pairs, key=pairs.get)
    vocab = merge_vocab(best, vocab)
    print(best)
```

### Options

- A) `('p', 'u')` / `('u', 'n')` / `('h', 'u')`
- B) `('u', 'g')` / `('p', 'u')` / `('u', 'n')`
- C) `('h', 'u')` / `('hu', 'g')` / `('p', 'u')`
- D) `('u', 'g')` / `('u', 'n')` / `('h', 'ug')`

### Answer

D

### Why

Pair counts are weighted by word frequency and recomputed after every
merge: `u g` leads with 20, then `u n` with 16, then `h ug` with 15 (the
same sequence the Hugging Face course derives for this corpus). After
merging `u g`, the pair `p u` drops from 17 to 12 because `pug` now
contains `ug`.

### Why not

- A) Starts from the pairs of the most frequent *word* (`pun`, 12); BPE
  ranks pairs by counts summed across all words.
- B) Takes the top three pairs of the first count (20, 17, 16); counts
  must be recomputed after each merge, and `p u` falls to 12.
- C) Merges left to right within the first word; BPE picks the globally
  most frequent pair each round.

## ai-fundamentals-L2-05-subword-tokenization-q03

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q03
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: predict-output
difficulty: 2
tags: [bpe, pair-counts, word-frequency]
source: https://arxiv.org/abs/1508.07909
last-verified: 2026-09-26
status: verified
```

### Stem

Before any merge, what count does the pair `('p', 'u')` get?

### Code

```python
import collections
def get_stats(vocab):
    pairs = collections.defaultdict(int)
    for word, freq in vocab.items():
        symbols = word.split()
        for i in range(len(symbols) - 1):
            pairs[symbols[i], symbols[i + 1]] += freq
    return pairs
vocab = {'h u g': 10, 'p u g': 5, 'p u n': 12, 'b u n': 4, 'h u g s': 5}
print(get_stats(vocab)[('p', 'u')])
```

### Options

- A) `17`
- B) `2`
- C) `12`
- D) `5`

### Answer

A

### Why

The pair occurs once in `pug` (frequency 5) and once in `pun` (frequency
12), and each occurrence is weighted by its word's frequency: 5 + 12 = 17.
Sennrich et al. run BPE on a frequency dictionary for exactly this
efficiency.

### Why not

- B) Counts the distinct words containing the pair, ignoring frequency.
- C) Takes only the most frequent word containing the pair.
- D) Takes only the first word containing the pair.

## ai-fundamentals-L2-05-subword-tokenization-q04

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q04
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: mcq
difficulty: 3
tags: [vocabulary-size, sequence-length, tradeoff]
source: https://arxiv.org/abs/1508.07909
last-verified: 2026-09-26
status: verified
```

### Stem

You retrain a BPE tokenizer with many more merges (a larger vocabulary).
What is the main tradeoff?

### Options

- A) Text gets longer in tokens, because extra merges split common words
  into more pieces while the embedding table shrinks
- B) Nothing changes except training time, because vocabulary size does
  not affect how many tokens a given text needs
- C) Text needs fewer tokens, but the embedding and output layers grow and
  rare merged tokens get fewer training examples
- D) The model loses the ability to encode unseen words, because a larger
  vocabulary removes the single-character fallback

### Answer

C

### Why

Sennrich et al. frame BPE as a trade-off between vocabulary size and text
size: each merge adds a symbol, so frequent strings become single tokens
and sequences shorten. The cost is one more row in the embedding (and
output) matrix per token, each trained only on its own occurrences.

### Why not

- A) Reverses the effect: more merges produce longer tokens and shorter
  sequences.
- B) Sequence length is exactly what vocabulary size trades against.
- D) Merges add symbols; the base characters (or bytes) stay in the
  vocabulary.

## ai-fundamentals-L2-05-subword-tokenization-q05

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q05
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: fill-blank
difficulty: 2
tags: [bpe, most-frequent-pair]
source: https://arxiv.org/abs/1508.07909
last-verified: 2026-09-26
status: verified
```

### Stem

`pairs` maps each symbol pair to its weighted count. Fill the blank so
`best` is the most frequent pair.

### Code

```python
pairs = {('u', 'g'): 20, ('p', 'u'): 17, ('u', 'n'): 16, ('h', 'u'): 15}
best = max(pairs, key=pairs.____)
print(best)
```

### Answer

`get` (accepted: `__getitem__`)

### Why

`max` over a dict iterates its keys; `key=pairs.get` ranks each key by its
count, so it prints `('u', 'g')`. This is the line in Sennrich et al.'s
reference learner that picks the next merge.

## ai-fundamentals-L2-05-subword-tokenization-q06

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q06
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: mcq
difficulty: 2
tags: [bpe, encoding, merge-rules]
source: https://huggingface.co/learn/llm-course/chapter6/5
last-verified: 2026-09-26
status: verified
```

### Stem

A trained BPE tokenizer meets a word it never saw in training. How does it
segment it?

### Options

- A) Splits the word into characters, then applies the learned merge rules
  in the order they were learned
- B) Picks the longest vocabulary entry that matches the start of the word,
  then repeats on whatever remains
- C) Looks up the most similar known word by edit distance and uses that
  word's segmentation instead
- D) Tries every possible segmentation and keeps the one whose tokens had
  the highest training frequency

### Answer

A

### Why

The Hugging Face course: BPE tokenizes by "splitting the words into
individual characters" and "applying the merge rules learned in order on
those splits". The merge list, not a dictionary search, determines the
pieces.

### Why not

- B) Greedy longest-match-first is how WordPiece tokenizes, not BPE.
- C) No similarity search is involved; segmentation is deterministic from
  the merges.
- D) Scoring whole segmentations by probability is closer to the Unigram
  algorithm.

## ai-fundamentals-L2-05-subword-tokenization-q07

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q07
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: predict-output
difficulty: 3
tags: [multilingual, token-count, byte-level-bpe]
source: https://huggingface.co/learn/llm-course/chapter6/5
last-verified: 2026-09-26
status: verified
```

### Stem

GPT-2 encodes `hello` as 1 token. How many tokens does it use for the
5-character Japanese greeting?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
print(len(tok.encode("こんにちは").ids))
```

### Options

- A) `1`
- B) `6`
- C) `5`
- D) `15`

### Answer

B

### Why

GPT-2's learned merges cover few of these byte sequences, so the greeting
falls back to byte-level pieces: each character is 3 UTF-8 bytes (15 in
total), and only some byte pairs were merged. Text whose byte sequences
were rare in the tokenizer's training data costs more tokens, and so more
context and money, for the same content.

### Why not

- A) Assumes a common greeting is one token in any language; that depends
  on the tokenizer's training corpus.
- C) Assumes one token per character; characters outside the learned
  merges split into bytes.
- D) Assumes no merges at all, one token per byte (5 × 3); some byte pairs
  were merged.

## ai-fundamentals-L2-05-subword-tokenization-q08

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q08
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: what-breaks
difficulty: 2
tags: [tokenizer-mismatch, token-ids]
source: https://huggingface.co/docs/tokenizers/quicktour
last-verified: 2026-09-26
status: verified
```

### Stem

A service loads GPT-2's weights but, through a config typo, tokenizes with
`bert-base-uncased`. What does the model receive?

### Scenario

`bert-base-uncased` encodes `Hello world` as ids `[101, 7592, 2088, 102]`.
Decoding those same ids with the GPT-2 tokenizer prints `'�lationoke�'`.

### Options

- A) The right input, because both tokenizers were trained on English text
  and therefore assign the same ids to common words
- B) The right input with a small accuracy loss, because the model maps
  unfamiliar ids to the closest tokens it already knows
- C) An error on the first request, because every model checks the
  tokenizer's name before running and refuses a mismatch
- D) Unrelated tokens, because each id selects whatever embedding row it
  indexes in GPT-2's own vocabulary

### Answer

D

### Why

An id is only an index into one tokenizer's vocabulary; the Hugging Face
quicktour describes `ids` as "the index of each of those tokens in the
tokenizer's vocabulary". Fed to GPT-2, id 7592 is whatever GPT-2's row 7592
is, which is why decoding them with GPT-2 gives garbage. Weights and
tokenizer must ship as a pair.

### Why not

- A) Vocabularies are built independently; ids for the same word differ.
- B) There is no "closest known token" mapping; an in-range id is used as
  is.
- C) Nothing validates the pairing at run time; in-range ids run silently.

## ai-fundamentals-L2-05-subword-tokenization-q09

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q09
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: predict-output
difficulty: 2
tags: [special-tokens, bert, normalization]
source: https://huggingface.co/docs/tokenizers/quicktour
last-verified: 2026-09-26
status: verified
```

### Stem

What does the BERT tokenizer print?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("bert-base-uncased")
print(tok.encode("Hello world").tokens)
```

### Options

- A) `['Hello', 'world']`
- B) `['hello', 'Ġworld']`
- C) `['[CLS]', 'hello', 'world', '[SEP]']`
- D) `['[CLS]', 'Hello', 'world', '[SEP]']`

### Answer

C

### Why

The uncased model's normalizer lowercases, its pre-tokenizer drops
whitespace, and its post-processor wraps the sequence as `[CLS] $A [SEP]`
(the template shown in the tokenizers quicktour). Special tokens are part
of the model's expected input format, and they count toward its length
limit.

### Why not

- A) Omits the post-processor's special tokens and the lowercasing.
- B) GPT-2's `Ġ` space marker; BERT drops spaces instead.
- D) Keeps the capital letter; `bert-base-uncased` lowercases.

## ai-fundamentals-L2-05-subword-tokenization-q10

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q10
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: debug-snippet
difficulty: 3
tags: [round-trip, normalization, decode]
source: https://huggingface.co/learn/llm-course/chapter6/4
last-verified: 2026-09-26
status: verified
```

### Stem

A pipeline stores only token ids and decodes them later. For `Hello
World!` (two spaces) it gets back `'hello world!'`. Why?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("bert-base-uncased")
print(repr(tok.decode(tok.encode("Hello  World!").ids)))
```

### Options

- A) Normalization lowercased the text and pre-tokenization dropped the
  extra space, so that information is gone from the ids
- B) `decode` lowercases by default for readability; passing a
  case-preserving flag to `decode` restores the original text
- C) The special tokens `[CLS]` and `[SEP]` shifted every id by one, so
  decoding reads neighboring vocabulary entries
- D) Uppercase letters are unknown to BERT and encoded as `[UNK]`, which
  `decode` then quietly replaces with a lowercase guess

### Answer

A

### Why

The Hugging Face course notes BERT's pre-tokenizer removes whitespace while
GPT-2's keeps it (as `Ġ`) so the original spaces can be recovered. With
`bert-base-uncased`, lowercasing also happens before tokenization, so the
ids never encoded the case; no decode option can bring it back. Store the
raw text if you need it.

### Why not

- B) `decode` cannot restore what the ids never contained.
- C) Special tokens occupy their own positions; they do not shift other
  ids, and `decode` skips them here.
- D) Uppercase input is lowercased by the normalizer, not mapped to
  `[UNK]`.

## ai-fundamentals-L2-05-subword-tokenization-q11

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q11
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: mcq
difficulty: 2
tags: [open-vocabulary, rare-words, subwords]
source: https://arxiv.org/abs/1508.07909
last-verified: 2026-09-26
status: verified
```

### Stem

What problem did subword tokenization solve for neural models compared
with a word-level vocabulary?

### Options

- A) Word-level vocabularies made training slower, because every word
  needed its own softmax computed in a separate forward pass
- B) Word-level vocabularies could not represent punctuation marks, which
  broke sentence boundaries in the training data
- C) Word-level vocabularies stored letters instead of words, so the model
  had to reassemble every word from its characters
- D) A fixed word list cannot cover rare and unseen words; subwords encode
  them as sequences of known pieces

### Answer

D

### Why

Sennrich et al.: models "typically operate with a fixed vocabulary, but
translation is an open-vocabulary problem"; they propose "encoding rare and
unknown words as sequences of subword units". Names, compounds and new
words no longer collapse into `[UNK]`.

### Why not

- A) One softmax covers the whole vocabulary per position; there is no
  per-word forward pass.
- B) Punctuation marks are ordinary vocabulary entries at word level too.
- C) Describes a character-level vocabulary, the opposite design.

## ai-fundamentals-L2-05-subword-tokenization-q12

```yaml
id: ai-fundamentals-L2-05-subword-tokenization-q12
skill: ai-fundamentals
level: L2
lesson: ai-fundamentals-L2-05-subword-tokenization
format: predict-output
difficulty: 3
tags: [byte-level-bpe, emoji, utf-8]
source: https://huggingface.co/learn/llm-course/chapter6/5
last-verified: 2026-09-26
status: verified
```

### Stem

The emoji below is 4 bytes in UTF-8. How many GPT-2 tokens does it take?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
print(len(tok.encode("🙂").ids))
```

### Options

- A) `1`
- B) `2`
- C) `4`
- D) `0`

### Answer

B

### Why

Byte-level BPE starts from the 256 byte values, so any character is
encodable; this emoji's 4 bytes were merged into 2 tokens. How far bytes
get merged depends on how often they appeared in the tokenizer's training
data.

### Why not

- A) Assumes a single emoji is always one vocabulary entry.
- C) Assumes no merges between its bytes; two pairs were merged.
- D) Assumes unknown symbols are dropped; byte fallback keeps every
  character.
