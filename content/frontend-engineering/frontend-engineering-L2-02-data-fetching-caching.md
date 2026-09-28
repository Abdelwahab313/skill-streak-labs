---
lesson: frontend-engineering-L2-02-data-fetching-caching
title: Data fetching & client caching
skill: frontend-engineering
track: data-fetching
level: L2
status: verified
version-pin: "@tanstack/query-core 5.104.0, React 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2, jsdom 30.1.1, Node v22.22.3 — npm, 2026-09-28 (code items); HTTP caching concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L2-02-data-fetching-caching-q01

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q01
format: predict-output
difficulty: 2
tags: [stale-time, refetch-on-mount, tanstack-query]
source: https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate says the product list "is cached, so going back to it costs no
request". The script mounts the query, leaves the page, and mounts it again
50 ms later with default options; what does it print?

### Code

```js
import { QueryClient, QueryObserver } from '@tanstack/query-core'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let fetches = 0
const client = new QueryClient()
const opts = { queryKey: ['products'], queryFn: async () => { fetches++; await sleep(20); return ['p1'] } }
const list = new QueryObserver(client, opts)
const unsub = list.subscribe(() => {})
await sleep(50)
unsub()                                   // navigate away
await sleep(50)
const again = new QueryObserver(client, opts)
const r = again.getCurrentResult()
again.subscribe(() => {})                 // navigate back
const atMount = `data=${JSON.stringify(r.data)} status=${r.status} isFetching=${again.getCurrentResult().isFetching}`
await sleep(50)
console.log(`back-navigation mount -> ${atMount}; fetches total=${fetches}`)
```

### Options

- A) `data=undefined status=pending isFetching=true; fetches total=2`
- B) `data=["p1"] status=success isFetching=true; fetches total=2`
- C) `data=["p1"] status=success isFetching=false; fetches total=1`
- D) `data=undefined status=pending isFetching=false; fetches total=1`

### Answer

B

### Why

TanStack's defaults: queries "by default consider cached data as stale",
and stale queries "are refetched automatically in the background when: new
instances of the query mount". The cache entry survives the unmount (the
default garbage-collection time is 5 minutes), so the second mount renders
`["p1"]` at once with `status: success`, and a background refetch runs
because `staleTime` is 0; with `staleTime: 60_000` the same script made
one request.

### Why not

- A) The entry is not removed on unmount; it is kept for the gc time, so data is present immediately.
- C) Cached and fresh are different things; with `staleTime` 0 the data is stale the moment it lands, so a mount refetches.
- D) Data is present, and a stale query with a new subscriber does fetch.

### Verified-output

```
staleTime=default (0): back-navigation mount -> data=["p1"] status=success isFetching=true; fetches total=2
staleTime=60000: back-navigation mount -> data=["p1"] status=success isFetching=false; fetches total=1
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64); the second
line is the same script with `staleTime: 60_000` in the client defaults.

## frontend-engineering-L2-02-data-fetching-caching-q02

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q02
format: mcq
difficulty: 2
tags: [stale-time, gc-time, back-navigation]
source: https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
last-verified: 2026-09-28
status: verified
```

### Stem

The product catalog is regenerated nightly, yet every "Back" to the
catalog page fires `GET /catalog` again, and the API team asks you to stop
it. Which option do you set on the catalog query?

Constraints: TanStack Query v5 with default options; a catalog up to an
hour old is acceptable; the page must still render instantly from cache
on "Back".

### Options

- A) `staleTime: 60 * 60 * 1000`, so cached data counts as fresh for an hour
- B) `gcTime: 60 * 60 * 1000`, so the cache entry is kept for an hour after the page unmounts
- C) `refetchOnWindowFocus: false`, so returning to the tab does not refetch the catalog
- D) `retry: 0`, so a request is made once and never repeated for the same key

### Answer

A

### Why

TanStack: "A Query that has a `staleTime` set is considered fresh until
that `staleTime` has elapsed", and "setting `staleTime` is the recommended
way to avoid excessive refetches". The refetch on "Back" is the
refetch-on-mount of a stale query (reproduced in q01: two fetches with the
default, one with `staleTime` set), so an hour of freshness removes it
while the cached data still renders at once.

### Tradeoffs

- A) fits — accept: a catalog change within the hour is invisible until the data goes stale or is invalidated.
- B) breaks at the next mount — `gcTime` only decides when an unused entry is deleted (default 5 minutes); the entry is still stale, so mounting still refetches.
- C) wins when the storm comes from users switching tabs — here it comes from mounting, which this option does not touch.
- D) breaks at the definition — `retry` counts attempts after a failure; a successful request followed by a stale mount is not a retry.

## frontend-engineering-L2-02-data-fetching-caching-q03

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q03
format: debug-snippet
difficulty: 3
tags: [race-condition, effect-cleanup, stale-response]
source: https://react.dev/reference/react/useEffect
last-verified: 2026-09-28
status: verified
```

### Stem

Typing "ab" in the search box sometimes shows the results for "a". The
component and a test that types "a", then "ab" 20 ms later, are below
(the "a" request takes 300 ms, "ab" takes 50 ms). What is the fix?

### Code

```jsx
function Search() {
  const [q, setQ] = useState('')
  const [out, setOut] = useState('')
  useEffect(() => { if (q) search(q).then(setOut) }, [q])
  return <><input value={q} onChange={(e) => setQ(e.target.value)} /><p>{out}</p></>
}
```

```
--- typed "a" then "ab" 20 ms later; final render:
no cleanup: results for "a"
```

### Options

- A) Two requests share one `fetch` connection, so the first response is reused for the second; add `cache: 'no-store'`
- B) React batches the two `setOut` calls into one render that keeps the first; call `flushSync` in `.then`
- C) The "a" response lands after "ab" and its `setOut` wins; ignore results after cleanup or abort the request
- D) The effect depends on `q` only; add `out` to the dependency array so the later response re-runs it

### Answer

C

### Why

Each keystroke starts a request, and nothing ties a response to the query
that is current when it arrives: "a" started first, resolved last, and
overwrote "ab". react.dev's data-fetching recipe adds "the `ignore`
variable which is initialized to `false`, and is set to `true` during
cleanup", so a response that lands after the effect was cleaned up is
dropped; an `AbortController` aborted in the cleanup does the same and
also stops the request. In the rerun the flagged version
rendered `results for "ab"`.

### Why not

- A) Responses are not shared across requests; the two requests completed separately, in the wrong order.
- B) There is no batching across two promise callbacks 250 ms apart; the last `setOut` simply wins.
- D) Adding `out` would refetch on every result and change nothing about ordering.

### Verified-output

```
--- typed "a" then "ab" 20 ms later; final render:
no cleanup: results for "a"
ignore flag: results for "ab"
```

React 19.3.0, @testing-library/react 16.3.3, vitest 5.0.2, jsdom 30.1.1,
Node v22.22.3; `ignore flag` is the same component with react.dev's
cleanup (`let ignore = false` … `return () => { ignore = true }`).

## frontend-engineering-L2-02-data-fetching-caching-q04

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q04
format: cloze-config
difficulty: 2
tags: [cache-control, no-store, private-data]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

`GET /api/me` returns the signed-in user's name, email and plan; a
security review requires that no cache anywhere, browser or proxy, keeps a
copy of the response. Fill in the directive.

### Config

```http
HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: ____
Vary: Cookie
```

### Answer

`no-store`

### Why

MDN: "The `no-store` response directive indicates that any caches of any
kind (private or shared) should not store this response", and RFC 9111
puts it as a cache "MUST NOT store any part of either the immediate request
or the response". `no-cache` would not satisfy the review, since MDN
stresses it "allows caches to store a response but requires them to
revalidate it before reuse"; `private` only limits storage to the browser.

## frontend-engineering-L2-02-data-fetching-caching-q05

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q05
format: mcq
difficulty: 2
tags: [etag, conditional-requests, revalidation]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Conditional_requests
last-verified: 2026-09-28
status: verified
```

### Stem

The inventory app refetches the 600 KB `/api/catalog` JSON whenever the
window regains focus; the data changes a few times a day, and warehouse
staff on tablets pay for every megabyte. Pick the change.

Constraints: compliance requires that a focus refetch reflects any change
made since the last load; the API is yours; 1 backend dev, 1 frontend dev.

### Options

- A) Set `staleTime` to one hour on the catalog query so focus refetches stop for that long each time
- B) Enable gzip compression on the endpoint so that each refetch transfers roughly a quarter of the bytes
- C) Replace the focus refetch with polling every 30 seconds for as long as the tab stays open
- D) Add an `ETag` and revalidate with `If-None-Match`, so an unchanged catalog returns 304 with no body

### Answer

D

### Why

MDN's conditional requests: the client sends the validator it holds, and
"if the resource has not changed, the server sends back a 304 Not Modified
response", which carries no body. The focus refetch still happens, so any
change since the last load is seen, but a catalog that changed a few times
a day costs 600 KB only on those occasions; in the rerun the second request
returned 304 with 0 bytes.

### Tradeoffs

- A) wins when an hour of staleness is acceptable — here a change must be visible on the next focus.
- B) wins when the body changes on nearly every request — here it is unchanged almost every time, and a quarter of 600 KB per focus is still a transfer.
- C) breaks at the tablet's data plan — a request every 30 seconds sends the full body far more often than focus events do.
- D) fits — accept: the server must compute the validator and still run the query to know whether the data changed, and one request per focus remains.

### Verified-output

```
GET /api/catalog                 -> 200 597790 bytes  ETag: "86a6a3abf9e0"
GET /api/catalog If-None-Match   -> 304 0 bytes
```

Node v22.22.3: an in-process `http` server hashing a 20,000-row JSON body
into the ETag, called with the global `fetch`.

## frontend-engineering-L2-02-data-fetching-caching-q06

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q06
format: what-breaks
difficulty: 2
tags: [query-keys, cache-collision, tanstack-query]
source: https://tanstack.com/query/latest/docs/framework/react/guides/query-keys
last-verified: 2026-09-28
status: verified
```

### Stem

The orders page has a status filter, and switching from "pending" to
"shipped" briefly shows pending orders under the "shipped" heading, then
flips. Pick the fix.

Constraints: TanStack Query v5; the list is server-filtered from 50,000
orders; two widgets on the page query orders with different filters.

### Scenario

```ts
const { data } = useQuery({
  queryKey: ['orders'],
  queryFn: () => fetchOrders({ status }),   // status comes from props
})
```

### Options

- A) Put the filter in the key: `queryKey: ['orders', { status }]`
- B) Call `refetch()` from an effect whenever `status` changes
- C) Set `staleTime: 0` on the query so it refetches on every render
- D) Fetch all orders once and filter by status with the `select` option

### Answer

A

### Why

TanStack: "If your query function depends on a variable, include it in
your query key", because keys "should include any variables you use in
your query function that change". With one key, every filter reads and
writes the same cache entry, so the shipped view first shows whatever was
fetched last and the two widgets overwrite each other; a key per filter
gives each combination its own entry.

### Tradeoffs

- A) fits — accept: each filter value is a separate cache entry with its own first-load pending state and its own refetch schedule.
- B) breaks at the second widget — both widgets share the single entry, so whichever refetch finishes last overwrites the other's filter, and the stale flash remains until the refetch lands.
- C) breaks at the same render — the default is already 0, and the cached entry is still handed out before the refetch completes.
- D) wins when the whole list is small enough to download once — here it is 50,000 rows, and the server already filters.

## frontend-engineering-L2-02-data-fetching-caching-q07

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q07
format: order-steps
difficulty: 2
tags: [query-lifecycle, stale-while-revalidate, garbage-collection]
source: https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
last-verified: 2026-09-28
status: verified
```

### Stem

A `['todos']` query was fetched earlier and its component unmounted. Order
what TanStack Query does, with default options, when a component mounts it
again and later unmounts for good.

### Steps

- A) The component subscribes to `['todos']` and immediately receives the cached data with `isFetching: true`
- B) A background refetch starts because the cached data is stale
- C) The response replaces the cached data and the subscriber re-renders
- D) The last subscriber unmounts and the garbage-collection timer starts
- E) Five minutes later the cache entry is deleted

### Answer

A, B, C, D, E

### Why

TanStack's defaults describe this exact sequence: cached data "is
considered stale", stale queries are refetched "when new instances of the
query mount", and queries "that have no more active instances" are kept
for the `gcTime` of "1000 * 60 * 5 milliseconds" before being
garbage-collected. The learner-facing consequence is that a remount shows
old data first and new data a moment later, and that leaving a page does
not empty the cache.

## frontend-engineering-L2-02-data-fetching-caching-q08

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q08
format: mcq
difficulty: 2
tags: [cache-control, no-cache, spa-shell]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
last-verified: 2026-09-28
status: verified
also: [system-design-L2-03-cdn-static]
```

### Stem

After each deploy some users see a blank app for a while: their stored
`index.html` references `app.3f9a1c.js`, which the deploy deleted. Pick the
`Cache-Control` for `index.html`.

Constraints: the shell is public and identical for everyone; the server
sends an `ETag`; deploys happen several times a day; the hashed assets
already carry a one-year `immutable` policy.

### Options

- A) `no-cache`
- B) `no-store`
- C) `max-age=3600`
- D) `public, max-age=31536000, immutable`

### Answer

A

### Why

MDN: `no-cache` "indicates that the response can be stored in caches, but
the response must be validated with the origin server before each reuse",
and it "does not mean don't cache". With an `ETag` in place, every
navigation costs one conditional request that returns 304 while the shell
is unchanged and a fresh 200 right after a deploy, so nobody keeps a shell
that points at deleted chunks.

### Tradeoffs

- A) fits — accept: one revalidation round trip per navigation, and the shell is only as fresh as the origin's answer.
- B) wins when the response must not be written to disk at all, such as a page with personal data — here the shell is public, and `no-store` also forfeits the 304 path, so every load downloads the full document.
- C) breaks at the first deploy inside the hour — a stored shell keeps referencing chunks that no longer exist until it expires.
- D) breaks at the first deploy — `immutable` tells the browser not to revalidate the fresh response, so the stale shell lives for up to a year.

## frontend-engineering-L2-02-data-fetching-caching-q09

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q09
format: mcq
difficulty: 2
tags: [request-deduplication, colocated-queries, tanstack-query]
source: https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
last-verified: 2026-09-28
status: verified
```

### Stem

Five components on the dashboard each call `useQuery({ queryKey: ['user',
id] })` on mount, and a reviewer asks you to lift the fetch to the root
"so we stop sending five requests". Pick the response.

Constraints: TanStack Query v5 is already the data layer; the five
components mount together in the same render.

### Options

- A) Lift the fetch to the root component and pass `user` down to the five as props
- B) Fetch once at the root and provide `user` through a context the five components read
- C) Keep the five `useQuery` calls; the shared key gives one request and one cache entry
- D) Add `enabled: index === 0` so only the first component fetches and the others read the cache

### Answer

C

### Why

Queries with the same key share one cache entry and one in-flight fetch:
in the rerun, five observers of `['user', 7]` mounted together produced
`fetches=1`. Each component still owns its loading and error state and
subscribes to updates, which is the point of colocating queries; lifting
the request would trade a real deduplication for prop plumbing.

### Tradeoffs

- A) wins when there is no cache library and the root is the only place to fetch — here the library already deduplicates, and props must now be threaded to five places.
- B) wins when the five components must render synchronously from a value guaranteed to exist — here each can show its own pending state, and the context adds a provider for data the cache already holds.
- C) fits — accept: five subscribers re-render on each update of the entry, and each carries its own pending and error branches.
- D) breaks at unmount order — if the first component leaves before the others mount, none of them ever fetches.

### Verified-output

```
5 observers of ['user', 7] mounted together: fetches=1
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64).

## frontend-engineering-L2-02-data-fetching-caching-q10

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q10
format: debug-snippet
difficulty: 3
tags: [query-cancellation, abort-signal, abandoned-requests]
source: https://tanstack.com/query/latest/docs/framework/react/guides/query-cancellation
last-verified: 2026-09-28
status: verified
```

### Stem

The API team says report requests keep running to completion (3 s each)
after users leave the report page 10 ms in. The query function and a
script that subscribes, unsubscribes at 10 ms, and inspects the cache at
160 ms are below. Why is nothing cancelled?

### Code

```js
const queryFn = () => new Promise((resolve) =>
  setTimeout(() => { finished = true; resolve('page-1 rows') }, 100))

const unsub = new QueryObserver(client, { queryKey: ['rows', 1], queryFn }).subscribe(() => {})
await sleep(10)
unsub()                                    // user navigates away at 10 ms
await sleep(150)
const q = client.getQueryCache().find({ queryKey: ['rows', 1] })
console.log(`request finished=${finished} cache status=${q.state.status} data=${JSON.stringify(q.state.data)}`)
```

```
signal ignored: request finished=true cache status=success data="page-1 rows"
```

### Options

- A) `gcTime` must be 0 so the entry is removed at unmount, which also drops the in-flight request
- B) The query function never reads `signal` from its context, so nothing can abort it; pass it to the request
- C) Cancellation only happens through `queryClient.cancelQueries` called in a cleanup effect of the page
- D) The request was deduplicated with another subscriber of the same key that is still mounted somewhere else

### Answer

B

### Why

TanStack: "By default, queries that unmount or become unused before their
promises are resolved are not cancelled", but "if you have consumed the
signal passed to the query function, TanStack Query will additionally also
cancel the Promise". Reading `signal` from the context and passing it to
`fetch` is what opts the query in; in the rerun the variant that did so was
aborted at unsubscribe, `finished=false`, and its state reverted to
`pending`.

### Why not

- A) Garbage collection deletes entries; it does not abort a promise that never received a signal.
- C) `cancelQueries` also works only through the same signal, so it would not abort this function either.
- D) The script has one subscriber; the request ran on, not because of a second one.

### Verified-output

```
signal ignored: request finished=true cache status=success data="page-1 rows"
signal passed : request finished=false cache status=pending data=undefined
```

Node v22.22.3, @tanstack/query-core 5.104.0 (darwin/arm64); `signal passed`
is the same script with `({ signal }) =>` reading the context and rejecting
on `abort`.

## frontend-engineering-L2-02-data-fetching-caching-q11

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q11
format: mcq
difficulty: 2
tags: [refetch-on-focus, stale-time, request-storm]
source: https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
last-verified: 2026-09-28
status: verified
```

### Stem

The operations dashboard runs 40 queries, and every time an operator
alt-tabs back, all 40 refetch at once and the API's p95 spikes. Pick the
change.

Constraints: the dashboard may show data up to 2 minutes old; operators
keep the tab open all day and switch away often; TanStack Query v5 with
defaults.

### Options

- A) Set `refetchOnWindowFocus: false` globally so switching tabs never refetches
- B) Raise `gcTime` for the 40 queries to 10 minutes so their entries survive between focuses
- C) Poll each query with `refetchInterval: 120_000` and disable the focus refetch
- D) Set `staleTime: 120_000` on the 40 queries so a focus within 2 minutes finds them fresh

### Answer

D

### Why

TanStack refetches stale queries "when the window is refocused"; a query
inside its `staleTime` is fresh and is not refetched by focus, mount or
reconnect. Two minutes of freshness is exactly the allowed staleness, so a
burst of alt-tabs costs nothing and a focus after a longer absence still
brings the dashboard up to date.

### Tradeoffs

- A) breaks at the long absence — a return after an hour shows hour-old data and never refreshes it until something else invalidates.
- B) breaks at the focus — `gcTime` governs deletion of unused entries; the queries stay stale and still refetch on focus.
- C) wins when the data must refresh while the tab stays focused — here the constraint is only staleness on return, and 40 timers keep hitting the API all day while nobody looks.
- D) fits — accept: an operator who returns 90 seconds after a change sees the old numbers until the window passes or the data is invalidated.

## frontend-engineering-L2-02-data-fetching-caching-q12

```yaml
id: frontend-engineering-L2-02-data-fetching-caching-q12
format: mcq
difficulty: 2
tags: [pagination, placeholder-data, keep-previous-data]
source: https://tanstack.com/query/latest/docs/framework/react/guides/paginated-queries
last-verified: 2026-09-28
status: verified
```

### Stem

The orders table pages with `queryKey: ['orders', page]`, and every page
change collapses the table to a spinner and back, so the layout jumps.
Pick the change.

Constraints: TanStack Query v5; users jump to arbitrary pages from a page
picker as often as they step to the next one; 1 dev, today.

### Options

- A) Raise `gcTime` so earlier pages stay cached and render instantly when revisited
- B) Set `placeholderData: keepPreviousData` so the previous page stays on screen during the fetch
- C) Prefetch page `n + 1` whenever page `n` loads so the next page is already cached
- D) Keep `page` in component state, use a single `['orders']` key, and call `refetch()` on page change

### Answer

B

### Why

TanStack's paginated guide: with a page in the key "the UI would jump in
and out of the success and pending states as different queries are created
and destroyed", and its answer is `placeholderData` set to
`keepPreviousData`, so "the data from the last successful fetch is
available while new data is being requested, even though the query key has
changed". The table keeps its rows and height during the fetch, and
`isPlaceholderData` tells the UI to render them as stale.

### Tradeoffs

- A) breaks at a page never visited — `gcTime` keeps old entries, but a jump to page 37 has no entry and still shows the spinner.
- B) fits — accept: stale rows are on screen while the new page loads, so the UI must mark them (dimming, disabled paging) using `isPlaceholderData`.
- C) wins when users step through pages in order — here they jump from a picker as often, and a prefetched `n + 1` does nothing for page 37.
- D) breaks at the cache — one key holds one page, so the entry is overwritten on every change, and the same jump to the pending state happens on each `refetch`.
