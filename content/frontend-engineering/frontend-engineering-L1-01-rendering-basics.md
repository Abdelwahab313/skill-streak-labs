---
lesson: frontend-engineering-L1-01-rendering-basics
title: "Rendering basics: CSR, SSR, static"
skill: frontend-engineering
track: rendering-state
level: L1
status: verified
version-pin: "React 19.3.0, react-dom 19.3.0, Next.js 16.3.6 docs, Node v22.22.3 — npm, 2026-09-28 (code items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L1-01-rendering-basics-q01

```yaml
id: frontend-engineering-L1-01-rendering-basics-q01
format: mcq
difficulty: 1
tags: [static-rendering, build-time, marketing-site]
source: https://web.dev/articles/rendering-on-the-web
last-verified: 2026-09-28
status: verified
```

### Stem

Your 2-person team is rebuilding the company's 40-page marketing site; the
copy changes about twice a month through a pull request, and every page is
the same for every visitor. Pick how the pages get rendered.

Constraints: no server to operate, only a CDN; link previews in chat apps
must show the page title and image.

### Options

- A) Serve one HTML shell from the CDN and render each page in the browser from JSON
- B) Render every page to HTML at build time and put the files on the CDN
- C) Run a Node server that renders each page's HTML on every request
- D) Run a Node server that renders on request and caches each page for 60 seconds

### Answer

B

### Why

Static rendering "happens at build time" (web.dev): with 40 pages that change
twice a month and no per-visitor content, a build produces complete HTML that
a CDN serves with no server to run. Chat-app previews read the HTML they
fetch, so the title and image must be in that HTML rather than produced later
by JavaScript, which rules out an empty shell.

### Tradeoffs

- A) breaks at the link preview fetch — the shell HTML holds no page content, and web.dev defines CSR as rendering "in a browser, using JavaScript", which a preview fetcher does not run.
- B) fits — accept: a rebuild and redeploy for every copy change, about twice a month. Complete HTML sits on the CDN with nothing to operate.
- C) wins when pages differ per request, which web.dev names as the case static rendering serves badly — here nothing is personalized, and the constraint allows no server.
- D) wins when content changes every few minutes and a server is available — here the 60-second cache is a server to run for pages that change twice a month.

## frontend-engineering-L1-01-rendering-basics-q02

```yaml
id: frontend-engineering-L1-01-rendering-basics-q02
format: mcq
difficulty: 2
tags: [ssr, personalization, first-paint]
source: https://web.dev/articles/rendering-on-the-web
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is building the account dashboard for a bank: every visit is
logged in, the numbers differ per customer and change between visits, and
product wants the first paint to already show the customer's balance rather
than a spinner.

Constraints: a Node server is already part of the stack; search engines will
never see the page.

### Options

- A) Prerender the dashboard at build time and fill in the balance with client-side JavaScript after load
- B) Serve a client-side app that requests the balance JSON after the bundle has loaded
- C) Render the dashboard HTML on the server for each request, with the balance already in it
- D) Prerender a dashboard per customer at build time and rebuild when balances change

### Answer

C

### Why

web.dev defines SSR as "rendering an app on the server to send HTML, rather
than JavaScript, to the client", and names pages that need personalization
as the case static rendering does not serve. With data that differs per
customer and per visit, the only way for the first paint to carry the
balance is to produce that HTML when the request arrives.

### Tradeoffs

- A) breaks at the first paint — the prerendered HTML holds a placeholder, so the balance appears only after the bundle runs, which is the spinner product rejected.
- B) wins when there is no server and a blank-then-filled first paint is acceptable — here a server exists and product requires the numbers in the first paint.
- C) fits — accept: server CPU on every visit and a Node process to keep up; the HTML that arrives already contains the balance.
- D) breaks at the build — a page per customer cannot be produced ahead of time when its numbers change between visits.

## frontend-engineering-L1-01-rendering-basics-q03

```yaml
id: frontend-engineering-L1-01-rendering-basics-q03
format: mcq
difficulty: 2
tags: [isr, revalidate, static-rendering]
source: https://nextjs.org/docs/app/guides/incremental-static-regeneration
last-verified: 2026-09-28
status: verified
```

### Stem

Your news site runs on Next.js 16 with 200,000 article pages; editors fix
typos a few times an hour and a full build takes 40 minutes. Pick how
article pages are produced.

Constraints: a fix must be visible within about a minute; the same HTML is
served to every reader; traffic spikes 20× on breaking news.

### Options

- A) Prerender every article at build time and start a full rebuild whenever an editor saves
- B) Render each article on the server for every request, with no cache in front
- C) Prerender articles with `revalidate = 60`, so a stale page regenerates in the background
- D) Serve a client-side shell that fetches the article JSON on every page view

### Answer

C

### Why

The Next.js ISR guide lists exactly this need: "Update static content without
rebuilding the entire site" and "Handle large amounts of content pages
without long next build times". After the revalidate window, the next request
"will still return the cached (now stale) page" while a new version
generates in the background, so readers always get a prebuilt page and a fix
shows within about a minute.

### Tradeoffs

- A) breaks at the second typo fix of the hour — each save queues a 40-minute rebuild, so fixes wait far longer than a minute.
- B) wins when every read must reflect the very latest edit — here a minute of staleness is allowed, and rendering 20× spike traffic per request is server load for identical output.
- C) fits — accept: a reader who arrives just after the minute still gets the stale page once, and the first request for each article pays the render.
- D) wins when each reader sees different content — here everyone gets the same article, and the shell puts the text behind a bundle download and a JSON round trip.

## frontend-engineering-L1-01-rendering-basics-q04

```yaml
id: frontend-engineering-L1-01-rendering-basics-q04
format: predict-output
difficulty: 2
tags: [render-to-string, use-effect, server-render]
source: https://react.dev/reference/react/useEffect
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate expects the server-rendered HTML of this component to say
`client`, because the effect "runs right after mount". What does the script
print?

### Code

```js
import React, { useState, useEffect } from 'react'
import { renderToString } from 'react-dom/server'

function Clock() {
  const [phase, setPhase] = useState('server')
  useEffect(() => { setPhase('client') }, [])
  return React.createElement('p', null, phase)
}

console.log(renderToString(React.createElement(Clock)))
```

### Options

- A) `<p>server</p>`
- B) `<p>client</p>`
- C) `<p></p>`
- D) An error about effects on the server

### Answer

A

### Why

react.dev: "Effects only run on the client. They don't run during server
rendering." `renderToString` produces one synchronous render pass of the
initial state, so the `setPhase('client')` never happens on the server; the
HTML carries `server`, and only after hydration does the effect run in the
browser and re-render to `client`.

### Why not

- B) Assumes effects are part of the render output; they run after a commit in the browser, which the server never performs.
- C) Assumes state is empty until an effect fills it; the `useState` initial value is rendered.
- D) Declaring an effect on the server is allowed; React simply does not run it there.

### Verified-output

```
<p>server</p>
```

Node v22.22.3, react 19.3.0, react-dom 19.3.0 (darwin/arm64).

## frontend-engineering-L1-01-rendering-basics-q05

```yaml
id: frontend-engineering-L1-01-rendering-basics-q05
format: debug-snippet
difficulty: 2
tags: [hydration-mismatch, non-deterministic-render, ssr]
source: https://react.dev/reference/react-dom/client/hydrateRoot
last-verified: 2026-09-28
status: verified
```

### Stem

After moving the price widget to SSR, the browser console shows the error
below on every load, and the price flickers. What is wrong with the
component?

### Code

```jsx
function Price() {
  const cents = 1999 + Math.floor(Math.random() * 100)
  return <p>Today: ${(cents / 100).toFixed(2)}</p>
}
```

```
server html: <p>Today: $<!-- -->20.61</p>
client html: <p>Today: $20.49</p>
Hydration failed because the server rendered text didn't match the client.
```

### Options

- A) Hydration needs `createRoot` instead of `hydrateRoot` when the markup was produced by `renderToString` on the server
- B) The render produces a different value on the server than on the client, so the two trees cannot be matched
- C) The `<!-- -->` marker the server inserted between text nodes is invalid HTML and has to be stripped before hydration
- D) `toFixed` rounds differently in Node and in the browser, so the number must be formatted on the server only and sent as text

### Answer

B

### Why

Hydration attaches React to existing HTML and expects the client's first
render to produce the same tree; react.dev says to "treat mismatches as bugs
and fix them". `Math.random()` gives the server one number and the client
another, so the text differs and React discards the server HTML and
re-renders, which is the flicker. Compute the value once on the server and
pass it as a prop, or render it after mount.

### Why not

- A) `createRoot` would throw the server HTML away on every load; `hydrateRoot` is the right call, the input is what differs.
- C) The comment marker is how React separates adjacent text nodes in server output; it hydrates fine.
- D) Both runtimes format identically; the input to `toFixed` is what differs.

### Verified-output

```
--- random price
server html: <p>Today: $<!-- -->20.61</p>
client html: <p>Today: $20.49</p>
recoverable: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used:
```

React 19.3.0, react-dom 19.3.0, vitest 5.0.2, jsdom 30.1.1, Node v22.22.3;
`renderToString` output injected into a `div`, then `hydrateRoot` with an
`onRecoverableError` logger (first line of the message shown).

## frontend-engineering-L1-01-rendering-basics-q06

```yaml
id: frontend-engineering-L1-01-rendering-basics-q06
format: what-breaks
difficulty: 2
tags: [window-undefined, hydration-mismatch, ssr]
source: https://react.dev/reference/react-dom/client/hydrateRoot
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is turning a client-only React app into an SSR app, and the
sidebar component crashes the server render. Pick the fix.

Constraints: the sidebar starts expanded on screens 768 px and wider and
collapsed below; the server sees no viewport; the sidebar's links must be in
the server HTML so they work before the bundle loads; no hydration errors are
allowed in the console.

### Scenario

```
ReferenceError: window is not defined
    at Sidebar (sidebar.jsx:2)   // const wide = window.innerWidth >= 768
```

### Options

- A) Guard the read: `typeof window !== 'undefined' ? window.innerWidth >= 768 : true`
- B) Start with `wide = true` in state and update it from `window.innerWidth` in a `useEffect`
- C) Render the sidebar only on the client by importing it with `ssr: false`, so the server never runs it
- D) Send the viewport width to the server in a cookie on first load and read it during the server render

### Answer

B

### Why

Effects only run on the client, so reading `window` there never touches the
server and the first client render matches the server HTML; react.dev's
hydration troubleshooting uses exactly this shape, a `useEffect` that flips
state after mount so "the initial render pass will render the same content as
the server". The guard fixes the crash but not the mismatch: in the rerun
below the server rendered `expanded` and a 375 px client rendered
`collapsed`, which React reports as a hydration failure.

### Tradeoffs

- A) breaks at the first phone visit — the server picks `expanded`, the 375 px client picks `collapsed`, and hydration fails on the text mismatch (reproduced below).
- B) fits — accept: phones show the expanded sidebar for one frame before the effect collapses it.
- C) wins when the component has no useful server output at all — here the sidebar's links must be in the server HTML, and `ssr: false` leaves a hole until the bundle runs.
- D) wins when the server can trust a layout hint per visitor and the team accepts a wrong guess on the very first request, which has no cookie yet — here every hydration error is a bug.

### Verified-output

```
no guard:   ReferenceError: window is not defined
with guard: <aside>expanded</aside>
--- window guard, client width 375
server html: <aside>expanded</aside>
client html: <aside>collapsed</aside>
recoverable: Hydration failed because the server rendered text didn't match the client. As a result this tree will be regenerated on the client. This can happen if a SSR-ed Client Component used:
```

Server render in plain Node v22.22.3 (react-dom 19.3.0 `renderToString`);
hydration in vitest 5.0.2 with jsdom 30.1.1 and `window.innerWidth` set to
375.

## frontend-engineering-L1-01-rendering-basics-q07

```yaml
id: frontend-engineering-L1-01-rendering-basics-q07
format: order-steps
difficulty: 1
tags: [hydration, ssr, page-load]
source: https://web.dev/articles/rendering-on-the-web
last-verified: 2026-09-28
status: verified
```

### Stem

A product page is server-rendered with React and hydrated in the browser.
Order what happens from the request to the first click that does something.

### Steps

- A) The server renders the page to HTML and sends it
- B) The browser paints the HTML; text and images are visible, buttons do nothing yet
- C) The JavaScript bundle finishes downloading
- D) `hydrateRoot` walks the existing DOM and attaches event handlers
- E) The user's click on "Add to cart" runs the handler

### Answer

A, B, C, D, E

### Why

SSR sends HTML "rather than JavaScript", so the browser can paint before
any bundle arrives. web.dev defines hydration as "running client-side
scripts to add application state and interactivity to server-rendered HTML",
which needs the bundle first; until that script runs, the painted buttons
have no handlers. The gap between B and D is the window where a page looks
ready but ignores clicks.

## frontend-engineering-L1-01-rendering-basics-q08

```yaml
id: frontend-engineering-L1-01-rendering-basics-q08
format: debug-snippet
difficulty: 2
tags: [hydration, dead-click, bundle-size]
source: https://web.dev/articles/rendering-on-the-web
last-verified: 2026-09-28
status: verified
```

### Stem

Support logs say "Add to cart does nothing" on low-end phones, then works
if you tap again a few seconds later. The timeline below is from one such
session on the server-rendered product page. Which diagnosis fits?

### Code

```
0.30 s  GET /p/8812            200  text/html        41 KB
0.55 s  first paint: product image, price, "Add to cart" button visible
1.05 s  user taps "Add to cart"                         (nothing happens)
2.40 s  GET /static/app.7f1c.js 200  javascript      1.2 MB   done
2.55 s  hydrateRoot complete; handlers attached
3.10 s  user taps "Add to cart" again                   (item added)
```

### Options

- A) Handlers attach only after the 1.2 MB bundle at 2.55 s, so the 1.05 s tap hits a button with no listener
- B) The server rendered the button `disabled` until stock was confirmed, and the stock request returned at about 3 s
- C) The CDN served a stale HTML page whose button pointed at an old cart endpoint that now returns 404
- D) The tap at 1.05 s was swallowed by a 300 ms double-tap delay on the phone, so the browser never fired a click

### Answer

A

### Why

SSR delivers HTML the browser paints before any script runs; interactivity
arrives only with hydration, which web.dev defines as running client-side
scripts "to add application state and interactivity to server-rendered
HTML". The timeline shows the bundle landing at 2.40 s and handlers at
2.55 s, so a tap at 1.05 s reaches a button React has not attached to yet.
Shrinking or splitting the 1.2 MB bundle narrows the dead window.

### Why not

- B) A disabled button would be visible as such and stay dead after stock confirmed; the log shows no stock request and the second tap works right after hydration.
- C) A wrong endpoint fails on every tap, including the one at 3.10 s that succeeded.
- D) The tap delay is a few hundred milliseconds; the dead window here is 2 seconds and ends exactly at hydration.

## frontend-engineering-L1-01-rendering-basics-q09

```yaml
id: frontend-engineering-L1-01-rendering-basics-q09
format: cloze-config
difficulty: 2
tags: [isr, revalidate, next-js]
source: https://nextjs.org/docs/app/guides/incremental-static-regeneration
last-verified: 2026-09-28
status: verified
```

### Stem

Your Next.js 16 blog prerenders posts, and editors accept that a correction
may take up to a minute to appear. Fill in the value so a post page is
regenerated in the background once it is that old.

### Config

```ts
// app/blog/[id]/page.tsx
export const revalidate = ____

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const post = await fetch(`https://api.example.com/blog/${id}`).then((r) => r.json())
  return <main><h1>{post.title}</h1><p>{post.content}</p></main>
}
```

### Answer

`60`

### Why

`revalidate` is in seconds; the ISR guide's minimal example sets
`export const revalidate = 60` and describes the effect: after 60 seconds the
next request "will still return the cached (now stale) page" while the page
regenerates in the background, and the request after that gets the new
version. A minute of accepted staleness maps to 60.

## frontend-engineering-L1-01-rendering-basics-q10

```yaml
id: frontend-engineering-L1-01-rendering-basics-q10
format: mcq
difficulty: 2
tags: [server-components, client-components, use-client]
source: https://nextjs.org/docs/app/getting-started/server-and-client-components
last-verified: 2026-09-28
status: verified
```

### Stem

Your Next.js 16 product page queries Postgres for the product and renders
it; the new quantity stepper needs `useState` and `onClick`. How do you
split the page?

Constraints: the database client must never reach the browser bundle; the
stepper is the only interactive part.

### Options

- A) Keep the page a Server Component and move the stepper into its own file marked `'use client'`
- B) Mark the page `'use client'` and keep the Postgres query in it, since Next.js strips server code from the bundle
- C) Mark the page `'use client'` and move the Postgres query into a `useEffect` that calls an API route
- D) Keep everything server-side and implement the stepper with a `<form action>` that re-renders the page on each click

### Answer

A

### Why

The Next.js guide splits the two by capability: use Server Components to
"fetch data from databases or APIs close to the source", and Client
Components "when you need: state and event handlers", such as `onClick`.
`'use client'` marks a boundary in the module graph, so the smallest
boundary, the stepper alone, keeps the query on the server and ships only
the stepper's code to the browser.

### Tradeoffs

- A) fits — accept: one more file and props crossing the boundary must be serializable. The query stays on the server; only the stepper ships as JavaScript.
- B) breaks at the build — a `'use client'` module and everything it imports are bundled for the browser, so the database client is pulled into the client graph.
- C) wins when the data is per-user and must be fetched after load anyway — here the product renders fine on the server, and the effect adds an API route plus a spinner.
- D) wins when the interaction is a plain submit with no local state — a quantity stepper updating on every click makes a full server round trip per tap.

## frontend-engineering-L1-01-rendering-basics-q11

```yaml
id: frontend-engineering-L1-01-rendering-basics-q11
format: mcq
difficulty: 2
tags: [hybrid-rendering, static-plus-client, live-data]
source: https://nextjs.org/docs/app/guides/incremental-static-regeneration
last-verified: 2026-09-28
status: verified
```

### Stem

Your catalog has 20,000 product pages whose text and images change weekly,
plus one "In stock: 3" counter that changes every few seconds. Pick how the
page is produced.

Constraints: the counter must show the live count as of the page view, never
a cached value, and may fill in a moment after the rest of the page; the
origin is sized to serve a small JSON endpoint, not to render full product
pages on every request; the rest of the page is identical for everyone.

### Options

- A) Render the whole page on the server for every request, reading the stock count each time
- B) Prerender the pages with `revalidate = 1`, so the counter is never more than a second old
- C) Rebuild the whole site every minute so the counter in the HTML stays current
- D) Prerender the page and fetch the counter from a small stock endpoint after load

### Answer

D

### Why

Static output fits the 20,000 pages that change weekly; the counter is the
one piece with a different lifetime. The ISR guide explains why a short
revalidate does not deliver freshness: after the window, the next request
"will still return the cached (now stale) page" and regeneration happens in
the background, so a prerendered counter is always the previous value. A
client fetch after load asks for the count at the moment the page shows.

### Tradeoffs

- A) wins when the origin can afford to render every product page per request and the count must be in the first paint — here the origin is sized only for a small JSON endpoint, and the count may arrive a moment later.
- B) breaks at the request after the window — ISR serves the stale page and regenerates in the background, so the counter shown is the old count, never the current one.
- C) breaks at build duration — a site of 20,000 pages does not rebuild inside a minute, so the counter is stale by more than the interval anyway.
- D) fits — accept: the counter appears a moment after the page, and a small endpoint must handle a request per page view.

## frontend-engineering-L1-01-rendering-basics-q12

```yaml
id: frontend-engineering-L1-01-rendering-basics-q12
format: mcq
difficulty: 1
tags: [csr, internal-tool, spa]
source: https://web.dev/articles/rendering-on-the-web
last-verified: 2026-09-28
status: verified
```

### Stem

You are the only developer on an internal support console: everything sits
behind login, agents keep one tab open all day, and every screen is a
per-agent, constantly changing queue. Pick the rendering approach.

Constraints: no search engine or link preview will ever see it; you can host
static files but would rather not run a render server.

### Options

- A) Server-rendered HTML per request from a Node render server
- B) Prerender every screen at build time and refresh the data client-side
- C) Prerender with a revalidation window so screens regenerate in the background
- D) A client-side app served as static files, fetching JSON for each screen

### Answer

D

### Why

web.dev defines CSR as "rendering an app in a browser, using JavaScript to
modify the DOM"; its known cost is that content appears only after the
bundle runs, and its known limit is what crawlers and preview fetchers see.
Neither matters for a logged-in console open all day, and with per-agent,
constantly changing screens there is nothing to prerender, so static files
plus JSON is the whole stack.

### Tradeoffs

- A) wins when first paint with data matters or when pages must be readable without JavaScript — here neither holds, and it adds the render server you would rather not run.
- B) breaks at the build — every screen is per-agent and changes constantly, so build-time HTML would be an empty frame for every route.
- C) breaks at personalization — a regenerated page is shared by every agent, but each agent's queue differs.
- D) fits — accept: a blank page until the bundle loads, paid once per day per agent, and a JSON round trip per screen.
