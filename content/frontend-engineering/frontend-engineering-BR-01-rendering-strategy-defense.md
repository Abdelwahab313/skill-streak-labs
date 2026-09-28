---
lesson: frontend-engineering-BR-01-rendering-strategy-defense
title: "Rendering strategy: defend your choice"
skill: frontend-engineering
track: rendering-state
level: BR
status: verified
version-pin: "React 19.3.0, react-dom 19.3.0, Node v22.22.3 (React items); Chromium 153.0.8010.12 via Playwright 1.63.0 (browser items); Next.js docs read 2026-09-28 (next 16.3.6 on npm); concepts unpinned"
question-count: 10
updated: 2026-09-28
---

## frontend-engineering-BR-01-rendering-strategy-defense-q01

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q01
format: mcq
difficulty: 5
tags: [isr, on-demand-revalidation, static-generation]
source: https://nextjs.org/docs/app/guides/incremental-static-regeneration
last-verified: 2026-09-28
status: verified
```

### Stem

You chose static generation with revalidation for the 200,000-page catalog
over per-request SSR; the reviewer's objection is that prices change and a
static page will lie. Pick the variant you defend.

Constraints: about 500 price changes a day arrive through a webhook; a price
may be wrong for at most 60 s; 3,000 rps, of which 60% hit pages requested
less than once a minute; the origin can render 200 rps; a full build takes
40 minutes.

### Options

- A) Keep pages static with a long `revalidate`; the price webhook calls `revalidatePath` for the page
- B) Keep pages static with `revalidate = 60`, so any page older than a minute regenerates on its next request
- C) Render per request and cache at the CDN with `s-maxage=60`, so no page is served older than a minute
- D) Rebuild and redeploy the whole catalog on every price change, so every served page is exact at all times

### Answer

A

### Why

`revalidatePath` "will invalidate the cache for the entire route. The next
request to that route will trigger regeneration and serve fresh data"
(Next.js), so a change propagates on the next request after the webhook,
within the 60 s bound, and only the 500 changed pages a day regenerate. The
docs themselves recommend "a high revalidation time" plus on-demand
revalidation for precision. Probe: a per-region price makes the region part
of the page's identity, so it becomes a path segment with its own cache entry
and its own `revalidatePath`, or a client-side price fetch over the static
shell; what it cannot be is a cookie read inside the static page, which
turns the route dynamic.

### Tradeoffs

- A) fits — accept: a webhook consumer that maps a price change to its paths, and a page that stays stale until its next request rather than regenerating eagerly.
- B) wins when there is no change event to hook into — here time-based revalidation regenerates the 1,800 rps long tail on every request past 60 s, against a 200 rps origin, while a page can still be wrong for the full minute.
- C) wins when pages are personalized per request — here the 1,800 rps of long-tail misses each cost an origin render, nine times the render budget.
- D) breaks at 500 changes a day — 40 minutes per build is 333 build-hours a day, and a price is wrong for the whole build.

### Probe

Prices now differ by the visitor's region. Does the static choice survive?

## frontend-engineering-BR-01-rendering-strategy-defense-q02

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q02
format: what-breaks
difficulty: 5
tags: [streaming-ssr, cdn-cache, personalization]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
last-verified: 2026-09-28
status: verified
```

### Stem

You chose streaming SSR for the article page, with comments in a Suspense
boundary and `Cache-Control: public, s-maxage=60` at the CDN. Pick the change
that keeps that choice defensible.

Constraints: 90% of readers are logged in; the header shows the reader's
name; 5,000 rps against an origin that renders 300 rps; the article body must
be in the first HTML bytes.

### Scenario

Reader B opens an article a few seconds after reader A and sees "Hi, A" in
the header, served from the CDN's copy of A's response.

### Options

- A) Send `Cache-Control: private, no-store` on the article page so the CDN never keeps a copy
- B) Fetch the reader's name from the client after hydration and keep the shell reader-independent
- C) Move the header into the Suspense boundary with the comments, so it streams after the shell
- D) Add `Vary: Cookie` so the CDN keys its stored copies by session cookie and serves each reader their own

### Answer

B

### Why

A shared cache stores whatever the origin sent; `public` marks the response
storable by any cache and `s-maxage` is honored by shared caches only (MDN).
Streaming does not help: the chunks after the shell are part of the same
response body and are cached with it. A response is cacheable only if it is
the same for every reader, so the reader-specific part moves out of it, into
a request the browser makes with the reader's cookie. Probe: if the
personalized part must be in the first paint, the response itself is
per-reader, which means `private` and an origin sized for the full 5,000 rps,
or personalization at the edge before the cache.

### Tradeoffs

- A) wins when the origin can render every request — here 5,000 rps against 300 rps of render capacity.
- B) fits — accept: the name appears one round trip after hydration, and the header needs a neutral state before it.
- C) breaks at the second reader — the streamed comment and header chunks belong to the same cached response as the shell, so B still receives A's name, only later.
- D) wins when the personalized responses are a small share — here 90% of readers carry a distinct cookie, so the cache holds one copy per reader and the hit rate collapses.

### Probe

Product now wants the reader's name in the first paint, above the fold. What changes?

## frontend-engineering-BR-01-rendering-strategy-defense-q03

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q03
format: order-steps
difficulty: 4
tags: [streaming-ssr, suspense, shell]
source: https://react.dev/reference/react-dom/server/renderToPipeableStream
last-verified: 2026-09-28
status: verified
```

### Stem

Your product page streams with `renderToPipeableStream`, and the reviews
component reads a promise that resolves after 200 ms inside a Suspense
boundary. Order what the server does, first to last.

Constraints: react-dom 19.3.0; the server logs each callback and each chunk it
writes with a timestamp, and in this run the `onAllReady` log line lands 1 ms
before the final chunk is written.

### Steps

- A) `onShellReady` fires and you call `pipe(res)`
- B) The shell chunk is written: `<h1>`, `<template id="B:0">` and the `loading reviews` fallback
- C) The reviews promise resolves
- D) `onAllReady` fires
- E) A chunk with `<div hidden id="S:0">` holding the reviews and a `$RC` script is written

### Answer

A, B, C, D, E

### Why

`onShellReady` "fires right after the initial shell has been rendered" and
is where you "call pipe here to start streaming"; the shell carries the
fallback and a marker template. "React will stream the additional content
after the shell along with the inline `<script>` tags that replace the HTML
loading fallbacks with the content" (react.dev), so the reviews arrive as a
hidden div plus the swap script once their promise resolves; `onAllReady`
fires as rendering completes, just before that last chunk is flushed, which
is why a crawler-oriented server can wait for it and send one complete
document. Probe: data the shell itself needs is read outside any Suspense
boundary, so `onShellReady` waits for it and TTFB grows by that wait; the
alternative is to move the read below a boundary and accept a fallback in the
first paint.

### Verified-output

```
+3ms onShellReady
+  4ms chunk 1: <main><h1>Product 42</h1><!--$?--><template id="B:0"></template><p>loading reviews</p><!--/$--></main><script>$RC…</script>
+204ms onAllReady
+205ms chunk 2: <div hidden id="S:0"><ul id="reviews"><li>4.6 stars</li></ul></div><script>$RC…</script>
```

Node v22.22.3, react-dom 19.3.0 `renderToPipeableStream` piped into a
`Writable` that logs each chunk (script bodies elided as `$RC…`); the reviews
component throws a promise that resolves after 200 ms.

### Probe

The page's title comes from the same slow source as the reviews. Where does that read go, and what does it cost?

## frontend-engineering-BR-01-rendering-strategy-defense-q04

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q04
format: mcq
difficulty: 4
tags: [server-components, bundle-size, client-boundary]
source: https://react.dev/reference/rsc/server-components
last-verified: 2026-09-28
status: verified
```

### Stem

You chose Server Components for the help center's article body (markdown
plus a sanitizer, 300 KB of libraries) and made only the feedback widget a
Client Component; the reviewer wants the client to fetch article JSON and
render it with the same libraries. Pick what you ship.

Constraints: 40,000 articles edited through a CMS; readers mostly on mobile;
the widget needs the article id; LCP target 2.5 s.

### Options

- A) Client fetch of the article JSON and client-side markdown rendering, with the libraries code-split per route
- B) SSR of the whole article tree with hydration, so the markdown libraries run on both sides
- C) Keep the article as a Server Component and pass the article id to the widget as a prop
- D) Render each article to static HTML with a publish-time script outside the framework

### Answer

C

### Why

With Server Components the libraries are "Not included in bundle": the
output is "server-side rendered (SSR) to HTML and uploaded to a CDN. When the
app loads, the client will not see the original Page component, or the
expensive libraries" (react.dev). The article is visible in the first HTML
and the client downloads only the widget. Probe: the widget gets its id the
same way any Client Component gets data from a Server Component, as a
serializable prop; the article text itself never has to cross that boundary.

### Tradeoffs

- A) wins when articles are edited live in the browser and need instant re-rendering — here readers only read, and the 300 KB plus a second request sit in front of LCP on mobile.
- B) wins when the article tree itself is interactive — here only the widget is, and hydration ships the libraries to the client for no client-side use.
- C) fits — accept: the article is not interactive on the client, and a new client behavior inside it needs its own Client Component boundary.
- D) wins when there is no framework in the path — here the widget and routing already live in one, and a second publish pipeline means two renderers to keep in step.

### Probe

The widget must now highlight the paragraph the reader is on. What crosses the boundary now?

## frontend-engineering-BR-01-rendering-strategy-defense-q05

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q05
format: debug-snippet
difficulty: 4
tags: [hydration-mismatch, ssr, client-render]
source: https://react.dev/reference/react-dom/client/hydrateRoot
last-verified: 2026-09-28
status: verified
```

### Stem

The order confirmation page SSRs the placement time and a reference code, and
the tracker reports the recoverable error below on every load; the server
HTML and the client DOM are printed. What is the defect?

### Code

```js
export function App() {
  return h('main', null,
    h('h1', null, 'Order 42'),
    h('p', null, 'Placed at ', new Date().toLocaleTimeString()),
    h('p', null, 'Ref ', Math.random().toString(36).slice(2, 6)))
}
```

```
server HTML: <main><h1>Order 42</h1><p>Placed at <!-- -->4:43:02 PM</p><p>Ref <!-- -->lx81</p></main>
onRecoverableError: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client.
client DOM:   <main><h1>Order 42</h1><p>Placed at 4:43:02 PM</p><p>Ref dr3x</p></main>
```

### Options

- A) Add `suppressHydrationWarning` to both paragraphs so React patches the text in place and stops reporting it
- B) Render both values in an effect after mount, leaving the server HTML empty where they belong
- C) Call `root.render` right after `hydrateRoot` with the client's values so the client version wins
- D) Compute the time and the reference once on the server and pass them in as data, so both renders agree

### Answer

D

### Why

"hydrateRoot() expects the rendered content to be identical with the
server-rendered content. You should treat mismatches as bugs and fix them"
(react.dev). Both values are facts about the order, not about the render, so
they belong in the data the server hands to the page; a value computed during
render differs per run, and here the reference code the customer saw in the
HTML was replaced by another one on the client. Probe: a value that must
differ per client, such as a locale-formatted time, is the one case for
`suppressHydrationWarning` on that single element, with the raw timestamp in
the data.

### Why not

- A) Suppression is for a single element whose difference is "unavoidable"; the reference code is avoidable, and the customer still sees two different codes.
- B) Removes the values from the first paint and shifts layout when they arrive; the mismatch is fixed by making the values stable, not by hiding them.
- C) `root.render` before hydration finishes makes React "switch the entire root to client rendering", which throws away the server HTML on every load.

### Verified-output

```
server HTML: <main><h1>Order 42</h1><p>Placed at <!-- -->4:43:02 PM</p><p>Ref <!-- -->lx81</p></main>
console.error: onRecoverableError: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used: |  | - A server/client branch `if (typeof window !== 'undefined')`.
client DOM:   <main><h1>Order 42</h1><p>Placed at 4:43:02 PM</p><p>Ref dr3x</p></main>
```

React 19.3.0 `renderToString` on Node v22.22.3, `hydrateRoot` with an
`onRecoverableError` logger in Chromium 153.0.8010.12 via Playwright 1.63.0;
development build.

### Probe

The time must show in the reader's local time zone, which the server does not know. What is the one element you would suppress, and what stays in the data?

## frontend-engineering-BR-01-rendering-strategy-defense-q06

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q06
format: what-breaks
difficulty: 4
tags: [csr, hybrid-rendering, seo]
source: https://web.dev/articles/rendering-on-the-web
last-verified: 2026-09-28
status: verified
```

### Stem

You chose client-side rendering for the logged-in analytics app (2 MB of
chart code, no crawlers). Marketing now sells shareable snapshot links that
must be indexable and paint under 2.5 s on a 3G phone. Pick the change.

Constraints: a snapshot keeps updating with live data until its owner freezes
it; the app itself stays behind login; 4 devs, one quarter.

### Scenario

A crawler fetches `/s/9f1c` and gets an empty `<div id="root">`; a phone on
3G paints the chart at 6 s.

### Options

- A) Server-render the `/s/:id` route only, cached briefly at the CDN, and keep the app client-rendered
- B) Prerender each snapshot to static HTML when it is created and serve that file
- C) Detect crawlers by user agent and serve them a prerendered copy while humans keep the client render
- D) Move the whole app to server rendering with hydration so every route is crawlable

### Answer

A

### Why

"You can always choose to use server-side rendering for some pages and not
others" (web.dev): the public route has the crawler and the LCP constraint,
the app behind login has neither, and a hybrid keeps the 2 MB of chart code
where it is used. Probe: a canvas chart has no server-side output, so the
share route renders the same data as a static SVG or an image for the first
paint and swaps in the interactive chart after hydration; the crawler and the
first paint never depend on canvas.

### Tradeoffs

- A) fits — accept: two render paths to maintain, and a CDN cache window during which a live snapshot lags its data.
- B) wins when snapshots are frozen at creation — here they keep updating until frozen, so the static file goes stale on the next data point.
- C) wins when only indexing matters — the phone still paints at 6 s, and serving different content by user agent is what the crawlers' guidelines treat as cloaking.
- D) wins when most routes have public pages — here one route does, and every logged-in view would pay server render time and hydration of 2 MB of chart code.

### Probe

The charts are drawn on `<canvas>`. What does the server render for the first paint?

## frontend-engineering-BR-01-rendering-strategy-defense-q07

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q07
format: cloze-config
difficulty: 4
tags: [static-rendering, segment-config, request-apis]
source: https://nextjs.org/docs/app/guides/caching
last-verified: 2026-09-28
status: verified
```

### Stem

You chose static rendering for the catalog route, but a shared layout reads
`headers()` to log the user agent, and that single read makes every catalog
request render dynamically. Fill in the segment config that prerenders the
route and makes `headers()` return empty values.

### Config

```ts
// app/catalog/[slug]/page.tsx
export const dynamic = '____'
```

### Answer

`force-static`

### Why

`'force-static'`: "Force prerendering and cache the data of a layout or page
by forcing cookies, headers() and useSearchParams() to return empty values"
(Next.js), and pages rendered with it can still be revalidated with
`revalidatePath` or `revalidateTag`. The `'auto'` default caches as much as
possible but lets any component opt into dynamic behavior, which is what the
`headers()` call did. Probe: the user agent then has to be logged somewhere
that runs per request, such as the CDN's access log or middleware, not inside
the prerendered tree.

### Probe

Where does the user-agent logging go now that the route no longer sees request headers?

## frontend-engineering-BR-01-rendering-strategy-defense-q08

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q08
format: what-breaks
difficulty: 4
tags: [hydration-cost, suspense, lazy]
source: https://react.dev/reference/react/Suspense
last-verified: 2026-09-28
status: verified
```

### Stem

You chose SSR with hydration for the product page; INP p75 during load is
600 ms, attributed to hydrating a 900-node recommendations carousel below the
fold. Pick the change that keeps SSR defensible.

Constraints: the carousel is swipeable; its product links must be in the
HTML for crawlers; no layout shift on load; 2 devs, one sprint.

### Scenario

The user taps "add to cart" while the main thread hydrates the carousel; the
tap waits behind it.

### Options

- A) Render the carousel only on the client, after mount, so the server HTML has no carousel to hydrate
- B) Make the carousel a Server Component with no client code, so it is never hydrated
- C) Wrap the carousel in `Suspense` and load it with `lazy`, so it hydrates in its own boundary
- D) Delay `hydrateRoot` until `requestIdleCallback` fires, so hydration never competes with the first taps

### Answer

C

### Why

"React includes under-the-hood optimizations like Streaming Server Rendering
and Selective Hydration that are integrated with Suspense" (react.dev), and
"lazy-loading component code with lazy" is one of the things that activates a
boundary. The carousel's HTML still arrives from the server, links included,
but its code and hydration belong to a separate boundary that lands after the
shell is interactive, so the add-to-cart button is not queued behind 900
nodes. Probe: a tap inside the not-yet-hydrated carousel is the boundary's
own cost; React hydrates that boundary ahead of others when it is interacted
with, so the user pays the carousel's hydration, not the page's.

### Tradeoffs

- A) breaks at the crawler and the layout — the links leave the HTML, and a carousel that appears after mount shifts what is below it.
- B) wins when the carousel has no client behavior — here it swipes, so it needs client code and a boundary of its own.
- C) fits — accept: a separate chunk for the carousel and a window during load in which the carousel's HTML is visible but not yet swipeable.
- D) wins when nothing on the page needs to be interactive early — here add-to-cart does, and on a busy load the idle callback can wait for seconds.

### Probe

The user swipes the carousel before its boundary has hydrated. Who pays for what?

## frontend-engineering-BR-01-rendering-strategy-defense-q09

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q09
format: predict-output
difficulty: 4
tags: [streaming-ssr, suspense, fallback-swap]
source: https://react.dev/reference/react-dom/server/renderToPipeableStream
last-verified: 2026-09-28
status: verified
```

### Stem

A reviewer claims streaming "just delays the whole response until the slow
part is ready". The script pipes a product page whose reviews resolve after
200 ms into a writable that logs each chunk; what does it print?

### Code

```js
import { renderToPipeableStream } from 'react-dom/server'
import { createElement as h, Suspense } from 'react'
import { Writable } from 'node:stream'
let cache
function Reviews() {
  if (!cache) { cache = new Promise((r) => setTimeout(() => { cache.done = true; r() }, 200)); throw cache }
  if (!cache.done) throw cache
  return h('ul', { id: 'reviews' }, h('li', null, '4.6 stars'))
}
const App = () => h('main', null, h('h1', null, 'Product 42'), h(Suspense, { fallback: h('p', null, 'loading reviews') }, h(Reviews)))
const t0 = Date.now(); let n = 0
const out = new Writable({ write(chunk, _, cb) { console.log(`+${String(Date.now() - t0).padStart(3)}ms chunk ${++n}: ${chunk.toString().replace(/<script>.*<\/script>/s, '<script>$RC…</script>').slice(0, 130)}`); cb() } })
const { pipe } = renderToPipeableStream(h(App), { onShellReady() { console.log(`+${Date.now() - t0}ms onShellReady`); pipe(out) }, onAllReady() { console.log(`+${Date.now() - t0}ms onAllReady`) } })
```

### Options

- A) One chunk at about +204 ms: `<main>` with `<ul id="reviews">` inline, no template or script, after `onShellReady` and `onAllReady` fire together
- B) Chunk 1 at about +4 ms with `<template id="B:0">` and the fallback; chunk 2 at about +205 ms with `<div hidden id="S:0">` and a `$RC` script
- C) Chunk 1 at about +4 ms with the fallback; chunk 2 at about +205 ms re-sends the whole `<main>` with the reviews in place of the fallback
- D) Chunk 1 at about +4 ms with the fallback; chunk 2 at about +205 ms with the bare `<ul>`, which `hydrateRoot` moves into place on the client

### Answer

B

### Why

The shell is everything outside the suspended boundary, plus the fallback and
a marker; `onShellReady` fires "right after the initial shell has been
rendered", and the later content streams "along with the inline `<script>`
tags that replace the HTML loading fallbacks with the content" (react.dev).
The swap is done by that inline script in the same response, before and
without hydration. Probe: with JavaScript disabled the inline swap never runs
and the fallback stays; `onAllReady` exists for that case, "for crawlers and
static generation", at the cost of any progressive loading.

### Why not

- A) Assumes the render waits for the slowest boundary; the shell is flushed as soon as it is ready.
- C) Assumes the second chunk replaces the document; it appends hidden content and a script that moves it into the template's place.
- D) Assumes the client's React does the swap; the `$RC` script does it, which is why the reviews appear before hydration.

### Verified-output

```
+3ms onShellReady
+  4ms chunk 1: <main><h1>Product 42</h1><!--$?--><template id="B:0"></template><p>loading reviews</p><!--/$--></main><script>$RC…</script>
+204ms onAllReady
+205ms chunk 2: <div hidden id="S:0"><ul id="reviews"><li>4.6 stars</li></ul></div><script>$RC…</script>
```

Node v22.22.3, react-dom 19.3.0 (darwin/arm64).

### Probe

A crawler that runs no JavaScript fetches the page. What does it index, and which callback would you stream from for it?

## frontend-engineering-BR-01-rendering-strategy-defense-q10

```yaml
id: frontend-engineering-BR-01-rendering-strategy-defense-q10
format: what-breaks
difficulty: 5
tags: [ssr-at-scale, cdn-cache, stale-while-revalidate]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control
last-verified: 2026-09-28
status: verified
```

### Stem

You chose per-request SSR for the catalog; at 5,000 rps the render fleet
runs at 60% and a campaign burst to 12,000 rps saturated it. Pick the change
that keeps SSR defensible.

Constraints: 95% of catalog traffic is anonymous and identical per URL;
200,000 pages; a full static build takes 40 minutes; a page may be stale for
up to 10 minutes; the fleet cannot grow this quarter.

### Scenario

The burst doubles queue depth at the renderers, p95 TTFB passes 4 s and the
health checks start failing.

### Options

- A) Add renderers automatically when queue depth rises, with a pool sized for the 12,000 rps burst
- B) Move the catalog to static generation at build time and rebuild it on a schedule
- C) Render the catalog on the client from a JSON API that the CDN caches per URL
- D) Send `s-maxage=60, stale-while-revalidate=600` on anonymous catalog responses

### Answer

D

### Why

`stale-while-revalidate` "indicates that the cache could reuse a stale
response while it revalidates it" (MDN), so within the 10-minute allowance a
burst is served from the CDN's copies and each URL costs the origin one
render per minute at most, in the background. Identical-per-URL responses are
what makes the copy correct for 95% of traffic. Probe: the logged-in 5% must
not be served from that copy, so their responses go out with `private` (or
the personalized parts leave the response, as in q02), and the cache key must
distinguish them, which is a `Vary` or a separate path.

### Tradeoffs

- A) wins when the fleet can grow — here it cannot this quarter, and a burst of 2.4x would need 2.4x the renderers on standby.
- B) wins when the catalog fits the build — here 40 minutes per build against a 10-minute staleness bound.
- C) breaks at the first paint — 200,000 pages lose their server HTML, and the JSON-to-DOM step moves the render cost onto mobile devices.
- D) fits — accept: a page can be 10 minutes stale after a change, and the CDN becomes part of the correctness argument, so purges and `Vary` are now your responsibility.

### Probe

Logged-in users see their own prices on the same URLs. How do they stay out of the shared copy?
