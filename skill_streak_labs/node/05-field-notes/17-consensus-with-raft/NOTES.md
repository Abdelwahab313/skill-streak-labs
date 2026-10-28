# Consensus with Raft

_Field Note · Consensus, Distributed Systems · ~45 min_

## Mental model

Raft makes a cluster of servers behave like one reliable state machine by agreeing on a single, ordered **log** of commands. Time is split into **terms**; each term has at most one leader, elected by a majority. The leader accepts commands, appends them to its log, and replicates them; an entry is **committed** once stored on a majority, and then every server applies it in order. Safety comes from majorities overlapping: any two majorities share at least one server, so a new leader always knows about every committed entry. Liveness comes from randomised election timeouts. With 2f+1 servers, Raft tolerates f failures.

```
states:  Follower ──(election timeout, no heartbeat)──> Candidate ──(majority votes)──> Leader
            ^                    │ (sees higher term / valid leader)                      │
            └────────────────────┴─────────────────────── (sees higher term) ─────────────┘

log replication (5 nodes, majority = 3):
 leader  S1: [1:x][1:y][2:z][2:w]          commitIndex = 3 (z on S1,S2,S3)
         S2: [1:x][1:y][2:z]
         S3: [1:x][1:y][2:z]
         S4: [1:x][1:y]                    lagging, gets entries via AppendEntries retries
         S5: [1:x]                         behind; leader backs nextIndex up until logs match
 entry = [term:command]; committed entries are never lost or reordered
```

## Mechanics

**Terms.** A logical clock, incremented on every election. Every RPC carries the sender's term. A server that sees a higher term updates its own and steps down to follower. A request with a stale term is rejected. Terms detect stale leaders.

**Leader election.**
1. A follower hears nothing from a leader for its *election timeout* (randomised, e.g. 150-300 ms in the paper; etcd defaults to a 100 ms heartbeat and a 1000 ms election timeout, verified in the etcd tuning docs, 2026-10-27).
2. It increments its term, votes for itself, becomes candidate, and sends `RequestVote(term, lastLogIndex, lastLogTerm)` to all.
3. Each server grants at most one vote per term, *and only if the candidate's log is at least as up-to-date as its own* (compare last log term, then last log index). This **election restriction** guarantees a winner has every committed entry.
4. With a majority of votes it becomes leader and immediately sends heartbeats (empty AppendEntries). On a split vote, timeouts expire again; randomisation makes repeated splits unlikely.

**Log replication.**
- The leader appends a client command to its log and sends `AppendEntries(term, prevLogIndex, prevLogTerm, entries, leaderCommit)`.
- A follower accepts only if its log has an entry at `prevLogIndex` with `prevLogTerm` (the *log matching* check). Otherwise it rejects, and the leader decrements `nextIndex` for that follower and retries, eventually overwriting the follower's conflicting suffix. Logs converge to the leader's.
- Log Matching Property: if two logs have an entry with the same index and term, the logs are identical up to that index.

**Commit rule (the subtle part).** The leader advances `commitIndex` to N when a majority have `matchIndex ≥ N` **and the entry at N is from the leader's current term**. A leader must not count replicas to commit entries from earlier terms directly. They become committed indirectly when a current-term entry after them commits. Without this rule an entry stored on a majority can still be overwritten (Figure 8 in the Raft paper). That's why new leaders commit a no-op entry at the start of their term.

**Safety properties.** Election Safety (at most one leader per term), Leader Append-Only, Log Matching, Leader Completeness (a committed entry is in every future leader's log), and State Machine Safety (no two servers apply different commands at the same index).

**Reads.** Reading from the leader's local state isn't automatically linearizable, because a deposed leader may not know it yet. Options: *ReadIndex* (the leader records its commit index, confirms leadership with a heartbeat round to a majority, waits until applied, then serves the read) or *lease reads* (the leader assumes leadership for an election-timeout-bounded lease; this depends on bounded clock drift).

**Membership changes.** Adding or removing servers safely: joint consensus (old and new configurations must both agree during the transition) or single-server changes one at a time. Add new servers as non-voting *learners* first so they catch up before counting toward majorities.

**Client sessions (exactly-once commands).** A client that times out and retries can get its command appended twice: the first attempt may have committed before the leader crashed. Raft's answer (Ongaro's thesis, §6.3) is a session: each client gets an id and numbers its requests, and the state machine stores the last sequence number and response per client, so a duplicate is answered from that record instead of being applied again. Without it, a retried `INCR` or `transfer` can apply twice.

**Log compaction.** Snapshot the state machine and discard the log prefix; a lagging follower gets `InstallSnapshot`.

**Operational edge cases.**
- *Even cluster sizes* don't add fault tolerance: 4 nodes tolerate 1 failure, same as 3, but need 3 for a majority.
- *Disruptive servers:* a partitioned node keeps incrementing its term, and when it rejoins its high term forces the leader to step down. Fix: *PreVote* (ask whether you'd win before incrementing the term), and CheckQuorum (a leader steps down if it can't reach a majority). etcd has both on by default: the server always runs Raft with CheckQuorum, and `--pre-vote` defaults to true (etcd v3.6 configuration docs).
- *Disk latency:* every entry is fsynced before acking. Slow disks cause missed heartbeats and spurious elections. etcd recommends fast SSDs; watch the `etcd_disk_wal_fsync_duration_seconds` histogram (its p99 should stay under about 10 ms) and `etcd_disk_backend_commit_duration_seconds`.
- *Cross-region:* the heartbeat interval should be about the round-trip time and the election timeout about 10x that; a cross-region cluster needs larger values.

## Trade-offs

| Cluster size | Majority | Failures tolerated | Write latency | Notes |
|---|---|---|---|---|
| 1 | 1 | 0 | Lowest | No HA |
| 3 | 2 | 1 | Wait for the fastest follower | Common default |
| 4 | 3 | 1 | Worse than 3 | Avoid even sizes |
| 5 | 3 | 2 | Slightly higher | Production control planes |
| 7 | 4 | 3 | Higher; more replication traffic | Rarely worth it |

| Read mode | Linearizable | Cost | Depends on |
|---|---|---|---|
| Leader local read | No (stale leader possible) | Cheapest | Nothing |
| ReadIndex | Yes | One heartbeat round | Majority reachable |
| Lease read | Yes, if clocks behave | Cheap | Bounded clock drift |
| Follower read (serializable) | No | Cheap, scales | Staleness accepted |

## Failure modes in production

- **Symptom:** frequent leader elections; client requests time out in bursts. **Cause:** fsync latency spikes (shared or slow disk) or CPU starvation delays heartbeats past the election timeout. **Fix:** dedicated SSDs; tune heartbeat/election timeouts to the measured RTT and fsync latency; alert on the leader-changes metric.
- **Symptom:** the cluster loses quorum during a rolling restart. **Cause:** restarted two of three nodes before the first rejoined; or a 4-node cluster with two nodes in one failure domain. **Fix:** odd sizes spread across AZs; restart one at a time, waiting for health.
- **Symptom:** a reconnecting node causes a needless election. **Cause:** its term inflated while it was partitioned. **Fix:** enable PreVote and CheckQuorum.
- **Symptom:** a client read old data right after a write. **Cause:** serializable (follower or local) reads. **Fix:** linearizable reads (ReadIndex), at the cost of a heartbeat round.
- **Symptom:** a replaced node can't join; the cluster becomes unavailable. **Cause:** added a voting member that's far behind (the majority now includes a laggard), or removed and added in one step. **Fix:** add as a learner, promote once caught up; change membership one server at a time.

## Worked interview answer

*Prompt: "How does Raft elect a leader and guarantee committed writes aren't lost?"*

"Raft keeps a replicated log; every server applies the same commands in the same order. Time is divided into terms, with at most one leader per term.

Election: followers expect regular heartbeats. If one hears nothing for its randomised election timeout, it becomes a candidate, increments the term, votes for itself and asks the others for votes. Each server votes at most once per term, and only for a candidate whose log is at least as up to date as its own, compared by last entry's term and then index. A candidate with a majority wins and starts heartbeating. Randomised timeouts make split votes rare.

Replication: the leader appends client commands and sends AppendEntries with the index and term of the preceding entry. A follower rejects if that doesn't match its log, and the leader walks back until the logs agree, then overwrites the follower's divergent suffix. So logs converge to the leader's.

Commit: an entry is committed once it's on a majority and it's from the leader's current term. Older-term entries become committed indirectly. That rule closes the edge case where an old entry on a majority could otherwise be overwritten by a later leader.

Why nothing committed is lost: committed means it's on a majority; any future leader needs votes from a majority; those majorities overlap; and the voting rule means a voter refuses any candidate missing entries the voter has. So every future leader already holds every committed entry.

Operationally: use an odd cluster size across failure domains, fast fsync, PreVote to stop rejoining nodes from forcing elections, and ReadIndex for linearizable reads."

## Hands-on lab

`docker-compose.yml`: three etcd nodes (as in `10-consistency-spectrum`), image `quay.io/coreos/etcd:v3.7.3`.

```bash
docker compose up -d
E="docker compose exec e1 etcdctl --endpoints=e1:2379,e2:2379,e3:2379"
$E endpoint status -w table               # IS LEADER column, RAFT TERM
$E put foo bar
docker compose pause e2                   # if e2 is the leader; else pause the leader you found
sleep 3; docker compose exec e1 etcdctl --endpoints=e1:2379,e3:2379 endpoint status -w table
# expected: a new leader, RAFT TERM incremented by >=1, election in about 1-2 s (default 1000 ms timeout + vote round)
docker compose exec e1 etcdctl --endpoints=e1:2379,e3:2379 put foo baz   # works: 2 of 3
docker compose pause e3
docker compose exec e1 etcdctl --endpoints=e1:2379 --command-timeout=3s put foo qux
# expected: Error: context deadline exceeded  (no quorum)
docker compose unpause e2 e3; $E endpoint status -w table   # converged; foo == baz
```

Measure election time: run `while true; do etcdctl put t $(date +%s%N) && date +%T.%N; sleep 0.05; done` while pausing the leader, and read the gap in timestamps.

Deeper: implement MIT 6.5840 Lab 3A/3B (Raft in Go) and run `go test -run 3A -race`. Expected: election tests pass only once you implement randomised timeouts and the up-to-date log vote check correctly. The lab's test harness is Go-only; a Node alternative is to implement Raft leader election in TypeScript with each node as a `worker_threads` worker talking over `MessagePort`, a test harness that drops/delays messages, and `node --test` assertions that at most one leader exists per term.

## Node.js angle

- Node services usually consume consensus rather than implement it: leader election via an etcd lease (the `etcd3` client's `client.election(name)` / `client.lock(key)`) or Consul sessions, not a home-made Redis lock.
- A long synchronous task or GC pause stalls the event loop, so lease renewals fire late and the node may still act as leader after its lease expired; every write it makes must carry a fencing token the storage checks.
- Timers are not real-time: `setTimeout` fires late when the loop is busy, which skews election and heartbeat timeouts; keep the loop free on nodes that hold leases.
- For practice in TypeScript, run each Raft node as a `worker_threads` worker talking over `MessagePort`, with a harness that drops and delays messages (see the lab note).

## Further reading

- Diego Ongaro & John Ousterhout, "In Search of an Understandable Consensus Algorithm (Extended Version)" (USENIX ATC 2014), https://raft.github.io/raft.pdf
- Diego Ongaro, PhD thesis "Consensus: Bridging Theory and Practice" (2014): PreVote, membership changes, ReadIndex.
- etcd docs, "Tuning" (heartbeat interval, election timeout): https://etcd.io/docs/v3.7/tuning/
- MIT 6.5840 Distributed Systems, Raft labs.
- Kleppmann, *DDIA*, chapter 9 "Consistency and Consensus".
