---
lesson: ai-fundamentals-L1-03-tokens-basics
title: Tokens: how models read text
skill: ai-fundamentals
track: representations
level: L1
status: verified
version-pin: "tokenizers 0.23.2 (gpt2 tokenizer.json from the Hub)"
question-count: 12
updated: 2026-09-26
---

## ai-fundamentals-L1-03-tokens-basics-q01

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q01
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: mcq
difficulty: 1
tags: [tokens, vocabulary, subwords]
source: https://huggingface.co/learn/llm-course/chapter2/4
last-verified: 2026-09-26
status: verified
```

### Stem

In a modern language model, what is a "token"?

### Options

- A) One whole word: the tokenizer splits text on spaces and punctuation,
  and each resulting word becomes one token
- B) One character: the model reads text a letter at a time, so a token
  is always exactly a single letter or symbol
- C) One sentence: the tokenizer cuts text at full stops, so the model
  processes a whole sentence as one unit
- D) A chunk from a fixed vocabulary, often a piece of a word, that the
  tokenizer maps to an integer id

### Answer

D

### Why

Subword tokenizers keep frequent words whole and split rare words into
known pieces ("annoyingly" → "annoying" + "ly" in the HF course), so the
vocabulary stays fixed while any text stays encodable. Each piece has an
integer id; the model only ever sees those ids.

### Why not

- A) The "tokens are words" misconception; GPT-2 splits `unbelievably`
  into 4 tokens.
- B) Character-level models exist, but mainstream LLM tokenizers merge
  characters into larger pieces.
- C) Sentences are far too many to fit in a fixed vocabulary.

## ai-fundamentals-L1-03-tokens-basics-q02

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q02
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: predict-output
difficulty: 2
tags: [tokenizer, whitespace, gpt2]
source: https://huggingface.co/learn/llm-course/chapter6/4
last-verified: 2026-09-26
status: verified
```

### Stem

What does the GPT-2 tokenizer print for `"Hello world"`?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
print(tok.encode("Hello world").tokens)
```

### Options

- A) `['Hello', ' ', 'world']`
- B) `['Hello', 'Ġworld']`
- C) `['Hello', 'world']`
- D) `['Hel', 'lo', 'Ġwor', 'ld']`

### Answer

B

### Why

GPT-2's pre-tokenizer keeps each space attached to the *following* word and
displays it as `Ġ`, so decoding restores the original spacing. Common
words like "Hello" and " world" are single tokens.

### Why not

- A) Spaces are not separate tokens here; they are folded into the next
  token.
- C) Drops the space entirely, which is BERT-style behavior; GPT-2 keeps it
  so text can be reconstructed.
- D) Frequent words are not split; only rare strings break into pieces.

## ai-fundamentals-L1-03-tokens-basics-q03

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q03
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: predict-output
difficulty: 2
tags: [subwords, token-count]
source: https://huggingface.co/learn/llm-course/chapter2/4
last-verified: 2026-09-26
status: verified
```

### Stem

How many tokens does GPT-2 use for this one English word?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
print(len(tok.encode("unbelievably").ids))
```

### Options

- A) `1`
- B) `12`
- C) `4`
- D) `3`

### Answer

C

### Why

The tokens are `['un', 'bel', 'iev', 'ably']`. A less common word is built
from known subword pieces, so one word can cost several tokens, and token
counts, not word counts, drive context limits and cost.

### Why not

- A) Assumes every word is one token.
- B) Counts characters; byte-level BPE merges characters into larger
  pieces.
- D) Guesses a morpheme split (`un` + `believ` + `ably`); the tokenizer
  follows learned merge frequencies, not linguistics.

## ai-fundamentals-L1-03-tokens-basics-q04

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q04
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: mcq
difficulty: 1
tags: [token-ids, embeddings]
source: https://arxiv.org/abs/1706.03762
last-verified: 2026-09-26
status: verified
```

### Stem

After tokenization, what does the model actually receive as input?

### Options

- A) A list of integer token ids, each used to look up a learned vector
- B) The raw UTF-8 text string, which the model reads left to right
- C) A dictionary definition of each word, fetched from a stored lexicon
- D) A set of the words present, with their order dropped to save memory

### Answer

A

### Why

The Transformer paper: "we use learned embeddings to convert the input
tokens and output tokens to vectors". Each id indexes a row of the
embedding table; everything after that is arithmetic on vectors.

### Why not

- B) Neural networks compute on numbers; text must be converted to ids
  first.
- C) The "model consults a dictionary or database" misconception; meaning
  lives in learned vectors, not a lexicon.
- D) Order matters and is kept; transformers add positional information
  precisely because it matters.

## ai-fundamentals-L1-03-tokens-basics-q05

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q05
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: predict-output
difficulty: 2
tags: [case-sensitivity, token-ids]
source: https://huggingface.co/docs/tokenizers/quicktour
last-verified: 2026-09-26
status: verified
```

### Stem

What does this print?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
print(tok.encode("Hello").ids == tok.encode("hello").ids)
```

### Answer

`False`

### Why

GPT-2 does no lowercasing, so `Hello` (id 15496) and `hello` (id 31373) are
different vocabulary entries with different learned vectors. To the model
they are as distinct as any two tokens; any similarity must be learned.

## ai-fundamentals-L1-03-tokens-basics-q06

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q06
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: predict-output
difficulty: 2
tags: [whitespace, token-ids, gpt2]
source: https://huggingface.co/learn/llm-course/chapter6/4
last-verified: 2026-09-26
status: verified
```

### Stem

What does this print?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
print(tok.encode("Hello").ids, tok.encode(" Hello").ids)
```

### Options

- A) `[15496] [15496]`
- B) `[15496] [220, 15496]`
- C) `[15496, 220] [15496]`
- D) `[15496] [18435]`

### Answer

D

### Why

With GPT-2's byte-level BPE the leading space is part of the token
(`ĠHello`), which is a separate vocabulary entry with its own id. A stray
space in a prompt therefore changes the token sequence the model sees.

### Why not

- A) Assumes whitespace is stripped before lookup, as in BERT-style
  tokenizers.
- B) Assumes the space becomes its own token followed by the same word; for
  common words GPT-2 merges the space into the word token.
- C) Attaches the space to the end of the word; GPT-2 attaches it to the
  start of the following word.

## ai-fundamentals-L1-03-tokens-basics-q07

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q07
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: mcq
difficulty: 2
tags: [letter-counting, tokens, llm-limits]
source: https://huggingface.co/learn/llm-course/chapter6/5
last-verified: 2026-09-29
status: verified
```

### Stem

GPT-2's tokenizer turns `strawberry` into `['st', 'raw', 'berry']`. Why is
counting the letter `r` in that word hard for a token-based model?

### Options

- A) The model reads each letter correctly, but its answer is randomized
  by sampling, which makes the final count unreliable
- B) The model receives three token ids, not ten letters, so the spelling
  inside each token is never shown to it directly
- C) The letter `r` is a reserved control token in the vocabulary, so the
  tokenizer strips it out before the model can see it
- D) The model counts correctly, but the tokenizer's decoder merges
  repeated letters when turning the answer back into text

### Answer

B

### Why

The model sees integer ids for `st`, `raw` and `berry`; which letters make
up each piece is not part of the input and can only be picked up
indirectly from training data. Character-level questions cut across token
boundaries the model never observes.

### Why not

- A) Sampling adds variation, but greedy decoding can miscount too,
  because the letters were never in the input.
- C) `r` is ordinary text; control tokens are special strings like
  `<|endoftext|>`.
- D) Decoding reproduces the tokens' text exactly; nothing merges repeated
  letters.

## ai-fundamentals-L1-03-tokens-basics-q08

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q08
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: fill-blank
difficulty: 1
tags: [decode, token-ids]
source: https://huggingface.co/learn/llm-course/chapter2/4
last-verified: 2026-09-26
status: verified
```

### Stem

Fill the blank to turn token ids back into text.

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
ids = tok.encode("Hello world").ids
print(repr(tok.____(ids)))
```

### Answer

`decode`

### Why

`decode` maps ids back to tokens and joins them into a string, printing
`'Hello world'`. Generation works the same way: the model emits ids, and
`decode` turns them into the text you read.

## ai-fundamentals-L1-03-tokens-basics-q09

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q09
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: mcq
difficulty: 1
tags: [context-window, tokens]
source: https://arxiv.org/abs/2005.14165
last-verified: 2026-09-26
status: verified
```

### Stem

A model's documentation lists its context window as a single number. What
unit is that number counted in?

### Options

- A) Characters, including spaces and punctuation
- B) Words, as separated by whitespace in the text
- C) Tokens, as produced by the model's tokenizer
- D) Kilobytes of UTF-8 text sent in the request

### Answer

C

### Why

The model processes a sequence of token ids, so its window is a limit on
sequence length in tokens (the GPT-3 paper: "a context window of nctx =
2048 tokens"). The same text can cost very different token counts under
different tokenizers.

### Why not

- A) Characters are only indirectly related; one token can span many
  characters.
- B) Words and tokens differ; a rare word can take several tokens.
- D) Byte size is a transport measure, not what the model's sequence
  length counts.

## ai-fundamentals-L1-03-tokens-basics-q10

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q10
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: predict-output
difficulty: 2
tags: [numbers, arithmetic, tokens]
source: https://huggingface.co/learn/llm-course/chapter6/5
last-verified: 2026-09-26
status: verified
```

### Stem

How does GPT-2 tokenize an arithmetic prompt?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
print(tok.encode("12345 + 67890").tokens)
```

### Options

- A) `['123', '45', 'Ġ+', 'Ġ6', '78', '90']`
- B) `['12345', 'Ġ+', 'Ġ67890']`
- C) `['1', '2', '3', '4', '5', 'Ġ+', 'Ġ6', '7', '8', '9', '0']`
- D) `['12', '345', 'Ġ+', 'Ġ67', '890']`

### Answer

A

### Why

BPE splits numbers wherever its learned merges happen to fall, so digit
chunks do not line up with place value (`123|45` versus `6|78|90`). The
model must learn arithmetic over these irregular chunks, one reason
multi-digit math is error-prone.

### Why not

- B) Assumes every number is one token; the vocabulary cannot hold every
  number.
- C) Assumes digit-by-digit tokens; GPT-2 merges frequent digit groups.
- D) Assumes splits aligned to thousands separators; BPE has no notion of
  place value.

## ai-fundamentals-L1-03-tokens-basics-q11

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q11
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: debug-snippet
difficulty: 2
tags: [token-count, context-window, estimation]
source: https://huggingface.co/docs/tokenizers/quicktour
last-verified: 2026-09-26
status: verified
```

### Stem

A service guards the model's context limit by counting words. For this
string it counts 4 but the prompt uses 24 tokens. What is the bug?

### Code

```python
from tokenizers import Tokenizer
tok = Tokenizer.from_pretrained("gpt2")
text = "See https://example.com/api/v2/users?id=42&sort=desc for details."
print(len(text.split()), len(tok.encode(text).ids))
```

### Options

- A) `split()` without an argument splits on every character, so it
  undercounts; passing `" "` explicitly would fix the estimate
- B) It counts whitespace-separated words, but the limit is in tokens, and
  URLs, symbols and code split into many tokens each
- C) The tokenizer adds hidden start and end tokens to every prompt, which
  account for the extra 20 tokens in the count
- D) The URL is percent-encoded before tokenization, turning each symbol
  into three characters that become three tokens

### Answer

B

### Why

The run prints `4 24`: the URL alone becomes 20 tokens (`https`, `://`,
`example`, `.`, `com`, `/`, …). Words are a poor proxy for tokens,
especially for code, URLs and non-English text; count with the model's own
tokenizer.

### Why not

- A) `split()` with no argument splits on runs of whitespace, not on every
  character; `" "` would give the same 4.
- C) GPT-2's tokenizer adds no special tokens here; every id comes from
  the text.
- D) Nothing percent-encodes the text; the tokenizer sees the raw
  characters.

## ai-fundamentals-L1-03-tokens-basics-q12

```yaml
id: ai-fundamentals-L1-03-tokens-basics-q12
skill: ai-fundamentals
level: L1
lesson: ai-fundamentals-L1-03-tokens-basics
format: mcq
difficulty: 2
tags: [byte-level-bpe, unknown-token, vocabulary]
source: https://huggingface.co/learn/llm-course/chapter6/5
last-verified: 2026-09-26
status: verified
```

### Stem

A user types a made-up product name, `Zorblax`, that never appeared in
training. What does GPT-2's byte-level BPE tokenizer do with it?

### Options

- A) Splits it into smaller known pieces, here `['Z', 'or', 'bl', 'ax']`
- B) Replaces the whole word with a single `[UNK]` unknown-word token
- C) Adds `Zorblax` to its vocabulary as a new entry with a fresh id
- D) Raises an error, because the word is not in the vocabulary file

### Answer

A

### Why

Byte-level BPE's base vocabulary is all 256 byte values, so "every
character you can think of will still be included and not end up being
converted to the unknown token" (HF course). Unseen words fall back to
smaller merges, down to single bytes if needed.

### Why not

- B) `[UNK]` is how word-level vocabularies fail; GPT-2's vocabulary has no
  `[UNK]` token at all.
- C) The vocabulary is fixed after training; the model has no vector for a
  new id.
- D) Byte fallback guarantees every string is encodable.
