# Real-Time Co-Editing: OT and CRDTs

_Field Note · Distributed Systems, Realtime · ~40 min_

## Mental model

Collaborative editing must apply every user's edit **locally and instantly** (no lock, no round trip) and still have every replica **converge** to the same document once all edits are exchanged — while preserving each user's **intent** ("I inserted after the word 'hello'"). Two families solve it. **Operational Transformation (OT)**: edits are index-based operations; when concurrent ops meet, transform one against the other so indexes shift correctly; usually needs a central server to define one order. **CRDTs**: give every character a unique, ordered identity so operations commute by construction; any order of delivery, duplicates included, yields the same state — no central ordering required.

```
 start "ab"            A inserts "X" at 1         B deletes index 1 ("b")
                       A: "aXb"                   B: "a"
 OT:  B receives ins(1,"X") -> unchanged -> "aX"     A receives del(1) -> transform vs ins(1) -> del(2) -> "aX"
 CRDT: chars have ids: a=(1,A) b=(2,A); X=(3,A) inserted after a; b tombstoned
       both replicas: a, X, [b deleted] -> "aX"  regardless of arrival order
```

## Mechanics

1. **OT basics.** Ops like `insert(pos, text)` and `delete(pos, len)`. Transformation function `T(op1, op2)` adjusts op1 assuming op2 already happened (e.g. an insert before your position shifts you right). Correctness requires transformation properties (TP1, and TP2 for decentralized OT) that are notoriously hard to get right; most production OT (Google Docs lineage, Jupiter protocol) avoids TP2 by having a **central server** serialize operations, with each client tracking the server revision it's based on.
2. **Client/server OT flow.** Client applies op locally, sends `(op, base_revision)`; server transforms against ops committed since that revision, assigns the next revision, broadcasts; clients transform their pending ops against incoming ones. One in-flight op per client simplifies it.
3. **CRDT families.** State-based (CvRDT: replicas merge whole states with a join that is commutative, associative, idempotent — e.g. G-Counter = per-replica max) and operation-based (CmRDT: ops commute, need causal delivery). Delta-state CRDTs ship only recent changes.
4. **Sequence CRDTs for text.** Each inserted element gets a unique id (replica id + counter, or a Lamport timestamp) and a reference to its left neighbor (RGA, YATA as used in Yjs) or a dense fractional position (Logoot/LSEQ). Deletes become tombstones so later ops referencing the deleted element still resolve. Concurrent inserts at the same spot are ordered deterministically by id.
5. **Interleaving anomaly.** Some sequence CRDTs interleave characters of two users typing concurrently at the same position ("HeWorllldo"); YATA/Fugue-style algorithms are designed to avoid it.
6. **Metadata and garbage.** Per-character ids and tombstones make CRDT docs bigger than the text; libraries compress runs of consecutive inserts by the same client. Tombstone GC requires knowing all replicas have seen the delete (causal stability) — hard in open peer-to-peer settings.
7. **Architecture in practice.** Even with CRDTs, most products use a server: it relays updates (WebSocket), persists the document (snapshot + update log), handles auth and awareness/presence (cursor positions are ephemeral and not part of the doc). CRDTs make offline editing and multi-server relays simpler because order doesn't matter.
8. **Undo, rich text, and moves.** Undo must be per-user (undo my last op, not the last op). Rich-text formatting spans and tree moves (outliners) have their own CRDT designs; "move" is a known hard case.

## Trade-offs

| Criterion | OT (server-centric) | CRDT |
|---|---|---|
| Needs central ordering | Yes, practically | No |
| Offline / peer-to-peer | Painful | Natural |
| Correctness proof difficulty | High (transform functions) | Built into data type |
| Metadata overhead | Low (ops on plain text) | Higher (ids, tombstones) |
| Server load | Transform per op | Relay + merge |
| Maturity in products | Google Docs lineage | Yjs, Automerge, Figma-like hybrids |

## Failure modes in production

1. **Documents diverge between users** → OT transform function bug for an edge case (delete overlapping insert) → randomized convergence tests; prefer central serialization or a proven library.
2. **Doc size balloons over months** → tombstones and per-char metadata never collected → snapshots/compaction when all clients are past a version.
3. **Cursor jumps to wrong place after remote edit** → cursors stored as indexes → relative positions anchored to element ids (Yjs `RelativePosition`).
4. **Offline user's paragraph interleaved with another's** → CRDT with interleaving anomaly → algorithm that preserves runs (YATA/Fugue).
5. **Server memory spikes with many open docs** → full doc loaded per connection → shared doc per room, unload idle docs, persist update log.
6. **Undo removes another user's text** → global undo stack → per-user undo manager scoped to own origin.

## Worked interview answer

"How would you build Google Docs-style real-time collaboration?"

"Each client applies edits locally for zero-latency typing, then syncs. I'd pick a sequence CRDT like Yjs: every character gets a unique id and references its neighbor, so concurrent operations commute and every replica converges regardless of delivery order or duplicates — that also gives offline editing for free. Architecture: clients connect over WebSocket to a document service; the server holds one in-memory doc per active document, relays updates to the room, and persists an append-only update log plus periodic snapshots to storage, compacting tombstones once all clients are past a version. Presence and cursors go over a separate ephemeral awareness channel, with cursors anchored to element ids rather than indexes. Permissions are enforced server-side on incoming updates. If I used OT instead, I'd need the server to serialize operations and transform against concurrent ones — it's leaner on metadata but the transform functions are where bugs hide. The test that matters is convergence: random concurrent edits, random delivery orders, all replicas byte-identical."

## Hands-on lab

Node + Yjs:

```bash
mkdir /tmp/crdtlab && cd /tmp/crdtlab && npm init -y >/dev/null && npm i yjs
cat > lab.mjs <<'EOF'
import * as Y from 'yjs'
const a = new Y.Doc(), b = new Y.Doc()
a.getText('t').insert(0, 'hello')
Y.applyUpdate(b, Y.encodeStateAsUpdate(a))                 // shared start
a.getText('t').insert(0, 'AAA ')                            // offline edits
b.getText('t').insert(5, ' BBB')
const ua = Y.encodeStateAsUpdate(a), ub = Y.encodeStateAsUpdate(b)
Y.applyUpdate(a, ub); Y.applyUpdate(b, ua)                  // opposite orders
Y.applyUpdate(a, ub)                                        // duplicate delivery
console.log(JSON.stringify(a.getText('t').toString()), JSON.stringify(b.getText('t').toString()))
console.log('converged:', a.getText('t').toString() === b.getText('t').toString())
EOF
node lab.mjs
```

Expected: both strings identical (`"AAA hello BBB"`), `converged: true`, and the duplicate apply changes nothing.

Bonus Go (G-Counter, state-based CRDT) with a property test:

```go
type GCounter map[string]uint64
func (g GCounter) Inc(id string)        { g[id]++ }
func (g GCounter) Value() (s uint64)    { for _, v := range g { s += v }; return }
func Merge(a, b GCounter) GCounter      { m := GCounter{}; for k, v := range a { m[k] = v }
    for k, v := range b { if v > m[k] { m[k] = v } }; return m }
```
Property: generate 3 replicas with random increments; merge in all 6 permutations and with duplicate merges → `Value()` identical every time and equal to the total number of increments. Then break it (`m[k] += v` instead of max) → duplicate merge double counts and the test fails.

## Further reading

- Shapiro, Preguiça, Baquero, Zawirski, "Conflict-free Replicated Data Types", SSS 2011.
- Ellis & Gibbs, "Concurrency Control in Groupware Systems", SIGMOD 1989 (original OT).
- Nicolaescu et al., "Near Real-Time Peer-to-Peer Shared Editing on Extensible Data Types" (YATA), GROUP 2016.
- Kleppmann et al., "Interleaving anomalies in collaborative text editors", PaPoC 2019; Weidner & Kleppmann, "The Art of the Fugue" (2023).
- Yjs docs: https://docs.yjs.dev/
