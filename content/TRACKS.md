---
title: SkillStreak skill map & tracking backbone
status: canonical
created: 2026-09-18
updated: 2026-10-01
---

# Tracks

The tracking backbone. Each skill section holds its charter, its tracks
(domains) with blueprint weights, its version pin and its blueprint sources.
The lesson ids and statuses live in the bank: `bank.py lesson-status --track <slug>`
lists them and `bank.py lesson --cs <id> <file>` adds or changes one (a new
lesson row needs a domain from the track's list below).

**Question targets:** 12 per lesson, 10 per BR lesson (band is always 8–15); `schema: 2` lessons 16–24, target 20.
**Status:** `planned` → `drafted` → `verified` (`retired` when withdrawn); see SCHEMA.md.

Domain weights guide *lesson allocation*, approximated to whole lessons; exact
percentages are targets for the question level over time, not hard rules.

---

## go

No official certification exists; blueprint derived from the Go language spec
(go.dev/ref/spec), Effective Go, and the Go FAQ. Weights are editorial
(single-sourced judgment, marked **assumed**).

Tracks: `language-core` 30% · `concurrency` 25% · `stdlib` 20% ·
`internals-performance` 15% · `tooling` 10% — version pin **Go 1.27**.

---

## kubernetes

Tracks mirror the **CKA curriculum v1.35** domains and weights (CNCF, 2026):
`troubleshooting` 30% · `cluster-architecture` (installation & configuration)
25% · `networking` (services & networking) 20% · `workloads-scheduling` 15% ·
`storage` 10%. Version pin **Kubernetes 1.31+**; CKA-aligned lessons note
curriculum v1.35 (Gateway API in, PSP out — Pod Security Standards).
Lesson allocation ≈ weights: troubleshooting 8, cluster-architecture 8,
networking 6, workloads-scheduling 5, storage 3.

---

## postgres

No vendor-neutral certification exists; blueprint derived from the **EDB
PostgreSQL Associate/Professional** exam outlines (enterprisedb.com/training/
certification-exams): Associate ≈ architecture, installation/config, psql,
security, backup & PITR, maintenance, moving data; Professional ≈
partitioning, streaming/logical replication, HA (Patroni/PgBouncer), Barman,
EXPLAIN ANALYZE tuning, autovacuum, advanced indexing, RLS/pgaudit.
Weights are editorial (**assumed**): `sql-queries` 25% · `administration` 20% ·
`performance-indexing` 20% · `architecture-config` 15% · `replication-ha` 12% ·
`security` 8%. Version pin **PostgreSQL 16/17**.

---

## system-design

No exam blueprint exists; structure informed by senior-interview practice
(bar-raiser loops probe tradeoffs three layers deep, grade the defense not the
pick, and calibrate the same question by level — see AUTHORING.md rubric).
Weights are editorial (**assumed**): `data-storage` 25% ·
`scalability-availability` 20% · `caching` 15% · `async-messaging` 15% ·
`fundamentals` 15% · `case-studies` 10%. BR is deliberately the deepest tier
here (5 lessons) — this skill *is* the interview-panel skill. No version pin;
concrete system limits must name a version/date.

---

## algorithms

Timeless material; blueprint follows standard interview/CS canon (CLRS
chapters, common interview taxonomies). Weights are editorial (**assumed**):
`trees-graphs` 22% · `dp-greedy` 20% · `arrays-strings` 18% ·
`sorting-searching` 15% · `linked-hash-structures` 15% ·
`complexity-analysis` 10%. No version pin; cite canonical sources.

---

## aws-cloud

Tracks are the official **AWS CLF-C02 exam guide** domains and weights (AWS
exam guide PDF, d1.awsstatic.com): `cloud-concepts` 24% ·
`security-compliance` 30% · `technology-services` 34% · `billing-support` 12%.
Version pin **CLF-C02**; re-pin when AWS retires the exam code.
Lesson allocation ≈ weights: technology-services 11, security-compliance 9,
cloud-concepts 5, billing-support 5.

---

## linux

Linux systems management, scoped to the four resource pillars: memory, CPU &
processes, networking, and I/O & storage. No single certification blueprint
fits this scope; weights are editorial (**assumed**), informed by LFCS/RHCSA
topic lists and SRE triage practice (USE method). Version pin **Linux kernel
6.x** (Ubuntu 24.04 / RHEL 9 userland); facts cite man7.org man pages,
docs.kernel.org, or the tool's official docs.

Tracks: `memory` 30% · `cpu-process` 30% · `networking` 22% ·
`io-storage` 18%.

---

## rust

No certification exists; blueprint derived from The Rust Programming
Language (doc.rust-lang.org/book), the Rust Reference, the std docs, the
rustc error index (doc.rust-lang.org/error_codes), the Edition Guide and
the Cargo Book. Weights are editorial (single-sourced judgment, marked
**assumed**).

Tracks: `ownership-borrowing` 22% · `types-traits` 20% ·
`concurrency-async` 20% · `memory-unsafe-internals` 17% ·
`error-handling` 11% · `tooling-ecosystem` 10% — all **assumed** —
version pin **Rust 1.98 (edition 2024)**.
Lesson allocation ≈ weights: ownership-borrowing 6, types-traits 6,
concurrency-async 6, memory-unsafe-internals 5, error-handling 3,
tooling-ecosystem 3.

Pin evidence: `docker run --rm rust:latest rustc --version` on 2026-09-25
printed `rustc 1.98.1 (48a229cea 2026-09-01)` (host
`aarch64-unknown-linux-gnu`, LLVM 22.1.8); `cargo --version` printed
`cargo 1.98.1 (797e8a9bc 2026-08-05)`. `cargo new` on that toolchain
writes `edition = "2024"`. Every code item in the drafted lessons was
compiled (and run where it compiles) on that image with
`rustc --edition 2024`; edition-comparison items were also compiled
with `--edition 2021` / `--edition 2018` and carry `min-version`.

---

## nestjs

No official certification blueprint exists; structure derived from the NestJS
docs sections (docs.nestjs.com: Overview, Fundamentals, Techniques, Security,
Recipes, FAQ "Request lifecycle"). Weights are editorial (single-sourced
judgment, marked **assumed**).

Tracks: `core-architecture` 30% · `request-lifecycle` 25% · `security-auth`
15% · `advanced` 15% · `data-persistence` 8% · `testing` 7% (all
**assumed**) — version pin **NestJS 12.x (Node 22)**. Lesson allocation:
core-architecture 10, request-lifecycle 7, advanced 5, security-auth 4,
data-persistence 2, testing 2.

Version-pin evidence (run 2026-09-25/26 in `node:22`, image digest
`sha256:363e1587494626837fa7f9a23bdb453d13b0ff3c67c705c2805cfc69c2d2fad7`):

```console
$ docker run --rm node:22 sh -c 'node --version; npm view @nestjs/core version; npm view @nestjs/core engines'
v22.23.3
12.1.0
{ node: '>= 20' }
```

`npm view @nestjs/core dist-tags` (2026-09-26): `latest` 12.1.0, `legacy`
11.2.6. `npm view @nestjs/core time` lists 12.1.0 on 2026-09-23 (11.2.6 was
published the same day as a v11 maintenance release). `@nestjs/platform-express@12.1.0`
depends on `express 5.2.1` and `path-to-regexp 8.4.2`. v12 packages ship as
ESM (`"type": "module"`); docs.nestjs.com/first-steps states Node.js v20.19+
to run an app and v22.22.3+, v24.15+ or v26+ for CLI generators. Lesson
snippets were run against `@nestjs/core@12.1.0`, `@nestjs/testing@12.1.0`,
`@nestjs/typeorm@12.0.1` with `typeorm@1.1.1`, `class-validator@0.15.1`,
`typescript@7.0.2`, Node v22.23.3. Cross-major facts (Express 5 route syntax
from v11, ESM/Vitest from v12) name the version in the stem.

Notes for later authors: TypeORM is now 1.x (`typeorm@1.1.1` installed with
`@nestjs/typeorm@12.0.1`); the TypeORM docs page moved to
docs.nestjs.com/data/typeorm. New v12 projects use Vitest, not Jest
(docs.nestjs.com/migration-guide: Jest loads the ESM-only packages only on
Node.js v24.9+). v12 changed lifecycle-hook ordering to component-hierarchy
level; L4-02 must be written against a real run.

---

## data-intensive

The body of knowledge in *Designing Data-Intensive Applications*: storage
engines, encoding and schema evolution, replication, sharding, transactions,
the trouble with distributed systems, consistency and consensus, batch and
stream processing, derived data. No certification exists; structure follows
the book's chapter titles. Weights are editorial (**assumed**):
`storage-engines` 20% · `replication-sharding` 20% · `derived-data` 20% ·
`transactions` 15% · `consistency-consensus` 15% · `encoding-evolution` 10%.
Lesson allocation ≈ weights: storage-engines 6, replication-sharding 6,
derived-data 6, transactions 4, consistency-consensus 4, encoding-evolution 3.

Version pin **DDIA 2nd ed. (Kleppmann & Riccomini, O'Reilly, March 2026)**.
Evidence (opened 2026-09-25): Kleppmann's publications page,
martin.kleppmann.com/2026/03/24/designing-data-intensive-applications-2e.html,
lists "Designing Data-Intensive Applications, 2nd Edition", "Martin Kleppmann
and Chris Riccomini", "O'Reilly Media, March 2026". dataintensive.net's
homepage (© 2014–2019) says nothing about editions. The O'Reilly product page
(oreilly.com/library/view/designing-data-intensive-applications/9781098119058/)
returned HTTP 403 and was **not opened**. Retailer listings found by search give
6 March 2026 (paperback) and 1–18 February 2026 (digital); those dates are
single-sourced search results. The 2nd-edition chapter numbering could not be
opened from a primary source, so lessons cite chapters by **title**, never by
number.

Concept-level facts need no software pin. Every question about concrete system
behavior names its version in the stem: PostgreSQL 17 (runs on 17.11), MySQL
8.4, Cassandra 5.0 docs, Apache Kafka 4.3, Apache Flink 2.3, Confluent Platform
8.3, Python protobuf 7.36.2, fastavro 1.12.2, Node.js 22, chrony 4.6. RocksDB
wiki, ClickHouse docs, Debezium "stable" docs, DynamoDB and Elasticsearch docs
are unversioned upstream; their claims were checked on 2026-09-26.

Sources prefer openable primaries: the Bitcask, LSM-tree (O'Neil 1996),
Bigtable, Dynamo, Spanner and MapReduce papers; "A Critique of ANSI SQL
Isolation Levels" (arXiv cs/0701157); Terry's "Replicated Data Consistency
Explained Through Baseball"; jepsen.io consistency-model pages; official docs.

### Overlap notes (neighbouring lessons and the angle taken here)

- L1-04 ↔ `system-design-L2-02-replication-sharding-intro` (leader/follower,
  sync vs async), `postgres-L3-08-streaming-replication`,
  `postgres-L4-02-logical-replication`: this lesson tests *what the log
  carries* (statement vs row vs physical WAL vs logical decoding). The
  slot/WAL-retention item was cut because both postgres lessons test it.
- L1-05 ↔ `postgres-L1-06-transactions-intro`, `postgres-L2-05-isolation-levels`,
  `system-design-L1-03-sql-vs-nosql`: tests the meaning of each ACID letter,
  dirty writes, durability limits (write-back caches), and unknown commit
  outcomes. Autocommit, savepoint and Read-Uncommitted-in-PostgreSQL items were
  cut as duplicates.
- L1-06 ↔ `system-design-L2-04-message-queues`, `system-design-L3-04-event-driven`
  (log vs queue, replay): here the angle is derived data, batch re-execution
  semantics, compaction and event time.
- L2-04 ↔ `system-design-L2-01-cap-consistency` (read-your-writes and monotonic
  reads *definitions*): here consistent prefix, implementations (sticky
  routing, LSN checks, replay-timestamp bounds), cross-device limits.
  `synchronous_commit = remote_apply` was cut: `postgres-L3-08` tests it.
- L2-05 ↔ `system-design-L3-01-consistent-hashing` (quorum, sloppy quorum and
  hinted handoff intro) and `system-design-L2-01-cap-consistency` (quorum
  reads): here sloppy quorums breaking the overlap argument, read repair,
  Merkle anti-entropy, LWW data loss, sibling merges.
- L2-06 ↔ `postgres-L2-05-isolation-levels` (level defaults, 40001 retry
  loops) and `postgres-L3-07-locking-contention` (`FOR UPDATE` blocking): here
  the anomaly taxonomy (P4, A5A, A5B, phantoms) and which remedy stops which.
- L2-07 ↔ `system-design-L4-02-partition-failures` (fencing tokens): here only
  clocks and pauses; fencing itself is deferred to L4-02 of this skill.
- L2-08 ↔ `system-design-L2-02-replication-sharding-intro`,
  `system-design-L3-02-database-sharding` (scatter/gather, routing),
  `aws-cloud-L2-03-databases` (DynamoDB basics): here local vs global index
  mechanics, GSI/LSI consistency, item-collection limits, fan-out tail latency.
- Planned: L3-01 ↔ `system-design-L3-01`/`L3-02`; L3-03 ↔ `postgres-L2-05`,
  `postgres-L3-03-mvcc-bloat`; L3-04 ↔ `system-design-L2-01`; L3-07 ↔
  `system-design-L3-04`, `system-design-L4-01-distributed-transactions`
  (outbox/CDC); L4-02 ↔ `system-design-L4-02`, `system-design-L3-05-consensus-election`;
  L4-03 ↔ `system-design-L3-05`; L4-04 ↔ `system-design-L4-05-delivery-semantics`.
  Authors must read those stems first and pick a different angle.

### Runnable grounding (captured 2026-09-26)

- PostgreSQL 17.11 (`docker run postgres:17`, two sessions via psycopg2):
  lost update at Read Committed (final 11), `could not serialize access due to
  concurrent update` at Repeatable Read, atomic increment and `FOR UPDATE`
  (final 12), write skew at Repeatable Read (0 on call) vs Serializable
  (`read/write dependencies`, 1 on call), phantom double-booking (2 vs 1),
  `COMMIT` after error printing `ROLLBACK`, aborted-block errors, savepoint
  fix, dirty-write lock timeout, `test_decoding` output, delayed standby
  stale read (`recovery_min_apply_delay = 10s`), `SHOW block_size` = 8192.
- Python 3.12 (`python:3.12-slim`): Protobuf 7.36.2 wire bytes, unknown-field
  round trip, int64→int32 truncation, renumbered and reused field numbers;
  fastavro 1.12.2 schema resolution (defaults, aliases, promotions, missing
  writer schema). Node.js 22: JSON 2^53 + 1 rounding.

---

## agentic-engineering

Building reliable systems on top of LLMs: prompt and context engineering,
tool/function calling, agent loops and workflow patterns, retrieval (RAG),
the Model Context Protocol, evals and observability, guardrails and
prompt-injection defense, multi-agent orchestration, and working with coding
agents. Model internals (training, attention, tokenization, sampling) belong
to `ai-fundamentals`; this skill tests the *building* side only. No
certification blueprint exists; weights are editorial (**assumed**), derived
from the topic structure of Anthropic's engineering guidance ("Building
effective agents", context-engineering and tool-writing posts), the MCP
specification, and the OWASP Top 10 for LLM Applications 2025.

Tracks: `tools-mcp` 21% · `agent-architecture` 17% · `security-guardrails` 17% ·
`prompt-context` 14% · `retrieval-rag` 14% · `evals-observability` 10% ·
`coding-agents` 7% — all **assumed**. Lesson allocation: tools-mcp 6,
agent-architecture 5, security-guardrails 5, prompt-context 4,
retrieval-rag 4, evals-observability 3, coding-agents 2.

Version pin **MCP specification 2026-07-28 / vendor docs as of 2026-09**.
Content-rot policy for this skill: test durable mechanisms (why a tool
description matters, how a loop terminates, why retrieved text is untrusted,
what an eval measures), never model names, prices, or leaderboard numbers.
Any API field name is copied from the official page opened on the
`last-verified` date.

Pin evidence (opened 2026-09-25; MCP overview re-opened 2026-09-26):

- MCP: modelcontextprotocol.io/specification/latest resolves to revision
  **2026-07-28** (its schema link is `schema/2026-07-28/schema.ts`). The
  overview lists the base protocol as "Stateless, self-contained requests" and
  "Per-request capability negotiation"; per the authoring agent's reading of
  the basic pages there is no `initialize` handshake, protocol version and
  client capabilities travel in per-request `_meta`, results carry
  `resultType`, and server-to-client input goes through `InputRequiredResult`.
  Lessons avoid initialize/session items for that reason. **Open:** the same
  overview still says extensions are "negotiated during initialization";
  resolve against `/specification/2026-07-28/basic` before any item claims MCP
  has no initialization step at all. Pages opened: `/specification/2026-07-28/{basic,
  architecture, server/tools, server/resources, server/prompts,
  basic/transports, basic/transports/stdio, basic/security_best_practices}`.
- Anthropic Messages API tool use (platform.claude.com/docs, 2026-09):
  tool fields `name` (regex `^[a-zA-Z0-9_-]{1,128}$`), `description`,
  `input_schema`, optional `input_examples`, `strict`; content blocks
  `tool_use` (`id`, `name`, `input`) and `tool_result` (`tool_use_id`,
  `content`, `is_error`); `tool_choice` types `auto` / `any` / `tool` /
  `none` with `disable_parallel_tool_use`; `stop_reason` values
  `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`,
  `refusal`, `model_context_window_exceeded`. Forced `tool_choice`
  (`any`/`tool`) is unsupported on some 2026 models, so no item keys on it.
- OpenAI function calling (developers.openai.com/api/docs/guides/function-calling,
  2026-09): `type: function`, `name`, `description`, `parameters`, `strict`;
  strict mode needs `additionalProperties: false` and every property in
  `required`; results return as `function_call_output` with `call_id`.
- OWASP Top 10 for LLM Applications **2025** (genai.owasp.org/llm-top-10/).

---

## ai-fundamentals

How modern AI works, from the model's side: machine-learning basics, neural
networks and training, tokenization and embeddings, transformers and
attention, pretraining vs fine-tuning vs preference tuning, inference and
sampling, evaluation, and known failure modes. Building *with* models
(prompting, tool calling, agent loops, RAG, MCP, agent evals, guardrails)
belongs to `agentic-engineering`, not here. L1 assumes a software engineer
with no ML background; L4/BR reach staff-ML-engineer depth (scaling laws,
mixed precision, attention variants, eval contamination).

No certification blueprint exists. Weights are editorial (**assumed**),
informed by the topic order of Stanford CS229/CS231n course notes and the
primary papers the lessons cite.

Tracks: `ml-foundations` 24% · `training-alignment` 17% · `inference` 17% ·
`evaluation-reliability` 17% · `transformers` 14% · `representations` 11%.
Lesson allocation: ml-foundations 7, training-alignment 5, inference 5,
evaluation-reliability 5, transformers 4, representations 3.

**Version pin.** Concept-level material has no pin (like algorithms): facts
cite the original paper on arXiv or university course notes. Code-grounded
items pin the versions they were actually run on — Python 3.12.14,
NumPy 2.5.3, PyTorch 2.14.0 (CPU wheel), Hugging Face `tokenizers` 0.23.2 —
in Docker `python:3.12`. Each lesson's `version-pin` names the libraries its
code uses. PyTorch facts cite the versioned docs path
`docs.pytorch.org/docs/2.14/`. Tokenizer outputs also depend on the
vocabulary file (`gpt2`, `bert-base-uncased` `tokenizer.json` from the Hub),
which the pin names. Hugging Face `transformers` is cited only for decoding
definitions (greedy, sampling, `GenerationConfig` parameters); it was not
installed or run. No item tests a model name, parameter count, price or
benchmark score.

---

## backend-engineering

Changing a running service: API contracts, data changes, failure handling,
performance and access control, decided under stated constraints. Blank-page
architecture belongs to `system-design`; single-tool behavior to `postgres`,
`go` or `nestjs` (cross-list with `also`).

Scenario track: tests the choice of strategy for a job task on a running
system, not tool facts (see AUTHORING.md → "Scenario tracks"). Option items
carry `### Tradeoffs` (SCHEMA.md). Held out of the launch bundle until the MVP
checkpoint (ADR-0003). No certification blueprint exists; weights are
editorial (**assumed**).

Tracks: `api-contracts` 25% · `failure-handling` 25% · `data-changes` 20% ·
`performance` 20% · `access-security` 10%.

**Version pin.** Concept items have no pin. Code items pin what they ran on
(e.g. PostgreSQL 17, Go 1.27, Node 22) and name it in `### Verified-output`.

---

## frontend-engineering

Changing a running web product from the client side: rendering and state,
performance budgets, data fetching, accessibility and shipping safely.

Scenario track: tests the choice of strategy for a job task on a running
system, not tool facts (see AUTHORING.md → "Scenario tracks"). Option items
carry `### Tradeoffs` (SCHEMA.md). Held out of the launch bundle until the MVP
checkpoint (ADR-0003). No certification blueprint exists; weights are
editorial (**assumed**).

Tracks: `rendering-state` 30% · `performance` 25% · `data-fetching` 15% ·
`accessibility` 15% · `delivery` 15%.

**Version pin.** Concept items have no pin; web platform facts cite web.dev,
MDN or the WAI-ARIA Authoring Practices. Framework code pins the version npm
reported on the authoring date, checked at authoring time.

---

## sre

Keeping a service running: SLOs and error budgets, alerting, incident
response, release safety, capacity and postmortems. Tool mechanics belong to
`kubernetes`, `linux` and `aws-cloud` (cross-list with `also`).

Scenario track: tests the choice of strategy for a job task on a running
system, not tool facts (see AUTHORING.md → "Scenario tracks"). Option items
carry `### Tradeoffs` (SCHEMA.md). Held out of the launch bundle until the MVP
checkpoint (ADR-0003). No certification blueprint exists; weights are
editorial (**assumed**).

Tracks: `slos-budgets` 25% · `capacity-cost` 20% · `alerting-observability`
15% · `incident-response` 15% · `release-safety` 15% · `postmortems-toil` 10%.

**Version pin.** None; practice facts cite sre.google (SRE book, workbook).

---

## sql

Writing and debugging SQL that gives the right answer on the engine actually
running: PostgreSQL, MySQL or SQLite. Every item starts from a job moment: a
wrong report, a failed port, a CI failure, a review comment. Engine
administration and PostgreSQL-only query facts belong to `postgres`
(cross-list with `also`).

Tool track: plain `### Why not`, schema 1. Every code item carries
`### Verified-output` from a real run naming the engine and version, and a
cross-engine item shows the output of every engine it names. Held out of the
launch bundle until the MVP checkpoint (ADR-0003, ADR-0009). No certification
blueprint exists; weights are editorial (**assumed**).

Tracks: `engine-dialects` 40% · `analytics-patterns` 21% ·
`query-correctness` 18% · `data-changes` 14% · `query-performance` 7%.

**Version pin.** PostgreSQL 17, MySQL 8.4 LTS, SQLite 3.51 (see AUTHORING.md
→ "Version pins"). No SQL Server: its images are amd64-only and cannot be run
on the authoring host.

---

## appsec

Finding and fixing security defects in code you ship: the missing check, the
trusted input, the token that verifies itself, the dependency that turned
hostile. Defensive only: every item is a detection or a fix, never an exploit
chain. Tool facts belong to the tool's track (`nestjs`, `postgres`,
`aws-cloud`, `kubernetes`, `agentic-engineering`); strategy-under-constraints
framing belongs to `backend-engineering`. This track owns the defect in an
artifact (a diff, a log line, an advisory) and cross-lists with `also`.

Tool track: plain `### Why not`, schema 1. Held out of the launch bundle until
the MVP checkpoint (ADR-0003, ADR-0009). No developer appsec certification
publishes weights; weights are editorial (**assumed**), anchored to the OWASP
Top 10:2025 ranking and the ASVS 5.0 chapters.

Tracks: `access-control` 20% · `browser-and-client` 17% ·
`input-and-injection` 15% · `tokens-and-oauth` 12% · `secrets-and-crypto` 11%
· `supply-chain` 10% · `authn-and-sessions` 8% · `logging-and-failure` 7%.

**Version pin.** Concepts unpinned; code items pin what they ran on (Node 22,
Express 5, Python 3.12) and name it in `### Verified-output`.

---

## nodejs

The Node.js runtime as it behaves under your code: the event loop phases,
`process.nextTick` and `setImmediate`, libuv, streams and backpressure, the
ESM/CommonJS module systems and package resolution, process lifecycle and
signals, `http`/`net`, diagnostics, and the runtime's own tooling (`node
--test`, `--watch`, npm mechanics). A fact's home is where its mechanism lives
(ADR-0018): Promise and microtask ordering belong to `typescript`
(`js-semantics`); supply-chain attacks to `appsec`; scaling strategy (cluster
vs workers vs processes) to `backend-engineering`; Nest usage to `nestjs`.
Others reach a fact here by `also`, never by restating it. Existing event-loop
items in other tracks are cross-listed into this track, not rewritten, and do
not count toward its progress.

Tool track: plain `### Why not`, schema 1, held out (ADR-0003, ADR-0018).
Launch formats only. Every code item carries `reveal.verified_output` from a real
run in `node:26` with the `node --version` line. 30 lessons: L1 6 · L2 8 · L3
8 · L4 4 · BR 4. No certification blueprint exists; weights are editorial
(**assumed**).

Tracks: `async-and-event-loop` 20% · `streams-and-io` 18% ·
`modules-and-packages` 18% · `process-and-lifecycle` 14% ·
`http-and-networking` 12% · `diagnostics-and-performance` 10% ·
`runtime-tooling` 8%.

**Version pin.** Node 26 (see AUTHORING.md → "Version pins"). Items using a
feature newer than Node 22 carry `min_version`; pilots are re-run on the Node
26 LTS build after 2026-10-28. Repin each October with the LTS cadence. Facts
cite nodejs.org/api and nodejs.org/learn.

---

## typescript

The TypeScript type system and compiler, plus the JavaScript semantics
underneath it (`js-semantics`), so plain-JS learners are served too:
coercion and equality, `this` binding, Promise and microtask ordering,
types and narrowing, generics, type-level programming, `tsconfig` and the
compiler, declaration files and interop. Runtime scheduling (`nextTick`,
`setImmediate`, libuv), streams and modules as Node loads them belong to
`nodejs`; framework usage to `nestjs` and `frontend-engineering`. Others
reach a fact here by `also`, never by restating it (ADR-0018).

Tool track: plain `### Why not`, schema 1, held out (ADR-0003, ADR-0018).
Launch formats only. Every code item carries `reveal.verified_output` from a real
`tsc` or `node` run naming the version. 30 lessons: L1 6 · L2 8 · L3 8 · L4 4
· BR 4, plus `js-semantics` lessons beyond that count (ADR-0020: 18 added
2026-10-24, L1 3 · L2 7 · L3 6 · L4 2). No certification blueprint exists;
weights are editorial (**assumed**).

Tracks: `js-semantics` 20% · `type-fundamentals` 18% ·
`narrowing-and-control-flow` 15% · `generics` 15% · `type-level` 12% ·
`compiler-and-config` 12% · `interop-and-declarations` 8%.

**Version pin.** TypeScript 7.0.2, the Go-native compiler (see AUTHORING.md →
"Version pins"). Config items follow 7.0: options removed in 7.0 are wrong
answers, not alternatives. Facts cite the typescriptlang.org handbook, the
tsconfig reference and the TS 7 release notes; JS semantics cite
tc39.es/ecma262 and MDN.

---

## Blueprint sources

- CKA curriculum v1.35 domains & weights: CNCF/Linux Foundation curriculum
  (github.com/cncf/curriculum) — Troubleshooting 30%, Cluster Architecture,
  Installation & Configuration 25%, Services & Networking 20%, Workloads &
  Scheduling 15%, Storage 10%. Verified via search 2026-09-18; authors must
  re-verify against the official curriculum PDF before publishing CKA-tagged
  lessons.
- AWS CLF-C02 exam guide: d1.awsstatic.com/training-and-certification/
  docs-cloud-practitioner/AWS-Certified-Cloud-Practitioner_Exam-Guide.pdf —
  Cloud Concepts 24%, Security & Compliance 30%, Cloud Technology & Services
  34%, Billing, Pricing & Support 12%. (A third-party blog claims 16% for
  billing; the official PDF says 12% — official wins.)
- EDB PostgreSQL certifications (Associate/Professional):
  enterprisedb.com/training/certification-exams — topic lists only, no
  published weights; postgres weights above are editorial.
- Go, system-design, algorithms, linux, rust, nestjs, data-intensive,
  agentic-engineering, ai-fundamentals, backend-engineering,
  frontend-engineering, sre, sql, appsec, nodejs and typescript have no
  certification blueprint;
  weights are editorial and marked **assumed** in each section.
