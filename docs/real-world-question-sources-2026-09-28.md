# Real-world question sources per track

Research note, 2026-09-28. Every URL below was opened on that date with
WebFetch unless tagged `(curl 200 only)`. Each pool passes AUTHORING.md
"Quality rules" 1–3 (primary URL, pinned-version code, real misconceptions)
and fits the scenario style of `backend-engineering-L3-01` / `sre-L3-01`:
stem = a job moment, constraints gate the pick.

Seed kinds: **incident** (postmortem-backed what-do-you-do), **review-diff**
(a PR line to accept/reject), **what-breaks** (config + timeline), **order-steps**.

## go

- https://go.dev/wiki/CommonMistakes — review-diff. Seed: reviewer flags `go func() { use(v) }()` inside a `range` loop in a module pinned to `go 1.21`; what does the diff need (page names both loop-var mistakes; pair with https://go.dev/doc/go1.22 which states the per-iteration change).
- https://go.dev/doc/articles/race_detector — what-breaks, predict-output. Seed: paste the "accidentally shared `err`" example's `-race` report and ask which line to change.
- https://go.dev/doc/diagnostics — order-steps. Seed: p99 latency doubled after deploy; order pprof/trace/GODEBUG steps.
- https://pkg.go.dev/vuln/list — incident. Seed: `govulncheck` reports GO-2026-6372 (amqp091-go oversized payload); what ships Friday.
- https://github.com/golang/go/issues?q=is%3Aissue+is%3Aclosed+label%3ANeedsFix — what-breaks from closed, reproduced bugs (filter to runtime/net labels; skip doc-only ones like #81608).

## kubernetes

- https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/ — order-steps, what-breaks. Seed: Pod stuck `Terminating` after a webhook rollout; page names finalizers and ValidatingWebhookConfiguration as the cause.
- https://kubernetes.io/docs/tasks/debug/ — index for `debug-service`, `debug-statefulset`, `crictl` pages (evidence items from real `kubectl describe` output).
- https://kubernetes.io/docs/reference/issues-security/official-cve-feed/ — incident. Seed: CVE-2026-2270 (StatefulSet write perms allow cross-namespace pod creation); which RBAC change closes it.
- https://github.com/cncf/curriculum — CKA/CKAD/CKS task statements as stem frames (CC-BY 4.0).
- https://k8s.af/ — index only; each entry must be re-cited to the company's own postmortem (see failing pools).
- https://github.com/kubernetes/kubernetes/issues?q=is%3Aissue+is%3Aclosed+label%3Akind%2Fbug — closed bugs with repro steps.

## postgres

- https://wiki.postgresql.org/wiki/Don%27t_Do_This — review-diff. Seed: migration adds `created_at timestamp` and `NOT IN (subquery)`; which two lines the reviewer blocks and why (19 named anti-patterns).
- https://www.postgresql.org/docs/current/routine-vacuuming.html — incident. Seed: `ERROR: database is not accepting commands that assign new transaction IDs`; order the recovery (page gives the 3-million-XID threshold and VACUUM-still-runs rule).
- https://wiki.postgresql.org/wiki/Lock_Monitoring — what-breaks from a real `pg_locks`/`pg_stat_activity` blocking query.
- https://www.postgresql.org/list/pgsql-bugs/2026-09/ — incident/predict-output from closed bug threads. Seed: BUG #19650 (`to_date` silently truncates 4+-digit day-of-year).
- https://www.postgresql.org/support/security/ — incident. Seed: CVE-2026-19385 pg_dump heap overflow; which nightly job to pause.
- https://www.postgresql.org/docs/release/ — behaviour changes between pinned minors (e.g. 17.x) for "after upgrade X broke" stems.

## system-design

- https://aws.amazon.com/premiumsupport/technology/pes/ — incident. Seed: S3 2017 (https://aws.amazon.com/message/41926/): a capacity-removal command with a typo took out the index subsystem; which blast-radius control would have bounded it.
- https://blog.cloudflare.com/tag/post-mortem/ — first-party incident reports. Seed: 18 Nov 2025 outage, a Bot Management feature file generated too large; what a size guard on config propagation must check.
- https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW — incident (12 Jun 2025): a quota policy with blank fields replicated globally hit a null-pointer in newly deployed code; feature-flag vs staged rollout.
- https://github.blog/tag/github-availability-report/ — monthly first-party reports with per-incident causes.
- https://github.com/danluu/post-mortems — index only; cite the linked primary (many are archive.org copies).
- https://builder.aws.com/learn/topics/builders-library — AWS-authored practice articles (old `aws.amazon.com/builders-library/*` URLs 301 to `builder.aws.com/content/...`; use the resolved URL).

## algorithms

- https://www.kb.cert.org/vuls/id/903934 — incident. Seed: a JSON API's CPU pins at 100% on a 2 MB body of colliding keys; which hash-table property is missing.
- https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/ — what-breaks. Seed: WAF rule `.*(?:.*=.*)` deployed globally; name the backtracking mechanism and the guard.
- https://bugs.openjdk.org/browse/JDK-5045582 — review-diff. Seed: `mid = (low + high) >> 1` on a 2^30-element array; which rewrite the reviewer asks for.
- https://bugs.openjdk.org/browse/JDK-8072909 — what-breaks: TimSort run-stack invariant, AIOOBE on adversarial input.
- https://pkg.go.dev/sort#Slice — review-diff. Seed: report rows sorted by `sort.Slice` on date then displayed by insertion order; page states stability is not guaranteed.
- https://github.com/python/cpython/issues — closed performance/complexity issues with repro.

## aws-cloud

- https://aws.amazon.com/premiumsupport/technology/pes/ — incident (DynamoDB us-east-1, 19 Oct 2025; S3 2017). Seed: dependency on a single-region control plane; which architecture change the PES recommends.
- https://docs.aws.amazon.com/AmazonECS/latest/developerguide/troubleshooting.html — what-breaks, order-steps from stopped-task error codes, `CannotPullContainer`, service event messages, Fargate throttling.
- https://repost.aws/knowledge-center/ecs-task-stopped `(curl 200 only; WebFetch 403)` — AWS-authored troubleshooting articles; open in a browser to cite.
- https://d1.awsstatic.com/training-and-certification/docs-sa-assoc/AWS-Certified-Solutions-Architect-Associate_Exam-Guide.pdf — SAA-C03 task statements as stem frames.
- https://aws.amazon.com/security/security-bulletins/ — incident. Seed: CVE-2026-96883 (pgcollection RCE); which layer to patch first.
- https://www.wellarchitectedlabs.com/ — hands-on labs; the site now leans to cost/dashboards, so pick labs with concrete steps.

## linux

- https://www.kernel.org/doc/html/latest/admin-guide/sysctl/vm.html — what-breaks. Seed: JVM with `-Xmx` above RAM starts on one box and fails with ENOMEM on another; `overcommit_memory` mode 2 (also https://www.kernel.org/doc/html/latest/mm/overcommit-accounting.html).
- https://www.kernel.org/doc/html/latest/admin-guide/index.html — index: cgroup v2, OOM, sysrq, kernel parameters.
- https://man7.org/linux/man-pages/man2/fork.2.html — review-diff. Seed: threaded daemon calls `malloc` in the child before `execve`; NOTES names the async-signal-safe rule. Same pool: https://man7.org/linux/man-pages/man5/systemd.service.5.html (`Type=oneshot` cannot `Restart=always`).
- https://docs.kernel.org/process/cve.html plus https://lore.kernel.org/linux-cve-announce/ `(curl 200 only; Anubis blocks WebFetch)` and https://git.kernel.org/pub/scm/linux/security/vulns.git/tree/cve/published `(curl 200 only)` — kernel CVE records keyed by fix commit.
- https://training.linuxfoundation.org/certification/linux-foundation-certified-sysadmin-lfcs/ — LFCS domain/competency list for stem frames.

## rust

- https://doc.rust-lang.org/error_codes/E0502.html (and siblings) — review-diff, predict-output. Seed: paste rustc's E0502 on a `&mut` while an `&` is live; which reorder compiles.
- https://doc.rust-lang.org/nomicon/ — what-breaks for `unsafe`: exception safety, aliasing, `Send`/`Sync`.
- https://docs.rs/tokio/latest/tokio/sync/struct.Mutex.html — what-breaks. Seed: `std::sync::Mutex` guard held across `.await` deadlocks under load; docs state it "virtually never leads to correct concurrent code".
- https://rustsec.org/advisories/ — incident. Seed: `cargo audit` reports RUSTSEC-2026-0312 (x509 name-constraint bypass); which service to rotate first.
- https://rust-lang.github.io/rust-clippy/master/index.html — review-diff: 834 lints, each with "why is this bad" and a before/after.
- https://github.com/rust-lang/rust/issues?q=is%3Aissue+label%3AI-unsound — soundness holes with minimal repros (e.g. #162997 MIR DSE).

## nestjs

- https://docs.nestjs.com/faq/common-errors — what-breaks. Seed: `Nest can't resolve dependencies of X (?, Y)` after moving a provider to a new module; which `exports`/`imports` line fixes it; `NEST_DEBUG` as evidence.
- https://docs.nestjs.com/faq/request-lifecycle — order-steps. Seed: order middleware, guards, interceptors, pipes, filters for an inbound request and the response path.
- https://github.com/advisories?query=nestjs — incident. Seed: GHSA-6v32-fjc9-9qf6 (Fastify middleware bypass via trailing slash); which route guard change closes it.
- https://nodejs.org/en/learn/diagnostics/memory — order-steps from real heap-snapshot/GC-trace symptoms.
- https://nodejs.org/en/learn/getting-started/security-best-practices — what-breaks by CWE (prototype pollution, request smuggling, DoS).
- https://expressjs.com/en/advanced/best-practice-performance.html — review-diff (sync fs call in a handler, missing error handling).

## data-intensive

- https://kafka.apache.org/43/design/design/ ("Message Delivery Semantics") — what-breaks. Seed: consumer commits offsets before processing; page maps that to at-most-once; idempotent producer since 0.11. Ops evidence at https://kafka.apache.org/43/operations/.
- https://jepsen.io/analyses — incident. Seed: a Jepsen report's named anomaly (lost updates under partition) against a pinned version; which isolation/quorum setting the report says was missing.
- https://www.postgresql.org/docs/current/transaction-iso.html — what-breaks. Seed: SQLSTATE 40001 in a batch job; page says retry the whole transaction.
- https://github.com/ept/hermitage — predict-output: isolation anomaly matrix per database (PostgreSQL, MySQL, CockroachDB, ...).
- https://debezium.io/documentation/reference/stable/connectors/postgresql.html — what-breaks: pgoutput drops generated columns, DDL not captured, slot/WAL retention.
- https://cwiki.apache.org/confluence/display/KAFKA/Kafka+Improvement+Proposals — design rationale (KIP-98 exactly-once) for "why" text.

## agentic-engineering

- https://modelcontextprotocol.io/specification/latest/basic/security_best_practices — what-breaks. Seed: MCP proxy with a static client_id and consent cookie; page describes the confused-deputy flow and the MUSTs (per-client consent, exact redirect_uri match, token passthrough forbidden).
- https://modelcontextprotocol.io/specification/latest — normative "Tool Safety": tool annotations are untrusted unless from a trusted server.
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview — review-diff on tool loops (`tool_result` per `tool_use_id`, `disable_parallel_tool_use`, missing required params are guessed by smaller models).
- https://developers.openai.com/api/docs/guides/function-calling — cross-vendor: `strict: true` requires `additionalProperties: false` and all fields required.
- https://genai.owasp.org/llm-top-10/ — incident framing by category (LLM01 prompt injection, LLM06 excessive agency).
- https://github.com/advisories?query=prompt+injection — real advisories (GHSA-g5f9-3xfg-p9mf: ChatML special-token forgery in crawled text).

## ai-fundamentals

- https://huggingface.co/docs/transformers/main/en/llm_tutorial ("Pitfalls") — predict-output. Seed: batched generate prints `1, 2, 33333333333`; page attributes it to right-padding and shows `padding_side="left"`.
- https://huggingface.co/docs/transformers/main/en/generation_strategies — what-breaks: greedy repeats on long outputs; when beam vs sampling.
- https://docs.pytorch.org/docs/2.14/notes/numerical_accuracy.html — what-breaks. Seed: eval differs between batch sizes; `(A@B)[0]` vs `A[0]@B[0]` not bitwise equal; TF32 reads 10 mantissa bits.
- https://docs.pytorch.org/docs/2.14/notes/randomness.html — order-steps for a reproducibility bug (`use_deterministic_algorithms`, CUDA nondeterminism).
- https://docs.nvidia.com/deeplearning/performance/mixed-precision-training/index.html — what-breaks: fp16 gradients underflow without loss scaling.
- https://developers.google.com/machine-learning/guides/rules-of-ml — review-diff on ML-system decisions (numbered rules); https://arxiv.org/abs/1706.03762 and other arXiv papers for mechanism "why".

## Pools that look good but fail the rules

- **k8s.af and danluu/post-mortems as sources.** Indexes only; entries point at Reddit threads, YouTube talks and archive.org copies. Usable when the target is the company's own incident report; otherwise no.
- **Company engineering blogs (Cloudflare, GitHub, Anthropic engineering) as a class.** AUTHORING.md bans blogs. First-party *incident reports* on those domains are postmortems with a URL and pass; general practice posts (e.g. https://www.anthropic.com/engineering/building-effective-agents, verified) do not. Owner ruling needed on the boundary.
- **go.dev/blog.** Official but a blog; cite the spec/release note it links instead.
- **Stack Overflow, Server Fault, Kubernetes forum, Slack.** Linked from kubernetes.io "Getting help", not primary.
- **github.blog/category/engineering/infrastructure/.** Practice posts, no incident content (verified).
- **status.cloud.google.com/summary.** Lists titles only; cite the per-incident page.
- **wellarchitectedlabs.com.** Mostly cost/dashboard labs now; thin on failure scenarios.
- **The Rust Performance Book, "Rules of ML" as authority for tool facts.** Author-hosted or advisory; use for framing, cite the tool doc for the fact.
- **Anubis-gated kernel pages (lore.kernel.org, git.kernel.org).** Primary, but only curl-verifiable; record `last-verified` from a browser visit.
