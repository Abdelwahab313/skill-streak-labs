---
lesson: agentic-engineering-L3-04-retrieval-quality
title: "Retrieval quality: reranking & contextual chunks"
skill: agentic-engineering
track: retrieval-rag
level: L3
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L3-04-retrieval-quality-q01

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q01
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: predict-output
difficulty: 3
tags: [recall-at-k, retrieval-eval, failure-rate]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

You score a retriever the way the contextual-retrieval post does: the share
of queries whose relevant chunk is missing from the top k. What does this
print?

### Code

```python
# relevant chunk id per query, and the ranked ids the retriever returned
gold = {"q1": "c7", "q2": "c3", "q3": "c9", "q4": "c1"}
runs = {
    "q1": ["c2", "c7", "c5"],
    "q2": ["c3", "c8", "c4"],
    "q3": ["c4", "c6", "c2"],
    "q4": ["c5", "c9", "c1"],
}
k = 3
hits = sum(gold[q] in runs[q][:k] for q in gold)
print(f"1 - recall@{k} = {1 - hits / len(gold):.2f}")
```

### Answer

`1 - recall@3 = 0.25`

### Why

Only q3 misses its relevant chunk, so recall@3 is 3/4 and the failure rate
is 0.25. The post reports exactly this kind of number, 1 minus recall@20,
because it isolates the retrieval step: a chunk that never reaches the
prompt cannot help the answer, however good the generator is.

### Verified-output

```text
1 - recall@3 = 0.25
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-04-retrieval-quality-q02

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q02
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: mcq
difficulty: 3
tags: [cross-encoder, bi-encoder, reranking]
source: https://sbert.net/examples/sentence_transformer/applications/retrieve_rerank/README.html
last-verified: 2026-09-26
status: verified
```

### Stem

A teammate asks why the pipeline does not simply score all 2 million
passages with the cross-encoder, since it ranks better. What is the reason?

### Options

- A) It scores each query-passage pair jointly, so nothing can be precomputed and millions of pairs are too slow
- B) It outputs one embedding per passage, so a corpus of millions of vectors no longer fits in the search index
- C) It only accepts queries under a fixed length, so long user questions have to go through the bi-encoder
- D) It requires relevance labels at query time, so it cannot score passages that were never judged by humans

### Answer

A

### Why

A cross-encoder passes the query and a passage through the network together
and attends across both, which is why it ranks better and why it is slow:
every pair costs a forward pass. A bi-encoder embeds passages once, ahead of
time, so it can shortlist about 100 candidates cheaply for the cross-encoder
to rerank.

### Why not

- B) A cross-encoder produces a score for a pair, not a reusable passage
  embedding.
- C) Input length limits apply to both encoder types and are not the reason
  for two stages.
- D) Relevance labels are needed for training, not for scoring new pairs.

## agentic-engineering-L3-04-retrieval-quality-q03

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q03
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: what-breaks
difficulty: 4
tags: [hyde, query-expansion, hallucination]
source: https://arxiv.org/abs/2212.10496
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

The team adds Hypothetical Document Embeddings to its support bot. What
goes wrong?

### Scenario

For each question the model writes a hypothetical answer document, which is
embedded to search the corpus. To save a step, the pipeline also passes that
hypothetical document to the answering model as one of the context chunks.

### Options

- A) Retrieval stops working, since a generated document embeds into a different vector space than real ones
- B) False details from the generated document reach the answer, since it is unreal and was only a search probe
- C) Latency doubles for every query, since HyDE must embed the whole corpus again for each hypothetical document
- D) The retriever returns only the hypothetical document, since it is always the nearest neighbor to itself

### Answer

B

### Why

The HyDE paper says the generated document captures relevance patterns but
is unreal and may contain false details; the encoder uses it only to locate
a neighborhood of real documents, which ground the result. Feeding the
fabricated text to the generator as evidence skips that grounding.

### Why not

- A) The hypothetical document is embedded by the same encoder as the
  corpus, which is the point of the method.
- C) Only the hypothetical document is embedded per query; the corpus index
  is built once.
- D) The hypothetical document is a query probe, not an entry in the index.

## agentic-engineering-L3-04-retrieval-quality-q04

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q04
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: mcq
difficulty: 4
tags: [lost-in-the-middle, chunk-ordering, long-context]
source: https://arxiv.org/abs/2307.03172
last-verified: 2026-09-26
status: verified
```

### Stem

Your prompt holds 20 reranked chunks. Given the "Lost in the Middle"
findings, where is the strongest chunk least likely to be used well?

### Options

- A) At the very start of the context, since early tokens fade by the time the question is read at the end
- B) At the very end of the context, since the last chunk is often truncated to make room for the answer
- C) In the middle of the context, since use of relevant information drops when it sits mid-way in long input
- D) Anywhere at all, since position has no effect once a model's context window is large enough to hold it

### Answer

C

### Why

The paper finds performance is often highest when relevant information is
at the beginning or end of the input and degrades significantly when it sits
in the middle, even for long-context models. Ranked chunks should not bury
the best evidence in the middle of the list.

### Why not

- A) The start is one of the two strong positions in the paper's results.
- B) The end is the other strong position; truncation is not the finding.
- D) The paper reports the effect even for explicitly long-context models.

## agentic-engineering-L3-04-retrieval-quality-q05

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q05
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: predict-output
difficulty: 3
tags: [mrr, rank-sensitive-metrics, retrieval-eval]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Same runs as before, now scored by mean reciprocal rank. What does this
print?

### Code

```python
gold = {"q1": "c7", "q2": "c3", "q3": "c9", "q4": "c1"}
runs = {
    "q1": ["c2", "c7", "c5"],
    "q2": ["c3", "c8", "c4"],
    "q3": ["c4", "c6", "c2"],
    "q4": ["c5", "c9", "c1"],
}
rr = []
for q, ranked in runs.items():
    rank = ranked.index(gold[q]) + 1 if gold[q] in ranked else None
    rr.append(1 / rank if rank else 0.0)
print(round(sum(rr) / len(rr), 3))
```

### Answer

`0.458`

### Why

Reciprocal ranks are 1/2, 1, 0 and 1/3, averaging 0.458. Unlike recall@k,
MRR rewards putting the relevant chunk higher, so it moves when a reranker
reorders chunks inside the top k, a change recall@k cannot see.

### Verified-output

```text
0.458
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-04-retrieval-quality-q06

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q06
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: mcq
difficulty: 3
tags: [contextualizer-prompt, glossary, contextual-retrieval]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Contract chunks say "the Supplier" and "Schedule C", which are defined only
in a separate master agreement. The generic contextualizer prompt helps
little. What does the post suggest?

### Options

- A) Drop contextual BM25 and keep only contextual embeddings, since legal terms confuse lexical matching
- B) Replace the per-chunk context with one generic summary of the whole document added to every chunk
- C) Raise the number of chunks sent to the model from 20 to 50, so that the definitions get retrieved too
- D) Tailor the contextualizer prompt to the domain, for example by adding a glossary of those key terms

### Answer

D

### Why

The post lists custom contextualizer prompts as an implementation lever and
gives this exact example: include a glossary of key terms that might only
be defined in other documents in the knowledge base. The context generated
per chunk can then name what "the Supplier" is.

### Why not

- A) Exact legal terms are where lexical matching helps most.
- B) The post tried generic document summaries and saw very limited gains.
- C) More chunks adds distraction, and the post found 20 the best of the
  sizes it tried.

## agentic-engineering-L3-04-retrieval-quality-q07

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q07
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: debug-snippet
difficulty: 3
tags: [contextual-bm25, indexing, contextual-retrieval]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

After adding contextual retrieval, semantic queries improved but queries
like "ACME Q2 2023 revenue" still miss. Find the bug in the indexer.

### Code

```python
for chunk in chunks:
    context = situate(document, chunk)        # 50-100 tokens from the model
    vectors.add(embed(context + "\n" + chunk), chunk_id=chunk.id)
    bm25_docs.append(tokenize(chunk.text))    # lexical index
bm25 = BM25Okapi(bm25_docs)
```

### Options

- A) The BM25 index uses the raw chunk, so the company and quarter from the context never reach lexical search
- B) The context is joined with a newline, so the embedding model treats it as a separate unrelated document
- C) The BM25 index is built after the loop, so it only sees the tokens from the final chunk that was processed
- D) The embedding includes the context, so each vector now drifts away from the text the generator receives

### Answer

A

### Why

Contextual retrieval prepends the generated context both before embedding
("Contextual Embeddings") and before building the BM25 index ("Contextual
BM25"). Here only the embedding path gets it, so the chunk "revenue grew by
3%" still has no "ACME" or "Q2 2023" token for BM25 to match.

### Why not

- B) A newline separator does not split one input into two documents.
- C) `bm25_docs` accumulates every chunk before the index is built.
- D) Embedding the contextualized chunk is the intended design.

## agentic-engineering-L3-04-retrieval-quality-q08

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q08
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: what-breaks
difficulty: 4
tags: [cross-encoder, logits, thresholds]
source: https://sbert.net/docs/cross_encoder/usage/usage.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What goes wrong with this reranking filter?

### Scenario

A pipeline reranks 100 candidates with an MS MARCO cross-encoder loaded with
default settings, then keeps only passages with `score > 0.5`, "since
scores are relevance probabilities". Some queries now get zero passages,
others get almost all 100.

### Options

- A) The filter should use `score < 0.5`, since the cross-encoder ranks passages by distance rather than similarity
- B) These models return logits, not 0-1 scores, so a fixed 0.5 cut-off has no calibrated meaning across queries
- C) The model needs the passages sorted by the bi-encoder first, since it only rescores lists that are pre-ordered
- D) Scores above 0.5 overflow to infinity, since the cross-encoder clamps its outputs to the range from -0.5 to 0.5

### Answer

B

### Why

The Sentence Transformers docs note that MS MARCO cross-encoders return
logits rather than scores between 0 and 1. A logit threshold carried over
from probability intuition cuts at an arbitrary point; keep the top-k by
rank, or apply a sigmoid and calibrate a threshold on labeled data.

### Why not

- A) Higher scores still mean more relevant; the scale is the problem.
- C) A cross-encoder scores each pair independently of input order.
- D) Logits are unbounded real numbers; nothing overflows or clamps.

## agentic-engineering-L3-04-retrieval-quality-q09

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q09
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: mcq
difficulty: 4
tags: [recall-at-k, reranking, metric-blind-spots]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

A reranker change moves each relevant chunk from position 18 to position 2,
and the set of top-20 chunks is unchanged. What happens to the post's metric,
1 minus recall@20?

### Options

- A) It improves sharply, since the metric weights each hit by the inverse of the rank at which it was found
- B) It gets worse, since moving chunks up pushes others out of the top 20 and lowers the total hit count
- C) It stays the same, since it only asks whether the chunk is inside the top 20, not where it sits in it
- D) It cannot be computed, since the metric is defined only for pipelines that do not include any reranker

### Answer

C

### Why

Recall@20 counts whether the relevant chunk appears in the top 20, so
reordering inside that set does not change it. Rank-sensitive metrics such
as MRR capture the move, and with "Lost in the Middle" effects the position
can still matter to the generator.

### Why not

- A) That describes reciprocal rank, not recall.
- B) The stem fixes the top-20 set, so no hits are lost.
- D) The post itself reports recall@20 for reranked pipelines.

## agentic-engineering-L3-04-retrieval-quality-q10

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q10
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: cloze-config
difficulty: 3
tags: [bm25, length-normalization, rank-bm25]
source: https://github.com/dorianbrown/rank_bm25/blob/master/rank_bm25.py
last-verified: 2026-09-26
status: verified
```

### Stem

A 42-word FAQ entry and a 2-word title both contain "refund" once, and you
want them to score equally. Complete the parameter that turns off BM25's
document-length normalization.

### Config

```python
from rank_bm25 import BM25Okapi

docs = ["refund policy " + "details " * 40, "refund policy",
        "shipping times", "warranty terms", "store hours"]
tok = [d.split() for d in docs]
for b in (0.75, 0.0):
    s = BM25Okapi(tok, ____=b).get_scores(["refund"])
    print(b, round(s[0], 3), round(s[1], 3))
```

### Answer

`b`

### Why

In BM25, `b` scales term frequency by document length relative to the
average (the default in `rank_bm25` is `b=0.75`), and `k1` controls term
frequency saturation. With `b=0` length no longer matters and both documents
score the same.

### Verified-output

```text
0.75 0.138 0.526
0.0 0.336 0.336
```

docker python:3.12 (Python 3.12.14, rank_bm25 0.2.2, numpy 2.5.3)

## agentic-engineering-L3-04-retrieval-quality-q11

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q11
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: what-breaks
difficulty: 3
tags: [embedding-model, index-migration, dense-retrieval]
source: https://sbert.net/examples/sentence_transformer/applications/retrieve_rerank/README.html
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks after this upgrade?

### Scenario

The team switches the query encoder to a newer embedding model with the same
vector size. The 3 million stored passage vectors stay as they are, "to be
re-embedded next quarter".

### Options

- A) Nothing, since vectors of equal size from any two models live in the same space and remain comparable
- B) The index rejects the new queries, since each stored vector records the name of the model that made it
- C) Only BM25 results change, since dense scores are normalized and do not depend on which model made them
- D) Similarity scores become meaningless, since queries and passages must be encoded by the same model

### Answer

D

### Why

Dense retrieval compares a query vector with passage vectors in one
learned space; the retrieve-and-rerank pipeline encodes the query "by the
same bi-encoder" as the passages. Two models produce unrelated spaces even
at the same dimension, so nearest neighbors become noise.

### Why not

- A) Equal dimension says nothing about aligned spaces.
- B) Typical vector indexes store numbers, not the producing model, so they
  accept the query silently.
- C) Lexical BM25 is unaffected; the dense side is what breaks.

## agentic-engineering-L3-04-retrieval-quality-q12

```yaml
id: agentic-engineering-L3-04-retrieval-quality-q12
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-04-retrieval-quality
format: predict-output
difficulty: 4
tags: [bm25, idf, toy-corpus]
source: https://github.com/dorianbrown/rank_bm25/blob/master/rank_bm25.py
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A quick smoke test of exact-ID matching uses a two-document corpus. What
does it print?

### Code

```python
from rank_bm25 import BM25Okapi

docs = ["error code TS-999 means the token expired",
        "restart the router to clear most errors"]
bm25 = BM25Okapi([d.lower().split() for d in docs])
print(bm25.get_scores(["ts-999"]))
```

### Answer

`[0. 0.]`

### Why

`rank_bm25` computes idf as `log(N - n + 0.5) - log(n + 0.5)`. With N = 2
documents and the term in n = 1, that is `log(1.5) - log(1.5) = 0`, so the
matching document scores zero too. Test lexical retrieval on a realistic
corpus, where rare IDs get a high idf.

### Verified-output

```text
[0. 0.]
```

docker python:3.12 (Python 3.12.14, rank_bm25 0.2.2, numpy 2.5.3)
