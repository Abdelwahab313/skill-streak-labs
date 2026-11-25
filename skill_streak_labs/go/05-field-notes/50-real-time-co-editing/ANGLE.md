# Real-Time Co-Editing: OT and CRDTs: Go angle

Shared notes: [NOTES.md](NOTES.md)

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

## How to test your understanding here

2. Hands-on: a Node script with `yjs`.
   - Create two `Y.Doc`s, each inserting different text at index 0 of `getText('t')` while "offline".
   - Exchange updates with `Y.encodeStateAsUpdate` / `Y.applyUpdate` in opposite orders. Expect identical `toString()` on both.
   - Bonus in Go: a G-Counter with a property test that random merge orders and duplicate merges give the same value.
