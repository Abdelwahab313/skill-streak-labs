---
title: SkillStreak skill map & tracking backbone
status: canonical
created: 2026-09-18
updated: 2026-09-18
---

# Tracks

The tracking backbone. Each skill lists its tracks (domains) with blueprint
weights, then a lesson table in the format defined in `SCHEMA.md`. Authoring
agents own one skill directory each, take lesson ids from these tables (never
invent ids), and update only the `Status` column of their own rows.

**Question targets:** 12 per lesson, 10 per BR lesson (band is always 8–15); `schema: 2` lessons 16–24, target 20.
**Status:** `planned` → `drafted` → `verified` → `published` (see SCHEMA.md).

Planned totals:

| Skill | Lessons | Questions |
| --- | :---: | :---: |
| go | 30 | 354 |
| kubernetes | 30 | 354 |
| postgres | 30 | 354 |
| system-design | 30 | 350 |
| algorithms | 30 | 354 |
| aws-cloud | 30 | 354 |
| linux | 27 | 596 |
| rust | 29 | 342 |
| nestjs | 30 | 354 |
| data-intensive | 29 | 342 |
| agentic-engineering | 29 | 342 |
| ai-fundamentals | 29 | 342 |
| backend-engineering | 20 | 234 |
| frontend-engineering | 20 | 234 |
| sre | 20 | 234 |
| sql | 28 | 330 |
| appsec | 30 | 352 |
| **Total** | **471** | **~5,822** |

Domain weights guide *lesson allocation*, approximated to whole lessons; exact
percentages are targets for the question level over time, not hard rules.

---

## go

No official certification exists; blueprint derived from the Go language spec
(go.dev/ref/spec), Effective Go, and the Go FAQ. Weights are editorial
(single-sourced judgment, marked **assumed**).

Tracks: `language-core` 30% · `concurrency` 25% · `stdlib` 20% ·
`internals-performance` 15% · `tooling` 10% — version pin **Go 1.27**.

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| go-L1-01-syntax-basics | Syntax basics | L1 | language-core | 12 | verified |
| go-L1-02-types-zero-values | Types & zero values | L1 | language-core | 12 | verified |
| go-L1-03-slices-arrays | Slices & arrays | L1 | language-core | 24 | verified (schema 2 pilot) |
| go-L1-04-maps-structs | Maps & structs | L1 | language-core | 12 | verified |
| go-L1-05-functions-methods | Functions & methods | L1 | language-core | 12 | verified |
| go-L1-06-packages-modules | Packages & modules | L1 | tooling | 12 | verified |
| go-L2-01-interfaces | Interfaces | L2 | language-core | 12 | verified |
| go-L2-02-error-handling | Error handling | L2 | language-core | 12 | verified |
| go-L2-03-pointers-values | Pointers vs values | L2 | language-core | 12 | verified |
| go-L2-04-goroutines-basics | Goroutines basics | L2 | concurrency | 24 | verified (schema 2 pilot) |
| go-L2-05-channels-basics | Channels basics | L2 | concurrency | 12 | verified |
| go-L2-06-strings-runes | Strings, bytes & runes | L2 | stdlib | 12 | verified |
| go-L2-07-io-readers-writers | io.Reader / io.Writer | L2 | stdlib | 12 | verified |
| go-L2-08-testing-basics | Testing basics | L2 | tooling | 12 | verified |
| go-L3-01-concurrency-patterns | Concurrency patterns | L3 | concurrency | 12 | verified |
| go-L3-02-context | context.Context | L3 | concurrency | 12 | verified |
| go-L3-03-generics | Generics | L3 | language-core | 12 | verified |
| go-L3-04-json-marshaling | JSON marshaling | L3 | stdlib | 12 | verified |
| go-L3-05-http-servers | net/http servers | L3 | stdlib | 12 | verified |
| go-L3-06-sync-primitives | sync primitives | L3 | concurrency | 12 | verified |
| go-L3-07-defer-panic-recover | defer, panic, recover | L3 | language-core | 12 | verified |
| go-L3-08-modules-versioning | Module versioning | L3 | tooling | 12 | verified |
| go-L4-01-memory-model | Go memory model | L4 | internals-performance | 12 | verified |
| go-L4-02-gc-scheduler | GC & scheduler | L4 | internals-performance | 12 | verified |
| go-L4-03-escape-analysis | Escape analysis & allocs | L4 | internals-performance | 12 | verified |
| go-L4-04-race-detection | Data races & detection | L4 | concurrency | 12 | verified |
| go-L4-05-profiling-pprof | Profiling with pprof | L4 | internals-performance | 12 | verified |
| go-BR-01-concurrency-tradeoffs | Concurrency design tradeoffs | BR | concurrency | 10 | verified |
| go-BR-02-api-design-defense | API design: defend your choice | BR | language-core | 10 | verified |
| go-BR-03-performance-what-breaks | Performance: what breaks at scale | BR | internals-performance | 10 | verified |

---

## kubernetes

Tracks mirror the **CKA curriculum v1.35** domains and weights (CNCF, 2026):
`troubleshooting` 30% · `cluster-architecture` (installation & configuration)
25% · `networking` (services & networking) 20% · `workloads-scheduling` 15% ·
`storage` 10%. Version pin **Kubernetes 1.31+**; CKA-aligned lessons note
curriculum v1.35 (Gateway API in, PSP out — Pod Security Standards).
Lesson allocation ≈ weights: troubleshooting 8, cluster-architecture 8,
networking 6, workloads-scheduling 5, storage 3.

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| kubernetes-L1-01-pods-basics | Pods & containers | L1 | workloads-scheduling | 12 | verified |
| kubernetes-L1-02-deployments-services | Deployments & Services | L1 | workloads-scheduling | 12 | verified |
| kubernetes-L1-03-kubectl-essentials | kubectl essentials | L1 | troubleshooting | 12 | verified |
| kubernetes-L1-04-cluster-components | Cluster components | L1 | cluster-architecture | 12 | verified |
| kubernetes-L1-05-config-secrets | ConfigMaps & Secrets | L1 | workloads-scheduling | 12 | verified |
| kubernetes-L1-06-namespaces-labels | Namespaces & labels | L1 | cluster-architecture | 12 | verified |
| kubernetes-L2-01-debugging-pods | Debugging pods | L2 | troubleshooting | 12 | verified |
| kubernetes-L2-02-services-dns | Services & CoreDNS | L2 | networking | 12 | verified |
| kubernetes-L2-03-ingress-gateway-intro | Ingress & Gateway API intro | L2 | networking | 12 | verified |
| kubernetes-L2-04-pv-pvc-basics | PV & PVC basics | L2 | storage | 12 | verified |
| kubernetes-L2-05-rbac | RBAC | L2 | cluster-architecture | 12 | verified |
| kubernetes-L2-06-scheduling-basics | Scheduling: requests, limits, affinity | L2 | workloads-scheduling | 12 | verified |
| kubernetes-L2-07-probes-restarts | Probes & restart policies | L2 | troubleshooting | 12 | verified |
| kubernetes-L2-08-helm-kustomize | Helm & Kustomize | L2 | cluster-architecture | 12 | verified |
| kubernetes-L3-01-node-troubleshooting | Node troubleshooting | L3 | troubleshooting | 12 | verified |
| kubernetes-L3-02-network-troubleshooting | Network troubleshooting | L3 | troubleshooting | 12 | verified |
| kubernetes-L3-03-network-policies | NetworkPolicies | L3 | networking | 12 | verified |
| kubernetes-L3-04-gateway-api | Gateway API | L3 | networking | 12 | verified |
| kubernetes-L3-05-storage-classes | StorageClasses & dynamic provisioning | L3 | storage | 12 | verified |
| kubernetes-L3-06-kubeadm-lifecycle | kubeadm cluster lifecycle | L3 | cluster-architecture | 12 | verified |
| kubernetes-L3-07-crds-operators | CRDs & Operators | L3 | cluster-architecture | 12 | verified |
| kubernetes-L3-08-control-plane-troubleshooting | Control-plane troubleshooting | L3 | troubleshooting | 12 | verified |
| kubernetes-L4-01-etcd-backup-restore | etcd backup & restore | L4 | cluster-architecture | 12 | verified |
| kubernetes-L4-02-advanced-scheduling | Advanced scheduling & preemption | L4 | workloads-scheduling | 12 | verified |
| kubernetes-L4-03-cni-deep-dive | CNI deep dive | L4 | networking | 12 | verified |
| kubernetes-L4-04-authn-authz-deep | AuthN/AuthZ & admission deep dive | L4 | cluster-architecture | 12 | verified |
| kubernetes-L4-05-storage-failure-modes | Storage failure modes | L4 | storage | 12 | verified |
| kubernetes-BR-01-upgrade-tradeoffs | Cluster upgrades: tradeoffs | BR | cluster-architecture | 10 | verified |
| kubernetes-BR-02-multi-tenancy-defense | Multi-tenancy: defend your choice | BR | networking | 10 | verified |
| kubernetes-BR-03-outage-what-breaks | Outage scenarios: what breaks | BR | troubleshooting | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| postgres-L1-01-select-basics | SELECT basics | L1 | sql-queries | 12 | verified |
| postgres-L1-02-joins | Joins | L1 | sql-queries | 12 | verified |
| postgres-L1-03-ddl-data-types | DDL & data types | L1 | sql-queries | 12 | verified |
| postgres-L1-04-psql-basics | psql basics | L1 | administration | 12 | verified |
| postgres-L1-05-constraints-keys | Constraints & keys | L1 | sql-queries | 12 | verified |
| postgres-L1-06-transactions-intro | Transactions intro | L1 | architecture-config | 12 | verified |
| postgres-L2-01-aggregates-grouping | Aggregates & grouping | L2 | sql-queries | 12 | verified |
| postgres-L2-02-subqueries-ctes | Subqueries & CTEs | L2 | sql-queries | 12 | verified |
| postgres-L2-03-indexes-basics | Indexes basics | L2 | performance-indexing | 12 | verified |
| postgres-L2-04-window-functions | Window functions | L2 | sql-queries | 12 | verified |
| postgres-L2-05-isolation-levels | Transaction isolation levels | L2 | architecture-config | 12 | verified |
| postgres-L2-06-backup-restore | Backup & restore basics | L2 | administration | 12 | verified |
| postgres-L2-07-config-essentials | postgresql.conf essentials | L2 | architecture-config | 12 | verified |
| postgres-L2-08-json-jsonb | JSON & JSONB | L2 | sql-queries | 12 | verified |
| postgres-L3-01-explain-analyze | EXPLAIN ANALYZE | L3 | performance-indexing | 12 | verified |
| postgres-L3-02-vacuum-autovacuum | VACUUM & autovacuum | L3 | administration | 12 | verified |
| postgres-L3-03-mvcc-bloat | MVCC & bloat | L3 | architecture-config | 12 | verified |
| postgres-L3-04-pitr-wal | WAL & point-in-time recovery | L3 | administration | 12 | verified |
| postgres-L3-05-roles-privileges | Roles & privileges | L3 | security | 12 | verified |
| postgres-L3-06-partitioning | Declarative partitioning | L3 | performance-indexing | 12 | verified |
| postgres-L3-07-locking-contention | Locking & contention | L3 | performance-indexing | 12 | verified |
| postgres-L3-08-streaming-replication | Streaming replication | L3 | replication-ha | 12 | verified |
| postgres-L4-01-query-planner-deep | Query planner deep dive | L4 | performance-indexing | 12 | verified |
| postgres-L4-02-logical-replication | Logical replication | L4 | replication-ha | 12 | verified |
| postgres-L4-03-ha-patroni-pgbouncer | HA: Patroni & PgBouncer | L4 | replication-ha | 12 | verified |
| postgres-L4-04-advanced-indexing | Advanced indexing (GIN, BRIN, partial) | L4 | performance-indexing | 12 | verified |
| postgres-L4-05-rls-audit | Row-level security & auditing | L4 | security | 12 | verified |
| postgres-BR-01-schema-tradeoffs | Schema design: tradeoffs | BR | sql-queries | 10 | verified |
| postgres-BR-02-scaling-what-breaks | Scaling: what breaks | BR | replication-ha | 10 | verified |
| postgres-BR-03-zero-downtime-migrations | Zero-downtime migrations: defend it | BR | administration | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| system-design-L1-01-client-server-http | Client-server & HTTP | L1 | fundamentals | 12 | verified |
| system-design-L1-02-load-balancing | Load balancing basics | L1 | scalability-availability | 12 | verified |
| system-design-L1-03-sql-vs-nosql | SQL vs NoSQL | L1 | data-storage | 12 | verified |
| system-design-L1-04-caching-intro | Caching intro | L1 | caching | 12 | verified |
| system-design-L1-05-scaling-basics | Vertical vs horizontal scaling | L1 | scalability-availability | 12 | verified |
| system-design-L2-01-cap-consistency | CAP & consistency models | L2 | data-storage | 12 | verified |
| system-design-L2-02-replication-sharding-intro | Replication & sharding intro | L2 | data-storage | 12 | verified |
| system-design-L2-03-cdn-static | CDNs & static content | L2 | caching | 12 | verified |
| system-design-L2-04-message-queues | Message queues | L2 | async-messaging | 12 | verified |
| system-design-L2-05-rate-limiting | Rate limiting | L2 | fundamentals | 12 | verified |
| system-design-L2-06-api-design | API design | L2 | fundamentals | 12 | verified |
| system-design-L2-07-back-of-envelope | Back-of-envelope estimation | L2 | fundamentals | 12 | verified |
| system-design-L3-01-consistent-hashing | Consistent hashing | L3 | data-storage | 12 | verified |
| system-design-L3-02-database-sharding | Database sharding | L3 | data-storage | 12 | verified |
| system-design-L3-03-cache-invalidation | Cache strategies & invalidation | L3 | caching | 12 | verified |
| system-design-L3-04-event-driven | Event-driven architecture | L3 | async-messaging | 12 | verified |
| system-design-L3-05-consensus-election | Consensus & leader election | L3 | scalability-availability | 12 | verified |
| system-design-L3-06-idempotency-retries | Idempotency & retries | L3 | async-messaging | 12 | verified |
| system-design-L3-07-observability-slos | Observability & SLOs | L3 | scalability-availability | 12 | verified |
| system-design-L3-08-blob-storage | Blob storage design | L3 | data-storage | 12 | verified |
| system-design-L4-01-distributed-transactions | Distributed transactions | L4 | data-storage | 12 | verified |
| system-design-L4-02-partition-failures | Partition failure modes | L4 | scalability-availability | 12 | verified |
| system-design-L4-03-hot-keys | Hot keys & skew mitigation | L4 | caching | 12 | verified |
| system-design-L4-04-multi-region | Multi-region architecture | L4 | scalability-availability | 12 | verified |
| system-design-L4-05-delivery-semantics | Exactly-once & delivery semantics | L4 | async-messaging | 12 | verified |
| system-design-BR-01-url-shortener-defense | URL shortener: defend your design | BR | case-studies | 10 | verified |
| system-design-BR-02-feed-tradeoffs | News feed: fan-out tradeoffs | BR | case-studies | 10 | verified |
| system-design-BR-03-chat-tradeoffs | Chat system: tradeoffs | BR | case-studies | 10 | verified |
| system-design-BR-04-rate-limiter-what-breaks | Rate limiter: what breaks | BR | fundamentals | 10 | verified |
| system-design-BR-05-storage-choice-defense | Storage choice: defend it | BR | data-storage | 10 | verified |

---

## algorithms

Timeless material; blueprint follows standard interview/CS canon (CLRS
chapters, common interview taxonomies). Weights are editorial (**assumed**):
`trees-graphs` 22% · `dp-greedy` 20% · `arrays-strings` 18% ·
`sorting-searching` 15% · `linked-hash-structures` 15% ·
`complexity-analysis` 10%. No version pin; cite canonical sources.

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| algorithms-L1-01-big-o | Big-O basics | L1 | complexity-analysis | 12 | verified |
| algorithms-L1-02-arrays-two-pointers | Arrays & two pointers | L1 | arrays-strings | 12 | verified |
| algorithms-L1-03-strings-basics | String manipulation | L1 | arrays-strings | 12 | verified |
| algorithms-L1-04-hash-maps-sets | Hash maps & sets | L1 | linked-hash-structures | 12 | verified |
| algorithms-L1-05-stacks-queues | Stacks & queues | L1 | linked-hash-structures | 12 | verified |
| algorithms-L1-06-recursion-intro | Recursion intro | L1 | complexity-analysis | 12 | verified |
| algorithms-L2-01-binary-search | Binary search | L2 | sorting-searching | 12 | verified |
| algorithms-L2-02-sorting | Sorting algorithms | L2 | sorting-searching | 12 | verified |
| algorithms-L2-03-linked-lists | Linked lists | L2 | linked-hash-structures | 12 | verified |
| algorithms-L2-04-sliding-window | Sliding window | L2 | arrays-strings | 12 | verified |
| algorithms-L2-05-binary-trees | Binary trees | L2 | trees-graphs | 12 | verified |
| algorithms-L2-06-heaps | Heaps & priority queues | L2 | linked-hash-structures | 12 | verified |
| algorithms-L2-07-prefix-sums | Prefix sums | L2 | arrays-strings | 12 | verified |
| algorithms-L2-08-bit-manipulation | Bit manipulation | L2 | arrays-strings | 12 | verified |
| algorithms-L3-01-graph-traversal | Graph traversal (BFS/DFS) | L3 | trees-graphs | 12 | verified |
| algorithms-L3-02-topological-sort | Topological sort | L3 | trees-graphs | 12 | verified |
| algorithms-L3-03-dp-1d | Dynamic programming: 1-D | L3 | dp-greedy | 12 | verified |
| algorithms-L3-04-dp-2d | Dynamic programming: 2-D | L3 | dp-greedy | 12 | verified |
| algorithms-L3-05-backtracking | Backtracking | L3 | dp-greedy | 12 | verified |
| algorithms-L3-06-union-find | Union-find | L3 | trees-graphs | 12 | verified |
| algorithms-L3-07-tries | Tries | L3 | trees-graphs | 12 | verified |
| algorithms-L3-08-greedy | Greedy patterns | L3 | dp-greedy | 12 | verified |
| algorithms-L4-01-shortest-paths | Shortest paths (Dijkstra, BF) | L4 | trees-graphs | 12 | verified |
| algorithms-L4-02-advanced-dp | Advanced DP | L4 | dp-greedy | 12 | verified |
| algorithms-L4-03-segment-trees | Segment trees & fenwick | L4 | trees-graphs | 12 | verified |
| algorithms-L4-04-string-matching | String matching (KMP, hashing) | L4 | arrays-strings | 12 | verified |
| algorithms-L4-05-amortized-analysis | Amortized analysis | L4 | complexity-analysis | 12 | verified |
| algorithms-BR-01-complexity-defense | Complexity tradeoffs: defend it | BR | complexity-analysis | 10 | verified |
| algorithms-BR-02-structure-choice | Data-structure choice under constraints | BR | linked-hash-structures | 10 | verified |
| algorithms-BR-03-worst-case-what-breaks | Adversarial inputs: what breaks | BR | sorting-searching | 10 | verified |

---

## aws-cloud

Tracks are the official **AWS CLF-C02 exam guide** domains and weights (AWS
exam guide PDF, d1.awsstatic.com): `cloud-concepts` 24% ·
`security-compliance` 30% · `technology-services` 34% · `billing-support` 12%.
Version pin **CLF-C02**; re-pin when AWS retires the exam code.
Lesson allocation ≈ weights: technology-services 11, security-compliance 9,
cloud-concepts 5, billing-support 5.

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| aws-cloud-L1-01-cloud-concepts | Cloud concepts & value prop | L1 | cloud-concepts | 12 | verified |
| aws-cloud-L1-02-global-infrastructure | Regions, AZs, edge | L1 | cloud-concepts | 12 | verified |
| aws-cloud-L1-03-compute-ec2 | Core compute: EC2 | L1 | technology-services | 12 | verified |
| aws-cloud-L1-04-storage-s3 | Core storage: S3 | L1 | technology-services | 12 | verified |
| aws-cloud-L1-05-iam-basics | IAM basics | L1 | security-compliance | 12 | verified |
| aws-cloud-L1-06-pricing-basics | Pricing models | L1 | billing-support | 12 | verified |
| aws-cloud-L2-01-shared-responsibility | Shared responsibility model | L2 | security-compliance | 12 | verified |
| aws-cloud-L2-02-vpc-networking | VPC & networking basics | L2 | technology-services | 12 | verified |
| aws-cloud-L2-03-databases | RDS, Aurora, DynamoDB | L2 | technology-services | 12 | verified |
| aws-cloud-L2-04-serverless | Lambda & serverless | L2 | technology-services | 12 | verified |
| aws-cloud-L2-05-well-architected | Well-Architected Framework | L2 | cloud-concepts | 12 | verified |
| aws-cloud-L2-06-security-services | Security services (WAF, Shield, KMS) | L2 | security-compliance | 12 | verified |
| aws-cloud-L2-07-support-plans | Support plans | L2 | billing-support | 12 | verified |
| aws-cloud-L2-08-migration-adoption | Migration & cloud adoption | L2 | cloud-concepts | 12 | verified |
| aws-cloud-L3-01-iam-policies | IAM policies deep dive | L3 | security-compliance | 12 | verified |
| aws-cloud-L3-02-compliance-programs | Compliance programs & Artifact | L3 | security-compliance | 12 | verified |
| aws-cloud-L3-03-containers | ECS, EKS, Fargate | L3 | technology-services | 12 | verified |
| aws-cloud-L3-04-analytics-ml | Analytics & ML services | L3 | technology-services | 12 | verified |
| aws-cloud-L3-05-cost-tools | Cost management tools | L3 | billing-support | 12 | verified |
| aws-cloud-L3-06-organizations | Organizations & multi-account | L3 | security-compliance | 12 | verified |
| aws-cloud-L3-07-integration-services | SQS, SNS, EventBridge | L3 | technology-services | 12 | verified |
| aws-cloud-L3-08-monitoring | CloudWatch & CloudTrail | L3 | technology-services | 12 | verified |
| aws-cloud-L4-01-incident-response | Security incident response | L4 | security-compliance | 12 | verified |
| aws-cloud-L4-02-network-security | Network security deep dive | L4 | security-compliance | 12 | verified |
| aws-cloud-L4-03-cost-optimization | Cost optimization strategies | L4 | billing-support | 12 | verified |
| aws-cloud-L4-04-resilience-dr | Resilience & DR patterns | L4 | technology-services | 12 | verified |
| aws-cloud-L4-05-service-selection | Tricky service selection | L4 | technology-services | 12 | verified |
| aws-cloud-BR-01-architecture-defense | Architecture choice: defend it | BR | technology-services | 10 | verified |
| aws-cloud-BR-02-security-tradeoffs | Security tradeoffs | BR | security-compliance | 10 | verified |
| aws-cloud-BR-03-cost-what-breaks | Cost vs performance: what breaks | BR | billing-support | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| linux-L1-01-processes-basics | Processes & signals basics | L1 | cpu-process | 21 | verified |
| linux-L1-02-memory-basics | Memory basics: free & virtual memory | L1 | memory | 22 | verified |
| linux-L1-03-disks-filesystems-basics | Disks & filesystems basics | L1 | io-storage | 22 | verified |
| linux-L1-04-networking-basics | Networking basics: ip, ports, DNS | L1 | networking | 20 | verified |
| linux-L1-05-load-monitoring-essentials | Load average & monitoring essentials | L1 | cpu-process | 20 | verified |
| linux-L2-01-process-lifecycle-signals | Process lifecycle & signals | L2 | cpu-process | 22 | verified |
| linux-L2-02-memory-observability | Memory observability: /proc, vmstat, page cache | L2 | memory | 23 | verified |
| linux-L2-03-swap-oom-basics | Swap & OOM basics | L2 | memory | 21 | verified |
| linux-L2-04-disk-io-tools | Disk I/O tools: iostat, iotop | L2 | io-storage | 20 | verified |
| linux-L2-05-network-tools | Network tools: ss, tcpdump, curl | L2 | networking | 23 | verified |
| linux-L2-06-cpu-usage-tools | CPU usage tools: mpstat, pidstat, top fields | L2 | cpu-process | 18 | verified |
| linux-L2-07-filesystems-mounts | Filesystems, mounts & fstab | L2 | io-storage | 24 | verified |
| linux-L3-01-cgroups-resource-limits | cgroups v2 & resource limits | L3 | cpu-process | 23 | verified |
| linux-L3-02-memory-management-deep | Memory management: overcommit, THP, reclaim | L3 | memory | 24 | verified |
| linux-L3-03-oom-killer | OOM killer & memory pressure (PSI) | L3 | memory | 24 | verified |
| linux-L3-04-io-schedulers-tuning | I/O schedulers & tuning | L3 | io-storage | 24 | verified |
| linux-L3-05-tcp-stack-tuning | TCP stack behavior & tuning | L3 | networking | 24 | verified |
| linux-L3-06-network-troubleshooting | Network troubleshooting | L3 | networking | 21 | verified |
| linux-L3-07-cpu-scheduling | CPU scheduling: CFS/EEVDF, nice, affinity | L3 | cpu-process | 24 | verified |
| linux-L4-01-page-cache-writeback | Page cache & writeback internals | L4 | memory | 23 | verified |
| linux-L4-02-numa-hugepages | NUMA & hugepages | L4 | memory | 24 | verified |
| linux-L4-03-perf-tracing | perf & tracing (ftrace, eBPF basics) | L4 | cpu-process | 23 | verified |
| linux-L4-04-network-internals | Network internals: softirqs, rings, offloads | L4 | networking | 24 | verified |
| linux-L4-05-storage-internals | Block layer & storage internals | L4 | io-storage | 24 | verified |
| linux-BR-01-performance-triage | Performance triage: defend your first move | BR | cpu-process | 18 | verified |
| linux-BR-02-memory-pressure-defense | Memory pressure: defend your choice | BR | memory | 20 | verified |
| linux-BR-03-io-network-what-breaks | I/O & network: what breaks at scale | BR | networking | 20 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| rust-L1-01-variables-mutability | Variables, mutability & shadowing | L1 | types-traits | 12 | verified |
| rust-L1-02-ownership-moves | Ownership, moves & Copy | L1 | ownership-borrowing | 12 | verified |
| rust-L1-03-references-borrowing | References & borrowing | L1 | ownership-borrowing | 12 | verified |
| rust-L1-04-structs-enums-match | Structs, enums & match | L1 | types-traits | 12 | verified |
| rust-L1-05-option-result-basics | Option & Result basics | L1 | error-handling | 12 | verified |
| rust-L1-06-cargo-basics | Cargo, crates & tests | L1 | tooling-ecosystem | 12 | verified |
| rust-L2-01-lifetimes-elision | Lifetime annotations & elision | L2 | ownership-borrowing | 12 | verified |
| rust-L2-02-traits-generics | Traits & generics | L2 | types-traits | 12 | verified |
| rust-L2-03-error-propagation | `?`, From & error types | L2 | error-handling | 12 | verified |
| rust-L2-04-closures-iterators | Closures & iterators | L2 | types-traits | 12 | verified |
| rust-L2-05-strings-utf8 | String, &str & UTF-8 | L2 | ownership-borrowing | 12 | verified |
| rust-L2-06-smart-pointers | Box, Rc & RefCell | L2 | memory-unsafe-internals | 12 | verified |
| rust-L2-07-threads-send-sync | Threads, Send & Sync | L2 | concurrency-async | 12 | verified |
| rust-L3-01-trait-objects-dispatch | Trait objects & dyn dispatch | L3 | types-traits | 12 | verified |
| rust-L3-02-lifetimes-advanced | Lifetimes: HRTBs, 'static & bounds | L3 | ownership-borrowing | 12 | verified |
| rust-L3-03-async-await-basics | async/await & futures | L3 | concurrency-async | 12 | verified |
| rust-L3-04-shared-state-sync | Mutex, RwLock, Condvar & OnceLock | L3 | concurrency-async | 12 | verified |
| rust-L3-05-error-design | Library vs application error design | L3 | error-handling | 12 | verified |
| rust-L3-06-modules-workspaces | Modules, visibility & workspaces | L3 | tooling-ecosystem | 12 | verified |
| rust-L3-07-declarative-macros | Declarative macros (macro_rules!) | L3 | types-traits | 12 | verified |
| rust-L3-08-editions-migration | Editions & 2024 migration | L3 | tooling-ecosystem | 12 | verified |
| rust-L4-01-unsafe-raw-pointers | Unsafe Rust & raw pointers | L4 | memory-unsafe-internals | 12 | verified |
| rust-L4-02-layout-drop-niches | Memory layout, drop order & niches | L4 | memory-unsafe-internals | 12 | verified |
| rust-L4-03-pin-future-internals | Pin & future internals | L4 | concurrency-async | 12 | verified |
| rust-L4-04-atomics-memory-ordering | Atomics & memory ordering | L4 | concurrency-async | 12 | verified |
| rust-L4-05-variance-phantomdata | Variance & PhantomData | L4 | memory-unsafe-internals | 12 | verified |
| rust-BR-01-ownership-design-defense | Ownership design: defend your choice | BR | ownership-borrowing | 10 | verified |
| rust-BR-02-async-vs-threads-tradeoffs | Async vs threads: tradeoffs | BR | concurrency-async | 10 | verified |
| rust-BR-03-unsafe-ffi-what-breaks | Unsafe & FFI: what breaks | BR | memory-unsafe-internals | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| nestjs-L1-01-modules-basics | Modules basics | L1 | core-architecture | 12 | verified |
| nestjs-L1-02-controllers-routing | Controllers & routing | L1 | request-lifecycle | 12 | verified |
| nestjs-L1-03-providers-injection | Providers & injection | L1 | core-architecture | 12 | verified |
| nestjs-L1-04-pipes-validation-basics | Pipes & validation basics | L1 | request-lifecycle | 12 | verified |
| nestjs-L1-05-exceptions-basics | Exceptions basics | L1 | request-lifecycle | 12 | verified |
| nestjs-L1-06-cli-bootstrap | CLI & bootstrap | L1 | core-architecture | 12 | verified |
| nestjs-L2-01-custom-providers | Custom providers | L2 | core-architecture | 12 | verified |
| nestjs-L2-02-middleware | Middleware | L2 | request-lifecycle | 12 | verified |
| nestjs-L2-03-guards-authorization | Guards & authorization | L2 | security-auth | 12 | verified |
| nestjs-L2-04-interceptors | Interceptors | L2 | request-lifecycle | 12 | verified |
| nestjs-L2-05-request-lifecycle-order | Request lifecycle order | L2 | request-lifecycle | 12 | verified |
| nestjs-L2-06-injection-scopes | Injection scopes | L2 | core-architecture | 12 | verified |
| nestjs-L2-07-unit-testing | Unit testing with TestingModule | L2 | testing | 12 | verified |
| nestjs-L2-08-typeorm-integration | TypeORM integration | L2 | data-persistence | 12 | verified |
| nestjs-L3-01-dynamic-modules | Dynamic modules | L3 | core-architecture | 12 | verified |
| nestjs-L3-02-circular-dependencies | Circular deps & ModuleRef | L3 | core-architecture | 12 | verified |
| nestjs-L3-03-custom-decorators | Custom decorators & metadata | L3 | request-lifecycle | 12 | verified |
| nestjs-L3-04-transactions-repositories | Transactions & repositories | L3 | data-persistence | 12 | verified |
| nestjs-L3-05-passport-jwt | Passport & JWT auth | L3 | security-auth | 12 | verified |
| nestjs-L3-06-e2e-testing | E2E testing with supertest | L3 | testing | 12 | verified |
| nestjs-L3-07-microservices-transports | Microservices transports | L3 | advanced | 12 | verified |
| nestjs-L3-08-security-hardening | CORS, helmet & rate limiting | L3 | security-auth | 12 | verified |
| nestjs-L4-01-di-internals | DI internals & durable providers | L4 | core-architecture | 12 | verified |
| nestjs-L4-02-lifecycle-shutdown | Lifecycle hooks & shutdown | L4 | core-architecture | 12 | verified |
| nestjs-L4-03-queues-bullmq | Queues with BullMQ | L4 | advanced | 12 | verified |
| nestjs-L4-04-fastify-performance | Fastify adapter & performance | L4 | advanced | 12 | verified |
| nestjs-L4-05-websocket-gateways | WebSocket gateways | L4 | advanced | 12 | verified |
| nestjs-BR-01-scope-tradeoffs | Request context: scope tradeoffs | BR | core-architecture | 10 | verified |
| nestjs-BR-02-auth-design-defense | Auth design: defend your choice | BR | security-auth | 10 | verified |
| nestjs-BR-03-scaling-what-breaks | Scaling & CQRS: what breaks | BR | advanced | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| data-intensive-L1-01-log-structured-storage | Log-structured storage basics | L1 | storage-engines | 12 | verified |
| data-intensive-L1-02-btree-pages-wal | B-trees, pages & the write-ahead log | L1 | storage-engines | 12 | verified |
| data-intensive-L1-03-encoding-formats | Encoding formats: JSON, Protobuf, Avro | L1 | encoding-evolution | 12 | verified |
| data-intensive-L1-04-replication-log-methods | What goes in the replication log | L1 | replication-sharding | 12 | verified |
| data-intensive-L1-05-acid-guarantees | What ACID actually promises | L1 | transactions | 12 | verified |
| data-intensive-L1-06-derived-data-basics | Systems of record, batch & streams | L1 | derived-data | 12 | verified |
| data-intensive-L2-01-lsm-trees-sstables | LSM-trees, SSTables & compaction | L2 | storage-engines | 12 | verified |
| data-intensive-L2-02-column-storage | Column-oriented storage | L2 | storage-engines | 12 | verified |
| data-intensive-L2-03-schema-evolution-rules | Schema evolution: compatibility rules | L2 | encoding-evolution | 12 | verified |
| data-intensive-L2-04-replication-lag-anomalies | Replication lag anomalies | L2 | replication-sharding | 12 | verified |
| data-intensive-L2-05-leaderless-quorums | Leaderless replication & quorums | L2 | replication-sharding | 12 | verified |
| data-intensive-L2-06-weak-isolation-anomalies | Weak isolation: lost updates & write skew | L2 | transactions | 12 | verified |
| data-intensive-L2-07-unreliable-clocks | Unreliable clocks & process pauses | L2 | consistency-consensus | 12 | verified |
| data-intensive-L2-08-partitioned-secondary-indexes | Secondary indexes on sharded data | L2 | replication-sharding | 12 | verified |
| data-intensive-L3-01-rebalancing-strategies | Rebalancing: fixed, dynamic, per-node partitions | L3 | replication-sharding | 12 | verified |
| data-intensive-L3-02-conflict-resolution-crdts | Multi-leader conflicts, version vectors & CRDTs | L3 | replication-sharding | 12 | verified |
| data-intensive-L3-03-serializability-2pl-ssi | Serializability: serial execution, 2PL, SSI | L3 | transactions | 12 | verified |
| data-intensive-L3-04-linearizability | Linearizability vs serializability | L3 | consistency-consensus | 12 | verified |
| data-intensive-L3-05-batch-dataflow-joins | Batch dataflow & distributed joins | L3 | derived-data | 12 | verified |
| data-intensive-L3-06-stream-joins-windows | Stream joins, windows & watermarks | L3 | derived-data | 12 | verified |
| data-intensive-L3-07-event-sourcing-cdc | Event sourcing & change data capture | L3 | derived-data | 12 | verified |
| data-intensive-L3-08-dataflow-api-evolution | Dataflow through services, workflows & events | L3 | encoding-evolution | 12 | verified |
| data-intensive-L4-01-compaction-amplification | Compaction & read/write/space amplification | L4 | storage-engines | 12 | verified |
| data-intensive-L4-02-fencing-process-pauses | Fencing tokens, leases & Byzantine limits | L4 | consistency-consensus | 12 | verified |
| data-intensive-L4-03-total-order-broadcast | Total order broadcast & consensus | L4 | consistency-consensus | 12 | verified |
| data-intensive-L4-04-exactly-once-streams | Exactly-once in stream processing | L4 | derived-data | 12 | verified |
| data-intensive-BR-01-storage-engine-defense | Storage engine choice: defend it | BR | storage-engines | 10 | verified |
| data-intensive-BR-02-isolation-level-defense | Isolation level choice: defend it | BR | transactions | 10 | verified |
| data-intensive-BR-03-derived-data-what-breaks | Derived-data pipelines: what breaks | BR | derived-data | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| agentic-engineering-L1-01-prompt-structure-basics | Prompt structure basics | L1 | prompt-context | 12 | verified |
| agentic-engineering-L1-02-context-window-budget | The context window as a budget | L1 | prompt-context | 12 | verified |
| agentic-engineering-L1-03-tool-calling-basics | Tool calling basics | L1 | tools-mcp | 12 | verified |
| agentic-engineering-L1-04-agent-loop-basics | The agent loop | L1 | agent-architecture | 12 | verified |
| agentic-engineering-L1-05-rag-basics | Retrieval-augmented generation basics | L1 | retrieval-rag | 12 | verified |
| agentic-engineering-L1-06-untrusted-input-basics | Untrusted input & prompt injection basics | L1 | security-guardrails | 12 | verified |
| agentic-engineering-L2-01-tool-schema-design | Designing tool schemas | L2 | tools-mcp | 12 | verified |
| agentic-engineering-L2-02-tool-results-errors | Tool results, errors & parallel calls | L2 | tools-mcp | 12 | verified |
| agentic-engineering-L2-03-mcp-fundamentals | MCP fundamentals | L2 | tools-mcp | 12 | verified |
| agentic-engineering-L2-04-workflow-patterns | Workflow patterns | L2 | agent-architecture | 12 | verified |
| agentic-engineering-L2-05-context-engineering | Context engineering for long tasks | L2 | prompt-context | 12 | verified |
| agentic-engineering-L2-06-chunking-hybrid-retrieval | Chunking & hybrid retrieval | L2 | retrieval-rag | 12 | verified |
| agentic-engineering-L2-07-evals-basics | Evals: success criteria & graders | L2 | evals-observability | 12 | verified |
| agentic-engineering-L2-08-coding-agent-workflow | Working with coding agents | L2 | coding-agents | 12 | verified |
| agentic-engineering-L2-09-guardrails-least-privilege | Guardrails & least privilege | L2 | security-guardrails | 12 | verified |
| agentic-engineering-L3-01-structured-outputs | Structured outputs & strict schemas | L3 | tools-mcp | 12 | verified |
| agentic-engineering-L3-02-mcp-server-design | MCP server design & state handles | L3 | tools-mcp | 12 | verified |
| agentic-engineering-L3-03-long-horizon-state | Long-horizon agents: compaction & memory | L3 | agent-architecture | 12 | verified |
| agentic-engineering-L3-04-retrieval-quality | Retrieval quality: reranking & contextual chunks | L3 | retrieval-rag | 12 | verified |
| agentic-engineering-L3-05-agent-evals-harness | Agent evals: trials, pass@k, transcripts | L3 | evals-observability | 14 | verified |
| agentic-engineering-L3-06-injection-defense-depth | Prompt-injection defense in depth | L3 | security-guardrails | 12 | verified |
| agentic-engineering-L3-07-prompt-caching-cost | Prompt caching, cost & latency | L3 | prompt-context | 12 | verified |
| agentic-engineering-L4-01-multi-agent-orchestration | Multi-agent orchestration | L4 | agent-architecture | 12 | verified |
| agentic-engineering-L4-02-agent-tracing-observability | Agent tracing & observability | L4 | evals-observability | 12 | verified |
| agentic-engineering-L4-03-excessive-agency-sandboxing | Excessive agency & sandboxing | L4 | security-guardrails | 12 | verified |
| agentic-engineering-L4-04-coding-agent-automation | Coding agents: headless, hooks, fan-out | L4 | coding-agents | 12 | verified |
| agentic-engineering-BR-01-agent-or-workflow | Agent or workflow: defend it | BR | agent-architecture | 10 | verified |
| agentic-engineering-BR-02-context-vs-retrieval | Long context vs retrieval: tradeoffs | BR | retrieval-rag | 10 | verified |
| agentic-engineering-BR-03-agent-security-what-breaks | Agent security: what breaks | BR | security-guardrails | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| ai-fundamentals-L1-01-what-is-ml | What machine learning is | L1 | ml-foundations | 12 | verified |
| ai-fundamentals-L1-02-neural-network-basics | Neural networks: neurons & layers | L1 | ml-foundations | 12 | verified |
| ai-fundamentals-L1-03-tokens-basics | Tokens: how models read text | L1 | representations | 12 | verified |
| ai-fundamentals-L1-04-next-token-prediction | How an LLM writes: next-token prediction | L1 | inference | 12 | verified |
| ai-fundamentals-L1-05-llm-limits-basics | What LLMs get wrong | L1 | evaluation-reliability | 12 | verified |
| ai-fundamentals-L2-01-loss-gradient-descent | Loss & gradient descent | L2 | ml-foundations | 12 | verified |
| ai-fundamentals-L2-02-backprop-training-loop | Backprop & the training loop | L2 | ml-foundations | 12 | verified |
| ai-fundamentals-L2-03-overfitting-regularization | Overfitting & regularization | L2 | ml-foundations | 12 | verified |
| ai-fundamentals-L2-04-embeddings-similarity | Embeddings & similarity | L2 | representations | 12 | verified |
| ai-fundamentals-L2-05-subword-tokenization | Subword tokenization (BPE) | L2 | representations | 12 | verified |
| ai-fundamentals-L2-06-self-attention | Self-attention mechanics | L2 | transformers | 12 | verified |
| ai-fundamentals-L2-07-sampling-temperature | Sampling: temperature, top-k, top-p | L2 | inference | 12 | verified |
| ai-fundamentals-L2-08-pretraining-finetuning-rlhf | Pretraining, fine-tuning & RLHF | L2 | training-alignment | 12 | verified |
| ai-fundamentals-L3-01-transformer-block | Transformer block anatomy: residuals, norms, MLP | L3 | transformers | 12 | verified |
| ai-fundamentals-L3-02-positional-encoding | Positional encoding & RoPE | L3 | transformers | 12 | verified |
| ai-fundamentals-L3-03-optimizers-lr-schedules | Optimizers & learning-rate schedules | L3 | ml-foundations | 12 | verified |
| ai-fundamentals-L3-04-preference-tuning | Preference tuning: reward models, PPO, DPO | L3 | training-alignment | 12 | verified |
| ai-fundamentals-L3-05-lora-peft | LoRA & parameter-efficient fine-tuning | L3 | training-alignment | 12 | verified |
| ai-fundamentals-L3-06-kv-cache-context | KV cache & context windows | L3 | inference | 12 | verified |
| ai-fundamentals-L3-07-evaluating-models | Evaluating models: perplexity to benchmarks | L3 | evaluation-reliability | 12 | verified |
| ai-fundamentals-L3-08-failure-modes | Hallucination, bias & distribution shift | L3 | evaluation-reliability | 12 | verified |
| ai-fundamentals-L4-01-scaling-laws | Scaling laws & compute-optimal training | L4 | training-alignment | 12 | verified |
| ai-fundamentals-L4-02-mixed-precision | Mixed precision & numerics | L4 | ml-foundations | 12 | verified |
| ai-fundamentals-L4-03-attention-variants | Attention variants: MQA, GQA, FlashAttention | L4 | transformers | 12 | verified |
| ai-fundamentals-L4-04-inference-optimization | Quantization, batching & speculative decoding | L4 | inference | 12 | verified |
| ai-fundamentals-L4-05-eval-contamination | Eval contamination & benchmark validity | L4 | evaluation-reliability | 12 | verified |
| ai-fundamentals-BR-01-training-budget-defense | Training budget: defend your choice | BR | training-alignment | 10 | verified |
| ai-fundamentals-BR-02-serving-what-breaks | LLM serving: what breaks | BR | inference | 10 | verified |
| ai-fundamentals-BR-03-eval-claims-defense | Eval claims: defend them | BR | evaluation-reliability | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| backend-engineering-L1-01-http-semantics | HTTP semantics for APIs | L1 | api-contracts | 12 | verified |
| backend-engineering-L1-02-timeouts-retries-basics | Timeouts & retries basics | L1 | failure-handling | 12 | verified |
| backend-engineering-L1-03-indexes-and-queries | Indexes & the queries they serve | L1 | performance | 12 | verified |
| backend-engineering-L2-01-pagination-strategies | Pagination: offset vs cursor | L2 | api-contracts | 12 | verified |
| backend-engineering-L2-02-error-contracts | Error contracts clients can act on | L2 | api-contracts | 12 | verified |
| backend-engineering-L2-03-caching-basics | Caching: cache-aside & TTLs | L2 | performance | 12 | verified |
| backend-engineering-L2-04-authn-authz-basics | Authentication vs authorization | L2 | access-security | 12 | verified |
| backend-engineering-L2-05-background-jobs | Moving work to background jobs | L2 | failure-handling | 12 | verified |
| backend-engineering-L3-01-idempotent-retries | Idempotent retries | L3 | failure-handling | 12 | verified |
| backend-engineering-L3-02-zero-downtime-migrations | Zero-downtime schema migrations | L3 | data-changes | 12 | verified |
| backend-engineering-L3-03-backfills-large-tables | Backfilling large tables | L3 | data-changes | 12 | verified |
| backend-engineering-L3-04-api-versioning | API versioning & deprecation | L3 | api-contracts | 12 | verified |
| backend-engineering-L3-05-n-plus-one-queries | N+1 queries & batching | L3 | performance | 12 | verified |
| backend-engineering-L3-06-rate-limiting-abuse | Rate limiting & abuse control | L3 | access-security | 12 | verified |
| backend-engineering-L4-01-transactional-outbox | Transactional outbox & dual writes | L4 | failure-handling | 12 | verified |
| backend-engineering-L4-02-cache-invalidation | Cache invalidation under writes | L4 | performance | 12 | verified |
| backend-engineering-L4-03-schema-evolution-events | Evolving event schemas | L4 | data-changes | 12 | verified |
| backend-engineering-BR-01-sync-or-async-defense | Sync or async: defend your choice | BR | failure-handling | 10 | verified |
| backend-engineering-BR-02-migration-strategy-defense | Migration strategy: defend your choice | BR | data-changes | 10 | verified |
| backend-engineering-BR-03-breaking-change-what-breaks | Breaking API changes: what breaks | BR | api-contracts | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| frontend-engineering-L1-01-rendering-basics | Rendering basics: CSR, SSR, static | L1 | rendering-state | 12 | verified |
| frontend-engineering-L1-02-core-web-vitals | Core Web Vitals | L1 | performance | 12 | verified |
| frontend-engineering-L1-03-semantic-html-a11y | Semantic HTML & accessibility | L1 | accessibility | 12 | verified |
| frontend-engineering-L2-01-state-placement | Where state lives | L2 | rendering-state | 12 | verified |
| frontend-engineering-L2-02-data-fetching-caching | Data fetching & client caching | L2 | data-fetching | 12 | verified |
| frontend-engineering-L2-03-images-fonts-loading | Loading images & fonts | L2 | performance | 12 | verified |
| frontend-engineering-L2-04-forms-validation | Forms & validation | L2 | rendering-state | 12 | verified |
| frontend-engineering-L2-05-keyboard-focus | Keyboard access & focus | L2 | accessibility | 12 | verified |
| frontend-engineering-L3-01-optimistic-ui-rollback | Optimistic UI & rollback | L3 | data-fetching | 12 | verified |
| frontend-engineering-L3-02-hydration-ssr-tradeoffs | Hydration & SSR tradeoffs | L3 | rendering-state | 12 | verified |
| frontend-engineering-L3-03-lcp-regression | Fixing an LCP regression | L3 | performance | 12 | verified |
| frontend-engineering-L3-04-bundle-splitting | Bundle size & code splitting | L3 | performance | 12 | verified |
| frontend-engineering-L3-05-accessible-dialogs | Accessible dialogs & overlays | L3 | accessibility | 12 | verified |
| frontend-engineering-L3-06-feature-flag-rollout | Feature-flag rollouts | L3 | delivery | 12 | verified |
| frontend-engineering-L4-01-inp-long-tasks | INP & long tasks | L4 | performance | 12 | verified |
| frontend-engineering-L4-02-cache-consistency | Client cache consistency | L4 | data-fetching | 12 | verified |
| frontend-engineering-L4-03-error-monitoring | Frontend error monitoring | L4 | delivery | 12 | verified |
| frontend-engineering-BR-01-rendering-strategy-defense | Rendering strategy: defend your choice | BR | rendering-state | 10 | verified |
| frontend-engineering-BR-02-state-architecture-defense | State architecture: defend your choice | BR | rendering-state | 10 | verified |
| frontend-engineering-BR-03-frontend-release-what-breaks | Frontend releases: what breaks | BR | delivery | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| sre-L1-01-sli-slo-basics | SLIs & SLOs | L1 | slos-budgets | 12 | verified |
| sre-L1-02-golden-signals | The four golden signals | L1 | alerting-observability | 12 | verified |
| sre-L1-03-incident-roles | Incident roles | L1 | incident-response | 12 | verified |
| sre-L2-01-error-budget-policy | Error budget policy | L2 | slos-budgets | 12 | verified |
| sre-L2-02-symptom-based-alerts | Alerting on symptoms | L2 | alerting-observability | 12 | verified |
| sre-L2-03-canary-releases | Canary releases | L2 | release-safety | 12 | verified |
| sre-L2-04-capacity-headroom | Capacity & headroom | L2 | capacity-cost | 12 | verified |
| sre-L2-05-blameless-postmortems | Blameless postmortems | L2 | postmortems-toil | 12 | verified |
| sre-L3-01-error-budget-burn | Error budget burn & burn-rate alerts | L3 | slos-budgets | 12 | verified |
| sre-L3-02-rollback-or-roll-forward | Rollback or roll forward | L3 | release-safety | 12 | verified |
| sre-L3-03-incident-triage | Incident triage: mitigate first | L3 | incident-response | 12 | verified |
| sre-L3-04-dashboards-and-traces | Dashboards, logs & traces in an incident | L3 | alerting-observability | 12 | verified |
| sre-L3-05-load-shedding | Load shedding & graceful degradation | L3 | capacity-cost | 12 | verified |
| sre-L3-06-toil-reduction | Measuring & reducing toil | L3 | postmortems-toil | 12 | verified |
| sre-L4-01-cascading-failures | Cascading failures | L4 | capacity-cost | 12 | verified |
| sre-L4-02-slo-for-dependencies | SLOs across dependencies | L4 | slos-budgets | 12 | verified |
| sre-L4-03-progressive-delivery-automation | Automated progressive delivery | L4 | release-safety | 12 | verified |
| sre-BR-01-slo-target-defense | SLO targets: defend your choice | BR | slos-budgets | 10 | verified |
| sre-BR-02-incident-command-what-breaks | Incident command: what breaks | BR | incident-response | 10 | verified |
| sre-BR-03-reliability-investment-defense | Reliability investment: defend your choice | BR | capacity-cost | 10 | verified |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| sql-L1-01-nulls-three-valued | NULLs and three-valued logic | L1 | query-correctness | 12 | planned |
| sql-L1-02-join-row-counts | Join row counts | L1 | query-correctness | 12 | planned |
| sql-L1-03-arithmetic-types | Division, rounding and numeric types | L1 | engine-dialects | 12 | verified |
| sql-L1-04-strings-concat | Strings, concat and NULL | L1 | engine-dialects | 12 | planned |
| sql-L1-05-dates-ranges | Date ranges and BETWEEN | L1 | query-correctness | 12 | planned |
| sql-L1-06-sorting-nulls | Sort order and NULL placement | L1 | engine-dialects | 12 | planned |
| sql-L2-01-grouping-portability | GROUP BY across engines | L2 | engine-dialects | 12 | planned |
| sql-L2-02-join-fan-out | Fan-out and double counting | L2 | query-correctness | 12 | planned |
| sql-L2-03-dedupe-latest-row | Dedupe, keep the latest row | L2 | analytics-patterns | 12 | planned |
| sql-L2-04-top-n-ties | Top-N per group and ties | L2 | analytics-patterns | 12 | planned |
| sql-L2-05-upsert-dialects | Upserts across engines | L2 | data-changes | 12 | planned |
| sql-L2-06-update-delete-semantics | UPDATE and DELETE semantics | L2 | data-changes | 12 | planned |
| sql-L2-07-sqlite-on-device | SQLite on the device | L2 | engine-dialects | 12 | planned |
| sql-L2-08-subquery-portability | Subqueries that do not port | L2 | engine-dialects | 12 | planned |
| sql-L3-01-gaps-islands | Gaps, islands and streaks | L3 | analytics-patterns | 12 | planned |
| sql-L3-02-sessionization | Sessions and running totals | L3 | analytics-patterns | 12 | planned |
| sql-L3-03-recursive-hierarchies | Recursive hierarchies | L3 | analytics-patterns | 12 | planned |
| sql-L3-04-coercion-traps | Implicit conversion traps | L3 | engine-dialects | 12 | verified |
| sql-L3-05-timezones-reports | Time zones in daily reports | L3 | engine-dialects | 12 | planned |
| sql-L3-06-sargable-predicates | Predicates that skip the index | L3 | query-performance | 12 | planned |
| sql-L3-07-case-accent-uniqueness | Case, accents and uniqueness | L3 | engine-dialects | 12 | planned |
| sql-L3-08-batch-writes-conflicts | Batch writes and conflicts | L3 | data-changes | 12 | planned |
| sql-L4-01-explain-across-engines | Reading plans in MySQL and SQLite | L4 | query-performance | 12 | planned |
| sql-L4-02-locking-reads-dialects | Locking reads across engines | L4 | data-changes | 12 | planned |
| sql-L4-03-porting-queries | Porting a query between engines | L4 | engine-dialects | 12 | planned |
| sql-BR-01-engine-migration-defense | Engine migration: defend it | BR | engine-dialects | 10 | verified |
| sql-BR-02-report-numbers-what-breaks | Report numbers: what breaks | BR | query-correctness | 10 | planned |
| sql-BR-03-query-shape-tradeoffs | Query shape: tradeoffs | BR | analytics-patterns | 10 | planned |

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

| Lesson id | Title | Level | Track | Target Q | Status |
| --- | --- | :---: | --- | :---: | --- |
| appsec-L1-01-trust-boundaries-input | Trust boundaries and untrusted input | L1 | input-and-injection | 12 | planned |
| appsec-L1-02-sql-and-command-injection | SQL and command injection | L1 | input-and-injection | 12 | verified |
| appsec-L1-03-where-the-check-goes | Where the access check goes | L1 | access-control | 12 | planned |
| appsec-L1-04-session-cookies | Session cookies and their flags | L1 | authn-and-sessions | 12 | planned |
| appsec-L1-05-security-headers | Security headers that earn their place | L1 | browser-and-client | 12 | planned |
| appsec-L2-01-object-level-authorization | Object-level authorization | L2 | access-control | 12 | verified |
| appsec-L2-02-mass-assignment | Mass assignment and property-level auth | L2 | access-control | 12 | planned |
| appsec-L2-03-xss-in-rendered-content | XSS through rendered content | L2 | browser-and-client | 12 | planned |
| appsec-L2-04-csrf-and-samesite | CSRF, SameSite and Fetch Metadata | L2 | browser-and-client | 12 | planned |
| appsec-L2-05-cors-and-origins | CORS and origin checks | L2 | browser-and-client | 12 | planned |
| appsec-L2-06-path-traversal-uploads | Path traversal and file uploads | L2 | input-and-injection | 12 | planned |
| appsec-L2-07-password-storage | Password storage | L2 | secrets-and-crypto | 12 | planned |
| appsec-L3-01-jwt-verification | Verifying JWTs | L3 | tokens-and-oauth | 12 | verified |
| appsec-L3-02-oauth-redirects-pkce | OAuth redirects and PKCE | L3 | tokens-and-oauth | 12 | planned |
| appsec-L3-03-ssrf-and-egress | SSRF and egress control | L3 | access-control | 12 | planned |
| appsec-L3-04-secrets-in-code-and-logs | Secrets in code, logs and history | L3 | secrets-and-crypto | 12 | planned |
| appsec-L3-05-dependency-advisories | Triaging dependency advisories | L3 | supply-chain | 12 | planned |
| appsec-L3-06-session-lifecycle | Session lifecycle: fixation, rotation, logout | L3 | authn-and-sessions | 12 | planned |
| appsec-L3-07-csp-and-trusted-types | CSP and Trusted Types | L3 | browser-and-client | 12 | planned |
| appsec-L3-08-tenant-isolation-in-queries | Tenant isolation in queries | L3 | access-control | 12 | planned |
| appsec-L4-01-deserialization-parsers | Deserialization and parser attacks | L4 | input-and-injection | 12 | planned |
| appsec-L4-02-prototype-pollution | Prototype pollution and object merges | L4 | input-and-injection | 12 | planned |
| appsec-L4-03-resource-exhaustion | ReDoS and resource exhaustion | L4 | logging-and-failure | 12 | planned |
| appsec-L4-04-crypto-misuse | Crypto misuse: comparison, randomness, key handling | L4 | secrets-and-crypto | 12 | planned |
| appsec-L4-05-build-and-ci-integrity | Build and CI integrity | L4 | supply-chain | 12 | planned |
| appsec-L4-06-logging-and-detection | Logging, alerting and detection gaps | L4 | logging-and-failure | 12 | planned |
| appsec-BR-01-access-control-design-defense | Access-control design: defend your choice | BR | access-control | 10 | planned |
| appsec-BR-02-browser-trust-defense | Browser trust boundaries: defend your choice | BR | browser-and-client | 10 | planned |
| appsec-BR-03-advisory-response-what-breaks | Advisory response: what breaks | BR | supply-chain | 10 | planned |
| appsec-BR-04-token-strategy-defense | Token strategy: defend your choice | BR | tokens-and-oauth | 10 | planned |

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
  frontend-engineering, sre, sql and appsec have no certification blueprint;
  weights are editorial and marked **assumed** in each section.
