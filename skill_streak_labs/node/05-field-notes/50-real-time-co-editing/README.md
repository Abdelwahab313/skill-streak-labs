# Real-Time Co-Editing: OT and CRDTs

Full notes: [NOTES.md](NOTES.md)

_Field Note · Distributed Systems, Realtime · ~40 min_

## What it covers
Two people typing in the same document at the same instant is a conflict that can't wait for a lock. The edit must apply immediately, and the document must still converge. Operational transformation and CRDTs are two different answers to that.

## Core ideas to own
- Goals: local edits apply instantly (optimistic), and all replicas converge once they've seen the same operations (strong eventual consistency). Ideally user intent is preserved too.
- Operational transformation (OT): concurrent operations are transformed against each other (an insert at 5 shifts past a delete at 2). In practice a central server orders operations (Jupiter / Google Docs style). Correct transform functions are notoriously hard.
- CRDTs: merge is commutative, associative and idempotent.
  - State-based CRDTs merge whole states (a join semilattice).
  - Op-based CRDTs ship operations and need causal delivery.
- Sequence CRDTs (RGA, YATA in Yjs, Fugue):
  - Every character gets a unique ID (replica, counter) and is placed relative to its neighbours' IDs.
  - Deletes leave tombstones.
  - Algorithms differ in interleaving anomalies.
- Causality tracking: Lamport clocks and version vectors drive sync ("send me what I haven't seen").
- Costs: per-character metadata and tombstones. Libraries compress them, and GC needs every replica's agreement.
- Server role in CRDT systems: relay, persistence (snapshot + update log), auth. It is not needed for correctness.
- Presence and cursors travel on a separate, ephemeral channel.
- Convergence is not semantic correctness. Two people rewriting the same sentence converge to something, possibly nonsense.

## Classic traps interviewers probe
- Last-write-wins on the whole document.
- Paragraph locks (bad UX, stuck locks).
- Assuming a CRDT means no server at all.
- Unbounded tombstone growth.
- Confusing convergence with intent preservation.

## How to test your understanding here
1. Self-quiz
   1. OT vs CRDT: where does the complexity live in each?
   2. What three properties must a CRDT merge have?
   3. Why does a sequence CRDT need unique IDs per character?
   4. How do two peers know what to send each other on reconnect?
   5. Why are tombstones needed, and why are they hard to GC?
   <details><summary>Answers</summary>

   1. OT: in transform functions plus a central ordering server. CRDT: in the data structure and its metadata. Merging is then trivial and works peer-to-peer.
   2. Commutative, associative, idempotent.
   3. Indexes shift under concurrent edits. Stable IDs anchor positions regardless of order.
   4. Exchange version vectors or state vectors, and each sends the operations the other lacks.
   5. A concurrent insert may reference a deleted character. GC is only safe once every replica has seen the delete.
   </details>
2. Hands-on: a Node script with `yjs`.
   - Create two `Y.Doc`s, each inserting different text at index 0 of `getText('t')` while "offline".
   - Exchange updates with `Y.encodeStateAsUpdate` / `Y.applyUpdate` in opposite orders. Expect identical `toString()` on both.
   - Bonus: `node lab/gcounter.ts`, a G-Counter with a property check that random merge orders and duplicate merges give the same value (`--bug=sum` breaks it).

## Links to practice items
- Field Notes: Millions of Open Connections (34); Messaging Apps at Scale (42); The Consistency Spectrum and CAP (10)
