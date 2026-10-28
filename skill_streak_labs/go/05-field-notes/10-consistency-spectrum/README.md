# The Consistency Spectrum and CAP

Full notes: [NOTES.md](NOTES.md)

_Field Note · Fundamentals, Consensus · ~12 min_

## What it covers
What CAP actually says, why "CA" isn't a real choice, and the range of consistency models between linearizable and eventual that CAP ignores.

## Core ideas to own
- CAP: during a network partition, a replicated system must choose between consistency (linearizability) and availability (every non-failed node answers). Partitions aren't optional, so the real choice is CP vs AP *during a partition*.
- PACELC: else (no partition), choose latency vs consistency. This is the everyday trade-off.
- Linearizable: behaves like one copy, real-time order. Sequential: one total order, not tied to real time. Causal: cause before effect. Read-your-writes, monotonic reads: session guarantees. Eventual: converge eventually.
- Linearizable ops need consensus/quorum and cost cross-node round trips.
- Pick per operation: payments/uniqueness need strong; likes/feeds tolerate eventual.
- Conflict resolution for AP: last-write-wins (loses data), vector clocks, CRDTs.

## Classic traps interviewers probe
- "We'll pick CA."
- Treating "consistency" in CAP as the C in ACID.
- Saying "eventually consistent" without bounding staleness or handling conflicts.
- Using LWW with skewed clocks.

## How to test your understanding here
1. Self-quiz:
   1. Why is CA not a meaningful choice for a distributed system?
   2. What does PACELC add?
   3. Give a feature needing linearizability and one fine with eventual.
   4. What's wrong with last-write-wins under clock skew?
   5. Which session guarantee is violated when a user posts a comment and refreshing doesn't show it?
   <details><summary>Answers</summary>

   1. You can't prevent partitions; when one happens you must give up C or A.
   2. Latency vs consistency trade-off when there's no partition.
   3. Username uniqueness / balance withdrawal; like counts / view counts.
   4. LWW keeps the highest timestamp, so a write that happened later in real time but was stamped by a node whose clock runs behind loses and is silently dropped. Concurrent writes also lose all but one value, with no error.
   5. Read-your-writes.
   </details>
2. Hands-on: run a 3-node etcd cluster in docker compose. Partition one node with `docker network disconnect`. Expected: writes to the minority node fail (CP); majority keeps working. Contrast with a 3-node Redis primary/replica setup where the isolated replica keeps serving stale reads (AP-ish).

## Links to practice items
- Copies vs Splits: Replication and Partitioning, Consensus with Raft
- Real-Time Co-Editing: OT and CRDTs
