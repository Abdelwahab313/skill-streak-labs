---
lesson: data-intensive-L4-02-fencing-process-pauses
title: Fencing tokens, leases & Byzantine limits
skill: data-intensive
track: consistency-consensus
level: L4
status: verified
version-pin: "DDIA 2nd ed. (O'Reilly, March 2026)"
question-count: 12
updated: 2026-09-26
---

## data-intensive-L4-02-fencing-process-pauses-q01

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q01
format: mcq
difficulty: 4
tags: [distributed-locks, efficiency, correctness]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two teams use a single-node Redis lock with a TTL. Team A uses it so only one worker
rebuilds a daily report; team B uses it so only one worker updates a shared ledger
file. Whose use is acceptable without fencing?

### Options

- A) Team B's, because a ledger update is short, so the lock's TTL is far
  longer than the time it takes to finish the update in normal conditions
- B) Neither, because a lock without fencing tokens can fail at any time,
  and no use can accept the cost of work being done twice by two workers
- C) Team A's: a failed lock only means duplicate work, whereas two ledger
  writers at once corrupt data, so team B needs fencing
- D) Both, because Redis runs commands one at a time on a single thread, so
  two workers can never both believe they hold the same lock at once

### Answer

C

### Why

Kleppmann separates locks for efficiency, where if the lock fails "the result is a
minor increase in cost... or a minor inconvenience," from locks for correctness,
where two nodes working on the same data corrupt it. A simple lock is fine for the
first; the second needs the protected resource to check fencing tokens.

### Why not

- A) A short task does not stop a pause or delay from outliving the TTL.
- B) Duplicate work is an acceptable failure for an efficiency lock.
- D) Expiry after a pause lets a second holder in, however Redis runs commands.

## data-intensive-L4-02-fencing-process-pauses-q02

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q02
format: read-the-output
difficulty: 4
tags: [etcd, fencing-tokens, revisions]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

Two successive holders of the etcd 3.6 lock `jobs/42` printed their lock keys, with
an unrelated write in between. Can a storage service use `CreateRevision` as the
fencing token?

### Output

```text
"Key" : "jobs/42/694da0df351ade06"
"CreateRevision" : 3
"Key" : "jobs/42/694da0df351ade0c"
"CreateRevision" : 6
```

### Options

- A) No, because the tokens skip 4 and 5, and a gap means some holder's
  token was lost, so the storage cannot tell which writes were valid
- B) Yes: the revision is a cluster-wide counter that only increases, so a
  later holder always has a higher number; gaps come from other writes
- C) No, because revisions are local to each etcd member, so two holders
  that talk to different members can receive the same revision number
- D) Yes, but only if the storage also checks that the key's random suffix
  is newer, because the revision alone does not identify the holder

### Answer

B

### Why

Kleppmann: fencing works "provided that the lock service generates strictly
monotonically increasing tokens," and with ZooKeeper "you can use the zxid or the
znode version number." etcd's revision plays the same role: the lock keys were
created at revisions 3 and 6, and the unrelated puts consumed the numbers between.
The storage only needs to reject tokens lower than the highest it has seen.

### Why not

- A) Tokens need to increase, not to be consecutive.
- C) The revision is assigned through Raft and totally orders the cluster's writes.
- D) The suffix is a lease id, not an ordering; the revision suffices.

### Verified-output

```text
"Key" : "jobs/42/694da0df351ade06"
"CreateRevision" : 3
"Key" : "jobs/42/694da0df351ade0c"
"CreateRevision" : 6
```

docker quay.io/coreos/etcd:v3.6.5, `etcdctl lock jobs/42 -- etcdctl get jobs/42 --prefix -w fields`, run twice

## data-intensive-L4-02-fencing-process-pauses-q03

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q03
format: mcq
difficulty: 4
tags: [redlock, fencing-tokens, monotonicity]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

A Redlock client proposes passing its lock's random value to the storage service as
a fencing token. Why does that not work?

### Options

- A) The random value is too long to send with every write, and the storage
  service would have to store all of them to detect a reuse of one
- B) The random value changes every time the lock is extended, so a holder
  that extends its lock would reject its own later writes at the storage
- C) The storage service cannot see the random value, because Redlock keeps
  it inside Redis and never returns it to the client that holds the lock
- D) A random value has no order: the storage cannot tell if it comes from
  a newer holder, and fencing needs numbers that grow with each acquisition

### Answer

D

### Why

Kleppmann: Redlock "does not produce any number that is guaranteed to increase every
time a client acquires a lock... The unique random value it uses does not provide the
required monotonicity." A counter on one Redis node fails with that node, and
counters on several nodes drift: "you would need a consensus algorithm just to
generate the fencing tokens."

### Why not

- A) Size is not the issue; order is.
- B) The value identifies the holder; it does not change on extension.
- C) The client chooses the random value, so it has it.

## data-intensive-L4-02-fencing-process-pauses-q04

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q04
format: debug-snippet
difficulty: 5
tags: [check-then-act, fencing, storage]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A storage service "validates" each write by asking the lock service whether the
writer's token is still the current one. A stale write still overwrote the new
holder's value: this printed `stale from client 1`. Which change fixes it?

### Code

```python
lock = {"token": 33}                          # lock service state
row = {"value": None}                         # the protected resource

def storage_write(token, value, pause=0.0):
    if token == lock["token"]:                # ask the lock service: still current?
        time.sleep(pause)                     # GC pause or network delay here
        row["value"] = value
```

### Options

- A) Ask the lock service twice, once before and once after the pause, so
  that a lease that expired in between is caught by the second check
- B) Keep the highest token accepted in the storage, and in one atomic step
  with the write reject any token lower than it
- C) Give the lock a longer TTL, so the lease cannot expire during a pause
  between the check and the write, however long that pause turns out to be
- D) Have the lock service push "lease expired" messages to the storage, so
  that it can cancel writes from the previous holder that are in flight

### Answer

B

### Why

Kleppmann: "the storage server remembers that it has already processed a write with a
higher token number (34), and so it rejects the request with token 33. Note this
requires the storage server to take an active role in checking tokens." A check
against the lock service followed by a write is check-then-act: anything can happen
in between.

### Why not

- A) A second check still leaves a gap before the write.
- C) No TTL bounds GC pauses or network delays.
- D) Messages can be delayed as well; the race remains.

### Verified-output

```text
stale from client 1
```

docker python:3.12-slim (Python 3.12.14), two threads, 50 ms pause for client 1

## data-intensive-L4-02-fencing-process-pauses-q05

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q05
format: predict-output
difficulty: 4
tags: [fencing-tokens, storage, equal-tokens]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

A storage service rejects writes whose token is lower than the highest it has seen.
What does this print?

### Code

```python
class Storage:
    def __init__(self):
        self.max_token, self.value, self.rejected = 0, None, []
    def write(self, token, value):
        if token < self.max_token:
            self.rejected.append((token, value)); return
        self.max_token, self.value = token, value

s = Storage()
s.write(33, "A: v1")          # client 1 holds the lease
s.write(34, "B: v2")          # client 1 paused; lease expired; client 2 got 34
s.write(33, "A: v1-late")     # client 1 wakes up and finishes its write
s.write(34, "B: v3")          # client 2 writes again with the same token
print(s.value, s.rejected)
```

### Answer

`B: v3 [(33, 'A: v1-late')]`

### Why

The late write carries 33, below the 34 already seen, so it is rejected. The holder
of 34 must be able to write repeatedly, so equal tokens pass: the check is "not
lower than," not "strictly higher than." A strict check would reject client 2's
second write.

### Verified-output

```text
B: v3 [(33, 'A: v1-late')]
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L4-02-fencing-process-pauses-q06

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q06
format: what-breaks
difficulty: 4
tags: [fencing, side-effects, multiple-resources]
source: https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
last-verified: 2026-09-26
status: verified
```

### Stem

A job holder with a fencing token writes results to a database that checks tokens,
then uploads a report to an object store and emails it to finance; neither checks
tokens. The holder pauses for 40 seconds and loses its lease. What breaks?

### Scenario

```text
db.write(result, token=33)           -> rejected (34 already seen)
object_store.put("report.pdf", ...)  -> ok
email.send("finance", report)        -> ok
```

### Options

- A) Nothing, because the database rejected the stale write, and the
  failed write makes the job abort before it reaches any later steps
- B) The database accepts the stale write after all, because a token only
  needs to be at least as high as the token held by any earlier client
- C) The stale holder overwrites the new report and sends finance an old
  one: fencing only protects resources that check the token themselves
- D) The object store rejects the upload, because it shares the lock
  service's session and knows that the lease for token 33 has expired

### Answer

C

### Why

Kleppmann: fencing "requires the storage server to take an active role in checking
tokens." Each resource that does not check stays exposed to a paused holder. Either
every side effect goes through a checking service, or the job must stop after the
first rejected write, which a pause may still interleave with.

### Why not

- A) Code that ignores the rejection, or runs the steps concurrently, carries on.
- B) 33 is lower than the 34 already seen; it is rejected.
- D) Object stores do not know about the lock unless told to check.

## data-intensive-L4-02-fencing-process-pauses-q07

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q07
format: mcq
difficulty: 4
tags: [chubby, sequencers, lock-generation]
source: https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/
last-verified: 2026-09-26
status: verified
```

### Stem

Chubby's answer to delayed requests from old lock holders is the sequencer. What is
in it, and who checks it?

### Options

- A) The lock name, the mode and the lock generation number; the server that
  receives the request checks it is still valid and rejects it if not
- B) The holder's session id and a timestamp; the Chubby master checks it
  before forwarding the holder's request on to the protected server
- C) A signed copy of the lock file's contents; the client library checks it
  before sending, and refuses to send once the lock has been released
- D) The holder's lease expiry time; every server compares it with its own
  clock and accepts the request only while that expiry time is in the future

### Answer

A

### Why

The paper: a sequencer is "an opaque byte-string that describes the state of the lock
immediately after acquisition. It contains the name of the lock, the mode in which it
was acquired (exclusive or shared), and the lock generation number." The recipient
"is expected to test whether the sequencer is still valid," against its Chubby cache
or "against the most recent sequencer that the server has observed."

### Why not

- B) Chubby is not on the data path between client and server.
- C) Client-side checks cannot catch a request already delayed in the network.
- D) Comparing expiry times with local clocks is what fencing avoids.

## data-intensive-L4-02-fencing-process-pauses-q08

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q08
format: mcq
difficulty: 4
tags: [chubby, lock-delay, legacy-servers]
source: https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/
last-verified: 2026-09-26
status: verified
```

### Stem

Some servers behind a Chubby lock cannot be changed to check sequencers. What does
Chubby's lock-delay give them, and what does it not?

### Options

- A) It gives them full protection, because a failed holder's lock stays
  unclaimable until all of its requests are known to have been delivered
- B) It gives them nothing, because lock-delay applies only when a holder
  releases its lock normally, which is the case that needs no protection
- C) It makes their writes wait for the lock-delay before they are applied,
  so that requests from an old holder always land before any new holder's
- D) It holds a failed holder's lock unclaimable for up to a minute, which
  covers everyday delays but not a request delayed for longer than that

### Answer

D

### Why

The paper: "if a lock becomes free because the holder has failed or become
inaccessible, the lock server will prevent other clients from claiming the lock for a
period called the lock-delay... up to some bound, currently one minute... While
imperfect, the lock-delay protects unmodified servers and clients from everyday
problems caused by message delays and restarts." It is a timing assumption, unlike a
sequencer.

### Why not

- A) Chubby cannot know when in-flight messages are delivered.
- B) A normal release frees the lock at once; the delay applies to failures.
- C) The delay is on claiming the lock, not on applying writes.

## data-intensive-L4-02-fencing-process-pauses-q09

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q09
format: order-steps
difficulty: 3
tags: [chubby, leader-election, sequencers]
source: https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/
last-verified: 2026-09-26
status: verified
```

### Stem

Order the steps of primary election with Chubby as the paper describes it, through
to a server accepting the primary's request.

### Steps

- A) The primary obtains a sequencer with `GetSequencer()`
- B) Every candidate opens the lock file and tries to acquire the lock
- C) A server confirms with `CheckSequencer()` that the sender is still primary
- D) The winner writes its identity into the lock file with `SetContents()`
- E) The primary sends the sequencer along with its requests to servers

### Answer

B, D, A, E, C

### Why

The paper: "All potential primaries open the lock file and attempt to acquire the
lock. One succeeds and becomes the primary... The primary writes its identity into
the lock file with SetContents()... the primary obtains a sequencer with
GetSequencer(), which it then passes to servers it communicates with; they should
confirm with CheckSequencer() that it is still the primary."

## data-intensive-L4-02-fencing-process-pauses-q10

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q10
format: what-breaks
difficulty: 5
tags: [byzantine-faults, fencing, trust]
source: https://lamport.azurewebsites.net/pubs/byz.pdf
last-verified: 2026-09-26
status: verified
trap: true
```

### Stem

A storage service fences on client-supplied tokens. A client with a bug in its token
handling sends token 2^63 - 1 on one write. What breaks, and why can fencing not
prevent it?

### Scenario

```text
max_token seen: 1,204
buggy client write: token = 9223372036854775807  -> accepted
next legitimate holder: token = 1,205           -> ?
```

### Options

- A) The next holder's writes are rejected indefinitely, since fencing assumes
  honest nodes; tolerating lying nodes needs Byzantine protocols
- B) Nothing lasting, because the storage resets `max_token` once the lock
  service hands out a new lease, which puts the legitimate holder back in
- C) The write is rejected at once, because fencing tokens are signed by the
  lock service, and the storage checks each signature before accepting
- D) Only the buggy client is affected, because the storage keeps a separate
  highest token for each client and compares each write against its own

### Answer

A

### Why

Fencing trusts clients to report the token they were given; a node that sends a
wrong value is a Byzantine fault. Lamport, Shostak and Pease show agreement among
such nodes "is solvable if and only if more than two-thirds of the generals are
loyal" with plain messages: "no solution with fewer than 3m + 1 generals can cope
with m traitors." Datacenter systems usually assume crash faults only.

### Why not

- B) The storage has no link to the lock service in this design; it only compares.
- C) Plain fencing tokens are numbers; signing them is an extra design.
- D) A per-client maximum would defeat fencing, which must compare across holders.

## data-intensive-L4-02-fencing-process-pauses-q11

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q11
format: predict-output
difficulty: 4
tags: [byzantine-faults, quorum-size, crash-faults]
source: https://lamport.azurewebsites.net/pubs/byz.pdf
last-verified: 2026-09-26
status: verified
```

### Stem

A 7-node system must keep working with some nodes faulty. This prints how many it
tolerates if faulty nodes only crash, then if they may lie. What does it print?

### Code

```python
n = 7
crash = (n - 1) // 2          # majority quorums: n >= 2f + 1
byzantine = (n - 1) // 3      # oral messages: n >= 3m + 1
print(crash, byzantine)
```

### Answer

`3 2`

### Why

With majority quorums, 7 nodes survive 3 crashes (a quorum of 4 remains). Byzantine
agreement with oral messages needs "more than two-thirds of the generals" loyal, and
"no solution with fewer than 3m + 1 generals can cope with m traitors": 7 ≥ 3m + 1
gives m = 2. Lying nodes cost more because they can send conflicting values to
different peers.

### Verified-output

```text
3 2
```

docker python:3.12-slim (Python 3.12.14)

## data-intensive-L4-02-fencing-process-pauses-q12

```yaml
id: data-intensive-L4-02-fencing-process-pauses-q12
format: cloze-config
difficulty: 4
tags: [etcd, fencing, transactions]
source: https://etcd.io/docs/v3.6/learning/api/
last-verified: 2026-09-26
status: verified
```

### Stem

A config service stored in etcd 3.6 fences writers itself: a write succeeds only if
the lock key the writer holds still exists with its original create revision. Fill in
the compare target.

### Config

```text
etcdctl txn <<'EOF'
____("jobs/42/694da0df351ade0c") = "6"

put /config/job42 "v2"


EOF
```

### Answer

`create`

### Why

etcd's `Compare` can target `VERSION`, `CREATE`, `MOD` or `VALUE`. Comparing the lock
key's create revision to the holder's revision (6) makes the write conditional on
that holder's lock key still existing: after the lease expires the key is deleted and
the compare fails. The check and the write are one atomic transaction, which a
separate check cannot give. In a run on etcd 3.6.5, the guarded put printed
`SUCCESS` while the lease was live and `FAILURE` after `etcdctl lease revoke`, leaving
the earlier value in place.
