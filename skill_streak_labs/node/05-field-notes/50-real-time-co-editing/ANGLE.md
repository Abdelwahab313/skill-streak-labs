# Real-Time Co-Editing: OT and CRDTs: Node.js angle

Shared notes: [NOTES.md](NOTES.md)

## Node.js angle
- The Yjs ecosystem is JavaScript-first. Since `y-websocket` 3, that package is only the client provider; the Node sync server is the separate `@y/websocket-server` (`npm install @y/websocket-server`, then `HOST=localhost PORT=1234 npx y-websocket`), and persistence providers also run in Node (y-websocket README, checked 2026-10-28). The server mostly relays and stores binary updates; it does not need to understand the document.
- Updates are binary (`Uint8Array`): send them as WebSocket binary frames, not base64 JSON, and persist them as `bytea`/blobs with periodic compaction (`Y.encodeStateAsUpdate` of the merged doc) so loading a doc doesn't replay millions of tiny updates.
- One document's state lives in one process at a time for efficient fan-out; route all editors of a doc to the same pod (consistent hashing on doc id) or use a pub/sub relay between pods.
- Merging very large docs is CPU work on the event loop; big imports/compactions belong in a worker thread.
- Authorization happens before you apply an update: a CRDT will happily merge a malicious client's edits, so check document permissions on connect and per update type.

## Hands-on lab
Node + Yjs. Needs `npm i yjs` in a scratch dir — the commands below create `/tmp/crdtlab`; don't install it into this project:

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

Bonus, zero deps (G-Counter, state-based CRDT) with a property check: `node lab/gcounter.ts [--bug=sum]`.

```ts
type GCounter = Map<string, number>;
const inc = (g: GCounter, id: string) => g.set(id, (g.get(id) ?? 0) + 1);
const value = (g: GCounter) => [...g.values()].reduce((a, b) => a + b, 0);
function merge(a: GCounter, b: GCounter): GCounter {
  const m: GCounter = new Map(a);
  for (const [k, v] of b) m.set(k, Math.max(m.get(k) ?? 0, v)); // --bug=sum uses (m.get(k) ?? 0) + v
  return m;
}
```

Property: 3 replicas with random increments; merge in all 6 permutations, plus a duplicate merge → `value()` identical every time and equal to the total number of increments. Output on Node v22.22.3, 2026-10-27:

```
merge=max: 1000 trials x 6 merge orders + duplicate merge; failures=0
merge=sum (broken): 1000 trials x 6 merge orders + duplicate merge; failures=1000
```

Replacing max with sum breaks idempotence: the duplicate merge double-counts, so the check fails.

## How to test your understanding here

2. Hands-on: a Node script with `yjs`.
   - Create two `Y.Doc`s, each inserting different text at index 0 of `getText('t')` while "offline".
   - Exchange updates with `Y.encodeStateAsUpdate` / `Y.applyUpdate` in opposite orders. Expect identical `toString()` on both.
   - Bonus: `node lab/gcounter.ts`, a G-Counter with a property check that random merge orders and duplicate merges give the same value (`--bug=sum` breaks it).
