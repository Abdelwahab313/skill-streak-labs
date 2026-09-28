---
lesson: frontend-engineering-L4-02-cache-consistency
title: Client cache consistency
skill: frontend-engineering
track: data-fetching
level: L4
status: verified
version-pin: "@tanstack/query-core 5.104.0, Node v22.22.3 (code items); Chromium 153.0.8010.12 via Playwright 1.63.0 (browser items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L4-02-cache-consistency-q01

```yaml
id: frontend-engineering-L4-02-cache-consistency-q01
format: mcq
difficulty: 4
tags: [etag, conditional-requests, stale-time]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/ETag
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

Your catalog editor keeps a 1.2 MB `['catalog']` query on TanStack Query
defaults, and every tab switch re-downloads it through the focus refetch,
although the list changes a few times a day. Pick the change.

Constraints: changes come from other editors and must show the next time a
tab is focused; most editors are on metered mobile data; you own the API.

### Options

- A) Set `staleTime: 5 * 60 * 1000` on the query so focus refetches run at most every five minutes
- B) Send the list with `Cache-Control: no-cache` and an `ETag`, keep the default `staleTime`, and let each refetch revalidate
- C) Set `refetchOnWindowFocus: false` and rely on invalidation from this client's own mutations
- D) Send the list with `Cache-Control: max-age=600` so the browser answers refetches from its cache for ten minutes

### Answer

B

### Why

`no-cache` lets the browser store the response but requires it "to be
validated with the origin server before each reuse" (MDN, Cache-Control); the
stale refetch then carries `If-None-Match`, and when the tag matches "the
server sends back a 304 Not Modified status, without a body" (MDN, ETag). The
focus refetch stays a refetch, so another editor's change lands on the next
focus, while an unchanged list costs a round trip instead of 1.2 MB.

### Tradeoffs

- A) wins when a five-minute lag behind other editors is acceptable — here a change must show on the next focus, and within the window a focus shows the old list.
- B) fits — accept: a round trip per focus and an ETag computed per response on the server. Unchanged lists come back as a bodiless 304.
- C) wins when every change originates in this client — here other editors change the catalog, so the tab would show their edits only after a reload.
- D) breaks at the first refetch after another editor's change — the browser serves the cached body until `max-age` expires, so even an invalidation shows the old list (reproduced in q03).

## frontend-engineering-L4-02-cache-consistency-q02

```yaml
id: frontend-engineering-L4-02-cache-consistency-q02
format: predict-output
difficulty: 4
trap: true
tags: [stale-time, gc-time, cache-lifetime]
source: https://tanstack.com/query/latest/docs/framework/react/guides/caching
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate set `staleTime: 10_000` so the profile card would "stay in the
cache for ten seconds" between screens, and `gcTime: 500` to keep memory low.
The script mounts the query, unmounts it, waits 700 ms and mounts it again;
what does it print for the second mount?

Constraints: plain `QueryObserver`s from query-core, no framework adapter; the
second observer's first result is read with `getCurrentResult()` before
`subscribe`, and an observer starts its fetch when its first listener
subscribes.

### Code

```js
import { QueryClient, QueryObserver } from '@tanstack/query-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let fetches = 0
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 10_000, gcTime: 500 } } })
const opts = { queryKey: ['profile'], queryFn: async () => { fetches++; await sleep(20); return { name: 'ana', v: fetches } } }
const un1 = new QueryObserver(client, opts).subscribe(() => {})
await sleep(100)
console.log(`mount 1: fetches=${fetches} data=${JSON.stringify(client.getQueryData(['profile']))}`)
un1()
await sleep(700)
console.log(`after 700ms unmounted: cached=${JSON.stringify(client.getQueryData(['profile']))}`)
const obs2 = new QueryObserver(client, opts)
const first = obs2.getCurrentResult()
obs2.subscribe(() => {})
console.log(`mount 2 first render: status=${first.status} data=${JSON.stringify(first.data)} fetching=${first.isFetching}`)
await sleep(100)
console.log(`mount 2 settled: fetches=${fetches} data=${JSON.stringify(client.getQueryData(['profile']))}`)
process.exit(0)
```

### Options

- A) `cached={"name":"ana","v":1}` · first render `status=success data={"name":"ana","v":1} fetching=false` · settled `fetches=1`
- B) `cached={"name":"ana","v":1}` · first render `status=success data={"name":"ana","v":1} fetching=true` · settled `fetches=2`
- C) `cached=undefined` · first render `status=pending data=undefined fetching=false` · settled `fetches=2`
- D) `cached=undefined` · first render `status=pending data=undefined fetching=true` · settled `fetches=2`

### Answer

C

### Why

`staleTime` decides whether cached data is fresh; `gcTime` decides whether
it exists. Once the last observer unsubscribes "a garbage collection timeout
is set using gcTime to delete and garbage collect the query" (TanStack,
caching), so at 700 ms the entry is gone and the second mount starts from
`pending` with no data, and it fetches even though the data would still have
been fresh for nine more seconds. The fetch starts on `subscribe`, which is
why the result read before subscribing shows `fetching=false`.

### Why not

- A) Assumes `staleTime` keeps the entry alive; it only suppresses refetches while the entry exists.
- B) Assumes the entry survived and was merely stale; with `gcTime: 500` it was deleted at about 600 ms.
- D) Assumes the fetch starts when the observer is created; it starts on `subscribe`, after the first result is read.

### Verified-output

```
mount 1: fetches=1 data={"name":"ana","v":1}
after 700ms unmounted: cached=undefined
mount 2 first render: status=pending data=undefined fetching=false
mount 2 settled: fetches=2 data={"name":"ana","v":2}
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64).

## frontend-engineering-L4-02-cache-consistency-q03

```yaml
id: frontend-engineering-L4-02-cache-consistency-q03
format: debug-snippet
difficulty: 5
trap: true
tags: [http-cache, invalidation, cache-control]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

After a user renames a document, `onSuccess` invalidates `['doc', id]`, the
refetch fires, and the title still reads the old value for about a minute;
the API's response headers and the Chromium run are below. What is the
defect?

### Code

```js
// API response for GET /api/doc
res.setHeader('Cache-Control', 'max-age=60')
res.setHeader('ETag', etag)
res.setHeader('Content-Type', 'application/json')

// client
const doc = new QueryObserver(client, { queryKey: ['doc', id], queryFn: () => fetch(`/api/doc?id=${id}`).then((r) => r.json()) })
await renameDoc(id, 'Q4 plan')                       // PUT committed
await client.invalidateQueries({ queryKey: ['doc', id] })
```

```
Cache-Control: max-age   before=Q3 plan after invalidate=Q3 plan origin requests after 2 invalidations=1
```

### Options

- A) The browser's HTTP cache answers the refetch for 60 s under `max-age=60`; serve the API with `no-cache` and the ETag so refetches revalidate
- B) `invalidateQueries` only marks the query stale; it refetches queries with mounted observers, so `refetchQueries` is needed here
- C) Structural sharing compared the refetched body with the cached one and kept the old data because the `id` field was unchanged
- D) `fetch` coalesces identical in-flight URLs, so the refetch reused the first request; add a timestamp query parameter to each refetch

### Answer

A

### Why

The query cache sits on top of the browser's HTTP cache. With `max-age=60`
the refetch never reaches the origin: one request in two invalidations, and
the old body comes back as a fresh-looking success. `no-cache` "allows caches
to store a response but requires them to revalidate it before reuse" (MDN), so
the refetch sends `If-None-Match`, the changed body returns 200 and the
unchanged one returns a bodiless 304; in the rerun below the same
invalidation then showed the new title.

### Why not

- B) The observer is subscribed, so the invalidation did refetch; the request was answered by the HTTP cache, not skipped.
- C) Structural sharing keeps references when the new data is equal; the new data was equal because the cache served the old body.
- D) `fetch` does not coalesce requests, and a timestamp parameter defeats the ETag revalidation and stores one entry per refetch; the header fix keeps the body reusable on 304.

### Verified-output

```
Cache-Control: max-age   before=Q3 plan after invalidate=Q3 plan origin requests after 2 invalidations=1
Cache-Control: no-cache  before=Q3 plan after invalidate=Q4 plan origin requests after 2 invalidations=3
```

Chromium 153.0.8010.12 via Playwright 1.63.0 against a Node v22.22.3 server;
@tanstack/query-core 5.104.0 bundled with esbuild 0.28.2. The server changes
the title between the first fetch and the first invalidation; the second
invalidation of the `no-cache` variant returned 304.

## frontend-engineering-L4-02-cache-consistency-q04

```yaml
id: frontend-engineering-L4-02-cache-consistency-q04
format: cloze-config
difficulty: 4
tags: [persisted-cache, cache-busting, deploys]
source: https://tanstack.com/query/latest/docs/framework/react/plugins/persistQueryClient
last-verified: 2026-09-28
status: verified
```

### Stem

Release 4.2 renamed `profile.displayName` to `profile.name`, and users whose
persisted cache was restored crashed on first paint until they cleared site
data. Fill the option that makes the persister discard a cache written by an
older build.

### Config

```ts
persistQueryClient({
  queryClient,
  persister: createSyncStoragePersister({ storage: window.localStorage }),
  maxAge: 1000 * 60 * 60 * 24,
  ____: __BUILD_HASH__,
})
```

### Answer

`buster`

### Why

A persisted cache outlives the code that wrote it. The persister accepts "a
buster string option. If the cache that is found does not also have that
buster string, it will be discarded" (TanStack, persistQueryClient), so a
build hash as the buster makes every deploy that changes data shapes start
from an empty cache. `maxAge` only expires by time and would keep serving
the old shape for a day.

## frontend-engineering-L4-02-cache-consistency-q05

```yaml
id: frontend-engineering-L4-02-cache-consistency-q05
format: what-breaks
difficulty: 4
tags: [list-detail, select, single-source]
source: https://tanstack.com/query/latest/docs/framework/react/guides/render-optimizations
last-verified: 2026-09-28
status: verified
```

### Stem

Your triage board keeps `['tasks']` (full rows) and `['task', id]` (the same
row from `/tasks/:id`); after an inline rename that writes the list with
`setQueryData`, opening the task's drawer shows the old title until its
refetch lands. Pick the change.

Constraints: list rows carry every field the drawer shows; `/tasks/:id` has a
p95 of 900 ms; every drawer open that fetches `/tasks/:id` counts against a
limit of 60 requests per minute per user, and triage opens up to 80 drawers a
minute; `staleTime` stays at the default.

### Scenario

The rename updates the list entry; the drawer's own entry keeps its copy of
the row and refetches on mount, so the first 900 ms show the old title.

### Options

- A) In the rename's `onSuccess`, invalidate `['task', id]` as well as writing the list entry
- B) Write the new title into both entries with `setQueriesData` and a predicate over `['tasks']` and `['task', id]`
- C) Set `staleTime: Infinity` on `['task', id]` so the drawer never refetches its copy
- D) Drop the detail query; the drawer reads `['tasks']` with `select: (rows) => rows.find((r) => r.id === id)`

### Answer

D

### Why

Two cache entries for one row are two sources of truth, and every write must
reach both. Reading the drawer from the list entry through `select` leaves one
entry, so the rename's single write is what the drawer renders, and the
drawer no longer fetches at all; `select` also re-renders the drawer only when
its own row changes (TanStack, render optimizations). The rate-limited
endpoint drops out of the triage path entirely.

### Tradeoffs

- A) wins when the drawer needs fields the list does not carry — here it does not, and the drawer still shows the stale copy for the 900 ms until the invalidation's refetch lands.
- B) wins when the detail must keep its own endpoint — here each drawer open still refetches its stale entry on mount, and 80 opens a minute exceed the 60-per-minute limit.
- C) breaks at any change outside this client — the copy is never refreshed, so another user's edit never reaches the drawer.
- D) fits — accept: the drawer depends on the list being loaded, so a deep link to one task loads the whole list first, and rows must carry the drawer's fields.

## frontend-engineering-L4-02-cache-consistency-q06

```yaml
id: frontend-engineering-L4-02-cache-consistency-q06
format: order-steps
difficulty: 4
tags: [invalidation, structural-sharing, refetch]
source: https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation
last-verified: 2026-09-28
status: verified
```

### Stem

A todo is added, the mutation's `onSuccess` invalidates the `['todos']`
prefix, and the cache holds `['todos']` (rendered) and `['todos', { page: 2 }]`
(no observer). Order what happens, first to last.

### Steps

- A) `invalidateQueries({ queryKey: ['todos'] })` runs
- B) Both entries are marked stale, overriding their `staleTime`
- C) `['todos']` refetches in the background because it has an observer
- D) The refetched list is structurally compared; unchanged rows keep their references
- E) Components reading `['todos']` re-render for the changed rows
- F) `['todos', { page: 2 }]` refetches when its next observer mounts

### Answer

A, B, C, D, E, F

### Why

Invalidation does two things: the matching queries are "marked as stale.
This stale state overrides any staleTime configurations", and a query
"currently being rendered via useQuery or related hooks" is "refetched in
the background" (TanStack). The prefix matches both keys, but only the
rendered one refetches now; the page-2 entry stays stale until an observer
mounts. The refetched data passes through structural sharing before
observers are notified, which is why unchanged rows do not re-render.

## frontend-engineering-L4-02-cache-consistency-q07

```yaml
id: frontend-engineering-L4-02-cache-consistency-q07
format: what-breaks
difficulty: 4
tags: [persisted-cache, logout, shared-device]
source: https://tanstack.com/query/latest/docs/framework/react/plugins/persistQueryClient
last-verified: 2026-09-28
status: verified
```

### Stem

Your field app persists its query cache to `localStorage` so it opens
offline with the last data, and the tablets are shared between shifts. Pick
the logout change.

Constraints: the app must still open offline for the logged-in user; a
logged-out user's rows must not be readable from storage afterwards; the
persister is `createSyncStoragePersister`.

### Scenario

A technician logs out; the next technician logs in on the same tablet and the
first paint shows the previous user's work orders, restored from the
persisted cache.

### Options

- A) Call `queryClient.clear()` and the persister's `removeClient()` on logout, before the login screen
- B) Put the user id in every query key so the next user's keys never match the restored entries
- C) Set the persister's `maxAge` to five minutes so a restored cache from a previous shift is discarded
- D) Turn persistence off and keep the cache in memory, so a logout always starts from an empty cache

### Answer

A

### Why

The restored cache is whatever the persister last wrote, and the persister
removes it only when the data is "expired (see maxAge)", "busted (see
buster)", errored or empty (TanStack). Clearing the client empties memory;
`removeClient()` deletes the stored copy, so nothing of the previous user
remains on disk, and the next login persists its own cache for offline
starts.

### Tradeoffs

- A) fits — accept: the next user starts cold after login, and the logout path must run the removal before navigation.
- B) wins when several accounts alternate on one personal device and each should keep its cache — here the previous user's rows stay in `localStorage` under their id, readable by anyone with the tablet.
- C) breaks at a handover inside the five-minute window — the previous shift's cache is restored, and it also sits in storage until the next restore attempt discards it.
- D) wins when offline start is not required — here the app must open offline, which only a persisted cache provides.

## frontend-engineering-L4-02-cache-consistency-q08

```yaml
id: frontend-engineering-L4-02-cache-consistency-q08
format: predict-output
difficulty: 4
tags: [structural-sharing, referential-identity, memoization]
source: https://tanstack.com/query/latest/docs/framework/react/guides/render-optimizations
last-verified: 2026-09-28
status: verified
```

### Stem

Your table memoizes per-row derived values on the row object's identity, and
a reviewer asks whether a refetch that returns the same JSON, and then one
that changes one row, would invalidate them. What does the script print?

### Code

```js
import { QueryClient, QueryObserver } from '@tanstack/query-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const client = new QueryClient()
let body = { rows: [{ id: 1, title: 'a' }, { id: 2, title: 'b' }], meta: { page: 1 } }
const obs = new QueryObserver(client, { queryKey: ['rows'], queryFn: async () => JSON.parse(JSON.stringify(body)) })
let last
obs.subscribe((r) => { last = r })
await sleep(50)
const before = last.data
await obs.refetch(); await sleep(20)
console.log(`refetch, same JSON: data===prev ${last.data === before} rows===prev ${last.data.rows === before.rows}`)
body = { rows: [{ id: 1, title: 'a' }, { id: 2, title: 'B' }], meta: { page: 1 } }
await obs.refetch(); await sleep(20)
console.log(`refetch, row 2 changed: data===prev ${last.data === before} rows[0]===prev ${last.data.rows[0] === before.rows[0]} rows[1]===prev ${last.data.rows[1] === before.rows[1]} meta===prev ${last.data.meta === before.meta}`)
process.exit(0)
```

### Options

- A) same JSON: `data===prev true rows===prev true` · row 2 changed: `data===prev false rows[0]===prev false rows[1]===prev false meta===prev false`
- B) same JSON: `data===prev false rows===prev false` · row 2 changed: `data===prev false rows[0]===prev false rows[1]===prev false meta===prev false`
- C) same JSON: `data===prev true rows===prev true` · row 2 changed: `data===prev false rows[0]===prev true rows[1]===prev false meta===prev true`
- D) same JSON: `data===prev true rows===prev true` · row 2 changed: `data===prev true rows[0]===prev true rows[1]===prev false meta===prev true`

### Answer

C

### Why

Structural sharing keeps "the original reference if nothing changed in the
data. If a subset changed, React Query will keep the unchanged parts and only
replace the changed parts" (TanStack). A refetch with equal JSON therefore
hands back the very same `data` object, and a one-row change replaces that
row, the `rows` array and the root, while row 1 and `meta` keep their
identity, so per-row memoization survives for every row that did not change.

### Why not

- A) Assumes any change replaces the whole tree; sharing is applied per subtree.
- B) Assumes a new response body always means new references; equal JSON is detected and the old references are kept.
- D) Assumes the root is patched in place; the root must change identity so that observers can detect the update.

### Verified-output

```
refetch, same JSON: data===prev true rows===prev true
refetch, row 2 changed: data===prev false rows[0]===prev true rows[1]===prev false meta===prev true
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64).

## frontend-engineering-L4-02-cache-consistency-q09

```yaml
id: frontend-engineering-L4-02-cache-consistency-q09
format: mcq
difficulty: 4
tags: [lost-update, if-match, optimistic-concurrency]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/If-Match
last-verified: 2026-09-28
status: verified
```

### Stem

Two account managers edit the same customer in two tabs; the second save
silently overwrites the first one's phone change, because `PUT /customers/:id`
replaces the whole record. Pick the fix.

Constraints: edits take minutes; 2,000 editors work concurrently; no lock
service exists; you own the API; an edit must never be lost without the
editor knowing.

### Options

- A) Lock the record when the form opens, with a ten-minute lock expiry, and refuse other editors until it is released
- B) Refetch the record right before the PUT, compare it with the loaded copy, and abort the save if anything changed
- C) Switch the form to `PATCH` with only the changed fields, so two saves touching different fields both apply
- D) Send `If-Match` with the record's ETag on the PUT; on 412, reload the record and show the editor the conflict

### Answer

D

### Why

`If-Match` "can be used to prevent the lost update problem" (MDN): the server
applies the PUT only if the stored ETag still matches the one the editor
loaded, and answers 412 Precondition Failed otherwise. The check happens on
the server, in the same step as the write, so there is no window between
"looks unchanged" and "written"; the client's job is to handle the 412.

### Tradeoffs

- A) wins when editors are few and edits are long and exclusive — with 2,000 editors, tabs left open lock others out for ten minutes, and an edit that outlives the expiry is back in the race.
- B) breaks at the window between the comparison and the PUT — a save that lands in between is overwritten exactly as today.
- C) wins when concurrent edits touch disjoint fields — here two editors change the phone, and the later PATCH still overwrites the earlier one silently.
- D) fits — accept: an ETag per record on the server, a conflict screen on the client, and one extra round trip for the editor who loses the race.

## frontend-engineering-L4-02-cache-consistency-q10

```yaml
id: frontend-engineering-L4-02-cache-consistency-q10
format: what-breaks
difficulty: 4
tags: [query-matching, prefix-invalidation, filters]
source: https://tanstack.com/query/latest/docs/framework/react/guides/query-invalidation
last-verified: 2026-09-28
status: verified
```

### Stem

Your task list is keyed `['tasks', { status }]` for six status filters, all
cached, and the server does the filtering. Pick how the add-task mutation
keeps every filter list correct.

Constraints: a new task can belong to any filter; the cache holds about 40
other queries; the filter logic lives only on the server.

### Scenario

The mutation invalidates the filter the user is looking at; switching to
another cached filter shows a list without the new task.

### Options

- A) Write the new task into every `['tasks', …]` entry with `setQueriesData`, applying the filter on the client
- B) Invalidate `['tasks', { status }]` for the current filter with `exact: true`, then refetch it
- C) Invalidate the `['tasks']` prefix so every cached filter list is marked stale
- D) Call `refetchQueries()` with no filter after the mutation so the whole cache refreshes

### Answer

C

### Why

`invalidateQueries` matches "by their prefix", so the `['tasks']` prefix
covers all six filter entries (TanStack). The one on screen refetches at
once; the others are stale and refetch when their observer mounts, which is
exactly when the user switches filter. The server's filtering decides which
lists the task appears in, so nothing is computed twice.

### Tradeoffs

- A) wins when the filter logic is available on the client — here it lives only on the server, so the client cannot decide which lists the task belongs in.
- B) breaks at the filter switch — the other five entries are untouched and fresh by their own `staleTime`, so they render without the new task.
- C) fits — accept: one refetch now and up to five more as the user visits the other filters.
- D) wins when the cache is a handful of queries — here about 40 unrelated queries refetch after every added task.

## frontend-engineering-L4-02-cache-consistency-q11

```yaml
id: frontend-engineering-L4-02-cache-consistency-q11
format: debug-snippet
difficulty: 4
tags: [disabled-queries, invalidation, manual-refetch]
source: https://tanstack.com/query/latest/docs/framework/react/guides/disabling-queries
last-verified: 2026-09-28
status: verified
```

### Stem

The report panel loads only when the user presses "Load", so a teammate wrote
it with `enabled: false` and a `refetch()` button. It loads, but after the
filters mutation invalidates `['report']` the panel keeps the old numbers; the
script replays it. Why?

### Code

```js
const obs = new QueryObserver(client, { queryKey: ['report'], enabled: false, queryFn: fetchReport })
obs.subscribe(render)
await obs.refetch()                                            // the "Load" button
await client.invalidateQueries({ queryKey: ['report'] })      // the filters mutation's onSuccess
```

```
enabled=false: refetch() fetched=true invalidateQueries refetched=false
```

### Options

- A) `invalidateQueries` only marks the query stale; a `refetchQueries` call is what triggers the request
- B) A disabled query ignores `invalidateQueries`; derive `enabled` from a "loaded" state that the button sets
- C) The `onSuccess` invalidation runs before the mutation's response is committed, so the refetch reads the old report
- D) The invalidation targets `['report']` but the query key needs an exact match, so the prefix filter never selects it

### Answer

B

### Why

When `enabled` is false "the query will ignore query client invalidateQueries
and refetchQueries calls that would normally result in the query refetching"
(TanStack, disabling queries); `refetch()` is the one path that still works,
which is why the button loads. Gating on `enabled: loaded` (or `skipToken`
until the button is pressed) keeps the first load manual and turns the query
back into a normal one afterwards, so invalidations refetch it.

### Why not

- A) An invalidated query with an observer refetches by itself (q06); it was ignored here because the query is disabled, not because the call was the wrong one.
- C) `onSuccess` runs after the mutation resolves; ordering is not the issue, and a refetch would have shown as `refetched=true`.
- D) `['report']` is an exact key and also matches as a prefix; the enabled variant in the rerun refetched from the same call.

### Verified-output

```
enabled=false: refetch() fetched=true invalidateQueries refetched=false
enabled=true: refetch() fetched=true invalidateQueries refetched=true
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64); the same
observer, refetch and invalidation with `enabled` false and then true.

## frontend-engineering-L4-02-cache-consistency-q12

```yaml
id: frontend-engineering-L4-02-cache-consistency-q12
format: mcq
difficulty: 4
tags: [multi-tab, broadcast-channel, cache-sync]
source: https://tanstack.com/query/latest/docs/framework/react/plugins/broadcastQueryClient
last-verified: 2026-09-28
status: verified
```

### Stem

Dispatchers keep a wallboard tab open on a second monitor and edit orders in
another tab of the same browser; a rename saved in the editor shows on the
wallboard only after someone clicks into it. Pick the change.

Constraints: the wallboard must show the change within 1 s; both tabs are the
same browser profile and origin; the wallboard tab never receives focus;
edits come from this user's editor tab; the orders API is at its request
budget, so no new periodic requests may be added; one sprint.

### Options

- A) Sync the query cache between tabs over a `BroadcastChannel` with `broadcastQueryClient`, pinned to a patch version
- B) Set `refetchInterval: 1000` on the wallboard's queries so they poll the server every second
- C) Keep the default `refetchOnWindowFocus` and add `refetchOnReconnect`, so the wallboard refetches on its next focus
- D) Move the data layer into a `SharedWorker` that owns one `QueryClient` and one connection for every tab

### Answer

A

### Why

A `BroadcastChannel` delivers messages to "different documents (in different
windows, tabs, frames or iframes) of the same origin" (MDN), which is the
wallboard's situation, and `broadcastQueryClient` uses it "for broadcasting
and syncing the state of your queryClient between browser tabs/windows with
the same origin" (TanStack). The editor tab's cache write reaches the
wallboard in the same browser without a request; the rerun below shows the
second client picking up the rename only with the bridge in place.

### Tradeoffs

- A) fits — accept: an experimental package that must be pinned to a patch version, and cache payloads copied between tabs. Only tabs of this browser and origin are reached.
- B) wins when the change originates in another user's browser, where nothing can be broadcast — here it is this user's tab, and polling adds a request per second per open tab to an API already at its budget.
- C) breaks at the wallboard's focus — it never gets one, so neither trigger fires.
- D) wins when tabs must also share one connection and one in-flight request set — here it is a rewrite of the data layer for a one-sprint fix.

### Verified-output

```
no   bridge: tab A=Q4 plan tab B=Q3 plan
with bridge: tab A=Q4 plan tab B=Q4 plan
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64); two
`QueryClient`s stand in for two tabs, tab A writes the rename with
`setQueryData`, and the bridge forwards `QueryCache` success events over a
`BroadcastChannel('rq')` into the other client's `setQueryData`.
