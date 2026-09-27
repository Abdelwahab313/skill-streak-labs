---
lesson: frontend-engineering-L3-01-optimistic-ui-rollback
title: Optimistic UI & rollback
skill: frontend-engineering
track: data-fetching
level: L3
status: verified
version-pin: "React 19.3.0, @tanstack/react-query 5.104.0 (query-core 5.104.0), Node 22.22.3 — npm, 2026-09-27"
question-count: 12
updated: 2026-09-27
---

## frontend-engineering-L3-01-optimistic-ui-rollback-q01

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q01
format: mcq
difficulty: 3
tags: [optimistic-fit, pending-state, payments]
source: https://react.dev/reference/react/useOptimistic
last-verified: 2026-09-27
status: verified
```

### Stem

Your checkout team wants the "Pay $240" button to feel instant; card
authorization p95 is 1.8 s and 2.1% of attempts are declined by the issuer.
Pick how the button behaves between the click and the server's answer.

Constraints: 3 devs, ships this sprint; the order confirmation may appear only
after the card is authorized.

### Options

- A) Show "Paid" at once with `useOptimistic` inside the payment Action; the UI reverts and shows the decline if the Action throws
- B) Disable the button and show "Authorizing…" until the server answers; send one Idempotency-Key per checkout so a double submit charges once
- C) Accept the order at once, authorize the card in a background job, and email the customer to update the card if it is declined
- D) Show "Paid" after a 5-second undo window, then send the charge; clicking Undo inside the window cancels it before anything reaches the issuer

### Answer

B

### Why

An optimistic update renders the hoped-for result before the server decides
and reverts only when the Action ends in failure (react.dev, "What happens
when the Action fails"), so for up to 1.8 s a declined customer sees success. Optimistic UI
fits when the server almost never says no and a brief wrong state is harmless
(a like, a reorder); here the server's answer is uncertain and the constraint
forbids showing an unconfirmed result, so a pending state is the only option
left. The key guards the other risk of a slow button: a second click sends a
second non-idempotent POST.

### Tradeoffs

- A) breaks at an issuer decline (2.1% of attempts) — "Paid" has rendered for up to 1.8 s before the revert, which the confirmation rule forbids.
- B) fits — accept: every customer waits out the 1.8 s p95 on a pending state, and the server stores one key per checkout. Nothing unconfirmed is shown as paid.
- C) wins when the business will hold unauthorized orders and run a decline-recovery flow — here confirmation must wait for authorization.
- D) wins when the only failure is the user changing their mind (send, archive) — an undo window cannot foresee an issuer decline, and "Paid" still shows first.

## frontend-engineering-L3-01-optimistic-ui-rollback-q02

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q02
format: mcq
difficulty: 3
tags: [cache-vs-variables, tanstack-query, use-optimistic]
source: https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates
last-verified: 2026-09-27
status: verified
```

### Stem

Your team adds "quick add" to a task app on TanStack Query v5: the new task
must appear at once in the list, the header badge and the sidebar project
totals. Six components owned by three teams read the `['tasks']` query, and
your change may touch only the `useAddTask` hook.

Constraints: POST p95 400 ms; on failure the task disappears everywhere and a
toast explains why.

### Options

- A) Render the pending task from the mutation's `variables` in the list component while `isPending`, and invalidate `['tasks']` in `onSettled`
- B) Keep a `useOptimistic` list in the list component, seeded from the query data, and add the task inside a transition that awaits the POST
- C) In `onMutate`, cancel `['tasks']` queries, snapshot the cached list and write the new task into it; restore the snapshot in `onError`
- D) Give the mutation a `mutationKey` and have every reader merge the pending tasks from `useMutationState` into the list it renders

### Answer

C

### Why

The TanStack docs split the two recipes on exactly this axis: `variables` is
less code "if you only have one place where the optimistic result should be
shown", while writing the cache "will take care of this for you automatically"
when several places need the update. Every component subscribed to
`['tasks']` re-renders from the one cache entry, so the badge, the sidebar and
the list stay consistent without edits outside the hook, and the rollback in
`onError` removes the task from all of them at once.

### Tradeoffs

- A) wins when the list is the only place the new task shows (the docs' case for `variables`) — here the badge and sidebar keep the old count until the refetch.
- B) wins when the list is fed by server props through React Actions with no client cache — here the `useOptimistic` state lives only in the list, so the badge misses it.
- C) fits — accept: snapshot and rollback code in the hook, plus a cancelled refetch per add. Every reader of `['tasks']` updates with no change to its code.
- D) wins when the readers are few and yours to edit — it avoids cache writes and rollback, but here it means changing six components you do not own.

## frontend-engineering-L3-01-optimistic-ui-rollback-q03

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q03
format: predict-output
difficulty: 4
trap: true
tags: [cancel-queries, refetch-race, tanstack-query]
source: https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates
last-verified: 2026-09-27
status: verified
```

### Stem

A bug report says a newly added todo "blinks out" for a moment and then comes
back. This script replays the report's timeline (focus refetch at t=0, add at
t=10) against the teammate's mutation; what does it print?

### Code

```js
import { QueryClient, QueryObserver, MutationObserver } from '@tanstack/query-core'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let server = ['buy milk']
const getTodos = async () => { const rows = [...server]; await sleep(100); return rows }
const postTodo = async (text) => { await sleep(300); server = [...server, text] }

const client = new QueryClient()
const todos = new QueryObserver(client, { queryKey: ['todos'], queryFn: getTodos })
todos.subscribe(() => {})
await sleep(150)                          // first load done
const start = Date.now()
todos.refetch()                           // focus refetch starts at t=0
await sleep(10)
new MutationObserver(client, {
  mutationFn: postTodo,
  onMutate: async (text, ctx) => {
    const previous = ctx.client.getQueryData(['todos'])
    ctx.client.setQueryData(['todos'], (old) => [...old, text])
    return { previous }
  },
  onError: (err, text, res, ctx) => ctx.client.setQueryData(['todos'], res.previous),
  onSettled: (d, e, v, res, ctx) => ctx.client.invalidateQueries({ queryKey: ['todos'] }),
}).mutate('walk dog')                     // user adds a todo at t=10

for (const t of [50, 150, 500]) {
  await sleep(t - (Date.now() - start))
  console.log(`t=${t}`, JSON.stringify(client.getQueryData(['todos'])))
}
process.exit(0)
```

### Options

- A) `t=50 ["buy milk","walk dog"]` · `t=150 ["buy milk","walk dog"]` · `t=500 ["buy milk","walk dog"]`
- B) `t=50 ["buy milk"]` · `t=150 ["buy milk","walk dog"]` · `t=500 ["buy milk","walk dog"]`
- C) `t=50 ["buy milk","walk dog"]` · `t=150 ["buy milk"]` · `t=500 ["buy milk"]`
- D) `t=50 ["buy milk","walk dog"]` · `t=150 ["buy milk"]` · `t=500 ["buy milk","walk dog"]`

### Answer

D

### Why

The focus refetch read the server at t=0, before the POST, and resolves at
t=100; its result overwrites the optimistic write, so the todo vanishes. The
POST commits at t≈310 and `onSettled` invalidates, so the refetch brings it
back by t=500. The docs' recipe opens `onMutate` with `await
queryClient.cancelQueries(...)` precisely to "cancel any outgoing refetches
(so they don't overwrite our optimistic update)"; with that one line added,
the same run prints both todos at t=150. It works even though `getTodos`
ignores the AbortSignal: the query is cancelled and its result discarded, and
the signal only decides whether the network request itself is aborted.

### Why not

- A) Assumes an optimistic write is safe from a fetch that started earlier; that fetch still lands afterwards and replaces the cache.
- B) Assumes `setQueryData` waits for the in-flight fetch; it writes synchronously, so t=50 already shows both todos.
- C) Forgets `onSettled`: the invalidation refetch after the POST commits restores the todo.

### Verified-output

```
t=50 ["buy milk","walk dog"]
t=150 ["buy milk"]
t=500 ["buy milk","walk dog"]
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64). With
`await ctx.client.cancelQueries({ queryKey: ['todos'] })` as the first line
of `onMutate`, the same run printed `["buy milk","walk dog"]` at all three
points.

## frontend-engineering-L3-01-optimistic-ui-rollback-q04

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q04
format: debug-snippet
difficulty: 4
trap: true
tags: [overlapping-mutations, stale-snapshot, rollback]
source: https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates
last-verified: 2026-09-27
status: verified
```

### Stem

In your inbox app QA deletes row `a`, which the server will reject, then row
`b` 50 ms later, and `b` reappears even though its DELETE succeeds. The
script and its log replay the session; what puts `b` back?

### Code

```js
import { QueryClient, QueryObserver, MutationObserver } from '@tanstack/query-core'

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const t0 = Date.now()
const log = (m) => console.log(`${String(Date.now() - t0).padStart(3)}ms ${m}`)
let server = ['a', 'b', 'c']
const client = new QueryClient()
client.setQueryDefaults(['rows'], { queryFn: async () => { const r = [...server]; await sleep(20); return r } })
client.setQueryData(['rows'], [...server])
new QueryObserver(client, { queryKey: ['rows'], staleTime: Infinity }).subscribe(() => {})

const deleteRow = async (id) => {
  await sleep(id === 'a' ? 300 : 400)
  if (id === 'a') throw new Error('409 Conflict')
  server = server.filter((r) => r !== id)
}
const options = {
  mutationFn: deleteRow,
  onMutate: async (id, ctx) => {
    await ctx.client.cancelQueries({ queryKey: ['rows'] })
    const previous = ctx.client.getQueryData(['rows'])
    ctx.client.setQueryData(['rows'], (old) => old.filter((r) => r !== id))
    log(`onMutate ${id}: previous=${JSON.stringify(previous)}`)
    return { previous }
  },
  onError: (err, id, res, ctx) => {
    ctx.client.setQueryData(['rows'], res.previous)
    log(`onError ${id}: rows=${JSON.stringify(ctx.client.getQueryData(['rows']))}`)
  },
  onSettled: (d, e, id, res, ctx) => ctx.client.invalidateQueries({ queryKey: ['rows'] }),
}
new MutationObserver(client, options).mutate('a').catch(() => {})
await sleep(50)
new MutationObserver(client, options).mutate('b').catch(() => {})
await sleep(750)
log(`rows=${JSON.stringify(client.getQueryData(['rows']))}`)
process.exit(0)
```

```
  1ms onMutate a: previous=["a","b","c"]
 54ms onMutate b: previous=["b","c"]
305ms onError a: rows=["a","b","c"]
805ms rows=["a","c"]
```

### Options

- A) `onError` restores `previous`, a whole-list snapshot taken before b's `onMutate` ran, so rolling back `a` also undoes b's delete
- B) `cancelQueries` cannot stop the refetch because the `queryFn` ignores the AbortSignal, so a stale refetch writes `b` back
- C) `onSettled`'s `invalidateQueries` runs before `onError`, so its refetch returns the server rows, which still hold `b` then
- D) The `filter` in `setQueryData` edits the cached array in place, so `previous` aliases the live list that the restore then writes back

### Answer

A

### Why

Each mutation snapshots the whole list at its own `onMutate`: a's snapshot is
`["a","b","c"]`, taken before b's optimistic delete, so restoring it erases
every optimistic write made after it. The docs' recipe assumes one mutation
at a time; with overlap, roll back only your own change on the current cache
(re-insert `a`). That alone is not enough here: a's `onSettled` still
refetches before b's DELETE commits, and in a rerun with an item-level
rollback `b` came back at 342 ms until b settled. So invalidate only when no
other mutation on the list is pending.

### Why not

- B) Without the signal only the network request keeps running; the query is still cancelled and its result discarded. No refetch was in flight here anyway.
- C) Mutation callbacks run `onError` before `onSettled`; the 305 ms line is logged inside `onError`, before any invalidation.
- D) `Array.prototype.filter` returns a new array, so `previous` is the untouched list; in-place edits bite when a function assigns into `oldData`.

### Verified-output

```
  1ms onMutate a: previous=["a","b","c"]
 54ms onMutate b: previous=["b","c"]
305ms onError a: rows=["a","b","c"]
805ms rows=["a","c"]
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64).

## frontend-engineering-L3-01-optimistic-ui-rollback-q05

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q05
format: what-breaks
difficulty: 4
tags: [overlapping-mutations, mutation-scope, rollback]
source: https://tanstack.com/query/latest/docs/framework/react/guides/mutations
last-verified: 2026-09-27
status: verified
```

### Stem

Your Kanban board moves cards optimistically with the snapshot recipe from the
TanStack docs. Pick the change that stops a failed move from undoing other
moves that are still in flight.

Constraints: triage sessions move about one card per second; PATCH p95 is
600 ms and 0.5% fail with 409; `['board']` is read by the board, the column
counters and the sidebar summary; each PATCH carries an absolute position.

### Scenario

Move A fails with 409 while move B's PATCH is still pending. A's `onError`
restores the snapshot taken in A's `onMutate`, and card B jumps back to its
old column; B's PATCH then succeeds.

### Options

- A) Serialize board PATCHes with `scope: { id: 'board-7' }` and keep the snapshot rollback, so B's request never overlaps A's
- B) Disable dragging while any board PATCH is pending, so a second move cannot start before the first one has settled
- C) In `onError`, move only card A back on the current cache; in `onSettled`, invalidate only if `isMutating` counts this as the last one
- D) Stop writing the cache and render pending moves from `useMutationState` variables over the server board in the board component

### Answer

C

### Why

A rollback that edits the current cache undoes only its own move, so B's
optimistic write survives. The `isMutating` guard matters as much:
`isMutating` counts pending mutations, including the one whose `onSettled`
is running, and a refetch fired while B is pending returns the server's
pre-B board. In the reruns below, `scope` still ran B's `onMutate` at 53 ms
while holding its request until 327 ms, so A's snapshot restore moved B back
anyway; an item-level rollback without the guard brought B back at 342 ms
through A's refetch; with the guard B never moved back.

### Tradeoffs

- A) breaks at A failing while B waits in the scope — B's `onMutate` has already run, so A's snapshot restore still moves card B back.
- B) wins when moves are occasional or PATCH p95 is far below the gap between drags — here drags come every ~1 s against a 600 ms p95.
- C) fits — accept: an inverse-move function per mutation and a pending-count check; server truth refetches only when the burst ends.
- D) wins when the board is the only reader — here the column counters and the sidebar read `['board']` and would show pre-move counts.

### Verified-output

```
--- scope
  2ms onMutate a: snapshot ["a","b","c"]
  3ms DELETE a sent
 53ms onMutate b: snapshot ["b","c"]
306ms onError a: rows ["a","b","c"]
322ms rows ["a","b","c"]
327ms DELETE b sent
342ms rows ["a","b","c"]
481ms rows ["a","b","c"]
802ms rows ["a","c"]
--- itemonly
  2ms onMutate a: snapshot ["a","b","c"]
  3ms DELETE a sent
 53ms onMutate b: snapshot ["b","c"]
 53ms DELETE b sent
305ms onError a: rows ["a","c"]
321ms rows ["a","c"]
342ms rows ["a","b","c"]
479ms rows ["a","c"]
801ms rows ["a","c"]
--- item
  1ms onMutate a: snapshot ["a","b","c"]
  2ms DELETE a sent
 52ms onMutate b: snapshot ["b","c"]
 52ms DELETE b sent
305ms onError a: rows ["a","c"]
322ms rows ["a","c"]
342ms rows ["a","c"]
480ms rows ["a","c"]
801ms rows ["a","c"]
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64); rows stand in for
cards: delete `a` (rejected after 300 ms), then 50 ms later delete `b`
(commits after 400 ms), with an active observer and a 20 ms refetch. `scope`: snapshot
rollback plus `scope: { id: 'rows' }`; `itemonly`: re-insert only the failed
row, invalidate in every `onSettled`; `item`: re-insert only the failed row,
invalidate only when `isMutating({ mutationKey: ['rows'] })` is 1.

## frontend-engineering-L3-01-optimistic-ui-rollback-q06

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q06
format: order-steps
difficulty: 3
tags: [mutation-lifecycle, rollback, tanstack-query]
source: https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates
last-verified: 2026-09-27
status: verified
```

### Stem

A user adds a todo while a focus refetch of `['todos']` is in flight, and the
POST fails with 409. Order what the docs' cache recipe runs, first to last.

### Steps

- A) `mutationFn` sends POST /todos
- B) `onError` writes the snapshot back into `['todos']`
- C) `onMutate` awaits `cancelQueries(['todos'])`, snapshots the list and writes the optimistic todo
- D) `onSettled` calls `invalidateQueries(['todos'])`
- E) The refetched server list replaces the cache

### Answer

C, A, B, D, E

### Why

`onMutate` runs to completion before `mutationFn` starts (reproduced on
query-core 5.104.0: the `onMutate` log precedes the request log), and its
return value is the context
handed to `onError` and `onSettled`, which is how the rollback finds its
snapshot. `onError` runs before `onSettled`, so the snapshot is restored
first and the invalidation then replaces it with server truth; `onSettled`
runs on success and failure alike, which is why the recipe invalidates there
rather than in `onSuccess`.

## frontend-engineering-L3-01-optimistic-ui-rollback-q07

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q07
format: cloze-config
difficulty: 3
tags: [mutation-scope, out-of-order, tanstack-query]
source: https://tanstack.com/query/latest/docs/framework/react/guides/mutations
last-verified: 2026-09-27
status: verified
```

### Stem

Your API applies `PATCH /cards/42` edits in arrival order, and two quick
renames of card 42 sometimes land out of order, leaving the older title. Fill
the `useMutation` option that holds the second rename's request until the
first settles, while renames of other cards still run in parallel.

### Config

```ts
import { perCard } from './mutation-options' // builds this option's value for one card

const renameCard = useMutation({
  mutationKey: ['renameCard'],
  mutationFn: (v: { id: number; title: string }) => patchCard(v.id, { title: v.title }),
  ____: perCard(cardId),
})
```

### Answer

`scope`

### Why

TanStack runs mutations in parallel by default, even repeated calls to the
same `mutate`. Here `perCard(cardId)` returns ``{ id: `card-${cardId}` }``,
and all mutations with the same `scope.id` run in serial: a later
one starts in `isPaused: true` until the one ahead of it settles, so the
second PATCH cannot overtake the first. Scope orders the requests, not the
optimistic writes: `onMutate` still runs immediately, before the paused
request (reproduced on query-core 5.104.0).

## frontend-engineering-L3-01-optimistic-ui-rollback-q08

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q08
format: what-breaks
difficulty: 4
tags: [idempotency, mutation-retry, duplicate-writes]
source: https://developer.mozilla.org/en-US/docs/Glossary/Idempotent
last-verified: 2026-09-27
status: verified
```

### Stem

Your team set `retry: 3` on the add-comment mutation because 4% of mobile
POSTs time out at 10 s; server logs now show 0.6% of comments stored twice.
Pick the fix.

Constraints: the comments API is public, so its routes are frozen this
quarter, but new optional headers can ship; identical bodies are legitimate
(two "+1" replies).

### Scenario

A POST reaches the server and commits, the response is lost, the client
times out at 10 s, and the retry POSTs the same comment again.

### Options

- A) Mint one Idempotency-Key per submitted comment in the mutation variables; the server stores key → response for 24 h and replays it
- B) Set retry back to 0 and show an inline Retry button on the failed comment, so the user decides when to send it again
- C) Switch to PUT /comments/{id} with a client-generated UUID so the server upserts, and keep `retry: 3` on the mutation
- D) Have the server reject a comment when the same author posted the same body to the same thread within the last 10 seconds

### Answer

A

### Why

POST is not idempotent — each identical request can add another row (MDN) —
and a timeout tells the client nothing about whether the first attempt
committed. A retry re-runs `mutationFn` with the same variables, so a key
minted at submit time is identical on every attempt and the server can
recognise the repeat and replay the stored response. In the rerun below the
plain POST stored the comment twice; with the key, once.

### Tradeoffs

- A) fits — accept: a server key store with 24 h retention, and the key minted per submit, not per attempt. The retry gets the first response back.
- B) breaks at the user's manual Retry after a timeout that already committed — it is the same non-idempotent POST, sent by hand.
- C) wins when you can change the API's routes — PUT is idempotent by definition, but the public route set is frozen this quarter.
- D) wins when the action has a natural unique key (one like per user and post) — comment bodies are not one, so two deliberate "+1" replies collide.

### Verified-output

```
--- plain POST
attempts=2 rows=[{"id":1,"body":"LGTM"},{"id":2,"body":"LGTM"}]
--- Idempotency-Key
attempts=2 rows=[{"id":1,"body":"LGTM"}]
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64); a
`MutationObserver` with `retry: 3` against an in-process server that commits,
then loses the first response.

## frontend-engineering-L3-01-optimistic-ui-rollback-q09

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q09
format: debug-snippet
difficulty: 3
tags: [use-optimistic, transitions, react-19]
source: https://react.dev/reference/react/useOptimistic
last-verified: 2026-09-27
status: verified
```

### Stem

A PR adds instant feedback to the like button, but QA says the heart still
fills only when the server answers, 800 ms after the click. What is the fix?

### Code

```jsx
function LikeButton() {
  const [liked, setLiked] = useState(false)
  const [optimisticLiked, setOptimisticLiked] = useOptimistic(liked)
  async function handleClick() {
    setOptimisticLiked(true)
    await likePost()
    setLiked(true)
  }
  return <button onClick={handleClick}>{optimisticLiked ? 'Liked' : 'Like'}</button>
}
```

### Options

- A) Pass a reducer to `useOptimistic`; with a plain value React treats each set as a one-off replacement and drops it after the render
- B) Run the handler as `startTransition(handleClick)`, so `setOptimisticLiked` runs inside an Action and holds until the Transition ends
- C) Wrap the button in `<Suspense>`, so React keeps showing the optimistic value while the `likePost` request is still pending on the network
- D) Wrap the setter as `flushSync(() => setOptimisticLiked(true))`, so React commits the optimistic value before `likePost` starts

### Answer

B

### Why

react.dev: "The `set` function must be called inside an Action"; outside
one, "the optimistic state will briefly appear and then immediately revert
back to the original value", because no Transition holds it. Optimistic
state lives exactly as long as a pending Transition, and a plain click
handler has none; React says so in the console (below). With `onClick={() => startTransition(handleClick)}`
the same test printed `Liked` right after the click and no error.

### Why not

- A) The reducer is optional; without one, the value passed to the setter is the optimistic state.
- C) Suspense only matters if the new value suspends; the missing piece is an Action, not a boundary.
- D) Treats it as a batching problem; `flushSync` forces a synchronous commit but still no Action, so the same rerun printed `Like` after the click and the same error.

### Verified-output

```
after click:    Like
after response: Liked
console.error: An optimistic state update occurred outside a transition or action. To fix, move the update to an action, or wrap with startTransition.
```

React 19.3.0, react-dom 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2,
jsdom 30.1.1, Node v22.22.3; `likePost` resolves after 50 ms. The
`startTransition` and `flushSync` variants quoted above ran in the same
environment.

## frontend-engineering-L3-01-optimistic-ui-rollback-q10

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q10
format: mcq
difficulty: 3
tags: [use-optimistic, automatic-revert, react-19]
source: https://react.dev/reference/react/useOptimistic
last-verified: 2026-09-27
status: verified
```

### Stem

Your team adds a message composer to a React 19 app with no data-fetching
library; the thread gets `messages` as a prop, which the parent updates when
the server acknowledges a send (p95 900 ms) and whenever a WebSocket delivers
another participant's message. The bubble must appear at once, and on failure
it must vanish with the text returned to the composer.

Constraints: one dev, two days; only the thread component shows messages;
other participants' messages keep arriving while a send is pending.

### Options

- A) Mirror `messages` into local state with an effect and append the bubble before the fetch; the catch removes it and refills the composer
- B) Adopt TanStack Query: `onMutate` writes the bubble into the cache, and `onError` restores the snapshot and refills the composer
- C) Await the acknowledgement before rendering the bubble, with a spinner on Send; on failure the text simply stays in the composer
- D) Call `useOptimistic(messages, reducer)`, add the bubble in the send Action; on failure it drops out and the catch refills the composer

### Answer

D

### Why

`useOptimistic` layers the reducer's result over `messages` only while the
Action is pending. When a pushed message changes the prop mid-send, "React
re-runs your reducer with the new `items`", so the bubble stays on top of the
latest thread; on failure "the Transition still ends, and React renders with
whatever `value` currently is", so the bubble drops out with no rollback code
(react.dev). A copy of the prop in local state has neither property: in the
rerun below the effect-mirrored copy lost the pending bubble when a message
arrived at t=30.

### Tradeoffs

- A) breaks at a WebSocket message arriving mid-send — the effect resets local state to the new prop, and the pending bubble vanishes until the ack.
- B) wins when other components (unread badge, thread list) must see the pending message — here one component shows it, and adopting a library does not fit two days.
- C) wins when sends are fast enough that no pending state shows (p95 well under 100 ms) — here the bubble would trail the click by 900 ms.
- D) fits — accept: the update must run inside an Action or `startTransition`, and the pending bubble exists only in this component.

### Verified-output

```
OptimisticThread  t=0   Ana: hi | me: ok? (sending)
OptimisticThread  t=30  Ana: hi | Bo: yo | me: ok? (sending)
OptimisticThread  t=150 Ana: hi | Bo: yo | me: ok?
EffectCopyThread  t=0   Ana: hi | me: ok? (sending)
EffectCopyThread  t=30  Ana: hi | Bo: yo
EffectCopyThread  t=150 Ana: hi | Bo: yo | me: ok?
```

React 19.3.0, react-dom 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2,
jsdom 30.1.1, Node v22.22.3. A parent holds `messages`; the send acks after
100 ms and a pushed message lands at t=30. `OptimisticThread` uses
`useOptimistic(messages, reducer)` inside `startTransition`;
`EffectCopyThread` uses `useState(messages)` plus
`useEffect(() => setShown(messages), [messages])`.

## frontend-engineering-L3-01-optimistic-ui-rollback-q11

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q11
format: what-breaks
difficulty: 4
tags: [offline-queue, persisted-mutations, background-sync]
source: https://tanstack.com/query/latest/docs/framework/react/guides/mutations
last-verified: 2026-09-27
status: verified
```

### Stem

Your field-service PWA runs on company iPads in Safari, and technicians edit
work orders in basements with no signal for up to 20 minutes, often closing
the app before they reconnect. Pick the offline strategy.

Constraints: every offline edit must reach the server; TanStack Query v5
already in use; edits are optimistic.

### Scenario

A technician saves 6 work orders offline, the OS kills the tab, and the app
is reopened after signal returns.

### Options

- A) Rely on the default `networkMode: 'online'`: offline mutations pause in memory and resume by themselves once the device reconnects
- B) Register a service worker and replay the queued PATCH requests with the Background Synchronization API when connectivity returns
- C) Persist paused mutations with the query persister, register each mutationFn through `setMutationDefaults`, and resume them on restore
- D) Block edits while offline behind a read-only banner, and have technicians re-enter their changes from notes once the app is back online

### Answer

C

### Why

Offline mutations pause and resume in the same session, but the queue is the
in-memory MutationCache: a fresh client after a tab kill starts empty. Persisting
the cache keeps the paused mutations, and the TanStack docs require default
mutation functions for them because functions cannot be serialized to
storage. In the rerun below, a persisted mutation restored without
`setMutationDefaults` failed with `No mutationFn found`; with it, it
succeeded.

### Tradeoffs

- A) breaks at the tab kill — paused mutations live in the in-memory MutationCache, so the 6 edits are gone when the app reopens.
- B) wins when the fleet runs Chromium — MDN's compatibility data lists Background Sync as unsupported in Safari and Firefox.
- C) fits — accept: every offline mutation needs a `mutationKey`, a serializable payload and a default function registered before restore.
- D) wins when offline edits are rare enough to redo by hand — here 20-minute offline stretches are part of every basement job.

### Verified-output

```
--- memory
offline: status=pending isPaused=true
restored mutations: 0
--- inline
offline: status=pending isPaused=true
restored mutations: 1
after resume: status=error data=undefined error=No mutationFn found
--- defaults
offline: status=pending isPaused=true
restored mutations: 1
after resume: status=success data=saved 42 error=undefined
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64);
`onlineManager.setOnline(false)`, `dehydrate` to JSON, a new `QueryClient`,
`hydrate`, then `resumePausedMutations()`. `memory`: nothing persisted, the
new client starts empty; `inline`: persisted, `mutationFn` passed only to the
observer; `defaults`: persisted, `mutationFn` registered with
`setMutationDefaults` on both clients. Safari support checked in
mdn/browser-compat-data `api/SyncManager.json` (`safari: version_added:
false`, `safari_ios: mirror`), 2026-09-27.

## frontend-engineering-L3-01-optimistic-ui-rollback-q12

```yaml
id: frontend-engineering-L3-01-optimistic-ui-rollback-q12
format: mcq
difficulty: 3
tags: [reconcile-response, temp-id, tanstack-query]
source: https://tanstack.com/query/latest/docs/framework/react/guides/updates-from-mutation-responses
last-verified: 2026-09-27
status: verified
```

### Stem

Your personal task app adds tasks optimistically under a temp id, and users
often rename a task a few seconds after adding it. POST /tasks returns the
created task with its server id, and the `['tasks']` query is a 1.2 MB array
of 4,000 rows.

Constraints: only the owner edits a list; POST p95 300 ms; most users are on
metered mobile data.

### Options

- A) Invalidate `['tasks']` in `onSettled` after every add, so the full list refetches and brings back the server id and fields
- B) In `onSuccess`, swap the temp row for the task the POST returned via `setQueryData`; drop the temp row in `onError`
- C) Keep the optimistic row as written and skip reconciliation, since the title the user typed is already the right one
- D) Poll the list with `refetchInterval: 5000`, so the cache converges on server state within seconds of any add

### Answer

B

### Why

The cache holds whatever was last written to it, so the temp id stays until
something replaces it. The TanStack docs' answer when a mutation returns the
updated object is to write it with `setQueryData` and skip the refetch; here
that swaps one row instead of pulling 1.2 MB, and it is safe because no one
else changes the list. In the rerun below, the unreconciled row sent
`PATCH /tasks/tmp-1` and got a 404; the swapped row got a 200.

### Tradeoffs

- A) wins when the server changes other rows on an add (re-ranking, counters) — here every add re-downloads 1.2 MB to learn one id.
- B) fits — accept: server-side changes to other rows stay invisible until the next refetch, and a rename in the first ~300 ms still targets the temp id.
- C) breaks at the first rename of the new task — `PATCH /tasks/tmp-1` returns 404, because nothing ever replaced the temp id.
- D) wins when several people edit the same list and must see each other's changes — here one owner, and each poll re-downloads 1.2 MB.

### Verified-output

```
--- no reconcile
cached id=tmp-1 -> PATCH /tasks/tmp-1: 404
--- reconcile onSuccess
cached id=2 -> PATCH /tasks/2: 200
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64); in-process
server that assigns ids and 404s unknown ones.
