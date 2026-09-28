---
lesson: frontend-engineering-L4-03-error-monitoring
title: Frontend error monitoring
skill: frontend-engineering
track: delivery
level: L4
status: verified
version-pin: "esbuild 0.28.2, source-map 0.8.0, Node v22.22.3 (Node items); Chromium 153.0.8010.12 via Playwright 1.63.0 (browser items); React 19.3.0 (React items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L4-03-error-monitoring-q01

```yaml
id: frontend-engineering-L4-03-error-monitoring-q01
format: debug-snippet
difficulty: 4
tags: [source-maps, debug-ids, release-pipeline]
source: https://docs.sentry.io/platforms/javascript/sourcemaps/troubleshooting_js/
last-verified: 2026-09-28
status: verified
```

### Stem

Since the move to esbuild, every issue in the error tracker shows a minified
frame and the banner "Sentry not part of build pipeline", although CI uploads
the maps before deploying. What is the defect in the pipeline below?

### Code

```yaml
# deploy.yml (excerpt); build = esbuild --bundle --minify --sourcemap=external
- run: npm run build
- run: sentry-cli sourcemaps upload --release "$GITHUB_SHA" ./dist
- run: find dist -name '*.map' -delete
- run: aws s3 sync dist s3://app-assets/
```

```
TypeError: Cannot read properties of undefined (reading 'percent')
    at r (app-3f2c1a.js:1:122)
```

### Options

- A) `--release "$GITHUB_SHA"` does not match the `release` the SDK sends, so the maps are filed under a release the events never reference
- B) `--sourcemap=external` writes no `sourceMappingURL` comment, so the tracker cannot locate the map for `app-3f2c1a.js`
- C) No `sentry-cli sourcemaps inject ./dist` runs before the upload, so the deployed bundles carry no Debug IDs and never match the uploaded maps
- D) The maps are deleted in the step after the upload, so the upload that is still running in the background loses its files

### Answer

C

### Why

Sentry "will link source maps by injecting Debug IDs into your build output"
(sourcemaps guide), and the banner means "your deployed JavaScript doesn't
contain Debug IDs, so Sentry can't match it to uploaded source maps"
(troubleshooting). With the CLI, "verify that you're running the inject
command before you upload to Sentry and before you deploy your files": the
inject step writes an id into each bundle and its map, and that id, not the
file name or the release, is what pairs a frame with a map.

### Why not

- A) Release matching is the legacy method; with Debug IDs the release is metadata, and the banner names the missing ids, not a release mismatch.
- B) The tracker resolves frames from uploaded artifacts, not by following the comment; `external` is the mode the pipeline wants, since it keeps the map URL out of the shipped bundle.
- D) `sentry-cli` finishes before the step returns; deleting the maps after the upload is the documented practice so they are not deployed.

## frontend-engineering-L4-03-error-monitoring-q02

```yaml
id: frontend-engineering-L4-03-error-monitoring-q02
format: predict-output
difficulty: 4
tags: [source-maps, minified-stack, original-position]
source: https://tc39.es/ecma426/
last-verified: 2026-09-28
status: verified
```

### Stem

To check a map by hand you bundle `src/main.ts` (which calls `total` from
`src/cart.ts`, where `percent` on line 10 starts at 0-based column 50) with
esbuild, run the bundle, and resolve the top frame with the `source-map`
package. What does the script print?

Constraints: esbuild writes the map next to the bundle with
`"sources": ["../src/cart.ts", "../src/main.ts"]` and
`"names": ["subtotal", "cart", "sum", "line", "total", "base", "discount", "cart", "total"]`;
`originalPositionFor` takes 1-based lines and 0-based columns and returns
`source` exactly as written in `sources`.

### Code

```js
import * as esbuild from 'esbuild'; import { SourceMapConsumer } from 'source-map'; import fs from 'node:fs'
await esbuild.build({ entryPoints: ['smap/src/main.ts'], bundle: true, minify: true, sourcemap: 'external', outfile: 'smap/dist/app-3f2c1a.js', logLevel: 'silent' })
let stack
try { await import('./smap/dist/app-3f2c1a.js') } catch (e) { stack = e.stack }
console.log(stack.split('\n').slice(0, 2).join('\n'))
const m = stack.split('\n')[1].match(/:(\d+):(\d+)\)?$/); const line = +m[1], column = +m[2]
const consumer = await new SourceMapConsumer(JSON.parse(fs.readFileSync('smap/dist/app-3f2c1a.js.map', 'utf8')))
console.log(`stack ${line}:${column} ->`, JSON.stringify(consumer.originalPositionFor({ line, column })))
```

### Options

- A) `at r (…/app-3f2c1a.js:1:122)` then `{"source":"../src/cart.ts","line":10,"column":50,"name":null}`
- B) `at r (…/app-3f2c1a.js:1:122)` then `{"source":"src/cart.ts","line":10,"column":51,"name":"percent"}`
- C) `at r (…/app-3f2c1a.js:1:122)` then `{"source":"../src/cart.ts","line":9,"column":50,"name":"total"}`
- D) `at total (…/app-3f2c1a.js:1:122)` then `{"source":"../src/cart.ts","line":10,"column":50,"name":"total"}`

### Answer

A

### Why

The minified frame names the renamed function `r`; only the map knows it was
`total`, and only for segments that map an identifier does the map carry a
`name`, so a property access resolves with `name: null` (the map's `names`
are `subtotal,cart,sum,line,total,base,discount,cart,total`). Map columns are
"zero-based" (ECMA-426), so the resolved 50 is the 0-based offset of
`percent` on line 10, and `source` is the path as recorded in the map,
relative to the map file. V8 stack columns are 1-based; here 121 and 122 fall
in the same segment, so both resolve to the same position.

### Why not

- B) Assumes the map returns the original path as written and names every position; `sources` are relative to the map, and property names are not in `names`.
- C) Puts the position on the function's line; the mapping is per generated position, which is the `.percent` access on line 10.
- D) Assumes the stack already shows the original name; the running code is minified, so the frame says `r`.

### Verified-output

```
TypeError: Cannot read properties of undefined (reading 'percent')
    at r (/private/tmp/ss-frontend-l4br/proj/smap/dist/app-3f2c1a.js:1:122)
stack 1:122 -> {"source":"../src/cart.ts","line":10,"column":50,"name":null}
```

Node v22.22.3, esbuild 0.28.2, source-map 0.8.0; `main.ts` passes a cart
with no `coupon`. The same lookup with `column: 121` printed the same
position; the map's fields are `version,sources,sourcesContent,mappings,names`.

## frontend-engineering-L4-03-error-monitoring-q03

```yaml
id: frontend-engineering-L4-03-error-monitoring-q03
format: mcq
difficulty: 4
tags: [script-error, crossorigin, cors]
source: https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/crossorigin
last-verified: 2026-09-28
status: verified
```

### Stem

38% of the events in your tracker are `Script error.` with no stack, file or
line, all from pages that load `app.js` from `cdn.example.com` while the
document is served from `www.example.com`. Pick the fix.

Constraints: the CDN stays; you control its response headers; the bundle
must keep its cookies-free CDN delivery; one sprint.

### Options

- A) Serve `app.js` from `www.example.com` so the script and the document share an origin
- B) Add `crossorigin="anonymous"` to the script tag and `Access-Control-Allow-Origin` on the CDN response
- C) Wrap every entry point and handler in `try/catch` that reports the caught error with its own stack
- D) Filter `Script error.` out of the tracker with an ignore pattern so the real issues rank first

### Answer

B

### Why

Without the attribute "CORS is not used at all" and for scripts "Access to
error logging via window.onerror will be limited" (MDN): the browser reports
a cross-origin script's uncaught error as `Script error.` with no details.
`anonymous` makes the request a CORS request without credentials, and once
the CDN answers with `Access-Control-Allow-Origin`, `window.onerror` receives
the message, file, line and error object, as the rerun below shows.

### Tradeoffs

- A) wins when the CDN is not needed — here it stays, and same-origin delivery would also send the site's cookies with every script request.
- B) fits — accept: a CORS header on every CDN script response and the attribute on every script tag; a CDN that drops the header turns the script into a load error.
- C) wins when the CDN's headers cannot be changed — errors caught inside the script keep their details, but anything thrown outside the wrapped code is still reported as `Script error.`
- D) breaks at the next regression in `app.js` — its uncaught errors are the ones being filtered out.

### Verified-output

```
--- <script src="http://127.0.0.1:8768/widget.js" > loaded from http://localhost:8767
onerror: message="Script error." file= line=0 error=null
--- <script src="http://127.0.0.1:8768/widget.js" crossorigin="anonymous"> loaded from http://localhost:8767
onerror: message="Uncaught TypeError: Cannot read properties of undefined (reading 'color')" file=http://127.0.0.1:8768/widget.js line=2 error=TypeError
```

Chromium 153.0.8010.12 via Playwright 1.63.0; two Node v22.22.3 servers on
different origins, the script origin answering `Access-Control-Allow-Origin:
*` to CORS requests.

## frontend-engineering-L4-03-error-monitoring-q04

```yaml
id: frontend-engineering-L4-03-error-monitoring-q04
format: cloze-config
difficulty: 4
tags: [csp, reporting-api, report-only]
source: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy-Report-Only
last-verified: 2026-09-28
status: verified
```

### Stem

Your CSP rollout runs in report-only mode, DevTools lists violations on every
page, and the collector at `reports.example.com` has received nothing. Fill in
the directive that routes the reports to the named endpoint.

### Config

```
Reporting-Endpoints: csp="https://reports.example.com/csp"
Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' https://cdn.example.com; ____ csp
```

### Answer

`report-to`

### Why

For the report-only header "the CSP report-to directive must be specified for
reports to be sent: if not, the operation won't have any effect" (MDN); the
directive names an endpoint that the `Reporting-Endpoints` header maps to a
URL. The legacy `report-uri` takes a URL instead of a name and "browsers that
support report-to ignore the report-uri directive", so it is not the token
that pairs with the endpoint line above.

## frontend-engineering-L4-03-error-monitoring-q05

```yaml
id: frontend-engineering-L4-03-error-monitoring-q05
format: what-breaks
difficulty: 4
tags: [release-health, crash-free-sessions, alerting]
source: https://docs.sentry.io/product/releases/health/
last-verified: 2026-09-28
status: verified
```

### Stem

Your on-call page fires on "errors per hour above twice the 7-day baseline",
and it woke someone during a campaign that tripled traffic while nothing was
broken. Pick the alert to replace it.

Constraints: traffic swings up to 3x during campaigns; releases ship daily
and are tagged in the SDK; the team wants a page only when a release makes
users' sessions worse; 3 devs.

### Scenario

Release 4.2 ships at 09:00; at 09:20 the campaign starts and hourly errors
double with the traffic.

### Options

- A) Keep the count threshold but raise it to four times the 7-day baseline so campaigns stay under it
- B) Page when an error issue is seen for the first time in the new release
- C) Page when errors divided by API requests in the same window exceed 1%
- D) Page when the crash-free session rate for the release drops below 99.5% over 30 minutes

### Answer

D

### Why

"The crash free sessions number is the percentage of sessions in the
specified time range not ended by a crash" (Sentry, release health), and it
is reported per release, so a campaign that triples sessions and crashes
alike leaves the rate flat while a bad release moves it. Crash rate monitors
exist for exactly this threshold, and comparing the new release against the
previous one over the same window separates the release from the traffic.

### Tradeoffs

- A) breaks at the next 4x campaign, and at a real regression during quiet hours that stays under a threshold sized for peak — a count cannot tell traffic from breakage.
- B) wins when releases are small and every new error type deserves a look — a campaign brings new devices and new benign error types, and a known crash that got more frequent never counts as new.
- C) wins when the failures being watched are HTTP failures — a client-side crash is not a request, so a render error that ends sessions leaves the ratio untouched.
- D) fits — accept: the SDK must track sessions and carry the release tag, and errors that do not end a session need their own, non-paging signal.

## frontend-engineering-L4-03-error-monitoring-q06

```yaml
id: frontend-engineering-L4-03-error-monitoring-q06
format: debug-snippet
difficulty: 4
tags: [unhandled-rejection, window-onerror, async-errors]
source: https://developer.mozilla.org/en-US/docs/Web/API/Window/error_event
last-verified: 2026-09-28
status: verified
```

### Stem

Your hand-rolled reporter hooks `window.onerror`, and the checkout team says
API failures in their `fetch` chains never appear in it. The page below
triggers three failures on click and logs what the reporter sees; only one
line prints. What is missing?

### Code

```js
window.onerror = (message) => console.log(`window.onerror: ${message}`)
const api = () => Promise.reject(new TypeError("Cannot read properties of undefined (reading 'id')"))
document.getElementById('go').onclick = () => {
  api().then((r) => console.log(r))                       // 1: rejection with no catch
  setTimeout(() => { throw new RangeError('bad index') }) // 2: sync throw in a later task
  ;(async () => { await api() })()                         // 3: async function without try/catch
}
```

```
window.onerror: Uncaught RangeError: bad index
```

### Options

- A) Wrap the `api()` call in `try/catch` inside the click handler so its rejection is thrown where `onerror` can see it
- B) Append `.catch(report)` to every promise chain in the codebase, since a rejection only surfaces through its own chain
- C) Add a `window.addEventListener('unhandledrejection', …)` reporter; `onerror` never receives promise rejections
- D) Assign `window.onerror` after the click handler is registered, since handlers bound earlier bypass a later hook

### Answer

C

### Why

The `error` event "is only generated for script errors thrown synchronously
… If a promise was rejected (including an uncaught throw within an async
function) and no rejection handlers were attached, an unhandledrejection
event is fired instead" (MDN). Failures 1 and 3 are rejections, so they
reach a different event; in the rerun below the added listener logged both
with their `TypeError` reason.

### Why not

- A) `api()` returns a promise, so nothing throws in the handler; only an `await` inside `try/catch` would catch it, and then it is handled, not reported.
- B) A per-chain `.catch` works for chains you own, but the async function and third-party promises still reject without one; the global event covers all of them.
- D) The hook is a property read at throw time; registration order does not matter for synchronous errors, and it never receives rejections.

### Verified-output

```
window.onerror: Uncaught RangeError: bad index
unhandledrejection: Cannot read properties of undefined (reading 'id') (TypeError)
unhandledrejection: Cannot read properties of undefined (reading 'id') (TypeError)
```

Chromium 153.0.8010.12 via Playwright 1.63.0, Node v22.22.3; the second and
third lines come from the added `unhandledrejection` listener.

## frontend-engineering-L4-03-error-monitoring-q07

```yaml
id: frontend-engineering-L4-03-error-monitoring-q07
format: order-steps
difficulty: 4
tags: [source-maps, release-pipeline, debug-ids]
source: https://docs.sentry.io/platforms/javascript/sourcemaps/troubleshooting_js/
last-verified: 2026-09-28
status: verified
```

### Stem

You are writing the deploy job for a bundle whose maps must resolve from the
first error of a release and must never be reachable from the CDN. Order the
steps.

### Steps

- A) Build with minification and `sourcemap: 'external'` into `dist/`
- B) Run `sentry-cli sourcemaps inject dist/` to stamp Debug IDs into bundles and maps
- C) Run `sentry-cli sourcemaps upload dist/` under the release
- D) Delete `dist/**/*.map`
- E) Sync `dist/` to the CDN bucket

### Answer

A, B, C, D, E

### Why

The inject step must run "before you upload to Sentry and before you deploy
your files", because the id it writes into each bundle is what the uploaded
map is matched against. The upload must land before any event: "If you upload
artifacts after an error is captured by Sentry, Sentry will not go back and
retroactively apply any source annotations". Deleting the maps after the
upload and before the sync keeps them off the CDN while the tracker keeps its
copy.

## frontend-engineering-L4-03-error-monitoring-q08

```yaml
id: frontend-engineering-L4-03-error-monitoring-q08
format: mcq
difficulty: 4
tags: [unhandled-rejection, error-objects, stack-traces]
source: https://developer.mozilla.org/en-US/docs/Web/API/Window/unhandledrejection_event
last-verified: 2026-09-28
status: verified
```

### Stem

40% of your tracker's events are "Non-Error promise rejection captured with
value: timeout", with no stack, grouped into one issue; they come from a
`withTimeout` helper used at 60 call sites that rejects with the string
`'timeout'`. Pick the change.

Constraints: the team needs to know which call site times out; quota is not
the problem; the helper is yours to edit.

### Options

- A) Reject with `new Error('timeout', { cause })` from the helper so each rejection carries a stack
- B) Add `ignoreErrors: [/Non-Error promise rejection/]` so the group stops filling the issue list
- C) Set `sampleRate: 0.5` so the SDK sends half of every event type, this group included
- D) Add a global `.catch` in the API client that logs `String(reason)` together with the request URL

### Answer

A

### Why

The `unhandledrejection` event carries whatever value the promise rejected
with, and a string has no `stack`; in the rerun below the string reason logs
`stack=undefined` while an `Error` reason logs the frame that created it.
Only an `Error` created at the rejection point records where it happened,
and `cause` keeps the original failure attached when a helper wraps it.

### Tradeoffs

- A) fits — accept: an `Error` allocation per timeout and a sweep of the call sites that compare `reason === 'timeout'`.
- B) breaks at the next real timeout regression — the pattern hides every timeout, stack or not, so the call site is never learned.
- C) wins when volume is the only problem — here the events are wanted, and half of nothing-with-a-stack still says nothing about the call site.
- D) wins when the request URL alone identifies the call site — here 60 call sites share endpoints, so the URL does not say which code path waited.

### Verified-output

```
reason type=string stack=undefined
reason type=object stack=at http://localhost:8765/reason.html:5:103
```

Chromium 153.0.8010.12 via Playwright 1.63.0, Node v22.22.3; an
`unhandledrejection` listener logging `typeof reason` and the first frame of
`reason.stack` for `reject('timeout')` and `reject(new Error('timeout'))`.

## frontend-engineering-L4-03-error-monitoring-q09

```yaml
id: frontend-engineering-L4-03-error-monitoring-q09
format: predict-output
difficulty: 4
tags: [error-cause, rethrow, stack-traces]
source: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/cause
last-verified: 2026-09-28
status: verified
```

### Stem

A reviewer says the cart loader's rethrow "keeps the original stack because
the catch binding is still in scope". The script compares a plain rethrow
with one that passes `cause`; what does it print?

### Code

```js
async function loadCart(id) { throw new TypeError(`Cannot read properties of undefined (reading 'percent')`) }
async function rethrow() { try { await loadCart(7) } catch (e) { throw new Error(`cart 7 failed to load`) } }
async function withCause() { try { await loadCart(7) } catch (e) { throw new Error(`cart 7 failed to load`, { cause: e }) } }
for (const fn of [rethrow, withCause]) {
  try { await fn() } catch (e) {
    console.log(`--- ${fn.name}: message=${e.message} cause=${e.cause ? e.cause.constructor.name + ': ' + e.cause.message : 'undefined'}`)
    console.log(`    top frame: ${e.stack.split('\n')[1].trim()}`)
    if (e.cause) console.log(`    cause top frame: ${e.cause.stack.split('\n')[1].trim()}`)
  }
}
```

### Options

- A) rethrow: `cause=undefined`, top frame `at loadCart` · withCause: `cause=TypeError: …`, top frame `at loadCart`
- B) rethrow: `cause=undefined`, top frame `at rethrow` · withCause: `cause=TypeError: …`, top frame `at withCause`, cause top frame `at loadCart`
- C) rethrow: `cause=undefined`, top frame `at rethrow` · withCause: `cause=TypeError: …`, top frame `at loadCart`
- D) rethrow: `cause=TypeError: …`, top frame `at rethrow` · withCause: `cause=TypeError: …`, top frame `at withCause`, cause top frame `at loadCart`

### Answer

B

### Why

A stack is captured where the `Error` is constructed, so both wrappers' own
stacks start in the wrapper; the plain rethrow discards the `TypeError` and
with it the only frame that names `loadCart`. `cause` is "the specific
original cause of the error", taken from "the options.cause argument" (MDN);
nothing is attached unless the constructor receives it, and the original
error's stack is reachable through `e.cause.stack`, which a tracker can
display as a chained exception.

### Why not

- A) Assumes a rethrow inherits the caught error's stack; a new `Error` records its own construction site.
- C) Assumes `cause` splices the original frames into the wrapper's stack; the two stacks stay separate.
- D) Assumes the catch binding attaches itself as `cause`; only an explicit `{ cause }` does.

### Verified-output

```
--- rethrow: message=cart 7 failed to load cause=undefined
    top frame: at rethrow (file:///private/tmp/ss-frontend-l4br/proj/cause.mjs:2:72)
--- withCause: message=cart 7 failed to load cause=TypeError: Cannot read properties of undefined (reading 'percent')
    top frame: at withCause (file:///private/tmp/ss-frontend-l4br/proj/cause.mjs:3:74)
    cause top frame: at loadCart (file:///private/tmp/ss-frontend-l4br/proj/cause.mjs:1:37)
```

Node v22.22.3 (darwin/arm64).

## frontend-engineering-L4-03-error-monitoring-q10

```yaml
id: frontend-engineering-L4-03-error-monitoring-q10
format: what-breaks
difficulty: 4
tags: [source-maps, exposure, hidden-maps]
source: https://docs.sentry.io/platforms/javascript/sourcemaps/uploading/esbuild/
last-verified: 2026-09-28
status: verified
```

### Stem

Security review found `app-3f2c1a.js.map` downloadable from the CDN, with
`sourcesContent` holding the full TypeScript source. Pick the change that
keeps stack traces resolving.

Constraints: the tracker has no access to your repository; engineers work
from changing home IPs; maps must include `sourcesContent`; one sprint.

### Scenario

A competitor fetches the map next to every bundle and reads the source.

### Options

- A) Keep the `.map` files on the CDN but strip the `sourceMappingURL` comment from the bundles
- B) Keep the `.map` files on the CDN behind an IP allowlist for the engineering office and the tracker
- C) Emit maps without `sourcesContent` so a downloaded map reveals only file names and mappings
- D) Upload the maps to the tracker in CI and delete them from the deploy directory before syncing

### Answer

D

### Why

The tracker needs "both the minified files (for example, app.min.js) and the
corresponding source maps" in its own artifact store, matched by Debug IDs,
so nothing has to be fetched from the CDN at resolve time. Sentry's esbuild
guide pairs the upload with `filesToDeleteAfterUpload: ["./**/*.map"]` for
exactly this reason: once uploaded, the maps can leave the deploy artifact,
and the CDN never serves them.

### Tradeoffs

- A) breaks at a guessed URL — the map sits at `<bundle>.js.map`, comment or not, and the bundle name is in the HTML.
- B) wins when every reader has a fixed egress address — here engineers' IPs change, so the allowlist locks them out or stays open.
- C) wins when the tracker can read sources from a linked repository — here it cannot, and the troubleshooting guide asks that maps "contain your original source code in the sourcesContent field".
- D) fits — accept: DevTools in production no longer finds a map, and every deploy must run the upload before the sync or its errors stay minified.

## frontend-engineering-L4-03-error-monitoring-q11

```yaml
id: frontend-engineering-L4-03-error-monitoring-q11
format: what-breaks
difficulty: 4
tags: [error-boundary, event-handlers, react]
source: https://react.dev/reference/react/Component
last-verified: 2026-09-28
status: verified
```

### Stem

Your React 19 app wraps every route in an error boundary that reports the
component stack, and the team assumes the checkout form's submit handler is
covered. Pick the change.

Constraints: the form must stay mounted and show the failure inline; the
report must carry the component name; the handler awaits a network call
before it can fail.

### Scenario

The submit handler's `await placeOrder()` rejects; no fallback appears, and
the error reaches the tracker only through `unhandledrejection`, with no
component stack.

### Options

- A) Pass `onUncaughtError` to `createRoot` so React reports handler errors with the component stack
- B) In the handler, catch the error and store it in state, then `throw` it during render so the boundary catches it
- C) Catch the error in the handler, render it inline, and report it with the component name from the handler
- D) Wrap the handler body in `startTransition` so the boundary catches what it throws

### Answer

C

### Why

"Error boundaries do not catch errors for: Event handlers" or "Asynchronous
code (e.g. setTimeout or requestAnimationFrame callbacks)" (react.dev); a
boundary sees only what is thrown while React renders. A handler failure is
the handler's to catch, and the handler is inside the component, so it can
name it in the report and keep the form mounted with an inline message.

### Tradeoffs

- A) breaks at the handler — `onUncaughtError` receives errors React did not catch while rendering; an error thrown in a handler or after an `await` never passes through React.
- B) wins when the fallback UI is the desired outcome — here the boundary's fallback unmounts the form, which must stay on screen.
- C) fits — accept: a try/catch and a report call in every handler that can fail, instead of one boundary.
- D) wins when the handler's failing work is synchronous state updates — react.dev catches errors "thrown inside the transition function", but a rejection after `await placeOrder()` happens outside it.

## frontend-engineering-L4-03-error-monitoring-q12

```yaml
id: frontend-engineering-L4-03-error-monitoring-q12
format: mcq
difficulty: 4
tags: [event-volume, filtering, sampling]
source: https://docs.sentry.io/platforms/javascript/configuration/filtering/
last-verified: 2026-09-28
status: verified
```

### Stem

Your tracker's monthly quota is 100,000 events and the app sends 40,000 a
day, 72% of them one message from a chart library that fires on every resize
and has never matched a user complaint; the remaining events are hundreds of
distinct, low-volume errors. Pick the change.

Constraints: every distinct low-volume error must still be seen; the quota
cannot grow this quarter; the chart library cannot be replaced this sprint.

### Options

- A) Set `sampleRate: 0.05` so the SDK sends one event in twenty
- B) Drop the chart message with `ignoreErrors` and keep `sampleRate` at 1
- C) Rate-limit each fingerprint in `beforeSend` to ten events a minute
- D) Ask for a quota increase and keep sending everything until it lands

### Answer

B

### Why

`sampleRate` "is a static rate, which will apply equally to all errors"
(Sentry, sampling), so it cuts the low-volume errors by the same factor as
the noise. `ignoreErrors` filters "errors that match a certain pattern"
before they are sent (filtering), which removes the 72% and leaves the rest
at 100%: about 11,200 events a day, or 336,000 a month, still needs a second
cut, but one that the distinct errors survive.

### Tradeoffs

- A) wins when errors are evenly distributed and any one of them is seen often — here a low-volume error seen once a week is dropped nineteen times in twenty.
- B) fits — accept: a maintained pattern list, and silence if the chart message ever becomes a real failure.
- C) wins when the noise is bursts from many different fingerprints — here it is one steady fingerprint, and ten a minute is still 14,400 a day of it.
- D) wins when budget is available — here it is not this quarter, and events over quota are dropped without choice.
