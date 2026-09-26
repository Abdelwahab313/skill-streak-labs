---
lesson: agentic-engineering-L3-07-prompt-caching-cost
title: Prompt caching, cost & latency
skill: agentic-engineering
track: prompt-context
level: L3
status: verified
version-pin: "MCP 2026-07-28 / vendor docs 2026-09"
question-count: 12
updated: 2026-09-26
---

## agentic-engineering-L3-07-prompt-caching-cost-q01

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q01
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: mcq
difficulty: 3
tags: [cache-hierarchy, tool-definitions, invalidation]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

An agent caches a large system prompt and long history. A deploy edits the
description of one tool. Which cached parts are invalidated on the next
request?

### Options

- A) All of it: tools, system and messages, since the cache prefix runs tools, then system, then messages
- B) Only the tools, since the system prompt and the messages are cached as separate independent entries
- C) Only the messages, since tool descriptions are stored outside the prompt and only the history is hashed
- D) None of it, since changing only a tool's description keeps the same cache key as long as names match

### Answer

A

### Why

Prompt caching references the entire prefix in the order `tools`, `system`,
`messages`, and a change at one level invalidates that level and everything
after it. Tool definitions come first, so editing any name, description or
parameter invalidates the whole cache.

### Why not

- B) Entries are cumulative prefix hashes, not independent sections.
- C) Tool definitions are the start of the cached prefix.
- D) That rule belongs to structured-output grammar caching, not prompt
  caching.

## agentic-engineering-L3-07-prompt-caching-cost-q02

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q02
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: what-breaks
difficulty: 4
tags: [cache-breakpoint, varying-suffix, cache-writes]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

What does this caching setup cost, request after request?

### Scenario

Blocks 1 to 5 hold a large static reference manual. Block 6 holds the
current timestamp and the user's message, and carries the only
`cache_control` breakpoint.

### Options

- A) One cache write on the first request and cheap reads after it, since the lookback finds blocks 1 to 5
- B) A fresh cache write on every request and no reads, since no entry was ever written at block 5
- C) Nothing extra, since the API skips caching whenever the breakpoint block differs between requests
- D) Reads on alternate requests only, since each cache entry survives for one follow-up request only

### Answer

B

### Why

Writes happen only at breakpoints, and the hash covers everything up to and
including block 6, timestamp included, so it never matches. The lookback
walks back looking for entries prior requests wrote, and none exist at
blocks 1 to 5. Move the breakpoint to block 5, the last block that stays the
same.

### Why not

- A) The lookback finds prior writes, not stable content; nothing was ever
  written at block 5.
- C) The API still writes the entry each time and bills the write.
- D) Entries last for the TTL, not a fixed number of requests.

## agentic-engineering-L3-07-prompt-caching-cost-q03

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q03
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: predict-output
difficulty: 4
tags: [lookback-window, growing-conversation, breakpoints]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

This trace models the documented lookback rule: writes happen only at the
breakpoint, reads search back at most 20 positions. A conversation puts its
breakpoint on block 10, then 15, then 35. What does it print?

### Code

```python
LOOKBACK = 20
written = set()

def request(breakpoint):
    hit = None
    for pos in range(breakpoint, max(breakpoint - LOOKBACK, 0), -1):
        if pos in written:
            hit = pos
            break
    written.add(breakpoint)
    return hit

for turn, bp in enumerate([10, 15, 35], start=1):
    print(turn, request(bp))
```

### Answer

```text
1 None
2 10
3 None
```

### Why

Turn 2 walks back from 15 and finds turn 1's write at 10. Turn 3 checks
positions 35 to 16 and misses the write at 15 by one position, so nothing
is read. The doc's fix is a second breakpoint closer to the earlier write,
added from the start.

### Verified-output

```text
1 None
2 10
3 None
```

docker python:3.12 (Python 3.12.14)

## agentic-engineering-L3-07-prompt-caching-cost-q04

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q04
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: mcq
difficulty: 4
tags: [cache-ttl, streaming, latency]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A response on a 5-minute cache takes 4 minutes to stream. When must the
next request that reuses the prefix start to still hit the cache?

### Options

- A) Within 5 minutes of the end of the response, since the lifetime starts once the last token is sent
- B) Any time within the hour, since a prefix that was read once is promoted automatically to a longer TTL
- C) Within about 1 minute of the response ending, since the lifetime counts from the start of the request
- D) Only before the response finishes, since a cache entry expires the moment the request completes

### Answer

C

### Why

The lifetime is measured from the start of the request that writes or reads
the entry, not from the end of its response, so streaming time counts
against it. The doc's own example: after a 4-minute response the follow-up
must start within about 1 minute. Each use refreshes the entry at no cost.

### Why not

- A) That is the intuitive reading the doc explicitly corrects.
- B) The 1-hour duration is an explicit, separately priced option.
- D) Entries outlive the request; they expire when the TTL runs out.

## agentic-engineering-L3-07-prompt-caching-cost-q05

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q05
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: cloze-config
difficulty: 2
tags: [cache-control, breakpoints, claude-api]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the breakpoint on the last static system block.

### Config

```json
{
  "system": [
    {"type": "text", "text": "You answer questions about the attached 80-page policy manual."},
    {"type": "text", "text": "<manual>...</manual>", "cache_control": {"type": "____"}}
  ],
  "messages": [{"role": "user", "content": "What is the travel reimbursement limit?"}]
}
```

### Answer

`ephemeral`

### Why

`ephemeral` is the only supported cache type, with a 5-minute default
lifetime. The breakpoint sits on the last block that is identical across
requests, so the user's changing question stays after it and is billed as
ordinary input.

## agentic-engineering-L3-07-prompt-caching-cost-q06

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q06
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: what-breaks
difficulty: 4
tags: [parallel-requests, cache-warmup, fan-out]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

Why is this fan-out's first wave so expensive?

### Scenario

A batch job sends 50 requests at the same instant, all sharing one
freshly written 60k-token document prefix with a breakpoint after it. It
expected one cache write and 49 reads.

### Options

- A) Only the first request can use the prefix, since a cache entry is bound to the request that created it
- B) The requests are merged into one by the API, since identical prefixes are deduplicated at arrival time
- C) Concurrent requests are serialized behind the first, so the job takes 50 times longer but costs the same
- D) An entry becomes available only after the first response begins, so the simultaneous requests all miss

### Answer

D

### Why

The doc notes that for concurrent requests a cache entry only becomes
available after the first response begins; to get hits for parallel
requests, wait for the first response before sending the rest. Sending one
request first, then the rest, turns 50 writes into one write and 49 reads.

### Why not

- A) Entries are shared by later requests with the same prefix.
- B) The API does not merge concurrent requests.
- C) Requests are not serialized to wait for the cache.

## agentic-engineering-L3-07-prompt-caching-cost-q07

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q07
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: mcq
difficulty: 3
tags: [minimum-length, usage-fields, silent-failure]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

A short system prompt carries `cache_control`, the requests succeed, and
both `cache_creation_input_tokens` and `cache_read_input_tokens` are 0 on
every response. What is the likely cause?

### Options

- A) The prefix is below the model's minimum cacheable length, so it is processed uncached with no error
- B) Caching must first be enabled for the organization, since until then the API ignores `cache_control`
- C) The fields are reported only in streaming responses, so non-streaming requests always show zeros
- D) The breakpoint must go on the user message, since system blocks can never be written to the cache

### Answer

A

### Why

Each model has a minimum cacheable prompt length; shorter prompts marked
with `cache_control` are processed without caching and no error is
returned. The doc's check is exactly this: both cache fields at 0 means the
prompt was not cached, most likely because of the minimum.

### Why not

- B) `cache_control` is a request-level parameter with no org switch.
- C) The fields appear in `usage` on normal responses and in
  `message_start` when streaming.
- D) System blocks are among the cacheable content.

## agentic-engineering-L3-07-prompt-caching-cost-q08

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q08
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: debug-snippet
difficulty: 3
tags: [prefix-stability, dynamic-content, cache-misses]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

The cache hit rate of this assistant is zero despite a 40k-token static
knowledge block. Which line causes it?

### Code

```python
system = [
    {"type": "text", "text": f"Current time: {datetime.now().isoformat()}"},
    {"type": "text", "text": KNOWLEDGE_BASE,                 # 40k static tokens
     "cache_control": {"type": "ephemeral"}},
]
resp = client.messages.create(model=MODEL, system=system,
                              messages=history, max_tokens=1024)
```

### Options

- A) `max_tokens` is part of the cache key, so every change of output budget starts a new cache entry
- B) The timestamp block precedes the static block, so the prefix up to the breakpoint differs each call
- C) `history` is sent after `system`, so any new turn in the history invalidates the cached system block
- D) `KNOWLEDGE_BASE` is too long, since cached blocks must stay under a fixed per-block size limit

### Answer

B

### Why

The cache key is a hash of everything up to and including the breakpoint.
With the timestamp first, the prefix changes every call, so the 40k-token
block is rewritten instead of read. Put static content first and anything
that varies after the breakpoint.

### Why not

- A) `max_tokens` controls output length and is not listed among the
  changes that invalidate the cache.
- C) Messages come after `system` in the prefix, so new turns do not
  touch the system cache.
- D) Large static blocks are the intended use of caching.

## agentic-engineering-L3-07-prompt-caching-cost-q09

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q09
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: mcq
difficulty: 4
tags: [kv-cache, prefix-matching, mechanism]
source: https://developers.openai.com/api/docs/guides/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

Across vendors, prompt caching only helps when the prefix matches exactly.
What is actually being reused, which explains that rule?

### Options

- A) The tokenized text of the prompt, so the tokenizer step is skipped for the cached part of each request
- B) The final response to the earlier prompt, so an identical question returns the same answer instantly
- C) The key-value states computed for the prefix, which depend on every earlier token being identical
- D) A compressed summary of the prefix, which is swapped in so fewer tokens are sent to the model later

### Answer

C

### Why

OpenAI's guide explains that processing input computes key-value (KV)
states the model uses to attend to earlier tokens, and the cache stores
those tensors for an unchanged prefix, not the tokens. Each state depends
on all tokens before it, so one changed token invalidates everything after
it.

### Why not

- A) Tokenization is cheap; the saved work is the attention computation.
- B) Caching reuses input processing; each request still generates a new
  response.
- D) A summary would change the prompt; caching reuses exact state.

## agentic-engineering-L3-07-prompt-caching-cost-q10

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q10
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: mcq
difficulty: 4
tags: [tool-choice, partial-invalidation, cache-hierarchy]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

Midway through a cached agent run, the harness switches `tool_choice` from
`auto` to forcing one specific tool. What happens to the cache?

### Options

- A) All three levels are invalidated, since `tool_choice` is rendered at the very start of the tools block
- B) Nothing is invalidated, since `tool_choice` is request metadata and never becomes part of the prompt
- C) Only the system cache is invalidated, since the choice is appended to the end of the system prompt
- D) The tools and system caches stay valid, and only the messages cache is invalidated by the change

### Answer

D

### Why

The doc's invalidation table lists `tool_choice` as affecting only message
blocks: tools and system stay cached, messages are rebuilt. Knowing which
level a setting lives at tells you how much a mid-run change costs.

### Why not

- A) That is what a change to tool definitions does, not to `tool_choice`.
- B) The change does affect the prompt, at the messages level.
- C) The table marks the system cache as still valid.

## agentic-engineering-L3-07-prompt-caching-cost-q11

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q11
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: cloze-config
difficulty: 3
tags: [usage-fields, cache-monitoring, observability]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

Complete the metric that measures the share of input served from the cache
on each request.

### Config

```python
u = response.usage
total_in = u.cache_read_input_tokens + u.cache_creation_input_tokens + u.input_tokens
hit_ratio = u.____ / total_in
```

### Answer

`cache_read_input_tokens`

### Why

`cache_read_input_tokens` counts tokens retrieved from the cache,
`cache_creation_input_tokens` counts tokens written to it, and
`input_tokens` counts only the uncached tokens after the last breakpoint.
Total input is the sum of all three, so the hit ratio divides reads by that
sum.

## agentic-engineering-L3-07-prompt-caching-cost-q12

```yaml
id: agentic-engineering-L3-07-prompt-caching-cost-q12
skill: agentic-engineering
level: L3
lesson: agentic-engineering-L3-07-prompt-caching-cost
format: what-breaks
difficulty: 3
tags: [cache-writes, reuse-rate, cost]
source: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
last-verified: 2026-09-26
status: verified
```

### Stem

What does caching do to this job's bill?

### Scenario

A nightly job sends 300 requests, each with a different 20k-token contract
followed by the same short instruction. Someone added a 1-hour `cache_control`
breakpoint after each contract "to make it cheaper".

### Options

- A) It raises the cost: each contract is written once at a premium and never read back before it expires
- B) It lowers the cost, since the same short instruction repeats and so every request is a cache hit
- C) It has no effect, since the API skips writing entries that it predicts will not be read again
- D) It halves latency but costs the same, since write and read tokens are both billed as base input

### Answer

A

### Why

Cache writes cost more than base input tokens, and the 1-hour duration
costs more than the 5-minute one; savings come only from later reads of an
identical prefix. Each contract appears once, so every request pays the
write premium with no read. Cache what repeats: here, put the shared
instruction first and the breakpoint after it, if it meets the minimum
length.

### Why not

- B) The instruction sits after the contract here, so the prefix differs on
  every request.
- C) The API writes at every breakpoint; it does not predict reuse.
- D) Writes and reads are billed at different rates from base input.
