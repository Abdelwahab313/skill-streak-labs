# BR distractor audit, 2026-09-28

Read audit of every BR option item in the 12 shipped tracks. Four reader
agents, one per three tracks, each judged every distractor against one test:
given the stem and constraints, could a competent engineer propose this option
and defend it for one sentence before being shown wrong? Single-sourced by
reading (one reader per track); the length proxy is the second, independent
measurement and disagrees per track (below).

## Totals

| Track | Option items | Items with ≥1 indefensible | Indefensible lines | Proxy flagged (distractor < 40% of key length) |
| --- | :---: | :---: | :---: | :---: |
| go | 27 | 20 | 31 / 81 | 27 |
| kubernetes | 23 | 18 | 29 / 69 | 6 |
| postgres | 23 | 19 | 28 / 69 | 17 |
| system-design | 40 | 34 | 49 / 120 | 40 |
| algorithms | 27 | 11 | 14 / 81 | 5 |
| aws-cloud | 28 | 24 | 38 / 84 | 28 |
| linux | 31 | 17 | 25 / 93 | 0 |
| rust | 23 | 14 | 25 / 69 | 0 |
| nestjs | 23 | 14 | 24 / 69 | 0 |
| data-intensive | 26 | 20 | 34 / 78 | 0 |
| agentic-engineering | 24 | 21 | 30 / 72 | 0 |
| ai-fundamentals | 27 | 16 | 24 / 81 | 0 |
| **all** | **322** | **228 (71%)** | **351 / 966 (36%)** | **123 (38%)** |

The proxy's 38% was a coincidence of the line rate, not the item rate: by
reading, 71% of items carry at least one indefensible distractor, and the
proxy scored zero in six tracks that read at 55–88%. The proxy measures
option length, which a lengthening pass already fixed for one distractor per
item in system-design and aws-cloud without making it defensible.

## Failure types (from the readers' pattern notes)

1. **Invented mechanism or product rule** (dominant everywhere): a fabricated
   cap, threshold, flag, verb or vendor guarantee ("kubectl rotate certs",
   "AWS guarantees ≤5% Spot interruption", "sysctl refuses values below 30",
   "100M-row UPDATE cap"). Detailed-looking, dies on contact with a user of
   the tool.
2. **Absolutes** ("always faster", "never", "impossible", "cannot", "all"):
   AUTHORING rule 7 bans them; the validator does not check.
3. **Self-defeating option**: the wording names its own flaw ("opens its pool
   on every single request", "without giving up anything at all").
4. **Throwaway**: one-liner with no mechanism, far vaguer than the key.
5. **Different question / category mismatch**.

What survives the bar, and is the repair template: a named misconception with
a mechanism (the mirror of the key, the folklore, the pre-deprecation
behavior, the adjacent tool's behavior), similar length and hedging to the
key. Algorithms (41% items) and the DDIA-sourced data-intensive SSI items are
the models to copy.

Secondary tells: longest-key in ~40 items (key bundles diagnosis and remedy
while distractors state only a diagnosis); precision-only-in-key in ~17.

## Per-item findings

Format: `id | key | flagged letters | reason`. Ids abbreviated where the
reader did so (SD = system-design, AL = algorithms, AWS = aws-cloud,
DI = data-intensive, AE = agentic-engineering, AI = ai-fundamentals).

### go, kubernetes, postgres

go-BR-01-q01 | key B | C | fabricated runtime cap on blocked receives
go-BR-01-q02 | key B | C, D | C caricature "channels pipelines-only"; D absolute "always faster"
go-BR-01-q04 | key B | D | codec swap is a throwaway, no mechanism
go-BR-01-q05 | key A | B, C | B goroutines panic on stack reclaim (nonsense); C sends return errors (nonsense)
go-BR-01-q08 | key C | A | errgroup has no retry; wrong on face
go-BR-01-q09 | key D | A, C | A map reads slow with cores (no mechanism); C RWMutex spinlock fallback fabricated
go-BR-01-q10 | key C | B | fixed 1000-slot buffers "grow unbounded"; wrong on face
go-BR-02-q01 | key D | A, B | A interfaces faster (fabricated); B io.Reader blocks closed files (nonsense)
go-BR-02-q02 | key C | A, D | A errors.Is panics (nonsense); D errors.Is matches text (wrong on face)
go-BR-02-q03 | key B | C, D | C comparability, different question; D field access speed, throwaway
go-BR-02-q04 | key A | B, D | B minor releases may add params (wrong on face); D pointer size throwaway
go-BR-02-q05 | key A | C | receive-only type forbids sends; wrong on face
go-BR-02-q06 | key D | A, C | A interfaces invalid as constraints (wrong); C runtime type panic (nonsense)
go-BR-02-q09 | key C | A | string-parsing "documented idiom" caricature
go-BR-02-q10 | key C | A | compiler rejects var because constructor exists; nonsense
go-BR-03-q02 | key C | D | map size limit fabricated
go-BR-03-q05 | key D | B, C | B slice length cap fabricated; C "always faster", atomic loads fabricated
go-BR-03-q06 | key B | D | channel count ceiling fabricated
go-BR-03-q09 | key B | C, D | C defer FIFO wrong and irrelevant; D OS auto-closes fds nonsense
go-BR-03-q10 | key A | B, D | B CFS throttles syscalls fabricated; D scheduler panics nonsense
kubernetes-BR-01-q01 | key C | D | kubelets don't talk to etcd; wrong on face
kubernetes-BR-01-q04 | key A | B | container live migration doesn't exist
kubernetes-BR-01-q05 | key D | B, C | B "always faster" absolute; C images can't move clusters, nonsense
kubernetes-BR-01-q06 | key B | A, C | A scheduler shrinks requests fabricated; C upgrade-aware scheduler mode fabricated
kubernetes-BR-01-q08 | key C | D | delete webhooks every upgrade; caricature nobody proposes
kubernetes-BR-02-q01 | key B | A, D | A 10-cluster technical ceiling fabricated; D namespaces = kernel isolation, wrong on face
kubernetes-BR-02-q04 | key B | A, D | A CRD per node pool category mismatch; D CRD etcd space nonsense
kubernetes-BR-02-q05 | key D | A, B | A cgroup opt-out annotation fabricated; B quota only in default ns, wrong on face
kubernetes-BR-02-q06 | key A | B, D | B sandboxes faster, wrong on face; D PSS only kube-system, wrong on face
kubernetes-BR-02-q07 | key C | A, B | A NetworkPolicy ignores UDP absolute/false; B /logs subresource fabricated
kubernetes-BR-02-q09 | key C | B | group subjects forbidden; caricature
kubernetes-BR-03-q02 | key C | D | kube-proxy reschedules pods; category mismatch
kubernetes-BR-03-q03 | key B | A, D | A Service records in resolv.conf fabricated; D kube-proxy resolves names, wrong on face
kubernetes-BR-03-q04 | key A | C | kubelet watchdog auto-reboot fabricated
kubernetes-BR-03-q06 | key D | A, B | A etcd replicates pressure condition nonsense; B kubelet gossip protocol fabricated
kubernetes-BR-03-q07 | key D | A | kube-proxy renews pod IP leases; fabricated
kubernetes-BR-03-q09 | key C | A, D | A expired certs truncate WAL nonsense; D kubectl rotate certs verb doesn't exist
kubernetes-BR-03-q10 | key B | A, C | limits and workload kind are throwaways, no mechanism
postgres-BR-01-q01 | key C | B | uuid TOASTed past table size; wrong on face
postgres-BR-01-q02 | key D | B | "read volume doubles" throwaway, no mechanism
postgres-BR-01-q03 | key C | D | enum changes need index drops; fabricated
postgres-BR-01-q06 | key D | A, B | A silent overflow retry fabricated; B planner seq-scan on update frequency fabricated
postgres-BR-01-q07 | key B | C, D | C vacuum never touches indexes, wrong; D bulk-delete threshold fabricated
postgres-BR-01-q08 | key B | C, D | C deadlock silently drops insert; D dirty reads under READ COMMITTED, wrong on face
postgres-BR-01-q09 | key A | B, C | B 100-column HOT cliff fabricated; C per-column locks nonsense
postgres-BR-02-q01 | key B | A | replicas silently reject writes; wrong on face
postgres-BR-02-q02 | key A | B | feedback compresses WAL; nonsense
postgres-BR-02-q03 | key D | A, B | A internal 1000-connection cap fabricated; B keepalive saturates NIC, wrong on face
postgres-BR-02-q04 | key B | A | vacuum skips buffered pages; fabricated
postgres-BR-02-q05 | key C | D | append-only degraded mode fabricated
postgres-BR-02-q06 | key A | D | same major version; irrelevant throwaway
postgres-BR-02-q07 | key C | B, D | B xid collisions nonsense; D stale PK indexes self-contradicts the duplicate-key error
postgres-BR-02-q08 | key A | C | planner seq-scan under contention; fabricated
postgres-BR-02-q10 | key D | B, C | B fsync threshold at four indexes fabricated; C checkpoint rebuilds indexes nonsense
postgres-BR-03-q07 | key A | B | 100M-row UPDATE cap fabricated
postgres-BR-03-q09 | key C | A, D | A 20% reclaim ceiling fabricated; D pg_repack no-rewrite, wrong on face
postgres-BR-03-q10 | key C | A, B | A catalog-cache grace for reads fabricated; B old name kept as alias fabricated

Tells: longest key go-BR-01-q01, q05, go-BR-02-q02, q04, go-BR-03-q01, q03, kubernetes-BR-01-q01, q05, BR-02-q02, q04, BR-03-q02, q10, postgres-BR-01-q02, BR-02-q01, q06, BR-03-q04; precision tell go-BR-01-q05, kubernetes-BR-01-q01, BR-03-q05, postgres-BR-02-q08.

### system-design, algorithms, aws-cloud

SD-BR-01-q01 | key D | A, B | A: "301 deprecated" contradicts basic HTTP; B: bandwidth one-liner, no mechanism
SD-BR-01-q02 | key A | B, D | B: "hashes can't be base62" false on face; D: contradicts stem's fixed 7 chars
SD-BR-01-q03 | key C | D | "database corrupts under read load" caricature
SD-BR-01-q04 | key C | D | "uniqueness impossible in distributed systems" absolute caricature
SD-BR-01-q05 | key A | C, D | both argue async/sync superiority, not "what breaks with sync"; C uses "all"
SD-BR-01-q06 | key B | C | "cron is unreliable" throwaway
SD-BR-01-q07 | key B | C | "abuse out of scope" caricature
SD-BR-01-q10 | key D | A, B | A: "95% rounds to 99.99%" joke; B: "never fail" caricature
SD-BR-02-q01 | key C | A, B | A: "read can't order" false on face; B: storage one-liner, false, no mechanism
SD-BR-02-q02 | key B | A, C | A: throwaway; C: "seen five times" no mechanism
SD-BR-02-q03 | key D | C | "only the strengths" caricature
SD-BR-02-q04 | key B | C, D | C: category mismatch (cap vs posting rate); D: ">800 impossible" false on face
SD-BR-02-q06 | key D | B | "takedowns impossible" absolute
SD-BR-02-q07 | key C | B | "retrain per fan-out" nobody proposes
SD-BR-03-q01 | key D | A, C | A: "WebSockets stateless" false on face; C: "long-polling can't push at all" false on face
SD-BR-03-q02 | key C | B | "connections cannot be closed programmatically" false on face
SD-BR-03-q03 | key B | C | "consistency impossible" absolute concession
SD-BR-03-q04 | key C | A, D | A: "phones shouldn't die" caricature; D: "resend three times" joke
SD-BR-03-q05 | key A | B | "remove heartbeats entirely" caricature
SD-BR-03-q06 | key A | B, D | B: "no indexing needed" throwaway; D: Cassandra multi-row ACID false to any user
SD-BR-03-q07 | key D | A | "write 40,000 times" caricature
SD-BR-03-q10 | key B | D | "TLS is E2EE" false on face to anyone in field
SD-BR-04-q02 | key D | A | "crashes from counting too fast" throwaway
SD-BR-04-q03 | key C | A, D | A: "botnets can't detect" caricature; D: "never coincide" absolute
SD-BR-04-q05 | key B | D | "cannot work on public endpoints" absolute defeatism
SD-BR-04-q07 | key B | A | "eviction impossible if INCR-based" nonsense
SD-BR-04-q08 | key A | B | "earliest is always best" absolute, no mechanism
SD-BR-05-q01 | key B | A, C, D | A: "never needs migrations"; C: "faster at every workload"; D: "cannot store financial data" (all absolutes)
SD-BR-05-q02 | key C | B | "scans free below 1 TB" false on face
SD-BR-05-q03 | key D | A | "train users to spell" joke
SD-BR-05-q04 | key A | B, C | B: "carts worthless" caricature; C: "Redis refuses writes between snapshots" false on face
SD-BR-05-q05 | key D | B | "can't store timestamps efficiently" false on face
SD-BR-05-q07 | key B | C, D | C: "definitionally correct at any scale"; D: "drift impossible with managed" (absolutes)
SD-BR-05-q10 | key C | D | "benchmarks useless, validation impossible" absolute
AL-BR-01-q02 | key A | B, C | B: "can't split odd-length" false on face; C: insertion sort O(n log n) average, basic fact
AL-BR-01-q03 | key D | C | 50M keys "exhausts 32-bit space" arithmetic false on face
AL-BR-01-q04 | key C | A, B | A: "cache makes recursion iterative" nonsense; B: "can't hash frozenset" false to Python users
AL-BR-01-q06 | key B | A | "Dijkstra only undirected" false on face
AL-BR-01-q08 | key D | B | "cannot exceed 10^7 entries" false on face
AL-BR-01-q10 | key A | C | "Karatsuba slower for all n" absolute, contradicts known bound
AL-BR-02-q02 | key A | B | "BST min needs O(n)" false on face
AL-BR-02-q04 | key D | B | "set must be deduplicated" contradicts definition of set
AL-BR-02-q06 | key D | A, B | A: "prev-pointers make insert O(log n)" nonsense; B: "can't represent empty lines" nonsense
AL-BR-03-q05 | key A | D | "recursion limit is 100" false to any Python user
AL-BR-03-q08 | key B | A | "heapsort O(n²) on nearly-sorted" false on face
AWS-BR-01-q01 | key A | C, D | C: "newer so safer" throwaway; D: 90 s vs 15 min arithmetic false on face
AWS-BR-01-q03 | key C | A | "five nines impossible, demand void" caricature dodge
AWS-BR-01-q04 | key D | B, C | B: "strictly dominate at any size" absolute; C: "ECS can't run 20 services" false on face
AWS-BR-01-q05 | key A | D | "sync always more reliable" absolute
AWS-BR-01-q06 | key C | B, D | B: "DAX amplifies writes" throwaway, no mechanism; D: "caches reduce capacity" nonsense
AWS-BR-01-q07 | key C | B, D | B: "superior in all cases"; D: "always the right bet" (absolutes)
AWS-BR-01-q08 | key B | A, D | A: "bus can't support four workflows"; D: "state machines can't share services" (false on face)
AWS-BR-01-q10 | key B | C | "no company ever leaves" absolute caricature
AWS-BR-02-q01 | key B | A | "more layers always more security" absolute
AWS-BR-02-q02 | key A | C, D | C: "IAM rejects >100 lines" false on face; D: "no last-accessed API" contradicts stem
AWS-BR-02-q03 | key A | D | "encryption unnecessary inside VPC" category mismatch
AWS-BR-02-q04 | key C | B | "auto-approve all" abolishes control, absolute
AWS-BR-02-q05 | key B | C | "detection doesn't work, prevention only" caricature
AWS-BR-02-q06 | key D | B, C | B: "always worth any cost" absolute; C: "TGW 1 Gbps ceiling" false on face
AWS-BR-02-q07 | key D | A, C | A: "attackers respect change freezes" sarcasm; C: "patch nothing until next quarter" caricature
AWS-BR-02-q09 | key A | B, D | B: "never block under any circumstances" absolute; D: "developers can't be trusted" caricature
AWS-BR-03-q01 | key C | A | "AWS guarantees ≤5% interrupted" invented guarantee, false to Spot users
AWS-BR-03-q02 | key A | B | "S3 blocks transition on active reads" invented feature
AWS-BR-03-q04 | key A | C | "provisioned always outperforms" absolute
AWS-BR-03-q05 | key A | C, D | C: "refunds at anniversary"; D: "auto-converts to resellable RIs" (invented features)
AWS-BR-03-q06 | key B | A, C, D | A: "minimum ingestion"; C: "3 days always covers"; D: "AWS requires debug logs" (invented/absolute)
AWS-BR-03-q07 | key B | A, C, D | A: "ignore rare events" caricature; C: "AWS requires two AZs" invented; D: contradicts stem's real saving
AWS-BR-03-q08 | key D | A | "ASG refuses >80%" invented limit
AWS-BR-03-q09 | key C | A | "cut 40% to overcome gaming" caricature

Tells: longest key SD-BR-01-q05, q10, SD-BR-02-q06, q07, SD-BR-03-q05, q07, SD-BR-04-q04, q05, SD-BR-05-q05, q07, AL-BR-01-q03, q04, AL-BR-02-q07, q09, AL-BR-03-q02, q09, AWS-BR-01-q07, q10, AWS-BR-02-q02, q06, q07, AWS-BR-03-q06, q07; precision tell SD-BR-02-q05, SD-BR-03-q07, SD-BR-04-q04.

### linux, rust, nestjs

linux-BR-01-q02 | key B | D | invented "run-queue accounting exhaustion", PIDs recycling; no such mechanism
linux-BR-01-q04 | key C | B | "compiler moved saved cycles to next function" is nonsense
linux-BR-01-q05 | key D | C | fabricated "15% steal pins guest to one core" rule
linux-BR-01-q10 | key A | C | "mpstat pegs a core, known sysstat artifact" is fabricated
linux-BR-02-q01 | key D | A | kernel "freezes lowest-priority processes" does not exist
linux-BR-02-q02 | key B | C, D | C: swap disables OOM killer, wrong on face; D: swapless "unsupported", wrong on face
linux-BR-02-q04 | key A | D | "max reclaims more efficiently" throwaway, no mechanism
linux-BR-02-q05 | key A | B, C | B: THP TLB corruption caricature; C: huge pages unshareable, wrong on face
linux-BR-02-q06 | key B | A, C, D | A: invented global kill lock; C: kernel waits "for forensics" caricature; D: swapped-out sshd on swapless host, self-contradictory
linux-BR-02-q07 | key C | A, D | A: invented MB/percent units bug; D: invented escalate-per-retry semantics
linux-BR-02-q10 | key D | C | "fork leaks commit until reboot" invented
linux-BR-03-q02 | key B | D | "sysctl refuses values below 30" fabricated
linux-BR-03-q03 | key D | B | syncookies on forwarded NAT flows, category confusion nobody proposes
linux-BR-03-q04 | key A | B, C, D | B: BBR "compresses payloads" nonsense; C: subflows are MPTCP, category mismatch; D: CUBIC "cannot window-scale" wrong on face
linux-BR-03-q05 | key B | C | "NIC loopback test mode echoing buffers" invented
linux-BR-03-q08 | key C | A, D | A: DPDK can't do 3M pps, wrong on face; D: jumbo-frame requirement invented
linux-BR-03-q10 | key C | B | BPF filter "sheds matches under CPU load" invented
rust-BR-01-q01 | key B | C, D | C: Rc copies data per thread, invented; D: Rc works cross-thread with global lock, wrong on face
rust-BR-01-q02 | key D | B, C | B: String is "single pointer", fabricated fact; C: &str rejects literals, wrong on face
rust-BR-01-q06 | key A | B, C, D | each names a constraint that strengthens Arc; nobody argues it flips to String
rust-BR-01-q10 | key B | D | Rc shared between threads; !Send is basic
rust-BR-02-q01 | key C | B, D | B: threads "cannot block on reads", wrong on face; D: fabricated 4096-thread std limit
rust-BR-02-q03 | key B | A, C, D | A: std Mutex "lock-free", wrong on face; C: guard lacks DerefMut for collections, invented; D: tokio Mutex !Send, wrong on face
rust-BR-02-q06 | key A | D | "without giving up anything at all" absolute kills it
rust-BR-02-q07 | key B | A | "add + Send a second time" caricature
rust-BR-02-q08 | key D | A, B | A: spawn rejects await-free futures, wrong on face; B: tokio runs one task without join!, wrong on face
rust-BR-02-q09 | key A | B, C, D | B: "always faster" absolute; C: only async prevents races, wrong on face; D: Linux "no support for many threads" caricature
rust-BR-03-q04 | key B | C, D | C: panic=abort yields error codes, wrong on face; D: extern "Rust" stable ABI, wrong on face
rust-BR-03-q07 | key A | D | Sync-only plus "never needed in practice" absolute; nobody proposes
rust-BR-03-q08 | key C | D | option self-describes silent truncation to wrong variant; nobody defends
rust-BR-03-q10 | key B | C | "Miri only runs unsafe-free programs" wrong on face
nestjs-BR-01-q01 | key A | C, D | C: ALS crosses processes, wrong on face; D: request-scoped "cannot read headers at all" absolute, wrong
nestjs-BR-01-q03 | key D | B, C | B: ALS "rejects reused objects" invented; C: store "in use" locking invented
nestjs-BR-01-q06 | key C | A, B | A: option self-states "opens pool every request"; B: self-states "every consumer builds own pool"
nestjs-BR-02-q01 | key D | A, B, C | A: token byte size answers different question; B: "cookies never cross-site, no CSRF at all" absolute, wrong; C: refresh skips signature checks, nonsense
nestjs-BR-02-q02 | key C | D | logout "removes expiry claim" from immutable token, nonsense
nestjs-BR-02-q05 | key B | C, D | C: CSRF check skips cookie requests, backwards; D: browser rejects due to server option conflict, invented
nestjs-BR-02-q09 | key B | A, C, D | A: hash size, different question; C: reversible hash, wrong on face; D: bcrypt skips salt, wrong on face
nestjs-BR-02-q10 | key A | C | accepted "only without exp" invented conditional
nestjs-BR-03-q01 | key B | C, D | C: cron disabled behind balancer, invented; D: runs on last-HTTP replica, invented
nestjs-BR-03-q05 | key D | A | in-memory queue surviving process death, self-contradictory
nestjs-BR-03-q06 | key A | D | retries need broker, outbox needs none; nonsense
nestjs-BR-03-q08 | key D | B, C | B: Nest "detects replicas" invented; C: local del errors other replicas, invented
nestjs-BR-03-q09 | key C | D | in-memory projections "rejected when replicas run" invented
nestjs-BR-03-q10 | key D | C | Redis "unique constraint error" wrong on face

Tells: precision tell linux-BR-03-q01, linux-BR-02-q10, nestjs-BR-02-q04, q10, rust-BR-02-q04, q10; longest key rust-BR-01-q08, rust-BR-03-q05.

### data-intensive, agentic-engineering, ai-fundamentals

DI-01-q01 | key C | A, B, D | A: "key in exactly one place" contradicts LSM basics; B: "never rewrites" denies compaction; D: fabricated B-tree key cap
DI-01-q02 | key A | C, D | C: invented table-lock/double-WAL mechanism; D: contradicts stem's equal row counts
DI-01-q03 | key D | C | fabricated 1,000 reads/s partition throttle
DI-01-q04 | key B | C | memory surviving a power cut
DI-01-q05 | key A | B, C, D | B: 5 GB in CPU cache; C: embedded lib replicating; D: contradicts single-writer, self-contradictory
DI-01-q07 | key D | B, C | B: whole-table lock in Cassandra; C: invented "check made" tombstone
DI-01-q09 | key B | A, C, D | A: VACUUM rolling back deletes; C: partitioning compresses; D: auto VACUUM FULL
DI-02-q02 | key B | D | invented fallback to lock-based mode
DI-02-q03 | key C | B | conflicts from "different rows" is backwards on its face
DI-02-q04 | key D | B | row locks retained after commit
DI-02-q05 | key B | A | two rows under a unique key, "last kept"
DI-02-q06 | key A | D | snapshot at commit time; not even an argument for the choice
DI-03-q01 | key B | C, D | C: re-key delivers old+new; D: invented same-partition-count rule
DI-03-q02 | key D | C | offset reset below committed "forbidden", basic tooling fact
DI-03-q04 | key C | A, D | A: tombstone purges every topic; D: Kafka links records across topics
DI-03-q05 | key A | D | invented 60 s refresh timeout
DI-03-q06 | key D | A, B | A: capture only on second update; B: index rejects rapid updates
DI-03-q08 | key B | A, D | A: Flink skips replays for "idempotent" sinks; D: invented checkpoint-interval rule
DI-03-q09 | key D | B, C | B: restore truncates sinks; C: sink refuses older writes
DI-03-q10 | key C | B, D | B: reads memory before WAL; D: stream replaces cache, different question
AE-01-q01 | key A | B, C | B: workflow adapts, agent can't (reversed definitions); C: agents can't parallelize
AE-01-q02 | key B | D | one language per response, wrong on its face
AE-01-q03 | key C | D | router calls all three prompts, contradicts stem
AE-01-q05 | key A | B, C, D | B: agents stop on first tool error; C: long loops trigger refusals; D: context self-resets
AE-01-q06 | key B | C | frameworks pinned to old models
AE-01-q10 | key D | C | single call billed twice
AE-02-q01 | key B | A | "always better, never worth it at any size" absolute
AE-02-q02 | key C | B | invented 100k cached-prefix cap
AE-02-q03 | key A | D | inputs split into separate requests
AE-02-q04 | key D | B | glossary as a reason to switch to RAG; throwaway
AE-02-q05 | key C | A, D | A: embeddings reject unknown identifiers; D: index growth, different question
AE-02-q08 | key A | C | "top-5 always covers any question" absolute
AE-02-q09 | key B | C, D | C: retrieval already succeeded per stem; D: join reverses lists
AE-02-q10 | key D | C | "exploration always more accurate for any task" absolute
AE-03-q01 | key A | C | contradicts stem: API accepts the forwarded token
AE-03-q02 | key B | D | discovery overwriting stored tokens
AE-03-q04 | key D | B, C | B: timeouts, different question; C: name collisions, correctness not security
AE-03-q06 | key A | C | page triggers deploy directly via shared credentials
AE-03-q08 | key B | A, C | A: tool screens provenance; C: contradicts stem's cross-session memory
AE-03-q09 | key C | A, B, D | A: sandbox replaces code review; B: sandbox changes model behaviour; D: sandbox encrypts files
AE-03-q10 | key D | B | misreads the shown code order
AI-01-q01 | key C | A | "smaller always lower loss" contradicts scaling laws
AI-01-q02 | key A | C | optimizer diverges on epoch 2
AI-01-q04 | key B | C | LoRA "cannot" do continued pretraining
AI-01-q05 | key D | C | negative KL
AI-01-q08 | key B | A, C | A: bf16 more precise, reverses mantissa fact; C: halves memory vs FP16
AI-02-q01 | key B | C, D | C: tokenizer cost, category mismatch; D: forgets prompt, different question
AI-02-q02 | key D | A, B | A: weights grow during serving; B: "display bug", throwaway
AI-02-q04 | key C | D | quantization halves context window
AI-02-q05 | key A | B, C | B: linear-time attention; C: no KV cache at all
AI-02-q06 | key D | B | rejection step skipped under load
AI-02-q09 | key C | D | "only latency" past trained length
AI-02-q10 | key A | B, C, D | B: recompute free via disk; C: copies change precision; D: preempted request stays resident
AI-03-q01 | key D | B, C | B: "unusable, need 100,000"; C: same training code required
AI-03-q03 | key A | D | only single-answer grading valid
AI-03-q04 | key C | D | "only accuracy can move a judge"
AI-03-q08 | key A | B | same-family judges can't read outputs

Tells: precision tell DI-01-q04, AE-02-q04, AI-02-q01, AI-02-q05; longest key AE-01-q05.
