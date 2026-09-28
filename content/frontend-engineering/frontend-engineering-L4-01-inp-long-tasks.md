---
lesson: frontend-engineering-L4-01-inp-long-tasks
title: INP & long tasks
skill: frontend-engineering
track: performance
level: L4
status: verified
version-pin: "Chromium 153.0.8010.12 via Playwright 1.63.0, Node v22.22.3 (code items); React 19.3.0 (React items); concepts unpinned"
question-count: 12
updated: 2026-09-28
---

## frontend-engineering-L4-01-inp-long-tasks-q01

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q01
format: mcq
difficulty: 4
tags: [inp-attribution, processing-duration, yield]
source: https://web.dev/articles/optimize-inp
last-verified: 2026-09-28
status: verified
```

### Stem

Your RUM tool attributes the checkout page's INP p75 (410 ms on mid-range
Android) to the region select's `change` handler: inputDelay 8 ms,
processingDuration 380 ms, presentationDelay 22 ms, and the LoAF entry names
`recalcTotals` in `checkout.js`, which reprices 3,000 basket variants and then
writes the summary panel. Pick the change to ship.

Constraints: the pricing module is main-thread only this sprint (no worker
build); the new totals must be on screen within about 400 ms of the change;
2 devs; p75 target under 200 ms.

### Options

- A) Post the basket to a Web Worker that runs `recalcTotals` and writes the summary when the result message arrives
- B) Debounce the `change` handler by 300 ms so repeated region changes run `recalcTotals` once, after the user settles
- C) Paint a pending state on the summary, `await scheduler.yield()`, then reprice in 50 ms chunks
- D) Run `recalcTotals` inside `requestIdleCallback` with no timeout, so it waits for a gap on the main thread

### Answer

C

### Why

processingDuration dominates, so the fix is in the handler: web.dev's advice
is to limit the callback to "the logic required to apply visual updates for the
next frame" and defer everything else to a later task, yielding "immediately
after an event callback that updates the user interface so rendering logic can
run sooner". The pending state paints in the next frame (measured at +14 ms in
q02), the continuation of `scheduler.yield()` is prioritized ahead of other
queued tasks, and 50 ms chunks keep later taps from queueing behind one 380 ms
block.

### Tradeoffs

- A) wins when the pricing code can run off the main thread — here there is no worker build this sprint, so the 380 ms would still run where it runs now.
- B) wins when the interaction is a stream of inputs, such as typing a quantity — a select change is one event, so the debounce adds 300 ms before the same 380 ms block and the totals miss the 400 ms budget.
- C) fits — accept: the totals land one task later than today, and the handler is split into a visible part and a chunked part. The frame with the pending state paints at once and the continuation runs ahead of other tasks.
- D) breaks at a busy main thread — MDN warns that without a timeout "multiple seconds will elapse before the callback is fired", so the totals miss the 400 ms budget on the pages that need the fix.

## frontend-engineering-L4-01-inp-long-tasks-q02

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q02
format: predict-output
difficulty: 5
trap: true
tags: [event-timing, next-paint, yield-placement]
source: https://web.dev/articles/inp
last-verified: 2026-09-28
status: verified
```

### Stem

A teammate cut the export button's 328 ms interaction by moving its 300 ms of
work behind `await scheduler.yield()` before touching the DOM; your review page
clicks three variants in Chromium and logs the click's Event Timing entry plus
the frame in which each label renders. What does it print for `after` and
`before`?

Constraints: the page is otherwise idle; web.dev ends an interaction at the
next frame the browser is able to paint, whether or not the DOM changed.

### Code

```html
<button id="sync">sync</button><button id="after">after</button><button id="before">before</button><output id="o"></output>
<script>
const heavy = (ms) => { const t = performance.now(); while (performance.now() - t < ms) {} }
const o = document.getElementById('o'); let t0 = 0
const mark = (label) => { o.textContent = label; requestAnimationFrame((frame) => console.log(`  frame showing '${label}' at +${Math.round(frame - t0)}ms`)) }
document.getElementById('sync').onclick = () => { t0 = performance.now(); heavy(300); mark('done') }
document.getElementById('after').onclick = async () => { t0 = performance.now(); mark('working'); await scheduler.yield(); heavy(300); mark('done') }
document.getElementById('before').onclick = async () => { t0 = performance.now(); await scheduler.yield(); heavy(300); mark('done') }
new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.interactionId && e.name === 'click')
  console.log(`${e.target.id.padEnd(6)} click duration=${e.duration}ms processing=${Math.round(e.processingEnd - e.processingStart)}ms`) }))
  .observe({ type: 'event', durationThreshold: 16 })
</script>
```

### Options

- A) `after` duration=16ms, 'working' at +14ms, 'done' at +314ms · `before` duration=328ms, 'done' at +314ms
- B) `after` duration=16ms, 'working' at +314ms, 'done' at +314ms · `before` duration=16ms, 'done' at +314ms
- C) `after` duration=328ms, 'working' at +14ms, 'done' at +314ms · `before` duration=328ms, 'done' at +314ms
- D) `after` duration=16ms, 'working' at +14ms, 'done' at +314ms · `before` duration=16ms, 'done' at +314ms

### Answer

D

### Why

An interaction's latency runs "from the time the user begins the interaction
to the moment the browser is next able to paint a frame" (web.dev). Both
yielding handlers return after a few milliseconds, the browser paints a frame
at about 16 ms, and the 300 ms continuation runs in a later task that Event
Timing no longer attributes to the click. The metric is identical; the user's
experience is not: `after` shows 'working' in that first frame, `before` shows
nothing for 300 ms. Yielding before the visual update games the number, which
is why web.dev places the yield after the UI update.

### Why not

- A) Assumes the entry keeps measuring until the visible result lands; the continuation runs in a new task, so `before` measures 16 ms too.
- B) Assumes the yield delays the frame; the frame is presented as soon as the handler's task ends, before the continuation.
- C) Assumes the continuation still belongs to the click; the entry ends at the first paint after the handler.

### Verified-output

```
  frame showing 'done' at +317ms
sync   click duration=328ms processing=301ms
  frame showing 'working' at +14ms
  frame showing 'done' at +314ms
after  click duration=16ms processing=1ms
before click duration=16ms processing=0ms
  frame showing 'done' at +314ms
```

Chromium 153.0.8010.12 via Playwright 1.63.0 (`page.click` on each button,
700 ms apart), Node v22.22.3; Event Timing durations are rounded to 8 ms.

## frontend-engineering-L4-01-inp-long-tasks-q03

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q03
format: debug-snippet
difficulty: 4
tags: [long-tasks, chunking, yield]
source: https://web.dev/articles/optimize-long-tasks
last-verified: 2026-09-28
status: verified
```

### Stem

A PR chunks the 5,000-row report build with `scheduler.yield()`, yet the
`longtask` observer on a throttled device still logs the output below. What is
the defect?

### Code

```js
async function buildReport(rows, size = 1000) {
  for (let i = 0; i < rows.length; i++) {
    renderRow(rows[i])                          // about 0.25 ms per row on the test device
    if (i % size === size - 1) await scheduler.yield()
  }
}
new PerformanceObserver((l) => l.getEntries().forEach((e) => tasks.push(Math.round(e.duration))))
  .observe({ type: 'longtask' })
```

```
chunk every 1000 rows: total=1353ms long tasks=5 longest=250ms
```

### Options

- A) The chunk is a row count, and 1,000 rows cost 250 ms here; yield on elapsed time instead, about every 50 ms
- B) `scheduler.yield()` resolves before the browser paints; swapping in `setTimeout(0)` gives rendering a turn between chunks
- C) `await` inside the loop runs the rows one after another; `Promise.all` over per-chunk promises would let the chunks run in parallel
- D) The `i % size` check skips the final partial chunk, so the last rows run without a yield and form one long task

### Answer

A

### Why

A task over 50 ms is a long task whatever it contains, and a fixed row count
turns into a different duration on every device. web.dev's pattern batches
work and yields "if it's been long enough since the last yield", naming
50 ms as the common deadline. In the rerun below the time-based version of
the same loop logged no long task at all, at the same total cost.

### Why not

- B) The continuation of `scheduler.yield()` runs in a new task, so rendering can happen in between; `setTimeout` only loses the prioritized continuation.
- C) Main-thread work has no parallelism to gain; `Promise.all` would start every chunk in the same tick and produce one long task.
- D) 5,000 is a multiple of 1,000, so there is no partial chunk; the five long tasks are the five full chunks.

### Verified-output

```
chunk every 1000 rows: total=1353ms long tasks=5 longest=250ms
yield after 30ms     : total=1352ms long tasks=0 longest=0ms
```

Chromium 153.0.8010.12 via Playwright 1.63.0, Node v22.22.3; each row spins
for 0.2 ms by `performance.now()`, which costs about 0.27 ms per row on this
machine; the second line yields whenever more than 30 ms have passed since the
last yield.

## frontend-engineering-L4-01-inp-long-tasks-q04

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q04
format: cloze-config
difficulty: 4
tags: [event-timing, performance-observer, duration-threshold]
source: https://developer.mozilla.org/en-US/docs/Web/API/PerformanceObserver/observe
last-verified: 2026-09-28
status: verified
```

### Stem

Your INP RUM script only ever sees interactions of 104 ms and up, so the
60–100 ms taps that push checkout's p75 to 210 ms never reach the dashboard.
Fill in the lowest threshold the observer accepts.

### Config

```js
new PerformanceObserver(reportInteractions).observe({
  type: 'event',
  buffered: true,
  durationThreshold: ____,
})
```

### Answer

`16`

### Why

`durationThreshold` "Defaults to 104ms and is rounded to the nearest of 8ms.
Lowest possible threshold is 16ms" (MDN). Event Timing durations are rounded
to 8 ms for security, and 104 is the first multiple of 8 above 100 ms; anything
under the threshold is never delivered, so a default observer cannot see the
60–100 ms band. web.dev adds that even 16 ms is a floor, which is why RUM
libraries also observe `first-input`, whose entry is delivered regardless of
the threshold.

## frontend-engineering-L4-01-inp-long-tasks-q05

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q05
format: what-breaks
difficulty: 4
tags: [presentation-delay, dom-size, content-visibility]
source: https://web.dev/articles/optimize-inp
last-verified: 2026-09-28
status: verified
```

### Stem

Toggling "compact view" on the admin table (28,000 DOM nodes) attributes
340 ms of a 380 ms INP to presentationDelay: the LoAF entry shows a 12 ms
handler, then `styleAndLayoutStart` 30 ms later and a 300 ms style-and-layout
block. Pick the fix.

Constraints: the toggle flips one class on the `<table>`; users scroll the
whole table and a partly compacted table is not acceptable; 2 devs, one
sprint; p75 target 200 ms.

### Scenario

The handler finishes in 12 ms, then the browser recalculates style and lays
out all 28,000 nodes before it can present the frame.

### Options

- A) Split the handler with `scheduler.yield()` so the class toggle and the summary update run in separate tasks
- B) Give off-screen row groups `content-visibility: auto` plus a `contain-intrinsic-size`
- C) Apply the compact class to rows in 50 ms chunks, yielding between chunks, so no single frame lays out the whole table
- D) Paginate the table at 200 rows with a pager under it, so each toggle lays out one page of rows

### Answer

B

### Why

Presentation delay "spans from when an interaction's event callbacks have
finished running, up to the point at which the browser is able to paint the
next frame"; yielding inside a 12 ms handler cannot shrink it. web.dev's
remedies are DOM size and `content-visibility`, which "effectively amounts to
lazily rendering elements as they approach the viewport", so the style and
layout pass after the toggle covers the visible rows instead of 28,000 nodes.

### Tradeoffs

- A) breaks at the first frame after the toggle — the style and layout pass is rendering work outside the handler, so the same 28,000 nodes are laid out before the frame is presented.
- B) fits — accept: each row group needs a placeholder height, and scrolling into a group pays its layout then. The frame after the toggle lays out only the rows on screen.
- C) wins when a progressively updating table is acceptable — here mixed compact and normal rows are ruled out, and the last chunk still lands after several hundred milliseconds.
- D) wins when users accept a pager — here they scroll the whole table, which pagination takes away.

## frontend-engineering-L4-01-inp-long-tasks-q06

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q06
format: order-steps
difficulty: 4
tags: [yield, handler-structure, next-paint]
source: https://web.dev/articles/optimize-long-tasks
last-verified: 2026-09-28
status: verified
```

### Stem

You are restructuring the "apply filters" click handler, which today runs a
200 ms recalculation and then updates the panel in one task. Order the steps so
the interaction paints in the next frame and the rest stays interruptible.

### Steps

- A) Read the selected filters from the form
- B) Write the visible pending state: disable the button, show the spinner
- C) `await scheduler.yield()`
- D) Run the 200 ms recalculation in chunks that yield every 50 ms
- E) Write the results into the panel and re-enable the button

### Answer

A, B, C, D, E

### Why

web.dev's `saveSettings` example does the user-visible work first, then
`await scheduler.yield()`, then the work "that isn't user-visible, continued
in a separate task", so "layout and paint can run between the tasks". The
pending state must be written before the yield: written after it, the first
frame after the click shows nothing (q02). The chunked recalculation then runs
as prioritized continuations, and the results are the last write because they
depend on it.

## frontend-engineering-L4-01-inp-long-tasks-q07

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q07
format: mcq
difficulty: 4
tags: [use-deferred-value, transitions, controlled-input]
source: https://react.dev/reference/react/useDeferredValue
last-verified: 2026-09-28
status: verified
```

### Stem

In your React 19 admin, typing in the search box filters a 5,000-row table;
INP p75 is 480 ms on `keydown`, with processingDuration 450 ms inside the
table's render. The box is a controlled input bound to `query`.

Constraints: every keystroke must echo in the box at once; the table may lag
behind; filtering is in memory; 1 dev, 2 days.

### Options

- A) Render the table from `useDeferredValue(query)` and keep `setQuery` in the handler
- B) Call `setQuery` inside `startTransition` so the filtering render becomes non-blocking
- C) Debounce `setQuery` by 250 ms so the table renders only once the user pauses typing
- D) Wrap each row in `memo` so the table re-renders only the rows whose props changed

### Answer

A

### Why

`useDeferredValue` keeps the urgent update (the input echo) and schedules
"a re-render in the background with the new value", and that background
render "is interruptible: if there's another update to the value, React will
restart the background re-render from scratch" (react.dev). The keystroke's
own render is the small one, so the interaction paints in the next frame while
the table catches up between keystrokes.

### Tradeoffs

- A) fits — accept: the table shows the previous filter until the deferred render commits, and there is no fixed delay to tune.
- B) breaks at the controlled input — react.dev states "Transition updates can't be used to control text inputs", so the box stops echoing keystrokes while the 450 ms render runs.
- C) wins when each keystroke also costs a network request that must be cut — react.dev notes deferring "does not by itself prevent extra network requests"; here filtering is in memory, and the 450 ms render still lands as one task after the pause.
- D) wins when most rows keep the same props between renders — a new filter changes which rows exist, so the 450 ms is the filtered render itself.

## frontend-engineering-L4-01-inp-long-tasks-q08

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q08
format: predict-output
difficulty: 5
tags: [scheduler-yield, task-priority, event-loop]
source: https://developer.mozilla.org/en-US/docs/Web/API/Scheduler/yield
last-verified: 2026-09-28
status: verified
```

### Stem

Your team is picking a yield helper and wants to know what runs first when a
timer and a `postTask` are already queued. This click handler runs in
Chromium; in what order does it print the four lines?

Constraints: Chromium 153; on this build a `setTimeout(0)` and a
`user-visible` `postTask` queued in the same task run in the order they were
queued (checked with the yield removed).

### Code

```js
document.getElementById('go').onclick = async () => {
  const log = []
  setTimeout(() => log.push('setTimeout(0) task'), 0)
  scheduler.postTask(() => log.push('postTask user-visible'))
  const p = (async () => { await scheduler.yield(); log.push('yield continuation') })()
  const q = (async () => { await new Promise((r) => setTimeout(r, 0)); log.push('await setTimeout continuation') })()
  await p; await q; await new Promise((r) => setTimeout(r, 20))
  log.forEach((l, i) => console.log(`${i + 1}. ${l}`))
}
```

### Options

- A) setTimeout(0) task · postTask user-visible · yield continuation · await setTimeout continuation
- B) yield continuation · setTimeout(0) task · postTask user-visible · await setTimeout continuation
- C) yield continuation · postTask user-visible · setTimeout(0) task · await setTimeout continuation
- D) setTimeout(0) task · await setTimeout continuation · yield continuation · postTask user-visible

### Answer

B

### Why

`scheduler.yield()` schedules its continuation "as a prioritized task" (MDN):
a continuation is placed in front of other tasks of the same priority, so it
runs before the timer and the `user-visible` `postTask` that were queued
earlier in the handler. The other three keep queue order: the first timer,
then the `postTask`, then the second timer, whose promise resolves the
`await`. A `setTimeout`-based yield "gets added to the end of the queue"
(web.dev), which is the difference between B and A.

### Why not

- A) Plain FIFO order; it is what a `setTimeout` yield would give, not a `scheduler.yield()` continuation.
- C) Puts `postTask` ahead of the earlier timer; both are `user-visible` and keep their queue order.
- D) Treats the two timers as one batch; the continuation still jumps ahead of both.

### Verified-output

```
1. yield continuation
2. setTimeout(0) task
3. postTask user-visible
4. await setTimeout continuation
```

Chromium 153.0.8010.12 via Playwright 1.63.0, Node v22.22.3.

## frontend-engineering-L4-01-inp-long-tasks-q09

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q09
format: what-breaks
difficulty: 4
tags: [web-worker, main-thread, cpu-bound]
source: https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers
last-verified: 2026-09-28
status: verified
```

### Stem

Your mapping app recomputes a reachability polygon whenever the user drops the
origin pin: 600 ms of pure geometry over a 4 MB road graph already held in
memory, and INP p75 sits at 640 ms. Pick the change.

Constraints: the geometry code touches no DOM; the graph is plain JSON; the
app works offline; 35% of users are on Safari or Firefox; 1 dev, one sprint;
the polygon must appear within 1 s of the drop.

### Scenario

The `pointerup` handler computes the polygon, then draws it; nothing else can
be tapped until the frame after the computation.

### Options

- A) Chunk the geometry with `scheduler.yield()` every 50 ms, drawing the polygon after the last chunk
- B) Compute the polygon on the server and fetch it, drawing when the response arrives
- C) Precompute polygons for a grid of origins at load time and draw the nearest one on drop
- D) Post the graph to a Web Worker once and each origin on drop; draw when the result arrives

### Answer

D

### Why

A worker runs "in a separate thread" and cannot "directly manipulate the DOM"
(MDN); a pure function over JSON is exactly what it can take. The handler
then does a `postMessage` and returns, the frame paints, and the 600 ms runs
where no interaction can queue behind it. The graph crosses once by
structured clone and each origin is a few bytes.

### Tradeoffs

- A) wins when the computation needs the DOM mid-way — here it does not, and the Safari share falls back to unprioritized `setTimeout` yields, keeping 600 ms of work on the main thread in pieces.
- B) wins when the graph lives on the server anyway — the app must work offline, so the polygon would not appear without a network.
- C) wins when origins snap to a coarse grid — a dropped pin is an exact origin, and a nearest-cell polygon draws the wrong reach.
- D) fits — accept: a one-time 4 MB clone into the worker, a message hop per drop, and a result that arrives asynchronously, so the draw code moves out of the handler.

## frontend-engineering-L4-01-inp-long-tasks-q10

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q10
format: mcq
difficulty: 4
tags: [field-data, attribution, lab-vs-field]
source: https://web.dev/articles/find-slow-interactions-in-the-field
last-verified: 2026-09-28
status: verified
```

### Stem

CrUX shows the product page's INP p75 at 380 ms on mobile, Lighthouse reports
no INP, and a local profile at 4x CPU throttling finds no interaction over
100 ms. Pick the next step.

Constraints: 3 devs, one sprint; the page already loads the `web-vitals`
library (v4); most traffic is mobile.

### Options

- A) Script Lighthouse user flows that click the ten main controls under 4x throttling and fix whatever exceeds 200 ms
- B) Treat Total Blocking Time as the proxy and trim startup JavaScript until lab TBT is under 200 ms
- C) Report `onINP` from the attribution build (target, phases, LoAF scripts), then reproduce that interaction in the lab
- D) Use CrUX URL-level data to rank the worst product pages and profile the top one locally under throttling

### Answer

C

### Why

Lab INP "will be dependent on what interactions are performed during the
measurement period", and CrUX "can tell you if there is a problem, it can't
tell you what caused the problem" (web.dev). The attribution build names the
element (`interactionTarget`), splits input delay, processing and
presentation, and attaches the LoAF entries with the scripts that ran, which
turns the lab session from guessing into reproducing one named interaction.

### Tradeoffs

- A) wins when field data has already named the slow interaction — without it the ten scripted clicks may miss the one that users hit, as the local profile already did.
- B) wins when the slow interactions happen during load, where script evaluation drives input delay — web.dev calls TBT "a reasonable proxy" but "not a substitute"; nothing here says the interactions are during load.
- C) fits — accept: a RUM beacon per page view carrying the attribution payload, and one release before any diagnosis.
- D) breaks at the diagnosis step — CrUX carries no interaction, phase or script attribution, so profiling the top page restarts the same guessing.

## frontend-engineering-L4-01-inp-long-tasks-q11

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q11
format: debug-snippet
difficulty: 4
trap: true
tags: [request-animation-frame, next-paint, deferral]
source: https://web.dev/articles/optimize-inp
last-verified: 2026-09-28
status: verified
```

### Stem

A PR defers the 300 ms draft-persist "until after the next frame" with
`requestAnimationFrame`, yet the click's Event Timing entry below still
measures 328 ms. Why?

### Code

```js
document.getElementById('save').onclick = () => {
  status.textContent = 'saved'
  requestAnimationFrame(() => persistDraft())      // 300 ms, synchronous
}
```

```
save    click duration=328ms processing=0ms
```

### Options

- A) The write to `status.textContent` followed by the read inside `persistDraft` forces a synchronous layout, which is charged to the click
- B) rAF callbacks run inside the next frame before it paints, so the 300 ms lands ahead of the paint; queue a task from inside the callback
- C) The synthetic click in the test has no vsync to wait for, so the callback fires at once; on a real display the frame paints before it runs
- D) `persistDraft` is synchronous; declaring the callback `async` would let the frame paint before the persist body starts

### Answer

B

### Why

The rendering cycle "includes Window.requestAnimationFrame() callbacks, style
and layout calculation" (MDN, LoAF `renderStart`), so a callback that runs for
300 ms delays the very frame it was waiting for. web.dev's pattern is
`requestAnimationFrame(() => setTimeout(work, 0))`: the timer queues a task
after the frame, which is "an effective method that works in all browsers to
prevent non-critical code from blocking the next frame". In the rerun below
that variant and a plain `setTimeout` both measure 16 ms.

### Why not

- A) `persistDraft` reads no layout; the entry shows processing 0 ms, so the time is rendering-phase script, not forced layout in the handler.
- C) Playwright drives a real Chromium compositor; the 16 ms `timeout` and `both` runs on the same setup show frames do paint between tasks.
- D) `async` only changes how the return value is wrapped; the body still runs synchronously inside the animation frame callback.

### Verified-output

```
raf     click duration=328ms processing=0ms
timeout click duration=16ms processing=0ms
both    click duration=16ms processing=0ms
```

Chromium 153.0.8010.12 via Playwright 1.63.0, Node v22.22.3; `raf` is the
code above, `timeout` replaces the `requestAnimationFrame` with
`setTimeout(persistDraft, 0)`, `both` nests the `setTimeout` inside the
`requestAnimationFrame` callback.

## frontend-engineering-L4-01-inp-long-tasks-q12

```yaml
id: frontend-engineering-L4-01-inp-long-tasks-q12
format: mcq
difficulty: 4
tags: [inp-calculation, outliers, percentile]
source: https://web.dev/articles/inp
last-verified: 2026-09-28
status: verified
```

### Stem

Support's "export CSV" button blocks the orders page for 3 s while it builds
the file from the in-memory order list, once per session; the PM says INP will
discard it. RUM shows a median of 30 interactions per page view on that page,
with 20% of views over 50.

Constraints: the CSV needs no DOM access; users keep tapping filters while the
export runs; p75 target under 200 ms; one sprint.

### Options

- A) Build the CSV in a Web Worker and download it when the result arrives; the button shows a progress state
- B) Show a "preparing" state, `await scheduler.yield()`, then build the CSV in the continuation
- C) Leave it: the metric drops the single highest interaction, so a once-per-session block does not count
- D) Move the export onto its own `/orders/export` page so the 3 s interaction is recorded against that URL, not the orders page

### Answer

A

### Why

INP ignores "one highest interaction for every 50 interactions" (web.dev), so
on the 80% of page views with fewer than 50 interactions nothing is dropped
and the 3 s export is the page's INP; p75 across views then lands on it. Taps
during the block are interactions too, with a 3 s input delay each. Moving
the build off the main thread removes both the export's own latency and the
blocked taps that follow it.

### Tradeoffs

- A) fits — accept: the order list is cloned into the worker and the file arrives asynchronously, so the button needs a pending state.
- B) wins when nothing can be tapped while the file builds — here users tap filters during the 3 s, and each tap queues behind the continuation with a 3 s input delay.
- C) breaks at page views under 50 interactions — 80% of views here, where no interaction is discarded and the export sets the page's INP.
- D) wins when only the orders page's URL-level score is at stake — the origin-level INP still includes the export page's views, and the taps that queue behind the block move with it.
