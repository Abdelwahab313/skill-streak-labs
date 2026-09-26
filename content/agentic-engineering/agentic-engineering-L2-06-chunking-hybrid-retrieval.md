---
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
title: Chunking & hybrid retrieval
skill: agentic-engineering
track: retrieval-rag
level: L2
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q01

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q01
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: predict-output
difficulty: 2
tags: [chunking, overlap, sentence-chunking]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

A sentence-level chunker groups 10 sentences into chunks of 4 with an
overlap of 1. What does it print?

### Code

```python
def chunk_sentences(sentences, per_chunk, overlap):
    step = per_chunk - overlap
    chunks = []
    for start in range(0, len(sentences), step):
        chunks.append(sentences[start:start + per_chunk])
        if start + per_chunk >= len(sentences):
            break
    return chunks

sents = [f"s{i}" for i in range(1, 11)]
for c in chunk_sentences(sents, per_chunk=4, overlap=1):
    print(c)
```

### Options

- A) Three chunks `s1–s4`, `s5–s8`, `s9–s10`, with no sentence repeated across chunks
- B) Three chunks `s1–s4`, `s4–s7`, `s7–s10`, with `s4` and `s7` each in two chunks
- C) Four chunks `s1–s4`, `s4–s7`, `s7–s10`, `s10`, the last holding a single sentence
- D) Four chunks `s1–s4`, `s2–s5`, `s3–s6`, `s4–s7`, each shifted by a single sentence

### Answer

B

### Why

The window advances by `per_chunk - overlap` = 3 sentences, so chunks start
at s1, s4 and s7; the third chunk reaches the end, and the explicit `break`
stops the redundant single-sentence tail a naive loop would emit. Boundary
sentences appearing in two chunks is the point of overlap: a two-sentence
fact that straddles a boundary still appears whole in one chunk.

### Why not

- A) That is zero overlap (step 4).
- C) The `break` prevents the trailing `s10` chunk.
- D) That is a step of 1, i.e. an overlap of 3.

### Verified-output

```text
['s1', 's2', 's3', 's4']
['s4', 's5', 's6', 's7']
['s7', 's8', 's9', 's10']
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q02

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q02
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: predict-output
difficulty: 2
tags: [lexical-search, exact-match, identifiers]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

A toy lexical scorer counts shared terms between query and document. Which
document id does it print?

### Code

```python
def keyword_score(query, text):
    q = set(query.lower().split())
    return len(q & set(text.lower().split()))

docs = {
    "d1": "Troubleshooting login failures and session timeouts",
    "d2": "Error TS-999 means the license server is unreachable",
    "d3": "General guide to common error messages",
}
query = "what does TS-999 mean"
print(max(docs, key=lambda d: keyword_score(query, docs[d])))
```

### Answer

`d2`

### Why

Only d2 shares a term with the query, the identifier `ts-999` (note that
"means" does not match "mean" without stemming). Exact rare tokens like
error codes are where lexical retrieval shines and embeddings can drift to
generically "error-ish" pages, which is why the contextual-retrieval post
combines BM25 with embeddings.

### Verified-output

```text
d2
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q03

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q03
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: mcq
difficulty: 2
tags: [hybrid-retrieval, rank-fusion]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Your pipeline now gets one ranked list from BM25 and another from
embedding search for each query. What does the contextual-retrieval post
do with the two lists?

### Options

- A) Use BM25 for short queries and embeddings for long ones, never both for the same query
- B) Keep the embedding list and use BM25 only to break ties between equal similarity scores
- C) Concatenate both lists and pass all of them to the model, duplicates included, unranked
- D) Combine and deduplicate them with rank fusion before choosing the chunks to pass on

### Answer

D

### Why

The post's pipeline finds top chunks by exact match (BM25) and by semantic
similarity (embeddings), then combines and deduplicates the results using
rank fusion techniques. The two retrievers fail differently, so merging
their rankings recovers chunks either one alone would miss.

### Why not

- A) Switching by query length throws away one signal on every query.
- B) Tie-breaking uses BM25 so rarely that exact-match wins are lost.
- C) Duplicates waste context and unranked lists lose the ordering signal.

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q04

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q04
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: mcq
difficulty: 3
tags: [bm25, tf-idf]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

How does BM25 improve on plain TF-IDF term weighting, as the
contextual-retrieval post summarizes it?

### Options

- A) It accounts for document length and saturates term frequency, so common words cannot dominate
- B) It replaces term counts with dense vectors learned by a neural network trained on click data
- C) It adds a synonym dictionary, so that "error" and "fault" count as the same term in scoring
- D) It weights terms by where they appear, counting words in the title ten times more than the body

### Answer

A

### Why

The post describes BM25 as refining TF-IDF by considering document length
and applying a saturation function to term frequency, which helps prevent
common words from dominating results. The tenth occurrence of a word adds
far less than the first, and long documents do not win just by being long.

### Why not

- B) Dense learned vectors are the embedding side of hybrid search.
- C) BM25 matches terms lexically; synonyms are the semantic side's job.
- D) Field weighting is an optional extension, not what defines BM25.

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q05

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q05
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: mcq
difficulty: 3
tags: [contextual-retrieval, chunk-context]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

What exactly does "contextual retrieval" change in the indexing pipeline?

### Options

- A) It stores each chunk alongside the full document, so retrieval can return the whole file instead
- B) It rewrites every user query with a model before search, so the query carries document context
- C) It prepends a short model-written context (about 50–100 tokens) to each chunk before indexing
- D) It merges neighboring chunks into larger ones until each is long enough to carry its own context

### Answer

C

### Why

For each chunk, a model is given the whole document and asked for a short,
succinct context that situates the chunk within it; that text (typically
50–100 tokens) is prepended to the chunk before building both the embedding
index and the BM25 index. The chunk now carries the company, period or
section it was cut away from.

### Why not

- A) Returning whole files defeats chunking and floods the context.
- B) Query rewriting is a different technique; this one enriches chunks.
- D) Bigger chunks dilute relevance; the post adds targeted context
  instead.

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q06

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q06
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: debug-snippet
difficulty: 3
tags: [contextual-bm25, indexing]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

After adding contextual retrieval, semantic queries improve but exact
queries like "ACME Q2 2023 revenue" still miss. What was left out?

### Code

```python
for chunk in chunks:
    ctx = contextualize(document, chunk)          # 50-100 token situating text
    vector_index.add(chunk.id, embed(ctx + "\n\n" + chunk.text))
    bm25_index.add(chunk.id, chunk.text)
```

### Options

- A) The context must be appended after the chunk text, because embeddings weight the final tokens most
- B) `contextualize` should receive only the chunk, since passing the whole document leaks unrelated text
- C) The BM25 index should be dropped, since contextual embeddings make lexical search redundant
- D) BM25 indexes the raw chunk; the context must be prepended there too (Contextual BM25)

### Answer

D

### Why

The technique is Contextual Embeddings and Contextual BM25: the prepended
context goes into both indexes. Here only the vector index sees "ACME" and
"Q2 2023", so exact-term search still runs on the context-free chunk.

### Why not

- A) Placement at the front is the documented approach; order is not the
  bug here.
- B) The whole document is what lets the model write situating context.
- C) The post's best results combine both; BM25 still catches exact
  matches.

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q07

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q07
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: mcq
difficulty: 3
tags: [reranking, latency-tradeoff]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

The post adds a reranking step: retrieve about 150 candidate chunks, score
them with a reranker, keep the top 20. What is the tradeoff being made?

### Options

- A) Higher recall from a larger candidate pool, paid for by sending all 150 chunks to the answer model
- B) Better precision in the final 20, paid for with an extra model call that adds latency and cost
- C) Lower cost overall, since the reranker replaces the embedding model and removes a whole stage
- D) Deterministic answers, since a reranker makes the same final chunk set appear for every query

### Answer

B

### Why

A reranker scores each candidate against the query more carefully than the
first-stage retrievers can, so the 20 chunks that reach the prompt are more
relevant. It runs at query time on 150 candidates, so the post frames it as
a latency and cost tradeoff to tune per domain.

### Why not

- A) Only the top 20 go to the answer model; that is the point of
  reranking.
- C) Reranking is an added stage; first-stage retrieval still runs.
- D) Reranking changes which chunks win per query; it does not make
  results identical across queries.

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q08

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q08
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: what-breaks
difficulty: 3
tags: [top-k, recall]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

To save tokens a team cuts `top_k` from 20 to 3. What breaks first?

### Scenario

Many questions need facts from two or three different sections of a policy
manual, and relevant chunks often rank 4th to 10th in first-stage
retrieval.

### Options

- A) Recall drops: needed chunks fall outside the top 3, so answers go incomplete or unsupported
- B) Precision drops: the three chunks are now less relevant than when twenty chunks were retrieved
- C) Latency rises, because retrievers take longer to produce a shorter ranked list of results
- D) Nothing measurable, since the model fills gaps accurately from its own parametric knowledge

### Answer

A

### Why

A smaller k keeps only the highest-ranked chunks, so any needed chunk
ranked lower is simply never seen. The contextual-retrieval post tested
passing 5, 10 and 20 chunks and found 20 the most effective; the cost of
missing evidence usually outweighs the tokens saved.

### Why not

- B) The top 3 are the same top 3; precision of what remains does not
  fall.
- C) Retrieval cost does not rise when fewer results are kept.
- D) Filling gaps from parametric memory is how unsupported answers
  happen.

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q09

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q09
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: predict-output
difficulty: 2
tags: [deduplication, hybrid-retrieval]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Before fusion, a pipeline unions the two top-3 lists and removes duplicates
while keeping first-seen order. What does it print?

### Code

```python
bm25_top = ["d2", "d7", "d1"]
dense_top = ["d1", "d4", "d2"]
merged = list(dict.fromkeys(bm25_top + dense_top))
print(merged)
```

### Answer

`['d2', 'd7', 'd1', 'd4']`

### Why

`dict.fromkeys` keeps the first occurrence of each key in insertion order,
so the six hits collapse to four unique chunks. Deduplicating matters
because chunks found by both retrievers would otherwise occupy two context
slots; note that plain first-seen order is not rank fusion, since it lets
BM25's list dominate.

### Verified-output

```text
['d2', 'd7', 'd1', 'd4']
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q10

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q10
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: debug-snippet
difficulty: 2
tags: [chunk-boundaries, chunking]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Answers about pricing tables are often half right. The chunker is below.
What is the most likely cause?

### Code

```python
def chunk(text):
    return [text[i:i + 500] for i in range(0, len(text), 500)]   # 500 chars, no overlap
```

### Options

- A) 500 characters is too short for embedding models, which only accept inputs of 512 tokens or more
- B) The list comprehension drops the final partial chunk, so the end of each document is never indexed
- C) Fixed cuts with no overlap split tables and sentences, so no chunk holds a complete table row set
- D) Character slicing corrupts multi-byte characters, so non-ASCII prices become unreadable symbols

### Answer

C

### Why

Blind fixed-size cuts land mid-row and mid-sentence, and with zero overlap
the pieces of a split table never appear together. The contextual-retrieval
post lists chunk size, boundary and overlap as the first implementation
considerations; structure-aware boundaries (per table, per section) or
overlap keep units intact.

### Why not

- A) Embedding models accept short inputs; there is no such minimum.
- B) The slice includes the final partial chunk (`text[i:i+500]` past the
  end is just shorter).
- D) Python slices strings by code point, so characters are not split.

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q11

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q11
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: what-breaks
difficulty: 3
tags: [contextual-retrieval, prompt-caching, cost]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

What makes this contextualization job far more expensive than the post's
estimate?

### Scenario

A 300-page manual is split into 2,000 chunks. For each chunk the job sends
the entire manual plus that chunk to a model to write its situating
context, with no prompt caching configured.

### Options

- A) The model rejects repeated documents, so every chunk after the first returns an error and is retried
- B) The whole manual is paid as fresh input 2,000 times; caching it once is what makes the job cheap
- C) Output tokens dominate, because each context note is thousands of tokens long for every chunk
- D) Embedding 2,000 chunks costs more than generation, so the embedding step is the expensive part

### Answer

B

### Why

Every call repeats the same large document prefix. The post relies on
prompt caching: load the document into the cache once and reference it for
each chunk, which is how it reaches its low one-time cost per million
document tokens. Without caching, the input bill scales with chunks times
document size.

### Why not

- A) Repeated inputs are valid; they are just billed each time.
- C) Context notes are about 50–100 tokens; input dominates.
- D) The dominant cost is the repeated document input to the generator.

## agentic-engineering-L2-06-chunking-hybrid-retrieval-q12

```yaml
id: agentic-engineering-L2-06-chunking-hybrid-retrieval-q12
skill: agentic-engineering
level: L2
lesson: agentic-engineering-L2-06-chunking-hybrid-retrieval
format: order-steps
difficulty: 2
tags: [hybrid-retrieval, reranking, pipeline]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Order the runtime path of a hybrid retrieval pipeline with reranking.

### Steps

- A) Rerank the candidates and keep the top 20
- B) Run BM25 and embedding search for the query
- C) Pass the top chunks to the model with the question
- D) Combine and deduplicate the two result lists with rank fusion

### Answer

B, D, A, C

### Why

Two cheap first-stage retrievers cast a wide net, fusion merges their
rankings without duplicates, the reranker spends more compute on the
merged candidates, and only the best chunks reach the generator's context.
Each stage narrows the set so the expensive steps see fewer items.
