---
lesson: ai-fundamentals-BR-02-serving-what-breaks
title: "LLM serving: what breaks"
skill: ai-fundamentals
track: inference
level: BR
status: verified
version-pin: "Python 3.12.14"
question-count: 10
updated: 2026-09-26
---

## ai-fundamentals-BR-02-serving-what-breaks-q01

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q01
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: what-breaks
difficulty: 5
tags: [kv-cache, prefix-sharing, memory]
source: https://arxiv.org/abs/2309.06180
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks at peak, and what change fixes it without cutting the prompt?

### Scenario

Every request to a support bot starts with the same 4,000-token system
prompt. At peak, 1,000 requests are in flight. The KV cache costs 0.5 MiB
per token, and the server stores a separate cache per request.

### Options

- A) Nothing, because the system prompt is identical and so the server
  computes its attention only once for all of the requests
- B) The copies need ~1,953 GiB for identical prefixes; sharing the
  prefix's KV blocks across requests cuts it to ~2 GiB
- C) Latency spikes because the tokenizer re-encodes the long prompt, so
  caching the token ids alone would fix the memory problem
- D) Quality drops because the model forgets the system prompt past a few
  thousand tokens, so it should be shortened to fit memory

### Answer

B

### Why

4,000 tokens × 1,000 requests × 0.5 MiB ≈ 1,953 GiB of identical state.
Kwon et al.: a request "with the shared prefix can simply map its logical
blocks to the cached physical blocks (with the last block marked
copy-on-write)", so the prompt's cache is stored once. The generated part
stays per request. If each tenant has its own prompt, sharing works per
tenant, and the saving scales with requests per prompt.

### Why not

- A) Without prefix sharing, each request prefills and stores its own
  copy.
- C) Tokenization is cheap; the memory is in the KV cache.
- D) The failure is memory, not attention quality.

### Probe

Each of 200 tenants has its own system prompt. How much of the saving
survives?

## ai-fundamentals-BR-02-serving-what-breaks-q02

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q02
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: what-breaks
difficulty: 4
tags: [kv-cache, fragmentation, preallocation]
source: https://arxiv.org/abs/2309.06180
last-verified: 2026-09-26
status: verified
```

### Stem

Why is the batch size stuck, and what design change raises it?

### Scenario

A server reserves one contiguous KV region per request sized for the
maximum context. Its memory dashboard shows the KV region "full" at a
batch of 12, yet profiling shows most reserved slots never hold a token.

### Options

- A) The model weights have grown during serving, so they are pushing
  the KV region out; reloading the weights would fix it
- B) The batch is limited by compute, so the "full" memory reading is a
  display bug and can safely be ignored
- C) Requests are too short to use the GPU, so they should be padded to
  the maximum length to make batching efficient
- D) Reserved-but-empty slots and fragmentation waste most of the cache;
  on-demand small blocks fit far more requests

### Answer

D

### Why

Kwon et al. measured that "only 20.4% - 38.2% of the KV cache memory is
used to store the actual token states in the existing systems", because
of reservation and fragmentation. PagedAttention allocates small blocks
as tokens arrive, so memory tracks actual length and the batch grows.

### Why not

- A) Weights do not grow at inference.
- B) The reservation really is full; it is just mostly empty inside.
- C) Padding wastes more of the same memory.

### Probe

Blocks of 16 tokens vs 256 tokens: what does each size trade?

## ai-fundamentals-BR-02-serving-what-breaks-q03

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q03
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: predict-output
difficulty: 4
tags: [kv-cache, preallocation, utilization]
source: https://arxiv.org/abs/2309.06180
last-verified: 2026-09-26
status: verified
```

### Stem

Slots are reserved for a 32,768-token maximum, but requests average 2,048
tokens. What share of reserved KV memory holds real tokens?

### Code

```python
max_ctx, avg_len = 32768, 2048
print(f"{avg_len / max_ctx:.2%}")
```

### Options

- A) `6.25%`
- B) `16.00%`
- C) `50.00%`
- D) `93.75%`

### Answer

A

### Why

2,048 / 32,768 = 1/16. Raising the advertised maximum context without
changing allocation makes utilization worse, which is why block-based
allocation matters more as context limits grow. The measured 20–38%
utilization in vLLM's study reflects a mix of lengths and limits.

### Why not

- B) Inverts the ratio into a count (16 requests' worth).
- C) Assumes requests fill half the window on average.
- D) The wasted share, not the used share.

### Probe

Product wants 128k context for 1% of users. How do you offer it without
reserving 128k for everyone?

## ai-fundamentals-BR-02-serving-what-breaks-q04

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q04
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: what-breaks
difficulty: 5
tags: [int8-quantization, outlier-features]
source: https://arxiv.org/abs/2208.07339
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks, and why did the small-model test not catch it?

### Scenario

To halve serving cost, a team quantizes all activations and weights of a
large model to int8 with one absmax scale per tensor. The same recipe
worked well on a small model in testing.

### Options

- A) Nothing, because int8 has enough range for any activation once a
  scale has been fitted from real data for each tensor
- B) Throughput drops, because int8 matrix multiplication is slower than
  FP16 on modern accelerators for large batch sizes
- C) Quality collapses: large models grow outlier feature dimensions that
  set the scale and round other values to zero
- D) The model refuses long prompts, because quantization shortens the
  maximum context window by a factor of two

### Answer

C

### Why

Dettmers et al. describe "large magnitude outlier features that ruin
quantization precision once they emerge in all transformer layers
starting at scales of 6.7B parameters", which is why the small model
looked fine. LLM.int8() keeps those dimensions in 16-bit and quantizes
the rest per vector.

### Why not

- A) One outlier stretches the scale so small values round to zero.
- B) Speed is not the failure here.
- D) Quantization does not change context length.

### Probe

You may keep only 0.1% of dimensions in 16-bit. How do you choose them?

## ai-fundamentals-BR-02-serving-what-breaks-q05

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q05
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: mcq
difficulty: 5
tags: [gqa, kv-cache, capacity]
source: https://arxiv.org/abs/2305.13245
last-verified: 2026-09-26
status: verified
```

### Stem

For a long-context chat product whose throughput is capped by KV-cache
memory, you chose a GQA model (8 KV heads for 32 query heads) over a
multi-head one. A reviewer cites the quality gap. Your best defense?

### Options

- A) GQA's cache is 4× smaller, so batch or context grows 4× in the same
  memory; uptrained GQA nears multi-head quality
- B) GQA computes attention in linear time, so long contexts cost the
  same as short ones and the quality gap does not matter
- C) GQA removes the need for a KV cache entirely, since grouped heads
  can recompute keys and values on the fly at no cost
- D) GQA always beats multi-head attention on quality, because grouping
  heads acts as a regularizer that improves generalization

### Answer

A

### Why

KV size scales with KV heads, so 8 instead of 32 frees 4× memory, the
binding constraint here. Ainslie et al.: "uptrained GQA achieves quality
close to multi-head attention with comparable speed to MQA". If the
product were compute-bound at short context instead, the trade would buy
less.

### Why not

- B) Attention stays quadratic; GQA shrinks the cache, not the score
  matrix.
- C) GQA still caches keys and values, just fewer.
- D) The paper claims closeness, not superiority.

### Probe

The workload shifts to short prompts with huge batch counts. Does GQA
still earn its keep?

## ai-fundamentals-BR-02-serving-what-breaks-q06

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q06
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: what-breaks
difficulty: 5
tags: [speculative-decoding, batching, compute-bound]
source: https://arxiv.org/abs/2211.17192
last-verified: 2026-09-26
status: verified
```

### Stem

What happens to throughput when speculative decoding is switched on at
peak?

### Scenario

A server runs large batches at peak, and profiling shows the accelerator
compute is nearly saturated. Speculative decoding sped up single-user
latency well in off-peak tests.

### Options

- A) Throughput doubles, because speculation always halves the number of
  target-model passes whatever the load on the server
- B) Output quality drops, because under load the rejection step is
  skipped to keep latency within the service target
- C) Nothing changes, because speculation only runs when a single request
  is active and is skipped automatically for batches
- D) Gains shrink or reverse: rejected guesses waste compute, which is
  only free while compute sits idle

### Answer

D

### Why

Leviathan et al. rely on inference being "often not bottlenecked on
arithmetic operations, but rather on memory bandwidth", and note "when we
reject a guess though, computation is wasted". At batch 1 that compute is
idle; at a saturated peak, every wasted guess displaces real work.

### Why not

- A) The number of target passes depends on acceptance, and the work per
  pass grows.
- B) The rejection rule is what preserves the distribution; it is not
  optional.
- C) Nothing disables it automatically unless the server is built to.

### Probe

Would you turn speculation on per request, by load? What signal gates
it?

## ai-fundamentals-BR-02-serving-what-breaks-q07

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q07
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: order-steps
difficulty: 4
tags: [paged-kv-cache, request-lifecycle]
source: https://arxiv.org/abs/2309.06180
last-verified: 2026-09-26
status: verified
```

### Stem

Order a request's life in a paged-KV server with iteration-level
batching.

### Steps

- A) Free the request's KV blocks and admit a waiting request
- B) Prefill the prompt and allocate KV blocks for its tokens
- C) Join the running batch; each iteration decodes one token and adds a
  block when the last one fills
- D) The request waits in the queue until enough free blocks exist

### Answer

D, B, C, A

### Why

Admission depends on free blocks; prefill fills blocks for the prompt;
decoding grows the cache block by block. Kwon et al.: "After each
iteration, completed requests are removed from the batch, and new ones
are added", so freed blocks go straight to the next request.

### Probe

Mid-decode, memory runs out. Which request do you preempt, and do you
swap its blocks or recompute them later?

## ai-fundamentals-BR-02-serving-what-breaks-q08

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q08
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: predict-output
difficulty: 5
tags: [memory-bandwidth, decode-throughput, batching]
source: https://arxiv.org/abs/2211.05102
last-verified: 2026-09-26
status: verified
```

### Stem

A 7B fp16 model on an accelerator with 2 TB/s memory bandwidth, where
every decode step must read all weights. Ignoring KV-cache reads, what
tokens per second print at batch 1 and batch 32?

### Code

```python
weights_bytes = 7e9 * 2                   # fp16
hbm_bandwidth = 2e12                      # bytes per second
for batch in [1, 32]:
    steps_per_s = hbm_bandwidth / weights_bytes
    print(batch, round(steps_per_s * batch))
```

### Options

- A) `1 4571` / `32 4571`
- B) `1 143` / `32 4571`
- C) `1 143` / `32 143`
- D) `1 286` / `32 9143`

### Answer

B

### Why

Pope et al.: decode needs "a large amount of memory traffic to load the
parameters and KV cache from high-bandwidth memory (HBM) into the compute
cores for each step". One pass over 14 GB takes 7 ms however many
sequences share it, so batching multiplies throughput until compute or
KV-cache reads become the limit.

### Why not

- A) Assumes batch 1 already achieves the batched rate.
- C) Assumes throughput is fixed per step regardless of batch.
- D) Uses 1 byte per weight, the int8 figure.

### Probe

At batch 256 the numbers stop scaling. Name the two things that became
the bottleneck.

## ai-fundamentals-BR-02-serving-what-breaks-q09

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q09
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: what-breaks
difficulty: 5
tags: [context-extension, rope, position-interpolation]
source: https://arxiv.org/abs/2306.15595
last-verified: 2026-09-26
status: verified
```

### Stem

What breaks for long requests, and what is the cheapest fix?

### Scenario

A RoPE model was trained on 8k-token sequences. To win a deal, the team
raises the server's context limit to 32k without touching the model.
Memory is sufficient.

### Options

- A) Nothing, because RoPE is relative and so works at any length as
  long as the server has the memory to hold the KV cache
- B) Requests over 8k are rejected by the model's config file, so the
  only failure is an error message for long prompts
- C) Quality falls apart past 8k on unseen positions; position
  interpolation plus a short fine-tune fixes it
- D) Only latency suffers, because rotations must be recomputed for
  positions past 8k instead of being read from a lookup table

### Answer

C

### Why

Chen et al.: extrapolating "beyond the trained context length ... may
lead to catastrophically high attention scores that completely ruin the
self-attention mechanism". Position Interpolation "linearly down-scales
the input position indices to match the original context window size",
then a brief fine-tune adapts the model.

### Why not

- A) Relative angles beyond the trained range were never seen.
- B) Raising the server limit is exactly what removes that guard.
- D) The failure is quality, not speed.

### Probe

Even after interpolation, facts in the middle of 32k prompts are missed.
Is that the same failure?

## ai-fundamentals-BR-02-serving-what-breaks-q10

```yaml
id: ai-fundamentals-BR-02-serving-what-breaks-q10
skill: ai-fundamentals
level: BR
lesson: ai-fundamentals-BR-02-serving-what-breaks
format: mcq
difficulty: 5
tags: [preemption, swapping, recomputation]
source: https://arxiv.org/abs/2309.06180
last-verified: 2026-09-26
status: verified
```

### Stem

Your server preempts requests under memory pressure. With small KV blocks
you chose to recompute evicted caches rather than swap them to CPU
memory. Which argument best defends that?

### Options

- A) Swapping small blocks means many small CPU–GPU copies that waste
  PCIe bandwidth; recompute cost stays flat
- B) Recomputation is always free, because the prompt tokens are cached
  on disk and can be reloaded without running the model again
- C) Swapping corrupts the cache, because the KV values change precision
  when they are copied from GPU memory to CPU memory
- D) Recomputation uses less GPU memory than the original cache, so the
  preempted request can stay resident while it waits

### Answer

A

### Why

Kwon et al. found "swapping incurs excessive overhead with small block
sizes ... numerous small data transfers between CPU and GPU, which limits
the effective PCIe bandwidth", while "the overhead of recomputation
remains constant". With large blocks, swapping becomes competitive, so
the defense depends on block size.

### Why not

- B) Recomputation reruns prefill on the model; it is not free.
- C) Copying preserves the values exactly.
- D) A preempted request's cache is freed either way.

### Probe

You move to 256-token blocks. Does the choice flip?
