---
lesson: agentic-engineering-L1-05-rag-basics
title: Retrieval-augmented generation basics
skill: agentic-engineering
track: retrieval-rag
level: L1
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L1-05-rag-basics-q01

```yaml
id: agentic-engineering-L1-05-rag-basics-q01
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: mcq
difficulty: 1
tags: [rag, parametric-memory, non-parametric-memory]
source: https://arxiv.org/abs/2005.11401
last-verified: 2026-09-26
status: verified
```

### Stem

The original RAG paper (Lewis et al.) combines two kinds of memory. What is
its *non-parametric* memory?

### Options

- A) The facts the pre-trained seq2seq model absorbed into its weights during training on its corpus
- B) A dense vector index of Wikipedia that a pre-trained neural retriever searches at answer time
- C) A cache of previous answers that the system replays whenever a new question closely matches an old one
- D) A short-term scratchpad in the prompt where the model writes intermediate reasoning between steps

### Answer

B

### Why

The paper pairs parametric memory (a pre-trained seq2seq model) with
non-parametric memory: a dense vector index of Wikipedia accessed by a
neural retriever. Knowledge that lives outside the weights can be inspected,
cited, and replaced without retraining.

### Why not

- A) That is the parametric memory, the other half of the design.
- C) Answer caching is an optimization, not retrieval of source knowledge.
- D) A scratchpad holds reasoning, not an external knowledge store.

## agentic-engineering-L1-05-rag-basics-q02

```yaml
id: agentic-engineering-L1-05-rag-basics-q02
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: mcq
difficulty: 2
tags: [rag, provenance, knowledge-updates]
source: https://arxiv.org/abs/2005.11401
last-verified: 2026-09-26
status: verified
```

### Stem

Your product documentation changes every week. Which RAG property, named in
the original paper, makes it the better fit than baking the docs into model
weights?

### Options

- A) Retrieval makes generation deterministic, so the same question always produces an identical answer
- B) Retrieved text is exempt from context-window limits, because it is stored in the index, not the prompt
- C) Retrieval removes the need for a language model at all once the index is large and dense enough
- D) The index can be updated without retraining, and answers can point to the passages they came from

### Answer

D

### Why

The paper names two advantages over parametric-only models: updating world
knowledge (swap or re-index documents) and provenance for decisions
(retrieved passages are evidence). Weekly doc changes are an index refresh,
not a training run.

### Why not

- A) Retrieval changes what the model sees, not whether sampling is
  deterministic.
- B) Retrieved passages are inserted into the prompt and count toward the
  window like any other input.
- C) The generator still writes the answer; retrieval only supplies
  evidence.

## agentic-engineering-L1-05-rag-basics-q03

```yaml
id: agentic-engineering-L1-05-rag-basics-q03
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: predict-output
difficulty: 2
tags: [chunking, overlap]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

A fixed-size chunker with overlap splits a 1,000-character document. What
does this print?

### Code

```python
def chunk(text, size, overlap):
    step = size - overlap
    return [text[i:i + size] for i in range(0, len(text), step)]

doc = "x" * 1000
parts = chunk(doc, size=400, overlap=100)
print(len(parts), [len(p) for p in parts])
```

### Answer

`4 [400, 400, 400, 100]`

### Why

The window advances by `size - overlap` = 300 characters, so chunks start at
0, 300, 600 and 900. The last start still produces a 100-character tail
that lies entirely inside the previous chunk's overlap: a redundant chunk
whose text is already indexed in full, which a naive loop emits anyway.

### Verified-output

```text
4 [400, 400, 400, 100]
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L1-05-rag-basics-q04

```yaml
id: agentic-engineering-L1-05-rag-basics-q04
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: predict-output
difficulty: 2
tags: [embeddings, cosine-similarity, retrieval]
source: https://scikit-learn.org/stable/modules/generated/sklearn.metrics.pairwise.cosine_similarity.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Toy two-dimensional embeddings rank chunks for a query by cosine
similarity. Which chunk name does this print?

### Code

```python
import math

def cos(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))

query = [1.0, 0.0]
chunks = {"refunds": [0.9, 0.1], "shipping": [0.1, 0.9], "returns": [2.0, 1.0]}
ranked = sorted(chunks, key=lambda k: cos(query, chunks[k]), reverse=True)
print(ranked[0])
```

### Answer

`refunds`

### Why

Cosine similarity is the normalized dot product, `<a, b> / (|a| * |b|)`,
so it compares direction, not magnitude: `refunds` scores about 0.994 and
`returns` about 0.894. The raw dot product would have picked `returns` (2.0
against 0.9), which is the trap: an inner-product index (the original RAG
retriever uses Maximum Inner Product Search) ranks the same unnormalized
vectors differently.

### Verified-output

```text
refunds
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L1-05-rag-basics-q05

```yaml
id: agentic-engineering-L1-05-rag-basics-q05
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: fill-blank
difficulty: 1
tags: [chunking, overlap]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Chunks of `size` characters should share `overlap` characters with the
previous chunk. Fill the blank so the window advances correctly.

### Code

```python
step = size - ____
chunks = [text[i:i + size] for i in range(0, len(text), step)]
```

### Answer

`overlap`

### Why

Advancing by `size - overlap` makes each chunk re-include the last
`overlap` characters of the one before, so a sentence no longer than
`overlap` that is cut at a boundary still appears whole in the next chunk.
Advancing by `size` gives zero overlap; advancing by `overlap` makes each
chunk repeat most of the one before.

## agentic-engineering-L1-05-rag-basics-q06

```yaml
id: agentic-engineering-L1-05-rag-basics-q06
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: debug-snippet
difficulty: 2
tags: [chunk-context, contextual-retrieval]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

The query "ACME Q2 2023 revenue growth" never retrieves this chunk, even
though it holds the answer. What is the underlying problem?

### Code

```text
chunk_0417: "The company's revenue grew by 3% over the previous quarter."
```

### Options

- A) The chunk is too short to embed; embedding models return a zero vector for any single sentence
- B) Numbers such as "3%" are stripped by embedding models, so the chunk cannot match any growth query
- C) Chunking cut the chunk off from the context that names the company and period, so nothing matches
- D) The query uses "ACME", and retrievers ignore capitalized words because they treat them as noise

### Answer

C

### Why

Chunking for efficiency removes surrounding context; this exact sentence is
the contextual-retrieval post's example of a chunk that does not say which
company or which quarter. The fix it describes is to prepend chunk-specific
explanatory context before embedding and BM25 indexing.

### Why not

- A) Single sentences embed fine; the vector simply lacks the right
  content.
- B) Numbers are tokens like any other; the missing entity is the problem.
- D) Capitalized names are often the most discriminative terms, not noise.

## agentic-engineering-L1-05-rag-basics-q07

```yaml
id: agentic-engineering-L1-05-rag-basics-q07
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: mcq
difficulty: 2
tags: [bm25, lexical-search, hybrid-retrieval]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Support engineers search for "error code TS-999" and embedding search keeps
returning generic error-handling pages. Why add a lexical (BM25) index?

### Options

- A) Lexical matching finds exact identifiers like "TS-999" that semantic similarity can miss
- B) BM25 understands synonyms better than embeddings, so it matches "fault" to "error"
- C) BM25 needs no index at all, so exact queries skip the whole retrieval pipeline and run faster
- D) Embeddings cannot represent hyphens, so any query with a hyphen fails without BM25

### Answer

A

### Why

Embeddings capture meaning, which is why a generic error page looks
"similar"; they can miss exact matches of rare identifiers. The
contextual-retrieval post uses "Error code TS-999" as its example of why
combining embeddings with BM25 beats either alone.

### Why not

- B) Synonym matching is the embedding side's strength; BM25 is term
  matching.
- C) BM25 is an index over terms; it is a second retrieval path, not a
  shortcut around one.
- D) Hyphens are just characters; the issue is similarity ranking, not
  representation.

## agentic-engineering-L1-05-rag-basics-q08

```yaml
id: agentic-engineering-L1-05-rag-basics-q08
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: mcq
difficulty: 2
tags: [when-not-to-rag, long-context, prompt-caching]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

An internal FAQ totals about 120,000 tokens and changes monthly. A teammate
starts designing chunking, embeddings and a vector database. What does
Anthropic's contextual-retrieval post suggest first?

### Options

- A) Fine-tune a model on the FAQ, since retrieval is overkill for any corpus under a million tokens
- B) Build the full pipeline anyway, because retrieval always beats long context on answer quality
- C) Put the whole FAQ in the prompt, using prompt caching to keep that affordable across requests
- D) Split the FAQ across several parallel models and merge their answers into one final reply

### Answer

C

### Why

The post notes that for knowledge bases under 200,000 tokens you can often
skip RAG and include the entire knowledge base in the prompt, with prompt
caching making it cheaper and faster. Retrieval earns its complexity when
the corpus outgrows that.

### Why not

- A) Fine-tuning bakes in content that changes monthly and loses
  provenance.
- B) "Retrieval always wins" ignores the added failure mode of missed
  chunks.
- D) Parallel fan-out adds cost and a merge problem without need.

## agentic-engineering-L1-05-rag-basics-q09

```yaml
id: agentic-engineering-L1-05-rag-basics-q09
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: what-breaks
difficulty: 2
tags: [hallucination, grounding, empty-retrieval]
source: https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations
last-verified: 2026-09-26
status: verified
```

### Stem

What is the most likely failure on questions the knowledge base does not
cover?

### Scenario

The RAG prompt says: "Answer the question using the documents below. Always
give a complete, confident answer." For off-topic questions the retriever
still returns its five nearest, irrelevant chunks.

### Options

- A) A fluent, confident answer that is not supported by any of the retrieved chunks
- B) An API error, because the retrieved chunks do not match the question's topic
- C) A refusal every time, since the model detects irrelevant chunks automatically and stops
- D) A verbatim copy of the first chunk, since the model must use the documents

### Answer

A

### Why

Top-k retrieval always returns something, and the prompt forbids admitting
uncertainty, so the model is pushed to answer anyway. The hallucination
guide's first technique is to allow "I don't know" explicitly, and to
ground answers in quotes that must exist in the documents.

### Why not

- B) Relevance is not checked by the API; irrelevant text is still valid
  input.
- C) Models may notice, but the prompt instructs the opposite; nothing
  guarantees a refusal.
- D) Copying is possible but not the typical failure; a synthesized
  unsupported answer is.

## agentic-engineering-L1-05-rag-basics-q10

```yaml
id: agentic-engineering-L1-05-rag-basics-q10
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: debug-snippet
difficulty: 2
tags: [citations, provenance, prompt-structure]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices
last-verified: 2026-09-26
status: verified
```

### Stem

Reviewers cannot check the bot's answers because it never says which page a
claim came from. What is the defect in how context is assembled?

### Code

```python
context = "\n\n".join(chunk.text for chunk in top_chunks)
prompt = f"{context}\n\nAnswer the question and cite your sources: {question}"
```

### Options

- A) The chunks are joined with blank lines, which the model reads as the end of the prompt and stops early
- B) Source metadata is dropped, so the model has nothing to cite; wrap each chunk with its source in tags
- C) The question comes after the context, and the model can cite only material that appears after a question
- D) Citation needs a temperature of 0, and the default sampling settings make citations come out random

### Answer

B

### Why

Only `chunk.text` reaches the prompt, so page names and URLs never exist in
context; asking for citations cannot recover them. The prompting guide's
pattern wraps each document in `<document>` tags with `<source>` and
`<document_content>` subtags so claims can be attributed.

### Why not

- A) Blank lines do not end a prompt.
- C) Context-before-question is the recommended order for long inputs.
- D) Sampling settings do not create or remove metadata that was never
  provided.

## agentic-engineering-L1-05-rag-basics-q11

```yaml
id: agentic-engineering-L1-05-rag-basics-q11
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: order-steps
difficulty: 1
tags: [rag-pipeline, indexing, retrieval]
source: https://arxiv.org/abs/2005.11401
last-verified: 2026-09-26
status: verified
```

### Stem

Order a basic embedding-based RAG pipeline from indexing to answer.

### Steps

- A) Embed the user's query into the same vector space as the chunks
- B) Split the documents into chunks
- C) Generate the answer from the question plus retrieved chunks
- D) Embed each chunk and store the vectors in an index
- E) Retrieve the top-k chunks most similar to the query vector

### Answer

B, D, A, E, C

### Why

Indexing happens once ahead of time (chunk, embed, store); each question
then embeds the query, retrieves nearest chunks, and conditions generation
on them. Query and chunk vectors must live in one space: either one
embedding model, or a jointly trained query/document encoder pair, as in the
RAG paper's DPR retriever.

## agentic-engineering-L1-05-rag-basics-q12

```yaml
id: agentic-engineering-L1-05-rag-basics-q12
skill: agentic-engineering
level: L1
lesson: agentic-engineering-L1-05-rag-basics
format: mcq
difficulty: 2
tags: [agentic-search, semantic-search]
source: https://claude.com/blog/building-agents-with-the-claude-agent-sdk
last-verified: 2026-09-26
status: verified
```

### Stem

You are building an agent that works over a code repository and has a
shell. The Agent SDK article compares agentic search (grep, file reads)
with semantic search. What does it recommend?

### Options

- A) Use semantic search only, since embedding search is both faster and more accurate than grep on code
- B) Use neither: load the entire repository into the prompt at the start of every single session instead
- C) Build both from day one and let the model pick at random, so their failure modes average out
- D) Start with agentic search, which is more transparent and accurate, and add semantic search if needed

### Answer

D

### Why

The article describes agentic search as more accurate and transparent, and
semantic search as faster but requiring maintenance and losing clarity. Its
recommendation is to start with agentic search and add semantic search only
when speed demands it.

### Why not

- A) Speed is semantic search's advantage; accuracy and transparency are
  the agentic side's.
- B) Loading everything collides with context limits and context rot.
- C) Random selection is not a retrieval strategy; the article sequences
  them.
