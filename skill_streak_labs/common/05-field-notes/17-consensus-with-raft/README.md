# Consensus with Raft

Full notes: [NOTES.md](NOTES.md)

_Field Note · Consensus, Distributed Systems · ~45 min_

## What it covers
How Raft keeps one ordered log across crashes and delayed messages: terms, majority elections, log replication and commit rules, plus the operational edge cases.

## Core ideas to own
- Roles: follower, candidate, leader. Terms are monotonically increasing epochs; any message with a higher term demotes the receiver to follower.
- Election: follower times out (randomized 150-300ms style), increments term, votes for itself, requests votes. Each node votes once per term. Majority wins.
- Election restriction: a node only votes for a candidate whose log is at least as up to date (last term, then last index). Guarantees the leader has all committed entries.
- Replication: leader appends, sends AppendEntries with (prevIndex, prevTerm); followers reject on mismatch and the leader backs up.
- Commit: an entry is committed once stored on a majority *and* from the leader's current term (older-term entries commit indirectly).
- Majority quorum: 2f+1 nodes tolerate f failures; 5 nodes tolerate 2.
- Linearizable reads need a quorum check (ReadIndex) or leases; a stale leader can otherwise serve old data.
- Ops: snapshots + log compaction, membership changes one node at a time (or joint consensus), pre-vote to stop a flapping node disrupting the cluster.

## Classic traps interviewers probe
- Even-sized clusters (4 nodes tolerate the same failures as 3).
- Serving reads from the leader without confirming leadership.
- Thinking "replicated to majority" alone means committed for previous-term entries.
- Split brain: fencing tokens / terms prevent the old leader from acting.

## How to test your understanding here
1. Self-quiz:
   1. Why randomized election timeouts?
   2. What stops a node with a stale log becoming leader?
   3. How many failures does a 5-node cluster tolerate?
   4. Why can't a leader immediately serve reads from local state?
   5. What happens to a partitioned old leader's writes?
   <details><summary>Answers</summary>

   1. Avoid split votes where multiple candidates start simultaneously.
   2. Voters reject candidates whose log is less up to date.
   3. 2.
   4. It may have been deposed by a newer term it hasn't heard of.
   5. They never reach a majority, so never commit; they're overwritten when it rejoins.
   </details>
2. Hands-on: 3-node etcd in docker compose. `etcdctl endpoint status -w table` to find the leader; `docker pause` it. Expected: new leader within ~1-2s, term increments. Pause two nodes: writes fail (`context deadline exceeded`), no quorum. Optionally implement MIT 6.5840 Lab 3A (Go) and run its tests.

## Links to practice items
- The Consistency Spectrum and CAP, One Worker at a Time: Distributed Locks, Scheduled Jobs Across Many Machines
