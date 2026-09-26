---
lesson: agentic-engineering-BR-02-context-vs-retrieval
title: "Long context vs retrieval: tradeoffs"
skill: agentic-engineering
track: retrieval-rag
level: BR
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 10
updated: 2026-09-26
---

## agentic-engineering-BR-02-context-vs-retrieval-q01

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q01
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: mcq
difficulty: 4
tags: [long-context, prompt-caching, defend-choice]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Your HR handbook is 120k tokens, changes monthly, and gets 2,000 questions
a day. You put the whole handbook in a cached prompt instead of building
RAG. A reviewer asks why. Which argument best defends it?

### Options

- A) Long context always answers better than retrieval, so RAG is never worth it at any corpus size
- B) The corpus fits the window, and caching makes resending the same prefix fast and cheap enough
- C) RAG cannot handle policy documents, since embeddings fail on legal and HR vocabulary in general
- D) Caching stores the model's answers, so repeated questions are answered without calling the model

### Answer

B

### Why

The contextual-retrieval post says a knowledge base under 200,000 tokens
(about 500 pages) can simply go in the prompt with no RAG, and that prompt
caching makes this much faster and cheaper. A stable, monthly-updated
prefix read 2,000 times a day is the case caching rewards; no retrieval
step means no retrieval misses.

### Why not

- A) The post turns to retrieval once the knowledge base outgrows the
  window.
- C) Hybrid retrieval handles such vocabulary; that is not the reason.
- D) Caching reuses input processing, not answers.

### Probe

The handbook doubles and now crosses the context limit. What do you build,
and which parts of the current setup survive?

## agentic-engineering-BR-02-context-vs-retrieval-q02

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q02
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: what-breaks
difficulty: 5
tags: [cache-invalidation, update-rate, long-context]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

The same whole-corpus design is copied to a 150k-token inventory feed.
What breaks?

### Scenario

The feed is one text block at the top of the prompt. Stock levels inside it
change every few seconds, and the prompt is rebuilt from the live feed on
every request.

### Options

- A) The answers become stale, since the cached prefix keeps serving the old stock levels for the full five minutes
- B) The request is rejected, since a cached prefix cannot be longer than 100k tokens on any model
- C) Almost every request rewrites the cache: any change in the prefix gives a new hash, so reads rarely hit
- D) Nothing changes, since the cache compares prefixes by meaning and small number changes still match

### Answer

C

### Why

A cache hit needs an identical prefix; any change at or before the
breakpoint produces a different hash. A feed that changes every few seconds
means nearly every request pays a cache write on 150k tokens and gets no
read. The same design that won for a monthly handbook loses on churn.

### Why not

- A) The cache matches exact content, so it never serves outdated text for
  a changed prefix.
- B) There is no such prefix limit; minimums, not maximums, apply.
- D) Matching is exact, not semantic.

### Probe

Split the prompt so the stable part stays cached and the volatile part
does not. Where does the stock data go, and how does the model get it?

## agentic-engineering-BR-02-context-vs-retrieval-q03

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q03
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: what-breaks
difficulty: 5
tags: [context-rot, lost-in-the-middle, attention-budget]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A team fills a large context window with 180k tokens of meeting notes "so
nothing is missed". What degrades?

### Scenario

Questions usually hinge on one decision recorded in a single meeting,
often somewhere in the middle of the notes. Answers are fluent but often
cite a different, older decision.

### Options

- A) Recall of the one relevant passage: accuracy drops as tokens grow, worst for facts in the middle
- B) Output length, since a longer input leaves fewer tokens for the answer and truncates every response
- C) Nothing, since a model that accepts 180k tokens attends to every one of them equally well
- D) Tokenization, since very long inputs are split into separate requests that lose the order of notes

### Answer

A

### Why

The context-engineering post describes context rot: as the number of tokens
in the window grows, the model's ability to recall information from it
decreases, so context is a finite resource with diminishing returns. "Lost
in the Middle" adds that relevant information in the middle of long inputs
is used worst.

### Why not

- B) Output budget is set separately and is not the reported failure.
- C) Both sources report degradation even for long-context models.
- D) Inputs are not split into separate requests.

### Probe

Keep all the notes available but shrink what the model sees per question.
Which technique from this track do you use, and what is its failure mode?

## agentic-engineering-BR-02-context-vs-retrieval-q04

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q04
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: mcq
difficulty: 4
tags: [decision-boundary, corpus-size, rag]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

You defended whole-corpus prompting for a 90k-token product manual. Which
change would most clearly force a move to retrieval?

### Options

- A) Queries become more varied in wording, so users phrase the same question in many different ways
- B) The manual gains a glossary, so domain terms get defined once in a single place for everyone
- C) Answers must now cite a page number, so every response has to point back at its source text
- D) The company merges forty manuals into one 4M-token corpus that the assistant must cover in full

### Answer

D

### Why

The post's line is capacity: under about 200k tokens you can include
everything; as the knowledge base grows beyond what fits, you need a
scalable method such as retrieval. Wording variety, glossaries and
citations work with either design.

### Why not

- A) Varied wording is easier for a model reading the full text than for
  a retriever.
- B) A glossary inside the prompt helps whole-corpus prompting.
- C) Citations are possible when the source is in context.

### Probe

The 4M-token corpus has ten manuals that answer 90% of questions. Is there
a hybrid that keeps those in context?

## agentic-engineering-BR-02-context-vs-retrieval-q05

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q05
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: what-breaks
difficulty: 5
tags: [stale-index, just-in-time, agentic-search]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A coding assistant uses an embedding index of the monorepo rebuilt every
night. The team ships dozens of merges an hour. What breaks?

### Scenario

A developer asks where `charge_customer` is called. It was renamed at
10:00; the question is asked at 15:00.

### Options

- A) The embedding model rejects renamed symbols, since unknown identifiers have no vector at all
- B) Nothing, since semantic search finds the renamed function by meaning even if its name changed
- C) Retrieval returns stale chunks; just-in-time tools like grep read the current files instead
- D) The index grows without limit, since each rebuild appends vectors without removing the old ones

### Answer

C

### Why

The context-engineering post says Claude Code loads files just in time with
tools such as glob and grep, bypassing stale indexing and complex syntax
trees. A nightly index answers from yesterday's code; an agent that searches
the live tree trades some speed for always-current results.

### Why not

- A) Embedding models embed any text, including new names.
- B) The index still holds the old code; meaning does not update it.
- D) Rebuild strategy is an implementation detail, not the failure here.

### Probe

Search at runtime is slower than a precomputed index. When would you still
keep the index, and for what?

## agentic-engineering-BR-02-context-vs-retrieval-q06

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q06
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: predict-output
difficulty: 4
tags: [tokens-per-query, context-budget, rag]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Compare the input each question costs under the two designs, using the
post's chunk size and top-20. What does this print?

### Code

```python
kb_tokens = 120_000
chunk_tokens, k = 800, 20

long_context = kb_tokens              # whole knowledge base in every prompt
rag = chunk_tokens * k                # top-k retrieved chunks
print(long_context, rag, round(long_context / rag, 1))
```

### Answer

`120000 16000 7.5`

### Why

Whole-corpus prompting sends every token every time; caching makes those
tokens cheaper and faster to process, but they still count toward the
context window and the model's attention budget. RAG sends a fraction, and
pays with the risk that the one needed chunk is not in the 20.

### Verified-output

```text
120000 16000 7.5
```

docker python:3.12 (Python 3.12.14)

### Probe

At what point does the retrieval miss rate cost more in wrong answers than
the extra tokens cost in money? How would you measure it?

## agentic-engineering-BR-02-context-vs-retrieval-q07

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q07
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: order-steps
difficulty: 4
tags: [eval-driven, decision-process, retrieval-eval]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Order a defensible way to decide between whole-corpus prompting and RAG for
a new knowledge base.

### Steps

- A) Measure retrieval alone with 1 minus recall@k on the labeled set
- B) Collect real questions with the passage that answers each one
- C) Compare end-to-end answer quality of both designs on the same set, then weigh cost and latency
- D) Check whether the corpus fits the context window with room to spare

### Answer

D, B, A, C

### Why

Capacity is the first gate: a corpus that does not fit rules out the simple
design. Then a labeled set lets you measure retrieval failures in isolation,
as the post does, before comparing whole answers; the post's closing advice
for every setting is to run evals rather than trust defaults.

### Probe

Your labeled set has 40 questions. Is that enough to trust a 2-point
difference between the designs?

## agentic-engineering-BR-02-context-vs-retrieval-q08

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q08
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: what-breaks
difficulty: 5
tags: [aggregation-queries, static-retrieval, multi-step-search]
source: https://www.anthropic.com/engineering/multi-agent-research-system
last-verified: 2026-09-26
status: verified
```

### Stem

A contracts assistant uses single-shot RAG with top-5. Where does it fail
first?

### Scenario

Most questions are lookups ("notice period in the Acme contract?"), but a
growing share are aggregations: "list every contract with an auto-renewal
clause" across 3,000 contracts.

### Options

- A) Aggregation questions: one static top-5 fetch cannot cover hundreds of matches across the corpus
- B) Lookup questions: a single fact is too small a target for embeddings to find reliably in the index
- C) Neither type, since top-5 always covers any question once contextual embeddings are switched on
- D) Both types equally, since RAG answers are only as good as the least relevant chunk in the prompt

### Answer

A

### Why

Static retrieval fetches the chunks most similar to the query and stops.
The multi-agent post contrasts this with multi-step search that finds
information dynamically and adapts to findings. A question whose answer
spans hundreds of documents needs iteration or a structured index, not a
bigger single fetch.

### Why not

- B) Pinpoint lookups are what retrieval handles best.
- C) Better chunks do not make five slots hold hundreds of answers.
- D) The failure is specific to answers spread across many documents.

### Probe

Would you answer the aggregation queries with an agent that iterates, or by
extracting clause flags into a table at ingest time? What decides it?

## agentic-engineering-BR-02-context-vs-retrieval-q09

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q09
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: debug-snippet
difficulty: 4
tags: [contextualized-chunks, generation-context, contextual-retrieval]
source: https://www.anthropic.com/news/contextual-retrieval
last-verified: 2026-09-26
status: verified
```

### Stem

Retrieval now finds the right chunk, yet the answer says "the company's
revenue grew 3%" without naming the company. What does the generation step
drop?

### Code

```python
hits = search(query, k=20)                      # indexed on context + chunk
prompt = "\n\n".join(h.raw_chunk for h in hits)  # passed to the model
answer = llm(f"{prompt}\n\nQuestion: {query}")
```

### Options

- A) It drops the ranking scores, so the model cannot tell which of the chunks matters most
- B) It drops the generated context, though passing it, marked apart from the chunk, can help
- C) It drops document titles from the query, so retrieval matches only on the chunk bodies
- D) It drops the chunk order, since `join` reverses the list before sending it to the model

### Answer

B

### Why

The chunk "revenue grew by 3%" is exactly the context-poor text contextual
retrieval exists to fix, and the fix happened only at indexing. The post
notes response generation may improve by passing the contextualized chunk
to the model and distinguishing between what is context and what is chunk.

### Why not

- A) Scores do not tell the model which company is meant.
- C) The query is not the problem; retrieval already succeeded.
- D) `join` keeps the list order.

### Probe

Why mark the generated context separately instead of merging it into the
chunk text?

## agentic-engineering-BR-02-context-vs-retrieval-q10

```yaml
id: agentic-engineering-BR-02-context-vs-retrieval-q10
skill: agentic-engineering
level: BR
lesson: agentic-engineering-BR-02-context-vs-retrieval
format: what-breaks
difficulty: 4
tags: [hybrid-strategy, upfront-context, exploration]
source: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
last-verified: 2026-09-26
status: verified
```

### Stem

A finance-research agent is purely exploratory: it loads nothing up front
and discovers every file by search. Analysts complain it is slow and
sometimes misses house conventions. What is the post's middle ground?

### Scenario

The corpus is quarterly filings plus a short internal style guide and
glossary. The filings change quarterly; the style guide almost never.

### Options

- A) Pure pre-retrieval of every filing chunk at session start, so the agent never has to search
- B) A larger model, since exploration is slow only because smaller models search in the wrong places
- C) No change, since exploration is always more accurate than loading context up front for any task
- D) A hybrid: load the small stable files up front and let the agent explore the filings as needed

### Answer

D

### Why

The post describes hybrid strategies that retrieve some data up front for
speed and explore the rest autonomously, as Claude Code does with CLAUDE.md
loaded up front and glob or grep for the rest. It suggests hybrids suit
less dynamic content such as legal or finance work. Runtime exploration is
slower than precomputed context, so stable essentials go in first.

### Why not

- A) Loading every chunk reintroduces the context-rot problem.
- B) Model size does not remove the latency of runtime exploration.
- C) The post names the trade-off: exploration is slower.

### Probe

The style guide grows to 60k tokens. Does it still belong in the upfront
part?
