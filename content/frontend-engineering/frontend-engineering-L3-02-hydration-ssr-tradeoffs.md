---
lesson: frontend-engineering-L3-02-hydration-ssr-tradeoffs
title: Hydration & SSR tradeoffs
skill: frontend-engineering
track: rendering-state
level: L3
status: verified
version-pin: "React 19.3.0, react-dom 19.3.0, jsdom 30.1.1, Node v22.22.3 — npm, 2026-09-28 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q01

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q01
format: mcq
difficulty: 3
tags: [streaming-ssr, suspense-shell, lcp]
source: https://react.dev/reference/react-dom/server/renderToPipeableStream
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is rebuilding a product page on React 19 with a Node server: title,
hero image and price come from an API at 80 ms p95, reviews from a service at
1.4 s p95; the pages are indexed by search engines, prices change hourly and
stock changes by the minute. Pick the rendering strategy.

Constraints: p75 LCP under 2.5 s on mid-range Android over 4G; title, hero
and price must be in the initial HTML; 3 devs; no edge compute this quarter.

### Options

- A) Client-render from a static shell: the bundle fetches price, stock and reviews after it loads and shows skeleton placeholders until each of them arrives
- B) Server-render the whole page per request and send it once every data call has returned, with a 60-second CDN cache on the HTML
- C) Prerender every product page at build time and trigger a rebuild of the catalogue whenever a price or stock change is published
- D) Server-render and stream: title, hero and price in the shell, reviews in a Suspense boundary that streams in when its data resolves

### Answer

D

### Why

Everything outside a Suspense boundary is the shell, and `onShellReady` fires
as soon as it is rendered; React then streams each boundary's HTML with an
inline script that swaps out its fallback (react.dev, renderToPipeableStream).
The shell here needs only the 80 ms call, so the hero `<img>` reaches the
preload scanner in the first bytes, which web.dev names as the main LCP
benefit of server rendering. The 1.4 s reviews call no longer sits in front
of the first byte.

### Tradeoffs

- A) breaks at LCP resource discovery — the hero `<img>` is added by JavaScript after the bundle runs, so the browser's preload scanner cannot start it from the HTML, and the price is missing from the indexed HTML.
- B) wins when every data dependency answers well under the LCP budget — here the first byte waits on the 1.4 s reviews call, so TTFB alone spends over half of the 2.5 s.
- C) wins when prices and stock change on a release cadence — here stock changes by the minute, so the prerendered page is stale from the moment it is built.
- D) fits — accept: once the shell streams, the status code is fixed, and crawlers see the reviews only if their requests wait for `onAllReady`. The shell leaves the server after the 80 ms call and the reviews swap in later.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q02

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q02
format: predict-output
difficulty: 3
trap: true
tags: [hydration-mismatch, date-now, client-regeneration]
source: https://react.dev/reference/react-dom/client/hydrateRoot
last-verified: 2026-09-28
status: verified
```

### Stem

QA sees a hydration error on a "Rendered at" stamp, and nobody on the team
can say what the DOM holds afterwards. This script server-renders the
component, hydrates it under jsdom and prints the result; what does it print
after the two HTML lines?

### Code

```js
import { JSDOM } from 'jsdom'
import React from 'react'
import { renderToString } from 'react-dom/server'

function Stamp() {
  return React.createElement('span', null, 'Rendered at ', String(Date.now()))
}
const html = renderToString(React.createElement(Stamp))          // server pass
const dom = new JSDOM(`<!doctype html><html><body><div id="root">${html}</div></body></html>`)
globalThis.window = dom.window
globalThis.document = dom.window.document
const { hydrateRoot } = await import('react-dom/client')      // client pass
const errors = []
console.error = (...a) => errors.push(a.map(String).join(' '))
hydrateRoot(document.getElementById('root'), React.createElement(Stamp))
await new Promise((r) => setTimeout(r, 100))
console.log('server html:', html)
console.log('client dom :', document.getElementById('root').innerHTML)
for (const e of errors) console.log(e.split('\n')[0])
```

### Options

- A) Nothing more: the DOM keeps the server's number until the next state update, because hydration attaches handlers without comparing existing text
- B) A warning only: React patches the text node to the client's number in place and keeps the server-rendered `<span>` exactly as it is
- C) An error that the server text did not match the client, and the tree is regenerated on the client with the client's number
- D) An uncaught error: the root keeps the server HTML and no event handlers are attached until the page is reloaded by the user

### Answer

C

### Why

`hydrateRoot` "expects the rendered content to be identical with the
server-rendered content" and in development reports mismatches (react.dev).
The error names `Date.now()` as a cause, and its own text says the tree "will
be regenerated on the client": the server's span is thrown away and the
client's render replaces it, which is why the DOM ends with the later number.
The cost is the client re-render of that subtree, not a broken root.

### Why not

- A) React compares the server text during hydration; the mismatch is reported and the subtree is re-rendered rather than kept.
- B) React does not patch text content in place on a mismatch; it regenerates the tree on the client.
- D) The error is recoverable: React recovers by client-rendering the mismatched tree, so handlers are attached and the page works.

### Verified-output

```
server html: <span>Rendered at <!-- -->1790588854780</span>
client dom : <span>Rendered at 1790588854858</span>
Error: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used:
```

Node v22.22.3, react 19.3.0, react-dom 19.3.0 (development build), jsdom 30.1.1; the error text continues with the list of causes (`typeof window` branches, `Date.now()`, locale formatting, external data without a snapshot).

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q03

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q03
format: debug-snippet
difficulty: 3
tags: [typeof-window, two-pass-render, hydration-mismatch]
source: https://react.dev/reference/react-dom/client/hydrateRoot
last-verified: 2026-09-28
status: verified
```

### Stem

A PR shows a shipping label that reads "Ships in UTC" for crawlers and
"Ships in your local time" for people, and every page view logs the error
below the code. What is the fix?

Constraints: crawlers must find the UTC label in the HTML; the local-time
label must replace it once the page is interactive.

### Code

```jsx
function ShippingLabel({ cents }) {
  const isClient = typeof window !== 'undefined'
  return (
    <p>
      {isClient ? 'Ships in your local time' : 'Ships in UTC'} — {(cents / 100).toFixed(2)}
    </p>
  )
}
```

```
Error: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used:

- A server/client branch `if (typeof window !== 'undefined')`.
```

### Options

- A) Read `isClient` from state that an effect sets to true, so the first client render matches the HTML and a second pass swaps the label
- B) Add `suppressHydrationWarning` to the `<p>` so React accepts the difference on that element and shows the local-time label after hydration
- C) Wrap the component in `<Suspense>` and call `use(browser())` inside it so the server skips it and the browser renders the label
- D) Move the component into a file that starts with `'use client'` so it renders only in the browser and never on the server

### Answer

A

### Why

The tree passed to `hydrateRoot` "needs to produce the same output as it did
on the server", and `typeof window` checks are listed among the most common
causes of mismatch (react.dev). The documented way to render something
different on the client is two-pass rendering: state starts as the server
value, an effect flips it, and "an additional pass will happen synchronously
right after hydration". In the rerun below the two-pass version hydrated with
zero errors and ended with the local-time label.

### Why not

- B) It silences the warning for that element only, and "React will not attempt to patch mismatched text content", so the UTC label stays in the DOM after hydration.
- C) The server then emits the boundary's fallback instead of the label, so the crawler sees no UTC label in the HTML.
- D) `'use client'` marks a module for the client bundle; such components are still prerendered to HTML, which is why the error itself speaks of an "SSR-ed Client Component".

### Verified-output

```
--- branch
server html: <p>Ships in UTC<!-- --> — <!-- -->19.99</p>
client dom : <p>Ships in your local time — 19.99</p>
Error: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used:
--- twopass
server html: <p>Ships in UTC</p>
client dom : <p>Ships in your local time</p>
errors     : 0
```

Node v22.22.3, react 19.3.0, react-dom 19.3.0, jsdom 30.1.1; `renderToString` for the server pass, then `hydrateRoot` under jsdom. `branch` is the code above; `twopass` uses `useState(false)` plus `useEffect(() => setIsClient(true), [])`.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q04

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q04
format: what-breaks
difficulty: 4
tags: [streaming-status-code, shell, soft-404]
source: https://react.dev/reference/react-dom/server/renderToPipeableStream
last-verified: 2026-09-28
status: verified
```

### Stem

Your product page streams with `renderToPipeableStream`; the SKU lookup lives
in a component inside a Suspense boundary and throws `NotFoundError` for
unknown SKUs, and Search Console now reports thousands of soft 404s. Pick the
change.

Constraints: streaming stays on for valid pages; unknown SKUs must answer 404
for users and crawlers alike; plain Node with `react-dom/server`, no framework,
no bot detection.

### Scenario

For `GET /p/unknown-sku`, `onShellReady` fires and pipes with status 200; the
lookup throws inside the boundary later, the client retries and throws again,
and the error boundary renders "Product not found" under a 200.

### Options

- A) Set a `didError` flag in `onError` and choose the status in `onShellReady` from it, so a lookup failure that has happened by then becomes a 404 response
- B) Move the SKU lookup into the shell, above every Suspense boundary, so an unknown SKU fails in `onShellError` where the status is still yours to set
- C) Call `abort()` from `onError` and write a fresh 404 response with the not-found page instead of continuing the stream
- D) Pipe in `onAllReady` for every request so the lookup's outcome is known before the first byte, then set 404 or 200 there

### Answer

B

### Why

Once streaming starts "you can no longer set the response status code"; the
docs' answer is to divide the app so that what decides the status lives in
the shell, because "if the shell errors, you'll get the `onShellError`
callback which lets you set the error status code" (react.dev). A `didError`
check in `onShellReady` covers only errors that happened before the shell was
ready, which the docs call "not exhaustive"; for anything critical, "you can
move it up into the shell".

### Tradeoffs

- A) wins when the lookup always settles before the shell is ready, so the flag is set by the time `onShellReady` runs — here it resolves after the shell flushed with 200, the case the docs mark as not exhaustive.
- B) fits — accept: the shell now waits for the SKU lookup, so its latency is added to TTFB on every product page. An unknown SKU throws before any byte is sent and `onShellError` answers 404.
- C) breaks at headers already sent — the status went out with the shell; `abort` only hands the remaining boundaries to the client to render.
- D) wins when you can tell crawlers apart and give only them the complete document — applied to every request it removes the progressive loading streaming was enabled for.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q05

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q05
format: predict-output
difficulty: 3
tags: [use-client, module-graph, server-components]
source: https://react.dev/reference/rsc/use-client
last-verified: 2026-09-28
status: verified
```

### Stem

A PR review claims the 400 kB `pricing` package now ships to the browser
because `<Cart>` is rendered inside the `'use client'` modal. Given these
three files in a React Server Components app, which modules end up in the
client bundle?

### Code

```tsx
// app/page.tsx  (no directive)
import Modal from './modal'
import Cart from './cart'
export default function Page() {
  return <Modal><Cart /></Modal>
}

// app/modal.tsx
'use client'
import { useState } from 'react'
export default function Modal({ children }) {
  const [open, setOpen] = useState(true)
  return open ? <div role="dialog">{children}<button onClick={() => setOpen(false)}>Close</button></div> : null
}

// app/cart.tsx  (no directive)
import { computeTotals } from 'pricing'
export default async function Cart() {
  const totals = computeTotals(await loadCart())
  return <p>Total {totals.grand}</p>
}
```

### Options

- A) `modal.tsx` and `cart.tsx`, because a Client Component's rendered children are compiled together with it
- B) `modal.tsx` only; `cart.tsx` and `pricing` stay on the server because the boundary follows the module graph, not the render tree
- C) `modal.tsx`, `cart.tsx` and `pricing`, because everything rendered below a `'use client'` element is evaluated on the client as well
- D) `cart.tsx` only, because it is the leaf that renders while `modal.tsx` is inlined into the server payload

### Answer

B

### Why

`'use client'` "defines the boundary between server and client code on the
module dependency tree, not the render tree" (react.dev). `modal.tsx` never
imports `cart.tsx`; `page.tsx` renders `Cart` and passes the result as
`children`, so `Cart` runs on the server and only its output is sent. The
Next.js docs state the same rule: the directive "does not apply to Server
Components passed as children or other props".

### Why not

- A) Children are passed as already rendered output, not imported, so they never enter the client module graph.
- C) Position in the render tree does not decide where a component runs; only the module graph does.
- D) `modal.tsx` holds the directive and the state hook, so it is the client module by definition.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q06

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q06
format: order-steps
difficulty: 3
tags: [two-pass-render, hydration, effects]
source: https://react.dev/reference/react-dom/client/hydrateRoot
last-verified: 2026-09-28
status: verified
```

### Stem

A component renders `isClient ? 'Is Client' : 'Is Server'` from a state
variable that an effect sets to true. Order what happens on a server-rendered
page, first to last.

### Steps

- A) The server renders the component with `isClient` false and sends "Is Server" in the HTML
- B) The browser shows that HTML before any JavaScript has loaded
- C) `hydrateRoot` runs the first client render with `isClient` still false, matching the HTML
- D) The effect runs and sets `isClient` to true
- E) React re-renders synchronously right after hydration and shows "Is Client"

### Answer

A, B, C, D, E

### Why

"The user will spend some time looking at the server-generated HTML before
your JavaScript code loads", so the HTML is visible first. The initial client
render "will render the same content as the server, avoiding mismatches, but
an additional pass will happen synchronously right after hydration"
(react.dev); the pass is triggered by the effect's state update, which is why
the docs warn that the component renders twice.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q07

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q07
format: what-breaks
difficulty: 4
tags: [browser-only, use-browser, onBrowserBailout]
source: https://react.dev/reference/react-dom/browser
last-verified: 2026-09-28
status: verified
```

### Stem

Your support chat widget reads `localStorage` and `window.matchMedia` during
render, so the team opted it out of server rendering by throwing inside a
Suspense boundary when `window` is undefined; the server's `onError` now
logs that deliberate error once per page view. Pick the change.

Constraints: React 19.3 with `renderToPipeableStream`, no framework; the
widget stays out of the server HTML; the widget reads the app's auth
context; server and client error reporting must keep catching real errors;
the server must also report each skipped widget render with its component
stack, separately from errors, for the per-route browser-only dashboard.

### Scenario

Every product page view produces one `onError` call with the deliberate
error, indistinguishable from a real render failure, and the crash dashboard
alert on `onError` volume has been muted.

### Options

- A) Call `use(browser('needs localStorage'))` in the widget so the server leaves the boundary's fallback and reports through `onBrowserBailout` instead
- B) Keep the throw but give the error its own class and filter that class out inside `onError` before it reaches the crash reporter, on every request
- C) Render the widget only after an effect sets a `mounted` flag, so the server and the first client render both output nothing for it
- D) Mount the widget in its own `createRoot` from a script that runs after `load`, outside the hydrated tree and its context

### Answer

A

### Why

"During server rendering, `use(browser())` stops rendering the component and
leaves the closest `<Suspense>` boundary's fallback in its place. In the
browser, `use(browser())` returns undefined, so the component renders
normally" (react.dev). It is offered "instead of checking `typeof window`,
waiting for an Effect to set mounted state, or using a framework option",
and the server reports it through `onBrowserBailout`, which "receives an
Error describing the browser-only render and an errorInfo object containing
the componentStack" (renderToPipeableStream reference). `onError` is left to
real failures and the dashboard gets its own signal.

### Tradeoffs

- A) fits — accept: the widget must sit inside a `<Suspense>` boundary on the server, must be a Client Component, and shows its fallback until hydration reaches it. The server bails out without an error.
- B) breaks at the client retry — with the throw, React retries on the client and "the server `onError` callback and the client `onRecoverableError` callbacks will fire", so the noise reappears in the browser reporter.
- C) wins when nothing has to be reported about the skipped render, or on a React before 19.3 — an effect-gated widget simply renders nothing on the server, so the per-route skip report the constraint asks for has no source.
- D) wins when the widget is a third-party embed that shares no state with the app — here it reads the auth context, which a separate root cannot see.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q08

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q08
format: debug-snippet
difficulty: 4
tags: [useSyncExternalStore, getServerSnapshot, ssr-error]
source: https://react.dev/reference/react/useSyncExternalStore
last-verified: 2026-09-28
status: verified
```

### Stem

Server rendering of the status bar fails with the line below the code since
this hook was added; the page works when rendered client-only. What is the
fix?

### Code

```js
const subscribe = (cb) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => { window.removeEventListener('online', cb); window.removeEventListener('offline', cb) }
}
const getSnapshot = () => navigator.onLine

export function useOnlineStatus() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
```

```
Error: Missing getServerSnapshot, which is required for server-rendered content. Will revert to client rendering.
```

### Options

- A) Guard `getSnapshot` with `typeof navigator !== 'undefined'` so it returns true when there is no browser
- B) Move the `useSyncExternalStore` call into an effect so the store is read only after the component has mounted
- C) Pass `getSnapshot` a second time as the third argument so the server has a snapshot function to call as well
- D) Pass a `getServerSnapshot` that returns the fixed value the server HTML should show, and that the client returns during hydration as well

### Answer

D

### Why

`getServerSnapshot` "will be used only during server rendering and during
hydration of server-rendered content on the client", and "if you omit this
argument, rendering the component on the server will throw an error"
(react.dev). The server snapshot must be the same on both sides, so it
returns a constant such as `true` and the real `navigator.onLine` takes over
after hydration. In the rerun below, passing the browser reader as the server
snapshot rendered "Offline" on the server and "Online" in the browser, a
hydration mismatch instead of a crash.

### Why not

- A) The server does not call `getSnapshot` at all; the missing third argument is what throws.
- B) Hooks cannot be called inside effects, and the subscription would no longer drive re-renders.
- C) Node 22 has a global `navigator` without `onLine`, so the server renders "Offline" while the browser hydrates with "Online"; the rerun shows the resulting mismatch.

### Verified-output

```
--- getServerSnapshot absent
throws: Missing getServerSnapshot, which is required for server-rendered content. Will revert to client rendering.
--- getServerSnapshot present
html: <span>Online</span>
--- getSnapshot passed as getServerSnapshot
server navigator.onLine = undefined
browser navigator.onLine = true
server html: <span>Offline</span>
client dom : <span>Online</span>
Error: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used:
```

Node v22.22.3, react 19.3.0, react-dom 19.3.0, jsdom 30.1.1; `renderToString` for the server pass, `hydrateRoot` under jsdom for the third case.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q09

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q09
format: mcq
difficulty: 3
tags: [static-shell, partial-prerendering, cookies]
source: https://nextjs.org/docs/app/getting-started/partial-prerendering
last-verified: 2026-09-28
status: verified
```

### Stem

Your marketing home page is static except for a "Welcome back, Ana" header
and a cart badge that read the session cookie; today the whole page renders
per request at 480 ms TTFB from origin. Pick the rendering setup.

Constraints: Next.js 16 App Router with Cache Components enabled and a CDN
in front; p75 TTFB target 200 ms; the personalised header may arrive after
first paint.

### Options

- A) Keep the page prerendered as a static shell and put the cookie-reading header and badge in `<Suspense>` boundaries that stream at request time
- B) Read the cookie in the page component and mark the whole route dynamic so every request renders on the server with that user's data
- C) Serve the static page and have a client component fetch the header data after hydration and render the header from state
- D) Cache the fully rendered HTML per user at the CDN, keyed on the session cookie, so repeat visits are served without the origin

### Answer

A

### Why

With Cache Components, a component that reads a runtime API such as
`cookies()` should be wrapped in `<Suspense>`: "the fallback ships with the
prerendered shell while the async work runs at request time" (nextjs.org).
The shell is static and cacheable, so the first byte does not wait for any
per-request work, and only the two holes are rendered when the request
arrives.

### Tradeoffs

- A) fits — accept: the header and badge show a fallback for the request-time gap, and any component that reads `cookies()` outside a boundary is flagged as a blocking route. The shell serves from cache and the two holes stream.
- B) breaks at the TTFB target — the response cannot start until the server has rendered with the cookie, which is today's 480 ms path.
- C) wins when the site is a static export with no server rendering at all — here the header arrives a network round trip after hydration and pops into the first viewport.
- D) wins when the personalised variants are few and shared (a handful of locales, not users) — keyed on a session cookie each entry serves one person, so the shared cache holds personal pages at a near-zero hit rate.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q10

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q10
format: mcq
difficulty: 3
tags: [hydration-mismatch, timestamps, snapshot-prop]
source: https://react.dev/reference/react-dom/client/hydrateRoot
last-verified: 2026-09-28
status: verified
```

### Stem

Your feed renders 200 "Last updated 3 min ago" labels, and since server
rendering was enabled every page logs a hydration mismatch on them because
the server clock and the browser clock differ by seconds. Pick the fix.

Constraints: the labels must be correct in the initial HTML, which crawlers
cache; no extra render pass over the feed after hydration; React 19.3.

### Options

- A) Render the labels only after an effect sets an `isClient` flag, so the server HTML shows a placeholder and the browser fills in the text
- B) Add `suppressHydrationWarning` to each `<time>` element so React accepts whatever text the server produced for it
- C) Compute each label from a `now` timestamp taken once on the server and passed down as a prop, so both renders derive the same text
- D) Move the labels into a `'use client'` component so their rendering happens only in the browser and never on the server

### Answer

C

### Why

The hydration error lists "external changing data without sending a snapshot
of it along with the HTML" as a cause; the fix is to send the snapshot. When
`now` is a prop serialized with the page, the server and the first client
render compute identical text, so there is nothing to reconcile and no second
pass (react.dev, hydrateRoot). The same rule underlies `getServerSnapshot`:
the server value travels to the client for hydration.

### Tradeoffs

- A) wins when crawlers do not need the text and the feed is short — here 200 labels re-render in the synchronous pass after hydration and the cached HTML holds placeholders.
- B) wins when a single unavoidable timestamp differs and a stale value is acceptable — the escape hatch "only works one level deep", and React does not patch mismatched text, so the server text stays after hydration.
- C) fits — accept: the label is as old as the HTML, so a reader who arrives 2 minutes later still sees the server's "now" until the next update. Both passes render the same text.
- D) breaks at hydration — Client Components are still prerendered into the HTML (the error says "SSR-ed Client Component"), so the two clocks still disagree.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q11

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q11
format: cloze-config
difficulty: 3
tags: [streaming-ssr, crawlers, onAllReady]
source: https://react.dev/reference/react-dom/server/renderToPipeableStream
last-verified: 2026-09-28
status: verified
```

### Stem

Search crawlers index your streamed product pages with the loading skeletons
in place of the reviews. Fill in the callback so crawler requests get the
finished HTML while users keep streaming.

Constraints: `isCrawler` comes from your bot detection; a crawler may wait for
all data.

### Config

```js
const { pipe } = renderToPipeableStream(<App />, {
  bootstrapScripts: ['/main.js'],
  onShellReady() {
    if (!isCrawler) {
      response.statusCode = didError ? 500 : 200
      response.setHeader('content-type', 'text/html')
      pipe(response)
    }
  },
  ____() {
    if (isCrawler) {
      response.statusCode = didError ? 500 : 200
      response.setHeader('content-type', 'text/html')
      pipe(response)
    }
  },
  onError(error) { didError = true; console.error(error) },
})
```

### Answer

`onAllReady`

### Why

`onAllReady` "fires when all rendering is complete, including both the shell
and all additional content", and the docs offer it "instead of `onShellReady`
for crawlers and static generation"; starting the stream there means "you
won't get any progressive loading. The stream will contain the final HTML"
(react.dev). The price is that the crawler waits for the slowest boundary,
and an error in one of them can delay or fail the whole document.

## frontend-engineering-L3-02-hydration-ssr-tradeoffs-q12

```yaml
id: frontend-engineering-L3-02-hydration-ssr-tradeoffs-q12
format: what-breaks
difficulty: 4
tags: [suspense-shell, lcp, streaming-ssr]
source: https://react.dev/reference/react-dom/server/renderToPipeableStream
last-verified: 2026-09-28
status: verified
```

### Stem

To turn on streaming, a teammate wrapped the whole app in one root
`<Suspense fallback={<Spinner />}>`; field FCP improved, but p75 LCP got
worse and users watch a spinner for about 1.2 s. Pick the change.

Constraints: layout, hero and price data resolve in under 100 ms; reviews
and recommendations take 0.9 to 1.4 s; the LCP element is the hero image;
the page has no bot detection.

### Scenario

The shell React sends is only the spinner; the hero `<img>` tag reaches the
browser when the whole tree resolves at about 1.2 s, so the LCP resource
starts loading then.

### Options

- A) Keep the root boundary and preload the hero image with a `<link rel="preload">` in the document head so it downloads during the spinner
- B) Keep the root boundary and pipe the stream in `onAllReady` so the page arrives complete and the spinner is never shown
- C) Remove the root boundary and wrap only the reviews and recommendations, so the shell is the layout, hero and price
- D) Drop streaming: render with `renderToString` once all data has resolved and send one complete document

### Answer

C

### Why

"If you wrap the whole app into a `<Suspense>` boundary at the root, the
shell will only contain that spinner", and the docs advise placing boundaries
"so that the shell feels minimal but complete, like a skeleton of the entire
page layout" (react.dev). With the fast data in the shell, the hero `<img>`
is in the first bytes and the browser's preload scanner starts the LCP
resource at once, instead of at 1.2 s.

### Tradeoffs

- A) breaks at element render delay — the bytes arrive early, but the `<img>` is not in the DOM until the boundary resolves at about 1.2 s, so the time moves from load duration to render delay.
- B) wins when the request comes from a crawler that can wait — for users it delays the first byte to the slowest call, 1.4 s, so the hero is later than today.
- C) fits — accept: two fallbacks to design and a shell that waits for the 100 ms price data. The hero tag ships in the shell and its download starts with the first stylesheet.
- D) wins when every data source is uniformly fast — here it waits for the 1.4 s call before sending anything, and web.dev notes `renderToString` is synchronous and single-threaded on the server.
