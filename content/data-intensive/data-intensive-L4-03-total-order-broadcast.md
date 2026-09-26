---
lesson: data-intensive-L4-03-total-order-broadcast
title: Total order broadcast & consensus
skill: data-intensive
track: consistency-consensus
level: L4
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L4-03-total-order-broadcast-q01

```yaml
id: data-intensive-L4-03-total-order-broadcast-q01
format: mcq
difficulty: 4
tags: [total-order-broadcast, atomic-broadcast, guarantees]
source: https://zookeeper.apache.org/doc/current/zookeeperInternals.html
last-verified: 2026-09-26
status: verified
```

### Stem

ZooKeeper is built on an atomic (total order) broadcast. Which pair of guarantees
defines that primitive?

### Options

- A) Every message reaches every server within a known time bound, and the
  servers deliver messages in the order of their senders' wall clocks
- B) Every message is delivered at least once to a majority of servers, and
  each server delivers the messages from one sender in the order sent
- C) Each message is delivered at most once by each server, and servers that
  crash stop delivering, so the survivors agree on what they delivered
- D) A message delivered by one server is eventually delivered by all, and
  if a comes before b on one server, a comes before b on all of them

### Answer

D

### Why

ZooKeeper's internals doc: "Reliable delivery: If a message m, is delivered by one
server, message m will be eventually delivered by all servers. Total order: If a
message a is delivered before message b by one server, message a will be delivered
before b by all servers." Chandra and Toueg: "all correct processes deliver the same
messages in the same order." Nothing bounds when delivery happens.

### Why not

- A) Atomic broadcast makes no timing promise and does not use wall clocks.
- B) Per-sender FIFO is weaker than one order across all senders.
- C) At-most-once alone allows servers to deliver different sets.

## data-intensive-L4-03-total-order-broadcast-q02

```yaml
id: data-intensive-L4-03-total-order-broadcast-q02
format: mcq
difficulty: 5
tags: [consensus, atomic-broadcast, equivalence]
source: https://www.cs.utexas.edu/~lorenzo/corsi/cs380d/papers/p225-chandra.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A team builds "total order broadcast without consensus": one sequencer node stamps
messages, and when it dies an operator script promotes a follower. Why does the
theory say this cannot be both safe and automatic?

### Options

- A) Consensus and atomic broadcast reduce to each other, so automatic
  failover of the sequencer is itself a consensus problem
- B) A single sequencer cannot stamp messages fast enough to keep up, so
  atomic broadcast needs several sequencers taking turns in a fixed order
- C) Atomic broadcast needs synchronized clocks on every node, which a
  single sequencer on its own cannot provide to the other nodes
- D) Consensus needs Byzantine fault tolerance, which a sequencer lacks,
  because one faulty sequencer can send each node a different order

### Answer

A

### Why

Chandra and Toueg: "Consensus and Atomic Broadcast are equivalent in asynchronous
systems: any Consensus algorithm can be transformed into an Atomic Broadcast algorithm
and vice versa." A sequencer is fine until it fails; choosing the next one so that no
two nodes act as sequencer and none lose stamped messages is agreement, with all of
consensus's difficulty.

### Why not

- B) Throughput is an engineering limit, not the theoretical obstacle.
- C) Atomic broadcast needs no clocks; the order is agreed, not measured.
- D) The equivalence holds for crash failures; Byzantine faults are a separate model.

## data-intensive-L4-03-total-order-broadcast-q03

```yaml
id: data-intensive-L4-03-total-order-broadcast-q03
format: predict-output
difficulty: 4
tags: [state-machine-replication, uniqueness, total-order]
source: https://www.cs.utexas.edu/~lorenzo/corsi/cs380d/papers/p225-chandra.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

Username claims go through a total order broadcast log, and every replica applies
"first claim in log order wins." What does this print?

### Code

```python
log = [("claim", "alice", "u1"), ("claim", "bob", "u2"), ("claim", "alice", "u3")]

def replay(log):                       # every replica applies the same order
    owners = {}
    for op, name, user in log:
        owners.setdefault(name, user)  # first claim in log order wins
    return owners

print(replay(log) == replay(list(log)), replay(log)["alice"])
```

### Answer

`True u1`

### Why

"The total order and agreement properties of Atomic Broadcast ensure that all correct
processes deliver the same sequence of messages," so a deterministic rule applied by
every replica gives every replica the same winner. `u3` learns it lost when its own
claim comes back after `u1`'s: this is how a log yields a linearizable
compare-and-set.

### Verified-output

```text
True u1
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L4-03-total-order-broadcast-q04

```yaml
id: data-intensive-L4-03-total-order-broadcast-q04
format: what-breaks
difficulty: 5
tags: [lamport-timestamps, uniqueness, total-order]
source: https://zookeeper.apache.org/doc/current/zookeeperInternals.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

To avoid consensus, a team enforces unique usernames with Lamport timestamps: each
node stamps a claim, and the lowest timestamp wins. Node A receives a claim for
`alice` and must answer the user now. What breaks?

### Scenario

```text
node A: claim(alice) stamped (17, A)
node C: unreachable; may hold claim(alice) stamped (15, C)
user waiting for "name taken" or "name is yours"
```

### Options

- A) A can answer at once, because Lamport timestamps already give a total
  order, so A only needs to compare the stamps of the claims it has seen
- B) A can answer at once, because two claims can never carry equal stamps
  once the node id is used to break ties between equal counter values
- C) A cannot answer safely: a lower-stamped claim may exist on a node it
  has not heard from, so it must wait for every node or risk being wrong
- D) A cannot answer at all, because Lamport timestamps only order events
  on a single node and give no order between claims from different nodes

### Answer

C

### Why

Lamport timestamps give a total order after the fact, once all events are known. A
decision "now" needs to know that no earlier claim will ever show up, which means
hearing from every node; one unreachable node blocks it. Total order broadcast
settles the order as messages are delivered, as ZooKeeper does by stamping proposals
with a zxid that "exactly reflects the total ordering."

### Why not

- A) Comparing only the claims A has seen can miss an earlier one.
- B) Tie-breaking makes stamps unique; it does not reveal unseen claims.
- D) Lamport timestamps do order events across nodes; the problem is timing.

## data-intensive-L4-03-total-order-broadcast-q05

```yaml
id: data-intensive-L4-03-total-order-broadcast-q05
format: predict-output
difficulty: 4
tags: [zookeeper, zxid, epochs]
source: https://zookeeper.apache.org/doc/current/zookeeperInternals.html
last-verified: 2026-09-26
status: verified
```

### Stem

A ZooKeeper zxid is a 64-bit number whose high 32 bits hold the epoch and low 32 bits
a counter. What does this print?

### Code

```python
zxid = 0x0000000500000003
epoch, counter = zxid >> 32, zxid & 0xFFFFFFFF
print(epoch, counter, 0x0000000600000001 > zxid)
```

### Answer

`5 3 True`

### Why

The docs: "We use the high order 32-bits for the epoch and the low order 32-bits for
the counter... The epoch number represents a change in leadership." The first
proposal of epoch 6 compares greater than any proposal of epoch 5, whatever the
counters, so a new leader's proposals always order after the old leader's.

### Verified-output

```text
5 3 True
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L4-03-total-order-broadcast-q06

```yaml
id: data-intensive-L4-03-total-order-broadcast-q06
format: mcq
difficulty: 4
tags: [zookeeper, epochs, leader-changes]
source: https://zookeeper.apache.org/doc/current/zookeeperInternals.html
last-verified: 2026-09-26
status: verified
```

### Stem

Why does ZooKeeper put the leader's epoch in the high bits of every zxid instead of
using one counter that simply continues across leaders?

### Options

- A) So that a new leader's proposals sort after all of the old leader's,
  even ones it never saw, without knowing the old leader's count
- B) So that the counter can restart at zero with each leader, keeping zxids
  small enough to fit into a 32-bit field in the client protocol messages
- C) So that followers can tell from the zxid alone which server wrote each
  proposal, since the epoch is the leader's server id in the ensemble
- D) So that clients can see how often leadership changes, which they use to
  back off their writes while a new leader is still being elected

### Answer

A

### Why

The docs: "Each time a new leader comes into power it will have its own epoch number...
the leader simply increments the zxid to obtain a unique zxid for each proposal."
A deposed leader may have issued proposals the new leader never saw; with a higher
epoch the new leader cannot collide with them, and such leftovers can be recognized
and discarded on recovery.

### Why not

- B) The zxid is a 64-bit number; the split is about ordering, not size.
- C) The epoch counts leadership changes; it is not a server id.
- D) Client back-off is not what the epoch is for.
## data-intensive-L4-03-total-order-broadcast-q07

```yaml
id: data-intensive-L4-03-total-order-broadcast-q07
format: mcq
difficulty: 4
tags: [flp, failure-detectors, liveness]
source: https://groups.csail.mit.edu/tds/papers/Lynch/jacm85.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

The FLP result shows that in an asynchronous system, every consensus protocol can fail
to terminate with even one faulty process. How do Raft, ZooKeeper and etcd still work
in practice?

### Options

- A) They assume a synchronous network with bounded message delays, which
  modern datacenter networks provide, so the FLP result does not apply
- B) They use timeouts as failure detectors; safety never depends on timing,
  and they progress when the network behaves well long enough
- C) They use randomization so that every run terminates within a fixed
  number of rounds, which the FLP result permits for crash failures
- D) They give up safety during partitions and repair any disagreement
  afterwards, which avoids the nontermination that the result predicts

### Answer

B

### Why

FLP: "every protocol for this problem has the possibility of nontermination, even with
only one faulty process." Chandra and Toueg show consensus becomes solvable with
unreliable failure detectors "that make an infinite number of mistakes." Practical
systems use timeouts that can be wrong: a wrong suspicion costs an election, not
correctness.

### Why not

- A) Datacenter networks have unbounded delays, as partitions show.
- C) Randomization gives termination with probability 1, not a fixed bound.
- D) These systems never give up agreement; minority sides stop instead.

## data-intensive-L4-03-total-order-broadcast-q08

```yaml
id: data-intensive-L4-03-total-order-broadcast-q08
format: debug-snippet
difficulty: 4
tags: [raft, duplicate-commands, idempotence]
source: https://raft.github.io/raft.pdf
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A Raft leader committed a client's withdrawal of 30 and crashed before replying. The
client retried against the new leader, and the account lost 60. Which change to the
state machine fixes it?

### Code

```python
balance = {"acct": 100}
def apply(cmd):                              # state machine on every replica
    client, serial, amount = cmd
    balance["acct"] -= amount

log = [("c7", 41, 30)]                       # committed; leader crashed before replying
log.append(("c7", 41, 30))                   # client retries against the new leader
for cmd in log: apply(cmd)
print(balance["acct"])                       # 40
```

### Options

- A) Have the new leader drop the whole log tail that its predecessor
  committed but never acknowledged, so the first attempt never counts
- B) Have the client wait for a longer timeout before it retries, so that
  the old leader has time to send its reply before the retry goes out
- C) Track each client's latest serial number and response in the state
  machine, and answer a repeated serial without applying it
- D) Have followers reject any command that is identical to one earlier in
  the log, comparing all fields including the amount of the withdrawal

### Answer

C

### Why

The Raft paper: "The solution is for clients to assign unique serial numbers to every
command. Then, the state machine tracks the latest serial number processed for each
client, along with the associated response. If it receives a command whose serial
number has already been executed, it responds immediately without re-executing the
request." Deduplication must live in the replicated state, so every replica agrees.

### Why not

- A) Committed entries are never dropped; that would break Raft's safety.
- B) The old leader is dead; its reply will never arrive.
- D) Two real withdrawals of the same amount are legitimate; only the serial
  identifies a retry.

### Verified-output

```text
40
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L4-03-total-order-broadcast-q09

```yaml
id: data-intensive-L4-03-total-order-broadcast-q09
format: order-steps
difficulty: 4
tags: [zookeeper-recipes, locks, sequential-znodes]
source: https://zookeeper.apache.org/doc/current/recipes.html
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of ZooKeeper's lock recipe for a client that does not get the lock at
first.

### Steps

- A) Call `getChildren()` on the lock node, without a watch
- B) Call `create()` for `locknode/guid-lock-` with the sequence and ephemeral flags
- C) Wait for the notification, then list the children again
- D) See that its node lacks the lowest sequence number suffix
- E) Call `exists()` with a watch on the node with the next lowest sequence number

### Answer

B, A, D, E, C

### Why

The recipe: create with "the sequence and ephemeral flags set," call `getChildren()`
"without setting the watch flag (this is important to avoid the herd effect)," hold
the lock if yours "has the lowest sequence number suffix," otherwise watch "the next
lowest sequence number" and return to step 2 on notification. The sequence numbers
come from ZooKeeper's total order, so every client sees the same queue.

## data-intensive-L4-03-total-order-broadcast-q10

```yaml
id: data-intensive-L4-03-total-order-broadcast-q10
format: mcq
difficulty: 4
tags: [consensus-properties, termination, majorities]
source: https://www.cs.utexas.edu/~lorenzo/corsi/cs380d/papers/p225-chandra.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A 5-node consensus cluster loses 3 nodes at once. Of the consensus properties
(termination, uniform integrity, agreement, validity), which one does it give up
until nodes return?

### Options

- A) Agreement, because the two survivors may each decide a different value
  while they cannot reach the rest of the cluster to agree on a value
- B) Validity, because with no quorum the survivors decide a default value
  that no process proposed, so the cluster can keep on making progress
- C) Uniform integrity, because the survivors may decide the same slot twice
  when they later rejoin the nodes that decided that slot without them
- D) Termination: the survivors cannot form a majority, so no new values are
  decided; the values already decided stay intact

### Answer

D

### Why

Chandra and Toueg define consensus as "Termination. Every correct process eventually
decides some value," "Uniform integrity. Every process decides at most once,"
"Agreement. No two correct processes decide differently," and "Validity. If a process
decides v, then v was proposed by some process." Their majority-based algorithms need
a majority of correct processes to decide; without it the cluster stops, which is a
liveness loss, not a safety loss.

### Why not

- A) Deciding needs a majority, which two nodes cannot form, so they cannot disagree.
- B) Nothing invents values; a cluster without a quorum decides nothing.
- C) Decided slots stay decided; rejoining nodes adopt them.

## data-intensive-L4-03-total-order-broadcast-q11

```yaml
id: data-intensive-L4-03-total-order-broadcast-q11
format: cloze-config
difficulty: 3
tags: [zookeeper, zkcli, sequential-znodes]
source: https://zookeeper.apache.org/doc/current/recipes.html
last-verified: 2026-09-26
status: verified
```

### Stem

Fill in the `zkCli.sh` (ZooKeeper 3.9) flag that makes ZooKeeper append a
monotonically increasing sequence number to the lock node's name; `-e` already makes
it ephemeral.

### Config

```bash
create ____ -e /locknode/a1f9-lock-
```

### Answer

`-s`

### Why

The programmer's guide: ZooKeeper can "append a monotonically increasing counter to
the end of path. This counter is unique to the parent znode," formatted as `%010d`
"to simplify sorting." So the run printed `Created /locknode/a1f9-lock-0000000000` and, for a second
client, `Created /locknode/7c2e-lock-0000000001`. The ephemeral flag makes the node
vanish if its session dies, which releases the lock.

### Verified-output

```text
Created /locknode/a1f9-lock-0000000000
Created /locknode/7c2e-lock-0000000001
```

docker zookeeper:3.9 (ZooKeeper 3.9.5), `zkCli.sh -server localhost:2181`

## data-intensive-L4-03-total-order-broadcast-q12

```yaml
id: data-intensive-L4-03-total-order-broadcast-q12
format: read-the-output
difficulty: 4
tags: [zookeeper-recipes, sorting, locks]
source: https://zookeeper.apache.org/doc/current/recipes.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

Two clients ran the lock recipe; one listed the children as below. Its code takes the
first name after a plain string sort as the holder. Who holds the lock, and is the
code right?

### Output

```text
$ zkCli.sh -server localhost:2181 ls /locknode
[7c2e-lock-0000000001, a1f9-lock-0000000000]
```

### Options

- A) `7c2e`, and the code is right, because `getChildren()` returns names
  in creation order, so the first name listed is always the lock holder
- B) `a1f9` holds it, and the code is wrong: ordering must use the sequence
  suffix, since the GUID prefix makes a plain string sort pick `7c2e`
- C) `7c2e`, and the code is right, because both names share one parent,
  so a string sort of the full names matches the order of their suffixes
- D) Neither holds it yet, since a lock is only granted once the holder's
  node has a watch set on it by the next client in the queue behind it

### Answer

B

### Why

The recipe grants the lock to the node with "the lowest sequence number suffix";
`a1f9-lock-0000000000` has suffix 0. The GUID prefix, which the recipe adds so a client
can find its node after a lost `create()` reply, breaks plain string sorting, and
`ls` returned the names in no useful order. Sort by the numeric suffix.

### Why not

- A) The listing shows `7c2e` first although it was created second.
- C) The prefixes differ, so a string sort compares GUIDs, not suffixes.
- D) Holding the lock depends only on having the lowest suffix.

### Verified-output

```text
[7c2e-lock-0000000001, a1f9-lock-0000000000]
```

docker zookeeper:3.9 (ZooKeeper 3.9.5), `zkCli.sh ls /locknode`
